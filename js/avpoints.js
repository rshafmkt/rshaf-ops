// ══ نقاط الزيارة ══
// كل سطر في ملاحظات زيارة المدير نقطة (مفتاحها n+رقم السطر)، وكل بند ✗ في التشيك ليست نقطة (مفتاحها i+رقم البند).
// المشرف يرد على كل نقطة: «تمت» أو «لم تتم» مع ملاحظة، والرد ينحفظ في الزيارة نفسها: fixes.{المفتاح} = {status,note,at,by}.
// كل نقطة في زيارة جديدة ← مهمة فور الحفظ (قاعدة الإدارة). الزيارات الأقدم: «لم تتم»، أو بدون رد من 5 أيام ← مهمة للمشرف مدتها يوم وخصمها 5 نقاط، برقم ثابت avtask_{الزيارة}_{المفتاح} عشان ما تتكرر.
// كل مهمة منها تنكتب في سجل التعديلات وقت فتحها، وكل تغيير لحالتها كذلك (js/audit.js).
// AV_FIX_FROM = وقت تشغيل الردود. فاضي = الردود والخصم موقفين، والنقاط للقراءة بس.
// أي زيارة انكتبت قبله ما عليها رد ولا خصم أبداً. لا ينقدّم لتاريخ قديم. وقواعد فايربيس (adminVisits و tasks) لازم تنزل قبله.
var AV_FIX_FROM=window.RS_TRIAL?window.RS_AV_FROM||'':'2026-12-28T11:00:00.000Z';
var AV_NOW_FROM='2027-01-02T17:00:00.000Z'; // من هذا الوقت: المهمة فور حفظ الزيارة. ما قبله على القاعدة القديمة
var AV_MAX_PHOTOS=20,AV_TASK_AFTER_DAYS=5,AV_TASK_DAYS=1,AV_TASK_DEDUCT=5;
function _avLive(v){return !!AV_FIX_FROM&&(v.createdAt||'')>=AV_FIX_FROM;}
function _avNoteLines(note){
  return String(note||'').split(/\r?\n/).map(function(x){return x.replace(/^\s*([-•*–·]|\d+\s*[-.)\u066B]|[\u0660-\u0669]+\s*[-.)])\s*/,'').trim();}).filter(Boolean);
}
// النقاط مع رد المشرف
function _avPoints(v){
  var o=[],fx=v.fixes||{};
  _avNoteLines(v.note).forEach(function(t,j){o.push({k:'n'+j,item:t,note:true,fx:fx['n'+j]||null});});
  (v.checklist||[]).forEach(function(c,i){if(c&&c.ok===false)o.push({k:'i'+i,item:c.item||'',fx:fx['i'+i]||null});});
  return o;
}
function _avNow(v){return (v.createdAt||'')>=AV_NOW_FROM;} // نقاطها مهام: بدون رد على البطاقة
function _avPending(v){return _avLive(v)&&!_avNow(v)?_avPoints(v).filter(function(f){return (!f.fx||!f.fx.status)&&!(v.tasked||{})[f.k];}).length:0;}
function _avInTasks(v,L){return L.some(function(f){return (_avNow(v)||(v.tasked||{})[f.k])&&(!f.fx||f.fx.status!=='done');});}
// ── التكرار: كم مرة طلعت نفس النقطة في زيارات نفس الفرع لين هالزيارة ──
function _avNorm(t){return String(t||'').replace(/[\s\u0640.,،؛:!؟?()\-]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');}
function _avStamp(v){return (v.date||'')+'|'+(v.createdAt||'');}
function _avReps(list){
  var by={},R={};
  (list||[]).slice().sort(function(a,b){return _avStamp(a)<_avStamp(b)?-1:1;}).forEach(function(v){
    var c=by[v.branchId]=by[v.branchId]||{},r=R[v.id]={};
    _avPoints(v).forEach(function(f){var k=_avNorm(f.item);if(!r[k])r[k]=c[k]=(c[k]||0)+1;});
  });
  return R;
}
function _avOrd(n){return ['','الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة'][n]||'رقم '+n;}
function _avRepOf(v,f){return ((window._avR||{})[v.id]||{})[_avNorm(f.item)]||1;}
// ── وقت الزيارة وشفتها: صباحي من 2 بالليل لين 2 الظهر، ومسائي من 2 الظهر لين 2 بالليل ──
function _avShiftOf(t){var h=parseInt(String(t||'').split(':')[0],10);return isNaN(h)?'':h>=2&&h<14?'morning':'evening';}
function _avShiftTxt(v){
  var sh=v.shift||'',t=v.time||'';
  if(!sh&&v.createdAt)sh=_avShiftOf(attRiyadhHM(v.createdAt)); // الزيارات القديمة: من وقت تسجيلها بتوقيت الرياض
  return sh?' · '+(sh==='morning'?'صباحي':'مسائي')+(t?' '+esc(t):''):'';
}
function _avShiftLbl(){
  var el=document.getElementById('av-shift-lbl'),sh=_avShiftOf((document.getElementById('av-time')||{}).value);if(!el)return;
  el.textContent=sh==='morning'?'زيارة صباحية (من 2 ليلاً إلى 2 ظهراً)':sh==='evening'?'زيارة مسائية (من 2 ظهراً إلى 2 ليلاً)':'';
}
// ── عرض النقاط داخل بطاقة الزيارة ──
function _avPointsHtml(v,ro){
  var L=_avPoints(v);if(!L.length)return '';
  var live=_avLive(v),pend=_avPending(v),reps=L.filter(function(f){return _avRepOf(v,f)>1;}).length;
  var h='<div class="ui-group mt-8"><b class="d-flex jc-space-between ai-center gap-8"><span>'+(live?'نقاط تحتاج معالجة':'ملاحظات الزيارة')+' ('+L.length+')</span>'+
    (live?UI.chip(pend?'بانتظار الرد: '+pend:_avInTasks(v,L)?'محوّلة إلى مهام':'تم الرد على الكل',pend?'bad':_avInTasks(v,L)?'warn':'ok'):'')+'</b>'+
    (reps?UI.note(reps===1?'نقطة تكررت من زيارة سابقة لنفس الفرع':(reps===2?'نقطتان تكررتا':arC(reps,'نقطة')+' تكررت')+' من زيارات سابقة لنفس الفرع','bad','refresh'):'');
  L.forEach(function(f){
    var st=f.fx&&f.fx.status,rep=_avRepOf(v,f);
    h+='<div class="av-pt'+(rep>1?' av-rep':'')+'"><div class="d-flex gap-7 ai-flex-start"><span class="flex-1 fs-13 fw-600 lh-1_7">'+esc(f.item)+'</span>'+(rep>1?UI.chip('تكررت، المرة '+_avOrd(rep),'bad'):'')+'</div>';
    if(st)h+='<div class="fs-12 mt-4 lh-1_7"><b class="'+(st==='done'?'c-ok':'c-warn')+'">'+(st==='done'?'تمت المعالجة':'لم تتم المعالجة')+'</b>'+(f.fx.at?' <span class="c-text-3">'+esc(_tfTime(f.fx.at))+'</span>':'')+
      (f.fx.note?'<div class="c-text-2">'+esc(f.fx.note)+'</div>':'')+'</div>';
    else if(live&&!ro&&!_avNow(v)&&!(v.tasked||{})[f.k])h+='<div class="fs-12 c-bad mt-4">لم يرد المشرف بعد</div>';
    if((v.tasked||{})[f.k])h+='<div class="mt-4">'+UI.chip('تحولت إلى مهمة: مدتها يوم، وخصمها '+AV_TASK_DEDUCT+' نقاط','warn')+'</div>';
    if(ro&&live&&!_avNow(v)&&!(v.tasked||{})[f.k])h+=UI.row(UI.btn({label:'تمت المعالجة',variant:st==='done'?'ok':'soft',small:true,grow:true,onclick:"_avFixOpen('"+v.id+"','"+f.k+"','done')"})+
      UI.btn({label:'لم تتم',variant:st==='not_done'?'danger':'danger-soft',small:true,grow:true,onclick:"_avFixOpen('"+v.id+"','"+f.k+"','not_done')"}));
    h+='</div>';
  });
  return h+'</div>';
}
// ── رد المشرف ──
var _avFix=null;
function _avFixOpen(id,k,status){
  var v=_avList.find(function(x){return x.id===id;});if(!v)return;
  var f=_avPoints(v).find(function(x){return x.k===k;});if(!f)return;
  _avFix={id:id,k:k,status:status};
  showM('<div class="shtitle">'+(status==='done'?'تمت المعالجة':'لم تتم المعالجة')+'</div>'+UI.note(esc(f.item),'neutral','message')+
    (status==='not_done'&&!(v.tasked||{})[k]?UI.note('تتحول النقطة إلى مهمة عليك: مدتها يوم، وخصمها '+AV_TASK_DEDUCT+' نقاط عند عدم التنفيذ.','warn','alert'):'')+
    '<label class="flbl mt-10">ملاحظتك <span class="c-bad">*</span></label><textarea class="finp" id="av-fx-note" rows="3" maxlength="500" placeholder="'+(status==='done'?'الإجراء المتخذ':'سبب عدم الإتمام والموعد المتوقع')+'">'+esc(f.fx&&f.fx.status===status?f.fx.note||'':'')+'</textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="_avFixSave()">حفظ</button></div>');
}
// تعديل حقل واحد داخل الزيارة، عشان رد ثاني في نفس الوقت ما ينمسح
function _avWrite(id,data,paths){return {update:{name:_auRoot()+'/adminVisits/'+id,fields:toF(data)},updateMask:{fieldPaths:paths},currentDocument:{exists:true}};}
function _avCommit(writes){return _fbFetch(FB+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:writes})});}
async function _avFixSave(){
  var a=_avFix;if(!a)return;var v=_avList.find(function(x){return x.id===a.id;});if(!v)return;
  var note=(document.getElementById('av-fx-note').value||'').trim().slice(0,500);
  if(!note){alert('الملاحظة مطلوبة');return;}
  var btn=document.getElementById('fok');btn.disabled=true;btn.textContent='جارٍ الحفظ...';
  var now=new Date().toISOString(),one={};one[a.k]={status:a.status,note:note,at:now,by:_tfMeName()};
  try{await _avCommit([_avWrite(v.id,{fixes:one,fixKey:a.k,fixUpdatedAt:now},['fixes.'+a.k,'fixKey','fixUpdatedAt'])]);}
  catch(e){btn.disabled=false;btn.textContent='حفظ';alert('تعذّر الحفظ. '+(e.message||''));return;}
  v.fixes=Object.assign({},v.fixes||{},one);
  if(a.status==='not_done')try{await _avSweep([v]);}catch(e){console.warn('avtask',e);}
  closeM();renderSupVisitNotes();
  try{fbInvalidate('adminVisits');loadBadges();}catch(e){}
}
// ── النقطة اللي ما تعالجت ← مهمة بخصم ──
function _avNeedsTask(v,f){
  if(!_avLive(v)||(v.tasked||{})[f.k])return '';
  var st=f.fx&&f.fx.status;if(st==='done')return '';if(st==='not_done')return 'not_done';
  // جهاز المشرف ينتظر 10 دقائق: قد تكون الإدارة ما زالت تعيد حفظ الزيارة بعد تعذّر رفع الصور
  if((v.createdAt||'')>=AV_NOW_FROM)return typeof curRole!=='undefined'&&curRole==='supervisor'&&Date.now()-Date.parse(v.createdAt)<6e5?'':'new';
  var c=Date.parse(v.createdAt||'');
  return !isNaN(c)&&Date.now()-c>=AV_TASK_AFTER_DAYS*864e5?'late':'';
}
async function _avMakeTask(v,f,why){
  var id='avtask_'+v.id+'_'+f.k,now=new Date().toISOString(),reason=why==='new'?'من ملاحظات الإدارة على الفرع':why==='not_done'?'كتب المشرف أنها لم تتم':'لم يُكتب عليها رد منذ '+AV_TASK_AFTER_DAYS+' أيام',tk={};tk[f.k]=id;
  var t={empId:v.supId,title:'معالجة ملاحظة زيارة: '+(v.branchName||''),description:f.item+'\n'+reason+'. الزيارة '+(v.date||''),deadlineDays:AV_TASK_DAYS,importance:AV_TASK_DEDUCT,
    status:'pending',createdAt:srvIso(),date:opsNow().date,createdBy:'system',avVisitId:v.id,avKey:f.k,branchName:v.branchName||''};
  var log=auEntry('tasks',id,'create',null,t);
  log.label=_auCut((v.supName||'')+' · '+(v.branchName||''),150);
  log.ch=[{f:'خصم '+AV_TASK_DEDUCT+' نقاط',b:'',a:_auCut('عند عدم التنفيذ خلال يوم. '+reason+': '+f.item,300)}];
  var w=[{update:{name:_auRoot()+'/tasks/'+id,fields:toF(t)},currentDocument:{exists:false}},_avWrite(v.id,{tasked:tk},['tasked.'+f.k]),
    {update:{name:_auRoot()+'/auditLog/'+_auId(),fields:toF(log)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]}];
  try{await _avCommit(w);}catch(e){if(!(e&&(e.status===400||e.status===409)))throw e;return false;} // موجودة من جهاز ثاني
  v.tasked=Object.assign({},v.tasked||{},tk);fbInvalidate('tasks');fbInvalidate('adminVisits');_tasksLoaded=false;
  return true;
}
// يمر على الزيارات ويفتح المهام اللي حان وقتها. يشتغل من جهاز المدير العام، أو من جهاز المشرف على زياراته هو
var _avSweeping=false;
async function _avSweep(list){
  if(!AV_FIX_FROM||_avSweeping)return 0;
  if(curRole!=='super'&&curRole!=='supervisor')return 0;
  _avSweeping=true;var n=0;
  try{
    for(var i=0;i<(list||[]).length;i++){
      var v=list[i];if(!v||!v.id||!v.supId||(curRole!=='super'&&v.supId!==curUser.id))continue;
      var P=_avPoints(v);
      for(var j=0;j<P.length;j++){var why=_avNeedsTask(v,P[j]);if(why)try{if(await _avMakeTask(v,P[j],why))n++;}catch(e){console.warn('avtask',e);}}
    }
  }finally{_avSweeping=false;}
  return n;
}
// حذف الزيارة يلغي مهامها المفتوحة، حتى لا يبقى خصم على زيارة محذوفة
async function _avCancelTasks(id){
  var L=await opsQuery('tasks',[['avVisitId','EQUAL',id]]),now=new Date().toISOString();
  for(var i=0;i<L.length;i++){var t=L[i];if(['done','cancelled'].indexOf(t.status)>=0)continue;
    await fbUp('tasks',t.id,{status:'cancelled',cancelReason:'حُذفت الزيارة',updatedAt:now,log:tfLogAdd(t,'cancelled','حُذفت الزيارة')});}
  _tasksLoaded=false;
}
// المدير العام اعتمد المهمة ← النقطة تصير «تمت» في الزيارة
async function _avTaskDone(t){
  if(!t||!t.avVisitId||!t.avKey||curRole!=='super')return;
  var one={};one[t.avKey]={status:'done',note:_auCut(t.completedNote||'تمت عن طريق المهمة',500),at:new Date().toISOString(),by:(_tfWho(t.empId)||'')};
  try{await _avCommit([_avWrite(t.avVisitId,{fixes:one},['fixes.'+t.avKey])]);fbInvalidate('adminVisits');}catch(e){console.warn('avtask done',e);}
}
// ── نقاط آخر زيارة بالأحمر في نموذج الزيارة الجديدة ──
function _avLastVisit(bid){return _avList.filter(function(o){return o.branchId===bid;}).sort(function(a,b){return _avStamp(a)<_avStamp(b)?1:-1;})[0]||null;}
function _avFxTxt(v,f){
  var st=f.fx&&f.fx.status;
  return st?(st==='done'?'رد المشرف: تمت':'رد المشرف: لم تتم')+(f.fx.note?'. '+esc(f.fx.note):''):_avLive(v)&&!_avNow(v)?'لم يرد المشرف':'';
}
function _avMarkPrev(){
  var sel=document.getElementById('av-br'),pv=document.getElementById('av-prev');if(!sel||!pv)return;
  var x=(window._avBranches||[])[parseInt(sel.value,10)],last=x?_avLastVisit(x.bid||x.branch.name):null,P=last?_avPoints(last):[],by={};
  P.forEach(function(f){by[_avNorm(f.item)]=f;});
  (window._avItems||[]).forEach(function(it,i){
    var row=document.getElementById('avrow_'+i);if(!row)return;
    var f=by[_avNorm(it.item)];row.classList.toggle('av-prev',!!f);
    row.querySelector('small').innerHTML=f?'ملاحظة الزيارة السابقة'+(_avRepOf(last,f)>1?' (تكررت '+arC(_avRepOf(last,f),'مرة',1)+')':'')+(_avFxTxt(last,f)?' · '+_avFxTxt(last,f):''):'';
  });
  if(!last){pv.innerHTML='';return;}
  if(!P.length){pv.innerHTML=UI.note('آخر زيارة لهذا الفرع ('+esc(last.date||'')+') بدون ملاحظات','ok','check')+'<div class="mb-10"></div>';return;}
  pv.innerHTML='<div class="ui-group av-last"><b>ملاحظات آخر زيارة ('+esc(last.date||'')+')، الرجاء التركيز عليها</b>'+P.map(function(f){
    var r=_avRepOf(last,f),t=_avFxTxt(last,f);
    return '<div class="av-pt"><span class="fs-13 fw-700 c-bad">'+esc(f.item)+'</span> '+(r>1?UI.chip('تكررت '+arC(r,'مرة',1),'bad'):'')+(t?'<div class="fs-12 c-text-2 mt-4">'+t+'</div>':'')+'</div>';}).join('')+'</div>';
}
