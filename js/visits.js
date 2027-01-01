// ── HOME (SUPER) ──
function renderVisits(){
  var body=document.getElementById('visits-body');if(!body)return;
  // Show pending requests
  var banner=document.getElementById('visits-req-banner');
  if(banner){
    var pending=(window._exemptRequests||[]).filter(function(r){return r.status==='pending';});
    if(pending.length){
      var bh='<div class="bg-warn-soft r-11 bd-1_5-solid-warn p-12 mb-12">';
      bh+='<div class="fs-13 fw-700 c-warn mb-8">'+ic('zap')+'طلبات إعفاء ('+pending.length+')</div>';
      pending.forEach(function(r){
        var emp=emps.find(function(e){return e.id===r.empId;})||{name:'—'};
        var rid=r._docId||r.id||'';
        bh+='<div class="bg-surface r-9 p-9 mb-7" data-docid="'+rid+'">';
        bh+='<div class="fs-12 fw-700 mb-3">'+emp.name+' · '+rsD(r.date)+'</div>';
        bh+='<div class="fs-11 c-text-2 mb-7">'+r.reason+'</div>';
        bh+='<div class="d-flex gap-6">';
        bh+='<button onclick="xApproveById(this)" class="flex-1 p-7 bg-ok-soft c-ok bd-none r-7 fs-11 fw-700 cur-pointer">✓ موافقة</button>';
        bh+='<button onclick="xRejectById(this)" class="flex-1 p-7 bg-bad-soft c-bad bd-none r-7 fs-11 fw-700 cur-pointer">✗ رفض</button>';
        bh+='</div></div>';
      });
      bh+='</div>';
      banner.innerHTML=bh;
    } else {
      banner.innerHTML='';
    }
  }
  var sel=document.getElementById('visits-emp-sel');if(!sel)return;
  var empId=sel.value;
  if(!empId){body.innerHTML='<div class="load-st">الرجاء اختيار موظف</div>';return;}
  var emp=emps.find(function(e){return e.id===empId;});
  if(!emp){body.innerHTML='<div class="load-st">الرجاء اختيار موظف</div>';return;}
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name;});
  var curP=periodOf(bizDate());
  var P=window._adminVisitPeriod?periodFromKey(window._adminVisitPeriod):curP;
  var week=P.wk; // مفتاح السبت (للإعفاءات)
  window._adminCurrentWeek=week;
  var wkSat=new Date(P.start),wkFri=new Date(P.end);
  var _pShare=Math.min(1,P.days/7);
  var weekVisits=visitsList.filter(function(v){
    if(v.empId!==empId)return false;
    var vd=new Date((v.date||'')+'T00:00:00');
    return vd>=wkSat&&vd<=wkFri;
  });
  // نفس حساب التقييم الشهري: ملكية الفروع + startDate + الإعفاء (كل يوم = 1/6 من الهدف)
  var _vc=calcVisitsRange(emp,wkSat,wkFri,week);
  var done=_vc.counted,weekTarget_calc=_vc.target;
  var effectiveTarget=weekTarget_calc||1;
  var exemptDaysArr=xGetDays(empId,week);
  var exemptCredit=_vc.exemptCredit;
  var effectiveDone=_vc.effectiveDone;
  var pct=weekTarget_calc?_vc.pct:0;
  var pctColor=pct>=100?'#34C759':pct>=50?'#FF9500':'#003B72';
  window._supEmpId=emp.id;window._supWeekKey=week;
  var h=periodSelectorHtml(P.key,'changeAdminVisitWeek','shiftAdminVisitWeek')+'<div class="bg-surface r-13 bd-1-solid-border p-15 mb-14">'+
    '<div class="d-flex ai-center jc-space-between mb-9">'+
    '<div><div class="fs-13 fw-600">'+(P.key===curP.key?'هذا الأسبوع':'أسبوع سابق')+'</div>'+
    '<div class="fs-11 c-text-3">'+periodLabel(P)+'</div></div>'+
    '<div class="ta-center"><div style="font-size:22px;font-weight:700;color:'+pctColor+';">'+effectiveDone+'/'+(weekTarget_calc||effectiveTarget)+'</div>'+
    '<div class="fs-10 c-text-3">'+(exemptCredit?arC(done,'زيارة')+' + '+exemptCredit+' إعفاء':'زيارة')+'</div></div></div>'+
    '<div class="h-7 bg-surface-2 r-4 of-hidden">'+
    '<div style="height:100%;width:'+pct+'%;background:'+pctColor+';border-radius:4px;"></div></div>'+
    '<div class="d-flex jc-space-between mt-5">'+
    '<span class="fs-10 c-text-3">'+pct+'%'+(exemptDaysArr.length?' · ⚡ '+'أيام الإعفاء: '+exemptDaysArr.length:'')+'</span>'+
    '<div class="d-flex gap-6">'+'<button onclick="openAdminExemption(this)" data-empid="'+empId+'" data-wk="'+week+'" class="fs-10 c-warn bg-warn-soft bd-none r-6 p-3-8 cur-pointer">'+ic('zap')+'إعفاء</button>'+'<button onclick="openVisitSettings(\''+empId+'\')" class="fs-10 c-brand bg-none bd-none cur-pointer">'+ic('settings')+'إعداد</button>'+'</div>'+
    '</div></div>';
  if(!branches.length&&!getOversightBranches(emp,wkSat,wkFri).length){
    h+='<div class="empty-st"><div class="fs-36">'+ic('visits',0,1)+'</div><div class="fs-13 mt-10">لا توجد فروع<br>زر إعداد '+ic('settings')+'</div></div>';
    body.innerHTML=h;return;
  }
  if(branches.length)h+='<div class="sechd">الفروع</div>';
  h+='<div class="d-grid cols-1fr-1fr gap-10 mb-14">';
  branches.forEach(function(b,i){
    var brV=weekVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var mV=brV.filter(function(v){return v.time==='morning';}).length;
    var eV=brV.filter(function(v){return v.time==='evening';}).length;
    var tM=b.targetMorning||0; var tE=b.targetEvening||0; // هدف الدوام الأسبوعي، وهدف الفرع في الجزء بنسبة أيامه
    var bTarget=Math.round((tM+tE)*_pShare+1e-9)||1;
    var _sc=_shiftCounted(mV,eV,tM,tE),counted=Math.min(_sc.m+_sc.e,bTarget);
    var bPct=Math.min(100,Math.round(counted/bTarget*100));
    var bColor=bPct>=100?'#34C759':counted>0?'#FF9500':'#C7C7CC';
    var isMonthly=b.monthlyTarget>0;
    h+='<div style="background:'+(counted>0?'#F5FFF7':'#fff')+';border-radius:12px;border:1.5px solid '+(bPct>=100?'#34C759':counted>0?'#FF9500':'#E5E5EA')+';padding:12px;cursor:pointer;" data-bidx="'+i+'" data-bid="'+(b.branchId||'')+'" data-empid="'+empId+'" onclick="handleAdminBranchClick(this)">'+
      '<div class="fs-12 fw-600 c-text mb-2">'+b.name+'</div>'+
      (b.region?'<div class="fs-10 c-text-3 mb-3">'+b.region+'</div>':'')+
      (isMonthly?'<div class="fs-9 c-warn bg-warn-soft r-4 p-1-5 d-inline-block mb-3">شهري: '+b.monthlyTarget+'</div>':
      '<div class="d-flex gap-5 mb-3">'+
      '<span class="fs-10 bg-warn-soft c-warn p-1-5 r-4">'+ic('sun')+_sc.m+'/'+tM+'</span>'+
      '<span class="fs-10 bg-brand-soft c-brand p-1-5 r-4">'+ic('moon')+_sc.e+'/'+tE+'</span>'+
      (mV+eV>_sc.m+_sc.e?'<span class="fs-9 c-text-3">+'+(mV+eV-_sc.m-_sc.e)+'</span>':'')+
      '</div>')+
      '<div style="font-size:12px;font-weight:600;color:'+bColor+';">'+(bPct>=100?'✓ مكتمل':counted+'/'+bTarget)+'</div>'+
      '</div>';
  });
  h+='</div>';
  h+=ovBranchesSectionHtml(emp,wkSat,wkFri,curRole==='super');
  if(weekVisits.length){
    h+='<div class="sechd">سجل الأسبوع</div>';
    weekVisits.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'');}).forEach(function(v){
      var b=branches.find(function(br){return br&&((v.branchId&&br.branchId===v.branchId)||(br.branchId===undefined&&parseInt(v.branchIdx)>=0));})||branches[parseInt(v.branchIdx)];
      h+='<div class="bg-surface r-10 bd-1-solid-border p-10-12 mb-8 d-flex ai-flex-start gap-9">'+
        '<div class="fs-18">'+(v.time==='morning'?'☀️':'🌙')+'</div>'+
        '<div class="flex-1"><div class="fs-13 fw-600">'+(b?b.name:_branchNameById(v.branchId))+'</div>'+
        '<div class="fs-11 c-text-3">'+(v.time==='morning'?'صباحي':'مسائي')+' · '+rsD(v.date)+'</div>'+
        (v.note?'<div class="fs-11 c-brand mt-2">'+v.note+'</div>':'')+
        '</div>'+
        '<div class="d-flex fd-column gap-4">'+
        (b?'<button onclick="admEditVisitDay(this)" data-empid="'+empId+'" data-bidx="'+branches.indexOf(b)+'" data-bid="'+(b.branchId||'')+'" data-date="'+v.date+'" class="fs-10 c-brand p-3-8 bg-brand-tint bd-none r-5 cur-pointer">تعديل</button>':'')+
        '<button onclick="delVisit(\''+v.id+'\')" class="fs-10 c-bad p-3-8 bg-bad-soft bd-none r-5 cur-pointer">حذف</button></div>'+
        '</div>';
    });
  }
  body.innerHTML=h;
}

async function delVisit(id){
  if(!confirm('حذف هذه الزيارة؟'))return;
  await fbDel('visits2',id);
  visitsList=visitsList.filter(function(x){return x.id!==id;});
  renderVisits();
}


