// اختبار سكربت أكواد المعلنين بشيت وهمي في الذاكرة (بدون أي اتصال): node tests/ads.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const src = fs.readFileSync(new URL('../ads/AdvertiserCodes.gs', import.meta.url), 'utf8');
// نفس شكل صفحة تيك توك الحقيقية (اتفحصت 22/12/2026)
const tiktokPage = v => `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { 'webapp.video-detail': v.gone ? { statusCode: 10204, statusMsg: "item doesn't exist" } : { statusCode: 0, itemInfo: { itemStruct: { author: { uniqueId: v.who }, desc: v.desc, stats: { playCount: v.views } } } } } })}</script>`;
function world(brand) {
  let clock = Date.parse('2026-12-23T09:00:00Z');
  const sheets = {}, cache = {}, props = { SHEET_ID: 'x', PHOTO_FOLDER: 'f', GEMINI_API_KEY: 'k', BRAND: brand }, files = {};
  const w = { ai: { logo: true, screen: false }, aiDown: false, cols: {}, redirects: {}, oembed: {}, page: {}, files, sheets, docs: {}, tick: h => { clock += h * 36e5; } };
  class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [clock])); } static now() { return clock; } }
  let last = 0; const ids = {}, idOf = k => ids[k] ??= ++last;
  const sheet = name => sheets[name] && {
    getName: () => name, getSheetId: () => idOf(name), setRightToLeft() {}, setFrozenRows() {}, insertRowsAfter() {}, setName: to => { sheets[to] = sheets[name]; delete sheets[name]; ids[to] = idOf(name); delete ids[name]; name = to; },
    getLastRow: () => sheets[name].length, getMaxRows: () => 1000, getMaxColumns: () => w.cols[name] || 26, insertColumnsAfter: (at, n) => { w.cols[name] = (w.cols[name] || 26) + n; },
    getRange: (r, c, n = 1, m = 1) => { assert(c + m - 1 <= (w.cols[name] || 26), 'برا حدود الشيت'); const g = {
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => sheets[name][r - 1 + i]?.[c - 1 + j] ?? '')),
      setNumberFormat: () => g, setFontWeight: () => g, setBackground: () => g, setValue: v => { assert(!/^=/.test(v), 'معادلة في الشيت'); sheets[name][r - 1][c - 1] = v; return g; },
      setValues: vs => { vs.forEach((row, i) => { row.forEach(v => assert(!/^=/.test(v), 'معادلة في الشيت')); sheets[name][r - 1 + i] = [...row]; }); return g; } }; return g; } };
  const ctx = { console, Date: FakeDate,
    SpreadsheetApp: { openById: () => (w.opens = (w.opens || 0) + 1, { getSheetByName: sheet, getSheets: () => Object.keys(sheets).map(sheet), insertSheet: k => { assert(!sheets[k], 'اسم ورقة مكرر'); if (w.tabsDown) throw new Error('down'); sheets[k] = []; return sheet(k); } }), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, t) => [...crypto.createHash(a).update(t).digest()].map(b => b > 127 ? b - 256 : b), sleep() {}, base64Decode: s => s, base64DecodeWebSafe: s => Buffer.from(s, 'base64url'), base64Encode: () => 'AAAA', newBlob: (d, t, n) => ({ n, getDataAsString: () => String(d) }),
      formatDate: d => new Date(+d + 3 * 36e5).toISOString().slice(0, 16).replace('T', ' ') },
    DriveApp: { getFolderById: () => ({ createFile: b => { const id = 'file' + b.n; files[id] = 'saved'; return { getId: () => id }; } }), getFileById: id => ({ getBlob: () => ({ getBytes: () => [] }), setTrashed: () => { files[id] = 'trash'; } }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetch: (u, o) => {
      if (u.includes('firestore')) { const doc = o.headers.Authorization.endsWith('.good') && w.docs[u.split('/documents/')[1]]; return { getResponseCode: () => doc ? 200 : 403, getContentText: () => JSON.stringify({ fields: doc }) }; }
      if (u.includes('/oembed')) return { getContentText: () => JSON.stringify({ embed_product_id: w.oembed[decodeURIComponent(u.split('url=')[1])] }) };
      if (u.includes('/@x/video/')) { const v = w.page[u.split('/').pop()] || '<html>'; return { getContentText: () => typeof v === 'string' ? v : tiktokPage(v) }; }
      if (u.includes('tiktok.com')) return { getHeaders: () => ({ Location: w.redirects[u] }) };
      if (w.aiDown) throw new Error('down');
      const body = u.includes('/models?') ? { models: [{ name: 'models/gemini-3.5-flash', supportedGenerationMethods: ['generateContent'] }] } : { candidates: [{ content: { parts: [{ text: JSON.stringify(w.ai) }] } }] };
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify(body) }; } } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  Object.values(ctx.TABS).forEach(([n, h]) => { sheets[n] = [[...h]]; });
  sheets['المعلنين'][0].length = 26; // الشيتات الشغالة قبل عمود «طلب تغيير الفرع»
  sheets['الحملات'].push(['C1', 'حملة', 'شغالة', '2026-12-31', '48', '0550000000', '', '', '', '']);
  sheets['الفروع'].push(['بريدة', '26.3300', '43.9700', '150', 'نعم'], ['مقفل', '26', '43', '150', 'لا']);
  sheets['الأكواد'].push(['OLD', '50', '2026-12-01', 'متاح', '', '', ''], ['A1', '50', '31/12/2026', 'متاح', '', '', ''], ['A2', '50', '2026-12-31', '', '', '', '']);
  w.hourly = () => ctx.hourly();
  w.call = (action, d = {}) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, ...d }) } }));
  w.set = (tab, i, col, v) => { sheets[tab][i][sheets[tab][0].indexOf(col)] = v; };
  w.get = (tab, i, col) => sheets[tab][i][sheets[tab][0].indexOf(col)];
  w.join = (phone, handle, ok = true) => { const r = w.call('register', { name: 'سارة', phone, handle, branch: 'بريدة' }); if (r.ok && ok) w.set('المعلنين', sheets['المعلنين'].length - 1, 'الاعتماد', 'معتمد'); return r.data?.token; };
  return w;
}
const here = { lat: 26.33, lng: 43.97, acc: 10, photo: 'data:image/jpeg;base64,AAAA' };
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
  assert.deepEqual(rs.slice(0, 2).map(r => r.data.code), ['A1', 'A2']); bad(rs[2], /^انتهت الأكواد حالياً\. الرجاء التواصل مع فريق /); });
t('بدون اعتماد أو موقع أو مفتاح ما فيه كود', () => {
  const w = world(), k = w.join('0501234567', 'aa', false); bad(w.call('claim', { token: k, ...here }), /^لم يُعتمد طلبك بعد$/); w.set(P, 1, 'الاعتماد', 'معتمد');
  bad(w.call('claim', { token: k, ...here, lat: 26.4 }), /بعيد/);
  bad(w.call('claim', { token: k, ...here, lat: null }), /موقعك/); bad(w.call('claim', { token: k, ...here, lat: 26.34, acc: 99999 }), /بعيد/);
  bad(w.call('claim', { token: k, ...here, photo: 'x' }), /الصورة/); bad(w.call('claim', { token: '', ...here }), /LOGIN/); bad(w.call('claim', { token: ['x'], ...here }), /LOGIN/);
  assert.equal(w.get('الأكواد', 2, 'الجوال'), ''); });
