// ══════════════════════════════════════════════════════════════
// الإضافة 10: التعاميم مع إقرار القراءة
// - ينشرها المدير العام أو اللي عنده قسم «التعاميم» (circulars): عنوان، نص، رابط مرفق (اختياري)،
//   والمستهدفين: الكل، أو أقسام (نوع المستخدم)، أو فروع (يوزرات الشفت).
// - المستهدف يشوف التعميم في رئيسيته (أو شاشة الفرع) لين يضغط «قرأت». الإقرار مرة وحدة باسمه (circulars/{id}/reads/{uid}).
// - الإدارة تشوف كم قرأ والنسبة ومين ما قرأ مقسّم حسب الفرع/القسم، وزر «تذكير اللي ما قرأوا».
//   والتذكير التلقائي بعد عدد أيام (الإعدادات ← المبالغ والنِّسب) من السكربت escalateOverdue.
// ══════════════════════════════════════════════════════════════
var _ci={list:[],reads:{},body:null};
function _ciCanPub(){return curRole==='super'||(curRole==='supervisor'&&!!curUser&&(curUser.modules||[]).indexOf('circulars')!==-1);}
function _ciPubId(){return curRole==='super'?'admin':(curUser&&curUser.id)||'';}
function _ciDeptOf(e){return e.userType||e.supType||'branch';}
// الأقسام = أنواع المستخدمين الموجودة فعلاً في بطاقات الموظفين (نفس اللي تقراه قاعدة الأمان)
function _ciDepts(){
  var m={};
  try{userTypes().forEach(function(t){m[t.id]=t.name;});}catch(e){}
  (emps||[]).forEach(function(e){var d=_ciDeptOf(e);if(!m[d])m[d]=typeof userTypeName==='function'?userTypeName(e):d;});
  return Object.keys(m).map(function(k){return {id:k,name:m[k]};});
}
function _ciBranches(){try{return opsAllBranches().map(function(b){return {id:b.id,name:b.name};});}catch(e){return [];}}
// المستهدفين: الموظفين اللي لهم حساب، والفروع
function _ciTargets(c){
  var people=(emps||[]).filter(function(e){return e.authUid&&(c.audAll===true||(c.deptIds||[]).indexOf(_ciDeptOf(e))!==-1);});
  var brs=_ciBranches().filter(function(b){return c.audAll===true||(c.branchIds||[]).indexOf(b.id)!==-1;});
  return {people:people,branches:brs};
}
function _ciAudTxt(c){
  if(c.audAll)return 'الكل';
  var d=_ciDepts(),b=_ciBranches(),out=[];
  (c.deptIds||[]).forEach(function(id){var x=d.find(function(y){return y.id===id;});out.push(x?x.name:id);});
  (c.branchIds||[]).forEach(function(id){var x=b.find(function(y){return y.id===id;});out.push(x?x.name:id);});
  return out.join('، ')||'—';
}
function _ciStats(c){
  var t=_ciTargets(c),rd=_ci.reads[c.id]||[];
  var readEmp={},readBr={};rd.forEach(function(r){if(r.empId)readEmp[r.empId]=r;if(r.branchId)readBr[r.branchId]=r;});
  var total=t.people.length+t.branches.length;
  var done=t.people.filter(function(e){return readEmp[e.id];}).length+t.branches.filter(function(b){return readBr[b.id];}).length;
  return {t:t,readEmp:readEmp,readBr:readBr,total:total,done:done,pct:total?Math.round(done/total*100):0};
}

