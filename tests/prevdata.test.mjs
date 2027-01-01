// نقل بيانات النظام السابق: قراءة الأوراق، والخطة، وإن المكتوب ما يتغير والمرة الثانية ما تكرر.  node tests/prevdata.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const LIC = [{ id: 'commercial', name: 'السجل التجاري' }, { id: 'safety', name: 'رخصة السلامة' }];
const c = vm.createContext({ console, window: {}, esc: String, TextDecoder, licFields: () => LIC.map(x => ({ key: x.id, label: x.name })), isAdminKind: e => e.supType === 'admin', licField: k => LIC.filter(x => x.id === k).map(x => ({ key: x.id, label: x.name }))[0],
  listItems: () => [{ id: 'branch', name: 'مشرف فروع', kind: 'branch' }, { id: 'acc', name: 'الحسابات', kind: 'admin' }], orgDept: e => e.userType || e.supType || 'branch', SUP_TYPES: { branch: 'مشرف فروع' }, supType: e => e.supType || 'branch', uxName: (i, n) => n, _acList: e => Array.isArray(e.acts) ? e.acts : null, _isOvCopy: () => false, bizDate: () => '2027-01-01',
  MODS: [{ id: 'visits', n: 'الزيارات الأسبوعية', pts: true }, { id: 'housing', n: 'تقرير السكن', pts: true }, { id: 'bonus', n: 'البونص', pts: false }, { id: 'org', n: 'الهيكلة', adminOnly: true }] });
for (const f of ['xlsxsafe', 'empbranch', 'prevdata']) vm.runInContext(fs.readFileSync('js/' + f + '.js', 'utf8'), c);
const sh = o => ({ d1904: false, sheets: Object.keys(o).map(n => ({ name: n, cut: false, rows: o[n].map((r, j) => Object.assign([...r], { n: j + 1 })) })) }), J = x => JSON.parse(JSON.stringify(x)), D = '2027-01-01';
const V = ['الفرع', 'المشرف', 'زيارات الصباح', 'زيارات المساء', 'تقييم الصباح', 'تقييم المساء', 'مشرف الإشراف', 'إشراف الصباح', 'إشراف المساء', 'معمل'];
const X = { س: [['المشرف', 'الاسم في النظام', 'النوع'], ['مشرف جديد', '', 'مشرف فروع'], ['مشرف قديم', 'Old Sup', '']], ق: [['المشرف', 'القسم', 'النقاط'], ['مشرف جديد', 'الزيارات الأسبوعية', 400], ['مشرف جديد', 'قسم غريب', 1], ['مشرف قديم', 'الزيارات الأسبوعية', 400], ['مشرف قديم', 'البونص', '']],
  ف: [V, ['فرع أول', 'مشرف جديد', 3, 3, 1, 1, 'مشرف قديم', 1, 1, ''], ['فرع  ثانى', 'مشرف قديم', 2, 2, '', '', '', '', '', ''], ['فرع مجهول', 'مشرف قديم', 1, 1], ['معمل', 'مشرف قديم', 1, 1, '', '', '', '', '', 'نعم']], ت: [['الفرع', 'السجل التجاري', 'رخصة السلامة'], ['فرع أول', '2027-07-25', '-'], ['فرع ثاني', '2027-07-25', 'غلط']] };
