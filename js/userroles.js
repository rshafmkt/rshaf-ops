// ══ الأدوار: صلاحيات تنكتب مرة وحدة، وكل موظف ينربط بدوره ══
// appLists/main.userRoles = [{id, name, mods:[...], view:[...], acts:['tasks:R', ...], deleted?}]، وبطاقة الموظف فيها roleIds (دور أو أكثر).
// ثمان صلاحيات لكل قسم، كل وحدة حرف (AC_L). الصلاحية الفعلية في بطاقة الموظف (modules و viewMods و acts)، لأن قواعد الحماية تقرا منها:
//   - صلاحيات أدواره تنجمع، وتعديل الدور ينقل اللي تغيّر عند كل من يحمله، فاللي له شي خاص فيه يبقى له.
//   - الكتابة كلها عملية وحدة (commit): يا تمشي عند الكل أو ما يتغير شي.
//   - فك الدور أو حذفه يشيل الصلاحيات اللي ما يعطيها له دور ثاني.
//   - بطاقة بدون acts = زي ما كانت قبل الصلاحيات الثمان (modules و viewMods بس).
//   - modSet: أول ما ينربط الموظف، أقسامه تصير المكتوبة بالضبط (مشرف الفروع كانت تطلع له أقسام ثابتة حتى لو ما اختارها أحد، acFix).
// المدير العام بس يكتب الأدوار والربط (firestore.rules). roleIds لحالها ما تعطي أي صلاحية.
var RL_VIEW=true;
var RL={id:'',m:{},on:{},same:{},busy:false};
// أسماء جاهزة من الهيكل الإداري: بدون صلاحيات، وما ينكتب منها شي إلا لو المدير فتحها وحفظ
var RL_READY=['مدير التشغيل','مشرف فروع','مشرف المعمل','مساعد مشرف المعمل','مسؤول الجودة','مدير مطعم','مدير التسويق','نائب مدير التسويق','أخصائي تسويق','تسويق وخدمة عملاء','مسؤول المبيعات','محاسب','أمين الصندوق','مسؤول المشتريات','أمين المستودع','موارد بشرية'];
// الصلاحيات الموحدة، بترتيبها في الشاشة. الحرف هو اللي ينكتب في acts بعد اسم القسم
var AC_L=[['o','قراءة الخاص به','يطّلع على ما أُسند إليه أو أنشأه وينفّذه'],['R','قراءة الكل','يطّلع على جميع السجلات'],['c','إنشاء','يضيف سجلاً جديداً'],['e','تعديل','يعدّل سجلاً موجوداً'],['m','نقل','يحوّل السجل إلى موظف أو فرع آخر'],['a','اعتماد','يوافق أو يرفض، ولا يعتمد عمله بنفسه'],['d','حذف','ينقل السجل إلى تبويب «محذوف»'],['x','تصدير','يحمّل البيانات بصيغة PDF أو Excel']];
var AC_ORD='oRcemadx';
// وش الصلاحيات اللي تظهر في كل قسم. اللي مو مكتوبة هنا ما تظهر، لأن القواعد ما تسمح فيها. القسم الجديد (x_): قراءة وتعديل
var AC_HAS={tasks:'oRcemadx',employees:'oRemx',complaints:'oRce',circulars:'Rced',equipment:'Rcem',team_tasks:'Rcead',purchasing_mgr:'Rce',income:'Ra',branch_ops:'Rea',att_all:'Re',visits:'oced',daily:'oce',emp_rating:'oc',branch_rate:'ocd',lab:'oc',warehouse:'oc',housing:'oc',calendar_edit:'e',push_try:'e'};
// اللي كان يقدر عليه صاحب القسم قبل الصلاحيات الثمان (المهام: مهامه هو بس. الموظفين: موظفينه هو)
var AC_OLD={tasks:'o',employees:'oe'};
function acHas(m){return AC_HAS[m]||(/^x_/.test(m)?'Re':'R');}
function acFull(m){return AC_OLD[m]||acHas(m);}
// أقل شي عشان يشوف القسم
function acRead(m){var h=acHas(m);return h.indexOf('R')>=0&&!AC_OLD[m]?'R':h.indexOf('o')>=0?'o':h[0];}
// يرتّب الحروف ويشيل اللي ما يخص القسم. تعديل أو نقل أو اعتماد أو حذف = لازم يقرا الكل، وأي صلاحية = لازم يقرا شي
function acNorm(m,s){
  var h=acHas(m),o='';AC_ORD.split('').forEach(function(l){if(h.indexOf(l)>=0&&String(s||'').indexOf(l)>=0)o+=l;});if(!o)return '';
  if(/[emad]/.test(o)&&h.indexOf('R')>=0&&!(m==='employees'&&!/[mx]/.test(o)))o+='R';if(!/[oR]/.test(o))o+=acRead(m);
  return AC_ORD.split('').filter(function(l){return o.indexOf(l)>=0;}).join('');
}
// أزرار الشغل في كل قسم والصلاحية اللي تفتحها (أي حرف منها يكفي). الحماية نفسها في القواعد، وهذا عشان ما يضغط زر ما يشتغل
var AC_ACT={complaints:{"cmForm('')":'c',cmForm:'ce',cmSave:'ce',cmSet:'oe',cmResolveForm:'oe'},circulars:{ciForm:'c',ciSave:'c',ciArchive:'e',ciRemind:'e'},equipment:{"eqForm('')":'c',eqForm:'ce',eqMaintForm:'e',eqMoveForm:'m',eqxForm:'c'},
  team_tasks:{"ttEdit('')":'c',ttEdit:'ce',ttDelete:'d',ttReview:'a',ttStart:'Roe',ttSubmit:'Roe',ttSubmitForm:'Roe'},purchasing_mgr:{purQuoteForm:'ce',purRecvForm:'e',purSet:'e',suplForm:'ce'},housing:{_housingBtn:'c',saveHousingEval:'c'},warehouse:{openWarehouseEval:'c',saveWarehouseEval:'c'},
  income:{incDecide:'a',incApproveMatched:'a'},daily:{openNewSupReportMod:'c',saveSupReport:'ce'},visits:{adjVisit:'ce',saveSupVisitCounts:'ce',delSupVisit:'d',openExemptRequestFn:'c',handleBranchClick:'ce'},emp_rating:{_openEvalSub:'c',saveEvalForm:'c'},branch_rate:{_branchEvalBtn:'c',saveBranchEvalForm:'c'},lab:{openLabEval:'c',_openEvalSub:'c',saveLabEval:'c'},
  branch_ops:{bxFaultToReq:'e',bxFaultClose:'e',bxWasteReg:'a',bxWasteReject:'a',bxSweetsSt:'e'},tasks:{supConfirmTask:'o',tfSet:'o',tfProofForm:'o'},employees:{supEditSub:'e',bzReport:'x',bzXls:'x',omMove:'m'},att_all:{sdForm:'e'}};
