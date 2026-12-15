// ══ مهام الفريق (لوحة داخلية لفريق التسويق وأي قسم إداري) ══
// teamTasks/{id} = {title, brand, dept, assigneeId, assigneeName, due 'YYYY-MM-DDTHH:MM' (توقيت الرياض), details, links[],
//   status new|doing|review|fix|done, seen, log[{at, by, byName, act, note}], createdBy, createdByName, createdAt, submittedAt, doneAt, updatedAt}
// teamTaskFiles/{id} = {taskId, kind brief|work, name, mime, data, at, by}
// - المدير العام ومدير القسم (deptHead) يضيفون المهمة ويراجعون ويعتمدون أو يرجّعونها للتعديل.
// - المسؤول يبدأ المهمة ويرفق شغله ويرسله للمراجعة.
// - التنبيهات داخل الموقع بس (بانر أحمر في الرئيسية)، بدون واتساب.
var TT_ST={
  'new':   ['جديدة','info'],
  'doing': ['قيد التنفيذ','warn'],
  'review':['بانتظار المراجعة','info'],
  'fix':   ['تحتاج تعديل','bad'],
  'done':  ['مكتملة','ok']
};
var TT_ACT={create:'أضاف المهمة',start:'بدأ التنفيذ',submit:'أرسلها للمراجعة',fix:'رجّعها للتعديل',approve:'اعتمدها وقفلها',note:'أضاف ملاحظة',edit:'عدّل المهمة',reopen:'فتحها من جديد'};
var TT_FILE_MAX=700*1024, TT_SOON=24*36e5;
if(window.RS_ICONS&&!RS_ICONS.team_tasks)RS_ICONS.team_tasks=RS_ICONS.list;
var _tt={list:[],el:null,view:'open',brand:'',who:'',ym:'',newFiles:[]};

// ── من أنا وإيش أقدر ──
function _ttMe(){return curRole==='super'?'super':(curUser&&curUser.id)||'';}
function _ttMeName(){return curRole==='super'?'الإدارة':(curUser&&curUser.name)||'';}
function _ttMyDept(){return curRole==='super'||!curUser?'':userTypeOf(curUser).id;}
function _ttIsMgr(){return curRole==='super'||(!!curUser&&curUser.deptHead===true);}
// يراجع ويعتمد: المدير العام، أو مدير قسم المهمة (ما يراجع شغله هو)
function _ttCanReview(t){
  if(curRole==='super')return true;
  return _ttIsMgr()&&t.dept===_ttMyDept()&&t.assigneeId!==_ttMe()&&(t.submittedBy||'')!==_ttMe();
}
function _ttCanEdit(t){return curRole==='super'||(_ttIsMgr()&&t.dept===_ttMyDept());}
// الموظفين اللي تنسند لهم مهام: عندهم قسم «مهام الفريق»، ومدير القسم يشوف قسمه بس
function _ttPeople(){
  var dp=_ttMyDept();
  return (emps||[]).filter(function(e){return (e.modules||[]).indexOf('team_tasks')!==-1&&(curRole==='super'||userTypeOf(e).id===dp);});
}

// ── الوقت ──
function _ttDueMs(t){var x=Date.parse((t.due||'')+':00+03:00');return isNaN(x)?NaN:x;}
function _ttNow(){return window.RS_NOW?new Date(window.RS_NOW).getTime():Date.now();}
function ttIsLate(t){var d=_ttDueMs(t);return t.status!=='done'&&!isNaN(d)&&d<_ttNow();}
function ttIsSoon(t){var d=_ttDueMs(t),n=_ttNow();return t.status!=='done'&&t.status!=='review'&&!isNaN(d)&&d>=n&&d-n<=TT_SOON;}
function _ttDueTxt(t){
  if(!t.due)return 'بدون موعد';
  var p=t.due.split('T'),dd=p[0].split('-'),hm=(p[1]||'').split(':'),h=+hm[0],ap=h<12?'ص':'م',h12=h%12||12;
  var s=(+dd[2])+'/'+(+dd[1])+' · '+h12+':'+(hm[1]||'00')+' '+ap;
  if(t.status==='done')return s;
  var left=_ttDueMs(t)-_ttNow(),a=Math.abs(left),d=Math.floor(a/864e5),hr=Math.floor((a%864e5)/36e5);
  var dur=d?(d===1?'يوم':d===2?'يومين':d+' أيام')+(hr?' و'+hr+' س':''):(hr?hr+' ساعة':'أقل من ساعة');
  return s+' · '+(left<0?'متأخرة '+dur:'باقي '+dur);
}
function _ttYm(iso){return (iso||'').slice(0,7);}
function _ttRiyadhYm(){return opsNow().date.slice(0,7);}

