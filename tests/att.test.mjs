// الحضور بدون صورة: node tests/att.test.mjs — تسجيل حضور وانصراف، جوال ثاني، برا الموقع، سجل قديم فيه صورة، وشفت يعدّي نص الليل. بدون شبكة
import fs from 'fs'; import vm from 'vm'; import assert from 'assert'; import { webcrypto } from 'crypto';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let now, db, writes, held, geo, els, modal, cams = 0;
const el = () => ({ style: {}, textContent: '', innerHTML: '', className: '', disabled: false, appendChild(m) { els['att-msg'] = m; }, setAttribute() {} });
const deny = () => Object.assign(new Error('no'), { name: 'NotAllowedError' });
const navigator = { mediaDevices: { getUserMedia() { cams++; throw new Error('camera'); } }, geolocation: { getCurrentPosition: ok => ok({ coords: { latitude: geo[0], longitude: geo[1], accuracy: 10 } }) },
  credentials: { create: async () => { const id = webcrypto.getRandomValues(new Uint8Array(16)); held.push(Buffer.from(id).toString('base64url')); return { rawId: id.buffer }; },
    get: async o => { if (!held.includes(Buffer.from(o.publicKey.allowCredentials[0].id).toString('base64url'))) throw deny(); return {}; } } };
const w = { PublicKeyCredential: function () {} };
const c = vm.createContext({ console, window: w, PublicKeyCredential: w.PublicKeyCredential, navigator, crypto: webcrypto, TextEncoder, btoa, atob, Uint8Array, setTimeout, document: { getElementById: i => els[i] ||= el(), createElement: el, querySelector: el, addEventListener() {} },
  L: a => a, esc: x => String(x), rsD: x => String(x), RS_LOC: 'ar', ic: () => '', rsApplyLang() {}, rqsCard: () => '', rqsLoad() {}, pcMineBtn: () => '', OPS_DAYS: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'], OPS_DAYS_EN: [], pfNeeded: async () => false, opsCelebrate() {}, showM: h => { modal = h; }, loadLists: async () => {}, opsQuery: async (col) => { reads.push(col); return []; }, listItems: () => [],
  rsCamera: () => { cams++; return null; }, _auth: { uid: 'U1' }, curUser: null, curRole: 'staff', FB: 'x/v1/P', KEY: 'k',
  _fbFetch: async (u, o) => JSON.parse(o.body).documents.map(p => { const k = p.split('/').slice(-2).join('/'); return db[k] ? { found: { k } } : { missing: p }; }), _fbDoc: d => db[d.k],
  fbUp: async (col, id, x) => { writes.push([col, id, x]); db[col + '/' + id] = Object.assign({}, db[col + '/' + id], x); }, fbAdd: async (col, x) => { writes.push([col, '', x]); } });
let reads = [];
const ops = src('js/ops.js'), pick = n => { const m = new RegExp('function ' + n + '\\(').exec(ops), a = ops.indexOf('\n}', m.index), l = ops.indexOf('\n', m.index), one = ops.slice(m.index, l); return /\}\s*$/.test(one) ? one : ops.slice(m.index, a + 2); };
vm.runInContext(['opsNow', 'opsDow', 'opsAddDays', 'opsMin', 'opsHHMM'].map(pick).join('\n') + '\n' + src('js/att.js'), c);
const S = (o = {}) => Object.assign({ subId: 's1', name: 'هند', branchId: 'b1', branchName: 'فرع', supervisorId: 'e1', start: '08:00', end: '16:00' }, o);
const at = t => { w.RS_NOW = t + '+03:00'; }, fresh = s => { db = { 'attGeo/b1': { lat: 26.1, lng: 43.9 }, 'attGeo/_cfg': { radius: 150, grace: 10 } }; writes = []; held = []; reads = []; geo = [26.1, 43.9]; els = {}; c.curStaff = S(s); };
const punch = async () => { els['att-msg'] = undefined; await c.attMeInit(); await c.attPunch(); await c.attMeInit(); return els['att-msg'] || {}; };

// حضور ثم انصراف
fresh(); at('2026-12-28T08:25:00'); await c.attMeInit();
assert(!/صورة|تصوير وجه|سيلفي/.test(els['att-me-body'].innerHTML.replace('وما فيه أي تصوير', '')), 'ما فيه طلب صورة'); assert(/تكفي بصمة الإصبع/.test(els['att-me-body'].innerHTML));
await punch(); let lg = db['attLogs/s1_2026-12-28'];
assert.equal(lg.in.hm, '08:25'); assert.equal(lg.in.lateMin, 25); assert.equal(lg.in.bio, true); assert(!('photoId' in lg.in)); assert(db['attDevices/U1'], 'الجوال ارتبط');
at('2026-12-28T15:40:00'); await punch(); lg = db['attLogs/s1_2026-12-28']; assert.equal(lg.out.hm, '15:40'); assert.equal(lg.out.earlyMin, 20); assert.equal(lg.in.hm, '08:25', 'الحضور ما تغيّر');
assert.deepEqual([...new Set(writes.map(x => x[0]))].sort(), ['attDevices', 'attLogs'], 'ما فيه كتابة في صور الحضور'); assert.equal(cams, 0, 'الكاميرا ما انفتحت');
// جوال ثاني
fresh(); at('2026-12-28T08:00:00'); db['attDevices/U1'] = { credId: 'b3RoZXI' }; assert.match((await punch()).textContent, /الجوال المرتبط/); assert.equal(writes.length, 0, 'جوال غير مرتبط ما يسجّل');
// برا الموقع
fresh(); geo = [26.12, 43.9]; assert.match((await punch()).textContent, /المسافة عن مكان الدوام بعيدة \(/); assert(!db['attLogs/s1_2026-12-28'], 'برا الموقع ما يسجّل');
// شفت يعدّي نص الليل: ينصرف على سجل أمس، وسجله القديم فيه صورة
fresh({ start: '16:00', end: '01:00' }); db['attLogs/s1_2026-12-27'] = { subId: 's1', date: '2026-12-27', start: '16:00', end: '01:00', name: 'هند', in: { hm: '16:04', photoId: 'old', bio: true } };
at('2026-12-28T00:30:00'); await punch(); assert.equal(db['attLogs/s1_2026-12-27'].out.hm, '00:30'); assert.equal(db['attLogs/s1_2026-12-27'].in.photoId, 'old'); assert(!db['attLogs/s1_2026-12-28']);
// شاشة المدير: السجل القديم يفتح بدون صورة وبدون قراءة مجموعة الصور
reads = []; c._att.logs = { s1: db['attLogs/s1_2026-12-27'] }; c.attShowLog('s1'); assert(/16:04/.test(modal) && /00:30/.test(modal) && !/<img/.test(modal)); assert(!reads.includes('attPhotos'));
console.log('att OK');
