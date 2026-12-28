// كلمة السر يكتبها المدير (js/passcode.js): node tests/passcode.test.mjs — الضعيفة، المستخدمة، ترتيب التغيير، وإيقاف القديمة. بأرقام وهمية وبدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert'; import { webcrypto } from 'crypto';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const A = '4829175306', B = '7301846295';
const known = {}, log = []; let failDel = 0, rolesDocs = [];
const c = { console, crypto: webcrypto, Uint8Array, window: {}, curRole: 'super', curUser: null, emps: [{ id: 'e1', authUid: 'old1' }], subs: [], _auth: { uid: 'gm0' }, _appCfg: { accountants: { ac0: 'محاسب' } },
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
assert.deepEqual(log, ['up roles/' + u, 'up employees/e1', 'del roles/old1', 'del roles/old2']); assert.equal(c.emps[0].authUid, u);
// مستخدمة: ترفض بدون ما نقول لمين
await assert.rejects(c.pcAccount(A), e => e.pc === true && e.message === c.PC_NO);
// القديمة ما توقفت بعد 3 محاولات: يطلع الخطأ، مو سكوت
failDel = 2; await c.pcKill(['x']); failDel = 3; await assert.rejects(c.pcKill(['x']), /القديمة ما توقفت/); failDel = 0;
// المدير العام لنفسه: لازم الحالية، وتكون حقته هو
known.hcur = 'gm0'; known.hother = 'u9'; log.length = 0;
await assert.rejects(c._pcSelf('wrong', B), /غير صحيحة/); await assert.rejects(c._pcSelf('other', B), /غير صحيحة/); assert.equal(log.length, 0);
await c._pcSelf('cur', B); assert.deepEqual(log, ['up roles/' + known['h' + B], 'in', 'del roles/gm0']);
// مين يفتح: غير المدير العام ما يغيّر للمدير العام
c.curRole = 'supervisor'; c.curUser = { id: 's1' }; c.tmHead = () => false; c.PF = { list: [] }; c.showM = () => assert.fail('انفتحت'); c.pcOpen('me'); c.pcOpen('acc_ac0');
assert.equal(c.pcCanSub({ supervisorId: 's1' }), true); assert.equal(c.pcCanSub({ supervisorId: 's2' }), false); assert.equal(c.pcCanEmp({ id: 'e1' }), false);
// ما فيه مكان ثاني يفحص كلمة السر لحاله أو يولّدها غصب
for (const f of ['team', 'employees', 'att', 'ops', 'income']) { const s = src('js/' + f + '.js'); assert(!/authAccountFor|Math\.floor\(Math\.random\(\)\*10\)|\\d\{10\}\$/.test(s), f); }
assert(src('index.html').includes('js/passcode.js') && src('sw.js').includes('./js/passcode.js'));
console.log('كلمة السر: كل الفحوصات نجحت');
