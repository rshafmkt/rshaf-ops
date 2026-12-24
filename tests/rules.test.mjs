import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, addDoc, collection, query, where, orderBy, limit, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore';
import fs from 'fs';
const env = await initializeTestEnvironment({ projectId: 'demo-rshaf', firestore: { rules: fs.readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080 } });
await env.clearFirestore();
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
  await S('appConfig/main', { x: 1 });
  await S('badgeSeen/BA', { userId: 'A', section: 'tasks' });
  await S('requests/R1', { status: 'new' });
  await S('roles/U_m', { role: 'supervisor', empId: 'M' });
  await S('roles/U_acc', { role: 'supervisor', empId: 'C' });
  await S('roles/U_acch', { role: 'supervisor', empId: 'CH' });
  await S('roles/U_mh', { role: 'supervisor', empId: 'MH' });
  await S('employees/M', { name: 'm', modules: [], supType: 'admin', userType: 'mkt' });
  await S('employees/C', { name: 'c', modules: ['income'], supType: 'admin', userType: 'acc' });
  await S('employees/CH', { name: 'ch', modules: [], supType: 'admin', userType: 'acc', deptHead: true });
  await S('employees/MH', { name: 'mh', modules: [], supType: 'admin', userType: 'mkt', deptHead: true });
  await S('requests/D1', { status: 'in_progress', requesterId: 'M', fromDept: 'mkt', toDept: 'acc' });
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
await t('نظام الطلبات ينشئ مهمة تجديد شهادة', setDoc(D(a, 'tasks/reqtask_R1'), { empId: 'B', createdBy: 'system', status: 'pending' }), true);
await t('مرفق مهمة تجديد شهادة', setDoc(D(a, 'taskFiles/reqtask_R1'), { name: 'f' }), true);
await t('آخر مشاهدة لنفسه', addDoc(collection(a, 'badgeSeen'), { userId: 'A', section: 'tasks' }), true);
await t('ما يكتب آخر مشاهدة لغيره', addDoc(collection(a, 'badgeSeen'), { userId: 'B', section: 'tasks' }), false);
await t('يحدّث آخر مشاهدته', updateDoc(D(a, 'badgeSeen/BA'), { ts: 'x' }), true);
// ── التراخيص والطلبات (لكل المشرفين) ──
await t('مشرف يضيف ترخيص', addDoc(collection(b, 'branchLicenses'), { branchId: 'x' }), true);
await t('مشرف يرفع طلب', addDoc(collection(b, 'requests'), { status: 'new' }), true);
await t('مشرف يحدّث طلب', updateDoc(D(b, 'requests/R1'), { status: 'in_progress' }), true);
await t('مشرف ما يحذف طلب', deleteDoc(D(b, 'requests/R1')), false);
await t('مشرف يرفع صورة طلب', addDoc(collection(b, 'requestPhotos'), { reqId: 'R1' }), true);
// ── طلبات الأقسام ──
await t('التسويق يرفع طلب لقسم المحاسبة باسمه', addDoc(collection(m, 'requests'), { requesterId: 'M', fromDept: 'mkt', toDept: 'acc', status: 'in_progress' }), true);
await t('ما يرفع طلب قسم باسم غيره', addDoc(collection(m, 'requests'), { requesterId: 'C', toDept: 'acc' }), false);
await t('موظف المحاسبة (القسم المستلم) ينفّذ', updateDoc(D(acc, 'requests/D1'), { status: 'done' }), true);
await t('رافع الطلب يعلّق', updateDoc(D(m, 'requests/D1'), { comments: ['x'] }), true);
await t('مدير قسم التسويق (القسم الرافع) يتابع', updateDoc(D(mh, 'requests/D1'), { comments: ['y'] }), true);
await t('مدير المحاسبة يتابع', updateDoc(D(acch, 'requests/D1'), { comments: ['z'] }), true);
await t('مشرف فروع من قسم ثاني ما يعدّل طلب قسم', updateDoc(D(a, 'requests/D1'), { status: 'closed' }), false);
await t('ما يقدر يحوّل الطلب لقسم ثاني', updateDoc(D(acc, 'requests/D1'), { toDept: 'branch' }), false);
await t('ما يقدر يحوّل طلب فرع لطلب قسم', updateDoc(D(b, 'requests/R1'), { toDept: 'acc' }), false);
await t('طلب الفرع العادي يتحدّث زي قبل', updateDoc(D(b, 'requests/R1'), { status: 'pending' }), true);
// ── الموظفين الفرعيين ──
await t('A يعدّل بيانات موظفه', updateDoc(D(a, 'subEmployees/S1'), { phone: '1' }), true);
await t('A ما يعدّل موظف B', updateDoc(D(a, 'subEmployees/S2'), { phone: '1' }), false);
await t('A ما ينقل موظفه لمشرف ثاني', updateDoc(D(a, 'subEmployees/S1'), { supervisorId: 'B' }), false);
await t('A ما يضيف موظف فرعي', setDoc(D(a, 'subEmployees/S9'), { supervisorId: 'A' }), false);
await t('A ما يحذف موظف فرعي', deleteDoc(D(a, 'subEmployees/S1')), false);
await t('تحديث الشهادة الصحية من الطلبات (موظف غيره)', updateDoc(D(a, 'subEmployees/S2'), { healthCertExpiry: '2027-12-01', healthCertNo: '9' }), true);
await t('مدير التشغيل يسجّل إجازة لأي موظف', updateDoc(D(o, 'subEmployees/S2'), { leaveStart: '2026-12-20', leaveEnd: '2026-12-25', leaves: [] }), true);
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
await t('مدير قسم المحاسبة (بدون القسم) ما يضيف', setDoc(D(acch, 'teamTasks/N6'), { dept: 'acc', assigneeId: 'C', status: 'new', createdBy: 'CH' }), false);
await t('المسؤول يعلّم المهمة مقروءة', updateDoc(D(t1, 'teamTasks/K1'), { seen: true }), true);
await t('المسؤول يبدأ المهمة', updateDoc(D(t1, 'teamTasks/K1'), { status: 'doing', log: [{ act: 'start' }] }), true);
await t('المسؤول ما يرسلها للمراجعة بدون اسمه', updateDoc(D(t1, 'teamTasks/K1'), { status: 'review', workLinks: ['https://x'], submittedAt: 'z' }), false);
await t('المسؤول يرسلها للمراجعة باسمه', updateDoc(D(t1, 'teamTasks/K1'), { status: 'review', workLinks: ['https://x'], submittedAt: 'z', submittedBy: 'T1' }), true);
await t('المسؤول ما يعتمد مهمته', updateDoc(D(t1, 'teamTasks/K2'), { status: 'done' }), false);
await t('المسؤول ما يغيّر الموعد', updateDoc(D(t1, 'teamTasks/K2'), { due: '2030-01-01T00:00' }), false);
await t('المسؤول ما ينقل المهمة لغيره', updateDoc(D(t1, 'teamTasks/K2'), { assigneeId: 'T2' }), false);
await t('موظف ثاني ما يعدّل مهمة غيره', updateDoc(D(t2, 'teamTasks/K2'), { seen: true }), false);
await t('مدير القسم يرجّعها للتعديل', updateDoc(D(th, 'teamTasks/K2'), { status: 'fix', log: [] }), true);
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
await t('موظف تسويق يقرا الطلبات والإعدادات والتقويم', Promise.all([getDoc(D(t1, 'requests/D1')), getDoc(D(t1, 'appConfig/main')), getDoc(D(t1, 'opsCalendar/C'))]), true);
await t('موظف تسويق يقرا آخر مشاهدة حقته (استعلام)', getDocs(query(collection(t1, 'badgeSeen'), where('userId', '==', 'T1'))), true);
await t('موظف تسويق ما يقرا مشاهدات غيره', getDoc(D(t1, 'badgeSeen/BA')), false);
await t('مشرف الفروع لسه يقرا ويكتب الرخص', Promise.all([getDoc(D(a, 'branchLicenses/BL1')), updateDoc(D(a, 'branchLicenses/BL1'), { exp: '2027-02-01' })]), true);
await t('مشرف الفروع لسه يعدّل طلب فرع', updateDoc(D(a, 'requests/R1'), { status: 'in_progress' }), true);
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
const at = db('U_AT1'), LOG = 'attLogs/emp_AT1_2026-12-22';
await t('att: حساب القسم يقرا سجله قبل ما ينوجد', getDoc(D(at, LOG)), true);
await t('att: يسجّل حضوره', setDoc(D(at, LOG), { subId: 'emp_AT1', date: '2026-12-22', in: { hm: '08:00' } }), true);
await t('att: ما يعدّل حضوره', updateDoc(D(at, LOG), { in: { hm: '07:00' } }), false);
await t('att: يسجّل انصرافه', updateDoc(D(at, LOG), { out: { hm: '16:00' } }), true);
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
await t('att: حساب قسم بدون تفعيل ما يسجّل', setDoc(D(m, 'attLogs/emp_M_2026-12-22'), { subId: 'emp_M', date: '2026-12-22', in: {} }), false);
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
console.log(R.join('\n')); console.log(`\n${pass} ناجح، ${fail} فاشل`);
await env.cleanup(); process.exit(fail ? 1 : 0);
