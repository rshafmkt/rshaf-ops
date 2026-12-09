// ── تسجيل الدخول ──
function gdriveSignIn(cb){
  if(_gToken){if(cb)cb();return;}
  try{
    google.accounts.oauth2.initTokenClient({
      client_id:GDRIVE_CLIENT_ID,
      scope:GDRIVE_SCOPE,
      callback:function(r){
        if(r.error){alert('فشل الدخول: '+r.error);return;}
        _gToken=r.access_token;
        if(cb)cb();
      }
    }).requestAccessToken();
  }catch(e){alert('خطأ: '+e.message);}
}

// ── Drive helpers ──
async function gdriveFindFolder(name,parentId){
  var q="name='"+name.replace(/'/g,"\'")+"' and mimeType='application/vnd.google-apps.folder' and trashed=false and '"+parentId+"' in parents";
  var r=await fetch('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&fields=files(id)',{headers:{'Authorization':'Bearer '+_gToken}});
  var d=await r.json();return d.files&&d.files[0]?d.files[0].id:null;
}
async function gdriveCreateFolder(name,parentId){
  var r=await fetch('https://www.googleapis.com/drive/v3/files',{
    method:'POST',headers:{'Authorization':'Bearer '+_gToken,'Content-Type':'application/json'},
    body:JSON.stringify({name:name,mimeType:'application/vnd.google-apps.folder',parents:[parentId]})
  });
  var d=await r.json();return d.id;
}
async function gdriveGetOrCreate(name,parentId){
  var ex=await gdriveFindFolder(name,parentId);
  return ex||await gdriveCreateFolder(name,parentId);
}
async function gdriveUpload(name,html,folderId){
  // رفع HTML وتحويله لـ Google Doc تلقائياً (يدعم العربية ويفتح مباشرة)
  var cleanName=name.replace(/\.html$/,'');
  var boundary='rshaf_bdry_'+Date.now();
  var meta=JSON.stringify({name:cleanName,mimeType:'application/vnd.google-apps.document',parents:[folderId]});
  var enc=new TextEncoder();
  var metaBytes=enc.encode('--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+meta+'\r\n');
  var htmlBytes=enc.encode('--'+boundary+'\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n'+html+'\r\n--'+boundary+'--');
  var body=new Uint8Array(metaBytes.byteLength+htmlBytes.byteLength);
  body.set(metaBytes,0);body.set(htmlBytes,metaBytes.byteLength);
  var resp=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&convert=true',{
    method:'POST',
    headers:{'Authorization':'Bearer '+_gToken,'Content-Type':'multipart/related; boundary='+boundary},
    body:body
  });
  var res=await resp.json();
  if(res.error)throw new Error(res.error.message);
  return res;
}

// ── HTML base ──
function reportHTML(title,supName,month,year,body){
  return '<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><style>'+
    'body{font-family:Arial,sans-serif;padding:20px;direction:rtl;color:#1C1C1E}'+
    'h1{font-size:18px;color:#1A4A7A}h2{font-size:14px;color:#003B72;margin-top:16px}'+
    '.sub{font-size:12px;color:#8E8E93;margin-bottom:16px}'+
    'table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}'+
    'th{background:#1A4A7A;color:#fff;padding:7px;text-align:right}'+
    'td{padding:6px;border-bottom:1px solid #E5E5EA}'+
    '.ok{color:#16A34A;font-weight:700}.fail{color:#DC2626;font-weight:700}'+
    '.footer{margin-top:24px;font-size:10px;color:#8E8E93;border-top:1px solid #E5E5EA;padding-top:8px;text-align:center}'+
    '</style></head><body>'+
    '<h1>'+title+'</h1>'+
    '<div class="sub">'+supName+' · '+_monthName(month)+' '+year+'</div>'+
    body+
    '<div class="footer">نظام رشف · '+new Date().toLocaleDateString('ar-SA')+'</div>'+
    '</body></html>';
}

