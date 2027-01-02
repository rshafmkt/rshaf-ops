import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc as _setDoc, updateDoc as _updateDoc, deleteDoc, getDoc, getDocs, addDoc as _addDoc, collection, query, where, orderBy, limit, writeBatch, serverTimestamp, Timestamp, deleteField } from 'firebase/firestore';
import fs from 'fs';
const env = await initializeTestEnvironment({ projectId: 'demo-rshaf', firestore: { rules: fs.readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080 } });
await env.clearFirestore();
// التطبيق يكتب كل سطر في السجل والتعليقات باسم صاحبه (by و byName). الاختبارات تكتب الأسطر مختصرة، وهنا تنختم باسم الحساب اللي يكتب.
// السطر القديم يبقى زي ما هو محفوظ، والمختلف عنه يبقى زي ما كتبه الاختبار (عشان تجارب المسح والتبديل تبقى حقيقية). raw: بدون ختم
const _who = new Map(), _ctx = env.authenticatedContext.bind(env);
env.authenticatedContext = (uid, tok) => { const c = _ctx(uid, tok), f = c.firestore.bind(c); let d; c.firestore = () => { d = d || f(); _who.set(d, uid); if (d._delegate) _who.set(d._delegate, uid); return d; }; return c; };
const _nz = x => x && typeof x === 'object' ? (({ by, byName, ...r }) => r)(x) : { v: x };
async function _seal(fsdb, ref, v) {
  const uid = _who.get(fsdb); if (!uid || !v || !['log', 'comments'].some(k => Array.isArray(v[k]) && v[k].length)) return v;
  const o = { ...v }; await env.withSecurityRulesDisabled(async c => { const d = c.firestore(), g = async p => (await getDoc(doc(d, p))).data() || {}; const ro = await g('roles/' + uid);
    const me = ro.role === 'supervisor' ? { by: ro.empId || '', byName: (await g('employees/' + ro.empId)).name || '' } : ro.role === 'staff' ? { by: ro.subId, byName: ro.name || '' } : { by: 'admin', byName: 'المدير العام' }, cur = ref.id && ref.path.split('/').length % 2 === 0 ? await g(ref.path) : {};
    for (const k of ['log', 'comments']) if (Array.isArray(o[k])) { const w = cur[k] || []; o[k] = o[k].map((x, i) => i < w.length ? (JSON.stringify(_nz(x)) === JSON.stringify(_nz(w[i])) ? w[i] : x) : x && x.by !== undefined ? { ...x, byName: x.byName || (x.by === me.by ? me.byName : '') } : { ..._nz(x), ...me }); } });
  return o;
}
const _at = (r, v) => _who.get(r.firestore) && /^(teamTasks\/?|tasks\/cor_)/.test(r.path) && v && v.createdAt === undefined ? { createdAt: new Date().toISOString(), ...v } : v; // التطبيق يكتب وقت الإنشاء دايماً
const setDoc = async (r, v, o) => { v = _at(r, await _seal(r.firestore, r, v)); return o ? _setDoc(r, v, o) : _setDoc(r, v); }, updateDoc = async (r, v) => _updateDoc(r, await _seal(r.firestore, r, v)), addDoc = async (r, v) => _addDoc(r, _at(r, await _seal(r.firestore, r, v)));
const raw = { set: _setDoc, up: _updateDoc, add: _addDoc };
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(); const S = (p, v) => setDoc(doc(d, p), v);
  await S('roles/U_super', { role: 'super' });
  await S('roles/U_a', { role: 'supervisor', empId: 'A' });       // مشرف فروع: تقييم موظفين + سكن
  await S('roles/U_b', { role: 'supervisor', empId: 'B' });       // مشرف بدون أقسام إضافية
  await S('roles/U_q', { role: 'supervisor', empId: 'Q' });       // مدير الجودة
  await S('roles/U_o', { role: 'supervisor', empId: 'O' });       // مدير التشغيل
  await S('roles/U_br', { role: 'branch', branchId: 'BR1' });
  await S('roles/U_brP', { role: 'branch', branchId: 'BR1', paused: 'yes' }); // شفت موقوف مؤقتاً
  await S('roles/U_st', { role: 'staff', subId: 'S1', supervisorId: 'A' });
  await S('roles/U_stB', { role: 'staff', subId: 'S2', supervisorId: 'B' });
  await S('employees/A', { name: 'a', modules: ['emp_rating', 'housing'], supType: 'branch' });
  await S('employees/B', { name: 'b', modules: [] });
  await S('employees/Q', { name: 'q', modules: [], supType: 'quality' });
  await S('employees/O', { name: 'o', modules: [], opsMgr: true });
  await S('subEmployees/S1', { name: 's1', supervisorId: 'A', healthCertExpiry: '2026-01-01' });
  await S('subEmployees/S2', { name: 's2', supervisorId: 'B' });
  await S('tasks/T1', { empId: 'A', title: 't', status: 'pending' });
  await S('tasks/T2', { empId: 'B', title: 't', status: 'pending' });
  await S('visits2/VA', { empId: 'A', date: '2026-12-14' });
  await S('visits2/VB', { empId: 'B', date: '2026-12-14' });
  await S('dailyReports/RA', { empId: 'A', date: '2026-12-14' });
  await S('branchEvals/EA', { supervisorId: 'A' });
  await S('branchEvals/EB', { supervisorId: 'B' });
  await S('attLeaves/L1', { subId: 'S1', status: 'pending' });
  await S('attLeaves/L2', { subId: 'S2', status: 'pending' });
  await S('attDevices/U_st', { cred: 'x' });
  await S('attDevices/U_stB', { cred: 'x' });
  await S('leaveRequests/LR1', { subId: 'S1', requestedBy: 'O', status: 'pending' });
  await S('appConfig/main', { x: 1, shiftPin10: { U_br: true, U_brP: true, U_br2: true, U_OR: true, P_b: true, U_zAM: true, U_zAL: true } }); // حسابات الشفتات بالكلمة الحالية (10 أرقام)
  await S('badgeSeen/BA', { userId: 'A', section: 'tasks' });
  await S('requests/R1', { status: 'in_progress', requesterId: 'A', branchId: 'BR1', executor: { who: 'B' }, chain: [], step: 0 });
  await S('roles/U_m', { role: 'supervisor', empId: 'M' });
  await S('roles/U_acc', { role: 'supervisor', empId: 'C' });
  await S('roles/U_acch', { role: 'supervisor', empId: 'CH' });
  await S('roles/U_mh', { role: 'supervisor', empId: 'MH' });
  await S('employees/M', { name: 'm', modules: [], supType: 'admin', userType: 'mkt' });
  await S('employees/C', { name: 'c', modules: ['income'], supType: 'admin', userType: 'acc' });
  await S('employees/CH', { name: 'ch', modules: [], supType: 'admin', userType: 'acc', deptHead: true });
  await S('employees/MH', { name: 'mh', modules: [], supType: 'admin', userType: 'mkt', deptHead: true });
  await S('requests/D1', { status: 'in_progress', requesterId: 'M', fromDept: 'mkt', toDept: 'acc', executor: { who: 'dept:acc' }, chain: [] });
});
const db = u => env.authenticatedContext(u).firestore();
const m = db('U_m'), acc = db('U_acc'), acch = db('U_acch'), mh = db('U_mh');
const brP = db('U_brP'), sup = db('U_super'), a = db('U_a'), b = db('U_b'), q = db('U_q'), o = db('U_o'), br = db('U_br'), anon = env.unauthenticatedContext().firestore();
let pass = 0, fail = 0; const R = [];
async function t(name, p, ok) { try { await (ok ? assertSucceeds(p) : assertFails(p)); pass++; R.push('✓ ' + name); } catch (e) { fail++; R.push('✗ ' + name + ' :: ' + (e.message || e).slice(0, 200)); } }
const D = (x, p) => doc(x, p);
// ── إعدادات ومحتوى المدير العام: المشرف ممنوع ──
for (const c of ['appConfig/main', 'employees/A', 'opsLists/L', 'opsSchedules/S', 'opsRefs/R', 'opsCalendar/C', 'attGeo/G', 'salesTargets/X', 'salesActual/X', 'bonusData/X', 'bonusSettings/X', 'labSettings/X', 'warehouseSettings/X', 'reqConfig/main', 'formDefs/F', 'adminVisits/X', 'waRecords/X', 'waGroups/X', 'empIssues/X', 'visitExemptions/X', 'branchTransferLog/X', 'subTransferLog/X', 'opsAlerts/X', 'unknownCollection/X'])
  await t('مشرف ما يكتب في ' + c, setDoc(D(a, c), { hack: 1 }, { merge: true }), false);
await t('مشرف ما يضيف لنفسه أقسام (employees)', updateDoc(D(a, 'employees/A'), { modules: ['emp_rating', 'housing', 'income'] }), false);
await t('مشرف ما يخلي نفسه مدير تشغيل', updateDoc(D(b, 'employees/B'), { opsMgr: true }), false);
await t('المدير العام يكتب appConfig', setDoc(D(sup, 'appConfig/main'), { y: 2 }, { merge: true }), true);
await t('المدير العام يكتب employees', updateDoc(D(sup, 'employees/B'), { modules: ['lab'] }), true);
await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'employees/B'), { modules: [] }));
await t('المدير العام يضيف مهمة', setDoc(D(sup, 'tasks/T9'), { empId: 'B', title: 'x' }), true);
await t('المدير العام يحذف سجل واتساب', deleteDoc(D(sup, 'waRecords/X')), true);
await t('بدون دخول ما يكتب', setDoc(D(anon, 'visits2/X'), { empId: 'A' }), false);
await t('حساب فرع ما يكتب زيارات', setDoc(D(br, 'visits2/X'), { empId: 'A' }), false);
// ── أقسام بالدور والقسم ──
await t('A (عنده تقييم موظفين) يقيّم موظف', addDoc(collection(a, 'empEvals'), { supervisorId: 'A', total: 5 }), true);
await t('B (ما عنده القسم) ما يقيّم موظف', addDoc(collection(b, 'empEvals'), { supervisorId: 'B', total: 5 }), false);
await t('A ما يسجّل تقييم باسم غيره', addDoc(collection(a, 'empEvals'), { supervisorId: 'B' }), false);
await t('مدير الجودة يقيّم موظف', addDoc(collection(q, 'empEvals'), { supervisorId: 'Q' }), true);
await t('مدير الجودة يقيّم فرع', addDoc(collection(q, 'branchEvals'), { supervisorId: 'Q' }), true);
await t('A (بدون تقييم الفروع) ما يقيّم فرع', addDoc(collection(a, 'branchEvals'), { supervisorId: 'A' }), false);
await t('A (عنده السكن) يقيّم سكن', addDoc(collection(a, 'housingEvals'), { supervisorId: 'A' }), true);
await t('B ما يقيّم سكن', addDoc(collection(b, 'housingEvals'), { supervisorId: 'B' }), false);
await t('A (بدون المستودع) ما يقيّم مستودع', addDoc(collection(a, 'warehouseEvals'), { supervisorId: 'A' }), false);
await t('ما يعدّل تقييم محفوظ', updateDoc(D(a, 'branchEvals/EA'), { total: 99 }), false);
await t('يحذف تقييم الفرع حقه مع زيارته', deleteDoc(D(a, 'branchEvals/EA')), true);
await t('ما يحذف تقييم فرع لغيره', deleteDoc(D(a, 'branchEvals/EB')), false);
await t('أي مشرف يعبّي نموذج إضافي باسمه', addDoc(collection(b, 'customEvals'), { supervisorId: 'B' }), true);
await t('نسخة PDF للتقييم', addDoc(collection(a, 'empEvalPDFs'), { type: 'emp_eval' }), true);
// ── سجلاته هو ──
await t('A يضيف زيارته', addDoc(collection(a, 'visits2'), { empId: 'A', date: '2026-12-14' }), true);
await t('A ما يضيف زيارة باسم B', addDoc(collection(a, 'visits2'), { empId: 'B' }), false);
{ // حفظ زيارات يوم: إضافة وحذف وملاحظة في عملية وحدة
  const S = (p, v) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), p), v));
  for (let i = 0; i < 10; i++) await S('visits2/VD' + i, { empId: 'A', date: '2026-12-14', time: 'morning' });
  await S('visits2/VN', { empId: 'A', date: '2026-12-14', note: '' });
  const day = (o = {}) => { const w = writeBatch(a); for (let i = 0; i < 20; i++) w.set(D(a, 'visits2/VN' + (o.k || '') + i), { empId: i === 19 && o.other ? 'B' : 'A', date: i % 2 ? '2026-12-13' : '2026-12-14' }); for (let i = 0; i < 10; i++) w.delete(D(a, 'visits2/' + (i === 9 && o.del ? 'VB' : 'VD' + i))); w.update(D(a, 'visits2/VN'), { note: 'x' }); return w.commit(); };
  await t('زيارات يوم سوا: زيارة باسم B توقف الكل', day({ other: 1 }), false);
  await t('زيارات يوم سوا: حذف زيارة B يوقف الكل', day({ del: 1 }), false);
  await t('زيارات يوم سوا: وما انحذف شي', getDoc(D(a, 'visits2/VD0')).then(x => { if (!x.exists()) throw 1; }), true);
  await t('زيارات يوم سوا: 20 إضافة و10 حذف تنحفظ', day(), true);
}
await t('A يحذف زيارته', deleteDoc(D(a, 'visits2/VA')), true);
await t('A ما يحذف زيارة B', deleteDoc(D(a, 'visits2/VB')), false);
await t('A يحفظ تقريره اليومي', addDoc(collection(a, 'dailyReports'), { empId: 'A', date: '2026-12-14', isReport: true }), true);
await t('A يعدّل تقريره', updateDoc(D(a, 'dailyReports/RA'), { generalNote: 'x' }), true);
await t('B ما يعدّل تقرير A', updateDoc(D(b, 'dailyReports/RA'), { generalNote: 'x' }), false);
await t('A ما ينقل تقريره لغيره', updateDoc(D(a, 'dailyReports/RA'), { empId: 'B' }), false);
await t('A يطلب إعفاء لنفسه', addDoc(collection(a, 'exemptRequests'), { empId: 'A', status: 'pending' }), true);
await t('A ما يعتمد إعفاء لنفسه', addDoc(collection(a, 'exemptRequests'), { empId: 'A', status: 'approved' }), false);
await t('A ما يعتمد مهمته بنفسه (done) — الإضافة 4', updateDoc(D(a, 'tasks/T1'), { status: 'done', completedNote: 'تم' }), false);
await t('A ما يعدّل مهمة B', updateDoc(D(a, 'tasks/T2'), { status: 'done' }), false);
await t('A ما يضيف مهام عادية', setDoc(D(a, 'tasks/T8'), { empId: 'A', title: 'x' }), false);
await t('A ما يحذف مهمته', deleteDoc(D(a, 'tasks/T1')), false);
await t('مهمة شهادة بدون طلب حقيقي ما تنفتح', setDoc(D(a, 'tasks/reqtask_R1'), { empId: 'B', createdBy: 'system', status: 'pending' }), false);
await t('مرفق مهمة تجديد شهادة', setDoc(D(a, 'taskFiles/reqtask_R1'), { name: 'f' }), true);
await t('آخر مشاهدة لنفسه', addDoc(collection(a, 'badgeSeen'), { userId: 'A', section: 'tasks' }), true);
await t('ما يكتب آخر مشاهدة لغيره', addDoc(collection(a, 'badgeSeen'), { userId: 'B', section: 'tasks' }), false);
await t('يحدّث آخر مشاهدته', updateDoc(D(a, 'badgeSeen/BA'), { ts: 'x' }), true);
// ── التراخيص والطلبات (لكل المشرفين) ──
await t('مشرف يضيف ترخيص', addDoc(collection(b, 'branchLicenses'), { branchId: 'x' }), true);
await t('مشرف يرفع طلب', addDoc(collection(b, 'requests'), { status: 'in_progress', requesterId: 'B', chain: [], executor: { who: 'admin' } }), true);
await t('مشرف يحدّث طلب', updateDoc(D(b, 'requests/R1'), { seenAt: 'x' }), true);
await t('مشرف ما يحذف طلب', deleteDoc(D(b, 'requests/R1')), false);
await t('مشرف يرفع صورة طلب', addDoc(collection(b, 'requestPhotos'), { reqId: 'R1' }), true);
// ── طلبات الأقسام ──
await t('التسويق يرفع طلب لقسم المحاسبة باسمه', addDoc(collection(m, 'requests'), { requesterId: 'M', fromDept: 'mkt', toDept: 'acc', status: 'in_progress', executor: { who: 'dept:acc' }, chain: [] }), true);
await t('ما يرفع طلب قسم باسم غيره', addDoc(collection(m, 'requests'), { requesterId: 'C', toDept: 'acc' }), false);
await t('موظف المحاسبة (القسم المستلم) ينفّذ', updateDoc(D(acc, 'requests/D1'), { status: 'done' }), true);
await t('رافع الطلب يعلّق', updateDoc(D(m, 'requests/D1'), { comments: ['x'] }), true);
const addCmt = (d, x) => getDoc(D(d, 'requests/D1')).then(r => updateDoc(D(d, 'requests/D1'), { comments: [...(r.data().comments || []), x] }));
await t('مدير قسم التسويق (القسم الرافع) يتابع', addCmt(mh, 'y'), true);
await t('مدير المحاسبة يتابع', addCmt(acch, 'z'), true);
await t('84-7: ما يبدّل تعليق غيره', updateDoc(D(acch, 'requests/D1'), { comments: ['مزوّر', 'z', 'q'] }), false);
await t('84-7: ولا يمسح التعليقات', updateDoc(D(acch, 'requests/D1'), { comments: [] }), false);
await t('مشرف فروع من قسم ثاني ما يعدّل طلب قسم', updateDoc(D(a, 'requests/D1'), { status: 'closed' }), false);
await t('ما يقدر يحوّل الطلب لقسم ثاني', updateDoc(D(acc, 'requests/D1'), { toDept: 'branch' }), false);
await t('ما يقدر يحوّل طلب فرع لطلب قسم', updateDoc(D(b, 'requests/R1'), { toDept: 'acc' }), false);
await t('طلب الفرع العادي يتحدّث زي قبل', updateDoc(D(b, 'requests/R1'), { workAt: 'x' }), true);
// ── الموظفين الفرعيين ──
await t('A يعدّل بيانات موظفه', updateDoc(D(a, 'subEmployees/S1'), { phone: '1' }), true);
await t('A ما يعدّل موظف B', updateDoc(D(a, 'subEmployees/S2'), { phone: '1' }), false);
await t('A ما ينقل موظفه لمشرف ثاني', updateDoc(D(a, 'subEmployees/S1'), { supervisorId: 'B' }), false);
await t('A ما يضيف موظف فرعي', setDoc(D(a, 'subEmployees/S9'), { supervisorId: 'A' }), false);
await t('A ما يحذف موظف فرعي', deleteDoc(D(a, 'subEmployees/S1')), false);
await t('86-7: شهادة موظف غيره ممنوعة', updateDoc(D(a, 'subEmployees/S2'), { healthCertExpiry: '2027-12-01', healthCertNo: '9' }), false);
await t('86-7: شهادة موظفه هو تمر', updateDoc(D(b, 'subEmployees/S2'), { healthCertExpiry: '2027-12-01', healthCertNo: '9' }), true);
await t('مدير التشغيل ما يسجّل إجازة بدون طلب معتمد (يرفعها، والمدير العام يعتمد)', updateDoc(D(o, 'subEmployees/S2'), { leaveStart: '2026-12-20', leaveEnd: '2026-12-25', leaves: [{ start: '2026-12-20', end: '2026-12-25' }] }), false);
await t('مدير التشغيل ما يعدّل باقي البيانات', updateDoc(D(o, 'subEmployees/S2'), { phone: '1' }), false);
await t('مشرف عادي ما يسجّل إجازة لموظف غيره', updateDoc(D(a, 'subEmployees/S2'), { leaveStart: '2026-12-21' }), false);
await t('مدير التشغيل يرفع طلب إجازة', addDoc(collection(o, 'leaveRequests'), { requestedBy: 'O', status: 'pending' }), true);
await t('مدير التشغيل يعتمد الطلب', updateDoc(D(o, 'leaveRequests/LR1'), { status: 'approved' }), true);
await t('مشرف عادي ما يعتمد طلب إجازة', updateDoc(D(a, 'leaveRequests/LR1'), { status: 'approved' }), false);
// ── الحضور ──
await t('A يوافق على إجازة حضور لموظفه', updateDoc(D(a, 'attLeaves/L1'), { status: 'approved', decidedBy: 'a', decidedAt: 'x' }), true);
await t('A ما يوافق على إجازة موظف B', updateDoc(D(a, 'attLeaves/L2'), { status: 'approved', decidedBy: 'a', decidedAt: 'x' }), false);
await t('A يفك ربط جوال موظفه', deleteDoc(D(a, 'attDevices/U_st')), true);
await t('A ما يفك ربط جوال موظف B', deleteDoc(D(a, 'attDevices/U_stB')), false);
await t('A يفك ربط جوال حساب انحذف', deleteDoc(D(a, 'attDevices/U_gone')), true);
await t('A يضيف حساب حضور لموظفه (قاعدة قديمة)', setDoc(D(a, 'roles/U_new'), { role: 'staff', subId: 'S1', supervisorId: 'A' }), true);
await t('A ما يضيف حساب مشرف', setDoc(D(a, 'roles/U_new2'), { role: 'supervisor', empId: 'A' }), false);
// ── إيقاف شفت مؤقتاً ──
await t('يوزر الشفت يقرا القوائم', getDoc(D(br, 'opsLists/L')), true);
await t('يوزر الشفت الموقوف ما يقرا القوائم', getDoc(D(brP, 'opsLists/L')), false);
await t('يوزر الشفت الموقوف ما يقرا التقويم', getDoc(D(brP, 'opsCalendar/C')), false);
await t('يوزر الشفت الموقوف يقرا صلاحيته (عشان الرسالة)', getDoc(D(brP, 'roles/U_brP')), true);
// ── القراءة ما تغيّرت ──
await t('المشرف يقرا الإعدادات', getDoc(D(a, 'appConfig/main')), true);
await t('المشرف يقرا الموظفين', getDoc(D(b, 'employees/A')), true);
await t('المشرف ما يقرا الدخل', getDoc(D(b, 'incomeShifts/x')), false);
// ── مهام الفريق ──
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(); const S = (p, v) => setDoc(doc(d, p), v);
  await S('roles/U_t1', { role: 'supervisor', empId: 'T1' });
  await S('roles/U_th', { role: 'supervisor', empId: 'TH' });
  await S('roles/U_t2', { role: 'supervisor', empId: 'T2' });
  await S('employees/T1', { name: 't1', modules: ['team_tasks'], supType: 'admin', userType: 'mkt' });
  await S('employees/TH', { name: 'th', modules: ['team_tasks'], supType: 'admin', userType: 'mkt', deptHead: true });
  await S('employees/T2', { name: 't2', modules: [], supType: 'admin', userType: 'mkt' });
  await S('teamTasks/K1', { dept: 'mkt', assigneeId: 'T1', status: 'new', seen: false, createdBy: 'TH', title: 'x' });
  await S('teamTasks/K2', { dept: 'mkt', assigneeId: 'T1', status: 'review', createdBy: 'TH', title: 'x' });
  await S('teamTasks/K3', { dept: 'acc', assigneeId: 'C', status: 'new', createdBy: 'CH', title: 'x' });
  await S('teamTasks/K4', { dept: 'mkt', assigneeId: 'TH', status: 'review', createdBy: 'TH', title: 'x' });
});
const t1 = db('U_t1'), th = db('U_th'), t2 = db('U_t2');
await t('مدير قسم التسويق يضيف مهمة لقسمه', setDoc(D(th, 'teamTasks/N1'), { dept: 'mkt', assigneeId: 'T1', status: 'new', createdBy: 'TH' }), true);
await t('مدير القسم ما يضيف مهمة لقسم ثاني', setDoc(D(th, 'teamTasks/N2'), { dept: 'acc', assigneeId: 'C', status: 'new', createdBy: 'TH' }), false);
await t('مدير القسم ما يضيف مهمة مكتملة', setDoc(D(th, 'teamTasks/N3'), { dept: 'mkt', assigneeId: 'T1', status: 'done', createdBy: 'TH' }), false);
await t('مدير القسم ما يضيف باسم غيره', setDoc(D(th, 'teamTasks/N4'), { dept: 'mkt', assigneeId: 'T1', status: 'new', createdBy: 'T1' }), false);
await t('موظف (مو مدير قسم) ما يضيف مهمة', setDoc(D(t1, 'teamTasks/N5'), { dept: 'mkt', assigneeId: 'T1', status: 'new', createdBy: 'T1' }), false);
// الهيكلة: كل مدير قسم يوجّه اللي تحته، حتى بدون ما ينضاف له قسم «مهام الفريق»
await t('مدير أي قسم يضيف لموظف قسمه', setDoc(D(acch, 'teamTasks/N6'), { dept: 'acc', assigneeId: 'C', status: 'new', createdBy: 'CH' }), true);
await t('مدير القسم ما يسند لموظف قسم ثاني', setDoc(D(acch, 'teamTasks/N7'), { dept: 'acc', assigneeId: 'T1', status: 'new', createdBy: 'CH' }), false);
await t('المسؤول يعلّم المهمة مقروءة', updateDoc(D(t1, 'teamTasks/K1'), { seen: true }), true);
await t('المسؤول يبدأ المهمة', updateDoc(D(t1, 'teamTasks/K1'), { status: 'doing', log: [{ act: 'start' }] }), true);
await t('المسؤول ما يرسلها للمراجعة بدون اسمه', updateDoc(D(t1, 'teamTasks/K1'), { status: 'review', workLinks: ['https://x'], submittedAt: 'z' }), false);
await t('المسؤول يرسلها للمراجعة باسمه', updateDoc(D(t1, 'teamTasks/K1'), { status: 'review', workLinks: ['https://x'], submittedAt: 'z', submittedBy: 'T1' }), true);
await t('المسؤول ما يعتمد مهمته', updateDoc(D(t1, 'teamTasks/K2'), { status: 'done' }), false);
await t('المسؤول ما يغيّر الموعد', updateDoc(D(t1, 'teamTasks/K2'), { due: '2030-01-01T00:00' }), false);
await t('المسؤول ما ينقل المهمة لغيره', updateDoc(D(t1, 'teamTasks/K2'), { assigneeId: 'T2' }), false);
await t('موظف ثاني ما يعدّل مهمة غيره', updateDoc(D(t2, 'teamTasks/K2'), { seen: true }), false);
await t('مدير القسم يرجّعها للتعديل', updateDoc(D(th, 'teamTasks/K2'), { status: 'fix', log: [] }), true);
await t('86-1: مدير القسم يضيف سطر في السجل', updateDoc(D(th, 'teamTasks/K2'), { log: [{ act: 'a' }] }), true);
await t('86-1: وما يمسح السجل', updateDoc(D(th, 'teamTasks/K2'), { log: [] }), false);
await t('86-1: وما يغيّر سطر قديم', updateDoc(D(th, 'teamTasks/K2'), { log: [{ act: 'b' }, { act: 'c' }] }), false);
await t('مدير القسم يعتمد ويقفل', updateDoc(D(th, 'teamTasks/K2'), { status: 'done', doneAt: 'z' }), true);
await t('مدير القسم ما يعتمد مهمته هو', updateDoc(D(th, 'teamTasks/K4'), { status: 'done' }), false);
await t('مدير القسم ما ينقل المهمة لقسم ثاني', updateDoc(D(th, 'teamTasks/K2'), { dept: 'acc' }), false);
await t('مدير القسم ما يعدّل مهام قسم ثاني', updateDoc(D(th, 'teamTasks/K3'), { title: 'y' }), false);
await t('الموظف ما يحذف مهمة', deleteDoc(D(t1, 'teamTasks/K1')), false);
await t('مدير القسم يحذف مهمة قسمه', deleteDoc(D(th, 'teamTasks/N1')), true);
await t('المدير العام يضيف ويعتمد أي مهمة', setDoc(D(sup, 'teamTasks/K3'), { status: 'done' }, { merge: true }), true);
await t('المسؤول يرفق ملف باسمه', addDoc(collection(t1, 'teamTaskFiles'), { taskId: 'K1', by: 'T1', kind: 'work' }), true);
await t('ما يرفق ملف باسم غيره', addDoc(collection(t1, 'teamTaskFiles'), { taskId: 'K1', by: 'TH' }), false);
await t('بدون القسم ما يرفق ملف', addDoc(collection(t2, 'teamTaskFiles'), { taskId: 'K1', by: 'T2' }), false);
// ── نسخة 107: موظف القسم الإداري يسند لزميله في القسم، ومدير القسم يشوفها ──
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(); const S = (p, v) => setDoc(doc(d, p), v);
  await S('employees/T3', { name: 't3', modules: [], supType: 'admin', userType: 'mkt', deleted: true });
  await S('teamTasks/P0', { dept: 'mkt', assigneeId: 'T2', status: 'new', seen: false, createdBy: 'T1', createdByName: 't1', title: 'x' });
});
const PT = (x) => ({ title: 'بوست', brand: '', assigneeId: 'T2', assigneeName: 't2', dept: 'mkt', due: '2030-01-03T17:00', details: '', links: [], status: 'new', seen: false, createdBy: 'T1', createdByName: 't1', log: [{ act: 'create' }], ...x });
await t('107-1 موظف التسويق يسند مهمة لزميله', setDoc(D(t1, 'teamTasks/P1'), PT()), true);
await t('107-2 وما يسندها لمدير القسم', setDoc(D(t1, 'teamTasks/P2'), PT({ assigneeId: 'TH', assigneeName: 'th' })), false);
await t('107-3 ولا لموظف قسم ثاني', setDoc(D(t1, 'teamTasks/P3'), PT({ assigneeId: 'C', assigneeName: 'c' })), false);
await t('107-4 ولا لزميل محذوف', setDoc(D(t1, 'teamTasks/P4'), PT({ assigneeId: 'T3', assigneeName: 't3' })), false);
await t('107-5 ولا باسم قسم ثاني', setDoc(D(t1, 'teamTasks/P5'), PT({ dept: 'acc' })), false);
await t('107-6 ولا باسم زميله', setDoc(D(t1, 'teamTasks/P6'), PT({ createdBy: 'T2', createdByName: 't2' })), false);
await t('107-7 ولا مكتملة أو للمراجعة', setDoc(D(t1, 'teamTasks/P7'), PT({ status: 'review' })), false);
await t('107-8 ولا بحقل زيادة', setDoc(D(t1, 'teamTasks/P8'), PT({ submittedBy: 'T2' })), false);
await t('107-9 ولا لنفسه', setDoc(D(t1, 'teamTasks/P9'), PT({ assigneeId: 'T1', assigneeName: 't1' })), false);
await t('107-10 مشرف الفروع ما يسند مهام الفريق', setDoc(D(db('U_a'), 'teamTasks/P10'), PT({ createdBy: 'A', createdByName: 'a' })), false);
await t('107-11 اللي أسندها يقراها', getDoc(D(t1, 'teamTasks/P0')), true);
await t('107-12 واللي أسندها يقراها (استعلام)', getDocs(query(collection(t1, 'teamTasks'), where('createdBy', '==', 'T1'))), true);
await t('107-13 مدير القسم يشوفها مع مهام قسمه', getDoc(D(th, 'teamTasks/P0')), true);
await t('107-14 المسؤول يشوفها ويبدأها', updateDoc(D(t2, 'teamTasks/P0'), { status: 'doing', log: [{ act: 'start' }] }), true);
await t('107-15 اللي أسندها ما يعدّلها', updateDoc(D(t1, 'teamTasks/P0'), { due: '2030-02-01T17:00' }), false);
await t('107-16 ولا يحذفها بعد بدء التنفيذ', deleteDoc(D(t1, 'teamTasks/P0')), false);
await t('107-17 ولا يعتمدها', updateDoc(D(t1, 'teamTasks/P0'), { status: 'done' }), false);
await t('107-18 اللي أسندها يرفق ملف المهمة باسمه', addDoc(collection(t1, 'teamTaskFiles'), { taskId: 'P0', by: 'T1', kind: 'brief' }), true);
await t('107-19 مدير القسم يرجّعها للتعديل بعد تسليمها', (async () => { await env.withSecurityRulesDisabled(async c => { await _updateDoc(doc(c.firestore(), 'teamTasks/P0'), { status: 'review', submittedBy: 'T2' }); }); return updateDoc(D(th, 'teamTasks/P0'), { status: 'fix', log: [{ act: 'start' }, { act: 'fix' }] }); })(), true);
// ── نسخة 110: اللي أسندها يعدّلها وهي «جديدة» بس ──
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(); const S = (p, v) => setDoc(doc(d, p), v);
  const q = (id, x) => S('teamTasks/' + id, { dept: 'mkt', assigneeId: 'T2', assigneeName: 't2', status: 'new', seen: true, createdBy: 'T1', createdByName: 't1', title: 'x', due: '2030-01-03T17:00', log: [{ act: 'create' }], ...x });
  await S('employees/T4', { name: 't4', modules: [], supType: 'admin', userType: 'mkt' });
  await q('Q1'); await q('Q2', { status: 'doing' }); await q('Q3', { createdBy: 'TH', createdByName: 'th' }); await q('Q4', { assigneeId: 'T1', assigneeName: 't1' }); await q('Q5', { dept: 'acc' });
  for (const s of ['review', 'fix', 'done']) await q('Q_' + s, { status: s });
});
const QL = [{ act: 'create' }, { act: 'edit', by: 'T1', byName: 't1' }], QE = (x) => ({ title: 'y', due: '2030-02-01T17:00', details: 'd', links: [], brand: '', dept: 'mkt', assigneeId: 'T2', assigneeName: 't2', seen: false, updatedAt: 'n', log: QL, ...x });
const Q = (n, id, x, ok, w) => t('110-' + n, updateDoc(D(w || t1, 'teamTasks/' + id), QE(x)), ok);
await Q('1 بدون سطر في السجل ما ينحفظ', 'Q1', { log: [{ act: 'create' }] }, false);
await Q('2 ولا بسطر باسم غيره', 'Q1', { log: [{ act: 'create' }, { act: 'edit', by: 'TH', byName: 'th' }] }, false);
await Q('3 ولا يغيّر الحالة', 'Q1', { status: 'done' }, false);
await Q('4 ولا يبدأها عن المسؤول', 'Q1', { status: 'doing' }, false);
await Q('5 ولا ينقلها لمدير القسم', 'Q1', { assigneeId: 'TH', assigneeName: 'th' }, false);
await Q('6 ولا لقسم ثاني', 'Q1', { assigneeId: 'C', assigneeName: 'c' }, false);
await Q('7 ولا لنفسه', 'Q1', { assigneeId: 'T1', assigneeName: 't1' }, false);
await Q('8 ولا لزميل محذوف', 'Q1', { assigneeId: 'T3', assigneeName: 't3' }, false);
await Q('9 ولا يغيّر صاحبها', 'Q1', { createdBy: 'T2' }, false);
await Q('10 ولا قسمها', 'Q1', { dept: 'acc' }, false);
await Q('11 ولا بحقل زيادة', 'Q1', { workLinks: ['https://x.co'] }, false);
await Q('12 ولا تبقى مقروءة عند المسؤول', 'Q1', { seen: true }, false);
await Q('13 المسؤول ما يعدّل تفاصيلها', 'Q1', { log: [{ act: 'create' }, { act: 'edit', by: 'T2', byName: 't2' }] }, false, t2);
await Q('14 حساب بدون دخول ما يعدّلها', 'Q1', {}, false, env.unauthenticatedContext().firestore());
await Q('15 اللي أسندها يعدّلها وهي جديدة', 'Q1', {}, true);
await Q('16 وينقلها لزميل ثاني في قسمه', 'Q1', { assigneeId: 'T4', assigneeName: 't4', log: [...QL, QL[1]] }, true);
await Q('17 بعد بدء التنفيذ ما يعدّلها', 'Q2', {}, false);
for (const s of ['review', 'fix', 'done']) await Q('18 ولا وهي ' + s, 'Q_' + s, {}, false);
await Q('19 ولا مهمة أضافها غيره', 'Q3', {}, false);
await Q('20 ولا مهمة انتقلت له', 'Q4', {}, false);
await Q('21 ولا مهمة باسم قسم ثاني', 'Q5', { dept: 'acc' }, false);
await t('110-21ب ولا مهمة أخذها مدير القسم', (async () => { await env.withSecurityRulesDisabled(c => _setDoc(doc(c.firestore(), 'teamTasks/Q6'), { dept: 'mkt', assigneeId: 'TH', assigneeName: 'th', status: 'new', seen: true, createdBy: 'T1', createdByName: 't1', title: 'x', log: [{ act: 'create' }] })); return updateDoc(D(t1, 'teamTasks/Q6'), QE()); })(), false);
// نسخة 111 (بطلب صاحبة المشروع): اللي أسندها يحذفها وهي «جديدة» بس. كانت 110-22 تتأكد إنه ما يحذفها
const QD = (n, id, ok, w) => t('111-' + n, deleteDoc(D(w || t1, 'teamTasks/' + id)), ok);
await QD('1 ما يحذفها بعد بدء التنفيذ', 'Q2', false);
for (const s of ['review', 'fix', 'done']) await QD('2 ولا وهي ' + s, 'Q_' + s, false);
await QD('3 ولا مهمة أضافها غيره', 'Q3', false);
await QD('4 ولا مهمة انتقلت له', 'Q4', false);
await QD('5 ولا مهمة باسم قسم ثاني', 'Q5', false);
await QD('6 ولا مهمة أخذها مدير القسم', 'Q6', false);
await QD('7 المسؤول ما يحذفها', 'Q1', false, t2);
await QD('8 حساب بدون دخول ما يحذفها', 'Q1', false, env.unauthenticatedContext().firestore());
await QD('9 اللي أسندها يحذفها وهي جديدة', 'Q1', true);
await Q('23 مدير القسم يعدّلها كالسابق', 'Q2', { log: [{ act: 'create' }, { act: 'edit', by: 'TH', byName: 'th' }] }, true, th);
// بطاقة مرتبطة بدور، وسجل طويل: مع «إنشاء» يعدّل مهمته، وبدونها لا. (وتتأكد إن القاعدة تحت حد 1000 خطوة)
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(), L = Array.from({ length: 15 }, () => ({ act: 'edit', by: 'T1', byName: 't1' })), M = ['team_tasks', 'complaints', 'adv_codes', 'mkt_dash'];
  for (const [e, u, a] of [['T5', 'U_t5', ['team_tasks:o', 'team_tasks:c']], ['T6', 'U_t6', ['team_tasks:o']]]) {
    await setDoc(doc(d, 'employees/' + e), { name: e, modules: M, modSet: true, acts: a, supType: 'admin', userType: 'mkt' }); await setDoc(doc(d, 'roles/' + u), { role: 'supervisor', empId: e });
    await setDoc(doc(d, 'teamTasks/Q' + e), { dept: 'mkt', assigneeId: 'T2', assigneeName: 't2', status: 'new', seen: true, createdBy: e, createdByName: e, title: 'x', log: L });
  }
});
const QA = (e, u) => updateDoc(D(db(u), 'teamTasks/Q' + e), QE({ log: [...Array.from({ length: 15 }, () => ({ act: 'edit', by: 'T1', byName: 't1' })), { act: 'edit', by: e, byName: e }] }));
await t('110-24 دور فيه «إنشاء» يعدّل مهمته', QA('T5', 'U_t5'), true);
await t('110-25 ودور بدون «إنشاء» ما يعدّلها', QA('T6', 'U_t6'), false);
await QD('10 دور بدون «إنشاء» ما يحذفها', 'QT6', false, db('U_t6'));
await QD('11 ودور فيه «إنشاء» يحذف مهمته', 'QT5', true, db('U_t5'));
// ── 15/12: حسابات القسم الإداري (تسويق...) ما تورث صلاحيات مشرف الفروع ──
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(); const S = (p, v) => setDoc(doc(d, p), v);
  await S('branchLicenses/BL1', { branchId: 'BR1', exp: '2027-01-01' });
  await S('sales/S1', { v: 1 });
  await S('teamTasks/K5', { dept: 'mkt', assigneeId: 'TH', status: 'review', createdBy: 'TH', title: 'x', submittedBy: 'TH' });
  await S('teamTasks/K6', { dept: 'mkt', assigneeId: 'T1', status: 'doing', createdBy: 'TH', title: 'x', log: [{ act: 'start' }] });
  await S('teamTaskFiles/F1', { taskId: 'K6', by: 'T1' });
  await S('teamTaskFiles/F3', { taskId: 'K3', by: 'C' });
  await S('badgeSeen/BT1', { userId: 'T1', section: 'tasks' });
});
await t('XR1 موظف تسويق ما يقرا بطاقة مشرف فروع', getDoc(D(t1, 'employees/A')), false);
await t('XR1b موظف تسويق ما يقرا بطاقة قسم ثاني', getDoc(D(t1, 'employees/C')), false);
await t('XR2 موظف تسويق ما يقرا الموظفين الفرعيين', getDoc(D(t1, 'subEmployees/S1')), false);
await t('XR3 موظف تسويق ما يقرا المبيعات', getDoc(D(t1, 'sales/S1')), false);
await t('XR3b موظف تسويق ما يقرا الزيارات', getDoc(D(t1, 'visits2/VA')), false);
await t('XR3c موظف تسويق ما يقرا كل الموظفين (قائمة)', getDocs(collection(t1, 'employees')), false);
await t('XR4 موظف تسويق ما يعدّل رخص الفروع', updateDoc(D(t1, 'branchLicenses/BL1'), { exp: '2020-01-01' }), false);
await t('XR4b موظف تسويق ما يضيف رخصة', setDoc(D(t1, 'branchLicenses/BL2'), { exp: '2020-01-01' }), false);
await t('XR5 موظف تسويق ما يعدّل طلب فرع', updateDoc(D(t1, 'requests/R1'), { status: 'done' }), false);
await t('XR5b موظف تسويق ما يرفع طلب فرع (بدون قسم)', addDoc(collection(t1, 'requests'), { status: 'new' }), false);
await t('XR6 موظف تسويق ما يعدّل شهادة صحية لموظف فرع', updateDoc(D(t1, 'subEmployees/S1'), { healthCertExpiry: '2030-01-01' }), false);
await t('XR6b موظف تسويق ما يسجّل زيارة', setDoc(D(t1, 'visits2/VT'), { empId: 'T1' }), false);
await t('XR6c موظف تسويق ما يرفع طلب إجازة لموظف', addDoc(collection(t1, 'leaveRequests'), { requestedBy: 'T1', status: 'pending' }), false);
await t('موظف تسويق يقرا بطاقته', getDoc(D(t1, 'employees/T1')), true);
await t('موظف تسويق يقرا بطاقات قسمه (استعلام بالقسم)', getDocs(query(collection(t1, 'employees'), where('userType', '==', 'mkt'))), true);
await t('موظف تسويق يقرا الطلبات والإعدادات والتقويم', Promise.all([getDoc(D(t1, 'appConfig/main')), getDoc(D(t1, 'opsCalendar/C'))]), true);
await t('موظف تسويق يقرا آخر مشاهدة حقته (استعلام)', getDocs(query(collection(t1, 'badgeSeen'), where('userId', '==', 'T1'))), true);
await t('موظف تسويق ما يقرا مشاهدات غيره', getDoc(D(t1, 'badgeSeen/BA')), false);
await t('مشرف الفروع لسه يقرا ويكتب الرخص', Promise.all([getDoc(D(a, 'branchLicenses/BL1')), updateDoc(D(a, 'branchLicenses/BL1'), { exp: '2027-02-01' })]), true);
await t('مشرف الفروع يعلّق على طلب فرع', updateDoc(D(a, 'requests/R1'), { comments: ['x'] }), true);
// ── الاعتماد الذاتي: مدير القسم ما يعتمد شغله بأي طريق ──
await t('XR7 مدير القسم ما ينقل مهمته لغيره (خطوة 1 للاعتماد الذاتي)', updateDoc(D(th, 'teamTasks/K5'), { assigneeId: 'T1' }), false);
await t('XR8 ...ولا يعتمدها', updateDoc(D(th, 'teamTasks/K5'), { status: 'done' }), false);
await t('XR8b ...ولا يرجّعها للتعديل', updateDoc(D(th, 'teamTasks/K5'), { status: 'fix' }), false);
await t('XR8c ينقلها ويعتمدها بنفس الحفظ', updateDoc(D(th, 'teamTasks/K5'), { assigneeId: 'T1', status: 'done' }), false);
await t('XR8d ...ولا يمسح «أرسلها» ويعتمد', updateDoc(D(th, 'teamTasks/K5'), { submittedBy: '', status: 'done' }), false);
await t('مدير القسم يحوّل مهمة موظف لنفسه', updateDoc(D(th, 'teamTasks/K6'), { assigneeId: 'TH' }), true);
await t('...ويرسل شغله للمراجعة باسمه', updateDoc(D(th, 'teamTasks/K6'), { status: 'review', submittedBy: 'TH', log: [{ act: 'start' }, { act: 'submit' }] }), true);
await t('...وبعدها ما يرجّعها للموظف عشان يعتمدها', updateDoc(D(th, 'teamTasks/K6'), { assigneeId: 'T1' }), false);
await t('...ولا يعتمدها', updateDoc(D(th, 'teamTasks/K6'), { status: 'done' }), false);
await t('المدير العام يعتمدها', updateDoc(D(sup, 'teamTasks/K6'), { status: 'done' }), true);
await t('المسؤول ما يغيّر «أرسلها» بدون إرسال', updateDoc(D(t1, 'teamTasks/K2'), { submittedBy: 'TH' }), false);
await t('XR9 المسؤول ما يمسح سجل المهمة', updateDoc(D(t1, 'teamTasks/K1'), { log: [] }), false);
await t('XR10 ما يرفق ملف على مهمة قسم ثاني', addDoc(collection(t1, 'teamTaskFiles'), { taskId: 'K3', by: 'T1' }), false);
await t('ما يرفق ملف على مهمة مو مسندة له', addDoc(collection(t1, 'teamTaskFiles'), { taskId: 'K5', by: 'T1' }), false);
await t('XR11 مشرف فروع ما يقرا مهام التسويق', getDoc(D(a, 'teamTasks/K1')), false);
await t('مشرف فروع ما يقرا ملفات مهام التسويق', getDoc(D(a, 'teamTaskFiles/F1')), false);
await t('موظف ما يقرا كل المهام (قائمة)', getDocs(collection(t1, 'teamTasks')), false);
await t('موظف ما يقرا مهمة غيره', getDoc(D(t2, 'teamTasks/K2')), false);
await t('المسؤول يقرا مهامه (استعلام)', getDocs(query(collection(t1, 'teamTasks'), where('assigneeId', '==', 'T1'))), true);
await t('مدير القسم يقرا مهام قسمه (استعلام)', getDocs(query(collection(th, 'teamTasks'), where('dept', '==', 'mkt'))), true);
await t('مدير القسم ما يقرا مهام قسم ثاني', getDocs(query(collection(th, 'teamTasks'), where('dept', '==', 'acc'))), false);
await t('المسؤول يقرا ملفات مهمته (استعلام)', getDocs(query(collection(t1, 'teamTaskFiles'), where('taskId', '==', 'K2'))), true);
await t('ما يقرا ملفات مهمة قسم ثاني', getDoc(D(th, 'teamTaskFiles/F3')), false);
await t('المدير العام يقرا كل المهام', getDocs(collection(sup, 'teamTasks')), true);
// ── إضافات شاشة الفرع: بلاغ عطل، إثبات توصيل، تالف، طلب حلويات ──
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  await setDoc(doc(d, 'roles/U_accR'), { role: 'accountant' });
  await setDoc(doc(d, 'roles/U_br2'), { role: 'branch', branchId: 'BR2' });
  await setDoc(doc(d, 'faultReports/F1'), { branchId: 'BR1', date: '2026-12-16', status: 'new' });
  await setDoc(doc(d, 'faultReports/F2'), { branchId: 'BR2', date: '2026-12-16', status: 'new' });
  await setDoc(doc(d, 'employees/A'), { branches: [{ name: 'x', branchId: 'BR0' }, { name: 'y', branchId: 'BR1' }] }, { merge: true });
  await setDoc(doc(d, 'waste/W1'), { branchId: 'BR1', date: '2026-12-16', status: 'pending', photoId: 'p' });
  await setDoc(doc(d, 'deliveryProofs/P1'), { branchId: 'BR1', date: '2026-12-16', orderLast4: '1234', photoId: 'p' });
  await setDoc(doc(d, 'branchPhotos/PD'), { kind: 'delivery', branchId: 'BR1', date: '2026-12-16', data: 'x' });
  await setDoc(doc(d, 'branchPhotos/PW'), { kind: 'waste', branchId: 'BR1', date: '2026-12-16', data: 'x' });
  await setDoc(doc(d, 'sweetsOrders/BR1_2026-12-15'), { branchId: 'BR1', date: '2026-12-15', status: 'prepared', items: [] });
});
const accR = db('U_accR'), br2 = db('U_br2');
const BX = { branchId: 'BR1', date: '2026-12-16' };
await t('الفرع يبلّغ عن عطل لفرعه', addDoc(collection(br, 'faultReports'), { ...BX, status: 'new', title: 'x' }), true);
await t('الفرع ما يبلّغ باسم فرع ثاني', addDoc(collection(br2, 'faultReports'), { ...BX, status: 'new' }), false);
await t('الشفت الموقوف ما يبلّغ', addDoc(collection(brP, 'faultReports'), { ...BX, status: 'new' }), false);
await t('الفرع ما يعدّل البلاغ', updateDoc(D(br, 'faultReports/F1'), { status: 'closed' }), false);
await t('86-7: بلاغ فرع غيره ممنوع', updateDoc(D(a, 'faultReports/F2'), { status: 'closed' }), false);
await t('المشرف يحوّل البلاغ لطلب', updateDoc(D(a, 'faultReports/F1'), { status: 'converted', requestId: 'R9' }), true);
await t('المشرف ما يغيّر نص البلاغ', updateDoc(D(b, 'faultReports/F1'), { title: 'y' }), false);
await t('الفرع يحفظ إثبات توصيل بصورة و4 أرقام', addDoc(collection(br, 'deliveryProofs'), { ...BX, orderLast4: '0042', photoId: 'p1' }), true);
await t('إثبات التوصيل بدون صورة مرفوض', addDoc(collection(br, 'deliveryProofs'), { ...BX, orderLast4: '0042', photoId: '' }), false);
await t('إثبات التوصيل لازم 4 أرقام بالضبط', addDoc(collection(br, 'deliveryProofs'), { ...BX, orderLast4: '42a', photoId: 'p1' }), false);
await t('الفرع ما يحذف إثبات التوصيل', deleteDoc(D(br, 'deliveryProofs/P1')), false);
await t('المحاسب يقرا إثبات التوصيل', getDoc(D(accR, 'deliveryProofs/P1')), true);
await t('المحاسب يقرا صورة التوصيل', getDoc(D(accR, 'branchPhotos/PD')), true);
await t('المحاسب ما يقرا صورة التالف', getDoc(D(accR, 'branchPhotos/PW')), false);
await t('المحاسب ما يقرا التالف', getDoc(D(accR, 'waste/W1')), false);
await t('الفرع يرفع تالف بصورة', addDoc(collection(br, 'waste'), { ...BX, status: 'pending', photoId: 'p1', itemNameText: 'كيك' }), true);
await t('الفرع ما يرفع تالف «مسجّل»', addDoc(collection(br, 'waste'), { ...BX, status: 'registered', photoId: 'p1' }), false);
await t('المشرف يعلّم التالف «تم التسجيل»', updateDoc(D(a, 'waste/W1'), { status: 'registered', registeredBy: 'a', systemRef: '77' }), true);
await t('ما يتعدّل التالف بعد التسجيل', updateDoc(D(b, 'waste/W1'), { status: 'rejected' }), false);
await t('الفرع يرسل طلب حلويات يومه', setDoc(D(br, 'sweetsOrders/BR1_2026-12-16'), { ...BX, status: 'submitted', items: [{ name: 'x', qty: 2 }] }), true);
await t('الفرع يعدّل طلبه قبل التجهيز', updateDoc(D(br, 'sweetsOrders/BR1_2026-12-16'), { status: 'submitted', items: [] }), true);
await t('الفرع ما يعدّل طلب بدأ تجهيزه', updateDoc(D(br, 'sweetsOrders/BR1_2026-12-15'), { status: 'submitted' }), false);
await t('الفرع ما يرسل طلب باسم فرع ثاني', setDoc(D(br2, 'sweetsOrders/BR1_2026-12-17'), { branchId: 'BR1', date: '2026-12-17', status: 'submitted' }), false);
await t('الفرع يقرا طلب حلوياته', getDoc(D(br, 'sweetsOrders/BR1_2026-12-16')), true);
await t('الفرع ما يقرا طلب فرع ثاني', getDoc(D(br2, 'sweetsOrders/BR1_2026-12-16')), false);
await t('مشرف المعمل يعلّم الطلب «تجهّز»', updateDoc(D(a, 'sweetsOrders/BR1_2026-12-16'), { status: 'prepared' }), true);
await t('الفرع يرفع صورة لفرعه', addDoc(collection(br, 'branchPhotos'), { ...BX, kind: 'waste', data: 'x' }), true);
await t('الفرع ما يقرا صور الفروع', getDoc(D(br, 'branchPhotos/PD')), false);
await t('المشرف يقرا بلاغات الفروع', getDocs(collection(a, 'faultReports')), true);
await t('القسم الإداري (تسويق) ما يقرا بلاغات الفروع', getDocs(collection(m, 'waste')), false);
// ── قفل الشهر (القسم 10) ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await setDoc(doc(f, 'visits2/VLOCK'), { empId: 'A', date: '2026-11-20' });
  await setDoc(doc(f, 'dailyReports/RLOCK'), { empId: 'A', date: '2026-11-20' });
});
await t('قبل القفل: A يضيف زيارة في نوفمبر', addDoc(collection(a, 'visits2'), { empId: 'A', date: '2026-11-21' }), true);
await t('المشرف ما يقفل الشهر', setDoc(D(a, 'appConfig/monthLocks'), { months: ['2026-11'] }), false);
await t('المدير العام يقفل نوفمبر', setDoc(D(sup, 'appConfig/monthLocks'), { months: ['2026-11'] }), true);
await t('بعد القفل: A ما يضيف زيارة في نوفمبر', addDoc(collection(a, 'visits2'), { empId: 'A', date: '2026-11-22' }), false);
await t('بعد القفل: A ما يعدّل زيارة نوفمبر', updateDoc(D(a, 'visits2/VLOCK'), { note: 'x' }), false);
await t('بعد القفل: A ما ينقل زيارة نوفمبر لديسمبر', updateDoc(D(a, 'visits2/VLOCK'), { date: '2026-12-01' }), false);
await t('بعد القفل: A ما يحذف زيارة نوفمبر', deleteDoc(D(a, 'visits2/VLOCK')), false);
await t('بعد القفل: A ما يعدّل تقرير نوفمبر', updateDoc(D(a, 'dailyReports/RLOCK'), { generalNote: 'x' }), false);
await t('بعد القفل: A يضيف زيارة في ديسمبر عادي', addDoc(collection(a, 'visits2'), { empId: 'A', date: '2026-12-15' }), true);
await t('بعد القفل: المدير العام يعدّل زيارة نوفمبر', updateDoc(D(sup, 'visits2/VLOCK'), { note: 'by super' }), true);
await t('المدير العام يفتح نوفمبر', setDoc(D(sup, 'appConfig/monthLocks'), { months: [] }), true);
await t('بعد الفتح: A يعدّل زيارة نوفمبر', updateDoc(D(a, 'visits2/VLOCK'), { note: 'ok' }), true);
// ── المشتريات ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await updateDoc(doc(f, 'employees/B'), { modules: ['purchasing_mgr'] });
  await setDoc(doc(f, 'purchaseRequests/PA'), { byId: 'A', status: 'new', items: [{ itemId: 'x', qty: 2 }], quotes: [] });
  await setDoc(doc(f, 'purchaseRequests/PAP'), { byId: 'A', status: 'approved', items: [{ itemId: 'x', qty: 2 }], quotes: [] });
});
const PI = { items: [{ itemId: 'x', name: 'سكر', qty: 3 }], quotes: [] };
await t('مشرف يرفع طلب شراء باسمه', addDoc(collection(a, 'purchaseRequests'), { ...PI, byId: 'A', status: 'new' }), true);
await t('ما يرفع طلب باسم غيره', addDoc(collection(a, 'purchaseRequests'), { ...PI, byId: 'B', status: 'new' }), false);
await t('ما يرفع طلب معتمد من البداية', addDoc(collection(a, 'purchaseRequests'), { ...PI, byId: 'A', status: 'approved' }), false);
await t('ما يرفع طلب فاضي', addDoc(collection(a, 'purchaseRequests'), { items: [], quotes: [], byId: 'A', status: 'new' }), false);
await t('القسم الإداري يرفع طلب شراء', addDoc(collection(m, 'purchaseRequests'), { ...PI, byId: 'M', status: 'new' }), true);
await t('إدارة المشتريات ترفق عرض سعر', updateDoc(D(b, 'purchaseRequests/PA'), { quotes: [{ supplier: 'س', total: 10 }], status: 'quoted' }), true);
await t('صاحب الطلب ما يرفق عرض سعر', updateDoc(D(a, 'purchaseRequests/PA'), { quotes: [], status: 'quoted' }), false);
await t('إدارة المشتريات ما تعتمد', updateDoc(D(b, 'purchaseRequests/PA'), { status: 'approved' }), false);
await t('صاحب الطلب ما يعتمد طلبه', updateDoc(D(a, 'purchaseRequests/PA'), { status: 'approved' }), false);
await t('صاحب الطلب يلغيه قبل الاعتماد', updateDoc(D(a, 'purchaseRequests/PA'), { status: 'cancelled' }), true);
await t('صاحب الطلب ما يلغي بعد الاعتماد', updateDoc(D(a, 'purchaseRequests/PAP'), { status: 'cancelled' }), false);
await t('إدارة المشتريات: اتطلب من المورد بعد الاعتماد', updateDoc(D(b, 'purchaseRequests/PAP'), { status: 'ordered' }), true);
await t('المدير العام يعتمد', updateDoc(D(sup, 'purchaseRequests/PA'), { status: 'approved' }), true);
await t('إدارة المشتريات ترفع ملف عرض', addDoc(collection(b, 'purchaseFiles'), { reqId: 'PA', by: 'B', data: 'x' }), true);
await t('مشرف عادي ما يرفع ملف عرض', addDoc(collection(a, 'purchaseFiles'), { reqId: 'PA', by: 'A', data: 'x' }), false);
await t('القسم الإداري يقرا طلبه', getDocs(query(collection(m, 'purchaseRequests'), where('byId', '==', 'M'))), true);
await t('القسم الإداري ما يقرا كل الطلبات', getDocs(collection(m, 'purchaseRequests')), false);
// ── الميزانية ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await S2(f, 'roles/U_int', { role: 'integration' });
  await S2(f, 'roles/U_mb', { role: 'supervisor', empId: 'MB' });
  await S2(f, 'employees/MB', { name: 'mb', modules: ['budget'], supType: 'admin', userType: 'mkt' });
  await S2(f, 'budgets/rshaf_2026-12', { brand: 'rshaf', month: '2026-12', items: [{ id: 'i1', name: 'Google Ads', kind: 'ad', platform: 'google', alloc: 4800 }] });
  await S2(f, 'budgetLog/L1', { budgetId: 'rshaf_2026-12', field: 'المخصص', before: '4000', after: '4800', by: 'super' });
});
function S2(f, p, v) { return setDoc(doc(f, p), v); }
const mb = db('U_mb'), integ = db('U_int');
await t('المدير العام يعدّل الميزانية', setDoc(D(sup, 'budgets/rshaf_2026-12'), { brand: 'rshaf', month: '2026-12', items: [] }), true);
await t('المدير العام يضيف سطر في السجل', addDoc(collection(sup, 'budgetLog'), { budgetId: 'rshaf_2026-12', field: 'x', by: 'super' }), true);
await t('ما أحد يعدّل السجل (حتى المدير العام)', updateDoc(D(sup, 'budgetLog/L1'), { after: '1' }), false);
await t('ما أحد يحذف من السجل', deleteDoc(D(sup, 'budgetLog/L1')), false);
// ── سجل التعديلات: يزيد بس، وكل واحد باسمه وبوقت الخادم ──
const rdy = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const au = (uid, by, dept, x) => Object.assign({ uid, by, byName: 'س', byDept: dept, act: 'update', col: 'employees', doc: 'A', label: 'a', ch: [{ f: 'المسمى', b: '', a: 'x' }], day: rdy, at: serverTimestamp() }, x || {});
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await S2(f, 'roles/U_accA', { role: 'accountant', name: 'محاسب' });
  await S2(f, 'auditLog/G1', { uid: 'U_super', by: 'admin', byDept: '', act: 'update', col: 'employees', day: rdy });
  await S2(f, 'auditLog/M1', { uid: 'U_mh', by: 'MH', byDept: 'mkt', act: 'update', col: 'employees', day: rdy });
});
const accA = db('U_accA'), AL = d => collection(d, 'auditLog');
await t('سجل: المدير العام يزيد سطر', addDoc(AL(sup), au('U_super', 'admin', '')), true);
await t('سجل: مدير القسم يزيد سطر باسمه', addDoc(AL(mh), au('U_mh', 'MH', 'mkt')), true);
await t('سجل: المحاسب يزيد سطر', addDoc(AL(accA), au('U_accA', 'acc', '')), true);
await t('سجل: ما أحد يكتب باسم المدير العام', addDoc(AL(mh), au('U_mh', 'admin', '')), false);
await t('سجل: ما أحد يكتب باسم زميله', addDoc(AL(m), au('U_m', 'MH', 'mkt')), false);
await t('سجل: ما أحد يكتب بحساب غيره', addDoc(AL(m), au('U_mh', 'M', 'mkt')), false);
await t('سجل: ما أحد يكتب على قسم ثاني', addDoc(AL(m), au('U_m', 'M', 'acc')), false);
await t('سجل: وقت من الجهاز مرفوض', addDoc(AL(sup), au('U_super', 'admin', '', { at: Timestamp.fromMillis(Date.now() - 864e5) })), false);
await t('سجل: يوم قديم مرفوض', addDoc(AL(sup), au('U_super', 'admin', '', { day: '2026-01-01' })), false);
await t('سجل: حقل زيادة مرفوض', addDoc(AL(sup), au('U_super', 'admin', '', { pin: '1' })), false);
await t('سجل: شفت الفرع ما يكتب', addDoc(AL(br), au('U_br', 'BR1', '')), false);
await t('سجل: موظف الحضور ما يكتب', addDoc(AL(db('U_st')), au('U_st', 'S1', '')), false);
await t('سجل: بدون دخول ما يكتب', addDoc(AL(anon), au('x', 'admin', '')), false);
for (const [n, d] of [['المدير العام', sup], ['مدير القسم', mh], ['الموظف', m], ['المحاسب', accA], ['الفرع', br]]) {
  await t('سجل: ' + n + ' ما يعدّل', updateDoc(D(d, 'auditLog/M1'), { label: 'غيرته' }), false);
  await t('سجل: ' + n + ' ما يحذف', deleteDoc(D(d, 'auditLog/M1')), false);
}
await t('سجل: المدير العام يقرا الكل', getDocs(AL(sup)), true);
await t('سجل: مدير القسم يقرا قسمه', getDocs(query(AL(mh), where('byDept', '==', 'mkt'))), true);
await t('سجل: مدير القسم ما يقرا الكل', getDocs(AL(mh)), false);
await t('سجل: مدير القسم ما يقرا قسم ثاني', getDocs(query(AL(acch), where('byDept', '==', 'mkt'))), false);
await t('سجل: مدير القسم ما يقرا تعديلات المدير العام', getDoc(D(mh, 'auditLog/G1')), false);
await t('سجل: الموظف ما يقرا حتى قسمه', getDocs(query(AL(m), where('byDept', '==', 'mkt'))), false);
await t('سجل: مشرف الفروع ما يقرا', getDocs(AL(a)), false);
await t('سجل: المحاسب ما يقرا', getDocs(AL(accA)), false);
await t('سجل: الفرع ما يقرا', getDocs(AL(br)), false);
await t('سجل: بدون دخول ما يقرا', getDocs(AL(anon)), false);
await t('تعديل وسجله مع بعض ينحفظون', (() => { const w = writeBatch(sup); w.update(D(sup, 'employees/B'), { name: 'bb' }); w.set(doc(AL(sup)), au('U_super', 'admin', '')); return w.commit(); })(), true);
await t('تعديل ممنوع ما يمر مع السجل', (() => { const w = writeBatch(m); w.update(D(m, 'employees/B'), { name: 'zz' }); w.set(doc(AL(m)), au('U_m', 'M', 'mkt')); return w.commit(); })(), false);
await t('عنده قسم الميزانية يقرا', getDoc(D(mb, 'budgets/rshaf_2026-12')), true);
await t('عنده قسم الميزانية يقرا السجل', getDocs(query(collection(mb, 'budgetLog'), where('budgetId', '==', 'rshaf_2026-12'))), true);
await t('عنده قسم الميزانية ما يعدّل', setDoc(D(mb, 'budgets/rshaf_2026-12'), { items: [] }, { merge: true }), false);
await t('عنده قسم الميزانية ما يكتب في السجل', addDoc(collection(mb, 'budgetLog'), { budgetId: 'rshaf_2026-12', by: 'super' }), false);
await t('عنده قسم الميزانية يقرا صرف المنصات (imports)', getDoc(D(mb, 'imports/adspend_2026_12')), true);
await t('مشرف فروع بدون القسم ما يقرا الميزانية', getDoc(D(a, 'budgets/rshaf_2026-12')), false);
await t('تسويق بدون القسم ما يقرا الميزانية', getDoc(D(m, 'budgets/rshaf_2026-12')), false);
await t('الفرع ما يقرا الميزانية', getDoc(D(br, 'budgets/rshaf_2026-12')), false);
await t('حساب الربط يقرا الميزانية (النسخة الاحتياطية)', getDoc(D(integ, 'budgets/rshaf_2026-12')), true);
await t('حساب الربط ما يعدّل الميزانية', setDoc(D(integ, 'budgets/rshaf_2026-12'), { items: [] }), false);
await t('حساب الربط يكتب صرف المنصات في imports', setDoc(D(integ, 'imports/adspend_2026_12'), { rows: [] }), true);
await t('ما فيه دخول بدون حساب', getDoc(D(anon, 'budgets/rshaf_2026-12')), false);

