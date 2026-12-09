// ══ صفحة المبيعات عند صالح ══
async function initSalesAdminPage(){
  var body=document.getElementById('sales-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  await loadSalesData();
  if(!emps.length){emps=await fbGet('employees');}
  renderSalesAdminPage(body);
}

function renderSalesAdminPage(body){
  var now=new Date();
  var curYear=now.getFullYear();
  var curMonth=now.getMonth()+1; // 1-indexed
  var curQ=_currentQuarter(now.getMonth());

  var h='';

  // ── أزرار الإجراءات ──
  h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">';
  h+='<button onclick="openSetTargets()" style="padding:11px;background:#003B72;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">🎯 تحديد أهداف الربع</button>';
  h+='<button onclick="openUploadActual()" style="padding:11px;background:#16A34A;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">📊 رفع نتائج الشهر</button>';
  h+='</div>';

  // ── فلتر الشهر ──
  h+='<div style="display:flex;gap:8px;margin-bottom:14px;align-items:center;">';
  h+='<label style="font-size:12px;font-weight:600;color:#636366;flex-shrink:0;">الشهر:</label>';
  var monthOpts='';
  for(var mi=1;mi<=12;mi++){
    monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+_monthName(mi)+'</option>';
  }
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear+1;yi++){
    yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';
  }
  h+='<select id="sl-month" onchange="renderSalesResults()" style="flex:1;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+monthOpts+'</select>';
  h+='<select id="sl-year" onchange="renderSalesResults()" style="width:80px;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+yearOpts+'</select>';
  h+='</div>';

  h+='<div id="sales-results"></div>';
  body.innerHTML=h;
  renderSalesResults();
}

function renderSalesResults(){
  var body=document.getElementById('sales-results');if(!body)return;
  var month=parseInt((document.getElementById('sl-month')||{value:1}).value);
  var year=parseInt((document.getElementById('sl-year')||{value:new Date().getFullYear()}).value);
  var q=_currentQuarter(month-1);

  var allBranches=[];
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      allBranches.push({emp:emp,branch:b,branchId:b.branchId||''});
    });
  });

  if(!allBranches.length){
    body.innerHTML='<div class="empty-st"><div style="font-size:36px;">🎯</div><div style="font-size:13px;margin-top:10px;">لا توجد فروع</div></div>';
    return;
  }

  var achieved=0,total=allBranches.length;
  var h='<div class="sechd">النتائج — '+_monthName(month)+' '+year+' (Q'+q+')</div>';

  allBranches.forEach(function(item){
    var emp=item.emp, b=item.branch, bid=item.branchId;

    // الهدف
    var tDoc=_salesTargets.find(function(t){
      return t.year===year&&t.quarter===q&&(bid?t.branchId===bid:t.branchName===b.name);
    });
    var targetSales=tDoc&&tDoc.months&&((tDoc.months[month]||tDoc.months['m'+month])||tDoc.months['m'+month])?parseFloat((tDoc.months[month]||tDoc.months['m'+month]).sales)||0:0;
    var targetAvg=tDoc&&tDoc.months&&((tDoc.months[month]||tDoc.months['m'+month])||tDoc.months['m'+month])?parseFloat((tDoc.months[month]||tDoc.months['m'+month]).avgBill)||0:0;

    // الفعلي
    var aDoc=_salesActual.find(function(a){
      return a.year===year&&a.month===month&&(bid?a.branchId===bid:a.branchName===b.name);
    });
    var actualSales=aDoc?parseFloat(aDoc.actualSales)||0:null;
    var actualAvg=aDoc?parseFloat(aDoc.actualAvg)||0:null;

    // التحقيق
    var hasTarget=targetSales>0||targetAvg>0;
    var hasActual=aDoc!==null&&aDoc!==undefined;
    var achSales=hasActual&&targetSales>0?actualSales>=targetSales:null;
    var achAvg=hasActual&&targetAvg>0?actualAvg>=targetAvg:null;

    var overall=null;
    if(hasActual&&hasTarget){
      var conditions=[];
      if(targetSales>0)conditions.push(achSales);
      if(targetAvg>0)conditions.push(achAvg);
      overall=conditions.length>0&&conditions.every(function(x){return x===true;});
    }
    if(overall===true)achieved++;

    var borderC=!hasTarget?'#E5E5EA':overall===true?'#34C759':overall===false?'#FF3B30':'#F59E0B';
    var bgC=!hasTarget?'#fff':overall===true?'#F0FDF4':overall===false?'#FEF2F2':'#FFFBEB';

    h+='<div style="background:'+bgC+';border-radius:12px;border:1.5px solid '+borderC+';padding:12px;margin-bottom:9px;">';

    // رأس البطاقة
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">';
    h+='<div><div style="font-size:13px;font-weight:700;">'+b.name+'</div>';
    h+='<div style="font-size:10px;color:#8E8E93;">'+emp.name+(b.region?' · '+b.region:'')+'</div></div>';
    if(!hasTarget){
      h+='<span style="font-size:11px;color:#8E8E93;">لا يوجد هدف</span>';
    } else if(!hasActual){
      h+='<span style="font-size:11px;color:#D97706;font-weight:600;">⏳ لم ترفع النتائج</span>';
    } else {
      h+='<div style="font-size:18px;">'+(overall?'✅':'❌')+'</div>';
    }
    h+='</div>';

    // صفوف المقارنة
    if(hasTarget){
      h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">';
      // المبيعات
      if(targetSales>0){
        var sc=achSales===true?'#16A34A':achSales===false?'#DC2626':'#D97706';
        h+='<div style="background:#fff;border-radius:8px;padding:8px;">';
        h+='<div style="font-size:10px;color:#8E8E93;margin-bottom:2px;">💰 المبيعات</div>';
        h+='<div style="font-size:11px;font-weight:600;color:#636366;">هدف: '+_fmtNum(targetSales)+' ﷼</div>';
        h+='<div style="font-size:13px;font-weight:800;color:'+sc+';">'+(actualSales!==null?_fmtNum(actualSales)+' ﷼':'—')+'</div>';
        if(actualSales!==null&&targetSales>0){
          var pct=Math.round(actualSales/targetSales*100);
          h+='<div style="font-size:10px;color:'+sc+';">'+pct+'% من الهدف</div>';
        }
        h+='</div>';
      }
      // متوسط الفاتورة
      if(targetAvg>0){
        var ac=achAvg===true?'#16A34A':achAvg===false?'#DC2626':'#D97706';
        h+='<div style="background:#fff;border-radius:8px;padding:8px;">';
        h+='<div style="font-size:10px;color:#8E8E93;margin-bottom:2px;">🧾 متوسط الفاتورة</div>';
        h+='<div style="font-size:11px;font-weight:600;color:#636366;">هدف: '+_fmtNum(targetAvg)+' ﷼</div>';
        h+='<div style="font-size:13px;font-weight:800;color:'+ac+';">'+(actualAvg!==null?_fmtNum(actualAvg)+' ﷼':'—')+'</div>';
        h+='</div>';
      }
      h+='</div>';
    }
    h+='</div>';
  });

  // ملخص
  if(total>0){
    var pct=Math.round(achieved/total*100);
    var sc=pct>=80?'#16A34A':pct>=50?'#D97706':'#DC2626';
    h='<div style="background:#fff;border-radius:12px;border:1px solid #E5E5EA;padding:12px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;">'+
      '<div><div style="font-size:13px;font-weight:700;">'+_monthName(month)+' '+year+'</div>'+
      '<div style="font-size:11px;color:#8E8E93;">'+achieved+' من '+total+' فرع حقق الهدف</div></div>'+
      '<div style="font-size:24px;font-weight:900;color:'+sc+';">'+pct+'%</div>'+
      '</div>'+h;
  }

  body.innerHTML=h;
}