// ── محتوى كل تقرير ──
function rptEmpEvals(emp,month,year){
  var mk=year+'-'+String(month).padStart(2,'0');
  var ev=(window._empEvals||[]).filter(function(e){return e.supervisorId===emp.id&&(e.date||'').startsWith(mk);});
  if(!ev.length)return [];
  var rows=[['الموظف','التاريخ','النقاط','النسبة','التقدير']];
  ev.forEach(function(e){rows.push([e.subName,e.date,e.total+'/'+e.maxPts,e.pct+'%',e.grade]);});
  return rows;
}

function rptBranchEvals(emp,month,year){
  var mk=year+'-'+String(month).padStart(2,'0');
  var ev=(window._branchEvals||[]).filter(function(e){return e.supervisorId===emp.id&&(e.date||'').startsWith(mk)&&e.formType==='branch_eval';});
  if(!ev.length)return [];
  var rows=[['الفرع','الوردية','التاريخ','النسبة','التقدير']];
  ev.forEach(function(e){rows.push([e.branchName,e.shift==='morning'?'صباحي':'مسائي',e.date,e.pct+'%',e.grade]);});
  return rows;
}

function rptDaily(emp,month,year){
  var de=evalDailyReports(emp,year,month-1);
  return [['البند','القيمة'],['أيام العمل',de.workDaysInMonth],['التقارير المرفوعة',de.passedDays],['النسبة',de.pct+'%']];
}

function rptVisits(emp,month,year){
  var mk=year+'-'+String(month).padStart(2,'0');
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);});
  var rows=[['الفرع','الزيارات','الهدف','النسبة']];
  var totV=0,totT=0;
  branches.forEach(function(b,i){
    var bid=b.branchId||'';
    var v=(visitsList||[]).filter(function(x){return x.empId===emp.id&&vMatchBranch(x,bid,i)&&(x.date||'').startsWith(mk);}).length;
    var t=((b.targetMorning||0)+(b.targetEvening||0))*4;
    var pct=t>0?Math.min(100,Math.round(v/t*100)):0;
    totV+=v;totT+=t;
    rows.push([b.name,v,t,pct+'%']);
  });
  var tp=totT>0?Math.min(100,Math.round(totV/totT*100)):0;
  rows.push(['الإجمالي',totV,totT,tp+'%']);
  return rows;
}

function rptHousing(emp,month,year){
  var mk=year+'-'+String(month).padStart(2,'0');
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&(b.housingRequired||0)>0&&!_isOvCopy(b,emp);});
  if(!branches.length)return [];
  var rows=[['الفرع','المطلوب','المرفوع','الحالة']];
  branches.forEach(function(b,i){
    var bid=b.branchId||'';
    var done=(window._housingEvals||[]).filter(function(e){return e.supervisorId===emp.id&&eBranchMatch(e,bid,i)&&(e.date||'').startsWith(mk);}).length;
    var req=b.housingRequired||1;
    rows.push([b.name,req,done,done>=req?'مكتمل':'لم يكتمل']);
  });
  return rows;
}

function rptWarehouse(emp,month,year){
  var mk=year+'-'+String(month).padStart(2,'0');
  var ev=(window._warehouseEvals||[]).filter(function(e){return (e.date||'').startsWith(mk);});
  if(!ev.length)return [];
  var rows=[['التاريخ','المطابق','النسبة','التقدير']];
  ev.forEach(function(e){rows.push([e.date,e.yes+'/'+e.total,e.pct+'%',e.grade]);});
  return rows;
}

function rptWAIssues(emp,month,year){
  var mk=year+'-'+String(month).padStart(2,'0');
  var wa=(_waRecords||[]).filter(function(r){return r.empId===emp.id&&(r.date||'').startsWith(mk);});
  var is=(_issues||[]).filter(function(r){return r.empId===emp.id&&(r.date||'').startsWith(mk);});
  var rows=[['النوع','التفاصيل','التاريخ','الخصم']];
  wa.forEach(function(r){rows.push(['واتس',r.note+(r.groupName?' ('+r.groupName+')':''),r.date,'−'+r.deduction]);});
  is.forEach(function(r){rows.push(['مشكلة',r.empName+': '+r.issue,r.date,'−'+r.deduction]);});
  return rows;
}

