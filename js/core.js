// ── Branch ID Helpers ──
function genBranchId(){return 'br_'+Date.now()+'_'+Math.random().toString(36).slice(2,6);}
function vMatchBranch(v,brId,idx){if(brId&&v.branchId)return v.branchId===brId;return parseInt(v.branchIdx)===parseInt(idx);}
function eBranchMatch(e,brId,idx){if(_validId(brId)&&_validId(e.branchId))return e.branchId===brId;return parseInt(e.branchIdx)===parseInt(idx);}


var FB=window.RS_FB||'https://firestore.googleapis.com/v1/projects/'+RS_CONFIG.projectId+'/databases/(default)/documents';
var KEY=window.RS_KEY||RS_CONFIG.apiKey;
if(!window.RS_FB&&!RS_CONFIG.projectId)document.addEventListener('DOMContentLoaded',function(){document.body.insertAdjacentHTML('afterbegin','<div class="bg-bad-soft c-bad p-12 ta-center fw-700">النسخة غير مربوطة بقاعدة البيانات — يجب إكمال ملف config.js</div>');});
var MODS=[
  {id:'employees',   n:'الموظفون',           i:'👥', pts:false},
  {id:'visits',      n:'الزيارات الأسبوعية', i:'🗺️', pts:true},
  {id:'daily',       n:'التقرير اليومي',      i:'📋', pts:true},
  {id:'emp_rating',  n:'تقييمات الموظفين',   i:'⭐', pts:true},
  {id:'branch_rate', n:'تقييمات الفروع',      i:'🏪', pts:true},
  {id:'lab',         n:'تقرير المعمل',        i:'🧪', pts:true},
  {id:'warehouse',   n:'تقرير المستودع',      i:'📦', pts:true},
  {id:'housing',     n:'تقرير السكن',         i:'🏠', pts:true},
  {id:'tasks',       n:'المهام اليومية',       i:'✅', pts:true},
  {id:'whatsapp',    n:'التفاعل مع الواتساب',   i:'💬', pts:true},
  {id:'issues',      n:'مشاكل الموظفين',      i:'⚠️', pts:true},
  {id:'sales_target',n:'هدف المبيعات',         i:'🎯', pts:false},
  {id:'bonus',       n:'البونص',                i:'🎁', pts:false},
  {id:'monthly_review',n:'التقييم الشهري',    i:'📊', pts:false},
  {id:'pdf_records',   n:'السجلات المحفوظة',  i:'📄', pts:false,always:true},
  {id:'licenses',      n:'تراخيص الفروع',       i:'📋', pts:false,always:true},
  {id:'requests',      n:'الطلبات',              i:'🛠️', pts:false,always:true},
  {id:'ops_tasks',     n:'مهام الفروع اليومية', i:'🗓️', pts:false,adminOnly:true},
  {id:'attendance',    n:'الحضور والإجازات',   i:'🖐️', pts:false,always:true},
  {id:'att_all',       n:'دوام كل الموظفين',     i:'🕘', pts:false},
  {id:'income',        n:'الدخل اليومي (المحاسبة)', i:'🧾', pts:false},
  {id:'calendar',      n:'تقويم الشهر',          i:'📅', pts:false,always:true},
  {id:'calendar_edit', n:'تعديل التقويم (إضافة فعاليات)', i:'📅', pts:false},
  {id:'push_try',      n:'تجربة تنبيهات الجوال', i:'🔔', pts:false},
  {id:'team_tasks',    n:'مهام الفريق',          i:'🗂️', pts:false},
  {id:'branch_ops',    n:'بلاغات الفروع',        i:'🧯', pts:false},
  {id:'purchasing',    n:'المشتريات',            i:'🛒', pts:false,always:true},
  {id:'purchasing_mgr',n:'إدارة المشتريات (عروض الأسعار والمتابعة)', i:'🧾', pts:false},
  {id:'budget',        n:'الميزانية',            i:'💰', pts:false},
  {id:'circulars',     n:'التعاميم',             i:'📢', pts:false},
  {id:'manual',        n:'دليل التشغيل',         i:'📘', pts:false},
  {id:'equipment',     n:'المعدات',              i:'🔧', pts:false},
  {id:'ops_kpi',       n:'مؤشرات التشغيل',       i:'📈', pts:false,adminOnly:true},
  {id:'complaints',    n:'شكاوى العملاء',        i:'🗣️', pts:false},
  {id:'emp_board',     n:'لوحة الأداء والتفويض', i:'📊', pts:false,always:true},
  {id:'emp_data',      n:'بيانات الموظفين',      i:'🪪', pts:false,adminOnly:true},
  {id:'org',           n:'الهيكلة',              i:'🌳', pts:false,adminOnly:true},
  {id:'advertisers',   n:'معلنو تيك توك',       i:'🎬', pts:false},
  {id:'mkt_dash',      n:'تحليل التسويق',        i:'📊', pts:false},
  {id:'inv_reports',   n:'تقارير المخزون',       i:'📦', pts:false},
  {id:'app_stock',     n:'توفر منتجات التطبيق',  i:'🛑', pts:false,always:true},
];

var p='', emps=[], subs=[], curEmp=null, selM={}, editEmpId=null, curRole='super', curUser=null;