// ══ الإضافات الجديدة 19 ديسمبر: 4 حالات المهمة، 2 الإجراء التصحيحي، 3 التصعيد والتنبيهات، 8 تأكيد الإصلاح، 10 التعاميم ══
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await S2(f, 'tasks/N1', { empId: 'A', title: 'n', status: 'pending', log: [] });
  await S2(f, 'tasks/N2', { empId: 'A', title: 'n', status: 'in_progress', log: [{ st: 'in_progress' }] });
  await S2(f, 'tasks/N3', { empId: 'A', title: 'n', status: 'on_hold', log: [] });
  await S2(f, 'tasks/N4', { empId: 'A', title: 'n', status: 'pending_approval', log: [] });
  await S2(f, 'tasks/NP', { empId: 'A', title: 'cor', status: 'in_progress', needsProof: true, reviewerId: 'Q', log: [] });
  await S2(f, 'tasks/NR', { empId: 'A', title: 'cor', status: 'pending_approval', needsProof: true, reviewerId: 'Q', proofFid: 'proof_NR_1', log: [] });
  await S2(f, 'tasks/NS', { empId: 'Q', title: 'self', status: 'pending_approval', needsProof: true, reviewerId: 'Q', log: [] });
  await S2(f, 'branchEvals/EQ', { supervisorId: 'Q', branchId: 'BR1' });
  await S2(f, 'notifications/esc_tasks_N1', { toId: 'O', kind: 'escalation', title: 'x', seen: false });
  await S2(f, 'notifications/esc_tasks_N2', { toId: 'admin', kind: 'escalation', title: 'x', seen: false });
  await S2(f, 'requests/RM', { status: 'done', typeId: 'maint', branchId: 'BR1', requesterId: 'O', confirmBy: 'A', executor: { who: 'O' } });
  await S2(f, 'requests/RM2', { status: 'done', typeId: 'maint', branchId: 'BR1', requesterId: 'O', confirmBy: 'A', executor: { who: 'O' } });
  await S2(f, 'requests/RX', { status: 'in_progress', typeId: 'maint', branchId: 'BR1', requesterId: 'O', confirmBy: 'A', executor: { who: 'B' } });
  await S2(f, 'roles/U_hr', { role: 'supervisor', empId: 'HR' });
  await S2(f, 'employees/HR', { name: 'hr', modules: ['circulars'], supType: 'admin', userType: 'hr' });
  await S2(f, 'roles/U_br2', { role: 'branch', branchId: 'BR2' });
  await S2(f, 'roles/U_st', { role: 'staff', subId: 'S1', supervisorId: 'A' });
  await S2(f, 'circulars/C_ALL', { title: 'all', audAll: true, deptIds: [], branchIds: [], publishedBy: 'admin' });
  await S2(f, 'circulars/C_MKT', { title: 'mkt', audAll: false, deptIds: ['mkt'], branchIds: [], publishedBy: 'HR' });
  await S2(f, 'circulars/C_BR1', { title: 'br1', audAll: false, deptIds: [], branchIds: ['BR1'], publishedBy: 'admin' });
  await S2(f, 'circulars/C_MKT/reads/U_m2', { at: 'x', empId: 'M' });
});
const hr = db('U_hr'), stf = db('U_st');
// 4) حالات المهمة
await t('4: المسؤول يبدأ مهمته (جديدة ← قيد التنفيذ) مع السجل', updateDoc(D(a, 'tasks/N1'), { status: 'in_progress', startedAt: 'x', log: [{ st: 'in_progress' }] }), true);
await t('4: المسؤول يوقف مهمته بسبب', updateDoc(D(a, 'tasks/N2'), { status: 'on_hold', holdReason: 'ننتظر قطعة', log: [{ st: 'in_progress' }, { st: 'on_hold' }] }), true);
await t('4: المسؤول يستأنف المتوقفة', updateDoc(D(a, 'tasks/N3'), { status: 'in_progress', log: [{ st: 'in_progress' }] }), true);
await t('4: المسؤول ما يرجّع المهمة لـ«جديدة»', updateDoc(D(a, 'tasks/N3'), { status: 'pending' }), false);
await t('4: المسؤول ما يمسح السجل', updateDoc(D(a, 'tasks/N2'), { log: [] }), false);
await t('4: المسؤول ما يعتمد اللي بانتظار الاعتماد', updateDoc(D(a, 'tasks/N4'), { status: 'done' }), false);
await t('4: المسؤول ما يلغي مهمته', updateDoc(D(a, 'tasks/N1'), { status: 'cancelled' }), false);
await t('4: المسؤول ما يغيّر الموعد أو الخصم', updateDoc(D(a, 'tasks/N1'), { deadlineDays: 90 }), false);
await t('4: المدير العام يعتمد المهمة', updateDoc(D(sup, 'tasks/N4'), { status: 'done', log: [{ st: 'done' }] }), true);
await t('4: المدير العام يرجّع مهمة بسبب', updateDoc(D(sup, 'tasks/N3'), { status: 'returned', returnReason: 'ناقص', log: [{ st: 'returned' }] }), true);
await t('4: المرجّعة يرسلها المسؤول للاعتماد من جديد', updateDoc(D(a, 'tasks/N3'), { status: 'pending_approval', completedNote: 'عدلت', log: [{ st: 'returned' }, { st: 'pending_approval' }] }), true);
// 2) الإجراء التصحيحي
await t('2: اللي قيّم يفتح مهمة تصحيح مربوطة بتقييمه', setDoc(D(q, 'tasks/cor_EQ_3'), { empId: 'A', title: 'تصحيح', status: 'pending', createdBy: 'Q', needsProof: true, reviewerId: 'Q', importance: 0, deadlineDays: 1, source: { type: 'visit', evalId: 'EQ', itemIdx: 3, item: 'x' }, log: [] }), true);
await t('2: ما يفتح مهمة على تقييم غيره', setDoc(D(q, 'tasks/cor_EA_1'), { empId: 'A', title: 'x', status: 'pending', createdBy: 'Q', needsProof: true, reviewerId: 'Q', importance: 0, source: { type: 'visit', evalId: 'EA', itemIdx: 1 } }), false);
await t('2: ما يحط خصم نقاط على مهمة التصحيح', setDoc(D(q, 'tasks/cor_EQ_4'), { empId: 'A', title: 'x', status: 'pending', createdBy: 'Q', needsProof: true, reviewerId: 'Q', importance: 10, source: { type: 'visit', evalId: 'EQ', itemIdx: 4 } }), false);
await t('2: رقم المهمة لازم يطابق التقييم والبند', setDoc(D(q, 'tasks/cor_EQ_9'), { empId: 'A', title: 'x', status: 'pending', createdBy: 'Q', needsProof: true, reviewerId: 'Q', importance: 0, source: { type: 'visit', evalId: 'EQ', itemIdx: 5 } }), false);
await t('2: ما يخلي مراجعها شخص ثالث', setDoc(D(q, 'tasks/cor_EQ_6'), { empId: 'A', title: 'x', status: 'pending', createdBy: 'Q', needsProof: true, reviewerId: 'B', importance: 0, source: { type: 'visit', evalId: 'EQ', itemIdx: 6 } }), false);
await t('2: مهمة التصحيح ما تنرسل للاعتماد بدون صورة', updateDoc(D(a, 'tasks/NP'), { status: 'pending_approval', log: [{ st: 'pending_approval' }] }), false);
await t('2: المسؤول يرفع صورة الإثبات لمهمته', setDoc(D(a, 'taskFiles/proof_NP_1700'), { taskId: 'NP', kind: 'proof', data: 'data:image/jpeg;base64,xx' }), true);
await t('2: ما يرفع صورة إثبات لمهمة غيره', setDoc(D(b, 'taskFiles/proof_NP_1701'), { taskId: 'NP', kind: 'proof', data: 'x' }), false);
await t('2: مع الصورة تنرسل للاعتماد', updateDoc(D(a, 'tasks/NP'), { status: 'pending_approval', proofFid: 'proof_NP_1700', log: [{ st: 'pending_approval' }] }), true);
await t('2: المراجع (اللي قيّم) يعتمد', updateDoc(D(q, 'tasks/NR'), { status: 'done', completedAt: 'x', approvedBy: 'Q', log: [{ st: 'done' }] }), true);
await t('2: المراجع ما يعدّل غير الحالة', updateDoc(D(q, 'tasks/NP'), { status: 'returned', returnReason: 'x', empId: 'B', log: [{}] }), false);
await t('2: المراجع يرجّع بسبب', updateDoc(D(q, 'tasks/NP'), { status: 'returned', returnReason: 'الصورة ما توضح', log: [{ st: 'pending_approval' }, { st: 'returned' }] }), true);
await t('2: ما أحد يعتمد مهمة مسندة له هو', updateDoc(D(q, 'tasks/NS'), { status: 'done', log: [{}] }), false);
await t('2: مشرف ثاني ما يعتمد', updateDoc(D(b, 'tasks/NR'), { status: 'returned', log: [{}] }), false);
// 3) التصعيد والتنبيهات
await t('3: السكربت يضيف تنبيه تصعيد', setDoc(D(integ, 'notifications/esc_tasks_T9'), { toId: 'O', kind: 'escalation', title: 't', text: 'x', ref: { col: 'tasks', id: 'T9' }, at: 'x', seen: false }), true);
await t('3: السكربت ما يضيف حقول غريبة في التنبيه', setDoc(D(integ, 'notifications/esc_tasks_T8'), { toId: 'O', kind: 'escalation', title: 't', seen: false, hack: 1 }), false);
await t('3: السكربت يعلّم المهمة «تصعّدت»', updateDoc(D(integ, 'tasks/N1'), { escalatedAt: 'x', escalatedTo: 'O' }), true);
await t('3: السكربت ما يغيّر حالة المهمة', updateDoc(D(integ, 'tasks/N1'), { status: 'done' }), false);
await t('3: السكربت يعلّم الطلب ومهمة الفريق', updateDoc(D(integ, 'requests/RX'), { escalatedAt: 'x', escalatedTo: 'O' }), true);
await t('3: مشرف ما يضيف تنبيه', setDoc(D(a, 'notifications/x1'), { toId: 'O', kind: 'escalation', title: 't', seen: false }), false);
await t('3: المستلم يقرا تنبيهاته', getDocs(query(collection(o, 'notifications'), where('toId', '==', 'O'), where('seen', '==', false))), true);
await t('3: المستلم يعلّم تنبيهه مقروء', updateDoc(D(o, 'notifications/esc_tasks_N1'), { seen: true, seenAt: 'x' }), true);
await t('3: غير المستلم ما يقرا التنبيه', getDoc(D(a, 'notifications/esc_tasks_N1')), false);
await t('3: مشرف ما يقرا تنبيهات المدير العام', getDocs(query(collection(a, 'notifications'), where('toId', '==', 'admin'))), false);
await t('3: المدير العام يقرا تنبيهاته', getDocs(query(collection(sup, 'notifications'), where('toId', '==', 'admin'), where('seen', '==', false))), true);
await t('3: المستلم ما يغيّر نص التنبيه', updateDoc(D(o, 'notifications/esc_tasks_N1'), { title: 'y' }), false);
// 8) تأكيد إغلاق الصيانة من مشرف الفرع
await t('8: مشرف الفرع يأكد إنه تصلّح ويقفل', updateDoc(D(a, 'requests/RM'), { status: 'closed', closedAt: 'x' }), true);
await t('8: المنفّذ ما يقفل البلاغ بنفسه', updateDoc(D(o, 'requests/RM2'), { status: 'closed' }), false);
await t('8: مشرف ثاني ما يقفل البلاغ', updateDoc(D(b, 'requests/RM2'), { status: 'closed' }), false);
await t('8: مشرف الفرع يرجّعه مفتوح («ما تصلّح»)', updateDoc(D(a, 'requests/RM2'), { status: 'in_progress', doneAt: '' }), true);
await t('8: المنفّذ ما يغيّر مين يأكد الإغلاق', updateDoc(D(b, 'requests/RX'), { confirmBy: 'B' }), false);
await t('8: المنفّذ يعلّم «تم الإصلاح»', updateDoc(D(b, 'requests/RX'), { status: 'done', doneAt: 'x' }), true);
await t('8: المدير العام يقفل أي بلاغ', updateDoc(D(sup, 'requests/RX'), { status: 'closed' }), true);
// 10) التعاميم
await t('10: المدير العام ينشر تعميم', setDoc(D(sup, 'circulars/C_NEW'), { title: 'x', audAll: true, publishedBy: 'admin' }), true);
await t('10: الموارد البشرية (قسم التعاميم) تنشر باسمها', setDoc(D(hr, 'circulars/C_HR'), { title: 'x', audAll: false, deptIds: ['mkt'], publishedBy: 'HR' }), true);
await t('10: الموارد البشرية ما تعدّل تعميم المدير العام', updateDoc(D(hr, 'circulars/C_ALL'), { title: 'y', publishedBy: 'HR' }), false);
await t('10: مشرف بدون القسم ما ينشر', setDoc(D(a, 'circulars/C_A'), { title: 'x', audAll: true, publishedBy: 'A' }), false);
await t('10: المستهدف (الكل) يقرا', getDoc(D(a, 'circulars/C_ALL')), true);
await t('10: التسويق يقرا تعميم قسمه', getDoc(D(m, 'circulars/C_MKT')), true);
await t('10: مشرف فروع ما يقرا تعميم التسويق', getDoc(D(a, 'circulars/C_MKT')), false);
await t('10: الفرع يقرا تعميم فرعه', getDoc(D(br, 'circulars/C_BR1')), true);
await t('10: فرع ثاني ما يقرا تعميم فرع غيره', getDoc(D(br2, 'circulars/C_BR1')), false);
await t('10: موظف الحضور ما يقرا التعاميم', getDoc(D(stf, 'circulars/C_ALL')), false);
await t('10: قائمة تعاميم قسمي (array-contains)', getDocs(query(collection(m, 'circulars'), where('deptIds', 'array-contains', 'mkt'))), true);
await t('10: قائمة تعاميم الكل', getDocs(query(collection(br, 'circulars'), where('audAll', '==', true))), true);
await t('10: المستهدف يسجّل «قرأت» باسمه', setDoc(D(m, 'circulars/C_MKT/reads/U_m'), { at: 'x', name: 'm', empId: 'M' }), true);
await t('10: ما يسجّل القراءة باسم غيره', setDoc(D(m, 'circulars/C_MKT/reads/U_mh'), { at: 'x', empId: 'MH' }), false);
await t('10: الإقرار ما يتعدّل', setDoc(D(m, 'circulars/C_MKT/reads/U_m'), { at: 'y' }), false);
await t('10: غير المستهدف ما يسجّل قراءة', setDoc(D(a, 'circulars/C_MKT/reads/U_a'), { at: 'x' }), false);
await t('10: الفرع يسجّل قراءة باسم الموظف', setDoc(D(br, 'circulars/C_BR1/reads/U_br'), { at: 'x', name: 'خالد', branchId: 'BR1' }), true);
await t('10: الموارد البشرية تشوف مين قرأ', getDocs(collection(hr, 'circulars/C_MKT/reads')), true);
await t('10: المستهدف ما يشوف قراءات غيره', getDoc(D(m, 'circulars/C_MKT/reads/U_m2')), false);
await t('10: ناشر التعاميم يقرا بطاقات الموظفين (المستهدفين)', getDoc(D(hr, 'employees/A')), true);
await t('10: ناشر التعاميم ما يعدّل بطاقة موظف', updateDoc(D(hr, 'employees/A'), { name: 'x' }), false);
await t('10: التسويق بدون قسم التعاميم ما يقرا بطاقة مشرف فروع', getDoc(D(m, 'employees/A')), false);
await t('10: حساب الربط يقرا التعاميم (التذكير التلقائي)', getDocs(collection(integ, 'circulars')), true);
// ══ الإضافات الجديدة — المرحلة الثانية: 6 المعدات، 7 الصيانة الوقائية، 9 الموردين، 11 الشكاوى، 12 التفويض، 5 لوحة الأداء، 13 تكلفة الهدر ══
{
const NOW = Date.now();
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  for (const [r, e, card] of [['U_pm2', 'PM2', { name: 'pm', modules: ['purchasing_mgr'], supType: 'admin', userType: 'pur' }],
    ['U_cmk', 'CMK', { name: 'cmk', modules: ['complaints'], supType: 'admin', userType: 'mkt' }],
    ['U_fin', 'FIN', { name: 'fin', modules: ['equipment'], supType: 'admin', userType: 'acc' }],
    ['U_m2', 'M2', { name: 'm2', modules: [], supType: 'admin', userType: 'mkt', managerId: 'C' }]]) {
    await S2(f, 'roles/' + r, { role: 'supervisor', empId: e }); await S2(f, 'employees/' + e, card);
  }
  await S2(f, 'equipment/EQA', { name: 'x', branchId: 'BR1', ownerId: 'A', estValue: 1000, moves: [], maint: [{ date: '2026-12-01', cost: 5 }] });
  await S2(f, 'equipment/EQA2', { name: 'x', branchId: 'BR1', ownerId: 'A', moves: [], maint: [] });
  await S2(f, 'delegations/Q', { fromId: 'Q', toId: 'MH', startMs: NOW - 3600e3, endMs: NOW + 864e5 });
  await S2(f, 'delegations/admin', { fromId: 'admin', toId: 'M', startMs: NOW - 3600e3, endMs: NOW + 864e5 });
  await S2(f, 'delegations/O', { fromId: 'O', toId: 'B', startMs: NOW - 3 * 864e5, endMs: NOW - 864e5 });
  await S2(f, 'tasks/DQ', { empId: 'A', reviewerId: 'Q', status: 'pending_approval', log: [] });
  await S2(f, 'tasks/DQ2', { empId: 'MH', reviewerId: 'Q', status: 'pending_approval', log: [] });
  await S2(f, 'tasks/DAD', { empId: 'A', status: 'pending_approval', log: [] });
  await S2(f, 'tasks/DO', { empId: 'A', reviewerId: 'O', status: 'pending_approval', log: [] });
  await S2(f, 'tasks/TM2', { empId: 'M2', title: 'x', status: 'pending' });
  await S2(f, 'teamTasks/TTM2', { assigneeId: 'M2', dept: 'mkt', status: 'new' });
  await S2(f, 'requests/DR', { status: 'pending', chain: [{ who: 'Q' }], step: 0, requesterId: 'A' });
  await S2(f, 'requests/DR2', { status: 'pending', chain: [{ who: 'A' }], step: 0, requesterId: 'B' });
  await S2(f, 'requests/DR3', { status: 'done', typeId: 'maint', branchId: 'BR1', requesterId: 'O', confirmBy: 'Q', executor: { who: 'B' } });
  await S2(f, 'purchaseRequests/PD', { status: 'new', byId: 'A', items: [{ name: 'x', qty: 1 }], quotes: [] });
  await S2(f, 'purchaseRequests/PO', { status: 'ordered', byId: 'A', items: [{ name: 'x', qty: 1 }], quotes: [] });
  await S2(f, 'complaints/CP1', { status: 'new', assigneeId: 'A', desc: 'x', log: [{ act: 'x' }], byId: 'CMK' });
  await S2(f, 'waste/W9', { status: 'pending', branchId: 'BR1', qty: 2 });
});
const pm2 = db('U_pm2'), cmk = db('U_cmk'), fin = db('U_fin'), m2 = db('U_m2');
// 6) المعدات
await t('6: مشرف الفرع يضيف جهاز لفرعه', setDoc(D(a, 'equipment/EQ_N'), { name: 'n', branchId: 'BR1', ownerId: 'A', estValue: 500, moves: [], maint: [] }), true);
await t('6: ما يضيف جهاز باسم مشرف ثاني', setDoc(D(b, 'equipment/EQ_N2'), { name: 'n', branchId: 'BR1', ownerId: 'A', moves: [], maint: [] }), false);
await t('6: القيمة ما تكون سالبة', setDoc(D(a, 'equipment/EQ_N3'), { name: 'n', branchId: 'BR1', ownerId: 'A', estValue: -1, moves: [], maint: [] }), false);
await t('6: مشرف الفرع يعدّل جهازه', updateDoc(D(a, 'equipment/EQA'), { name: 'y' }), true);
await t('6: مشرف ثاني ما يعدّل جهاز غيره', updateDoc(D(b, 'equipment/EQA'), { name: 'y' }), false);
await t('6: سجل الصيانة ما ينمسح', updateDoc(D(a, 'equipment/EQA'), { maint: [] }), false);
await t('6: ما يحوّل الجهاز لغيره بدون سطر نقل', updateDoc(D(a, 'equipment/EQA2'), { ownerId: 'B', branchId: 'BR2' }), false);
await t('6: النقل لفرع ثاني مع سطر في التنقلات', updateDoc(D(a, 'equipment/EQA2'), { ownerId: 'B', branchId: 'BR2', moves: [{ from: 'BR1', to: 'BR2' }] }), true);
await t('6: بعد النقل المشرف القديم ما يعدّله', updateDoc(D(a, 'equipment/EQA2'), { name: 'z' }), false);
await t('6: المالية (قسم المعدات) تقرا', getDoc(D(fin, 'equipment/EQA')), true);
await t('6: المالية ما تعدّل', updateDoc(D(fin, 'equipment/EQA'), { name: 'f' }), false);
await t('6: التسويق ما يقرا المعدات', getDoc(D(m, 'equipment/EQA')), false);
await t('6: المشرف ما يحذف جهاز', deleteDoc(D(a, 'equipment/EQA')), false);
// الحفظ الآمن: التعديل وسجل التعديلات في عملية واحدة (صيانة ونقل جهاز للمشرف، ونقل فرع وزيارة للمدير العام)
{ const wb = (d, log, f) => { const w = writeBatch(d); f(w); w.set(doc(collection(d, 'auditLog')), log); return w.commit(); }, AU = au('U_a', 'A', 'branch'), SU = au('U_super', 'admin', '');
  await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); await S2(f, 'equipment/EQT', { name: 'x', branchId: 'BR1', ownerId: 'A', moves: [], maint: [] }); await S2(f, 'employees/TR1', { name: 'x', branches: [{ branchId: 'Z' }] }); await S2(f, 'employees/TR2', { name: 'y', branches: [] }); });
  await t('حفظ آمن: المشرف يضيف صيانة مع السجل', wb(a, AU, w => w.update(D(a, 'equipment/EQT'), { maint: [{ cost: 1 }], updatedAt: 't' })), true);
  await t('حفظ آمن: المشرف ينقل جهازه مع السجل', wb(a, AU, w => w.update(D(a, 'equipment/EQT'), { ownerId: 'B', branchId: 'BR2', moves: [{ to: 'BR2' }], updatedAt: 't' })), true);
  const mv = d => w => { w.update(D(d, 'employees/TR1'), { branches: [] }); w.update(D(d, 'employees/TR2'), { branches: [{ branchId: 'Z' }] }); w.set(D(d, 'branchTransferLog/T1'), { branchId: 'Z', fromEmpId: 'TR1', toEmpId: 'TR2', date: rdy }); };
  await t('حفظ آمن: المشرف ما ينقل فرع', wb(a, AU, mv(a)), false); await t('حفظ آمن: المدير العام ينقل فرع مع السجل', wb(sup, SU, mv(sup)), true);
  await t('حفظ آمن: المدير العام يضيف زيارة مع السجل', wb(sup, SU, w => w.set(D(sup, 'adminVisits/T1'), { supId: 'A', note: 'x', deduct: true })), true); }
