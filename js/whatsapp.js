// ══ صفحة الواتس عند صالح ══
async function initWhatsappAdminPage(){
  var body=document.getElementById('whatsapp-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  await loadWhatsappData();
  if(emps.length===0){var r=await fbGet('employees');emps=r;}
  renderWhatsappAdminPage(body);
}

function renderWhatsappAdminPage(body){
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var groups=window._waGroupsList||[];

  var h='<div style="display:flex;gap:8px;margin-bottom:14px;">';
  h+='<button onclick="openAddWARecord()" style="flex:1;padding:12px;background:#25D366;color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;cursor:pointer;">+ تسجيل ملاحظة</button>';
  h+='<button onclick="openManageGroups()" style="padding:12px 14px;background:#F2F2F7;color:#1C1C1E;border:none;border-radius:11px;font-size:13px;font-weight:600;cursor:pointer;">📱 القروبات</button>';
  h+='</div>';

  // ── القروبات المسجلة ──
  if(groups.length){
    h+='<div style="background:#ECFDF5;border-radius:10px;padding:10px;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:6px;">';
    groups.forEach(function(g){
      h+='<span style="font-size:11px;background:#fff;color:#065F46;padding:3px 10px;border-radius:12px;border:1px solid #A7F3D0;">📱 '+g.name+'</span>';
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
    h+='<div class="empty-st"><div style="font-size:40px;">💬</div><div style="font-size:13px;margin-top:10px;">لا توجد ملاحظات هذا الشهر</div></div>';
  }
  body.innerHTML=h;
}

function _renderWARecord(r,isAdmin){
  var emp=emps.find(function(e){return e.id===r.empId;})||{name:'—'};
  var deduct=parseInt(r.deduction)||0;
  var h='<div style="background:#fff;border-radius:11px;border:1.5px solid #FEE2E2;padding:12px;margin-bottom:8px;">';
  h+='<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">';
  h+='<div style="flex:1;">';
  // المشرف + القروب في نفس السطر
  h+='<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">';
  if(isAdmin)h+='<span style="font-size:11px;font-weight:700;color:#003B72;">'+emp.name+'</span><span style="color:#C7C7CC;">·</span>';
  if(r.groupName)h+='<span style="font-size:11px;color:#065F46;background:#ECFDF5;padding:1px 7px;border-radius:10px;">📱 '+r.groupName+'</span>';
  h+='</div>';
  h+='<div style="font-size:13px;font-weight:600;color:#1C1C1E;margin-bottom:3px;">'+r.note+'</div>';
  h+='<div style="font-size:10px;color:#8E8E93;">'+r.date+'</div>';
  h+='</div>';
  h+='<div style="text-align:center;flex-shrink:0;">';
  h+='<div style="font-size:18px;font-weight:800;color:#DC2626;">−'+deduct+'</div>';
  h+='<div style="font-size:9px;color:#8E8E93;">نقطة</div>';
  h+='</div></div>';
  if(isAdmin){
    h+='<button onclick="deleteWARecord(\''+r._docId+'\')" style="font-size:10px;color:#DC2626;background:#FEF2F2;border:none;border-radius:6px;padding:3px 9px;cursor:pointer;margin-top:7px;">حذف</button>';
  }
  h+='</div>';
  return h;
}

// ── إضافة ملاحظة ──
function openAddWARecord(){
  var today=bizDate();
  var groups=window._waGroupsList||[];
  var empOpts=emps.map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var groupOpts=groups.map(function(g){return'<option value="'+g.name+'">'+g.name+'</option>';}).join('');

  var html='<div class="shtitle">تسجيل ملاحظة واتس</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">';
  html+='<div><label class="flbl">المشرف *</label><select class="finp" id="wa-emp" style="margin-bottom:0;"><option value="">— اختر —</option>'+empOpts+'</select></div>';
  html+='<div><label class="flbl">القروب</label><select class="finp" id="wa-group" style="margin-bottom:0;"><option value="">— اختر —</option>'+groupOpts+'</select></div>';
  html+='</div>';
  html+='<label class="flbl" style="margin-top:10px;">أو اسم مخصص (اختياري)</label>';
  html+='<input class="finp" id="wa-custom" placeholder="اسم مخصص..."/>';
  html+='<label class="flbl">الملاحظة *</label>';
  html+='<textarea class="finp" id="wa-note" rows="3" style="resize:none;height:70px;" placeholder="اكتب الملاحظة..."></textarea>';
  html+='<label class="flbl">تاريخ الرسالة *</label>';
  html+='<input class="finp" id="wa-date" type="date" value="'+today+'"/>';
  html+='<label class="flbl">قيمة الخصم</label>';
  html+='<div style="display:flex;gap:8px;margin-bottom:4px;">';
  html+='<button id="wa-d5" onclick="setWADeduct(5)" style="flex:1;padding:9px;background:#FEE2E2;color:#DC2626;border:2px solid #EF4444;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;">−5</button>';
  html+='<button id="wa-dcust" onclick="setWADeduct(0)" style="flex:1;padding:9px;background:#F2F2F7;color:#636366;border:2px solid #E5E5EA;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;">عدد آخر</button>';
  html+='</div>';
  html+='<div id="wa-cust-wrap" style="display:none;margin-bottom:4px;">';
  html+='<input class="finp" id="wa-dcust-val" type="number" min="1" max="100" placeholder="عدد النقاط..." style="margin-bottom:0;"/>';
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
  if(!empId){alert('اختر المشرف');return;}
  if(!note){alert('الملاحظة مطلوبة');return;}
  if(!date){alert('التاريخ مطلوب');return;}
  if(deduct<1){alert('قيمة الخصم يجب أن تكون 1 على الأقل');return;}
  var finalGroup=custom||groupSel||'';
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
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
  var html='<div class="shtitle">📱 قروبات الواتس</div>';
  html+='<div id="mg-list">';
  if(!groups.length){
    html+='<div style="text-align:center;padding:16px;color:#8E8E93;font-size:13px;">لا توجد قروبات بعد</div>';
  } else {
    groups.forEach(function(g,i){
      html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:9px;background:#F9F9FB;border-radius:9px;margin-bottom:6px;">';
      html+='<span style="font-size:13px;font-weight:600;">📱 '+g.name+'</span>';
      html+='<button onclick="removeGroup('+i+')" style="font-size:10px;color:#DC2626;background:#FEF2F2;border:none;border-radius:5px;padding:3px 9px;cursor:pointer;">حذف</button>';
      html+='</div>';
    });
  }
  html+='</div>';
  html+='<div style="display:flex;gap:8px;margin-top:10px;">';
  html+='<input class="finp" id="mg-new" placeholder="اسم القروب..." style="margin-bottom:0;flex:1;"/>';
  html+='<button onclick="addGroup()" style="padding:10px 14px;background:#003B72;color:#fff;border:none;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;">+ إضافة</button>';
  html+='</div>';
  html+='<div class="fbrow" style="margin-top:12px;"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(html);
}

async function addGroup(){
  var name=((document.getElementById('mg-new')||{value:''}).value||'').trim();
  if(!name){alert('اسم القروب مطلوب');return;}
  var groups=window._waGroupsList||[];
  if(groups.find(function(g){return g.name===name;})){alert('القروب موجود بالفعل');return;}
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
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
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
  h+='<div style="display:flex;align-items:center;justify-content:space-between;">';
  h+='<div><div style="font-size:14px;font-weight:700;">هذا الشهر</div>';
  h+='<div style="font-size:11px;color:#8E8E93;">'+monthRecords.length+' ملاحظة</div></div>';
  h+='<div style="text-align:center;"><div style="font-size:24px;font-weight:800;color:'+(totalDeduct>0?'#DC2626':'#16A34A')+';">'+(totalDeduct>0?'−'+totalDeduct:'✓')+'</div>';
  h+='<div style="font-size:10px;color:#8E8E93;">'+(totalDeduct>0?'نقطة خصم':'بدون خصم')+'</div></div>';
  h+='</div></div>';

  if(!records.length){
    h+='<div class="empty-st"><div style="font-size:40px;">💬</div><div style="font-size:13px;margin-top:10px;">لا توجد ملاحظات</div></div>';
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
