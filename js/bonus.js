// ══ نظام البونص ══
var _bonusData={};
var _bonusSettings={};

async function loadBonusData(){
  var res=await Promise.all([fbGet('bonusData'),fbGet('bonusSettings')]);
  _bonusData={};
  (res[0]||[]).forEach(function(d){
    var k=(d.branchId||d.branchName)+'_'+d.year+'_'+d.month;
    _bonusData[k]=d;
  });
  _bonusSettings={};
  (res[1]||[]).forEach(function(s){
    _bonusSettings[s.branchId||s.branchName]=s;
  });
}

// ══ صفحة البونص عند صالح ══
async function initBonusPage(){
  var body=document.getElementById('bonus-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  // Reset sales data to ensure fresh load
  _salesTargets=[]; _salesActual=[];
  await Promise.all([
    loadBonusData(),
    loadSalesData(),
    (emps.length?Promise.resolve():fbGet('employees').then(function(r){emps=r;})),
    fbGet('branchEvals').then(function(r){window._branchEvals=r||[];})
  ]);
  renderBonusAdminPage(body);
}


// ── حاسبة توزيع البونص: ريال لكل 1000 ريال من مبيعات الفرع × نسبة بونص الفرع ──
var BONUS_RATES={employees:4,primary:1,oversight:0.5};
var BONUS_NOTE_DEDUCT=10; // كل ملاحظة على المشرف خلال الشهر (على جميع فروعه) تخصم 10 ريال من نصيبه
function _sar(n){return (Math.round((n||0)*100)/100).toLocaleString('ar-SA',{minimumFractionDigits:0,maximumFractionDigits:2})+' ريال';}
// الفروع الأساسية فقط (بدون نسخ «زيارات فقط» المكررة وبدون مدير الجودة)
function _bonusBranchList(){
  var out=[];
  emps.forEach(function(emp){
    if(supType(emp)==='quality')return;
    (emp.branches||[]).forEach(function(b){if(b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp))out.push({emp:emp,branch:b,bid:b.branchId||''});});
  });
  return out;
}
// مدير التشغيل على الفرع: المعيَّن مدير تشغيل، أو من عنده نسخة «زيارات فقط» من الفرع
function _bonusOversightOf(item){
  if(item.branch.oversightSupId){var o=emps.find(function(e){return e.id===item.branch.oversightSupId;});if(o)return o;}
  return emps.find(function(o){return o.id!==item.emp.id&&(o.branches||[]).some(function(x){return x&&x.name===item.branch.name&&_isOvCopy(x,o);});})||null;
}
function _bonusEmpCount(item,month,year){
  var key=(item.bid||item.branch.name)+'_'+year+'_'+month,d=_bonusData[key];
  if(d&&d.empCount!==undefined&&d.empCount!=='')return parseInt(d.empCount)||0;
  // افتراضياً: آخر عدد أُدخل للفرع في شهر سابق
  var best=null,cur=year*12+month;
  Object.keys(_bonusData).forEach(function(k){var x=_bonusData[k];
    var same=item.bid?x.branchId===item.bid:x.branchName===item.branch.name;
    var t=parseInt(x.year)*12+parseInt(x.month);
    if(same&&parseInt(x.empCount)>0&&t<cur&&(!best||t>best.t))best={t:t,n:parseInt(x.empCount)};
  });
  return best?best.n:0;
}
function calcBonusShares(item,month,year){
  var res=calcBranchBonus(item.branch,item.bid,month,year);
  var sales=res.actualSales||0,full=sales/1000*(res.bonusPct/100),base=full*(res.tier||0); // المبلغ كاملاً ثم النصف لفروع 95%–99.99%
  var n=_bonusEmpCount(item,month,year),ov=_bonusOversightOf(item);
  var pool=base*BONUS_RATES.employees;
  return{res:res,sales:sales,empCount:n,empPool:pool,perEmp:n?pool/n:0,
    primary:base*BONUS_RATES.primary,oversight:ov?base*BONUS_RATES.oversight:0,ovEmp:ov};
}
// جدول الحاسبة (للأدمن فقط)
function bonusCalculatorHtml(list,month,year){
  var th='padding:6px 5px;font-size:10px;color:#636366;font-weight:700;white-space:nowrap;border-bottom:1px solid #E5E5EA;';
  var td='padding:6px 5px;font-size:11px;white-space:nowrap;border-bottom:1px solid #F2F2F7;';
  var tot={};function add(e,k,v){if(!e||!v)return;(tot[e.id]=tot[e.id]||{name:e.name,primary:0,oversight:0})[k]+=v;}
  var sumEmp=0;
  var h='<div style="background:#fff;border-radius:13px;border:1.5px solid #003B72;padding:13px;margin-top:14px;">';
  h+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><div style="font-size:14px;font-weight:800;">🧮 حاسبة توزيع البونص</div>'+
    '<button onclick="exportBonusCalcPDF('+month+','+year+')" style="padding:7px 12px;background:#DC2626;color:#fff;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">📄 PDF</button></div>';
  h+='<div style="font-size:10px;color:#8E8E93;margin-bottom:10px;line-height:1.7;">لكل 1000 ريال من مبيعات الفرع × نسبة بونص الفرع: الموظفون '+BONUS_RATES.employees+' ريال (تُقسم بالتساوي)، المشرف '+BONUS_RATES.primary+' ريال، مدير التشغيل '+BONUS_RATES.oversight+' ريال. أدخل عدد موظفي كل فرع، وعدد ملاحظات كل مشرف خلال الشهر (كل ملاحظة تخصم '+BONUS_NOTE_DEDUCT+' ريال من نصيبه).</div>';
  h+='<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;text-align:center;"><tr>'+
    ['الفرع','المبيعات','البونص','الموظفون','نصيب الموظفين','للموظف','المشرف','مدير التشغيل'].map(function(x){return '<th style="'+th+'">'+x+'</th>';}).join('')+'</tr>';
  var shown=0;
  list.forEach(function(item){
    var sh=calcBonusShares(item,month,year),r=sh.res;
    var on=r.salesAchieved&&sh.sales>0;
    if(!on)return; // الجدول للفروع المستحقة فقط
    shown++;
    add(item.emp,'primary',sh.primary);add(sh.ovEmp,'oversight',sh.oversight);sumEmp+=sh.empPool;
    h+='<tr style="'+(on?'':'opacity:.5;')+'"><td style="'+td+'text-align:right;font-weight:700;">'+item.branch.name+'<div style="font-size:9px;color:#8E8E93;font-weight:500;">'+item.emp.name+(sh.ovEmp?' · مدير التشغيل: '+sh.ovEmp.name:'')+'</div></td>'+
      '<td style="'+td+'">'+(sh.sales?_fmtNum(sh.sales):'—')+'</td>'+
      '<td style="'+td+'color:'+(r.tier===1?'#16A34A':r.tier?'#D97706':'#DC2626')+';font-weight:700;">'+r.bonusPct+'%'+(r.tier===0.5?'<div style="font-size:9px;">× نصف المبلغ</div>':'')+'</td>'+
      '<td style="'+td+'"><input type="number" min="0" value="'+(sh.empCount||'')+'" data-bid="'+item.bid+'" data-bname="'+item.branch.name+'" onchange="saveBonusEmpCount(this,'+month+','+year+')" style="width:48px;padding:4px;border:1px solid #C6D7EB;border-radius:6px;text-align:center;font-size:12px;"/></td>'+
      '<td style="'+td+'font-weight:700;">'+(on?_sar(sh.empPool):'—')+'</td>'+
      '<td style="'+td+'color:#16A34A;font-weight:700;">'+(on&&sh.empCount?_sar(sh.perEmp):'—')+'</td>'+
      '<td style="'+td+'">'+(on?_sar(sh.primary):'—')+'</td>'+
      '<td style="'+td+'">'+(on&&sh.ovEmp?_sar(sh.oversight):'—')+'</td></tr>';
  });
  h+='</table></div>';
  if(!shown)h+='<div style="font-size:12px;color:#8E8E93;text-align:center;padding:12px;">لا توجد فروع مستحقة للبونص هذا الشهر</div>';
  h+='<div style="font-size:12px;font-weight:700;margin:12px 0 6px;">نصيب المشرفين</div>';
  var ids=Object.keys(tot);
  if(!ids.length)h+='<div style="font-size:11px;color:#8E8E93;">لا يوجد استحقاق هذا الشهر</div>';
  ids.forEach(function(id){var t=tot[id],nt=_supNet(id,t.primary+t.oversight,month,year);
    h+='<div style="background:#F3F7FC;border-radius:9px;padding:9px 11px;margin-bottom:8px;font-size:12px;">'+
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:7px;"><span style="font-size:11px;color:#636366;">ملاحظات '+t.name+' هذا الشهر</span>'+
      '<input type="number" min="0" value="'+(_supNotesManual(id,month,year)||'')+'" placeholder="0" data-eid="'+id+'" data-ename="'+t.name+'" onchange="saveSupNotes(this,'+month+','+year+')" style="width:52px;padding:4px;border:1px solid #FCA5A5;border-radius:6px;text-align:center;font-size:12px;"/>'+
      (_supNotesVisits(id,month,year)?'<span style="font-size:11px;color:#636366;">+ '+_supNotesVisits(id,month,year)+' من الزيارات</span>':'')+
      (nt.deduction?'<span style="font-size:11px;color:#DC2626;font-weight:700;">−'+_sar(nt.deduction)+'</span>':'')+'</div>'+
      '<div style="display:flex;justify-content:space-between;align-items:center;"><b>'+t.name+'</b><span style="font-size:10px;color:#636366;">فروعه '+_sar(t.primary)+(t.oversight?' + مدير التشغيل '+_sar(t.oversight):'')+(nt.deduction?' − ملاحظات '+_sar(nt.deduction):'')+'</span><b style="color:#16A34A;">'+_sar(nt.net)+'</b></div></div>';
  });
  h+='<div style="display:flex;justify-content:space-between;font-size:12px;padding:6px 2px;"><span>إجمالي نصيب الموظفين</span><b>'+_sar(sumEmp)+'</b></div>';
  return h+'</div>';
}
// ملاحظات المشرف في الشهر (تُحفظ في bonusData بمفتاح sup_<id>)
function _supNotesManual(empId,month,year){var d=_bonusData['sup_'+empId+'_'+year+'_'+month];return d?Math.max(0,parseInt(d.supNotes)||0):0;}
// الخصومات المطبّقة من «ملاحظات المشرف» (زيارات المدير)
function _supNotesVisits(empId,month,year){var d=_bonusData['sup_'+empId+'_'+year+'_'+month];return d?Math.max(0,parseInt(d.visitNotes)||0):0;}
function _supNotes(empId,month,year){return _supNotesManual(empId,month,year)+_supNotesVisits(empId,month,year);}
function _supNet(empId,gross,month,year){var n=_supNotes(empId,month,year),ded=Math.min(gross,n*BONUS_NOTE_DEDUCT);return{notes:n,deduction:ded,net:gross-ded};}
async function saveSupNotes(el,month,year){
  var n=Math.max(0,parseInt(el.value)||0);el.disabled=true;
  await _saveBonusData('sup_'+el.getAttribute('data-eid'),el.getAttribute('data-ename'),month,year,{supNotes:n,supId:el.getAttribute('data-eid')});
  renderBonusResults();
}
// تصدير الحاسبة PDF (نافذة طباعة → حفظ كـ PDF)
function exportBonusCalcPDF(month,year){
  var rows='',tot={},sumEmp=0;
  function add(e,k,v){if(!e||!v)return;(tot[e.id]=tot[e.id]||{name:e.name,primary:0,oversight:0})[k]+=v;}
  _bonusBranchList().forEach(function(item){
    var sh=calcBonusShares(item,month,year),r=sh.res;
    if(!(r.salesAchieved&&sh.sales>0))return;
    add(item.emp,'primary',sh.primary);add(sh.ovEmp,'oversight',sh.oversight);sumEmp+=sh.empPool;
    rows+='<tr><td style="text-align:right;"><b>'+esc(item.branch.name)+'</b><br><small>'+esc(item.emp.name)+(sh.ovEmp?' · مدير التشغيل: '+esc(sh.ovEmp.name):'')+'</small></td>'+
      '<td>'+_fmtNum(sh.sales)+'</td><td>'+r.bonusPct+'%'+(r.tier===0.5?'<br><small>× نصف المبلغ</small>':'')+'</td><td>'+(sh.empCount||'—')+'</td>'+
      '<td><b>'+_sar(sh.empPool)+'</b></td>'+
      '<td>'+(sh.empCount?_sar(sh.perEmp):'—')+'</td><td>'+_sar(sh.primary)+'</td><td>'+(sh.ovEmp?_sar(sh.oversight):'—')+'</td></tr>';
  });
  var sups='';Object.keys(tot).forEach(function(id){var t=tot[id],nt=_supNet(id,t.primary+t.oversight,month,year);sups+='<tr><td style="text-align:right;"><b>'+esc(t.name)+'</b></td><td>'+_sar(t.primary)+'</td><td>'+(t.oversight?_sar(t.oversight):'—')+'</td><td>'+(nt.notes||0)+(nt.deduction?'<br><small style="color:#DC2626;">−'+_sar(nt.deduction)+'</small>':'')+'</td><td><b>'+_sar(nt.net)+'</b></td></tr>';});
  var html='<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>حاسبة البونص — '+_monthName(month)+' '+year+'</title>'+
    '<style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#1C1C1E;}h1{font-size:20px;margin:0 0 4px;}p{color:#636366;font-size:12px;margin:0 0 14px;}'+
    'table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px;}th{background:#003B72;color:#fff;padding:7px 5px;}td{border-bottom:1px solid #E5E5EA;padding:7px 5px;text-align:center;}small{color:#8E8E93;}'+
    'h2{font-size:15px;margin:10px 0 6px;}.tot{font-size:13px;}@media print{body{padding:8px;}}</style></head><body>'+
    '<h1>🧮 حاسبة توزيع البونص — '+_monthName(month)+' '+year+'</h1>'+
    '<p>لكل 1000 ريال من المبيعات × نسبة بونص الفرع: الموظفون '+BONUS_RATES.employees+' ريال، المشرف '+BONUS_RATES.primary+' ريال، مدير التشغيل '+BONUS_RATES.oversight+' ريال. فروع 95%–99.99% يُصرف لها نصف المبلغ. كل ملاحظة على المشرف خلال الشهر تخصم '+BONUS_NOTE_DEDUCT+' ريال من نصيبه.</p>'+
    (rows?'<table><tr><th>الفرع</th><th>المبيعات</th><th>البونص</th><th>الموظفون</th><th>نصيب الموظفين</th><th>للموظف</th><th>المشرف</th><th>مدير التشغيل</th></tr>'+rows+'</table>':'<p>لا توجد فروع مستحقة للبونص هذا الشهر.</p>')+
    '<h2>نصيب المشرفين</h2><table><tr><th>المشرف</th><th>من فروعه</th><th>مدير التشغيل</th><th>الملاحظات</th><th>الصافي</th></tr>'+(sups||'<tr><td colspan="5">—</td></tr>')+'</table>'+
    '<div class="tot">إجمالي نصيب الموظفين: <b>'+_sar(sumEmp)+'</b></div>'+
    '<p style="margin-top:16px;">تاريخ الإصدار: '+new Date().toLocaleString('ar-SA')+'</p></body></html>';
  var w=window.open('','_blank');if(!w){alert('فعّل النوافذ المنبثقة');return;}
  w.document.write(html);w.document.close();setTimeout(function(){w.print();},400);
}
async function saveBonusEmpCount(el,month,year){
  var n=Math.max(0,parseInt(el.value)||0);el.disabled=true;
  await _saveBonusData(el.getAttribute('data-bid'),el.getAttribute('data-bname'),month,year,{empCount:n});
  renderBonusResults();
}
// ما يراه المشرف: استحقاقه من فروعه ومن فروع مدير التشغيل
function supBonusEntitlementHtml(emp,month,year){
  var mine=0,ov=0,ovRows='';
  _bonusBranchList().forEach(function(item){
    var sh=calcBonusShares(item,month,year);if(!sh.res.salesAchieved||!sh.sales)return;
    if(item.emp.id===emp.id)mine+=sh.primary;
    else if(sh.ovEmp&&sh.ovEmp.id===emp.id){ov+=sh.oversight;ovRows+='<div style="display:flex;justify-content:space-between;font-size:11px;padding:3px 0;"><span>👁️ '+item.branch.name+' ('+sh.res.bonusPct+'%)</span><b>'+_sar(sh.oversight)+'</b></div>';}
  });
  var nt=_supNet(emp.id,mine+ov,month,year);
  var h='<div style="background:#1C1C1E;color:#fff;border-radius:13px;padding:13px;margin-bottom:12px;">'+
    '<div style="font-size:12px;color:#8E8E93;">استحقاقك من البونص هذا الشهر</div><div style="font-size:26px;font-weight:900;color:#34C759;">'+_sar(nt.net)+'</div>'+
    '<div style="font-size:11px;color:#C7C7CC;">من فروعك '+_sar(mine)+(ov?' · مدير التشغيل '+_sar(ov):'')+(nt.notes?' · <span style="color:#FF6961;">'+nt.notes+' ملاحظة −'+_sar(nt.deduction)+'</span>':'')+'</div>';
  if(ovRows)h+='<div style="margin-top:8px;border-top:1px solid #2C2C2E;padding-top:6px;">'+ovRows+'</div>';
  return h+'</div>';
}