// 7) الصيانة الوقائية
const prev = { empId: 'A', title: 'p', createdBy: 'system', status: 'pending', importance: 0, source: { type: 'preventive', eqId: 'EQA' } };
await t('7: السكربت يفتح مهمة صيانة وقائية', setDoc(D(integ, 'tasks/prev_EQA_20261220'), prev), true);
await t('7: رقم المهمة لازم يطابق الجهاز', setDoc(D(integ, 'tasks/prev_X_20261220'), prev), false);
await t('7: المشرف ما يفتح مهمة وقائية بنفسه', setDoc(D(a, 'tasks/prev_EQA_20261221'), prev), false);
// 12) التفويض
await t('12: المشرف يفوّض اعتماداته لبديل', setDoc(D(a, 'delegations/A'), { fromId: 'A', toId: 'B', startMs: NOW, endMs: NOW + 864e5 }), true);
await t('12: ما يفوّض باسم غيره', setDoc(D(a, 'delegations/B'), { fromId: 'B', toId: 'A', startMs: NOW, endMs: NOW + 864e5 }), false);
await t('12: ما يفوّض لنفسه', setDoc(D(b, 'delegations/B'), { fromId: 'B', toId: 'B', startMs: NOW, endMs: NOW + 864e5 }), false);
await t('12: النهاية ما تكون قبل البداية', setDoc(D(b, 'delegations/B'), { fromId: 'B', toId: 'A', startMs: NOW, endMs: NOW - 1 }), false);
await t('12: يلغي تفويضه', deleteDoc(D(a, 'delegations/A')), true);
await t('12: ما يلغي تفويض غيره', deleteDoc(D(a, 'delegations/Q')), false);
await t('12: البديل يشوف التفويضات له', getDocs(query(collection(mh, 'delegations'), where('toId', '==', 'MH'))), true);
await t('12: البديل يعتمد مهمة المراجع نيابة عنه', updateDoc(D(mh, 'tasks/DQ'), { status: 'done', onBehalfOf: 'Q', log: [{ st: 'done' }] }), true);
await t('12: البديل ما يعتمد مهمة مسندة له هو', updateDoc(D(mh, 'tasks/DQ2'), { status: 'done', onBehalfOf: 'Q', log: [{ st: 'done' }] }), false);
await t('12: الاعتماد نيابة لازم يسجّل عن مين', updateDoc(D(m, 'tasks/DAD'), { status: 'done', log: [{ st: 'done' }] }), false);
await t('12: بديل المدير العام يعتمد مهمة المدير العام', updateDoc(D(m, 'tasks/DAD'), { status: 'done', onBehalfOf: 'admin', log: [{ st: 'done' }] }), true);
await t('12: التفويض المنتهي ما يعطي صلاحية', updateDoc(D(b, 'tasks/DO'), { status: 'done', onBehalfOf: 'O', log: [{ st: 'done' }] }), false);
await t('12: البديل يوافق على خطوة الطلب اللي تنتظر المفوِّض', updateDoc(D(mh, 'requests/DR'), { step: 1, status: 'in_progress' }), true);
await t('12: البديل ما يتصرف في طلب ينتظر غير المفوِّض', updateDoc(D(mh, 'requests/DR2'), { step: 1 }), false);
await t('12: بديل مشرف الفرع يأكد إغلاق الصيانة', updateDoc(D(mh, 'requests/DR3'), { status: 'closed' }), true);
await t('12: بديل المدير العام يشوف طلبات الشراء', getDocs(collection(m, 'purchaseRequests')), true);
await t('12: بديل المدير العام يعتمد طلب شراء', updateDoc(D(m, 'purchaseRequests/PD'), { status: 'approved', log: [{ act: 'x' }] }), true);
await t('12: البديل ما يعلّم «اتطلب»', updateDoc(D(m, 'purchaseRequests/PO'), { status: 'received' }), false);
await t('12: غير البديل ما يعتمد طلب شراء', updateDoc(D(mh, 'purchaseRequests/PD'), { status: 'rejected' }), false);
// 9) الموردين وتقييم التوريد
await t('9: إدارة المشتريات تضيف مورد', setDoc(D(pm2, 'suppliers/SP1'), { name: 'مورد', items: [], active: true }), true);
await t('9: مشرف ما يضيف مورد', setDoc(D(a, 'suppliers/SP2'), { name: 'x' }), false);
await t('9: التسويق ما يقرا الموردين', getDoc(D(m, 'suppliers/SP1')), false);
await t('9: إدارة المشتريات تسجّل الاستلام والتزام المورد', updateDoc(D(pm2, 'purchaseRequests/PO'), { status: 'received', delivery: { supplierId: 'SP1', onTime: true } }), true);
// 11) الشكاوى
await t('11: التسويق (قسم الشكاوى) يسجّل شكوى', setDoc(D(cmk, 'complaints/CP2'), { status: 'new', assigneeId: 'A', desc: 'x', byId: 'CMK', log: [] }), true);
await t('11: التسويق بدون القسم ما يسجّل', setDoc(D(m, 'complaints/CP3'), { status: 'new', assigneeId: 'A', desc: 'x', byId: 'M', log: [] }), false);
await t('11: المدير العام يقرا كل الشكاوى', getDocs(collection(sup, 'complaints')), true);
await t('11: المشرف المسند له يقرا شكواه', getDoc(D(a, 'complaints/CP1')), true);
await t('11: مشرف ثاني ما يقرا شكوى مو له', getDoc(D(b, 'complaints/CP1')), false);
await t('11: قائمة شكاويي', getDocs(query(collection(a, 'complaints'), where('assigneeId', '==', 'A'))), true);
await t('11: المشرف ما يقرا كل الشكاوى', getDocs(collection(b, 'complaints')), false);
await t('11: المسند له يحلّها مع سطر في السجل', updateDoc(D(a, 'complaints/CP1'), { status: 'resolved', resolution: 'r', log: [{ act: 'x' }, { act: 'y' }] }), true);
await t('11: المسند له ما يغيّر الإسناد', updateDoc(D(a, 'complaints/CP1'), { assigneeId: 'B', log: [{ act: 'x' }, { act: 'y' }, { act: 'z' }] }), false);
await t('11: التسويق يعيد إسنادها', updateDoc(D(cmk, 'complaints/CP1'), { assigneeId: 'B', log: [{ act: 'x' }, { act: 'y' }, { act: 'z' }] }), true);
// 5) لوحة الأداء
await t('5: الموظف الإداري يقرا مهامه', getDocs(query(collection(m2, 'tasks'), where('empId', '==', 'M2'))), true);
await t('5: ما يقرا مهام غيره', getDocs(query(collection(m2, 'tasks'), where('empId', '==', 'A'))), false);
await t('5: المدير المباشر يقرا مهام اللي تحته', getDocs(query(collection(acc, 'tasks'), where('empId', '==', 'M2'))), true);
await t('5: مدير القسم يقرا مهام قسمه', getDoc(D(mh, 'tasks/TM2')), true);
await t('5: مدير قسم ثاني ما يقرا', getDoc(D(acch, 'tasks/TM2')), false);
await t('5: المدير المباشر يقرا بطاقة اللي تحته', getDoc(D(acc, 'employees/M2')), true);
await t('5: المسؤول يقرا مهام الفريق حقته (بدون القسم)', getDocs(query(collection(m2, 'teamTasks'), where('assigneeId', '==', 'M2'))), true);
await t('5: المدير المباشر يقرا مهام الفريق للي تحته', getDocs(query(collection(acc, 'teamTasks'), where('assigneeId', '==', 'M2'))), true);
await t('5: غيرهم ما يقرا مهام الفريق', getDocs(query(collection(acch, 'teamTasks'), where('assigneeId', '==', 'M2'))), false);
// 13) ربط الهدر بمادة المخزون (للتكلفة)
await t('13: تسجيل الهدر مع ربطه بمادة المخزون', updateDoc(D(a, 'waste/W9'), { status: 'registered', itemId: 'I1', itemName: 'x' }), true);
}
// ── فحص منتجات تطبيق رشف (appStock) ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await setDoc(doc(f, 'appStock/OB1'), { name: 'فرع 1', opsBranchId: 'BR1', ownerId: 'A', issues: [{ k: 'i:x', kind: 'item', state: 'oos' }] });
  await setDoc(doc(f, 'appStock/OB2'), { name: 'فرع 2', opsBranchId: 'BR2', ownerId: 'B', issues: [] });
});
await t('stk: السكربت يكتب حالة فرع', setDoc(D(integ, 'appStock/OB3'), { name: 'x', opsBranchId: 'BR1', issues: [] }), true);
await t('stk: السكربت يكتب المرجع وآخر تشغيل', setDoc(D(integ, 'appStock/_run'), { at: 'x' }), true);
await t('stk: السكربت ما يكتب الإعدادات', setDoc(D(integ, 'appStock/_cfg'), { map: {} }), false);
await t('stk: السكربت ما يكتب برا appStock', setDoc(D(integ, 'appConfig/main'), { z: 1 }, { merge: true }), false);
await t('stk: المدير العام يكتب الإعدادات', setDoc(D(sup, 'appStock/_cfg'), { map: { OB1: 'BR1' }, ignore: [], extra: [] }), true);
await t('stk: المشرف ما يكتب الإعدادات', setDoc(D(a, 'appStock/_cfg'), { extra: ['A'] }), false);
await t('stk: المشرف ما يغيّر حالة فرع', updateDoc(D(a, 'appStock/OB1'), { issues: [] }), false);
await t('stk: المشرف يقرا', getDocs(collection(a, 'appStock')), true);
await t('stk: شاشة الفرع تقرا حالة فرعها', getDocs(query(collection(br, 'appStock'), where('opsBranchId', '==', 'BR1'))), true);
await t('stk: شاشة الفرع ما تقرا فرع ثاني', getDoc(D(br, 'appStock/OB2')), false);
await t('stk: شاشة الفرع ما تقرا الكل', getDocs(collection(br, 'appStock')), false);
await t('stk: شاشة الفرع ما تكتب', updateDoc(D(br, 'appStock/OB1'), { issues: [] }), false);
await t('stk: الشفت الموقوف ما يقرا', getDoc(D(brP, 'appStock/OB1')), false);
await t('stk: التسويق (قسم إداري) ما يقرا', getDoc(D(m, 'appStock/OB1')), false);
await t('stk: السكربت يرسل تنبيه نفاد للمشرف', setDoc(D(integ, 'notifications/stk_OB1_2026122012_A'), { toId: 'A', kind: 'stock', title: 't', text: 'x', ref: { col: 'appStock', id: 'OB1' }, at: 'x', seen: false }), true);
await t('stk: المشرف يقرا تنبيهه', getDoc(D(a, 'notifications/stk_OB1_2026122012_A')), true);
await t('stk: مشرف ثاني ما يقرا التنبيه', getDoc(D(b, 'notifications/stk_OB1_2026122012_A')), false);
await t('stk: anon ما يقرا', getDoc(D(anon, 'appStock/OB1')), false);
// ── تحليل التسويق (mktDaily / mktSales) ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await setDoc(doc(f, 'employees/MK'), { name: 'mk', modules: ['mkt_dash'], supType: 'admin', userType: 'mkt' });
  await setDoc(doc(f, 'roles/U_mk'), { role: 'supervisor', empId: 'MK' });
  await setDoc(doc(f, 'mktDaily/2026-12-21'), { data: '{}' });
  await setDoc(doc(f, 'mktSales/2026-12-21'), { data: '{}' });
});
const mk = db('U_mk');
await t('mk: عنده القسم يقرا التحليل', getDoc(D(mk, 'mktDaily/2026-12-21')), true);
await t('mk: عنده القسم ما يقرا مبيعات الفروع', getDoc(D(mk, 'mktSales/2026-12-21')), false);
await t('mk: عنده القسم ما يكتب', setDoc(D(mk, 'mktDaily/2026-12-21'), { data: 'x' }), false);
for (const [n, x] of [['تسويق بدون القسم', m], ['مشرف فروع', a], ['شاشة الفرع', br], ['بدون دخول', anon]]) {
  await t('mk: ' + n + ' ما يقرا التحليل', getDoc(D(x, 'mktDaily/2026-12-21')), false);
  await t('mk: ' + n + ' ما يقرا المبيعات', getDoc(D(x, 'mktSales/2026-12-21')), false);
}
await t('mk: المدير العام يقرا التحليل', getDoc(D(sup, 'mktDaily/2026-12-21')), true);
await t('mk: المدير العام يقرا المبيعات', getDoc(D(sup, 'mktSales/2026-12-21')), true);
await t('mk: المدير العام ما يعدّل رقم', setDoc(D(sup, 'mktDaily/2026-12-21'), { data: 'x' }), false);
await t('mk: السكربت يكتب التحليل', setDoc(D(integ, 'mktDaily/2026-12-22'), { data: '{}' }), true);
await t('mk: السكربت يكتب المبيعات', setDoc(D(integ, 'mktSales/2026-12-22'), { data: '{}' }), true);
// ── تقارير المخزون (invReports) ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await setDoc(doc(f, 'employees/IVU'), { name: 'iv', modules: ['inv_reports'], supType: 'admin', userType: 'wh' });
  await setDoc(doc(f, 'roles/U_iv'), { role: 'supervisor', empId: 'IVU' });
  await setDoc(doc(f, 'invReports/current'), { data: '{}' });
});
const iv = db('U_iv');
await t('iv: عنده القسم يقرا', getDoc(D(iv, 'invReports/current')), true);
await t('iv: عنده القسم ما يكتب', setDoc(D(iv, 'invReports/current'), { data: 'x' }), false);
for (const [n, x] of [['قسم ثاني', mk], ['مشرف فروع', a], ['شاشة الفرع', br], ['بدون دخول', anon]])
  await t('iv: ' + n + ' ما يقرا', getDoc(D(x, 'invReports/current')), false);
await t('iv: المدير العام يقرا', getDoc(D(sup, 'invReports/current')), true);
await t('iv: المدير العام ما يعدّل', setDoc(D(sup, 'invReports/current'), { data: 'x' }), false);
await t('iv: السكربت يكتب', setDoc(D(integ, 'invReports/current'), { data: '{}' }), true);
// ── تعديل التقويم (calendar_edit) وطلب المدير العام ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await setDoc(doc(f, 'roles/U_ce'), { role: 'supervisor', empId: 'CE' });
  await setDoc(doc(f, 'employees/CE'), { name: 'ce', modules: ['calendar_edit'], supType: 'admin', userType: 'mkt' });
});
const ce = db('U_ce');
await t('cal: اللي عنده «تعديل التقويم» يضيف شهر جديد', setDoc(D(ce, 'opsCalendar/2027-01'), { events: [{ id: 'e1' }], updatedAt: 'x' }), true);
await t('cal: ويكتب مستند التكرار الشهري 0000-00', setDoc(D(ce, 'opsCalendar/0000-00'), { events: [{ id: 'r1', day: 31 }], updatedAt: 'x' }), true);
await t('cal: تسويق بدون الصلاحية ما يكتب التكرار', updateDoc(D(m, 'opsCalendar/0000-00'), { events: [] }), false);
await t('cal: ويعدّل شهر موجود', updateDoc(D(ce, 'opsCalendar/2027-01'), { notes: 'n', updatedAt: 'y' }), true);
await t('cal: ما يحذف الشهر', deleteDoc(D(ce, 'opsCalendar/2027-01')), false);
await t('cal: ما يكتب برقم غير شهر', setDoc(D(ce, 'opsCalendar/x'), { events: [] }), false);
await t('cal: ما يضيف حقول غريبة', updateDoc(D(ce, 'opsCalendar/2027-01'), { hack: 1 }), false);
await t('cal: تسويق بدون الصلاحية ما يكتب', updateDoc(D(m, 'opsCalendar/2027-01'), { notes: 'h' }), false);
await t('cal: مشرف فروع بدون الصلاحية ما يكتب', updateDoc(D(a, 'opsCalendar/2027-01'), { notes: 'h' }), false);
await t('cal: الصلاحية ما تفتح الإعدادات', setDoc(D(ce, 'appConfig/main'), { z: 1 }, { merge: true }), false);
await t('gm: التسويق يرفع طلب للمدير العام', setDoc(D(m, 'requests/GM1'), { requesterId: 'M', fromDept: 'mkt', toDept: 'gm', status: 'in_progress', executor: { who: 'admin' } }), true);
await t('gm: رافع الطلب يعلّق عليه', updateDoc(D(m, 'requests/GM1'), { comments: ['x'] }), true);
await t('gm: المدير العام ينفّذه', updateDoc(D(sup, 'requests/GM1'), { status: 'done' }), true);
await t('gm: موظف قسم ثاني ما يعدّله', updateDoc(D(acc, 'requests/GM1'), { comments: ['y'] }), false);
// ── حضور حسابات الأقسام من نفس الحساب (employees.att.enabled) ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  for (const x of ['AT1', 'AT2']) { await setDoc(doc(f, 'roles/U_' + x), { role: 'supervisor', empId: x }); await setDoc(doc(f, 'employees/' + x), { name: x, modules: [], supType: 'admin', userType: 'mkt', att: { enabled: true } }); }
  await setDoc(doc(f, 'attLogs/emp_AT2_2026-12-22'), { subId: 'emp_AT2', date: '2026-12-22', in: { hm: '08:00' } });
  await setDoc(doc(f, 'attLeaves/LA2'), { subId: 'emp_AT2', status: 'pending' });
});
// التاريخ والوقت لازم يطابقون ساعة الخادم بتوقيت الرياض
const ruh = (min = 0) => new Date(Date.now() + 3 * 36e5 + min * 6e4).toISOString(), TD = ruh().slice(0, 10), HM = ruh().slice(11, 16);
const at = db('U_AT1'), LOG = 'attLogs/emp_AT1_' + TD;
await t('att: حساب القسم يقرا سجله قبل ما ينوجد', getDoc(D(at, LOG)), true);
await t('att: ما يسجّل بوقت مزوّر', setDoc(D(at, LOG), { subId: 'emp_AT1', date: TD, in: { hm: ruh(-90).slice(11, 16) } }), false);
await t('att: ما يسجّل ليوم قديم', setDoc(D(at, 'attLogs/emp_AT1_2026-01-05'), { subId: 'emp_AT1', date: '2026-01-05', in: { hm: HM } }), false);
await t('att: يسجّل حضوره', setDoc(D(at, LOG), { subId: 'emp_AT1', date: TD, in: { hm: HM } }), true);
await t('att: ما يعدّل حضوره', updateDoc(D(at, LOG), { in: { hm: '07:00' } }), false);
await t('att: ما ينصرف بوقت مزوّر', updateDoc(D(at, LOG), { out: { hm: ruh(120).slice(11, 16) } }), false);
await t('att: يسجّل انصرافه', updateDoc(D(at, LOG), { out: { hm: HM } }), true);
await t('att: ما يعدّل انصرافه', updateDoc(D(at, LOG), { out: { hm: '17:00' } }), false);
await t('att: ما يسجّل لزميله', setDoc(D(at, 'attLogs/emp_AT2_2026-12-23'), { subId: 'emp_AT2', date: '2026-12-23', in: {} }), false);
await t('att: ما يقرا سجل زميله', getDoc(D(at, 'attLogs/emp_AT2_2026-12-22')), false);
await t('att: يربط جواله هو', setDoc(D(at, 'attDevices/U_AT1'), { credId: 'x' }), true);
await t('att: ما يفك ربط جواله بنفسه', deleteDoc(D(at, 'attDevices/U_AT1')), false);
await t('att: ما يربط جوال زميله', setDoc(D(at, 'attDevices/U_AT2'), { credId: 'x' }), false);
await t('att: يقرا موقع المكتب', getDoc(D(at, 'attGeo/G')), true);
await t('att: ما يغيّر الموقع', setDoc(D(at, 'attGeo/loc_x'), { lat: 1 }), false);
await t('att: يرفع صورته', addDoc(collection(at, 'attPhotos'), { subId: 'emp_AT1' }), true);
await t('att: ما يرفع صورة باسم زميله', addDoc(collection(at, 'attPhotos'), { subId: 'emp_AT2' }), false);
await t('att: يطلب إجازة ويقرا إجازاته', (async () => { await addDoc(collection(at, 'attLeaves'), { subId: 'emp_AT1', status: 'pending' }); await getDocs(query(collection(at, 'attLeaves'), where('subId', '==', 'emp_AT1'))); })(), true);
await t('att: ما يعتمد إجازته', addDoc(collection(at, 'attLeaves'), { subId: 'emp_AT1', status: 'approved' }), false);
await t('att: ما يقرا إجازة زميله', getDoc(D(at, 'attLeaves/LA2')), false);
await t('att: ما يغيّر إعدادات حضوره', updateDoc(D(at, 'employees/AT1'), { att: { enabled: true, start: '12:00' } }), false);
await t('att: الحضور شغّال لأي حساب قسم بدون تفعيل', setDoc(D(m, 'attLogs/emp_M_' + TD), { subId: 'emp_M', date: TD, in: { hm: HM } }), true);
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); await setDoc(doc(f, 'roles/U_AT0'), { role: 'supervisor', empId: 'AT0' }); await setDoc(doc(f, 'employees/AT0'), { name: '0', modules: [], supType: 'admin', userType: 'mkt', att: { enabled: false } }); });
await t('att: اللي انوقف حضوره ما يسجّل', setDoc(D(db('U_AT0'), 'attLogs/emp_AT0_' + TD), { subId: 'emp_AT0', date: TD, in: { hm: HM } }), false);
await t('att: بدون حساب ما يسجّل', setDoc(D(env.unauthenticatedContext().firestore(), 'attLogs/emp_M_2026-12-23'), { subId: 'emp_M', date: '2026-12-23', in: {} }), false);
// ── دوام كل الموظفين (att_all: الموارد البشرية) ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  await setDoc(doc(f, 'roles/U_HA'), { role: 'supervisor', empId: 'HA' });
  await setDoc(doc(f, 'employees/HA'), { name: 'ha', modules: ['att_all'], supType: 'admin', userType: 'hr', att: { enabled: true, start: '08:00' } });
  await setDoc(doc(f, 'employees/HW'), { name: 'hw', modules: [], supType: 'admin', userType: 'mkt' });
  await setDoc(doc(f, 'subEmployees/HS'), { name: 'hs', supervisorId: 'B', att: { enabled: true, uid: 'U_hs', start: '08:00' } });
  await setDoc(doc(f, 'roles/U_hs'), { role: 'staff', subId: 'HS', supervisorId: 'B', branchId: 'BR1' });
  await setDoc(doc(f, 'attDevices/U_hs'), { credId: 'x' });
  await setDoc(doc(f, 'attLeaves/HL'), { subId: 'HS', status: 'pending' });
  await setDoc(doc(f, 'attPhotos/HP'), { subId: 'HS' });
});
const hr2 = db('U_HA'), ATT = { enabled: true, branchId: 'BR2', branchName: 'x', start: '09:00', end: '17:00', off: [5] };
for (const c of ['subEmployees', 'employees', 'attLogs', 'attLeaves', 'attGeo']) await t('hr: يقرا ' + c, getDocs(collection(hr2, c)), true);
for (const c of ['attPhotos', 'attDevices', 'empProfiles', 'roles', 'salesActual', 'bonusData', 'incomeShifts', 'visits2']) await t('hr: ما يقرا ' + c, getDocs(collection(hr2, c)), false);
await t('hr: يضبط دوام موظف فرع', updateDoc(D(hr2, 'subEmployees/HS'), { att: { ...ATT, uid: 'U_hs' } }), true);
await t('hr: يضبط دوام موظف بدون كلمة سر', updateDoc(D(hr2, 'subEmployees/S1'), { att: ATT }), true);
await t('hr: ما يغيّر حساب دخول الموظف', updateDoc(D(hr2, 'subEmployees/HS'), { att: { ...ATT, uid: 'U_HA' } }), false);
await t('hr: ما يشيل حساب دخول الموظف', updateDoc(D(hr2, 'subEmployees/HS'), { att: ATT }), false);
await t('hr: ما يعدّل بيانات ثانية للموظف', updateDoc(D(hr2, 'subEmployees/HS'), { name: 'z' }), false);
await t('hr: ما ينقل الموظف لمشرف ثاني', updateDoc(D(hr2, 'subEmployees/HS'), { att: { ...ATT, uid: 'U_hs' }, supervisorId: 'A' }), false);
await t('hr: ما يحذف موظف', deleteDoc(D(hr2, 'subEmployees/HS')), false);
await t('hr: يضبط دوام حساب قسم', updateDoc(D(hr2, 'employees/HW'), { att: ATT }), true);
await t('hr: ما يغيّر أقسام حساب', updateDoc(D(hr2, 'employees/HW'), { modules: ['income'] }), false);
await t('hr: ما يضبط دوامه هو', updateDoc(D(hr2, 'employees/HA'), { att: ATT }), false);
await t('hr: ما يعطي نفسه قسم', updateDoc(D(hr2, 'employees/HA'), { modules: ['att_all', 'income'] }), false);
await t('hr: يحدّث مكان ووقت حساب الموظف', updateDoc(D(hr2, 'roles/U_hs'), { branchId: 'BR2', branchName: 'x', start: '09:00', end: '17:00' }), true);
await t('hr: ما يغيّر دور حساب الموظف', updateDoc(D(hr2, 'roles/U_hs'), { role: 'super' }), false);
await t('hr: ما يغيّر موظف الحساب', updateDoc(D(hr2, 'roles/U_hs'), { subId: 'S1' }), false);
await t('hr: ما يعدّل حساب مشرف', updateDoc(D(hr2, 'roles/U_a'), { branchId: 'BR2' }), false);
await t('hr: ما ينشئ حساب دخول', setDoc(D(hr2, 'roles/U_new9'), { role: 'staff', subId: 'HS', supervisorId: 'B' }), false);
await t('hr: ما يعتمد إجازة', updateDoc(D(hr2, 'attLeaves/HL'), { status: 'approved', decidedBy: 'x', decidedAt: 'x' }), false);
await t('hr: ما يعدّل سجل حضور', updateDoc(D(hr2, 'attLogs/emp_AT2_2026-12-22'), { in: { hm: '07:00' } }), false);
await t('hr: ما يفك ربط جوال', deleteDoc(D(hr2, 'attDevices/U_hs')), false);
await t('hr: ما يغيّر مواقع الفروع', setDoc(D(hr2, 'attGeo/G'), { lat: 1 }), false);
await t('hr: قسم بدون الصلاحية ما يقرا الموظفين', getDocs(collection(m, 'subEmployees')), false);
await t('hr: قسم بدون الصلاحية ما يضبط دوام', updateDoc(D(m, 'subEmployees/HS'), { att: { ...ATT, uid: 'U_hs' } }), false);
// ── دليل التشغيل (policies): للإدارة بس ──
await env.withSecurityRulesDisabled(async c => {
  const f = c.firestore();
  for (const x of ['all', 'mkt', 'acc', 'branch']) await setDoc(doc(f, 'policies/' + x), { version: 1, sections: [] });
  await setDoc(doc(f, 'policyArchive/all_v1'), { version: 1 });
  await setDoc(doc(f, 'policyQuestions/PQ1'), { byId: 'M', question: 'x', status: 'new' });
  await setDoc(doc(f, 'roles/U_mnS'), { role: 'supervisor', empId: 'MNS' });
  await setDoc(doc(f, 'employees/MNS'), { name: 's', modules: ['manual'], supType: 'branch' });
});
const mnS = db('U_mnS'), PQ = { byId: 'M', byName: 'm', dept: 'mkt', question: 'متى نقفل؟', at: 'x', status: 'new' };
for (const [n, d] of [['مشرف فروع', a], ['مدير الجودة', q], ['مدير التشغيل', o], ['يوزر الشفت', br], ['موظف الفرع', db('U_st')], ['حساب الربط', integ], ['بدون دخول', anon]]) {
  await t('دليل: ' + n + ' ما يقرا المشترك', getDoc(D(d, 'policies/all')), false);
  await t('دليل: ' + n + ' ما يقرا القائمة', getDocs(collection(d, 'policies')), false);
  await t('دليل: ' + n + ' ما يقرا الأسئلة', getDocs(collection(d, 'policyQuestions')), false);
  await t('دليل: ' + n + ' ما يرسل سؤال', addDoc(collection(d, 'policyQuestions'), { ...PQ, byId: 'A' }), false);
}
await t('دليل: مشرف فروع ما يقرا نسخة «branch»', getDoc(D(a, 'policies/branch')), false);
await t('دليل: القسم الإداري يقرا المشترك', getDoc(D(m, 'policies/all')), true);
await t('دليل: القسم الإداري يقرا نسخة قسمه', getDoc(D(m, 'policies/mkt')), true);
await t('دليل: ما يقرا نسخة قسم ثاني', getDoc(D(m, 'policies/acc')), false);
await t('دليل: ما يقرا كل النسخ', getDocs(collection(m, 'policies')), false);
await t('دليل: ما يقرا الأرشيف', getDoc(D(m, 'policyArchive/all_v1')), false);
await t('دليل: ما يعدّل الدليل', setDoc(D(m, 'policies/all'), { version: 2 }), false);
await t('دليل: مشرف معلّم له القسم يقرا', getDoc(D(mnS, 'policies/all')), true);
await t('دليل: يرسل سؤاله', addDoc(collection(m, 'policyQuestions'), PQ), true);
await t('دليل: ما يرسل باسم غيره', addDoc(collection(m, 'policyQuestions'), { ...PQ, byId: 'C' }), false);
await t('دليل: ما يرسل سؤال بجوابه', addDoc(collection(m, 'policyQuestions'), { ...PQ, answer: 'x' }), false);
await t('دليل: يقرا أسئلته', getDocs(query(collection(m, 'policyQuestions'), where('byId', '==', 'M'))), true);
await t('دليل: ما يقرا أسئلة غيره', getDoc(D(acc, 'policyQuestions/PQ1')), false);
await t('دليل: ما يعدّل السؤال', updateDoc(D(m, 'policyQuestions/PQ1'), { answer: 'x' }), false);
await t('دليل: المدير العام يقرا وينشر ويؤرشف ويجاوب', (async () => { await getDocs(collection(sup, 'policies')); await setDoc(D(sup, 'policies/all'), { version: 2 }); await setDoc(D(sup, 'policyArchive/all_v2'), { version: 2 }); await getDocs(collection(sup, 'policyQuestions')); await updateDoc(D(sup, 'policyQuestions/PQ1'), { answer: 'x', status: 'answered' }); })(), true);
// ── الرسائل (chats): بين أعضائها بس ──
const CH = (by, o = {}) => ({ type: 'dm', name: '', members: ['A', 'M'], names: {}, createdBy: by, createdAt: 'x', lastAt: '', lastText: '', lastBy: '', lastByName: '', readAt: {}, ...o });
const chSend = (d, me, o = {}, c = {}, id = 'C1') => { const w = writeBatch(d);
  w.set(D(d, `chats/${id}/messages/${me}${Math.random()}`), { by: me, byName: 'x', text: 'هلا', at: serverTimestamp(), ...o });
  w.update(D(d, `chats/${id}`), { lastText: 'هلا', lastBy: me, lastByName: 'x', lastAt: serverTimestamp(), [`readAt.${me}`]: serverTimestamp(), ...c }); return w.commit(); };
