// نقل فرع من مشرف لمشرف: حفظ واحد (الفرع عند الاثنين وسجل النقل سوا)، يا ينتقل كله يا ما يتغير شي.
// تستخدمه شاشتان: إعدادات الزيارات (doTransferBranch) وتقييمات الفروع (saveTransferBranch)

// سجلات الفرع من تاريخ النقل: تتبع المشرف الجديد. آمنة للإعادة (ترجع false لو ما كملت)
async function trRecs(branchId,fromId,toId,toName,day){
  if(branchId){
    try{
      var visits=await fbGet('visits2');
      var toUpdate=visits.filter(function(v){return v.branchId===branchId&&v.empId===fromId&&(v.date||'')>=day;});
      for(var v=0;v<toUpdate.length;v++){await fbUp('visits2',toUpdate[v].id,{empId:toId});}
      var bEvals=await fbGet('branchEvals');
      var bToUp=bEvals.filter(function(e){return e.branchId===branchId&&e.supervisorId===fromId&&(e.date||'')>=day;});
      for(var b2=0;b2<bToUp.length;b2++){await fbUp('branchEvals',bToUp[b2].id,{supervisorId:toId,supervisorName:toName});}
      var hEvals=await fbGet('housingEvals');
      var hToUp=hEvals.filter(function(e){return e.branchId===branchId&&e.supervisorId===fromId&&(e.date||'')>=day;});
      for(var h2=0;h2<hToUp.length;h2++){await fbUp('housingEvals',hToUp[h2].id,{supervisorId:toId,supervisorName:toName});}
    }catch(err){console.warn('Transfer records update error:',err);return false;}
  }
  return true;
}

// رقم سجل النقل يطلع مرة وحدة لكل نقل، ووجوده في الخادم هو الدليل الوحيد إن النقل انحفظ (حتى لو انقطع الرد)
var _brTry={};
function _brApply(log,F,T){
  emps.forEach(function(x){if(x.id===log.fromEmpId)x.branches=F;else if(x.id===log.toEmpId)x.branches=T;});
  window._branchTransferLog=(window._branchTransferLog||[]).concat([log]);return log;
}
// ينقل الفرع b من from إلى to على آخر نسخة في الخادم، ويحدّث القائمة المحلية. يرجّع سجل النقل
async function brMove(from,to,b){
  var key=[from.id,to.id,b.branchId||b.name,_isOvCopy(b,from)].join('|'),tr=_brTry[key]=_brTry[key]||{id:_auId(),bid:b.branchId||genBranchId()};
  var bid=tr.bid,ov=_isOvCopy(b,from),day=bizDate(); // بدون معرّف لا يمكن تتبع الملكية
  var same=function(x){return !!x&&(x.branchId?x.branchId===bid:!b.branchId&&x.name===b.name);};
  for(var i=0;;i++){
    var R;try{R=await Promise.all([attRaw('employees',from.id),attRaw('employees',to.id),tr.sent?attDoc('branchTransferLog',tr.id):null]);}
    catch(e){if(tr.sent)e.unsure=true;throw e;} // أرسلنا قبل وما عرفنا النتيجة
    if(!R[0]||!R[1])throw new Error('بطاقة أحد المشرفين لم تعد موجودة');
    var F=_fbDoc(R[0]).branches||[],T=_fbDoc(R[1]).branches||[];
    var at=F.findIndex(function(x){return same(x)&&_isOvCopy(x,from)===ov;});
    if(R[2]){
      // انحفظ في محاولة سابقة وانقطع الرد: ينحسب بس لو الفرع لسه عند الجديد. لو رجّعه أحد بعدها فهذا نقل جديد برقم جديد
      if(at<0&&T.some(function(x){return same(x)&&_isOvCopy(x,to)===ov;})){delete _brTry[key];return _brApply(R[2],F,T);}
      tr=_brTry[key]={id:_auId(),bid:bid};
    }
    if(at<0){delete _brTry[key];throw new Error('تغيّر توزيع الفروع من جهاز آخر. يجب تحديث الصفحة ثم المحاولة مرة أخرى');}
    var rec=Object.assign({},F[at],{branchId:bid});F.splice(at,1);
    T=T.filter(function(x){return !(same(x)&&_isOvCopy(x,to)===ov);}).concat([rec]);
    var log={branchId:bid,branchName:rec.name,branchData:rec,fromEmpId:from.id,fromEmpName:from.name,toEmpId:to.id,toEmpName:to.name,date:day,ts:Date.now()};
    tr.sent=1;
    try{await fbTx([{col:'employees',id:from.id,data:{branches:F},raw:R[0]},{col:'employees',id:to.id,data:{branches:T},raw:R[1]},{col:'branchTransferLog',id:tr.id,add:log}]);}
    catch(e){
      if(i<2&&(await fbRaced(e,'employees',from.id,R[0])||await fbRaced(e,'employees',to.id,R[1])))continue;
      // رفض صريح من الخادم = ما تغيّر شيء. انقطاع = ما ندري، فنسأل الخادم
      if(!e||!e.status||e.status>=500){var done=null;try{done=await attDoc('branchTransferLog',tr.id);}catch(x){e=e||new Error('');e.unsure=true;}if(done){i=-1;continue;}}
      throw e;
    }
    delete _brTry[key];return _brApply(log,F,T);
  }
}