// ── تحديد الأهداف الربعية ──
function openSetTargets(){
  var now=new Date();
  var curQ=_currentQuarter(now.getMonth());
  var curYear=now.getFullYear();

  var qOpts='';
  for(var q=1;q<=4;q++) qOpts+='<option value="'+q+'"'+(q===curQ?' selected':'')+'>Q'+q+'</option>';
  var yOpts='';
  for(var y=curYear-1;y<=curYear+1;y++) yOpts+='<option value="'+y+'"'+(y===curYear?' selected':'')+'>'+y+'</option>';

  var html='<div class="shtitle">🎯 تحديد أهداف الربع</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">';
  html+='<div><label class="flbl">الربع</label><select class="finp" id="tq-q" onchange="renderTargetForm()" style="margin-bottom:0;">'+qOpts+'</select></div>';
  html+='<div><label class="flbl">السنة</label><select class="finp" id="tq-y" onchange="renderTargetForm()" style="margin-bottom:0;">'+yOpts+'</select></div>';
  html+='</div>';
  html+='<div id="tq-form"></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveTargets()">حفظ الأهداف</button></div>';
  showM(html);
  renderTargetForm();
}

function renderTargetForm(){
  var q=parseInt((document.getElementById('tq-q')||{value:1}).value);
  var year=parseInt((document.getElementById('tq-y')||{value:new Date().getFullYear()}).value);
  var months=_quarterMonths(q);
  var form=document.getElementById('tq-form');if(!form)return;

  var allBranches=[];
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      allBranches.push({emp:emp,branch:b,branchId:b.branchId||''});
    });
  });

  var h='';
  allBranches.forEach(function(item,bi){
    var b=item.branch, bid=item.branchId;
    var tDoc=_salesTargets.find(function(t){
      return t.year===year&&t.quarter===q&&(bid?t.branchId===bid:t.branchName===b.name);
    });
    h+='<div style="background:#F9F9FB;border-radius:10px;padding:10px;margin-bottom:8px;">';
    h+='<div style="font-size:12px;font-weight:700;color:#003B72;margin-bottom:8px;">'+b.name+' <span style="color:#8E8E93;font-weight:400;">'+item.emp.name+'</span></div>';
    h+='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">';
    months.forEach(function(m){
      var saved=tDoc&&tDoc.months&&tDoc.months[m]?tDoc.months[m]:{};
      h+='<div>';
      h+='<div style="font-size:10px;color:#636366;margin-bottom:4px;text-align:center;">'+_monthName(m)+'</div>';
      h+='<input id="ts-'+bi+'-'+m+'-s" type="number" placeholder="مبيعات" value="'+(saved.sales||'')+'" style="width:100%;border:1px solid #E5E5EA;border-radius:7px;padding:5px;font-size:11px;text-align:center;margin-bottom:4px;outline:none;"/>';
      h+='<input id="ts-'+bi+'-'+m+'-a" type="number" placeholder="متوسط" value="'+(saved.avgBill||'')+'" style="width:100%;border:1px solid #E5E5EA;border-radius:7px;padding:5px;font-size:11px;text-align:center;outline:none;"/>';
      h+='</div>';
    });
    h+='</div></div>';
  });

  if(!allBranches.length) h='<div style="text-align:center;color:#8E8E93;padding:16px;font-size:13px;">لا توجد فروع</div>';
  form.innerHTML=h;
  window._tqBranches=allBranches;
  window._tqMonths=months;
}

