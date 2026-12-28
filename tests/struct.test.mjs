// الهيكلة: الاسم الجديد يوصل لكل شاشة، والمخفي يختفي إلا شاشات الإدارة، والرابط الخطر يرفض، وما تضيع أيقونة من الرئيسية
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const load = ui => { const c = vm.createContext({ console, URL, window: {}, _appCfg: { ui }, MODS: [{ id: 'org', n: 'الهيكلة' }, { id: 'daily', n: 'التقرير اليومي' }, { id: 'new_one', n: 'جديدة في البرنامج' }],
  MOD_GROUPS: [['التشغيل', ['daily', 'new_one']], ['الفريق', ['org']]] }); vm.runInContext(fs.readFileSync('js/struct.js', 'utf8'), c); vm.runInContext('uxApply()', c); return c; };
const all = c => [...c.uxGroups()].flatMap(g => [...g.m]).sort();
const base = load(undefined); assert.equal(base.MODS.length, 3); assert.equal(base.uxHidden('daily'), false);
const c = load({ names: { daily: 'تقرير الفرع' }, hide: { daily: 1, org: 1 }, extra: [{ id: 'x_a', n: 'التدريب' }, { id: 'x_b', n: 'ملغية', deleted: true }, { id: 'daily', n: 'تنكّر' }],
  groups: [{ id: 'g0', n: 'الأولى', m: ['daily', 'daily', 'x_a', 'x_b', 'ghost'] }] });
assert.equal(c.MODS.find(m => m.id === 'daily').n, 'تقرير الفرع'); assert.equal(c._uxDef('daily'), 'التقرير اليومي');
assert.equal(c.uxHidden('daily'), true); assert.equal(c.uxHidden('org'), false); // الهيكلة ما تنخفي حتى لو انكتبت
assert.deepEqual([...c.MODS].filter(m => m.ux).map(m => m.id), ['x_a']); // المحذوفة والمتنكّرة ما تدخل
const A = all(c); assert.equal(new Set(A).size, A.length); ['daily', 'new_one', 'org', 'x_a', 'settings'].forEach(id => assert.ok(A.includes(id), id)); assert.ok(!A.includes('ghost') && !A.includes('x_b'));
vm.runInContext('uxApply()', c); assert.equal(c.MODS.filter(m => m.ux).length, 1); // التكرار ما يضاعف
['javascript:alert(1)', 'http://a.com', 'data:text/html,x', 'https://u:p@a.com', 'كلام'].forEach(u => assert.equal(c.uxUrl(u), '', u)); assert.ok(c.uxUrl('https://example.com/a'));
// غير المدير العام ما يحفظ
c.curRole = 'supervisor'; assert.equal(await c.uxSave('x', () => {}), false);
console.log('الهيكلة: كل الفحوصات نجحت');
