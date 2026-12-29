// بنود نماذج التقييم: كل نموذج مدمج له بنود، بدون تكرار ولا بند فاضي، والتعديل من الإعدادات يطغى.  node tests/evalforms.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const x = vm.createContext({ console, window: {}, document: {}, FORM_BRANCH: [{ sec: 'أ', items: ['ب'] }], HOUSING_FORM: ['س'], BFORM_WAREHOUSE: [{ sec: 'م', items: ['ن'] }], BFORM_LAB: [{ sec: 'ل', items: ['ع'] }] });
vm.runInContext(fs.readFileSync('js/evalforms.js', 'utf8'), x);
const s = fs.readFileSync('js/settings.js', 'utf8'), i = s.indexOf('var FORM_REGISTRY='), j = s.indexOf('function isQualityUser'); vm.runInContext(s.slice(i, j), x);
const n = { q_emp_eval: 13, branch_eval: 42, q_branch_eval: 14 };
for (const r of x.FORM_REGISTRY) {
  const L = x.formItems(r.key); assert.ok(L.length, r.key); assert.ok(L.every(t => t && t === t.trim() && !/[<>"'\\]/.test(t)), r.key); assert.equal(new Set(L).size, L.length, r.key);
  if (n[r.key]) assert.equal(L.length, n[r.key], r.key);
}
x.window._formDefs.branch_eval = { sections: [{ sec: 'جديد', items: ['بند'] }] }; assert.equal(x.formItems('branch_eval').length, 1);
assert.ok(!/BRANCH_EVAL_ITEMS/.test(s + fs.readFileSync('js/evals.js', 'utf8')));
console.log('نماذج التقييم: 13 للجودة على الموظف، و42 للمشرف على الفرع، و14 للجودة على الفرع');
