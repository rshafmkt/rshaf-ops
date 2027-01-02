// ══ الهيكلة: مدير عام ← مدير قسم ← مشرف (أحياناً ما فيه) ← موظف ══
// المصدر الوحيد لـ«مين تحت مين»، وكل الشاشات تسأل من هنا (المهام، مهام الفريق، الدوام، الإجازات، موظفين القسم):
//   employees/{id}.deptHead = true     مدير قسم (القسم = userType)
//   employees/{id}.managerId           مديره المباشر: رقم بطاقة، أو 'admin' للمدير العام، أو فاضي = تلقائي (مدير قسمه، وإلا المدير العام)
//   subEmployees/{id}.supervisorId     مشرف موظف الفرع (الكاشير وغيره)
// firestore.rules فيها نفس التعريف: orgMine و orgEmp و orgSub. أي تغيير هنا يتغيّر هناك معه.
// الربط يعدّله المدير العام من شاشة «الهيكلة». ومدير القسم ينقل واحد من اللي تحته لمدير قسم ثاني (js/att.js، ضبط).
var ORG={team:[],body:null};
function orgDept(e){return !e?'':e.userType!=null?e.userType:(e.supType||'branch');}
function orgPool(){return (emps||[]).concat(ORG.team).filter(function(e){return e&&!e.deleted;});}
function orgCard(id){return orgPool().find(function(e){return e.id===id;})||null;}
function orgHeads(){return (emps||[]).filter(function(e){return e.deptHead===true&&!e.deleted;});}
// مدير هذا الحساب: رقم بطاقة، أو 'admin'
function orgMgrId(e){
  if(e.managerId==='admin')return 'admin';
  if(e.managerId&&e.managerId!==e.id&&orgCard(e.managerId))return e.managerId;
  if(e.managerId||e.deptHead===true)return 'admin';
  var d=orgDept(e),h=d&&orgHeads().find(function(x){return x.id!==e.id&&orgDept(x)===d;});return h?h.id:'admin';
}
// هذا الحساب تحتي؟ مديره المباشر أنا، أو أنا مدير قسمه ومديره «تلقائي» أو مشرف من قسمي. مدير القسم الثاني مو تحتي إلا لو أنا مديره المباشر.
function orgUnder(e){
  if(curRole!=='supervisor'||!curUser||!e||e.deleted||e.id===curUser.id)return false;
  if(e.managerId===curUser.id)return true;
  var d=orgDept(curUser);if(curUser.deptHead!==true||!d||e.deptHead===true||orgDept(e)!==d)return false;
  if(!e.managerId)return true;
  var m=e.managerId==='admin'?null:orgCard(e.managerId);return !!m&&m.deptHead!==true&&orgDept(m)===d;
}
// موظف الفرع تحتي؟ مشرفه أنا، أو مشرفه من قسمي وأنا مدير القسم
function orgUnderSub(s){return curRole==='supervisor'&&!!curUser&&!!s&&!!s.supervisorId&&(s.supervisorId===curUser.id||(curUser.deptHead===true&&orgUnder(orgCard(s.supervisorId))));}
// حسابات اللي تحتي. القسم الإداري ما يقرا كل البطاقات، فيسأل عن قسمه وعن اللي مديرهم المباشر هو
async function orgLoadTeam(){
  var me=curUser&&curUser.id,q=function(f,v){return opsQuery('employees',[[f,'EQUAL',v]]).catch(function(){return [];});},seen={};
  if(curRole!=='supervisor'||!me){ORG.team=[];return [];}
  var r=await Promise.all([q('managerId',me),curUser.deptHead!==true?[]:_isAdmUser()?q('userType',orgDept(curUser)):fbGet('employees',{fresh:true}).catch(function(){return [];})]);
  if(!curUser||curUser.id!==me)return [];
  ORG.team=r[0].concat(r[1]);
  ORG.team=ORG.team.filter(function(e){if(seen[e.id]||!orgUnder(e))return false;seen[e.id]=1;return true;});
  return ORG.team;
}
// «مهام الفريق» و«المهام اليومية» تطلع لحالها حسب الهيكلة، بدون ما تنضاف من الصلاحيات: مدير القسم الاثنين، واللي فوقه مدير يشوف المهام اللي تنسند له
function orgTT(e){return curRole==='super'||(!!e&&((e.modules||[]).indexOf('team_tasks')!==-1||e.deptHead===true||orgMgrId(e)!=='admin'||(!!e.managerId&&e.managerId!=='admin')));}
function orgMods(e){return (e.modules||[]).concat(orgTT(e)?['team_tasks']:[],e.deptHead===true?['tasks']:[]).filter(function(m,i,a){return a.indexOf(m)===i;});}

