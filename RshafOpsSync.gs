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
 *  4ب. التصعيد التلقائي وتذكير التعاميم (الإضافة 3 و10) والصيانة الوقائية (7): شغّل installEscalationTrigger مرة.
 *     كل ساعة: أي مهمة أو طلب أو مهمة فريق فات موعدها + مدة السماح (الإعدادات ← القوائم ← المبالغ والنِّسب)
 *     ينرسل تنبيه داخل الموقع لمدير المسؤول (notifications)، مرة وحدة بس لكل مهمة أو طلب.
 *     والتعميم اللي ما انقرأ بعد عدد أيام التذكير ينرسل لمستهدفينه تذكير داخل الموقع مرة وحدة.
 *  4ج. فحص المنتجات في تطبيق رشف (نفدت الكمية أو مخفية، المنتجات والإضافات): شغّل installStockTrigger مرة.
 *     كل 4 ساعات يقرا منيو رشف العام (rshaf.com، نفس اللي يشوفه العميل، بدون أي دخول) لكل فرع،
 *     ويكتب الحالة في appStock/<فرع أوردر>، وينرسل تنبيه داخل الموقع لمشرف الفرع (ولمن تختارهم في الصفحة)،
 *     وشاشة الفرع تطلع لها بطاقة حمرا لين يرجع المنتج. قراءة بس من أوردر، ما يغيّر شي في التطبيق.
 *  4د. تحليل التسويق (الحملات والمؤثرين وقوقل ماب): شغّل installMktTrigger مرة.
 *     كل ساعة يقرا ملفات التقرير اليومي (JSON) من مجلد «تحليل التسويق اليومي — رشف» على درايف وتعليقات قوقل ماب من الشيت، قراءة بس،
 *     ويكتب mktDaily/<اليوم> للتسويق وmktSales/<اليوم> (المبيعات والفروع) للمدير العام بس. رشف بس.
 *  4هـ. إشعارات الجوال والنظام مقفل: الخطوات فوق قسم «إشعارات الجوال» آخر الملف (فتح الرابط مع ?action=pushurl ثم setupPush).
 *  4و. تقارير المخزون (تحويلات معلّقة، تعديلات كمية، جرد): شغّل installInvTrigger مرة.
 *     كل ساعة يقرا شيت «Rshaf Inventory Daily» (يكتبه جهاز المكتب كل صبح من فودكس ورتم) قراءة بس، ويكتب invReports/current
 *     للمدير العام واللي عنده قسم «تقارير المخزون».
 *  5. الذكاء الاصطناعي (Gemini المجاني): أنشئ مفتاح من https://aistudio.google.com/apikey بحساب الفريق،
 *     وحطه في Script Properties باسم GEMINI_API_KEY (ما يتحط في الموقع ولا يتشارك). ثم شغّل installAiTrigger مرة:
 *     كل ساعة يقرا صور إقفال الشفت (فودكس، الكاش، الشبكة) ويقارن صور المهام بالصور المرجعية،
 *     ولو فيه فرق أو صورة ما تطابق، يرسل تنبيه واتساب للمدير (أو إيميل لو الواتساب مو مفعّل).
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
  // الميزانية (قراءة بس): صرف المنصات اليومي، والمعتمد لكل بند
  ADSPEND_ID: '17pgbLBrQJQAMA3zJ1QxoXLVSHccooi0S3dcwUTKMk58',       // ميزانية التسويق التلقائية
  ADSPEND_TAB: 'الإنفاق الإعلاني',                                    // التاريخ|الشهر|البراند|المنصة|الإنفاق (ر.س)|...
  BUDGET_PLAN_ID: '15PK1f0dJKbz7iFJLXOTAr-gfWZ48EpalTIHDTcuwS5M',   // الميزانية والإنفاق التسويقي
  MKT_FOLDER_ID: '1dnsMsZXTl8MKUanauxMqEHG2treXjhBi',               // تقارير رشف اليومية JSON (rshaf-yyyy-MM-dd.json)، تكتبها المهمة اليومية
  INV_SHEET_ID: '19dSWSgpvP0UfkTvwn3j5EAeOhJEwL7gg4c-YyKVt8jc',      // Rshaf Inventory Daily (يكتبه جهاز المكتب كل يوم)
  BUDGET_PLAN_TAB: 'الميزانية',                                       // الشهر|البراند|البند|المعتمد (ر.س)|نوع البند
  TZ: 'Asia/Riyadh',
  BACKUP_FOLDER: 'نسخ احتياطية — نظام رشف',
  BACKUP_KEEP: 8,
// المجموعات اللي تكبر كل يوم: كل أسبوع ناخذ الجديد بس ومعه آخر كم يوم (اللي ممكن يتعدّل)، في ملف rshaf-history_ لحاله وما ينمسح.
  // أول مرة تاخذ الكل. الاسترجاع يجمع ملفات التاريخ كلها (tools/restore.mjs --history)
  BACKUP_HIST: { opsRuns: ['date', 3], attLogs: ['date', 3], auditLog: ['day', 3], incomeShifts: ['date', 35], dailyReports: ['date', 35], visits2: ['date', 35], sweetsOrders: ['date', 35], deliveryProofs: ['date', 35] },
  // كل المجموعات اللي يستخدمها الموقع (roles ما تنقرأ: صلاحيات الدخول فقط)
  COLLECTIONS: ['opsLists','opsSchedules','opsRuns','appConfig','badgeSeen','bonusData','bonusSettings','branchEvals','branchLicenses','branchTransferLog',
    'customEvals','dailyReports','empEvals','empIssues','employees','exemptRequests','formDefs','housingEvals',
    'labSettings','reqConfig','requestPhotos','requests','salesActual','salesTargets','subEmployees','subTransferLog',
    'tasks','visitExemptions','visits2','waGroups','waRecords','warehouseEvals','warehouseSettings',
    'opsRefs','attGeo','attLogs','attLeaves','incomeCfg','incomeShifts','opsAlerts','opsCalendar','leaveRequests','adminVisits','taskFiles','budgets','budgetLog','notifications','circulars','equipment','suppliers','complaints','delegations','appStock','mktDaily','mktSales','invReports',
    'teamTasks','purchaseRequests','faultReports','waste','sweetsOrders','deliveryProofs','recurringTasks','companyDocs','appLists','calPhotos',
    'roles','sections','staffDocs','lvBak','auditLog'],  // صور المهام اليومية (تنمسح بعد 14 يوم) وصور الحضور والدخل والفروع وملفات المهام والمشتريات ما تدخل النسخة (حجمها كبير). الأدوار وتواريخ الإقامات والعقود والأقسام وسجل التعديلات دخلت بموافقة 28 ديسمبر 2026، والأرصدة من lvBak (بدون بيانات شخصية). بيانات الموظفين الشخصية (empProfiles) والمحادثات ودليل التشغيل ما تدخل (خاصة)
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
    if (!rows) { log.push('sales ' + p.y + '-' + p.m + ': لا يوجد تبويب'); return; }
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
  // الميزانية: صرف المنصات والمعتمد للشهر اللي فات والحالي — لين ديسمبر 2026 بس، من يناير 2027 الميزانية في «نظام إدارة الميزانية التسويقية» (لو فشلت ما توقف المبيعات والتعليقات)
  [prev, cur].forEach(function (p) {
    var ym = p.y + '-' + (p.m < 10 ? '0' : '') + p.m, key = p.y + '_' + (p.m < 10 ? '0' : '') + p.m;
    if (ym > '2026-12') { log.push('budget ' + ym + ': في النظام الجديد، ولا يُسحب هنا'); return; }
    try {
      var sp = readAdSpend_(ym);
      writeImport_(token, 'adspend_' + key, { type: 'adspend', month: ym, source: 'ميزانية التسويق التلقائية ← ' + OPS.ADSPEND_TAB, rows: sp });
      log.push('adspend ' + ym + ': ' + sp.length + ' براند×منصة');
    } catch (e) { log.push('adspend ' + ym + ': فشل ' + e.message); }
    try {
      var pl = readBudgetPlan_(ym);
      writeImport_(token, 'budgetplan_' + key, { type: 'budgetplan', month: ym, source: 'الميزانية والإنفاق التسويقي ← ' + OPS.BUDGET_PLAN_TAB, rows: pl });
      log.push('budgetplan ' + ym + ': ' + pl.length + ' بند');
    } catch (e) { log.push('budgetplan ' + ym + ': فشل ' + e.message); }
  });
  Logger.log(log.join('\n'));
}

// صرف كل براند على كل منصة في الشهر (بالريال من عمود «الإنفاق (ر.س)»).
// لو نفس اليوم والبراند والمنصة انكتب أكثر من مرة، ناخذ آخر صف بس عشان ما ينحسب مرتين.
function readAdSpend_(ym) {
  var sh = SpreadsheetApp.openById(OPS.ADSPEND_ID).getSheetByName(OPS.ADSPEND_TAB);
  if (!sh) throw new Error('لم يُعثر على تبويب ' + OPS.ADSPEND_TAB);
  var v = sh.getDataRange().getDisplayValues(), day = {};
  for (var i = 1; i < v.length; i++) {
    var date = String(v[i][0]).trim(), month = String(v[i][1]).trim() || date.slice(0, 7);
    if (month !== ym || !v[i][2] || !v[i][3]) continue;
    var brand = String(v[i][2]).trim(), plat = String(v[i][3]).trim();
    day[brand + '|' + plat + '|' + date] = { brand: brand, platform: plat, date: date, spend: num_(v[i][4]) };
  }
  var by = {};
  Object.keys(day).forEach(function (k) {
    var d = day[k], g = by[d.brand + '|' + d.platform] = by[d.brand + '|' + d.platform] || { brand: d.brand, platform: d.platform, spend: 0, days: 0, last: '' };
    g.spend = Math.round((g.spend + d.spend) * 100) / 100; g.days++; if (d.date > g.last) g.last = d.date;
  });
  return Object.keys(by).map(function (k) { return by[k]; });
}

// المعتمد لكل بند لكل براند في الشهر (للاستيراد بضغطة من صفحة الميزانية، ما يكتب فوق شي لحاله)
function readBudgetPlan_(ym) {
  var sh = SpreadsheetApp.openById(OPS.BUDGET_PLAN_ID).getSheetByName(OPS.BUDGET_PLAN_TAB);
  if (!sh) throw new Error('لم يُعثر على تبويب ' + OPS.BUDGET_PLAN_TAB);
  var v = sh.getDataRange().getDisplayValues(), out = [];
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() !== ym || !String(v[i][2]).trim()) continue;
    out.push({ brand: String(v[i][1]).trim(), item: String(v[i][2]).trim(), alloc: num_(v[i][3]), kind: String(v[i][4]).trim() });
  }
  return out;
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
  var blobs = [], counts = [], bad = [];
  var props = PropertiesService.getScriptProperties(), last = props.getProperty('BK_HIST_AT') || '', today = Utilities.formatDate(new Date(), OPS.TZ, 'yyyy-MM-dd'), hist = [], meta = {}, badH = false;
  OPS.COLLECTIONS.forEach(function (col) {
    // مجموعة وحدة تتعطل ما توقف النسخة كلها
    var H = OPS.BACKUP_HIST[col], since = H && last ? Utilities.formatDate(new Date(Date.parse(last + 'T00:00:00Z') - H[1] * 864e5), 'UTC', 'yyyy-MM-dd') : '';
    var docs; try { docs = since ? queryAfter_(token, col, H[0], since) : listCollection_(token, col); } catch (e) { bad.push(col); if (H) badH = true; counts.push(col + ': ' + e.message); return; }
    // أرصدة الإجازات يكتبها دخول المدير العام: لو قديمة ينبّهنا
    if (col === 'lvBak') { var p0 = docs.filter(function (d) { return d.id === 'p0'; })[0], lvAt = p0 && p0.fields.at ? p0.fields.at.stringValue : ''; if (!lvAt || Date.parse(today) - Date.parse(lvAt) > 7 * 864e5) bad.push('أرصدة الإجازات غير محدّثة (آخر نسخة ' + (lvAt || 'لا يوجد') + ')، وتتحدّث عند دخول الرئيس التنفيذي إلى النظام'); }
    counts.push(col + ': ' + docs.length + (since ? ' (بعد ' + since + ')' : ''));
    if (H) meta[col] = { field: H[0], since: since };
    (H ? hist : blobs).push(Utilities.newBlob(JSON.stringify(docs.map(backupClean_)), 'application/json', col + '.json'));
  });
  blobs.push(Utilities.newBlob(counts.join('\n'), 'text/plain', '_counts.txt'));
  var folder = backupFolder_();
  folder.createFile(Utilities.zip(blobs, 'rshaf-system_' + stamp + '.zip'));
  hist.push(Utilities.newBlob(JSON.stringify({ at: stamp, cols: meta }), 'application/json', '_hist.json'));
  folder.createFile(Utilities.zip(hist, 'rshaf-history_' + stamp + '.zip'));
  if (!badH) props.setProperty('BK_HIST_AT', today); // لو تعطلت مجموعة: الأسبوع الجاي ياخذ من آخر تاريخ نجح
  // يبقى آخر BACKUP_KEEP نسخ، والأقدم يروح للسلة
  var files = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (/^rshaf-system_.*\.zip$/.test(f.getName())) files.push(f); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(OPS.BACKUP_KEEP).forEach(function (f) { f.setTrashed(true); });
  Logger.log('backup ' + stamp + '\n' + counts.join('\n'));
  if (bad.length) throw new Error('تم حفظ النسخة، مع ملاحظة: ' + bad.join('، '));
}

// أي خانة كلمة سر قديمة تنشال من النسخة (الحقل pin من نظام الدخول الأول)
function backupClean_(d) { if (d.fields && d.fields.pin) { d.fields = Object.assign({}, d.fields); delete d.fields.pin; } return d; }
function backupFolder_() {
  var it = DriveApp.getFoldersByName(OPS.BACKUP_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(OPS.BACKUP_FOLDER);
}

// المجموعات اللي فيها صور وملفات: 40 في الصفحة، لأن رد UrlFetch حده 50 ميجا
var BIG_ = ['requestPhotos', 'taskFiles', 'opsRefs', 'calPhotos'];
function listCollection_(token, col) {
  var out = [], pageToken = '';
  for (var i = 0; i < 500; i++) {
    var url = 'https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/' + col +
      '?pageSize=' + (BIG_.indexOf(col) >= 0 ? 40 : 300) + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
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
  if (!key || !email || !pass) throw new Error('يجب إضافة OPS_API_KEY وOPS_EMAIL وOPS_PASSWORD في Script Properties');
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + key, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ email: email, password: pass, returnSecureToken: true })
  });
  if (r.getResponseCode() !== 200) throw new Error('فشل الدخول لموقع نظام رشف: ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText()).idToken;
}

