// تعارض الإجازات ومسارها: node tests/leaveclash.test.mjs — مدير القسم ثم الموارد البشرية، والمتعارضة عند الرئيس التنفيذي. بدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const E = [{ id: 'S1', supType: 'branch', userType: 'branch', name: 'مشرف' }, { id: 'S2', supType: 'branch', userType: 'branch', name: 'مشرف 2' }, { id: 'HR', supType: 'admin', userType: 'hr', modules: ['att_all'] },
  { id: 'M1', supType: 'admin', userType: 'mkt', name: 'م1', leaves: [{ start: '2027-02-01', end: '2027-02-10' }] }, { id: 'M2', supType: 'admin', userType: 'mkt', name: 'م2' }, { id: 'A1', supType: 'admin', userType: 'acc', name: 'ح' }];
const B = [{ id: 'a', name: 'أ', supervisorId: 'S1', leaves: [{ start: '2027-02-08', end: '2027-03-01' }] }, { id: 'b', name: 'ب', supervisorId: 'S1' }, { id: 'c', name: 'ج', supervisorId: 'S2' }];
let asked = [], alerts = [], said = true;
const c = vm.createContext({ console, setTimeout, window: {}, document: { getElementById: () => null, addEventListener() {} }, navigator: {}, emps: E, subs: B, ORG: { team: [] }, curRole: 'super', curUser: null, esc: x => String(x), rsD: x => String(x), arC: n => n + ' يوم', UI: { chip: x => x }, L: a => a,
  confirm: q => { asked.push(q); return said; }, alert: q => alerts.push(q), acRo: () => false, _ciDeptOf: e => e.userType, orgUnder: () => false, orgUnderSub: s => c.curUser && s.supervisorId === c.curUser.id, fxSubs: () => B });