// ── قوائم الاختيار ──
// المدير العام يوجّه مدراء الأقسام بس. cur: المحفوظ من قبل يبقى ظاهر عشان ما يضيع
function orgHeadOpts(cur){
  var L=orgHeads(),c=cur&&!L.some(function(e){return e.id===cur;})?(emps||[]).find(function(e){return e.id===cur;}):null;
  return L.map(function(e){return '<option value="'+UI.attr(e.id)+'"'+(e.id===cur?' selected':'')+'>'+esc(e.name)+' · '+esc(userTypeName(e))+'</option>';}).join('')+
    (c?'<option value="'+UI.attr(c.id)+'" selected>'+esc(c.name)+' (ليس مدير قسم)</option>':'');
}
function orgHeadHint(){
  if(curRole!=='super')return '';
  var n=orgLoose().length,none=!orgHeads().length;if(!none&&!n)return '';
  return '<div class="ui-hint mb-11">'+(none?'لا يوجد مدير قسم محدد بعد، والقائمة فارغة.':'يوجد '+arC(n,'موظف')+' بدون مدير قسم بعد.')+' <button type="button" class="bd-none c-brand fw-700 cur-pointer" style="background:none;padding:6px 2px;" onclick="closeM();modClick(\'org\',\'الهيكلة\',\'\')">تحديدهم من «الهيكلة»</button></div>';
}
// فلتر المهام: مدراء الأقسام، وتحتهم اللي عندهم مهام سابقة، عشان ما تختفي مهمة قديمة
function orgTaskFilterOpts(tasks){
  var ids={};(tasks||[]).forEach(function(t){ids[t.empId]=1;});
  var old=(emps||[]).filter(function(e){return ids[e.id]&&e.deptHead!==true;});
  return '<option value="">كل مدراء الأقسام</option>'+orgHeadOpts('')+(old.length?'<optgroup label="لديهم مهام سابقة">'+old.map(function(e){return '<option value="'+UI.attr(e.id)+'">'+esc(e.name)+'</option>';}).join('')+'</optgroup>':'');
}
// قوائم «المشرف» اللي تخص الفروع (تقرير يومي، زيارات، موظف فرع، مستودع): مشرفين الفروع والجودة بس، بدون حسابات الأقسام الإدارية
function orgSups(cur){return (emps||[]).filter(function(e){return !e.deleted&&(!isAdminKind(e)||e.id===cur);});}

// بطاقة مختصرة بدرجة الشخص: head مدير قسم، sup مشرف (مشرف فروع أو جودة، أو حساب تحته أحد)، mgr مديره المباشر لو محدد.
// تنكتب في دليل الفروع (js/core.js) لأن القسم الإداري ما يقرا بطاقات الأقسام الثانية
function orgPerson(e){
  var p={id:e.id,name:e.name||'',dept:_ciDeptOf(e)};
  if(e.deptHead===true)p.head=true;
  if(!isAdminKind(e)||(e.deptHead!==true&&(emps||[]).some(function(x){return !x.deleted&&x.managerId===e.id;})))p.sup=true;
  if(e.managerId)p.mgr=e.managerId;
  return p;
}
function orgAll(){return curRole==='supervisor'&&_isAdmUser()?((_brDir&&_brDir.people)||[]):(emps||[]).filter(function(e){return !e.deleted;}).map(orgPerson);}
// مدير القسم بقسمه، أو null
function orgDeptHead(d,not){return (d&&orgAll().find(function(p){return p.head&&p.dept===d&&p.id!==not;}))||null;}
// مدير القسم اللي فوق هذا الشخص (p من orgAll)، أو null لو هو مدير قسم أو تحت المدير العام مباشرة
function orgHeadAbove(p,n){
  if(!p||p.head||p.mgr==='admin'||(n=n||0)>10)return null;
  var m=p.mgr&&p.mgr!==p.id?orgAll().find(function(x){return x.id===p.mgr;}):null;
  if(m)return m.head?m:orgHeadAbove(m,n+1);
  return orgDeptHead(p.dept,p.id);
}
function orgMyHead(){return curRole==='supervisor'&&curUser?orgHeadAbove(orgPerson(curUser)):null;}

