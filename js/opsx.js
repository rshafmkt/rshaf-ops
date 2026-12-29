// ══ الإضافات 9 و11 و12 و5: دليل الموردين، شكاوى العملاء، تفويض الاعتماد، لوحة الأداء ══

// ── تفويض الاعتماد (12) ──
// delegations/{fromId} = {fromId, fromName, toId, toName, startDate, endDate, startMs, endMs, note, by, at}
// fromId = رقم بطاقة المدير، أو 'admin' للمدير العام. خلال الفترة، اللي يوصل المدير للاعتماد يقدر يعتمده البديل،
// وينحفظ باسم البديل «نيابة عن» المدير: اعتماد المهام (المراجع)، خطوات الطلبات وتأكيد إغلاق الصيانة، واعتماد المشتريات (لو المفوّض المدير العام).
var DG={forMe:[],mine:null,loaded:false};
function _dgMe(){return curRole==='super'?'admin':(curUser&&curUser.id)||'';}
function _dgActive(d,now){now=now||Date.now();return !!d&&+d.startMs<=now&&now<=+d.endMs;}
async function dgLoad(force){
  if(DG.loaded&&!force)return DG;
  var me=_dgMe();if(!me)return DG;
  try{
    var r=await Promise.all([me==='admin'?Promise.resolve([]):opsQuery('delegations',[['toId','EQUAL',me]]),attDoc('delegations',me).catch(function(){return null;})]);
    DG.forMe=(r[0]||[]).filter(function(d){return _dgActive(d);});DG.mine=r[1]||null;DG.loaded=true;
  }catch(e){}
  return DG;
}
// هل أنا بديل (حالياً) عن who؟
function dgIsFor(who){if(!who||curRole==='super')return false;return DG.forMe.some(function(d){return d.fromId===who&&_dgActive(d);});}
function dgFromName(who){var d=DG.forMe.find(function(x){return x.fromId===who;});return d?d.fromName:'';}
function _dgPeople(){var me=_dgMe();return (emps||[]).filter(function(e){return e.id!==me&&!e.deleted;});}
function _dgDayMs(d,end){return Date.parse(d+(end?'T23:59:59+03:00':'T00:00:00+03:00'));}
function dgCardHtml(){
  var d=DG.mine,on=d&&Date.now()<=+d.endMs;
  var h='<div class="sechd">تفويض الاعتماد</div>';
  if(on)h+=UI.card(UI.head('اعتماداتك مفوّضة لـ '+esc(d.toName||''),'من '+esc(d.startDate)+' إلى '+esc(d.endDate)+(_dgActive(d)?'':' (لم يبدأ بعد)'),UI.chip(_dgActive(d)?'ساري':'مجدول',_dgActive(d)?'ok':'info'))+
    (d.note?UI.meta(esc(d.note)):'')+UI.row(UI.btn({label:'إلغاء التفويض',variant:'danger-soft',small:true,onclick:'dgCancel()'})));
  else h+=UI.btn({label:'تفويض اعتماداتي لبديل',variant:'soft',block:true,onclick:'dgForm()'});
  var fm=DG.forMe.filter(function(x){return _dgActive(x)&&x.fromId.indexOf('head:')!==0;});
  if(fm.length)h+=UI.note('أنت بديل عن: '+fm.map(function(x){return esc(x.fromName)+' (حتى '+esc(x.endDate)+')';}).join('، ')+'. تظهر لك اعتماداتهم وتُحفظ «نيابة عن».','info','info');
  return h;
}
function dgForm(){
  var ppl=_dgPeople();if(!ppl.length){alert('لا يوجد موظفون للاختيار');return;}
  var t=typeof bizDate==='function'?bizDate():new Date().toISOString().slice(0,10);
  showM('<div class="shtitle">تفويض الاعتماد</div><div class="ui-hint">خلال الفترة، تُحال موافقاتك إلى البديل، وتُحفظ باسمه «نيابة عنك».</div>'+
    '<label class="flbl">البديل *</label><select class="finp" id="dg-to">'+ppl.map(function(e){return '<option value="'+UI.attr(e.id)+'">'+esc(e.name)+'</option>';}).join('')+'</select>'+
    '<div class="fgrid"><div><label class="flbl">من *</label><input class="finp" type="date" id="dg-s" value="'+t+'"/></div><div><label class="flbl">إلى *</label><input class="finp" type="date" id="dg-e" value="'+t+'"/></div></div>'+
    '<label class="flbl">ملاحظة</label><input class="finp" id="dg-n" placeholder="مثل: إجازة"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="dg-ok" onclick="dgSave()">حفظ</button></div>');
}
// مدير القسم: طلبات «مدير القسم» بالمنصب (js/requests.js) تروح لبديله بعد، بنسخة ثانية رقمها head_قسمه (dgDoc في firestore.rules)
function _dgHead(){return curRole==='supervisor'&&curUser&&curUser.deptHead===true?'head:'+orgDept(curUser):'';}
async function dgSave(){
  var to=document.getElementById('dg-to').value,s=document.getElementById('dg-s').value,e=document.getElementById('dg-e').value;
  if(!to||!s||!e){alert('البديل والفترة مطلوبان');return;}if(e<s){alert('نهاية الفترة قبل بدايتها');return;}
  var p=(emps||[]).find(function(x){return x.id===to;}),me=_dgMe();
  var d={fromId:me,fromName:curRole==='super'?'الرئيس التنفيذي':curUser.name,toId:to,toName:p?p.name:'',startDate:s,endDate:e,
    startMs:_dgDayMs(s),endMs:_dgDayMs(e,true),note:(document.getElementById('dg-n').value||'').trim(),by:me,at:new Date().toISOString()};
  document.getElementById('dg-ok').disabled=true;
  try{await fbUp('delegations',me,d);if(_dgHead())await fbUp('delegations',_dgHead().replace(':','_'),Object.assign({},d,{fromId:_dgHead()}));DG.mine=d;closeM();fbToast('تم حفظ التفويض');ebRender();}
  catch(x){alert('تعذّر الحفظ: '+(x.message||''));document.getElementById('dg-ok').disabled=false;}
}
async function dgCancel(){
  if(!confirm('إلغاء التفويض؟'))return;
  try{await fbDel('delegations',_dgMe());if(_dgHead())await fbDel('delegations',_dgHead().replace(':','_'));DG.mine=null;fbToast('تم إلغاء التفويض');ebRender();}catch(x){alert('تعذّر: '+(x.message||''));}
}

