// الأدوار بالصلاحيات الثمان: الحروف المسموحة، أكثر من دور، نقل الفرق بس، فك الربط، البطاقة القديمة زي ما كانت
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const J = x => JSON.parse(JSON.stringify(x)), src = fs.readFileSync('js/userroles.js', 'utf8');
const M = ['income', 'budget', 'complaints', 'circulars', 'visits', 'daily', 'tasks', 'monthly_review', 'sales_target', 'equipment', 'bonus', 'calendar_edit'].map(id => ({ id, n: 'ق' + id }));
const mk = trial => { const c = vm.createContext({ console, window: { RS_TRIAL: trial }, MODS: M, _utModsPick: () => M, _lists: {}, emps: [], supType: e => e.supType || 'branch', esc: String, ic: () => '' }); vm.runInContext(src, c); return c; };
const c = mk(true);
assert.equal(c.acNorm('tasks', 'd'), 'Rd'); assert.equal(c.acNorm('tasks', 'c'), 'oc'); assert.equal(c.acNorm('employees', 'e'), 'oe'); assert.equal(c.acNorm('employees', 'm'), 'Rm'); assert.equal(c.acNorm('income', 'oemdx'), ''); assert.equal(c.acNorm('budget', 'cR'), 'R'); assert.equal(c.acNorm('visits', 'R'), '');
// البطاقة القديمة (بدون acts) = زي ما كانت
assert.deepEqual(J(c.acMap(['income', 'complaints', 'tasks', 'employees', 'x_a'], ['complaints'])), { income: 'Ra', complaints: 'R', tasks: 'o', employees: 'oe', x_a: 'Re' }); assert.equal(c.acMap(['x_a'], undefined).x_a, 'R');
for (const m of Object.keys(c.AC_HAS)) assert.equal(c.acNorm(m, c.acHas(m)), c.acHas(m), m);
c._lists.userRoles = [{ id: 'r', name: 'محاسب', mods: ['income', 'complaints'], view: ['complaints'], acts: ['income:R', 'income:a', 'complaints:R'] }, { id: 'q', name: 'متابع', mods: ['tasks', 'complaints'], acts: ['tasks:R', 'complaints:o', 'complaints:c'] }, { id: 'd', name: 'محذوف', mods: ['visits'], deleted: true }];
assert.equal(c.rlAll().length, 2); assert.equal(c.rlGet('d'), null); assert.deepEqual(J(c.rlIds({ roleIds: ['r', 'q', 'd', 'r'] })), ['r', 'q']); assert.deepEqual(J(c.rlIds({ roleId: 'r' })), ['r']);
const adm = (id, x) => ({ id, name: id, supType: 'admin', modules: [], ...x }), RA = { modules: ['income', 'complaints', 'budget'], viewMods: ['complaints'], acts: ['income:R', 'income:a', 'complaints:R', 'budget:R'], modSet: true };
c.emps = [adm('a', { ...RA, roleIds: ['r'], roleId: 'r' }), adm('b', { modules: ['circulars'] }), { id: 's', name: 's', supType: 'branch', modules: ['daily'], bonusSet: true }, adm('z', { roleId: 'r', modules: ['visits'], deleted: true }), adm('t', { modules: ['income', 'complaints', 'tasks'], viewMods: [], acts: ['income:R', 'income:a', 'complaints:o', 'complaints:R', 'complaints:c', 'tasks:R'], roleIds: ['r', 'q'], roleId: 'r', modSet: true })];
const plan = (f, id = 'r', del) => { c.RL = { id, m: J(c.rlMap(c.rlGet(id))), on: Object.fromEntries(c.rlPeople(id).map(e => [e.id, true])), same: {}, busy: false }; f(c.RL); return J(c.rlPlan(del).list); }, of = (p, id) => (p.find(x => x.e.id === id) || {}).o;
assert.equal(plan(() => {}).length, 0); // بدون تغيير ما ينكتب شي على أحد
let p = plan(r => { r.m.circulars = 'Rc'; }); assert.equal(p.length, 2); assert.deepEqual(of(p, 'a'), { income: 'Ra', complaints: 'R', budget: 'R', circulars: 'Rc' }); assert.equal(of(p, 't').circulars, 'Rc'); // الخاص (budget) يبقى
p = plan(r => { delete r.m.complaints; }); assert.ok(!('complaints' in of(p, 'a'))); assert.equal(of(p, 't').complaints, 'oc'); // الدور الثاني للحين يعطيه
p = plan(r => { r.m.income = 'R'; }); assert.equal(of(p, 'a').income, 'R');
p = plan(r => { r.same.a = true; }); assert.deepEqual(of(p, 'a'), { income: 'Ra', complaints: 'R' });
p = plan(r => { r.on.b = true; }); assert.deepEqual([p[0].e.id, p[0].o], ['b', { income: 'Ra', complaints: 'R' }]); assert.equal(p[0].d.rem[0][0], 'circulars'); // أول دور: الدور بالضبط
p = plan(r => { r.on.a = true; }, 'q'); assert.deepEqual([of(p, 'a'), p.find(x => x.e.id === 'a').ids], [{ income: 'Ra', complaints: 'oRc', budget: 'R', tasks: 'R' }, ['r']]); // دور ثاني ينضاف فوق الأول
p = plan(r => { delete r.on.a; }); assert.deepEqual(of(p, 'a'), { budget: 'R' }); // فك الدور يشيل صلاحياته ويخلي الخاص
p = plan(() => {}, 'q', true); assert.deepEqual(of(p, 't'), { income: 'Ra', complaints: 'R' }); // حذف الدور
p = plan(r => { r.on.s = true; }); assert.deepEqual(p.find(x => x.e.id === 's').d.rem.map(x => x[0]).sort(), ['daily', 'equipment', 'monthly_review', 'sales_target', 'tasks', 'visits']);
assert.deepEqual(J(c.acFix({ supType: 'branch', modSet: true })), []); assert.ok(c.acFix({ supType: 'branch' }).includes('bonus')); assert.ok(c.acFix({ supType: 'quality' }).includes('emp_rating'));
assert.deepEqual(J(c.rlOut({ income: 'Ra', complaints: 'R' })), { mods: ['income', 'complaints'], view: ['complaints'], acts: ['income:R', 'income:a', 'complaints:R'] });
// أيقونة حذفها المدير وهي في الدور: تبقى فيه وعند الموظف
c._lists.userRoles[0].mods.push('x_gone'); c._lists.userRoles[0].acts.push('x_gone:R', 'x_gone:e'); c.emps[0].modules.push('x_gone'); c.emps[0].acts.push('x_gone:R', 'x_gone:e'); p = plan(r => { r.m.daily = 'oc'; }); assert.equal(of(p, 'a').x_gone, 'Re'); assert.equal(of(p, 'a').daily, 'oc'); assert.ok(c.rlPlan().now.x_gone);
// الجديد ما يجي من البطاقة القديمة
c.curRole = 'supervisor'; c.curUser = adm('o', { modules: ['tasks', 'employees'] }); assert.equal(c.acGrant('tasks', 'R'), false); assert.equal(c.acGrant('employees', 'm'), false); assert.equal(c.acCan('tasks', 'o'), true); c.curUser = adm('o', { modules: ['tasks'], acts: ['tasks:R'] }); assert.equal(c.acGrant('tasks', 'R'), true); assert.equal(c.acGrant('tasks', 'd'), false); c.curRole = 'staff'; assert.equal(c.acCan('tasks', 'R'), false);
// كل زر في AC_ACT موجود في البرنامج، وكل قسم في الجدول موجود في MODS، والحروف مسموحة
const all = fs.readdirSync('js').map(f => fs.readFileSync('js/' + f, 'utf8')).join('\n'); for (const k in c.AC_ACT) for (const f of Object.keys(c.AC_ACT[k])) { assert.ok(new RegExp('function ' + f.split('(')[0] + '\\b').test(all), k + ' ' + f); assert.ok([...c.AC_ACT[k][f]].some(l => c.acHas(k).includes(l)), k + ' ' + f); }
for (const k in c.AC_HAS) assert.ok(all.includes("{id:'" + k + "'"), k);
// المهام: المحذوف ينفصل، ومين يقدر على وش
{ const k = vm.createContext({ console, curRole: 'supervisor', curUser: { id: 'me' }, acGrant: (m, l) => 'emad'.includes(l), UI: {}, emps: [] }); vm.runInContext(fs.readFileSync('js/tasks8.js', 'utf8'), k);
  assert.deepEqual(J(k.tkSplit([{ id: 1 }, { id: 2, del: { at: 'x' } }])), [{ id: 1 }]); assert.equal(k._tkGone.length, 1);
  const can = (t, l) => k.tkCan(t, l); assert.deepEqual(['e', 'm', 'a', 'd', 'x'].map(l => can({ empId: 'me', createdBy: 'admin' }, l)), [false, false, false, false, false]); assert.deepEqual(['e', 'm', 'a', 'd'].map(l => can({ empId: 'b', createdBy: 'me' }, l)), [true, true, false, true]); assert.equal(can({ empId: 'b', createdBy: 'admin' }, 'a'), true); }
console.log('الأدوار والصلاحيات: كل الفحوصات نجحت');
