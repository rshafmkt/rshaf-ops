// الخروج النهائي: الفصل، الأيام السابقة، القفل، والنقل بصلاحية «نقل»
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const mk = trial => { const c = vm.createContext({ console, window: { RS_TRIAL: trial }, bizDate: () => '2026-12-28', fbInvalidate() {}, curUser: { id: 'o', viewMods: [] }, _isOpsMgr: () => true, curRole: 'supervisor', acGrant: (m, l) => trial && m === 'employees' && l === 'm', esc: String, rsD: String, ic: () => '',
  bzGone: (s, d) => !!(s && s.finalExitDate && s.finalExitDate <= (d || '2026-12-28')), subs: [] }); vm.runInContext(fs.readFileSync('js/finalexit.js', 'utf8'), c); return c; };
const c = mk(true), L = [{ id: 'a' }, { id: 'b', finalExitDate: '2026-12-28' }, { id: 'c', finalExitDate: '2026-12-29' }, { id: 'd', finalExitDate: '2026-11-10' }], ids = l => [...l].map(x => x.id).join();
c.subs = c.fxSplit(L); assert.equal(ids(c.subs), 'a,c'); assert.equal(ids(c._subsOut), 'b,d');
assert.equal(ids(c.fxSubs()), 'a,c'); assert.equal(ids(c.fxSubs('2026-12-01')), 'a,c,b'); assert.equal(ids(c.fxSubs('2026-10-31')), 'a,c,b,d'); assert.equal(ids(c.fxSubs('2026-12-31')), 'a'); // اللي يخرج داخل الشهر ما ينطلب تقييمه
c.subs[0].finalExitDate = '2026-12-01'; c.fxResplit(); assert.equal(ids(c.subs), 'c'); assert.equal(c._subsOut.length, 3);
c._subsOut.find(x => x.id === 'd').finalExitDate = ''; c.fxResplit(); assert.equal(ids(c.subs), 'c,d'); assert.equal(c.fxFind('b').id, 'b');
assert.ok(c.fxTag({ finalExitDate: '2027-01-01' })); assert.equal(c.fxTag({ finalExitDate: '2026-12-01' }), ''); assert.equal(c.fxTag({}), '');
assert.equal(c.omCanMove(), true); assert.equal(mk(false).omCanMove(), false); // النقل بصلاحية «نقل» بس
console.log('الخروج النهائي: كل الفحوصات نجحت');
