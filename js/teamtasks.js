// ══ مهام الفريق (لوحة داخلية لفريق التسويق وأي قسم إداري) ══
// teamTasks/{id} = {title, brand, dept, assigneeId, assigneeName, due 'YYYY-MM-DDTHH:MM' (توقيت الرياض), details, links[],
//   status new|doing|review|fix|done, seen, log[{at, by, byName, act, note}], createdBy, createdByName, createdAt, submittedAt, doneAt, updatedAt}
// teamTaskFiles/{id} = {taskId, kind brief|work, name, mime, data, at, by}
// - المدير العام ومدير القسم (deptHead) يضيفون المهمة ويراجعون ويعتمدون أو يرجّعونها للتعديل.
// - المسؤول يبدأ المهمة ويرفق شغله ويرسله للمراجعة.
// - موظف القسم الإداري (مو مدير القسم) يسند مهمة لزميل في قسمه، وتظهر لمدير القسم ومعها مين أسندها لمين. المراجعة والاعتماد لمدير القسم.
// - التنبيهات داخل الموقع بس (الجرس وبطاقة الرئيسية)، بدون واتساب.
var TT_ST={
  'new':   ['جديدة','info'],
  'doing': ['قيد التنفيذ','warn'],
  'review':['بانتظار المراجعة','info'],
  'fix':   ['تحتاج إلى تعديل','bad'],
  'done':  ['مكتملة','ok']
};
var TT_ACT={create:'أضاف المهمة',start:'بدأ التنفيذ',submit:'إرسال للمراجعة',fix:'إعادتها للتعديل',approve:'اعتماد وإغلاق',note:'أضاف ملاحظة',edit:'تعديل المهمة',reopen:'إعادة فتحها'};
var TT_SOON=24*36e5;
if(window.RS_ICONS&&!RS_ICONS.team_tasks)RS_ICONS.team_tasks=RS_ICONS.list;
var _tt={list:[],el:null,view:'open',brand:'',who:'',ym:'',newFiles:[],peers:[]};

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
function _ttCanManage(t){return curRole==='super'||(_ttIsMgr()&&t.dept===_ttMyDept());}
// الموظف اللي أسند مهمة لزميله يعدّلها أو يحذفها وهي «جديدة» بس (نفس القاعدة في firestore.rules). الملاحظة والاعتماد لمدير القسم
function _ttOwnNew(t){return !!t&&curRole==='supervisor'&&!_ttIsMgr()&&_ttCanPeer()&&t.status==='new'&&t.createdBy===_ttMe()&&_tt.peers.some(function(e){return e.id===t.assigneeId;})&&t.dept===_ttMyDept()&&_ttActC();}
// نفس noRo و act في القواعد: البطاقة بدون acts، أو القسم مو مكتوب فيها، زي ما كانت
function _ttActC(){var u=curUser,m='team_tasks';return (u.viewMods||[]).indexOf(m)<0&&(!_acList(u)||(u.modules||[]).indexOf(m)<0||u.acts.indexOf(m+':c')>=0);}
function _ttCanEdit(t){return _ttCanManage(t)||_ttOwnNew(t);}
// زملاء القسم: الموظف في قسم إداري يسند لزميل من قسمه (مو مدير القسم ولا نفسه). القائمة من بطاقات قسمه اللي يقدر يقراها
async function _ttLoadPeers(){
  var me=curUser&&curUser.id,dp=_ttMyDept();if(_tt.peersOf!==me+'|'+dp){_tt.peers=[];_tt.peersOf=me+'|'+dp;} // نفس الحساب: القائمة القديمة تبقى لين توصل الجديدة، عشان أزرار المهمة المفتوحة ما تختفي
  if(curRole!=='supervisor'||!me||curUser.deptHead===true||!_isAdmUser()||!dp)return _tt.peers=[];
  var rows=[];try{rows=await opsQuery('employees',[['userType','EQUAL',dp]]);}catch(e){console.warn('tt peers',e);return _tt.peers;}
  if(!curUser||curUser.id!==me)return [];
  _tt.peers=rows.filter(function(e){return e&&e.id&&e.id!==me&&!e.deleted&&e.deptHead!==true&&isAdminKind(e);}).sort(function(a,b){return String(a.name||'').localeCompare(String(b.name||''),'ar');});
  return _tt.peers;
}
function _ttCanPeer(){return curRole==='supervisor'&&!_ttIsMgr()&&_tt.peers.length>0;}
function _ttCanAdd(){return _ttIsMgr()||_ttCanPeer();}
// مين أسندها لمين: يظهر في البطاقة والتقويم، عشان مدير القسم يشوف مهام الزملاء لبعض
function _ttFrom(t){return t&&t.createdBy&&t.createdBy!==t.assigneeId&&t.createdByName&&t.createdByName!==t.assigneeName?t.createdByName:'';}
function _ttWho(t){var f=_ttFrom(t);return esc(t.assigneeName||'')+(f?' · '+L('من ','from ')+esc(f):'');}
// اللي تنسند لهم مهام (js/org.js): المدير العام يوجّه مدراء الأقسام بس، ومدير القسم يوجّه المشرف أو الموظف مباشرة (وله هو)
// keep: أرقام ناس يبقون في القائمة (المسؤول الحالي، أو اللي عندهم مهام سابقة في الفلتر)
function _ttPeople(keep){
  var L=curRole==='super'?orgHeads():_ttIsMgr()?[curUser].concat(ORG.team):_tt.peers.slice();
  (keep||[]).forEach(function(id){if(id&&!L.some(function(e){return e.id===id;})){var e=orgCard(id);if(e)L.push(e);}});
  return L;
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
  var dur=d?arC(d,'يوم',left<0)+(hr?' و'+hr+' س':''):(hr?arC(hr,'ساعة',left<0):'أقل من ساعة');
  return s+' · '+(left<0?'متأخرة '+dur:'باقٍ '+dur);
}
function _ttYm(iso){return (iso||'').slice(0,7);}
function _ttRiyadhYm(){return opsNow().date.slice(0,7);}

