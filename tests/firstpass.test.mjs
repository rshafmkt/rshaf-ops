// كلمة السر الأولى (js/firstpass.js): node tests/firstpass.test.mjs — من يُنشأ له، الإكمال بعد انقطاع، وإجبار التغيير عند أول دخول. بأرقام وهمية وبدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert'; import { webcrypto } from 'crypto';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const Q = n => '20000' + String(70000 + n * 137), log = [], users = {}, db = { roles: {}, subEmployees: {}, employees: {}, empProfiles: {} };
const c = { console, TextDecoder, crypto: webcrypto, Uint8Array, window: {}, L: a => a, esc: x => x, curRole: 'super', curUser: null, curStaff: null, emps: [], subs: [], PF: {}, SI: {}, _tm: {}, TM_URL: 'x', BZ_DRV: 'drivers',
  _auth: { uid: 'gm', idToken: '' }, bizDate: () => '2027-01-02', bzGone: (s, d) => !!(s.finalExitDate && s.finalExitDate <= d), bzOf: s => ({ bid: s.branchId || '', name: s.branchName || '', sh: s.shift || '' }),
  siIqField: () => 'id', siDig: v => String(v).replace(/\D/g, ''), siCan: () => c.curRole === 'super', loadLists: async () => {}, attUnB64: s => Buffer.from(s, 'base64url'),
  pinEmail: async p => 'h' + [...p].reverse().join('').replace(/\d/g, d => 9 - d), _pinPw: p => p, _isBadLogin: e => /INVALID/.test(e.code || ''),
  _idt: async (path, b) => { if (/signUp/.test(path)) { if (users[b.email]) throw Object.assign(new Error('x'), { code: 'EMAIL_EXISTS' }); if (c.stop) throw Object.assign(new Error('x'), { code: 'TOO_MANY_ATTEMPTS_TRY_LATER' }); return { localId: users[b.email] = 'u' + Object.keys(users).length }; } return { localId: users[b.email] }; },
  attDoc: async (col, id) => db[col][id] ? { id, ...db[col][id] } : null, opsQuery: async () => [], fbDel: async (col, id) => { delete db[col]?.[id]; },
  fbUp: async (col, id, d) => { log.push([col, id, d]); db[col][id] = { ...db[col][id], ...d }; } };
vm.createContext(c); vm.runInContext(src('js/passcode.js'), c); vm.runInContext(src('js/firstpass.js'), c);

const S = { s1: { name: 'أ', branchId: 'b1', branchName: 'فرع 1', supervisorId: 'h' }, s2: { name: 'ب', branchId: 'b1', branchName: 'فرع 1', att: { enabled: true, branchId: 'b1', branchName: 'فرع 1', start: '16:00', end: '01:00', uid: 'old' } },
  s3: { name: 'ج', branchId: 'b2', branchName: 'فرع 2' }, s4: { name: 'د' }, s5: { name: 'هـ' }, s6: { name: 'و', att: { enabled: false, branchName: 'فرع 2' } }, s7: { name: 'ز', finalExitDate: '2027-01-01' }, s8: { name: 'ح', deleted: true }, s9: { name: 'ط', branchId: 'drivers', branchName: 'السائقون' }, sA: { name: 'ي' } };
db.subEmployees = S; db.employees = { e1: { name: 'قسم' }, e2: { name: 'مشرف', authUid: 'x' } };
const iq = { s1: Q(1), s2: Q(2), s4: 'A1234567', s5: Q(5), sA: Q(5), s6: Q(6), s7: Q(7), s8: Q(8), s9: Q(9), emp_e1: Q(10), emp_e2: Q(11) };
for (const k in iq) db.empProfiles[k] = { vals: { id: iq[k] } };
const cards = () => [...Object.entries(db.subEmployees).map(([id, o]) => ({ pid: id, id, col: 'subEmployees', name: o.name, o: { id, ...o } })), ...Object.entries(db.employees).map(([id, o]) => ({ pid: 'emp_' + id, id, col: 'employees', name: o.name, o: { id, ...o } }))];
const plan = () => Object.fromEntries(c.fpPlan(cards(), db.empProfiles, '2027-01-02').map(x => [x.pid, x]));
let P = plan();
assert.deepEqual(Object.fromEntries(Object.entries(P).map(([k, x]) => [k, x.st])), { s1: 'ok', s2: 'has', s3: 'none', s4: 'bad', s5: 'dup', sA: 'dup', s6: 'off', s9: 'ok', emp_e1: 'ok', emp_e2: 'has' });
for (const k of ['s1', 's9', 'emp_e1']) { await c.fpOne(P[k]); assert.equal(P[k].st, 'done'); assert.equal(P[k].iq, ''); }
const a1 = db.subEmployees.s1.att; assert.deepEqual([a1.enabled, a1.branchId, a1.start], [true, 'b1', '']);
assert.deepEqual(['role', 'subId', 'supervisorId', 'branchId'].map(k => db.roles[a1.uid][k]), ['staff', 's1', 'h', 'b1']);
assert.equal(db.subEmployees.s9.att.branchId, ''); assert.equal(db.roles[db.employees.e1.authUid].empId, 'e1');
assert(!Object.values(iq).some(v => JSON.stringify(log).includes(v)), 'كلمة السر انكتبت في القاعدة');
// مرة ثانية: لا جديد. ومن صارت له كلمة سر بعد فتح القائمة لا يُلمس
P = plan(); assert.equal(P.s1.st, 'has'); log.length = 0; await c.fpOne({ ...P.s1, st: 'ok', iq: Q(1) }); assert.equal(log.length, 0);
// انقطع الحفظ بعد إنشاء الحساب: يكتمل. والرقم المستخدم لشخص آخر لا يُربط
S.s3b = { name: 'ك' }; S.s3c = { name: 'ل' }; db.empProfiles.s3b = { vals: { id: Q(20) } }; db.empProfiles.s3c = { vals: { id: Q(21) } };
users[await c.pinEmail(Q(20))] = 'orphan'; users[await c.pinEmail(Q(21))] = 'busy'; db.roles.busy = { role: 'staff', subId: 'zz' }; P = plan();
await c.fpOne(P.s3b); assert.equal(db.subEmployees.s3b.att.uid, 'orphan'); await c.fpOne(P.s3c); assert.equal(P.s3c.st, 'used'); assert.equal(db.subEmployees.s3c.att, undefined); assert.equal(db.roles.busy.subId, 'zz');
// أول دخول: الكلمة المؤقتة تُلزم بالتغيير، وكلمة أخرى لا. وتعذّر القراءة لا يمنع الدخول
const tok = async p => { c._auth.idToken = 'x.' + Buffer.from(JSON.stringify({ email: await c.pinEmail(p) })).toString('base64url') + '.y'; };
await tok(Q(1)); assert.equal(await c.fpDue('s1'), true); await tok('4829175306'); assert.equal(await c.fpDue('s1'), false); assert.equal(await c.fpDue('none'), false);
const ad = c.attDoc; c.attDoc = async () => { throw new Error('net'); }; await tok(Q(1)); assert.equal(await c.fpDue('s1'), false); c.attDoc = ad;
assert.notEqual(c.pcCheck(Q(1), [Q(1)]), ''); // لا يختار الكلمة المؤقتة مرة أخرى
// غير الرئيس التنفيذي لا يفتحها
c.curRole = 'supervisor'; c.PF.body = null; await c.fpOpen(); await c.fpRun();
const core = src('js/core.js'); assert.equal((core.match(/await fpDue\(/g) || []).length, 3);
console.log('كلمة السر الأولى: كل الفحوصات نجحت');
