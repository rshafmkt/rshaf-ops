// ══ كل إشعار يوصل لصاحبه ══
// القاعدة: مدير كل قسم توصله إشعارات قسمه، والمدير العام يوصله اللي ينتظر قراره هو، أو اللي ما له صاحب غيره.
// لو ما فيه صاحب (القسم بدون مدير، أو الفرع بدون مشرف، أو صاحبه دخوله موقوف) يرجع الإشعار للمدير العام، فما يضيع شي.
// ولو صاحبه موجود وما رد خلال 24 ساعة (غايب أو ناسي): يظهر للمدير العام كذلك.
// نفس القواعد في السكربت (RshafOpsSync.gs ← opsOwners_ و managerOf_ و pushPeople_).
// المستلم لازم يقدر يدخل النظام: بطاقة شغّالة ولها كلمة سر (authUid يفضى مع «إيقاف دخول»)
function _ntLive(){return (emps||[]).filter(function(e){return e&&!e.deleted&&e.authUid;});}
// قائمة الموظفين لازم تكون محمّلة قبل ما نقرر، وإلا يطلع للمدير العام اللي مو له
// ومعها التفويضات السارية: اللي مفوّض اعتماداته غايب، فبلاغات فروعه وإجازات موظفيه تظهر للمدير العام من أول وقت (البديل ما يقراها)
var _ntAway={at:0,ids:{}};
async function ntReady(){
  if(curRole!=='super')return;
  if(!(emps||[]).length)try{emps=await fbGet('employees');}catch(e){}
  if(Date.now()-_ntAway.at>10*60000)try{_ntAway.at=Date.now();var L=await opsQuery('delegations',[['endMs','GREATER_THAN',Date.now()]]);_ntAway.ids={};L.forEach(function(d){if(d.fromId&&_dgActive(d))_ntAway.ids[d.fromId]=1;});}catch(e){}
}
function ntOps(){return _ntLive().some(_isOpsMgr);}
function ntHasMod(m){return _ntLive().some(function(e){return (e.modules||[]).indexOf(m)>=0;});}
// مدير القسم اللي يستلم عن هذا الموظف (مو هو نفسه)
function ntHead(dept,notId){return !!dept&&_ntLive().some(function(h){return h.deptHead===true&&h.id!==notId&&orgDept(h)===dept;});}
// فرع له مشرف يستلم بلاغاته
function ntBranchOwned(id){var b=_reqBranchInfo(id);return !!b&&ntHere(b.owner);}
function ntSup(id){return !!id&&_ntLive().some(function(e){return e.id===id;});}
function ntHere(id){return ntSup(id)&&!_ntAway.ids[id];}
// المطلوب منه (بطاقة، أو «dept:قسم» أي واحد فيه، أو «head:قسم» مديره) ما يقدر يدخل أحد منهم. نفس تعريف _reqIsMe في js/requests.js
function ntGone(who){
  if(!who||/^(admin|oversight|owner|requester)$/.test(who))return false;
  var d=/^(dept|head):(.*)$/.exec(who);
  return d?!_ntLive().some(function(e){return userTypeOf(e).id===d[2]&&(d[1]==='dept'||e.deptHead===true);}):!ntSup(who);
}
// ينتظر من أكثر من 24 ساعة؟ وبدون تاريخ ينحسب قديم
var NT_LATE=24*36e5,NT_LATE_TX=' منذ أكثر من 24 ساعة';
function ntOld(at){return !(Date.now()-Date.parse(at||'')<NT_LATE);}
// وقت وصوله للمدير العام: بعد 24 ساعة من وقته، عشان «قراءة الكل» السابقة ما تخفيه
function ntOldAt(at){return _ibIso(Date.parse(at||'')+NT_LATE);}
// مهمة فريق تخص المدير العام: هو اللي كلّف فيها، أو ما فيه مدير قسم فوق المسؤول
function ntTeamGm(t){return /^(super|admin)$/.test(t.createdBy||'')||!ntHead(t.dept,t.assigneeId);}
// أقسام قائمة التنبيهات بعد «ينتظر إجراءك»
var NT_SEC=[['ops','التشغيل والفروع','Operations and branches'],['work','المهام','Tasks'],['req','الطلبات والمشتريات','Requests and purchases'],['cm','الشكاوى','Complaints'],['hr','الإجازات والوثائق','Leave and documents'],['inc','الدخل','Income'],['mkt','التسويق والتقويم','Marketing and calendar'],['oth','أخرى','Other']];
var NT_SRC={tt:'work',tk:'work',req:'req',pur:'req',cm:'cm',brx:'ops',lv:'hr',doc:'hr',inc:'inc',cal:'mkt',adv:'mkt'};
function ntNfSec(n){var c=(n.ref||{}).col,k=n.kind;return k==='missed'||k==='photo'||c==='appStock'?'ops':k==='income'?'inc':c==='requests'?'req':c==='complaints'?'cm':c==='tasks'||c==='teamTasks'?'work':'oth';}
