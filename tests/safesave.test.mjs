// الحفظ على أكثر من خطوة: نقل الفرع، ملاحظات المشرف، الدخل اليومي، أرشيف الشهر، صيانة المعدات.  node tests/safesave.test.mjs
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const rd = f => fs.readFileSync('js/' + f + '.js', 'utf8'), J = x => JSON.parse(JSON.stringify(x));
const fn = (f, ...ns) => ns.map(n => { const s = rd(f), i = s.search(new RegExp('^(async )?function ' + n + '\\(', 'm')); assert(i >= 0, f + ':' + n); const l = s.slice(i, s.indexOf('\n', i)); return l.endsWith('}') ? l : s.slice(i, s.indexOf('\n}', i) + 2); }).join('\n');
// خادم صغير: كل سجل معه وقت آخر تعديل، والحفظ المشترك يا كله يا لا شيء
function world(src, extra) {
  const el = {}, db = {}; let t = 0, n = 0;
  const c = { console: { ...console, warn() {} }, el, db, msgs: [], asks: [], yes: () => true, Date, Math, JSON, Object, String, Number, parseInt, setTimeout,
    document: { getElementById: i => el[i] || (el[i] = { value: '', style: {}, appendChild() {} }), querySelectorAll: () => [], querySelector: () => null, createElement: () => ({ style: {} }) },
    L: a => a, closeM() {}, fbToast() {}, _auId: () => 'x' + ++n, bizDate: () => '2027-01-01', fbInvalidate() {}, pre: null, post: null };
  c.window = c; c.alert = m => c.msgs.push(m); c.confirm = m => { c.asks.push(m); return c.yes(m); };
  c.put = (col, id, d) => { db[col + '/' + id] = { d: J({ ...(db[col + '/' + id] || {}).d, ...d }), updateTime: ++t }; };
  c.all = col => Object.keys(db).filter(k => k.startsWith(col + '/')).map(k => ({ id: k.split('/')[1], ...J(db[k].d) }));
  c.attRaw = async (col, id) => { const r = db[col + '/' + id]; return r ? { name: id, d: J(r.d), updateTime: r.updateTime } : null; };
  c._fbDoc = r => ({ id: r.name, ...J(r.d) }); c.attDoc = async (col, id) => { const r = await c.attRaw(col, id); return r && c._fbDoc(r); };
  c.fbKeep = (raw, k, add) => (raw.d[k] || []).concat(add); c._fvPlain = d => d;
  c.fbRaced = async (e, col, id, raw) => !!e.conflict;
  c.fbTx = async ws => { if (c.pre) await c.pre(ws); ws.forEach(w => { if (w.add && db[w.col + '/' + w.id]) throw Object.assign(new Error('موجود'), { conflict: true }); if (!w.add && (db[w.col + '/' + w.id] || {}).updateTime !== w.raw.updateTime) throw Object.assign(new Error('سبق'), { conflict: true }); }); ws.forEach(w => c.put(w.col, w.id, w.add || w.data)); if (c.post) await c.post(ws); };
  c.fbAdd = async (col, d) => { if (c.pre) await c.pre([{ col, add: d }]); const id = 'n' + ++n; c.put(col, id, d); return { name: 'x/' + id }; };
  c.fbUp = async (col, id, d) => { if (c.pre) await c.pre([{ col, id, data: d }]); c.put(col, id, d); };
  c.fbDel = async (col, id) => { delete db[col + '/' + id]; }; c.fbGet = async col => c.all(col);
  Object.assign(c, extra); vm.createContext(c); vm.runInContext(fn('core', 'fbEdit') + '\n' + src, c); return c;
}
const off = () => { throw new Error('انقطع الاتصال'); };

