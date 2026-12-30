// ══════════════════════════════════════════════════════════
// الدخول بقفل الجوال (بصمة أو وجه أو رمز الجوال) بدل كتابة كلمة السر كل مرة
// ══════════════════════════════════════════════════════════
// كيف يشتغل:
//   1) أول مرة على كل جوال: دخول بكلمة السر، وبعدها «تفعيل». الجوال يسوي مفتاح WebAuthn فيه امتداد PRF:
//      سر ثابت ما يطلع من الجوال إلا بعد البصمة. منه نسوي مفتاح تشفير AES-GCM ما ينحفظ في أي مكان.
//   2) اللي ينحفظ على الجوال (localStorage): جلسة Firebase مشفّرة بهذا المفتاح. كلمة السر نفسها ما تنحفظ أبداً، ولا مشفّرة.
//   3) الدخول: البصمة تطلّع السر، نفك الجلسة، وFirebase نفسه يجدّدها. يعني مو فحص شكلي داخل الصفحة: بدون البصمة ما فيه شي ينفك.
// الإيقاف: تغيير كلمة السر أو إيقاف الحساب يمسح roles/{uid}، والقواعد ترفض الجلسة القديمة على كل الأجهزة، والجوال يمسحها ويطلب كلمة السر.
// حسابات الشفتات (branch) ممنوعة منه: جهاز الفرع مشترك، وبصمة واحد تفتحه للكل.
// ما يحمي من: أحد يعرف رمز قفل الجوال نفسه. وجوال ما يدعم PRF (قديم) يبقى على كلمة السر، بدون حل أضعف.
var BL_ON=true; // شغّال من 28 ديسمبر 2026 بموافقة صاحبة النظام. false يوقفه للكل ويرجعون لكلمة السر
var BL_ROLES={super:1,supervisor:1,accountant:1,staff:1};
var _bl={want:false,cap:false,busy:false,pend:null};
function blOn(){return BL_ON||window.RS_TRIAL===true;}
function _blKey(){return window.RS_TRIAL===true?'rs_bio_trial':'rs_bio';}
function blGet(){try{var o=JSON.parse(localStorage.getItem(_blKey())||'null');return o&&o.id&&o.salt&&o.iv&&o.ct?o:null;}catch(e){return null;}}
function _blPut(o){localStorage.setItem(_blKey(),JSON.stringify(o));}
// يمسحها من هذا الجوال، ويبلّغ مدير المفاتيح لو المتصفح يدعم
function blClear(){
  var o=blGet();try{localStorage.removeItem(_blKey());}catch(e){}
  try{if(o&&window.PublicKeyCredential&&PublicKeyCredential.signalUnknownCredential)PublicKeyCredential.signalUnknownCredential({rpId:location.hostname,credentialId:o.id}).catch(function(){});}catch(e){}
  blUI();
}
async function _blCap(){
  try{
    if(!window.PublicKeyCredential||!navigator.credentials||!window.isSecureContext)return false;
    if(!await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())return false;
    if(PublicKeyCredential.getClientCapabilities){var c=await PublicKeyCredential.getClientCapabilities();if(c['extension:prf']===false)return false;}
    return true;
  }catch(e){return false;}
}
async function _blAes(secret){
  var k=await crypto.subtle.importKey('raw',secret,'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new TextEncoder().encode('rshaf-ops'),info:new TextEncoder().encode('login-session-v1')},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function _blSeal(key,id,salt){
  var iv=attRand(12),d=JSON.stringify({r:_auth.refresh,u:_auth.uid});
  var ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv,additionalData:new TextEncoder().encode(id)},key,new TextEncoder().encode(d));
  _blPut({v:1,id:id,salt:salt,iv:attB64(iv),ct:attB64(ct)});
}
function _blPrf(c){var x=c&&c.getClientExtensionResults&&c.getClientExtensionResults().prf;return x&&x.results&&x.results.first||null;}
function _blErr(t){var e=new Error(t);e.bl=true;return e;}
async function _blAsk(id,salt){
  var c;
  try{c=await navigator.credentials.get({publicKey:{challenge:attRand(32),allowCredentials:[{type:'public-key',id:attUnB64(id),transports:['internal']}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:attUnB64(salt)}}}}});}
  catch(e){throw _blErr(L('لم تتم البصمة. الرجاء المحاولة مرة أخرى أو الدخول بكلمة السر.','Not verified. Try again, or type your passcode.'));}
  var s=_blPrf(c);if(!s)throw _blErr(L('هذا الجوال لا يدعم الدخول بالبصمة. الدخول بكلمة السر.','This phone does not support this. Use your passcode.'));
  return s;
}

