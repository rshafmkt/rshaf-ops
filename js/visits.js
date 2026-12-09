// ── HOME (SUPER) ──
function renderVisits(){
  var body=document.getElementById('visits-body');if(!body)return;
  // Show pending requests
  var banner=document.getElementById('visits-req-banner');
  if(banner){
    var pending=(window._exemptRequests||[]).filter(function(r){return r.status==='pending';});
    if(pending.length){
      var bh='<div style="background:#FFFBEB;border-radius:11px;border:1.5px solid #F59E0B;padding:12px;margin-bottom:12px;">';
      bh+='<div style="font-size:13px;font-weight:700;color:#92400E;margin-bottom:8px;">⚡ طلبات إعفاء ('+pending.length+')</div>';
      pending.forEach(function(r){
        var emp=emps.find(function(e){return e.id===r.empId;})||{name:'—'};
        var rid=r._docId||r.id||'';
        bh+='<div style="background:#fff;border-radius:9px;padding:9px;margin-bottom:7px;" data-docid="'+rid+'">';
        bh+='<div style="font-size:12px;font-weight:700;margin-bottom:3px;">'+emp.name+' · '+r.date+'</div>';
        bh+='<div style="font-size:11px;color:#636366;margin-bottom:7px;">'+r.reason+'</div>';
        bh+='<div style="display:flex;gap:6px;">';
        bh+='<button onclick="xApproveById(this)" style="flex:1;padding:7px;background:#ECFDF5;color:#16A34A;border:none;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;">✓ موافقة</button>';
        bh+='<button onclick="xRejectById(this)" style="flex:1;padding:7px;background:#FEF2F2;color:#DC2626;border:none;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;">✗ رفض</button>';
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
  if(!empId){body.innerHTML='<div class="load-st">اختر موظفاً</div>';return;}
  var emp=emps.find(function(e){return e.id===empId;});
  if(!emp){body.innerHTML='<div class="load-st">اختر موظفاً</div>';return;}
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
  var h=periodSelectorHtml(P.key,'changeAdminVisitWeek','shiftAdminVisitWeek')+'<div style="background:#fff;border-radius:13px;border:1px solid #E5E5EA;padding:15px;margin-bottom:14px;">'+
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:9px;">'+
    '<div><div style="font-size:13px;font-weight:600;">'+(P.key===curP.key?'هذا الأسبوع':'أسبوع سابق')+'</div>'+
    '<div style="font-size:11px;color:#8E8E93;">'+periodLabel(P)+'</div></div>'+
    '<div style="text-align:center;"><div style="font-size:22px;font-weight:700;color:'+pctColor+';">'+effectiveDone+'/'+(weekTarget_calc||effectiveTarget)+'</div>'+
    '<div style="font-size:10px;color:#8E8E93;">'+(exemptCredit?done+' زيارة + '+exemptCredit+' إعفاء':'زيارة')+'</div></div></div>'+
    '<div style="height:7px;background:#F2F2F7;border-radius:4px;overflow:hidden;">'+
    '<div style="height:100%;width:'+pct+'%;background:'+pctColor+';border-radius:4px;"></div></div>'+
    '<div style="display:flex;justify-content:space-between;margin-top:5px;">'+
    '<span style="font-size:10px;color:#8E8E93;">'+pct+'%'+(exemptDaysArr.length?' · ⚡ '+exemptDaysArr.length+' يوم معفى':'')+'</span>'+
    '<div style="display:flex;gap:6px;">'+'<button onclick="openAdminExemption(this)" data-empid="'+empId+'" data-wk="'+week+'" style="font-size:10px;color:#D97706;background:#FEF3C7;border:none;border-radius:6px;padding:3px 8px;cursor:pointer;">⚡ إعفاء</button>'+'<button onclick="openVisitSettings(\''+empId+'\')" style="font-size:10px;color:#003B72;background:none;border:none;cursor:pointer;">⚙️ إعداد</button>'+'</div>'+
    '</div></div>';
  if(!branches.length){
    h+='<div class="empty-st"><div style="font-size:36px;">🗺️</div><div style="font-size:13px;margin-top:10px;">لا توجد فروع<br>اضغط إعداد ⚙️</div></div>';
    body.innerHTML=h;return;
  }
  h+='<div class="sechd">الفروع</div>';
  h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">';
  branches.forEach(function(b,i){
    var brV=weekVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var mV=brV.filter(function(v){return v.time==='morning';}).length;
    var eV=brV.filter(function(v){return v.time==='evening';}).length;
    var tM=b.targetMorning||0; var tE=b.targetEvening||0; // هدف الدوام الأسبوعي، وهدف الفرع في الجزء بنسبة أيامه
    var bTarget=Math.round((tM+tE)*_pShare+1e-9)||1;
    var counted=Math.min(Math.min(mV,tM)+Math.min(eV,tE),bTarget);
    var bPct=Math.min(100,Math.round(counted/bTarget*100));
    var bColor=bPct>=100?'#34C759':counted>0?'#FF9500':'#C7C7CC';
    var isMonthly=b.monthlyTarget>0;
    h+='<div style="background:'+(counted>0?'#F5FFF7':'#fff')+';border-radius:12px;border:1.5px solid '+(bPct>=100?'#34C759':counted>0?'#FF9500':'#E5E5EA')+';padding:12px;cursor:pointer;" data-bidx="'+i+'" data-bid="'+(b.branchId||'')+'" data-empid="'+empId+'" onclick="handleAdminBranchClick(this)">'+
      '<div style="font-size:12px;font-weight:600;color:#1C1C1E;margin-bottom:2px;">'+b.name+'</div>'+
      (b.region?'<div style="font-size:10px;color:#8E8E93;margin-bottom:3px;">'+b.region+'</div>':'')+
      (isMonthly?'<div style="font-size:9px;color:#92400E;background:#FEF3C7;border-radius:4px;padding:1px 5px;display:inline-block;margin-bottom:3px;">شهري: '+b.monthlyTarget+'</div>':
      '<div style="display:flex;gap:5px;margin-bottom:3px;">'+
      '<span style="font-size:10px;background:#FFFBEB;color:#92400E;padding:1px 5px;border-radius:4px;">☀️ '+Math.min(mV,tM)+'/'+tM+'</span>'+
      '<span style="font-size:10px;background:#E8EFF8;color:#002A52;padding:1px 5px;border-radius:4px;">🌙 '+Math.min(eV,tE)+'/'+tE+'</span>'+
      (mV>tM||eV>tE?'<span style="font-size:9px;color:#8E8E93;">+'+(Math.max(0,mV-tM)+Math.max(0,eV-tE))+'</span>':'')+
      '</div>')+
      '<div style="font-size:10px;font-weight:600;color:'+bColor+';">'+(bPct>=100?'✓ مكتمل':counted+'/'+bTarget)+'</div>'+
      '</div>';
  });
  h+='</div>';
  h+=ovBranchesSectionHtml(emp,wkSat,wkFri,curRole==='super');
  if(weekVisits.length){
    h+='<div class="sechd">سجل الأسبوع</div>';
    weekVisits.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'');}).forEach(function(v){
      var b=branches.find(function(br){return br&&((v.branchId&&br.branchId===v.branchId)||(br.branchId===undefined&&parseInt(v.branchIdx)>=0));})||branches[parseInt(v.branchIdx)];
      h+='<div style="background:#fff;border-radius:10px;border:1px solid #E5E5EA;padding:10px 12px;margin-bottom:8px;display:flex;align-items:flex-start;gap:9px;">'+
        '<div style="font-size:18px;">'+(v.time==='morning'?'☀️':'🌙')+'</div>'+
        '<div style="flex:1;"><div style="font-size:13px;font-weight:600;">'+(b?b.name:_branchNameById(v.branchId))+'</div>'+
        '<div style="font-size:11px;color:#8E8E93;">'+(v.time==='morning'?'صباحي':'مسائي')+' · '+v.date+'</div>'+
        (v.note?'<div style="font-size:11px;color:#003B72;margin-top:2px;">'+v.note+'</div>':'')+
        '</div>'+
        '<div style="display:flex;flex-direction:column;gap:4px;">'+
        (b?'<button onclick="admEditVisitDay(this)" data-empid="'+empId+'" data-bidx="'+branches.indexOf(b)+'" data-bid="'+(b.branchId||'')+'" data-date="'+v.date+'" style="font-size:10px;color:#003B72;padding:3px 8px;background:#F3F7FC;border:none;border-radius:5px;cursor:pointer;">تعديل</button>':'')+
        '<button onclick="delVisit(\''+v.id+'\')" style="font-size:10px;color:#DC2626;padding:3px 8px;background:#FEF2F2;border:none;border-radius:5px;cursor:pointer;">حذف</button></div>'+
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

function renderDailyPage(){
  var body=document.getElementById('daily-body');if(!body)return;
  fbGet('dailyReports').then(function(dr){
    dailyReports={};
    dr.forEach(function(d){
      var k=d.empId+'_'+d.date+'_'+(d.isReport?'rpt':(d.branchIdx!==undefined?d.branchIdx:'x'));
      dailyReports[k]=d;
    });
    renderAdminDailyHome(body);
  });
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
      h+='<div style="display:flex;justify-content:space-between;font-size:10px;padding:2px 0;border-bottom:1px dotted #F2F2F7;">';
      h+='<span style="color:#636366;">'+wk.start+' ← '+wk.end+'</span>';
      h+='<span style="font-weight:700;color:'+wc+';">'+wk.actual+'/'+wk.target+' ('+wk.pct+'%)</span>';
      h+='</div>';
    });
  } else if(sec.label==='التقارير اليومية'){
    var de=evalDailyReports(emp,year,month);
    h+='<div style="font-size:10px;color:#636366;padding:2px 0;">أيام العمل في الشهر: <b>'+de.workDaysInMonth+'</b></div>';
    h+='<div style="font-size:10px;color:#636366;padding:2px 0;">التقارير المرفوعة: <b style="color:'+sc+';">'+de.passedDays+'</b></div>';
    if(de.workDaysInMonth>de.passedDays){
      h+='<div style="font-size:10px;color:#DC2626;padding:2px 0;">الأيام الناقصة: '+(de.workDaysInMonth-de.passedDays)+'</div>';
    }
    if(de.late){
      h+='<div style="font-size:10px;color:#DC2626;padding:2px 0;">⚠️ تقارير متأخرة (بعد 4 فجراً — لا تُحتسب): <b>'+de.late+'</b></div>';
    }
    h+='<div style="font-size:9px;color:#8E8E93;padding:2px 0;">المطلوب 6 تقارير أسبوعياً (يوم أوف واحد مرن)، والأسبوع المشترك بين شهرين يُقسم بالأيام</div>';
    h+=dailyMissingHtml(de);
  } else if(sec.label==='تقييمات الموظفين'){
    var empEvalReq=emp.empEvalCount||1;
    (evalEmpRating(emp,year,month).rows||[]).forEach(function(r){
      var ok=r.required&&r.done>=empEvalReq;
      h+='<div style="display:flex;justify-content:space-between;font-size:10px;padding:2px 0;border-bottom:1px dotted #F2F2F7;">';
      h+='<span style="color:'+(r.required?'#1C1C1E':'#8E8E93')+';">'+r.name+(r.onLeave?' 🌴':'')+'</span>';
      if(!r.required){
        h+='<span style="color:#8E8E93;">'+(r.onLeave?'إجازة — مستثنى':'منقول — مستثنى')+'</span>';
      } else {
        h+='<span style="font-weight:700;color:'+(ok?'#16A34A':'#DC2626')+';">'+r.done+'/'+empEvalReq+'</span>';
      }
      h+='</div>';
    });
  } else if(sec.label==='تقييمات الفروع'){
    (evalBranchRating(emp,year,month).rows||[]).forEach(function(r){
      h+='<div style="display:flex;justify-content:space-between;font-size:10px;padding:2px 0;border-bottom:1px dotted #F2F2F7;">';
      h+='<span style="color:#1C1C1E;">'+r.name+(r.historical?' <span style="color:#8E8E93;">(منقول)</span>':'')+'</span>';
      h+='<span style="font-weight:700;color:'+(r.done>=r.required?'#16A34A':'#DC2626')+';">'+r.count+'/'+r.required+'</span>';
      h+='</div>';
    });
  } else if(sec.label==='تقييم المعمل'){
    var lr=evalLabRating(emp,year,month);
    h+='<div style="font-size:10px;color:#636366;">مرفوع: <b style="color:'+sc+';">'+lr.done+'</b> من <b>'+lr.required+'</b></div>';
  } else if(sec.label==='تقارير السكن'){
    var hr=evalHousingRating(emp,year,month);
    h+='<div style="font-size:10px;color:#636366;">مرفوع: <b style="color:'+sc+';">'+hr.done+'</b> من <b>'+hr.required+'</b> فرع</div>';
  } else if(sec.label==='تقرير المستودع'){
    var wr=evalWarehouseRating(emp,year,month);
    h+='<div style="font-size:10px;color:#636366;">مرفوع: <b style="color:'+sc+';">'+wr.done+'</b> من <b>'+wr.required+'</b></div>';
  } else {
    // المهام / الواتس / مشاكل الموظفين
    h+='<div style="font-size:10px;color:#636366;">'+sec.detail+'</div>';
  }
  return h;
}

function renderReview(){
  initMonthSel();
  var body=document.getElementById('rev-body');if(!body)return;
  if(!emps.length){body.innerHTML='<div class="empty-st"><div style="font-size:44px;">📊</div><div style="font-size:13px;margin-top:10px;">لا يوجد موظفون</div></div>';return;}
  var sel=document.getElementById('rev-month');
  var monthStr=sel?sel.value:'';
  if(!monthStr){body.innerHTML='<div class="load-st">اختر الشهر</div>';return;}
  var parts=monthStr.split('-');
  var year=parseInt(parts[0]),month=parseInt(parts[1])-1;
  var h='';

  emps.forEach(function(emp,idx){
    var sections=_calcSupSections(emp,year,month);
    var totalPts=sections.reduce(function(s,x){return s+x.pts;},0);
    var earnedPts=sections.reduce(function(s,x){return s+x.earned;},0);
    var deductions=sections.reduce(function(s,x){return s+(x.deduction||0);},0);
    var finalPts=Math.max(0,earnedPts-deductions);
    var finalPct=totalPts>0?Math.min(100,Math.round(finalPts/totalPts*100)):0;
    var fc=finalPct>=90?'#16A34A':finalPct>=70?'#D97706':finalPct>=50?'#F97316':'#DC2626';
    var grade=finalPct>=90?'ممتاز':finalPct>=70?'جيد جداً':finalPct>=50?'جيد':'يحتاج تحسين';
    var dash=Math.round(175.9*finalPct/100);

    h+='<div class="card" data-empid="'+emp.id+'" style="margin-bottom:14px;">';
    // رأس البطاقة
    h+='<div style="display:flex;align-items:center;gap:11px;margin-bottom:12px;">';
    h+='<div class="av '+['a0','a1','a2','a3','a4'][idx%5]+'" style="width:46px;height:46px;font-size:17px;">'+(emp.name||'؟')[0]+'</div>';
    h+='<div style="flex:1;"><div style="font-size:16px;font-weight:700;">'+emp.name+'</div>';
    h+='<div style="font-size:11px;color:#8E8E93;">'+(emp.role||'مشرف')+'</div></div>';
    // دائرة النسبة
    h+='<div style="position:relative;width:64px;height:64px;">';
    h+='<svg width="64" height="64" style="transform:rotate(-90deg);">'+
      '<circle cx="32" cy="32" r="26" fill="none" stroke="#E5E5EA" stroke-width="7"/>'+
      '<circle cx="32" cy="32" r="26" fill="none" stroke="'+fc+'" stroke-width="7" stroke-dasharray="'+dash+' 163.4" stroke-linecap="round"/>'+
      '</svg>';
    h+='<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);text-align:center;">';
    h+='<div style="font-size:13px;font-weight:800;color:'+fc+';">'+finalPct+'%</div></div></div></div>';

    // ملخص النقاط
    if(totalPts>0){
      h+='<div style="display:flex;align-items:center;justify-content:space-between;background:#F9F9FB;border-radius:9px;padding:8px 12px;margin-bottom:10px;">';
      h+='<span style="font-size:12px;color:#636366;">'+finalPts.toFixed(1)+' / '+totalPts+' نقطة</span>';
      h+='<span style="font-size:12px;font-weight:700;color:'+fc+';">'+grade+'</span>';
      if(deductions>0)h+='<span style="font-size:11px;color:#DC2626;">−'+deductions.toFixed(1)+' خصم</span>';
      h+='</div>';

      // أقسام — accordion
      sections.forEach(function(sec,si){
        var sc=sec.pct>=90?'#16A34A':sec.pct>=70?'#D97706':sec.pct>=50?'#F97316':'#DC2626';
        var accId='acc-'+emp.id+'-'+si;
        h+='<div style="border-bottom:1px solid #F2F2F7;">';
        // رأس القسم
        h+='<div style="display:flex;align-items:center;gap:8px;padding:8px 0;cursor:pointer;" onclick="toggleAcc(\''+accId+'\')">';
        h+='<span style="font-size:14px;">'+sec.icon+'</span>';
        h+='<div style="flex:1;">';
        h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px;">';
        h+='<span style="font-size:11px;font-weight:600;">'+sec.label+'</span>';
        h+='<span style="font-size:11px;font-weight:800;color:'+sc+';">'+sec.earned.toFixed(1)+'/'+sec.pts+'</span></div>';
        h+='<div style="height:4px;background:#E5E5EA;border-radius:2px;overflow:hidden;">';
        h+='<div style="height:100%;width:'+Math.min(100,sec.pct)+'%;background:'+sc+';border-radius:2px;"></div></div></div>';
        h+='<div style="display:flex;align-items:center;gap:6px;">';
        h+='<span style="font-size:11px;color:'+sc+';font-weight:700;min-width:36px;text-align:left;">'+sec.pct+'%</span>';
        h+='<span id="arr-'+accId+'" style="font-size:11px;color:#8E8E93;transition:transform .2s;">▼</span>';
        h+='</div></div>';
        // تفاصيل مخفية
        h+='<div id="'+accId+'" style="display:none;padding:6px 0 10px 22px;">';
        h+=_secDetailsHtml(sec,emp,year,month);
        h+='</div>';
        h+='</div>';
      });
    } else {
      h+='<div style="text-align:center;padding:10px;font-size:12px;color:#8E8E93;">لم تُحدد نقاط لهذا المشرف — <button onclick="openSetEmpPointsById(this)" style="color:#003B72;background:none;border:none;font-size:12px;cursor:pointer;font-weight:600;">تحديد الآن</button></div>';
    }

    // أزرار
    h+='<div style="display:flex;gap:8px;margin-top:10px;">';
    h+='<button onclick="openSetEmpPointsById(this)" style="flex:1;padding:8px;background:#F2F2F7;border:none;border-radius:8px;font-size:12px;color:#003B72;font-weight:600;cursor:pointer;">⚙️ نقاط الأقسام</button>';
    h+='<button onclick="printMonthlyReviewById(this)" style="padding:8px 12px;background:#F2F2F7;border:none;border-radius:8px;font-size:12px;color:#636366;cursor:pointer;">🖨️</button>';
    h+='</div>';
    h+='</div>';
  });
  body.innerHTML=h;
}


// ── BRANCH DATA ──
var RAMI_BRANCHES=[
  {name:'رياض الخبراء',  region:'القصيم', targetMorning:2, targetEvening:2, weeklyTarget:4, monthlyTarget:0},
  {name:'الرس روسيل',    region:'الرس',   targetMorning:2, targetEvening:2, weeklyTarget:4, monthlyTarget:0},
  {name:'الرس سلتي',     region:'الرس',   targetMorning:2, targetEvening:2, weeklyTarget:4, monthlyTarget:0},
  {name:'البدائع',        region:'القصيم', targetMorning:2, targetEvening:2, weeklyTarget:4, monthlyTarget:0},
  {name:'عنيزة الفاخرية',region:'عنيزة',  targetMorning:2, targetEvening:2, weeklyTarget:4, monthlyTarget:0},
  {name:'بريدة قرطبة',   region:'بريدة',  targetMorning:1, targetEvening:1, weeklyTarget:2, monthlyTarget:0},
  {name:'بريدة البساتين',region:'بريدة',  targetMorning:1, targetEvening:1, weeklyTarget:2, monthlyTarget:0},
  {name:'بريدة الملك خالد',region:'بريدة',targetMorning:1, targetEvening:1, weeklyTarget:2, monthlyTarget:0},
  {name:'بريدة الملك سلمان',region:'بريدة',targetMorning:1,targetEvening:1, weeklyTarget:2, monthlyTarget:0},
  {name:'بريدة علي',     region:'بريدة',  targetMorning:1, targetEvening:1, weeklyTarget:2, monthlyTarget:0},
  {name:'معمل حلا',      region:'',       targetMorning:0, targetEvening:2, weeklyTarget:2, monthlyTarget:0},
];
var HAITHAM_BRANCHES=[
  {name:'بريدة قرطبة',   region:'بريدة',  targetMorning:3, targetEvening:3, weeklyTarget:6, monthlyTarget:0},
  {name:'بريدة البساتين',region:'بريدة',  targetMorning:3, targetEvening:3, weeklyTarget:6, monthlyTarget:0},
  {name:'بريدة الملك خالد',region:'بريدة',targetMorning:3, targetEvening:3, weeklyTarget:6, monthlyTarget:0},
  {name:'بريدة الملك سلمان',region:'بريدة',targetMorning:3,targetEvening:3, weeklyTarget:6, monthlyTarget:0},
  {name:'بريدة علي',     region:'بريدة',  targetMorning:3, targetEvening:3, weeklyTarget:6, monthlyTarget:0},
];

async function initBranchData(){
  var rami=emps.find(function(e){return e.name&&e.name.includes('رامي');});
  var haitham=emps.find(function(e){return e.name&&e.name.includes('هيثم');});
  function needsUpdate(emp){
    if(!emp)return false;
    var br=emp.branches||[];
    if(!br.length)return true;
    return br.some(function(b){return !b||typeof b!=='object'||!b.name;});
  }
  if(rami&&needsUpdate(rami)){
    await fbUp('employees',rami.id,{branches:RAMI_BRANCHES,weeklyVisits:34,weeklyVisitsMorning:16,weeklyVisitsEvening:18});
    var ri=emps.findIndex(function(x){return x.id===rami.id;});
    if(ri!==-1){emps[ri].branches=RAMI_BRANCHES;emps[ri].weeklyVisits=34;emps[ri].weeklyVisitsMorning=16;emps[ri].weeklyVisitsEvening=18;}
  }
  if(haitham&&needsUpdate(haitham)){
    await fbUp('employees',haitham.id,{branches:HAITHAM_BRANCHES,weeklyVisits:30,weeklyVisitsMorning:15,weeklyVisitsEvening:15});
    var hi=emps.findIndex(function(x){return x.id===haitham.id;});
    if(hi!==-1){emps[hi].branches=HAITHAM_BRANCHES;emps[hi].weeklyVisits=30;emps[hi].weeklyVisitsMorning=15;emps[hi].weeklyVisitsEvening=15;}
  }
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
  window._mornCount=mc; window._eveCount=ec;
  showM('<div class="shtitle">'+brName+'</div>'+
    '<label class="flbl">تاريخ الزيارة</label>'+
    '<input class="finp" id="vdate" type="date" value="'+today+'" onchange="updateAdminVisitDate()"/>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;">'+
    '<div style="background:#FFFBEB;border:2px solid #F59E0B;border-radius:14px;padding:16px;text-align:center;">'+
    '<div style="font-size:28px;margin-bottom:4px;">☀️</div>'+
    '<div style="font-size:12px;font-weight:600;color:#92400E;margin-bottom:10px;">صباحي</div>'+
    '<div style="display:flex;align-items:center;justify-content:center;gap:10px;">'+
    '<button onclick="adjAdminVisit(\'morning\',-1)" style="width:34px;height:34px;background:#F59E0B;color:#fff;border:none;border-radius:50%;font-size:20px;font-weight:700;cursor:pointer;">−</button>'+
    '<span id="amc" style="font-size:26px;font-weight:800;color:#92400E;min-width:30px;">'+mc+'</span>'+
    '<button onclick="adjAdminVisit(\'morning\',1)" style="width:34px;height:34px;background:#F59E0B;color:#fff;border:none;border-radius:50%;font-size:20px;font-weight:700;cursor:pointer;">+</button>'+
    '</div></div>'+
    '<div style="background:#E8EFF8;border:2px solid #1F5A96;border-radius:14px;padding:16px;text-align:center;">'+
    '<div style="font-size:28px;margin-bottom:4px;">🌙</div>'+
    '<div style="font-size:12px;font-weight:600;color:#002A52;margin-bottom:10px;">مسائي</div>'+
    '<div style="display:flex;align-items:center;justify-content:center;gap:10px;">'+
    '<button onclick="adjAdminVisit(\'evening\',-1)" style="width:34px;height:34px;background:#1F5A96;color:#fff;border:none;border-radius:50%;font-size:20px;font-weight:700;cursor:pointer;">−</button>'+
    '<span id="aec" style="font-size:26px;font-weight:800;color:#002A52;min-width:30px;">'+ec+'</span>'+
    '<button onclick="adjAdminVisit(\'evening\',1)" style="width:34px;height:34px;background:#1F5A96;color:#fff;border:none;border-radius:50%;font-size:20px;font-weight:700;cursor:pointer;">+</button>'+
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
  var v=visitsList.filter(function(x){return x.empId===empId&&vMatchBranch(x,window._vBrId,idx)&&x.date===date;});
  window._mornCount=v.filter(function(x){return x.time==='morning';}).length;
  window._eveCount=v.filter(function(x){return x.time==='evening';}).length;
  var mc=document.getElementById('amc');var ec=document.getElementById('aec');
  if(mc)mc.textContent=window._mornCount;
  if(ec)ec.textContent=window._eveCount;
}

function adjAdminVisit(type,delta){
  if(type==='morning'){window._mornCount=Math.max(0,(window._mornCount||0)+delta);var el=document.getElementById('amc');if(el)el.textContent=window._mornCount;}
  else{window._eveCount=Math.max(0,(window._eveCount||0)+delta);var el=document.getElementById('aec');if(el)el.textContent=window._eveCount;}
}

async function saveAdminVisitCounts(empId,idx){
  empId=String(empId); idx=parseInt(idx);
  var dateEl=document.getElementById('vdate');
  var date=dateEl?dateEl.value:'';
  if(!date){alert('حدد التاريخ');return;}
  var tMorn=parseInt(window._mornCount)||0;
  var tEve=parseInt(window._eveCount)||0;
  var note=(document.getElementById('vn').value||'').trim();
  var wk=getWeekKeyForDate(date);
  var fok=document.getElementById('fok');
  if(fok){fok.disabled=true;fok.textContent='جاري الحفظ...';}
  var brId=window._vBrId||'';
  var toDelete=visitsList.filter(function(v){return String(v.empId)===empId&&vMatchBranch(v,brId,idx)&&v.date===date;});
  for(var d=0;d<toDelete.length;d++){await fbDel('visits2',toDelete[d].id);}
  visitsList=visitsList.filter(function(v){return !(String(v.empId)===empId&&vMatchBranch(v,brId,idx)&&v.date===date);});
  for(var m=0;m<tMorn;m++){
    var data={empId:empId,branchIdx:idx,branchId:brId,time:'morning',note:m===0?note:'',date:date,weekKey:wk,createdAt:new Date().toISOString()};
    var res=await fbAdd('visits2',data);var nid=res&&res.name?res.name.split('/').pop():'v'+Date.now()+m;
    visitsList.push(Object.assign({id:nid},data));
  }
  for(var e=0;e<tEve;e++){
    var data={empId:empId,branchIdx:idx,branchId:brId,time:'evening',note:e===0&&!tMorn?note:'',date:date,weekKey:wk,createdAt:new Date().toISOString()};
    var res=await fbAdd('visits2',data);var nid=res&&res.name?res.name.split('/').pop():'v'+Date.now()+e;
    visitsList.push(Object.assign({id:nid},data));
  }
  closeM(); renderVisits();
}


// ── INIT VISITS/DAILY ──
function initVisitsPage(){
  var sel=document.getElementById('visits-emp-sel');
  if(sel)sel.innerHTML=emps.map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  window._adminVisitPeriod=null;
  Promise.all([loadExemptions(),fbGet('exemptRequests').then(function(r){window._exemptRequests=r||[];})]).then(function(){
    fbGet('visits2').then(function(r){visitsList=r;visitsLoaded=true;renderVisits();});
  });
}

function initDailyPage(){
  var body=document.getElementById('daily-body');if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  fbGet('dailyReports').then(function(dr){
    dailyReports={};
    dr.forEach(function(d){dailyReports[d.empId+'_'+d.date+'_'+(d.isReport?'rpt':(d.branchIdx!==undefined?d.branchIdx:'x'))]=d;});
    renderAdminDailyHome(body);
  });
}

// ── EVAL VISITS ──
function isWorkDay(date){return new Date(date).getDay()!==5;}
function countWorkDaysInRange(start,end){var count=0,cur=new Date(start);cur.setHours(0,0,0,0);var e=new Date(end);e.setHours(0,0,0,0);while(cur<=e){if(isWorkDay(cur))count++;cur.setDate(cur.getDate()+1);}return count;}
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
  var h='<div class="sechd">'+(supType(emp)==='quality'?'🔍 فروع الجودة — اضغط على الفرع للزيارة والتقييم':'👁️ فروع مدير التشغيل — زيارة فقط')+'</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">';
  ov.forEach(function(b){
    var bv=(visitsList||[]).filter(function(v){return v.empId===emp.id&&v.branchId===b.branchId&&v.date>=s&&v.date<=e;});
    var mV=bv.filter(function(v){return v.time==='morning';}).length,eV=bv.length-mV;
    var tM=b.targetMorning,tE=b.targetEvening,t=Math.round((tM+tE)*Math.min(1,b._share)+1e-9),c=Math.min(Math.min(mV,tM)+Math.min(eV,tE),t);
    var full=t>0&&c>=t;
    h+='<div style="background:'+(c>0?'#F5FFF7':'#FAFAFF')+';border-radius:12px;border:1.5px dashed '+(full?'#34C759':c>0?'#FF9500':'#A5B4FC')+';padding:12px;cursor:pointer;" data-bid="'+b.branchId+'" data-empid="'+emp.id+'" data-bname="'+b.name+'" onclick="'+(isAdmin?'handleAdminOvBranchClick(this)':'handleOvBranchClick(this)')+'">'+
      '<div style="font-size:12px;font-weight:600;margin-bottom:2px;">'+b.name+'</div>'+
      '<div style="font-size:10px;color:#8E8E93;margin-bottom:3px;">الأساسي: '+_empName(b._primaryId)+'</div>'+
      '<div style="display:flex;gap:4px;margin-bottom:3px;"><span style="font-size:10px;background:#FFFBEB;color:#92400E;padding:1px 5px;border-radius:4px;">☀️ '+Math.min(mV,tM)+'/'+tM+'</span><span style="font-size:10px;background:#E8EFF8;color:#002A52;padding:1px 5px;border-radius:4px;">🌙 '+Math.min(eV,tE)+'/'+tE+'</span></div>'+
      '<div style="font-size:10px;font-weight:600;color:'+(full?'#34C759':'#636366')+';">'+(t?(full?'✓ مكتمل':c+'/'+t):'بدون هدف')+'</div></div>';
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
    var c=Math.min(Math.min(mV,tMf)+Math.min(eV,tEf),Math.ceil(tb-1e-9));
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
  h+='<div style="background:#fff;border-radius:13px;border:1px solid #E5E5EA;padding:15px;margin-bottom:14px;">'+
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:9px;">'+
    '<div><div style="font-size:12px;font-weight:600;">'+(P.key===curP.key?'هذا الأسبوع':'الأسبوع المحدد')+'</div><div style="font-size:11px;color:#8E8E93;">'+periodLabel(P)+'</div></div>'+
    '<div style="text-align:center;"><div style="font-size:22px;font-weight:700;color:'+pctColor+';">'+effectiveDoneSup+'/'+effectiveTarget+'</div><div style="font-size:10px;color:#8E8E93;">'+(supExemptCredit?done+' زيارة + '+supExemptCredit+' إعفاء':'زيارة')+'</div></div></div>'+
    '<div style="height:7px;background:#F2F2F7;border-radius:4px;overflow:hidden;"><div style="height:100%;width:'+pct+'%;background:'+pctColor+';border-radius:4px;"></div></div></div>';
  h+='<div style="margin-top:8px;margin-bottom:12px;">'+((window._exemptRequests||[]).find(function(r){return r.empId===emp.id&&r.weekKey===week&&r.status==="pending";})?'<div style="background:#FFFBEB;border-radius:7px;padding:6px 10px;font-size:11px;color:#92400E;">⏳ طلب قيد المراجعة</div>':((window._exemptRequests||[]).find(function(r){return r.empId===emp.id&&r.weekKey===week&&r.status==="approved";})?'<div style="background:#ECFDF5;border-radius:7px;padding:6px 10px;font-size:11px;color:#065F46;font-weight:600;">✓ موافق على الإعفاء</div>':'<button onclick="openExemptRequestFn()" style="width:100%;padding:7px;background:#F9F9FB;color:#636366;border:1px dashed #C7C7CC;border-radius:7px;font-size:11px;cursor:pointer;">⚡ طلب إعفاء من زيارة</button>'))+'</div>';
  if(!branches.length&&!getOversightBranches(emp,wkSat,wkFri).length){h+='<div class="empty-st"><div style="font-size:36px;">🗺️</div><div style="font-size:13px;margin-top:10px;">لا توجد فروع</div></div>';body.innerHTML=h;return;}
  h+=branches.length?'<div class="sechd">الفروع — اضغط لتسجيل</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">':'<div>';
  branches.forEach(function(b,i){
    var brV=weekVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var mV=brV.filter(function(v){return v.time==='morning';}).length;
    var eV=brV.filter(function(v){return v.time==='evening';}).length;
    var tM=b.targetMorning||0,tE=b.targetEvening||0; // هدف الدوام الأسبوعي، وهدف الفرع في الجزء بنسبة أيامه
    var bTarget=Math.round((tM+tE)*_pShare+1e-9)||1;
    var counted=Math.min(Math.min(mV,tM)+Math.min(eV,tE),bTarget);
    var bPct=Math.min(100,Math.round(counted/bTarget*100));
    var bColor=bPct>=100?'#34C759':counted>0?'#FF9500':'#C7C7CC';
    h+='<div style="background:'+(counted>0?'#F5FFF7':'#fff')+';border-radius:12px;border:1.5px solid '+(bPct>=100?'#34C759':counted>0?'#FF9500':'#E5E5EA')+';padding:12px;cursor:pointer;" data-bidx="'+i+'" data-bid="'+(b.branchId||'')+'" onclick="handleBranchClick(this)">'+
      '<div style="font-size:12px;font-weight:600;margin-bottom:2px;">'+b.name+'</div>'+
      (b.region?'<div style="font-size:10px;color:#8E8E93;margin-bottom:3px;">'+b.region+'</div>':'')+
      (b.monthlyTarget?'<div style="font-size:9px;color:#92400E;background:#FEF3C7;border-radius:4px;padding:1px 5px;display:inline-block;margin-bottom:3px;">شهري: '+b.monthlyTarget+'</div>':
      '<div style="display:flex;gap:4px;margin-bottom:3px;"><span style="font-size:10px;background:#FFFBEB;color:#92400E;padding:1px 5px;border-radius:4px;">☀️ '+Math.min(mV,tM)+'/'+tM+'</span><span style="font-size:10px;background:#E8EFF8;color:#002A52;padding:1px 5px;border-radius:4px;">🌙 '+Math.min(eV,tE)+'/'+tE+'</span></div>')+
      '<div style="font-size:10px;font-weight:600;color:'+bColor+';">'+(bPct>=100?'✓ مكتمل':counted+'/'+bTarget)+'</div></div>';
  });
  h+='</div>';
  h+=ovBranchesSectionHtml(emp,wkSat,wkFri,curRole==='super');
  if(weekVisits.length){
    h+='<div class="sechd">سجل الأسبوع</div>';
    weekVisits.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'');}).forEach(function(v){
      var b=branches.find(function(br){return br&&((v.branchId&&br.branchId===v.branchId)||(!v.branchId&&branches.indexOf(br)===parseInt(v.branchIdx)));});if(!b)b=branches[parseInt(v.branchIdx)];
      h+='<div style="background:#fff;border-radius:10px;border:1px solid #E5E5EA;padding:10px 12px;margin-bottom:8px;display:flex;align-items:flex-start;gap:9px;">'+
        '<div style="font-size:18px;">'+(v.time==='morning'?'☀️':'🌙')+'</div>'+
        '<div style="flex:1;"><div style="font-size:13px;font-weight:600;">'+(b?b.name:_branchNameById(v.branchId))+'</div>'+
        '<div style="font-size:11px;color:#8E8E93;">'+(v.time==='morning'?'صباحي':'مسائي')+' · '+v.date+'</div>'+
        (v.note?'<div style="font-size:11px;color:#003B72;margin-top:2px;">'+v.note+'</div>':'')+
        '</div><button onclick="delSupVisit(\''+v.id+'\')" style="font-size:10px;color:#DC2626;padding:3px 8px;background:#FEF2F2;border:none;border-radius:5px;cursor:pointer;">حذف</button></div>';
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
  window._mornCount=mc;window._eveCount=ec;
  showM('<div class="shtitle">'+brName+'</div>'+
    '<label class="flbl">تاريخ الزيارة</label><input class="finp" id="svdate" type="date" value="'+today+'"/>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;">'+
    '<div style="background:#FFFBEB;border:2px solid #F59E0B;border-radius:14px;padding:16px;text-align:center;">'+
    '<div style="font-size:28px;">☀️</div><div style="font-size:12px;font-weight:600;color:#92400E;margin-bottom:10px;">صباحي</div>'+
    '<div style="display:flex;align-items:center;justify-content:center;gap:10px;">'+
    '<button onclick="adjVisit(0,-1)" style="width:34px;height:34px;background:#F59E0B;color:#fff;border:none;border-radius:50%;font-size:20px;cursor:pointer;">−</button>'+
    '<span id="mc" style="font-size:26px;font-weight:800;color:#92400E;min-width:30px;">'+mc+'</span>'+
    '<button onclick="adjVisit(0,1)" style="width:34px;height:34px;background:#F59E0B;color:#fff;border:none;border-radius:50%;font-size:20px;cursor:pointer;">+</button>'+
    '</div></div>'+
    '<div style="background:#E8EFF8;border:2px solid #1F5A96;border-radius:14px;padding:16px;text-align:center;">'+
    '<div style="font-size:28px;">🌙</div><div style="font-size:12px;font-weight:600;color:#002A52;margin-bottom:10px;">مسائي</div>'+
    '<div style="display:flex;align-items:center;justify-content:center;gap:10px;">'+
    '<button onclick="adjVisit(1,-1)" style="width:34px;height:34px;background:#1F5A96;color:#fff;border:none;border-radius:50%;font-size:20px;cursor:pointer;">−</button>'+
    '<span id="ec" style="font-size:26px;font-weight:800;color:#002A52;min-width:30px;">'+ec+'</span>'+
    '<button onclick="adjVisit(1,1)" style="width:34px;height:34px;background:#1F5A96;color:#fff;border:none;border-radius:50%;font-size:20px;cursor:pointer;">+</button>'+
    '</div></div></div>'+
    '<label class="flbl">الملاحظة <span style="color:#DC2626;">*</span> (إجبارية)</label>'+
    '<input class="finp" id="svn" placeholder="اكتب ملاحظة الزيارة..." required/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="saveSupVisitCounts('+idx+')">اعتماد ✓</button></div>');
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
  var date=dateEl?dateEl.value:bizDate();
  var wk=getWeekKeyForDate(date);
  var tMorn=parseInt(window._mornCount)||0,tEve=parseInt(window._eveCount)||0;
  var fok=document.getElementById('fok');if(fok){fok.disabled=true;fok.textContent='جاري...';}
  var brId=window._svBrId||'';
  var toDelete=visitsList.filter(function(v){return v.empId===curUser.id&&vMatchBranch(v,brId,idx)&&v.date===date;});
  for(var d=0;d<toDelete.length;d++){await fbDel('visits2',toDelete[d].id);}
  visitsList=visitsList.filter(function(v){return!(v.empId===curUser.id&&vMatchBranch(v,brId,idx)&&v.date===date);});
  for(var m=0;m<tMorn;m++){var data={empId:curUser.id,branchIdx:idx,branchId:brId,time:'morning',note:m===0?note:'',date:date,weekKey:wk,createdAt:new Date().toISOString()};var res=await fbAdd('visits2',data);visitsList.push(Object.assign({id:res&&res.name?res.name.split('/').pop():'v'+Date.now()},data));}
  for(var e=0;e<tEve;e++){var data={empId:curUser.id,branchIdx:idx,branchId:brId,time:'evening',note:e===0&&!tMorn?note:'',date:date,weekKey:wk,createdAt:new Date().toISOString()};var res=await fbAdd('visits2',data);visitsList.push(Object.assign({id:res&&res.name?res.name.split('/').pop():'v'+Date.now()},data));}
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
    return '<div style="display:flex;align-items:center;gap:7px;padding:9px 11px;background:#F9F9FB;border-radius:9px;border:1px solid #E5E5EA;margin-bottom:7px;">'+
      '<div style="flex:1;"><div style="font-size:13px;font-weight:500;">'+b.name+(b.region?' · '+b.region:'')+
      '</div><div style="font-size:10px;color:#8E8E93;">☀️ '+(b.targetMorning||0)+' · 🌙 '+(b.targetEvening||0)+(b.monthlyTarget?' · شهري: '+b.monthlyTarget:'')+'</div></div>'+
      '<button data-eid="'+empId+'" data-idx="'+i+'" data-action="edit" onclick="branchAction(this)" style="font-size:10px;color:#003B72;padding:3px 8px;background:#E8EFF8;border:none;border-radius:5px;cursor:pointer;">تعديل</button>'+
      '<button data-eid="'+empId+'" data-idx="'+i+'" data-action="transfer" onclick="branchAction(this)" style="font-size:10px;color:#065F46;padding:3px 8px;background:#ECFDF5;border:none;border-radius:5px;cursor:pointer;">نقل</button>'+
      '<button data-eid="'+empId+'" data-idx="'+i+'" data-action="del" onclick="branchAction(this)" style="font-size:10px;color:#DC2626;padding:3px 8px;background:#FEF2F2;border:none;border-radius:5px;cursor:pointer;">حذف</button>'+
      '</div>';
  }).join('');
  var html='<div class="shtitle">إعداد زيارات '+emp.name+'</div>';
  html+='<div style="background:#FEF3C7;border-radius:10px;padding:12px;margin-bottom:13px;">';
  html+='<div style="font-size:12px;font-weight:600;color:#92400E;margin-bottom:10px;">الهدف الأسبوعي</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">';
  html+='<div style="background:#fff;border-radius:9px;padding:10px;text-align:center;">'+
    '<div style="font-size:16px;">☀️</div><div style="font-size:10px;color:#92400E;font-weight:600;margin-bottom:6px;">صباحي</div>'+
    '<div style="display:flex;align-items:center;justify-content:center;gap:8px;">'+
    '<button onclick="adjWT(0,-1)" style="width:28px;height:28px;background:#F59E0B;color:#fff;border:none;border-radius:50%;font-size:16px;cursor:pointer;">−</button>'+
    '<span id="wtm-disp" style="font-size:20px;font-weight:800;color:#92400E;min-width:28px;">'+wtm+'</span>'+
    '<button onclick="adjWT(0,1)" style="width:28px;height:28px;background:#F59E0B;color:#fff;border:none;border-radius:50%;font-size:16px;cursor:pointer;">+</button>'+
    '</div></div>';
  html+='<div style="background:#fff;border-radius:9px;padding:10px;text-align:center;">'+
    '<div style="font-size:16px;">🌙</div><div style="font-size:10px;color:#002A52;font-weight:600;margin-bottom:6px;">مسائي</div>'+
    '<div style="display:flex;align-items:center;justify-content:center;gap:8px;">'+
    '<button onclick="adjWT(1,-1)" style="width:28px;height:28px;background:#1F5A96;color:#fff;border:none;border-radius:50%;font-size:16px;cursor:pointer;">−</button>'+
    '<span id="wte-disp" style="font-size:20px;font-weight:800;color:#002A52;min-width:28px;">'+wte+'</span>'+
    '<button onclick="adjWT(1,1)" style="width:28px;height:28px;background:#1F5A96;color:#fff;border:none;border-radius:50%;font-size:16px;cursor:pointer;">+</button>'+
    '</div></div></div>';
  html+='<button onclick="saveWT(\''+empId+'\')" style="width:100%;margin-top:10px;padding:8px;background:#F59E0B;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">حفظ الهدف ✓</button></div>';
  html+='<div class="sechd">الفروع ('+branches.length+')</div>'+(bList||'<div style="color:#8E8E93;font-size:12px;margin-bottom:10px;">لا توجد فروع</div>');
  html+='<label class="flbl">إضافة فرع جديد</label><input class="finp" id="bn" placeholder="اسم الفرع"/><input class="finp" id="br" placeholder="المنطقة (اختياري)"/>';
  html+='<label class="flbl">تاريخ البدء (يُحسب من هذا التاريخ)</label><input class="finp" type="date" id="b-start" value="2026-08-01"/>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:11px;"><div><label class="flbl">هدف صباحي/أسبوع</label><input class="finp" type="number" id="bwt-m" value="1" min="0" style="margin-bottom:0;"/></div><div><label class="flbl">هدف مسائي/أسبوع</label><input class="finp" type="number" id="bwt-e" value="1" min="0" style="margin-bottom:0;"/></div></div>';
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
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:11px;">'+
    '<div><label class="flbl">هدف صباحي</label><input class="finp" type="number" id="eb-m" value="'+(b.targetMorning||0)+'" min="0" style="margin-bottom:0;"/></div>'+
    '<div><label class="flbl">هدف مسائي</label><input class="finp" type="number" id="eb-e" value="'+(b.targetEvening||0)+'" min="0" style="margin-bottom:0;"/></div></div>'+
    '<label class="flbl" style="margin-top:4px;">الهدف الشهري (0=أسبوعي)</label><input class="finp" type="number" id="eb-mt" value="'+(b.monthlyTarget||0)+'" min="0"/>'+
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
  var oldBranchId=branches[idx].branchId||'';
  branches[idx]={name:name,region:region,targetMorning:tm,targetEvening:te,weeklyTarget:tm+te,monthlyTarget:mt,startDate:bsd,branchId:oldBranchId};
  document.getElementById('fok').disabled=true;
  await fbUp('employees',empId,{branches:branches});
  var i=emps.findIndex(function(x){return x.id===empId;});if(i!==-1)emps[i].branches=branches;
  closeM();openVisitSettings(empId);
}

async function addBranch2(empId){
  var name=(document.getElementById('bn').value||'').trim();if(!name){alert('اسم الفرع مطلوب');return;}
  var region=(document.getElementById('br').value||'').trim();
  var bwtm=parseInt((document.getElementById('bwt-m')||{value:'1'}).value)||0;
  var bwte=parseInt((document.getElementById('bwt-e')||{value:'1'}).value)||0;
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var bstart=(document.getElementById('b-start')||{value:''}).value||'';
  var branches=[].concat(emp.branches||[],{name:name,region:region,targetMorning:bwtm,targetEvening:bwte,weeklyTarget:bwtm+bwte,monthlyTarget:0,branchId:genBranchId(),startDate:bstart});
  document.getElementById('fok').disabled=true;
  await fbUp('employees',empId,{branches:branches});
  var i=emps.findIndex(function(x){return x.id===empId;});if(i!==-1)emps[i].branches=branches;
  closeM();openVisitSettings(empId);
}

async function delBranch2(empId,idx){
  if(!confirm('حذف هذا الفرع؟'))return;
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var branches=[].concat(emp.branches||[]);branches.splice(idx,1);
  await fbUp('employees',empId,{branches:branches});
  var i=emps.findIndex(function(x){return x.id===empId;});if(i!==-1)emps[i].branches=branches;
  renderVisits();
}

function transferBranch(fromEmpId,branchIdx){
  var fromEmp=emps.find(function(e){return e.id===fromEmpId;});if(!fromEmp)return;
  var b=(fromEmp.branches||[])[branchIdx];if(!b)return;
  window._tfFromId=fromEmpId; window._tfIdx=branchIdx;
  var opts=emps.filter(function(e){return e.id!==fromEmpId;}).map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  showM('<div class="shtitle">نقل فرع</div>'+
    '<div style="text-align:center;font-size:14px;font-weight:700;color:#003B72;margin-bottom:14px;">'+b.name+'</div>'+
    '<div style="font-size:11px;color:#8E8E93;text-align:center;margin-bottom:12px;">سيتم نقل جميع السجلات التاريخية تلقائياً</div>'+
    '<label class="flbl">نقل إلى</label><select class="finp" id="tbto"><option value="">— اختر —</option>'+opts+'</select>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="doTransferBranch(window._tfFromId,window._tfIdx)">نقل ✓</button></div>');
}

async function doTransferBranch(fromEmpId,branchIdx){
  var toEmpId=document.getElementById('tbto').value;if(!toEmpId){alert('اختر مشرفاً');return;}
  var fromEmp=emps.find(function(e){return e.id===fromEmpId;});
  var toEmp=emps.find(function(e){return e.id===toEmpId;});if(!fromEmp||!toEmp)return;
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري النقل...';}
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
  if(branchId){
    try{
      // visits2 — فقط من تاريخ النقل
      var visits=await fbGet('visits2');
      var toUpdate=visits.filter(function(v){return v.branchId===branchId&&v.empId===fromEmpId&&(v.date||'')>=transferDateStr;});
      for(var v=0;v<toUpdate.length;v++){await fbUp('visits2',toUpdate[v].id,{empId:toEmpId});}
      // branchEvals — فقط من تاريخ النقل
      var bEvals=await fbGet('branchEvals');
      var bToUp=bEvals.filter(function(e){return e.branchId===branchId&&e.supervisorId===fromEmpId&&(e.date||'')>=transferDateStr;});
      for(var b2=0;b2<bToUp.length;b2++){await fbUp('branchEvals',bToUp[b2].id,{supervisorId:toEmpId,supervisorName:toEmp.name});}
      // housingEvals — فقط من تاريخ النقل
      var hEvals=await fbGet('housingEvals');
      var hToUp=hEvals.filter(function(e){return e.branchId===branchId&&e.supervisorId===fromEmpId&&(e.date||'')>=transferDateStr;});
      for(var h2=0;h2<hToUp.length;h2++){await fbUp('housingEvals',hToUp[h2].id,{supervisorId:toEmpId,supervisorName:toEmp.name});}
    }catch(err){console.warn('Transfer records update error:',err);}
  }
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
function getWeekLabel(){
  var sat=_satOf(_ymd(bizDate()));
  var fri=new Date(sat);fri.setDate(sat.getDate()+6);
  var opts={day:'numeric',month:'long'};
  return sat.toLocaleDateString('ar-SA',opts)+' — '+fri.toLocaleDateString('ar-SA',opts);
}
function getWeekLabelForKey(wk){
  if(!wk)return '';
  var parts=wk.split('-');
  if(parts.length!==3)return wk;
  var sat=new Date(parseInt(parts[0]),parseInt(parts[1])-1,parseInt(parts[2]));
  var fri=new Date(sat);fri.setDate(sat.getDate()+6);
  var opts={day:'numeric',month:'long'};
  return sat.toLocaleDateString('ar-SA',opts)+' — '+fri.toLocaleDateString('ar-SA',opts);
}