function rptBonus(emp,month,year){
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);});
  var rows=[['الفرع','التارقت','المبيعات','رضا العملاء','الخدمة','البونص']];
  branches.forEach(function(b){
    var bid=b.branchId||'';
    var r=calcBranchBonus(b,bid,month,year);
    var key=(bid||b.name)+'_'+year+'_'+month;
    var d=_bonusData[key]||{};
    var srvPts=Math.max(0,100-(parseInt(d.excelNeg)||0)*5);
    var total=r.avgPts+r.satisfactionPts+srvPts;
    var pct=r.salesAchieved?Math.min(100,Math.round(total/3)):0;
    rows.push([b.name,r.salesAchieved?'حقق':'لم يحقق',
      r.actualSales!==null?Number(r.actualSales).toLocaleString('ar-SA'):'—',
      r.satisfactionPts+'/100',srvPts+'/100',pct+'%']);
  });
  return rows;
}

// ── الإغلاق الشهري الرئيسي ──
async function runMonthlyArchive(month,year,logEl){
  function log(msg,cls){
    if(!logEl)return;
    var d=document.createElement('div');
    d.textContent=msg;
    d.style.color=cls==='ok'?'#16A34A':cls==='err'?'#DC2626':'#1C1C1E';
    logEl.appendChild(d);logEl.scrollTop=logEl.scrollHeight;
  }

  try{
    log('🔑 تسجيل الدخول لـ Google Drive...');
    await new Promise(function(res,rej){gdriveSignIn(function(){res();});setTimeout(function(){rej(new Error('timeout'));},30000);});
    log('✓ تم الدخول','ok');

    // تحميل البيانات
    log('📥 جاري تحميل البيانات...');
    var results=await Promise.all([
      fbGet('employees'),fbGet('subEmployees'),fbGet('visits2'),
      fbGet('empEvals'),fbGet('branchEvals'),fbGet('housingEvals'),
      fbGet('warehouseEvals'),fbGet('waRecords'),fbGet('empIssues'),
      fbGet('bonusData'),fbGet('dailyReports')
    ]);
    emps=results[0];subs=results[1];visitsList=results[2];
    window._empEvals=results[3];window._branchEvals=results[4];
    window._housingEvals=results[5];window._warehouseEvals=results[6];
    _waRecords=results[7];_issues=results[8];
    _bonusData={};(results[9]||[]).forEach(function(d){_bonusData[(d.branchId||d.branchName)+'_'+d.year+'_'+d.month]=d;});
    window._dailyReports=results[10];
    log('✓ تم تحميل البيانات','ok');

    // إنشاء هيكل المجلدات: رشف → السنة → الشهر → المشرف
    log('📁 إنشاء هيكل المجلدات...');
    var yearFolderId=await gdriveGetOrCreate(String(year),GDRIVE_ROOT);
    var monthFolderId=await gdriveGetOrCreate(_monthName(month)+' '+year,yearFolderId);
    log('✓ المجلدات جاهزة','ok');

    // توليد تقارير كل مشرف
    for(var ei=0;ei<emps.length;ei++){
      var emp=emps[ei];
      log('👤 '+emp.name+'...');
      var supFolderId=await gdriveGetOrCreate(emp.name,monthFolderId);
      var wSup=getWarehouseSup&&getWarehouseSup();

      var reports=[
        {name:'تقييمات الموظفين',fn:rptEmpEvals},
        {name:'تقييمات الفروع',fn:rptBranchEvals},
        {name:'التقارير اليومية',fn:rptDaily},
        {name:'ملخص الزيارات الأسبوعية',fn:rptVisits},
        {name:'سكن العاملين',fn:rptHousing},
        {name:'ملخص الواتس ومشاكل الموظفين',fn:rptWAIssues},
        {name:'ملخص البونص',fn:rptBonus},
      ];

      // إضافة تقرير المستودع إذا كان المشرف مسؤولاً عنه
      if(wSup&&wSup.id===emp.id){
        reports.splice(4,0,{name:'تقرير المستودع',fn:rptWarehouse});
      }

      // إضافة تقرير المعمل إذا عنده فرع معمل
      var hasLab=(emp.branches||[]).some(function(b){return b&&(b.isLabBranch||b.name.includes('معمل'));});
      if(hasLab){
        reports.splice(4,0,{name:'تقرير المعمل',fn:function(e,m,y){
          var mk=y+'-'+String(m).padStart(2,'0');
          var ev=(window._branchEvals||[]).filter(function(x){return x.supervisorId===e.id&&(x.date||'').startsWith(mk)&&x.formType==='lab_facility';});
          if(!ev.length)return '<p style="color:#8E8E93">لا توجد تقارير معمل</p>';
          var h='<table><tr><th>التاريخ</th><th>المطابق</th><th>النسبة</th><th>التقدير</th></tr>';
          ev.forEach(function(x){h+='<tr><td>'+x.date+'</td><td>'+x.yes+'/'+x.total+'</td><td class="'+(x.pct>=70?'ok':'fail')+'">'+x.pct+'%</td><td>'+x.grade+'</td></tr>';});
          return h+'</table>';
        }});
      }

      // كل قسم في مجلد خاص — HTML مع دعم العربية
      for(var ri=0;ri<reports.length;ri++){
        var rpt=reports[ri];
        try{
          var content=rpt.fn(emp,month,year);
          var hasData=false;
          if(Array.isArray(content)&&content.length>1)hasData=true;
          else if(typeof content==='string'&&content.length>50&&!content.includes('لا توجد'))hasData=true;
          if(!hasData){log('  ⏭ '+rpt.name+': لا توجد بيانات');continue;}
          var tableHTML='';
          if(Array.isArray(content)){
            var hdr=content[0];
            var bodyRows=content.slice(1);
            tableHTML='<table><thead><tr>'+hdr.map(function(h){return '<th>'+h+'</th>';}).join('')+'</tr></thead><tbody>';
            bodyRows.forEach(function(row,ri2){
              tableHTML+='<tr class="'+(ri2%2===0?'even':'odd')+'">'+row.map(function(cell){return '<td>'+(cell||'—')+'</td>';}).join('')+'</tr>';
            });
            tableHTML+='</tbody></table>';
          } else {
            tableHTML=content;
          }
          var fullHTML='<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>'+rpt.name+'</title>'+
            '<style>@import url(https://fonts.googleapis.com/css2?family=Cairo:wght@400;700^ display=swap);'+
            'body{font-family:Cairo,Arial,sans-serif;direction:rtl;padding:20px;color:#1C1C1E;}'+
            'h1{font-size:18px;color:#1A4A7A;border-bottom:3px solid #1A4A7A;padding-bottom:8px;margin-bottom:4px;}'+
            '.sub{font-size:12px;color:#8E8E93;margin-bottom:20px;}'+
            'table{width:100%;border-collapse:collapse;}'+
            'th{background:#1A4A7A;color:#fff;padding:9px 12px;text-align:right;font-size:12px;}'+
            'td{padding:8px 12px;font-size:12px;border-bottom:1px solid #E5E5EA;text-align:right;}'+
            'tr.even td{background:#F9F9FB;}'+
            '.footer{margin-top:24px;font-size:10px;color:#8E8E93;border-top:1px solid #E5E5EA;padding-top:8px;text-align:center;}'+
            '@media print{@page{margin:1.5cm;size:A4;}}</style></head><body>'+
            '<h1>'+rpt.name+'</h1>'+
            '<div class="sub">'+emp.name+' · '+_monthName(month)+' '+year+'</div>'+
            tableHTML+
            '<div class="footer">نظام رشف · '+_monthName(month)+' '+year+'</div>'+
            '</body></html>';
          var sectionFolderId=await gdriveGetOrCreate(rpt.name,supFolderId);
          await gdriveUpload(rpt.name+' - '+_monthName(month)+' '+year,fullHTML,sectionFolderId);
          log('  ✓ '+rpt.name,'ok');
        }catch(re){log('  ⚠ '+rpt.name+': '+re.message,'err');}
      }
    }

    log('','');
    log('🎉 اكتمل الأرشيف الشهري بنجاح!','ok');
    log('📂 تحقق من مجلد رشف على Google Drive','ok');

  }catch(e){
    log('❌ خطأ: '+e.message,'err');
  }
}

