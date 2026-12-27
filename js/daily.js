// ── ADMIN DAILY REPORT ──
function renderAdminDailyHome(body){
  var sup0=orgSups(),empOpts=sup0.map(function(e){return '<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var curEmpId=sup0.length?sup0[0].id:'';
  var h='<label class="flbl">المشرف</label>'+
    '<select class="mb-14 finp" id="dr-emp-sel" onchange="refreshAdminDailyList()">'+empOpts+'</select>';
  var savedReports=Object.values(dailyReports).filter(function(d){
    return d.empId===curEmpId&&d.isReport&&d.savedAt;
  }).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  var today=bizDate();
  h+='<button onclick="openNewAdminReport()" class="w-100p p-13 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer mb-16">+ إنشاء تقرير جديد</button>';
  if(!savedReports.length){
    h+='<div class="empty-st"><div class="fs-40">'+ic('list',0,1)+'</div><div class="fs-13 mt-10">لا توجد تقارير محفوظة</div></div>';
  } else {
    h+='<div class="sechd">التقارير المحفوظة ('+savedReports.length+')</div>';
    savedReports.forEach(function(r){
      var dateLabel=_ymd(r.date).toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
      var isToday=r.date===today;
      var isLate=!isReportOnTime(r.date,reportUploadTime(r));
      h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(isToday?'#003B72':isLate?'#DC2626':'#E5E5EA')+';padding:13px;margin-bottom:10px;">'+
        '<div class="d-flex ai-center jc-space-between mb-8">'+
        '<div class="fs-13 fw-700">'+dateLabel+'</div>'+
        rptStatusBadge(r)+'</div>'+
        '<div class="d-grid cols-1fr-1fr gap-8">'+
        '<button onclick="openExistingAdminReport(\''+r.empId+'\',\''+r.date+'\')" class="p-9 bg-brand-tint c-brand bd-none r-8 fs-12 fw-600 cur-pointer">عرض / تعديل</button>'+
        '<button onclick="exportAdminReportByDate(\''+r.empId+'\',\''+r.date+'\')" class="p-9 bg-surface-2 c-text bd-none r-8 fs-12 fw-600 cur-pointer">'+ic('printer')+'PDF</button>'+
        '</div></div>';
    });
  }
  body.innerHTML=h;
}

function refreshAdminDailyList(){
  var body=document.getElementById('daily-body');
  var sel=document.getElementById('dr-emp-sel');
  if(!sel||!body)return;
  var empId=sel.value;
  var savedReports=Object.values(dailyReports).filter(function(d){return d.empId===empId&&d.isReport&&d.savedAt;}).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  var today=bizDate();
  var reportsHtml='<div class="sechd">التقارير المحفوظة ('+savedReports.length+')</div>';
  if(!savedReports.length)reportsHtml='<div class="p-20 empty-st"><div class="fs-13 c-text-3">لا توجد تقارير محفوظة</div></div>';
  else savedReports.forEach(function(r){
    var dateLabel=_ymd(r.date).toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    var upT=reportUploadTime(r);
    var onT=isReportOnTime(r.date,upT);
    var savedTime=upT?new Date(upT).toLocaleString('ar',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'}):'';
    var borderColor=r.date===today?'#003B72':onT?'#E5E5EA':'#DC2626';
    var statusBadge=onT?'<span class="c-ok fs-12">'+ic('check')+'في الوقت</span>':'<span class="c-bad fs-11 fw-600">'+ic('alert')+'متأخر</span>';
    reportsHtml+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+borderColor+';padding:13px;margin-bottom:10px;">'+
      '<div class="d-flex ai-center jc-space-between mb-4">'+
      '<div class="fs-13 fw-700">'+dateLabel+'</div>'+statusBadge+'</div>'+
      (savedTime?'<div style="font-size:10px;color:'+(onT?'#8E8E93':'#DC2626')+';margin-bottom:6px;">رُفع: '+savedTime+(onT?'':' — آخر موعد: '+reportDeadline(r.date).toLocaleString('ar',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'})+' (لا يُحتسب)')+'</div>':'')+
      '<div class="d-grid cols-1fr-1fr gap-8">'+
      '<button onclick="openExistingAdminReport(\''+r.empId+'\',\''+r.date+'\')" class="p-9 bg-brand-tint c-brand bd-none r-8 fs-12 fw-600 cur-pointer">عرض/تعديل</button>'+
      '<button onclick="exportAdminReportByDate(\''+r.empId+'\',\''+r.date+'\')" class="p-9 bg-surface-2 c-text bd-none r-8 fs-12 fw-600 cur-pointer">'+ic('printer')+'PDF</button>'+
      '</div>'+(platList(r).some(function(p){return (r[pltKey(p)]||'').trim();})?'<button onclick="drPlatTasks(\''+r.empId+'\',\''+r.date+'\')" class="w-100p mt-8 p-9 bg-surface-2 c-text bd-none r-8 fs-12 fw-600 cur-pointer">'+ic('tasks')+'ملاحظات المنصات ← مهمة</button>':'')+'</div>';
  });
  // Update only the reports section (after the button)
  var newBtn=body.querySelector('[onclick="openNewAdminReport()"]');
  if(newBtn){
    var parent=newBtn.parentNode;
    // Remove everything after the button
    while(newBtn.nextSibling)parent.removeChild(newBtn.nextSibling);
    var div=document.createElement('div');div.innerHTML=reportsHtml;
    parent.appendChild(div);
  }
}

function openNewAdminReport(){
  var body=document.getElementById('daily-body');if(!body)return;
  var empSel=body.querySelector('#dr-emp-sel');
  var empId=empSel?empSel.value:((orgSups()[0]||{}).id||'');
  var empOpts=orgSups(empId).map(function(e){return '<option value="'+e.id+'"'+(e.id===empId?' selected':'')+'>'+e.name+'</option>';}).join('');
  var today=bizDate();
  body.innerHTML=
    '<button onclick="initDailyPage()" class="bg-none bd-none c-brand fs-13 cur-pointer mb-10">← رجوع</button>'+
    '<label class="flbl">المشرف</label><select class="finp" id="dr-emp">'+empOpts+'</select>'+
    '<label class="flbl">اليوم</label><input class="finp" type="date" id="dr-date" value="'+today+'"/>'+
    '<button onclick="loadAndRenderDaily()" class="w-100p p-11 bg-navy c-fff bd-none r-10 fs-14 fw-600 cur-pointer mb-14">عرض زيارات اليوم</button>'+
    '<div id="dr-content"></div>';
}

function openExistingAdminReport(empId,date){
  var body=document.getElementById('daily-body');if(!body)return;
  var empOpts=orgSups(empId).map(function(e){return '<option value="'+e.id+'"'+(e.id===empId?' selected':'')+'>'+e.name+'</option>';}).join('');
  body.innerHTML=
    '<button onclick="initDailyPage()" class="bg-none bd-none c-brand fs-13 cur-pointer mb-10">← رجوع</button>'+
    '<label class="flbl">المشرف</label><select class="finp" id="dr-emp">'+empOpts+'</select>'+
    '<label class="flbl">اليوم</label><input class="finp" type="date" id="dr-date" value="'+date+'"/>'+
    '<div id="dr-content"><div class="load-st">جاري التحميل...</div></div>';
  setTimeout(function(){loadAndRenderDaily();},100);
}

function exportAdminReportByDate(empId,date){
  window._rptEmpId=empId;window._rptDate=date;
  var emp=emps.find(function(e){return e.id===empId;});
  var branches=(emp?emp.branches||[]:[] ).filter(function(b){return b&&b.name;});
  var dayVisits=visitsList.filter(function(v){return v.empId===empId&&v.date===date;});
  var visitedIdxs={};dayVisits.forEach(function(v){visitedIdxs[parseInt(v.branchIdx)]=true;});
  var visitedList=[];branches.forEach(function(b,i){if(visitedIdxs[i])visitedList.push({b:b,i:i});});
  window._rptVisited=visitedList;
  exportAdminReport();
}

async function saveAdminReport(){
  var empId=window._rptEmpId,date=window._rptDate;
  if(!empId||!date){alert('خطأ');return;}
  var general=(document.getElementById('rpt-general')||{value:''}).value.trim();
  if(!general){alert('الملاحظات العامة إجبارية');return;}
  var missing=[];
  platList().forEach(function(p){
    var sk='rpt-'+pltKey(p),pl=p.name;
    if(platReq(p)&&!(document.getElementById(sk)||{value:'x'}).value.trim())missing.push(pl);
  });
  if(missing.length){alert('يرجى تعبئة: '+missing.join(', '));return;}
  var btn=document.getElementById('save-rpt-btn');
  if(btn){btn.disabled=true;btn.textContent='جاري الحفظ...';}
  var data={empId:empId,date:date,generalNote:general,isReport:true,savedAt:new Date().toISOString()};
  platList().forEach(function(p){var sk=pltKey(p),pl=esc(p.name);data[sk]=(document.getElementById('rpt-'+sk)||{value:''}).value.trim();});
  var rptKey=empId+'_'+date+'_rpt';
  var ex=dailyReports[rptKey];
  if(ex&&ex.id){
    // التعديل لا يغيّر وقت الرفع الأول (يُحفظ وقت التعديل منفصلاً)
    delete data.savedAt;data.editedAt=new Date().toISOString();
    await fbUp('dailyReports',ex.id,data);dailyReports[rptKey]=Object.assign(ex,data);
  }
  else{
    data.firstSavedAt=data.savedAt;
    var res=await fbAdd('dailyReports',data);var nid=res&&res.name?res.name.split('/').pop():'';
    var nr=Object.assign({id:nid},data);Object.defineProperty(nr,'_createTime',{value:res&&res.createTime||'',enumerable:false,writable:true});
    dailyReports[rptKey]=nr;
  }
  if(btn){btn.disabled=false;btn.textContent='✓ تم الحفظ';}
  var el2=document.getElementById('dr-content');
  if(el2){
    var badge=document.createElement('div');
    badge.innerHTML='<div class="ta-center p-14 bg-ok-soft r-11 mt-10"><div class="fs-28">'+ic('check',0,1)+'</div><div class="fs-14 fw-700 c-ok">تم الحفظ</div></div>'+
      '<div class="d-grid cols-1fr-1fr gap-9 mt-10">'+
      '<button onclick="exportAdminReport()" class="p-11 bg-navy c-fff bd-none r-10 fs-13 fw-600 cur-pointer">'+ic('printer')+'PDF</button>'+
      '<button onclick="sendReportWhatsApp()" class="p-11 bg-25d366 c-fff bd-none r-10 fs-13 fw-600 cur-pointer">'+ic('phone')+'واتساب</button></div>'+
      '<button onclick="initDailyPage()" class="w-100p mt-9 p-11 bg-surface-2 c-text bd-none r-10 fs-13 fw-600 cur-pointer">← العودة للتقارير</button>';
    el2.appendChild(badge);
  }
}

function exportAdminReport(){
  var empId=window._rptEmpId,date=window._rptDate,visited=window._rptVisited||[];
  var emp=emps.find(function(e){return e.id===empId;})||curUser;
  var rptKey=empId+'_'+date+'_rpt';var report=dailyReports[rptKey]||{};
  var dayVisits=visitsList.filter(function(v){return v.empId===empId&&v.date===date;});
  var dateLabel=new Date(date).toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  var branchRows=visited.map(function(obj){
    var b=obj.b,i=obj.i;var brV=dayVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var hasMorn=brV.some(function(v){return v.time==='morning';});var hasEve=brV.some(function(v){return v.time==='evening';});
    var notes=brV.filter(function(v){return v.note;}).map(function(v){return(v.time==='morning'?'☀':'🌙')+' '+v.note;}).join(' | ');
    return '<tr><td class="p-8-10 bdb-1-solid-border fw-700">'+b.name+(b.region?' <small class="c-text-3">'+b.region+'</small>':'')+'</td><td class="p-8-10 bdb-1-solid-border ta-center">'+(hasMorn?'☀ ':'')+(hasEve?'🌙 ':'')+brV.length+'</td><td class="p-8-10 bdb-1-solid-border fs-11 c-brand">'+notes+'</td></tr>';
  }).join('');
  var platRows=platList(report).map(function(p){var sk=pltKey(p),pl=esc(p.name);return '<tr><td class="p-7-10 bdb-1-solid-border fw-600 c-text-2 w-28p">'+pl+'</td><td class="p-7-10 bdb-1-solid-border">'+(report[sk]||'—')+'</td></tr>';}).join('');
  var html='<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><style>body{font-family:Tahoma,Arial;direction:rtl;padding:24px;font-size:13px;color:#1C1C1E;}h1{color:#003B72;font-size:20px;margin-bottom:2px;}.sub{color:#8E8E93;font-size:12px;margin-bottom:4px;}.st{font-size:13px;font-weight:700;color:#003B72;margin:16px 0 7px;padding-bottom:4px;border-bottom:2px solid #E8EFF8;}table{width:100%;border-collapse:collapse;}th{background:#F9F9FB;padding:8px 10px;text-align:right;}@media print{@page{margin:1.5cm;}}</style></head><body>'+
    '<h1>'+ic('list')+'التقرير اليومي</h1><div class="sub">'+emp.name+' · '+(emp.role||'مشرف')+'</div><div class="sub">'+dateLabel+'</div>'+
    '<div class="st">الفروع المزارة</div><table><tr><th>الفرع</th><th class="ta-center">عدد</th><th>ملاحظات الزيارة</th></tr>'+branchRows+'</table>'+
    (report.generalNote?'<div class="st">ملاحظات عامة</div><div class="bg-surface r-9 p-12 lh-1_8">'+report.generalNote+'</div>':'')+
    '<div class="st">المنصات</div><table>'+platRows+'</table></body></html>';
  var w=window.open('','_blank');if(!w){alert('فعّل النوافذ المنبثقة');return;}
  w.document.write(html);w.document.close();setTimeout(function(){w.print();},500);
}

// ── DAILY REPORT FUNCTIONS ──
async function loadAndRenderDaily(){
  var empSel=document.getElementById('dr-emp');
  var dateSel=document.getElementById('dr-date');
  if(!empSel||!dateSel)return;
  var empId=empSel.value, date=dateSel.value;
  var emp=emps.find(function(e){return e.id===empId;});
  if(!emp||!date){document.getElementById('dr-content').innerHTML='<div class="load-st">اختر المشرف واليوم</div>';return;}
  var el=document.getElementById('dr-content');
  el.innerHTML='<div class="load-st">جاري التحميل...</div>';
  if(!visitsLoaded){visitsList=await fbGet('visits2');visitsLoaded=true;}
  try{var dr=await fbGet('dailyReports');dailyReports={};dr.forEach(function(d){dailyReports[d.empId+'_'+d.date+'_'+(d.isReport?'rpt':(d.branchIdx!==undefined?d.branchIdx:'x'))]=d;});}catch(e){}
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name;});
  var dayVisits=visitsList.filter(function(v){return v.empId===empId&&v.date===date;});
  if(!dayVisits.length){el.innerHTML='<div class="empty-st"><div class="fs-36">'+ic('list',0,1)+'</div><div class="fs-13 mt-10">لا توجد زيارات في هذا اليوم</div></div>';return;}
  var visitedIdxs={};dayVisits.forEach(function(v){visitedIdxs[parseInt(v.branchIdx)]=true;});
  var visitedList=[];branches.forEach(function(b,i){if(visitedIdxs[i])visitedList.push({b:b,i:i});});
  var rptKey=empId+'_'+date+'_rpt';
  var existRpt=dailyReports[rptKey]||{};
  var h='<div class="sechd">الفروع المزارة ('+visitedList.length+')</div>';
  visitedList.forEach(function(obj){
    var b=obj.b,i=obj.i;
    var brV=dayVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var hasMorn=brV.some(function(v){return v.time==='morning';});
    var hasEve=brV.some(function(v){return v.time==='evening';});
    h+='<div class="bg-surface r-12 bd-1_5-solid-brand p-12 mb-9">';
    h+='<div class="d-flex ai-center jc-space-between">';
    h+='<div class="fs-14 fw-700">'+b.name+'</div>';
    h+='<span>'+(hasMorn?'☀️ ':'')+(hasEve?'🌙 ':'')+brV.length+' زيارة</span></div>';
    brV.forEach(function(v){if(v.note)h+='<div class="fs-11 c-brand bg-brand-tint p-4-8 r-6 mt-5">'+(v.time==='morning'?'☀️':'🌙')+' '+v.note+'</div>';});
    h+='</div>';
  });
  h+='<div class="sechd">ملاحظات التقرير <span class="c-bad fs-10">* = إجباري</span></div>';
  h+='<div class="bg-surface r-12 bd-1-solid-border p-14 mb-13">';
  h+='<label class="flbl">ملاحظات عامة <span class="c-bad">*</span></label>';
  h+='<textarea class="rsz-none h-72 mb-11 finp" id="rpt-general" rows="3" placeholder="اكتب ملاحظاتك...">'+(existRpt.generalNote||'')+'</textarea>';
  platList().forEach(function(p){
    var sk=pltKey(p),pl=esc(p.name);
    h+='<label class="flbl">'+pl+(platReq(p)?' <span class="c-bad">*</span>':' <span class="c-text-3 fs-10">(اختياري)</span>')+'</label>';
    h+='<input class="mb-9 finp" id="rpt-'+sk+'" value="'+(existRpt[sk]||'')+'" placeholder="ملاحظة '+pl+'..."/>';
  });
  h+='</div>';
  h+='<div class="d-grid cols-1fr-1fr gap-10 mb-20">';
  h+='<button id="save-rpt-btn" onclick="saveAdminReport()" class="p-13 bg-34c759 c-fff bd-none r-11 fs-14 fw-700 cur-pointer">'+ic('save')+'حفظ</button>';
  h+='<button onclick="exportAdminReport()" class="p-13 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer">'+ic('printer')+'PDF</button>';
  h+='</div>';
  var saved=existRpt.savedAt?true:false;
  if(saved){h+='<div class="ta-center p-10 bg-ok-soft r-10 mb-10 cur-pointer" onclick="exportAdminReport()">'+ic('check')+'تم الحفظ · '+new Date(existRpt.savedAt).toLocaleDateString('ar')+'<br><small>اضغط لفتح PDF</small></div>';}
  window._rptEmpId=empId;window._rptDate=date;window._rptVisited=visitedList;
  el.innerHTML=h;
}

async function loadSupDailyContent(){
  if(!curUser)return;
  var dateEl=document.getElementById('sdr-date');if(!dateEl)return;
  var date=dateEl.value;if(!date){alert('حدد اليوم');return;}
  var el=document.getElementById('sdr-content');if(!el)return;
  el.innerHTML='<div class="load-st">جاري التحميل...</div>';
  if(!visitsLoaded){visitsList=await fbGet('visits2');visitsLoaded=true;}
  try{var dr=await fbGet('dailyReports');dailyReports={};dr.forEach(function(d){dailyReports[d.empId+'_'+d.date+'_'+(d.isReport?'rpt':(d.branchIdx!==undefined?d.branchIdx:'x'))]=d;});}catch(e){}
  var emp=curUser;
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name;});
  var dayVisits=visitsList.filter(function(v){return v.empId===emp.id&&v.date===date;});
  var visitedIdxs={};dayVisits.forEach(function(v){visitedIdxs[parseInt(v.branchIdx)]=true;});
  var visitedIdxs={};dayVisits.forEach(function(v){visitedIdxs[parseInt(v.branchIdx)]=true;});
  var visitedList=[];branches.forEach(function(b,i){if(visitedIdxs[i])visitedList.push({b:b,i:i});});
  var rptKey=emp.id+'_'+date+'_rpt';var existRpt=dailyReports[rptKey]||{};
  var h=visitedList.length?'<div class="sechd">الفروع المزارة ('+visitedList.length+')</div>':'<div class="bg-warn-soft r-10 p-10 mb-10 fs-12 c-warn ta-center">لا توجد زيارات هذا اليوم — يمكنك كتابة ملاحظاتك</div>';
  visitedList.forEach(function(obj){
    var b=obj.b,i=obj.i;
    var brV=dayVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var hasMorn=brV.some(function(v){return v.time==='morning';});var hasEve=brV.some(function(v){return v.time==='evening';});
    h+='<div class="bg-surface r-12 bd-1_5-solid-brand p-12 mb-9">';
    h+='<div class="d-flex ai-center jc-space-between"><div class="fs-14 fw-700">'+b.name+'</div><span>'+(hasMorn?'☀️ ':'')+(hasEve?'🌙 ':'')+brV.length+' زيارة</span></div>';
    brV.forEach(function(v){if(v.note)h+='<div class="fs-11 c-brand bg-brand-tint p-4-8 r-6 mt-5">'+(v.time==='morning'?'☀️':'🌙')+' '+v.note+'</div>';});
    h+='</div>';
  });
  h+='<div class="sechd">ملاحظات التقرير <span class="c-bad fs-10">* = إجباري</span></div>';
  h+='<div class="bg-surface r-12 bd-1-solid-border p-14 mb-13">';
  h+='<label class="flbl">ملاحظات عامة <span class="c-bad">*</span></label>';
  h+='<textarea class="rsz-none h-72 mb-11 finp" id="rpt-general" rows="3" placeholder="اكتب ملاحظاتك...">'+(existRpt.generalNote||'')+'</textarea>';
  platList().forEach(function(p){var sk=pltKey(p),pl=esc(p.name);
    h+='<label class="flbl">'+pl+(platReq(p)?' <span class="c-bad">*</span>':' <span class="c-text-3 fs-10">(اختياري)</span>')+'</label>';
    h+='<input class="mb-9 finp" id="rpt-'+sk+'" value="'+(existRpt[sk]||'')+'" placeholder="ملاحظة '+pl+'..."/>';
  });
  h+='</div>';
  h+='<div class="d-grid cols-1fr-1fr gap-10 mb-14">';
  h+='<button id="save-rpt-btn" onclick="saveSupReport()" class="p-13 bg-34c759 c-fff bd-none r-11 fs-14 fw-700 cur-pointer">'+ic('save')+'حفظ</button>';
  h+='<button onclick="exportSupReport()" class="p-13 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer">'+ic('printer')+'PDF</button>';
  h+='</div>';
  window._rptEmpId=emp.id;window._rptDate=date;window._rptVisited=visitedList;
  el.innerHTML=h;
}

async function saveSupReport(){
  var empId=window._rptEmpId,date=window._rptDate;if(!empId||!date){alert('خطأ');return;}
  var general=(document.getElementById('rpt-general')||{value:''}).value.trim();
  if(!general){alert('الملاحظات العامة إجبارية');return;}
  var missing=[];
  platList().forEach(function(p){var sk='rpt-'+pltKey(p),pl=p.name;if(platReq(p)&&!(document.getElementById(sk)||{value:'x'}).value.trim())missing.push(pl);});
  if(missing.length){alert('يرجى تعبئة: '+missing.join(', '));return;}
  var btn=document.getElementById('save-rpt-btn');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var data={empId:empId,date:date,generalNote:general,isReport:true,savedAt:new Date().toISOString()};
  platList().forEach(function(p){var sk=pltKey(p),pl=esc(p.name);data[sk]=(document.getElementById('rpt-'+sk)||{value:''}).value.trim();});
  var rptKey=empId+'_'+date+'_rpt';var ex=dailyReports[rptKey];
  if(ex&&ex.id){
    // التعديل لا يغيّر وقت الرفع الأول (يُحفظ وقت التعديل منفصلاً)
    delete data.savedAt;data.editedAt=new Date().toISOString();
    await fbUp('dailyReports',ex.id,data);dailyReports[rptKey]=Object.assign(ex,data);
  }
  else{
    data.firstSavedAt=data.savedAt;
    var res=await fbAdd('dailyReports',data);var nid=res&&res.name?res.name.split('/').pop():'';
    var nr=Object.assign({id:nid},data);Object.defineProperty(nr,'_createTime',{value:res&&res.createTime||'',enumerable:false,writable:true});
    dailyReports[rptKey]=nr;
  }
  if(btn){btn.disabled=false;btn.textContent='✓ تم';}
  var container=document.getElementById('sdr-content');
  if(container){var badge=document.createElement('div');
    badge.innerHTML='<div class="ta-center p-12 bg-ok-soft r-10 mt-10"><div class="fs-20">'+ic('check',0,1)+'</div><div class="fs-13 fw-700 c-ok">تم الحفظ</div></div>'+
      '<div class="d-grid cols-1fr-1fr gap-9 mt-9">'+
      '<button onclick="exportSupReport()" class="p-10 bg-navy c-fff bd-none r-9 fs-13 fw-600 cur-pointer">'+ic('printer')+'PDF</button>'+
      '<button onclick="sendReportWhatsApp()" class="p-10 bg-25d366 c-fff bd-none r-9 fs-13 fw-600 cur-pointer">'+ic('phone')+'واتساب</button></div>'+
      '<button onclick="goSupDailyList()" class="w-100p mt-9 p-10 bg-surface-2 c-text bd-none r-9 fs-13 fw-600 cur-pointer">← العودة</button>';
    container.appendChild(badge);}
}

function exportSupReport(){
  var empId=window._rptEmpId,date=window._rptDate,visited=window._rptVisited||[];
  var emp=emps.find(function(e){return e.id===empId;})||curUser;
  var rptKey=empId+'_'+date+'_rpt';var report=dailyReports[rptKey]||{};
  var dayVisits=visitsList.filter(function(v){return v.empId===empId&&v.date===date;});
  var dateLabel=new Date(date).toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  var brRows=visited.map(function(obj){var b=obj.b,i=obj.i;var brV=dayVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    var notes=brV.filter(function(v){return v.note;}).map(function(v){return(v.time==='morning'?'☀':'🌙')+' '+v.note;}).join(' | ');
    return '<tr><td class="p-7-10 bdb-1-solid-border fw-700">'+b.name+'</td><td class="p-7-10 bdb-1-solid-border ta-center">'+brV.length+'</td><td class="p-7-10 bdb-1-solid-border fs-11 c-brand">'+notes+'</td></tr>';
  }).join('');
  var plRows=platList(report).map(function(p){var sk=pltKey(p),pl=esc(p.name);return'<tr><td class="p-6-10 bdb-1-solid-border fw-600 c-text-2 w-28p">'+pl+'</td><td class="p-6-10 bdb-1-solid-border">'+(report[sk]||'—')+'</td></tr>';}).join('');
  var html='<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><style>body{font-family:Tahoma;direction:rtl;padding:24px;font-size:13px;}h1{color:#003B72;font-size:20px;margin-bottom:2px;}.sub{color:#8E8E93;font-size:12px;margin-bottom:4px;}.st{font-size:13px;font-weight:700;color:#003B72;margin:14px 0 7px;padding-bottom:4px;border-bottom:2px solid #E8EFF8;}table{width:100%;border-collapse:collapse;}th{background:#F9F9FB;padding:7px 10px;text-align:right;}@media print{@page{margin:1.5cm;}}</style></head><body>'+
    '<h1>'+ic('list')+'التقرير اليومي</h1><div class="sub">'+emp.name+' · '+(emp.role||'مشرف')+'</div><div class="sub">'+dateLabel+'</div>'+
    '<div class="st">الفروع المزارة</div><table><tr><th>الفرع</th><th class="ta-center">عدد</th><th>ملاحظات</th></tr>'+brRows+'</table>'+
    (report.generalNote?'<div class="st">ملاحظات عامة</div><div class="bg-surface r-8 p-11 lh-1_8">'+report.generalNote+'</div>':'')+
    '<div class="st">المنصات</div><table>'+plRows+'</table></body></html>';
  var w=window.open('','_blank');if(!w){alert('فعّل النوافذ المنبثقة');return;}
  w.document.write(html);w.document.close();setTimeout(function(){w.print();},500);
}

function exportSupReportByDate(empId,date){
  window._rptEmpId=empId;window._rptDate=date;
  var emp=emps.find(function(e){return e.id===empId;})||curUser;
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name;});
  var dayVisits=visitsList.filter(function(v){return v.empId===empId&&v.date===date;});
  var visitedIdxs={};dayVisits.forEach(function(v){visitedIdxs[parseInt(v.branchIdx)]=true;});
  var visitedList=[];branches.forEach(function(b,i){if(visitedIdxs[i])visitedList.push({b:b,i:i});});
  window._rptVisited=visitedList;
  exportSupReport();
}

