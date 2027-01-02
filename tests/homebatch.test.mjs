// دفعة تعديلات الرئيسية: ملخصات الرئيس التنفيذي فوق، مربع المتوقف في التطبيق، تنبيه التقويم، مهام التقويم،
// إقفال الشفت بدون اسم، صفحة الموظف بدون «طلب لمديري»، وتمييز مربع «اليوم»
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const read = f => fs.readFileSync(f, 'utf8');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const node = () => ({ innerHTML: '', style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; } });
const ctx = (files, extra) => {
  const c = vm.createContext(Object.assign({ console, URL, Intl, setTimeout: () => 0, esc, opsAddDays: addDays, opsNow: () => ({ date: '2027-01-02' }), L: a => a, window: {} }, extra));
  for (const f of files) vm.runInContext(read(f), c); return c;
};

// ── 1. الرئيس التنفيذي: كل الملخصات في مكان واحد فوق الأيقونات ──
{
  const MODS = new Function('return ' + read('js/core.js').match(/var MODS=(\[[\s\S]*?\n\]);/)[1])();
  const els = { mgrid: node(), 'hk-top': node() };
  const c = ctx(['js/ui.js', 'js/home.js', 'js/struct.js', 'js/homekpi.js'], { MODS, _appCfg: {}, curRole: 'super', curUser: null, emps: [], ibUnread: () => false, _isAdmUser: () => false,
    incSum: () => 0, document: { addEventListener() {}, querySelectorAll: () => [], getElementById: id => els[id] || null, documentElement: { getAttribute: () => '' } } });
  vm.runInContext('uxApply();buildHome()', c);
  const h = els.mgrid.innerHTML;
  assert.ok(h.indexOf('id="hk-top"') >= 0 && h.indexOf('id="hk-top"') < h.indexOf('class="mgroup"'), 'مكان الملخصات قبل أول مجموعة أيقونات');
  assert.ok(!h.includes('hk-slot'), 'ما بقي ملخص بين الأيقونات');
  c.hkItems = () => [{ k: 'a', mod: 'requests', tone: 'warn', title: 'طلب', text: 'صيانة' }, { k: 'b', mod: 'team_tasks', tone: 'info', title: 'مهمة', text: 'جديدة' }];
  c.hkOpsTile = () => null; c.hkSalesLoad = () => {}; c.hkSalesHtml = () => '';
  vm.runInContext('hkPaint()', c);
  assert.ok(els['hk-top'].innerHTML.includes('الطلبات') && els['hk-top'].innerHTML.includes('مهام الفريق'));
}

// ── 2. مربع المتوقف في التطبيق ──
{
  let host, box, docs, removed;
  const mk = () => { box = null; removed = false; host = { id: 'host', parentNode: { insertBefore(el) { box = el; el.parentNode = this; el.remove = () => { box = null; removed = true; }; } } }; };
  const c = ctx(['js/appstock.js'], { arC: (n, w) => n + ' ' + w, curRole: 'supervisor', curUser: { id: 's1', branches: [{ branchId: 'b1', name: 'البكيرية' }] }, curBranch: null,
    isAdminKind: e => e.kind === 'admin', supType: e => e.kind || 'branch', uxHidden: () => false,
    document: { getElementById: id => id === 'sup-body' || id === 'br-body' ? host : box && box.id === id ? box : null, createElement: () => ({ setAttribute() {} }) },
    fbGet: async () => docs, opsQuery: async () => docs });
  const iss = (n, p) => Array.from({ length: n }, (_, i) => ({ kind: 'item', item: p + i, state: i % 2 ? 'hidden' : 'oos', since: '2027-01-01T10:00:00Z' }));
  docs = [{ id: '_cfg' }, { id: 'o1', opsBranchId: 'b1', opsBranchName: 'البكيرية', issues: iss(14, 'قهوة ') }, { id: 'o2', opsBranchId: 'b2', opsBranchName: 'عنيزة', issues: iss(3, 'حلا ') }];
  mk(); await c.stkSupAlert();
  assert.equal(box.id, 'stk-sup');
  assert.ok(box.innerHTML.includes('البكيرية') && box.innerHTML.includes('قهوة 11') && !box.innerHTML.includes('قهوة 12'), 'حتى 12 منتجاً');
  assert.ok(box.innerHTML.includes('+2') && !box.innerHTML.includes('عنيزة') && box.innerHTML.includes(': 14'), 'فروع المشرف فقط، والباقي عدد');
  c.curUser = { id: 'a1', kind: 'admin', branches: [] }; await c.stkSupAlert(); assert.equal(box, null, 'يزول عند حساب قسم إداري');
  c.curUser = { id: 's1', branches: [{ branchId: 'b1', name: 'البكيرية' }] }; docs = []; mk(); await c.stkSupAlert(); assert.equal(box, null, 'لا مربع بدون نواقص');
  c.curRole = 'branch'; c.curBranch = { id: 'b1' }; docs = [{ issues: iss(14, 'قهوة ') }]; mk(); await c.stkBranchAlert();
  assert.ok(box.innerHTML.includes('قهوة 11') && !box.innerHTML.includes('قهوة 12') && box.innerHTML.includes('+2'));
}

