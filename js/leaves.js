// ── إجازات الموظفين: مدير التشغيل يرفع الطلب، والإدارة تعتمد، ولا تتداخل إجازتان معتمدتان لموظفين ──
var _lvReqs=[],_lvTab='pending';
// مدير التشغيل: من يُعلَّم «مدير التشغيل» في الإعدادات؛ قبل التعليم: المشرف الذي عنده نسخ «زيارات فقط» من فروع غيره
function _isOpsMgr(e){
  if(!e||supType(e)==='quality')return false;
  if(emps.some(function(x){return typeof x.opsMgr==='boolean';}))return e.opsMgr===true;
  return (e.branches||[]).some(function(b){return b&&_isOvCopy(b,e);});
}
function _opsMgrName(){var o=emps.find(_isOpsMgr);return o?o.name:'مدير التشغيل';}
function _lvDays(s,e){return Math.round((_ymd(e)-_ymd(s))/864e5)+1;}
function _lvRange(s,e){return '<span dir="ltr">'+s+'</span> ← <span dir="ltr">'+e+'</span> · '+arC(_lvDays(s,e),'يوم');}
function _lvSubName(id){var s=subs.find(function(x){return x.id===id;});return s?s.name:'';}
// الإجازات المعتمدة/المسجلة لكل الموظفين التي تتداخل مع الفترة (عدا الموظف نفسه)
function _lvConflicts(subId,s,e){
  var out=[];
  subs.forEach(function(x){
    if(x.id===subId)return;
    subLeaves(x).forEach(function(l){if(l.start<=e&&l.end>=s)out.push({name:x.name,start:l.start,end:l.end});});
  });
  return out;
}
function _lvPendingOverlaps(reqId,s,e){
  return _lvReqs.filter(function(r){return r.status==='pending'&&!fxIs(r)&&r.id!==reqId&&r.start<=e&&r.end>=s;});
}
// كل الإجازات الحالية والقادمة (محجوزة)
function _lvBooked(){
  var today=bizDate(),out=[];
  subs.forEach(function(x){subLeaves(x).forEach(function(l){if(l.end>=today)out.push({name:x.name,sup:_empName(x.supervisorId),start:l.start,end:l.end,now:l.start<=today});});});
  return out.sort(function(a,b){return a.start<b.start?-1:1;});
}
function _lvBookedHtml(){
  var b=_lvBooked();
  if(!b.length)return UI.empty('leaves','لا توجد إجازات حالية أو قادمة — كل الفترات متاحة');
  return b.map(function(x,i){
    return UI.card(UI.head(esc(x.name),'المشرف: '+esc(x.sup),x.now?UI.chip('بإجازة الآن','warn'):'')+UI.meta(_lvRange(x.start,x.end),'calendar'),{i:i,tone:x.now?'warn':''});
  }).join('');
}
var LV_ST={pending:['بانتظار الاعتماد','warn'],approved:['معتمدة','ok'],rejected:['مرفوضة','bad']};
function _lvCard(r,mode,i){
  var st=LV_ST[r.status]||LV_ST.pending;
  var who=function(list,key){return list.map(function(x){return esc(x[key]);}).join('، ');};
  var h=UI.head(esc(r.subName||_lvSubName(r.subId)),'المشرف: '+esc(r.supName||_empName(r.supId))+' · رفعها '+esc(r.requestedByName||'')+' · '+String(r.createdAt||'').slice(0,10),UI.chip(st[0],st[1]))+
    (fxIs(r)?UI.meta('خروج نهائي من '+esc(r.start),'logout'):UI.meta(_lvRange(r.start,r.end),'calendar'))+
    (r.note?UI.note(esc(r.note),'neutral','message'):'')+
    (r.status==='rejected'&&r.decisionNote?UI.note('سبب الرفض: '+esc(r.decisionNote),'bad','x'):'');
  if(r.status==='pending'){
    var c=fxIs(r)?[]:_lvConflicts(r.subId,r.start,r.end),po=fxIs(r)?[]:_lvPendingOverlaps(r.id,r.start,r.end);
    if(c.length)h+=UI.note('تتداخل مع إجازة معتمدة: '+c.map(function(x){return esc(x.name)+' ('+x.start+' ← '+x.end+')';}).join('، '),'bad','ban');
    if(po.length)h+=UI.note('طلبات أخرى بانتظار الاعتماد في نفس الفترة: '+who(po,'subName')+(_att.lvMode==='hr'?'':' — اعتماد واحد منها يمنع البقية'),'warn','alert');
    if(mode==='admin')h+=UI.row(
      UI.btn({label:'اعتماد',icon:'check',variant:'ok',grow:true,disabled:!!c.length&&_att.lvMode!=='hr',onclick:"lvApprove('"+r.id+"')"})+
      UI.btn({label:'رفض',icon:'x',variant:'danger-soft',grow:true,onclick:"lvReject('"+r.id+"')"}));
    else h+=UI.row(UI.btn({label:'سحب الطلب',variant:'ghost',small:true,onclick:"lvCancelReq('"+r.id+"')"}));
  }
  return UI.card(h,{i:i||0,tone:r.status==='pending'&&!fxIs(r)&&_lvConflicts(r.subId,r.start,r.end).length?'bad':''});
}
async function _lvLoad(){
  var r=(await Promise.all([fbGet('leaveRequests',{fresh:true}),attLvLoad()]))[0];
  _lvReqs=(r||[]).sort(function(a,b){return (b.createdAt||'')>(a.createdAt||'')?1:-1;});
  return _lvReqs;
}