function toggleAcc(id){
  var el=document.getElementById(id);
  var arr=document.getElementById('arr-'+id);
  if(!el)return;
  var open=el.style.display==='none';
  el.style.display=open?'block':'none';
  if(arr)arr.style.transform=open?'rotate(180deg)':'';
}

// event delegation for sup accordion headers
document.addEventListener('click',function(e){
  var hd=e.target.closest('.sup-acc-hd');
  if(hd){toggleAcc(hd.getAttribute('data-aid'));return;}
  var wh=e.target.closest('.wk-acc-hd');
  if(wh){toggleAcc(wh.getAttribute('data-wid'));}
});
function changeSupWeek(wk){
  var body=_supVisitsBody();
  if(body) renderSupVisitsPage(body,wk);
}

function _secDetailsHtml(sec,emp,year,month){
  var h='';
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var sc=sec.pct>=90?'#16A34A':sec.pct>=70?'#D97706':sec.pct>=50?'#F97316':'#DC2626';

  if(sec.label==='الزيارات الأسبوعية'){
    var ve=evalVisits(emp,year,month);
    ve.weeks.forEach(function(wk){
      var wc=wk.pct>=90?'#16A34A':wk.pct>=70?'#D97706':wk.pct>=50?'#F97316':'#DC2626';
      h+='<div class="d-flex jc-space-between fs-10 p-2-0 bdb-1-dotted-border">';
      h+='<span class="c-text-2">'+rsD(wk.start)+' ← '+rsD(wk.end)+'</span>';
      h+='<span style="font-weight:700;color:'+wc+';">'+wk.actual+'/'+wk.target+' ('+wk.pct+'%)</span>';
      h+='</div>';
    });
  } else if(sec.label==='التقارير اليومية'){
    var de=evalDailyReports(emp,year,month);
    h+='<div class="fs-10 c-text-2 p-2-0">أيام العمل في الشهر: <b>'+de.workDaysInMonth+'</b></div>';
    h+='<div class="fs-10 c-text-2 p-2-0">التقارير المرفوعة: <b style="color:'+sc+';">'+de.passedDays+'</b></div>';
    if(de.workDaysInMonth>de.passedDays){
      h+='<div class="fs-10 c-bad p-2-0">الأيام الناقصة: '+(de.workDaysInMonth-de.passedDays)+'</div>';
    }
    if(de.late){
      h+='<div class="fs-10 c-bad p-2-0">'+ic('alert')+'تقارير متأخرة (بعد 4 فجراً — لا تُحتسب): <b>'+de.late+'</b></div>';
    }
    h+='<div class="fs-9 c-text-3 p-2-0">المطلوب 6 تقارير أسبوعياً (يوم راحة واحد مرن)، والأسبوع المشترك بين شهرين يُقسم بالأيام</div>';
    h+=dailyMissingHtml(de);
  } else if(sec.label==='تقييمات الموظفين'){
    var empEvalReq=emp.empEvalCount||1;
    (evalEmpRating(emp,year,month).rows||[]).forEach(function(r){
      var ok=r.required&&r.done>=empEvalReq;
      h+='<div class="d-flex jc-space-between fs-10 p-2-0 bdb-1-dotted-border">';
      h+='<span style="color:'+(r.required?'#1C1C1E':'#8E8E93')+';">'+r.name+(r.onLeave?' 🌴':'')+'</span>';
      if(!r.required){
        h+='<span class="c-text-3">'+(r.onLeave?'إجازة — مستثنى':'منقول — مستثنى')+'</span>';
      } else {
        h+='<span style="font-weight:700;color:'+(ok?'#16A34A':'#DC2626')+';">'+r.done+'/'+empEvalReq+'</span>';
      }
      h+='</div>';
    });
  } else if(sec.label==='تقييمات الفروع'){
    (evalBranchRating(emp,year,month).rows||[]).forEach(function(r){
      h+='<div class="d-flex jc-space-between fs-10 p-2-0 bdb-1-dotted-border">';
      h+='<span class="c-text">'+r.name+(r.historical?' <span class="c-text-3">(منقول)</span>':'')+'</span>';
      h+='<span style="font-weight:700;color:'+(r.done>=r.required?'#16A34A':'#DC2626')+';">'+r.count+'/'+r.required+'</span>';
      h+='</div>';
    });
  } else if(sec.label==='تقييم المعمل'){
    var lr=evalLabRating(emp,year,month);
    h+='<div class="fs-10 c-text-2">مرفوع: <b style="color:'+sc+';">'+lr.done+'</b> من <b>'+lr.required+'</b></div>';
  } else if(sec.label==='تقارير السكن'){
    var hr=evalHousingRating(emp,year,month);
    h+='<div class="fs-10 c-text-2">مرفوع: <b style="color:'+sc+';">'+hr.done+'</b> من <b>'+arC(hr.required,'فرع',1)+'</b></div>';
  } else if(sec.label==='تقرير المستودع'){
    var wr=evalWarehouseRating(emp,year,month);
    h+='<div class="fs-10 c-text-2">مرفوع: <b style="color:'+sc+';">'+wr.done+'</b> من <b>'+wr.required+'</b></div>';
  } else {
    // المهام / الواتس / مشاكل الموظفين
    h+='<div class="fs-10 c-text-2">'+sec.detail+'</div>';
  }
  return h;
}