t('صورة مو رشف أو تصوير شاشة تنرفض، وبعد 6 محاولات يوقف', () => {
  const w = world(), k = w.join('0501234567', 'aa'); w.ai = { logo: false, screen: false }; bad(w.call('claim', { token: k, ...here }), /من فرع رشف/);
  w.ai = { logo: true, screen: true }; for (let i = 0; i < 5; i++) bad(w.call('claim', { token: k, ...here }), /من فرع رشف/); bad(w.call('claim', { token: k, ...here }), /محاولات كثيرة/); });
t('عطل الذكاء الاصطناعي: ينصرف ويتعلّم عليه', () => { const w = world(), k = w.join('0501234567', 'aa'); w.aiDown = true; assert.equal(w.call('claim', { token: k, ...here }).data.code, 'A1'); assert.match(w.get(P, 1, 'ملاحظات'), /يدوي/); });
t('التكرار ممنوع في نفس الحملة، ومسموح في حملة ثانية', () => {
  const w = world(); w.join('0501234567', 'aa'); bad(w.call('register', { name: 'سارة', phone: '+966501234567', handle: 'bb', branch: 'بريدة' }), /مسجل/);
  bad(w.call('register', { name: 'سارة', phone: '0509999999', handle: '@AA', branch: 'بريدة' }), /مسجل/);
  w.set('الحملات', 1, 'الحالة', 'متوقفة'); w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '', '', '', '']); assert(w.join('0501234567', 'aa')); });
t('فاتت المهلة: يتقيد وما يسجل مرة ثانية، والصورة تبقى إثبات', () => {
  const w = world(), k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.tick(49);
  bad(w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }), /^تعذّر استلام الرابط حالياً\. الرجاء التواصل مع فريق /); w.hourly(); w.hourly();
  assert.equal(w.sheets['المقيدين'].length, 2); assert.equal(w.files['fileA1.jpg'], 'saved'); const v = w.call('status', { token: k }).data; assert.equal(v.step, 'blocked'); assert.equal(v.code, '');
  w.set('الحملات', 1, 'الحالة', 'متوقفة'); w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '', '', '', '']);
  bad(w.call('register', { name: 'سارة', phone: '0501234567', handle: 'new', branch: 'بريدة' }), /^لا يمكن تسجيلك في هذه الحملة\. الرجاء التواصل مع فريق /); bad(w.call('register', { name: 'سارة', phone: '0508888888', handle: 'aa', branch: 'بريدة' }), /^لا يمكن تسجيلك في هذه الحملة\. الرجاء التواصل مع فريق /); });
t('الفيديو: يوزر ثاني، رابط غريب، مكرر، ومختصر', () => {
  const w = world(), k = w.join('0501234567', 'aa'), k2 = w.join('0501234568', 'bb'); [k, k2].forEach(token => w.call('claim', { token, ...here }));
  bad(w.call('video', { token: k, url: 'https://www.tiktok.com/@zz/video/1' }), /^الفيديو من حساب آخر غير المسجل$/); bad(w.call('video', { token: k, url: 'https://evil.com/@aa/video/1' }), /^رابط الفيديو من تيك توك مطلوب$/); bad(w.call('video', { token: k, url: '=HYPERLINK("x")' }), /^رابط الفيديو من تيك توك مطلوب$/);
  w.redirects['https://vt.tiktok.com/ZS1/'] = 'https://www.tiktok.com/@aa/video/7?_r=1'; assert.equal(w.call('video', { token: k, url: 'https://vt.tiktok.com/ZS1/' }).data.step, 'review');
  assert.equal(w.call('video', { token: k2, url: 'https://vt.tiktok.com/ZS2/' }).data.step, 'review'); assert.match(w.get(P, 2, 'ملاحظات'), /يجب التحقق من حساب الفيديو/); });
t('فيديو مرفوض يرجع يرسل غيره، وتحت المراجعة ما يتقيد', () => {
  const w = world(), k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' });
  w.set(P, 1, 'اعتماد الفيديو', 'مرفوض'); assert.equal(w.call('status', { token: k }).data.videoRejected, true); assert.equal(w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/2' }).data.step, 'review');
  w.tick(80); w.hourly(); assert.equal(w.sheets['المقيدين'].length, 1); });
t('مدخلات خبيثة وحملة منتهية', () => {
  const w = world(); w.call('register', { name: '=IMPORTXML("x")', phone: '0501234567', handle: 'aa', branch: 'بريدة', license: '+1' });
  assert.equal(w.get(P, 1, 'الاسم')[0], 'I'); bad(w.call('register', { name: 'سارة', phone: '123', handle: 'aa', branch: 'بريدة' }), /الجوال/); bad(w.call('register', { name: 'سارة', phone: '0501234568', handle: 'bb', branch: 'مقفل' }), /الفرع/);
  bad(w.call('constructor'), /غير معروف/); bad(w.call('hourly'), /غير معروف/); assert.deepEqual(w.call('info').data.branches, ['بريدة']); w.tick(24 * 20); assert.equal(w.call('info').data.open, false); });
const jwt = (uid, sig = 'good') => ['h', Buffer.from(JSON.stringify({ user_id: uid })).toString('base64url'), sig].join('.');
const S = v => ({ stringValue: v }), mods = (...m) => ({ modules: { arrayValue: { values: m.map(S) } } });
t('قسم الفريق: صاحب الصلاحية بس، والتوقيع المزور ينرفض', () => {
  const w = world(); w.join('0501234567', 'aa', false);
  w.docs = { 'roles/super000001': { role: S('super') }, 'roles/market0001': { role: S('supervisor'), empId: S('e1') }, 'employees/e1': mods('budget', 'advertisers'), 'roles/other00001': { role: S('supervisor'), empId: S('e2') }, 'employees/e2': mods('budget'), 'roles/branch0001': { role: S('branch') } };
  assert.equal(w.call('team_list', { idToken: jwt('super000001') }).data.people.length, 1); const l = w.call('team_list', { idToken: jwt('market0001') }).data; assert.equal(l.free, 2); assert(!JSON.stringify(l).includes(w.get(P, 1, 'المفتاح')));
  for (const idToken of [jwt('other00001'), jwt('branch0001'), jwt('super000001', 'fake'), jwt('../roles/x'), '', undefined]) for (const a of ['team_list', 'team_set', 'team_photo']) bad(w.call(a, { idToken, phone: '0501234567', what: 'accept' }), /صلاحية|تسجيل الدخول/);
  assert.equal(w.get(P, 1, 'الاعتماد'), 'بانتظار'); });
t('الفريق يعتمد ويشوف الصورة ويعتمد الفيديو، وما يتخطى الخطوات', () => {
  const w = world(), k = w.join('0501234567', 'aa', false), a = { idToken: jwt('super000001'), phone: '0501234567' }; w.docs = { 'roles/super000001': { role: S('super') } };
  bad(w.call('team_set', { ...a, what: 'video_ok' }), /تغيّرت/); assert.equal(w.call('team_set', { ...a, what: 'accept' }).data.step, 'arrive');
  w.ai = { logo: false }; bad(w.call('claim', { token: k, ...here }), /من فرع/); w.call('team_set', { ...a, what: 'skip_photo' }); assert.equal(w.call('claim', { token: k, ...here }).data.code, 'A1');
  assert.match(w.call('team_photo', a).data, /^data:image/); bad(w.call('team_set', { ...a, what: 'reject' }), /تغيّرت/);
  w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }); assert.equal(w.call('team_set', { ...a, what: 'video_ok' }).data.step, 'done'); });
