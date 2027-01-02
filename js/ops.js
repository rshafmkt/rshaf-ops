// ══════════════════════════════════════════════════════════
// مهام الفروع اليومية (بديل ريموتلي)
// ══════════════════════════════════════════════════════════
// المجموعات:
//   opsLists/{id}      قائمة مهام: {name, desc, steps:[{id,name,type,required,options,min,max,unit}], active}
//   opsSchedules/{id}  جدولة: {listId, listName, start:'HH:MM', windowMin, days:[0..6], branchIds:[], from, until, active}
//   opsRuns/{sched_branch_date}  تنفيذ: {scheduleId, listId, listName, branchId, branchName, date, status:'done', by, doneAt, answers}
//   opsPhotos/{id}     صور وملفات: {runId, stepId, branchId, date, data}  تنحذف بعد 14 يوم
// دخول الفروع: roles/{uid} = {role:'branch', branchId, branchName, shiftId, shiftName, shiftNameEn}
//   appConfig/main.shiftAuth = {branchId: {shiftId: uid}} (يوزر لكل شفت)، وbranchAuth = {branchId: uid} القديم (دخول عام لكل الشفتات)
//   appConfig/main.shifts = [{id, name, nameEn}]  الشفتات
// الصور: من الكاميرا مباشرة داخل البرنامج فقط (getUserMedia)، ما فيه رفع من الاستديو.
// اللغة: شاشة الدخول وصفحة الفرع عربي / English (localStorage rs_lang).
// الحالة تنحسب بدون سيرفر: جاية، متاحة، خلصت، فاتت (بعد نهاية مدة السماح بدون تنفيذ).

var OPS_TYPES={ok:'تم',check:'صح',yes_no:'نعم / لا',photo:'صورة',camera:'كاميرا',file:'ملف',voice:'صوت',number:'رقم',
  text:'نص',select:'اختيار',date:'تاريخ',time:'وقت',datetime:'تاريخ ووقت',stopwatch:'ساعة إيقاف'};
var OPS_MEDIA={photo:1,camera:1,file:1,voice:1};
var OPS_DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var OPS_DAYS_EN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var OPS_ST_EN={done:'Done',missed:'Missed',open:'Open now',next:'Upcoming'};
var OPS_CAM={photo:1,camera:1};
var OPS_ST={done:['اكتملت','#16A34A','#ECFDF5'],missed:['فائتة','#DC2626','#FEF2F2'],open:['متاحة حالياً','#003B72','#E8EFF8'],next:['قادمة','#636366','#F2F2F7']};
var _ops={lists:[],scheds:[],runs:{},tab:'today',date:''};
var curBranch=null;

// ── اللغة: عربي / English (شاشة الدخول وصفحة الفرع فقط، صفحات الإدارة عربي) ──
function rsLang(){try{return localStorage.getItem('rs_lang')==='en'?'en':'ar';}catch(e){return 'ar';}}
function rsEn(){
  if(rsLang()!=='en')return false;
  if(typeof curRole!=='undefined'&&(curRole==='branch'||curRole==='staff'))return true;
  var lg=document.getElementById('pg-login');return !!(lg&&lg.classList.contains('on'));
}
function L(ar,en){return rsEn()&&en?en:ar;}
function rsApplyLang(){
  var en=rsEn();
  document.documentElement.lang=en?'en':'ar';document.documentElement.dir=en?'ltr':'rtl';
  document.querySelectorAll('[data-en]').forEach(function(el){
    if(!el.hasAttribute('data-ar'))el.setAttribute('data-ar',el.textContent);
    el.textContent=en?el.getAttribute('data-en'):el.getAttribute('data-ar');
  });
  document.querySelectorAll('.lang-btn').forEach(function(b){b.textContent=rsLang()==='en'?'عربي':'English';});
}
function rsToggleLang(){
  try{localStorage.setItem('rs_lang',rsLang()==='en'?'ar':'en');}catch(e){}
  rsApplyLang();
  var pb=document.getElementById('pg-branch');
  if(curBranch&&pb&&pb.classList.contains('on'))opsBranchInit();
  var pa=document.getElementById('pg-att-me');
  if(window.curStaff&&pa&&pa.classList.contains('on'))attMeInit();
}
// أسماء القوائم والخطوات بالإنجليزي لو موجودة
function opsListById(id){return _ops.lists.find(function(l){return l.id===id;})||null;}
function opsLName(l,fallback){return l?(rsEn()&&l.nameEn?l.nameEn:l.name):(fallback||'');}
function opsSName(st){return rsEn()&&st.nameEn?st.nameEn:st.name;}
// الشفتات
var OPS_SHIFTS_DEF=[{id:'am',name:'الصباحي',nameEn:'Morning'},{id:'pm',name:'المسائي',nameEn:'Evening'}];
function opsShifts(){var s=(typeof _appCfg!=='undefined'&&_appCfg&&_appCfg.shifts)||null;return (s&&s.length)?s:OPS_SHIFTS_DEF;}
function opsShiftName(id){var s=opsShifts().find(function(x){return x.id===id;});return s?s.name:'';}

// ── الوقت بتوقيت الرياض ──
function opsNow(){
  var d=window.RS_NOW?new Date(window.RS_NOW):new Date();
  var p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);
  var g=function(k){return (p.find(function(x){return x.type===k;})||{}).value;};
  return {date:g('year')+'-'+g('month')+'-'+g('day'),min:parseInt(g('hour'),10)*60+parseInt(g('minute'),10)};
}
function opsDow(date){return new Date(date+'T12:00:00Z').getUTCDay();}
function opsAddDays(date,n){var d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function opsMin(hhmm){var a=String(hhmm||'0:0').split(':');return parseInt(a[0],10)*60+parseInt(a[1]||0,10);}
function opsHHMM(m){m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
function opsRunId(s,bid,date){return s.id+'_'+bid+'_'+date;}

function opsAppliesOn(s,bid,date){
  if(s.active===false&&!(s.until&&date<=s.until))return false;
  if(s.from&&date<s.from)return false;
  if(s.until&&date>s.until)return false;
  if((s.days||[]).map(Number).indexOf(opsDow(date))<0)return false;
  return (s.branchIds||[]).indexOf(bid)>-1;
}
function opsStatus(s,date,run,now){
  if(run&&run.status==='done')return 'done';
  // دقائق من بداية يوم القائمة: بعد نص الليل تكمل فوق 1440، فالقائمة اللي تعدّي 12 تبقى على يومها
  var st=opsMin(s.start),en=opsEnd(s),m=now.min+Math.round((Date.parse(now.date)-Date.parse(date))/864e5)*1440;
  return m>en||m>=OPS_END_MAX?'missed':m<st?'next':'open';
}
// نهاية القائمة بالدقائق من بداية يومها. أكثر من 1440 = تعدّي 12 الليل (لين 4 الفجر، نفس قاعدة opsRuns)
var OPS_END_MAX=1440+240;
function opsEnd(s){return opsMin(s.start)+(parseInt(s.windowMin,10)||60);}
function opsOver(s){return opsEnd(s)>1440;}
function opsEndTxt(s){return opsHHMM(opsEnd(s));}
// كل مهام يوم معيّن لفرع أو لكل الفروع
function opsItemsFor(date,branches,runsById,now){
  var out=[];
  branches.forEach(function(b){
    _ops.scheds.forEach(function(s){
      if(!opsAppliesOn(s,b.id,date))return;
      var id=opsRunId(s,b.id,date),run=runsById[id]||null;
      out.push({id:id,s:s,b:b,date:date,run:run,status:opsStatus(s,date,run,now)});
    });
  });
  return out.sort(function(a,b){return opsMin(a.s.start)-opsMin(b.s.start);});
}

// ── القراءة ──
// fields (اختياري): الحقول المطلوبة بس، عشان ما ننزّل محتوى الملفات
async function opsQuery(col,filters,fields){
  var f=filters.map(function(x){return {fieldFilter:{field:{fieldPath:x[0]},op:x[1],value:toFVal(x[2])}};});
  var where=f.length===1?f[0]:{compositeFilter:{op:'AND',filters:f}};
  var res=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({structuredQuery:Object.assign({from:[{collectionId:col}],where:where},fields?{select:{fields:fields.map(function(k){return {fieldPath:k};})}}:{})})});
  return (res||[]).filter(function(x){return x&&x.document;}).map(function(x){return _fbDoc(x.document);}).filter(function(d){return col!=='tasks'||!d.del;}); // المهام المحذوفة: js/tasks8.js
}
async function opsLoadDefs(fresh){
  var r=await Promise.all([fbGet('opsLists',{fresh:!!fresh}),fbGet('opsSchedules',{fresh:!!fresh})]);
  _ops.lists=r[0]||[];_ops.scheds=r[1]||[];
}
function opsIndex(runs){var m={};runs.forEach(function(r){m[r.id]=r;});return m;}
function opsAllBranches(){
  var seen={},out=[];
  supEmps().forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      var id=b.branchId||b.name;if(seen[id])return;seen[id]=1;out.push({id:id,name:b.name});
    });
  });
  return out;
}
// عدّاد الأرقام وحلقة الإنجاز (يحترم «تقليل الحركة»)
function opsAnimateCard(el){
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.querySelectorAll('[data-count]').forEach(function(n){
    var to=parseInt(n.getAttribute('data-count'),10)||0;if(reduce||!to||!window.requestAnimationFrame){n.textContent=to;return;}
    var t0=null;function step(ts){if(!t0)t0=ts;var p=Math.min(1,(ts-t0)/700),e=1-Math.pow(1-p,3);n.textContent=Math.round(to*e);if(p<1)requestAnimationFrame(step);}
    requestAnimationFrame(step);
  });
  var v=el.querySelector('.val');if(v){var off=v.getAttribute('data-off');if(reduce)v.style.transition='none';requestAnimationFrame(function(){requestAnimationFrame(function(){v.setAttribute('stroke-dashoffset',off);});});}
}
function opsBar(d,t){var w=t?Math.round(d*100/t):0;return '<div class="pbar" title="'+d+' من '+t+'"><i style="width:'+w+'%"></i></div>';}
function opsChip(st){var c=OPS_ST[st];return '<span style="font-size:12px;font-weight:700;padding:3px 9px;border-radius:99px;color:'+c[1]+';background:'+c[2]+';white-space:nowrap;">'+L(c[0],OPS_ST_EN[st])+'</span>';}
function opsPct(done,missed){return done+missed?Math.round(done/(done+missed)*100)+'%':'—';}

// ══ صفحة المدير ══
async function initOpsAdmin(){
  var body=document.getElementById('ops-body');
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  _ops.date=_ops.date||opsNow().date;
  try{await Promise.all([opsLoadDefs(true),emps.length?null:loadEmpsOnly(),loadAppCfg(true)]);}
  catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل</div>';return;}
  renderOpsAdmin();
  opsPurgeOld();
}
function opsTab(t){_ops.tab=t;renderOpsAdmin();}
function renderOpsAdmin(){
  var body=document.getElementById('ops-body');if(!body)return;
  var tabs=[['today','اليوم'],['report','التقرير'],['lists','القوائم'],['scheds','الجدولة'],['logins','دخول الفروع']];
  var h='<div class="seg" role="tablist">'+tabs.map(function(t){
    return '<button role="tab" class="'+(_ops.tab===t[0]?'on':'')+'" onclick="opsTab(\''+t[0]+'\')">'+t[1]+'</button>';}).join('')+'</div><div id="ops-tab" class="rs-in"></div>';
  body.innerHTML=h;
  ({today:opsRenderToday,report:opsRenderReport,lists:opsRenderLists,scheds:opsRenderScheds,logins:opsRenderLogins})[_ops.tab]();
}