function renderReview(){
  initMonthSel();
  var body=document.getElementById('rev-body');if(!body)return;
  if(!emps.length){body.innerHTML='<div class="empty-st"><div class="fs-44">'+ic('chart',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون</div></div>';return;}
  var sel=document.getElementById('rev-month');
  var monthStr=sel?sel.value:'';
  if(!monthStr){body.innerHTML='<div class="load-st">الرجاء اختيار الشهر</div>';return;}
  var parts=monthStr.split('-');
  var year=parseInt(parts[0]),month=parseInt(parts[1])-1;
  var h='';

  supEmps().forEach(function(emp,idx){
    var sections=_calcSupSections(emp,year,month);
    var totalPts=sections.reduce(function(s,x){return s+x.pts;},0);
    var earnedPts=sections.reduce(function(s,x){return s+x.earned;},0);
    var deductions=sections.reduce(function(s,x){return s+(x.deduction||0);},0);
    var finalPts=Math.max(0,earnedPts-deductions);
    var finalPct=totalPts>0?Math.min(100,Math.round(finalPts/totalPts*100)):0;
    var fc=finalPct>=90?'#16A34A':finalPct>=70?'#D97706':finalPct>=50?'#F97316':'#DC2626';
    var grade=finalPct>=90?'ممتاز':finalPct>=70?'جيد جداً':finalPct>=50?'جيد':'يحتاج تحسين';
    var dash=Math.round(175.9*finalPct/100);

    h+='<div class="mb-14 card" data-empid="'+emp.id+'">';
    // رأس البطاقة
    h+='<div class="d-flex ai-center gap-11 mb-12">';
    h+='<div class="w-46 h-46 fs-17 av '+['a0','a1','a2','a3','a4'][idx%5]+'">'+(emp.name||'؟')[0]+'</div>';
    h+='<div class="flex-1"><div class="fs-16 fw-700">'+emp.name+'</div>';
    h+='<div class="fs-11 c-text-3">'+(emp.role||'مشرف')+'</div></div>';
    // دائرة النسبة
    h+='<div class="pos-relative w-64 h-64">';
    h+='<svg width="64" height="64" class="tf-rotate-90deg">'+
      '<circle cx="32" cy="32" r="26" fill="none" stroke="#E5E5EA" stroke-width="7"/>'+
      '<circle cx="32" cy="32" r="26" fill="none" stroke="'+fc+'" stroke-width="7" stroke-dasharray="'+dash+' 163.4" stroke-linecap="round"/>'+
      '</svg>';
    h+='<div class="pos-absolute top-50p left-50p tf-translate-50p-50p ta-center">';
    h+='<div style="font-size:13px;font-weight:800;color:'+fc+';">'+finalPct+'%</div></div></div></div>';

    // ملخص النقاط
    if(totalPts>0){
      h+='<div class="d-flex ai-center jc-space-between bg-surface r-9 p-8-12 mb-10">';
      h+='<span class="fs-12 c-text-2">'+'النقاط: '+finalPts.toFixed(1)+' / '+totalPts+'</span>';
      h+='<span style="font-size:12px;font-weight:700;color:'+fc+';">'+grade+'</span>';
      if(deductions>0)h+='<span class="fs-11 c-bad">−'+deductions.toFixed(1)+' خصم</span>';
      h+='</div>';

      // أقسام — accordion
      sections.forEach(function(sec,si){
        var sc=sec.pct>=90?'#16A34A':sec.pct>=70?'#D97706':sec.pct>=50?'#F97316':'#DC2626';
        var accId='acc-'+emp.id+'-'+si;
        h+='<div class="bdb-1-solid-border">';
        // رأس القسم
        h+='<div class="d-flex ai-center gap-8 p-8-0 cur-pointer" onclick="toggleAcc(\''+accId+'\')">';
        h+='<span class="fs-14">'+sec.icon+'</span>';
        h+='<div class="flex-1">';
        h+='<div class="d-flex ai-center jc-space-between mb-3">';
        h+='<span class="fs-11 fw-600">'+sec.label+'</span>';
        h+='<span style="font-size:12px;font-weight:800;color:'+sc+';">'+sec.earned.toFixed(1)+'/'+sec.pts+'</span></div>';
        h+='<div class="h-4 bg-border r-2 of-hidden">';
        h+='<div style="height:100%;width:'+Math.min(100,sec.pct)+'%;background:'+sc+';border-radius:2px;"></div></div></div>';
        h+='<div class="d-flex ai-center gap-6">';
        h+='<span style="font-size:12px;color:'+sc+';font-weight:700;min-width:36px;text-align:left;">'+sec.pct+'%</span>';
        h+='<span id="arr-'+accId+'" class="fs-11 c-text-3 tr-transform-_2s">▼</span>';
        h+='</div></div>';
        // تفاصيل مخفية
        h+='<div id="'+accId+'" class="p-6-0-10-22" style="display:none">';
        h+=_secDetailsHtml(sec,emp,year,month);
        h+='</div>';
        h+='</div>';
      });
    } else {
      h+='<div class="ta-center p-10 fs-12 c-text-3">لم تُحدد نقاط لهذا المشرف — <button onclick="openSetEmpPointsById(this)" class="c-brand bg-none bd-none fs-12 cur-pointer fw-600">تحديد الآن</button></div>';
    }

    // أزرار
    h+='<div class="d-flex gap-8 mt-10">';
    h+='<button onclick="openSetEmpPointsById(this)" class="flex-1 p-8 bg-surface-2 bd-none r-8 fs-12 c-brand fw-600 cur-pointer">'+ic('settings')+'نقاط الأقسام</button>';
    h+='<button onclick="printMonthlyReviewById(this)" class="p-8-12 bg-surface-2 bd-none r-8 fs-12 c-text-2 cur-pointer">'+ic('printer',0,1)+'</button>';
    h+='</div>';
    h+='</div>';
  });
  body.innerHTML=h;
}


// بعد التحميل: المشرف ياخذ نسخته المحدّثة من بطاقات المشرفين.
// (تعبئة فروع «رامي» و«هيثم» المكتوبة في الكود انحذفت 16/12 — الفروع تنضاف من الإعدادات بس)
async function initBranchData(){
  if(curRole==='supervisor'&&curUser){
    var fresh=emps.find(function(e){return e.id===curUser.id;});
    if(fresh)curUser=fresh;
  }
}

// ── VISIT MODAL (ADMIN) ──
function openVisitModal(empId,idx,brName,brId,dateDefault){
  window._vEmpId=empId; window._vIdx=parseInt(idx); window._vBrId=brId||'';
  var today=dateDefault||bizDate();
  var todayV=visitsList.filter(function(v){return v.empId===empId&&vMatchBranch(v,brId,idx)&&v.date===today;});
  var mc=todayV.filter(function(v){return v.time==='morning';}).length;
  var ec=todayV.filter(function(v){return v.time==='evening';}).length;
  window._mornCount=mc; window._eveCount=ec;window._vBase={m:mc,e:ec};
  showM('<div class="shtitle">'+brName+'</div>'+
    '<label class="flbl">تاريخ الزيارة</label>'+
    '<input class="finp" id="vdate" type="date" max="'+today+'" value="'+today+'" onchange="updateAdminVisitDate()"/>'+
    '<div class="d-grid cols-1fr-1fr gap-12 mb-14">'+
    '<div class="bg-warn-soft bd-2-solid-warn r-14 p-16 ta-center">'+
    '<div class="fs-28 mb-4">'+ic('sun',0,1)+'</div>'+
    '<div class="fs-12 fw-600 c-warn mb-10">صباحي</div>'+
    '<div class="d-flex ai-center jc-center gap-10">'+
    '<button onclick="adjAdminVisit(\'morning\',-1)" class="w-34 h-34 bg-f59e0b c-fff bd-none r-50p fs-20 fw-700 cur-pointer">−</button>'+
    '<span id="amc" class="fs-26 fw-800 c-warn minw-30">'+mc+'</span>'+
    '<button onclick="adjAdminVisit(\'morning\',1)" class="w-34 h-34 bg-f59e0b c-fff bd-none r-50p fs-20 fw-700 cur-pointer">+</button>'+
    '</div></div>'+
    '<div class="bg-brand-soft bd-2-solid-1f5a96 r-14 p-16 ta-center">'+
    '<div class="fs-28 mb-4">'+ic('moon',0,1)+'</div>'+
    '<div class="fs-12 fw-600 c-brand mb-10">مسائي</div>'+
    '<div class="d-flex ai-center jc-center gap-10">'+
    '<button onclick="adjAdminVisit(\'evening\',-1)" class="w-34 h-34 bg-navy-2 c-fff bd-none r-50p fs-20 fw-700 cur-pointer">−</button>'+
    '<span id="aec" class="fs-26 fw-800 c-brand minw-30">'+ec+'</span>'+
    '<button onclick="adjAdminVisit(\'evening\',1)" class="w-34 h-34 bg-navy-2 c-fff bd-none r-50p fs-20 fw-700 cur-pointer">+</button>'+
    '</div></div></div>'+
    '<label class="flbl">ملاحظة (اختياري)</label>'+
    '<input class="finp" id="vn" placeholder="أي ملاحظات..."/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="saveAdminVisitCounts(window._vEmpId,window._vIdx)">اعتماد ✓</button></div>');
}

function updateAdminVisitDate(){
  var dateEl=document.getElementById('vdate');if(!dateEl)return;
  var date=dateEl.value;
  var empId=window._vEmpId; var idx=window._vIdx;
  var c=vCounts(vOfDay(empId,window._vBrId,idx,date));window._mornCount=c.m;window._eveCount=c.e;window._vBase=c;
  var mc=document.getElementById('amc');var ec=document.getElementById('aec');
  if(mc)mc.textContent=window._mornCount;
  if(ec)ec.textContent=window._eveCount;
}

function adjAdminVisit(type,delta){
  if(type==='morning'){window._mornCount=Math.max(0,(window._mornCount||0)+delta);var el=document.getElementById('amc');if(el)el.textContent=window._mornCount;}
  else{window._eveCount=Math.max(0,(window._eveCount||0)+delta);var el=document.getElementById('aec');if(el)el.textContent=window._eveCount;}
}

// ── حفظ زيارات يوم لفرع ── نكتب الفرق بس وفي عملية وحدة: لو انقطع النت، الزيارات القديمة باقية زي ما هي.
// الزيارات الموجودة تبقى بملاحظاتها وتقييمها، والزايد ينحذف منه اللي بدون تقييم أول.
function vCounts(L){return {m:L.filter(function(v){return v.time==='morning';}).length,e:L.filter(function(v){return v.time==='evening';}).length};}
function vOfDay(empId,brId,idx,date){return visitsList.filter(function(v){return String(v.empId)===String(empId)&&vMatchBranch(v,brId,idx)&&v.date===date;});}
async function vSaveDay(o){
  if(o.date>bizDate())throw new Error('لا يمكن تسجيل زيارة بتاريخ قادم');
  // آخر نسخة من الخادم، مو اللي في الشاشة
  var srv=(await opsQuery('visits2',[['empId','EQUAL',o.empId],['date','EQUAL',o.date]])).filter(function(v){return vMatchBranch(v,o.brId,o.idx);}),now=vCounts(srv);
  if(now.m!==o.base.m||now.e!==o.base.e){
    visitsList=visitsList.filter(function(v){return !(String(v.empId)===String(o.empId)&&vMatchBranch(v,o.brId,o.idx)&&v.date===o.date);}).concat(srv);
    var er=new Error('تغيّرت زيارات هذا اليوم من جهاز آخر (صباحي '+now.m+'، مسائي '+now.e+'). تم تحديث العدد، الرجاء مراجعته والحفظ من جديد');er.changed=now;throw er;
  }
  var W=[],add=[],gone={},wk=getWeekKeyForDate(o.date),noted=!o.note;
  [['morning',o.m-now.m],['evening',o.e-now.e]].forEach(function(t){
    var L=srv.filter(function(v){return v.time===t[0];}),n=t[1];
    if(n<0)L.sort(function(a,b){return (a.evalId?1:0)-(b.evalId?1:0)||(a.note?1:0)-(b.note?1:0);}).slice(0,-n).forEach(function(v){gone[v.id]=1;W.push({col:'visits2',id:v.id,del:1,raw:{name:v.id,fields:toF(v)}});});
    for(var i=0;i<n;i++){var d={empId:o.empId,branchIdx:o.idx,branchId:o.brId,time:t[0],note:noted?'':o.note,date:o.date,weekKey:wk,createdAt:new Date().toISOString()},id=_auId();noted=true;W.push({col:'visits2',id:id,add:d});add.push(Object.assign({id:id},d));}
  });
  // ما انضافت زيارة جديدة: الملاحظة على أول زيارة باقية
  var keep=srv.filter(function(v){return !gone[v.id];}),up=null;
  if(!noted&&keep.length){up=keep.find(function(v){return !v.note;})||keep[0];var raw=await attRaw('visits2',up.id);if(raw)W.push({col:'visits2',id:up.id,data:{note:up.note?up.note+' | '+o.note:o.note},raw:raw});else up=null;}
  if(W.length)try{await fbTx(W);}catch(e){
    // الرد ضاع بعد ما انحفظت: نتأكد من أول زيارة أضفناها، أو من الملاحظة
    var ok=false;if(e&&(e.conflict||e.status===403))try{var c=add.length||up?await attRaw('visits2',add.length?add[0].id:up.id):null;ok=!!c&&(!!add.length||_fbDoc(c).note===(up.note?up.note+' | '+o.note:o.note));}catch(_){}
    if(!ok)throw e;
  }
  if(up)up.note=up.note?up.note+' | '+o.note:o.note;
  visitsList=visitsList.filter(function(v){return !(String(v.empId)===String(o.empId)&&vMatchBranch(v,o.brId,o.idx)&&v.date===o.date);}).concat(keep,add);
}
function vSaveErr(e,fok,show){if(e&&e.changed){window._mornCount=e.changed.m;window._eveCount=e.changed.e;show();}alert(e&&e.changed?e.message:'لم يتم الحفظ، والزيارات السابقة كما هي: '+(e&&e.message||''));if(fok){fok.disabled=false;fok.textContent='اعتماد ✓';}}
async function saveAdminVisitCounts(empId,idx){
  empId=String(empId); idx=parseInt(idx);
  var dateEl=document.getElementById('vdate');
  var date=dateEl?dateEl.value:'';
  if(!date){alert('التاريخ مطلوب');return;}
  var tMorn=parseInt(window._mornCount)||0;
  var tEve=parseInt(window._eveCount)||0;
  var note=(document.getElementById('vn').value||'').trim();
  var fok=document.getElementById('fok');
  if(fok){fok.disabled=true;fok.textContent='جارٍ الحفظ...';}
  var brId=window._vBrId||'';
  try{await vSaveDay({empId:empId,brId:brId,idx:idx,date:date,m:tMorn,e:tEve,note:note,base:window._vBase||{m:0,e:0}});}
  catch(e){vSaveErr(e,fok,updateAdminVisitDate);return;}
  closeM(); renderVisits();
}


// ── INIT VISITS/DAILY ──
function initVisitsPage(){
  var sel=document.getElementById('visits-emp-sel');
  if(sel)sel.innerHTML=orgSups().map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  window._adminVisitPeriod=null;
  Promise.all([loadExemptions(),fbGet('exemptRequests').then(function(r){window._exemptRequests=r||[];})]).then(function(){
    fbGet('visits2').then(function(r){visitsList=r;visitsLoaded=true;renderVisits();});
  });
}

function initDailyPage(){
  var body=document.getElementById('daily-body');if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  fbGet('dailyReports').then(function(dr){
    dailyReports={};
    dr.forEach(function(d){dailyReports[d.empId+'_'+d.date+'_'+(d.isReport?'rpt':(d.branchIdx!==undefined?d.branchIdx:'x'))]=d;});
    renderAdminDailyHome(body);
  });
}

// ── EVAL VISITS ──
function prevSaturday(date){var d=new Date(date);d.setHours(0,0,0,0);var day=d.getDay();var diff=day===6?0:(day+1);d.setDate(d.getDate()-diff);return d;}
function getMonthWeeks(year,month){
  var firstDay=new Date(year,month,1),lastDay=new Date(year,month+1,0),weeks=[],cur=prevSaturday(firstDay);
  while(cur<=lastDay){
    var wkStart=new Date(cur),wkEnd=new Date(cur);wkEnd.setDate(cur.getDate()+6);
    var effStart=wkStart<firstDay?firstDay:wkStart,effEnd=wkEnd>lastDay?lastDay:wkEnd;
    // الأسبوع الذي يعبر شهرين يُقسم بالأيام: جزء لكل شهر، وهدف كل جزء بنسبة أيامه (أيام/7)
    var days=Math.round((effEnd-effStart)/864e5)+1;
    var wkKey=wkStart.getFullYear()+'-'+String(wkStart.getMonth()+1).padStart(2,'0')+'-'+String(wkStart.getDate()).padStart(2,'0');
    weeks.push({wkKey:wkKey,start:effStart,end:effEnd,days:days,workDays:days,fullWeek:days===7,ratio:days/7});
    cur.setDate(cur.getDate()+7);
  }
  return weeks;
}
function fmtDate(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}

// ══ ملكية الفروع عبر الزمن ══
// مالك الفرع في أي يوم يُستخرج من سجل النقل branchTransferLog:
// قبل أول نقل = المشرف القديم، ومن تاريخ النقل (شاملاً) = المشرف الجديد. السجل التاريخي لا يتغيّر بأثر رجعي.
function _branchLog(branchId){
  return (window._branchTransferLog||[]).filter(function(t){return t&&t.branchId===branchId&&t.date;})
    .sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:(a.ts||0)-(b.ts||0);});
}
function _allBranchEntries(){
  var list=[],seen={};
  (emps||[]).forEach(function(x){
    (x.branches||[]).forEach(function(b,i){
      if(!b||!b.name)return;
      if(b.branchId){if(seen[b.branchId])return;seen[b.branchId]=1;}
      list.push({b:b,owner:x.id,idx:i});
    });
  });
  // فروع لم تعد عند أي مشرف لكنها موجودة في سجل النقل
  (window._branchTransferLog||[]).forEach(function(t){
    if(t&&t.branchId&&!seen[t.branchId]&&t.branchData){
      seen[t.branchId]=1;var lg=_branchLog(t.branchId);
      list.push({b:t.branchData,owner:lg.length?lg[lg.length-1].toEmpId:t.toEmpId,idx:-1});
    }
  });
  return list;
}
// الفروع المزارة في يوم: فروع المشرف نفسه، وبعدها فروع الجودة ومدير التشغيل (زيارتها محفوظة برقم الفرع و branchIdx = -1)
function _visitedBranches(branches,dayVisits){
  var out=[],used={},extra={};
  (branches||[]).forEach(function(b,i){
    var m=dayVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    if(m.length){out.push({b:b,i:i});m.forEach(function(v){used[v.id]=1;});}
  });
  dayVisits.forEach(function(v){
    if(used[v.id]||!v.branchId||extra[v.branchId])return;extra[v.branchId]=1;
    var en=_allBranchEntries().find(function(x){return x.b.branchId===v.branchId;});
    out.push({b:en?en.b:{name:'فرع محذوف',branchId:v.branchId},i:-1});
  });
  return out;
}
// عدّ الزيارات على هدف كل شفت. لو هدف شفت منهم صفر، زياراته تنحسب على الشفت الثاني
function _shiftCounted(mV,eV,tM,tE){
  if(!tM&&tE)return{m:0,e:Math.min(mV+eV,tE)};
  if(!tE&&tM)return{m:Math.min(mV+eV,tM),e:0};
  return{m:Math.min(mV,tM),e:Math.min(eV,tE)};
}
function branchOwnerOn(entry,ds){
  if(!entry.b.branchId)return entry.owner;
  var lg=entry._log||(entry._log=_branchLog(entry.b.branchId));
  if(!lg.length||ds>=lg[lg.length-1].date)return entry.owner;
  var o=lg[0].fromEmpId;
  for(var i=0;i<lg.length;i++){if(lg[i].date<=ds)o=lg[i].toEmpId;}
  return o;
}
// الفروع التي كانت عند المشرف في الفترة [from,to] مع الأيام التي كانت عنده فيها وبعد startDate
// كل فرع يعود مع: _days (الأيام)، _share (الأيام/7)، _idx (ترتيبه الحالي عند المشرف أو -1)، _historical
function getBranchesForEmp(emp, from, to){
  var out=[];if(!emp||!(from instanceof Date)||!(to instanceof Date)||isNaN(from)||isNaN(to))return out; // حماية من تاريخ غير صالح
  var s=new Date(from.getFullYear(),from.getMonth(),from.getDate()),e=_fmt(to);
  _allBranchEntries().forEach(function(en){
    var b=en.b,days=[];
    for(var d=new Date(s);_fmt(d)<=e;d.setDate(d.getDate()+1)){
      var ds=_fmt(d);
      if(b.startDate&&ds<b.startDate)continue; // الفرع لا يُحسب قبل تاريخ بدايته
      if(branchOwnerOn(en,ds)===emp.id)days.push(ds);
    }
    if(days.length)out.push(Object.assign({},b,{_idx:en.owner===emp.id?en.idx:-1,_days:days,_share:days.length/7,_historical:en.owner!==emp.id}));
  });
  return out;
}