// ── شاشة «الهيكلة» (المدير العام) ──
function orgKids(id){return (emps||[]).filter(function(e){return !e.deleted&&e.id!==id&&orgMgrId(e)===id;});}
function orgSubsOf(id){return (subs||[]).filter(function(s){return !s.deleted&&s.supervisorId===id;});}
// اللي ما فوقهم مدير قسم: يوصلون للمدير العام مباشرة
function orgLoose(){return (emps||[]).filter(function(e){
  if(e.deleted||e.deptHead===true)return false;
  var x=e,n=0;while(x&&n++<20){var m=orgMgrId(x);if(m==='admin')return true;x=orgCard(m);if(x&&x.deptHead===true)return false;}
  return true;});}
async function orgInit(body){
  ORG.body=body||document.getElementById('org-body');if(curRole!=='super'||!ORG.body)return;
  ORG.body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{var r=await Promise.all([fbGet('employees',{fresh:true}),fbGet('subEmployees',{fresh:true}),loadLists(),attLvLoad()]);emps=r[0];subs=r[1];}
  catch(e){ORG.body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  await orgAccSync();orgRender();
}
function _orgRow(e,lvl){
  var kids=orgKids(e.id),sb=orgSubsOf(e.id),tag=e.deptHead===true?UI.chip('مدير قسم','ok'):(kids.length||sb.length||!isAdminKind(e))?UI.chip('مشرف','info'):UI.chip('موظف','neutral');
  return '<div class="org-row" style="--l:'+Math.min(lvl,3)+'" role="button" tabindex="0" data-id="'+UI.attr(e.id)+'" onclick="orgEdit(this.getAttribute(\'data-id\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(e.name)+'</b><div class="fs-12 c-text-2">'+
    esc([e.role||'',userTypeName(e),sb.length?sb.length+' من موظفي الفروع':''].filter(Boolean).join(' · '))+'</div></div>'+tag+'</div>';
}
function _orgTree(e,lvl,seen){
  if(seen[e.id])return '';seen[e.id]=1;
  return _orgRow(e,lvl)+orgKids(e.id).map(function(k){return _orgTree(k,lvl+1,seen);}).join('');
}
function orgRender(){
  var seen={},loose=orgLoose(),ids={};loose.forEach(function(e){ids[e.id]=1;});
  var h=orgDeptsHtml()+rlHtml()+UI.btn({label:'تعديل الأيقونات والأسماء',icon:'edit',variant:'soft',block:true,onclick:'uxOpen()'})+'<div class="mb-12"></div>'+orgLvHtml()+'<div class="fs-13 c-text-2 lh-1_7 mb-10">الرئيس التنفيذي يوجّه مدراء الأقسام، ومدير القسم يوجّه المشرف أو الموظف مباشرة. يُحدَّد مكان كل شخص بالضغط على اسمه.</div>';
  if(loose.length)h+='<div class="card p-12 mb-12"><b class="fs-14 c-warn">بدون مدير قسم ('+loose.length+')</b><div class="fs-12 c-text-2 mb-6">يتبعون الرئيس التنفيذي مباشرة حتى تحديد مدير لهم.</div>'+
    loose.filter(function(e){return !ids[orgMgrId(e)];}).map(function(e){return _orgTree(e,0,seen);}).join('')+'</div>';
  var hs=orgHeads(),top=hs.filter(function(e){var m=orgMgrId(e);return m==='admin'||ids[m];});
  top.concat(hs).forEach(function(e){if(!seen[e.id])h+='<div class="card p-12 mb-12">'+_orgTree(e,0,seen)+'</div>';});
  if(!hs.length)h+=UI.note('لا يوجد مدير قسم بعد. يُحدد من بطاقة المدير بخيار «مدير قسم».','info');
  var un=(subs||[]).filter(function(s){return !s.deleted&&!orgCard(s.supervisorId);}).length;
  if(un)h+='<div class="fs-12 c-warn mb-10">'+un+' من موظفي الفروع بدون مشرف. يُحدد المشرف من الإعدادات ← «الموظفون».</div>';
  ORG.body.innerHTML=h;
}
// الإجازة: مين يعتمدها (js/att.js، attCanLeave)
function orgLvHtml(){
  var hr=_att.lvMode==='hr',n=(emps||[]).filter(function(e){return !e.deleted&&(e.modules||[]).indexOf('att_all')>=0;}).length;
  return '<div class="card p-12 mb-12"><label class="flbl" for="og-lv">اعتماد الإجازات</label><select class="finp" id="og-lv" onchange="orgLvSave(this)"><option value="gm"'+(hr?'':' selected')+'>الرئيس التنفيذي، وموظف الفرع لدى مشرفه</option><option value="hr"'+(hr?' selected':'')+'>مدير القسم، ثم الموارد البشرية</option></select>'+
    (hr?'<div class="ui-hint">يصل إلى الرئيس التنفيذي: الإجازة المتعارضة مع إجازة مرفوعة قبلها، والخروج النهائي.</div>':'')+
    (hr&&!n?'<div class="fs-12 c-warn">لا يوجد حساب موارد بشرية، والموافقة النهائية لديك. يجب منح حسابهم قسم «دوام كل الموظفين».</div>':'')+'</div>';
}
async function orgLvSave(el){
  var m=el.value;if(!confirm(m==='hr'?'يوافق مدير القسم، ثم تعتمد الموارد البشرية نهائياً. ويصلك فقط: الإجازة المتعارضة مع إجازة أخرى، والخروج النهائي. تأكيد التغيير؟':'تعود الإجازات إلى اعتمادك، وموظف الفرع إلى مشرفه. تأكيد التغيير؟')){el.value=_att.lvMode||'gm';return;}
  try{await fbUp('appConfig','orgLeave',{mode:m,at:new Date().toISOString()});_att.lvMode=m;orgRender();}catch(e){el.value=_att.lvMode||'gm';alert('لم يُحفظ: '+(e&&e.message||''));}
}
function orgEdit(id){
  var e=orgCard(id);if(!e||curRole!=='super')return;ORG.edit=id;
  var opt=function(x){return '<option value="'+UI.attr(x.id)+'"'+(e.managerId===x.id?' selected':'')+'>'+esc(x.name)+'</option>';};
  var L=(emps||[]).filter(function(x){return !x.deleted&&x.id!==id;}),hs=L.filter(function(x){return x.deptHead===true;}),ot=L.filter(function(x){return x.deptHead!==true;});
  var au=orgMgrId(Object.assign({},e,{managerId:''})),an=au==='admin'?'الرئيس التنفيذي':(orgCard(au)||{}).name||'';
  showM('<div class="shtitle">'+esc(e.name)+'</div><div class="fs-12 c-text-2 ta-center mb-12">'+esc(userTypeName(e))+'</div>'+
    '<label class="d-flex ai-center gap-8 fs-14 fw-700 mb-12"><input type="checkbox" id="og-h"'+(e.deptHead===true?' checked':'')+' class="w-20 h-20"/> مدير قسم «'+esc(userTypeName(e))+'»</label>'+
    '<label class="flbl" for="og-m">مديره المباشر</label><select class="finp" id="og-m"><option value="">تلقائي ('+esc(an)+')</option><option value="admin"'+(e.managerId==='admin'?' selected':'')+'>الرئيس التنفيذي</option>'+
      (hs.length?'<optgroup label="مدراء الأقسام">'+hs.map(opt).join('')+'</optgroup>':'')+(ot.length?'<optgroup label="مشرف">'+ot.map(opt).join('')+'</optgroup>':'')+'</select>'+
    '<div class="ui-hint mb-11">المدير يسند المهام ويضبط الدوام وتصله الإجازات. ومدير القسم له نفس الصلاحية على من يتبع مشرفاً.</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="orgSave()">حفظ</button></div>');
}
async function orgSave(){
  var e=orgCard(ORG.edit);if(!e||curRole!=='super')return;
  var up={deptHead:document.getElementById('og-h').checked,managerId:document.getElementById('og-m').value};
  for(var m=up.managerId,n=0;m&&m!=='admin'&&n++<20;){if(m===e.id){alert('غير ممكن: هذا الشخص تابع له. يجب تغيير مديره أولاً.');return;}var c=orgCard(m);if(!c)break;m=orgMgrId(c);}
  if(up.deptHead&&e.deptHead!==true){var o=orgHeads().find(function(x){return x.id!==e.id&&orgDept(x)===orgDept(e);});
    if(o&&!confirm(o.name+' مدير القسم نفسه حالياً. إضافة مدير ثانٍ للقسم؟'))return;}
  var b=document.getElementById('fok');b.disabled=true;
  try{await fbUp('employees',e.id,up);Object.assign(e,up);closeM();orgRender();}
  catch(x){alert('لم يُحفظ: '+(x&&x.message||''));b.disabled=false;}
}

// ── الأقسام: إضافة، تغيير الاسم، الأيقونات، إخفاء وإرجاع ──
// محفوظة في appLists/main.userTypes (نفس «أنواع المستخدمين» في الإعدادات). بطاقة الموظف فيها رقم القسم مو اسمه،
// فتغيير الاسم يبان في كل مكان والسجلات القديمة تبقى مربوطة. الحذف إخفاء، واللي في القسم يبقون عليه.
// الهيكل الإداري المعتمد (ملف 28 ديسمبر 2026). أسماء الأقسام بس، والأشخاص يحددهم الرئيس التنفيذي من بطاقاتهم.
// القسم اللي له id أو kind موجود يبقى رقمه نفسه: يتغيّر اسمه ومكانه بس، فما تتغيّر شاشة ولا صلاحية لأحد.
// tpl = علامة القسم المعتمد، parent = القسم اللي يتبعه في العرض. m = كيف نعرف القسم الموجود من اسمه.
var ORG_TPL=[
  {k:'ops',n:'التشغيل والفروع والمعمل',id:'branch_oversight',kind:'branch_oversight'},
  {k:'branches',n:'الفروع',p:'ops',id:'branch',kind:'branch',m:/فروع|فرع/},
  {k:'lab',n:'المعمل',p:'ops',kind:'admin',m:/معمل/},
  {k:'drinks',n:'جودة المشروبات',id:'quality',kind:'quality',m:/جودة/},
  {k:'rest',n:'مطعم آرميما',kind:'admin',m:/مطعم/},
  {k:'mkt',n:'التسويق',kind:'admin',m:/تسويق/},
  {k:'sales',n:'المبيعات',kind:'admin',m:/مبيعات/},
  {k:'acc',n:'الحسابات',kind:'admin',m:/حسابات|محاسب/},
  {k:'pur',n:'المشتريات',p:'acc',kind:'admin',m:/مشتريات/},
  {k:'store',n:'المستودع',p:'acc',kind:'admin',m:/مستودع/}];
// القسم المعتمد من القائمة: بعلامته، وإلا برقمه الأصلي، وإلا باسمه نفسه، وإلا بكلمة من اسمه لو قسم واحد بس يطابقها.
// اسم فيه كلمتين من الهيكل («تسويق المطعم») أو قسمين لنفس الكلمة: ما نخمّن، يبقى القسم كما هو وينضاف المعتمد
function orgTplFind(L,t){
  var nm=function(x){return (x.name||'').trim();},free=L.filter(function(x){return !x.deleted&&!x.tpl&&(x.kind||'admin')===t.kind;}),
    other=function(x){return ORG_TPL.some(function(o){return o!==t&&(nm(x)===o.n||(o.m&&o.m.test(nm(x))));});},
    C=t.m?free.filter(function(x){return t.m.test(nm(x));}):[];
  return L.find(function(x){return x.tpl===t.k;})||(t.id?L.find(function(x){return x.id===t.id&&!x.tpl;}):null)||
    free.find(function(x){return nm(x)===t.n;})||(C.length===1&&!other(C[0])?C[0]:null);
}
// الفرق بين الموجود والمعتمد، والقائمة بعد التطبيق. ما ينحذف أي قسم: اللي مو في الهيكل يبقى آخر القائمة.
// القسم اللي سبق وتطابق (له tpl) ما نلمسه: لو تغيّر اسمه أو مكانه أو انخفى باليد بعدها يبقى زي ما اختاره الرئيس التنفيذي
function orgTplPlan(L0){
  var L=JSON.parse(JSON.stringify(L0||[])),rows=[],ids={},out=[],ren=[],n=0;
  ORG_TPL.forEach(function(t){
    var x=orgTplFind(L,t),o=x?JSON.parse(JSON.stringify(x)):null;
    if(!x){x={id:_leNewId()+(n++),kind:t.kind,mods:[]};L.push(x);}
    if(!x.tpl){x.tpl=t.k;x.name=t.n;if(t.p)x.parent=ids[t.p];else delete x.parent;delete x.deleted;}
    ids[t.k]=x.id;out.push(x);
    rows.push({t:t,id:x.id,name:x.name,old:o,act:!o?'new':o.tpl?(o.deleted?'hid':'same'):o.deleted?'back':o.name!==t.n?'name':'mark'});
  });
  var rest=L.filter(function(x){return out.indexOf(x)<0;});
  rest.forEach(function(x){if(!x.deleted&&out.some(function(y){return !y.deleted&&y.name===x.name;})){ren.push(x.name);x.name=x.name+' (سابق)';}});
  return {rows:rows,ren:ren,rest:rest.filter(function(x){return !x.deleted;}),out:out.concat(rest),todo:rows.filter(function(r){return r.act!=='same'&&r.act!=='hid';}).length};
}
function orgTplOpen(){
  if(curRole!=='super')return;
  var P=orgTplPlan(_listAll('userTypes')),ch={new:['جديد','ok'],back:['يعود من المخفي','warn'],name:['تغيير اسم','warn'],mark:['موجود','neutral'],same:['موجود','neutral'],hid:['مخفي','neutral']};
  showM('<div class="shtitle">مطابقة الأقسام مع الهيكل الإداري</div><div class="ui-hint mb-10">تُضاف الأقسام الناقصة وتُعدّل الأسماء فقط. لا ينتقل أي موظف، ولا تتغيّر أي صلاحية.</div>'+
    P.rows.map(function(r){return '<div class="org-row" style="--l:'+(r.t.p?1:0)+'"><div class="flex-1 minw-0"><b class="fs-14">'+esc(r.name)+'</b>'+
      (r.old&&r.old.name!==r.name?'<div class="fs-12 c-text-2">الاسم الحالي: '+esc(r.old.name)+'</div>':'')+'</div>'+UI.chip(ch[r.act][0],ch[r.act][1])+'</div>';}).join('')+
    (P.rest.length?'<div class="fs-12 c-text-2 lh-1_7 mt-10">غير مذكورة في الهيكل، وتبقى كما هي بموظفيها: '+esc(P.rest.map(function(x){return x.name;}).join('، '))+'.</div>':'')+
    (P.ren.length?'<div class="fs-12 c-text-2 lh-1_7">يُضاف «(سابق)» إلى الاسم المكرر: '+esc(P.ren.join('، '))+'.</div>':'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="orgTplApply()">تطبيق</button></div>');
}
async function orgTplApply(){
  if(curRole!=='super')return;var b=document.getElementById('fok');b.disabled=true;
  try{await _orgDeptWrite(function(L){var P=orgTplPlan(L);if(!P.todo)return false;L.length=0;P.out.forEach(function(x){L.push(x);});});closeM();orgRender();}
  catch(e){alert('لم يُحفظ: '+(e&&e.message||''));b.disabled=false;}
}
// ترتيب العرض: كل قسم وتحته اللي يتبعونه
function orgDeptTree(L){
  var has={},out=[];L.forEach(function(d){has[d.id]=1;});
  var top=L.filter(function(d){return !d.parent||!has[d.parent]||d.parent===d.id;});
  top.forEach(function(d){out.push({d:d,l:0});L.forEach(function(x){if(x.parent===d.id&&top.indexOf(x)<0)out.push({d:x,l:1});});});
  L.forEach(function(d){if(!out.some(function(o){return o.d===d;}))out.push({d:d,l:1});});
  return out;
}
// قسم الحسابات: المسؤول الثابت عن تقرير المستودع (js/warehouse.js)
// رقمه محفوظ في appLists/main.accDept مع قائمة الأقسام في نفس الكتابة، لأن قواعد الحماية تتأكد منه (accOn). الشاشة تقرا نفس الرقم، فما تفتح شي القواعد تمنعه
function orgAccDept(){var id=_lists.accDept;return id&&_listAll('userTypes').find(function(x){return x.id===id;})||null;}
// القسم المعتمد بعلامته، وإلا المحفوظ من قبل، وإلا اللي اسمه واضح. ولو انخفى قسمهم وما فيه غيره يبقى رقمه، لأن المخفي شاشات أهله تبقى كما هي
function orgAccId(L){
  L=L||[];var on=L.filter(function(x){return !x.deleted;}),tag=function(y){return y.tpl==='acc';},was=function(y){return y.id===_lists.accDept;},
    x=on.find(tag)||on.find(was)||orgTplFind(on,ORG_TPL.find(function(y){return y.k==='acc';}))||L.find(tag)||L.find(was);
  return x?x.id:'';
}
// أقسام انحفظت قبل وجود الرقم: ينكتب أول ما يفتح الرئيس التنفيذي «الهيكلة» أو «تقرير المستودع»
async function orgAccSync(){
  if(curRole!=='super'||orgAccId(_listAll('userTypes'))===(_lists.accDept||''))return;
  try{_lists=(await attDoc('appLists','main'))||{};var id=orgAccId(_listAll('userTypes'));if(id===(_lists.accDept||''))return;await fbUp('appLists','main',{accDept:id});_lists.accDept=id;}catch(e){console.warn('accDept',e);}
}
function orgDeptPeople(id){return (emps||[]).filter(function(e){return !e.deleted&&userTypeOf(e).id===id;});}
function orgDeptsHtml(){
  var L=userTypes(),gone=_listAll('userTypes').filter(function(x){return x.deleted;});
  return '<div class="card p-12 mb-12"><div class="d-flex jc-space-between ai-center gap-8 mb-6"><b class="fs-14">الأقسام ('+L.length+')</b>'+UI.btn({label:'إضافة قسم',icon:'plus',small:true,onclick:"orgDeptEdit('')"})+'</div>'+
    (orgTplPlan(_listAll('userTypes')).todo?UI.btn({label:'مطابقة الأقسام مع الهيكل الإداري',icon:'check',variant:'soft',block:true,onclick:'orgTplOpen()'})+'<div class="mb-8"></div>':'')+
    orgDeptTree(L).map(function(o){var d=o.d,p=orgDeptPeople(d.id),h=p.filter(function(e){return e.deptHead===true;});
      return '<div class="org-row" style="--l:'+o.l+'" role="button" tabindex="0" data-dept="'+UI.attr(d.id)+'" onclick="orgDeptEdit(this.getAttribute(\'data-dept\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(d.name)+'</b><div class="fs-12 c-text-2">'+
        esc([p.length?(p.length===1?'شخص واحد':p.length===2?'شخصان':p.length+(p.length<11?' أشخاص':' شخصاً')):'لا يوجد أحد بعد',h.length?'المدير: '+h.map(function(e){return e.name;}).join('، '):'',USER_KINDS[d.kind]!==d.name&&d.kind!=='admin'?USER_KINDS[d.kind]||'':''].filter(Boolean).join(' · '))+'</div></div>'+UI.icon('edit',16)+'</div>';}).join('')+
    gone.map(function(d){return '<div class="inc-gone"><span>'+esc(d.name)+' · مخفي</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:"orgDeptHide('"+d.id+"',false)"})+'</div>';}).join('')+'</div>';
}
function orgDeptEdit(id){
  if(curRole!=='super')return;ORG.dept=id;
  var d=_listAll('userTypes').find(function(x){return x.id===id;})||{name:'',kind:'admin',mods:[]},n=id?orgDeptPeople(id).length:0,md=d.mods||[];
  showM('<div class="shtitle">'+(id?'قسم «'+esc(d.name)+'»':'قسم جديد')+'</div><label class="flbl" for="od-n">اسم القسم</label><input class="finp" id="od-n" maxlength="40" value="'+UI.attr(d.name)+'" placeholder="مثال: خدمة العملاء"/>'+
    '<label class="flbl" for="od-k">طريقة عمله</label><select class="finp" id="od-k"'+(n?' disabled':'')+'>'+Object.keys(USER_KINDS).map(function(k){return '<option value="'+k+'"'+(d.kind===k?' selected':'')+'>'+USER_KINDS[k]+'</option>';}).join('')+'</select>'+
    (n?'<div class="ui-hint">لا يمكن تغيير طريقة العمل مع وجود موظفين في القسم، لأن شاشاتهم مبنية عليها.</div>':'')+
    _orgParentSel(d,id)+
    '<label class="flbl">الأيقونات الظاهرة له</label><div class="ui-hint">'+fieldModsHint()+'</div><div class="ut-mods mb-10" id="od-m">'+_utModsPick().map(function(m){return '<label class="ut-m"><input type="checkbox" value="'+UI.attr(m.id)+'"'+(md.indexOf(m.id)>=0?' checked':'')+'/> '+esc(m.n)+'</label>';}).join('')+'</div>'+
    (n?'<label class="ui-check"><span>تطبيق تغيير الأيقونات على الموجودين في القسم ('+n+')</span><input type="checkbox" id="od-all"/></label><div class="ui-hint">بدونها ينطبق على المضافين لاحقاً فقط. «الدخل اليومي» يُعدَّل من بطاقة كل موظف، لأنه يعرض أرقام الدخل.</div>':'')+
    (id?UI.btn({label:'إخفاء القسم',icon:'trash',variant:'danger-soft',small:true,onclick:"orgDeptHide('"+id+"',true)"}):'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="orgDeptSave()">حفظ</button></div>');
}
// «يتبع قسم»: للعرض والترتيب بس، وما يغيّر مدير أحد. القسم اللي تحته أقسام ما يصير تحت غيره
function _orgParentSel(d,id){
  var L=userTypes();if(id&&L.some(function(x){return x.parent===id;}))return '';
  return '<label class="flbl" for="od-p">يتبع قسم</label><select class="finp" id="od-p"><option value="">قسم رئيسي</option>'+L.filter(function(x){return x.id!==id&&!(x.parent&&L.some(function(y){return y.id===x.parent;}));}).map(function(x){
    return '<option value="'+UI.attr(x.id)+'"'+(d.parent===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select><div class="ui-hint">للترتيب فقط. المدير المباشر يُحدد من بطاقة كل شخص.</div>';
}
async function _orgDeptWrite(fn){
  _lists=(await attDoc('appLists','main'))||{}; // لو ما انقرت القائمة نوقف هنا، عشان ما نكتب نسخة قديمة فوق تعديل جهاز ثاني
  var L=JSON.parse(JSON.stringify(_listAll('userTypes')));if(fn(L)===false)return false;
  var acc=orgAccId(L);await fbUp('appLists','main',{userTypes:L,accDept:acc});_lists.userTypes=L;_lists.accDept=acc;return true;
}
async function orgDeptSave(){
  if(curRole!=='super')return;
  var id=ORG.dept,n=document.getElementById('od-n').value.trim(),k=document.getElementById('od-k').value,ps=document.getElementById('od-p'),all=!!(document.getElementById('od-all')||{}).checked;
  var m=[].map.call(document.querySelectorAll('#od-m input:checked'),function(c){return c.value;}),was=null;
  if(!n){alert('اسم القسم مطلوب');return;}
  if(userTypes().some(function(x){return x.id!==id&&x.name===n;})){alert('يوجد قسم بالاسم نفسه');return;}
  var b=document.getElementById('fok');b.disabled=true;
  try{
    await _orgDeptWrite(function(L){var d=L.find(function(x){return x.id===id;});if(!d){d={id:_leNewId(),kind:k};L.push(d);}was=(d.mods||[]).slice();d.name=n;if(ps){if(ps.value)d.parent=ps.value;else delete d.parent;}if(!id||!orgDeptPeople(id).length)d.kind=k;d.mods=m;});
    var add=m.filter(function(x){return was.indexOf(x)<0&&x!=='income';}),rem=was.filter(function(x){return m.indexOf(x)<0&&x!=='income';}),bad=[];
    if(id&&all&&(add.length||rem.length)){
      var P=orgDeptPeople(id);
      for(var i=0;i<P.length;i++){var o=P[i].modules||[],x=o.filter(function(y){return rem.indexOf(y)<0;}).concat(add.filter(function(y){return o.indexOf(y)<0;}));
        if(JSON.stringify(x)===JSON.stringify(o))continue;try{await fbUp('employees',P[i].id,{modules:x});P[i].modules=x;}catch(e){bad.push(P[i].name);}}
    }
    closeM();orgRender();if(bad.length)alert('تم حفظ القسم، ولم تتغيّر الأيقونات عند: '+bad.join('، ')+'. الرجاء فتحه والحفظ مرة أخرى.');
  }catch(e){alert('لم يُحفظ: '+(e&&e.message||''));b.disabled=false;}
}
async function orgDeptHide(id,hide){
  if(curRole!=='super')return;var d=_listAll('userTypes').find(function(x){return x.id===id;});if(!d)return;var n=orgDeptPeople(id).length;
  if(hide&&userTypes().length<2){alert('يجب بقاء قسم واحد على الأقل');return;}
  if(hide&&!confirm('إخفاء قسم «'+d.name+'»؟ يختفي من الاختيار'+(n?'، والموجودون فيه ('+n+') يبقون عليه وشاشاتهم كما هي':'')+'. يمكن إرجاعه من الشاشة نفسها.'))return;
  try{await _orgDeptWrite(function(L){var x=L.find(function(y){return y.id===id;});if(!x)return false;if(hide)x.deleted=true;else delete x.deleted;});closeM();orgRender();}catch(e){alert('لم يُحفظ: '+(e&&e.message||''));}
}
