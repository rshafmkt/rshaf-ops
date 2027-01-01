// ── نظام تقييمات الموظفين ──

// فتح نموذج التقييم (من المشرف)
function openEvalForm(subId){
  var sub=subs.find(function(s){return s.id===subId;});
  if(!sub){alert('موظف غير موجود');return;}
  // النموذج من منشئ النماذج (الأصل = نموذج البرنامج الحالي)؛ مدير الجودة له نموذجه
  var form=formSections(isQualityUser()?'q_emp_eval':'emp_eval');
  var maxPts=form.reduce(function(s,sec){return s+sec.items.length*5;},0);
  var today=bizDate();
  
  var h='<div class="shtitle">تقييم: '+sub.name+'</div>';
  h+='<div class="fs-11 c-text-3 ta-center mb-12">'+
    'نموذج فرع · '+rsD(today)+' · الحد الأقصى للنقاط: '+maxPts+'</div>';
  
  var itemIdx=0;
  form.forEach(function(sec){
    h+='<div class="bg-surface r-10 p-11 mb-10">';
    h+='<div class="fs-12 fw-700 c-brand mb-8">'+sec.sec+'</div>';
    sec.items.forEach(function(item){
      var id='ev_'+itemIdx;
      h+='<div class="mb-8">';
      h+='<div class="fs-12 c-text mb-5">'+item+'</div>';
      h+='<div class="d-flex gap-6">';
      [5,4,3,2,1].forEach(function(v){
        var labels={5:'ممتاز',4:'جيد جداً',3:'جيد',2:'متوسط',1:'ضعيف'};
        var colors={5:'#16A34A',4:'#65A30D',3:'#D97706',2:'#F97316',1:'#DC2626'};
        h+='<label class="flex-1 ta-center cur-pointer">'+
          '<input type="radio" name="'+id+'" value="'+v+'" style="display:none;" onchange="updateEvalTotal()"/>'+
          '<div class="p-4-2 r-7 bd-2-solid-border fs-11 fw-600 c-text-3 bg-surface tr-all-_2s eval-opt" data-val="'+v+'">'+v+'<br><span class="fs-9">'+labels[v]+'</span></div>'+
          '</label>';
      });
      h+='</div></div>';
      itemIdx++;
    });
    h+='</div>';
  });
  
  h+='<div class="pos-sticky bot-0 bg-surface p-10-0 bdt-1-solid-border mt-10">';
  h+='<div class="d-flex ai-center jc-space-between mb-8">';
  h+='<span class="fs-13 fw-600">المجموع</span>';
  h+='<span id="eval-total" class="fs-20 fw-800 c-brand">0/'+maxPts+'</span>';
  h+='</div>';
  h+='<label class="flbl">ملاحظات</label>';
  h+='<textarea class="rsz-none h-55 finp" id="eval-notes" rows="2" placeholder="أي ملاحظات إضافية..."></textarea>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  h+='<button class="fok" id="fok" onclick="saveEvalForm(window._evalSubId)">حفظ التقييم</button></div>';
  h+='</div>';
  
  window._evalSubId=subId;
  window._evalMaxPts=maxPts;
  window._evalItemCount=itemIdx;
  window._evalForm2=form; // حفظ النموذج للاستخدام عند الحفظ
  showM(h);
  
  // Style radio buttons
  setTimeout(function(){
    document.querySelectorAll('input[type=radio][name^=ev_]').forEach(function(r){
      r.addEventListener('change',function(){
        // Reset all in same group
        document.querySelectorAll('input[name="'+r.name+'"]').forEach(function(x){
          var opt=x.nextElementSibling;
          if(opt){opt.style.borderColor='#E5E5EA';opt.style.color='#8E8E93';opt.style.background='#fff';}
        });
        // Highlight selected
        var v=parseInt(r.value);
        var colors={5:'#16A34A',4:'#65A30D',3:'#D97706',2:'#F97316',1:'#DC2626'};
        var bgs={5:'#ECFDF5',4:'#F7FEE7',3:'#FFFBEB',2:'#FFF7ED',1:'#FEF2F2'};
        var opt=r.nextElementSibling;
        if(opt){opt.style.borderColor=colors[v];opt.style.color=colors[v];opt.style.background=bgs[v];}
        updateEvalTotal();
      });
    });
  },100);
}

function _openEvalSub(el){openEvalForm(el.getAttribute('data-sid'));}

function updateEvalTotal(){
  var total=0;
  var max=window._evalMaxPts||0;
  var count=window._evalItemCount||0;
  for(var i=0;i<count;i++){
    var sel=document.querySelector('input[name=ev_'+i+']:checked');
    if(sel)total+=parseInt(sel.value);
  }
  var el=document.getElementById('eval-total');
  if(el){
    var pct=max>0?Math.round(total/max*100):0;
    var c=pct>=80?'#16A34A':pct>=64?'#D97706':pct>=48?'#F97316':'#DC2626';
    el.textContent=total+'/'+max;
    el.style.color=c;
  }
}

async function saveEvalForm(subId){
  var count=window._evalItemCount||0;
  var max=window._evalMaxPts||0;
  var scores=[];
  var missing=0;
  // نحفظ البنود مع النقاط
  var form2=window._evalForm2||[];
  var allItems=[];
  form2.forEach(function(sec){sec.items.forEach(function(item){allItems.push({label:item,cat:sec.sec});});});
  for(var i=0;i<count;i++){
    var sel=document.querySelector('input[name=ev_'+i+']:checked');
    var val=sel?parseInt(sel.value):0;
    if(!sel)missing++;
    var item=allItems[i]||{label:'بند '+(i+1),cat:''};
    scores.push({label:item.label,cat:item.cat,val:val});
  }
  if(missing>0){
    if(!confirm('بنود لم تُقيَّم: '+missing+' (ستُحتسب 0). متابعة؟'))return;
  }
  var total=scores.reduce(function(s,v){return s+(typeof v==='object'?v.val:v);},0);
  var notes=(document.getElementById('eval-notes').value||'').trim();
  var pct=max>0?Math.round(total/max*100):0;
  var grade=pct>=80?'ممتاز':pct>=64?'جيد جداً':pct>=48?'جيد':pct>=37?'متوسط':'ضعيف';
  var sub=subs.find(function(s){return s.id===subId;});
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ الحفظ...';}
  var data={
    subId:subId,
    subName:sub?sub.name:'',
    supervisorId:curUser?curUser.id:'',
    supervisorName:curUser?curUser.name:'',
    date:bizDate(),
    savedAt:new Date().toISOString(),
    formType:'branch',
    formId:isQualityUser()?'q_emp_eval':'emp_eval',
    evaluatorRole:isQualityUser()?'quality':'primary',
    scores:scores,
    total:total,
    maxPts:max,
    pct:pct,
    grade:grade,
    notes:notes
  };
  var res=await fbAdd('empEvals',data);
  var nid=res&&res.name?res.name.split('/').pop():'';
  data.id=nid;
  // أضف للذاكرة فوراً
  (window._empEvals=window._empEvals||[]).push(data);
  try{await savePDFRecord('empEvalPDFs',buildEmpEvalPDF(Object.assign({id:nid},data)));}catch(e){}
  closeM();
  var body=document.getElementById('sup-mod-body');
  if(body){if(isQualityUser())renderQEmpPage(body);else renderSupEvalsList(body);}
  alert('✓ تم حفظ التقييم\n'+sub.name+': '+total+'/'+max+' ('+grade+')');
}