function fsVal_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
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
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsPlain_);
  if ('mapValue' in v) { var o = {}; var f = v.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = fsPlain_(f[k]); }); return o; }
  return null;
}
function plainDocs_(docs) { return docs.map(function (d) { var o = { id: d.id }; Object.keys(d.fields).forEach(function (k) { o[k] = fsPlain_(d.fields[k]); }); return o; }); }

// يرجع المهام اللي فاتت اليوم: [{id, list, branch, start, end}]
// كل مهام اليوم اللي انتهى وقتها، مع حالة التنفيذ. minEnd: بس اللي تنتهي من هالدقيقة وبعد (بعد نص الليل تكمل فوق 1440)
function dueToday_(token, date, nowMin, minEnd) {
  var cache = CacheService.getScriptCache();
  var scheds = JSON.parse(cache.get('opsScheds') || 'null');
  if (!scheds) { scheds = plainDocs_(listCollection_(token, 'opsSchedules')); cache.put('opsScheds', JSON.stringify(scheds), 3600); }
  var names = JSON.parse(cache.get('opsBranchNames') || 'null');
  if (!names) {
    names = {};
    plainDocs_(listCollection_(token, 'employees')).forEach(function (e) { (e.branches || []).forEach(function (b) { if (b && b.name) names[b.branchId || b.name] = b.name; }); });
    cache.put('opsBranchNames', JSON.stringify(names), 21600); // أسماء الفروع نادراً تتغير
  }
  var dow = new Date(date + 'T12:00:00Z').getUTCDay(), out = [];
  scheds.forEach(function (s) {
    if (s.active === false && !(s.until && date <= s.until)) return;
    if ((s.from && date < s.from) || (s.until && date > s.until)) return;
    if ((s.days || []).map(Number).indexOf(dow) < 0) return;
    var st = opsMin_(s.start), en = st + (parseInt(s.windowMin, 10) || 60);
    if (nowMin <= en || en < (minEnd || 0)) return;
    (s.branchIds || []).forEach(function (bid) {
      var id = s.id + '_' + bid + '_' + date;
      out.push({ id: id, date: date, list: s.listName, branch: names[bid] || bid, start: s.start, end: opsHHMM_(en) });
    });
  });
  if (!out.length) return out;
  var done = doneToday_(token, date);
  out.forEach(function (x) { x.done = !!done[x.id]; });
  return out;
}
// أرقام المهام اللي خلصت اليوم. محفوظة 6 ساعات، وكل مرة نقرا اللي خلص من آخر مرة (بهامش ساعتين لو ساعة الجوال متأخرة)
function doneToday_(token, date) {
  var cache = CacheService.getScriptCache(), key = 'opsDone_' + date, c = null, now = new Date().toISOString();
  try { c = JSON.parse(cache.get(key) || 'null'); } catch (e) {}
  var docs = c && c.at ? queryAfter_(token, 'opsRuns', 'doneAt', new Date(Date.parse(c.at) - 2 * 36e5).toISOString()) : queryEq_(token, 'opsRuns', 'date', date);
  var done = c && c.done || {};
  plainDocs_(docs).forEach(function (r) { if (r.status === 'done' && r.date === date) done[r.id] = 1; });
  try { cache.put(key, JSON.stringify({ at: now, done: done }), 21600); } catch (e) {} // أكبر من 100 ك.ب: نقرا كامل المرة الجاية
  return done;
}
function missedToday_(token, date, nowMin) { return dueToday_(token, date, nowMin).filter(function (x) { return !x.done; }); }
// قوائم أمس اللي تنتهي عند 12 الليل أو بعدها (لين 4 الفجر): تنحسب على يومها، وتنفحص بعد ما يخلص وقتها
function missedLate_(token, date, nowMin) { return dueToday_(token, addDay_(date, -1), nowMin + 1440, 1440).filter(function (x) { return !x.done; }); }
function addDay_(date, n) { var d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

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
  // نحفظ بصمة قصيرة (6 حروف) لكل مهمة بدل اسمها الكامل: القيمة فوق 9KB توقف حفظ شاشة Script Properties كلها
  var raw = props.getProperty(key) || '', sent = raw.charAt(0) === '[' ? JSON.parse(raw).map(alertedKey_) : raw.match(/.{6}/g) || [];
  if (raw.charAt(0) === '[') props.setProperty(key, sent.join(''));
  var token = opsSignIn_(), missed = missedToday_(token, t.date, t.min);
  if (t.min < 360) missed = missedLate_(token, t.date, t.min).concat(missed);
  missed = missed.filter(function (m) { return sent.indexOf(alertedKey_(m.id)) < 0; });
  if (missed.length) {
    var lines = missed.map(function (m) { return '• ' + m.branch + ': ' + m.list + ' (' + m.start + ' إلى ' + m.end + ')' + (m.date && m.date !== t.date ? ' من قوائم يوم ' + m.date : ''); });
    var text = '⚠️ مهام فائتة — ' + missed.length + ' مهمة (' + t.date + ')\n\n' + lines.join('\n') + '\n\nالتفاصيل في موقع نظام رشف ← مهام الفروع اليومية.';
    if (toOps_('missed', '⚠️ مهام فائتة — ' + missed.length + ' مهمة', text, t.date + '_' + t.min)) { /* وصلت لمدير التشغيل */ }
    else if (waOn) waEnqueue_(text, t.date);
    else emailAlert_(to, '⚠️ مهام فائتة — ' + missed.length + ' مهمة (' + t.date + ')', text);
    props.setProperty(key, sent.concat(missed.map(function (m) { return alertedKey_(m.id); })).join(''));
    Object.keys(props.getProperties()).forEach(function (k) { if (/^opsAlerted_/.test(k) && k !== key) props.deleteProperty(k); });
  }
  if (waOn && to) waFallbackEmail_(to);
}

function alertedKey_(id) { return b64u_(sha_(str2bytes_(id))).slice(0, 6); }

// ملخص آخر اليوم لكل فرع: كم مهمة خلصت وكم فاتت
var SUM_MIN = 1380; // 11 مساء
function dailyOpsSummary() {
  var props = PropertiesService.getScriptProperties();
  var waOn = !!props.getProperty('WA_BRIDGE_KEY'), to = props.getProperty('OPS_ALERT_EMAILS');
  if (!waOn && !to) return;
  var t = riyadhNow_();
  // الملخص من 11 مساء أمس إلى 11 مساء اليوم: القائمة اللي وقتها ما خلص تدخل في ملخص بكرة وما تنحسب فايتة
  var token = opsSignIn_(), items = dueToday_(token, addDay_(t.date, -1), 2880, SUM_MIN + 1).concat(dueToday_(token, t.date, SUM_MIN + 1));
  if (!items.length) return;
  var by = {};
  items.forEach(function (x) { var b = by[x.branch] = by[x.branch] || { done: 0, missed: 0 }; if (x.done) b.done++; else b.missed++; });
  var lines = Object.keys(by).sort().map(function (b) { return '• ' + b + ': اكتملت ' + by[b].done + ' — فائتة ' + by[b].missed; });
  var done = items.filter(function (x) { return x.done; }).length;
  var text = '📋 ملخص مهام الفروع (' + t.date + ')\nاكتملت ' + done + ' من ' + items.length + '\n\n' + lines.join('\n');
  if (waOn) waEnqueue_(text, t.date); else emailAlert_(to, '📋 ملخص مهام الفروع (' + t.date + ')', text);
}

// تنبيه أحمر في الصفحة الرئيسية للمدير (opsAlerts) — يبقى لين يفتحه. لو فشل ما يوقف الواتساب ولا الإيميل
function opsAlert_(kind, title, text, date) {
  try {
    var fields = { kind: kind, title: title, text: text, date: date || '', at: new Date().toISOString(), seen: false }, f = {};
    Object.keys(fields).forEach(function (k) { f[k] = fsVal_(fields[k]); });
    var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/opsAlerts', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + opsSignIn_() }, payload: JSON.stringify({ fields: f }) });
    if (r.getResponseCode() !== 200) Logger.log('opsAlert_ ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
  } catch (e) { Logger.log('opsAlert_ ' + e); }
}
// صاحب إشعارات التشغيل (المهام الفائتة، النظافة، صور المهام): مدير التشغيل من بطاقته (opsMgr). بدون مدير تشغيل ترجع للمدير العام
// يقدر يستلم: بطاقة شغّالة ولها كلمة سر («إيقاف دخول» يفضّي authUid)
function live_(e) { return !!e && e.deleted !== true && !!e.authUid; }
function opsOwners_(emps) { return emps.filter(function (e) { return e.opsMgr === true && live_(e) && e.supType !== 'quality'; }).map(function (e) { return e.id; }); }
// ترجّع true لو انكتب الإشعار لمدير التشغيل. ولو ما فيه مدير تشغيل أو فشلت الكتابة: ينكتب للمدير العام في الشريط الأحمر، والواتساب والإيميل يكمّلون مثل قبل
function toOps_(kind, title, text, key) {
  var n = 0;
  try {
    var token = opsSignIn_(), ids = opsOwners_(plainDocs_(listCollection_(token, 'employees')));
    ids.forEach(function (id) { try { notify_(token, kind + '_' + key + '_' + id, { toId: id, kind: kind, title: title, text: text, ref: { col: 'opsRuns', id: '' } }); n++; } catch (e) { Logger.log('toOps_ ' + e.message); } });
  } catch (e) { Logger.log('toOps_ ' + e.message); }
  if (!n) opsAlert_(kind, title, text, String(key).slice(0, 10));
  return n > 0;
}
function emailAlert_(to, subject, body) { if (waPaused_()) return; MailApp.sendEmail({ to: to, subject: subject, body: body }); }

// ── طابور رسائل الواتساب: السكربت يجهّزها، وجهاز المكتب يسحبها ويرسلها ثم يأكّد ──
var WA_FALLBACK_MIN = 40;   // لو جهاز المكتب ما أكّد الإرسال خلال 40 دقيقة، تنرسل بالإيميل
function waQueue_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('WA_QUEUE') || '[]'); }
function waSave_(q) { PropertiesService.getScriptProperties().setProperty('WA_QUEUE', JSON.stringify(q.slice(-50))); }
// إيقاف مؤقت لتنبيهات الواتساب والإيميل (الشريط الأحمر داخل الموقع يكمل عادي):
//   pauseWaAlerts()  = يوقف ويفضّي الطابور، فما توصل رسائل قديمة لما نرجّعها
//   resumeWaAlerts() = يرجّع التنبيهات من اللحظة هذي
function waPaused_() { return PropertiesService.getScriptProperties().getProperty('WA_PAUSED') === '1'; }
function pauseWaAlerts() {
  var p = PropertiesService.getScriptProperties(); p.setProperty('WA_PAUSED', '1'); p.setProperty('WA_QUEUE', '[]');
  Logger.log('تنبيهات الواتساب والبريد موقوفة، ولا توجد رسائل في الانتظار. للاستئناف: resumeWaAlerts');
}
function resumeWaAlerts() {
  var p = PropertiesService.getScriptProperties(); p.deleteProperty('WA_PAUSED'); p.setProperty('WA_QUEUE', '[]');
  Logger.log('تم استئناف تنبيهات الواتساب.');
}
function waEnqueue_(text, date) {
  if (waPaused_()) return;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var q = waQueue_(); q.push({ id: Utilities.getUuid(), at: Date.now(), date: date, text: text }); waSave_(q); }
  finally { lock.releaseLock(); }
}
function waFallbackEmail_(to) {
  if (waPaused_()) return;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var q = waQueue_(), keep = [], late = [];
    q.forEach(function (m) { (Date.now() - m.at > WA_FALLBACK_MIN * 60000 ? late : keep).push(m); });
    if (!late.length) return;
    emailAlert_(to, '⚠️ تنبيهات المهام (لم تُرسل عبر الواتساب)', late.map(function (m) { return m.text; }).join('\n\n———\n\n') + '\n\nلم يؤكد جهاز المكتب إرسال الواتساب، فأُرسلت هنا.');
    waSave_(keep);
  } finally { lock.releaseLock(); }
}

// تجربة: يحط رسالة تجربة في طابور الواتساب، بعدها شغّل جهاز المكتب يدوي ويوصل المدير
function testWaAlert() { waEnqueue_('✅ تجربة تنبيهات نظام رشف للتشغيل — وصول هذه الرسالة يعني أن الربط يعمل.', ''); }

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
  if (p.action === 'pushurl') return out({ ok: pushSaveUrl_() }); // يحفظ رابط السكربت نفسه، وما يرجّع أي بيانات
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

function queryEq_(token, col, field, value) { return queryOp_(token, col, field, 'EQUAL', { stringValue: value }); }
// كل اللي حالته من القائمة (الطلبات والمهام المفتوحة بس، بدل ما نقرا كل القديم)
function queryIn_(token, col, field, values) { return queryOp_(token, col, field, 'IN', { arrayValue: { values: values.map(function (v) { return { stringValue: v }; }) } }); }
function queryAfter_(token, col, field, iso) { return queryOp_(token, col, field, 'GREATER_THAN', { stringValue: iso }); }
function queryOp_(token, col, field, op, value) {
  var url = 'https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents:runQuery';
  var r = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op: op, value: value } } } })
  });
  if (r.getResponseCode() !== 200) throw new Error('فشل قراءة ' + col + ': ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText()).filter(function (x) { return x.document; }).map(function (x) {
    return { id: x.document.name.split('/').pop(), fields: x.document.fields || {} };
  });
}


