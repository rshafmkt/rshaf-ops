// ══ تقويم الشهر: فعاليات التسوق والعروض ══
// opsCalendar/{YYYY-MM} = {events:[{id, from, to, title, kind:'event'|'offer', desc, aud}], notes, updatedAt}
// aud = {emps:[رقم البطاقة], branches:[رقم الفرع], depts:[نوع المستخدم]}: مين تظهر عنده الفعالية. بدون aud = الكل.
// emps فيها 'admin' = المدير العام. الفرع المختار = شاشة الفرع ومشرفه. التخصيص للعرض والتنبيه (المستند واحد للشهر)، مو لإخفاء بيانات سرية.
// المدير العام يضيف ويعدّل، ومعه اللي عنده قسم «تعديل التقويم» (calendar_edit). الباقين والفروع يشوفونه قراءة بس.
// التكرار الشهري: opsCalendar/0000-00 = {events:[{id, day, toDay, since:'YYYY-MM', until, title, kind, brand, desc, aud, at}]}
// المستند رقمه على شكل شهر عشان قاعدة الأمان الحالية تقبله. كل شهر تنحسب منه الفعالية وقت العرض، وما تنكتب في مستند الشهر.
var CAL_REP='0000-00';
var _cal={ym:'',doc:null,edit:false,el:null,brand:''};
// البراند (القسم 8): كل فعالية لها براند اختياري من قائمة «البراندات» (فاضي = عام لكل البراندات).
// لون البراند يطلع خط على جنب الفعالية، وفوق التقويم فلتر يعرض براند واحد (العام يظهر مع أي براند).
function calBrand(id){if(!id||id==='all')return null;var x=_listAll('brands').find(function(i){return i.id===id;});
  return x?{id:id,name:x.name,color:/^#[0-9a-fA-F]{6}$/.test(x.color||'')?x.color:'#64748B'}:null;}
function calBrandOk(e){return !_cal.brand||!e.brand||e.brand==='all'||e.brand===_cal.brand;}
function calBrandSet(v){_cal.brand=v;calRender();}
function calBrandTag(e){var b=calBrand(e.brand);return b?'<span class="ui-chip" style="background:'+b.color+';color:#fff;margin-inline-start:6px;font-size:12px;padding:1px 7px">'+esc(b.name)+'</span>':'';}
// أنواع التقويم تتدار من الإعدادات ← القوائم (js/lists.js). calKind يرجّع [الاسم، English، اللون] ويشمل المحذوف.
function calKind(k){var all=_listAll('calKinds'),x=all.find(function(i){return i.id===k;})||all[0]||LISTS.calKinds.defaults[0];
  return [x.name,x.nameEn||x.name,/^#[0-9a-fA-F]{6}$/.test(x.color||'')?x.color:'#003B72'];}
var CAL_DAYS=[['أحد','Sun'],['اثنين','Mon'],['ثلاثاء','Tue'],['أربعاء','Wed'],['خميس','Thu'],['جمعة','Fri'],['سبت','Sat']];
var CAL_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
var CAL_MONTHS_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
function calL(a,e){return (typeof L==='function')?L(a,e):a;}
function calCanEdit(){return curRole==='super'||(curRole==='supervisor'&&!!curUser&&(curUser.modules||[]).indexOf('calendar_edit')>=0);}
function calYm(d){return d.slice(0,7);}
function calShift(ym,n){var y=+ym.slice(0,4),m=+ym.slice(5,7)-1+n;y+=Math.floor(m/12);m=((m%12)+12)%12;return y+'-'+String(m+1).padStart(2,'0');}
function calDays(ym){return new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5,7),0)).getUTCDate();}
// فعالية الشهر من التكرار: يوم 29 أو 30 أو 31 في شهر أقصر = آخر يوم فيه
function calRepIn(x,ym){
  if(!x||!x.day||ym<(x.since||'')||(x.until&&ym>x.until))return null;
  var n=calDays(ym),d=function(v){return ym+'-'+String(Math.min(n,Math.max(1,+v))).padStart(2,'0');},f=d(x.day),t=x.toDay?d(x.toDay):'';
  return {id:x.id,from:f,to:t>f?t:'',title:x.title,kind:x.kind,brand:x.brand||'',desc:x.desc||'',links:x.links,photos:x.photos,aud:x.aud,at:x.at,rep:true};
}
function calWithReps(doc,rep,ym){
  return {events:((doc&&doc.events)||[]).concat(((rep&&rep.events)||[]).map(function(x){return calRepIn(x,ym);}).filter(Boolean)),notes:(doc&&doc.notes)||''};
}
// أشهر التقويم ومعها الفعاليات المتكررة
async function calMonths(yms){
  var r=await Promise.all([CAL_REP].concat(yms).map(function(m){return attDoc('opsCalendar',m);}));
  return yms.map(function(ym,i){return calWithReps(r[i+1],r[0],ym);});
}
async function calInit(el,canEdit){await loadLists();
  if(canEdit&&_isAdmUser())await brDirLoad(); // الأسماء والفروع من آخر نسخة، بدون ما يحتاج يخرج ويدخل
  _cal.el=el;_cal.edit=!!canEdit;_cal.ym=_cal.ym||calYm(opsNow().date);
  await calLoad();
}
async function calLoad(){
  _cal.el.innerHTML='<div class="load-st">'+calL('جارٍ التحميل...','Loading...')+'</div>';
  try{var r=await Promise.all([calMonths([_cal.ym]),calTasks(),window._ttLoadPeers?_ttLoadPeers():[]]);_cal.doc=r[0][0];_cal.tasks=r[1];}
  catch(e){_cal.el.innerHTML='<div class="empty-st">'+calL('تعذّر التحميل','Could not load')+'</div>';return;}
  calRender();
}
// ── الجديد لكل مستخدم: الفعالية الجديدة أو المعدّلة تطلع حمراء لين يفتحها (محفوظ على الجهاز لكل حساب) ──
function _calSeenKey(){return 'rs_calseen_'+((typeof _auth!=='undefined'&&_auth.uid)||'x');}
function _calSeen(){try{return JSON.parse(localStorage.getItem(_calSeenKey())||'{}');}catch(e){return {};}}
function calIsNew(e){return !!(e&&e.at)&&_calSeen()[e.id]!==e.at;}
function calMarkSeen(evs){var s=_calSeen(),ch=0;(evs||[]).forEach(function(e){if(e&&e.at&&s[e.id]!==e.at){s[e.id]=e.at;ch=1;}});if(ch)try{localStorage.setItem(_calSeenKey(),JSON.stringify(s));}catch(e){}return ch;}
function calSeenRow(id){var e=(_cal.doc.events||[]).find(function(x){return x.id===id;});if(calMarkSeen([e])){calRender();calHomeAlert();}}
// ── مين تظهر عنده ──
function calAud(e){var a=e&&e.aud;if(!a)return null;return ((a.emps||[]).length+(a.branches||[]).length+(a.depts||[]).length)?a:null;}
function calMyBranchIds(){
  if(curRole==='branch')return curBranch?[curBranch.id]:[];
  return ((curUser&&curUser.branches)||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,curUser);}).map(function(b){return b.branchId||b.name;});
}
// تخصني؟ (للتنبيه والعرض). المدير العام يشوف كل الفعاليات في التقويم، والتنبيه يوصله على اللي هو مختار فيها بس
function calForMe(e){
  var a=calAud(e);if(!a)return curRole!=='super';
  if(curRole==='super')return (a.emps||[]).indexOf(CAL_GM.id)>=0;
  var mine=calMyBranchIds();if(mine.length&&(a.branches||[]).indexOf(CAL_ALLBR.id)>=0)return true;
  if((a.branches||[]).some(function(id){return mine.indexOf(id)>=0;}))return true;
  if(curRole!=='supervisor'||!curUser)return false;
  return (a.emps||[]).indexOf(curUser.id)>=0||(a.depts||[]).indexOf(_ciDeptOf(curUser))>=0;
}
// اللي يعدّل التقويم يشوف كل الفعاليات عشان يديرها
function calSees(e){return _cal.edit||calForMe(e);}
// القوائم: المدير العام ومشرفين الفروع من البطاقات، والقسم الإداري من دليل الفروع (appConfig/branchDir)
var CAL_GM={id:'admin',name:'الرئيس التنفيذي'};
var CAL_ALLBR={id:'*',name:'كل الفروع (تشمل الفروع الجديدة تلقائياً)'};
function calPeople(){return [CAL_GM].concat(orgAll());}
// مين ينختار بالاسم، حسب الهيكلة (js/org.js): المدير العام يشوف مدراء الأقسام، ومدير القسم يشوف المشرفين،
// والباقين ما تطلع لهم أسماء، يختارون «الأقسام» بس. و«المدير العام» مع الأقسام عند الكل.
// null = ما له قائمة أسماء
function calPick(){
  if(curRole==='super')return orgAll().filter(function(p){return p.head;});
  if(!curUser||curUser.deptHead!==true)return null;
  var L=orgAll().filter(function(p){return p.sup&&!p.head&&p.id!==curUser.id;});
  // الدليل القديم ما فيه الدرجة لين يدخل المدير العام مرة: نرجع لقائمة مشرفين الفروع اللي فيه
  if(!L.length&&_isAdmUser())L=((_brDir&&_brDir.sups)||[]).filter(function(p){return p.id!==curUser.id;});
  return L;
}
// اختيارات محفوظة من قبل وما تطلع في قائمته: تبقى على الفعالية وما تضيع
function _calKept(a,pick){return (a.emps||[]).filter(function(id){return id!==CAL_GM.id&&!(pick||[]).some(function(p){return p.id===id;});});}
function calBranches(){
  if(!_isAdmUser())return _ciBranches();
  var seen={};return ((_brDir&&_brDir.branches)||[]).filter(function(b){if(seen[b.id])return false;seen[b.id]=1;return true;});
}
function calAudTxt(e){
  var a=calAud(e);if(!a)return '';
  var nm=function(ids,list){return (ids||[]).map(function(id){var x=list.find(function(y){return y.id===id;});return x?x.name:'';}).filter(Boolean);};
  var none=!calPick(),out=nm(a.emps,[CAL_GM]).concat(nm(a.depts,_ciDepts()),nm(a.branches,[CAL_ALLBR].concat(calBranches())),none?[]:nm(a.emps,orgAll()));
  if(none&&_calKept(a).length)out.push('أشخاص محددون');
  return out.length?out.join('، '):'أشخاص محددون';
}
function calAudTag(e){return _cal.edit&&calAud(e)?'<div class="cal-sub">تظهر عند: '+esc(calAudTxt(e))+'</div>':'';}
function _calChecks(cls,title,list,on,empty){
  var n=list.filter(function(x){return on.indexOf(x.id)>=0;}).length;
  return '<details class="cal-aud"'+(n?' open':'')+'><summary>'+title+(n?' ('+n+')':'')+'</summary>'+
    (list.length?list.map(function(x){return '<label><input type="checkbox" class="'+(x.cls||cls)+'" value="'+UI.attr(x.val||x.id)+'"'+(on.indexOf(x.id)>=0?' checked':'')+'/> '+esc(x.name)+'</label>';}).join(''):'<div class="cal-sub">'+(empty||'القائمة فارغة. تكتمل عند دخول الرئيس التنفيذي إلى النظام.')+'</div>')+'</details>';
}
function calDeptsHtml(a){
  // رقم «المدير العام» يتحفظ مع الأشخاص زي أول (ce-ae)، بس يطلع مع الأقسام
  var on=(a.depts||[]).map(function(id){return 'd:'+id;}).concat((a.emps||[]).indexOf(CAL_GM.id)>=0?['g:']:[]);
  var L=[{id:'g:',val:CAL_GM.id,name:CAL_GM.name,cls:'ce-ae'}].concat(_ciDepts().map(function(d){return {id:'d:'+d.id,val:d.id,name:d.name};}));
  return _calChecks('ce-ad','الأقسام',L,on);
}
function calPickHtml(a){
  var pick=calPick(),kept=_calKept(a,pick);
  if(!pick)return kept.length?'<div class="cal-sub mb-8" id="ce-kept" data-ids="'+UI.attr(JSON.stringify(kept))+'">ومعها '+(kept.length===1?'شخص مختار':kept.length===2?'شخصان مختاران':kept.length%100>=3&&kept.length%100<=10?kept.length+' أشخاص مختارون':kept.length%100>=11?kept.length+' شخصاً مختاراً':kept.length+' شخص مختار')+' مسبقاً، ويبقى الاختيار كما هو.</div>':'';
  var all=orgAll();
  kept=kept.map(function(id){var p=all.find(function(x){return x.id===id;});return {id:id,name:(p&&p.name||'حساب قديم')+' (مختار من قبل)'};});
  var gm=curRole==='super';
  return _calChecks('ce-ae',gm?'مدراء الأقسام':'المشرفون',pick.concat(kept),a.emps||[],gm?'لا يوجد مدير قسم محدد بعد.':'لا يوجد مشرفون بعد.')+(gm&&!pick.length?orgHeadHint():'');
}
function _calVals(cls){return [].slice.call(document.querySelectorAll('.'+cls+':checked')).map(function(x){return x.value;});}
function calAudChange(){document.getElementById('ce-audbox').style.display=document.getElementById('ce-aud').value==='some'?'':'none';}