// عرض قائمة التقييمات للمشرف
async function initSupEvals(body){
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  // Reload subs and evals fresh
  var res=await Promise.all([fbGet('empEvals'),fbGet('subEmployees')]);
  window._empEvals=res[0];
  subs=res[1];
  var mySubs=subs.filter(function(s){return s.supervisorId===curUser.id&&!s.isLabEmp;});
  if(!mySubs.length){
    body.innerHTML='<div class="empty-st"><div class="fs-40">'+ic('employees',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون فرعيون</div></div>';
    return;
  }
  renderSupEvalsList(body);
}

function renderSupEvalsList(body){
  var mySubs=subs.filter(function(s){return s.supervisorId===curUser.id&&!s.isLabEmp;});
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var evals=window._empEvals||[];
  var now2=new Date();
  var h='<div class="d-flex ai-center jc-space-between mb-10">';
  h+='<div class="mb-0 sechd">تقييمات موظفيّ</div>';
  h+='<button onclick="openEvalSummary()" class="p-6-12 bg-ink c-fff bd-none r-8 fs-11 fw-600 cur-pointer">'+ic('chart')+'الملخص الشهري</button>';
  h+='</div>';
  var activeSubs=mySubs.filter(function(s){return (s.evalCount||0)>0;});
  if(!activeSubs.length){
    h+='<div class="empty-st"><div class="fs-36">'+ic('star',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون بهدف تقييم محدد</div></div>';
    body.innerHTML=h; return;
  }
  activeSubs.forEach(function(sub){
    var onLeave=isOnLeave(sub);
    var subEvals=evals.filter(function(e){return e.subId===sub.id&&e.evaluatorRole!=='quality'&&(e.date||'').startsWith(monthKey);}).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
    var required=onLeave?0:(sub.evalCount||1);
    var done=subEvals.length;
    var remaining=Math.max(0,required-done);
    var color=onLeave?'#8E8E93':done>=required?'#16A34A':done>0?'#D97706':'#DC2626';
    var lastEval=subEvals[0];
    h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(onLeave?'#E5E5EA':done>=required?'#34C759':done>0?'#F59E0B':'#E5E5EA')+';padding:13px;margin-bottom:10px;'+(onLeave?'opacity:0.6;':'')+(subCertAlert(sub)?RED_BOX:'')+'">'; 
    h+='<div class="d-flex ai-center jc-space-between mb-6">';
    var hc=certDaysLeft(sub.healthCertExpiry);
    var hcWarn=hc!==null&&hc<=30;
    h+='<div class="flex-1"><div style="font-size:14px;font-weight:700;'+(hcWarn?'background:#FEE2E2;color:#B91C1C;border-radius:6px;padding:2px 7px;display:inline-block;':'')+'">'+sub.name+(onLeave?' <span class="leavebadge">'+ic('leaves')+'إجازة</span>':'')+'</div>'+
      (hcWarn?'<div class="fs-11 c-bad fw-600 mt-3">'+ic('stethoscope')+(hc<0?'الشهادة الصحية منتهية منذ '+arC(-hc,'يوم',1):hc===0?'الشهادة الصحية تنتهي اليوم':'الشهادة الصحية تنتهي خلال '+arC(hc,'يوم',1))+'</div>':'');
    h+='<div class="fs-11 c-text-3">'+(sub.role||'موظف فرعي')+'</div></div>';
    if(onLeave){
      h+='<div class="ta-center fs-11 c-text-3">مستثنى من<br>التقييم</div>';
    } else {
      h+='<div class="ta-center"><div style="font-size:20px;font-weight:800;color:'+color+';">'+done+'/'+required+'</div>';
      h+='<div style="font-size:12px;font-weight:600;color:'+color+';">'+(done>=required?'✓ مكتمل':'المتبقي: '+remaining)+'</div></div>';
    }
    h+='</div>';
    if(!onLeave){
      h+='<div class="h-5 bg-border r-3 of-hidden mb-8">';
      h+='<div style="height:100%;width:'+Math.min(100,required>0?Math.round(done/required*100):0)+'%;background:'+color+';border-radius:3px;"></div></div>';
      if(lastEval){var lc=lastEval.pct>=80?'#16A34A':lastEval.pct>=64?'#D97706':'#DC2626';
        h+='<div class="fs-10 c-text-3 mb-7">آخر تقييم: '+rsD(lastEval.date)+' — <span style="color:'+lc+';font-weight:600;">'+lastEval.total+'/'+lastEval.maxPts+' ('+lastEval.grade+')</span></div>';}
      h+='<button data-sid="'+sub.id+'" onclick="_openEvalSub(this)" class="w-100p p-10 bg-navy c-fff bd-none r-9 fs-13 fw-600 cur-pointer">'+(done>=required?'+ تقييم إضافي':'📝 بدء التقييم')+'</button>';
    }
    h+='</div>';
  });
  body.innerHTML=h;
}
// ══ ملخص درجات الفروع للتسويق (اطلاع فقط) ══
// التقييم نفسه فيه اسم المقيّم وملاحظاته وبنوده، فما ينفتح للقسم. جهاز الرئيس التنفيذي يكتب ملخص الشهر في mktView/ev_<yyyy-MM>:
// الفرع والتاريخ والشفت والدرجة بس، مع كل دخول له أو فتحه لتقييمات الفروع. القراءة لقسم التسويق بالأيقونة (mktSee في firestore.rules).
function evMonths(n){var d=bizDate(),y=+d.slice(0,4),m=+d.slice(5,7),o=[];for(var i=0;i<n;i++){o.push(y+'-'+String(m).padStart(2,'0'));if(--m<1){m=12;y--;}}return o;}
function evRows(month,evals,brs){
  return (evals||[]).filter(function(e){return (e.date||'').slice(0,7)===month&&e.formType!=='lab_facility'&&e.pct!=null;}).map(function(e){
    var b=brs.find(function(x){return e.branchId?x.id===e.branchId:x.name===e.branchName;});
    return {b:b?b.id:'',n:b?b.name:e.branchName||'',d:e.date,s:e.shift==='evening'?'evening':'morning',p:Number(e.pct)||0,g:e.grade||''};
  }).filter(function(r){return r.n;}).sort(function(a,b){return b.d.localeCompare(a.d)||a.n.localeCompare(b.n,'ar')||a.s.localeCompare(b.s)||a.p-b.p;});
}
var _evK=function(L){return JSON.stringify((L||[]).map(function(r){return [r.b,r.n,r.d,r.s,r.p,r.g];}));};
async function evViewSync(evals){
  if(curRole!=='super'||!emps.length||!Array.isArray(evals))return;
  try{
    var brs=_reqAllBranches(),day=opsNow().date,M=evMonths(2);
    for(var i=0;i<M.length;i++){
      var rows=evRows(M[i],evals,brs),was=await attDoc('mktView','ev_'+M[i]);
      if(was?_evK(was.rows)===_evK(rows)&&(i>0||was.day===day):!rows.length&&i>0)continue;
      await fbUp('mktView','ev_'+M[i],{m:M[i],day:day,at:new Date().toISOString(),rows:rows});
    }
  }catch(e){console.warn('evView',e);}
}
async function evMktPage(body,month){
  var M=evMonths(3);month=M.indexOf(month)>=0?month:M[0];
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var r=await Promise.all([attDoc('mktView','ev_'+month),_brDir?null:brDirLoad()]),D=r[0]||{},rows=D.rows||[];
  if(window._supModId!=='branch_rate')return;
  var tone=function(p){return p>=90?'ok':p>=70?'warn':'bad';},avg=function(L){return Math.round(L.reduce(function(a,x){return a+x.p;},0)/L.length);};
  var L=_reqAllBranches().filter(function(b){return !/معمل/.test(b.name);}).map(function(b){return {n:b.name,r:rows.filter(function(x){return x.b?x.b===b.id:x.n===b.name;})};});
  L.sort(function(a,b){return !!b.r.length-!!a.r.length||a.n.localeCompare(b.n,'ar');});var on=L.filter(function(x){return x.r.length;}),all=[].concat.apply([],on.map(function(x){return x.r;}));
  body.innerHTML='<div class="d-flex ai-center jc-space-between gap-8 mb-10"><select class="mb-0 finp flex-1" id="ev-mon" aria-label="الشهر" onchange="evMktPage(document.getElementById(\'sup-mod-body\'),this.value)">'+M.map(function(m){return '<option value="'+m+'"'+(m===month?' selected':'')+'>'+_monthName(+m.slice(5))+' '+m.slice(0,4)+'</option>';}).join('')+'</select>'+UI.chip('للاطلاع فقط','info')+'</div>'+
    '<div class="ui-hint mb-10">'+(D.at?'آخر تحديث للدرجات: '+opsAlertTime(D.at):'لم تُسجّل درجات لهذا الشهر بعد')+'</div>'+
    (all.length?UI.stats([{value:avg(all)+'%',label:'متوسط الدرجات',tone:tone(avg(all))},{value:all.length,label:'تقييم',tone:'info'},{value:on.length+'/'+L.length,label:'فروع قُيّمت',tone:'neutral'}]):'')+
    (L.length?L.map(function(x){return '<div class="card mb-8"><div class="list-row"><div class="flex-1 minw-0"><b class="fs-14">'+esc(x.n)+'</b></div>'+(x.r.length?UI.chip(avg(x.r)+'%',tone(avg(x.r))):UI.chip('بدون تقييم','neutral'))+'</div>'+
      x.r.map(function(e){return '<div class="d-flex jc-space-between fs-12 c-text-2 lh-1_7"><span>'+esc(e.d)+' · '+(e.s==='evening'?'مسائي':'صباحي')+'</span><span>'+e.p+'%'+(e.g?' ('+esc(e.g)+')':'')+'</span></div>';}).join('')+'</div>';}).join(''):UI.empty('branch','لا توجد فروع'));
}
async function initBranchEvals(body){
  if(_isAdmUser())return evMktPage(body);
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var res=await Promise.all([fbGet('branchEvals'),fbGet('employees')]);
  window._branchEvals=res[0];
  emps=res[1];
  if(curUser&&curUser.id){
    var fresh=emps.find(function(e){return e.id===curUser.id;});
    if(fresh)curUser=fresh;
  }
  renderBranchEvalsList(body);
}

async function initAdminBranchEvals(){
  var body=document.getElementById('branch-eval-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var res=await Promise.all([fbGet('branchEvals'),fbGet('employees')]);
  window._branchEvals=res[0];
  emps=res[1];evViewSync(res[0]);
  renderAdminBranchEvals(body);
}

function renderBranchEvalsList(body){
  if(!curUser)return;
  var allBranches=(curUser.branches||[]).filter(function(b){return b&&b.name&&!b.name.includes('معمل')&&!b.isLabBranch;});
  var evals=window._branchEvals||[];
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var h='';
  
  // فقط الفروع التي لها هدف تقييم
  var activeBranches=allBranches.map(function(b,i){return {b:b,i:i};}).filter(function(obj){
    return (obj.b.reqMorning||0)+(obj.b.reqEvening||0)>0&&branchPerm(obj.b,'primary','branch_eval');
  });
  
  if(!activeBranches.length){
    h+='<div class="empty-st"><div class="fs-36">'+ic('branch',0,1)+'</div><div class="fs-13 mt-10">لا توجد فروع بهدف تقييم محدد</div></div>';
    body.innerHTML=h; return;
  }
  
  h+='<div class="d-flex ai-center jc-space-between mb-10">'+
    '<div class="mb-0 sechd">فروعي ('+activeBranches.length+')</div>'+
    '<button onclick="openBranchEvalSummary()" class="p-6-12 bg-ink c-fff bd-none r-8 fs-11 fw-600 cur-pointer">'+ic('chart')+'ملخص</button>'+
    '</div>';
  activeBranches.forEach(function(obj){
    var b=obj.b,i=obj.i;
    var brEvals=evals.filter(function(e){return e.supervisorId===curUser.id&&eBranchMatch(e,b&&b.branchId||'',i)&&(e.date||'').startsWith(monthKey);}).sort(function(a,c){return (c.date||'').localeCompare(a.date||'');});
    var lastEval=brEvals[0];
    var reqM=b.reqMorning||0, reqE=b.reqEvening||0;
    var required=reqM+reqE;
    var doneM=brEvals.filter(function(e){return e.shift==='morning';}).length;
    var doneE=brEvals.filter(function(e){return e.shift==='evening';}).length;
    var done=brEvals.length;
    var remaining=Math.max(0,required-done);
    var color=done>=required?'#16A34A':done>0?'#D97706':'#DC2626';
    h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(done>=required?'#34C759':done>0?'#F59E0B':'#E5E5EA')+';padding:13px;margin-bottom:10px;">';
    h+='<div class="d-flex ai-center jc-space-between mb-6">';
    h+='<div class="flex-1"><div class="fs-14 fw-700">'+b.name+'</div>';
    h+='<div class="fs-11 c-text-3">'+(b.region||'')+' · ☀️ '+doneM+'/'+reqM+' 🌙 '+doneE+'/'+reqE+'</div></div>';
    h+='<div class="ta-center"><div style="font-size:18px;font-weight:800;color:'+color+';">'+done+'/'+required+'</div>';
    h+='<div style="font-size:12px;font-weight:600;color:'+color+';">'+(done>=required?'✓ مكتمل':'المتبقي: '+remaining)+'</div></div></div>';
    h+='<div class="h-5 bg-border r-3 of-hidden mb-8">';
    h+='<div style="height:100%;width:'+Math.min(100,required>0?Math.round(done/required*100):0)+'%;background:'+color+';border-radius:3px;"></div></div>';
    if(lastEval){var c=lastEval.pct>=90?'#16A34A':lastEval.pct>=70?'#D97706':'#DC2626';
      h+='<div class="fs-10 c-text-3 mb-6">آخر تقييم: '+rsD(lastEval.date)+' · '+(lastEval.shift==='morning'?'☀️':'🌙')+' — <span style="color:'+c+';font-weight:600;">'+lastEval.pct+'% ('+lastEval.grade+')</span></div>';}
    h+='<button data-bidx="'+i+'" data-bid="'+(b.branchId||'')+'" onclick="_branchEvalBtn(this)" class="w-100p p-10 bg-navy c-fff bd-none r-9 fs-13 fw-600 cur-pointer">+ تقييم جديد</button>';
    h+='</div>';
  });
  body.innerHTML=h;
}
// ══════════════════════════════════════════
// نظام المعمل - فصل كامل
// ══════════════════════════════════════════

async function loadLabSettings(){
  try{
    var r=await fbGet('labSettings');
    if(r&&r.length)window._labSettings=r[0];
    else window._labSettings={supId:'',evalCount:2,empEvalCount:1};
  }catch(e){window._labSettings={supId:'',evalCount:2,empEvalCount:1};}
  return window._labSettings;
}

function getLabSup(){
  var sid=window._labSettings&&window._labSettings.supId;
  return emps.find(function(e){return e.id===sid;})||null;
}

async function initLabPage(){
  var body=document.getElementById('lab-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var res=await Promise.all([fbGet('employees'),fbGet('subEmployees'),fbGet('branchEvals'),fbGet('empEvals'),fbGet('labSettings')]);
  emps=res[0]; subs=res[1];
  window._branchEvals=res[2]; window._empEvals=res[3];
  var ls=res[4]||[];
  window._labSettings=ls.length?ls[0]:{evalCount:2,empEvalCount:1};
  renderLabAdminPage(body);
}

function renderLabAdminPage(body){
  var settings=window._labSettings||{evalCount:2,empEvalCount:1};
  var labSup=getLabSup();
  var labEmps=subs.filter(function(s){return s.isLabEmp===true;});
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var labEvals=(window._branchEvals||[]).filter(function(e){
    return e.formType==='lab_facility'&&(e.date||'').startsWith(monthKey);
  });
  var h='';
  // Buttons
  h+='<button onclick="openLabEmpMgmt()" class="w-100p p-10 bg-surface-2 c-text bd-none r-10 fs-13 fw-600 cur-pointer mb-14">'+ic('employees')+'إدارة موظفي المعمل</button>';
  // Settings card
  var supOpts=orgSups(labSup&&labSup.id).map(function(e){return '<option value="'+e.id+'"'+(labSup&&e.id===labSup.id?' selected':'')+'>'+e.name+'</option>';}).join('');
  h+='<div class="bg-brand-soft r-12 p-13 mb-14">';
  h+='<div class="fs-13 fw-700 c-brand mb-10">'+ic('settings')+'إعدادات المعمل</div>';
  h+='<label class="c-brand flbl">مشرف المعمل</label>';
  h+='<div class="d-flex gap-8 mb-10"><select class="mb-0 flex-1 finp" id="lab-sup-sel"><option value="">— اختيار —</option>'+supOpts+'</select>'+
    '<button onclick="saveLabSup()" class="p-8-14 bg-navy c-fff bd-none r-8 fs-12 fw-600 cur-pointer">حفظ</button></div>';
  h+='<div class="d-grid cols-1fr-1fr gap-10">'+
    '<div class="bg-surface r-9 p-10 ta-center">'+
    '<div class="fs-11 c-brand fw-600 mb-6">🏭 تقييمات المعمل/شهر</div>'+
    '<div class="d-flex ai-center jc-center gap-8">'+
    '<button onclick="adjLabSetting(&apos;evalCount&apos;,-1)" class="w-28 h-28 bg-navy c-fff bd-none r-50p fs-16 cur-pointer">−</button>'+
    '<span id="lab-eval-cnt" class="fs-22 fw-800 c-brand minw-28">'+settings.evalCount+'</span>'+
    '<button onclick="adjLabSetting(&apos;evalCount&apos;,1)" class="w-28 h-28 bg-navy c-fff bd-none r-50p fs-16 cur-pointer">+</button>'+
    '</div></div>'+
    '<div class="bg-surface r-9 p-10 ta-center">'+
    '<div class="fs-11 c-brand fw-600 mb-6">'+ic('user')+'تقييمات الموظف/شهر</div>'+
    '<div class="d-flex ai-center jc-center gap-8">'+
    '<button onclick="adjLabSetting(&apos;empEvalCount&apos;,-1)" class="w-28 h-28 bg-navy c-fff bd-none r-50p fs-16 cur-pointer">−</button>'+
    '<span id="lab-empemp-cnt" class="fs-22 fw-800 c-brand minw-28">'+settings.empEvalCount+'</span>'+
    '<button onclick="adjLabSetting(&apos;empEvalCount&apos;,1)" class="w-28 h-28 bg-navy c-fff bd-none r-50p fs-16 cur-pointer">+</button>'+
    '</div></div></div>';
  h+='<button onclick="saveLabSettings()" class="w-100p mt-10 p-9 bg-navy c-fff bd-none r-8 fs-13 fw-600 cur-pointer">'+ic('save')+'حفظ الإعدادات</button>';
  h+='</div>';
  // Lab evals this month
  var labEvalDone=labEvals.length;
  var labEvalReq=settings.evalCount||2;
  var lc=labEvalDone>=labEvalReq?'#16A34A':labEvalDone>0?'#D97706':'#C7C7CC';
  h+='<div class="sechd">تقييمات المعمل هذا الشهر</div>';
  h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(labEvalDone>=labEvalReq?'#34C759':'#E5E5EA')+';padding:13px;margin-bottom:14px;">';
  h+='<div class="d-flex ai-center jc-space-between mb-8">'+
    '<div><div class="fs-14 fw-700">معمل حلا</div>'+
    '<div class="fs-11 c-text-3">مشرف: '+(labSup?labSup.name:'لم يُحدد')+'</div></div>'+
    '<div class="ta-center"><div style="font-size:20px;font-weight:800;color:'+lc+';">'+labEvalDone+'/'+labEvalReq+'</div>'+
    '<div style="font-size:12px;color:'+lc+';">'+(labEvalDone>=labEvalReq?'✓ مكتمل':labEvalDone>0?'جارٍ':'لم يبدأ')+'</div></div></div>';
  if(labEvals.length){
    var last=labEvals.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})[0];
    var pc=last.pct>=90?'#16A34A':last.pct>=70?'#D97706':'#DC2626';
    h+='<div class="d-flex ai-center gap-8 mb-4">'+
      '<div class="flex-1 h-5 bg-border r-3 of-hidden">'+
      '<div style="height:100%;width:'+last.pct+'%;background:'+pc+';border-radius:3px;"></div></div>'+
      '<span style="font-size:12px;font-weight:700;color:'+pc+';">'+last.pct+'% ('+last.grade+')</span></div>';
    h+='<div class="fs-10 c-text-3">آخر تقييم: '+rsD(last.date)+'</div>';
  }
  h+='</div>';
  // Lab employees
  var empEvalReq=settings.empEvalCount||1;
  h+='<div class="sechd">موظفو المعمل ('+labEmps.length+')</div>';
  if(!labEmps.length){
    h+='<div class="fs-12 c-text-3 p-10 bg-surface r-9">لا يوجد موظفون — من إدارة موظفي المعمل</div>';
  } else {
    labEmps.forEach(function(sub){
      var subEvals=(window._empEvals||[]).filter(function(e){return e.subId===sub.id&&e.evaluatorRole!=='quality'&&(e.date||'').startsWith(monthKey);});
      var done=subEvals.length;
      var ec=done>=empEvalReq?'#16A34A':done>0?'#D97706':'#C7C7CC';
      var last=subEvals.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})[0];
      h+='<div style="background:#fff;border-radius:11px;border:1px solid '+(done>=empEvalReq?'#34C759':'#E5E5EA')+';padding:11px;margin-bottom:8px;">';
      h+='<div class="d-flex ai-center jc-space-between">';
      h+='<div class="fs-13 fw-600">'+sub.name+'</div>';
      h+='<span style="font-size:16px;font-weight:800;color:'+ec+';">'+done+'/'+empEvalReq+'</span></div>';
      if(last)h+='<div class="fs-10 c-text-3 mt-4">آخر تقييم: '+rsD(last.date)+' — '+last.total+'/'+last.maxPts+'</div>';
      h+='</div>';
    });
  }
  body.innerHTML=h;
}