// ── تحميل ──
async function _ttLoad(){
  var me=_ttMe(),dp=_ttMyDept();
  var r=await Promise.all([_ttFetch(me,dp),(emps&&emps.length)?Promise.resolve(emps):fbGet('employees'),loadLists(),orgLoadTeam(),_ttLoadPeers()]);
  if(!(emps&&emps.length))emps=r[1];
  // المدير العام يشوف الكل، مدير القسم مهام قسمه، والموظف مهامه هو واللي أسندها لزملائه
  _tt.list=(r[0]||[]).filter(function(t){
    if(curRole==='super')return true;
    if(_ttIsMgr()&&t.dept===dp)return true;
    return t.assigneeId===me||t.createdBy===me;
  });
  return _tt.list;
}

// قواعد الأمان: المدير العام يقرا الكل، ومدير القسم مهام قسمه، والمسؤول مهامه هو، واللي أسندها يقراها، فنطلبها بالاستعلام
async function _ttFetch(me,dp){
  if(curRole==='super')return fbGet('teamTasks',{fresh:true});
  if(!curUser)return [];
  var q=await Promise.all([ltOpen('teamTasks','assigneeId',me),_ttIsMgr()&&dp?ltOpen('teamTasks','dept',dp):Promise.resolve([]),ltOpen('teamTasks','createdBy',me).catch(function(e){console.warn('tt mine',e);return [];})]);
  var seen={},out=[];q[0].concat(q[1],q[2]).map(_fbDoc).forEach(function(t){if(!seen[t.id]){seen[t.id]=1;out.push(t);}});
  return out;
}