function sendReportWhatsApp(){
  var empId=window._rptEmpId,date=window._rptDate,visited=window._rptVisited||[];
  var emp=emps.find(function(e){return e.id===empId;})||curUser;
  var rptKey=empId+'_'+date+'_rpt';var report=dailyReports[rptKey]||{};
  var dayVisits=visitsList.filter(function(v){return v.empId===empId&&v.date===date;});
  var dateLabel=new Date(date).toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  var msg='📋 *التقرير اليومي*\n👤 '+emp.name+'\n📅 '+dateLabel+'\n━━━━━━━━━━━━\n\n🏪 *الفروع المزارة*\n';
  visited.forEach(function(obj){var b=obj.b,i=obj.i;var brV=dayVisits.filter(function(v){return vMatchBranch(v,b&&b.branchId||'',i);});
    msg+='• '+b.name+' — '+brV.length+' زيارة\n';
    brV.forEach(function(v){if(v.note)msg+='  └ '+(v.time==='morning'?'☀️':'🌙')+' '+v.note+'\n';});
  });
  if(report.generalNote)msg+='\n📝 *ملاحظات عامة*\n'+report.generalNote+'\n';
  msg+='\n📊 *المنصات*\n';
  platList(report).forEach(function(p){var sk=pltKey(p),pl=p.name;msg+='• '+pl+': '+(report[sk]||'—')+'\n';});
  window.open('https://wa.me/'+reportWa()+'?text='+encodeURIComponent(msg),'_blank');
}

