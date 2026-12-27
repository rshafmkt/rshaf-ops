// سجل التعديلات: وش ينكتب ووش ما ينكتب. وقراءة Excel: التاريخ والأرقام. تشغيل: node tests/audit.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const R = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const c = { console, window: {}, curRole: 'super', curUser: null, _auth: { uid: 'U' }, emps: [{ id: 'e1', name: 'موظف' }], LISTS: { labProducts: { title: 'منتجات المعمل' } }, MODS: [{ id: 'income', n: 'الدخل' }], opsNow: () => ({ date: '2026-12-27' }), crypto };
c.window = c; vm.createContext(c); vm.runInContext(R('xlsxsafe.js') + '\n' + R('audit.js'), c);
assert.equal(c.AU_ON, true); c.AU_ON = false;
assert.equal(c.auSec('employees', 'x', 'update'), '', 'مطفي: ما ينكتب شي'); c.AU_ON = true;
const E = (col, b, d, act = 'update') => c.auEntry(col, 'x', act, b, d);
let e = E('employees', { name: 'ا', role: 'قديم', phone: '1' }, { role: 'جديد', phone: '0555123456', pin: '1234567890', authUid: 'tok', modules: ['income'] });
assert.equal(e.by, 'admin'); assert(!/0555123456|1234567890|tok/.test(JSON.stringify(e)));
assert(e.ch.some(x => x.f === 'المسمى' && x.b === 'قديم' && x.a === 'جديد')); assert(e.ch.some(x => x.a === 'انضاف: الدخل'));
assert.equal(E('employees', { name: 'ا' }, { name: 'ا', updatedAt: 'x' }), null);
assert.equal(E('appLists', { labProducts: [{ id: '1', name: 'كيك' }] }, { labProducts: [{ id: '2', name: 'براوني' }] }).ch[0].a, 'انضاف: براوني | انشال: كيك');
assert(!/سر/.test(JSON.stringify(E('appConfig', {}, { whatever: 'سر' }))));
assert.equal(c.auSec('attLogs', 'x', 'create'), ''); assert(c.auSec('tasks', 'x', 'delete')); assert.equal(c.auSec('tasks', 'x', 'update'), '');
c.curRole = 'branch'; assert.equal(c.auSec('equipment', 'x', 'update'), '');
assert.equal(c.xsDate(45731, false), '2025-03-15'); assert.equal(c.xsDate('15/01/2024', false), '2024-01-15'); assert.equal(c.xsNum('١٨٬٥٠٠٫٥ ريال'), 18500.5);
for (const m of ["allow update", "allow delete"]) { const r = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').split('match /auditLog/')[1].split('\n    }')[0]; assert(!r.includes(m)); }
console.log('audit OK');
