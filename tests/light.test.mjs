// السكربت الخفيف: يقرا الجديد والمفتوح بس. بدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const cache = new Map(), props = new Map(), logs = [], calls = []; let DB = {}, now = Date.parse('2026-12-28T09:00:00Z');
class D extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
const plain = v => 'stringValue' in v ? v.stringValue : 'arrayValue' in v ? v.arrayValue.values.map(plain) : null;
const ctx = { console, Date: D, JSON, Math, Logger: { log: m => logs.push(m) },
  Utilities: { formatDate: (d, tz, f) => { const r = new Date(d.getTime() + 3 * 36e5).toISOString(); return f === 'yyyy-MM-dd' ? r.slice(0, 10) : f === 'H' ? String(+r.slice(11, 13)) : f === 'm' ? String(+r.slice(14, 16)) : r; } },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) || null, put: (k, v) => cache.set(k, v) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) || null, setProperty: (k, v) => props.set(k, v) }) },
  UrlFetchApp: { fetch: (u, o) => { const q = JSON.parse(o.payload).structuredQuery, c = q.from[0].collectionId, f = q.where.fieldFilter, v = plain(f.value), k = f.field.fieldPath;
    const L = (DB[c] || []).filter(x => f.op === 'EQUAL' ? x[k] === v : f.op === 'IN' ? v.includes(x[k]) : x[k] > v); calls.push([c, f.op, L.length]);
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify(L.length ? L.map(x => ({ document: { name: 'x/' + x.id, fields: Object.fromEntries(Object.entries(x).filter(e => e[0] !== 'id').map(e => [e[0], { stringValue: e[1] }])) } })) : [{ readTime: 'z' }]) }; } } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL('../RshafOpsSync.gs', import.meta.url), 'utf8'), ctx);
const cost = () => calls.splice(0).reduce((s, c) => s + Math.max(1, c[2]), 0), iso = m => new Date(now + m * 6e4).toISOString();
// مهام اليوم
DB.opsRuns = Array.from({ length: 100 }, (_, i) => ({ id: 'r' + i, date: '2026-12-28', status: 'done', doneAt: iso(-600 + i) }));
assert.equal(Object.keys(ctx.doneToday_('t', '2026-12-28')).length, 100); assert.equal(cost(), 100);
now += 30 * 6e4; DB.opsRuns.push({ id: 'new', date: '2026-12-28', status: 'done', doneAt: iso(-5) }, { id: 'old', date: '2026-12-27', status: 'done', doneAt: iso(-4) });
const d2 = ctx.doneToday_('t', '2026-12-28'); assert(d2.new && d2.r0 && !d2.old); assert(cost() <= 3);
// جوال ساعته متأخرة ساعة ونص
now += 30 * 6e4; DB.opsRuns.push({ id: 'slow', date: '2026-12-28', status: 'done', doneAt: iso(-90) }); assert(ctx.doneToday_('t', '2026-12-28').slow);
// يوم جديد: من البداية
assert.equal(Object.keys(ctx.doneToday_('t', '2026-12-29')).length, 0);
// مرة باليوم
let k = 0; now = Date.parse('2026-12-28T03:30:00Z'); assert.equal(ctx.oncePerDay_('X', 7, () => k++, 'x'), false); now = Date.parse('2026-12-28T04:30:00Z');
assert.equal(ctx.oncePerDay_('X', 7, () => { throw new Error('net'); }, 'x'), false); assert.equal(ctx.oncePerDay_('X', 7, () => k++, 'x'), true); assert.equal(ctx.oncePerDay_('X', 7, () => k++, 'x'), false); assert.equal(k, 1);
now += 864e5; assert.equal(ctx.oncePerDay_('X', 7, () => k++, 'x'), true);
// صور المهام: ما يضيع شي لو زادوا عن حد الساعة
calls.length = 0; props.clear(); now = Date.parse('2026-12-28T12:00:00Z'); const seen = []; ctx.getDoc_ = () => ({ steps: [] }); ctx.patchDoc_ = (t, c, id, x) => { seen.push(id); DB.opsRuns.find(r => r.id === id).aiAt = 'x'; };
DB.opsRuns = Array.from({ length: 95 }, (_, i) => ({ id: 'q' + i, date: '2026-12-28', status: 'done', doneAt: iso(-300 + i) }));
for (let h = 0; h < 4; h++) { ctx.aiRefMatch_('t', now); now += 36e5; } assert.equal(new Set(seen).size, 95); assert.equal(seen.length, 95);
// مهمة خلصت 11:50 الليل تنقرا بعد نص الليل
now = Date.parse('2026-12-28T21:20:00Z'); DB.opsRuns.push({ id: 'mid', date: '2026-12-28', status: 'done', doneAt: iso(-30) }); ctx.aiRefMatch_('t', now); assert(seen.includes('mid')); DB.opsRuns.pop();
// انتهى وقت التشغيل: الباقي للساعة الجاية
now = Date.parse('2026-12-28T12:00:00Z'); seen.length = 0; props.clear(); DB.opsRuns.forEach(r => delete r.aiAt); ctx.aiRefMatch_('t', now - 99 * 6e4); assert.equal(seen.length, 0); ctx.aiRefMatch_('t', now); assert.equal(seen.length, 40); assert.equal(seen[0], 'q0');
// الذكاء ما يرد: يعيدها مرتين وبعدها يتركها، وما تنعلّم «انفحصت» من أول مرة
now = Date.parse('2026-12-28T12:00:00Z'); seen.length = 0; props.clear(); cache.clear(); DB.opsRuns = [{ id: 'g1', date: '2026-12-28', status: 'done', doneAt: iso(-200), listId: 'L' }];
ctx.getDoc_ = (t, c) => c === 'opsLists' ? { steps: [{ id: 's', type: 'photo', refCount: 1 }] } : c === 'opsPhotos' ? { data: 'data:image/jpeg;base64,AA' } : {};
ctx.plainRun_ = 0; const pd = ctx.plainDocs_; ctx.plainDocs_ = d => pd(d).map(x => x.id === 'g1' ? { ...x, answers: { s: { v: 'media:p' } } } : x); DB.opsRefs = [{ id: 'f', listId: 'L', stepId: 's', data: 'data:image/jpeg;base64,AA' }]; ctx.geminiJson_ = () => { throw new Error('503'); };
ctx.aiRefMatch_('t', now); assert.equal(seen.length, 0); now += 36e5; ctx.aiRefMatch_('t', now); assert.equal(seen.length, 0); now += 36e5; ctx.aiRefMatch_('t', now); assert.equal(seen.length, 1);
// النسخة الاحتياطية بدون كلمات سر وبدون صور المهام
const c = ctx.backupClean_({ id: 'e', fields: { name: { stringValue: 'س' }, pin: { stringValue: 'x' } } }); assert(!c.fields.pin && c.fields.name); assert(!vm.runInContext("OPS.COLLECTIONS.indexOf('opsPhotos')>=0", ctx) && vm.runInContext("OPS.COLLECTIONS.indexOf('calPhotos')>=0", ctx));
console.log('light: كل الاختبارات ناجحة');