function printMonthlyReview(empId,monthStr){
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var parts=monthStr.split('-');var year=parseInt(parts[0]),month=parseInt(parts[1])-1;
  var monthLabel=new Date(year,month,1).toLocaleDateString('ar',{year:'numeric',month:'long'});
  var visitEval=evalVisits(emp,year,month);var avg=visitEval.avg;
  var c=avg>=90?'#16A34A':avg>=70?'#D97706':avg>=50?'#F97316':'#DC2626';
  var weekRows=visitEval.weeks.map(function(wk){var wc=wk.pct>=90?'#16A34A':wk.pct>=70?'#D97706':wk.pct>=50?'#F97316':'#DC2626';
    return'<tr><td class="p-7-10 bdb-1-solid-border">'+wk.start+' ← '+wk.end+(wk.fullWeek?'':' ('+wk.workDays+' أيام)')+'</td>'+
      '<td class="p-7-10 bdb-1-solid-border ta-center">'+wk.actual+'/'+wk.target+'</td>'+
      '<td style="padding:7px 10px;border-bottom:1px solid #F2F2F7;text-align:center;font-weight:700;color:'+wc+';">'+wk.pct+'%</td></tr>';
  }).join('');
  var html='<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><style>body{font-family:Tahoma;direction:rtl;padding:28px;font-size:13px;}h1{color:#003B72;font-size:20px;}.sub{color:#8E8E93;font-size:12px;margin-bottom:18px;}.score{font-size:48px;font-weight:900;color:'+c+';}table{width:100%;border-collapse:collapse;}th{background:#003B72;color:#fff;padding:8px 10px;text-align:right;}</style></head><body>'+
    '<h1>'+ic('chart')+'التقييم الشهري</h1><div class="sub">'+emp.name+' · '+monthLabel+'</div>'+
    '<div class="bg-surface r-12 p-18 mb-20 d-flex ai-center gap-20"><div class="score">'+avg+'%</div>'+
    '<div><div class="fs-15 fw-600">الزيارات الأسبوعية</div><div class="fs-12 c-text-3">'+(avg>=90?'ممتاز':avg>=70?'جيد جداً':avg>=50?'جيد':'يحتاج تحسين')+'</div></div></div>'+
    '<table><thead><tr><th>الأسبوع</th><th class="ta-center">الزيارات</th><th class="ta-center">النسبة</th></tr></thead><tbody>'+weekRows+'</tbody>'+
    '<tfoot><tr class="bg-surface fw-700"><td class="p-8-10">المتوسط</td><td></td><td style="padding:8px 10px;text-align:center;color:'+c+';">'+avg+'%</td></tr></tfoot></table></body></html>';
  var w=window.open('','_blank');if(!w){alert('فعّل النوافذ المنبثقة');return;}
  w.document.write(html);w.document.close();setTimeout(function(){w.print();},400);
}