t('التعهد انحذف، والواتساب من الشيت', () => { const i = world().call('info').data; assert.equal(i.wa, '966550000000'); assert(!('pledge' in i)); });
const next = (w, id = 'C2', name = 'ثانية') => { const c = w.sheets['الحملات']; c[c.length - 1][2] = 'متوقفة'; c.push([id, name, 'شغالة', '2026-12-31', '48', '', '', '', '', '']); };
t('مسجل من قبل: يرجع لطلبه، أو يكمل بحملة جديدة ببياناته بدون ما تنعرض', () => {
  const w = world(), me = { phone: '0501234567', handle: '@AA' }, k = w.join('0501234567', 'aa'); w.set(P, 1, 'رخصة موثوق', '77');
  assert.equal(w.call('login', me).data.token, k); bad(w.call('login', { ...me, handle: 'bb' }), /^لا يوجد تسجيل بهذا الرقم والحساب\. الرجاء التحقق منهما أو التسجيل من جديد\.$/); bad(w.call('register', { again: true, ...me, handle: 'bb', branch: 'بريدة' }), /^لا يوجد تسجيل بهذا الرقم والحساب\. الرجاء التحقق منهما أو التسجيل من جديد\.$/);
  next(w); bad(w.call('status', { token: k }), /LOGIN/); assert.deepEqual(w.call('login', me).data, { known: true });
  bad(w.call('register', { again: true, ...me, branch: '' }), /الفرع/); const r = w.call('register', { again: true, ...me, branch: 'بريدة' }).data;
  assert.equal(r.view.step, 'pending'); assert.equal(w.get(P, 2, 'الاسم'), 'سارة'); assert.equal(w.get(P, 2, 'رخصة موثوق'), '77'); assert.equal(w.call('login', me).data.token, r.token); });
t('أخذ الكود وانتهت الحملة: يرسل فيديوه عادي وما يتقيد', () => {
  for (const end of [w => w.set('الحملات', 1, 'الحالة', 'متوقفة'), next]) {
    const w = world(), k = w.join('0501234567', 'aa'), k2 = w.join('0501234568', 'bb'); w.call('claim', { token: k, ...here }); end(w);
    assert.equal(w.call('login', { phone: '0501234567', handle: 'aa' }).data.token, k); assert.equal(w.call('status', { token: k }).data.step, 'code'); assert.equal(w.call('claim', { token: k2, ...here }).ok, false);
    assert.equal(w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }).data.step, 'review'); w.tick(80); w.hourly(); assert.equal(w.sheets['المقيدين'].length, 1); } });
t('ورقة لكل حملة: بيانات المعلن ورابط تغطيته، بدون الكود، وتتحدث مع كل خطوة', () => {
  const w = world(), at = (tab, i, c) => w.sheets[tab][i][w.sheets[tab][0].indexOf(c)]; w.set('الحملات', 1, 'الاسم', 'رمضان/1');
  const k = w.join('0501234567', 'aa'), A = 'حملة رمضان 1'; w.join('0501234568', 'bb'); assert.equal(w.sheets[A].length, 3); assert.equal(at(A, 2, 'الحالة'), 'بانتظار الاعتماد');
  w.call('claim', { token: k, ...here }); assert.match(at(A, 1, 'الحالة'), /^استلم الكود، بانتظار الفيديو/); w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' });
  assert.equal(at(A, 1, 'رابط التغطية'), 'https://www.tiktok.com/@aa/video/1'); assert.equal(at(A, 1, 'الجوال'), '0501234567'); assert(!JSON.stringify(w.sheets[A]).includes('A1')); assert(!JSON.stringify(w.sheets[A]).includes(k));
  next(w, 'C2', 'رمضان/1'); w.join('0501234569', 'cc'); assert.equal(w.sheets['حملة رمضان 1 (C2)'].length, 2); assert.equal(w.sheets[A].length, 3);
  w.set('الحملات', 1, 'الاسم', 'شتاء'); w.hourly(); assert.equal(w.sheets['حملة شتاء'].length, 3); assert.equal(w.sheets[A].length, 2);
  w.set(P, 1, 'اعتماد الفيديو', 'معتمد'); w.hourly(); assert.equal(at('حملة شتاء', 1, 'الحالة'), 'مكتمل');
  const v = world(); v.tabsDown = true; const err = console.error; console.error = () => {}; const kv = v.join('0501234567', 'aa'); assert.equal(v.call('claim', { token: kv, ...here }).data.code, 'A1'); console.error = err; });
t('الفريق: كل الحملات للفلتر، والقرار يروح لحملة المعلن الصحيحة', () => {
  const w = world(), a = { idToken: jwt('super000001'), phone: '0501234567' }; w.docs = { 'roles/super000001': { role: S('super') } }; w.join('0501234567', 'aa', false); next(w); w.join('0501234567', 'aa', false);
  const l = w.call('team_list', a).data; assert.equal(l.current, 'C2'); assert.deepEqual(l.camps.map(c => c.id), ['C1', 'C2']); assert.deepEqual(l.people.map(p => p.camp), ['C1', 'C2']); assert.match(l.people[0].registered, /^2026-12/);
  assert.equal(w.call('team_set', { ...a, camp: 'C1', what: 'reject' }).data.step, 'rejected'); assert.equal(w.get(P, 2, 'الاعتماد'), 'بانتظار'); w.call('team_set', { ...a, what: 'accept' }); assert.equal(w.get(P, 2, 'الاعتماد'), 'معتمد'); bad(w.call('team_set', { ...a, camp: 'C9', what: 'accept' }), /غير موجود/); });
t('سجل دائم لكل معلن عبر الحملات، والاعتماد التلقائي للملتزم بس', () => {
  const w = world(), L = 'سجل المعلنين', c2 = auto => { w.set('الحملات', 1, 'الحالة', 'متوقفة'); w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '', '', '', auto]); };
  w.docs = { 'roles/super000001': { role: S('super') } };
  const [a, b] = [w.join('0501234567', 'aa'), w.join('0501234568', 'bb')]; w.join('0501234569', 'cc');
  [a, b].forEach(token => w.call('claim', { token, ...here })); w.call('video', { token: a, url: 'https://www.tiktok.com/@aa/video/1' }); w.set(P, 1, 'اعتماد الفيديو', 'معتمد'); w.tick(60); w.hourly();
  assert.equal(w.sheets[L].length, 4); assert.equal(w.get(L, 1, 'نسبة الالتزام'), '100%'); assert.equal(w.get(L, 2, 'نسبة الالتزام'), '0%'); assert.equal(w.get(L, 2, 'مقيد'), 'نعم'); assert.equal(w.get(L, 3, 'نسبة الالتزام'), 'غير متوفر');
  c2('نعم'); const reg = (phone, handle) => w.call('register', { name: 'سارة', phone, handle, branch: 'بريدة' }).data.view.step;
  assert.equal(reg('0501234567', 'aa'), 'arrive'); assert.equal(reg('0501234569', 'cc'), 'pending'); assert.equal(reg('0501234570', 'dd'), 'pending');
  const l = w.call('team_list', { idToken: jwt('super000001') }).data.people.filter(p => p.camp === 'C2'); assert.deepEqual(l.map(p => p.past), [{ codes: 1, videos: 1, missed: 0 }, { codes: 0, videos: 0, missed: 0 }, null]);
  w.hourly(); assert.equal(w.sheets[L].length, 5); assert.equal(w.get(L, 1, 'حملات سجل فيها'), '2');
  const v = world(); v.join('0501234567', 'aa'); v.call('claim', { token: v.sheets[P][1][v.sheets[P][0].indexOf('المفتاح')], ...here }); v.set(P, 1, 'اعتماد الفيديو', 'معتمد'); v.set('الحملات', 1, 'الحالة', 'متوقفة'); v.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '', '', '', '']);
  assert.equal(v.call('register', { name: 'سارة', phone: '0501234567', handle: 'aa', branch: 'بريدة' }).data.view.step, 'pending'); });