// ── اليوم ──
async function opsRenderToday(){
  var el=document.getElementById('ops-tab');
  el.innerHTML='<div class="d-flex gap-8 ai-center mb-12"><input type="date" class="m-0 finp" id="ops-date" value="'+_ops.date+'" onchange="_ops.date=this.value;opsRenderToday();"/></div><div id="ops-day"><div class="load-st">جارٍ التحميل...</div></div>';
  var runs=await opsQuery('opsRuns',[['date','EQUAL',_ops.date]]);
  _ops.runs=opsIndex(runs);
  var items=opsItemsFor(_ops.date,opsAllBranches(),_ops.runs,opsNow());
  var day=document.getElementById('ops-day');
  if(!items.length){day.innerHTML='<div class="empty-st">لا توجد مهام مجدولة في هذا اليوم. الإضافة من تبويب «الجدولة».</div>';return;}
  var tot={done:0,missed:0,open:0,next:0};items.forEach(function(i){tot[i.status]++;});
  var h='<div class="d-grid cols-repeat-4-minmax-0-1fr gap-6 mb-12">'+
    ['done','missed','open','next'].map(function(k){var c=OPS_ST[k];return '<div class="ops-stat" style="background:'+c[2]+';color:'+c[1]+';"><b data-count="'+tot[k]+'">'+tot[k]+'</b><span>'+c[0]+'</span></div>';}).join('')+'</div>';
  h+='<div class="fs-12 c-text-2 mb-10">نسبة الإنجاز (من المهام المنتهي وقتها أو المكتملة): <b>'+opsPct(tot.done,tot.missed)+'</b></div>';
  var byB={};items.forEach(function(i){(byB[i.b.id]=byB[i.b.id]||{b:i.b,items:[]}).items.push(i);});
  Object.keys(byB).forEach(function(k){
    var g=byB[k],d=0,m=0;g.items.forEach(function(i){if(i.status==='done')d++;if(i.status==='missed')m++;});
    h+='<div class="p-12 mb-10 card"><div class="d-flex jc-space-between ai-center mb-6"><b class="fs-14">'+g.b.name+'</b><span class="fs-13 fw-800 c-brand">'+opsPct(d,m)+'</span></div><div class="mb-6">'+opsBar(d,g.items.length)+'</div>';
    g.items.forEach(function(i){
      h+='<div class="ops-row" '+(i.run?'onclick="opsShowRun(\''+i.id+'\')"':'')+'>'+
        '<span class="flex-none w-44 c-text-2 dir-ltr ta-right">'+i.s.start+'</span><span class="flex-1">'+i.s.listName+(i.run&&i.run.by?' <span class="c-text-3">· '+i.run.by+(i.run.shiftName?' ('+i.run.shiftName+')':'')+'</span>':'')+(i.s.shiftId?' <span class="shift-tag">'+esc(opsShiftName(i.s.shiftId)||'')+'</span>':'')+'</span>'+opsChip(i.status)+'</div>';
    });
    h+='</div>';
  });
  day.innerHTML=h;
}
async function opsShowRun(id){
  var r=_ops.runs[id];if(!r)return;
  var list=_ops.lists.find(function(l){return l.id===r.listId;})||{steps:[]};
  showM('<div class="shtitle">'+r.listName+'</div><div class="load-st">جارٍ التحميل...</div>');
  var photos=[];try{photos=await opsQuery('opsPhotos',[['runId','EQUAL',id]]);}catch(e){}
  var ph={};photos.forEach(function(p){ph[p.id]=p.data;});
  var h='<div class="shtitle">'+r.listName+'</div><div class="fs-12 c-text-2 mb-10">'+r.branchName+' · '+rsD(r.date)+(r.by?' · نفّذها: '+r.by:'')+(r.shiftName?' · شفت '+r.shiftName:'')+(r.doneAt?' · '+new Date(r.doneAt).toLocaleTimeString(RS_LOC,{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Riyadh'}):'')+'</div>';
  (list.steps||[]).forEach(function(st){
    var a=(r.answers||{})[st.id]||{},v=a.v;
    h+='<div class="p-8-0 bdt-1-solid-border"><div class="fs-12 fw-700 mb-4">'+st.name+'</div>';
    if(v==null||v===''){h+='<div class="fs-12 c-text-3">—</div>';}
    else if(OPS_MEDIA[st.type]){
      var data=ph[String(v).replace('media:','')]||'';
      if(/^data:image\//.test(data))h+='<img src="'+data+'" class="maxw-100p r-9"/>'+(a.live?'<div class="fs-11 c-ok mt-3">📷 تصوير مباشر من الكاميرا</div>':'')+opsMatchHtml((r.matches||{})[st.id]||a.match);
      else if(/^data:audio\//.test(data))h+='<audio controls src="'+data+'" class="w-100p"></audio>';
      else if(data)h+='<a href="'+data+'" download="file" class="fs-12">'+ic('paperclip')+'تنزيل الملف</a>';
      else h+='<div class="fs-12 c-text-3">حُذف الملف بعد '+arC(amt('opsKeepDays'),'يوم',1)+'</div>';
    }
    else if(st.type==='yes_no')h+='<div class="fs-13">'+(v===true||v==='true'?'نعم':'لا')+'</div>';
    else if(st.type==='ok'||st.type==='check')h+='<div class="fs-13 c-ok">✓ تم</div>';
    else if(st.type==='stopwatch')h+='<div class="fs-13">'+Math.floor(v/60)+' د '+(v%60)+' ث</div>';
    else h+='<div class="fs-13">'+esc(v)+(st.unit?' '+st.unit:'')+'</div>';
    h+='</div>';
  });
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
// حذف صور المهام الأقدم من 14 يوم (opsPhotos بس: السجل والصور المرجعية وباقي الصور ما تنلمس). الحذف نهائي.
// يشتغل لما المدير العام يفتح صفحة المهام، ولين 200 كل مرة. يقرا التاريخ بس وما ينزّل الصور
// PG_AUTO: حذف يومي لحاله أول ما يدخل المدير العام، ولين PG_MAX. شغّال بموافقة فاطمة (2/1/2027)
var PG_AUTO=true,PG_MAX=5000,_pgErr=false;
// اليوم من الخادم، عشان جوال تاريخه غلط ما يحذف صور جديدة. لو ما عرفناه ما نحذف شي
async function opsSrvDay(){
  var r=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:'opsLists'}],select:{fields:[{fieldPath:'active'}]},limit:1}})});
  var t=Date.parse(((r||[])[0]||{}).readTime||'');return isNaN(t)?'':new Date(t+3*36e5).toISOString().slice(0,10);
}
// فشل المسح يظهر، وما ينحسب إنه تم اليوم
function _pgFail(e){_pgErr=true;console.warn('purge',e);if(typeof fbToast==='function'){fbToast('تعذّر مسح صور المهام القديمة، وستُعاد المحاولة','err');setTimeout(function(){fbToast('');},5000);}}
async function opsPurgeCut(){
  // مدة الحفظ من الإعدادات لازم تنقرا فعلاً: لو القراءة فشلت ما نمسح على الافتراضي (14) وهي ممكن تكون أطول
  try{var lists=await attDoc('appLists','main');if(lists)_lists=lists;}catch(e){_pgFail(e);return '';}
  var srv=await opsSrvDay(),me=opsNow().date;if(!srv){_pgFail('no server date');return '';}
  return opsAddDays(srv<me?srv:me,-Math.max(14,amt('opsKeepDays')));
}
async function opsPurgeOld(max){
  if(curRole!=='super')return 0;
  var n=0;max=max||200;_pgErr=false;
  try{
    var cut=await opsPurgeCut();if(!/^\d{4}-\d{2}-\d{2}$/.test(cut))return 0;
    while(n<max){
      var r=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:'opsPhotos'}],select:{fields:[{fieldPath:'date'}]},where:_ltF('date','LESS_THAN',cut),orderBy:[{field:{fieldPath:'date'},direction:'ASCENDING'}],limit:Math.min(200,max-n)}})});
      var old=(r||[]).filter(function(x){var d=x&&x.document&&_rawDate(x.document);return d&&d<cut;}).map(function(x){return {delete:x.document.name};});
      if(!old.length)break;
      // الحذف وسطره في سجل التعديلات مع بعض: ما ينحذف شي بدون ما ينكتب
      var k=old.length,log={uid:_auth.uid,by:'admin',byName:'الرئيس التنفيذي',byDept:'',act:'delete',col:'opsPhotos',doc:'before_'+cut,label:'مسح '+arC(k,'صورة',1)+' قبل '+cut,ch:[],day:opsNow().date};
      old.push({update:{name:_auRoot()+'/auditLog/'+_auId(),fields:toF(log)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]});
      await _fbFetch(FB+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:old})});n+=k;
    }
  }catch(e){_pgFail(e);}
  return n;
}
async function opsPurgeAuto(){
  if(!PG_AUTO||curRole!=='super')return 0;
  var d=opsNow().date;try{if(localStorage.getItem('pgDay')===d)return 0;}catch(e){}
  var n=await opsPurgeOld(PG_MAX);
  if(!_pgErr)try{localStorage.setItem('pgDay',d);}catch(e){} // فشل؟ نعيد المحاولة مع الدخول الجاي
  return n;
}

// ── التقرير ──
function opsRenderReport(){
  var now=opsNow(),from=_ops.rFrom||opsAddDays(now.date,-6),to=_ops.rTo||now.date;
  var el=document.getElementById('ops-tab');
  el.innerHTML='<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr-auto gap-8 ai-end mb-12">'+
    '<div><label class="flbl">من</label><input type="date" class="m-0 finp" id="ops-rf" value="'+from+'"/></div>'+
    '<div><label class="flbl">إلى</label><input type="date" class="m-0 finp" id="ops-rt" value="'+to+'"/></div>'+
    '<button onclick="opsRunReport()" class="p-11-14 bg-navy c-fff bd-none r-10 fs-13 fw-700 cur-pointer">عرض</button></div><div id="ops-rep"></div>';
  opsRunReport();
}
async function opsRunReport(){
  var from=document.getElementById('ops-rf').value,to=document.getElementById('ops-rt').value;
  if(!from||!to||from>to){alert('الرجاء اختيار فترة صحيحة');return;}
  if(opsAddDays(from,92)<to){alert('أقصى فترة 3 أشهر');return;}
  _ops.rFrom=from;_ops.rTo=to;
  var out=document.getElementById('ops-rep');out.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var runs=await opsQuery('opsRuns',[['date','GREATER_THAN_OR_EQUAL',from],['date','LESS_THAN_OR_EQUAL',to]]);
  var idx=opsIndex(runs),now=opsNow(),br=opsAllBranches(),byB={},byL={};
  for(var d=from;d<=to;d=opsAddDays(d,1)){
    opsItemsFor(d,br,idx,now).forEach(function(i){
      var b=byB[i.b.id]=byB[i.b.id]||{n:i.b.name,done:0,missed:0},l=byL[i.s.listId]=byL[i.s.listId]||{n:i.s.listName,done:0,missed:0};
      if(i.status==='done'){b.done++;l.done++;}if(i.status==='missed'){b.missed++;l.missed++;}
    });
  }
  function table(title,m){
    var rows=Object.keys(m).map(function(k){return m[k];}).sort(function(a,b){return (b.done/(b.done+b.missed||1))-(a.done/(a.done+a.missed||1));});
    if(!rows.length)return '';
    return '<div class="sechd">'+title+'</div><div class="p-4-12 mb-12 card">'+rows.map(function(r){
      var p=r.done+r.missed?Math.round(r.done/(r.done+r.missed)*100):0;
      return '<div class="p-8-0 bdb-1-solid-border"><div class="d-flex jc-space-between fs-12 mb-4"><b>'+r.n+'</b><span>'+r.done+' اكتملت · '+r.missed+' فائتة · <b class="c-brand">'+opsPct(r.done,r.missed)+'</b></span></div>'+
        '<div class="h-6 bg-surface-2 r-3 of-hidden"><div style="height:100%;width:'+p+'%;background:'+(p>=80?'#16A34A':p>=50?'#D97706':'#DC2626')+';"></div></div></div>';}).join('')+'</div>';
  }
  out.innerHTML=(table('حسب الفرع',byB)+table('حسب القائمة',byL))||'<div class="empty-st">لا توجد مهام في هذه الفترة</div>';
}

// ── القوائم ──
function opsRenderLists(){
  var el=document.getElementById('ops-tab');
  var act=_ops.lists.filter(function(l){return l.active!==false;});
  var h='<button onclick="opsEditList(\'\')" class="w-100p p-12 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer mb-12 d-flex ai-center jc-center gap-6">'+(window.rsIcon?rsIcon('plus',18):'')+'قائمة جديدة</button>';
  var haveEn={};act.forEach(function(l){if(l.nameEn)haveEn[l.nameEn]=1;});
  var left=OPS_SEED_RM.filter(function(x){return !haveEn[x.en];}).length,oldN=act.filter(function(l){return l.desc==='من ريموتلي';}).length;
  if(left||oldN)h+='<button onclick="opsImportRemotely()" class="w-100p p-10 bg-brand-soft c-brand bd-none r-11 fs-12 fw-700 cur-pointer mb-12 d-flex ai-center jc-center gap-6">'+(window.rsIcon?rsIcon('download',17):'')+(left?'استيراد قوائم ريموتلي الحالية ('+arC(left,'قائمة')+' مع الجدولة)':'إيقاف قوائم الاستيراد القديم ('+oldN+')')+'</button>';
  if(!act.length)h+='<div class="empty-st">لا توجد قوائم</div>';
  var refLeft=opsRefSeedLeft(act);
  if(refLeft)h+='<button onclick="opsImportRefs()" class="w-100p p-10 bg-brand-soft c-brand bd-none r-11 fs-12 fw-700 cur-pointer mb-12 d-flex ai-center jc-center gap-6">'+(window.rsIcon?rsIcon('camera',17):'')+'استيراد الصور المرجعية من الإدارة ('+arC(refLeft,'خطوة')+')</button>';
  var _i;
  act.forEach(function(l){
    h+='<div class="card rs-in list-row" style="--i:'+(_i=(typeof _i==='number'?_i+1:0))+';margin-bottom:8px;"><span class="list-ico">'+(window.rsIcon?rsIcon('list',20):'')+'</span><div class="flex-1 minw-0"><b class="fs-14">'+l.name+'</b>'+(l.nameEn?'<div dir="ltr" class="fs-11_5 c-text-2 ta-right">'+esc(l.nameEn)+'</div>':'')+'<div class="fs-12 c-text-3 mt-2">'+arC((l.steps||[]).length,'خطوة')+(l.desc?' · '+l.desc:'')+'</div></div>'+
      '<button data-id="'+l.id+'" onclick="opsEditList(this.getAttribute(\'data-id\'))" class="p-8-13 bg-brand-soft c-brand bd-none r-8 fs-12 fw-700 cur-pointer">تعديل</button></div>';
  });
  el.innerHTML=h;
}
function opsStepRow(st,i){
  var types=Object.keys(OPS_TYPES).map(function(k){return '<option value="'+k+'"'+(st.type===k?' selected':'')+'>'+OPS_TYPES[k]+'</option>';}).join('');
  var extra=st.type==='select'?(st.options||[]).join('، '):st.type==='number'?((st.min!=null?st.min:'')+'-'+(st.max!=null?st.max:'')+' '+(st.unit||'')).trim().replace(/^-$/,''):'';
  return '<div class="bd-1-solid-border r-10 p-9 mb-8 ops-step">'+
    '<div class="d-flex gap-6 mb-6"><input class="m-0 flex-1 finp os-name" value="'+esc(st.name||'')+'" placeholder="اسم الخطوة"/>'+
    '<button onclick="this.closest(\'.ops-step\').remove()" class="flex-none w-40 bg-bad-soft c-bad bd-none r-8 cur-pointer">✕</button></div>'+
    '<input class="m-0-0-6 fs-13 finp os-name-en" dir="ltr" value="'+esc(st.nameEn||'')+'" placeholder="Step name in English (optional)"/>'+
    '<div class="d-grid cols-1fr-auto gap-6 ai-center"><select class="m-0 finp os-type" onchange="var x=this.closest(\'.ops-step\').querySelector(\'.os-extra\');x.style.display=(this.value===\'select\'||this.value===\'number\')?\'block\':\'none\';x.placeholder=this.value===\'select\'?\'الخيارات، بينها فاصلة\':\'المدى والوحدة مثل 0-10 درجة\';">'+types+'</select>'+
    '<label class="fs-12 ws-nowrap"><input type="checkbox" class="os-req"'+(st.required!==false?' checked':'')+'/> إجبارية</label></div>'+
    '<input class="finp os-extra" value="'+esc(extra)+'" placeholder="'+(st.type==='number'?'المدى والوحدة مثل 0-10 درجة':'الخيارات، بينها فاصلة')+'" style="margin:6px 0 0;display:'+(st.type==='select'||st.type==='number'?'block':'none')+';"/>'+
    (OPS_CAM[st.type]?(window._opsEditId&&st.id?'<button type="button" class="ref-btn" data-sid="'+esc(st.id)+'" onclick="opsRefs(this.getAttribute(\'data-sid\'))">'+(window.rsIcon?rsIcon('camera',15):'')+'الصور المرجعية ('+(st.refCount||0)+' من '+OPS_REF_MAX+')</button>':'<div class="fs-11 c-text-3 mt-6">يجب حفظ القائمة أولاً لإضافة صور مرجعية لهذه الخطوة</div>'):'')+
    '<input type="hidden" class="os-refc" value="'+(st.refCount||0)+'"/><input type="hidden" class="os-refn" value="'+esc(st.refNote||'')+'"/><input type="hidden" class="os-desc" value="'+esc(st.desc||'')+'"/>'+
    '<input type="hidden" class="os-id" value="'+esc(st.id||('s'+Date.now().toString(36)+i))+'"/></div>';
}
function opsEditList(id){
  var l=_ops.lists.find(function(x){return x.id===id;})||{name:'',desc:'',steps:[{type:'photo',required:true}]};
  window._opsEditId=id;
  var h='<div class="shtitle">'+(id?'تعديل قائمة':'قائمة جديدة')+'</div>'+
    '<label class="flbl">اسم القائمة</label><input class="finp" id="ol-name" value="'+esc(l.name)+'"/>'+
    '<label class="flbl">الاسم بالإنجليزي (اختياري، يظهر عند اختيار English)</label><input class="finp" id="ol-name-en" dir="ltr" value="'+esc(l.nameEn||'')+'"/>'+
    '<label class="flbl">وصف (اختياري)</label><input class="finp" id="ol-desc" value="'+esc(l.desc||'')+'"/>'+
    '<div class="sechd">الخطوات</div><div id="ol-steps">'+(l.steps||[]).map(opsStepRow).join('')+'</div>'+
    '<button onclick="document.getElementById(\'ol-steps\').insertAdjacentHTML(\'beforeend\',opsStepRow({type:\'photo\',required:true},Date.now()))" class="w-100p p-9 bg-surface-2 bd-none r-10 fs-12 fw-700 cur-pointer mb-10">+ خطوة</button>'+
    '<div class="fbrow">'+(id?'<button class="c-bad fcancel" onclick="opsArchiveList()">حذف</button>':'')+'<button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSaveList()">حفظ</button></div>';
  showM(h);
}
async function opsSaveList(){
  var name=document.getElementById('ol-name').value.trim();if(!name){alert('اسم القائمة مطلوب');return;}
  var steps=[],bad='';
  document.querySelectorAll('#ol-steps .ops-step').forEach(function(row){
    var st={id:row.querySelector('.os-id').value,name:row.querySelector('.os-name').value.trim(),type:row.querySelector('.os-type').value,required:row.querySelector('.os-req').checked};
    var en=row.querySelector('.os-name-en');if(en&&en.value.trim())st.nameEn=en.value.trim();
    var rc=parseInt((row.querySelector('.os-refc')||{}).value,10)||0;if(rc)st.refCount=rc;
    var rn=((row.querySelector('.os-refn')||{}).value||'').trim();if(rn)st.refNote=rn;
    var ds=(row.querySelector('.os-desc')||{}).value||'';if(ds)st.desc=ds;
    var ex=row.querySelector('.os-extra').value.trim();
    if(!st.name)bad='اسم كل خطوة مطلوب';
    if(st.type==='select'){st.options=ex.split(/[،,]/).map(function(x){return x.trim();}).filter(Boolean);if(st.options.length<2)bad='خطوة الاختيار تحتاج خيارين على الأقل';}
    if(st.type==='number'&&ex){var m=ex.match(/^\s*(-?[\d.]+)?\s*-\s*(-?[\d.]+)?\s*(.*)$/);if(m){if(m[1])st.min=parseFloat(m[1]);if(m[2])st.max=parseFloat(m[2]);if(m[3])st.unit=m[3].trim();}else st.unit=ex;}
    steps.push(st);
  });
  if(!steps.length)bad='يجب إضافة خطوة واحدة على الأقل';
  if(bad){alert(bad);return;}
  document.getElementById('fok').disabled=true;
  var data={name:name,nameEn:(document.getElementById('ol-name-en').value||'').trim(),desc:document.getElementById('ol-desc').value.trim(),steps:steps,active:true,updatedAt:new Date().toISOString()};
  var id=window._opsEditId;
  if(id){await fbUp('opsLists',id,data);
    // اسم القائمة في الجدولات
    for(var i=0;i<_ops.scheds.length;i++)if(_ops.scheds[i].listId===id&&_ops.scheds[i].listName!==name)await fbUp('opsSchedules',_ops.scheds[i].id,{listName:name});
  }else{data.createdAt=data.updatedAt;await fbAdd('opsLists',data);}
  await opsLoadDefs(true);closeM();renderOpsAdmin();
}
async function opsArchiveList(){
  var id=window._opsEditId;if(!confirm('حذف القائمة وإيقاف جدولاتها؟ التنفيذات السابقة تبقى في التقرير.'))return;
  var today=opsNow().date;
  await fbUp('opsLists',id,{active:false});
  for(var i=0;i<_ops.scheds.length;i++){var s=_ops.scheds[i];if(s.listId===id&&s.active!==false)await fbUp('opsSchedules',s.id,{active:false,until:today});}
  await opsLoadDefs(true);closeM();renderOpsAdmin();
}

