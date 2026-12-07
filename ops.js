// ══════════════════════════════════════════════════════════
// مهام الفروع اليومية (بديل ريموتلي)
// ══════════════════════════════════════════════════════════
// المجموعات:
//   opsLists/{id}      قائمة مهام: {name, desc, steps:[{id,name,type,required,options,min,max,unit}], active}
//   opsSchedules/{id}  جدولة: {listId, listName, start:'HH:MM', windowMin, days:[0..6], branchIds:[], from, until, active}
//   opsRuns/{sched_branch_date}  تنفيذ: {scheduleId, listId, listName, branchId, branchName, date, status:'done', by, doneAt, answers}
//   opsPhotos/{id}     صور وملفات: {runId, stepId, branchId, date, data}  تنحذف بعد 14 يوم
// دخول الفروع: roles/{uid} = {role:'branch', branchId, branchName}، وappConfig/main.branchAuth = {branchId: uid}
// الحالة تنحسب بدون سيرفر: جاية، متاحة، خلصت، فاتت (بعد نهاية مدة السماح بدون تنفيذ).

var OPS_TYPES={ok:'تم',check:'صح',yes_no:'نعم / لا',photo:'صورة',camera:'كاميرا',file:'ملف',voice:'صوت',number:'رقم',
  text:'نص',select:'اختيار',date:'تاريخ',time:'وقت',datetime:'تاريخ ووقت',stopwatch:'ساعة إيقاف'};