// ── تحميل ──
async function _ttLoad(){
  var me=_ttMe(),dp=_ttMyDept();
  var r=await Promise.all([_ttFetch(me,dp),(emps&&emps.length)?Promise.resolve(emps):fbGet('employees'),loadLists()]);
  if(!(emps&&emps.length))emps=r[1];
  // المدير العام يشوف الكل، مدير القسم مهام قسمه، والموظف مهامه هو
  _tt.list=(r[0]||[]).filter(function(t){
    if(curRole==='super')return true;
    if(_ttIsMgr()&&t.dept===dp)return true;
    return t.assigneeId===me;
  });
  return _tt.list;
}

// قواعد الأمان: المدير العام يقرا الكل، ومدير القسم مهام قسمه، والمسؤول مهامه هو، فنطلبها بالاستعلام
async function _ttFetch(me,dp){
  if(curRole==='super')return fbGet('teamTasks',{fresh:true});
  if(!curUser||(curUser.modules||[]).indexOf('team_tasks')===-1)return [];
  var q=await Promise.all([opsQuery('teamTasks',[['assigneeId','EQUAL',me]]),_ttIsMgr()&&dp?opsQuery('teamTasks',[['dept','EQUAL',dp]]):Promise.resolve([])]);
  var seen={},out=[];q[0].concat(q[1]).forEach(function(t){if(!seen[t.id]){seen[t.id]=1;out.push(t);}});
  return out;
}

