// استرجاع النسخة الاحتياطية الأسبوعية (rshaf-system_….zip بعد فكّها في فولدر).
// الوضع العادي قراءة بس: يقول كم مستند ناقص وكم مختلف، وما يكتب شي.
//   node restore.mjs <الفولدر>                    مقارنة بس
//   node restore.mjs <الفولدر> --write            يرجّع الناقص بس، وما يلمس الموجود
//   node restore.mjs <الفولدر> --write --overwrite   يرجّع المختلف كمان لنسخة الملف
//   ومع أي أمر: --only=employees,roles            مجموعات محددة
// المفتاح من مالك مشروع Firebase، من Cloud Shell المجاني:  RS_TOKEN=$(gcloud auth print-access-token)
// المفتاح ما ينكتب في ملف ولا ينطبع. كلمات السر نفسها عند Firebase Auth ومو داخل النسخة، فالحسابات تبقى زي ما هي.
import fs from 'fs'; import path from 'path';
const [dir, ...opt] = process.argv.slice(2), on = x => opt.includes('--' + x), only = (opt.find(x => x.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TOKEN = process.env.RS_TOKEN, PROJECT = process.env.RS_PROJECT || 'rshaf-ops', HOST = process.env.RS_HOST || 'https://firestore.googleapis.com';
const ROOT = `projects/${PROJECT}/databases/(default)/documents`, URL_ = HOST + '/v1/' + ROOT, WRITE = on('write'), OVER = on('overwrite');
if (!dir || !TOKEN) { console.error('ناقص: مسار الفولدر أو RS_TOKEN'); process.exit(2); }
const call = async (u, body) => { const r = await fetch(u, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200)); return r.json(); };
// ترتيب ثابت للحقول عشان المقارنة تكون على القيمة مو على الترتيب
// والقائمة الفاضية ممكن تجي «{}» أو «{values:[]}»
const norm = v => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => !((k === 'values' || k === 'fields') && v[k] && typeof v[k] === 'object' && !Object.keys(v[k]).length)).map(k => [k, norm(v[k])])) : v, same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
const live = async col => { const m = new Map(); let t = ''; do { const j = await call(`${URL_}/${col}?pageSize=100${t ? '&pageToken=' + encodeURIComponent(t) : ''}`); (j.documents || []).forEach(d => m.set(d.name.split('/').pop(), d)); t = j.nextPageToken; } while (t); return m; };
let all = 0, wrote = 0, failed = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const col = f.slice(0, -5); if (!/^[A-Za-z0-9_]+$/.test(col) || (only.length && !only.includes(col))) continue;
  const docs = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), now = await live(col), miss = docs.filter(d => !now.has(d.id)), diff = docs.filter(d => now.has(d.id) && !same(d.fields, now.get(d.id).fields || {}));
  console.log(`${col}: في النسخة ${docs.length}، ناقص ${miss.length}، مختلف ${diff.length}، جديد بعد النسخة ${[...now.keys()].filter(k => !docs.some(d => d.id === k)).length}`); all += docs.length;
  if (!WRITE) continue;
  const W = [...miss.map(d => ({ update: { name: `${ROOT}/${col}/${d.id}`, fields: d.fields }, currentDocument: { exists: false } })),
    ...(OVER ? diff.map(d => ({ update: { name: `${ROOT}/${col}/${d.id}`, fields: d.fields }, currentDocument: { updateTime: now.get(d.id).updateTime } })) : [])];
  // دفعات صغيرة: 100 مستند أو 5 ميجا
  for (let i = 0; i < W.length;) { const b = []; let s = 0; while (i < W.length && b.length < 100 && (s += JSON.stringify(W[i]).length) < 5e6 || !b.length) b.push(W[i++]); try { await call(URL_ + ':commit', { writes: b }); wrote += b.length; } catch (e) { failed += b.length; console.error('  ما انكتبت دفعة في ' + col + ': ' + e.message); } }
}
// أرصدة الإجازات: النسخة فيها lvBak (الرصيد بس)، ومكانها empProfiles.lv. ما نلمس بقية بيانات الموظف
const LBF = path.join(dir, 'lvBak.json');
if (fs.existsSync(LBF) && (!only.length || only.includes('empProfiles'))) {
  const toV = v => v == null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
    : Array.isArray(v) ? { arrayValue: { values: v.map(toV) } } : { mapValue: { fields: toF(v) } }, toF = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toV(v)]));
  const P = JSON.parse(fs.readFileSync(LBF, 'utf8')), p0 = P.find(p => p.id === 'p0'), of = p0 ? +p0.fields.of.integerValue : 0, at = p0 && p0.fields.at.stringValue;
  const parts = P.filter(p => +p.id.slice(1) < of), L = parts.flatMap(p => JSON.parse(p.fields.data.stringValue)), now = await live('empProfiles');
  if (parts.length < of || parts.some(p => p.fields.at.stringValue !== at)) console.log('  انتبه: نسخة الأرصدة ناقصة أو من يومين مختلفين');
  const lv = d => now.has(d.id) && (now.get(d.id).fields || {}).lv, has = d => lv(d) && !('nullValue' in lv(d)), miss = L.filter(d => !has(d)), diff = L.filter(d => has(d) && !same(lv(d), toV(d.lv)));
  console.log(`empProfiles (الأرصدة، بتاريخ ${at || 'غير معروف'}): في النسخة ${L.length}، ناقص ${miss.length}، مختلف ${diff.length}`); all += L.length;
  if (WRITE) for (const d of [...miss, ...(OVER ? diff : [])]) {
    const ex = now.get(d.id), f = { subId: d.id, lv: d.lv, ...(ex && (ex.fields || {}).name ? {} : { name: d.name }) };
    try { await call(URL_ + ':commit', { writes: [{ update: { name: `${ROOT}/empProfiles/${d.id}`, fields: toF(f) }, updateMask: { fieldPaths: Object.keys(f) }, currentDocument: ex ? { updateTime: ex.updateTime } : { exists: false } }] }); wrote++; }
    catch (e) { failed++; console.error('  ما انكتب رصيد: ' + e.message); }
  }
}
console.log(WRITE ? `انكتب ${wrote}، وفشل ${failed}` : `قراءة بس: ${all} مستند في النسخة، وما انكتب شي`); process.exit(failed ? 1 : 0);