// فروع مدير التشغيل للمشرف: زيارات فقط، بهدف أسبوعي خاص (ovTargetMorning/ovTargetEvening) يدخل في تقييم زياراته
function getOversightBranches(emp,from,to){
  var out=[];if(!emp||!(from instanceof Date)||!(to instanceof Date)||isNaN(from)||isNaN(to))return out;
  var s=new Date(from.getFullYear(),from.getMonth(),from.getDate()),e=_fmt(to);
  var isQ=supType(emp)==='quality';
  _allBranchEntries().forEach(function(en){
    var b=en.b;
    if(!b.branchId||en.owner===emp.id)return;
    if(isQ){ // مدير الجودة: فروع الجودة المفعّلة بصلاحية الزيارات وهدفها الخاص
      var o=emps.find(function(x){return x.id===en.owner;});
      if(en.idx<0||!o||supType(o)==='quality'||!qEnabled(b)||b.isLabBranch||_isOvCopy(b,o)||!branchPerm(b,'quality','visits'))return;
    } else if(b.oversightSupId!==emp.id||!branchPerm(b,'oversight','visits'))return;
    var days=[];
    for(var d=new Date(s);_fmt(d)<=e;d.setDate(d.getDate()+1)){var ds=_fmt(d);if(b.startDate&&ds<b.startDate)continue;days.push(ds);}
    if(days.length)out.push(Object.assign({},b,{targetMorning:isQ?(b.qTargetMorning||0):(b.ovTargetMorning||0),targetEvening:isQ?(b.qTargetEvening||0):(b.ovTargetEvening||0),
      _ov:true,_primaryId:en.owner,_idx:-1,_days:days,_share:days.length/7,_historical:false}));
  });
  return out;
}
function _branchNameById(id){var en=_allBranchEntries().find(function(x){return x.b.branchId&&x.b.branchId===id;});return en?en.b.name:'—';}
// قسم «فروع مدير التشغيل» في صفحة الزيارات الأسبوعية (للمشرف وللأدمن)
function ovBranchesSectionHtml(emp,wkSat,wkFri,isAdmin){
  var ov=getOversightBranches(emp,wkSat,wkFri);if(!ov.length)return '';
  var s=_fmt(wkSat),e=_fmt(wkFri);
  // ملخص الأسبوع: وش زار ووش ما زار
  var _vis=[],_not=[],_part=[];
  ov.forEach(function(b){
    var L=(visitsList||[]).filter(function(v){return v.empId===emp.id&&v.branchId===b.branchId&&v.date>=s&&v.date<=e;}),n=L.length;
    var m=L.filter(function(v){return v.time==='morning';}).length,x=_shiftCounted(m,n-m,b.targetMorning||0,b.targetEvening||0);
    var t=Math.round(((b.targetMorning||0)+(b.targetEvening||0))*Math.min(1,b._share)+1e-9),c=Math.min(x.m+x.e,t);
    if(!n)_not.push(b.name);else if(t&&c<t)_part.push(b.name+' ('+c+'/'+t+')');else _vis.push(b.name+(n>1?' ('+n+')':''));
  });
  var _nm=function(L){return L.map(esc).join('، ');};
  var h='<div class="ui-card"><b class="fs-13">زار '+(ov.length-_not.length)+' من '+arC(ov.length,'فرع',1)+' '+(s===_fmt(periodOf(bizDate()).start)?'هذا الأسبوع':'في هذه الفترة')+'</b>'+
    (_not.length?UI.note('لم يزرها ('+_not.length+'): '+_nm(_not),'bad','x'):UI.note('زار كل الفروع','ok','check'))+
    (_part.length?UI.note('زيارات ناقصة ('+_part.length+'): '+_nm(_part),'warn','clock'):'')+
    (_vis.length?UI.note('مكتملة ('+_vis.length+'): '+_nm(_vis),'ok','check'):'')+'</div>';
  h+='<div class="sechd">'+(supType(emp)==='quality'?'🔍 فروع الجودة — للزيارة والتقييم':'👁️ فروع مدير التشغيل — زيارة فقط')+'</div><div class="d-grid cols-1fr-1fr gap-10 mb-14">';
  ov.forEach(function(b){
    var bv=(visitsList||[]).filter(function(v){return v.empId===emp.id&&v.branchId===b.branchId&&v.date>=s&&v.date<=e;});
    var mV=bv.filter(function(v){return v.time==='morning';}).length,eV=bv.length-mV;
    var tM=b.targetMorning,tE=b.targetEvening,t=Math.round((tM+tE)*Math.min(1,b._share)+1e-9),_sc=_shiftCounted(mV,eV,tM,tE),c=Math.min(_sc.m+_sc.e,t);
    var full=t>0&&c>=t;
    h+='<div style="background:'+(c>0?'#F5FFF7':'#FAFAFF')+';border-radius:12px;border:1.5px dashed '+(full?'#34C759':c>0?'#FF9500':'#A5B4FC')+';padding:12px;cursor:pointer;" data-bid="'+b.branchId+'" data-empid="'+emp.id+'" data-bname="'+b.name+'" onclick="'+(isAdmin?'handleAdminOvBranchClick(this)':'handleOvBranchClick(this)')+'">'+
      '<div class="fs-12 fw-600 mb-2">'+b.name+'</div>'+
      '<div class="fs-10 c-text-3 mb-3">الأساسي: '+_empName(b._primaryId)+'</div>'+
      '<div class="d-flex gap-4 mb-3"><span class="fs-10 bg-warn-soft c-warn p-1-5 r-4">'+ic('sun')+_sc.m+'/'+tM+'</span><span class="fs-10 bg-brand-soft c-brand p-1-5 r-4">'+ic('moon')+_sc.e+'/'+tE+'</span></div>'+
      '<div style="font-size:12px;font-weight:600;color:'+(full?'#34C759':'#636366')+';">'+(t?(full?'✓ مكتمل':c+'/'+t):'بدون هدف')+'</div></div>';
  });
  return h+'</div>';
}
function handleOvBranchClick(el){openSupVisitModal(-1,el.getAttribute('data-bid'));}
function handleAdminOvBranchClick(el){
  window._vBrId=el.getAttribute('data-bid');
  openVisitModal(el.getAttribute('data-empid'),-1,el.getAttribute('data-bname'),el.getAttribute('data-bid'),_defaultVisitDate(periodFromKey(window._adminVisitPeriod||periodOf(bizDate()).key)));
}