// ══ الصفحة ══
async function ttInit(el){
  _tt.el=el||document.getElementById('tt-body');_tt.ym=_tt.ym||_ttRiyadhYm();
  _tt.el.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{await _ttLoad();}catch(e){_tt.el.innerHTML='<div class="empty-st">تعذّر التحميل</div>';return;}
  ttRender();
}
function ttView(v){_tt.view=v;ttRender();}
function ttFilter(){var b=document.getElementById('tt-fb'),w=document.getElementById('tt-fw');_tt.brand=b?b.value:'';_tt.who=w?w.value:'';ttRender();}
function _ttBrand(id){
  var x=_listAll('brands').find(function(i){return i.id===id;});
  return x?{name:x.name,color:/^#[0-9a-fA-F]{6}$/.test(x.color||'')?x.color:'#003B72'}:{name:id||'عام',color:'#64748B'};
}
function _ttBrandChip(id){var b=_ttBrand(id);return '<span class="ui-chip tt-brand" style="--c:'+b.color+'">'+esc(b.name)+'</span>';}

function ttRender(){
  var el=_tt.el;if(!el)return;
  var all=_tt.list,me=_ttMe(),mgr=_ttIsMgr();
  var base=all.filter(function(t){return (!_tt.brand||t.brand===_tt.brand)&&(!_tt.who||t.assigneeId===_tt.who);});
  var open=base.filter(function(t){return t.status!=='done';});
  var h='';
  if(mgr)h+=UI.btn({label:'مهمة جديدة',icon:'plus',block:true,onclick:'ttEdit(\'\')'});
  // الملخص السريع
  h+=UI.stats([
    {value:base.filter(function(t){return t.status==='new';}).length,label:'جديدة',tone:'brand'},
    {value:base.filter(function(t){return t.status==='doing'||t.status==='fix';}).length,label:'قيد التنفيذ',tone:'warn'},
    {value:base.filter(function(t){return t.status==='review';}).length,label:'للمراجعة',tone:'brand'},
    {value:open.filter(ttIsLate).length,label:'متأخرة',tone:'bad'},
    {value:base.filter(function(t){return t.status==='done'&&_ttYm(t.doneAt)===_ttRiyadhYm();}).length,label:'مكتملة هالشهر',tone:'ok'}
  ]);
  // الفلاتر
  var people=_ttPeople();
  h+='<div class="tt-filters"><select class="finp" id="tt-fb" onchange="ttFilter()"><option value="">كل البراندات</option>'+
    _listAll('brands').filter(function(x){return !x.deleted||all.some(function(t){return t.brand===x.id;});}).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(_tt.brand===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>'+
    (mgr?'<select class="finp" id="tt-fw" onchange="ttFilter()"><option value="">كل الفريق</option>'+people.map(function(e){return '<option value="'+UI.attr(e.id)+'"'+(_tt.who===e.id?' selected':'')+'>'+esc(e.name)+'</option>';}).join('')+'</select>':'')+'</div>';
  var tabs=[['open','المفتوحة'],['review','للمراجعة'],['late','المتأخرة'],['done','المكتملة'],['sum','الملخص']];
  h+=UI.tabs(tabs,_tt.view,'ttView');
  if(_tt.view==='sum'){h+=_ttSummaryHtml(base);el.innerHTML=h;return;}
  var rows=_tt.view==='open'?open:_tt.view==='review'?base.filter(function(t){return t.status==='review';}):_tt.view==='late'?open.filter(ttIsLate):base.filter(function(t){return t.status==='done';});
  rows=rows.slice().sort(function(a,b){
    if(_tt.view==='done')return (b.doneAt||'').localeCompare(a.doneAt||'');
    var aa=(a.assigneeId===me&&!a.seen)?0:1,bb=(b.assigneeId===me&&!b.seen)?0:1;if(aa!==bb)return aa-bb;
    return (a.due||'9').localeCompare(b.due||'9');
  });
  h+=rows.length?rows.map(_ttCardHtml).join(''):UI.empty('tasks',_tt.view==='open'?'ما فيه مهام مفتوحة':'ما فيه مهام هنا');
  el.innerHTML=h;
}
function _ttCardHtml(t,i){
  var st=TT_ST[t.status]||[t.status,'neutral'],late=ttIsLate(t),soon=ttIsSoon(t),unseen=t.assigneeId===_ttMe()&&!t.seen;
  var right=UI.chip(st[0],st[1]);
  var inner=UI.head((unseen?'<span class="cal-new">جديد</span>':'')+esc(t.title),esc(t.assigneeName||''),right)+
    '<div class="tt-meta">'+_ttBrandChip(t.brand)+UI.meta(_ttDueTxt(t),'clock')+(late?UI.chip('متأخرة','bad'):soon?UI.chip('قرّب التسليم','warn'):'')+'</div>';
  return '<div class="tt-card" data-id="'+UI.attr(t.id)+'" onclick="ttOpen(this.getAttribute(\'data-id\'))" role="button" tabindex="0">'+UI.card(inner,{i:i,tone:late?'bad':unseen?'info':''})+'</div>';
}

// ── الملخص الشهري: الجديدة والمكتملة والمتأخرة، ولكل موظف ──
function ttMonth(n){_tt.ym=calShift(_tt.ym,n);ttRender();}
function _ttSummaryHtml(base){
  var ym=_tt.ym,y=+ym.slice(0,4),m=+ym.slice(5,7);
  var created=base.filter(function(t){return _ttYm(t.createdAt)===ym;});
  var done=base.filter(function(t){return t.status==='done'&&_ttYm(t.doneAt)===ym;});
  var doneLate=done.filter(function(t){var d=_ttDueMs(t);return !isNaN(d)&&Date.parse(t.doneAt)>d;});
  var lateNow=base.filter(ttIsLate);
  var h=UI.monthNav(CAL_MONTHS[m-1]+' '+y,'ttMonth');
  h+=UI.stats([{value:created.length,label:'انضافت',tone:'brand'},{value:done.length,label:'اكتملت',tone:'ok'},{value:doneLate.length,label:'اكتملت متأخرة',tone:'warn'},{value:lateNow.length,label:'متأخرة الآن',tone:'bad'}]);
  var by={};
  base.forEach(function(t){var k=t.assigneeId||'-';by[k]=by[k]||{name:t.assigneeName||'-',asg:0,done:0,late:0,open:0};
    if(_ttYm(t.createdAt)===ym)by[k].asg++;
    if(t.status==='done'&&_ttYm(t.doneAt)===ym)by[k].done++;
    if(t.status!=='done')by[k].open++;
    if(ttIsLate(t))by[k].late++;});
  var ks=Object.keys(by);
  if(!ks.length)return h+UI.empty('chart','ما فيه مهام');
  h+='<div class="sechd">حسب الموظف</div><div class="tt-tbl"><div class="tt-tr tt-th"><span>الموظف</span><span>انسند هالشهر</span><span>اكتمل</span><span>مفتوحة</span><span>متأخرة</span></div>'+
    ks.map(function(k){var r=by[k];return '<div class="tt-tr"><span>'+esc(r.name)+'</span><span>'+r.asg+'</span><span>'+r.done+'</span><span>'+r.open+'</span><span class="'+(r.late?'c-bad fw-700':'')+'">'+r.late+'</span></div>';}).join('')+'</div>';
  var bb={};base.forEach(function(t){if(_ttYm(t.createdAt)!==ym&&!(t.status==='done'&&_ttYm(t.doneAt)===ym))return;var k=t.brand||'';bb[k]=bb[k]||{asg:0,done:0};if(_ttYm(t.createdAt)===ym)bb[k].asg++;if(t.status==='done'&&_ttYm(t.doneAt)===ym)bb[k].done++;});
  var bk=Object.keys(bb);
  if(bk.length)h+='<div class="sechd">حسب البراند</div><div class="tt-tbl"><div class="tt-tr tt-th tt-3"><span>البراند</span><span>انضافت</span><span>اكتملت</span></div>'+
    bk.map(function(k){return '<div class="tt-tr tt-3"><span>'+_ttBrandChip(k)+'</span><span>'+bb[k].asg+'</span><span>'+bb[k].done+'</span></div>';}).join('')+'</div>';
  return h;
}

// ══ إضافة وتعديل مهمة (المدير) ══
function ttEdit(id){
  if(!_ttIsMgr())return;
  var t=_tt.list.find(function(x){return x.id===id;})||{title:'',brand:'',assigneeId:'',due:'',details:'',links:[]};
  var people=_ttPeople();
  if(!people.length){alert('ما فيه موظفين عندهم قسم «مهام الفريق». فعّليه لهم من الإعدادات ← الموظفين (أو من أنواع المستخدمين).');return;}
  _tt.newFiles=[];
  var due=t.due||opsAddDays(opsNow().date,2)+'T17:00';
  showM('<div class="shtitle">'+(id?'تعديل المهمة':'مهمة جديدة')+'</div>'+
    '<label class="flbl">العنوان</label><input class="finp" id="tt-t" maxlength="140" value="'+UI.attr(t.title)+'" placeholder="مثال: تصميم بوست عرض الجمعة"/>'+
    '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr gap-8"><div><label class="flbl">البراند</label><select class="finp" id="tt-b">'+
      listItemsFor('brands',function(x){return x.id===t.brand;}).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(t.brand===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select></div>'+
    '<div><label class="flbl">المسؤول</label><select class="finp" id="tt-a">'+people.map(function(e){return '<option value="'+UI.attr(e.id)+'"'+(t.assigneeId===e.id?' selected':'')+'>'+esc(e.name)+'</option>';}).join('')+'</select></div></div>'+
    '<label class="flbl">موعد التسليم</label><input type="datetime-local" class="finp" id="tt-d" value="'+UI.attr(due)+'"/>'+
    '<label class="flbl">التفاصيل</label><textarea class="finp" id="tt-x" rows="4" placeholder="المطلوب بالضبط، المقاسات، النص، المرجع">'+esc(t.details||'')+'</textarea>'+
    '<label class="flbl">روابط (كل رابط في سطر، مثل درايف أو شيت)</label><textarea class="finp" id="tt-l" rows="2" dir="ltr">'+esc((t.links||[]).join('\n'))+'</textarea>'+
    _ttFilePickHtml()+
    '<div class="fbrow">'+(id?'<button class="fcancel c-bad" data-id="'+UI.attr(id)+'" onclick="ttDelete(this.getAttribute(\'data-id\'))">حذف</button>':'<button class="fcancel" onclick="closeM()">إلغاء</button>')+
    '<button class="fok" id="tt-save" data-id="'+UI.attr(id||'')+'" onclick="ttSave(this.getAttribute(\'data-id\'))">حفظ</button></div>');
}
function _ttLinks(txt){return String(txt||'').split(/\s+/).map(function(s){return s.trim();}).filter(function(s){return /^https?:\/\/\S+$/i.test(s);}).slice(0,10);}
function _ttNewId(){return 'tt'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);}
function _ttLog(act,note){return {at:new Date().toISOString(),by:_ttMe(),byName:_ttMeName(),act:act,note:note||''};}
async function ttSave(id){
  var g=function(x){return document.getElementById(x).value;};
  var title=g('tt-t').trim(),aid=g('tt-a'),due=g('tt-d');
  if(!title){alert('اكتبي عنوان المهمة');return;}
  if(!due){alert('حدّدي موعد التسليم');return;}
  var a=(emps||[]).find(function(e){return e.id===aid;});if(!a){alert('اختاري المسؤول');return;}
  var btn=document.getElementById('tt-save');btn.disabled=true;
  var old=_tt.list.find(function(x){return x.id===id;});
  if(old&&curRole!=='super'&&old.assigneeId===_ttMe()&&aid!==old.assigneeId){btn.disabled=false;alert('المهمة مسندة لك. تحويلها لغيرك يكون من الإدارة، عشان ما أحد يعتمد شغله بنفسه.');return;}
  var data={title:title,brand:g('tt-b'),assigneeId:aid,assigneeName:a.name,dept:userTypeOf(a).id,due:due.slice(0,16),details:g('tt-x').trim(),links:_ttLinks(g('tt-l')),updatedAt:new Date().toISOString()};
  try{
    if(old){
      if(old.assigneeId!==aid){data.seen=false;}
      data.log=(old.log||[]).concat([_ttLog('edit',old.assigneeId!==aid?'المسؤول الجديد: '+a.name:'')]);
      await fbUp('teamTasks',id,data);
    }else{
      id=_ttNewId();
      Object.assign(data,{status:'new',seen:false,createdBy:_ttMe(),createdByName:_ttMeName(),createdAt:new Date().toISOString(),log:[_ttLog('create')]});
      await fbUp('teamTasks',id,data);
    }
    await _ttSaveFiles(id,'brief');
    fbInvalidate('teamTasks');closeM();await ttInit(_tt.el);
  }catch(e){btn.disabled=false;alert('ما انحفظت — '+(e.message||''));}
}
async function ttDelete(id){
  if(!confirm('حذف المهمة نهائياً؟'))return;
  try{await fbDel('teamTasks',id);fbInvalidate('teamTasks');closeM();await ttInit(_tt.el);}catch(e){alert('ما انحذفت — '+(e.message||''));}
}

// ── المرفقات: ملفات صغيرة (لين 700 كيلو) أو روابط درايف ──
function _ttFilePickHtml(){
  return '<label class="flbl">مرفقات (لين 3 ملفات، كل ملف أقل من 700 كيلو. الأكبر ارفعيه على درايف وحطي رابطه)</label>'+
    '<div id="tt-files" class="d-flex wrap-wrap gap-8 mb-8"></div>'+
    '<label class="ui-btn ui-btn-soft ui-sm mb-11">'+UI.icon('paperclip',15)+'<span>إرفاق ملف</span><input type="file" multiple style="display:none;" onchange="ttPickFiles(this)"/></label>';
}
function ttPickFiles(input){
  Array.prototype.slice.call(input.files||[]).forEach(function(f){
    if(_tt.newFiles.length>=3){alert('الحد 3 ملفات');return;}
    if(f.size>TT_FILE_MAX){alert('«'+f.name+'» أكبر من 700 كيلو. ارفعيه على درايف وحطي رابطه.');return;}
    var fr=new FileReader();
    fr.onload=function(){if(_tt.newFiles.length<3)_tt.newFiles.push({name:f.name,type:f.type||'application/octet-stream',data:fr.result});_ttRenderFiles();};
    fr.readAsDataURL(f);
  });
  input.value='';
}
function ttDropFile(i){_tt.newFiles.splice(i,1);_ttRenderFiles();}
function _ttRenderFiles(){
  var box=document.getElementById('tt-files');if(!box)return;
  box.innerHTML=_tt.newFiles.map(function(f,i){return '<div class="tt-file">'+ic('paperclip')+'<span class="flex-1">'+esc(f.name)+'</span>'+
    '<button onclick="ttDropFile('+i+')" class="bd-none bg-none c-bad cur-pointer" aria-label="حذف">✕</button></div>';}).join('');
}
async function _ttSaveFiles(taskId,kind){
  for(var i=0;i<_tt.newFiles.length;i++){var f=_tt.newFiles[i];
    await fbAdd('teamTaskFiles',{taskId:taskId,kind:kind,name:f.name,mime:f.type,data:f.data,at:new Date().toISOString(),by:_ttMe()});}
  _tt.newFiles=[];
}
async function _ttFilesOf(taskId){
  var all=curRole==='super'?await fbGet('teamTaskFiles',{fresh:true}):await opsQuery('teamTaskFiles',[['taskId','EQUAL',taskId]]);
  return (all||[]).filter(function(f){return f.taskId===taskId;}).map(function(f){return {id:f.id,kind:f.kind,name:f.name,at:f.at};});
}
async function ttOpenFile(fid){
  var w=window.open('','_blank');
  try{
    var d=_fbDoc(await _fbFetch(FB+'/teamTaskFiles/'+encodeURIComponent(fid)+'?key='+KEY));
    var m=/^data:([^;]+);base64,(.*)$/.exec(d.data||'');if(!m)throw new Error('المرفق غير موجود');
    var bin=atob(m[2]),arr=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
    var url=URL.createObjectURL(new Blob([arr],{type:m[1]}));
    if(/^image\/|pdf|text\//.test(m[1])){if(w)w.location.href=url;else window.location.href=url;}
    else{if(w)w.close();var a=document.createElement('a');a.href=url;a.download=d.name||'file';document.body.appendChild(a);a.click();a.remove();}
  }catch(e){if(w)w.close();alert('تعذّر فتح المرفق — '+(e.message||''));}
}

// ══ تفاصيل المهمة + الإجراءات ══
async function ttOpen(id){
  var t=_tt.list.find(function(x){return x.id===id;});if(!t)return;
  var me=_ttMe(),mine=t.assigneeId===me;
  if(mine&&!t.seen){try{await fbUp('teamTasks',id,{seen:true});t.seen=true;fbInvalidate('teamTasks');ttHomeAlert();}catch(e){}}
  showM('<div class="load-st">جاري التحميل...</div>');
  var files=[];try{files=await _ttFilesOf(id);}catch(e){}
  var st=TT_ST[t.status]||[t.status,'neutral'];
  var fl=function(kind){var f=files.filter(function(x){return (x.kind||'brief')===kind;});
    return f.map(function(x){return '<button class="tt-file" data-f="'+UI.attr(x.id)+'" onclick="ttOpenFile(this.getAttribute(\'data-f\'))">'+ic('paperclip')+esc(x.name||'ملف')+'</button>';}).join('');};
  var lk=function(arr){return (arr||[]).map(function(u){return '<a class="tt-file" href="'+UI.attr(u)+'" target="_blank" rel="noopener">'+ic('link')+esc(u.replace(/^https?:\/\//,'').slice(0,48))+'</a>';}).join('');};
  var h='<div class="shtitle">'+esc(t.title)+'</div>'+
    '<div class="tt-meta mb-11">'+UI.chip(st[0],st[1])+_ttBrandChip(t.brand)+(ttIsLate(t)?UI.chip('متأخرة','bad'):ttIsSoon(t)?UI.chip('قرّب التسليم','warn'):'')+'</div>'+
    UI.meta('المسؤول: '+esc(t.assigneeName||'-'),'user')+UI.meta('التسليم: '+_ttDueTxt(t),'clock')+UI.meta('أضافها: '+esc(t.createdByName||'-'),'edit');
  if(t.details)h+='<div class="sechd">التفاصيل</div><div class="card tt-pre">'+esc(t.details)+'</div>';
  var brief=lk(t.links)+fl('brief');if(brief)h+='<div class="sechd">مرفقات المهمة</div><div class="tt-files">'+brief+'</div>';
  var work=lk(t.workLinks)+fl('work');if(work)h+='<div class="sechd">الشغل المسلّم</div><div class="tt-files">'+work+'</div>';
  // السجل
  if((t.log||[]).length)h+='<div class="sechd">السجل</div><div class="tt-log">'+(t.log||[]).slice().reverse().map(function(l){
    var d=new Date(l.at);return '<div><b>'+esc(l.byName||'')+'</b> '+(TT_ACT[l.act]||esc(l.act))+'<small>'+d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{day:'numeric',month:'numeric',timeZone:'Asia/Riyadh'})+' '+d.toLocaleTimeString('ar-SA-u-nu-latn',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Riyadh'})+'</small>'+(l.note?'<div class="tt-note">'+esc(l.note)+'</div>':'')+'</div>';}).join('')+'</div>';
  // الإجراءات
  var act='';
  var idA=' data-id="'+UI.attr(id)+'"';
  if(mine&&t.status==='new')act+='<button class="fcancel"'+idA+' onclick="ttStart(this.getAttribute(\'data-id\'))">ابدأ التنفيذ</button>';
  if(mine&&['new','doing','fix'].indexOf(t.status)!==-1)act+='<button class="fok"'+idA+' onclick="ttSubmitForm(this.getAttribute(\'data-id\'))">إرفاق العمل وإرساله للمراجعة</button>';
  if(_ttCanReview(t)&&t.status==='review')act+='<button class="fcancel c-bad"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'fix\')">إرجاع للتعديل</button><button class="fok"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'done\')">اعتماد وإغلاق</button>';
  if(_ttCanReview(t)&&t.status==='done')act+='<button class="fcancel"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'reopen\')">فتحها من جديد</button>';
  if(_ttCanEdit(t))act+='<button class="fcancel"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'note\')">ملاحظة</button><button class="fcancel"'+idA+' onclick="ttEdit(this.getAttribute(\'data-id\'))">تعديل</button>';
  h+=(_ttCanReview(t)&&(t.status==='review'||t.status==='done')||_ttCanEdit(t)?'<label class="flbl mt-10">ملاحظتك (مطلوبة عند الإرجاع للتعديل)</label><textarea class="finp" id="tt-rn" rows="2"></textarea>':'');
  h+='<div class="fbrow wrap-wrap">'+act+'<button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(h);
  ttRender();
}
async function _ttPatch(id,data,act,note){
  var t=_tt.list.find(function(x){return x.id===id;});
  data.log=(t.log||[]).concat([_ttLog(act,note)]);data.updatedAt=new Date().toISOString();
  await fbUp('teamTasks',id,data);fbInvalidate('teamTasks');
  Object.assign(t,data);
}
async function ttStart(id){
  try{await _ttPatch(id,{status:'doing'},'start');closeM();ttRender();ttHomeAlert();}catch(e){alert('ما انحفظت — '+(e.message||''));}
}
// المسؤول يرفق شغله ويرسله
function ttSubmitForm(id){
  var t=_tt.list.find(function(x){return x.id===id;});_tt.newFiles=[];
  showM('<div class="shtitle">تسليم: '+esc(t.title)+'</div>'+
    '<label class="flbl">روابط الشغل (كل رابط في سطر)</label><textarea class="finp" id="tt-wl" rows="3" dir="ltr">'+esc((t.workLinks||[]).join('\n'))+'</textarea>'+
    _ttFilePickHtml()+
    '<label class="flbl">ملاحظة للمراجع (اختياري)</label><textarea class="finp" id="tt-wn" rows="2"></textarea>'+
    '<div class="fbrow"><button class="fcancel" data-id="'+UI.attr(id)+'" onclick="ttOpen(this.getAttribute(\'data-id\'))">رجوع</button><button class="fok" id="tt-ws" data-id="'+UI.attr(id)+'" onclick="ttSubmit(this.getAttribute(\'data-id\'))">إرسال للمراجعة</button></div>');
}
async function ttSubmit(id){
  var links=_ttLinks(document.getElementById('tt-wl').value),note=document.getElementById('tt-wn').value.trim();
  if(!links.length&&!_tt.newFiles.length){alert('أرفقي الشغل: رابط أو ملف');return;}
  var b=document.getElementById('tt-ws');b.disabled=true;
  try{
    await _ttSaveFiles(id,'work');
    await _ttPatch(id,{status:'review',workLinks:links,submittedAt:new Date().toISOString(),submittedBy:_ttMe()},'submit',note);
    closeM();ttRender();ttHomeAlert();
  }catch(e){b.disabled=false;alert('ما انرسلت — '+(e.message||''));}
}
// المراجع: اعتماد، إرجاع للتعديل، ملاحظة، أو فتح من جديد
async function ttReview(id,kind){
  var n=document.getElementById('tt-rn'),note=n?n.value.trim():'';
  if((kind==='fix'||kind==='note')&&!note){alert('اكتبي الملاحظة');if(n)n.focus();return;}
  var data=kind==='done'?{status:'done',doneAt:new Date().toISOString()}:kind==='fix'?{status:'fix',seen:false}:kind==='reopen'?{status:'fix',doneAt:'',seen:false}:{};
  try{await _ttPatch(id,data,kind==='done'?'approve':kind,note);closeM();ttRender();ttHomeAlert();}catch(e){alert('ما انحفظت — '+(e.message||''));}
}

// ══ التنبيهات داخل الموقع (بانر أحمر في الرئيسية) ══
// للموظف: مهمة انسندت له وما فتحها، أو رجعت للتعديل، أو باقي أقل من 24 ساعة، أو متأخرة. للمدير: بانتظار المراجعة والمتأخرة في قسمه.
async function ttHomeAlert(){
  if(curRole!=='super'&&!(curUser&&(curUser.modules||[]).indexOf('team_tasks')!==-1))return;
  var host=curRole==='super'?document.getElementById('mgrid'):document.getElementById('sup-body');
  if(!host||!host.parentNode)return;
  var old=document.getElementById('tt-alert');
  try{
    var list=await _ttLoad(),me=_ttMe(),lines=[];
    var mine=list.filter(function(t){return t.assigneeId===me&&t.status!=='done';});
    var fresh=mine.filter(function(t){return !t.seen&&t.status==='new';}).length;
    var fix=mine.filter(function(t){return t.status==='fix'&&!t.seen;}).length;
    var soon=mine.filter(ttIsSoon).length,late=mine.filter(ttIsLate).length;
    if(fresh)lines.push('انسندت لك '+fresh+' مهمة جديدة');
    if(fix)lines.push(fix+' مهمة رجعت لك للتعديل');
    if(soon)lines.push(soon+' مهمة باقي على تسليمها أقل من 24 ساعة');
    if(late)lines.push(late+' مهمة متأخرة عليك');
    if(_ttIsMgr()){
      var rv=list.filter(function(t){return t.status==='review'&&_ttCanReview(t);}).length;
      var lt=list.filter(function(t){return ttIsLate(t)&&t.assigneeId!==me;}).length;
      if(rv)lines.push(rv+' مهمة بانتظار مراجعتك');
      if(lt)lines.push(lt+' مهمة متأخرة على الفريق');
    }
    if(!lines.length){if(old)old.remove();return;}
    var el=old||document.createElement('div');el.id='tt-alert';
    el.className='cal-alert';el.setAttribute('role','button');el.onclick=ttOpenPage;
    el.innerHTML='<b>'+UI.icon('tasks',18)+'مهام الفريق</b>'+lines.map(function(x){return '<div>'+x+'</div>';}).join('');
    if(!old)host.parentNode.insertBefore(el,host);
  }catch(e){}
}
function ttOpenPage(){
  if(curRole==='super'){go('pg-tt');ttInit(document.getElementById('tt-body'));}
  else supModById('team_tasks');
}