// ── المهام في التقويم: كل واحد يشوف مهامه المفتوحة يوم تسليمها ──
// من «المهام» (مشرفين الفروع، tasks) و«مهام الفريق» (الأقسام، teamTasks). المدير العام يشوف الكل.
function _calRiyadhDay(ms){return new Date(ms+3*36e5).toISOString().slice(0,10);}
async function calTasks(){
  var out=[];
  if(curRole!=='super'&&curRole!=='supervisor')return out;
  var sup=curRole==='super',me=sup?'':curUser.id,nm=function(id){var e=(emps||[]).find(function(x){return x.id===id;});return e?e.name||'':'';};
  // الموظف الإداري كذلك: loadTasks تجيب له مهامه هو (منها الشهرية الثابتة)
  try{await loadTasks();(_tasks||[]).forEach(function(t){
      if(_taskClosed(t)||t.status==='pending_approval'||(!sup&&t.empId!==me)||(sup&&(t.needsProof||!_calCeoSees(t))))return; // إجراءات التقييم التصحيحية لها شريطها
      out.push({src:'tasks',id:t.id,title:t.title||'',date:_calRiyadhDay(_taskDue(t).due),who:nm(t.empId),mine:t.empId===me});});}catch(e){console.warn('cal tasks',e);}
  try{(await _ttFetch(_ttMe(),_ttMyDept())).forEach(function(t){
    if(t.status==='done'||t.status==='review'||!t.due||(sup&&!_calCeoSees(t)))return;
    out.push({src:'team',brand:t.brand||'',id:t.id,title:t.title||'',date:t.due.slice(0,10),who:t.assigneeName||'',by:_ttFrom(t),mine:t.assigneeId===me,soon:ttIsSoon(t)});});}catch(e){console.warn('cal team tasks',e);}
  return out;
}
// تقويم الرئيس التنفيذي: ما أسنده هو أو أُسند إليه، وما يمر بين قسمين. مهام القسم الواحد (مدير وفريقه، أو الزملاء) لا تظهر له هنا، وتبقى في «مهام الفريق»
function _calCeoSees(t){
  var by=t.createdBy,to=t.assigneeId||t.empId;if(!by||by==='super'||by==='admin'||to===CAL_GM.id)return true;
  var c=orgCard(by);if(!c)return true;
  var dp=t.dept;if(dp===undefined){var a=orgCard(to);if(!a)return true;dp=userTypeOf(a).id;} // مهام «المهام» ما فيها قسم: قسم بطاقة المسند إليه
  return userTypeOf(c).id!==dp;
}
// المهمة نفسها (العنوان واليوم والبراند) على أكثر من شخص: بطاقة واحدة، وتحتها أسماء المسند إليهم
function calGroup(list){
  var by={},out=[];
  list.forEach(function(t){
    var k=[t.src,t.date,t.brand||'',String(t.title||'').trim()].join('|'),g=by[k];
    if(!g){by[k]=g={first:t,all:[t],at:out.length};out.push(t);return;}
    g.all.push(t);out[g.at]=Object.assign({},g.first,{group:g.all});
  });
  return out;
}
function calTasksOn(d){return calGroup((_cal.tasks||[]).filter(function(t){return t.date===d&&calBrandOk(t);}));}
function calTaskRow(t){
  if(t.group)return '<details class="cal-row cal-grp"><summary><span class="cal-bar cal-tbar"'+calTaskBar(t)+'></span><span class="flex-1 minw-0"><b>'+esc(t.title)+'</b>'+calBrandTag(t)+'<div class="cal-sub">مهمة · التسليم '+calFmt(t.date)+' · '+calL(arC(t.group.length,'شخص'),t.group.length+' people')+(t.by?' · من '+esc(t.by):'')+'</div></span></summary>'+
    t.group.map(function(x){return '<div class="cal-sub cal-who" role="button" tabindex="0" data-s="'+x.src+'" data-id="'+UI.attr(x.id||'')+'" onclick="calTaskOpen(this.getAttribute(\'data-s\'),this.getAttribute(\'data-id\'))">'+esc(x.who||'')+'</div>';}).join('')+'</details>';
  return '<div class="cal-row" role="button" data-s="'+t.src+'" data-id="'+UI.attr(t.id||'')+'" onclick="calTaskOpen(this.getAttribute(\'data-s\'),this.getAttribute(\'data-id\'))"><span class="cal-bar cal-tbar"'+calTaskBar(t)+'></span><div class="flex-1 minw-0"><b>'+esc(t.title)+'</b>'+calBrandTag(t)+'<div class="cal-sub">مهمة · التسليم '+calFmt(t.date)+(t.who&&!t.mine?' · '+esc(t.who):'')+(t.by?' · من '+esc(t.by):'')+'</div></div></div>';}
