// رصيد الإجازات: الأشهر المكتملة، المتاح، نوع الإجازة، التداخل، اللي قبل البداية، والتعديلات. وشغّال في النظام الفعلي من نسخة 79
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const add = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const c = vm.createContext({ console, window: { RS_TRIAL: true }, opsAddDays: add, opsNow: () => ({ date: '2026-12-28' }), _appCfg: {}, L: a => a, esc: String });
vm.runInContext(fs.readFileSync('js/leavebal.js', 'utf8'), c);
for (const [s, t, m] of [['2026-10-28', '2026-12-28', 2], ['2026-10-29', '2026-12-28', 1], ['2026-12-28', '2026-12-28', 0], ['2027-01-01', '2026-12-28', 0], ['2026-01-31', '2026-02-28', 1], ['2026-01-31', '2026-02-27', 0], ['2026-01-31', '2026-03-30', 1], ['2025-12-28', '2026-12-28', 12], ['2024-02-29', '2025-02-28', 12]]) assert.equal(c.lbMonths(s, t), m, s + ' ' + t);
const T = '2026-12-28', K = (lv, lv2, rq) => c.lbCalc({ start: '2026-10-28', annual: 21, ...lv }, lv2 || [], rq || [], T);
assert.deepEqual([K().earned, K().ok], [3.5, 3]); // موظف له شهرين: 3 أيام مو 20
assert.equal(K({ start: '2025-12-28' }).ok, 21); assert.equal(c.lbCalc({}, [], [], T), null); assert.equal(c.lbCalc(null, [], [], T), null);
assert.equal(K({ annual: 0 }).ok, 0); assert.equal(K({ annual: null }).annual, 21); assert.equal(K({ annual: 30 }).ok, 5);
assert.equal(K({}, [{ start: '2026-12-01', end: '2026-12-02' }]).left, 1.5);
assert.equal(K({}, [{ start: '2026-12-01', end: '2026-12-02', type: 'sick' }]).left, 3.5);
assert.equal(K({}, [{ start: '2026-12-01', end: '2026-12-02' }], [{ id: 'r', type: 'sick', status: 'approved', from: '2026-12-01', to: '2026-12-02' }]).left, 3.5);
assert.equal(K({}, [{ start: '2026-12-01', end: '2026-12-02' }], [{ id: 'r', type: 'sick', status: 'rejected', from: '2026-12-01', to: '2026-12-02' }]).left, 1.5);
assert.equal(K({}, [{ start: '2026-12-01', end: '2026-12-02' }, { start: '2026-12-02', end: '2026-12-03' }]).used, 3); // المتداخل مرة وحدة
assert.equal(K({}, [{ start: '2026-09-01', end: '2026-09-05' }]).used, 0); // قبل المباشرة
assert.equal(K({ used0: 1, asOf: '2026-12-02' }, [{ start: '2026-12-01', end: '2026-12-03' }]).used, 2); // اللي داخل «من قبل» ما يتكرر
// 30 يوم بعد خمس سنوات مكتملة، واللي قبلها على 21. والصفر واللي فوق 30 ما يتغيرون
assert.deepEqual([K({ start: '2021-12-28' }).left, K({ start: '2021-12-28' }).annual], [105, 30]); assert.equal(K({ start: '2020-12-28' }).left, 135); assert.equal(K({ start: '2022-01-28' }).annual, 21); assert.equal(K({ start: '2019-12-28', annual: 0 }).left, 0); assert.equal(K({ start: '2019-12-28', annual: 36 }).left, 252);
const n = K({}, [{ start: '2026-12-27', end: '2026-12-30' }]); assert.deepEqual([n.used, n.next, n.left, n.ok], [4, 2, -0.5, 0]);
assert.equal(K({ adj: [{ d: 5 }, { d: -1.5 }] }).left, 7);
for (const a of [['', '', '', ''], ['2027-01-01', '', '', ''], ['2026-01-01', '91', '', ''], ['2026-01-01', '21', '-1', T], ['2026-01-01', '21', '3', '2025-01-01'], ['2026-01-01', '21', 'x', T]]) assert.ok(c.lbParse(...a).err, a.join());
assert.deepEqual({ ...c.lbParse('2026-01-01', '', '', T).v }, { start: '2026-01-01', annual: 21, used0: 0, asOf: '' });
c.curRole = 'supervisor'; c.attDoc = () => assert.fail('كتب'); c.attIsSelf = () => true; await c.lbSave({ id: 's' }, 'x', x => x); // ما يحفظ لنفسه، ولا للي مو تحته
c.attIsSelf = () => false; c.orgUnder = c.orgUnderSub = () => false; await c.lbSave({ id: 's' }, 'x', x => x); await c.lbSave({ id: 's', emp: {} }, 'x', x => x);
const live = vm.createContext({ console, window: {} }); vm.runInContext(fs.readFileSync('js/leavebal.js', 'utf8'), live); assert.equal(live.LB_ON, true);
console.log('رصيد الإجازات: كل الفحوصات نجحت');