// ── PIN ──
function upd(){
  var n=p.length<=5?5:10,dots='';for(var i=0;i<n;i++)dots+='<span class="pdot'+(i<p.length?' on':'')+'"></span>';
  document.getElementById('pdisp').innerHTML=dots;
  document.getElementById('lbtn').disabled=!_pinLenOk(p);
}
// كلمة السر 10 أرقام، ويوزرات الشفتات ممكن 5
function _pinLenOk(x){return x.length===5||x.length===10;}
function add(k){if(p.length<10){p+=k;upd();}document.getElementById('lerr').textContent='';document.getElementById('pdisp').classList.remove('err');}
function del(){p=p.slice(0,-1);upd();document.getElementById('lerr').textContent='';document.getElementById('pdisp').classList.remove('err');}
// إدخال كلمة السر من لوحة المفاتيح (أرقام إنجليزية أو عربية، Backspace للمسح، Enter للدخول)
function _loginOn(){var l=document.getElementById('pg-login');return l&&l.classList.contains('on');}
function _toDigit(k){var i='٠١٢٣٤٥٦٧٨٩'.indexOf(k);if(i<0)i='۰۱۲۳۴۵۶۷۸۹'.indexOf(k);return i>=0?String(i):(/^[0-9]$/.test(k)?k:'');}
document.addEventListener('keydown',function(e){
  if(!_loginOn()||e.ctrlKey||e.metaKey||e.altKey)return;
  var d=_toDigit(e.key);
  if(d){e.preventDefault();add(d);}
  else if(e.key==='Backspace'){e.preventDefault();del();}
  else if(e.key==='Escape'||e.key==='Delete'){e.preventDefault();p='';upd();}
  else if(e.key==='Enter'){e.preventDefault();if(_pinLenOk(p))doLogin();}
});
document.addEventListener('paste',function(e){
  if(!_loginOn())return;
  var t=(e.clipboardData||window.clipboardData).getData('text')||'';
  var ds=t.split('').map(_toDigit).join('');
  if(ds){e.preventDefault();p='';for(var i=0;i<ds.length&&i<10;i++)add(ds[i]);}
});
document.addEventListener('DOMContentLoaded',function(){if(document.getElementById('pdisp'))upd();});



function _loginErr(msg){
  var _pd=document.getElementById('pdisp');_pd.classList.add('err');_pd.classList.remove('shake');void _pd.offsetWidth;_pd.classList.add('shake');try{if(navigator.vibrate)navigator.vibrate([40,40,40]);}catch(e){}
  document.getElementById('lerr').textContent=msg;
  p='';upd();
}
var _loggingIn=false;
// how: طريقة دخول بدل كلمة السر (blSignIn من js/biologin.js)
async function doLogin(how){
  if(_loggingIn)return;_loggingIn=true;
  var btn=document.getElementById('lbtn');btn.disabled=true;
  var pin=p,_fp=0;
  try{
    try{await (how?how():authSignIn(pin));}
    catch(e){_loginErr(e&&e.bl?e.message:_isBadLogin(e)?L('كلمة السر غير صحيحة','Wrong passcode'):L('تعذّر الاتصال بالخادم — ','Could not reach the server — ')+(e&&e.message||'')+L('. الرجاء المحاولة بعد قليل','. Try again shortly'));return;}
    var r=null;
    try{r=await authRoleOf(_auth.uid);}
    catch(e){authSignOut();_loginErr('تعذّر الاتصال بالخادم — '+(e&&e.message||'')+'. الرجاء المحاولة بعد قليل');return;}
    if(r&&window.ltOwner)ltOwner();
    if(r&&r.role==='super'){
      curRole='super';curUser=null;
      go('pg-home');buildHome();loadAll().then(function(){opsBellRefresh();if(window.fxSweep)fxSweep();if(window.opsPurgeAuto)opsPurgeAuto();if(window.lbBak)lbBak();});return;
    }
    if(r&&r.role==='branch'&&r.paused==='yes'){authSignOut();_loginErr(L('دخول هذا الشفت موقوف مؤقتاً — الرجاء مراجعة المدير','This shift login is paused — contact your manager'));return;}
    if(r&&r.role==='branch'&&r.branchId){
      // الحساب بكلمة سر قديمة: قواعد الأمان ما تفتح له شاشة الفرع، فنوضّح السبب بدل شاشة فاضية
      try{await attRaw('opsLists','_');}
      catch(e){if(e&&e.status===403){authSignOut();_loginErr(L('كلمة سر هذا الشفت قديمة ومتوقفة. الرجاء طلب كلمة جديدة من المدير','This shift passcode is old and no longer works. Ask your manager for a new one'));return;}}
      curRole='branch';curUser=null;curBranch={id:r.branchId,name:r.branchName||'',shiftId:r.shiftId||'',shiftName:r.shiftName||'',shiftNameEn:r.shiftNameEn||''};
      await loadLists();go('pg-branch');opsBranchInit();return;
    }
    if(r&&r.role==='staff'&&r.subId){
      curRole='staff';curUser=null;curStaff=r;
      var _me=function(){go('pg-att-me');attMeInit();};
      var _cd=null;try{_cd=await attDoc('subEmployees',r.subId);}catch(e){authSignOut();curStaff=null;curRole='super';_loginErr('تعذّر الاتصال بالخادم — '+(e&&e.message||'')+'. الرجاء المحاولة بعد قليل');return;}
      if(fpDue(_cd,how?'':pin)){_fp=1;fpForm(_me);return;} // دخل بكلمة السر الأولى: يغيّرها قبل أي شيء
      _me();return;
    }
    if(r&&r.role==='accountant'){
      curRole='accountant';curUser=null;curAcc=r;
      document.getElementById('inc-back').style.display='none';document.getElementById('inc-out').style.display='';
      await loadLists();go('pg-income');incInit();return;
    }
    if(r&&r.role==='supervisor'&&r.empId){
      // البطاقة أول: القسم الإداري (تسويق، محاسب...) ما يقرا كل الموظفين، يقرا بطاقته وقسمه بس
      var me=null;
      try{me=await attDoc('employees',r.empId);}catch(e){authSignOut();_loginErr('تعذّر الاتصال بالخادم — '+(e&&e.message||'')+'. الرجاء المحاولة بعد قليل');return;}
      if(me&&isAdminKind(me)){
        curRole='supervisor';curUser=me;
        var _ad=function(){document.getElementById('sup-title').textContent='مرحباً، '+me.name;go('pg-sup');loadAdminKindAll().then(function(){loadBadges();});};
        if(fpDue(me,how?'':pin)){_fp=1;fpForm(_ad);return;}
        _ad();return;
      }
      try{await loadEmpsOnly();}catch(e){authSignOut();_loginErr('تعذّر الاتصال بالخادم — '+(e&&e.message||'')+'. الرجاء المحاولة بعد قليل');return;}
      var emp=emps.find(function(e){return e.id===r.empId;});
      if(emp){
        curRole='supervisor';curUser=emp;
        var _sp=function(){document.getElementById('sup-title').textContent='مرحباً، '+emp.name;go('pg-sup');loadAll().then(function(){loadBadges();});};
        if(fpDue(emp,how?'':pin)){_fp=1;fpForm(_sp);return;}
        _sp();return;
      }
    }
    authSignOut();
    _loginErr(L('هذا الحساب غير مفعّل — الرجاء مراجعة المدير','This account is not active — contact your manager'));
  }finally{_loggingIn=false;upd();if(!how&&!_fp&&_auth.uid&&window.blOffer)setTimeout(blOffer,400);}
}

