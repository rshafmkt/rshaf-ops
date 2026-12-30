// ══════════════════════════════════════════════════════════════
// الإضافات الجديدة (19 ديسمبر): مسار المهمة والتصعيد والإجراء التصحيحي والتنبيهات
//  4) حالات المهمة: جديدة ← قيد التنفيذ ⇄ متوقفة (بسبب) ← بانتظار الاعتماد ← مكتملة، أو مرجّعة (بسبب) أو ملغاة.
//     كل تغيير حالة ينحفظ في سجل المهمة (log) بالوقت ومين سواه.
//  3) التصعيد: المتأخرة بعد مدة السماح (الإعدادات ← المبالغ والنِّسب) تطلع «تصعّدت تلقائياً»،
//     والسكربت (escalateOverdue في RshafOpsSync.gs) يرسل تنبيه لمدير المسؤول في notifications.
//  2) الإجراء التصحيحي: كل بند ما نجح في تقييم الفرع يفتح مهمة لمشرف الفرع، ما تنرسل إلا بصورة إثبات،
//     واللي قيّم يراجعها ويعتمدها أو يرجّعها (لو هو نفسه مشرف الفرع، الاعتماد للمدير العام).
// ══════════════════════════════════════════════════════════════
var TASK_ST={
  pending:         {n:'جديدة',            c:'#D97706',bg:'#FEF3C7'},
  in_progress:     {n:'قيد التنفيذ',       c:'#2563EB',bg:'#EFF6FF'},
  on_hold:         {n:'متوقفة',           c:'#7C3AED',bg:'#F5F3FF'},
  pending_approval:{n:'بانتظار الاعتماد',  c:'#0D9488',bg:'#F0FDFA'},
  returned:        {n:'مرجّعة للتعديل',    c:'#DC2626',bg:'#FEF2F2'},
  done:            {n:'مكتملة',           c:'#16A34A',bg:'#DCFCE7'},
  cancelled:       {n:'ملغاة',            c:'#8E8E93',bg:'#F2F2F7'},
  late:            {n:'متأخرة',           c:'#DC2626',bg:'#FEE2E2'},
  not_done:        {n:'لم تُنفّذ',          c:'#6B7280',bg:'#F3F4F6'}
};
var TASK_STEPS=[['pending','جديدة'],['in_progress','قيد التنفيذ'],['on_hold','متوقفة'],['pending_approval','بانتظار الاعتماد'],['done','مكتملة']];
function _taskClosed(t){return ['done','not_done','cancelled'].indexOf(t.status)!==-1;}
// متأخرة: فات موعدها وهي مفتوحة (اللي بانتظار الاعتماد مو على المسؤول)
function _taskOverdue(t){return !_taskClosed(t)&&t.status!=='pending_approval'&&_taskDue(t).left<0;}
function _tfGraceH(){try{return amt('escGraceH');}catch(e){return 24;}}
function tfEscalated(t){return !!t.escalatedAt||(_taskOverdue(t)&&-_taskDue(t).left>_tfGraceH()*36e5);}
function _tfMe(){return curRole==='super'?'admin':(curUser&&curUser.id)||'';}
function _tfMeName(){return curRole==='super'?'الرئيس التنفيذي':(curUser&&curUser.name)||'';}
function _tfWho(id){if(!id)return '';if(id==='admin')return 'الرئيس التنفيذي';var e=(emps||[]).find(function(x){return x.id===id;});return e?e.name:tkName(id);}
function _tfTime(iso){var d=new Date(iso);if(isNaN(d))return '';
  return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{weekday:'short',day:'numeric',month:'numeric',timeZone:'Asia/Riyadh'})+' '+d.toLocaleTimeString('ar-SA-u-nu-latn',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Riyadh'});}
function tfLogAdd(t,st,note){
  return (Array.isArray(t&&t.log)?t.log.slice():[]).concat([{st:st,at:new Date().toISOString(),by:_tfMe(),byName:_tfMeName(),note:note||''}]);
}
function _tfReviewerName(t){return t.reviewerId&&t.reviewerId!=='admin'?_tfWho(t.reviewerId)||'المراجع':'الرئيس التنفيذي';}
function _tfCanReview(t){
  if(t.status!=='pending_approval')return false;
  if(curRole==='super')return true;
  if(!curUser||t.empId===curUser.id)return false;
  // الإضافة 12: بديل المراجع (أو بديل المدير العام للمهام اللي يعتمدها هو) خلال فترة التفويض
  if(acGrant('tasks','a')&&tkCan(t,'a'))return true;
  return t.reviewerId===curUser.id||(typeof dgIsFor==='function'&&dgIsFor(t.reviewerId||'admin'));
}
function _tfMyReview(t){return !!curUser&&t.status==='pending_approval'&&_tfCanReview(t);}
function _tfOnBehalf(t){if(curRole==='super'||!curUser)return '';var r=t.reviewerId||'admin';return r!==curUser.id&&typeof dgIsFor==='function'&&dgIsFor(r)?r:'';}
function tfBadgesHtml(t){
  var h='';
  if(t.status!=='late'&&_taskOverdue(t))h+='<div class="fs-10 fw-700 c-bad mt-4">متأخرة</div>';
  if(tfEscalated(t))h+='<div class="fs-10 fw-700 c-fff r-5 p-2-7 mt-4 ws-nowrap" style="background:#DC2626;">تصعّدت تلقائياً</div>';
  if(t.source&&t.source.type==='visit')h+='<div class="fs-10 fw-700 c-brand mt-4">إجراء تصحيحي</div>';
  return h;
}
function tfReasonHtml(t){
  var box=function(title,txt,bg,c){return '<div class="mt-7 r-8 p-7-10 fs-11" style="background:'+bg+';color:'+c+';"><b>'+title+'</b> '+esc(txt)+'</div>';};
  if(t.status==='on_hold'&&t.holdReason)return box('سبب التوقف:',t.holdReason,'#F5F3FF','#5B21B6');
  if(t.status==='returned'&&t.returnReason)return box('سبب الإرجاع:',t.returnReason,'#FEF2F2','#B91C1C');
  if(t.status==='cancelled'&&t.cancelReason)return box('سبب الإلغاء:',t.cancelReason,'#F2F2F7','#636366');
  return '';
}
function _tfBtn(label,fn,cls){return '<button onclick="'+fn+'" class="flex-1 p-8 bd-none r-8 fs-12 fw-700 cur-pointer '+(cls||'bg-navy c-fff')+'">'+label+'</button>';}
function tfActionsHtml(t,isAdmin){
  var id=String(t.id).replace(/[^A-Za-z0-9_-]/g,'');
  var mine=!isAdmin&&!!curUser&&t.empId===curUser.id,st=t.status,b=[];
  if(mine&&!_taskClosed(t)){
    if(t.reqId&&t.certSubId){ // مهمة شهادة صحية من الطلبات: نفس التأكيد القديم
      if(st==='pending'||st==='late')b.push(_tfBtn('✓ تأكيد التنفيذ','supConfirmTask(\''+id+'\')'));
    } else {
      if(['pending','late','returned'].indexOf(st)!==-1)b.push(_tfBtn('بدء التنفيذ','tfSet(\''+id+'\',\'in_progress\')','bg-surface-2 c-text'));
      if(['pending','late','returned','in_progress'].indexOf(st)!==-1)
        b.push(t.needsProof?_tfBtn(ic('camera')+'تصوير بعد التصحيح وإرسال','tfProofForm(\''+id+'\')'):_tfBtn('إرسال للاعتماد','supConfirmTask(\''+id+'\')'));
      if(st==='in_progress')b.push(_tfBtn('إيقاف مؤقت','tfReasonForm(\''+id+'\',\'on_hold\')','bg-surface-2 c-text'));
      if(st==='on_hold')b.push(_tfBtn('استئناف التنفيذ','tfSet(\''+id+'\',\'in_progress\')'));
      if(st==='pending_approval')b.push('<div class="w-100p fs-12 fw-700 c-0d9488 bg-f0fdfa r-8 p-8 ta-center">بانتظار اعتماد '+esc(_tfReviewerName(t))+'</div>');
    }
  }
  if(_tfCanReview(t)){
    b.push(_tfBtn('✓ اعتماد وإغلاق','tfApprove(\''+id+'\')','bg-ok-soft c-ok'));
    b.push(_tfBtn('إرجاع للتعديل','tfReasonForm(\''+id+'\',\'returned\')','bg-bad-soft c-bad'));
  }
  if(isAdmin&&!_taskClosed(t))b.push(_tfBtn('إلغاء المهمة','tfReasonForm(\''+id+'\',\'cancelled\')','bg-surface-2 c-text-2'));
  var links=[];
  if(t.proofFid)links.push('<button onclick="openTaskFileDoc(\''+esc(t.proofFid)+'\',\'إثبات.jpg\')" class="p-5-10 bg-brand-tint c-2563eb bd-none r-7 fs-11 fw-700 cur-pointer">'+ic('camera')+'صورة الإثبات</button>');
  links.push('<button onclick="tfDetails(\''+id+'\')" class="p-5-10 bg-surface-2 c-text bd-none r-7 fs-11 fw-700 cur-pointer">'+ic('clock')+'الحالة والسجل</button>');
  return (b.length?'<div class="d-flex wrap-wrap gap-6 mt-9 bdt-1-solid-border pt-9">'+b.join('')+'</div>':'')+
    '<div class="d-flex wrap-wrap gap-6 mt-7">'+links.join('')+'</div>';
}
function _tfFind(id){return (_tasks||[]).find(function(x){return x.id===id;});}
// تغيير الحالة مع السجل
async function tfSet(id,to,note,extra){
  var t=_tfFind(id);if(!t)return;
  var now=new Date().toISOString();
  var upd=Object.assign({status:to,updatedAt:now,log:tfLogAdd(t,to,note)},extra||{});
  if(to==='in_progress'&&!t.startedAt)upd.startedAt=now;
  if(to==='on_hold')upd.holdReason=note||'';
  if(to==='returned')upd.returnReason=note||'';
  if(to==='cancelled')upd.cancelReason=note||'';
  if(to==='done'){upd.completedAt=now;upd.approvedBy=_tfMe();}
  var ob=(to==='done'||to==='returned')?_tfOnBehalf(t):'';
  if(ob){var obn=ob==='admin'?'الرئيس التنفيذي':(dgFromName(ob)||_tfWho(ob));upd.onBehalfOf=ob;upd.log[upd.log.length-1].note=((note||'')+' (نيابة عن '+obn+')').trim();}
  try{await fbUp('tasks',id,upd);}catch(e){alert('لم تُحفظ — '+(e.message||''));return false;}
  Object.assign(t,upd);if(to==='done')_avTaskDone(t);
  if(to==='pending_approval'&&typeof eqPrevDone==='function')eqPrevDone(t);
  tfRerender();
  return true;
}
function tfApprove(id){if(confirm('اعتماد المهمة وإغلاقها؟'))tfSet(id,'done','');}
function tfReasonForm(id,to){
  var t=_tfFind(id);if(!t)return;
  var T={on_hold:['إيقاف مؤقت','سبب التوقف'],returned:['إرجاع للتعديل','سبب الإرجاع'],cancelled:['إلغاء المهمة','سبب الإلغاء']}[to];
  showM('<div class="shtitle">'+T[0]+'</div><div class="fs-12 c-text-2 ta-center mb-10">'+esc(t.title||'')+'</div>'+
    '<label class="flbl">'+T[1]+' <span class="c-bad">*</span></label><textarea class="finp" id="tf-reason" rows="3"></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">رجوع</button><button class="fok" id="tf-ok" onclick="tfReasonSave(\''+id+'\',\''+to+'\')">تأكيد</button></div>');
}
async function tfReasonSave(id,to){
  var note=(document.getElementById('tf-reason').value||'').trim();
  if(!note){alert('السبب مطلوب');return;}
  var b=document.getElementById('tf-ok');b.disabled=true;
  if(await tfSet(id,to,note))closeM();else b.disabled=false;
}
// الإجراء التصحيحي: صورة إثبات بعد التصحيح (إجبارية) + ملاحظة ← بانتظار الاعتماد
var _tfProof=null;
function tfProofForm(id){
  var t=_tfFind(id);if(!t)return;_tfProof=null;
  showM('<div class="shtitle">إثبات التصحيح</div><div class="fs-12 c-text-2 ta-center mb-10">'+esc(t.title||'')+'</div>'+
    '<label class="ui-drop">'+UI.icon('camera',18)+'<span>تصوير بعد التصحيح</span><input type="file" accept="image/*" capture="environment" hidden onchange="tfProofPick(this)"/></label>'+
    '<div id="tf-proof-th" class="mb-8"></div>'+
    '<div class="fs-11 c-text-3 mb-8">لا تُغلق المهمة بدون الصورة. يراجعها مقيّم الفرع ثم يعتمدها أو يعيدها.</div>'+
    '<label class="flbl">ملاحظة (اختياري)</label><textarea class="finp" id="tf-pn" rows="2"></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">رجوع</button><button class="fok" id="tf-ok" onclick="tfProofSave(\''+id+'\')">إرسال للاعتماد</button></div>');
}
async function tfProofPick(input){
  var f=input.files&&input.files[0];if(!f)return;
  try{_tfProof=await _reqCompress(f);}catch(e){alert(e.message||'تعذّرت قراءة الصورة');return;}
  var th=document.getElementById('tf-proof-th');if(th)th.innerHTML='<img src="'+_tfProof+'" alt="" class="w-78 h-78 fit-cover r-9 bd-1-solid-border"/>';
}
async function tfProofSave(id){
  var t=_tfFind(id);if(!t)return;
  if(!_tfProof){alert('يجب التصوير بعد التصحيح أولاً');return;}
  var b=document.getElementById('tf-ok');b.disabled=true;b.textContent='جارٍ الرفع...';
  var fid='proof_'+id+'_'+Date.now(),note=(document.getElementById('tf-pn').value||'').trim();
  try{await fbUp('taskFiles',fid,{taskId:id,kind:'proof',name:'إثبات.jpg',type:'image/jpeg',data:_tfProof,at:new Date().toISOString(),by:_tfMe()});}
  catch(e){alert('تعذّر رفع الصورة — '+(e.message||''));b.disabled=false;b.textContent='إرسال للاعتماد';return;}
  var ok=await tfSet(id,'pending_approval',note||'تم التصحيح',{proofFid:fid,submittedAt:new Date().toISOString(),completedNote:note||'تم التصحيح'});
  if(ok){_tfProof=null;closeM();if(window.fbToast){fbToast('✓ أُرسلت للاعتماد','ok');setTimeout(function(){fbToast('');},2500);}}else{b.disabled=false;b.textContent='إرسال للاعتماد';}
}
// شاشة 3: شريط الحالة + السبب + التصعيد + سجل المهمة
function tfDetails(id){
  var t=_tfFind(id);if(!t)return;
  var st=t.status==='late'?'pending':t.status==='returned'?'in_progress':t.status,idx=-1;
  TASK_STEPS.forEach(function(s,i){if(s[0]===st)idx=i;});
  var h='<div class="shtitle">تفاصيل المهمة</div><div class="fs-14 fw-700 mb-4">'+esc(t.title||'')+'</div>'+
    '<div class="fs-11 c-text-3 mb-10">المسؤول: '+esc(_tfWho(t.empId)||'—')+' · الموعد: '+_taskDueTxt(_taskDue(t).due)+'</div>';
  if(['cancelled','not_done'].indexOf(t.status)===-1){
    h+='<div class="d-flex gap-4 mb-6">'+TASK_STEPS.map(function(s,i){return '<div class="flex-1 r-5" style="height:6px;background:'+(i<=idx?(TASK_ST[s[0]]||{}).c:'#E5E5EA')+';"></div>';}).join('')+'</div>'+
      '<div class="d-flex gap-4 mb-10">'+TASK_STEPS.map(function(s,i){return '<div class="flex-1 ta-center fs-10'+(i===idx?' fw-800 c-text':' c-text-3')+'">'+s[1]+'</div>';}).join('')+'</div>';
  }
  h+='<div class="mb-8"><span style="font-size:11px;font-weight:700;padding:4px 9px;border-radius:6px;background:'+((TASK_ST[t.status]||{}).bg||'#F2F2F7')+';color:'+((TASK_ST[t.status]||{}).c||'#636366')+';">'+((TASK_ST[t.status]||{}).n||t.status)+'</span></div>';
  h+=tfReasonHtml(t);
  if(tfEscalated(t))h+='<div class="mt-7 r-8 p-7-10 fs-11 bg-bad-soft c-bad"><b>تم تصعيدها تلقائياً</b> — تجاوزت موعدها بأكثر من '+arC(_tfGraceH(),'ساعة',1)+(t.escalatedTo?'، ووصل تنبيه لـ'+esc(_tfWho(t.escalatedTo)||'المدير'):'، ويصل التنبيه إلى مدير المسؤول')+'.</div>';
  if(t.source&&t.source.type==='visit')h+='<div class="mt-7 fs-11 c-text-2">من تقييم '+esc(t.branchName||'')+' — البند: '+esc(t.source.item||'')+'</div>';
  var log=(Array.isArray(t.log)?t.log:[]).slice().reverse();
  h+='<div class="sechd">سجل المهمة</div>';
  if(t.createdAt)log.push({st:'pending',at:t.createdAt,byName:t.createdByName||(t.createdBy==='admin'?'الرئيس التنفيذي':t.createdBy==='recurring'?'شهرية ثابتة':''),note:'',first:1});
  h+='<div class="tt-log">'+log.map(function(l){
    return '<div><b>'+(l.first?'تم فتح':((TASK_ST[l.st]||{}).n||esc(l.st)))+'</b>'+(l.byName?' — '+esc(l.byName):'')+'<small>'+_tfTime(l.at)+'</small>'+(l.note?'<div class="tt-note">'+esc(l.note)+'</div>':'')+'</div>';}).join('')+'</div>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
// إعادة رسم أي شاشة مفتوحة فيها مهام
function tfRerender(){
  var b1=document.getElementById('tasks-body');
  var pg=document.getElementById('pg-tasks');
  if(curRole==='super'&&b1&&pg&&pg.classList.contains('on'))renderTasksAdmin(b1);
  var b2=document.getElementById('sup-mod-body');
  if(b2&&window._supModId==='tasks')renderSupTasksPage(b2);
  if(window._tfListOpen)tfOpenMine(true);
  tkHomeAlert();if(window.ibRefresh)ibRefresh('tk');
}
// بانتظار مراجعتي (مراجع الإجراء التصحيحي)
function tfReviewSectionHtml(){
  if(!curUser)return '';
  var rv=(_tasks||[]).filter(_tfMyReview);
  if(!rv.length)return '';
  return '<div class="sechd c-0d9488">بانتظار مراجعتك ('+rv.length+')</div>'+rv.map(function(t){return _renderTaskCard(t,false);}).join('');
}

// ── شريط في رئيسية المشرف: مهام تصحيح مسندة لي + بانتظار مراجعتي (بدون ما يحتاج قسم «المهام») ──
async function tkHomeAlert(){
  if(curRole!=='supervisor'||!curUser||_isAdmUser())return; // القسم الإداري ما له مهام فروع، والقواعد تمنعها عنه
  var host=document.getElementById('sup-body');if(!host||!host.parentNode)return;
  try{if(!_tasksLoaded){_tasks=await tkFetch();_tasksLoaded=true;}}catch(e){return;}
  var me=curUser.id;
  var cor=(_tasks||[]).filter(function(t){return t.empId===me&&t.needsProof&&!_taskClosed(t)&&t.status!=='pending_approval';});
  if(typeof dgLoad==='function')await dgLoad();
  var rv=(_tasks||[]).filter(_tfMyReview);
  var old=document.getElementById('tk-alert');
  if(!cor.length&&!rv.length){if(old)old.remove();return;}
  var el=old||document.createElement('div');el.id='tk-alert';el.className='cal-alert';el.setAttribute('role','button');el.onclick=function(){tfOpenMine();};
  el.innerHTML='<b>'+(window.rsIcon?rsIcon('tasks',18):'')+'الإجراءات التصحيحية</b>'+
    (cor.length?'<div>مسندة لك: '+cor.length+(cor.some(_taskOverdue)?' (فيها متأخرة)':'')+'</div>':'')+
    (rv.length?'<div>بانتظار مراجعتك: '+rv.length+'</div>':'');
  if(!old)host.parentNode.insertBefore(el,host);
}
function tfOpenMine(keep){
  var me=curUser&&curUser.id;if(!me)return;
  var cor=(_tasks||[]).filter(function(t){return t.empId===me&&t.needsProof&&!_taskClosed(t);});
  var rv=(_tasks||[]).filter(_tfMyReview);
  window._tfListOpen=true;
  var h='<div class="shtitle">الإجراءات التصحيحية</div>';
  if(rv.length)h+='<div class="sechd c-0d9488">بانتظار مراجعتك ('+rv.length+')</div>'+rv.map(function(t){return _renderTaskCard(t,false);}).join('');
  if(cor.length)h+='<div class="sechd">مسندة لك ('+cor.length+')</div>'+cor.map(function(t){return _renderTaskCard(t,false);}).join('');
  if(!rv.length&&!cor.length)h+=UI.empty('tasks','لا يوجد شيء مفتوح');
  h+='<div class="fbrow"><button class="fcancel" onclick="window._tfListOpen=false;closeM()">إغلاق</button></div>';
  var ov=document.getElementById('ov');
  if(keep&&!(ov&&ov.style.display==='flex')){window._tfListOpen=false;return;}
  showM(h);
}

// ── الإضافة 2: فتح مهام التصحيح بعد حفظ تقييم الفرع ──
// كل بند قيمته 0 (✗) يفتح مهمة لمشرف الفرع، برقم ثابت cor_<التقييم>_<البند> (ما تتكرر لو انحفظ مرتين).
async function corCreateFromEval(ev){
  if(!ev||!ev.id||!ev.branchId||!Array.isArray(ev.scores))return 0;
  var fails=[];ev.scores.forEach(function(v,i){if(v===0)fails.push(i);});
  if(!fails.length)return 0;
  var br=typeof _reqBranchInfo==='function'?_reqBranchInfo(ev.branchId):null;
  var owner=(br&&br.owner)||ev.supervisorId;
  var me=curUser&&curUser.id;
  var days=1;try{days=amt('corrDays');}catch(e){}
  var labels=ev.itemLabels||[],made=0,now=new Date().toISOString();
  for(var k=0;k<fails.length;k++){
    var i=fails[k],item=labels[i]||('بند '+(i+1));
    var id='cor_'+ev.id+'_'+i;
    var data={empId:owner,title:'تصحيح: '+item,description:'من تقييم فرع '+(ev.branchName||'')+' ('+ev.date+')'+(ev.notes?'\nملاحظات التقييم: '+ev.notes:''),
      links:[],deadlineDays:days,importance:0,status:'pending',createdAt:now,date:ev.date,createdBy:me,createdByName:curUser.name||'',
      needsProof:true,reviewerId:owner===me?'admin':me,branchId:ev.branchId,branchName:ev.branchName||'',
      source:{type:'visit',evalId:ev.id,visitId:ev.visitId||'',itemIdx:i,item:item},log:[]};
    try{await fbUp('tasks',id,data);data.id=id;if(window._tasks&&!_tasks.some(function(x){return x.id===id;}))_tasks.push(data);made++;}
    catch(e){console.warn('corrective',e);}
  }
  return made;
}

// ══ التنبيهات (notifications): التصعيد وتذكير التعاميم — شريط أحمر في الرئيسية لين تطّلع عليها ══
var _nf=[];
function _nfMe(){return curRole==='super'?'admin':(curRole==='supervisor'&&curUser&&curUser.id)||'';}
async function nfHomeAlert(){
  var me=_nfMe();if(!me)return;
  var host=curRole==='super'?document.getElementById('mgrid'):document.getElementById('sup-body');
  if(!host||!host.parentNode)return;
  try{_nf=(await opsQuery('notifications',[['toId','EQUAL',me],['seen','EQUAL',false]])).sort(function(a,b){return String(b.at).localeCompare(String(a.at));});}
  catch(e){console.warn('notifications',e);return;}
  var old=document.getElementById('nf-alert');
  if(!_nf.length){if(old)old.remove();return;}
  var el=old||document.createElement('div');el.id='nf-alert';el.className='alert-red';el.setAttribute('role','alert');
  var sec=function(n){return window.hkSecChip?hkSecChip(hkNfMod(n)):'';}; // اسم القسم على كل تنبيه (js/homekpi.js)
  el.innerHTML='<div class="ar-h">'+(window.rsIcon?rsIcon('bell',17):'')+arC(_nf.length,'تنبيه')+' — للاطلاع</div>'+(window.HK_HINT?'<div class="hk-hint">'+HK_HINT.nf+'</div>':'')+
    _nf.slice(0,4).map(function(n){return '<div class="ar-i" data-id="'+UI.attr(n.id)+'" onclick="nfOpen(this.getAttribute(\'data-id\'))"><span class="ar-dot"></span><div><b>'+esc(n.title||'تنبيه')+'</b><small>'+sec(n)+esc(n.text||'')+'</small></div></div>';}).join('')+
    (_nf.length>4?'<div class="ar-i" onclick="nfAll()"><span class="bg-transparent ar-dot"></span><b>عرض الكل ('+_nf.length+')</b></div>':'');
  el.style.display='';
  if(!old)host.parentNode.insertBefore(el,host);
}
function nfAll(){
  showM('<div class="shtitle">التنبيهات</div>'+_nf.map(function(n){return '<div class="ops-row" data-id="'+UI.attr(n.id)+'" onclick="nfOpen(this.getAttribute(\'data-id\'))"><span class="flex-1"><b class="fs-13">'+esc(n.title||'تنبيه')+'</b><div class="fs-11 c-text-3">'+esc(n.text||'')+' · '+_tfTime(n.at)+'</div></span></div>';}).join('')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
async function nfOpen(id){
  var n=_nf.find(function(x){return x.id===id;});if(!n)return;
  try{await fbUp('notifications',id,{seen:true,seenAt:new Date().toISOString()});}catch(e){}
  _nf=_nf.filter(function(x){return x.id!==id;});
  closeM();nfHomeAlert();
  var ref=n.ref||{};
  if(ref.col==='circulars'&&window.ciOpenOne)return ciOpenOne(ref.id);
  if(ref.col==='appStock'&&window.stkInit&&(curRole==='super'||(curUser&&!isAdminKind(curUser)))){if(curRole==='super')return modClick('app_stock','توفر منتجات التطبيق','🛑');return supModById('app_stock');}
  if(ref.col==='requests'&&window.openRequestById)return openRequestById(ref.id);
  if(ref.col==='tasks'){
    try{_tasks=await tkFetch(true);_tasksLoaded=true;}catch(e){}
    if(_tfFind(ref.id))return tfDetails(ref.id);
  }
  showM('<div class="shtitle">'+esc(n.title||'تنبيه')+'</div><div class="fs-13 mb-10">'+esc(n.text||'')+'</div><div class="fs-11 c-text-3">'+_tfTime(n.at)+'</div><div class="fbrow"><button class="fok" onclick="closeM()">تم</button></div>');
}
