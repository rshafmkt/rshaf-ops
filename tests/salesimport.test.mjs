// رفع مبيعات الشهر من ملف: كل فرع ياخذ مبلغه، واللي ما انحفظ يطلع باسمه (js/sales.js).  node tests/salesimport.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(f, 'utf8');
const app = names => {
  const el = {}, get = id => (el[id] = el[id] || { id, value: '', innerHTML: '', disabled: true, textContent: '' }), alerts = [], db = [];
  const c = vm.createContext({ console: { log() {}, error() {} }, alert: m => alerts.push(m), ic: () => '', document: { getElementById: get, querySelectorAll: () => [] }, esc: x => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    RS_LOC: 'ar-SA-u-ca-gregory-nu-latn', _monthName: m => 'شهر' + m, showM() { el.ov = 1; }, closeM() {}, _salesActual: [], _salesTargets: [], _isOvCopy: b => !!b.ov, loadSalesData: async () => { c.__fresh = (c.__fresh || 0) + 1; if (c.__other) { c._salesActual = c.__other; } if (c.__net) throw new Error('net'); }, ACH: 0, fbUp: async (_, id, r) => db.push(r), fbAdd: async (_, r) => { if (/تعطل/.test(r.branchName)) throw new Error('x'); db.push(r); return { name: 'a/' + db.length }; },
    supEmps: () => [{ id: 'S1', branches: names.map((n, i) => typeof n === 'string' ? { name: n, branchId: 'B' + i } : n) }], curUser: null, curRole: 'admin' });
  c.window = c; vm.runInContext(src('js/ui.js').slice(src('js/ui.js').indexOf('var AR_N')), c); vm.runInContext(src('js/sales.js').replace(/\r/g, ''), c); vm.runInContext(src('js/licenses.js').split('function editParsedRow')[1].replace(/^/, 'function editParsedRow').split('function exportBonusExcel')[0], c);
  c.renderSalesResults = () => {};
  const read = (rows, head = ['الفرع', 'صافي المبيعات', 'متوسط الطلب']) => { c.parseExcelRows([['تقرير'], [], head, ...rows]); return Object.fromEntries((c._parsedActual || []).map(p => [p.branchName, p.actualSales])); };
  const save = async () => { get('ua-month').value = '12'; get('ua-year').value = '2026'; alerts.length = 0; db.length = 0; await c.saveActualData(); return { msg: alerts.join('\n'), db: [...db] }; };
  return { c, el, get, read, save };
};
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);
// 1) اسم جزء من اسم، بأي ترتيب في الملف أو في النظام: كلها تنحفظ، كل وحدة بمبلغها
{ const N = Array.from({ length: 13 }, (_, i) => 'فرع ' + (i + 1)); for (const sys of [N, [...N].reverse()]) for (const ord of [N, [...N].reverse()]) { const a = app(sys), r = a.read(ord.map(n => [n, N.indexOf(n) * 1000 + 1000.5, 20])); assert.equal(Object.keys(r).length, 13, '13 من 13'); N.forEach((n, i) => assert.equal(r[n], (i + 1) * 1000 + .5, n)); same(a.c._parsedMiss.miss, []); same(a.c._parsedMiss.none, []); } }
// أسماء من نفس شكل ملف فودكس
{ const S = ['عنيزة', 'عنيزة - محطة الدريس', 'بريدة قرطبة', 'بريدة- طريق علي بن أبي طالب', 'بريدة الملك خالد', 'الرس سلتي', 'الرس روسيل', 'فرع الرس (مستشفى الراقية)', 'الرس طريق الملك فهد'], T = ['عنيزة', 'محطة الدريس عنيزة', 'قرطبة بريدة', 'بريدة طريق علي بن ابي طالب', 'بريده الملك خالد', 'الرس سلتي', 'الرس روسيل', 'الرس مستشفى الراقية', 'الرس طريق الملك فهد'];
  for (const f of [S, [...S].reverse()]) { const a = app(T), r = a.read(f.map(n => [n, (S.indexOf(n) + 1) * 100])); T.forEach((n, i) => assert.equal(r[n], (i + 1) * 100, n)); }
  const b = app(['عنيزة', 'البدائع']), r = b.read([['عنيزة - محطة الدريس', 70], ['عنيزة', 50], ['الإجمالي', 120]]); same(r, { 'عنيزة': 50 }, 'صف فرع ثاني ما يروح لفرع غيره'); const s = await b.save(); assert(/لم يُحفظ من الملف: عنيزة - محطة الدريس \(لا يوجد فرع بهذا الاسم\)/.test(s.msg), s.msg); assert(/فروع بدون نتيجة: البدائع/.test(s.msg)); assert(/تم حفظ فرع واحد/.test(s.msg)); assert(!/الإجمالي/.test(s.msg)); assert.equal(s.db.length, 1); assert(/لن يُحفظ من الملف: عنيزة - محطة الدريس/.test(b.el['ua-preview'].innerHTML), 'والمعاينة تقولها قبل الحفظ'); }
