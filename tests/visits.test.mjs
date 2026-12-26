// اختبار تعديل الفرع: تغيير هدف الزيارات ما يمسح باقي إعدادات الفرع ولا يلمس الفروع الثانية
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const form = { 'eb-m': '1', 'eb-e': '2', 'eb-mt': '0', 'eb-name': 'فرع تجربة', 'eb-region': '', 'eb-start': '2027-01-01' };
const els = Object.fromEntries(Object.entries(form).map(([k, value]) => [k, { value }])); els.fok = {};
let saved = null;
const c = vm.createContext({ console, window: {}, document: { addEventListener() {}, getElementById: id => els[id] || null }, fbUp: async (col, id, d) => { saved = { col, id, d }; } });
vm.runInContext(fs.readFileSync('js/visits.js', 'utf8'), c);
c.closeM = () => {}; c.openVisitSettings = () => {};
const other = { name: 'فرع ثاني', branchId: 'b2', targetMorning: 1 };
const keep = { branchId: 'b1', oversightSupId: 'e9', ovTargetMorning: 2, reqMorning: 4, reqEvening: 3, hiddenFromLic: true, isLabBranch: false, qTargetMorning: 1 };
c.emps = [{ id: 'e1', branches: [other, { name: 'قديم', targetMorning: 0, targetEvening: 0, startDate: '2026-12-23', ...keep }] }];
await c.saveBranchEdit2('e1', 1);
const plain = JSON.parse(JSON.stringify(saved));
assert.equal(plain.col, 'employees'); assert.equal(plain.id, 'e1'); assert.deepEqual(plain.d.branches[0], other);
assert.deepEqual(plain.d.branches[1], { ...keep, name: 'فرع تجربة', region: '', targetMorning: 1, targetEvening: 2, weeklyTarget: 3, monthlyTarget: 0, startDate: '2027-01-01' });
console.log('visits: كل الاختبارات ناجحة');