// ── لوحة الأداء لكل موظف إداري (5) ──
// مهامه (tasks) ومهام الفريق (teamTasks) للشهر: المفتوحة والمتأخرة والمنجزة ومتوسط وقت الإنجاز.
// تطلع للموظف نفسه، ولمديره المباشر (managerId)، ولمدير قسمه، وللمدير العام.
var EB={who:'',month:'',body:null,people:[]};
async function ebInit(body){
  EB.body=body||document.getElementById('eb-body');if(!EB.month)EB.month=(typeof bizDate==='function'?bizDate():new Date().toISOString()).slice(0,7);
  EB.body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  await dgLoad(true);
  var me=_dgMe(),ppl=[];
  if(curRole==='super'){try{if(!emps.length)emps=await fbGet('employees');}catch(e){}ppl=(emps||[]).filter(function(e){return !e.deleted;});}
  else{
    ppl=[curUser];
    try{(await opsQuery('employees',[['managerId','EQUAL',me]])).forEach(function(e){if(!ppl.some(function(x){return x.id===e.id;}))ppl.push(e);});}catch(e){}
    if(curUser.deptHead)(emps||[]).forEach(function(e){if(e.id!==me&&userTypeOf(e).id===userTypeOf(curUser).id&&!ppl.some(function(x){return x.id===e.id;}))ppl.push(e);});
  }
  EB.people=ppl;if(!EB.who||!ppl.some(function(p){return p.id===EB.who;}))EB.who=ppl.length?ppl[0].id:'';
  ebRender();
}
function ebPick(v){EB.who=v;ebRender();}
function ebMonth(d){var m=EB.month,y=+m.slice(0,4),mo=+m.slice(5,7)+d;if(mo<1){mo=12;y--;}if(mo>12){mo=1;y++;}EB.month=y+'-'+String(mo).padStart(2,'0');ebRender();}
function _ebTtDue(t){var x=Date.parse((t.due||'')+(String(t.due||'').length===16?':00+03:00':''));return isNaN(x)?null:x;}
function ebStats(tasks,tts,m){
  var now=Date.now(),open=0,late=0,done=0,sum=0,n=0;
  (tasks||[]).forEach(function(t){
    if(t.status==='cancelled')return;
    if(!_taskClosed(t)){open++;if(_taskOverdue(t))late++;}
    var ca=t.completedAt||(t.status==='done'?t.updatedAt:'');
    if(t.status==='done'&&(ca||'').slice(0,7)===m){done++;var c=_taskDue(t).created,e=Date.parse(ca);if(!isNaN(c)&&!isNaN(e)&&e>=c){sum+=e-c;n++;}}
  });
  (tts||[]).forEach(function(t){
    if(t.status!=='done'){open++;var du=_ebTtDue(t);if(du!==null&&du<now)late++;}
    else if((t.doneAt||'').slice(0,7)===m){done++;var c=Date.parse(t.createdAt||''),e=Date.parse(t.doneAt);if(!isNaN(c)&&!isNaN(e)&&e>=c){sum+=e-c;n++;}}
  });
  return {open:open,late:late,done:done,avgH:n?sum/n/36e5:null};
}
async function ebRender(){
  if(!EB.body)return;
  var h=dgCardHtml();
  if(!EB.who){EB.body.innerHTML=h+UI.empty('user','لا يوجد موظفون');return;}
  h+='<div class="sechd">لوحة الأداء</div>';
  if(EB.people.length>1)h+='<select class="finp mb-10" onchange="ebPick(this.value)">'+EB.people.map(function(p){return '<option value="'+UI.attr(p.id)+'"'+(p.id===EB.who?' selected':'')+'>'+esc(p.name)+(p.id===_dgMe()?' (أنا)':'')+'</option>';}).join('')+'</select>';
  var lbl=new Date(EB.month+'-15').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{month:'long',year:'numeric'});
  h+=UI.monthNav(lbl,'ebMonth')+'<div id="eb-st"><div class="load-st">جاري التحميل...</div></div>';
  EB.body.innerHTML=h;
  var who=EB.who,res=await Promise.all([opsQuery('tasks',[['empId','EQUAL',who]]).catch(function(){return null;}),opsQuery('teamTasks',[['assigneeId','EQUAL',who]]).catch(function(){return null;})]);
  if(who!==EB.who)return;
  var el=document.getElementById('eb-st');if(!el)return;
  var s=ebStats(res[0]||[],res[1]||[],EB.month);
  var avg=s.avgH===null?'غير متوفر':(s.avgH<48?Math.round(s.avgH)+' ساعة':(s.avgH/24).toFixed(1)+' يوم');
  el.innerHTML=UI.stats([{value:s.open,label:'مفتوحة حالياً',tone:'info'},{value:s.late,label:'متأخرة',tone:'bad'},{value:s.done,label:'منجزة في الشهر',tone:'ok'},{value:avg,label:'متوسط وقت الإنجاز',tone:'brand'}])+
    ((res[0]===null||res[1]===null)?UI.note('تعذّرت قراءة جزء من المهام (صلاحية القراءة). الأرقام غير مكتملة.','warn','info'):'')+
    '<div class="fs-11 c-text-3">من المهام ومهام الفريق. المتوسط = من إنشاء المهمة إلى اعتمادها، للمهام المكتملة في الشهر.</div>';
}

