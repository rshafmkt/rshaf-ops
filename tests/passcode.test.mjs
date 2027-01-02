// كلمة السر يكتبها المدير (js/passcode.js): node tests/passcode.test.mjs — الضعيفة، المستخدمة، ترتيب التغيير، وإيقاف القديمة. بأرقام وهمية وبدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert'; import { webcrypto } from 'crypto';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const A = '4829175306', B = '7301846295';
const known = {}, log = []; let failDel = 0, rolesDocs = [];
const c = { console, L: a => a, crypto: webcrypto, Uint8Array, window: {}, curRole: 'super', curUser: null, emps: [{ id: 'e1', authUid: 'old1' }], subs: [], _auth: { uid: 'gm0' }, _appCfg: { accountants: { ac0: 'محاسب' } },
  pinEmail: async p => 'h' + p, _pinPw: p => p, _isBadLogin: e => /INVALID/.test(e.code || ''),
  _idt: async (path, b) => { if (/signUp/.test(path)) { if (known[b.email]) throw Object.assign(new Error('x'), { code: 'EMAIL_EXISTS' }); return { localId: known[b.email] = 'uid' + Object.keys(known).length }; }
    if (known[b.email]) return { localId: known[b.email] }; throw Object.assign(new Error('x'), { code: 'INVALID_LOGIN_CREDENTIALS' }); },
  authSignIn: async p => { log.push('in'); c._auth.uid = known['h' + p]; }, attDoc: async (col, id) => col === 'employees' && id === 'e1' ? { id, authUid: 'old1' } : null,
  opsQuery: async () => rolesDocs, fbUp: async (col, id, d) => { log.push('up ' + col + '/' + id); assert(!JSON.stringify([id, d]).includes(A) && !JSON.stringify([id, d]).includes(B), 'كلمة سر انكتبت في القاعدة'); },
  fbDel: async (col, id) => { if (col === 'roles' && failDel-- > 0) throw new Error('net'); log.push('del ' + col + '/' + id); } };
vm.createContext(c); vm.runInContext(src('js/passcode.js'), c);

for (const p of ['1234567890', '9876543210', '4567890123', '0000000000', '1212121212', '1231231231', '1122112211', '0512345678', '482917530', '48291753061', '48291a5306', '9012345172'])
  assert.notEqual(c.pcCheck(p), '', 'لازم ترفض ' + p);
for (const p of [A, B, '9152638074', '2683940517']) assert.equal(c.pcCheck(p), '', 'لازم تقبل ' + p);
assert.notEqual(c.pcCheck('5029471836', ['+966502947183']), ''); // رقم جوال صاحبها
assert.equal(c.pcNum('٤٨٢٩ ١٧٥-٣٠٦'), A);
for (let i = 0; i < 500; i++) assert.equal(c.pcCheck(c.tmPin()), '');