// ══════════════════════════════════════════════════════════
// الذكاء الاصطناعي — Gemini المجاني (المفتاح في Script Properties بس)
// قراءة صور الدخل مبنية على برومبتات «نظام الدخل» عند المدير (rshafcafe/daily-income).
// ══════════════════════════════════════════════════════════
var AI = { MATCH_MIN: 70, MAX_REFS: 4, MAX_SHIFTS: 30, MAX_RUNS: 40, BUDGET_MS: 3 * 60000 };
var INC_DEF_METHODS_ = [
  { id: 'mada', nameAr: 'مدى', nameEn: 'mada', isCard: true }, { id: 'cash', nameAr: 'كاش', nameEn: 'Cash', isCash: true },
  { id: 'jahez', nameAr: 'جاهز', nameEn: 'Jahez' }, { id: 'hunger', nameAr: 'هنقرستيشن', nameEn: 'Hunger Station' },
  { id: 'ninja', nameAr: 'نينجا', nameEn: 'Ninja' }, { id: 'keeta', nameAr: 'كيتا', nameEn: 'Keeta' }, { id: 'online', nameAr: 'أونلاين', nameEn: 'Order Online' }];

function installAiTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'aiRun') ScriptApp.deleteTrigger(t); });
  // كل ساعة بدل 10 دقايق: كل تشغيل يقرا من قاعدة البيانات، والحد المجاني 50 ألف قراءة باليوم و90 دقيقة سكربت.
  // التنبيه نفسه ما يتغيّر، بس يوصل خلال ساعة بدل 10 دقايق
  ScriptApp.newTrigger('aiRun').timeBased().everyHours(1).create();
}
function aiRun() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    var t0 = Date.now(), token = opsSignIn_();
    try { aiIncome_(token, t0); } catch (e) { Logger.log('الدخل: ' + e.message); }
    try { aiRefMatch_(token, t0); } catch (e) { Logger.log('صور المهام: ' + e.message); }
  } finally { lock.releaseLock(); }
}
// تجربة: يتأكد إن المفتاح شغّال ويطبع الموديل
function testGemini() { var r = geminiJson_([{ text: 'Return ONLY this JSON: {"ok": true}' }]); Logger.log('Gemini يعمل: ' + JSON.stringify(r) + ' — الموديل: ' + geminiModels_()[0]); }

function geminiKey_() {
  var k = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!k) throw new Error('يجب إضافة GEMINI_API_KEY في Script Properties');
  return String(k).trim().replace(/^[\s'"`]+|[\s'"`,;]+$/g, '');
}
// أحدث موديل Flash مجاني متاح للمفتاح (نفس ترتيب نظام الدخل: الأحدث، Flash قبل Lite، الثابت قبل التجريبي)
function geminiModels_() {
  var c = CacheService.getScriptCache(), hit = c.get('gemModels'); if (hit) return JSON.parse(hit);
  var list = [];
  try {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': geminiKey_() }, muteHttpExceptions: true });
    if (r.getResponseCode() === 200) {
      list = (JSON.parse(r.getContentText()).models || []).filter(function (m) { return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0; })
        .map(function (m) { return String(m.name).replace(/^models\//, ''); })
        .map(function (n) { var m = n.match(/^gemini-(\d+(?:\.\d+)?)-flash(-lite)?(.*)$/); if (!m || /tts|image|audio|live|embed|thinking|exp|computer|robot|native/.test(m[3])) return null;
          return { n: n, v: parseFloat(m[1]), lite: m[2] ? 1 : 0, pre: (m[3] !== '' && m[3] !== '-latest') ? 1 : 0 }; })
        .filter(Boolean).sort(function (a, b) { return (a.pre - b.pre) || (b.v - a.v) || (a.lite - b.lite) || a.n.localeCompare(b.n); })
        .map(function (x) { return x.n; });
    }
  } catch (e) {}
  if (!list.length) list = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
  c.put('gemModels', JSON.stringify(list), 21600);
  return list;
}
function geminiJson_(parts) {
  var key = geminiKey_(), models = geminiModels_(), last = null;
  var body = JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } });
  for (var i = 0; i < models.length && i < 3; i++) {
    for (var a = 0; a < 3; a++) {
      var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent', {
        method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: body, muteHttpExceptions: true });
      var code = r.getResponseCode(), txt = r.getContentText();
      if (code === 200) {
        var cand = (JSON.parse(txt).candidates || [])[0], out = cand && cand.content ? (cand.content.parts || []).map(function (p) { return p.text || ''; }).join('').trim() : '';
        if (!out) { last = new Error('رد فارغ من Gemini'); break; }
        try { return JSON.parse(out); } catch (e) { var m = out.match(/\{[\s\S]*\}/); if (m) return JSON.parse(m[0]); last = new Error('رد Gemini ليس بصيغة JSON'); break; }
      }
      last = new Error('Gemini ' + code + ': ' + txt.slice(0, 160));
      if (code === 429 || code >= 500) { Utilities.sleep([3000, 8000, 15000][a]); continue; }
      break;   // 404 = الموديل انسحب → اللي بعده، وغيره ما يفيد التكرار
    }
  }
  throw last || new Error('لا يوجد رد من Gemini');
}
function imgPart_(dataUrl) {
  var m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('صورة غير صالحة');
  return { inline_data: { mime_type: m[1], data: m[2] } };
}
function getDoc_(token, col, id) {
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/' + col + '/' + encodeURIComponent(id),
    { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (r.getResponseCode() === 404) return null;
  if (r.getResponseCode() !== 200) throw new Error('فشل قراءة ' + col + '/' + id + ': ' + r.getResponseCode());
  var d = JSON.parse(r.getContentText()), o = { id: id };
  Object.keys(d.fields || {}).forEach(function (k) { o[k] = fsPlain_(d.fields[k]); });
  return o;
}
function patchDoc_(token, col, id, data) {
  var mask = Object.keys(data).map(function (k) { return 'updateMask.fieldPaths=' + encodeURIComponent(k); }).join('&');
  var fields = {}; Object.keys(data).forEach(function (k) { fields[k] = fsVal_(data[k]); });
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/' + col + '/' + encodeURIComponent(id) + '?' + mask + '&currentDocument.exists=true', {
    method: 'patch', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ fields: fields }) });
  if (r.getResponseCode() !== 200) throw new Error('فشل الكتابة ' + col + '/' + id + ': ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
}
function aiNotify_(subject, text, date, opsKey) {
  if (opsKey) { if (toOps_('photo', subject, text, opsKey)) return; } // صور المهام لمدير التشغيل
  else opsAlert_(subject.indexOf('الدخل') >= 0 || subject.indexOf('إقفال') >= 0 ? 'income' : 'photo', subject, text, date);
  var p = PropertiesService.getScriptProperties(), to = p.getProperty('OPS_ALERT_EMAILS');
  if (p.getProperty('WA_BRIDGE_KEY')) waEnqueue_(text, date); else if (to) emailAlert_(to, subject, text);
}
function r2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }

// ── 1) الدخل: قراءة صور إقفال الشفت ──
function foodicsPrompt_(methods) {
  var list = methods.map(function (m) { return '- "' + m.id + '": ' + [m.nameEn, m.nameAr].filter(Boolean).map(function (n) { return '"' + n + '"'; }).join(' / '); }).join('\n');
  return 'You are transcribing ONE section of a Foodics "Till Close Report" (Saudi POS receipt, thermal paper, English and/or Arabic).\n\n' +
    'TASK: copy the rows of the "Payments" section exactly as printed. Do NOT calculate, merge, or guess.\n\n' +
    'HOW TO FIND THE SECTION\n- It is headed "Payments" (Arabic: "المدفوعات").\n- Each row is: payment method name ... amount.\n' +
    '- The section ENDS at the row "Total Payments" (Arabic: "إجمالي المدفوعات"). Rows after it ("Total Returns", "Net Payments") are not payment methods.\n\n' +
    'SECTIONS YOU MUST NEVER READ FROM\n- "Drawer Operations" (below "Net Payments"): Total Pay In, Total Pay Out, Total Cash Drops, "Total Payment Operations", "Total Return Operations", Opening Amount, Closing Amount, Estimated Cash In Register, Cash Shortage/Excess.\n' +
    '  WARNING: "Total Payment Operations" is NOT "Total Payments" and is NOT the Cash payment. Ignore it completely.\n- Sales, taxes, discounts, orders count, or any other section.\n\n' +
    'KNOWN PAYMENT METHODS (id: names that may be printed)\n' + list + '\n\n' +
    'OUTPUT — return ONLY this JSON object:\n{\n  "lines": [ { "label": "<method name exactly as printed>", "amount": <number>, "field": "<matching id from the list above, or null>" } ],\n  "total_payments": <number printed on the "Total Payments" row, or null if not visible>,\n  "readable": <true if the Payments section is fully legible, otherwise false>\n}\n\n' +
    'RULES\n- One entry in "lines" per printed row of the Payments section, in printed order. Include rows whose method is not in the list (field = null).\n' +
    '- Do not include "Total Payments", "Total Returns", "Net Payments" or any Drawer Operations row in "lines".\n' +
    '- Amounts: ignore the currency sign (﷼ / SAR), remove thousands separators: "1,484.00" -> 1484.00. Convert Arabic-Indic digits (٠-٩) to 0-9.\n' +
    '- Read digit by digit. Easily confused pairs: 1/7, 0/8, 3/8, 5/6.\n- SELF-CHECK: the amounts in "lines" must add up to "total_payments". If they do not, re-read every row before answering.\n' +
    '- If a method from the list is not printed, simply omit it. If there is no Payments section in the image, return {"lines": [], "total_payments": null, "readable": false}.';
}
var CASH_PROMPT_ = 'You are analyzing an image of Saudi Riyal cash. Identify EVERY item one-by-one.\n\n' +
  'BANKNOTES (read the printed number on each note): 500 SAR blue/dark teal; 200 SAR brown/olive; 100 SAR pink/red; 50 SAR yellow-green; 20 SAR gray/purple-gray G20 note (do not confuse 20 with 10); 10 SAR brown; 5 SAR purple with flowers; 1 SAR green small note.\n' +
  'COINS: read the number stamped on the coin. "١ ريال"/"1 RIYAL" = 1 SAR, "٢ ريالان"/"2 RIYALS" = 2 SAR, "نصف ريال"/"50 HALALAS" = 0.5 SAR. If unclear, default to 1 SAR. Never mark a coin 2 SAR unless you clearly read 2.\n\n' +
  'List every note and coin (even upside-down or partly covered), read its number, count duplicates, and verify the sum.\n\n' +
  'Return ONLY this JSON: {"items_seen": [], "count_500": 0, "count_200": 0, "count_100": 0, "count_50": 0, "count_20": 0, "count_10": 0, "count_5": 0, "count_1_bill": 0, "coins_1sar": 0, "coins_2sar": 0, "coins_halala": 0, "cash": 0, "confidence": "high"}\n' +
  'coins_halala = total value of halala coins in SAR. cash = sum of everything. confidence: high | medium | low';
var NETWORK_PROMPT_ = 'This is a card-terminal (mada / POS network) receipt, usually an end-of-day reconciliation/settlement slip.\n' +
  'Find the GRAND TOTAL approved amount for the whole slip (labels such as "TOTAL", "TOTALS", "GRAND TOTAL", "الإجمالي", "المجموع").\n' +
  'If the slip lists several card schemes (mada, VISA, MASTERCARD, ...) with one grand total, return the grand total, not a scheme subtotal.\nIf it is a single purchase receipt, return its amount.\n' +
  'Return ONLY this JSON: {"mada": <number>}\nRemove thousands separators, convert Arabic-Indic digits to 0-9, use 0 if no amount is visible.';