t('فحص الفيديو: صاحبه الحقيقي مو المكتوب في الرابط، والتلقائي لو يذكر رشف بس', () => {
  const link = 'https://www.tiktok.com/@aa/video/1', run = (o, auto = 'نعم', url = link) => { const w = world(), k = w.join('0501234567', 'aa'); w.set('الحملات', 1, 'اعتماد الفيديو تلقائي', auto); w.call('claim', { token: k, ...here }); if (o) w.page[1] = o; w.oembed['https://vt.tiktok.com/ZS9/'] = '1'; return [w.call('video', { token: k, url }), w]; };
  const good = { who: 'aa', desc: 'قهوة #رشف', views: 120 }, a = run(good);
  assert.equal(a[0].data.step, 'done'); assert.equal(a[0].data.level, 'ملتزم'); assert.equal(a[1].get(P, 1, 'المشاهدات'), '120'); assert.equal(run(good, '')[0].data.step, 'review'); assert.equal(run({ ...good, desc: 'قهوة' })[0].data.step, 'review');
  bad(run({ ...good, who: 'zz' })[0], /^الفيديو من حساب آخر غير المسجل$/); bad(run({ gone: true })[0], /^الفيديو غير ظاهر في تيك توك/); const [r, w] = run(null); assert.equal(r.data.step, 'review'); assert.match(w.get(P, 1, 'فحص الفيديو'), /ويجب مراجعته$/);
  const s = run(good, 'نعم', 'https://vt.tiktok.com/ZS9/'); assert.equal(s[0].data.step, 'done'); assert.equal(s[1].get(P, 1, 'رابط الفيديو'), link);
  s[1].page[1] = { ...good, views: 900 }; s[1].tick(2); s[1].hourly(); assert.equal(s[1].get(P, 1, 'المشاهدات'), '120'); s[1].tick(24); s[1].hourly(); assert.equal(s[1].get(P, 1, 'المشاهدات'), '900');
  s[1].page[1] = { gone: true }; s[1].tick(25); s[1].hourly(); assert.match(s[1].get(P, 1, 'فحص الفيديو'), /^الفيديو غير ظاهر في تيك توك/); assert.equal(s[1].get(P, 1, 'المشاهدات'), '900'); });
t('الولاء: الملتزم يسجل قبل غيره، واللي فوّت ما له مستوى', () => {
  const w = world(), k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.page[1] = { who: 'aa', desc: 'رشف' }; w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }); w.set(P, 1, 'اعتماد الفيديو', 'معتمد');
  w.set('الحملات', 1, 'الحالة', 'متوقفة'); w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '', '', '', '', '', '2026-12-24 9:00']);
  const reg = (phone, handle) => w.call('register', { name: 'سارة', phone, handle, branch: 'بريدة' }); bad(reg('0501234568', 'bb'), /الملتزمين.*2026-12-24 09:00/); assert.equal(reg('0501234567', 'aa').data.view.level, 'ملتزم');
  w.tick(24); assert.equal(reg('0501234568', 'bb').data.view.level, ''); });
t('كل براند برسائله وفحص وصفه، وقيمة BRAND الغلط توقف الصرف', () => {
  const w = world('rmima'), k = w.join('0501234567', 'aa'); w.ai = { logo: false, screen: false }; bad(w.call('claim', { token: k, ...here }), /من فرع آرميما/);
  w.ai = { logo: true, screen: false }; assert.equal(w.call('claim', { token: k, ...here }).data.code, 'A1');
  w.page['9'] = { who: 'aa', desc: 'تجربتي في ارميما', views: 1 }; w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/9' }); assert.match(w.get(P, 1, 'فحص الفيديو'), /والوصف يذكر آرميما/);
  const p = world('perk'), q = p.join('0501234567', 'bb'); p.call('claim', { token: q, ...here });
  p.page['8'] = { who: 'bb', desc: 'super perky', views: 1 }; p.call('video', { token: q, url: 'https://www.tiktok.com/@bb/video/8' }); assert.match(p.get(P, 1, 'فحص الفيديو'), /والوصف لا يذكر بيرك$/);
  bad(world('x').call('info'), /BRAND/); assert.equal(world('perk').call('info').data.brand, 'perk'); assert.equal(world().call('info').data.brand, 'rshaf');
});
t('اعتماد جماعي: كل واحد بنتيجته، والمستبعد والمعتمد من قبل ما يوقفون الباقي', () => {
  const w = world(), A = { idToken: jwt('super000001') }; bad(w.call('team_bulk', { ...A, what: 'accept', list: [] }), /تسجيل الدخول/); w.docs = { 'roles/super000001': { role: S('super') } };
  ['0501234567', '0501234568', '0501234569'].forEach((p, i) => w.join(p, 'u' + i + 'x', i === 2)); w.sheets['المقيدين'].push(['0501234568', '', 'سبب', '']);
  const list = ['0501234567', '0501234568', '0501234569', '0509999999'].map(phone => ({ camp: 'C1', phone }));
  const r = w.call('team_bulk', { ...A, what: 'accept', list }).data; assert.deepEqual(r.map(x => x.ok), [true, false, false, false]); assert.equal(r[0].person.step, 'arrive');
  assert.deepEqual([1, 2, 3].map(i => w.get(P, i, 'الاعتماد')), ['معتمد', 'بانتظار', 'معتمد']); bad(w.call('team_bulk', { ...A, what: 'reject', list }), /غير معروف/);
  assert.match(w.sheets['حملة حملة']?.[1]?.join() || JSON.stringify(w.sheets), /معتمد/);
  const l = w.sheets[P][0].pop(); assert.equal(l, 'آخر تبليغ'); assert.match(w.call('team_told', { ...A, camp: 'C1', phone: '0501234567' }).data, /^arrive 2026-12-23/); assert.equal(w.sheets[P][0][25], 'آخر تبليغ'); assert.match(w.call('team_list', A).data.people[0].told, /^arrive/);
  w.sheets[P][0][25] = 'عمود الفريق'; bad(w.call('team_told', { ...A, camp: 'C1', phone: '0501234567' }), /متغيّرة/); });
