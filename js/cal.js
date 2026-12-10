// ══ تقويم الشهر: فعاليات التسوق والعروض ══
// opsCalendar/{YYYY-MM} = {events:[{id, from, to, title, kind:'event'|'offer', desc}], notes, updatedAt}
// المدير العام يضيف ويعدّل بداية كل شهر. المشرفين والفروع يشوفونه قراءة بس.
var _cal={ym:'',doc:null,edit:false,el:null};
// أنواع التقويم تتدار من الإعدادات ← القوائم (js/lists.js). calKind يرجّع [الاسم، English، اللون] ويشمل المحذوف.
function calKind(k){var all=_listAll('calKinds'),x=all.find(function(i){return i.id===k;})||all[0]||LISTS.calKinds.defaults[0];
  return [x.name,x.nameEn||x.name,/^#[0-9a-fA-F]{6}$/.test(x.color||'')?x.color:'#003B72'];}
var CAL_DAYS=[['أحد','Sun'],['اثنين','Mon'],['ثلاثاء','Tue'],['أربعاء','Wed'],['خميس','Thu'],['جمعة','Fri'],['سبت','Sat']];
var CAL_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
var CAL_MONTHS_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
function calL(a,e){return (typeof L==='function')?L(a,e):a;}
function calYm(d){return d.slice(0,7);}
function calShift(ym,n){var y=+ym.slice(0,4),m=+ym.slice(5,7)-1+n;y+=Math.floor(m/12);m=((m%12)+12)%12;return y+'-'+String(m+1).padStart(2,'0');}
async function calInit(el,canEdit){await loadLists();
  _cal.el=el;_cal.edit=!!canEdit;_cal.ym=_cal.ym||calYm(opsNow().date);
  await calLoad();
}
async function calLoad(){
  _cal.el.innerHTML='<div class="load-st">'+calL('جاري التحميل...','Loading...')+'</div>';
  try{_cal.doc=await attDoc('opsCalendar',_cal.ym)||{events:[],notes:''};}
  catch(e){_cal.el.innerHTML='<div class="empty-st">'+calL('تعذّر التحميل','Could not load')+'</div>';return;}
  calRender();
}
function calMove(n){_cal.ym=calShift(_cal.ym,n);calLoad();}
function calEventsOn(d){return (_cal.doc.events||[]).filter(function(e){return e.from<=d&&(e.to||e.from)>=d;});}
function calRender(){
  var ym=_cal.ym,y=+ym.slice(0,4),m=+ym.slice(5,7),first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),days=new Date(Date.UTC(y,m,0)).getUTCDate();
  var today=opsNow().date,en=(typeof rsEn==='function')&&rsEn();
  var h='<div class="cal-nav"><button onclick="calMove(-1)" aria-label="'+calL('الشهر السابق','Previous month')+'">›</button><b>'+(en?CAL_MONTHS_EN[m-1]:CAL_MONTHS[m-1])+' '+y+'</b><button onclick="calMove(1)" aria-label="'+calL('الشهر الجاي','Next month')+'">‹</button></div>';
  h+='<div class="cal-legend">'+listItems('calKinds').map(function(x){var k=calKind(x.id);return '<span><i style="background:'+k[2]+'"></i>'+esc(en?k[1]:k[0])+'</span>';}).join('')+'</div>';
  h+='<div class="cal-grid">'+CAL_DAYS.map(function(d){return '<div class="cal-dh">'+(en?d[1]:d[0])+'</div>';}).join('');
  for(var i=0;i<first;i++)h+='<div class="cal-c empty"></div>';
  for(var d=1;d<=days;d++){
    var ds=ym+'-'+String(d).padStart(2,'0'),evs=calEventsOn(ds);
    h+='<div class="cal-c'+(ds===today?' today':'')+(evs.length?' has':'')+'" data-d="'+ds+'" onclick="calDay(this.getAttribute(\'data-d\'))" role="button" tabindex="0"><span class="cal-n">'+d+'</span>'+
      evs.slice(0,2).map(function(e){return '<span class="cal-ev" style="background:'+calKind(e.kind)[2]+'">'+esc(e.title)+'</span>';}).join('')+
      (evs.length>2?'<span class="cal-more">+'+(evs.length-2)+'</span>':'')+'</div>';
  }
  h+='</div>';
  // المكتوبات تحت الجدول
  var list=(_cal.doc.events||[]).slice().sort(function(a,b){return a.from.localeCompare(b.from);});
  h+='<div class="mt-16 sechd">'+calL('فعاليات وعروض الشهر','This month\'s events and offers')+'</div>';
  h+=list.length?list.map(function(e){var k=calKind(e.kind);
    return '<div class="cal-row"><span class="cal-bar" style="background:'+k[2]+'"></span><div class="flex-1 minw-0"><b>'+esc(e.title)+'</b><div class="cal-sub">'+esc(en?k[1]:k[0])+' · '+calRange(e)+'</div>'+(e.desc?'<div class="cal-desc">'+esc(e.desc)+'</div>':'')+'</div>'+
      (_cal.edit?'<button class="cal-edit" data-id="'+esc(e.id)+'" onclick="calEdit(this.getAttribute(\'data-id\'))">تعديل</button>':'')+'</div>';}).join('')
    :'<div class="p-14 empty-st">'+calL('ما فيه فعاليات أو عروض لهذا الشهر','No events or offers this month')+'</div>';
  if(_cal.edit||_cal.doc.notes)h+='<div class="sechd">'+calL('ملاحظات الشهر','Month notes')+'</div>';
  if(_cal.edit)h+='<textarea class="finp" id="cal-notes" rows="4" placeholder="مثال: كل العروض تبدأ 12 الظهر، والكود يتكتب على الفاتورة">'+esc(_cal.doc.notes||'')+'</textarea><button class="w-100p mb-10 fok" id="cal-nsave" onclick="calSaveNotes()">حفظ الملاحظات</button>';
  else if(_cal.doc.notes)h+='<div class="card cal-notes">'+esc(_cal.doc.notes)+'</div>';
  if(_cal.edit)h+='<button onclick="calEdit(\'\')" class="cal-add">+ فعالية أو عرض</button>';
  _cal.el.innerHTML=h;
}
function calFmt(d){var p=d.split('-');return (+p[2])+'/'+(+p[1]);}
function calRange(e){return (!e.to||e.to===e.from)?calFmt(e.from):calFmt(e.from)+' – '+calFmt(e.to);}
function calDay(ds){
  var evs=calEventsOn(ds),en=(typeof rsEn==='function')&&rsEn();
  if(!_cal.edit&&document.getElementById('cal-m'))return; // داخل نافذة الفرع: القائمة تحت الجدول تكفي
  if(!evs.length&&!_cal.edit)return;
  if(!evs.length){calEdit('',ds);return;}
  var h='<div class="shtitle">'+calFmt(ds)+'</div>'+evs.map(function(e){var k=calKind(e.kind);
    return '<div class="cal-row"><span class="cal-bar" style="background:'+k[2]+'"></span><div class="flex-1"><b>'+esc(e.title)+'</b><div class="cal-sub">'+esc(en?k[1]:k[0])+' · '+calRange(e)+'</div>'+(e.desc?'<div class="cal-desc">'+esc(e.desc)+'</div>':'')+'</div>'+
      (_cal.edit?'<button class="cal-edit" data-id="'+esc(e.id)+'" onclick="calEdit(this.getAttribute(\'data-id\'))">تعديل</button>':'')+'</div>';}).join('');
  h+='<div class="fbrow">'+(_cal.edit?'<button class="fcancel" data-d="'+ds+'" onclick="calEdit(\'\',this.getAttribute(\'data-d\'))">+ إضافة</button>':'')+'<button class="fok" onclick="closeM()">'+calL('إغلاق','Close')+'</button></div>';
  showM(h);
}
function calEdit(id,day){
  if(!_cal.edit)return;
  var e=(_cal.doc.events||[]).find(function(x){return x.id===id;})||{from:day||_cal.ym+'-01',to:'',kind:'event',title:'',desc:''};
  showM('<div class="shtitle">'+(id?'تعديل':'إضافة')+' فعالية أو عرض</div>'+
    '<label class="flbl">النوع</label><select class="finp" id="ce-k">'+listItemsFor('calKinds',function(x){return x.id===e.kind;}).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(e.kind===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">العنوان</label><input class="finp" id="ce-t" value="'+esc(e.title)+'" placeholder="مثال: الجمعة البيضاء"/>'+
    '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr gap-8"><div><label class="flbl">من</label><input type="date" class="finp" id="ce-f" value="'+esc(e.from)+'"/></div><div><label class="flbl">إلى (اختياري)</label><input type="date" class="finp" id="ce-to" value="'+esc(e.to||'')+'"/></div></div>'+
    '<label class="flbl">التفاصيل (اختياري)</label><textarea class="finp" id="ce-d" rows="3" placeholder="الخصم، الكود، المنتجات، الفروع">'+esc(e.desc||'')+'</textarea>'+
    '<div class="fbrow">'+(id?'<button class="c-bad fcancel" data-id="'+esc(id)+'" onclick="calDel(this.getAttribute(\'data-id\'))">حذف</button>':'<button class="fcancel" onclick="closeM()">إلغاء</button>')+
    '<button class="fok" id="fok" data-id="'+esc(id||'')+'" onclick="calSave(this.getAttribute(\'data-id\'))">حفظ</button></div>');
}
async function calPut(events,notes){
  var data={events:events,updatedAt:new Date().toISOString()};if(notes!=null)data.notes=notes;
  await fbUp('opsCalendar',_cal.ym,data);_cal.doc.events=events;if(notes!=null)_cal.doc.notes=notes;
}
async function calSave(id){
  var t=document.getElementById('ce-t').value.trim(),f=document.getElementById('ce-f').value,to=document.getElementById('ce-to').value;
  if(!t){alert('العنوان مطلوب');return;}if(!/^\d{4}-\d{2}-\d{2}$/.test(f)){alert('حدّد تاريخ البداية');return;}
  if(to&&to<f){alert('تاريخ النهاية قبل البداية');return;}
  if(calYm(f)!==_cal.ym){alert('التاريخ لازم يكون في نفس الشهر المعروض. للشهر الثاني انتقل له وأضفها هناك.');return;}
  var ev={id:id||('e'+Date.now().toString(36)),from:f,to:to&&to!==f?to:'',kind:document.getElementById('ce-k').value,title:t,desc:document.getElementById('ce-d').value.trim()};
  var list=(_cal.doc.events||[]).filter(function(x){return x.id!==ev.id;});list.push(ev);
  document.getElementById('fok').disabled=true;
  try{await calPut(list,null);closeM();calRender();}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}
async function calDel(id){
  if(!confirm('حذف من التقويم؟'))return;
  try{await calPut((_cal.doc.events||[]).filter(function(x){return x.id!==id;}),null);closeM();calRender();}catch(e){alert('تعذّر: '+(e&&e.message||''));}
}
async function calSaveNotes(){
  var b=document.getElementById('cal-nsave');b.disabled=true;
  try{await calPut(_cal.doc.events||[],document.getElementById('cal-notes').value.trim());b.textContent='انحفظ ✓';setTimeout(function(){b.textContent='حفظ الملاحظات';b.disabled=false;},1500);}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));b.disabled=false;}
}
// الفرع يفتحه من صفحته (قراءة بس)
function calOpenBranch(){showM('<div class="shtitle">'+calL('تقويم الشهر','Monthly calendar')+'</div><div id="cal-m"></div><div class="fbrow"><button class="fok" onclick="closeM()">'+calL('إغلاق','Close')+'</button></div>');calInit(document.getElementById('cal-m'),false);}