await t('chat: ينشئ محادثة فردية', setDoc(D(a, 'chats/C1'), CH('A')), true);
await t('chat: ما ينشئ محادثة بين غيره', setDoc(D(a, 'chats/C2'), CH('A', { members: ['B', 'M'] })), false);
await t('chat: ما ينشئها باسم غيره', setDoc(D(a, 'chats/C2'), CH('M')), false);
await t('chat: الفردية شخصين بس', setDoc(D(a, 'chats/C2'), CH('A', { members: ['A', 'B', 'M'] })), false);
await t('chat: ما ينشئها برسالة جاهزة باسم غيره', setDoc(D(a, 'chats/C2'), CH('A', { lastBy: 'M', lastText: 'x' })), false);
await t('chat: المدير العام ينشئ مجموعة', setDoc(D(sup, 'chats/G1'), CH('admin', { type: 'group', name: 'ف', members: ['admin', 'A', 'B'] })), true);
await t('chat: يرسل رسالة', chSend(a, 'A'), true);
await t('chat: الطرف الثاني يرد', chSend(m, 'M'), true);
await t('chat: ما يرسل باسم غيره', chSend(a, 'A', { by: 'M' }), false);
await t('chat: ما يزوّر الوقت', chSend(a, 'A', { at: Timestamp.fromMillis(0) }), false);
await t('chat: ما يعلّم غيره قرا', updateDoc(D(a, 'chats/C1'), { 'readAt.M': serverTimestamp() }), false);
await t('chat: يعلّم نفسه قرا', updateDoc(D(a, 'chats/C1'), { 'readAt.A': serverTimestamp() }), true);
await t('chat: اللي برا المحادثة ما يرسل', chSend(b, 'B'), false);
const chm = (d, id = 'C1') => getDocs(query(collection(d, `chats/${id}/messages`), orderBy('at', 'desc'), limit(40)));
await t('chat: العضو يقرا الرسايل', chm(m), true);
await t('chat: غير العضو ما يقراها', chm(b), false);
await t('chat: المدير العام ما يقرا محادثة مو فيها', chm(sup), false);
await t('chat: المدير العام ما يقرا بيانات المحادثة', getDoc(D(sup, 'chats/C1')), false);
await t('chat: حساب الربط ما يقراها', chm(integ), false);
await t('chat: حساب الفرع ما يقراها', chm(br), false);
await t('chat: قائمة محادثاتي', getDocs(query(collection(a, 'chats'), where('members', 'array-contains', 'A'))), true);
await t('chat: قائمة محادثات المدير العام', getDocs(query(collection(sup, 'chats'), where('members', 'array-contains', 'admin'))), true);
await t('chat: ما يطلب محادثات غيره', getDocs(query(collection(b, 'chats'), where('members', 'array-contains', 'A'))), false);
await t('chat: ما يقرا كل المحادثات', getDocs(collection(sup, 'chats')), false);
await t('chat: العضو ما يضيف أعضاء', updateDoc(D(a, 'chats/G1'), { members: ['admin', 'A', 'B', 'M'] }), false);
await t('chat: منشئ المجموعة يشيل عضو', updateDoc(D(sup, 'chats/G1'), { members: ['admin', 'A'] }), true);
await t('chat: اللي انشال ما يقرا', getDoc(D(b, 'chats/G1')), false);
await t('chat: الفردية ما ينضاف لها أحد', updateDoc(D(a, 'chats/C1'), { members: ['A', 'M', 'B'] }), false);
await t('chat: ملف في المحادثة', setDoc(D(a, 'chats/C1/files/F1'), { by: 'A', data: 'x' }), true);
await t('chat: غير العضو ما يفتح الملف', getDoc(D(b, 'chats/C1/files/F1')), false);
await t('chat: الرسالة ما تنحذف', (async () => { const s = await chm(a); await deleteDoc(s.docs[0].ref); })(), false);
await t('chat: ولا المدير العام يحذف المحادثة', deleteDoc(D(sup, 'chats/G1')), false);
// ── إشعارات الجوال (pushSubs) ──
const PS = (who, o = {}) => ({ who, endpoint: 'https://fcm.googleapis.com/x', p256dh: 'k', auth: 'a', ua: 'Android', at: 'x', ...o });
await t('push: يسجّل جواله', setDoc(D(a, 'pushSubs/A_1'), PS('A')), true);
await t('push: يحدّثه', setDoc(D(a, 'pushSubs/A_1'), PS('A', { at: 'y' })), true);
await t('push: المدير العام يسجّل جواله', setDoc(D(sup, 'pushSubs/admin_1'), PS('admin')), true);
await t('push: ما يسجّل باسم غيره', setDoc(D(a, 'pushSubs/M_1'), PS('M')), false);
await t('push: ما ياخذ سجل غيره', setDoc(D(b, 'pushSubs/A_1'), PS('B')), false);
await t('push: حقل زيادة مرفوض', setDoc(D(a, 'pushSubs/A_2'), PS('A', { x: 1 })), false);
await t('push: غيره ما يقراه', getDoc(D(b, 'pushSubs/A_1')), false);
await t('push: ولا المدير العام يقرا جوال غيره', getDoc(D(sup, 'pushSubs/A_1')), false);
await t('push: السكربت يقرا', getDocs(query(collection(integ, 'pushSubs'), where('who', '==', 'A'))), true);
await t('push: السكربت ما يضيف', setDoc(D(integ, 'pushSubs/A_3'), PS('A')), false);
await t('push: الفرع ما يسجّل', setDoc(D(br, 'pushSubs/x'), PS('')), false);
await t('push: غيره ما يحذفه', deleteDoc(D(b, 'pushSubs/A_1')), false);
await t('push: يحذف جواله', deleteDoc(D(a, 'pushSubs/A_1')), true);
await t('push: السكربت يحذف المنتهي', deleteDoc(D(integ, 'pushSubs/admin_1')), true);
// ── بيانات الموظف الشخصية: صاحبها، ومديره المباشر، والمدير العام بس ──
await env.withSecurityRulesDisabled(async c => { const d = c.firestore(), S = (p, v) => setDoc(doc(d, p), v), at = { enabled: true };
  for (const [u, e] of [['P1', 'P1'], ['P2', 'P2'], ['P3', 'P3'], ['PH', 'PH']]) await S('roles/U_' + u, { role: 'supervisor', empId: e });
  await S('employees/P1', { name: 'p1', supType: 'admin', userType: 'pfd', managerId: 'admin', att: at });
  await S('employees/P2', { name: 'p2', supType: 'admin', userType: 'pfd', managerId: '', att: at });
  await S('employees/P3', { name: 'p3', supType: 'admin', userType: 'pfd', managerId: 'A' });
  await S('employees/PH', { name: 'ph', supType: 'admin', userType: 'pfd', deptHead: true, att: at });
  await S('empProfiles/emp_P3', { subId: 'emp_P3', vals: { a: '1' } }); });
const PF = (id, x) => ({ subId: id, name: 'n', vals: { natId: '1' }, at: 'x', reopen: false, ...x });
const p1 = db('U_P1'), p2 = db('U_P2'), p3 = db('U_P3'), ph = db('U_PH'), pst = db('U_st'), pstB = db('U_stB');
await t('بيانات: يقرا سجله وهو فاضي', getDoc(D(p1, 'empProfiles/emp_P1')), true);
await t('بيانات: يعبيها أول مرة', setDoc(D(p1, 'empProfiles/emp_P1'), PF('emp_P1')), true);
await t('بيانات: ما يعدّلها بعدها', setDoc(D(p1, 'empProfiles/emp_P1'), PF('emp_P1', { at: 'y' })), false);
await t('بيانات: ما يعبي باسم غيره', setDoc(D(p1, 'empProfiles/emp_P2'), PF('emp_P2')), false);
await t('بيانات: حقل زيادة مرفوض', setDoc(D(p2, 'empProfiles/emp_P2'), PF('emp_P2', { x: 1 })), false);
await t('بيانات: الثاني يعبي', setDoc(D(p2, 'empProfiles/emp_P2'), PF('emp_P2')), true);
await t('بيانات: يعبي بدون تفعيل الحضور (بعد السماح)', (async () => { await updateDoc(D(sup, 'empProfiles/emp_P3'), { reopen: true }); await setDoc(D(p3, 'empProfiles/emp_P3'), PF('emp_P3')); })(), true);
await t('بيانات: موظف الفرع يعبي', setDoc(D(pst, 'empProfiles/S1'), PF('S1')), true);
await t('بيانات: زميله ما يقراها', getDoc(D(p2, 'empProfiles/emp_P1')), false);
await t('بيانات: موظف فرع ثاني ما يقراها', getDoc(D(pstB, 'empProfiles/S1')), false);
await t('بيانات: مدير القسم يقرا «تلقائي»', getDoc(D(ph, 'empProfiles/emp_P2')), true);
await t('بيانات: مدير القسم ما يقرا اللي تحت المدير العام', getDoc(D(ph, 'empProfiles/emp_P1')), false);
await t('بيانات: مدير القسم ما يقرا اللي له مدير ثاني', getDoc(D(ph, 'empProfiles/emp_P3')), false);
await t('بيانات: المدير المباشر يقرا', getDoc(D(a, 'empProfiles/emp_P3')), true);
await t('بيانات: المشرف يقرا موظف فرعه', getDoc(D(a, 'empProfiles/S1')), true);
await t('بيانات: مشرف ثاني ما يقرا موظف الفرع', getDoc(D(b, 'empProfiles/S1')), false);
await t('بيانات: مشرف ثاني ما يقرا حساب القسم', getDoc(D(b, 'empProfiles/emp_P1')), false);
await t('بيانات: المشرف ما يسحب القائمة', getDocs(collection(a, 'empProfiles')), false);
await t('بيانات: المدير المباشر ما يعدّل', updateDoc(D(a, 'empProfiles/S1'), { reopen: true }), false);
await t('بيانات: حساب الربط ما يقرا', getDoc(D(integ, 'empProfiles/S1')), false);
await t('بيانات: حساب الفرع ما يقرا', getDoc(D(br, 'empProfiles/S1')), false);
await t('بيانات: بدون دخول ما يقرا', getDoc(D(anon, 'empProfiles/S1')), false);
await t('بيانات: المدير العام يقرا الكل', getDocs(collection(sup, 'empProfiles')), true);
await t('بيانات: المدير العام يسمح بالتعديل', updateDoc(D(sup, 'empProfiles/emp_P1'), { reopen: true }), true);
await t('بيانات: يعدّلها بعد السماح', setDoc(D(p1, 'empProfiles/emp_P1'), PF('emp_P1', { at: 'z' })), true);
await t('بيانات: وتقفل بعدها', setDoc(D(p1, 'empProfiles/emp_P1'), PF('emp_P1', { at: 'w' })), false);
// رصيد الإجازات (lv) في نفس السجل
const lvD = { start: '2026-01-01', annual: 21, adj: [] };
await t('رصيد: المدير العام يكتبه', setDoc(D(sup, 'empProfiles/emp_P1'), { lv: lvD }, { merge: true }), true);
await t('رصيد: صاحبه يقراه', getDoc(D(p1, 'empProfiles/emp_P1')), true);
await t('رصيد: زميله ما يقراه', getDoc(D(p2, 'empProfiles/emp_P1')), false);
await t('رصيد: صاحبه ما يعدّله', updateDoc(D(p1, 'empProfiles/emp_P1'), { 'lv.annual': 90 }), false);
await updateDoc(D(sup, 'empProfiles/emp_P1'), { reopen: true });
await t('رصيد: ما يعدّله حتى وبياناته مفتوحة', setDoc(D(p1, 'empProfiles/emp_P1'), PF('emp_P1', { lv: { ...lvD, annual: 90 } })), false);
await t('رصيد: ما يمسحه وهو يعبي بياناته', setDoc(D(p1, 'empProfiles/emp_P1'), PF('emp_P1')), false);
await t('رصيد: يعبي بياناته والرصيد زي ما هو', setDoc(D(p1, 'empProfiles/emp_P1'), PF('emp_P1', { at: 'q' }), { merge: true }), true);
await env.withSecurityRulesDisabled(async c => { await deleteDoc(doc(c.firestore(), 'empProfiles/S2')); });
await t('رصيد: ما يبدأ رصيد لنفسه', setDoc(D(pstB, 'empProfiles/S2'), PF('S2', { lv: lvD })), false);
await setDoc(D(sup, 'empProfiles/S2'), { subId: 'S2', name: 'n', lv: lvD });
await t('رصيد: يعبي بياناته بعد ما انكتب رصيده', setDoc(D(pstB, 'empProfiles/S2'), PF('S2'), { merge: true }), true);
await t('رصيد: وتقفل بعدها', setDoc(D(pstB, 'empProfiles/S2'), PF('S2', { at: 'y2' }), { merge: true }), false);
await t('رصيد: المشرف المباشر يقراه', getDoc(D(b, 'empProfiles/S2')), true);
await t('رصيد: مشرف ثاني ما يقراه', getDoc(D(a, 'empProfiles/S2')), false);
await t('رصيد: المشرف ما يعدّله', updateDoc(D(b, 'empProfiles/S2'), { 'lv.annual': 90 }), false);
await t('بطاقة: موظف الفرع يقرا بطاقته', getDoc(D(pstB, 'subEmployees/S2')), true);
await t('بطاقة: وما يقرا بطاقة غيره', getDoc(D(pstB, 'subEmployees/S1')), false);
// ── موظفين القسم: مدير القسم يضيف ويسمّي ويعطي صلاحيات ──
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S = (p, v) => setDoc(doc(f, p), v);
  for (const x of ['TMH', 'TM1', 'TM2', 'TM3']) await S('roles/U_' + x, { role: 'supervisor', empId: x });
  const K = { supType: 'admin', userType: 'tmd', role: 'r' };
  await S('employees/TMH', { name: 'h', ...K, deptHead: true, modules: ['complaints', 'team_tasks', 'income'] });
  await S('employees/TM1', { name: '1', ...K, managerId: '', modules: ['complaints'], authUid: 'U_TM1' });
  await S('employees/TM2', { name: '2', ...K, managerId: 'admin', modules: [], authUid: 'U_TM2' });
  await S('employees/TM3', { name: '3', ...K, managerId: '', modules: ['budget'], authUid: 'U_TM3' });
  await S('employees/TM4', { name: '4', ...K, deptHead: true, modules: [] });
  await S('employees/TMX', { name: 'x', supType: 'admin', userType: 'other', role: 'r', modules: [] });
  await S('roles/U_TMO', { role: 'supervisor', empId: 'TMX' }); });
const th2 = db('U_TMH'), tm1 = db('U_TM1');
const NE = x => ({ name: 'n', role: 'مصممة', phone: '', modules: ['complaints'], points: {}, pin: '', supType: 'admin', userType: 'tmd', deptHead: false, opsMgr: false, bonusSet: true, managerId: 'TMH', createdAt: 'x', createdBy: 'TMH', ...x });
await t('قسم: مدير القسم يضيف موظف', setDoc(D(th2, 'employees/N1'), NE()), true);
for (const [n, x] of [['قسم ثاني', { userType: 'other' }], ['مشرف فروع', { supType: 'branch' }], ['مدير قسم', { deptHead: true }], ['مدير تشغيل', { opsMgr: true }], ['قسم مو عنده', { modules: ['equipment'] }], ['الدخل اليومي', { modules: ['income'] }], ['مدير ثاني', { managerId: 'A' }], ['باسم غيره', { createdBy: 'A' }], ['حقل زيادة', { att: { enabled: true } }], ['بدون اسم', { name: '' }]])
  await t('قسم: ما يضيف ' + n, setDoc(D(th2, 'employees/NX'), NE(x)), false);
await t('قسم: موظف عادي ما يضيف', setDoc(D(tm1, 'employees/NY'), NE({ createdBy: 'TM1', managerId: 'TM1' })), false);
await t('قسم: مشرف فروع ما يضيف', setDoc(D(a, 'employees/NZ'), NE({ createdBy: 'A', managerId: 'A' })), false);
await t('قسم: يصدر دخول للموظف الجديد', setDoc(D(th2, 'roles/U_N1'), { role: 'supervisor', empId: 'N1', inc: '' }), true);
await t('قسم: يربط الدخول بالبطاقة', updateDoc(D(th2, 'employees/N1'), { authUid: 'U_N1' }), true);
await t('قسم: يعلّم كلمته مؤقتة', updateDoc(D(th2, 'employees/N1'), { firstUid: 'U_N1' }), true);
await t('قسم: ما يعلّم كلمة مؤقتة لمدير قسم', updateDoc(D(th2, 'employees/TM4'), { firstUid: 'x' }), false);
await t('قسم: ما يعلّم معها شي ثاني', updateDoc(D(th2, 'employees/N1'), { firstUid: 'U_N2', points: 5 }), false);
await t('قسم: موظف عادي ما يعلّم', updateDoc(D(tm1, 'employees/N1'), { firstUid: 'y' }), false);
await t('قسم: ما يربط دخول شخص ثاني', updateDoc(D(th2, 'employees/N1'), { authUid: 'U_TMO' }), false);
await t('قسم: الموظف الجديد يقرا بطاقته', getDoc(D(db('U_N1'), 'employees/N1')), true);
await t('قسم: الموظف الجديد يعبي بياناته', setDoc(D(db('U_N1'), 'empProfiles/emp_N1'), PF('emp_N1')), true);
await t('قسم: المدير يقرا بياناته', getDoc(D(th2, 'empProfiles/emp_N1')), true);
await t('قسم: ما يصدر دخول مدير عام', setDoc(D(th2, 'roles/U_Z1'), { role: 'super', empId: 'N1', inc: '' }), false);
await t('قسم: ما يصدر دخول بصلاحية الدخل', setDoc(D(th2, 'roles/U_Z2'), { role: 'supervisor', empId: 'N1', inc: 'yes' }), false);
for (const [n, e] of [['نفسه', 'TMH'], ['مدير قسم', 'TM4'], ['اللي تحت المدير العام', 'TM2'], ['اللي عنده قسم مو عند المدير', 'TM3'], ['قسم ثاني', 'TMX'], ['مشرف فروع', 'A']])
  await t('قسم: ما يصدر دخول لـ' + n, setDoc(D(th2, 'roles/U_Z3'), { role: 'supervisor', empId: e, inc: '' }), false);
await t('قسم: ما يغيّر حساب موجود', setDoc(D(th2, 'roles/U_TMO'), { role: 'supervisor', empId: 'N1', inc: '' }), false);
const UP = x => ({ updatedBy: 'TMH', updatedAt: 'y', ...x });
await t('قسم: يغيّر المسمى والصلاحيات', updateDoc(D(th2, 'employees/TM1'), UP({ role: 'خدمة عملاء', modules: ['complaints', 'team_tasks'] })), true);
await t('قسم: ما يعطي قسم مو عنده', updateDoc(D(th2, 'employees/TM1'), UP({ modules: ['mkt_dash'] })), false);
await t('قسم: ما يعطي الدخل', updateDoc(D(th2, 'employees/TM1'), UP({ modules: ['income'] })), false);
await t('قسم: قسم أعطاه المدير العام يبقى', updateDoc(D(th2, 'employees/TM3'), UP({ role: 'x', modules: ['budget', 'complaints'] })), true);
await t('قسم: ما يرقّي موظف', updateDoc(D(th2, 'employees/TM1'), UP({ deptHead: true })), false);
await t('قسم: الدوام لحاله، مو مع تعديل ثاني', updateDoc(D(th2, 'employees/TM1'), UP({ role: 'z', att: { enabled: true } })), false);
await t('قسم: ما يعدّل نفسه', updateDoc(D(th2, 'employees/TMH'), UP({ modules: ['complaints'] })), false);
await t('قسم: ما يعدّل اللي تحت المدير العام', updateDoc(D(th2, 'employees/TM2'), UP({ role: 'x' })), false);
await t('قسم: ما يعدّل قسم ثاني', updateDoc(D(th2, 'employees/TMX'), UP({ role: 'x' })), false);
await t('قسم: ما يحذف بطاقة', deleteDoc(D(th2, 'employees/TM1')), false);
await t('قسم: يوقف دخول موظفه', deleteDoc(D(th2, 'roles/U_TM1')), true);
await t('قسم: ما يوقف دخول اللي تحت المدير العام', deleteDoc(D(th2, 'roles/U_TM2')), false);
await t('قسم: ما يوقف دخول المدير العام', deleteDoc(D(th2, 'roles/U_super')), false);
await t('قسم: ما يقرا حسابات الدخول', getDoc(D(th2, 'roles/U_N1')), false);
// ── حسابات الحضور وصور الوجوه (فحص 27/12) ──
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S = (p, v) => setDoc(doc(f, p), v);
  await S('subEmployees/SX', { name: 'x', supervisorId: 'B' }); await S('subEmployees/SY', { name: 'y', supervisorId: 'A' });
  await S('attPhotos/PX', { subId: 'SX', date: TD }); await S('attPhotos/PY', { subId: 'SY', date: TD }); await S('attPhotos/PE', { subId: 'emp_AT1' }); });
const SF = x => ({ role: 'staff', supervisorId: 'A', ...x });
await t('حضور: مشرف ينشئ حساب لموظفه', setDoc(D(a, 'roles/U_SY'), SF({ subId: 'SY' })), true);
await t('حضور: ما ينشئ حساب برقم موظف غيره', setDoc(D(a, 'roles/U_SX'), SF({ subId: 'SX' })), false);
await t('حضور: ما ينشئ حساب برقم حساب قسم', setDoc(D(a, 'roles/U_SE'), SF({ subId: 'emp_AT1' })), false);
await t('حضور: ما يحوّل حساب موظفه لرقم ثاني', updateDoc(D(a, 'roles/U_SY'), { subId: 'emp_AT1' }), false);
await t('حضور: موظف قسم ما ينشئ حساب حضور', setDoc(D(at, 'roles/U_SZ'), { role: 'staff', supervisorId: 'AT1', subId: 'emp_AT2' }), false);
await t('حضور: ما ينفع لو سجّل موظف وهمي برقم حساب قسم', (async () => { await setDoc(D(a, 'subEmployees/emp_AT1'), { name: 'z', supervisorId: 'A' }).catch(() => {}); await setDoc(D(a, 'roles/U_SE'), SF({ subId: 'emp_AT1' })); })(), false);
await t('صور: المشرف يشوف صور موظفه', getDoc(D(a, 'attPhotos/PY')), true);
await t('صور: بحث الشاشة نفسه يشتغل لموظفه', getDocs(query(collection(a, 'attPhotos'), where('subId', '==', 'SY'), where('date', '==', TD))), true);
await t('صور: وما يشتغل لموظف غيره', getDocs(query(collection(a, 'attPhotos'), where('subId', '==', 'SX'), where('date', '==', TD))), false);
await t('صور: ما يشوف صور موظف غيره', getDoc(D(a, 'attPhotos/PX')), false);
await t('صور: ما يشوف صور حساب قسم', getDoc(D(a, 'attPhotos/PE')), false);
await t('صور: المدير العام يشوف', getDoc(D(sup, 'attPhotos/PE')), true);
// ── الهيكلة: مدير عام ← مدير قسم ← مشرف ← موظف (js/org.js) ──
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S = (p, v) => setDoc(doc(f, p), v);
  // H مدير قسم إداري، HS مشرف تحته، HE موظف تحت المشرف، HD موظف تحت المدير مباشرة، HG تحت المدير العام، H2 مدير قسم ثاني، HX موظفه، HM من قسم ثاني ومديره المباشر H
  // BH مدير قسم مشرفين الفروع، BS مشرف فروع تحته، BZ موظف فرع تحت BS
  for (const x of ['H', 'HS', 'HE', 'HD', 'HG', 'H2', 'HX', 'HM', 'BH', 'BS']) await S('roles/O_' + x, { role: 'supervisor', empId: 'o' + x });
  const K = { supType: 'admin', userType: 'od1', role: 'r', modules: [], att: { enabled: true, start: '09:00', end: '17:00' } }, B = { ...K, supType: 'branch', userType: 'obr' };
  await S('employees/oH', { name: 'h', ...K, deptHead: true }); await S('employees/oHS', { name: 'hs', ...K, managerId: '', authUid: 'O_HS' });
  await S('employees/oHE', { name: 'he', ...K, managerId: 'oHS', authUid: 'O_HE' }); await S('employees/oHD', { name: 'hd', ...K, managerId: '', authUid: 'O_HD' });
  await S('employees/oHG', { name: 'hg', ...K, managerId: 'admin' }); await S('employees/oH2', { name: 'h2', ...K, userType: 'od2', deptHead: true });
  await S('employees/oHX', { name: 'hx', ...K, userType: 'od2' }); await S('employees/oHM', { name: 'hm', ...K, userType: 'od2', managerId: 'oH' });
  await S('employees/oBH', { name: 'bh', ...B, deptHead: true }); await S('employees/oBS', { name: 'bs', ...B });
  await S('subEmployees/oBZ', { name: 'bz', supervisorId: 'oBS', att: { enabled: true, uid: 'O_BZ', start: '08:00' } });
  await S('roles/O_BZ', { role: 'staff', subId: 'oBZ', supervisorId: 'oBS', start: '08:00' });
  for (const x of ['oH', 'oHS', 'oHE', 'oHD', 'oHG', 'oHX']) { await S('attLeaves/L_' + x, { subId: 'emp_' + x, status: 'pending', from: '2027-01-10', to: '2027-01-11' });
    await S('attLogs/emp_' + x + '_' + TD, { subId: 'emp_' + x, date: TD }); await S('attPhotos/ph_' + x, { subId: 'emp_' + x, date: TD }); }
  await S('attLeaves/L_oBZ', { subId: 'oBZ', status: 'pending', from: '2027-01-10', to: '2027-01-11' });
  await S('attLeaves/L_no', { subId: 'emp_oHD', status: 'pending', from: '2027-02-10', to: '2027-02-11' });
  for (const x of ['HD', 'HE', 'HX', 'H']) await S('attDevices/O_' + x, { credId: 'x' });
  await S('tasks/OT', { empId: 'oH', title: 't', status: 'pending' }); await S('tasks/OT2', { empId: 'oH2', title: 't', status: 'pending' });
  await S('taskFiles/OF', { taskId: 'OT', data: 'x' }); await S('taskFiles/OF2', { taskId: 'OT2', data: 'x' }); });
const oh = db('O_H'), ohs = db('O_HS'), ohd = db('O_HD'), oh2 = db('O_H2'), obh = db('O_BH'), obs = db('O_BS');
const AT2 = { att: { enabled: true, branchId: 'loc_1', branchName: 'x', start: '10:00', end: '18:00', off: [5] } };
await t('هيكلة: المدير يضبط دوام موظف تحته مباشرة', updateDoc(D(oh, 'employees/oHD'), AT2), true);
await t('هيكلة: ودوام المشرف', updateDoc(D(oh, 'employees/oHS'), AT2), true);
await t('هيكلة: ودوام اللي تحت المشرف', updateDoc(D(oh, 'employees/oHE'), AT2), true);
await t('هيكلة: وموظف من قسم ثاني هو مديره المباشر', updateDoc(D(oh, 'employees/oHM'), AT2), true);
await t('هيكلة: المشرف يضبط دوام موظفه', updateDoc(D(ohs, 'employees/oHE'), AT2), true);
for (const [n, w, x] of [['نفسه', oh, 'oH'], ['مدير قسم ثاني', oh, 'oH2'], ['موظف قسم ثاني', oh, 'oHX'], ['اللي تحت المدير العام مباشرة', oh, 'oHG'], ['موظف مديره من قسم ثاني', oh2, 'oHM']])
  await t('هيكلة: ما يضبط دوام ' + n, updateDoc(D(w, 'employees/' + x), AT2), false);
await t('هيكلة: المشرف ما يضبط نفسه', updateDoc(D(ohs, 'employees/oHS'), AT2), false);
await t('هيكلة: ولا مديره', updateDoc(D(ohs, 'employees/oH'), AT2), false);
await t('هيكلة: ولا زميله', updateDoc(D(ohs, 'employees/oHD'), AT2), false);
await t('هيكلة: الموظف ما يضبط أحد', updateDoc(D(ohd, 'employees/oHE'), AT2), false);
await t('هيكلة: ما ينقل موظفه لواحد مو مدير قسم', updateDoc(D(oh, 'employees/oHD'), { managerId: 'oHX' }), false);
await t('هيكلة: ولا ينقل موظف قسم ثاني له', updateDoc(D(oh, 'employees/oHX'), { managerId: 'oH' }), false);
await t('هيكلة: ولا ينقل نفسه', updateDoc(D(oh, 'employees/oH'), { managerId: 'oH2' }), false);
await t('هيكلة: والمشرف ما ينقل', updateDoc(D(ohs, 'employees/oHE'), { managerId: 'oH2' }), false);
await t('هيكلة: ما يحط شي ثاني مع الدوام', updateDoc(D(oh, 'employees/oHD'), { att: { ...AT2.att, uid: 'z' } }), false);
await t('هيكلة: ولا يرقّي نفسه', updateDoc(D(ohd, 'employees/oHD'), { deptHead: true }), false);
await t('هيكلة: يشوف حضور موظفه', getDocs(query(collection(oh, 'attLogs'), where('subId', '==', 'emp_oHE'), where('date', 'in', [TD, '2026-01-01']))), true);
await t('هيكلة: ما يشوف حضور قسم ثاني', getDocs(query(collection(oh, 'attLogs'), where('subId', '==', 'emp_oHX'), where('date', 'in', [TD]))), false);
await t('هيكلة: ولا السجلات كلها', getDocs(query(collection(oh, 'attLogs'), where('date', '==', TD))), false);
await t('هيكلة: ولا صور الحضور', getDocs(query(collection(oh, 'attPhotos'), where('subId', '==', 'emp_oHD'))), false);
const LV = x => getDocs(query(collection(x[0], 'attLeaves'), where('subId', '==', 'emp_' + x[1]), where('status', '==', 'pending')));
await t('هيكلة: توصله طلبات إجازة موظفينه', Promise.all([LV([oh, 'oHD']), LV([oh, 'oHE']), LV([oh, 'oHS']), LV([ohs, 'oHE'])]), true);
await t('هيكلة: ما توصله إجازات قسم ثاني', LV([oh, 'oHX']), false);
await t('هيكلة: ولا اللي تحت المدير العام', LV([oh, 'oHG']), false);
await t('هيكلة: زميل ما يشوف إجازة زميله', LV([ohd, 'oHE']), false);
const OKL = { status: 'approved', decidedBy: 'h', decidedAt: 'x' }, LVS = (id, x) => ({ leaves: [{ start: '2027-01-10', end: '2027-01-11', type: 'x', reqId: id, ...x }], leaveStart: '2027-01-10', leaveEnd: '2027-01-11' });
await t('هيكلة: ما يحط إجازة قبل ما يوافق', updateDoc(D(oh, 'employees/oHD'), LVS('L_oHD')), false);
// بدون موافقة المدير العام (الأصل): مدير القسم يشوف بس. وبعد ما يحوّلها من «الهيكلة»: مدير القسم أول، ثم الموارد البشرية
const HB = { status: 'hr', headBy: 'h', headAt: 'x' }, RJ = { ...OKL, status: 'rejected' };
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S = (p, v) => setDoc(doc(f, p), v);
  await S('employees/oHR', { name: 'hr', supType: 'admin', userType: 'ohr', modules: ['att_all'] }); await S('roles/O_HR', { role: 'supervisor', empId: 'oHR' });
  await S('attLeaves/L_oHR', { subId: 'emp_oHR', status: 'hr', from: '2027-01-10', to: '2027-01-11' }); });