// ── حساب بونص فرع ──
function calcBranchBonus(branch,bid,month,year){
  var key=(bid||branch.name)+'_'+year+'_'+month;
  var data=_bonusData[key]||{};

  var q=Math.ceil(month/3);
  var tDoc=(_salesTargets||[]).find(function(t){return t.year===year&&t.quarter===q&&(bid?t.branchId===bid:t.branchName===branch.name);});
  var aDoc=(_salesActual||[]).find(function(a){return a.year===year&&a.month===month&&(bid?a.branchId===bid:a.branchName===branch.name);});
  var prevMonth=month===1?12:month-1;
  var prevYear=month===1?year-1:year;
  var prevADoc=(_salesActual||[]).find(function(a){return a.year===prevYear&&a.month===prevMonth&&(bid?a.branchId===bid:a.branchName===branch.name);});

  var targetSales=tDoc&&tDoc.months&&((tDoc.months[month]||tDoc.months['m'+month])||tDoc.months['m'+month])?parseFloat((tDoc.months[month]||tDoc.months['m'+month]).sales)||0:0;
  var targetAvg=tDoc&&tDoc.months&&((tDoc.months[month]||tDoc.months['m'+month])||tDoc.months['m'+month])?parseFloat((tDoc.months[month]||tDoc.months['m'+month]).avgBill)||0:0;
  var actualSales=aDoc?parseFloat(aDoc.actualSales)||0:null;
  var actualAvg=aDoc?parseFloat(aDoc.actualAvg)||0:null;
  var prevAvg=prevADoc?parseFloat(prevADoc.actualAvg)||0:null;

  // الاستحقاق: 100% من الهدف أو أكثر = البونص كاملاً، ومن 95% = نصف البونص (بقية الشروط تُطبَّق كالمعتاد)
  var salesPct=targetSales>0&&actualSales!==null?actualSales/targetSales*100:0;
  var tier=targetSales>0&&actualSales!==null?(actualSales>=targetSales?1:salesPct>=95?0.5:0):0;
  var salesAchieved=tier>0;
  var hasTarget=targetSales>0;
  var hasData=aDoc!==null&&aDoc!==undefined;

  // بند 2: متوسط الفاتورة (100 نقطة)
  var avgPts=0;
  if(salesAchieved&&actualAvg!==null){
    if(targetAvg>0&&actualAvg>=targetAvg) avgPts+=50;
    if(prevAvg!==null&&actualAvg>=prevAvg+0.5) avgPts+=50;
  }

  // بند 3: رضا العملاء — جوجل ماب (100 نقطة)
  var gmapNeg=parseInt(data.gmapNeg)||0;   // تقييمات سلبية — خصم 5 لكل
  var excelNeg=parseInt(data.excelNeg)||0;  // شكاوى الخدمة — خصم 5 لكل
  var totalNeg=gmapNeg+excelNeg;
  var satisfactionPts=Math.max(0,100-gmapNeg*5);
  var gmapPos=0; var excelPos=0; var totalPos=0; var netNeg=gmapNeg;

  // بند 4: الخدمة وجودة التحضير — إدخال يدوي (100 نقطة)
  var servicePts=Math.max(0,100-excelNeg*5);

  var totalPts=salesAchieved?avgPts+satisfactionPts+servicePts:0;
  // النسبة تُحسب عادي، ونصف البونص (95%–99.99%) يُطبَّق على المبلغ النهائي في الحاسبة
  var bonusPctFull=salesAchieved?Math.min(100,Math.round(totalPts/3)):0;
  var bonusPct=bonusPctFull;

  return{
    salesAchieved:salesAchieved,hasTarget:hasTarget,hasData:hasData,tier:tier,salesPct:Math.round(salesPct*10)/10,bonusPctFull:bonusPctFull,
    actualSales:actualSales,targetSales:targetSales,
    actualAvg:actualAvg,targetAvg:targetAvg,prevAvg:prevAvg,
    avgPts:avgPts,satisfactionPts:satisfactionPts,servicePts:servicePts,
    totalPts:totalPts,bonusPct:bonusPct,
    gmapNeg:gmapNeg,gmapPos:gmapPos,excelNeg:excelNeg,excelPos:excelPos,
    totalNeg:totalNeg,totalPos:totalPos,netNeg:netNeg
  };
}