// حساب زيارات مشرف في فترة (أسبوع كامل أو جزء أسبوع داخل الشهر)
// الهدف يُحسب بنسبة الأيام التي كان الفرع فيها عند المشرف. الإعفاء: كل يوم معفى = 1/6 من الهدف الأسبوعي (أسبوع العمل 6 أيام + يوم أوف).
function calcVisitsRange(emp,from,to,weekKey){
  var s=_fmt(from),e=_fmt(to);
  var brs=getBranchesForEmp(emp,from,to);
  var vis=(visitsList||[]).filter(function(v){return v.empId===emp.id&&(v.date||'')>=s&&(v.date||'')<=e;});
  var target=0,counted=0,dayBase=0,rows=[];
  brs=brs.filter(function(b){return branchPerm(b,'primary','visits');}); // صلاحية الزيارات موقوفة للأساسي → خارج الهدف
  brs=brs.concat(getOversightBranches(emp,from,to)); // فروع مدير التشغيل بهدفها الخاص
  brs.forEach(function(b){
    var own={};b._days.forEach(function(d){own[d]=1;});
    var bv=vis.filter(function(v){return own[v.date]&&vMatchBranch(v,b.branchId||'',b._idx);});
    // الهدف بنسبة أيام الجزء على مستوى المجموع (لا يُقرَّب لكل دوام حتى لا تضيع النسبة مع الأهداف الصغيرة)
    var tMf=b.targetMorning||0,tEf=b.targetEvening||0,sh=Math.min(1,b._share);
    var mV=bv.filter(function(v){return v.time==='morning';}).length,eV=bv.filter(function(v){return v.time==='evening';}).length;
    var tb=(tMf+tEf)*sh;
    var _sc=_shiftCounted(mV,eV,tMf,tEf),c=Math.min(_sc.m+_sc.e,Math.ceil(tb-1e-9));
    target+=tb;counted+=c;dayBase+=tMf+tEf;
    rows.push({branch:b,tM:Math.round(tMf*sh),tE:Math.round(tEf*sh),mV:mV,eV:eV,counted:c,target:tb});
  });
  target=Math.round(target+1e-9);
  if(!brs.length&&emp.weeklyVisits){
    var nd=Math.round((_ymd(e)-_ymd(s))/864e5)+1;
    target=Math.round(emp.weeklyVisits*Math.min(7,nd)/7);counted=Math.min(vis.length,target);dayBase=emp.weeklyVisits;
  }
  var exDays=(weekKey?xGetDays(emp.id,weekKey):[]).filter(function(d){return d>=s&&d<=e;});
  // الإعفاء: حق اليوم = هدف الفترة ÷ أيامها — الأسبوع الكامل ÷ 6 (يوم أوف)، وجزء الأسبوع داخل الشهر ÷ عدد أيامه — ويُقرَّب لأعلى دائماً
  var nDays=Math.round((_ymd(e)-_ymd(s))/864e5)+1;
  var credit=exDays.length&&target?Math.ceil(target*exDays.length/(nDays>=7?6:nDays)-1e-9):0;
  var eff=Math.min(target,counted+credit);
  return{branches:brs,rows:rows,target:target,counted:counted,exemptDays:exDays,exemptCredit:credit,effectiveDone:eff,
    pct:target>0?Math.min(100,Math.round(eff/target*100)):0};
}

function evalVisits(emp,year,month){
  var weeks=getMonthWeeks(year,month),today=bizDate();
  var sumT=0,sumD=0,weekResults=[];
  weeks.forEach(function(wk){
    if(fmtDate(wk.end)>=today)return; // يُحتسب الجزء بعد انتهاء آخر يوم فيه (الجمعة، أو آخر يوم في الشهر)
    var r=calcVisitsRange(emp,wk.start,wk.end,wk.wkKey);
    if(!r.target)return;
    sumT+=r.target;sumD+=r.effectiveDone;
    weekResults.push({wkKey:wk.wkKey,start:fmtDate(wk.start),end:fmtDate(wk.end),workDays:wk.workDays,fullWeek:wk.fullWeek,
      target:r.target,actual:r.effectiveDone,visits:r.counted,exemptDays:r.exemptDays.length,pct:r.pct});
  });
  var avg=sumT?Math.round(sumD/sumT*100):0; // متوسط مرجّح بحجم الهدف (جزء الأسبوع القصير وزنه أقل)
  return{weeks:weekResults,avg:avg};
}

// ── SUPERVISOR VISITS ──
function initSupVisits(body){
  if(curUser&&curUser.id){var fresh=emps.find(function(e){return e.id===curUser.id;});if(fresh)curUser=fresh;}
  Promise.all([fbGet('exemptRequests').then(function(r){
    window._exemptRequests=(r||[]).map(function(d){if(!d._docId&&d.id)d._docId=d.id;return d;});
  }),loadExemptions()]).then(function(){
    var b=document.getElementById('sup-mod-body')||document.getElementById('visits-body');
    renderSupVisitsPage(b);
  });
}

