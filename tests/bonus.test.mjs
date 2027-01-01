// البونص: شروطه ونسبه، و«غير مكتمل» بدون أرقام، وخانات الإدخال. وتكلفة الهدر وقت التسجيل.  node tests/bonus.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const rd = f => fs.readFileSync('js/' + f + '.js', 'utf8'), J = x => JSON.parse(JSON.stringify(x));
const fn = (f, ...ns) => ns.map(n => { const s = rd(f), i = s.search(new RegExp('^(async )?function ' + n + '\\(', 'm')); assert(i >= 0, f + ':' + n); const l = s.slice(i, s.indexOf('\n', i)); return l.endsWith('}') ? l : s.slice(i, s.indexOf('\n}', i) + 2); }).join('\n');
const el = {}, msgs = [], saved = [], B = { branchId: 'b', name: 'فرع' }, E = { id: 'A', name: 'مشرف', branches: [B] };
const c = vm.createContext({ console, setTimeout: () => 0, emps: [E], curUser: E, supEmps: () => [E], supType: () => 'branch', _isOvCopy: () => false, amt: k => ({ bonusEmp: 4, bonusSup: 1, bonusOps: 0.5, noteDeduct: 10 })[k], RS_LOC: 'en', ic: () => '', esc: String, arC: (n, w) => n + ' ' + w, _monthName: m => 'ش' + m, _fmtNum: String,
  UI: { note: t => '<note>' + t + '</note>' }, alert: m => msgs.push(m), closeM() {}, showM() {}, document: { getElementById: i => el[i] }, _salesTargets: [], _salesActual: [], window: {} });