function _getEmpEvalAvgPct(branchIdOrName,month,year){
  var monthKey=year+'-'+String(month).padStart(2,'0');
  var evals=(window._branchEvals||[]).filter(function(e){
    return (e.date||'').startsWith(monthKey)&&(e.branchId===branchIdOrName||e.branchName===branchIdOrName);
  });
  if(!evals.length)return 0;
  return Math.round(evals.reduce(function(s,e){return s+(e.pct||0);},0)/evals.length);
}


function renderBonusAdminPage(body){
  var now=new Date();
  var curMonth=now.getMonth()+1, curYear=now.getFullYear();
  var monthOpts='';
  for(var mi=1;mi<=12;mi++) monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+_monthName(mi)+'</option>';
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear+1;yi++) yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';

  var h='';
  // فلاتر الشهر
  h+='<div style="display:flex;gap:8px;margin-bottom:10px;align-items:center;">';
  h+='<select id="bn-month" onchange="renderBonusResults()" style="flex:1;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+monthOpts+'</select>';
  h+='<select id="bn-year" onchange="renderBonusResults()" style="width:80px;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+yearOpts+'</select>';
  h+='</div>';
  // أزرار رفع البيانات

  // منطقة النتائج
  h+='<div id="bonus-results"></div>';
  body.innerHTML=h;
  renderBonusResults();
}

