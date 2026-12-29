// الهيكلة (js/org.js): مين تحت مين، وقراءة المكان من رابط قوقل ماب (js/att.js).  node tests/org.test.mjs (من جذر المستودع)
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(f, 'utf8');
const E = (id, x) => ({ id, name: id, supType: 'admin', userType: 'mkt', modules: [], ...x });
const emps = [E('H', { deptHead: true }), E('S', { managerId: '' }), E('K', { managerId: 'S' }), E('D', { managerId: 'H' }), E('G', { managerId: 'admin' }), E('A', { userType: 'acc' }), E('X', { userType: 'acc', managerId: 'H' }),
  { id: 'B', name: 'B', supType: 'branch' }, E('Z', { managerId: 'gone' })];
const c = vm.createContext({ console, emps, subs: [{ id: 's1', supervisorId: 'B' }], curRole: 'supervisor', curUser: emps[0], UI: { attr: x => x }, esc: x => x, userTypeName: e => e.userType || '', isAdminKind: e => e.supType === 'admin',
  _isAdmUser: () => true, document: { getElementById: () => null }, window: {} });
const att = src('js/att.js'), cut = (a, b) => att.slice(att.indexOf(a), att.indexOf(b));
vm.runInContext(src('js/org.js') + '\n' + /function _pfNum[^\n]+/.exec(src('js/profiles.js'))[0] + '\n' + /function attDist[^\n]+/.exec(att)[0] + '\n' + cut('var ATT_SHORT', 'function attLocField'), c);
const under = me => { c.curUser = emps.find(e => e.id === me); return emps.filter(e => c.orgUnder(e)).map(e => e.id).join(''); };
assert.equal(under('H'), 'SKDX', 'مدير القسم: قسمه، واللي تحت مشرف من قسمه، واللي هو مديرهم المباشر من قسم ثاني');
assert.equal(under('S'), 'K'); assert.equal(under('K'), ''); assert.equal(under('A'), '');
c.curRole = 'super'; assert.equal(under('H'), '', 'المدير العام له طريقه');
assert.deepEqual(emps.map(e => c.orgMgrId(e)), ['admin', 'H', 'S', 'H', 'admin', 'admin', 'H', 'admin', 'admin'], 'المدير المحذوف يرجّع صاحبه للمدير العام');
assert.deepEqual([...c.orgLoose().map(e => e.id)], ['G', 'A', 'B', 'Z']);
assert.deepEqual([...c.orgHeads().map(e => e.id)], ['H']);
assert(!/value="S"/.test(c.orgHeadOpts('')) && /value="S" selected/.test(c.orgHeadOpts('S')), 'المحفوظ من قبل يبقى ظاهر');
assert.deepEqual([...c.orgSups('A').map(e => e.id)], ['A', 'B']);
c.curRole = 'supervisor';
assert.deepEqual([...c.orgMods(emps[0])], ['team_tasks', 'tasks']); assert.deepEqual([...c.orgMods(emps[2])], ['team_tasks']); assert.deepEqual([...c.orgMods(emps[5])], []);
const ok = [['https://www.google.com/maps/place/x/@24.7,46.6,12z/data=!8m2!3d26.32601!4d43.97502', 'المكان مو وسط الخريطة'], ['https://maps.google.com/?q=26.32601,43.97502', 'واتساب'], ['https://www.google.com/maps/search/?api=1&query=26.32601%2C43.97502', ''], ['26.32601, 43.97502', ''], ['٢٦٫٣٢٦٠١، ٤٣٫٩٧٥٠٢', '']];
for (const [t, m] of ok) { const r = c.attLocRead(t); assert(Math.abs(r.lat - 26.32601) < 1e-6 && Math.abs(r.lng - 43.97502) < 1e-6, m + ' ' + JSON.stringify(r)); }
for (const t of ['https://maps.app.goo.gl/AbC', 'https://www.google.com/maps/@26.3,43.9,15z', 'https://www.google.com/maps/dir/26.1,43.9/26.3,43.9/', 'https://x.com/!3d26.3!4d43.9!3d24.7!4d46.6', '26, 43', 'بريدة', '']) assert(c.attLocRead(t).err, 'ما نخمّن: ' + t);
// مدير القسم اللي فوق الشخص، ومسار «طلب لقسم» (js/requests.js)
c._ciDeptOf = e => e.userType || e.supType || 'branch'; c._isAdmUser = () => false;
const above = id => { const h = c.orgHeadAbove(c.orgPerson(emps.find(e => e.id === id))); return h && h.id; };
assert.deepEqual(['H', 'S', 'K', 'D', 'G', 'A', 'X', 'B', 'Z'].map(above), [null, 'H', 'H', 'H', null, null, 'H', null, 'H']);
const rq = src('js/requests.js'); c.userTypeOf = e => ({ id: c._ciDeptOf(e) }); c._listAll = () => []; c.dgIsFor = () => false;
vm.runInContext(rq.slice(rq.indexOf('// ── هوية المستخدم الحالي'), rq.indexOf('function _reqLevel(')), c);
const route = (me, to) => { c.curUser = emps.find(e => e.id === me); const r = c._reqDeptRoute(to); return [r.fromDept, r.toDept, r.chain.map(x => x.who).join(), r.executor.who].join(' '); };
assert.equal(route('K', 'acc'), 'mkt acc head:mkt dept:acc', 'قسم ما له مدير: القسم كله'); emps.find(e => e.id === 'A').deptHead = true;
assert.equal(route('K', 'acc'), 'mkt acc head:mkt head:acc'); assert.equal(route('K', 'my'), 'mkt mkt  head:mkt'); assert.equal(route('K', 'mkt'), 'mkt mkt  head:mkt'); assert.equal(route('K', 'gm'), 'mkt gm head:mkt admin');
assert.equal(route('H', 'acc'), 'mkt acc  head:acc', 'مدير القسم مباشرة'); assert.equal(route('H', 'mkt'), 'mkt mkt  dept:mkt'); assert.equal(route('G', 'acc'), 'mkt acc  head:acc', 'اللي تحت المدير العام مباشرة'); assert.equal(route('X', 'acc'), 'mkt acc head:mkt head:acc', 'من قسم ثاني ومديره H');
c.curUser = emps.find(e => e.id === 'D'); assert(!c._reqIsMe('head:mkt') && c._reqIsMe('dept:mkt')); c.curUser = emps[0]; assert(c._reqIsMe('head:mkt') && !c._reqIsMe('head:acc'));
console.log('org OK');
// مطابقة الأقسام مع الهيكل المعتمد: تضيف الناقص وتغيّر الأسماء، وما تغيّر رقم ولا نوع ولا صلاحية ولا تمسح شي
{
  let seq = 0; c._leNewId = () => 'n' + (++seq);
  const L0 = [{ id: 'branch', name: 'مشرف فروع', kind: 'branch', mods: ['a'] }, { id: 'branch_oversight', name: 'مشرف فروع + مدير تشغيل', kind: 'branch_oversight' }, { id: 'quality', name: 'مدير جودة', kind: 'quality' },
    { id: 'm', name: 'تسويق', kind: 'admin', mods: ['team_tasks'] }, { id: 'hr', name: 'مسؤول موارد بشرية', kind: 'admin', mods: ['att_all'] }, { id: 'l', name: 'مسؤول المعمل', kind: 'admin' }, { id: 'old', name: 'المستودع', kind: 'admin', deleted: true }];
  const J = x => JSON.stringify(x), b = J(L0), P = c.orgTplPlan(L0), by = n => P.out.find(x => x.name === n);
  assert.equal(J(L0), b, 'العرض ما يغيّر القائمة'); assert.equal(P.todo, 10);
  assert.deepEqual(['الفروع', 'جودة المشروبات', 'التسويق', 'المعمل', 'التشغيل والفروع والمعمل'].map(n => by(n).id), ['branch', 'quality', 'm', 'l', 'branch_oversight']);
  for (const o of L0) { const x = P.out.find(y => y.id === o.id); assert.equal(x.kind, o.kind); assert.equal(J(x.mods), J(o.mods)); }
  assert.equal(P.out.length, 7 + 5); assert.equal(by('المشتريات').parent, by('الحسابات').id); assert(P.out.filter(x => !L0.some(o => o.id === x.id)).every(x => !x.mods.length), 'القسم الجديد بدون أي صلاحية');
  assert.deepEqual([...P.rest].map(x => x.id), ['hr']); assert.equal(c.orgTplPlan(P.out).todo, 0, 'المرة الثانية ما فيها شي');
  assert.deepEqual([...c.orgDeptTree(P.out.filter(x => !x.deleted))].map(o => o.l), [0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0]);
  const t = c.orgDeptTree([{ id: 'a', parent: 'b' }, { id: 'b', parent: 'a' }]); assert.equal(t.length, 2, 'تبعية دائرية ما تخفي قسم');
  // المطابقة بالاسم: الاسم نفسه أول، والكلمة لو قسم واحد بس وبدون كلمة قسم ثاني
  const A = (...n) => n.map((x, i) => ({ id: 'x' + i, name: x, kind: 'admin', mods: [] })), at = (L, k) => { const x = c.orgTplPlan(L).out.find(y => y.tpl === k); return L.some(l => l.id === x.id) ? x.id : 'new'; };
  for (const [L, k, want] of [[A('تسويق المطعم'), 'rest', 'new'], [A('تسويق المطعم'), 'mkt', 'new'], [A('المحاسبة', 'الحسابات'), 'acc', 'x1'], [A('الحسابات', 'المحاسبة'), 'acc', 'x0'], [A('المحاسبة'), 'acc', 'x0'],
    [A('التسويق والمبيعات'), 'mkt', 'new'], [A('التسويق والمبيعات'), 'sales', 'new'], [A('حسابات الفروع', 'حسابات المعمل'), 'acc', 'new'], [A('مسؤول المعمل'), 'lab', 'x0'], [A('مشتريات المستودع'), 'pur', 'new'], [A(' المبيعات '), 'sales', 'x0']])
    assert.equal(at(L, k), want, k + ' ← ' + L.map(x => x.name).join('، '));
  const T = c.orgTplPlan(A('التسويق والمبيعات')); assert(T.out.some(x => x.id === 'x0' && x.name === 'التسويق والمبيعات') && T.rest.length === 1, 'القسم المشترك يبقى كما هو');
  // بعد المطابقة: اختيار الرئيس التنفيذي يبقى (اسم، مكان، إخفاء)، والزر ما يرجع
  const Q = JSON.parse(J(P.out)), q = k => Q.find(x => x.tpl === k); q('mkt').name = 'التسويق والإعلام'; q('store').deleted = true; delete q('pur').parent;
  const R = c.orgTplPlan(Q); assert.equal(R.todo, 0); assert.equal(J(R.out.slice().sort((a, b) => a.id < b.id ? -1 : 1)), J(Q.slice().sort((a, b) => a.id < b.id ? -1 : 1)));
  const H = c.orgTplPlan([{ id: 'branch', name: 'مشرف فروع', kind: 'branch', deleted: true }]); assert.equal(H.rows.find(r => r.t.k === 'branches').act, 'back', 'المخفي قبل المطابقة يظهر إنه يعود');
  const Z = c.orgTplPlan([{ id: 'w', name: 'التسويق', kind: 'quality' }]); assert.deepEqual([...Z.ren], ['التسويق']); assert.equal(Z.out.find(x => x.id === 'w').name, 'التسويق (سابق)');
}
