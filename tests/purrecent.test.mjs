// المشتريات: آخر المواد شراءً تظهر أولاً، وتصدير أسعار مدة محددة إلى Excel
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const c = vm.createContext({ console, esc, UI: { attr: esc }, listItems: () => [{ id: 'a', name: 'أكواب', unit: 'كرتون' }, { id: 'b', name: 'بن', unit: 'كيس' }, { id: 'c', name: 'سكر' }, { id: 'd', name: 'حليب' }] });
vm.runInContext(fs.readFileSync('js/purchasing.js', 'utf8'), c);
const r = (no, date, status, items, quotes) => ({ no, date, status, items, quotes: quotes || [{ supplier: 'مورد ' + no, total: 100 }] });
const L = [r('1', '2027-01-05', 'received', [{ itemId: 'c', name: 'سكر', qty: 4 }]), r('2', '2027-02-10', 'approved', [{ itemId: 'b', name: 'بن', unit: 'كيس', qty: 2 }], [{ supplier: 'غالٍ', total: 90 }, { supplier: 'أرخص', total: 80 }]),
  r('3', '2027-03-01', 'rejected', [{ itemId: 'd', name: 'حليب', qty: 1 }]), r('4', '2027-02-20', 'ordered', [{ itemId: 'a', name: 'أكواب', qty: 1 }, { itemId: 'c', name: 'سكر', qty: 1 }])];
vm.runInContext('PUR', c).list = L;
// آخر شراء أولاً: أكواب وسكر (20/2)، ثم بن (10/2)، والمرفوض لا يُحسب شراءً
assert.deepEqual([...c.purRecent(vm.runInContext('listItems()', c))].map(x => x.id), ['a', 'c', 'b', 'd']);
const opts = c.purItemOpts('');
assert.ok(opts.indexOf('أكواب') < opts.indexOf('بن') && opts.indexOf('بن') < opts.indexOf('حليب'));
// ملف المدة: المشتريات المعتمدة داخلها فقط، وسعر الوحدة للطلب ذي المادة الواحدة
const rows = JSON.parse(JSON.stringify(c.purExportRows(L, '2027-02-01', '2027-02-28')));
assert.equal(rows.length, 4, 'العنوان وثلاثة أسطر');
assert.deepEqual(rows[1], ['2027-02-10', '2', 'بن', 'كيس', 2, 'أرخص', 80, 40]);
assert.deepEqual([rows[2][6], rows[2][7], rows[3][6], rows[3][7]], [100, 'غير متوفر', '', 'غير متوفر'], 'إجمالي الطلب مرة واحدة');
assert.equal(c.purExportRows(L, '2027-03-01', '2027-03-31').length, 1, 'المرفوض لا يُصدَّر');
assert.equal(c.purExportRows([Object.assign({}, L[1], { delivery: { supplierName: 'من ورّد' } })], '2027-02-01', '2027-02-28')[1][5], 'من ورّد');
console.log('purrecent: كل الاختبارات ناجحة');