function renderBonusResults(){
  var body=document.getElementById('bonus-results');if(!body)return;
  var now=new Date();
  var mEl=document.getElementById('bn-month');
  var yEl=document.getElementById('bn-year');
  var month=mEl&&parseInt(mEl.value)?parseInt(mEl.value):now.getMonth()+1;
  var year=yEl&&parseInt(yEl.value)?parseInt(yEl.value):now.getFullYear();

  var allBranches=_bonusBranchList();

  if(!allBranches.length){
    body.innerHTML='<div style="text-align:center;padding:30px;color:#8E8E93;"><div style="font-size:40px;">🎁</div><div style="font-size:13px;margin-top:10px;">جاري تحميل الفروع...</div></div>';
    setTimeout(function(){if(emps.length)renderBonusResults();else fbGet('employees').then(function(r){emps=r;renderBonusResults();});},1000);
    return;
  }

  // فروع حققت التارقت فقط للأقسام
  var qualified=allBranches.filter(function(item){
    return calcBranchBonus(item.branch,item.bid,month,year).salesAchieved;
  });

  var h='';
  // ── ملخص ──
  h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">';
  h+='<div style="background:#F0FDF4;border-radius:10px;padding:10px;text-align:center;"><div style="font-size:22px;font-weight:800;color:#16A34A;">'+qualified.length+'</div><div style="font-size:10px;color:#16A34A;">✓ مستحق (95% فأكثر)</div></div>';
  h+='<div style="background:#FEF2F2;border-radius:10px;padding:10px;text-align:center;"><div style="font-size:22px;font-weight:800;color:#DC2626;">'+(allBranches.length-qualified.length)+'</div><div style="font-size:10px;color:#DC2626;">✗ غير مستحق</div></div>';
  h+='</div>';
  h+='<div style="display:grid;grid-template-columns:1fr auto;gap:8px;margin-bottom:14px;">';
  h+='<button onclick="openBonusDataEntry('+month+','+year+')" style="padding:11px;background:#1C1C1E;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">✏️ إدخال بيانات الفروع</button>';
  h+='<button onclick="exportBonusExcel('+month+','+year+')" style="padding:11px 14px;background:#16A34A;color:#fff;border:none;border-radius:10px;font-size:13px;cursor:pointer;" title="تصدير Excel">📊</button>';
  h+='</div>';

  // ══ 3 مربعات الأقسام ══
  h+='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px;">';
  h+='<div onclick="toggleBonusSec(this)" id="btn-s1" style="background:#003B72;color:#fff;border-radius:12px;padding:13px 10px;text-align:center;cursor:pointer;"><div style="font-size:24px;margin-bottom:5px;">🧾</div><div style="font-size:12px;font-weight:700;">متوسط الفاتورة</div><div style="font-size:9px;opacity:.8;margin-top:2px;">50+50 نقطة</div><div id="arr-s1" style="margin-top:6px;font-size:10px;opacity:.7;">▼ عرض</div></div>';
  h+='<div onclick="toggleBonusSec(this)" id="btn-s2" style="background:#4285F4;color:#fff;border-radius:12px;padding:13px 10px;text-align:center;cursor:pointer;"><div style="font-size:24px;margin-bottom:5px;">🗺️</div><div style="font-size:12px;font-weight:700;">رضا العملاء</div><div style="font-size:9px;opacity:.8;margin-top:2px;">جوجل ماب</div><div id="arr-s2" style="margin-top:6px;font-size:10px;opacity:.7;">▼ عرض</div></div>';
  h+='<div onclick="toggleBonusSec(this)" id="btn-s3" style="background:#16A34A;color:#fff;border-radius:12px;padding:13px 10px;text-align:center;cursor:pointer;"><div style="font-size:24px;margin-bottom:5px;">✨</div><div style="font-size:12px;font-weight:700;">الخدمة والتحضير</div><div style="font-size:9px;opacity:.8;margin-top:2px;">إدخال يدوي</div><div id="arr-s3" style="margin-top:6px;font-size:10px;opacity:.7;">▼ عرض</div></div>';
  h+="</div>";

  h+='</div>';

  // ══ محتوى القسم الأول ══
  h+='<div id="sec-s1" style="display:none;margin-bottom:14px;">';
  h+='<div style="font-size:12px;font-weight:700;color:#003B72;margin-bottom:8px;">🧾 هدف متوسط الفاتورة</div>';
  if(!qualified.length){h+='<div style="font-size:12px;color:#8E8E93;text-align:center;padding:12px;">لا توجد فروع حققت هدف المبيعات</div>';}
  qualified.forEach(function(item){
    var res=calcBranchBonus(item.branch,item.bid,month,year);
    var c2=res.avgPts>=80?'#16A34A':res.avgPts>=50?'#D97706':'#DC2626';
    var prevOk=res.prevAvg!==null&&res.actualAvg!==null&&res.actualAvg>=res.prevAvg+0.5;
    var tgtOk=res.actualAvg!==null&&res.targetAvg>0&&res.actualAvg>=res.targetAvg;
    h+='<div style="background:#fff;border-radius:10px;border:1px solid #E5E5EA;padding:11px;margin-bottom:7px;">';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;">';
    h+='<div><div style="font-size:13px;font-weight:700;">'+item.branch.name+'</div>';
    h+='<div style="font-size:10px;color:#8E8E93;">'+item.emp.name+'</div></div>';
    h+='<div style="font-size:20px;font-weight:900;color:'+c2+';">'+res.avgPts+'<span style="font-size:11px;">/100</span></div></div>';
    h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">';
    h+='<div style="background:'+(prevOk?'#F0FDF4':'#FEF2F2')+';border-radius:7px;padding:7px;">';
    h+='<div style="font-size:9px;color:#636366;">تجاوز الشهر الماضي</div>';
    h+='<div style="font-size:12px;font-weight:700;color:'+(prevOk?'#16A34A':'#DC2626')+';">'+(prevOk?'✓ +50':'✗ 0')+'</div>';
    if(res.prevAvg!==null)h+='<div style="font-size:9px;color:#8E8E93;">'+_fmtNum(res.prevAvg)+' ← '+_fmtNum(res.actualAvg)+'</div>';
    h+='</div>';
    h+='<div style="background:'+(tgtOk?'#F0FDF4':'#FEF2F2')+';border-radius:7px;padding:7px;">';
    h+='<div style="font-size:9px;color:#636366;">تحقيق الهدف</div>';
    h+='<div style="font-size:12px;font-weight:700;color:'+(tgtOk?'#16A34A':'#DC2626')+';">'+(tgtOk?'✓ +50':'✗ 0')+'</div>';
    if(res.targetAvg>0)h+='<div style="font-size:9px;color:#8E8E93;">هدف: '+_fmtNum(res.targetAvg)+'</div>';
    h+='</div></div></div>';
  });
  h+='</div>';

  // ══ محتوى القسم الثاني ══
  h+='<div id="sec-s2" style="display:none;margin-bottom:14px;">';
  h+='<div style="font-size:12px;font-weight:700;color:#4285F4;margin-bottom:8px;">🗺️ رضا العملاء — جوجل ماب</div>';
  if(!qualified.length){h+='<div style="font-size:12px;color:#8E8E93;text-align:center;padding:12px;">لا توجد فروع حققت هدف المبيعات</div>';}
  qualified.forEach(function(item){
    var res=calcBranchBonus(item.branch,item.bid,month,year);
    var c2=res.satisfactionPts>=80?'#16A34A':res.satisfactionPts>=50?'#D97706':'#DC2626';
    var key=(item.bid||item.branch.name)+'_'+year+'_'+month;
    var d=_bonusData[key]||{};
    h+='<div style="background:#fff;border-radius:10px;border:1px solid #E5E5EA;padding:11px;margin-bottom:7px;">';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;">';
    h+='<div><div style="font-size:13px;font-weight:700;">'+item.branch.name+'</div>';
    h+='<div style="font-size:10px;color:#8E8E93;">'+item.emp.name+'</div></div>';
    h+='<div style="font-size:20px;font-weight:900;color:'+c2+';">'+res.satisfactionPts+'<span style="font-size:11px;">/100</span></div></div>';
    h+='<div style="height:5px;background:#E5E5EA;border-radius:3px;overflow:hidden;margin-bottom:7px;">';
    h+='<div style="height:100%;width:'+res.satisfactionPts+'%;background:'+c2+';border-radius:3px;"></div></div>';
    h+='<div style="display:flex;gap:5px;flex-wrap:wrap;font-size:10px;">';
    h+='<span style="background:#FEF2F2;color:#DC2626;padding:3px 7px;border-radius:5px;">سلبي: '+res.gmapNeg+'</span>';
    h+='<span style="background:#F0FDF4;color:#16A34A;padding:3px 7px;border-radius:5px;">إيجابي: '+res.gmapPos+'</span>';
    if(res.netNeg>0)h+='<span style="background:#FEF2F2;color:#DC2626;padding:3px 7px;border-radius:5px;">خصم: −'+(res.netNeg*10)+'</span>';
    if(!d.gmapNeg&&!d.gmapPos)h+='<span style="background:#FFFBEB;color:#D97706;padding:3px 7px;border-radius:5px;">⚠️ لم تُسحب بيانات جوجل</span>';
    h+='</div></div>';
  });
  h+='</div>';

  // ══ محتوى القسم الثالث ══
  h+='<div id="sec-s3" style="display:none;margin-bottom:14px;">';
  h+='<div style="font-size:12px;font-weight:700;color:#16A34A;margin-bottom:8px;">✨ الخدمة وجودة التحضير</div>';
  if(!qualified.length){h+='<div style="font-size:12px;color:#8E8E93;text-align:center;padding:12px;">لا توجد فروع حققت هدف المبيعات</div>';}
  qualified.forEach(function(item){
    var res=calcBranchBonus(item.branch,item.bid,month,year);
    var key=(item.bid||item.branch.name)+'_'+year+'_'+month;
    var d=_bonusData[key]||{};
    var excelNeg=parseInt(d.excelNeg)||0;
    var excelPos=parseInt(d.excelPos)||0;
    var pts=Math.max(0,100-excelNeg*5);
    var c2=pts>=80?'#16A34A':pts>=50?'#D97706':'#DC2626';
    h+='<div style="background:#fff;border-radius:10px;border:1px solid #E5E5EA;padding:11px;margin-bottom:7px;">';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;">';
    h+='<div><div style="font-size:13px;font-weight:700;">'+item.branch.name+'</div>';
    h+='<div style="font-size:10px;color:#8E8E93;">'+item.emp.name+'</div></div>';
    h+='<div style="font-size:20px;font-weight:900;color:'+c2+';">'+pts+'<span style="font-size:11px;">/100</span></div></div>';
    h+='<div style="height:5px;background:#E5E5EA;border-radius:3px;overflow:hidden;margin-bottom:7px;">';
    h+='<div style="height:100%;width:'+pts+'%;background:'+c2+';border-radius:3px;"></div></div>';
    h+='<div style="display:flex;gap:5px;flex-wrap:wrap;font-size:10px;">';
    h+='<span style="background:#FEF2F2;color:#DC2626;padding:3px 7px;border-radius:5px;">شكاوى: '+excelNeg+' (−'+(excelNeg*5)+')</span>';
    h+='<span style="background:#F0FDF4;color:#16A34A;padding:3px 7px;border-radius:5px;">إيجابي: '+excelPos+'</span>';

    h+='</div></div>';
  });
  h+='</div>';

  // ══ النتيجة النهائية ══
  h+='<div style="background:#1C1C1E;border-radius:12px;padding:13px;">';
  h+='<div style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">🎁 النتيجة النهائية</div>';
  if(!qualified.length){
    h+='<div style="font-size:12px;color:#8E8E93;text-align:center;padding:8px;">لا توجد فروع حققت هدف المبيعات هذا الشهر</div>';
  } else {
    qualified.forEach(function(item){
      var res=calcBranchBonus(item.branch,item.bid,month,year);
      var key=(item.bid||item.branch.name)+'_'+year+'_'+month;
      var d=_bonusData[key]||{};
      var excelNeg=parseInt(d.excelNeg)||0;
      var s3=Math.max(0,100-excelNeg*5);
      var s3excelNeg=parseInt(d.excelNeg)||0;
    var s3=Math.max(0,100-s3excelNeg*5);
    var total=res.avgPts+res.satisfactionPts+s3;
      var pct=res.bonusPct;
      var c2=pct>=80?'#34C759':pct>=50?'#FF9F0A':'#FF453A';
      h+='<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #2C2C2E;">';
      h+='<div style="font-size:12px;font-weight:600;color:#fff;">'+item.branch.name+'<div style="font-size:10px;font-weight:500;color:'+(res.tier<1?'#FF9F0A':'#8E8E93')+';">المبيعات '+res.salesPct+'%'+(res.tier<1?' — يُصرف نصف المبلغ':'')+'</div></div>';
      h+='<div style="display:flex;align-items:center;gap:8px;">';
      h+='<span style="font-size:10px;color:#636366;">'+res.avgPts+'+'+res.satisfactionPts+'+'+s3+'='+total+'</span>';
      h+='<span style="font-size:20px;font-weight:900;color:'+c2+';">'+pct+'%</span></div>';
      h+='</div>';
    });
  }
  h+='</div>';
  h+=bonusCalculatorHtml(allBranches,month,year);

  body.innerHTML=h;
}