function adjLabSetting(key,delta){
  if(!window._labSettings)window._labSettings={evalCount:2,empEvalCount:1};
  window._labSettings[key]=Math.max(1,Math.min(8,(window._labSettings[key]||1)+delta));
  var el=document.getElementById(key==='evalCount'?'lab-eval-cnt':'lab-empemp-cnt');
  if(el)el.textContent=window._labSettings[key];
}

async function saveLabSup(){
  var sel=document.getElementById('lab-sup-sel');
  if(!sel||!sel.value){alert('الرجاء اختيار مشرف');return;}
  if(!window._labSettings)window._labSettings={evalCount:2,empEvalCount:1};
  window._labSettings.supId=sel.value;
  await saveLabSettingsToDb();
  var body=document.getElementById('lab-body');
  if(body)renderLabAdminPage(body);
}

async function saveLabSettings(){
  await saveLabSettingsToDb();
  var body=document.getElementById('lab-body');
  if(body)renderLabAdminPage(body);
}

async function saveLabSettingsToDb(){
  var s=window._labSettings||{evalCount:2,empEvalCount:1};
  var existing=await fbGet('labSettings');
  if(existing&&existing.length&&existing[0].id){
    await fbUp('labSettings',existing[0].id,s);
  } else {
    await fbAdd('labSettings',s);
  }
}