const ohr = db('O_HR');
// ── إجازة أخذها موظف، يضيفها مديره (laOk) ──
{ const LA = (by, nm, sid, x = {}) => ({ subId: sid, name: 'n', supervisorId: '', branchName: '', type: 'annual', from: '2026-12-01', to: '2026-12-03', days: 3, note: '', status: 'pending', at: 'x', addBy: by, addByName: nm, ...x });
  const add = (w, d) => addDoc(collection(w, 'attLeaves'), d), Z = { supervisorId: 'oBS' };
  await t('إضافة إجازة: مدير القسم لموظفه', add(oh, LA('oH', 'h', 'emp_oHD')), true); await t('إضافة إجازة: ولمشرف تحته', add(oh, LA('oH', 'h', 'emp_oHS')), true); await t('إضافة إجازة: واللي تحت المشرف', add(oh, LA('oH', 'h', 'emp_oHE')), true);
  await t('إضافة إجازة: المشرف لموظفه', add(ohs, LA('oHS', 'hs', 'emp_oHE')), true); await t('إضافة إجازة: مشرف الفرع لموظف فرعه', add(obs, LA('oBS', 'bs', 'oBZ', Z)), true); await t('إضافة إجازة: ومدير قسمه', add(obh, LA('oBH', 'bh', 'oBZ', Z)), true);
  await t('إضافة إجازة: المدير العام معتمدة', add(sup, LA('admin', 'المدير العام', 'emp_oHD', { status: 'approved' })), true);
  { const nm = 'h' + '"\'<x>\\`', cl = 'h\u201D\u2019\u2039x\u203A\u2216\u02CB', put = v => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'employees/oH'), { name: v }, { merge: true })); await put(nm);
    await t('86-4: اسم فيه علامات، بشكله في الشاشة', add(oh, LA('oH', cl, 'emp_oHD')), true); await t('86-4: وبشكله الأصلي', add(oh, LA('oH', nm, 'emp_oHD')), true); await t('86-4: واسم ثاني ممنوع', add(oh, LA('oH', cl + 'x', 'emp_oHD')), false); await put('h'); }
  for (const [n, w, d] of [['لنفسه', oh, LA('oH', 'h', 'emp_oH')], ['لمدير قسم ثاني', oh, LA('oH', 'h', 'emp_oH2')], ['لموظف قسم ثاني', oh, LA('oH', 'h', 'emp_oHX')], ['لواحد تحت المدير العام', oh, LA('oH', 'h', 'emp_oHG')], ['موظف عادي لزميله', ohd, LA('oHD', 'hd', 'emp_oHE')], ['لنفسه باسم مديره', ohd, LA('oH', 'h', 'emp_oHD')], ['لنفسه وعليها إضافة', ohd, LA('oHD', 'hd', 'emp_oHD')],
    ['مدير قسم ثاني لموظف فرع', oh, LA('oH', 'h', 'oBZ', Z)], ['بمشرف غلط', obs, LA('oBS', 'bs', 'oBZ')], ['لموظف مو موجود', oh, LA('oH', 'h', 'zz')], ['معتمدة جاهزة', oh, LA('oH', 'h', 'emp_oHD', { status: 'approved' })], ['عند الموارد البشرية على طول', oh, LA('oH', 'h', 'emp_oHD', { status: 'hr' })], ['باسم غيره', oh, LA('oH2', 'h', 'emp_oHD')], ['باسم مزوّر', oh, LA('oH', 'المدير العام', 'emp_oHD')],
    ['النهاية قبل البداية', oh, LA('oH', 'h', 'emp_oHD', { to: '2026-11-30' })], ['تاريخ مو صحيح', oh, LA('oH', 'h', 'emp_oHD', { from: '1' })], ['أيام سالبة', oh, LA('oH', 'h', 'emp_oHD', { days: -3 })], ['خانة زيادة', oh, LA('oH', 'h', 'emp_oHD', { decidedBy: 'h' })], ['ملاحظة طويلة', oh, LA('oH', 'h', 'emp_oHD', { note: 'x'.repeat(301) })]]) await t('إضافة إجازة ممنوعة: ' + n, add(w, d), false);
  await t('إضافة إجازة: الموظف يطلب لنفسه زي أول', add(ohd, { subId: 'emp_oHD', name: 'hd', type: 'annual', from: '2027-05-01', to: '2027-05-02', days: 2, note: '', status: 'pending', at: 'x' }), true); }
// ── رصيد الموظف يعدّله مديره المباشر (lbW) ──
{ const ohe = db('O_HE'), OK9 = 'od1', TD = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), F = v => [v.start || '', v.annual ?? null, v.used0 || 0, v.asOf || ''], V = { start: '2026-01-01', annual: 21, used0: 0, asOf: '', adj: [], hist: [] };
  const by = (id, nm, x) => ({ id: 'i', by: nm, byId: id, at: 'x', day: TD, ...x }), P = (who, lv, x = {}) => ({ subId: who, name: 'n', lv, ...x });
  const set = (w, who, d) => setDoc(D(w, 'empProfiles/' + who), d, { merge: true }), up = (w, who, lv) => updateDoc(D(w, 'empProfiles/' + who), { subId: who, name: 'n', lv });
  const ed = (id, nm, o, n, x) => ({ ...o, ...n, adj: o.adj || [], hist: [...(o.hist || []), by(id, nm, { b: F(o), a: F({ ...o, ...n }), ...x })] }), pl = (id, nm, o, d, x) => ({ ...o, hist: o.hist || [], adj: [...(o.adj || []), by(id, nm, { d, why: 'سبب', ...x })] });
  const raw = async (id, v) => env.withSecurityRulesDisabled(async c => { v ? await setDoc(doc(c.firestore(), 'empProfiles/' + id), v) : await deleteDoc(doc(c.firestore(), 'empProfiles/' + id)); });
  const E0 = {}, n0 = { start: '2026-01-01', annual: 21, used0: 0, asOf: '' };
  for (const i of ['emp_oHD', 'emp_oHS', 'emp_oHE', 'emp_oH', 'emp_oHX', 'emp_oH2', 'oBZ', 'emp_oBS']) await raw(i);
  await t('رصيد المدير: يبدأ رصيد موظفه', set(oh, 'emp_oHD', P('emp_oHD', ed('oH', 'h', E0, n0))), true);
  const v1 = ed('oH', 'h', E0, n0); await raw('emp_oHD', P('emp_oHD', v1, { vals: { natId: '1' } }));
  await t('رصيد المدير: يعدّله', up(oh, 'emp_oHD', ed('oH', 'h', v1, { annual: 30, used0: 2.5, asOf: '2026-06-01' })), true);
  await raw('emp_oHD', P('emp_oHD', v1, { vals: { natId: '1' } }));
  await t('رصيد المدير: زيادة بسبب', up(oh, 'emp_oHD', pl('oH', 'h', v1, 2)), true); const v2 = pl('oH', 'h', v1, 2); await raw('emp_oHD', P('emp_oHD', v2, { vals: { natId: '1' } }));
  await t('رصيد المدير: وخصم بعدها', up(oh, 'emp_oHD', pl('oH', 'h', v2, -1.5)), true); await raw('emp_oHD', P('emp_oHD', v2, { vals: { natId: '1' } }));
  await t('رصيد المدير: مع سجل التعديلات في نفس العملية', (() => { const w = writeBatch(oh); w.update(D(oh, 'empProfiles/emp_oHD'), { subId: 'emp_oHD', name: 'n', lv: ed('oH', 'h', v2, { annual: 25 }) }); w.set(doc(AL(oh)), au('O_H', 'oH', OK9, { col: 'empProfiles', doc: 'emp_oHD' })); return w.commit(); })(), true);
  await raw('emp_oHD', P('emp_oHD', v2, { vals: { natId: '1' } }));
  await t('رصيد المدير: المشرف لموظفه', set(ohs, 'emp_oHE', P('emp_oHE', ed('oHS', 'hs', E0, n0))), true); await t('رصيد المدير: مشرف الفرع لموظف فرعه', set(obs, 'oBZ', P('oBZ', ed('oBS', 'bs', E0, n0))), true);
  await raw('emp_oHE');await raw('oBZ');const old = { start: '2026-01-01', annual: 21, used0: 0, asOf: '', adj: [{ id: 'a', d: 2, why: 'w', by: 'المدير العام', at: 'x' }] }; await raw('oBZ', P('oBZ', old));
  await t('رصيد المدير: سجل قديم بدون hist', up(obs, 'oBZ', ed('oBS', 'bs', old, { annual: 30 })), true); await raw('oBZ', P('oBZ', old)); await t('رصيد المدير: وزيادة عليه', up(obs, 'oBZ', pl('oBS', 'bs', old, 1)), true); await raw('oBZ', P('oBZ', old));
  const good = ed('oH', 'h', v2, { annual: 30 }), no = [
    ['لنفسه وهو مدير القسم', oh, 'emp_oH', ed('oH', 'h', E0, n0)], ['لمدير قسم ثاني', oh, 'emp_oH2', ed('oH', 'h', E0, n0)], ['لموظف قسم ثاني', oh, 'emp_oHX', ed('oH', 'h', E0, n0)], ['مدير القسم لموظف فرع مو تحته', oh, 'oBZ', ed('oH', 'h', old, { annual: 30 })], ['الموظف لنفسه', ohd, 'emp_oHD', ed('oHD', 'hd', v2, { annual: 90 })], ['الموظف لنفسه باسم مديره', ohd, 'emp_oHD', good], ['زميله', ohe, 'emp_oHD', ed('oHE', 'he', v2, { annual: 90 })], ['المشرف لمديره', ohs, 'emp_oH', ed('oHS', 'hs', E0, n0)], ['المشرف لنفسه', ohs, 'emp_oHS', ed('oHS', 'hs', E0, n0)],
    ['باسم غيره', oh, 'emp_oHD', ed('oHS', 'hs', v2, { annual: 30 })], ['باسم مزوّر', oh, 'emp_oHD', ed('oH', 'المدير العام', v2, { annual: 30 })], ['يوم ثاني', oh, 'emp_oHD', ed('oH', 'h', v2, { annual: 30 }, { day: '2026-01-01' })], ['بدون سجل', oh, 'emp_oHD', { ...v2, annual: 30 }], ['القيمة القديمة غلط', oh, 'emp_oHD', ed('oH', 'h', v2, { annual: 30 }, { b: ['2026-01-01', 30, 0, ''] })], ['القيمة الجديدة غلط', oh, 'emp_oHD', ed('oH', 'h', v2, { annual: 30 }, { a: F(v2) })],
    ['يمسح السجل القديم', oh, 'emp_oHD', { ...good, hist: good.hist.slice(-1) }], ['يمسح الزيادات', oh, 'emp_oHD', { ...good, adj: [] }], ['زيادة بدون سبب', oh, 'emp_oHD', pl('oH', 'h', v2, 2, { why: '' })], ['زيادة كبيرة', oh, 'emp_oHD', pl('oH', 'h', v2, 400)], ['زيادة صفر', oh, 'emp_oHD', pl('oH', 'h', v2, 0)], ['زيادتين مرة وحدة', oh, 'emp_oHD', pl('oH', 'h', pl('oH', 'h', v2, 2), 2)], ['زيادة وتعديل مع بعض', oh, 'emp_oHD', { ...pl('oH', 'h', v2, 2), annual: 30 }], ['يغيّر زيادة قديمة', oh, 'emp_oHD', { ...pl('oH', 'h', v2, 2), adj: [{ ...v2.adj[0], d: 9 }, pl('oH', 'h', v2, 2).adj[1]] }],
    ['سنوي 91', oh, 'emp_oHD', ed('oH', 'h', v2, { annual: 91 })], ['سنوي سالب', oh, 'emp_oHD', ed('oH', 'h', v2, { annual: -1 })], ['مباشرة بكره', oh, 'emp_oHD', ed('oH', 'h', v2, { start: '2099-01-01' })], ['مباشرة فاضية', oh, 'emp_oHD', ed('oH', 'h', v2, { start: '' })], ['خانة زيادة', oh, 'emp_oHD', { ...good, x: 1 }]];
  for (const [n, w, who, lv] of no) await t('رصيد المدير ممنوع: ' + n, set(w, who, P(who, lv)), false);
  await t('رصيد المدير ممنوع: يفتح بياناته الشخصية معه', set(oh, 'emp_oHD', P('emp_oHD', good, { reopen: true })), false); await t('رصيد المدير ممنوع: يغيّر بياناته الشخصية', set(oh, 'emp_oHD', P('emp_oHD', good, { vals: { natId: '2' } })), false); await t('رصيد المدير ممنوع: يغيّر اسمه', set(oh, 'emp_oHD', P('emp_oHD', good, { name: 'zz' })), false); await t('رصيد المدير ممنوع: يمسح السجل كامل', deleteDoc(D(oh, 'empProfiles/emp_oHD')), false);
  await t('رصيد المدير: وما يعبي بيانات موظفه بداله', set(ohs, 'emp_oHE', { subId: 'emp_oHE', name: 'n', vals: { natId: '1' }, at: 'x', reopen: false }), false); await t('رصيد: المدير العام للكل', up(sup, 'emp_oHD', ed('admin', 'المدير العام', v2, { annual: 40 })), true); }
await t('إجازة (الأصل): مدير القسم ما يوافق', updateDoc(D(oh, 'attLeaves/L_oHD'), OKL), false);
await t('إجازة (الأصل): ولا موافقة أولى', updateDoc(D(oh, 'attLeaves/L_oHD'), HB), false);
await t('إجازة (الأصل): ولا الموارد البشرية', updateDoc(D(ohr, 'attLeaves/L_oHD'), OKL), false);
await t('إجازة (الأصل): مدير مشرف الفرع ما يقرر', updateDoc(D(obh, 'attLeaves/L_oBZ'), OKL), false);
await t('إجازة: المسار يغيّره المدير العام بس', setDoc(D(oh, 'appConfig/orgLeave'), { mode: 'hr' }), false);
await t('إجازة: ولا الموارد البشرية تغيّره', setDoc(D(ohr, 'appConfig/orgLeave'), { mode: 'hr' }), false);
await t('إجازة: المدير العام يغيّره', setDoc(D(sup, 'appConfig/orgLeave'), { mode: 'hr' }), true);
await t('إجازة: الموارد البشرية ما تسبق مدير القسم', updateDoc(D(ohr, 'attLeaves/L_oHD'), OKL), false);
await t('إجازة: مدير القسم ما يوافق نهائي', updateDoc(D(oh, 'attLeaves/L_oHD'), OKL), false);
await t('إجازة: موافقة مدير القسم تروح للموارد البشرية', updateDoc(D(oh, 'attLeaves/L_oHD'), HB), true);
await t('إجازة: وبعدها ما يغيّرها', updateDoc(D(oh, 'attLeaves/L_oHD'), RJ), false);
await t('إجازة: ما تنضاف في البطاقة قبل النهائي', updateDoc(D(ohr, 'employees/oHD'), LVS('L_oHD')), false);
await t('إجازة: الموارد البشرية توافق نهائي', updateDoc(D(ohr, 'attLeaves/L_oHD'), OKL), true);
await t('إجازة: وتنضاف في بطاقته', updateDoc(D(ohr, 'employees/oHD'), LVS('L_oHD')), true);
await t('إجازة: مدير القسم ما يضيفها بنفسه', updateDoc(D(oh, 'employees/oHS'), LVS('L_oHD')), false);
await t('إجازة: ما تنضاف بدون طلب صاحبها', updateDoc(D(ohr, 'employees/oHS'), LVS('L_oHD')), false);
await t('إجازة: ولا بتواريخ غير اللي في الطلب', updateDoc(D(ohr, 'employees/oHD'), { leaves: [LVS('L_oHD').leaves[0], { start: '2027-03-01', end: '2027-03-30', reqId: 'L_oHD' }], leaveStart: 'x', leaveEnd: 'y' }), false);
await t('إجازة: الموارد البشرية ما تغيّر قرارها', updateDoc(D(ohr, 'attLeaves/L_oHD'), RJ), false);
await t('إجازة: ولا توافق على إجازتها هي', updateDoc(D(ohr, 'attLeaves/L_oHR'), OKL), false);
await t('إجازة: المشرف المباشر يرفض', updateDoc(D(ohs, 'attLeaves/L_oHE'), RJ), true);
await t('إجازة: ما يوافق على إجازته', updateDoc(D(oh, 'attLeaves/L_oH'), HB), false);
await t('إجازة: الموظف ما يوافق على إجازته', updateDoc(D(ohd, 'attLeaves/L_no'), HB), false);
await t('إجازة: مدير قسم ثاني ما يوافق', updateDoc(D(oh2, 'attLeaves/L_oHS'), HB), false);
await t('إجازة: ما يغيّر تواريخ الطلب', updateDoc(D(oh, 'attLeaves/L_oHS'), { ...HB, to: '2027-05-01' }), false);
await t('إجازة: مشرف موظف الفرع ما يوافق نهائي', updateDoc(D(obs, 'attLeaves/L_oBZ'), OKL), false);
await t('إجازة: مشرف موظف الفرع موافقة أولى', updateDoc(D(obs, 'attLeaves/L_oBZ'), HB), true);
await t('إجازة: والموارد البشرية نهائي لموظف الفرع', updateDoc(D(ohr, 'attLeaves/L_oBZ'), OKL), true);
await t('إجازة: وتنضاف في بطاقة موظف الفرع', updateDoc(D(ohr, 'subEmployees/oBZ'), LVS('L_oBZ')), true);
await t('إجازة: المدير العام يقرر في أي طلب', updateDoc(D(sup, 'attLeaves/L_oHS'), OKL), true);
await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'appConfig/orgLeave'), { mode: 'gm' }));
await t('هيكلة: يفك ربط جوال موظفه', deleteDoc(D(oh, 'attDevices/O_HE')), true);
await t('هيكلة: ما يفك جواله هو', deleteDoc(D(oh, 'attDevices/O_H')), false);
await t('هيكلة: ولا جوال قسم ثاني', deleteDoc(D(oh, 'attDevices/O_HX')), false);
await t('هيكلة: مدير مشرفين الفروع يضبط موظف الفرع', Promise.all([updateDoc(D(obh, 'subEmployees/oBZ'), { att: { enabled: true, uid: 'O_BZ', start: '09:00' } }), updateDoc(D(obh, 'roles/O_BZ'), { start: '09:00' })]), true);
await t('هيكلة: وما يغيّر حساب دخوله', updateDoc(D(obh, 'subEmployees/oBZ'), { att: { enabled: true, uid: 'zz' } }), false);
await t('هيكلة: مدير قسم إداري ما يلمس موظف فرع', updateDoc(D(oh, 'subEmployees/oBZ'), { att: { enabled: true, uid: 'O_BZ', start: '01:00' } }), false);
await t('هيكلة: مشرف الفرع زي قبل', updateDoc(D(obs, 'subEmployees/oBZ'), { att: { enabled: true, uid: 'O_BZ', start: '08:30' } }), true);
await t('هيكلة: يشوف أماكن الدوام', getDocs(collection(oh, 'attGeo')), true);
await t('هيكلة: ما يغيّر مكان', setDoc(D(oh, 'attGeo/loc_z'), { lat: 1, lng: 1 }), false);
await t('هيكلة: مدير القسم الإداري يقرا مهامه من المدير العام', getDocs(query(collection(oh, 'tasks'), where('empId', '==', 'oH'))), true);
await t('هيكلة: ويمشّيها', updateDoc(D(oh, 'tasks/OT'), { status: 'in_progress', log: [{ st: 'in_progress' }] }), true);
await t('هيكلة: وما يعتمدها لنفسه', updateDoc(D(oh, 'tasks/OT'), { status: 'done', log: [1, 2] }), false);
await t('هيكلة: ولا يلمس مهمة مدير ثاني', updateDoc(D(oh, 'tasks/OT2'), { status: 'in_progress' }), false);
await t('هيكلة: يفتح مرفق مهمته', getDoc(D(oh, 'taskFiles/OF')), true);
await t('هيكلة: وما يفتح مرفق غيره', getDoc(D(oh, 'taskFiles/OF2')), false);
const TT = (id, w, me, x) => setDoc(D(w, 'teamTasks/' + id), { dept: 'od1', status: 'new', createdBy: me, assigneeId: x });
await t('هيكلة: يوجّه المشرف', TT('O1', oh, 'oH', 'oHS'), true);
await t('هيكلة: ويوجّه الموظف مباشرة', TT('O2', oh, 'oH', 'oHD'), true);
await t('هيكلة: ويوجّه اللي تحت المشرف', TT('O3', oh, 'oH', 'oHE'), true);
await t('هيكلة: ما يوجّه قسم ثاني', TT('O4', oh, 'oH', 'oHX'), false);
await t('هيكلة: ولا ينقل المهمة لقسم ثاني', updateDoc(D(oh, 'teamTasks/O2'), { assigneeId: 'oHX' }), false);
// نسخة 107: طلب القسم إن الموظف يسند لزميله في قسمه، فالمشرف (مو مدير القسم) صار يضيف مهمة لزميل من قسمه بالحقول المعروفة. ويبقى ممنوع يسندها لمدير القسم أو باسم غيره
await t('هيكلة: المشرف يسند مهمة لزميل من قسمه (نسخة 107)', TT('O5', ohs, 'oHS', 'oHE'), true);
await t('هيكلة: المشرف ما يسند مهمة لمدير القسم', TT('O5b', ohs, 'oHS', 'oH'), false);
await t('هيكلة: المشرف ما يضيف مهمة باسم مدير القسم', TT('O5c', ohs, 'oH', 'oHE'), false);
await t('هيكلة: الموظف يقرا مهمته ويرسلها', (async () => { await getDocs(query(collection(ohd, 'teamTasks'), where('assigneeId', '==', 'oHD'))); await updateDoc(D(ohd, 'teamTasks/O2'), { status: 'review', submittedBy: 'oHD', log: [{}] }); })(), true);
await t('هيكلة: وما يعتمدها', updateDoc(D(ohd, 'teamTasks/O2'), { status: 'done' }), false);
await t('هيكلة: مديره يعتمدها', updateDoc(D(oh, 'teamTasks/O2'), { status: 'done' }), true);
await t('هيكلة: مدير القسم ينقل موظفه لمدير قسم ثاني', updateDoc(D(oh, 'employees/oHE'), { managerId: 'oH2' }), true);
await t('هيكلة: وبعدها يصير عند الثاني بس', (async () => { await updateDoc(D(oh2, 'employees/oHE'), AT2); await assertFails(updateDoc(D(oh, 'employees/oHE'), { managerId: 'oH' })); await updateDoc(D(oh2, 'employees/oHE'), { managerId: 'oH' }); })(), true);
await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'employees/oHE'), { managerId: 'oHS' }));
await t('هيكلة: المدير العام يغيّر الربط', updateDoc(D(sup, 'employees/oHD'), { managerId: 'oHS', deptHead: false }), true);
await t('هيكلة: مشرف انشال من القسم ما يبقى يوصّل لموظفه', (async () => { await updateDoc(D(sup, 'employees/oHS'), { userType: 'od2' }); await updateDoc(D(oh, 'employees/oHE'), AT2); })(), false);
// مهام الشفت: اليوم أو أمس بس، ورقم المستند بنفس التاريخ
await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'roles/U_OR'), { role: 'branch', branchId: 'bOR' }));
const orDb = db('U_OR'), orRun = (day, date) => setDoc(D(orDb, 'opsRuns/s1_bOR_' + day), { branchId: 'bOR', date, status: 'done' }), YD = ruh(-1440).slice(0, 10);
await t('مهام: الشفت يسجّل اليوم', orRun(TD, TD), true);
await t('مهام: أمس ينسجل في الساعة الأولى بعد نص الليل بس', orRun(YD, YD), +ruh().slice(11, 13) < 4);
await t('مهام: ما يسجّل يوم قديم', orRun('2026-01-05', '2026-01-05'), false);
await t('مهام: ما يسجّل يوم قديم بتاريخ اليوم', orRun('2026-01-05', TD), false);
// ── الطلبات: كل خطوة لصاحبها (27/12) ──
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S = (p, v) => setDoc(doc(f, p), v), ch = (...w) => w.map(who => ({ who, status: 'pending' }));
  const P = { status: 'pending', requesterId: 'A', branchId: 'BR1', step: 0, executor: { who: 'B' }, estCost: 5, log: [{ act: 'x' }] };
  for (const k of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']) await S('requests/' + k, { ...P, chain: ch('B', 'admin') });
  await S('requests/PB', { ...P, chain: ch('B') }); await S('requests/PB2', { ...P, chain: ch('B') });
  await S('requests/NI', { ...P, status: 'needs_info', infoFrom: 'pending', chain: ch('B') });
  await S('requests/AU', { ...P, requesterId: 'admin', auto: true, licenseKey: 'k', chain: ch('A') });
  await S('requests/DX', { status: 'in_progress', requesterId: 'C', fromDept: 'acc', toDept: 'gm', executor: { who: 'admin' }, chain: [] });
  await S('requestPhotos/PHX', { reqId: 'DX', by: 'C' }); await S('requestPhotos/PHD', { reqId: 'D1', by: 'M' });
  await S('requests/DLG', { ...P, chain: ch('Q'), curWho: 'Q' });
  await S('subEmployees/CS', { name: 'c', supervisorId: 'A', healthCertExpiry: '2027-01-01' });
  for (const k of ['CR', 'CR2']) await S('requests/' + k, { ...P, status: 'in_progress', certSubId: 'CS', certField: 'healthCertExpiry', chain: [] });
  await S('reqConfig/counter', { n: 40 }); });
const RQ = (u, id, v) => updateDoc(D(u, 'requests/' + id), v), rqCh = (...w) => w.map(who => ({ who, status: 'approved' }));
await t('طلب: رافعه ما يوافق عليه بنفسه', RQ(a, 'P1', { status: 'in_progress' }), false);
await t('طلب: رافعه ما يقفز خطوة', RQ(a, 'P1', { step: 1 }), false);
await t('طلب: الموافق ما يتخطى المدير العام', RQ(b, 'P1', { status: 'in_progress', step: 1 }), false);
await t('طلب: الموافق ما يبدّل اللي بعده بنفسه', RQ(b, 'P1', { status: 'pending', step: 1, chain: rqCh('B', 'B') }), false);
await t('طلب: الموافق ما يغيّر التكلفة', RQ(b, 'P1', { status: 'pending', step: 1, estCost: 900 }), false);
await t('طلب: الموافق ما يغيّر المنفّذ', RQ(b, 'P1', { status: 'pending', step: 1, executor: { who: 'A' } }), false);
await t('طلب: السجل ما ينمسح', RQ(b, 'P1', { status: 'pending', step: 1, log: [] }), false);
await t('طلب: مشرف ثالث ما يوافق', RQ(o, 'P1', { status: 'pending', step: 1 }), false);
await t('طلب: الموافق يوافق ويروح للخطوة الجاية', RQ(b, 'P1', { status: 'pending', step: 1, chain: rqCh('B', 'admin'), curWho: 'admin' }), true);
await t('طلب: وبعدها ما يوافق عن المدير العام', RQ(b, 'P1', { status: 'in_progress' }), false);
await t('طلب: المدير العام يوافق', RQ(sup, 'P1', { status: 'in_progress' }), true);
await t('طلب: آخر موافق ينقله للتنفيذ', RQ(b, 'PB', { status: 'in_progress', execAt: 'x', chain: rqCh('B') }), true);
await t('طلب: الموافق يرفض', RQ(b, 'P2', { status: 'rejected', closedAt: 'x' }), true);
await t('طلب: الموافق يطلب توضيح', RQ(b, 'P3', { status: 'needs_info', infoFrom: 'pending' }), true);
await t('طلب: رافعه يرد بالتوضيح', RQ(a, 'P3', { status: 'pending' }), true);
await t('طلب: وما يستخدم التوضيح عشان يتخطى الموافقة', RQ(a, 'NI', { status: 'in_progress' }), false);
await t('طلب: وما يغيّر infoFrom', RQ(a, 'NI', { status: 'in_progress', infoFrom: 'in_progress' }), false);
await t('طلب: رافعه يلغيه', RQ(a, 'P4', { status: 'cancelled', closedAt: 'x' }), true);
await t('طلب: غيره ما يلغيه', RQ(o, 'P5', { status: 'cancelled', closedAt: 'x' }), false);
await t('طلب: مشرف ثاني يعلّق', RQ(o, 'P5', { comments: ['x'], cmtUnread: ['A'] }), true);
await t('طلب: ما يرفع طلب والموافق عليه هو', addDoc(collection(a, 'requests'), { requesterId: 'A', status: 'pending', step: 0, chain: rqCh('A'), executor: { who: 'B' } }), false);
await t('طلب: ما يرفع باسم غيره', addDoc(collection(a, 'requests'), { requesterId: 'B', status: 'pending', step: 0, chain: rqCh('admin'), executor: { who: 'B' } }), false);
await t('طلب: ما يرفع طلب «موافق عليه» وله خطوات', addDoc(collection(a, 'requests'), { requesterId: 'A', status: 'in_progress', step: 0, chain: rqCh('admin'), executor: { who: 'B' } }), false);
await t('طلب: يرفع طلب عادي', addDoc(collection(a, 'requests'), { requesterId: 'A', status: 'pending', step: 0, chain: rqCh('B', 'admin'), executor: { who: 'B' }, curWho: 'B' }), true);
await t('طلب: التجديد التلقائي ينرفع', setDoc(D(b, 'requests/AU9'), { auto: true, requesterId: 'admin', status: 'pending', step: 0, chain: rqCh('A'), executor: { who: 'admin' }, licenseKey: 'k', toDept: '' }), true);
await t('طلب: المشرف يعتمد التجديد التلقائي', RQ(a, 'AU', { status: 'in_progress', chain: rqCh('A') }), true);
await t('طلب: مشرف الموظف يقفله بعد الشهادة', RQ(a, 'CR', { status: 'closed', closedAt: 'x', newCertDate: 'y' }), true);
await t('طلب: مشرف ثاني ما يقفله', RQ(o, 'CR2', { status: 'closed', closedAt: 'x', newCertDate: 'y' }), false);
const LQ = (u, f, v) => getDocs(query(collection(u, 'requests'), where(f, '==', v)));
await t('قراءة: قسم ما يقرا كل الطلبات', getDocs(collection(m, 'requests')), false);
await t('قراءة: قسم ما يقرا طلب قسم ثاني للمدير العام', getDoc(D(t1, 'requests/DX')), false);
await t('قراءة: ولا مرفقاته', getDocs(query(collection(t1, 'requestPhotos'), where('reqId', '==', 'DX'))), false);
await t('قراءة: ولا يبحث عنها باسم صاحبها', LQ(m, 'requesterId', 'C'), false);
await t('قراءة: وبديل المدير العام يقراه', getDoc(D(m, 'requests/DX')), true);
await t('قراءة: طلباتي', LQ(m, 'requesterId', 'M'), true);
await t('قراءة: مرفقات طلبي', getDocs(query(collection(m, 'requestPhotos'), where('reqId', '==', 'D1'))), true);
await t('قراءة: اللي على قسمي', LQ(acc, 'executor.who', 'dept:acc'), true);
await t('قراءة: اللي عليّ أنا', LQ(acc, 'executor.who', 'C'), true);
await t('قراءة: مدير القسم طلبات قسمه', Promise.all([LQ(mh, 'fromDept', 'mkt'), LQ(mh, 'toDept', 'mkt')]), true);
await t('قراءة: موظف القسم ما يقرا طلبات زملاه', LQ(m, 'fromDept', 'mkt'), false);
await t('قراءة: مدير القسم ما يقرا قسم ثاني', LQ(mh, 'fromDept', 'acc'), false);
await t('قراءة: البديل يقرا اللي عند المفوِّض', LQ(mh, 'curWho', 'Q'), true);
await t('قراءة: وغير البديل لا', LQ(m, 'curWho', 'Q'), false);
await t('قراءة: مشرف الفروع والمدير العام زي قبل', Promise.all([getDocs(collection(a, 'requests')), getDocs(collection(sup, 'requests'))]), true);
await t('رقم الطلب: يزيد', setDoc(D(m, 'reqConfig/counter'), { n: 41 }), true);
await t('رقم الطلب: ما ينقص', setDoc(D(m, 'reqConfig/counter'), { n: 3 }), false);
await t('رقم الطلب: ما ينكتب فيه غيره', setDoc(D(m, 'reqConfig/counter'), { n: 42, levels: [] }), false);
await t('رقم الطلب: وإعدادات الطلبات للمدير العام بس', setDoc(D(m, 'reqConfig/main'), { levels: [] }), false);
// ── «طلب لقسم» بالتسلسل: مدير قسمه ← مدير القسم الثاني ← اللي ينفّذ ──
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S = (p, v) => setDoc(doc(f, p), v);
  const K = { supType: 'admin', modules: [], role: 'r' };
  for (const [id, d, h, m] of [['sA', 'sd1', true], ['sB', 'sd2', true], ['sE', 'sd1'], ['sE2', 'sd1'], ['sX', 'sd2'], ['sX2', 'sd2']]) { await S('employees/' + id, { name: id, ...K, userType: d, ...(h ? { deptHead: true } : {}) }); await S('roles/S_' + id, { role: 'supervisor', empId: id }); }
  await S('roles/S_st', { role: 'staff', subId: 'sST', supervisorId: 'sSV' }); await S('roles/S_st2', { role: 'staff', subId: 'sST2', supervisorId: '' });
  await S('subEmployees/sST', { name: 'st', supervisorId: 'sSV' });
  await S('employees/sSV', { name: 'sv', supType: 'branch', userType: 'branch', modules: [] }); await S('roles/S_sv', { role: 'supervisor', empId: 'sSV' }); });