// ── التفعيل: بعد دخول ناجح بكلمة السر ──
function blOffer(){
  if(!blOn()||!_bl.want)return;_bl.want=false;var i=document.querySelector('#bl-opt input');if(i)i.checked=false;
  if(!BL_ROLES[curRole]||!_auth.uid){
    if(curRole==='branch')alert(L('حساب الشفت مشترك، والدخول إليه بكلمة السر فقط.','Shift accounts are shared, so they sign in with the passcode only.'));return;}
  showM('<div class="shtitle">'+L('الدخول ببصمة الجوال','Sign in with your phone lock')+'</div>'+
    '<div class="fs-14 lh-1_7 mb-12">'+L('الدخول القادم بقفل الجوال بدل كلمة السر. بصمة الإصبع تكفي، وإذا لم تكن متوفرة يطلب الجوال رمز القفل.','Next time, use your phone lock instead of typing the passcode. A fingerprint is enough; your face is not needed. If there is no fingerprint sensor, your phone asks for its own passcode.')+'</div>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-12">'+L('التفعيل على جوالك الشخصي فقط، لأن من يعرف رمز القفل يستطيع الدخول. البصمة لا تخرج من الجوال، وكلمة السر لا تُحفظ فيه. عند ضياع الجوال يجب إبلاغ المدير لتغيير كلمة السر وإيقاف الدخول.','Turn it on only on your own phone: anyone who knows its passcode can sign in from it. Your fingerprint never leaves the phone and your passcode is not stored. If you lose the phone, ask your manager to change your passcode, which stops it.')+'</div>'+
    '<div id="bl-msg" class="fs-13 c-bad mb-8" role="alert"></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">'+L('لاحقاً','Not now')+'</button><button class="fok" id="bl-go" onclick="blEnroll()">'+L('تفعيل','Turn on')+'</button></div>');
}
async function blEnroll(){
  if(_bl.busy)return;_bl.busy=true;var b=document.getElementById('bl-go'),m=document.getElementById('bl-msg');b.disabled=true;m.textContent='';
  try{
    var p=_bl.pend,uid=_auth.uid,sec;
    if(!p){
      var salt=attRand(32),nm=(curUser&&curUser.name)||(curStaff&&curStaff.name)||'';
      // رقم مستخدم غير رقم الحضور: نفس الرقم يخلّي الجوال يستبدل مفتاح الحضور بهذا
      var h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rshaf-login:'+uid)),c;
      nm=L('دخول نظام رشف','Rshaf Ops sign-in')+(nm?' · '+nm:'');
      try{c=await navigator.credentials.create({publicKey:{challenge:attRand(32),rp:{name:'Rshaf Ops'},user:{id:new Uint8Array(h).slice(0,32),name:nm,displayName:nm},
        pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},
        timeout:60000,attestation:'none',extensions:{prf:{eval:{first:salt}}}}});}
      catch(e){throw _blErr(L('لم تتم البصمة. الرجاء المحاولة مرة أخرى.','Not verified. Try again.'));}
      var x=c.getClientExtensionResults().prf;
      if(!x||x.enabled===false)throw _blErr(L('غير مدعومة على هذا الجوال أو المتصفح. يمكن تحديث الجوال، أو المتابعة بكلمة السر.','This phone or browser does not support it. Update it, or keep using your passcode.'));
      p={uid:uid,id:attB64(c.rawId),salt:attB64(salt)};sec=_blPrf(c);
      // بعض الجوالات تعطي السر في ثاني بصمة بس، والآيفون يحتاج ضغطة جديدة لها
      if(!sec){_bl.pend=p;b.textContent=L('التأكيد ببصمة ثانية','Confirm once more');m.textContent=L('خطوة متبقية: التأكيد بالبصمة مرة أخرى.','One more step: verify again.');return;}
    }else{if(p.uid!==uid){_bl.pend=null;throw _blErr(L('الرجاء الضغط على «تفعيل» من جديد','Press “Turn on” again'));}sec=await _blAsk(p.id,p.salt);}
    if(_auth.uid!==uid)return; // خرج من الحساب وقت البصمة
    await _blSeal(await _blAes(sec),p.id,p.salt);_bl.pend=null;
    blUI();closeM();opsCelebrate(L('طريقة الدخول','Phone sign-in'));
  }catch(e){m.textContent=e&&e.bl?e.message:L('لم يتم التفعيل. الرجاء المحاولة مرة أخرى.','Could not turn it on. Try again.');}
  finally{_bl.busy=false;if(document.getElementById('bl-go'))document.getElementById('bl-go').disabled=false;}
}