// ══ الصفحة ══
async function ttInit(el){
  _tt.el=el||document.getElementById('tt-body');_tt.ym=_tt.ym||_ttRiyadhYm();
  _tt.el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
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
  if(_ttCanAdd())h+=UI.btn({label:mgr?'مهمة جديدة':'إسناد مهمة لزميل',icon:'plus',block:true,onclick:'ttEdit(\'\')'});
  // الملخص السريع
  h+=UI.stats([
    {value:base.filter(function(t){return t.status==='new';}).length,label:'جديدة',tone:'brand'},
    {value:base.filter(function(t){return t.status==='doing'||t.status==='fix';}).length,label:'قيد التنفيذ',tone:'warn'},
    {value:base.filter(function(t){return t.status==='review';}).length,label:'للمراجعة',tone:'brand'},
    {value:open.filter(ttIsLate).length,label:'متأخرة',tone:'bad'},
    {value:base.filter(function(t){return t.status==='done'&&_ttYm(t.doneAt)===_ttRiyadhYm();}).length,label:'مكتملة هذا الشهر',tone:'ok'}
  ]);
  // الفلاتر
  var people=_ttPeople(all.map(function(t){return t.assigneeId;}));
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
  h+=rows.length?rows.map(_ttCardHtml).join(''):UI.empty('tasks',_tt.view==='open'?'لا توجد مهام مفتوحة':'لا توجد مهام هنا');
  el.innerHTML=h;
}
function _ttCardHtml(t,i){
  var st=TT_ST[t.status]||[t.status,'neutral'],late=ttIsLate(t),soon=ttIsSoon(t),unseen=t.assigneeId===_ttMe()&&!t.seen;
  var right=UI.chip(st[0],st[1]);
  var inner=UI.head((unseen?'<span class="cal-new">جديد</span>':'')+esc(t.title),_ttWho(t),right)+
    '<div class="tt-meta">'+_ttBrandChip(t.brand)+UI.meta(_ttDueTxt(t),'clock')+(late?UI.chip('متأخرة','bad'):soon?UI.chip('اقترب موعد التسليم','warn'):'')+'</div>';
  return '<div class="tt-card"'+(t.brand&&t.brand!=='all'?' style="--c:'+_ttBrand(t.brand).color+'"':'')+' data-id="'+UI.attr(t.id)+'" onclick="ttOpen(this.getAttribute(\'data-id\'))" role="button" tabindex="0">'+UI.card(inner,{i:i,tone:late?'bad':unseen?'info':''})+'</div>';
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
  h+=UI.stats([{value:created.length,label:'تمت إضافة',tone:'brand'},{value:done.length,label:'اكتملت',tone:'ok'},{value:doneLate.length,label:'اكتملت متأخرة',tone:'warn'},{value:lateNow.length,label:'متأخرة الآن',tone:'bad'}]);
  var by={};
  base.forEach(function(t){var k=t.assigneeId||'-';by[k]=by[k]||{name:t.assigneeName||'-',asg:0,done:0,late:0,open:0};
    if(_ttYm(t.createdAt)===ym)by[k].asg++;
    if(t.status==='done'&&_ttYm(t.doneAt)===ym)by[k].done++;
    if(t.status!=='done')by[k].open++;
    if(ttIsLate(t))by[k].late++;});
  var ks=Object.keys(by);
  if(!ks.length)return h+UI.empty('chart','لا توجد مهام');
  h+='<div class="sechd">حسب الموظف</div><div class="tt-tbl"><div class="tt-tr tt-th"><span>الموظف</span><span>مسندة هذا الشهر</span><span>اكتمل</span><span>مفتوحة</span><span>متأخرة</span></div>'+
    ks.map(function(k){var r=by[k];return '<div class="tt-tr"><span>'+esc(r.name)+'</span><span>'+r.asg+'</span><span>'+r.done+'</span><span>'+r.open+'</span><span class="'+(r.late?'c-bad fw-700':'')+'">'+r.late+'</span></div>';}).join('')+'</div>';
  var bb={};base.forEach(function(t){if(_ttYm(t.createdAt)!==ym&&!(t.status==='done'&&_ttYm(t.doneAt)===ym))return;var k=t.brand||'';bb[k]=bb[k]||{asg:0,done:0};if(_ttYm(t.createdAt)===ym)bb[k].asg++;if(t.status==='done'&&_ttYm(t.doneAt)===ym)bb[k].done++;});
  var bk=Object.keys(bb);
  if(bk.length)h+='<div class="sechd">حسب البراند</div><div class="tt-tbl"><div class="tt-tr tt-th tt-3"><span>البراند</span><span>تمت إضافة</span><span>اكتملت</span></div>'+
    bk.map(function(k){return '<div class="tt-tr tt-3"><span>'+_ttBrandChip(k)+'</span><span>'+bb[k].asg+'</span><span>'+bb[k].done+'</span></div>';}).join('')+'</div>';
  return h;
}

