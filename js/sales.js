// ══ صفحة المبيعات عند صالح ══
async function initSalesAdminPage(){
  var body=document.getElementById('sales-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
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
  h+='<div class="d-grid cols-1fr-1fr gap-8 mb-14">';
  h+='<button onclick="openSetTargets()" class="p-11 bg-navy c-fff bd-none r-10 fs-13 fw-700 cur-pointer">'+ic('sales_target')+'تحديد أهداف الربع</button>';
  h+='<button onclick="openUploadActual()" class="p-11 bg-16a34a c-fff bd-none r-10 fs-13 fw-700 cur-pointer">'+ic('chart')+'رفع نتائج الشهر</button>';
  h+='</div>';

  // ── فلتر الشهر ──
  h+='<div class="d-flex gap-8 mb-14 ai-center">';
  h+='<label class="fs-12 fw-600 c-text-2 shrink-0">الشهر:</label>';
  var monthOpts='';
  for(var mi=1;mi<=12;mi++){
    monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+_monthName(mi)+'</option>';
  }
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear+1;yi++){
    yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';
  }
  h+='<select id="sl-month" onchange="renderSalesResults()" class="flex-1 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+monthOpts+'</select>';
  h+='<select id="sl-year" onchange="renderSalesResults()" class="w-80 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+yearOpts+'</select>';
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
  supEmps().forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);}).forEach(function(b){
      allBranches.push({emp:emp,branch:b,branchId:b.branchId||''});
    });
  });

  if(!allBranches.length){
    body.innerHTML='<div class="empty-st"><div class="fs-36">'+ic('sales_target',0,1)+'</div><div class="fs-13 mt-10">لا توجد فروع</div></div>';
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
    h+='<div class="d-flex ai-center jc-space-between mb-8">';
    h+='<div><div class="fs-13 fw-700">'+b.name+'</div>';
    h+='<div class="fs-10 c-text-3">'+emp.name+(b.region?' · '+b.region:'')+'</div></div>';
    if(!hasTarget){
      h+='<span class="fs-11 c-text-3">لا يوجد هدف</span>';
    } else if(!hasActual){
      h+='<span class="fs-11 c-warn fw-600">'+ic('hourglass')+'لم تُرفع النتائج</span>';
    } else {
      h+='<div class="fs-18">'+(overall?'✅':'❌')+'</div>';
    }
    h+='</div>';

    // صفوف المقارنة
    if(hasTarget){
      h+='<div class="d-grid cols-1fr-1fr gap-6">';
      // المبيعات
      if(targetSales>0){
        var sc=achSales===true?'#16A34A':achSales===false?'#DC2626':'#D97706';
        h+='<div class="bg-surface r-8 p-8">';
        h+='<div class="fs-10 c-text-3 mb-2">'+ic('coins')+'المبيعات</div>';
        h+='<div class="fs-11 fw-600 c-text-2">هدف: '+_fmtNum(targetSales)+' ﷼</div>';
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
        h+='<div class="bg-surface r-8 p-8">';
        h+='<div class="fs-10 c-text-3 mb-2">'+ic('income')+'متوسط الفاتورة</div>';
        h+='<div class="fs-11 fw-600 c-text-2">هدف: '+_fmtNum(targetAvg)+' ﷼</div>';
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
    h='<div class="bg-surface r-12 bd-1-solid-border p-12 mb-12 d-flex ai-center jc-space-between">'+
      '<div><div class="fs-13 fw-700">'+_monthName(month)+' '+year+'</div>'+
      '<div class="fs-11 c-text-3">'+'فروع حققت الهدف: '+achieved+' من '+total+'</div></div>'+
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

  var html='<div class="shtitle">'+ic('sales_target')+'تحديد أهداف الربع</div>';
  html+='<div class="d-grid cols-1fr-1fr gap-8 mb-10">';
  html+='<div><label class="flbl">الربع</label><select class="mb-0 finp" id="tq-q" onchange="renderTargetForm()">'+qOpts+'</select></div>';
  html+='<div><label class="flbl">السنة</label><select class="mb-0 finp" id="tq-y" onchange="renderTargetForm()">'+yOpts+'</select></div>';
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
  supEmps().forEach(function(emp){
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
    h+='<div class="bg-surface r-10 p-10 mb-8">';
    h+='<div class="fs-12 fw-700 c-brand mb-8">'+b.name+' <span class="c-text-3 fw-400">'+item.emp.name+'</span></div>';
    h+='<div class="d-grid cols-repeat-3-1fr gap-6">';
    months.forEach(function(m){
      var saved=tDoc&&tDoc.months&&tDoc.months[m]?tDoc.months[m]:{};
      h+='<div>';
      h+='<div class="fs-10 c-text-2 mb-4 ta-center">'+_monthName(m)+'</div>';
      h+='<input id="ts-'+bi+'-'+m+'-s" type="number" placeholder="مبيعات" value="'+(saved.sales||'')+'" class="w-100p bd-1-solid-border r-7 p-5 fs-11 ta-center mb-4 ol-none"/>';
      h+='<input id="ts-'+bi+'-'+m+'-a" type="number" placeholder="متوسط" value="'+(saved.avgBill||'')+'" class="w-100p bd-1-solid-border r-7 p-5 fs-11 ta-center ol-none"/>';
      h+='</div>';
    });
    h+='</div></div>';
  });

  if(!allBranches.length) h='<div class="ta-center c-text-3 p-16 fs-13">لا توجد فروع</div>';
  form.innerHTML=h;
  window._tqBranches=allBranches;
  window._tqMonths=months;
}

async function saveTargets(){
  var q=parseInt((document.getElementById('tq-q')||{value:1}).value);
  var year=parseInt((document.getElementById('tq-y')||{value:new Date().getFullYear()}).value);
  var months=window._tqMonths||_quarterMonths(q);
  var branches=window._tqBranches||[];
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}

  try{await loadSalesData(true);}catch(e){alert('تعذّر الاتصال. لم يُحفظ شيء، الرجاء المحاولة مرة أخرى');if(btn){btn.disabled=false;btn.textContent='حفظ الأهداف';}return;}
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
// ── رفع مبيعات الشهر من ملف: كل صف لفرعه هو ──
// الاسم نفسه أول، ثم نفسه بعد توحيد الكتابة، ثم الكلمات لو ما تنطبق إلا على فرع واحد وصف واحد. واللي ما ينعرف يطلع باسمه، ما ينسكت عنه
function _uaNorm(v){return _normName(String(v||'').replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}));}
function _uaTok(v){return _uaNorm(v).split(' ').filter(Boolean).map(function(t){return t.length>4&&t.indexOf('ال')===0?t.slice(2):t;});}
function _uaNear(a,b){
  var x=_uaTok(a),y=_uaTok(b),num=function(t){return t.filter(function(w){return w.length<2||/\d/.test(w);}).sort().join();};
  if(!x.length||!y.length||num(x)!==num(y))return false; // «بريدة 1» مو «بريدة 2»
  var s=x.length<=y.length?x:y,l=s===x?y:x;
  return s.some(function(w){return w.length>1&&!/\d/.test(w);})&&s.every(function(w){return l.indexOf(w)>-1;});
}
function _uaKey(b){return b.bid||b.branch.name;}
function _uaMatch(rows,branches){
  rows=rows.filter(function(r){return r.sales;}).concat(rows.filter(function(r){return !r.sales;})); // صف فيه مبلغ قبل صف مكرر بدون مبلغ
  var seen={},all=branches.filter(function(b){var k=_uaKey(b);return seen[k]?false:(seen[k]=1);}),used={},ok=[],miss=[],left=rows;
  [function(a,b){return a===b;},function(a,b){return !!_uaNorm(a)&&_uaNorm(a)===_uaNorm(b);}].forEach(function(eq){
    left=left.filter(function(r){
      var c=all.filter(function(b){return eq(String(b.branch.name).trim(),r.name);});
      if(!c.length)return true;
      if(c.length>1){miss.push({name:r.name,why:'أكثر من فرع في النظام بهذا الاسم'});return false;}
      if(used[_uaKey(c[0])]){if(r.sales||r.bad)miss.push({name:r.name,why:'مكرر في الملف، وحُسب الصف الأول'});return false;}
      used[_uaKey(c[0])]=1;ok.push({b:c[0],r:r});return false;
    });
  });
  var free=all.filter(function(b){return !used[_uaKey(b)];}),cand=left.map(function(r){return free.filter(function(b){return _uaNear(b.branch.name,r.name);});});
  left.forEach(function(r,i){
    var c=cand[i],one=c.length===1&&cand.filter(function(x){return x.indexOf(c[0])>-1;}).length===1;
    if(one){used[_uaKey(c[0])]=1;ok.push({b:c[0],r:r,near:1});}
    else if(r.sales||r.bad)miss.push({name:r.name,why:c.length?'الاسم لا يطابق فرعاً واحداً بوضوح':'لا يوجد فرع بهذا الاسم'});
  });
  return {ok:ok,miss:miss};
}
// فروع في النظام بدون نتيجة (بدون المعمل)
function _uaNone(parsed,miss){
  var has={};parsed.forEach(function(p){has[p.branchId||p.branchName]=1;});(miss||[]).forEach(function(m){if(m.key)has[m.key]=1;});
  return _allSiteBranches().filter(function(b){var k=_uaKey(b);return has[k]?false:(has[k]=1);}).map(function(b){return b.branch.name;});
}
function _uaMissLines(pre){
  var m=window._parsedMiss||{miss:[],none:[]},o=[];
  if(m.miss.length)o.push((pre?'لن يُحفظ من الملف: ':'لم يُحفظ من الملف: ')+m.miss.map(function(x){return x.name+' ('+x.why+')';}).join('، '));
  if(m.none.length)o.push('فروع بدون نتيجة: '+m.none.join('، '));
  if((m.near||[]).length)o.push('اسم مختلف في الملف، الرجاء التأكد: '+m.near.map(function(x){return x.rec.branchName+' من صف «'+x.file+'»';}).join('، '));
  return o;
}
function _allSiteBranches(){
  var out=[];
  supEmps().forEach(function(emp){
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
  preview.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  await loadAppCfg(true);
  var imp=await _loadImport('sales',year,month);
  if(!imp||!imp.rows||!imp.rows.length){
    preview.innerHTML='<div class="c-warn fs-12 p-8">'+ic('alert')+'لا توجد بيانات '+_monthName(month)+' '+year+' في نظام التقارير. تُكتب بيانات الشهر يوم 1 من الشهر التالي.</div>';
    return;
  }
  var names=imp.rows.map(function(r){return r.name;});
  var map=_branchMap();
  window._impSales={rows:imp.rows,names:names,month:month,year:year,updatedAt:imp.updatedAt||''};
  var h='<div class="fs-11 c-text-2 mb-6">المصدر: '+(imp.source||'نظام التقارير')+(imp.updatedAt?' · آخر تحديث '+String(imp.updatedAt).slice(0,16).replace('T',' '):'')+'</div>';
  h+='<div class="fs-11 c-text-2 mb-8">الرجاء التأكد من ربط كل فرع باسمه الصحيح، ثم الضغط على «اعتماد».</div>';
  _allSiteBranches().forEach(function(item,idx){
    var saved=(map[item.bid||item.branch.name]||{}).sales;
    var pick=saved&&names.indexOf(saved)>-1?saved:_matchExt(item.branch.name,names);
    h+='<div class="d-flex ai-center gap-8 p-5-0 bdb-1-solid-border">';
    h+='<span class="fs-12 fw-600 flex-1">'+item.branch.name+'</span>';
    h+='<select class="m-0 flex-1 fs-12 p-6 finp imp-sel" data-idx="'+idx+'"><option value="">— بدون —</option>'+
      names.map(function(n){return '<option'+(n===pick?' selected':'')+'>'+n+'</option>';}).join('')+'</select></div>';
  });
  h+='<button onclick="applySalesImport()" class="w-100p mt-10 p-10 bg-navy c-fff bd-none r-10 fs-13 fw-700 cur-pointer">اعتماد</button>';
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
  if(!parsed.length){alert('لا يوجد أي فرع مربوط');return;}
  await _saveBranchMap('sales',pairs);
  var ms=imp.rows.filter(function(r){return !used[r.name]&&Number(r.sales);}).map(function(r){return {name:r.name,why:'غير مربوط بفرع'};});
  window._parsedMiss={miss:ms,none:_uaNone(parsed,ms),near:[]};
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

  var html='<div class="shtitle">'+ic('chart')+'رفع نتائج الشهر</div>';
  html+='<div class="d-grid cols-1fr-1fr gap-8 mb-10">';
  html+='<div><label class="flbl">الشهر</label><select class="mb-0 finp" id="ua-month">'+monthOpts+'</select></div>';
  html+='<div><label class="flbl">السنة</label><select class="mb-0 finp" id="ua-year">'+yearOpts+'</select></div>';
  html+='</div>';
  html+='<button onclick="importSalesFromSystem()" class="w-100p p-11 bg-brand-soft c-brand bd-none r-10 fs-13 fw-700 cur-pointer mb-10">'+ic('download')+'استيراد من نظام التقارير (فودكس + رتم)</button>';
  html+='<label class="flbl">أو ملف Excel</label>';
  html+='<div class="bg-surface bd-2-dashed-border-2 r-10 p-20 ta-center mb-10 cur-pointer" onclick="document.getElementById(\'ua-file\').click()">';
  html+='<div class="fs-28 mb-6">'+ic('folder',0,1)+'</div>';
  html+='<div class="fs-12 c-text-2" id="ua-file-label">اختيار ملف Excel</div>';
  html+='</div>';
  html+='<input type="file" id="ua-file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="handleExcelFile(this)"/>';
  html+='<div id="ua-preview" class="maxh-200 ofy-auto mb-8"></div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveActualData()" disabled>حفظ النتائج</button></div>';
  window._parsedActual=null;window._parsedMiss=null;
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
      var encodings=(data[0]===0x50&&data[1]===0x4B)||(data[0]===0xD0&&data[1]===0xCF)?[]:['utf-8','windows-1256','utf-16le'];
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
      document.getElementById('ua-preview').innerHTML='<div class="c-bad fs-12">خطأ في قراءة الملف: '+err.message+'</div>';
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
      rows.push((sep===','?line.replace(/\r$/,'').match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(function(c){return c.replace(/,$/,'');}):line.split(sep)).map(function(c){return c.replace(/^"|"$/g,'').trim();}));
    }
  });
  return rows;
}

