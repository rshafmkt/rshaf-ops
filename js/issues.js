// ══ صفحة المشاكل عند صالح ══
async function initIssuesAdminPage(){
  var body=document.getElementById('issues-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  await loadIssues();
  if(emps.length===0){var r=await fbGet('employees');emps=r;}
  if(!subs.length){subs=await fbGet('subEmployees');}
  renderIssuesAdminPage(body);
}

function renderIssuesAdminPage(body){
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');

  var h='<button onclick="openAddIssue()" class="w-100p p-12 bg-dc2626 c-fff bd-none r-11 fs-14 fw-700 cur-pointer mb-14">'+ic('alert')+'تسجيل مشكلة</button>';

  // ── ملخص الشهر ──
  var monthIssues=_issues.filter(function(r){return (r.date||'').startsWith(monthKey);});
  var totalDeduct=monthIssues.reduce(function(s,r){return s+(parseInt(r.deduction)||0);},0);

  if(monthIssues.length){
    // تجميع بالمشرف
    var byEmp={};
    monthIssues.forEach(function(r){
      if(!byEmp[r.empId])byEmp[r.empId]=[];
      byEmp[r.empId].push(r);
    });
    h+='<div class="d-grid cols-repeat-2-1fr gap-8 mb-14">';
    h+='<div class="bg-bad-soft r-10 p-10 ta-center">';
    h+='<div class="fs-20 fw-800 c-bad">'+monthIssues.length+'</div>';
    h+='<div class="fs-10 c-bad">مشكلة هذا الشهر</div></div>';
    h+='<div class="bg-bad-soft r-10 p-10 ta-center">';
    h+='<div class="fs-20 fw-800 c-bad">−'+totalDeduct+'</div>';
    h+='<div class="fs-10 c-bad">إجمالي الخصم</div></div>';
    h+='</div>';

    h+='<div class="sechd">مشاكل هذا الشهر ('+monthIssues.length+')</div>';
    monthIssues.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})
      .forEach(function(r){h+=_renderIssueCard(r,true);});
  } else {
    h+='<div class="empty-st"><div class="fs-40">'+ic('check',0,1)+'</div><div class="fs-13 mt-10">لا توجد مشاكل مسجلة هذا الشهر</div></div>';
  }

  body.innerHTML=h;
}

function _renderIssueCard(r,isAdmin){
  var emp=emps.find(function(e){return e.id===r.empId;})||{name:'—'};
  var deduct=parseInt(r.deduction)||0;
  var h='<div class="bg-surface r-11 bd-1_5-solid-fee2e2 p-12 mb-8">';
  h+='<div class="d-flex ai-flex-start jc-space-between gap-8">';
  h+='<div class="flex-1">';
  // المشرف + اسم الموظف
  h+='<div class="d-flex ai-center gap-5 wrap-wrap mb-5">';
  if(isAdmin)h+='<span class="fs-11 fw-700 c-brand">'+emp.name+'</span><span class="c-text-3">·</span>';
  h+='<span class="fs-11 fw-700 c-bad bg-bad-soft p-1-8 r-10">'+ic('user')+r.empName+'</span>';
  h+='</div>';
  // المشكلة
  h+='<div class="fs-13 fw-600 c-text mb-3">'+r.issue+'</div>';
  // سبب الخصم
  if(r.reason)h+='<div class="fs-11 c-text-2 mb-3">'+ic('pin')+r.reason+'</div>';
  h+='<div class="fs-10 c-text-3">'+rsD(r.date)+'</div>';
  h+='</div>';
  h+='<div class="ta-center shrink-0">';
  h+='<div class="fs-18 fw-800 c-bad">−'+deduct+'</div>';
  h+='<div class="fs-9 c-text-3">نقطة</div>';
  h+='</div></div>';
  if(isAdmin){
    h+='<button onclick="deleteIssue(\''+r._docId+'\')" class="fs-10 c-bad bg-bad-soft bd-none r-6 p-3-9 cur-pointer mt-7">حذف</button>';
  }
  h+='</div>';
  return h;
}

// ── إضافة مشكلة ──
function openAddIssue(){
  var today=bizDate();
  var empOpts=orgSups().map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');

  var html='<div class="shtitle">'+ic('alert')+'تسجيل مشكلة</div>';
  html+='<label class="flbl">المشرف *</label>';
  html+='<select class="finp" id="is-emp" onchange="loadSubsForIssue()"><option value="">— اختيار —</option>'+empOpts+'</select>';
  html+='<label class="flbl">اسم الموظف *</label>';
  html+='<div class="d-flex gap-8">';
  html+='<select class="flex-1 mb-0 finp" id="is-sub"><option value="">— اختيار من القائمة —</option></select>';
  html+='</div>';
  html+='<input class="mt-6 finp" id="is-sub-custom" placeholder="أو كتابة الاسم مباشرة..."/>';
  html+='<label class="flbl">المشكلة *</label>';
  html+='<textarea class="rsz-none h-60 finp" id="is-issue" rows="2" placeholder="وصف المشكلة..."></textarea>';
  html+='<label class="flbl">سبب الخصم</label>';
  html+='<input class="finp" id="is-reason" placeholder="سبب الخصم (اختياري)..."/>';
  html+='<label class="flbl">التاريخ *</label>';
  html+='<input class="finp" id="is-date" type="date" value="'+today+'"/>';
  html+='<label class="flbl">قيمة الخصم *</label>';
  html+='<input class="finp" id="is-deduct" type="number" min="1" max="100" placeholder="عدد النقاط..." value="5"/>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveIssue()">حفظ</button></div>';
  showM(html);
}

