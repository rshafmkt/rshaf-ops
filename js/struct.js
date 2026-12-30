// ══ التحكم في الأيقونات (المدير العام) ══
// كل شي هنا محفوظ في appConfig/main.ui، ويقراه كل حساب من نفس المكان، فالاسم يتغيّر مرة ويبان في كل الشاشات:
//   names{رقم الأيقونة: اسمها الجديد} ، hide{رقم الأيقونة: 1} ، groups[{id,n,m:[أرقام الأيقونات]}] ترتيب الصفحة الرئيسية
//   extra[{id:'x_..',n,deleted}] أيقونات جديدة ، items{رقم الأيقونة: [{id,t,x,u,deleted}]} إضافات داخل أي أيقونة (عنوان، نص، رابط)
// الحذف إخفاء: ينرجع من نفس الشاشة، وما ينمسح أي سجل. الأقسام (المحاسبة، التسويق...) في js/org.js.
var UX_LOCK={org:1,audit:1,employees:1,settings:1,emp_data:1}; // ما تنخفي، عشان المدير ما يقفل على نفسه
var UX_NOHOME={emp_rating:1,branch_rate:1,purchasing_mgr:1,calendar_edit:1,push_try:1,att_all:1};
var UX_SP={leaves:'إجازات الموظفين',visit_notes:'ملاحظات المشرف',settings:'الإعدادات'}; // أيقونات الرئيسية اللي مو في MODS
// وش يتعدّل داخل كل أيقونة: قوائم (LISTS)، ونماذج (f:)، وغيرها
var UX_IN={daily:['platforms'],attendance:['leaveTypes','profileFields'],leaves:['leaveTypes'],licenses:['licenses'],emp_data:['profileFields','jobTitles'],employees:['jobTitles'],team_tasks:['brands'],
  purchasing:['inventoryItems'],equipment:['equipmentTypes'],branch_ops:['deliveryPlatforms','wasteReasons','labProducts'],complaints:['complaintTypes','brands'],lab:['f:lab_facility','labProducts'],calendar:['calKinds','brands'],
  warehouse:['f:warehouse'],housing:['f:housing'],bonus:['amounts'],visit_notes:['f:branch_eval','amounts'],requests:['requests'],tasks:['recurring'],org:['depts'],settings:['lists','forms','depts']};
