// ══ تراخيص الفروع ══
// أنواع التراخيص تتدار من الإعدادات ← القوائم. معرّف النوع = اسم الحقل في branchLicenses.
function licFields(){return listItems('licenses').map(function(x){return {key:x.id,label:x.name};});}
// يشمل المحذوف، عشان الطلبات القديمة تبقى باسم الترخيص
function licField(key){var x=_listAll('licenses').find(function(i){return i.id===key;});return x?{key:x.id,label:x.name}:null;}

// تبويبات «التراخيص والوثائق» للمدير العام: الفروع / الشركة / الموظفون
var _licTab='branches';
function licTab(t){_licTab=t;initLicensesAdmin();}
async function initLicensesAdmin(){
  var body=document.getElementById('licenses-body');if(!body)return;
  var tabs=UI.tabs([['branches','رخص الفروع'],['company','وثائق الشركة'],['staff','شهادات الموظفين']],_licTab,'licTab');
  if(_licTab==='company'){body.innerHTML=tabs+'<div id="lic-tab"></div>';return licRenderCompany();}
  if(_licTab==='staff'){body.innerHTML=tabs+'<div id="lic-tab"></div>';return licRenderStaff();}
  return _initLicBranches(body,tabs);
}
async function _initLicBranches(body,tabs){
  body.innerHTML=tabs+'<div class="load-st">جاري التحميل...</div>';
  var docs=await fbGet('branchLicenses');
  try{await _reqLoad();}catch(e){}
  var licMap={};(docs||[]).forEach(function(d){licMap[d.branchId]=d;});
  var h='';
  supEmps().forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!_isLabBr(b)&&!_isOvCopy(b,emp);}).forEach(function(b){
      h+=buildLicenseCard(b,licMap[b.branchId||b.name]||{},emp.name);
    });
  });
  body.innerHTML=tabs+(h||'<div class="empty-st"><div class="fs-36">'+ic('list',0,1)+'</div><div>لا توجد فروع</div></div>');
}

async function initSupLicenses(body){
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  var docs=await fbGet('branchLicenses');
  try{await _reqLoad();}catch(e){}
  var licMap={};(docs||[]).forEach(function(d){licMap[d.branchId]=d;});
  var h='';
  (curUser.branches||[]).filter(function(b){return licOwnBranch(b,curUser);}).forEach(function(b){
    h+=buildLicenseCard(b,licMap[b.branchId||b.name]||{},curUser.name);
  });
  body.innerHTML=h||'<div class="empty-st"><div class="fs-36">'+ic('list',0,1)+'</div><div>لا توجد فروع</div></div>';
}

function buildLicenseCard(b,lic,supName){
  var bid=b.branchId||b.name;
  var today=new Date();today.setHours(0,0,0,0);
  var alertCard=licFields().some(function(f){var d=certDaysLeft(lic[f.key]);return d!==null&&d<=30;});
  var h='<div style="background:#fff;border-radius:13px;border:1px solid #E5E5EA;padding:14px;margin-bottom:12px;'+(alertCard?RED_BOX:'')+'">';
  h+='<div class="d-flex ai-center jc-space-between mb-10">';
  h+='<div class="fs-14 fw-700">'+ic('branch')+b.name+'</div>';
  h+='<div class="fs-11 c-text-3">'+supName+'</div></div>';
  licFields().forEach(function(f){
    var val=lic[f.key]||'';
    var statusColor='#8E8E93',statusText='غير محدد',bgColor='#F9F9FB';
    if(val){
      var exp=new Date(val+'T00:00:00');
      var diff=Math.ceil((exp-today)/(1000*60*60*24));
      if(diff<0){statusColor='#DC2626';statusText='⚠️ منتهي منذ '+Math.abs(diff)+' يوم';bgColor='#FECACA';}
      else if(diff<=30){statusColor='#DC2626';statusText='⏰ ينتهي خلال '+diff+' يوم';bgColor='#FECACA';}
      else{statusColor='#16A34A';statusText='✓ ينتهي '+exp.toLocaleDateString('ar-SA',{day:'numeric',month:'long',year:'numeric'});bgColor='#F0FDF4';}
    }
    h+='<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:'+bgColor+';border-radius:9px;margin-bottom:6px;">';
    h+='<div><div class="fs-12 fw-600">'+esc(f.label)+'</div>';
    h+='<div style="font-size:11px;color:'+statusColor+';font-weight:600;margin-top:2px;">'+statusText+'</div></div>';
    var _dl=certDaysLeft(val);
    h+='<div class="d-flex ai-center">'+'';
    h+='<button onclick="openLicEditById(this)" data-bid="'+bid+'" data-bn="'+b.name+'" data-fk="'+UI.attr(f.key)+'" data-fl="'+UI.attr(f.label)+'" data-val="'+val+'" ';
    h+=' class="p-5-12 bg-navy c-fff bd-none r-7 fs-11 fw-600 cur-pointer">تعديل</button></div>';
    h+='</div>';
  });
  h+='</div>';
  return h;
}