const sA = db('S_sA'), sB = db('S_sB'), sE = db('S_sE'), sE2 = db('S_sE2'), sX = db('S_sX'), sX2 = db('S_sX2'), sSt = db('S_st'), sSt2 = db('S_st2'), sSv = db('S_sv');
const sCH = (who, st) => [{ who, name: 'x', status: st || 'pending', at: '', note: '' }];
const sNR = (who, x) => ({ requesterId: who, status: 'pending', step: 0, chain: sCH('head:sd1'), fromDept: 'sd1', toDept: 'sd2', executor: { who: 'head:sd2', name: 'x' }, curWho: 'head:sd1', log: [1], title: 't', ...x });
const sPS = (x) => ({ seenAt: '', workAt: '', execAt: 'x', updatedAt: 'x', ...x });
await t('تسلسل: الموظف يرفع لقسم ثاني وينتظر مديره', setDoc(D(sE, 'requests/SR1'), sNR('sE')), true);
await t('تسلسل: ما يختار شخص في القسم الثاني', setDoc(D(sE, 'requests/SRx'), sNR('sE', { executor: { who: 'sX', name: 'x' } })), false);
await t('تسلسل: ولا يرفعه موافق عليه من نفسه', setDoc(D(sE, 'requests/SRx'), sNR('sE', { status: 'in_progress', chain: sCH('head:sd1', 'approved') })), false);
await t('تسلسل: ولا يحط موافق شخص', setDoc(D(sE, 'requests/SRx'), sNR('sE', { chain: sCH('sE2') })), false);
await t('تسلسل: مدير القسم ما يصير موافق على طلبه', setDoc(D(sA, 'requests/SRx'), sNR('sA')), false);
await t('تسلسل: مدير القسم يرفع مباشرة', setDoc(D(sA, 'requests/SR2'), sNR('sA', { status: 'in_progress', chain: [], curWho: 'head:sd2' })), true);
await t('تسلسل: طلب لمديري مباشرة', setDoc(D(sE, 'requests/SR3'), sNR('sE', { status: 'in_progress', chain: [], toDept: 'sd1', executor: { who: 'head:sd1', name: 'x' }, curWho: 'head:sd1' })), true);
await t('تسلسل: طلب للمدير العام بعد مديره', setDoc(D(sE, 'requests/SR4'), sNR('sE', { toDept: 'gm', executor: { who: 'admin', name: 'x' } })), true);
await t('تسلسل: زميله ما يشوفه', getDoc(D(sE2, 'requests/SR1')), false);
await t('تسلسل: ولا موظف القسم الثاني', getDoc(D(sX, 'requests/SR1')), false);
await t('تسلسل: مديره يشوفه', getDoc(D(sA, 'requests/SR1')), true);
const sAP = { status: 'in_progress', chain: sCH('head:sd1', 'approved'), curWho: 'head:sd2', execAt: 'x', log: [1, 2] };
await t('تسلسل: زميله ما يوافق', updateDoc(D(sE2, 'requests/SR1'), sAP), false);
await t('تسلسل: ولا هو', updateDoc(D(sE, 'requests/SR1'), sAP), false);
await t('تسلسل: ولا مدير القسم الثاني قبله', updateDoc(D(sB, 'requests/SR1'), sAP), false);
await t('تسلسل: مديره يوافق', updateDoc(D(sA, 'requests/SR1'), sAP), true);
await t('تسلسل: موظف القسم الثاني ما ياخذه من نفسه', updateDoc(D(sX, 'requests/SR1'), { status: 'done', log: [1, 2, 3] }), false);
await t('تسلسل: مدير القسم الثاني ما يعطيه واحد مو تحته', updateDoc(D(sB, 'requests/SR1'), sPS({ executor: { who: 'sE2', name: 'x' }, curWho: 'sE2', log: [1, 2, 3] })), false);
await t('تسلسل: ولا يغيّر عنوانه مع التوجيه', updateDoc(D(sB, 'requests/SR1'), sPS({ executor: { who: 'sX', name: 'x' }, curWho: 'sX', title: 'z', log: [1, 2, 3] })), false);
await t('تسلسل: مدير القسم الثاني يعطيه موظفه', updateDoc(D(sB, 'requests/SR1'), sPS({ executor: { who: 'sX', name: 'x' }, curWho: 'sX', log: [1, 2, 3] })), true);
await t('تسلسل: الموظف المختار يشوفه', getDocs(query(collection(sX, 'requests'), where('executor.who', '==', 'sX'))), true);
await t('تسلسل: وما يوجّهه', updateDoc(D(sX, 'requests/SR1'), sPS({ executor: { who: 'sX2', name: 'x' }, curWho: 'sX2', log: [1, 2, 3, 4] })), false);
await t('تسلسل: ولا مدير القسم الأول بعد ما راح', updateDoc(D(sA, 'requests/SR1'), sPS({ executor: { who: 'head:sd1', name: 'x' }, toDept: 'sd1', log: [1, 2, 3, 4] })), false);
await t('تسلسل: مدير القسم الثاني يغيّره لموظف ثاني', updateDoc(D(sB, 'requests/SR1'), sPS({ executor: { who: 'sX2', name: 'x' }, curWho: 'sX2', log: [1, 2, 3, 4] })), true);
await t('تسلسل: والأول ما عاد يخلّصه', updateDoc(D(sX, 'requests/SR1'), { status: 'done', log: [1, 2, 3, 4, 5] }), false);
await t('تسلسل: اللي عنده يخلّصه', updateDoc(D(sX2, 'requests/SR1'), { status: 'done', doneAt: 'x', curWho: 'sE', log: [1, 2, 3, 4, 5] }), true);
await t('تسلسل: وصاحبه يأكد', updateDoc(D(sE, 'requests/SR1'), { status: 'closed', closedAt: 'x', curWho: '', log: [1, 2, 3, 4, 5, 6] }), true);
await t('تسلسل: مدير يحوّل طلب موظفه لقسم ثاني', updateDoc(D(sA, 'requests/SR3'), sPS({ executor: { who: 'head:sd2', name: 'x' }, toDept: 'sd2', curWho: 'head:sd2', log: [1, 2] })), true);
await t('تسلسل: وصاحبه يشوفه بعدها', getDoc(D(sE, 'requests/SR3')), true);
await t('تسلسل: والثاني يحوّله للمدير العام', updateDoc(D(sB, 'requests/SR3'), sPS({ executor: { who: 'admin', name: 'x' }, toDept: 'gm', curWho: 'admin', log: [1, 2, 3] })), true);
await t('تسلسل: مدير القسم الثاني يرفض', updateDoc(D(sB, 'requests/SR2'), { status: 'rejected', closedAt: 'x', curWho: '', log: [1, 2] }), true);
await t('تسلسل: البديل: مدير القسم يفوّض بالمنصب', setDoc(D(sA, 'delegations/head_sd1'), { fromId: 'head:sd1', toId: 'sE2', startMs: 1, endMs: 9999999999999 }), true);
await t('تسلسل: وما يفوّض منصب قسم ثاني', setDoc(D(sA, 'delegations/head_sd2'), { fromId: 'head:sd2', toId: 'sE2', startMs: 1, endMs: 9999999999999 }), false);
await t('تسلسل: والموظف ما يفوّض منصب مديره', setDoc(D(sE, 'delegations/head_sd1'), { fromId: 'head:sd1', toId: 'sE', startMs: 1, endMs: 9999999999999 }), false);
await t('تسلسل: البديل يوافق بداله', updateDoc(D(sE2, 'requests/SR4'), { ...sAP, curWho: 'admin' }), true);
await t('تسلسل: القديم زي ما هو: موظف القسم ينفّذ', (async () => { await setDoc(D(sA, 'requests/SR9'), sNR('sA', { status: 'in_progress', chain: [], executor: { who: 'dept:sd2', name: 'x' } })); await updateDoc(D(sX, 'requests/SR9'), { status: 'done', log: [1, 2] }); })(), true);
// موظف الفرع لمديره
const sSQ = (sub, sup0, x) => ({ no: 1, typeId: 'dept', title: 't', desc: '', chain: [], step: 0, executor: { who: sup0 || 'admin', name: 'x' }, status: 'in_progress', curWho: sup0 || 'admin', requesterId: sub, requesterName: 'x', staffReq: true, supId: sup0, fromDept: '', toDept: sup0 ? 'sup' : 'gm', log: [1], ...x });
await t('تسلسل: مدير القسم الثاني يعلّق على طلب ينتظر', (async () => { await setDoc(D(sE, 'requests/SR5'), sNR('sE')); await updateDoc(D(sB, 'requests/SR5'), { comments: ['x'], cmtUnread: ['sE'], log: [1, 2] }); })(), true);
await t('تسلسل: وصاحبه يلغيه', updateDoc(D(sE, 'requests/SR5'), { status: 'cancelled', closedAt: 'x', curWho: '', log: [1, 2, 3] }), true);
await t('موظف فرع: يرفع لمديره', setDoc(D(sSt, 'requests/ST1'), sSQ('sST', 'sSV')), true);
await t('موظف فرع: بدون مشرف يروح للمدير العام', setDoc(D(sSt2, 'requests/ST2'), sSQ('sST2', '')), true);
await t('موظف فرع: ما يرفع باسم غيره', setDoc(D(sSt, 'requests/ST3'), sSQ('sST2', 'sSV')), false);
await t('موظف فرع: ولا لشخص ثاني', setDoc(D(sSt, 'requests/ST3'), sSQ('sST', 'sA')), false);
await t('موظف فرع: ولا يحط تكلفة', setDoc(D(sSt, 'requests/ST3'), sSQ('sST', 'sSV', { estCost: 5 })), false);
await t('موظف فرع: يشوف طلباته', getDocs(query(collection(sSt, 'requests'), where('requesterId', '==', 'sST'))), true);
await t('موظف فرع: وما يشوف طلبات غيره', getDocs(query(collection(sSt, 'requests'), where('requesterId', '==', 'sST2'))), false);
await t('موظف فرع: ولا كلها', getDocs(collection(sSt, 'requests')), false);
await t('موظف فرع: رقم الطلب يزيد واحد بس', (async () => { const n = (await getDoc(D(sSt, 'reqConfig/counter'))).data().n; await assertFails(setDoc(D(sSt, 'reqConfig/counter'), { n: n + 2 })); await setDoc(D(sSt, 'reqConfig/counter'), { n: n + 1 }); })(), true);
await t('موظف فرع: ما يخلّص طلبه بنفسه', updateDoc(D(sSt, 'requests/ST1'), { status: 'done', log: [1, 2] }), false);
await t('موظف فرع: مشرف ثاني ما يوجّهه', updateDoc(D(b, 'requests/ST1'), sPS({ executor: { who: 'head:sd2', name: 'x' }, toDept: 'sd2', log: [1, 2] })), false);
await t('موظف فرع: مشرفه يحوّله لقسم', updateDoc(D(sSv, 'requests/ST1'), sPS({ executor: { who: 'head:sd2', name: 'x' }, toDept: 'sd2', fromDept: 'branch', curWho: 'head:sd2', log: [1, 2] })), true);
await t('موظف فرع: مشرفه ما يعطيه شخص', updateDoc(D(sSv, 'requests/ST1'), sPS({ executor: { who: 'sX', name: 'x' }, log: [1, 2, 3] })), false);
await t('موظف فرع: مدير القسم يخلّصه', updateDoc(D(sB, 'requests/ST1'), { status: 'done', doneAt: 'x', curWho: 'sST', log: [1, 2, 3] }), true);
await t('موظف فرع: يرجّعه', updateDoc(D(sSt, 'requests/ST1'), { status: 'in_progress', doneAt: '', curWho: 'head:sd2', log: [1, 2, 3, 4] }), true);
await t('موظف فرع: ما يغيّر عند مين', updateDoc(D(sSt, 'requests/ST1'), { executor: { who: 'admin' }, log: [1, 2, 3, 4, 5] }), false);
await t('موظف فرع: يلغي قبل ما ينشاف', updateDoc(D(sSt2, 'requests/ST2'), { status: 'cancelled', closedAt: 'x', curWho: '', log: [1, 2] }), true);
// صور الفعاليات
await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'employees/sCE'), { name: 'ce', supType: 'admin', userType: 'sd1', modules: ['calendar_edit'] }); await setDoc(doc(c.firestore(), 'roles/S_ce'), { role: 'supervisor', empId: 'sCE' }); });
const sCe = db('S_ce');
await t('صور التقويم: المحرّر يرفع', setDoc(D(sCe, 'calPhotos/c1'), { ev: 'e1', by: 'sCE', data: 'x' }), true);
await t('صور التقويم: غيره ما يرفع', setDoc(D(sE, 'calPhotos/c2'), { ev: 'e1', by: 'sE', data: 'x' }), false);
await t('صور التقويم: الموظف والفرع يفتحونها', Promise.all([getDoc(D(sE, 'calPhotos/c1')), getDoc(D(br, 'calPhotos/c1'))]), true);
await t('صور التقويم: بدون دخول لا', getDoc(D(env.unauthenticatedContext().firestore(), 'calPhotos/c1')), false);
await t('صور التقويم: موظف الفرع بحساب الحضور لا', getDoc(D(sSt, 'calPhotos/c1')), false);
await t('صور التقويم: المحرّر يمسح', deleteDoc(D(sCe, 'calPhotos/c1')), true);
// النسخة الأسبوعية: حساب الربط لازم يقرا كل مجموعة في COLLECTIONS
const gs = new URL('RshafOpsSync.gs', 'file://' + (process.argv[2] || 'firestore.rules').replace(/^(?!\/)/, process.cwd() + '/'));
const cols = [...fs.readFileSync(gs, 'utf8').match(/COLLECTIONS: \[([\s\S]*?)\]/)[1].matchAll(/'(\w+)'/g)].map(x => x[1]);
for (const c of cols) await t('نسخة: ' + c, getDocs(collection(integ, c)), true);
// ── الإقامات والعقود (staffDocs): التاريخ بس، للمدير العام والموارد البشرية (HA عنده att_all) ──
await env.withSecurityRulesDisabled(async c => { const f = c.firestore();
  await setDoc(doc(f, 'employees/SDH'), { name: 'sdh', modules: ['att_all'], supType: 'admin', userType: 'sdhr' }); await setDoc(doc(f, 'roles/U_sdh'), { role: 'supervisor', empId: 'SDH' });
  await setDoc(doc(f, 'employees/SDM'), { name: 'sdm', modules: [], supType: 'admin', userType: 'sdhr', deptHead: true }); await setDoc(doc(f, 'roles/U_sdm'), { role: 'supervisor', empId: 'SDM' });
  await setDoc(doc(f, 'staffDocs/S1'), { who: 'S1', name: 's1', iqama: '2027-01-10', contract: 'na', by: 'admin', byName: 'x', at: 'x' }); });
const sdh = db('U_sdh'), sdm = db('U_sdm'), SDQ = x => query(collection(x, 'staffDocs'), where('iqama', '>=', '2000-01-01'), where('iqama', '<=', '2027-01-27'));
const sd = (who, by, o = {}) => ({ who, name: 'n', iqama: '2027-05-01', contract: '', by, byName: 'n', at: '2026-12-28T00:00:00Z', ...o });
for (const [n, x] of [['المدير العام', sup], ['الموارد البشرية', sdh]]) { await t('وثائق: ' + n + ' يقرا', getDocs(collection(x, 'staffDocs')), true); await t('وثائق: ' + n + ' استعلام القريب', getDocs(SDQ(x)), true); }
for (const [n, x] of [['مشرف الفرع', a], ['الجودة', q], ['مدير التشغيل', o], ['المحاسب', acc], ['مدير قسم التسويق', mh], ['مدير قسم الموارد بدون الصلاحية', sdm], ['الشفت', br], ['الموظف نفسه', db('U_st')], ['بدون دخول', anon]]) {
  await t('وثائق: ' + n + ' ما يقرا', getDoc(D(x, 'staffDocs/S1')), false); await t('وثائق: ' + n + ' ما يستعلم', getDocs(SDQ(x)), false); await t('وثائق: ' + n + ' ما يكتب', setDoc(D(x, 'staffDocs/S2'), sd('S2', 'A')), false); }
// النسخة الاحتياطية: حساب الربط يقرا الأدوار والأقسام والوثائق ونسخة الأرصدة، وما يكتب ولا يقرا البيانات الشخصية
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); await setDoc(doc(f, 'lvBak/p0'), { at: 'x', part: 0, of: 1, data: '[]' }); await setDoc(doc(f, 'sections/x_zz'), { items: [] }); await setDoc(doc(f, 'policies/PZ'), { t: 'x' }); });
for (const c of ['roles', 'sections', 'staffDocs', 'lvBak', 'auditLog']) await t('نسخة+: حساب الربط يقرا ' + c, getDocs(collection(integ, c)), true);
for (const c of ['empProfiles', 'policies', 'chats']) await t('نسخة+: حساب الربط ما يقرا ' + c, getDocs(collection(integ, c)), false);
for (const [p, o] of [['roles/U_int', { role: 'super' }], ['roles/NEW1', { role: 'super' }], ['roles/U_a', { role: 'super' }], ['sections/x_zz', { items: [1] }], ['staffDocs/S1', { iqama: '2030-01-01' }], ['lvBak/p0', { data: 'z' }], ['auditLog/ZZ', { by: 'x' }]]) { await t('نسخة+: حساب الربط ما يكتب ' + p, setDoc(D(integ, p), o, { merge: true }), false); await t('نسخة+: حساب الربط ما يمسح ' + p, deleteDoc(D(integ, p)), false); }
for (const [n, x] of [['مشرف الفرع', a], ['الجودة', q], ['مدير التشغيل', o], ['المحاسب', acc], ['مدير قسم', mh], ['الموارد البشرية', sdh], ['الشفت', br], ['الموظف', db('U_st')], ['بدون دخول', anon]]) { await t('نسخة+: ' + n + ' ما يقرا نسخة الأرصدة', getDoc(D(x, 'lvBak/p0')), false); await t('نسخة+: ' + n + ' ما يكتبها', setDoc(D(x, 'lvBak/p0'), { data: 'z' }), false); await t('نسخة+: ' + n + ' ما يسحب الأدوار', getDocs(collection(x, 'roles')), false); }
await t('نسخة+: المدير العام يكتب نسخة الأرصدة', setDoc(D(sup, 'lvBak/p0'), { at: 'x', part: 0, of: 1, data: '[]' }), true);
{ // 84-8: المهمة اللي خلصت ما ينكتب فوقها. 84-14: زيارة بتاريخ جاي. 84-6: إعدادات بأنواع كثيرة
  const id = 'sX_BR1_' + rdy, run = { branchId: 'BR1', date: rdy, status: 'done', by: 'أ', doneAt: 'x1', answers: { s: { v: 'media:1' } } };
  await t('84-8: الأول يخلص المهمة', setDoc(D(br, 'opsRuns/' + id), run), true);
  await t('84-8: نفس الإرسال مرة ثانية (الرد ضاع)', setDoc(D(br, 'opsRuns/' + id), run, { merge: true }), true);
  await t('84-8: جوال ثاني ما يكتب فوقه', setDoc(D(br, 'opsRuns/' + id), { ...run, by: 'ب', doneAt: 'x2' }, { merge: true }), false);
  await t('84-8: ولا يغيّر الجواب بس', updateDoc(D(br, 'opsRuns/' + id), { answers: { s: { v: true } } }), false);
  await t('84-8: الذكاء يكتب المطابقة', updateDoc(D(integ, 'opsRuns/' + id), { matches: { s: { ok: true } }, aiAt: 'x' }), true);
  const nx = k => new Date(Date.now() + 3 * 36e5 + k * 864e5).toISOString().slice(0, 10);
  await t('84-14: زيارة بكرة ترفض', addDoc(collection(a, 'visits2'), { empId: 'A', date: nx(1) }), false); await t('84-14: زيارة اليوم وأمس', Promise.all([addDoc(collection(a, 'visits2'), { empId: 'A', date: nx(0) }), addDoc(collection(a, 'visits2'), { empId: 'A', date: nx(-1) })]), true);
  const cfg = await getDoc(D(sup, 'reqConfig/main')), old = cfg.exists() ? cfg.data() : null, lv = [...Array(12)].map((_, i) => ({ id: 'V' + i, name: 'x', steps: i % 2 ? ['admin'] : [], maxCost: 500, executor: 'admin' })), ty = [...Array(32)].map((_, i) => ({ id: 'ty' + i, name: 'x', level: 'V' + (i % 2 ? 11 : 10) }));
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'reqConfig/main'), { levels: lv, types: ty, tl: Object.fromEntries(ty.map(x => [x.id, x.level])) }));
  const rq = (i, o = {}) => setDoc(D(a, 'requests/ty' + i + (o.k || '')), { no: 1, typeId: 'ty' + i, levelId: 'V10', title: 'x', estCost: 200, requesterId: 'A', requesterName: 'x', chain: [], step: 0, status: 'in_progress', executor: { who: 'admin', name: 'x' }, log: [{ at: 'x' }], comments: [], ...o });
  for (const i of [0, 12, 14, 20, 30]) await t('84-6: النوع رقم ' + (i + 1) + ' بدون موافقة', rq(i), true);
  await t('84-6: نوع مستواه يحتاج موافقة يرفض', rq(31), false); await t('84-6: فوق الحد يرفض', rq(30, { k: 'z', estCost: 900 }), false); await t('84-6: نوع مو موجود يرفض', rq(99), false);
  await env.withSecurityRulesDisabled(c => old ? setDoc(doc(c.firestore(), 'reqConfig/main'), old) : deleteDoc(doc(c.firestore(), 'reqConfig/main')));
}
await t('وثائق: المدير العام يكتب', setDoc(D(sup, 'staffDocs/S2'), sd('S2', 'admin')), true);
await t('وثائق: الموارد البشرية تكتب', setDoc(D(sdh, 'staffDocs/S3'), sd('S3', 'SDH', { iqama: 'na' })), true);
await t('وثائق: الموارد البشرية تعدّل', updateDoc(D(sdh, 'staffDocs/S2'), { iqama: '2028-05-01', by: 'SDH' }), true);
await t('وثائق: الموارد البشرية ما تكتب وثائقها', setDoc(D(sdh, 'staffDocs/emp_SDH'), sd('emp_SDH', 'SDH')), false);
await t('وثائق: المدير العام يكتب وثائقها', setDoc(D(sup, 'staffDocs/emp_SDH'), sd('emp_SDH', 'admin')), true);
await t('وثائق: ما تنكتب باسم غيره', setDoc(D(sdh, 'staffDocs/S4'), sd('S4', 'admin')), false);
await t('وثائق: رقم المستند لازم يطابق', setDoc(D(sup, 'staffDocs/S4'), sd('S5', 'admin')), false);
await t('وثائق: رقم إقامة ما ينقبل', setDoc(D(sup, 'staffDocs/S4'), sd('S4', 'admin', { iqama: '2412345678' })), false);
await t('وثائق: خانة زيادة ما تنقبل', setDoc(D(sup, 'staffDocs/S4'), sd('S4', 'admin', { file: 'x' })), false);
await t('وثائق: الموارد البشرية ما تحذف', deleteDoc(D(sdh, 'staffDocs/S2')), false);
await t('وثائق: المدير العام يحذف', deleteDoc(D(sup, 'staffDocs/S2')), true);
// ── نقاط زيارات المدير: رد المشرف ومهمة الخصم ──
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'adminVisits/V1'), { supId: 'A', note: 'x\ny', deduct: false, fixes: { n1: { status: 'done', note: 'z', at: 't', by: 'a' } } }); await setDoc(doc(d, 'adminVisits/V2'), { supId: 'B', note: 'x' }); });
const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), fx = (st = 'done', n = 'تم') => ({ status: st, note: n, at: 't', by: 'a' });
await t('زيارة: المشرف يرد على نقطة', updateDoc(D(a, 'adminVisits/V1'), { 'fixes.n0': fx('not_done'), fixKey: 'n0', fixUpdatedAt: 't' }), true);
await t('زيارة: مشرف ثاني ما يرد', updateDoc(D(b, 'adminVisits/V1'), { 'fixes.n0': fx(), fixKey: 'n0', fixUpdatedAt: 't' }), false);
await t('زيارة: ما يغيّر نقطتين سوا', updateDoc(D(a, 'adminVisits/V1'), { 'fixes.n0': fx(), 'fixes.n1': fx('not_done'), fixKey: 'n0', fixUpdatedAt: 't' }), false);
await t('زيارة: ما يشيل الخصم معها', updateDoc(D(a, 'adminVisits/V1'), { 'fixes.n0': fx(), fixKey: 'n0', fixUpdatedAt: 't', deduct: true }), false);
await t('زيارة: ما يغيّر الملاحظة', updateDoc(D(a, 'adminVisits/V1'), { note: '' }), false);
await t('زيارة: بدون ملاحظة يرفض', updateDoc(D(a, 'adminVisits/V1'), { 'fixes.n0': fx('done', ''), fixKey: 'n0', fixUpdatedAt: 't' }), false);
await t('زيارة: حالة غريبة ترفض', updateDoc(D(a, 'adminVisits/V1'), { 'fixes.n0': fx('x'), fixKey: 'n0', fixUpdatedAt: 't' }), false);
await t('زيارة: موظف الفرع ما يرد', updateDoc(D(db('U_stB'), 'adminVisits/V2'), { 'fixes.n0': fx(), fixKey: 'n0', fixUpdatedAt: 't' }), false);
const avt = (d, o = {}, id, noTk) => { const x = { empId: 'A', title: 't', description: 'd', deadlineDays: 1, importance: 5, status: 'pending', createdAt: 'x', date: today, createdBy: 'system', avVisitId: 'V1', avKey: 'n0', branchName: 'b', ...o }, i = id || 'avtask_' + x.avVisitId + '_' + x.avKey, w = writeBatch(d); w.set(D(d, 'tasks/' + i), x); if (!noTk) w.update(D(d, 'adminVisits/' + x.avVisitId), { ['tasked.' + x.avKey]: i }); return w.commit(); };
for (const [n, o, id, no] of [['خصم أقل', { importance: 1 }], ['مدة أطول', { deadlineDays: 9 }], ['على غيره', { empId: 'B' }], ['زيارة غيره', { avVisitId: 'V2' }], ['منتهية جاهزة', { status: 'done' }], ['رقم ثاني', {}, 'avtask_zz'], ['بدون ربط الزيارة', {}, null, 1]]) await t('مهمة زيارة: ' + n + ' ترفض', avt(a, o, id, no), false);
await t('مهمة زيارة: ما تنعلّم بدون مهمة', updateDoc(D(a, 'adminVisits/V1'), { 'tasked.n0': 'avtask_V1_n0' }), false);
await t('مهمة زيارة: مشرف ثاني ما يفتحها', avt(b), false); await t('مهمة زيارة: المشرف يفتحها على نفسه', avt(a), true); await t('مهمة زيارة: الثانية لنفس الزيارة', avt(a, { avKey: 'n1' }), true);
await t('مهمة زيارة: ما يشيل علامتها', updateDoc(D(a, 'adminVisits/V1'), { tasked: {} }), false);
// ── كل موظف يغيّر كلمة سره بنفسه (pcSwap) ──
const nowS = () => Math.floor(Date.now() / 1000), ctx = (u, ago = 10) => env.authenticatedContext(u, { auth_time: nowS() - ago }).firestore();
const seedSelf = () => env.withSecurityRulesDisabled(async c => { const d = c.firestore(), S = (p, v) => setDoc(doc(d, p), v);
  for (const x of ['nS', 'nS2', 'nE', 'nA']) { await deleteDoc(doc(d, 'roles/' + x)); await deleteDoc(doc(d, 'attDevices/' + x)); }
  await S('roles/P_st', { role: 'staff', subId: 'PS', name: 'هند', supervisorId: 'A' }); await S('subEmployees/PS', { name: 'هند', supervisorId: 'A', att: { enabled: true, branchId: 'b', uid: 'P_st' } }); await S('attDevices/P_st', { cred: 'c' });
  await S('roles/P_e', { role: 'supervisor', empId: 'PE', inc: '' }); await S('employees/PE', { name: 'e', modules: [], authUid: 'P_e' });
  await S('roles/P_a', { role: 'accountant', name: 'م' }); await S('appConfig/main', { accountants: { P_a: 'م', Z: 'ثاني' }, x: 1, shiftPin10: { U_br: true, U_brP: true, U_br2: true, U_OR: true, P_b: true, U_zAM: true, U_zAL: true } }); await S('roles/P_b', { role: 'branch', branchId: 'BR1' }); });
const swapS = (d, o = {}) => { const b = writeBatch(d), n = o.n || 'nS'; b.set(D(d, 'roles/' + n), o.role || { role: 'staff', subId: 'PS', name: 'هند', supervisorId: 'A' }); if (!o.keep) b.delete(D(d, 'roles/P_st')); if (!o.noPtr) b.update(D(d, 'subEmployees/PS'), { 'att.uid': n, ...(o.att || {}) });
  if (!o.noDev) { b.set(D(d, 'attDevices/' + n), o.dev || { cred: 'c' }); b.delete(D(d, 'attDevices/P_st')); } if (o.two) b.set(D(d, 'roles/nS2'), { role: 'staff', subId: 'PS', name: 'هند', supervisorId: 'A' }); return b.commit(); };
for (const [n, o, ago] of [['صلاحية أعلى', { role: { role: 'super' } }], ['فرع ثاني', { role: { role: 'staff', subId: 'S2', name: 'هند', supervisorId: 'A' } }], ['القديمة تبقى', { keep: 1 }], ['بدون البطاقة', { noPtr: 1 }], ['بدون نقل الجوال', { noDev: 1 }], ['جوال ثاني', { dev: { cred: 'z' } }], ['حسابين', { two: 1 }], ['يغيّر مكان دوامه معها', { att: { 'att.branchId': 'q' } }], ['دخول قديم', {}, 900]]) { await seedSelf(); await t('كلمتي: ' + n + ' يرفض', swapS(ctx('P_st', ago), o), false); }
await seedSelf(); await t('كلمتي: موظف يغيّرها', swapS(ctx('P_st')), true); await t('كلمتي: القديمة ما تقرا', getDoc(D(ctx('P_st'), 'attLogs/PS_2026-01-01')), false);
const swapE = d => { const b = writeBatch(d); b.set(D(d, 'roles/nE'), { role: 'supervisor', empId: 'PE', inc: '' }); b.delete(D(d, 'roles/P_e')); b.update(D(d, 'employees/PE'), { authUid: 'nE' }); return b.commit(); };
await t('كلمتي: مدير قسم أو مشرف يغيّرها', swapE(ctx('P_e')), true);
const swapA = (d, name) => { const b = writeBatch(d); b.set(D(d, 'roles/nA'), { role: 'accountant', name: 'م' }); b.delete(D(d, 'roles/P_a')); b.update(D(d, 'appConfig/main'), { accountants: { nA: name, Z: 'ثاني' } }); return b.commit(); };
await t('كلمتي: المحاسب ما يغيّر الاسم', swapA(ctx('P_a'), 'غيره'), false); await t('كلمتي: المحاسب يغيّرها', swapA(ctx('P_a'), 'م'), true);
{ const d = ctx('P_b'), b = writeBatch(d); b.set(D(d, 'roles/nS2'), { role: 'branch', branchId: 'BR1' }); b.delete(D(d, 'roles/P_b')); await t('كلمتي: الشفت المشترك ما يغيّرها', b.commit(), false); }
// own = «صاحبه اختار كلمته» (js/firstpass.js fpDue): يكتبها تغييره هو فقط، فلا يقدر مديره يلغي إلزامه
await seedSelf(); await t('كلمتي: تغييره يكتب own', swapS(ctx('P_st'), { role: { role: 'staff', subId: 'PS', name: 'هند', supervisorId: 'A', own: 'yes' } }), true);
await seedSelf(); await t('كلمتي: own بقيمة ثانية يرفض', swapS(ctx('P_st'), { role: { role: 'staff', subId: 'PS', name: 'هند', supervisorId: 'A', own: 'no' } }), false);
await seedSelf(); await t('كلمتي: own ما يمرر تغيير الصلاحية', swapS(ctx('P_st'), { role: { role: 'staff', subId: 'S2', name: 'هند', supervisorId: 'A', own: 'yes' } }), false);
{ const r = { role: 'staff', subId: 'OW', name: 'و', supervisorId: 'A' };
  await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await deleteDoc(doc(d, 'roles/U_ow')); await deleteDoc(doc(d, 'roles/U_ow2')); await setDoc(doc(d, 'subEmployees/OW'), { name: 'و', supervisorId: 'A' }); });
  await t('own: المشرف ما ينشئ حساباً بها', setDoc(D(a, 'roles/U_ow'), { ...r, own: 'yes' }), false); await t('own: وينشئه بدونها', setDoc(D(a, 'roles/U_ow'), r), true);
  await t('own: المشرف ما يضيفها بعدين', updateDoc(D(a, 'roles/U_ow'), { own: 'yes' }), false);
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'roles/U_ow2'), { ...r, own: 'yes' }); });
  await t('own: المشرف يعدّل مكان دوام من اختار كلمته', updateDoc(D(a, 'roles/U_ow2'), { branchId: 'z' }), true);
  await t('own: وما يغيّرها', updateDoc(D(a, 'roles/U_ow2'), { own: '' }), false); }
// ── الأدوار (js/userroles.js): «اطلاع فقط» يقرا وما يكتب، و«اطلاع وتعديل» يكتب، والقسم اللي مو في الدور مقفول ──
const RLV = ['emp_rating', 'branch_rate', 'housing', 'warehouse', 'complaints', 'circulars', 'purchasing_mgr', 'att_all', 'equipment', 'income', 'visits', 'daily', 'tasks', 'branch_ops', 'employees', 'x_tr'];
await env.withSecurityRulesDisabled(async c => { const d = c.firestore(), S = (p, v) => setDoc(doc(d, p), v);
  for (const [k, x] of [['V', { viewMods: RLV }], ['W', { viewMods: [] }]]) {
    await S('roles/U_l' + k, { role: 'supervisor', empId: 'L' + k, inc: 'yes' }); await S('employees/L' + k, { name: k, modules: RLV, supType: 'branch', modSet: true, roleId: 'r', ...x });
    await S('tasks/LT' + k, { empId: 'L' + k, title: 't', status: 'pending' }); await S('subEmployees/LS' + k, { name: 's', supervisorId: 'L' + k }); await S('circulars/LC' + k, { publishedBy: 'L' + k }); await S('visits2/LZ' + k, { empId: 'L' + k, date: '2026-12-14' });
    await S('equipment/LE' + k, { name: 'x', branchId: 'BR1', ownerId: 'L' + k, moves: [], maint: [] }); await S('complaints/LQ' + k, { status: 'new', log: [], assigneeId: '' }); await S('waste/LW' + k, { status: 'pending', branchId: 'BR1' }); await S('incomeShifts/LI' + k, { status: 'submitted', branchId: 'BR1' }); }
  await S('roles/U_lN', { role: 'supervisor', empId: 'LN' }); await S('employees/LN', { name: 'n', modules: ['x_tr'], supType: 'admin', userType: 'zz' }); // ما انكتبت له درجات
  await S('roles/U_lS', { role: 'supervisor', empId: 'LS' }); await S('employees/LS', { name: 's', modules: ['daily'], viewMods: [], supType: 'branch', modSet: true }); // مربوط بدور ما فيه الزيارات
  await S('roles/U_lH', { role: 'supervisor', empId: 'LH' }); await S('employees/LH', { name: 'h', modules: ['complaints', 'equipment'], viewMods: ['complaints'], supType: 'admin', userType: 'lv', deptHead: true }); await S('employees/LX', { name: 'x', role: 'r', modules: [], supType: 'admin', userType: 'lv', managerId: 'LH' });
  await S('sections/x_tr', { items: [], updatedAt: 't', updatedBy: 'admin' }); await S('sections/x_no', { items: [], updatedAt: 't', updatedBy: 'admin' }); });
for (const [k, ok] of [['V', false], ['W', true]]) { const d = db('U_l' + k), me = 'L' + k, n = (ok ? 'تعديل: ' : 'اطلاع: ما يكتب ') , U = (p, x) => updateDoc(D(d, p + k), x), N = (c, x) => addDoc(collection(d, c), x);
  await t(n + 'الزيارات', N('visits2', { empId: me, date: '2026-12-14' }), ok); await t(n + 'حذف زيارة', deleteDoc(D(d, 'visits2/LZ' + k)), ok); await t(n + 'التقرير اليومي', N('dailyReports', { empId: me, date: '2026-12-14' }), ok);
  await t(n + 'تقييم الموظفين', N('empEvals', { supervisorId: me }), ok); await t(n + 'تقييم الفروع', N('branchEvals', { supervisorId: me }), ok); await t(n + 'السكن', N('housingEvals', { supervisorId: me }), ok); await t(n + 'المستودع', N('warehouseEvals', { supervisorId: me }), false);
  await t(n + 'المهام', U('tasks/LT', { status: 'in_progress' }), ok); await t(n + 'موظفينه', U('subEmployees/LS', { name: 'q' }), ok); await t(n + 'التعاميم', N('circulars', { publishedBy: me }), ok); await t(n + 'حذف تعميم', deleteDoc(D(d, 'circulars/LC' + k)), ok);
  await t(n + 'المعدات', U('equipment/LE', { name: 'y' }), ok); await t(n + 'الشكاوى', N('complaints', { byId: me, status: 'new', log: [], assigneeId: '', desc: 'x' }), ok); await t(n + 'الموردين', N('suppliers', { name: 'm' }), ok); await t(n + 'الدخل', U('incomeShifts/LI', { status: 'read' }), ok);
  await t(n + 'دوام الكل', updateDoc(D(d, 'subEmployees/S2'), { att: { enabled: true, branchId: 'b' } }), ok); await t(n + 'وثائق الموظفين', setDoc(D(d, 'staffDocs/S9'), sd('S9', me)), ok);
  await t(n + 'القسم الأساسي', setDoc(D(d, 'sections/x_tr'), { items: [{ id: '1', t: 'x' }], updatedAt: 't', updatedBy: me }), ok);
  await t('القسم الأساسي: ينقرا ' + k, getDoc(D(d, 'sections/x_tr')), true); await t('الشكاوى: تنقرا ' + k, getDoc(D(d, 'complaints/LQ' + k)), true); await t('قسم أساسي مو عنده ما ينقرا ' + k, getDoc(D(d, 'sections/x_no')), false);
  await t('ما يغيّر درجته بنفسه ' + k, updateDoc(D(d, 'employees/' + me), { viewMods: [] }), false); await t('ما يعدّل الأدوار ' + k, updateDoc(D(d, 'appLists/main'), { userRoles: [] }), false); }
await t('قسم أساسي بدون درجات = اطلاع', setDoc(D(db('U_lN'), 'sections/x_tr'), { items: [], updatedAt: 't', updatedBy: 'LN' }), false); await t('قسم أساسي: مشرف ما اختير له ما يقراه', getDoc(D(a, 'sections/x_tr')), false);
await t('مربوط بدور: قسم مو في دوره ما يكتب فيه', addDoc(collection(db('U_lS'), 'visits2'), { empId: 'LS', date: '2026-12-14' }), false); await t('مربوط بدور: اللي في دوره يكتب', addDoc(collection(db('U_lS'), 'dailyReports'), { empId: 'LS', date: '2026-12-14' }), true);
await t('بدون دور: مشرف الفروع زي ما كان', addDoc(collection(a, 'visits2'), { empId: 'A', date: '2026-12-14' }), true);
const hd = x => updateDoc(D(db('U_lH'), 'employees/LX'), { modules: x, updatedAt: 't', updatedBy: 'LH' }); await t('مدير القسم ما يعطي اللي له فيه اطلاع', hd(['complaints']), false); await t('ويعطي اللي له فيه تعديل', hd(['equipment']), true); await t('وما يكتب الدور ولا الدرجة', updateDoc(D(db('U_lH'), 'employees/LX'), { roleId: 'r' }), false);
await t('المدير العام يربط بالدور', updateDoc(D(sup, 'employees/LX'), { roleId: 'r', viewMods: ['complaints'], modSet: true, modules: ['complaints'] }), true); await t('المدير العام يكتب القسم الأساسي', setDoc(D(sup, 'sections/x_new'), { items: [], updatedAt: 't', updatedBy: 'admin' }), true);
// ── الخروج النهائي من المدير العام بس، ونقل مدير التشغيل مقفل في القواعد (قاعدته على فرع claude/ommove) ──
const omSeed = () => env.withSecurityRulesDisabled(async c => { const d = c.firestore(), S = (p, v) => setDoc(doc(d, p), v); await S('employees/O', { name: 'o', modules: [], opsMgr: true, supType: 'branch' });
  await S('subEmployees/M1', { name: 'm', supervisorId: 'A', att: { enabled: true, branchId: 'b1', branchName: 'x', uid: 'U_m1', start: '08:00' } }); await S('roles/U_m1', { role: 'staff', subId: 'M1', supervisorId: 'A', branchId: 'b1' }); await S('subEmployees/M2', { name: 'g', supervisorId: 'A', finalExitDate: '2026-01-01' }); });
