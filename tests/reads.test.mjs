// تقليل قراءات Firebase: الجهاز المتروك ما يحدّث، ومهام اليوم تنقرا مرة وبعدها الجديد بس
import fs from 'node:fs'; import vm from 'node:vm';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// الجهاز المتروك
let now = 1e12; const on = {};
const c1 = vm.createContext({ console, Date: class extends Date { static now() { return now; } }, document: { hidden: false, addEventListener: (e, f) => { (on[e] ||= []).push(f); } } });
vm.runInContext(src('js/idle.js'), c1);
let back = 0; c1.idleOnBack(() => back++);
ok(!c1.idleNow(), 'أول ما ينفتح مو متروك');
now += 6 * 60000; ok(c1.idleNow(), 'بعد 6 دقايق بدون لمس: متروك');
on.pointerdown[0](); ok(!c1.idleNow() && back === 1, 'أول لمسة ترجّعه وتنادي التحديث مرة');
on.pointerdown[0](); ok(back === 1, 'اللمسة اللي بعدها ما تنادي');

// مهام اليوم
const ops = src('js/ops.js'), part = ops.slice(ops.indexOf('var OPS_DAY_FULL'), ops.indexOf('async function opsBellRefresh'));
const store = {}, calls = [];
const mk = () => { const c = vm.createContext({ console, FB: 'F', _auth: { uid: 'u1' }, Date: class extends Date { static now() { return now; } constructor(...a) { super(...(a.length ? a : [now])); } },
  _idbGet: async k => store[k] ? structuredClone(store[k]) : null, _idbSet: async (k, v) => { store[k] = structuredClone(v); },
  opsQuery: async (col, f) => { calls.push(f[0][0]); return f[0][0] === 'date' ? [{ id: 'a', date: 'D1' }, { id: 'b', date: 'D1' }] : [{ id: 'c', date: 'D1' }]; } });
  vm.runInContext(part, c); return c; };
let c = mk();
const [r1, r2] = await Promise.all([c.opsDayRuns('D1'), c.opsDayRuns('D1')]);
ok(calls.join() === 'date' && r1 === r2, 'طلبين مع بعض: قراءة وحدة');
c = mk(); calls.length = 0; now += 20 * 60000;
const r3 = await c.opsDayRuns('D1');
ok(calls.join() === 'doneAt' && Object.keys(r3).sort().join() === 'a,b,c', 'إعادة فتح التطبيق: الجديد بس، ومعه المحفوظ');
calls.length = 0; now += 4 * 36e5; await c.opsDayRuns('D1');
ok(calls.join() === 'date', 'بعد 3 ساعات: قراءة كاملة');
calls.length = 0; await c.opsDayRuns('D2'); ok(calls.join() === 'date', 'يوم جديد: قراءة كاملة');
calls.length = 0; c._auth = { uid: 'u2' }; await c.opsDayRuns('D2'); ok(calls.join() === 'date', 'حساب ثاني: ما يشوف نسخة غيره');
ok(Object.keys(store).every(k => k.startsWith('lt1|') && !k.includes('|pub|')), 'النسخة تنمسح مع الخروج');

// الباقي
ok(src('js/chat.js').includes('setInterval(chPoll,20000)'), 'المحادثة المفتوحة كل 20 ثانية');
ok(/idleNow\(\)\)\)return;/.test(src('js/chat.js')), 'المحادثة تقف والجهاز متروك');
ok(src('js/homekpi.js').includes('await opsDayRuns(now.date)'), 'مربع الرئيسية والجرس يشتركون في نفس القراءة');
ok(/if \(hr >= 1 && hr < 7\) return 0;/.test(src('RshafOpsSync.gs')), 'السكربت: التصعيد ما يقرا من 1 لين 7 الصبح');
ok(/var PG_AUTO=true,/.test(ops) && /Math\.max\(14,/.test(ops), 'المسح اليومي شغّال، وما يمسح أحدث من 14 يوم');
// المسح: ما يمسح لو ما انقرت مدة الحفظ، وكل دفعة معها سطر في السجل
const purge = ops.slice(ops.indexOf('var PG_AUTO'), ops.indexOf('// ── التقرير ──'));
const run = async (listsFail) => { const ls = {}, commits = []; let left = 1;
  const p = vm.createContext({ console: { warn() {} }, curRole: 'super', FB: 'https://x/v1/d', KEY: 'k', _auth: { uid: 'u' }, _lists: {}, Date, localStorage: { getItem: k => ls[k] || null, setItem: (k, v) => { ls[k] = v; } },
    attDoc: async () => { if (listsFail) throw new Error('429'); return {}; }, amt: () => 14, opsNow: () => ({ date: '2027-03-01' }), opsAddDays: () => '2027-02-15', arC: n => n + ' صورة', toF: o => o, _auId: () => 'id', _auRoot: () => 'r', _ltF: () => ({}), _rawDate: () => '2027-01-01',
    _fbFetch: async (u, o) => { const b = JSON.parse(o.body); if (u.includes(':commit')) { commits.push(b.writes); return {}; } if (b.structuredQuery.from[0].collectionId === 'opsLists') return [{ readTime: '2027-03-01T10:00:00Z' }]; return left-- > 0 ? [{ document: { name: 'r/opsPhotos/1' } }] : []; } });
  vm.runInContext(purge, p); const n = await p.opsPurgeAuto(); return { n, commits, ls }; };
const bad = await run(true); ok(bad.n === 0 && bad.commits.length === 0, 'تعذّرت قراءة مدة الحفظ: ما ينمسح شي');
ok(!bad.ls.pgDay, 'والمسح ما ينحسب إنه تم، فيتعاد');
const good = await run(false); ok(good.n === 1 && good.commits[0].some(w => w.update?.name.includes('auditLog')) && good.ls.pgDay, 'المسح معه سطر في سجل التعديلات');
ok(!src('js/idle.js').includes("addEventListener('scroll'"), 'التمرير التلقائي مو لمسة');
process.exit(fail ? 1 : 0);