// ── شاشة مدير التشغيل ──
async function renderLvOps(body){
  body=body||document.getElementById('sup-mod-body');
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{await _lvLoad();}catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل — '+esc(e.message||'')+'</div>';return;}
  var mine=_lvReqs.filter(function(r){return r.requestedBy===curUser.id;});
  var h='<div class="greet"><div class="gname">إجازات الموظفين</div><div class="gsub">رفع طلب لأي موظف في كل الفروع، '+(_lvHr('')?'ويمر على مدير القسم ثم الموارد البشرية':'وتعتمده الإدارة')+'</div></div>'+
    UI.btn({label:'طلب إجازة لموظف',icon:'plus',block:true,onclick:'openLvForm()'})+'<div class="mt-8 mb-8">'+UI.btn({label:'خروج نهائي لموظف',icon:'logout',variant:'danger-soft',block:true,onclick:'fxForm()'})+'</div>'+
    '<div class="sechd">الفترات المحجوزة (لا يُطلب فيها لموظف آخر)</div>'+_lvBookedHtml()+
    '<div class="sechd">الخروج النهائي</div>'+fxList(false)+'<div class="sechd">طلباتي</div>'+(mine.length?mine.map(function(r,i){return _lvCard(r,'ops',i);}).join(''):UI.empty('list','لا توجد طلبات'));
  body.innerHTML=h;
  setTimeout(function(){markSeen('leaves');},400);
}
// مسار «مدير القسم ثم الموارد البشرية»: الطلب ينضاف من «الحضور والإجازات» (laForm) ويمشي في مساره، ولو مو من موظفينه يبقى هنا للرئيس التنفيذي
function _lvHr(subId){
  if(_att.lvMode!=='hr'||typeof laOn!=='function'||!laOn())return false;
  var L=subs.filter(function(s){return !s.isLabEmp&&(!subId||s.id===subId);});return L.length>0&&L.every(orgUnderSub);
}
function openLvForm(subId){
  if(_lvHr(subId||'')){_att.tab='leaves';supModById('attendance');return;}
  var list=subs.filter(function(s){return !s.isLabEmp;}).slice().sort(function(a,b){return (a.name||'').localeCompare(b.name||'','ar');});
  var groups={};list.forEach(function(s){var k=_empName(s.supervisorId);(groups[k]=groups[k]||[]).push(s);});
  var opts='<option value="">— اختيار الموظف —</option>'+Object.keys(groups).map(function(g){
    return '<optgroup label="'+esc(g)+'">'+groups[g].map(function(s){return '<option value="'+s.id+'"'+(s.id===subId?' selected':'')+'>'+esc(s.name)+'</option>';}).join('')+'</optgroup>';
  }).join('');
  var t=bizDate();
  showM('<div class="shtitle">طلب إجازة</div>'+
    '<label class="flbl">الموظف</label><select class="finp" id="lv-sub" onchange="_lvCheck()">'+opts+'</select>'+
    '<div class="fgrid"><div><label class="flbl">من</label><input class="finp" id="lv-s" type="date" value="'+t+'" onchange="_lvCheck()"/></div>'+
    '<div><label class="flbl">إلى</label><input class="finp" id="lv-e" type="date" value="'+t+'" onchange="_lvCheck()"/></div></div>'+
    '<label class="flbl">ملاحظة (اختياري)</label><input class="finp" id="lv-note" placeholder="سبب الإجازة / ملاحظة"/>'+
    '<div id="lv-msg" class="fs-12 mb-10"></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveLvReq()">إرسال للاعتماد</button></div>');
  _lvCheck();
}
function _lvCheck(){
  var m=document.getElementById('lv-msg');if(!m)return true;
  var sid=document.getElementById('lv-sub').value,s=document.getElementById('lv-s').value,e=document.getElementById('lv-e').value,ok=document.getElementById('fok');
  var bad='',warn='';
  if(s&&e&&e<s)bad='نهاية الإجازة قبل بدايتها';
  else if(s&&e){
    var c=_lvConflicts(sid,s,e);
    if(c.length)bad='الفترة محجوزة بإجازة معتمدة: '+c.map(function(x){return esc(x.name)+' ('+x.start+' ← '+x.end+')';}).join('، ');
    else{var po=_lvPendingOverlaps('',s,e).filter(function(r){return r.subId!==sid;});if(po.length)warn='يوجد طلب آخر بانتظار الاعتماد في نفس الفترة ('+po.map(function(r){return esc(r.subName);}).join('، ')+')، المعتمد أولاً يحجز الفترة';}
    if(!bad&&sid&&_lvReqs.some(function(r){return r.subId===sid&&r.status==='pending'&&!fxIs(r)&&r.start<=e&&r.end>=s;}))bad='يوجد طلب لنفس الموظف بانتظار الاعتماد في هذه الفترة';
  }
  m.innerHTML=bad?UI.note(bad,'bad','ban'):warn?UI.note(warn,'warn','alert'):(s&&e?UI.note('الفترة متاحة · '+arC(_lvDays(s,e),'يوم'),'ok','check'):'');
  if(ok)ok.disabled=!!bad;
  return !bad;
}
async function saveLvReq(){
  var sid=document.getElementById('lv-sub').value,s=document.getElementById('lv-s').value,e=document.getElementById('lv-e').value;
  var note=(document.getElementById('lv-note').value||'').trim();
  if(!sid){alert('الرجاء اختيار الموظف');return;}
  if(!s||!e){alert('التاريخان مطلوبان');return;}
  if(!_lvCheck())return;
  var sub=subs.find(function(x){return x.id===sid;})||{};
  var ok=document.getElementById('fok');ok.disabled=true;
  var r={subId:sid,subName:sub.name||'',supId:sub.supervisorId||'',supName:_empName(sub.supervisorId),start:s,end:e,days:_lvDays(s,e),note:note,
    status:'pending',requestedBy:curUser?curUser.id:'admin',requestedByName:curUser?curUser.name:'الإدارة',createdAt:new Date().toISOString()};
  try{await fbAdd('leaveRequests',r);}catch(err){alert('تعذّر الإرسال: '+(err.message||''));ok.disabled=false;return;}
  closeM();alert('✓ تم إرسال طلب الإجازة للاعتماد');
  renderLvOps();
}
async function lvCancelReq(id){
  if(!confirm('سحب طلب الإجازة؟'))return;
  try{await fbDel('leaveRequests',id);}catch(e){alert('تعذّر: '+(e.message||''));return;}
  renderLvOps();
}