async function saveTargets(){
  var q=parseInt((document.getElementById('tq-q')||{value:1}).value);
  var year=parseInt((document.getElementById('tq-y')||{value:new Date().getFullYear()}).value);
  var months=window._tqMonths||_quarterMonths(q);
  var branches=window._tqBranches||[];
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}

  for(var bi=0;bi<branches.length;bi++){
    var item=branches[bi];
    var b=item.branch, bid=item.branchId;
    var monthsData={};
    var hasAny=false;
    months.forEach(function(m){
      var sv=(document.getElementById('ts-'+bi+'-'+m+'-s')||{value:''}).value;
      var av=(document.getElementById('ts-'+bi+'-'+m+'-a')||{value:''}).value;
      monthsData[m]={sales:parseFloat(sv)||0, avgBill:parseFloat(av)||0};
      if(sv||av) hasAny=true;
    });
    if(!hasAny) continue;

    var existing=_salesTargets.find(function(t){
      return t.year===year&&t.quarter===q&&(bid?t.branchId===bid:t.branchName===b.name);
    });
    var data={branchId:bid,branchName:b.name,empId:item.emp.id,year:year,quarter:q,months:monthsData};
    if(existing&&existing._docId){
      await fbUp('salesTargets',existing._docId,data);
      Object.assign(existing,data);
    } else {
      var res=await fbAdd('salesTargets',data);
      data._docId=res&&res.name?res.name.split('/').pop():'';
      _salesTargets.push(data);
    }
  }
  closeM();
  renderSalesResults();
}

// ── رفع النتائج الشهرية عبر Excel ──
// ══ الاستيراد من سيستم التقارير ══
// سكربت في حساب التسويق يكتب ملخص كل شهر في imports/sales_YYYY_M وimports/reviews_YYYY_M.
// ربط أسماء الفروع ينحفظ في appConfig/main.branchMap = {branchId: {sales:'اسم فودكس', maps:'اسم قوقل ماب'}}
function _normName(v){return String(v||'').replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/(^|\s)فرع(?=\s|$)/g,' ').replace(/[-–—_()،,.]/g,' ').replace(/\s+/g,' ').trim();}
function _tokens(v){return _normName(v).split(' ').filter(function(t){return t.length>1;}).map(function(t){return t.length>4&&t.indexOf('ال')===0?t.slice(2):t;});}
// يرجع الاسم المطابق من قائمة الأسماء الخارجية، أو '' لو ما فيه تطابق واضح
function _matchExt(siteName,names){
  var n=_normName(siteName);
  var exact=names.filter(function(x){return _normName(x)===n;});
  if(exact.length===1)return exact[0];
  var st=_tokens(siteName);if(!st.length)return '';
  var scored=names.map(function(x){var xt=_tokens(x);var common=st.filter(function(t){return xt.indexOf(t)>-1;}).length;return {x:x,c:common,all:common===Math.min(st.length,xt.length)};})
    .filter(function(o){return o.c>0&&o.all;}).sort(function(a,b){return b.c-a.c;});
  if(!scored.length)return '';
  if(scored.length>1&&scored[0].c===scored[1].c)return '';
  return scored[0].x;
}
function _allSiteBranches(){
  var out=[];
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      out.push({branch:b,bid:b.branchId||'',emp:emp});
    });
  });
  return out;
}
async function _loadImport(type,year,month){
  var docs=await fbGet('imports',{fresh:true});
  return (docs||[]).find(function(d){return d.id===type+'_'+year+'_'+month;})||null;
}
function _branchMap(){return (_appCfg&&_appCfg.branchMap)||{};}
async function _saveBranchMap(kind,pairs){
  var m=JSON.parse(JSON.stringify(_branchMap()));var changed=false;
  pairs.forEach(function(p){var k=p.bid||p.name;if(!k||!p.ext)return;m[k]=m[k]||{};if(m[k][kind]!==p.ext){m[k][kind]=p.ext;changed=true;}});
  if(!changed)return;
  await fbUp('appConfig','main',{branchMap:m});
  _appCfg.branchMap=m;
}

