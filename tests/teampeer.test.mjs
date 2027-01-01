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
  _acList: e => (e && Array.isArray(e.acts) ? e.acts : null),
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
// تحديث القائمة ما يفضّيها وقت الانتظار (أزرار المهمة المفتوحة من التقويم)، وتبديل الحساب يفضّيها
const pl = c._ttLoadPeers(); assert.deepEqual(c._tt.peers.map(e => e.id), ['G2']); await pl;
c.curUser = E('Z1', { userType: 'acc' }); c.opsQuery = async () => []; const pz = c._ttLoadPeers(); assert.equal(c._tt.peers.length, 0); await pz;
c.curUser = emps[1]; c.opsQuery = async () => emps.filter(e => e.userType === 'mkt'); await c._ttLoadPeers(); assert.deepEqual(c._tt.peers.map(e => e.id), ['G2']);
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
// نسخة 110: اللي أسندها يعدّلها وهي «جديدة» بس، بدون تغيير الحالة ولا القسم ولا صاحبها
const T0 = { id: 'n1', title: 'قديم', brand: '', dept: 'mkt', assigneeId: 'G2', assigneeName: 'G2', due: '2027-01-02T17:00', status: 'new', seen: true, createdBy: 'G1', log: [{ act: 'create' }] };
c._tt.list = [T0, { ...T0, id: 'n2', status: 'doing' }, { ...T0, id: 'n3', createdBy: 'G2', assigneeId: 'G1' }, { ...T0, id: 'n4', assigneeId: 'G1' }, { ...T0, id: 'n5', dept: 'acc' }, { ...T0, id: 'n6', assigneeId: 'H' }];
assert.deepEqual(c._tt.list.filter(c._ttCanEdit).map(t => t.id), ['n1']);
els['tt-a'].value = 'G2'; saved.length = 0;
await c.ttSave('n1');
assert.equal(saved.length, 1); const e1 = saved[0][2];
assert.equal(saved[0][1], 'n1'); assert.equal(e1.title, 'تصميم بوست'); assert.equal(e1.seen, false, 'ترجع جديدة عند المسؤول'); assert.equal(e1.log.length, 2); assert.equal(e1.log[1].act, 'edit'); assert.equal(e1.log[1].by, 'G1');
assert(!('status' in e1) && !('createdBy' in e1) && !('createdAt' in e1)); assert.equal(e1.dept, 'mkt');
for (const [x, ok] of [[{ modules: ['team_tasks'], acts: ['team_tasks:o'] }, false], [{ modules: ['team_tasks'], acts: ['team_tasks:c'] }, true], [{ acts: [] }, true], [{ viewMods: ['team_tasks'] }, false]]) { c.curUser = { ...emps[1], ...x }; assert.equal(c._ttCanEdit(T0), ok, 'الزر مثل القاعدة: ' + JSON.stringify(x)); } c.curUser = emps[1];
for (const id of ['n2', 'n3', 'n4', 'n5', 'n6']) await assert.rejects(c.ttSave(id), /لمدير القسم/, id);
assert.equal(saved.length, 1);
// نموذج التعديل: يفتح لصاحبها ومعه حذفها، وما يفتح بعد بدء التنفيذ. ومدير القسم كالسابق
let html = ''; c.showM = h => { html = h; }; c.listItemsFor = () => []; c.orgHeadHint = () => ''; c.RS_FILE_TXT = ''; c.UI.icon = () => '';
c.ttEdit('n1'); assert(/تعديل المهمة/.test(html) && /ttDelOwn/.test(html) && !/ttDelete/.test(html), 'حذف صاحب المهمة مستقل عن حذف المدير');
assert(/<option value="">عام/.test(html), 'المهمة العامة تبقى عامة'); assert(!/— اختيار —/.test(html));
c.listItemsFor = () => [{ id: 'rshaf', name: 'رشف' }, { id: 'all', name: 'عام' }]; c.ttEdit('n1'); assert(/value="all" selected/.test(html) && !/<option value="">عام/.test(html)); c.listItemsFor = () => [];
// فشل رفع الملف بعد الحفظ: رسالته غير رسالة فشل الحفظ
c._ttSaveFiles = async () => { throw new Error('x'); }; await assert.rejects(c.ttSave('n1'), /تم حفظ المهمة/); c._ttSaveFiles = async () => {}; saved.length = 1;
html = ''; c.ttEdit('n2'); assert.equal(html, '');
c.curUser = emps[0]; c.ORG.team = [emps[1], emps[2]]; c.ttEdit('n2'); assert(/ttDelete/.test(html), 'مدير القسم يعدّل ويحذف كالسابق'); c._tt.list.push({ ...T0, id: 'n7', assigneeId: 'ZZ' }); c.ttEdit('n7'); assert(/— اختيار —/.test(html), 'المسؤول غير الموجود ما ينتقل لغيره بصمت'); c.curUser = emps[1]; c.ORG.team = [];
// نسخة 111: صاحبها يحذفها وهي جديدة بس، وبعد التأكيد
const dels = []; let yes = false; c.confirm = () => yes; c.fbDel = async (col, id) => { dels.push(col + '/' + id); };
await c.ttDelOwn('n1'); assert.equal(dels.length, 0, 'بدون تأكيد ما تنحذف'); yes = true;
for (const id of ['n2', 'n3', 'n4', 'n5', 'n6', 'nope']) await c.ttDelOwn(id); assert.equal(dels.length, 0);
await c.ttDelOwn('n1'); assert.deepEqual(dels, ['teamTasks/n1']);
c.fbDel = async () => { throw new Error('x'); }; await assert.rejects(c.ttDelOwn('n1'), /لم تُحذف المهمة/);
// نسخة 112: «تم الإنجاز» من المسؤول بس، بدون مرفق، للمراجعة (وليس مكتملة)، وبنفس الحقول المسموحة له في القواعد
c.ttRender = () => {}; c.ttHomeAlert = () => {}; const fin = { ...T0, id: 'f1', workLinks: ['https://x.sa'] }, list0 = c._tt.list; c._tt.list = [fin, { ...fin, id: 'f2', status: 'review' }, { ...fin, id: 'f3', status: 'done' }];
saved.length = 0; await c.ttFinish('f1'); assert.equal(saved.length, 0, 'اللي أسندها ما ينجزها بدال المسؤول');
c.curUser = emps[2]; yes = false; await c.ttFinish('f1'); assert.equal(saved.length, 0, 'بدون تأكيد'); yes = true; await c.ttFinish('f2'); await c.ttFinish('f3'); assert.equal(saved.length, 0);
c.fbUp = async () => { throw new Error('x'); }; const fb = {}; await assert.rejects(c.ttFinish('f1', fb), /لم تُرسل/); assert(fb.disabled === false && fin.status === 'new'); c.fbUp = async (col, id, d) => { saved.push([col, id, d]); };
c.ic = () => ''; c._ttFilesOf = async () => []; c._ttDueTxt = () => ''; c._ttBrandChip = () => ''; c.UI.chip = () => ''; c.UI.meta = () => ''; c.ttIsLate = c.ttIsSoon = () => false; await c.ttOpen('f1'); assert(/ttFinish/.test(html) && /ttSubmitForm/.test(html)); await c.ttOpen('f2'); assert(!/ttFinish/.test(html)); saved.length = 0;
await c.ttFinish('f1'); assert.equal(saved.length, 1); const fd = saved[0][2]; assert.deepEqual(Object.keys(fd).sort(), ['log', 'status', 'submittedAt', 'submittedBy', 'updatedAt']);
assert(fd.status === 'review' && fd.submittedBy === 'G2' && fd.log.at(-1).act === 'submit' && fin.workLinks.length === 1); c._tt.list = list0; c.curUser = emps[1];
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
// نسخة 110: البراند في مهمة التقويم، وفلتر البراند يشملها
c.listItems = () => [{ id: 'rshaf', name: 'رشف' }, { id: 'perk', name: 'بيرك' }]; c._listAll = c.listItems; c.opsAddDays = () => '2027-01-04';
c.calTaskForm(); assert(/id="ck-b"/.test(html) && /بيرك/.test(html));
Object.assign(els, { 'ck-t': { value: 'تصوير' }, 'ck-d': { value: '2027-01-04' }, 'ck-x': { value: '' }, 'ck-l': { value: '' }, 'ck-b': { value: 'perk' }, 'ck-ok': {} });
c._calVals = () => ['G2']; c._taskParseLinks = () => []; c.calTasks = async () => []; c.calRender = () => {}; saved.length = 0;
await c.calTaskSave(); assert.equal(saved.length, 1); assert.equal(saved[0][2].brand, 'perk');
// نسخة 112: التسليم في اليوم نفسه حتى نهايته، والماضي مرفوض، ومشرفو الفروع من الغد
assert.equal(saved[0][2].due, '2027-01-04T17:00'); saved.length = 0; els['ck-d'].value = '2027-01-01'; await c.calTaskSave(); assert.equal(saved[0][2].due, '2027-01-01T23:59');
els['ck-d'].value = ''; await assert.rejects(c.calTaskSave(), /موعد التسليم مطلوب/); els['ck-d'].value = '2026-12-31'; await assert.rejects(c.calTaskSave(), /انتهى موعد/); els['ck-d'].value = '2027-01-01';
{ const ppl = c.calTaskPeople; c.calTaskPeople = () => [{ id: 'G2', name: 'م', src: 'tasks' }]; await assert.rejects(c.calTaskSave(), /مشرفي الفروع/); c.calTaskPeople = ppl; } assert.equal(saved.length, 1);
c.calTaskForm('2027-01-01'); assert(/min="2027-01-01" value="2027-01-01"/.test(html));
c._cal.tasks = ['perk', 'rshaf', ''].map(b => ({ date: '2027-01-04', brand: b })); c._cal.brand = 'perk';
assert.deepEqual(c.calTasksOn('2027-01-04').map(t => t.brand), ['perk', ''], 'العام يظهر مع أي براند'); c._cal.brand = ''; assert.equal(c.calTasksOn('2027-01-04').length, 3);
// نسخة 111: المهمة في التقويم بلون براندها، والضغط عليها يفتحها هي
const row = c.calTaskRow({ src: 'team', id: 'n1', title: 'x', date: '2027-01-03', brand: 'perk' }); assert(/data-id="n1"/.test(row) && /style="background:#/.test(row) && /بيرك/.test(row));
assert(!/style="background/.test(c.calTaskRow({ src: 'team', id: 'n1', title: 'x', date: '2027-01-03', brand: '' })));
const opened = []; c.window.ibOpenRef = (...a) => opened.push(a.join('/')); c.ibOpenRef = c.window.ibOpenRef; let has = true; c._ibHas = () => has; c.calTaskOpen('team', 'n1'); assert.deepEqual(opened, ['teamTasks/n1']);
let pg = 0; c.ttOpenPage = () => pg++; has = false; c.calTaskOpen('team', 'n1'); assert(pg === 1 && opened.length === 1, 'حساب بدون القسم: الصفحة كالسابق');
// نسخة 112: طلبان متزامنان لشريط التقويم في الرئيسية = شريط واحد، ويختفي عند عدم وجود جديد
const strip = []; const par = { insertBefore: el => { el.parentNode = par; strip.push(el); } }; els.mgrid = { parentNode: par }; let rem = { fresh: [{ id: 'e' }], coming: [] };
c.calReminders = async () => { await new Promise(r => setTimeout(r, 5)); return rem; };
c.document.createElement = () => ({ setAttribute() {}, remove() { strip.splice(strip.indexOf(this), 1); } }); const byId = c.document.getElementById; c.document.getElementById = id => id === 'cal-alert' ? strip[0] || null : byId(id);
c.curRole = 'super'; await Promise.all([c.calHomeAlert(), c.calHomeAlert()]); assert.equal(strip.length, 1, 'بدون تكرار'); await c.calHomeAlert(); assert.equal(strip.length, 1);
const par2 = { insertBefore: el => { el.parentNode = par2; strip.push(el); } }; els['sup-body'] = { parentNode: par2 }; const late = c.calHomeAlert(); c.curRole = 'supervisor'; rem = { fresh: [{ id: 'x' }, { id: 'y' }], coming: [] }; await Promise.all([late, c.calHomeAlert()]);
assert(strip.length === 1 && strip[0].parentNode === par2, 'تبديل الحساب: شريط الحساب الحالي فقط'); c.curRole = 'super'; await c.calHomeAlert(); assert(strip.length === 1 && strip[0].parentNode === par);
rem = { fresh: [], coming: [] }; await Promise.all([c.calHomeAlert(), c.calHomeAlert()]); assert.equal(strip.length, 0); c.document.getElementById = byId;
c.curRole = 'super'; c.curUser = null; c.supEmps = () => []; assert.deepEqual(c.calTaskPeople().map(p => p.id), ['H'], 'المدير العام: مدراء الأقسام كالعادة');
console.log('teampeer: كل الاختبارات ناجحة');