// قسم «المالية» بعد «التشغيل اليومي» (مع MOD_GROUPS في js/home.js). له رقم ثابت (g_fin) عشان أرقام المجموعات المحفوظة قبله (g0، g1...) ما تتغيّر
var UX_FIN={id:'g_fin',n:'المالية',m:['income','purchasing','inv_reports','warehouse']};
var UX={body:null,g:0};
function uxCfg(){return (_appCfg&&_appCfg.ui)||{};}
function uxName(id,def){return (uxCfg().names||{})[id]||def;}
function uxHidden(id){return !UX_LOCK[id]&&!!(uxCfg().hide||{})[id];}
// يطبّق الأسماء والأيقونات الجديدة على MODS نفسها، فكل شاشة تقرا الاسم منها تتغيّر
function uxApply(){
  var c=uxCfg(),ex=(c.extra||[]).filter(function(x){return x&&!x.deleted&&/^x_/.test(x.id);});
  for(var i=MODS.length-1;i>=0;i--)if(MODS[i].ux)MODS.splice(i,1);
  MODS.forEach(function(m){if(m.n0===undefined)m.n0=m.n;m.n=uxName(m.id,m.n0);});
  ex.forEach(function(x){MODS.push({id:x.id,n:x.n,n0:x.n,i:'📁',pts:false,ux:true});});
  if(window.RS_ICONS)ex.forEach(function(x){RS_ICONS[x.id]=RS_ICONS.folder;});
}
// الاسم الأصلي في البرنامج
function _uxDef(id){var m=MODS.find(function(x){return x.id===id;});return m?m.n0||m.n:UX_SP[id]||id;}
function _uxN(id){return uxName(id,_uxDef(id));}
function _uxAll(){return MODS.filter(function(m){return !UX_NOHOME[m.id];}).map(function(m){return m.id;}).concat(Object.keys(UX_SP));}
// مجموعات الرئيسية: المحفوظة، وأي أيقونة جديدة في البرنامج تنضاف لمجموعتها الأصلية
function uxGroups(){
  var def=MOD_GROUPS.map(function(g,i){return {id:'g'+i,n:g[0],m:g[1].slice()};}).concat([{id:'g_admin',n:'الإدارة',m:[]}]);
  def.splice(1,0,{id:UX_FIN.id,n:UX_FIN.n,m:UX_FIN.m.slice()});
  var c=uxCfg(),s=c.groups,saved=Array.isArray(s)&&s.length,L=saved?JSON.parse(JSON.stringify(s)):def,all=_uxAll(),has={};
  // «المالية» جديدة: تنضاف مرة وحدة للترتيب المحفوظ قبلها، وتنتقل لها أقسامها. بعد أول حفظ (finSeen) لو انحذفت ما ترجع
  if(saved&&!c.finSeen&&!L.some(function(g){return g.id===UX_FIN.id;})){
    L.forEach(function(g){g.m=(g.m||[]).filter(function(id){return UX_FIN.m.indexOf(id)<0;});});
    L.splice(Math.min(1,L.length),0,{id:UX_FIN.id,n:UX_FIN.n,m:UX_FIN.m.slice()});
  }
  L.forEach(function(g){g.m=(g.m||[]).filter(function(id){if(has[id]||all.indexOf(id)<0)return false;has[id]=1;return true;});});
  all.forEach(function(id){if(has[id])return;var d=def.find(function(g){return g.m.indexOf(id)>=0;})||def[def.length-1];
    (L.find(function(g){return g.id===d.id;})||L[L.length-1]).m.push(id);});
  return L;
}
// حفظ: يقرا آخر نسخة من الخادم أول، ويكتب الوصف في سجل التعديلات
async function uxSave(what,fn){
  if(curRole!=='super')return false;
  await loadAppCfg(true);
  var u=JSON.parse(JSON.stringify(uxCfg()));
  // أول حفظ بعد إضافة «المالية»: يُحفظ الترتيب كما يظهر الحين (معها)، عشان ما يتغيّر شي بعد الحفظ
  if(!u.finSeen&&Array.isArray(u.groups)&&u.groups.length)u.groups=uxGroups();
  u.finSeen=1;
  if(fn(u)===false)return false;
  window._uxCh=what;
  try{await fbUp('appConfig','main',{ui:u});_appCfg.ui=u;fbInvalidate('appConfig');uxApply();}finally{window._uxCh='';}
  buildHome();return true;
}
function _uxErr(e){alert('لم يُحفظ: '+(e&&e.message||''));var b=document.getElementById('fok');if(b)b.disabled=false;}
// ── شاشة «ترتيب الأيقونات» ──
function uxOpen(){if(curRole!=='super')return;go('pg-ux');document.getElementById('ux-title').textContent='تعديل الأيقونات';UX.body=document.getElementById('ux-body');uxRender();}
function uxRender(){
  if(!UX.body)return;var c=uxCfg(),G=uxGroups();
  var gone=(c.extra||[]).filter(function(x){return x.deleted;});
  UX.body.innerHTML='<div class="fs-13 c-text-2 lh-1_7 mb-10">الضغط على أي أيقونة يتيح تغيير اسمها أو نقلها أو إخفاءها أو تعديل محتواها. التغيير يظهر للجميع عند فتح النظام من جديد.</div>'+
    '<div class="d-grid cols-1fr-1fr gap-8 mb-12">'+UI.btn({label:'أيقونة جديدة',icon:'plus',onclick:"uxIconNew()"})+UI.btn({label:'مجموعة جديدة',icon:'plus',variant:'soft',onclick:"uxGroupEdit('')"})+'</div>'+
    G.map(function(g,gi){return '<div class="card p-12 mb-12"><div class="d-flex jc-space-between ai-center gap-8 mb-6"><b class="fs-14">'+esc(g.n)+'</b><div class="le-act">'+
      _uxAr("uxGroupMove('"+g.id+"',-1)","uxGroupMove('"+g.id+"',1)")+UI.btn({icon:'edit',variant:'ghost',small:true,title:'تعديل اسم المجموعة',onclick:"uxGroupEdit('"+g.id+"')"})+'</div></div>'+
      (g.m.length?g.m.map(function(id){return '<div class="org-row" data-ux="'+UI.attr(id)+'"><span class="flex-1 minw-0 fs-14'+(uxHidden(id)?' c-text-3':'')+'" role="button" tabindex="0" onclick="uxEdit(\''+id+'\')">'+esc(_uxN(id))+
        (uxHidden(id)?' '+UI.chip('مخفية','neutral'):'')+'</span><div class="le-act">'+_uxAr("uxMove('"+id+"',-1)","uxMove('"+id+"',1)")+UI.btn({icon:'edit',variant:'ghost',small:true,title:'تعديل '+_uxN(id),onclick:"uxEdit('"+id+"')"})+'</div></div>';}).join(''):'<div class="fs-12 c-text-3">فارغة</div>')+'</div>';}).join('')+
    gone.map(function(x){return '<div class="inc-gone"><span>'+esc(x.n)+' · محذوفة</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:"uxExtraSet('"+x.id+"',false)"})+'</div>';}).join('');
}
function _uxAr(up,dn){return UI.btn({icon:'chev',variant:'ghost',small:true,title:'فوق',onclick:up}).replace('ui-btn ','ui-btn ui-up ')+UI.btn({icon:'chev',variant:'ghost',small:true,title:'تحت',onclick:dn}).replace('ui-btn ','ui-btn ui-down ');}
function _uxSwap(L,i,d){var j=i+d;if(i<0||j<0||j>=L.length)return false;var t=L[i];L[i]=L[j];L[j]=t;return true;}
async function uxMove(id,d){try{if(await uxSave('ترتيب: '+_uxN(id),function(u){var G=uxGroups(),g=G.find(function(x){return x.m.indexOf(id)>=0;});u.groups=G;return !!g&&_uxSwap(g.m,g.m.indexOf(id),d);}))uxRender();}catch(e){_uxErr(e);}}
async function uxGroupMove(id,d){try{if(await uxSave('ترتيب المجموعات',function(u){var G=uxGroups();u.groups=G;return _uxSwap(G,G.findIndex(function(x){return x.id===id;}),d);}))uxRender();}catch(e){_uxErr(e);}}
function uxGroupEdit(id){
  var G=uxGroups(),g=G.find(function(x){return x.id===id;});UX.gid=id;
  showM('<div class="shtitle">'+(g?'المجموعة':'مجموعة جديدة')+'</div><label class="flbl" for="ux-gn">الاسم</label><input class="finp" id="ux-gn" maxlength="40" value="'+UI.attr(g?g.n:'')+'"/>'+
    (g&&G.length>1?UI.btn({label:'حذف المجموعة',icon:'trash',variant:'danger-soft',small:true,onclick:'uxGroupDel()'})+'<div class="ui-hint">تنتقل أيقوناتها إلى المجموعة السابقة، ولا يُحذف شيء.</div>':'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="uxGroupSave()">حفظ</button></div>');
}
async function uxGroupSave(){
  var n=document.getElementById('ux-gn').value.trim(),id=UX.gid;if(!n){alert('الاسم مطلوب');return;}
  if(uxGroups().some(function(g){return g.id!==id&&g.n===n;})){alert('توجد مجموعة بالاسم نفسه');return;}
  document.getElementById('fok').disabled=true;
  try{await uxSave((id?'اسم مجموعة: ':'مجموعة جديدة: ')+n,function(u){var G=uxGroups(),g=G.find(function(x){return x.id===id;});if(g)g.n=n;else G.push({id:'g_'+_leNewId(),n:n,m:[]});u.groups=G;});closeM();uxRender();}catch(e){_uxErr(e);}
}
async function uxGroupDel(){
  var id=UX.gid,g0=uxGroups().find(function(g){return g.id===id;});if(!g0||!confirm('حذف مجموعة «'+g0.n+'»؟ أيقوناتها تبقى.'))return;
  try{await uxSave('حذف مجموعة: '+g0.n,function(u){var G=uxGroups(),i=G.findIndex(function(g){return g.id===id;});if(i<0||G.length<2)return false;var t=G[i?i-1:1];t.m=t.m.concat(G[i].m);G.splice(i,1);u.groups=G;});closeM();uxRender();}catch(e){_uxErr(e);}
}
// ── أيقونة وحدة: اسمها، مكانها، إخفاؤها، واللي داخلها ──
function uxIconNew(){
  showM('<div class="shtitle">أيقونة جديدة</div><div class="ui-hint">لكل ما يحتاجه الفريق: تعليمات، روابط ملفات، وغيرها. والاطلاع حسب صلاحيات القسم أو الموظف.</div>'+
    '<label class="flbl" for="ux-n">الاسم</label><input class="finp" id="ux-n" maxlength="40" placeholder="مثال: ملفات التدريب"/>'+_uxGSel('')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="uxIconAdd()">إضافة</button></div>');
}
function _uxGSel(id){return '<label class="flbl" for="ux-g">المجموعة</label><select class="finp" id="ux-g">'+uxGroups().map(function(g){return '<option value="'+g.id+'"'+(g.m.indexOf(id)>=0?' selected':'')+'>'+esc(g.n)+'</option>';}).join('')+'</select>';}
function _uxPut(G,id,gid){G.forEach(function(g){var i=g.m.indexOf(id);if(i>=0&&g.id!==gid)g.m.splice(i,1);});var t=G.find(function(g){return g.id===gid;});if(t&&t.m.indexOf(id)<0)t.m.push(id);}
function _uxDup(n,id){return _uxAll().some(function(x){return x!==id&&_uxN(x)===n;});}
async function uxIconAdd(){
  var n=document.getElementById('ux-n').value.trim(),g=document.getElementById('ux-g').value,id='x_'+_leNewId();
  if(!n){alert('الاسم مطلوب');return;}if(_uxDup(n,'')){alert('توجد أيقونة بالاسم نفسه');return;}
  document.getElementById('fok').disabled=true;
  try{await uxSave('أيقونة جديدة: '+n,function(u){u.extra=(u.extra||[]).concat([{id:id,n:n}]);var G=uxGroups();_uxPut(G,id,g);u.groups=G;});closeM();uxRender();uxEdit(id);}catch(e){_uxErr(e);}
}
function _uxItems(id,all){return ((secOn(id)&&SEC[id])||(uxCfg().items||{})[id]||[]).filter(function(x){return all||!x.deleted;});}
function uxEdit(id){
  if(curRole!=='super')return;UX.id=id;if(secOn(id)&&!SEC[id]){secLoad(id).then(function(){uxEdit(id);},_uxErr);return;}
  var lk=UX_LOCK[id],x=/^x_/.test(id),L=_uxItems(id,true),on=L.filter(function(i){return !i.deleted;}),gone=L.filter(function(i){return i.deleted;});
  var inn=(UX_IN[id]||[]).map(function(k){return UI.btn({label:_uxInName(k),icon:'edit',variant:'soft',small:true,onclick:"uxIn('"+k+"')"});}).join('');
  showM('<div class="shtitle">'+esc(_uxN(id))+'</div><label class="flbl" for="ux-n">الاسم الظاهر للجميع</label><input class="finp" id="ux-n" maxlength="40" value="'+UI.attr(_uxN(id))+'"/>'+
    (_uxN(id)!==_uxDef(id)&&!x?'<div class="ui-hint">الاسم الأصلي: '+esc(_uxDef(id))+'</div>':'')+_uxGSel(id)+
    (lk?'<div class="ui-hint mb-11">لا يمكن إخفاء هذه الأيقونة، حفاظاً على شاشات الإدارة.</div>':'<label class="ui-check"><span>إخفاء الأيقونة عن الكل</span><input type="checkbox" id="ux-h"'+(uxHidden(id)?' checked':'')+'/></label>')+
    '<div class="ui-group mt-10"><b>داخل الأيقونة</b>'+(inn?'<div class="d-flex wrap-wrap gap-6 mb-8">'+inn+'</div>':'')+
      on.map(function(i){return '<div class="org-row"><span class="flex-1 minw-0 fs-13">'+esc(i.t)+(i.u?' '+UI.chip('رابط','info'):'')+'</span><div class="le-act">'+UI.btn({icon:'edit',variant:'ghost',small:true,title:'تعديل',onclick:"uxItem('"+i.id+"')"})+UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف',onclick:"uxItemDel('"+i.id+"',true)"})+'</div></div>';}).join('')+
      UI.btn({label:'إضافة داخلها',icon:'plus',variant:'ghost',small:true,block:true,onclick:"uxItem('')"})+
      gone.map(function(i){return '<div class="inc-gone"><span>'+esc(i.t)+' · محذوف</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:"uxItemDel('"+i.id+"',false)"})+'</div>';}).join('')+'</div>'+
    (x?UI.btn({label:'حذف الأيقونة',icon:'trash',variant:'danger-soft',small:true,onclick:"uxExtraSet('"+id+"',true)"}):'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button><button class="fok" id="fok" onclick="uxIconSave()">حفظ</button></div>');
}
async function uxIconSave(){
  var id=UX.id,n=document.getElementById('ux-n').value.trim(),g=document.getElementById('ux-g').value,h=document.getElementById('ux-h'),was=_uxN(id);
  if(!n){alert('الاسم مطلوب');return;}if(_uxDup(n,id)){alert('توجد أيقونة بالاسم نفسه');return;}
  document.getElementById('fok').disabled=true;
  var w=[n!==was?'اسم «'+was+'» أصبح «'+n+'»':'',h&&h.checked!==uxHidden(id)?(h.checked?'إخفاء «':'إظهار «')+n+'»':''].filter(Boolean).join('، ')||'تعديل «'+n+'»';
  try{await uxSave(w,function(u){
      if(/^x_/.test(id))(u.extra||[]).forEach(function(e){if(e.id===id)e.n=n;});
      else{u.names=u.names||{};if(n===_uxDef(id))delete u.names[id];else u.names[id]=n;}
      u.hide=u.hide||{};if(h&&h.checked)u.hide[id]=1;else delete u.hide[id];
      var G=uxGroups();_uxPut(G,id,g);u.groups=G;});
    closeM();uxRender();uxBar();}
  catch(e){_uxErr(e);}
}
async function uxExtraSet(id,del){
  var x=(uxCfg().extra||[]).find(function(e){return e.id===id;});if(!x||(del&&!confirm('حذف «'+x.n+'»؟ يمكن إرجاعها بكامل محتواها من الشاشة نفسها.')))return;
  try{await uxSave((del?'حذف أيقونة: ':'استرجاع أيقونة: ')+x.n,function(u){(u.extra||[]).forEach(function(e){if(e.id===id){if(del)e.deleted=true;else delete e.deleted;}});});closeM();uxRender();}catch(e){_uxErr(e);}
}
// إضافة داخل الأيقونة: عنوان، ونص، ورابط https بس
function uxItem(iid){
  var i=_uxItems(UX.id).find(function(x){return x.id===iid;})||{};UX.iid=iid;
  showM('<div class="shtitle">'+(iid?'تعديل':'إضافة')+' داخل «'+esc(_uxN(UX.id))+'»</div><label class="flbl" for="ux-t">العنوان</label><input class="finp" id="ux-t" maxlength="80" value="'+UI.attr(i.t||'')+'"/>'+
    '<label class="flbl" for="ux-x">النص (اختياري)</label><textarea class="finp" id="ux-x" rows="4" maxlength="2000">'+esc(i.x||'')+'</textarea>'+
    '<label class="flbl" for="ux-u">رابط (اختياري)</label><input class="finp dir-ltr" id="ux-u" type="url" inputmode="url" maxlength="500" placeholder="https://" value="'+UI.attr(i.u||'')+'"/>'+
    UI.note('يظهر المحتوى لكل من يفتح هذه الأيقونة. يُمنع إدخال كلمات سر أو بيانات موظفين.','warn','lock')+
    '<div class="fbrow"><button class="fcancel" onclick="'+(curRole==='super'?'uxEdit(UX.id)':'closeM()')+'">رجوع</button><button class="fok" id="fok" onclick="uxItemSave()">حفظ</button></div>');
}
function uxUrl(u){try{var x=new URL(u);return x.protocol==='https:'&&!x.username&&!x.password?x.href:'';}catch(e){return '';}}
async function uxItemSave(){
  var t=document.getElementById('ux-t').value.trim(),x=document.getElementById('ux-x').value.trim(),u0=document.getElementById('ux-u').value.trim(),u1=u0?uxUrl(u0):'',id=UX.id,iid=UX.iid;
  if(!t){alert('العنوان مطلوب');return;}if(u0&&!u1){alert('يجب أن يبدأ الرابط بـ https://');return;}
  document.getElementById('fok').disabled=true;
  if(secOn(id)){try{await secSave(id,function(L){var o=L.find(function(z){return z.id===iid;});if(!o){o={id:_leNewId()};L.push(o);}o.t=t;o.x=x;o.u=u1;});secDone(id);}catch(e){_uxErr(e);}return;}
  try{await uxSave((iid?'تعديل داخل «':'إضافة داخل «')+_uxN(id)+'»: '+t,function(u){u.items=u.items||{};var L=u.items[id]=u.items[id]||[],o=L.find(function(z){return z.id===iid;});if(!o){o={id:_leNewId()};L.push(o);}o.t=t;o.x=x;o.u=u1;});uxEdit(id);uxBar();}catch(e){_uxErr(e);}
}
async function uxItemDel(iid,del){
  var id=UX.id,i=_uxItems(id,true).find(function(x){return x.id===iid;});if(!i)return;
  if(secOn(id)){try{await secSave(id,function(L){L.forEach(function(z){if(z.id===iid){if(del)z.deleted=true;else delete z.deleted;}});});secDone(id);}catch(e){_uxErr(e);}return;}
  try{await uxSave((del?'حذف من «':'استرجاع في «')+_uxN(id)+'»: '+i.t,function(u){((u.items||{})[id]||[]).forEach(function(z){if(z.id===iid){if(del)z.deleted=true;else delete z.deleted;}});});uxEdit(id);uxBar();}catch(e){_uxErr(e);}
}
function _uxInName(k){return k==='amounts'?'المبالغ والنِّسب':k==='requests'?'أنواع الطلبات ومستوياتها':k==='recurring'?'المهام الشهرية الثابتة':k==='depts'?'الأقسام':k==='lists'?'كل القوائم':k==='forms'?'كل النماذج':k.indexOf('f:')===0?'بنود '+(formDef(k.slice(2))||{}).name:LISTS[k].title;}
function uxIn(k){
  closeM();
  if(k==='amounts')openAmountsEditor();else if(k==='requests')openSettings('requests');else if(k==='recurring')recOpen();else if(k==='depts')modClick('org','','');
  else if(k==='lists')openSettings('lists');else if(k==='forms')openSettings('reports');else if(k.indexOf('f:')===0)openFormEditor(k.slice(2));else openListEditor(k);
}
// ── داخل الصفحات: الإضافات تطلع فوق لكل اللي يفتحونها، والمدير العام معها زر «تعديل» ──
function uxItemsHtml(id,can){
  return _uxItems(id).map(function(i,n){return UI.card('<b class="fs-14">'+esc(i.t)+'</b>'+(i.x?'<div class="fs-13 c-text-2 lh-1_7 mt-4" style="white-space:pre-wrap">'+esc(i.x)+'</div>':'')+
    (uxUrl(i.u||'')?'<a class="ui-btn ui-btn-soft ui-sm mt-8" href="'+UI.attr(uxUrl(i.u))+'" target="_blank" rel="noopener noreferrer">'+UI.icon('link',15)+'<span>فتح الرابط</span></a>':'')+(can?'<div class="d-flex gap-6 mt-8">'+UI.btn({label:'تعديل',icon:'edit',variant:'ghost',small:true,onclick:"uxItem('"+UI.attr(i.id)+"')"})+UI.btn({label:'حذف',icon:'trash',variant:'danger-soft',small:true,onclick:"uxItemDel('"+UI.attr(i.id)+"',true)"})+'</div>':''),{i:n});}).join('');
}
function uxBar(){
  document.querySelectorAll('.ux-bar').forEach(function(x){x.remove();});
  var pg=document.querySelector('.pg.on'),b=pg&&pg.querySelector('.body'),id=UX.cur;if(!b||!id||/^x_/.test(id)||pg.id!==UX.pg)return;
  var h=uxItemsHtml(id)+(curRole==='super'?'<div class="ta-left">'+UI.btn({label:'تعديل الأيقونة',icon:'edit',variant:'ghost',small:true,onclick:"uxEdit('"+id+"')"})+'</div>':'');
  if(h)b.insertAdjacentHTML('beforebegin','<div class="ux-bar">'+h+'</div>');
  var t=pg.querySelector('.btitle');if(t&&curRole==='super'&&(uxCfg().names||{})[id])t.textContent=_uxN(id);
}
// يناديها _go بعد كل انتقال: id الأيقونة اللي انضغطت، أو فاضي
function uxPage(el){UX.cur=UX.next||'';UX.next='';UX.pg=el.id;uxBar();acPage();}
// أيقونة جديدة أضافها المدير
function uxExtraPage(id,body){
  var m=MODS.find(function(x){return x.id===id;});if(!m)return;
  if(secOn(id)){body.innerHTML='<div class="load-st">جاري التحميل...</div>';secLoad(id).then(function(){secPage(id,body);},function(){body.innerHTML='<div class="empty-st">تعذّر تحميل القسم، الرجاء المحاولة مرة أخرى</div>';});return;}
  body.innerHTML=(uxItemsHtml(id)||UI.empty('folder','لا يوجد محتوى بعد'))+(curRole==='super'?UI.btn({label:'تعديل الأيقونة',icon:'edit',variant:'soft',block:true,onclick:"uxEdit('"+id+"')"}):'');
}
// قسم أساسي بمحتواه (js/userroles.js): اللي له «اطلاع وتعديل» يضيف ويعدّل من نفس الصفحة
function secPage(id,body){
  UX.id=id;var can=secCan(id),L=_uxItems(id,true),gone=can?L.filter(function(i){return i.deleted;}):[];
  body.innerHTML=(uxItemsHtml(id,can)||UI.empty('folder','لا يوجد محتوى بعد'))+(can?UI.btn({label:'إضافة',icon:'plus',block:true,onclick:"uxItem('')"}):'')+
    gone.map(function(i){return '<div class="inc-gone"><span>'+esc(i.t)+' · محذوف</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:"uxItemDel('"+UI.attr(i.id)+"',false)"})+'</div>';}).join('')+
    (curRole==='super'?'<div class="mt-10">'+UI.btn({label:'تعديل الأيقونة',icon:'edit',variant:'soft',block:true,onclick:"uxEdit('"+id+"')"})+'</div>':'');
}
function secDone(id){
  var pg=document.querySelector('.pg.on'),b=pg&&pg.querySelector('.body');if(UX.cur===id&&b)secPage(id,b);
  if(curRole==='super'&&UX.cur!==id)uxEdit(id);else closeM();
}