t('الاستبعاد بالجوال أو اليوزر، والمحاولة تنعد بدون بيانات جديدة، والرجوع ما يمسح السطر', () => {
  const w = world(), A = { idToken: jwt('super000001') }, B = 'المقيدين', reg = (phone, handle) => w.call('register', { name: 'سارة', phone, handle, branch: 'بريدة' }); w.docs = { 'roles/super000001': { role: S('super') } };
  w.sheets[B][0].length = 4; // شيت شغال من قبل
  const k = w.join('0501234567', 'aa.b'), one = w.call('team_ban', { ...A, list: [{ phone: '0501234567', handle: 'aa.b', reason: '=ما التزم' }] }).data; assert.deepEqual([one.added, one.already, one.bad], [1, 0, 0]);
  assert.equal(w.sheets[B][0].length, 7); assert.equal(w.get(B, 1, 'السبب'), 'ما التزم'); const v = w.call('status', { token: k }).data; assert.equal(v.step, 'blocked'); assert.match(v.text, /تجربتنا السابقة/);
  bad(reg('0507777777', '@AA.B'), /تجربتنا السابقة/); bad(reg('0501234567', 'new.one'), /تجربتنا السابقة/); assert.equal(w.get(B, 1, 'محاولات'), '2'); assert.ok(!JSON.stringify(w.sheets).includes('0507777777')); assert.ok(!JSON.stringify(w.sheets).includes('new.one'));
  let l = w.call('team_list', A).data; assert.equal(l.banned[0].tries, 2); assert.equal(l.people[0].ban, 'ما التزم'); assert.equal(l.people[0].step, 'blocked');
  const many = w.call('team_ban', { ...A, list: [{ handle: '@old_1', reason: 'من حملة قبل' }, { phone: '966 55 123 4567' }, { handle: 'old_1' }, { reason: 'بدون شي' }] }).data; assert.deepEqual([many.added, many.already, many.bad], [2, 1, 1]);
  bad(reg('0508888888', 'old_1'), /تجربتنا/); bad(reg('0551234567', 'zz_9'), /تجربتنا/);
  w.call('team_unban', { ...A, phone: '0501234567', handle: 'aa.b' }); assert.equal(w.sheets[B].length, 4); assert.ok(w.get(B, 1, 'انفك')); assert.equal(w.call('status', { token: k }).data.step, 'arrive'); bad(w.call('team_unban', { ...A, phone: '0501234567' }), /غير موجود/);
  assert.equal(w.call('team_ban', { ...A, list: [{ phone: '0501234567' }] }).data.added, 1);
  bad(w.call('team_ban', { list: [{ phone: '0501234567' }] }), /تسجيل الدخول/); });
t('اللي فوّت المهلة وانفك ما يرجع يتقيد لحاله، ورسالته القديمة ما تتغيّر', () => {
  const w = world(), A = { idToken: jwt('super000001') }, k = w.join('0501234567', 'aa'); w.docs = { 'roles/super000001': { role: S('super') } }; w.call('claim', { token: k, ...here }); w.tick(60); w.hourly();
  const v = w.call('status', { token: k }).data; assert.equal(v.step, 'blocked'); assert.equal(v.text, ''); w.call('team_unban', { ...A, phone: '0501234567', handle: 'aa' }); w.hourly(); assert.equal(w.call('status', { token: k }).data.step, 'late'); assert.equal(w.sheets['المقيدين'].length, 2); });
t('نصوص الرسايل: لازم الرابط، والفاضي يرجّع الأساسي', () => {
  const w = world(), A = { idToken: jwt('super000001') }; w.docs = { 'roles/super000001': { role: S('super') } };
  bad(w.call('team_text', { ...A, key: 'accept', text: 'هلا' }), /الرابط/); bad(w.call('team_text', { ...A, key: 'BRAND', text: 'x' }), /غير معروف/); bad(w.call('team_text', { ...A, key: 'refuse', text: 'س'.repeat(701) }), /طويل/);
  w.call('team_text', { ...A, key: 'refuse', text: 'غير مخول للمشاركة بهذه الحملة' }); w.sheets['المقيدين'].push(['', 'aa', 'سبب', '']); bad(w.call('register', { name: 'سارة', phone: '0501234567', handle: 'aa', branch: 'بريدة' }), /غير مخول/);
  assert.match(w.call('team_text', { ...A, key: 'refuse', text: '' }).data, /تجربتنا/); });
t('فحص المسافة قبل الكاميرا', () => {
  const w = world(), k = w.join('0501234567', 'aa', false); bad(w.call('near', { token: k, ...here }), /^لم يُعتمد طلبك بعد$/); w.set(P, 1, 'الاعتماد', 'معتمد'); assert.equal(w.call('near', { token: k, ...here }).data.away, 0); bad(w.call('near', { token: k, ...here, lat: 26.4 }), /بعيد عن الفرع/); bad(w.call('near', {}), /LOGIN/); assert.equal(w.get('الأكواد', 2, 'الجوال'), ''); });