// ── شاشة الإدارة ──
async function initLeavesAdmin(){
  go('pg-leaves');
  var body=document.getElementById('leaves-body');
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{await _lvLoad();}catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل — '+esc(e.message||'')+'</div>';return;}
  renderLeavesAdmin();
}
function lvSetTab(t){_lvTab=t;renderLeavesAdmin();}
function renderLeavesAdmin(){
  var body=document.getElementById('leaves-body');if(!body)return;
  var pend=_lvReqs.filter(function(r){return r.status==='pending';}).sort(function(a,b){return a.start<b.start?-1:1;});
  var done=_lvReqs.filter(function(r){return r.status!=='pending';});
  var cards=function(list){return list.map(function(r,i){return _lvCard(r,'admin',i);}).join('');};
  var h='<div class="ui-hint">يرفع '+esc(_opsMgrName())+' (مدير التشغيل) الإجازات، وعند اعتمادك تُسجَّل للموظف، '+(_att.lvMode==='hr'?'ويظهر التعارض مع أي إجازة أخرى قبل قرارك':'ولا يمكن اعتماد إجازة لموظف آخر تتداخل مع فترة معتمدة')+'.</div>'+
    UI.tabs([['pending','بانتظار الاعتماد ('+pend.length+')'],['booked','المحجوزة'],['exits','الخروج النهائي'],['history','السجل']],_lvTab,'lvSetTab');
  if(_lvTab==='pending')h+=pend.length?cards(pend):UI.empty('leaves','لا توجد طلبات بانتظار الاعتماد');
  else if(_lvTab==='booked')h+=_lvBookedHtml();
  else if(_lvTab==='exits')h+='<div class="mb-10">'+UI.btn({label:'خروج نهائي لموظف',icon:'logout',variant:'danger-soft',block:true,onclick:'fxForm()'})+'</div>'+fxList(true);
  else h+=done.length?cards(done):UI.empty('list','لا يوجد سجل');
  body.innerHTML=h;
}
async function lvApprove(id){
  var r=_lvReqs.find(function(x){return x.id===id;});if(!r)return;if(fxIs(r))return fxApprove(r);
  var c=_lvConflicts(r.subId,r.start,r.end);
  if(c.length&&_att.lvMode!=='hr'){alert('لا يمكن الاعتماد — الفترة محجوزة لـ '+c.map(function(x){return x.name;}).join('، '));return;}
  if(!subs.some(function(x){return x.id===r.subId;})){alert('الموظف غير موجود');return;}
  if(!confirm((c.length?'تتعارض هذه الإجازة مع إجازة معتمدة لـ '+c.map(function(x){return x.name;}).join('، ')+'.\n\n':'')+'اعتماد إجازة '+r.subName+' من '+r.start+' إلى '+r.end+'؟'))return;
  try{
    await _saveSubLeave(r.subId,r.start,r.end);
    var upd={status:'approved',decidedAt:new Date().toISOString()};
    await fbUp('leaveRequests',id,upd);Object.assign(r,upd);
  }catch(e){alert('تعذّر الاعتماد: '+(e.message||''));return;}
  _lvAdminBadge(true);renderLeavesAdmin();
}
async function lvReject(id){
  var r=_lvReqs.find(function(x){return x.id===id;});if(!r)return;
  var why=prompt('سبب الرفض (اختياري):','');if(why===null)return;
  var upd={status:'rejected',decisionNote:(why||'').trim(),decidedAt:new Date().toISOString()};
  try{await fbUp('leaveRequests',id,upd);Object.assign(r,upd);}catch(e){alert('تعذّر: '+(e.message||''));return;}
  _lvAdminBadge(true);renderLeavesAdmin();
}
// تنبيه: للإدارة عدد الطلبات المعلقة، ولمدير التشغيل القرارات الجديدة على طلباته
async function _lvAdminBadge(local){
  try{
    var r=local?_lvReqs:await fbGet('leaveRequests',{fresh:true});
    _badges.leaves=(r||[]).filter(function(x){return x.status==='pending';}).length;
    renderBadges();
  }catch(e){console.warn('leaves badge',e);}
}
async function _lvOpsBadge(){
  if(!curUser||!_isOpsMgr(curUser))return;
  try{
    var r=await fbGet('leaveRequests',{fresh:true}),ls=(_lastSeen.leaves&&_lastSeen.leaves.ts)||'';
    _badges.leaves=(r||[]).filter(function(x){return x.requestedBy===curUser.id&&x.status!=='pending'&&(x.decidedAt||'')>ls;}).length;
    renderBadges();
  }catch(e){console.warn('leaves badge',e);}
}
