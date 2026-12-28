// استرجاع النسخة الاحتياطية الأسبوعية (rshaf-system_….zip بعد فكّها في فولدر).
// الوضع العادي قراءة بس: يقول كم مستند ناقص وكم مختلف، وما يكتب شي.
//   node restore.mjs <الفولدر>                    مقارنة بس
//   node restore.mjs <الفولدر> --write            يرجّع الناقص بس، وما يلمس الموجود
//   node restore.mjs <الفولدر> --write --overwrite   يرجّع المختلف كمان لنسخة الملف
//   ومع أي أمر: --only=employees,roles            مجموعات محددة
// الدخول (roles): لو في النظام أدوار، ما ترجع إلا بـ --only=roles، عشان ما يرجع دخول موظف وقفتوه بعد النسخة. واللي ما يطابق بطاقة صاحبه ما يرجع أبداً
//   --history=<فولدر>  فولدر فيه كل ملفات rshaf-history_ مفكوكة، كل ملف في فولدر لحاله (مهام الفروع، الحضور، الدخل، السجل...)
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
// التاريخ: من الأقدم للأحدث. كل نسخة هي الصح لفترتها: اللي انحذف في فترتها ما يرجع من نسخة أقدم
const HD = (opt.find(x => x.startsWith('--history=')) || '').slice(10), hist = {};
if (HD) {
  const P = fs.readdirSync(HD, { recursive: true }).map(String).filter(f => path.basename(f) === '_hist.json').map(f => path.join(HD, path.dirname(f))).map(p => ({ p, m: JSON.parse(fs.readFileSync(path.join(p, '_hist.json'), 'utf8')) })).sort((a, b) => a.m.at < b.m.at ? -1 : 1);
  if (!P.length) { console.error('ما لقينا _hist.json داخل ' + HD); process.exit(2); }
  for (const { p, m } of P) for (const col in m.cols) {
    const { field, since } = m.cols[col], M = hist[col] = hist[col] || new Map(), fv = d => ((d.fields || {})[field] || {}).stringValue || '';
    for (const [id, d] of M) if (!since || fv(d) > since) M.delete(id);
    JSON.parse(fs.readFileSync(path.join(p, col + '.json'), 'utf8')).forEach(d => M.set(d.id, d));
  }
  // ملف ناقص في النص: كل ملف لازم يبدأ (since) قبل تاريخ الملف اللي قبله، لأنه ياخذ من آخر نسخة ناقص أيام الأمان
  const DAY = t => String(t).slice(0, 10), last = {};
  for (const { m } of P) for (const col in m.cols) { const c = m.cols[col]; if (c.since && last[col] && c.since > last[col]) console.log(`  انتبه: بين ملف ${last[col]} وملف ${DAY(m.at)} فيه ملف تاريخ ناقص (${col} يبدأ من ${c.since}). نزّلوا كل ملفات rshaf-history_ وأعيدوا`); last[col] = DAY(m.at); }
  if (P[0].m.cols && Object.values(P[0].m.cols).some(c => c.since)) console.log('  انتبه: أقدم ملف تاريخ ناقص، لازم معه الملف الأول اللي فيه كل شي');
} else console.log('  بدون --history: مهام الفروع والحضور والدخل والزيارات والسجل ما ترجع');
// الدخول اللي انوقف بعد النسخة: رقمه ما عاد هو المكتوب في بطاقة صاحبه (أو الفرع أو قائمة المحاسبين)، أو صاحبه انحذف
const stale = async (docs, now, miss) => {
  const get = async c => { const L = await live(c); return L.size ? L : new Map((fs.existsSync(path.join(dir, c + '.json')) ? read(c + '.json') : []).map(d => [d.id, d])); };
  const E = await get('employees'), S = await get('subEmployees'), A = ((await get('appConfig')).get('main') || {}).fields || {}, out = new Map();
  const v = (f, ...k) => k.reduce((o, x, i) => { const n = o && o[x]; return i === k.length - 1 ? (n && n.stringValue) || '' : (n && n.mapValue && n.mapValue.fields) || {}; }, f || {}), has = r => [...now.values()].some(d => v(d.fields, 'role') === r);
  for (const d of miss) { const f = d.fields, r = v(f, 'role'), nm = v(f, 'name') || v(f, 'branchName') || r;
    const e = E.get(v(f, 'empId')), s = S.get(v(f, 'subId')), sh = (A.shiftAuth || A.branchAuth) && { ...((A.shiftAuth || {}).mapValue || {}).fields, x: A.branchAuth || {} };
    const ok = v(f, 'empId') ? e && v(e.fields, 'authUid') === d.id : v(f, 'subId') ? s && v(s.fields, 'att', 'uid') === d.id
      : r === 'branch' ? !sh || Object.values(sh).some(b => Object.values((b.mapValue && b.mapValue.fields) || {}).some(x => x.stringValue === d.id))
      : r === 'accountant' ? !A.accountants || !!((A.accountants.mapValue || {}).fields || {})[d.id] : !has(r);
    if (!ok) out.set(d.id, nm + ' ' + (v(f, 'empId') || v(f, 'subId') || v(f, 'shiftName')) + ' (' + r + ')'); }
  return out;
};
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), files = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== '_hist.json').map(f => f.slice(0, -5));
for (const col of [...new Set([...files, ...Object.keys(hist)])].sort()) {
  if (!/^[A-Za-z0-9_]+$/.test(col) || (only.length && !only.includes(col))) continue;
  const docs = hist[col] ? [...hist[col].values()] : read(col + '.json'), now = await live(col); let miss = docs.filter(d => !now.has(d.id)), diff = docs.filter(d => now.has(d.id) && !same(d.fields, now.get(d.id).fields || {}));
  console.log(`${col}: في النسخة ${docs.length}، ناقص ${miss.length}، مختلف ${diff.length}، جديد بعد النسخة ${[...now.keys()].filter(k => !docs.some(d => d.id === k)).length}`); all += docs.length;
  if (col === 'roles') { const back = await stale(docs, now, miss);
    if (back.size) console.log('  دخول وقف بعد النسخة وما يرجع: ' + [...back.values()].join('، '));
    miss = miss.filter(d => !back.has(d.id)); diff = diff.filter(d => !back.has(d.id));
    if (now.size && !only.includes('roles')) { if (miss.length || diff.length) console.log('  الأدوار موجودة في النظام، فما نلمسها. لو تبونها ترجع: --only=roles'); continue; }
    if (!now.size) console.log('  انتبه: بعد الاسترجاع الكامل، غيّروا كلمة سر المدير العام وأي كلمة تغيّرت بعد تاريخ النسخة. القديمة رجعت تشتغل');
  }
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