function renderSupVisitsPage(body, selectedWeek){
  if(!body) body=document.getElementById('sup-mod-body')||document.getElementById('visits-body');
  if(!curUser)return;
  var emp=curUser;
  var curP=periodOf(bizDate());
  var P=selectedWeek?periodFromKey(selectedWeek):curP;
  var week=P.wk;
  window._supEmpId=emp.id;window._supWeekKey=week;window._supPeriodKey=P.key;
  var wkSat=new Date(P.start),wkFri=new Date(P.end);
  var _pShare=Math.min(1,P.days/7);
  // فقط الفروع التي بدأت قبل أو أثناء الأسبوع الحالي
  var branches=(emp.branches||[]).filter(function(b){
    if(!b||!b.name) return false;
    if(b.startDate){var sd=new Date(b.startDate+'T00:00:00');if(sd>wkFri)return false;}
    return true;
  });
  var weekVisits=visitsList.filter(function(v){
    if(v.empId!==emp.id)return false;
    // Only show visits with correct date in this week range
    var vd=new Date((v.date||'')+'T00:00:00');
    return vd>=wkSat&&vd<=wkFri;
  });
  var _vc=calcVisitsRange(emp,wkSat,wkFri,week);
  var done=_vc.counted,weekTarget_calc=_vc.target;
  var effectiveTarget=weekTarget_calc||1;
  var supExemptDays=xGetDays(emp.id,week);
  var supExemptCredit=_vc.exemptCredit;
  var effectiveDoneSup=_vc.effectiveDone;
  var pct=weekTarget_calc?_vc.pct:0;
  var pctColor=pct>=100?'#34C759':pct>=50?'#FF9500':'#003B72';
  var selWrap=document.getElementById('visits-wk-sel-wrap');if(selWrap)selWrap.innerHTML='';
  var h=periodSelectorHtml(P.key,'changeSupWeek','shiftSupWeek','sup-wk-sel');
  h+='<div class="bg-surface r-13 bd-1-solid-border p-15 mb-14">'+
    '<div class="d-flex ai-center jc-space-between mb-9">'+
    '<div><div class="fs-12 fw-600">'+(P.key===curP.key?'هذا الأسبوع':'الأسبوع المحدد')+'</div><div class="fs-11 c-text-3">'+periodLabel(P)+'</div></div>'+
    '<div class="ta-center"><div style="font-size:22px;font-weight:700;color:'+pctColor+';">'+effectiveDoneSup+'/'+effectiveTarget+'</div><div class="fs-10 c-text-3">'+(supExemptCredit?arC(done,'زيارة')+' + '+supExemptCredit+' إعفاء':'زيارة')+'</div></div></div>'+
    '<div class="h-7 bg-surface-2 r-4 of-hidden"><div style="height:100%;width:'+pct+'%;background:'+pctColor+';border-radius:4px;"></div></div></div>';
  h+='<div class="mt-8 mb-12">'+((window._exemptRequests||[]).find(function(r){return r.empId===emp.id&&r.weekKey===week&&r.status==="pending";})?'<div class="bg-warn-soft r-7 p-6-10 fs-11 c-warn">'+ic('hourglass')+'طلب قيد المراجعة</div>':((window._exemptRequests||[]).find(function(r){return r.empId===emp.id&&r.weekKey===week&&r.status==="approved";})?'<div class="bg-ok-soft r-7 p-6-10 fs-11 c-ok fw-600">✓ موافق على الإعفاء</div>':'<button onclick="openExemptRequestFn()" class="w-100p p-7 bg-surface c-text-2 bd-1-dashed-border-2 r-7 fs-11 cur-pointer">'+ic('zap')+'طلب إعفاء من زيارة</button>'))+'</div>';
  if(!branches.length&&!getOversightBranches(emp,wkSat,wkFri).length){h+='<div class="empty-st"><div class="fs-36">'+ic('visits',0,1)+'</div><div class="fs-13 mt-10">لا توجد فروع</div></div>';body.innerHTML=h;return;}
  h+=branches.length?'<div class="sechd">الفروع — لتسجيل</div><div class="d-grid cols-1fr-1fr gap-10 mb-14">':'<div>';
  branches.forEach(function(b,i){
    var brV=weekVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var mV=brV.filter(function(v){return v.time==='morning';}).length;
    var eV=brV.filter(function(v){return v.time==='evening';}).length;
    var tM=b.targetMorning||0,tE=b.targetEvening||0; // هدف الدوام الأسبوعي، وهدف الفرع في الجزء بنسبة أيامه
    var bTarget=Math.round((tM+tE)*_pShare+1e-9)||1;
    var _sc=_shiftCounted(mV,eV,tM,tE),counted=Math.min(_sc.m+_sc.e,bTarget);
    var bPct=Math.min(100,Math.round(counted/bTarget*100));
    var bColor=bPct>=100?'#34C759':counted>0?'#FF9500':'#C7C7CC';
    h+='<div style="background:'+(counted>0?'#F5FFF7':'#fff')+';border-radius:12px;border:1.5px solid '+(bPct>=100?'#34C759':counted>0?'#FF9500':'#E5E5EA')+';padding:12px;cursor:pointer;" data-bidx="'+i+'" data-bid="'+(b.branchId||'')+'" onclick="handleBranchClick(this)">'+
      '<div class="fs-12 fw-600 mb-2">'+b.name+'</div>'+
      (b.region?'<div class="fs-10 c-text-3 mb-3">'+b.region+'</div>':'')+
      (b.monthlyTarget?'<div class="fs-9 c-warn bg-warn-soft r-4 p-1-5 d-inline-block mb-3">شهري: '+b.monthlyTarget+'</div>':
      '<div class="d-flex gap-4 mb-3"><span class="fs-10 bg-warn-soft c-warn p-1-5 r-4">'+ic('sun')+_sc.m+'/'+tM+'</span><span class="fs-10 bg-brand-soft c-brand p-1-5 r-4">'+ic('moon')+_sc.e+'/'+tE+'</span></div>')+
      '<div style="font-size:12px;font-weight:600;color:'+bColor+';">'+(bPct>=100?'✓ مكتمل':counted+'/'+bTarget)+'</div></div>';
  });
  h+='</div>';
  h+=ovBranchesSectionHtml(emp,wkSat,wkFri,curRole==='super');
  if(weekVisits.length){
    h+='<div class="sechd">سجل الأسبوع</div>';
    weekVisits.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'');}).forEach(function(v){
      var b=branches.find(function(br){return br&&((v.branchId&&br.branchId===v.branchId)||(!v.branchId&&branches.indexOf(br)===parseInt(v.branchIdx)));});if(!b)b=branches[parseInt(v.branchIdx)];
      h+='<div class="bg-surface r-10 bd-1-solid-border p-10-12 mb-8 d-flex ai-flex-start gap-9">'+
        '<div class="fs-18">'+(v.time==='morning'?'☀️':'🌙')+'</div>'+
        '<div class="flex-1"><div class="fs-13 fw-600">'+(b?b.name:_branchNameById(v.branchId))+'</div>'+
        '<div class="fs-11 c-text-3">'+(v.time==='morning'?'صباحي':'مسائي')+' · '+rsD(v.date)+'</div>'+
        (v.note?'<div class="fs-11 c-brand mt-2">'+v.note+'</div>':'')+
        '</div><button onclick="delSupVisit(\''+v.id+'\')" class="fs-10 c-bad p-3-8 bg-bad-soft bd-none r-5 cur-pointer">حذف</button></div>';
    });
  }
  body.innerHTML=h;
}

function openSupVisitModal(idx,ovBid){
  window._supVisitBranchIdx=idx; window._svTime='morning';
  var emp=curUser,branches=emp?(emp.branches||[]).filter(function(b){return b&&b.name;}):[];
  var b=branches[idx];
  if(ovBid){var en=_allBranchEntries().find(function(x){return x.b.branchId===ovBid;});b=en?en.b:null;idx=-1;window._supVisitBranchIdx=-1;}
  if(!b){alert('الفرع غير موجود');return;}
  // مدير الجودة: كل زيارة = تقييم للفرع (الحفظ يسجّل التقييم والزيارة معاً)
  if(isQualityUser()){openBranchEvalForm(-1,b.branchId||'',b.name,true);return;}
  var brName=(ovBid?'👁️ ':'')+b.name;
  var today=bizDate();
  window._svBrId=b.branchId||''; var todayV=visitsList.filter(function(v){return v.empId===emp.id&&vMatchBranch(v,b.branchId,idx)&&v.date===today;});
  var mc=todayV.filter(function(v){return v.time==='morning';}).length;
  var ec=todayV.filter(function(v){return v.time==='evening';}).length;
  window._mornCount=mc;window._eveCount=ec;window._vBase={m:mc,e:ec};
  showM('<div class="shtitle">'+brName+'</div>'+
    '<label class="flbl">تاريخ الزيارة</label><input class="finp" id="svdate" type="date" max="'+today+'" value="'+today+'" onchange="updateSupVisitDate()"/>'+
    '<div class="d-grid cols-1fr-1fr gap-12 mb-14">'+
    '<div class="bg-warn-soft bd-2-solid-warn r-14 p-16 ta-center">'+
    '<div class="fs-28">'+ic('sun',0,1)+'</div><div class="fs-12 fw-600 c-warn mb-10">صباحي</div>'+
    '<div class="d-flex ai-center jc-center gap-10">'+
    '<button onclick="adjVisit(0,-1)" class="w-34 h-34 bg-f59e0b c-fff bd-none r-50p fs-20 cur-pointer">−</button>'+
    '<span id="mc" class="fs-26 fw-800 c-warn minw-30">'+mc+'</span>'+
    '<button onclick="adjVisit(0,1)" class="w-34 h-34 bg-f59e0b c-fff bd-none r-50p fs-20 cur-pointer">+</button>'+
    '</div></div>'+
    '<div class="bg-brand-soft bd-2-solid-1f5a96 r-14 p-16 ta-center">'+
    '<div class="fs-28">'+ic('moon',0,1)+'</div><div class="fs-12 fw-600 c-brand mb-10">مسائي</div>'+
    '<div class="d-flex ai-center jc-center gap-10">'+
    '<button onclick="adjVisit(1,-1)" class="w-34 h-34 bg-navy-2 c-fff bd-none r-50p fs-20 cur-pointer">−</button>'+
    '<span id="ec" class="fs-26 fw-800 c-brand minw-30">'+ec+'</span>'+
    '<button onclick="adjVisit(1,1)" class="w-34 h-34 bg-navy-2 c-fff bd-none r-50p fs-20 cur-pointer">+</button>'+
    '</div></div></div>'+
    '<label class="flbl">الملاحظة <span class="c-bad">*</span> (إجبارية)</label>'+
    '<input class="finp" id="svn" placeholder="ملاحظة الزيارة..." required/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="saveSupVisitCounts('+idx+')">اعتماد ✓</button></div>');
}

// تغيّر التاريخ: العدد يصير عدد زيارات اليوم المختار، مو اليوم الحالي
function updateSupVisitDate(){
  var x=document.getElementById('svdate');if(!x||!curUser)return;
  var c=vCounts(vOfDay(curUser.id,window._svBrId||'',window._supVisitBranchIdx,x.value));window._mornCount=c.m;window._eveCount=c.e;window._vBase=c;
  var a=document.getElementById('mc'),b=document.getElementById('ec');if(a)a.textContent=c.m;if(b)b.textContent=c.e;
}
function adjVisit(type,delta){
  if(type===0){window._mornCount=Math.max(0,(window._mornCount||0)+delta);var el=document.getElementById('mc');if(el)el.textContent=window._mornCount;}
  else{window._eveCount=Math.max(0,(window._eveCount||0)+delta);var el=document.getElementById('ec');if(el)el.textContent=window._eveCount;}
}

