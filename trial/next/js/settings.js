// ── المشرفون ──
function _setSupsHtml(){
  var h='<button onclick="openAddEmp()" class="w-100p p-11 bg-navy c-fff bd-none r-11 fs-13 fw-700 cur-pointer mb-12">+ إضافة مستخدم</button>';
  if(!emps.length)return h+'<div class="empty-st">لا يوجد مشرفون</div>';
  emps.forEach(function(e){
    var t=supType(e);
    var nBr=(e.branches||[]).filter(function(b){return b&&b.name;}).length;
    var nOv=0,nQ=0;
    emps.forEach(function(x){if(supType(x)==='quality')return;(x.branches||[]).forEach(function(b){if(b&&b.name&&b.oversightSupId===e.id)nOv++;if(b&&b.name&&qEnabled(b)&&!b.isLabBranch)nQ++;});});
    var nSubs=subs.filter(function(s){return s.supervisorId===e.id;}).length;
    h+='<div class="bg-surface r-13 bd-1-solid-border p-13 mb-10">';
    h+='<div class="d-flex ai-center jc-space-between gap-8 mb-8">';
    h+='<div class="fs-14 fw-700">'+e.name+'</div>';
    h+='<div class="d-flex gap-6"><button data-id="'+e.id+'" onclick="curEmp=this.getAttribute(\'data-id\');openEditEmp();" class="p-5-11 bg-brand-soft c-brand bd-none r-8 fs-11 fw-700 cur-pointer">الأقسام والبيانات</button>'+
      '<button data-id="'+e.id+'" onclick="setOpenDet(this)" class="p-5-11 bg-surface-2 bd-none r-8 fs-11 fw-600 cur-pointer">التفاصيل ›</button></div></div>';
    h+='<div class="fs-11 c-text-2 mb-4">النوع: <b>'+esc(userTypeName(e))+'</b> <span class="c-text-3">(يتغيّر من «الأقسام والبيانات»)</span></div>';
    if(t==='admin'){h+='<div class="fs-11 c-text-2">'+(e.modules||[]).length+' قسم</div></div>';return;}
    h+='<div class="fs-11 c-text-2">'+
      (t==='quality'?'🔍 يشرف على '+nQ+' فرع (المفعّل لها مشرف الجودة)':'🏪 '+nBr+' فرع أساسي'+(t==='branch_oversight'?' · 👁️ '+nOv+' فرع تشغيل':''))+
      ' · 👥 '+nSubs+' موظف</div>';
    if(t!=='branch_oversight'&&nOv)h+='<div class="fs-10 c-warn mt-4">'+ic('alert')+'معيّن مدير تشغيل على '+nOv+' فرع لكن نوعه ليس «مدير تشغيل»</div>';
    h+='</div>';
  });
  return h;
}
function setOpenDet(el){window._detFromSettings=true;openDet(el.getAttribute('data-id'));go('pg-emp-det');}

// ── الموظفون (المكان الوحيد لإدارتهم) ──
function _setSubsHtml(){
  var f=window._setSubFilter||'';
  var q=(window._setSubSearch||'').trim();
  var h='<button onclick="openAddSub()" class="w-100p p-11 bg-navy c-fff bd-none r-11 fs-13 fw-700 cur-pointer mb-10">+ إضافة موظف</button>'+bzTools()+(f==='__miss'?'':bzBanner(subs,"window._setSubFilter='__miss';window._setSubBr='';renderSettings();"));
  var fb=window._setSubBr||'',bl=bzBranches();
  h+='<div class="d-flex gap-6 mb-8">';
  h+='<select class="m-0 flex-1 finp" aria-label="المشرف" onchange="window._setSubFilter=this.value;renderSettings();"><option value="">كل المشرفين</option>'+
    orgSups(f).map(function(e){return '<option value="'+e.id+'"'+(f===e.id?' selected':'')+'>'+e.name+'</option>';}).join('')+
    '<option value="__none"'+(f==='__none'?' selected':'')+'>غير معيّن</option><option value="__leave"'+(f==='__leave'?' selected':'')+'>في إجازة</option><option value="__miss"'+(f==='__miss'?' selected':'')+'>الفرع أو الشفت مطلوب</option></select>';
  h+='<select class="m-0 flex-1 finp" aria-label="الفرع" onchange="window._setSubBr=this.value;renderSettings();"><option value="">كل الفروع</option>'+bl.map(function(b){return '<option value="'+esc(b.id)+'"'+(fb===b.id?' selected':'')+'>'+esc(b.id===BZ_DRV?'السائقين':b.name)+'</option>';}).join('')+'</select></div>';
  h+='<div class="mb-12">';
  h+='<input class="m-0 finp" placeholder="🔍 بحث بالاسم" value="'+esc(q)+'" onchange="window._setSubSearch=this.value;renderSettings();"/></div>';
  var list=subs.filter(function(s){
    if(f==='__none'&&s.supervisorId)return false;
    if(f==='__leave'&&!isOnLeave(s))return false;
    if(f==='__miss'&&!bzMiss(s))return false;
    if(fb){var eb=bzOf(s);if(eb.bid!==fb&&!bl.some(function(b){return b.id===fb&&b.name===eb.name;}))return false;}
    if(f&&f.indexOf('__')!==0&&s.supervisorId!==f)return false;
    if(q&&(s.name||'').indexOf(q)===-1)return false;
    return true;
  });
  h+='<div class="fs-11 c-text-3 mb-8">'+list.length+' موظف</div>';
  list.forEach(function(s){
    var onLeave=isOnLeave(s),hc=certDaysLeft(s.healthCertExpiry),he=certDaysLeft(s.healthEduExpiry);
    h+='<div style="background:#fff;border-radius:12px;border:1px solid #E5E5EA;padding:12px;margin-bottom:9px;'+(subCertAlert(s)||bzMiss(s)?RED_BOX:'')+'">';
    h+='<div class="fs-14 fw-700">'+s.name+(onLeave?' <span class="leavebadge">'+ic('leaves')+'إجازة</span>':'')+(s.isLabEmp?' <span class="fs-10 c-text-3">'+ic('lab')+'معمل</span>':'')+'</div>';
    h+='<div class="fs-11 c-text-2 m-3-0-6">'+(s.role||'موظف')+' · '+(s.supervisorId?'المشرف: '+_empName(s.supervisorId):'<span class="c-bad">غير معيّن</span>')+(s.phone?' · '+s.phone:'')+'</div>'+(bzLine(s)?'<div class="mb-6">'+bzLine(s)+fxTag(s)+'</div>':'');
    if(s.healthCertExpiry||s.healthEduExpiry){
      h+='<div class="fs-10 mb-6">'+
        (s.healthCertExpiry?'<span style="color:'+(hc<=30?'#DC2626':'#636366')+';">'+ic('stethoscope')+'الشهادة: '+s.healthCertExpiry+(hc<0?' (منتهية)':hc<=30?' ('+hc+' يوم)':'')+'</span> ':'')+
        (s.healthEduExpiry?'<span style="color:'+(he<=30?'#DC2626':'#636366')+';"> · '+ic('stethoscope')+'التثقيف: '+s.healthEduExpiry+'</span>':'')+'</div>';
    }
    if(onLeave||s.leaveStart)h+='<div class="fs-10 c-warn mb-6">'+leaveTxt(s)+'</div>';
    h+='<div class="jc-flex-start sbbtns">'+
      '<button class="c-ok bg-ok-soft sbbtn" onclick="editSub(\''+s.id+'\')">تعديل</button>'+
      (window._setSolo?'':s.leaveStart?'<button class="c-ok bg-ok-soft sbbtn" onclick="cancelLeave(\''+s.id+'\')">إنهاء الإجازة</button>':
        '<button class="c-warn bg-warn-soft sbbtn" onclick="setLeave(\''+s.id+'\',\''+s.name+'\')">'+ic('leaves')+'إجازة</button>')+
      '<button class="c-brand bg-brand-soft sbbtn" onclick="moveSub(\''+s.id+'\',\''+s.name+'\')">نقل</button>'+
      '<button class="c-bad bg-bad-soft sbbtn" onclick="delSub(\''+s.id+'\')">حذف</button>'+
      '</div></div>';
  });
  return h;
}