// ══ إضافة وتعديل مهمة (المدير، والموظف يضيف لزميله بس) ══
function ttEdit(id){
  if(!_ttIsMgr()&&(id?!_ttOwnNew(_tt.list.find(function(x){return x.id===id;})):!_ttCanPeer()))return;
  var t=_tt.list.find(function(x){return x.id===id;})||{title:'',brand:'',assigneeId:'',due:'',details:'',links:[]};
  var people=_ttPeople([t.assigneeId]);
  if(!people.length){if(curRole==='super'){if(confirm('لا يوجد مدير قسم محدد، والقائمة فارغة. فتح «الهيكلة» لتحديد مدراء الأقسام؟'))modClick('org','الهيكلة','');}else alert('لا يوجد موظفون تابعون لك في «الهيكلة». يربطهم الرئيس التنفيذي.');return;}
  _tt.newFiles=[];
  // مهمة «عام» تبقى عام: بدون هذا يختار المتصفح أول براند، ويتغيّر البراند مع أي حفظ
  var br=t.brand||(id?'all':''),brs=listItemsFor('brands',function(x){return x.id===br;}),noBr=id&&!brs.some(function(x){return x.id===br;}),noA=!people.some(function(e){return e.id===t.assigneeId;});
  var due=t.due||opsAddDays(opsNow().date,2)+'T17:00';
  showM('<div class="shtitle">'+(id?'تعديل المهمة':'مهمة جديدة')+'</div>'+
    '<label class="flbl">العنوان</label><input class="finp" id="tt-t" maxlength="140" value="'+UI.attr(t.title)+'" placeholder="مثال: تصميم بوست عرض الجمعة"/>'+
    '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr gap-8"><div><label class="flbl">البراند</label><select class="finp" id="tt-b">'+
      (noBr?'<option value="">'+L('عام (كل البراندات)','General (all brands)')+'</option>':'')+brs.map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(br===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select></div>'+
    '<div><label class="flbl">'+(curRole==='super'?'مدير القسم':'المسؤول')+'</label><select class="finp" id="tt-a">'+(noA?'<option value="">— اختيار —</option>':'')+people.map(function(e){return '<option value="'+UI.attr(e.id)+'"'+(t.assigneeId===e.id?' selected':'')+'>'+esc(e.name)+(curRole==='super'?' · '+esc(userTypeName(e)):'')+'</option>';}).join('')+'</select></div></div>'+(_ttIsMgr()?orgHeadHint():'<div class="cal-sub mb-8">'+L('تظهر المهمة لمدير القسم، ومعها اسمك واسم المسؤول، ويراجعها ويعتمدها هو.','The department head sees this task with your name and the assignee, and reviews it.')+'</div>')+
    '<label class="flbl">موعد التسليم</label><input type="datetime-local" class="finp" id="tt-d" value="'+UI.attr(due)+'"/>'+
    '<label class="flbl">التفاصيل (اختياري)</label><textarea class="finp" id="tt-x" rows="4" placeholder="المطلوب بالضبط، المقاسات، النص، المرجع">'+esc(t.details||'')+'</textarea>'+
    '<label class="flbl">روابط (اختياري، كل رابط في سطر، مثل درايف أو شيت)</label><textarea class="finp" id="tt-l" rows="2" dir="ltr">'+esc((t.links||[]).join('\n'))+'</textarea>'+
    _ttFilePickHtml()+
    (id&&!_ttIsMgr()?'<div class="cal-sub mb-8">'+L('يمكن التعديل أو الحذف ما دامت المهمة جديدة. وبعد بدء التنفيذ يكون ذلك لمدير القسم.','You can edit or delete while the task is new. After work starts, only the department head can.')+'</div>':'')+
    '<div class="fbrow">'+(id?'<button class="fcancel c-bad" data-id="'+UI.attr(id)+'" onclick="'+(_ttIsMgr()?'ttDelete':'ttDelOwn')+'(this.getAttribute(\'data-id\'))">حذف</button>':'<button class="fcancel" onclick="closeM()">إلغاء</button>')+
    '<button class="fok" id="tt-save" data-id="'+UI.attr(id||'')+'" onclick="ttSave(this.getAttribute(\'data-id\'))">حفظ</button></div>');
}
function _ttLinks(txt){return String(txt||'').split(/\s+/).map(function(s){return s.trim();}).filter(function(s){return /^https?:\/\/\S+$/i.test(s);}).slice(0,10);}
function _ttNewId(){return 'tt'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);}
function _ttLog(act,note){return {at:new Date().toISOString(),by:_ttMe(),byName:_ttMeName(),act:act,note:note||''};}
async function ttSave(id){
  var g=function(x){return document.getElementById(x).value;};
  var title=g('tt-t').trim(),aid=g('tt-a'),due=g('tt-d');
  if(!title){alert('عنوان المهمة مطلوب');return;}
  if(!due){alert('موعد التسليم مطلوب');return;}
  if(due.slice(0,16)!==((_tt.list.find(function(x){return x.id===id;})||{}).due||'')&&due.slice(0,10)<opsNow().date){alert('انتهى موعد التسليم. الرجاء اختيار اليوم أو تاريخ لاحق');return;}
  var peer=!_ttIsMgr();if(peer&&id&&!_ttOwnNew(_tt.list.find(function(x){return x.id===id;}))){alert(L('تعديل المهمة لمدير القسم','Only the department head can edit this task'));return;}
  var a=peer?_tt.peers.find(function(e){return e.id===aid;}):orgCard(aid);if(!a){alert(curRole==='super'?'الرجاء اختيار مدير القسم':'الرجاء اختيار المسؤول');return;}
  var btn=document.getElementById('tt-save');btn.disabled=true;
  var old=_tt.list.find(function(x){return x.id===id;});
  if(old&&curRole!=='super'&&old.assigneeId===_ttMe()&&aid!==old.assigneeId){btn.disabled=false;alert('المهمة مسندة لك. تحويلها من الإدارة فقط، حتى لا يعتمد أحد عمله بنفسه.');return;}
  var data={title:title,brand:g('tt-b'),assigneeId:aid,assigneeName:a.name,dept:curRole==='super'?userTypeOf(a).id:_ttMyDept(),due:due.slice(0,16),details:g('tt-x').trim(),links:_ttLinks(g('tt-l')),updatedAt:new Date().toISOString()};
  var saved=false;
  try{
    if(old){
      if(peer||old.assigneeId!==aid){data.seen=false;}
      data.log=(old.log||[]).concat([_ttLog('edit',old.assigneeId!==aid?'المسؤول الجديد: '+a.name:'')]);
      await fbUp('teamTasks',id,data);
    }else{
      id=_ttNewId();
      Object.assign(data,{status:'new',seen:false,createdBy:_ttMe(),createdByName:_ttMeName(),createdAt:new Date().toISOString(),log:[_ttLog('create')]});
      await fbUp('teamTasks',id,data);
    }
    saved=true;fbInvalidate('teamTasks');
    await _ttSaveFiles(id,'brief');
    closeM();await ttInit(_tt.el);
  }catch(e){btn.disabled=false;if(saved){closeM();alert(L('تم حفظ المهمة، ولم يُرفع الملف. يمكن إضافته من «تعديل».','The task was saved, but the file was not uploaded. Add it from Edit.'));ttInit(_tt.el);return;}alert('لم تُحفظ — '+(peer&&old?L('قد يكون المسؤول بدأ التنفيذ. الرجاء تحديث الصفحة. ','The assignee may have started. Please refresh. '):'')+(e.message||''));}
}
// حذف صاحب المهمة لمهمته الجديدة. اسم مستقل لأن زر ttDelete مربوط بصلاحية «حذف» في الأدوار (js/userroles.js). والحذف ينكتب في سجل التعديلات
async function ttDelOwn(id){
  var t=_tt.list.find(function(x){return x.id===id;});if(!_ttOwnNew(t))return;
  if(!confirm(L('حذف المهمة نهائياً؟ ستختفي عند المسؤول أيضاً.','Delete this task for good? It will also disappear for the assignee.')))return;
  try{await fbDel('teamTasks',id);fbInvalidate('teamTasks');closeM();await ttInit(_tt.el);}
  catch(e){alert(L('لم تُحذف المهمة. قد يكون المسؤول بدأ التنفيذ. الرجاء تحديث الصفحة. ','The task was not deleted. The assignee may have started. Please refresh. ')+(e.message||''));}
}
async function ttDelete(id){
  if(!confirm('حذف المهمة نهائياً؟'))return;
  try{await fbDel('teamTasks',id);fbInvalidate('teamTasks');closeM();await ttInit(_tt.el);}catch(e){alert('لم تُحذف — '+(e.message||''));}
}