function openLabEmpMgmt(){
  var labEmps=subs.filter(function(s){return s.isLabEmp===true;});
  var others=subs.filter(function(s){return !s.isLabEmp;});
  var labList=labEmps.map(function(s){
    return '<div class="d-flex ai-center jc-space-between p-8-0 bdb-1-solid-border">'+
      '<div class="fs-13 fw-600">'+s.name+'</div>'+
      '<button data-sid="'+s.id+'" onclick="removeLabEmp(this)" class="p-4-10 bg-bad-soft c-bad bd-none r-6 fs-11 cur-pointer">إزالة</button>'+
      '</div>';
  }).join('');
  var otherOpts='<option value="">— اختيار موظف —</option>'+
    others.map(function(s){
      var sup=emps.find(function(e){return e.id===s.supervisorId;});
      return '<option value="'+s.id+'">'+s.name+(sup?' ('+sup.name+')':'')+'</option>';
    }).join('');
  showM('<div class="shtitle">موظفو المعمل</div>'+
    '<div class="maxh-220 ofy-auto bg-surface r-10 p-0-11 mb-12">'+
    (labList||'<div class="p-12 fs-12 c-text-3">لا يوجد موظفون بعد</div>')+
    '</div>'+
    '<div class="sechd">إضافة موظف للمعمل</div>'+
    '<select class="finp" id="lab-add-sub">'+otherOpts+'</select>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button>'+
    '<button class="fok" id="fok" onclick="addLabEmp()">إضافة</button></div>');
}

async function addLabEmp(){
  var subId=document.getElementById('lab-add-sub').value;
  if(!subId){alert('الرجاء اختيار موظف');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
  await fbUp('subEmployees',subId,{isLabEmp:true});
  var i=subs.findIndex(function(x){return x.id===subId;});
  if(i!==-1)subs[i].isLabEmp=true;
  closeM();
  var body=document.getElementById('lab-body');
  if(body)renderLabAdminPage(body);
}

async function removeLabEmp(el){
  var subId=el.getAttribute('data-sid');
  var sub=subs.find(function(s){return s.id===subId;});
  if(!sub||!confirm('إزالة '+sub.name+' من المعمل؟'))return;
  await fbUp('subEmployees',subId,{isLabEmp:false});
  var i=subs.findIndex(function(x){return x.id===subId;});
  if(i!==-1)subs[i].isLabEmp=false;
  closeM();
  var body=document.getElementById('lab-body');
  if(body)renderLabAdminPage(body);
}

// صفحة المعمل للمشرف
async function initSupLabPage(body){
  if(!window._labSettings)await loadLabSettings();
  var labSup=getLabSup();
  if(!labSup||!curUser||labSup.id!==curUser.id){
    body.innerHTML='<div class="empty-st"><div class="fs-40">'+ic('lab',0,1)+'</div>'+
      '<div class="fs-13 mt-10">هذه الصفحة لمشرف المعمل الحالي فقط</div></div>';
    return;
  }
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var res=await Promise.all([fbGet('branchEvals'),fbGet('empEvals'),fbGet('subEmployees')]);
  window._branchEvals=res[0]; window._empEvals=res[1]; subs=res[2];
  renderSupLabPage(body);
}

function renderSupLabPage(body){
  var settings=window._labSettings||{evalCount:2,empEvalCount:1};
  var labEmps=subs.filter(function(s){return s.isLabEmp===true;});
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var labEvals=(window._branchEvals||[]).filter(function(e){
    return e.formType==='lab_facility'&&(e.date||'').startsWith(monthKey);
  });
  var evalReq=settings.evalCount||2;
  var empEvalReq=settings.empEvalCount||1;
  var lc=labEvals.length>=evalReq?'#16A34A':labEvals.length>0?'#D97706':'#C7C7CC';
  var h='';
  // تقييم المعمل
  h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(labEvals.length>=evalReq?'#34C759':'#E5E5EA')+';padding:13px;margin-bottom:14px;">';
  h+='<div class="d-flex ai-center jc-space-between mb-10">'+
    '<div><div class="fs-15 fw-700">🏭 معمل حلا</div>'+
    '<div class="fs-11 c-text-3">مطلوب '+arC(evalReq,'تقييم')+' هذا الشهر</div></div>'+
    '<div style="font-size:20px;font-weight:800;color:'+lc+';">'+labEvals.length+'/'+evalReq+'</div></div>';
  if(labEvals.length){
    var last=labEvals.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})[0];
    var pc=last.pct>=90?'#16A34A':last.pct>=70?'#D97706':'#DC2626';
    h+='<div class="fs-11 c-text-3 mb-6">آخر تقييم: '+rsD(last.date)+' — '+last.pct+'% ('+last.grade+')</div>';
  }
  h+='<button onclick="openLabEval()" class="w-100p p-11 bg-navy c-fff bd-none r-9 fs-13 fw-600 cur-pointer">'+ic('list')+'تقييم المعمل</button>';
  h+='</div>';
  // موظفو المعمل
  h+='<div class="sechd">موظفو المعمل</div>';
  if(!labEmps.length){
    h+='<div class="fs-12 c-text-3 p-10">لا يوجد موظفون</div>';
  } else {
    labEmps.forEach(function(sub){
      var subEvals=(window._empEvals||[]).filter(function(e){return e.subId===sub.id&&e.evaluatorRole!=='quality'&&(e.date||'').startsWith(monthKey);});
      var done=subEvals.length;
      var ec=done>=empEvalReq?'#16A34A':done>0?'#D97706':'#C7C7CC';
      h+='<div style="background:#fff;border-radius:11px;border:1px solid '+(done>=empEvalReq?'#34C759':'#E5E5EA')+';padding:11px;margin-bottom:8px;">';
      h+='<div class="d-flex ai-center jc-space-between mb-8">'+
        '<div class="fs-13 fw-700">'+sub.name+'</div>'+
        '<span style="font-size:16px;font-weight:800;color:'+ec+';">'+done+'/'+empEvalReq+'</span></div>';
      h+='<button data-sid="'+sub.id+'" onclick="_openEvalSub(this)" class="w-100p p-9 bg-navy c-fff bd-none r-8 fs-12 fw-600 cur-pointer">'+ic('edit')+'تقييم الموظف</button>';
      h+='</div>';
    });
  }
  body.innerHTML=h;
}