function doLogout(){if(typeof _tasksLoaded!=='undefined'){_tasks=[];_tasksLoaded=false;}if(window.fpWipe)fpWipe();if(window.ibStop)ibStop();clearTimeout(_opsBellT);var _b=document.getElementById('ops-bell');if(_b)_b.style.display='none';var _tc=document.getElementById('ops-today-card');if(_tc)_tc.style.display='none';p='';upd();if(window.ltWipe)ltWipe();authSignOut();fbInvalidate();emps=[];curRole='super';curUser=null;curBranch=null;curStaff=null;curAcc=null;_brDir=null;clearTimeout(_brDirT);var _oa=document.getElementById('ops-alerts');if(_oa)_oa.style.display='none';var _ib=document.getElementById('inc-back');if(_ib){_ib.style.display='';document.getElementById('inc-out').style.display='none';}closeM();go('pg-login');}

// ── NAV ──
function _go(el){document.querySelectorAll('.pg').forEach(function(x){x.classList.remove('on');});el.classList.add('on');if(window.uxPage)uxPage(el);if(window.rsApplyLang)rsApplyLang();}
function go(id){var el=document.getElementById(id);if(!el){console.error('Page not found:',id);return;}
  var cur=document.querySelector('.pg.on');
  if(cur!==el&&document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!window.RS_NOW)rsTransition(function(){_go(el);});else _go(el);}
// حركة الانتقال: لو المستخدم انتقل بسرعة لصفحة ثانية المتصفح يلغي الحركة الأولى، وهذا مو خطأ (الصفحة نفسها تفتح)
function rsTransition(fn){var t=document.startViewTransition(fn),no=function(){};if(t.ready)t.ready.catch(no);if(t.finished)t.finished.catch(no);}

// ── FIREBASE ──
// طبقة موحّدة: إعادة محاولة عند 429/أخطاء الشبكة، رسالة واضحة، كاش بالذاكرة، وجلب السجل الحديث فقط
var FB_TTL=3*60*1000;          // مدة صلاحية الكاش (3 دقائق) — بعدها يُعاد الجلب عند الحاجة
var FB_HISTORY_MONTHS=13;      // المجموعات الكبيرة تُجلب لآخر 13 شهراً فقط (قوائم الأشهر تصل 12 شهراً)
var FB_DATED={visits2:1,dailyReports:1,empEvals:1,branchEvals:1,housingEvals:1,warehouseEvals:1,customEvals:1};
var visitsLoaded=false; // js/daily.js و js/visits.js يسألون عنها قبل ما يخلص loadAll
var _fbCache={};

function fbToast(msg,kind){
  var t=document.getElementById('fb-toast');
  if(!msg){if(t)t.style.display='none';return;}
  if(!t){
    t=document.createElement('div');t.id='fb-toast';
    t.style.cssText='position:fixed;left:12px;right:12px;bottom:16px;z-index:99999;padding:12px 14px;border-radius:12px;font-size:13px;font-weight:600;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.18);direction:rtl;';
    t.onclick=function(){t.style.display='none';};
    document.body.appendChild(t);
  }
  t.style.background=kind==='err'?'#FEF2F2':'#FFFBEB';
  t.style.color=kind==='err'?'#B91C1C':'#92400E';
  t.style.border='1px solid '+(kind==='err'?'#FCA5A5':'#FCD34D');
  t.textContent=msg;t.style.display='block';
  clearTimeout(t._h);if(kind!=='warn')t._h=setTimeout(function(){t.style.display='none';},kind==='err'?8000:2500); // «انحفظت» كانت تبقى فوق أزرار الحفظ
}
// أي خطأ Firebase غير معالج: أظهر الرسالة وأعد تفعيل أزرار الحفظ حتى يعيد المستخدم المحاولة
window.addEventListener('unhandledrejection',function(ev){
  var e=ev.reason;if(!e||!e.fb)return;
  ev.preventDefault();
  // قراءة ما هي مفتوحة لهذا الحساب: الإعادة ما تنفع، فنوضّح السبب داخل الصفحة نفسها
  if(e.status===403&&e.rd){if(!(window.supShut&&supShut(e)))fbToast(e.message,'err');}
  else fbToast('⚠️ '+e.message+' — لم يتم الحفظ/التحميل، الرجاء المحاولة مرة أخرى','err');
  ['fok','save-rpt-btn'].forEach(function(id){var b=document.getElementById(id);if(b){b.disabled=false;if(/جار[ٍي]/.test(b.textContent))b.textContent='إعادة المحاولة';}});
});