function loadSubsForIssue(){
  var empId=(document.getElementById('is-emp')||{value:''}).value;
  var sel=document.getElementById('is-sub');if(!sel)return;
  var empSubs=subs.filter(function(s){return s.supervisorId===empId;});
  sel.innerHTML='<option value="">— اختيار من القائمة —</option>'+
    empSubs.map(function(s){return'<option value="'+s.name+'">'+s.name+'</option>';}).join('');
}

async function saveIssue(){
  var empId=(document.getElementById('is-emp').value||'').trim();
  var subSel=(document.getElementById('is-sub').value||'').trim();
  var subCustom=(document.getElementById('is-sub-custom').value||'').trim();
  var empName=subCustom||subSel;
  var issue=(document.getElementById('is-issue').value||'').trim();
  var reason=(document.getElementById('is-reason').value||'').trim();
  var date=(document.getElementById('is-date').value||'').trim();
  var deduct=parseInt((document.getElementById('is-deduct')||{value:'5'}).value)||0;
  if(!empId){alert('الرجاء اختيار المشرف');return;}
  if(!empName){alert('اسم الموظف مطلوب');return;}
  if(!issue){alert('المشكلة مطلوبة');return;}
  if(!date){alert('التاريخ مطلوب');return;}
  if(deduct<1){alert('قيمة الخصم يجب أن تكون 1 على الأقل');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
  var data={empId:empId,empName:empName,issue:issue,reason:reason,date:date,deduction:deduct,createdAt:new Date().toISOString()};
  var res=await fbAdd('empIssues',data);
  data._docId=res&&res.name?res.name.split('/').pop():'';
  _issues.push(data);
  closeM();
  renderIssuesAdminPage(document.getElementById('issues-body'));
}

async function deleteIssue(docId){
  if(!confirm('حذف هذه المشكلة؟'))return;
  await fbDel('empIssues',docId);
  _issues=_issues.filter(function(r){return r._docId!==docId;});
  renderIssuesAdminPage(document.getElementById('issues-body'));
}

// ══ صفحة المشاكل عند المشرف (عرض فقط) ══
async function initSupIssuesPage(body){
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  if(!curUser)return;
  await loadIssues();
  renderSupIssuesPage(body);
}

function renderSupIssuesPage(body){
  var records=_issues.filter(function(r){return r.empId===curUser.id;})
    .sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var monthRecs=records.filter(function(r){return (r.date||'').startsWith(monthKey);});
  var totalDeduct=monthRecs.reduce(function(s,r){return s+(parseInt(r.deduction)||0);},0);

  var h='';
  h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(totalDeduct>0?'#FEE2E2':'#E5E5EA')+';padding:13px;margin-bottom:14px;">';
  h+='<div class="d-flex ai-center jc-space-between">';
  h+='<div><div class="fs-14 fw-700">هذا الشهر</div>';
  h+='<div class="fs-11 c-text-3">المشاكل المسجلة: '+monthRecs.length+'</div></div>';
  h+='<div class="ta-center"><div style="font-size:24px;font-weight:800;color:'+(totalDeduct>0?'#DC2626':'#16A34A')+';">'+(totalDeduct>0?'−'+totalDeduct:'✓')+'</div>';
  h+='<div class="fs-10 c-text-3">'+(totalDeduct>0?'نقطة خصم':'بدون خصم')+'</div></div>';
  h+='</div></div>';

  if(!records.length){
    h+='<div class="empty-st"><div class="fs-40">'+ic('check',0,1)+'</div><div class="fs-13 mt-10">لا توجد مشاكل مسجلة</div></div>';
    body.innerHTML=h; return;
  }
  h+='<div class="sechd">السجل الكامل</div>';
  records.forEach(function(r){h+=_renderIssueCard(r,false);});
  body.innerHTML=h;
}

// ── تقييم المشاكل في التقييم الشهري ──
function evalIssuesRating(emp,year,month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var recs=_issues.filter(function(r){return r.empId===emp.id&&(r.date||'').startsWith(monthKey);});
  var deductions=recs.reduce(function(s,r){return s+(parseInt(r.deduction)||0);},0);
  return{count:recs.length,deductions:deductions,noData:recs.length===0};
}

// ══════════════════════════════════════════════════════════
// نظام هدف المبيعات
// ══════════════════════════════════════════════════════════
// البنية:
// salesTargets: {branchId, branchName, empId, quarter, year,
//   months: {1:{sales,avgBill}, 2:{...}, 3:{...}}}
// salesActual:  {branchId, branchName, empId, month, year,
//   actualSales, actualAvg, achievedSales, achievedAvg, uploadedAt}

var _salesTargets=[];
var _salesActual=[];

async function loadSalesData(fresh){
  var res=await Promise.all([fbGet('salesTargets',fresh?{fresh:true}:null),fbGet('salesActual',fresh?{fresh:true}:null)]);
  _salesTargets=res[0]||[];
  _salesActual=res[1]||[];
}

// ── helpers ──
function _currentQuarter(month){ return Math.ceil((month+1)/3); }
function _quarterMonths(q){ return [q*3-2, q*3-1, q*3]; } // 1-indexed months
function _monthName(m){
  return ['يناير','فبراير','مارس','أبريل','مايو','يونيو',
          'يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][m-1]||'';
}
function _fmtNum(n){ return n?Number(n).toLocaleString(RS_LOC):'—'; }