function supEditSub(el){editSubFromSup(el.getAttribute('data-sid'));}

function editSubFromSup(id){
  var s=subs.find(function(x){return x.id===id;});
  if(!s)return;
  window._editSubId=id;
  showM('<div class="shtitle">تعديل '+s.name+'</div>'+
    '<label class="flbl">الاسم</label><input class="finp" id="sn" value="'+(s.name||'')+'"/>'+
    '<label class="flbl">الدور</label>'+jtField('sr',s.role||'')+''+
    '<label class="flbl">الجوال</label><input class="finp" id="sph" type="tel" value="'+(s.phone||'')+'"/>'+
    '<div class="fgrid">'+
    '<div><label class="flbl">انتهاء التثقيف</label><input class="mb-0 finp" id="she" type="date" value="'+(s.healthEduExpiry||'')+'"/></div>'+
    '<div><label class="flbl">انتهاء الشهادة</label><input class="mb-0 finp" id="shc" type="date" value="'+(s.healthCertExpiry||'')+'"/></div>'+
    '</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="saveSubFromSup(window._editSubId)">حفظ</button></div>');
}
async function saveSubFromSup(id){
  var name=(document.getElementById('sn').value||'').trim();if(!name){alert('الاسم مطلوب');return;}
  var role=(document.getElementById('sr').value||'').trim();
  var phone=(document.getElementById('sph').value||'').trim();
  var hedu=(document.getElementById('she').value||'').trim();
  var hcert=(document.getElementById('shc').value||'').trim();
  document.getElementById('fok').disabled=true;
  var data={name:name,role:role,phone:phone,healthEduExpiry:hedu,healthCertExpiry:hcert};
  await fbUp('subEmployees',id,data);
  var i=subs.findIndex(function(x){return x.id===id;});
  if(i!==-1)subs[i]=Object.assign(subs[i],data);
  closeM();
  renderSupEmployees(document.getElementById('sup-mod-body'));
}