t('سطر مكتوب باليد في الشيت: يوزر وسبب بس يكفي، والسبب ما يرجع للمعلن من أي طلب', () => {
  const w = world(), k = w.join('0501234567', 'aa'), B = 'المقيدين', why = 'سبب سري للإدارة'; w.sheets[B][0].length = 4;
  w.sheets[B].push(['', '@AA', why], ['', 'https://www.tiktok.com/@old.one?lang=ar', why], ['', 'اسم عربي', why]);
  const me = { phone: '0501234567', handle: 'aa' }, all = [['info'], ['register', { name: 'سارة', phone: '0509999999', handle: 'Old.One', branch: 'بريدة' }], ['register', { ...me, again: true, branch: 'بريدة' }], ['login', me], ['status', { token: k }], ['claim', { token: k, ...here }], ['near', { token: k, ...here }], ['video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }]].map(([a, d]) => w.call(a, d));
  all.forEach(r => assert.ok(!JSON.stringify(r).includes('سري'), JSON.stringify(r))); bad(all[1], /تجربتنا السابقة/); assert.equal(all[4].data.step, 'blocked'); assert.equal(all[5].ok, false);
  w.docs = { 'roles/super000001': { role: S('super') } }; const l = w.call('team_list', { idToken: jwt('super000001') }).data; assert.deepEqual(l.banned.map(b => b.bad), [false, false, true]); assert.equal(l.banned[1].tries, 1); });
t('تعديل البيانات قبل الاعتماد: نفس الطلب، بدون تكرار، ومقفول بعده', () => {
  const w = world(), k = w.join('0501234567', 'aa', false); w.join('0501234568', 'bb', false); w.sheets['المقيدين'].push(['', 'zz', 'س', '']);
  assert.equal(w.call('edit', { token: k, name: 'نورة', phone: '', handle: '@AAA', branch: '' }).data.name, 'نورة'); assert.equal(w.sheets[P].length, 3); assert.equal(w.get(P, 1, 'اليوزر'), 'aaa'); assert.equal(w.get(P, 1, 'الجوال'), '0501234567');
  bad(w.call('edit', { token: k, phone: '0501234568' }), /مسجل من قبل/); bad(w.call('edit', { token: k, handle: 'zz' }), /تجربتنا/); bad(w.call('edit', { token: k, phone: '12' }), /غير صحيح/); bad(w.call('edit', { token: k, branch: 'مقفل' }), /الفرع/); bad(w.call('edit', { token: 'x' }), /LOGIN/);
  w.set(P, 1, 'الاعتماد', 'معتمد'); bad(w.call('edit', { token: k, name: 'هند' }), /^تمت مراجعة طلبك، ولا يمكن تعديله من هنا\./); assert.equal(w.get(P, 1, 'الاسم'), 'نورة'); });
t('كذا حملة شغالة مع بعض: كل رابط لحملته، والقديم يفتح، وما يختلطون', () => {
  const w = world(), C = w.sheets['الحملات'], a = { idToken: jwt('super000001') }; w.docs = { 'roles/super000001': { role: S('super') } };
  C.push(['C2', 'شتاء رشف', 'شغالة', '2026-12-30', '24', '', '', '', '', ''], ['C3', 'العيد', 'شغالة', '20/12/2026', '', '', '', '', '', ''], ['C4', 'موقفة', 'متوقفة', '', '', '', '', '', '', ''], ['C5', '', 'شغالة', '', '', '', '', '', '', '']);
  const info = camp => w.call('info', camp === undefined ? {} : { camp }).data, pick = o => [o.open, o.name, o.state, o.last];
  assert.deepEqual(pick(info()), [true, 'حملة', 'on', '2026-12-31']); assert.deepEqual(pick(info('C2')), [true, 'شتاء رشف', 'on', '2026-12-30']); assert.equal(info('C2').hours, 24); assert.deepEqual(pick(info('C3')), [false, 'العيد', 'ended', '2026-12-20']);
  assert.deepEqual(pick(info('C4')), [false, 'موقفة', 'stopped', '']); assert.deepEqual(pick(info('C5')), [true, 'C5', 'on', '']); assert.deepEqual(pick(info('=x')), [false, '', 'unknown', '']); assert.deepEqual(info('C3').branches, []);
  const reg = (camp, phone, handle) => w.call('register', { name: 'سارة', phone, handle, branch: 'بريدة', camp });
  const r2 = reg('C2', '0501234567', 'aa').data; assert.equal(r2.view.camp, 'C2'); assert.equal(r2.view.campName, 'شتاء رشف'); assert.equal(w.get(P, 1, 'رقم الحملة'), 'C2'); assert.equal(reg(undefined, '0501234568', 'bb').data.view.camp, 'C1');
  bad(reg('C3', '0501234569', 'cc'), /مقفل/); bad(reg('C9', '0501234569', 'cc'), /مقفل/); bad(reg('C2', '0501234567', 'aa'), /مسجل/); const r1 = reg('C1', '0501234567', 'aa').data; assert.equal(r1.view.camp, 'C1');
  assert.equal(w.call('status', { token: r2.token }).data.camp, 'C2'); assert.equal(w.call('status', { token: r1.token }).data.camp, 'C1');
  assert.equal(w.call('login', { phone: '0501234567', handle: 'aa', camp: 'C2' }).data.token, r2.token); assert.equal(w.call('login', { phone: '0501234567', handle: 'aa' }).data.token, r1.token);
  const only2 = reg('C2', '0501234570', 'dd').data; assert.equal(w.call('login', { phone: '0501234570', handle: 'dd' }).data.token, only2.token); assert.deepEqual(w.call('login', { phone: '0501234570', handle: 'dd', camp: 'C1' }).data, { known: true });
  w.set(P, 1, 'الاعتماد', 'معتمد'); const k = w.call('claim', { token: r2.token, ...here }).data; assert.equal(k.deadline, '2026-12-24 12:00'); assert.equal(w.get('الأكواد', 2, 'رقم الحملة'), 'C2');
  const l = w.call('team_list', a).data; assert.deepEqual(l.camps.map(c => c.state), ['on', 'on', 'ended', 'stopped', 'on']); assert.equal(l.camps[2].last, '2026-12-20'); assert.equal(l.current, 'C1');
  bad(w.call('team_camp', { camp: 'C2', name: 'س س' }), /تسجيل الدخول/); bad(w.call('team_camp', { ...a, camp: 'C2', name: 'العيد' }), /بنفس الاسم/); bad(w.call('team_camp', { ...a, camp: 'C9', name: 'جديد' }), /غير موجودة/); bad(w.call('team_camp', { ...a, camp: 'C2', name: ' ' }), /كتابة/);
  assert.equal(w.call('team_camp', { ...a, camp: 'C2', name: '=شتاء 2027' }).data[1].name, 'شتاء 2027'); assert.equal(info('C2').name, 'شتاء 2027'); assert.ok(w.sheets['حملة شتاء 2027']); assert.equal(w.call('status', { token: r2.token }).data.campName, 'شتاء 2027'); });
t('تغيير الفرع: المعلن قبل الاعتماد، والفريق لين ياخذ الكود، ثم يقفل', () => {
  const w = world(), a = { idToken: jwt('super000001') }, me = { phone: '0501234567', camp: 'C1' }, far = { lat: 26.5, lng: 43.5 }; w.docs = { 'roles/super000001': { role: S('super') } }; w.sheets['الفروع'].push(['الرس', '26.5', '43.5', '150', 'نعم']);
  const k = w.join('0501234567', 'aa', false); bad(w.call('register', { name: 'س س', phone: '0501234567', handle: 'aa', branch: 'الرس' }), /مسجل من قبل/); const back = w.call('login', { phone: '0501234567', handle: 'aa' }).data; assert.equal(back.token, k); assert.equal(back.view.branch, 'بريدة');
  assert.equal(w.call('edit', { token: k, branch: 'الرس' }).data.branch, 'الرس'); assert.equal(w.sheets[P].length, 2); assert.deepEqual(w.call('team_list', a).data.branches, ['بريدة', 'الرس']);
  assert.equal(w.call('team_set', { ...a, ...me, what: 'branch', branch: 'بريدة' }).data.step, 'pending'); w.call('team_set', { ...a, ...me, what: 'accept' }); w.call('team_told', { ...a, ...me });
  bad(w.call('edit', { token: k, branch: 'الرس' }), /الرجاء التواصل مع فريق /); bad(w.call('team_set', { ...me, what: 'branch', branch: 'الرس' }), /تسجيل الدخول/); bad(w.call('team_set', { ...a, ...me, what: 'branch', branch: 'مقفل' }), /اختيار الفرع/); bad(w.call('team_set', { ...a, ...me, what: 'branch' }), /اختيار الفرع/); assert.equal(w.get(P, 1, 'الفرع'), 'بريدة');
  const r = w.call('team_set', { ...a, ...me, what: 'branch', branch: 'الرس' }).data; assert.deepEqual([r.branch, r.step, r.told], ['الرس', 'arrive', '']); assert.equal(w.call('status', { token: k }).data.branch, 'الرس');
  bad(w.call('claim', { token: k, ...here }), /بعيد/); assert.equal(w.call('claim', { token: k, ...here, ...far }).data.code, 'A1'); bad(w.call('team_set', { ...a, ...me, what: 'branch', branch: 'بريدة' }), /تغيّرت/); assert.equal(w.get(P, 1, 'الفرع'), 'الرس'); });
t('المسجل من قبل يطلب فرع ثاني: فرعه المعتمد يبقى، والفريق يوافق أو يرفض، وتنبيه واحد لكل طلب', () => {
  const w = world(), a = { idToken: jwt('super000001') }, me = { phone: '0501234567', camp: 'C1' }, far = { lat: 26.5, lng: 43.5 }, Q = 'طلب تغيير الفرع'; w.docs = { 'roles/super000001': { role: S('super') } };
  w.sheets['الفروع'].push(['الرس', '26.5', '43.5', '150', 'نعم'], ['عنيزة', '26.1', '43.9', '150', 'نعم']); const k = w.join('0501234567', 'aa'), mv = branch => w.call('move', { token: k, branch }), news = () => w.call('team_alerts', a).data.news, rev = () => w.call('team_list', a).data.people[0].rev, set = (what, o) => w.call('team_set', { ...a, ...me, what, ...o });
  assert.equal(w.call('info').data.move, true); assert.deepEqual(news(), []); bad(w.call('team_alerts'), /تسجيل الدخول/); bad(w.call('move', { branch: 'الرس' }), /LOGIN/); bad(mv('مقفل'), /^الرجاء اختيار الفرع$/);
  const v = mv('الرس').data; assert.deepEqual([v.branch, v.want, v.step], ['بريدة', 'الرس', 'arrive']); assert.equal(w.sheets[P][0][26], Q); assert.equal(w.cols[P], 27);
  const one = news(); assert.equal(one.length, 1); assert.deepEqual([one[0].kind, one[0].from, one[0].branch], ['move', 'بريدة', 'الرس']); assert.ok(!/0501234567/.test(JSON.stringify(one)) && !JSON.stringify(one).includes(k));
  w.tick(1); mv('عنيزة'); assert.equal(news()[0].id, one[0].id); assert.equal(news()[0].branch, 'عنيزة'); // بدّل رأيه قبل الرد: نفس التنبيه
  let p = w.call('team_list', a).data.people[0]; assert.deepEqual([p.step, p.branch, p.move.to, p.alert], ['arrive', 'بريدة', 'عنيزة', one[0].id]); assert.match(p.notes, /من «بريدة» إلى «عنيزة»/);
  bad(w.call('claim', { token: k, ...here, ...far }), /بعيد/); assert.equal(w.call('near', { token: k, ...here }).ok, true); // الموقع على المعتمد
  bad(set('move_ok', { rev: 'x' }), /تغيّرت/); bad(set('move_ok'), /تغيّرت/); bad(set('branch', { branch: 'الرس' }), /تغيّرت/); bad(set('branch', { branch: 'الرس', rev: 'x' }), /تغيّرت/); { const r0 = rev(); mv('الرس'); bad(set('move_ok', { rev: r0 }), /تغيّرت/); mv('عنيزة'); } bad(set('accept'), /تغيّرت/); bad(set('reject'), /تغيّرت/); // شاشة قديمة ما تعتمد ولا تلغي شي ما طلع لها
  assert.equal(w.call('team_bulk', { ...a, what: 'accept', list: [me] }).data[0].ok, false); assert.equal(w.get(P, 1, 'الفرع'), 'بريدة');
  w.call('team_told', { ...a, ...me }); p = set('move_ok', { rev: rev() }).data; assert.deepEqual([p.step, p.branch, p.move, p.told], ['arrive', 'عنيزة', null, '']); assert.deepEqual(news(), []); assert.equal(w.get(P, 1, Q), '');
  w.tick(0.01); mv('الرس'); assert.notEqual(news()[0].id, one[0].id); p = set('move_no', { rev: rev() }).data; assert.deepEqual([p.step, p.branch], ['arrive', 'عنيزة']); assert.equal(w.get(P, 1, 'الاعتماد'), 'معتمد');
  assert.equal(w.call('status', { token: k }).data.refused, 'الرس'); bad(mv('الرس'), /^لم يوافق الفريق على تغيير فرعك إلى /); bad(set('move_no', { rev: rev() }), /تغيّرت/);
  mv('بريدة'); assert.match(JSON.stringify(w.sheets), /ويطلب تغيير الفرع إلى بريدة/); w.set(P, 1, 'الفرع', 'الرس'); assert.equal(w.call('status', { token: k }).data.want, ''); assert.deepEqual(news(), []); w.set(P, 1, 'الفرع', 'عنيزة'); // الفريق غيّره بيده فالطلب يسقط
  assert.equal(w.call('claim', { token: k, ...here, lat: 26.1, lng: 43.9 }).data.code, 'A1'); assert.equal(w.get(P, 1, Q), ''); assert.deepEqual(news(), []); bad(mv('الرس'), /كود واحد/); assert.equal(w.get('الأكواد', 3, 'الجوال'), ''); });
t('طلب الفرع قبل الاعتماد وفي حملة جديدة، والتكرار يوقف، والصف الناقص ما يعطّل', () => {
  const w = world(), a = { idToken: jwt('super000001') }, news = (x = w) => x.call('team_alerts', a).data.news; w.docs = { 'roles/super000001': { role: S('super') } }; w.sheets['الفروع'].push(['الرس', '26.5', '43.5', '150', 'نعم'], ['عنيزة', '26.1', '43.9', '150', 'نعم']);
  const k = w.join('0501234567', 'aa', false), mv = (branch, token = k) => w.call('move', { token, branch }); assert.deepEqual(news(), []); assert.equal(mv('الرس').data.branch, 'الرس'); const id = news()[0].id; assert.equal(news()[0].kind, 'self'); w.tick(1); assert.equal(mv('عنيزة').data.branch, 'عنيزة'); w.call('edit', { token: k, branch: 'بريدة' }); assert.deepEqual([news()[0].id, news()[0].branch], [id, 'بريدة']);
  const r1 = w.call('team_list', a).data.people[0].rev; w.call('edit', { token: k, name: 'نورة' }); bad(w.call('team_set', { ...a, phone: '0501234567', what: 'accept', rev: r1 }), /تغيّرت/); assert.equal(w.call('team_bulk', { ...a, what: 'accept', list: [{ camp: 'C1', phone: '0501234567', rev: r1 }] }).data[0].ok, false);
  const k2 = w.join('0501234568', 'bb'); for (let i = 0; i < 3; i++) { mv('الرس', k2); mv('بريدة', k2); } assert.match(mv('الرس', k2).error, /محاولات كثيرة/); assert.equal(w.get(P, 2, 'الفرع'), 'بريدة'); w.tick(7); assert.equal(mv('الرس', k2).ok, true);
  const x = world(); x.docs = w.docs; x.sheets['الفروع'].push(['الرس', '26.5', '43.5', '150', 'نعم']); x.join('0501234567', 'aa'); next(x); const again = x.call('register', { again: true, phone: '0501234567', handle: 'aa', branch: 'بريدة' }).data; assert.equal(again.view.step, 'pending');
  const n1 = news(x); assert.deepEqual([n1.length, n1[0].kind], [1, 'again']); x.tick(1); x.call('move', { token: again.token, branch: 'الرس' }); assert.deepEqual([news(x).length, news(x)[0].id], [1, n1[0].id]); // تسجيل واحد = تنبيه واحد
  next(x, 'C3', 'ثالثة'); x.call('register', { name: 'غيره', phone: '0501234567', handle: 'other', branch: 'بريدة' }); assert.deepEqual(news(x), []); // رقم غيره بيوزر ثاني ما ينكتب «معلن سابق»
  x.set(P, 3, 'اليوزر', 'aa'); x.set(P, 3, 'وقت التسجيل', '28/12/2026'); assert.equal(news(x)[0].at, ''); x.set(P, 3, 'وقت التسجيل', ''); x.set(P, 3, 'المفتاح', ''); assert.equal(news(x)[0].at, '');
  x.sheets['المقيدين'].push(['0501234567', '', 'سبب', '']); assert.deepEqual(news(x), []); bad(x.call('move', { token: again.token, branch: 'الرس' }), /LOGIN/); });
t('قائمة الفريق والجرس ما يفتحون الشيت لكل معلن', () => {
  const w = world(), a = { idToken: jwt('super000001') }; w.docs = { 'roles/super000001': { role: S('super') } }; for (let i = 0; i < 60; i++) w.join('05012345' + String(10 + i), 'u_' + i, false);
  for (const act of ['team_list', 'team_alerts']) { w.opens = 0; w.call(act, a); assert.ok(w.opens < 12, act + ' ' + w.opens); } });
t('شيت رشف بعناوينه القديمة: التبليغ وطلب الفرع يشتغلون، وعمود الفريق ما ينكتب فوقه', () => {
  const w = world(), a = { idToken: jwt('super000001') }, H = w.sheets[P][0]; w.docs = { 'roles/super000001': { role: S('super') } }; H[8] = 'وقت التعهد'; H[21] = 'نص التعهد'; w.sheets['الفروع'].push(['الرس', '26.5', '43.5', '150', 'نعم']);
  const k = w.join('0501234567', 'aa'); assert.match(w.call('team_told', { ...a, phone: '0501234567' }).data, /^arrive/); assert.equal(H[8], 'وقت التعهد'); assert.equal(w.call('move', { token: k, branch: 'الرس' }).data.want, 'الرس'); assert.equal(w.sheets[P][0][8], 'وقت التعهد');
  const v = world(); v.docs = w.docs; v.sheets['الفروع'].push(['الرس', '26.5', '43.5', '150', 'نعم']); v.cols[P] = 27; v.sheets[P][0][26] = 'عمود الفريق'; const q = v.join('0501234567', 'aa'); v.sheets[P][1][26] = 'كلام الفريق'; assert.match(v.call('team_told', { ...a, phone: '0501234567' }).data, /^arrive/); v.sheets[P][0][26] = ''; bad(v.call('move', { token: q, branch: 'الرس' }), /الرجاء التواصل مع فريق /); v.sheets[P][0][26] = 'عمود الفريق'; const r = v.call('move', { token: q, branch: 'الرس' }); bad(r, /^تعذّر استلام طلبك حالياً\. الرجاء التواصل مع فريق رشف\.$/); assert.ok(!/عمود الفريق/.test(r.error));
  v.call('team_set', { ...a, phone: '0501234567', what: 'branch', branch: 'الرس' }); v.call('claim', { token: q, ...here, lat: 26.5, lng: 43.5 }); assert.equal(v.sheets[P][1][26], 'كلام الفريق'); });
t('حملتين شغالة سوا: التنبيه للتسجيل الأحدث بس، والتراجع يشتغل لو توقف فرعه، والملاحظات ما تنمسح مع الكود', () => {
  const w = world(), a = { idToken: jwt('super000001') }; w.docs = { 'roles/super000001': { role: S('super') } }; w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '', '', '', '', '', '']); w.sheets['الفروع'].push(['الرس', '26.5', '43.5', '150', 'نعم']);
  for (const camp of ['C1', 'C2']) w.call('register', { name: 'سارة', phone: '0501234567', handle: 'aa', branch: 'بريدة', camp }); const l = w.call('team_alerts', a).data.news; assert.deepEqual(l.map(x => x.camp), ['C2']);
  const k = w.join('0501234568', 'bb'); w.call('move', { token: k, branch: 'الرس' }); w.set('الفروع', 1, 'مشارك', 'لا'); assert.equal(w.call('move', { token: k, branch: 'بريدة' }).data.want, ''); w.set('الفروع', 1, 'مشارك', 'نعم'); w.set(P, 3, 'ملاحظات', 'كلام الفريق'); assert.equal(w.call('claim', { token: k, ...here }).ok, true); assert.equal(w.get(P, 3, 'ملاحظات'), 'كلام الفريق');
  for (let i = 0; i < 9; i++) w.call('login', { phone: '0501112223', handle: 'zz' }); bad(w.call('login', { phone: '0501112223', handle: 'zz' }), /محاولات كثيرة/); w.tick(1); bad(w.call('login', { phone: '0501112223', handle: 'zz' }), /^لا يوجد تسجيل بهذا الرقم والحساب\. الرجاء التحقق منهما أو التسجيل من جديد\.$/); });