const pick = (f, n) => { const s = src(f), a = s.indexOf('function ' + n + '('), l = s.indexOf('\n', a), one = s.slice(a, l); return /\}\s*$/.test(one) && one.split('{').length === one.split('}').length ? one : s.slice(a, s.indexOf('\n}', a) + 2); };
vm.runInContext(pick('js/employees.js', 'subLeaves') + '\n' + pick('js/leaves.js', '_lvConflicts') + '\n' + src('js/att.js'), c);
const R = (id, subId, from, to, o = {}) => ({ id, subId, from, to, at: '2027-01-02T08:00:00', status: 'pending', days: 3, name: id, ...o }), ids = L => [...L].map(x => x.id).join();
const as = u => { c.curRole = u ? 'supervisor' : 'super'; c.curUser = u ? E.find(e => e.id === u) : null; }, can = x => c.attCanLeave(x);
const free = R('r1', 'b', '2027-04-01', '2027-04-03'), hit = R('r2', 'b', '2027-02-20', '2027-02-25');
// المسار الأصلي ما تغيّر
c._att.lvMode = 'gm'; c._att.lvAll = []; as('S1'); assert.equal(can(free), 'final'); assert.equal(can(hit), 'final'); as('HR'); assert.equal(can(free), '');
// مسار الموارد البشرية
c._att.lvMode = 'hr'; as('S1'); assert.equal(can(free), 'head', 'مديره أول'); assert.equal(can(hit), '', 'المتعارضة مو عند مديره'); assert.match(c.attLvAt(hit), /لدى الرئيس التنفيذي/);
as('HR'); assert.equal(can({ ...free, status: 'hr' }), 'final', 'والموارد البشرية نهائي'); assert.equal(can({ ...hit, status: 'hr' }), '', 'ولا عند الموارد البشرية'); as(''); assert.equal(can(hit), 'final');
// الحدود: يوم واحد مشترك يعتبر تعارض، واليوم اللي بعده لا
assert.equal(ids(c.attClash(R('x', 'b', '2027-03-01', '2027-03-05'))), 'a'); assert.equal(ids(c.attClash(R('x', 'b', '2027-03-02', '2027-03-05'))), '');
// طلب لسه ما انقرر فيه: اللي ارتفع أول ما يتأثر، والثاني هو المتعارض. والمرفوض ما ينحسب
const p1 = R('p1', 'b', '2027-05-01', '2027-05-05'), p2 = R('p2', 'c', '2027-05-04', '2027-05-09', { at: '2027-01-03T08:00:00' }); c._att.lvAll = [p1, p2, R('p3', 'a', '2027-05-01', '2027-05-09', { status: 'rejected', at: '2027-01-01T00:00:00' })];
assert.equal(ids(c.attClash(p1)), ''); assert.equal(ids(c.attClash(p2)), 'b'); assert(c.attClash(p2)[0].wait);
// الإداري مع قسمه بس، وموظف الفرع ما يتعارض مع إداري. ونفس الشخص مرتين تعارض
c._att.lvAll = []; assert.equal(ids(c.attClash(R('m', 'emp_M2', '2027-02-05', '2027-02-06'))), 'emp_M1'); assert.equal(ids(c.attClash(R('m', 'emp_A1', '2027-02-05', '2027-02-06'))), ''); assert.equal(ids(c.attClash(R('m', 'b', '2027-02-05', '2027-02-06'))), '');
assert.equal(ids(c.attClash(R('m', 'a', '2027-02-10', '2027-02-11'))), 'a'); assert.equal(ids(c.attClash({ subId: 'a' })), '', 'بدون تاريخ');
// الأسماء للرئيس التنفيذي والموارد البشرية بس
assert.match(c.attClashHtml(hit), /أ \(/); as('S1'); assert(/إجازة مرفوعة قبلها/.test(c.attClashHtml(hit)) && !/أ \(/.test(c.attClashHtml(hit))); assert.equal(c.attClashHtml(free), '');
// قرار الرئيس التنفيذي: يشوف التعارض ويقرر، والمدير في المسار الأصلي يبقى ممنوع
let done = [], more = []; c.attLoadLeaves = async () => { c._att.lvAll = [...c._att.leaves]; }; c.attLvLoad = async () => c._att.lvMode; c._isAdmUser = () => c.curRole === 'supervisor' && c.curUser.supType === 'admin'; c.fbGet = async k => k === 'employees' ? E : B.map(x => x.id === 'c' && more.length ? { ...x, leaves: more } : x); c.attDecideGo = async (x, s, k) => { done.push([x.id, s, k]); }; c.attRender = () => {}; c._att.leaves = [hit]; as('');
await c.attDecide('r2', 'approved'); assert(/تتعارض هذه الإجازة مع/.test(asked[0])); assert.deepEqual(done, [['r2', 'approved', 'final']]);
// الموارد البشرية وشاشتها قديمة: جهاز ثاني اعتمد إجازة تتعارض بعد ما فتحتها، فما تنعتمد
const h1 = R('h1', 'b', '2027-06-01', '2027-06-05', { status: 'hr' }); c._att.leaves = [h1]; c._att.lvAll = [h1]; as('HR'); assert.equal(can(h1), 'final'); more = [{ start: '2027-06-04', end: '2027-06-08' }];
done = []; await c.attDecide('h1', 'approved'); assert.equal(done.length, 0); assert.match(alerts.pop(), /لدى الرئيس التنفيذي/); more = []; c.subs = B; c._att.lvAll = [h1]; await c.attDecide('h1', 'approved'); assert.equal(done.length, 1);
// قرر فيه غيره: الرسالة تقول مين، وفشل القراءة يوقف القرار
c._att.leaves = [h1]; c._att.lvAll = [h1]; const ll = c.attLoadLeaves; c.attLoadLeaves = async () => { c._att.leaves = [{ ...h1, status: 'rejected' }]; }; await c.attDecide('h1', 'approved'); assert.match(alerts.pop(), /تم رفضها من مسؤول آخر/);
c._att.leaves = [h1]; c.attLoadLeaves = async () => { c._att.lvErr = new Error('net'); }; done = []; await c.attDecide('h1', 'approved'); assert.equal(done.length, 0); assert.match(alerts.pop(), /تعذّر التحقق/); c._att.lvErr = null; c.attLoadLeaves = ll;
// إجازة أخذها وسجّلها مديره بعدين: ما فيها قرار تعارض
assert.equal(c.attClash(R('z', 'b', '2027-02-10', '2027-02-11', { addBy: 'S1', at: '2027-02-20T08:00:00' })).length, 0); assert.equal(c.attClash(R('z', 'b', '2027-02-10', '2027-02-11', { addBy: 'S1' })).length, 1);
// المسار الأصلي: الرئيس التنفيذي ممنوع من التداخل مثل أول
c._att.lvMode = 'gm'; c._att.leaves = [hit]; as(''); done = []; alerts = []; await c.attDecide('r2', 'approved'); assert.equal(done.length, 0); assert(/تعذّرت الموافقة/.test(alerts[0])); alerts = [];
as('S1'); done = []; await c.attDecide('r2', 'approved'); assert.equal(done.length, 0); assert(/تعذّرت الموافقة/.test(alerts[0]));
console.log('leaveclash OK');
