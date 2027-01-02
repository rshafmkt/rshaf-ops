var _AV_MN=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
// ══════════ ملاحظات المشرف (زيارات المدير) ══════════
// كل زيارة: فرع + تاريخ + تشيك ليست تقييم الفروع (اختياري) + صور (اختياري) + ملاحظة + خيار «تطبيق الخصم»
// الخصم = ملاحظة على مشرف الفرع تُخصم 10 ريال من نصيبه في البونص (تُحفظ visitNotes في bonusData بمفتاح sup_<id>)
var _avList=[],_avPhotos=[],_avPhotoCache={};
function _avMonth(){var m=window._avM;if(!m){var d=new Date(bizDate()+'T00:00:00');m=window._avM={y:d.getFullYear(),m:d.getMonth()+1};}return m;}
function _avDed(){var m=_avMonth();return amt('noteDeduct',m.y,m.m);}
function _avYM(){var m=_avMonth();return m.y+'-'+String(m.m).padStart(2,'0');}
async function initSupNotesPage(){
  var body=document.getElementById('supnotes-body');if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    var res=await Promise.all([fbGet('adminVisits'),loadBonusData(),emps.length?emps:fbGet('employees')]);
    _avList=res[0]||[];if(!emps.length)emps=res[2];
  }catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل — '+esc(e.message||'')+'</div>';return;}
  renderSupNotes();
  _avSweep(_avList).then(function(n){if(n)renderSupNotes();});
}
function _avShift(d){var m=_avMonth();m.m+=d;if(m.m<1){m.m=12;m.y--;}if(m.m>12){m.m=1;m.y++;}if(curRole==='supervisor')renderSupVisitNotes();else renderSupNotes();}
function _avMonthNav(){var m=_avMonth();return UI.monthNav(_AV_MN[m.m-1]+' '+m.y,'_avShift');}
function _avOfMonth(filter){
  var ym=_avYM();
  return _avList.filter(function(v){return (v.date||'').slice(0,7)===ym&&(!filter||filter(v));})
    .sort(function(a,b){return (b.date||'').localeCompare(a.date||'')||(b.createdAt||'').localeCompare(a.createdAt||'');});
}
function renderSupNotes(){
  var body=document.getElementById('supnotes-body');if(!body)return;
  window._avR=_avReps(_avList);
  var list=_avOfMonth(),ded=list.filter(function(v){return v.deduct;});
  var h=UI.btn({label:'زيارة جديدة',icon:'plus',block:true,onclick:'openAdminVisitForm()'})+_avMonthNav()+
    UI.stats([{value:list.length,label:'زيارة'},{value:ded.length,label:'خصم (−'+_avDed()+' ر.س)',tone:ded.length?'bad':'ok'}]);
  // ملخص الخصومات لكل مشرف
  var bySup={};ded.forEach(function(v){bySup[v.supId]=bySup[v.supId]||{name:v.supName,n:0};bySup[v.supId].n++;});
  var ks=Object.keys(bySup);
  if(ks.length)h+=UI.note(ks.map(function(k){return esc(bySup[k].name||'')+': '+bySup[k].n+' × '+_avDed()+' = −'+(bySup[k].n*_avDed())+' ر.س';}).join('\n'),'bad','alert');
  h+=list.length?list.map(function(v,i){return _avCard(v,false,i);}).join(''):UI.empty('visit_notes','لا توجد زيارات هذا الشهر');
  body.innerHTML=h;
}
function _avCard(v,ro,i){
  var ratio=v.total?v.score/v.total:null;
  var h=UI.head(esc(v.branchName||''),'المشرف: '+esc(v.supName||'—')+' · '+esc(v.date||'')+_avShiftTxt(v),ratio==null?'':UI.chip(v.score+'/'+v.total,ratio>=0.9?'ok':ratio>=0.7?'warn':'bad'));
  h+=_avPointsHtml(v,ro); // كل سطر ملاحظة وكل بند ✗ نقطة لحالها
  h+='<div id="avph-'+v.id+'" class="ui-thumbs">'+(v.photoCount?UI.btn({label:'عرض الصور ('+v.photoCount+')',icon:'image',variant:'soft',small:true,onclick:"_avShowPhotos('"+v.id+"')"}):'')+'</div>';
  if(ro)h+=UI.note(v.deduct?'خصم −'+_avDed()+' ر.س من البونص':'بدون خصم',v.deduct?'bad':'ok',v.deduct?'alert':'check');
  else h+=UI.row(
    UI.btn({label:v.deduct?'الخصم مطبّق (−'+_avDed()+' ر.س) — إلغاء':'تطبيق الخصم (−'+_avDed()+' ر.س)',variant:v.deduct?'danger':'ghost',small:true,grow:true,onclick:"_avToggleDeduct('"+v.id+"')"})+
    UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف الزيارة',onclick:"_avDelete('"+v.id+"')"}));
  return UI.card(h,{i:i||0,tone:v.deduct?'bad':''});
}
async function _avShowPhotos(id){
  var box=document.getElementById('avph-'+id);if(!box)return;
  box.innerHTML='<span class="ui-hint">جارٍ التحميل...</span>';
  try{
    if(!_avPhotoCache[id]){
      var body={structuredQuery:{from:[{collectionId:'adminVisitPhotos'}],where:{fieldFilter:{field:{fieldPath:'visitId'},op:'EQUAL',value:{stringValue:id}}}}};
      var res=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      _avPhotoCache[id]=(res||[]).filter(function(x){return x&&x.document;}).map(function(x){return _fbDoc(x.document).data;});
    }
    box.innerHTML=_avPhotoCache[id].map(function(src){return '<img src="'+src+'" alt="صورة من الزيارة" onclick="_avViewImg(this.src)"/>';}).join('')||'<span class="ui-hint">لا توجد صور</span>';
  }catch(e){box.innerHTML=UI.note('تعذّر تحميل الصور','bad','alert');}
}
function _avViewImg(src){showM('<img src="'+src+'" class="w-100p r-10"/><button class="w-100p mt-10 fcancel" onclick="closeM()">إغلاق</button>');}

// ── عرض المشرف: زيارات فروعه فقط (قراءة فقط) ──
async function initSupVisitNotes(body){
  body=body||document.getElementById('sup-mod-body');if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{_avList=await fbGet('adminVisits',{fresh:true})||[];}catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل — '+esc(e.message||'')+'</div>';return;}
  renderSupVisitNotes();
  _avSweep(_avList).then(function(n){if(n)renderSupVisitNotes();});
}
function renderSupVisitNotes(){
  var body=document.getElementById('sup-mod-body');if(!body||!curUser)return;
  window._avR=_avReps(_avList);
  var list=_avOfMonth(function(v){return v.supId===curUser.id;}),ded=list.filter(function(v){return v.deduct;}).length;
  var h=_avMonthNav()+UI.stats([{value:list.length,label:'زيارة'},
    {value:ded?'−'+(ded*_avDed())+' ر.س':'0',label:'خصم من البونص'+(ded?' ('+arC(ded,'ملاحظة')+')':''),tone:ded?'bad':'ok'}]);
  var pend=_avList.reduce(function(a,v){return a+(v.supId===curUser.id?_avPending(v):0);},0);
  var rep=list.reduce(function(a,v){return a+_avPoints(v).filter(function(f){return _avRepOf(v,f)>1&&(!f.fx||f.fx.status!=='done');}).length;},0);
  if(pend)h+=UI.note('لديك '+arC(pend,'نقطة')+' بانتظار ردك: «تمت المعالجة» أو «لم تتم». بدون رد خلال '+AV_TASK_AFTER_DAYS+' أيام تتحول إلى مهمة بخصم '+AV_TASK_DEDUCT+' نقاط.','bad','alert');
  if(rep)h+=UI.note(rep===1?'ملاحظة تكررت في زيارة أخرى للفرع نفسه':(rep===2?'ملاحظتان تكررتا':arC(rep,'ملاحظة')+' تكررت')+' في أكثر من زيارة لنفس الفرع','warn','refresh');
  if(pend||rep)h+='<div class="mb-10"></div>';
  h+=list.length?list.map(function(v,i){return _avCard(v,true,i);}).join(''):UI.empty('visit_notes','لا توجد زيارات على فروعك هذا الشهر');
  body.innerHTML=h;
}
// ── نموذج الزيارة ──
var AV_CK_ADD='إضافة قائمة تقييم الفرع',AV_CK_REMOVE='إزالة قائمة التقييم';
function openAdminVisitForm(){
  _avPhotos=[];window._avPhotos=_avPhotos;window._avDraft=null;window._avCheck=false;
  var brs=_bonusBranchList();
  var h='<div class="shtitle">زيارة جديدة — ملاحظات المشرف</div>'+
    '<label class="flbl">الفرع *</label><select class="finp" id="av-br" onchange="_avMarkPrev()"><option value="">— اختيار —</option>'+
    brs.map(function(x,i){return '<option value="'+i+'">'+esc(x.branch.name)+' — '+esc(x.emp.name)+'</option>';}).join('')+'</select>'+
    '<div class="fgrid"><div><label class="flbl">التاريخ</label><input class="finp" id="av-date" type="date" value="'+bizDate()+'"/></div>'+
    '<div><label class="flbl">وقت الزيارة</label><input class="finp" id="av-time" type="time" value="'+attRiyadhHM(attNowIso())+'" oninput="_avShiftLbl()"/></div></div>'+
    '<div id="av-shift-lbl" class="ui-hint mb-10"></div><div id="av-prev"></div>'+
    UI.btn({id:'av-ck-btn',label:AV_CK_ADD,icon:'list',variant:'soft',block:true,onclick:'_avToggleChecklist()'})+
    '<div id="av-ck" hidden></div>'+
    _reqPhotoInput('_avPhotos','av-thumbs',AV_MAX_PHOTOS)+
    '<label class="flbl">ملاحظات المشرف</label><textarea class="finp" id="av-note" rows="3" placeholder="كل سطر نقطة مستقلة. مثال:&#10;تنظيف الزجاج&#10;إضاءة المدخل لا تعمل"></textarea><div class="ui-hint mb-10">يظهر كل سطر كنقطة مستقلة عند المشرف</div>'+
    '<label class="ui-check ui-bad"><span>تطبيق الخصم على المشرف (−'+_avDed()+' ر.س من البونص)</span><input type="checkbox" id="av-deduct"/></label>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveAdminVisit()">حفظ الزيارة</button></div>';
  showM(h);
  window._avBranches=brs;window._avItems=[];_avShiftLbl();
}
function _avToggleChecklist(){
  var box=document.getElementById('av-ck'),lbl=document.querySelector('#av-ck-btn span');if(!box)return;
  window._avCheck=!window._avCheck;
  if(!window._avCheck){box.hidden=true;box.innerHTML='';window._avItems=[];if(lbl)lbl.textContent=AV_CK_ADD;return;}
  var i=0,h='';
  window._avItems=[];
  formSections('branch_eval').forEach(function(sec){
    h+='<div class="ui-group"><b>'+esc(sec.sec||'')+'</b>';
    sec.items.forEach(function(item){
      window._avItems.push({cat:sec.sec||'',item:item});
      h+='<div class="ui-yn" id="avrow_'+i+'"><span>'+esc(item)+'<small></small></span><div>'+
        '<label class="ui-ok-t" title="مطابق"><input type="radio" name="avi_'+i+'" value="1" onchange="_avScore()"/>✓</label>'+
        '<label class="ui-bad-t" title="غير مطابق"><input type="radio" name="avi_'+i+'" value="0" onchange="_avScore()"/>✗</label></div></div>';
      i++;
    });
    h+='</div>';
  });
  h+='<div id="av-score" class="ui-score">0/'+i+'</div>';
  box.innerHTML=h;box.hidden=false;if(lbl)lbl.textContent=AV_CK_REMOVE;_avMarkPrev();
}
function _avScore(){
  var n=(window._avItems||[]).length,y=0,a=0;
  for(var i=0;i<n;i++){var s=document.querySelector('input[name=avi_'+i+']:checked');if(s){a++;if(s.value==='1')y++;}}
  var el=document.getElementById('av-score');if(el)el.textContent=y+'/'+n+(a<n?' (أُجيب '+a+')':'');
}
async function saveAdminVisit(){
  var bi=document.getElementById('av-br').value;
  if(bi===''){alert('الرجاء اختيار الفرع');return;}
  var x=(window._avBranches||[])[parseInt(bi)];if(!x)return;
  var date=document.getElementById('av-date').value||bizDate();
  var vtime=(document.getElementById('av-time')||{}).value||'';
  var note=(document.getElementById('av-note').value||'').trim();
  var deduct=document.getElementById('av-deduct').checked;
  var checklist=[],score=0,total=0;
  if(window._avCheck){
    (window._avItems||[]).forEach(function(it,i){var s=document.querySelector('input[name=avi_'+i+']:checked');if(s){checklist.push({cat:it.cat,item:it.item,ok:s.value==='1'});total++;if(s.value==='1')score++;}});
  }
  if(!checklist.length&&!_avPhotos.length&&!note){alert('يجب إضافة قائمة تقييم أو صور أو ملاحظات (واحد منها على الأقل)');return;}
  var btn=document.getElementById('fok');btn.disabled=true;btn.textContent='جارٍ الحفظ...';
  try{
    var v={date:date,time:vtime,shift:_avShiftOf(vtime),branchId:x.bid||x.branch.name,branchName:x.branch.name,supId:x.emp.id,supName:x.emp.name,
      checklist:checklist,score:score,total:total,note:note,deduct:deduct,photoCount:_avPhotos.length,createdAt:new Date().toISOString()};
    // «إعادة المحاولة» بعد فشل صورة تكمّل نفس الزيارة: ما تنضاف زيارة ثانية (ولا خصم ثاني)، والصورة المرفوعة ما تتكرر
    var dr=window._avDraft=window._avDraft||{id:_auId(),at:v.createdAt,up:[]};v.createdAt=dr.at;
    if(!dr.saved)try{await fbTx([{col:'adminVisits',id:dr.id,add:v}]);dr.saved=1;if(window.pushPing)pushPing('adminVisits',dr.id);}catch(e){if(!e||!e.conflict)throw e;} // conflict = انحفظت وانقطع الرد
    if(!dr.saved||dr.again)await fbUp('adminVisits',dr.id,v);
    dr.saved=dr.again=1;v.id=dr.id;
    _avList=_avList.filter(function(z){return z.id!==v.id;}).concat([v]);
    // الخصم ينحسب للمشرف الحالي، ولأي مشرف أو شهر سبق اختياره قبل الإعادة. فشله ما يوقف الصور، والإعادة تكمله
    var dq=dr.ded=dr.ded||[],de=null,now=[v.supId,v.supName,date];
    if(deduct&&!dq.some(function(q){return String(q)===String(now);}))dq.push(now);
    for(var q=dq.length-1;q>=0;q--)try{await _avSyncSupNotes(dq[q][0],dq[q][1],dq[q][2]);}catch(x){de=x;}
    for(var j=dr.up.length-1;j>=0;j--)if(_avPhotos.indexOf(dr.up[j].data)<0){await fbDel('adminVisitPhotos',dr.up[j].id);dr.up.splice(j,1);}
    for(var i=0;i<_avPhotos.length;i++){if(dr.up.some(function(p){return p.data===_avPhotos[i];}))continue;
      var pr=await fbAdd('adminVisitPhotos',{visitId:v.id,data:_avPhotos[i],at:new Date().toISOString()});dr.up.push({data:_avPhotos[i],id:pr&&pr.name?pr.name.split('/').pop():''});}
    _avPhotoCache[v.id]=_avPhotos.slice();if(de)throw de;
    try{await _avSweep([v]);}catch(x){console.warn('avtask',x);} // كل نقطة تتحول إلى مهمة فوراً. فشلها يُعاد عند فتح الصفحة
    var d=new Date(date+'T00:00:00');window._avM={y:d.getFullYear(),m:d.getMonth()+1};
    closeM();renderSupNotes();
  }catch(e){btn.disabled=false;btn.textContent='إعادة المحاولة';if(!(window._avDraft&&window._avDraft.saved))throw e;
    alert('حُفظت الزيارة، ولم يكتمل حفظ الصور أو الخصم: '+(e&&e.message||'')+'. زر «إعادة المحاولة» يكمل الزيارة نفسها بدون تكرار.');renderSupNotes();}
}
async function _avToggleDeduct(id){
  var v=_avList.find(function(x){return x.id===id;});if(!v)return;
  var nv=!v.deduct;
  if(!confirm(nv?'تطبيق خصم '+_avDed()+' ر.س على '+(v.supName||'المشرف')+'؟':'إلغاء خصم '+_avDed()+' ر.س عن '+(v.supName||'المشرف')+'؟'))return;
  await fbUp('adminVisits',id,{deduct:nv});v.deduct=nv;
  await _avSyncSupNotes(v.supId,v.supName,v.date);
  renderSupNotes();
}
async function _avDelete(id){
  var v=_avList.find(function(x){return x.id===id;});if(!v)return;
  if(!confirm('حذف هذه الزيارة'+(v.deduct?' (وإلغاء خصمها)':'')+(v.tasked?' وإلغاء مهامها المفتوحة':'')+'؟'))return;
  try{await _avCancelTasks(id);}catch(e){alert('تعذّر إلغاء مهام الزيارة، ولم تُحذف: '+(e.message||''));return;}
  try{
    var body={structuredQuery:{from:[{collectionId:'adminVisitPhotos'}],where:{fieldFilter:{field:{fieldPath:'visitId'},op:'EQUAL',value:{stringValue:id}}}}};
    var res=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    var ph=(res||[]).filter(function(x){return x&&x.document;}).map(function(x){return _fbDoc(x.document).id;});
    for(var i=0;i<ph.length;i++)await fbDel('adminVisitPhotos',ph[i]);
  }catch(e){console.warn(e);}
  await fbDel('adminVisits',id);
  _avList=_avList.filter(function(x){return x.id!==id;});
  if(v.deduct)await _avSyncSupNotes(v.supId,v.supName,v.date);
  renderSupNotes();
}
// عدد الزيارات المخصومة للمشرف في شهر الزيارة → visitNotes في بيانات البونص (تُجمع مع الملاحظات اليدوية)
async function _avSyncSupNotes(supId,supName,date){
  var ym=(date||bizDate()).slice(0,7),y=parseInt(ym.slice(0,4)),m=parseInt(ym.slice(5,7));
  var n=_avList.filter(function(v){return v.supId===supId&&v.deduct&&(v.date||'').slice(0,7)===ym;}).length;
  await _saveBonusData('sup_'+supId,supName,m,y,{visitNotes:n,supId:supId});
}
