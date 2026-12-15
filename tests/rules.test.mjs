import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, getDoc, addDoc, collection } from 'firebase/firestore';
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
await t('A ينفّذ مهمته', updateDoc(D(a, 'tasks/T1'), { status: 'done', completedNote: 'تم' }), true);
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
await t('المسؤول يرسلها للمراجعة', updateDoc(D(t1, 'teamTasks/K1'), { status: 'review', workLinks: ['https://x'], submittedAt: 'z' }), true);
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
console.log(R.join('\n')); console.log(`\n${pass} ناجح، ${fail} فاشل`);
await env.cleanup(); process.exit(fail ? 1 : 0);