var OPS_MEDIA={photo:1,camera:1,file:1,voice:1};
var OPS_DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var OPS_KEEP_DAYS=14;
var OPS_ST={done:['خلصت','#16A34A','#ECFDF5'],missed:['فاتت','#DC2626','#FEF2F2'],open:['متاحة الحين','#003B72','#E8EFF8'],next:['جاية','#636366','#F2F2F7']};
var _ops={lists:[],scheds:[],runs:{},tab:'today',date:''};
var curBranch=null;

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
  var st=opsMin(s.start),en=st+(parseInt(s.windowMin,10)||60);
  if(date<now.date||(date===now.date&&now.min>en))return 'missed';
  if(date>now.date||now.min<st)return 'next';
  return 'open';
}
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
async function opsQuery(col,filters){
  var f=filters.map(function(x){return {fieldFilter:{field:{fieldPath:x[0]},op:x[1],value:toFVal(x[2])}};});
  var where=f.length===1?f[0]:{compositeFilter:{op:'AND',filters:f}};
  var res=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({structuredQuery:{from:[{collectionId:col}],where:where}})});
  return (res||[]).filter(function(x){return x&&x.document;}).map(function(x){return _fbDoc(x.document);});
}
async function opsLoadDefs(fresh){
  var r=await Promise.all([fbGet('opsLists',{fresh:!!fresh}),fbGet('opsSchedules',{fresh:!!fresh})]);
  _ops.lists=r[0]||[];_ops.scheds=r[1]||[];
}
function opsIndex(runs){var m={};runs.forEach(function(r){m[r.id]=r;});return m;}
function opsAllBranches(){
  var seen={},out=[];
  emps.forEach(function(emp){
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
function opsChip(st){var c=OPS_ST[st];return '<span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;color:'+c[1]+';background:'+c[2]+';white-space:nowrap;">'+c[0]+'</span>';}
function opsPct(done,missed){return done+missed?Math.round(done/(done+missed)*100)+'%':'—';}

// ══ صفحة المدير ══
async function initOpsAdmin(){
  var body=document.getElementById('ops-body');
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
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
  el.innerHTML='<div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;"><input type="date" class="finp" id="ops-date" value="'+_ops.date+'" style="margin:0;" onchange="_ops.date=this.value;opsRenderToday();"/></div><div id="ops-day"><div class="load-st">جاري التحميل...</div></div>';
  var runs=await opsQuery('opsRuns',[['date','EQUAL',_ops.date]]);
  _ops.runs=opsIndex(runs);
  var items=opsItemsFor(_ops.date,opsAllBranches(),_ops.runs,opsNow());
  var day=document.getElementById('ops-day');
  if(!items.length){day.innerHTML='<div class="empty-st">ما فيه مهام مجدولة في هذا اليوم. أضف جدولة من تبويب «الجدولة».</div>';return;}
  var tot={done:0,missed:0,open:0,next:0};items.forEach(function(i){tot[i.status]++;});
  var h='<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:12px;">'+
    ['done','missed','open','next'].map(function(k){var c=OPS_ST[k];return '<div class="ops-stat" style="background:'+c[2]+';color:'+c[1]+';"><b data-count="'+tot[k]+'">'+tot[k]+'</b><span>'+c[0]+'</span></div>';}).join('')+'</div>';
  h+='<div style="font-size:12px;color:#636366;margin-bottom:10px;">نسبة الإنجاز (من المهام اللي انتهى وقتها أو خلصت): <b>'+opsPct(tot.done,tot.missed)+'</b></div>';
  var byB={};items.forEach(function(i){(byB[i.b.id]=byB[i.b.id]||{b:i.b,items:[]}).items.push(i);});
  Object.keys(byB).forEach(function(k){
    var g=byB[k],d=0,m=0;g.items.forEach(function(i){if(i.status==='done')d++;if(i.status==='missed')m++;});
    h+='<div class="card" style="padding:12px;margin-bottom:10px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><b style="font-size:14px;">'+g.b.name+'</b><span style="font-size:13px;font-weight:800;color:#003B72;">'+opsPct(d,m)+'</span></div><div style="margin-bottom:6px;">'+opsBar(d,g.items.length)+'</div>';
    g.items.forEach(function(i){
      h+='<div class="ops-row" '+(i.run?'onclick="opsShowRun(\''+i.id+'\')"':'')+'>'+
        '<span style="flex:none;width:44px;color:#636366;direction:ltr;text-align:right;">'+i.s.start+'</span><span style="flex:1;">'+i.s.listName+(i.run&&i.run.by?' <span style="color:#8E8E93;">· '+i.run.by+'</span>':'')+'</span>'+opsChip(i.status)+'</div>';
    });
    h+='</div>';
  });
  day.innerHTML=h;
}
async function opsShowRun(id){
  var r=_ops.runs[id];if(!r)return;
  var list=_ops.lists.find(function(l){return l.id===r.listId;})||{steps:[]};
  showM('<div class="shtitle">'+r.listName+'</div><div class="load-st">جاري التحميل...</div>');
  var photos=[];try{photos=await opsQuery('opsPhotos',[['runId','EQUAL',id]]);}catch(e){}
  var ph={};photos.forEach(function(p){ph[p.id]=p.data;});
  var h='<div class="shtitle">'+r.listName+'</div><div style="font-size:12px;color:#636366;margin-bottom:10px;">'+r.branchName+' · '+r.date+(r.by?' · نفّذها: '+r.by:'')+(r.doneAt?' · '+new Date(r.doneAt).toLocaleTimeString('ar-SA',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Riyadh'}):'')+'</div>';
  (list.steps||[]).forEach(function(st){
    var a=(r.answers||{})[st.id]||{},v=a.v;
    h+='<div style="padding:8px 0;border-top:1px solid #F2F2F7;"><div style="font-size:12px;font-weight:700;margin-bottom:4px;">'+st.name+'</div>';
    if(v==null||v===''){h+='<div style="font-size:12px;color:#8E8E93;">—</div>';}
    else if(OPS_MEDIA[st.type]){
      var data=ph[String(v).replace('media:','')]||'';
      if(/^data:image\//.test(data))h+='<img src="'+data+'" style="max-width:100%;border-radius:9px;"/>';
      else if(/^data:audio\//.test(data))h+='<audio controls src="'+data+'" style="width:100%;"></audio>';
      else if(data)h+='<a href="'+data+'" download="file" style="font-size:12px;">📎 تنزيل الملف</a>';
      else h+='<div style="font-size:12px;color:#8E8E93;">الملف انحذف بعد '+OPS_KEEP_DAYS+' يوم</div>';
    }
    else if(st.type==='yes_no')h+='<div style="font-size:13px;">'+(v===true||v==='true'?'نعم':'لا')+'</div>';
    else if(st.type==='ok'||st.type==='check')h+='<div style="font-size:13px;color:#16A34A;">✓ تم</div>';
    else if(st.type==='stopwatch')h+='<div style="font-size:13px;">'+Math.floor(v/60)+' د '+(v%60)+' ث</div>';
    else h+='<div style="font-size:13px;">'+esc(v)+(st.unit?' '+st.unit:'')+'</div>';
    h+='</div>';
  });
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
// حذف الصور الأقدم من 14 يوم (يشتغل لما المدير يفتح الصفحة)
async function opsPurgeOld(){
  try{
    var cut=opsAddDays(opsNow().date,-OPS_KEEP_DAYS);
    var old=await opsQuery('opsPhotos',[['date','LESS_THAN',cut]]);
    for(var i=0;i<old.length&&i<200;i++)await fbDel('opsPhotos',old[i].id);
  }catch(e){}
}

// ── التقرير ──
function opsRenderReport(){
  var now=opsNow(),from=_ops.rFrom||opsAddDays(now.date,-6),to=_ops.rTo||now.date;
  var el=document.getElementById('ops-tab');
  el.innerHTML='<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:8px;align-items:end;margin-bottom:12px;">'+
    '<div><label class="flbl">من</label><input type="date" class="finp" id="ops-rf" value="'+from+'" style="margin:0;"/></div>'+
    '<div><label class="flbl">إلى</label><input type="date" class="finp" id="ops-rt" value="'+to+'" style="margin:0;"/></div>'+
    '<button onclick="opsRunReport()" style="padding:11px 14px;background:#003B72;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">عرض</button></div><div id="ops-rep"></div>';
  opsRunReport();
}
async function opsRunReport(){
  var from=document.getElementById('ops-rf').value,to=document.getElementById('ops-rt').value;
  if(!from||!to||from>to){alert('اختر فترة صحيحة');return;}
  if(opsAddDays(from,92)<to){alert('أقصى فترة 3 شهور');return;}
  _ops.rFrom=from;_ops.rTo=to;
  var out=document.getElementById('ops-rep');out.innerHTML='<div class="load-st">جاري التحميل...</div>';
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
    return '<div class="sechd">'+title+'</div><div class="card" style="padding:4px 12px;margin-bottom:12px;">'+rows.map(function(r){
      var p=r.done+r.missed?Math.round(r.done/(r.done+r.missed)*100):0;
      return '<div style="padding:8px 0;border-bottom:1px solid #F2F2F7;"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><b>'+r.n+'</b><span>'+r.done+' خلصت · '+r.missed+' فاتت · <b style="color:#003B72;">'+opsPct(r.done,r.missed)+'</b></span></div>'+
        '<div style="height:6px;background:#F2F2F7;border-radius:3px;overflow:hidden;"><div style="height:100%;width:'+p+'%;background:'+(p>=80?'#16A34A':p>=50?'#D97706':'#DC2626')+';"></div></div></div>';}).join('')+'</div>';
  }
  out.innerHTML=(table('حسب الفرع',byB)+table('حسب القائمة',byL))||'<div class="empty-st">ما فيه مهام في هذي الفترة</div>';
}

// ── القوائم ──
function opsRenderLists(){
  var el=document.getElementById('ops-tab');
  var act=_ops.lists.filter(function(l){return l.active!==false;});
  var h='<button onclick="opsEditList(\'\')" style="width:100%;padding:12px;background:#003B72;color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:12px;display:flex;align-items:center;justify-content:center;gap:6px;">'+(window.rsIcon?rsIcon('plus',18):'')+'قائمة جديدة</button>';
  var have={};act.forEach(function(l){have[l.name]=1;});
  var left=OPS_SEED.filter(function(x){return !have[x[0]];}).length;
  if(left)h+='<button onclick="opsImportSeed()" style="width:100%;padding:10px;background:#E8EFF8;color:#003B72;border:none;border-radius:11px;font-size:12px;font-weight:700;cursor:pointer;margin-bottom:12px;display:flex;align-items:center;justify-content:center;gap:6px;">'+(window.rsIcon?rsIcon('download',17):'')+'استيراد قوائم ريموتلي ('+left+')</button>';
  if(!act.length)h+='<div class="empty-st">ما فيه قوائم</div>';
  var _i;
  act.forEach(function(l){
    h+='<div class="card rs-in list-row" style="--i:'+(_i=(typeof _i==='number'?_i+1:0))+';margin-bottom:8px;"><span class="list-ico">'+(window.rsIcon?rsIcon('list',20):'')+'</span><div style="flex:1;min-width:0;"><b style="font-size:14px;">'+l.name+'</b><div style="font-size:12px;color:#8E8E93;margin-top:2px;">'+(l.steps||[]).length+' خطوة'+(l.desc?' · '+l.desc:'')+'</div></div>'+
      '<button data-id="'+l.id+'" onclick="opsEditList(this.getAttribute(\'data-id\'))" style="padding:8px 13px;background:#E8EFF8;color:#003B72;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">تعديل</button></div>';
  });
  el.innerHTML=h;
}
function opsStepRow(st,i){
  var types=Object.keys(OPS_TYPES).map(function(k){return '<option value="'+k+'"'+(st.type===k?' selected':'')+'>'+OPS_TYPES[k]+'</option>';}).join('');
  var extra=st.type==='select'?(st.options||[]).join('، '):st.type==='number'?((st.min!=null?st.min:'')+'-'+(st.max!=null?st.max:'')+' '+(st.unit||'')).trim().replace(/^-$/,''):'';
  return '<div class="ops-step" style="border:1px solid #E5E5EA;border-radius:10px;padding:9px;margin-bottom:8px;">'+
    '<div style="display:flex;gap:6px;margin-bottom:6px;"><input class="finp os-name" value="'+esc(st.name||'')+'" placeholder="اسم الخطوة" style="margin:0;flex:1;"/>'+
    '<button onclick="this.closest(\'.ops-step\').remove()" style="flex:none;width:40px;background:#FEF2F2;color:#DC2626;border:none;border-radius:8px;cursor:pointer;">✕</button></div>'+
    '<div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;"><select class="finp os-type" style="margin:0;" onchange="var x=this.closest(\'.ops-step\').querySelector(\'.os-extra\');x.style.display=(this.value===\'select\'||this.value===\'number\')?\'block\':\'none\';x.placeholder=this.value===\'select\'?\'الخيارات، بينها فاصلة\':\'المدى والوحدة مثل 0-10 درجة\';">'+types+'</select>'+
    '<label style="font-size:12px;white-space:nowrap;"><input type="checkbox" class="os-req"'+(st.required!==false?' checked':'')+'/> إجبارية</label></div>'+
    '<input class="finp os-extra" value="'+esc(extra)+'" placeholder="'+(st.type==='number'?'المدى والوحدة مثل 0-10 درجة':'الخيارات، بينها فاصلة')+'" style="margin:6px 0 0;display:'+(st.type==='select'||st.type==='number'?'block':'none')+';"/>'+
    '<input type="hidden" class="os-id" value="'+esc(st.id||('s'+Date.now().toString(36)+i))+'"/></div>';
}
function opsEditList(id){
  var l=_ops.lists.find(function(x){return x.id===id;})||{name:'',desc:'',steps:[{type:'photo',required:true}]};
  window._opsEditId=id;
  var h='<div class="shtitle">'+(id?'تعديل قائمة':'قائمة جديدة')+'</div>'+
    '<label class="flbl">اسم القائمة</label><input class="finp" id="ol-name" value="'+esc(l.name)+'"/>'+
    '<label class="flbl">وصف (اختياري)</label><input class="finp" id="ol-desc" value="'+esc(l.desc||'')+'"/>'+
    '<div class="sechd">الخطوات</div><div id="ol-steps">'+(l.steps||[]).map(opsStepRow).join('')+'</div>'+
    '<button onclick="document.getElementById(\'ol-steps\').insertAdjacentHTML(\'beforeend\',opsStepRow({type:\'photo\',required:true},Date.now()))" style="width:100%;padding:9px;background:#F2F2F7;border:none;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;margin-bottom:10px;">+ خطوة</button>'+
    '<div class="fbrow">'+(id?'<button class="fcancel" style="color:#DC2626;" onclick="opsArchiveList()">حذف</button>':'')+'<button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSaveList()">حفظ</button></div>';
  showM(h);
}
async function opsSaveList(){
  var name=document.getElementById('ol-name').value.trim();if(!name){alert('اسم القائمة مطلوب');return;}
  var steps=[],bad='';
  document.querySelectorAll('#ol-steps .ops-step').forEach(function(row){
    var st={id:row.querySelector('.os-id').value,name:row.querySelector('.os-name').value.trim(),type:row.querySelector('.os-type').value,required:row.querySelector('.os-req').checked};
    var ex=row.querySelector('.os-extra').value.trim();
    if(!st.name)bad='كل خطوة تحتاج اسم';
    if(st.type==='select'){st.options=ex.split(/[،,]/).map(function(x){return x.trim();}).filter(Boolean);if(st.options.length<2)bad='خطوة الاختيار تحتاج خيارين على الأقل';}
    if(st.type==='number'&&ex){var m=ex.match(/^\s*(-?[\d.]+)?\s*-\s*(-?[\d.]+)?\s*(.*)$/);if(m){if(m[1])st.min=parseFloat(m[1]);if(m[2])st.max=parseFloat(m[2]);if(m[3])st.unit=m[3].trim();}else st.unit=ex;}
    steps.push(st);
  });
  if(!steps.length)bad='أضف خطوة وحدة على الأقل';
  if(bad){alert(bad);return;}
  document.getElementById('fok').disabled=true;
  var data={name:name,desc:document.getElementById('ol-desc').value.trim(),steps:steps,active:true,updatedAt:new Date().toISOString()};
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
  var h='<button onclick="opsNewSched()" style="width:100%;padding:12px;background:#003B72;color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:12px;display:flex;align-items:center;justify-content:center;gap:6px;">'+(window.rsIcon?rsIcon('plus',18):'')+'جدولة جديدة</button>';
  if(!act.length)h+='<div class="empty-st">ما فيه جدولات</div>';
  act.forEach(function(s){
    var days=(s.days||[]).length===7?'كل يوم':(s.days||[]).map(function(d){return OPS_DAYS[d];}).join('، ');
    h+='<div class="card rs-in" style="margin-bottom:8px;"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div class="list-row"><span class="list-ico">'+(window.rsIcon?rsIcon('calendar',20):'')+'</span><b style="font-size:14px;">'+s.listName+'</b></div>'+
      '<button data-id="'+s.id+'" onclick="opsStopSched(this.getAttribute(\'data-id\'))" style="padding:5px 10px;background:#FEF2F2;color:#DC2626;border:none;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;">إيقاف</button></div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;font-size:12px;color:#636366;">'+
        '<span style="display:inline-flex;align-items:center;gap:5px;background:#F2F2F7;border-radius:99px;padding:4px 10px;">'+(window.rsIcon?rsIcon('clock',14):'')+'<span style="direction:ltr;">'+s.start+' – '+opsHHMM(opsMin(s.start)+(parseInt(s.windowMin,10)||60))+'</span></span>'+
        '<span style="display:inline-flex;align-items:center;gap:5px;background:#F2F2F7;border-radius:99px;padding:4px 10px;">'+(window.rsIcon?rsIcon('calendar',14):'')+days+'</span>'+
        (s.branchIds||[]).map(function(b){return '<span style="display:inline-flex;align-items:center;gap:5px;background:#E8EFF8;color:#003B72;border-radius:99px;padding:4px 10px;">'+(window.rsIcon?rsIcon('branch',14):'')+(bn[b]||b)+'</span>';}).join('')+'</div></div>';
  });
  el.innerHTML=h;
}
function opsNewSched(){
  var lists=_ops.lists.filter(function(l){return l.active!==false;});
  if(!lists.length){alert('أضف قائمة أول');return;}
  var h='<div class="shtitle">جدولة جديدة</div><label class="flbl">القائمة</label><select class="finp" id="os-list">'+lists.map(function(l){return '<option value="'+l.id+'">'+l.name+'</option>';}).join('')+'</select>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><div><label class="flbl">تبدأ الساعة</label><input class="finp" id="os-start" type="time" value="10:00"/></div>'+
    '<div><label class="flbl">مدة السماح (دقيقة)</label><input class="finp" id="os-win" type="number" min="5" max="1440" value="60"/></div></div>'+
    '<label class="flbl">الأيام</label><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">'+OPS_DAYS.map(function(d,i){return '<label style="font-size:12px;background:#F2F2F7;padding:6px 10px;border-radius:8px;"><input type="checkbox" class="os-day" value="'+i+'" checked/> '+d+'</label>';}).join('')+'</div>'+
    '<label class="flbl">الفروع</label><label style="font-size:12px;display:block;margin-bottom:6px;"><input type="checkbox" onchange="document.querySelectorAll(\'.os-br\').forEach(function(c){c.checked=this.checked;}.bind(this))"/> كل الفروع</label>'+
    '<div style="max-height:180px;overflow-y:auto;margin-bottom:10px;">'+opsAllBranches().map(function(b){return '<label style="display:block;font-size:12px;padding:4px 0;"><input type="checkbox" class="os-br" value="'+esc(b.id)+'"/> '+b.name+'</label>';}).join('')+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSaveSched()">حفظ</button></div>';
  showM(h);
}
async function opsSaveSched(){
  var lid=document.getElementById('os-list').value,l=_ops.lists.find(function(x){return x.id===lid;});
  var days=[].map.call(document.querySelectorAll('.os-day:checked'),function(c){return parseInt(c.value,10);});
  var brs=[].map.call(document.querySelectorAll('.os-br:checked'),function(c){return c.value;});
  var start=document.getElementById('os-start').value,win=parseInt(document.getElementById('os-win').value,10)||60;
  if(!/^\d\d:\d\d$/.test(start)){alert('اختر وقت البداية');return;}
  if(!days.length){alert('اختر يوم واحد على الأقل');return;}
  if(!brs.length){alert('اختر فرع واحد على الأقل');return;}
  if(opsMin(start)+win>1440){alert('المهمة لازم تخلص قبل نهاية اليوم');return;}
  document.getElementById('fok').disabled=true;
  await fbAdd('opsSchedules',{listId:lid,listName:l.name,start:start,windowMin:win,days:days,branchIds:brs,from:opsNow().date,active:true,createdAt:new Date().toISOString()});
  await opsLoadDefs(true);closeM();renderOpsAdmin();
}
async function opsStopSched(id){
  if(!confirm('إيقاف الجدولة من بكرة؟ مهام اليوم تبقى.'))return;
  await fbUp('opsSchedules',id,{active:false,until:opsNow().date});
  await opsLoadDefs(true);renderOpsAdmin();
}

// ── دخول الفروع ──
function opsRenderLogins(){
  var el=document.getElementById('ops-tab'),auth=(_appCfg&&_appCfg.branchAuth)||{};
  var h='<div style="font-size:12px;color:#636366;margin-bottom:10px;line-height:1.7;">كل فرع له كلمة سر من 10 أرقام يدخل فيها جوال أو تابلت الفرع، ويشوف مهام فرعه بس. الموظف يكتب اسمه وهو ينفّذ.</div>';
  opsAllBranches().forEach(function(b){
    h+='<div class="card rs-in list-row" style="margin-bottom:8px;"><span class="list-ico" style="'+(auth[b.id]?'background:#ECFDF5;color:#16A34A;':'')+'">'+(window.rsIcon?rsIcon(auth[b.id]?'lock':'key',20):'')+'</span><div style="flex:1;"><b style="font-size:14px;">'+b.name+'</b><div style="font-size:12px;margin-top:2px;color:'+(auth[b.id]?'#16A34A':'#8E8E93')+';">'+(auth[b.id]?'الدخول مفعّل':'بدون كلمة سر')+'</div></div>'+
      '<button data-id="'+esc(b.id)+'" data-n="'+esc(b.name)+'" onclick="opsBranchPin(this)" style="padding:8px 13px;background:#E8EFF8;color:#003B72;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">'+(auth[b.id]?'تغيير':'تفعيل')+'</button></div>';
  });
  el.innerHTML=h;
}
function opsBranchPin(btn){
  window._opsPinB={id:btn.getAttribute('data-id'),name:btn.getAttribute('data-n')};
  showM('<div class="shtitle">كلمة سر — '+esc(window._opsPinB.name)+'</div><input class="finp" id="ob-pin" inputmode="numeric" maxlength="10" placeholder="0000000000" autocomplete="off" style="font-family:monospace;letter-spacing:3px;font-size:16px;text-align:center;"/>'+
    '<button onclick="document.getElementById(\'ob-pin\').value=Array.from({length:10},function(){return Math.floor(Math.random()*10);}).join(\'\')" style="display:block;margin-bottom:11px;padding:5px 12px;background:#F2F2F7;border:none;border-radius:7px;font-size:12px;color:#003B72;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">'+(window.rsIcon?rsIcon('shuffle',15):'')+'توليد عشوائي</button>'+
    '<div style="font-size:11px;color:#8E8E93;margin-bottom:10px;">اكتبها في مكان آمن قبل الحفظ. الكلمة القديمة تتوقف.</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSaveBranchPin()">حفظ</button></div>');
}
async function opsSaveBranchPin(){
  var pin=document.getElementById('ob-pin').value.trim(),b=window._opsPinB;
  if(!/^\d{10}$/.test(pin)){alert('كلمة السر 10 أرقام');return;}
  var btn=document.getElementById('fok');btn.disabled=true;
  try{
    var uid=await authAccountFor(pin),owner=await authRoleOf(uid);
    if(owner&&!(owner.role==='branch'&&owner.branchId===b.id)){alert('كلمة السر مستخدمة — اختر غيرها');btn.disabled=false;return;}
    await fbUp('roles',uid,{role:'branch',branchId:b.id,branchName:b.name});
    var auth=Object.assign({},(_appCfg&&_appCfg.branchAuth)||{}),old=auth[b.id];
    if(old&&old!==uid){try{await fbDel('roles',old);}catch(e){}}
    auth[b.id]=uid;await fbUp('appConfig','main',{branchAuth:auth});_appCfg.branchAuth=auth;
    closeM();renderOpsAdmin();
  }catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));btn.disabled=false;}
}

// ══ صفحة الفرع ══
async function opsBranchInit(){
  document.getElementById('br-title').textContent=curBranch.name;
  var body=document.getElementById('br-body');body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{
    await opsLoadDefs(true);
    var now=opsNow();
    var runs=await opsQuery('opsRuns',[['branchId','EQUAL',curBranch.id],['date','EQUAL',now.date]]);
    _ops.runs=opsIndex(runs);
    var items=opsItemsFor(now.date,[{id:curBranch.id,name:curBranch.name}],_ops.runs,now);
    _ops.branchItems=items;
    var bd=items.filter(function(x){return x.status==='done';}).length,bo=items.filter(function(x){return x.status==='open';}).length;
    var h='<div class="bsum" style="background:#fff;border-radius:14px;box-shadow:0 1px 3px rgba(0,0,0,.06);padding:13px;margin-bottom:12px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><b style="font-size:15px;">'+OPS_DAYS[opsDow(now.date)]+' <span style="font-weight:500;color:#636366;font-size:13px;">'+now.date+'</span></b>'+
      '<span style="font-size:13px;font-weight:700;color:#16A34A;">خلصت '+bd+' من '+items.length+'</span></div>'+opsBar(bd,items.length)+
      (bo?'<div style="font-size:12px;color:#003B72;font-weight:700;margin-top:8px;">👇 عندك '+bo+' مهمة متاحة الحين، اضغط عليها وابدأ</div>':'')+'</div>';
    if(!items.length)h+='<div class="empty-st">ما فيه مهام اليوم</div>';
    items.forEach(function(i,k){
      var can=i.status==='open';
      h+='<div class="card'+(can?' ops-open-pulse':'')+'" '+(can?'onclick="opsOpenRun('+k+')" style="cursor:pointer;':'style="')+'padding:13px;margin-bottom:8px;display:flex;align-items:center;gap:10px;'+(can?'border:2px solid var(--brand);':'')+'">'+
        '<div style="flex:none;text-align:center;direction:ltr;font-size:12px;color:#636366;line-height:1.3;">'+i.s.start+'<br>'+opsHHMM(opsMin(i.s.start)+(parseInt(i.s.windowMin,10)||60))+'</div>'+
        '<div style="flex:1;"><b style="font-size:14px;">'+i.s.listName+'</b>'+(i.run&&i.run.by?'<div style="font-size:11px;color:#8E8E93;">'+i.run.by+'</div>':'')+'</div>'+(can?'<span style="flex:none;background:#003B72;color:#fff;font-size:13px;font-weight:700;padding:9px 14px;border-radius:10px;">ابدأ ←</span>':opsChip(i.status))+'</div>';
    });
    h+='<button onclick="opsBranchInit()" style="width:100%;padding:10px;background:#F2F2F7;border:none;border-radius:10px;font-size:12px;cursor:pointer;margin-top:6px;">↻ تحديث</button>';
    body.innerHTML=h;
  }catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل، اضغط تحديث</div><button onclick="opsBranchInit()" style="width:100%;padding:10px;">↻ تحديث</button>';}
}
function _opsNames(){try{return JSON.parse(localStorage.getItem('opsNames_'+curBranch.id)||'[]');}catch(e){return [];}}
function opsField(st){
  var id='of-'+st.id;window._opsStepN=(window._opsStepN||0)+1;
  var h='<div class="run-step" data-sid="'+st.id+'" style="--i:'+window._opsStepN+'"><div class="run-step-h"><span class="run-num">'+window._opsStepN+'</span><span class="run-name">'+st.name+(st.required!==false?' <span style="color:#DC2626;">*</span>':'')+'</span></div>';
  switch(st.type){
    case 'ok':case 'check':h+='<label style="font-size:14px;"><input type="checkbox" id="'+id+'" style="width:22px;height:22px;vertical-align:middle;"/> تم</label>';break;
    case 'yes_no':h+='<div style="display:flex;gap:8px;"><label style="flex:1;background:#F2F2F7;padding:10px;border-radius:9px;text-align:center;"><input type="radio" name="'+id+'" value="true"/> نعم</label><label style="flex:1;background:#F2F2F7;padding:10px;border-radius:9px;text-align:center;"><input type="radio" name="'+id+'" value="false"/> لا</label></div>';break;
    case 'photo':case 'camera':h+='<input type="file" id="'+id+'" accept="image/*"'+(st.type==='camera'?' capture="environment"':'')+' class="finp" style="margin:0;"/>';break;
    case 'file':h+='<input type="file" id="'+id+'" accept="image/*,application/pdf" class="finp" style="margin:0;"/>';break;
    case 'voice':h+='<div style="display:flex;gap:8px;align-items:center;"><button type="button" id="'+id+'-btn" onclick="opsRec(\''+st.id+'\')" style="padding:10px 14px;background:#FEF2F2;color:#DC2626;border:none;border-radius:9px;font-weight:700;cursor:pointer;">🎙️ تسجيل</button><span id="'+id+'-st" style="font-size:12px;color:#636366;"></span></div>'+
      '<input type="file" id="'+id+'" accept="audio/*" class="finp" style="margin:8px 0 0;"/>';break;
    case 'number':h+='<div style="display:flex;gap:8px;align-items:center;"><input type="number" inputmode="decimal" id="'+id+'" class="finp" style="margin:0;"'+(st.min!=null?' min="'+st.min+'"':'')+(st.max!=null?' max="'+st.max+'"':'')+'/>'+(st.unit?'<span style="font-size:12px;">'+st.unit+'</span>':'')+'</div>';break;
    case 'text':h+='<textarea id="'+id+'" class="finp" rows="2" maxlength="1000" style="margin:0;"></textarea>';break;
    case 'select':h+='<select id="'+id+'" class="finp" style="margin:0;"><option value="">— اختر —</option>'+(st.options||[]).map(function(o){return '<option>'+o+'</option>';}).join('')+'</select>';break;
    case 'date':h+='<input type="date" id="'+id+'" class="finp" style="margin:0;"/>';break;
    case 'time':h+='<input type="time" id="'+id+'" class="finp" style="margin:0;"/>';break;
    case 'datetime':h+='<input type="datetime-local" id="'+id+'" class="finp" style="margin:0;"/>';break;
    case 'stopwatch':h+='<div style="display:flex;gap:8px;align-items:center;"><button type="button" onclick="opsSW(\''+st.id+'\')" id="'+id+'-btn" style="padding:10px 14px;background:#E8EFF8;color:#003B72;border:none;border-radius:9px;font-weight:700;cursor:pointer;">▶ ابدأ</button><input type="number" id="'+id+'" class="finp" readonly style="margin:0;width:110px;" placeholder="ثانية"/></div>';break;
  }
  return h+'</div>';
}
function opsOpenRun(k){
  var i=_ops.branchItems[k];if(!i||i.status!=='open')return;
  var list=_ops.lists.find(function(l){return l.id===i.s.listId;});
  if(!list){alert('القائمة غير موجودة');return;}
  window._opsCur={item:i,list:list,media:{},sw:{}};
  var names=_opsNames();
  window._opsStepN=0;
  var h='<div class="run-head"><div class="shtitle" style="margin-bottom:4px;">'+list.name+'</div><div class="run-meta">'+(list.steps||[]).length+' خطوة · لين '+opsHHMM(opsMin(i.s.start)+(parseInt(i.s.windowMin,10)||60))+'</div>'+
    '<div class="pbar run-bar"><i id="run-bar" style="width:0%;animation:none;"></i></div></div>'+(list.desc?'<div style="font-size:12px;color:#636366;margin-bottom:8px;">'+list.desc+'</div>':'')+
    '<label class="flbl">اسمك <span style="color:#DC2626;">*</span></label><input class="finp" id="of-by" list="of-names" value="'+esc(names[0]||'')+'" autocomplete="off"/><datalist id="of-names">'+names.map(function(n){return '<option value="'+esc(n)+'">';}).join('')+'</datalist>'+
    (list.steps||[]).map(opsField).join('')+
    '<div class="fbrow run-foot"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="opsSubmit()">تم ✓</button></div>';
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
    else if(el){ok=(el.type==='checkbox')?el.checked:(el.type==='file'?!!(el.files&&el.files.length)||!!c.media[st.id]:el.value!=='');}
    var box=document.querySelector('.run-step[data-sid="'+st.id+'"]');if(box)box.classList.toggle('done',ok);
    if(ok)done++;
  });
  var b=document.getElementById('run-bar');if(b)b.style.width=(steps.length?Math.round(done*100/steps.length):0)+'%';
}
// احتفال صغير بعد الإنهاء
function opsCelebrate(name){
  var d=document.createElement('div');d.className='done-burst';d.innerHTML='<div class="done-card"><svg viewBox="0 0 52 52" width="76" height="76"><circle cx="26" cy="26" r="24" fill="none"/><path fill="none" d="M15 27l7 7 15-16"/></svg><b>أحسنت!</b><span>'+esc(name||'')+' انحفظت</span></div>';
  document.body.appendChild(d);try{if(navigator.vibrate)navigator.vibrate(30);}catch(e){}
  setTimeout(function(){d.classList.add('out');},1300);setTimeout(function(){d.remove();},1700);
}
// ساعة الإيقاف
function opsSW(sid){
  var c=window._opsCur,b=document.getElementById('of-'+sid+'-btn'),inp=document.getElementById('of-'+sid);
  if(c.sw[sid]&&c.sw[sid].t){clearInterval(c.sw[sid].t);c.sw[sid].t=null;b.textContent='▶ كمّل';return;}
  var base=parseInt(inp.value,10)||0,t0=Date.now();
  c.sw[sid]={t:setInterval(function(){inp.value=base+Math.floor((Date.now()-t0)/1000);},500)};b.textContent='⏸ وقّف';
}
// تسجيل الصوت (أقصى دقيقتين)
async function opsRec(sid){
  var c=window._opsCur,b=document.getElementById('of-'+sid+'-btn'),st=document.getElementById('of-'+sid+'-st');
  if(c.rec&&c.rec.state==='recording'){c.rec.stop();return;}
  try{
    var stream=await navigator.mediaDevices.getUserMedia({audio:true});
    var rec=new MediaRecorder(stream),chunks=[];c.rec=rec;
    rec.ondataavailable=function(e){chunks.push(e.data);};
    rec.onstop=function(){stream.getTracks().forEach(function(t){t.stop();});clearTimeout(c.recT);
      var blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});var fr=new FileReader();
      fr.onload=function(){c.media[sid]=fr.result;st.textContent='✓ تسجيل جاهز ('+Math.round(blob.size/1024)+' ك.ب)';b.textContent='🎙️ إعادة';};fr.readAsDataURL(blob);};
    rec.start();b.textContent='⏹ إيقاف';st.textContent='جاري التسجيل...';c.recT=setTimeout(function(){if(rec.state==='recording')rec.stop();},120000);
  }catch(e){st.textContent='التسجيل غير متاح، ارفع ملف صوت';}
}
function _opsReadFile(f){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(fr.result);};fr.onerror=function(){rej(new Error('تعذّر قراءة الملف'));};fr.readAsDataURL(f);});}
async function opsSubmit(){
  var c=window._opsCur,i=c.item,list=c.list,btn=document.getElementById('fok');
  var by=document.getElementById('of-by').value.trim();if(!by){alert('اكتب اسمك');return;}
  var answers={},media=[],miss='';
  for(var k=0;k<(list.steps||[]).length;k++){
    var st=list.steps[k],el=document.getElementById('of-'+st.id),v=null;
    if(st.type==='ok'||st.type==='check')v=el.checked?true:null;
    else if(st.type==='yes_no'){var r=document.querySelector('input[name="of-'+st.id+'"]:checked');v=r?r.value==='true':null;}
    else if(OPS_MEDIA[st.type]){
      var f=el&&el.files&&el.files[0];
      if(f){
        if(/^image\//.test(f.type)){try{v=await _reqCompress(f);}catch(e){alert(e.message);return;}}
        else{if(f.size>650*1024){alert('الملف «'+st.name+'» أكبر من 650 ك.ب');return;}v=await _opsReadFile(f);}
      }else if(c.media[st.id])v=c.media[st.id];
      if(v&&v.length>900000){alert('الملف «'+st.name+'» كبير، صغّره وحاول مرة ثانية');return;}
      if(v){media.push({step:st.id,data:v});v='pending';}
    }
    else if(st.type==='number'){if(el.value!==''){v=parseFloat(el.value);if(isNaN(v)||(st.min!=null&&v<st.min)||(st.max!=null&&v>st.max)){alert('«'+st.name+'» لازم يكون رقم'+(st.min!=null&&st.max!=null?' بين '+st.min+' و'+st.max:''));return;}}}
    else if(st.type==='stopwatch'){if(c.sw[st.id]&&c.sw[st.id].t){alert('وقّف ساعة الإيقاف أول');return;}v=el.value===''?null:parseInt(el.value,10);}
    else v=(el.value||'').trim()||null;
    if(v===null&&st.required!==false&&!miss)miss=st.name;
    if(v!==null)answers[st.id]={v:v};
  }
  if(miss){alert('الخطوة «'+miss+'» إجبارية');return;}
  if(opsStatus(i.s,i.date,null,opsNow())!=='open'){alert('انتهى وقت هذي المهمة');closeM();opsBranchInit();return;}
  btn.disabled=true;btn.textContent='جاري الحفظ...';
  try{
    for(var m=0;m<media.length;m++){
      var res=await fbAdd('opsPhotos',{runId:i.id,stepId:media[m].step,branchId:curBranch.id,date:i.date,data:media[m].data,at:new Date().toISOString()});
      answers[media[m].step]={v:'media:'+(res&&res.name?res.name.split('/').pop():'')};
    }
    await fbUp('opsRuns',i.id,{scheduleId:i.s.id,listId:list.id,listName:list.name,branchId:curBranch.id,branchName:curBranch.name,date:i.date,
      status:'done',by:by,doneAt:new Date().toISOString(),answers:answers});
    var names=_opsNames().filter(function(n){return n!==by;});names.unshift(by);
    try{localStorage.setItem('opsNames_'+curBranch.id,JSON.stringify(names.slice(0,15)));}catch(e){}
    closeM();opsCelebrate(list.name);opsBranchInit();
  }catch(e){btn.disabled=false;btn.textContent='إعادة المحاولة';alert('تعذّر الحفظ: '+(e&&e.message||''));}
}

// قوائم ريموتلي الـ14 (منقولة من نظام متابعة الفروع، كل الخطوات إجبارية)
var OPS_SEED=[["فتح وتنظيف ماكينة الآيس كريم", [["فتح وغسل ماكينة الآيس كريم", "camera"]]], ["متطلبات التنظيف", [["تنظيف الطاولات", "camera"], ["تنظيف الأرضيات", "camera"], ["تنظيف الثلاجة", "camera"], ["تنظيف المايكرويف", "camera"]]], ["Backflash shore basket steam head soap (baowdr)", [["Backflash shore basket steam head soap", "camera"]]], ["تاريخ صلاحية الحلويات", [["تصوير تاريخ صلاحية الحلويات", "camera"], ["التأكد من تاريخ صلاحية الحلويات", "ok"]]], ["فحوصات السبت", [["صورة المكيف", "camera"], ["فلتر ماكينة الثلج", "camera"], ["Lupine soap coffee day", "camera"]]], ["تنظيف الزجاج واللوحة", [["تنظيف الزجاج", "camera"], ["تنظيف اللوحة", "camera"], ["تنظيف المنطقة المحيطة", "camera"]]], ["كل الأغراض جاهزة", [["كل الأغراض جاهزة", "ok"]]], ["رأس بخار سلة الشور", [["Esteem solution", "camera"], ["Backflash", "camera"], ["Basket shower screen", "camera"]]], ["فلتر الطاحونة (صورة)", [["فلتر حبوب الطاحونة", "camera"]]], ["الغسيل الكامل بالصابون", [["الغسيل الكامل بالصابون", "camera"]]], ["فتح فلتر الطاحونة", [["فتح فلتر الطاحونة وتنظيفه", "camera"]]], ["فحص ماكينة الآيس كريم", [["غسل ماكينة الآيس كريم", "camera"]]], ["غسل الأدوات بالصابون", [["غسل الأدوات بالصابون", "camera"]]], ["طاحونة الإسبريسو", [["طاحونة الإسبريسو", "camera"]]]];
async function opsImportSeed(){
  var have={};_ops.lists.forEach(function(l){if(l.active!==false)have[l.name]=1;});
  var todo=OPS_SEED.filter(function(x){return !have[x[0]];});
  if(!todo.length){alert('القوائم موجودة');return;}
  if(!confirm('استيراد '+todo.length+' قائمة من ريموتلي بدون جدولة؟'))return;
  var now=new Date().toISOString();
  for(var i=0;i<todo.length;i++){
    await fbAdd('opsLists',{name:todo[i][0],desc:'من ريموتلي',active:true,createdAt:now,updatedAt:now,
      steps:todo[i][1].map(function(s,k){return {id:'s'+(k+1),name:s[0],type:s[1],required:true};})});
  }
  await opsLoadDefs(true);renderOpsAdmin();
}

// ══ جرس المهام الفائتة للمدير ══
// يحسب مهام اليوم اللي فاتت لكل الفروع ويعرض عددها في أعلى الصفحة الرئيسية، ويتحدّث كل 10 دقائق
var _opsBellT=null;
async function opsBellRefresh(){
  clearTimeout(_opsBellT);
  var el=document.getElementById('ops-bell');if(!el||curRole!=='super')return;
  try{
    var now=opsNow();
    await opsLoadDefs(false);
    var runs=await opsQuery('opsRuns',[['date','EQUAL',now.date]]);
    var items=opsItemsFor(now.date,opsAllBranches(),opsIndex(runs),now);
    var n=items.filter(function(x){return x.status==='missed';}).length;
    el.textContent='🔔 '+n+' مهمة فاتت';
    el.style.display=n?'inline-block':'none';
    var tc=document.getElementById('ops-today-card');
    if(tc){
      var t={done:0,missed:0,open:0,next:0};items.forEach(function(x){t[x.status]++;});
      var tot=items.length,pct=tot?Math.round(t.done*100/tot):0,C=2*Math.PI*36;
      tc.innerHTML='<div class="tc-top"><div class="tc-ring"><svg width="86" height="86" viewBox="0 0 86 86"><circle class="trk" cx="43" cy="43" r="36" fill="none" stroke-width="9"/>'+
        '<circle class="val" cx="43" cy="43" r="36" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+C.toFixed(1)+'" data-off="'+(C*(1-pct/100)).toFixed(1)+'"/></svg><b><span data-count="'+pct+'">0</span>%</b></div>'+
        '<div class="tc-head"><div class="tc-title">'+(window.rsIcon?rsIcon('ops_tasks',19):'')+'مهام الفروع اليوم</div>'+
        '<div class="tc-desc">'+(tot?('خلص '+t.done+' من '+tot+' مهمة في كل الفروع'+(t.missed?'، و'+t.missed+' فاتت وتحتاج متابعة':'')):'ما فيه مهام مجدولة اليوم. أضف جدولة من «الجدولة».')+'</div>'+
        '<span class="tc-go">التفاصيل'+(window.rsIcon?rsIcon('chev',14):' ←')+'</span></div></div>'+
        (tot?'<div class="tc-g">'+[['done','خلصت'],['missed','فاتت'],['open','متاحة الحين'],['next','جاية']].map(function(k){
          return '<div class="tc-s'+(k[0]==='missed'&&t.missed?' bad':'')+'"><div class="tc-n" data-count="'+t[k[0]]+'">0</div><div class="tc-l">'+k[1]+'</div></div>';}).join('')+'</div>':'');
      tc.style.display='block';
      opsAnimateCard(tc);
      var at=document.getElementById('ops-attn');
      if(at){
        var miss=items.filter(function(x){return x.status==='missed';}).slice(0,4);
        at.innerHTML=miss.length?'<div class="attn-h">'+(window.rsIcon?rsIcon('bell',16):'')+'يحتاج انتباهك</div>'+miss.map(function(x){
          return '<div class="attn-i" onclick="opsBellOpen()"><span class="t">'+x.s.start+'</span><span class="n">'+x.s.listName+'<small>'+x.b.name+'</small></span>'+opsChip('missed')+'</div>';}).join(''):'';
        at.style.display=miss.length?'block':'none';
      }
    }
  }catch(e){console.warn('ops bell',e);}
  _opsBellT=setTimeout(opsBellRefresh,10*60*1000);
}
function opsBellOpen(){_ops.tab='today';_ops.date=opsNow().date;go('pg-ops');initOpsAdmin();}
