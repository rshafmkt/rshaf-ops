// ══ كلمة السر الأولى ══ كلمة مؤقتة من بيانات الموظف، وتتغيّر إجبارياً عند أول دخول (قرار الإدارة 2 يناير 2027).
// 1) الرئيس التنفيذي: «بيانات الموظفين» ← «كلمات السر الأولى»: ينشئ الدخول لكل من ليس له كلمة سر، لكل الفروع أو لفرع واحد.
//    تُقرأ في متصفحه فقط، ولا تظهر في الشاشة ولا في السجل ولا في الرسالة.
//    من له كلمة سر لا يتغيّر عليه شيء. والإعادة بعد انقطاع تكمل الباقي فقط.
// 2) صاحب الحساب: من دخل بالكلمة المؤقتة لا يفتح له شيء قبل أن يكتب كلمة جديدة (fpDue ثم fpForm)، بدون حقل جديد في القاعدة.
var FP={list:[],br:'',busy:false,msg:'',next:null,iq:''};
var FP_T={ok:['جاهز','ok'],done:['تم الإنشاء','ok'],has:['لديه كلمة سر','neutral'],none:['بياناته ناقصة','warn'],bad:['بياناته غير صحيحة','bad'],dup:['له بطاقتان','bad'],off:['الحضور موقوف من «ضبط»','neutral'],used:['له حساب آخر','bad']};
function fpIq(d){var f=siIqField();return f&&d&&d.vals?siDig(d.vals[f]||''):'';}

