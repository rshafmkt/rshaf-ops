// فرع وشفت الموظف: يطلع من الدوام، الناقص، السائقين، التنقلات بتاريخها، والتقرير الشهري والتصدير
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const add = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const J = x => JSON.parse(JSON.stringify(x)), T = '2026-12-28';
const c = vm.createContext({ console, window: {}, opsAddDays: add, bizDate: () => T, esc: s => String(s).replace(/</g, '&lt;'), ic: () => '', isOnLeave: s => !!s.lv, _empName: id => 'مشرف ' + id });
{ const u = fs.readFileSync('js/ui.js', 'utf8'); vm.runInContext(u.slice(u.indexOf('var AR_N')), c); } // arC من js/ui.js
vm.runInContext(fs.readFileSync('js/empbranch.js', 'utf8'), c);
const at = (st, x) => ({ att: { enabled: true, branchId: 'b1', branchName: 'أ', start: st, ...x } });
assert.deepEqual(J(c.bzOf(at('08:00'))), { bid: 'b1', name: 'أ', sh: 'am' }); assert.equal(c.bzOf(at('16:00')).sh, 'pm'); assert.equal(c.bzOf(at('00:30')).sh, 'pm'); assert.equal(c.bzOf(at('14:00')).sh, 'pm');
assert.equal(c.bzMiss({}), 'الفرع والشفت'); assert.equal(c.bzMiss(at('')), 'الشفت'); assert.equal(c.bzMiss(at('08:00')), ''); assert.equal(c.bzMiss(at('08:00', { enabled: false })), 'الفرع والشفت');
assert.equal(c.bzMiss({ isLabEmp: true }), ''); assert.equal(c.bzMiss({ finalExitDate: T }), ''); assert.equal(c.bzMiss({ finalExitDate: '2026-12-29' }), 'الفرع والشفت'); assert.equal(c.bzMiss({ branchId: 'drivers', branchName: 'السائقين', shift: '' }), '');
// أول تغيير يحفظ اللي قبله، ونفس البيانات ما تسوي سجل
const b2 = { bid: 'b2', name: 'ب', sh: 'pm' }, u = J(c.bzApply(at('08:00'), {}, b2, '2026-12-10'));
assert.deepEqual(u.bsHist, [{ d: '2000-01-01', b: 'أ', bid: 'b1', sh: 'am' }, { d: '2026-12-10', b: 'ب', bid: 'b2', sh: 'pm' }]); assert.equal(u.branchName, 'ب');
assert.equal(c.bzApply(u, {}, b2).bsHist, undefined); assert.equal(c.bzApply(at('08:00'), {}, { bid: 'b1', name: 'أ', sh: 'am' }).bsHist, undefined); assert.deepEqual(J(c.bzApply(null, {}, { bid: '', name: '', sh: '' })), {});
const u2 = J(c.bzApply(u, {}, { bid: 'b3', name: 'ج', sh: 'am' }, '2026-12-10')); assert.equal(u2.bsHist.length, 2); assert.equal(u2.bsHist[1].b, 'ج'); // نقلتين نفس اليوم: الأخيرة بس
// مكان الحضور يتبع النقل، إلا السائقين واللي حضوره موقف
assert.equal(c.bzAtt(at('08:00'), b2).branchId, 'b2'); assert.equal(c.bzAtt(at('08:00'), { bid: 'drivers', name: 'السائقين' }), null); assert.equal(c.bzAtt(at('08:00', { enabled: false }), b2), null); assert.equal(c.bzAtt({}, b2), null);
// التقرير
const A = { id: '1', name: '<b>سعد', supervisorId: 'x', ...u }, L = [A, { id: '2', name: 'هند', ...at('08:00') }, { id: '3', name: 'ناصر', branchId: 'drivers', branchName: 'السائقين', shift: '' }, { id: '4', name: 'فهد' },
  { id: '5', name: 'طلع قبل', finalExitDate: '2026-11-30', ...at('08:00') }, { id: '6', name: 'طلع في الشهر', finalExitDate: '2026-12-15', ...at('08:00') }, { id: '7', name: 'بعد الشهر', createdAt: '2027-01-02', ...at('08:00') }, { id: '8', name: 'معمل', isLabEmp: true }];
assert.deepEqual(J(c.bzSegs(A, '2026-12-01', '2026-12-31')).map(x => [x.from, x.to, x.b]), [['2026-12-01', '2026-12-09', 'أ'], ['2026-12-10', '2026-12-31', 'ب']]);
assert.deepEqual(J(c.bzSegs(A, '2027-01-01', '2027-01-31')).map(x => x.b), ['ب']); assert.deepEqual(J(c.bzSegs(A, '2026-11-01', '2026-11-30')).map(x => x.b), ['أ']);
const m = c.bzMonth(L, '2026-12'); assert.deepEqual(J(m.names), ['أ', 'ب', 'السائقين']); assert.deepEqual(J(m.br['أ'].am.map(o => o.s.id)), ['1', '2', '6']); assert.equal(m.moves.length, 1); assert.deepEqual(J(m.miss.map(s => s.id)), ['4']); assert.equal(m.lab.length, 1); assert.equal(m.me, '2026-12-31');
const h = c.bzReportHtml(L, '2026-12'); assert.ok(!h.includes('<b>سعد') && h.includes('&lt;b>سعد') && h.includes('(01/12 إلى 09/12)') && h.includes('خروج نهائي 15/12') && h.includes('4 موظفين في فرعين'), h.slice(0, 2500));
// التصدير: مرتب بالفرع ثم الشفت، والسائقين والمعمل بعدهم، والناقص آخر، واللي طلع ما ينكتب
assert.deepEqual(J(c.bzRows(L)).slice(1).map(r => r[2]), ['بعد الشهر', 'هند', '<b>سعد', 'ناصر', 'معمل', 'فهد']); assert.deepEqual(J(c.bzRows(L)[6]).slice(0, 2), ['ناقص', 'ناقص']);
console.log('فرع وشفت الموظفين: كل الفحوصات نجحت');
