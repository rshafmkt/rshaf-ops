// ══ الخروج النهائي، و«كل الموظفين» لمدير التشغيل ══
// بطاقة موظف الفرع: finalExitDate = أول يوم ما يداوم فيه. من ذاك اليوم يختفي من القوايم والتقييمات، ويبقى في تقارير الأيام اللي قبله.
// مدير التشغيل يرفع الطلب (leaveRequests بنوع final_exit)، والمدير العام يعتمده أو يسجّله مباشرة. كلمة سره تتقفل يوم الخروج.
// fbGet (js/core.js) يفصل اللي خرجوا عن باقي الموظفين، فكل الشاشات تاخذ القايمة بدونهم.
// نقل الموظفين وقراءة الكل: لمن له «نقل» و«قراءة الكل» في «الموظفون» (js/userroles.js)، ومدير التشغيل يقرا الكل من قبل
var _subsOut=[],FX={busy:false,f:'',b:'',q:''};
function fxSplit(l){var t=bizDate(),on=[],out=[];(l||[]).forEach(function(s){(bzGone(s,t)?out:on).push(s);});_subsOut=out;return on;}
// الموظفين زي ما كانوا في يوم معيّن: الحاليين، ومعهم اللي خرجوا بعد ذاك اليوم
function fxSubs(day){return (subs||[]).concat(_subsOut.filter(function(s){return !(subs||[]).some(function(x){return x.id===s.id;});})).filter(function(s){return !s.deleted&&!bzGone(s,day);});}
function fxFind(id){return (subs||[]).concat(_subsOut).find(function(x){return x.id===id;})||null;}
function fxIs(r){return !!r&&r.type==='final_exit';}
function fxTag(s){return s&&s.finalExitDate&&!bzGone(s)?'<div class="fs-11 fw-700 c-bad mt-2">'+ic('logout')+'خروج نهائي من '+rsD(s.finalExitDate)+'</div>':'';}
function fxResplit(){var a=(subs||[]).concat(_subsOut.filter(function(s){return !(subs||[]).some(function(x){return x.id===s.id;});}));subs=fxSplit(a);fbInvalidate('subEmployees');}