function toggleBonusSec(el){var id=el.id.replace('btn-','');
  var sec=document.getElementById('sec-'+id);
  var arr=document.getElementById('arr-'+id);
  if(!sec)return;
  var open=sec.style.display==='block';
  // أغلق كل الأقسام
  ['s1','s2','s3'].forEach(function(s){
    var el=document.getElementById('sec-'+s);
    var ar=document.getElementById('arr-'+s);
    if(el)el.style.display='none';
    if(ar)ar.textContent='▼ عرض';
  });
  // افتح المطلوب إذا كان مغلقاً
  if(!open){
    sec.style.display='block';
    if(arr)arr.textContent='▲ إخفاء';
  }
}

function _bonusBandCell(label,pts,max,icon){
  var pct=Math.round(pts/max*100);
  var c=pct>=80?'#16A34A':pct>=50?'#D97706':'#DC2626';
  return '<div style="background:#F9F9FB;border-radius:9px;padding:9px;text-align:center;">'+
    '<div style="font-size:14px;">'+icon+'</div>'+
    '<div style="font-size:11px;color:#636366;margin:2px 0;">'+label+'</div>'+
    '<div style="font-size:15px;font-weight:800;color:'+c+';">'+pts+'/'+max+'</div>'+
    '<div style="height:4px;background:#E5E5EA;border-radius:2px;overflow:hidden;margin-top:4px;">'+
    '<div style="height:100%;width:'+pct+'%;background:'+c+';border-radius:2px;"></div></div></div>';
}

// ── سحب جوجل ماب عبر Apify ──
function openApifyPull(){
  var month=parseInt((document.getElementById('bn-month')||{value:new Date().getMonth()+1}).value);
  var year=parseInt((document.getElementById('bn-year')||{value:new Date().getFullYear()}).value);

  // اجمع الفروع التي عندها placeId
  var withPlaceId=[];
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      var s=_bonusSettings[b.branchId||b.name];
      if(s&&s.placeId)withPlaceId.push({branch:b,bid:b.branchId||'',placeId:s.placeId});
    });
  });

  if(!withPlaceId.length){
    alert('لا توجد فروع مربوطة بـ Place ID — اضغط ⚙️ لكل فرع وأضف الـ Place ID');
    return;
  }

  var key=window._apifyKey||'';
  if(!key){alert('أدخل مفتاح Apify أولاً');return;}

  var html='<div class="shtitle">🗺️ سحب تعليقات جوجل ماب</div>';
  html+='<div style="font-size:12px;color:#636366;margin-bottom:10px;">سيتم سحب تعليقات '+withPlaceId.length+' فرع لشهر '+_monthName(month)+' '+year+'</div>';
  html+='<div id="apify-log" style="background:#F9F9FB;border-radius:9px;padding:10px;font-size:11px;max-height:200px;overflow-y:auto;margin-bottom:10px;"></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button>';
  html+='<button class="fok" id="fok" onclick="runApifyPull('+month+','+year+')">🚀 ابدأ السحب</button></div>';
  showM(html);
}

async function runApifyPull(month,year){
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var log=document.getElementById('apify-log');
  var key=window._apifyKey||'';

  var branchList=[];
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      var s=_bonusSettings[b.branchId||b.name];
      if(s&&s.placeId)branchList.push({branch:b,bid:b.branchId||b.name,placeId:s.placeId});
    });
  });

  // نحدد نطاق الشهر
  var startDate=fmtDate(new Date(year,month-1,1));
  var endDate=fmtDate(new Date(year,month,0));

  for(var i=0;i<branchList.length;i++){
    var item=branchList[i];
    if(log)log.innerHTML+='<div>⏳ '+item.branch.name+'...</div>';
    try{
      // نسحب فقط تعليقات الشهر المحدد بتواريخ دقيقة
      var resp=await fetch('https://api.apify.com/v2/acts/compass~google-maps-reviews-scraper/run-sync-get-dataset-items?token='+key,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          placeIds:[item.placeId],
          maxReviews:500,
          reviewsStartDate:startDate,
          reviewsEndDate:endDate,
          sort:'newest'
        })
      });
      var reviews=await resp.json();
      if(!Array.isArray(reviews))throw new Error('Invalid response');

      // فلتر مزدوج: بالتاريخ من API + تحقق محلي
      var monthKey=year+'-'+String(month).padStart(2,'0');
      var filtered=reviews.filter(function(r){
        var raw=r.publishedAtDate||r.publishAt||r.date||'';
        // نحول التاريخ النسبي ("قبل 3 أيام") إذا موجود
        var d='';
        if(raw.match(/^\d{4}-\d{2}/)) d=raw.slice(0,7);
        else if(raw.match(/\d{4}\/\d{2}/)) d=raw.slice(0,7).replace('/','-');
        return !d||d===monthKey; // إذا ما في تاريخ واضح نشمله
      });

      var negative=filtered.filter(function(r){return (r.stars||r.rating||0)<=3;});
      var positive=filtered.filter(function(r){return (r.stars||r.rating||0)>=4;});

      await _saveBonusData(item.bid,item.branch.name,month,year,{gmapNeg:negative.length,gmapPos:positive.length});
      if(log)log.innerHTML+='<div style="color:#16A34A;">✓ '+item.branch.name+': '+negative.length+' سلبي، '+positive.length+' إيجابي</div>';
    }catch(e){
      if(log)log.innerHTML+='<div style="color:#DC2626;">❌ '+item.branch.name+': '+e.message+'</div>';
    }
  }
  if(log)log.innerHTML+='<div style="font-weight:700;color:#003B72;margin-top:6px;">✅ اكتمل السحب</div>';
  if(btn){btn.disabled=false;btn.textContent='✓ تم';}
  renderBonusResults();
}

// ── رفع Excel (انستقرام + واتس) ──
function openExcelUpload(){
  var month=parseInt((document.getElementById('bn-month')||{value:new Date().getMonth()+1}).value);
  var year=parseInt((document.getElementById('bn-year')||{value:new Date().getFullYear()}).value);
  var html='<div class="shtitle">📊 رفع Excel — انستقرام / واتس</div>';
  html+='<div style="font-size:11px;color:#8E8E93;margin-bottom:10px;">الملف يحتوي على: اسم الفرع، التعليق، المصدر<br>تعليقات جوجل ماب لا تُحسب من هنا</div>';
  html+='<div style="background:#F9F9FB;border:2px dashed #C7C7CC;border-radius:10px;padding:20px;text-align:center;cursor:pointer;margin-bottom:8px;" onclick="document.getElementById(\'bx-file\').click()">';
  html+='<div style="font-size:28px;margin-bottom:6px;">📂</div>';
  html+='<div style="font-size:12px;color:#636366;" id="bx-label">اضغط لاختيار ملف Excel</div></div>';
  html+='<input type="file" id="bx-file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="handleBonusExcel(this,'+month+','+year+')"/>';
  html+='<div id="bx-preview" style="max-height:180px;overflow-y:auto;margin-bottom:8px;"></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  showM(html);
}

