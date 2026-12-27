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
    (c?'<option value="'+UI.attr(c.id)+'" selected>'+esc(c.name)+' (مو مدير قسم)</option>':'');
}
function orgHeadHint(){
  if(curRole!=='super')return '';
  var n=orgLoose().length,none=!orgHeads().length;if(!none&&!n)return '';
  return '<div class="ui-hint mb-11">'+(none?'ما فيه مدير قسم محدد لسه، فالقائمة فاضية.':'فيه '+n+' ما لهم مدير قسم لسه.')+' <button type="button" class="bd-none c-brand fw-700 cur-pointer" style="background:none;padding:6px 2px;" onclick="closeM();modClick(\'org\',\'الهيكلة\',\'\')">حددهم من «الهيكلة»</button></div>';
}
// فلتر المهام: مدراء الأقسام، وتحتهم اللي عندهم مهام سابقة، عشان ما تختفي مهمة قديمة
function orgTaskFilterOpts(tasks){
  var ids={};(tasks||[]).forEach(function(t){ids[t.empId]=1;});
  var old=(emps||[]).filter(function(e){return ids[e.id]&&e.deptHead!==true;});
  return '<option value="">كل مدراء الأقسام</option>'+orgHeadOpts('')+(old.length?'<optgroup label="عندهم مهام سابقة">'+old.map(function(e){return '<option value="'+UI.attr(e.id)+'">'+esc(e.name)+'</option>';}).join('')+'</optgroup>':'');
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
  ORG.body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{var r=await Promise.all([fbGet('employees',{fresh:true}),fbGet('subEmployees',{fresh:true}),loadLists(),attLvLoad()]);emps=r[0];subs=r[1];}
  catch(e){ORG.body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  orgRender();
}
function _orgRow(e,lvl){
  var kids=orgKids(e.id),sb=orgSubsOf(e.id),tag=e.deptHead===true?UI.chip('مدير قسم','ok'):(kids.length||sb.length||!isAdminKind(e))?UI.chip('مشرف','info'):UI.chip('موظف','neutral');
  return '<div class="org-row" style="--l:'+Math.min(lvl,3)+'" role="button" tabindex="0" data-id="'+UI.attr(e.id)+'" onclick="orgEdit(this.getAttribute(\'data-id\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(e.name)+'</b><div class="fs-12 c-text-2">'+
    esc([e.role||'',userTypeName(e),sb.length?sb.length+' من موظفين الفروع':''].filter(Boolean).join(' · '))+'</div></div>'+tag+'</div>';
}
function _orgTree(e,lvl,seen){
  if(seen[e.id])return '';seen[e.id]=1;
  return _orgRow(e,lvl)+orgKids(e.id).map(function(k){return _orgTree(k,lvl+1,seen);}).join('');
}
function orgRender(){
  var seen={},loose=orgLoose(),ids={};loose.forEach(function(e){ids[e.id]=1;});
  var h=orgLvHtml()+'<div class="fs-13 c-text-2 lh-1_7 mb-10">المدير العام يوجّه مدراء الأقسام، ومدير القسم يوجّه المشرف أو الموظف مباشرة. اضغط على أي اسم وحدد مكانه.</div>';
  if(loose.length)h+='<div class="card p-12 mb-12"><b class="fs-14 c-warn">ما لهم مدير قسم ('+loose.length+')</b><div class="fs-12 c-text-2 mb-6">تحت المدير العام مباشرة لين تحدد لهم.</div>'+
    loose.filter(function(e){return !ids[orgMgrId(e)];}).map(function(e){return _orgTree(e,0,seen);}).join('')+'</div>';
  var hs=orgHeads(),top=hs.filter(function(e){var m=orgMgrId(e);return m==='admin'||ids[m];});
  top.concat(hs).forEach(function(e){if(!seen[e.id])h+='<div class="card p-12 mb-12">'+_orgTree(e,0,seen)+'</div>';});
  if(!hs.length)h+=UI.note('ما فيه مدير قسم لسه. اضغط على اسم المدير وعلّم «مدير قسم».','info');
  var un=(subs||[]).filter(function(s){return !s.deleted&&!orgCard(s.supervisorId);}).length;
  if(un)h+='<div class="fs-12 c-warn mb-10">'+un+' من موظفين الفروع بدون مشرف. حدد مشرفهم من الإعدادات، الموظفين.</div>';
  ORG.body.innerHTML=h;
}
// الإجازة: مين يعتمدها (js/att.js، attCanLeave)
function orgLvHtml(){
  var hr=_att.lvMode==='hr',n=(emps||[]).filter(function(e){return !e.deleted&&(e.modules||[]).indexOf('att_all')>=0;}).length;
  return '<div class="card p-12 mb-12"><label class="flbl" for="og-lv">مين يعتمد الإجازات؟</label><select class="finp" id="og-lv" onchange="orgLvSave(this)"><option value="gm"'+(hr?'':' selected')+'>المدير العام، وموظف الفرع عند مشرفه</option><option value="hr"'+(hr?' selected':'')+'>مدير القسم، ثم الموارد البشرية</option></select>'+
    (hr&&!n?'<div class="fs-12 c-warn">ما فيه حساب موارد بشرية لسه، فالموافقة النهائية تبقى عندك. أعطِ حسابهم قسم «دوام كل الموظفين».</div>':'')+'</div>';
}
async function orgLvSave(el){
  var m=el.value;if(!confirm(m==='hr'?'الإجازة تصير: مدير القسم يوافق، وبعده الموارد البشرية توافق نهائي، بدون ما تمر عليك. نغيّرها؟':'الإجازات ترجع لاعتمادك أنت، وموظف الفرع عند مشرفه. نغيّرها؟')){el.value=_att.lvMode||'gm';return;}
  try{await fbUp('appConfig','orgLeave',{mode:m,at:new Date().toISOString()});_att.lvMode=m;orgRender();}catch(e){el.value=_att.lvMode||'gm';alert('ما انحفظ: '+(e&&e.message||''));}
}
function orgEdit(id){
  var e=orgCard(id);if(!e||curRole!=='super')return;ORG.edit=id;
  var opt=function(x){return '<option value="'+UI.attr(x.id)+'"'+(e.managerId===x.id?' selected':'')+'>'+esc(x.name)+'</option>';};
  var L=(emps||[]).filter(function(x){return !x.deleted&&x.id!==id;}),hs=L.filter(function(x){return x.deptHead===true;}),ot=L.filter(function(x){return x.deptHead!==true;});
  var au=orgMgrId(Object.assign({},e,{managerId:''})),an=au==='admin'?'المدير العام':(orgCard(au)||{}).name||'';
  showM('<div class="shtitle">'+esc(e.name)+'</div><div class="fs-12 c-text-2 ta-center mb-12">'+esc(userTypeName(e))+'</div>'+
    '<label class="d-flex ai-center gap-8 fs-14 fw-700 mb-12"><input type="checkbox" id="og-h"'+(e.deptHead===true?' checked':'')+' class="w-20 h-20"/> مدير قسم «'+esc(userTypeName(e))+'»</label>'+
    '<label class="flbl" for="og-m">مديره المباشر</label><select class="finp" id="og-m"><option value="">تلقائي ('+esc(an)+')</option><option value="admin"'+(e.managerId==='admin'?' selected':'')+'>المدير العام</option>'+
      (hs.length?'<optgroup label="مدراء الأقسام">'+hs.map(opt).join('')+'</optgroup>':'')+(ot.length?'<optgroup label="مشرف">'+ot.map(opt).join('')+'</optgroup>':'')+'</select>'+
    '<div class="ui-hint mb-11">مديره يعطيه المهام ويضبط دوامه وتوصله إجازاته. لو تحت مشرف، مدير القسم يقدر عليه بعد.</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="orgSave()">حفظ</button></div>');
}
async function orgSave(){
  var e=orgCard(ORG.edit);if(!e||curRole!=='super')return;
  var up={deptHead:document.getElementById('og-h').checked,managerId:document.getElementById('og-m').value};
  for(var m=up.managerId,n=0;m&&m!=='admin'&&n++<20;){if(m===e.id){alert('ما ينفع: هذا الشخص تحته هو. غيّر مدير هذا الشخص أول.');return;}var c=orgCard(m);if(!c)break;m=orgMgrId(c);}
  if(up.deptHead&&e.deptHead!==true){var o=orgHeads().find(function(x){return x.id!==e.id&&orgDept(x)===orgDept(e);});
    if(o&&!confirm(o.name+' مدير نفس القسم الحين. يصير للقسم مديرين؟'))return;}
  var b=document.getElementById('fok');b.disabled=true;
  try{await fbUp('employees',e.id,up);Object.assign(e,up);closeM();orgRender();}
  catch(x){alert('ما انحفظ: '+(x&&x.message||''));b.disabled=false;}
}
