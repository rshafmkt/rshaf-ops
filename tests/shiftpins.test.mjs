// توليد كلمات جديدة لكل الشفتات القديمة مرة واحدة (js/shiftpins.js):
// كل شفت قديم ياخذ كلمة 10 أرقام تمر من فحص الكلمات، والجديد ما يتغيّر، وما ينحذف شفت ولا فرع، والفشل في شفت ما يوقف الباقي.  node tests/shiftpins.test.mjs
import fs from 'fs'; import assert from 'assert'; import vm from 'vm';
const src = f => fs.readFileSync(f, 'utf8'), ops = src('js/ops.js'), pc = src('js/passcode.js');
const fn = (s, name) => { const i = s.search(new RegExp('(async )?function ' + name + '\\(')); assert.ok(i >= 0, name); const j = s.indexOf('\n}\n', i); return s.slice(i, j + 2); };
function mk(failOn) {
  const ups = [], killed = [], dels = [], shown = [], made = new Set();
  const k = vm.createContext({ console, JSON, Object, Uint8Array, crypto: globalThis.crypto, window: {}, curRole: 'super', L: a => a,
    _appCfg: { shifts: [{ id: 'am', name: 'صباحي' }, { id: 'pm', name: 'مسائي' }],
      shiftAuth: { B1: { am: 'O1', pm: 'N1' }, B2: { am: 'O2' } }, shiftPin10: { N1: true }, opsPaused: { B2: { am: true } }, branchAuth: { B3: 'LEG' } },
    opsAllBranches: () => [{ id: 'B1', name: 'فرع 1' }, { id: 'B2', name: 'فرع 2' }, { id: 'B3', name: 'فرع 3' }],
    pcAccount: async pin => { if (failOn && failOn(pin)) throw new Error('تعذّر'); const u = 'U' + pin; if (made.has(u)) throw new Error('dup'); made.add(u); return u; },
    fbUp: async (c, id, d) => { ups.push([c, id, JSON.parse(JSON.stringify(d))]); }, fbDel: async (c, id) => { dels.push([c, id]); },
    pcUsed: () => {}, pcKill: async l => { killed.push(...l); }, showM: h => { shown.push(h); }, closeM: () => {}, esc: x => String(x),
    UI: { btn: o => '<button onclick="' + o.onclick + '">' + o.label + '</button>', note: h => '<note>' + h + '</note>' }, document: { getElementById: () => null } });
  vm.runInContext('var OPS_SHIFTS_DEF=[];' + /function opsShifts\(\)[^\n]+/.exec(ops)[0] + '\n' + fn(ops, 'opsSetBranchPin') + /var PC_LEN=[^\n]+/.exec(pc)[0] + '\n' + fn(pc, 'pcCheck') + fn(pc, 'tmPin') + src('js/shiftpins.js').replace(/^var _sp=/m, 'var _sp='), k);
  return { k, ups, killed, dels, shown };
}
// القائمة: الشفتات اللي كلمتها مو في shiftPin10 بس
{ const { k } = mk(); assert.deepEqual(k.spOld().map(x => x.id + '/' + x.shift), ['B1/am', 'B2/am']); assert.ok(/\(2\)/.test(k.spBtn())); k.curRole = 'supervisor'; assert.equal(k.spBtn(), '', 'للرئيس التنفيذي بس'); }
// التوليد
{ const t = mk(), { k } = t; await k.spRun();
  const cfg = k._appCfg, newB1 = cfg.shiftAuth.B1.am, newB2 = cfg.shiftAuth.B2.am;
  assert.ok(newB1 !== 'O1' && newB2 !== 'O2', 'حسابات جديدة'); assert.equal(cfg.shiftAuth.B1.pm, 'N1', 'الشفت الجديد ما تغيّر');
  assert.deepEqual(Object.keys(cfg.shiftPin10).sort(), ['N1', newB1, newB2].sort()); assert.deepEqual(t.killed.sort(), ['O1', 'O2'], 'القديم بس يتوقف');
  assert.deepEqual(t.dels, [], 'ما ينحذف شي غير صلاحية الكلمة القديمة'); assert.equal(cfg.branchAuth.B3, 'LEG', 'الدخول العام القديم ما يتغيّر هنا');
  const roles = t.ups.filter(u => u[0] === 'roles'); assert.equal(roles.length, 2);
  assert.equal(roles.find(r => r[1] === newB2)[2].paused, 'yes', 'الشفت الموقوف يبقى موقوف'); assert.equal(roles.find(r => r[1] === newB1)[2].shiftName, 'صباحي');
  const pins = [newB1, newB2].map(u => u.slice(1)); for (const p of pins) assert.equal(k.pcCheck(p), '', 'الكلمة تمر من فحص الكلمات: ' + p);
  const last = t.shown[t.shown.length - 1]; for (const p of pins) assert.ok(last.includes(p), 'الكلمة تظهر مرة وحدة'); assert.ok(/لا تظهر مرة أخرى/.test(last));
  assert.ok(k._sp.txt.includes('فرع 1 · صباحي: ' + pins[0])); k.spClose(); assert.equal(k._sp.txt, '', 'تنمسح من الذاكرة بعد الإغلاق');
  assert.equal(k.spOld().length, 0); }
// شفت يفشل: الباقي يكمل، والفاشل يبقى بكلمته القديمة ويطلع اسمه
{ let n = 0; const t = mk(() => ++n === 1), { k } = t; await k.spRun();
  assert.equal(k._appCfg.shiftAuth.B1.am, 'O1'); assert.notEqual(k._appCfg.shiftAuth.B2.am, 'O2'); assert.deepEqual(t.killed, ['O2']);
  assert.ok(/لم تتغيّر كلمة 1 شفت/.test(t.shown[t.shown.length - 1]) && t.shown[t.shown.length - 1].includes('فرع 1 · صباحي')); }
console.log('توليد الكلمات للشفتات القديمة: كل الفحوصات نجحت');
