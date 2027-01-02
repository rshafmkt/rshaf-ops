// ══ المعدات (الإضافة 6) + الصيانة الوقائية (7) + مؤشرات التشغيل (13) ══
// equipment/{id} = {branchId, branchName, ownerId (مشرف الفرع), typeId, typeName, name, serial, purchaseDate 'YYYY-MM-DD',
//   estValue (القيمة التقديرية ر.س), lifeYears (العمر الافتراضي بالسنوات), status active|repair|retired,
//   moves:[{from,fromName,to,toName,date,at,by,byName,note}], maint:[{date,cost,requestId,note,kind repair|preventive,branchId,at,by,byName}],
//   createdAt, createdBy, updatedAt}
// سجل التنقلات والصيانة داخل الجهاز نفسه (يزيد بس، ما ينمسح) عشان الجهاز يحتفظ بتاريخه كامل.
// الإهلاك قسط ثابت: السنوي = القيمة ÷ العمر. النسبة المتراكمة = الأشهر من الشراء ÷ أشهر العمر (بحد أقصى 100%).
// أنواع المعدات من الإعدادات ← القوائم ← «أنواع المعدات» (العمر الافتراضي + كل كم يوم صيانة وقائية). الناقص = «غير متوفر».
// الصيانة الوقائية: السكربت (RshafOpsSync.gs ← preventiveTasks) يفتح مهمة prev_<الجهاز>_<الموعد> لمشرف الفرع لما يحين موعدها.
var EQ={list:[],br:'',busy:false,body:null};
var EQ_ST={active:['نشط','ok'],repair:['في الصيانة','warn'],retired:['خارج الخدمة','neutral']};
function eqMe(){return curRole==='super'?'admin':(curUser&&curUser.id)||'';}
function eqMeName(){return curRole==='super'?'الرئيس التنفيذي':(curUser&&curUser.name)||'';}
function eqCanEdit(e){return curRole==='super'||(!!curUser&&!isAdminKind(curUser)&&(!e||e.ownerId===curUser.id));}
function eqBranches(){return curRole==='super'||(curUser&&(isAdminKind(curUser)||supType(curUser)==='quality'))?_reqAllBranches():_reqMyBranches();}
function eqMoney(n){return (Math.round((+n||0)*100)/100).toLocaleString('en-US')+' ر.س';}
function eqToday(){return typeof bizDate==='function'?bizDate():new Date().toISOString().slice(0,10);}
async function eqInit(body){
  EQ.body=body||document.getElementById('eq-body');
  EQ.body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  await loadLists();
  try{if(!emps.length&&curRole==='super')emps=await fbGet('employees');}catch(e){}
  try{EQ.list=await fbGet('equipment',{fresh:true});}catch(e){EQ.body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  eqRender();
}
// الإهلاك: null لو ناقص تاريخ الشراء أو القيمة أو العمر
function eqDep(e,today){
  var life=+e.lifeYears||0,v=+e.estValue,pd=e.purchaseDate||'';
  if(!(life>0)||!(v>=0)||!/^\d{4}-\d{2}-\d{2}$/.test(pd))return null;
  var t=today||eqToday();
  var m=(+t.slice(0,4)-+pd.slice(0,4))*12+(+t.slice(5,7)-+pd.slice(5,7))-(+t.slice(8,10)<+pd.slice(8,10)?1:0);
  if(m<0)m=0;
  var pct=Math.min(1,m/(life*12));
  return {months:m,pct:pct,annual:v/life,book:v*(1-pct)};
}
function eqType(id){return listItems('equipmentTypes').find(function(t){return t.id===id;})||null;}
// موعد الصيانة الوقائية الجاية: آخر صيانة وقائية (أو تاريخ الشراء، أو تاريخ الإضافة) + الدورية
function eqNextPrev(e){
  var t=_listAll('equipmentTypes').find(function(x){return x.id===e.typeId;}),every=t&&+t.everyDays||0;
  if(!(every>0)||e.status==='retired')return null;
  var last=(e.maint||[]).filter(function(m){return m.kind==='preventive';}).map(function(m){return m.date||'';}).sort().pop()||e.purchaseDate||(e.createdAt||'').slice(0,10);
  if(!last)return null;
  var d=new Date(last+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+every);return d.toISOString().slice(0,10);
}
function eqBrFilter(v){EQ.br=v;eqRender();}
function eqRender(){
  var brs=eqBranches(),ids={};brs.forEach(function(b){ids[b.id]=1;});
  var L=EQ.list.filter(function(e){return (curRole==='super'||isAdminKind(curUser)||supType(curUser)==='quality'||ids[e.branchId]||e.ownerId===eqMe())&&(!EQ.br||e.branchId===EQ.br);});
  L.sort(function(a,b){return (a.branchName||'').localeCompare(b.branchName||'')||(a.name||'').localeCompare(b.name||'');});
  var h='';
  if(eqCanEdit())h+=UI.btn({label:'+ إضافة جهاز',block:true,onclick:"eqForm('')"})+'<div class="mt-8 mb-8">'+UI.btn({label:'رفع المعدات من Excel',icon:'upload',variant:'soft',block:true,onclick:'eqxForm()'})+'</div>';
  h+='<select class="finp mb-10" onchange="eqBrFilter(this.value)"><option value="">كل الفروع</option>'+brs.map(function(b){return '<option value="'+UI.attr(b.id)+'"'+(b.id===EQ.br?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>';
  var act=L.filter(function(e){return e.status!=='retired';}),tv=0,tb=0,nb=0;
  act.forEach(function(e){tv+=+e.estValue||0;var d=eqDep(e);if(d)tb+=d.book;else nb++;});
  if(L.length)h+=UI.stats([{value:act.length,label:'جهاز في الخدمة',tone:'brand'},{value:eqMoney(tv),label:'القيمة التقديرية',tone:'info'},
    {value:eqMoney(tb)+(nb?'*':''),label:'القيمة الدفترية الحالية',tone:'ok'},{value:L.filter(function(e){return e.status==='repair';}).length,label:'في الصيانة',tone:'warn'}]);
  if(nb)h+=UI.note('* أجهزة بدون إهلاك محسوب: '+nb+'. ينقصها تاريخ الشراء أو القيمة أو العمر الافتراضي (غير متوفر).','warn','info');
  // إجمالي كل فرع
  if(!EQ.br&&L.length){var per={};act.forEach(function(e){var p=per[e.branchId]=per[e.branchId]||{name:e.branchName,n:0,v:0,b:0};p.n++;p.v+=+e.estValue||0;var d=eqDep(e);p.b+=d?d.book:0;});
    h+='<div class="sechd">قيمة معدات كل فرع</div><table class="w-100p fs-12"><tr><th class="ta-right">الفرع</th><th>الأجهزة</th><th>القيمة</th><th>الدفترية</th></tr>'+
      Object.keys(per).map(function(k){var p=per[k];return '<tr><td>'+esc(p.name||k)+'</td><td class="ta-center">'+p.n+'</td><td class="ta-center">'+eqMoney(p.v)+'</td><td class="ta-center">'+eqMoney(p.b)+'</td></tr>';}).join('')+'</table>';}
  if(!L.length)h+=UI.empty('warehouse','لا توجد أجهزة مسجّلة');
  var today=eqToday();
  L.forEach(function(e,i){var st=EQ_ST[e.status]||[e.status,'neutral'],d=eqDep(e),np=eqNextPrev(e);
    h+=UI.card(UI.head(esc(e.name||'')+' · '+esc(e.typeName||''),esc(e.branchName||'')+(e.serial?' · '+esc(e.serial):''),UI.chip(st[0],st[1]))+
      UI.meta('القيمة '+(e.estValue!=null&&e.estValue!==''?eqMoney(e.estValue):'غير متوفرة')+' · '+(d?'الإهلاك '+Math.round(d.pct*100)+'% · الدفترية '+eqMoney(d.book):'الإهلاك غير متوفر'),'coins')+
      (np?UI.meta('الصيانة الوقائية القادمة: '+np+(np<=today?' '+UI.chip('حان موعدها','warn'):''),'calendar'):'')+
      UI.row(UI.btn({label:'فتح',variant:'soft',small:true,onclick:"eqOpen('"+e.id+"')"})),{i:i});
  });
  EQ.body.innerHTML=h;
}
function eqGet(id){return EQ.list.find(function(x){return x.id===id;});}
function eqOpen(id){
  var e=eqGet(id);if(!e)return;var st=EQ_ST[e.status]||[e.status,'neutral'],d=eqDep(e),can=eqCanEdit(e),np=eqNextPrev(e);
  var h='<div class="shtitle">'+esc(e.name||'')+'</div><div class="mb-8">'+UI.chip(st[0],st[1])+' <span class="fs-11 c-text-3">'+esc(e.typeName||'')+' · '+esc(e.branchName||'')+'</span></div>';
  h+='<table class="w-100p fs-12">'+
    [['الرقم التسلسلي',e.serial||'—'],['تاريخ الشراء',e.purchaseDate||'غير متوفر'],['القيمة التقديرية',e.estValue!=null&&e.estValue!==''?eqMoney(e.estValue):'غير متوفر'],
     ['العمر الافتراضي',e.lifeYears?(e.lifeYears==1?'سنة واحدة':e.lifeYears==2?'سنتان':e.lifeYears+(e.lifeYears%100>=3&&e.lifeYears%100<=10?' سنوات':' سنة')):'غير متوفر'],['الإهلاك السنوي',d?eqMoney(d.annual):'غير متوفر'],
     ['الإهلاك المتراكم',d?Math.round(d.pct*100)+'% ('+arC(d.months,'شهر')+')':'غير متوفر'],['القيمة الدفترية الحالية',d?eqMoney(d.book):'غير متوفرة'],
     ['الصيانة الوقائية القادمة',np||'—']].map(function(r){return '<tr><td class="c-text-3">'+r[0]+'</td><td>'+esc(String(r[1]))+'</td></tr>';}).join('')+'</table>';
  var mt=(e.maint||[]).slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'');}),tc=0;mt.forEach(function(m){tc+=+m.cost||0;});
  h+='<div class="sechd">سجل الصيانة ('+mt.length+(mt.length?' · '+eqMoney(tc):'')+')</div>'+(mt.length?mt.map(function(m){
    return '<div class="fs-11 c-text-3">'+rsD(m.date||'')+' · '+(m.kind==='preventive'?'وقائية':'إصلاح')+' · '+eqMoney(m.cost)+(m.requestId?' · طلب '+esc(m.requestId):'')+(m.note?' · '+esc(m.note):'')+' · '+esc(m.byName||'')+'</div>';}).join(''):'<div class="fs-12 c-text-3">لا توجد صيانة مسجّلة</div>');
  var mv=(e.moves||[]).slice().sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});
  h+='<div class="sechd">التنقلات ('+mv.length+')</div>'+(mv.length?mv.map(function(m){
    return '<div class="fs-11 c-text-3">'+rsD(m.date||'')+' · من '+esc(m.fromName||'')+' إلى '+esc(m.toName||'')+' · '+esc(m.byName||'')+(m.note?' ('+esc(m.note)+')':'')+'</div>';}).join(''):'<div class="fs-12 c-text-3">لم ينتقل من فرعه</div>');
  if(can)h+='<div class="d-flex gap-8 mt-10" style="flex-wrap:wrap">'+UI.btn({label:'+ صيانة',variant:'soft',onclick:"eqMaintForm('"+id+"')"})+
    UI.btn({label:'نقل لفرع آخر',variant:'soft',onclick:"eqMoveForm('"+id+"')"})+UI.btn({label:'تعديل',variant:'soft',onclick:"eqForm('"+id+"')"})+'</div>';
  h+='<div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