// ── النموذج: مدير التشغيل يطلب، والمدير العام يسجّل على طول ──
function fxForm(){
  var gm=curRole==='super';if(!gm&&!_isOpsMgr(curUser))return;
  var wait={};_lvReqs.forEach(function(r){if(fxIs(r)&&r.status==='pending')wait[r.subId]=1;});
  var G={};subs.filter(function(s){return !s.isLabEmp&&!s.finalExitDate&&!wait[s.id];}).sort(function(a,b){return String(a.name||'').localeCompare(String(b.name||''),'ar');}).forEach(function(s){var k=s.supervisorId?_empName(s.supervisorId):'بدون مشرف';(G[k]=G[k]||[]).push(s);});
  showM('<div class="shtitle">خروج نهائي</div><div class="ui-hint mb-10">من هذا اليوم يختفي من القوائم والتقييمات، وتُوقف كلمة سره. تبقى سجلاته السابقة'+(gm?'':'، ويعتمد الرئيس التنفيذي الطلب أولاً')+'.</div>'+
    '<label class="flbl" for="fx-s">الموظف</label><select class="finp" id="fx-s"><option value="">الرجاء اختيار الموظف</option>'+Object.keys(G).map(function(g){return '<optgroup label="'+UI.attr(g)+'">'+G[g].map(function(s){return '<option value="'+UI.attr(s.id)+'">'+esc(s.name)+'</option>';}).join('')+'</optgroup>';}).join('')+'</select>'+
    '<label class="flbl" for="fx-d">أول يوم بدون دوام</label><input class="finp" id="fx-d" type="date" value="'+bizDate()+'"/>'+
    '<label class="flbl" for="fx-n">ملاحظة (اختياري)</label><input class="finp" id="fx-n" maxlength="200"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="fxSend()">'+(gm?'تسجيل الخروج':'إرسال للاعتماد')+'</button></div>');
}
async function fxSend(){
  if(FX.busy)return;var gm=curRole==='super',id=document.getElementById('fx-s').value,d=document.getElementById('fx-d').value,n=document.getElementById('fx-n').value.trim(),s=subs.find(function(x){return x.id===id;});
  if(!s){alert('الرجاء اختيار الموظف');return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){alert('التاريخ مطلوب');return;}
  if(!confirm((gm?'تسجيل':'طلب')+' خروج نهائي لـ '+s.name+' من '+d+'؟'))return;
  FX.busy=true;document.getElementById('fok').disabled=true;var now=new Date().toISOString();
  var r={type:'final_exit',subId:id,subName:s.name||'',supId:s.supervisorId||'',supName:s.supervisorId?_empName(s.supervisorId):'',start:d,end:d,note:n,status:'pending',requestedBy:gm?'admin':curUser.id,requestedByName:gm?'الإدارة':curUser.name,createdAt:now};
  try{
    if(gm){await fxSet(s,d,n);r.status='approved';r.decidedAt=now;}
    await fbAdd('leaveRequests',r);closeM();
    alert(gm?'تم حفظ الخروج النهائي لـ '+s.name:'أُرسل الطلب إلى الرئيس التنفيذي');
    if(gm)await initLeavesAdmin();else renderLvOps();
  }catch(e){alert('لم يُحفظ: '+(e&&e.message||'الرجاء المحاولة مرة أخرى'));var b=document.getElementById('fok');if(b)b.disabled=false;}
  finally{FX.busy=false;}
}
async function fxSet(s,d,n){
  var up={finalExitDate:d,finalExitAt:new Date().toISOString(),finalExitNote:n||''};
  await fbUp('subEmployees',s.id,up);Object.assign(s,up);if(bzGone(s))await fxLock(s);fxResplit();
}
// يقفل كلمة سره: ينحذف حساب الدخول، وسجل حضوره يبقى
async function fxLock(s){
  var a=s.att||{};await pcKill(await _pcOld('staff','subId',s.id,a.uid||'',''));
  if(a.uid){var na=Object.assign({},a,{uid:''});await fbUp('subEmployees',s.id,{att:na});s.att=na;}
}
// خروج بتاريخ جاي: يتقفل أول ما يفتح المدير العام النظام بعد التاريخ
async function fxSweep(){
  if(curRole!=='super')return;var L=_subsOut.filter(function(s){return s.att&&s.att.uid;});
  for(var i=0;i<L.length;i++)try{await fxLock(L[i]);}catch(e){console.warn('exit lock',e);}
}
async function fxApprove(r){
  var s=subs.find(function(x){return x.id===r.subId;});if(!s){alert('الموظف غير موجود في القائمة');return;}
  if(FX.busy||!confirm('اعتماد الخروج النهائي لـ '+r.subName+' من '+rsD(r.start)+'؟ من هذا اليوم يختفي من القوائم وتُوقف كلمة سره.'))return;FX.busy=true;
  try{await fxSet(s,r.start,r.note);var up={status:'approved',decidedAt:new Date().toISOString()};await fbUp('leaveRequests',r.id,up);Object.assign(r,up);}
  catch(e){alert('لم يكتمل الاعتماد: '+(e&&e.message||'')+'. الرجاء الضغط على «اعتماد» مرة أخرى.');return;}
  finally{FX.busy=false;}
  _lvAdminBadge(true);renderLeavesAdmin();
}
function fxList(gm){
  var L=(subs||[]).concat(_subsOut).filter(function(s){return s.finalExitDate;}).sort(function(a,b){return a.finalExitDate<b.finalExitDate?1:-1;});
  if(!L.length)return UI.empty('employees','لا توجد حالات خروج نهائي');
  return L.map(function(s,i){var g=bzGone(s);
    return UI.card(UI.head(esc(s.name),(g?'خرج ':'يخرج ')+rsD(s.finalExitDate)+(s.supervisorId?' · المشرف: '+esc(_empName(s.supervisorId)):''),UI.chip(g?'خرج':'قادم',g?'neutral':'warn'))+(s.finalExitNote?UI.note(esc(s.finalExitNote),'neutral','message'):'')+
      (gm?UI.row(UI.btn({label:'إلغاء الخروج',icon:'refresh',variant:'ghost',small:true,onclick:"fxUndo('"+UI.attr(s.id)+"')"})):''),{i:i});}).join('');
}
async function fxUndo(id){
  var s=fxFind(id);if(!s||curRole!=='super'||FX.busy)return;var lk=bzGone(s)&&(s.att||{}).enabled;
  if(!confirm('إلغاء الخروج النهائي لـ '+s.name+' وإعادته إلى القوائم؟'))return;FX.busy=true;
  try{var up={finalExitDate:'',finalExitAt:'',finalExitNote:''};await fbUp('subEmployees',id,up);Object.assign(s,up);}catch(e){alert('لم يُحفظ: '+(e&&e.message||''));return;}finally{FX.busy=false;}
  fxResplit();renderLeavesAdmin();if(lk&&!(s.att||{}).uid)alert('تمت إعادة '+s.name+'. يجب إدخال كلمة سر جديدة له من «بيانات الموظفين»، لتوقف القديمة.');
}

