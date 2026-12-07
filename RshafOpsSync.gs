/**
 * Rshaf Ops Sync — يرسل ملخص المبيعات وتعليقات قوقل ماب الشهرية لموقع «نظام رشف»
 * قراءة فقط من شيتات التسويق، وكتابة في الموقع في imports/ فقط.
 *
 * الإعداد (مرة وحدة):
 *  1. Project Settings ← Script Properties، أضف:
 *     OPS_API_KEY  = مفتاح Firebase العام للموقع (نفس KEY في index.html)
 *     OPS_EMAIL    = من صفحة setup.html ← القسم ٣
 *     OPS_PASSWORD = من صفحة setup.html ← القسم ٣
 *  2. شغّل syncOps مرة يدوي ووافق على الأذونات.
 *     OPS_ALERT_EMAILS = إيميلات تنبيه المهام الفائتة، بينها فاصلة (اختياري)
 *  3. شغّل installTrigger مرة: يشغّل syncOps كل يوم الساعة 7 الصبح،
 *     وbackupOps كل جمعة الساعة 3 الفجر، وcheckMissedOps كل 30 دقيقة، وdailyOpsSummary الساعة 11 الليل.
 *     (خلّ منطقة السكربت الزمنية Asia/Riyadh من Project Settings.)
 *  4. تنبيهات الواتساب للمدير: شغّل setupWaBridge مرة، ثم Deploy ← New deployment ← Web app
 *     (Execute as: Me، Who has access: Anyone). رابط الـ Web app والمفتاح يتحطّون في إعدادات جهاز المكتب فقط.
 *     جهاز المكتب يسحب الرسائل كل 10 دقائق ويرسلها لرقم المدير، ولو ما أكّد خلال 40 دقيقة تنرسل بالإيميل (OPS_ALERT_EMAILS).
 *  قراءات Firestore محسوبة عشان تبقى في الحد المجاني: الجدولة وأسماء الفروع تنحفظ مؤقتاً ساعة، وتنفيذات اليوم بس تنقرأ.
 *
 * النسخة الاحتياطية: ملف zip فيه JSON لكل مجموعة، في مجلد «نسخ احتياطية — نظام رشف» على درايف،
 * ويبقى آخر 8 نسخ. فيها بيانات الموظفين (أسماء وجوالات)، فالمجلد يبقى خاص وما يتشارك.
 */
var OPS = {
  PROJECT: 'rshaf-ops',            // مشروع Firebase للنسخة الثانية
  MONTHLY_DATA_ID: '1gwRAY6DIk7VCbbZcliyydhMx9aUFGTKtU_ZKsxak5a4',   // Rshaf Monthly Data (تبويب لكل شهر yyyy-MM)
  REVIEWS_ID: '1DuaYMV-C6gjAO-O4pOOgsTrcAf05fan0yCF81k3cK0o',        // متابعة آراء العملاء - رشف
  REVIEWS_TAB: 'Google Reviews',
  TZ: 'Asia/Riyadh',
  BACKUP_FOLDER: 'نسخ احتياطية — نظام رشف',
  BACKUP_KEEP: 8,
  // كل المجموعات اللي يستخدمها الموقع (roles ما تنقرأ: صلاحيات الدخول فقط)
  COLLECTIONS: ['opsLists','opsSchedules','opsRuns','opsPhotos','appConfig','badgeSeen','bonusData','bonusSettings','branchEvals','branchLicenses','branchTransferLog',
    'customEvals','dailyReports','empEvals','empIssues','employees','exemptRequests','formDefs','housingEvals',
    'labSettings','reqConfig','requestPhotos','requests','salesActual','salesTargets','subEmployees','subTransferLog',
    'tasks','visitExemptions','visits2','waGroups','waRecords','warehouseEvals','warehouseSettings']
};