function parseExcelRows(rows){
  var preview=document.getElementById('ua-preview');
  if(!rows||rows.length<2){
    if(preview)preview.innerHTML='<div class="c-bad fs-12">لم تُقرأ أي بيانات</div>';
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
    if(preview)preview.innerHTML='<div class="c-bad fs-12">'+ic('alert')+'لم يتم العثور على أعمدة: الفرع / صافي المبيعات</div>';
    return;
  }
  console.log('header row:'+headerRowIdx+' branch:'+colBranch+' sales:'+colSales+' avg:'+colAvg);

  // ── اقرأ البيانات من بعد header ──
  var allBranches=[];
  supEmps().forEach(function(emp){
    (emp.branches||[]).filter(function(b){return b&&b.name&&!_isOvCopy(b,emp);}).forEach(function(b){
      allBranches.push({branch:b,bid:b.branchId||'',emp:emp});
    });
  });

  var list=[],hdr=String(rows[headerRowIdx][colBranch]||'').trim();
  for(var ri2=headerRowIdx+1;ri2<rows.length;ri2++){
    var row2=rows[ri2];
    if(!row2||!row2.length)continue;
    var branchName=String(row2[colBranch]||'').trim();
    if(!branchName||branchName===hdr||/^(ال)?(اجمالي|مجموع)|^(grand )?total/i.test(_normName(branchName)))continue;
    var raw=String(row2[colSales]||'').replace(/[,\s]/g,'').trim();
    list.push({name:branchName,sales:parseFloat(raw)||0,bad:!!raw&&isNaN(parseFloat(raw)),
      avg:colAvg>-1?parseFloat(String(row2[colAvg]||'').replace(/[,\s]/g,''))||0:0});
  }
  var res=_uaMatch(list,allBranches),parsed=[];
  res.ok.forEach(function(o){
    if(!o.r.sales){res.miss.push({name:o.b.branch.name,why:o.r.bad?'المبلغ غير مقروء':'المبيعات صفر',key:_uaKey(o.b)});return;}
    var rec={branchName:o.b.branch.name,branchId:o.b.bid,empId:o.b.emp.id,actualSales:o.r.sales,actualAvg:o.r.avg};
    parsed.push(rec);if(o.near)res.near=(res.near||[]).concat({rec:rec,file:o.r.name});
  });
  window._parsedMiss={miss:res.miss,none:_uaNone(parsed,res.miss),near:res.near||[]};

  window._parsedActual=parsed;
  var fok=document.getElementById('fok');if(fok)fok.disabled=parsed.length===0;

  if(!parsed.length){
    if(preview)preview.innerHTML='<div class="c-warn fs-12 p-8">'+ic('alert')+'لم يتم التعرف على أي فرع</div>'+_uaMissLines(1).map(function(x){return '<div class="c-warn fs-11 mb-6">'+esc(x)+'</div>';}).join('');
    return;
  }
  renderParsedPreview();
}