// 2) ما نخمّن: رقم مختلف، اسم ينطبق على فرعين، صفين لفرع واحد
same(app(['بريدة 1']).read([['بريدة 2', 5]]), {}); same(app(['بريدة 12']).read([['بريدة ١٢', 5]]), { 'بريدة 12': 5 }); same(app(['الرس سلتي', 'الرس روسيل']).read([['الرس', 5]]), {}); same(app(['الرس']).read([['الرس سلتي', 5], ['الرس روسيل', 6]]), {});
{ const a = app(['الرس الراقية', 'ثاني']); same(a.read([['الرس مستشفى الراقية', 9], ['ثاني', 1]]), { 'الرس الراقية': 9, 'ثاني': 1 }); assert(/الاسم في الملف: الرس مستشفى الراقية/.test(a.el['ua-preview'].innerHTML), 'التطابق التقريبي ينعرض'); }
// 3) مكرر، صفر، مبلغ ما انقرا، ملغّم، ومعمل
{ const a = app(['أ أول', 'ب ثاني', 'ج ثالث', { name: 'المعمل', branchId: 'L', isLabBranch: true }, { name: 'أ أول', branchId: 'B0', ov: true }]); same(a.read([['أ أول', '1,200.50'], ['أ أول', 3], ['ب ثاني', 0], ['ج ثالث', 'غير متاح'], ['<img src=x onerror=1>', 4], ['مغلق', 0], ['المجموع', 9]]), { 'أ أول': 1200.5 }); const m = (await a.save()).msg;
  for (const x of ['أ أول (مكرر في الملف', 'ب ثاني (المبيعات صفر)', 'ج ثالث (المبلغ غير مقروء)', '<img src=x onerror=1> (لا يوجد']) assert(m.includes(x), x + ' :: ' + m); assert(!/مغلق|المجموع|المعمل|بدون نتيجة/.test(m), m); a.read([['أ أول', 1], ['<img src=x onerror=1>', 4]]); assert(!/<img/.test(a.el['ua-preview'].innerHTML), 'اسم الملف ما يصير وسم'); }