function openLicEditById(el){
  openLicenseEdit(
    el.getAttribute('data-bid'),
    el.getAttribute('data-bn'),
    el.getAttribute('data-fk'),
    el.getAttribute('data-fl'),
    el.getAttribute('data-val')||''
  );
}
function openLicenseEdit(branchId,branchName,field,label,currentVal){
  var html='<div class="shtitle">'+ic('list')+esc(label)+'</div>';
  html+='<div class="fs-12 c-text-2 ta-center mb-10">'+branchName+'</div>';
  html+='<label class="flbl">تاريخ الانتهاء</label>';
  html+='<input class="finp" type="date" id="lic-date" value="'+currentVal+'" />';
  html+='<div id="lic-preview" class="ta-center p-10 r-9 mt-8 fs-13 fw-700"></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveLicense()">حفظ</button></div>';
  window._licBranchId=branchId;window._licField=field;
  showM(html);
  var inp=document.getElementById('lic-date');
  if(inp){
    inp.oninput=function(){updateLicPreview(this.value);};
    if(currentVal)updateLicPreview(currentVal);
  }
}

function updateLicPreview(val){
  var div=document.getElementById('lic-preview');if(!div||!val)return;
  var today=new Date();today.setHours(0,0,0,0);
  var exp=new Date(val+'T00:00:00');
  var diff=Math.ceil((exp-today)/(1000*60*60*24));
  var color,text,bg;
  if(diff<0){color='#DC2626';text='⚠️ منتهي منذ '+Math.abs(diff)+' يوم';bg='#FEF2F2';}
  else if(diff===0){color='#DC2626';text='⚠️ ينتهي اليوم';bg='#FEF2F2';}
  else if(diff<=30){color='#D97706';text='⏰ ينتهي خلال '+diff+' يوم';bg='#FFFBEB';}
  else{color='#16A34A';text='✓ متبقي '+diff+' يوم';bg='#F0FDF4';}
  div.style.cssText='background:'+bg+';color:'+color+';border-radius:9px;padding:10px;';
  div.textContent=text;
}