var NOT_A_METHOD_ = /total|net|returns|إجمالي|صافي|مرتجع/i;
function mapFoodics_(raw, methods) {
  var vals = {}, warn = [], sum = 0; methods.forEach(function (m) { vals[m.id] = 0; });
  (raw && raw.lines || []).forEach(function (l) {
    var amt = r2_(typeof l.amount === 'string' ? l.amount.replace(/[,\s﷼]/g, '') : l.amount), label = String(l.label || '').trim();
    if (!label || NOT_A_METHOD_.test(label)) return;
    sum = r2_(sum + amt);
    var low = label.toLowerCase(), t = methods.filter(function (m) { return [m.nameEn, m.nameAr, m.id].filter(Boolean).some(function (n) { return low === String(n).toLowerCase(); }); })[0]
      || methods.filter(function (m) { return m.id === l.field; })[0]
      || methods.filter(function (m) { return [m.nameEn, m.nameAr].filter(Boolean).some(function (n) { return low.indexOf(String(n).toLowerCase()) >= 0; }); })[0];
    if (t) vals[t.id] = r2_(vals[t.id] + amt); else if (amt) warn.push('فودكس: بند غير معروف ' + label + ' = ' + amt);
  });
  var total = raw && raw.total_payments != null ? r2_(raw.total_payments) : null;
  if (total && Math.abs(sum - total) >= 1) warn.push('فودكس: مجموع البنود ' + sum + ' لا يساوي Total Payments ' + total + ' — يجب مراجعة الورقة');
  if (raw && raw.readable === false) warn.push('فودكس: الورقة غير واضحة بالكامل');
  return { vals: vals, total: total, warn: warn };
}
function cashTotal_(d) {
  var i = function (v) { return Math.max(0, parseInt(v, 10) || 0); };
  var coins = i(d.coins_1sar) + i(d.coins_2sar) * 2 + r2_(d.coins_halala);
  var c = i(d.count_500) * 500 + i(d.count_200) * 200 + i(d.count_100) * 100 + i(d.count_50) * 50 + i(d.count_20) * 20 + i(d.count_10) * 10 + i(d.count_5) * 5 + i(d.count_1_bill) + coins;
  return { total: r2_(c > 0 ? c : d.cash), confidence: d.confidence || 'low' };
}
function aiIncome_(token, t0) {
  var cfg = getDoc_(token, 'incomeCfg', 'main'), methods = (cfg && cfg.methods && cfg.methods.length ? cfg.methods : INC_DEF_METHODS_).filter(function (m) { return m.active !== false; });
  var todo = plainDocs_(queryEq_(token, 'incomeShifts', 'status', 'new')).filter(function (s) { return !s.ai; }).slice(0, AI.MAX_SHIFTS);
  todo.forEach(function (sh) {
    if (Date.now() - t0 > AI.BUDGET_MS) return;
    var photos = plainDocs_(queryEq_(token, 'incomePhotos', 'shiftDoc', sh.id));
    var ai = { foodics: null, foodicsTotal: null, cashImage: 0, networkImage: 0, warnings: [], errors: [], readAt: new Date().toISOString(), model: geminiModels_()[0] };
    photos.forEach(function (p) {
      try {
        if (p.cat === 'foodics') {
          var f = mapFoodics_(geminiJson_([{ text: foodicsPrompt_(methods) }, imgPart_(p.data)]), methods);
          ai.foodics = ai.foodics || {}; Object.keys(f.vals).forEach(function (k) { ai.foodics[k] = r2_((ai.foodics[k] || 0) + f.vals[k]); });
          if (f.total != null) ai.foodicsTotal = r2_((ai.foodicsTotal || 0) + f.total);
          ai.warnings = ai.warnings.concat(f.warn);
        } else if (p.cat === 'cash') {
          var c = cashTotal_(geminiJson_([{ text: CASH_PROMPT_ }, imgPart_(p.data)]));
          ai.cashImage = r2_(ai.cashImage + c.total); if (c.confidence === 'low') ai.warnings.push('الكاش: الصورة غير واضحة، ويجب العد يدوياً');
        } else if (p.cat === 'network') {
          ai.networkImage = r2_(ai.networkImage + r2_(geminiJson_([{ text: NETWORK_PROMPT_ }, imgPart_(p.data)]).mada));
        }
      } catch (e) { ai.errors.push((p.cat || '') + ': ' + e.message); }
    });
    patchDoc_(token, 'incomeShifts', sh.id, { ai: ai });
    var alerts = incomeAlerts_(sh, ai, methods);
    if (alerts.length) aiNotify_('🧾 فرق في إقفال الشفت — ' + sh.branchName,
      '🧾 فرق في إقفال الشفت\n' + sh.branchName + (sh.shiftName ? ' · شفت ' + sh.shiftName : '') + ' · ' + sh.date + (sh.isSurprise ? ' (جرد مفاجئ)' : '') + '\n\n' +
      alerts.map(function (a) { return '• ' + a; }).join('\n') + '\n\nالصور والتفاصيل في نظام رشف ← الدخل اليومي.', sh.date);
  });
}
// نفس مقارنة الموقع (income.js ← incCompare)
function incomeAlerts_(sh, ai, methods) {
  var p = sh.payments || {}, out = [], tol = 1, sumIds = function (o, ids) { return r2_(ids.reduce(function (s, id) { return s + (Number(o && o[id]) || 0); }, 0)); };
  if (ai.foodics) methods.forEach(function (m) { var w = Number(p[m.id]) || 0, f = Number(ai.foodics[m.id]) || 0; if (Math.abs(w - f) >= tol) out.push(m.nameAr + ': المكتوب ' + w + ' وفودكس ' + f); });
  var cashIds = methods.filter(function (m) { return m.isCash; }).map(function (m) { return m.id; }), cardIds = methods.filter(function (m) { return m.isCard; }).map(function (m) { return m.id; });
  if (ai.cashImage > 0 && Math.abs(sumIds(p, cashIds) - ai.cashImage) >= tol) out.push('الكاش: المكتوب ' + sumIds(p, cashIds) + ' والمعدود في الصورة ' + ai.cashImage);
  if (ai.networkImage > 0 && Math.abs(sumIds(p, cardIds) - ai.networkImage) >= tol) out.push('الشبكة: المكتوب ' + sumIds(p, cardIds) + ' وورقة الشبكة ' + ai.networkImage);
  if (ai.errors.length && !ai.foodics) out.push('تعذّرت قراءة ورقة فودكس — يجب مراجعتها يدوياً');
  return out;
}

// ── 2) صور المهام × الصور المرجعية ──
var MATCH_PROMPT_ = 'You are a quality inspector for a coffee shop chain. The FIRST {N} images are REFERENCE photos showing how this task must look when done correctly: "{STEP}" (task list: "{LIST}").{NOTE}\n' +
  'The LAST image is the photo the employee just took.\n\nJudge whether the LAST photo shows the SAME place/equipment AND the same finished standard as the references (cleanliness, arrangement, completeness). ' +
  'Ignore lighting, angle, time stamp text and small framing differences. A photo of a different object, a dark/blurred photo, a photo of a screen or paper, or an obviously unfinished task must score low.\n\n' +
  'Return ONLY this JSON: {"score": <0-100>, "same_subject": <true|false>, "reason": "<one short sentence in Arabic (Saudi dialect) explaining the main difference or confirming it matches>"}';
function aiRefMatch_(token, t0) {
  var date = riyadhNow_().date, cfg = getDoc_(token, 'appConfig', 'main') || {}, min = Number(cfg.matchMin) || AI.MATCH_MIN;
  // نقرا اللي خلص من آخر مرة بس (بهامش ساعتين)، مو كل مهام اليوم كل مرة
  var props = PropertiesService.getScriptProperties(), last = props.getProperty('AI_RUNS_AT') || '', from = new Date(Date.now() - 24 * 36e5).toISOString(), started = new Date().toISOString();
  if (last && last > from) from = new Date(Date.parse(last) - 2 * 36e5).toISOString();
  var all = plainDocs_(queryAfter_(token, 'opsRuns', 'doneAt', from)).filter(function (r) { return r.status === 'done' && !r.aiAt; })
    .sort(function (a, b) { return String(a.doneAt) < String(b.doneAt) ? -1 : 1; }), runs = all.slice(0, AI.MAX_RUNS), left = all.length > runs.length ? all[runs.length].doneAt : '';
  props.setProperty('AI_RUNS_AT', left || started);
  if (!runs.length) return;
  var lists = {}, refs = {}, retry = '';
  runs.forEach(function (run) {
    if (Date.now() - t0 > AI.BUDGET_MS) { if (!left || run.doneAt < left) { left = run.doneAt; props.setProperty('AI_RUNS_AT', left); } return; } // الباقي للساعة الجاية
    var list = lists[run.listId] = lists[run.listId] || getDoc_(token, 'opsLists', run.listId) || { steps: [] };
    var matches = {}, bad = [], tried = 0, failed = 0;
    (list.steps || []).forEach(function (st) {
      var a = (run.answers || {})[st.id] || {};
      if (!(st.refCount > 0) || !/^media:/.test(String(a.v || '')) || !(st.type === 'photo' || st.type === 'camera')) return;
      try {
        if (!refs[run.listId]) refs[run.listId] = plainDocs_(queryEq_(token, 'opsRefs', 'listId', run.listId));
        var rs = refs[run.listId].filter(function (x) { return x.stepId === st.id; });
        if (!rs.length) return;
        rs = rs.sort(function () { return Math.random() - 0.5; }).slice(0, AI.MAX_REFS);
        var photo = getDoc_(token, 'opsPhotos', String(a.v).replace('media:', ''));
        if (!photo || !photo.data) return;
        tried++;
        var prompt = MATCH_PROMPT_.replace('{N}', rs.length).replace('{STEP}', st.name || '').replace('{LIST}', list.name || run.listName || '').replace('{NOTE}', st.refNote ? '\nWhat matters most (from the manager): ' + st.refNote : '');
        var parts = [{ text: prompt }].concat(rs.map(function (x) { return imgPart_(x.data); })).concat([imgPart_(photo.data)]);
        var res = geminiJson_(parts), score = Math.max(0, Math.min(100, Math.round(Number(res.score) || 0)));
        if (res.same_subject === false) score = Math.min(score, 30);
        matches[st.id] = { score: score, ok: score >= min, reason: String(res.reason || '').slice(0, 200), at: new Date().toISOString() };
        if (score < min) bad.push('• ' + (st.name || '') + ': ' + score + '% — ' + matches[st.id].reason);
      } catch (e) { failed++; matches[st.id] = { score: null, ok: null, reason: 'تعذّرت المقارنة: ' + e.message.slice(0, 120) }; }
    });
    // الذكاء ما رد على ولا صورة: نعيدها الساعة الجاية، ولين 3 مرات (العدّ في السكربت، والهامش ساعتين)
    if (tried && failed >= tried) {
      var ck = 'aiTry_' + run.id, cc = CacheService.getScriptCache(), n = Number(cc.get(ck) || 0) + 1; cc.put(ck, String(n), 21600);
      if (n < 3) { retry = !retry || run.doneAt < retry ? run.doneAt : retry; return; }
    }
    patchDoc_(token, 'opsRuns', run.id, { matches: matches, aiAt: new Date().toISOString() });
    if (bad.length) aiNotify_('📷 صورة غير مطابقة للمرجع — ' + run.branchName,
      '📷 صورة غير مطابقة للصور المرجعية\n' + run.branchName + ' · ' + (run.listName || list.name || '') + ' · ' + run.date + '\n\n' + bad.join('\n') + '\n\nالصورة في نظام رشف ← مهام الفروع اليومية.', run.date, run.id);
  });
  if (retry && (!left || retry < left)) props.setProperty('AI_RUNS_AT', retry);
}