// لون البراند على خط المهمة
function calTaskBar(t){var b=calBrand(t.brand);return b?' style="background:'+b.color+'"':'';}
function calTaskOpen(src,id){
  closeM();
  if(src==='team'){if(id&&window.ibOpenRef&&_ibHas('team_tasks'))return ibOpenRef('teamTasks',id);ttOpenPage();return;} // المهمة نفسها، مو القائمة كلها
  if(curRole==='super'){if(id&&window.ibOpenRef)return ibOpenRef('tasks',id);modClick('tasks');return;} // المهمة نفسها
  supModById('tasks');
}
// مين يقدر يضيف مهمة من التقويم: المدير العام لأي مشرف أو موظف، ومدير القسم لفريقه في «مهام الفريق»، والموظف الإداري لزملاء قسمه
function calTaskPeople(){
  if(curRole!=='super'&&!_ttIsMgr())return _ttCanPeer()?_tt.peers.map(function(e){return {id:e.id,name:e.name||'',src:'team',peer:true};}):[];
  var team=_ttPeople().map(function(e){return {id:e.id,name:e.name||'',src:'team'};});
  if(curRole!=='super')return team;
  var has={};team.forEach(function(x){has[x.id]=1;});
  return team.concat(supEmps().filter(function(e){return !has[e.id];}).map(function(e){return {id:e.id,name:e.name||'',src:'tasks'};}));
}
function calTaskForm(day){
  var pp=calTaskPeople();if(!pp.length){alert('لا يوجد من تُسند إليه المهمة. يجب تفعيل قسم «مهام الفريق» للموظف من بطاقته.');return;}
  var today=opsNow().date;if(!day||day<today)day=opsAddDays(today,3);
  _tt.newFiles=[]; // المرفقات بنفس أداة «مهام الفريق»
  showM('<div class="shtitle">مهمة جديدة</div>'+
    '<label class="flbl">العنوان</label><input class="finp" id="ck-t" maxlength="140" placeholder="مثال: تجهيز استاند العرض"/>'+
    // البراند لمهام الفريق بس. مهام مشرفين الفروع ما فيها براند
    (pp.some(function(x){return x.src==='team';})?'<label class="flbl" for="ck-b">'+L('البراند','Brand')+(pp.some(function(x){return x.src!=='team';})?L(' (لمهام الأقسام)',' (department tasks)'):'')+'</label><select class="finp" id="ck-b"><option value="">'+L('عام (كل البراندات)','General (all brands)')+'</option>'+
      listItems('brands').filter(function(x){return x.id!=='all';}).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(_cal.brand===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>':'')+
    '<label class="flbl">موعد التسليم</label><input type="date" class="finp" id="ck-d" min="'+today+'" value="'+day+'"/>'+
    '<label class="flbl">المسند إليهم (يمكن اختيار أكثر من شخص، ولكل منهم مهمة)</label><div class="cal-aud open">'+pp.map(function(x){return '<label><input type="checkbox" class="ck-p" value="'+UI.attr(x.id)+'"/> '+esc(x.name)+'</label>';}).join('')+'</div>'+
    '<label class="flbl">التفاصيل (اختياري)</label><textarea class="finp" id="ck-x" rows="3"></textarea>'+
    '<label class="flbl">رابط درايف أو أي رابط (اختياري، كل رابط في سطر)</label><textarea class="finp" id="ck-l" rows="2" dir="ltr" placeholder="https://drive.google.com/..."></textarea>'+
    _ttFilePickHtml()+
    '<div class="cal-sub mb-8">تظهر في تقويم كل شخص محدد، ويصله تنبيه في الرئيسية قبلها بيومين.'+(pp[0].peer?' وتظهر لمدير القسم مع اسمك.':'')+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="ck-ok" onclick="calTaskSave()">حفظ</button></div>');
}
async function calTaskSave(){
  var t=document.getElementById('ck-t').value.trim(),d=document.getElementById('ck-d').value,x=document.getElementById('ck-x').value.trim(),ids=_calVals('ck-p'),today=opsNow().date,links=_taskParseLinks(document.getElementById('ck-l').value).slice(0,10),brand=(document.getElementById('ck-b')||{}).value||'';
  if(!t){alert('العنوان مطلوب');return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){alert(L('موعد التسليم مطلوب','A due date is required'));return;}
  if(d<today){alert(L('انتهى موعد التسليم. الرجاء اختيار اليوم أو تاريخ لاحق','That date has passed. Please choose today or later'));return;}
  if(!ids.length){alert('يجب اختيار شخص واحد على الأقل');return;}
  var pp=calTaskPeople().filter(function(p){return ids.indexOf(p.id)>=0;}),b=document.getElementById('ck-ok'),left=[],noFile=[],files=_tt.newFiles.slice();
  // مدة مهام مشرفي الفروع بالأيام وأقلها يوم (js/tasks.js والقواعد)، فما تنحفظ لنفس اليوم
  if(d===today&&pp.some(function(p){return p.src!=='team';})){alert(L('مهام مشرفي الفروع تبدأ مدتها من يوم واحد. الرجاء اختيار الغد أو تاريخ لاحق لهم: ','Branch supervisor tasks need at least one day. Please choose tomorrow or later for: ')+pp.filter(function(p){return p.src!=='team';}).map(function(p){return p.name;}).join('، '));return;}
  b.disabled=true;
  var days=Math.round((Date.parse(d)-Date.parse(today))/864e5);
  for(var i=0;i<pp.length;i++){var p=pp[i],now=new Date().toISOString();
    try{
      if(p.src==='team'){
        var e=(emps||[]).find(function(y){return y.id===p.id;});
        var tid=_ttNewId();
        await fbUp('teamTasks',tid,{title:t,brand:brand,assigneeId:p.id,assigneeName:p.name,dept:p.peer?_ttMyDept():userTypeOf(e).id,due:d+(d===today?'T23:59':'T17:00'),details:x,links:links,updatedAt:now,status:'new',seen:false,createdBy:_ttMe(),createdByName:_ttMeName(),createdAt:now,log:[_ttLog('create')]});
        if(files.length)try{_tt.newFiles=files.slice();await _ttSaveFiles(tid,'brief');}catch(fe){noFile.push(p.name);console.warn('cal task files',fe);}
      }else{
        var data={empId:p.id,title:t,description:x,links:links,deadlineDays:days,importance:0,status:'pending',createdAt:now,date:bizDate(),createdBy:'admin'};
        var res=await fbAdd('tasks',data);data.id=res&&res.name?res.name.split('/').pop():'t'+Date.now();if(_tasksLoaded)_tasks.push(data);
        if(files.length)try{_tAtt=files.slice();var att=await _taskUploadAtt(data.id);await fbUp('tasks',data.id,{attachments:att});data.attachments=att;}catch(fe2){noFile.push(p.name);console.warn('cal task files',fe2);}
      }
    }catch(err){left.push(p);console.warn('cal task',err);}
  }
  _tt.newFiles=left.length?files:[]; // حفظ الملفات يفضّي القائمة، ونرجّعها لو فيه إعادة
  if(noFile.length)alert('تم حفظ المهمة، ولم يُرفع الملف عند: '+noFile.join('، ')+'. يمكن إضافته من المهمة نفسها.');
  fbInvalidate('teamTasks');_cal.tasks=await calTasks();calRender();
  if(left.length){ // نخلي اللي ما انحفظت لهم بس، عشان الإعادة ما تكرر المهمة عند الباقين
    document.querySelectorAll('.ck-p').forEach(function(c){c.checked=left.some(function(p){return p.id===c.value;});});b.disabled=false;
    alert('لم تُحفظ المهمة عند: '+left.map(function(p){return p.name;}).join('، ')+'. الرجاء الضغط على حفظ مرة أخرى.');return;}
  closeM();
}
function calMove(n){_cal.ym=calShift(_cal.ym,n);calLoad();}
function calEventsOn(d){return (_cal.doc.events||[]).filter(function(e){return e.from<=d&&(e.to||e.from)>=d&&calBrandOk(e)&&calSees(e);});}
function calRender(){
  var ym=_cal.ym,y=+ym.slice(0,4),m=+ym.slice(5,7),first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),days=new Date(Date.UTC(y,m,0)).getUTCDate();
  var today=opsNow().date,en=(typeof rsEn==='function')&&rsEn();
  var h='<div class="cal-nav"><button onclick="calMove(-1)" aria-label="'+calL('الشهر السابق','Previous month')+'">›</button><b>'+(en?CAL_MONTHS_EN[m-1]:CAL_MONTHS[m-1])+' '+y+'</b><button onclick="calMove(1)" aria-label="'+calL('الشهر القادم','Next month')+'">‹</button></div>';
  var brs=listItems('brands').filter(function(b){return b.id!=='all';});
  if(brs.length)h+='<select class="finp" style="margin:6px 0 4px" onchange="calBrandSet(this.value)" aria-label="'+calL('البراند','Brand')+'"><option value="">'+calL('كل البراندات','All brands')+'</option>'+
    brs.map(function(b){return '<option value="'+UI.attr(b.id)+'"'+(_cal.brand===b.id?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>';
  h+='<div class="cal-legend">'+listItems('calKinds').map(function(x){var k=calKind(x.id);return '<span><i style="background:'+k[2]+'"></i>'+esc(en?k[1]:k[0])+'</span>';}).join('')+'</div>';
  // ألوان البراندات الموجودة في الشهر: خط اللون على جنب الفعالية أو المهمة
  var used=_listAll('brands').filter(function(b){return b.id!=='all'&&((_cal.tasks||[]).some(function(t){return t.brand===b.id&&calYm(t.date)===ym;})||(_cal.doc.events||[]).some(function(e){return e.brand===b.id&&calSees(e);}));});
  if(used.length)h+='<div class="cal-legend cal-blegend"><b>'+calL('لون البراند:','Brand color:')+'</b>'+used.map(function(x){var b=calBrand(x.id);return '<span><i style="background:'+b.color+'"></i>'+esc(b.name)+'</span>';}).join('')+'</div>';
  h+='<div class="cal-grid">'+CAL_DAYS.map(function(d){return '<div class="cal-dh">'+(en?d[1]:d[0])+'</div>';}).join('');
  for(var i=0;i<first;i++)h+='<div class="cal-c empty"></div>';
  for(var d=1;d<=days;d++){
    var ds=ym+'-'+String(d).padStart(2,'0'),evs=calEventsOn(ds),tks=calTasksOn(ds),room=Math.max(0,2-evs.length);
    h+='<div class="cal-c'+(ds===today?' today':'')+(evs.length||tks.length?' has':'')+(evs.some(calIsNew)?' unseen':'')+'" data-d="'+ds+'" onclick="calDay(this.getAttribute(\'data-d\'))" role="button" tabindex="0"><span class="cal-n">'+d+'</span>'+(ds===today?'<span class="cal-today">'+calL('اليوم','Today')+'</span>':'')+
      evs.slice(0,2).map(function(e){var b=calBrand(e.brand);return '<span class="cal-ev" style="background:'+calKind(e.kind)[2]+(b?';border-inline-start:4px solid '+b.color:'')+'">'+esc(e.title)+'</span>';}).join('')+
      tks.slice(0,room).map(function(t){var b=calBrand(t.brand);return '<span class="cal-ev cal-tk"'+(b?' style="border:1px solid '+b.color+';border-inline-start-width:5px"':'')+'>'+esc(t.title)+'</span>';}).join('')+
      (evs.length+tks.length>2?'<span class="cal-more">+'+(evs.length+tks.length-2)+'</span>':'')+'</div>';
  }
  h+='</div>';
  // المكتوبات تحت الجدول
  var list=(_cal.doc.events||[]).filter(function(e){return calBrandOk(e)&&calSees(e);}).sort(function(a,b){return a.from.localeCompare(b.from);});
  h+='<div class="mt-16 sechd">'+calL('فعاليات وعروض الشهر','This month\'s events and offers')+'</div>';
  h+=list.length?list.map(function(e){var k=calKind(e.kind);
    return '<div class="cal-row'+(calIsNew(e)?' unseen':'')+'" data-id="'+esc(e.id)+'" onclick="calSeenRow(this.getAttribute(\'data-id\'))"><span class="cal-bar" style="background:'+k[2]+'"></span><div class="flex-1 minw-0"><b>'+(calIsNew(e)?'<span class="cal-new">'+calL('جديد','New')+'</span>':'')+esc(e.title)+'</b>'+calBrandTag(e)+'<div class="cal-sub">'+esc(en?k[1]:k[0])+' · '+calRange(e)+calRepTag(e)+'</div>'+calAudTag(e)+(e.desc?'<div class="cal-desc">'+esc(e.desc)+'</div>':'')+calExtra(e)+'</div>'+
      (_cal.edit?'<button class="cal-edit" data-id="'+esc(e.id)+'" onclick="calEdit(this.getAttribute(\'data-id\'))">تعديل</button>':'')+'</div>';}).join('')
    :'<div class="p-14 empty-st">'+calL('لا توجد فعاليات أو عروض لهذا الشهر','No events or offers this month')+'</div>';
  var mt=calGroup((_cal.tasks||[]).filter(function(t){return calYm(t.date)===ym&&calBrandOk(t);}).sort(function(a,b){return a.date.localeCompare(b.date);}));
  if(mt.length)h+='<div class="mt-16 sechd">'+(curRole==='super'||_ttIsMgr()?'مهام الشهر المفتوحة':'مهامي هذا الشهر')+'</div>'+mt.map(calTaskRow).join('');
  if(_cal.edit||_cal.doc.notes)h+='<div class="sechd">'+calL('ملاحظات الشهر','Month notes')+'</div>';
  if(_cal.edit)h+='<textarea class="finp" id="cal-notes" rows="4" placeholder="مثال: كل العروض تبدأ 12 ظهراً، ويُكتب الكود على الفاتورة">'+esc(_cal.doc.notes||'')+'</textarea><button class="w-100p mb-10 fok" id="cal-nsave" onclick="calSaveNotes()">حفظ الملاحظات</button>';
  else if(_cal.doc.notes)h+='<div class="card cal-notes">'+esc(_cal.doc.notes)+'</div>';
  if(_cal.edit)h+='<button onclick="calEdit(\'\')" class="cal-add">+ فعالية أو عرض</button>';
  if(calTaskPeople().length)h+='<button onclick="calTaskForm()" class="cal-add cal-add2">+ مهمة</button>';
  _cal.el.innerHTML=h;
}
// الروابط والصور تحت الفعالية. الصور في calPhotos، وتنحمّل لما ينضغط الزر بس
function calExtra(e){
  var L=(e.links||[]).filter(function(u){return /^https?:\/\//i.test(u);}),n=(e.photos||[]).length;
  return (L.length?'<div class="d-flex fd-column gap-5 mt-4">'+L.map(function(u){return '<a href="'+UI.attr(u)+'" target="_blank" rel="noopener" dir="ltr" onclick="event.stopPropagation()" class="fs-12 c-brand" style="overflow-wrap:anywhere">'+esc(u)+'</a>';}).join('')+'</div>':'')+
    (n?'<button type="button" class="ui-btn ui-soft ui-sm mt-4" data-p="'+UI.attr(e.photos.join(','))+'" onclick="event.stopPropagation();calPhotosShow(this)">'+ic('camera')+calL('الصور','Photos')+' ('+n+')</button>':'');
}
async function calPhotosShow(b){
  var ids=b.getAttribute('data-p').split(',');b.disabled=true;
  var ps=await Promise.all(ids.map(function(id){return attDoc('calPhotos',id).then(function(d){return fileData('calPhotos',d);}).catch(function(){return '';});}));
  var box=document.createElement('div');box.className='d-flex wrap-wrap gap-8 mt-8';
  box.innerHTML=ps.map(function(d){return /^data:image\/(?!svg)/.test(d)?'<img src="'+UI.attr(d)+'" alt="" onclick="event.stopPropagation();_reqViewPhoto(this)" class="w-78 h-78 fit-cover r-9 bd-1-solid-border cur-pointer"/>':'';}).join('')||'<span class="fs-12 c-bad">'+calL('تعذّر تحميل الصور','Could not load photos')+'</span>';
  b.replaceWith(box);
}
function calPhShow(){var b=document.getElementById('ce-old');if(b)b.innerHTML=_cal.photos.map(function(id,i){return '<span class="fs-12 bg-surface-2 p-6-10 r-8">'+ic('camera')+'صورة '+(i+1)+' <button type="button" data-i="'+i+'" onclick="_cal.photos.splice(+this.getAttribute(\'data-i\'),1);calPhShow()" class="bd-none c-bad cur-pointer" style="background:none" aria-label="حذف الصورة">✕</button></span>';}).join('');}
function calFmt(d){var p=d.split('-');return (+p[2])+'/'+(+p[1]);}
function calRepTag(e){return e.rep?' · '+calL('كل شهر','Monthly'):'';}
function calRange(e){return (!e.to||e.to===e.from)?calFmt(e.from):calFmt(e.from)+' – '+calFmt(e.to);}
function calDay(ds){
  var evs=calEventsOn(ds),tks=calTasksOn(ds),canT=calTaskPeople().length>0,en=(typeof rsEn==='function')&&rsEn();
  if(calMarkSeen(evs)){calRender();calHomeAlert();}
  if(!_cal.edit&&document.getElementById('cal-m'))return; // داخل نافذة الفرع: القائمة تحت الجدول تكفي
  if(!evs.length&&!tks.length&&!_cal.edit&&!canT)return;
  if(!evs.length&&!tks.length&&!canT){calEdit('',ds);return;}
  var h='<div class="shtitle">'+calFmt(ds)+'</div>'+evs.map(function(e){var k=calKind(e.kind);
    return '<div class="cal-row"><span class="cal-bar" style="background:'+k[2]+'"></span><div class="flex-1"><b>'+esc(e.title)+'</b>'+calBrandTag(e)+'<div class="cal-sub">'+esc(en?k[1]:k[0])+' · '+calRange(e)+calRepTag(e)+'</div>'+calAudTag(e)+(e.desc?'<div class="cal-desc">'+esc(e.desc)+'</div>':'')+calExtra(e)+'</div>'+
      (_cal.edit?'<button class="cal-edit" data-id="'+esc(e.id)+'" onclick="calEdit(this.getAttribute(\'data-id\'))">تعديل</button>':'')+'</div>';}).join('')+tks.map(calTaskRow).join('');
  if(canT)h+='<button class="cal-add cal-add2" data-d="'+ds+'" onclick="calTaskForm(this.getAttribute(\'data-d\'))">+ مهمة</button>';
  h+='<div class="fbrow">'+(_cal.edit?'<button class="fcancel" data-d="'+ds+'" onclick="calEdit(\'\',this.getAttribute(\'data-d\'))">+ فعالية</button>':'')+'<button class="fok" onclick="closeM()">'+calL('إغلاق','Close')+'</button></div>';
  showM(h);
}
var _calNewPhotos=[];
function calEdit(id,day){
  if(!_cal.edit)return;
  var e=(_cal.doc.events||[]).find(function(x){return x.id===id;})||{from:day||_cal.ym+'-01',to:'',kind:'event',title:'',desc:'',brand:_cal.brand||''},a=calAud(e)||{};
  _calNewPhotos=[];window._calNewPhotos=_calNewPhotos;_cal.photos=(e.photos||[]).slice();
  showM('<div class="shtitle">'+(id?'تعديل':'إضافة')+' فعالية أو عرض</div>'+
    '<label class="flbl">النوع</label><select class="finp" id="ce-k">'+listItemsFor('calKinds',function(x){return x.id===e.kind;}).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(e.kind===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">البراند</label><select class="finp" id="ce-b"><option value="">عام (كل البراندات)</option>'+listItemsFor('brands',function(x){return x.id===e.brand;}).filter(function(x){return x.id!=='all';}).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(e.brand===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">العنوان</label><input class="finp" id="ce-t" value="'+esc(e.title)+'" placeholder="مثال: الجمعة البيضاء"/>'+
    '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr gap-8"><div><label class="flbl">من</label><input type="date" class="finp" id="ce-f" value="'+esc(e.from)+'"/></div><div><label class="flbl">إلى (اختياري)</label><input type="date" class="finp" id="ce-to" value="'+esc(e.to||'')+'"/></div></div>'+
    // النوع ما يتغيّر بعد الحفظ: مرة وحدة تبقى في شهرها، والمتكررة لها قالبها
    '<label class="flbl">التكرار</label><select class="finp" id="ce-r"'+(id?' disabled':'')+'><option value="">مرة واحدة</option><option value="m"'+(e.rep?' selected':'')+'>كل شهر في اليوم نفسه</option></select>'+
    '<div class="cal-sub mb-8">'+(e.rep?'يُطبّق التعديل على كل الأشهر. ':'')+'في التكرار: يوم 31 (أو 30 أو 29) يصبح آخر يوم في الشهر الأقصر.</div>'+
    '<label class="flbl">التفاصيل (اختياري)</label><textarea class="finp" id="ce-d" rows="3" placeholder="الخصم، الكود، المنتجات، الفروع">'+esc(e.desc||'')+'</textarea>'+
    '<label class="flbl" for="ce-l">روابط (اختياري، كل رابط في سطر)</label><textarea class="finp" id="ce-l" rows="2" dir="ltr" placeholder="https://...">'+esc((e.links||[]).join('\n'))+'</textarea>'+
    _reqPhotoInput('_calNewPhotos','ce-ph').replace('حتى 4','اختياري، حتى 4')+'<div id="ce-old" class="d-flex wrap-wrap gap-8 mb-11"></div>'+
    '<label class="flbl">تظهر عند</label><select class="finp" id="ce-aud" onchange="calAudChange()"><option value="all">الكل (كل المشرفين والأقسام والفروع)</option><option value="some"'+(calAud(e)?' selected':'')+'>أشخاص محددون</option></select>'+
    '<div id="ce-audbox"'+(calAud(e)?'':' style="display:none"')+'>'+
      _calChecks('ce-ab','الفروع (شاشة الفرع ومشرفه)',[CAL_ALLBR].concat(calBranches()),a.branches||[])+
      calDeptsHtml(a)+calPickHtml(a)+'</div>'+
    '<div class="cal-sub mb-8">يصل تنبيه في الرئيسية قبل الفعالية بيومين لمن تظهر عندهم.</div>'+
    '<div class="fbrow">'+(id?'<button class="c-bad fcancel" data-id="'+esc(id)+'" onclick="calDel(this.getAttribute(\'data-id\'))">'+(e.rep?'إيقاف التكرار':'حذف')+'</button>':'<button class="fcancel" onclick="closeM()">إلغاء</button>')+
    '<button class="fok" id="fok" data-id="'+esc(id||'')+'" onclick="calSave(this.getAttribute(\'data-id\'))">حفظ</button></div>');
  calPhShow();
}
// أكثر من شخص يعدّل التقويم: نقرا الشهر من القاعدة قبل الحفظ ونغيّر الفعالية المقصودة بس، عشان ما تنمسح إضافة غيره
async function calPutEvents(change,rep){
  var ym=_cal.ym,id=rep?CAL_REP:ym,r=await Promise.all([attDoc('opsCalendar',id),attDoc('opsCalendar',rep?ym:CAL_REP)]),d=r[0]||{events:[],notes:''};
  d.events=change(d.events||[]);
  await fbUp('opsCalendar',id,{events:d.events,updatedAt:new Date().toISOString()});
  if(_cal.ym===ym)_cal.doc=rep?calWithReps(r[1],d,ym):calWithReps(d,r[1],ym);
}
async function calSave(id){
  var t=document.getElementById('ce-t').value.trim(),f=document.getElementById('ce-f').value,to=document.getElementById('ce-to').value;
  if(!t){alert('العنوان مطلوب');return;}if(!/^\d{4}-\d{2}-\d{2}$/.test(f)){alert('تاريخ البداية مطلوب');return;}
  if(to&&to<f){alert('تاريخ النهاية قبل البداية');return;}
  if(calYm(f)!==_cal.ym){alert('يجب أن يكون التاريخ في الشهر المعروض. وللشهر الآخر تُضاف من صفحته.');return;}
  var rep=document.getElementById('ce-r').value==='m';
  if(rep&&to&&calYm(to)!==calYm(f)){alert('يجب أن تبدأ الفعالية المتكررة وتنتهي في الشهر نفسه');return;}
  var ev={id:id||('e'+Date.now().toString(36)),from:f,to:to&&to!==f?to:'',kind:document.getElementById('ce-k').value,title:t,brand:(document.getElementById('ce-b')||{}).value||'',desc:document.getElementById('ce-d').value.trim(),at:new Date().toISOString()};
  if(document.getElementById('ce-aud').value==='some'){
    var kp=document.getElementById('ce-kept');
    ev.aud={emps:_calVals('ce-ae').concat(kp?JSON.parse(kp.getAttribute('data-ids')):[]),branches:_calVals('ce-ab'),depts:_calVals('ce-ad')};
    if(!calAud(ev)){alert('الرجاء تحديد من تظهر له الفعالية، أو «الكل»');return;}
  }
  var lk=_taskParseLinks(document.getElementById('ce-l').value).slice(0,10);if(lk.length)ev.links=lk;
  if(_cal.photos.length+_calNewPhotos.length>4){alert('الحد 4 صور للفعالية');return;}
  calMarkSeen([ev]); // اللي كتبها ما تطلع له جديدة
  document.getElementById('fok').disabled=true;
  try{
    var ph=_cal.photos.slice(),me=curRole==='super'?'admin':curUser.id;
    for(var i=0;i<_calNewPhotos.length;i++){var pr={ev:ev.id,by:me};ph.push((await fileAdd('calPhotos',Object.assign({at:ev.at},pr),_calNewPhotos[i],pr)).id);}
    if(ph.length)ev.photos=ph;
    var was=((_cal.doc.events||[]).find(function(x){return x.id===ev.id;})||{}).photos||[];
    await calPutEvents(function(l){
    var old=l.find(function(x){return x.id===ev.id;});
    return l.filter(function(x){return x.id!==ev.id;}).concat([rep?calRepOf(ev,old):ev]);},rep);calPhDel(was.filter(function(p){return ph.indexOf(p)<0;}));closeM();calRender();}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}
async function calPhDel(ids){for(var i=0;i<(ids||[]).length;i++)try{var d=await attDoc('calPhotos',ids[i]);if(d)await fileDelParts('calPhotos',d);await fbDel('calPhotos',ids[i]);}catch(e){console.warn('cal photo',e);}}
// قالب التكرار من نموذج الفعالية. اليوم اللي انقص لأن الشهر قصير (31 ظهر 28) يرجع لأصله لو ما غيّره المستخدم
function calRepOf(ev,old){
  var ym=calYm(ev.from),was=old&&calRepIn(old,ym),x={id:ev.id,title:ev.title,kind:ev.kind,brand:ev.brand,desc:ev.desc,at:ev.at};
  x.day=was&&was.from===ev.from?old.day:+ev.from.slice(8,10);
  x.toDay=!ev.to?0:was&&was.to===ev.to?old.toDay:+ev.to.slice(8,10);
  x.since=(old&&old.since)||ym;if(old&&old.until)x.until=old.until;if(ev.aud)x.aud=ev.aud;if(ev.links)x.links=ev.links;if(ev.photos)x.photos=ev.photos;
  return x;
}
async function calDel(id){
  var e=(_cal.doc.events||[]).find(function(x){return x.id===id;})||{};
  if(e.rep){ // الأشهر اللي قبل تبقى زي ما هي
    if(!confirm('إيقاف التكرار من شهر '+CAL_MONTHS[+_cal.ym.slice(5,7)-1]+' وبعده؟'))return;
    var end=calShift(_cal.ym,-1);
    try{await calPutEvents(function(l){return l.map(function(x){if(x.id!==id)return x;if(end<x.since)return null;x.until=end;return x;}).filter(Boolean);},true);closeM();calRender();}catch(er){alert('تعذّر: '+(er&&er.message||''));}
    return;
  }
  if(!confirm('حذف من التقويم؟'))return;
  try{await calPutEvents(function(l){return l.filter(function(x){return x.id!==id;});});calPhDel(e.photos);closeM();calRender();}catch(e){alert('تعذّر: '+(e&&e.message||''));}
}
async function calSaveNotes(){
  var b=document.getElementById('cal-nsave');b.disabled=true;
  try{var nt=document.getElementById('cal-notes').value.trim();await fbUp('opsCalendar',_cal.ym,{notes:nt,updatedAt:new Date().toISOString()});_cal.doc.notes=nt;b.textContent='تم الحفظ ✓';setTimeout(function(){b.textContent='حفظ الملاحظات';b.disabled=false;},1500);}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));b.disabled=false;}
}
// الفرع يفتحه من صفحته (قراءة بس)
function calOpenBranch(){showM('<div class="shtitle">'+calL('تقويم الشهر','Monthly calendar')+'</div><div id="cal-m"></div><div class="fbrow"><button class="fok" onclick="closeM()">'+calL('إغلاق','Close')+'</button></div>');calInit(document.getElementById('cal-m'),false);}

// ── تنبيه في الرئيسية: جديد في التقويم + فعالية تبدأ خلال يومين ──
function calOpenAny(){
  if(curRole==='branch'){calOpenBranch();return;}
  if(curRole==='super'){modClick('calendar');return;}
  onSupModClick('calendar',calL('تقويم الشهر','Monthly calendar'));
}
// اللي يخص المستخدم الحالي: فعاليات جديدة ما فتحها، والفعاليات والمهام اللي باقي عليها يومين أو أقل.
// {fresh:[فعالية], coming:[{date,title,type:'event'|'task',src}]} — مصدر واحد لأي مكان يعرض التنبيه.
async function calReminders(){
  var today=opsNow().date,soon=opsAddDays(today,2),yms=[calYm(today)];if(calYm(soon)!==yms[0])yms.push(calYm(soon));
  var r=await Promise.all([calMonths(yms),curRole==='supervisor'?calTasks():[]]);
  var evs=[];r[0].forEach(function(d){evs=evs.concat(d.events);});evs=evs.filter(calForMe);
  var inR=function(d){return d>=today&&d<=soon;};
  // مهام الفريق اللي باقي عليها أقل من 24 ساعة يعرضها شريط «مهام الفريق»
  var coming=evs.filter(function(e){return inR(e.from);}).map(function(e){return {date:e.from,title:e.title,type:'event'};})
    .concat(r[1].filter(function(t){return t.mine&&!t.soon&&inR(t.date);}).map(function(t){return {date:t.date,title:t.title,type:'task',src:t.src};}));
  var ids={};
  // الرئيس التنفيذي لا يحتاج تنبيه «جديد غير مقروء» (الشريط والجرس)
  return {fresh:curRole==='super'?[]:evs.filter(function(e){if(!calIsNew(e)||ids[e.id])return false;ids[e.id]=1;return true;}),coming:coming.sort(function(a,b){return a.date.localeCompare(b.date);})};
}
async function calHomeAlert(){
  var host=curRole==='branch'?document.getElementById('br-body'):curRole==='super'?document.getElementById('mgrid'):document.getElementById('sup-body');
  if(!host||!host.parentNode)return;
  try{
    var role=curRole,usr=curUser&&curUser.id,today=opsNow().date,rm=await calReminders(),fresh=rm.fresh,coming=rm.coming;
    if(role!==curRole||usr!==(curUser&&curUser.id)||!host.parentNode)return; // تبدّل الحساب وقت الانتظار
    var old=document.getElementById('cal-alert'); // بعد الانتظار: طلبين مع بعض ما يضيفون شريطين
    if(old&&old.parentNode!==host.parentNode){old.remove();old=null;} // باقي من صفحة حساب ثاني
    var el=old||document.createElement('div');el.id='cal-alert';
    if(!fresh.length&&!coming.length){if(old)old.remove();return;}
    var when=function(e){return e.date===today?calL('اليوم','Today'):e.date===opsAddDays(today,1)?calL('غداً','Tomorrow'):calL('بعد يومين','In 2 days');};
    el.className='cal-alert';el.setAttribute('role','button');el.onclick=calOpenAny;
    el.innerHTML='<b>'+(window.rsIcon?rsIcon('calendar',18):'')+calL('تقويم الشهر','Monthly calendar')+'</b>'+
      (fresh.length?'<div>'+calL('جديد غير مقروء: ','New, not opened yet: ')+fresh.length+'</div>':'')+
      coming.map(function(e){return '<div>'+when(e)+': '+(e.type==='task'?'مهمة «'+esc(e.title)+'»':esc(e.title))+'</div>';}).join('');
    if(!old)host.parentNode.insertBefore(el,host);
  }catch(e){}
}
