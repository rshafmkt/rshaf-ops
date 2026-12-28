// اختبار syncMkt: التقسيم بين التسويق والمدير العام، وما يدخل إلا تقرير رشف. بيانات وهمية.
import fs from 'fs'; import vm from 'vm'; import crypto from 'crypto'; import assert from 'assert';
const v2 = { kpi: { sales: { v: 111 }, orders: { v: 5 }, mer: { v: 9 }, spend: { v: 50, note: 'سناب 50' }, budget: { spent: 1, total: 2, pct: 50 }, reviews: { n: 2, avg: 4, note: 'x' } },
  alerts: ['ميزانية سناب قرب تخلص', 'مبيعات الفروع نزلت 5%'], top: ['المبيعات نزلت 14%'],
  recs: [{ n: '1', area: 'سناب', text: 'نخفض الصرف' }, { n: '2', area: 'الفروع', text: 'فرع 124 ريال' }, { n: '3', area: 'سناب', text: 'صافي المبيعات 111' }],
  sec: [{ k: 'sales', t: 'المبيعات' }, { k: 'branches', t: 'الفروع' }, { k: 'other', t: 'س' }, { k: 'newone', t: 'جديد' },
    { k: 'camp', t: 'الحملات', stats: [['العائد', '1x']], parts: [{ li: ['فودكس 99', 'حملة بدون كود'] }] },
    { k: 'codes', t: 'الأكواد', stats: [['المبيعات', '10'], ['العائد', '2x']] }] };
const file = (name, o, t = 1) => ({ getName: () => name, getLastUpdated: () => t, getBlob: () => ({ getDataAsString: () => typeof o === 'string' ? o : JSON.stringify(o) }) });
const run = (files, rows) => {
  const w = {}, props = {}, logs = [];
  const ctx = vm.createContext({ console, Logger: { log: x => logs.push(x) }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    Utilities: { formatDate: d => d.toISOString(), base64Encode: b => Buffer.from(b).toString('base64'), computeDigest: (_, s) => crypto.createHash('md5').update(s).digest(), DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 } },
    DriveApp: { getFolderById: () => ({ searchFiles: () => { let i = 0; return { hasNext: () => i < files.length, next: () => files[i++] }; } }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => ({ getDataRange: () => ({ getValues: () => rows }) }) }) } });
  vm.runInContext(fs.readFileSync('RshafOpsSync.gs', 'utf8'), ctx);
  ctx.opsSignIn_ = () => 'T'; ctx.setDoc_ = (_, c, id, d) => { w[c + '/' + id] = d; ctx.n = (ctx.n || 0) + 1; }; ctx.getDoc_ = (_, c, id) => w[c + '/' + id] || null;
  return { ctx, w, logs };
};
const rows = [['Review ID', 'الفرع', 'كود الفرع', 'التاريخ', 'النجوم', 'اسم العميل', 'التعليق', 'الرد'],
  ['a', 'ف1', '', '2026-12-21 10:00', '5', 'عميل سري', 'حلو\n\n(Translated by Google)\nNice', ''], ['b', 'ف2', '', '2026-12-21 11:00', 1, 'عميل سري', 'سيء', 'نعتذر'], ['c', 'ف2', '', '2026-12-20 11:00', 4, 'ع', '', '']];
const D = '2026-12-21', ok = { brand: 'rshaf', date: D, updated: D + ' 07:52', v2 };
let r = run([file(`rshaf-${D}.json`, { ...ok, v2: {} }, 1), file(`rshaf-${D}.json`, ok, 2), file('rmima-2026-12-21.json', ok), file('rshaf-2026-12-19.json', { ...ok, brand: 'rmima', date: '2026-12-19' }), file('rshaf-2026-12-18.json', '{bad')], rows);
r.ctx.syncMkt();
assert.deepEqual(Object.keys(r.w).sort(), ['mktDaily/2026-12-21', 'mktDaily/_index', 'mktSales/2026-12-21']);
const raw = r.w['mktDaily/' + D].data, m = JSON.parse(raw), s = JSON.parse(r.w['mktSales/' + D].data);
for (const bad of ['111', '14%', '124', 'فودكس', 'مبيعات الفروع', 'عميل سري', 'Nice', '"mer"', 'newone', 'branches']) assert(!raw.includes(bad), 'تسرّب للتسويق: ' + bad);
assert.deepEqual(m.sec.map(x => x.k), ['camp', 'codes']); assert.equal(m.sec[1].stats.length, 2); assert.deepEqual(m.sec[0].parts[0].li, ['حملة بدون كود']);
assert.equal(m.recs.length, 1); assert.equal(s.recs.length, 2); assert.equal(s.kpi.sales.v, 111); assert.equal(s.top.length, 1);
assert.deepEqual(m.reviews.map(x => x.stars), [1, 5]); assert.equal(m.reviews[1].text, 'حلو');
assert.deepEqual([...r.w['mktDaily/_index'].dates], [D]);
const n = r.ctx.n; r.ctx.syncMkt(); assert.equal(r.ctx.n, n, 'ما يعيد الكتابة لو ما تغيّر شي');
rows[1][7] = 'شكراً'; r.ctx.syncMkt(); assert(r.ctx.n > n, 'رد جديد يتحدّث');
r = run([file(`rshaf-${D}.json`, ok)], [['غلط']]); r.ctx.syncMkt(); assert.equal(JSON.parse(r.w['mktDaily/' + D].data).reviews, null);
console.log('mkt: كل الاختبارات ناجحة');

