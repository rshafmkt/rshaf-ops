// الـhook يمنع push على main ويترك غيره.  node tests/hook.test.mjs
import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert'; import { execFileSync, spawnSync } from 'child_process';
const hook = path.resolve('.claude/hooks/no-push-main.mjs');
const repo = b => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-'));
  const g = (...a) => execFileSync('git', ['-C', d, '-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { stdio: 'ignore' });
  g('init'); g('commit', '--allow-empty', '-m', 'x'); g('checkout', '-B', b); return d; };
const onMain = repo('main'), onBr = repo('claude/x');
const code = (command, cwd) => spawnSync(process.execPath, [hook], { input: JSON.stringify({ tool_input: { command }, cwd }), encoding: 'utf8' }).status;
const no = ['git push origin main', 'git push -u origin HEAD:main', 'git push origin +claude/x:refs/heads/main', 'git push --force origin main',
  'git push origin :main', 'git push --delete origin main', 'git push --all origin', 'git push --mirror', 'npm test && git push origin main',
  'git -c user.name=a push origin main', `bash -c "git push origin main"`, 'git checkout main && git push', `git -C ${onMain} push`, `cd ${onMain} && git push origin HEAD`];
const yes = ['git push -u origin claude/x', 'git push', 'git push origin HEAD', 'git push origin main:claude/backup', 'git fetch origin main',
  'git merge origin/main', 'git commit -m "لا تعمل git push origin main"', 'echo main', 'git log main'];
for (const c of no) assert.equal(code(c, onBr), 2, 'لازم يُمنع: ' + c);
for (const c of yes) assert.equal(code(c, onBr), 0, 'لازم يمر: ' + c);
for (const c of ['git push', 'git push origin', 'git push origin HEAD']) assert.equal(code(c, onMain), 2, 'على main: ' + c);
assert.equal(spawnSync(process.execPath, [hook], { input: 'x' }).status, 2);
fs.rmSync(onMain, { recursive: true, force: true }); fs.rmSync(onBr, { recursive: true, force: true });
console.log(`hook منع push على main: ${no.length + 3} حالة منع و${yes.length} حالة مرور، كلها نجحت`);
