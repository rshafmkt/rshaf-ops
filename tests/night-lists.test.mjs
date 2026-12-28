// القائمة اللي تعدّي 12 الليل تبقى على يومها: node tests/night-lists.test.mjs — الصفحة والسكربت، بدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), J = x => JSON.parse(JSON.stringify(x));
const S = (start, windowMin, o = {}) => ({ id: 's', listId: 'l', listName: 'التقفيل', start, windowMin, days: [0, 1, 2, 3, 4, 5, 6], branchIds: ['b1'], from: '2026-12-20', active: true, ...o });
// الصفحة: الدوال الصافية بس
{ const src = rd('js/ops.js'), a = src.indexOf('function opsDow('), b = src.indexOf('function opsIndex('), c = vm.createContext({ Date, Math, parseInt, String, Object });
  vm.runInContext(src.slice(a, b > a ? b : src.indexOf('async function', a)), c);
  const D = '2026-12-28', N = '2026-12-29', st = (s, date, day, hm, run) => c.opsStatus(s, D, run || null, { date: day, min: c.opsMin(hm) }), x = S('23:00', 150), ok = (day, hm, want) => assert.equal(st(x, D, day, hm), want, day + ' ' + hm);
  ok(D, '22:59', 'next'); ok(D, '23:00', 'open'); ok(D, '23:59', 'open'); ok(N, '00:00', 'open'); ok(N, '01:30', 'open'); ok(N, '01:31', 'missed'); ok('2026-12-30', '00:10', 'missed'); ok('2026-12-27', '23:30', 'next');
  assert.equal(st(x, D, N, '03:00', { status: 'done' }), 'done');
  // آخر حد 4 الفجر، نفس قاعدة الحفظ
  const y = S('23:00', 300); assert.equal(st(y, D, N, '03:59'), 'open'); assert.equal(st(y, D, N, '04:00'), 'missed');
  // القوائم العادية ما تغيّرت
  const z = S('08:00', 120); assert.deepEqual(['07:59', '08:00', '10:00', '10:01'].map(h => st(z, D, D, h)), ['next', 'open', 'open', 'missed']); assert.equal(st(z, D, N, '00:01'), 'missed');
  assert.equal(c.opsOver(S('23:00', 60)), false); assert.equal(c.opsOver(x), true); assert.equal(c.opsEndTxt(x), '01:30');
  // آخر يوم بالشهر والسنة
  assert.equal(c.opsStatus(x, '2026-12-31', null, { date: '2027-01-01', min: 30 }), 'open'); }
// السكربت: تنبيه الفايت والملخص
{ const props = new Map([['WA_BRIDGE_KEY', 'k']]), cache = new Map(), sent = [], reads = []; let runs = [], scheds = [], now = {};
  const ctx = vm.createContext({ console, JSON, Date, Math, Logger: { log() {} }, CacheService: { getScriptCache: () => ({ get: k => cache.get(k) || null, put: (k, v) => cache.set(k, v) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) || null, setProperty: (k, v) => props.set(k, v), deleteProperty: k => props.delete(k), getProperties: () => Object.fromEntries(props) }) } });
  vm.runInContext(rd('RshafOpsSync.gs'), ctx);
  Object.assign(ctx, { riyadhNow_: () => now, opsSignIn_: () => 't', plainDocs_: d => d, alertedKey_: id => (id + '______').slice(-16, -10) + '', toOps_: () => false, waEnqueue_: t => sent.push(t), waFallbackEmail_() {},
    listCollection_: (_, c) => c === 'opsSchedules' ? scheds : [{ branches: [{ branchId: 'b1', name: 'فرع' }] }], queryEq_: (_, c, f, d) => { reads.push(d); return runs.filter(r => r.date === d); }, queryAfter_: () => runs });
  ctx.alertedKey_ = id => { let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ('000000' + h.toString(36)).slice(-6); };
  const go = (date, hm, f = 'checkMissedOps') => { now = { date, min: ctx.opsMin_(hm) }; sent.length = 0; cache.clear(); ctx[f](); return sent.join('\n'); }, D = '2026-12-28', N = '2026-12-29', reset = () => { runs = []; reads.length = 0; for (const k of [...props.keys()]) if (/^opsAlerted/.test(k)) props.delete(k); };
  scheds = [S('23:00', 150)];
  assert.equal(go(D, '23:50'), ''); assert.equal(go(N, '00:30'), ''); assert.equal(go(N, '01:30'), ''); const m = go(N, '01:45'); assert(/1 مهمة/.test(m) && m.includes('23:00 إلى 01:30') && m.includes('من قوائم يوم ' + D), m);
  assert.equal(go(N, '02:15'), '', 'مرة وحدة'); assert.equal(go(N, '09:00'), '');
  reset(); runs = [{ id: 's_b1_' + D, status: 'done', date: D }]; assert.equal(go(N, '01:45'), '', 'خلصت بعد 12');
  // اللي تنتهي عند 12 بالضبط: ما كان لها تنبيه أبداً
  reset(); scheds = [S('23:00', 60)]; assert.equal(go(D, '23:50'), ''); assert(/1 مهمة/.test(go(N, '00:15')));
  // العادية: تنبيهها في يومها وما يتكرر بعد 12، وبدون قراءة أمس
  reset(); scheds = [S('08:00', 120)]; assert(/1 مهمة/.test(go(D, '10:30'))); assert(!go(D, '10:30').includes('من قوائم')); reads.length = 0; assert.equal(go(N, '00:15'), ''); assert(!reads.length);
  // الملخص 11 مساء: كل قائمة تنعد مرة وحدة، واللي وقتها ما خلص تنتظر ملخص بكرة
  reset(); scheds = [S('08:00', 120), S('23:00', 150, { id: 'n' }), S('22:30', 60, { id: 'e' })]; runs = [{ id: 's_b1_' + D, status: 'done', date: D }];
  assert(/اكتملت 1 من 3/.test(go(D, '23:20', 'dailyOpsSummary')), sent[0]); scheds.forEach(s => s.from = D); assert(/اكتملت 1 من 1/.test(go(D, '23:20', 'dailyOpsSummary')), sent[0]);
  runs.push({ id: 'n_b1_' + D, status: 'done', date: D }); assert(/اكتملت 1 من 3/.test(go(N, '23:20', 'dailyOpsSummary')), sent[0]); }
console.log('القوائم بعد 12 الليل: كل الاختبارات ناجحة');