// ── الجدولة ──
function opsRenderScheds(){
  var el=document.getElementById('ops-tab'),br=opsAllBranches(),bn={};br.forEach(function(b){bn[b.id]=b.name;});
  var act=_ops.scheds.filter(function(s){return s.active!==false;}).sort(function(a,b){return opsMin(a.start)-opsMin(b.start);});
  var h='<button onclick="opsNewSched()" class="w-100p p-12 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer mb-12 d-flex ai-center jc-center gap-6">'+(window.rsIcon?rsIcon('plus',18):'')+'جدولة جديدة</button>';
  if(!act.length)h+='<div class="empty-st">لا توجد جدولات</div>';
  act.forEach(function(s){
    var days=(s.days||[]).length===7?'كل يوم':(s.days||[]).map(function(d){return OPS_DAYS[d];}).join('، ');
    h+='<div class="mb-8 card rs-in"><div class="d-flex jc-space-between ai-center gap-8"><div class="list-row"><span class="list-ico">'+(window.rsIcon?rsIcon('calendar',20):'')+'</span><b class="fs-14">'+s.listName+'</b></div>'+
      '<button data-id="'+s.id+'" onclick="opsStopSched(this.getAttribute(\'data-id\'))" class="p-5-10 bg-bad-soft c-bad bd-none r-8 fs-11 fw-700 cur-pointer">إيقاف</button></div>'+
      '<div class="d-flex wrap-wrap gap-6 mt-10 fs-12 c-text-2">'+
        '<span class="d-inline-flex ai-center gap-5 bg-surface-2 r-99 p-4-10">'+(window.rsIcon?rsIcon('clock',14):'')+'<span class="dir-ltr">'+s.start+' – '+opsEndTxt(s)+'</span>'+(opsOver(s)?' (بعد 12 ليلاً)':'')+'</span>'+
        '<span class="d-inline-flex ai-center gap-5 bg-surface-2 r-99 p-4-10">'+(window.rsIcon?rsIcon('calendar',14):'')+days+'</span>'+
        '<span class="d-inline-flex ai-center gap-5 bg-warn-soft c-warn r-99 p-4-10">'+(window.rsIcon?rsIcon('clock',14):'')+(s.shiftId?'شفت '+esc(opsShiftName(s.shiftId)||s.shiftId):'كل الشفتات')+'</span>'+
        (s.branchIds||[]).map(function(b){return '<span class="d-inline-flex ai-center gap-5 bg-brand-soft c-brand r-99 p-4-10">'+(window.rsIcon?rsIcon('branch',14):'')+(bn[b]||b)+'</span>';}).join('')+'</div></div>';
  });
  el.innerHTML=h;
}
function opsNewSched(){
  var lists=_ops.lists.filter(function(l){return l.active!==false;});
  if(!lists.length){alert('يجب إضافة قائمة أولاً');return;}
  var h='<div class="shtitle">جدولة جديدة</div><label class="flbl">القائمة</label><select class="finp" id="os-list">'+lists.map(function(l){return '<option value="'+l.id+'">'+l.name+'</option>';}).join('')+'</select>'+
    '<div class="d-grid cols-1fr-1fr gap-8"><div><label class="flbl">تبدأ الساعة</label><input class="finp" id="os-start" type="time" value="10:00"/></div>'+
    '<div><label class="flbl">مدة السماح (دقيقة)</label><input class="finp" id="os-win" type="number" min="5" max="1440" value="60"/></div></div>'+
    '<div class="ui-hint mb-10">يمكن أن تمتد القائمة بعد 12 ليلاً حتى 4 فجراً، وتُحسب على اليوم الذي بدأت فيه.</div>'+
    '<label class="flbl">الشفت</label><select class="finp" id="os-shift"><option value="">كل الشفتات</option>'+opsShifts().map(function(x){return '<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">الأيام</label><div class="d-flex wrap-wrap gap-6 mb-10">'+OPS_DAYS.map(function(d,i){return '<label class="fs-12 bg-surface-2 p-6-10 r-8"><input type="checkbox" class="os-day" value="'+i+'" checked/> '+d+'</label>';}).join('')+'</div>'+
    '<label class="flbl">الفروع</label><label class="fs-12 d-block mb-6"><input type="checkbox" onchange="document.querySelectorAll(\'.os-br\').forEach(function(c){c.checked=this.checked;}.bind(this))"/> كل الفروع</label>'+
    '<div class="maxh-180 ofy-auto mb-10">'+opsAllBranches().map(function(b){return '<label class="d-block fs-12 p-4-0"><input type="checkbox" class="os-br" value="'+esc(b.id)+'"/> '+b.name+'</label>';}).join('')+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSaveSched()">حفظ</button></div>';
  showM(h);
}
async function opsSaveSched(){
  var lid=document.getElementById('os-list').value,l=_ops.lists.find(function(x){return x.id===lid;});
  var days=[].map.call(document.querySelectorAll('.os-day:checked'),function(c){return parseInt(c.value,10);});
  var brs=[].map.call(document.querySelectorAll('.os-br:checked'),function(c){return c.value;});
  var start=document.getElementById('os-start').value,win=parseInt(document.getElementById('os-win').value,10)||60;
  if(!/^\d\d:\d\d$/.test(start)){alert('وقت البداية مطلوب');return;}
  if(!days.length){alert('يجب اختيار يوم واحد على الأقل');return;}
  if(!brs.length){alert('يجب اختيار فرع واحد على الأقل');return;}
  if(opsMin(start)+win>OPS_END_MAX){alert('آخر وقت لإنجاز القائمة هو الساعة 4 فجراً. الرجاء تقليل المدة.');return;}
  document.getElementById('fok').disabled=true;
  var shEl=document.getElementById('os-shift'),shId=shEl?shEl.value:'';
  await fbAdd('opsSchedules',{listId:lid,listName:l.name,start:start,windowMin:win,days:days,branchIds:brs,shiftId:shId,from:opsNow().date,active:true,createdAt:new Date().toISOString()});
  await opsLoadDefs(true);closeM();renderOpsAdmin();
}
async function opsStopSched(id){
  if(!confirm('إيقاف الجدولة ابتداءً من الغد؟ تبقى مهام اليوم.'))return;
  await fbUp('opsSchedules',id,{active:false,until:opsNow().date});
  await opsLoadDefs(true);renderOpsAdmin();
}

// ── دخول الفروع (يوزر لكل شفت) ──
function opsRenderLogins(){
  var el=document.getElementById('ops-tab'),auth=(_appCfg&&_appCfg.branchAuth)||{},sa=(_appCfg&&_appCfg.shiftAuth)||{},shifts=opsShifts();
  var ic=function(k,n){return window.rsIcon?rsIcon(k,n):'';};
  var h='<div class="fs-12 c-text-2 mb-10 lh-1_7">لكل شفت في كل فرع حساب مستقل (كلمة سر من 10 أرقام) يعرض مهام فرعه وشفته فقط، والتنفيذ يُحفظ باسم الشفت. «إيقاف مؤقت» يمنع الدخول حتى «تشغيل»، و«إلغاء» يحذف الحساب نهائياً.</div>';
  h+='<div class="mb-12 card rs-in"><div class="d-flex jc-space-between ai-center gap-8"><b class="fs-14 d-inline-flex ai-center gap-6">'+ic('clock',18)+'الشفتات</b>'+
    '<button onclick="opsEditShifts()" class="p-7-12 bg-brand-soft c-brand bd-none r-8 fs-12 fw-700 cur-pointer">تعديل</button></div>'+
    '<div class="d-flex wrap-wrap gap-6 mt-9">'+shifts.map(function(x){return '<span class="shift-tag">'+esc(x.name)+(x.nameEn?' · <span dir="ltr">'+esc(x.nameEn)+'</span>':'')+'</span>';}).join('')+'</div></div>';
  var pz=(_appCfg&&_appCfg.opsPaused)||{},p10=(_appCfg&&_appCfg.shiftPin10)||{},nOld=0;
  opsAllBranches().forEach(function(b){var m=sa[b.id]||{};shifts.forEach(function(x){if(m[x.id]&&!p10[m[x.id]])nOld++;});if(auth[b.id]&&!p10[auth[b.id]])nOld++;});
  // قواعد الأمان ما تفتح شاشة الفرع إلا للحساب اللي كلمته في shiftPin10 (isBranch في firestore.rules)
  if(nOld)h+=UI.note('عدد حسابات الفروع بكلمة سر قديمة: '+nOld+'. الكلمة القديمة لا تفتح شاشة الفرع. يجب توليد كلمة من 10 أرقام من «تغيير» وتسليمها للشفت قبل دوامه.','warn','alert');
  if(window.spBtn)h+=spBtn(); // توليد كلمات جديدة لكل الشفتات القديمة مرة واحدة (js/shiftpins.js)
  opsAllBranches().forEach(function(b){
    var m=sa[b.id]||{},on=shifts.filter(function(x){return m[x.id];}).length,pb=pz[b.id]||{};
    var nPz=shifts.filter(function(x){return m[x.id]&&pb[x.id];}).length;
    h+='<div class="mb-8 card rs-in"><div class="mb-8 list-row"><span class="list-ico" style="'+(on||auth[b.id]?'background:#ECFDF5;color:#16A34A;':'')+'">'+ic(on||auth[b.id]?'lock':'key',20,1)+'</span><div class="flex-1"><b class="fs-14">'+b.name+'</b><div class="fs-12 mt-2 c-text-2">الشفتات المفعّلة: '+on+' من '+shifts.length+(nPz?' · <span class="c-warn">الموقوفة: '+nPz+'</span>':'')+'</div></div></div>';
    if(on)h+='<div class="d-flex gap-6 mb-8"><button data-id="'+esc(b.id)+'" data-p="'+(nPz===on?'0':'1')+'" onclick="opsPauseBranch(this)" class="flex-1 p-7-10 '+(nPz===on?'bg-ok-soft c-ok':'bg-warn-soft c-warn')+' bd-none r-8 fs-12 fw-700 cur-pointer">'+(nPz===on?'تشغيل الفرع':'إيقاف الفرع مؤقتاً')+'</button>'+
      '<button data-id="'+esc(b.id)+'" data-n="'+esc(b.name)+'" onclick="opsCancelBranch(this)" class="flex-1 p-7-10 bg-bad-soft c-bad bd-none r-8 fs-12 fw-700 cur-pointer">إلغاء دخول الفرع</button></div>';
    shifts.forEach(function(x){
      var paused=m[x.id]&&pb[x.id];
      h+='<div class="cur-default ops-row"><span class="flex-1">'+esc(x.name)+'</span><span style="font-size:12px;color:'+(paused?'#B45309':m[x.id]?'#16A34A':'#8E8E93')+';">'+(paused?'موقوف':m[x.id]?'مفعّل'+(p10[m[x.id]]?'':' · كلمة قديمة'):'بدون حساب')+'</span>'+
        (m[x.id]?'<button data-id="'+esc(b.id)+'" data-shift="'+esc(x.id)+'" data-p="'+(paused?'0':'1')+'" onclick="opsPauseShift(this)" class="p-6-10 '+(paused?'bg-ok-soft c-ok':'bg-warn-soft c-warn')+' bd-none r-8 fs-12 fw-700 cur-pointer">'+(paused?'تشغيل':'إيقاف')+'</button>'+
          '<button data-id="'+esc(b.id)+'" data-shift="'+esc(x.id)+'" onclick="opsCancelShift(this)" class="p-6-10 bg-bad-soft c-bad bd-none r-8 fs-12 fw-700 cur-pointer">إلغاء</button>':'')+
        '<button data-id="'+esc(b.id)+'" data-n="'+esc(b.name)+'" data-shift="'+esc(x.id)+'" onclick="opsBranchPin(this)" class="p-6-12 bg-brand-soft c-brand bd-none r-8 fs-12 fw-700 cur-pointer">'+(m[x.id]?'تغيير':'تفعيل')+'</button></div>';
    });
    if(auth[b.id])h+='<div class="cur-default ops-row"><span class="flex-1">دخول عام قديم (كل الشفتات)</span><button data-id="'+esc(b.id)+'" onclick="opsStopLegacy(this.getAttribute(\'data-id\'))" class="p-6-12 bg-bad-soft c-bad bd-none r-8 fs-12 fw-700 cur-pointer">إيقاف</button></div>';
    h+='</div>';
  });
  el.innerHTML=h;
}
function opsEditShifts(){
  var rows=opsShifts().map(function(x){return opsShiftRow(x);}).join('');
  showM('<div class="shtitle">الشفتات</div><div class="fs-12 c-text-2 mb-10">الاسم بالعربي والإنجليزي. حذف الشفت يوقف حساباته.</div><div id="sh-rows">'+rows+'</div>'+
    '<button onclick="document.getElementById(\'sh-rows\').insertAdjacentHTML(\'beforeend\',opsShiftRow({}))" class="w-100p p-9 bg-surface-2 bd-none r-10 fs-12 fw-700 cur-pointer mb-10">+ شفت</button>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSaveShifts()">حفظ</button></div>');
}
function opsShiftRow(x){
  return '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr-40 gap-6 mb-6 sh-row"><input class="m-0 finp sh-n" value="'+esc(x.name||'')+'" placeholder="الصباحي"/>'+
    '<input class="m-0 finp sh-en" dir="ltr" value="'+esc(x.nameEn||'')+'" placeholder="Morning"/>'+
    '<button onclick="this.closest(\'.sh-row\').remove()" class="bg-bad-soft c-bad bd-none r-8 cur-pointer">✕</button><input type="hidden" class="sh-id" value="'+esc(x.id||('sh'+Date.now().toString(36)+Math.floor(Math.random()*100)))+'"/></div>';
}
async function opsSaveShifts(){
  var out=[],bad='';
  document.querySelectorAll('#sh-rows .sh-row').forEach(function(r){
    var n=r.querySelector('.sh-n').value.trim(),en=r.querySelector('.sh-en').value.trim();
    if(!n)bad='اسم كل شفت مطلوب';out.push({id:r.querySelector('.sh-id').value,name:n,nameEn:en});
  });
  if(!out.length)bad='المطلوب شفت واحد على الأقل';
  if(bad){alert(bad);return;}
  document.getElementById('fok').disabled=true;
  try{
    var keep={};out.forEach(function(x){keep[x.id]=1;});
    var sa=JSON.parse(JSON.stringify((_appCfg&&_appCfg.shiftAuth)||{}));
    for(var bid in sa){for(var sid in sa[bid]){if(!keep[sid]){try{await fbDel('roles',sa[bid][sid]);}catch(e){}delete sa[bid][sid];}}}
    // الاسم الجديد يوصل لحسابات الشفت
    for(var b2 in sa){for(var s2 in sa[b2]){var x=out.find(function(y){return y.id===s2;});if(x)try{await fbUp('roles',sa[b2][s2],{shiftName:x.name,shiftNameEn:x.nameEn});}catch(e){}}}
    await fbUp('appConfig','main',{shifts:out,shiftAuth:sa});_appCfg.shifts=out;_appCfg.shiftAuth=sa;
    closeM();renderOpsAdmin();
  }catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}
// ── إيقاف مؤقت / إلغاء نهائي ليوزرات الشفتات ──
// المؤقت: roles/{uid}.paused = 'yes' (القواعد تمنعه) + appConfig/main.opsPaused {branchId:{shiftId:true}} للعرض
async function _opsSetPaused(bid,sids,on){
  var sa=(_appCfg&&_appCfg.shiftAuth)||{},m=sa[bid]||{};
  var pz=JSON.parse(JSON.stringify((_appCfg&&_appCfg.opsPaused)||{})),pb=pz[bid]=pz[bid]||{};
  for(var i=0;i<sids.length;i++){var sid=sids[i];if(!m[sid])continue;
    await fbUp('roles',m[sid],{paused:on?'yes':''});
    if(on)pb[sid]=true;else delete pb[sid];}
  if(!Object.keys(pb).length)delete pz[bid];
  await fbUp('appConfig','main',{opsPaused:pz});_appCfg.opsPaused=pz;
}
async function opsPauseShift(btn){
  var on=btn.getAttribute('data-p')==='1';btn.disabled=true;
  try{await _opsSetPaused(btn.getAttribute('data-id'),[btn.getAttribute('data-shift')],on);}catch(e){alert('تعذّر: '+(e&&e.message||''));}
  renderOpsAdmin();
}
async function opsPauseBranch(btn){
  var bid=btn.getAttribute('data-id'),on=btn.getAttribute('data-p')==='1',m=((_appCfg&&_appCfg.shiftAuth)||{})[bid]||{};
  if(on&&!confirm('إيقاف كل شفتات الفرع مؤقتاً؟ يتوقف الدخول حتى «تشغيل الفرع».'))return;
  btn.disabled=true;
  try{await _opsSetPaused(bid,Object.keys(m),on);}catch(e){alert('تعذّر: '+(e&&e.message||''));}
  renderOpsAdmin();
}
async function _opsCancel(bid,sids){
  var sa=JSON.parse(JSON.stringify((_appCfg&&_appCfg.shiftAuth)||{})),m=sa[bid]||{};
  var pz=JSON.parse(JSON.stringify((_appCfg&&_appCfg.opsPaused)||{}));
  for(var i=0;i<sids.length;i++){var sid=sids[i];if(m[sid]){try{await fbDel('roles',m[sid]);}catch(e){}}delete m[sid];if(pz[bid])delete pz[bid][sid];}
  if(!Object.keys(m).length)delete sa[bid];
  if(pz[bid]&&!Object.keys(pz[bid]).length)delete pz[bid];
  await fbUp('appConfig','main',{shiftAuth:sa,opsPaused:pz});_appCfg.shiftAuth=sa;_appCfg.opsPaused=pz;
}
async function opsCancelShift(btn){
  if(!confirm('إلغاء حساب هذا الشفت نهائياً؟ تتوقف كلمة السر، ويمكن تفعيله لاحقاً بكلمة جديدة.'))return;
  btn.disabled=true;
  try{await _opsCancel(btn.getAttribute('data-id'),[btn.getAttribute('data-shift')]);}catch(e){alert('تعذّر: '+(e&&e.message||''));}
  renderOpsAdmin();
}
async function opsCancelBranch(btn){
  var bid=btn.getAttribute('data-id'),m=((_appCfg&&_appCfg.shiftAuth)||{})[bid]||{};
  if(!confirm('إلغاء دخول كل شفتات «'+btn.getAttribute('data-n')+'» نهائياً؟ لا يُحذف الفرع ولا سجلاته.'))return;
  btn.disabled=true;
  try{await _opsCancel(bid,Object.keys(m));}catch(e){alert('تعذّر: '+(e&&e.message||''));}
  renderOpsAdmin();
}
async function opsStopLegacy(bid){
  if(!confirm('إيقاف الدخول العام القديم لهذا الفرع؟ يصبح الدخول بحسابات الشفتات.'))return;
  var auth=Object.assign({},(_appCfg&&_appCfg.branchAuth)||{}),old=auth[bid];
  if(old){try{await fbDel('roles',old);}catch(e){}}
  delete auth[bid];await fbUp('appConfig','main',{branchAuth:auth});_appCfg.branchAuth=auth;renderOpsAdmin();
}
function opsBranchPin(btn){
  var sh=btn.getAttribute('data-shift')||'';
  window._opsPinB={id:btn.getAttribute('data-id'),name:btn.getAttribute('data-n'),shift:sh};
  showM('<div class="shtitle">كلمة سر — '+esc(window._opsPinB.name)+(sh?' · شفت '+esc(opsShiftName(sh)):'')+'</div>'+pcField('ob-pin')+
    '<div class="fs-11 c-text-3 mb-10">يجب حفظها في مكان آمن قبل المتابعة. تتوقف الكلمة القديمة. لكل شفت كلمة مختلفة.</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSaveBranchPin()">حفظ</button></div>');
}
async function opsSaveBranchPin(){
  var pr=pcRead('ob-pin'),pin=pr.pin,b=window._opsPinB;
  if(!pin||pr.err){alert(pin?'كلمة السر: '+pr.err:'كلمة السر مطلوبة');return;}
  var btn=document.getElementById('fok');btn.disabled=true;
  try{await opsSetBranchPin(b,pin);closeM();renderOpsAdmin();}
  catch(e){alert((e&&e.pc?'':'تعذّر الحفظ: ')+(e&&e.message||''));btn.disabled=false;}
}
// كلمة جديدة لحساب شفت (أو الدخول العام القديم للفرع): حساب دخول جديد، والقديم يتوقف. لا يُحذف الشفت ولا سجلاته.
// b = {id, name, shift}. يستخدمه opsSaveBranchPin، وتوليد الكلمات للكل في js/shiftpins.js
async function opsSetBranchPin(b,pin){
  var uid=await pcAccount(pin),old='';
  var shObj=opsShifts().find(function(x){return x.id===b.shift;})||{};
  var role={role:'branch',branchId:b.id,branchName:b.name};
  if(b.shift){role.shiftId=b.shift;role.shiftName=shObj.name||'';role.shiftNameEn=shObj.nameEn||'';}
  if(b.shift&&(((_appCfg&&_appCfg.opsPaused)||{})[b.id]||{})[b.shift])role.paused='yes'; // تغيير الكلمة ما يشغّل الشفت الموقوف
  await fbUp('roles',uid,role);
  var p10=Object.assign({},(_appCfg&&_appCfg.shiftPin10)||{});
  if(b.shift){
    var sa=JSON.parse(JSON.stringify((_appCfg&&_appCfg.shiftAuth)||{})),m=sa[b.id]=sa[b.id]||{};old=m[b.shift]||'';
    m[b.shift]=uid;
    if(old)delete p10[old];p10[uid]=true;
    await fbUp('appConfig','main',{shiftAuth:sa,shiftPin10:p10});_appCfg.shiftAuth=sa;_appCfg.shiftPin10=p10;
  }else{
    var auth=Object.assign({},(_appCfg&&_appCfg.branchAuth)||{});old=auth[b.id]||'';
    auth[b.id]=uid;if(old)delete p10[old];p10[uid]=true; // قواعد الأمان تفتح شاشة الفرع للي في shiftPin10 بس
    await fbUp('appConfig','main',{branchAuth:auth,shiftPin10:p10});_appCfg.branchAuth=auth;_appCfg.shiftPin10=p10;
  }
  pcUsed(uid);if(old)await pcKill([old]);
  return uid;
}

// ══ صفحة الفرع ══
// keep: بعد ما تخلص مهمة، نرسم الشاشة من اللي عندنا وما نقرا شي من جديد (كان 57 قراءة بعد كل مهمة)
async function opsBranchInit(keep){
  keep=keep===true&&_ops.day===opsNow().date&&!!_ops.scheds.length;
  rsApplyLang();
  var sh=curBranch.shiftId?(L(curBranch.shiftName,curBranch.shiftNameEn)||''):'';
  document.getElementById('br-title').textContent=curBranch.name+(sh?' · '+sh:'');
  var body=document.getElementById('br-body');if(!keep)body.innerHTML='<div class="load-st">'+L('جارٍ التحميل...','Loading...')+'</div>';
  try{
    if(!keep)await opsLoadDefs(true);
    var now=opsNow();
    // بعد 12 الليل: قوائم أمس اللي وقتها يعدّي 12 تبقى ظاهرة لين 4 الفجر
    var me=[{id:curBranch.id,name:curBranch.name}],yd=opsAddDays(now.date,-1),late=now.min<240?opsItemsFor(yd,me,{},now).filter(function(x){return opsOver(x.s);}):[];
    if(!keep){
      var rq=[now.date].concat(late.length?[yd]:[]).map(function(d){return opsQuery('opsRuns',[['branchId','EQUAL',curBranch.id],['date','EQUAL',d]]);});
      _ops.runs=opsIndex([].concat.apply([],await Promise.all(rq)));
    }
    _ops.day=now.date;
    var items=opsItemsFor(now.date,me,_ops.runs,now);
    if(late.length){late=opsItemsFor(yd,me,_ops.runs,now).filter(function(x){return opsOver(x.s);});items=late.concat(items);}
    // يوزر الشفت يشوف مهام شفته والمهام اللي لكل الشفتات
    if(curBranch.shiftId)items=items.filter(function(x){return !x.s.shiftId||x.s.shiftId===curBranch.shiftId;});
    _ops.branchItems=items;
    var td=items.filter(function(x){return x.date===now.date;}),bd=td.filter(function(x){return x.status==='done';}).length,bo=items.filter(function(x){return x.status==='open';}).length;
    var h='<div class="bg-surface r-14 sh-0-1-3-rgba-0-0-0-_06 p-13 mb-12 bsum"><div class="d-flex jc-space-between ai-center mb-8"><b class="fs-15">'+L(OPS_DAYS[opsDow(now.date)],OPS_DAYS_EN[opsDow(now.date)])+' <span class="fw-500 c-text-2 fs-13">'+rsD(now.date)+'</span></b>'+
      '<span class="fs-13 fw-700 c-ok">'+L('اكتملت '+bd+' من '+td.length,'Done '+bd+' of '+td.length)+'</span></div>'+opsBar(bd,td.length)+
      (bo?'<div class="fs-12 c-brand fw-700 mt-8">'+L('👇 المهام المتاحة حالياً للبدء: '+bo,'👇 '+bo+' task'+(bo>1?'s':'')+' open now. Tap to start')+'</div>':'')+'</div>';
    if(!items.length)h+='<div class="empty-st">'+L('لا توجد مهام اليوم','No tasks today')+'</div>';
    items.forEach(function(i,k){
      var can=i.status==='open',nm=opsLName(opsListById(i.s.listId),i.s.listName);
      h+='<div class="card'+(can?' ops-open-pulse':'')+'" '+(can?'onclick="opsOpenRun('+k+')" style="cursor:pointer;':'style="')+'padding:13px;margin-bottom:8px;display:flex;align-items:center;gap:10px;'+(can?'border:2px solid var(--brand);':'')+'">'+
        '<div class="flex-none ta-center dir-ltr fs-12 c-text-2 lh-1_3">'+i.s.start+'<br>'+opsEndTxt(i.s)+'</div>'+
        '<div class="flex-1"><b class="fs-14">'+nm+'</b>'+(i.date<now.date?'<div class="fs-11 c-warn fw-700">'+L('من يوم '+OPS_DAYS[opsDow(i.date)],'From '+OPS_DAYS_EN[opsDow(i.date)])+'</div>':'')+(i.run&&i.run.by?'<div class="fs-11 c-text-3">'+esc(i.run.by)+'</div>':'')+'</div>'+(can?'<span class="flex-none bg-navy c-fff fs-13 fw-700 p-9-14 r-10">'+L('بدء ←','Start →')+'</span>':opsChip(i.status))+'</div>';
    });
    if(window.incCloseForm)h+='<button class="inc-close-btn" onclick="incCloseForm()">'+(window.rsIcon?rsIcon('income',20):'🧾')+'<span>'+L('إقفال الشفت (الدخل)','Close shift (income)')+'</span></button>';
    if(window.calOpenBranch)h+='<button class="inc-close-btn cal-open-btn" onclick="calOpenBranch()">'+(window.rsIcon?rsIcon('calendar',20):'📅')+'<span>'+L('تقويم الشهر (الفعاليات والعروض)','Monthly calendar (events & offers)')+'</span></button>';
    if(window.bxBranchButtons)h+=bxBranchButtons();
    h+='<button onclick="opsBranchInit()" class="w-100p p-10 bg-surface-2 bd-none r-10 fs-12 cur-pointer mt-6">↻ '+L('تحديث','Refresh')+'</button>';
    body.innerHTML=h;if(keep)return;if(window.calHomeAlert)calHomeAlert();if(window.ciHomeAlert)ciHomeAlert();if(window.stkBranchAlert)stkBranchAlert();if(window.incBranchFix)incBranchFix();
  }catch(e){body.innerHTML='<div class="empty-st">'+L('تعذّر التحميل، الرجاء التحديث','Could not load. Tap refresh')+'</div><button onclick="opsBranchInit()" class="w-100p p-10">↻ '+L('تحديث','Refresh')+'</button>';}
}
function _opsNames(){try{return JSON.parse(localStorage.getItem('opsNames_'+curBranch.id)||'[]');}catch(e){return [];}}
function opsField(st){
  var id='of-'+st.id;window._opsStepN=(window._opsStepN||0)+1;
  var h='<div class="run-step" data-sid="'+st.id+'" style="--i:'+window._opsStepN+'"><div class="run-step-h"><span class="run-num">'+window._opsStepN+'</span><span class="run-name">'+opsSName(st)+(st.required!==false?' <span class="c-bad">*</span>':'')+'</span></div>';
  switch(st.type){
    case 'ok':case 'check':h+='<label class="fs-14"><input type="checkbox" id="'+id+'" class="w-22 h-22 va-middle"/> '+L('تم','Done')+'</label>';break;
    case 'yes_no':h+='<div class="d-flex gap-8"><label class="flex-1 bg-surface-2 p-10 r-9 ta-center"><input type="radio" name="'+id+'" value="true"/> '+L('نعم','Yes')+'</label><label class="flex-1 bg-surface-2 p-10 r-9 ta-center"><input type="radio" name="'+id+'" value="false"/> '+L('لا','No')+'</label></div>';break;
    // الصور: كاميرا مباشرة داخل البرنامج فقط، ما فيه اختيار من الاستديو
    case 'photo':case 'camera':if(st.refCount>0)h+='<button type="button" class="ref-show" onclick="opsShowRefs(\''+st.id+'\',this)">'+L('👀 عرض الشكل المطلوب ('+arC(st.refCount,'صورة')+')','👀 See how it should look ('+st.refCount+')')+'</button><div class="ref-strip" id="'+id+'-refs"></div>';
      h+='<input type="hidden" id="'+id+'"/><button type="button" class="cam-btn" id="'+id+'-btn" onclick="opsCam(\''+st.id+'\')">'+(window.rsIcon?rsIcon('camera',19):'📷')+'<span>'+L('تصوير الآن','Take photo')+'</span></button><div class="cam-prev" id="'+id+'-prev"></div><div class="cam-note">'+L('تصوير مباشر من الكاميرا فقط، بدون رفع من الاستوديو','Live camera only. Gallery uploads are not allowed')+'</div>';break;
    case 'file':h+='<input type="file" id="'+id+'" accept="application/pdf" class="m-0 finp"/><div class="cam-note">'+L('ملف PDF فقط','PDF only')+'</div>';break;
    case 'voice':h+='<div class="d-flex gap-8 ai-center"><button type="button" id="'+id+'-btn" onclick="opsRec(\''+st.id+'\')" class="p-10-14 bg-bad-soft c-bad bd-none r-9 fw-700 cur-pointer">'+ic('mic')+L('تسجيل','Record')+'</button><span id="'+id+'-st" class="fs-12 c-text-2"></span></div>'+
      '<input type="file" id="'+id+'" accept="audio/*" class="m-8-0-0 finp"/>';break;
    case 'number':h+='<div class="d-flex gap-8 ai-center"><input type="number" inputmode="decimal" id="'+id+'" class="m-0 finp"'+(st.min!=null?' min="'+st.min+'"':'')+(st.max!=null?' max="'+st.max+'"':'')+'/>'+(st.unit?'<span class="fs-12">'+st.unit+'</span>':'')+'</div>';break;
    case 'text':h+='<textarea id="'+id+'" class="m-0 finp" rows="2" maxlength="1000"></textarea>';break;
    case 'select':h+='<select id="'+id+'" class="m-0 finp"><option value="">'+L('— اختيار —','— Choose —')+'</option>'+(st.options||[]).map(function(o){return '<option>'+o+'</option>';}).join('')+'</select>';break;
    case 'date':h+='<input type="date" id="'+id+'" class="m-0 finp"/>';break;
    case 'time':h+='<input type="time" id="'+id+'" class="m-0 finp"/>';break;
    case 'datetime':h+='<input type="datetime-local" id="'+id+'" class="m-0 finp"/>';break;
    case 'stopwatch':h+='<div class="d-flex gap-8 ai-center"><button type="button" onclick="opsSW(\''+st.id+'\')" id="'+id+'-btn" class="p-10-14 bg-brand-soft c-brand bd-none r-9 fw-700 cur-pointer">▶ '+L('بدء','Start')+'</button><input type="number" id="'+id+'" class="m-0 w-110 finp" readonly placeholder="'+L('ثانية','sec')+'"/></div>';break;
  }
  return h+'</div>';
}
function opsOpenRun(k){
  var i=_ops.branchItems[k];if(!i||i.status!=='open')return;
  var list=_ops.lists.find(function(l){return l.id===i.s.listId;});
  if(!list){alert(L('القائمة غير موجودة','List not found'));return;}
  window._opsCur={item:i,list:list,media:{},sw:{}};
  var names=_opsNames(),n=(list.steps||[]).length;
  window._opsStepN=0;
  var h='<div class="run-head"><div class="mb-4 shtitle">'+opsLName(list)+'</div><div class="run-meta">'+L(arC(n,'خطوة')+' · حتى ',n+' step'+(n>1?'s':'')+' · until ')+opsEndTxt(i.s)+'</div>'+
    '<div class="pbar run-bar"><i id="run-bar" class="w-0p an-none"></i></div></div>'+(list.desc&&!rsEn()?'<div class="fs-12 c-text-2 mb-8">'+list.desc+'</div>':'')+
    '<label class="flbl">'+L('اسمك','Your name')+' <span class="c-bad">*</span></label><input class="finp" id="of-by" list="of-names" value="'+esc(names[0]||'')+'" autocomplete="off"/><datalist id="of-names">'+names.map(function(n){return '<option value="'+esc(n)+'">';}).join('')+'</datalist>'+
    (list.steps||[]).map(opsField).join('')+
    '<div class="fbrow run-foot"><button class="fcancel" onclick="closeM()">'+L('إلغاء','Cancel')+'</button><button class="fok" id="fok" onclick="opsSubmit()">'+L('تم ✓','Submit ✓')+'</button></div>';
  showM(h);
  var sh=document.querySelector('#ov .sheet');if(sh){sh.classList.add('run-sheet');sh.addEventListener('input',opsRunProgress);sh.addEventListener('change',opsRunProgress);}
  opsRunProgress();
}
// تقدّم التنفيذ: كل خطوة مكتملة تتلوّن والشريط يتعبّى
function opsRunProgress(){
  var c=window._opsCur;if(!c)return;var steps=c.list.steps||[],done=0;
  steps.forEach(function(st){
    var el=document.getElementById('of-'+st.id),ok=false;
    if(st.type==='yes_no')ok=!!document.querySelector('input[name="of-'+st.id+'"]:checked');
    else if(OPS_CAM[st.type])ok=!!c.media[st.id];
    else if(el){ok=(el.type==='checkbox')?el.checked:(el.type==='file'?!!(el.files&&el.files.length)||!!c.media[st.id]:el.value!=='');}
    var box=document.querySelector('.run-step[data-sid="'+st.id+'"]');if(box)box.classList.toggle('done',ok);
    if(ok)done++;
  });
  var b=document.getElementById('run-bar');if(b)b.style.width=(steps.length?Math.round(done*100/steps.length):0)+'%';
}
// ── الكاميرا داخل البرنامج: تصوير مباشر فقط (getUserMedia)، والصورة عليها ختم ──
// rsCamera({facing:'environment'|'user', stamp:'نص الختم', max:1280}) ← Promise بالصورة (data URL) أو null لو انقفلت
function opsStamp(){var n=opsNow();return n.date+' '+opsHHMM(n.min);}
// لو الصورة لسه أكبر من الحد: نصغّر القياس درجتين بالكثير (الختم يبقى مقري)، وبعدها ناخذها كيف ما طلعت
function rsShrink(cv,data,lim){
  for(var i=0;i<2&&data.length>lim;i++){
    var c2=document.createElement('canvas');c2.width=Math.round(cv.width*.85);c2.height=Math.round(cv.height*.85);
    c2.getContext('2d').drawImage(cv,0,0,c2.width,c2.height);cv=c2;data=cv.toDataURL('image/jpeg',.42);
  }
  return data;
}
function rsCamera(o){
  o=o||{};
  return new Promise(function(resolve){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){alert(L('الكاميرا غير متاحة في هذا المتصفح. الرجاء فتح البرنامج من كروم أو سفاري على الجوال.','Camera is not available in this browser. Open the app in Chrome or Safari on the phone.'));resolve(null);return;}
    var ov=document.createElement('div');ov.className='cam-ov';ov.setAttribute('role','dialog');ov.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#000;display:flex;flex-direction:column;';
    ov.innerHTML='<video playsinline autoplay muted style="flex:1;min-height:0;width:100%;object-fit:cover;'+((o.facing==='user')?'transform:scaleX(-1);':'')+'"></video><div class="cam-msg"></div><div class="cam-flash"></div>'+
      (o.hint?'<div class="cam-hint">'+esc(o.hint)+'</div>':'')+
      '<div class="flex-none d-flex jc-space-around ai-center p-18-0 cam-bar"><button type="button" class="cam-x" aria-label="'+L('إغلاق','Close')+'">✕</button><button type="button" class="cam-shot" aria-label="'+L('تصوير','Capture')+'"></button><button type="button" class="cam-flip" aria-label="'+L('الكاميرا الثانية','Switch camera')+'">⟲</button></div>';
    document.body.appendChild(ov);
    var video=ov.querySelector('video'),msg=ov.querySelector('.cam-msg'),facing=o.facing||'environment',stream=null,done=false;
    function stop(){if(stream)stream.getTracks().forEach(function(t){t.stop();});stream=null;}
    async function start(){
      stop();msg.textContent='';
      try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:960}},audio:false});
        video.srcObject=stream;video.style.transform=facing==='user'?'scaleX(-1)':'';try{await video.play();}catch(e){}}
      catch(e){msg.textContent=L('تعذّر فتح الكاميرا. الرجاء السماح بها من إعدادات المتصفح ثم المحاولة مرة أخرى.','Could not open the camera. Allow camera access for this app in the browser settings and try again.');}
    }
    function finish(v){if(done)return;done=true;stop();ov.remove();if(v&&window.shShot)shShot();resolve(v);}
    ov.querySelector('.cam-x').onclick=function(){finish(null);};
    ov.querySelector('.cam-flip').onclick=function(){facing=facing==='environment'?'user':'environment';start();};
    ov.querySelector('.cam-shot').onclick=function(){
      if(!stream||!video.videoWidth)return;
      var w=video.videoWidth,hh=video.videoHeight,mx=o.max||1280,sc=Math.min(1,mx/Math.max(w,hh));
      var cv=document.createElement('canvas');cv.width=Math.round(w*sc);cv.height=Math.round(hh*sc);
      var g=cv.getContext('2d');g.drawImage(video,0,0,cv.width,cv.height);
      var stamp=(o.stamp||'')+(o.stamp?' · ':'')+opsStamp();
      var fs=Math.max(14,Math.round(cv.width/38)),bh=Math.round(fs*1.9);
      g.fillStyle='rgba(0,0,0,.55)';g.fillRect(0,cv.height-bh,cv.width,bh);
      g.fillStyle='#fff';g.font='600 '+fs+'px "IBM Plex Sans Arabic",system-ui,sans-serif';g.textBaseline='middle';
      try{g.direction='rtl';}catch(e){}g.textAlign='right';g.fillText(stamp,cv.width-Math.round(fs*.7),cv.height-bh/2);
      var q=.72,data=cv.toDataURL('image/jpeg',q);
      while(data.length>(o.maxLen||850000)&&q>.3){q-=.1;data=cv.toDataURL('image/jpeg',q);}
      if(o.small)data=rsShrink(cv,data,o.maxLen);
      var fl=ov.querySelector('.cam-flash');fl.classList.add('on');try{if(navigator.vibrate)navigator.vibrate(20);}catch(e){}
      setTimeout(function(){finish(data);},160);
    };
    start();
  });
}
// صورة المهمة تنحفظ صغيرة: 13 فرع يصورون حوالي 900 صورة باليوم، والمساحة المجانية 1 جيجا.
// 960 بكسل تكفي الشاشة ومقارنة الصور المرجعية، وفوق 64 ألف حرف (48 ك.ب) تنضغط زيادة
var OPS_PIC={max:960,maxLen:64000,small:1};
async function opsCam(sid){
  var c=window._opsCur;if(!c)return;
  var data=await rsCamera(Object.assign({stamp:curBranch.name+(curBranch.shiftName?' · '+curBranch.shiftName:'')},OPS_PIC));
  if(!data||window._opsCur!==c)return;
  c.media[sid]=data;(c.live=c.live||{})[sid]=new Date().toISOString();
  var pv=document.getElementById('of-'+sid+'-prev');if(pv)pv.innerHTML='<img src="'+data+'" alt=""/>';
  var b=document.getElementById('of-'+sid+'-btn');if(b){b.classList.add('again');b.querySelector('span').textContent=L('إعادة التصوير','Retake');}
  opsRunProgress();
}
// ── مستودع الصور المرجعية: لكل خطوة تصوير لين 20 صورة تبيّن الشكل المطلوب ──
// opsRefs/{id} = {listId, stepId, data, at}. المقارنة بالذكاء الاصطناعي تصير في Apps Script وتكتب answers[step].match
var OPS_REF_MAX=20;
function opsMatchHtml(m){
  if(!m||m.score==null)return '';
  var ok=m.ok!==false&&m.score>=((typeof _appCfg!=='undefined'&&_appCfg&&_appCfg.matchMin)||70);
  return '<div style="font-size:12px;margin-top:4px;font-weight:700;color:'+(ok?'#16A34A':'#DC2626')+';">'+(ok?'✓':'⚠️')+' تطابق مع الصور المرجعية '+Math.round(m.score)+'%'+(m.reason?'<span class="fw-400 c-text-2"> · '+esc(m.reason)+'</span>':'')+'</div>';
}
async function opsRefs(sid){
  var lid=window._opsEditId,l=_ops.lists.find(function(x){return x.id===lid;});if(!l)return;
  var st=(l.steps||[]).find(function(x){return x.id===sid;});if(!st){alert('يجب حفظ القائمة أولاً');return;}
  window._opsRefCtx={lid:lid,sid:sid};
  showM('<div class="shtitle">الصور المرجعية — '+esc(st.name)+'</div><div class="load-st">جارٍ التحميل...</div>');
  var refs=[];try{refs=await opsQuery('opsRefs',[['listId','EQUAL',lid],['stepId','EQUAL',sid]]);}catch(e){}
  window._opsRefList=refs;
  var h='<div class="shtitle">الصور المرجعية — '+esc(st.name)+'</div>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-10">صور توضّح الشكل الصحيح بعد التنفيذ (حتى '+OPS_REF_MAX+' صورة). تظهر للموظف قبل التصوير، والذكاء الاصطناعي يقارن صورته بها، وإذا لم تتطابق يصل تنبيه للمسؤول.</div>'+
    '<label class="flbl">المطلوب ظهوره في الصورة (يساعد في المقارنة)</label><textarea class="finp" id="rf-note" rows="2" placeholder="مثال: الأرضية نظيفة وجافة، بدون بقع أو أكياس">'+esc(st.refNote||'')+'</textarea>'+
    '<div class="ref-grid">'+refs.map(function(r){return '<div class="ref-cell"><img src="'+r.data+'" alt=""/><button type="button" data-id="'+esc(r.id)+'" onclick="opsDelRef(this.getAttribute(\'data-id\'))" aria-label="حذف">✕</button></div>';}).join('')+'</div>'+
    (refs.length<OPS_REF_MAX?'<label class="ref-add">+ إضافة صور ('+refs.length+' من '+OPS_REF_MAX+')<input type="file" accept="image/*" multiple style="display:none;" onchange="opsAddRefs(this)"/></label>':'<div class="fs-12 c-text-3 m-8-0">تم بلوغ الحد ('+OPS_REF_MAX+' صورة)</div>')+
    '<div class="fbrow"><button class="fcancel" onclick="opsEditList(window._opsRefCtx.lid)">رجوع للقائمة</button><button class="fok" id="fok" onclick="opsSaveRefNote()">حفظ</button></div>';
  showM(h);
}
async function opsRefCount(n,note){
  var c=window._opsRefCtx,l=_ops.lists.find(function(x){return x.id===c.lid;});
  var steps=(l.steps||[]).map(function(st){var o=Object.assign({},st);if(o.id===c.sid){if(n!=null)o.refCount=n;if(note!=null)o.refNote=note;}return o;});
  await fbUp('opsLists',c.lid,{steps:steps});l.steps=steps;
}
async function opsAddRefs(inp){
  var files=[].slice.call(inp.files||[]),have=(window._opsRefList||[]).length,room=OPS_REF_MAX-have;
  if(!files.length)return;if(files.length>room){alert('يمكن إضافة '+arC(room,'صورة',1)+' فقط');files=files.slice(0,room);}
  var c=window._opsRefCtx;
  for(var i=0;i<files.length;i++){
    try{var d=await _reqCompress(files[i]);await fbAdd('opsRefs',{listId:c.lid,stepId:c.sid,data:d,at:new Date().toISOString()});}
    catch(e){alert('تعذّر رفع صورة: '+(e&&e.message||''));}
  }
  var note=document.getElementById('rf-note');
  var refs=await opsQuery('opsRefs',[['listId','EQUAL',c.lid],['stepId','EQUAL',c.sid]]);
  await opsRefCount(refs.length,note?note.value.trim():null);opsRefs(c.sid);
}
async function opsDelRef(id){
  if(!confirm('حذف الصورة المرجعية؟'))return;
  var c=window._opsRefCtx;await fbDel('opsRefs',id);
  var refs=await opsQuery('opsRefs',[['listId','EQUAL',c.lid],['stepId','EQUAL',c.sid]]);
  await opsRefCount(refs.length,null);opsRefs(c.sid);
}
async function opsSaveRefNote(){
  var c=window._opsRefCtx,n=document.getElementById('rf-note');
  document.getElementById('fok').disabled=true;
  await opsRefCount(null,n?n.value.trim():'');opsEditList(c.lid);
}
// الموظف يشوف الصور المرجعية داخل خطوة التنفيذ
async function opsShowRefs(sid,btn){
  var c=window._opsCur;if(!c)return;var box=document.getElementById('of-'+sid+'-refs');if(!box)return;
  if(box.getAttribute('data-on')){box.innerHTML='';box.removeAttribute('data-on');return;}
  box.setAttribute('data-on','1');box.innerHTML='<div class="p-8 load-st">'+L('جارٍ التحميل...','Loading...')+'</div>';
  try{
    var refs=await opsQuery('opsRefs',[['listId','EQUAL',c.list.id],['stepId','EQUAL',sid]]);
    var st=(c.list.steps||[]).find(function(x){return x.id===sid;})||{};
    box.innerHTML=(st.refNote&&!rsEn()?'<div class="fs-12 c-text-2 m-6-0">'+esc(st.refNote)+'</div>':'')+refs.slice(0,8).map(function(r){return '<img src="'+r.data+'" alt=""/>';}).join('');
  }catch(e){box.innerHTML='<div class="fs-12 c-text-3">'+L('تعذّر التحميل','Could not load')+'</div>';}
}
// احتفال صغير بعد الإنهاء
function opsCelebrate(name){
  var d=document.createElement('div');d.className='done-burst';d.innerHTML='<div class="done-card"><svg viewBox="0 0 52 52" width="76" height="76"><circle cx="26" cy="26" r="24" fill="none"/><path fill="none" d="M15 27l7 7 15-16"/></svg><b>'+L('أحسنت!','Well done!')+'</b><span>'+esc(name||'')+' '+L('تم الحفظ','saved')+'</span></div>';
  document.body.appendChild(d);try{if(navigator.vibrate)navigator.vibrate(30);}catch(e){}
  setTimeout(function(){d.classList.add('out');},1300);setTimeout(function(){d.remove();},1700);
}
// ساعة الإيقاف
function opsSW(sid){
  var c=window._opsCur,b=document.getElementById('of-'+sid+'-btn'),inp=document.getElementById('of-'+sid);
  if(c.sw[sid]&&c.sw[sid].t){clearInterval(c.sw[sid].t);c.sw[sid].t=null;b.textContent='▶ '+L('استئناف','Resume');return;}
  var base=parseInt(inp.value,10)||0,t0=Date.now();
  c.sw[sid]={t:setInterval(function(){inp.value=base+Math.floor((Date.now()-t0)/1000);},500)};b.textContent='⏸ '+L('إيقاف','Pause');
}
// النافذة انقفلت والتسجيل شغّال: المايك يوقف معها (closeM في js/core.js)
function opsRecStop(){var c=window._opsCur;if(c&&c.rec&&c.rec.state==='recording')c.rec.stop();}
// تسجيل الصوت (أقصى دقيقتين)
async function opsRec(sid){
  var c=window._opsCur,b=document.getElementById('of-'+sid+'-btn'),st=document.getElementById('of-'+sid+'-st');
  if(c.rec&&c.rec.state==='recording'){c.rec.stop();return;}
  try{
    var stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(window._opsCur!==c||document.getElementById('ov').style.display==='none'){stream.getTracks().forEach(function(t){t.stop();});return;} // انقفلت النافذة قبل السماح بالمايك
    var rec=new MediaRecorder(stream),chunks=[];c.rec=rec;
    rec.ondataavailable=function(e){chunks.push(e.data);};
    rec.onstop=function(){stream.getTracks().forEach(function(t){t.stop();});clearTimeout(c.recT);
      var blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});var fr=new FileReader();
      fr.onload=function(){c.media[sid]=fr.result;st.textContent=L('✓ تسجيل جاهز (','✓ Recording ready (')+Math.round(blob.size/1024)+' KB)';b.textContent='🎙️ '+L('إعادة','Redo');};fr.readAsDataURL(blob);};
    rec.start();if(window.shShot)shShot();b.textContent='⏹ '+L('إيقاف','Stop');st.textContent=L('جارٍ التسجيل...','Recording...');c.recT=setTimeout(function(){if(rec.state==='recording')rec.stop();},120000);
  }catch(e){st.textContent=L('التسجيل غير متاح، يمكن رفع ملف صوتي','Recording not available, upload an audio file');}
}
function _opsReadFile(f){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(fr.result);};fr.onerror=function(){rej(new Error(L('تعذّرت قراءة الملف','Could not read the file')));};fr.readAsDataURL(f);});}
async function opsSubmit(){
  var c=window._opsCur,i=c.item,list=c.list,btn=document.getElementById('fok');
  var by=document.getElementById('of-by').value.trim();if(!by){alert(L('الاسم مطلوب','Enter your name'));return;}
  var answers={},media=[],miss='';
  for(var k=0;k<(list.steps||[]).length;k++){
    var st=list.steps[k],el=document.getElementById('of-'+st.id),v=null,nm=opsSName(st);
    if(st.type==='ok'||st.type==='check')v=el.checked?true:null;
    else if(st.type==='yes_no'){var r=document.querySelector('input[name="of-'+st.id+'"]:checked');v=r?r.value==='true':null;}
    else if(OPS_CAM[st.type]){
      v=c.media[st.id]||null;
      if(v&&v.length>900000){alert(L('الصورة «'+nm+'» كبيرة، يجب إعادة التصوير','Photo "'+nm+'" is too large, retake it'));return;}
      if(v){media.push({step:st.id,data:v,live:true});v='pending';}
    }
    else if(OPS_MEDIA[st.type]){
      var f=el&&el.files&&el.files[0];
      if(f){
        if(st.type==='file'&&f.type!=='application/pdf'){alert(L('«'+nm+'» يجب أن يكون ملف PDF','"'+nm+'" must be a PDF file'));return;}
        if(f.size>650*1024){alert(L('الملف «'+nm+'» أكبر من 650 ك.ب','File "'+nm+'" is larger than 650 KB'));return;}v=await _opsReadFile(f);
      }else if(c.media[st.id])v=c.media[st.id];
      if(v&&v.length>900000){alert(L('الملف «'+nm+'» كبير، يجب تصغيره والمحاولة مرة أخرى','File "'+nm+'" is too large'));return;}
      if(v){media.push({step:st.id,data:v});v='pending';}
    }
    else if(st.type==='number'){if(el.value!==''){v=parseFloat(el.value);if(isNaN(v)||(st.min!=null&&v<st.min)||(st.max!=null&&v>st.max)){alert(L('«'+nm+'» يجب أن يكون رقماً'+(st.min!=null&&st.max!=null?' بين '+st.min+' و'+st.max:''),'"'+nm+'" must be a number'+(st.min!=null&&st.max!=null?' between '+st.min+' and '+st.max:'')));return;}}}
    else if(st.type==='stopwatch'){if(c.sw[st.id]&&c.sw[st.id].t){alert(L('يجب تحديد ساعة الإيقاف أولاً','Stop the stopwatch first'));return;}v=el.value===''?null:parseInt(el.value,10);}
    else v=(el.value||'').trim()||null;
    if(v===null&&st.required!==false&&!miss)miss=nm;
    if(v!==null)answers[st.id]={v:v};
  }
  if(miss){alert(L('الخطوة «'+miss+'» إجبارية','Step "'+miss+'" is required'));return;}
  if(opsStatus(i.s,i.date,null,opsNow())!=='open'){alert(L('انتهى وقت هذه المهمة','The time for this task is over'));closeM();opsBranchInit();return;}
  btn.disabled=true;btn.textContent=L('جارٍ الحفظ...','Saving...');
  try{
    for(var m=0;m<media.length;m++){
      var doc={runId:i.id,stepId:media[m].step,branchId:curBranch.id,date:i.date,data:media[m].data,at:new Date().toISOString()};
      if(media[m].live){doc.live=true;doc.takenAt=(c.live||{})[media[m].step]||doc.at;}
      // لو انقطع النت وضغط مرة ثانية: الصورة اللي ارتفعت ما تنرفع من جديد
      var up=(c.up=c.up||{})[doc.stepId];
      if(!up||up.data!==doc.data){var res=await fbAdd('opsPhotos',doc);up=c.up[doc.stepId]={data:doc.data,id:res&&res.name?res.name.split('/').pop():''};}
      answers[media[m].step]={v:'media:'+up.id};
      if(media[m].live)answers[media[m].step].live=true;
    }
    var run={scheduleId:i.s.id,listId:list.id,listName:list.name,branchId:curBranch.id,branchName:curBranch.name,date:i.date,
      status:'done',by:by,doneAt:srvIso(),answers:answers};
    if(curBranch.shiftId){run.shiftId=curBranch.shiftId;run.shiftName=curBranch.shiftName||'';}
    try{await fbUp('opsRuns',i.id,run);}
    catch(e){
      // جوال ثاني خلصها قبلنا: ما نكتب فوق شغله
      var was=null;if(e&&e.status===403)try{was=await attDoc('opsRuns',i.id);}catch(_){}
      if(!was||was.status!=='done')throw e;
      if(was.by!==run.by||was.doneAt!==run.doneAt){_ops.runs[i.id]=was;closeM();alert(L('أنجز هذه المهمة '+(was.by||'زميلك')+' من جوال آخر، وتم حفظ عمله','This task was already completed by '+(was.by||'a colleague')+' on another phone. Their work is saved'));opsBranchInit(true);return;}
    }
    var names=_opsNames().filter(function(n){return n!==by;});names.unshift(by);
    try{localStorage.setItem('opsNames_'+curBranch.id,JSON.stringify(names.slice(0,15)));}catch(e){}
    _ops.runs[i.id]=Object.assign({id:i.id},run);
    closeM();opsCelebrate(opsLName(list));opsBranchInit(true);
  }catch(e){btn.disabled=false;btn.textContent=L('إعادة المحاولة','Retry');alert(L('تعذّر الحفظ: ','Could not save: ')+(e&&e.message||''));}
}