async function saveSupVisitCounts(idx){
  if(!curUser)return;
  idx=parseInt(idx);
  var note=(document.getElementById('svn').value||'').trim();
  if(!note){alert('الملاحظة إجبارية');return;}
  var dateEl=document.getElementById('svdate');
  var date=dateEl?dateEl.value:bizDate();if(!date){alert('التاريخ مطلوب');return;}
  var tMorn=parseInt(window._mornCount)||0,tEve=parseInt(window._eveCount)||0;
  var fok=document.getElementById('fok');if(fok){fok.disabled=true;fok.textContent='جارٍ...';}
  var brId=window._svBrId||'';
  try{await vSaveDay({empId:curUser.id,brId:brId,idx:idx,date:date,m:tMorn,e:tEve,note:note,base:window._vBase||{m:0,e:0}});}
  catch(e){vSaveErr(e,fok,updateSupVisitDate);return;}
  closeM();
  renderSupVisitsPage(document.getElementById('sup-mod-body'));
}

async function delSupVisit(id){
  var _v=(visitsList||[]).find(function(x){return x.id===id;});
  if(_v&&_v.evalId){
    if(!confirm('حذف الزيارة مع تقييم الفرع المرتبط بها؟'))return;
    try{await fbDel('branchEvals',_v.evalId);}catch(e){console.warn('del eval',e);}
    window._branchEvals=(window._branchEvals||[]).filter(function(x){return x.id!==_v.evalId;});
  } else if(!confirm('حذف؟'))return;
  await fbDel('visits2',id);
  visitsList=visitsList.filter(function(x){return x.id!==id;});
  var body=_supVisitsBody();
  var sel=document.getElementById('sup-wk-sel');
  var wk=sel?sel.value:null;
  if(body) renderSupVisitsPage(body,wk);
}

// ── VISIT SETTINGS ──
function openVisitSettings(empId){
  window._settingsEmpId=empId;
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var branches=emp.branches||[];
  var wtm=emp.weeklyVisitsMorning||branches.reduce(function(s,b){return s+(b.targetMorning||0);},0);
  var wte=emp.weeklyVisitsEvening||branches.reduce(function(s,b){return s+(b.targetEvening||0);},0);
  var bList=branches.map(function(b,i){
    return '<div class="d-flex ai-center gap-7 p-9-11 bg-surface r-9 bd-1-solid-border mb-7">'+
      '<div class="flex-1"><div class="fs-13 fw-500">'+b.name+(b.region?' · '+b.region:'')+
      '</div><div class="fs-10 c-text-3">'+ic('sun')+(b.targetMorning||0)+' · 🌙 '+(b.targetEvening||0)+(b.monthlyTarget?' · شهري: '+b.monthlyTarget:'')+'</div></div>'+
      '<button data-eid="'+empId+'" data-idx="'+i+'" data-action="edit" onclick="branchAction(this)" class="fs-10 c-brand p-3-8 bg-brand-soft bd-none r-5 cur-pointer">تعديل</button>'+
      '<button data-eid="'+empId+'" data-idx="'+i+'" data-action="transfer" onclick="branchAction(this)" class="fs-10 c-ok p-3-8 bg-ok-soft bd-none r-5 cur-pointer">نقل</button>'+
      '<button data-eid="'+empId+'" data-idx="'+i+'" data-action="del" onclick="branchAction(this)" class="fs-10 c-bad p-3-8 bg-bad-soft bd-none r-5 cur-pointer">حذف</button>'+
      '</div>';
  }).join('');
  var html='<div class="shtitle">إعداد زيارات '+emp.name+'</div>';
  html+='<div class="bg-warn-soft r-10 p-12 mb-13">';
  html+='<div class="fs-12 fw-600 c-warn mb-10">الهدف الأسبوعي</div>';
  html+='<div class="d-grid cols-1fr-1fr gap-10">';
  html+='<div class="bg-surface r-9 p-10 ta-center">'+
    '<div class="fs-16">'+ic('sun',0,1)+'</div><div class="fs-10 c-warn fw-600 mb-6">صباحي</div>'+
    '<div class="d-flex ai-center jc-center gap-8">'+
    '<button onclick="adjWT(0,-1)" class="w-28 h-28 bg-f59e0b c-fff bd-none r-50p fs-16 cur-pointer">−</button>'+
    '<span id="wtm-disp" class="fs-20 fw-800 c-warn minw-28">'+wtm+'</span>'+
    '<button onclick="adjWT(0,1)" class="w-28 h-28 bg-f59e0b c-fff bd-none r-50p fs-16 cur-pointer">+</button>'+
    '</div></div>';
  html+='<div class="bg-surface r-9 p-10 ta-center">'+
    '<div class="fs-16">'+ic('moon',0,1)+'</div><div class="fs-10 c-brand fw-600 mb-6">مسائي</div>'+
    '<div class="d-flex ai-center jc-center gap-8">'+
    '<button onclick="adjWT(1,-1)" class="w-28 h-28 bg-navy-2 c-fff bd-none r-50p fs-16 cur-pointer">−</button>'+
    '<span id="wte-disp" class="fs-20 fw-800 c-brand minw-28">'+wte+'</span>'+
    '<button onclick="adjWT(1,1)" class="w-28 h-28 bg-navy-2 c-fff bd-none r-50p fs-16 cur-pointer">+</button>'+
    '</div></div></div>';
  html+='<button onclick="saveWT(\''+empId+'\')" class="w-100p mt-10 p-8 bg-f59e0b c-fff bd-none r-8 fs-13 fw-600 cur-pointer">حفظ الهدف ✓</button></div>';
  html+='<div class="sechd">الفروع ('+branches.length+')</div>'+(bList||'<div class="c-text-3 fs-12 mb-10">لا توجد فروع</div>');
  html+='<label class="flbl">إضافة فرع جديد</label><input class="finp" id="bn" placeholder="اسم الفرع"/><input class="finp" id="br" placeholder="المنطقة (اختياري)"/>';
  html+='<label class="flbl">تاريخ البدء (يُحسب من هذا التاريخ)</label><input class="finp" type="date" id="b-start" value="2026-08-01"/>';
  html+='<div class="d-grid cols-1fr-1fr gap-9 mb-11"><div><label class="flbl">هدف صباحي/أسبوع</label><input class="mb-0 finp" type="number" id="bwt-m" value="1" min="0"/></div><div><label class="flbl">هدف مسائي/أسبوع</label><input class="mb-0 finp" type="number" id="bwt-e" value="1" min="0"/></div></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button><button class="fok" id="fok" onclick="addBranch2(\''+empId+'\')">+ إضافة فرع</button></div>';
  showM(html);
  window._wtm=wtm;window._wte=wte;
}

function adjWT(type,delta){
  if(type===0){window._wtm=Math.max(0,(window._wtm||0)+delta);var el=document.getElementById('wtm-disp');if(el)el.textContent=window._wtm;}
  else{window._wte=Math.max(0,(window._wte||0)+delta);var el=document.getElementById('wte-disp');if(el)el.textContent=window._wte;}
}

async function saveWT(empId){
  var m=window._wtm||0,e=window._wte||0;
  await fbUp('employees',empId,{weeklyVisitsMorning:m,weeklyVisitsEvening:e,weeklyVisits:m+e});
  var i=emps.findIndex(function(x){return x.id===empId;});
  if(i!==-1){emps[i].weeklyVisitsMorning=m;emps[i].weeklyVisitsEvening=e;emps[i].weeklyVisits=m+e;}
  var btn=document.querySelector('[onclick*="saveWT"]');
  if(btn){btn.textContent='✓ تم';btn.style.background='#34C759';}
}


function branchAction(el){
  var eid=el.getAttribute('data-eid');
  var idx=parseInt(el.getAttribute('data-idx'));
  var action=el.getAttribute('data-action');
  if(action==='edit')editBranchByIdx(eid,idx);
  else if(action==='transfer')transferBranch(eid,idx);
  else if(action==='del')delBranch2(eid,idx);
}

function editBranchByIdx(empId,idx){
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var b=(emp.branches||[])[idx];if(!b)return;
    window._editEmpId=empId; window._editIdx=idx;
  showM('<div class="shtitle">تعديل فرع</div>'+
    '<label class="flbl">اسم الفرع</label><input class="finp" id="eb-name" value="'+b.name+'"/>'+
    '<label class="flbl">المنطقة</label><input class="finp" id="eb-region" value="'+(b.region||'')+'"/>'+
    '<label class="flbl">تاريخ البدء</label><input class="finp" type="date" id="eb-start" value="'+(b.startDate||'')+'"/>'+
    '<div class="d-grid cols-1fr-1fr gap-9 mb-11">'+
    '<div><label class="flbl">هدف صباحي</label><input class="mb-0 finp" type="number" id="eb-m" value="'+(b.targetMorning||0)+'" min="0"/></div>'+
    '<div><label class="flbl">هدف مسائي</label><input class="mb-0 finp" type="number" id="eb-e" value="'+(b.targetEvening||0)+'" min="0"/></div></div>'+
    '<label class="mt-4 flbl">الهدف الشهري (0=أسبوعي)</label><input class="finp" type="number" id="eb-mt" value="'+(b.monthlyTarget||0)+'" min="0"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="saveBranchEdit2(window._editEmpId,window._editIdx)">حفظ</button></div>');
}