async function importSalesFromSystem(){
  var month=parseInt(document.getElementById('ua-month').value),year=parseInt(document.getElementById('ua-year').value);
  var preview=document.getElementById('ua-preview');
  preview.innerHTML='<div class="load-st">جاري التحميل...</div>';
  await loadAppCfg(true);
  var imp=await _loadImport('sales',year,month);
  if(!imp||!imp.rows||!imp.rows.length){
    preview.innerHTML='<div style="color:#D97706;font-size:12px;padding:8px;">⚠️ ما فيه بيانات '+_monthName(month)+' '+year+' في سيستم التقارير. بيانات الشهر تنكتب يوم 1 من الشهر اللي بعده.</div>';
    return;
  }
  var names=imp.rows.map(function(r){return r.name;});
  var map=_branchMap();
  window._impSales={rows:imp.rows,names:names,month:month,year:year,updatedAt:imp.updatedAt||''};
  var h='<div style="font-size:11px;color:#636366;margin-bottom:6px;">المصدر: '+(imp.source||'سيستم التقارير')+(imp.updatedAt?' · آخر تحديث '+String(imp.updatedAt).slice(0,16).replace('T',' '):'')+'</div>';
  h+='<div style="font-size:11px;color:#636366;margin-bottom:8px;">تأكد إن كل فرع مربوط باسمه الصحيح، وبعدها اضغط «اعتماد».</div>';
  _allSiteBranches().forEach(function(item,idx){
    var saved=(map[item.bid||item.branch.name]||{}).sales;
    var pick=saved&&names.indexOf(saved)>-1?saved:_matchExt(item.branch.name,names);
    h+='<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #F2F2F7;">';
    h+='<span style="font-size:12px;font-weight:600;flex:1;">'+item.branch.name+'</span>';
    h+='<select class="finp imp-sel" data-idx="'+idx+'" style="margin:0;flex:1;font-size:12px;padding:6px;"><option value="">— بدون —</option>'+
      names.map(function(n){return '<option'+(n===pick?' selected':'')+'>'+n+'</option>';}).join('')+'</select></div>';
  });
  h+='<button onclick="applySalesImport()" style="width:100%;margin-top:10px;padding:10px;background:#003B72;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">اعتماد</button>';
  preview.innerHTML=h;
}
async function applySalesImport(){
  var imp=window._impSales;if(!imp)return;
  var branches=_allSiteBranches(),parsed=[],pairs=[],used={};
  var sels=document.querySelectorAll('#ua-preview .imp-sel');
  for(var i=0;i<sels.length;i++){
    var ext=sels[i].value;if(!ext)continue;
    if(used[ext]){alert('«'+ext+'» مربوط بأكثر من فرع');return;}
    used[ext]=1;
    var item=branches[parseInt(sels[i].getAttribute('data-idx'))];
    var r=imp.rows.find(function(x){return x.name===ext;});if(!r||!item)continue;
    var sales=Number(r.sales)||0,orders=Number(r.orders)||0;
    parsed.push({branchName:item.branch.name,branchId:item.bid,empId:item.emp.id,actualSales:Math.round(sales*100)/100,actualAvg:orders?Math.round(sales/orders*100)/100:0,source:'auto'});
    pairs.push({bid:item.bid,name:item.branch.name,ext:ext});
  }
  if(!parsed.length){alert('ما فيه أي فرع مربوط');return;}
  await _saveBranchMap('sales',pairs);
  window._parsedActual=parsed;
  var fok=document.getElementById('fok');if(fok)fok.disabled=false;
  renderParsedPreview();
}

function openUploadActual(){
  var now=new Date();
  var curMonth=now.getMonth()+1;
  var curYear=now.getFullYear();
  var monthOpts='';
  for(var m=1;m<=12;m++) monthOpts+='<option value="'+m+'"'+(m===curMonth?' selected':'')+'>'+_monthName(m)+'</option>';
  var yearOpts='';
  for(var y=curYear-1;y<=curYear+1;y++) yearOpts+='<option value="'+y+'"'+(y===curYear?' selected':'')+'>'+y+'</option>';

  var html='<div class="shtitle">📊 رفع نتائج الشهر</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">';
  html+='<div><label class="flbl">الشهر</label><select class="finp" id="ua-month" style="margin-bottom:0;">'+monthOpts+'</select></div>';
  html+='<div><label class="flbl">السنة</label><select class="finp" id="ua-year" style="margin-bottom:0;">'+yearOpts+'</select></div>';
  html+='</div>';
  html+='<button onclick="importSalesFromSystem()" style="width:100%;padding:11px;background:#E8EFF8;color:#003B72;border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;margin-bottom:10px;">📥 استيراد من سيستم التقارير (فودكس + رتم)</button>';
  html+='<label class="flbl">أو ملف Excel</label>';
  html+='<div style="background:#F9F9FB;border:2px dashed #C7C7CC;border-radius:10px;padding:20px;text-align:center;margin-bottom:10px;cursor:pointer;" onclick="document.getElementById(\'ua-file\').click()">';
  html+='<div style="font-size:28px;margin-bottom:6px;">📂</div>';
  html+='<div style="font-size:12px;color:#636366;" id="ua-file-label">اضغط لاختيار ملف Excel</div>';
  html+='</div>';
  html+='<input type="file" id="ua-file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="handleExcelFile(this)"/>';
  html+='<div id="ua-preview" style="max-height:200px;overflow-y:auto;margin-bottom:8px;"></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveActualData()" disabled>حفظ النتائج</button></div>';
  window._parsedActual=null;
  showM(html);
}

function handleExcelFile(input){
  var file=input.files[0];if(!file)return;
  document.getElementById('ua-file-label').textContent=file.name;
  var reader=new FileReader();
  reader.onload=function(e){
    try{
      var data=new Uint8Array(e.target.result);
      // اقرأ الملف كـ text أولاً — لأن .xls من Foodics هو HTML
      var rows=[];
      var encodings=['utf-8','windows-1256','utf-16le'];
      for(var ei=0;ei<encodings.length;ei++){
        try{
          var text=new TextDecoder(encodings[ei]).decode(data);
          if(text.includes('B0')||text.includes('B1')||text.includes('&#')){
            rows=parseAsText(text);
            if(rows.length>3)break;
          }
        }catch(e){}
      }

      // إذا ما شغل text parsing، جرب XLSX مباشرة
      if(rows.length<3){
        try{
          var wb=XLSX.read(data,{type:'array',dense:true});
          var ws=wb.Sheets[wb.SheetNames[0]];
          rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:false});
        }catch(e2){}
      }

      console.log('Rows found:', rows.length);
      if(rows[4])console.log('Row 5:', JSON.stringify(rows[4]));
      if(rows[5])console.log('Row 6:', JSON.stringify(rows[5]));
      parseExcelRows(rows);
    }catch(err){
      document.getElementById('ua-preview').innerHTML='<div style="color:#DC2626;font-size:12px;">خطأ في قراءة الملف: '+err.message+'</div>';
    }
  };
  reader.readAsArrayBuffer(file);
}