// قوائم ريموتلي الـ14 (منقولة من نظام متابعة الفروع، كل الخطوات إجبارية)
var OPS_SEED=[["فتح وتنظيف ماكينة الآيس كريم", [["فتح وغسل ماكينة الآيس كريم", "camera"]]], ["متطلبات التنظيف", [["تنظيف الطاولات", "camera"], ["تنظيف الأرضيات", "camera"], ["تنظيف الثلاجة", "camera"], ["تنظيف المايكرويف", "camera"]]], ["Backflash shore basket steam head soap (baowdr)", [["Backflash shore basket steam head soap", "camera"]]], ["تاريخ صلاحية الحلويات", [["تصوير تاريخ صلاحية الحلويات", "camera"], ["التأكد من تاريخ صلاحية الحلويات", "ok"]]], ["فحوصات السبت", [["صورة المكيف", "camera"], ["فلتر ماكينة الثلج", "camera"], ["Lupine soap coffee day", "camera"]]], ["تنظيف الزجاج واللوحة", [["تنظيف الزجاج", "camera"], ["تنظيف اللوحة", "camera"], ["تنظيف المنطقة المحيطة", "camera"]]], ["كل الأغراض جاهزة", [["كل الأغراض جاهزة", "ok"]]], ["رأس بخار سلة الشاور", [["Esteem solution", "camera"], ["Backflash", "camera"], ["Basket shower screen", "camera"]]], ["فلتر الطاحونة (صورة)", [["فلتر حبوب الطاحونة", "camera"]]], ["الغسيل الكامل بالصابون", [["الغسيل الكامل بالصابون", "camera"]]], ["فتح فلتر الطاحونة", [["فتح فلتر الطاحونة وتنظيفه", "camera"]]], ["فحص ماكينة الآيس كريم", [["غسل ماكينة الآيس كريم", "camera"]]], ["غسل الأدوات بالصابون", [["غسل الأدوات بالصابون", "camera"]]], ["طاحونة الإسبريسو", [["طاحونة الإسبريسو", "camera"]]]];
// الأسماء الإنجليزية لقوائم ريموتلي (القائمة: [الاسم، [الخطوات]])
var OPS_SEED_EN={
 "فتح وتنظيف ماكينة الآيس كريم":["Open & clean the ice cream machine",["Open and wash the ice cream machine"]],
 "متطلبات التنظيف":["Cleaning checklist",["Clean the tables","Clean the floors","Clean the fridge","Clean the microwave"]],
 "Backflash shore basket steam head soap (baowdr)":["Backflush, shower screen, basket, steam head (soap powder)",["Backflush, shower screen, basket, steam head with soap"]],
 "تاريخ صلاحية الحلويات":["Dessert expiry dates",["Photo of dessert expiry dates","Check dessert expiry dates"]],
 "فحوصات السبت":["Saturday checks",["AC photo","Ice machine filter","Lupine soap coffee day"]],
 "تنظيف الزجاج واللوحة":["Clean the glass & sign",["Clean the glass","Clean the sign","Clean the surrounding area"]],
 "كل الأغراض جاهزة":["All supplies ready",["All supplies ready"]],
 "رأس بخار سلة الشور":["Steam head, basket & shower screen",["Esteem solution","Backflush","Basket shower screen"]],
 "رأس بخار سلة الشاور":["Steam head, basket & shower screen",["Esteem solution","Backflush","Basket shower screen"]],
 "فلتر الطاحونة (صورة)":["Grinder filter (photo)",["Grinder bean filter"]],
 "الغسيل الكامل بالصابون":["Full wash with soap",["Full wash with soap"]],
 "فتح فلتر الطاحونة":["Open the grinder filter",["Open and clean the grinder filter"]],
 "فحص ماكينة الآيس كريم":["Ice cream machine check",["Wash the ice cream machine"]],
 "غسل الأدوات بالصابون":["Wash tools with soap",["Wash tools with soap"]],
 "طاحونة الإسبريسو":["Espresso grinder",["Espresso grinder"]]
};
// الشفتات: الصباحي 02:00–14:00 والمسائي 14:00–02:00. فحص صندوق الكاش مبدّل عن ريموتلي (قرار فاطمة 9/12) عشان كل شفت يفحص قبل ما يسلّم.
// قوائم ريموتلي الحالية (قراءة 9/12: 18 قائمة أنشأها المدير 8/12، كل الفروع، AM = الشفت الصباحي و PM = المسائي)
var OPS_SEED_RM=[{"n":"غسل وتنظيف حاوية النفايات الخارجية","en":"Wash and clean the outdoor waste container","steps":[{"n":"غسل وتنظيف حاوية النفايات الخارجية — صورة بعد التنظيف","en":"Wash and clean the outdoor waste container - photo after cleaning","t":"camera"}],"sc":[["09:00",60,[0,3],"am"]]},{"n":"غسيل الأواني","en":"Dishwashing","steps":[{"n":"غسل أدوات الاستخدام اليومي بالصابون","en":"Wash daily-use utensils with soap","t":"camera"}],"sc":[["12:00",60,[0,1,2,3,4,5,6],"am"],["00:00",60,[0,1,2,3,4,5,6],"pm"]]},{"n":"متطلبات تنظيف المعدات","en":"Equipment Cleaning Requirements","steps":[{"n":"الثلاجة نظيفة من الداخل","en":"Fridge is clean inside","t":"camera"},{"n":"الثلاجة نظيفة من الخارج","en":"Fridge is clean outside","t":"camera"},{"n":"الفريزر نظيف من الداخل","en":"Freezer is clean inside","t":"camera"},{"n":"الفريزر نظيف من الخارج","en":"Freezer is clean outside","t":"camera"},{"n":"المايكرويف نظيف من الداخل","en":"Microwave is clean inside","t":"camera"}],"sc":[["12:00",60,[0,1,2,3,4,5,6],"am"],["00:00",60,[0,1,2,3,4,5,6],"pm"]]},{"n":"مراجعة تواريخ صلاحية الحلويات","en":"Sweets Expiry Dates Review","steps":[{"n":"مراجعة تواريخ صلاحية الحلويات","en":"Review the sweets expiry dates","t":"select","o":["التواريخ سليمة / Dates are fine","يوجد منتج منتهٍ / An expired product was found"]}],"sc":[["11:00",30,[0,1,2,3,4,5,6],"am"],["23:00",30,[0,1,2,3,4,5,6],"pm"]]},{"n":"تنظيف الأماكن المخفية","en":"Blind Spots Cleaning","steps":[{"n":"تنظيف خلف وتحت الثلاجات — صورة 1","en":"Clean behind and under the fridges - photo 1","t":"camera","d":"التأكد من عدم وجود حشرات ميتة / Make sure there are no dead insects"},{"n":"تنظيف خلف وتحت الثلاجات — صورة 2","en":"Clean behind and under the fridges - photo 2","t":"camera","d":"التأكد من عدم وجود حشرات ميتة / Make sure there are no dead insects"},{"n":"تنظيف خلف وتحت المكائن — صورة 1","en":"Clean behind and under the machines - photo 1","t":"camera","d":"التأكد من عدم وجود حشرات ميتة / Make sure there are no dead insects"},{"n":"تنظيف خلف وتحت المكائن — صورة 2","en":"Clean behind and under the machines - photo 2","t":"camera","d":"التأكد من عدم وجود حشرات ميتة / Make sure there are no dead insects"},{"n":"تنظيف خلف وتحت المكائن — صورة 3","en":"Clean behind and under the machines - photo 3","t":"camera","d":"التأكد من عدم وجود حشرات ميتة / Make sure there are no dead insects"},{"n":"تنظيف خلف وتحت المكائن — صورة 4","en":"Clean behind and under the machines - photo 4","t":"camera","d":"التأكد من عدم وجود حشرات ميتة / Make sure there are no dead insects"}],"sc":[["04:00",120,[0,1,2,3,4,5,6],"am"]]},{"n":"متطلبات تنظيف المكان","en":"Place Cleaning Requirements","steps":[{"n":"تنظيف الطاولات — صورة 1","en":"Clean the tables - photo 1","t":"camera"},{"n":"تنظيف الطاولات — صورة 2","en":"Clean the tables - photo 2","t":"camera"},{"n":"تنظيف الطاولات — صورة 3","en":"Clean the tables - photo 3","t":"camera"},{"n":"تنظيف الأرضيات — صورة 1","en":"Clean the floors - photo 1","t":"camera"},{"n":"تنظيف الأرضيات — صورة 2","en":"Clean the floors - photo 2","t":"camera"}],"sc":[["02:00",60,[0,1,2,3,4,5,6],"am"],["07:00",60,[0,1,2,3,4,5,6],"am"],["11:00",60,[0,1,2,3,4,5,6],"am"],["14:00",60,[0,1,2,3,4,5,6],"pm"],["19:00",60,[0,1,2,3,4,5,6],"pm"],["23:00",60,[0,1,2,3,4,5,6],"pm"]]},{"n":"كل الإضاءات شغّالة (داخل وخارج)","en":"All Lights Working (Indoor & Outdoor)","steps":[{"n":"الإضاءة الداخلية شغّالة","en":"Indoor lights are working","t":"camera"},{"n":"الإضاءة الخارجية شغّالة — صورة 1","en":"Outdoor lights are working - photo 1","t":"camera"},{"n":"الإضاءة الخارجية شغّالة — صورة 2","en":"Outdoor lights are working - photo 2","t":"camera"},{"n":"الإضاءة الخارجية شغّالة — صورة 3","en":"Outdoor lights are working - photo 3","t":"camera"}],"sc":[["02:00",30,[0,1,2,3,4,5,6],"am"]]},{"n":"اللوحة سليمة وشغّالة","en":"Sign Is Intact and Working","steps":[{"n":"التأكد من أن اللوحة سليمة وتعمل","en":"Make sure the sign is intact and working","t":"camera"}],"sc":[["02:00",30,[0,1,2,3,4,5,6],"am"]]},{"n":"فحص أجهزة تطبيقات التوصيل","en":"Delivery Apps Devices Check","steps":[{"n":"جاهز: المنتجات مفتوحة وغير المتوفر مقفل","en":"Jahez: products open, unavailable items closed","t":"check"},{"n":"هنقرستيشن: المنتجات مفتوحة وغير المتوفر مقفل","en":"HungerStation: products open, unavailable items closed","t":"check"},{"n":"أوردر: المنتجات مفتوحة وغير المتوفر مقفل","en":"Order: products open, unavailable items closed","t":"check"},{"n":"نينجا: المنتجات مفتوحة وغير المتوفر مقفل","en":"Ninja: products open, unavailable items closed","t":"check"},{"n":"ذا شفز: المنتجات مفتوحة وغير المتوفر مقفل","en":"The Chefz: products open, unavailable items closed","t":"check"},{"n":"كيتا: المنتجات مفتوحة وغير المتوفر مقفل","en":"Keeta: products open, unavailable items closed","t":"check"}],"sc":[["02:00",20,[0,1,2,3,4,5,6],"am"],["07:00",20,[0,1,2,3,4,5,6],"am"],["14:00",20,[0,1,2,3,4,5,6],"pm"],["19:00",20,[0,1,2,3,4,5,6],"pm"]]},{"n":"تنظيف الطواحين اليومي","en":"Daily Grinders Cleaning","steps":[{"n":"تنظيف طاحونة الإسبريسو بأقراص التنظيف","en":"Clean the espresso grinder with cleaning tablets","t":"camera"},{"n":"تنظيف طاحونة الفلتر بأقراص التنظيف","en":"Clean the filter grinder with cleaning tablets","t":"camera"}],"sc":[["01:00",180,[0,1,2,3,4,6],"am"]]},{"n":"تنظيف الطواحين الأسبوعي","en":"Weekly Grinders Cleaning","steps":[{"n":"فك وتنظيف طاحونة الإسبريسو","en":"Disassemble and clean the espresso grinder","t":"camera"},{"n":"فك وتنظيف طاحونة الفلتر","en":"Disassemble and clean the filter grinder","t":"camera"}],"sc":[["01:00",180,[5],"am"]]},{"n":"غسيل حافظات قهوة اليوم","en":"Coffee of the Day Dispensers Washing","steps":[{"n":"غسل حافظات قهوة اليوم بالمنظف الكيميائي","en":"Wash the coffee-of-the-day dispensers with chemical cleaner","t":"camera"}],"sc":[["01:00",180,[2,4,6],"am"]]},{"n":"تنظيف أباريق القهوة وأباريق البخار بالمنظف الكيميائي","en":"Servers & Steam Pitchers Chemical Cleaning","steps":[{"n":"غسل أباريق القهوة بالمنظف الكيميائي","en":"Wash the coffee servers with chemical cleaner","t":"camera"},{"n":"غسل أباريق البخار بالمنظف الكيميائي","en":"Wash the steam pitchers with chemical cleaner","t":"camera"}],"sc":[["01:00",180,[0,3,6],"am"]]},{"n":"استخلاص قهوة اليوم","en":"Coffee of the Day Extraction","steps":[{"n":"معايرة تدفق الماء لماكينة قهوة اليوم — صورة","en":"Calibrate water flow of the coffee-of-the-day machine - photo","t":"camera"},{"n":"قراءة معايرة تدفق الماء (كتابة الرقم)","en":"Water flow calibration reading (enter the number)","t":"number"}],"sc":[["01:00",180,[0,1,2,3,4,5,6],"am"]]},{"n":"تنظيف ماكينة الإسبريسو","en":"Espresso Machine Cleaning","steps":[{"n":"تنظيف عصا البخار 1 بالمنظف","en":"Clean steam wand 1 with cleaner","t":"camera"},{"n":"تنظيف عصا البخار 2 بالمنظف","en":"Clean steam wand 2 with cleaner","t":"camera"},{"n":"الغسيل العكسي للماكينة — المجموعة 1 (صورة أثناء التنظيف)","en":"Backflush the machine - group 1 (photo during cleaning)","t":"camera"},{"n":"الغسيل العكسي للماكينة — المجموعة 2 (صورة أثناء التنظيف)","en":"Backflush the machine - group 2 (photo during cleaning)","t":"camera"},{"n":"نقع السلات في المنظف الكيميائي","en":"Soak the baskets in chemical cleaner","t":"camera"},{"n":"فك مصفاة رأس الماكينة وتنظيفها بعد الغسيل العكسي","en":"Remove and clean the shower screens after backflush","t":"camera"},{"n":"قياس ملوحة الماء — صورة القراءة","en":"Measure water salinity - photo of the reading","t":"camera"},{"n":"قراءة ملوحة الماء (كتابة الرقم)","en":"Water salinity reading (enter the number)","t":"number"}],"sc":[["01:00",180,[0,1,2,3,4,5,6],"am"]]},{"n":"عمليات تنظيف السبت","en":"Saturday Cleaning Operations","steps":[{"n":"تنظيف فلتر المكيف","en":"Clean the AC filter","t":"camera"},{"n":"غسل ماكينة الثلج من الداخل مع الفلتر","en":"Wash the ice maker inside, including its filter","t":"camera"},{"n":"غسل ماكينة الثلج من الخارج","en":"Wash the ice maker outside","t":"camera"}],"sc":[["01:00",720,[6],"am"]]},{"n":"تنظيف الزجاج واللوحة والمنطقة المحيطة","en":"Clean Glass, Sign & Surrounding Area","steps":[{"n":"تنظيف الزجاج","en":"Clean the glass","t":"camera"},{"n":"تنظيف اللوحة","en":"Clean the sign","t":"camera"},{"n":"تنظيف المنطقة المحيطة","en":"Clean the surrounding area","t":"camera"}],"sc":[["01:00",720,[0,1,2,3,4,5,6],"am"]]},{"n":"فحص صندوق الكاش","en":"Cash Box Check","steps":[{"n":"فحص صندوق الكاش","en":"Check the cash box","t":"select","o":["مكتمل / Complete","ناقص / Short"]}],"sc":[["01:00",20,[0,1,2,3,4,5,6],"pm"],["13:00",20,[0,1,2,3,4,5,6],"am"]]}];
async function opsImportRemotely(){
  var have={};_ops.lists.forEach(function(l){if(l.active!==false&&l.nameEn)have[l.nameEn]=l;});
  var brs=opsAllBranches().map(function(b){return b.id;});
  if(!brs.length){alert('يجب إضافة الفروع للمشرفين أولاً');return;}
  var todo=OPS_SEED_RM.filter(function(x){return !have[x.en];}),nS=todo.reduce(function(s,x){return s+x.sc.length;},0);
  var old=_ops.lists.filter(function(l){return l.active!==false&&l.desc==='من ريموتلي';});
  if(!todo.length&&!old.length){alert('قوائم ريموتلي موجودة');return;}
  if(todo.length&&!confirm('استيراد '+arC(todo.length,'قائمة',1)+' و'+arC(nS,'جدولة',1)+' من ريموتلي على '+arC(brs.length,'فرع',1)+' (الصباحي AM والمسائي PM)؟'))return;
  var stopOld=old.length&&confirm('إيقاف القوائم القديمة ('+arC(old.length,'قائمة')+'، استيراد 7/12)؟ لا تُحذف، ويمكن إرجاعها.');
  var now=new Date().toISOString(),from=opsNow().date;
  for(var i=0;i<todo.length;i++){
    var x=todo[i];
    var r=await fbAdd('opsLists',{name:x.n,nameEn:x.en,desc:'من ريموتلي (9/12)',active:true,createdAt:now,updatedAt:now,
      steps:x.steps.map(function(s,k){var o={id:'s'+(k+1),name:s.n,nameEn:s.en,type:s.t,required:true};if(s.o)o.options=s.o;if(s.d)o.desc=s.d;return o;})});
    var lid=r&&r.name?r.name.split('/').pop():'';
    for(var j=0;j<x.sc.length;j++){var c=x.sc[j];
      await fbAdd('opsSchedules',{listId:lid,listName:x.n,start:c[0],windowMin:c[1],days:c[2],branchIds:brs,shiftId:c[3],from:from,active:true,createdAt:now});}
  }
  if(stopOld)for(var k=0;k<old.length;k++){
    await fbUp('opsLists',old[k].id,{active:false});
    var ss=_ops.scheds.filter(function(s){return s.listId===old[k].id&&s.active!==false;});
    for(var m=0;m<ss.length;m++)await fbUp('opsSchedules',ss[m].id,{active:false,until:from});
  }
  await opsLoadDefs(true);renderOpsAdmin();
}


