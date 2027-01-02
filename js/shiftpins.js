// ══ كلمات جديدة لكل الشفتات القديمة مرة واحدة ══
// الشفت اللي كلمته مو في shiftPin10 ما تفتح له قواعد الأمان شاشة الفرع (isBranch في firestore.rules).
// هنا ينعمل لكل شفت منها كلمة عشوائية من 10 أرقام (tmPin)، وتطلع مرة واحدة للمدير العام ينسخها ويسلّمها.
// الكلمة ما تنحفظ في أي مكان ولا تنكتب في السجل. ولا يُحذف شفت ولا فرع ولا سجل: يتغيّر حساب الدخول بس، والقديم يتوقف.
var _sp={rows:[],txt:''};
// الشفتات اللي كلمتها قديمة، بترتيب الفروع والشفتات
function spOld(){
  var sa=(_appCfg&&_appCfg.shiftAuth)||{},p10=(_appCfg&&_appCfg.shiftPin10)||{},out=[];
  opsAllBranches().forEach(function(b){var m=sa[b.id]||{};opsShifts().forEach(function(x){if(m[x.id]&&!p10[m[x.id]])out.push({id:b.id,name:b.name,shift:x.id,shiftName:x.name||''});});});
  return out;
}
function spBtn(){
  if(curRole!=='super')return '';
  var n=spOld().length;if(!n)return '';
  return '<div class="mb-12">'+UI.btn({label:'توليد كلمات جديدة لكل الشفتات القديمة ('+n+')',icon:'lock',block:true,onclick:'spOpen()'})+'</div>';
}
function spOpen(){
  var L0=spOld();if(!L0.length||curRole!=='super')return;
  showM('<div class="shtitle">كلمات جديدة لـ'+L0.length+' شفت</div>'+
    '<div class="fs-13 lh-1_7 mb-10">تُولَّد لكل شفت كلمة عشوائية من 10 أرقام. لا يُحذف أي شفت أو فرع أو سجل، ويتغيّر حساب الدخول فقط.</div>'+
    UI.note('تتوقف الكلمة القديمة لكل شفت فوراً، فيُفضَّل التوليد بعد انتهاء الدوام، وتسليم الكلمات قبل الدوام القادم.','warn','alert')+
    '<div id="sp-st" class="fs-13 c-text-2 mt-8" role="status"></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="spRun()">توليد الكلمات</button></div>');
}
// كلمة جديدة لشفت واحد. لو الرقم العشوائي له حساب من قبل (نادر جداً) نجرّب رقم ثاني
async function spOne(x){
  for(var n=0;;n++){
    var pin=tmPin();
    try{await opsSetBranchPin({id:x.id,name:x.name,shift:x.shift},pin);return pin;}
    catch(e){if(!(e&&e.pc&&e.message===PC_NO)||n>=2)throw e;}
  }
}
async function spRun(){
  var L0=spOld(),st=document.getElementById('sp-st'),b=document.getElementById('fok'),ok=[],bad=[];
  if(!L0.length||curRole!=='super')return;
  if(b)b.disabled=true;
  for(var i=0;i<L0.length;i++){
    var x=L0[i];if(st)st.textContent='جارٍ التوليد: '+(i+1)+' من '+L0.length;
    window._pcWho=x.name+(x.shiftName?' '+x.shiftName:'');
    try{ok.push({x:x,pin:await spOne(x)});}catch(e){bad.push({x:x,err:(e&&e.message)||''});}
    finally{window._pcWho='';}
  }
  spShow(ok,bad);
}
function spName(x){return x.name+(x.shiftName?' · '+x.shiftName:'');}
function spShow(ok,bad){
  _sp.txt=ok.map(function(r){return spName(r.x)+': '+r.pin;}).join('\n');
  showM('<div class="shtitle">الكلمات الجديدة ('+ok.length+')</div>'+
    UI.note('لا تظهر مرة أخرى. يجب نسخها الآن، وتسليم كل كلمة لشفتها على الخاص فقط.','warn','alert')+
    (ok.length?'<div class="card mt-8">'+ok.map(function(r){return '<div class="ops-row cur-default"><span class="flex-1">'+esc(spName(r.x))+'</span><b class="ff-monospace dir-ltr ls-3">'+r.pin+'</b></div>';}).join('')+'</div>':'')+
    (bad.length?UI.note('لم تتغيّر كلمة '+bad.length+' شفت، وبقيت القديمة: '+bad.map(function(r){return esc(spName(r.x));}).join('، ')+'. يمكن المحاولة مرة أخرى.','bad','alert'):'')+
    '<div class="fbrow"><button class="fcancel" onclick="spClose()">تم</button>'+(ok.length?'<button class="fok" id="sp-cp" onclick="spCopy()">نسخ الكل</button>':'')+'</div>');
}
async function spCopy(){
  var b=document.getElementById('sp-cp');
  try{await navigator.clipboard.writeText(_sp.txt);if(b)b.textContent='تم النسخ';}catch(e){if(b)b.textContent='يجب النسخ من القائمة';}
}
function spClose(){_sp.txt='';closeM();if(window.renderOpsAdmin)renderOpsAdmin();}
