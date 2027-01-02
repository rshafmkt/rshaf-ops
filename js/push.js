// ══ إشعارات الجوال والنظام مقفل ══
// الإعداد يجي من imports/push (يكتبه setupPush في RshafOpsSync.gs): {key: المفتاح العام, api: رابط السكربت, all: مفتوحة للكل}
// ما فيه إعداد = ما يظهر شي ولا ينرسل شي. وقت التجربة يظهر الزر للمدير العام واللي عنده قسم «تجربة تنبيهات الجوال» (push_try).
// كل جوال ينحفظ في pushSubs/{صاحبه_بصمة}. الخروج من الحساب ما يوقفها (هذا المقصود)، توقفها من نفس المكان.
var PS_COLS={chats:1,teamTasks:1,requests:1,complaints:1,tasks:1};
var _ps={cfg:null,me:'',t:{},busy:'',go:null};
function _psKey(){try{return JSON.parse(localStorage.getItem('rs_push')||'{}');}catch(e){return {};}}
function _psSave(o){try{if(o)localStorage.setItem('rs_push',JSON.stringify(o));else localStorage.removeItem('rs_push');}catch(e){}}
function _psIOS(){return /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function _psCan(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;}
function _psShow(){return !!_ps.cfg&&(_ps.cfg.all===true||curRole==='super'||((curUser&&curUser.modules)||[]).indexOf('push_try')>=0);}
function psStop(){_ps.me='';_ps.cfg=null;}
async function psStart(){
  var me=_nfMe();if(!me)return;
  if(_ps.me!==me){_ps.me=me;_ps.cfg=null;
    try{var c=(await opsQuery('imports',[['kind','EQUAL','push']]))[0];
      if(_ps.me===me&&c&&c.key&&/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(c.api||'')){_ps.cfg=c;psSync();psBox();}}catch(e){console.warn('push',e);}
    var m=/^#o=(\w+)\/([\w%-]+)$/.exec(location.hash),g=_ps.go;_ps.go=null;
    if(m){history.replaceState(null,'',location.pathname+location.search);g={col:m[1],id:decodeURIComponent(m[2])};}
    if(g)psGo(g);
  }
}
async function _psReg(){return Promise.race([navigator.serviceWorker.ready,new Promise(function(_,no){setTimeout(function(){no(new Error('الرجاء تحديث الصفحة والمحاولة مرة أخرى'));},8000);})]);}
function _psB64(buf){return btoa(String.fromCharCode.apply(null,new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function _psU8(s){s=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));return Uint8Array.from(s,function(c){return c.charCodeAt(0);});}
async function _psStore(sub){
  var j=sub.toJSON(),h=_psB64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sub.endpoint))).slice(0,24),id=_ps.me+'_'+h;
  await fbUp('pushSubs',id,{who:_ps.me,endpoint:sub.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,ua:_psIOS()?'iPhone':/Android/.test(navigator.userAgent)?'Android':'جهاز آخر',at:new Date().toISOString()});
  _psSave({me:_ps.me,id:id,ep:h});
}
// الجوال يغيّر عنوانه أحياناً: نحدّثه مع كل دخول
async function psSync(){
  var k=_psKey();if(k.me!==_ps.me||!_psCan()||Notification.permission!=='granted')return;
  try{var s=await (await _psReg()).pushManager.getSubscription();if(!s){_psSave(null);return;}await _psStore(s);}catch(e){console.warn('push sync',e);}
}
async function psOn(){
  if(_ps.busy)return;
  try{
    // طلب الإذن لازم يكون من الضغطة نفسها (شرط آيفون)
    var ask=Notification.requestPermission();_ps.busy='on';psBox();
    if(await ask!=='granted')return;
    var reg=await _psReg(),old=await reg.pushManager.getSubscription();
    // اشتراك قديم أو لحساب ثاني على نفس الجوال: نلغيه عشان ما توصله إشعارات غيره
    if(old)await old.unsubscribe();
    await _psStore(await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:_psU8(_ps.cfg.key)}));
  }catch(e){alert('لم يتم التفعيل: '+(e.message||''));}
  finally{_ps.busy='';psBox();}
}
async function psOff(){
  if(_ps.busy)return;_ps.busy='off';psBox();var k=_psKey();
  try{var s=await (await _psReg()).pushManager.getSubscription();if(s)await s.unsubscribe();_psSave(null);if(k.id&&k.me===_ps.me)await fbDel('pushSubs',k.id);}catch(e){console.warn('push off',e);}
  _ps.busy='';psBox();
}
async function _psPost(o){return (await fetch(_ps.cfg.api,{method:'POST',keepalive:true,body:JSON.stringify(Object.assign({idToken:await _authToken()},o))})).json();}
async function psTest(){
  if(_ps.busy)return;_ps.busy='test';psBox();
  try{var r=await _psPost({action:'test'});if(!r.ok||!r.sent)alert('لم يتم الإرسال. الرجاء الانتظار نصف دقيقة ثم المحاولة مرة أخرى.');}catch(e){console.warn('push test',e);}
  _ps.busy='';psBox();
}
// بعد أي حركة: السكربت يقرا السجل ويقرر مين ينبَّه. لو تعطل ما يأثر على الحفظ
function psHold(col,id){clearTimeout(_ps.t[col+id]);delete _ps.t[col+id];}
function pushPing(col,id){
  if(!_ps.cfg||!PS_COLS[col]||!id||_ps.me!==_nfMe())return;
  clearTimeout(_ps.t[col+id]);
  _ps.t[col+id]=setTimeout(function(){delete _ps.t[col+id];_psPost({action:'ping',col:col,id:id}).catch(function(){});},1200);
}
async function psGo(d){
  if(!d||!PS_COLS[d.col]||!d.id)return;
  if(!_ps.me){_ps.go=d;return;} // قبل الدخول: يفتح بعده (_nfMe ترجع المدير وقت الخروج)
  closeM();
  if(d.col!=='chats')return ibOpenRef(d.col,d.id);
  if(!chGet(d.id))await chLoad();
  if(chGet(d.id))chOpen(d.id);else chOpenPage();
}
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.rsOpen)psGo(e.data.rsOpen);});
function psBox(){
  var b=document.getElementById('ps-box');if(!b)return;if(!_psShow()){b.innerHTML='';return;}
  var k=_psKey(),on=k.me===_ps.me&&_psCan()&&Notification.permission==='granted',h;
  if(_psIOS()&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches))h='<small>على الآيفون: من سفاري «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»، ثم فتح النظام من الأيقونة الجديدة والرجوع هنا.</small>';
  else if(!_psCan())h='<small>هذا المتصفح لا يدعم التنبيهات. يمكن تحديث الجوال، أو فتح النظام من كروم.</small>';
  else if(Notification.permission==='denied')h='<small>التنبيهات محظورة من الجوال. الرجاء السماح بها لنظام رشف من الإعدادات ← الإشعارات، ثم الرجوع هنا.</small>';
  else if(on)h='<small>'+(_ps.busy==='test'?'الرجاء إغلاق النظام الآن، ويصل التنبيه خلال ثوانٍ.':'مفعّلة على هذا الجوال، حتى بعد الخروج من الحساب.')+'</small><div class="ps-acts">'+
    UI.btn({label:'تجربة',icon:'bell',variant:'soft',small:true,onclick:'psTest()'})+UI.btn({label:'إيقاف',variant:'ghost',small:true,onclick:'psOff()'})+'</div>';
  else h='<small>تصلك المهام والطلبات والشكاوى والرسائل حتى والنظام مغلق.'+(k.me&&k.me!==_ps.me?' مفعّلة حالياً لحساب آخر على هذا الجوال، وتفعيلها ينقلها إليك.':'')+'</small><div class="ps-acts">'+UI.btn({label:_ps.busy?'لحظة…':'تفعيل',icon:'bell',small:true,onclick:'psOn()'})+'</div>';
  b.innerHTML='<div class="ps-card"><b>تنبيهات الجوال</b>'+h+'</div>';
}