function _acList(e){return e&&Array.isArray(e.acts)?e.acts:null;}
// حروف القسم من بطاقة أو دور: من acts لو انكتبت، وإلا من modules و viewMods
function acLet(m,ro,acts){if(!acts)return ro?acRead(m):acFull(m);var s='';acts.forEach(function(x){var i=x.lastIndexOf(':');if(x.slice(0,i)===m)s+=x.slice(i+1);});return acNorm(m,s)||acRead(m);}
// هل المستخدم الحالي له هالصلاحية؟ s: أي حرف منها يكفي
function acCan(m,s){
  if(curRole==='super')return true;if(curRole!=='supervisor'||!curUser)return false;var o=acOf(curUser)[m]||'';
  return s.split('').some(function(l){return o.indexOf(l)>=0;});
}
// له صلاحية منكتوبة بالاسم (الصلاحيات الجديدة ما تجي من البطاقة القديمة)
function acGrant(m,l){return curRole==='super'||(curRole==='supervisor'&&!!_acList(curUser)&&acCan(m,l));}
function acWrites(m,s){return /[cemad]/.test(s)||(/^(tasks|complaints)$/.test(m)&&s.indexOf('o')>=0);}
function acRo(m){return curRole==='supervisor'&&!!curUser&&(curUser.viewMods||[]).indexOf(m)>=0;}
// الأقسام اللي تطلع لمشرف الفروع والجودة من نوعه، بدون ما يختارها أحد. توقف أول ما ينربط بدور (modSet)
function acFix(e){if(!e||e.modSet)return [];var t=supType(e);return t==='admin'?[]:t==='quality'?['emp_rating','branch_rate','visits','monthly_review']:['visits','daily','tasks','monthly_review','sales_target','equipment'].concat(e.bonusSet?[]:['bonus']);}
// صلاحيات كل قسم: {id: 'oRc'}
function acMap(mods,view,acts){var o={};(mods||[]).forEach(function(m){o[m]=acLet(m,(view||[]).indexOf(m)>=0||(!view&&/^x_/.test(m)),acts);});return o;}
function acOf(e){return acMap((e.modules||[]).concat(acFix(e)).filter(function(m,i,a){return a.indexOf(m)===i;}),e.viewMods,_acList(e));}
function acName(l){return AC_L.find(function(x){return x[0]===l;})[1];}
function acLabel(m,s){return s===acHas(m)&&s.length>1?'كل الصلاحيات':s.split('').map(acName).join('، ');}
// شريط «اطلاع فقط» فوق القسم، وإخفاء أزرار التعديل. تناديها uxPage بعد كل انتقال
function acPage(){
  var sp=curRole==='supervisor'&&!!curUser,ro=sp?(curUser.viewMods||[]):[],id=UX.cur==='q_emp'?'emp_rating':UX.cur==='q_branch'?'branch_rate':UX.cur,on=ro.indexOf(id)>=0,s=document.getElementById('ac-css'),old=document.getElementById('ac-bar');if(old)old.remove();
  if(!s){s=document.createElement('style');s.id='ac-css';document.head.appendChild(s);}
  var no=sp&&AC_ACT[id]&&(on||_acList(curUser))?Object.keys(AC_ACT[id]).filter(function(f){return on||!acCan(id,AC_ACT[id][f]);}):[];
  s.textContent=no.length?no.map(function(f){return 'body [onclick*="'+f+(f.indexOf('(')<0?'(':'')+'"]';}).join(',')+'{display:none!important}':'';
  var b=on&&document.querySelector('.pg.on .body');if(b)b.insertAdjacentHTML('beforebegin','<div id="ac-bar" class="fs-12 c-text-2 bg-surface-2 p-9-11 ta-center" role="note">'+ic('eye')+'لديك صلاحية اطلاع فقط على هذا القسم</div>');
}
function rlRaw(){return Array.isArray(_lists.userRoles)?_lists.userRoles:[];}
function rlAll(){return rlRaw().filter(function(r){return r&&!r.deleted;});}
function rlGet(id){return id?rlAll().find(function(r){return r.id===id;})||null:null;}
function rlPick(){return _utModsPick().map(function(m){return m.id;});}
// أدوار الموظف اللي موجودة. roleId القديم = دور واحد
function rlIds(e){var l=e&&Array.isArray(e.roleIds)?e.roleIds:e&&e.roleId?[e.roleId]:[];return l.filter(function(x,i){return !!rlGet(x)&&l.indexOf(x)===i;});}
function rlPeople(id){return (emps||[]).filter(function(e){return !e.deleted&&!!id&&rlIds(e).indexOf(id)>=0;});}
// تنجمع صلاحيات أكثر من دور
function rlUnion(L){var o={};L.forEach(function(x){Object.keys(x).forEach(function(m){o[m]=acNorm(m,(o[m]||'')+x[m]);});});return o;}
function rlModName(id){var m=MODS.find(function(x){return x.id===id;});return m?m.n:id;}
function rlNames(l){return l.map(rlModName).join('، ');}
function rlMap(r){return acMap(r&&r.mods,(r&&r.view)||[],_acList(r));}
function _acMinus(a,b){return (a||'').split('').filter(function(l){return (b||'').indexOf(l)<0;}).join('');}
// الفرق بين صلاحيتين: وش انفتح ووش انقفل في كل قسم
function rlCmp(a,b){
  var P=rlPick(),o={add:[],rem:[]};
  P.forEach(function(m){var x=_acMinus(b[m],a[m]),y=_acMinus(a[m],b[m]);if(x)o.add.push([m,!a[m],x]);if(y)o.rem.push([m,!b[m],y]);});
  o.any=!!(o.add.length||o.rem.length);return o;
}
function _rlTxt(l){return l.map(function(x){return rlModName(x[0])+(x[1]&&(acHas(x[0]).length===1)?'':' ('+(x[1]&&x[2]===acHas(x[0])?'كل الصلاحيات':x[2].split('').map(acName).join('، '))+')');}).join('، ');}
function rlCmpTxt(d,w){return [d.add.length?w[0]+_rlTxt(d.add):'',d.rem.length?w[1]+_rlTxt(d.rem):''].filter(Boolean);}
var RL_WD=['زيادة على أدواره: ','ينقصه عن أدواره: '],RL_WP=['يُفتح له ','يُغلق عنه '];
// صلاحياته الجديدة. same: صلاحيات أدواره بالضبط. وإلا: اللي نقص من أدواره ينشال، واللي زاد ينضاف، والخاص فيه يبقى
function rlNext(cur,was,now,same){
  if(same){var P=rlPick(),k=Object.assign({},cur);P.forEach(function(m){if(now[m])k[m]=now[m];else delete k[m];});return k;}
  var o=Object.assign({},cur);rlPick().forEach(function(m){var gone=_acMinus(was[m],now[m]),plus=_acMinus(now[m],was[m]);if(!gone&&!plus)return;
    var s=_acMinus(o[m],gone)+plus;if(gone&&!now[m]&&!/[^oR]/.test(s))s=_acMinus(s,'oR');s=acNorm(m,s);if(s)o[m]=s;else delete o[m];});return o;
}
function rlOut(o){var k=Object.keys(o),a=[];k.forEach(function(m){o[m].split('').forEach(function(l){a.push(m+':'+l);});});return {mods:k,view:k.filter(function(m){return acHas(m).length>1&&!acWrites(m,o[m]);}),acts:a};}
function rlHisMap(e){return rlUnion(rlIds(e).map(function(x){return rlMap(rlGet(x));}));}

