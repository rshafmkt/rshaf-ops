// تصليح أعطال 24 ديسمبر: وقت البلاغات بالرياض، وتنبيهات بلاغات الفروع والإجازات وإقفال الدخل في الجرس.  node tests/faults.test.mjs (من جذر المستودع)
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const D = { faultReports: [{ id: 'f1', branchId: 'b1', branchName: 'فرع ١', title: 'عطل', status: 'new', date: '2026-12-01', at: '2026-12-01T16:30:00.000Z' }, { id: 'f2', branchId: 'b2', title: 'ثاني', status: 'new', date: '2026-12-27', at: '' }],
  waste: [{ id: 'w1', branchId: 'b1', status: 'pending', at: '' }], attLeaves: [{ id: 'l1', supervisorId: 'e1', status: 'pending', name: 'س', days: 2, from: '2027-01-01', at: '' }],
  incomeShifts: [{ id: 'i1', status: 'new', date: '2026-12-27', at: '2026-12-27T10:00:00Z' }, { id: 'i2', status: 'approved', date: '2026-12-27', at: '' }, { id: 'i3', status: 'needs_fix', date: '2026-12-27', at: '' }] };
const c = vm.createContext({ console, window: {}, rsD: x => String(x), document: { addEventListener() {}, hidden: false }, setInterval() {}, curRole: 'supervisor', curUser: { id: 'e1', modules: [] }, BX: { tab: '', from: '' }, went: [], attLvLoad: async () => 'gm', attAll: () => false,
  _isAdmUser: () => false, supType: () => 'branch', _reqBranchInfo: id => ({ id, owner: id === 'b1' ? 'e1' : 'e2' }), opsNow: () => ({ date: '2026-12-27' }),
  opsAddDays: (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), supModById: id => c.went.push(id), modClick: id => c.went.push(id),
  opsQuery: async (col, f) => (D[col] || []).filter(x => f.every(([k, op, v]) => op === 'EQUAL' ? x[k] === v : x[k] >= v)) });
const src = f => fs.readFileSync(f, 'utf8');
{ const u = fs.readFileSync('js/ui.js', 'utf8'); vm.runInContext(u.slice(u.indexOf('var AR_N')), c); } // arC من js/ui.js
vm.runInContext(/function attRiyadhHM[^\n]+/.exec(src('js/att.js'))[0] + '\n' + 'var emps=[{id:"e1",authUid:"a"},{id:"e2",authUid:"b"}];function _isOpsMgr(e){return e.opsMgr===true;}\n' + src('js/org.js') + '\n' + src('js/notify.js') + '\n' + src('js/inbox.js'), c);
assert.equal(c.attRiyadhHM('2026-12-27T16:30:00.000Z'), '19:30'); assert.equal(c.attRiyadhHM('2026-12-27T21:05:00.000Z'), '00:05'); assert.equal(c.attRiyadhHM(''), '');
let r = await c.IB_SRC.brx('e1'); assert.deepEqual([...r.map(x => x.k)], ['flt:f1', 'wst:w1'], 'المشرف يشوف فروعه بس');
r[0].open(); assert.equal(c.BX.tab, 'fault'); assert.equal(c.BX.from, '2026-12-01', 'البلاغ القديم يطلع في القائمة'); assert.deepEqual([...c.went], ['branch_ops']);
assert.equal((await c.IB_SRC.lv('e1')).length, 1); assert.equal((await c.IB_SRC.lv('e2')).length, 0);
assert.equal((await c.IB_SRC.inc()).length, 0, 'بدون صلاحية الدخل ما يطلع');
c.curRole = 'super'; for (const x of [...D.faultReports, ...D.waste]) x.at0 = x.at, x.at = new Date().toISOString(); assert.equal((await c.IB_SRC.brx('admin')).length, 0, 'لكل فرع مشرف: ما توصل المدير العام'); c.emps.pop(); assert.equal((await c.IB_SRC.brx('admin')).length, 1, 'فرع بدون مشرف: توصله'); r = await c.IB_SRC.inc(); assert.equal(r.length, 1); assert(/: 1$/.test(r[0].text), 'عدد الإقفالات في آخر النص');
c.curRole = 'supervisor'; c._isAdmUser = () => true; assert.equal((await c.IB_SRC.brx('e4')).length, 0, 'القسم الإداري ما يشوف بلاغات الفروع');
console.log('faults OK');
