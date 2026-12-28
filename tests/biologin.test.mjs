// الدخول بقفل الجوال: node tests/biologin.test.mjs — تفعيل، دخول، جوال بدون PRF، جوال يعطي السر ثاني مرة، كلمة سر تغيّرت، حساب شفت، تلاعب، وبدون إنترنت. بدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert'; import { webcrypto, createHmac } from 'crypto';
const root = new URL('../', import.meta.url), P = fs.existsSync(new URL('js/biologin.js', root)) ? 'js/biologin.js' : 'trial/next/biologin.js', src = f => fs.readFileSync(new URL(f, root), 'utf8');
const store = {}, keys = {}; let mode = 'both', bio = true, roles, net, els = {}, alerts = [], sheet = '';
const ab = b => new Uint8Array(b).buffer, prf = (id, salt) => ab(createHmac('sha256', keys[id].s).update(Buffer.from(salt)).digest()), b64 = x => Buffer.from(x).toString('base64url');
const no = () => Object.assign(new Error('x'), { name: 'NotAllowedError' });
const navigator = { credentials: {
  create: async ({ publicKey: o }) => { if (!bio) throw no(); const u = b64(o.user.id); for (const k in keys) if (keys[k].u === u) delete keys[k]; const raw = webcrypto.getRandomValues(new Uint8Array(16)), id = b64(raw); keys[id] = { u, s: webcrypto.getRandomValues(new Uint8Array(32)) };
    const e = o.extensions?.prf; return { rawId: raw.buffer, getClientExtensionResults: () => !e || mode === 'none' ? {} : { prf: mode === 'late' ? { enabled: true } : { enabled: true, results: { first: prf(id, e.eval.first) } } } }; },
  get: async ({ publicKey: o }) => { const id = b64(o.allowCredentials[0].id); assert.equal(o.userVerification, 'required'); if (!bio || !keys[id]) throw no(); return { getClientExtensionResults: () => ({ prf: { results: { first: prf(id, o.extensions.prf.eval.first) } } }) }; } } };
const PK = { isUserVerifyingPlatformAuthenticatorAvailable: async () => true }, w = { RS_TRIAL: true, PublicKeyCredential: PK, isSecureContext: true };
const c = vm.createContext({ console, window: w, PublicKeyCredential: PK, navigator, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array, JSON, encodeURIComponent, location: { hostname: 'x' }, setTimeout,
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  document: { getElementById: i => els[i] ||= { style: {}, textContent: '', disabled: false }, querySelector: () => ({ checked: true }), addEventListener() {} },
  L: a => a, alert: t => alerts.push(t), confirm: () => true, showM: h => { sheet = h; }, closeM() { sheet = ''; }, opsCelebrate() {}, curUser: null, curStaff: { name: 'هند' }, curRole: 'staff', KEY: 'k', STS_URL: 'sts',
  fetch: async (u, o) => net(decodeURIComponent(o.body)), authRoleOf: async u => roles[u] || null, authSignOut: () => c._auth = { idToken: '', refresh: '', uid: '' }, _setTok: (i, r, e, u) => { c._auth = { idToken: i, refresh: r, uid: u }; } });
vm.runInContext(['attB64', 'attUnB64', 'attRand'].map(n => new RegExp('function ' + n + '\\([^\\n]+').exec(src('js/att.js'))[0]).join('\n') + '\n' + src(P), c);
const J = (o, s = 200) => ({ ok: s < 400, status: s, json: async () => o }), good = b => { const r = /refresh_token=(.+)$/.exec(b)[1]; return J({ id_token: 'I', refresh_token: r, expires_in: '3600', user_id: r.split('|')[1] }); };
const login = (u, r = 'staff') => { c.curRole = r; c._auth = { idToken: 'I', refresh: 'SECRET-REFRESH|' + u, uid: u }; }, on = async () => { c._bl.want = true; c.blOffer(); els['bl-msg'] = undefined; await c.blEnroll(); }, out = () => c.authSignOut();
const fails = async re => { await assert.rejects(c.blSignIn(), e => e.bl === true && re.test(e.message)); assert.equal(c._auth.uid, '', 'ما فيه جلسة'); };
roles = { A: { role: 'staff' } }; net = good;

