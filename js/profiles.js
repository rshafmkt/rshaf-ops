// ══ بيانات الموظف الشخصية ══
// empProfiles/{رقمه في الحضور} = {subId, name, vals:{رقم الحقل: القيمة}, at, reopen}
//   رقمه: subId لموظف الفرع، و emp_<رقم البطاقة> لحسابات الأقسام والمشرفين (نفس سجلات الحضور).
// يعبيها الموظف مرة وحدة قبل أول تسجيل حضور، وبعدها ما يعدّلها إلا لو المدير العام سمح (reopen).
// يقراها ثلاثة بس: صاحبها، ومديره المباشر، والمدير العام (firestore.rules). ما تدخل النسخة الاحتياطية ولا يقراها حساب الربط.
// الحقول نفسها من الإعدادات ← القوائم ← «بيانات الموظف الشخصية».
var PF={body:null,list:[],docs:{},q:''};
function _pfNum(v){return String(v||'').replace(/[٠-٩]/g,function(c){return '٠١٢٣٤٥٦٧٨٩'.indexOf(c);}).replace(/[۰-۹]/g,function(c){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c);});}
// ترجع نص الخطأ، أو فاضي لو القيمة سليمة
function pfCheck(f,v){
  var n=L(f.name,f.nameEn||f.name);
  if(!v)return f.req===false?'':L('حقل مطلوب: «'+n+'»','Fill in “'+n+'”');
  if(f.kind==='هوية أو جواز'&&!/^[A-Za-z0-9]{6,15}$/.test(v))return L('«'+n+'» أرقام أو حروف إنجليزية فقط، بدون مسافات','“'+n+'” must be letters and digits only');
  if(f.kind==='جوال'&&!/^\+?\d{8,15}$/.test(v))return L('«'+n+'» غير صحيح، مثال: 05xxxxxxxx أو +2010xxxxxxxx','“'+n+'” is not valid, e.g. 05xxxxxxxx or +2010xxxxxxxx');
  if(f.kind==='تاريخ'&&!/^\d{4}-\d{2}-\d{2}$/.test(v))return L('يجب اختيار «'+n+'»','Choose “'+n+'”');
  return '';
}

// ── الموظف: النموذج قبل أول تحضير ──
// يرجع true لو لازم يعبي الحين. لو القراءة فشلت ما نوقف الحضور.
async function pfNeeded(s){
  if(s._pfOk)return false;
  try{var d=await attDoc('empProfiles',s.subId);if(d&&d.vals&&d.reopen!==true){s._pfOk=true;return false;}s._pf=d;return true;}
  catch(e){return false;}
}
async function pfForm(body){
  await loadLists();
  var old=(curStaff._pf&&curStaff._pf.vals)||{};
  body.innerHTML='<div class="card"><b class="fs-16">'+L('بياناتك الشخصية','Your details')+'</b>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-12">'+L('التعبئة مرة واحدة فقط، ويجب مراجعتها قبل الحفظ. تظهر لمديرك المباشر والرئيس التنفيذي فقط.','You fill this in once, so check it before saving. Only your direct manager and the CEO can see it.')+'</div>'+
    listItems('profileFields').map(function(f){
      var t=f.kind==='تاريخ'?'type="date"':f.kind==='جوال'?'type="tel" maxlength="20" dir="ltr"':f.kind==='هوية أو جواز'?'type="text" maxlength="20" dir="ltr"':'type="text" maxlength="200"';
      return '<label class="flbl" for="pf-'+UI.attr(f.id)+'">'+esc(L(f.name,f.nameEn||f.name))+(f.req===false?' <span class="c-text-3">('+L('اختياري','optional')+')</span>':'')+'</label><input class="finp" id="pf-'+UI.attr(f.id)+'" '+t+' autocomplete="off" value="'+UI.attr(old[f.id]||'')+'"/>';
    }).join('')+'<div id="pf-err" class="fs-12 c-bad mb-8" role="alert"></div><button class="fok w-100p" id="pf-ok" onclick="pfSave()">'+L('حفظ ومتابعة','Save and continue')+'</button></div>';
}
async function pfSave(){
  var s=curStaff,vals={},err='',box=document.getElementById('pf-err'),btn=document.getElementById('pf-ok');
  listItems('profileFields').forEach(function(f){
    var i=document.getElementById('pf-'+f.id);if(!i)return;
    var v=i.value.trim();if(f.kind==='هوية أو جواز'||f.kind==='جوال')v=_pfNum(v).replace(/[\s-]/g,'');
    if(!err)err=pfCheck(f,v);
    if(v)vals[f.id]=v;
  });
  box.textContent=err;if(err)return;
  btn.disabled=true;
  try{await fbUp('empProfiles',s.subId,{subId:s.subId,name:s.name||'',vals:vals,at:attNowIso(),reopen:false});s._pfOk=true;if(s.only)pfMineDone();else attMeInit();}
  catch(e){
    btn.disabled=false;
    // عطل في الحفظ ما يمنع تسجيل الحضور
    if(s.only){box.textContent='لم تُحفظ البيانات. الرجاء المحاولة مرة أخرى.';return;}
    box.innerHTML=L('لم تُحفظ البيانات. الرجاء المحاولة مرة أخرى، أو ','Could not save. Try again, or ')+'<button type="button" class="bd-none c-brand fw-700 cur-pointer" style="background:none" onclick="curStaff._pfOk=true;attMeInit()">'+L('تسجيل الحضور، والتعبئة لاحقاً','check in now and fill it in later')+'</button>';
  }
}

