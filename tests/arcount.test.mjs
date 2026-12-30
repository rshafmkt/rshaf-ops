// تمييز العدد (arC في js/ui.js): 5 أيام، 12 يوماً، يومان/يومين
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const u = fs.readFileSync('js/ui.js', 'utf8'), c = vm.createContext({}); vm.runInContext(u.slice(u.indexOf('var AR_N')), c);
assert.deepEqual([0, 1, 2, 5, 12, 12.5, 100, 103, 111].map(n => c.arC(n, 'يوم')), ['0 يوم', 'يوم واحد', 'يومان', '5 أيام', '12 يوماً', '12.5 يوم', '100 يوم', '103 أيام', '111 يوماً']);
assert.equal(c.arC(2, 'يوم', 1), 'يومين'); assert.equal(c.arC('5', 'موظف'), '5 موظفين'); assert.equal(c.arC(undefined, 'يوم'), 'غير متوفر');
// كل كلمة مستخدمة في الكود موجودة في القائمة
for (const f of fs.readdirSync('js')) for (const m of fs.readFileSync('js/' + f, 'utf8').matchAll(/arC\(.*?,'([ء-ي]+)'/g)) assert(c.AR_N[m[1]], f + ': ' + m[1]);
console.log('✓ arcount');