// ── صفحة الأرشيف (السجلات المحفوظة) ──
function initPDFRecordsAdmin(){
  var body=document.getElementById('pdf-records-body');
  if(!body)return;
  var now=new Date();
  var curMonth=now.getMonth()+1;
  var curYear=now.getFullYear();
  var monthOpts='';
  for(var mi=1;mi<=12;mi++) monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+_monthName(mi)+'</option>';
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear+1;yi++) yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';

  body.innerHTML=
    '<div style="background:#fff;border-radius:13px;border:1px solid #E5E5EA;padding:16px;margin-bottom:14px;">'+
    '<div style="font-size:15px;font-weight:700;margin-bottom:4px;">📂 أرشيف التقارير الشهرية</div>'+
    '<div style="font-size:12px;color:#8E8E93;margin-bottom:14px;">يُرفع تلقائياً لـ Google Drive — مجلد رشف</div>'+
    '<div style="display:flex;gap:8px;margin-bottom:12px;">'+
    '<select id="arc-month" style="flex:1;border:1px solid #E5E5EA;border-radius:8px;padding:8px;font-size:13px;outline:none;">'+monthOpts+'</select>'+
    '<select id="arc-year" style="width:90px;border:1px solid #E5E5EA;border-radius:8px;padding:8px;font-size:13px;outline:none;">'+yearOpts+'</select>'+
    '</div>'+
    '<button onclick="startArchive()" style="width:100%;padding:13px;background:#003B72;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;">'+
    '🚀 إغلاق الشهر ورفع التقارير</button>'+
    '</div>'+
    '<div style="background:#fff;border-radius:13px;border:1px solid #E5E5EA;padding:14px;">'+
    '<div style="font-size:13px;font-weight:700;margin-bottom:10px;">📋 سجل العمليات</div>'+
    '<div id="arc-log" style="background:#F9F9FB;border-radius:9px;padding:12px;font-size:11px;min-height:120px;max-height:350px;overflow-y:auto;line-height:2;font-family:monospace;">'+
    '<div style="color:#8E8E93;">اضغط "إغلاق الشهر" لبدء رفع التقارير...</div>'+
    '</div>'+
    '<div style="margin-top:12px;background:#ECFDF5;border-radius:9px;padding:10px;font-size:11px;color:#065F46;">'+
    '📁 <strong>مسار الملفات:</strong> رشف ← السنة ← الشهر ← اسم المشرف ← التقارير'+
    '</div></div>';
}

async function startArchive(){
  var month=parseInt(document.getElementById('arc-month').value);
  var year=parseInt(document.getElementById('arc-year').value);
  var log=document.getElementById('arc-log');
  if(log)log.innerHTML='';
  var btn=document.querySelector('[onclick="startArchive()"]');
  if(btn){btn.disabled=true;btn.textContent='جاري الرفع...';}
  await runMonthlyArchive(month,year,log);
  if(btn){btn.disabled=false;btn.textContent='🚀 إغلاق الشهر ورفع التقارير';}
}

// ── تنبيه نهاية الشهر ──
function checkMonthEndAlert(){
  var now=new Date();
  var lastDay=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
  var today=now.getDate();
  var daysLeft=lastDay-today;
  if(daysLeft<=2){
    var key='monthAlert_'+now.getFullYear()+'_'+(now.getMonth()+1);
    if(!localStorage.getItem(key)){
      localStorage.setItem(key,'shown');
      setTimeout(function(){
        if(confirm('🔔 تنبيه: باقي '+daysLeft+' يوم على نهاية الشهر.\nهل تريد رفع تقارير الشهر الآن؟')){
          go('pg-pdf-records');
          initPDFRecordsAdmin();
        }
      },2000);
    }
  }
}