// نموذج تقييم المعمل
var BFORM_LAB=[
  {sec:'عام',items:[
    'هل مصائد الحشرات تعمل؟','هل مصائد الحشرات نظيفة؟','هل توجد حشرات طائرة أو زاحفة؟',
    'هل جميع الطاولات سليمة؟','هل أعلى وأسفل ووسط الطاولات نظيف؟','هل جميع الطاولات والممرات نظيفة؟',
    'هل المكيفات تعمل بشكل جيد؟','هل جميع لمبات الكهرباء نظيفة وتعمل بكفاءة؟',
    'هل أصوات الموظفين منخفضة أثناء العمل؟','هل درجة حرارة الثلاجات أقل من 5 درجات؟',
    'هل يتم تسجيل عمليات الإنتاج والتحويل بشكل صحيح؟',
  ]},
  {sec:'المطبخ',items:[
    'هل الأرضية نظيفة باستمرار خلال العمل؟','هل الأرضية سليمة وخالية من التكسرات؟',
    'هل الجدران نظيفة وسليمة؟','هل السقف نظيف وسليم؟','هل يتم تخزين مواد على الأرض؟',
    'هل المداخن تعمل بكفاءة؟','هل سلال النفايات بعيدة عن الأغذية ومغطاة؟',
    'هل سلال النفايات تفتح بالقدم؟','هل جميع أسلاك الكهرباء مغطاة؟',
    'هل يتم الالتزام بغسيل المداخن كل شهر؟','هل يتم تخصيص مكان لأدوات النظافة؟',
    'هل أدوات التقطيع سليمة ولا يوجد بها كسور؟','هل السكاكين نظيفة؟',
    'هل الفرادة نظيفة ولا يوجد بها عجين؟','هل العجانة نظيفة ولا يوجد بها عجين؟',
    'هل يتم عمل المنتج وفقاً للوصفة؟','هل الفرن نظيف من الداخل؟','هل الفرن نظيف من الخارج؟',
    'هل درجة حرارة وحدات التجميد من -12 إلى -18 درجة؟','هل باب الفريزر والثلاجة سليم؟',
    'هل المواد في الفريزر مرتبة ومغطاة؟','هل الأرفف خالية من التقشير والصدأ؟',
    'هل يتم اتباع قاعدة ما يرد أولاً يصرف أولاً؟','هل يوجد تاريخ صلاحية على جميع المواد؟',
    'هل يتم الالتزام بعدم تكدس المواد؟','هل يتم الالتزام بقاعدة ما ينتهي أولاً يستخدم أولاً؟',
    'هل الثلاجة والفريزر نظيفان من الداخل والخارج؟','هل درجة الحرارة مناسبة للتخزين 22-25 درجة؟',
    'هل جميع المواد مغلقة بطريقة جيدة؟','هل هناك مواد فاسدة أو منتهية الصلاحية؟',
    'هل يتم الالتزام بعدم وضع المواد المستلمة على الأرض؟',
  ]},
  {sec:'منطقة الغسيل',items:[
    'هل الأرضية نظيفة وخالية من أي كسور؟','هل يوجد ماء ساخن في المغسلة؟',
    'هل الجدران والأسقف نظيفة وسليمة؟','هل الأواني نظيفة ومغسولة بشكل صحيح؟',
  ]},
  {sec:'العاملون والنظافة الشخصية',items:[
    'هل الموظفون ملتزمون بالزي الرسمي، وهو مرتب ونظيف؟',
    'هل جميع الموظفين ملتزمون بقص الأظافر والشعر؟',
    'هل الموظفون ملتزمون بوسائل السلامة الصحية؟',
    'هل جميع العاملين لهم شهادات صحية؟',
  ]},
];

function openLabEval(){
  var form=formSections('lab_facility');
  var total=form.reduce(function(s,sec){return s+sec.items.length;},0);
  var today=bizDate();
  var html='<div class="shtitle">تقييم معمل حلا</div>';
  html+='<div class="fs-11 c-text-3 ta-center mb-10">'+rsD(today)+' · '+arC(total,'بند')+'</div>';
  var itemIdx=0;
  form.forEach(function(sec){
    html+='<div class="bg-surface r-10 p-11 mb-10">';
    html+='<div class="fs-12 fw-700 c-brand mb-8">'+sec.sec+'</div>';
    sec.items.forEach(function(item){
      var id='lbi_'+itemIdx;
      html+='<div class="d-flex ai-center jc-space-between p-7-0 bdb-1-solid-border">';
      html+='<div class="fs-12 c-text flex-1 pl-8">'+item+'</div>';
      html+='<div class="d-flex gap-8 shrink-0">';
      html+='<label class="cur-pointer d-flex ai-center gap-3">'+
        '<input type="radio" name="'+id+'" value="1" onchange="updateLabEvalTotal()"/>'+
        '<span class="fs-12 c-ok fw-700">✓</span></label>';
      html+='<label class="cur-pointer d-flex ai-center gap-3">'+
        '<input type="radio" name="'+id+'" value="0" onchange="updateLabEvalTotal()"/>'+
        '<span class="fs-12 c-bad fw-700">✗</span></label>';
      html+='</div></div>';
      itemIdx++;
    });
    html+='</div>';
  });
  html+='<div class="pos-sticky bot-0 bg-surface p-10-0 bdt-1-solid-border mt-10">';
  html+='<div class="d-flex ai-center jc-space-between mb-8">';
  html+='<span class="fs-13 fw-600">البنود المطابقة</span>';
  html+='<span id="lab-eval-total" class="fs-20 fw-800 c-brand">0/'+total+'</span></div>';
  html+='<label class="flbl">ملاحظات</label>';
  html+='<textarea class="rsz-none h-50 finp" id="lab-eval-notes" rows="2" placeholder="أي ملاحظات..."></textarea>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveLabEval()">حفظ التقييم</button></div></div>';
  window._labEvalItemCount=itemIdx; window._labEvalTotal=total;
  showM(html);
}

function updateLabEvalTotal(){
  var count=window._labEvalItemCount||0,total=window._labEvalTotal||1,yes=0;
  for(var i=0;i<count;i++){var s=document.querySelector('input[name=lbi_'+i+']:checked');if(s&&s.value==='1')yes++;}
  var pct=Math.round(yes/total*100);
  var c=pct>=90?'#16A34A':pct>=70?'#D97706':pct>=50?'#F97316':'#DC2626';
  var el=document.getElementById('lab-eval-total');
  if(el){el.textContent=yes+'/'+total+' ('+pct+'%)';el.style.color=c;}
}

async function saveLabEval(){
  var count=window._labEvalItemCount||0,total=window._labEvalTotal||1;
  var scores=[],missing=0;
  for(var i=0;i<count;i++){var s=document.querySelector('input[name=lbi_'+i+']:checked');if(!s){missing++;scores.push(0);}else scores.push(parseInt(s.value));}
  if(missing>0&&!confirm('بنود لم تُقيَّم: '+missing+'. متابعة؟'))return;
  var yes=scores.filter(function(v){return v===1;}).length;
  var pct=Math.round(yes/total*100);
  var grade=pct>=90?'ممتاز':pct>=70?'جيد جداً':pct>=50?'جيد':pct>=30?'متوسط':'ضعيف';
  var notes=(document.getElementById('lab-eval-notes').value||'').trim();
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
  var data={supervisorId:curUser?curUser.id:'',supervisorName:curUser?curUser.name:'',
    branchIdx:-1,branchName:'معمل حلا',shift:'lab',
    date:bizDate(),savedAt:new Date().toISOString(),
    formType:'lab_facility',scores:scores,yes:yes,total:total,pct:pct,grade:grade,notes:notes};
  var res=await fbAdd('branchEvals',data);
  if(!window._branchEvals)window._branchEvals=[];
  window._branchEvals.push(Object.assign({id:res&&res.name?res.name.split('/').pop():''},data));
  closeM();
  var body=document.getElementById('sup-mod-body');
  if(body)renderSupLabPage(body);
  alert('✓ تم الحفظ: '+yes+'/'+total+' ('+grade+')');
}

function evalLabRating(emp, year, month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var settings=window._labSettings||{};
  var labSup=getLabSup();
  // فقط لمشرف المعمل
  if(!labSup||labSup.id!==emp.id)return{noData:true};
  var labEvals=(window._branchEvals||[]).filter(function(e){
    return e.formType==='lab_facility'&&(e.date||'').startsWith(monthKey);
  });
  var required=settings.evalCount||2;
  var done=labEvals.length;
  var pct=required>0?Math.min(100,Math.round(done/required*100)):0;
  // النقاط على إنجاز التقييم (الإجراء) وليس على نسبة المطابقة
  return{done:done,required:required,pct:pct,noData:false};
}


