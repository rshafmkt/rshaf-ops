// إغلاق النافذة بالسحب ما يضيّع كلام ولا صور (js/sheet.js).  node tests/sheet.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const src = f => fs.readFileSync(f, 'utf8');
// نافذة وهمية: نقرا الوسوم من النص، ونطابق المحددات البسيطة (وسم، صنف، رقم، صفة، :not)
const parse = h => [...h.matchAll(/<([a-z]+)((?:\s+[\w-]+(?:="[^"]*")?|\s*\/)*)\s*>/gi)].map(m => { const a = {}; for (const x of m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) a[x[1]] = x[2] ?? ''; const el = { tag: m[1], a, value: a.value || '', type: a.type || 'text', checked: 'checked' in a, disabled: false, textContent: '', getAttribute: k => a[k] ?? null, hasAttribute: k => k in a, click() { el.clicked = 1; } }; return el; });
const one = (e, s) => { const not = [...s.matchAll(/:not\(([^)]*)\)/g)].map(m => m[1]); s = s.replace(/:not\([^)]*\)/g, ''); if (/[~\s>]/.test(s)) return false; const t = s.match(/^[a-z]+/i);
  return (!t || t[0] === e.tag) && [...s.matchAll(/\.([\w-]+)/g)].every(m => (' ' + (e.a.class || '') + ' ').includes(' ' + m[1] + ' ')) && [...s.matchAll(/#([\w-]+)/g)].every(m => e.a.id === m[1]) && [...s.matchAll(/\[([\w-]+)(?:="?([^\]"]*)"?)?\]/g)].every(m => m[1] in e.a && (m[2] === undefined || e.a[m[1]] === m[2])) && !not.some(n => one(e, n)); };
let SHEET = null, asked = 0; const ov = { style: { display: 'none' }, querySelector: () => SHEET };
const mk = h => { const L = parse(h), on = {}; return { L, on, style: {}, offsetHeight: 500, scrollTop: 0, parentElement: { style: { removeProperty() {} } }, querySelectorAll: s => L.filter(e => s.split(',').some(x => one(e, x.trim()))), querySelector(s) { return this.querySelectorAll(s)[0] || null; }, addEventListener: (t, f) => (on[t] = on[t] || []).push(f) }; };
const c = vm.createContext({ console, L: a => a, Date, Math, confirm: () => { asked++; return false; }, document: { getElementById: id => id === 'ov' ? ov : null }, showM: h => { SHEET = mk(h); ov.style.display = 'flex'; }, closeM: () => { ov.style.display = 'none'; } });
c.window = c; vm.runInContext(src('js/sheet.js'), c);
const fire = (t, el) => (SHEET.on[t] || []).forEach(f => f({ target: el, touches: [] })), touch = () => fire('mousedown', SHEET.L[0]);
const open = h => { c.closeM(); c.showM(h); touch(); asked = 0; }, stays = () => { c.shClose(); return ov.style.display === 'flex' && asked === 1; }, type = (s, v) => { const x = SHEET.querySelector(s); x.value = v; fire('input', x); };
const T = '<div class="shtitle">ع</div>', BTN = '<button type="button" class="ui-btn" onclick="x()">حفظ</button>', X = '<button class="fcancel" onclick="closeM()">إلغاء</button>';
// 87-1: نموذج زره من UI.btn (بدون fok)
open(T + '<input id="q" class="finp" type="number"/>' + BTN); assert(!c.shDirty()); type('#q', '12'); assert(stays(), 'رقم مكتوب'); open(T + '<select id="q"><option value="a"></select>' + BTN); SHEET.querySelector('#q').value = 'b'; assert(stays(), 'اختيار تغيّر');
// نافذة عرض، وبحث، وخانة تصفية: تقفل بدون سؤال
for (const h of [T + X, T + '<input type="search" id="q"/>', T + '<input type="month" data-view id="q" value="1"/>']) { open(h); if (SHEET.querySelector('#q')) type('#q', '2'); c.shClose(); assert(ov.style.display === 'none' && !asked, h); }
// 87-2: صورة من الكاميرا بدون أي كلام
for (const h of ['<div class="run-step"><button class="run-cam"></div>' + BTN, '<input id="ic-by" value="س"/>' + BTN, '<button type="button" id="bx-cam" class="inc-close-btn">' + BTN]) { open(T + h); assert(!c.shDirty()); c.shShot(); assert(stays(), h); }
open(T + '<div class="run-step"></div>' + BTN); SHEET.L.find(e => e.a.class === 'run-step').a.class = 'run-step done'; assert(stays(), 'خطوة انتهت'); c.closeM(); assert.doesNotThrow(() => c.shShot());
assert(/if\(v&&window\.shShot\)shShot\(\)/.test(src('js/ops.js')), 'rsCamera تبلّغ النافذة'); assert.equal((src('js/ops.js') + src('js/branchx.js') + src('js/income.js')).match(/getUserMedia\(/g).length, 2, 'كاميرا وحدة وتسجيل صوت واحد، فأي نموذج محمي'); assert(/rec\.start\(\);if\(window\.shShot\)shShot\(\)/.test(src('js/ops.js')));
// كل نموذج في النظام فيه خانة: يا إنه محمي، أو خانته معلّمة data-view
let n = 0; for (const f of fs.readdirSync('js')) for (const p of src('js/' + f).split(/\n(?=(?:async )?function )/)) for (const m of p.matchAll(/showM\(((?:[^;]|&\w+;|;(?=[^\n]*'))*)/g)) { const els = parse(m[1].replace(/'\s*\+[\s\S]*?\+\s*'/g, '')); if (!els.some(e => /^(input|select|textarea)$/.test(e.tag) && e.type !== 'search' && e.type !== 'hidden')) continue; n++; SHEET = mk(''); SHEET.L.push(...els); assert(c._shForm(SHEET) || els.some(e => 'data-view' in e.a), f); }
assert(n > 20, n); console.log('السحب ما يضيّع بيانات: كل الفحوصات نجحت (' + n + ' نموذج)');
