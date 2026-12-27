// ══ موظفين القسم: مدير القسم يضيف ويسمّي ويحدد الصلاحيات ══
// داخل شاشة «بيانات الموظفين». المدير العام يضيف لأي قسم من نموذج الإعدادات نفسه (empForm)،
// ومدير القسم الإداري (deptHead) من النموذج المختصر هنا، والموظف الجديد ينضاف لقسمه ومديره المباشر هو.
// الحدود (نفسها في firestore.rules: tm*):
//   - لقسمه بس، وللي مديرهم المباشر هو أو «تلقائي». ما يعدّل نفسه ولا مدير قسم ثاني ولا اللي تحت المدير العام.
//   - يعطي من الأقسام اللي عنده هو بس، وأقسام TM_GM_ONLY يعطيها المدير العام بس.
//   - رمز الدخول عشوائي دايماً، ويطلع مرة وحدة.
var TM_GM_ONLY=['income','att_all','circulars','budget','purchasing_mgr','calendar_edit'];
var TM_URL='https://rshafmkt.github.io/rshaf-ops/';
var _tm={edit:null,msg:''};

function tmHead(){return curRole==='supervisor'&&!!curUser&&isAdminKind(curUser)&&curUser.deptHead===true;}
function tmMods(){var mine=(curUser&&curUser.modules)||[];return _utModsPick().filter(function(m){return mine.indexOf(m.id)!==-1&&TM_GM_ONLY.indexOf(m.id)===-1;});}
function tmCanEdit(e){
  if(!e||e.deleted)return false;
  if(curRole==='super')return true;
  return tmHead()&&e.id!==curUser.id&&isAdminKind(e)&&e.deptHead!==true&&e.opsMgr!==true&&(e.userType||'')===userTypeOf(curUser).id&&(!e.managerId||e.managerId===curUser.id);
}
// رمز الدخول يفتح كل أقسام صاحبه: ما يغيّره مدير القسم لو عند الموظف أقسام مو عنده
function tmCanCode(e){var ok=tmMods().map(function(m){return m.id;});return (e.modules||[]).every(function(m){return ok.indexOf(m)!==-1;});}
function tmPin(){var b=new Uint8Array(40),s='';while(s.length<10){crypto.getRandomValues(b);for(var i=0;i<b.length&&s.length<10;i++)if(b[i]<250)s+=b[i]%10;}return s;}

// المسمى: كتابة حرة مع اقتراحات من «المسميات الوظيفية»
function tmTitleField(id,cur){
  return '<input class="finp" id="'+id+'" list="'+id+'-l" maxlength="60" value="'+UI.attr(cur||'')+'" placeholder="اكتب المسمى أو اختر من القائمة" autocomplete="off"/><datalist id="'+id+'-l">'+
    listItems('jobTitles').map(function(x){return '<option value="'+UI.attr(x.name)+'"></option>';}).join('')+'</datalist>';
}