vm.runInContext(rd('bonus') + '\n' + fn('records', 'rptBonus') + '\n' + fn('equipment', 'invCostAt', 'invCostKeep', 'kpiItemCost'), c);
c.fbAdd = async (k, d) => { saved.push(J(d)); return { name: 'x/1' }; }; c.fbUp = async (k, i, d) => { saved.push(J(d)); };
const set = (sales, avg, prev, d, tAvg = 30) => { c._salesTargets = [{ year: 2027, quarter: 1, branchId: 'b', months: { 2: { sales: 100000, avgBill: tAvg } } }]; c._salesActual = [{ year: 2027, month: 2, branchId: 'b', actualSales: sales, actualAvg: avg }, { year: 2027, month: 1, branchId: 'b', actualSales: 1, actualAvg: prev }]; vm.runInContext('_bonusData=' + JSON.stringify(d ? { 'b_2027_2': { branchId: 'b', ...d } } : {}), c); return c.calcBranchBonus(B, 'b', 2, 2027); };
const P = r => [r.avgPts, r.satisfactionPts, r.servicePts, r.bonusPct, r.tier, r.incomplete], Z = { gmapNeg: 0, excelNeg: 0 };
// الشروط كما كانت لما تنكتب الأرقام
assert.deepEqual(P(set(100000, 31, 30, Z)), [100, 100, 100, 100, 1, false]); assert.deepEqual(P(set(95000, 31, 30, Z)), [100, 100, 100, 100, 0.5, false]); assert.deepEqual(P(set(94999, 31, 30, Z)), [0, 100, 100, 0, 0, false]);
assert.deepEqual(P(set(120000, 30, 29.6, { gmapNeg: 3, excelNeg: 2 })), [50, 85, 90, 75, 1, false]); assert.deepEqual(P(set(120000, 29, 30, { gmapNeg: 30, excelNeg: 0 })), [0, 0, 100, 33, 1, false]);
// بدون أرقام: غير مكتمل، بدون مبلغ
for (const [d, need] of [[null, 2], [{ empCount: 3 }, 2], [{ gmapNeg: 0 }, 1], [{ excelNeg: 0, gmapNeg: null }, 1], [{ gmapNeg: '', excelNeg: 1 }, 1]]) {
  const r = set(100000, 31, 30, d); assert.equal(r.incomplete, true); assert.equal(r.need.length, need); assert.equal(r.bonusPct, 0); assert.equal(r.salesAchieved, true, 'يبقى ظاهراً في الإدخال');
  const s = c.calcBonusShares({ emp: E, branch: B, bid: 'b' }, 2, 2027); assert.deepEqual([s.empPool, s.primary], [0, 0]);
  const h = c.bonusCalculatorHtml([{ emp: E, branch: B, bid: 'b' }], 2, 2027); assert.match(h, /غير مكتمل.*فرع \(/); assert.doesNotMatch(h, /لا توجد فروع مستحقة/); assert.match(c.supBonusEntitlementHtml(E, 2, 2027), /لم يُحسب بعد: 1 فرع/); assert.equal(c.rptBonus(E, 2, 2027)[1][5], 'غير مكتمل');
}
set(94000, 31, 30, null); assert.equal(c.calcBranchBonus(B, 'b', 2, 2027).incomplete, false); assert.deepEqual(J(c.rptBonus(E, 2, 2027)[1]).slice(3), ['غير متوفر', 'غير متوفر', '0%']);
set(100000, 31, 30, { ...Z, empCount: 4 }); { const s = c.calcBonusShares({ emp: E, branch: B, bid: 'b' }, 2, 2027); assert.deepEqual([s.empPool, s.perEmp, s.primary], [400, 100, 100]); assert.doesNotMatch(c.supBonusEntitlementHtml(E, 2, 2027), /لم يُحسب بعد/); }
// شاشات المدير والمشرف
Object.assign(el, { 'bonus-results': {}, 'bn-month': { value: '2' }, 'bn-year': { value: '2027' }, 'sup-bonus-results': {}, 'sb-month': { value: '2' }, 'sb-year': { value: '2027' } });
for (const [d, yes] of [[null, true], [Z, false]]) { set(100000, 31, 30, d); c.renderBonusResults(); c.renderSupBonusResults(); for (const i of ['bonus-results', 'sup-bonus-results']) assert.equal(/غير مكتمل/.test(el[i].innerHTML), yes, i); assert.equal(/لم تُكتب تقييمات قوقل/.test(el['bonus-results'].innerHTML), yes); }
// الإدخال: كل خانة برقمها، والفاضي ما ينحفظ، والصفر ينحفظ
const open = d => { set(100000, 31, 30, d); c.window._bdeQualified = [{ bid: 'b', branch: B }]; Object.assign(el, { 'bde-branch': { value: 'b' }, 'bde-form': {}, fok: {} }); c.loadBonusEntryData(2, 2027); return ['bde-neg', 'bde-srv'].map(i => new RegExp('id="' + i + '"[^>]* value="([^"]*)"').exec(el['bde-form'].innerHTML)[1]); };
assert.deepEqual(open({ gmapNeg: 3, excelNeg: 2 }), ['3', '2'], 'شكاوى الخدمة ما تنجمع مع التقييمات'); assert.deepEqual(open(Z), ['0', '0']); assert.deepEqual(open(null), ['', '']);
el['bde-neg'] = { value: '0' }; el['bde-srv'] = { value: '' }; await c.saveBonusEntry(2, 2027); assert.equal(saved.length, 0); assert.match(msgs.pop(), /يجب كتابة الرقمين/);
el['bde-srv'].value = '0'; await c.saveBonusEntry(2, 2027); assert.equal(saved[0].gmapNeg, 0); assert.equal(saved[0].excelNeg, 0); assert.equal(c.calcBranchBonus(B, 'b', 2, 2027).bonusPct, 100);
// تكلفة الهدر: تغيير التكلفة ما يغيّر اللي تسجّل قبله
{ let items = [{ id: 'i', name: 'م', cost: 10 }, { id: 'n', name: 'ن' }]; c._listAll = () => items; const old = { itemId: 'i', qty: 5, date: '2026-12-10', at: '2026-12-10T10:00:00Z' }, k = w => c.kpiItemCost(w);
  assert.equal(k(old), 50); const ed = x => { items = c.invCostKeep(items, x); }; ed([{ id: 'i', name: 'م', cost: 12 }, { id: 'n', name: 'ن', cost: 3 }]); const now = { itemId: 'i', qty: 5, date: '2099-01-01', at: '2099-01-01T00:00:00Z' };
  assert.equal(k(old), 50); assert.equal(k({ ...old, at: '' }), 50); assert.equal(k(now), 60); assert.equal(k({ ...old, itemId: 'n' }), 15, 'أول تكلفة تنكتب تنطبق على السابق'); assert(!items[1].costLog);
  ed([{ id: 'i', name: 'م', cost: 12 }]); assert.equal(items[0].costLog.length, 1, 'بدون تغيير ما يزيد سطر'); ed([{ id: 'i', name: 'م', cost: null }]); assert.equal(k(now), null); assert.equal(k(old), 50); ed([{ id: 'i', name: 'م', cost: 20 }]); assert.equal(k(old), 50); assert.equal(k(now), 100);
  // خطأ كتابة انصلح في نفس اليوم ما يثبت. وبعد يوم التغيير ينحسب تغيير جديد
  items = [{ id: 'i', name: 'م', cost: 20 }]; ed([{ id: 'i', name: 'م', cost: 2000 }]); ed([{ id: 'i', name: 'م', cost: 22 }]); assert.equal(items[0].costLog.length, 1); assert.equal(k(old), 100); assert.equal(k(now), 110);
  items[0].costLog[0].to = '2026-12-20T00:00:00Z'; items[0].costAt = '2026-12-20T00:00:00Z'; ed([{ id: 'i', name: 'م', cost: 30 }]); assert.equal(items[0].costLog.length, 2); assert.equal(k(old), 100); assert.equal(k({ ...old, at: '2026-12-25T00:00:00Z' }), 110);
  // تغيير، ثم خطأ بعد 23 ساعة، ثم تصحيحه بعد 25: الخطأ ما يثبت
  const H = h => new Date(Date.now() - h * 36e5).toISOString(); items = [{ id: 'i', name: 'م', cost: 15, costAt: H(23), costLog: [{ to: H(23), c: 10 }] }]; ed([{ id: 'i', name: 'م', cost: 2000 }]); items[0].costLog[0].to = H(25); items[0].costAt = H(2); ed([{ id: 'i', name: 'م', cost: 15 }]);
  assert.equal(k({ ...old, at: H(30) }), 50); assert.equal(k({ ...old, at: H(10) }), 75); assert.equal(k(now), 75); }
// فشل الحفظ ما يظهر كأنه انحفظ
set(100000, 31, 30, null); { const a = c.fbAdd; c.fbAdd = async () => { throw new Error('x'); }; await assert.rejects(c._saveBonusData('b', 'ف', 2, 2027, Z)); assert.equal(c.calcBranchBonus(B, 'b', 2, 2027).incomplete, true); c.fbAdd = a; }
console.log('البونص وتكلفة الهدر: كل الفحوصات نجحت');
