// ══ تراخيص الفروع ══
var LICENSE_FIELDS=[
  {key:'commercial', label:'السجل التجاري'},
  {key:'municipal',  label:'رخصة البلدية'},
  {key:'h24',        label:'ترخيص 24 ساعة'},
  {key:'safety',     label:'رخصة السلامة'},
  {key:'fireExt',    label:'طفاية الحريق'},
];

async function initLicensesAdmin(){
  var body=document.getElementById('licenses-body');if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  var docs=await fbGet('branchLicenses');
  try{await _reqLoad();}catch(e){}
  var licMap={};(docs||[]).forEach(function(d){licMap[d.branchId]=d;});
  var h='';
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!_isLabBr(b)&&!_isOvCopy(b,emp);}).forEach(function(b){
      h+=buildLicenseCard(b,licMap[b.branchId||b.name]||{},emp.name);
    });
  });
  body.innerHTML=h||'<div class="empty-st"><div style="font-size:36px;">📋</div><div>لا توجد فروع</div></div>';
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
  body.innerHTML=h||'<div class="empty-st"><div style="font-size:36px;">📋</div><div>لا توجد فروع</div></div>';
}

function buildLicenseCard(b,lic,supName){
  var bid=b.branchId||b.name;
  var today=new Date();today.setHours(0,0,0,0);
  var alertCard=LICENSE_FIELDS.some(function(f){var d=certDaysLeft(lic[f.key]);return d!==null&&d<=30;});
  var h='<div style="background:#fff;border-radius:13px;border:1px solid #E5E5EA;padding:14px;margin-bottom:12px;'+(alertCard?RED_BOX:'')+'">';
  h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">';
  h+='<div style="font-size:14px;font-weight:700;">🏪 '+b.name+'</div>';
  h+='<div style="font-size:11px;color:#8E8E93;">'+supName+'</div></div>';
  LICENSE_FIELDS.forEach(function(f){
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
    h+='<div><div style="font-size:12px;font-weight:600;">'+f.label+'</div>';
    h+='<div style="font-size:11px;color:'+statusColor+';font-weight:600;margin-top:2px;">'+statusText+'</div></div>';
    var _dl=certDaysLeft(val);
    h+='<div style="display:flex;align-items:center;">'+'';
    h+='<button onclick="openLicEditById(this)" data-bid="'+bid+'" data-bn="'+b.name+'" data-fk="'+f.key+'" data-fl="'+f.label+'" data-val="'+val+'" ';
    h+='style="padding:5px 12px;background:#003B72;color:#fff;border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">تعديل</button></div>';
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
  var html='<div class="shtitle">📋 '+label+'</div>';
  html+='<div style="font-size:12px;color:#636366;text-align:center;margin-bottom:10px;">'+branchName+'</div>';
  html+='<label class="flbl">تاريخ الانتهاء</label>';
  html+='<input class="finp" type="date" id="lic-date" value="'+currentVal+'" />';
  html+='<div id="lic-preview" style="text-align:center;padding:10px;border-radius:9px;margin-top:8px;font-size:13px;font-weight:700;"></div>';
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
  var html='<div class="shtitle">✏️ تعديل — '+r.branchName+'</div>';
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
  emps.forEach(function(emp){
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