function tmAdd(){if(curRole==='super')return openAddEmp();if(tmHead())tmForm(null);}
function tmEdit(id){
  if(curRole==='super'){curEmp=id;return openEditEmp();}
  var x=PF.list.find(function(p){return p.id==='emp_'+id;});if(x&&tmCanEdit(x.emp))tmForm(x.emp);
}
function tmForm(e){
  _tm.edit=e;var have=(e&&e.modules)||[],can=tmMods(),canIds=can.map(function(m){return m.id;});
  var locked=_utModsPick().filter(function(m){return have.indexOf(m.id)!==-1&&canIds.indexOf(m.id)===-1;});
  showM('<div class="shtitle">'+(e?'تعديل '+esc(e.name):'إضافة موظف — '+esc(userTypeName(curUser)))+'</div>'+
    '<label class="flbl" for="tm-n">الاسم</label><input class="finp" id="tm-n" maxlength="80" value="'+UI.attr(e?e.name:'')+'" autocomplete="off"/>'+
    '<label class="flbl" for="tm-r">المسمى الوظيفي</label>'+tmTitleField('tm-r',e?e.role:'')+
    '<div class="flbl">الصلاحيات</div>'+
    (can.length?'<div class="ut-mods mb-11">'+can.map(function(m){return '<label class="ut-m"><input type="checkbox" class="tm-m" value="'+m.id+'"'+(have.indexOf(m.id)!==-1?' checked':'')+'/> '+esc(m.n)+'</label>';}).join('')+'</div>':'')+
    '<div class="ui-hint mb-11">'+(can.length?'تعطيه من الأقسام اللي عندك بس. ':'ما عندك أقسام تعطيها. ')+'الطلبات والتقويم تطلع للكل. غير كذا من المدير العام.'+
      (locked.length?' وعنده من المدير العام: '+esc(locked.map(function(m){return m.n;}).join('، '))+'.':'')+'</div>'+
    (e?(tmCanCode(e)?UI.row(UI.btn({label:e.authUid?'رمز دخول جديد':'توليد رمز دخول',icon:'lock',variant:'soft',small:true,onclick:'tmNewCode()'})+
        (e.authUid?UI.btn({label:'إيقاف الدخول',variant:'danger-soft',small:true,onclick:'tmStop()'}):'')):'<div class="ui-hint">رمز الدخول يغيّره المدير العام، لأن عنده أقسام مو عندك.</div>'):
      '<div class="ui-hint">بعد «إضافة» يطلع لك رمز دخوله مع رسالة جاهزة. أول ما يدخل يكمّل بياناته بنفسه.</div>')+
    '<div id="tm-err" class="fs-12 c-bad mt-8" role="alert"></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="tmSave()">'+(e?'حفظ':'إضافة')+'</button></div>');
}
function _tmErr(t){var b=document.getElementById('tm-err');if(b)b.textContent=t;var f=document.getElementById('fok');if(f)f.disabled=false;}

