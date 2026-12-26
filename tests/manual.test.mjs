// اختبار دليل التشغيل: تقسيم النص لبنود، والبحث بالكلام العادي، وما يألّف جواب
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const c = vm.createContext({}); vm.runInContext(fs.readFileSync('js/manual.js', 'utf8'), c);
const J = x => JSON.parse(JSON.stringify(x));
const A = J(c.mnParse('# 1.1 فتح الفرع\nيوصل الموظف قبل الدوام.\n1. يفتح الإضاءة\n2. يشغّل المكينة\n\n# ١.٢ إغلاق الفرع\nينظف المكينة ويقفل الصندوق.\n# عام\nنص'));
assert.deepEqual(A.map(s => [s.n, s.t]), [['1.1', 'فتح الفرع'], ['1.2', 'إغلاق الفرع'], ['', 'عام']]);
assert(A[0].x.includes('2. يشغّل المكينة'));                      // خطوات مرقّمة داخل البند ما تصير بنود
assert.deepEqual(J(c.mnParse(c.mnText(A))), A);                    // تعديل ثم حفظ ما يغيّر شي
const B = J(c.mnParse('مقدمة الدليل\n4.1 الإجازات\nالطلب قبل أسبوع.\n1. خطوة\n4.2: العهد\nتتسلم بتوقيع.'));
assert.deepEqual(B.map(s => s.n + '|' + s.t), ['|مقدمة', '4.1|الإجازات', '4.2|العهد']);
assert.deepEqual(J(c.mnParse('')), []);
const S = J(c.mnParse('# 1.1 فتح الفرع\nيوصل الموظف قبل الدوام بنص ساعة.\n# 1.2 إغلاق الفرع\nيبدأ التنظيف قبل الإغلاق بساعة، ثم يقفل الصندوق.\n# 2.1 الإجازات السنوية\nيرفع الموظف الطلب قبل موعدها بأسبوعين.\n# 3.1 العهد\nتتسلم بتوقيع.'));
const top = q => { const r = J(c.mnSearch(q, S)); return r.length ? r[0].s.n : null; };
assert.equal(top('متى نبدأ اغلاق الفرع؟'), '1.2'); assert.equal(top('كيف أطلب إجازة سنوية'), '2.1');
assert.equal(top('العهده'), '3.1'); assert.equal(top('2.1'), '2.1');
assert.equal(top('سعر الذهب اليوم'), null); assert.equal(top('كيف وش'), null);
console.log('manual: كل الاختبارات ناجحة');