function handleBonusExcel(input,month,year){
  var file=input.files[0];if(!file)return;
  document.getElementById('bx-label').textContent=file.name;
  var reader=new FileReader();
  reader.onload=async function(e){
    try{
      var data=new Uint8Array(e.target.result);
      var wb=XLSX.read(data,{type:'array'});
      var ws=wb.Sheets[wb.SheetNames[0]];
      var rows=XLSX.utils.sheet_to_json(ws,{defval:''});

      var preview=document.getElementById('bx-preview');
      if(preview)preview.innerHTML='<div style="font-size:11px;color:#003B72;">⏳ جاري التحليل...</div>';

      // تحليل مباشر بدون AI — كل صف فيه: اسم الفرع، التعليق، المصدر
      var KNOWN_BRANCHES=[
        'عنيزة','البدائع','الرس روسيل','رياض الخبراء','الرس سلتي',
        'بريدة قرطبة','بريدة- طريق علي بن أبي طالب','بريدة البساتين',
        'بريدة الملك سلمان','بريدة الملك خالد'
      ];
      var NEGATIVE_WORDS=['سيء','رديء','بطيء','مشكلة','شكوى','خطأ','غلط','زبالة','ما يصلح','ما يستاهل','وحش','سلبي','نجمة','نجمتين','1','2'];
      var PRODUCT_WORDS=['قهوة','مشروب','طعم','تحضير','جودة','باردة','حامضة','مر','ناشف'];
      var GOOGLE_WORDS=['google','جوجل','خرائط'];

      var branchStats={};
      KNOWN_BRANCHES.forEach(function(b){branchStats[b]={neg:0,pos:0,prodNeg:0};});

      rows.slice(1).forEach(function(row){
        if(!row||row.length<2)return;
        // البحث عن اسم الفرع في أي خلية
        var branchName='';
        var comment='';
        var source='';
        row.forEach(function(cell,ci){
          var txt=String(cell||'').trim();
          if(!branchName){
            var match=KNOWN_BRANCHES.find(function(b){return txt===b||txt.includes(b)||b.includes(txt);});
            if(match)branchName=match;
          }
          if(ci===1||ci===2)comment+=txt+' ';
          if(txt.toLowerCase().includes('instagram')||txt.includes('انستقرام'))source='instagram';
          if(txt.toLowerCase().includes('whatsapp')||txt.includes('واتس'))source='whatsapp';
          if(GOOGLE_WORDS.some(function(g){return txt.toLowerCase().includes(g);}))source='google';
        });
        if(!branchName||source==='google')return;
        var commentLow=comment.toLowerCase();
        var isNeg=NEGATIVE_WORDS.some(function(w){return commentLow.includes(w);});
        var isPos=!isNeg&&comment.length>5;
        var isProdNeg=isNeg&&PRODUCT_WORDS.some(function(w){return commentLow.includes(w);});
        if(!branchStats[branchName])branchStats[branchName]={neg:0,pos:0,prodNeg:0};
        if(isNeg){branchStats[branchName].neg++;if(isProdNeg)branchStats[branchName].prodNeg++;}
        else if(isPos)branchStats[branchName].pos++;
      });

      var branches=Object.keys(branchStats).filter(function(b){
        return branchStats[b].neg>0||branchStats[b].pos>0;
      }).map(function(b){
        return{name:b,excelNeg:branchStats[b].neg,excelPos:branchStats[b].pos,productNeg:branchStats[b].prodNeg};
      });
      var resultH='<div style="font-size:11px;font-weight:700;color:#003B72;margin-bottom:6px;">تم التعرف على '+branches.length+' فرع:</div>';

      for(var i=0;i<branches.length;i++){
        var br=branches[i];
        // طابق مع الفروع الموجودة
        var matched=null;
        emps.forEach(function(emp){
          (emp.branches||[]).forEach(function(b){
            if(b&&(b.name===br.name||br.name.includes(b.name)||b.name.includes(br.name)))matched={branch:b,bid:b.branchId||b.name};
          });
        });
        if(matched){
          await _saveBonusData(matched.bid,matched.branch.name,month,year,{excelNeg:br.excelNeg||0,excelPos:br.excelPos||0,productNeg:br.productNeg||0});
          resultH+='<div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid #F2F2F7;">';
          resultH+='<span style="font-size:12px;font-weight:600;">'+matched.branch.name+'</span>';
          resultH+='<span style="font-size:11px;color:#636366;">سلبي: '+br.excelNeg+' · إيجابي: '+br.excelPos+'</span></div>';
        }
      }

      if(preview)preview.innerHTML=resultH;
      renderBonusResults();
    }catch(err){
      var prev=document.getElementById('bx-preview');
      if(prev)prev.innerHTML='<div style="color:#DC2626;font-size:12px;">❌ '+err.message+'</div>';
    }
  };
  reader.readAsArrayBuffer(file);
}

// ── بيانات يدوية ──
function openBonusManual(bid,bname,month,year){
  var key=(bid||bname)+'_'+year+'_'+month;
  var d=_bonusData[key]||{};
  var html='<div class="shtitle">✏️ بيانات — '+bname+'</div>';
  // القسم الثاني: رضا العملاء
  html+='<div style="background:#EBF3FB;border-radius:9px;padding:10px;margin-bottom:10px;">';
  html+='<div style="font-size:12px;font-weight:700;color:#4285F4;margin-bottom:8px;">🗺️ رضا العملاء (جوجل ماب)</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">';
  html+='<div><label class="flbl">شكاوى (≤3⭐)</label><input class="finp" id="bm-gneg" type="number" min="0" value="'+(d.gmapNeg||0)+'" style="margin-bottom:0;"/></div>';
  html+='<div><label class="flbl">إيجابية (≥4⭐)</label><input class="finp" id="bm-gpos" type="number" min="0" value="'+(d.gmapPos||0)+'" style="margin-bottom:0;"/></div>';
  html+='</div></div>';
  // القسم الثالث: الخدمة والتحضير
  html+='<div style="background:#ECFDF5;border-radius:9px;padding:10px;margin-bottom:10px;">';
  html+='<div style="font-size:12px;font-weight:700;color:#16A34A;margin-bottom:8px;">✨ الخدمة وجودة التحضير</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">';
  html+='<div><label class="flbl">شكاوى الخدمة</label><input class="finp" id="bm-eneg" type="number" min="0" value="'+(d.excelNeg||0)+'" style="margin-bottom:0;"/></div>';
  html+='<div><label class="flbl">تعليقات إيجابية</label><input class="finp" id="bm-epos" type="number" min="0" value="'+(d.excelPos||0)+'" style="margin-bottom:0;"/></div>';
  html+='</div></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveBonusManual(\''+bid+'\',\''+bname+'\','+month+','+year+')">حفظ</button></div>';
  showM(html);
}

async function saveBonusManual(bid,bname,month,year){
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var upd={
    gmapNeg:parseInt(document.getElementById('bm-gneg').value)||0,
    gmapPos:parseInt(document.getElementById('bm-gpos').value)||0,
    excelNeg:parseInt(document.getElementById('bm-eneg').value)||0,
    excelPos:parseInt(document.getElementById('bm-epos').value)||0,
  };
  // شكاوى المنتج تأتي من ملف الإكسل فقط — تُحفظ في الحقل إن وُجد في النموذج، وإلا تبقى القيمة السابقة
  var pneg=document.getElementById('bm-pneg');
  if(pneg)upd.productNeg=parseInt(pneg.value)||0;
  await _saveBonusData(bid,bname,month,year,upd);
  closeM();renderBonusResults();
}

async function _saveBonusData(bid,bname,month,year,updates){
  var key=(bid||bname)+'_'+year+'_'+month;
  var existing=_bonusData[key];
  var merged=Object.assign({},existing||{branchId:bid,branchName:bname,month:month,year:year},updates);
  _bonusData[key]=merged;
  var exId=existing&&(existing._docId||existing.id);
  if(exId){
    await fbUp('bonusData',exId,updates);
  } else {
    var res=await fbAdd('bonusData',merged);
    merged._docId=res&&res.name?res.name.split('/').pop():'';
    _bonusData[key]=merged;
  }
}

// ── إعدادات فرع (Place ID) ──
function openBonusSettings(bid,bname){
  var s=_bonusSettings[bid||bname]||{};
  var html='<div class="shtitle">⚙️ إعدادات — '+bname+'</div>';
  html+='<label class="flbl">Google Place ID</label>';
  html+='<input class="finp" id="bs-pid" placeholder="ChIJ..." value="'+(s.placeId||'')+'"/>';
  html+='<div style="font-size:10px;color:#8E8E93;margin-top:-8px;margin-bottom:10px;">ابحث عن Place ID في Google Maps → شارك → انسخ الرابط → استخرج الـ ID</div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveBonusSettings(\''+bid+'\',\''+bname+'\')">حفظ</button></div>';
  showM(html);
}

async function saveBonusSettings(bid,bname){
  var placeId=(document.getElementById('bs-pid').value||'').trim();
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var key=bid||bname;
  var existing=_bonusSettings[key];
  var data={branchId:bid,branchName:bname,placeId:placeId};
  if(existing&&existing._docId){
    await fbUp('bonusSettings',existing._docId,{placeId:placeId});
    existing.placeId=placeId;
  } else {
    var res=await fbAdd('bonusSettings',data);
    data._docId=res&&res.name?res.name.split('/').pop():'';
    _bonusSettings[key]=data;
  }
  closeM();
}

// ══ صفحة البونص للمشرف ══
async function initSupBonusPage(body){
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  if(!curUser)return;
  await Promise.all([
    loadSalesData(),loadBonusData(),
    fbGet('branchEvals').then(function(r){window._branchEvals=r||[];}),
  ]);
  renderSupBonusPage(body);
}

function renderSupBonusPage(body){
  var now=new Date();
  var curMonth=now.getMonth()+1;
  var curYear=now.getFullYear();

  var monthOpts='';
  for(var mi=1;mi<=12;mi++) monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+_monthName(mi)+'</option>';
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear+1;yi++) yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';

  var h='<div style="display:flex;gap:8px;margin-bottom:14px;align-items:center;">';
  h+='<select id="sb-month" onchange="renderSupBonusResults()" style="flex:1;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+monthOpts+'</select>';
  h+='<select id="sb-year" onchange="renderSupBonusResults()" style="width:80px;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+yearOpts+'</select>';
  h+='</div>';
  h+='<div id="sup-bonus-results"></div>';
  body.innerHTML=h;
  renderSupBonusResults();
}