t('انتهت الحملة وفيديوه تحت المراجعة: يشوف طلبه ويدخل له، واللي ما أخذ كود تبقى صفحته مقفلة', () => {
  const w = world(), me = { phone: '0501234567', handle: 'aa' }, k = w.join(me.phone, me.handle), k2 = w.join('0501234568', 'bb');
  w.call('claim', { token: k, ...here }); w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }); w.tick(24 * 9);
  assert.equal(w.call('status', { token: k }).data.step, 'review'); assert.equal(w.call('login', me).data.token, k);
  w.set(P, 1, 'اعتماد الفيديو', 'معتمد'); assert.equal(w.call('status', { token: k }).data.step, 'done');
  bad(w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/2' }), /تعذّر استلام الرابط/); bad(w.call('edit', { token: k, name: 'اسم ثاني' }), /تمت مراجعة طلبك/); bad(w.call('move', { token: k, branch: 'بريدة' }), /صدر كودك/);
  bad(w.call('status', { token: k2 }), /LOGIN/); bad(w.call('claim', { token: k2, ...here }), /LOGIN/); bad(w.call('login', { phone: '0501234568', handle: 'bb' }), /لا توجد حملة نشطة/);
  w.sheets['الحملات'].push(['C2', 'ثانية', 'شغالة', '', '', '', '', '', '', '']); assert.deepEqual(w.call('login', me).data, { known: true }); });
