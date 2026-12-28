// ══ موظفين القسم: مدير القسم يضيف ويسمّي ويحدد الصلاحيات ══
// داخل شاشة «بيانات الموظفين». المدير العام يضيف لأي قسم من نموذج الإعدادات نفسه (empForm)،
// ومدير القسم الإداري (deptHead) من النموذج المختصر هنا، والموظف الجديد ينضاف لقسمه ومديره المباشر هو.
// الحدود (نفسها في firestore.rules: tm*):
//   - لقسمه بس: اللي مديرهم المباشر هو أو «تلقائي» أو مشرف من قسمه (js/org.js). ما يعدّل نفسه ولا مدير قسم ثاني ولا اللي تحت المدير العام.
//   - يعطي من الأقسام اللي عنده هو بس، وأقسام TM_GM_ONLY يعطيها المدير العام بس.
//   - كلمة السر يكتبها المدير بنفسه (js/passcode.js)، وتطلع مرة وحدة بعد الحفظ.
var TM_GM_ONLY=['income','att_all','circulars','budget','purchasing_mgr','calendar_edit'];
var TM_URL='https://rshafmkt.github.io/rshaf-ops/';
var _tm={edit:null,msg:''};

function tmHead(){return curRole==='supervisor'&&!!curUser&&isAdminKind(curUser)&&curUser.deptHead===true;}
function tmMods(){var mine=(curUser&&curUser.modules)||[];return _utModsPick().filter(function(m){return mine.indexOf(m.id)!==-1&&TM_GM_ONLY.indexOf(m.id)===-1&&!acRo(m.id);});}
function tmCanEdit(e){
  if(!e||e.deleted)return false;
  if(curRole==='super')return true;
  return tmHead()&&orgUnder(e)&&isAdminKind(e)&&e.deptHead!==true&&e.opsMgr!==true&&(e.userType||'')===userTypeOf(curUser).id;
}
// كلمة السر تفتح كل أقسام صاحبها: ما يغيّرها مدير القسم لو عند الموظف أقسام مو عنده
function tmCanCode(e){var ok=tmMods().map(function(m){return m.id;});return (e.modules||[]).every(function(m){return ok.indexOf(m)!==-1;});}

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
    (e?(tmCanCode(e)?UI.row(UI.btn({label:'كلمة السر',icon:'lock',variant:'soft',small:true,onclick:"pcOpen('emp_"+e.id+"')"})):'<div class="ui-hint">كلمة السر يغيّرها المدير العام، لأن عنده أقسام مو عندك.</div>'):
      pcField('tm-pin',{label:'كلمة السر'})+'<div class="ui-hint">بعد «إضافة» تطلع لك رسالة جاهزة ترسلها له. أول ما يدخل يكمّل بياناته بنفسه.</div>')+
    '<div id="tm-err" class="fs-12 c-bad mt-8" role="alert"></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="tmSave()">'+(e?'حفظ':'إضافة')+'</button></div>');
}
function _tmErr(t){var b=document.getElementById('tm-err');if(b)b.textContent=t;var f=document.getElementById('fok');if(f)f.disabled=false;}

async function tmSave(){
  var e=_tm.edit,name=document.getElementById('tm-n').value.trim(),role=document.getElementById('tm-r').value.trim();
  if(!name)return _tmErr('اكتب الاسم');
  if(!role)return _tmErr('اكتب المسمى الوظيفي');
  var shown=tmMods().map(function(m){return m.id;});
  var mods=[].map.call(document.querySelectorAll('.tm-m:checked'),function(c){return c.value;})
    .concat(((e&&e.modules)||[]).filter(function(m){return shown.indexOf(m)===-1;}));
  var pc=e?null:pcRead('tm-pin');
  if(pc&&!pc.pin)return _tmErr('اكتب كلمة السر');
  if(pc&&pc.err)return _tmErr(pc.err);
  document.getElementById('fok').disabled=true;
  var now=new Date().toISOString(),id='',uid='';
  try{
    if(e){await fbUp('employees',e.id,{name:name,role:role,modules:mods,updatedAt:now,updatedBy:curUser.id});closeM();tmRefresh();return;}
    uid=await pcAccount(pc.pin);
    var r=await fbAdd('employees',{name:name,role:role,phone:'',modules:mods,points:{},pin:'',supType:'admin',userType:userTypeOf(curUser).id,
      deptHead:false,opsMgr:false,bonusSet:true,managerId:curUser.id,createdAt:now,createdBy:curUser.id});
    id=r.name.split('/').pop();
    window._pcWho=name;await pcLinkEmp({id:id,modules:mods},uid);
  }catch(err){
    if(id){closeM();alert('انضاف «'+name+'» بس كلمة السر ما اكتملت. اضغط «كلمة السر» تحت اسمه واكتبها.');tmRefresh();return;}
    return _tmErr(err&&err.pc?err.message:'ما انحفظ: '+(err&&err.message||''));
  }finally{window._pcWho='';}
  tmDone(name,pc.pin);tmRefresh();
}
// كلمة السر تطلع مرة وحدة، مع رسالة جاهزة لصاحبها. change: عنده حساب من قبل وتغيّرت
function tmDone(name,pin,change){
  _tm.msg='السلام عليكم '+name+' 👋\n'+(change?'كلمة سرك في نظام رشف تغيّرت:\n':'هذا حسابك في نظام رشف:\n')+TM_URL+'\nكلمة السر: '+pin+'\nخاصة فيك، لا تعطيها أحد.\n\n'+
    (change?'القديمة توقفت. ولو كنت تدخل ببصمة الجوال، ادخل بالجديدة مرة وفعّلها من جديد.':
      'افتح الرابط من جوالك وادخل بكلمة السر، ثم اضغط «أكمل بياناتك» وعبّها كاملة. تنحفظ مرة وحدة، فراجعها قبل الحفظ.\nوبعدها سجّل حضورك وانصرافك كل يوم من «حضوري».\nلا ترسل رقم هويتك في الواتساب.');
  showM('<div class="shtitle">'+(change?'تغيّرت كلمة سر ':'كلمة سر ')+esc(name)+'</div>'+
    '<div class="ff-monospace ls-3 fs-26 fw-800 ta-center dir-ltr mb-8">'+pin+'</div>'+
    UI.note('ما تطلع مرة ثانية. أرسلها لصاحبها في الخاص بس.','warn')+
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
