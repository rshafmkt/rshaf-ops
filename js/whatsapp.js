// ══ صفحة الواتس عند صالح ══
async function initWhatsappAdminPage(){
  var body=document.getElementById('whatsapp-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  await loadWhatsappData();
  if(emps.length===0){var r=await fbGet('employees');emps=r;}
  renderWhatsappAdminPage(body);
}

function renderWhatsappAdminPage(body){
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var groups=window._waGroupsList||[];

  var h='<div class="d-flex gap-8 mb-14">';
  h+='<button onclick="openAddWARecord()" class="flex-1 p-12 bg-25d366 c-fff bd-none r-11 fs-14 fw-700 cur-pointer">+ تسجيل ملاحظة</button>';
  h+='<button onclick="openManageGroups()" class="p-12-14 bg-surface-2 c-text bd-none r-11 fs-13 fw-600 cur-pointer">'+ic('phone')+'المجموعات</button>';
  h+='</div>';

  // ── القروبات المسجلة ──
  if(groups.length){
    h+='<div class="bg-ok-soft r-10 p-10 mb-14 d-flex wrap-wrap gap-6">';
    groups.forEach(function(g){
      h+='<span class="fs-11 bg-surface c-ok p-3-10 r-12 bd-1-solid-ok">'+ic('phone')+g.name+'</span>';
    });
    h+='</div>';
  }

  // ── ملاحظات هذا الشهر ──
  var monthRecords=_waRecords.filter(function(r){return (r.date||'').startsWith(monthKey);})
    .sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});

  if(monthRecords.length){
    h+='<div class="sechd">ملاحظات هذا الشهر ('+monthRecords.length+')</div>';
    monthRecords.forEach(function(r){h+=_renderWARecord(r,true);});
  } else {
    h+='<div class="empty-st"><div class="fs-40">'+ic('message',0,1)+'</div><div class="fs-13 mt-10">لا توجد ملاحظات هذا الشهر</div></div>';
  }
  body.innerHTML=h;
}

function _renderWARecord(r,isAdmin){
  var emp=emps.find(function(e){return e.id===r.empId;})||{name:'—'};
  var deduct=parseInt(r.deduction)||0;
  var h='<div class="bg-surface r-11 bd-1_5-solid-fee2e2 p-12 mb-8">';
  h+='<div class="d-flex ai-flex-start jc-space-between gap-8">';
  h+='<div class="flex-1">';
  // المشرف + القروب في نفس السطر
  h+='<div class="d-flex ai-center gap-6 mb-4">';
  if(isAdmin)h+='<span class="fs-11 fw-700 c-brand">'+emp.name+'</span><span class="c-text-3">·</span>';
  if(r.groupName)h+='<span class="fs-11 c-ok bg-ok-soft p-1-7 r-10">'+ic('phone')+r.groupName+'</span>';
  h+='</div>';
  h+='<div class="fs-13 fw-600 c-text mb-3">'+r.note+'</div>';
  h+='<div class="fs-10 c-text-3">'+rsD(r.date)+'</div>';
  h+='</div>';
  h+='<div class="ta-center shrink-0">';
  h+='<div class="fs-18 fw-800 c-bad">−'+deduct+'</div>';
  h+='<div class="fs-9 c-text-3">نقطة</div>';
  h+='</div></div>';
  if(isAdmin){
    h+='<button onclick="deleteWARecord(\''+r._docId+'\')" class="fs-10 c-bad bg-bad-soft bd-none r-6 p-3-9 cur-pointer mt-7">حذف</button>';
  }
  h+='</div>';
  return h;
}