// ══ الإضافة 3: التصعيد التلقائي + الإضافة 10: تذكير التعاميم ══
// يقرا بس (المهام، الطلبات، مهام الفريق، الموظفين، الإعدادات) ويكتب: تنبيه في notifications برقم ثابت (ما يتكرر)،
// وعلامة escalatedAt/escalatedTo على المتأخر. ما يرسل واتساب ولا إيميل (التنبيهات الخارجية موقوفة بقرار فاطمة).
function installEscalationTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'escalateOverdue') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('escalateOverdue').timeBased().everyHours(1).create();
}
// قيمة من «المبالغ والنِّسب» في الإعدادات (appLists/main.amountsLog): آخر قيمة سارية للشهر الحالي
function amtNow_(lists, key, def) {
  var ym = Utilities.formatDate(new Date(), OPS.TZ, 'yyyy-MM'), v;
  ((lists && lists.amountsLog) || []).slice().sort(function (a, b) { return String(a.from).localeCompare(String(b.from)); })
    .forEach(function (e) { if (String(e.from) <= ym && e.v && typeof e.v[key] === 'number') v = e.v[key]; });
  return v === undefined ? def : v;
}
// مدير المسؤول: المدير المباشر من بطاقته (managerId)، وإلا مدير قسمه (للأقسام الإدارية)، وإلا المدير العام
function managerOf_(emps, empId) {
  var e = emps.filter(function (x) { return x.id === empId; })[0];
  if (!e) return 'admin';
  if (e.managerId === 'admin') return 'admin';
  if (e.managerId && e.managerId !== empId && live_(emps.filter(function (x) { return x.id === e.managerId; })[0])) return e.managerId;
  if (e.supType === 'admin' && e.deptHead !== true) {
    var dept = e.userType || e.supType;
    var head = emps.filter(function (x) { return x.deptHead === true && live_(x) && (x.userType || x.supType) === dept && x.id !== empId; })[0];
    if (head) return head.id;
  }
  // مشرفين الفروع والجودة: مدير قسمهم، وإلا مدير التشغيل
  if (e.supType !== 'admin' && e.deptHead !== true) {
    var d = e.userType || e.supType || 'branch', h = emps.filter(function (x) { return x.deptHead === true && live_(x) && (x.userType || x.supType) === d && x.id !== empId; })[0];
    if (h) return h.id;
    var op = opsOwners_(emps).filter(function (id) { return id !== empId; })[0];
    if (op) return op;
  }
  return 'admin';
}
function deptHeadOf_(emps, dept) {
  var head = emps.filter(function (x) { return x.deptHead === true && live_(x) && (x.userType || x.supType) === dept; })[0];
  return head ? head.id : 'admin';
}
// تنبيه برقم ثابت: لو موجود من قبل (409) ما يتكرر
function notify_(token, id, data) {
  data.at = new Date().toISOString(); data.seen = false;
  var made = createOnce_(token, 'notifications', id, data);
  if (made) pushNotify_(token, id, data);
  return made;
}
// إضافة مستند برقم ثابت: لو موجود (409) ما يتكرر ولا ينكتب فوقه
function createOnce_(token, col, id, data) {
  var fields = {}; Object.keys(data).forEach(function (k) { fields[k] = fsVal_(data[k]); });
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/' + col + '?documentId=' + encodeURIComponent(id), {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ fields: fields }) });
  var c = r.getResponseCode();
  if (c !== 200 && c !== 409) throw new Error('فشل إضافة ' + col + '/' + id + ': ' + c + ' ' + r.getContentText().slice(0, 200));
  return c === 200;
}
// الإضافة 12: لو المدير مفوّض اعتماداته لبديل (delegations/{id} ساري الحين) التنبيه يروح للبديل
function delegateOf_(delegs, id, now) {
  var d = delegs.filter(function (x) { return x.id === id; })[0];
  return d && d.toId && Number(d.startMs) <= now && now <= Number(d.endMs) ? d.toId : '';
}
// الإضافة 7: الصيانة الوقائية. لكل جهاز نوعه له دورية (الإعدادات ← القوائم ← أنواع المعدات ← «الصيانة الوقائية كل»):
// الموعد = آخر صيانة وقائية (أو تاريخ الشراء، أو تاريخ الإضافة) + الدورية. لما يحين، مهمة لمشرف الفرع برقم ثابت prev_<الجهاز>_<الموعد>.
// المشرف لما يرسلها «تم التنفيذ» تنسجل صيانة وقائية على الجهاز، والموعد الجاي يبدأ من يومها.
function preventiveTasks_(token, lists) {
  var types = {}; ((lists && lists.equipmentTypes) || []).forEach(function (t) { if (!t.deleted && Number(t.everyDays) > 0) types[t.id] = Number(t.everyDays); });
  if (!Object.keys(types).length) return 0;
  var today = Utilities.formatDate(new Date(), OPS.TZ, 'yyyy-MM-dd'), made = 0;
  plainDocs_(listCollection_(token, 'equipment')).forEach(function (e) {
    var every = types[e.typeId]; if (!every || e.status === 'retired' || !e.ownerId || e.ownerId === 'admin') return;
    var last = (e.maint || []).filter(function (m) { return m.kind === 'preventive' && m.date; }).map(function (m) { return m.date; }).sort().pop()
      || e.purchaseDate || String(e.createdAt || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(last)) return;
    var d = new Date(last + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + every);
    var due = d.toISOString().slice(0, 10); if (due > today) return;
    var now = new Date().toISOString();
    if (createOnce_(token, 'tasks', 'prev_' + e.id + '_' + due.replace(/-/g, ''), {
      empId: e.ownerId, title: 'صيانة وقائية: ' + (e.name || '') + (e.branchName ? ' — ' + e.branchName : ''),
      description: 'موعد الصيانة الوقائية الدورية (كل ' + every + ' يوم) كان ' + due + '. بعد الانتهاء يُضغط «تم التنفيذ» ويُسجل على الجهاز.',
      links: [], deadlineDays: 2, importance: 0, status: 'pending', createdAt: now, date: today, createdBy: 'system', createdByName: 'النظام',
      branchId: e.branchId || '', branchName: e.branchName || '', source: { type: 'preventive', eqId: e.id, due: due }, log: [] })) made++;
  });
  return made;
}
// موعد teamTasks محفوظ «YYYY-MM-DDTHH:MM» بتوقيت الرياض
function riyadhMs_(s) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(s || '')); if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 23) - 3, +(m[5] || 59)); }
// شغل يكفيه مرة باليوم (بعد الساعة hour بتوقيت الرياض)، والتصعيد نفسه يبقى كل ساعة. لو فشل يعيد الساعة الجاية
function oncePerDay_(key, hour, fn, name) {
  var t = riyadhNow_(), props = PropertiesService.getScriptProperties();
  if (t.min < hour * 60 || props.getProperty(key) === t.date) return false;
  try { fn(); props.setProperty(key, t.date); return true; } catch (e) { Logger.log(name + ': ' + e.message); return false; }
}
function escalateOverdue() {
  var hr = Math.floor(riyadhNow_().min / 60);
  if (hr >= 1 && hr < 7) return 0; // بالليل ما أحد يتابع: ما نقرا شي. المهلة بالساعات الطويلة، فتنحسب من 7 الصبح
  var token = opsSignIn_(), now = Date.now(), made = 0;
  var lists = getDoc_(token, 'appLists', 'main') || {};
  var graceMs = amtNow_(lists, 'escGraceH', 24) * 36e5;
  var emps = plainDocs_(listCollection_(token, 'employees'));
  var nameOf = function (id) { if (id === 'admin') return 'الرئيس التنفيذي'; var e = emps.filter(function (x) { return x.id === id; })[0]; return e ? e.name : ''; };
  var delegs = []; try { delegs = plainDocs_(listCollection_(token, 'delegations')); } catch (e) {}
  oncePerDay_('PREV_DAY', 7, function () { made += preventiveTasks_(token, lists); }, 'الصيانة الوقائية');
  var esc = function (col, id, to, title, text) {
    if (!to) return;
    var dg = delegateOf_(delegs, to, now); if (dg) { text += ' — (أنت بديل ' + nameOf(to) + ')'; to = dg; }
    notify_(token, 'esc_' + col + '_' + id, { toId: to, kind: 'escalation', title: title, text: text, ref: { col: col, id: id } });
    patchDoc_(token, col, id, { escalatedAt: new Date().toISOString(), escalatedTo: to });
    made++;
  };
  var soon = []; // للإشعارات: كل مهمة مفتوحة وموعدها (pushDue_)
  // 1) المهام: الموعد = وقت الإضافة + عدد الأيام
  plainDocs_(queryIn_(token, 'tasks', 'status', ['pending', 'in_progress', 'on_hold', 'returned', 'late'])).forEach(function (t) {
    if (t.escalatedAt || ['done', 'not_done', 'cancelled', 'pending_approval'].indexOf(t.status) >= 0 || !t.empId) return;
    var c = Date.parse(t.createdAt || '') || Date.parse((t.date || '') + 'T00:00:00+03:00');
    if (isNaN(c)) return;
    var due = c + (parseInt(t.deadlineDays, 10) || 7) * 864e5;
    soon.push({ col: 'tasks', id: t.id, to: t.empId, title: t.title, due: due });
    if (now - due < graceMs) return;
    esc('tasks', t.id, managerOf_(emps, t.empId), '⏰ مهمة متأخرة: ' + (t.title || ''),
      'المسؤول: ' + nameOf(t.empId) + ' — تجاوزت موعدها ' + Utilities.formatDate(new Date(due), OPS.TZ, 'yyyy-MM-dd HH:mm') + (t.branchName ? ' — ' + t.branchName : ''));
  });
  // 2) الطلبات المفتوحة: المهلة حسب الأولوية من إعدادات الطلبات (بالساعات)
  var cfg = getDoc_(token, 'reqConfig', 'main') || {};
  var sla = { urgent: 24, high: 72, normal: 168 }; Object.keys(cfg.sla || {}).forEach(function (k) { sla[k] = Number(cfg.sla[k]) || sla[k]; });
  plainDocs_(queryIn_(token, 'requests', 'status', ['pending', 'needs_info', 'in_progress'])).forEach(function (r) {
    if (r.escalatedAt || ['pending', 'needs_info', 'in_progress'].indexOf(r.status) < 0) return;
    var c = Date.parse(r.createdAt || ''); if (isNaN(c)) return;
    if (now - (c + (sla[r.priority] || 168) * 36e5) < graceMs) return;
    var who = r.status === 'pending' ? ((r.chain || [])[r.step || 0] || {}).who : r.status === 'in_progress' ? (r.executor || {}).who : r.requesterId;
    if (!who || who === 'admin') return;   // عند الرئيس التنفيذي نفسه: ما فيه أعلى منه
    var to = who.indexOf('dept:') === 0 ? deptHeadOf_(emps, who.slice(5)) : managerOf_(emps, who);
    esc('requests', r.id, to, '⏰ طلب متأخر #' + (r.no || '') + ': ' + (r.title || ''),
      'عند: ' + (who.indexOf('dept:') === 0 ? 'قسم ' + who.slice(5) : nameOf(who)) + (r.branchName ? ' — ' + r.branchName : ''));
  });
  // 3) مهام الفريق
  plainDocs_(queryIn_(token, 'teamTasks', 'status', ['new', 'doing', 'fix'])).forEach(function (t) {
    if (t.escalatedAt || ['new', 'doing', 'fix'].indexOf(t.status) < 0 || !t.assigneeId) return;
    var due = riyadhMs_(t.due); if (isNaN(due)) return;
    soon.push({ col: 'teamTasks', id: t.id, to: t.assigneeId, title: t.title, due: due });
    if (now - due < graceMs) return;
    esc('teamTasks', t.id, managerOf_(emps, t.assigneeId), '⏰ مهمة فريق متأخرة: ' + (t.title || ''), 'المسؤول: ' + (t.assigneeName || nameOf(t.assigneeId)));
  });
  // 4) تذكير التعاميم: بعد عدد الأيام، للمستهدفين اللي ما قرأوا (الموظفين بحسابات؛ يوزرات الشفت يشوفونه في شاشتهم لين يقرون)
  oncePerDay_('CIRC_DAY', 9, function () {
  var remindMs = amtNow_(lists, 'circRemindDays', 2) * 864e5;
  plainDocs_(listCollection_(token, 'circulars')).forEach(function (ci) {
    var at = Date.parse(ci.at || ''); if (isNaN(at) || now - at < remindMs || ci.archived === true) return;
    var read = {}; plainDocs_(listCollection_(token, 'circulars/' + ci.id + '/reads')).forEach(function (r) { if (r.empId) read[r.empId] = 1; });
    emps.filter(function (e) { return live_(e) && !read[e.id] && (ci.audAll === true || (ci.deptIds || []).indexOf(e.userType || e.supType || 'branch') >= 0); })
      .forEach(function (e) {
        if (notify_(token, 'circ_' + ci.id + '_' + e.id, { toId: e.id, kind: 'circular', title: '📢 تذكير: تعميم غير مقروء', text: ci.title || '', ref: { col: 'circulars', id: ci.id } })) made++;
      });
  });
  }, 'تذكير التعاميم');
  try { pushDue_(token, soon); } catch (e) { Logger.log('إشعارات الموعد: ' + e.message); }
  Logger.log('التصعيد والتذكير: ' + made);
  return made;
}


// ══ فحص المنتجات في تطبيق رشف (نفدت الكمية / مخفية) — المنتجات الرئيسية والإضافات ══
// المصدر: واجهة منيو رشف العامة (نفس اللي يفتحها العميل في rshaf.com/menu)، قراءة بس، بدون دخول.
//  • «نفد»: المنتج أو الإضافة عليه out_off_stock في الفرع (أو مجموعته، أو can_order=false).
//  • «مخفي»: الإضافة عليها is_hidden، أو المنتج/الإضافة ظاهر في فرع ثاني على نفس المنيو وغايب هنا،
//    أو كان ظاهر خلال آخر STOCK.REF_DAYS أيام (عشان لو انخفى من كل الفروع نعرف).
// الإعدادات (من صفحة «توفر منتجات التطبيق» للمدير العام): appStock/_cfg = {map:{فرع أوردر: فرع النظام}, ignore:[مفاتيح], extra:[موظفين]}
var STOCK = { BASE: 'https://rshaf.com/api/requests/api/v1', REF_DAYS: 7, BATCH: 25 };
function installStockTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'checkAppStock') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('checkAppStock').timeBased().everyHours(4).create();
  checkAppStock();
}
function stockGetAll_(paths) {
  var out = [];
  for (var i = 0; i < paths.length; i += STOCK.BATCH) {
    var rs = UrlFetchApp.fetchAll(paths.slice(i, i + STOCK.BATCH).map(function (p) {
      return { url: STOCK.BASE + p, muteHttpExceptions: true, headers: { Accept: 'application/json' } }; }));
    rs.forEach(function (r) {
      if (r.getResponseCode() !== 200) throw new Error('قائمة رشف أعادت ' + r.getResponseCode());
      var j = JSON.parse(r.getContentText()); out.push(j && j.data !== undefined ? j.data : j);
    });
  }
  return out;
}
// يقرا منيو فرع واحد: {keys:{مفتاح:{kind,item,group,option}}, issues:{مفتاح:'oos'|'hidden'}}
function stockReadBranch_(b) {
  var q = 'branch_id=' + encodeURIComponent(b.id);
  var groups = stockGetAll_(['/menu/frontend/groups-items?page=1&per_page=100&type=pickup&menu_id=' + encodeURIComponent(b.menu_id) + '&' + q])[0] || [];
  var lists = stockGetAll_(groups.map(function (g) { return '/menu/frontend/menus-items?page=1&per_page=200&group_id=' + encodeURIComponent(g.id) + '&' + q; }));
  var items = [];
  groups.forEach(function (g, gi) { (lists[gi] || []).forEach(function (it) { items.push({ g: g, it: it }); }); });
  var details = stockGetAll_(items.map(function (x) { return '/menu/frontend/items/' + encodeURIComponent(x.it.id) + '?type=pickup&' + q; }));
  var keys = {}, issues = {};
  items.forEach(function (x, i) {
    var d = details[i] || {}, name = x.it.name || d.name || '';
    var ik = 'i:' + (d.pos_id || name);
    keys[ik] = { kind: 'item', item: name, group: x.g.name || '' };
    if (x.it.out_off_stock || d.out_off_stock || x.g.out_off_stock || d.can_order === false) { issues[ik] = 'oos'; return; }
    (d.option_groups || []).forEach(function (og) {
      (og.options || []).forEach(function (op) {
        var ok = 'o:' + (d.pos_id || name) + '|' + (og.name || '') + '|' + (op.name || '');
        keys[ok] = { kind: 'option', item: name, group: og.name || '', option: op.name || '' };
        if (og.is_hidden || op.is_hidden) issues[ok] = 'hidden';
        else if (og.out_off_stock || op.out_off_stock) issues[ok] = 'oos';
      });
    });
  });
  return { keys: keys, issues: issues, nItems: items.length };
}
// فرع النظام المقابل لفرع أوردر: من الإعدادات، وإلا بالاسم (بعد حذف «فرع» والمسافات والشرطات)
function stockNorm_(s) { return String(s || '').replace(/فرع/g, '').replace(/[\s\-–_.،,]+/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); }
function stockOpsBranches_(emps) {
  var out = [], seen = {};
  emps.forEach(function (e) {
    if (e.deleted || e.supType === 'quality') return;
    (e.branches || []).forEach(function (b) {
      if (!b || !b.name || b.visitsOnly === true || b.isLabBranch) return;
      var id = b.branchId || b.name; if (seen[id]) return; seen[id] = 1;
      out.push({ id: id, name: b.name, owner: e.id });
    });
  });
  return out;
}
function checkAppStock() {
  var token = opsSignIn_(), nowIso = new Date().toISOString(), nowMs = Date.now();
  var stamp = Utilities.formatDate(new Date(), OPS.TZ, 'yyyyMMddHH');
  var cfg = getDoc_(token, 'appStock', '_cfg') || {}, map = cfg.map || {}, ignore = {};
  (cfg.ignore || []).forEach(function (k) { ignore[k] = 1; });
  var emps = plainDocs_(listCollection_(token, 'employees'));
  var opsBr = stockOpsBranches_(emps);
  var brs = stockGetAll_(['/branch/frontend/branches-pickup'])[0] || [];
  var reads = {}, errors = [];
  brs.forEach(function (b) { try { reads[b.id] = stockReadBranch_(b); } catch (e) { errors.push(b.name + ': ' + e.message); } });
  // المرجع لكل منيو: كل مفتاح انشاف، وآخر مرة انشاف
  var refs = {};
  brs.forEach(function (b) {
    if (!reads[b.id]) return;
    var ref = refs[b.menu_id] = refs[b.menu_id] || (getDoc_(token, 'appStock', '_ref_' + b.menu_id) || {}).keys || {};
    Object.keys(reads[b.id].keys).forEach(function (k) { ref[k] = Object.assign({}, reads[b.id].keys[k], { last: nowIso }); });
  });
  var made = 0, sent = 0;
  brs.forEach(function (b) {
    var r = reads[b.id]; if (!r) return;
    var ref = refs[b.menu_id] || {}, issues = {};
    Object.keys(r.issues).forEach(function (k) { issues[k] = r.issues[k]; });
    Object.keys(ref).forEach(function (k) {
      if (r.keys[k] || issues[k]) return;
      // الإضافة تحت منتج مخفي أو نافد: يكفي المنتج نفسه
      if (ref[k].kind === 'option' && (issues['i:' + k.slice(2).split('|')[0]] || !r.keys['i:' + k.slice(2).split('|')[0]])) return;
      if (nowMs - Date.parse(ref[k].last || 0) <= STOCK.REF_DAYS * 864e5) issues[k] = 'hidden';
    });
    var prev = getDoc_(token, 'appStock', b.id) || {}, since = {};
    (prev.issues || []).forEach(function (x) { since[x.k] = x.since; });
    var list = Object.keys(issues).filter(function (k) { return !ignore[k]; }).map(function (k) {
      var m = r.keys[k] || ref[k] || {};
      return { k: k, kind: m.kind || (k[0] === 'o' ? 'option' : 'item'), state: issues[k], item: m.item || '', group: m.group || '', option: m.option || '', since: since[k] || nowIso, isNew: !since[k] };
    }).sort(function (a, c) { return (a.kind === c.kind ? 0 : a.kind === 'item' ? -1 : 1) || a.item.localeCompare(c.item); });
    var ob = null, how = '';
    if (map[b.id]) { ob = opsBr.filter(function (x) { return x.id === map[b.id]; })[0] || null; how = 'manual'; }
    if (!ob) { var n = stockNorm_(b.name); ob = opsBr.filter(function (x) { var m = stockNorm_(x.name); return m && n && (m === n || m.indexOf(n) >= 0 || n.indexOf(m) >= 0); })[0] || null; how = ob ? 'auto' : ''; }
    var doc = { name: b.name, menuId: b.menu_id, opsBranchId: ob ? ob.id : '', opsBranchName: ob ? ob.name : '', ownerId: ob ? ob.owner : '', match: how,
      at: nowIso, nItems: r.nItems, issues: list.map(function (x) { var y = Object.assign({}, x); delete y.isNew; return y; }) };
    setDoc_(token, 'appStock', b.id, doc); made++;
    if (!list.length) return;
    // تنبيه: لمشرف الفرع (أو المدير العام لو الفرع مو مربوط) + اللي مختارين في الإعدادات
    var lbl = function (x) { return (x.isNew ? '🆕 ' : '') + (x.kind === 'item' ? x.item : x.option + ' (إضافة في ' + x.item + ')') + ' — ' + (x.state === 'oos' ? 'نفدت' : 'مخفي'); };
    var text = list.slice(0, 10).map(lbl).join('\n') + (list.length > 10 ? '\n… و' + (list.length - 10) + ' غيرها' : '');
    var title = '🛑 ' + list.length + ' منتج/إضافة متوقفة في تطبيق رشف — ' + (ob ? ob.name : b.name);
    var to = {}; to[ob && live_(emps.filter(function (e) { return e.id === ob.owner; })[0]) ? ob.owner : opsOwners_(emps)[0] || 'admin'] = 1; (cfg.extra || []).forEach(function (id) { to[id] = 1; });
    Object.keys(to).forEach(function (id) {
      if (notify_(token, 'stk_' + b.id.slice(0, 8) + '_' + stamp + '_' + id, { toId: id, kind: 'stock', title: title, text: text, ref: { col: 'appStock', id: b.id } })) sent++;
    });
  });
  Object.keys(refs).forEach(function (m) { setDoc_(token, 'appStock', '_ref_' + m, { keys: refs[m], at: nowIso }); });
  setDoc_(token, 'appStock', '_run', { at: nowIso, branches: brs.length, ok: made, errors: errors });
  Logger.log('فحص منتجات التطبيق: ' + made + ' فرع، ' + sent + ' تنبيه' + (errors.length ? '، أخطاء: ' + errors.join(' | ') : ''));
  return { branches: made, sent: sent, errors: errors };
}
// كتابة مستند كامل (إنشاء أو استبدال)
function setDoc_(token, col, id, data) {
  var fields = {}; Object.keys(data).forEach(function (k) { fields[k] = fsVal_(data[k]); });
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/' + col + '/' + encodeURIComponent(id), {
    method: 'patch', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ fields: fields }) });
  if (r.getResponseCode() !== 200) throw new Error('فشل الكتابة ' + col + '/' + id + ': ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
}

