// hook في Claude Code (PreToolUse على Bash): يوقف أي git push وجهته main. رمز الخروج 2 يمنع الأمر.
// حارس ضد الخطأ غير المقصود، وليس بديلاً عن حماية الفرع في GitHub.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';

const MAIN = /^(refs\/heads\/)?main$/;
const git = (cwd, ...a) => { try { return execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

// تقسيم الأمر إلى أوامر، وكل أمر إلى كلمات، مع مراعاة علامات التنصيص
function split(cmd) {
  const all = [[]]; let w = null, q = null;
  const push = () => { if (w !== null) { all.at(-1).push(w); w = null; } };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q) { if (c === q) q = null; else w += c; }
    else if (c === '"' || c === "'") { q = c; w ??= ''; }
    else if (c === '\\') { const n = cmd[++i]; if (n !== '\n') w = (w ?? '') + (n ?? ''); }
    else if (';&|\n()`'.includes(c)) { push(); all.push([]); }
    else if (/\s/.test(c)) push();
    else w = (w ?? '') + c;
  }
  push(); return all.filter(s => s.length);
}

export function blocked(cmd, cwd) {
  let dir = cwd, switched = null;
  for (const words of split(cmd)) {
    const sh = words.findIndex(w => /(^|\/)(ba|z)?sh$/.test(w));
    if (sh >= 0) { const c = words.findIndex((w, i) => i > sh && /^-[a-z]*c$/.test(w)); if (c > 0 && words[c + 1] && blocked(words[c + 1], dir)) return true; }
    if (words[0] === 'cd' && words[1]) { dir = path.resolve(dir, words[1]); continue; }
    let i = words.findIndex(w => /(^|\/)git$/.test(w));
    if (i < 0) continue;
    let at = dir;
    for (i++; i < words.length && words[i].startsWith('-'); i++) {
      if (words[i] === '-C') at = path.resolve(at, words[++i] ?? '.');
      else if (words[i] === '-c') i++;
    }
    const sub = words[i], args = words.slice(i + 1);
    if (sub === 'checkout' || sub === 'switch') { const t = args.filter(a => !a.startsWith('-')); if (t.length === 1) switched = t[0]; continue; }
    if (sub !== 'push') continue;
    if (args.some(a => a === '--all' || a === '--mirror' || a === '--branches')) return true;
    const pos = [];
    for (let j = 0; j < args.length; j++) {
      if (['-o', '--push-option', '--repo', '--receive-pack', '--exec'].includes(args[j])) j++;
      else if (!args[j].startsWith('-') && !/^\d*[<>]/.test(args[j])) pos.push(args[j]);
    }
    const here = switched ?? git(at, 'rev-parse', '--abbrev-ref', 'HEAD');
    const specs = pos.slice(1);
    if (!specs.length) { // بدون وجهة: الفرع الحالي، أو ما هو مضبوط ليُدفع إليه
      const to = switched ? '' : git(at, 'rev-parse', '--abbrev-ref', '@{push}').replace(/^[^/]+\//, '');
      if (MAIN.test(here) || MAIN.test(to)) return true;
      continue;
    }
    for (const s of specs) {
      let dst = s.replace(/^\+/, '').split(':').pop();
      if (dst === 'HEAD' || dst === '@') dst = here;
      if (MAIN.test(dst)) return true;
    }
  }
  return false;
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  let input;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { console.error('منع: تعذّرت قراءة مدخل الـhook'); process.exit(2); }
  if (blocked(input.tool_input?.command ?? '', input.cwd ?? process.cwd())) {
    console.error('ممنوع git push على main. ادفع على فرع (claude/<name>) وافتح PR حسب CLAUDE.md.');
    process.exit(2);
  }
}