// ── إضافة ملاحظة ──
function openAddWARecord(){
  var today=bizDate();
  var groups=window._waGroupsList||[];
  var empOpts=orgSups().map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var groupOpts=groups.map(function(g){return'<option value="'+g.name+'">'+g.name+'</option>';}).join('');

  var html='<div class="shtitle">تسجيل ملاحظة واتساب</div>';
  html+='<div class="d-grid cols-1fr-1fr gap-8">';
  html+='<div><label class="flbl">المشرف *</label><select class="mb-0 finp" id="wa-emp"><option value="">— اختيار —</option>'+empOpts+'</select></div>';
  html+='<div><label class="flbl">المجموعة</label><select class="mb-0 finp" id="wa-group"><option value="">— اختيار —</option>'+groupOpts+'</select></div>';
  html+='</div>';
  html+='<label class="mt-10 flbl">أو اسم مخصص (اختياري)</label>';
  html+='<input class="finp" id="wa-custom" placeholder="اسم مخصص..."/>';
  html+='<label class="flbl">الملاحظة *</label>';
  html+='<textarea class="rsz-none h-70 finp" id="wa-note" rows="3" placeholder="الملاحظة..."></textarea>';
  html+='<label class="flbl">تاريخ الرسالة *</label>';
  html+='<input class="finp" id="wa-date" type="date" value="'+today+'"/>';
  html+='<label class="flbl">قيمة الخصم</label>';
  html+='<div class="d-flex gap-8 mb-4">';
  html+='<button id="wa-d5" onclick="setWADeduct(5)" class="flex-1 p-9 bg-bad-soft c-bad bd-2-solid-bad r-8 fs-13 fw-700 cur-pointer">−5</button>';
  html+='<button id="wa-dcust" onclick="setWADeduct(0)" class="flex-1 p-9 bg-surface-2 c-text-2 bd-2-solid-border r-8 fs-12 fw-600 cur-pointer">عدد آخر</button>';
  html+='</div>';
  html+='<div id="wa-cust-wrap" class="mb-4" style="display:none">';
  html+='<input class="mb-0 finp" id="wa-dcust-val" type="number" min="1" max="100" placeholder="عدد النقاط..."/>';
  html+='</div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveWARecord()">حفظ</button></div>';
  window._waDeduct=5;
  showM(html);
}

function setWADeduct(v){
  window._waDeduct=v;
  var b5=document.getElementById('wa-d5'),bc=document.getElementById('wa-dcust');
  var cw=document.getElementById('wa-cust-wrap');
  if(v===5){
    if(b5){b5.style.background='#FEE2E2';b5.style.color='#DC2626';b5.style.borderColor='#EF4444';}
    if(bc){bc.style.background='#F2F2F7';bc.style.color='#636366';bc.style.borderColor='#E5E5EA';}
    if(cw)cw.style.display='none';
  }else{
    if(bc){bc.style.background='#FEE2E2';bc.style.color='#DC2626';bc.style.borderColor='#EF4444';}
    if(b5){b5.style.background='#F2F2F7';b5.style.color='#636366';b5.style.borderColor='#E5E5EA';}
    if(cw)cw.style.display='block';
  }
}

async function saveWARecord(){
  var empId=(document.getElementById('wa-emp').value||'').trim();
  var groupSel=(document.getElementById('wa-group').value||'').trim();
  var custom=(document.getElementById('wa-custom').value||'').trim();
  var note=(document.getElementById('wa-note').value||'').trim();
  var date=(document.getElementById('wa-date').value||'').trim();
  var deduct=window._waDeduct===5?5:parseInt((document.getElementById('wa-dcust-val')||{value:'0'}).value)||0;
  if(!empId){alert('الرجاء اختيار المشرف');return;}
  if(!note){alert('الملاحظة مطلوبة');return;}
  if(!date){alert('التاريخ مطلوب');return;}
  if(deduct<1){alert('قيمة الخصم يجب أن تكون 1 على الأقل');return;}
  var finalGroup=custom||groupSel||'';
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
  var data={empId:empId,groupName:finalGroup,note:note,date:date,deduction:deduct,createdAt:new Date().toISOString()};
  var res=await fbAdd('waRecords',data);
  data._docId=res&&res.name?res.name.split('/').pop():'';
  _waRecords.push(data);
  closeM();
  renderWhatsappAdminPage(document.getElementById('whatsapp-body'));
}

async function deleteWARecord(docId){
  if(!confirm('حذف هذه الملاحظة؟'))return;
  await fbDel('waRecords',docId);
  _waRecords=_waRecords.filter(function(r){return r._docId!==docId;});
  renderWhatsappAdminPage(document.getElementById('whatsapp-body'));
}

