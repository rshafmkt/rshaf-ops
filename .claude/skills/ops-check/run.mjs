// فحص الصياغة ثم كل الاختبارات، بنفس نطاق CI (.github/workflows/tests.yml) عدا القواعد.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawnSync } from 'child_process';
const ls = (d, re) => fs.existsSync(d) ? fs.readdirSync(d).filter(f => re.test(f)).map(f => path.join(d, f)).sort() : [];
const run = args => spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 120000 });
const tail = r => ((r.stdout || '') + (r.stderr || '') + (r.error ? r.error.message : '')).trim().split('\n').slice(-15).join('\n');
const fails = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-check-'));

const js = [...ls('js', /\.js$/), ...ls('ads', /\.js$/), ...ls('trial', /\.js$/), 'sw.js', 'config.js', ...ls('tools', /\.mjs$/), ...ls('tests', /\.mjs$/)];
const gs = [...ls('.', /\.gs$/), ...ls('ads', /\.gs$/)];
for (const f of [...js, ...gs]) {
  let target = f;
  if (f.endsWith('.gs')) { target = path.join(tmp, 'gs.js'); fs.copyFileSync(f, target); }
  const r = run(['--check', target]);
  if (r.status !== 0) fails.push(['صياغة', f, tail(r)]);
}
console.log(`الصياغة: ${js.length + gs.length} ملف، فشل ${fails.length}`);

const tests = ls('tests', /\.test\.mjs$/).filter(f => path.basename(f) !== 'rules.test.mjs');
let bad = 0;
for (const t of tests) {
  const r = run([t]);
  console.log(`${r.status === 0 ? 'نجح ' : 'فشل '} ${t}`);
  if (r.status !== 0) { bad++; fails.push(['اختبار', t, tail(r)]); }
}
fs.rmSync(tmp, { recursive: true, force: true });
for (const [kind, f, out] of fails) console.log(`\n── فشل ${kind}: ${f}\n${out}`);
console.log(`\nالنتيجة: ${tests.length - bad} اختبار نجح، ${bad} فشل، وأخطاء صياغة ${fails.length - bad}. اختبارات القواعد لم تُشغَّل (تحتاج المحاكي).`);
process.exit(fails.length ? 1 : 0);
