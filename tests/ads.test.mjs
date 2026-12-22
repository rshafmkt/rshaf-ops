// اختبار سكربت أكواد المعلنين بشيت وهمي في الذاكرة (بدون أي اتصال): node tests/ads.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const src = fs.readFileSync(new URL('../ads/AdvertiserCodes.gs', import.meta.url), 'utf8');
function world() {
  let clock = Date.parse('2026-12-23T09:00:00Z');
  const sheets = {}, cache = {}, props = { SHEET_ID: 'x', PHOTO_FOLDER: 'f', GEMINI_API_KEY: 'k' }, files = {};
  const w = { ai: { rshaf: true, screen: false }, aiDown: false, redirects: {}, files, sheets, tick: h => { clock += h * 36e5; } };
  class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [clock])); } static now() { return clock; } }
  const sheet = name => sheets[name] && {
    getLastRow: () => sheets[name].length, getMaxRows: () => 1000,
    getRange: (r, c, n = 1, m = 1) => { const g = {
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => sheets[name][r - 1 + i]?.[c - 1 + j] ?? '')),
      setNumberFormat: () => g, setValue: v => { assert(!/^=/.test(v), 'معادلة في الشيت'); sheets[name][r - 1][c - 1] = v; return g; },
      setValues: vs => { vs.forEach((row, i) => { row.forEach(v => assert(!/^=/.test(v), 'معادلة في الشيت')); sheets[name][r - 1 + i] = [...row]; }); return g; } }; return g; } };
  const ctx = { console, Date: FakeDate,
    SpreadsheetApp: { openById: () => ({ getSheetByName: sheet }), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID(), sleep() {}, base64Decode: s => s, newBlob: (d, t, n) => ({ n }),
      formatDate: d => new Date(+d + 3 * 36e5).toISOString().slice(0, 16).replace('T', ' ') },
    DriveApp: { getFolderById: () => ({ createFile: b => { const id = 'file' + b.n; files[id] = 'saved'; return { getId: () => id }; } }), getFileById: id => ({ setTrashed: () => { files[id] = 'trash'; } }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetch: (u) => {
      if (u.includes('tiktok.com')) return { getHeaders: () => ({ Location: w.redirects[u] }) };
      if (w.aiDown) throw new Error('down');
      const body = u.includes('/models?') ? { models: [{ name: 'models/gemini-3.5-flash', supportedGenerationMethods: ['generateContent'] }] } : { candidates: [{ content: { parts: [{ text: JSON.stringify(w.ai) }] } }] };
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify(body) }; } } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  Object.values(ctx.TABS).forEach(([n, h]) => { sheets[n] = [[...h]]; });
  sheets['الحملات'].push(['C1', 'حملة', 'شغالة', '2026-12-31', '48']);
  sheets['الفروع'].push(['بريدة', '26.3300', '43.9700', '150', 'نعم'], ['مقفل', '26', '43', '150', 'لا']);
  sheets['الأكواد'].push(['OLD', '50', '2026-12-01', 'متاح', '', '', ''], ['A1', '50', '31/12/2026', 'متاح', '', '', ''], ['A2', '50', '2026-12-31', '', '', '', '']);
  w.hourly = () => ctx.hourly();
  w.call = (action, d = {}) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, ...d }) } }));
  w.set = (tab, i, col, v) => { sheets[tab][i][sheets[tab][0].indexOf(col)] = v; };
  w.get = (tab, i, col) => sheets[tab][i][sheets[tab][0].indexOf(col)];
  w.join = (phone, handle, ok = true) => { const r = w.call('register', { name: 'سارة', phone, handle, branch: 'بريدة' }); if (r.ok && ok) w.set('المعلنين', sheets['المعلنين'].length - 1, 'الاعتماد', 'معتمد'); return r.data?.token; };
  return w;
}
const here = { pledge: true, lat: 26.33, lng: 43.97, acc: 10, photo: 'data:image/jpeg;base64,AAAA' };
const P = 'المعلنين';
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };
const bad = (r, re) => { assert.equal(r.ok, false); assert.match(r.error, re); };