function decodeHtmlEntities(str){
  return str.replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(parseInt(n));})
            .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
}

function parseAsText(text){
  var rows=[];
  if(text.includes('<table')||text.includes('<TR')||text.includes('<tr')||text.includes('<TD')||text.includes('<td')){
    var matches=text.match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)||[];
    matches.forEach(function(tr){
      var cells=tr.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)||[];
      var row=cells.map(function(td){
        return decodeHtmlEntities(td.replace(/<[^>]+>/g,'')).trim();
      });
      if(row.some(function(c){return c;}))rows.push(row);
    });
    return rows;
  }
  var sep=text.includes('	')?'	':',';
  var lines=text.split('\n');
  lines.forEach(function(line){
    if(line.trim()){
      rows.push(line.split(sep).map(function(c){return c.replace(/^"|"$/g,'').trim();}));
    }
  });
  return rows;
}

function parseExcelRows(rows){
  var preview=document.getElementById('ua-preview');
  if(!rows||rows.length<2){
    if(preview)preview.innerHTML='<div style="color:#DC2626;font-size:12px;">لم يُقرأ أي بيانات</div>';
    return;
  }

  // ── ابحث عن صف الـ headers في أي مكان بالملف ──
  var colBranch=-1,colSales=-1,colAvg=-1,headerRowIdx=-1;
  for(var ri=0;ri<rows.length;ri++){
    var row=rows[ri];if(!row)continue;
    var tmpBranch=-1,tmpSales=-1,tmpAvg=-1;
    for(var ci=0;ci<row.length;ci++){
      var h=String(row[ci]||'').trim();
      // يجب أن تكون الخلية نصاً قصيراً (header) وليس جملة طويلة
      if(h.length<30&&(h==='الفرع'||h==='branch'||h==='اسم الفرع'))tmpBranch=ci;
      if(h.includes('صافي')||h.includes('مبيع')||h.toLowerCase().includes('sales'))tmpSales=ci;
      if(h.includes('متوسط')||h.toLowerCase().includes('avg'))tmpAvg=ci;
    }
    if(tmpBranch>-1&&tmpSales>-1){
      colBranch=tmpBranch;colSales=tmpSales;colAvg=tmpAvg;
      headerRowIdx=ri;break;
    }
  }

  if(headerRowIdx===-1||colBranch===-1||colSales===-1){
    if(preview)preview.innerHTML='<div style="color:#DC2626;font-size:12px;">⚠️ لم يتم العثور على أعمدة: الفرع / صافي المبيعات</div>';
    return;
  }
  console.log('header row:'+headerRowIdx+' branch:'+colBranch+' sales:'+colSales+' avg:'+colAvg);

  // ── اقرأ البيانات من بعد header ──
  var allBranches=[];
  emps.forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!_isOvCopy(b,emp);}).forEach(function(b){
      allBranches.push({branch:b,bid:b.branchId||'',emp:emp});
    });
  });

  var parsed=[];
  for(var ri2=headerRowIdx+1;ri2<rows.length;ri2++){
    var row2=rows[ri2];
    if(!row2||!row2.length)continue;
    var branchName=String(row2[colBranch]||'').trim();
    if(!branchName||branchName===String(rows[headerRowIdx][colBranch]||'').trim())continue;

    var match=allBranches.find(function(item){
      var n=item.branch.name;
      return n===branchName||n.includes(branchName)||branchName.includes(n);
    });
    if(!match)continue;

    var sales=parseFloat(String(row2[colSales]||'').replace(/,/g,''))||0;
    var avg=colAvg>-1?parseFloat(String(row2[colAvg]||'').replace(/,/g,''))||0:0;
    if(!sales)continue;

    var dup=parsed.find(function(p){return p.branchName===match.branch.name;});
    if(!dup)parsed.push({branchName:match.branch.name,branchId:match.bid,empId:match.emp.id,actualSales:sales,actualAvg:avg});
  }

  window._parsedActual=parsed;
  var fok=document.getElementById('fok');if(fok)fok.disabled=parsed.length===0;

  if(!parsed.length){
    if(preview)preview.innerHTML='<div style="color:#D97706;font-size:12px;padding:8px;">⚠️ لم يتم التعرف على أي فرع</div>';
    return;
  }
  renderParsedPreview();
}

function renderParsedPreview(){
  var preview=document.getElementById('ua-preview');
  var parsed=window._parsedActual||[];
  if(!preview||!parsed.length)return;
  var h='<div style="font-size:11px;font-weight:700;color:#003B72;margin-bottom:6px;">✓ '+parsed.length+' فرع — اضغط ✏️ لتعديل أي قراءة</div>';
  parsed.forEach(function(r,idx){
    h+='<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid #F2F2F7;">';
    h+='<span style="font-size:12px;font-weight:600;flex:1;">'+r.branchName+'</span>';
    h+='<div style="text-align:left;margin-left:8px;">';
    h+='<div style="font-size:11px;color:#16A34A;">'+Number(r.actualSales).toLocaleString('ar-SA')+' ﷼</div>';
    h+='<div style="font-size:10px;color:#636366;">متوسط: '+r.actualAvg.toFixed(2)+'</div></div>';
    h+='<button onclick="editParsedRow('+idx+')" style="margin-right:6px;padding:4px 8px;background:#F2F2F7;border:none;border-radius:6px;font-size:12px;cursor:pointer;">✏️</button>';
    h+='</div>';
  });
  preview.innerHTML=h;
}