// ── شكاوى العملاء (11) ──
// complaints/{id} = {no, source google|platforms|call|other, branchId, branchName, brand (من قائمة البراندات), type (من قائمة أنواع الشكاوى), urg normal|high|urgent, desc, assigneeId, assigneeName,
//   status new|in_progress|resolved, resolution, resolvedAt, log[], byId, byName, createdAt, updatedAt}
// بدون جوال العميل (جوالات العملاء تبقى على جهاز المكتب). التسويق (قسم complaints) يسجّل ويسند ويتابع، والمشرف المسند له يحلّها.
var CM={tab:'list',list:[],body:null,month:'',st:'',brand:'',type:''};
var CM_SRC={google:'قوقل',platforms:'المنصات',call:'الاتصال',other:'أخرى'};
var CM_ST={new:['جديدة','warn'],in_progress:['قيد المعالجة','info'],resolved:['تم حلها','ok']};
// الاستعجال: [الاسم، اللون، الترتيب]
var CM_URG={urgent:['عاجلة','bad',0],high:['مهمة','warn',1],normal:['عادية','neutral',2]};
function _cmUrg(c){return CM_URG[c.urg]?c.urg:'normal';}
// الشكوى تخص براند واحد، فـ«عام» ما يطلع في الاختيار
function _cmBrands(){return listItems('brands').filter(function(b){return b.id!=='all';});}
function _cmTags(c){return (c.urg&&c.urg!=='normal'&&CM_URG[c.urg]?UI.chip(CM_URG[c.urg][0],CM_URG[c.urg][1])+' ':'')+(c.brand?UI.chip(esc(listName('brands',c.brand)),'info')+' ':'')+(c.type?UI.chip(esc(listName('complaintTypes',c.type)),'neutral'):'');}
function cmFlt(k,v){CM[k]=v;cmRender();}
function cmIsMgr(){return curRole==='super'||(!!curUser&&(curUser.modules||[]).indexOf('complaints')>=0);}
// «قراءة الخاص به» بس: المسندة له واللي سجّلها هو
async function cmFetch(){
  if(acCan('complaints','R'))return fbGet('complaints',{fresh:true});var o={},me=cmMe();
  (await Promise.all([opsQuery('complaints',[['assigneeId','EQUAL',me]]),opsQuery('complaints',[['byId','EQUAL',me]])])).forEach(function(r){r.forEach(function(c){o[c.id]=c;});});return Object.keys(o).map(function(k){return o[k];});
}
function cmMe(){return _dgMe();}
function cmMeName(){return curRole==='super'?'الرئيس التنفيذي':(curUser&&curUser.name)||'';}
async function cmInit(body){
  CM.body=body||document.getElementById('cm-body');if(!CM.month)CM.month=(typeof bizDate==='function'?bizDate():new Date().toISOString()).slice(0,7);
  CM.body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{if(!emps.length&&curRole==='super')emps=await fbGet('employees');}catch(e){}
  await loadLists();
  try{CM.list=cmIsMgr()?await cmFetch():await opsQuery('complaints',[['assigneeId','EQUAL',cmMe()]]);}
  catch(e){CM.body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  CM.list.sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');});
  cmRender();
}
function cmTab(t){CM.tab=t;cmRender();}
function cmSt(v){CM.st=v;cmRender();}
function cmMonth(d){var m=CM.month,y=+m.slice(0,4),mo=+m.slice(5,7)+d;if(mo<1){mo=12;y--;}if(mo>12){mo=1;y++;}CM.month=y+'-'+String(mo).padStart(2,'0');cmRender();}
function cmRender(){
  var mgr=cmIsMgr(),h='';
  if(mgr)h+=UI.tabs([['list','الشكاوى'],['report','التقرير']],CM.tab,'cmTab');
  if(CM.tab==='report'&&mgr){CM.body.innerHTML=h+cmReportHtml();return;}
  if(mgr&&acCan('complaints','c'))h+=UI.btn({label:'+ تسجيل شكوى',block:true,onclick:"cmForm('')"});
  var L=CM.list.filter(function(c){return (!CM.st||c.status===CM.st)&&(!CM.brand||c.brand===CM.brand)&&(!CM.type||c.type===CM.type);});
  // المفتوحة العاجلة فوق، والباقي بالأحدث
  var rk=function(c){return c.status==='resolved'?9:CM_URG[_cmUrg(c)][2];};L=L.slice().sort(function(a,b){return rk(a)-rk(b)||(b.createdAt||'').localeCompare(a.createdAt||'');});
  var cnt=function(s){return CM.list.filter(function(c){return c.status===s;}).length;};
  h+=UI.stats([{value:cnt('new'),label:'جديدة',tone:'warn'},{value:cnt('in_progress'),label:'قيد المعالجة',tone:'info'},{value:cnt('resolved'),label:'تم حلها',tone:'ok'}]);
  h+='<select class="finp mb-10" onchange="cmSt(this.value)"><option value="">كل الحالات</option>'+Object.keys(CM_ST).map(function(k){return '<option value="'+k+'"'+(k===CM.st?' selected':'')+'>'+CM_ST[k][0]+'</option>';}).join('')+'</select>';
  var sel=function(k,all,items){return '<select class="finp mb-10" aria-label="'+all+'" onchange="cmFlt(\''+k+'\',this.value)"><option value="">'+all+'</option>'+items.map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(x.id===CM[k]?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>';};
  h+='<div class="d-flex gap-8">'+sel('brand','كل البراندات',_cmBrands())+sel('type','كل الأنواع',listItems('complaintTypes'))+'</div>';
  if(!L.length)h+=UI.empty('list',mgr?'لا توجد شكاوى':'لا توجد شكاوى مسندة لك');
  L.forEach(function(c,i){var st=CM_ST[c.status]||[c.status,'neutral'];
    h+=UI.card(UI.head('شكوى #'+esc(c.no||c.id.slice(0,5))+' · '+esc(c.branchName||''),esc(CM_SRC[c.source]||c.source||'')+' · '+esc((c.createdAt||'').slice(0,10)),UI.chip(st[0],st[1]))+
      (_cmTags(c)?'<div class="mb-6">'+_cmTags(c)+'</div>':'')+UI.meta(esc((c.desc||'').slice(0,120)))+UI.meta('المسؤول: '+esc(c.assigneeName||'—'),'user')+
      UI.row(UI.btn({label:'فتح',variant:'soft',small:true,onclick:"cmOpen('"+c.id+"')"})),{i:i});
  });
  CM.body.innerHTML=h;
}
function cmGet(id){return CM.list.find(function(x){return x.id===id;});}
function cmOpen(id){
  var c=cmGet(id);if(!c)return;var st=CM_ST[c.status]||[c.status,'neutral'],mgr=cmIsMgr(),mine=c.assigneeId===cmMe();
  var h='<div class="shtitle">شكوى #'+esc(c.no||'')+'</div><div class="mb-8">'+UI.chip(st[0],st[1])+' <span class="fs-11 c-text-3">'+esc(CM_SRC[c.source]||'')+' · '+esc(c.branchName||'')+' · '+esc((c.createdAt||'').slice(0,10))+'</span></div>'+(_cmTags(c)?'<div class="mb-8">'+_cmTags(c)+'</div>':'')+
    '<div class="fs-12 lh-1_8 mb-8">'+esc(c.desc||'')+'</div>'+UI.meta('المسؤول: '+esc(c.assigneeName||'—'),'user')+
    (c.resolution?'<div class="sechd">الحل</div><div class="fs-12 lh-1_8">'+esc(c.resolution)+'</div><div class="fs-11 c-text-3">'+esc((c.resolvedAt||'').slice(0,16).replace('T',' '))+'</div>':'');
  var acts='';
  if((mine||mgr&&acCan('complaints','e'))&&c.status==='new')acts+=UI.btn({label:'بدأت المعالجة',variant:'soft',onclick:"cmSet('"+id+"','in_progress')"});
  if((mine||mgr&&acCan('complaints','e'))&&c.status!=='resolved')acts+=UI.btn({label:'تم الحل',onclick:"cmResolveForm('"+id+"')"});
  if(mgr&&acCan('complaints','e')&&c.status==='resolved')acts+=UI.btn({label:'إعادة فتح',variant:'soft',onclick:"cmSet('"+id+"','in_progress','أعيد فتحها')"});
  if(mgr&&acCan('complaints','e'))acts+=UI.btn({label:'تعديل / إسناد',variant:'soft',onclick:"cmForm('"+id+"')"});
  if(acts)h+='<div class="d-flex gap-8 mt-10" style="flex-wrap:wrap">'+acts+'</div>';
  if((c.log||[]).length)h+='<div class="sechd">السجل</div>'+c.log.map(function(l){return '<div class="fs-11 c-text-3">'+esc((l.at||'').slice(0,16).replace('T',' '))+' · '+esc(l.byName||'')+' · '+esc(l.act||'')+(l.note?' ('+esc(l.note)+')':'')+'</div>';}).join('');
  h+='<div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
function cmCanAssign(e){return !e.deleted&&!isAdminKind(e)&&supType(e)!=='quality';}
// القسم الإداري (تسويق) ياخذ المشرفين من دليل الفروع، لأنه ما يقرا بطاقاتهم
function _cmAssignees(){return _isAdmUser()?(_brDir&&_brDir.sups||[]):(emps||[]).filter(cmCanAssign);}
function cmForm(id){
  var c=id?cmGet(id):{source:'google',urg:'normal'};if(!c)return;
  var opt=function(items,v,first){return '<option value="">'+first+'</option>'+items.map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(x.id===v?' selected':'')+'>'+esc(x.name)+'</option>';}).join('');};
  // القيمة القديمة المحذوفة من القائمة تبقى مختارة
  var keep=function(items,key,v){return v&&!items.some(function(x){return x.id===v;})?items.concat([{id:v,name:listName(key,v)}]):items;};
  var brs=_reqAllBranches(),ppl=_cmAssignees();
  if(!brs.length||!ppl.length){alert('لم تصل قائمة الفروع والمشرفين إلى هذا الحساب. يلزم دخول الرئيس التنفيذي إلى النظام مرة، ثم تسجيل الدخول من جديد.');return;}
  showM('<div class="shtitle">'+(id?'تعديل شكوى':'تسجيل شكوى')+'</div><div class="ui-hint">بدون جوال العميل أو اسمه الكامل.</div>'+
    '<label class="flbl">البراند *</label><select class="finp" id="cm-br">'+opt(keep(_cmBrands(),'brands',c.brand),c.brand,'— اختيار البراند —')+'</select>'+
    '<label class="flbl">نوع الشكوى *</label><select class="finp" id="cm-t">'+opt(keep(listItems('complaintTypes'),'complaintTypes',c.type),c.type,'— اختيار النوع —')+'</select>'+
    '<label class="flbl">درجة الاستعجال *</label><select class="finp" id="cm-u">'+Object.keys(CM_URG).reverse().map(function(k){return '<option value="'+k+'"'+(k===_cmUrg(c)?' selected':'')+'>'+CM_URG[k][0]+'</option>';}).join('')+'</select>'+
    '<label class="flbl">المصدر *</label><select class="finp" id="cm-s">'+Object.keys(CM_SRC).map(function(k){return '<option value="'+k+'"'+(k===c.source?' selected':'')+'>'+CM_SRC[k]+'</option>';}).join('')+'</select>'+
    '<label class="flbl">الفرع *</label><select class="finp" id="cm-b" onchange="cmBrPick()"><option value="">— اختيار الفرع —</option>'+brs.map(function(b){return '<option value="'+UI.attr(b.id)+'"'+(b.id===c.branchId?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">الوصف *</label><textarea class="finp" id="cm-d" rows="4">'+esc(c.desc||'')+'</textarea>'+
    '<label class="flbl">الإسناد للمشرف *</label><select class="finp" id="cm-a"><option value="">— اختيار —</option>'+ppl.map(function(e){return '<option value="'+UI.attr(e.id)+'"'+(e.id===c.assigneeId?' selected':'')+'>'+esc(e.name)+'</option>';}).join('')+'</select>'+
    '<div class="fbrow"><button class="fcancel" onclick="'+(id?"cmOpen('"+id+"')":'closeM()')+'">رجوع</button><button class="fok" id="cm-ok" onclick="cmSave(\''+(id||'')+'\')">حفظ</button></div>');
}
function cmBrPick(){var b=_reqBranchInfo(document.getElementById('cm-b').value),a=document.getElementById('cm-a');if(b&&b.owner&&a&&!a.value)a.value=b.owner;}
function _cmLog(c,act,note){return (c&&c.log||[]).concat([{at:new Date().toISOString(),by:cmMe(),byName:cmMeName(),act:act,note:note||''}]);}
async function cmSave(id){
  var g=function(k){return (document.getElementById(k)||{}).value||'';};
  var b=_reqBranchInfo(g('cm-b')),a=_cmAssignees().find(function(e){return e.id===g('cm-a');}),desc=g('cm-d').trim();
  if(!g('cm-br')){alert('يرجى اختيار البراند');return;}if(!g('cm-t')){alert('يرجى اختيار نوع الشكوى');return;}
  if(!b){alert('يرجى اختيار الفرع');return;}if(!desc){alert('الوصف مطلوب');return;}if(!a){alert('يرجى اختيار المشرف المسؤول');return;}
  var now=new Date().toISOString(),c=id?cmGet(id):null;
  var data={brand:g('cm-br'),type:g('cm-t'),urg:g('cm-u')||'normal',source:g('cm-s'),branchId:b.id,branchName:b.name,desc:desc,assigneeId:a.id,assigneeName:a.name,updatedAt:now};
  var btn=document.getElementById('cm-ok');btn.disabled=true;
  try{
    if(!c){Object.assign(data,{no:String(Date.now()).slice(-6),status:'new',byId:cmMe(),byName:cmMeName(),createdAt:now,log:_cmLog(null,'تسجيل الشكوى','أسندها إلى '+a.name)});
      var r=await fbAdd('complaints',data);data.id=r&&r.name?r.name.split('/').pop():'';CM.list.unshift(data);}
    else{data.log=_cmLog(c,'تعديل الشكوى',c.assigneeId!==a.id?'أسندها إلى '+a.name:'');await fbUp('complaints',id,data);Object.assign(c,data);}
    closeM();cmRender();fbToast('تم الحفظ');
  }catch(e){alert('تعذّر الحفظ: '+(e.message||''));btn.disabled=false;}
}
function cmResolveForm(id){
  showM('<div class="shtitle">حل الشكوى</div><label class="flbl">الإجراء المتخذ *</label><textarea class="finp" id="cm-r" rows="4"></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="cmOpen(\''+id+'\')">رجوع</button><button class="fok" onclick="cmSet(\''+id+'\',\'resolved\')">تم الحل</button></div>');
}
async function cmSet(id,st,note){
  var c=cmGet(id);if(!c)return;var now=new Date().toISOString(),u={status:st,updatedAt:now};
  if(st==='resolved'){var r=((document.getElementById('cm-r')||{}).value||'').trim();if(!r){alert('الإجراء المتخذ مطلوب');return;}u.resolution=r;u.resolvedAt=now;note=r;}
  u.log=_cmLog(c,{in_progress:'بدأ المعالجة',resolved:'حلّ الشكوى'}[st]||st,note);
  try{await fbUp('complaints',id,u);Object.assign(c,u);cmOpen(id);cmRender();if(window.cmHomeAlert)cmHomeAlert();if(window.ibRefresh)ibRefresh('cm');}
  catch(e){alert('تعذّر: '+(e.message||''));}
}
function cmReportHtml(){
  var m=CM.month,lbl=new Date(m+'-15').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{month:'long',year:'numeric'});
  var L=CM.list.filter(function(c){return (c.createdAt||'').slice(0,7)===m;}),per={};
  L.forEach(function(c){var p=per[c.branchId]=per[c.branchId]||{name:c.branchName,n:0,open:0,sum:0,k:0};p.n++;
    if(c.status!=='resolved')p.open++;else{var a=Date.parse(c.createdAt),b=Date.parse(c.resolvedAt);if(!isNaN(a)&&!isNaN(b)&&b>=a){p.sum+=b-a;p.k++;}}});
  var fmt=function(p){if(!p.k)return 'غير متوفر';var hrs=p.sum/p.k/36e5;return hrs<48?Math.round(hrs)+' ساعة':(hrs/24).toFixed(1)+' يوم';};
  var keys=Object.keys(per).sort(function(a,b){return per[b].n-per[a].n;});
  var h=UI.monthNav(lbl,'cmMonth');
  if(!keys.length)return h+UI.empty('chart','لا توجد شكاوى في هذا الشهر');
  var src={},cnt=function(k,list,none){var m={};L.forEach(function(c){var n=c[k]?listName(list,c[k]):none;m[n]=(m[n]||0)+1;});return Object.keys(m).sort(function(a,b){return m[b]-m[a];}).map(function(n){return esc(n)+' '+m[n];}).join(' · ');};
  L.forEach(function(c){src[c.source]=(src[c.source]||0)+1;});
  h+=UI.meta('البراندات: '+cnt('brand','brands','غير محدد'),'info')+UI.meta('الأنواع: '+cnt('type','complaintTypes','غير محدد'),'info');
  h+=UI.meta('المصادر: '+Object.keys(src).map(function(k){return esc(CM_SRC[k]||k)+' '+src[k];}).join(' · '),'info');
  return h+'<table class="w-100p fs-12"><tr><th class="ta-right">الفرع</th><th>الشكاوى</th><th>مفتوحة</th><th>متوسط وقت الحل</th></tr>'+
    keys.map(function(k){var p=per[k];return '<tr><td>'+esc(p.name||k)+'</td><td class="ta-center">'+p.n+'</td><td class="ta-center">'+p.open+'</td><td class="ta-center">'+fmt(p)+'</td></tr>';}).join('')+'</table>';
}
// شريط في رئيسية المشرف: شكاوى مسندة له ما انحلّت
async function cmHomeAlert(){
  if(curRole!=='supervisor'||!curUser)return;
  var host=document.getElementById('sup-body');if(!host||!host.parentNode)return;
  var L;try{L=await opsQuery('complaints',[['assigneeId','EQUAL',curUser.id]]);}catch(e){return;}
  L=(L||[]).filter(function(c){return c.status!=='resolved';});
  var old=document.getElementById('cm-alert');
  if(!L.length){if(old)old.remove();return;}
  var el=old||document.createElement('div');el.id='cm-alert';el.className='cal-alert';el.setAttribute('role','button');
  el.onclick=function(){supModById('complaints');};
  el.innerHTML='<b>'+(window.rsIcon?rsIcon('alert',18):'')+'شكاوى عملاء مسندة لك</b><div>'+L.length+' شكوى لم تُحل بعد'+(L.some(function(c){return c.urg==='urgent';})?' (فيها عاجلة)':'')+'</div>';
  if(!old)host.parentNode.insertBefore(el,host);
}

// ── دليل الموردين (9) — تبويب «الموردين» في المشتريات ──
// suppliers/{id} = {name, phone, items:[inventoryItem ids], active, note, createdAt, updatedAt}
// سجل الأسعار من عروض الأسعار المرفقة في طلبات الشراء (supplierId)، والالتزام من «وصل» (delivery.onTime).
// تقرير المشتريات الأسبوعي من فودكس (8.3): غير متوفر لين ما يتربط مخزون فودكس.
var SUPL={list:[],loaded:false};
async function suplLoad(force){if(SUPL.loaded&&!force)return SUPL.list;try{SUPL.list=await fbGet('suppliers',{fresh:!!force});SUPL.loaded=true;}catch(e){SUPL.list=[];}return SUPL.list;}
function suplName(id){var s=SUPL.list.find(function(x){return x.id===id;});return s?s.name:'';}
function suplStats(id,reqs){
  var prices=[],del=0,ok=0;
  (reqs||[]).forEach(function(r){
    (r.quotes||[]).forEach(function(q){if(q.supplierId===id)prices.push({date:r.date||(q.at||'').slice(0,10),items:(r.items||[]).map(function(x){return x.name+' × '+x.qty;}).join('، '),total:+q.total||0,chosen:r.delivery&&r.delivery.supplierId===id});});
    if(r.delivery&&r.delivery.supplierId===id){del++;if(r.delivery.onTime)ok++;}
  });
  prices.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  return {prices:prices,del:del,ok:ok};
}
async function suplRender(el){
  el.innerHTML='<div class="load-st">جاري التحميل...</div>';
  await suplLoad(true);
  var reqs=PUR.list||[],h=UI.btn({label:'+ إضافة مورد',block:true,onclick:"suplForm('')"});
  if(!SUPL.list.length){el.innerHTML=h+UI.empty('list','لا يوجد موردون');return;}
  SUPL.list.slice().sort(function(a,b){return (b.active!==false)-(a.active!==false)||(a.name||'').localeCompare(b.name||'');}).forEach(function(s,i){
    var st=suplStats(s.id,reqs);
    h+=UI.card(UI.head(esc(s.name),esc(s.phone||''),s.active===false?UI.chip('موقوف','neutral'):UI.chip('نشط','ok'))+
      ((s.items||[]).length?UI.meta((s.items||[]).map(function(x){return esc(listName('inventoryItems',x));}).join('، '),'list'):'')+
      UI.meta(st.del?('الالتزام بالموعد: '+st.ok+' من '+st.del+' توريد ('+Math.round(st.ok/st.del*100)+'%)'):'لا توجد توريدات مسجّلة','truck')+
      UI.meta(st.prices.length?st.prices.length+' عرض سعر · آخر واحد '+purMoney(st.prices[0].total)+' ('+esc(st.prices[0].date||'')+')':'لا توجد عروض أسعار','coins')+
      UI.row(UI.btn({label:'فتح',variant:'soft',small:true,onclick:"suplOpen('"+s.id+"')"})),{i:i});
  });
  el.innerHTML=h+UI.note('سجل الأسعار من عروض الأسعار المرفقة في طلبات الشراء. تقرير المشتريات الأسبوعي من فودكس: غير متوفر حتى ربط مخزون فودكس.','info','info');
}
function suplOpen(id){
  var s=SUPL.list.find(function(x){return x.id===id;});if(!s)return;var st=suplStats(id,PUR.list||[]);
  var h='<div class="shtitle">'+esc(s.name)+'</div>'+(s.phone?'<div class="fs-12 dir-ltr ta-right">'+esc(s.phone)+'</div>':'')+(s.note?'<div class="fs-12 c-text-3">'+esc(s.note)+'</div>':'');
  h+='<div class="sechd">التوريدات</div><div class="fs-12">'+(st.del?st.ok+' في موعدها، '+(st.del-st.ok)+' متأخرة':'لا توجد توريدات مسجّلة')+'</div>';
  h+='<div class="sechd">سجل الأسعار ('+st.prices.length+')</div>'+(st.prices.length?'<table class="w-100p fs-12"><tr><th class="ta-right">التاريخ</th><th class="ta-right">المواد</th><th>الإجمالي</th></tr>'+
    st.prices.map(function(p){return '<tr><td>'+esc(p.date||'')+'</td><td>'+esc(p.items)+'</td><td class="ta-center">'+purMoney(p.total)+(p.chosen?' '+UI.chip('تم التوريد','ok'):'')+'</td></tr>';}).join('')+'</table>':'<div class="fs-12 c-text-3">لا توجد عروض أسعار</div>');
  h+='<div class="fbrow"><button class="fcancel" onclick="suplForm(\''+id+'\')">تعديل</button><button class="fok" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
function suplForm(id){
  var s=id?SUPL.list.find(function(x){return x.id===id;}):{active:true,items:[]};if(!s)return;
  var items=listItems('inventoryItems');
  showM('<div class="shtitle">'+(id?'تعديل مورد':'إضافة مورد')+'</div>'+
    '<label class="flbl">الاسم *</label><input class="finp" id="sp-n" value="'+UI.attr(s.name||'')+'"/>'+
    '<label class="flbl">الجوال</label><input class="finp dir-ltr" id="sp-p" inputmode="tel" value="'+UI.attr(s.phone||'')+'"/>'+
    '<label class="flbl">المواد الموردة</label><div style="max-height:180px;overflow:auto">'+(items.length?items.map(function(x){return '<label class="d-flex gap-6 fs-12 ai-center"><input type="checkbox" class="sp-it" value="'+UI.attr(x.id)+'"'+((s.items||[]).indexOf(x.id)>=0?' checked':'')+'/>'+esc(x.name)+'</label>';}).join(''):'<div class="fs-12 c-text-3">لا توجد مواد في الإعدادات ← القوائم ← مواد المخزون</div>')+'</div>'+
    '<label class="flbl">ملاحظة</label><input class="finp" id="sp-x" value="'+UI.attr(s.note||'')+'"/>'+
    '<label class="d-flex gap-6 fs-12 ai-center mt-8"><input type="checkbox" id="sp-a"'+(s.active!==false?' checked':'')+'/>نشط</label>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="sp-ok" onclick="suplSave(\''+(id||'')+'\')">حفظ</button></div>');
}
async function suplSave(id){
  var n=(document.getElementById('sp-n').value||'').trim();if(!n){alert('اسم المورد مطلوب');return;}
  var now=new Date().toISOString(),d={name:n,phone:(document.getElementById('sp-p').value||'').trim(),note:(document.getElementById('sp-x').value||'').trim(),
    items:[].slice.call(document.querySelectorAll('.sp-it:checked')).map(function(x){return x.value;}),active:document.getElementById('sp-a').checked,updatedAt:now};
  document.getElementById('sp-ok').disabled=true;
  try{if(id){await fbUp('suppliers',id,d);}else{d.createdAt=now;await fbAdd('suppliers',d);}
    closeM();var el=document.getElementById('pur-tab');if(el)suplRender(el);fbToast('تم الحفظ');}
  catch(e){alert('تعذّر الحفظ: '+(e.message||''));document.getElementById('sp-ok').disabled=false;}
}