// ── الدخول (يناديها doLogin بدل authSignIn) ──
async function blSignIn(){
  var o=blGet();if(!o)throw _blErr(L('كلمة السر مطلوبة','Type your passcode'));
  var key=await _blAes(await _blAsk(o.id,o.salt)),d=null;
  try{d=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(attUnB64(o.iv)),additionalData:new TextEncoder().encode(o.id)},key,attUnB64(o.ct))));}catch(e){}
  var off=function(){authSignOut();blClear();return _blErr(L('توقف الدخول بالبصمة على هذا الجوال. الدخول بكلمة السر.','Phone sign-in was turned off here. Type your passcode.'));};
  if(!d||!d.r)throw off();
  var r=await fetch(STS_URL+'?key='+KEY,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(d.r)}).catch(function(){return null;});
  if(!r||r.status===429||r.status>=500)throw _blErr(L('تعذّر الاتصال بالخادم. الرجاء المحاولة بعد قليل','Could not reach the server. Try again shortly'));
  if(!r.ok)throw off();
  var j=await r.json();if(j.user_id!==d.u)throw off();
  _setTok(j.id_token,j.refresh_token,j.expires_in,j.user_id);
  // كلمة السر تغيّرت أو الحساب توقف: صلاحيته ممسوحة
  var ro;try{ro=await authRoleOf(j.user_id);}catch(e){authSignOut();throw _blErr(L('تعذّر الاتصال بالخادم. الرجاء المحاولة بعد قليل','Could not reach the server. Try again shortly'));}
  if(!ro||!BL_ROLES[ro.role])throw off();
  if(j.refresh_token!==d.r)try{await _blSeal(key,o.id,o.salt);}catch(e){}
}
function blAskOff(){if(confirm(L('إيقاف الدخول بالبصمة على هذا الجوال؟ يصبح الدخول بكلمة السر.','Turn off phone sign-in here? You will use your passcode.')))blClear();}
// شاشة الدخول
function blUI(){
  var t=document.getElementById('bl-top'),o=document.getElementById('bl-opt');if(!t||!o)return;
  var has=blOn()&&!!blGet();
  t.style.display=has?'':'none';o.style.display=blOn()&&_bl.cap&&!has?'':'none';
}
document.addEventListener('DOMContentLoaded',async function(){if(!blOn())return;blUI();_bl.cap=await _blCap();blUI();});
