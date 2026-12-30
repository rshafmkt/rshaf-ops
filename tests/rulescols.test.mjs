// قواعد Firestore تفتح المجموعات بالاسم بس (known و integCol في firestore.rules):
// كل مجموعة يستخدمها النظام أو السكربت لازم تكون مذكورة، عشان ما ينقفل شي شغال بالغلط،
// والمجموعة اللي ما هي مذكورة مقفلة على الكل، عشان ما تنفتح مجموعة جديدة بالغلط.  node tests/rulescols.test.mjs
import fs from 'fs'; import assert from 'assert';
const rd = f => fs.readFileSync(f, 'utf8'), rules = rd('firestore.rules'), gs = rd('RshafOpsSync.gs');
const fnList = n => { const m = rules.match(new RegExp('function ' + n + '\\(c\\) \\{ return c in \\[([\\s\\S]*?)\\]; \\}')); assert.ok(m, 'القائمة ' + n + ' غير موجودة في القواعد'); return [...m[1].matchAll(/'([A-Za-z0-9]+)'/g)].map(x => x[1]); };
const known = fnList('known'), integ = fnList('integCol');
assert.equal(new Set(known).size, known.length, 'اسم مكرر في known'); assert.equal(new Set(integ).size, integ.length, 'اسم مكرر في integCol');
// كل مجموعة يكتب فيها أو يقرا منها كود الواجهة أو السكربت
const files = [...fs.readdirSync('js').filter(f => f.endsWith('.js')).map(f => 'js/' + f), 'index.html', 'setup.html', 'RshafOpsSync.gs'];
const re = [/\b(?:fbGet|fbAdd|fbUp|fbDel|fbInvalidate|opsQuery|attDoc|attRaw|_fbList|whLoad|fileData|fileOpen|fileDelParts|fileAdd|N|bxFetch)\(\s*'([A-Za-z0-9]+)'/g, /FB\s*\+\s*'\/([A-Za-z0-9]+)[\/?']/g, /documents\/([A-Za-z0-9]+)\//g];
const used = new Map();
for (const f of files) { const s = rd(f); for (const r of re) for (const m of s.matchAll(r)) if (!used.has(m[1])) used.set(m[1], f); }
assert.ok(used.size > 60, 'الفحص ما لقى المجموعات (' + used.size + ')');
const miss = [...used].filter(([c]) => !known.includes(c)).map(([c, f]) => c + ' (' + f + ')');
assert.deepEqual(miss, [], 'مجموعة يستخدمها النظام وناقصة في known (firestore.rules)');
// كل مجموعة لها قاعدة خاصة مذكورة كذلك، عشان القاعدة العامة تعطي نفس اللي كانت تعطيه
const top = [...rules.matchAll(/^    match \/([A-Za-z0-9]+)\/\{/gm)].map(x => x[1]);
assert.deepEqual(top.filter(c => !known.includes(c)), [], 'مجموعة لها قاعدة خاصة وناقصة في known');
// حساب الربط: كل مجموعة في النسخة الاحتياطية وكل اللي يقراها السكربت
const backup = [...gs.match(/COLLECTIONS: \[([\s\S]*?)\]/)[1].matchAll(/'(\w+)'/g)].map(x => x[1]);
const gsReads = [...gs.matchAll(/(?:listCollection_|queryEq_|queryIn_|queryAfter_|queryOp_|getDoc_)\([A-Za-z_]+, *'([A-Za-z0-9]+)'/g)].map(m => m[1]);
assert.ok(backup.length > 50 && gsReads.length > 10);
assert.deepEqual([...new Set([...backup, ...gsReads])].filter(c => !integ.includes(c)), [], 'مجموعة يقراها السكربت وناقصة في integCol');
assert.deepEqual(integ.filter(c => !known.includes(c)), [], 'integCol فيها اسم مو في known');
// ملفات الصور والبصمة ما يقراها حساب الربط من القاعدة العامة
for (const c of ['attPhotos', 'attDevices', 'empProfiles', 'chats', 'policies']) assert.ok(!integ.includes(c), c + ' لازم ما تكون في integCol');
// القاعدة العامة: القراءة والكتابة كلها تبدأ بـ known، وحساب الربط بـ integCol
const all = rules.slice(rules.indexOf('match /{collection}/{docId=**}'));
for (const m of all.matchAll(/allow (read|write)[^;]*;/g)) {
  const r = m[0];
  if (/collection in \[|collection == '/.test(r.split('&&')[0])) continue; // قاعدة لأسماء محددة
  assert.ok(/^allow (read|write): if known\(collection\)/.test(r), 'سطر في القاعدة العامة بدون known: ' + r.slice(0, 80));
}
assert.ok(!/role\(\) in \['super', 'integration'\]/.test(all), 'حساب الربط لازم يمر على integCol في القاعدة العامة');
assert.ok(!/if true/.test(rules), 'ممنوع if true');
// حساب الفرع يمر على كلمته الحالية
assert.ok(/function isBranch\(\) \{[^}]*brPin10\(\)/.test(rules), 'isBranch لازم تفحص brPin10');
console.log('المجموعات في القواعد: ' + known.length + ' معروفة، و' + integ.length + ' لحساب الربط، وكل المستخدم مذكور');
