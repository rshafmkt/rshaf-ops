// الأدوار: الدرجات، نقل الفرق بس، الاستثناء الخاص، أقسام المشرف الثابتة، والنظام الفعلي بدون «اطلاع فقط» لين القواعد
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const J = x => JSON.parse(JSON.stringify(x)), src = fs.readFileSync('js/userroles.js', 'utf8');
const M = ['income', 'budget', 'complaints', 'circulars', 'visits', 'daily', 'tasks', 'monthly_review', 'sales_target', 'equipment', 'bonus', 'calendar_edit'].map(id => ({ id, n: 'ق' + id }));
const mk = trial => { const c = vm.createContext({ console, window: { RS_TRIAL: trial }, MODS: M, _utModsPick: () => M, _lists: {}, emps: [], supType: e => e.supType || 'branch', esc: String, ic: () => '' }); vm.runInContext(src, c); return c; };
const c = mk(true), live = mk(false);
assert.equal(live.acMode('income'), 'two'); assert.equal(c.acMode('income'), 'two'); assert.equal(c.acMode('budget'), 'v'); assert.equal(c.acMode('calendar_edit'), 'e'); assert.equal(live.secOn('x_a'), true); assert.equal(c.secOn('income'), false);
c._lists.userRoles = [{ id: 'r', name: 'محاسب', mods: ['income', 'complaints'], view: ['complaints'] }, { id: 'd', name: 'محذوف', mods: ['visits'], deleted: true }];
assert.equal(c.rlAll().length, 1); assert.equal(c.rlGet('d'), null);
const adm = (id, x) => ({ id, name: id, supType: 'admin', modules: [], ...x });
c.emps = [adm('a', { modules: ['income', 'complaints', 'budget'], viewMods: ['complaints'], roleId: 'r', modSet: true }), adm('b', { modules: ['circulars'] }), { id: 's', name: 's', supType: 'branch', modules: ['daily'], bonusSet: true }, adm('z', { roleId: 'r', modules: ['visits'], deleted: true })];
const plan = f => { c.RL = { id: 'r', m: J(c.rlMap(c.rlGet('r'))), on: { a: true }, same: {}, busy: false }; f(c.RL); return J(c.rlPlan().list); };
assert.equal(plan(() => {}).length, 0); // بدون تغيير ما ينكتب شي على أحد
let p = plan(r => { r.m.circulars = 'rw'; }); assert.deepEqual(p[0].o, { income: 'rw', complaints: 'ro', budget: 'rw', circulars: 'rw' }); // الزيادة الخاصة (budget) تبقى
p = plan(r => { r.m.complaints = 'rw'; }); assert.equal(p[0].o.complaints, 'rw'); assert.deepEqual(p[0].d.rw, ['complaints']);
p = plan(r => { delete r.m.income; }); assert.ok(!('income' in p[0].o) && p[0].o.budget === 'rw'); assert.deepEqual(p[0].d.rem, ['income']);
p = plan(r => { r.same.a = true; }); assert.deepEqual(p[0].o, { income: 'rw', complaints: 'ro' }); // نفس الدور بالضبط
p = plan(r => { r.on.b = true; }); assert.equal(p.length, 1); assert.deepEqual([p[0].e.id, p[0].o, p[0].d.rem], ['b', { income: 'rw', complaints: 'ro' }, ['circulars']]);
p = plan(r => { delete r.on.a; }); assert.deepEqual([p[0].o, p[0].roleId, p[0].d.any], [null, '', false]); // فك الربط ما يغيّر شي
p = plan(r => { r.on.s = true; }); assert.deepEqual(p[0].d.rem.sort(), ['daily', 'equipment', 'monthly_review', 'sales_target', 'tasks', 'visits']); // المشرف: أقسامه الثابتة تنحسب وتنذكر قبل الحفظ
assert.deepEqual(J(c.acFix({ supType: 'branch', modSet: true })), []); assert.ok(c.acFix({ supType: 'branch' }).includes('bonus')); assert.ok(c.acFix({ supType: 'quality' }).includes('emp_rating'));
assert.deepEqual(J(c.rlOut({ income: 'rw', complaints: 'ro' })), { mods: ['income', 'complaints'], view: ['complaints'] });
assert.equal(c.acMap(['x_a', 'income'], undefined).x_a, 'ro'); assert.equal(c.acMap(['x_a'], []).x_a, 'rw'); assert.equal(c.acMap(['income'], undefined).income, 'rw'); // القسم الأساسي قبل الدرجات = اطلاع
// أيقونة حذفها المدير وهي في الدور: تبقى فيه وعند الموظف
c._lists.userRoles[0].mods.push('x_gone'); c.emps[0].modules.push('x_gone'); p = plan(r => { r.m.daily = 'ro'; }); assert.equal(p[0].o.x_gone, 'rw'); assert.equal(p[0].o.daily, 'ro'); assert.ok(c.rlPlan().now.x_gone);
// كل زر في AC_ACT موجود في البرنامج، وكل قسم له درجة وحدة موجود في MODS
const all = fs.readdirSync('js').map(f => fs.readFileSync('js/' + f, 'utf8')).join('\n'); for (const k in c.AC_ACT) for (const f of c.AC_ACT[k]) assert.ok(new RegExp('function ' + f + '\\b').test(all), k + ' ' + f);
for (const k in c.AC_ONE) assert.ok(all.includes("{id:'" + k + "'"), k);
console.log('الأدوار والصلاحيات: كل الفحوصات نجحت');