// حساب دخول جديد برمز عشوائي. لو الرمز مستخدم (نادر) يجرّب غيره.
async function _tmAccount(){
  for(var i=0;;i++){
    var pin=tmPin();
    try{var j=await _idt('accounts:signUp',{email:await pinEmail(pin),password:_pinPw(pin),returnSecureToken:true});return {pin:pin,uid:j.localId};}
    catch(e){if(!/EMAIL_EXISTS/.test(e.code)||i>=3)throw e;}
  }
}
// يربط الحساب بالبطاقة، ويوقف الرمز القديم
async function _tmLink(empId,uid,old){
  await fbUp('roles',uid,{role:'supervisor',empId:empId,inc:''});
  await fbUp('employees',empId,{authUid:uid});
  if(old&&old!==uid)await fbDel('roles',old);
}
async function tmSave(){
  var e=_tm.edit,name=document.getElementById('tm-n').value.trim(),role=document.getElementById('tm-r').value.trim();
  if(!name)return _tmErr('اكتب الاسم');
  if(!role)return _tmErr('اكتب المسمى الوظيفي');
  var shown=tmMods().map(function(m){return m.id;});
  var mods=[].map.call(document.querySelectorAll('.tm-m:checked'),function(c){return c.value;})
    .concat(((e&&e.modules)||[]).filter(function(m){return shown.indexOf(m)===-1;}));
  document.getElementById('fok').disabled=true;
  var now=new Date().toISOString(),id='',acc=null;
  try{
    if(e){await fbUp('employees',e.id,{name:name,role:role,modules:mods,updatedAt:now,updatedBy:curUser.id});closeM();tmRefresh();return;}
    acc=await _tmAccount();
    var r=await fbAdd('employees',{name:name,role:role,phone:'',modules:mods,points:{},pin:'',supType:'admin',userType:userTypeOf(curUser).id,
      deptHead:false,opsMgr:false,bonusSet:true,managerId:curUser.id,createdAt:now,createdBy:curUser.id});
    id=r.name.split('/').pop();
    await _tmLink(id,acc.uid,'');
  }catch(err){
    if(id){closeM();alert('انضاف «'+name+'» بس رمز الدخول ما اكتمل. افتح «تعديل» جنب اسمه وولّد رمز جديد.');tmRefresh();return;}
    return _tmErr('ما انحفظ: '+(err&&err.message||''));
  }
  tmDone(name,acc.pin);tmRefresh();
}
async function tmNewCode(){
  var e=_tm.edit;if(!e||!tmCanCode(e))return;
  if(e.authUid&&!confirm('رمز جديد لـ'+e.name+'؟ الرمز القديم يتوقف.'))return;
  try{var a=await _tmAccount();await _tmLink(e.id,a.uid,e.authUid||'');tmDone(e.name,a.pin);tmRefresh();}
  catch(err){_tmErr('ما تغيّر الرمز: '+(err&&err.message||''));}
}
async function tmStop(){
  var e=_tm.edit;if(!e||!e.authUid||!confirm('إيقاف دخول '+e.name+'؟ تقدر ترجّعه برمز جديد.'))return;
  try{await fbDel('roles',e.authUid);await fbUp('employees',e.id,{authUid:''});closeM();tmRefresh();}
  catch(err){_tmErr('ما توقف: '+(err&&err.message||''));}
}
// الرمز يطلع مرة وحدة، مع رسالة جاهزة لصاحبه
function tmDone(name,pin){
  _tm.msg='السلام عليكم '+name+' 👋\nهذا حسابك في نظام رشف:\n'+TM_URL+'\nرمز دخولك: '+pin+'\nالرمز خاص فيك، لا تعطيه أحد.\n\nافتح الرابط من جوالك وادخل بالرمز، ثم اضغط «أكمل بياناتك» وعبّها كاملة. تنحفظ مرة وحدة، فراجعها قبل الحفظ.\nوبعدها سجّل حضورك وانصرافك كل يوم من «حضوري».\nلا ترسل رقم هويتك في الواتساب.';
  showM('<div class="shtitle">رمز دخول '+esc(name)+'</div>'+
    '<div class="ff-monospace ls-3 fs-26 fw-800 ta-center dir-ltr mb-8">'+pin+'</div>'+
    UI.note('الرمز ما يطلع مرة ثانية. أرسله لصاحبه في الخاص بس.','warn')+
    '<div class="card fs-13 lh-1_7 mt-8" style="white-space:pre-wrap">'+esc(_tm.msg)+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="_tm.msg=\'\';closeM()">تم</button><button class="fok" id="tm-cp" onclick="tmCopy()">نسخ الرسالة</button></div>');
}
async function tmCopy(){
  var b=document.getElementById('tm-cp');
  try{await navigator.clipboard.writeText(_tm.msg);b.textContent='انتسخت';}catch(e){b.textContent='انسخها من فوق';}
}
function tmRefresh(){
  if(curRole!=='super')opsQuery('employees',[['userType','EQUAL',userTypeOf(curUser).id]]).then(function(l){if(l.length)emps=l;}).catch(function(){});
  if(PF.body&&document.body.contains(PF.body))pfInit(PF.body);
}

// ── صاحب الحساب: «أكمل بياناتك» في رئيسيته لين يعبيها، بدون ما ينتظر تفعيل الحضور ──
function _pfMe(){return {subId:'emp_'+curUser.id,name:curUser.name||'',only:true};}
async function pfMineAlert(){
  var host=document.getElementById('sup-body'),old=document.getElementById('pf-mine');
  if(curRole!=='supervisor'||!curUser||!host){if(old)old.remove();return;}
  var who=curUser.id,need=await pfNeeded(_pfMe());
  old=document.getElementById('pf-mine');if(old)old.remove();
  if(!need||!curUser||curUser.id!==who)return;
  var el=document.createElement('div');el.id='pf-mine';el.className='cal-alert';el.setAttribute('role','button');el.tabIndex=0;el.onclick=pfMineOpen;
  el.innerHTML='<b>'+(window.rsIcon?rsIcon('emp_data',18):'')+'أكمل بياناتك</b><div>الاسم والجنسية والهوية والإقامة والجوال، مرة وحدة بس.</div>';
  host.parentNode.insertBefore(el,host);
}
async function pfMineOpen(){
  curStaff=_pfMe();go('pg-att-me');
  document.getElementById('att-me-title').textContent=curStaff.name;
  document.getElementById('att-me-back').style.display='';
  var body=document.getElementById('att-me-body');body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  if(await pfNeeded(curStaff))await pfForm(body);else pfMineDone();
}
function pfMineDone(){closeMyAtt();pfMineAlert();}
