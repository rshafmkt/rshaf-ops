// ══ الأدوار: صلاحيات تنكتب مرة وحدة، وكل موظف ينربط بدوره ══
// appLists/main.userRoles = [{id, name, mods:[...], view:[...], deleted?}]، وبطاقة الموظف فيها roleId.
// لكل قسم درجتين: «اطلاع وتعديل» (في mods بس)، أو «اطلاع فقط» (في mods وفي view). واللي مو في mods ما يطلع أبداً.
// الصلاحية الفعلية تبقى في بطاقة الموظف (modules و viewMods)، لأن قواعد الحماية تقرا منها. الدور يكتبها عند المربوطين فيه:
//   - تعديل الدور ينقل الأقسام اللي تغيّرت بس، فاللي له شي خاص فيه يبقى له.
//   - الكتابة كلها عملية وحدة (commit): يا تمشي عند الكل أو ما يتغير شي.
//   - فك الربط أو حذف الدور ما يغيّر صلاحيات أحد.
//   - modSet: أول ما ينربط الموظف، أقسامه تصير المكتوبة بالضبط (مشرف الفروع كانت تطلع له أقسام ثابتة حتى لو ما اختارها أحد، acFix).
// المدير العام بس يكتب الأدوار والربط (firestore.rules). roleId لحاله ما يعطي أي صلاحية.
// RL_VIEW: «اطلاع فقط» والأقسام الأساسية بمحتواها. شغّالة من نسخة 79 وقواعدها canMod و sections منشورة 28 ديسمبر 2026، لأن الإخفاء من الشاشة لحاله ما يكفي.
var RL_VIEW=true;
var RL={id:'',m:{},on:{},same:{},busy:false};
// أسماء جاهزة من الهيكل الإداري: بدون صلاحيات، وما ينكتب منها شي إلا لو المدير فتحها وحفظ
var RL_READY=['مدير التشغيل','مشرف فروع','مشرف المعمل','مساعد مشرف المعمل','مسؤول الجودة','مدير مطعم','مدير التسويق','نائب مدير التسويق','أخصائي تسويق','تسويق وخدمة عملاء','مسؤول المبيعات','محاسب','أمين الصندوق','مسؤول المشتريات','أمين المستودع','موارد بشرية'];
// أقسام لها درجة وحدة: v = عرض من أصلها (القواعد ما تسمح لأحد غير المدير العام يكتب فيها)، e = هي نفسها إذن تعديل، n = بياناتها برا النظام فما نقدر نفصلها
var AC_ONE={whatsapp:'v',issues:'v',sales_target:'v',bonus:'v',monthly_review:'v',budget:'v',mkt_dash:'v',inv_reports:'v',manual:'v',calendar_edit:'e',push_try:'e',advertisers:'n'};
// أزرار التعديل في كل قسم: تختفي عن اللي له «اطلاع فقط». الحماية نفسها في القواعد، وهذا عشان ما يضغط زر ما يشتغل
var AC_ACT={complaints:['cmForm','cmSave','cmSet','cmResolveForm'],circulars:['ciForm','ciSave','ciArchive','ciRemind'],equipment:['eqForm','eqMaintForm','eqMoveForm','eqxForm'],team_tasks:['ttEdit','ttDelete','ttReview','ttStart','ttSubmit','ttSubmitForm'],
  purchasing_mgr:['purQuoteForm','purRecvForm','purSet','suplForm'],housing:['_housingBtn','saveHousingEval'],warehouse:['openWarehouseEval','saveWarehouseEval'],income:['incDecide','incApproveMatched'],daily:['openNewSupReportMod','saveSupReport'],
  visits:['adjVisit','saveSupVisitCounts','delSupVisit','openExemptRequestFn','handleBranchClick'],emp_rating:['_openEvalSub','saveEvalForm'],branch_rate:['_branchEvalBtn','saveBranchEvalForm'],lab:['openLabEval','_openEvalSub','saveLabEval'],
  branch_ops:['bxFaultToReq','bxFaultClose','bxWasteReg','bxWasteReject','bxSweetsSt'],tasks:['supConfirmTask','tfSet','tfProofForm','tfReasonForm','tfApprove'],employees:['supEditSub'],att_all:['sdForm']};