async function saveBranchEdit2(empId,idx){
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var branches=[].concat(emp.branches||[]);
  var tm=parseInt(document.getElementById('eb-m').value)||0;
  var te=parseInt(document.getElementById('eb-e').value)||0;
  var mt=parseInt(document.getElementById('eb-mt').value)||0;
  var name=(document.getElementById('eb-name').value||'').trim()||branches[idx].name;
  var region=(document.getElementById('eb-region').value||'').trim();
  var bsd=(document.getElementById('eb-start')||{value:''}).value||branches[idx].startDate||'';
  // نغيّر خانات النموذج بس. باقي إعدادات الفرع (الإشراف، الجودة، المعمل، التقييمات المطلوبة، إخفاء التراخيص) تبقى زي ما هي
  branches[idx]=Object.assign({},branches[idx],{name:name,region:region,targetMorning:tm,targetEvening:te,weeklyTarget:tm+te,monthlyTarget:mt,startDate:bsd,branchId:branches[idx].branchId||''});
  document.getElementById('fok').disabled=true;
  // نقرا البطاقة من جديد قبل الحفظ: تعديل واحد ثاني على فرع ثاني ما يضيع
  var o=(emp.branches||[])[idx],nb=branches[idx];
  try{branches=(await fbEdit('employees',empId,function(c){return {branches:brPut(c.branches,o,idx,nb)};})).branches;}
  catch(e){alert('لم يُحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;return;}
  var i=emps.findIndex(function(x){return x.id===empId;});if(i!==-1)emps[i].branches=branches;
  closeM();openVisitSettings(empId);
}
// يحط الفرع nb مكان الفرع o في آخر قائمة محفوظة (برقمه، وللقديم بدون رقم بمكانه واسمه). nb=null يحذفه
function brPut(list,o,idx,nb){
  var L=[].concat(list||[]),k=o&&o.branchId?L.findIndex(function(b){return b&&b.branchId===o.branchId;}):(L[idx]&&o&&L[idx].name===o.name?idx:-1);
  if(k<0&&!nb)return L; // انحذف قبل
  if(k<0)throw new Error('تم حذف الفرع أو نقله من جهاز آخر. الرجاء إغلاق الصفحة وفتحها من جديد');
  if(nb)L[k]=nb;else L.splice(k,1);return L;
}

async function addBranch2(empId){
  var name=(document.getElementById('bn').value||'').trim();if(!name){alert('اسم الفرع مطلوب');return;}
  var region=(document.getElementById('br').value||'').trim();
  var bwtm=parseInt((document.getElementById('bwt-m')||{value:'1'}).value)||0;
  var bwte=parseInt((document.getElementById('bwt-e')||{value:'1'}).value)||0;
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var bstart=(document.getElementById('b-start')||{value:''}).value||'';
  var nb={name:name,region:region,targetMorning:bwtm,targetEvening:bwte,weeklyTarget:bwtm+bwte,monthlyTarget:0,branchId:genBranchId(),startDate:bstart},branches;
  document.getElementById('fok').disabled=true;
  try{branches=(await fbEdit('employees',empId,function(c){return {branches:(c.branches||[]).some(function(b){return b&&b.branchId===nb.branchId;})?c.branches:[].concat(c.branches||[],nb)};})).branches;}
  catch(e){alert('لم يُحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;return;}
  var i=emps.findIndex(function(x){return x.id===empId;});if(i!==-1)emps[i].branches=branches;
  closeM();openVisitSettings(empId);
}

async function delBranch2(empId,idx){
  if(!confirm('حذف هذا الفرع؟'))return;
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var o=(emp.branches||[])[idx],branches;
  try{branches=(await fbEdit('employees',empId,function(c){return {branches:brPut(c.branches,o,idx,null)};})).branches;}catch(e){alert('لم يتم الحذف: '+(e&&e.message||''));return;}
  var i=emps.findIndex(function(x){return x.id===empId;});if(i!==-1)emps[i].branches=branches;
  renderVisits();
}

function transferBranch(fromEmpId,branchIdx){
  var fromEmp=emps.find(function(e){return e.id===fromEmpId;});if(!fromEmp)return;
  var b=(fromEmp.branches||[])[branchIdx];if(!b)return;
  window._tfFromId=fromEmpId; window._tfIdx=branchIdx;
  var opts=orgSups().filter(function(e){return e.id!==fromEmpId;}).map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  showM('<div class="shtitle">نقل فرع</div>'+
    '<div class="ta-center fs-14 fw-700 c-brand mb-14">'+b.name+'</div>'+
    '<div class="fs-11 c-text-3 ta-center mb-12">سيتم نقل جميع السجلات التاريخية تلقائياً</div>'+
    '<label class="flbl">نقل إلى</label><select class="finp" id="tbto"><option value="">— اختيار —</option>'+opts+'</select>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="doTransferBranch(window._tfFromId,window._tfIdx)">نقل ✓</button></div>');
}

// سجلات الفرع من تاريخ النقل فصاعداً تنتقل للمشرف الجديد، والأقدم تبقى باسم القديم
async function trRecs(branchId,fromId,toId,toName,day){
  if(branchId){
    try{
      // visits2 — فقط من تاريخ النقل
      var visits=await fbGet('visits2');
      var toUpdate=visits.filter(function(v){return v.branchId===branchId&&v.empId===fromId&&(v.date||'')>=day;});
      for(var v=0;v<toUpdate.length;v++){await fbUp('visits2',toUpdate[v].id,{empId:toId});}
      // branchEvals — فقط من تاريخ النقل
      var bEvals=await fbGet('branchEvals');
      var bToUp=bEvals.filter(function(e){return e.branchId===branchId&&e.supervisorId===fromId&&(e.date||'')>=day;});
      for(var b2=0;b2<bToUp.length;b2++){await fbUp('branchEvals',bToUp[b2].id,{supervisorId:toId,supervisorName:toName});}
      // housingEvals — فقط من تاريخ النقل
      var hEvals=await fbGet('housingEvals');
      var hToUp=hEvals.filter(function(e){return e.branchId===branchId&&e.supervisorId===fromId&&(e.date||'')>=day;});
      for(var h2=0;h2<hToUp.length;h2++){await fbUp('housingEvals',hToUp[h2].id,{supervisorId:toId,supervisorName:toName});}
    }catch(err){console.warn('Transfer records update error:',err);return false;}
  }
  return true;
}

async function doTransferBranch(fromEmpId,branchIdx){
  var toEmpId=document.getElementById('tbto').value;if(!toEmpId){alert('الرجاء اختيار مشرف');return;}
  var fromEmp=emps.find(function(e){return e.id===fromEmpId;});
  var toEmp=emps.find(function(e){return e.id===toEmpId;});if(!fromEmp||!toEmp)return;
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ النقل...';}
  var fromBranches=[].concat(fromEmp.branches||[]);
  var branch=fromBranches[branchIdx];
  if(!branch){alert('الفرع غير موجود');if(btn){btn.disabled=false;btn.textContent='نقل';}return;}
  if(!branch.branchId){branch=Object.assign({},branch,{branchId:genBranchId()});fromBranches[branchIdx]=branch;} // بدون معرّف لا يمكن تتبع الملكية
  var branchId=branch.branchId;
  // ── نقل الفرع ──
  var toBranches=[].concat(toEmp.branches||[],[branch]);
  await fbUp('employees',toEmpId,{branches:toBranches});
  var ti=emps.findIndex(function(x){return x.id===toEmpId;});if(ti!==-1)emps[ti].branches=toBranches;
  fromBranches.splice(branchIdx,1);
  await fbUp('employees',fromEmpId,{branches:fromBranches});
  var fi=emps.findIndex(function(x){return x.id===fromEmpId;});if(fi!==-1)emps[fi].branches=fromBranches;
  // ── تحديث السجلات من تاريخ النقل فصاعداً فقط ──
  var transferDateStr=bizDate(); // اليوم التشغيلي (قبل 4 فجراً = اليوم السابق)
  await trRecs(branchId,fromEmpId,toEmpId,toEmp.name,transferDateStr);
  // حفظ سجل النقل
  await fbAdd('branchTransferLog',{
    branchId:branchId,
    branchName:branch.name,
    branchData:branch,
    fromEmpId:fromEmpId,
    fromEmpName:fromEmp.name,
    toEmpId:toEmpId,
    toEmpName:toEmp.name,
    date:transferDateStr,
    ts:Date.now()
  });
  window._branchTransferLog=(window._branchTransferLog||[]).concat([{
    branchId:branchId,branchName:branch.name,branchData:branch,
    fromEmpId:fromEmpId,toEmpId:toEmpId,date:transferDateStr,ts:Date.now()
  }]);
  closeM();
  alert('✓ تم نقل '+branch.name+' إلى '+toEmp.name+' من '+transferDateStr);
  openVisitSettings(fromEmpId);
}


// ── WEEK HELPERS ──
function _satOf(d){
  if(!(d instanceof Date)||isNaN(d.getTime()))d=new Date();
  var day=d.getDay(); // 0=Sun,6=Sat
  var diff=day===6?0:(day+1); // days back to Saturday
  var sat=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  sat.setDate(sat.getDate()-diff);
  return sat;
}
function _fmt(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
// اليوم التشغيلي بتوقيت الرياض (UTC+3): ما قبل الساعة 4 فجراً يتبع اليوم السابق
var BIZ_DAY_START_HOUR=4;
function bizDate(t){var ms=t==null?Date.now():(t instanceof Date?t.getTime():new Date(t).getTime());return new Date(ms+(3-BIZ_DAY_START_HOUR)*3600e3).toISOString().slice(0,10);}
function _ymd(ds){var p=String(ds||'').split('-');if(p.length<3)return new Date(NaN);return new Date(+p[0],+p[1]-1,+p[2]);}
function getWeekKey(){return _fmt(_satOf(_ymd(bizDate())));}
function getWeekKeyForDate(ds){var d=/^\d{4}-\d{2}-\d{2}$/.test(ds||'')?_ymd(ds):new Date(ds);return _fmt(_satOf(d));}
function getWeekLabelForKey(wk){
  if(!wk)return '';
  var parts=wk.split('-');
  if(parts.length!==3)return wk;
  var sat=new Date(parseInt(parts[0]),parseInt(parts[1])-1,parseInt(parts[2]));
  var fri=new Date(sat);fri.setDate(sat.getDate()+6);
  var opts={day:'numeric',month:'long'};
  return sat.toLocaleDateString(RS_LOC,opts)+' — '+fri.toLocaleDateString(RS_LOC,opts);
}
