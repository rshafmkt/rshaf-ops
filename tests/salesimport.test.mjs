// رفع مبيعات الشهر من ملف: كل فرع ياخذ مبلغه، واللي ما انحفظ يطلع باسمه (js/sales.js).  node tests/salesimport.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(f, 'utf8');
const app = names => {
  const el = {}, get = id => (el[id] = el[id] || { id, value: '', innerHTML: '', disabled: true, textContent: '' }), alerts = [], db = [];
  const c = vm.createContext({ console: { log() {}, error() {} }, alert: m => alerts.push(m), ic: () => '', document: { getElementById: get, querySelectorAll: () => [] }, esc: x => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    _monthName: m => 'شهر' + m, showM() { el.ov = 1; }, closeM() {}, _salesActual: [], _salesTargets: [], _isOvCopy: b => !!b.ov, ACH: 0, fbUp: async (_, id, r) => db.push(r), fbAdd: async (_, r) => { if (/تعطل/.test(r.branchName)) throw new Error('x'); db.push(r); return { name: 'a/' + db.length }; },
    supEmps: () => [{ id: 'S1', branches: names.map((n, i) => typeof n === 'string' ? { name: n, branchId: 'B' + i } : n) }], curUser: null, curRole: 'admin' });
  c.window = c; vm.runInContext(src('js/sales.js').replace(/\r/g, ''), c); vm.runInContext(src('js/licenses.js').split('function editParsedRow')[1].replace(/^/, 'function editParsedRow').split('function exportBonusExcel')[0], c);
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
  const b = app(['عنيزة', 'البدائع']), r = b.read([['عنيزة - محطة الدريس', 70], ['عنيزة', 50], ['الإجمالي', 120]]); same(r, { 'عنيزة': 50 }, 'صف فرع ثاني ما يروح لفرع غيره'); const s = await b.save(); assert(/لم يُحفظ من الملف: عنيزة - محطة الدريس \(لا يوجد فرع بهذا الاسم\)/.test(s.msg), s.msg); assert(/فروع بدون نتيجة: البدائع/.test(s.msg)); assert(/تم حفظ 1 فرع/.test(s.msg)); assert(!/الإجمالي/.test(s.msg)); assert.equal(s.db.length, 1); assert(/لن يُحفظ من الملف: عنيزة - محطة الدريس/.test(b.el['ua-preview'].innerHTML), 'والمعاينة تقولها قبل الحفظ'); }
// 2) ما نخمّن: رقم مختلف، اسم ينطبق على فرعين، صفين لفرع واحد
same(app(['بريدة 1']).read([['بريدة 2', 5]]), {}); same(app(['بريدة 12']).read([['بريدة ١٢', 5]]), { 'بريدة 12': 5 }); same(app(['الرس سلتي', 'الرس روسيل']).read([['الرس', 5]]), {}); same(app(['الرس']).read([['الرس سلتي', 5], ['الرس روسيل', 6]]), {});
{ const a = app(['الرس الراقية', 'ثاني']); same(a.read([['الرس مستشفى الراقية', 9], ['ثاني', 1]]), { 'الرس الراقية': 9, 'ثاني': 1 }); assert(/الاسم في الملف: الرس مستشفى الراقية/.test(a.el['ua-preview'].innerHTML), 'التطابق التقريبي ينعرض'); }
// 3) مكرر، صفر، مبلغ ما انقرا، ملغّم، ومعمل
{ const a = app(['أ أول', 'ب ثاني', 'ج ثالث', { name: 'المعمل', branchId: 'L', isLabBranch: true }, { name: 'أ أول', branchId: 'B0', ov: true }]); same(a.read([['أ أول', '1,200.50'], ['أ أول', 3], ['ب ثاني', 0], ['ج ثالث', 'غير متاح'], ['<img src=x onerror=1>', 4], ['مغلق', 0], ['المجموع', 9]]), { 'أ أول': 1200.5 }); const m = (await a.save()).msg;
  for (const x of ['أ أول (مكرر في الملف', 'ب ثاني (المبيعات صفر)', 'ج ثالث (المبلغ غير مقروء)', '<img src=x onerror=1> (لا يوجد']) assert(m.includes(x), x + ' :: ' + m); assert(!/مغلق|المجموع|المعمل|بدون نتيجة/.test(m), m); a.read([['أ أول', 1], ['<img src=x onerror=1>', 4]]); assert(!/<img/.test(a.el['ua-preview'].innerHTML), 'اسم الملف ما يصير وسم'); }
// 4) حفظ تعذّر: يطلع باسم الفرع
{ const a = app(['سليم', 'تعطل']); a.read([['سليم', 1], ['تعطل', 2]]); const s = await a.save(); assert(/تعذّر حفظ: تعطل/.test(s.msg) && /تم حفظ 1 فرع/.test(s.msg), s.msg); }
// 5) تعديل قراءة ما يضيّع الرفع ولا الشهر
{ const a = app(['سليم', 'ثاني']); a.c.openUploadActual(); a.get('ua-month').value = '12'; a.get('ua-year').value = '2026'; a.read([['سليم', 1]]); a.c.editParsedRow(0); a.get('ep-sales').value = '7'; a.get('ep-avg').value = '2'; a.get('ua-month').value = '1'; a.get('fok').disabled = true; a.c.saveParsedEdit(0); assert.equal(a.get('ua-month').value, '12'); assert.equal(a.get('fok').disabled, false); assert.equal(a.c._parsedActual[0].actualSales, 7); assert(/ثاني/.test((await a.save()).msg)); }
console.log('رفع المبيعات: تمام');