// ── تقارير المخزون: شيت جهاز المكتب ← invReports/current ──
// الشيت كله نصوص (yyyy-MM-dd HH:mm بتوقيت الرياض). لو عمود ناقص أو قيمة غلط: يوقف وما يكتب، والصفحة تبقى على آخر بيانات سليمة.
var INV = { SYS: { Foodics: 'foodics', RETM: 'retm' }, TYPE: { 'معمل': 'lab', 'مستودع': 'store', 'فرع': 'branch' }, FULL_MIN: 5,
  COLS: { Transfers: ['System', 'Transfer No', 'From', 'To', 'Sent At', 'Received At', 'Items', 'Items With Diff'],
    Adjustments: ['System', 'Op No', 'Place', 'Place Type', 'At', 'Reason', 'Items', 'By'],
    Counts: ['System', 'Op No', 'Place', 'Place Type', 'At', 'Items', 'Items With Diff', 'By'],
    Places: ['System', 'Place', 'Place Type', 'Last Count', 'Items'], Info: ['Key', 'Value'] } };
function installInvTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'syncInv') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncInv').timeBased().everyHours(1).create();
  syncInv();
}
function syncInv() {
  var ss = SpreadsheetApp.openById(OPS.INV_SHEET_ID), tabs = {};
  Object.keys(INV.COLS).forEach(function (n) { tabs[n] = invRows_(ss.getSheetByName(n), n); });
  var d = invBuild_(tabs);
  if (!d.sys.foodics.at) { Logger.log('inv: لم يكتب جهاز المكتب بيانات بعد'); return; }
  var data = JSON.stringify(d), props = PropertiesService.getScriptProperties();
  var sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, data, Utilities.Charset.UTF_8));
  if (props.getProperty('INV_SIG') === sig) { Logger.log('inv: لا تغيير'); return; }
  setDoc_(opsSignIn_(), 'invReports', 'current', { updated: d.sys.foodics.at, data: data });
  props.setProperty('INV_SIG', sig);
  Logger.log('inv: تمت الكتابة. معلّق ' + d.pending.length + '، تعديلات ' + d.adj.length + '، جرد ' + d.counts.length + '، أماكن ' + d.places.length);
}
function invRows_(sh, name) {
  if (!sh) throw new Error('inv: تبويب مفقود ' + name);
  var v = sh.getDataRange().getDisplayValues(), H = (v[0] || []).map(function (x) { return String(x).trim(); });
  var ix = INV.COLS[name].map(function (c) { var i = H.indexOf(c); if (i < 0) throw new Error('inv: عمود مفقود ' + name + '.' + c); return i; });
  return v.slice(1).map(function (r) { return ix.map(function (i) { return String(r[i] == null ? '' : r[i]).trim(); }); }).filter(function (r) { return r.join(''); });
}
function invBuild_(t) {
  var pick = function (m, k, w) { if (!m[k]) throw new Error('inv: قيمة غير معروفة في ' + w + ': ' + k); return m[k]; };
  var at = function (s, w, must) {
    var m = /^(\d{4}-\d\d-\d\d)(?:[ T](\d{1,2}):(\d\d))?/.exec(s);
    if (!m) { if (s || must) throw new Error('inv: تاريخ غير صحيح في ' + w + ': ' + s); return ''; }
    return m[1] + (m[2] ? ' ' + ('0' + m[2]).slice(-2) + ':' + m[3] : '');
  };
  var num = function (s, w) { if (s === '') return null; if (!/^\d+$/.test(s)) throw new Error('inv: رقم غير صحيح في ' + w + ': ' + s); return Number(s); };
  var once = function (L, w) { var o = {}; L.forEach(function (x) { var k = x.sys + '|' + x.no; if (o[k]) throw new Error('inv: رقم مكرر في ' + w + ': ' + x.no); o[k] = 1; }); return L; };
  var info = {}; t.Info.forEach(function (r) { info[r[0]] = r[1]; });
  var sys = function (n) { return { at: at(info[n + ' Updated'] || '', 'Info'), st: info[n + ' Status'] || '' }; };
  var tr = once(t.Transfers.map(function (r) {
    var x = { sys: pick(INV.SYS, r[0], 'Transfers'), no: r[1], from: r[2], to: r[3], sent: at(r[4], 'Transfers', true), recv: at(r[5], 'Transfers'), n: num(r[6], 'Transfers'), diff: num(r[7], 'Transfers') };
    if (x.recv && x.recv.slice(0, 10) < x.sent.slice(0, 10)) throw new Error('inv: استلام قبل الإرسال ' + x.no);
    return x;
  }), 'Transfers');
  var days = function (a, b) { return Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 864e5); };
  var late = function (x) { return !!x.recv && days(x.sent, x.recv) > 1; };
  // رتم ما ينحسب في حركة الشهر لين أول استلام مسجّل فيه، وإلا طلعت كل تحويلاته ناقصة استلام
  var first = tr.reduce(function (a, x) { return x.sys === 'retm' && x.recv && (!a || x.recv < a) ? x.recv : a; }, '');
  var months = {};
  tr.forEach(function (x) {
    if (x.sys === 'retm' && !first) return;
    var m = x.sent.slice(0, 7), o = months[m] = months[m] || { sent: 0, ok: 0, late: 0, diff: 0 };
    o.sent++; if (x.recv) o.ok++; if (late(x)) o.late++; if (x.recv && x.diff) o.diff++;
  });
  var op = function (w) { return function (r) { return { sys: pick(INV.SYS, r[0], w), no: r[1], place: r[2], type: pick(INV.TYPE, r[3], w), at: at(r[4], w, true) }; }; };
  var adj = once(t.Adjustments.map(function (r) { var x = op('Adjustments')(r); x.reason = r[5]; x.n = num(r[6], 'Adjustments'); x.by = r[7]; return x; }), 'Adjustments');
  var counts = once(t.Counts.map(function (r) { var x = op('Counts')(r); x.n = num(r[5], 'Counts'); x.diff = num(r[6], 'Counts'); x.by = r[7]; return x; }), 'Counts');
  // full = آخر جرد كامل (5 مواد أو أكثر): عليه تنحسب حالة الموعد الشهري
  var places = t.Places.map(function (r) {
    var p = { sys: pick(INV.SYS, r[0], 'Places'), name: r[1], type: pick(INV.TYPE, r[2], 'Places'), last: at(r[3], 'Places').slice(0, 10), n: num(r[4], 'Places') };
    p.full = p.last && p.n >= INV.FULL_MIN ? p.last : '';
    counts.forEach(function (c) { if (c.place === p.name && c.n >= INV.FULL_MIN && c.at.slice(0, 10) > p.full) p.full = c.at.slice(0, 10); });
    return p;
  });
  return { from: at(info.From || '', 'Info').slice(0, 10), sys: { foodics: sys('Foodics'), retm: sys('RETM') },
    pending: tr.filter(function (x) { return !x.recv; }), issues: tr.filter(function (x) { return x.recv && (late(x) || x.diff); }), months: months,
    retmFirst: first, adj: adj, counts: counts, places: places };
}

// ── تحليل التسويق: التقرير اليومي لرشف ──
// الأقسام المسموحة للتسويق قائمة محددة. أي قسم جديد في التقرير ما يطلع لهم إلا لو انضاف هنا.
var MKT = { SEC: ['ads', 'camp', 'codes', 'reviews', 'budget'], SALES_SEC: ['sales', 'branches'],
  AREA: /سناب|تيك|ميتا|انستق|جوجل|قوقل|إكس|اكس|مؤثر|أكواد|اكواد|كود|حمل|إعلان|اعلان|تقييم|ميزاني/,
  // سطر فيه مبيعات الفروع أو إجماليها: للمدير العام بس
  SALES: /فودكس|رتم|كاشير|صافي|فواتير|MER|كل ريال إعلان|المبيعات|مبيعات (?!الكود|الأكواد|الاكواد|المؤثر)/, KEEP: 60 };

function installMktTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'syncMkt') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncMkt').timeBased().everyHours(1).create();
  syncMkt();
}

function syncMkt() {
  var newest = {}, since = Utilities.formatDate(new Date(Date.now() - 10 * 864e5), 'UTC', "yyyy-MM-dd'T'HH:mm:ss");
  var it = DriveApp.getFolderById(OPS.MKT_FOLDER_ID).searchFiles("modifiedDate > '" + since + "'");
  while (it.hasNext()) {
    var f = it.next(), m = /^rshaf-(\d{4}-\d{2}-\d{2})\.json$/.exec(f.getName());
    if (m && (!newest[m[1]] || f.getLastUpdated() > newest[m[1]].getLastUpdated())) newest[m[1]] = f;
  }
  var dates = Object.keys(newest).sort().reverse();
  if (!dates.length) { Logger.log('mkt: لا توجد ملفات جديدة في المجلد'); return; }
  var props = PropertiesService.getScriptProperties(), seen = JSON.parse(props.getProperty('MKT_SEEN') || '{}');
  // آخر يومين ينراجعون كل ساعة عشان ردود قوقل ماب، والأقدم مرة وحدة
  var todo = dates.filter(function (d, i) { return i < 2 || !seen[d]; });
  var reviews = null, revErr = '';
  try { reviews = mktReviews_(todo); } catch (e) { revErr = e.message; }
  var token = '', log = [], done = [];
  todo.forEach(function (d) {
    var rep;
    try { rep = JSON.parse(newest[d].getBlob().getDataAsString('UTF-8')); } catch (e) { log.push(d + ': تعذّرت قراءة الملف ' + e.message); return; }
    if (rep.brand !== 'rshaf' || rep.date !== d || !rep.v2) { log.push(d + ': الملف ليس تقرير رشف لهذا اليوم، تم تجاوزه'); return; }
    var x = mktSplit_(rep.v2);
    x.mkt.reviews = reviews ? reviews[d] || [] : null;
    var a = JSON.stringify(x.mkt), b = JSON.stringify(x.sales);
    var sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, a + b, Utilities.Charset.UTF_8));
    done.push(d);
    if (seen[d] === sig) { log.push(d + ': لا تغيير'); return; }
    token = token || opsSignIn_();
    setDoc_(token, 'mktDaily', d, { date: d, updated: String(rep.updated || ''), data: a });
    setDoc_(token, 'mktSales', d, { date: d, updated: String(rep.updated || ''), data: b });
    seen[d] = sig;
    log.push(d + ': تمت الكتابة (' + (reviews ? x.mkt.reviews.length + ' تعليق' : 'التعليقات غير متوفرة: ' + revErr) + ')');
  });
  if (token) {
    var old = getDoc_(token, 'mktDaily', '_index'), all = {};
    ((old && old.dates) || []).concat(done).forEach(function (d) { all[d] = 1; });
    setDoc_(token, 'mktDaily', '_index', { dates: Object.keys(all).sort().reverse().slice(0, MKT.KEEP), at: new Date().toISOString() });
    var keep = {}; Object.keys(seen).sort().reverse().slice(0, MKT.KEEP).forEach(function (d) { keep[d] = seen[d]; });
    props.setProperty('MKT_SEEN', JSON.stringify(keep));
  }
  Logger.log('mkt\n' + log.join('\n'));
}

