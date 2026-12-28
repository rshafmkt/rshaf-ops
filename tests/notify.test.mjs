// كل إشعار لصاحبه: مدير القسم لقسمه، والمدير العام للي ينتظر قراره أو ما له صاحب.  node tests/notify.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(f, 'utf8'), J = x => JSON.parse(JSON.stringify(x));
const E = [{ id: 'OM', name: 'تشغيل', supType: 'branch', opsMgr: true }, { id: 'SV', supType: 'branch', branches: [] }, { id: 'MH', supType: 'admin', userType: 'mkt', deptHead: true, modules: ['advertisers'] }, { id: 'M1', supType: 'admin', userType: 'mkt' }, { id: 'A1', supType: 'admin', userType: 'acc' }, { id: 'HR', supType: 'admin', userType: 'hr', modules: ['att_all'] }];
// ── في التطبيق ──
const D = { attLeaves: [{ id: 'l1', subId: 'S1', supervisorId: 'SV', status: 'pending' }, { id: 'l2', subId: 'emp_M1', status: 'pending' }, { id: 'l3', subId: 'S2', supervisorId: 'GONE', status: 'pending' }], purchaseRequests: [{ id: 'p1', status: 'new', items: [] }, { id: 'p2', status: 'quoted', items: [] }] };
const c = vm.createContext({ console, window: { ADS_BRANDS: {} }, document: { addEventListener() {} }, setInterval() {}, curRole: 'super', curUser: null, emps: E, subs: [], attLvLoad: async () => 'gm', attAll: () => false, _isAdmUser: () => false, supType: e => e.supType, _isOpsMgr: e => e.opsMgr === true, _reqBranchInfo: id => id === 'b1' ? { id, owner: 'SV' } : null,
  opsNow: () => ({ date: '2026-12-28' }), opsAddDays: d => d, modClick() {}, supModById() {}, opsQuery: async (col, f) => (D[col] || []).filter(x => f.every(([k, op, v]) => op === 'IN' ? v.includes(x[k]) : x[k] === v)),
  _ttMe: () => c.curRole === 'super' ? 'super' : c.curUser.id, _ttDueMs: t => t.late ? 1 : 9e15, ttIsLate: t => !!t.late, ttIsSoon: () => false, _ttIsMgr: () => c.curRole === 'super' || !!c.curUser.deptHead, _ttCanReview: () => true, TT_SOON: 1 });
vm.runInContext(src('js/org.js') + '\n' + src('js/notify.js') + '\n' + src('js/inbox.js'), c); vm.runInContext('ORG.team=[]', c);
const T = [{ id: 'r', status: 'review', dept: 'mkt', assigneeId: 'M1' }, { id: 'l', status: 'doing', late: 1, dept: 'mkt', assigneeId: 'M1' }, { id: 'h', status: 'review', dept: 'mkt', assigneeId: 'MH' }, { id: 'a', status: 'doing', late: 1, dept: 'acc', assigneeId: 'A1' }, { id: 'g', status: 'review', dept: 'mkt', assigneeId: 'M1', createdBy: 'super' }];
c._ttLoad = async () => T; const ids = L => J(L.map(x => x.k.split(':')[1])).sort().join();
assert.equal(ids(await c.IB_SRC.tt()), 'a,g,h', 'المدير العام: مهمة مدير القسم، واللي قسمها بدون مدير، واللي كلّف فيها');
assert.equal(ids(await c.IB_SRC.lv('admin')), 'l2,l3', 'إجازة موظف الفرع عند مشرفه. واللي مشرفه راح للمدير العام');
assert.equal(ids(await c.IB_SRC.pur()), 'p1,p2'); assert.equal((await c.IB_SRC.adv()).length, 0); assert(c.ntOps() && c.ntBranchOwned('b1') && !c.ntBranchOwned('b9'));
c.curRole = 'supervisor'; c.curUser = { ...E[2] }; assert.equal(ids(await c.IB_SRC.tt()), 'a,g,h,l,r'.split(',').filter(x => T.find(t => t.id === x)).join(), 'مدير القسم يوصله قسمه');
c.curUser = { id: 'P', modules: ['purchasing_mgr'] }; assert.equal(ids(await c.IB_SRC.pur()), 'p1', 'مسؤول المشتريات: الجديد بس'); c.curUser = { id: 'X', modules: [] }; assert.equal((await c.IB_SRC.pur()).length, 0);
for (const s of Object.keys(c.IB_SRC)) if (s !== 'nf') assert(c.NT_SRC[s], 'مصدر بدون قسم: ' + s); for (const s of Object.values(J(c.NT_SRC))) assert(J(c.NT_SEC).some(x => x[0] === s));
// ── في السكربت ──
const out = []; let EM = E, fail = false;
const g = vm.createContext({ console, JSON, Date, Math, Object, String, Number, Logger: { log() {} } }); vm.runInContext(src('RshafOpsSync.gs'), g);
Object.assign(g, { opsSignIn_: () => 't', listCollection_: () => EM, plainDocs_: x => x, notify_: (t, id, d) => { if (fail) throw new Error('403'); out.push([d.toId, d.kind]); return true; }, opsAlert_: k => out.push(['GM', k]), getDoc_: () => null, waEnqueue_: () => out.push(['WA']), emailAlert_: () => out.push(['MAIL']),
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'WA_BRIDGE_KEY' ? 'k' : null }) } });
const run = f => { out.length = 0; f(); return out.map(x => x.join(':')).join(); };
assert.equal(run(() => g.aiNotify_('📷 صورة', 'x', 'd', 'r1')), 'OM:photo', 'صورة المهمة لمدير التشغيل، وبدون واتساب للمدير العام');
assert.equal(run(() => g.aiNotify_('🧾 فرق في إقفال', 'x', 'd')), 'GM:income,WA', 'فرق الدخل زي ما هو');
EM = E.filter(e => e.id !== 'OM'); assert.equal(run(() => g.aiNotify_('📷 صورة', 'x', 'd', 'r1')), 'GM:photo,WA', 'بدون مدير تشغيل: للمدير العام');
EM = E; fail = true; assert.equal(run(() => g.aiNotify_('📷 صورة', 'x', 'd', 'r1')), 'GM:photo,WA', 'فشلت الكتابة: ما يضيع'); fail = false;
EM = [{ ...E[0], deleted: true }]; assert.equal(g.opsOwners_(EM).length, 0); EM = E;
assert.equal(g.managerOf_(E, 'SV'), 'OM', 'تأخير المشرف لمدير التشغيل'); assert.equal(g.managerOf_(E, 'OM'), 'admin'); assert.equal(g.managerOf_(E, 'M1'), 'MH'); assert.equal(g.managerOf_(E, 'MH'), 'admin'); assert.equal(g.managerOf_(E, 'A1'), 'admin'); assert.equal(g.managerOf_([...E, { id: 'BH', supType: 'branch', deptHead: true }], 'SV'), 'BH');
assert.deepEqual(J(g.pushPeople_('t', ['headoradmin:mkt:M1'])), ['MH']); assert.deepEqual(J(g.pushPeople_('t', ['headoradmin:mkt:MH'])), ['admin']); assert.deepEqual(J(g.pushPeople_('t', ['headoradmin:acc:A1'])), ['admin']);
console.log('الإشعارات لأصحابها: كل الفحوصات نجحت');