// ── المدير: بيانات اللي تحته ──
// اللي تحته: مديرهم المباشر هو، أو موظفين فروعه، أو قسمه لو هو مدير القسم والمدير المباشر «تلقائي»
async function pfPeople(){
  if(curRole==='super'){
    var r=await Promise.all([fbGet('employees',{fresh:true}),fbGet('subEmployees',{fresh:true})]);
    var nm={};r[0].forEach(function(e){nm[e.id]=e.name;});
    return r[0].filter(function(e){return !e.deleted;}).map(function(e){return {id:'emp_'+e.id,name:e.name||'',emp:e,sub:e.role||userTypeName(e),by:nm[e.createdBy]||'',mgr:e.managerId==='admin'?'الرئيس التنفيذي':nm[e.managerId]||'تلقائي'};})
      .concat(r[1].filter(function(s){return !s.deleted;}).map(function(s){return {id:s.id,name:s.name||'',s:s,sub:s.role||'',mgr:nm[s.supervisorId]||''};}))
      .concat(Object.keys((_appCfg&&_appCfg.accountants)||{}).map(function(u){return {id:'acc_'+u,name:_appCfg.accountants[u]||'',sub:'محاسب',np:true,acc:true};}));
  }
  var me=curUser.id,out=[],add=function(e){if(e.id!==me&&!e.deleted&&!out.some(function(x){return x.id==='emp_'+e.id;}))out.push({id:'emp_'+e.id,name:e.name||'',emp:e,sub:e.role||''});};
  var q=await Promise.all([
    opsQuery('employees',[['managerId','EQUAL',me]]).catch(function(){return [];}),
    curUser.deptHead===true?opsQuery('employees',[['userType','EQUAL',curUser.userType||supType(curUser)]]).catch(function(){return [];}):[],
    isAdminKind(curUser)?[]:opsQuery('subEmployees',[['supervisorId','EQUAL',me]]).catch(function(){return [];})]);
  q[0].forEach(add);q[1].filter(function(e){return !e.managerId;}).forEach(add);
  // موظفين تحت مشرف من قسمي: أعدّل صلاحياتهم، وبياناتهم الشخصية عند مشرفهم المباشر والمدير العام بس
  if(tmHead())(await orgLoadTeam()).forEach(function(e){if(!out.some(function(x){return x.id==='emp_'+e.id;})){add(e);out[out.length-1].np=true;var m=orgCard(e.managerId);out[out.length-1].mgr=m?m.name:'';}});
  q[2].forEach(function(s){if(!s.deleted)out.push({id:s.id,name:s.name||'',s:s,sub:s.role||''});});
  return out;
}
// بطاقة القسم في رئيسية المدير: تطلع بس للي تحته أحد
function pfCardHtml(){return '<div class="mcard" id="pf-card" style="display:none" onclick="supModById(\'emp_data\')"><div class="mico">'+modIco('emp_data','🪪')+'</div><div class="mname">بيانات الموظفين</div></div>';}
async function pfCardShow(){
  if(curRole!=='supervisor'||!curUser)return;
  pfMineAlert();
  if(tmHead()){document.getElementById('pf-card').style.display='';return;}
  try{var l=await pfPeople(),c=document.getElementById('pf-card');if(c&&l.length)c.style.display='';}catch(e){}
}
async function pfInit(body){
  PF.body=body||document.getElementById('pf-body');PF.docs={};
  PF.body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    await loadLists();PF.list=await pfPeople();
    PF.list.sort(function(a,b){return a.name.localeCompare(b.name,'ar');});
    if(curRole==='super')(await fbGet('empProfiles',{fresh:true})).forEach(function(d){PF.docs[d.id]=d;});
    else await Promise.all(PF.list.filter(function(x){return !x.np;}).map(async function(x){var d=await attDoc('empProfiles',x.id);if(d)PF.docs[x.id]=d;}));
  }catch(e){PF.body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  pfRender();
}
function _pfDone(id){var d=PF.docs[id];return !!d&&!!d.vals&&d.reopen!==true;}
function pfRender(){
  if(PF.list.length<=5)PF.q='';
  var add=curRole==='super'||tmHead()?UI.btn({label:'إضافة موظف',icon:'plus',block:true,onclick:'tmAdd()'})+'<div class="mb-10"></div>':'';
  if(curRole==='super')add+=UI.btn({label:'رفع ملف الموظفين من Excel',icon:'upload',variant:'soft',block:true,onclick:'siOpen()'})+'<div class="mb-10"></div>'+UI.btn({label:'كلمات السر الأولى',icon:'lock',variant:'soft',block:true,onclick:'fpOpen()'})+'<div class="mb-10"></div>'+UI.btn({label:'نقل بيانات النظام السابق',icon:'upload',variant:'ghost',block:true,onclick:'pvOpen()'})+'<div class="mb-10"></div>';
  if(curRole!=='super'&&window.auCan&&auCan())add+=UI.btn({label:'سجل تعديلات القسم',icon:'clock',variant:'soft',small:true,onclick:"onSupModClick('audit','سجل التعديلات')"})+'<div class="mb-10"></div>';
  if(!PF.list.length&&curRole!=='super'){PF.body.innerHTML=add+UI.empty('user','لا يوجد موظفون تابعون لك');return;}
  var n=PF.list.filter(function(x){return _pfDone(x.id);}).length;
  PF.body.innerHTML=add+'<div class="fs-12 c-text-2 lh-1_7 mb-10">اكتملت بيانات '+n+' من '+PF.list.filter(function(x){return !x.np;}).length+'. يعبئها الموظف من «إكمال البيانات» عند أول دخول، أو عند أول تسجيل حضور.</div>'+
    (PF.list.length>5?'<input class="finp" type="search" aria-label="البحث بالاسم" placeholder="البحث بالاسم" value="'+UI.attr(PF.q)+'" oninput="PF.q=this.value;pfRows()"/>':'')+'<div class="pf-rows"></div>';
  pfRows();
}
function pfRows(){
  var box=PF.body.querySelector('.pf-rows'),q=PF.q.trim();if(!box)return;
  // المدير العام أول واحد في القائمة: يغيّر كلمة سره بنفسه
  var me=curRole==='super'?'<div class="mb-8 card"><div class="list-row"><div class="flex-1 minw-0"><b class="fs-14">الرئيس التنفيذي</b><div class="fs-12 c-text-2 mt-2">حسابك أنت</div></div></div>'+UI.row(_pfPin('me'))+'</div>':'';
  var L=PF.list.filter(function(x){return !q||(x.name+' '+x.sub).indexOf(q)!==-1;});
  if(q&&'الرئيس التنفيذي'.indexOf(q)===-1)me='';
  box.innerHTML=me+(L.length||me?'':UI.empty('user','لا توجد نتائج بهذا الاسم'))+L.map(function(x){
    var has=!!(PF.docs[x.id]&&PF.docs[x.id].vals),b=(x.emp?pcCanEmp(x.emp):x.s?pcCanSub(x.s):x.acc)?_pfPin(x.id):'';
    if(x.emp&&tmCanEdit(x.emp))b+=UI.btn({label:'تعديل',icon:'edit',variant:'ghost',small:true,onclick:'tmEdit(\''+x.emp.id+'\')'});
    return '<div class="mb-8 card"'+(has?' role="button" tabindex="0" style="cursor:pointer" data-id="'+UI.attr(x.id)+'" onclick="pfShow(this.getAttribute(\'data-id\'))"':'')+'><div class="list-row"><div class="flex-1 minw-0"><b class="fs-14">'+esc(x.name)+'</b><div class="fs-12 c-text-2 mt-2">'+esc([x.sub,x.mgr?'مديره: '+x.mgr:'',x.by?'أضافه: '+x.by:''].filter(Boolean).join(' · '))+'</div></div>'+
      (x.np?'':_pfDone(x.id)?UI.chip('مكتملة','ok'):has?UI.chip('بانتظار تعديله','warn'):UI.chip('لم يعبئها','neutral'))+'</div>'+(b?'<div onclick="event.stopPropagation()">'+UI.row(b)+'</div>':'')+'</div>';}).join('');
}
function _pfPin(id){return UI.btn({label:'كلمة السر',icon:'lock',variant:'soft',small:true,onclick:"pcOpen('"+id+"')"});}
function pfShow(id){
  var d=PF.docs[id],x=PF.list.find(function(p){return p.id===id;});if(!d||!d.vals||!x)return;
  var v=d.vals||{};
  showM('<div class="shtitle">'+esc(x.name)+'</div>'+listItemsFor('profileFields',function(f){return !!v[f.id];}).map(function(f){
    return '<div class="p-9-0 bdt-1-solid-border"><div class="fs-12 c-text-2">'+esc(f.name)+'</div><b class="fs-14" dir="auto">'+(v[f.id]?esc(v[f.id]):'غير متوفر')+'</b></div>';}).join('')+
    '<div class="fs-11 c-text-3 mt-8">تم الحفظ '+esc(String(d.at||'').slice(0,10))+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button>'+(curRole==='super'&&d.reopen!==true?'<button class="fok" id="fok" data-id="'+UI.attr(id)+'" onclick="pfReopen(this.getAttribute(\'data-id\'))">السماح بالتعديل</button>':'')+'</div>');
}
async function pfReopen(id){
  document.getElementById('fok').disabled=true;
  try{await fbUp('empProfiles',id,{reopen:true});PF.docs[id].reopen=true;closeM();pfRender();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}