const E = [{ id: 'o', name: 'Old Sup', supType: 'branch', modules: ['visits'], points: { visits: 10 }, branches: [{ branchId: 'b1', name: 'أول', targetMorning: 1, targetEvening: 1, weeklyTarget: 2 }, { branchId: 'b2', name: 'فرع ثاني', targetMorning: 1, targetEvening: 1, weeklyTarget: 2 }, { branchId: 'b3', name: 'ثالث', targetMorning: 7 }] }], keep = JSON.stringify(E);
const F = c.pvParse(sh(X)), P = J(c.pvPlan(F, E, [{ id: 'L2', branchId: 'b2', commercial: '2026-01-01' }], [], D));
assert.equal(JSON.stringify(E), keep, 'الخطة ما تلمس الموجود');
const N = P.cards[Object.keys(P.isNew)[0]], O = P.cards.o;
assert.equal(N.name, 'مشرف جديد'); assert.equal(N.pin, ''); assert.deepEqual(N.modules, ['visits']); assert.equal(N.points.visits, 400); assert.equal(N.opsMgr, false);
assert.deepEqual(N.branches.map(b => [b.branchId, b.targetMorning, b.weeklyTarget, b.reqMorning, b.oversightSupId, b.ovTargetEvening]), [['b1', 3, 6, 1, 'o', 1]]);
assert.deepEqual(O.modules, ['visits', 'bonus']); assert.equal(O.points.visits, 400); assert.deepEqual(O.branches.map(b => b.name), ['فرع ثاني', 'ثالث', 'معمل']); assert.equal(O.branches[0].weeklyTarget, 4); assert(!('reqMorning' in O.branches[0]), 'الفاضي ما يغيّر'); assert.equal(O.branches[1].targetMorning, 7); assert.equal(O.branches[2].isLabBranch, true);
assert.deepEqual(P.moves.map(m => [m.bid, m.from]), [['b1', 'o']]); assert.deepEqual(P.lic.map(l => [l.bid, l.has, J(l.v)]), [['b1', false, { commercial: '2027-07-25' }]]);
assert.equal(P.bad.filter(b => /قسم غريب|فرع مجهول|تاريخ غير صحيح|لا يتغير المسجّل: السجل التجاري مسجّل 2026-01-01/.test(b)).length, 4, P.bad.join('\n'));
// بعد الحفظ ما يبقى تغيير، والمحذوف ما يرجع لحاله
const E2 = [O, { ...N, id: Object.keys(P.isNew)[0] }]; assert.equal(c.pvPlan(F, E2, [{ id: 'L2', branchId: 'b2', commercial: '2026-01-01' }, { id: 'b1', branchId: 'b1', commercial: '2027-07-25' }], [], D).n, 0);
assert(c.pvPlan(F, [E[0], { id: E2[1].id, name: 'مشرف جديد', deleted: true }], [], [], D).bad.some(b => /محذوف من النظام/.test(b)));
// صلاحيات من الأدوار ما تتغير من هنا، والملف الغلط يوقف
assert(c.pvPlan(F, [{ ...E[0], acts: ['visits:R'] }], [], [], D).bad.some(b => /من الأدوار/.test(b))); assert.throws(() => c.pvParse(sh({ أ: [['شيء'], [1]] })), /لا توجد في الملف/);
// الفرع مرتين في الملف: الأول بس. والفرع ما يروح لحساب قسم ولا للجودة، وقسم الرئيس التنفيذي ما ينعطى
const two = c.pvPlan(c.pvParse(sh({ ف: [V, ['أول', 'Old Sup', 2, 2], ['فرع أول', 'حساب قسم', 5, 5], ['ثالث', 'حساب قسم', 1, 1]], ق: [['المشرف', 'القسم', 'النقاط'], ['Old Sup', 'الهيكلة', '']] })), [...E, { id: 'ad', name: 'حساب قسم', supType: 'admin' }], [], [], D);
assert.equal(two.n, 1); assert.equal(two.moves.length, 0); assert.equal(two.bad.filter(b => /مكرر في الملف|ليس مشرف فروع|للرئيس التنفيذي فقط/.test(b)).length, 3, two.bad.join());
// موظفو الأقسام: بطاقة إدارية في قسمها ومعها أيقونتها، والمرة الثانية ما تكرر، والقسم الغريب أو قسم الفروع ما يضيف أحد
const EX = { م: [['الموظف', 'القسم الإداري', 'المسمى'], ['موظف حسابات', 'الحسابات', 'محاسب'], ['موظف ثاني', 'قسم غير موجود', ''], ['موظف ثالث', 'مشرف فروع', ''], ['موظف فرع', 'الحسابات', ''], ['موظف حسابات', 'الحسابات', '']], ق: [['المشرف', 'القسم', 'النقاط'], ['موظف حسابات', 'تقرير السكن', '']], ف: [V, ['أول', 'موظف حسابات', 1, 1]] };
const ep = c.pvPlan(c.pvParse(sh(EX)), E, [], [{ id: 's1', name: 'موظف فرع' }], D), eid = Object.keys(ep.isNew);
assert.equal(eid.length, 1); const ec = J(ep.cards[eid[0]]); assert.deepEqual([ec.supType, ec.userType, ec.role, ec.modules, ec.branches, ec.pin, ec.deptHead, ec.opsMgr], ['admin', 'acc', 'محاسب', ['housing'], [], '', false, false]);
assert.equal(ep.bad.filter(b => /غير موجود\. يجب الضغط على «مطابقة|ليس قسماً إدارياً|مسجّل بين موظفي الفروع|مكرر في الملف|ليس مشرف فروع/.test(b)).length, 5, ep.bad.join('\n'));
assert.equal(c.pvPlan(c.pvParse(sh(EX)), [...E, ec], [], [{ id: 's1', name: 'موظف فرع' }], D).n, 0);
assert(c.pvPlan(c.pvParse(sh(EX)), [...E, { ...ec, userType: 'x' }], [], [], D).bad.some(b => /مسجّل في قسم آخر/.test(b)));
assert(c.pvPlan(c.pvParse(sh(EX)), [...E, { ...ec, deleted: true }], [], [], D).bad.some(b => /محذوف من النظام/.test(b)));
// اسم محذوف أو خرج يُذكر في المعاينة، والمسمى المختلف والصف الناقص ينذكرون
const E1 = r => ({ م: [['الموظف', 'القسم الإداري', 'المسمى'], ...r] }), one = ['موظف حسابات', 'الحسابات', 'محاسب'], sy = (...a) => c.pvPlan(c.pvParse(sh(E1([one]))), ...a).say[0].t.join();
assert(/بطاقة محذوفة/.test(sy([...E, { id: 'm1', name: 'موظف حسابات', deleted: true }], [], [], D))); assert(/بطاقة محذوفة/.test(sy(E, [], [{ id: 's9', name: 'موظف حسابات', deleted: true }], D))); assert(/سُجّل خروجه النهائي/.test(sy(E, [], [], D, [{ id: 's8', name: 'موظف حسابات' }]))); assert(!/يوجد بالاسم/.test(sy(E, [], [], D)));
const nt = c.pvPlan(c.pvParse(sh(E1([['موظف\u200c حسابات', 'الحسابات', 'مدير'], ['', 'الحسابات', ''], ['شخص', '', '']]))), [...E, ec], [], [], D); assert.equal(nt.n, 0); assert.equal(nt.bad.filter(b => /ولا يتغير من هنا|اسم الموظف غير مكتوب|القسم الإداري غير مكتوب/.test(b)).length, 3, nt.bad.join());
// موظفو الفروع (نسخة 113): كل واحد عند مشرف فرعه بعد النقل، وزيارات الجودة لكل شفت، والفرع باسمين
const Q = [...V, 'جودة الصباح', 'جودة المساء'], SB = [['الموظف', 'الفرع', 'الشفت', 'المشرف'], ['عامل أ', 'اسم ثاني / أول', 'صباحي'], ['عامل ب', 'فرع ثاني', 'مسائي'], ['عامل ج', 'المعمل', ''], ['عامل د', 'سائق', '', 'Old Sup']];
const SX = { ف: [Q, ['اسم ثاني / أول', 'مشرف قديم', 3, 3, '', '', 'Old Sup', 1, 1, '', 1, 2], ['معمل', 'Old Sup', 1, 1, '', '', '', '', '', 'نعم', '', '']], م: SB, س: [['المشرف', 'الاسم في النظام', 'النوع'], ['مشرف قديم', 'Haytham', '']] };
const E3 = [...E, { id: 'h', name: 'Haytham', supType: 'branch', modules: [], branches: [] }], k3 = JSON.stringify(E3), sp = J(c.pvPlan(c.pvParse(sh(SX)), E3, [], [], D));
assert.equal(JSON.stringify(E3), k3); assert.deepEqual(sp.bad, []); assert.equal(sp.subs.length, 4); assert.equal(new Set(sp.subs.map(s => s.id)).size, 4);
const b1 = sp.cards.h.branches[0]; assert.deepEqual([b1.branchId, b1.targetMorning, b1.targetEvening, b1.oversightSupId, b1.ovTargetMorning, b1.qTargetMorning, b1.qTargetEvening], ['b1', 3, 3, 'o', 1, 1, 2]);
assert.deepEqual(sp.subs.map(s => [s.d.name, s.d.supervisorId, s.d.branchId || '', s.d.shift || '', !!s.d.isLabEmp]), [['عامل أ', 'h', 'b1', 'am', false], ['عامل ب', 'o', 'b2', 'pm', false], ['عامل ج', 'o', '', '', true], ['عامل د', 'o', 'drivers', '', false]]);
assert(sp.subs.every(s => !('pin' in s.d))); assert(/زيارات الجودة صباحاً ومساءً: 1 و2/.test(JSON.stringify(sp.say)));
// المرة الثانية ما تكرر، والموجود بشفت مختلف ينذكر وما يتغير
const E4 = E3.map(e => sp.cards[e.id] || e), S4 = sp.subs.map(s => ({ ...s.d, id: s.id })), again = c.pvPlan(c.pvParse(sh(SX)), E4, [], S4, D); assert.equal(again.n, 0, JSON.stringify(again.say)); assert.equal(again.subs.length, 0); assert.equal(again.bad.length, 0, again.bad.join());
const df = c.pvPlan(c.pvParse(sh(SX)), E4, [], S4.map(s => s.name === 'عامل أ' ? { ...s, shift: 'pm' } : s), D); assert.equal(df.subs.length, 0); assert(df.bad.some(b => /عامل أ.*مختلف/.test(b)));
// الناقص والغلط والمحذوف ومن له بطاقة قسم ما ينضافون
const bd = J(c.pvPlan(c.pvParse(sh({ م: [['الموظف', 'الفرع', 'الشفت'], ['س1', 'مجهول', 'صباحي'], ['س2', 'ثالث', ''], ['س3', '', 'صباحي'], ['Old Sup', 'ثالث', 'صباحي'], ['عامل أ', 'ثالث', 'صباحي'], ['س4', 'ثالث', 'صباحي'], ['س4', 'ثالث', 'مسائي'], ['س5', 'المعمل', '']] })), E, [], [{ ...S4[0], deleted: true }], D));
assert.deepEqual(bd.subs.map(s => s.d.name), ['س4']); assert.equal(bd.bad.length, 7, bd.bad.join('\n'));
// الفرع مرتين باسمين: الأول بس. والاسم اللي فيه «/» يتطابق كامل أول. ومشرف الموظف غير مشرف فرعه ما ينضاف
const go = (o, e = E3, s = []) => J(c.pvPlan(c.pvParse(sh(o)), e, [], s, D)), BK = (n, i) => ({ branchId: i, name: n, targetMorning: 1, targetEvening: 1 });
const dup = go({ ف: [V, ['أول / قديم', 'Haytham', 3, 3], ['أول', 'Old Sup', 1, 1]] }); assert.equal(dup.moves.length, 1); assert.equal(dup.cards.h.branches[0].targetMorning, 3); assert(/مكرر في الملف/.test(dup.bad.join()));
const sl = go({ ف: [V, ['النخيل/الشرق', 'Old Sup', 3, 3]] }, [{ ...E[0], branches: [BK('النخيل', 'n1'), BK('النخيل/الشرق', 'n2')] }]); assert.deepEqual(sl.cards.o.branches.map(b => b.targetMorning), [1, 3]);
const SH = ['الموظف', 'الفرع', 'الشفت', 'المشرف'], ws = go({ ف: [V, ['أول', 'مشرف خطأ', 3, 3]], م: [SH, ['س', 'أول', 'صباحي', 'Haytham'], ['ص', 'أول', 'صباحي / مسائي', ''], ['الإجمالي', 'أول', 'صباحي', ''], ['ع', 'معمل مجهول', '', '']] }, [{ ...E3[0], branches: [...E3[0].branches, { ...BK('معمل', 'lb'), isLabBranch: true }] }, E3[1]]);
assert.equal(ws.subs.length, 0); assert.equal(ws.bad.length, 4, ws.bad.join('\n')); assert(/مشرف الفرع/.test(ws.bad.join()));
const nid = go({ ف: [V, ['أول / قديم', 'Haytham', 3, 3], ['أول', 'Haytham', 1, 1], ['معمل / معمل قديم', 'Old Sup', 1, 1, '', '', '', '', '', 'نعم']], م: [['الموظف', 'الفرع', 'الوردية'], ['س', 'معمل', ''], ['ص', 'أول', 'مسائي']] }, [{ ...E[0], branches: [{ name: 'أول', targetMorning: 1 }] }, E3[1]]);
assert.equal(nid.cards.h.branches[0].targetMorning, 3); assert.equal(nid.bad.length, 1, nid.bad.join()); assert.equal(nid.cards.o.branches[0].name, 'معمل'); assert.deepEqual(nid.subs.map(x => [x.d.supervisorId, !!x.d.isLabEmp, x.d.shift || '']), [['o', true, ''], ['h', false, 'pm']]);
// عمود «الموظف» زايد في ورقة قديمة ما يغيّر قراءتها
assert.equal(c.pvParse(sh({ ق: [['المشرف', 'القسم', 'النقاط', 'الموظف'], ['Old Sup', 'البونص', '', '']] })).mod.length, 1); assert.equal(c.pvParse(sh({ ف: [[...V, 'الموظف'], ['أول', 'Old Sup', 2, 2]] })).br.length, 1);
// من خرج نهائياً: القراءة ما تفرّغ قائمته، فينذكر في المعاينة وما يرجع برقمه
const pid = sp.subs[0].id; Object.assign(c, { loadLists: async () => {}, _subsOut: [{ id: pid, name: 'عامل أ', finalExitDate: '2026-12-01' }, { id: 'zz', name: 'عامل ب', finalExitDate: '2026-12-01' }], fxSplit: l => { c._subsOut = []; return l; }, fbGet: async k => k === 'employees' ? JSON.parse(JSON.stringify(E3)) : [] });
c.SXF = c.pvParse(sh(SX)); const pl = J(await vm.runInContext('PV.f=SXF,pvLoad()', c)); assert(!pl.subs.some(s => s.id === pid)); assert(/عامل أ.*خروجه النهائي/.test(pl.bad.join())); assert(/عامل ب[^،]*خروجه النهائي/.test(JSON.stringify(pl.say)));
// الموظف الموجود يتبع فرعه لمشرفه الجديد، والاسم القريب يوقف بدل ما يتكرر (نسخة 114)
const FH = { ف: [V, ['أول', 'Haytham', 3, 3]], م: [SH, ['سالم', 'أول', 'صباحي', 'Haytham'], ['نور حسين', 'أول', 'مسائي', 'Haytham'], ['فهد', 'فرع ثاني', 'صباحي', '']] }, SV = (id, name, bid, bn, shift, x) => ({ id, name, supervisorId: 'o', supervisorName: 'Old Sup', branchId: bid, branchName: bn, shift, ...x });
const LV = [SV('s1', 'سالم', 'b1', 'أول', 'am', { att: { uid: 'u1' } }), SV('s2', 'نور حسن', 'b1', 'أول', 'pm'), SV('s3', 'خرج', 'b1', 'أول', 'pm', { finalExitDate: '2026-01-01' })], fh = go(FH, E3, LV);
assert.deepEqual(fh.smov.map(x => [x.id, x.from, x.to, x.uid]), [['s1', 'o', 'h', 'u1'], ['s2', 'o', 'h', '']]); assert.deepEqual(fh.subs.map(x => x.d.name), ['فهد']);
assert.equal(fh.bad.length, 1, fh.bad.join('\n')); assert(/نور حسين.*قد يكون مسجّلاً باسم آخر \(«نور حسن»\)/.test(fh.bad[0])); assert(/ينتقل معه موظفوه \(2\)/.test(JSON.stringify(fh.say)));
const af = go(FH, E3.map(e => fh.cards[e.id] || e), LV.map(s => s.supervisorId && fh.smov.some(x => x.id === s.id) ? { ...s, supervisorId: 'h' } : s)); assert.equal(af.smov.length, 0);
// الفرع منقول من قبل وموظفه باقٍ عند السابق: ينتقل مشرفه بس. والمختلف بالشفت ما يتغير
const lt = go({ م: FH.م.slice(0, 2) }, E3.map(e => fh.cards[e.id] || e), LV.slice(0, 1)); assert.equal(lt.n, 1); assert.deepEqual(lt.smov.map(x => x.to), ['h']);
// نفس الفرع باسم بعيد يوقف، وعمود «جديد» يضيفه. وموجود في فرع غير معروف ينذكر وما يُسكت عنه
const far = nw => go({ م: [['الموظف', 'الفرع', 'الشفت', 'جديد'], ['كريم', 'أول', 'صباحي', nw]] }, E3, [SV('s9', 'Abdul', 'b1', 'أول', 'am')]); assert.equal(far('').subs.length, 0); assert.equal(far('').bad.length, 1); assert.equal(far('نعم').subs.length, 1);
assert(/غير موجود/.test(go({ م: [SH, ['سالم', 'مجهول', 'صباحي', '']] }, E3, LV).bad.join())); assert(c.pvNear('خالد منصور', 'خالد منصول')); assert(!c.pvNear('سالم', 'كريم')); assert(!c.pvNear('خالد سعد', 'خالد ماهر'));
// بطاقة قديمة رقم فرعها هو اسمه: تنتقل مع الفرع وتوقف التكرار. ومن مشرفه شخص ثالث ينذكر، والفاضي ينتقل
const nb = [{ ...E[0], branches: [{ name: 'أول', targetMorning: 1 }] }, E3[1]], ol = go({ ف: [V, ['أول', 'Haytham', 3, 3]], م: [SH, ['كريم', 'أول', 'صباحي', '']] }, nb, [SV('o1', 'Abdul', 'أول', 'أول', 'am'), SV('o2', 'سعيد', '', 'أول', 'pm', { supervisorId: '' }), SV('o3', 'ماهر', 'أول', 'أول', 'pm', { supervisorId: 'zz' })]);
assert.deepEqual(ol.smov.map(x => x.id), ['o1', 'o2']); assert.equal(ol.subs.length, 0); assert(/ماهر.*مشرف آخر/.test(ol.bad.join())); assert(/كريم.*باسم آخر/.test(ol.bad.join()));
// الحفظ: مشرف الموظف وحسابه وسجل نقله في الحفظ نفسه
{ let W; const B = { s1: LV[0], s2: LV[1], u1: { supervisorId: 'o' } }; Object.assign(c, { curRole: 'super', emps: E3, confirm: () => true, arC: n => n, UI: new Proxy({}, { get: () => () => '' }), PF: { body: {} }, esc: String, document: { getElementById: () => ({}) }, attRaw: async (k, id) => ({ ...(k === 'employees' ? E3.find(e => e.id === id) : B[id]) }), _fbDoc: x => x, fbTx: async w => { W = w; }, trRecs: async () => true, fbInvalidate() {}, _subsOut: [],
  fbGet: async k => J(k === 'employees' ? E3 : k === 'subEmployees' ? LV : []), FHX: c.pvParse(sh(FH)) });
  await vm.runInContext('(async()=>{PV={f:FHX,plan:null,msg:"",busy:false,left:[]};PV.plan=await pvLoad();await pvSave();})()', c);
  assert.deepEqual(W.filter(w => ['subEmployees', 'roles', 'subTransferLog'].includes(w.col) && !(w.add || {}).via).map(w => [w.col, w.data ? w.data.supervisorId : w.add.toSupId]), [['subEmployees', 'h'], ['roles', 'h'], ['subTransferLog', 'h'], ['subEmployees', 'h'], ['subTransferLog', 'h']]); }