// ══ نقل الفرع: من الشاشتين ══
function move(how) {
  const c = world(rd('brmove'), { genBranchId: () => 'br_new', _isOvCopy: b => b.visitsOnly === true, openVisitSettings() {}, renderAdminBranchEvals() {} });
  c.emps = [{ id: 'A', name: 'أ', branches: [{ branchId: 'b1', name: 'فرع' }, { branchId: 'b2', name: 'ثاني' }] }, { id: 'B', name: 'ب', branches: [{ branchId: 'b1', name: 'فرع', visitsOnly: true }] }];
  c.emps.forEach(e => c.put('employees', e.id, { name: e.name, branches: e.branches }));
  c.put('visits2', 'v1', { branchId: 'b1', empId: 'A', date: '2027-01-01' }); c.put('visits2', 'v0', { branchId: 'b1', empId: 'A', date: '2026-12-31' });
  c.el.tbto = { value: 'B' }; c.el['tb-branch'] = { value: '0|A' }; c.el['tb-sup'] = { value: 'B' };
  c.go = () => how ? c.saveTransferBranch() : c.doTransferBranch('A', 0);
  c.own = () => c.all('employees').filter(e => e.branches.some(b => b.name === 'فرع' && !b.visitsOnly)).map(e => e.id).join(); return c;
}
for (const how of [0, 1]) {
  let c = move(how); await c.go();
  assert.equal(c.own(), 'B'); assert.equal(c.all('branchTransferLog').length, 1); assert.equal(c.all('branchTransferLog')[0].toEmpId, 'B');
  assert.deepEqual(c.all('visits2').map(v => v.empId), ['B', 'A'], 'الأقدم من يوم النقل يبقى'); assert.match(c.msgs[0], /^✓ تم نقل/);
  assert.equal(c.all('employees')[1].branches.length, 2, 'نسخة «زيارات فقط» تبقى'); assert.equal(c.emps[0].branches.length, 1);
  c = move(how); c.pre = ws => ws[0].col === 'employees' && off(); await c.go();
  assert.equal(c.own(), 'A', 'انقطع: يبقى عند القديم وحده'); assert.equal(c.emps[1].branches.length, 1); assert.match(c.msgs[0], /لم يُنقل الفرع/); assert.equal(c.el.fok.disabled, false); assert.equal(c.all('branchTransferLog').length, 0);
  c = move(how); c.post = () => { c.post = null; throw Object.assign(new Error('سبق'), { conflict: true }); }; await c.go(); // انحفظ وانقطع الرد
  assert.equal(c.own(), 'B'); assert.equal(c.all('employees')[1].branches.length, 2); assert.equal(c.all('branchTransferLog').length, 1); assert.match(c.msgs[0], /^✓/);
  // جهاز ثاني نقل الفرع بين القراءة والحفظ، وعند ب نسخة «زيارات فقط» منه: رفض، ولا سجل يتغير
  c = move(how); { let o = 1; c.pre = ws => { if (ws[0].col === 'employees' && o--) c.put('employees', 'A', { branches: [{ branchId: 'b2', name: 'ثاني' }] }); }; } await c.go();
  assert.match(c.msgs[0], /لم يُنقل الفرع.*من جهاز آخر/); assert.equal(c.all('visits2')[0].empId, 'A'); assert.equal(c.all('branchTransferLog').length, 0);
  // انحفظ ثم انقطع النت تماماً: الرسالة صادقة، والضغطة الثانية تكمل السجلات بدون تكرار
  c = move(how); { const raw = c.attRaw; c.post = () => { c.post = null; c.attRaw = off; off(); }; await c.go(); assert.match(c.msgs[0], /قبل التأكد/); assert.equal(c.all('visits2')[0].empId, 'A'); c.attRaw = raw; }
  await c.go(); assert.match(c.msgs[1], /^✓/); assert.equal(c.all('visits2')[0].empId, 'B'); assert.equal(c.all('branchTransferLog').length, 1); assert.equal(c.own(), 'B'); assert.equal(c.emps[0].branches.length, 1);
  c = move(how); let once = 1; c.pre = ws => { if (ws[0].col === 'employees' && once--) c.put('employees', 'A', { branches: [{ branchId: 'b1', name: 'فرع' }, { branchId: 'b2', name: 'ثاني' }, { branchId: 'b3', name: 'ثالث' }] }); }; await c.go();
  assert.deepEqual(c.all('employees')[0].branches.map(b => b.branchId), ['b2', 'b3'], 'تعديل جهاز ثاني ما يضيع');
  c = move(how); let k = 2; c.pre = ws => { if (ws[0].col === 'visits2' && k-- > 0) off(); }; await c.go(); assert.equal(c.asks.length, 2); assert.match(c.msgs[0], /^✓/); assert.equal(c.all('visits2')[0].empId, 'B');
  c = move(how); c.pre = ws => ws[0].col === 'visits2' && off(); c.yes = () => false; await c.go(); assert.match(c.msgs[0], /ما زالت باسم أ/); assert.doesNotMatch(c.msgs[0], /✓/);
}
for (const how of [0, 1]) { // انحفظ وانقطع النت، ثم رجّعه جهاز ثاني: النقل الجديد ينحفظ فعلاً. والضغط بدون نت ما يقول «لم يتغير شيء»
  const c = move(how), raw = c.attRaw; c.post = () => { c.post = null; c.attRaw = off; off(); }; await c.go(); await c.go(); assert.equal(c.msgs.length, 2); c.msgs.forEach(m => assert.match(m, /قبل التأكد/)); c.attRaw = raw;
  c.put('employees', 'A', { branches: [{ branchId: 'b1', name: 'فرع' }] }); c.put('employees', 'B', { branches: [] }); await c.go(); assert.match(c.msgs[2], /^✓/); assert.equal(c.own(), 'B'); assert.equal(c.all('branchTransferLog').length, 2); }
{ // عند ب الفرع مرتين (زيارات فقط ثم الأساسي): ينتقل اللي اختاره
  const c = move(1); await c.go(); c.emps.push({ id: 'C', name: 'ج', branches: [] }); c.put('employees', 'C', { name: 'ج', branches: [] }); c.el['tb-branch'].value = '1|B'; c.el['tb-sup'].value = 'C'; await c.go();
  assert.equal(c.own(), 'C'); assert.deepEqual(c.all('employees').find(e => e.id === 'B').branches.map(b => !!b.visitsOnly), [true]); }
{ const c = move(1); c.el['tb-sup'].value = 'A'; await c.go(); assert.equal(c.own(), 'A'); assert.equal(c.all('employees')[0].branches.length, 2); }

