// كل إشعار لصاحبه: مدير القسم لقسمه، والمدير العام للي ينتظر قراره أو ما له صاحب.  node tests/notify.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(f, 'utf8'), J = x => JSON.parse(JSON.stringify(x));
const E = [{ id: 'OM', name: 'تشغيل', supType: 'branch', opsMgr: true }, { id: 'SV', supType: 'branch', branches: [] }, { id: 'MH', supType: 'admin', userType: 'mkt', deptHead: true, modules: ['advertisers'] }, { id: 'M1', supType: 'admin', userType: 'mkt' }, { id: 'A1', supType: 'admin', userType: 'acc' }, { id: 'HR', supType: 'admin', userType: 'hr', modules: ['att_all'] }].map(e => ({ authUid: 'u' + e.id, ...e }));
// ── في التطبيق ──
const D = { attLeaves: [{ id: 'l1', subId: 'S1', supervisorId: 'SV', status: 'pending' }, { id: 'l2', subId: 'emp_M1', status: 'pending' }, { id: 'l3', subId: 'S2', supervisorId: 'GONE', status: 'pending' }], purchaseRequests: [{ id: 'p1', status: 'new', items: [] }, { id: 'p2', status: 'quoted', items: [] }] }, H = h => new Date(Date.now() - h * 36e5).toISOString();
for (const x of D.attLeaves) x.at = H(1);
const c = vm.createContext({ console, window: { ADS_BRANDS: {} }, document: { addEventListener() {} }, setInterval() {}, curRole: 'super', curUser: null, emps: E, subs: [], userTypeOf: e => ({ id: e.userType || e.supType }), attLvLoad: async () => 'gm', attAll: () => false, _isAdmUser: () => false, supType: e => e.supType, _isOpsMgr: e => e.opsMgr === true, _reqBranchInfo: id => id === 'b1' ? { id, owner: 'SV' } : null,
  opsNow: () => ({ date: '2026-12-28' }), opsAddDays: d => d, modClick() {}, supModById() {}, opsQuery: async (col, f) => (D[col] || []).filter(x => f.every(([k, op, v]) => op === 'IN' ? v.includes(x[k]) : op === 'GREATER_THAN' ? x[k] > v : x[k] === v)),
  _ttMe: () => c.curRole === 'super' ? 'super' : c.curUser.id, _ttDueMs: t => t.late ? 1 : 9e15, ttIsLate: t => !!t.late, ttIsSoon: () => false, _ttIsMgr: () => c.curRole === 'super' || !!c.curUser.deptHead, _ttCanReview: () => true, TT_SOON: 1 });