// ── 3 و4. التقويم: «غير مقروء» لا يظهر للرئيس التنفيذي، ومهام الموظف الإداري تظهر في تقويمه ──
{
  const task = { id: 'rec_x_2027-01', empId: 'h1', title: 'جرد شهري', status: 'pending', createdAt: '2027-01-01T06:00:00Z', deadlineDays: 2 };
  const c = ctx(['js/cal.js'], { curRole: 'supervisor', curUser: { id: 'h1' }, emps: [], _tasks: [task], loadTasks: async () => {}, _isAdmUser: () => true, _taskClosed: () => false,
    _taskDue: t => ({ due: Date.parse(t.createdAt) + t.deadlineDays * 864e5 }), _ttFetch: async () => [], _ttMe: () => 'h1', _ttMyDept: () => 'mkt' });
  const T = await c.calTasks();
  assert.deepEqual([...T].map(t => [t.id, t.date, t.mine]), [['rec_x_2027-01', '2027-01-03', true]], 'المهمة الشهرية المسندة لمدير قسم تظهر في تقويمه');
  c.calMonths = async () => [{ events: [{ id: 'e1', from: '2027-01-03', title: 'عرض' }] }]; c.calForMe = () => true; c.calIsNew = () => true; c.calTasks = async () => [];
  assert.equal((await c.calReminders()).fresh.length, 1, 'يبقى لغيره');
  c.curRole = 'super'; const r = await c.calReminders();
  assert.equal(r.fresh.length, 0, 'لا تنبيه «غير مقروء» للرئيس التنفيذي'); assert.equal(r.coming.length, 1, 'القريب يبقى');
}

// ── 6. إقفال الشفت بدون اسم ──
{
  const src = read('js/income.js');
  assert.ok(!src.includes('ic-by'), 'لا خانة اسم ولا إلزام');
  assert.ok(/by:''/.test(src), 'يُحفظ الاسم فارغاً');
  assert.ok(!/\+' · '\+esc\(s\.by\|\|''\)/.test(src), 'لا نقطة زائدة في العرض بدون اسم');
}

// ── 7. صفحة موظف الفرع: لا زر «طلب لمديري»، وتبقى طلباته السابقة ──
{
  const line = read('js/requests.js').split('\n').find(l => l.startsWith('function rqsCard'));
  const c = vm.createContext({ curUser: null, ic: () => '', L: a => a }); vm.runInContext(line, c);
  assert.ok(!c.rqsCard().includes('<button') && c.rqsCard().includes('att-me-reqs'));
  assert.ok(!read('js/requests.js').includes('function rqsForm'));
}