async function initAdminEmpRating(){
  var body=document.getElementById('emp-rating-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var res=await Promise.all([fbGet('empEvals'),fbGet('subEmployees')]);
  window._empEvals=res[0];
  subs=res[1];
  renderAdminEmpRating(body);
}

function renderAdminEmpRating(body){
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var evals=window._empEvals||[];
  var h='<div class="d-grid cols-1fr-1fr-1fr gap-8 mb-10">'+
    '<button onclick="adminAddSub()" class="p-9 bg-navy c-fff bd-none r-9 fs-12 fw-600 cur-pointer">+ موظف</button>'+
    '<button onclick="adminTransferSub()" class="p-9 bg-surface-2 c-text bd-none r-9 fs-12 fw-600 cur-pointer">↔ نقل</button>'+
    '<button onclick="openEvalSummary()" class="p-9 bg-ink c-fff bd-none r-9 fs-12 fw-600 cur-pointer">'+ic('chart')+'ملخص</button>'+
    '</div>';
  if(!subs.length){
    body.innerHTML=h+'<div class="empty-st"><div class="fs-36">'+ic('employees',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون فرعيون</div></div>';
    return;
  }
  var bySuper={};
  subs.filter(function(s){return !s.isLabEmp;}).forEach(function(s){
    var sid=s.supervisorId||'_none';
    if(!bySuper[sid])bySuper[sid]=[];
    bySuper[sid].push(s);
  });
  Object.keys(bySuper).forEach(function(sid){
    var sup=emps.find(function(e){return e.id===sid;});
    h+='<div class="sechd">'+(sup?sup.name:'غير معيّن')+'</div>';
    bySuper[sid].forEach(function(sub){
      var subEvals=evals.filter(function(e){return e.subId===sub.id&&e.evaluatorRole!=='quality'&&(e.date||'').startsWith(monthKey);}).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})[0];
      var required=sub.evalCount||0;
      var done=evals.filter(function(e){return e.subId===sub.id&&e.evaluatorRole!=='quality'&&(e.date||'').startsWith(monthKey);}).length;
      var color=required===0?'#8E8E93':done>=required?'#16A34A':done>0?'#D97706':'#C7C7CC';
      var lastEval=evals.filter(function(e){return e.subId===sub.id&&e.evaluatorRole!=='quality'&&(e.date||'').startsWith(monthKey);}).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})[0];
      h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(done>=required&&required>0?'#34C759':done>0?'#F59E0B':'#E5E5EA')+';padding:13px;margin-bottom:10px;">';
      h+='<div class="d-flex ai-center jc-space-between mb-6">';
      h+='<div class="flex-1"><div class="fs-14 fw-700">'+sub.name+'</div>';
      h+='<div class="fs-11 c-text-3">'+(sub.evalForm==='lab'?'🧪 نموذج معمل':'🏪 نموذج فرع')+(required>0?' · '+arC(required,'تقييم')+'/شهر':' · لم يُحدد')+'</div></div>';
      h+='<div class="d-flex ai-center gap-8">';
      h+='<div class="ta-center"><div style="font-size:18px;font-weight:800;color:'+color+';">'+done+(required>0?'/'+required:'')+'</div>';
      h+='<div style="font-size:12px;color:'+color+';">'+(required===0?'—':done>=required?'✓ مكتمل':done>0?'جارٍ':'لم يبدأ')+'</div></div>';
      h+='<button data-sid="'+sub.id+'" onclick="adminOpenEvalSettings(this)" class="p-6-10 bg-surface-2 bd-none r-8 fs-12 cur-pointer">'+ic('settings',0,1)+'</button>';
      h+='</div></div>';
      if(lastEval){
        var lc=lastEval.pct>=80?'#16A34A':lastEval.pct>=64?'#D97706':'#DC2626';
        h+='<div class="fs-10 c-text-3">آخر تقييم: '+rsD(lastEval.date)+' — <span style="color:'+lc+';font-weight:600;">'+lastEval.total+'/'+lastEval.maxPts+' ('+lastEval.grade+')</span></div>';
      }
      h+='</div>';
    });
  });
  body.innerHTML=h;
}

function renderAdminBranchEvals(body){
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var evals=window._branchEvals||[];
  var h='<div class="d-grid cols-repeat-3-1fr gap-6 mb-10">'+
    '<button onclick="adminAddBranch()" class="p-8 bg-navy c-fff bd-none r-9 fs-11 fw-600 cur-pointer">+ فرع</button>'+
    '<button onclick="adminTransferBranch()" class="p-8 bg-brand-soft c-brand bd-none r-9 fs-11 fw-600 cur-pointer">↔ نقل</button>'+
    '<button onclick="openBranchEvalSummary()" class="p-8 bg-ink c-fff bd-none r-9 fs-11 fw-600 cur-pointer">'+ic('chart')+'ملخص</button>'+
    '</div>';
  supEmps().forEach(function(emp){
    var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.name.includes('معمل')&&!b.isLabBranch;});
    if(!branches.length)return;
    h+='<div class="sechd">'+emp.name+'</div>';
    branches.forEach(function(b,i){if(_isOvCopy(b,emp))return; // نسخة رقابية مكررة
      var brEvals=evals.filter(function(e){return e.supervisorId===emp.id&&eBranchMatch(e,b&&b.branchId||'',i)&&(e.date||'').startsWith(monthKey);});
      var done=brEvals.length;
      var last=brEvals.sort(function(a,c){return (c.date||'').localeCompare(a.date||'');})[0];
      var reqM=b.reqMorning||0, reqE=b.reqEvening||0, req=reqM+reqE;
      var c=req>0?(done>=req?'#16A34A':done>0?'#D97706':'#C7C7CC'):'#8E8E93';
      h+='<div style="background:#fff;border-radius:10px;border:1px solid '+(done>0&&req>0&&done>=req?'#34C759':done>0?'#F59E0B':'#E5E5EA')+';padding:11px;margin-bottom:8px;">';
      h+='<div class="d-flex ai-center jc-space-between">';
      h+='<div class="flex-1"><div class="fs-13 fw-600">'+b.name+'</div>';
      h+='<div class="fs-10 c-text-3">'+(b.region||'')+
        (req>0?' · ☀️ '+(b.reqMorning||0)+' 🌙 '+(b.reqEvening||0)+'/شهر':' · لم يُحدد الهدف')+
      '</div></div>';
      h+='<div class="d-flex ai-center gap-8">';
      h+='<div style="font-size:15px;font-weight:800;color:'+c+';">'+done+(req>0?'/'+req:'')+'</div>';
      h+='<button data-eid="'+emp.id+'" data-bidx="'+i+'" onclick="openBranchEvalTarget(this)" class="p-5-9 bg-surface-2 bd-none r-7 fs-12 cur-pointer">'+ic('settings',0,1)+'</button>';
      h+='</div></div>';
      if(last){
        var lc=last.pct>=90?'#16A34A':last.pct>=70?'#D97706':'#DC2626';
        h+='<div class="d-flex ai-center gap-8 mt-6">'+
          '<div class="flex-1 h-4 bg-border r-3 of-hidden">'+
          '<div style="height:100%;width:'+last.pct+'%;background:'+lc+';border-radius:3px;"></div></div>'+
          '<span style="font-size:12px;color:'+lc+';font-weight:700;">'+last.pct+'% ('+last.grade+')</span>'+
          '<span class="fs-10 c-text-3">'+(last.shift==='morning'?'☀️':'🌙')+'</span></div>';
      }
      h+='</div>';
    });
  });
  body.innerHTML=h||'<div class="empty-st"><div class="fs-36">'+ic('branch',0,1)+'</div><div class="fs-13 mt-10">لا توجد فروع</div></div>';
}

// ══════════════════════════════════════════
// نظام المستودع
// ══════════════════════════════════════════

var BFORM_WAREHOUSE=[
  {sec:'مستودع المواد الغذائية',items:[
    'هل المواد أو المنتجات في المستودع مرتبة بشكل جيد؟',
    'هل الأرفف خالية من التقشير والصدأ؟',
    'هل الأرضية سليمة وخالية من التكسرات؟',
    'هل يتم اتباع قاعدة ما يرد أولاً يصرف أولاً؟',
    'هل يوجد تاريخ صلاحية ساري المفعول على جميع المواد والمنتجات؟',
    'هل توجد إضاءة جيدة داخل المستودع؟',
    'هل يتم الالتزام بعدم التخزين على الأرضية؟',
    'هل يتم الالتزام بعدم تكدس المواد داخل الوحدة؟',
    'هل يتم الالتزام بقاعدة ما ينتهي أولاً يستخدم أولاً؟',
    'هل المستودع نظيف؟',
    'فحص عشوائي لـ 3 مواد مخزون (ذكر المواد في الملاحظات)',
  ]},
  {sec:'المستودع الجاف',items:[
    'هل درجة الحرارة مناسبة للتخزين بين 22 و25 درجة مئوية؟',
    'هل المواد المخزنة مرفوعة عن الأرض؟',
    'هل يتم الالتزام بقاعدة ما يدخل أولاً يخرج أولاً (FIFO)؟',
    'هل جميع المواد مغلقة بطريقة جيدة؟',
    'هل الأرضية نظيفة وخالية من الكسور؟',
    'هل الجدران والأسقف نظيفة وخالية من الفتحات؟',
    'هل توجد حشرات طائرة أو زاحفة؟',
    'هل باب المستودع يغلق بشكل جيد؟',
    'هل هناك مواد تالفة أو منتهية الصلاحية؟',
    'هل توجد أي كراتين فارغة مرمية داخل المستودع؟',
    'هل الأغراض مرتبة بشكل صحيح وكل صنف على حدة؟',
    'هل الأرضية نظيفة؟',
    'فحص عشوائي لـ 3 مواد مخزون (ذكر المواد في الملاحظات)',
  ]},
  {sec:'نقل المواد',items:[
    'هل سيارة نقل المواد نظيفة؟',
    'هل يتم تشغيل ثلاجة سيارة النقل المبردة أثناء نقل الأغراض؟',
  ]},
];

