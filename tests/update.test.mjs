// شريط التحديث: نسخة الصفحة نفس نسخة sw.js، والملف محفوظ للجوال، وما يعيد التحميل لحاله
import fs from 'fs'; import assert from 'assert';
const sw = fs.readFileSync('sw.js', 'utf8'), up = fs.readFileSync('js/update.js', 'utf8');
assert.equal(/RS_VER=(\d+)/.exec(up)[1], /rshaf-shell-v(\d+)/.exec(sw)[1], 'RS_VER في js/update.js لازم يساوي رقم sw.js');
assert.ok(sw.includes("'./js/update.js'")); assert.equal((up.match(/updReload\(\)/g) || []).length, 2); assert.equal((up.match(/location\.reload/g) || []).length, 1);
console.log('شريط التحديث: كل الفحوصات نجحت');
