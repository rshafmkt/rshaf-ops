// ══ تراخيص الفروع ══
// أنواع التراخيص تتدار من الإعدادات ← القوائم. معرّف النوع = اسم الحقل في branchLicenses.
function licFields(){return listItems('licenses').map(function(x){return {key:x.id,label:x.name};});}
// يشمل المحذوف، عشان الطلبات القديمة تبقى باسم الترخيص
function licField(key){var x=_listAll('licenses').find(function(i){return i.id===key;});return x?{key:x.id,label:x.name}:null;}

// تبويبات «التراخيص والوثائق» للمدير العام: الفروع / الشركة / الموظفون / الإقامات والعقود
var _licTab='branches';
function licTab(t){_licTab=t;initLicensesAdmin();}
async function initLicensesAdmin(){
  var body=document.getElementById('licenses-body');if(!body)return;
  var tabs=UI.tabs([['branches','رخص الفروع'],['company','وثائق الشركة'],['staff','شهادات الموظفين'],['sdoc','الإقامات والعقود']],_licTab,'licTab');
  if(_licTab==='company'){body.innerHTML=tabs+'<div id="lic-tab"></div>';return licRenderCompany();}
  if(_licTab==='staff'){body.innerHTML=tabs+'<div id="lic-tab"></div>';return licRenderStaff();}
  if(_licTab==='sdoc'){body.innerHTML=tabs+'<div id="lic-tab"></div>';return sdRender(document.getElementById('lic-tab'));}
  return _initLicBranches(body,tabs);
}
async function _initLicBranches(body,tabs){
  body.innerHTML=tabs+'<div class="load-st">جارٍ التحميل...</div>';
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
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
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
      if(diff<0){statusColor='#DC2626';statusText='⚠️ منتهٍ منذ '+arC(Math.abs(diff),'يوم',1);bgColor='#FECACA';}
      else if(diff<=30){statusColor='#DC2626';statusText='⏰ ينتهي خلال '+arC(diff,'يوم',1);bgColor='#FECACA';}
      else{statusColor='#16A34A';statusText='✓ ينتهي '+exp.toLocaleDateString(RS_LOC,{day:'numeric',month:'long',year:'numeric'});bgColor='#F0FDF4';}
    }
    h+='<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:'+bgColor+';border-radius:9px;margin-bottom:6px;">';
    h+='<div><div class="fs-12 fw-600">'+esc(f.label)+'</div>';
    h+='<div style="font-size:12px;color:'+statusColor+';font-weight:600;margin-top:2px;">'+statusText+'</div></div>';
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
  if(diff<0){color='#DC2626';text='⚠️ منتهٍ منذ '+arC(Math.abs(diff),'يوم',1);bg='#FEF2F2';}
  else if(diff===0){color='#DC2626';text='⚠️ ينتهي اليوم';bg='#FEF2F2';}
  else if(diff<=30){color='#D97706';text='⏰ ينتهي خلال '+arC(diff,'يوم',1);bg='#FFFBEB';}
  else{color='#16A34A';text='✓ متبقٍّ '+arC(diff,'يوم');bg='#F0FDF4';}
  div.style.cssText='background:'+bg+';color:'+color+';border-radius:9px;padding:10px;';
  div.textContent=text;
}