async function saveActualData(){
  var month=parseInt((document.getElementById('ua-month')||{value:1}).value);
  var year=parseInt((document.getElementById('ua-year')||{value:new Date().getFullYear()}).value);
  var data=window._parsedActual;
  if(!data||!data.length){alert('لا توجد بيانات');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}

  var saved=0, errors=0;
  for(var i=0;i<data.length;i++){
    var row=data[i];
    try{
      var existing=_salesActual.find(function(a){
        return a.year===year&&a.month===month&&(row.branchId?a.branchId===row.branchId:a.branchName===row.branchName);
      });
      var rec=Object.assign({month:month,year:year,uploadedAt:new Date().toISOString()},row);
      if(existing&&existing._docId){
        await fbUp('salesActual',existing._docId,rec);
        Object.assign(existing,rec);
      } else {
        var res=await fbAdd('salesActual',rec);
        rec._docId=res&&res.name?res.name.split('/').pop():'';
        _salesActual.push(rec);
      }
      saved++;
    }catch(e){console.error('Save error for '+row.branchName+':',e);errors++;}
  }
  closeM();
  renderSalesResults();
  alert('✓ تم حفظ '+saved+' فرع'+(errors?' ('+errors+' خطأ)':''));
}

// ══ صفحة المبيعات عند المشرف ══
async function initSupSalesPage(body){
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  if(!curUser)return;
  await loadSalesData();
  renderSupSalesPage(body);
}

function renderSupSalesPage(body){
  var now=new Date();
  var curMonth=now.getMonth()+1;
  var curYear=now.getFullYear();
  var curQ=_currentQuarter(now.getMonth());

  var branches=(curUser.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,curUser);});
  if(!branches.length){
    body.innerHTML='<div class="empty-st"><div style="font-size:40px;">🎯</div><div style="font-size:13px;margin-top:10px;">لا توجد فروع</div></div>';
    return;
  }

  // تابز: شهري / ربعي
  var monthOpts='';
  for(var mi=1;mi<=12;mi++) monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+_monthName(mi)+'</option>';
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear+1;yi++) yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';
  var qOpts='';
  for(var qi=1;qi<=4;qi++) qOpts+='<option value="'+qi+'"'+(qi===curQ?' selected':'')+'>Q'+qi+'</option>';

  var h='';
  // ── تابز ──
  h+='<div style="display:flex;border:1px solid #E5E5EA;border-radius:10px;overflow:hidden;margin-bottom:14px;">';
  h+='<button id="stab-month" onclick="switchSalesTabMonth()" style="flex:1;padding:9px;background:#003B72;color:#fff;border:none;font-size:12px;font-weight:700;cursor:pointer;">📅 نتائج الشهر</button>';
  h+='<button id="stab-quarter" onclick="switchSalesTabQuarter()" style="flex:1;padding:9px;background:#F2F2F7;color:#636366;border:none;font-size:12px;font-weight:600;cursor:pointer;">🗓 أهداف الربع</button>';
  h+='</div>';

  // ── فلاتر ──
  h+='<div id="ss-month-filters" style="display:flex;gap:8px;margin-bottom:14px;align-items:center;">';
  h+='<select id="ss-month" onchange="renderSupSalesResults()" style="flex:1;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+monthOpts+'</select>';
  h+='<select id="ss-year" onchange="renderSupSalesResults()" style="width:80px;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+yearOpts+'</select>';
  h+='</div>';

  h+='<div id="ss-quarter-filters" style="display:none;flex;gap:8px;margin-bottom:14px;align-items:center;">';
  h+='<select id="ss-q" onchange="renderSupQuarterTargets()" style="flex:1;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+qOpts+'</select>';
  h+='<select id="ss-qyear" onchange="renderSupQuarterTargets()" style="width:80px;border:1px solid #E5E5EA;border-radius:8px;padding:7px;font-size:12px;background:#F2F2F7;outline:none;">'+yearOpts+'</select>';
  h+='</div>';

  h+='<div id="sup-sales-results"></div>';
  body.innerHTML=h;
  window._salesTab='month';
  renderSupSalesResults();
}

function switchSalesTabMonth(){switchSalesTabMonth();}
function switchSalesTabQuarter(){switchSalesTabQuarter();}
function switchSalesTab(tab){
  window._salesTab=tab;
  var mBtn=document.getElementById('stab-month');
  var qBtn=document.getElementById('stab-quarter');
  var mFil=document.getElementById('ss-month-filters');
  var qFil=document.getElementById('ss-quarter-filters');
  if(tab==='month'){
    if(mBtn){mBtn.style.background='#003B72';mBtn.style.color='#fff';}
    if(qBtn){qBtn.style.background='#F2F2F7';qBtn.style.color='#636366';}
    if(mFil)mFil.style.display='flex';
    if(qFil)qFil.style.display='none';
    renderSupSalesResults();
  } else {
    if(qBtn){qBtn.style.background='#003B72';qBtn.style.color='#fff';}
    if(mBtn){mBtn.style.background='#F2F2F7';mBtn.style.color='#636366';}
    if(qFil)qFil.style.display='flex';
    if(mFil)mFil.style.display='none';
    renderSupQuarterTargets();
  }
}

