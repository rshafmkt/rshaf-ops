// إشعارات الجوال: node tests/push.test.mjs — التشفير ضد مثال RFC 8291، التوقيع، ومين ينبَّه. بدون شبكة
import fs from 'fs'; import vm from 'vm'; import crypto from 'crypto'; import assert from 'assert';
const sg = b => [...b].map(x => x > 127 ? x - 256 : x), B = a => Buffer.from(a.map ? a.map(x => x & 255) : a);
const cache = new Map(), props = new Map();
const ctx = { console, BigInt, JSON, Date, Math,
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, getUuid: () => crypto.randomUUID(), sleep() {}, newBlob: s => ({ getBytes: () => sg(typeof s === 'string' ? Buffer.from(s) : B(s)), getDataAsString: () => B(s).toString() }),
    computeDigest: (_, a) => sg(crypto.createHash('sha256').update(B(a)).digest()), computeHmacSha256Signature: (v, k) => sg(crypto.createHmac('sha256', B(k)).update(B(v)).digest()),
    base64EncodeWebSafe: a => B(a).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), base64DecodeWebSafe: s => sg(Buffer.from(s, 'base64url')) },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) || null, put: (k, v) => cache.set(k, v) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) || null, setProperty: (k, v) => props.set(k, v) }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL('../RshafOpsSync.gs', import.meta.url), 'utf8'), ctx);
const u = s => ctx.unb64u_(s), J = x => JSON.parse(JSON.stringify(x));
// محرّر Apps Script يرفض صيغة الأرقام الكبيرة المباشرة (مثل 3n) فما ينحفظ السكربت
assert(!/[^\w.](0x[0-9a-f]+|\d+)n\b/.test(fs.readFileSync(new URL('../RshafOpsSync.gs', import.meta.url), 'utf8')), 'BigInt literal');
// RFC 8291 §5 / Appendix A
const pt = 'When I grow up, I want to be a watermelon';
const body = ctx.webPushEncrypt_([...Buffer.from(pt)], u('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'), u('BTBZMqHH6r4Tts7J_aSIgg'),
  ctx.bytes2big_(u('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw')), u('DGv6ra1nlYgDCS1FRnbzlw'));
