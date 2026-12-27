// الهيكلة (js/org.js): مين تحت مين، وقراءة المكان من رابط قوقل ماب (js/att.js).  node tests/org.test.mjs (من جذر المستودع)
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(f, 'utf8');
const E = (id, x) => ({ id, name: id, supType: 'admin', userType: 'mkt', modules: [], ...x });
const emps = [E('H', { deptHead: true }), E('S', { managerId: '' }), E('K', { managerId: 'S' }), E('D', { managerId: 'H' }), E('G', { managerId: 'admin' }), E('A', { userType: 'acc' }), E('X', { userType: 'acc', managerId: 'H' }),
  { id: 'B', name: 'B', supType: 'branch' }, E('Z', { managerId: 'gone' })];
const c = vm.createContext({ console, emps, subs: [{ id: 's1', supervisorId: 'B' }], curRole: 'supervisor', curUser: emps[0], UI: { attr: x => x }, esc: x => x, userTypeName: e => e.userType || '', isAdminKind: e => e.supType === 'admin',
  _isAdmUser: () => true, document: { getElementById: () => null }, window: {} });
const att = src('js/att.js'), cut = (a, b) => att.slice(att.indexOf(a), att.indexOf(b));
vm.runInContext(src('js/org.js') + '\n' + /function _pfNum[^\n]+/.exec(src('js/profiles.js'))[0] + '\n' + /function attDist[^\n]+/.exec(att)[0] + '\n' + cut('var ATT_SHORT', 'function attLocField'), c);
const under = me => { c.curUser = emps.find(e => e.id === me); return emps.filter(e => c.orgUnder(e)).map(e => e.id).join(''); };
assert.equal(under('H'), 'SKDX', 'مدير القسم: قسمه، واللي تحت مشرف من قسمه، واللي هو مديرهم المباشر من قسم ثاني');
assert.equal(under('S'), 'K'); assert.equal(under('K'), ''); assert.equal(under('A'), '');
c.curRole = 'super'; assert.equal(under('H'), '', 'المدير العام له طريقه');
assert.deepEqual(emps.map(e => c.orgMgrId(e)), ['admin', 'H', 'S', 'H', 'admin', 'admin', 'H', 'admin', 'admin'], 'المدير المحذوف يرجّع صاحبه للمدير العام');
assert.deepEqual([...c.orgLoose().map(e => e.id)], ['G', 'A', 'B', 'Z']);
assert.deepEqual([...c.orgHeads().map(e => e.id)], ['H']);
assert(!/value="S"/.test(c.orgHeadOpts('')) && /value="S" selected/.test(c.orgHeadOpts('S')), 'المحفوظ من قبل يبقى ظاهر');
assert.deepEqual([...c.orgSups('A').map(e => e.id)], ['A', 'B']);
c.curRole = 'supervisor';
assert.deepEqual([...c.orgMods(emps[0])], ['team_tasks', 'tasks']); assert.deepEqual([...c.orgMods(emps[2])], ['team_tasks']); assert.deepEqual([...c.orgMods(emps[5])], []);
const ok = [['https://www.google.com/maps/place/x/@24.7,46.6,12z/data=!8m2!3d26.32601!4d43.97502', 'المكان مو وسط الخريطة'], ['https://maps.google.com/?q=26.32601,43.97502', 'واتساب'], ['https://www.google.com/maps/search/?api=1&query=26.32601%2C43.97502', ''], ['26.32601, 43.97502', ''], ['٢٦٫٣٢٦٠١، ٤٣٫٩٧٥٠٢', '']];
for (const [t, m] of ok) { const r = c.attLocRead(t); assert(Math.abs(r.lat - 26.32601) < 1e-6 && Math.abs(r.lng - 43.97502) < 1e-6, m + ' ' + JSON.stringify(r)); }
for (const t of ['https://maps.app.goo.gl/AbC', 'https://www.google.com/maps/@26.3,43.9,15z', 'https://www.google.com/maps/dir/26.1,43.9/26.3,43.9/', 'https://x.com/!3d26.3!4d43.9!3d24.7!4d46.6', '26, 43', 'بريدة', '']) assert(c.attLocRead(t).err, 'ما نخمّن: ' + t);
console.log('org OK');