// ── مربع «اليوم» في التقويم ──
assert.ok(/cal-today/.test(read('js/cal.js')) && /\.cal-c\.today\{[^}]*background:#003B72/.test(read('design.css')));
console.log('homebatch: كل الاختبارات ناجحة');

// ── تقويم الرئيس التنفيذي: ما بين الأقسام وما يخصه فقط، والمهمة المكررة على أكثر من شخص بطاقة واحدة ──
{
  const cards = { mh: 'mkt', g1: 'mkt', g2: 'mkt', acc: 'acc' };
  const tt = (id, by, who, dept, title) => ({ id, createdBy: by, assigneeId: who, assigneeName: 'اسم ' + who, dept, due: '2027-01-09T17:00', title, status: 'new' });
  const L = [tt('a', 'mh', 'g1', 'mkt', 'منافسين'), tt('b', 'mh', 'g2', 'mkt', 'منافسين'), tt('c', 'super', 'mh', 'mkt', 'خطة'), tt('d', 'acc', 'g1', 'mkt', 'فاتورة'), tt('e', 'g2', 'g2', 'mkt', 'شخصية')];
  const c = ctx(['js/cal.js'], { curRole: 'super', curUser: null, emps: [], loadTasks: async () => {}, _tasks: [], _taskClosed: () => false, _ttFetch: async () => L, _ttMe: () => 'super', _ttMyDept: () => '',
    arC: (n, w) => n + ' ' + w, _ttFrom: () => '', ttIsSoon: () => false, UI: { attr: esc }, orgCard: id => cards[id] ? { id } : null, userTypeOf: e => ({ id: cards[e.id] }) });
  vm.runInContext('_cal.brand=""', c);
  assert.deepEqual([...await c.calTasks()].map(t => t.id), ['c', 'd'], 'داخل القسم الواحد لا يظهر للرئيس التنفيذي');
  c.curRole = 'supervisor'; c.curUser = { id: 'mh' }; c._isAdmUser = () => true;
  const all = [...await c.calTasks()]; assert.equal(all.length, 5, 'مدير القسم يرى مهام فريقه');
  const g = [...c.calGroup(all)];
  assert.equal(g.length, 4, 'المهمة نفسها بطاقة واحدة');
  const row = c.calTaskRow(g.find(t => t.group));
  assert.ok(row.includes('اسم g1') && row.includes('اسم g2') && row.includes('data-id="a"') && row.includes('data-id="b"'), 'أسماء المسند إليهم، وكل اسم يفتح مهمته');
}
// ── صندوق المشرف لا يبقى من حساب سابق، ومخبأ المهام يفرغ عند الخروج ──
{
  let box = null;
  const host = { parentNode: { insertBefore(el) { box = el; el.remove = () => { box = null; }; } } };
  let fail = false;
  const c = ctx(['js/appstock.js'], { arC: (n, w) => n + ' ' + w, curRole: 'supervisor', curUser: { id: 's1', branches: [{ branchId: 'b1', name: 'أ' }] }, isAdminKind: () => false, supType: () => 'branch', uxHidden: () => false,
    document: { getElementById: id => id === 'sup-body' ? host : box && box.id === id ? box : null, createElement: () => ({ setAttribute() {} }) },
    fbGet: async () => { if (fail) throw new Error('offline'); return [{ id: 'o1', opsBranchId: 'b1', issues: [{ kind: 'item', item: 'x', state: 'oos' }] }]; } });
  await c.stkSupAlert(); assert.ok(box);
  fail = true; c.curUser = { id: 's2', branches: [{ branchId: 'b9', name: 'ب' }] }; await c.stkSupAlert();
  assert.equal(box, null, 'لا يبقى صندوق المشرف السابق');
  assert.ok(/function doLogout\(\)\{[^\n]*_tasksLoaded=false/.test(read('js/core.js')));
}
console.log('homebatch: التقويم والإصلاحات ناجحة');