async function saveLicense(){
  var branchId=window._licBranchId,field=window._licField;
  var val=(document.getElementById('lic-date')||{value:''}).value;
  if(!val){alert('اختر التاريخ');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var docs=await fbGet('branchLicenses');
  var existing=(docs||[]).find(function(d){return d.branchId===branchId;});
  var upd={};upd[field]=val;
  if(existing&&(existing.id||existing._docId)){
    await fbUp('branchLicenses',existing.id||existing._docId,upd);
  } else {
    var data={branchId:branchId};data[field]=val;
    await fbAdd('branchLicenses',data);
  }
  closeM();
  var b1=document.getElementById('licenses-body');if(b1)initLicensesAdmin();
  var b2=document.getElementById('sup-mod-body');if(b2&&curUser)initSupLicenses(b2);
  loadLicenseBadge();
  alert('✓ تم الحفظ');
}

function editParsedRow(idx){
  var parsed=window._parsedActual||[];
  var r=parsed[idx];
  if(!r)return;
  var html='<div class="shtitle">'+ic('edit')+'تعديل — '+r.branchName+'</div>';
  html+='<label class="flbl">صافي المبيعات مع الضريبة</label>';
  html+='<input class="finp" type="number" id="ep-sales" value="'+r.actualSales.toFixed(2)+'" step="0.01"/>';
  html+='<label class="flbl">متوسط الطلب</label>';
  html+='<input class="finp" type="number" id="ep-avg" value="'+r.actualAvg.toFixed(2)+'" step="0.01"/>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" onclick="saveParsedEdit('+idx+')">حفظ</button></div>';
  showM(html);
}

function saveParsedEdit(idx){
  var parsed=window._parsedActual||[];
  if(!parsed[idx])return;
  var sales=parseFloat((document.getElementById('ep-sales')||{value:0}).value)||0;
  var avg=parseFloat((document.getElementById('ep-avg')||{value:0}).value)||0;
  parsed[idx].actualSales=sales;
  parsed[idx].actualAvg=avg;
  closeM();
  renderParsedPreview();
}

function exportBonusExcel(month,year){
  var monthName=_monthName(month);
  // جمع البيانات
  var allBranches=[];
  supEmps().forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      allBranches.push({emp:emp,branch:b,bid:b.branchId||''});
    });
  });

  if(!allBranches.length){alert('لا توجد فروع');return;}

  // بناء بيانات الإكسيل
  var rows=[];
  // Header
  rows.push([
    'الفرع','المشرف','هدف المبيعات','المبيعات المحققة','نسبة التحقق','تحقق الهدف',
    'متوسط الفاتورة المستهدف','متوسط الفاتورة الفعلي','نسبة المتوسط',
    'نقاط القسم 1','نقاط القسم 2','نقاط القسم 3','إجمالي البونص'
  ]);

  // بنية salesActual: كل record فيه year, month, branchId, actualSales, actualAvg
  var actualMap={};
  (_salesActual||[]).filter(function(a){return a.year===year&&a.month===month;}).forEach(function(a){
    actualMap[a.branchId||a.branchName]=a;
  });

  allBranches.forEach(function(item){
    var b=item.branch,emp=item.emp,bid=item.bid;
    var bonus=calcBranchBonus(b,bid,month,year);
    var actual=actualMap[bid]||actualMap[b.name]||{};
    var actualSales=actual.actualSales||0;
    var actualAvg=actual.actualAvg||0;
    var targetSales=bonus.targetSales||0;
    var targetAvg=bonus.targetAvg||0;
    var salesPct=targetSales>0?Math.round(actualSales/targetSales*100):0;
    var avgPct=targetAvg>0?Math.round(actualAvg/targetAvg*100):0;

    var sec1=bonus.avgPts||0;
    var sec2=bonus.satisfactionPts||0;
    var sec3=bonus.servicePts||0;
    var total=bonus.totalPts||0;
    rows.push([
      b.name,
      emp.name,
      targetSales,
      actualSales||'—',
      actualSales?salesPct+'%':'—',
      bonus.salesAchieved?'✓ نعم':'✗ لا',
      targetAvg||'—',
      actualAvg||'—',
      actualAvg&&targetAvg?avgPct+'%':'—',
      sec1,sec2,sec3,total
    ]);
  });

  // تصدير XLSX
  var wb=XLSX.utils.book_new();
  var ws=XLSX.utils.aoa_to_sheet(rows);
  // عرض الأعمدة
  ws['!cols']=[
    {wch:20},{wch:10},{wch:16},{wch:16},{wch:10},{wch:10},
    {wch:16},{wch:16},{wch:10},{wch:12},{wch:12},{wch:12},{wch:14}
  ];
  XLSX.utils.book_append_sheet(wb,ws,'بونص '+monthName);
  XLSX.writeFile(wb,'بونص_'+monthName+'_'+year+'.xlsx');
}

// ══ وثائق الشركة (السجلات التجارية، شهادة الضريبة، العنوان الوطني...) ══
// companyDocs/{id} = {brandId, name, number, expiry 'YYYY-MM-DD', link, note}
function licDaysLeft(d){if(!d)return null;var n=new Date(bizDate()+'T12:00:00Z'),x=new Date(d+'T12:00:00Z');return Math.round((x-n)/864e5);}
function licStateChip(d){var l=licDaysLeft(d);if(l==null)return UI.chip('بدون تاريخ','neutral');if(l<0)return UI.chip('منتهية','bad');if(l<=30)return UI.chip('تنتهي خلال '+l+' يوم','warn');return UI.chip('سارية · '+l+' يوم','ok');}
function licStats(dates){var v=0,s=0,e=0;dates.forEach(function(d){var l=licDaysLeft(d);if(l==null)return;if(l<0)e++;else if(l<=30)s++;else v++;});
  return UI.stats([{label:'سارية',value:v,tone:'ok'},{label:'تنتهي خلال 30 يوم',value:s,tone:'warn'},{label:'منتهية',value:e,tone:'bad'}]);}