// ── «كل الموظفين»: مدير التشغيل يشوف موظفين كل الفروع، ويطبع، وينقل ──
function omTabs(all){return UI.tabs([['','موظفو القسم'],['1','كل الموظفين']],all?'1':'','omTab');}
function omTab(v){window._omAll=v==='1';renderSupEmployees(document.getElementById('sup-mod-body'));}
function omSee(){return curRole==='supervisor'&&!!curUser&&(_isOpsMgr(curUser)||acGrant('employees','R'));}
function omCanMove(){return curRole==='supervisor'&&acGrant('employees','m');}
function omSet(k,v){FX[k]=v;omAll(document.getElementById('sup-mod-body'));}
function omList(){
  var q=FX.q.trim();
  return subs.filter(function(s){if(s.isLabEmp||s.deleted)return false;var b=bzOf(s);
    if(FX.f&&s.supervisorId!==FX.f)return false;
    if(FX.b==='__miss'?!bzMiss(s):FX.b&&(b.bid||b.name)!==FX.b)return false;
    return !q||String(s.name||'').indexOf(q)>=0;
  }).sort(function(a,b){var x=bzOf(a),y=bzOf(b);return (x.name||'يي').localeCompare(y.name||'يي','ar')||x.sh.localeCompare(y.sh)||String(a.name||'').localeCompare(String(b.name||''),'ar');});
}
function omAll(body){
  if(!body||!omSee())return;
  // القسم الإداري: البطاقات ما تتحمل عنده من البداية
  if(_isAdmUser()&&!FX.full){body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';Promise.all([fbGet('employees'),fbGet('subEmployees')]).then(function(r){emps=r[0];subs=r[1];FX.full=true;omAll(body);},function(){body.innerHTML='<div class="empty-st">تعذّر التحميل</div>';});return;}
  var all=subs.filter(function(s){return !s.isLabEmp&&!s.deleted;}),L=omList(),B={};all.forEach(function(s){var b=bzOf(s);if(b.name)B[b.bid||b.name]=b.bid===BZ_DRV?'السائقين':b.name;});
  var sel=function(k,lbl,first,o){return '<select class="m-0 flex-1 finp" aria-label="'+lbl+'" onchange="omSet(\''+k+'\',this.value)"><option value="">'+first+'</option>'+o.map(function(x){return '<option value="'+UI.attr(x[0])+'"'+(FX[k]===x[0]?' selected':'')+'>'+esc(x[1])+'</option>';}).join('')+'</select>';};
  body.innerHTML=omTabs(true)+bzTools()+bzBanner(all,"omSet('b','__miss')")+
    '<div class="d-flex gap-6 mb-8">'+sel('f','المشرف','كل المشرفين',(emps||[]).filter(function(e){return all.some(function(s){return s.supervisorId===e.id;});}).map(function(e){return [e.id,e.name];}))+
    sel('b','الفرع','كل الفروع',Object.keys(B).sort(function(a,b){return B[a].localeCompare(B[b],'ar');}).map(function(k){return [k,B[k]];}).concat([['__miss','الفرع أو الشفت مطلوب']]))+'</div>'+
    '<input class="finp" aria-label="بحث بالاسم" placeholder="بحث بالاسم" value="'+UI.attr(FX.q)+'" onchange="omSet(\'q\',this.value)"/><div class="fs-11 c-text-3 mb-8">'+L.length+' من '+arC(all.length,'موظف',1)+'</div>'+
    (L.length?L.map(function(s){return '<div class="card"'+(bzMiss(s)?' style="'+RED_BOX+'"':'')+'><div class="crow"><div class="fs-18 av a1">'+ic('user',0,1)+'</div><div class="ci"><div class="cn">'+esc(s.name)+(isOnLeave(s)?' <span class="leavebadge">'+ic('leaves',0,1)+'</span>':'')+'</div><div class="cs">'+esc(s.role||'موظف فرع')+' · المشرف: '+esc(s.supervisorId?_empName(s.supervisorId):'غير محدد')+'</div>'+bzLine(s)+fxTag(s)+'</div>'+
      (omCanMove()?'<div class="sbbtns"><button class="c-brand bg-brand-soft sbbtn" data-id="'+UI.attr(s.id)+'" onclick="omMove(this.getAttribute(\'data-id\'))">نقل</button></div>':'')+'</div></div>';}).join(''):UI.empty('employees','لا يوجد موظفون بهذا الاختيار'));
}
function omMove(id){var s=subs.find(function(x){return x.id===id;});if(s&&omCanMove())moveSub(id,esc(s.name));}