// يقسم التقرير: mkt للتسويق، وsales للمدير العام (المبيعات والفروع وأي سطر يذكرها)
function mktSplit_(v) {
  var clean = function (t) { return !MKT.SALES.test(String(t)); }, k = v.kpi || {};
  var pick = function (ks) { return (v.sec || []).filter(function (s) { return ks.indexOf(s.k) >= 0; }); };
  return {
    mkt: {
      kpi: { spend: k.spend || null, budget: k.budget || null, reviews: k.reviews ? { n: k.reviews.n, avg: k.reviews.avg } : null },
      alerts: (v.alerts || []).filter(clean),
      recs: (v.recs || []).filter(function (r) { return MKT.AREA.test(r.area || '') && clean(r.text); }),
      sec: pick(MKT.SEC).map(function (s) {
        return { k: s.k, t: s.t, sub: s.sub || '', stats: (s.stats || []).filter(function (x) { return clean(x[0]) || s.k === 'codes'; }),
          parts: (s.parts || []).map(function (p) { return { h: p.h || '', total: p.total || '', tb: p.tb || [], li: (p.li || []).filter(clean) }; }) };
      })
    },
    sales: { kpi: { sales: k.sales || null, orders: k.orders || null, mer: k.mer || null }, top: v.top || [], sec: pick(MKT.SALES_SEC),
      recs: (v.recs || []).filter(function (r) { return !(MKT.AREA.test(r.area || '') && clean(r.text)); }) }
  };
}

// تعليقات قوقل ماب للأيام المطلوبة: الفرع والنجوم والتعليق والرد. بدون اسم العميل.
function mktReviews_(dates) {
  var v = SpreadsheetApp.openById(OPS.REVIEWS_ID).getSheetByName(OPS.REVIEWS_TAB).getDataRange().getValues(), h = v[0], out = {};
  var c = {}; ['الفرع', 'التاريخ', 'النجوم', 'التعليق', 'الرد'].forEach(function (n) { c[n] = h.indexOf(n); if (c[n] < 0) throw new Error('لم يُعثر على عمود ' + n); });
  var orig = function (t) { return String(t || '').split('(Translated by Google)')[0].replace(/^\s*\(Original\)\s*/, '').trim(); };
  dates.forEach(function (d) { out[d] = []; });
  for (var i = 1; i < v.length; i++) {
    var d = v[i][c['التاريخ']], at = d instanceof Date ? Utilities.formatDate(d, OPS.TZ, 'yyyy-MM-dd HH:mm') : String(d), day = at.slice(0, 10);
    var stars = num_(v[i][c['النجوم']]);
    if (!out[day] || !stars) continue;
    out[day].push({ branch: String(v[i][c['الفرع']]).trim(), at: at, stars: stars, text: orig(v[i][c['التعليق']]), reply: orig(v[i][c['الرد']]) });
  }
  dates.forEach(function (d) { out[d].sort(function (a, b) { return a.stars - b.stars || (a.at < b.at ? 1 : -1); }); });
  return out;
}

// ══ إشعارات الجوال والنظام مقفل (Web Push) ══
// مجانية: الإشعار يروح من السكربت مباشرة لخدمة قوقل (أندرويد) أو أبل (آيفون)، بدون أي منصة وسيطة.
// متى تنرسل: الموقع ينادي doPost بعد أي حركة (رسالة، مهمة، طلب، شكوى)، والسكربت يقرا السجل بتوكن اللي سوّى الحركة نفسه،
// فما يقدر أحد ينبّه عن شي ما يشوفه، والمستلمين والنص يطلعون من السجل مو من الطلب. ونص الرسائل الخاصة ما ينرسل أبداً.
// والمتأخر واللي قرب موعده: من escalateOverdue كل ساعة (من 8 الصبح لين 11 الليل).
// الإعداد (مرة وحدة): 1) Deploy ← Web app (Execute as: Me، Anyone). 2) افتح رابط ‎/exec وآخره ?action=pushurl مرة، يحفظ رابطه بنفسه (PUSH_URL). 3) شغّل setupPush.
// التجربة: يظهر زر التفعيل للمدير العام واللي عنده قسم «تجربة تنبيهات الجوال». لفتحها للكل شغّل pushOpenAll، وللرجوع pushTrialOnly.
// المفتاح الخاص يتولد هنا ويبقى في Script Properties (PUSH_PRIV)، ما ينطبع ولا يتشارك.
var PUSH = { COLS: ['chats', 'teamTasks', 'requests', 'complaints', 'tasks'], FRESH_MS: 5 * 60000, SITE: 'https://rshafmkt.github.io/rshaf-ops/',
  URL: /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/,
  HOSTS: /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\// };
function pushSaveUrl_() {
  var url = String(ScriptApp.getService().getUrl() || ''), p = PropertiesService.getScriptProperties();
  if (!PUSH.URL.test(url)) { console.warn('push url: ' + url); return false; }
  if (p.getProperty('PUSH_URL') !== url) p.setProperty('PUSH_URL', url);
  return true;
}
function setupPush() { pushConfig_(false); }
function pushTrialOnly() { pushConfig_(false); }
function pushOpenAll() { pushConfig_(true); }
function pushConfig_(all) {
  if (typeof BigInt !== 'function') throw new Error('محرك السكربت لا يدعم BigInt. يجب تفعيل V8 من Project Settings');
  var p = PropertiesService.getScriptProperties(), url = String(p.getProperty('PUSH_URL') || '').trim();
  if (!PUSH.URL.test(url)) throw new Error('يُفتح رابط الـ Web app في المتصفح وآخره ‎?action=pushurl‎ (يجب أن يرد ok:true)، ثم يُشغّل setupPush');
  // نتأكد إن الرابط يرد من نسخة فيها الإشعارات قبل ما يوصل للموقع
  var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain', payload: '{"action":"hello"}', muteHttpExceptions: true });
  if (r.getContentText().indexOf('bad action') < 0) throw new Error('رابط الـ Web app لا يستجيب (' + r.getResponseCode() + '). يجب نشر نسخة جديدة: Deploy ← Manage deployments ← New version');
  if (!p.getProperty('PUSH_PRIV')) p.setProperty('PUSH_PRIV', b64u_(big2bytes_(randScalar_())));
  var pub = b64u_(pubBytes_(ecMul_(bytes2big_(unb64u_(p.getProperty('PUSH_PRIV'))), EC.G)));
  writeImport_(opsSignIn_(), 'push', { kind: 'push', key: pub, api: url, all: all });
  Logger.log('إشعارات الجوال جاهزة: ' + (all ? 'مفتوحة للكل' : 'للتجربة فقط'));
}

// الموقع ينادي هنا: {action:'ping', col, id, idToken} أو {action:'test', idToken}
function doPost(e) {
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.action === 'test') return out({ ok: true, sent: pushTest_(d) });
    if (d.action === 'ping') return out({ ok: true, sent: pushPing_(d) });
    return out({ ok: false, error: 'bad action' });
  } catch (err) { console.warn('push: ' + err.message); return out({ ok: false, error: 'failed' }); }
}
// مين المستخدم: قراءة roles/{uid} بتوكنه هو. توكن مزوّر أو منتهي ترفضه Firestore
function pushCaller_(idToken) {
  var c = {}; try { c = JSON.parse(Utilities.newBlob(unb64u_(String(idToken).split('.')[1])).getDataAsString()); } catch (e) {}
  if (c.aud !== OPS.PROJECT || !c.user_id || !(c.exp * 1000 > Date.now())) throw new Error('توكن غير صالح');
  var r = getDoc_(idToken, 'roles', c.user_id);
  var me = r && r.role === 'super' ? 'admin' : r && r.role === 'supervisor' ? r.empId : '';
  if (!me) throw new Error('حساب بدون صلاحية');
  return me;
}
function pushOnce_(key, sec) { var c = CacheService.getScriptCache(); if (c.get(key)) return false; c.put(key, '1', sec); return true; }
function pushToken_() { var c = CacheService.getScriptCache(), t = c.get('push_tok'); if (!t) { t = opsSignIn_(); c.put('push_tok', t, 3000); } return t; }
function pushTest_(d) {
  var me = pushCaller_(d.idToken);
  if (!pushOnce_('pt:' + me, 20)) return 0;
  Utilities.sleep(8000); // وقت يقفل فيه النظام
  return pushTo_(pushToken_(), [me], { title: 'تجربة تنبيهات نظام رشف', text: 'وصل التنبيه والنظام مغلق. الإعداد سليم.' });
}
function pushPing_(d) {
  var col = String(d.col || ''), id = String(d.id || '');
  if (PUSH.COLS.indexOf(col) < 0 || !/^[\w-]{1,120}$/.test(id)) throw new Error('سجل غير معروف');
  var me = pushCaller_(d.idToken), doc = getDoc_(d.idToken, col, id);
  if (!doc) return 0;
  var plan = pushPlan_(col, doc, me, Date.now()), n = 0;
  if (!plan.length || !pushOnce_('pp:' + Utilities.base64EncodeWebSafe(sha_(str2bytes_(col + '|' + id + '|' + plan[0].stamp))), 900)) return 0;
  var token = pushToken_();
  plan.forEach(function (p) { n += pushTo_(token, pushPeople_(token, p.to).filter(function (x) { return x !== me; }), { title: p.title, text: p.text, col: col, id: id }); });
  return n;
}
// مين ينبَّه وبوش، من حالة السجل وآخر حركة فيه. لازم تكون الحركة من نفس الشخص وتوّها صارت
function pushPlan_(col, d, me, now) {
  var norm = function (x) { return x === 'super' ? 'admin' : x || ''; }, cut = function (s) { return String(s || '').slice(0, 110); };
  if (col === 'chats') {
    if (norm(d.lastBy) !== me || !(now - Date.parse(d.lastAt || '') < PUSH.FRESH_MS)) return [];
    return [{ to: d.members || [], stamp: d.lastAt, title: 'رسالة جديدة من ' + cut(d.lastByName), text: d.type === 'group' ? cut(d.name) : 'للقراءة الرجاء فتح النظام' }];
  }
  var L = d.log || [], l = L[L.length - 1] || { at: d.createdAt, by: d.createdBy, act: 'create' };
  if (norm(l.by) !== me || !(now - Date.parse(l.at || '') < PUSH.FRESH_MS)) return [];
  var orAdmin = function (who) { return who && who !== 'admin' && who.indexOf(':') < 0 ? 'oradmin:' + who : who; }; // قراره مطلوب: لو دخوله موقوف يوصل الرئيس التنفيذي
  var out = [], add = function (to, title, text) { if (to && (!Array.isArray(to) || to.length)) out.push({ to: [].concat(to), stamp: l.at, title: title, text: cut(text) }); };
  if (col === 'teamTasks') {
    if (d.status === 'review' && l.act === 'submit') add((/^(super|admin)$/.test(d.createdBy || '') ? ['admin'] : []).concat('headoradmin:' + (d.dept || '') + ':' + (d.assigneeId || '')), 'مهمة بانتظار اعتمادك', d.title + ' · ' + (d.assigneeName || ''));
    else if (l.act === 'create' || (l.act === 'edit' && d.seen === false && l.note)) add(d.assigneeId, 'أُسندت لك مهمة جديدة', d.title);
    else if (l.act === 'fix') add(d.assigneeId, 'أُعيدت إليك مهمة للتعديل', d.title);
    else if (l.act === 'approve') add(d.assigneeId, 'تم اعتماد مهمتك', d.title);
    else if (l.act === 'note' || l.act === 'reopen') add(d.assigneeId, 'تحديث على مهمتك', d.title);
  } else if (col === 'requests') {
    var nm = '#' + (d.no || '') + ' ' + (d.title || '');
    if (/💬/.test(l.act || '')) { add(d.cmtUnread || [], 'تعليق جديد على طلب', nm); return out; }
    var who = d.status === 'pending' ? ((d.chain || [])[d.step || 0] || {}).who : d.status === 'in_progress' ? (d.executor || {}).who : d.status === 'done' ? (d.confirmBy || d.requesterId) : d.status === 'needs_info' ? d.requesterId : '';
    var W = { pending: 'طلب بانتظار موافقتك', in_progress: 'طلب بانتظار تنفيذك', done: 'طلب بانتظار تأكيد الإغلاق', needs_info: 'طلب يحتاج إلى توضيح منك' };
    if (who && who !== me) add(d.status === 'pending' || d.status === 'in_progress' ? orAdmin(who) : who, W[d.status], nm);
    if (d.requesterId && d.requesterId !== who) add(d.requesterId, { in_progress: 'طلبك انتقل للتنفيذ', done: 'تم تنفيذ طلبك', closed: 'تم إغلاق طلبك', rejected: 'تم رفض طلبك', pending: 'تم تحديث طلبك', cancelled: 'تم إلغاء طلبك' }[d.status] || 'تحديث على طلبك', nm);
  } else if (col === 'complaints') {
    var tx = '#' + (d.no || '') + ' · ' + (d.branchName || '');
    if (d.status === 'new') add(orAdmin(d.assigneeId), d.urg === 'urgent' ? 'شكوى عاجلة مسندة لك' : 'شكوى مسندة لك', tx);
    else add(d.byId, d.status === 'resolved' ? 'تم حل الشكوى' : 'الشكوى قيد المعالجة', tx);
  } else if (col === 'tasks') {
    if (d.status === 'pending_approval') add(orAdmin(d.reviewerId || 'admin'), 'مهمة بانتظار اعتمادك', d.title);
    else if (d.status === 'returned') add(d.empId, 'أُعيدت إليك مهمة للتعديل', d.title);
    else if (d.status === 'pending') add(d.empId, 'مهمة جديدة', d.title);
    else if (d.status === 'done') add(d.empId, 'تم اعتماد مهمتك', d.title);
  }
  return out;
}
// «dept:قسم» = كل القسم، «head:قسم» = مديره. والمدير المفوّض ينبَّه بديله معه
function pushPeople_(token, to) {
  var ids = {}, emps = null, all = function () { return emps || (emps = plainDocs_(listCollection_(token, 'employees'))); };
  to.forEach(function (x) {
    x = String(x || ''); if (!x) return;
    if (x === 'super') x = 'admin';
    if (x.indexOf('headoradmin:') === 0) { // مدير القسم غير المسؤول نفسه، ولو ما فيه: الرئيس التنفيذي
      var a = x.split(':'), hs = all().filter(function (e) { return e.deptHead === true && live_(e) && e.id !== a[2] && (e.userType || e.supType) === a[1]; });
      if (hs.length) hs.forEach(function (e) { ids[e.id] = 1; }); else ids.admin = 1;
    } else if (x.indexOf('oradmin:') === 0) { var o = x.slice(8); ids[live_(all().filter(function (e) { return e.id === o; })[0]) ? o : 'admin'] = 1; }
    else if (/^(dept|head):/.test(x)) { var dp = x.slice(5), any = 0; all().forEach(function (e) { if (live_(e) && (e.userType || e.supType) === dp && (x[0] === 'd' || e.deptHead === true)) { ids[e.id] = 1; any = 1; } }); if (!any) ids.admin = 1; }
    else ids[x] = 1;
  });
  Object.keys(ids).forEach(function (id) { var g = getDoc_(token, 'delegations', id); if (g) { g.id = id; var t = delegateOf_([g], id, Date.now()); if (t) ids[t] = 1; } });
  return Object.keys(ids);
}
function pushTo_(token, people, msg) {
  var n = 0;
  people.forEach(function (who) {
    var subs = plainDocs_(queryEq_(token, 'pushSubs', 'who', who)); if (!subs.length) return;
    var card = who === 'admin' ? {} : getDoc_(token, 'employees', who), gone = !card || card.deleted === true;
    subs.forEach(function (s) {
      try {
        var c = gone ? 410 : pushSend_(s, msg);
        if (c === 404 || c === 410) UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + OPS.PROJECT + '/databases/(default)/documents/pushSubs/' + encodeURIComponent(s.id), { method: 'delete', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token } });
        else if (c >= 200 && c < 300) n++;
        else console.warn('push ' + String(s.endpoint).split('/')[2] + ' أعاد ' + c);
      } catch (e) { console.warn('push: ' + e.message); }
    });
  });
  return n;
}
function pushQuiet_() { var h = Number(Utilities.formatDate(new Date(), OPS.TZ, 'H')); return h < 8 || h >= 23; }
// تنبيهات السكربت نفسها (التصعيد، التعاميم، نفاد المنتجات): ما توقف الشغل لو تعطل الإرسال
function pushNotify_(token, id, data) {
  if (pushQuiet_() || !PropertiesService.getScriptProperties().getProperty('PUSH_PRIV')) return;
  try { pushTo_(token, [data.toId], { title: String(data.title || '').slice(0, 110), text: String(data.text || '').slice(0, 110), col: (data.ref || {}).col, id: (data.ref || {}).id }); } catch (e) { console.warn('push: ' + e.message); }
}
// قرب الموعد (أقل من 24 ساعة) أو توّه فات (أقل من 12 ساعة): مرة وحدة لكل حالة
function pushDue_(token, list) {
  var p = PropertiesService.getScriptProperties(), now = Date.now(); if (pushQuiet_() || !p.getProperty('PUSH_PRIV')) return;
  var done = JSON.parse(p.getProperty('PUSH_DUE') || '{}'), n = 0;
  Object.keys(done).forEach(function (k) { if (now - done[k] > 48 * 36e5) delete done[k]; });
  list.forEach(function (t) {
    var left = t.due - now, st = left > 0 && left < 24 * 36e5 ? 's' : left <= 0 && left > -12 * 36e5 ? 'l' : ''; if (!st || !t.to) return;
    var k = t.id + st + Math.round(t.due / 6e4).toString(36); if (done[k] || Object.keys(done).length > 150) return;
    done[k] = now;
    try { n += pushTo_(token, [t.to], { title: st === 's' ? 'متبقٍ أقل من 24 ساعة على التسليم' : 'مهمة متأخرة عليك', text: String(t.title || '').slice(0, 110), col: t.col, id: t.id }); } catch (e) { console.warn('push: ' + e.message); }
  });
  p.setProperty('PUSH_DUE', JSON.stringify(done));
  return n;
}