function renderSupBonusResults(){
  var body=document.getElementById('sup-bonus-results');if(!body)return;
  var month=parseInt((document.getElementById('sb-month')||{value:1}).value);
  var year=parseInt((document.getElementById('sb-year')||{value:2026}).value);
  var branches=(curUser.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,curUser);});

  var h=supBonusEntitlementHtml(curUser,month,year);
  branches.forEach(function(b){
    var bid=b.branchId||'';
    var res=calcBranchBonus(b,bid,month,year);
    var bc=res.bonusPct>=80?'#16A34A':res.bonusPct>=50?'#D97706':'#DC2626';

    h+='<div style="background:#fff;border-radius:13px;border:1.5px solid '+(res.salesAchieved?'#34C759':res.hasData?'#FF3B30':'#E5E5EA')+';padding:13px;margin-bottom:10px;">';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:'+(res.salesAchieved?'10px':'0')+'">';
    h+='<div><div style="font-size:14px;font-weight:700;">'+b.name+'</div>';
    if(b.region)h+='<div style="font-size:10px;color:#8E8E93;">'+b.region+'</div>';
    h+='</div>';
    if(!res.hasData)h+='<span style="font-size:11px;color:#8E8E93;">لم ترفع نتائج</span>';
    else if(!res.hasTarget)h+='<span style="font-size:11px;color:#8E8E93;">لا يوجد هدف</span>';
    else if(!res.salesAchieved)h+='<div style="text-align:center;"><div style="font-size:22px;">❌</div><div style="font-size:10px;color:#DC2626;font-weight:700;">لم يحقق التارقت ('+res.salesPct+'%)</div></div>';
    else h+='<div style="text-align:center;"><div style="font-size:28px;font-weight:900;color:'+bc+';">'+res.bonusPct+'%</div><div style="font-size:11px;color:'+bc+';">نسبة البونص'+(res.tier<1?' — يُصرف نصف المبلغ (المبيعات '+res.salesPct+'%)':'')+'</div></div>';
    h+='</div>';

    var sh=calcBonusShares({emp:curUser,branch:b,bid:bid},month,year);
    if(res.salesAchieved&&sh.sales)h+='<div style="background:#F0FDF4;border-radius:9px;padding:8px 10px;margin-bottom:8px;font-size:11px;line-height:1.8;">'+
      'المبيعات: <b>'+_sar(sh.sales)+'</b><br>نصيب الموظفين: <b>'+_sar(sh.empPool)+'</b>'+(sh.empCount?' — <b>'+_sar(sh.perEmp)+'</b> لكل موظف ('+sh.empCount+' موظف)':' <span style="color:#8E8E93;">(لم يُحدَّد عدد الموظفين)</span>')+
      '<br>نصيبك: <b style="color:#16A34A;">'+_sar(sh.primary)+'</b></div>';
    if(res.salesAchieved){
      h+='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">';
      h+=_bonusBandCell('متوسط الفاتورة',res.avgPts,100,'🧾');
      h+=_bonusBandCell('رضا العملاء',res.satisfactionPts,100,'⭐');
      h+=_bonusBandCell('جودة التحضير',res.servicePts,100,'✨');
      h+='</div>';
    }
    h+='</div>';
  });

  if(!branches.length)h='<div class="empty-st"><div style="font-size:40px;">🎁</div><div style="font-size:13px;margin-top:10px;">لا توجد فروع</div></div>';
  body.innerHTML=h;
}

// ── تفاصيل تقييمات جوجل ماب لفرع ──
function openBonusStars(bid,bname,month,year){
  var key=(bid||bname)+'_'+year+'_'+month;
  var d=_bonusData[key]||{};
  var stars=d.starsBreakdown||{};
  var gmapNeg=parseInt(d.gmapNeg)||0;
  var gmapPos=parseInt(d.gmapPos)||0;
  var total=[5,4,3,2,1].reduce(function(s,n){return s+(parseInt(stars[n])||0);},0);

  var html='<div class="shtitle">⭐ تقييمات جوجل ماب — '+bname+'</div>';
  html+='<div style="font-size:11px;color:#8E8E93;text-align:center;margin-bottom:12px;">'+_monthName(month)+' '+year+'</div>';

  // ملخص
  html+='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;">';
  html+='<div style="background:#F0FDF4;border-radius:10px;padding:10px;text-align:center;"><div style="font-size:20px;font-weight:800;color:#16A34A;">'+gmapPos+'</div><div style="font-size:10px;color:#16A34A;">إيجابي ≥4⭐</div></div>';
  html+='<div style="background:#FEF2F2;border-radius:10px;padding:10px;text-align:center;"><div style="font-size:20px;font-weight:800;color:#DC2626;">'+gmapNeg+'</div><div style="font-size:10px;color:#DC2626;">سلبي ≤3⭐</div></div>';
  html+='<div style="background:#F9F9FB;border-radius:10px;padding:10px;text-align:center;"><div style="font-size:20px;font-weight:800;color:#003B72;">'+(gmapPos+gmapNeg)+'</div><div style="font-size:10px;color:#636366;">الإجمالي</div></div>';
  html+='</div>';

  // توزيع النجوم (قراءة فقط إذا في بيانات)
  if(total>0){
    html+='<div style="background:#fff;border-radius:12px;border:1px solid #E5E5EA;padding:12px;margin-bottom:10px;">';
    html+='<div style="font-size:12px;font-weight:700;margin-bottom:10px;">توزيع النجوم</div>';
    [5,4,3,2,1].forEach(function(s){
      var cnt=parseInt(stars[s])||0;
      var pct=total>0?Math.round(cnt/total*100):0;
      var cl=s>=4?'#16A34A':s===3?'#D97706':'#DC2626';
      html+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:7px;">';
      html+='<div style="font-size:13px;font-weight:700;min-width:22px;color:'+cl+';">'+s+'⭐</div>';
      html+='<div style="flex:1;height:8px;background:#E5E5EA;border-radius:4px;overflow:hidden;">';
      html+='<div style="height:100%;width:'+pct+'%;background:'+cl+';border-radius:4px;"></div></div>';
      html+='<div style="font-size:12px;font-weight:700;color:'+cl+';min-width:28px;">'+cnt+'</div>';
      html+='<div style="font-size:10px;color:#8E8E93;min-width:32px;">'+pct+'%</div>';
      html+='</div>';
    });
    html+='</div>';
  }

  // إدخال يدوي
  html+='<div style="background:#F9F9FB;border-radius:10px;padding:10px;margin-bottom:4px;">';
  html+='<div style="font-size:11px;font-weight:700;color:#636366;margin-bottom:8px;">إدخال عدد كل نجمة</div>';
  html+='<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;">';
  [5,4,3,2,1].forEach(function(s){
    var cl=s>=4?'#16A34A':s===3?'#D97706':'#DC2626';
    html+='<div style="text-align:center;">';
    html+='<div style="font-size:11px;color:'+cl+';font-weight:700;margin-bottom:4px;">'+s+'⭐</div>';
    html+='<input id="st-'+s+'" type="number" min="0" value="'+(parseInt(stars[s])||0)+'" onchange="updateStarsSummary()" style="width:100%;border:1px solid #E5E5EA;border-radius:7px;padding:5px;font-size:12px;text-align:center;outline:none;"/>';
    html+='</div>';
  });
  html+='</div>';
  html+='<div id="stars-summary" style="font-size:10px;color:#8E8E93;margin-top:8px;text-align:center;"></div>';
  html+='</div>';

  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button>';
  html+='<button class="fok" id="fok" onclick="saveBonusStarsFromModal()">حفظ</button></div>';
  window._starsBid=bid; window._starsBname=bname; window._starsMonth=month; window._starsYear=year;
  showM(html);
  updateStarsSummary();
}

function updateStarsSummary(){
  var tot=0,pos=0,neg=0;
  [5,4,3,2,1].forEach(function(s){
    var v=parseInt((document.getElementById('st-'+s)||{value:0}).value)||0;
    tot+=v; if(s>=4)pos+=v; else neg+=v;
  });
  var el=document.getElementById('stars-summary');
  if(el)el.textContent='الإجمالي: '+tot+' · إيجابي: '+pos+' · سلبي: '+neg;
}

function saveBonusStarsFromModal(){
  saveBonusStars(window._starsBid,window._starsBname,window._starsMonth,window._starsYear);
}

async function saveBonusStars(bid,bname,month,year){
  var stars={}; var pos=0,neg=0;
  [5,4,3,2,1].forEach(function(s){
    var v=parseInt((document.getElementById('st-'+s)||{value:0}).value)||0;
    stars[s]=v; if(s>=4)pos+=v; else neg+=v;
  });
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  await _saveBonusData(bid,bname,month,year,{starsBreakdown:stars,gmapPos:pos,gmapNeg:neg});
  closeM();renderBonusResults();
}

// ── إدخال بيانات البونص — فرع واحد ──
function openBonusDataEntry(month,year){
  // فروع حققت الهدف فقط
  var qualified=[];
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      var res=calcBranchBonus(b,b.branchId||'',month,year);
      if(res.salesAchieved) qualified.push({branch:b,bid:b.branchId||b.name,emp:emp});
    });
  });

  if(!qualified.length){
    alert('لا توجد فروع حققت هدف المبيعات هذا الشهر');
    return;
  }

  // بناء قائمة فروع للاختيار
  var branchOpts=qualified.map(function(item){
    return '<option value="'+item.bid+'">'+item.branch.name+'</option>';
  }).join('');

  var html='<div class="shtitle">✏️ إدخال بيانات البونص</div>';
  html+='<label class="flbl">اختر الفرع</label>';
  html+='<select class="finp" id="bde-branch" onchange="loadBonusEntryData('+month+','+year+')">';
  html+='<option value="">— اختر فرع —</option>'+branchOpts;
  html+='</select>';
  html+='<div id="bde-form" style="margin-top:10px;"></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveBonusEntry('+month+','+year+')" disabled>حفظ</button></div>';

  window._bdeQualified=qualified;
  showM(html);
}