function syncOps() {
  var now = new Date();
  var cur = { y: Number(Utilities.formatDate(now, OPS.TZ, 'yyyy')), m: Number(Utilities.formatDate(now, OPS.TZ, 'M')) };
  var prev = cur.m === 1 ? { y: cur.y - 1, m: 12 } : { y: cur.y, m: cur.m - 1 };
  var token = opsSignIn_();
  var log = [];

  // المبيعات: تبويب الشهر المكتمل (ينكتب يوم 1)
  [prev].forEach(function (p) {
    var rows = readSales_(p.y, p.m);
    if (!rows) { log.push('sales ' + p.y + '-' + p.m + ': ما فيه تبويب'); return; }
    writeImport_(token, 'sales_' + p.y + '_' + p.m, { type: 'sales', year: p.y, month: p.m, source: 'فودكس + رتم (Rshaf Monthly Data)', rows: rows.rows, sheetUpdated: rows.updated });
    log.push('sales ' + p.y + '-' + p.m + ': ' + rows.rows.length + ' فرع');
  });

  // تعليقات قوقل ماب: الشهر اللي فات والشهر الحالي
  var reviews = readReviews_([prev, cur]);
  [prev, cur].forEach(function (p) {
    var k = p.y + '-' + (p.m < 10 ? '0' : '') + p.m;
    var rows = reviews[k] || [];
    writeImport_(token, 'reviews_' + p.y + '_' + p.m, { type: 'reviews', year: p.y, month: p.m, source: 'شيت تعليقات قوقل ماب', rows: rows });
    log.push('reviews ' + k + ': ' + rows.length + ' فرع');
  });
  Logger.log(log.join('\n'));
}

function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['syncOps', 'backupOps', 'checkMissedOps', 'dailyOpsSummary'].indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('checkMissedOps').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('dailyOpsSummary').timeBased().everyDays(1).atHour(23).create();
  ScriptApp.newTrigger('syncOps').timeBased().everyDays(1).atHour(7).create();
  ScriptApp.newTrigger('backupOps').timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(3).create();
}

// ── النسخة الاحتياطية الأسبوعية ──
function backupOps() {
  var token = opsSignIn_();
  var stamp = Utilities.formatDate(new Date(), OPS.TZ, 'yyyy-MM-dd_HHmm');
  var blobs = [], counts = [];
  OPS.COLLECTIONS.forEach(function (col) {
    var docs = listCollection_(token, col);
    counts.push(col + ': ' + docs.length);
    blobs.push(Utilities.newBlob(JSON.stringify(docs), 'application/json', col + '.json'));
  });
  blobs.push(Utilities.newBlob(counts.join('\n'), 'text/plain', '_counts.txt'));
  var folder = backupFolder_();
  folder.createFile(Utilities.zip(blobs, 'rshaf-system_' + stamp + '.zip'));
  // يبقى آخر BACKUP_KEEP نسخ، والأقدم يروح للسلة
  var files = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (/^rshaf-system_.*\.zip$/.test(f.getName())) files.push(f); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(OPS.BACKUP_KEEP).forEach(function (f) { f.setTrashed(true); });
  Logger.log('backup ' + stamp + '\n' + counts.join('\n'));
}