// 4) حفظ تعذّر: يطلع باسم الفرع
{ const a = app(['سليم', 'تعطل']); a.read([['سليم', 1], ['تعطل', 2]]); const s = await a.save(); assert(/تعذّر حفظ: تعطل/.test(s.msg) && /تم حفظ فرع واحد/.test(s.msg), s.msg); }
// 5) تعديل قراءة ما يضيّع الرفع ولا الشهر
{ const a = app(['سليم', 'ثاني']); a.c.openUploadActual(); a.get('ua-month').value = '12'; a.get('ua-year').value = '2026'; a.read([['سليم', 1]]); a.c.editParsedRow(0); a.get('ep-sales').value = '7'; a.get('ep-avg').value = '2'; a.get('ua-month').value = '1'; a.get('fok').disabled = true; a.c.saveParsedEdit(0); assert.equal(a.get('ua-month').value, '12'); assert.equal(a.get('fok').disabled, false); assert.equal(a.c._parsedActual[0].actualSales, 7); assert(/ثاني/.test((await a.save()).msg)); }
// 6) السجل المقري من القاعدة ينعدّل وينحذف برقمه هو: رفع نفس الشهر مرة ثانية، والمستهدفات، ومشاكل الموظفين، والواتساب وقروباته
{ const core = src('js/core.js'), fn = n => { const i = core.indexOf('function ' + n + '('); return core.slice(i, core.indexOf('\n}', i) + 2); }, k = vm.createContext({ parseDoc: d => ({ year: 2026, month: 12, branchId: 'B0', branchName: 'سليم', ...(d.x || {}) }) }); vm.runInContext(fn('_fbDoc'), k);
  const d = k._fbDoc({ name: 'p/salesActual/abc', createTime: 't' }); assert.equal(d._docId, 'abc'); assert(!Object.keys(d).includes('_docId'), 'ما ينحفظ مع البيانات'); assert(!/_docId/.test(JSON.stringify(d))); assert.equal(k._fbDoc({ name: 'p/x/abc', x: { _docId: 'قديم' } })._docId, 'abc');
  const a = app(['سليم']), ups = []; a.c._salesActual.push(d); a.c.fbUp = async (c, id, r) => ups.push([c, id, r.actualSales]); a.c.fbAdd = async () => { throw new Error('سجل ثاني'); }; a.read([['سليم', 7]]); await a.save(); same(ups, [['salesActual', 'abc', 7]], 'يعدّل نفس السجل');
  for (const f of ['issues', 'whatsapp', 'sales']) for (const m of src('js/' + f + '.js').matchAll(/fb(?:Up|Del)\('(?:empIssues|waRecords|waGroups|salesTargets|salesActual)',([\w.]+)/g)) assert(/_docId|docId/.test(m[1]), f + ' ' + m[1]); }
// 7) أنواع الملفات: xlsx ما ينقرا كأنه كلام، وcsv فيه فاصلة داخل المبلغ، ومبلغ فيه مسافة، وصف صفر قبل صف فيه مبلغ
{ const a = app(['سليم', 'ثاني']); let xl = 0; a.c.XLSX = { read: () => (xl++, { SheetNames: ['a'], Sheets: { a: 1 } }), utils: { sheet_to_json: () => [['الفرع', 'صافي المبيعات'], ['سليم', '5'], ['ثاني', '6']] } }; Object.assign(a.c, { TextDecoder, Uint8Array });
  a.c.FileReader = class { readAsArrayBuffer(b) { this.onload({ target: { result: b } }); } }; const up = b => { a.c._parsedActual = null; a.c.handleExcelFile({ files: [Object.assign(b, { name: 'x' })] }); return Object.fromEntries((a.c._parsedActual || []).map(p => [p.branchName, p.actualSales])); };
  same(up(new Uint8Array([0x50, 0x4B, 3, 4, ...Buffer.from('B0 B1 &# \na,b\nc,d\ne,f\ng,h')])), { 'سليم': 5, 'ثاني': 6 }); assert.equal(xl, 1, 'المضغوط يروح لقارئ الإكسل');
  same(up(new Uint8Array(Buffer.from('الفرع,صافي المبيعات,الكود\r\nسليم,"1,000.50",B01\r\nثاني,"2,000",B02\r\nx,0,B03\r\n'))), { 'سليم': 1000.5, 'ثاني': 2000 });
  same(a.read([['سليم', '1 200.50'], ['ثاني', 0], ['ثاني', 9]]), { 'سليم': 1200.5, 'ثاني': 9 }); same(a.c._parsedMiss.miss, []); }
// 8) اسم قريب مو نفسه: رسالة الحفظ تطلب التأكد
{ const a = app(['عنيزة']); a.read([['عنيزة - محطة الدريس', 900]]); assert(/اسم مختلف في الملف، الرجاء التأكد: عنيزة من صف «عنيزة - محطة الدريس»/.test((await a.save()).msg)); }
// 9) جهاز ثاني حفظ الشهر قبل دقيقة: نقرا القائمة من جديد قبل الحفظ، فما يتكرر. وبدون نت: ما ينحفظ شي، والزر يرجع
{ const a = app(['سليم']), ups = []; a.read([['سليم', 7]]); a.c.__other = [{ _docId: 'z', year: 2026, month: 12, branchId: 'B0' }]; a.c.fbUp = async (c, id) => ups.push(id); a.c.fbAdd = async () => { throw new Error('سجل ثاني'); }; await a.save(); same(ups, ['z']); assert.equal(a.c.__fresh, 1);
  a.c.__net = 1; ups.length = 0; const s = await a.save(); same(ups, []); assert(/لم يُحفظ شيء/.test(s.msg)); assert.equal(a.get('fok').disabled, false); assert(/async function saveTargets[\s\S]{0,900}loadSalesData\(true\)/.test(src('js/sales.js')), 'والمستهدفات كذلك'); }
console.log('رفع المبيعات: تمام');
