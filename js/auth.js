// ══════════════════════════════════════════════════════════
// الدخول عن طريق Firebase Authentication
// ══════════════════════════════════════════════════════════
// لوحة الأرقام نفسها، لكن كلمة السر ما تنحفظ في الكود ولا في القاعدة.
// كل كلمة سر (10 أرقام) لها حساب في Firebase Authentication:
//   الإيميل = بصمة SHA-256 لكلمة السر (ما يكشفها)، وكلمة المرور = كلمة السر نفسها.
// صلاحية كل حساب محفوظة في roles/{uid} = {role:'super'|'supervisor'|'branch'|'integration', empId, branchId}
// وقواعد Firestore (firestore.rules) تمنع أي قراءة أو كتابة بدون دخول وصلاحية.
// يحتاج المتغيرين KEY وFB معرّفين قبل تحميل هذا الملف.

var AUTH_DOMAIN='staff.rshaf-system.app'; // إيميلات وهمية، ما يوصلها بريد
var _auth={idToken:'',refresh:'',exp:0,uid:''};
var IDT_URL=window.RS_IDT_URL||'https://identitytoolkit.googleapis.com/v1/';
var STS_URL=window.RS_STS_URL||'https://securetoken.googleapis.com/v1/token';

async function _pinHash(pin){
  var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rshaf-system:'+pin));
  return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0');}).join('').slice(0,40);
}
// كلمة السر القصيرة (5 أرقام ليوزرات الشفتات): Firebase يطلب 6 خانات على الأقل، فنضيف لها بادئة ثابتة
function _pinPw(pin){return String(pin).length<6?'rshaf-pin-'+pin:String(pin);}
async function pinEmail(pin){return 'u'+(await _pinHash(pin))+'@'+AUTH_DOMAIN;}

async function _idt(path,body){
  var r=null;
  try{r=await fetch(IDT_URL+path+'?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}
  catch(e){var ne=new Error('تعذّر الاتصال بالإنترنت');ne.code='NETWORK';throw ne;}
  var j={};try{j=await r.json();}catch(_){}
  if(!r.ok){var msg=(j.error&&j.error.message)||('HTTP '+r.status);var e=new Error(msg);e.code=String(msg).split(' ')[0];throw e;}
  return j;
}
function _isBadLogin(e){return /INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|USER_DISABLED/.test(e&&e.code||'');}

function _setTok(idToken,refresh,expiresIn,uid){
  _auth={idToken:idToken,refresh:refresh,exp:Date.now()+((parseInt(expiresIn,10)||3600)-120)*1000,uid:uid};
}
// دخول بكلمة السر: يغيّر الجلسة الحالية
async function authSignIn(pin){
  var j=await _idt('accounts:signInWithPassword',{email:await pinEmail(pin),password:_pinPw(pin),returnSecureToken:true});
  _setTok(j.idToken,j.refreshToken,j.expiresIn,j.localId);
  return j.localId;
}
function authSignOut(){_auth={idToken:'',refresh:'',exp:0,uid:''};}

// توكن صالح للطلبات، ويتجدد تلقائياً قبل ما ينتهي (كل ساعة)
var _refreshing=null;
async function _authToken(){
  if(!_auth.idToken)return '';
  if(Date.now()<_auth.exp)return _auth.idToken;
  if(!_refreshing){
    _refreshing=(async function(){
      var r=await fetch(STS_URL+'?key='+KEY,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(_auth.refresh)});
      if(!r.ok)throw new Error('انتهت الجلسة، الرجاء تسجيل الدخول من جديد');
      var j=await r.json();
      _setTok(j.id_token,j.refresh_token,j.expires_in,j.user_id);
    })().finally(function(){_refreshing=null;});
  }
  await _refreshing;
  return _auth.idToken;
}
async function authHeaders(h){
  var o=Object.assign({},h||{});
  var t=await _authToken();
  if(t)o.Authorization='Bearer '+t;
  return o;
}

// الحساب المربوط بكلمة سر بدون تغيير الجلسة الحالية: ينشئه لو ما كان موجود
async function authAccountFor(pin){
  var email=await pinEmail(pin);
  try{
    var j=await _idt('accounts:signUp',{email:email,password:_pinPw(pin),returnSecureToken:true});
    return j.localId;
  }catch(e){
    if(!/EMAIL_EXISTS/.test(e.code))throw e;
    var s=await _idt('accounts:signInWithPassword',{email:email,password:_pinPw(pin),returnSecureToken:true});
    return s.localId;
  }
}

// قراءة صلاحية حساب من roles/{uid}
async function authRoleOf(uid){
  var r=await fetch(FB+'/roles/'+encodeURIComponent(uid)+'?key='+KEY,{headers:await authHeaders()});
  if(r.status===404)return null;
  if(!r.ok){var e=new Error('تعذّرت قراءة الصلاحية ('+r.status+')');e.status=r.status;throw e;}
  var d=await r.json(),f=d.fields||{};
  var o={role:'',empId:'',branchId:'',branchName:'',shiftId:'',shiftName:'',shiftNameEn:''};
  Object.keys(f).forEach(function(k){if(f[k]&&'stringValue' in f[k])o[k]=f[k].stringValue;});
  return o;
}