// أرقام قوقل ماب للفرع من شيت التعليقات (اقتراح، والمدير يعتمد)
async function bonusMapsHint(item,month,year){
  var box=document.getElementById('bde-maps');if(!box)return;
  try{
    if(!_appCfg.branchMap)await loadAppCfg(true);
    var imp=await _loadImport('reviews',year,month);
    if(!imp||!imp.rows||!imp.rows.length){box.innerHTML='';return;}
    var names=imp.rows.map(function(r){return r.name;});
    var saved=(_branchMap()[item.bid||item.branch.name]||{}).maps;
    var pick=saved&&names.indexOf(saved)>-1?saved:_matchExt(item.branch.name,names);
    window._bdeMaps={rows:imp.rows,item:item};
    var h='<div style="background:#EBF3FB;border-radius:9px;padding:10px;font-size:12px;">';
    h+='<div style="font-weight:700;color:#4285F4;margin-bottom:6px;">🗺️ من شيت تعليقات قوقل ماب</div>';
    h+='<select class="finp" id="bde-mapsel" onchange="bonusMapsShow()" style="margin-bottom:6px;font-size:12px;padding:6px;"><option value="">— اختر الفرع في قوقل ماب —</option>'+
      names.map(function(n){return '<option'+(n===pick?' selected':'')+'>'+n+'</option>';}).join('')+'</select>';
    h+='<div id="bde-mapsval"></div></div>';
    box.innerHTML=h;bonusMapsShow();
  }catch(e){box.innerHTML='';}
}
function bonusMapsShow(){
  var el=document.getElementById('bde-mapsval'),sel=document.getElementById('bde-mapsel');if(!el||!sel)return;
  var r=(window._bdeMaps.rows||[]).find(function(x){return x.name===sel.value;});
  if(!r){el.innerHTML='';return;}
  el.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span>شكاوى (3⭐ أو أقل): <b>'+(r.neg||0)+'</b> · إيجابية (4⭐ فأكثر): <b>'+(r.pos||0)+'</b></span>'+
    '<button onclick="bonusMapsUse()" style="flex:none;padding:6px 12px;background:#4285F4;color:#fff;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">استخدم الرقم</button></div>';
}
async function bonusMapsUse(){
  var sel=document.getElementById('bde-mapsel');var r=(window._bdeMaps.rows||[]).find(function(x){return x.name===sel.value;});if(!r)return;
  var inp=document.getElementById('bde-neg');if(inp){inp.value=r.neg||0;inp.dispatchEvent(new Event('input'));}
  var it=window._bdeMaps.item;
  try{await _saveBranchMap('maps',[{bid:it.bid,name:it.branch.name,ext:r.name}]);}catch(e){}
}

function loadBonusEntryData(month,year){
  var bid=(document.getElementById('bde-branch')||{value:''}).value;
  var form=document.getElementById('bde-form');
  var fok=document.getElementById('fok');
  if(!bid||!form){if(fok)fok.disabled=true;return;}

  var item=window._bdeQualified.find(function(x){return x.bid===bid;});
  if(!item){if(fok)fok.disabled=true;return;}

  var key=bid+'_'+year+'_'+month;
  var d=_bonusData[key]||{};
  var totalNeg=(parseInt(d.gmapNeg)||0)+(parseInt(d.excelNeg)||0);
  var totalPos=(parseInt(d.gmapPos)||0)+(parseInt(d.excelPos)||0);

  var html='<div id="bde-maps" style="margin-bottom:8px;"></div>';
  html+='<div style="background:#F9F9FB;border-radius:10px;padding:12px;">';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">';
  setTimeout(function(){bonusMapsHint(item,month,year);},0);

  // خانة 1: التقييمات السلبية
  html+='<div style="background:#FEF2F2;border-radius:9px;padding:10px;text-align:center;">';
  html+='<div style="font-size:11px;font-weight:700;color:#DC2626;margin-bottom:6px;">👎 تقييمات سلبية</div>';
  html+='<div style="font-size:10px;color:#636366;margin-bottom:6px;">كل تقييم سلبي يخصم 5 نقاط</div>';
  html+='<input id="bde-neg" type="number" min="0" max="100" value="'+totalNeg+'" style="width:100%;border:2px solid #FCA5A5;border-radius:8px;padding:10px;font-size:22px;font-weight:800;text-align:center;outline:none;color:#DC2626;background:#fff;"/>';
  html+='</div>';

  // خانة 2: شكاوى الخدمة والجودة
  html+='<div style="background:#FEF9EE;border-radius:9px;padding:10px;text-align:center;">';
  html+='<div style="font-size:11px;font-weight:700;color:#D97706;margin-bottom:6px;">⚠️ شكاوى الخدمة والجودة</div>';
  html+='<div style="font-size:10px;color:#636366;margin-bottom:6px;">جودة التحضير والخدمة (كل شكوى −5)</div>';
  html+='<input id="bde-srv" type="number" min="0" max="100" value="'+(parseInt(d.excelNeg)||0)+'" style="width:100%;border:2px solid #FCD34D;border-radius:8px;padding:10px;font-size:22px;font-weight:800;text-align:center;outline:none;color:#D97706;background:#fff;"/>';
  html+='</div>';
  html+='</div>';

  // معاينة النتيجة
  html+='<div id="bde-preview" style="margin-top:10px;background:#fff;border-radius:8px;padding:10px;text-align:center;border:1px solid #E5E5EA;">';
  html+='<div style="font-size:11px;color:#8E8E93;margin-bottom:4px;">معاينة التأثير</div>';
  html+='<div style="font-size:13px;color:#636366;">اكتب الأرقام لترى النتيجة</div>';
  html+='</div>';
  html+='</div>';

  form.innerHTML=html;
  if(fok)fok.disabled=false;

  // ربط معاينة مباشرة
  ['bde-neg','bde-srv'].forEach(function(id){
    var el=document.getElementById(id);
    if(el)el.addEventListener('input',function(){updateBonusEntryPreview(month,year);});
  });
  updateBonusEntryPreview(month,year);
}

function updateBonusEntryPreview(month,year){
  var bid=(document.getElementById('bde-branch')||{value:''}).value;
  var neg=parseInt((document.getElementById('bde-neg')||{value:0}).value)||0;
  var srv=parseInt((document.getElementById('bde-srv')||{value:0}).value)||0;
  var prev=document.getElementById('bde-preview');if(!prev)return;

  var item=window._bdeQualified&&window._bdeQualified.find(function(x){return x.bid===bid;});
  if(!item){prev.innerHTML='';return;}

  // احسب النتيجة المؤقتة
  var satisfPts=Math.max(0,100-neg*5); // كل تقييم سلبي −5
  var srvPts=Math.max(0,100-srv*5);   // كل شكوى خدمة −5
  var res=calcBranchBonus(item.branch,item.bid,month,year);
  var total=res.avgPts+satisfPts+srvPts;
  var pct=Math.min(100,Math.round(total/3));
  var c2=pct>=80?'#16A34A':pct>=50?'#D97706':'#DC2626';

  prev.innerHTML='<div style="font-size:10px;color:#8E8E93;margin-bottom:4px;">معاينة</div>'+
    '<div style="display:flex;justify-content:center;gap:12px;font-size:11px;color:#636366;">'+
    '<span>متوسط الفاتورة: '+res.avgPts+'</span>'+
    '<span>رضا: '+satisfPts+'</span>'+
    '<span>خدمة: '+srvPts+'</span></div>'+
    '<div style="font-size:22px;font-weight:900;color:'+c2+';margin-top:4px;">'+pct+'% بونص</div>';
}

async function saveBonusEntry(month,year){
  var bid=(document.getElementById('bde-branch')||{value:''}).value;
  if(!bid){alert('اختر فرعاً');return;}
  var item=window._bdeQualified&&window._bdeQualified.find(function(x){return x.bid===bid;});
  if(!item)return;
  var neg=parseInt((document.getElementById('bde-neg')||{value:0}).value)||0;
  var srv=parseInt((document.getElementById('bde-srv')||{value:0}).value)||0;
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  await _saveBonusData(item.bid,item.branch.name,month,year,{
    gmapNeg:neg, gmapPos:0, excelNeg:srv, excelPos:0
  });
  closeM();
  renderBonusResults();
  alert('✓ تم حفظ بيانات '+item.branch.name);
}

// ══════════════════════════════════════════════════════════
// نظام Google Drive — أرشيف التقارير الشهرية
// ══════════════════════════════════════════════════════════
var GDRIVE_CLIENT_ID='162968813451-oommcoeh4r14jcnqrml2u9eat7k9lhf8.apps.googleusercontent.com';
var GDRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
var GDRIVE_ROOT='18GoLCBxu82zpYeBKOJ0cFtMmUhsud8ol'; // مجلد رشف على Drive
var _gToken=null;