async function loadWarehouseSettings(){
  try{
    var r=await fbGet('warehouseSettings');
    if(r&&r.length)window._warehouseSettings=r[0];
    else window._warehouseSettings={supId:'',evalCount:1};
  }catch(e){window._warehouseSettings={supId:'',evalCount:1};}
  return window._warehouseSettings;
}

// المسؤول عن تقرير المستودع ثابت: قسم الحسابات (مديره، وإلا أول شخص فيه). ما ينختار من الشاشة
function getWarehouseSup(){
  var d=orgAccDept();if(!d)return null;
  var P=(emps||[]).filter(function(e){return !e.deleted&&e.userType===d.id;});
  return P.find(function(e){return e.deptHead===true;})||P[0]||null;
}
function warehouseMine(){var d=orgAccDept();return !!(d&&curUser&&curUser.userType===d.id);}


// ── تقييم الفروع (إنجاز التقييم = الإجراء) ──
// قائمة فروع المشرف كما تظهر في صفحة تقييم الفروع (ترتيبها هو branchIdx المحفوظ في التقييم)
function _nonLabBranches(emp){return (emp&&emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&(b.name||'').indexOf('معمل')===-1;});}
function _validId(x){return typeof x==='string'&&x!==''&&x!=='undefined'&&x!=='null';}
// مطابقة تقييم بفرع: بالمعرّف أولاً، ثم بترتيب الفرع في صفحة التقييم (كما تحسبه صفحة المشرف)، ثم بالاسم
function _evalMatchesBranch(e,b){
  if(_validId(e.branchId)&&_validId(b.branchId))return e.branchId===b.branchId;
  if(b._evIdx!==undefined&&b._evIdx>=0&&e.branchIdx!==undefined&&e.branchIdx!==''&&parseInt(e.branchIdx)>=0)return parseInt(e.branchIdx)===b._evIdx;
  if(e.branchName&&b.name)return e.branchName===b.name;
  return false;
}
// تقييم الفروع: لكل فرع على حدة، بنسبة أيام ملكية الفرع في الشهر (النقل + startDate)
function evalBranchRating(emp, year, month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var first=new Date(year,month,1),last=new Date(year,month+1,0),dim=last.getDate();
  var evList=_nonLabBranches(emp);
  var branches=getBranchesForEmp(emp,first,last).filter(function(b){
    if(b.isLabBranch||(b.name||'').indexOf('معمل')!==-1)return false;
    if(!branchPerm(b,'primary','branch_eval'))return false;
    return (b.reqMorning||0)+(b.reqEvening||0)>0;
  }).map(function(b){
    var k=evList.findIndex(function(x){return (_validId(b.branchId)&&x.branchId===b.branchId)||(!_validId(b.branchId)&&x.name===b.name);});
    return Object.assign(b,{_evIdx:b._historical?-1:k});
  });
  if(!branches.length)return{noData:true};
  var evals=(window._branchEvals||[]).filter(function(e){
    return e.supervisorId===emp.id&&e.formType!=='lab_facility'&&e.formType!=='quality_branch'&&(e.date||'').indexOf(monthKey)===0;
  });
  var totalReq=0,done=0,rows=[];
  branches.forEach(function(b){
    var f=Math.min(1,b._days.length/dim);
    var full=(b.reqMorning||0)+(b.reqEvening||0);
    var req=f>=1?full:Math.max(1,Math.round(full*f)); // بنسبة أيام الملكية، وتقييم واحد على الأقل
    var own={};b._days.forEach(function(d){own[d]=1;});
    var be=evals.filter(function(e){return own[e.date]&&_evalMatchesBranch(e,b);});
    var d=Math.min(be.length,req); // تقييمات فرع لا تُغطي فرعاً آخر
    totalReq+=req;done+=d;
    rows.push({name:b.name,branchId:b.branchId||'',required:req,done:d,count:be.length,historical:!!b._historical});
  });
  var pct=totalReq>0?Math.min(100,Math.round(done/totalReq*100)):0;
  return{done:done,required:totalReq,pct:pct,rows:rows,noData:false};
}

// ── نقل الموظفين الفرعيين عبر الزمن (subTransferLog) ──
function _subLog(subId){
  return (window._subTransferLog||[]).filter(function(t){return t&&t.subId===subId&&t.date;})
    .sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:(a.ts||0)-(b.ts||0);});
}
function subOwnerOn(sub,ds){
  var lg=_subLog(sub.id);
  if(!lg.length||ds>=lg[lg.length-1].date)return sub.supervisorId||'';
  var o=lg[0].fromSupId||'';
  for(var i=0;i<lg.length;i++){if(lg[i].date<=ds)o=lg[i].toSupId||'';}
  return o;
}
// ── تقييم الموظفين (إنجاز التقييم = الإجراء) ──
// • الموظف يُحتسب للمشرف الذي كان عنده نصف الشهر أو أكثر، أو الذي قيّمه فعلاً في الشهر.
// • الموظف الذي كانت له إجازة خلال الشهر لا يُطلب تقييمه (إن قُيّم يُحتسب).
function evalEmpRating(emp, year, month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var first=fmtDate(new Date(year,month,1)),last=new Date(year,month+1,0),lastS=fmtDate(last),dim=last.getDate();
  var empEvalReq=(emp.empEvalCount)||1;
  var totalReq=0,totalDone=0,rows=[],any=false;
  fxSubs(lastS).forEach(function(sub){
    if(sub.isLabEmp)return;
    var owned=0;
    for(var k=1;k<=dim;k++){if(subOwnerOn(sub,monthKey+'-'+String(k).padStart(2,'0'))===emp.id)owned++;}
    if(!owned)return;
    any=true;
    var done=(window._empEvals||[]).filter(function(e){
      if(e.subId!==sub.id||(e.date||'').indexOf(monthKey)!==0)return false;
      return e.supervisorId?e.supervisorId===emp.id:subOwnerOn(sub,e.date)===emp.id;
    }).length;
    var onLeave=leaveOverlapsRange(sub,first,lastS);
    var required=done>0||(!onLeave&&owned*2>=dim);
    rows.push({subId:sub.id,name:sub.name,ownedDays:owned,onLeave:onLeave,required:required,done:Math.min(done,empEvalReq)});
    if(!required)return;
    totalReq+=empEvalReq;totalDone+=Math.min(done,empEvalReq);
  });
  if(!any||!totalReq)return{noSubs:true,rows:rows};
  var pct=totalReq>0?Math.min(100,Math.round(totalDone/totalReq*100)):0;
  return{done:totalDone,required:totalReq,pct:pct,rows:rows,noSubs:false};
}


function evalWarehouseRating(emp, year, month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var wSup=getWarehouseSup();
  if(!wSup||wSup.id!==emp.id)return{noData:true};
  var evals=(window._warehouseEvals||[]).filter(function(e){return (e.date||'').startsWith(monthKey);});
  var req=window._warehouseSettings?window._warehouseSettings.evalCount||1:1;
  var done=Math.min(evals.length,req);
  // النقاط على الإنجاز (رفع التقرير) وليس على نسبة المطابقة
  var pct=req>0?Math.min(100,Math.round(done/req*100)):0;
  return{done:done,required:req,pct:pct,noData:false};
}

// ══════════════════════════════════════════
// نظام السكن
// ══════════════════════════════════════════

var HOUSING_FORM=[
  'نظافة غرفة العمال',
  'عدم وجود حشرات أو قوارض',
  'الإضاءة',
  'التكييف',
  'سخان الماء',
  'وجود أدوات المطبخ وعملها (غاز – ثلاجة)',
  'وجود الأسرّة والإسفنج والبطانية والمخدات',
];


// ── بنود تقييم الفروع ──
function _beCats(){return formSections(isQualityUser()?'q_branch_eval':'branch_eval').map(function(x){return{cat:x.sec,items:x.items};});}

function _branchEvalBtn(el){
  var idx=parseInt(el.getAttribute('data-bidx'));
  var bid=el.getAttribute('data-bid')||'';
  var emp=curUser;
  // نفس قائمة صفحة التقييم (بدون فروع المعمل) — كان الاختلاف يحفظ التقييم باسم فرع مجاور
  var branches=_nonLabBranches(emp);
  var b=(bid?branches.find(function(x){return x.branchId===bid;}):null)||branches[idx];
  if(!b)return;
  openBranchEvalForm(branches.indexOf(b),b.branchId||'',b.name);
}