function renderParsedPreview(){
  var preview=document.getElementById('ua-preview');
  var parsed=window._parsedActual||[];
  if(!preview||!parsed.length)return;
  var h='<div class="fs-11 fw-700 c-brand mb-6">✓ '+arC(parsed.length,'فرع')+' — ✏️ لتعديل أي قراءة</div>';
  h+=_uaMissLines(1).map(function(x){return '<div class="c-warn fs-11 mb-6">'+ic('alert')+esc(x)+'</div>';}).join('');
  var near=(window._parsedMiss||{}).near||[];
  parsed.forEach(function(r,idx){
    h+='<div class="d-flex ai-center jc-space-between p-6-0 bdb-1-solid-border">';
    var nr=near.find(function(x){return x.rec===r;});
    h+='<span class="fs-12 fw-600 flex-1">'+esc(r.branchName)+(nr?'<br/><span class="fs-10 c-text-2">الاسم في الملف: '+esc(nr.file)+'</span>':'')+'</span>';
    h+='<div class="ta-left ml-8">';
    h+='<div class="fs-11 c-ok">'+Number(r.actualSales).toLocaleString('ar-SA')+' ﷼</div>';
    h+='<div class="fs-10 c-text-2">متوسط: '+r.actualAvg.toFixed(2)+'</div></div>';
    h+='<button onclick="editParsedRow('+idx+')" class="mr-6 p-4-8 bg-surface-2 bd-none r-6 fs-12 cur-pointer">'+ic('edit',0,1)+'</button>';
    h+='</div>';
  });
  preview.innerHTML=h;
}