// two = درجتين، r = قسم أساسي قبل نشر القواعد: اطلاع بس، والمحتوى يكتبه المدير العام
function acMode(m){return AC_ONE[m]||(RL_VIEW?'two':/^x_/.test(m)?'r':'e');}
function acRo(m){return curRole==='supervisor'&&!!curUser&&(curUser.viewMods||[]).indexOf(m)>=0;}
// الأقسام اللي تطلع لمشرف الفروع والجودة من نوعه، بدون ما يختارها أحد. توقف أول ما ينربط بدور (modSet)
function acFix(e){if(!e||e.modSet)return [];var t=supType(e);return t==='admin'?[]:t==='quality'?['emp_rating','branch_rate','visits','monthly_review']:['visits','daily','tasks','monthly_review','sales_target','equipment'].concat(e.bonusSet?[]:['bonus']);}
// درجة كل قسم: {id: 'rw' | 'ro'}. القسم الأساسي (x_) عند اللي ما انكتبت درجاته أبداً (بدون viewMods) = اطلاع، زي ما كان قبل
function acMap(mods,view){var o={};(mods||[]).forEach(function(m){o[m]=(view||[]).indexOf(m)>=0||(!view&&/^x_/.test(m))?'ro':'rw';});return o;}
function acOf(e){return acMap((e.modules||[]).concat(acFix(e)),e.viewMods);}
function acLabel(m,l){return acMode(m)==='v'||l==='ro'?'اطلاع فقط':'اطلاع وتعديل';}
// شريط «اطلاع فقط» فوق القسم، وإخفاء أزرار التعديل. تناديها uxPage بعد كل انتقال
function acPage(){
  var ro=curRole==='supervisor'&&curUser?(curUser.viewMods||[]):[],id=UX.cur==='q_emp'?'emp_rating':UX.cur==='q_branch'?'branch_rate':UX.cur,on=ro.indexOf(id)>=0,s=document.getElementById('ac-css'),old=document.getElementById('ac-bar');if(old)old.remove();
  if(!s){s=document.createElement('style');s.id='ac-css';document.head.appendChild(s);}
  s.textContent=on&&AC_ACT[id]?AC_ACT[id].map(function(f){return 'body [onclick*="'+f+'("]';}).join(',')+'{display:none!important}':'';
  var b=on&&document.querySelector('.pg.on .body');if(b)b.insertAdjacentHTML('beforebegin','<div id="ac-bar" class="fs-12 c-text-2 bg-surface-2 p-9-11 ta-center" role="note">'+ic('eye')+'لديك صلاحية اطلاع فقط على هذا القسم</div>');
}
function rlRaw(){return Array.isArray(_lists.userRoles)?_lists.userRoles:[];}
function rlAll(){return rlRaw().filter(function(r){return r&&!r.deleted;});}
function rlGet(id){return id?rlAll().find(function(r){return r.id===id;})||null:null;}
function rlPick(){return _utModsPick().map(function(m){return m.id;});}
function rlPeople(id){return (emps||[]).filter(function(e){return !e.deleted&&!!id&&e.roleId===id;});}
function rlModName(id){var m=MODS.find(function(x){return x.id===id;});return m?m.n:id;}
function rlNames(l){return l.map(rlModName).join('، ');}
function rlMap(r){return acMap(r&&r.mods,(r&&r.view)||[]);}
// وش الفرق بين درجتين: زاد، نقص، صار اطلاع، صار تعديل
function rlCmp(a,b){
  var P=rlPick(),o={add:[],rem:[],ro:[],rw:[]};
  P.forEach(function(m){if(!a[m]&&b[m])o.add.push(m);else if(a[m]&&!b[m])o.rem.push(m);else if(a[m]!==b[m])o[b[m]].push(m);});
  o.any=!!(o.add.length||o.rem.length||o.ro.length||o.rw.length);return o;
}
function rlCmpTxt(d,b,w){return [d.add.length?w[0]+d.add.map(function(m){return rlModName(m)+(acMode(m)==='two'&&b[m]==='ro'?' (اطلاع فقط)':'');}).join('، '):'',d.rem.length?w[1]+rlNames(d.rem):'',d.ro.length?w[2]+rlNames(d.ro):'',d.rw.length?w[3]+rlNames(d.rw):''].filter(Boolean);}
var RL_WD=['زيادة عن الدور: ','ينقصه عن الدور: ','اطلاع فقط بدل تعديل: ','تعديل بدل اطلاع: '],RL_WP=['يُفتح له ','يُغلق عنه ','يصبح اطلاعاً فقط في ','يُمنح التعديل في '];
// صلاحياته الجديدة. link: ارتبط الحين أو «نفس الدور» = صلاحيات الدور بالضبط. وإلا الأقسام اللي تغيّرت في الدور بس
function rlNext(cur,was,now,link){
  var P=rlPick(),o=Object.assign({},cur);
  P.forEach(function(m){if(!link&&was[m]===now[m])return;if(now[m])o[m]=now[m];else delete o[m];});return o;
}
function rlOut(o){var k=Object.keys(o);return {mods:k,view:k.filter(function(m){return o[m]==='ro';})};}

