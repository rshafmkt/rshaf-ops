// منفّذ التجديد التلقائي (js/requests.js): node tests/renewexec.test.mjs — مدير التشغيل ينفّذ تجديدات فروعه، وغيره كما كان
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = fs.readFileSync(new URL('../js/requests.js', import.meta.url), 'utf8');
const made = [], ups = [];
const c = { console, L: a => a, document: { getElementById: () => null, addEventListener() {} }, window: {}, curRole: 'super', curUser: null, subs: [],
  emps: [{ id: 'ops', name: 'مدير تشغيل', opsMgr: true, supType: 'branch' }, { id: 'sup', name: 'مشرف', supType: 'branch' }, { id: 'ov', name: 'إشراف', supType: 'branch_oversight' }],
  supType: e => e.supType || 'branch', bizDate: () => '2027-01-02', certDaysLeft: d => d ? Math.round((Date.parse(d) - Date.parse('2027-01-02')) / 864e5) : null,
  fbUp: async (col, id, d) => ups.push([col, id, d]), fbAdd: async () => {} };
vm.createContext(c); vm.runInContext(src, c);
let branch = {};
c._reqBranchInfo = () => branch; c._reqWhoName = w => w; c._reqCertOf = () => ({ subId: 's', field: 'healthCertExpiry', label: 'x', subName: 'y' });
c._reqSetDoc = async (r) => made.push(r);
const cfg = c._reqDefaultCfg(); vm.runInContext('_reqCfg=' + JSON.stringify(cfg), c);
const route = (sup, br, level = 'L1') => { branch = br; const rt = c._reqBuildRoute(level, br ? 'b' : '', sup); return c._reqRenewSelf(sup, rt); };
assert.equal(route('ops', { oversight: 'ops', owner: 'ops' }), true, 'مدير التشغيل مشرف الفرع');
assert.equal(route('ops', null), false, 'شهادة بدون فرع وفيه مدير تشغيل آخر: تروح له');
const ov = c.emps.pop();
assert.equal(route('ops', null), true, 'شهادة صحية بدون فرع');
c.emps.push(ov);
assert.equal(route('sup', { oversight: 'ops', owner: 'sup' }), false, 'المشرف العادي لا ينفّذ ما يعتمده');
assert.equal(route('sup', null), false);
assert.equal(route('ops', { oversight: 'ov', owner: 'ops' }), false, 'للفرع مدير تشغيل آخر');
assert.equal(route('ops', { oversight: 'ops' }, 'L2'), false, 'مستوى منفّذه الرئيس التنفيذي يبقى كما هو');
assert.match(src, /else if\(_reqRenewSelf\(sup,rt\)\)ex=\{who:sup,name:supName\}/);

// رخصة «تم التنفيذ» بتاريخ جديد: تُغلق فوراً باسم النظام، ولا تنتظر تأكيد الرئيس التنفيذي
vm.runInContext("_reqList=[{id:'a',auto:true,status:'done',branchId:'b',licenseKey:'k',expiry:'2027-01-28',log:[]},{id:'m',auto:false,status:'done',branchId:'b',licenseKey:'k',log:[]}]", c);
await c._reqAutoCloseRenewed([{ branchId: 'b', k: '2027-06-19' }]);
assert.deepEqual(ups.map(u => [u[1], u[2].status, u[2].log.at(-1).by]), [['a', 'closed', 'system']]);
assert.match(src, /تاريخ الانتهاء الجديد مطلوب/);
assert.match(src, /certDaysLeft\(nd\.value\)>30/);
assert.match(src, /psHold\('requests',r\.id\)/);
const p = { console, _ps: null, setTimeout, clearTimeout, navigator: {}, window: {}, document: { addEventListener() {} } };
vm.createContext(p); vm.runInContext(fs.readFileSync(new URL('../js/push.js', import.meta.url), 'utf8'), p);
let sent = 0; p.sent = () => sent++; vm.runInContext("_ps.t.requestsa=setTimeout(sent,20);psHold('requests','a')", p);
await new Promise(r => setTimeout(r, 60)); assert.equal(sent, 0, 'التنبيه المؤجل يُلغى');
console.log('renewexec ✓');

// تقييم الفرع لا يفتح مهاماً تلقائياً؛ «ملاحظات المشرفين» وحدها تفتحها
const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
assert.doesNotMatch(rd('js/evals.js') + rd('js/taskflow.js') + rd('js/lists.js'), /corCreateFromEval|corrDays|'cor_'/);
assert.match(rd('js/avpoints.js'), /'avtask_'\+v\.id/);
console.log('no auto corrective ✓');