function backupFolder_() {
  var it = DriveApp.getFoldersByName(OPS.BACKUP_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(OPS.BACKUP_FOLDER);
}

function listCollection_(token, col) {
  var out = [], pageToken = '';
  for (var i = 0; i < 200; i++) {
    var url = 'https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/' + col +
      '?pageSize=300' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    var r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('فشل قراءة ' + col + ': ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
    var d = JSON.parse(r.getContentText());
    (d.documents || []).forEach(function (doc) { out.push({ id: doc.name.split('/').pop(), fields: doc.fields || {}, createTime: doc.createTime, updateTime: doc.updateTime }); });
    if (!d.nextPageToken) break;
    pageToken = d.nextPageToken;
  }
  return out;
}

// ── القراءة ──
function num_(v) {
  if (typeof v === 'number') return v;
  var s = String(v || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
    .replace(/[٬,\s]/g, '').replace('٫', '.');
  var n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

function readSales_(y, m) {
  var sh = SpreadsheetApp.openById(OPS.MONTHLY_DATA_ID).getSheetByName(y + '-' + (m < 10 ? '0' : '') + m);
  if (!sh) return null;
  var v = sh.getDataRange().getValues(), by = {}, updated = '';
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() !== 'الفروع') continue;
    var name = String(v[i][1]).trim(), metric = String(v[i][3]).trim();
    by[name] = by[name] || { name: name, sales: 0, orders: 0, source: String(v[i][2]).replace('المصدر:', '').trim() };
    if (metric === 'صافي المبيعات') by[name].sales = num_(v[i][4]);
    if (metric === 'عدد الطلبات') by[name].orders = num_(v[i][4]);
    if (v[i][5]) updated = String(v[i][5]);
  }
  return { rows: Object.keys(by).map(function (k) { return by[k]; }), updated: updated };
}

function readReviews_(periods) {
  var keys = periods.map(function (p) { return p.y + '-' + (p.m < 10 ? '0' : '') + p.m; });
  var sh = SpreadsheetApp.openById(OPS.REVIEWS_ID).getSheetByName(OPS.REVIEWS_TAB);
  var v = sh.getDataRange().getValues(), h = v[0];
  var cB = h.indexOf('الفرع'), cD = h.indexOf('التاريخ'), cS = h.indexOf('النجوم');
  var out = {};
  for (var i = 1; i < v.length; i++) {
    var d = v[i][cD];
    var k = d instanceof Date ? Utilities.formatDate(d, OPS.TZ, 'yyyy-MM') : String(d).slice(0, 7);
    if (keys.indexOf(k) < 0) continue;
    var name = String(v[i][cB]).trim(), stars = num_(v[i][cS]);
    if (!name || !stars) continue;
    out[k] = out[k] || {};
    var r = out[k][name] = out[k][name] || { name: name, pos: 0, neg: 0, total: 0 };
    r.total++; if (stars <= 3) r.neg++; else r.pos++;
  }
  var res = {};
  Object.keys(out).forEach(function (k) { res[k] = Object.keys(out[k]).map(function (n) { return out[k][n]; }); });
  return res;
}

// ── الكتابة في الموقع ──
function opsSignIn_() {
  var p = PropertiesService.getScriptProperties();
  // تنظيف القيم لو انلصقت مع علامات تنصيص أو مسافات أو فاصلة
  var clean = function (v) { return v ? String(v).trim().replace(/^[\s'"`]+|[\s'"`,;]+$/g, '') : v; };
  var key = clean(p.getProperty('OPS_API_KEY')), email = clean(p.getProperty('OPS_EMAIL')), pass = clean(p.getProperty('OPS_PASSWORD'));
  if (!key || !email || !pass) throw new Error('أضف OPS_API_KEY وOPS_EMAIL وOPS_PASSWORD في Script Properties');
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + key, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ email: email, password: pass, returnSecureToken: true })
  });
  if (r.getResponseCode() !== 200) throw new Error('فشل الدخول لموقع نظام رشف: ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText()).idToken;
}

function fsVal_(v) {
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsVal_) } };
  if (v !== null && typeof v === 'object') { var f = {}; Object.keys(v).forEach(function (k) { f[k] = fsVal_(v[k]); }); return { mapValue: { fields: f } }; }
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  return { stringValue: String(v) };
}

function writeImport_(token, id, data) {
  data.updatedAt = new Date().toISOString();
  var fields = {}; Object.keys(data).forEach(function (k) { fields[k] = fsVal_(data[k]); });
  var url = 'https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/imports/' + id;
  var r = UrlFetchApp.fetch(url, {
    method: 'patch', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ fields: fields })
  });
  if (r.getResponseCode() !== 200) throw new Error('فشل الكتابة ' + id + ': ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
}

// ── تنبيه المهام الفائتة (نفس منطق ops.js في الموقع) ──
function opsMin_(hhmm) { var a = String(hhmm || '0:0').split(':'); return parseInt(a[0], 10) * 60 + parseInt(a[1] || 0, 10); }
function opsHHMM_(m) { m = ((m % 1440) + 1440) % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
function fsPlain_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsPlain_);
  if ('mapValue' in v) { var o = {}; var f = v.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = fsPlain_(f[k]); }); return o; }
  return null;
}
function plainDocs_(docs) { return docs.map(function (d) { var o = { id: d.id }; Object.keys(d.fields).forEach(function (k) { o[k] = fsPlain_(d.fields[k]); }); return o; }); }

