// اختبار تقارير المخزون: قراءة الشيت (syncInv) ومنطق الصفحة. بيانات وهمية.
import fs from 'fs'; import vm from 'vm'; import crypto from 'crypto'; import assert from 'assert';
const H = { Transfers: ['System', 'Transfer No', 'From', 'To', 'Sent At', 'Received At', 'Items', 'Items With Diff'], Adjustments: ['System', 'Op No', 'Place', 'Place Type', 'At', 'Reason', 'Items', 'By'],
  Counts: ['System', 'Op No', 'Place', 'Place Type', 'At', 'Items', 'Items With Diff', 'By'], Places: ['System', 'Place', 'Place Type', 'Last Count', 'Items'], Info: ['Key', 'Value'] };
const base = () => ({
  Transfers: [['Foodics', '000001', 'المعمل', 'ف1', '2026-12-01 9:05', '2026-12-02 10:00', '5', '0'], ['Foodics', '000002', 'المعمل', 'ف1', '2026-12-01 09:05', '2026-12-03 01:00', '5', '2'],
    ['Foodics', '000003', 'المعمل', 'ف2', '2026-11-29 09:05', '', '5', ''], ['RETM', '000003', 'المعمل', 'ف3', '2026-12-10 08:00', '', '4', '']],
  Adjustments: [['Foodics', 'QA-1', 'المعمل', 'معمل', '2026-12-02 07:49', 'مبيعات', '2', 'منفّذ أ']],
  Counts: [['Foodics', 'C-1', 'المستودع', 'مستودع', '2026-12-17 08:00', '20', '3', 'منفّذ ب'], ['Foodics', 'C-2', 'المستودع', 'مستودع', '2026-12-23 01:21', '1', '1', '']],
  Places: [['Foodics', 'المستودع', 'مستودع', '2026-12-23', '1'], ['Foodics', 'ف1', 'فرع', '2026-05-02', '40'], ['RETM', 'ف3', 'فرع', '', '']],
  Info: [['From', '2026-10-01'], ['Foodics Updated', '2026-12-24 6:30'], ['Foodics Status', 'OK'], ['RETM Updated', '2026-12-24 06:31'], ['RETM Status', 'OK']] });
const run = (t, head = H) => {
  const w = {}, props = {}, logs = [];
  const ctx = vm.createContext({ console, Logger: { log: x => logs.push(x) }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    Utilities: { base64Encode: b => Buffer.from(b).toString('base64'), computeDigest: (_, s) => crypto.createHash('md5').update(s).digest(), DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 } },
    SpreadsheetApp: { openById: () => ({ getSheetByName: n => t[n] && { getDataRange: () => ({ getDisplayValues: () => [head[n], ...t[n]] }) } }) } });
  vm.runInContext(fs.readFileSync('RshafOpsSync.gs', 'utf8'), ctx);
  ctx.n = 0; ctx.opsSignIn_ = () => 'T'; ctx.setDoc_ = (_, c, id, d) => { w[c + '/' + id] = d; ctx.n++; };
  return { ctx, w, logs };
};
let r = run(base()); r.ctx.syncInv();
const d = JSON.parse(r.w['invReports/current'].data);
assert.deepEqual(d.pending.map(x => x.sys + x.no), ['foodics000003', 'retm000003'], 'الصفر أول الرقم يبقى، ونفس الرقم في نظامين مو تكرار');
assert.deepEqual(d.issues.map(x => x.no), ['000002']); assert.deepEqual(d.months['2026-12'], { sent: 2, ok: 2, late: 1, diff: 1 }, 'رتم برا حركة الشهر لين أول استلام');
assert.equal(d.pending[0].sent, '2026-11-29 09:05'); assert.equal(d.sys.foodics.at, '2026-12-24 06:30'); assert.equal(d.retmFirst, '');
assert.equal(d.places[0].last, '2026-12-23'); assert.equal(d.places[0].full, '2026-12-17', 'جرد مادة وحدة ما ينحسب كامل'); assert.equal(d.places[2].full, '');
r.ctx.syncInv(); assert.equal(r.ctx.n, 1, 'ما يعيد الكتابة لو ما تغيّر شي');
const bad = (f, re, head) => { const t = base(); f(t); const x = run(t, head); assert.throws(() => x.ctx.syncInv(), re); assert.equal(x.ctx.n, 0, 'الغلط ما يكتب'); };
bad(t => { delete t.Counts; }, /inv: تبويب مفقود/); bad(() => {}, /inv: عمود مفقود/, { ...H, Transfers: H.Transfers.slice(1) });
bad(t => { t.Transfers[0][4] = '1/12/2026'; }, /inv: تاريخ غير صحيح في/); bad(t => { t.Transfers.push(t.Transfers[0]); }, /مكرر/);
bad(t => { t.Transfers[0][5] = '2026-11-01'; }, /قبل الإرسال/); bad(t => { t.Places[0][2] = 'س'; }, /inv: قيمة غير معروفة في/); bad(t => { t.Adjustments[0][6] = 'كثير'; }, /inv: رقم غير صحيح في/);
{ const t = base(); t.Info = []; const x = run(t); x.ctx.syncInv(); assert.equal(x.ctx.n, 0, 'شيت فاضي ما يكتب'); }
console.log('syncInv: ناجح');