// حد Firebase المجاني يتجدد منتصف الليل بتوقيت المحيط الهادئ (أمريكا) — نعرضه بالتوقيت المحلي
function _fbQuotaResetTxt(){
  try{
    var pt=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',timeZoneName:'short'}).format(new Date());
    var off=/PDT/.test(pt)?7:8,d=new Date();d.setUTCHours(off,0,0,0);if(d<=new Date())d.setUTCDate(d.getUTCDate()+1);
    return d.toLocaleTimeString(RS_LOC,{hour:'numeric',minute:'2-digit'});
  }catch(e){return '11 صباحاً';}
}
// ── وقت الخادم ── ساعة الجوال ممكن تكون غلط، والأجهزة الثانية تسأل عن «اللي تعدّل بعد كذا». فختم التعديل من وقت الخادم:
// كل رد فيه وقته (readTime أو commitTime) نحسب منه الفرق. ولو رجعت ساعة الجوال ورا والتطبيق مفتوح، نمشي بعدّاد المتصفح.
var _srv=null;
function _srvSee(j){
  var x=Array.isArray(j)?j[j.length-1]:j,t=x&&(x.commitTime||x.readTime),ms=t?Date.parse(t):NaN;
  if(!isNaN(ms))_srv={off:ms-Date.now(),at:ms,pf:performance.now()};
}
function srvNow(){return _srv?Math.max(Date.now()+_srv.off,_srv.at+(performance.now()-_srv.pf)):Date.now();}
function srvIso(){return new Date(srvNow()).toISOString();}
async function _fbFetch(url,opts){
  var delays=[1000,2500,5000,10000],rd=!opts||!opts.method||opts.method==='GET'||/:(runQuery|batchGet|runAggregationQuery)/.test(url),mod=window._supModId;
  for(var a=0;;a++){
    var r=null;
    try{var o=Object.assign({},opts||{});o.headers=await authHeaders(o.headers);r=await fetch(url,o);}catch(e){r=null;}
    if(r&&r.ok){
      if(a>0)fbToast('');
      var txt=await r.text(),js=txt?JSON.parse(txt):{};_srvSee(js);return js;
    }
    // 429 «Quota exceeded» = انتهى حد القراءة اليومي المجاني في Firebase — لا فائدة من التكرار
    if(r&&r.status===429){
      var qd='';try{qd=await r.clone().text();}catch(_){}
      if(/Quota exceeded/i.test(qd)&&a>=1){
        var qm='انتهى حد الاستخدام اليومي المجاني في Firebase — يتجدد تلقائياً الساعة '+_fbQuotaResetTxt();
        fbToast('⛔ '+qm,'err');
        var qe=new Error(qm);qe.fb=true;qe.status=429;qe.quota=true;qe.detail=qd;
        console.error('Firebase quota:',url);throw qe;
      }
    }
    var retriable=!r||r.status===429||r.status>=500;
    if(retriable&&a<delays.length){
      fbToast(r&&r.status===429?'⏳ ضغط على الخادم، جارٍ إعادة المحاولة...':'⏳ مشكلة في الاتصال، جارٍ إعادة المحاولة...','warn');
      await new Promise(function(res){setTimeout(res,delays[a]);});
      continue;
    }
    var detail='';try{var j=await r.json();detail=j&&j.error&&j.error.message||'';}catch(_){}
    var msg=!r?'تعذّر الاتصال بالإنترنت':r.status===429?'تجاوز حد الاستخدام في Firebase (429)':'خطأ من الخادم ('+r.status+')';
    // قفل الشهر: الكتابة في شهر مقفول ترجع 403 — نوضّح السبب بدل «خطأ من الخادم»
    if(r&&r.status===403&&opts&&opts.method&&opts.method!=='GET'&&(window._rsLocks||[]).length)msg='تعذّر الحفظ: الشهر مقفل (يفتحه المدير) أو لا توجد صلاحية';
    if(r&&r.status===403&&rd)msg='هذه البيانات غير متاحة لهذا الحساب';
    var err=new Error(msg);err.fb=true;err.status=r?r.status:0;err.detail=detail;err.rd=rd;err.mod=mod;
    console.error('Firebase:',msg,r?'('+r.status+')':'',detail,url);
    throw err;
  }
}
function _fbDoc(doc){
  var o=Object.assign({id:doc.name.split('/').pop()},parseDoc(doc));
  // وقت إنشاء المستند من خادم Firebase (لا يتأثر بساعة الجوال) — غير قابل للعدّ حتى لا يُحفظ مع البيانات
  // رقم السجل باسمه الثاني: المبيعات والمستهدفات ومشاكل الموظفين والواتساب تدوّر السجل فيه عشان تعدّله أو تحذفه
  Object.defineProperty(o,'_docId',{value:o.id,enumerable:false,writable:true,configurable:true});
  Object.defineProperty(o,'_createTime',{value:doc.createTime||'',enumerable:false,writable:true});
  return o;
}
function _fbSince(){var n=new Date();return fmtDate(new Date(n.getFullYear(),n.getMonth()-FB_HISTORY_MONTHS+1,1));}
async function _fbList(col){
  var all=[],pageToken='';
  for(var pg=0;pg<50;pg++){
    var d=await _fbFetch(FB+'/'+col+'?key='+KEY+'&pageSize=300'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
    if(d.documents)all=all.concat(d.documents);
    if(!d.nextPageToken)break;
    pageToken=d.nextPageToken;
  }
  return all.map(_fbDoc);
}
async function _fbRunDated(col,since){
  var body={structuredQuery:{from:[{collectionId:col}],where:{fieldFilter:{field:{fieldPath:'date'},op:'GREATER_THAN_OR_EQUAL',value:{stringValue:since}}}}};
  var res=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return (res||[]).filter(function(x){return x&&x.document;}).map(function(x){return x.document;});
}
// ── تقليل القراءات: الأشهر القديمة تُحفظ في الجهاز (IndexedDB) وتُحدَّث مرة واحدة يومياً،
// وكل تحميل يقرأ من Firebase الشهر الحالي والسابق فقط
var _idbP=null;
// تخزين الجوال ما رد خلال ثانيتين: نكمّل بدونه، وما نوقف فتح النظام عليه
var IDB_WAIT=2000;
function _idbLim(p){return Promise.race([p,new Promise(function(r){setTimeout(function(){r(null);},IDB_WAIT);})]);}
function _idb(){
  if(_idbP)return _idbP;
  _idbP=new Promise(function(res){
    try{
      var rq=indexedDB.open('rshaf-cache',1);
      rq.onupgradeneeded=function(){rq.result.createObjectStore('kv');};
      rq.onsuccess=function(){res(rq.result);};
      rq.onerror=function(){res(null);};
      rq.onblocked=function(){res(null);};
    }catch(e){res(null);}
  });
  _idbP=_idbLim(_idbP);
  return _idbP;
}
async function _idbGet(k){var db=await _idb();if(!db)return null;return _idbLim(new Promise(function(res){try{var r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=function(){res(r.result||null);};r.onerror=function(){res(null);};}catch(e){res(null);}}));}
async function _idbSet(k,v){var db=await _idb();if(!db)return;return _idbLim(new Promise(function(res){try{var tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=function(){res();};tx.onerror=tx.onabort=function(){res();};}catch(e){res();}}));}
async function _idbDel(k){var db=await _idb();if(!db)return;return _idbLim(new Promise(function(res){try{var tx=db.transaction('kv','readwrite');tx.objectStore('kv').delete(k);tx.oncomplete=function(){res();};tx.onerror=tx.onabort=function(){res();};}catch(e){res();}}));}
function _fbRecentSince(){var n=new Date();return fmtDate(new Date(n.getFullYear(),n.getMonth()-1,1));}
function _rawDate(d){return d&&d.fields&&d.fields.date&&d.fields.date.stringValue||'';}
function _fbCacheKey(col){return 'dated|'+FB+'|'+col;}
async function _fbQueryDated(col){
  var since=_fbSince(),recent=_fbRecentSince(),day=fmtDate(new Date()),key=_fbCacheKey(col);
  var c=null;try{c=await _idbGet(key);}catch(e){}
  if(c&&c.day===day&&c.since===since&&c.recent===recent&&Array.isArray(c.old)){
    var fresh=await _fbRunDated(col,recent);
    return c.old.concat(fresh).map(_fbDoc);
  }
  var all=await _fbRunDated(col,since);
  try{await _idbSet(key,{day:day,since:since,recent:recent,old:all.filter(function(d){var x=_rawDate(d);return x&&x<recent;})});}catch(e){}
  return all.map(_fbDoc);
}
// أي تعديل على شهر قديم: نُسقط نسخة الجهاز ليُعاد جلبها كاملة في التحميل القادم
function _fbTouchDated(col,date){
  if(!FB_DATED[col])return;
  if(date&&date>=_fbRecentSince())return;
  _idbDel(_fbCacheKey(col));
}
// قوائم نادراً تتغير: تبقى 15 دقيقة قبل ما تنقرا من جديد
var FB_SLOW={formDefs:9e5,branchTransferLog:9e5,subTransferLog:9e5,waRecords:9e5,empIssues:9e5,warehouseSettings:9e5,labSettings:9e5};
// fbGet(col) — يعيد نسخة من القائمة (الكائنات نفسها مشتركة مع الكاش). {fresh:true} لتجاوز الكاش.
async function fbGet(col,opt){
  var c=_fbCache[col];
  var out=function(d){return col==='subEmployees'&&window.fxSplit?fxSplit(d):col==='tasks'&&window.tkSplit?tkSplit(d):d.slice();}; // اللي خرجوا نهائي يتفصلون (js/finalexit.js)
  if(c&&c.docs&&!(opt&&opt.fresh)&&Date.now()-c.t<(FB_SLOW[col]||FB_TTL))return out(c.docs);
  if(c&&c.p)return out(await c.p);
  var p=(col==='requests'&&_reqScoped()?_reqListScoped():window.ltHas&&ltHas(col)?ltGet(col).then(function(L){return L.map(_fbDoc);}):FB_DATED[col]?_fbQueryDated(col):_fbList(col)).then(function(docs){
    _fbCache[col]={t:Date.now(),docs:docs};return docs;
  },function(e){if(_fbCache[col])delete _fbCache[col].p;throw e;});
  _fbCache[col]=Object.assign({},c||{},{p:p});
  return out(await p);
}
function fbInvalidate(col){if(col)delete _fbCache[col];else _fbCache={};}
function _fbCacheDocs(col){var c=_fbCache[col];return c&&c.docs?c.docs:null;}
// رقم السجل يطلع من الجوال مرة وحدة: لو انقطع النت بعد ما وصل الطلب، الإعادة ترجع 409 (موجود) وما تتكرر.
// ولو فشلت كل المحاولات وضغط «حفظ» مرة ثانية لنفس الكلام، نستخدم نفس الرقم (10 دقايق)
var _addFail={};
function _addSig(col,data){return col+'|'+JSON.stringify(data).replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g,'');}
async function fbAdd(col,data){
  _fbTouchDated(col,data&&data.date);if(window.ltStamp)data=ltStamp(col,data);
  var sig=_addSig(col,data),pf=_addFail[sig],nid=pf&&Date.now()-pf.t<6e5?pf.id:_auId();
  var fs=toF(data),plain=function(){return _fbFetch(FB+'/'+col+'?key='+KEY+'&documentId='+nid,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:fs})});};
  var r;
  try{r=window.auSec&&auSec(col,'','create')?await auAdd(col,data,fs,plain,nid):await plain();} // سجل التعديلات (js/audit.js)
  catch(e){
    if(!e||e.status!==409){if(!e||!e.status||e.status>=429)_addFail[sig]={id:nid,t:Date.now()};throw e;}
    r={name:_auRoot()+'/'+col+'/'+nid,fields:fs,createTime:new Date().toISOString()}; // انحفظ من المحاولة الأولى
  }
  delete _addFail[sig];
  if(col==='employees')brDirLater();
  var docs=_fbCacheDocs(col);
  if(docs&&r&&r.name)docs.push(_fbDoc({name:r.name,fields:toF(data),createTime:r.createTime}));
  if(window.pushPing&&r&&r.name)pushPing(col,r.name.split('/').pop());
  return r;
}
async function fbUp(col,id,data){
  if(FB_DATED[col]){var _o=(_fbCacheDocs(col)||[]).find(function(d){return d.id===id;});_fbTouchDated(col,(_o&&_o.date)||'');if(data&&data.date)_fbTouchDated(col,data.date);}
  if(data&&FB_LOGS[col])for(var _t=0;;_t++){var _lg=await _fbLogs(col,id,data);if(!_lg)break;
    try{var _r=await fbTx([{col:col,id:id,data:_lg.data,raw:_lg.raw}]);if(window.pushPing)pushPing(col,id);return _r;}catch(e){if(_t>=2||!await fbRaced(e,col,id,_lg.raw))throw e;}}
  if(window.ltStamp)data=ltStamp(col,data);
  // updateMask لتحديث الحقول المرسلة فقط بدون حذف الباقي
  var fs=toF(data);
  var keys=Object.keys(fs);
  var url=FB+'/'+col+'/'+id+'?key='+KEY+(keys.length?'&'+keys.map(function(k){return 'updateMask.fieldPaths='+encodeURIComponent(k);}).join('&'):'');
  var plain=function(){return _fbFetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:fs})});};
  var r=window.auSec&&keys.length&&auSec(col,id,'update')?await auUp(col,id,data,fs,keys,plain):await plain();
  if(col==='employees')brDirLater();
  if(window.pushPing&&(!data||data.log||data.status))pushPing(col,id);
  var docs=_fbCacheDocs(col);
  if(docs){
    var fresh=_fbDoc({name:r.name||(col+'/'+id),fields:fs,createTime:r.createTime});
    var ex=docs.find(function(d){return d.id===id;});
    if(ex){Object.keys(fresh).forEach(function(k){if(k!=='id')ex[k]=fresh[k];});if(r.createTime)ex._createTime=r.createTime;}
    else docs.push(_fbDoc(r.name?r:{name:col+'/'+id,fields:fs}));
  }
  return r;
}
// كتابة وحدة أو أكثر سوا: يا تنحفظ كلها يا ولا وحدة.
// ws: تعديل {col,id,data,raw} (raw آخر نسخة شفناها، ولو غيّرها واحد ثاني قبلنا ترجع خطأ conflict)، أو إضافة {col,id,add}، أو حذف {col,id,del:1,raw}
async function fbTx(ws){
  var W=[],A=[],root=_auRoot();
  ws.forEach(function(w){
    var act=w.del?'delete':w.add?'create':'update',old=w.raw?_fbDoc(w.raw):null,data=w.del?{}:w.add||w.data,nm=root+'/'+w.col+'/'+w.id;
    if(!w.del&&window.ltStamp)data=ltStamp(w.col,data);
    if(w.del)W.push({delete:nm});
    else if(w.add)W.push({update:{name:nm,fields:toF(data)},currentDocument:{exists:false}});
    else{var fs=toF(data);W.push({update:{name:nm,fields:fs},updateMask:{fieldPaths:Object.keys(fs)},currentDocument:{updateTime:w.raw.updateTime}});}
    var en=window.auSec&&auSec(w.col,w.id,act)?auEntry(w.col,w.id,act,old||(w.del?{}:null),_fvPlain(data),false):null;
    if(en)A.push({update:{name:root+'/auditLog/'+_auId(),fields:toF(en)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]});
  });
  var r;try{r=await _fbFetch(FB+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:W.concat(A)})});}
  catch(e){if(e&&(e.status===409||(e.status===400&&/precondition|does not match/i.test(e.detail||''))))e.conflict=true;throw e;}
  ws.forEach(function(w){
    var c=_fbCache[w.col],docs=c&&c.docs;if(w.col==='employees')brDirLater();
    if(w.del){if(docs)c.docs=docs.filter(function(d){return d.id!==w.id;});if(window.ltDrop)ltDrop(w.col,w.id);return;}
    if(!docs)return;var n=_fbDoc({name:w.id,fields:toF(w.add||w.data)}),ex=docs.find(function(d){return d.id===w.id;});
    if(ex)Object.keys(n).forEach(function(k){if(k!=='id')ex[k]=n[k];});else if(w.add)docs.push(n);
  });
  return r;
}
// هل سبقنا جهاز ثاني؟ القواعد تنفحص قبل الشرط، فالسبق ممكن يجي 403 (السجل زاد). نتأكد من وقت آخر تعديل قبل ما نعيد
async function fbRaced(e,col,id,raw){
  if(e&&e.conflict)return true;if(!e||e.status!==403||!raw)return false;
  try{var n=await attRaw(col,id);return !!n&&n.updateTime!==raw.updateTime;}catch(_){return false;}
}
// قائمة تزيد بس: القديم من النسخة الخام بالحرف، والجديد بعده (نفس قاعدة keepL)
function fbKeep(raw,k,add){
  var v=raw&&raw.fields&&raw.fields[k]&&raw.fields[k].arrayValue&&raw.fields[k].arrayValue.values||[];
  return {__fv:{arrayValue:{values:v.concat((add||[]).map(toFVal))}}};
}
function _fvPlain(d){var o={};for(var k in d)o[k]=d[k]&&d[k].__fv?parseVal(d[k].__fv):d[k];return o;}
// السجل والتعليقات والعروض: نضيف سطورنا على آخر نسخة في الخادم، فما يضيع سطر كتبه غيرنا وما يتبدل حرف من القديم
var FB_LOGS={requests:['log','comments'],teamTasks:['log'],tasks:['log'],complaints:['log'],purchaseRequests:['log','quotes']};
function _logKey(x){return x&&typeof x==='object'?_safeStr([x.at,x.by,x.act,x.text,x.note,x.st,x.supplier,x.price].map(function(y){return y==null?'':String(y);}).join('|')):_safeStr(JSON.stringify(x));}
async function _fbLogs(col,id,data){
  var ks=(FB_LOGS[col]||[]).filter(function(k){return Array.isArray(data[k]);});if(!ks.length||data.createdAt)return null; // createdAt = سجل جديد
  var raw=null;try{raw=await attRaw(col,id);}catch(e){return null;}if(!raw||!raw.fields)return null;
  var cur=_fbDoc(raw),d=Object.assign({},data);
  ks.forEach(function(k){var old=Array.isArray(cur[k])?cur[k]:[],have={};old.forEach(function(x){have[_logKey(x)]=1;});d[k]=fbKeep(raw,k,data[k].filter(function(x){return !have[_logKey(x)];}));});
  return {data:d,raw:raw};
}
// يقرا آخر نسخة، ويحفظ التعديل عليها. لو واحد ثاني حفظ في نفس اللحظة يعيد مرتين. fn(الحالي) ترجّع البيانات الجديدة
async function fbEdit(col,id,fn){
  for(var i=0;;i++){
    var raw=await attRaw(col,id);if(!raw)throw new Error('السجل لم يعد موجوداً');
    var cur=_fbDoc(raw),data=fn(cur,raw);
    try{await fbTx([{col:col,id:id,data:data,raw:raw}]);return Object.assign(cur,_fvPlain(data));}catch(e){if(i>=2||!await fbRaced(e,col,id,raw))throw e;}
  }
}
async function fbDel(col,id){
  if(FB_DATED[col]){var _o=(_fbCacheDocs(col)||[]).find(function(d){return d.id===id;});_fbTouchDated(col,(_o&&_o.date)||'');}
  var plain=function(){return _fbFetch(FB+'/'+col+'/'+id+'?key='+KEY,{method:'DELETE'});};
  if(window.auSec&&auSec(col,id,'delete'))await auDel(col,id,plain);else await plain();
  if(col==='employees')brDirLater();if(window.ltDrop)ltDrop(col,id);
  var c=_fbCache[col];if(c&&c.docs)c.docs=c.docs.filter(function(d){return d.id!==id;});
}