// ── الصور المرجعية من الإدارة (درايف «المهام» 9/12): img/refs + خريطة القائمة ← رقم الخطوة ← الصور ──
var OPS_REF_SEED={"Espresso Machine Cleaning":{"0":["r6738029f.jpg"],"1":["r6738029f.jpg"],"2":["r94491ed1.jpg"],"3":["r94491ed1.jpg"],"4":["r3bdf36e0.jpg"],"5":["r3bdf36e0.jpg"],"6":["r087ca999.jpg"]},"Coffee of the Day Extraction":{"0":["rbce62c78.jpg"]},"Servers & Steam Pitchers Chemical Cleaning":{"0":["r89eed159.jpg"],"1":["r89eed159.jpg"]},"Coffee of the Day Dispensers Washing":{"0":["r145bcc5e.jpg"]},"Weekly Grinders Cleaning":{"0":["r3600d099.jpg","r6cd8c7b8.jpg"],"1":["rdf3e5de1.jpg","r6b1e3bc9.jpg"]},"Daily Grinders Cleaning":{"0":["rbb0bfdd0.jpg"],"1":["r73875481.jpg"]},"Place Cleaning Requirements":{"0":["r937b1586.jpg","r431de277.jpg","r6225d559.jpg"],"1":["r937b1586.jpg","r431de277.jpg","r6225d559.jpg"],"2":["r937b1586.jpg","r431de277.jpg","r6225d559.jpg"],"3":["r5a0e1d23.jpg","r498ac651.jpg"],"4":["r5a0e1d23.jpg","r498ac651.jpg"]},"Equipment Cleaning Requirements":{"0":["r4715c370.jpg","r71647058.jpg","ra021752e.jpg","r4013afd3.jpg"],"1":["re0bc4dc6.jpg"],"2":["r668f1955.jpg"],"3":["r7428de2d.jpg"],"4":["r67b037ac.jpg"]},"Dishwashing":{"0":["r397252e7.jpg"]},"Clean Glass, Sign & Surrounding Area":{"0":["r2cce35d0.jpg","rb0976faa.jpg","r1d8d247c.jpg","r22757e40.jpg"],"1":["rf678a8f5.jpg","r7b3f3e41.jpg"],"2":["r1d8d247c.jpg","r22757e40.jpg","rd84ca107.jpg","r968d9f73.jpg"]},"Sign Is Intact and Working":{"0":["r92855720.jpg"]},"All Lights Working (Indoor & Outdoor)":{"0":["r871fa5c3.jpg"],"1":["r3507eebc.jpg","r96787bdd.jpg","r753716ca.jpg"],"2":["r3507eebc.jpg","r96787bdd.jpg","r753716ca.jpg"],"3":["r3507eebc.jpg","r96787bdd.jpg","r753716ca.jpg"]},"Blind Spots Cleaning":{"0":["r071136af.jpg"],"1":["r071136af.jpg"],"2":["r26e02cf7.jpg","r988ec343.jpg","r1b57eed9.jpg"],"3":["r26e02cf7.jpg","r988ec343.jpg","r1b57eed9.jpg"],"4":["r26e02cf7.jpg","r988ec343.jpg","r1b57eed9.jpg"],"5":["r26e02cf7.jpg","r988ec343.jpg","r1b57eed9.jpg"]},"Wash and clean the outdoor waste container":{"0":["r5538d8b4.jpg"]},"Saturday Cleaning Operations":{"0":["r37fac8f4.jpg"],"1":["rd808508a.jpg","rf5a7cba8.jpg"],"2":["r6ab83be3.jpg"]}};
function opsRefSeedLeft(act){
  var n=0;(act||[]).forEach(function(l){var m=OPS_REF_SEED[l.nameEn];if(!m)return;
    Object.keys(m).forEach(function(i){var st=(l.steps||[])[+i];if(st&&!(st.refCount>0))n++;});});
  return n;
}
function opsBlobUrl(url){return fetch(url).then(function(r){if(!r.ok)throw new Error(url);return r.blob();}).then(_reqCompress);}
async function opsImportRefs(){
  var act=_ops.lists.filter(function(l){return l.active!==false&&OPS_REF_SEED[l.nameEn];});
  var todo=[];act.forEach(function(l){var m=OPS_REF_SEED[l.nameEn];Object.keys(m).forEach(function(i){var st=(l.steps||[])[+i];if(st&&!(st.refCount>0))todo.push({l:l,st:st,fs:m[i]});});});
  if(!todo.length){alert('الصور المرجعية موجودة');return;}
  var nImg=todo.reduce(function(a,x){return a+x.fs.length;},0);
  if(!confirm('إضافة '+'صور مرجعية ('+arC(nImg,'صورة')+') على '+arC(todo.length,'خطوة',1)+'؟ الخطوات التي لها صور لا تتغيّر.'))return;
  showM('<div class="shtitle">استيراد الصور المرجعية</div><div class="load-st" id="rf-prog">0 من '+todo.length+'</div>');
  var bad=0,byList={};
  for(var k=0;k<todo.length;k++){var x=todo[k],ok=0;
    for(var j=0;j<x.fs.length&&j<OPS_REF_MAX;j++){
      try{var d=await opsBlobUrl('img/refs/'+x.fs[j]);await fbAdd('opsRefs',{listId:x.l.id,stepId:x.st.id,data:d,src:x.fs[j],at:new Date().toISOString()});ok++;}catch(e){bad++;}
    }
    (byList[x.l.id]=byList[x.l.id]||{})[x.st.id]=ok;
    var pg=document.getElementById('rf-prog');if(pg)pg.textContent=(k+1)+' من '+todo.length;
  }
  for(var lid in byList){var l=_ops.lists.find(function(y){return y.id===lid;}),cnt=byList[lid];
    var steps=(l.steps||[]).map(function(st){var o=Object.assign({},st);if(cnt[o.id])o.refCount=(o.refCount||0)+cnt[o.id];return o;});
    try{await fbUp('opsLists',lid,{steps:steps});l.steps=steps;}catch(e){bad++;}
  }
  closeM();if(bad)alert('اكتمل، ولكن '+(bad===2?'صورتان لم تُرفعا':arC(bad,'صورة')+' لم تُرفع')+'. الرجاء الضغط على الزر مرة أخرى.');
  await opsLoadDefs(true);renderOpsAdmin();
}