vm.runInContext(/function _dgActive[^\n]+/.exec(src('js/opsx.js'))[0] + '\n' + src('js/org.js') + '\n' + src('js/notify.js') + '\n' + src('js/inbox.js'), c); vm.runInContext('ORG.team=[]', c);
const T = [{ id: 'r', status: 'review', submittedAt: H(1), dept: 'mkt', assigneeId: 'M1' }, { id: 'l', status: 'doing', late: 1, dept: 'mkt', assigneeId: 'M1' }, { id: 'h', status: 'review', dept: 'mkt', assigneeId: 'MH' }, { id: 'a', status: 'doing', late: 1, dept: 'acc', assigneeId: 'A1' }, { id: 'g', status: 'review', dept: 'mkt', assigneeId: 'M1', createdBy: 'super' }];
c._ttLoad = async () => T; const ids = L => J(L.map(x => x.k.split(':')[1])).sort().join();
assert.equal(ids(await c.IB_SRC.tt()), 'a,g,h', 'المدير العام: مهمة مدير القسم، واللي قسمها بدون مدير، واللي كلّف فيها');
assert.equal(ids(await c.IB_SRC.lv('admin')), 'l2,l3', 'إجازة موظف الفرع عند مشرفه. واللي مشرفه راح للمدير العام');
assert.equal(ids(await c.IB_SRC.pur()), 'p1,p2'); assert.equal((await c.IB_SRC.adv()).length, 0); assert(c.ntOps() && c.ntBranchOwned('b1') && !c.ntBranchOwned('b9'));
c.curRole = 'supervisor'; c.curUser = { ...E[2] }; assert.equal(ids(await c.IB_SRC.tt()), 'a,g,h,l,r'.split(',').filter(x => T.find(t => t.id === x)).join(), 'مدير القسم يوصله قسمه');
c.curUser = { id: 'P', modules: ['purchasing_mgr'] }; assert.equal(ids(await c.IB_SRC.pur()), 'p1', 'مسؤول المشتريات: الجديد بس'); c.curUser = { id: 'X', modules: [] }; assert.equal((await c.IB_SRC.pur()).length, 0);
for (const s of Object.keys(c.IB_SRC)) if (s !== 'nf') assert(c.NT_SRC[s], 'مصدر بدون قسم: ' + s); for (const s of Object.values(J(c.NT_SRC))) assert(J(c.NT_SEC).some(x => x[0] === s));
// ── 87-3: اللي دخوله موقوف (authUid فاضي) أو ما انعطى كلمة سر ما ينحسب مستلم ──
const off = (...ids) => E.map(e => ids.includes(e.id) ? { ...e, authUid: '' } : e);
c.curRole = 'super'; c.curUser = null;
c.emps = off('MH'); assert.equal(ids(await c.IB_SRC.tt()), 'a,g,h,l,r', 'مدير القسم موقوف: مهام قسمه للمدير العام');
c.emps = off('SV'); assert.equal(ids(await c.IB_SRC.lv('admin')), 'l1,l2,l3', 'المشرف موقوف: إجازة موظفه للمدير العام'); assert(!c.ntBranchOwned('b1'));
c.emps = off('OM', 'HR', 'MH'); assert(!c.ntOps() && !c.ntHasMod('att_all') && !c.ntHasMod('advertisers') && !c.ntHead('mkt', ''));
c.emps = off('M1', 'MH'); assert(c.ntGone('dept:mkt') && c.ntGone('M1') && c.ntGone('GONE') && !c.ntGone('SV') && !c.ntGone('dept:acc') && !c.ntGone('admin') && !c.ntGone(''));
// 87-10: طلب ينتظر «مدير القسم» بالمنصب
c.emps = E; assert(!c.ntGone('head:mkt') && !c.ntGone('oversight') && !c.ntGone('owner'), 'المدير شغّال'); assert(c.ntGone('head:acc'), 'قسم بدون مدير'); c.emps = off('MH'); assert(c.ntGone('head:mkt') && !c.ntGone('dept:mkt'), 'المدير موقوف وقسمه شغّال');
c.emps = off('HR'); c.attLvLoad = async () => 'hr'; D.attLeaves.push({ id: 'l4', subId: 'emp_M1', status: 'hr', at: H(5), headAt: H(1) });
vm.runInContext("isAdminKind=e=>e.supType==='admin';_ciDeptOf=e=>e.userType||e.supType", c);
assert.equal(ids(await c.IB_SRC.lv('admin')), 'l3,l4', 'الموارد البشرية موقوفة: القرار النهائي للمدير العام'); c.emps = off('SV', 'MH'); assert.equal(ids(await c.IB_SRC.lv('admin')), 'l1,l2,l3');
// ── 87-5: ما رد صاحبه خلال 24 ساعة: يظهر للمدير العام كذلك ──
c.emps = E; assert.equal(ids(await c.IB_SRC.lv('admin')), 'l3'); D.attLeaves[0].at = H(30); D.attLeaves[3].headAt = H(25); let L5 = await c.IB_SRC.lv('admin');
assert.equal(ids(L5), 'l1,l3,l4'); assert(J(L5).filter(x => /^lv24/.test(x.k)).every(x => /24 ساعة/.test(x.title) && Date.now() - Date.parse(x.at) < 7 * 36e5), 'يطلع جديد بعد 24 ساعة، فما تخفيه «قراءة الكل»');
c.attLvLoad = async () => 'gm'; D.attLeaves.pop(); assert.equal(ids(await c.IB_SRC.lv('admin')), 'l1,l2,l3');
D.faultReports = [{ id: 'f1', status: 'new', branchId: 'b1', branchName: 'أ', at: H(72) }, { id: 'f2', status: 'new', branchId: 'b1', branchName: 'أ', at: H(26) }, { id: 'f3', status: 'new', branchId: 'b1', at: H(2) }, { id: 'f4', status: 'new', branchId: 'b9', at: H(2) }]; D.waste = [{ id: 'w1', status: 'pending', branchId: 'b1', branchName: 'أ', at: H(23) }];
let B5 = J((await c.IB_SRC.brx('admin')).map(x => [x.k, x.title])); assert.deepEqual(B5.map(x => x[0]), ['flt24:f2', 'flt:f4'], 'سطر واحد للمتأخر، والجديد عند مشرفه بس'); assert(/\(2\)/.test(B5[0][1]));
D.waste[0].at = H(25); assert(J(await c.IB_SRC.brx('admin')).some(x => x.k === 'wst24:w1')); c.emps = off('SV'); assert.equal(ids(await c.IB_SRC.brx('admin')), 'f1,f2,f3,f4,w1'); c.emps = E;
c.curRole = 'supervisor'; c.curUser = E[1]; assert.equal(ids(await c.IB_SRC.brx('SV')), 'f1,f2,f3,w1', 'المشرف زي ما هو'); c.curRole = 'super'; c.curUser = null;
// المشرف مفوّض اعتماداته (غايب): من أول وقت، والتفويض اللي انتهى أو ما بدأ ما ينحسب
D.waste = []; D.faultReports = [{ id: 'f5', status: 'new', branchId: 'b1', at: H(1), title: 'عطل ثلاجة' }]; D.attLeaves[0].at = H(1); assert.equal((await c.IB_SRC.brx('admin')).length, 0); D.faultReports[0].at = H(30); assert(/عطل ثلاجة/.test((await c.IB_SRC.brx('admin'))[0].text), 'واحد بس: باسمه'); D.faultReports[0].at = H(1);
for (const [s0, e0, n] of [[-1, 1, 1], [1, 2, 0], [-2, -1, 0]]) { D.delegations = [{ fromId: 'SV', startMs: Date.now() + s0 * 864e5, endMs: Date.now() + e0 * 864e5 }]; vm.runInContext('_ntAway={at:0,ids:{}}', c); assert.equal((await c.IB_SRC.brx('admin')).length, n); assert.equal(ids(await c.IB_SRC.lv('admin')).includes('l1'), !!n); } D.delegations = [];
T[0].submittedAt = H(30); assert(J(await c.IB_SRC.tt()).some(x => /^tt:r:rv24/.test(x.k)), 'مهمة فريق تنتظر مديرها من يوم'); T[0].submittedAt = H(1);
Object.assign(c, { tkFetch: async () => [{ id: 't1', status: 'pending_approval', reviewerId: 'SV', submittedAt: H(1), empId: 'x' }, { id: 't2', status: 'pending_approval', reviewerId: 'SV', submittedAt: H(30), empId: 'x' }, { id: 't3', status: 'pending_approval', submittedAt: H(1), empId: 'x' }], _taskClosed: () => false, _tfMyReview: () => false, _tfWho: () => '' });
assert.equal(ids(await c.IB_SRC.tk('admin')), 't2,t3'); c.emps = off('SV'); assert.equal(ids(await c.IB_SRC.tk('admin')), 't1,t2,t3', 'المراجع موقوف'); c.emps = E;
Object.assign(c, { _fbCacheDocs: () => null, _reqLoad: async () => {}, _reqCfg: {}, _reqScoped: () => false, _reqOverdue: () => false, _reqNeedsMe: () => false, _reqCmtUnreadFor: () => false, _reqCurrentWho: r => r.who, _reqWhoName: x => x, REQ_ST: {}, _reqList: [{ id: 'q1', status: 'pending', who: 'M1' }, { id: 'q2', status: 'in_progress', who: 'dept:mkt' }, { id: 'q3', status: 'done', who: 'M1' }] });
assert.equal((await c.IB_SRC.req('admin')).length, 0); c._reqList.push({ id: 'q4', status: 'pending', who: 'head:mkt' }, { id: 'q5', status: 'in_progress', who: 'head:mkt' }); assert.equal((await c.IB_SRC.req('admin')).length, 0, 'مدير القسم شغّال: ما يطلع للمدير العام'); c.emps = off('MH'); { const r = await c.IB_SRC.req('admin'); assert.equal(ids(r), 'q4,q5'); assert(/دخول المسؤول عنه موقوف/.test(r[0].title)); } c._reqList.splice(3);
c.emps = off('M1', 'MH'); assert.equal(ids(await c.IB_SRC.req('admin')), 'q1,q2', 'طلب عند حساب موقوف يظهر للمدير العام'); c.emps = E;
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
assert.equal(g.managerOf_(E, 'SV'), 'OM', 'تأخير المشرف لمدير التشغيل'); assert.equal(g.managerOf_(E, 'OM'), 'admin'); assert.equal(g.managerOf_(E, 'M1'), 'MH'); assert.equal(g.managerOf_(E, 'MH'), 'admin'); assert.equal(g.managerOf_(E, 'A1'), 'admin'); assert.equal(g.managerOf_([...E, { id: 'BH', supType: 'branch', deptHead: true, authUid: 'b' }], 'SV'), 'BH');
assert.deepEqual(J(g.pushPeople_('t', ['headoradmin:mkt:M1'])), ['MH']); assert.deepEqual(J(g.pushPeople_('t', ['headoradmin:mkt:MH'])), ['admin']); assert.deepEqual(J(g.pushPeople_('t', ['headoradmin:acc:A1'])), ['admin']);
// 87-3 في السكربت: خمس أماكن، ومعها منتجات التطبيق وصاحب القرار الموقوف
EM = off('OM'); assert.equal(run(() => g.aiNotify_('📷 صورة', 'x', 'd', 'r1')), 'GM:photo,WA', 'مدير التشغيل موقوف: المدير العام والواتساب'); assert.equal(g.managerOf_(EM, 'SV'), 'admin');
assert.equal(g.managerOf_(off('MH'), 'M1'), 'admin'); assert.equal(g.managerOf_([...off('MH'), { id: 'Z', supType: 'admin', userType: 'mkt', managerId: 'MH' }], 'Z'), 'admin', 'المدير المباشر موقوف'); assert.equal(g.managerOf_([...E, { id: 'Z', supType: 'branch', managerId: 'admin' }], 'Z'), 'admin');
assert.equal(g.deptHeadOf_(E, 'mkt'), 'MH'); assert.equal(g.deptHeadOf_(off('MH'), 'mkt'), 'admin');
EM = off('MH'); for (const [to, want] of [['headoradmin:mkt:M1', 'admin'], ['oradmin:MH', 'admin'], ['oradmin:M1', 'M1'], ['oradmin:GONE', 'admin'], ['dept:mkt', 'M1'], ['admin', 'admin'], ['MH', 'MH']]) assert.equal(J(g.pushPeople_('t', [to])).join(), want, to);
EM = off('MH', 'M1'); assert.equal(J(g.pushPeople_('t', ['dept:mkt'])).join(), 'admin', 'القسم كله موقوف'); EM = E;
{ const s = src('RshafOpsSync.gs'); assert(!/deptHead === true && (?!live_)/.test(s.replace(/\(x\[0\] === 'd' \|\| e\.deptHead === true\)/, '')), 'مدير قسم بدون فحص الدخول في السكربت'); }
// 87-4: شريط المدير العام ما يخفي أي نوع
{ const o = src('js/ops.js'), i = o.indexOf('async function opsAlertsRefresh'), f = o.slice(i, o.indexOf('\n}', i) + 2), el = { style: {} }, A = [{ id: '1', kind: 'missed', at: '2', title: 'فائتة' }, { id: '2', kind: 'photo', at: '1', title: 'صورة' }];
  const k = vm.createContext({ console, window: {}, _opsAlerts: [], curRole: 'super', document: { getElementById: () => el }, opsQuery: async () => A, esc: x => x, opsAlertTime: x => x, ntReady: async () => {}, ntOps: () => true }); vm.runInContext(f, k); await k.opsAlertsRefresh(); assert(/فائتة/.test(el.innerHTML) && /صورة/.test(el.innerHTML) && el.style.display === 'block'); }
// تجديد أنشأه النظام: ليس «طلبك» عند الرئيس التنفيذي، ويبقى ما ينتظر قراره
{ const L = [{ id: 'q1', no: 1, requesterId: 'admin', auto: true, status: 'pending', log: [{ by: 'system', at: H(1) }] }, { id: 'q2', no: 2, requesterId: 'admin', status: 'pending', log: [{ by: 'X', at: H(1) }] }];
  c.curRole = 'super'; c.curUser = null; c.emps = E; Object.assign(c, { _fbCacheDocs: () => null, _reqCfg: null, _reqList: [], _reqLoad: async () => { c._reqList = L; }, _reqScoped: () => false, _reqOverdue: () => false, _reqNeedsMe: () => false, _reqCmtUnreadFor: () => false, _reqCurrentWho: () => 'SV', REQ_ST: {} });
  assert.deepEqual(J(await c.IB_SRC.req('admin')).map(x => x.k.split(':')[1]), ['q2']); }
console.log('الإشعارات لأصحابها: كل الفحوصات نجحت');