// ══ ملاحظات المشرف: فشل صورة ثم إعادة ══
{
  const c = world(fn('supnotes', 'saveAdminVisit'), { _avList: [], _avPhotos: ['p1', 'p2', 'p3'], _avPhotoCache: {}, _avDraft: null, _avShiftOf: () => 'm', renderSupNotes() {}, syncs: 0, _avBranches: [{ bid: 'b', branch: { name: 'فرع' }, emp: { id: 'A', name: 'أ' } }] });
  c._avSyncSupNotes = async () => { c.syncs = c._avList.filter(v => v.deduct).length; };
  Object.assign(c.el, { 'av-br': { value: '0' }, 'av-deduct': { checked: true }, 'av-note': { value: 'ملاحظة' } });
  let k = 0; c.pre = ws => { if (ws[0].col === 'adminVisitPhotos' && ++k === 2) off(); };
  await c.saveAdminVisit(); assert.match(c.msgs[0], /حُفظت الزيارة، ولم يكتمل حفظ الصور أو الخصم/); assert.equal(c.syncs, 1); c.el['av-note'].value = 'ملاحظة معدلة'; c._avPhotos = ['p2', 'p3']; await c.saveAdminVisit();
  const v = c.all('adminVisits'); assert.equal(v.length, 1, 'زيارة واحدة'); assert.equal(v[0].note, 'ملاحظة معدلة'); assert(v[0].createdAt);
  assert.deepEqual(c.all('adminVisitPhotos').map(p => [p.data, p.visitId === v[0].id]), [['p2', true], ['p3', true]]); assert.equal(c.syncs, 1, 'خصم واحد');
}
{ // الزيارة انحفظت وانقطع الرد، ثم عدّل الملاحظة وأعاد: زيارة وحدة
  const c = world(fn('supnotes', 'saveAdminVisit'), { _avList: [], _avPhotos: [], _avPhotoCache: {}, _avDraft: null, _avShiftOf: () => 'm', renderSupNotes() {}, _avSyncSupNotes: async () => {}, _avBranches: [{ bid: 'b', branch: { name: 'فرع' }, emp: { id: 'A', name: 'أ' } }] });
  Object.assign(c.el, { 'av-br': { value: '0' }, 'av-deduct': { checked: true }, 'av-note': { value: '1' } }); c.post = () => { c.post = null; off(); };
  await assert.rejects(c.saveAdminVisit()); c.el['av-note'].value = '2'; await c.saveAdminVisit(); assert.deepEqual(c.all('adminVisits').map(v => v.note), ['2']);
}
{ // غيّر المشرف قبل الإعادة، وفشل حفظ خصم القديم مرة: الصور تنرفع، والإعادة تصحح الاثنين
  const c = world(fn('supnotes', 'saveAdminVisit'), { _avList: [], _avPhotos: ['p'], _avPhotoCache: {}, _avDraft: null, _avShiftOf: () => 'm', renderSupNotes() {}, n: {}, bad: 0, _avBranches: ['A', 'B'].map(i => ({ bid: 'b' + i, branch: { name: 'ف' }, emp: { id: i, name: i } })) });
  c._avSyncSupNotes = async id => { if (id === 'A' && c.bad-- > 0) off(); c.n[id] = c._avList.filter(v => v.supId === id && v.deduct).length; };
  Object.assign(c.el, { 'av-br': { value: '0' }, 'av-deduct': { checked: true }, 'av-note': { value: '1' } }); let k = 1; c.pre = ws => { if (ws[0].col === 'adminVisitPhotos' && k-- > 0) off(); };
  await c.saveAdminVisit(); assert.equal(c.n.A, 1); c.el['av-br'].value = '1'; c.bad = 1; await c.saveAdminVisit(); assert.equal(c.all('adminVisitPhotos').length, 1); await c.saveAdminVisit();
  assert.deepEqual({ ...c.n }, { A: 0, B: 1 }); assert.equal(c.all('adminVisits').length, 1); assert.equal(c.all('adminVisitPhotos').length, 1);
}
// ══ الدخل اليومي ══
{
  const mk = () => { const c = world(fn('income', 'incSubmit'), { opsNow: () => ({ date: '2027-01-01' }), opsAddDays: () => '2026-12-30', incR2: v => v, incSum: () => 5, curBranch: { id: 'b', name: 'ف', shiftId: 's' }, attNowIso: () => 't', _opsNames: () => [], localStorage: { setItem() {} }, done: 0, _incCur: { photos: { foodics: ['f1'], cash: ['c1'], network: [] } } });
    c.opsCelebrate = () => c.done++; c.document.querySelectorAll = () => [{ value: '5', getAttribute: () => 'cash' }]; Object.assign(c.el, { 'ic-date': { value: '2027-01-01' }, 'ic-by': { value: 'م' } }); return c; };
  let c = mk(); c.put('incomeShifts', 'b_s_2027-01-01', { status: 'read', total: 99 }); const ad = c.attDoc; c.attDoc = off; await c.incSubmit();
  assert.equal(c.all('incomeShifts')[0].total, 99, 'ما ينستبدل بدون سؤال'); assert.equal(c.all('incomePhotos').length, 0); assert.match(c.msgs[0], /لم يُحفظ شيء/); assert.equal(c.el.fok.disabled, false);
  c.attDoc = ad; await c.incSubmit(); assert.equal(c.asks.length, 1); assert.equal(c.all('incomeShifts')[0].total, 5); assert.equal(c.done, 1);
  for (const sup of [0, 1]) { c = mk(); if (sup) { c.put('incomeShifts', 'b_s_2027-01-01', { status: 'approved' }); } let k = 1; c.pre = ws => { if (ws[0].col === 'incomeShifts' && k-- > 0) off(); };
    await c.incSubmit(); await c.incSubmit(); const P = c.all('incomePhotos'), S = c.all('incomeShifts').find(x => x.status === 'new');
    assert.equal(P.length, 2, 'الصورة ما تتكرر'); assert(P.every(p => p.shiftDoc === S.id)); assert.deepEqual(S.photos, { foodics: [P[0].id], cash: [P[1].id], network: [] }); assert.equal(c.all('incomeShifts').length, 1 + sup); }
}
// ══ أرشيف الشهر ══
{
  const R = ['rptEmpEvals', 'rptBranchEvals', 'rptDaily', 'rptVisits', 'rptHousing', 'rptWAIssues', 'rptBonus', 'rptWarehouse'], up = [];
  const c = world('var _gToken="t";' + rd('records').match(/^function _gdErr.*$/m)[0] + '\n' + fn('records', 'gdriveUpload', 'gdriveFindFolder', 'gdriveCreateFolder', 'gdriveGetOrCreate') + '\nvar _arcDone={};' + fn('records', 'runMonthlyArchive', 'startArchive'),
    { TextEncoder, TextDecoder, Uint8Array, encodeURIComponent, GDRIVE_ROOT: 'r', _monthName: m => 'ش' + m, getWarehouseSup: () => null, gdriveSignIn: cb => cb(), mlIsLocked: () => false, locked: 0, lines: [], mode: 'bad', setTimeout: () => 0 });
  R.forEach(r => c[r] = () => []); c.rptDaily = c.rptVisits = () => [['أ'], ['1']]; c.mlSet = async () => { c.locked++; };
  c.el['arc-log'] = { appendChild: d => c.lines.push(d.textContent) }; Object.assign(c.el, { 'arc-month': { value: '12' }, 'arc-year': { value: '2026' } });
  c.put('employees', 'A', { name: 'أ' });
  c.fetch = async (u, o) => { if (!/upload/.test(u)) return { status: 200, json: async () => o.method === 'POST' ? { id: 'f' } : { files: [] } }; const s = new TextDecoder().decode(o.body), nm = /"name":"([^"]+)"/.exec(s)[1];
    if (c.mode === 'x503') return { ok: false, status: 503, json: async () => ({}) }; if (c.mode === 'bad' || (c.mode === 'half' && /اليومية/.test(nm))) return { status: 401, json: async () => ({ error: { message: 'انتهى الدخول' } }) }; up.push(nm); return { status: 200, json: async () => ({ id: 'x' }) }; };
  await c.startArchive(); assert.equal(c.locked, 0); assert.equal(c.asks.length, 0, 'ما ينعرض القفل'); assert(c.lines.some(l => /لم يكتمل الأرشيف: رُفع 0 من 2/.test(l))); assert(c.lines.some(l => /أ: التقارير اليومية/.test(l))); assert(!c.lines.some(l => /بنجاح/.test(l))); assert.equal(c._gToken, null);
  c.mode = 'x503'; await c.startArchive(); assert.equal(c.asks.length, 0); c.mode = 'half'; await c.startArchive(); assert.equal(c.locked, 0); assert.equal(up.length, 1); c.mode = 'ok'; await c.startArchive(); assert.equal(up.length, 2, 'الإعادة ترفع الناقص فقط'); assert.equal(c.locked, 1); assert(c.lines.some(l => /بنجاح: 2 ملفاً/.test(l)));
  c.rptDaily = c.rptVisits = () => []; await c.startArchive(); assert.equal(c.locked, 1); assert(c.lines.some(l => /لا توجد بيانات في هذا الشهر/.test(l)));
}
// ══ المعدات: جوالان في نفس الوقت ══
{
  const c = world(fn('equipment', 'eqMaintRec', 'eqAddMaint', 'eqMaintSave', 'eqMove', 'eqPrevDone'), { eqToday: () => '2027-01-01', eqMe: () => 'A', eqMeName: () => 'أ', eqOpen() {}, eqRender() {}, _reqBranchInfo: id => ({ id, name: 'فرع ' + id, owner: 'B' }) });
  const card = { id: 'e', branchId: 'b1', branchName: 'ف1', maint: [], moves: [] }; c.eqGet = () => card; c.put('equipment', 'e', { branchId: 'b1', branchName: 'ف1', maint: [], moves: [] });
  c.put('equipment', 'e', { maint: [{ note: 'من جوال ثاني', at: 'z', by: 'B' }] }); c.el['eqx-n'] = { value: 'صيانتي' };
  await c.eqMaintSave('e'); let d = c.all('equipment')[0]; assert.deepEqual(d.maint.map(m => m.note), ['من جوال ثاني', 'صيانتي']); assert.equal(card.maint.length, 2);
  await new Promise(r => setTimeout(r, 5)); c.el['eqx-ok'] = {}; c.post = () => { c.post = null; off(); }; await c.eqMaintSave('e'); c.el['eqx-c'].value = '70'; await c.eqMaintSave('e'); assert.equal(c.all('equipment')[0].maint.length, 3, 'الإعادة ما تكرر'); assert.equal(c.all('equipment')[0].maint[2].cost, 70);
  const T = { id: 't1', source: { type: 'preventive', eqId: 'e' } }; await c.eqPrevDone(T); await c.eqPrevDone(T); assert.equal(c.all('equipment')[0].maint.filter(m => m.taskId === 't1').length, 1);
  c.msgs.length = 0; c.pre = off; await c.eqPrevDone({ ...T, id: 't2' }); assert.match(c.msgs[0], /تعذّر تسجيل الصيانة الوقائية/); c.pre = null;
  c.el['eqm-b'] = { value: 'b2' }; c.post = () => { c.post = null; off(); }; await c.eqMove('e'); await c.eqMove('e'); d = c.all('equipment')[0]; assert.equal(d.branchId, 'b2'); assert.equal(d.moves.length, 1); assert.equal(d.maint.length, 4);
  c.put('equipment', 'e', { branchId: 'b9', branchName: 'ف9' }); c.msgs.length = 0; c.el['eqm-b'] = { value: 'b3' }; c.el['eqm-ok'] = {}; await c.eqMove('e'); assert.equal(c.all('equipment')[0].branchId, 'b9'); assert.match(c.msgs[0], /نُقل الجهاز من جهاز آخر/);
}
console.log('الحفظ الآمن: كل الفحوصات نجحت');