async function saveActualData(){
  var month=parseInt((document.getElementById('ua-month')||{value:1}).value);
  var year=parseInt((document.getElementById('ua-year')||{value:new Date().getFullYear()}).value);
  var data=window._parsedActual;
  if(!data||!data.length){alert('لا توجد بيانات');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}

  try{await loadSalesData(true);}catch(e){alert('تعذّر الاتصال. لم يُحفظ شيء، الرجاء المحاولة مرة أخرى');if(btn){btn.disabled=false;btn.textContent='حفظ النتائج';}return;} // جهاز ثانٍ قد يكون حفظ الشهر نفسه قبل قليل
  var saved=0, bad=[];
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
    }catch(e){console.error('Save error for '+row.branchName+':',e);bad.push(row.branchName);}
  }
  closeM();
  renderSalesResults();
  alert([(saved?'✓ ':'')+'تم حفظ '+arC(saved,'فرع',1)].concat(bad.length?['تعذّر حفظ: '+bad.join('، ')+'. الرجاء رفع الملف مرة أخرى']:[],_uaMissLines()).join('\n'));
}

// ══ صفحة المبيعات عند المشرف ══
async function initSupSalesPage(body){
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  if(!curUser)return;
  await Promise.all([loadSalesData(),_isAdmUser()&&!_brDir?brDirLoad():null]);
  if(_isAdmUser()&&window._supModId!=='sales_target')return;
  renderSupSalesPage(body);
}
// المشرف: فروعه. قسم التسويق: كل الفروع من دليل الفروع، للاطلاع فقط (هذه الصفحة ما فيها أي حفظ)
function _ssBranches(){
  if(_isAdmUser())return _reqAllBranches().filter(function(b){return !/معمل/.test(b.name);}).map(function(b){return {branchId:b.id===b.name?'':b.id,name:b.name};});
  return (curUser.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,curUser);});
}

