// نقاط زيارات المدير: السطور، التكرار، الشفت، وإن الخصم ما يلمس أي زيارة قبل وقت التشغيل ولا ينفتح والخيار موقف
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const load = from => { const c = vm.createContext({ console, window: { RS_TRIAL: true, RS_AV_FROM: from }, Date }); vm.runInContext(fs.readFileSync('js/avpoints.js', 'utf8'), c); return c; };
const ago = d => new Date(Date.now() - d * 864e5).toISOString(), c = load(ago(8));
assert.deepEqual([...c._avNoteLines('- أول\n\n2) ثاني\n10 كراسي')], ['أول', 'ثاني', '10 كراسي']);
const v = (id, d, note, o) => ({ id, branchId: 'b', date: ago(d).slice(0, 10), createdAt: ago(d), note, ...o });
const old = v('o', 9, 'نظافة'), late = v('l', 6, 'نظافه\nترتيب'), fresh = v('f', 2, 'نظافة', { fixes: { n0: { status: 'not_done' } } });
const need = x => c._avPoints(x).map(f => c._avNeedsTask(x, f));
assert.deepEqual(need(old), ['']); assert.deepEqual(need(late), ['late', 'late']); assert.deepEqual(need(fresh), ['not_done']);
assert.deepEqual(need({ ...late, tasked: { n0: 'x' }, fixes: { n1: { status: 'done' } } }), ['', '']);
const R = c._avReps([fresh, late, old]); assert.equal(R.f['نظافه'], 3); assert.equal(R.l['نظافه'], 2); assert.equal(R.l['ترتيب'], 1);
assert.equal(c._avShiftOf('01:59'), 'evening'); assert.equal(c._avShiftOf('02:00'), 'morning'); assert.equal(c._avShiftOf('14:00'), 'evening');
const off = load(''); assert.deepEqual(off._avPoints(late).map(f => off._avNeedsTask(late, f)), ['', '']); assert.equal(off._avPending(late), 0); assert.equal(await off._avSweep([late]), 0);
// في النظام الفعلي (بدون RS_TRIAL): التاريخ ما يكون أقدم من نزول التحديث 28 ديسمبر 2026
const live = vm.createContext({ console, window: {}, Date }); vm.runInContext(fs.readFileSync('js/avpoints.js', 'utf8'), live);
assert.ok(live.AV_FIX_FROM === '' || live.AV_FIX_FROM >= '2026-12-28');
console.log('نقاط الزيارات: كل الفحوصات نجحت');

// زيارة جديدة: كل نقطة مهمة فوراً؛ المحوّلة لا تُعد «بانتظار الرد»
{
  const n = load('2026-12-28T11:00:00.000Z');
  const v = { id: 'z', createdAt: n.AV_NOW_FROM, note: 'أ\nب', fixes: { n1: { status: 'done' } } };
  assert.deepEqual(n._avPoints(v).map(f => n._avNeedsTask(v, f)), ['new', '']);
  assert.equal(n._avPending(v), 0); // لا رد على البطاقة: النقطة مهمة
  console.log('avpoints immediate ✓');
}
{
  const n = load('2026-12-28T11:00:00.000Z'); n.curRole = 'supervisor';
  const t = new Date(Math.max(Date.now(), Date.parse(n.AV_NOW_FROM))).toISOString(); n.Date = class extends Date { static now() { return Date.parse(t) + 60000; } };
  assert.equal(n._avNeedsTask({ id: 'q', createdAt: t, note: 'أ' }, { k: 'n0' }), '', 'المشرف ينتظر');
  assert.equal(n._avInTasks({ tasked: { n0: 'x' } }, [{ k: 'n0', fx: null }]), true);
}