t('المسار الكامل: كود، فيديو، حذف الصورة، وملخص', () => {
  const w = world(), k = w.join('٠٥٠١٢٣٤٥٦٧', '@Sara.X');
  const r = w.call('claim', { token: k, ...here }); assert.equal(r.data.code, 'A1'); assert.equal(r.data.step, 'code');
  assert.equal(r.data.deadline, '2026-12-25 12:00'); assert.equal(w.files['fileA1.jpg'], 'saved');
  assert.equal(w.call('video', { token: k, url: 'https://www.tiktok.com/@sara.x/video/123?x=1' }).data.step, 'review');
  w.set(P, 1, 'اعتماد الفيديو', 'معتمد'); w.tick(72); w.hourly();
  assert.equal(w.files['fileA1.jpg'], 'trash'); assert.equal(w.call('status', { token: k }).data.step, 'done');
  assert.equal(w.sheets['المقيدين'].length, 1); assert.equal(w.get('الملخص', 1, 'نسبة اللي صوّروا'), '100%'); assert.equal(w.get('الملخص', 1, 'أكواد متاحة الآن'), '1');
});
t('إعادة الطلب ترجّع نفس الكود وما تصرف ثاني', () => { const w = world(), k = w.join('0501234567', 'a_1'); w.call('claim', { token: k, ...here }); assert.equal(w.call('claim', { token: k, ...here }).data.code, 'A1'); assert.equal(w.get('الأكواد', 3, 'الجوال'), ''); });
t('كل واحد كود مختلف، والمنتهي ما ينصرف، والنفاد واضح', () => {
  const w = world(), ks = ['0501234567', '0501234568', '0501234569'].map((p, i) => w.join(p, 'user' + i)), rs = ks.map(token => w.call('claim', { token, ...here }));
  assert.deepEqual(rs.slice(0, 2).map(r => r.data.code), ['A1', 'A2']); bad(rs[2], /خلصت/); });
t('بدون اعتماد أو تعهد أو موقع أو مفتاح ما فيه كود', () => {
  const w = world(), k = w.join('0501234567', 'aa', false); bad(w.call('claim', { token: k, ...here }), /ما انعتمد/); w.set(P, 1, 'الاعتماد', 'معتمد');
  bad(w.call('claim', { token: k, ...here, pledge: false }), /التعهد/); bad(w.call('claim', { token: k, ...here, lat: 26.4 }), /بعيد/);
  bad(w.call('claim', { token: k, ...here, lat: null }), /موقعك/); bad(w.call('claim', { token: k, ...here, lat: 26.34, acc: 99999 }), /بعيد/);
  bad(w.call('claim', { token: k, ...here, photo: 'x' }), /الصورة/); bad(w.call('claim', { token: '', ...here }), /LOGIN/); bad(w.call('claim', { token: ['x'], ...here }), /LOGIN/);
  assert.equal(w.get('الأكواد', 2, 'الجوال'), ''); });
t('صورة مو رشف أو تصوير شاشة تنرفض، وبعد 6 محاولات يوقف', () => {
  const w = world(), k = w.join('0501234567', 'aa'); w.ai = { rshaf: false, screen: false }; bad(w.call('claim', { token: k, ...here }), /من فرع رشف/);
  w.ai = { rshaf: true, screen: true }; for (let i = 0; i < 5; i++) bad(w.call('claim', { token: k, ...here }), /من فرع رشف/); bad(w.call('claim', { token: k, ...here }), /محاولات كثيرة/); });