// ── القايمة في «الهيكلة» ──
function rlHtml(){
  var L=rlAll(),gone=rlRaw().filter(function(r){return r&&r.deleted;}),no=(emps||[]).filter(function(e){return !e.deleted&&!rlGet(e.roleId);}).length,used={};L.forEach(function(r){used[r.name]=1;});
  var rd=RL_READY.filter(function(n){return !used[n];});
  return '<div class="card p-12 mb-12"><div class="d-flex jc-space-between ai-center gap-8 mb-6"><b class="fs-14">الأدوار والصلاحيات ('+L.length+')</b>'+UI.btn({label:'إضافة دور',icon:'plus',small:true,onclick:"rlEdit('')"})+'</div>'+'<div class="mb-8">'+UI.btn({label:'إضافة قسم أساسي',icon:'plus',variant:'soft',small:true,onclick:'secNew()'})+'</div>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-6">تُكتب صلاحيات الدور مرة واحدة ويُربط به الموظفون. وعند تغيّر الموظف يُربط الجديد بالدور نفسه.</div>'+
    L.map(function(r){var p=rlPeople(r.id),x=p.filter(function(e){return rlCmp(rlMap(r),acOf(e)).any;}).length;
      return '<div class="org-row" role="button" tabindex="0" data-role="'+UI.attr(r.id)+'" onclick="rlEdit(this.getAttribute(\'data-role\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(r.name)+'</b><div class="fs-12 c-text-2">'+
        esc([(r.mods||[]).length?(r.mods.length>10?r.mods.length+' صلاحية':r.mods.length>2?r.mods.length+' صلاحيات':r.mods.length===2?'صلاحيتين':'صلاحية واحدة'):'بدون صلاحيات بعد',p.length?p.map(function(e){return e.name;}).join('، '):'لا يوجد أحد بعد'].join(' · '))+(x?' · <span class="c-warn">'+x+' مختلف عن الدور</span>':'')+'</div></div>'+UI.icon('edit',16)+'</div>';}).join('')+
    (L.length&&no?'<div class="fs-12 c-text-2 mt-8">'+no+' بدون دور، وصلاحياتهم كما هي من بطاقاتهم.</div>':'')+
    (rd.length?'<div class="fs-12 c-text-2 mt-10 mb-6">أسماء جاهزة لتحديد صلاحياتها:</div><div class="d-flex wrap-wrap gap-6">'+rd.map(function(n){return '<button type="button" class="fs-12 bg-surface-2 bd-none p-8-12 r-8 cur-pointer" data-n="'+UI.attr(n)+'" onclick="rlEdit(\'\',this.getAttribute(\'data-n\'))">+ '+esc(n)+'</button>';}).join('')+'</div>':'')+
    gone.map(function(r){return '<div class="inc-gone"><span>'+esc(r.name)+' · محذوف</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:"rlRestore('"+UI.attr(r.id)+"')"})+'</div>';}).join('')+'</div>';
}
// ── شاشة الدور ──
function rlEdit(id,name){
  if(curRole!=='super')return;var r=rlGet(id)||{name:name||'',dept:'',mods:[]};if(id&&!rlGet(id))return;
  RL={id:id,m:rlMap(r),on:{},same:{},busy:false};rlPeople(id).forEach(function(e){RL.on[e.id]=true;});
  var E=(emps||[]).filter(function(e){return !e.deleted;}).sort(function(a,b){return (RL.on[b.id]?1:0)-(RL.on[a.id]?1:0)||userTypeName(a).localeCompare(userTypeName(b),'ar')||String(a.name).localeCompare(String(b.name),'ar');});
  showM('<div class="shtitle">'+(id?'دور «'+esc(r.name)+'»':'دور جديد')+'</div>'+
    '<label class="flbl" for="rl-n">اسم الدور</label><input class="finp" id="rl-n" maxlength="40" value="'+UI.attr(r.name)+'" placeholder="مثال: محاسب"/>'+
    '<div class="flbl">الصلاحيات الممنوحة</div><div id="rl-m" class="mb-8">'+rlLevels()+'</div>'+
    '<div class="ui-hint mb-10">تظهر الطلبات والتقويم والحضور للجميع. وتظهر لمدير القسم مهام فريقه تلقائياً من «الهيكلة».'+(RL_VIEW?'':' يظهر خيار «اطلاع فقط» لباقي الأقسام هنا بعد نشر قواعد الحماية.')+'</div>'+
    (E.some(function(e){return (e.modules||[]).length;})?'<label class="flbl" for="rl-c">أو نسخ صلاحيات موظف</label><select class="finp" id="rl-c" onchange="rlCopy(this)"><option value="">يرجى اختيار الاسم</option>'+E.filter(function(e){return (e.modules||[]).length;}).map(function(e){return '<option value="'+UI.attr(e.id)+'">'+esc(e.name)+'</option>';}).join('')+'</select>':'')+
    '<div class="flbl">المرتبطون بهذا الدور</div><div id="rl-e">'+E.map(_rlPerson).join('')+'</div>'+
    '<div id="rl-s" class="mt-10" aria-live="polite"></div>'+
    (id?UI.btn({label:'حذف الدور',icon:'trash',variant:'danger-soft',small:true,onclick:'rlDel()'}):'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="rlSave()">حفظ</button></div>');
  rlSum();
}
function _rlPerson(e){
  var c=rlGet(e.roleId),d=c&&c.id===RL.id?rlCmp(rlMap(c),acOf(e)):null,df=d&&d.any;
  return '<div class="bdt-1-solid-border p-9-0"><label class="d-flex ai-center gap-8 fs-13"><input type="checkbox" class="w-18 h-18" data-e="'+UI.attr(e.id)+'"'+(RL.on[e.id]?' checked':'')+' onchange="rlLink(this)"/><span class="flex-1 minw-0"><b>'+esc(e.name)+'</b> <span class="c-text-2 fs-12">'+esc([e.role||'',c&&c.id!==RL.id?'الدور الحالي: '+c.name:''].filter(Boolean).join(' · '))+'</span></span></label>'+
    (df?'<div class="fs-12 c-warn mt-4">'+esc(rlCmpTxt(d,acOf(e),RL_WD).join('. '))+'</div><label class="d-flex ai-center gap-6 fs-12 mt-4"><input type="checkbox" data-s="'+UI.attr(e.id)+'" onchange="rlEq(this)"/> إرجاعه إلى الدور نفسه</label>':'')+'</div>';
}
function rlLevels(){
  return _utModsPick().map(function(m){var k=acMode(m.id),v=RL.m[m.id]||'',o=[['','لا يظهر له']];
    if(k==='two')o.push(['ro','اطلاع فقط'],['rw','اطلاع وتعديل']);else if(k==='r')o.push(['ro','اطلاع فقط']);else o.push(['rw',k==='v'?'اطلاع فقط':'اطلاع وتعديل']);
    return '<div class="d-flex ai-center gap-8 bdt-1-solid-border p-6-0"><label class="flex-1 minw-0 fs-13'+(v?' fw-700':'')+'" for="rl-l-'+UI.attr(m.id)+'">'+esc(m.n)+'</label><select class="m-0 finp" style="width:148px;flex:none;padding-block:7px" id="rl-l-'+UI.attr(m.id)+'" data-m="'+UI.attr(m.id)+'" onchange="rlTick(this)">'+o.map(function(x){return '<option value="'+x[0]+'"'+(v===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></div>';}).join('');
}
function rlTick(s){var m=s.getAttribute('data-m');if(s.value)RL.m[m]=s.value;else delete RL.m[m];rlSum();}
function rlLink(c){var e=c.getAttribute('data-e');if(c.checked)RL.on[e]=true;else delete RL.on[e];rlSum();}
function rlEq(c){var e=c.getAttribute('data-s');if(c.checked)RL.same[e]=true;else delete RL.same[e];rlSum();}
function rlCopy(s){
  var e=(emps||[]).find(function(x){return x.id===s.value;});if(!e)return;var P=rlPick(),o=acOf(e);RL.m={};P.forEach(function(m){if(o[m])RL.m[m]=o[m];});
  document.getElementById('rl-m').innerHTML=rlLevels();rlSum();
}
// وش بيتغير لو انحفظ: [{e, o: صلاحياته الجديدة, roleId, d: الفرق}]
function rlPlan(){
  var r=rlGet(RL.id),was=rlMap(r),now={},P=rlPick(),out=[];P.forEach(function(m){if(RL.m[m])now[m]=RL.m[m];});Object.keys(was).forEach(function(m){if(P.indexOf(m)<0)now[m]=was[m];}); // أيقونة محذوفة الحين تبقى في الدور لو رجعت
  (emps||[]).forEach(function(e){
    if(e.deleted)return;var had=!!r&&e.roleId===r.id,on=!!RL.on[e.id],o=acOf(e);if(!had&&!on)return;
    if(!on){out.push({e:e,o:null,roleId:'',d:rlCmp(o,o)});return;}
    var x=rlNext(o,was,now,!had||!!RL.same[e.id]),d=rlCmp(o,x);
    if(had&&!d.any)return;
    out.push({e:e,o:x,roleId:RL.id,d:d});
  });
  return {was:was,now:now,list:out};
}
function rlSum(){
  var b=document.getElementById('rl-s');if(!b)return;var p=rlPlan();
  b.innerHTML=p.list.length?'<div class="bg-surface-2 r-9 p-9-11 mb-10 fs-12 lh-1_7"><b>عند الحفظ:</b>'+p.list.map(function(x){
    return '<div'+(x.d.rem.length||x.d.ro.length?' class="c-bad"':'')+'>'+esc(x.e.name+': '+(!x.o?'يُفصل عن الدور، وتبقى صلاحياته كما هي':rlCmpTxt(x.d,x.o,RL_WP).join('، و')||'يُربط، ولا تتغير صلاحياته'))+'</div>';}).join('')+'</div>':'';
}
async function rlSave(){
  if(curRole!=='super'||RL.busy)return;var n=document.getElementById('rl-n').value.trim();
  if(!n){alert('اسم الدور مطلوب');return;}
  if(rlAll().some(function(r){return r.id!==RL.id&&r.name===n;})){alert('يوجد دور بالاسم نفسه');return;}
  var p=rlPlan(),cl=p.list.filter(function(x){return x.d.rem.length||x.d.ro.length;});
  if(!Object.keys(p.now).length&&p.list.some(function(x){return x.o;})){alert('الدور بدون صلاحيات. يلزم تحديد صلاحياته أولاً، ثم ربط الموظفين.');return;}
  if(cl.length&&!confirm('تنقص صلاحيات:\n'+cl.map(function(x){return x.e.name+': '+rlCmpTxt({add:[],rw:[],rem:x.d.rem,ro:x.d.ro},x.o,RL_WP).join('، و');}).join('\n')+'\nتأكيد الحفظ؟'))return;
  await _rlWrite(function(L){var r=L.find(function(x){return x.id===RL.id;});if(!r){r={id:_leNewId()};L.push(r);}r.name=n;var o=rlOut(p.now);r.mods=o.mods;r.view=o.view;return r;},p,n);
}
async function rlDel(){
  var r=rlGet(RL.id);if(!r||RL.busy)return;var k=rlPeople(r.id);
  if(!confirm('حذف دور «'+r.name+'»؟'+(k.length?' '+k.map(function(e){return e.name;}).join('، ')+': تبقى صلاحياتهم كما هي، مع فصلهم عن الدور.':'')+' ويمكن إرجاعه.'))return;
  await _rlWrite(function(L){var x=L.find(function(y){return y.id===r.id;});x.deleted=true;return x;},{was:rlMap(r),now:rlMap(r),del:true,list:k.map(function(e){return {e:e,o:null,roleId:''};})},r.name);
}
async function rlRestore(id){
  if(curRole!=='super'||RL.busy)return;var r=rlRaw().find(function(x){return x.id===id;});if(!r)return;if(rlAll().some(function(x){return x.name===r.name;})){alert('يوجد دور بالاسم نفسه');return;}
  await _rlWrite(function(L){var x=L.find(function(y){return y.id===id;});delete x.deleted;return x;},{was:rlMap(r),now:rlMap(r),back:true,list:[]},r.name);
}
// كل شي في عملية وحدة: قايمة الأدوار، بطاقات الموظفين، علامة «الدخل» في حساب الدخول، وسجل التعديلات
async function _rlWrite(fn,p,name){
  var b=document.getElementById('fok');RL.busy=true;if(b)b.disabled=true;
  try{
    var cur=await attDoc('appLists','main'),had=JSON.stringify(rlRaw());
    if(cur&&JSON.stringify(cur.userRoles||[])!==had){_lists=cur;throw Object.assign(new Error('تغيّرت الأدوار من جهاز آخر. يرجى فتح الدور مرة أخرى.'),{rl:true});}
    var L=JSON.parse(had),r=fn(L),W=[],N=function(c,id){return _auRoot()+'/'+c+'/'+id;},P={fieldPaths:['userRoles']};
    var log=function(e){if(e)W.push({update:{name:N('auditLog',_auId()),fields:toF(e)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]});};
    W.push({update:{name:N('appLists','main'),fields:toF({userRoles:L})},updateMask:P});
    var dc=rlCmpTxt(rlCmp(p.was,p.now),p.now,['إضافة: ','إزالة: ','أصبح اطلاعاً فقط: ','أصبح تعديلاً: ']).join('. '),me=auEntry('appLists','main','update',{},{userRoles:L});
    if(me&&AU_ON){me.label=_auCut('دور «'+name+'»',150);me.ch=[{f:'الدور',b:'',a:_auCut(p.del?'محذوف':p.back?'رجع':dc||'تم الحفظ',300)}];log(me);}
    p.list.forEach(function(x){
      var up={roleId:x.o?r.id:''},z=x.o&&rlOut(x.o),h0=(x.e.modules||[]).indexOf('income')>=0,h1=z?z.mods.indexOf('income')>=0:h0;if(z){up.modules=z.mods;up.viewMods=z.view;up.modSet=true;}x.up=up;
      W.push({update:{name:N('employees',x.e.id),fields:toF(up)},updateMask:{fieldPaths:Object.keys(up)},currentDocument:{exists:true}});
      if(x.e.authUid&&h0!==h1)W.push({update:{name:N('roles',x.e.authUid),fields:toF({inc:h1?'yes':''})},updateMask:{fieldPaths:['inc']},currentDocument:{exists:true}});
      _lists.userRoles=L;if(AU_ON)log(auEntry('employees',x.e.id,'update',x.e,up));
    });
    await _fbFetch(FB+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:W})});
    _lists.userRoles=L;p.list.forEach(function(x){Object.assign(x.e,x.up);});
    closeM();if(ORG.body)orgRender();
  }catch(e){_lists.userRoles=typeof had==='string'?JSON.parse(had):_lists.userRoles;if(e&&e.rl)_lists=cur;alert('لم يُحفظ شيء: '+(e&&e.message||'يرجى المحاولة مرة أخرى'));if(b)b.disabled=false;}
  finally{RL.busy=false;}
}
// ── في بطاقة الموظف (إضافة وتعديل) ──
function rlField(e){
  var L=rlAll();if(!L.length)return '';var c=e&&rlGet(e.roleId);
  return '<label class="flbl" for="m-rl">الدور</label><select class="finp" id="m-rl" onchange="rlFormPick(this)"><option value="">بدون دور (تحديد يدوي)</option>'+L.map(function(r){return '<option value="'+UI.attr(r.id)+'"'+(c&&c.id===r.id?' selected':'')+'>'+esc(r.name)+'</option>';}).join('')+'</select><div class="ui-hint mb-10" id="m-rlh"></div>';
}
function rlFormPick(s){
  var r=rlGet(s.value);if(r){var P=rlPick(),o=rlMap(r);Object.keys(selM).forEach(function(m){if(P.indexOf(m)>=0)delete selM[m];});P.forEach(function(m){if(o[m])selM[m]=o[m]==='ro'?'ro':true;});rlFormDraw();}
  rlFormHint();
}
function rlFormDraw(){var cp={};MODS.forEach(function(m){var x=document.getElementById('pt-'+m.id);if(x)cp[m.id]=x.value;});document.getElementById('mt-grid').innerHTML=buildMT();document.getElementById('pt-grid').innerHTML=buildPT(cp);}
function rlFormHint(){
  var h=document.getElementById('m-rlh'),s=document.getElementById('m-rl');if(!h||!s)return;var r=rlGet(s.value);if(!r){h.textContent='';return;}
  var o={};Object.keys(selM).forEach(function(k){if(selM[k])o[k]=selM[k]==='ro'?'ro':'rw';});var d=rlCmp(rlMap(r),o);
  h.textContent=d.any?rlCmpTxt(d,o,RL_WD).join('. ')+'. ينطبق عليه فقط، ولا يتغير الدور.':'مطابق لصلاحيات الدور.';
}
// زر الدرجة على القسم في بطاقة الموظف
function acFlip(m){if(selM[m])selM[m]=selM[m]==='ro'?true:'ro';rlFormDraw();rlFormHint();}
function acTile(m){return selM[m]&&acMode(m)==='two'?'<button type="button" class="mt-lv" onclick="event.stopPropagation();acFlip(\''+m+'\')" aria-label="'+acLabel(m,selM[m]==='ro'?'ro':'rw')+'، للتغيير">'+acLabel(m,selM[m]==='ro'?'ro':'rw')+'</button>':'';}

// ══ قسم أساسي جديد: قسم له محتوى في الصفحة الرئيسية، أو قسم إداري (js/org.js) ══
// الأيقونة ومجموعتها من js/struct.js (x_..)، ومحتواها في sections/{رقمها}: ما يقراه إلا اللي عنده القسم، ويكتب فيه اللي له «اطلاع وتعديل»
function secNew(){
  if(curRole!=='super')return;
  showM('<div class="shtitle">إضافة قسم أساسي</div><label class="flbl" for="sc-n">الاسم</label><input class="finp" id="sc-n" maxlength="40" placeholder="مثال: التدريب"/>'+
    '<label class="flbl" for="sc-k">النوع</label><select class="finp" id="sc-k" onchange="document.getElementById(\'sc-gw\').style.display=this.value===\'page\'?\'\':\'none\'"><option value="page">قسم في الصفحة الرئيسية، لإضافة محتوى وروابط</option><option value="dept">قسم إداري، له مدير وموظفون</option></select>'+
    '<div id="sc-gw">'+_uxGSel('').replace('<select class="finp" id="ux-g">','<select class="finp" id="ux-g"><option value="new" selected>مجموعة جديدة بالاسم نفسه</option>')+'<div class="ui-hint mb-10">يظهر بعدها في صلاحيات كل دور، ولا يظهر لأحد حتى اختياره له.</div></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="secAdd()">إضافة</button></div>');
}
async function secAdd(){
  var n=document.getElementById('sc-n').value.trim(),k=document.getElementById('sc-k').value,g=document.getElementById('ux-g').value,id='x_'+_leNewId();
  if(!n){alert('الاسم مطلوب');return;}
  if(k==='dept'){orgDeptEdit('');document.getElementById('od-n').value=n;return;}
  if(_uxDup(n,'')){alert('يوجد قسم بالاسم نفسه');return;}if(g==='new'&&uxGroups().some(function(x){return x.n===n;})){alert('توجد مجموعة بالاسم نفسه. يمكن اختيارها من القائمة.');return;}
  document.getElementById('fok').disabled=true;
  try{await uxSave('قسم أساسي جديد: '+n,function(u){u.extra=(u.extra||[]).concat([{id:id,n:n}]);var G=uxGroups();if(g==='new'){g='g_'+_leNewId();G.unshift({id:g,n:n,m:[]});}_uxPut(G,id,g);u.groups=G;});closeM();if(ORG.body)orgRender();alert('تمت إضافة «'+n+'». تُحدد صلاحيات الاطلاع والتعديل من صفحة الدور.');}
  catch(e){_uxErr(e);}
}
var SEC={};
function secOn(id){return RL_VIEW&&/^x_/.test(id||'');}
function secCan(id){return curRole==='super'||(curRole==='supervisor'&&!!curUser&&!!curUser.viewMods&&(curUser.modules||[]).indexOf(id)>=0&&!acRo(id));}
// قبل ما ينكتب للقسم مستند خاص، محتواه القديم في appConfig (اللي كتبه المدير العام)
async function secLoad(id){var d=await attDoc('sections',id);SEC[id]=d&&Array.isArray(d.items)?d.items:JSON.parse(JSON.stringify((uxCfg().items||{})[id]||[]));return SEC[id];}
async function secSave(id,fn){
  if(!secCan(id))throw new Error('لديك صلاحية اطلاع فقط على هذا القسم');
  var L=await secLoad(id);if(fn(L)===false)return;
  await fbUp('sections',id,{items:L,updatedAt:new Date().toISOString(),updatedBy:curRole==='super'?'admin':curUser.id});SEC[id]=L;
}
