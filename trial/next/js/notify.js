// ══ كل إشعار يوصل لصاحبه ══
// القاعدة: مدير كل قسم توصله إشعارات قسمه، والمدير العام يوصله اللي ينتظر قراره هو، أو اللي ما له صاحب غيره.
// لو ما فيه صاحب (القسم بدون مدير، أو الفرع بدون مشرف) يرجع الإشعار للمدير العام، فما يضيع شي.
// نفس القواعد في السكربت (RshafOpsSync.gs ← opsOwners_ و managerOf_ و pushPeople_).
function _ntLive(){return (emps||[]).filter(function(e){return e&&!e.deleted;});}
// قائمة الموظفين لازم تكون محمّلة قبل ما نقرر، وإلا يطلع للمدير العام اللي مو له
async function ntReady(){if(curRole==='super'&&!(emps||[]).length)try{emps=await fbGet('employees');}catch(e){}}
function ntOps(){return _ntLive().some(_isOpsMgr);}
function ntHasMod(m){return _ntLive().some(function(e){return (e.modules||[]).indexOf(m)>=0;});}
// مدير القسم اللي يستلم عن هذا الموظف (مو هو نفسه)
function ntHead(dept,notId){return !!dept&&orgHeads().some(function(h){return h.id!==notId&&orgDept(h)===dept;});}
// فرع له مشرف يستلم بلاغاته
function ntBranchOwned(id){var b=_reqBranchInfo(id);return !!b&&!!b.owner&&_ntLive().some(function(e){return e.id===b.owner;});}
function ntSup(id){return !!id&&_ntLive().some(function(e){return e.id===id;});}
// مهمة فريق تخص المدير العام: هو اللي كلّف فيها، أو ما فيه مدير قسم فوق المسؤول
function ntTeamGm(t){return /^(super|admin)$/.test(t.createdBy||'')||!ntHead(t.dept,t.assigneeId);}
// أقسام قائمة التنبيهات بعد «ينتظر إجراءك»
var NT_SEC=[['ops','التشغيل والفروع','Operations and branches'],['work','المهام','Tasks'],['req','الطلبات والمشتريات','Requests and purchases'],['cm','الشكاوى','Complaints'],['hr','الإجازات والوثائق','Leave and documents'],['inc','الدخل','Income'],['mkt','التسويق والتقويم','Marketing and calendar'],['oth','أخرى','Other']];
var NT_SRC={tt:'work',tk:'work',req:'req',pur:'req',cm:'cm',brx:'ops',lv:'hr',doc:'hr',inc:'inc',cal:'mkt',adv:'mkt'};
function ntNfSec(n){var c=(n.ref||{}).col,k=n.kind;return k==='missed'||k==='photo'||c==='appStock'?'ops':k==='income'?'inc':c==='requests'?'req':c==='complaints'?'cm':c==='tasks'||c==='teamTasks'?'work':'oth';}