var _licCo=[];
async function licRenderCompany(){
  var el=document.getElementById('lic-tab');el.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{_licCo=await fbGet('companyDocs',{fresh:true});}catch(e){el.innerHTML=UI.empty('licenses','تعذّر التحميل');return;}
  var list=_licCo.slice().sort(function(a,b){return (a.expiry||'9').localeCompare(b.expiry||'9');});
  el.innerHTML=licStats(list.map(function(x){return x.expiry;}))+
    (curRole==='super'?UI.btn({label:'إضافة وثيقة',icon:'plus',variant:'soft',block:true,onclick:"licCoForm('')"}):'')+
    (list.length?list.map(function(x,i){return UI.card(UI.head(esc(x.name),esc(listName('brands',x.brandId)||'')+(x.number?' · '+esc(x.number):''),licStateChip(x.expiry))+
      UI.meta('تنتهي: <span class="dir-ltr">'+esc(x.expiry||'—')+'</span>'+(x.note?' · '+esc(x.note):''))+
      UI.row((x.link?'<a class="ui-btn ui-btn-ghost ui-sm" href="'+UI.attr(x.link)+'" target="_blank" rel="noopener"><span>الملف</span></a>':'')+
        (curRole==='super'?UI.btn({label:'تعديل',icon:'edit',variant:'ghost',small:true,onclick:"licCoForm('"+x.id+"')"}):'')),{i:i});}).join(''):UI.empty('licenses','ما فيه وثائق مسجّلة'));
}
function licCoForm(id){
  var x=_licCo.find(function(d){return d.id===id;})||{};
  showM('<div class="shtitle">'+(id?'تعديل وثيقة':'وثيقة جديدة')+'</div>'+
    '<label class="flbl">الشركة / البراند</label><select id="lc-b" class="finp">'+listItems('brands').map(function(b){return '<option value="'+UI.attr(b.id)+'"'+(x.brandId===b.id?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">اسم الوثيقة *</label><input id="lc-n" class="finp" value="'+UI.attr(x.name||'')+'" placeholder="مثال: السجل التجاري"/>'+
    '<label class="flbl">الرقم</label><input id="lc-no" class="finp dir-ltr" value="'+UI.attr(x.number||'')+'"/>'+
    '<label class="flbl">تاريخ الانتهاء</label><input id="lc-e" type="date" class="finp" value="'+UI.attr(x.expiry||'')+'"/>'+
    '<label class="flbl">رابط الملف (درايف)</label><input id="lc-l" class="finp dir-ltr" value="'+UI.attr(x.link||'')+'"/>'+
    '<label class="flbl">ملاحظة</label><input id="lc-note" class="finp" value="'+UI.attr(x.note||'')+'"/>'+
    '<div class="fbrow">'+(id?'<button class="fcancel c-bad" onclick="licCoDel(\''+id+'\')">حذف</button>':'<button class="fcancel" onclick="closeM()">إلغاء</button>')+'<button class="fok" onclick="licCoSave(\''+id+'\')">حفظ</button></div>');
}
async function licCoSave(id){
  var d={brandId:document.getElementById('lc-b').value,name:document.getElementById('lc-n').value.trim(),number:document.getElementById('lc-no').value.trim(),
    expiry:document.getElementById('lc-e').value,link:document.getElementById('lc-l').value.trim(),note:document.getElementById('lc-note').value.trim()};
  if(!d.name){alert('اكتب اسم الوثيقة');return;}
  try{if(id)await fbUp('companyDocs',id,d);else await fbAdd('companyDocs',d);closeM();licRenderCompany();}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));}
}
async function licCoDel(id){if(!confirm('حذف الوثيقة؟'))return;try{await fbDel('companyDocs',id);closeM();licRenderCompany();}catch(e){alert('تعذّر الحذف');}}
// شهادات الموظفين (الشهادة الصحية والتثقيف) في مكان واحد، الأقرب انتهاءً أول
function licRenderStaff(){
  var el=document.getElementById('lic-tab'),rows=[];
  (emps||[]).concat(subs||[]).forEach(function(p){[['healthCertExpiry','الشهادة الصحية'],['healthEduExpiry','التثقيف الصحي']].forEach(function(f){if(p[f[0]])rows.push({name:p.name,label:f[1],d:p[f[0]],sup:p.supervisorId?_empName(p.supervisorId):''});});});
  rows.sort(function(a,b){return a.d.localeCompare(b.d);});
  var soon=rows.filter(function(r){var l=licDaysLeft(r.d);return l!=null&&l<=30;});
  el.innerHTML=licStats(rows.map(function(r){return r.d;}))+
    (soon.length?soon.map(function(r,i){return UI.card(UI.head(esc(r.name),esc(r.label)+(r.sup?' · المشرف: '+esc(r.sup):''),licStateChip(r.d))+UI.meta('تنتهي: <span class="dir-ltr">'+esc(r.d)+'</span>'),{i:i});}).join(''):UI.empty('licenses','ما فيه شهادات منتهية أو تنتهي خلال 30 يوم'))+
    UI.note('التجديد يصير من «الطلبات» بنوع «رخص ووثائق»، وتاريخ الشهادة يتحدّث لما الطلب يخلص.','info');
}
