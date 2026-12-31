// ══ رصيد الإجازات ══
// empProfiles/{رقمه في الحضور}.lv = {start, annual, used0, asOf, adj:[{id,d,why,by,at}]}
//   نفس سجل بياناته الشخصية: يقراه هو ومديره المباشر والمدير العام بس. يكتبه المدير العام، ومديره المباشر (lbW في firestore.rules، من نسخة 83).
//   start تاريخ المباشرة، annual الرصيد السنوي، used0 أيام استخدمها قبل ما نبدأ نحسب، وasOf آخر يوم داخل في used0.
//   adj كل زيادة أو خصم: كم يوم، وليش، ومين، ومتى. وhist كل تعديل بيانات: مين ومتى والقيم قبل وبعد. الاثنين ما ينمسحون.
// المتاح الحين = السنوي ÷ 12 × الأشهر المكتملة من المباشرة − المستخدم + التعديلات. الطلب بأيام كاملة، فالكسر ينتظر الشهر الجاي.
// المستخدم من سجل الإجازات نفسه (leaves في البطاقة، js/employees.js و js/att.js)، مو من سجل ثاني.
// شغّال من نسخة 79، وقواعده pfLv (firestore.rules) منشورة 28 ديسمبر 2026.
var LB_ON=true;
var LB={docs:{},no:{},q:''},LB_DEF={annual:21,long:30,type:'annual'};
function lbCfg(){return Object.assign({},LB_DEF,(typeof _appCfg!=='undefined'&&_appCfg&&_appCfg.lvBal)||{});}
function lbN(n){n=Math.round(n*100)/100;return (n<0?'−':'')+String(Math.abs(n));}
// الأشهر المكتملة. مباشرة يوم 31 يكتمل شهرها آخر يوم في الشهر القصير
function lbMonths(s,t){
  if(!s||t<s)return 0;
  var a=s.split('-').map(Number),b=t.split('-').map(Number),last=new Date(Date.UTC(b[0],b[1],0)).getUTCDate();
  return Math.max(0,(b[0]-a[0])*12+b[1]-a[1]-(b[2]<Math.min(a[2],last)?1:0));
}
// leaves: إجازاته في البطاقة. reqs: طلباته، عشان نعرف نوع الإجازة لو ما انكتب. اللي بدون نوع تنحسب من السنوي
function lbUsed(lv,leaves,reqs,type,today){
  var days={},n=0,next=0;
  (leaves||[]).forEach(function(l){
    if(!l||!l.start||!l.end)return;
    var r=l.type?null:(reqs||[]).find(function(x){return x.status==='approved'&&x.type&&(x.id===l.reqId||(x.from<=l.start&&x.to>=l.start));});
    if((l.type||(r&&r.type)||type)!==type)return;
    for(var d=l.start,i=0;d<=l.end&&i<400;d=opsAddDays(d,1),i++)if(d>=lv.start&&(!lv.asOf||d>lv.asOf))days[d]=1;
  });
  Object.keys(days).forEach(function(d){n++;if(d>today)next++;});
  return {n:n,next:next};
}
function lbCalc(lv,leaves,reqs,today){
  if(!lv||!lv.start)return null;
  var cfg=lbCfg(),y=lv.annual===0||lv.annual?+lv.annual:+cfg.annual,m=lbMonths(lv.start,today),u=lbUsed(lv,leaves,reqs,cfg.type,today),adj=(lv.adj||[]).reduce(function(a,x){return a+(+x.d||0);},0);
  // بعد خمس سنوات مكتملة يصير الرصيد 30 يوم في السنة، واللي قبلها يبقى على رصيده. واللي رصيده صفر أو أكثر من 30 ما يتغير
  var y2=y>0&&cfg.long>y?+cfg.long:y,m5=Math.min(m,60);
  var earned=(y*m5+y2*(m-m5))/12,used=(+lv.used0||0)+u.n,left=Math.round((earned-used+adj)*100)/100;
  return {start:lv.start,annual:m>=60?y2:y,months:m,earned:earned,used:used,next:u.next,adj:adj,left:left,ok:Math.max(0,Math.floor(left+1e-9))};
}
function lbSubLeaves(s){var o=s&&s.emp?s.emp:s;return typeof subLeaves==='function'?(Array.isArray(o&&o.leaves)?o.leaves:[]).concat(subLeaves(Object.assign({},o,{leaves:[]}))):(o&&o.leaves)||[];}
function lbRow(k,v,b){return '<div class="d-flex jc-space-between gap-8 p-9-0 bdt-1-solid-border fs-13"><span class="c-text-2">'+k+'</span><'+(b?'b':'span')+'>'+v+'</'+(b?'b':'span')+'></div>';}
function lbHtml(c){
  var D=function(n){return L(arC(n,'يوم'),lbN(n)+' days');};
  return '<div class="d-flex jc-space-between ai-center gap-8 mb-6"><b class="fs-14">'+L('المتاح لك حالياً','You can use now')+'</b><b class="fs-18 '+(c.ok?'c-ok':'c-warn')+'">'+D(c.ok)+'</b></div>'+
    lbRow(L('تاريخ المباشرة','Start date'),'<span dir="ltr">'+esc(c.start)+'</span>')+lbRow(L('الرصيد السنوي','Yearly balance'),D(c.annual))+
    lbRow(L('رصيدك المتجمّع حتى اليوم','Earned so far')+' ('+L('الأشهر المكتملة: ','full months: ')+c.months+')',D(c.earned))+lbRow(L('المستخدم','Used')+(c.next?' ('+L('منها قادمة ','upcoming ')+c.next+')':''),D(c.used))+
    (c.adj?lbRow(L('تعديل من المدير','Adjusted by manager'),(c.adj>0?'+':'')+D(c.adj)):'')+lbRow(L('المتبقي','Remaining'),D(c.left),true);
}
// ── الموظف: رصيده هو ──
// بدون تاريخ مباشرة: s._lbNo = أيام إجازته المسجّلة هالسنة، والكرت يطلع ويقول وش الناقص ومين يكتبه (lbMineHtml)
async function lbMine(s,reqs){
  s._lb=null;s._lbNo=null;s._lbErr=false;if(!LB_ON)return null;
  try{
    var d=await attDoc('empProfiles',s.subId),y=opsNow().date.slice(0,4);
    var em=String(s.subId).indexOf('emp_')===0,c=null;try{c=await attDoc(em?'employees':'subEmployees',em?s.subId.slice(4):s.subId);}catch(e){}
    var lv=c?lbSubLeaves(c):(reqs||[]).filter(function(x){return x.status==='approved';}).map(function(x){return {start:x.from,end:x.to,type:x.type};});
    s._lb=lbCalc(d&&d.lv,lv,reqs,opsNow().date);
    if(!s._lb)s._lbNo=lbUsed({start:y+'-01-01'},lv,reqs,lbCfg().type,opsNow().date).n;
  }catch(e){s._lbErr=true;}
  return s._lb;
}
// كرت رصيده يطلع دايم
function lbMineHtml(s){
  if(!LB_ON)return '';var t='<div class="sechd">'+L('رصيد إجازاتي','My leave balance')+'</div><div class="card mb-8">';
  if(s._lb)return t+lbHtml(s._lb)+'</div>';
  if(s._lbErr)return t+'<div class="fs-13 c-text-2">'+L('تعذّر تحميل الرصيد. الرجاء تحديث الصفحة والمحاولة مرة أخرى.','Could not load your balance. Refresh and try again.')+'</div></div>';
  var w='<span class="c-text-3">'+L('يُحسب بعد التاريخ','After the date is set')+'</span>';
  return t+lbRow(L('تاريخ المباشرة','Start date'),'<span class="c-warn">'+L('غير مسجل بعد','Not written yet')+'</span>',true).replace('bdt-1-solid-border ','')+lbRow(L('المستحق حتى اليوم','Earned so far'),w)+lbRow(L('المستخدم هذه السنة (المسجّل في النظام)','Used this year (recorded here)'),L(arC(s._lbNo||0,'يوم'),lbN(s._lbNo||0)+' days'))+lbRow(L('المتبقي','Remaining'),w)+lbRow(L('المتاح لك حالياً','You can use now'),w)+
    '<div class="fs-12 c-text-2 lh-1_7 mt-6">'+L('يسجل مديرك أو الرئيس التنفيذي تاريخ المباشرة، ويظهر الرصيد هنا تلقائياً بعد تسجيله.','Your manager writes your start date. Your balance shows here as soon as it is written.')+'</div></div>';
}
// ── المدير: تبويب «الأرصدة» في الحضور والإجازات ──
// المدير العام يعدّل للكل، وكل مدير يشوف ويعدّل اللي تحته بس، وما يعدّل رصيده هو
function lbCanSee(){return LB_ON&&(curRole==='super'||(curRole==='supervisor'&&(!attAll()||laPeople().length>0)));}
// اللي ما ينقرا رصيده (مديره المباشر غيرك، أو تعذّر التحميل) ما ينعدّل: LB.no
function lbCan(s){return !!s&&LB_ON&&(curRole==='super'||(curRole==='supervisor'&&laMine(s)&&!LB.no[s.id]));}
async function lbLoad(list){
  LB.docs={};LB.no={};
  if(curRole==='super')(await fbGet('empProfiles',{fresh:true})).forEach(function(d){LB.docs[d.id]=d;});
  else await Promise.all(list.map(async function(s){try{var d=await attDoc('empProfiles',s.id);if(d)LB.docs[s.id]=d;}catch(e){LB.no[s.id]=1;}}));
}
// نسخة يومية من الأرصدة بس في lvBak/p0، p1... مع أول دخول للمدير العام في اليوم، عشان تدخل النسخة الاحتياطية الأسبوعية.
// البيانات الشخصية (vals) ما تنكتب هنا أبداً. لو ما دخل المدير العام، التعديلات نفسها في سجل التعديلات. الاسترجاع: tools/restore.mjs
var LB_BAK_N=100;
function lbBakParts(docs,at){
  var L=docs.filter(function(d){return d.lv;}).map(function(d){return {id:d.id,name:d.name||'',lv:d.lv};}),G=[[]],sz=0;
  // المستند حده 1 ميجا: نقسم بالحجم كمان، لأن سجل التعديلات يكبر
  L.forEach(function(x){var b=new TextEncoder().encode(JSON.stringify(x)).length;if(G[G.length-1].length&&(G[G.length-1].length>=LB_BAK_N||sz+b>7e5)){G.push([]);sz=0;}G[G.length-1].push(x);sz+=b;});
  return G.map(function(g,i){return {at:at,part:i,of:G.length,data:JSON.stringify(g)};});
}
async function lbBak(){
  if(!LB_ON||curRole!=='super')return 0;
  var d=opsNow().date;
  try{
    try{if(localStorage.getItem('lvBak')===d)return 0;}catch(e){}
    var was=await attDoc('lvBak','p0');if(!was||was.at!==d){
      var P=lbBakParts(await fbGet('empProfiles',{fresh:true}),d);
      // p0 آخر وحدة: تاريخها ما يتغير إلا لما تكتمل الباقي
      for(var i=P.length-1;i>=0;i--)await fbUp('lvBak','p'+i,P[i]);
    }
    try{localStorage.setItem('lvBak',d);}catch(e){}
    return 1;
  }catch(e){console.warn('lvBak',e);return 0;}
}
function lbOf(s){var d=LB.docs[s.id];return d&&d.lv?lbCalc(d.lv,lbSubLeaves(s),(_att.leaves||[]).filter(function(x){return x.subId===s.id;}),opsNow().date):null;}
async function lbRender(){
  var el=document.getElementById('att-tab');el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';LB.list=attScopeSubs().filter(attAll()&&curRole!=='super'?laMine:function(s){return !attIsSelf(s);});
  try{await lbLoad(LB.list);}catch(e){el.innerHTML='<div class="empty-st">تعذّر التحميل</div>';return;}
  var sup=curRole==='super',no=LB.list.filter(function(s){return !lbOf(s)&&lbCan(s);}).length;
  el.innerHTML='<div class="fs-12 c-text-2 lh-1_7 mb-10">يتجمّع الرصيد عن كل شهر مكتمل من تاريخ المباشرة. يظهر لكل موظف رصيده فقط'+(sup?'.':'، ولك الاطلاع والتعديل على التابعين لك.')+'</div>'+
    (sup||no?'<div class="d-grid '+(sup?'cols-1fr-1fr ':'')+'gap-8 mb-10">'+UI.btn({label:'تعبئة سريعة'+(no?' ('+no+')':''),icon:'edit',onclick:'lbQuick()'})+(sup?UI.btn({label:'الإعدادات',icon:'settings',variant:'soft',onclick:'lbCfgForm()'}):'')+'</div>':'')+
    (LB.list.length>5?'<input class="finp" type="search" aria-label="البحث بالاسم" placeholder="البحث بالاسم" value="'+UI.attr(LB.q)+'" oninput="LB.q=this.value;lbRows()"/>':'')+'<div id="lb-rows"></div>';
  lbRows();
}
function lbRows(){
  var q=LB.q.trim(),box=document.getElementById('lb-rows');if(!box)return;
  var R=LB.list.filter(function(s){return !q||s.name.indexOf(q)>=0;});
  box.innerHTML=R.length?R.map(function(s){var c=lbOf(s);
    return '<div class="mb-8 card list-row" role="button" tabindex="0" style="cursor:pointer" data-id="'+UI.attr(s.id)+'" onclick="lbShow(this.getAttribute(\'data-id\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(s.name)+'</b><div class="fs-12 c-text-2 mt-2">'+
      (c?'السنوي '+lbN(c.annual)+' · المستخدم '+lbN(c.used)+' · المتبقي '+lbN(c.left):LB.no[s.id]?'الرصيد لدى مديره المباشر':'تاريخ المباشرة غير مسجل')+'</div></div>'+(c?UI.chip('المتاح له '+arC(c.ok,'يوم'),c.ok?'ok':'warn'):LB.no[s.id]?'':UI.chip('ناقص','neutral'))+'</div>';}).join(''):UI.empty('user','لا يوجد');
}
function _lbS(id){return (LB.list||[]).find(function(s){return s.id===id;});}
function lbShow(id){
  var s=_lbS(id);if(!s)return;var c=lbOf(s),lv=(LB.docs[id]||{}).lv||{},can=lbCan(s);LB.id=id;
  if(!c&&can)return lbEdit();
  showM('<div class="shtitle">رصيد '+esc(s.name)+'</div>'+(c?lbHtml(c).replace('المتاح لك','يمكنه استخدام').replace('تجمّع لك','تجمّع له'):UI.empty('leaves',LB.no[id]?'الرصيد لدى مديره المباشر والرئيس التنفيذي':'تاريخ المباشرة غير مسجل'))+
    lbLogHtml(lv)+
    (laOn()&&laMine(s)?'<div class="mt-10">'+UI.btn({label:'إضافة إجازة أخذها',icon:'leaves',variant:'soft',block:true,onclick:'laForm(LB.id)'})+'</div>':'')+
    (can?'<div class="d-grid cols-1fr-1fr gap-8 mt-10">'+UI.btn({label:'زيادة أو خصم',icon:'plus',variant:'soft',onclick:'lbAdj()'})+UI.btn({label:'تعديل البيانات',icon:'edit',variant:'soft',onclick:'lbEdit()'})+'</div>':'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
// كل تعديل على الرصيد: مين ومتى، وكم كان قبل
function lbVal(x,i){return i===0||i===3?(x?esc(x):'فارغ'):x==null?'فارغ':arC(+x,'يوم');}
function lbLogHtml(lv){
  var L=(lv.adj||[]).map(function(x){return {at:x.at,by:x.by,h:'<b dir="ltr">'+(x.d>0?'+':'')+lbN(+x.d)+'</b> '+(Math.abs(x.d)>2&&Math.abs(x.d)<11?'أيام':Math.abs(x.d)>10?'يوماً':'يوم')+' · '+esc(x.why)};}).concat((lv.hist||[]).map(function(x){
    return {at:x.at,by:x.by,h:['المباشرة','السنوي','مستخدم من قبل','محسوبة حتى'].map(function(n,i){return x.b[i]===x.a[i]?'':n+': '+lbVal(x.b[i],i)+' ← <b>'+lbVal(x.a[i],i)+'</b>';}).filter(Boolean).join('<br>')};}));
  return L.length?'<div class="sechd">التعديلات</div>'+L.sort(function(a,b){return String(b.at).localeCompare(String(a.at));}).map(function(x){return '<div class="fs-12 lh-1_7 p-9-0 bdt-1-solid-border">'+x.h+'<div class="c-text-3">'+esc(x.by||'')+' · '+esc(x.at?String(new Date(new Date(x.at).getTime()+3*36e5).toISOString()).slice(0,16).replace('T',' '):'')+'</div></div>';}).join(''):'';
}
function lbEdit(){
  var s=_lbS(LB.id),lv=(LB.docs[LB.id]||{}).lv||{};if(!s||!lbCan(s))return;
  showM('<div class="shtitle">رصيد '+esc(s.name)+'</div>'+
    '<label class="flbl" for="lb-st">تاريخ المباشرة</label><input class="finp" type="date" id="lb-st" max="'+opsNow().date+'" value="'+UI.attr(lv.start||'')+'"/>'+
    '<label class="flbl" for="lb-y">الرصيد السنوي (يوم)</label><input class="finp" type="number" id="lb-y" min="0" max="90" step="0.5" inputmode="decimal" value="'+UI.attr(lv.annual!=null?lv.annual:lbCfg().annual)+'"/>'+
    '<label class="flbl" for="lb-u">أيام استخدمها من قبل (اختياري)</label><input class="finp" type="number" id="lb-u" min="0" max="900" step="0.5" inputmode="decimal" value="'+UI.attr(lv.used0||'')+'"/>'+
    '<label class="flbl" for="lb-as">محسوبة حتى يوم</label><input class="finp" type="date" id="lb-as" value="'+UI.attr(lv.asOf||opsNow().date)+'"/>'+
    '<div class="ui-hint mb-11">إجازات النظام بعد هذا اليوم تُخصم تلقائياً. وبدون تسجيل أيام سابقة، يُحسب كل المسجّل من المباشرة.</div>'+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="lbEditSave()">حفظ</button></div>');
}
// يتأكد من القيم. يرجّع {v} أو {err}
function lbParse(st,y,u,as){
  var t=opsNow().date;y=y===''?lbCfg().annual:+y;u=u===''?0:+u;
  if(!/^\d{4}-\d\d-\d\d$/.test(st)||st<'1980-01-01')return {err:'تاريخ المباشرة مطلوب'};
  if(st>t)return {err:'تاريخ المباشرة بعد اليوم'};
  if(!(y>=0&&y<=90))return {err:'الرصيد السنوي من 0 إلى 90 يوماً'};
  if(!(u>=0&&u<=900))return {err:'أيام الاستخدام غير صحيحة'};
  if(u&&(!/^\d{4}-\d\d-\d\d$/.test(as)||as<st||as>t))return {err:'يجب أن يكون «محسوبة حتى يوم» بين المباشرة واليوم'};
  return {v:{start:st,annual:y,used0:u,asOf:u?as:''}};
}
// يقرا آخر نسخة من الخادم أول، عشان ما يضيع تعديل سواه جهاز ثاني
function lbF(v){return [v.start||'',v.annual==null?null:+v.annual,+v.used0||0,v.asOf||''];}
function lbStamp(x){var sup=curRole==='super';return Object.assign({id:_leNewId(),by:sup?'الرئيس التنفيذي':curUser.name||'',byId:sup?'admin':curUser.id,at:attNowIso(),day:opsNow().date},x);}
async function lbSave(s,what,fn){
  if(!lbCan(s))return;
  var d=await attDoc('empProfiles',s.id),old=(d&&d.lv)||{},lv=fn(Object.assign({used0:0,asOf:'',adj:[],hist:[]},old)),b=lbF(old),a=lbF(lv);
  if(JSON.stringify(a)!==JSON.stringify(b))lv.hist=(lv.hist||[]).concat([lbStamp({b:b,a:a})]);
  else if((lv.adj||[]).length===(old.adj||[]).length)return;
  window._lbCh=s.name+': '+what;window._lbWas=old.start?'المباشرة '+b[0]+'، السنوي '+lbN(b[1]||0)+'، مستخدم من قبل '+lbN(b[2])+'، الزيادات والخصم '+lbN((old.adj||[]).reduce(function(n,x){return n+(+x.d||0);},0)):'فارغ';
  try{await fbUp('empProfiles',s.id,{subId:s.id,name:(d&&d.name)||s.name||'',lv:lv});}finally{window._lbCh=window._lbWas='';}
  LB.docs[s.id]=Object.assign({id:s.id},d||{},{lv:lv});if(typeof PF!=='undefined'&&PF.docs)PF.docs[s.id]=LB.docs[s.id];
}
function _lbErr(t){var b=document.getElementById('lb-err'),f=document.getElementById('fok');if(b)b.textContent=t;if(f)f.disabled=false;}
async function lbEditSave(){
  var g=function(i){return document.getElementById(i).value.trim();},r=lbParse(g('lb-st'),g('lb-y'),g('lb-u'),g('lb-as')),s=_lbS(LB.id);if(r.err)return _lbErr(r.err);
  document.getElementById('fok').disabled=true;
  try{await lbSave(s,'المباشرة '+r.v.start+'، السنوي '+lbN(r.v.annual)+(r.v.used0?'، مستخدم من قبل '+lbN(r.v.used0):''),function(lv){return Object.assign(lv,r.v);});lbRows();lbShow(s.id);}
  catch(e){_lbErr('لم يُحفظ: '+(e&&e.message||''));}
}
// زيادة أو خصم، أو «خلّ المتبقي كذا» والنظام يحسب الفرق. السبب إجباري
function lbAdj(){
  var s=_lbS(LB.id),c=s&&lbOf(s);if(!c||!lbCan(s))return;
  showM('<div class="shtitle">تعديل رصيد '+esc(s.name)+'</div><div class="fs-13 c-text-2 mb-11">المتبقي حالياً '+arC(c.left,'يوم')+'</div>'+
    '<label class="flbl" for="lb-k">التعديل المطلوب</label><select class="finp" id="lb-k"><option value="1">زيادة أيام</option><option value="-1">خصم أيام</option><option value="0">تعديل المتبقي إلى</option></select>'+
    '<label class="flbl" for="lb-d">عدد الأيام</label><input class="finp" type="number" id="lb-d" min="0" max="365" step="0.5" inputmode="decimal"/>'+
    '<label class="flbl" for="lb-w">السبب</label><input class="finp" id="lb-w" maxlength="120" placeholder="مثال: رصيد متبقٍّ من النظام السابق"/>'+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="lbShow(LB.id)">رجوع</button><button class="fok" id="fok" onclick="lbAdjSave()">حفظ</button></div>');
}
async function lbAdjSave(){
  var s=_lbS(LB.id),k=+document.getElementById('lb-k').value,v=document.getElementById('lb-d').value.trim(),n=+v,w=document.getElementById('lb-w').value.trim(),c=lbOf(s);
  if(v===''||!(n>=0&&n<=365)||(k&&!n))return _lbErr('عدد الأيام مطلوب');if(!w)return _lbErr('السبب مطلوب');
  var d=Math.round((k?k*n:n-c.left)*100)/100;if(!d)return _lbErr('المتبقي هو نفسه');
  document.getElementById('fok').disabled=true;
  try{await lbSave(s,(d>0?'+':'')+lbN(d)+' '+(Math.abs(d)>2&&Math.abs(d)<11?'أيام':Math.abs(d)>10?'يوماً':'يوم')+'، '+w,function(lv){lv.adj=(lv.adj||[]).concat([lbStamp({d:d,why:w})]);return lv;});lbRows();lbShow(s.id);}
  catch(e){_lbErr('لم يُحفظ: '+(e&&e.message||''));}
}
// اللي ناقصهم تاريخ: كلهم في شاشة وحدة، ويتحفظ اللي انكتب له تاريخ بس
function lbQuick(){
  LB.qk=LB.list.filter(function(s){return !lbOf(s)&&lbCan(s);});
  if(!LB.qk.length){alert('كل الموظفين لهم تاريخ مباشرة');return;}
  showM('<div class="shtitle">تعبئة سريعة</div><div class="fs-12 c-text-2 lh-1_7 mb-10">المطلوب البيانات المتوفرة فقط، والباقي يبقى كما هو. «المستخدم»: الأيام المأخوذة حتى اليوم.</div>'+
    LB.qk.map(function(s,i){return '<div class="p-9-0 bdt-1-solid-border"><b class="fs-13">'+esc(s.name)+'</b><div class="d-grid gap-6 mt-4" style="grid-template-columns:1.6fr 1fr 1fr">'+
      '<label class="fs-11 c-text-2">المباشرة<input class="finp" type="date" id="lq-s'+i+'" max="'+opsNow().date+'"/></label><label class="fs-11 c-text-2">السنوي<input class="finp" type="number" id="lq-y'+i+'" min="0" max="90" step="0.5" value="'+UI.attr(lbCfg().annual)+'"/></label><label class="fs-11 c-text-2">المستخدم<input class="finp" type="number" id="lq-u'+i+'" min="0" step="0.5"/></label></div><div class="fs-12 c-bad" id="lq-e'+i+'" role="alert"></div></div>';}).join('')+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button><button class="fok" id="fok" onclick="lbQuickSave()">حفظ</button></div>');
}
async function lbQuickSave(){
  var W=[],bad=0,t=opsNow().date;
  LB.qk.forEach(function(s,i){var g=function(k){return document.getElementById('lq-'+k+i).value.trim();},e=document.getElementById('lq-e'+i);e.textContent='';
    if(!g('s')){if(g('u')){bad++;e.textContent='تاريخ المباشرة مطلوب';}return;}
    var r=lbParse(g('s'),g('y'),g('u'),t);if(r.err){bad++;e.textContent=r.err;}else W.push([s,r.v]);});
  if(bad)return _lbErr('الرجاء تصحيح الحقول المحددة بالأحمر أولاً');if(!W.length)return _lbErr('لا توجد بيانات مدخلة');
  document.getElementById('fok').disabled=true;var n=0;
  try{for(var i=0;i<W.length;i++){await (function(w){return lbSave(w[0],'المباشرة '+w[1].start+'، السنوي '+lbN(w[1].annual)+(w[1].used0?'، مستخدم من قبل '+lbN(w[1].used0):''),function(lv){return Object.assign(lv,w[1]);});})(W[i]);n++;}closeM();lbRender();}
  catch(e){_lbErr('تم الحفظ '+n+' من '+W.length+'، ووقف: '+(e&&e.message||''));}
}
function lbCfgForm(){
  if(curRole!=='super')return;
  var c=lbCfg();
  showM('<div class="shtitle">إعدادات الرصيد</div><label class="flbl" for="lc-y">الرصيد السنوي للموظف الجديد (يوم)</label><input class="finp" type="number" id="lc-y" min="0" max="90" step="0.5" value="'+UI.attr(c.annual)+'"/>'+
    '<div class="ui-hint mb-11">يُعبَّأ تلقائياً للموظف الجديد، ويمكن تغييره لكل موظف. القيم السابقة لا تتغيّر. وبعد خمس سنوات من المباشرة يُحسب 30 يوماً في السنة.</div>'+
    '<label class="flbl" for="lc-t">نوع الإجازة المخصومة من الرصيد</label><select class="finp" id="lc-t">'+listItems('leaveTypes').map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(x.id===c.type?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>'+
    '<div class="ui-hint mb-11">الأنواع الأخرى لا تُخصم من الرصيد. تُحسب الأيام من أول يوم إلى آخر يوم، وتشمل الجمعة.</div>'+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="lbCfgSave()">حفظ</button></div>');
}
async function lbCfgSave(){
  if(curRole!=='super')return;
  var y=document.getElementById('lc-y').value.trim(),t=document.getElementById('lc-t').value;if(y===''||!(+y>=0&&+y<=90))return _lbErr('من 0 إلى 90 يوماً');
  document.getElementById('fok').disabled=true;
  try{var v={annual:+y,type:t};await fbUp('appConfig','main',{lvBal:v});_appCfg.lvBal=v;fbInvalidate('appConfig');closeM();lbRender();}catch(e){_lbErr('لم يُحفظ: '+(e&&e.message||''));}
}
// ── على طلب الإجازة عند المدير: رصيده الفعلي، مو اللي كتبه الموظف ──
function lbReqHtml(x){
  if(!LB_ON||x.type!==lbCfg().type||!(x.status==='pending'||x.status==='hr'))return x.exc?'<div class="mt-4">'+UI.chip('طلب استثناء','warn')+'</div>':'';
  var s=attFind(x.subId),c=s&&lbOf(s),over=c?x.days-c.ok:0;
  return (over>0||x.exc?'<div class="mt-4">'+UI.chip('طلب استثناء'+(over>0?': أكثر من رصيده بـ'+arC(over,'يوم',1):''),'warn')+'</div>':'')+(c?'<div class="fs-12 c-text-2 mt-4">المتاح للاستخدام حالياً '+arC(c.ok,'يوم')+' · المتبقي '+lbN(c.left)+'</div>':'');
}
// ══ إجازة أخذها موظف: يضيفها مديره ══
// تنكتب في attLeaves مثل طلب الموظف، ومعها مين أضافها (addBy، addByName)، وتمشي في نفس مسار الاعتماد (attCanLeave):
//   المدير العام: تنعتمد على طول. مشرف الفرع لموظفينه: تنعتمد على طول، ولو المسار للموارد البشرية تروح لها. مدير القسم: عند المدير العام أو الموارد البشرية.
// الخصم لحاله من سجل الإجازات بعد الاعتماد (lbUsed): كل يوم مرة وحدة، واللي داخل «محسوبة لين يوم» ما ينخصم مرة ثانية.
// المدير العام من نسخة 80، وكل مدير للي تحته من نسخة 82 (قاعدة laOk في firestore.rules).
var LA_ON=true,LA={busy:false};
function laOn(){return curRole==='super'||((LA_ON||!!window.RS_TRIAL)&&curRole==='supervisor');}
// اللي تحته هو بس، حتى لو يشوف دوام الكل (الموارد البشرية)
function laMine(s){return !!s&&!attIsSelf(s)&&(curRole==='super'||(s.emp?orgUnder(s.emp):orgUnderSub(s)));}
function laPeople(){return attScopeSubs().filter(laMine).sort(function(a,b){return String(a.name).localeCompare(String(b.name),'ar');});}
function laBtn(){return laOn()&&laPeople().length?'<div class="mb-10">'+UI.btn({label:'إضافة إجازة أخذها موظف',icon:'plus',block:true,onclick:"laForm('')"})+'</div>':'';}
function laForm(id){
  if(!laOn())return;var P=laPeople(),t=opsNow().date;LA={busy:false,n:0};
  showM('<div class="shtitle">إضافة إجازة أخذها موظف</div>'+
    '<label class="flbl" for="la-s">الموظف</label><select class="finp" id="la-s" onchange="laCheck()"><option value="">الرجاء اختيار الاسم</option>'+P.map(function(s){return '<option value="'+UI.attr(s.id)+'"'+(s.id===id?' selected':'')+'>'+esc(s.name)+(s.att&&s.att.branchName?' · '+esc(s.att.branchName):'')+'</option>';}).join('')+'</select>'+
    '<label class="flbl" for="la-k">نوع الإجازة</label><select class="finp" id="la-k" onchange="laCheck()">'+listItems('leaveTypes').map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(x.id===lbCfg().type?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>'+
    '<div class="d-grid cols-1fr-1fr gap-8"><div><label class="flbl" for="la-f">من</label><input type="date" class="finp" id="la-f" value="'+t+'" onchange="laCheck()"/></div><div><label class="flbl" for="la-t">إلى</label><input type="date" class="finp" id="la-t" value="'+t+'" onchange="laCheck()"/></div></div>'+
    '<label class="flbl" for="la-w">ملاحظة (اختياري)</label><input class="finp" id="la-w" maxlength="300"/>'+
    '<div id="la-i" class="fs-12 lh-1_7 mb-10" aria-live="polite"></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="laSave()">حفظ</button></div>');
  laCheck();
}
// إجازة له في نفس الأيام: طلب ما انرفض، أو مسجّلة في بطاقته
function laClash(s,f,t){
  var r=(_att.leaves||[]).find(function(x){return x.subId===s.id&&x.status!=='rejected'&&x.from<=t&&x.to>=f;});if(r)return {from:r.from,to:r.to,wait:r.status!=='approved'};
  var c=lbSubLeaves(s).find(function(x){return x.start<=t&&x.end>=f;});return c?{from:c.start,to:c.end}:null;
}
// {s, f, t, d, k, bad, info}
function laRead(){
  var g=function(i){return document.getElementById(i).value.trim();},s=attFind(g('la-s')),f=g('la-f'),t=g('la-t'),o={s:s,f:f,t:t,k:g('la-k'),w:g('la-w'),d:0,bad:'',info:[]},R=/^20\d\d-\d\d-\d\d$/;
  if(!s||!laMine(s)){o.bad='الرجاء اختيار الموظف';o.none=true;return o;}
  if(!R.test(f)||!R.test(t)){o.bad='التاريخان مطلوبان';return o;}
  if(t<f){o.bad='نهاية الإجازة قبل بدايتها';return o;}
  o.d=attDays(f,t);if(o.d>180){o.bad='أقصى مدة 180 يوماً في المرة';return o;}
  var c=laClash(s,f,t);if(c){o.bad=(c.wait?'لديه طلب بانتظار الرد':'له إجازة مسجّلة')+' في نفس الأيام: من '+c.from+' إلى '+c.to+'. لا تُضاف مرتين.';return o;}
  var td=opsNow().date;if(t>td&&!s.emp&&typeof _lvConflicts==='function'){var cf=_lvConflicts(s.id,f,t);if(cf.length&&(curRole==='super'||_att.lvMode==='hr'))o.clash=true;else if(cf.length){o.bad='الفترة القادمة محجوزة بإجازة معتمدة لـ '+cf.map(function(x){return x.name;}).join('، ');return o;}}
  var lv=(LB.docs[s.id]||{}).lv,b=lbOf(s),n=o.d;
  if(o.k!==lbCfg().type)o.info.push(arC(o.d,'يوم')+'. هذا النوع لا يُخصم من الرصيد السنوي.');
  else if(!b)o.info.push(arC(o.d,'يوم')+'. تُخصم تلقائياً عند تسجيل تاريخ المباشرة.');
  else{
    if(lv.asOf&&f<=lv.asOf)n=t<=lv.asOf?0:attDays(opsAddDays(lv.asOf,1),t);if(f<lv.start)n=t<lv.start?0:Math.min(n,attDays(lv.start,t));
    o.info.push(arC(o.d,'يوم')+'.'+(n<o.d?' '+(lv.asOf&&f<=lv.asOf?'الأيام حتى '+lv.asOf+' محسوبة سابقاً في الرصيد، ولا تُخصم مرة أخرى.':'ما قبل المباشرة لا يُحسب.'):'')+' المتبقي له '+arC(b.left,'يوم')+(n?'، وبعدها '+arC(b.left-n,'يوم')+'.':'، ولا يتغير.'));
  }
  var x={subId:s.id,status:'pending',from:f,to:t,at:attNowIso()},gc=attClash(x),can=attCanLeave(x);
  if(gc.length&&(curRole==='super'||attLvGm(x)))o.info.push('الفترة تتعارض مع إجازة أخرى'+(curRole==='super'||attAll()?' لـ '+gc.map(function(y){return y.name;}).join('، '):'')+'.');
  o.info.push(can==='final'?'تُعتمد وتُخصم فوراً، وتظهر في صفحة الموظف.':can==='head'?'تُحال إلى الموارد البشرية بموافقتك، وتُخصم عند اعتمادها.':'تُحال إلى الرئيس التنفيذي، وتُخصم عند اعتمادها.');
  return o;
}
async function laCheck(){
  var id=document.getElementById('la-s').value,k=++LA.n;
  if(id&&!(id in LB.docs))try{var d=await attDoc('empProfiles',id);LB.docs[id]=d||{id:id};}catch(e){LB.docs[id]={id:id};}
  var b=document.getElementById('la-i'),f=document.getElementById('fok');if(!b||k!==LA.n)return;var o=laRead();
  b.className='fs-12 lh-1_7 mb-10 '+(o.bad&&!o.none?'c-bad':'c-text-2');b.textContent=o.bad?(o.none?'':o.bad):o.info.join(' ');if(f)f.disabled=!!o.bad||LA.busy;
}
async function laSave(){
  if(LA.busy||!laOn())return;var o=laRead(),b=document.getElementById('fok');if(o.bad){alert(o.bad);return;}
  LA.busy=true;b.disabled=true;var s=o.s,sup=curRole==='super';
  var x={subId:s.id,name:s.name||'',supervisorId:s.emp?'':s.supervisorId||'',branchName:s.emp?'':(s.att||{}).branchName||'',type:o.k,from:o.f,to:o.t,days:o.d,note:o.w,status:'pending',at:attNowIso(),addBy:sup?'admin':curUser.id,addByName:sup?'الرئيس التنفيذي':curUser.name||''};
  try{
    var r=await fbAdd('attLeaves',x);x.id=r.name.split('/').pop();_att.leaves=[x].concat(_att.leaves||[]);
    var can=attCanLeave(x);if(can)try{await attDecideGo(x,'approved',can);}catch(e){alert('تمت الإضافة، وبانتظار الاعتماد في «الإجازات»: '+(e&&e.message||''));}
    closeM();_att.tab='leaves';attRender();
  }catch(e){alert('لم تُحفظ: '+(e&&e.message||''));b.disabled=false;}
  finally{LA.busy=false;}
}
