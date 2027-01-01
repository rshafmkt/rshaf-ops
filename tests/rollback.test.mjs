// أداة الرجوع للنسخة السابقة على مستودع مؤقت.  node tests/rollback.test.mjs
import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert'; import { execFileSync, spawnSync } from 'child_process';
const tool = path.resolve('tools/rollback.mjs'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'rb-'));
const git = (...a) => execFileSync('git', ['-C', d, '-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
const get = f => fs.readFileSync(path.join(d, f), 'utf8'), has = f => fs.existsSync(path.join(d, f));
const run = (...a) => spawnSync(process.execPath, [tool, ...a], { cwd: d, encoding: 'utf8' });
const ver = n => { put('sw.js', `var CACHE='rshaf-shell-v${n}';\n`); put('js/update.js', `var RS_VER=${n};\n`); };
const save = m => { git('add', '-A'); git('commit', '-qm', m); return git('rev-parse', 'HEAD').trim(); };

git('init', '-q'); git('checkout', '-qB', 'main');
ver(1); put('js/a.js', 'old\n'); put('js/removed.js', 'r\n'); put('firestore.rules', 'r1\n'); put('ads/x.gs', 'g1\n'); put('tests/a.test.mjs', 't1\n'); put('tests/rules.test.mjs', 'q1\n'); put('tests/gs.test.mjs', 'x.gs 1\n'); const v1 = save('v1');
ver(2); put('js/a.js', 'new\n'); fs.rmSync(path.join(d, 'js/removed.js')); put('js/اسم جديد.js', 'n\n'); put('firestore.rules', 'r2\n'); put('ads/x.gs', 'g2\n'); put('tests/a.test.mjs', 't2\n'); put('tests/new.test.mjs', 'n\n'); put('tests/rules.test.mjs', 'q2\n'); put('tests/gs.test.mjs', 'x.gs 2\n'); put('tests/cols.test.mjs', 'firestore.rules\n'); save('v2');

let r = run(v1); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /تجربة فقط/); assert.match(r.stdout, /firestore\.rules/); assert.equal(get('js/a.js'), 'new\n');
r = run(v1, '--apply'); assert.equal(r.status, 1); assert.match(r.stderr, /main/);
git('checkout', '-qb', 'claude/back');
put('js/a.js', 'dirty\n'); assert.equal(run(v1, '--apply').status, 1); assert.equal(get('js/a.js'), 'dirty\n'); git('checkout', '--', 'js/a.js');
assert.equal(run('nope').status, 1); assert.equal(run().status, 1); assert.equal(run('HEAD').status, 1);
const head = git('rev-parse', 'HEAD');
r = run(v1, '--apply'); assert.equal(r.status, 0, r.stderr);
assert.equal(get('js/a.js'), 'old\n'); assert.equal(get('js/removed.js'), 'r\n'); assert.ok(!has('js/اسم جديد.js'));
assert.match(get('sw.js'), /rshaf-shell-v3/); assert.match(get('js/update.js'), /RS_VER=3/);
assert.equal(get('firestore.rules'), 'r2\n'); assert.equal(get('ads/x.gs'), 'g2\n'); assert.equal(get('tests/a.test.mjs'), 't1\n'); assert.ok(!has('tests/new.test.mjs')); assert.equal(get('tests/rules.test.mjs'), 'q2\n');
assert.equal(get('tests/gs.test.mjs'), 'x.gs 2\n'); assert.ok(has('tests/cols.test.mjs'));
assert.equal(git('rev-parse', 'HEAD'), head, 'بدون commit');
// commit ليس من تاريخ الفرع، وفرع متأخر عن المنشور
git('reset', '-q', '--hard'); git('checkout', '-qb', 'feat', 'main'); ver(9); put('js/a.js', 'unreviewed\n'); save('feat'); git('checkout', '-q', 'claude/back');
assert.match(run('feat').stderr, /ليس من تاريخ/);
git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'feat').trim()); assert.match(run(v1).stderr, /متأخر/);
fs.rmSync(d, { recursive: true, force: true });
console.log('أداة الرجوع: كل الفحوصات نجحت');