function initSupReview(body){
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  Promise.all([
    fbGet('visits2'),fbGet('labSettings'),fbGet('warehouseEvals'),
    fbGet('warehouseSettings'),fbGet('employees'),fbGet('empEvals'),
    fbGet('branchEvals'),fbGet('housingEvals'),fbGet('dailyReports'),
    fbGet('waRecords'),fbGet('empIssues'),fbGet('tasks')
  ]).then(function(res){
    visitsList=res[0]; visitsLoaded=true;
    var ls=res[1]||[];
    if(ls.length)window._labSettings=ls[0];
    else if(!window._labSettings)window._labSettings={evalCount:2,empEvalCount:1};
    window._warehouseEvals=res[2]||[];
    var ws=res[3]||[];
    if(ws.length)window._warehouseSettings=ws[0];
    else if(!window._warehouseSettings)window._warehouseSettings={supId:'',evalCount:1};
    emps=res[4];
    if(curUser&&curUser.id){var fresh=emps.find(function(e){return e.id===curUser.id;});if(fresh)curUser=fresh;}
    window._empEvals=res[5]||[];
    window._branchEvals=res[6]||[];
    window._housingEvals=res[7]||[];
    window._dailyReports=res[8]||[];
    _waRecords=res[9]||[];
    _issues=res[10]||[];
    _tasks=res[11]||[];_tasksLoaded=true;
    renderSupReview(body);
  });
}

// ── حساب أقسام التقييم لمشرف ──
function _calcSupSections(emp,year,month){
  var points=emp.points||{};
  var sections=[];
  if(supType(emp)==='quality')return _extraSections(emp,year,month);

  // 1. الزيارات الأسبوعية
  var vPts=parseInt(points.visits)||0;
  if(vPts>0){
    var ve=evalVisits(emp,year,month);
    var vEarned=Math.round(vPts*ve.avg/100*10)/10;
    sections.push({icon:'🗺️',label:'الزيارات الأسبوعية',pts:vPts,pct:ve.avg,earned:vEarned,deduction:0,detail:'متوسط أسبوعي '+ve.avg+'%'});
  }

  // 2. التقارير اليومية
  var dPts=parseInt(points.daily)||0;
  if(dPts>0){
    var de=evalDailyReports(emp,year,month);
    var dEarned=Math.round(dPts*de.pct/100*10)/10;
    sections.push({icon:'📋',label:'التقارير اليومية',pts:dPts,pct:de.pct,earned:dEarned,deduction:0,detail:de.passedDays+' يوم من '+de.workDaysInMonth});
  }

  // 3. تقييمات الفروع / المعمل
  var bPts=parseInt(points.branch_rate)||0;
  if(bPts>0){
    var lr=evalLabRating(emp,year,month);
    var br=evalBranchRating(emp,year,month);
    var evalData=!lr.noData?lr:!br.noData?br:null;
    if(evalData){
      var bEarned=Math.round(bPts*evalData.pct/100*10)/10;
      sections.push({icon:!lr.noData?'🧪':'🏪',label:!lr.noData?'تقييم المعمل':'تقييمات الفروع',pts:bPts,pct:evalData.pct,earned:bEarned,deduction:0,detail:evalData.done+'/'+evalData.required+' تقرير'});
    }
  }

  // 4. تقييمات الموظفين
  var ePts=parseInt(points.emp_rating)||0;
  if(ePts>0){
    var er=evalEmpRating(emp,year,month);
    if(!er.noSubs){
      var eEarned=Math.round(ePts*er.pct/100*10)/10;
      sections.push({icon:'⭐',label:'تقييمات الموظفين',pts:ePts,pct:er.pct,earned:eEarned,deduction:0,detail:er.done+'/'+er.required+' تقييم'});
    }
  }

  // 5. المستودع
  var wPts=parseInt(points.warehouse)||0;
  if(wPts>0){
    var wr=evalWarehouseRating(emp,year,month);
    if(!wr.noData){
      var wEarned=Math.round(wPts*wr.pct/100*10)/10;
      sections.push({icon:'📦',label:'تقرير المستودع',pts:wPts,pct:wr.pct,earned:wEarned,deduction:0,detail:wr.done+'/'+wr.required+' تقرير'});
    }
  }

  // 6. السكن
  var hPts=parseInt(points.housing)||0;
  if(hPts>0){
    var hr=evalHousingRating(emp,year,month);
    if(!hr.noData){
      var hEarned=Math.round(hPts*hr.pct/100*10)/10;
      sections.push({icon:'🏠',label:'تقارير السكن',pts:hPts,pct:hr.pct,earned:hEarned,deduction:0,detail:hr.done+'/'+hr.required+' فرع'});
    }
  }

  // ── الخصومات ──
  var monthKey=year+'-'+String(month+1).padStart(2,'0');

  // 7. المهام
  var tPts=parseInt(points.tasks)||0;
  if(tPts>0){
    var tr=evalTasksRating(emp,year,month);
    if(!tr.noData){
      var tDeduct=Math.min(tPts,tr.deductions);
      var tEarned=tPts-tDeduct;
      var tPct=Math.round(tEarned/tPts*100);
      sections.push({icon:'✅',label:'المهام',pts:tPts,pct:tPct,earned:tEarned,deduction:tDeduct,detail:tr.done+'/'+tr.total+' منجز'+(tDeduct>0?' · خصم '+tDeduct:'')});
    }
  }

  // 8. الواتساب
  var waPts=parseInt(points.whatsapp)||0;
  if(waPts>0){
    var war=evalWhatsappRating(emp,year,month);
    var waDeduct=Math.min(waPts,war.deductions);
    var waEarned=waPts-waDeduct;
    var waPct=Math.round(waEarned/waPts*100);
    sections.push({icon:'💬',label:'التفاعل مع الواتس',pts:waPts,pct:waPct,earned:waEarned,deduction:waDeduct,detail:war.count+' ملاحظة'+(waDeduct>0?' · خصم '+waDeduct:'')});
  }

  // 9. مشاكل الموظفين
  var isPts=parseInt(points.issues)||0;
  if(isPts>0){
    var isr=evalIssuesRating(emp,year,month);
    var isDeduct=Math.min(isPts,isr.deductions);
    var isEarned=isPts-isDeduct;
    var isPct=Math.round(isEarned/isPts*100);
    sections.push({icon:'⚠️',label:'مشاكل الموظفين',pts:isPts,pct:isPct,earned:isEarned,deduction:isDeduct,detail:isr.count+' مشكلة'+(isDeduct>0?' · خصم '+isDeduct:'')});
  }

  return sections.concat(_extraSections(emp,year,month));
}

function refreshSupReview(){var b=document.getElementById('sup-mod-body');if(b)renderSupReview(b);}