// ── 1) الإنشاء ──
// cards: من siLoad. يرجّع [{pid,name,o,emp,br,iq,st}]
function fpPlan(cards,docs,day){
  var L=cards.filter(function(c){return !c.o.deleted&&!bzGone(c.o,day);}).map(function(c){
    var emp=c.col==='employees',a=c.o.att||{},b=emp?{name:''}:bzOf(c.o),iq=fpIq(docs[c.pid]);
    return {pid:c.pid,name:c.name,o:c.o,emp:emp,br:emp?'الأقسام والمشرفون':c.o.isLabEmp?'المعمل':b.name||'بدون فرع',iq:iq,
      st:(emp?c.o.authUid:a.uid)?'has':!emp&&a.enabled===false&&a.branchName?'off':!iq?'none':/^[12]\d{9}$/.test(iq)?'ok':'bad'};
  });
  var n=Object.create(null);L.forEach(function(x){if(x.iq)n[x.iq]=(n[x.iq]||0)+1;});
  L.forEach(function(x){if(x.st==='ok'&&n[x.iq]>1)x.st='dup';});
  return L.sort(function(a,b){return a.br.localeCompare(b.br,'ar')||a.name.localeCompare(b.name,'ar');});
}
// إعدادات حضور موظف الفرع: الدخول لا يعمل بدونها. الموجودة تبقى، والناقصة من فرعه المسجّل وبدون وقت دوام (لا تأخير ولا غياب حتى يُضبط)
function fpAtt(s){
  var a=s.att||{};if(a.enabled)return a;
  var b=bzOf(s),d=b.bid===BZ_DRV;
  return Object.assign({},a,{enabled:true,branchId:d?'':b.bid,branchName:b.name,start:a.start||'',end:a.end||'',off:a.off||[]});
}
// حساب الدخول للرقم. لو الحساب موجود وليس له صلاحية (انقطع الحفظ بعد إنشائه) نكمله، ولو هو لشخص آخر يرجع ''
async function fpUid(x){
  try{return await pcAccount(x.iq);}catch(e){if(!e||!e.pc)throw e;}
  var j;try{j=await _idt('accounts:signInWithPassword',{email:await pinEmail(x.iq),password:_pinPw(x.iq),returnSecureToken:true});}catch(e){if(_isBadLogin(e))return '';throw e;}
  var r=await attDoc('roles',j.localId);
  return !r||(x.emp?r.role==='supervisor'&&r.empId===x.o.id:r.role==='staff'&&r.subId===x.o.id)?j.localId:'';
}
// شخص واحد. البطاقة تُقرأ من جديد: لو صارت له كلمة سر أو خرج أثناء العمل لا نلمسه
async function fpOne(x){
  var o=await attDoc(x.emp?'employees':'subEmployees',x.o.id);
  if(!o||o.deleted||bzGone(o,bizDate())){x.st='gone';return;}
  if(x.emp?o.authUid:o.att&&o.att.uid){x.st='has';return;}
  var uid=await fpUid(x);if(!uid){x.st='used';return;}
  window._pcWho=x.name;
  try{if(x.emp)await pcLinkEmp(o,uid);else await pcLinkSub(Object.assign({},o,{att:fpAtt(o)}),uid);}finally{window._pcWho='';}
  x.st='done';x.iq='';
}
async function fpOpen(){
  if(!siCan()||FP.busy)return;FP.msg='';FP.br='';FP.list=[];
  PF.body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{await siLoad();FP.list=fpPlan(SI.cards,SI.docs,bizDate());}catch(e){FP.msg=UI.note('تعذّر التحميل: '+esc(e&&e.message||''),'bad');}
  fpRender();
}
function fpBack(){if(FP.busy)return;FP.list=[];SI.docs={};SI.cards=[];pfInit(PF.body);}
function fpIn(){return FP.list.filter(function(x){return x.st!=='gone'&&(!FP.br||x.br===FP.br);});}
function fpRender(){
  var b=PF.body;if(!b)return;
  var L=fpIn(),n=function(s){return L.filter(function(x){return x.st===s;}).length;},ok=n('ok'),brs=FP.list.map(function(x){return x.br;}).filter(function(v,i,a){return a.indexOf(v)===i;});
  b.innerHTML='<div class="mb-10">'+UI.btn({label:'رجوع إلى القائمة',variant:'ghost',small:true,onclick:'fpBack()'})+'</div><b class="fs-16">كلمات السر الأولى</b>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-10 mt-4">كلمة السر الأولى مؤقتة، وتُؤخذ من بيانات الموظف ولا تظهر هنا. عند أول دخول يطلب النظام كلمة جديدة، ولا يفتح شيء قبلها. من لديه كلمة سر لا يتغيّر عليه شيء. ويُفعَّل حضور موظف الفرع مع الدخول، بدون احتساب تأخير أو غياب حتى يُضبط وقت دوامه.</div>'+
    (brs.length>1?'<label class="flbl" for="fp-br">الفرع</label><select class="finp" id="fp-br" onchange="FP.br=this.value;fpRender()"><option value="">كل الموظفين</option>'+brs.map(function(v){return '<option value="'+UI.attr(v)+'"'+(v===FP.br?' selected':'')+'>'+esc(v)+'</option>';}).join('')+'</select>':'')+
    '<div id="fp-msg" aria-live="polite">'+FP.msg+'</div>'+
    (ok?UI.btn({label:'إنشاء كلمة السر لـ '+arC(ok,'موظف'),icon:'lock',block:true,onclick:'fpRun()'}):'')+
    (n('none')?'<div class="mt-8">'+UI.note('بياناته ناقصة: '+n('none')+'. تُستكمل من «رفع ملف الموظفين من Excel».','warn')+'</div>':'')+
    (n('dup')+n('used')?'<div class="mt-8">'+UI.note('لكل شخص دخول واحد. تُكتب كلمة سر مختلفة للبطاقة الثانية من زر «كلمة السر» في القائمة، أو تبقى بدون دخول.','warn')+'</div>':'')+
    '<div class="mt-10">'+L.map(function(x){var t=FP_T[x.st];return '<div class="card mb-8 list-row"><div class="flex-1 minw-0"><b class="fs-14">'+esc(x.name)+'</b><div class="fs-12 c-text-2 mt-2">'+esc(x.br)+'</div></div>'+UI.chip(t[0],t[1])+'</div>';}).join('')+'</div>';
}
async function fpRun(){
  if(!siCan()||FP.busy)return;
  var L=fpIn().filter(function(x){return x.st==='ok';}),n=0;if(!L.length||!confirm('إنشاء كلمة السر الأولى لـ '+arC(L.length,'موظف')+(FP.br?' في «'+FP.br+'»':'')+'؟'))return;
  FP.busy=true;
  try{
    for(var i=0;i<L.length;i++){
      var m=document.getElementById('fp-msg');if(m)m.innerHTML='<div class="load-st">جارٍ الإنشاء '+(i+1)+' من '+L.length+'</div>';
      await fpOne(L[i]);if(L[i].st==='done')n++;
    }
    FP.msg=UI.note('تم إنشاء كلمة السر لـ '+n+' من '+L.length+'.','ok');
  }catch(e){FP.msg=UI.note('تم إنشاء '+n+' من '+L.length+' ثم توقف: '+(/TOO_MANY/.test(e&&e.code||'')?'وصل عدد المحاولات إلى الحد الأعلى. يمكن الإكمال بعد ساعة':esc(e&&e.message||''))+'. الضغط على الزر مرة أخرى يكمل الباقي فقط.','bad');}
  FP.busy=false;
  if(n){
    _tm.msg='السلام عليكم 👋\nتم تفعيل حسابك في نظام رشف:\n'+TM_URL+'\nكلمة السر الأولى يبلغك بها مشرفك.\nعند أول دخول يطلب النظام كلمة سر جديدة خاصة بك، وتُمنع مشاركتها.\nيجب الدخول وتغييرها اليوم.\nيُمنع إرسال كلمة السر عبر الواتساب.';
    FP.msg+='<div class="card fs-13 lh-1_7 mt-8" style="white-space:pre-wrap">'+esc(_tm.msg)+'</div><div class="mt-8 mb-10"><button class="fok w-100p" id="tm-cp" onclick="tmCopy()">نسخ الرسالة للموظفين</button></div>';
  }
  fpRender();
}