// ── صفحة الإدارة ──
async function ciInit(body){
  body=body||document.getElementById('ci-body');_ci.body=body;if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    // الناشر يحتاج كل البطاقات (المستهدفين ومين قرأ)، حتى لو حسابه قسم إداري يحمّل قسمه بس عند الدخول
    emps=await fbGet('employees',{fresh:true});if(typeof loadLists==='function'&&!(_lists&&_lists.userTypes))await loadLists();
    _ci.list=(await fbGet('circulars',{fresh:true})).sort(function(a,b){return String(b.at).localeCompare(String(a.at));});
    var rs=await Promise.all(_ci.list.map(function(c){return fbGet('circulars/'+c.id+'/reads',{fresh:true}).catch(function(){return [];});}));
    _ci.reads={};_ci.list.forEach(function(c,i){_ci.reads[c.id]=rs[i]||[];});
  }catch(e){body.innerHTML=UI.empty('list','تعذّر التحميل — '+esc(e.message||''));return;}
  ciRender();
}
function ciRender(){
  var body=_ci.body;if(!body)return;
  var h='';
  if(_ciCanPub())h+='<button onclick="ciForm()" class="w-100p p-12 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer mb-12">+ تعميم جديد</button>';
  var days=2;try{days=amt('circRemindDays');}catch(e){}
  h+='<div class="fs-11 c-text-3 mb-10">التذكير التلقائي لمن لم يقرأ بعد '+arC(days,'يوم',1)+' (يُعدّل من الإعدادات ← القوائم ← المبالغ والنِّسب).</div>';
  if(!_ci.list.length){body.innerHTML=h+UI.empty('list','لا توجد تعاميم');return;}
  _ci.list.forEach(function(c){
    var s=_ciStats(c),col=s.pct>=90?'#16A34A':s.pct>=50?'#D97706':'#DC2626';
    h+='<div class="card p-12 mb-9"'+(c.archived?' style="opacity:.6"':'')+'>'+
      '<div class="d-flex jc-space-between ai-flex-start gap-8"><div class="flex-1"><b class="fs-14">'+esc(c.title||'')+'</b>'+
      '<div class="fs-11 c-text-3 mt-3">'+_tfTime(c.at)+' · '+esc(c.publishedByName||'')+' · المستهدفون: '+esc(_ciAudTxt(c))+(c.archived?' · مؤرشف':'')+'</div></div>'+
      '<div class="ta-center shrink-0"><div class="fs-18 fw-800" style="color:'+col+';">'+s.pct+'%</div><div class="fs-10 c-text-3">قرأ '+s.done+' من '+s.total+'</div></div></div>'+
      '<div class="d-flex wrap-wrap gap-6 mt-9">'+
      UI.btn({label:'سجل القراءة',icon:'eye',variant:'soft',small:true,onclick:"ciReaders('"+UI.attr(c.id)+"')"})+
      (curRole==='super'&&!c.archived&&s.done<s.total?UI.btn({label:'تذكير من لم يقرأ',icon:'bell',variant:'soft',small:true,onclick:"ciRemind('"+UI.attr(c.id)+"',this)"}):'')+
      (_ciCanPub()?UI.btn({label:c.archived?'إرجاع':'أرشفة',variant:'ghost',small:true,onclick:"ciArchive('"+UI.attr(c.id)+"')"}):'')+
      '</div></div>';
  });
  body.innerHTML=h;
}
function ciReaders(id){
  var c=_ci.list.find(function(x){return x.id===id;});if(!c)return;
  var s=_ciStats(c),h='<div class="shtitle">سجل القراءة: '+esc(c.title||'')+'</div>';
  h+='<div class="fs-12 c-text-2 ta-center mb-10">قرأ '+s.done+' من '+s.total+' ('+s.pct+'%)</div>';
  if(s.t.branches.length){
    h+='<div class="sechd">الفروع</div>'+s.t.branches.map(function(b){var r=s.readBr[b.id];
      return '<div class="d-flex jc-space-between p-7-0 bdb-1-solid-border fs-12"><span>'+esc(b.name)+'</span>'+(r?'<span class="c-ok fw-700">قرأ'+(r.name?' — '+esc(r.name):'')+' · '+_tfTime(r.at)+'</span>':'<span class="c-bad fw-700">لم يقرأ</span>')+'</div>';}).join('');
  }
  if(s.t.people.length){
    var by={};s.t.people.forEach(function(e){var d=typeof userTypeName==='function'?userTypeName(e):_ciDeptOf(e);(by[d]=by[d]||[]).push(e);});
    Object.keys(by).forEach(function(d){
      h+='<div class="sechd">'+esc(d)+'</div>'+by[d].map(function(e){var r=s.readEmp[e.id];
        return '<div class="d-flex jc-space-between p-7-0 bdb-1-solid-border fs-12"><span>'+esc(e.name||'')+'</span>'+(r?'<span class="c-ok fw-700">قرأ · '+_tfTime(r.at)+'</span>':'<span class="c-bad fw-700">لم يقرأ</span>')+'</div>';}).join('');
    });
  }
  showM(h+'<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
// تذكير فوري: تنبيه داخل الموقع لكل موظف مستهدف ما قرأ (المدير العام بس). الفروع يشوفونه في شاشتهم لين يقرون.
async function ciRemind(id,btn){
  var c=_ci.list.find(function(x){return x.id===id;});if(!c)return;
  var s=_ciStats(c),un=s.t.people.filter(function(e){return !s.readEmp[e.id];});
  if(!un.length){alert('قرأه كل الموظفين المستهدفين. يظهر التعميم على شاشة الفروع التي لم تقرأ.');return;}
  if(!confirm('يصل تذكير داخل الموقع إلى من لم يقرأ، والعدد: '+un.length+'. متابعة؟'))return;
  if(btn)btn.disabled=true;var n=0,stamp=Date.now();
  for(var i=0;i<un.length;i++){
    try{await fbUp('notifications','circm_'+id+'_'+un[i].id+'_'+stamp,{toId:un[i].id,kind:'circular',title:'📢 تذكير: تعميم غير مقروء',text:c.title||'',ref:{col:'circulars',id:id},at:new Date().toISOString(),seen:false});n++;}catch(e){}
  }
  if(window.fbToast){fbToast('✓ وصل التذكير لـ'+arC(n,'موظف',1),'ok');setTimeout(function(){fbToast('');},2500);}
}
async function ciArchive(id){
  var c=_ci.list.find(function(x){return x.id===id;});if(!c)return;
  try{await fbUp('circulars',id,{archived:!c.archived,publishedBy:c.publishedBy});c.archived=!c.archived;ciRender();}catch(e){alert('لم يتم الحفظ — '+(e.message||''));}
}
function ciForm(){
  var d=_ciDepts(),b=_ciBranches();
  var chk=function(pref,arr){return arr.map(function(x){return '<label class="d-flex ai-center gap-6 p-5-0 fs-12 cur-pointer"><input type="checkbox" class="'+pref+'" value="'+UI.attr(x.id)+'"/> '+esc(x.name)+'</label>';}).join('')||'<div class="fs-11 c-text-3">لا يوجد</div>';};
  showM('<div class="shtitle">تعميم جديد</div>'+
    '<label class="flbl">العنوان *</label><input class="finp" id="ci-t" maxlength="120"/>'+
    '<label class="flbl">نص التعميم *</label><textarea class="finp" id="ci-b" rows="5"></textarea>'+
    '<label class="flbl">رابط مرفق (اختياري، مثل ملف على درايف)</label><input class="finp dir-ltr" id="ci-l" placeholder="https://..."/>'+
    '<label class="flbl">المستهدفون</label><select class="finp" id="ci-aud" onchange="ciAudChange()"><option value="all">الكل (كل الموظفين والفروع)</option><option value="dept">أقسام</option><option value="branch">فروع</option></select>'+
    '<div id="ci-dept" style="display:none" class="card p-10 mb-10">'+chk('ci-d',d)+'</div>'+
    '<div id="ci-br" style="display:none" class="card p-10 mb-10">'+chk('ci-bb',b)+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="ci-ok" onclick="ciSave()">نشر</button></div>');
}
function ciAudChange(){var v=document.getElementById('ci-aud').value;document.getElementById('ci-dept').style.display=v==='dept'?'':'none';document.getElementById('ci-br').style.display=v==='branch'?'':'none';}
async function ciSave(){
  var t=(document.getElementById('ci-t').value||'').trim(),body=(document.getElementById('ci-b').value||'').trim();
  var link=(document.getElementById('ci-l').value||'').trim(),aud=document.getElementById('ci-aud').value;
  if(!t||!body){alert('العنوان والنص مطلوبان');return;}
  if(link){if(!/^https?:\/\//i.test(link))link='https://'+link;try{new URL(link);}catch(e){alert('الرابط غير صحيح');return;}}
  var vals=function(cls){return [].slice.call(document.querySelectorAll('.'+cls+':checked')).map(function(x){return x.value;});};
  var deptIds=aud==='dept'?vals('ci-d'):[],branchIds=aud==='branch'?vals('ci-bb'):[];
  if(aud!=='all'&&!deptIds.length&&!branchIds.length){alert('يجب تحديد المستهدفين');return;}
  var b=document.getElementById('ci-ok');b.disabled=true;
  var data={title:t,body:body,link:link,audAll:aud==='all',deptIds:deptIds,branchIds:branchIds,
    publishedBy:_ciPubId(),publishedByName:curRole==='super'?'الرئيس التنفيذي':(curUser&&curUser.name)||'',at:new Date().toISOString(),archived:false};
  try{await fbAdd('circulars',data);}catch(e){alert('لم يتم الحفظ — '+(e.message||''));b.disabled=false;return;}
  closeM();if(window.fbToast){fbToast('✓ تم نشر التعميم','ok');setTimeout(function(){fbToast('');},2500);}ciInit(_ci.body);
}

// ── عند المستهدف: التعاميم اللي ما قرأها في الرئيسية (أو شاشة الفرع) مع زر «قرأت» ──
var _ciMine=[];
async function _ciLoadMine(){
  var qs=[];
  if(curRole==='supervisor'&&curUser){qs.push([['audAll','EQUAL',true]]);qs.push([['deptIds','ARRAY_CONTAINS',_ciDeptOf(curUser)]]);}
  else if(curRole==='branch'&&curBranch){qs.push([['audAll','EQUAL',true]]);qs.push([['branchIds','ARRAY_CONTAINS',curBranch.id]]);}
  else return [];
  var res=await Promise.all(qs.map(function(q){return opsQuery('circulars',q).catch(function(e){console.warn('circulars',e);return [];});}));
  var seen={},list=[];[].concat.apply([],res).forEach(function(c){if(!seen[c.id]&&!c.archived){seen[c.id]=1;list.push(c);}});
  var uid=_auth&&_auth.uid;if(!uid)return [];
  var rd=await Promise.all(list.map(function(c){return attDoc('circulars/'+c.id+'/reads',uid).catch(function(){return null;});}));
  return list.filter(function(c,i){return !rd[i];}).sort(function(a,b){return String(b.at).localeCompare(String(a.at));});
}
async function ciHomeAlert(){
  var host=curRole==='branch'?document.getElementById('br-body'):curRole==='supervisor'?document.getElementById('sup-body'):null;
  if(!host||!host.parentNode)return;
  try{_ciMine=await _ciLoadMine();}catch(e){return;}
  var old=document.getElementById('ci-alert');
  if(!_ciMine.length){if(old)old.remove();return;}
  var el=old||document.createElement('div');el.id='ci-alert';el.className='alert-red';el.setAttribute('role','alert');
  var en=curRole==='branch'&&typeof L==='function';
  el.innerHTML='<div class="ar-h">'+(window.rsIcon?rsIcon('bell',17):'')+(en?L('تعميم جديد — الرجاء القراءة ثم الضغط على «قرأت»','New circular — read it and tap «Read»'):'تعميم جديد — الرجاء القراءة ثم الضغط على «قرأت»')+'</div>'+
    _ciMine.slice(0,4).map(function(c){return '<div class="ar-i" data-id="'+UI.attr(c.id)+'" onclick="ciOpenOne(this.getAttribute(\'data-id\'))"><span class="ar-dot"></span><div><b>'+esc(c.title||'')+'</b><small>'+_tfTime(c.at)+'</small></div></div>';}).join('');
  el.style.display='';
  if(!old)host.parentNode.insertBefore(el,host);
}
async function ciOpenOne(id){
  var c=_ciMine.find(function(x){return x.id===id;});
  if(!c){try{c=await attDoc('circulars',id);}catch(e){}}
  if(!c){alert('التعميم غير موجود');return;}
  var uid=_auth&&_auth.uid,read=null;try{read=uid?await attDoc('circulars/'+id+'/reads',uid):null;}catch(e){}
  var h='<div class="shtitle">'+(window.rsIcon?rsIcon('bell',18):'')+esc(c.title||'')+'</div>'+
    '<div class="fs-11 c-text-3 mb-10">'+_tfTime(c.at)+' · '+esc(c.publishedByName||'')+'</div>'+
    '<div class="card p-12 fs-13 ws-pre-wrap lh-1_7 mb-10">'+esc(c.body||'')+'</div>'+
    (c.link?'<a href="'+UI.attr(c.link)+'" target="_blank" rel="noopener" class="d-block ta-center p-10 bg-brand-tint c-brand r-10 fs-13 fw-700 td-none mb-10">'+ic('link')+'فتح المرفق</a>':'');
  if(read)h+='<div class="ta-center fs-12 fw-700 c-ok mb-6">✓ قرأته '+_tfTime(read.at)+'</div><div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>';
  else{
    if(curRole==='branch')h+='<label class="flbl">اسمك</label><input class="finp" id="ci-nm" value="'+UI.attr(typeof bxGetName==='function'?bxGetName():'')+'"/>';
    h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">لاحقاً</button><button class="fok" id="ci-rd" data-id="'+UI.attr(id)+'" onclick="ciMarkRead(this.getAttribute(\'data-id\'))">✓ قرأت</button></div>';
  }
  showM(h);
}
async function ciMarkRead(id){
  var uid=_auth&&_auth.uid;if(!uid)return;
  var data={at:new Date().toISOString()};
  if(curRole==='branch'){var nm=(document.getElementById('ci-nm')||{}).value||'';nm=nm.trim();if(!nm){alert('الاسم مطلوب');return;}
    if(typeof bxSaveName==='function')bxSaveName(nm);data.name=nm;data.branchId=curBranch.id;}
  else if(curUser){data.name=curUser.name||'';data.empId=curUser.id;}
  var b=document.getElementById('ci-rd');if(b)b.disabled=true;
  try{await fbUp('circulars/'+id+'/reads',uid,data);}catch(e){alert('لم يتم الحفظ — '+(e.message||''));if(b)b.disabled=false;return;}
  closeM();if(window.fbToast){fbToast('✓ تم تسجيل القراءة','ok');setTimeout(function(){fbToast('');},2500);}ciHomeAlert();
}
