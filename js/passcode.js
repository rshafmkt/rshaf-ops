// ══ كلمة السر: يكتبها المدير بنفسه ══
// مكان واحد لكل كلمة سر تنكتب أو تتغيّر: «بيانات الموظفين»، نموذج المستخدم، ضبط الحضور، شفتات الفروع، والمحاسب.
// مين يغيّر لمين (نفسها في firestore.rules):
//   المدير العام: له هو ولأي أحد. مدير القسم: للي تحته في قسمه بس. المشرف: لموظفين فرعه المباشرين.
//   ما أحد غير المدير العام يغيّر للمدير العام أو لمدير قسم ثاني أو للشفتات.
//   كل موظف أو مدير قسم أو محاسب: له هو بس، بعد ما يكتب الحالية (PC_SELF). حسابات الشفتات مشتركة، فما تغيّرها.
// التغيير = حساب دخول جديد وحذف صلاحية القديم، فالقديمة ودخول البصمة يتوقفون على كل الأجهزة.
// كلمة السر ما تنحفظ ولا تنكتب في السجل. السجل يكتب مين غيّر لمين ومتى بس (js/audit.js).

var PC_LEN=10,PC_NO='هذا الرقم غير مقبول. المطلوب رقم آخر.';
// يغيّرها صاحبها بنفسه: شغّالة من نسخة 79، وقواعدها pcSwap (firestore.rules) منشورة 28 ديسمبر 2026
var PC_SELF=window.RS_PC_SELF!==false;
function pcMine(){return PC_SELF&&((curRole==='supervisor'&&!!curUser)||(curRole==='staff'&&!!curStaff)||curRole==='accountant');}
function pcMineCard(){return pcMine()?'<div class="mcard" onclick="pcOpen(\'self\')"><div class="mico">'+(window.rsIcon?rsIcon('lock',24):'🔒')+'</div><div class="mname">تغيير كلمة السر</div></div>':'';}
function pcMineBtn(){return pcMine()?'<div class="mt-10">'+UI.btn({label:L('تغيير كلمة السر','Change passcode'),icon:'lock',variant:'ghost',block:true,onclick:"pcOpen('self')"})+'</div>':'';}
function pcNum(v){return String(v||'').replace(/[٠-٩]/g,function(c){return '٠١٢٣٤٥٦٧٨٩'.indexOf(c);}).replace(/[۰-۹]/g,function(c){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c);}).replace(/[\s-]/g,'');}
// يرجّع سبب الرفض، أو '' لو تنفع. phones: أرقام جوال صاحبها
function pcCheck(pin,phones){
  if(!/^\d*$/.test(pin))return 'أرقام فقط';
  if(pin.length!==PC_LEN)return 'المطلوب 10 أرقام';
  var i,p,run=1,dir=0,uniq={};
  for(i=0;i<10;i++){
    uniq[pin[i]]=1;if(!i)continue;
    var d=(+pin[i]-+pin[i-1]+10)%10;d=d===1?1:d===9?-1:0;run=d?(d===dir?run+1:2):1;dir=d;
    if(run>=5)return 'أرقام متسلسلة (مثل 12345). المطلوب رقم آخر.';
  }
  if(Object.keys(uniq).length<4)return 'أرقام مكررة. المطلوب رقم آخر.';
  for(p=2;p<=5;p++){for(i=p;i<10&&pin[i]===pin[i-p];i++);if(i===10)return 'أرقام مكررة. المطلوب رقم آخر.';}
  if(/^05/.test(pin))return 'لا يُقبل رقم الجوال.';
  if((phones||[]).some(function(x){x=pcNum(x).replace(/\D/g,'');return x.length>=8&&(x.indexOf(pin)>=0||pin.indexOf(x.slice(-8))>=0);}))return 'لا يُقبل رقم الجوال.';
  return '';
}
// اقتراح: عشوائي، ويمر من نفس الفحص
function tmPin(){
  for(;;){
    var b=new Uint8Array(40),s='';
    while(s.length<10){crypto.getRandomValues(b);for(var i=0;i<b.length&&s.length<10;i++)if(b[i]<250)s+=b[i]%10;}
    if(!pcCheck(s)&&!/^[12]/.test(s))return s; // 1 و2: شكل الكلمة المؤقتة (pcTmpOk)
  }
}
// حساب دخول جديد للكلمة. الكلمة اللي لها حساب من قبل ما تنفع، بدون ما نقول لمين.
// _pcNew: لو انقطع الحفظ بعد إنشاء الحساب، نفس الكلمة تنفع في المحاولة الثانية
var _pcNew={};
// firstUid في البطاقة: سطر «من أُعطي كلمة ومتى». الإلزام بالتغيير من roles.own (js/firstpass.js)، وتغيير صاحبها يكتبه (_pcSwap)
function pcTmpOk(pin){return /^[12]\d{9}$/.test(pin);}
async function _pcMark(col,id,uid){
  try{await fbUp(col,id,{firstUid:uid});}catch(e){if(e&&e.status===403)throw _pcE(PC_NO);throw e;}
}
async function pcAccount(pin){
  var email=await pinEmail(pin);
  if(_pcNew[email])return _pcNew[email];
  try{var j=await _idt('accounts:signUp',{email:email,password:_pinPw(pin),returnSecureToken:true});_pcNew[email]=j.localId;return j.localId;}
  catch(e){if(!/EMAIL_EXISTS/.test(e.code||''))throw e;throw _pcE(PC_NO);}
}
function _pcE(m){var e=new Error(m);e.pc=true;return e;}
function pcUsed(uid){Object.keys(_pcNew).forEach(function(k){if(_pcNew[k]===uid)delete _pcNew[k];});}