// ── إدارة القروبات (مشتركة لكل المشرفين) ──
function openManageGroups(){
  var groups=window._waGroupsList||[];
  var html='<div class="shtitle">'+ic('phone')+'مجموعات الواتساب</div>';
  html+='<div id="mg-list">';
  if(!groups.length){
    html+='<div class="ta-center p-16 c-text-3 fs-13">لا توجد مجموعات بعد</div>';
  } else {
    groups.forEach(function(g,i){
      html+='<div class="d-flex ai-center jc-space-between p-9 bg-surface r-9 mb-6">';
      html+='<span class="fs-13 fw-600">'+ic('phone')+g.name+'</span>';
      html+='<button onclick="removeGroup('+i+')" class="fs-10 c-bad bg-bad-soft bd-none r-5 p-3-9 cur-pointer">حذف</button>';
      html+='</div>';
    });
  }
  html+='</div>';
  html+='<div class="d-flex gap-8 mt-10">';
  html+='<input class="mb-0 flex-1 finp" id="mg-new" placeholder="اسم المجموعة..."/>';
  html+='<button onclick="addGroup()" class="p-10-14 bg-navy c-fff bd-none r-9 fs-13 fw-600 cur-pointer">+ إضافة</button>';
  html+='</div>';
  html+='<div class="mt-12 fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(html);
}

async function addGroup(){
  var name=((document.getElementById('mg-new')||{value:''}).value||'').trim();
  if(!name){alert('اسم المجموعة مطلوب');return;}
  var groups=window._waGroupsList||[];
  if(groups.find(function(g){return g.name===name;})){alert('المجموعة موجودة بالفعل');return;}
  var newGroups=groups.concat({name:name,id:'g'+Date.now()});
  await _saveGroups(newGroups);
  var inp=document.getElementById('mg-new');if(inp)inp.value='';
  openManageGroups();
}

async function removeGroup(idx){
  var groups=window._waGroupsList||[];
  var newGroups=groups.filter(function(_,i){return i!==idx;});
  await _saveGroups(newGroups);
  openManageGroups();
}

async function _saveGroups(newGroups){
  window._waGroupsList=newGroups;
  var doc=window._waGroupsDoc;
  if(doc&&doc._docId){
    await fbUp('waGroups',doc._docId,{groups:newGroups});
  } else {
    var res=await fbAdd('waGroups',{groups:newGroups});
    window._waGroupsDoc={_docId:res&&res.name?res.name.split('/').pop():'',groups:newGroups};
  }
}

// ══ صفحة الواتس عند المشرف (عرض فقط) ══
async function initSupWhatsappPage(body){
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  if(!curUser)return;
  await loadWhatsappData();
  renderSupWhatsappPage(body);
}

function renderSupWhatsappPage(body){
  var records=_waRecords.filter(function(r){return r.empId===curUser.id;})
    .sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var monthRecords=records.filter(function(r){return (r.date||'').startsWith(monthKey);});
  var totalDeduct=monthRecords.reduce(function(s,r){return s+(parseInt(r.deduction)||0);},0);

  var h='';
  // ملخص الشهر
  h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(totalDeduct>0?'#FEE2E2':'#E5E5EA')+';padding:13px;margin-bottom:14px;">';
  h+='<div class="d-flex ai-center jc-space-between">';
  h+='<div><div class="fs-14 fw-700">هذا الشهر</div>';
  h+='<div class="fs-11 c-text-3">'+arC(monthRecords.length,'ملاحظة')+'</div></div>';
  h+='<div class="ta-center"><div style="font-size:24px;font-weight:800;color:'+(totalDeduct>0?'#DC2626':'#16A34A')+';">'+(totalDeduct>0?'−'+totalDeduct:'✓')+'</div>';
  h+='<div class="fs-10 c-text-3">'+(totalDeduct>0?'نقطة خصم':'بدون خصم')+'</div></div>';
  h+='</div></div>';

  if(!records.length){
    h+='<div class="empty-st"><div class="fs-40">'+ic('message',0,1)+'</div><div class="fs-13 mt-10">لا توجد ملاحظات</div></div>';
    body.innerHTML=h;return;
  }

  h+='<div class="sechd">السجل الكامل</div>';
  records.forEach(function(r){h+=_renderWARecord(r,false);});
  body.innerHTML=h;
}

// ── تقييم الواتس في التقييم الشهري ──
function evalWhatsappRating(emp,year,month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var records=_waRecords.filter(function(r){return r.empId===emp.id&&(r.date||'').startsWith(monthKey);});
  var deductions=records.reduce(function(s,r){return s+(parseInt(r.deduction)||0);},0);
  return{count:records.length,deductions:deductions,noData:records.length===0};
}

// ══════════════════════════════════════════════════════════
// نظام مشاكل الموظفين
// ══════════════════════════════════════════════════════════

var _issues=[];

async function loadIssues(){
  _issues=await fbGet('empIssues');
}
