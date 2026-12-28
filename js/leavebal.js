// ══ رصيد الإجازات ══
// empProfiles/{رقمه في الحضور}.lv = {start, annual, used0, asOf, adj:[{id,d,why,by,at}]}
//   نفس سجل بياناته الشخصية: يقراه هو ومديره المباشر والمدير العام بس، ويكتبه المدير العام بس (firestore.rules).
//   start تاريخ المباشرة، annual الرصيد السنوي، used0 أيام استخدمها قبل ما نبدأ نحسب، وasOf آخر يوم داخل في used0.
//   adj كل زيادة أو خصم من المدير: كم يوم، وليش، ومين، ومتى. ما تنمسح.
// المتاح الحين = السنوي ÷ 12 × الأشهر المكتملة من المباشرة − المستخدم + التعديلات. الطلب بأيام كاملة، فالكسر ينتظر الشهر الجاي.
// المستخدم من سجل الإجازات نفسه (leaves في البطاقة، js/employees.js و js/att.js)، مو من سجل ثاني.
// موقف في النظام الفعلي لين تنزل قواعده (pfLv في firestore.rules)، ومفتوح في صفحة التجربة.
var LB_ON=!!window.RS_TRIAL;
var LB={docs:{},q:''},LB_DEF={annual:21,type:'annual'};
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
  var earned=y*m/12,used=(+lv.used0||0)+u.n,left=Math.round((earned-used+adj)*100)/100;
  return {start:lv.start,annual:y,months:m,earned:earned,used:used,next:u.next,adj:adj,left:left,ok:Math.max(0,Math.floor(left+1e-9))};
}
function lbSubLeaves(s){var o=s&&s.emp?s.emp:s;return typeof subLeaves==='function'?(Array.isArray(o&&o.leaves)?o.leaves:[]).concat(subLeaves(Object.assign({},o,{leaves:[]}))):(o&&o.leaves)||[];}
function lbRow(k,v,b){return '<div class="d-flex jc-space-between gap-8 p-9-0 bdt-1-solid-border fs-13"><span class="c-text-2">'+k+'</span><'+(b?'b':'span')+'>'+v+'</'+(b?'b':'span')+'></div>';}
function lbHtml(c){
  var D=L(' يوم',' days');
  return '<div class="d-flex jc-space-between ai-center gap-8 mb-6"><b class="fs-14">'+L('تقدر تستخدم الحين','You can use now')+'</b><b class="fs-18 '+(c.ok?'c-ok':'c-warn')+'">'+c.ok+D+'</b></div>'+
    lbRow(L('تاريخ المباشرة','Start date'),'<span dir="ltr">'+esc(c.start)+'</span>')+lbRow(L('الرصيد السنوي','Yearly balance'),lbN(c.annual)+D)+
    lbRow(L('تجمّع لك لين اليوم','Earned so far')+' ('+c.months+L(' شهر مكتمل',' full months')+')',lbN(c.earned)+D)+lbRow(L('المستخدم','Used')+(c.next?' ('+L('منها جاية ','upcoming ')+c.next+')':''),lbN(c.used)+D)+
    (c.adj?lbRow(L('تعديل من المدير','Adjusted by manager'),(c.adj>0?'+':'')+lbN(c.adj)+D):'')+lbRow(L('المتبقي','Remaining'),lbN(c.left)+D,true);
}
// ── الموظف: رصيده هو ──
async function lbMine(s,reqs){
  s._lb=null;if(!LB_ON)return null;
  try{
    var d=await attDoc('empProfiles',s.subId);if(!d||!d.lv)return null;
    var em=String(s.subId).indexOf('emp_')===0,c=null;try{c=await attDoc(em?'employees':'subEmployees',em?s.subId.slice(4):s.subId);}catch(e){}
    var lv=c?lbSubLeaves(c):(reqs||[]).filter(function(x){return x.status==='approved';}).map(function(x){return {start:x.from,end:x.to,type:x.type};});
    s._lb=lbCalc(d.lv,lv,reqs,opsNow().date);
  }catch(e){}
  return s._lb;
}
// ── المدير: تبويب «الأرصدة» في الحضور والإجازات ──
// المدير العام يعدّل، ومدير القسم والمشرف يشوفون اللي تحتهم بس
function lbCanSee(){return LB_ON&&(curRole==='super'||(curRole==='supervisor'&&!attAll()));}
async function lbLoad(list){
  LB.docs={};
  if(curRole==='super')(await fbGet('empProfiles',{fresh:true})).forEach(function(d){LB.docs[d.id]=d;});
  else await Promise.all(list.map(async function(s){try{var d=await attDoc('empProfiles',s.id);if(d)LB.docs[s.id]=d;}catch(e){}}));
}
function lbOf(s){var d=LB.docs[s.id];return d&&d.lv?lbCalc(d.lv,lbSubLeaves(s),(_att.leaves||[]).filter(function(x){return x.subId===s.id;}),opsNow().date):null;}
async function lbRender(){
  var el=document.getElementById('att-tab');el.innerHTML='<div class="load-st">جاري التحميل...</div>';LB.list=attScopeSubs().filter(function(s){return !attIsSelf(s);});
  try{await lbLoad(LB.list);}catch(e){el.innerHTML='<div class="empty-st">تعذّر التحميل</div>';return;}
  var sup=curRole==='super',no=LB.list.filter(function(s){return !lbOf(s);}).length;
  el.innerHTML='<div class="fs-12 c-text-2 lh-1_7 mb-10">الرصيد يتجمّع كل شهر مكتمل من تاريخ المباشرة. كل موظف يشوف رصيده هو بس'+(sup?'.':'، وأنت تشوف اللي تحتك.')+'</div>'+
    (sup?'<div class="d-grid cols-1fr-1fr gap-8 mb-10">'+UI.btn({label:'تعبئة سريعة'+(no?' ('+no+')':''),icon:'edit',onclick:'lbQuick()'})+UI.btn({label:'الإعدادات',icon:'settings',variant:'soft',onclick:'lbCfgForm()'})+'</div>':'')+
    (LB.list.length>5?'<input class="finp" type="search" aria-label="دوّر بالاسم" placeholder="دوّر بالاسم" value="'+UI.attr(LB.q)+'" oninput="LB.q=this.value;lbRows()"/>':'')+'<div id="lb-rows"></div>';
  lbRows();
}
function lbRows(){
  var q=LB.q.trim(),box=document.getElementById('lb-rows');if(!box)return;
  var R=LB.list.filter(function(s){return !q||s.name.indexOf(q)>=0;});
  box.innerHTML=R.length?R.map(function(s){var c=lbOf(s);
    return '<div class="mb-8 card list-row" role="button" tabindex="0" style="cursor:pointer" data-id="'+UI.attr(s.id)+'" onclick="lbShow(this.getAttribute(\'data-id\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(s.name)+'</b><div class="fs-12 c-text-2 mt-2">'+
      (c?'السنوي '+lbN(c.annual)+' · المستخدم '+lbN(c.used)+' · المتبقي '+lbN(c.left):'ما انكتب تاريخ مباشرته')+'</div></div>'+(c?UI.chip('يقدر '+c.ok+' يوم',c.ok?'ok':'warn'):UI.chip('ناقص','neutral'))+'</div>';}).join(''):UI.empty('user','ما فيه أحد');
}
function _lbS(id){return (LB.list||[]).find(function(s){return s.id===id;});}
function lbShow(id){
  var s=_lbS(id);if(!s)return;var c=lbOf(s),lv=(LB.docs[id]||{}).lv||{},sup=curRole==='super';LB.id=id;
  if(!c&&sup)return lbEdit();
  showM('<div class="shtitle">رصيد '+esc(s.name)+'</div>'+(c?lbHtml(c).replace('تقدر تستخدم','يقدر يستخدم').replace('تجمّع لك','تجمّع له'):UI.empty('leaves','ما انكتب تاريخ مباشرته. يكتبه المدير العام.'))+
    ((lv.adj||[]).length?'<div class="sechd">التعديلات</div>'+lv.adj.slice().reverse().map(function(x){return '<div class="fs-12 p-9-0 bdt-1-solid-border"><b dir="ltr">'+(x.d>0?'+':'')+lbN(+x.d)+'</b> يوم · '+esc(x.why)+'<div class="c-text-3">'+esc(x.by||'')+' · '+esc(String(x.at||'').slice(0,10))+'</div></div>';}).join(''):'')+
    (sup?'<div class="d-grid cols-1fr-1fr gap-8 mt-10">'+UI.btn({label:'زيادة أو خصم',icon:'plus',variant:'soft',onclick:'lbAdj()'})+UI.btn({label:'تعديل البيانات',icon:'edit',variant:'soft',onclick:'lbEdit()'})+'</div>':'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
function lbEdit(){
  var s=_lbS(LB.id),lv=(LB.docs[LB.id]||{}).lv||{};if(!s||curRole!=='super')return;
  showM('<div class="shtitle">رصيد '+esc(s.name)+'</div>'+
    '<label class="flbl" for="lb-st">تاريخ المباشرة</label><input class="finp" type="date" id="lb-st" max="'+opsNow().date+'" value="'+UI.attr(lv.start||'')+'"/>'+
    '<label class="flbl" for="lb-y">الرصيد السنوي (يوم)</label><input class="finp" type="number" id="lb-y" min="0" max="90" step="0.5" inputmode="decimal" value="'+UI.attr(lv.annual!=null?lv.annual:lbCfg().annual)+'"/>'+
    '<label class="flbl" for="lb-u">أيام استخدمها من قبل (اختياري)</label><input class="finp" type="number" id="lb-u" min="0" max="900" step="0.5" inputmode="decimal" value="'+UI.attr(lv.used0||'')+'"/>'+
    '<label class="flbl" for="lb-as">محسوبة لين يوم</label><input class="finp" type="date" id="lb-as" value="'+UI.attr(lv.asOf||opsNow().date)+'"/>'+
    '<div class="ui-hint mb-11">الإجازات المسجّلة في النظام بعد هذا اليوم تنخصم لحالها. ولو ما كتبتوا أيام من قبل، ينحسب كل المسجّل من المباشرة.</div>'+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="lbEditSave()">حفظ</button></div>');
}
// يتأكد من القيم. يرجّع {v} أو {err}
function lbParse(st,y,u,as){
  var t=opsNow().date;y=y===''?lbCfg().annual:+y;u=u===''?0:+u;
  if(!/^\d{4}-\d\d-\d\d$/.test(st)||st<'1980-01-01')return {err:'اكتب تاريخ المباشرة'};
  if(st>t)return {err:'تاريخ المباشرة بعد اليوم'};
  if(!(y>=0&&y<=90))return {err:'الرصيد السنوي من 0 إلى 90 يوم'};
  if(!(u>=0&&u<=900))return {err:'أيام الاستخدام مو صحيحة'};
  if(u&&(!/^\d{4}-\d\d-\d\d$/.test(as)||as<st||as>t))return {err:'اختر «محسوبة لين يوم» بين المباشرة واليوم'};
  return {v:{start:st,annual:y,used0:u,asOf:u?as:''}};
}
// يقرا آخر نسخة من الخادم أول، عشان ما يضيع تعديل سواه جهاز ثاني
async function lbSave(s,what,fn){
  if(curRole!=='super')return;
  var d=await attDoc('empProfiles',s.id),lv=Object.assign({adj:[]},(d&&d.lv)||{});lv=fn(lv);
  window._lbCh=s.name+': '+what;
  try{await fbUp('empProfiles',s.id,{subId:s.id,name:(d&&d.name)||s.name||'',lv:lv});}finally{window._lbCh='';}
  LB.docs[s.id]=Object.assign({id:s.id},d||{},{lv:lv});if(typeof PF!=='undefined'&&PF.docs)PF.docs[s.id]=LB.docs[s.id];
}
function _lbErr(t){var b=document.getElementById('lb-err'),f=document.getElementById('fok');if(b)b.textContent=t;if(f)f.disabled=false;}
async function lbEditSave(){
  var g=function(i){return document.getElementById(i).value.trim();},r=lbParse(g('lb-st'),g('lb-y'),g('lb-u'),g('lb-as')),s=_lbS(LB.id);if(r.err)return _lbErr(r.err);
  document.getElementById('fok').disabled=true;
  try{await lbSave(s,'المباشرة '+r.v.start+'، السنوي '+lbN(r.v.annual)+(r.v.used0?'، مستخدم من قبل '+lbN(r.v.used0):''),function(lv){return Object.assign(lv,r.v);});lbRows();lbShow(s.id);}
  catch(e){_lbErr('ما انحفظ: '+(e&&e.message||''));}
}
// زيادة أو خصم، أو «خلّ المتبقي كذا» والنظام يحسب الفرق. السبب إجباري
function lbAdj(){
  var s=_lbS(LB.id),c=s&&lbOf(s);if(!c||curRole!=='super')return;
  showM('<div class="shtitle">تعديل رصيد '+esc(s.name)+'</div><div class="fs-13 c-text-2 mb-11">المتبقي الحين '+lbN(c.left)+' يوم</div>'+
    '<label class="flbl" for="lb-k">وش التعديل</label><select class="finp" id="lb-k"><option value="1">زيادة أيام</option><option value="-1">خصم أيام</option><option value="0">خلّ المتبقي يصير</option></select>'+
    '<label class="flbl" for="lb-d">كم يوم</label><input class="finp" type="number" id="lb-d" min="0" max="365" step="0.5" inputmode="decimal"/>'+
    '<label class="flbl" for="lb-w">السبب</label><input class="finp" id="lb-w" maxlength="120" placeholder="مثال: رصيد باقي من النظام السابق"/>'+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="lbShow(LB.id)">رجوع</button><button class="fok" id="fok" onclick="lbAdjSave()">حفظ</button></div>');
}
async function lbAdjSave(){
  var s=_lbS(LB.id),k=+document.getElementById('lb-k').value,v=document.getElementById('lb-d').value.trim(),n=+v,w=document.getElementById('lb-w').value.trim(),c=lbOf(s);
  if(v===''||!(n>=0&&n<=365)||(k&&!n))return _lbErr('اكتب كم يوم');if(!w)return _lbErr('اكتب السبب');
  var d=Math.round((k?k*n:n-c.left)*100)/100;if(!d)return _lbErr('المتبقي هو نفسه');
  document.getElementById('fok').disabled=true;
  try{await lbSave(s,(d>0?'+':'')+lbN(d)+' يوم، '+w,function(lv){lv.adj=(lv.adj||[]).concat([{id:_leNewId(),d:d,why:w,by:'المدير العام',at:attNowIso()}]);return lv;});lbRows();lbShow(s.id);}
  catch(e){_lbErr('ما انحفظ: '+(e&&e.message||''));}
}
// اللي ناقصهم تاريخ: كلهم في شاشة وحدة، ويتحفظ اللي انكتب له تاريخ بس
function lbQuick(){
  LB.qk=LB.list.filter(function(s){return !lbOf(s);});
  if(!LB.qk.length){alert('كل الموظفين لهم تاريخ مباشرة');return;}
  showM('<div class="shtitle">تعبئة سريعة</div><div class="fs-12 c-text-2 lh-1_7 mb-10">اكتبوا اللي عندكم بس، والباقي يبقى زي ما هو. «استخدم» أيام أخذها لين اليوم.</div>'+
    LB.qk.map(function(s,i){return '<div class="p-9-0 bdt-1-solid-border"><b class="fs-13">'+esc(s.name)+'</b><div class="d-grid gap-6 mt-4" style="grid-template-columns:1.6fr 1fr 1fr">'+
      '<label class="fs-11 c-text-2">المباشرة<input class="finp" type="date" id="lq-s'+i+'" max="'+opsNow().date+'"/></label><label class="fs-11 c-text-2">السنوي<input class="finp" type="number" id="lq-y'+i+'" min="0" max="90" step="0.5" value="'+UI.attr(lbCfg().annual)+'"/></label><label class="fs-11 c-text-2">استخدم<input class="finp" type="number" id="lq-u'+i+'" min="0" step="0.5"/></label></div><div class="fs-12 c-bad" id="lq-e'+i+'" role="alert"></div></div>';}).join('')+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button><button class="fok" id="fok" onclick="lbQuickSave()">حفظ</button></div>');
}
async function lbQuickSave(){
  var W=[],bad=0,t=opsNow().date;
  LB.qk.forEach(function(s,i){var g=function(k){return document.getElementById('lq-'+k+i).value.trim();},e=document.getElementById('lq-e'+i);e.textContent='';
    if(!g('s')){if(g('u')){bad++;e.textContent='اكتب تاريخ المباشرة';}return;}
    var r=lbParse(g('s'),g('y'),g('u'),t);if(r.err){bad++;e.textContent=r.err;}else W.push([s,r.v]);});
  if(bad)return _lbErr('صلّحوا اللي بالأحمر أول');if(!W.length)return _lbErr('ما انكتب شي');
  document.getElementById('fok').disabled=true;var n=0;
  try{for(var i=0;i<W.length;i++){await (function(w){return lbSave(w[0],'المباشرة '+w[1].start+'، السنوي '+lbN(w[1].annual)+(w[1].used0?'، مستخدم من قبل '+lbN(w[1].used0):''),function(lv){return Object.assign(lv,w[1]);});})(W[i]);n++;}closeM();lbRender();}
  catch(e){_lbErr('انحفظ '+n+' من '+W.length+'، ووقف: '+(e&&e.message||''));}
}
function lbCfgForm(){
  var c=lbCfg();
  showM('<div class="shtitle">إعدادات الرصيد</div><label class="flbl" for="lc-y">الرصيد السنوي للموظف الجديد (يوم)</label><input class="finp" type="number" id="lc-y" min="0" max="90" step="0.5" value="'+UI.attr(c.annual)+'"/>'+
    '<div class="ui-hint mb-11">يتعبّى لحاله للموظف الجديد، وتغيّرونه لكل موظف. اللي انكتب من قبل ما يتغيّر.</div>'+
    '<label class="flbl" for="lc-t">نوع الإجازة اللي ينخصم من الرصيد</label><select class="finp" id="lc-t">'+listItems('leaveTypes').map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(x.id===c.type?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>'+
    '<div class="ui-hint mb-11">باقي الأنواع ما تنقص الرصيد. الأيام تنحسب من أول يوم لآخر يوم، ومعها الجمعة.</div>'+
    '<div id="lb-err" class="fs-13 c-bad mb-8" role="alert"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="lbCfgSave()">حفظ</button></div>');
}
async function lbCfgSave(){
  var y=document.getElementById('lc-y').value.trim(),t=document.getElementById('lc-t').value;if(y===''||!(+y>=0&&+y<=90))return _lbErr('من 0 إلى 90 يوم');
  document.getElementById('fok').disabled=true;
  try{var v={annual:+y,type:t};await fbUp('appConfig','main',{lvBal:v});_appCfg.lvBal=v;fbInvalidate('appConfig');closeM();lbRender();}catch(e){_lbErr('ما انحفظ: '+(e&&e.message||''));}
}
// ── على طلب الإجازة عند المدير: رصيده الفعلي، مو اللي كتبه الموظف ──
function lbReqHtml(x){
  if(!LB_ON||x.type!==lbCfg().type||!(x.status==='pending'||x.status==='hr'))return x.exc?'<div class="mt-4">'+UI.chip('طلب استثناء','warn')+'</div>':'';
  var s=attFind(x.subId),c=s&&lbOf(s),over=c?x.days-c.ok:0;
  return (over>0||x.exc?'<div class="mt-4">'+UI.chip('طلب استثناء'+(over>0?': أكثر من رصيده بـ'+over+' يوم':''),'warn')+'</div>':'')+(c?'<div class="fs-12 c-text-2 mt-4">يقدر يستخدم الحين '+c.ok+' يوم · المتبقي '+lbN(c.left)+'</div>':'');
}