// ── القايمة في «الهيكلة» ──
function rlHtml(){
  var L=rlAll(),gone=rlRaw().filter(function(r){return r&&r.deleted;}),no=(emps||[]).filter(function(e){return !e.deleted&&!rlIds(e).length;}).length,used={};L.forEach(function(r){used[r.name]=1;});
  var rd=RL_READY.filter(function(n){return !used[n];});
  return '<div class="card p-12 mb-12"><div class="d-flex jc-space-between ai-center gap-8 mb-6"><b class="fs-14">الأدوار والصلاحيات ('+L.length+')</b>'+UI.btn({label:'إنشاء دور',icon:'plus',small:true,onclick:"rlEdit('')"})+'</div>'+'<div class="mb-8">'+UI.btn({label:'إضافة قسم أساسي',icon:'plus',variant:'soft',small:true,onclick:'secNew()'})+'</div>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-6">لكل قسم 8 صلاحيات، كل واحدة مستقلة. يأخذ الموظف دوراً أو أكثر وتُجمع صلاحياتها، ويسري أي تعديل على الدور على جميع المرتبطين به.</div>'+
    L.map(function(r){var p=rlPeople(r.id),x=p.filter(function(e){return rlCmp(rlHisMap(e),acOf(e)).any;}).length;
      return '<div class="org-row" role="button" tabindex="0" data-role="'+UI.attr(r.id)+'" onclick="rlEdit(this.getAttribute(\'data-role\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(r.name)+'</b><div class="fs-12 c-text-2">'+
        esc([(r.mods||[]).length?(r.mods.length>10?r.mods.length+' قسم':r.mods.length>2?r.mods.length+' أقسام':r.mods.length===2?'قسمان':'قسم واحد'):'بدون صلاحيات بعد',p.length?p.map(function(e){return e.name;}).join('، '):'لا يوجد أحد بعد'].join(' · '))+(x?' · <span class="c-warn">'+x+' مختلف عن أدواره</span>':'')+'</div></div>'+UI.icon('edit',16)+'</div>';}).join('')+
    (L.length&&no?'<div class="fs-12 c-text-2 mt-8">'+no+' بدون دور، وصلاحياتهم كما هي من بطاقاتهم.</div>':'')+
    (rd.length?'<div class="fs-12 c-text-2 mt-10 mb-6">أسماء جاهزة لتحديد صلاحياتها:</div><div class="d-flex wrap-wrap gap-6">'+rd.map(function(n){return '<button type="button" class="fs-12 bg-surface-2 bd-none p-8-12 r-8 cur-pointer" data-n="'+UI.attr(n)+'" onclick="rlEdit(\'\',this.getAttribute(\'data-n\'))">+ '+esc(n)+'</button>';}).join('')+'</div>':'')+
    gone.map(function(r){return '<div class="inc-gone"><span>'+esc(r.name)+' · محذوف</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:"rlRestore('"+UI.attr(r.id)+"')"})+'</div>';}).join('')+'</div>';
}
// ── شاشة الدور ──
function rlEdit(id,name){
  if(curRole!=='super')return;var r=rlGet(id)||{mods:[]};if(id&&!rlGet(id))return;
  RL={id:id,n:id?r.name:name||'',m:rlMap(r),on:{},same:{},open:{},busy:false};rlPeople(id).forEach(function(e){RL.on[e.id]=true;});rlDraw();
}
// RL فيها اللي انكتب ولسه ما انحفظ، فالشاشة ترجع مثل ما هي بعد إضافة قسم أو حذفه
function rlDraw(){
  var id=RL.id,E=(emps||[]).filter(function(e){return !e.deleted;}).sort(function(a,b){return (RL.on[b.id]?1:0)-(RL.on[a.id]?1:0)||userTypeName(a).localeCompare(userTypeName(b),'ar')||String(a.name).localeCompare(String(b.name),'ar');});
  var has=E.filter(function(e){return Object.keys(acOf(e)).length;});
  showM('<div class="shtitle">'+(id?'دور «'+esc(rlGet(id).name)+'»':'دور جديد')+'</div>'+
    '<label class="flbl" for="rl-n">اسم الدور</label><input class="finp" id="rl-n" maxlength="40" value="'+UI.attr(RL.n)+'" oninput="RL.n=this.value" placeholder="مثال: محاسب"/>'+
    '<div class="flbl">الصلاحيات حسب القسم</div><div id="rl-m" class="mb-8">'+rlTable()+'</div>'+
    '<div class="mb-10">'+UI.btn({label:'إضافة قسم للجدول',icon:'plus',variant:'soft',small:true,onclick:'secNew(true)'})+'</div>'+
    '<div class="ui-hint mb-10">الصلاحية التي لا تظهر في قسم لا تنطبق عليه. زيارات الفروع والتقارير اليومية والتقييمات والسكن والمستودع تعمل لمشرفي الفروع والجودة فقط، وتبقى فارغة لموظفي الأقسام الإدارية. تظهر الطلبات والتقويم والحضور للجميع، وتظهر لمدير القسم مهام فريقه تلقائياً من «الهيكلة».</div>'+
    (has.length?'<label class="flbl" for="rl-c">أو نسخ صلاحيات موظف</label><select class="finp" id="rl-c" onchange="rlCopy(this)"><option value="">يرجى اختيار الاسم</option>'+has.map(function(e){return '<option value="'+UI.attr(e.id)+'">'+esc(e.name)+'</option>';}).join('')+'</select>':'')+
    '<div class="flbl">المرتبطون بهذا الدور</div><div id="rl-e">'+E.map(_rlPerson).join('')+'</div>'+
    '<div id="rl-s" class="mt-10" aria-live="polite"></div>'+
    (id?UI.btn({label:'حذف الدور',icon:'trash',variant:'danger-soft',small:true,onclick:'rlDel()'}):'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="rlSave()">حفظ</button></div>');
  rlSum();
}
function _rlPerson(e){
  var I=rlIds(e),oth=I.filter(function(x){return x!==RL.id;}).map(function(x){return rlGet(x).name;}),d=RL.id&&I.indexOf(RL.id)>=0?rlCmp(rlHisMap(e),acOf(e)):null,df=d&&d.any;
  return '<div class="bdt-1-solid-border p-9-0"><label class="d-flex ai-center gap-8 fs-13"><input type="checkbox" class="w-18 h-18" data-e="'+UI.attr(e.id)+'"'+(RL.on[e.id]?' checked':'')+' onchange="rlLink(this)"/><span class="flex-1 minw-0"><b>'+esc(e.name)+'</b> <span class="c-text-2 fs-12">'+esc([e.role||'',oth.length?'أدواره الأخرى: '+oth.join('، '):''].filter(Boolean).join(' · '))+'</span></span></label>'+
    (df?'<div class="fs-12 c-warn mt-4">'+esc(rlCmpTxt(d,RL_WD).join('. '))+'</div><label class="d-flex ai-center gap-6 fs-12 mt-4"><input type="checkbox" data-s="'+UI.attr(e.id)+'"'+(RL.same[e.id]?' checked':'')+' onchange="rlEq(this)"/> إرجاعه إلى أدواره نفسها</label>':'')+'</div>';
}
// ── الجدول: كل قسم سطر ينفتح، وتحته صلاحياته ──
function rlSecSum(m){var s=RL.m[m]||'';return s?acLabel(m,s):'لا يظهر له';}
function rlTable(){
  var P=_utModsPick(),full=P.every(function(m){return RL.m[m.id]===acHas(m.id);});
  return '<label class="d-flex ai-center gap-8 fs-13 fw-700 bg-surface-2 r-9 p-9-11 mb-6"><input type="checkbox" class="w-18 h-18" id="rl-all"'+(full?' checked':'')+' onchange="rlAll8(this.checked)"/> تحديد الكل للنظام كاملاً</label>'+
    P.map(function(m){return '<details class="bdt-1-solid-border" data-sec="'+UI.attr(m.id)+'"'+(RL.open[m.id]?' open':'')+' ontoggle="RL.open[this.getAttribute(\'data-sec\')]=this.open"><summary class="d-flex ai-center gap-8 p-9-0 cur-pointer"><span class="flex-1 minw-0"><b class="fs-13">'+esc(m.n)+'</b><span class="d-block fs-12 c-text-2" data-sum="'+UI.attr(m.id)+'">'+esc(rlSecSum(m.id))+'</span></span>'+'<span class="ui-down">'+UI.icon('chev',16)+'</span>'+'</summary>'+rlBoxes(m.id)+'</details>';}).join('');
}
function rlBoxes(m){
  var h=acHas(m),s=RL.m[m]||'',id=UI.attr(m);
  return '<div class="bg-surface-2 r-9 p-9-11 mb-8" data-box="'+id+'">'+(h.length>1?'<label class="d-flex ai-center gap-8 fs-13 fw-700 p-6-0"><input type="checkbox" class="w-18 h-18" data-all="'+id+'"'+(s===h?' checked':'')+' onchange="rlAct(this.getAttribute(\'data-all\'),\'*\',this.checked)"/> تحديد الكل</label>':'')+
    AC_L.filter(function(x){return h.indexOf(x[0])>=0;}).map(function(x){return '<label class="d-flex ai-center gap-8 fs-13 p-6-0"><input type="checkbox" class="w-18 h-18" data-m="'+id+'" data-l="'+x[0]+'"'+(s.indexOf(x[0])>=0?' checked':'')+' onchange="rlAct(this.getAttribute(\'data-m\'),\''+x[0]+'\',this.checked)"/><span class="flex-1 minw-0"><b>'+x[1]+'</b><span class="d-block fs-12 c-text-2">'+x[2]+'</span></span></label>';}).join('')+
    (/^x_/.test(m)?'<div class="mt-6">'+UI.btn({label:'حذف القسم من النظام',icon:'trash',variant:'danger-soft',small:true,onclick:"secDel('"+id+"')"})+'</div>':'')+'</div>';
}
function _rlRedraw(m){
  var b=document.querySelector('#rl-m [data-box="'+m+'"]'),s=document.querySelector('#rl-m [data-sum="'+m+'"]');if(b)b.outerHTML=rlBoxes(m);if(s)s.textContent=rlSecSum(m);
  var a=document.getElementById('rl-all');if(a)a.checked=rlPick().every(function(x){return RL.m[x]===acHas(x);});
}
// علامة وحدة. لو انشالت القراءة، تنشال معها الصلاحيات اللي ما تشتغل بدونها
function rlAct(m,l,on){
  var h=acHas(m),s=RL.m[m]||'';
  if(l==='*')s=on?h:'';else if(on)s+=l;else{s=s.replace(l,'');if(l==='R'){s=m==='employees'?_acMinus(s,'mx'):_acMinus(s,'emad');}if((l==='o'||l==='R')&&!/[oR]/.test(s))s='';}
  s=acNorm(m,s);if(s)RL.m[m]=s;else delete RL.m[m];_rlRedraw(m);rlSum();
}
function rlAll8(on){rlPick().forEach(function(m){if(on)RL.m[m]=acHas(m);else delete RL.m[m];});document.getElementById('rl-m').innerHTML=rlTable();rlSum();}
function rlLink(c){var e=c.getAttribute('data-e');if(c.checked)RL.on[e]=true;else delete RL.on[e];rlSum();}
function rlEq(c){var e=c.getAttribute('data-s');if(c.checked)RL.same[e]=true;else delete RL.same[e];rlSum();}
function rlCopy(s){
  var e=(emps||[]).find(function(x){return x.id===s.value;});if(!e)return;var P=rlPick(),o=acOf(e);RL.m={};P.forEach(function(m){if(o[m])RL.m[m]=o[m];});
  document.getElementById('rl-m').innerHTML=rlTable();rlSum();
}
// وش بيتغير لو انحفظ: [{e, o: صلاحياته الجديدة, ids: أدواره, d: الفرق}]. del: الدور ينحذف
function rlPlan(del){
  var r=rlGet(RL.id),was=rlMap(r),now={},P=rlPick(),out=[];P.forEach(function(m){if(RL.m[m])now[m]=RL.m[m];});Object.keys(was).forEach(function(m){if(P.indexOf(m)<0)now[m]=was[m];}); // قسم محذوف الحين يبقى في الدور لو رجع
  (emps||[]).forEach(function(e){
    if(e.deleted)return;var I=rlIds(e),had=!!r&&I.indexOf(r.id)>=0,on=!del&&!!RL.on[e.id];if(!had&&!on)return;
    var rest=I.filter(function(x){return !r||x!==r.id;}),oth=rest.map(function(x){return rlMap(rlGet(x));}),b=rlUnion(oth.concat(had?[was]:[])),a=rlUnion(oth.concat(on?[now]:[])),o=acOf(e);
    // أول دور ياخذه: صلاحياته تصير الدور بالضبط
    var x=rlNext(o,b,a,on&&(!I.length||!!RL.same[e.id])),d=rlCmp(o,x);if(had&&on&&!d.any&&_acList(e))return;
    out.push({e:e,o:x,on:on,had:had,ids:rest,d:d});
  });
  return {was:was,now:now,list:out};
}
function rlSum(){
  var b=document.getElementById('rl-s');if(!b)return;var p=rlPlan(),L=p.list.filter(function(x){return x.d.any||x.on!==x.had;});
  b.innerHTML=L.length?'<div class="bg-surface-2 r-9 p-9-11 mb-10 fs-12 lh-1_7"><b>عند الحفظ:</b>'+L.map(function(x){
    return '<div'+(x.d.rem.length?' class="c-bad"':'')+'>'+esc(x.e.name+': '+(rlCmpTxt(x.d,RL_WP).join('، و')||(x.on?'يُربط، ولا تتغير صلاحياته':'يُفصل عن الدور، ولا تتغير صلاحياته')))+'</div>';}).join('')+'</div>':'';
}
async function rlSave(){
  if(curRole!=='super'||RL.busy)return;var n=document.getElementById('rl-n').value.trim();
  if(!n){alert('اسم الدور مطلوب');return;}
  if(rlAll().some(function(r){return r.id!==RL.id&&r.name===n;})){alert('يوجد دور بالاسم نفسه');return;}
  var p=rlPlan(),cl=p.list.filter(function(x){return x.d.rem.length;});
  if(!Object.keys(p.now).length&&p.list.some(function(x){return x.on;})){alert('الدور بدون صلاحيات. يلزم تحديد صلاحياته أولاً، ثم ربط الموظفين.');return;}
  if(cl.length&&!confirm('تنقص صلاحيات:\n'+cl.map(function(x){return x.e.name+': '+rlCmpTxt({add:[],rem:x.d.rem},RL_WP).join('');}).join('\n')+'\nتأكيد الحفظ؟'))return;
  await _rlWrite(function(L){var r=L.find(function(x){return x.id===RL.id;});if(!r){r={id:_leNewId()};L.push(r);}r.name=n;var o=rlOut(p.now);r.mods=o.mods;r.view=o.view;r.acts=o.acts;return r;},p,n);
}
async function rlDel(){
  var r=rlGet(RL.id);if(!r||RL.busy)return;var p=rlPlan(true),k=p.list;
  if(!confirm('حذف دور «'+r.name+'»؟'+(k.length?'\n'+k.map(function(x){return x.e.name+': '+(rlCmpTxt({add:[],rem:x.d.rem},RL_WP).join('')||'لا تتغير صلاحياته');}).join('\n')+'\n':' ')+'ويمكن استرجاع الدور وربطهم من جديد.'))return;
  await _rlWrite(function(L){var x=L.find(function(y){return y.id===r.id;});x.deleted=true;return x;},{was:p.was,now:p.was,del:true,list:k},r.name);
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
    var dc=rlCmpTxt(rlCmp(p.was,p.now),['إضافة: ','إزالة: ']).join('. '),me=auEntry('appLists','main','update',{},{userRoles:L});
    if(me&&AU_ON){me.label=_auCut('دور «'+name+'»',150);me.ch=[{f:'الدور',b:'',a:_auCut(p.del?'محذوف':p.back?'رجع':dc||'تم الحفظ',300)}];log(me);}
    p.list.forEach(function(x){
      var ids=x.ids.concat(x.on?[r.id]:[]),up={roleIds:ids,roleId:ids[0]||''},z=rlOut(x.o),h0=(x.e.modules||[]).indexOf('income')>=0,h1=z.mods.indexOf('income')>=0;up.modules=z.mods;up.viewMods=z.view;up.acts=z.acts;up.modSet=true;x.up=up;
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
  var L=rlAll();if(!L.length)return '';var I=rlIds(e);
  return '<div class="flbl">الأدوار (واحد أو أكثر)</div><div id="m-rl" class="mb-8">'+L.map(function(r){return '<label class="d-flex ai-center gap-8 fs-13 p-6-0"><input type="checkbox" class="w-18 h-18" data-r="'+UI.attr(r.id)+'"'+(I.indexOf(r.id)>=0?' checked':'')+' onchange="rlFormPick()"/> '+esc(r.name)+'</label>';}).join('')+'</div><div class="ui-hint mb-10" id="m-rlh"></div>';
}
function rlFormIds(){return [].slice.call(document.querySelectorAll('#m-rl input:checked')).map(function(x){return x.getAttribute('data-r');});}
function _selMap(){var o={};Object.keys(selM).forEach(function(k){var v=selM[k];if(v)o[k]=v===true?acFull(k):v==='ro'?acRead(k):v;});return o;}
// أول ما يتغير الدور: صلاحياته تصير مجموع أدواره. بدون أدوار تبقى زي ما هي، وتتحدد باليد
function rlFormPick(){
  var I=rlFormIds();if(I.length){var P=rlPick(),o=rlUnion(I.map(function(x){return rlMap(rlGet(x));}));P.forEach(function(m){if(o[m])selM[m]=o[m];else delete selM[m];});}
  rlFormDraw();rlFormHint();
}
function rlFormDraw(){var cp={};MODS.forEach(function(m){var x=document.getElementById('pt-'+m.id);if(x)cp[m.id]=x.value;});document.getElementById('mt-grid').innerHTML=buildMT();document.getElementById('pt-grid').innerHTML=buildPT(cp);}
function rlFormHint(){
  var h=document.getElementById('m-rlh'),g=document.getElementById('mt-grid');if(!h||!g)return;var I=rlFormIds(),o=_selMap();
  g.style.display=I.length?'none':'';if(g.previousElementSibling)g.previousElementSibling.style.display=I.length?'none':'';
  if(!I.length){h.textContent='بدون دور، وتُحدد صلاحياته من الأقسام أدناه.';return;}
  var d=rlCmp(rlUnion(I.map(function(x){return rlMap(rlGet(x));})),o),P=rlPick();
  h.innerHTML='<b>صلاحياته:</b>'+Object.keys(o).filter(function(m){return P.indexOf(m)>=0;}).map(function(m){return '<div>'+esc(rlModName(m)+': '+acLabel(m,o[m]))+'</div>';}).join('')+(d.any?'<div class="c-warn">'+esc(rlCmpTxt(d,RL_WD).join('. '))+'. ينطبق عليه فقط، ولا تتغير الأدوار.</div>':'');
}
// زر الدرجة على القسم في بطاقة الموظف (بدون دور)
function acFlip(m){if(selM[m])selM[m]=acWrites(m,_selMap()[m])?'ro':true;rlFormDraw();rlFormHint();}
function acTile(m){var s=selM[m]&&_selMap()[m];return s&&acHas(m).length>1&&!AC_OLD[m]?'<button type="button" class="mt-lv" onclick="event.stopPropagation();acFlip(\''+m+'\')" aria-label="'+(s===acFull(m)?'اطلاع وتعديل':'اطلاع فقط')+'، للتغيير">'+(s===acFull(m)?'اطلاع وتعديل':s===acRead(m)?'اطلاع فقط':'مخصص')+'</button>':'';}

// ══ قسم أساسي جديد: قسم له محتوى في الصفحة الرئيسية، أو قسم إداري (js/org.js) ══
// الأيقونة ومجموعتها من js/struct.js (x_..)، ومحتواها في sections/{رقمها}: ما يقراه إلا اللي عنده القسم، ويكتب فيه اللي له «اطلاع وتعديل»
function secNew(back){
  if(curRole!=='super')return;SEC_BACK=!!back&&!!RL.open;
  showM('<div class="shtitle">إضافة قسم أساسي</div><label class="flbl" for="sc-n">الاسم</label><input class="finp" id="sc-n" maxlength="40" placeholder="مثال: التدريب"/>'+
    '<label class="flbl" for="sc-k">النوع</label><select class="finp" id="sc-k" onchange="document.getElementById(\'sc-gw\').style.display=this.value===\'page\'?\'\':\'none\'"><option value="page">قسم في الصفحة الرئيسية، لإضافة محتوى وروابط</option><option value="dept">قسم إداري، له مدير وموظفون</option></select>'+
    '<div id="sc-gw">'+_uxGSel('').replace('<select class="finp" id="ux-g">','<select class="finp" id="ux-g"><option value="new" selected>مجموعة جديدة بالاسم نفسه</option>')+'<div class="ui-hint mb-10">يظهر بعدها في صلاحيات كل دور، ولا يظهر لأحد حتى اختياره له.</div></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="'+(SEC_BACK?'rlDraw()':'closeM()')+'">'+(SEC_BACK?'رجوع إلى الدور':'إلغاء')+'</button><button class="fok" id="fok" onclick="secAdd()">إضافة</button></div>');
}
async function secAdd(){
  var n=document.getElementById('sc-n').value.trim(),k=document.getElementById('sc-k').value,g=document.getElementById('ux-g').value,id='x_'+_leNewId();
  if(!n){alert('الاسم مطلوب');return;}
  if(k==='dept'){orgDeptEdit('');document.getElementById('od-n').value=n;return;}
  if(_uxDup(n,'')){alert('يوجد قسم بالاسم نفسه');return;}if(g==='new'&&uxGroups().some(function(x){return x.n===n;})){alert('توجد مجموعة بالاسم نفسه. يمكن اختيارها من القائمة.');return;}
  document.getElementById('fok').disabled=true;
  try{await uxSave('قسم أساسي جديد: '+n,function(u){u.extra=(u.extra||[]).concat([{id:id,n:n}]);var G=uxGroups();if(g==='new'){g='g_'+_leNewId();G.unshift({id:g,n:n,m:[]});}_uxPut(G,id,g);u.groups=G;});if(ORG.body)orgRender();if(SEC_BACK){RL.open[id]=true;rlDraw();}else closeM();alert('تمت إضافة «'+n+'» بصلاحيات غير مفعّلة. '+(SEC_BACK?'تُحدد صلاحياته هنا.':'تُحدد صلاحياته من صفحة الدور.'));}
  catch(e){_uxErr(e);}
}
var SEC={},SEC_BACK=false;
// حذف قسم أضافه المدير: يختفي من الكل، ويرجع بكل اللي داخله من «تعديل الأيقونات والأسماء»
async function secDel(id){
  var x=(uxCfg().extra||[]).find(function(e){return e.id===id;});if(!x||curRole!=='super'||!confirm('حذف قسم «'+x.n+'»؟ يختفي عند الجميع، ويمكن استرجاعه بكل محتواه من «تعديل الأيقونات والأسماء».'))return;
  try{await uxSave('حذف قسم أساسي: '+x.n,function(u){(u.extra||[]).forEach(function(e){if(e.id===id)e.deleted=true;});});if(ORG.body)orgRender();rlDraw();}catch(e){_uxErr(e);}
}
function secOn(id){return RL_VIEW&&/^x_/.test(id||'');}
function secCan(id){return curRole==='super'||(curRole==='supervisor'&&!!curUser&&!!curUser.viewMods&&(curUser.modules||[]).indexOf(id)>=0&&!acRo(id));}
// قبل ما ينكتب للقسم مستند خاص، محتواه القديم في appConfig (اللي كتبه المدير العام)
async function secLoad(id){var d=await attDoc('sections',id);SEC[id]=d&&Array.isArray(d.items)?d.items:JSON.parse(JSON.stringify((uxCfg().items||{})[id]||[]));return SEC[id];}
async function secSave(id,fn){
  if(!secCan(id))throw new Error('لديك صلاحية اطلاع فقط على هذا القسم');
  var L=await secLoad(id);if(fn(L)===false)return;
  await fbUp('sections',id,{items:L,updatedAt:new Date().toISOString(),updatedBy:curRole==='super'?'admin':curUser.id});SEC[id]=L;
}
