// ملخص الرئيسية (js/homekpi.js): قسم «المالية»، ومؤشر القسم ينتقل مع مجموعته، والمبيعات وفتراتها، وظهور مهام الفروع لكل واحد، واسم القسم على التنبيه. بدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const MODS = new Function('return ' + fs.readFileSync('js/core.js', 'utf8').match(/var MODS=(\[[\s\S]*?\n\]);/)[1])();
const doc = { addEventListener() {}, querySelectorAll: () => [], getElementById: () => null, documentElement: { getAttribute: () => '' } };
const load = (ui, extra) => {
  const c = vm.createContext(Object.assign({ console, URL, Intl, document: doc, window: {}, _appCfg: { ui }, MODS: JSON.parse(JSON.stringify(MODS)), curRole: 'super', curUser: null, emps: [],
    ibUnread: () => false, esc: s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), _isAdmUser: () => false, incSum: p => Object.values(p || {}).reduce((s, v) => s + (Number(v) || 0), 0),
    opsAddDays: (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); } }, extra || {}));
  for (const f of ['js/ui.js', 'js/home.js', 'js/struct.js', 'js/homekpi.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), c);
  vm.runInContext('uxApply()', c); return c;
};
const ids = G => [...G].map(g => g.id), grp = (c, id) => [...c.uxGroups()].find(g => g.id === id);

// ── قسم «المالية» ──
// بدون ترتيب محفوظ: بعد «التشغيل اليومي» مباشرة، وفيه الدخل والمشتريات والمخزون والمستودع، وما تتكرر أيقونة
const d0 = load(undefined), G0 = d0.uxGroups();
assert.deepEqual(ids(G0).slice(0, 2), ['g0', 'g_fin']);
assert.deepEqual([...grp(d0, 'g_fin').m], ['income', 'purchasing', 'inv_reports', 'warehouse']);
const all0 = [...G0].flatMap(g => [...g.m]); assert.equal(new Set(all0).size, all0.length);
assert.ok(!grp(d0, 'g0').m.includes('income') && !grp(d0, 'g0').m.includes('purchasing'));
// ترتيب محفوظ قبل «المالية»: تنضاف مرة وحدة، وتنتقل لها أقسامها من أي مجموعة كانت فيها، والباقي على حاله
const saved = [{ id: 'g0', n: 'التشغيل اليومي', m: ['requests', 'income', 'purchasing', 'ops_tasks'] }, { id: 'g1', n: 'الفريق', m: ['org', 'warehouse', 'team_tasks'] }, { id: 'g2', n: 'الفروع والجودة', m: ['lab', 'inv_reports'] }];
const d1 = load({ groups: saved });
assert.deepEqual(ids(d1.uxGroups()).slice(0, 3), ['g0', 'g_fin', 'g1']);
assert.deepEqual([...grp(d1, 'g0').m].slice(0, 2), ['requests', 'ops_tasks']);
assert.deepEqual([...grp(d1, 'g_fin').m], ['income', 'purchasing', 'inv_reports', 'warehouse']);
assert.deepEqual([...grp(d1, 'g1').m].slice(0, 2), ['org', 'team_tasks']);
// بعد أول حفظ (finSeen): لو حذفتها ما ترجع، ولو نقلت منها قسم يبقى مكانه الجديد
const d2 = load({ groups: saved, finSeen: 1 }); assert.ok(!ids(d2.uxGroups()).includes('g_fin'));
const d3 = load({ finSeen: 1, groups: [{ id: 'g0', n: 'أ', m: ['income'] }, { id: 'g_fin', n: 'المالية', m: ['purchasing'] }] });
assert.ok(grp(d3, 'g0').m.includes('income') && !grp(d3, 'g_fin').m.includes('income'));
// أول حفظ يكتب الترتيب كما يظهر (مع «المالية») ويعلّم finSeen، فما يتغيّر شي بعد الحفظ
{ let put = null; const c = load({ groups: saved }, { loadAppCfg: async () => {}, fbUp: async (col, id, d) => { put = d; }, fbInvalidate() {} }); c.buildHome = () => {};
  assert.equal(await c.uxSave('اسم', u => { u.names = { lab: 'المعمل' }; }), true);
  assert.equal(put.ui.finSeen, 1); assert.deepEqual(put.ui.groups.map(g => g.id).slice(0, 2), ['g0', 'g_fin']); assert.equal(put.ui.names.lab, 'المعمل'); }

// ── المؤشر ينتقل مع قسمه ──
const items = [{ k: 'a', mod: 'requests', tone: 'warn', home: 'wait', title: 'طلب', text: 'صيانة' }, { k: 'b', mod: 'team_tasks', tone: 'info', title: 'مهمة', text: 'جديدة' }, { k: 'c', mod: 'branch_ops', tone: 'bad', home: 'wait', title: 'هدر', text: 'فرع' }];
const c1 = load({ groups: saved, finSeen: 1 }), G1 = c1.uxGroups();
assert.equal(c1.hkGroupOf('requests', G1).id, 'g0'); assert.equal(c1.hkGroupOf('team_tasks', G1).id, 'g1');
assert.equal(c1.hkGroupOf('branch_ops', G1).id, 'g0'); // قسم جديد على الترتيب المحفوظ: مجموعته الأصلية
assert.equal(c1.hkGroupOf('other', G1).id, G1[G1.length - 1].id); // «تنبيهات أخرى»: آخر مجموعة
let h0 = c1.hkCardHtml(G1.find(g => g.id === 'g0'), G1, items, null), h1 = c1.hkCardHtml(G1.find(g => g.id === 'g1'), G1, items, null);
assert.ok(h0.includes('الطلبات') && !h0.includes('مهام الفريق')); assert.ok(h1.includes('مهام الفريق') && !h1.includes('الطلبات'));
// نقل «الطلبات» إلى «الفريق»: مؤشرها يروح معها
const moved = JSON.parse(JSON.stringify(saved)); moved[0].m = moved[0].m.filter(x => x !== 'requests'); moved[1].m.push('requests');
const c2 = load({ groups: moved, finSeen: 1 }), G2 = c2.uxGroups();
h0 = c2.hkCardHtml(G2.find(g => g.id === 'g0'), G2, items, null); h1 = c2.hkCardHtml(G2.find(g => g.id === 'g1'), G2, items, null);
assert.ok(!h0.includes('الطلبات') && h1.includes('الطلبات') && h1.includes('مهام الفريق'));
// مجموعة بدون شي: ما يطلع لها مربع
assert.equal(c2.hkCardHtml(G2.find(g => g.id === 'g2'), G2, [], null), '');
// مهام الفروع: مؤشر النسبة في مجموعة «مهام الفروع اليومية»
assert.ok(c2.hkCardHtml(G2.find(g => g.id === 'g0'), G2, [], { mod: 'ops_tasks', v: '80%', l: 'التزام الفروع اليوم', tone: 'warn' }).includes('التزام الفروع اليوم'));

// ── إخفاء المؤشرات ──
const c3 = load({ kpi: { off: { requests: 1 }, staffOff: { team_tasks: 1 } } });
assert.equal(c3.hkOn('requests'), false); assert.equal(c3.hkOn('team_tasks'), true);
c3.curRole = 'supervisor'; c3.curUser = { id: 's1' }; assert.equal(c3.hkOn('requests'), true); assert.equal(c3.hkOn('team_tasks'), false);
// العناصر: اللي ينتظر إجراء دائماً، والجديد لين ينفتح (مقروء الجرس)، والمخفي ما يدخل
c3.curRole = 'super'; c3._ib = { src: { req: [{ k: 'r1', at: '2026-12-30', home: 'wait' }, { k: 'r2', at: '2026-12-30' }], tt: [{ k: 't1', at: '2026-12-30' }, { k: 't2', at: '2026-12-29' }] } };
c3.ibUnread = i => i.k !== 't2';
assert.deepEqual([...c3.hkItems()].map(i => i.k), ['t1']); // الطلبات مخفية، و t2 مقروءة

// ── مهام الفروع اليومية لكل واحد ──
const c4 = load({ kpi: { ops: { supervisor: 'summary', users: { s2: 'off', s3: 'missed' } } } });
assert.equal(c4.hkOpsMode(), 'summary'); // المدير العام: الملخص فقط افتراضياً
c4.curRole = 'supervisor'; c4.curUser = { id: 's1' }; assert.equal(c4.hkOpsMode(), 'summary');
c4.curUser = { id: 's2' }; assert.equal(c4.hkOpsMode(), 'off'); c4.curUser = { id: 's3' }; assert.equal(c4.hkOpsMode(), 'missed');
c4._isAdmUser = () => true; c4.curUser = { id: 's9' }; assert.equal(c4.hkOpsMode(), 'off'); // بقية الموظفين: لا تظهر إلا لو اختارتها
const c5 = load(undefined); c5.curRole = 'supervisor'; c5.curUser = { id: 'x' }; assert.equal(c5.hkOpsMode(), 'missed');
// وضع «الملخص»: تنبيهات المهام الفائتة تختفي من الشريط الأحمر، والدخل والصور تبقى
assert.equal(c4.hkAlertQuiet({ kind: 'missed' }), true); c4.curUser = { id: 's3' }; assert.equal(c4.hkAlertQuiet({ kind: 'missed' }), false);
c4.curRole = 'super'; assert.equal(c4.hkAlertQuiet({ kind: 'income' }), false);

// ── اسم القسم على التنبيه ──
assert.equal(c1.hkAlertMod({ kind: 'missed' }), 'ops_tasks'); assert.equal(c1.hkAlertMod({ kind: 'income' }), 'income'); assert.equal(c1.hkAlertMod({ kind: 'photo' }), 'ops_tasks');
assert.equal(c1.hkNfMod({ kind: 'escalation', ref: { col: 'requests' } }), 'requests'); assert.equal(c1.hkNfMod({ kind: 'circular', ref: { col: 'circulars' } }), 'circulars');
assert.equal(c1.hkNfMod({ kind: 'stock', ref: { col: 'appStock' } }), 'app_stock'); assert.equal(c1.hkNfMod({ kind: 'escalation', ref: { col: 'teamTasks' } }), 'team_tasks');
assert.ok(c1.hkSecChip('income').includes('الدخل اليومي'));
// الاسم اللي غيّرته المديرة يظهر على التنبيه
assert.ok(load({ names: { income: 'المحاسبة' } }).hkSecChip('income').includes('المحاسبة'));

// ── المبيعات: الفترات والمقارنة ──
const s = load(undefined);
assert.equal(s.hkShift('2027-03-31', -1), '2027-02-28'); assert.equal(s.hkShift('2027-02-28', -1), '2027-01-31'); // آخر الشهر يقابله آخر الشهر
assert.equal(s.hkShift('2027-03-30', -1), '2027-02-28'); assert.equal(s.hkShift('2028-02-29', -12), '2027-02-28');
assert.equal(s.hkShift('2027-01-15', -1), '2026-12-15'); assert.equal(s.hkShift('2026-12-29', -12), '2025-12-29');
let P = s.hkPeriods('2026-12-29'); assert.deepEqual([P.cur.from, P.cur.to, P.cur.full], ['2026-12-21', '2026-12-29', false]); assert.deepEqual([P.prev.from, P.prev.to], ['2026-12-11', '2026-12-20']);
P = s.hkPeriods('2026-12-05'); assert.deepEqual([P.cur.from, P.prev.from, P.prev.to], ['2026-12-01', '2026-11-21', '2026-11-30']);
P = s.hkPeriods('2026-12-20'); assert.equal(P.cur.full, true); assert.equal(P.cur.from, '2026-12-11');
P = s.hkPeriods('2027-02-28'); assert.equal(P.cur.full, true); assert.deepEqual([...Object.values(s.hkSpan(P.cur, -1))], ['2027-01-21', '2027-01-31']);
// الفترة 1–10: الفترة السابقة من الشهر اللي قبله، وكل الطلبات في ثلاث فترات بس
assert.deepEqual(s.hkSalesRanges('2027-01-04').map(r => [r.from, r.to]), [['2026-12-21', '2027-01-04'], ['2026-11-21', '2026-12-04'], ['2025-12-21', '2026-01-04']]);
// البراند من اسم الفرع، أو اختيار المديرة
assert.equal(s.hkBrandOf('b1', 'رشف العليا'), 'rshaf'); assert.equal(s.hkBrandOf('b2', 'مطعم آرميما'), 'rmima'); assert.equal(s.hkBrandOf('b3', 'R.MiMA'), 'rmima'); assert.equal(s.hkBrandOf('b4', 'بيرك'), 'perk');
assert.equal(load({ kpi: { brands: { b1: 'perk', b2: 'غلط' } } }).hkBrandOf('b1', 'رشف العليا'), 'perk');
assert.equal(load({ kpi: { brands: { b2: 'غلط' } } }).hkBrandOf('b2', 'مطعم آرميما'), 'rmima');
// الإقفال المعتمد بمبالغ المحاسب، والجرد المفاجئ مو مبيعات
const by = s.hkSalesByDay([{ date: '2026-12-29', branchId: 'b1', branchName: 'رشف', total: 100 }, { date: '2026-12-29', branchId: 'b1', branchName: 'رشف', total: 90, review: { payments: { mada: 50, cash: 30 } } },
  { date: '2026-12-29', branchId: 'b2', branchName: 'مطعم آرميما', total: 200 }, { date: '2026-12-29', branchId: 'b1', branchName: 'رشف', total: 999, isSurprise: true }, { date: '2026-11-29', branchId: 'b1', branchName: 'رشف', total: 150 }]);
assert.equal(s.hkSum(by, '2026-12-29', '2026-12-29', 'all'), 380); assert.equal(s.hkSum(by, '2026-12-29', '2026-12-29', 'rshaf'), 180); assert.equal(s.hkSum(by, '2026-12-29', '2026-12-29', 'perk'), 0);
assert.equal(s.hkSum(by, '2025-12-29', '2025-12-29', 'all'), null); // ما فيه إقفالات: لا توجد بيانات، مو صفر
assert.ok(s.hkDelta(380, null).includes('لا توجد بيانات')); assert.ok(s.hkDelta(180, 150).includes('+20%')); assert.ok(s.hkDelta(120, 150).includes('-20%'));
// المربع: أمس والفترتين، وكل مقارنة بدون بيانات مكتوبة
s.HK.sales = { y: '2026-12-29', t: Date.now(), by }; const sh = s.hkSalesHtml();
assert.ok(sh.includes('أمس') && sh.includes('الفترة الحالية') && sh.includes('الفترة السابقة') && sh.includes('<bdi>380</bdi>') && sh.includes('+153.3%'));
assert.ok(sh.includes('لا توجد بيانات للمقارنة'));
console.log('ملخص الرئيسية: كل الفحوصات نجحت');
