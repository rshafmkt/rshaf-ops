// اختبار تكرار التقويم الشهري: آخر يوم في الشهر، بداية ونهاية التكرار، والتعديل
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const c = vm.createContext({ console });
vm.runInContext(fs.readFileSync('js/cal.js', 'utf8'), c);
const at = (x, ym) => { const e = c.calRepIn(x, ym); return e && [e.from, e.to]; };
const wh = { id: 'w', day: 31, toDay: 0, since: '2026-12' };
assert.deepEqual(at(wh, '2026-12'), ['2026-12-31', '']);
assert.deepEqual(at(wh, '2027-02'), ['2027-02-28', '']); assert.deepEqual(at(wh, '2028-02'), ['2028-02-29', '']); assert.deepEqual(at(wh, '2027-04'), ['2027-04-30', '']);
assert.equal(at(wh, '2026-11'), null, 'ما تطلع قبل بدايتها');
assert.equal(at({ ...wh, until: '2027-01' }, '2027-02'), null, 'توقف بعد نهايتها'); assert(at({ ...wh, until: '2027-01' }, '2027-01'));
assert.deepEqual(at({ id: 'b', day: 1, toDay: 2, since: '2027-01' }, '2027-03'), ['2027-03-01', '2027-03-02']);
assert.deepEqual(at({ id: 'z', day: 30, toDay: 31, since: '2027-01' }, '2027-02'), ['2027-02-28', '']);
const edit = (o, from) => c.calRepOf({ id: 'w', from, to: '', title: 'x' }, o);
assert.equal(edit(wh, '2027-02-28').day, 31, 'تعديل العنوان في فبراير ما يغيّر يوم 31'); assert.equal(edit(wh, '2027-02-20').day, 20); assert.equal(edit(wh, '2027-02-28').since, '2026-12');
const m = c.calWithReps({ events: [{ id: 'one', from: '2026-12-05' }], notes: 'n' }, { events: [wh] }, '2026-12');
assert.equal(m.events.length, 2); assert.equal(m.notes, 'n'); assert.equal(c.calWithReps(null, null, '2026-12').events.length, 0);
console.log('cal: كل الاختبارات ناجحة');
