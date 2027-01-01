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
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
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
// نِسب البونص وخصم الملاحظة من الإعدادات ← القوائم ← المبالغ (amt في js/lists.js)، بقيمة الشهر المحسوب
function _sar(n){return (Math.round((n||0)*100)/100).toLocaleString(RS_LOC,{minimumFractionDigits:0,maximumFractionDigits:2})+' ر.س';}
// الفروع الأساسية فقط (بدون نسخ «زيارات فقط» المكررة وبدون مدير الجودة)
function _bonusBranchList(){
  var out=[];
  supEmps().forEach(function(emp){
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
  var pool=base*amt('bonusEmp',year,month);
  return{res:res,sales:sales,empCount:n,empPool:pool,perEmp:n?pool/n:0,
    primary:base*amt('bonusSup',year,month),oversight:ov?base*amt('bonusOps',year,month):0,ovEmp:ov};
}
// جدول الحاسبة (للأدمن فقط)
function bonusCalculatorHtml(list,month,year){
  var th='padding:6px 5px;font-size:12px;color:#636366;font-weight:700;white-space:nowrap;border-bottom:1px solid #E5E5EA;';
  var td='padding:6px 5px;font-size:12px;white-space:nowrap;border-bottom:1px solid #F2F2F7;';
  var tot={};function add(e,k,v){if(!e||!v)return;(tot[e.id]=tot[e.id]||{name:e.name,primary:0,oversight:0})[k]+=v;}
  var sumEmp=0;
  var h='<div class="bg-surface r-13 bd-1_5-solid-brand p-13 mt-14">';
  h+='<div class="d-flex jc-space-between ai-center mb-4"><div class="fs-14 fw-800">'+ic('calculator')+'حاسبة توزيع البونص</div>'+
    '<button onclick="exportBonusCalcPDF('+month+','+year+')" class="p-7-12 bg-dc2626 c-fff bd-none r-8 fs-12 fw-700 cur-pointer">'+ic('file')+'PDF</button></div>';
  h+='<div class="fs-10 c-text-3 mb-10 lh-1_7">لكل 1000 ريال من مبيعات الفرع × نسبة بونص الفرع: الموظفون '+amt('bonusEmp',year,month)+' ر.س (تُقسم بالتساوي)، المشرف '+amt('bonusSup',year,month)+' ر.س، مدير التشغيل '+amt('bonusOps',year,month)+' ر.س. يُدخل عدد موظفي كل فرع، وعدد ملاحظات كل مشرف خلال الشهر (كل ملاحظة تخصم '+amt('noteDeduct',year,month)+' ر.س من نصيبه).</div>';
  h+='<div class="ofx-auto"><table class="w-100p bc-collapse ta-center"><tr>'+
    ['الفرع','المبيعات','البونص','الموظفون','نصيب الموظفين','للموظف','المشرف','مدير التشغيل'].map(function(x){return '<th style="'+th+'">'+x+'</th>';}).join('')+'</tr>';
  var shown=0,inc=[];
  list.forEach(function(item){
    var sh=calcBonusShares(item,month,year),r=sh.res;
    var on=r.salesAchieved&&sh.sales>0;
    if(!on)return; // الجدول للفروع المستحقة فقط
    if(r.incomplete){inc.push(item.branch.name+' ('+r.need.join('، ')+')');return;}
    shown++;
    add(item.emp,'primary',sh.primary);add(sh.ovEmp,'oversight',sh.oversight);sumEmp+=sh.empPool;
    h+='<tr style="'+(on?'':'opacity:.5;')+'"><td style="'+td+'text-align:right;font-weight:700;">'+item.branch.name+'<div class="fs-9 c-text-3 fw-500">'+item.emp.name+(sh.ovEmp?' · مدير التشغيل: '+sh.ovEmp.name:'')+'</div></td>'+
      '<td style="'+td+'">'+(sh.sales?_fmtNum(sh.sales):'—')+'</td>'+
      '<td style="'+td+'color:'+(r.tier===1?'#16A34A':r.tier?'#D97706':'#DC2626')+';font-weight:700;">'+r.bonusPct+'%'+(r.tier===0.5?'<div class="fs-9">× نصف المبلغ</div>':'')+'</td>'+
      '<td style="'+td+'"><input type="number" min="0" value="'+(sh.empCount||'')+'" data-bid="'+item.bid+'" data-bname="'+item.branch.name+'" onchange="saveBonusEmpCount(this,'+month+','+year+')" class="w-48 p-4 bd-1-solid-c6d7eb r-6 ta-center fs-12"/></td>'+
      '<td style="'+td+'font-weight:700;">'+(on?_sar(sh.empPool):'—')+'</td>'+
      '<td style="'+td+'color:#16A34A;font-weight:700;">'+(on&&sh.empCount?_sar(sh.perEmp):'—')+'</td>'+
      '<td style="'+td+'">'+(on?_sar(sh.primary):'—')+'</td>'+
      '<td style="'+td+'">'+(on&&sh.ovEmp?_sar(sh.oversight):'—')+'</td></tr>';
  });
  h+='</table></div>';
  if(!shown&&!inc.length)h+='<div class="fs-12 c-text-3 ta-center p-12">لا توجد فروع مستحقة للبونص هذا الشهر</div>';
  if(inc.length)h+=UI.note('غير مكتمل، ولم يُحسب له مبلغ حتى تُكتب البيانات الناقصة: '+inc.map(esc).join('، '),'warn','alert');
  h+='<div class="fs-12 fw-700 m-12-0-6">نصيب المشرفين</div>';
  var ids=Object.keys(tot);
  if(!ids.length)h+='<div class="fs-11 c-text-3">لا يوجد استحقاق هذا الشهر</div>';
  ids.forEach(function(id){var t=tot[id],nt=_supNet(id,t.primary+t.oversight,month,year);
    h+='<div class="bg-brand-tint r-9 p-9-11 mb-8 fs-12">'+
      '<div class="d-flex ai-center gap-8 mb-7"><span class="fs-11 c-text-2">ملاحظات '+t.name+' هذا الشهر</span>'+
      '<input type="number" min="0" value="'+(_supNotesManual(id,month,year)||'')+'" placeholder="0" data-eid="'+id+'" data-ename="'+t.name+'" onchange="saveSupNotes(this,'+month+','+year+')" class="w-52 p-4 bd-1-solid-bad r-6 ta-center fs-12"/>'+
      (_supNotesVisits(id,month,year)?'<span class="fs-11 c-text-2">+ '+_supNotesVisits(id,month,year)+' من الزيارات</span>':'')+
      (nt.deduction?'<span class="fs-11 c-bad fw-700">−'+_sar(nt.deduction)+'</span>':'')+'</div>'+
      '<div class="d-flex jc-space-between ai-center"><b>'+t.name+'</b><span class="fs-10 c-text-2">فروعه '+_sar(t.primary)+(t.oversight?' + مدير التشغيل '+_sar(t.oversight):'')+(nt.deduction?' − ملاحظات '+_sar(nt.deduction):'')+'</span><b class="c-ok">'+_sar(nt.net)+'</b></div></div>';
  });
  h+='<div class="d-flex jc-space-between fs-12 p-6-2"><span>إجمالي نصيب الموظفين</span><b>'+_sar(sumEmp)+'</b></div>';
  return h+'</div>';
}
// ملاحظات المشرف في الشهر (تُحفظ في bonusData بمفتاح sup_<id>)
function _supNotesManual(empId,month,year){var d=_bonusData['sup_'+empId+'_'+year+'_'+month];return d?Math.max(0,parseInt(d.supNotes)||0):0;}
// الخصومات المطبّقة من «ملاحظات المشرف» (زيارات المدير)
function _supNotesVisits(empId,month,year){var d=_bonusData['sup_'+empId+'_'+year+'_'+month];return d?Math.max(0,parseInt(d.visitNotes)||0):0;}
function _supNotes(empId,month,year){return _supNotesManual(empId,month,year)+_supNotesVisits(empId,month,year);}
function _supNet(empId,gross,month,year){var n=_supNotes(empId,month,year),ded=Math.min(gross,n*amt('noteDeduct',year,month));return{notes:n,deduction:ded,net:gross-ded};}
async function saveSupNotes(el,month,year){
  var n=Math.max(0,parseInt(el.value)||0);el.disabled=true;
  await _saveBonusData('sup_'+el.getAttribute('data-eid'),el.getAttribute('data-ename'),month,year,{supNotes:n,supId:el.getAttribute('data-eid')});
  renderBonusResults();
}
// تصدير الحاسبة PDF (نافذة طباعة → حفظ كـ PDF)
function exportBonusCalcPDF(month,year){
  var rows='',tot={},sumEmp=0,inc=[];
  function add(e,k,v){if(!e||!v)return;(tot[e.id]=tot[e.id]||{name:e.name,primary:0,oversight:0})[k]+=v;}
  _bonusBranchList().forEach(function(item){
    var sh=calcBonusShares(item,month,year),r=sh.res;
    if(!(r.salesAchieved&&sh.sales>0))return;
    if(r.incomplete){inc.push(item.branch.name+' ('+r.need.join('، ')+')');return;}
    add(item.emp,'primary',sh.primary);add(sh.ovEmp,'oversight',sh.oversight);sumEmp+=sh.empPool;
    rows+='<tr><td class="ta-right"><b>'+esc(item.branch.name)+'</b><br><small>'+esc(item.emp.name)+(sh.ovEmp?' · مدير التشغيل: '+esc(sh.ovEmp.name):'')+'</small></td>'+
      '<td>'+_fmtNum(sh.sales)+'</td><td>'+r.bonusPct+'%'+(r.tier===0.5?'<br><small>× نصف المبلغ</small>':'')+'</td><td>'+(sh.empCount||'—')+'</td>'+
      '<td><b>'+_sar(sh.empPool)+'</b></td>'+
      '<td>'+(sh.empCount?_sar(sh.perEmp):'—')+'</td><td>'+_sar(sh.primary)+'</td><td>'+(sh.ovEmp?_sar(sh.oversight):'—')+'</td></tr>';
  });
  var sups='';Object.keys(tot).forEach(function(id){var t=tot[id],nt=_supNet(id,t.primary+t.oversight,month,year);sups+='<tr><td class="ta-right"><b>'+esc(t.name)+'</b></td><td>'+_sar(t.primary)+'</td><td>'+(t.oversight?_sar(t.oversight):'—')+'</td><td>'+(nt.notes||0)+(nt.deduction?'<br><small class="c-bad">−'+_sar(nt.deduction)+'</small>':'')+'</td><td><b>'+_sar(nt.net)+'</b></td></tr>';});
  var html='<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>حاسبة البونص — '+_monthName(month)+' '+year+'</title>'+
    '<style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#1C1C1E;}h1{font-size:20px;margin:0 0 4px;}p{color:#636366;font-size:12px;margin:0 0 14px;}'+
    'table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px;}th{background:#003B72;color:#fff;padding:7px 5px;}td{border-bottom:1px solid #E5E5EA;padding:7px 5px;text-align:center;}small{color:#8E8E93;}'+
    'h2{font-size:15px;margin:10px 0 6px;}.tot{font-size:13px;}@media print{body{padding:8px;}}</style></head><body>'+
    '<h1>'+ic('calculator')+'حاسبة توزيع البونص — '+_monthName(month)+' '+year+'</h1>'+
    '<p>لكل 1000 ريال من المبيعات × نسبة بونص الفرع: الموظفون '+amt('bonusEmp',year,month)+' ر.س، المشرف '+amt('bonusSup',year,month)+' ر.س، مدير التشغيل '+amt('bonusOps',year,month)+' ر.س. فروع 95%–99.99% يُصرف لها نصف المبلغ. كل ملاحظة على المشرف خلال الشهر تخصم '+amt('noteDeduct',year,month)+' ر.س من نصيبه.</p>'+
    (rows?'<table><tr><th>الفرع</th><th>المبيعات</th><th>البونص</th><th>الموظفون</th><th>نصيب الموظفين</th><th>للموظف</th><th>المشرف</th><th>مدير التشغيل</th></tr>'+rows+'</table>':inc.length?'':'<p>لا توجد فروع مستحقة للبونص هذا الشهر.</p>')+
    (inc.length?'<p><b>غير مكتمل، ولم يُحسب له مبلغ:</b> '+inc.map(esc).join('، ')+'</p>':'')+
    '<h2>نصيب المشرفين</h2><table><tr><th>المشرف</th><th>من فروعه</th><th>مدير التشغيل</th><th>الملاحظات</th><th>الصافي</th></tr>'+(sups||'<tr><td colspan="5">—</td></tr>')+'</table>'+
    '<div class="tot">إجمالي نصيب الموظفين: <b>'+_sar(sumEmp)+'</b></div>'+
    '<p class="mt-16">تاريخ الإصدار: '+new Date().toLocaleString(RS_LOC)+'</p></body></html>';
  var w=window.open('','_blank');if(!w){alert('يجب السماح بالنوافذ المنبثقة');return;}
  w.document.write(html);w.document.close();setTimeout(function(){w.print();},400);
}
async function saveBonusEmpCount(el,month,year){
  var n=Math.max(0,parseInt(el.value)||0);el.disabled=true;
  await _saveBonusData(el.getAttribute('data-bid'),el.getAttribute('data-bname'),month,year,{empCount:n});
  renderBonusResults();
}
// ما يراه المشرف: استحقاقه من فروعه ومن فروع مدير التشغيل
function supBonusEntitlementHtml(emp,month,year){
  var mine=0,ov=0,ovRows='',inc=0;
  _bonusBranchList().forEach(function(item){
    var sh=calcBonusShares(item,month,year);if(!sh.res.salesAchieved||!sh.sales)return;
    if(sh.res.incomplete){if(item.emp.id===emp.id||(sh.ovEmp&&sh.ovEmp.id===emp.id))inc++;return;}
    if(item.emp.id===emp.id)mine+=sh.primary;
    else if(sh.ovEmp&&sh.ovEmp.id===emp.id){ov+=sh.oversight;ovRows+='<div class="d-flex jc-space-between fs-11 p-3-0"><span>'+ic('eye')+item.branch.name+' ('+sh.res.bonusPct+'%)</span><b>'+_sar(sh.oversight)+'</b></div>';}
  });
  var nt=_supNet(emp.id,mine+ov,month,year);
  var h='<div class="bg-ink c-fff r-13 p-13 mb-12">'+
    '<div class="fs-12 c-text-3">استحقاقك من البونص هذا الشهر</div><div class="fs-26 fw-900 c-ok">'+_sar(nt.net)+'</div>'+
    '<div class="fs-11 c-text-3">من فروعك '+_sar(mine)+(ov?' · مدير التشغيل '+_sar(ov):'')+(nt.notes?' · <span class="c-bad">'+arC(nt.notes,'ملاحظة')+' −'+_sar(nt.deduction)+'</span>':'')+'</div>';
  if(inc)h+='<div class="fs-11 mt-4" style="color:#FF9F0A">لم يُحسب بعد: '+arC(inc,'فرع')+' بانتظار إدخال البيانات</div>';
  if(ovRows)h+='<div class="mt-8 bdt-1-solid-2c2c2e pt-6">'+ovRows+'</div>';
  return h+'</div>';
}

// رقم مكتوب فعلاً (والصفر رقم)
function _bonusHas(v){return v!==undefined&&v!==null&&v!=='';}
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
  // اللي ما انكتب غير الصفر: بدون رقم لقوقل وشكاوى الخدمة البونص «غير مكتمل»، وما ينحسب له مبلغ حتى ينكتبان (والصفر ينكتب صراحة)
  var need=[];if(!_bonusHas(data.gmapNeg))need.push('تقييمات قوقل');if(!_bonusHas(data.excelNeg))need.push('شكاوى الخدمة');
  var satisfactionPts=_bonusHas(data.gmapNeg)?Math.max(0,100-gmapNeg*5):0;
  var gmapPos=0; var excelPos=0; var totalPos=0; var netNeg=gmapNeg;

  // بند 4: الخدمة وجودة التحضير — إدخال يدوي (100 نقطة)
  var servicePts=_bonusHas(data.excelNeg)?Math.max(0,100-excelNeg*5):0;
  var incomplete=salesAchieved&&need.length>0;

  var totalPts=salesAchieved?avgPts+satisfactionPts+servicePts:0;
  // النسبة تُحسب عادي، ونصف البونص (95%–99.99%) يُطبَّق على المبلغ النهائي في الحاسبة
  var bonusPctFull=salesAchieved&&!incomplete?Math.min(100,Math.round(totalPts/3)):0;
  var bonusPct=bonusPctFull;

  return{
    incomplete:incomplete,need:need,
    salesAchieved:salesAchieved,hasTarget:hasTarget,hasData:hasData,tier:tier,salesPct:Math.round(salesPct*10)/10,bonusPctFull:bonusPctFull,
    actualSales:actualSales,targetSales:targetSales,
    actualAvg:actualAvg,targetAvg:targetAvg,prevAvg:prevAvg,
    avgPts:avgPts,satisfactionPts:satisfactionPts,servicePts:servicePts,
    totalPts:totalPts,bonusPct:bonusPct,
    gmapNeg:gmapNeg,gmapPos:gmapPos,excelNeg:excelNeg,excelPos:excelPos,
    totalNeg:totalNeg,totalPos:totalPos,netNeg:netNeg
  };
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
  h+='<div class="d-flex gap-8 mb-10 ai-center">';
  h+='<select id="bn-month" onchange="renderBonusResults()" class="flex-1 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+monthOpts+'</select>';
  h+='<select id="bn-year" onchange="renderBonusResults()" class="w-80 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+yearOpts+'</select>';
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
    body.innerHTML='<div class="ta-center p-30 c-text-3"><div class="fs-40">'+ic('bonus',0,1)+'</div><div class="fs-13 mt-10">جارٍ تحميل الفروع...</div></div>';
    setTimeout(function(){if(emps.length)renderBonusResults();else fbGet('employees').then(function(r){emps=r;renderBonusResults();});},1000);
    return;
  }

  // فروع حققت التارقت فقط للأقسام
  var qualified=allBranches.filter(function(item){
    return calcBranchBonus(item.branch,item.bid,month,year).salesAchieved;
  });

  var h='';
  // ── ملخص ──
  h+='<div class="d-grid cols-1fr-1fr gap-8 mb-10">';
  h+='<div class="bg-ok-soft r-10 p-10 ta-center"><div class="fs-22 fw-800 c-ok">'+qualified.length+'</div><div class="fs-10 c-ok">✓ مستحق (95% فأكثر)</div></div>';
  h+='<div class="bg-bad-soft r-10 p-10 ta-center"><div class="fs-22 fw-800 c-bad">'+(allBranches.length-qualified.length)+'</div><div class="fs-10 c-bad">✗ غير مستحق</div></div>';
  h+='</div>';
  h+='<div class="d-grid cols-1fr-auto gap-8 mb-14">';
  h+='<button onclick="openBonusDataEntry('+month+','+year+')" class="p-11 bg-ink c-fff bd-none r-10 fs-13 fw-700 cur-pointer">'+ic('edit')+'إدخال بيانات الفروع</button>';
  h+='<button onclick="exportBonusExcel('+month+','+year+')" class="p-11-14 bg-16a34a c-fff bd-none r-10 fs-13 cur-pointer" title="تصدير Excel">'+ic('chart',0,1)+'</button>';
  h+='</div>';

  // ══ 3 مربعات الأقسام ══
  h+='<div class="d-grid cols-repeat-3-1fr gap-8 mb-16">';
  h+='<div onclick="toggleBonusSec(this)" id="btn-s1" class="bg-navy c-fff r-12 p-13-10 ta-center cur-pointer"><div class="fs-24 mb-5">'+ic('income',0,1)+'</div><div class="fs-12 fw-700">متوسط الفاتورة</div><div class="fs-9 op-_8 mt-2">50+50 نقطة</div><div id="arr-s1" class="mt-6 fs-10 op-_7">▼ عرض</div></div>';
  h+='<div onclick="toggleBonusSec(this)" id="btn-s2" class="bg-4285f4 c-fff r-12 p-13-10 ta-center cur-pointer"><div class="fs-24 mb-5">'+ic('visits',0,1)+'</div><div class="fs-12 fw-700">رضا العملاء</div><div class="fs-9 op-_8 mt-2">قوقل ماب</div><div id="arr-s2" class="mt-6 fs-10 op-_7">▼ عرض</div></div>';
  h+='<div onclick="toggleBonusSec(this)" id="btn-s3" class="bg-16a34a c-fff r-12 p-13-10 ta-center cur-pointer"><div class="fs-24 mb-5">'+ic('sparkles',0,1)+'</div><div class="fs-12 fw-700">الخدمة والتحضير</div><div class="fs-9 op-_8 mt-2">إدخال يدوي</div><div id="arr-s3" class="mt-6 fs-10 op-_7">▼ عرض</div></div>';
  h+="</div>";

  h+='</div>';

  // ══ محتوى القسم الأول ══
  h+='<div id="sec-s1" class="mb-14" style="display:none">';
  h+='<div class="fs-12 fw-700 c-brand mb-8">'+ic('income')+'هدف متوسط الفاتورة</div>';
  if(!qualified.length){h+='<div class="fs-12 c-text-3 ta-center p-12">لا توجد فروع حققت هدف المبيعات</div>';}
  qualified.forEach(function(item){
    var res=calcBranchBonus(item.branch,item.bid,month,year);
    var c2=res.avgPts>=80?'#16A34A':res.avgPts>=50?'#D97706':'#DC2626';
    var prevOk=res.prevAvg!==null&&res.actualAvg!==null&&res.actualAvg>=res.prevAvg+0.5;
    var tgtOk=res.actualAvg!==null&&res.targetAvg>0&&res.actualAvg>=res.targetAvg;
    h+='<div class="bg-surface r-10 bd-1-solid-border p-11 mb-7">';
    h+='<div class="d-flex ai-center jc-space-between mb-7">';
    h+='<div><div class="fs-13 fw-700">'+item.branch.name+'</div>';
    h+='<div class="fs-10 c-text-3">'+item.emp.name+'</div></div>';
    h+='<div style="font-size:20px;font-weight:900;color:'+c2+';">'+res.avgPts+'<span class="fs-11">/100</span></div></div>';
    h+='<div class="d-grid cols-1fr-1fr gap-6">';
    h+='<div style="background:'+(prevOk?'#F0FDF4':'#FEF2F2')+';border-radius:7px;padding:7px;">';
    h+='<div class="fs-9 c-text-2">تجاوز الشهر الماضي</div>';
    h+='<div style="font-size:12px;font-weight:700;color:'+(prevOk?'#16A34A':'#DC2626')+';">'+(prevOk?'✓ +50':'✗ 0')+'</div>';
    if(res.prevAvg!==null)h+='<div class="fs-9 c-text-3">'+_fmtNum(res.prevAvg)+' ← '+_fmtNum(res.actualAvg)+'</div>';
    h+='</div>';
    h+='<div style="background:'+(tgtOk?'#F0FDF4':'#FEF2F2')+';border-radius:7px;padding:7px;">';
    h+='<div class="fs-9 c-text-2">تحقيق الهدف</div>';
    h+='<div style="font-size:12px;font-weight:700;color:'+(tgtOk?'#16A34A':'#DC2626')+';">'+(tgtOk?'✓ +50':'✗ 0')+'</div>';
    if(res.targetAvg>0)h+='<div class="fs-9 c-text-3">هدف: '+_fmtNum(res.targetAvg)+'</div>';
    h+='</div></div></div>';
  });
  h+='</div>';

  // ══ محتوى القسم الثاني ══
  h+='<div id="sec-s2" class="mb-14" style="display:none">';
  h+='<div class="fs-12 fw-700 c-4285f4 mb-8">'+ic('visits')+'رضا العملاء — قوقل ماب</div>';
  if(!qualified.length){h+='<div class="fs-12 c-text-3 ta-center p-12">لا توجد فروع حققت هدف المبيعات</div>';}
  qualified.forEach(function(item){
    var res=calcBranchBonus(item.branch,item.bid,month,year);
    var c2=res.satisfactionPts>=80?'#16A34A':res.satisfactionPts>=50?'#D97706':'#DC2626';
    var key=(item.bid||item.branch.name)+'_'+year+'_'+month;
    var d=_bonusData[key]||{};
    h+='<div class="bg-surface r-10 bd-1-solid-border p-11 mb-7">';
    h+='<div class="d-flex ai-center jc-space-between mb-7">';
    h+='<div><div class="fs-13 fw-700">'+item.branch.name+'</div>';
    h+='<div class="fs-10 c-text-3">'+item.emp.name+'</div></div>';
    h+='<div style="font-size:20px;font-weight:900;color:'+c2+';">'+res.satisfactionPts+'<span class="fs-11">/100</span></div></div>';
    h+='<div class="h-5 bg-border r-3 of-hidden mb-7">';
    h+='<div style="height:100%;width:'+res.satisfactionPts+'%;background:'+c2+';border-radius:3px;"></div></div>';
    h+='<div class="d-flex gap-5 wrap-wrap fs-10">';
    h+='<span class="bg-bad-soft c-bad p-3-7 r-5">سلبي: '+res.gmapNeg+'</span>';
    h+='<span class="bg-ok-soft c-ok p-3-7 r-5">إيجابي: '+res.gmapPos+'</span>';
    if(res.netNeg>0)h+='<span class="bg-bad-soft c-bad p-3-7 r-5">خصم: −'+(res.netNeg*5)+'</span>';
    if(!_bonusHas(d.gmapNeg))h+='<span class="bg-warn-soft c-warn p-3-7 r-5">'+ic('alert')+'لم تُكتب تقييمات قوقل بعد</span>';
    h+='</div></div>';
  });
  h+='</div>';

  // ══ محتوى القسم الثالث ══
  h+='<div id="sec-s3" class="mb-14" style="display:none">';
  h+='<div class="fs-12 fw-700 c-ok mb-8">'+ic('sparkles')+'الخدمة وجودة التحضير</div>';
  if(!qualified.length){h+='<div class="fs-12 c-text-3 ta-center p-12">لا توجد فروع حققت هدف المبيعات</div>';}
  qualified.forEach(function(item){
    var res=calcBranchBonus(item.branch,item.bid,month,year);
    var key=(item.bid||item.branch.name)+'_'+year+'_'+month;
    var d=_bonusData[key]||{};
    var excelNeg=parseInt(d.excelNeg)||0;
    var excelPos=parseInt(d.excelPos)||0;
    var pts=res.servicePts;
    var c2=pts>=80?'#16A34A':pts>=50?'#D97706':'#DC2626';
    h+='<div class="bg-surface r-10 bd-1-solid-border p-11 mb-7">';
    h+='<div class="d-flex ai-center jc-space-between mb-7">';
    h+='<div><div class="fs-13 fw-700">'+item.branch.name+'</div>';
    h+='<div class="fs-10 c-text-3">'+item.emp.name+'</div></div>';
    h+='<div style="font-size:20px;font-weight:900;color:'+c2+';">'+pts+'<span class="fs-11">/100</span></div></div>';
    h+='<div class="h-5 bg-border r-3 of-hidden mb-7">';
    h+='<div style="height:100%;width:'+pts+'%;background:'+c2+';border-radius:3px;"></div></div>';
    h+='<div class="d-flex gap-5 wrap-wrap fs-10">';
    h+='<span class="bg-bad-soft c-bad p-3-7 r-5">شكاوى: '+excelNeg+' (−'+(excelNeg*5)+')</span>';
    h+='<span class="bg-ok-soft c-ok p-3-7 r-5">إيجابي: '+excelPos+'</span>';
    if(!_bonusHas(d.excelNeg))h+='<span class="bg-warn-soft c-warn p-3-7 r-5">'+ic('alert')+'لم تُكتب شكاوى الخدمة بعد</span>';
    h+='</div></div>';
  });
  h+='</div>';

  // ══ النتيجة النهائية ══
  h+='<div class="bg-ink r-12 p-13">';
  h+='<div class="fs-13 fw-700 c-fff mb-10">'+ic('bonus')+'النتيجة النهائية</div>';
  if(!qualified.length){
    h+='<div class="fs-12 ta-center p-8" style="color:#DCE6F2">لا توجد فروع حققت هدف المبيعات هذا الشهر</div>';
  } else {
    qualified.forEach(function(item){
      var res=calcBranchBonus(item.branch,item.bid,month,year);
      var s3=res.servicePts,total=res.avgPts+res.satisfactionPts+s3;
      var pct=res.bonusPct;
      var c2=pct>=80?'#34C759':pct>=50?'#FF9F0A':'#FF453A';
      h+='<div class="d-flex ai-center jc-space-between p-8-0 bdb-1-solid-2c2c2e">';
      h+='<div class="fs-12 fw-600 c-fff">'+item.branch.name+'<div style="font-size:12px;font-weight:500;color:'+(res.tier<1?'#FF9F0A':'#8E8E93')+';">المبيعات '+res.salesPct+'%'+(res.tier<1?' — يُصرف نصف المبلغ':'')+'</div></div>';
      h+='<div class="d-flex ai-center gap-8">';
      if(res.incomplete){h+='<span class="fs-12 fw-700" style="color:#FF9F0A">غير مكتمل<div class="fs-10">ينقص: '+res.need.join('، ')+'</div></span></div></div>';return;}
      h+='<span class="fs-10 c-text-2">'+res.avgPts+'+'+res.satisfactionPts+'+'+s3+'='+total+'</span>';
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
  return '<div class="bg-surface r-9 p-9 ta-center">'+
    '<div class="fs-14">'+icon+'</div>'+
    '<div class="fs-11 c-text-2 m-2-0">'+label+'</div>'+
    '<div style="font-size:15px;font-weight:800;color:'+c+';">'+pts+'/'+max+'</div>'+
    '<div class="h-4 bg-border r-2 of-hidden mt-4">'+
    '<div style="height:100%;width:'+pct+'%;background:'+c+';border-radius:2px;"></div></div></div>';
}

// ── بيانات يدوية ──

async function _saveBonusData(bid,bname,month,year,updates){
  var key=(bid||bname)+'_'+year+'_'+month;
  var existing=_bonusData[key];
  var merged=Object.assign({},existing||{branchId:bid,branchName:bname,month:month,year:year},updates);
  var exId=existing&&(existing._docId||existing.id);
  if(exId){
    await fbUp('bonusData',exId,updates);_bonusData[key]=merged; // بعد نجاح الحفظ فقط
  } else {
    var res=await fbAdd('bonusData',merged);
    merged._docId=res&&res.name?res.name.split('/').pop():'';
    _bonusData[key]=merged;
  }
}

// ══ صفحة البونص للمشرف ══
async function initSupBonusPage(body){
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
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

  var h='<div class="d-flex gap-8 mb-14 ai-center">';
  h+='<select id="sb-month" onchange="renderSupBonusResults()" class="flex-1 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+monthOpts+'</select>';
  h+='<select id="sb-year" onchange="renderSupBonusResults()" class="w-80 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+yearOpts+'</select>';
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
    h+='<div><div class="fs-14 fw-700">'+b.name+'</div>';
    if(b.region)h+='<div class="fs-10 c-text-3">'+b.region+'</div>';
    h+='</div>';
    if(!res.hasData)h+='<span class="fs-11 c-text-3">لم تُرفع نتائج</span>';
    else if(!res.hasTarget)h+='<span class="fs-11 c-text-3">لا يوجد هدف</span>';
    else if(!res.salesAchieved)h+='<div class="ta-center"><div class="fs-22">'+ic('x',0,1)+'</div><div class="fs-10 c-bad fw-700">لم يحقق الهدف ('+res.salesPct+'%)</div></div>';
    else if(res.incomplete)h+='<div class="ta-center c-warn"><div class="fs-14 fw-800">غير مكتمل</div><div class="fs-11">ينقص: '+res.need.join('، ')+'</div></div>';
    else h+='<div class="ta-center"><div style="font-size:28px;font-weight:900;color:'+bc+';">'+res.bonusPct+'%</div><div style="font-size:12px;color:'+bc+';">نسبة البونص'+(res.tier<1?' — يُصرف نصف المبلغ (المبيعات '+res.salesPct+'%)':'')+'</div></div>';
    h+='</div>';

    var sh=calcBonusShares({emp:curUser,branch:b,bid:bid},month,year);
    if(res.salesAchieved&&!res.incomplete&&sh.sales)h+='<div class="bg-ok-soft r-9 p-8-10 mb-8 fs-11 lh-1_8">'+
      'المبيعات: <b>'+_sar(sh.sales)+'</b><br>نصيب الموظفين: <b>'+_sar(sh.empPool)+'</b>'+(sh.empCount?' — <b>'+_sar(sh.perEmp)+'</b> لكل موظف ('+arC(sh.empCount,'موظف')+')':' <span class="c-text-3">(لم يُحدَّد عدد الموظفين)</span>')+
      '<br>نصيبك: <b class="c-ok">'+_sar(sh.primary)+'</b></div>';
    if(res.salesAchieved&&!res.incomplete){
      h+='<div class="d-grid cols-repeat-3-1fr gap-6">';
      h+=_bonusBandCell('متوسط الفاتورة',res.avgPts,100,'🧾');
      h+=_bonusBandCell('رضا العملاء',res.satisfactionPts,100,'⭐');
      h+=_bonusBandCell('جودة التحضير',res.servicePts,100,'✨');
      h+='</div>';
    }
    h+='</div>';
  });

  if(!branches.length)h='<div class="empty-st"><div class="fs-40">'+ic('bonus',0,1)+'</div><div class="fs-13 mt-10">لا توجد فروع</div></div>';
  body.innerHTML=h;
}

// ── إدخال بيانات البونص — فرع واحد ──
function openBonusDataEntry(month,year){
  // فروع حققت الهدف فقط
  var qualified=[];
  supEmps().forEach(function(emp){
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

  var html='<div class="shtitle">'+ic('edit')+'إدخال بيانات البونص</div>';
  html+='<label class="flbl">الرجاء اختيار الفرع</label>';
  html+='<select class="finp" id="bde-branch" onchange="loadBonusEntryData('+month+','+year+')">';
  html+='<option value="">— اختيار فرع —</option>'+branchOpts;
  html+='</select>';
  html+='<div id="bde-form" class="mt-10"></div>';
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
    var h='<div class="bg-brand-soft r-9 p-10 fs-12">';
    h+='<div class="fw-700 c-4285f4 mb-6">'+ic('visits')+'من شيت تعليقات قوقل ماب</div>';
    h+='<select class="mb-6 fs-12 p-6 finp" id="bde-mapsel" onchange="bonusMapsShow()"><option value="">— اختيار الفرع في قوقل ماب —</option>'+
      names.map(function(n){return '<option'+(n===pick?' selected':'')+'>'+n+'</option>';}).join('')+'</select>';
    h+='<div id="bde-mapsval"></div></div>';
    box.innerHTML=h;bonusMapsShow();
  }catch(e){box.innerHTML='';}
}
function bonusMapsShow(){
  var el=document.getElementById('bde-mapsval'),sel=document.getElementById('bde-mapsel');if(!el||!sel)return;
  var r=(window._bdeMaps.rows||[]).find(function(x){return x.name===sel.value;});
  if(!r){el.innerHTML='';return;}
  el.innerHTML='<div class="d-flex ai-center jc-space-between gap-8"><span>شكاوى (3'+ic('star')+'أو أقل): <b>'+(r.neg||0)+'</b> · إيجابية (4'+ic('star')+'فأكثر): <b>'+(r.pos||0)+'</b></span>'+
    '<button onclick="bonusMapsUse()" class="flex-none p-6-12 bg-4285f4 c-fff bd-none r-8 fs-12 fw-700 cur-pointer">استخدام الرقم</button></div>';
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
  // الفاضي = لم يُكتب بعد. كل خانة ترجع برقمها هي (كانت خانة التقييمات تجمع معها شكاوى الخدمة)
  var vNeg=_bonusHas(d.gmapNeg)?parseInt(d.gmapNeg)||0:'',vSrv=_bonusHas(d.excelNeg)?parseInt(d.excelNeg)||0:'';

  var html='<div id="bde-maps" class="mb-8"></div>';
  html+='<div class="bg-surface r-10 p-12">';
  html+='<div class="d-grid cols-1fr-1fr gap-10">';
  setTimeout(function(){bonusMapsHint(item,month,year);},0);

  // خانة 1: التقييمات السلبية
  html+='<div class="bg-bad-soft r-9 p-10 ta-center">';
  html+='<div class="fs-11 fw-700 c-bad mb-6">👎 تقييمات سلبية</div>';
  html+='<div class="fs-10 c-text-2 mb-6">كل تقييم سلبي يخصم 5 نقاط</div>';
  html+='<input id="bde-neg" type="number" min="0" max="100" placeholder="—" value="'+vNeg+'" class="w-100p bd-2-solid-bad r-8 p-10 fs-22 fw-800 ta-center ol-none c-bad bg-surface"/>';
  html+='</div>';

  // خانة 2: شكاوى الخدمة والجودة
  html+='<div class="bg-warn-soft r-9 p-10 ta-center">';
  html+='<div class="fs-11 fw-700 c-warn mb-6">'+ic('alert')+'شكاوى الخدمة والجودة</div>';
  html+='<div class="fs-10 c-text-2 mb-6">جودة التحضير والخدمة (كل شكوى −5)</div>';
  html+='<input id="bde-srv" type="number" min="0" max="100" placeholder="—" value="'+vSrv+'" class="w-100p bd-2-solid-warn r-8 p-10 fs-22 fw-800 ta-center ol-none c-warn bg-surface"/>';
  html+='</div>';
  html+='</div>';

  // معاينة النتيجة
  html+='<div id="bde-preview" class="mt-10 bg-surface r-8 p-10 ta-center bd-1-solid-border">';
  html+='<div class="fs-11 c-text-3 mb-4">معاينة التأثير</div>';
  html+='<div class="fs-13 c-text-2">يُكتب الرقمان لعرض النتيجة. إذا لم توجد تقييمات سلبية أو شكاوى يُكتب 0</div>';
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

function _bdeBoth(){return ['bde-neg','bde-srv'].every(function(i){var v=(document.getElementById(i)||{value:''}).value;return v!==''&&+v>=0;});}
function updateBonusEntryPreview(month,year){
  var bid=(document.getElementById('bde-branch')||{value:''}).value;
  var neg=parseInt((document.getElementById('bde-neg')||{value:0}).value)||0;
  var srv=parseInt((document.getElementById('bde-srv')||{value:0}).value)||0;
  var prev=document.getElementById('bde-preview');if(!prev)return;

  var item=window._bdeQualified&&window._bdeQualified.find(function(x){return x.bid===bid;});
  if(!item){prev.innerHTML='';return;}
  if(!_bdeBoth()){prev.innerHTML='<div class="fs-12 c-warn">غير مكتمل: يُكتب الرقمان. إذا لم توجد تقييمات سلبية أو شكاوى يُكتب 0</div>';return;}

  // احسب النتيجة المؤقتة
  var satisfPts=Math.max(0,100-neg*5); // كل تقييم سلبي −5
  var srvPts=Math.max(0,100-srv*5);   // كل شكوى خدمة −5
  var res=calcBranchBonus(item.branch,item.bid,month,year);
  var total=res.avgPts+satisfPts+srvPts;
  var pct=Math.min(100,Math.round(total/3));
  var c2=pct>=80?'#16A34A':pct>=50?'#D97706':'#DC2626';

  prev.innerHTML='<div class="fs-10 c-text-3 mb-4">معاينة</div>'+
    '<div class="d-flex jc-center gap-12 fs-11 c-text-2">'+
    '<span>متوسط الفاتورة: '+res.avgPts+'</span>'+
    '<span>رضا: '+satisfPts+'</span>'+
    '<span>خدمة: '+srvPts+'</span></div>'+
    '<div style="font-size:22px;font-weight:900;color:'+c2+';margin-top:4px;">'+pct+'% بونص</div>';
}

async function saveBonusEntry(month,year){
  var bid=(document.getElementById('bde-branch')||{value:''}).value;
  if(!bid){alert('الرجاء اختيار فرع');return;}
  var item=window._bdeQualified&&window._bdeQualified.find(function(x){return x.bid===bid;});
  if(!item)return;
  if(!_bdeBoth()){alert('يجب كتابة الرقمين. إذا لم توجد تقييمات سلبية أو شكاوى يُكتب 0');return;}
  var neg=parseInt((document.getElementById('bde-neg')||{value:0}).value)||0;
  var srv=parseInt((document.getElementById('bde-srv')||{value:0}).value)||0;
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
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
