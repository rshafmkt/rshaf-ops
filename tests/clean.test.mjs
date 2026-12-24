// اختبار حذف صور المهام القديمة (opsPurgeOld) والنسخة الأسبوعية (backupOps). بيانات وهمية.
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = fs.readFileSync('js/ops.js', 'utf8'), a = src.indexOf('var OPS_PURGE_PAGE'), b = src.indexOf('// ── التقرير ──', a);
assert.ok(a > 0 && b > a);
const day = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
async function purge({ docs, keep = 14, role = 'super', readFails = false, delFails = false }) {
  const db = new Map(docs.map(d => [d.id, d])), log = { q: [], del: [], max: 0 }; let live = 0;
  const c = vm.createContext({ curRole: role, _lists: { keep: 14 }, opsNow: () => ({ date: '2026-12-24' }), opsAddDays: day, amt: () => c._lists.keep ?? 14,
    attDoc: async () => { if (readFails) throw new Error('net'); return { keep }; },
    opsQuery: async (col, f, fields, limit) => { assert.equal(col, 'opsPhotos'); log.q.push({ fields, limit }); return [...db.values()].filter(d => d.date < f[0][2]).slice(0, limit); },
    fbDel: async (col, id) => { assert.equal(col, 'opsPhotos'); live++; log.max = Math.max(log.max, live); await 0; live--; if (delFails) throw new Error('403'); db.delete(id); log.del.push(id); } });
  vm.runInContext(src.slice(a, b), c); await c.opsPurgeOld(); return { left: [...db.values()], log, c };
}
const mk = (n, date) => Array.from({ length: n }, (_, i) => ({ id: date + '_' + i, date }));
{ const r = await purge({ docs: [...mk(3, '2026-12-09'), ...mk(2, '2026-12-10'), ...mk(2, '2026-12-24')] });
  assert.equal(r.log.del.length, 3); assert.ok(r.left.every(d => d.date >= '2026-12-10'), 'صورة عمرها 14 يوم تبقى، و15 يوم تنحذف');
  assert.deepEqual([...r.log.q[0].fields], ['date'], 'ما ينزّل الصورة نفسها'); }
{ const r = await purge({ docs: mk(884, '2026-12-01') }); assert.equal(r.left.length, 0, 'يحذف صور يوم كامل (884) في فتحة وحدة'); assert.ok(r.log.max <= 20); }
{ const r = await purge({ docs: mk(6000, '2026-12-01') }); assert.ok(r.log.del.length >= 5000 && r.log.del.length < 5300, 'سقف الفتحة الواحدة'); }
{ const r = await purge({ docs: mk(5, '2026-11-20'), keep: 60 }); assert.equal(r.log.del.length, 0, 'مدة 60 يوم من الإعدادات'); }
{ const r = await purge({ docs: mk(5, '2026-12-15'), keep: 3 }); assert.equal(r.log.del.length, 0, 'أقل مدة 14 يوم'); }
{ const r = await purge({ docs: mk(5, '2026-01-01'), readFails: true }); assert.equal(r.log.del.length, 0, 'لو الإعدادات ما انقرأت ما ينحذف شي'); assert.equal(r.c._opsPurging, false); }
{ const r = await purge({ docs: mk(50, '2026-01-01'), delFails: true }); assert.equal(r.left.length, 50); assert.equal(r.log.q.length, 1, 'لو الحذف انرفض يوقف وما يدور'); }
{ const r = await purge({ docs: mk(5, '2026-01-01'), role: 'supervisor' }); assert.equal(r.log.del.length, 0); }
{ const r = await purge({ docs: [{ id: 'x', date: '' }] }); assert.equal(r.log.del.length, 0, 'بدون تاريخ ما تنحذف'); }
console.log('حذف صور المهام: ناجح');

const urls = [], files = [], PAGES = 3;
const g = vm.createContext({ console, Logger: { log() {} }, Utilities: { formatDate: () => 'S', newBlob: (d, t, n) => ({ d, n }), zip: bl => bl },
  UrlFetchApp: { fetch: u => { urls.push(u); const p = +(/pageToken=(\d+)/.exec(u)?.[1] || 0); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ documents: [{ name: 'x/' + p }], nextPageToken: p < PAGES - 1 ? String(p + 1) : undefined }) }; } } });
vm.runInContext(fs.readFileSync('RshafOpsSync.gs', 'utf8'), g);
g.opsSignIn_ = () => 'T'; g.backupFolder_ = () => ({ createFile: f => files.push(f), getFiles: () => ({ hasNext: () => false }) });
g.backupOps();
const names = files[0].map(x => x.n);
for (const x of ['opsPhotos', 'attPhotos', 'incomePhotos']) assert.ok(!names.includes(x + '.json') && !urls.some(u => u.includes('/' + x + '?')), x);
for (const x of ['opsRuns', 'requestPhotos', 'taskFiles', 'opsRefs', 'employees']) assert.equal(JSON.parse(files[0].find(f => f.n === x + '.json').d).length, PAGES, x + ' كامل بكل صفحاته');
assert.ok(urls.filter(u => /\/(requestPhotos|taskFiles|opsRefs)\?/.test(u)).every(u => u.includes('pageSize=40'))); assert.ok(urls.find(u => u.includes('/employees?')).includes('pageSize=300'));
console.log('النسخة الأسبوعية: ناجح');