// حماية XSS: كل نص قادم من Firestore تُستبدل فيه الرموز القادرة على كسر HTML/JS برموز مشابهة بصرياً.
// يعمل في كل السياقات (innerHTML، value="..."، onclick='...') ولا يغيّر شكل النص العربي.
var _SAFE_MAP={'<':'\u2039','>':'\u203A','"':'\u201D',"'":'\u2019','\\':'\u2216','`':'\u02CB'};
function _safeStr(x){return typeof x==='string'?x.replace(/[<>"'\\`]/g,function(c){return _SAFE_MAP[c];}):x;}
// للنصوص التي يُدخلها المستخدم وتُعرض قبل إعادة التحميل
// المسمى القديم المحفوظ في السجلات والمحادثات يظهر بالمسمى المعتمد. للعرض فقط، والمحفوظ ما يتغيّر
function gmName(x){return x==='المدير العام'?'الرئيس التنفيذي':x;}
function esc(x){return x==null?'':String(gmName(x)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function parseVal(v){
  if(!v)return '';
  if(v.stringValue!==undefined)return _safeStr(v.stringValue);
  if(v.integerValue!==undefined)return parseFloat(v.integerValue);
  if(v.doubleValue!==undefined)return parseFloat(v.doubleValue);
  if(v.booleanValue!==undefined)return v.booleanValue;
  if(v.timestampValue!==undefined)return v.timestampValue;
  if(v.nullValue!==undefined)return null;
  if(v.arrayValue)return(v.arrayValue.values||[]).map(function(x){return parseVal(x);});
  if(v.mapValue)return parseMap(v.mapValue);
  return '';
}
function parseDoc(doc){
  var f=doc.fields||{},o={};
  for(var k in f){o[k]=parseVal(f[k]);}
  return o;
}
function parseMap(mv){
  var o={},f=mv.fields||{};
  for(var k in f){o[k]=parseVal(f[k]);}
  return o;
}
// قيمة جاهزة من Firestore بالحرف (fbKeep): تنكتب زي ما هي، بدون تبديل علامات التنصيص
function toFVal(v){
  if(v&&v.__fv)return v.__fv;
  if(v===null||v===undefined)return{nullValue:null};
  if(typeof v==='string')return{stringValue:v};
  if(typeof v==='number'){
    // Firestore REST API: integerValue must be string, doubleValue for floats
    if(Number.isInteger(v))return{integerValue:String(v)};
    return{doubleValue:v};
  }
  if(typeof v==='boolean')return{booleanValue:v};
  if(Array.isArray(v))return{arrayValue:{values:v.map(function(x){return toFVal(x);})}};
  if(v&&typeof v==='object')return{mapValue:{fields:toF(v)}};
  return{stringValue:String(v||'')};
}
function toF(data){
  var o={};
  for(var k in data){o[k]=toFVal(data[k]);}
  return o;
}

async function loadEmpsOnly(cb){
  emps=await fbGet('employees');
  if(cb)cb();
}

// ── إعدادات عامة (appConfig/main) ──
var _appCfg={};
async function loadAppCfg(fresh){
  try{var d=await fbGet('appConfig',fresh?{fresh:true}:null);_appCfg=(d||[]).find(function(x){return x.id==='main';})||{};uxApply();}catch(e){}
  return _appCfg;
}
function reportWa(){return (_appCfg.reportWa||'').replace(/\D/g,'');}
function _waNorm(v){v=String(v||'').replace(/\D/g,'');if(/^05\d{8}$/.test(v))v='966'+v.slice(1);if(/^5\d{8}$/.test(v))v='966'+v;return v;}
async function saveReportWa(){
  var el=document.getElementById('set-wa'),btn=document.getElementById('set-wa-btn');
  var v=_waNorm(el.value);
  if(!/^\d{10,15}$/.test(v)){alert('المطلوب رقم جوال صحيح، مثل 05xxxxxxxx');return;}
  btn.disabled=true;
  await fbUp('appConfig','main',{reportWa:v,updatedAt:new Date().toISOString()});
  _appCfg.reportWa=v;el.value=v;btn.disabled=false;btn.textContent='✅ تم الحفظ';
  setTimeout(function(){btn.textContent='حفظ';},1500);
}

// القسم الإداري: بطاقات قسمه بس + القوائم والإعدادات، بدون بيانات الفروع (قواعد الأمان تمنعها عنه)
function _isAdmUser(){return curRole==='supervisor'&&!!curUser&&isAdminKind(curUser);}
// ── دليل الفروع (appConfig/branchDir) ──
// الفروع محفوظة داخل بطاقات المشرفين، والقسم الإداري (تسويق...) ما يقرا البطاقات، فكانت قوائم الفروع والمشرفين عنده فاضية.
// جهاز المدير العام يكتب نسخة مختصرة: اسم الفرع ومشرفه بس، بدون أي بيانات ثانية من البطاقة. تتحدّث لما يدخل أو يعدّل البطاقات.
// people: أصحاب الحسابات (الاسم والقسم بس)، يختار منهم محرّر التقويم مين تظهر عنده الفعالية.
// {branches:[{id,name,owner,oversight}], sups:[{id,name}], people:[{id,name,dept,head,sup,mgr}], updatedAt}
var _brDir=null,_brDirT=null;
async function brDirLoad(){try{_brDir=await attDoc('appConfig','branchDir');}catch(e){_brDir=null;}return _brDir;}
function brDirBuild(){
  return {branches:_reqAllBranches().map(function(b){return {id:b.id,name:b.name,owner:b.owner||'',oversight:b.oversight||''};}),
    sups:(emps||[]).filter(cmCanAssign).map(function(e){return {id:e.id,name:e.name||''};}),
    people:(emps||[]).filter(function(e){return !e.deleted;}).map(orgPerson)};
}
async function brDirSync(){
  if(curRole!=='super'||!emps.length)return;
  try{
    var d=brDirBuild(),old=await attDoc('appConfig','branchDir');
    if(old&&JSON.stringify([_brDirKey(old.branches),_brDirKey(old.sups),_brDirKey(old.people)])===JSON.stringify([_brDirKey(d.branches),_brDirKey(d.sups),_brDirKey(d.people)]))return;
    d.updatedAt=new Date().toISOString();await fbUp('appConfig','branchDir',d);
  }catch(e){console.warn('branchDir',e);}
}
// مقارنة ما تتأثر بترتيب الحقول
function _brDirKey(l){return (l||[]).map(function(x){return [x.id,x.name,x.owner||'',x.oversight||'',x.dept||'',!!x.head,!!x.sup,x.mgr||''];});}
// بعد أي تعديل على بطاقة: ننتظر شوي لين تخلص العملية (نقل فرع = تعديل بطاقتين)
function brDirLater(){if(curRole!=='super')return;clearTimeout(_brDirT);_brDirT=setTimeout(async function(){try{emps=await fbGet('employees',{fresh:true});}catch(e){return;}brDirSync();},2500);}
async function loadAdminKindAll(){
  await Promise.all([loadAppCfg(),loadLists(),brDirLoad()]);
  var dp=userTypeOf(curUser).id,mine=[];
  try{mine=await opsQuery('employees',[['userType','EQUAL',dp]]);}catch(e){console.warn('dept emps',e);}
  if(!mine.some(function(e){return e.id===curUser.id;}))mine.push(curUser);
  emps=mine;subs=[];
  var fresh=emps.find(function(e){return e.id===curUser.id;});if(fresh)curUser=fresh;
  renderSupHome();
  loadReqBadge();
}
// تقارير المستودع للحسابات والرئيس التنفيذي بس (accOn في firestore.rules). المشرف ما يطلبها، ونسختها القديمة تنمسح من جهازه
function whLoad(col){if(curRole==='super')return fbGet(col);if(window.ltHas&&ltHas(col))_idbDel(_ltKey(col)).catch(function(){});return Promise.resolve([]);}
async function loadAll(){
  var _cf=loadAppCfg().then(function(){if(curRole==='super'&&_appCfg.ui)buildHome();});await Promise.all([_cf,loadLists()]);
  var results=await Promise.all([
    fbGet('employees'),
    fbGet('subEmployees'),
    fbGet('visits2'),
    fbGet('dailyReports'),
    fbGet('empEvals'),
    fbGet('branchEvals'),
    whLoad('warehouseEvals'),
    whLoad('warehouseSettings'),
    fbGet('housingEvals'),
    tkFetch(),
    fbGet('waRecords'),
    fbGet('empIssues'),
    fbGet('branchTransferLog'),
    fbGet('subTransferLog'),
    fbGet('formDefs'),
    fbGet('customEvals')
  ]);
  emps=results[0];
  subs=results[1];
  visitsList=results[2];
  visitsLoaded=true;
  window._dailyTasks=results[9]||[];_tasks=window._dailyTasks;
  _waRecords=results[10]||[];
  _issues=results[11]||[];
  // Load daily reports
  dailyReports={};
  results[3].forEach(function(d){
    var k=d.empId+'_'+d.date+'_'+(d.isReport?'rpt':(d.branchIdx!==undefined?d.branchIdx:'x'));
    dailyReports[k]=d;
  });
  // Load emp evals
  window._empEvals=results[4]||[];
  window._branchEvals=results[5]||[];
  window._warehouseEvals=results[6]||[];
  var ws=results[7]||[];
  if(ws.length)window._warehouseSettings=ws[0];
  else if(!window._warehouseSettings)window._warehouseSettings={supId:'',evalCount:1};
  window._housingEvals=results[8]||[];
  window._branchTransferLog=results[12]||[];
  window._subTransferLog=results[13]||[];
  window._formDefs={};(results[14]||[]).forEach(function(d){window._formDefs[d.id]=d;});
  window._customEvals=results[15]||[];
  await loadExemptions();
  
  await initBranchData();
  
  if(curUser&&curUser.id){
    var fresh=emps.find(function(e){return e.id===curUser.id;});
    if(fresh)curUser=fresh;
  }
  
  if(curRole==='super'){
    brDirSync();evViewSync(window._branchEvals);
    renderEmps(); renderSubs(); renderReview();
  } else if(curRole==='supervisor'){
    renderSupHome();
  }
  loadLicenseBadge();
  reqAutoRenewals().then(loadReqBadge,loadReqBadge);
}
// ── MODAL ──
function showM(html){
  var ov=document.getElementById('ov');
  if(!ov){ov=document.createElement('div');ov.id='ov';ov.className='ov';document.body.appendChild(ov);}
  ov.innerHTML='<div class="sheet">'+html+'</div>';
  ov.style.display='flex';
}
function closeM(){var ov=document.getElementById('ov');if(ov)ov.style.display='none';if(window.opsRecStop)opsRecStop();setTimeout(_refreshSettingsIfOpen,0);}