// يرجع المهام اللي فاتت اليوم: [{id, list, branch, start, end}]
// كل مهام اليوم اللي انتهى وقتها، مع حالة التنفيذ
function dueToday_(token, date, nowMin) {
  var cache = CacheService.getScriptCache();
  var scheds = JSON.parse(cache.get('opsScheds') || 'null');
  if (!scheds) { scheds = plainDocs_(listCollection_(token, 'opsSchedules')); cache.put('opsScheds', JSON.stringify(scheds), 3600); }
  var names = JSON.parse(cache.get('opsBranchNames') || 'null');
  if (!names) {
    names = {};
    plainDocs_(listCollection_(token, 'employees')).forEach(function (e) { (e.branches || []).forEach(function (b) { if (b && b.name) names[b.branchId || b.name] = b.name; }); });
    cache.put('opsBranchNames', JSON.stringify(names), 3600);
  }
  var runs = plainDocs_(queryEq_(token, 'opsRuns', 'date', date));
  var done = {}; runs.forEach(function (r) { if (r.status === 'done') done[r.id] = 1; });
  var dow = new Date(date + 'T12:00:00Z').getUTCDay(), out = [];
  scheds.forEach(function (s) {
    if (s.active === false && !(s.until && date <= s.until)) return;
    if ((s.from && date < s.from) || (s.until && date > s.until)) return;
    if ((s.days || []).map(Number).indexOf(dow) < 0) return;
    var st = opsMin_(s.start), en = st + (parseInt(s.windowMin, 10) || 60);
    if (nowMin <= en) return;
    (s.branchIds || []).forEach(function (bid) {
      var id = s.id + '_' + bid + '_' + date;
      out.push({ id: id, done: !!done[id], list: s.listName, branch: names[bid] || bid, start: s.start, end: opsHHMM_(en) });
    });
  });
  return out;
}
function missedToday_(token, date, nowMin) { return dueToday_(token, date, nowMin).filter(function (x) { return !x.done; }); }

function riyadhNow_() {
  var now = new Date();
  return { date: Utilities.formatDate(now, OPS.TZ, 'yyyy-MM-dd'), min: Number(Utilities.formatDate(now, OPS.TZ, 'H')) * 60 + Number(Utilities.formatDate(now, OPS.TZ, 'm')) };
}

// ── تنبيه المهام الفائتة: واتساب أولاً (عن طريق جهاز المكتب)، والإيميل احتياطي ──
function checkMissedOps() {
  var props = PropertiesService.getScriptProperties();
  var waOn = !!props.getProperty('WA_BRIDGE_KEY');
  var to = props.getProperty('OPS_ALERT_EMAILS');
  if (!waOn && !to) return;
  var t = riyadhNow_(), key = 'opsAlerted_' + t.date;
  var sent = JSON.parse(props.getProperty(key) || '[]');
  var missed = missedToday_(opsSignIn_(), t.date, t.min).filter(function (m) { return sent.indexOf(m.id) < 0; });
  if (missed.length) {
    var lines = missed.map(function (m) { return '• ' + m.branch + ': ' + m.list + ' (' + m.start + ' إلى ' + m.end + ')'; });
    var text = '⚠️ مهام فاتت — ' + missed.length + ' مهمة (' + t.date + ')\n\n' + lines.join('\n') + '\n\nالتفاصيل في موقع نظام رشف ← مهام الفروع اليومية.';
    if (waOn) waEnqueue_(text, t.date);
    else emailAlert_(to, '⚠️ مهام فاتت — ' + missed.length + ' مهمة (' + t.date + ')', text);
    props.setProperty(key, JSON.stringify(sent.concat(missed.map(function (m) { return m.id; }))));
    Object.keys(props.getProperties()).forEach(function (k) { if (/^opsAlerted_/.test(k) && k !== key) props.deleteProperty(k); });
  }
  if (waOn && to) waFallbackEmail_(to);
}

