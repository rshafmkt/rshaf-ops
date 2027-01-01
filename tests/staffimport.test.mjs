// رفع ملف الموظفين: قراءة الأوراق، المحظور ما ينقرا، المكرر، التداخل، والإجازات ما تنخصم مرتين.  node tests/staffimport.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const add = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), T = '2026-12-29';
const c = vm.createContext({ console, window: {}, opsAddDays: add, opsNow: () => ({ date: T }), _appCfg: {}, L: a => a, esc: String, TextDecoder, attDays: (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1,
  arC: (n, w) => n + ' ' + w, listItems: () => [{ id: 'natId', kind: 'هوية أو جواز' }], subLeaves: s => s.leaves || [] });
for (const f of ['xlsxsafe', 'leavebal', 'staffimport']) vm.runInContext(fs.readFileSync('js/' + f + '.js', 'utf8'), c);
vm.runInContext(fs.readFileSync('js/profiles.js', 'utf8').match(/function _pfNum[^\n]*/)[0], c);
const A = ['الاسم عربي', 'رقم الاقامة', 'رقم الجوال', 'رقم الآيبان', 'رقم الجواز', 'تاريخ الالتحاق بالعمل', 'الراتب', 'أيام الخدمة'], B = ['الاسم', 'رقم الإقامة', 'الإجازة المستخدمة'], C = ['الاسم', 'رقم الاقامة', 'بداية الاجازة 1', 'عودة الاجازة 1', 'بداية الاجازة ٢', 'نهاية الاجازة ٢'];
const sh = (...S) => ({ d1904: false, sheets: S.map((rows, i) => ({ name: 's' + i, cut: false, rows: rows.map((r, j) => Object.assign([...r], { n: j + 1 })) })) }), J = x => JSON.parse(JSON.stringify(x));
const r = J(c.siParse(sh([A, ['عامل أول', 2000000001, 9665, 'IBAN1', 'PASS1', '2025-11-30', 987654, 365], ['عامل ثاني', '2000000002', '', '', '', '', '', ''], ['عامل ثالث', 2000000003, '', '', '', '2026-11-20', '', 10], ['عامل ثالث', 2000000004, '', '', '', '2026-11-20', '', 10], ['الإجمالي', '', '', '', '', '', 5]],
  [B, ['عامل أول', 2000000001, 10]], [C, ['عامل اول', '2000000001', '2026-03-01', '2026-03-08', '2026-05-01', '2026-05-03'], ['شخص غريب', 2000000009, '2026-03-01', '2026-03-08']]), T));
assert.equal(r.asOf, '2026-11-30'); assert.equal(r.rows.length, 4); assert(!/IBAN|PASS1|987654|9665/.test(JSON.stringify(r)));
const [p1, p2, p3, p4] = r.rows; assert.deepEqual(p1.lv, [{ start: '2026-03-01', end: '2026-03-07' }, { start: '2026-05-01', end: '2026-05-03' }]); assert.equal(p1.used, 10); assert.deepEqual([p1.bad, p1.warn], [[], []]);
assert(/غير مكتوب/.test(p2.bad[0]) && /مكرر/.test(p3.bad[0]) && /غير موجود/.test(p4.bad[0]));
const lv = c.siLv(p1, r.asOf); assert.deepEqual(J(lv), { start: '2025-11-30', annual: 21, used0: 10, asOf: '2026-11-30', adj: [] }); assert.equal(c.lbCalc(lv, p1.lv, [], T).used, 10);
assert.throws(() => c.siParse(sh([['شيء'], [1]]), T), /غير موجودة/);
// الموجود: بالرقم، ثم بالاسم، والمشابه ينسأل عنه
const cards = [{ pid: 'a', name: 'عامل', o: {} }, { pid: 'b', name: 'اسم قديم', o: {} }], rows = [J(p1), { name: 'فلان', iq: '2000000007', lv: [], bad: [], warn: [] }];
c.siMatch(rows, cards, { b: { vals: { natId: '2000000007' } } }); assert.equal(rows[0].card, null); assert.equal(rows[0].like[0].pid, 'a'); assert.equal(rows[1].card.pid, 'b');
// المكتوب ما يتغير، والرصيد المسجّل ما تنزاد عليه إجازات تخصم منه
const S = c.SI; S.asOf = r.asOf; S.docs = { a: { vals: { natId: '2000000008' }, lv: { start: '2025-01-01', used0: 0, asOf: '' } } }; const f = J(c.siFill(p1, { pid: 'a', o: {} })); assert.equal(f.any, false); assert.equal(f.note.length, 3);
// رقم داخل الاسم يوقف وما ينعرض، والاسم المفرد ينسأل عنه، ورقم البطاقة ثابت وما فيه رقم الإقامة
const q = J(c.siParse(sh([A, ['عامل 2000 000 009', 2000000009, '', '', '', '2025-01-01 00:00:00', '', '']]), T)).rows[0]; assert.ok(/رقم طويل/.test(q.bad[0])); assert.ok(!/2000/.test(q.name)); assert.equal(q.start, '2025-01-01');
const one = [{ name: 'عامل', start: '2025-01-01', iq: '', lv: [], bad: [], warn: [] }]; c.siMatch(one, cards, {}); assert.equal(one[0].card, null); assert.equal(one[0].like[0].pid, 'a');
assert.equal(c.siId({ name: 'أحمد علي', start: '2025-01-01', iq: '1' }), c.siId({ name: 'احمد  على', start: '2025-01-01', iq: '2' })); assert.notEqual(c.siId({ name: 'أحمد علي', start: '2025-01-01' }), c.siId({ name: 'أحمد علي', start: '2025-01-02' }));
// خروج نهائي قادم ينكتب مع الحفظ وبتأكيد، والماضي ينذكر بس. والإجازة الناقصة تزيد على «المستخدم» مرة وحدة، والمتداخلة ما تُنقل
const Q = ['الاسم', 'بداية الاجازة', 'نهاية الاجازة', 'تُخصم من الرصيد', 'خروج نهائي'], base = [A, ['عامل أول', 2000000001, '', '', '', '2025-11-30', '', 365]], use = [B, ['عامل أول', 2000000001, 10]], old = [C, ['عامل أول', 2000000001, '2026-03-01', '2026-03-11']];
const w = J(c.siParse(sh(base, use, old, [Q, ['عامل أول', '2026-05-22', '2026-05-31', 'نعم', '2027-02-08']]), T)).rows[0];
S.asOf = '2026-11-30'; assert.equal(c.siUsed(w, '2026-11-30'), 20); assert.equal(w.used, 10); assert.equal(w.fx, '2027-02-08'); assert(!('cut' in c.siLeaves([], w.lv).leaves[0])); assert.equal(c.lbCalc(c.siLv(w, '2026-11-30'), w.lv, [], T).used, 20); assert(!w.warn.some(x => /مجموع الإجازات/.test(x)), w.warn.join()); assert(c.siWarn({ ...w, like: [] , card: null }).some(x => /خروج نهائي من 2027-02-08/.test(x)));
const w2 = J(c.siParse(sh(base, use, old, [Q, ['عامل أول', '2026-03-05', '2026-03-20', 'نعم', '2026-12-01']]), T)).rows[0]; assert.equal(w2.used, 10); assert.equal(w2.lv.length, 1); assert(!w2.fx); assert(w2.warn.some(x => /تتداخل/.test(x)) && w2.warn.some(x => /ليس تاريخاً قادماً/.test(x)));
// ترتيب الأوراق ما يغيّر الناتج، وتغيير «محسوبة حتى» ينحسب من جديد: كل إجازة «تُخصم» تنقص مرة وحدة وكاملة
const q4 = (a, b, o) => J(c.siParse(sh(...(o ? [base, use, [Q, ['عامل أول', a, b, 'نعم', '']], old] : [base, use, old, [Q, ['عامل أول', a, b, 'نعم', '']]])), T)).rows[0], us = (p, d) => c.lbCalc(c.siLv(p, d), p.lv, [], T).used;
for (const o of [0, 1]) for (const [a, b] of [['2026-03-01', '2026-03-10'], ['2026-03-05', '2026-03-20']]) { const p = q4(a, b, o); assert.equal(c.siUsed(p, '2026-11-30'), 10); assert.equal(p.lv.length, 1); assert(p.warn.some(x => /تتداخل مع إجازة أخرى/.test(x))); }
const in1 = q4('2026-05-22', '2026-05-31'), x1 = q4('2026-11-25', '2026-12-05'), af = q4('2026-12-10', '2026-12-12'); for (const d of ['2026-04-30', '2026-05-25', '2026-11-30', '2026-12-15']) assert.equal(us(in1, d), 20, d); for (const d of ['2026-11-20', '2026-11-30', '2026-12-15']) { assert.equal(us(x1, d), 21, d); assert.equal(us(af, d), 13, d); }
assert(c.siWarn({ ...x1, like: [], card: null }).some(x => /6 يوم حتى 2026-11-30/.test(x)));
// رصيده مسجّل من قبل: إجازة «تُخصم» ما تُنقل ولا ينقال إنها انضافت. والخروج لموظف القسم أو لمن له خروج مسجّل ما ينقال إنه يُسجَّل، واللي وصل يومه ما ينكتب
S.docs = { z: { vals: {}, lv: { start: '2025-11-30', used0: 10, asOf: '2026-11-30' } } }; const zc = { pid: 'z', col: 'subEmployees', o: {} }, zf = c.siFill({ ...in1, iq: '' }, zc); assert(!zf.lvs.some(l => l.start === '2026-05-22')); assert(zf.note.some(x => /لم تُنقل لأن رصيده مسجّل/.test(x))); assert(!c.siWarn({ ...in1, card: zc, like: [] }).some(x => /تُضاف إلى المستخدم/.test(x)));
const sv = (card, like, pick) => c.siWarn({ ...w, card, like: like || [], pick }).some(x => /ويُسجَّل مع الحفظ/.test(x)); assert(sv({ ...zc })); assert(!sv({ ...zc, col: 'employees' })); assert(!sv(null, [{ ...zc, o: { finalExitDate: '2027-03-01' } }], 'z')); assert(!sv(null, [zc], '')); assert(sv(null, [zc], 'new'));
assert.equal(Object.keys(c.siFx({ fx: T })).length, 0); assert(c.siWarn({ ...w, fx: T, card: null, like: [] }).some(x => /ليس تاريخاً قادماً/.test(x))); assert(!c.siFill({ ...w, fx: T }, zc).fx);
assert(J(c.siParse(sh(base, use, [Q, ['عامل أول', '2026-05-22', '2026-05-31', 'صح', '2026-12-30']]), '2026-12-15')).rows[0].warn.some(x => /غير معروفة/.test(x)));
assert.deepEqual(Object.keys(c.siFx({ fx: '2027-02-08' })), ['finalExitDate', 'finalExitAt', 'finalExitNote']); assert.equal(Object.keys(c.siFx({})).length, 0);
const oneK = [{ pid: 'k', name: 'سالم', o: {} }], roK = [{ name: 'سالم', lv: [], bad: [], warn: [] }, { name: 'سالم', sys: 'سالم', lv: [], bad: [], warn: [] }]; roK.forEach(x => c.siMatch([x], oneK, {})); assert(!roK[0].card && roK[0].like.length === 1, 'اسم من كلمة وحدة ينسأل عنه'); assert.equal(roK[1].card.pid, 'k', 'المكتوب في «الاسم في النظام» ما ينسأل عنه');
// نفس البداية: الأطول يبقى مهما كان ترتيب الملفات، والسلسلة ما يضيع منها شي
const QQ = (...L) => L.map(([a, b]) => [Q, ['عامل أول', a, b, 'نعم', '']]), two1 = ['2026-05-01', '2026-05-10'], two2 = ['2026-05-01', '2026-05-05'];
for (const L of [[two1, two2], [two2, two1]]) assert.equal(c.siUsed(J(c.siParse(sh(base, use, ...QQ(...L)), T)).rows[0], '2026-11-30'), 20);
assert.equal(c.siUsed(J(c.siParse(sh(base, use, ...QQ(['2026-05-01', '2026-05-10'], ['2026-05-08', '2026-05-20'], ['2026-05-15', '2026-05-24'])), T)).rows[0], '2026-11-30'), 30);
// موجود وله إجازة مسجّلة: المعاينة = اللي يطلع بعد الحفظ، والمتداخلة بتاريخ مختلف تنذكر وما تُنقل
for (const [hv, l, used] of [[['2026-11-25', '2026-12-02'], { start: '2026-11-25', end: '2026-12-10', cut: true }, 10], [['2026-12-01', '2026-12-20'], null, 30], [['2026-12-28', '2026-12-31'], { start: '2026-12-28', end: '2027-01-20' }, 10], [['2026-12-01', '2026-12-05'], { start: '2026-12-01', end: '2026-12-05' }, 10]]) {
  const o = { leaves: [{ start: hv[0], end: hv[1] }] }, cd = { pid: 'y', col: 'subEmployees', o }, p = { ...J(w), fx: undefined, iq: '', used, lv: l ? [l] : [], card: cd, like: [] }; S.docs = { y: { vals: {} } };
  const f = c.siFill(p, cd), after = c.lbCalc(f.lv, c.lbSubLeaves({ leaves: [...o.leaves, ...J(f.lvs)] }), [], T); assert.equal(c.siBal(p).left, after.left);
  const part = !!l && (l.start !== hv[0] || l.end !== hv[1]); assert.equal(c.siWarn(p).some(x => /تتداخل مع إجازة مسجّلة في النظام/.test(x)), part); assert(!part || !c.siWarn(p).some(x => /تلقائياً/.test(x))); assert.equal(after.left < 0, c.siWarn(p).includes('الرصيد سالب'));
}
assert(c.siWarn({ ...J(in1), start: '2026-12-15', card: null, like: [] }).some(x => /لا تُحسب/.test(x)));
console.log('رفع ملف الموظفين: كل الفحوصات نجحت');
