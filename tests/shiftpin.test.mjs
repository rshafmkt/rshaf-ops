// حسابات الفروع: الكلمة الجديدة تنكتب في shiftPin10 (اللي تفحصه قواعد الأمان)، والحساب بكلمة قديمة يطلع له سبب واضح عند الدخول.  node tests/shiftpin.test.mjs
import fs from 'fs'; import assert from 'assert'; import vm from 'vm';
const src = f => fs.readFileSync(f, 'utf8'), fn = (s, name) => { const i = s.indexOf('async function ' + name + '('); assert.ok(i >= 0, name); const j = s.indexOf('\n}\n', i); return s.slice(i, j + 2); };
// ── الدخول ──
const core = src('js/core.js');
async function login(roleDoc, probe) {
  const st = { err: '', out: 0, went: '', init: 0 }, btn = { disabled: false };
  const k = vm.createContext({ console, L: a => a, p: '1234567890', _loggingIn: false, window: {},
    document: { getElementById: () => btn }, authSignIn: async () => 'u1', _auth: { uid: 'u1' }, _isBadLogin: () => false,
    authRoleOf: async () => roleDoc, authSignOut: () => { st.out++; }, _loginErr: m => { st.err = m; },
    upd: () => {}, setTimeout: () => 0, attRaw: async () => { if (probe) throw probe; return null; }, loadLists: async () => ({}), go: g => { st.went = g; }, opsBranchInit: () => { st.init++; } });
  vm.runInContext('var _loggingIn=false,curRole="",curUser=null,curBranch=null;\n' + fn(core, 'doLogin'), k);
  await k.doLogin(); return st;
}
{ const e = new Error('هذه البيانات غير متاحة لهذا الحساب'); e.status = 403;
  const s = await login({ role: 'branch', branchId: 'B1' }, e);
  assert.ok(/قديمة ومتوقفة/.test(s.err), 'رسالة الكلمة القديمة: ' + s.err); assert.equal(s.out, 1, 'خرج من الجلسة'); assert.equal(s.went, '', 'ما فتح شاشة الفرع'); }
{ const s = await login({ role: 'branch', branchId: 'B1' }, null);
  assert.equal(s.err, ''); assert.equal(s.went, 'pg-branch'); assert.equal(s.init, 1); }
{ const e = new Error('net'); e.status = 0; const s = await login({ role: 'branch', branchId: 'B1' }, e);
  assert.equal(s.went, 'pg-branch', 'انقطاع الشبكة مو كلمة قديمة: يكمل مثل قبل'); }
// ── حفظ كلمة الشفت والدخول العام القديم: الاثنين ينكتبون في shiftPin10، والقديم ينشال ──
const ops = src('js/ops.js');
async function save(b, cfg) {
  const ups = [], killed = [];
  const k = vm.createContext({ console, JSON, Object, window: { _opsPinB: b }, alert: m => { throw new Error(m); },
    pcRead: () => ({ pin: '7392018465', err: '' }), document: { getElementById: () => ({ disabled: false }) },
    pcAccount: async () => 'NEW', opsShifts: () => [{ id: 'am', name: 'ص', nameEn: 'AM' }], _appCfg: cfg,
    fbUp: async (c, id, d) => { ups.push([c, id, JSON.parse(JSON.stringify(d))]); }, pcUsed: () => {}, pcKill: async l => { killed.push(...l); }, closeM: () => {}, renderOpsAdmin: () => {} });
  vm.runInContext(fn(ops, 'opsSaveBranchPin') + fn(ops, 'opsSetBranchPin'), k); await k.opsSaveBranchPin(); return { ups, killed, cfg: k._appCfg };
}
{ const r = await save({ id: 'B1', name: 'ف', shift: 'am' }, { shiftAuth: { B1: { am: 'OLD' } }, shiftPin10: { OLD: true, X: true } });
  const ac = r.ups.find(u => u[0] === 'appConfig'); assert.deepEqual(ac[2].shiftPin10, { X: true, NEW: true }); assert.deepEqual(r.killed, ['OLD']); }
{ const r = await save({ id: 'B1', name: 'ف', shift: '' }, { branchAuth: { B1: 'OLD' }, shiftPin10: { X: true } });
  const ac = r.ups.find(u => u[0] === 'appConfig'); assert.deepEqual(ac[2].shiftPin10, { X: true, NEW: true }, 'الدخول العام ينكتب كذلك'); assert.equal(ac[2].branchAuth.B1, 'NEW'); assert.deepEqual(r.killed, ['OLD']); }
// ── تنبيه الكلمات القديمة يعدّ الدخول العام القديم كذلك ──
assert.ok(/if\(auth\[b\.id\]&&!p10\[auth\[b\.id\]\]\)nOld\+\+/.test(ops));
console.log('حسابات الفروع: الكلمة الجديدة تنكتب، والقديمة لها رسالة واضحة');
