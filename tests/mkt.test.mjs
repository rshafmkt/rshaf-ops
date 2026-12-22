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
