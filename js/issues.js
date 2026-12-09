// ══ صفحة المشاكل عند صالح ══
async function initIssuesAdminPage(){
  var body=document.getElementById('issues-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  await loadIssues();
  if(emps.length===0){var r=await fbGet('employees');emps=r;}
  if(!subs.length){subs=await fbGet('subEmployees');}
  renderIssuesAdminPage(body);
}

function renderIssuesAdminPage(body){
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');

  var h='<button onclick="openAddIssue()" style="width:100%;padding:12px;background:#DC2626;color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:14px;">⚠️ تسجيل مشكلة</button>';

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
    h+='<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:14px;">';
    h+='<div style="background:#FEF2F2;border-radius:10px;padding:10px;text-align:center;">';
    h+='<div style="font-size:20px;font-weight:800;color:#DC2626;">'+monthIssues.length+'</div>';
    h+='<div style="font-size:10px;color:#DC2626;">مشكلة هذا الشهر</div></div>';
    h+='<div style="background:#FEF2F2;border-radius:10px;padding:10px;text-align:center;">';
    h+='<div style="font-size:20px;font-weight:800;color:#DC2626;">−'+totalDeduct+'</div>';
    h+='<div style="font-size:10px;color:#DC2626;">إجمالي الخصم</div></div>';
    h+='</div>';

    h+='<div class="sechd">مشاكل هذا الشهر ('+monthIssues.length+')</div>';
    monthIssues.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})
      .forEach(function(r){h+=_renderIssueCard(r,true);});
  } else {
    h+='<div class="empty-st"><div style="font-size:40px;">✅</div><div style="font-size:13px;margin-top:10px;">لا توجد مشاكل مسجلة هذا الشهر</div></div>';
  }

  body.innerHTML=h;
}

function _renderIssueCard(r,isAdmin){
  var emp=emps.find(function(e){return e.id===r.empId;})||{name:'—'};
  var deduct=parseInt(r.deduction)||0;
  var h='<div style="background:#fff;border-radius:11px;border:1.5px solid #FEE2E2;padding:12px;margin-bottom:8px;">';
  h+='<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">';
  h+='<div style="flex:1;">';
  // المشرف + اسم الموظف
  h+='<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:5px;">';
  if(isAdmin)h+='<span style="font-size:11px;font-weight:700;color:#003B72;">'+emp.name+'</span><span style="color:#C7C7CC;">·</span>';
  h+='<span style="font-size:11px;font-weight:700;color:#DC2626;background:#FEF2F2;padding:1px 8px;border-radius:10px;">👤 '+r.empName+'</span>';
  h+='</div>';
  // المشكلة
  h+='<div style="font-size:13px;font-weight:600;color:#1C1C1E;margin-bottom:3px;">'+r.issue+'</div>';
  // سبب الخصم
  if(r.reason)h+='<div style="font-size:11px;color:#636366;margin-bottom:3px;">📌 '+r.reason+'</div>';
  h+='<div style="font-size:10px;color:#8E8E93;">'+r.date+'</div>';
  h+='</div>';
  h+='<div style="text-align:center;flex-shrink:0;">';
  h+='<div style="font-size:18px;font-weight:800;color:#DC2626;">−'+deduct+'</div>';
  h+='<div style="font-size:9px;color:#8E8E93;">نقطة</div>';
  h+='</div></div>';
  if(isAdmin){
    h+='<button onclick="deleteIssue(\''+r._docId+'\')" style="font-size:10px;color:#DC2626;background:#FEF2F2;border:none;border-radius:6px;padding:3px 9px;cursor:pointer;margin-top:7px;">حذف</button>';
  }
  h+='</div>';
  return h;
}

// ── إضافة مشكلة ──
function openAddIssue(){
  var today=bizDate();
  var empOpts=emps.map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');

  var html='<div class="shtitle">⚠️ تسجيل مشكلة</div>';
  html+='<label class="flbl">المشرف *</label>';
  html+='<select class="finp" id="is-emp" onchange="loadSubsForIssue()"><option value="">— اختر —</option>'+empOpts+'</select>';
  html+='<label class="flbl">اسم الموظف *</label>';
  html+='<div style="display:flex;gap:8px;">';
  html+='<select class="finp" id="is-sub" style="flex:1;margin-bottom:0;"><option value="">— اختر من القائمة —</option></select>';
  html+='</div>';
  html+='<input class="finp" id="is-sub-custom" placeholder="أو اكتب الاسم مباشرة..." style="margin-top:6px;"/>';
  html+='<label class="flbl">المشكلة *</label>';
  html+='<textarea class="finp" id="is-issue" rows="2" style="resize:none;height:60px;" placeholder="وصف المشكلة..."></textarea>';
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
  sel.innerHTML='<option value="">— اختر من القائمة —</option>'+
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
  if(!empId){alert('اختر المشرف');return;}
  if(!empName){alert('اسم الموظف مطلوب');return;}
  if(!issue){alert('المشكلة مطلوبة');return;}
  if(!date){alert('التاريخ مطلوب');return;}
  if(deduct<1){alert('قيمة الخصم يجب أن تكون 1 على الأقل');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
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
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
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
  h+='<div style="display:flex;align-items:center;justify-content:space-between;">';
  h+='<div><div style="font-size:14px;font-weight:700;">هذا الشهر</div>';
  h+='<div style="font-size:11px;color:#8E8E93;">'+monthRecs.length+' مشكلة مسجلة</div></div>';
  h+='<div style="text-align:center;"><div style="font-size:24px;font-weight:800;color:'+(totalDeduct>0?'#DC2626':'#16A34A')+';">'+(totalDeduct>0?'−'+totalDeduct:'✓')+'</div>';
  h+='<div style="font-size:10px;color:#8E8E93;">'+(totalDeduct>0?'نقطة خصم':'بدون خصم')+'</div></div>';
  h+='</div></div>';

  if(!records.length){
    h+='<div class="empty-st"><div style="font-size:40px;">✅</div><div style="font-size:13px;margin-top:10px;">لا توجد مشاكل مسجلة</div></div>';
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

async function loadSalesData(){
  var res=await Promise.all([fbGet('salesTargets'),fbGet('salesActual')]);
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
function _fmtNum(n){ return n?Number(n).toLocaleString('ar-SA'):'—'; }
