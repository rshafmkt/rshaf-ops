// ══ المهام بالصلاحيات الثمان ══ (js/userroles.js، والقواعد grant('tasks', ...) في firestore.rules)
// قراءة الكل: تبويب «كل المهام». إنشاء وتعديل ونقل واعتماد وحذف وتصدير: كل زر لحاله.
// الحذف ما يمسح: del = {at, by, byName, st: حالتها قبل}، وحالتها تصير «ملغاة» عشان السكربت ما يصعّدها. «محذوف» للمدير العام بس: استرجاع، أو حذف نهائي.
var TK={all:'',f:'',busy:false},_tkGone=[];
// كل قراءة للمهام تمر من هنا (js/core.js): المحذوف ما يدخل في أي قايمة ولا تقرير ولا تنبيه
function tkSplit(docs){_tkGone=docs.filter(function(t){return t.del;});return docs.filter(function(t){return !t.del;});}
function tkBody(){return document.getElementById(curRole==='super'?'tasks-body':'sup-mod-body');}
function tkRefresh(){var b=tkBody();if(!b)return;if(curRole==='super')renderTasksAdmin(b);else if(window._supModId==='tasks')renderSupTasksPage(b);}
// الأشخاص: بطاقات الموظفين عند المدير ومشرف الفروع، ودليل الأسماء بس (branchDir) عند الأقسام الإدارية
function tkPeople(){
  var o={},L=[];(emps||[]).forEach(function(e){if(!e.deleted&&!o[e.id]){o[e.id]=1;L.push({id:e.id,name:e.name||'',dept:userTypeName(e),head:e.deptHead===true});}});
  ((_brDir&&_brDir.people)||[]).forEach(function(p){if(!o[p.id]){o[p.id]=1;L.push({id:p.id,name:p.name||'',dept:listName('userTypes',p.dept)||'',head:!!p.head});}});
  return L.sort(function(a,b){return (b.head?1:0)-(a.head?1:0)||a.name.localeCompare(b.name,'ar');});
}
function tkName(id){var p=tkPeople().find(function(x){return x.id===id;});return p?p.name:'';}
function tkPeopleOpts(cur){return tkPeople().map(function(p){return '<option value="'+UI.attr(p.id)+'"'+(p.id===cur?' selected':'')+'>'+esc(p.name)+(p.dept?' · '+esc(p.dept):'')+(p.head?' (مدير قسم)':'')+'</option>';}).join('');}
// مهمته هو ما يعدّلها ولا يعتمدها. وما يعتمد مهمة هو أنشأها (نفس القواعد)
function tkCan(t,l){
  if(curRole==='super')return true;if(!curUser||!acGrant('tasks',l))return false;var me=curUser.id;
  if(l==='a')return t.empId!==me&&t.createdBy!==me;if(l==='m')return t.empId!==me||t.createdBy===me;return l==='e'||l==='d'?t.empId!==me:true;
}
function tkCardBtns(t){
  if(_taskClosed(t)&&!tkCan(t,'d'))return '';var id=UI.attr(t.id),b=[],B=function(l,f,c,i){b.push('<button data-id="'+id+'" onclick="'+f+'(this.getAttribute(\'data-id\'))" class="flex-1 p-7-10 bd-none r-7 fs-11 fw-700 cur-pointer '+c+'">'+ic(i)+l+'</button>');};
  if(!_taskClosed(t)&&tkCan(t,'e'))B('تعديل','tkEditForm','bg-surface-2 c-text','edit');
  if(!_taskClosed(t)&&tkCan(t,'m'))B('نقل','tkMoveForm','bg-brand-soft c-brand','refresh');
  if(tkCan(t,'d'))B('حذف','tkDel','bg-bad-soft c-bad','trash');
  return b.length?'<div class="d-flex gap-6 mt-9 bdt-1-solid-border pt-9">'+b.join('')+'</div>':'';
}
// ── الشريط فوق: التبويبات والأزرار ──
function tkTabs(){
  var gm=curRole==='super',T=gm?[['','المهام'],['trash','محذوف'+(_tkGone.length?' ('+_tkGone.length+')':'')]]:[['','مهامي'],['all','كل المهام']];
  return gm||acGrant('tasks','R')?UI.tabs(T,TK.all,'tkTab'):'';
}
function tkTab(v){TK.all=v;tkRefresh();}
function tkTools(){
  var b=[];if(acGrant('tasks','c'))b.push(UI.btn({label:'إضافة مهمة',icon:'plus',onclick:'openAddTaskModal()'}));
  if((curRole==='super'||TK.all==='all')&&acGrant('tasks','x'))b.push(UI.btn({label:'تصدير Excel',icon:'download',variant:'ok-soft',onclick:'tkXls()'}));
  return b.length?'<div class="d-grid gap-8 mb-12" style="grid-template-columns:repeat('+b.length+',1fr)">'+b.join('')+'</div>':'';
}
function tkFilter(){
  var o={};(_tasks||[]).forEach(function(t){o[t.empId]=1;});
  return '<select class="finp" aria-label="الموظف" onchange="TK.f=this.value;tkRefresh()"><option value="">كل الموظفين</option>'+tkPeople().filter(function(p){return o[p.id];}).map(function(p){return '<option value="'+UI.attr(p.id)+'"'+(TK.f===p.id?' selected':'')+'>'+esc(p.name)+'</option>';}).join('')+'</select>';
}
// اللي له «قراءة الكل» يقرا الكل. واللي بطاقته قديمة زي ما كان. والباقي: المسندة له، واللي أنشأها، واللي يراجعها
async function tkFetch(fresh){
  var all=curRole==='super'||acGrant('tasks','R')||(!_isAdmUser()&&!_acList(curUser));if(all)return fbGet('tasks',fresh?{fresh:true}:null);
  var me=curUser.id,q=[opsQuery('tasks',[['empId','EQUAL',me]])];if(_acList(curUser)){q.push(opsQuery('tasks',[['createdBy','EQUAL',me]]),opsQuery('tasks',[['reviewerId','EQUAL',me]]));}
  var o={},L=[];(await Promise.all(q)).forEach(function(r){r.forEach(function(t){if(!o[t.id]){o[t.id]=1;L.push(t);}});});return L;
}
// كل كتابة هنا تنكتب في سجل التعديلات مع نفس العملية
async function _tkWrite(id,up,t){
  window._tkAu=1;try{await fbUp('tasks',id,up);if(t)Object.assign(t,up);}finally{window._tkAu=0;}
}
function _tkLog(t,note){return tfLogAdd(t,t.status,note);}
function tkEditForm(id){
  var t=_tfFind(id);if(!t||!tkCan(t,'e'))return;
  showM('<div class="shtitle">تعديل المهمة</div><label class="flbl" for="tk-t">العنوان</label><input class="finp" id="tk-t" maxlength="150" value="'+UI.attr(t.title||'')+'"/>'+
    '<label class="flbl" for="tk-d">التفاصيل</label><textarea class="finp" id="tk-d" rows="3">'+esc(t.description||'')+'</textarea>'+
    '<div class="d-grid cols-1fr-1fr gap-10"><div><label class="flbl" for="tk-n">المدة (أيام)</label><input class="finp" id="tk-n" type="number" min="1" max="90" value="'+(+t.deadlineDays||7)+'"/></div><div><label class="flbl" for="tk-i">قيمة الخصم</label><input class="finp" id="tk-i" type="number" min="0" max="100" value="'+(+t.importance||0)+'"/></div></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" data-id="'+UI.attr(id)+'" onclick="tkEditSave(this.getAttribute(\'data-id\'))">حفظ</button></div>');
}
async function tkEditSave(id){
  var t=_tfFind(id),g=function(i){return document.getElementById(i).value.trim();},n=parseInt(g('tk-n')),k=parseInt(g('tk-i')||'0');if(!t||!tkCan(t,'e')||TK.busy)return;
  if(!g('tk-t')){alert('العنوان مطلوب');return;}if(!(n>=1&&n<=90)||!(k>=0&&k<=100)){alert('المدة من 1 إلى 90 يوماً، والخصم من 0 إلى 100');return;}
  var up={title:g('tk-t'),description:g('tk-d'),deadlineDays:n,importance:k},ch=[up.title!==t.title?'العنوان':'',up.description!==(t.description||'')?'التفاصيل':'',n!==+t.deadlineDays?'المدة '+(+t.deadlineDays||0)+' ← '+n:'',k!==(+t.importance||0)?'الخصم '+(+t.importance||0)+' ← '+k:''].filter(Boolean);
  if(!ch.length){closeM();return;}up.updatedAt=new Date().toISOString();up.log=_tkLog(t,'تعديل: '+ch.join('، '));await _tkGo(function(){return _tkWrite(id,up,t);});
}
function tkMoveForm(id){
  var t=_tfFind(id);if(!t||!tkCan(t,'m'))return;
  showM('<div class="shtitle">نقل المهمة</div><div class="fs-12 c-text-2 ta-center mb-10">'+esc(t.title||'')+'</div><div class="fs-13 mb-8">عند: <b>'+esc(tkName(t.empId)||'—')+'</b></div><label class="flbl" for="tk-e">تنتقل إلى</label><select class="finp" id="tk-e"><option value="">الرجاء اختيار الاسم</option>'+tkPeopleOpts('')+'</select>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" data-id="'+UI.attr(id)+'" onclick="tkMoveSave(this.getAttribute(\'data-id\'))">نقل</button></div>');
}
async function tkMoveSave(id){
  var t=_tfFind(id),to=document.getElementById('tk-e').value;if(!t||!tkCan(t,'m')||TK.busy)return;if(!to||to===t.empId){alert('الرجاء اختيار شخص آخر');return;}
  var up={empId:to,updatedAt:new Date().toISOString(),log:_tkLog(t,'انتقلت من '+(tkName(t.empId)||'—')+' إلى '+tkName(to))};await _tkGo(function(){return _tkWrite(id,up,t);});
}
async function _tkGo(fn){
  var b=document.getElementById('fok');TK.busy=true;if(b)b.disabled=true;
  try{await fn();closeM();tkRefresh();return true;}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||'الرجاء المحاولة مرة أخرى'));if(b)b.disabled=false;return false;}finally{TK.busy=false;}
}
// ── الحذف والمحذوف ──
async function tkDel(id){
  var t=_tfFind(id);if(!t||!tkCan(t,'d')||TK.busy||!confirm('حذف «'+(t.title||'')+'»؟ تُنقل إلى تبويب «محذوف»، ويمكن للرئيس التنفيذي استرجاعها.'))return;
  var up={del:{at:new Date().toISOString(),by:_tfMe(),byName:_tfMeName(),st:t.status||'pending'},status:'cancelled',log:tfLogAdd(t,'cancelled','حُذفت'),updatedAt:new Date().toISOString()};
  await _tkGo(async function(){await _tkWrite(id,up,t);_tkGone.push(t);_tasks=_tasks.filter(function(x){return x.id!==id;});});
}
function tkTrashHtml(){
  return '<div class="fs-12 c-text-2 lh-1_7 mb-10">لا يدخل المحذوف في التقارير ولا التنبيهات، ويبقى هنا حتى استرجاعه أو حذفه نهائياً.</div>'+
    (_tkGone.length?_tkGone.slice().sort(function(a,b){return a.del.at<b.del.at?1:-1;}).map(function(t){var id=UI.attr(t.id);
      return UI.card('<b class="fs-14">'+esc(t.title||'مهمة')+'</b><div class="fs-12 c-text-2 lh-1_7 mt-4">كانت عند '+esc(tkName(t.empId)||'موظف غير نشط')+' · '+esc((TASK_ST[t.del.st]||{}).n||'')+'<br>حذفها '+esc(t.del.byName||'')+' · '+esc(_tfTime(t.del.at))+'</div>'+
        UI.row('<button data-id="'+id+'" class="ui-btn ui-btn-soft ui-btn-sm" onclick="tkBack(this.getAttribute(\'data-id\'))">'+UI.icon('refresh',16)+'<span>استرجاع</span></button><button data-id="'+id+'" class="ui-btn ui-btn-danger-soft ui-btn-sm" onclick="tkPurge(this.getAttribute(\'data-id\'))">'+UI.icon('trash',16)+'<span>حذف نهائياً</span></button>'));}).join(''):UI.empty('trash','لا توجد مهام محذوفة'));
}
// يرجع بنفس بياناته وحالته. ولو صاحبها ما عاد نشط، لازم بديل
function tkBack(id){
  var t=_tkGone.find(function(x){return x.id===id;});if(!t||curRole!=='super')return;if((emps||[]).some(function(e){return e.id===t.empId&&!e.deleted&&e.active!==false;}))return tkBackGo(id,'');
  showM('<div class="shtitle">استرجاع المهمة</div><div class="fs-13 mb-8">المسؤول السابق عن المهمة لم يعد نشطاً. الرجاء اختيار بديل.</div><select class="finp" id="tk-e" aria-label="البديل"><option value="">الرجاء اختيار الاسم</option>'+tkPeopleOpts('')+'</select><div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" data-id="'+UI.attr(id)+'" onclick="var v=document.getElementById(\'tk-e\').value;if(v)tkBackGo(this.getAttribute(\'data-id\'),v);else alert(\'الرجاء اختيار البديل\')">استرجاع</button></div>');
}
async function tkBackGo(id,to){
  var t=_tkGone.find(function(x){return x.id===id;});if(!t||curRole!=='super'||TK.busy)return;var up={del:null,status:t.del.st,updatedAt:new Date().toISOString()},days=0;if(to)up.empId=to;
  // كانت في وقتها لما انحذفت، وفات موعدها وهي محذوفة: يرجع لها الوقت اللي كان باقي (يوم على الأقل)، وما تنحسب متأخرة
  var D=_taskDue(t),had=D.due-Date.parse(t.del.at);if(had>0&&D.left<0&&['pending','in_progress','on_hold','returned'].indexOf(t.del.st)>=0){days=Math.ceil((Date.now()+Math.max(had,864e5)-D.created)/864e5-.01);up.deadlineDays=days;}
  up.log=tfLogAdd(t,t.del.st,'أُعيدت من المحذوف'+(to?' إلى '+tkName(to):'')+(days?'، ومُدد موعدها':''));await _tkGo(async function(){await _tkWrite(id,up,t);_tkGone=_tkGone.filter(function(x){return x.id!==id;});_tasks.push(t);});
}
async function tkPurge(id){
  var t=_tkGone.find(function(x){return x.id===id;});if(!t||curRole!=='super'||TK.busy||!confirm('حذف «'+(t.title||'')+'» نهائياً؟ لا يمكن استرجاعها بعد ذلك.'))return;
  await _tkGo(async function(){await fbDel('tasks',id);(t.attachments||[]).forEach(function(a){if(a&&a.fid){fileDelParts('taskFiles',a).catch(function(){});fbDel('taskFiles',a.fid).catch(function(){});}});_tkGone=_tkGone.filter(function(x){return x.id!==id;});});
}
// ── التصدير ──
function tkRows(L){
  return [['المهمة','المسؤول','الحالة','متأخرة','الخصم','تاريخ الإنشاء','الموعد','أنشأها']].concat(L.map(function(t){return [t.title||'',tkName(t.empId),(TASK_ST[t.status]||{}).n||'',_taskOverdue(t)?'نعم':'',+t.importance||0,String(t.createdAt||t.date||'').slice(0,10),new Date(_taskDue(t).due+3*36e5).toISOString().slice(0,10),t.createdBy==='admin'?'الرئيس التنفيذي':t.createdByName||tkName(t.createdBy)||'النظام'];}));
}
function tkXls(){
  if(!acGrant('tasks','x'))return;if(typeof XLSX==='undefined'){alert('لم تُحمّل مكتبة Excel. الرجاء التأكد من الاتصال وتحديث الصفحة.');return;}
  var sel=document.getElementById('tasks-emp-sel'),f=curRole==='super'?(sel?sel.value:''):TK.f,L=autoUpdateTaskStatus(_tasks||[]).filter(function(t){return !f||t.empId===f;});
  var wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(tkRows(L));ws['!cols']=[34,20,16,10,8,14,14,18].map(function(n){return {wch:n};});ws['!views']=[{RTL:true}];wb.Workbook={Views:[{RTL:true}]};
  XLSX.utils.book_append_sheet(wb,ws,'المهام');XLSX.writeFile(wb,'المهام_'+bizDate()+'.xlsx');
}
// اللي أنشأها لغيره وما له «قراءة الكل»: يتابعها من صفحته
function tkMineMade(){
  if(!_acList(curUser)||acGrant('tasks','R'))return '';var L=autoUpdateTaskStatus((_tasks||[]).filter(function(t){return t.createdBy===curUser.id&&t.empId!==curUser.id;})).sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');});
  return L.length?'<div class="sechd">مهام أنشأتها ('+L.length+')</div>'+L.map(function(t){return '<div class="fs-12 c-text-2 mb-4">عند '+esc(tkName(t.empId)||'—')+'</div>'+_renderTaskCard(t,false);}).join(''):'';
}