// القراءة في الصفحة بنفس مسارها الحقيقي: مستند Firestore خام ← _mkDoc، ومعه حماية النصوص (_safeStr) من core.js
{
  const core = fs.readFileSync('js/core.js', 'utf8'), pick = re => { const x = core.match(re); assert(x, 'ما لقيت ' + re); return x[0]; };
  const nasty = { reviews: [{ branch: 'ف1', stars: 1, text: 'قال "سيء" و \\ <img src=x onerror=alert(1)> \'x\' `y`\nسطر', reply: '' }], sec: [{ k: 'camp', parts: [{ tb: [['"أ"', 'ب'], ['<b>', 7]] }] }] };
  const docs = { 'mktDaily/2026-12-21': { name: 'x/2026-12-21', fields: { updated: { stringValue: '2026-12-21 07:52' }, data: { stringValue: JSON.stringify(nasty) } } }, 'mktDaily/bad': { name: 'x/bad', fields: { data: { stringValue: '{bad' } } } };
  const c = vm.createContext({ attRaw: async (col, id) => docs[col + '/' + id] || null });
  vm.runInContext([pick(/^var _SAFE_MAP=.*$/m), pick(/^function _safeStr.*$/m), pick(/^function parseVal[\s\S]*?^}/m), pick(/^function parseMap[\s\S]*?^}/m), fs.readFileSync('js/mktdash.js', 'utf8')].join('\n'), c);
  const g = await c._mkDoc('mktDaily', '2026-12-21');
  assert(g.d, 'التقرير لازم ينقرا'); assert.equal(g.updated, '2026-12-21 07:52');
  assert.equal(g.d.reviews[0].stars, 1); assert.equal(g.d.sec[0].parts[0].tb[1][1], 7);
  const vals = []; JSON.stringify(g.d, (k, v) => { if (typeof v === 'string') vals.push(v); return v; });
  assert(vals.length > 5 && vals.every(v => !/[<>"'\\`]/.test(v)), 'نص بدون حماية'); assert(g.d.reviews[0].text.includes('”سيء”'));
  assert.equal((await c._mkDoc('mktDaily', 'bad')).d, null); assert.equal((await c._mkDoc('mktDaily', 'none')).d, null);
  console.log('قراءة الصفحة: ناجحة');
}

// التحديث التلقائي وتنبيه التأخير: ساعة وهمية، وفهرس يتغيّر والصفحة مفتوحة
{
  let now = 0, idx, reads = 0, fail = false; const on = {};
  const D2 = class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
  const doc = { hidden: false, addEventListener: (k, f) => { on[k] = f; } }, body = { innerHTML: '', isConnected: true, offsetParent: {}, querySelectorAll: () => [] };
  const c = vm.createContext({ Date: D2, document: doc, setInterval: () => {}, curRole: 'x', esc: x => String(x), parseVal: v => v && v.stringValue, _safeStr: v => v,
    UI: { note: (t, k) => `[${k}]${t}`, btn: () => '', tabs: () => '', empty: () => 'EMPTY', icon: () => '' },
    attDoc: async () => { if (fail) throw new Error('net'); return idx; }, attRaw: async (_, id) => { reads++; return { fields: { data: { stringValue: JSON.stringify({ kpi: {}, sec: [], recs: [], alerts: [] }) } } }; } });
  c.window = { addEventListener: (k, f) => { on[k] = f; } };
  vm.runInContext(fs.readFileSync('js/mktdash.js', 'utf8'), c);
  const at = t => { now = Date.parse(t + '+03:00'); }, warn = () => body.innerHTML.includes('[warn]'), soon = () => body.innerHTML.includes('[info]يصل تقرير اليوم السابق');
  at('2026-12-23T08:00:00'); idx = { dates: ['2026-12-21', '2026-12-20'], at: 'a' }; await c.mkInit(body);
  assert(soon() && !warn(), 'قبل 10 الصبح ما فيه تنبيه أصفر');
  at('2026-12-23T10:01:00'); await c.mkFresh(); assert(warn() && !soon(), 'بعد 10 بدون تقرير: تنبيه أصفر');
  at('2026-12-23T10:20:00'); fail = true; await c.mkFresh(); assert(warn(), 'انقطاع النت ما يمسح الصفحة'); fail = false;
  at('2026-12-23T10:40:00'); idx = { dates: ['2026-12-22', '2026-12-21', '2026-12-20'], at: 'b' };
  doc.hidden = true; let n = reads; await c.mkFresh(); assert.equal(reads, n, 'ما يقرأ والصفحة مخفية'); doc.hidden = false;
  await on.visibilitychange(); assert.equal(c.MK.date, '2026-12-22'); assert(!warn() && !soon(), 'التقرير وصل: التنبيه يختفي بدون تحديث الصفحة');
  c.mkDay(-1); await new Promise(r => setTimeout(r)); assert.equal(c.MK.date, '2026-12-21'); assert(!warn(), 'يوم قديم بدون تنبيه');
  at('2026-12-23T11:40:00'); idx = { ...idx, at: 'c' }; await c.mkFresh(); assert.equal(c.MK.date, '2026-12-21', 'اللي فاتح يوم قديم يبقى عليه');
  at('2026-12-24T08:00:00'); await c.mkInit(body); c.mkDay(1); await new Promise(r => setTimeout(r)); assert(soon());
  at('2026-12-25T08:00:00'); await c.mkInit(body); assert(warn(), 'ناقص يومين: تنبيه حتى قبل 10');
  n = reads; now += 1000; await c.mkFresh(); assert.equal(reads, n, 'ما يكرر القراءة خلال دقيقة');
  console.log('التحديث التلقائي والتنبيه: ناجح');
}
