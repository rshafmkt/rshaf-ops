var _AV_MN=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
// ══════════ ملاحظات المشرف (زيارات المدير) ══════════
// كل زيارة: فرع + تاريخ + تشيك ليست تقييم الفروع (اختياري) + صور (اختياري) + ملاحظة + خيار «تطبيق الخصم»
// الخصم = ملاحظة على مشرف الفرع تُخصم 10 ريال من نصيبه في البونص (تُحفظ visitNotes في bonusData بمفتاح sup_<id>)
var _avList=[],_avPhotos=[],_avPhotoCache={};
function _avMonth(){var m=window._avM;if(!m){var d=new Date(bizDate()+'T00:00:00');m=window._avM={y:d.getFullYear(),m:d.getMonth()+1};}return m;}
function _avYM(){var m=_avMonth();return m.y+'-'+String(m.m).padStart(2,'0');}
async function initSupNotesPage(){
  var body=document.getElementById('supnotes-body');if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{
    var res=await Promise.all([fbGet('adminVisits'),loadBonusData(),emps.length?emps:fbGet('employees')]);
    _avList=res[0]||[];if(!emps.length)emps=res[2];
  }catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل — '+esc(e.message||'')+'</div>';return;}
  renderSupNotes();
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
  var list=_avOfMonth(),ded=list.filter(function(v){return v.deduct;});
  var h=UI.btn({label:'زيارة جديدة',icon:'plus',block:true,onclick:'openAdminVisitForm()'})+_avMonthNav()+
    UI.stats([{value:list.length,label:'زيارة'},{value:ded.length,label:'خصم (−'+BONUS_NOTE_DEDUCT+' ريال)',tone:ded.length?'bad':'ok'}]);
  // ملخص الخصومات لكل مشرف
  var bySup={};ded.forEach(function(v){bySup[v.supId]=bySup[v.supId]||{name:v.supName,n:0};bySup[v.supId].n++;});
  var ks=Object.keys(bySup);
  if(ks.length)h+=UI.note(ks.map(function(k){return esc(bySup[k].name||'')+': '+bySup[k].n+' × '+BONUS_NOTE_DEDUCT+' = −'+(bySup[k].n*BONUS_NOTE_DEDUCT)+' ريال';}).join('\n'),'bad','alert');
  h+=list.length?list.map(function(v,i){return _avCard(v,false,i);}).join(''):UI.empty('visit_notes','لا توجد زيارات هذا الشهر');
  body.innerHTML=h;
}
function _avCard(v,ro,i){
  var ratio=v.total?v.score/v.total:null;
  var h=UI.head(esc(v.branchName||''),'المشرف: '+esc(v.supName||'—')+' · '+esc(v.date||''),ratio==null?'':UI.chip(v.score+'/'+v.total,ratio>=0.9?'ok':ratio>=0.7?'warn':'bad'));
  if(v.note)h+=UI.note(esc(v.note),'neutral','message');
  var fails=(v.checklist||[]).filter(function(c){return c.ok===false;});
  if(fails.length)h+=UI.note(fails.map(function(c){return esc(c.item);}).join(' · '),'bad','x');
  h+='<div id="avph-'+v.id+'" class="ui-thumbs">'+(v.photoCount?UI.btn({label:'عرض الصور ('+v.photoCount+')',icon:'image',variant:'soft',small:true,onclick:"_avShowPhotos('"+v.id+"')"}):'')+'</div>';
  if(ro)h+=UI.note(v.deduct?'خصم −'+BONUS_NOTE_DEDUCT+' ريال من البونص':'بدون خصم',v.deduct?'bad':'ok',v.deduct?'alert':'check');
  else h+=UI.row(
    UI.btn({label:v.deduct?'الخصم مطبّق (−'+BONUS_NOTE_DEDUCT+' ريال) — إلغاء':'تطبيق الخصم (−'+BONUS_NOTE_DEDUCT+' ريال)',variant:v.deduct?'danger':'ghost',small:true,grow:true,onclick:"_avToggleDeduct('"+v.id+"')"})+
    UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف الزيارة',onclick:"_avDelete('"+v.id+"')"}));
  return UI.card(h,{i:i||0,tone:v.deduct?'bad':''});
}
async function _avShowPhotos(id){
  var box=document.getElementById('avph-'+id);if(!box)return;
  box.innerHTML='<span class="ui-hint">جاري التحميل...</span>';
  try{
    if(!_avPhotoCache[id]){
      var body={structuredQuery:{from:[{collectionId:'adminVisitPhotos'}],where:{fieldFilter:{field:{fieldPath:'visitId'},op:'EQUAL',value:{stringValue:id}}}}};
      var res=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      _avPhotoCache[id]=(res||[]).filter(function(x){return x&&x.document;}).map(function(x){return _fbDoc(x.document).data;});
    }
    box.innerHTML=_avPhotoCache[id].map(function(src){return '<img src="'+src+'" alt="صورة من الزيارة" onclick="_avViewImg(this.src)"/>';}).join('')||'<span class="ui-hint">لا توجد صور</span>';
  }catch(e){box.innerHTML=UI.note('تعذّر تحميل الصور','bad','alert');}
}
function _avViewImg(src){showM('<img src="'+src+'" style="width:100%;border-radius:10px;"/><button class="fcancel" style="width:100%;margin-top:10px;" onclick="closeM()">إغلاق</button>');}

// ── عرض المشرف: زيارات فروعه فقط (قراءة فقط) ──
async function initSupVisitNotes(body){
  body=body||document.getElementById('sup-mod-body');if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{_avList=await fbGet('adminVisits',{fresh:true})||[];}catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل — '+esc(e.message||'')+'</div>';return;}
  renderSupVisitNotes();
}
function renderSupVisitNotes(){
  var body=document.getElementById('sup-mod-body');if(!body||!curUser)return;
  var list=_avOfMonth(function(v){return v.supId===curUser.id;}),ded=list.filter(function(v){return v.deduct;}).length;
  var h=_avMonthNav()+UI.stats([{value:list.length,label:'زيارة'},
    {value:ded?'−'+(ded*BONUS_NOTE_DEDUCT)+' ريال':'0',label:'خصم من البونص'+(ded?' ('+ded+' ملاحظة)':''),tone:ded?'bad':'ok'}]);
  h+=list.length?list.map(function(v,i){return _avCard(v,true,i);}).join(''):UI.empty('visit_notes','لا توجد زيارات على فروعك هذا الشهر');
  body.innerHTML=h;
}
// ── نموذج الزيارة ──
var AV_CK_ADD='إضافة تشيك ليست تقييم الفرع',AV_CK_REMOVE='إزالة التشيك ليست';
function openAdminVisitForm(){
  _avPhotos=[];window._avPhotos=_avPhotos;window._avCheck=false;
  var brs=_bonusBranchList();
  var h='<div class="shtitle">زيارة جديدة — ملاحظات المشرف</div>'+
    '<label class="flbl">الفرع *</label><select class="finp" id="av-br"><option value="">— اختر —</option>'+
    brs.map(function(x,i){return '<option value="'+i+'">'+esc(x.branch.name)+' — '+esc(x.emp.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">التاريخ</label><input class="finp" id="av-date" type="date" value="'+bizDate()+'"/>'+
    UI.btn({id:'av-ck-btn',label:AV_CK_ADD,icon:'list',variant:'soft',block:true,onclick:'_avToggleChecklist()'})+
    '<div id="av-ck" hidden></div>'+
    _reqPhotoInput('_avPhotos','av-thumbs')+
    '<label class="flbl">ملاحظات المشرف</label><textarea class="finp" id="av-note" rows="3" placeholder="الملاحظات على المشرف / الفرع..."></textarea>'+
    '<label class="ui-check ui-bad"><span>تطبيق الخصم على المشرف (−'+BONUS_NOTE_DEDUCT+' ريال من البونص)</span><input type="checkbox" id="av-deduct"/></label>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveAdminVisit()">حفظ الزيارة</button></div>';
  showM(h);
  window._avBranches=brs;
}
function _avToggleChecklist(){
  var box=document.getElementById('av-ck'),lbl=document.querySelector('#av-ck-btn span');if(!box)return;
  window._avCheck=!window._avCheck;
  if(!window._avCheck){box.hidden=true;box.innerHTML='';if(lbl)lbl.textContent=AV_CK_ADD;return;}
  var i=0,h='';
  window._avItems=[];
  formSections('branch_eval').forEach(function(sec){
    h+='<div class="ui-group"><b>'+esc(sec.sec||'')+'</b>';
    sec.items.forEach(function(item){
      window._avItems.push({cat:sec.sec||'',item:item});
      h+='<div class="ui-yn"><span>'+esc(item)+'</span><div>'+
        '<label class="ui-ok-t" title="مطابق"><input type="radio" name="avi_'+i+'" value="1" onchange="_avScore()"/>✓</label>'+
        '<label class="ui-bad-t" title="غير مطابق"><input type="radio" name="avi_'+i+'" value="0" onchange="_avScore()"/>✗</label></div></div>';
      i++;
    });
    h+='</div>';
  });
  h+='<div id="av-score" class="ui-score">0/'+i+'</div>';
  box.innerHTML=h;box.hidden=false;if(lbl)lbl.textContent=AV_CK_REMOVE;
}
function _avScore(){
  var n=(window._avItems||[]).length,y=0,a=0;
  for(var i=0;i<n;i++){var s=document.querySelector('input[name=avi_'+i+']:checked');if(s){a++;if(s.value==='1')y++;}}
  var el=document.getElementById('av-score');if(el)el.textContent=y+'/'+n+(a<n?' (أُجيب '+a+')':'');
}
async function saveAdminVisit(){
  var bi=document.getElementById('av-br').value;
  if(bi===''){alert('اختر الفرع');return;}
  var x=(window._avBranches||[])[parseInt(bi)];if(!x)return;
  var date=document.getElementById('av-date').value||bizDate();
  var note=(document.getElementById('av-note').value||'').trim();
  var deduct=document.getElementById('av-deduct').checked;
  var checklist=[],score=0,total=0;
  if(window._avCheck){
    (window._avItems||[]).forEach(function(it,i){var s=document.querySelector('input[name=avi_'+i+']:checked');if(s){checklist.push({cat:it.cat,item:it.item,ok:s.value==='1'});total++;if(s.value==='1')score++;}});
  }
  if(!checklist.length&&!_avPhotos.length){alert('أضف تشيك ليست أو صوراً (واحد منهما على الأقل)');return;}
  var btn=document.getElementById('fok');btn.disabled=true;btn.textContent='جاري الحفظ...';
  try{
    var v={date:date,branchId:x.bid||x.branch.name,branchName:x.branch.name,supId:x.emp.id,supName:x.emp.name,
      checklist:checklist,score:score,total:total,note:note,deduct:deduct,photoCount:_avPhotos.length,createdAt:new Date().toISOString()};
    var res=await fbAdd('adminVisits',v);
    v.id=res&&res.name?res.name.split('/').pop():'';
    for(var i=0;i<_avPhotos.length;i++)await fbAdd('adminVisitPhotos',{visitId:v.id,data:_avPhotos[i],at:new Date().toISOString()});
    if(v.id)_avPhotoCache[v.id]=_avPhotos.slice();
    if(!_avList.some(function(z){return z.id===v.id;}))_avList.push(v);
    if(deduct)await _avSyncSupNotes(v.supId,v.supName,date);
    var d=new Date(date+'T00:00:00');window._avM={y:d.getFullYear(),m:d.getMonth()+1};
    closeM();renderSupNotes();
  }catch(e){btn.disabled=false;btn.textContent='إعادة المحاولة';throw e;}
}
async function _avToggleDeduct(id){
  var v=_avList.find(function(x){return x.id===id;});if(!v)return;
  var nv=!v.deduct;
  if(!confirm(nv?'تطبيق خصم '+BONUS_NOTE_DEDUCT+' ريال على '+(v.supName||'المشرف')+'؟':'إلغاء خصم '+BONUS_NOTE_DEDUCT+' ريال عن '+(v.supName||'المشرف')+'؟'))return;
  await fbUp('adminVisits',id,{deduct:nv});v.deduct=nv;
  await _avSyncSupNotes(v.supId,v.supName,v.date);
  renderSupNotes();
}
async function _avDelete(id){
  var v=_avList.find(function(x){return x.id===id;});if(!v)return;
  if(!confirm('حذف هذه الزيارة'+(v.deduct?' (وإلغاء خصمها)':'')+'؟'))return;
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