assert.equal(ctx.b64u_(body), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
// أطوال مختلفة بالعربي: يفكها طرف مستقل (node crypto)
for (const n of [1, 15, 16, 17, 200]) {
  const e = crypto.createECDH('prime256v1'); e.generateKeys(); const auth = crypto.randomBytes(16), m = Buffer.from('ر'.repeat(n));
  const o = Buffer.from(ctx.webPushEncrypt_([...m], [...e.getPublicKey()], [...auth], ctx.randScalar_(), [...crypto.randomBytes(16)]));
  const salt = o.subarray(0, 16), as = o.subarray(21, 86), c = o.subarray(86);
  const hk = (ikm, s, info, l) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, l));
  const ikm = hk(e.computeSecret(as), auth, Buffer.concat([Buffer.from('WebPush: info\0'), e.getPublicKey(), as]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', hk(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hk(ikm, salt, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(c.subarray(-16));
  assert.equal(Buffer.concat([d.update(c.subarray(0, -16)), d.final()]).toString(), m.toString() + '\x02');
}
// VAPID: التوقيع يتحقق بالمفتاح العام
for (let i = 0; i < 5; i++) {
  cache.clear(); const k = ctx.randScalar_(), v = ctx.vapid_('https://web.push.apple.com', k), [, t, pub] = /^vapid t=(.+), k=(.+)$/.exec(v), [h, p, s] = t.split('.'), P = Buffer.from(pub, 'base64url');
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: P.subarray(1, 33).toString('base64url'), y: P.subarray(33).toString('base64url') }, format: 'jwk' });
  assert(crypto.verify('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  const c = JSON.parse(Buffer.from(p, 'base64url')); assert.equal(c.aud, 'https://web.push.apple.com'); assert(c.exp - Date.now() / 1000 < 86400);
}
assert.equal(ctx.pushSend_({ endpoint: 'https://evil.example/x' }, {}), 410); assert.equal(ctx.pushSend_({ endpoint: 'https://evil.example/?x=https://fcm.googleapis.com/' }, {}), 410);
// مين ينبَّه
const now = Date.now(), at = new Date(now - 1000).toISOString(), old = new Date(now - 36e5).toISOString();
const plan = (c, d, me) => J(ctx.pushPlan_(c, d, me, now)).map(x => [x.to.join(), x.title]), one = (c, d, me) => plan(c, d, me)[0]?.join('|');
const msg = { type: 'dm', members: ['A', 'B'], lastBy: 'A', lastByName: 'سارة', lastAt: at, lastText: 'سر' };
assert.equal(one('chats', msg, 'A'), 'A,B|رسالة جديدة من سارة'); assert(!JSON.stringify(J(ctx.pushPlan_('chats', msg, 'A', now))).includes('سر"'));
assert.equal(plan('chats', msg, 'B').length, 0); assert.equal(plan('chats', { ...msg, lastAt: old }, 'A').length, 0);
const tt = (st, act, o = {}) => ({ title: 'ت', status: st, dept: 'mkt', assigneeId: 'F', log: [{ by: 'super', at, act }], ...o });
assert.equal(one('teamTasks', tt('new', 'create'), 'admin'), 'F|أُسندت لك مهمة جديدة'); assert.equal(one('teamTasks', tt('fix', 'fix'), 'admin'), 'F|أُعيدت إليك مهمة للتعديل');
assert.equal(one('teamTasks', tt('review', 'submit', { log: [{ by: 'F', at, act: 'submit' }] }), 'F'), 'headoradmin:mkt:F|مهمة بانتظار اعتمادك'); assert.equal(plan('teamTasks', tt('new', 'create'), 'F').length, 0);
const rq = (st, o = {}) => ({ no: 1, title: 'ط', status: st, requesterId: 'H', chain: [{ who: 'S' }], step: 0, executor: { who: 'dept:mkt' }, log: [{ by: 'admin', at, act: 'x' }], ...o });
assert.deepEqual(plan('requests', rq('in_progress'), 'admin'), [['dept:mkt', 'طلب بانتظار تنفيذك'], ['H', 'طلبك انتقل للتنفيذ']]);
assert.deepEqual(plan('requests', rq('rejected'), 'admin'), [['H', 'تم رفض طلبك']]); assert.deepEqual(plan('requests', rq('done', { confirmBy: 'S' }), 'admin'), [['S', 'طلب بانتظار تأكيد الإغلاق'], ['H', 'تم تنفيذ طلبك']]);
assert.deepEqual(plan('requests', rq('pending', { cmtUnread: ['H'], log: [{ by: 'admin', at, act: '💬 تعليق' }] }), 'admin'), [['H', 'تعليق جديد على طلب']]);
assert.equal(one('complaints', { status: 'new', urg: 'urgent', assigneeId: 'S', log: [{ by: 'H', at }] }, 'H'), 'oradmin:S|شكوى عاجلة مسندة لك'); assert.equal(one('complaints', { status: 'resolved', byId: 'H', log: [{ by: 'S', at }] }, 'S'), 'H|تم حل الشكوى');
assert.equal(one('tasks', { status: 'pending', empId: 'S', createdBy: 'admin', createdAt: at, title: 'م' }, 'admin'), 'S|مهمة جديدة'); assert.equal(one('tasks', { status: 'pending_approval', empId: 'S', log: [{ by: 'S', at, st: 'pending_approval' }] }, 'S'), 'admin|مهمة بانتظار اعتمادك');
// تنبيه المهام الفايتة: السجل اليومي صغير، والصيغة القديمة تتحوّل وما تنعاد تنبيهاتها
{ const ids = Array.from({ length: 400 }, (_, i) => 'sched' + i + '_br_1730000000000_2026-12-23'), day = 'opsAlerted_2026-12-23', out = []; let miss = ids.slice(0, 390);
  props.set('WA_BRIDGE_KEY', 'k'); props.set(day, JSON.stringify(ids.slice(0, 380))); props.set('opsAlerted_2026-12-22', '[]');
  const P = { getProperty: k => props.get(k) || null, setProperty: (k, v) => props.set(k, v), deleteProperty: k => props.delete(k), getProperties: () => Object.fromEntries(props) };
  ctx.PropertiesService = { getScriptProperties: () => P };
  ctx.Logger = { log() {} }; ctx.listCollection_ = () => []; // بدون مدير تشغيل: للمدير العام مثل قبل
  Object.assign(ctx, { riyadhNow_: () => ({ date: '2026-12-23', min: 900 }), opsSignIn_: () => 't', opsAlert_: (k, t) => out.push(t), waEnqueue_() {}, missedToday_: () => miss.map(id => ({ id, branch: 'ف', list: 'ق' })) });
  ctx.checkMissedOps(); assert(/ 10 مهمة/.test(out[0])); assert(!props.has('opsAlerted_2026-12-22')); ctx.checkMissedOps(); assert.equal(out.length, 1);
  miss = ids; ctx.checkMissedOps(); assert(/ 10 مهمة/.test(out[1])); assert.equal(props.get(day).length, 2400);
  // رابط السكربت: ينحفظ من نفسه، ورابط dev مرفوض
  let u = 'https://script.google.com/macros/s/abc/dev'; ctx.ScriptApp = { getService: () => ({ getUrl: () => u }) }; ctx.ContentService = { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) };
  const get = () => ctx.doGet({ parameter: { action: 'pushurl' } }); ctx.console = { warn() {} };
  assert.equal(get(), '{"ok":false}'); assert(!props.has('PUSH_URL')); assert.throws(() => ctx.setupPush(), /pushurl/);
  u = 'https://script.google.com/macros/s/abc/exec'; assert.equal(get(), '{"ok":true}'); assert.equal(props.get('PUSH_URL'), u);
  ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => 'x' }) }; assert.throws(() => ctx.setupPush(), /رابط الـ Web app لا يستجيب \(/);
  assert(/unauthorized/.test(ctx.doGet({ parameter: { action: 'pending' } }))); }
console.log('الإشعارات: كل الاختبارات ناجحة');
