// اختبار تعديل الفرع: تغيير هدف الزيارات ما يمسح باقي إعدادات الفرع ولا يلمس الفروع الثانية
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const form = { 'eb-m': '1', 'eb-e': '2', 'eb-mt': '0', 'eb-name': 'فرع تجربة', 'eb-region': '', 'eb-start': '2027-01-01' };
const els = Object.fromEntries(Object.entries(form).map(([k, value]) => [k, { value }])); els.fok = {};
let saved = null, server = null;
const c = vm.createContext({ console, window: {}, document: { addEventListener() {}, getElementById: id => els[id] || null }, alert: m => { throw new Error(m); },
  // fbEdit يعطي آخر نسخة محفوظة، وممكن غيّرها واحد ثاني
  fbEdit: async (col, id, fn) => { const d = fn(JSON.parse(JSON.stringify(server))); saved = { col, id, d }; return d; } });
vm.runInContext(fs.readFileSync('js/visits.js', 'utf8'), c);
c.closeM = () => {}; c.openVisitSettings = () => {};
const other = { name: 'فرع ثاني', branchId: 'b2', targetMorning: 1 };
const keep = { branchId: 'b1', oversightSupId: 'e9', ovTargetMorning: 2, reqMorning: 4, reqEvening: 3, hiddenFromLic: true, isLabBranch: false, qTargetMorning: 1 };
c.emps = [{ id: 'e1', branches: [other, { name: 'قديم', targetMorning: 0, targetEvening: 0, startDate: '2026-12-23', ...keep }] }];
server = JSON.parse(JSON.stringify(c.emps[0])); server.branches[0].targetMorning = 7; // واحد ثاني غيّر الفرع الثاني في نفس الوقت
other.targetMorning = 1;
await c.saveBranchEdit2('e1', 1);
const plain = JSON.parse(JSON.stringify(saved));
assert.equal(plain.col, 'employees'); assert.equal(plain.id, 'e1'); assert.deepEqual(plain.d.branches[0], { ...other, targetMorning: 7 });
assert.deepEqual(plain.d.branches[1], { ...keep, name: 'فرع تجربة', region: '', targetMorning: 1, targetEvening: 2, weeklyTarget: 3, monthlyTarget: 0, startDate: '2027-01-01' });
console.log('visits: كل الاختبارات ناجحة');