// ── خانة الكتابة: تستخدمها كل النماذج ──
function PC_TIP(){return L('10 أرقام، غير رقم الجوال','10 digits, not a phone number');}
function pcField(id,o){
  o=o||{};
  return '<label class="flbl" for="'+id+'">'+(o.label||'كلمة السر الجديدة')+'</label>'+
    '<input class="fs-18 fw-700 ta-center dir-ltr finp" id="'+id+'" type="text" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="'+(o.ph||L('10 أرقام','Type 10 digits'))+'" oninput="pcHint(\''+id+'\')" data-ph="'+UI.attr((o.phones||[]).filter(Boolean).join(','))+'"/>'+
    '<div class="d-flex ai-center jc-space-between gap-8 mb-11"><span class="fs-12 c-text-2" id="'+id+'-h" role="status">'+PC_TIP()+'</span>'+
    '<button type="button" class="bd-none c-brand fs-12 fw-700 cur-pointer" style="background:none;padding:8px 2px;white-space:nowrap" onclick="pcSuggest(\''+id+'\')">'+L('اقتراح رقم','Suggest')+'</button></div>';
}
function _pcPh(id){var i=document.getElementById(id);return (i&&i.getAttribute('data-ph')||'').split(',').filter(Boolean);}
function pcHint(id){
  var i=document.getElementById(id),h=document.getElementById(id+'-h');if(!i||!h)return;
  var v=pcNum(i.value);if(v!==i.value)i.value=v;
  var part=/^\d+$/.test(v)&&v.length<PC_LEN,e=v&&!part?pcCheck(v,_pcPh(id)):'';
  h.className='fs-12 '+(!v||part?'c-text-2':e?'c-bad':'c-ok');
  h.textContent=!v?PC_TIP():part?v.length+L(' من 10',' of 10'):e||L('✓ مقبولة','✓ Good');
}
function pcSuggest(id){var i=document.getElementById(id);if(i){i.value=tmPin();pcHint(id);}}
// {pin, err}: الخانة الفاضية pin='' بدون خطأ
function pcRead(id){var i=document.getElementById(id),v=i?pcNum(i.value):'';return {pin:v,err:v?pcCheck(v,_pcPh(id)):''};}

// ── مين يقدر يغيّر لمين ──
function pcCanEmp(e){return !!e&&!e.deleted&&(curRole==='super'||(tmHead()&&tmCanEdit(e)&&tmCanCode(e)));}
function pcCanSub(s){return !!s&&!s.deleted&&(curRole==='super'||(curRole==='supervisor'&&!!curUser&&s.supervisorId===curUser.id));}