async function saveLicense(){
  var branchId=window._licBranchId,field=window._licField;
  var val=(document.getElementById('lic-date')||{value:''}).value;
  if(!val){alert('التاريخ مطلوب');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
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
  var um=document.getElementById('ua-month'),uy=document.getElementById('ua-year');
  if(um&&uy)window._uaKeep={m:um.value,y:uy.value};
  var html='<div class="shtitle">'+ic('edit')+'تعديل — '+r.branchName+'</div>';
  html+='<label class="flbl">صافي المبيعات مع الضريبة</label>';
  html+='<input class="finp" type="number" id="ep-sales" value="'+r.actualSales.toFixed(2)+'" step="0.01"/>';
  html+='<label class="flbl">متوسط الطلب</label>';
  html+='<input class="finp" type="number" id="ep-avg" value="'+r.actualAvg.toFixed(2)+'" step="0.01"/>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM();_uaBack()">إلغاء</button>';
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
  _uaBack();
}

// نافذة التعديل تاخذ مكان نافذة الرفع، فنرجّعها بنفس الشهر والقراءات عشان الحفظ يكمل
function _uaBack(){
  var p=window._parsedActual,ms=window._parsedMiss,k=window._uaKeep||{};
  openUploadActual();
  window._parsedActual=p;window._parsedMiss=ms;
  if(k.m)document.getElementById('ua-month').value=k.m;
  if(k.y)document.getElementById('ua-year').value=k.y;
  var f=document.getElementById('fok');if(f)f.disabled=!(p&&p.length);
  renderParsedPreview();
  if(window.SH)SH.dirty=true; // فيها قراءات ما انحفظت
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
      sec1,bonus.need.indexOf('تقييمات قوقل')>=0?'غير متوفر':sec2,bonus.need.indexOf('شكاوى الخدمة')>=0?'غير متوفر':sec3,bonus.incomplete?'غير مكتمل':total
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
function licStateChip(d){var l=licDaysLeft(d);if(l==null)return UI.chip('بدون تاريخ','neutral');if(l<0)return UI.chip('منتهية','bad');if(l<=30)return UI.chip('تنتهي خلال '+arC(l,'يوم',1),'warn');return UI.chip('سارية · '+arC(l,'يوم'),'ok');}
function licStats(dates){var v=0,s=0,e=0;dates.forEach(function(d){var l=licDaysLeft(d);if(l==null)return;if(l<0)e++;else if(l<=30)s++;else v++;});
  return UI.stats([{label:'سارية',value:v,tone:'ok'},{label:'تنتهي خلال 30 يوماً',value:s,tone:'warn'},{label:'منتهية',value:e,tone:'bad'}]);}
var _licCo=[];
async function licRenderCompany(){
  var el=document.getElementById('lic-tab');el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{_licCo=await fbGet('companyDocs',{fresh:true});}catch(e){el.innerHTML=UI.empty('licenses','تعذّر التحميل');return;}
  var list=_licCo.slice().sort(function(a,b){return (a.expiry||'9').localeCompare(b.expiry||'9');});
  el.innerHTML=licStats(list.map(function(x){return x.expiry;}))+
    (curRole==='super'?UI.btn({label:'إضافة وثيقة',icon:'plus',variant:'soft',block:true,onclick:"licCoForm('')"}):'')+
    (list.length?list.map(function(x,i){return UI.card(UI.head(esc(x.name),esc(listName('brands',x.brandId)||'')+(x.number?' · '+esc(x.number):''),licStateChip(x.expiry))+
      UI.meta('تنتهي: '+(x.expiry?rsD(x.expiry):'—')+(x.note?' · '+esc(x.note):''))+
      UI.row((/^https:\/\//i.test(x.link||'')?'<a class="ui-btn ui-btn-ghost ui-sm" href="'+UI.attr(x.link)+'" target="_blank" rel="noopener"><span>الملف</span></a>':'')+
        (curRole==='super'?UI.btn({label:'تعديل',icon:'edit',variant:'ghost',small:true,onclick:"licCoForm('"+x.id+"')"}):'')),{i:i});}).join(''):UI.empty('licenses','لا توجد وثائق مسجّلة'));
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
  if(!d.name){alert('اسم الوثيقة مطلوب');return;}
  if(d.link&&!/^https:\/\//i.test(d.link)){alert('يجب أن يبدأ الرابط بـ https://');return;}
  try{if(id)await fbUp('companyDocs',id,d);else await fbAdd('companyDocs',d);closeM();licRenderCompany();if(window.ibRefresh)ibRefresh('doc');}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));}
}
async function licCoDel(id){if(!confirm('حذف الوثيقة؟'))return;try{await fbDel('companyDocs',id);closeM();licRenderCompany();if(window.ibRefresh)ibRefresh('doc');}catch(e){alert('تعذّر الحذف');}}
// شهادات الموظفين (الشهادة الصحية والتثقيف) في مكان واحد، الأقرب انتهاءً أول
function licRenderStaff(){
  var el=document.getElementById('lic-tab'),rows=[];
  (emps||[]).concat(subs||[]).forEach(function(p){[['healthCertExpiry','الشهادة الصحية'],['healthEduExpiry','التثقيف الصحي']].forEach(function(f){if(p[f[0]])rows.push({name:p.name,label:f[1],d:p[f[0]],sup:p.supervisorId?_empName(p.supervisorId):''});});});
  rows.sort(function(a,b){return a.d.localeCompare(b.d);});
  var soon=rows.filter(function(r){var l=licDaysLeft(r.d);return l!=null&&l<=30;});
  el.innerHTML=licStats(rows.map(function(r){return r.d;}))+
    (soon.length?soon.map(function(r,i){return UI.card(UI.head(esc(r.name),esc(r.label)+(r.sup?' · المشرف: '+esc(r.sup):''),licStateChip(r.d))+UI.meta('تنتهي: '+rsD(r.d)),{i:i});}).join(''):UI.empty('licenses','لا توجد شهادات منتهية أو تنتهي خلال 30 يوماً'))+
    UI.note('يتم التجديد من «الطلبات» بنوع «رخص ووثائق»، ويُحدَّث تاريخ الشهادة عند اكتمال الطلب.','info');
}

// ══ الإقامات وعقود العمل: تاريخ الانتهاء بس ══
// staffDocs/{رقمه في الحضور} = {who, name, iqama, contract, by, byName, at}
//   رقمه: subId لموظف الفرع، و emp_<رقم البطاقة> لحسابات الأقسام والمشرفين (نفس سجلات الحضور).
//   iqama و contract: 'YYYY-MM-DD'، أو 'na' (ما عليه إقامة / عقده بدون نهاية)، أو '' (ما انكتب).
// بدون رقم وثيقة ولا ملف ولا ملاحظة. يقراها ويكتبها اثنين بس: المدير العام واللي عنده «دوام كل الموظفين» (الموارد البشرية)،
// والموارد البشرية ما تعدّل وثائقها هي (firestore.rules ← staffDocs). وتدخل النسخة الاحتياطية (حساب الربط يقرا بس).
var SD_F=[{k:'iqama',n:'الإقامة',na:'لا تنطبق عليه الإقامة'},{k:'contract',n:'عقد العمل',na:'العقد بدون تاريخ نهاية'}];
var SD={el:null,docs:{},q:'',flt:'all'};
function sdCan(){return curRole==='super'||attAll();}
// أيام الحقل: رقم، أو null لو ما ينحسب
function sdMin(d){var m=null;SD_F.forEach(function(f){var l=licDaysLeft(_sdDate(d&&d[f.k]));if(l!=null&&(m==null||l<m))m=l;});return m;}
function _sdDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(v||'')?v:'';}
function _sdDays(n,g){return arC(n,'يوم',g);}
function _sdMiss(d){return SD_F.some(function(f){return !(d&&d[f.k]);});}
function _sdChip(f,v){
  if(v==='na')return UI.chip(f.na,'neutral');
  if(!v)return UI.chip(f.n+': غير مسجل','neutral');
  var l=licDaysLeft(v);return UI.chip(f.n+': '+(l<0?'منتهية من '+_sdDays(-l,1):l===0?'آخر يوم اليوم':'باقٍ '+_sdDays(l)),l<0?'bad':l<=30?'warn':'ok');
}
async function sdRender(el){
  if(!sdCan())return;SD.el=el;el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    var r=await Promise.all([fbGet('staffDocs',{fresh:true}),emps&&emps.length&&curRole==='super'?null:fbGet('employees'),subs&&subs.length?null:fbGet('subEmployees')]);
    if(r[1])emps=r[1];if(r[2])subs=r[2];
    SD.docs={};r[0].forEach(function(d){SD.docs[d.id]=d;});
  }catch(e){el.innerHTML=UI.empty('licenses','تعذّر التحميل');return;}
  sdPaint();
}
function _sdNorm(s){return String(s||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').trim();}
function sdPaint(){
  var el=SD.el;if(!el||!el.isConnected)return;
  var all=attScopeSubs().map(function(s){var d=SD.docs[s.id]||null;return {s:s,d:d,m:sdMin(d),miss:_sdMiss(d)};});
  var n={bad:0,warn:0,miss:0};all.forEach(function(x){if(x.m!=null&&x.m<0)n.bad++;else if(x.m!=null&&x.m<=30)n.warn++;if(x.miss)n.miss++;});
  el.innerHTML=UI.stats([{label:'منتهية',value:n.bad,tone:'bad'},{label:'خلال 30 يوماً',value:n.warn,tone:'warn'},{label:'تاريخها غير مسجل',value:n.miss,tone:'info'}])+
    UI.note('تاريخ الانتهاء فقط، بدون رقم أو صورة. الصفحة للرئيس التنفيذي والموارد البشرية فقط، والتنبيه قبل 30 يوماً، ثم 7، ثم عند الانتهاء.','info')+
    '<div class="d-grid cols-1fr-1fr gap-8"><input class="finp" type="search" aria-label="بحث بالاسم" placeholder="بحث بالاسم" value="'+UI.attr(SD.q)+'" oninput="SD.q=this.value;sdList()"/>'+
    '<select class="finp" aria-label="عرض" onchange="SD.flt=this.value;sdList()">'+[['all','كل الموظفين'],['soon','منتهية أو قريبة'],['miss','تاريخها غير مسجل']].map(function(o){return '<option value="'+o[0]+'"'+(SD.flt===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div><div id="sd-list"></div>';
  SD.rows=all.sort(function(a,b){return (a.m==null?1e9:a.m)-(b.m==null?1e9:b.m)||String(a.s.name).localeCompare(String(b.s.name),'ar');});sdList();
}
function sdList(){
  var box=document.getElementById('sd-list');if(!box)return;var q=_sdNorm(SD.q);
  var L=(SD.rows||[]).filter(function(x){return (!q||_sdNorm(x.s.name).indexOf(q)>=0)&&(SD.flt==='soon'?x.m!=null&&x.m<=30:SD.flt==='miss'?x.miss:true);});
  box.innerHTML=L.length?L.map(function(x,i){var s=x.s,d=x.d||{};
    return UI.card(UI.head(esc(s.name),esc(s.emp?(s.emp.role||'حساب إداري'):((s.att||{}).branchName||s.branchName||'موظف فرع')),attIsSelf(s)?'<span class="fs-11 c-text-3">يعدّلها الرئيس التنفيذي</span>':
        '<button type="button" class="ui-btn ui-btn-ghost ui-sm" data-id="'+UI.attr(s.id)+'" onclick="sdForm(this.getAttribute(\'data-id\'))">'+UI.icon('edit',15)+'<span>'+(x.d?'تعديل':'كتابة التواريخ')+'</span></button>')+
      '<div class="d-flex wrap-wrap gap-6">'+SD_F.map(function(f){return _sdChip(f,d[f.k]);}).join('')+'</div>',{i:Math.min(i,12)});}).join(''):UI.empty('licenses','لا توجد نتائج للبحث');
}
function sdForm(id){
  var s=attFind(id);if(!s||!sdCan()||attIsSelf(s))return;var d=SD.docs[id]||{};
  showM('<div class="shtitle">'+esc(s.name)+'</div>'+SD_F.map(function(f){var na=d[f.k]==='na';
      return '<label class="flbl" for="sd-'+f.k+'">تاريخ انتهاء '+f.n+'</label><input class="finp mb-4" type="date" id="sd-'+f.k+'" value="'+_sdDate(d[f.k])+'"'+(na?' disabled':'')+'/>'+
        '<label class="d-flex ai-center gap-8 fs-13 mb-14"><input type="checkbox" class="w-20 h-20" id="sd-'+f.k+'-na"'+(na?' checked':'')+' onchange="var i=document.getElementById(\'sd-'+f.k+'\');i.disabled=this.checked;if(this.checked)i.value=\'\'"/> '+f.na+'</label>';}).join('')+
    '<div class="fs-12 c-text-2 mb-10">التاريخ ميلادي. تُمنع كتابة رقم الإقامة أو العقد هنا.</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" data-id="'+UI.attr(id)+'" onclick="sdSave(this.getAttribute(\'data-id\'))">حفظ</button></div>');
}
async function sdSave(id){
  var s=attFind(id);if(!s||!sdCan()||attIsSelf(s))return;
  var d={who:id,name:String(s.name||'').slice(0,80)},old=[],b=document.getElementById('fok');
  for(var i=0;i<SD_F.length;i++){var f=SD_F[i],v=document.getElementById('sd-'+f.k+'-na').checked?'na':document.getElementById('sd-'+f.k).value;
    if(v&&v!=='na'&&!(_sdDate(v)&&v>='2015-01-01'&&v<='2060-12-31')){alert('يجب مراجعة سنة '+f.n+': يجب أن تكون ميلادية');return;}
    if(v!=='na'&&licDaysLeft(v)!=null&&licDaysLeft(v)<0)old.push(f.n);d[f.k]=v;}
  if(!d.iqama&&!d.contract&&!SD.docs[id]){alert('يجب إدخال تاريخ واحد على الأقل');return;}
  if(old.length&&!confirm('التاريخ المكتوب انتهى في: '+old.join('، ')+'. تأكيد؟'))return;
  d.by=curRole==='super'?'admin':curUser.id;d.byName=curRole==='super'?'الرئيس التنفيذي':String(curUser.name||'').slice(0,80);d.at=new Date().toISOString();
  b.disabled=true;b.textContent='جارٍ...';
  try{await fbUp('staffDocs',id,d);SD.docs[id]=Object.assign({id:id},d);closeM();sdPaint();if(window.ibRefresh)ibRefresh('doc');}
  catch(e){b.disabled=false;b.textContent='حفظ';alert('تعذّر الحفظ: '+(e&&e.message||''));}
}
// ── التنبيه (js/inbox.js ← IB_SRC.doc): وثائق الشركة للمدير العام، والإقامات والعقود له وللموارد البشرية ──
// ثلاث مراحل لكل تاريخ: 30 يوم، ثم 7 أيام، ثم انتهت. كل مرحلة تنبيه جديد، والتجديد (تاريخ جديد) يشيلها لحاله.
// في الجرس من 30 يوم، وفي بطاقة الرئيسية: وثائق الشركة من 30، والموظفين من 7 (عشان ما تزحم اللي ينتظرك).
// الاستعلام بالتاريخ، فما ينقرا إلا القريب والمنتهي.
function docAlert(kind,id,date,title,text,open){
  var l=licDaysLeft(date);if(l==null||l>30)return null;
  var st=l<0?'x':l<=7?'7':'30',at=Date.parse(date+'T00:00:00+03:00')+(st==='x'?864e5:-(+st)*864e5);
  return {k:'doc:'+kind+':'+id+':'+date+':'+st,at:new Date(at).toISOString(),title:title+(l<0?' انتهت من '+_sdDays(-l,1):l===0?' آخر يوم لها اليوم':' تنتهي خلال '+_sdDays(l,1)),text:text+' · '+rsD(date),
    tone:l<=7?'bad':'warn',home:l<0?'late':kind==='co'||l<=7?'wait':'',open:open};
}
async function docAlerts(){
  if(!sdCan())return [];
  // الإقامات والعقود شغل الموارد البشرية من 30 يوم. المدير العام يوصله اللي باقي عليه أسبوع أو انتهى (أو كلها لو ما فيه موارد بشرية)
  var hr=curRole==='super'&&ntHasMod('att_all'),lim=opsAddDays(bizDate(),30),out=[],q=function(col,f){return opsQuery(col,[[f,'GREATER_THAN_OR_EQUAL','2000-01-01'],[f,'LESS_THAN_OR_EQUAL',lim]]);};
  var r=await Promise.all([curRole==='super'?q('companyDocs','expiry'):[]].concat(SD_F.map(function(f){return q('staffDocs',f.k);})));
  r[0].forEach(function(x){out.push(docAlert('co',x.id,x.expiry,'وثيقة الشركة',(x.name||'')+(listName('brands',x.brandId)?' · '+listName('brands',x.brandId):''),function(){_licTab='company';modClick('licenses','تراخيص الفروع','');}));});
  if(r[1].length||r[2].length){
    // اللي انحذف من النظام ما ينبّه عنه
    var P=await Promise.all([fbGet('employees'),fbGet('subEmployees')]),live={};
    P[0].forEach(function(e){if(!e.deleted)live['emp_'+e.id]=e;});P[1].forEach(function(s){if(!s.deleted)live[s.id]=s;});
    SD_F.forEach(function(f,i){r[i+1].forEach(function(x){var s=live[x.id];if(s&&!(hr&&licDaysLeft(x[f.k])>7))out.push(docAlert(f.k,x.id,x[f.k],f.k==='iqama'?'إقامة':'مدة عقد',s.name||x.name||'',function(){
      if(curRole==='super'){_licTab='sdoc';modClick('licenses','تراخيص الفروع','');}else{_att.tab='docs';supModById('attendance');}}));});});
  }
  return out.filter(Boolean);
}
