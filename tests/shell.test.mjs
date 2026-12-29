// كل ملف يحمّله index.html موجود وداخل قائمة SHELL في sw.js، وكل ملف في القائمة موجود.  node tests/shell.test.mjs
import fs from 'fs'; import assert from 'assert';
const has = f => fs.existsSync(f), html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8');
const shell = [...sw.match(/SHELL=\[([^\]]*)\]/)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);
const local = [...html.matchAll(/<script[^>]*\ssrc="(?!https?:)(?:\.\/)?([^"?]+)/g)].map(m => m[1]);
assert.ok(local.length > 50 && shell.length > 50);
assert.deepEqual(local.filter(f => !has(f)), [], 'ملف في index.html غير موجود');
assert.deepEqual(shell.filter(f => !has(f)), [], 'ملف في SHELL غير موجود');
assert.deepEqual(local.filter(f => f !== 'config.js' && !shell.includes(f)), [], 'ملف في index.html وناقص في SHELL');
assert.equal(new Set(shell).size, shell.length, 'ملف مكرر في SHELL');
console.log('قائمة الملفات في sw.js: كاملة');
