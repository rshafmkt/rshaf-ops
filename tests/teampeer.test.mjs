// إسناد المهام بين زملاء القسم (js/teamtasks.js + js/cal.js): مين يطلع في القائمة، وشكل المهمة اللي تنحفظ، ومين أسندها لمين.  node tests/teampeer.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const E = (id, x) => ({ id, name: id, supType: 'admin', userType: 'mkt', modules: [], ...x });
const emps = [E('H', { deptHead: true }), E('G1'), E('G2'), E('G3', { deleted: true }), E('B', { supType: 'branch' })];
const saved = [], els = {};
const c = vm.createContext({
  console, emps, curRole: 'supervisor', curUser: emps[1], ORG: { team: [] }, window: {},
  L: (a) => a, esc: x => String(x), UI: { attr: x => x }, isAdminKind: e => e.supType === 'admin', _isAdmUser: () => c.curUser.supType === 'admin',
  userTypeOf: e => ({ id: (e && (e.userType || e.supType)) || 'branch' }),
  opsQuery: async (col, f) => { assert.equal(col, 'employees'); assert.deepEqual(f, [['userType', 'EQUAL', 'mkt']]); return emps.filter(e => e.userType === 'mkt'); },
  orgCard: id => emps.find(e => e.id === id) || null, orgHeads: () => emps.filter(e => e.deptHead),
  opsNow: () => ({ date: '2027-01-01' }), opsAddDays: (d, n) => '2027-01-0' + (1 + n),
  document: { getElementById: id => els[id] || null }, alert: m => { throw new Error('alert: ' + m); },
  fbUp: async (col, id, d) => { saved.push([col, id, d]); }, fbInvalidate: () => {}, ttInit: async () => {}, closeM: () => {}, _ttSaveFiles: async () => {}
});
vm.runInContext(fs.readFileSync('js/teamtasks.js', 'utf8'), c);
c.ttInit = async () => {}; c._ttSaveFiles = async () => {}; // بعد الحفظ: الصفحة والملفات خارج الاختبار
// موظف التسويق: زملاؤه بس (مو مدير القسم، ولا المحذوف، ولا نفسه، ولا الفروع)
await c._ttLoadPeers();
assert.deepEqual(c._tt.peers.map(e => e.id), ['G2']);
assert(c._ttCanPeer() && c._ttCanAdd(), 'الموظف يقدر يسند لزميله');
assert.deepEqual(c._ttPeople().map(e => e.id), ['G2']);
// المهمة الجديدة: باسمه، لقسمه، بحقول القاعدة بس
Object.assign(els, { 'tt-t': { value: ' تصميم بوست ' }, 'tt-a': { value: 'G2' }, 'tt-d': { value: '2027-01-03T17:00' }, 'tt-b': { value: 'rshaf' }, 'tt-x': { value: '' }, 'tt-l': { value: 'https://drive.google.com/x' }, 'tt-save': { disabled: false } });
await c.ttSave('');
assert.equal(saved.length, 1); const [col, , d] = saved[0];
assert.equal(col, 'teamTasks');
assert.deepEqual(Object.keys(d).sort(), ['assigneeId', 'assigneeName', 'brand', 'createdAt', 'createdBy', 'createdByName', 'dept', 'details', 'due', 'links', 'log', 'seen', 'status', 'title', 'updatedAt'].sort(), 'نفس الحقول المسموحة في firestore.rules');
assert.equal(d.dept, 'mkt'); assert.equal(d.createdBy, 'G1'); assert.equal(d.assigneeId, 'G2'); assert.equal(d.status, 'new'); assert.equal(d.seen, false); assert.equal(d.log.length, 1);
// ما يسند لمدير القسم ولا لغير زملائه، وما يعدّل مهمة قديمة
els['tt-a'].value = 'H'; await assert.rejects(c.ttSave(''), /المسؤول/);
await assert.rejects(c.ttSave('old1'), /لمدير القسم/);
assert.equal(saved.length, 1);
// مين أسندها لمين
assert.equal(c._ttFrom({ createdBy: 'G1', createdByName: 'G1', assigneeId: 'G2', assigneeName: 'G2' }), 'G1');
assert.equal(c._ttFrom({ createdBy: 'G2', createdByName: 'G2', assigneeId: 'G2', assigneeName: 'G2' }), '', 'أسندها لنفسه');
assert.equal(c._ttWho({ createdBy: 'G1', createdByName: 'غادة', assigneeId: 'G2', assigneeName: 'طيف' }), 'طيف · من غادة');
// مدير القسم: قائمته القديمة نفسها، وما يحتاج زملاء
c.curUser = emps[0]; await c._ttLoadPeers(); assert.equal(c._tt.peers.length, 0); assert(!c._ttCanPeer() && c._ttCanAdd());
// حساب فرع: ما يطلع له شي
c.curUser = emps[4]; await c._ttLoadPeers(); assert(!c._ttCanAdd());
// التقويم: الموظف يسند لزملائه من التقويم، والمهمة باسم قسمه
c.curUser = emps[1]; await c._ttLoadPeers();
vm.runInContext(fs.readFileSync('js/cal.js', 'utf8'), c);
assert.deepEqual(c.calTaskPeople().map(p => [p.id, p.src, p.peer]), [['G2', 'team', true]]);
assert(/من غادة/.test(c.calTaskRow({ src: 'team', title: 'x', date: '2027-01-03', who: 'طيف', by: 'غادة', mine: false })));
c.curRole = 'super'; c.curUser = null; c.supEmps = () => []; assert.deepEqual(c.calTaskPeople().map(p => p.id), ['H'], 'المدير العام: مدراء الأقسام كالعادة');
console.log('teampeer: كل الاختبارات ناجحة');