// ── المرفقات: ملفات (js/files.js) أو روابط درايف ──
function _ttFilePickHtml(){
  return '<label class="flbl">صور أو ملفات (اختياري، حتى 3، كل ملف حتى '+RS_FILE_TXT+'. الأكبر يُرفع على درايف ويوضع رابطه)</label>'+
    '<div id="tt-files" class="d-flex wrap-wrap gap-8 mb-8"></div>'+
    '<label class="ui-btn ui-btn-soft ui-sm mb-11">'+UI.icon('paperclip',15)+'<span>إضافة صورة أو ملف</span><input type="file" multiple style="display:none;" onchange="ttPickFiles(this)"/></label>';
}
function ttPickFiles(input){
  Array.prototype.slice.call(input.files||[]).forEach(function(f){
    if(_tt.newFiles.length>=3){alert('الحد 3 ملفات');return;}
    if(fileTooBig(f))return;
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
    await fileAdd('teamTaskFiles',{taskId:taskId,kind:kind,name:f.name,mime:f.type,at:new Date().toISOString(),by:_ttMe()},f.data,{taskId:taskId,by:_ttMe()});}
  _tt.newFiles=[];
}
async function _ttFilesOf(taskId){
  // بدون محتوى الملفات (data)، وبدون أجزاء الملفات الكبيرة
  var all=await opsQuery('teamTaskFiles',[['taskId','EQUAL',taskId]],['kind','name','at','partOf']);
  return (all||[]).filter(function(f){return !f.partOf;}).map(function(f){return {id:f.id,kind:f.kind,name:f.name,at:f.at};});
}
function ttOpenFile(fid){return fileOpen('teamTaskFiles',fid);}

// ══ تفاصيل المهمة + الإجراءات ══
async function ttOpen(id){
  var t=_tt.list.find(function(x){return x.id===id;});if(!t)return;
  var me=_ttMe(),mine=t.assigneeId===me;
  if(mine&&!t.seen){try{await fbUp('teamTasks',id,{seen:true});t.seen=true;fbInvalidate('teamTasks');ttHomeAlert();}catch(e){}}
  showM('<div class="load-st">جارٍ التحميل...</div>');
  var files=[];try{files=await _ttFilesOf(id);}catch(e){}
  var st=TT_ST[t.status]||[t.status,'neutral'];
  var fl=function(kind){var f=files.filter(function(x){return (x.kind||'brief')===kind;});
    return f.map(function(x){return '<button class="tt-file" data-f="'+UI.attr(x.id)+'" onclick="ttOpenFile(this.getAttribute(\'data-f\'))">'+ic('paperclip')+esc(x.name||'ملف')+'</button>';}).join('');};
  var lk=function(arr){return (arr||[]).map(function(u){return '<a class="tt-file" href="'+UI.attr(u)+'" target="_blank" rel="noopener">'+ic('link')+esc(u.replace(/^https?:\/\//,'').slice(0,48))+'</a>';}).join('');};
  var h='<div class="shtitle">'+esc(t.title)+'</div>'+
    '<div class="tt-meta mb-11">'+UI.chip(st[0],st[1])+_ttBrandChip(t.brand)+(ttIsLate(t)?UI.chip('متأخرة','bad'):ttIsSoon(t)?UI.chip('اقترب موعد التسليم','warn'):'')+'</div>'+
    UI.meta('المسؤول: '+esc(t.assigneeName||'-'),'user')+UI.meta('التسليم: '+_ttDueTxt(t),'clock')+UI.meta('أضافها: '+esc(t.createdByName||'-'),'edit');
  if(t.details)h+='<div class="sechd">التفاصيل</div><div class="card tt-pre">'+esc(t.details)+'</div>';
  var brief=lk(t.links)+fl('brief');if(brief)h+='<div class="sechd">مرفقات المهمة</div><div class="tt-files">'+brief+'</div>';
  var work=lk(t.workLinks)+fl('work');if(work)h+='<div class="sechd">العمل المسلّم</div><div class="tt-files">'+work+'</div>';
  // السجل
  if((t.log||[]).length)h+='<div class="sechd">السجل</div><div class="tt-log">'+(t.log||[]).slice().reverse().map(function(l){
    var d=new Date(l.at);return '<div><b>'+esc(l.byName||'')+'</b> '+(TT_ACT[l.act]||esc(l.act))+'<small>'+d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{day:'numeric',month:'numeric',timeZone:'Asia/Riyadh'})+' '+d.toLocaleTimeString('ar-SA-u-nu-latn',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Riyadh'})+'</small>'+(l.note?'<div class="tt-note">'+esc(l.note)+'</div>':'')+'</div>';}).join('')+'</div>';
  // الإجراءات
  var act='';
  var idA=' data-id="'+UI.attr(id)+'"';
  if(mine&&t.status==='new')act+='<button class="fcancel"'+idA+' onclick="ttStart(this.getAttribute(\'data-id\'))">بدء التنفيذ</button>';
  if(mine&&['new','doing','fix'].indexOf(t.status)!==-1)act+='<button class="fcancel"'+idA+' onclick="ttSubmitForm(this.getAttribute(\'data-id\'))">'+L('إرفاق العمل وإرساله للمراجعة','Attach work and send for review')+'</button><button class="fok"'+idA+' onclick="ttFinish(this.getAttribute(\'data-id\'),this)">'+L('تم الإنجاز','Mark as done')+'</button>';
  if(_ttCanReview(t)&&t.status==='review')act+='<button class="fcancel c-bad"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'fix\')">إرجاع للتعديل</button><button class="fok"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'done\')">اعتماد وإغلاق</button>';
  if(_ttCanReview(t)&&t.status==='done')act+='<button class="fcancel"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'reopen\')">إعادة فتحها</button>';
  if(_ttCanManage(t))act+='<button class="fcancel"'+idA+' onclick="ttReview(this.getAttribute(\'data-id\'),\'note\')">ملاحظة</button>';
  if(_ttCanEdit(t))act+='<button class="fcancel"'+idA+' onclick="ttEdit(this.getAttribute(\'data-id\'))">تعديل</button>';
  if(_ttOwnNew(t))act+='<button class="fcancel c-bad"'+idA+' onclick="ttDelOwn(this.getAttribute(\'data-id\'))">'+L('حذف','Delete')+'</button>';
  h+=(_ttCanReview(t)&&(t.status==='review'||t.status==='done')||_ttCanManage(t)?'<label class="flbl mt-10">ملاحظتك (مطلوبة عند الإرجاع للتعديل)</label><textarea class="finp" id="tt-rn" rows="2"></textarea>':'');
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
  try{await _ttPatch(id,{status:'doing'},'start');closeM();ttRender();ttHomeAlert();}catch(e){alert('لم تُحفظ — '+(e.message||''));}
}
// المسؤول يرفق شغله ويرسله
function ttSubmitForm(id){
  var t=_tt.list.find(function(x){return x.id===id;});_tt.newFiles=[];
  showM('<div class="shtitle">تسليم: '+esc(t.title)+'</div>'+
    '<label class="flbl">روابط العمل (كل رابط في سطر)</label><textarea class="finp" id="tt-wl" rows="3" dir="ltr">'+esc((t.workLinks||[]).join('\n'))+'</textarea>'+
    _ttFilePickHtml()+
    '<label class="flbl">ملاحظة للمراجع (اختياري)</label><textarea class="finp" id="tt-wn" rows="2"></textarea>'+
    '<div class="fbrow"><button class="fcancel" data-id="'+UI.attr(id)+'" onclick="ttOpen(this.getAttribute(\'data-id\'))">رجوع</button><button class="fok" id="tt-ws" data-id="'+UI.attr(id)+'" onclick="ttSubmit(this.getAttribute(\'data-id\'))">إرسال للمراجعة</button></div>');
}
async function ttSubmit(id){
  var links=_ttLinks(document.getElementById('tt-wl').value),note=document.getElementById('tt-wn').value.trim();
  if(!links.length&&!_tt.newFiles.length){alert('يجب إرفاق العمل: رابط أو ملف');return;}
  var b=document.getElementById('tt-ws');b.disabled=true;
  try{
    await _ttSaveFiles(id,'work');
    await _ttPatch(id,{status:'review',workLinks:links,submittedAt:new Date().toISOString(),submittedBy:_ttMe()},'submit',note);
    closeM();ttRender();ttHomeAlert();
  }catch(e){b.disabled=false;alert('لم تُرسل — '+(e.message||''));}
}
// «تم الإنجاز»: المسؤول يرسلها للمراجعة بضغطة، بدون مرفق إجباري. الاعتماد والإغلاق للمراجع كالسابق
async function ttFinish(id,b){
  var t=_tt.list.find(function(x){return x.id===id;});if(!t||t.assigneeId!==_ttMe()||['new','doing','fix'].indexOf(t.status)===-1)return;
  if(!confirm(L('هل أُنجزت المهمة؟ ستُرسل للمراجعة والاعتماد.','Is the task done? It will be sent for review and approval.')))return;
  if(b)b.disabled=true;
  try{await _ttPatch(id,{status:'review',submittedAt:new Date().toISOString(),submittedBy:_ttMe()},'submit');closeM();ttRender();ttHomeAlert();}
  catch(e){if(b)b.disabled=false;alert(L('لم تُرسل — ','Not sent — ')+(e.message||''));}
}
// المراجع: اعتماد، إرجاع للتعديل، ملاحظة، أو فتح من جديد
async function ttReview(id,kind){
  var n=document.getElementById('tt-rn'),note=n?n.value.trim():'';
  if((kind==='fix'||kind==='note')&&!note){alert('الملاحظة مطلوبة');if(n)n.focus();return;}
  var data=kind==='done'?{status:'done',doneAt:new Date().toISOString()}:kind==='fix'?{status:'fix',seen:false}:kind==='reopen'?{status:'fix',doneAt:'',seen:false}:{};
  try{await _ttPatch(id,data,kind==='done'?'approve':kind,note);closeM();ttRender();ttHomeAlert();}catch(e){alert('لم تُحفظ — '+(e.message||''));}
}

// ══ التنبيهات ══ المتأخر واللي ينتظرك وبطاقة الرئيسية والجرس كلها في js/inbox.js
function ttHomeAlert(){if(window.ibRefresh)ibRefresh('tt');}
function ttOpenPage(){
  if(curRole==='super'){go('pg-tt');ttInit(document.getElementById('tt-body'));}
  else supModById('team_tasks');
}