function eqForm(id){
  var e=id?eqGet(id):{status:'active'};if(!e)return;
  var brs=eqBranches(),types=listItems('equipmentTypes');
  if(!types.length){alert('لا توجد أنواع معدات. تُضاف من الإعدادات ← القوائم ← أنواع المعدات.');return;}
  var h='<div class="shtitle">'+(id?'تعديل جهاز':'إضافة جهاز')+'</div>';
  if(!id)h+='<label class="flbl">الفرع *</label><select class="finp" id="eq-br">'+brs.map(function(b){return '<option value="'+UI.attr(b.id)+'"'+(b.id===EQ.br?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>';
  h+='<label class="flbl">النوع *</label><select class="finp" id="eq-t" onchange="eqTypePick()">'+types.map(function(t){return '<option value="'+UI.attr(t.id)+'"'+(t.id===e.typeId?' selected':'')+'>'+esc(t.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">الاسم *</label><input class="finp" id="eq-n" value="'+UI.attr(e.name||'')+'" placeholder="مثل: ماكينة القهوة الرئيسية"/>'+
    '<label class="flbl">الرقم التسلسلي</label><input class="finp dir-ltr" id="eq-s" value="'+UI.attr(e.serial||'')+'"/>'+
    '<div class="fgrid"><div><label class="flbl">تاريخ الشراء</label><input class="finp" type="date" id="eq-d" value="'+UI.attr(e.purchaseDate||'')+'"/></div>'+
    '<div><label class="flbl">القيمة التقديرية (ر.س)</label><input class="finp" type="number" min="0" step="any" inputmode="decimal" id="eq-v" value="'+UI.attr(e.estValue==null?'':e.estValue)+'"/></div></div>'+
    '<label class="flbl">العمر الافتراضي (سنوات)</label><input class="finp" type="number" min="0" step="any" id="eq-l" value="'+UI.attr(e.lifeYears||'')+'"/>'+
    '<div class="ui-hint" id="eq-lh"></div>'+
    '<label class="flbl">الحالة</label><select class="finp" id="eq-st">'+Object.keys(EQ_ST).map(function(k){return '<option value="'+k+'"'+(k===e.status?' selected':'')+'>'+EQ_ST[k][0]+'</option>';}).join('')+'</select>'+
    '<div class="fbrow"><button class="fcancel" onclick="'+(id?"eqOpen('"+id+"')":'closeM()')+'">رجوع</button><button class="fok" id="eq-ok" onclick="eqSave(\''+(id||'')+'\')">حفظ</button></div>';
  showM(h);eqTypePick(!!id);
}
function eqTypePick(keep){
  var t=eqType((document.getElementById('eq-t')||{}).value),l=document.getElementById('eq-l'),hint=document.getElementById('eq-lh');if(!l)return;
  var def=t&&+t.lifeYears||0;
  if(!keep&&def)l.value=def;
  if(hint)hint.textContent=def?'الافتراضي لهذا النوع (بالسنوات): '+def+' (يمكن تغييره لهذا الجهاز).':'لا يوجد عمر افتراضي لهذا النوع في الإعدادات. يمكن كتابته هنا أو تركه فارغاً (الإهلاك غير متوفر).';
}
async function eqSave(id){
  var g=function(k){return (document.getElementById(k)||{}).value||'';};
  var name=g('eq-n').trim(),tid=g('eq-t');if(!name){alert('اسم الجهاز مطلوب');return;}
  var v=g('eq-v'),l=g('eq-l');
  var data={typeId:tid,typeName:listName('equipmentTypes',tid),name:name,serial:g('eq-s').trim(),purchaseDate:g('eq-d'),
    estValue:v===''?null:Math.max(0,+v),lifeYears:l===''?null:Math.max(0,+l),status:g('eq-st')||'active',updatedAt:new Date().toISOString()};
  var b=document.getElementById('eq-ok');b.disabled=true;b.textContent='جارٍ...';
  try{
    if(!id){
      var br=_reqBranchInfo(g('eq-br'));if(!br){alert('الرجاء اختيار الفرع');b.disabled=false;b.textContent='حفظ';return;}
      Object.assign(data,{branchId:br.id,branchName:br.name,ownerId:br.owner||eqMe(),moves:[],maint:[],createdAt:data.updatedAt,createdBy:eqMe()});
      var r=await fbAdd('equipment',data);data.id=r&&r.name?r.name.split('/').pop():'';EQ.list.push(data);
    }else{await fbUp('equipment',id,data);Object.assign(eqGet(id),data);}
    closeM();eqRender();fbToast('تم الحفظ');
  }catch(e){alert('تعذّر الحفظ: '+(e.message||''));b.disabled=false;b.textContent='حفظ';}
}
function eqMoveForm(id){
  var e=eqGet(id);if(!e)return;
  var brs=_reqAllBranches().filter(function(b){return b.id!==e.branchId;});
  showM('<div class="shtitle">نقل '+esc(e.name)+'</div><div class="ui-hint">من '+esc(e.branchName)+'. بعد النقل يتبع الجهاز مشرف الفرع الجديد.</div>'+
    '<label class="flbl">إلى فرع *</label><select class="finp" id="eqm-b">'+brs.map(function(b){return '<option value="'+UI.attr(b.id)+'">'+esc(b.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">تاريخ النقل</label><input class="finp" type="date" id="eqm-d" value="'+eqToday()+'"/>'+
    '<label class="flbl">ملاحظة</label><input class="finp" id="eqm-n"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="eqOpen(\''+id+'\')">رجوع</button><button class="fok" id="eqm-ok" onclick="eqMove(\''+id+'\')">نقل</button></div>');
}
async function eqMove(id){
  var e=eqGet(id);if(!e)return;var to=_reqBranchInfo(document.getElementById('eqm-b').value);if(!to){alert('الرجاء اختيار الفرع');return;}
  var okb=document.getElementById('eqm-ok'),now=okb._at=okb._at||new Date().toISOString(); // نفس الوقت عند الإعادة
  var to0=e.branchId,mv={from:e.branchId,fromName:e.branchName,to:to.id,toName:to.name,date:document.getElementById('eqm-d').value||eqToday(),at:now,by:eqMe(),byName:eqMeName(),note:(document.getElementById('eqm-n').value||'').trim()};
  document.getElementById('eqm-ok').disabled=true;
  try{
    var d=await fbEdit('equipment',id,function(cur,raw){
      if((cur.moves||[]).some(function(m){return m.at===now&&m.by===mv.by&&m.to===mv.to;}))return {updatedAt:now}; // انحفظ وانقطع الرد
      if(cur.branchId!==to0)throw new Error('نُقل الجهاز من جهاز آخر إلى '+(cur.branchName||'فرع ثانٍ')+'. يجب تحديث الصفحة');
      return {branchId:to.id,branchName:to.name,ownerId:to.owner||'admin',moves:fbKeep(raw,'moves',[mv]),updatedAt:now};});
    Object.assign(e,d);eqOpen(id);eqRender();fbToast('تم نقل الجهاز');}
  catch(x){alert('تعذّر: '+(x.message||''));document.getElementById('eqm-ok').disabled=false;}
}
function eqMaintForm(id,kind){
  var e=eqGet(id);if(!e)return;
  showM('<div class="shtitle">صيانة '+esc(e.name)+'</div>'+
    '<label class="flbl">النوع</label><select class="finp" id="eqx-k"><option value="repair"'+(kind!=='preventive'?' selected':'')+'>إصلاح</option><option value="preventive"'+(kind==='preventive'?' selected':'')+'>وقائية</option></select>'+
    '<div class="fgrid"><div><label class="flbl">التاريخ</label><input class="finp" type="date" id="eqx-d" value="'+eqToday()+'"/></div>'+
    '<div><label class="flbl">التكلفة (ر.س)</label><input class="finp" type="number" min="0" step="any" inputmode="decimal" id="eqx-c" value="0"/></div></div>'+
    '<label class="flbl">رقم طلب الصيانة (اختياري)</label><input class="finp dir-ltr" id="eqx-r"/>'+
    '<label class="flbl">ملاحظة</label><input class="finp" id="eqx-n"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="eqOpen(\''+id+'\')">رجوع</button><button class="fok" id="eqx-ok" onclick="eqMaintSave(\''+id+'\')">حفظ</button></div>');
}
function eqMaintRec(e,o){return {date:o.date||eqToday(),cost:Math.max(0,+o.cost||0),requestId:o.requestId||'',note:o.note||'',kind:o.kind||'repair',branchId:e.branchId,at:new Date().toISOString(),by:eqMe(),byName:eqMeName()};}
// الصيانة تنضاف على آخر نسخة في الخادم، فما تضيع صيانة سجّلها جوال ثاني في نفس الوقت
function eqAddMaint(cur,raw,rec){
  var dup=(cur.maint||[]).some(function(m){return rec.taskId?m.taskId===rec.taskId:m.at===rec.at&&m.by===rec.by;});
  if(dup&&!rec.taskId)return {maint:cur.maint.map(function(m){return m.at===rec.at&&m.by===rec.by?rec:m;}),updatedAt:rec.at}; // إعادة بعد تصحيح التكلفة
  return dup?{updatedAt:rec.at}:{maint:fbKeep(raw,'maint',[rec]),updatedAt:rec.at};
}
async function eqMaintSave(id){
  var e=eqGet(id);if(!e)return;
  var rec=eqMaintRec(e,{date:document.getElementById('eqx-d').value,cost:document.getElementById('eqx-c').value,requestId:(document.getElementById('eqx-r').value||'').trim(),note:(document.getElementById('eqx-n').value||'').trim(),kind:document.getElementById('eqx-k').value});
  var ok=document.getElementById('eqx-ok');ok.disabled=true;rec.at=ok._at=ok._at||rec.at; // نفس الوقت عند الإعادة، فما تتكرر
  try{Object.assign(e,await fbEdit('equipment',id,function(cur,raw){return eqAddMaint(cur,raw,rec);}));eqOpen(id);eqRender();fbToast('تم حفظ الصيانة');}
  catch(x){alert('تعذّر: '+(x.message||''));document.getElementById('eqx-ok').disabled=false;}
}
// مهمة صيانة وقائية خلصت: تنسجل صيانة وقائية على الجهاز (الموعد الجاي يبدأ من اليوم)
async function eqPrevDone(t){
  if(!t||!t.source||t.source.type!=='preventive'||!t.source.eqId)return;
  try{
    var e=await attDoc('equipment',t.source.eqId);if(!e)return;e.id=t.source.eqId;
    if((e.maint||[]).some(function(m){return m.taskId===t.id;}))return;
    var rec=eqMaintRec(e,{kind:'preventive',note:'من مهمة الصيانة الوقائية'});rec.taskId=t.id;
    await fbEdit('equipment',e.id,function(cur,raw){return eqAddMaint(cur,raw,rec);});
    fbInvalidate('equipment');
  }catch(x){console.warn('eqPrevDone',x);alert('أُنجزت المهمة، لكن تعذّر تسجيل الصيانة الوقائية في بطاقة الجهاز. يجب تسجيلها من قسم المعدات: '+(x&&x.message||''));}
}

// ══ مؤشرات التشغيل (الإضافة 13): الهدر والصيانة لكل فرع وللشهر ══
// تكلفة الهدر = الكمية × «تكلفة الوحدة» من مواد المخزون (الإعدادات ← القوائم)، للحالات اللي انربطت بمادة. الباقي «غير متوفر».
// الصيانة: بلاغات الصيانة اللي انفتحت في الشهر، والصيانات المسجّلة على المعدات بتكلفتها.
var KPI={month:''};
function kpiMonthNav(d){var m=KPI.month,y=+m.slice(0,4),mo=+m.slice(5,7)+d;if(mo<1){mo=12;y--;}if(mo>12){mo=1;y++;}KPI.month=y+'-'+String(mo).padStart(2,'0');kpiInit(KPI.body);}
async function kpiInit(body){
  KPI.body=body||document.getElementById('kpi-body');if(!KPI.month)KPI.month=eqToday().slice(0,7);
  KPI.body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  await loadLists();
  var m=KPI.month,rg=[m+'-01',m+'-31'],res;
  try{res=await Promise.all([opsQuery('waste',[['date','GREATER_THAN_OR_EQUAL',rg[0]],['date','LESS_THAN_OR_EQUAL',rg[1]]]),fbGet('requests',{fresh:true}),fbGet('equipment',{fresh:true})]);}
  catch(e){KPI.body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  KPI.body.innerHTML=kpiHtml(m,res[0],res[1],res[2]);
}
// تكلفة المادة وقت تسجيل التالف: لو تغيّرت بعدها، السجل costLog يحفظ القديمة ووقت نهايتها {to,c}
function invCostAt(it,w){
  if(!it)return 0;var at=Date.parse(w.at||'')||Date.parse((w.date||'')+'T12:00:00+03:00')||Date.now();
  var old=(it.costLog||[]).filter(function(x){return at<Date.parse(x.to);}).sort(function(a,b){return Date.parse(a.to)-Date.parse(b.to);})[0];
  return old?+old.c||0:+it.cost||0;
}
// عند حفظ قائمة المواد: التكلفة القديمة تنزل في السجل، وما يضيع السجل السابق
function invCostKeep(before,out){
  var now=new Date().toISOString();
  out.forEach(function(x){
    var b=before.find(function(y){return y.id===x.id;});if(!b)return;
    var L=(b.costLog||[]).slice(),ch=(+b.cost||0)!==(+x.cost||0),fix=b.costAt&&Date.now()-Date.parse(b.costAt)<864e5; // تعديل خلال يوم من التعديل السابق = تصحيح خطأ كتابة
    if(ch&&!fix&&+b.cost>0)L.push({to:now,c:+b.cost});
    if(ch||b.costAt)x.costAt=ch?now:b.costAt;
    if(L.length)x.costLog=L;
  });
  return out;
}
function kpiItemCost(w){
  var items=_listAll('inventoryItems'),it=null;
  if(w.itemId)it=items.find(function(x){return x.id===w.itemId;});
  if(!it&&w.itemName)it=items.find(function(x){return x.name===w.itemName;});
  var c=invCostAt(it,w),q=w.qty==null?NaN:+w.qty;
  return c>0&&q>=0?c*q:null;
}
function kpiHtml(m,waste,reqs,eqs){
  var per={},get=function(id,name){return per[id]=per[id]||{name:name||id,wn:0,wc:0,wu:0,rn:0,mn:0,mc:0};};
  (waste||[]).filter(function(w){return w.status!=='rejected';}).forEach(function(w){var p=get(w.branchId,w.branchName);p.wn++;var c=kpiItemCost(w);if(c===null)p.wu++;else p.wc+=c;});
  (reqs||[]).filter(function(r){return r.typeId==='maint'&&r.branchId&&(r.createdAt||'').slice(0,7)===m&&r.status!=='cancelled';}).forEach(function(r){var b=_reqBranchInfo(r.branchId);get(r.branchId,(b&&b.name)||r.branchName).rn++;});
  (eqs||[]).forEach(function(e){(e.maint||[]).filter(function(x){return (x.date||'').slice(0,7)===m;}).forEach(function(x){var bid=x.branchId||e.branchId,b=_reqBranchInfo(bid);var p=get(bid,(b&&b.name)||e.branchName);p.mn++;p.mc+=+x.cost||0;});});
  var keys=Object.keys(per).sort(function(a,b){return (per[a].name||'').localeCompare(per[b].name||'');});
  var T={wn:0,wc:0,wu:0,rn:0,mn:0,mc:0};keys.forEach(function(k){Object.keys(T).forEach(function(f){T[f]+=per[k][f];});});
  var lbl=new Date(m+'-15').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{month:'long',year:'numeric'});
  var h=UI.monthNav(lbl,'kpiMonthNav');
  var wcTxt=function(p){return p.wn?(p.wu===p.wn?'غير متوفر':eqMoney(p.wc)+(p.wu?' <span class="fs-10 c-text-3">('+p.wu+' بدون تكلفة)</span>':'')):'—';};
  h+=UI.stats([{value:T.wn,label:'حالات هدر',tone:'warn'},{value:T.wn?(T.wu===T.wn?'غير متوفر':eqMoney(T.wc)):'—',label:'تكلفة الهدر',tone:'bad'},
    {value:T.rn,label:'بلاغات صيانة',tone:'info'},{value:eqMoney(T.mc),label:'تكلفة الصيانة المسجّلة',tone:'brand'}]);
  if(!keys.length)return h+UI.empty('chart','لا يوجد هدر أو صيانة في هذا الشهر');
  h+='<table class="w-100p fs-12"><tr><th class="ta-right">الفرع</th><th>الهدر</th><th>تكلفته</th><th>بلاغات الصيانة</th><th>صيانات مسجّلة</th><th>تكلفتها</th></tr>'+
    keys.map(function(k){var p=per[k];return '<tr><td>'+esc(p.name)+'</td><td class="ta-center">'+p.wn+'</td><td class="ta-center">'+wcTxt(p)+'</td><td class="ta-center">'+p.rn+'</td><td class="ta-center">'+p.mn+'</td><td class="ta-center">'+(p.mn?eqMoney(p.mc):'—')+'</td></tr>';}).join('')+'</table>';
  h+=UI.note('تكلفة الهدر من «تكلفة الوحدة» في الإعدادات ← القوائم ← مواد المخزون، وقت تسجيل الحالة. تغيير التكلفة لا يغيّر الحالات المسجّلة قبله، إلا التصحيح خلال 24 ساعة. وتكلفة الصيانة من الصيانات المسجّلة على المعدات.','info','info');
  return h;
}

// ══ رفع المعدات من Excel ══ النموذج ينزل من النظام، والملف ينقرا آمن (js/xlsxsafe.js)، وما ينحفظ شي قبل المراجعة. ما يعدّل ولا يحذف جهاز موجود
var EQX={cols:[['br','الفرع',1],['type','النوع',1],['name','الاسم',1],['serial','الرقم التسلسلي',0],['date','تاريخ الشراء',0],['value','القيمة التقديرية',0],['life','العمر الافتراضي (سنوات)',0],['status','الحالة',0]],MAX:500,ok:[]};
// المشرف يرفع لفروعه هو بس (نفس قواعد الحماية)
function eqxBranches(){return eqBranches().filter(function(b){return curRole==='super'||(b.owner||eqMe())===eqMe();});}
function eqxForm(){
  EQX.ok=[];
  showM('<div class="shtitle">رفع المعدات من Excel</div><div class="ui-hint">1. تنزيل النموذج وتعبئته: كل جهاز في صف. 2. رفعه ومراجعة القائمة. 3. الحفظ. الأجهزة الموجودة لا تتغيّر ولا تتكرر.</div>'+
    UI.btn({label:'تنزيل النموذج',icon:'download',variant:'soft',block:true,onclick:'eqxTemplate()'})+
    '<label class="ui-btn ui-btn-soft w-100p mt-10 cur-pointer">'+UI.icon('upload',16)+'<span>اختيار الملف (‎.xlsx حتى 1 ميجا)</span><input type="file" id="eqx-f" accept=".xlsx" style="display:none" onchange="eqxPick(this)"/></label>'+
    '<div id="eqx-out" class="mt-10" aria-live="polite"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button><button class="fok" id="eqx-ok" style="display:none" onclick="eqxSave()">حفظ</button></div>');
}
function eqxTemplate(){
  if(typeof XLSX==='undefined'){alert('تعذّر تحميل مكتبة Excel. الرجاء التحقق من الإنترنت وتحديث الصفحة.');return;}
  var brs=eqxBranches(),ty=listItems('equipmentTypes'),st=Object.keys(EQ_ST).map(function(k){return EQ_ST[k][0];}),wb=XLSX.utils.book_new();
  var ws=XLSX.utils.aoa_to_sheet([EQX.cols.map(function(c){return c[1]+(c[2]?' *':'');})]);ws['!cols']=EQX.cols.map(function(){return {wch:22};});ws['!views']=[{RTL:true}];
  var L=[['الفروع','الأنواع','الحالات']];for(var i=0;i<Math.max(brs.length,ty.length,st.length);i++)L.push([brs[i]?brs[i].name:'',ty[i]?ty[i].name:'',st[i]||'']);
  L.push([],['نسخ اسم الفرع والنوع كما هما هنا. التاريخ مثل 2026-01-31. القيم غير المعروفة تبقى فارغة.']);
  var w2=XLSX.utils.aoa_to_sheet(L);w2['!cols']=[{wch:30},{wch:22},{wch:16}];w2['!views']=[{RTL:true}];
  XLSX.utils.book_append_sheet(wb,ws,'المعدات');XLSX.utils.book_append_sheet(wb,w2,'القوائم');XLSX.writeFile(wb,'نموذج_المعدات.xlsx');
}
// الصفوف → {ok:[جهاز], bad:[{n,why}], dup:عدد}. have = الأجهزة المسجّلة
function eqxParse(x,brs,types,have,today){
  var hdr=-1,at={},H={};EQX.cols.forEach(function(c){H[xsKey(c[1])]=c[0];});H[xsKey('العمر الافتراضي')]='life';H[xsKey('القيمة')]='value';
  for(var i=0;i<Math.min(x.rows.length,10)&&hdr<0;i++){var m={};x.rows[i].forEach(function(v,j){var k=H[xsKey(String(v).replace(/\*/g,''))];if(k&&m[k]==null)m[k]=j;});if(m.br!=null&&m.type!=null&&m.name!=null){hdr=i;at=m;}}
  if(hdr<0)throw _xsErr('أعمدة «الفرع» و«النوع» و«الاسم» غير موجودة. يجب استخدام النموذج المتاح هنا');
  var find=function(L,v){var k=xsKey(v),r=L.filter(function(b){return xsKey(b.name)===k;});if(!r.length)r=L.filter(function(b){return xsKey(b.name).replace(/^فرع /,'')===k.replace(/^فرع /,'');});return r.length===1?r[0]:null;};
  var ser=Object.create(null),cnt=Object.create(null),key=function(b,t,n){return b+'|'+t+'|'+xsKey(n);};
  have.forEach(function(e){if(e.serial)ser[xsKey(e.serial)]=1;else{var k=key(e.branchId,e.typeId,e.name);cnt[k]=(cnt[k]||0)+1;}});
  var stOf={};Object.keys(EQ_ST).forEach(function(k){stOf[xsKey(EQ_ST[k][0])]=k;});
  var out={ok:[],bad:[],dup:0},seen=Object.create(null);
  x.rows.slice(hdr+1).forEach(function(r){
    var g=function(k){var v=at[k]==null?'':r[at[k]];return v==null?'':v;},s=function(k){return String(g(k)).trim();},why=[];
    if(!EQX.cols.some(function(c){return s(c[0])!=='';}))return;
    var b=find(brs,s('br')),t=find(types,s('type')),name=s('name').slice(0,120),serial=s('serial').slice(0,60),date='',val=null,life=null,st='active';
    if(!b)why.push(s('br')?'الفرع «'+s('br').slice(0,40)+'» غير موجود لديك':'الفرع مطلوب');
    if(!t)why.push(s('type')?'النوع «'+s('type').slice(0,40)+'» غير موجود في القائمة':'النوع مطلوب');
    if(!name)why.push('الاسم مطلوب');
    if(s('date')){date=xsDate(g('date'),x.d1904);if(!date||date<'1990-01-01'||date>today)why.push('تاريخ الشراء غير صحيح');}
    if(s('value')){val=xsNum(g('value'));if(val==null||val<0||val>1e7)why.push('القيمة غير صحيحة');}
    if(s('life')){life=xsNum(g('life'));if(life==null||life<=0||life>50)why.push('العمر غير صحيح');}
    if(s('status')){st=stOf[xsKey(s('status'))];if(!st)why.push('يجب أن تكون الحالة من القائمة');}
    if(why.length){out.bad.push({n:r.n,why:why.join('، ')});return;}
    if(serial){var sk=xsKey(serial);if(ser[sk]){out.dup++;return;}if(seen[sk]){out.bad.push({n:r.n,why:'الرقم التسلسلي مكرر في الملف'});return;}seen[sk]=1;}
    else{var k=key(b.id,t.id,name);if(cnt[k]>0){cnt[k]--;out.dup++;return;}}
    out.ok.push({branchId:b.id,branchName:b.name,ownerId:b.owner||eqMe(),typeId:t.id,typeName:t.name,name:name,serial:serial,purchaseDate:date||'',estValue:val,lifeYears:life!=null?life:(+t.lifeYears||null),status:st});
  });
  return out;
}
async function eqxPick(inp){
  var f=inp.files&&inp.files[0],o=document.getElementById('eqx-out'),ok=document.getElementById('eqx-ok');inp.value='';if(!f)return;
  EQX.ok=[];ok.style.display='none';o.innerHTML='<div class="load-st">جارٍ قراءة الملف...</div>';
  try{
    EQ.list=await fbGet('equipment',{fresh:true});
    var x=await xsRead(f),r=eqxParse(x,eqxBranches(),listItems('equipmentTypes'),EQ.list,eqToday());
    if(x.cut||r.ok.length>EQX.MAX)throw _xsErr('يحتوي الملف على أكثر من '+EQX.MAX+' جهاز. يجب تقسيمه على أكثر من ملف');
    EQX.ok=r.ok;
    o.innerHTML=UI.stats([{value:r.ok.length,label:'جاهز للحفظ',tone:'ok'},{value:r.dup,label:'موجود من قبل',tone:'info'},{value:r.bad.length,label:'يوجد خطأ',tone:r.bad.length?'bad':'ok'}])+
      (r.bad.length?UI.note('لا تُحفظ هذه الصفوف. يجب تصحيحها في الملف ورفعه مرة أخرى، ولا يتكرر المحفوظ.','warn')+'<div class="card p-10 mb-10 fs-12 lh-1_7">'+r.bad.slice(0,50).map(function(b){return '<div>صف '+b.n+': '+esc(b.why)+'</div>';}).join('')+(r.bad.length>50?'<div>و'+arC(r.bad.length-50,'صف')+' غيرها</div>':'')+'</div>':'')+
      (r.ok.length?'<table class="w-100p fs-12"><tr><th class="ta-right">الجهاز</th><th>الفرع</th><th>الشراء</th><th>القيمة</th></tr>'+r.ok.slice(0,50).map(function(e){return '<tr><td>'+esc(e.name)+'</td><td class="ta-center">'+esc(e.branchName)+'</td><td class="ta-center">'+esc(e.purchaseDate||'-')+'</td><td class="ta-center">'+(e.estValue==null?'-':eqMoney(e.estValue))+'</td></tr>';}).join('')+'</table>'+(r.ok.length>50?'<div class="fs-12 c-text-2">و'+arC(r.ok.length-50,'جهاز')+' غيرها</div>':''):'');
    if(r.ok.length){ok.style.display='';ok.disabled=false;ok.textContent='حفظ '+arC(r.ok.length,'جهاز',1);}
  }catch(e){o.innerHTML=UI.note(esc(e.xs?e.message:'تعذّرت قراءة الملف: '+(e.message||'')),'bad');}
}
async function eqxSave(){
  var L=EQX.ok,b=document.getElementById('eqx-ok'),n=0;if(!L.length||b.disabled)return;b.disabled=true;
  try{
    for(;n<L.length;n++){b.textContent='جارٍ حفظ '+(n+1)+' من '+L.length;
      var now=new Date().toISOString(),d=Object.assign({},L[n],{moves:[],maint:[],createdAt:now,updatedAt:now,createdBy:eqMe(),via:'excel'}),r=await fbAdd('equipment',d);
      d.id=r&&r.name?r.name.split('/').pop():'';if(!eqGet(d.id))EQ.list.push(d);}
    EQX.ok=[];closeM();eqRender();fbToast('تم الحفظ، عدد الأجهزة: '+n,'ok');
  }catch(e){eqRender();EQX.ok=[];alert('تم الحفظ '+n+' من '+L.length+' ووقف: '+(e.message||'')+'. يمكن رفع الملف نفسه مرة أخرى لإكمال الباقي بدون تكرار.');b.style.display='none';}
}