const omU = (d, x = {}, id = 'M1') => updateDoc(D(d, 'subEmployees/' + id), { supervisorId: 'B', supervisorName: 'b', branchId: 'b2', branchName: 'y', shift: 'pm', bsHist: [{ d: '2026-12-28', b: 'y' }], 'att.branchId': 'b2', 'att.branchName': 'y', ...x });
await omSeed();
await t('نقل: مدير التشغيل ما ينقل من عنده', omU(o), false);
await t('خروج: مدير التشغيل يطلب', addDoc(collection(o, 'leaveRequests'), { type: 'final_exit', subId: 'M1', requestedBy: 'O', status: 'pending', start: '2026-12-28' }), true); await t('خروج: المدير العام يسجّل', updateDoc(D(sup, 'subEmployees/M1'), { finalExitDate: '2026-12-28' }), true);
// ── الصلاحيات الثمان (acts): كل حرف لحاله، والخاص به، وما أحد يرفع نفسه ──
await omSeed(); await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'subEmployees/M1'), { name: 'm', supervisorId: 'A', att: { enabled: true, branchId: 'b1', branchName: 'x', uid: 'U_m1', start: '08:00' } }); });
await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'employees/B'), { name: 'b', supType: 'branch', modules: [] }); await setDoc(doc(c.firestore(), 'roles/U_o'), { role: 'supervisor', empId: 'O', inc: '' }); await updateDoc(doc(c.firestore(), 'employees/O'), { modules: ['employees'], modSet: true, viewMods: [], acts: ['employees:R', 'employees:m'] }); });
for (const [n, x] of [['مشرف مو موجود', { supervisorId: 'ZZ' }], ['قسم إداري', { supervisorId: 'M' }], ['بدون مشرف', { supervisorId: '' }], ['وقت الدوام', { 'att.start': '10:00' }], ['حساب الدخول', { 'att.uid': 'z' }], ['الجوال', { phone: '1' }], ['خروج نهائي', { finalExitDate: '2026-12-01' }]]) await t('نقل مدير التشغيل: ما يغيّر ' + n, omU(o, x), false);
await t('نقل: اللي خرج ما ينتقل', updateDoc(D(o, 'subEmployees/M2'), { supervisorId: 'B' }), false); await t('نقل: مشرف عادي ما ينقل', omU(b), false); await t('نقل: حساب الدخول ما يسبق البطاقة', updateDoc(D(o, 'roles/U_m1'), { supervisorId: 'B' }), false);
await t('نقل: مدير التشغيل ينقل', omU(o), true); await t('نقل: حساب الدخول يتبعه', updateDoc(D(o, 'roles/U_m1'), { supervisorId: 'B', branchId: 'b2', branchName: 'y' }), true); await t('نقل: ما يغيّر نوع الحساب', updateDoc(D(o, 'roles/U_m1'), { role: 'super' }), false);
await t('نقل: السجل', addDoc(collection(o, 'subTransferLog'), { subId: 'M1', subName: 'm', fromSupId: 'A', toSupId: 'B', date: TD, ts: 1 }), true); await t('نقل: سجل ما صار', addDoc(collection(o, 'subTransferLog'), { subId: 'M1', subName: 'm', fromSupId: 'A', toSupId: 'Q', date: '2026-12-28', ts: 1 }), false);
await t('قراءة الكل: مدير التشغيل يقرا موظف غيره', getDoc(D(o, 'subEmployees/M2')), true);
{ const S8 = (id, sup, mods, acts, view = []) => env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await setDoc(doc(d, 'employees/' + id), { name: id, supType: sup, userType: 'q8', modules: mods, viewMods: view, modSet: true, ...(acts ? { acts } : {}), authUid: 'U_' + id }); await setDoc(doc(d, 'roles/U_' + id), { role: 'supervisor', empId: id, inc: mods.includes('income') ? 'yes' : '' }); });
  const T0 = { title: 't', description: '', links: [], deadlineDays: 7, importance: 5, status: 'pending', createdAt: new Date().toISOString(), date: TD }, L = l => ({ st: 'pending', at: 'x', by: l, byName: '', note: '' });
  const seedT = () => env.withSecurityRulesDisabled(async c => { const d = c.firestore(); for (const [k, x] of [['T8a', { empId: 'Z1', createdBy: 'admin' }], ['T8b', { empId: 'Z1', createdBy: 'admin', status: 'pending_approval' }], ['T8c', { empId: 'Z2', createdBy: 'admin', del: { at: 'x', by: 'admin', byName: '', st: 'pending' }, status: 'cancelled' }]]) await setDoc(doc(d, 'tasks/' + k), { ...T0, ...x, log: [L('admin')] }); });
  await S8('Z1', 'admin', ['tasks'], ['tasks:o']); await S8('Z2', 'branch', ['tasks'], ['tasks:o']); await S8('ZOLD', 'branch', ['tasks'], null); await seedT();
  const id20 = n => ('t8' + n + 'x'.repeat(20)).slice(0, 20), al = 'oRcemad'.split('');
  for (const kind of ['admin', 'branch']) for (const l of al) { const id = 'P' + kind[0] + l, d = await S8(id, kind, ['tasks'], ['tasks:' + l]).then(() => db('U_' + id)), n = kind + ' ' + l + ': '; await seedT();
    await t(n + 'يقرا مهمة غيره', getDoc(D(d, 'tasks/T8a')), l === 'R'); await t(n + 'يقرا الكل', getDocs(collection(d, 'tasks')), l === 'R');
    await t(n + 'استعلام مهامه', getDocs(query(collection(d, 'tasks'), where('empId', '==', id))), true); await t(n + 'استعلام اللي أنشأها', getDocs(query(collection(d, 'tasks'), where('createdBy', '==', id))), true);
    await t(n + 'ينشئ', setDoc(D(d, 'tasks/' + id20(id)), { ...T0, empId: 'Z1', createdBy: id, createdByName: id }), l === 'c'); await t(n + 'ينشئ باسم غيره', setDoc(D(d, 'tasks/' + id20(id + 'q')), { ...T0, empId: 'Z1', createdBy: 'admin' }), false);
    await t(n + 'ينشئ منجزة', setDoc(D(d, 'tasks/' + id20(id + 'w')), { ...T0, empId: 'Z1', createdBy: id, status: 'done' }), false); await t(n + 'ينشئ لموظف مو موجود', setDoc(D(d, 'tasks/' + id20(id + 'e')), { ...T0, empId: 'NOPE', createdBy: id }), false);
    await t(n + 'يعدّل', updateDoc(D(d, 'tasks/T8a'), { title: 'n', log: [L('admin'), L(id)] }), l === 'e'); await t(n + 'يعدّل ويقفلها', updateDoc(D(d, 'tasks/T8a'), { title: 'n', status: 'done', log: [L('admin'), L(id), L(id)] }), false); await seedT();
    await t(n + 'يعدّل بدون سجل', updateDoc(D(d, 'tasks/T8a'), { title: 'z' }), false); await t(n + 'ينقل', updateDoc(D(d, 'tasks/T8a'), { empId: 'Z2', log: [L('admin'), L(id)] }), l === 'm'); await seedT(); await t(n + 'ينقل لمجهول', updateDoc(D(d, 'tasks/T8a'), { empId: 'NOPE', log: [L('admin'), L(id)] }), false);
    await t(n + 'يعتمد', updateDoc(D(d, 'tasks/T8b'), { status: 'done', approvedBy: id, log: [L('admin'), L(id)] }), l === 'a'); await seedT(); await t(n + 'يعتمد باسم غيره', updateDoc(D(d, 'tasks/T8b'), { status: 'done', approvedBy: 'admin', log: [L('admin'), L(id)] }), false); await t(n + 'يعتمد وهي ما انرسلت', updateDoc(D(d, 'tasks/T8a'), { status: 'done', approvedBy: id, log: [L('admin'), L(id)] }), false);
    const del = (by = id, st = 'pending') => ({ del: { at: 'x', by, byName: '', st }, status: 'cancelled', log: [L('admin'), L(id)] });
    await t(n + 'يحذف باسم غيره', updateDoc(D(d, 'tasks/T8a'), del('admin')), false); await t(n + 'يحذف بحالة غلط', updateDoc(D(d, 'tasks/T8a'), del(id, 'done')), false); await t(n + 'يحذف', updateDoc(D(d, 'tasks/T8a'), del()), l === 'd'); await t(n + 'حذف نهائي', deleteDoc(D(d, 'tasks/T8a')), false);
    await t(n + 'يسترجع', updateDoc(D(d, 'tasks/T8c'), { del: null, status: 'pending', log: [L('admin'), L(id)] }), false); await t(n + 'يلمس المحذوف', updateDoc(D(d, 'tasks/T8c'), { title: 'z', log: [L('admin'), L(id)] }), false);
    for (const x of [{ acts: ['tasks:R', 'tasks:d'] }, { roleIds: ['r'] }, { modules: ['tasks', 'income'] }, { viewMods: [] , acts: [] }]) await t(n + 'يرفع نفسه ' + Object.keys(x), updateDoc(D(d, 'employees/' + id), x), false);
  }
  // مهمته هو: ما يعدّلها ولا يحذفها ولا يعتمدها، حتى لو له كل الصلاحيات. واللي أنشأها ما يعتمدها
  await S8('PALL', 'branch', ['tasks'], al.map(l => 'tasks:' + l)); const A8 = db('U_PALL'); await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await setDoc(doc(d, 'tasks/T8m'), { ...T0, empId: 'PALL', createdBy: 'admin', status: 'pending_approval', log: [L('admin')] }); await setDoc(doc(d, 'tasks/T8k'), { ...T0, empId: 'Z1', createdBy: 'PALL', status: 'pending_approval', log: [L('admin')] }); });
  const l2 = [L('admin'), L('PALL')]; await t('مهمته: ما يعتمدها', updateDoc(D(A8, 'tasks/T8m'), { status: 'done', approvedBy: 'PALL', log: l2 }), false); await t('مهمته: ما يعدّل خصمها', updateDoc(D(A8, 'tasks/T8m'), { importance: 0, log: l2 }), false); await t('مهمته: ما ينقلها', updateDoc(D(A8, 'tasks/T8m'), { empId: 'Z1', log: l2 }), false); await t('مهمته: ما يحذفها', updateDoc(D(A8, 'tasks/T8m'), { del: { at: 'x', by: 'PALL', byName: '', st: 'pending_approval' }, status: 'cancelled', log: l2 }), false); await t('أنشأها: ما يعتمدها', updateDoc(D(A8, 'tasks/T8k'), { status: 'done', approvedBy: 'PALL', log: l2 }), false);
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'appLists/main'), { accDept: 'q8' }, { merge: true })); // المستودع يحتاج قسم الحسابات مع الصلاحية
  await t('البطاقة القديمة تقرا المهام زي اليوم', getDocs(collection(db('U_ZOLD'), 'tasks')), true); await t('البطاقة القديمة ما تنشئ', setDoc(D(db('U_ZOLD'), 'tasks/' + id20('old')), { ...T0, empId: 'Z1', createdBy: 'ZOLD' }), false);
  // باقي الأقسام: الحرف اللي ناقص يوقف كتابته بس
  const day = '2026-12-14', W = { visits: ['c', (d, me) => addDoc(collection(d, 'visits2'), { empId: me, date: day })], daily: ['c', (d, me) => addDoc(collection(d, 'dailyReports'), { empId: me, date: day })], emp_rating: ['c', (d, me) => addDoc(collection(d, 'empEvals'), { supervisorId: me, month: '2026-12' })], housing: ['c', (d, me) => addDoc(collection(d, 'housingEvals'), { supervisorId: me })], warehouse: ['c', (d, me) => addDoc(collection(d, 'warehouseEvals'), { supervisorId: me })],
    circulars: ['c', (d, me) => addDoc(collection(d, 'circulars'), { publishedBy: me })], purchasing_mgr: ['c', d => addDoc(collection(d, 'suppliers'), { name: 'm' })], complaints: ['c', (d, me) => addDoc(collection(d, 'complaints'), { byId: me, status: 'new', log: [], assigneeId: '', desc: 'x' })], x_t8: ['e', (d, me) => setDoc(D(d, 'sections/x_t8'), { items: [], updatedAt: 't', updatedBy: me })] };
  for (const [m, [l, f]] of Object.entries(W)) for (const on of [true, false]) { const id = 'W' + m + on, a = ['o', 'R', 'c', 'e', 'd'].filter(z => on ? z === l || z === 'R' : z !== l).map(z => m + ':' + z); await S8(id, 'branch', [m], a); await t(m + (on ? ' له ' : ' بدون ') + l, f(db('U_' + id), id), on); }
  // الشكاوى: الخاص به بس
  await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await setDoc(doc(d, 'complaints/C8'), { byId: 'x', assigneeId: 'y', status: 'new', log: [], desc: 'x' }); await setDoc(doc(d, 'complaints/C9'), { byId: 'CO', assigneeId: 'y', status: 'new', log: [], desc: 'x' }); });
  await S8('CO', 'admin', ['complaints'], ['complaints:o', 'complaints:c']); const co = db('U_CO'); await t('شكاوى: ما يقرا غيره', getDoc(D(co, 'complaints/C8')), false); await t('شكاوى: يقرا اللي سجّلها', getDoc(D(co, 'complaints/C9')), true); await t('شكاوى: استعلام اللي سجّلها', getDocs(query(collection(co, 'complaints'), where('byId', '==', 'CO'))), true); await t('شكاوى: الكل لا', getDocs(collection(co, 'complaints')), false); await t('شكاوى: ما يعدّل', updateDoc(D(co, 'complaints/C9'), { desc: 'z', log: [1] }), false);
  // قسم انضاف للبطاقة بدون صلاحيات مكتوبة = بدون كتابة
  await S8('NA', 'admin', ['complaints', 'housing'], ['complaints:R']); await t('قسم بدون صلاحيات مكتوبة', addDoc(collection(db('U_NA'), 'housingEvals'), { supervisorId: 'NA' }), false);
  await S8('EM', 'admin', ['employees'], ['employees:R']); await t('الموظفون قراءة الكل: قسم إداري', getDocs(collection(db('U_EM'), 'subEmployees')), true); await t('الموظفون قراءة الكل: ما ينقل', omU(db('U_EM')), false); await S8('EN', 'admin', ['employees'], ['employees:o']); await t('الموظفون الخاص به: ما يقرا الكل', getDocs(collection(db('U_EN'), 'subEmployees')), false);
}
// ── جولة الاختبار 28/12: S1 إلى S10. كل واحد: الثغرة مقفولة، والشغل العادي ماشي ──
{ const DY = n => ruh(n * 1440).slice(0, 10), YS = DY(-1), YB = ruh(-1440 - 240).slice(0, 10), D2 = DY(-2), D3 = DY(-3), ch = (...w) => w.map(who => ({ who, status: 'pending' }));
  await env.withSecurityRulesDisabled(async c => { const d = c.firestore(), S = (p, v) => setDoc(doc(d, p), v);
    for (const [k, x] of [['A', {}], ['B', {}], ['O', { opsMgr: true }]]) { await S('roles/U_z' + k, { role: 'supervisor', empId: 'Z' + k }); await S('employees/Z' + k, { name: 'ز' + k, modules: [], supType: 'branch', ...x }); }
    await S('roles/U_zAM', { role: 'branch', branchId: 'zb', shiftId: 'am' }); await S('roles/U_zAL', { role: 'branch', branchId: 'zb' });
    await S('roles/U_zS', { role: 'staff', subId: 'ZS1', supervisorId: 'ZA', branchId: 'zb', start: '08:00', end: '16:00' }); await S('attGeo/zb', { lat: 26, lng: 43 }); await S('attGeo/_cfg', { radius: 150, grace: 10 });
    await S('subEmployees/ZS1', { name: 'z', supervisorId: 'ZA', leaves: [{ start: '2026-01-01', end: '2026-01-05' }, { start: YB, end: DY(5) }], leaveStart: YB, leaveEnd: DY(5) }); await S('subEmployees/ZS2', { name: 'z2', supervisorId: 'ZB' });
    await S('reqConfig/main', { levels: [{ id: 'L1', steps: [], maxCost: 500 }, { id: 'L2', steps: [], maxCost: 0 }, { id: 'L3', steps: ['admin'], maxCost: 0 }, { id: 'L4', steps: ['oversight'], maxCost: 0 }], types: [{ id: 'maint', level: 'L1' }, { id: 'buy', level: 'L3' }, { id: 'op', level: 'L4' }] });
    await S('requests/ZC', { status: 'in_progress', requesterId: 'ZA', certSubId: 'ZS2', certField: 'healthCertExpiry', executor: { who: 'ZO' }, chain: [], log: [{ at: '1', by: 'ZA' }], comments: [{ at: '1', by: 'ZA', text: 'x' }, { at: '2', by: 'admin', text: 'y' }] });
    for (const k of ['1', '2', '3', '4']) await S('attLeaves/ZL' + k, { subId: 'ZS1', status: k === '2' ? 'rejected' : 'pending', from: '2027-02-01', to: '2027-02-03' });
    await S('incomeShifts/zb_am_' + D3, { branchId: 'zb', shiftId: 'am', date: D3, status: 'needs_fix' }); await S('incomeShifts/zb_am_' + D2, { branchId: 'zb', shiftId: 'am', date: D2, status: 'new' }); await S('incomeShifts/zb_am_x', { branchId: 'zb', shiftId: 'am', date: D3, status: 'new' });
    await S('companyDocs/c1', { name: 'x' }); await S('purchaseRequests/ZP', { byId: 'ZB', status: 'new', items: [1] }); await S('appConfig/monthLocks', { months: [] }); });
  const za = db('U_zA'), zb = db('U_zB'), zo = db('U_zO'), am = db('U_zAM'), al = db('U_zAL'), zs = db('U_zS');
  // S1
  const rqN = (x = {}) => addDoc(collection(za, 'requests'), { requesterId: 'ZA', status: 'in_progress', step: 0, chain: [], executor: { who: 'ZO' }, typeId: 'maint', levelId: 'L1', estCost: 0, log: [], ...x });
  await t('S1: بدون موافقة وبدون تكلفة', rqN(), true); await t('S1: صيانة داخل حد المستوى', rqN({ estCost: 300 }), true); await t('S1: فوق الحد بدون موافقة', rqN({ estCost: 50000 }), false);
  await t('S1: نوع يحتاج موافقة وانكتب له مستوى ثاني', rqN({ typeId: 'buy', estCost: 300 }), false); await t('S1: مستوى له موافقات وانرسل بدونها', rqN({ typeId: 'buy', levelId: 'L3', estCost: 300 }), false); await t('S1: تكلفة بالسالب', rqN({ estCost: -5 }), false);
  await t('S1: نفس النوع بموافقته', rqN({ typeId: 'buy', levelId: 'L3', estCost: 300, status: 'pending', chain: ch('admin') }), true);
  await t('S1: طلب مدير التشغيل، والموافق هو نفسه', addDoc(collection(zo, 'requests'), { requesterId: 'ZO', status: 'in_progress', step: 0, chain: [], executor: { who: 'admin' }, typeId: 'op', levelId: 'L4', estCost: 90, log: [] }), true); await t('S1: غيره ما يستفيد منها', rqN({ typeId: 'op', levelId: 'L4', estCost: 90 }), false);
  const au = (x = {}) => addDoc(collection(za, 'requests'), { auto: true, requesterId: 'admin', status: 'pending', step: 0, chain: ch('ZA'), executor: { who: 'admin' }, licenseKey: 'k', estCost: 0, log: [], ...x });
  await t('S1: التجديد التلقائي ماشي', au(), true); await t('S1: تلقائي وفيه تكلفة', au({ estCost: 9000 }), false); await t('S1: تلقائي والمنفّذ هو الموافق', au({ executor: { who: 'ZA' } }), false);
  const own = (w, x = {}) => au({ chain: ch(w), executor: { who: w }, ...x });
  await env.withSecurityRulesDisabled(async c => { for (const [k, d] of [['ZOPS', { opsMgr: true }], ['ZOV', { supType: 'branch_oversight' }]]) await setDoc(doc(c.firestore(), 'employees/' + k), d); });
  await t('تجديد: مدير التشغيل يعتمد وينفّذ', own('ZOPS'), true); await t('تجديد: والإشراف مثله', own('ZOV'), true); await t('تجديد: مشرف عادي لا', own('ZA'), false); await t('تجديد: رقم غير موجود', own('nobody'), false);
  await t('تجديد: بتكلفة لا', own('ZOPS', { estCost: 5 }), false); await t('تجديد: بدون رخصة ولا شهادة لا', own('ZOPS', { licenseKey: '' }), false);
  await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), 'reqConfig/main'))); await t('S1: بدون إعدادات محفوظة: صيانة بتكلفة', rqN({ estCost: 300 }), true); await t('S1: بدون إعدادات محفوظة: شراء بدون موافقة', rqN({ typeId: 'purchase', levelId: 'L2', estCost: 300 }), false);
  // S2
  const ct = { empId: 'ZB', createdBy: 'system', status: 'pending', importance: 5, reqId: 'ZC', certSubId: 'ZS2', certField: 'healthCertExpiry', title: 'x' }, mk = (d, x = {}, id = 'reqtask_ZC') => setDoc(D(d, 'tasks/' + id), { ...ct, ...x });
  await t('S2: مشرف مو المنفّذ ما يفتحها', mk(za), false); await t('S2: لمشرف غير مشرف الموظف', mk(zo, { empId: 'ZA' }), false); await t('S2: خصم أكبر', mk(zo, { importance: 50 }), false); await t('S2: رقم مو رقم الطلب', mk(zo, {}, 'reqtask_zz'), false);
  await t('S2: المنفّذ يفتحها', mk(zo), true); await t('S2: ويعيد رفعها', mk(zo, { reqNote: 'y' }), true); const dn = d => ({ status: 'done', completedNote: 'x', completedAt: 'x', newCertDate: d });
  await t('S2: صاحبها ما يقفلها بدون شهادة', updateDoc(D(zb, 'tasks/reqtask_ZC'), { status: 'done' }), false); await t('S2: ولا بتاريخ ما انكتب في البطاقة', updateDoc(D(zb, 'tasks/reqtask_ZC'), dn('2027-12-01')), false);
  await t('S2: يكتب الشهادة', updateDoc(D(zb, 'subEmployees/ZS2'), { healthCertExpiry: '2027-12-01' }), true); await t('S2: وبعدها يقفلها', updateDoc(D(zb, 'tasks/reqtask_ZC'), dn('2027-12-01')), true); await t('S2: وما ترجع تنفتح', mk(zo), false);
  // حد القواعد (ألف شرط لكل طلب): نفس الخطوة ببطاقة فيها كل الأقسام وكل الصلاحيات
  { const M8 = ['tasks', 'employees', 'complaints', 'circulars', 'equipment', 'team_tasks', 'purchasing_mgr', 'income', 'branch_ops', 'att_all', 'visits', 'daily', 'emp_rating', 'branch_rate', 'lab', 'warehouse', 'housing'], full = { modules: M8, viewMods: [], modSet: true, acts: M8.flatMap(m => [...'oRcemadx'].map(l => m + ':' + l)) };
    await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await updateDoc(doc(d, 'employees/ZB'), full); await updateDoc(doc(d, 'employees/ZO'), full); await deleteDoc(doc(d, 'tasks/reqtask_ZC')); await updateDoc(doc(d, 'subEmployees/ZS2'), { healthCertExpiry: '2026-12-30' }); });
    await t('حد القواعد: المنفّذ يفتح مهمة الشهادة', mk(zo), true); await t('حد القواعد: يكتب الشهادة', updateDoc(D(zb, 'subEmployees/ZS2'), { healthCertExpiry: '2027-12-01' }), true); await t('حد القواعد: يقفلها', updateDoc(D(zb, 'tasks/reqtask_ZC'), dn('2027-12-01')), true);
    await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); for (const k of ['ZB', 'ZO']) await updateDoc(doc(d, 'employees/' + k), { modules: [], viewMods: deleteField(), modSet: deleteField(), acts: deleteField() }); }); }
  // S3
  const su = x => updateDoc(D(za, 'subEmployees/ZS1'), x); await t('S3: المشرف ما يكتب خروج نهائي', su({ finalExitDate: TD }), false); await t('S3: ولا إجازة من عنده', su({ leaves: [{ start: TD, end: TD }] }), false);
  await t('S3: ولا يمد إجازة', su({ leaveEnd: DY(30) }), false); await t('S3: يعدّل بيانات موظفه', su({ name: 'ن', phone: '05', healthCertExpiry: '2027-01-01', att: { enabled: true, branchId: 'zb', start: '08:00' } }), true);
  await t('S3: يلغي إجازته الحالية', su({ leaveStart: '', leaveEnd: '', leaves: [{ start: '2026-01-01', end: '2026-01-05' }, { start: YB, end: YB }] }), true); await t('S3: الإلغاء ما يبدّل السجل كله', su({ leaveStart: '', leaveEnd: '', leaves: [{ start: '2025-01-01', end: '2025-01-05' }, { start: '2025-02-01', end: '2025-02-02' }] }), false);
  await t('84-1: ولا يمسح يوم انحسب', updateDoc(D(zo, 'subEmployees/ZS1'), { leaveStart: '', leaveEnd: '', leaves: [{ start: '2026-01-01', end: '2026-01-05' }] }), false);
  { // 84-1: الإجازات المعتمدة ما تتمدد ولا تنمسح ولا يتغير نوعها
    const DY = n => ruh(n * 1440 - 240).slice(0, 10); // يوم الشغل (يبدأ 4 الفجر)، نفس lvDay
    const seed = o => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'subEmployees/ZS1'), { name: 'z', supervisorId: 'ZA', ...o })), off = { leaveStart: '', leaveEnd: '' };
    const A = { start: DY(10), end: DY(12), type: 'annual', reqId: 'r1' }, P = { start: DY(-20), end: DY(-18), type: 'annual', reqId: 'r2' }, Q = { start: DY(-40), end: DY(-38), type: 'sick', reqId: 'r3' }, N = { start: DY(-3), end: DY(4), type: 'annual', reqId: 'r4' }, cur = x => ({ leaveStart: x.start, leaveEnd: x.end });
    const go = async (n, from, to, w) => { await seed(from); await t('84-1: ' + n, updateDoc(D(za, 'subEmployees/ZS1'), to), w); await seed(from); await t('84-1 مدير التشغيل: ' + n, updateDoc(D(zo, 'subEmployees/ZS1'), to), w); };
    await go('3 أيام تصير 60', { leaves: [A], ...cur(A) }, { ...off, leaves: [{ ...A, start: DY(-60), end: DY(0) }] }, false);
    await go('تتحول لإجازة ثانية', { leaves: [A], ...cur(A) }, { ...off, leaves: [{ start: DY(1), end: DY(20), type: 'sick' }] }, false);
    await go('تاريخ قديم ما يفتح إضافة', { leaves: [], leaveStart: DY(3), leaveEnd: DY(4) }, { ...off, leaves: [{ start: DY(-90), end: DY(-30), type: 'annual' }] }, false);
    await go('مسح إجازة قديمة منخصمة', { leaves: [A, P], ...cur(A) }, { ...off, leaves: [A] }, false);
    await go('مسح الاثنين', { leaves: [P, A], ...cur(A) }, { ...off, leaves: [] }, false);
    await go('الجاية تنلغي كاملة (الأخيرة)', { leaves: [Q, P, A], ...cur(A) }, { ...off, leaves: [Q, P] }, true);
    await go('الجاية تنلغي كاملة (الأولى)', { leaves: [A, Q, P], ...cur(A) }, { ...off, leaves: [Q, P] }, true);
    await go('الجاية تنلغي كاملة (بالنص)', { leaves: [Q, A, P], ...cur(A) }, { ...off, leaves: [Q, P] }, true);
    await go('الشغالة تنقطع أمس', { leaves: [Q, N, P], ...cur(N) }, { ...off, leaves: [Q, { ...N, end: YB }, P] }, true);
    await go('الشغالة ما تنمسح', { leaves: [Q, N, P], ...cur(N) }, { ...off, leaves: [Q, P] }, false);
    await go('الشغالة ما تنقطع قبل أمس', { leaves: [Q, N], ...cur(N) }, { ...off, leaves: [Q, { ...N, end: DY(-3) }] }, false);
    await go('القطع ما يغيّر النوع', { leaves: [N], ...cur(N) }, { ...off, leaves: [{ ...N, end: YB, type: 'unpaid' }] }, false);
    await go('القطع ما يشيل رقم الطلب', { leaves: [N], ...cur(N) }, { ...off, leaves: [{ start: N.start, end: YB }] }, false);
    await go('القطع ومعه تعديل على غيرها', { leaves: [P, N], ...cur(N) }, { ...off, leaves: [{ ...P, end: DY(-20) }, { ...N, end: YB }] }, false);
    await go('اللي خلصت: التاريخ ينمسح والقائمة نفسها', { leaves: [P], ...cur(P) }, { ...off, leaves: [P] }, true);
    await go('اللي خلصت ما تنمسح', { leaves: [P], ...cur(P) }, { ...off, leaves: [] }, false);
    await go('إجازة قديمة بدون قائمة: تنضاف بتاريخها', { leaveStart: DY(-9), leaveEnd: DY(-7) }, { ...off, leaves: [{ start: DY(-9), end: DY(-7) }] }, true);
    await go('وشغالة بدون قائمة: تنتهي أمس', { leaveStart: DY(-9), leaveEnd: DY(7) }, { ...off, leaves: [{ start: DY(-9), end: YB }] }, true);
    await go('وما تتمدد', { leaveStart: DY(-9), leaveEnd: DY(-7) }, { ...off, leaves: [{ start: DY(-9), end: DY(-1) }] }, false);
    await go('تاريخ البطاقة ما يتغير بدون قائمة', { leaves: [A], ...cur(A) }, { leaveStart: DY(1), leaveEnd: DY(50) }, false);
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'attLeaves/ZOK'), { subId: 'ZS1', status: 'approved', from: DY(20), to: DY(21) })); const K = { start: DY(20), end: DY(21), type: 'annual', reqId: 'ZOK' };
    await go('إضافة معتمدة', { leaves: [P] }, { leaves: [P, K], leaveStart: K.start, leaveEnd: K.end }, true);
    await go('إضافة معتمدة ومعها تعديل على القديم', { leaves: [P] }, { leaves: [{ ...P, end: DY(-20) }, K], leaveStart: K.start, leaveEnd: K.end }, false);
    await go('إضافة معتمدة وتاريخ حالي مزوّر', { leaves: [P] }, { leaves: [P, K], leaveStart: DY(-5), leaveEnd: DY(60) }, false);
    await go('نفس المعتمدة مرتين', { leaves: [K] }, { leaves: [K, K] }, false);
    const six = [1, 2, 3, 4, 5, 6].map(i => ({ start: DY(-100 - i * 3), end: DY(-99 - i * 3), type: 'a', reqId: 'x' + i })); await go('الإلغاء مع سجل طويل', { leaves: [...six, A], ...cur(A) }, { ...off, leaves: six }, true);
    await seed({ leaves: [{ start: '2026-01-01', end: '2026-01-05' }] });
  }
  // S4 و L2
  const lv = (id, st, by = 'زA') => updateDoc(D(za, 'attLeaves/' + id), { status: st, decidedBy: by, decidedAt: 'x' }); await t('S4: طلب مرفوض ما ينقلب', lv('ZL2', 'approved'), false); await t('S4: وما يوقّع باسم غيره', lv('ZL1', 'approved', 'admin'), false); await t('S4: يرفض اللي ينتظر', lv('ZL4', 'rejected'), true);
  const both = (id, end) => { const w = writeBatch(za); w.update(D(za, 'attLeaves/' + id), { status: 'approved', decidedBy: 'زA', decidedAt: 'x' }); w.update(D(za, 'subEmployees/ZS1'), { leaves: [{ start: '2026-01-01', end: '2026-01-05' }, { start: '2027-02-01', end, type: 'a', reqId: id }] }); return w.commit(); };
  await t('L2: القرار والبطاقة سوا، ومدة غير المعتمدة ترفض', both('ZL1', '2027-02-20'), false); await t('L2: القرار والبطاقة سوا', both('ZL1', '2027-02-03'), true); await t('L2: وما يتقرر مرتين', both('ZL1', '2027-02-03'), false);
  await t('L2: الطريقة القديمة (خطوتين) ماشية: الطلب', lv('ZL3', 'approved'), true); await t('L2: ثم البطاقة', su({ leaves: [{ start: '2026-01-01', end: '2026-01-05' }, { start: '2027-02-01', end: '2027-02-03', type: 'a', reqId: 'ZL1' }, { start: '2027-02-01', end: '2027-02-03', type: 'a', reqId: 'ZL3' }] }), true);
  // S5
  await t('S5: مشرف الفروع ما يقرا أوراق الشركة', getDocs(collection(za, 'companyDocs')), false); await t('S5: ولا كل طلبات الشراء', getDocs(collection(za, 'purchaseRequests')), false); await t('S5: ويقرا طلبه هو', getDocs(query(collection(zb, 'purchaseRequests'), where('byId', '==', 'ZB'))), true); await t('S5: المدير العام يقراها', Promise.all([getDocs(collection(sup, 'companyDocs')), getDocs(collection(sup, 'purchaseRequests'))]), true);
  // S6
  const inc = (d, id, date, x = {}) => setDoc(D(d, 'incomeShifts/' + id), { branchId: 'zb', shiftId: 'am', date, status: 'new', ai: null, review: null, total: 1, ...x });
  await t('S6: إقفال اليوم', inc(am, 'zb_am_' + TD, TD), true); await t('S6: إقفال أمس متأخر', inc(am, 'zb_am_' + YS, YS), true); await t('S6: وتعديله', inc(am, 'zb_am_' + YS, YS, { total: 2 }), true); await t('S6: قبل يومين', inc(am, 'zb_am_' + D2, D2), true); await t('S6: جرد مفاجئ', inc(am, 'zb_am_' + TD + '_smj3k2', TD, { isSurprise: true }), true);
  await t('S6: قبل 3 أيام', inc(am, 'zb_am_' + D3 + '_s1', D3), false); await t('S6: رجّعه المحاسب فيتعدّل', inc(am, 'zb_am_' + D3, D3), true); await t('S6: قديم ما رجع', inc(am, 'zb_am_x', D3), false); await t('S6: سنة 2028', inc(am, 'zb_am_2028-01-01', '2028-01-01'), false);
  await t('S6: شفت ثاني', inc(am, 'zb_pm_' + TD, TD, { shiftId: 'pm' }), false); await t('S6: رقم ما يطابق التاريخ', inc(am, 'zb_am_zzz', TD), false); await t('S6: رقمه صح وتاريخه غلط', inc(am, 'zb_am_' + TD + '_sq', YS), false); await t('S6: يوزر بدون شفت', inc(al, 'zb_all_' + TD, TD, { shiftId: '' }), true);
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'appConfig/monthLocks'), { months: [TD.slice(0, 7), YS.slice(0, 7)] })); await t('S6: شهر مقفول', inc(am, 'zb_am_' + TD + '_sz', TD), false); await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'appConfig/monthLocks'), { months: [] }));
  // S7 و S10
  const run = (day) => setDoc(D(am, 'opsRuns/z1_zb_' + day), { branchId: 'zb', date: day, status: 'done' }); await t('S7: مهمة اليوم', run(TD), true); await t('S7: مهمة أمس', run(YS), +ruh().slice(11, 13) < 4);
  await t('S10: صورة اليوم', addDoc(collection(am, 'opsPhotos'), { branchId: 'zb', date: TD, data: 'x' }), true); await t('S10: صورة بتاريخ قديم', addDoc(collection(am, 'opsPhotos'), { branchId: 'zb', date: '2025-01-01', data: 'x' }), false);
  // S8
  const C2 = [{ at: '1', by: 'ZA', text: 'x' }, { at: '2', by: 'admin', text: 'y' }]; await t('S8: ما يمسح التعليقات', updateDoc(D(zb, 'requests/ZC'), { comments: [] }), false); await t('S8: ولا يبدّلها', updateDoc(D(zb, 'requests/ZC'), { comments: [{ at: '9', by: 'ZB' }, { at: '9', by: 'ZB' }] }), false); await t('S8: ولا يبدّل السجل', updateDoc(D(zb, 'requests/ZC'), { log: [{ at: '9', by: 'ZB' }] }), false);
  await t('S8: يضيف تعليق', updateDoc(D(zb, 'requests/ZC'), { comments: [...C2, { at: '3', by: 'ZB', text: 'z' }], cmtUnread: ['ZA'], lastCommentAt: '3', updatedAt: '3', log: [{ at: '1', by: 'ZA' }, { at: '3', by: 'ZB' }] }), true); await t('S8: يعلّمها مقروءة', updateDoc(D(za, 'requests/ZC'), { cmtUnread: [] }), true);
  // S9
  const mm = +HM.slice(0, 2) * 60 + +HM.slice(3) - 480, lt = mm > 10 ? mm : 0, chk = (x = {}, y = {}) => setDoc(D(zs, 'attLogs/ZS1_' + TD), { subId: 'ZS1', date: TD, branchId: 'zb', start: '08:00', end: '16:00', in: { hm: HM, dist: 20, lateMin: lt, ...y }, ...x });
  await t('S9: بعيد', chk({}, { dist: 99999 }), false); await t('S9: بدون مسافة', chk({}, { dist: null }), false); await t('S9: بداية دوام من عنده', chk({ start: HM }, { lateMin: 0 }), false); await t('S9: فرع ثاني', chk({ branchId: '' }), false); if (lt) await t('S9: بدون تأخير وهو متأخر', chk({}, { lateMin: 0 }), false);
  await t('S9: حضور عادي', chk(), true); await t('S9: وانصراف', updateDoc(D(zs, 'attLogs/ZS1_' + TD), { out: { hm: HM, dist: 20 } }), true);
}
{ // ══ تشديد: السجل باسم كاتبه، سجل الفروع ما ينمسح، مهمة التصحيح بوقتها، وكلمة سر البديل ══
  const now = () => new Date().toISOString(), L = (by, byName, x = {}) => ({ at: now(), by, byName, act: 'x', ...x }), gm = L('admin', 'المدير العام', { act: 'وافق' });
  await env.withSecurityRulesDisabled(async c => { const S = (p, v) => _setDoc(doc(c.firestore(), p), v); for (const [k, x] of [['HA', { modules: ['complaints', 'purchasing_mgr'] }], ['HB', { modules: ['complaints'], supType: 'admin', userType: 'zz', deptHead: true }], ['HC', { modules: ['complaints'], supType: 'admin', userType: 'zz', managerId: 'HB' }], ['HD', { modules: [], supType: 'admin', userType: 'zz', managerId: 'HB' }], ['HX', { modules: [], supType: 'branch', deleted: true }]]) { await S('employees/' + k, { name: 'اسم ' + k, supType: 'branch', ...x }); await S('roles/U_' + k, { role: 'supervisor', empId: k }); }
    await S('employees/HB', { name: 'اسم HB', supType: 'admin', userType: 'zz', deptHead: true, modules: ['complaints', 'team_tasks'] });
    await S('tasks/LG', { empId: 'HA', title: 't', status: 'pending', log: [gm] }); await S('complaints/LG', { status: 'new', assigneeId: 'HA', byId: 'HB', desc: 'x', log: [] }); await S('purchaseRequests/LG', { byId: 'HC', status: 'new', items: ['x'], log: [] });
    await S('requests/LG', { status: 'pending', requesterId: 'HA', step: 0, chain: [{ who: 'B' }], executor: { who: 'B' }, estCost: 0, log: [gm], comments: [] }); await S('teamTasks/LG', { dept: 'zz', assigneeId: 'HC', status: 'new', createdBy: 'HB', createdByName: 'اسم HB', createdAt: now(), title: 't', log: [] });
    await S('branchEvals/LG', { supervisorId: 'HA', branchId: 'BR1', date: TD }); await S('subEmployees/LG', { name: 's', supervisorId: 'HA', branchName: 'ب', bsHist: [{ d: '2026-01-01', b: 'أ' }, { d: '2026-06-01', b: 'ب' }] });
    await S('roles/U_HCx', { role: 'supervisor', empId: 'HC' }); });
  const X = k => env.authenticatedContext('U_' + k).firestore(), ha = X('HA'), hb = X('HB'), hc = X('HC'), up = (d, p, v) => _updateDoc(D(d, p), v), N = k => 'اسم ' + k;
  for (const [n, d, p, b, k, me] of [['مهمته', ha, 'tasks/LG', { status: 'in_progress' }, [gm], 'HA'], ['شكوى مسندة له', ha, 'complaints/LG', { status: 'in_progress' }, [], 'HA'], ['مهمة فريق', hc, 'teamTasks/LG', { status: 'doing' }, [], 'HC'], ['مدير القسم في مهمة فريق', hb, 'teamTasks/LG', { title: 'z' }, [], 'HB'], ['طلب', ha, 'requests/LG', { cmtUnread: [] }, [gm], 'HA'], ['طلب شراء', ha, 'purchaseRequests/LG', { status: 'quoted' }, [], 'HA']]) {
    for (const [m, l] of [['سطر برقم المدير العام', [...k, gm]], ['سطر باسم المدير العام مكتوب', [...k, L(me, 'المدير العام')]], ['سطرين مرة وحدة', [...k, gm, L(me, N(me))]], ['سطر بدون اسم', [...k, { act: 'x' }]]]) await t('تشديد السجل: ' + n + '، ' + m, up(d, p, { ...b, log: l }), false);
    if (k.length) await t('تشديد السجل: ' + n + '، يبدّل القديم', up(d, p, { ...b, log: [L(me, N(me))] }), false);
    if (me !== 'HB') await t('تشديد السجل: ' + n + '، سطره هو', up(d, p, { ...b, log: [...k, L(me, N(me))] }), true);
  }
  await t('تشديد: مدير القسم يعدّل المهمة بسطره', (async () => { const l = (await getDoc(D(hb, 'teamTasks/LG'))).data().log; await up(hb, 'teamTasks/LG', { title: 'z2', log: [...l, L('HB', N('HB'))] }); })(), true);
  await t('تشديد: تعليق باسم غيره', up(ha, 'requests/LG', { comments: [L('admin', 'المدير العام', { text: 'x' })], cmtUnread: [] }), false); await t('تشديد: تعليقه هو', up(ha, 'requests/LG', { comments: [L('HA', N('HA'), { text: 'x' })], cmtUnread: [] }), true);
  await t('تشديد: طلب جديد وفيه موافقة مكتوبة', _addDoc(collection(ha, 'requests'), { requesterId: 'HA', status: 'pending', step: 0, chain: [{ who: 'B' }], executor: { who: 'B' }, estCost: 0, log: [L('HA', N('HA')), gm] }), false); await t('تشديد: طلب جديد بسطره', _addDoc(collection(ha, 'requests'), { requesterId: 'HA', status: 'pending', step: 0, chain: [{ who: 'B' }], executor: { who: 'B' }, estCost: 0, log: [L('HA', N('HA'))] }), true);
  await t('تشديد: التجديد التلقائي باسم النظام', _addDoc(collection(ha, 'requests'), { auto: true, requesterId: 'admin', status: 'pending', step: 0, chain: [{ who: 'HA' }], executor: { who: 'admin' }, licenseKey: 'k', estCost: 0, log: [L('system', 'النظام')] }), true); await t('تشديد: وما يكتبه باسم المدير', _addDoc(collection(ha, 'requests'), { auto: true, requesterId: 'admin', status: 'pending', step: 0, chain: [{ who: 'HA' }], executor: { who: 'admin' }, licenseKey: 'k', estCost: 0, log: [gm] }), false);
  const tt = (x = {}) => _addDoc(collection(hb, 'teamTasks'), { dept: 'zz', assigneeId: 'HC', status: 'new', createdBy: 'HB', createdByName: N('HB'), createdAt: now(), title: 't', log: [L('HB', N('HB'))], ...x });
  await t('تشديد: مهمة فريق عادية', tt(), true); await t('تشديد: مهمة فريق بتاريخ قديم', tt({ createdAt: '2026-01-01T00:00:00Z' }), false); await t('تشديد: مهمة فريق باسم المدير', tt({ createdByName: 'المدير العام' }), false); await t('تشديد: يغيّر منشئها بعدين', up(hb, 'teamTasks/LG', { createdByName: 'المدير العام' }), false);
  const cor = (i, x = {}) => _setDoc(D(ha, 'tasks/cor_LG_' + i), { empId: 'A', title: 'تصحيح', description: '', links: [], deadlineDays: 1, importance: 0, status: 'pending', createdAt: now(), date: TD, createdBy: 'HA', createdByName: N('HA'), needsProof: true, reviewerId: 'HA', branchId: 'BR1', branchName: 'x', source: { type: 'visit', evalId: 'LG', visitId: '', itemIdx: i, item: 'x' }, log: [], ...x });
  await t('تشديد: مهمة تصحيح عادية', cor(1), true); await t('تشديد: تصحيح بوقت قديم', cor(2, { createdAt: '2026-01-01T00:00:00Z' }), false); await t('تشديد: تصحيح بتاريخ غير تاريخ التقييم', cor(3, { date: '2026-01-01' }), false); await t('تشديد: تصحيح باسم المدير', cor(4, { createdByName: 'المدير العام' }), false); await t('تشديد: تصحيح لموظف محذوف', cor(5, { empId: 'HX' }), false); await t('تشديد: تصحيح لرقم ما هو موجود', cor(6, { empId: 'nope' }), false); await t('تشديد: تصحيح بحقل زيادة', cor(7, { approvedBy: 'admin' }), false);
  const H0 = [{ d: '2026-01-01', b: 'أ' }, { d: '2026-06-01', b: 'ب' }], bs = v => up(ha, 'subEmployees/LG', { bsHist: v, branchName: 'x' });
  await t('تشديد سجل الفروع: يمسحه', bs([]), false); await t('تشديد سجل الفروع: يبدّل سطر قديم', bs([{ d: '2026-01-01', b: 'ج' }, H0[1]]), false); await t('تشديد سجل الفروع: يشيل سطر', bs([H0[1]]), false); await t('تشديد سجل الفروع: يبدّل آخر سطر بتاريخ ثاني', bs([H0[0], { d: '2026-07-01', b: 'ج' }]), false);
  await t('تشديد سجل الفروع: يزيد سطر', bs([...H0, { d: TD, b: 'ج' }]), true); await t('تشديد سجل الفروع: يصحّح سطر نفس اليوم', bs([...H0, { d: TD, b: 'د' }]), true); await t('تشديد سجل الفروع: تعديل عادي بدونه', up(ha, 'subEmployees/LG', { phone: '1' }), true);
  // ── أشغال يومية وقفها التشديد مرة: بنفس اللي يكتبه التطبيق حرف بحرف (js/evals.js، js/requests.js، js/empbranch.js) ──
  { const w = (p, v) => env.withSecurityRulesDisabled(c => _setDoc(doc(c.firestore(), p), v)), sy = L('system', 'النظام'), a2 = env.authenticatedContext('U_a').firestore();
    await t('يومي: مهمة التصحيح ومعها updatedAt', cor(20, { updatedAt: now() }), true);
    const ren = (id, x = {}) => w('requests/' + id, { no: 5, typeId: 'maint', typeName: 'صيانة', title: 'تجديد', desc: '', auto: true, requesterId: 'admin', requesterName: 'المدير العام', status: 'in_progress', step: 1, chain: [{ who: 'HA', status: 'approved' }], executor: { who: 'admin', name: 'x' }, curWho: 'admin', certSubId: 'LG', certField: 'healthCertExpiry', expiry: '2026-12-30', licenseKey: '', estCost: 0, toDept: '', createdAt: now(), log: [sy, L('HA', N('HA'))], comments: [], ...x });
    const cl = (d, id, l, x = {}) => up(d, 'requests/' + id, { status: 'closed', closedAt: now(), updatedAt: now(), curWho: '', log: l, ...x });
    await w('subEmployees/LG', { name: 's', supervisorId: 'HA', branchName: 'ب', healthCertExpiry: '2026-12-30' });
    for (const [k, x] of [['شهادة', {}], ['شهادة تنتظر موافقة', { status: 'pending', step: 0 }], ['رخصة', { certSubId: '', certField: '', licenseKey: 'civil', branchId: 'BR1' }]]) {
      await w('subEmployees/LG', { name: 's', supervisorId: 'HA', branchName: 'ب', healthCertExpiry: '2026-12-30' }); await ren('REN', x); const l0 = (await getDoc(D(ha, 'requests/REN'))).data().log, done = [...l0, { ...sy, act: 'إغلاق تلقائي' }];
      if (k !== 'رخصة') await t('يومي: تجديد ' + k + ' والتاريخ ما تغيّر', cl(ha, 'REN', done), false);
      await w('subEmployees/LG', { name: 's', supervisorId: 'HA', branchName: 'ب', healthCertExpiry: '2028-05-05' });
      await t('يومي: تجديد ' + k + '، باسم المدير العام', cl(ha, 'REN', [...l0, gm]), false); await t('يومي: تجديد ' + k + '، ويمسح القديم', cl(ha, 'REN', [sy]), false); await t('يومي: تجديد ' + k + '، ومعه تعليق', cl(ha, 'REN', done, { comments: [gm] }), false);
      await t('يومي: تجديد ' + k + ' يقفل لحاله من شاشة مشرفه', cl(ha, 'REN', done), true); await ren('REN2', x); const l2 = (await getDoc(D(ha, 'requests/REN2'))).data().log; await t('يومي: تجديد ' + k + ' يقفل من شاشة مشرف ثاني', cl(a2, 'REN2', [...l2, { ...sy, act: 'إغلاق تلقائي' }]), true); }
    await ren('REN3', { auto: false, requesterId: 'HA' }); await t('يومي: طلب مو تلقائي ما يقفل باسم النظام', cl(a2, 'REN3', [sy, L('HA', N('HA')), sy]), false);
    await ren('REN4', { taskId: 'reqtask_REN4' }); const l4 = (await getDoc(D(ha, 'requests/REN4'))).data().log; await t('يومي: المشرف يأكّد تجديد الشهادة والطلب يقفل', cl(ha, 'REN4', [...l4, L('HA', N('HA'))], { doneAt: now(), newCertDate: '2028-05-05' }), true);
    const one = [{ d: TD, b: 'أ', s: 'am' }]; for (const [k, v, ex] of [['يصحّح السطر الوحيد في نفس اليوم', [{ d: TD, b: 'ب', s: 'pm' }], true], ['يبدّل السطر الوحيد بتاريخ ثاني', [{ d: '2026-01-01', b: 'ب' }], false], ['يمسح السطر الوحيد', [], false], ['يزيد سطر على الوحيد', [...one, { d: TD, b: 'ب' }], true]]) { await w('subEmployees/LG', { name: 's', supervisorId: 'HA', branchName: 'أ', bsHist: one }); await t('يومي: موظف انضاف اليوم، ' + k, bs(v), ex); } }
  // كلمة سر موظف القسم: العادي ماشي، والبديل عن المدير العام للمدير العام بس
  const mk = (id, e) => _setDoc(D(hb, 'roles/' + id), { role: 'supervisor', empId: e, inc: '' }), dg = x => env.withSecurityRulesDisabled(c => _setDoc(doc(c.firestore(), 'delegations/admin'), { fromId: 'admin', toId: x, startMs: Date.now() - 9e6, endMs: Date.now() + 9e6 }));
  const old = await env.withSecurityRulesDisabled(async c => { const g = await getDoc(doc(c.firestore(), 'delegations/admin')); if (g.exists()) await deleteDoc(doc(c.firestore(), 'delegations/admin')); });
  await t('تشديد: كلمة سر موظف عادي', mk('NHC1', 'HC'), true); await dg('HC'); await t('تشديد: كلمة سر بديل المدير العام', mk('NHC2', 'HC'), false); await t('تشديد: ولا يوقفها', deleteDoc(D(hb, 'roles/U_HCx')), false); await t('تشديد: وموظف ثاني ماشي', mk('NHD', 'HD'), true);
  await env.withSecurityRulesDisabled(c => _setDoc(doc(c.firestore(), 'delegations/admin'), { fromId: 'admin', toId: 'HC', startMs: 1, endMs: Date.now() - 1000 })); await t('تشديد: بعد ما انتهى التفويض', mk('NHC3', 'HC'), true); await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), 'delegations/admin')));
}
{ // ══ ملاحظات المختبِر على نسخة الأدوار (88-1 إلى 88-7) ══
  const put = (p, v) => env.withSecurityRulesDisabled(c => _setDoc(doc(c.firestore(), p), v)), now = () => new Date().toISOString(), X = k => env.authenticatedContext('U_' + k).firestore(), A = o => Object.entries(o).flatMap(([m, s]) => [...s].map(l => m + ':' + l));
  const emp = async (id, o) => { await put('employees/' + id, { name: id, supType: 'admin', userType: 'r9', modules: [], viewMods: [], ...o }); await put('roles/U_' + id, { role: 'supervisor', empId: id }); };
  const kid = (o = {}) => ({ name: 'جديد', role: 'x', phone: '', modules: ['complaints'], points: {}, pin: '', supType: 'admin', userType: 'r9', deptHead: false, opsMgr: false, bonusSet: true, managerId: 'R9H', createdAt: 'x', createdBy: 'R9H', ...o });
  const h = X('R9H'), mk = o => _addDoc(collection(h, 'employees'), kid(o)), pin = (id, e) => _setDoc(D(h, 'roles/' + id), { role: 'supervisor', empId: e, inc: '' }), ed = (e, v) => _updateDoc(D(h, 'employees/' + e), { name: 'ن', role: 'x', updatedBy: 'R9H', updatedAt: 'x', ...v });
  const head = m => emp('R9H', { deptHead: true, modules: Object.keys(m), modSet: true, acts: A(m) });
  await head({ complaints: 'oc', housing: 'oc', tasks: 'o' });
  await t('88-1: عنده جزء، يضيف موظف بالقسم كامل', mk(), false); await t('88-1: يضيفه بحروف أكثر', mk({ acts: ['complaints:o', 'complaints:c', 'complaints:R'] }), false); await t('88-1: يضيفه بحروفه هو', mk({ acts: ['complaints:o', 'complaints:c'] }), true); await t('88-1: قسم عنده كامل بدون حروف', mk({ modules: ['housing'] }), true); await t('88-1: مهامه هو بس', mk({ modules: ['tasks'] }), true); await t('88-1: يعطي صلاحية مهام مو عنده', mk({ modules: ['tasks'], acts: ['tasks:d'] }), false);
  await emp('R9E', { managerId: 'R9H' }); await t('88-1: يضيف القسم كامل لموظف قديم', ed('R9E', { modules: ['complaints'] }), false); await t('88-1: يضيف له قسم عنده كامل', ed('R9E', { modules: ['housing'] }), true);
  await emp('R9E', { managerId: 'R9H', modules: ['tasks'], acts: ['tasks:o'] }); await t('88-6: موظف له دور، يضيف القسم بحروفه', ed('R9E', { modules: ['tasks', 'complaints'], acts: ['tasks:o', 'complaints:o', 'complaints:c'] }), true); await t('88-1: ثم يرفع حروفه', ed('R9E', { modules: ['tasks', 'complaints'], acts: ['tasks:o', 'complaints:o', 'complaints:c', 'complaints:e'] }), false);
  await t('88-1: يمسح acts فترجع البطاقة كاملة', _updateDoc(D(h, 'employees/R9E'), { acts: deleteField(), updatedBy: 'R9H', updatedAt: 'x' }), false); await t('88-1: يشيل القسم', ed('R9E', { modules: ['tasks'], acts: ['tasks:o'] }), true); await t('88-1: يغيّر viewMods', ed('R9E', { modules: ['tasks'], viewMods: [] , roleIds: ['x'] }), false);
  // 88-2 كلمة سر موظف
  await emp('R9E', { managerId: 'R9H', modules: ['tasks'], acts: A({ tasks: 'oRcemad' }) }); await t('88-2: كلمة سر لموظف صلاحياته أعلى', pin('r9p1', 'R9E'), false); await t('88-2: ولا يوقفها', deleteDoc(D(h, 'roles/U_R9E')), false); await t('88-2: ولا يغيّر حسابه', _updateDoc(D(h, 'employees/R9E'), { authUid: '' }), false);
  await emp('R9E', { managerId: 'R9H', modules: ['complaints'] }); await t('88-2: موظف بطاقته قديمة كاملة، والمدير له جزء', pin('r9p2', 'R9E'), false); await emp('R9E', { managerId: 'R9H', modules: ['complaints'], viewMods: ['complaints'] }); await t('R-4: موظف له اطلاع على القسم كامل، والمدير له الخاص به', pin('r9p3', 'R9E'), false); await t('R-4: ولا يوقفها', deleteDoc(D(h, 'roles/U_R9E')), false);
  await emp('R9E', { managerId: 'R9H', modules: ['tasks', 'housing'], viewMods: ['housing'] }); await t('R-4: اطلاع على قسم ما فيه قراءة كل، ماشي', pin('r9p31', 'R9E'), true);
  await head({ complaints: 'oRc', housing: 'oc', tasks: 'o' }); await emp('R9E', { managerId: 'R9H', modules: ['complaints'], viewMods: ['complaints'] }); await t('R-4: مدير يقرا الكل، وموظفه اطلاع', pin('r9p32', 'R9E'), true); await emp('R9E', { managerId: 'R9H', modules: ['complaints'] }); await t('R-4: وموظفه تعديل، والمدير بدون تعديل', pin('r9p33', 'R9E'), false);
  await emp('R9H', { deptHead: true, modules: ['x_ab', 'tasks'], modSet: true, acts: ['x_ab:R', 'tasks:o'] }); await emp('R9E', { managerId: 'R9H', modules: ['x_ab'], viewMods: ['x_ab'] }); await t('R-4: قسم مضاف، اطلاع واطلاع', pin('r9p34', 'R9E'), true); await emp('R9E', { managerId: 'R9H', modules: ['x_ab'] }); await t('R-4: قسم مضاف كامل، والمدير يقرا بس', pin('r9p35', 'R9E'), false); await emp('R9E', { managerId: 'R9H', modules: ['tasks'] }); await t('R-4: ويضيفه كامل لبطاقة قديمة', ed('R9E', { modules: ['tasks', 'x_ab'] }), false);
  // R-5: مدير له دور بأقسام كثيرة كاملة، وموظفه بطاقته قديمة بنفس الأقسام: حد 1000 شرط ما يوقفه
  { const F = { tasks: 'oRcemad', employees: 'oRe', complaints: 'oRce', equipment: 'oRcem', team_tasks: 'oRcead', branch_ops: 'oRea', visits: 'oRced', daily: 'oRce', emp_rating: 'oRc', branch_rate: 'oRcd', lab: 'oRc', warehouse: 'oRc', housing: 'oRc' }, all = Object.keys(F);
    for (const n of [4, 8, 13]) { const m = all.slice(0, n), H = Object.fromEntries(m.map(k => [k, F[k]])); await head(H);
      await emp('R9E', { managerId: 'R9H', modules: m }); await t('R-5: ' + n + ' أقسام كاملة، كلمة سر موظفه', pin('r9q' + n, 'R9E'), true); await t('R-5: ' + n + ' أقسام، ويوقفها', deleteDoc(D(h, 'roles/r9q' + n)), true);
      await emp('R9E', { managerId: 'R9H' }); await t('R-5: ' + n + ' أقسام، يعطيها لموظفه', ed('R9E', { modules: m }), true);
      await head({ ...H, complaints: 'oRc' }); await emp('R9E', { managerId: 'R9H', modules: m }); await t('R-5: ' + n + ' أقسام وناقصه حرف، كلمة السر', pin('r9q' + n + 'x', 'R9E'), false);
      await emp('R9E', { managerId: 'R9H' }); await t('R-5: ' + n + ' أقسام وناقصه حرف، ما يعطي القسم كامل', ed('R9E', { modules: m }), false); } }
  await head({ complaints: 'oc', housing: 'oc', tasks: 'o' });
  await emp('R9E', { managerId: 'R9H', modules: ['tasks', 'housing'] }); await t('88-2: كلمة سر موظف عادي ماشية', pin('r9p4', 'R9E'), true); await emp('R9E', { managerId: 'R9H', modules: ['tasks', 'complaints'], acts: ['tasks:o', 'complaints:o', 'complaints:c'] }); await t('88-2: وموظف صلاحياته مثله', pin('r9p5', 'R9E'), true); await t('88-2: ويوقفها', deleteDoc(D(h, 'roles/r9p5')), true);
  await head({ complaints: 'oRce', tasks: 'oRcemadx' }); await emp('R9E', { managerId: 'R9H', modules: ['tasks', 'complaints'], acts: A({ tasks: 'oRcemad', complaints: 'oRce' }) }); await t('88-2: مدير عنده الكل، ماشي', pin('r9p6', 'R9E'), true); await t('88-1: مدير عنده القسم كامل يعطيه كامل', mk(), true);
  await emp('R9H', { deptHead: true, modules: ['complaints', 'tasks', 'employees'] }); await t('88-2: مدير بطاقته قديمة، وموظفه له صلاحية جديدة', (async () => { await emp('R9E', { managerId: 'R9H', modules: ['tasks'], acts: ['tasks:R'] }); await pin('r9p7', 'R9E'); })(), false); await t('88-2: مدير بطاقته قديمة، موظفه عادي', (async () => { await emp('R9E', { managerId: 'R9H', modules: ['complaints', 'tasks'], acts: ['tasks:o', 'complaints:R', 'complaints:e'] }); await pin('r9p8', 'R9E'); })(), true); await t('88-1: مدير بطاقته قديمة يضيف زي قبل', mk({ modules: ['complaints', 'tasks'] }), true); await t('88-1: ويعطي صلاحية جديدة', mk({ modules: ['tasks'], acts: ['tasks:d'] }), false);
  // 88-3 سجل المهمة
  const L = (by, byName, x = {}) => ({ at: now(), by, byName, st: 'x', note: '', ...x }), G = [L('admin', 'المدير العام'), L('R9S', 'R9S')], w = X('R9W'), T1 = { title: 't', description: '', links: [], deadlineDays: 7, importance: 5, status: 'pending', createdAt: now(), date: TD, createdBy: 'admin', empId: 'R9S', log: G };
  await emp('R9S', { supType: 'branch' }); await emp('R9S2', { supType: 'branch' }); await emp('R9X', { supType: 'branch', deleted: true });
  for (const [k, v, n] of [['e', { title: 'n' }, 'تعديل'], ['m', { empId: 'R9S2' }, 'نقل'], ['d', { status: 'cancelled', del: { at: 'x', by: 'R9W', byName: 'R9W', st: 'pending' } }, 'حذف'], ['a', { status: 'done', approvedBy: 'R9W' }, 'اعتماد']]) {
    await emp('R9W', { modules: ['tasks'], acts: A({ tasks: 'oR' + k }) }); await put('tasks/R9T', { ...T1, status: k === 'a' ? 'pending_approval' : 'pending' }); const me = L('R9W', 'R9W');
    await t('88-3 ' + n + ': يبدّل السجل القديم', _updateDoc(D(w, 'tasks/R9T'), { ...v, log: [G[0], L('admin', 'المدير العام', { note: 'وافق' }), me] }), false); await t('88-3 ' + n + ': سطر باسم المدير العام', _updateDoc(D(w, 'tasks/R9T'), { ...v, log: [...G, L('admin', 'المدير العام')] }), false); await t('88-3 ' + n + ': رقمه واسم المدير', _updateDoc(D(w, 'tasks/R9T'), { ...v, log: [...G, L('R9W', 'المدير العام')] }), false);
    await t('88-3 ' + n + ': بسطره هو', _updateDoc(D(w, 'tasks/R9T'), { ...v, log: [...G, me] }), true);
  }
  // 88-4 إنشاء المهمة
  await emp('R9W', { modules: ['tasks'], acts: A({ tasks: 'oRcm' }) }); let z = 0; const nt = (x = {}) => { const { log, ...b } = T1; return _setDoc(D(w, 'tasks/' + ('r9n' + (++z) + 'x'.repeat(20)).slice(0, 20)), { ...b, createdBy: 'R9W', createdByName: 'R9W', createdAt: now(), ...x }); };
  await t('88-4: مهمة عادية', nt(), true); await t('88-4: وتاريخ يوم الشغل أمس (بعد 12 الليل)', nt({ date: ruh(-1440).slice(0, 10) }), true); await t('88-4: بوقت قديم', nt({ createdAt: '2026-01-01T00:00:00Z' }), false); await t('88-4: بتاريخ قديم', nt({ date: '2026-01-01' }), false); await t('88-4: باسم المدير العام', nt({ createdByName: 'المدير العام' }), false); await t('88-4: لموظف محذوف', nt({ empId: 'R9X' }), false);
  await put('tasks/R9T', T1); await t('88-4: ينقلها لموظف محذوف', _updateDoc(D(w, 'tasks/R9T'), { empId: 'R9X', log: [...G, L('R9W', 'R9W')] }), false);
  // 88-5 نقل الموظف
  const H = [{ d: '2026-01-01', b: 'أ' }, { d: '2026-06-01', b: 'ب' }]; await emp('R9W', { modules: ['employees'], acts: A({ employees: 'oRm' }) }); const mv = async v => { await put('subEmployees/R9M', { name: 'm', supervisorId: 'R9S', branchId: 'b1', branchName: 'ب', bsHist: H }); await _updateDoc(D(w, 'subEmployees/R9M'), v); };
  await t('88-5: يمسح سجل الفروع', mv({ bsHist: [] }), false); await t('88-5: يكتبه من جديد مع النقل', mv({ supervisorId: 'R9S2', branchId: 'b2', branchName: 'ج', bsHist: [{ d: '2026-01-01', b: 'ج' }] }), false); await t('88-5: لمشرف محذوف', mv({ supervisorId: 'R9X' }), false); await t('88-5: نقل عادي', mv({ supervisorId: 'R9S2', supervisorName: 'x', branchId: 'b2', branchName: 'ج', bsHist: [...H, { d: TD, b: 'ج' }] }), true);
  // 88-7 مشرف مرتبط بدور ما فيه شاشة الفرع
  const br = async (o, p, v) => { await emp('R9S', { supType: 'branch', branches: [{ branchId: 'BR1' }], ...o }); await put('faultReports/R9F', { branchId: 'BR1', status: 'new' }); await put('waste/R9F', { branchId: 'BR1', status: 'pending' }); await put('sweetsOrders/R9F', { branchId: 'BR1', status: 'submitted' }); await _updateDoc(D(X('R9S'), p), v); };
  for (const [p, v] of [['faultReports/R9F', { status: 'closed' }], ['waste/R9F', { status: 'registered' }], ['sweetsOrders/R9F', { status: 'sent' }]]) { await t('88-7: دور بدون شاشة الفرع ' + p, br({ modSet: true, modules: ['tasks'], acts: ['tasks:o'] }, p, v), false); await t('88-7: بدون دور زي ما كان ' + p, br({}, p, v), true); await t('88-7: دور فيه الشاشة ' + p, br({ modSet: true, modules: ['branch_ops'], acts: A({ branch_ops: 'Rea' }) }, p, v), true); }
}
// ── تقرير المستودع عند قسم الحسابات: صاحب الأيقونة يقرا ويضيف باسمه، وغيره لا ──
{ const W = { UW1: ['EW1', ['warehouse'], 'admin', 'acc'], UW2: ['EW2', ['income'], 'admin', 'acc'], UW3: ['EW3', ['warehouse'], 'admin', 'mkt'], UW4: ['EW4', ['warehouse'], 'admin', 'acc', true] };
  await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S3 = (x, v) => _setDoc(doc(f, x), v); await S3('warehouseEvals/WE', { supervisorId: 'EW9', date: '2026-12-01', pct: 90 }); await S3('warehouseSettings/WS', { evalCount: 2 }); await setDoc(doc(f, 'appLists/main'), { accDept: 'acc' }, { merge: true });
    for (const u in W) { await S3('roles/' + u, { role: 'supervisor', empId: W[u][0], inc: '' }); await S3('employees/' + W[u][0], { name: u, modules: W[u][1], supType: W[u][2], userType: W[u][3], ...(W[u][4] ? { deleted: true } : {}) }); } });
  for (const [u, ok, n] of [['UW1', true, 'محاسب معه الأيقونة'], ['UW2', false, 'محاسب بدونها'], ['UW3', false, 'قسم ثاني معه الأيقونة'], [null, false, 'بدون دخول']]) {
    const d = u ? env.authenticatedContext(u).firestore() : env.unauthenticatedContext().firestore(), me = u ? W[u][0] : 'EW1', d9 = { supervisorId: me, date: '2026-12-29', pct: 80 };
    await t('المستودع: ' + n + ' يقرا التقييمات', getDocs(collection(d, 'warehouseEvals')), ok); await t('المستودع: ' + n + ' يقرا الإعداد', getDocs(collection(d, 'warehouseSettings')), ok);
    await t('المستودع: ' + n + ' يضيف باسمه', addDoc(collection(d, 'warehouseEvals'), d9), ok); await t('المستودع: ' + n + ' يضيف باسم غيره', addDoc(collection(d, 'warehouseEvals'), { ...d9, supervisorId: 'EW9' }), false);
    await t('المستودع: ' + n + ' يعدّل تقييم', updateDoc(doc(d, 'warehouseEvals/WE'), { pct: 100 }), false); await t('المستودع: ' + n + ' يمسح تقييم', deleteDoc(doc(d, 'warehouseEvals/WE')), false);
    await t('المستودع: ' + n + ' يغيّر الإعداد', updateDoc(doc(d, 'warehouseSettings/WS'), { evalCount: 1 }), false); await t('المستودع: ' + n + ' يقرا إعداد المعمل', getDoc(doc(d, 'labSettings/X')), false);
    await t('المستودع: ' + n + ' نسخة PDF', addDoc(collection(d, 'warehouseEvalPDFs'), { type: 'warehouse_eval' }), ok);
  }
  // مشرف الفروع ومدير التشغيل ما يقرون المستودع بأي طريق، وباقي قراءتهم ما تغيّرت
  for (const [d, n] of [[a, 'مشرف الفروع'], [o, 'مدير التشغيل'], [q, 'الجودة'], [m, 'التسويق']]) {
    for (const c of ['warehouseEvals', 'warehouseSettings', 'warehouseEvalPDFs']) await t('المستودع: ' + n + ' ما يقرا ' + c, getDocs(collection(d, c)), false);
    await t('المستودع: ' + n + ' ما يقرا تقرير بعينه', getDoc(doc(d, 'warehouseEvals/WE')), false);
  }
  for (const c of ['branchEvals', 'housingEvals', 'branchEvalPDFs', 'labSettings']) await t('المشرف يبقى يقرا ' + c, getDocs(collection(a, c)), true);
  // رقم القسم: يتغيّر أو يختفي = يقفل، وما يكتبه إلا الرئيس التنفيذي
  const w1 = env.authenticatedContext('UW1').firestore(), w3 = env.authenticatedContext('UW3').firestore(), acc = v => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'appLists/main'), { accDept: v }, { merge: true })), see = d => getDocs(collection(d, 'warehouseEvals'));
  await t('المستودع: قسم ثاني يكتب رقمه قسم الحسابات', setDoc(doc(w3, 'appLists/main'), { accDept: 'mkt' }, { merge: true }), false); await t('المستودع: وينقل نفسه للحسابات', updateDoc(doc(w3, 'employees/EW3'), { userType: 'acc' }), false);
  await acc('mkt'); await t('المستودع: تغيّر الرقم، القديم يقفل', see(w1), false); await t('المستودع: والجديد يفتح', see(w3), true);
  await acc(''); await t('المستودع: بدون رقم يقفل', see(w1), false); await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'employees/EW1'), { userType: '' })); await t('المستودع: بدون رقم ولا قسم يقفل', see(w1), false);
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'employees/EW1'), { userType: 'acc', viewMods: ['warehouse'] })); await acc('acc'); await t('المستودع: اطلاع فقط يقرا', see(w1), true); await t('المستودع: اطلاع فقط ما يرفع', addDoc(collection(w1, 'warehouseEvals'), { supervisorId: 'EW1', date: '2026-12-29', pct: 1 }), false);
  await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), 'appLists/main'))); await t('المستودع: بدون قائمة أقسام يقفل', see(w1), false); await t('المستودع: الرئيس التنفيذي يقرا', see(sup), true);
}
// ══ قسم التسويق: ملخص درجات الفروع وأهداف المبيعات ونتائجها، قراءة فقط ولمن معه الأيقونة ══
{
  await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), S = (p, v) => _setDoc(doc(f, p), v);
    await S('mktView/ev_2026-12', { m: '2026-12', rows: [] }); await S('salesTargets/MT', { year: 2026 }); await S('salesActual/MA', { year: 2026 });
    for (const [id, dep, mods, kind] of [['MK1', 'marketing', ['branch_rate', 'sales_target'], 'admin'], ['MK2', 'marketing', ['branch_rate'], 'admin'], ['MK3', 'marketing', ['sales_target'], 'admin'], ['MK4', 'marketing', ['team_tasks'], 'admin'], ['MK5', 'hr', ['branch_rate', 'sales_target'], 'admin'], ['MK6', 'marketing', ['branch_rate', 'sales_target'], 'admin']]) {
      await S('employees/' + id, { name: id, supType: kind, userType: dep, modules: mods, ...(id === 'MK6' ? { deptHead: true } : {}) }); await S('roles/U' + id, { role: 'supervisor', empId: id }); }
  });
  const mk = u => env.authenticatedContext(u).firestore();
  for (const [id, ev, sl] of [['MK1', true, true], ['MK2', true, false], ['MK3', false, true], ['MK4', false, false], ['MK5', false, false], ['MK6', true, true]]) { const d = mk('U' + id), n = 'التسويق ' + id + ': ';
    await t(n + 'الملخص', getDoc(doc(d, 'mktView/ev_2026-12')), ev); await t(n + 'شهر ما انكتب', getDoc(doc(d, 'mktView/ev_2026-01')), ev); await t(n + 'كل الأشهر', getDocs(collection(d, 'mktView')), ev);
    for (const c of ['salesTargets', 'salesActual']) await t(n + c, getDocs(collection(d, c)), sl);
    for (const c of ['branchEvals', 'empEvals', 'housingEvals', 'branchEvalPDFs', 'subEmployees', 'employees', 'dailyReports', 'bonusData', 'waRecords', 'incomeShifts', 'warehouseEvals']) await t(n + 'ما يقرا ' + c, getDocs(collection(d, c)), false);
    for (const p of ['mktView/ev_2026-12', 'salesTargets/MT', 'salesActual/MA']) { await t(n + 'ما يعدّل ' + p, updateDoc(doc(d, p), { x: 1 }), false); await t(n + 'ما يمسح ' + p, deleteDoc(doc(d, p)), false); }
    for (const c of ['mktView', 'salesTargets', 'salesActual', 'branchEvals']) await t(n + 'ما يضيف ' + c, addDoc(collection(d, c), { supervisorId: id, date: '2026-12-29' }), false);
    if (id !== 'MK6') await t(n + 'ما يضيف الأيقونة لنفسه', updateDoc(doc(d, 'employees/' + id), { modules: ['branch_rate', 'sales_target', 'x'] }), false); }
  await t('التسويق: قسم ثاني ما ينقل نفسه للتسويق', updateDoc(doc(mk('UMK5'), 'employees/MK5'), { userType: 'marketing' }), false);
  await t('الملخص: موظف الفرع ما يقراه', getDoc(doc(mk('U_st'), 'mktView/ev_2026-12')), false); await t('الملخص: شفت الفرع ما يقراه', getDoc(doc(mk('U_br'), 'mktView/ev_2026-12')), false);
  await t('الملخص: الرئيس التنفيذي يكتبه', setDoc(doc(sup, 'mktView/ev_2026-12'), { m: '2026-12', rows: [{ n: 'فرع', p: 90 }] }), true); await t('الملخص: المشرف ما يكتبه', setDoc(doc(a, 'mktView/ev_2026-12'), { rows: [] }), false);
}
// ── المجموعات المعروفة بالاسم، وحساب الربط على قدر حاجته، وحسابات الشفتات القديمة ──
{
  await env.withSecurityRulesDisabled(async c => { const f = c.firestore();
    for (const p of ['newCol/X', 'attPhotos/X', 'attDevices/X', 'branchPhotos/X', 'opsLists/L9', 'employees/A']) await setDoc(doc(f, p), { name: 'x', branchId: 'BR1' }, { merge: true });
    await setDoc(doc(f, 'roles/U_brOld'), { role: 'branch', branchId: 'BR1' }); // صلاحيته موجودة، وكلمته ما انكتبت بالطريقة الحالية
  });
  const old = db('U_brOld');
  for (const [n, x] of [['الرئيس التنفيذي', sup], ['حساب الربط', integ], ['مشرف الفروع', a], ['الجودة', q], ['الشفت', br]]) {
    await t('مجموعة جديدة: ' + n + ' ما يقراها', getDoc(D(x, 'newCol/X')), false);
    await t('مجموعة جديدة: ' + n + ' ما يقرا كلها', getDocs(collection(x, 'newCol')), false);
  }
  await t('مجموعة جديدة: الرئيس التنفيذي ما يكتب فيها', setDoc(D(sup, 'newCol/Y'), { x: 1 }), false);
  await t('مجموعة جديدة: الرئيس التنفيذي ما يمسح منها', deleteDoc(D(sup, 'newCol/X')), false);
  await t('المعروفة: الرئيس التنفيذي يقرا ويكتب مثل قبل', Promise.all([getDoc(D(sup, 'attPhotos/X')), getDocs(collection(sup, 'branchPhotos')), setDoc(D(sup, 'bonusData/X'), { x: 1 })]), true);
  await t('المعروفة: مشرف الفروع يقرا الموظفين مثل قبل', getDoc(D(a, 'employees/A')), true);
  for (const c of ['attPhotos', 'attDevices', 'branchPhotos']) await t('حساب الربط ما يقرا ' + c + ' (برا النسخة)', getDocs(collection(integ, c)), false);
  await t('حساب الربط يقرا الموظفين (النسخة)', getDocs(collection(integ, 'employees')), true);
  await t('الشفت بالكلمة الحالية يقرا قوائمه', getDoc(D(br, 'opsLists/L9')), true);
  await t('الشفت بكلمة قديمة ما يقرا قوائمه', getDoc(D(old, 'opsLists/L9')), false);
  const TD = ruh(0).slice(0, 10);
  await t('الشفت بكلمة قديمة ما يسجّل مهمة', setDoc(D(old, 'opsRuns/zo_BR1_' + TD), { branchId: 'BR1', date: TD, status: 'done' }), false);
  await t('الشفت بالكلمة الحالية يسجّل نفس المهمة', setDoc(D(br, 'opsRuns/zo_BR1_' + TD), { branchId: 'BR1', date: TD, status: 'done' }), true);
  await t('الشفت بكلمة قديمة يقرا صلاحيته بس (عشان الرسالة)', getDoc(D(old, 'roles/U_brOld')), true);
  await t('الشفت ما يكتب كلمته في الإعدادات بنفسه', updateDoc(D(old, 'appConfig/main'), { 'shiftPin10.U_brOld': true }), false);
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'appConfig/main'), { 'shiftPin10.U_brOld': true }));
  await t('بعد ما يكتب المدير كلمته الجديدة يشتغل', getDoc(D(old, 'opsLists/L9')), true);
}
console.log(R.join('\n')); console.log(`\n${pass} ناجح، ${fail} فاشل`);
await env.cleanup(); process.exit(fail ? 1 : 0);
