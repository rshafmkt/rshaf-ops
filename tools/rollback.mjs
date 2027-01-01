// الرجوع لنسخة سابقة: ملفات التطبيق من commit قديم، برقم نسخة أكبر من الحالي (الأجهزة لا تأخذ رقماً أقل).
//   node tools/rollback.mjs <commit>           تجربة: يعرض ما سيتغير ولا يكتب شيئاً
//   node tools/rollback.mjs <commit> --apply   يطبّق على فرع غير main، بدون commit وبدون push
// ومعها اختبارات التطبيق من النفس commit، حتى يفحص CI النسخة الراجعة بفحوصاتها (مثل revert).
// لا يلمس firestore.rules ولا *.gs ولا tools ولا الوثائق ولا اختبارات القواعد والأدوات.
import fs from 'fs'; import { execFileSync } from 'child_process';

const APP = ['index.html', 'setup.html', 'config.js', 'sw.js', 'manifest.webmanifest', 'design.css', 'util.css', 'js', 'ads', 'img', 'icons', 'legal', ':(exclude,glob)**/*.gs',
  'tests/*.test.mjs', ':(exclude)tests/rules.test.mjs', ':(exclude)tests/rollback.test.mjs', ':(exclude)tests/hook.test.mjs'];
const git = (...a) => execFileSync('git', ['-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'pipe'] });
const list = (...a) => git(...a).split('\0').filter(Boolean);
const stop = msg => { console.error('توقف: ' + msg); process.exit(1); };

const args = process.argv.slice(2), apply = args.includes('--apply'), rest = args.filter(a => a !== '--apply');
if (rest.length !== 1 || rest[0].startsWith('-')) stop('الاستخدام: node tools/rollback.mjs <commit> [--apply]');
process.chdir(git('rev-parse', '--show-toplevel').trim());
let target; try { target = git('rev-parse', '--verify', '--quiet', rest[0] + '^{commit}').trim(); } catch { stop('لا يوجد commit بهذا الاسم: ' + rest[0] + ' (قد يلزم git fetch --unshallow)'); }

const ver = (text, re, f) => { const m = re.exec(text); if (!m) stop('لم أجد رقم النسخة في ' + f); return +m[1]; };
const now = ver(fs.readFileSync('sw.js', 'utf8'), /rshaf-shell-v(\d+)/, 'sw.js');
let old; try { old = ver(git('show', target + ':sw.js'), /rshaf-shell-v(\d+)/, 'sw.js'); git('cat-file', '-e', target + ':js/update.js'); } catch { stop('النسخة المطلوبة أقدم من شريط التحديث، ولا يمكن الرجوع لها بهذه الأداة'); }
const next = now + 1;

const changed = list('diff', '--no-renames', '--name-status', '-z', 'HEAD', target, '--', ...APP);
const pairs = []; for (let i = 0; i < changed.length; i += 2) pairs.push([changed[i], changed[i + 1]]);
if (!pairs.some(p => !p[1].startsWith('tests/'))) stop('ملفات التطبيق في هذه النسخة مطابقة للحالية');
console.log(`الرجوع من نسخة ${now} إلى محتوى نسخة ${old} (${target.slice(0, 7)})، وتُنشر برقم ${next}`);
for (const [s, f] of pairs) console.log(`  ${s === 'D' ? 'يُحذف ' : s === 'A' ? 'يُعاد ' : 'يرجع  '} ${f}`);
const server = list('diff', '--name-only', '-z', target, 'HEAD', '--', 'firestore.rules', ':(glob)**/*.gs');
if (server.length) console.log(`\nتنبيه: تغيّرت بعد تلك النسخة ولن ترجع: ${server.join('، ')}\nراجع أن التطبيق القديم يعمل معها قبل النشر.`);

if (!apply) { console.log('\nتجربة فقط: لم يُكتب شيء. للتطبيق أضف --apply'); process.exit(0); }
const branch = git('rev-parse', '--abbrev-ref', 'HEAD').trim();
if (branch === 'main' || branch === 'HEAD') stop('أنشئ فرعاً أولاً (claude/<name>)، لا يُطبَّق على main');
if (git('status', '--porcelain').trim()) stop('فيه تعديلات غير محفوظة. احفظها أو أزلها أولاً');

const gone = pairs.filter(p => p[0] === 'D').map(p => p[1]), back = pairs.filter(p => p[0] !== 'D').map(p => p[1]);
if (back.length) git('checkout', target, '--', ...back);
if (gone.length) git('rm', '-q', '--', ...gone);
const set = (f, re, value) => fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(re, value));
set('sw.js', /rshaf-shell-v\d+/, 'rshaf-shell-v' + next);
set('js/update.js', /RS_VER=\d+/, 'RS_VER=' + next);
git('add', 'sw.js', 'js/update.js');
console.log(`\nتم. الرقم الجديد ${next}. شغّل الفحوصات، ثم commit وPR.`);