login('A'); await on(); const rec = store.rs_bio_trial; assert(rec, 'تفعّلت'); assert(!/SECRET|REFRESH/.test(Buffer.from(JSON.parse(rec).ct, 'base64url').toString() + rec), 'الجلسة مشفّرة'); assert.deepEqual(Object.keys(JSON.parse(rec)).sort(), ['ct', 'id', 'iv', 'salt', 'v']);
out(); await c.blSignIn(); assert.equal(c._auth.uid, 'A'); assert.equal(c._auth.refresh, 'SECRET-REFRESH|A');
out(); bio = false; await fails(/لم تتم البصمة/); assert(store.rs_bio_trial, 'بصمة غلط ما تمسح التفعيل'); bio = true;
net = async () => { throw new Error('net'); }; await fails(/الاتصال/); assert(store.rs_bio_trial, 'بدون إنترنت ما تنمسح'); net = async () => J({}, 503); await fails(/الاتصال/); net = good;
// بصمة صحيحة من مفتاح ثاني، أو نص متلاعب فيه: ما ينفك
const t = JSON.parse(rec), ct = Buffer.from(t.ct, 'base64url'); ct[3] ^= 1; store.rs_bio_trial = JSON.stringify({ ...t, ct: b64(ct) }); await fails(/توقف/); assert(!store.rs_bio_trial);
// كلمة السر تغيّرت أو الحساب توقف: الصلاحية ممسوحة
store.rs_bio_trial = rec; roles = {}; await fails(/توقف/); assert(!store.rs_bio_trial, 'انمسحت من الجوال'); roles = { A: { role: 'staff' }, B: { role: 'branch' } };
store.rs_bio_trial = rec; net = async () => J({ error: { message: 'USER_DISABLED' } }, 400); await fails(/توقف/); assert(!store.rs_bio_trial); net = good;
// صار حساب شفت: ممنوع
store.rs_bio_trial = rec; roles.A = { role: 'branch' }; await fails(/توقف/); roles.A = { role: 'staff' };
login('B', 'branch'); sheet = ''; c._bl.want = true; c.blOffer(); assert.equal(sheet, ''); assert(/مشترك/.test(alerts.pop()));
// جوال بدون PRF: ما تتفعّل ولا ينحفظ شي
mode = 'none'; login('A'); await on(); assert(!store.rs_bio_trial); assert(/غير مدعومة على هذا الجوال أو المتصفح\. يمكن تحديث الجوال، أو المتابعة بكلمة السر\./.test(els['bl-msg'].textContent));
// جوال يعطي السر في ثاني بصمة
mode = 'late'; await on(); assert(!store.rs_bio_trial); assert(/خطوة متبقية: التأكيد بالبصمة مرة أخرى\./.test(els['bl-msg'].textContent)); await c.blEnroll(); assert(store.rs_bio_trial); out(); await c.blSignIn(); assert.equal(c._auth.uid, 'A');
// مفتاح الحضور على نفس الجوال ما ينمسح لما تتفعّل (رقم مستخدم مختلف)
const att = 'attkey'; keys[att] = { u: b64(new TextEncoder().encode('A')), s: new Uint8Array(32) }; mode = 'both'; login('A'); await on(); assert(keys[att], 'مفتاح الحضور باقي');
c.blAskOff(); assert(!store.rs_bio_trial);
// مطفي في النظام الفعلي لين الموافقة
w.RS_TRIAL = false; if (/var BL_ON=false/.test(src(P))) { login('A'); c._bl.want = true; sheet = ''; c.blOffer(); assert.equal(sheet, ''); }
console.log('biologin OK');