function renderSupQuarterTargets(){
  var body=document.getElementById('sup-sales-results');if(!body)return;
  var q=parseInt((document.getElementById('ss-q')||{value:1}).value);
  var year=parseInt((document.getElementById('ss-qyear')||{value:new Date().getFullYear()}).value);
  var months=_quarterMonths(q);
  var branches=(curUser.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,curUser);});

  var h='<div class="sechd">أهداف Q'+q+' — '+year+'</div>';

  branches.forEach(function(b){
    var bid=b.branchId||'';
    var tDoc=_salesTargets.find(function(t){
      return t.year===year&&t.quarter===q&&(bid?t.branchId===bid:t.branchName===b.name);
    });

    h+='<div style="background:#fff;border-radius:12px;border:1px solid #E5E5EA;padding:12px;margin-bottom:10px;">';
    h+='<div style="font-size:13px;font-weight:700;margin-bottom:10px;color:#003B72;">'+b.name+(b.region?' <span style="color:#8E8E93;font-weight:400;font-size:11px;">'+b.region+'</span>':'')+'</div>';

    if(!tDoc){
      h+='<div style="font-size:12px;color:#8E8E93;text-align:center;padding:8px;">لم تُحدد أهداف هذا الربع بعد</div>';
    } else {
      h+='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">';
      months.forEach(function(m){
        var ms=tDoc.months&&tDoc.months[m]?tDoc.months[m]:{};
        var hasSales=ms.sales>0, hasAvg=ms.avgBill>0;

        // هل تحقق هذا الشهر؟
        var now=new Date();
        var isPast=(year<now.getFullYear())||(year===now.getFullYear()&&m<now.getMonth()+1);
        var isCurrent=year===now.getFullYear()&&m===now.getMonth()+1;
        var aDoc=_salesActual.find(function(a){return a.year===year&&a.month===m&&(bid?a.branchId===bid:a.branchName===b.name);});
        var achieved=null;
        if(aDoc&&(hasSales||hasAvg)){
          var conds=[];
          if(hasSales)conds.push(parseFloat(aDoc.actualSales)||0 >= parseFloat(ms.sales)||0);
          if(hasAvg)conds.push(parseFloat(aDoc.actualAvg)||0 >= parseFloat(ms.avgBill)||0);
          achieved=conds.every(function(x){return x;});
        }

        var borderC=achieved===true?'#34C759':achieved===false?'#FF3B30':isCurrent?'#003B72':'#E5E5EA';
        var bgC=achieved===true?'#F0FDF4':achieved===false?'#FEF2F2':isCurrent?'#E8EFF8':'#F9F9FB';
        var statusIcon=achieved===true?'✅':achieved===false?'❌':isCurrent?'🔄':'';

        h+='<div style="background:'+bgC+';border-radius:9px;border:1.5px solid '+borderC+';padding:9px;">';
        h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">';
        h+='<div style="font-size:11px;font-weight:700;color:#1C1C1E;">'+_monthName(m)+'</div>';
        if(statusIcon)h+='<div style="font-size:14px;">'+statusIcon+'</div>';
        h+='</div>';
        if(hasSales){
          h+='<div style="font-size:9px;color:#8E8E93;">💰 مبيعات</div>';
          h+='<div style="font-size:12px;font-weight:700;color:#1C1C1E;">'+_fmtNum(ms.sales)+'</div>';
          if(aDoc&&aDoc.actualSales){
            var pct2=Math.round((parseFloat(aDoc.actualSales)||0)/(parseFloat(ms.sales)||1)*100);
            h+='<div style="font-size:10px;color:'+(achieved===true?'#16A34A':'#DC2626')+';">'+_fmtNum(aDoc.actualSales)+' ('+pct2+'%)</div>';
          }
        }
        if(hasAvg){
          h+='<div style="font-size:9px;color:#8E8E93;margin-top:3px;">🧾 متوسط</div>';
          h+='<div style="font-size:12px;font-weight:700;color:#1C1C1E;">'+_fmtNum(ms.avgBill)+'</div>';
          if(aDoc&&aDoc.actualAvg){
            h+='<div style="font-size:10px;color:'+(achAvg2(aDoc,ms)?'#16A34A':'#DC2626')+';">'+_fmtNum(aDoc.actualAvg)+'</div>';
          }
        }
        if(!hasSales&&!hasAvg){
          h+='<div style="font-size:11px;color:#C7C7CC;text-align:center;padding:4px;">لا هدف</div>';
        }
        h+='</div>';
      });
      h+='</div>';
    }
    h+='</div>';
  });

  body.innerHTML=h;
}

function achAvg2(aDoc,ms){
  return (parseFloat(aDoc.actualAvg)||0)>=(parseFloat(ms.avgBill)||0);
}