// ── 2) أول دخول ──
function _fpMail(){try{return JSON.parse(new TextDecoder().decode(attUnB64(_auth.idToken.split('.')[1]))).email||'';}catch(e){return '';}}
// دخل بالكلمة المؤقتة؟ لو تعذّرت القراءة لا نمنعه من الدخول، ويُطلب منه في الدخول القادم
async function fpDue(who){
  FP.iq='';
  try{
    var r=await Promise.all([loadLists(),attDoc('empProfiles',who)]),iq=fpIq(r[1]);
    if(iq.length!==PC_LEN||(await pinEmail(iq)).toLowerCase()!==_fpMail().toLowerCase())return false;
    FP.iq=iq;return true;
  }catch(e){return false;}
}
function fpForm(next){
  FP.next=next;
  var g=document.getElementById('pg-fp');
  if(!g){g=document.createElement('div');g.id='pg-fp';g.className='pg';document.getElementById('pg-login').parentNode.appendChild(g);}
  g.innerHTML='<div class="topbar"><div class="tb-brand"><div class="tb-mark"><img src="icons/mark-white.png" alt="" width="24" height="14"/></div><div><div class="tbtitle">'+L('كلمة سر جديدة','New passcode')+'</div></div></div><div class="d-flex ai-center gap-9"><button type="button" class="xbtn lang-btn" onclick="rsToggleLang();fpForm(FP.next)">'+(rsEn()?'عربي':'English')+'</button><span class="xbtn" role="button" tabindex="0" onclick="fpOut()">'+L('خروج','Log out')+'</span></div></div>'+
    '<div class="body"><div class="card"><b class="fs-16">'+L('يجب اختيار كلمة سر خاصة بك','Choose your own passcode')+'</b>'+
    '<div class="fs-13 c-text-2 lh-1_7 mb-12 mt-4">'+L('كلمة السر الأولى مؤقتة. الكلمة الجديدة 10 أرقام، وتتوقف الأولى بعد الحفظ. يجب حفظها في مكان آمن وعدم مشاركتها.','Your first passcode is temporary. Choose a new one with 10 digits. The first one stops working after you save. Keep it safe and do not share it.')+'</div>'+
    pcField('fp-new',{label:L('كلمة السر الجديدة','New passcode'),phones:[FP.iq,(curUser||curStaff||{}).phone]})+
    '<div id="fp-err" class="fs-13 c-bad mb-8" role="alert"></div><button class="fok w-100p" id="fp-ok" onclick="fpSave()">'+L('حفظ ومتابعة','Save and continue')+'</button></div></div>';
  go('pg-fp');
}
function fpClear(){FP.iq='';FP.next=null;var g=document.getElementById('pg-fp');if(g)g.innerHTML='';}
function fpOut(){fpClear();doLogout();}
async function fpSave(){
  var r=pcRead('fp-new'),e=document.getElementById('fp-err'),b=document.getElementById('fp-ok'),cur=FP.iq,next=FP.next;if(!cur||!next||b.disabled)return;
  e.textContent=r.err?(r.pin===cur?L('يجب اختيار رقم مختلف عن الكلمة الأولى','Choose a number different from the first passcode'):r.err):r.pin?'':L('كلمة السر الجديدة مطلوبة','Type the new passcode');
  if(e.textContent)return;
  b.disabled=true;
  try{await _pcSwap(cur,r.pin);}
  catch(x){b.disabled=false;e.textContent=x&&x.pc?x.message:L('لم يكتمل الحفظ. الرجاء المحاولة مرة أخرى. إذا تكرر ذلك: خروج، ثم الدخول بالكلمة الجديدة.','Not finished. Try again. If it happens again, log out and sign in with the new passcode.');return;}
  fpClear();next();if(window.blOffer)setTimeout(blOffer,400);
}