function openBranchEvalForm(branchIdx,branchId,branchName,fromVisit){
  window._beFromVisit=!!fromVisit;
  window._beBranchIdx=branchIdx;
  window._beBranchId=branchId||'';
  window._beBranchName=branchName;
  var today=bizDate();
  var totalItems=0;
  _beCats().forEach(function(cat){totalItems+=cat.items.length;});
  var html='<div class="shtitle">تقييم فرع — '+branchName+'</div>';
  if(isQualityUser()){
    html+=UI.note('كل زيارة للفرع = تقييم. حفظ التقييم يسجّل الزيارة تلقائياً بالتاريخ والوردية نفسيهما.','info','info');
    html+='<label class="flbl">تاريخ الزيارة</label><input class="finp" id="be-date" type="date" value="'+today+'" max="'+today+'"/>';
  } else html+='<div class="fs-11 c-text-3 ta-center mb-8">'+rsD(today)+'</div>';
  html+='<div class="mb-10">';
  html+='<label class="flbl">الوردية</label>';
  html+='<div class="d-flex gap-8 mb-12">';
  html+='<button id="sh-m" onclick="setShift(\'morning\')" class="flex-1 p-9 bg-f59e0b c-fff bd-none r-9 fs-13 fw-700 cur-pointer">'+ic('sun')+'صباحي</button>';
  html+='<button id="sh-e" onclick="setShift(\'evening\')" class="flex-1 p-9 bg-surface-2 c-text-2 bd-none r-9 fs-13 fw-600 cur-pointer">'+ic('moon')+'مسائي</button>';
  html+='</div>';
  window._beShift='morning';
  var itemIdx=0;
  _beCats().forEach(function(cat,ci){
    html+='<div class="bg-surface r-10 p-10 mb-10">';
    html+='<div class="fs-12 fw-700 c-brand mb-8">'+cat.cat+'</div>';
    cat.items.forEach(function(item){
      var id='bei_'+itemIdx;
      html+='<div class="d-flex ai-center jc-space-between p-7-0 bdb-1-solid-border">';
      html+='<div class="fs-12 flex-1 pl-8">'+item+'</div>';
      html+='<div class="d-flex gap-8 shrink-0">';
      html+='<label class="cur-pointer d-flex ai-center gap-2"><input type="radio" name="'+id+'" value="1" onchange="updateBETotal()"/><span class="c-ok fw-700 fs-13">✓</span></label>';
      html+='<label class="cur-pointer d-flex ai-center gap-2"><input type="radio" name="'+id+'" value="0" onchange="updateBETotal()"/><span class="c-bad fw-700 fs-13">✗</span></label>';
      html+='</div></div>';
      itemIdx++;
    });
    html+='</div>';
  });
  html+='</div>';
  html+='<div class="pos-sticky bot-0 bg-surface p-10-0 bdt-1-solid-border">';
  html+='<div class="d-flex ai-center jc-space-between mb-8">';
  html+='<span class="fs-13 fw-600">المجموع</span>';
  html+='<span id="be-total" class="fs-20 fw-800 c-brand">0/'+totalItems+'</span></div>';
  html+='<label class="flbl">ملاحظات</label>';
  html+='<textarea class="rsz-none h-52 finp" id="be-notes" rows="2" placeholder="أي ملاحظات..."></textarea>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveBranchEvalForm()">حفظ التقييم</button></div></div>';
  window._beTotalItems=totalItems;
  window._beItemCount=itemIdx;
  showM(html);
}

function setShift(s){
  window._beShift=s;
  var m=document.getElementById('sh-m'),e=document.getElementById('sh-e');
  if(!m||!e)return;
  if(s==='morning'){m.style.background='#F59E0B';m.style.color='#fff';e.style.background='#F2F2F7';e.style.color='#636366';}
  else{e.style.background='#1F5A96';e.style.color='#fff';m.style.background='#F2F2F7';m.style.color='#636366';}
}

function updateBETotal(){
  var count=window._beItemCount||0,yes=0;
  for(var i=0;i<count;i++){var s=document.querySelector('input[name=bei_'+i+']:checked');if(s&&s.value==='1')yes++;}
  var total=window._beTotalItems||count;
  var pct=Math.round(yes/total*100);
  var c=pct>=90?'#16A34A':pct>=70?'#D97706':pct>=50?'#F97316':'#DC2626';
  var el=document.getElementById('be-total');
  if(el){el.textContent=yes+'/'+total+' ('+pct+'%)';el.style.color=c;}
}

async function saveBranchEvalForm(){
  var count=window._beItemCount||0;
  var scores=[],missing=0;
  for(var i=0;i<count;i++){var s=document.querySelector('input[name=bei_'+i+']:checked');if(!s){missing++;scores.push(-1);}else scores.push(parseInt(s.value));}
  if(missing>0&&!confirm('بنود لم تُقيَّم: '+missing+'. متابعة؟'))return;
  var yes=scores.filter(function(v){return v===1;}).length;
  var total=window._beTotalItems||count;
  var pct=Math.round(yes/total*100);
  var grade=pct>=90?'ممتاز':pct>=70?'جيد جداً':pct>=50?'جيد':pct>=30?'متوسط':'ضعيف';
  var notes=(document.getElementById('be-notes').value||'').trim();
  var _bd=document.getElementById('be-date'),evDate=(_bd&&_bd.value)||bizDate();
  if(evDate>bizDate()){alert('لا يمكن اختيار تاريخ في المستقبل');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
  var data={
    supervisorId:curUser?curUser.id:'',supervisorName:curUser?curUser.name:'',
    branchIdx:window._beBranchIdx,branchId:window._beBranchId,branchName:window._beBranchName,
    shift:window._beShift||'morning',
    date:evDate,savedAt:new Date().toISOString(),
    formType:isQualityUser()?'quality_branch':'branch_eval',scores:scores,yes:yes,total:total,pct:pct,grade:grade,notes:notes,
    itemLabels:[].concat.apply([],_beCats().map(function(c){return c.items;}))
  };
  var res=await fbAdd('branchEvals',data);
  var newId=res&&res.name?res.name.split('/').pop():'';
  data.id=newId;
  if(!window._branchEvals)window._branchEvals=[];
  window._branchEvals.push(data);
  // مدير الجودة: التقييم يُسجَّل كزيارة للفرع
  if(isQualityUser()&&data.branchId){
    var vd={empId:curUser.id,branchIdx:-1,branchId:data.branchId,time:data.shift,note:'تقييم الفرع: '+yes+'/'+total+' ('+grade+')'+(notes?' — '+notes:''),
      date:evDate,weekKey:getWeekKeyForDate(evDate),createdAt:new Date().toISOString(),evalId:newId};
    try{var vr=await fbAdd('visits2',vd);var vid=vr&&vr.name?vr.name.split('/').pop():'';if(vid)data.visitId=vid;visitsList.push(Object.assign({id:vid||'v'+Date.now()},vd));}
    catch(e){alert('تم حفظ التقييم لكن تعذّر تسجيل الزيارة: '+(e.message||''));}
  }
  // الإضافة 2: كل بند ما نجح يفتح مهمة تصحيح لمشرف الفرع
  var corN=0;if(newId&&typeof corCreateFromEval==='function'){try{corN=await corCreateFromEval(data);}catch(e){console.warn('corrective',e);}}
  // ── حفظ PDF ──
  var pdfData=buildBranchEvalPDF(data);
  await savePDFRecord('branchEvalPDFs',pdfData);
  closeM();
  var body=document.getElementById('sup-mod-body');
  if(body){if(isQualityUser()){if(window._beFromVisit)renderSupVisitsPage(body,window._supPeriodKey);else renderQBranchPage(body);}else renderBranchEvalsList(body);}
  alert('✓ تم الحفظ: '+window._beBranchName+'\n'+yes+'/'+total+' ('+grade+')'+(corN?'\nمهام تصحيح فُتحت لمشرف الفرع (تُغلق بصورة إثبات): '+corN:''));
  if(corN&&typeof tkHomeAlert==='function')tkHomeAlert();
}

// ══════════════════════════════════════════════════════════
// نظام PDF العام
// ══════════════════════════════════════════════════════════

function buildBranchEvalPDF(data){
  var items=[]; var idx=0;
  _beCats().forEach(function(cat){
    cat.items.forEach(function(item){
      items.push({label:item,cat:cat.cat,val:data.scores[idx]||0});idx++;
    });
  });
  return{
    type:'branch_eval',title:'تقييم فرع — '+data.branchName,
    date:data.date,shift:data.shift==='morning'?'☀️ صباحي':'🌙 مسائي',
    supervisor:data.supervisorName,branch:data.branchName,
    yes:data.yes,total:data.total,pct:data.pct,grade:data.grade,
    notes:data.notes,items:items,savedAt:data.savedAt
  };
}

function buildEmpEvalPDF(data){
  return{
    type:'emp_eval',title:'تقييم موظف — '+(data.subName||''),
    date:data.date,supervisor:data.supervisorName,
    subName:data.subName,role:data.role||'',
    total:data.total,maxPts:data.maxPts,pct:data.pct||0,grade:data.grade,
    notes:data.notes||'',scores:data.scores||[],savedAt:data.savedAt
  };
}

function buildWarehouseEvalPDF(data){
  return{
    type:'warehouse_eval',title:'تقرير المستودع',
    date:data.date,supervisor:data.supervisorName,branch:data.branchName||'',
    yes:data.yes,total:data.total,pct:data.pct,grade:data.grade,
    notes:data.notes||'',savedAt:data.savedAt
  };
}

function buildHousingEvalPDF(data){
  return{
    type:'housing_eval',title:'تقرير سكن — '+data.branchName,
    date:data.date,supervisor:data.supervisorName,branch:data.branchName,
    yes:data.yes,total:data.total,pct:data.pct,grade:data.grade,
    notes:data.notes||'',items:formItems('housing').map(function(f,i){return{label:f,val:data.scores?data.scores[i]:0};}),
    savedAt:data.savedAt
  };
}

async function savePDFRecord(collection,pdfData){
  try{await fbAdd(collection,pdfData);return true;}catch(e){console.warn('PDF save error:',e);return false;}
}