function renderSupSalesResults(){
  var body=document.getElementById('sup-sales-results');if(!body)return;
  var month=parseInt((document.getElementById('ss-month')||{value:1}).value);
  var year=parseInt((document.getElementById('ss-year')||{value:new Date().getFullYear()}).value);
  var q=_currentQuarter(month-1);
  var branches=(curUser.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,curUser);});

  var achieved=0;
  var h='';

  branches.forEach(function(b){
    var bid=b.branchId||'';
    var tDoc=_salesTargets.find(function(t){
      return t.year===year&&t.quarter===q&&(bid?t.branchId===bid:t.branchName===b.name);
    });
    var targetSales=tDoc&&tDoc.months&&((tDoc.months[month]||tDoc.months['m'+month])||tDoc.months['m'+month])?parseFloat((tDoc.months[month]||tDoc.months['m'+month]).sales)||0:0;
    var targetAvg=tDoc&&tDoc.months&&((tDoc.months[month]||tDoc.months['m'+month])||tDoc.months['m'+month])?parseFloat((tDoc.months[month]||tDoc.months['m'+month]).avgBill)||0:0;

    var aDoc=_salesActual.find(function(a){
      return a.year===year&&a.month===month&&(bid?a.branchId===bid:a.branchName===b.name);
    });
    var actualSales=aDoc?parseFloat(aDoc.actualSales)||0:null;
    var actualAvg=aDoc?parseFloat(aDoc.actualAvg)||0:null;

    var hasTarget=targetSales>0||targetAvg>0;
    var hasActual=aDoc!==null&&aDoc!==undefined;
    var achSales=hasActual&&targetSales>0?actualSales>=targetSales:null;
    var achAvg=hasActual&&targetAvg>0?actualAvg>=targetAvg:null;

    var overall=null;
    if(hasActual&&hasTarget){
      var conds=[];
      if(targetSales>0)conds.push(achSales);
      if(targetAvg>0)conds.push(achAvg);
      overall=conds.length>0&&conds.every(function(x){return x===true;});
    }
    if(overall===true)achieved++;

    var borderC=!hasTarget?'#E5E5EA':overall===true?'#34C759':overall===false?'#FF3B30':'#F59E0B';
    var bgC=!hasTarget?'#fff':overall===true?'#F0FDF4':overall===false?'#FEF2F2':'#FFFBEB';

    h+='<div style="background:'+bgC+';border-radius:13px;border:2px solid '+borderC+';padding:13px;margin-bottom:10px;">';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:'+(hasTarget?'10px':'0')+'">';
    h+='<div><div style="font-size:14px;font-weight:700;">'+b.name+'</div>';
    if(b.region)h+='<div style="font-size:10px;color:#8E8E93;">'+b.region+'</div>';
    h+='</div>';
    if(!hasTarget){
      h+='<span style="font-size:11px;color:#8E8E93;">لا يوجد هدف</span>';
    } else if(!hasActual){
      h+='<span style="font-size:12px;color:#D97706;font-weight:600;">⏳ لم ترفع النتائج</span>';
    } else {
      h+='<div style="text-align:center;"><div style="font-size:28px;">'+(overall?'✅':'❌')+'</div>';
      h+='<div style="font-size:10px;font-weight:700;color:'+(overall?'#16A34A':'#DC2626')+'">'+(overall?'حققت الهدف':'لم تحقق')+'</div></div>';
    }
    h+='</div>';

    if(hasTarget){
      h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">';
      if(targetSales>0){
        var pct=actualSales!==null&&targetSales>0?Math.round(actualSales/targetSales*100):null;
        var sc=achSales===true?'#16A34A':achSales===false?'#DC2626':'#D97706';
        h+='<div style="background:#fff;border-radius:9px;padding:10px;">';
        h+='<div style="font-size:10px;color:#8E8E93;margin-bottom:3px;">💰 المبيعات</div>';
        h+='<div style="font-size:11px;color:#636366;">الهدف: '+_fmtNum(targetSales)+' ﷼</div>';
        h+='<div style="font-size:15px;font-weight:800;color:'+sc+';">'+(actualSales!==null?_fmtNum(actualSales)+' ﷼':'—')+'</div>';
        if(pct!==null)h+='<div style="font-size:11px;font-weight:600;color:'+sc+';">'+pct+'%</div>';
        if(pct!==null){
          h+='<div style="height:4px;background:#E5E5EA;border-radius:2px;margin-top:5px;overflow:hidden;">';
          h+='<div style="height:100%;width:'+Math.min(100,pct)+'%;background:'+sc+';border-radius:2px;"></div></div>';
        }
        h+='</div>';
      }
      if(targetAvg>0){
        var ac=achAvg===true?'#16A34A':achAvg===false?'#DC2626':'#D97706';
        h+='<div style="background:#fff;border-radius:9px;padding:10px;">';
        h+='<div style="font-size:10px;color:#8E8E93;margin-bottom:3px;">🧾 متوسط الفاتورة</div>';
        h+='<div style="font-size:11px;color:#636366;">الهدف: '+_fmtNum(targetAvg)+' ﷼</div>';
        h+='<div style="font-size:15px;font-weight:800;color:'+ac+';">'+(actualAvg!==null?_fmtNum(actualAvg)+' ﷼':'—')+'</div>';
        h+='</div>';
      }
      h+='</div>';
    }
    h+='</div>';
  });

  // ملخص
  if(branches.length>1){
    var tot=branches.length;
    var sp=Math.round(achieved/tot*100);
    var spc=sp>=80?'#16A34A':sp>=50?'#D97706':'#DC2626';
    h='<div style="background:#fff;border-radius:12px;border:1px solid #E5E5EA;padding:11px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;">'+
      '<div><div style="font-size:13px;font-weight:700;">'+_monthName(month)+' '+year+'</div>'+
      '<div style="font-size:11px;color:#8E8E93;">'+achieved+'/'+tot+' فرع حقق الهدف</div></div>'+
      '<div style="font-size:22px;font-weight:900;color:'+spc+';">'+sp+'%</div>'+
      '</div>'+h;
  }
  body.innerHTML=h;
}

// ══════════════════════════════════════════════════════════
// نظام البونص
// ══════════════════════════════════════════════════════════
// البنود:
// 1. هدف المبيعات (شرط تفعيل) ← salesActual vs salesTargets
// 2. هدف متوسط الفاتورة: 100 نقطة
//    - تجاوز الشهر الماضي بنصف ريال: 50 نقطة
//    - حقق الهدف: 50 نقطة
// 3. رضا العملاء: 100 نقطة
//    - سلبي: −10 نقطة | إيجابي: كل 2 يلغي سلبياً
// 4. جودة التحضير: 100 نقطة
//    - تعليقات المنتج (سلبي): −50 من 50 | تقييمات الموظف (إيجابي/سلبي)
// النسبة = مجموع النقاط / 300 × 100%

var _bonusReviews=[];    // Excel reviews data