// ── الفريق: تقييمات الموظفين والفروع (انتقلت من الرئيسية) ──
function _setTeamHtml(){
  var c=function(id,icon,n,d){return '<div class="bg-surface r-13 bd-1-solid-border p-13 mb-10 d-flex ai-center gap-10 cur-pointer" onclick="modClick(\''+id+'\')"><div class="mico">'+modIco(id,icon)+'</div><div class="flex-1"><div class="fs-14 fw-700">'+n+'</div><div class="fs-11 c-text-2">'+d+'</div></div><span class="c-text-3">‹</span></div>';};
  return c('emp_rating','⭐','تقييمات الموظفين','تقييم الموظفين ونماذجه')+c('branch_rate','🏪','تقييمات الفروع','تقييم الفروع ونماذجه');
}

// ── الفروع ──
function _setBranchesHtml(){
  var h='<button onclick="setAddBranch()" class="w-100p p-11 bg-navy c-fff bd-none r-11 fs-13 fw-700 cur-pointer mb-12">+ إضافة فرع</button>';
  var hasQuality=emps.some(function(e){return supType(e)==='quality';});
  var n=0;
  emps.forEach(function(e){
    var brs=(e.branches||[]).map(function(b,i){return{b:b,i:i};}).filter(function(x){return x.b&&x.b.name;});
    if(!brs.length||supType(e)==='quality')return;
    h+='<div class="sechd">'+e.name+' ('+brs.length+')</div>';
    brs.forEach(function(x){
      var b=x.b,i=x.i;n++;
      var ovOpts='<option value="">— بدون —</option>'+emps.filter(function(o){return o.id!==e.id&&supType(o)!=='quality';}).map(function(o){
        return '<option value="'+o.id+'"'+(b.oversightSupId===o.id?' selected':'')+'>'+o.name+(supType(o)==='branch_oversight'?'':' ⚠️')+'</option>';}).join('');
      var offs=[];PERM_TYPES.forEach(function(t){if(!branchPerm(b,'primary',t.k))offs.push(t.n);});
      var A=' data-eid="'+e.id+'" data-idx="'+i+'" ';
      h+='<div class="bg-surface r-13 bd-1-solid-border p-13 mb-10">';
      h+='<div class="d-flex jc-space-between ai-center mb-8">';
      h+='<div><div class="fs-14 fw-700">'+ic('branch')+b.name+'</div><div class="fs-10 c-text-3">'+(b.region?b.region+' · ':'')+(b.startDate?'يبدأ '+b.startDate:'بدون تاريخ بدء')+(b.isLabBranch?' · 🧪 معمل':'')+'</div></div>';
      h+='<button'+A+'onclick="setBranchBtn(this,\'edit\')" class="p-5-10 bg-brand-soft c-brand bd-none r-7 fs-11 fw-600 cur-pointer">تعديل</button></div>';
      h+='<div class="d-grid cols-auto-1fr gap-6-10 ai-center fs-12">';
      h+='<span class="c-text-2">المشرف الأساسي</span><div class="d-flex jc-space-between ai-center"><b>'+e.name+'</b>'+
        '<button'+A+'onclick="setBranchBtn(this,\'transfer\')" class="p-4-9 bg-ok-soft c-ok bd-none r-6 fs-10 fw-600 cur-pointer">نقل ↔</button></div>';
      h+='<span class="c-text-2">مدير التشغيل</span><select class="m-0 p-6-8 fs-12 finp"'+A+'onchange="setBranchField(this,\'oversightSupId\',this.value)">'+ovOpts+'</select>';
      if(b.oversightSupId)h+='<span class="c-text-2">هدف مدير التشغيل/أسبوع</span><div class="d-flex gap-6 ai-center">'+
        '☀️<input type="number" min="0" class="m-0 p-5 w-56 ta-center finp"'+A+'value="'+(b.ovTargetMorning||0)+'" onchange="setBranchField(this,\'ovTargetMorning\',Math.max(0,parseInt(this.value)||0))"/>'+
        '🌙<input type="number" min="0" class="m-0 p-5 w-56 ta-center finp"'+A+'value="'+(b.ovTargetEvening||0)+'" onchange="setBranchField(this,\'ovTargetEvening\',Math.max(0,parseInt(this.value)||0))"/></div>';
      var dups=emps.filter(function(o){return o.id!==e.id&&supType(o)!=='quality'&&(o.branches||[]).some(function(x){return x&&x.name===b.name;});});
      var vo=_isOvCopy(b,e);
      h+='<span class="c-text-2">زيارات فقط</span><label class="d-flex ai-center gap-6 cur-pointer wrap-wrap"><input type="checkbox"'+A+(vo?' checked':'')+' onchange="setBranchField(this,\'visitsOnly\',this.checked)" class="w-18 h-18 accent-brand"/>'+
        (vo?'مدير التشغيل: زيارات فقط بدون تقييمات'+(b.visitsOnly===undefined?' <span class="fs-10 c-text-3">(تلقائي)</span>':''):'لا')+(dups.length?' <span class="fs-10 c-warn fw-700">'+ic('alert')+'مكرر عند '+dups.map(function(o){return o.name;}).join('، ')+'</span>':'')+'</label>';
      h+='<span class="c-text-2">مدير الجودة</span><label class="d-flex ai-center gap-6 cur-pointer"><input type="checkbox"'+A+(qEnabled(b)?' checked':'')+' onchange="setBranchField(this,\'qualityEnabled\',this.checked)" class="w-18 h-18 accent-brand"/>'+
        (qEnabled(b)?'يشرف عليه':'لا يشرف عليه')+(hasQuality?'':' <span class="fs-10 c-warn">(لا يوجد مدير جودة)</span>')+'</label>';
      if(hasQuality&&qEnabled(b)&&!b.visitsOnly)h+='<span class="c-text-2">زيارات الجودة/أسبوع</span><div class="d-flex gap-6 ai-center">'+
        '☀️<input type="number" min="0" class="m-0 p-5 w-56 ta-center finp"'+A+'value="'+(b.qTargetMorning||0)+'" onchange="setBranchField(this,\'qTargetMorning\',Math.max(0,parseInt(this.value)||0))"/>'+
        '🌙<input type="number" min="0" class="m-0 p-5 w-56 ta-center finp"'+A+'value="'+(b.qTargetEvening||0)+'" onchange="setBranchField(this,\'qTargetEvening\',Math.max(0,parseInt(this.value)||0))"/></div>';
      h+='</div>';
      h+='<div class="d-flex jc-space-between ai-center mt-10 pt-9 bdt-1-solid-border">';
      h+='<span style="font-size:10px;color:'+(offs.length?'#D97706':'#8E8E93')+';">'+(offs.length?'موقوف للأساسي: '+offs.join('، '):'كل الصلاحيات مفعّلة للأساسي')+'</span>';
      h+='<button'+A+'onclick="openPermMatrix(this)" class="p-6-11 bg-navy c-fff bd-none r-8 fs-11 fw-700 cur-pointer">'+ic('lock')+'الصلاحيات</button></div>';
      h+='</div>';
    });
  });
  if(!n)h+='<div class="empty-st">لا توجد فروع</div>';
  return h;
}
function setAddBranch(){
  var opts=emps.filter(function(e){return supType(e)!=='quality';}).map(function(e){return '<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  showM('<div class="shtitle">إضافة فرع</div><label class="flbl">مشرف الفرع</label><select class="finp" id="nb-sup">'+opts+'</select>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" onclick="openVisitSettings(document.getElementById(\'nb-sup\').value)">متابعة</button></div>');
}
function setBranchBtn(el,action){
  var eid=el.getAttribute('data-eid'),idx=parseInt(el.getAttribute('data-idx'));
  if(action==='edit')editBranchByIdx(eid,idx);
  else if(action==='transfer')transferBranch(eid,idx);
}
async function _saveBranchPatch(eid,idx,patch){
  var emp=emps.find(function(e){return e.id===eid;});if(!emp)return;
  var brs=[].concat(emp.branches||[]);if(!brs[idx])return;
  brs[idx]=Object.assign({},brs[idx],patch);
  if(!brs[idx].branchId)brs[idx].branchId=genBranchId();
  await fbUp('employees',eid,{branches:brs});
  emp.branches=brs;
}
async function setBranchField(el,field,value){
  el.disabled=true;
  var p={};p[field]=value;
  await _saveBranchPatch(el.getAttribute('data-eid'),parseInt(el.getAttribute('data-idx')),p);
  renderSettings();
}
function openPermMatrix(el){
  var eid=el.getAttribute('data-eid'),idx=parseInt(el.getAttribute('data-idx'));
  var emp=emps.find(function(e){return e.id===eid;});var b=emp&&(emp.branches||[])[idx];if(!b)return;
  window._permEid=eid;window._permIdx=idx;
  var h='<div class="shtitle">'+ic('lock')+'صلاحيات '+b.name+'</div>';
  h+='<div class="fs-11 c-text-3 ta-center mb-10">الأساسي: '+emp.name+(b.oversightSupId?' · مدير التشغيل: '+_empName(b.oversightSupId):'')+(qEnabled(b)?' · مدير الجودة مفعّل':'')+'</div>';
  h+='<table class="w-100p bc-collapse fs-12"><tr><th class="ta-right p-6"></th>';
  PERM_ROLES.forEach(function(r){h+='<th class="p-6 fs-11">'+r.n+'</th>';});
  h+='</tr>';
  PERM_TYPES.forEach(function(t){
    h+='<tr class="bdt-1-solid-border"><td class="p-8-6 fw-600">'+t.n+'</td>';
    PERM_ROLES.forEach(function(r){
      var allowed=!r.only||r.only.indexOf(t.k)!==-1;
      var inactive=(r.k==='oversight'&&!b.oversightSupId)||(r.k==='quality'&&!qEnabled(b));
      h+='<td class="ta-center">'+(allowed?'<input type="checkbox" class="op-_4 w-18 h-18 perm-cb" data-role="'+r.k+'" data-type="'+t.k+'"'+(branchPerm(b,r.k,t.k)?' checked':'')+(inactive?'':' style="width:18px;height:18px;accent-color:#003B72;"')+'/>':'<span class="c-text-3">—</span>')+'</td>';
    });
    h+='</tr>';
  });
  h+='</table>';
  h+='<div class="fs-10 c-text-3 mt-8 lh-1_6">• إيقاف صلاحية عن الأساسي يُخرج الفرع من ذلك البند في تقييمه الشهري.<br>• مدير التشغيل: زيارات فقط بدون تقييمات.<br>• عمود الباهت غير فعّال حتى تعيين مدير تشغيل أو تفعيل مدير الجودة للفرع.</div>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="savePermMatrix()">حفظ</button></div>';
  showM(h);
}
async function savePermMatrix(){
  var perms={};
  document.querySelectorAll('.perm-cb').forEach(function(cb){
    var r=cb.getAttribute('data-role'),t=cb.getAttribute('data-type');
    (perms[r]=perms[r]||{})[t]=cb.checked;
  });
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  await _saveBranchPatch(window._permEid,window._permIdx,{perms:perms});
  closeM();
}

// ══════════ منشئ النماذج (التقارير) ══════════
// النماذج المدمجة تبدأ بمحتوى البرنامج الحالي كما هو؛ أي تعديل يُحفظ في formDefs ويطغى على الأصل (ويمكن استعادته).
function _beDefault(){return BRANCH_EVAL_ITEMS.map(function(c){return{sec:c.cat,items:c.items};});}
var FORM_REGISTRY=[
  {key:'emp_eval',     name:'تقييم الموظف — المشرف',      icon:'⭐',target:'employee',scale:'5',    role:'primary',def:function(){return FORM_BRANCH;}},
  {key:'q_emp_eval',   name:'تقييم الموظف — مدير الجودة', icon:'🔍',target:'employee',scale:'5',    role:'quality',perMonth:1,def:function(){return FORM_BRANCH;}},
  {key:'branch_eval',  name:'تقييم الفرع — المشرف',        icon:'🏪',target:'branch',  scale:'yesno',role:'primary',def:_beDefault},
  {key:'q_branch_eval',name:'تقييم الفرع — مدير الجودة',   icon:'🔍',target:'branch',  scale:'yesno',role:'quality',perMonth:1,def:_beDefault},
  {key:'housing',      name:'تقييم السكن',                  icon:'🏠',target:'branch',  scale:'yesno',role:'primary',def:function(){return[{sec:'',items:HOUSING_FORM}];}},
  {key:'warehouse',    name:'تقرير المستودع',               icon:'📦',target:'none',    scale:'yesno',role:'primary',def:function(){return BFORM_WAREHOUSE;}},
  {key:'lab_facility', name:'تقرير المعمل',                 icon:'🧪',target:'none',    scale:'yesno',role:'primary',def:function(){return BFORM_LAB;}}
];
var FORM_TARGETS={employee:'موظف',branch:'فرع',none:'عام (بدون موظف أو فرع)'};
var FORM_SCALES={'5':'من 1 إلى 5','yesno':'نعم / لا'};
var FORM_ROLES={primary:'المشرف',quality:'مدير الجودة',all:'الجميع'};
window._formDefs=window._formDefs||{};
function _regEntry(key){return FORM_REGISTRY.find(function(r){return r.key===key;});}
function formDef(key){
  var r=_regEntry(key),o=window._formDefs[key]||null;
  if(r){var d=Object.assign({},r,{builtin:true});if(o){['name','icon','perMonth'].forEach(function(k){if(o[k]!==undefined&&o[k]!=='')d[k]=o[k];});d.overridden=!!(o.sections&&o.sections.length);}return d;}
  return o?Object.assign({key:key,builtin:false},o):null;
}
function formSections(key){
  var o=window._formDefs[key],r=_regEntry(key);
  var src=(o&&Array.isArray(o.sections)&&o.sections.length)?o.sections:(r?r.def():[]);
  return src.map(function(s){return{sec:s.sec||'',items:(s.items||[]).slice()};});
}
function formItems(key){var a=[];formSections(key).forEach(function(s){a=a.concat(s.items);});return a;}
function allFormKeys(){
  var keys=FORM_REGISTRY.map(function(r){return r.key;});
  Object.keys(window._formDefs||{}).forEach(function(k){if(k.indexOf('custom_')===0&&keys.indexOf(k)===-1)keys.push(k);});
  return keys;
}
function isQualityUser(){return curRole==='supervisor'&&curUser&&supType(curUser)==='quality';}
function qEnabled(b){return !!b&&b.qualityEnabled!==false;} // افتراضياً مدير الجودة على كل الفروع
function customFormsFor(emp){
  var isQ=supType(emp)==='quality';
  return allFormKeys().filter(function(k){
    if(k.indexOf('custom_')!==0)return false;
    var d=formDef(k);if(!d||d.active===false)return false;
    return d.role==='all'||(d.role==='quality')===isQ;
  });
}

// ── واجهة المنشئ في الإعدادات ──
function _setReportsHtml(){
  var h='<div class="bg-surface r-13 bd-1-solid-border p-13 mb-14">'+
    '<label class="flbl" for="set-wa">رقم واتساب استلام التقرير اليومي</label>'+
    '<div class="d-flex gap-8"><input class="mb-0 dir-ltr ta-left finp" id="set-wa" type="tel" inputmode="numeric" value="'+reportWa()+'"/>'+
    '<button id="set-wa-btn" onclick="saveReportWa()" class="flex-none p-0-16 bg-navy c-fff bd-none r-10 fs-13 fw-700 cur-pointer">حفظ</button></div>'+
    '<div class="fs-11 c-text-3 mt-6">التقرير اليومي للمشرفين يفتح واتساب على هذا الرقم.</div></div>';
  h+='<button onclick="openFormEditor(\'\')" class="w-100p p-11 bg-navy c-fff bd-none r-11 fs-13 fw-700 cur-pointer mb-12">+ نموذج / تقرير جديد</button>';
  h+='<div class="fs-11 c-text-3 mb-10 lh-1_6">النماذج الحالية مأخوذة من البرنامج كما هي. تعديل البنود يسري على التقييمات الجديدة فقط، والتقييمات السابقة تبقى ببنودها.</div>';
  [['النماذج الأساسية',false],['نماذج مضافة',true]].forEach(function(g){
    var keys=allFormKeys().filter(function(k){return (k.indexOf('custom_')===0)===g[1];});
    if(!keys.length)return;
    h+='<div class="sechd">'+g[0]+'</div>';
    keys.forEach(function(k){
      var d=formDef(k),n=formItems(k).length;
      h+='<div style="background:#fff;border-radius:12px;border:1px solid #E5E5EA;padding:12px;margin-bottom:8px;display:flex;align-items:center;gap:10px;'+(d.active===false?'opacity:.55;':'')+'">'+
        '<span class="fs-20">'+(d.icon||'📝')+'</span><div class="flex-1"><div class="fs-13 fw-700">'+d.name+'</div>'+
        '<div class="fs-10 c-text-3">'+n+' بند · '+FORM_SCALES[d.scale]+' · '+FORM_TARGETS[d.target]+' · يعبّئه: '+FORM_ROLES[d.role]+
        (d.perMonth?' · '+d.perMonth+'/شهر':'')+(d.overridden?' · <span class="c-warn">معدّل</span>':'')+(d.active===false?' · موقوف':'')+'</div></div>'+
        '<button data-key="'+k+'" onclick="openFormEditor(this.getAttribute(\'data-key\'))" class="p-6-11 bg-brand-soft c-brand bd-none r-8 fs-11 fw-700 cur-pointer">تعديل</button></div>';
    });
  });
  return h;
}
function _feSecBlock(sec,i){
  return '<div class="bg-surface r-10 p-10 mb-8 fe-sec">'+
    '<div class="d-flex gap-6 mb-6"><input class="m-0 flex-1 finp fe-title" placeholder="عنوان القسم (اختياري)" value="'+esc(sec.sec||'')+'"/>'+
    '<button onclick="this.closest(\'.fe-sec\').remove()" class="p-0-10 bg-bad-soft c-bad bd-none r-8 cur-pointer">✕</button></div>'+
    '<textarea class="m-0 rsz-vertical fs-12 lh-1_7 finp fe-items" rows="5" placeholder="بند في كل سطر">'+esc((sec.items||[]).join('\n'))+'</textarea></div>';
}
function openFormEditor(key){
  var isNew=!key;
  var d=isNew?{name:'',icon:'📝',target:'employee',scale:'5',role:'primary',perMonth:1,active:true,builtin:false}:formDef(key);
  if(!d)return;
  var secs=isNew?[{sec:'',items:[]}]:formSections(key);
  window._feKey=key||('custom_'+Date.now());window._feBuiltin=!!d.builtin;
  var sel=function(id,map,val,dis){return '<select class="finp" id="'+id+'"'+(dis?' disabled':'')+'>'+Object.keys(map).map(function(k){return '<option value="'+k+'"'+(k===val?' selected':'')+'>'+map[k]+'</option>';}).join('')+'</select>';};
  var h='<div class="shtitle">'+(isNew?'نموذج جديد':'تعديل: '+d.name)+'</div>';
  h+='<div class="d-grid cols-1fr-70 gap-8"><div><label class="flbl">الاسم</label><input class="finp" id="fe-name" value="'+esc(d.name)+'"/></div><div><label class="flbl">رمز</label><input class="ta-center finp" id="fe-icon" value="'+esc(d.icon||'📝')+'"/></div></div>';
  if(d.builtin){
    h+='<div class="fs-11 c-text-2 bg-surface-2 r-9 p-8-10 mb-10">'+FORM_SCALES[d.scale]+' · '+FORM_TARGETS[d.target]+' · يعبّئه: '+FORM_ROLES[d.role]+'</div>';
    if(d.role==='quality')h+='<label class="flbl">المطلوب شهرياً لكل '+(d.target==='branch'?'فرع':'موظف')+'</label><input class="finp" type="number" min="1" id="fe-per" value="'+(d.perMonth||1)+'"/>';
  } else {
    h+='<div class="fgrid"><div><label class="flbl">يُقيَّم فيه</label>'+sel('fe-target',FORM_TARGETS,d.target)+'</div><div><label class="flbl">طريقة التقييم</label>'+sel('fe-scale',FORM_SCALES,d.scale)+'</div></div>';
    h+='<div class="fgrid"><div><label class="flbl">يعبّئه</label>'+sel('fe-role',FORM_ROLES,d.role)+'</div><div><label class="flbl">المطلوب شهرياً (لكل موظف/فرع)</label><input class="finp" type="number" min="1" id="fe-per" value="'+(d.perMonth||1)+'"/></div></div>';
    h+='<label class="d-flex ai-center gap-8 fs-13 mb-10"><input type="checkbox" id="fe-active"'+(d.active!==false?' checked':'')+' class="w-18 h-18 accent-brand"/> مفعّل</label>';
    h+='<div class="fs-10 c-text-3 m-n4-0-10">نقاط النموذج في التقييم الشهري تُحدَّد من «'+ic('settings')+'نقاط الأقسام» لكل مشرف.</div>';
  }
  h+='<div class="sechd">البنود</div><div id="fe-secs">'+secs.map(_feSecBlock).join('')+'</div>';
  h+='<button onclick="document.getElementById(\'fe-secs\').insertAdjacentHTML(\'beforeend\',_feSecBlock({sec:\'\',items:[]}))" class="w-100p p-8 bg-surface-2 bd-none r-9 fs-12 fw-600 cur-pointer mb-6">+ قسم</button>';
  if(d.builtin&&d.overridden)h+='<button onclick="resetFormDef()" class="w-100p p-8 bg-warn-soft c-warn bd-none r-9 fs-12 fw-600 cur-pointer mb-6">↺ استعادة بنود البرنامج الأصلية</button>';
  if(!d.builtin&&!isNew)h+='<button onclick="deleteFormDef()" class="w-100p p-8 bg-bad-soft c-bad bd-none r-9 fs-12 fw-600 cur-pointer mb-6">حذف النموذج</button>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveFormDef()">حفظ</button></div>';
  showM(h);
}
async function saveFormDef(){
  var key=window._feKey,builtin=window._feBuiltin;
  var name=(document.getElementById('fe-name').value||'').trim();if(!name){alert('الاسم مطلوب');return;}
  var secs=[];
  document.querySelectorAll('#fe-secs .fe-sec').forEach(function(el){
    var items=(el.querySelector('.fe-items').value||'').split('\n').map(function(x){return x.trim();}).filter(Boolean);
    if(items.length)secs.push({sec:(el.querySelector('.fe-title').value||'').trim(),items:items});
  });
  if(!secs.length){alert('يلزم إضافة بند واحد على الأقل');return;}
  var data={name:name,icon:(document.getElementById('fe-icon').value||'📝').trim(),sections:secs};
  var per=document.getElementById('fe-per');if(per)data.perMonth=Math.max(1,parseInt(per.value)||1);
  if(!builtin){
    data.target=document.getElementById('fe-target').value;data.scale=document.getElementById('fe-scale').value;
    data.role=document.getElementById('fe-role').value;data.active=document.getElementById('fe-active').checked;
  }
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  await fbUp('formDefs',key,data);
  window._formDefs[key]=Object.assign({},window._formDefs[key]||{},data);
  closeM();
}
async function resetFormDef(){
  if(!confirm('استعادة البنود الأصلية للنموذج؟'))return;
  var key=window._feKey;await fbUp('formDefs',key,{sections:[]});
  if(window._formDefs[key])window._formDefs[key].sections=[];
  closeM();
}
async function deleteFormDef(){
  if(!confirm('حذف النموذج؟ التعبئات السابقة تبقى محفوظة.'))return;
  var key=window._feKey;await fbDel('formDefs',key);delete window._formDefs[key];closeM();
}

// ══════════ تعبئة النماذج المضافة (المشرف / مدير الجودة) ══════════
function _formTargets(emp,d,year,month){
  var isQ=supType(emp)==='quality';
  if(d.target==='employee')return (isQ?qualitySubs():subs.filter(function(s){return s.supervisorId===emp.id&&!s.isLabEmp;})).map(function(s){return{id:s.id,name:s.name,sub:s};});
  if(d.target==='branch'){
    var first=new Date(year,month,1),last=new Date(year,month+1,0);
    var brs=isQ?qualityBranches('branch_eval'):getBranchesForEmp(emp,first,last).filter(function(b){return !b.isLabBranch&&!b._historical;});
    return brs.map(function(b){return{id:b.branchId||b.name,name:b.name};});
  }
  return [{id:'',name:d.name}];
}
function evalCustomForm(emp,key,year,month){
  var d=formDef(key);if(!d)return{noData:true};
  var mk=year+'-'+String(month+1).padStart(2,'0'),per=Math.max(1,parseInt(d.perMonth)||1);
  var recs=(window._customEvals||[]).filter(function(e){return e.formId===key&&e.supervisorId===emp.id&&(e.date||'').indexOf(mk)===0;});
  var tg=_formTargets(emp,d,year,month);if(!tg.length)return{noData:true};
  var req=0,done=0,rows=[];
  tg.forEach(function(t){
    var n=recs.filter(function(e){return d.target==='employee'?e.subId===t.id:d.target==='branch'?e.branchId===t.id:true;}).length;
    req+=per;done+=Math.min(n,per);rows.push({id:t.id,name:t.name,done:Math.min(n,per),required:per});
  });
  return{done:done,required:req,pct:req?Math.min(100,Math.round(done/req*100)):0,rows:rows,noData:false};
}
function renderFormsPage(body){
  var emp=curUser,keys=customFormsFor(emp),n=new Date(),y=n.getFullYear(),m=n.getMonth();
  if(!keys.length){body.innerHTML='<div class="empty-st"><div class="fs-36">'+ic('edit',0,1)+'</div><div>لا توجد نماذج مطلوبة منك</div></div>';return;}
  var h='';
  keys.forEach(function(k){
    var d=formDef(k),ev=evalCustomForm(emp,k,y,m);
    h+='<div class="sechd">'+(d.icon||'📝')+' '+d.name+(ev.noData?'':' — '+ev.done+'/'+ev.required+' هذا الشهر')+'</div>';
    (ev.rows||[]).forEach(function(r){
      var t=_formTargets(emp,d,y,m).find(function(x){return x.id===r.id;})||{};
      var hc=t.sub?certDaysLeft(t.sub.healthCertExpiry):null;
      var ok=r.done>=r.required;
      h+='<div style="background:#fff;border-radius:11px;border:1.5px solid '+(ok?'#34C759':'#E5E5EA')+';padding:11px;margin-bottom:8px;display:flex;align-items:center;gap:10px;">'+
        '<div style="flex:1;font-size:13px;font-weight:700;'+(hc!==null&&hc<=30?'color:#B91C1C;':'')+'">'+r.name+'<div style="font-size:10px;font-weight:600;color:'+(ok?'#16A34A':'#8E8E93')+';">'+r.done+'/'+r.required+(ok?' ✓':'')+'</div></div>'+
        '<button data-key="'+k+'" data-tid="'+r.id+'" data-tname="'+r.name+'" onclick="openCustomForm(this)" class="p-7-13 bg-navy c-fff bd-none r-8 fs-12 fw-700 cur-pointer">تعبئة</button></div>';
    });
  });
  body.innerHTML=h;
}
function openCustomForm(el){
  var key=el.getAttribute('data-key'),d=formDef(key);if(!d)return;
  window._cfKey=key;window._cfTid=el.getAttribute('data-tid')||'';window._cfTname=el.getAttribute('data-tname')||'';
  var h='<div class="shtitle">'+(d.icon||'📝')+' '+d.name+'</div><div class="fs-11 c-text-3 ta-center mb-10">'+window._cfTname+' · '+bizDate()+'</div>';
  var i=0;
  formSections(key).forEach(function(s){
    h+='<div class="bg-surface r-10 p-10 mb-9">'+(s.sec?'<div class="fs-12 fw-700 c-brand mb-6">'+esc(s.sec)+'</div>':'');
    s.items.forEach(function(it){
      h+='<div class="p-6-0 bdb-1-solid-border"><div class="fs-12 mb-5">'+esc(it)+'</div><div class="d-flex gap-5">';
      var opts=d.scale==='yesno'?[[1,'✓ نعم','#16A34A'],[0,'✗ لا','#DC2626']]:[[5,'5','#16A34A'],[4,'4','#65A30D'],[3,'3','#D97706'],[2,'2','#F97316'],[1,'1','#DC2626']];
      opts.forEach(function(o){h+='<label style="flex:1;text-align:center;cursor:pointer;font-size:12px;font-weight:700;color:'+o[2]+';border:1.5px solid #E5E5EA;border-radius:7px;padding:5px 0;"><input type="radio" name="cf_'+i+'" value="'+o[0]+'" class="ml-3"/>'+o[1]+'</label>';});
      h+='</div></div>';i++;
    });
    h+='</div>';
  });
  h+='<label class="flbl">ملاحظات</label><textarea class="rsz-none h-55 finp" id="cf-notes" rows="2"></textarea>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveCustomForm()">حفظ</button></div>';
  showM(h);
}
async function saveCustomForm(){
  var key=window._cfKey,d=formDef(key);if(!d)return;
  var scores=[],i=0,missing=0,max=0,total=0;
  formSections(key).forEach(function(s){s.items.forEach(function(it){
    var c=document.querySelector('input[name=cf_'+i+']:checked');var v=c?parseInt(c.value):0;if(!c)missing++;
    scores.push({label:it,cat:s.sec,val:v});total+=v;max+=d.scale==='yesno'?1:5;i++;
  });});
  if(missing&&!confirm(missing+' بند لم يُقيَّم (يُحتسب 0). متابعة؟'))return;
  var data={formId:key,formName:d.name,supervisorId:curUser.id,supervisorName:curUser.name,date:bizDate(),savedAt:new Date().toISOString(),
    scores:scores,total:total,max:max,pct:max?Math.round(total/max*100):0,notes:(document.getElementById('cf-notes').value||'').trim()};
  if(d.target==='employee'){data.subId=window._cfTid;data.subName=window._cfTname;}
  if(d.target==='branch'){data.branchId=window._cfTid;data.branchName=window._cfTname;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var res=await fbAdd('customEvals',data);data.id=res&&res.name?res.name.split('/').pop():'';
  (window._customEvals=window._customEvals||[]).push(data);
  closeM();
  var body=document.getElementById('sup-mod-body');if(body)renderFormsPage(body);
  alert('✓ تم الحفظ: '+data.total+'/'+data.max+' ('+data.pct+'%)');
}

// ══════════ مدير الجودة ══════════
// الفروع التي يشرف عليها مدير الجودة (مفعّل لها + الصلاحية مفعّلة)
function qualityBranches(perm){
  return _allBranchEntries().filter(function(en){
    var o=emps.find(function(e){return e.id===en.owner;});
    return en.idx>=0&&o&&supType(o)!=='quality'&&qEnabled(en.b)&&!en.b.isLabBranch&&!_isOvCopy(en.b,o)&&branchPerm(en.b,'quality',perm||'branch_eval');
  }).map(function(en){return Object.assign({},en.b,{_primaryId:en.owner});});
}
// الموظفون الذين يقيّمهم: موظفو المشرفين الذين لديهم فرع واحد على الأقل مفعّل للجودة بصلاحية تقييم الموظفين
function qualitySubs(day){
  var sups={};qualityBranches('emp_eval').forEach(function(b){sups[b._primaryId]=1;});
  return (day?fxSubs(day):subs).filter(function(s){return !s.isLabEmp&&sups[s.supervisorId];});
}
function evalQualityEmp(emp,year,month){
  var mk=year+'-'+String(month+1).padStart(2,'0'),per=Math.max(1,parseInt(formDef('q_emp_eval').perMonth)||1);
  var first=fmtDate(new Date(year,month,1)),last=fmtDate(new Date(year,month+1,0));
  var req=0,done=0,rows=[];
  qualitySubs(last).forEach(function(s){
    var n=(window._empEvals||[]).filter(function(e){return e.subId===s.id&&e.evaluatorRole==='quality'&&e.supervisorId===emp.id&&(e.date||'').indexOf(mk)===0;}).length;
    var onLeave=leaveOverlapsRange(s,first,last);
    if(onLeave&&!n){rows.push({name:s.name,required:false,onLeave:true,done:0});return;}
    req+=per;done+=Math.min(n,per);rows.push({name:s.name,required:true,onLeave:onLeave,done:Math.min(n,per)});
  });
  if(!req)return{noData:true,rows:rows};
  return{done:done,required:req,pct:Math.min(100,Math.round(done/req*100)),rows:rows,noData:false};
}
function evalQualityBranch(emp,year,month){
  var mk=year+'-'+String(month+1).padStart(2,'0'),last=fmtDate(new Date(year,month+1,0)),per=Math.max(1,parseInt(formDef('q_branch_eval').perMonth)||1);
  var req=0,done=0,rows=[];
  qualityBranches('branch_eval').forEach(function(b){
    if(b.startDate&&b.startDate>last)return;
    var n=(window._branchEvals||[]).filter(function(e){return e.supervisorId===emp.id&&e.formType==='quality_branch'&&_evalMatchesBranch(e,Object.assign({},b,{_idx:-1}))&&(e.date||'').indexOf(mk)===0;}).length;
    req+=per;done+=Math.min(n,per);rows.push({name:b.name,done:Math.min(n,per),required:per});
  });
  if(!req)return{noData:true,rows:rows};
  return{done:done,required:req,pct:Math.min(100,Math.round(done/req*100)),rows:rows,noData:false};
}
function renderQEmpPage(body){
  var n=new Date(),ev=evalQualityEmp(curUser,n.getFullYear(),n.getMonth());
  var list=qualitySubs(),per=Math.max(1,parseInt(formDef('q_emp_eval').perMonth)||1),mk=bizDate().slice(0,7);
  var h='<div class="bg-brand-tint r-12 p-12 mb-12 fs-13 fw-700 c-brand">'+ic('search')+'تقييمات الجودة هذا الشهر: '+(ev.noData?0:ev.done)+'/'+(ev.noData?0:ev.required)+'</div>';
  if(!list.length)return body.innerHTML=h+'<div class="empty-st">لا يوجد موظفون — يلزم تفعيل مدير الجودة على الفروع من الإعدادات</div>';
  var bySup={};list.forEach(function(s){(bySup[s.supervisorId]=bySup[s.supervisorId]||[]).push(s);});
  Object.keys(bySup).forEach(function(sid){
    h+='<div class="sechd">موظفو '+_empName(sid)+'</div>';
    bySup[sid].forEach(function(s){
      var done=(window._empEvals||[]).filter(function(e){return e.subId===s.id&&e.evaluatorRole==='quality'&&e.supervisorId===curUser.id&&(e.date||'').indexOf(mk)===0;}).length;
      var onLeave=isOnLeave(s),hc=certDaysLeft(s.healthCertExpiry),warn=hc!==null&&hc<=30,ok=done>=per;
      h+='<div style="background:#fff;border-radius:11px;border:1.5px solid '+(ok?'#34C759':'#E5E5EA')+';padding:11px;margin-bottom:8px;display:flex;align-items:center;gap:10px;'+(onLeave?'opacity:.6;':'')+(subCertAlert(s)?RED_BOX:'')+'">'+
        '<div class="flex-1"><div style="font-size:13px;font-weight:700;'+(warn?'background:#FEE2E2;color:#B91C1C;border-radius:6px;padding:2px 7px;display:inline-block;':'')+'">'+s.name+(onLeave?' <span class="leavebadge">'+ic('leaves')+'إجازة</span>':'')+'</div>'+
        (warn?'<div class="fs-10 c-bad fw-600">'+ic('stethoscope')+(hc<0?'الشهادة الصحية منتهية':'الشهادة الصحية تنتهي خلال '+hc+' يوم')+'</div>':'')+
        '<div style="font-size:10px;color:'+(ok?'#16A34A':'#8E8E93')+';font-weight:600;">'+done+'/'+per+(ok?' ✓':'')+'</div></div>'+
        '<button onclick="openEvalForm(\''+s.id+'\')" class="p-7-13 bg-navy c-fff bd-none r-8 fs-12 fw-700 cur-pointer">تقييم</button></div>';
    });
  });
  body.innerHTML=h;
}
function renderQBranchPage(body){
  var n=new Date(),ev=evalQualityBranch(curUser,n.getFullYear(),n.getMonth()),mk=bizDate().slice(0,7);
  var per=Math.max(1,parseInt(formDef('q_branch_eval').perMonth)||1);
  var h='<div class="bg-brand-tint r-12 p-12 mb-12 fs-13 fw-700 c-brand">'+ic('search')+'تقييمات الفروع هذا الشهر: '+(ev.noData?0:ev.done)+'/'+(ev.noData?0:ev.required)+'</div>';
  var brs=qualityBranches('branch_eval');
  if(!brs.length)return body.innerHTML=h+'<div class="empty-st">لا توجد فروع — يلزم تفعيل مدير الجودة على الفروع من الإعدادات</div>';
  brs.forEach(function(b){
    var done=(window._branchEvals||[]).filter(function(e){return e.supervisorId===curUser.id&&e.formType==='quality_branch'&&_evalMatchesBranch(e,Object.assign({},b,{_idx:-1}))&&(e.date||'').indexOf(mk)===0;}).length;
    var ok=done>=per;
    h+='<div style="background:#fff;border-radius:11px;border:1.5px solid '+(ok?'#34C759':'#E5E5EA')+';padding:11px;margin-bottom:8px;display:flex;align-items:center;gap:10px;">'+
      '<div class="flex-1"><div class="fs-13 fw-700">'+ic('branch')+b.name+'</div><div class="fs-10 c-text-3">المشرف: '+_empName(b._primaryId)+' · <span style="color:'+(ok?'#16A34A':'#8E8E93')+';font-weight:600;">'+done+'/'+per+(ok?' ✓':'')+'</span></div></div>'+
      '<button data-bid="'+(b.branchId||'')+'" data-bname="'+b.name+'" onclick="openBranchEvalForm(-1,this.getAttribute(\'data-bid\'),this.getAttribute(\'data-bname\'))" class="p-7-13 bg-navy c-fff bd-none r-8 fs-12 fw-700 cur-pointer">تقييم</button></div>';
  });
  body.innerHTML=h;
}
function renderQualityHome(body,emp){
  var cards=[['q_emp','🔍','تقييم الموظفين'],['q_branch','🏪','تقييم الفروع'],['visits','🗺️','الزيارات الأسبوعية']];
  if(customFormsFor(emp).length)cards.push(['forms','📝','النماذج']);
  cards.push(['monthly_review','📊','التقييم الشهري'],['licenses','📋','تراخيص الفروع'],['requests','🛠️','الطلبات']);
  // الأقسام الإضافية التي تختارها له من نموذجه في الإعدادات
  if(emp.modSet)cards=cards.filter(function(c){var k={q_emp:'emp_rating',q_branch:'branch_rate',visits:'visits',monthly_review:'monthly_review'}[c[0]];return !k||(emp.modules||[]).indexOf(k)>=0;});
  cards=cards.filter(function(c){return !uxHidden(c[0]);}).map(function(c){return [c[0],c[1],uxName(c[0],c[2])];});
  var have={};cards.forEach(function(c){have[c[0]]=1;});
  MODS.forEach(function(m){if(!have[m.id]&&!uxHidden(m.id)&&m.id!=='calendar_edit'&&m.id!=='push_try'&&orgMods(emp).indexOf(m.id)!==-1)cards.push([m.id,m.i,m.n]);});
  var h='<div class="greet"><div class="gname">مرحباً، '+emp.name+'</div><div class="gsub">مدير الجودة · '+qualityBranches('branch_eval').length+' فرع · '+qualitySubs().length+' موظف</div></div><div class="mgrid">';
  h+=attMineCard()+pfCardHtml()+attTeamCard()+pcMineCard();
  cards.forEach(function(c){h+='<div class="mcard"'+(c[0]==='requests'||c[0]==='licenses'?' data-sec="'+c[0]+'"':'')+' onclick="supModById(\''+c[0]+'\')"><div class="mico">'+c[1]+'</div><div class="mname">'+esc(c[2])+'</div></div>';});
  body.innerHTML=h+'</div>';
  pfCardShow();attTeamCardShow();
}
var EXTRA_MOD_NAMES={q_emp:['تقييم الموظفين — الجودة','🔍'],q_branch:['تقييم الفروع — الجودة','🏪'],forms:['النماذج','📝'],visit_notes:['ملاحظات الزيارات','📝']};
// أقسام النقاط حسب نوع المشرف + النماذج المضافة
function pointSections(emp){
  var base=supType(emp)==='quality'?[
    {id:'visits',label:'الزيارات الأسبوعية',icon:'🗺️'},
    {id:'q_emp_eval',label:'تقييم الموظفين (جودة)',icon:'🔍'},
    {id:'q_branch_eval',label:'تقييم الفروع (جودة)',icon:'🏪'}
  ]:[
    {id:'visits',label:'الزيارات الأسبوعية',icon:'🗺️'},{id:'daily',label:'التقارير اليومية',icon:'📋'},
    {id:'branch_rate',label:'تقييمات الفروع/المعمل',icon:'🏪'},{id:'emp_rating',label:'تقييمات الموظفين',icon:'⭐'},
    {id:'warehouse',label:'تقرير المستودع',icon:'📦'},{id:'housing',label:'تقارير السكن',icon:'🏠'},
    {id:'tasks',label:'المهام (خصم)',icon:'✅'},{id:'whatsapp',label:'الواتساب (خصم)',icon:'💬'},{id:'issues',label:'مشاكل الموظفين (خصم)',icon:'⚠️'}
  ];
  customFormsFor(emp).forEach(function(k){var d=formDef(k);base.push({id:'form_'+k,label:d.name,icon:d.icon||'📝'});});
  return base;
}
function _extraSections(emp,year,month){
  var points=emp.points||{},out=[];
  function push(key,icon,label,r){
    var p=parseInt(points[key])||0;if(p<=0||!r||r.noData)return;
    out.push({icon:icon,label:label,pts:p,pct:r.pct,earned:Math.round(p*r.pct/100*10)/10,deduction:0,detail:r.done+'/'+r.required});
  }
  if(supType(emp)==='quality'){
    var qv=evalVisits(emp,year,month),qT=0,qD=0;qv.weeks.forEach(function(w){qT+=w.target;qD+=w.actual;});
    push('visits','🗺️','الزيارات الأسبوعية',qT?{pct:qv.avg,done:qD,required:qT,noData:false}:{noData:true});
    push('q_emp_eval','🔍','تقييم الموظفين (جودة)',evalQualityEmp(emp,year,month));
    push('q_branch_eval','🏪','تقييم الفروع (جودة)',evalQualityBranch(emp,year,month));
  }
  customFormsFor(emp).forEach(function(k){var d=formDef(k);push('form_'+k,d.icon||'📝',d.name,evalCustomForm(emp,k,year,month));});
  return out;
}