// ══ التنبيهات الحمراء (opsAlerts) ══
// السكربت يكتب تنبيه لكل: مهام فاتت، فرق في الدخل، صورة ما تطابق المرجع. يظهر للمدير بالأحمر على الرئيسية
// وما يختفي إلا بعد ما يفتحه (seen=true مع الوقت ومين شافه).
var _opsAlerts=[];
async function opsAlertsRefresh(){
  var el=document.getElementById('ops-alerts');if(!el)return;
  if(curRole!=='super'){el.style.display='none';return;}
  try{_opsAlerts=(await opsQuery('opsAlerts',[['seen','EQUAL',false]])).sort(function(a,b){return String(b.at).localeCompare(String(a.at));});}catch(e){console.warn('alerts',e);return;}
  // السكربت يكتب هنا المهام الفائتة والصور بس لما ما توصل لمدير التشغيل، فكل اللي فيه يظهر
  // إلا في وضع «الملخص» (js/homekpi.js): تنبيهات المهام الفائتة المتكررة تختفي، ونسبة الالتزام في الملخص تكفي
  if(window.hkAlertQuiet)_opsAlerts=_opsAlerts.filter(function(a){return !hkAlertQuiet(a);});
  if(!_opsAlerts.length){el.style.display='none';el.innerHTML='';return;}
  var sec=function(a){return window.hkSecChip?hkSecChip(hkAlertMod(a)):'';};
  el.innerHTML='<div class="ar-h">'+(window.rsIcon?rsIcon('bell',17):'🔔')+'تنبيهات جديدة للاطلاع: '+_opsAlerts.length+'</div>'+(window.HK_HINT?'<div class="hk-hint">'+HK_HINT.ops+'</div>':'')+
    _opsAlerts.slice(0,5).map(function(a){return '<div class="ar-i" data-id="'+esc(a.id)+'" onclick="opsAlertOpen(this.getAttribute(\'data-id\'))"><span class="ar-dot"></span><div><b>'+esc(a.title||'تنبيه')+'</b><small>'+sec(a)+esc(opsAlertTime(a.at))+'</small></div></div>';}).join('')+
    (_opsAlerts.length>5?'<div class="ar-i" onclick="opsAlertAll()"><span class="bg-transparent ar-dot"></span><b>عرض الكل ('+_opsAlerts.length+')</b></div>':'');
  el.style.display='block';
}
function opsAlertTime(iso){try{var d=new Date(iso);return d.toLocaleString('ar-SA-u-nu-latn',{timeZone:'Asia/Riyadh',day:'numeric',month:'numeric',hour:'numeric',minute:'2-digit'});}catch(e){return iso||'';}}
async function opsAlertOpen(id){
  var a=_opsAlerts.find(function(x){return x.id===id;});if(!a)return;
  showM('<div class="shtitle">'+esc(a.title||'تنبيه')+'</div><div class="fs-12 c-text-3 mb-8">'+esc(opsAlertTime(a.at))+'</div><div class="ws-pre-wrap fs-14 lh-1_8">'+esc(a.text||'')+'</div>'+
    '<div class="fbrow"><button class="fok" onclick="closeM()">تم الاطلاع</button></div>');
  try{await fbUp('opsAlerts',id,{seen:true,seenAt:new Date().toISOString(),seenBy:'المدير'});}catch(e){}
  opsAlertsRefresh();
}
function opsAlertAll(){
  showM('<div class="shtitle">التنبيهات الجديدة</div>'+_opsAlerts.map(function(a){return '<div class="ops-row" data-id="'+esc(a.id)+'" onclick="opsAlertOpen(this.getAttribute(\'data-id\'))"><span class="flex-1"><b class="fs-13">'+esc(a.title||'تنبيه')+'</b><div class="fs-11 c-text-3">'+esc(opsAlertTime(a.at))+'</div></span></div>';}).join('')+'<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button><button class="fok" onclick="opsAlertSeenAll(this)">تم الاطلاع على الكل</button></div>');
}
async function opsAlertSeenAll(btn){
  if(btn)btn.disabled=true;var L=_opsAlerts.slice(),bad=0,d={seen:true,seenAt:new Date().toISOString(),seenBy:'المدير'};
  for(var i=0;i<L.length;i+=10)await Promise.all(L.slice(i,i+10).map(function(a){return fbUp('opsAlerts',a.id,d).catch(function(){bad++;});}));
  closeM();if(bad)alert('لم يُحفظ الاطلاع على '+arC(bad,'تنبيه',1)+'. الرجاء المحاولة مرة أخرى.');opsAlertsRefresh();
}
// ══ جرس المهام الفائتة للمدير ══
// يحسب مهام اليوم اللي فاتت لكل الفروع ويعرض عددها في أعلى الصفحة الرئيسية، ويتحدّث كل 10 دقائق
var _opsBellT=null;
// مهام اليوم للجرس: أول مرة كاملة، وبعدها المهام اللي خلصت من آخر مرة بس (بهامش نص ساعة لو ساعة الجوال مختلفة)
// والنسخة محفوظة في الجهاز، فإعادة فتح التطبيق ما تقرا مهام اليوم كلها من جديد. وكل 3 ساعات قراءة كاملة احتياطاً
var OPS_DAY_FULL=3*36e5,_opsDay=null,_opsDayP={};
function _opsDayKey(){return 'lt1|'+FB+'|'+_auth.uid+'|opsDay';} // تنمسح مع الخروج مثل باقي النسخ (js/light.js)
function opsDayRuns(date){
  var k=date+'|'+_auth.uid;
  if(!_opsDayP[k])_opsDayP[k]=_opsDayLoad(date).then(function(r){delete _opsDayP[k];return r;},function(e){delete _opsDayP[k];throw e;});
  return _opsDayP[k];
}
async function _opsDayLoad(date){
  var t0=typeof srvNow==='function'?srvNow():Date.now(),u=_auth.uid,D=_opsDay; // وقت الخادم، عشان ساعة الجهاز الغلط ما تخلينا نفوّت مهام
  var ok=function(x){return x&&x.date===date&&x.uid===u&&x.runs&&x.at<=t0&&t0-x.full<OPS_DAY_FULL;};
  if(!ok(D)){D=null;try{D=await _idbGet(_opsDayKey());}catch(e){}if(!ok(D))D=null;}
  var L=D?await opsQuery('opsRuns',[['doneAt','GREATER_THAN',new Date(D.at-30*60000).toISOString()]]):await opsQuery('opsRuns',[['date','EQUAL',date]]);
  if(!D)D={date:date,uid:u,runs:{},full:t0};
  L.forEach(function(r){if(r.date===date)D.runs[r.id]=r;});D.at=t0;
  if(_auth&&_auth.uid===u){_opsDay=D;try{await _idbSet(_opsDayKey(),D);}catch(e){}}
  return D.runs;
}
if(typeof idleOnBack==='function')idleOnBack(function(){if(_auth&&_auth.uid)opsBellRefresh();}); // مو في صفحة الدخول
async function opsBellRefresh(){
  clearTimeout(_opsBellT);
  var el=document.getElementById('ops-bell');if(!el||curRole!=='super')return;
  if(document.hidden||(window.idleNow&&idleNow())){_opsBellT=setTimeout(opsBellRefresh,10*60*1000);return;} // الصفحة مو مفتوحة قدامه، أو الجهاز متروك
  opsAlertsRefresh();
  try{
    var now=opsNow();await ntReady();
    await opsLoadDefs(false);
    var items=opsItemsFor(now.date,opsAllBranches(),await opsDayRuns(now.date),now);
    var n=items.filter(function(x){return x.status==='missed';}).length;
    el.innerHTML='🔔 '+'<span class="ob-t">مهام فائتة: </span>'+n;el.setAttribute('aria-label','المهام الفائتة: '+n);
    var own=ntOps(),md=window.hkOpsMode?hkOpsMode():'missed',quiet=own||md!=='missed';
    el.style.display=n&&!quiet?'inline-block':'none'; // عنده مدير تشغيل، أو الوضع «الملخص فقط»: تبقى في بطاقة «مهام الفروع اليوم» بدون تنبيه
    var tc=document.getElementById('ops-today-card');
    if(tc&&md==='off'){tc.style.display='none';var a0=document.getElementById('ops-attn');if(a0)a0.style.display='none';}
    else if(tc){
      var t={done:0,missed:0,open:0,next:0};items.forEach(function(x){t[x.status]++;});
      window._opsToday={done:t.done,missed:t.missed,open:t.open,next:t.next,tot:items.length};if(window.hkPaint)hkPaint();
      var tot=items.length,pct=tot?Math.round(t.done*100/tot):0,C=2*Math.PI*36;
      tc.innerHTML='<div class="tc-top"><div class="tc-ring"><svg width="86" height="86" viewBox="0 0 86 86"><circle class="trk" cx="43" cy="43" r="36" fill="none" stroke-width="9"/>'+
        '<circle class="val" cx="43" cy="43" r="36" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+C.toFixed(1)+'" data-off="'+(C*(1-pct/100)).toFixed(1)+'"/></svg><b><span data-count="'+pct+'">0</span>%</b></div>'+
        '<div class="tc-head"><div class="tc-title">'+(window.rsIcon?rsIcon('ops_tasks',19):'')+'مهام الفروع اليوم</div>'+
        '<div class="tc-desc">'+(tot?('اكتمل '+t.done+' من '+arC(tot,'مهمة',1)+' في كل الفروع'+(t.missed?'، و'+t.missed+' فائتة وتحتاج متابعة':'')):'لا توجد مهام مجدولة اليوم. الإضافة من «الجدولة».')+'</div>'+
        '<span class="tc-go">التفاصيل'+(window.rsIcon?rsIcon('chev',14):' ←')+'</span></div></div>'+
        (tot?'<div class="tc-g">'+[['done','اكتملت'],['missed','فائتة'],['open','متاحة حالياً'],['next','قادمة']].map(function(k){
          return '<div class="tc-s'+(k[0]==='missed'&&t.missed?' bad':'')+'"><div class="tc-n" data-count="'+t[k[0]]+'">0</div><div class="tc-l">'+k[1]+'</div></div>';}).join('')+'</div>':'');
      tc.style.display='block';
      opsAnimateCard(tc);
      var at=document.getElementById('ops-attn');
      if(at){
        var miss=items.filter(function(x){return x.status==='missed';}).slice(0,4);
        if(quiet)miss=[];
        at.innerHTML=miss.length?'<div class="attn-h">'+(window.rsIcon?rsIcon('bell',16):'')+'يحتاج انتباهك'+(window.hkSecChip?hkSecChip('ops_tasks'):'')+'</div>'+(window.HK_HINT?'<div class="hk-hint">'+HK_HINT.attn+'</div>':'')+miss.map(function(x){
          return '<div class="attn-i" onclick="opsBellOpen()"><span class="t">'+x.s.start+'</span><span class="n">'+x.s.listName+'<small>'+x.b.name+'</small></span>'+opsChip('missed')+'</div>';}).join(''):'';
        at.style.display=miss.length?'block':'none';
      }
    }
  }catch(e){console.warn('ops bell',e);}
  _opsBellT=setTimeout(opsBellRefresh,10*60*1000);
}
function opsBellOpen(){_ops.tab='today';_ops.date=opsNow().date;go('pg-ops');initOpsAdmin();}