t('عطل الذكاء الاصطناعي: ينصرف ويتعلّم عليه', () => { const w = world(), k = w.join('0501234567', 'aa'); w.aiDown = true; assert.equal(w.call('claim', { token: k, ...here }).data.code, 'A1'); assert.match(w.get(P, 1, 'ملاحظات'), /يدوي/); });
t('التكرار ممنوع في نفس الحملة، ومسموح في حملة ثانية', () => {
  const w = world(); w.join('0501234567', 'aa'); bad(w.call('register', { name: 'سارة', phone: '+966501234567', handle: 'bb', branch: 'بريدة' }), /مسجل/);
  bad(w.call('register', { name: 'سارة', phone: '0509999999', handle: '@AA', branch: 'بريدة' }), /مسجل/);
  w.set('الحملات', 1, 'الحالة', 'متوقفة'); w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '']); assert(w.join('0501234567', 'aa')); });
t('فاتت المهلة: يتقيد وما يسجل مرة ثانية، والصورة تبقى إثبات', () => {
  const w = world(), k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.tick(49);
  bad(w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }), /ما نقدر/); w.hourly(); w.hourly();
  assert.equal(w.sheets['المقيدين'].length, 2); assert.equal(w.files['fileA1.jpg'], 'saved'); const v = w.call('status', { token: k }).data; assert.equal(v.step, 'blocked'); assert.equal(v.code, '');
  w.set('الحملات', 1, 'الحالة', 'متوقفة'); w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '']);
  bad(w.call('register', { name: 'سارة', phone: '0501234567', handle: 'new', branch: 'بريدة' }), /ما نقدر نسجلك/); bad(w.call('register', { name: 'سارة', phone: '0508888888', handle: 'aa', branch: 'بريدة' }), /ما نقدر نسجلك/); });
t('الفيديو: يوزر ثاني، رابط غريب، مكرر، ومختصر', () => {
  const w = world(), k = w.join('0501234567', 'aa'), k2 = w.join('0501234568', 'bb'); [k, k2].forEach(token => w.call('claim', { token, ...here }));
  bad(w.call('video', { token: k, url: 'https://www.tiktok.com/@zz/video/1' }), /يوزر ثاني/); bad(w.call('video', { token: k, url: 'https://evil.com/@aa/video/1' }), /الصق/); bad(w.call('video', { token: k, url: '=HYPERLINK("x")' }), /الصق/);
  w.redirects['https://vt.tiktok.com/ZS1/'] = 'https://www.tiktok.com/@aa/video/7?_r=1'; assert.equal(w.call('video', { token: k, url: 'https://vt.tiktok.com/ZS1/' }).data.step, 'review');
  assert.equal(w.call('video', { token: k2, url: 'https://vt.tiktok.com/ZS2/' }).data.step, 'review'); assert.match(w.get(P, 2, 'ملاحظات'), /تأكدوا/); });
t('فيديو مرفوض يرجع يرسل غيره، وتحت المراجعة ما يتقيد', () => {
  const w = world(), k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' });
  w.set(P, 1, 'اعتماد الفيديو', 'مرفوض'); assert.equal(w.call('status', { token: k }).data.videoRejected, true); assert.equal(w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/2' }).data.step, 'review');
  w.tick(80); w.hourly(); assert.equal(w.sheets['المقيدين'].length, 1); });
t('مدخلات خبيثة وحملة منتهية', () => {
  const w = world(); w.call('register', { name: '=IMPORTXML("x")', phone: '0501234567', handle: 'aa', branch: 'بريدة', license: '+1' });
  assert.equal(w.get(P, 1, 'الاسم')[0], 'I'); bad(w.call('register', { name: 'سارة', phone: '123', handle: 'aa', branch: 'بريدة' }), /الجوال/); bad(w.call('register', { name: 'سارة', phone: '0501234568', handle: 'bb', branch: 'مقفل' }), /الفرع/);
  bad(w.call('constructor'), /غير معروف/); bad(w.call('hourly'), /غير معروف/); assert.deepEqual(w.call('info').data.branches, ['بريدة']); w.tick(24 * 20); assert.equal(w.call('info').data.open, false); });
console.log(n + ' اختبار نجح');