// الصفحة
{
  let now = 0; const D2 = class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
  const c = vm.createContext({ Date: D2, Intl, esc: x => String(x).replace(/</g, '&lt;') }); c.window = c;
  vm.runInContext(fs.readFileSync('js/ui.js', 'utf8') + fs.readFileSync('js/invreports.js', 'utf8'), c);
  const due = (type, full, t) => { const s = c.ivDue({ type, full }, t); return s.k + ' ' + s.due; };
  assert.equal(due('lab', '', '2026-12-24'), 'wait 2026-12-25'); assert.equal(due('lab', '', '2026-12-25'), 'today 2026-12-25'); assert.equal(due('lab', '2026-12-17', '2026-12-26'), 'late 2026-12-25');
  assert.equal(due('lab', '2026-12-23', '2026-12-24'), 'ok 2026-12-25', 'جرد قبل الموعد بيومين'); assert.equal(due('lab', '2026-12-28', '2027-01-10'), 'ok 2026-12-25', 'جرد متأخر يقفل الموعد');
  assert.equal(due('branch', '2026-05-02', '2026-12-30'), 'wait 2027-01-02', 'مواعيد قبل بداية النظام ما تنحسب فايتة'); assert.equal(due('branch', '2026-05-02', '2027-01-03'), 'late 2027-01-02');
  assert.equal(due('store', '', '2027-02-28'), 'today 2027-02-28', 'شهر قصير'); assert.equal(due('store', '2027-01-31', '2027-03-01'), 'late 2027-02-28');
  const show = async (data, t) => { now = Date.parse(t + ':00+03:00'); c._mkDoc = async () => ({ d: data, updated: 'x' }); const b = { innerHTML: '' }; c.IV.ym = ''; await c.ivInit(b); return b; };
  let b = await show(d, '2026-12-24T09:00');
  assert(b.innerHTML.includes('فروع رتم: بالطريق') && b.innerHTML.includes('000003') && !b.innerHTML.includes('آخر سحب ناجح'));
  assert(/<b class="ui-warn-t">1<\/b><span>تحويل معلّق حالياً/.test(b.innerHTML), 'معلّقات رتم برّا العدد لين أول استلام');
  b = await show({ ...d, retmFirst: '2026-12-24 08:00' }, '2026-12-24T09:00'); assert(/<b class="ui-warn-t">2<\/b>/.test(b.innerHTML) && !b.innerHTML.includes('فروع رتم: بالطريق'));
  c.ivTab('adj'); assert(b.innerHTML.includes('منفّذ أ') && b.innerHTML.includes('غير محسوبة ضمن مبيعات الفروع'));
  c.ivTab('cnt'); assert(b.innerHTML.includes('جرد جزئي') && b.innerHTML.includes('لا يوجد جرد في 2026'));
  assert.equal(c.ivOld({ full: '' }, '2026-12-24'), true); assert.equal(c.ivOld({ full: '2026-11-19' }, '2026-12-24'), false); assert.equal(c.ivOld({ full: '2026-11-18' }, '2026-12-24'), true);
  { const n = d.places.filter(p => c.ivOld(p, '2026-12-24')).length; assert(n && b.innerHTML.includes('>' + n + '</b><span>مكان بدون جرد كامل'), 'الجرد القديم يطلع حتى لو ما فات موعد'); }
  c.ivMonth(-1); assert.equal(c.IV.ym, '2026-11'); c.ivMonth(-1); c.ivMonth(-1); assert.equal(c.IV.ym, '2026-10', 'ما يرجع قبل بداية السحب'); 
  c.ivTab('tr'); b = await show(d, '2026-12-25T10:01'); assert(b.innerHTML.includes('آخر سحب ناجح من فودكس'), 'بعد 10 بدون سحب اليوم');
  b = await show(d, '2026-12-25T08:00'); assert(!b.innerHTML.includes('آخر سحب ناجح'), 'قبل 10 ما فيه تنبيه');
  b = await show({ ...d, sys: { ...d.sys, retm: { at: '2026-12-23 06:31', st: 'ERROR' } } }, '2026-12-24T07:00'); assert(b.innerHTML.includes('آخر سحب ناجح من رتم') && !b.innerHTML.includes('ناجح من فودكس'));
  assert((await show(null, '2026-12-24T09:00')).innerHTML.includes('تعذّرت قراءة البيانات'));
  console.log('صفحة المخزون: ناجحة');
}