// النقل كامل: الفرع، ثم سجلات اليوم، مع رسالة صادقة لو ما انتقلت السجلات. يرجّع true لو انتقل الفرع
async function brMoveRun(from,to,b){
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ النقل...';}
  var log;
  try{log=await brMove(from,to,b);}
  catch(e){alert((e&&e.unsure?'انقطع الاتصال قبل التأكد من حفظ النقل. الرجاء الضغط على «نقل» مرة أخرى عند عودة الاتصال، ولن يتكرر النقل: ':'لم يُنقل الفرع، ولم يتغير شيء: ')+(e&&e.message||''));if(btn){btn.disabled=false;btn.textContent='نقل';}return false;}
  var ok=await trRecs(log.branchId,from.id,to.id,to.name,log.date);
  while(!ok&&confirm('تم نقل الفرع إلى '+to.name+'، لكن تعذّر نقل زياراته وتقييماته المسجّلة من '+log.date+'. إعادة المحاولة؟'))ok=await trRecs(log.branchId,from.id,to.id,to.name,log.date);
  closeM();
  alert(ok?'✓ تم نقل '+log.branchName+' إلى '+to.name+' من '+log.date:'تم نقل '+log.branchName+' إلى '+to.name+'، لكن زياراته وتقييماته المسجّلة من '+log.date+' ما زالت باسم '+from.name);
  return true;
}

async function doTransferBranch(fromEmpId,branchIdx){
  var toEmpId=document.getElementById('tbto').value;if(!toEmpId){alert('الرجاء اختيار مشرف');return;}
  var fromEmp=emps.find(function(e){return e.id===fromEmpId;}),toEmp=emps.find(function(e){return e.id===toEmpId;});if(!fromEmp||!toEmp)return;
  var branch=(fromEmp.branches||[])[branchIdx];
  if(!branch){alert('الفرع غير موجود');return;}
  if(await brMoveRun(fromEmp,toEmp,branch))openVisitSettings(fromEmpId);
}

async function saveTransferBranch(){
  var val=(document.getElementById('tb-branch')||{value:''}).value,newSupId=(document.getElementById('tb-sup')||{value:''}).value;
  if(!val||!newSupId){alert('الرجاء اختيار الفرع والمشرف');return;}
  var parts=val.split('|'),oldEmp=emps.find(function(e){return e.id===parts[1];}),newEmp=emps.find(function(e){return e.id===newSupId;});
  if(!oldEmp||!newEmp){alert('مشرف غير موجود');return;}
  if(oldEmp.id===newEmp.id){alert('الفرع مسجّل عند هذا المشرف. الرجاء اختيار مشرف آخر');return;}
  var branch=(oldEmp.branches||[])[parseInt(parts[0])]; // بالترتيب: نفس الفرع ممكن يكون للمشرف أساسي و«زيارات فقط»
  if(!branch){alert('الفرع غير موجود');return;}
  if(!await brMoveRun(oldEmp,newEmp,branch))return;
  var body=document.getElementById('branch-eval-body');
  if(body)renderAdminBranchEvals(body);
}