// ── النافذة ──
var _pc=null;
// id: 'me' المدير العام نفسه، 'emp_<رقم>' حساب قسم أو مشرف، 'acc_<حساب>' محاسب، وغيرها موظف فرع
function pcOpen(id){
  var t={id:id},x=(PF.list||[]).find(function(p){return p.id===id;});
  if(id==='me'){if(curRole!=='super')return;t.k='me';t.name='الرئيس التنفيذي';t.on=true;t.phones=[];}
  else if(id==='self'){if(!pcMine())return;t.k='self';t.name=L('كلمة السر','Passcode');t.on=true;t.phones=[(curUser||{}).phone,(curStaff||{}).phone];}
  else if(id.indexOf('emp_')===0){t.k='emp';t.o=(x&&x.emp)||orgCard(id.slice(4));if(!pcCanEmp(t.o))return;t.name=t.o.name;t.on=!!t.o.authUid;t.phones=[t.o.phone];}
  else if(id.indexOf('acc_')===0){if(curRole!=='super')return;t.k='acc';t.uid=id.slice(4);t.name=((_appCfg&&_appCfg.accountants)||{})[t.uid];if(!t.name)return;t.on=true;t.phones=[];}
  else{
    t.k='sub';t.o=(x&&x.s)||(subs||[]).find(function(s){return s.id===id;});if(!pcCanSub(t.o))return;
    t.name=t.o.name;t.on=!!(t.o.att&&t.o.att.uid);t.phones=[t.o.phone];
    if(!t.on&&!(t.o.att&&t.o.att.enabled)){alert('تفعيل حضور '+t.name+' أولاً، من «الحضور والإجازات» ثم «ضبط»، وتُكتب كلمة السر من المكان نفسه.');return;}
  }
  var d=(PF.docs||{})[id];if(d&&d.vals)t.phones=t.phones.concat(Object.keys(d.vals).filter(function(k){return k!==siIqField();}).map(function(k){return String(d.vals[k]);}).filter(function(v){return /^\+?\d{8,15}$/.test(v);}));
  _pc=t;
  var own=t.k==='me'||t.k==='self';
  showM('<div class="shtitle">'+(t.k==='self'?L('تغيير كلمة السر','Change passcode'):'كلمة سر '+esc(t.name))+'</div>'+
    (own?'<label class="flbl" for="pc-cur">'+L('كلمة السر الحالية','Current passcode')+'</label><input class="fs-18 fw-700 ta-center dir-ltr finp" id="pc-cur" type="password" inputmode="numeric" maxlength="14" autocomplete="off"/>':
      '<div class="fs-13 c-text-2 mb-11">'+(t.on?'الدخول مفعّل. تحل الكلمة الجديدة محل القديمة.':'لا توجد كلمة سر. يجب إدخال كلمة جديدة.')+'</div>')+
    pcField('pc-new',{phones:t.phones,label:own?L('كلمة السر الجديدة','New passcode'):''})+
    (own||t.k==='acc'?'':'<div class="ui-hint mb-11">كلمة مؤقتة: يطلب النظام من صاحبها تغييرها عند أول دخول.</div>')+
    UI.note(own?L('تتوقف الكلمة القديمة على كل الأجهزة، ويتوقف الدخول بالبصمة حتى إعادة تفعيله.','The old one stops on every device. Phone sign-in turns off until you turn it on again.'):t.on?'تتوقف الكلمة القديمة فوراً، ويجب إعادة تفعيل الدخول بالبصمة.':'تُسلّم لصاحبها على الخاص فقط.','neutral','lock')+
    '<div id="pc-err" class="fs-13 c-bad mt-8" role="alert"></div>'+
    (t.on&&t.k==='emp'?'<div class="mt-8">'+UI.btn({label:'إيقاف الدخول',variant:'danger-soft',small:true,onclick:'pcStop()'})+'</div>':'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">'+L('إلغاء','Cancel')+'</button><button class="fok" id="fok" onclick="pcSave()">'+L('حفظ','Save')+'</button></div>');
}
function _pcErr(t){var b=document.getElementById('pc-err');if(b)b.textContent=t;var f=document.getElementById('fok');if(f)f.disabled=false;}
async function pcSave(){
  var t=_pc,own=t.k==='me'||t.k==='self',r=pcRead('pc-new'),cur=own?pcNum(document.getElementById('pc-cur').value):'';
  if(own&&!cur)return _pcErr(L('كلمة السر الحالية مطلوبة','Type your current passcode'));
  if(!r.pin)return _pcErr(L('كلمة السر الجديدة مطلوبة','Type the new passcode'));
  if(r.err)return _pcErr(r.err);
  if(own&&cur===r.pin)return _pcErr(L('الكلمة الجديدة مطابقة للحالية','The new one is the same as the current one'));
  _pcErr('');document.getElementById('fok').disabled=true;
  window._pcWho=t.name;
  try{
    if(own){
      await (t.k==='me'?_pcSelf:_pcSwap)(cur,r.pin);
      showM('<div class="shtitle">'+L('تغيّرت كلمة السر','Passcode changed')+'</div>'+UI.note(L('توقفت الكلمة القديمة على كل الأجهزة. الدخول القادم بالكلمة الجديدة.','The old one no longer works. Use the new one next time.'),'ok','check')+'<div class="fbrow"><button class="fok" onclick="closeM()">'+L('تم','Done')+'</button></div>');
      return;
    }
    var uid=await pcAccount(r.pin);
    if(t.k==='emp')await pcLinkEmp(t.o,uid);else if(t.k==='acc')await pcLinkAcc(t.uid,t.name,uid);else await pcLinkSub(t.o,uid);
    tmDone(t.name,r.pin,t.on);tmRefresh();if(t.k==='acc'&&window.incLoadAccs)incLoadAccs();
  }catch(e){_pcErr(e&&e.pc?e.message:L('لم تتغيّر: ','Not changed: ')+(e&&e.message||''));}
  finally{window._pcWho='';}
}
// يوقف القديمة. لو ما توقفت لازم يعرف، لأنها تفتح لسه
async function pcKill(ids){
  for(var i=0;i<ids.length;i++)for(var n=0;;n++){
    try{await fbDel('roles',ids[i]);break;}
    catch(e){if(n<2)continue;throw _pcE('تم تفعيل الكلمة الجديدة، ولم تتوقف القديمة. يجب الحفظ مرة أخرى بكلمة مختلفة.');}
  }
}
// كل حسابات الدخول لهذا الشخص غير الجديد. المدير العام بس يقرا الصلاحيات، وغيره يوقف اللي في البطاقة
async function _pcOld(role,field,val,old,keep){
  var L=old?[old]:[];
  if(curRole==='super')(await opsQuery('roles',[[field,'EQUAL',val]])).forEach(function(r){if(r.role===role&&L.indexOf(r.id)<0)L.push(r.id);});
  return L.filter(function(x){return x!==keep;});
}
// الحساب الحالي من الخادم، لأن القائمة المفتوحة ممكن تكون أقدم من تغيير سواه مدير ثاني
async function _pcNow(col,o,get,def){try{var d=await attDoc(col,o.id);if(d)return get(d)||'';}catch(e){}return def||'';}
function _pcSet(list,o,k,v){o[k]=v;(list||[]).forEach(function(x){if(x.id===o.id)x[k]=v;});}
async function pcLinkEmp(e,uid,mods){
  var old=await _pcNow('employees',e,function(d){return d.authUid;},e.authUid);
  await _pcMark('employees',e.id,uid);
  await fbUp('roles',uid,{role:'supervisor',empId:e.id,inc:(mods||e.modules||[]).indexOf('income')!==-1?'yes':''});
  await fbUp('employees',e.id,{authUid:uid});_pcSet(emps,e,'authUid',uid);pcUsed(uid);
  await pcKill(await _pcOld('supervisor','empId',e.id,old,uid));
}
async function pcLinkSub(s,uid){
  var a=Object.assign({},s.att||{}),old=await _pcNow('subEmployees',s,function(d){return d.att&&d.att.uid;},a.uid);
  await _pcMark('subEmployees',s.id,uid);
  await fbUp('roles',uid,{role:'staff',subId:s.id,name:s.name||'',supervisorId:s.supervisorId||'',branchId:a.branchId||'',branchName:a.branchName||'',start:a.start||'',end:a.end||''});
  a.uid=uid;await fbUp('subEmployees',s.id,{att:a});_pcSet(subs,s,'att',a);pcUsed(uid);
  await pcKill(await _pcOld('staff','subId',s.id,old,uid));
  if(old&&old!==uid)try{await fbDel('attDevices',old);}catch(e){} // الجوال يرتبط من جديد أول حضور
}
async function pcLinkAcc(old,name,uid){
  await fbUp('roles',uid,{role:'accountant',name:name});
  var a=Object.assign({},(_appCfg&&_appCfg.accountants)||{});delete a[old];a[uid]=name;
  await fbUp('appConfig','main',{accountants:a});_appCfg.accountants=a;pcUsed(uid);
  if(old)await pcKill([old]);
}
// يثبت إن اللي يكتب هو صاحب الحساب: الكلمة الحالية لازم تفتح نفس الحساب المفتوح
async function _pcProve(cur){
  var j,no=L('كلمة السر الحالية غير صحيحة','The current passcode is wrong');
  try{j=await _idt('accounts:signInWithPassword',{email:await pinEmail(cur),password:_pinPw(cur),returnSecureToken:true});}
  catch(e){if(_isBadLogin(e))throw _pcE(no);throw e;}
  if(j.localId!==_auth.uid)throw _pcE(no);
  return j;
}
// المدير العام لنفسه: يثبت الحالية أول، وبعدها ينقل الجلسة للجديدة ويوقف القديمة
async function _pcSelf(cur,pin){
  var old=_auth.uid;await _pcProve(cur);
  var uid=await pcAccount(pin);
  await fbUp('roles',uid,{role:'super'});
  await authSignIn(pin);pcUsed(uid);
  await pcKill([old]);
  if(window.blGet&&blGet())blClear();
}
// الموظف ومدير القسم والمحاسب لأنفسهم: كل شي في عملية وحدة، يا تتم كلها أو ما يتغيّر شي (نفسها pcSwap في firestore.rules):
// صلاحية الحساب الجديد = صلاحيته الحالية حرف بحرف، والقديمة تنحذف، وربط جواله ينتقل زي ما هو، وينكتب في السجل بدون الرقم.
async function _pcSwap(cur,pin){
  var old=_auth.uid,j=await _pcProve(cur),uid=await pcAccount(pin);
  _setTok(j.idToken,j.refreshToken,j.expiresIn,j.localId); // القواعد تطلب دخول من أقل من 5 دقايق
  var N=function(c,id){return _auRoot()+'/'+c+'/'+id;},role=await attRaw('roles',old),dev=null,me=curRole==='staff'?curStaff:curRole==='accountant'?curAcc:curUser,q=function(k){return '`'+k+'`';};
  if(!role||!role.fields)throw new Error('');
  var W=[{update:{name:N('roles',uid),fields:Object.assign({},role.fields,{own:{stringValue:'yes'}})},currentDocument:{exists:false}},{delete:N('roles',old),currentDocument:{exists:true}}];
  if(curRole==='supervisor')W.push({update:{name:N('employees',me.id),fields:toF({authUid:uid})},updateMask:{fieldPaths:['authUid']},currentDocument:{exists:true}});
  else if(curRole==='staff')W.push({update:{name:N('subEmployees',me.subId),fields:toF({att:{uid:uid}})},updateMask:{fieldPaths:['att.uid']},currentDocument:{exists:true}});
  else{var a={};a[uid]=me.name||'';W.push({update:{name:N('appConfig','main'),fields:toF({accountants:a})},updateMask:{fieldPaths:['accountants.'+q(old),'accountants.'+q(uid)]},currentDocument:{exists:true}});}
  if(curRole!=='accountant'){
    dev=await attRaw('attDevices',old);
    if(dev&&dev.fields)W.push({update:{name:N('attDevices',uid),fields:dev.fields},currentDocument:{exists:false}},{delete:N('attDevices',old)});
  }
  var sup=curRole==='supervisor',en={uid:old,by:sup?me.id:curRole==='staff'?'sub_'+me.subId:'acc',byName:_auCut(me.name||'',80)||'موظف',byDept:sup?String(me.userType!=null?me.userType:me.supType!=null?me.supType:'branch'):'',
    act:'update',col:'roles',doc:uid,label:_auCut(me.name||'حساب دخول',150),ch:[{f:'كلمة السر',b:'',a:'غيّرها صاحبها'}],day:opsNow().date};
  W.push({update:{name:_auRoot()+'/auditLog/'+_auId(),fields:toF(en)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]});
  var send=function(){return _fbFetch(FB+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:W})});};
  // قواعد لم تُنشر بعد ترفض own: تُحفظ بدونها حتى لا يبقى أحد خارج النظام، ويُطلب منه التغيير في الدخول القادم
  try{await send();}catch(x){if(!x||x.status!==403)throw x;console.warn('pc own',x);W[0].update.fields=role.fields;await send();}
  pcUsed(uid);if(sup)me.authUid=uid;
  if(window.blGet&&blGet())blClear();
  await authSignIn(pin);
}
async function pcStop(){
  var e=_pc&&_pc.o;if(!e||!e.authUid||!confirm('إيقاف دخول '+e.name+'؟ يمكن إرجاعه بكلمة سر جديدة.'))return;
  window._pcWho=e.name;
  try{await pcKill(await _pcOld('supervisor','empId',e.id,e.authUid,''));await fbUp('employees',e.id,{authUid:''});_pcSet(emps,e,'authUid','');closeM();tmRefresh();}
  catch(err){_pcErr('لم يتوقف: '+(err&&err.message||''));}
  finally{window._pcWho='';}
}