// ملخص آخر اليوم لكل فرع: كم مهمة خلصت وكم فاتت
function dailyOpsSummary() {
  var props = PropertiesService.getScriptProperties();
  var waOn = !!props.getProperty('WA_BRIDGE_KEY'), to = props.getProperty('OPS_ALERT_EMAILS');
  if (!waOn && !to) return;
  var t = riyadhNow_();
  var items = dueToday_(opsSignIn_(), t.date, 1440);
  if (!items.length) return;
  var by = {};
  items.forEach(function (x) { var b = by[x.branch] = by[x.branch] || { done: 0, missed: 0 }; if (x.done) b.done++; else b.missed++; });
  var lines = Object.keys(by).sort().map(function (b) { return '• ' + b + ': خلصت ' + by[b].done + ' — فاتت ' + by[b].missed; });
  var done = items.filter(function (x) { return x.done; }).length;
  var text = '📋 ملخص مهام الفروع (' + t.date + ')\nخلصت ' + done + ' من ' + items.length + '\n\n' + lines.join('\n');
  if (waOn) waEnqueue_(text, t.date); else emailAlert_(to, '📋 ملخص مهام الفروع (' + t.date + ')', text);
}

function emailAlert_(to, subject, body) { MailApp.sendEmail({ to: to, subject: subject, body: body }); }

// ── طابور رسائل الواتساب: السكربت يجهّزها، وجهاز المكتب يسحبها ويرسلها ثم يأكّد ──
var WA_FALLBACK_MIN = 40;   // لو جهاز المكتب ما أكّد الإرسال خلال 40 دقيقة، تنرسل بالإيميل
function waQueue_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('WA_QUEUE') || '[]'); }
function waSave_(q) { PropertiesService.getScriptProperties().setProperty('WA_QUEUE', JSON.stringify(q.slice(-50))); }
function waEnqueue_(text, date) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var q = waQueue_(); q.push({ id: Utilities.getUuid(), at: Date.now(), date: date, text: text }); waSave_(q); }
  finally { lock.releaseLock(); }
}
function waFallbackEmail_(to) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var q = waQueue_(), keep = [], late = [];
    q.forEach(function (m) { (Date.now() - m.at > WA_FALLBACK_MIN * 60000 ? late : keep).push(m); });
    if (!late.length) return;
    emailAlert_(to, '⚠️ تنبيهات المهام (الواتساب ما انرسل)', late.map(function (m) { return m.text; }).join('\n\n———\n\n') + '\n\nجهاز المكتب ما أكّد إرسال الواتساب، فانرسلت هنا.');
    waSave_(keep);
  } finally { lock.releaseLock(); }
}

// تجربة: يحط رسالة تجربة في طابور الواتساب، بعدها شغّل جهاز المكتب يدوي ويوصل المدير
function testWaAlert() { waEnqueue_('✅ تجربة تنبيهات نظام رشف للتشغيل — لو وصلتك هالرسالة فالربط شغّال.', ''); }

// تشغيل مرة وحدة: يولّد مفتاح الجسر ويحفظه في Script Properties.
// انسخ المفتاح من السجل (Execution log) لإعدادات جهاز المكتب، وما يتشارك مع أحد.
function setupWaBridge() {
  var props = PropertiesService.getScriptProperties();
  var k = props.getProperty('WA_BRIDGE_KEY');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); props.setProperty('WA_BRIDGE_KEY', k); }
  Logger.log('مفتاح جسر الواتساب (لإعدادات جهاز المكتب فقط): ' + k);
}

// Web App: جهاز المكتب يطلب ?key=...&action=pending ثم ?key=...&action=ack&ids=id1,id2
function doGet(e) {
  var p = (e && e.parameter) || {};
  var k = PropertiesService.getScriptProperties().getProperty('WA_BRIDGE_KEY');
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  if (!k || p.key !== k) return out({ ok: false, error: 'unauthorized' });
  if (p.action === 'pending') return out({ ok: true, messages: waQueue_().map(function (m) { return { id: m.id, text: m.text }; }) });
  if (p.action === 'ack') {
    var ids = String(p.ids || '').split(',');
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { waSave_(waQueue_().filter(function (m) { return ids.indexOf(m.id) < 0; })); } finally { lock.releaseLock(); }
    return out({ ok: true });
  }
  return out({ ok: false, error: 'bad action' });
}

function queryEq_(token, col, field, value) {
  var url = 'https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents:runQuery';
  var r = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } } } })
  });
  if (r.getResponseCode() !== 200) throw new Error('فشل قراءة ' + col + ': ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText()).filter(function (x) { return x.document; }).map(function (x) {
    return { id: x.document.name.split('/').pop(), fields: x.document.fields || {} };
  });
}