// الجديدة أول، بعدها البطاقة، وبعدها القديمة تتوقف، ومعها أي حساب قديم ثاني لنفس الشخص بنفس الدور
rolesDocs = [{ id: 'old1', role: 'supervisor' }, { id: 'old2', role: 'supervisor' }, { id: 'st', role: 'staff' }];
const u = await c.pcAccount(A); await c.pcLinkEmp(c.emps[0], u, ['income']);
assert.deepEqual(log, ['up employees/e1', 'up roles/' + u, 'up employees/e1', 'del roles/old1', 'del roles/old2']); assert.equal(c.emps[0].authUid, u);
// مستخدمة: ترفض بدون ما نقول لمين
await assert.rejects(c.pcAccount(A), e => e.pc === true && e.message === c.PC_NO);
// القديمة ما توقفت بعد 3 محاولات: يطلع الخطأ، مو سكوت
failDel = 2; await c.pcKill(['x']); failDel = 3; await assert.rejects(c.pcKill(['x']), /تم تفعيل الكلمة الجديدة، ولم تتوقف القديمة\. يجب الحفظ مرة أخرى بكلمة مختلفة\./); failDel = 0;
// المدير العام لنفسه: لازم الحالية، وتكون حقته هو
known.hcur = 'gm0'; known.hother = 'u9'; log.length = 0;
await assert.rejects(c._pcSelf('wrong', B), /غير صحيحة/); await assert.rejects(c._pcSelf('other', B), /غير صحيحة/); assert.equal(log.length, 0);
await c._pcSelf('cur', B); assert.deepEqual(log, ['up roles/' + known['h' + B], 'in', 'del roles/gm0']);
// مين يفتح: غير المدير العام ما يغيّر للمدير العام
c.curRole = 'supervisor'; c.curUser = { id: 's1' }; c.tmHead = () => false; c.PF = { list: [] }; c.showM = () => assert.fail('تم فتح'); c.pcOpen('me'); c.pcOpen('acc_ac0');
assert.equal(c.pcCanSub({ supervisorId: 's1' }), true); assert.equal(c.pcCanSub({ supervisorId: 's2' }), false); assert.equal(c.pcCanEmp({ id: 'e1' }), false);
// يغيّرها صاحبها: شغّالة في النظام الفعلي من نسخة 79، وعملية وحدة فيها الصلاحية نفسها والقديمة والبطاقة والجوال والسجل، والحالية الغلط ما تكتب شي
assert.equal(c.PC_SELF, true); c.curUser = { id: 's1', name: 'مشرف', authUid: 'su' }; assert.equal(c.pcMine(), true); c.curRole = 'branch'; assert.equal(c.pcMine(), false); c.curRole = 'supervisor';
known.hcur2 = 'su'; c._auth.uid = 'su'; const posted = [], roleF = { role: { stringValue: 'supervisor' }, empId: { stringValue: 's1' } };
Object.assign(c, { _setTok() {}, _auRoot: () => 'R', _auCut: x => x, _auId: () => 'L1', opsNow: () => ({ date: '2026-12-28' }), toF: o => o, FB: 'x', KEY: 'k', attRaw: async col => ({ fields: col === 'roles' ? roleF : { cred: 'c' } }), _fbFetch: async (u, o) => posted.push(JSON.parse(o.body).writes) });
await assert.rejects(c._pcSwap('nope', '6172839405'), /غير صحيحة/); assert.equal(posted.length, 0);
await c._pcSwap('cur2', '6172839405'); const W = posted[0], nu = known.h6172839405; assert.equal(posted.length, 1);
assert.deepEqual(W.map(x => x.delete || x.update.name), ['R/roles/' + nu, 'R/roles/su', 'R/employees/s1', 'R/attDevices/' + nu, 'R/attDevices/su', 'R/auditLog/L1']);
assert.deepEqual(W[0].update.fields, { ...roleF, own: { stringValue: 'yes' } }); assert(!JSON.stringify(W).includes('6172839405')); assert.equal(c.curUser.authUid, nu);
// قواعد قديمة ترفض own: تُحفظ بدونها، فلا يبقى أحد خارج النظام. وأي رفض آخر لا يُبلع
{ const f0 = c._fbFetch, sent = []; c.console = { warn() {} }; c._fbFetch = async (u, o) => { const w = JSON.parse(o.body).writes; sent.push(w[0].update.fields); if (w[0].update.fields.own) throw Object.assign(new Error('x'), { status: 403 }); };
  c._auth.uid = 'su'; known.hcur3 = 'su'; await c._pcSwap('cur3', '5162839405'); assert.deepEqual(sent.map(x => !!x.own), [true, false]);
  c._fbFetch = async () => { throw Object.assign(new Error('net'), { status: 500 }); }; c._auth.uid = 'su'; known.hcur4 = 'su'; await assert.rejects(c._pcSwap('cur4', '5262839405'), /net/); c._fbFetch = f0; }
// ما فيه مكان ثاني يفحص كلمة السر لحاله أو يولّدها غصب
for (const f of ['team', 'employees', 'att', 'ops', 'income']) { const s = src('js/' + f + '.js'); assert(!/authAccountFor|Math\.floor\(Math\.random\(\)\*10\)|\\d\{10\}\$/.test(s), f); }
assert(src('index.html').includes('js/passcode.js') && src('sw.js').includes('./js/passcode.js'));
console.log('كلمة السر: كل الفحوصات نجحت');