t('فيديو وصل في وقته وانرفض بعد المهلة: 24 ساعة يرسل غيره مرة وحدة، من النظام أو من الشيت', () => {
  const a = { idToken: jwt('super000001'), phone: '0501234567' };
  // من نظام التشغيل: المهلة تتجدد لحظتها
  let w = world(), k = w.join('0501234567', 'aa'); w.docs = { 'roles/super000001': { role: S('super') } };
  w.call('claim', { token: k, ...here }); w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }); w.tick(50);
  assert.equal(w.call('team_set', { ...a, what: 'video_no' }).data.step, 'code'); assert.equal(w.get(P, 1, 'مهلة الفيديو'), '2026-12-26 14:00'); assert.match(w.get(P, 1, 'ملاحظات'), /مهلة إضافية بعد رفض الفيديو/);
  w.hourly(); assert.equal(w.sheets['المقيدين'].length, 1); const v = w.call('status', { token: k }).data; assert.equal(v.step, 'code'); assert.equal(v.videoRejected, true);
  assert.equal(w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/2' }).data.step, 'review'); w.tick(30);
  assert.equal(w.call('team_set', { ...a, what: 'video_no' }).data.step, 'late'); w.hourly(); assert.equal(w.sheets['المقيدين'].length, 2);
  // الفريق رفض من الشيت: المراجعة كل ساعة تعطيه المهلة بدل ما تقيده
  w = world(); k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }); w.tick(50);
  w.set(P, 1, 'اعتماد الفيديو', 'مرفوض'); w.hourly(); assert.equal(w.sheets['المقيدين'].length, 1); assert.equal(w.call('status', { token: k }).data.step, 'code');
  w.tick(25); w.hourly(); assert.equal(w.sheets['المقيدين'].length, 2); assert.equal(w.call('status', { token: k }).data.step, 'blocked');
  // الرفض قبل المهلة ما يغيّرها، واللي ما أرسل فيديو أصلاً يتقيد مثل قبل
  w = world(); k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.call('video', { token: k, url: 'https://www.tiktok.com/@aa/video/1' }); w.tick(10);
  w.set(P, 1, 'اعتماد الفيديو', 'مرفوض'); w.hourly(); assert.equal(w.get(P, 1, 'مهلة الفيديو'), '2026-12-25 12:00');
  w = world(); k = w.join('0501234567', 'aa'); w.call('claim', { token: k, ...here }); w.tick(50); w.hourly(); assert.equal(w.sheets['المقيدين'].length, 2); });
console.log(n + ' اختبار نجح');
