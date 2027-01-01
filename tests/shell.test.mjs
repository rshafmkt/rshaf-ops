// كل ملف يحمّله index.html موجود وداخل قائمة SHELL في sw.js، وكل ملف في القائمة موجود.  node tests/shell.test.mjs
import fs from 'fs'; import assert from 'assert'; import vm from 'vm';
const has = f => fs.existsSync(f), html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8');
const shell = [...sw.match(/SHELL=\[([^\]]*)\]/)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);
const local = [...html.matchAll(/<script[^>]*\ssrc="(?!https?:)(?:\.\/)?([^"?]+)/g)].map(m => m[1]);
assert.ok(local.length > 50 && shell.length > 50);
assert.deepEqual(local.filter(f => !has(f)), [], 'ملف في index.html غير موجود');
assert.deepEqual(shell.filter(f => !has(f)), [], 'ملف في SHELL غير موجود');
assert.deepEqual(local.filter(f => f !== 'config.js' && !shell.includes(f)), [], 'ملف في index.html وناقص في SHELL');
assert.equal(new Set(shell).size, shell.length, 'ملف مكرر في SHELL');
// الكود المكتوب داخل الصفحات نفسها (مو في js/): كل قطعة وكل زر
for (const p of ['index.html', 'setup.html', 'trial/index.html', 'ads/index.html']) {
  const t = fs.readFileSync(p, 'utf8'), at = m => p + ' سطر ' + t.slice(0, m.index).split('\n').length + ': ';
  const L = [...t.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
  assert.ok(L.length || p[0] === 'a', 'ما فيه كود داخل ' + p);
  for (const m of L) try { new vm.Script(m[1]); } catch (e) { assert.fail(at(m) + e.message); }
  for (const m of t.replace(/<script[\s\S]*?<\/script>/g, x => x.replace(/[^\n]/g, ' ')).matchAll(/<[a-z][^<>]*?\son[a-z]+="([^"]*)"/g)) try { new Function('event', m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')); } catch (e) { assert.fail(at(m) + m[1].slice(0, 80) + ': ' + e.message); }
}
// الوضع: فاتح لمن لم يختر (حتى لو الجهاز داكن)، ويبقى اختيار من بدّله من زر الشمس والقمر
{ const js = [...html.matchAll(/<script>([^<]*rs_theme[^<]*)<\/script>/g)][0][1];
  for (const [saved, want] of [[null, 'light'], ['dark', 'dark'], ['light', 'light']]) { let got = ''; vm.runInNewContext(js, { localStorage: { getItem: () => saved }, matchMedia: () => ({ matches: true }), document: { documentElement: { setAttribute: (k, v) => { got = v; } } } }); assert.equal(got, want); } }
console.log('قائمة الملفات في sw.js: كاملة');
