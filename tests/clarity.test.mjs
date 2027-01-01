// وضوح الواجهة: أصغر خط 12، وتباين النص 4.5، والتاريخ بشكل واحد.  node tests/clarity.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const rd = f => fs.readFileSync(f, 'utf8'), css = rd('design.css'), js = fs.readdirSync('js').filter(f => f.endsWith('.js')).map(f => 'js/' + f);
// 1) الخط: المستثنى ملفات الطباعة وPDF (صفحتها مستقلة)، وشاشة الدخول لا تتغير
const printLine = /'\.footer\{|'body\{font-family|<style>body\{|\.lhint\{|\.lfoot\{|^\s*'table\{width/;
const tiny = [];
for (const f of ['design.css', 'util.css', 'index.html', ...js]) rd(f).split('\n').forEach((l, i) => { if (!printLine.test(l)) for (const m of l.matchAll(/font-size:\s*([\d.]+)px/g)) if (+m[1] < 12) tiny.push(f + ':' + (i + 1) + ' ' + m[1]); });
assert.deepEqual(tiny, [], 'خط أصغر من 12');
// 2) التباين في الوضعين
const vars = sel => Object.fromEntries([...css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel))).matchAll(/--([\w-]+):(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
const lum = h => { const a = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
for (const sel of [':root{', 'html[data-theme="dark"]{']) { const v = vars(sel);
  for (const t of ['text', 'text-2', 'text-3']) for (const b of ['bg', 'surface', 'surface-2']) assert.ok(cr(v[t], v[b]) >= 4.5, sel + ' ' + t + ' على ' + b + ' = ' + cr(v[t], v[b]).toFixed(2));
  for (const t of ['ok', 'bad', 'warn']) for (const b of [t + '-soft', 'surface']) assert.ok(cr(v[t], v[b]) >= 4.5, sel + ' ' + t + ' على ' + b + ' = ' + cr(v[t], v[b]).toFixed(2)); }
// 3) التاريخ: شكل واحد، ميلادي وبأرقام 123، ولا يتغير مع توقيت الجهاز
for (const tz of ['Asia/Riyadh', 'America/Los_Angeles', 'Pacific/Auckland']) { process.env.TZ = tz;
  const mk = en => { const c = { window: {}, document: {}, Intl, Date, String, rsEn: () => en, esc: s => String(s).replace(/</g, '&lt;') }; vm.createContext(c); vm.runInContext(rd('js/ui.js'), c); return c; };
  const a = mk(false), e = mk(true);
  assert.equal(a.rsD('2026-12-30'), '30 ديسمبر 2026'); assert.equal(a.rsD('2027-01-01'), '1 يناير 2027'); assert.equal(e.rsD('2026-12-30'), '30 December 2026');
  assert.equal(a.rsD(''), ''); assert.equal(a.rsD(null), ''); assert.equal(a.rsD('<b>'), '&lt;b>'); assert.equal(a.rsD('2026-13-45'), '2026-13-45'); }
// بدون تقويم وأرقام صريحة يختلف الشكل من جهاز لجهاز (هجري أو ٠١٢)
const loc = []; for (const f of js) rd(f).split('\n').forEach((l, i) => { if (/toLocale(Date|Time)?String\('ar(-SA)?'/.test(l)) loc.push(f + ':' + (i + 1)); });
assert.deepEqual(loc, [], 'تاريخ أو رقم بدون RS_LOC');
// 4) زر تعديل الأيقونة ليس فوق محتوى الأقسام، ومكانه باقٍ في الرئيسية والهيكلة والإعدادات
const st = rd('js/struct.js'), bar = st.slice(st.indexOf('function uxBar('), st.indexOf('function uxPage('));
assert.ok(!bar.includes('تعديل الأيقونة')); for (const f of ['js/home.js', 'js/org.js', 'js/badges.js']) assert.ok(rd(f).includes('uxOpen()'), f);
// خلفيات الحالة الفاتحة المكتوبة داخل الصفحات لها مقابل داكن، وإلا صار النص الفاتح على مربع فاتح
{ const d = fs.readFileSync('design.css', 'utf8'); for (const b of ['#F0FDF4', '#DCFCE7', '#FEE2E2', '#fee2e2', '#FECACA', '#FFF7ED']) assert.ok(d.includes(`html[data-theme="dark"] [style*="background:${b}"]`), 'بدون مقابل داكن: ' + b); assert.match(d, /\.bg-ink\{--ok:/); }
// ما يُحفظ في قاعدة البيانات يبقى تاريخاً خاماً: وصف المهمة المنشأة لا يمر بـ rsD
for (const f of ['js/avpoints.js', 'js/taskflow.js', 'js/daily.js']) rd(f).split('\n').forEach(l => { if (/description:/.test(l)) assert.ok(!/rsD\(/.test(l), f + ': تاريخ منسّق داخل بيانات محفوظة'); });
console.log('وضوح الواجهة: الخط والتباين والتاريخ سليمة');