function renderSupReview(body){
  if(!curUser)return;
  var emp=curUser;
  var sel='<label class="flbl">الشهر</label>'+
    '<select class="finp" id="sup-rev-month" onchange="refreshSupReview()">'+
    (function(){var opts='',n=new Date();for(var i=0;i<6;i++){var d=new Date(n.getFullYear(),n.getMonth()-i,1);var v=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');var l=d.toLocaleDateString('ar',{year:'numeric',month:'long'});opts+='<option value="'+v+'">'+l+'</option>';}return opts;})();
  sel+='</select>';
  var monthSelEl=body.querySelector&&body.querySelector('#sup-rev-month');
  var monthStr=monthSelEl?monthSelEl.value:'';
  if(!monthStr){var n=new Date();monthStr=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0');}
  var parts=monthStr.split('-');
  var year=parseInt(parts[0]),month=parseInt(parts[1])-1;
  var visitEval=evalVisits(emp,year,month);
  var avg=visitEval.avg;
  var c=avg>=90?'#16A34A':avg>=70?'#D97706':avg>=50?'#F97316':'#DC2626';
  var dash=Math.round(175.9*avg/100);
  var h=sel;
  h+='<div class="bg-surface r-13 bd-1-solid-border p-16 mb-14 ta-center">'+
    '<div class="pos-relative w-80 h-80 m-0-auto-10">'+
    '<svg width="80" height="80" class="tf-rotate-90deg">'+
    '<circle cx="40" cy="40" r="32" fill="none" stroke="#E5E5EA" stroke-width="8"/>'+
    '<circle cx="40" cy="40" r="32" fill="none" stroke="'+c+'" stroke-width="8" stroke-dasharray="'+Math.round(201.1*avg/100)+' 201.1" stroke-linecap="round"/>'+
    '</svg>'+
    '<div class="pos-absolute top-50p left-50p tf-translate-50p-50p">'+
    '<div style="font-size:18px;font-weight:900;color:'+c+';">'+avg+'%</div></div></div>'+
    '<div class="fs-15 fw-700">تقييم الزيارات</div>'+
    '<div class="fs-12 c-text-3">'+(avg>=90?'ممتاز 🌟':avg>=70?'جيد جداً ✓':avg>=50?'جيد':'يحتاج تحسين')+'</div></div>';
  // بناء قائمة الأقسام لـ accordion
  var supSections=[];

  // تقييم المعمل — فقط لو كان مشرف معمل
  var lr=evalLabRating(emp,year,month);
  if(!lr.noData){
    var lc=lr.pct>=90?'#16A34A':lr.pct>=70?'#D97706':lr.pct>=50?'#F97316':'#DC2626';
    supSections.push({icon:'🧪',label:'تقييم المعمل',pct:lr.pct,color:lc,detail:lr.done+'/'+lr.required+' تقرير مرفوع',
      rows:[]});
  }

  // تقييمات الفروع
  var br=evalBranchRating(emp,year,month);
  if(!br.noData){
    var bc=br.pct>=90?'#16A34A':br.pct>=70?'#D97706':br.pct>=50?'#F97316':'#DC2626';
    var brRows=[];
    var monthKey2=year+'-'+String(month+1).padStart(2,'0');
    var brEvals2=(window._branchEvals||[]).filter(function(e){return e.supervisorId===emp.id&&e.formType!=='lab_facility'&&(e.date||'').startsWith(monthKey2);});
    var activeBrs=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!b.name.includes('معمل')&&((b.reqMorning||0)+(b.reqEvening||0)>0);});
    activeBrs.forEach(function(b){
      var bid=b.branchId||b.name;
      var done2=brEvals2.filter(function(e){return e.branchId===bid||e.branchName===b.name;}).length;
      var needed=(b.reqMorning||0)+(b.reqEvening||0);
      brRows.push({name:b.name,done:done2,needed:needed,ok:done2>=needed});
    });
    supSections.push({icon:'🏪',label:'تقييمات الفروع',pct:br.pct,color:bc,detail:br.done+' تقييم منجز هذا الشهر',rows:brRows});
  }

  // تقييمات الموظفين
  var er=evalEmpRating(emp,year,month);
  if(!er.noSubs){
    var ec=er.pct>=90?'#16A34A':er.pct>=70?'#D97706':er.pct>=50?'#F97316':'#DC2626';
    var empEvalReq2=emp.empEvalCount||1;
    var monthKey3=year+'-'+String(month+1).padStart(2,'0');
    var erRows=[];
    (er.rows||[]).forEach(function(r){
      erRows.push({name:r.name,done:r.done,needed:r.required?empEvalReq2:0,onLeave:!r.required,ok:!r.required||r.done>=empEvalReq2});
    });
    supSections.push({icon:'⭐',label:'تقييمات الموظفين',pct:er.pct,color:ec,detail:er.done+' من أصل '+er.required+' مطلوب',rows:erRows});
  }

  // تقييم المستودع
  var wr=evalWarehouseRating(emp,year,month);
  if(!wr.noData){
    var wcc=wr.pct>=90?'#16A34A':wr.pct>=70?'#D97706':wr.pct>=50?'#F97316':'#DC2626';
    supSections.push({icon:'📦',label:'تقييم المستودع',pct:wr.pct,color:wcc,detail:wr.done+'/'+wr.required+' تقرير مرفوع',rows:[]});
  }

  // التقارير اليومية
  var de=evalDailyReports(emp,year,month);
  if(!de.noPoints && de.total>0){
    var dc=de.pct>=90?'#16A34A':de.pct>=70?'#D97706':de.pct>=50?'#F97316':'#DC2626';
    supSections.push({icon:'📋',label:'التقارير اليومية',pct:de.pct,color:dc,
      detail:de.passedDays+' يوم من أصل '+de.workDaysInMonth,
      rows:[],extra:'ناقص: '+(de.workDaysInMonth-de.passedDays)+' يوم'});
  }

  // رسم الأقسام — accordion
  supSections.forEach(function(sec,si){
    var aid='sup-acc-'+si;
    h+='<div class="bg-surface r-13 bd-1-solid-border mb-10 of-hidden">';
    // رأس
    h+='<div class="d-flex ai-center p-12-14 cur-pointer gap-8 sup-acc-hd" data-aid="'+aid+'">';
    h+='<span class="fs-16">'+sec.icon+'</span>';
    h+='<div class="flex-1">';
    h+='<div class="d-flex ai-center jc-space-between mb-4">';
    h+='<span class="fs-13 fw-600">'+sec.label+'</span>';
    h+='<span style="font-size:15px;font-weight:800;color:'+sec.color+';">'+sec.pct+'%</span></div>';
    h+='<div class="h-5 bg-border r-3 of-hidden">';
    h+='<div style="height:100%;width:'+Math.min(100,sec.pct)+'%;background:'+sec.color+';border-radius:3px;"></div></div>';
    h+='<div class="fs-10 c-text-3 mt-4">'+sec.detail+'</div>';
    h+='</div>';
    h+='<span id="arr-'+aid+'" class="fs-12 c-text-3 tr-transform-_2s shrink-0">▼</span>';
    h+='</div>';
    // تفاصيل
    h+='<div id="'+aid+'" class="bdt-1-solid-border p-10-14" style="display:none">';
    if(sec.rows&&sec.rows.length){
      sec.rows.forEach(function(r){
        h+='<div class="d-flex jc-space-between fs-11 p-4-0 bdb-1-dotted-border">';
        h+='<span class="c-text">'+r.name+(r.onLeave?' 🌴':'')+'</span>';
        if(r.onLeave){
          h+='<span class="c-text-3">إجازة</span>';
        } else {
          h+='<span style="font-weight:700;color:'+(r.ok?'#16A34A':'#DC2626')+';">'+r.done+'/'+r.needed+'</span>';
        }
        h+='</div>';
      });
    } else if(sec.extra){
      h+='<div class="fs-11 c-text-2">'+sec.extra+'</div>';
    } else {
      h+='<div class="fs-11 c-text-2">'+sec.detail+'</div>';
    }
    h+='</div></div>';
  });

  h+='<div class="sechd">تفصيل الأسابيع</div>';
  visitEval.weeks.forEach(function(wk,wi){
    var wc=wk.pct>=90?'#16A34A':wk.pct>=70?'#D97706':wk.pct>=50?'#F97316':'#DC2626';
    var wid='wk-detail-'+wi;
    h+='<div class="bg-surface r-10 bd-1-solid-border mb-8 of-hidden">';
    // رأس الأسبوع — قابل للضغط
    h+='<div class="d-flex ai-center p-11 cur-pointer gap-8 wk-acc-hd" data-wid="'+wid+'">';
    h+='<div class="flex-1">';
    h+='<div class="d-flex ai-center jc-space-between mb-5">';
    h+='<div class="fs-11 c-text-3">'+wk.start+' ← '+wk.end+(wk.fullWeek?'':' ('+wk.workDays+' أيام)')+'</div>';
    h+='<div style="font-size:13px;font-weight:700;color:'+wc+';">'+wk.pct+'%</div></div>';
    h+='<div class="d-flex ai-center gap-8">';
    h+='<div class="flex-1 h-5 bg-border r-3 of-hidden">';
    h+='<div style="height:100%;width:'+wk.pct+'%;background:'+wc+';border-radius:3px;"></div></div>';
    h+='<div style="font-size:11px;color:'+wc+';font-weight:600;">'+wk.actual+'/'+wk.target+'</div></div>';
    h+='</div>';
    h+='<span id="arr-'+wid+'" class="fs-11 c-text-3 tr-transform-_2s">▼</span>';
    h+='</div>';
    // تفاصيل الزيارات في الأسبوع
    h+='<div id="'+wid+'" class="bdt-1-solid-border p-8-12" style="display:none">';
    var wkStart=new Date(wk.start.split('-').reverse().join('-')+'T00:00:00');
    var wkEnd=new Date(wk.end.split('-').reverse().join('-')+'T00:00:00');
    // تحويل التاريخ من dd-mm-yyyy إلى yyyy-mm-dd للمقارنة
    var wkVisits=(visitsList||[]).filter(function(v){
      if(v.empId!==emp.id) return false;
      var vd=new Date((v.date||'')+'T00:00:00');
      return vd>=wkStart&&vd<=wkEnd;
    }).sort(function(a,b){return (a.date||'').localeCompare(b.date||'');});
    if(wkVisits.length){
      wkVisits.forEach(function(v){
        var bname=v.branchName||v.branchId||'—';
        var bObj=(emp.branches||[]).find(function(b){return b.branchId===v.branchId;});
        if(bObj) bname=bObj.name;
        h+='<div class="d-flex jc-space-between fs-10 p-3-0 bdb-1-dotted-border">';
        h+='<span>'+(v.time==='morning'?'☀️':'🌙')+' '+bname+'</span>';
        h+='<span class="c-text-3">'+v.date+'</span>';
        h+='</div>';
      });
    } else {
      h+='<div class="fs-11 c-text-3">لا توجد زيارات هذا الأسبوع</div>';
    }
    h+='</div></div>';
  });
  body.innerHTML=h;
}

// ══════════════════════════════════════════
// تقييم التقارير اليومية
// ══════════════════════════════════════════

// ══ قواعد التقرير اليومي ══
// • آخر موعد لتقرير يوم D: الساعة 4 فجراً (بتوقيت الرياض) من اليوم التالي. بعدها «متأخر» ولا يُحتسب.
// • وقت الرفع المعتمد = وقت إنشاء المستند في خادم Firebase (أول رفع)، ولا يتأثر بالتعديل أو بساعة الجوال.
// • الأسبوع سبت→جمعة، وفيه يوم أوف واحد مرن (أي يوم) ⇒ المطلوب 6 تقارير من 7 أيام.
// • الأسبوع الذي يعبر شهرين يُقسم بالأيام بين الشهرين (نفس قاعدة الزيارات).
function reportDeadline(reportDate){
  var d=_ymd(reportDate);d.setDate(d.getDate()+1);
  return new Date(_fmt(d)+'T'+String(BIZ_DAY_START_HOUR).padStart(2,'0')+':00:00+03:00');
}
function rptStatusBadge(r){
  var up=reportUploadTime(r),ok=isReportOnTime(r.date,up);
  var t=up?new Date(up).toLocaleString('ar',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'}):'';
  return ok?'<span class="c-ok fs-12">'+ic('check')+'في الوقت</span>'
    :'<span class="c-bad fs-11 fw-700">'+ic('alert')+'متأخر'+(t?' · '+t:'')+'</span>';
}
function reportUploadTime(rep){return rep?(rep._createTime||rep.firstSavedAt||rep.savedAt||''):'';}
function isReportOnTime(reportDate, savedAt){
  if(!savedAt||!reportDate) return false;
  var t=new Date(savedAt);if(isNaN(t)) return false;
  return t<reportDeadline(reportDate);
}
// تفصيل أسبوعي: الأيام بدون تقرير، والتقارير المتأخرة (بالتاريخ واليوم)
function dailyMissingHtml(de){
  var DN=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  var lbl=function(ds){var d=_ymd(ds);return DN[d.getDay()]+' '+d.getDate()+'/'+(d.getMonth()+1);};
  var h='';
  (de.weeks||[]).forEach(function(w){
    var wd=(de.days||[]).filter(function(d){return d.wk===w.wkKey;});
    var missing=wd.filter(function(d){return !d.reported;}),late=wd.filter(function(d){return d.late;});
    var ok=w.done>=w.required;
    h+='<div class="bdt-1-dotted-border p-4-0 fs-10">';
    h+='<div class="d-flex jc-space-between"><span class="c-text-2">'+lbl(w.start)+' ← '+lbl(w.end)+(w.days<7?' ('+w.days+' أيام من الأسبوع)':'')+'</span><b style="color:'+(ok?'#16A34A':'#DC2626')+';">'+w.done+'/'+w.required+(ok?' ✓':'')+'</b></div>';
    if(missing.length)h+='<div style="color:'+(ok?'#8E8E93':'#DC2626')+';">بدون تقرير: '+missing.map(function(d){return lbl(d.date);}).join('، ')+(ok?' (أوف)':'')+'</div>';
    if(late.length)h+='<div class="c-warn">'+ic('alert')+'متأخر: '+late.map(function(d){return lbl(d.date)+(d.uploadedAt?' (رُفع '+new Date(d.uploadedAt).toLocaleString('ar',{weekday:'short',hour:'2-digit',minute:'2-digit'})+')':'');}).join('، ')+'</div>';
    h+='</div>';
  });
  return h;
}
function evalDailyReports(emp, year, month, nowMs){
  // الأسبوع (سبت→جمعة) الذي يعبر شهرين يُقسم بالأيام: المطلوب لكل جزء = 6 × أيامه ÷ 7 (يُقرَّب، والمجموع دائماً 6)
  var now=nowMs||Date.now();
  var maxPts=(emp.points&&emp.points['daily'])?parseFloat(emp.points['daily'])||0:0;
  var required=0,counted=0,lateCnt=0,days=[],weekRows=[];
  getMonthWeeks(year,month).forEach(function(w){
    var n=w.days,passed=0,onTimeCnt=0,fr=[];
    for(var d=new Date(w.start);d<=w.end;d.setDate(d.getDate()+1))fr.push(_fmt(d));
    fr.forEach(function(ds){
      var rep=dailyReports[emp.id+'_'+ds+'_rpt'];
      var up=reportUploadTime(rep);
      var due=now>=reportDeadline(ds).getTime();
      var onTime=!!rep&&isReportOnTime(ds,up);
      if(!due&&!onTime)return; // يوم لم ينتهِ وقته بعد ولا تقرير له
      if(due)passed++;
      if(onTime)onTimeCnt++;
      var late=!!rep&&!onTime;
      if(late)lateCnt++;
      days.push({date:ds,reported:!!rep,onTime:onTime,late:late,uploadedAt:up,pts:0,wk:w.wkKey});
    });
    if(!passed)return;
    var full=Math.round(amt('dailyPerWeek',year,month+1)*n/7);
    var req=passed>=n?full:Math.min(full,Math.max(0,passed-1)); // الجزء الجاري: يوم أوف مسموح
    var done=Math.min(onTimeCnt,req);
    required+=req;counted+=done;
    weekRows.push({wkKey:w.wkKey,start:fmtDate(w.start),end:fmtDate(w.end),days:n,required:req,done:done,onTime:onTimeCnt});
  });
  var pct=required>0?Math.min(100,Math.round(counted/required*100)):0;
  var ptPerReport=maxPts&&required?maxPts/required:0;
  var left={};weekRows.forEach(function(w){left[w.wkKey]=w.done;});
  days.forEach(function(d){if(d.onTime&&left[d.wk]>0){d.pts=ptPerReport;left[d.wk]--;}});
  var res={
    score:Math.round(maxPts*pct/100*10)/10,total:maxPts,pct:pct,days:days,weeks:weekRows,
    workDaysInMonth:required, // المطلوب
    passedDays:counted,       // المرفوع في الوقت والمحتسب
    late:lateCnt              // متأخر — يظهر ولا يُحتسب
  };
  if(!maxPts)res.noPoints=true;
  return res;
}

var FORM_BRANCH=[
  {sec:'انجاز العمل بالمستوى المطلوب',items:[
    'ملتزم بتحضير المنتجات بالطريقة الصحيحة',
    'ملتزم بنظافة مكان عمله باستمرار',
    'ملتزم بتعليمات التشغيل',
    'ملتزم بخطة الإنتاج اليومية ولا يقوم بعمل منتجات زائدة',
    'السرعة في تنفيذ التعليمات',
  ]},
  {sec:'جودة تحضير المشروبات',items:[
    'متابعة وقت الاستخلاص وتعديله عند اختلافه',
    'جودة تبخير الحليب',
    'تحضير القهوة المقطرة',
    'تنشيف البوتفلتر وتنظيف الأدوات بعد الاستخدام',
  ]},
  {sec:'التعاون ومساعدة الزملاء',items:[
    'يساعد زملائه في العمل بدون الاخلال بمكانه',
    'لا ينتقد أو يقلل من أداء زميله',
  ]},
  {sec:'القدرة على استيعاب قواعد وأساليب العمل',items:[
    'لديه الرغبة والقدرة على التعلم',
    'اجتاز المهارات الكافية للعمل',
    'يستوعب تعليمات التشغيل',
    'يتقبل التوجيهات وينفذها',
  ]},
  {sec:'الالتزام بأنظمة وسياسات الشركة',items:[
    'ملتزم بموعد الحضور والانصراف',
    'ملتزم بتعليمات صحة وسلامة الغذاء',
  ]},
  {sec:'الاهتمام بتطوير وتحسين مستوى العمل',items:[
    'يطور أدائه بالعمل وسريع التعلم',
    'يساعد زملائه الجدد للتعلم',
  ]},
  {sec:'الاجتهاد والتجاوب مع ضغط العمل',items:[
    'يتحمل ضغوط العمل',
    'يجيد العمل والإنتاج الصحيح في ضغط العمل',
    'يساعد الآخرين في أماكنهم أثناء ضغط العمل',
    'لا يؤخر الطلبات والمنتجات على العملاء',
    'يؤدي عمله بسرعة واتقان',
    'ملتزم بتعليمات مديره المباشر',
  ]},
  {sec:'المحافظة على ممتلكات الشركة',items:[
    'يحافظ على المعدات والأدوات',
    'يبادر لحل أي مشكلة دون إفساد الأدوات',
  ]},
  {sec:'القدرة على العمل دون مراقبة',items:[
    'يجيد العمل منفرداً في أوقات ضغط العمل',
    'ملتزم بارتداء الكمامة والقفاز طوال الدوام',
    'لا يتكاسل أو يتهرب أثناء العمل',
  ]},
  {sec:'القدرة على تحمل مسؤولية أكبر',items:[
    'يبادر دائماً للعمل دون طلب منه',
    'عند إسناد له مهمة ينفذها تماماً',
    'يتحمل أخطاء عمله ولا ينكرها',
  ]},
  {sec:'المظهر',items:[
    'الشعر قصير',
    'أظافر مقصوصة',
    'زي العمل نظيف ومرتب',
    'كاب نظيف وسليم',
    'لا يصدر منه رائحة كريهة',
  ]},
];

var FORM_LAB=[
  {sec:'انجاز العمل بالمستوى المطلوب',items:[
    'ملتزم بالتسوية الصحيحة للمنتج',
    'ملتزم بنظافة مكان عمله باستمرار',
    'ملتزم بتعليمات التشغيل',
    'السرعة في تنفيذ التعليمات',
    'يساعد زملائه في العمل بدون الاخلال بمكانه',
    'لا يقوم بمضايقة زميله أو كثير الكلام',
    'يتعامل بهدوء مع زملاء العمل',
    'يحافظ على الخامات ولا يهدرها',
    'لديه الرغبة والقدرة على التعلم',
    'اجتاز المهارات الكافية للعمل',
    'يستوعب تعليمات التشغيل',
    'يتقبل التوجيهات وانتقاد الرؤساء',
    'ملتزم بخطة الإنتاج اليومية',
  ]},
  {sec:'الالتزام بأنظمة وسياسات الشركة',items:[
    'ملتزم بموعد الحضور والانصراف',
    'ملتزم بتعليمات صحة وسلامة الغذاء',
    'يساعد زملائه الجدد للتعلم',
  ]},
  {sec:'الاجتهاد والتجاوب مع ضغط العمل',items:[
    'يتحمل ضغوط العمل',
    'يجيد العمل والإنتاج الصحيح في ضغط العمل',
    'يساعد الآخرين في أماكنهم أثناء ضغط العمل',
    'لا يؤخر الطلبات والمنتجات',
    'يؤدي عمله بسرعة واتقان',
    'ملتزم بتعليمات مديره المباشر',
  ]},
  {sec:'المحافظة على ممتلكات الشركة',items:[
    'يحافظ على المعدات والأدوات',
    'يبادر لحل أي مشكلة دون إفساد الأدوات',
  ]},
  {sec:'القدرة على العمل دون مراقبة',items:[
    'يجيد العمل منفرداً في أوقات ضغط العمل',
    'ملتزم بارتداء الكمامة والقفاز طوال الدوام',
    'لا يتكاسل أو يتهرب أثناء العمل',
  ]},
  {sec:'المظهر',items:[
    'الشعر قصير',
    'أظافر مقصوصة',
    'زي العمل نظيف ومرتب',
    'حذاء سليم وغير مقطوع',
    'لا يصدر منه رائحة كريهة',
  ]},
];

// ── القسم 9: ملاحظة منصة من التقرير اليومي تتحوّل لمهمة بضغطة ──
// المهمة تنفتح لنفس المشرف برقم ثابت plat_<التقرير>_<المنصة> عشان الضغطة الثانية ما تكررها.
async function drPlatTasks(empId,date){
  var r=dailyReports[empId+'_'+date+'_rpt'];if(!r)return;
  await loadTasks();
  var rows=platList(r).filter(function(p){return (r[pltKey(p)]||'').trim();});
  var h='<div class="shtitle">ملاحظات المنصات ← مهمة</div><div class="fs-11 c-text-3 mb-8">'+esc(date)+' · كل ملاحظة تقدر تحوّلها مهمة للمشرف بضغطة، وتتابعها من «المهام».</div>';
  rows.forEach(function(p){var k=pltKey(p),id='plat_'+r.id+'_'+k,done=_tasks.some(function(t){return t.id===id;});
    h+='<div class="ui-card mb-8" style="padding:10px 12px"><div class="fw-700 fs-13">'+esc(p.name)+'</div><div class="fs-12 lh-1_8 mb-6">'+esc(r[k])+'</div>'+
      (done?UI.chip('تحوّلت مهمة','ok'):'<label class="flbl">المدة (أيام)</label><input class="finp" type="number" min="1" max="30" value="3" id="dpt-d-'+k+'"/>'+UI.btn({label:'حوّلها مهمة',block:true,onclick:"drPlatToTask('"+empId+"','"+date+"','"+k+"',this)"}))+'</div>';});
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
async function drPlatToTask(empId,date,k,btn){
  var r=dailyReports[empId+'_'+date+'_rpt'];if(!r)return;
  var p=platList(r).find(function(x){return pltKey(x)===k;});if(!p)return;
  var days=Math.max(1,parseInt((document.getElementById('dpt-d-'+k)||{}).value)||3);
  if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var id='plat_'+r.id+'_'+k;
  var data={empId:empId,title:'متابعة ملاحظة '+p.name,description:(r[k]||'').trim()+'\n(من التقرير اليومي '+date+')',links:[],
    deadlineDays:days,importance:0,status:'pending',createdAt:new Date().toISOString(),date:bizDate(),createdBy:'admin',source:'dailyReport',reportId:r.id,platform:k};
  try{await fbUp('tasks',id,data);data.id=id;if(!_tasks.some(function(t){return t.id===id;}))_tasks.push(data);
    if(window.fbToast)fbToast('انفتحت مهمة للمشرف');drPlatTasks(empId,date);}
  catch(e){alert('تعذّر: '+(e.message||''));if(btn){btn.disabled=false;btn.textContent='حوّلها مهمة';}}
}