function renderSupSalesPage(body){
  var now=new Date();
  var curMonth=now.getMonth()+1;
  var curYear=now.getFullYear();
  var curQ=_currentQuarter(now.getMonth());

  var branches=_ssBranches();
  if(!branches.length){
    body.innerHTML='<div class="empty-st"><div class="fs-40">'+ic('sales_target',0,1)+'</div><div class="fs-13 mt-10">لا توجد فروع</div></div>';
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
  h+='<div class="d-flex bd-1-solid-border r-10 of-hidden mb-14">';
  h+='<button id="stab-month" onclick="switchSalesTabMonth()" class="flex-1 p-9 bg-navy c-fff bd-none fs-12 fw-700 cur-pointer">'+ic('calendar')+'نتائج الشهر</button>';
  h+='<button id="stab-quarter" onclick="switchSalesTabQuarter()" class="flex-1 p-9 bg-surface-2 c-text-2 bd-none fs-12 fw-600 cur-pointer">'+ic('calendar')+'أهداف الربع</button>';
  h+='</div>';

  // ── فلاتر ──
  h+='<div id="ss-month-filters" class="d-flex gap-8 mb-14 ai-center">';
  h+='<select id="ss-month" onchange="renderSupSalesResults()" class="flex-1 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+monthOpts+'</select>';
  h+='<select id="ss-year" onchange="renderSupSalesResults()" class="w-80 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+yearOpts+'</select>';
  h+='</div>';

  h+='<div id="ss-quarter-filters" style="display:none;flex;gap:8px;margin-bottom:14px;align-items:center;">';
  h+='<select id="ss-q" onchange="renderSupQuarterTargets()" class="flex-1 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+qOpts+'</select>';
  h+='<select id="ss-qyear" onchange="renderSupQuarterTargets()" class="w-80 bd-1-solid-border r-8 p-7 fs-12 bg-surface-2 ol-none">'+yearOpts+'</select>';
  h+='</div>';

  h+='<div id="sup-sales-results"></div>';
  body.innerHTML=h;
  window._salesTab='month';
  renderSupSalesResults();
}

function switchSalesTabMonth(){switchSalesTab('month');}
function switchSalesTabQuarter(){switchSalesTab('quarter');}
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
  var branches=_ssBranches();

  var h='<div class="sechd">أهداف Q'+q+' — '+year+'</div>';

  branches.forEach(function(b){
    var bid=b.branchId||'';
    var tDoc=_salesTargets.find(function(t){
      return t.year===year&&t.quarter===q&&(bid?t.branchId===bid:t.branchName===b.name);
    });

    h+='<div class="bg-surface r-12 bd-1-solid-border p-12 mb-10">';
    h+='<div class="fs-13 fw-700 mb-10 c-brand">'+b.name+(b.region?' <span class="c-text-3 fw-400 fs-11">'+b.region+'</span>':'')+'</div>';

    if(!tDoc){
      h+='<div class="fs-12 c-text-3 ta-center p-8">لم تُحدد أهداف هذا الربع بعد</div>';
    } else {
      h+='<div class="d-grid cols-repeat-3-1fr gap-6">';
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
          if(hasSales)conds.push((parseFloat(aDoc.actualSales)||0)>=(parseFloat(ms.sales)||0));
          if(hasAvg)conds.push((parseFloat(aDoc.actualAvg)||0)>=(parseFloat(ms.avgBill)||0));
          achieved=conds.every(function(x){return x;});
        }

        var borderC=achieved===true?'#34C759':achieved===false?'#FF3B30':isCurrent?'#003B72':'#E5E5EA';
        var bgC=achieved===true?'#F0FDF4':achieved===false?'#FEF2F2':isCurrent?'#E8EFF8':'#F9F9FB';
        var statusIcon=achieved===true?'✅':achieved===false?'❌':isCurrent?'🔄':'';

        h+='<div style="background:'+bgC+';border-radius:9px;border:1.5px solid '+borderC+';padding:9px;">';
        h+='<div class="d-flex ai-center jc-space-between mb-5">';
        h+='<div class="fs-11 fw-700 c-text">'+_monthName(m)+'</div>';
        if(statusIcon)h+='<div class="fs-14">'+statusIcon+'</div>';
        h+='</div>';
        if(hasSales){
          h+='<div class="fs-9 c-text-3">'+ic('coins')+'مبيعات</div>';
          h+='<div class="fs-12 fw-700 c-text">'+_fmtNum(ms.sales)+'</div>';
          if(aDoc&&aDoc.actualSales){
            var pct2=Math.round((parseFloat(aDoc.actualSales)||0)/(parseFloat(ms.sales)||1)*100);
            h+='<div style="font-size:10px;color:'+(achieved===true?'#16A34A':'#DC2626')+';">'+_fmtNum(aDoc.actualSales)+' ('+pct2+'%)</div>';
          }
        }
        if(hasAvg){
          h+='<div class="fs-9 c-text-3 mt-3">'+ic('income')+'متوسط</div>';
          h+='<div class="fs-12 fw-700 c-text">'+_fmtNum(ms.avgBill)+'</div>';
          if(aDoc&&aDoc.actualAvg){
            h+='<div style="font-size:10px;color:'+(achAvg2(aDoc,ms)?'#16A34A':'#DC2626')+';">'+_fmtNum(aDoc.actualAvg)+'</div>';
          }
        }
        if(!hasSales&&!hasAvg){
          h+='<div class="fs-11 c-text-3 ta-center p-4">لا هدف</div>';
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
  var branches=_ssBranches();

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
    h+='<div><div class="fs-14 fw-700">'+b.name+'</div>';
    if(b.region)h+='<div class="fs-10 c-text-3">'+b.region+'</div>';
    h+='</div>';
    if(!hasTarget){
      h+='<span class="fs-11 c-text-3">لا يوجد هدف</span>';
    } else if(!hasActual){
      h+='<span class="fs-12 c-warn fw-600">'+ic('hourglass')+'لم تُرفع النتائج</span>';
    } else {
      h+='<div class="ta-center"><div class="fs-28">'+(overall?'✅':'❌')+'</div>';
      h+='<div style="font-size:10px;font-weight:700;color:'+(overall?'#16A34A':'#DC2626')+'">'+(overall?'حققت الهدف':'لم تحقق')+'</div></div>';
    }
    h+='</div>';

    if(hasTarget){
      h+='<div class="d-grid cols-1fr-1fr gap-8">';
      if(targetSales>0){
        var pct=actualSales!==null&&targetSales>0?Math.round(actualSales/targetSales*100):null;
        var sc=achSales===true?'#16A34A':achSales===false?'#DC2626':'#D97706';
        h+='<div class="bg-surface r-9 p-10">';
        h+='<div class="fs-10 c-text-3 mb-3">'+ic('coins')+'المبيعات</div>';
        h+='<div class="fs-11 c-text-2">الهدف: '+_fmtNum(targetSales)+' ﷼</div>';
        h+='<div style="font-size:15px;font-weight:800;color:'+sc+';">'+(actualSales!==null?_fmtNum(actualSales)+' ﷼':'—')+'</div>';
        if(pct!==null)h+='<div style="font-size:11px;font-weight:600;color:'+sc+';">'+pct+'%</div>';
        if(pct!==null){
          h+='<div class="h-4 bg-border r-2 mt-5 of-hidden">';
          h+='<div style="height:100%;width:'+Math.min(100,pct)+'%;background:'+sc+';border-radius:2px;"></div></div>';
        }
        h+='</div>';
      }
      if(targetAvg>0){
        var ac=achAvg===true?'#16A34A':achAvg===false?'#DC2626':'#D97706';
        h+='<div class="bg-surface r-9 p-10">';
        h+='<div class="fs-10 c-text-3 mb-3">'+ic('income')+'متوسط الفاتورة</div>';
        h+='<div class="fs-11 c-text-2">الهدف: '+_fmtNum(targetAvg)+' ﷼</div>';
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
    h='<div class="bg-surface r-12 bd-1-solid-border p-11 mb-12 d-flex ai-center jc-space-between">'+
      '<div><div class="fs-13 fw-700">'+_monthName(month)+' '+year+'</div>'+
      '<div class="fs-11 c-text-3">فروع حققت الهدف: '+achieved+'/'+tot+'</div></div>'+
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