// ── الإرسال: تشفير RFC 8291 وتوقيع VAPID RFC 8292 (Apps Script ما فيه منحنيات إهليلجية جاهزة) ──
function pushSend_(sub, msg) {
  if (!PUSH.HOSTS.test(sub.endpoint || '')) return 410;
  var priv = unb64u_(PropertiesService.getScriptProperties().getProperty('PUSH_PRIV')), d = bytes2big_(priv);
  var body = webPushEncrypt_(str2bytes_(JSON.stringify(msg)), unb64u_(sub.p256dh), unb64u_(sub.auth), randScalar_(), randBytes_().slice(0, 16));
  return UrlFetchApp.fetch(sub.endpoint, { method: 'post', contentType: 'application/octet-stream', muteHttpExceptions: true, payload: signed_(body),
    headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', Authorization: vapid_(sub.endpoint.split('/').slice(0, 3).join('/'), d) } }).getResponseCode();
}
function vapid_(aud, d) {
  var c = CacheService.getScriptCache(), k = 'vapid:' + aud, v = c.get(k); if (v) return v;
  var pub = b64u_(pubBytes_(ecMul_(d, EC.G)));
  var t = b64u_(str2bytes_('{"typ":"JWT","alg":"ES256"}')) + '.' + b64u_(str2bytes_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: PUSH.SITE })));
  v = 'vapid t=' + t + '.' + b64u_(ecSign_(sha_(str2bytes_(t)), d)) + ', k=' + pub;
  c.put(k, v, 6 * 3600); return v;
}
function webPushEncrypt_(plain, uaPub, auth, asPriv, salt) {
  var ua = { x: bytes2big_(uaPub.slice(1, 33)), y: bytes2big_(uaPub.slice(33, 65)) };
  if (uaPub.length !== 65 || uaPub[0] !== 4 || emod_(ua.y * ua.y - (ua.x * ua.x * ua.x - B3_ * ua.x + EC.B), EC.P) !== B0_) throw new Error('مفتاح جوال غير صالح');
  var asPub = pubBytes_(ecMul_(asPriv, EC.G)), shared = big2bytes_(ecMul_(asPriv, ua).x);
  var ikm = hmac_(hmac_(auth, shared), str2bytes_('WebPush: info\0').concat(uaPub, asPub, [1]));
  var prk = hmac_(salt, ikm);
  var cek = hmac_(prk, str2bytes_('Content-Encoding: aes128gcm\0').concat([1])).slice(0, 16), nonce = hmac_(prk, str2bytes_('Content-Encoding: nonce\0').concat([1])).slice(0, 12);
  return salt.concat([0, 0, 16, 0, 65], asPub, aesGcm_(cek, nonce, plain.concat([2])));
}
// محرّر Apps Script ما يقبل صيغة الأرقام الكبيرة المباشرة (3 وبعدها n)، فكلها ثوابت من BigInt. ولو BigInt مو متوفر، باقي مهام السكربت ما تتأثر
var big_ = typeof BigInt === 'function' ? BigInt : function () { return 0; };
var B0_ = big_(0), B1_ = big_(1), B120_ = big_(120), B127_ = big_(127), B2_ = big_(2), B3_ = big_(3), B4_ = big_(4), B8_ = big_(8), Be1_ = big_('0xe1');
var EC = (function () {
  var h = function (s) { return big_('0x' + s); };
  return { P: h('ffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), N: h('ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
    B: h('5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'),
    G: { x: h('6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), y: h('4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5') } };
})();
function emod_(a, m) { a %= m; return a < B0_ ? a + m : a; }
function einv_(a, m) { var r = m, nr = emod_(a, m), t = B0_, nt = B1_; while (nr) { var q = r / nr, x = t - q * nt; t = nt; nt = x; x = r - q * nr; r = nr; nr = x; } return emod_(t, m); }
function ecDbl_(p) { // إحداثيات جاكوبي، a = -3
  if (!p || !p.y) return null; var P = EC.P, z2 = p.z * p.z % P, y2 = p.y * p.y % P, s = B4_ * p.x * y2 % P, m = emod_(B3_ * (p.x - z2) * (p.x + z2), P), x = emod_(m * m - B2_ * s, P);
  return { x: x, y: emod_(m * (s - x) - B8_ * y2 * y2, P), z: B2_ * p.y * p.z % P };
}
function ecAdd_(p, q) {
  if (!p) return q; if (!q) return p; var P = EC.P, a = p.z * p.z % P, b = q.z * q.z % P, u1 = p.x * b % P, u2 = q.x * a % P, s1 = p.y * b * q.z % P, s2 = q.y * a * p.z % P;
  if (u1 === u2) return s1 === s2 ? ecDbl_(p) : null;
  var h = emod_(u2 - u1, P), r = emod_(s2 - s1, P), h2 = h * h % P, h3 = h2 * h % P, v = u1 * h2 % P, x = emod_(r * r - h3 - B2_ * v, P);
  return { x: x, y: emod_(r * (v - x) - s1 * h3, P), z: h * p.z * q.z % P };
}
function ecMul_(k, pt) {
  var r = null, b = k.toString(2), q = { x: pt.x, y: pt.y, z: B1_ };
  for (var i = 0; i < b.length; i++) { r = ecDbl_(r); if (b[i] === '1') r = ecAdd_(r, q); }
  var zi = einv_(r.z, EC.P), z2 = zi * zi % EC.P; return { x: r.x * z2 % EC.P, y: r.y * z2 * zi % EC.P };
}
function ecSign_(hash, d) {
  for (;;) {
    var k = emod_(bytes2big_(hmac_(big2bytes_(d), hash.concat(randBytes_()))), EC.N); if (!k) continue;
    var r = ecMul_(k, EC.G).x % EC.N, s = einv_(k, EC.N) * (bytes2big_(hash) + r * d) % EC.N;
    if (r && s) return big2bytes_(r).concat(big2bytes_(s));
  }
}
function pubBytes_(p) { return [4].concat(big2bytes_(p.x), big2bytes_(p.y)); }
var AES_SBOX_ = (function () {
  var s = [], p = 1, q = 1, rot = function (x, n) { return ((x << n) | (x >> (8 - n))) & 255; };
  do { p = (p ^ (p << 1) ^ (p & 128 ? 0x11b : 0)) & 255; q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; s[p] = q ^ rot(q, 1) ^ rot(q, 2) ^ rot(q, 3) ^ rot(q, 4) ^ 99; } while (p !== 1);
  s[0] = 99; return s;
})();
function aesKey_(k) {
  var w = k.slice(), rc = 1;
  for (var i = 16; i < 176; i += 4) {
    var t = w.slice(i - 4, i);
    if (i % 16 === 0) { t = [AES_SBOX_[t[1]] ^ rc, AES_SBOX_[t[2]], AES_SBOX_[t[3]], AES_SBOX_[t[0]]]; rc = (rc << 1) ^ (rc & 128 ? 0x11b : 0); }
    for (var j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]);
  }
  return w;
}
function aesBlock_(w, b) {
  var s = b.map(function (x, i) { return x ^ w[i]; }), x2 = function (x) { return ((x << 1) ^ (x & 128 ? 0x11b : 0)) & 255; };
  for (var r = 1; r <= 10; r++) {
    var t = s.map(function (_, i) { return AES_SBOX_[s[(i + 4 * (i % 4)) % 16]]; });
    if (r < 10) for (var c = 0; c < 16; c += 4) { var a = t.slice(c, c + 4), all = a[0] ^ a[1] ^ a[2] ^ a[3]; for (var j = 0; j < 4; j++) t[c + j] = a[j] ^ all ^ x2(a[j] ^ a[(j + 1) % 4]); }
    s = t.map(function (x, i) { return x ^ w[r * 16 + i]; });
  }
  return s;
}
function aesGcm_(key, iv, pt) {
  var w = aesKey_(key), H = bytes2big_(aesBlock_(w, iv.map(function () { return 0; }).concat([0, 0, 0, 0]))), R = Be1_ << B120_, ct = [];
  var ctr = function (n) { return aesBlock_(w, iv.concat([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])); };
  var mul = function (x) { var z = B0_, v = H; for (var i = B127_; i >= B0_; i--) { if ((x >> i) & B1_) z ^= v; v = v & B1_ ? (v >> B1_) ^ R : v >> B1_; } return z; };
  for (var i = 0; i < pt.length; i += 16) { var ks = ctr(2 + i / 16); pt.slice(i, i + 16).forEach(function (b, j) { ct.push(b ^ ks[j]); }); }
  var y = B0_;
  for (i = 0; i < ct.length; i += 16) { var bl = ct.slice(i, i + 16); while (bl.length < 16) bl.push(0); y = mul(y ^ bytes2big_(bl)); }
  y = mul(y ^ big_(ct.length * 8)); // ما فيه بيانات إضافية: طولها صفر
  var tag = big2bytes_(y).slice(16), e0 = ctr(1);
  return ct.concat(tag.map(function (b, j) { return b ^ e0[j]; }));
}
function unsigned_(a) { return Array.prototype.map.call(a, function (x) { return x & 255; }); }
function signed_(a) { return a.map(function (x) { return x > 127 ? x - 256 : x; }); }
function str2bytes_(s) { return unsigned_(Utilities.newBlob(s).getBytes()); }
function sha_(a) { return unsigned_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, signed_(a))); }
function hmac_(key, val) { return unsigned_(Utilities.computeHmacSha256Signature(signed_(val), signed_(key))); }
function b64u_(a) { return Utilities.base64EncodeWebSafe(signed_(a)).replace(/=+$/, ''); }
function unb64u_(s) { s = String(s).replace(/=+$/, ''); while (s.length % 4) s += '='; return unsigned_(Utilities.base64DecodeWebSafe(s)); }
function bytes2big_(a) { return big_('0x' + a.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('')); }
function big2bytes_(n) { var h = ('0'.repeat(64) + n.toString(16)).slice(-64), o = []; for (var i = 0; i < 64; i += 2) o.push(parseInt(h.substr(i, 2), 16)); return o; }
// getUuid عشوائي آمن (122 بت): أربعة منها في بصمة وحدة
function randBytes_() { return sha_(str2bytes_([1, 2, 3, 4].map(function () { return Utilities.getUuid(); }).join())); }
function randScalar_() { for (;;) { var k = bytes2big_(randBytes_()); if (k > B0_ && k < EC.N) return k; } }