// نسخة 115: المعاينة والحفظ قراءتان. ترتيب الحقول المختلف ليس تغييراً، والقيمة المختلفة فيما سيُحفظ تغيير
const PW = [{ id: 'w1', name: 'عامل w1', branchId: 'b1', branchName: 'أول', shift: 'am', supervisorId: 'o' }], rev = v => Array.isArray(v) ? v.map(rev) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map(k => [k, rev(v[k])])) : v, P0 = (e, s) => c.pvSig(c.pvPlan(c.pvParse(sh({ ف: [V, ['أول', 'Haytham', 3, 3], ['ثاني', '', 2, 2]] })), e, [], s, D));
assert.notEqual(JSON.stringify(rev(E3)), JSON.stringify(E3)); assert.equal(P0(rev(E3), rev(PW)), P0(E3, PW)); assert.equal(P0(E3.map(e => ({ ...e, phone: 'x' })), PW), P0(E3, PW));
assert.notEqual(P0(E3.map(e => e.id === 'o' ? { ...e, modules: ['bonus'] } : e), PW), P0(E3, PW)); assert.notEqual(P0(E3, []), P0(E3, PW));
// نسخة 117: الحفظ نفسه (pvSave) بقراءتين مختلفتين، وسبب التوقف، وطريقة إضافة الموظف الجديد
{ const LC = [{ id: 'L2', branchId: 'b2', safety: '2027-01-01' }], F7 = { ...FH, ت: [['الفرع', 'السجل التجاري'], ['فرع ثاني', '2027-07-25']] };
  // one: القراءة الأولى (المعاينة)، two: القراءة الثانية (الحفظ)، day2: يوم التشغيل وقت الحفظ
  const run = async ({ two = {}, day2 = D, raw = x => x } = {}) => {
    let n = 0, W = null; const db = { employees: E3, subEmployees: LV, branchLicenses: LC }, at = { ...db, ...two };
    Object.assign(c, { curRole: 'super', emps: E3, _subsOut: [], bizDate: () => n ? day2 : D, UI: new Proxy({}, { get: (_, k) => t => k === 'note' ? t : '' }), PF: { body: {} }, F7: c.pvParse(sh(F7)), fbTx: async w => { W = w; },
      fbGet: async k => J((n ? at : db)[k] || []), attRaw: async (k, id) => k === 'roles' ? { supervisorId: 'o' } : raw(J(at[k].find(x => x.id === id))), _fbDoc: x => x });
    await vm.runInContext('(async()=>{PV={f:F7,plan:null,msg:"",busy:false,left:[]};PV.plan=await pvLoad();})()', c); c.pvRender(); const html = c.PF.body.innerHTML; n = 1;
    await vm.runInContext('pvSave()', c); return { W, html, msg: vm.runInContext('PV.msg', c) }; };
  const ok = await run(); assert(ok.W && ok.W.length, ok.msg); assert(ok.W.some(w => w.col === 'branchLicenses'));
  const rv = await run({ two: { employees: rev(E3), subEmployees: rev(LV), branchLicenses: rev(LC) }, raw: rev }); assert(rv.W, 'ترتيب الحقول لا يوقف الحفظ: ' + rv.msg); assert.equal(rv.W.length, ok.W.length);
  const changed = { 'ترخيص كتبه جهاز آخر': { branchLicenses: [{ ...LC[0], commercial: '2028-01-01' }] }, 'موظف نقله جهاز آخر': { subEmployees: LV.map(s => s.id === 's1' ? { ...s, supervisorId: 'h' } : s) }, 'حساب حضور الموظف تغيّر': { subEmployees: LV.map(s => s.id === 's1' ? { ...s, att: { uid: 'u2' } } : s) }, 'زيارات فرع تغيّرت': { employees: E3.map(e => e.id === 'o' ? { ...e, branches: e.branches.map(b => ({ ...b, targetEvening: 9 })) } : e) } };
  for (const k in changed) for (const day2 of [D, '2027-01-02']) { const x = await run({ two: changed[k], day2 }); assert.equal(x.W, null, k); assert(/تغيّرت البيانات/.test(x.msg), k + ' ' + day2 + ': ' + x.msg); }
  let sc = 0; c.document = { getElementById: i => i === 'pv-out' ? { scrollIntoView() { sc++; } } : {} };
  const nd = await run({ day2: '2027-01-02' }); assert.equal(sc, 1, 'سبب التوقف يظهر في الشاشة'); assert.equal(nd.W, null); assert(/بدأ يوم تشغيل جديد/.test(nd.msg), nd.msg); assert(!/تغيّرت البيانات/.test(nd.msg));
  assert(/باسم آخر[\s\S]*يُكتب «نعم»[\s\S]*عمود «جديد»/.test(ok.html), ok.html); c.PV0 = J(far('نعم')); vm.runInContext('PV.plan=PV0;PV.msg=""', c); c.pvRender(); assert(!/عمود «جديد»/.test(c.PF.body.innerHTML)); }
console.log('نقل بيانات النظام السابق: كل الفحوصات نجحت');
