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
// رد فيه خطأ من Drive يوقف الملف. ولو انتهى الدخول نطلبه من جديد في المحاولة الجاية
function _gdErr(r,d){if(r.status===401)_gToken=null;if(d&&d.error||r.ok===false)throw new Error(d&&d.error&&d.error.message||'خطأ من Google Drive ('+r.status+')');}
async function gdriveFindFolder(name,parentId){
  var q="name='"+name.replace(/'/g,"\'")+"' and mimeType='application/vnd.google-apps.folder' and trashed=false and '"+parentId+"' in parents";
  var r=await fetch('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&fields=files(id)',{headers:{'Authorization':'Bearer '+_gToken}});
  var d=await r.json();_gdErr(r,d);return d.files&&d.files[0]?d.files[0].id:null;
}
async function gdriveCreateFolder(name,parentId){
  var r=await fetch('https://www.googleapis.com/drive/v3/files',{
    method:'POST',headers:{'Authorization':'Bearer '+_gToken,'Content-Type':'application/json'},
    body:JSON.stringify({name:name,mimeType:'application/vnd.google-apps.folder',parents:[parentId]})
  });
  var d=await r.json();_gdErr(r,d);return d.id;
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
  _gdErr(resp,res);
  return res;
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
  wa.forEach(function(r){rows.push(['واتساب',r.note+(r.groupName?' ('+r.groupName+')':''),r.date,'−'+r.deduction]);});
  is.forEach(function(r){rows.push(['مشكلة',r.empName+': '+r.issue,r.date,'−'+r.deduction]);});
  return rows;
}

function rptBonus(emp,month,year){
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,emp);});
  var rows=[['الفرع','الهدف','المبيعات','رضا العملاء','الخدمة','البونص']];
  branches.forEach(function(b){
    var bid=b.branchId||'';
    var r=calcBranchBonus(b,bid,month,year);
    var key=(bid||b.name)+'_'+year+'_'+month;
    var d=_bonusData[key]||{};
    var srvPts=Math.max(0,100-(parseInt(d.excelNeg)||0)*5);
    var total=r.avgPts+r.satisfactionPts+srvPts;
    var pct=r.salesAchieved?Math.min(100,Math.round(total/3)):0;
    rows.push([b.name,r.salesAchieved?'حقق':'لم يحقق',
      r.actualSales!==null?Number(r.actualSales).toLocaleString(RS_LOC):'—',
      r.satisfactionPts+'/100',srvPts+'/100',pct+'%']);
  });
  return rows;
}

// ── الإغلاق الشهري الرئيسي ──
var _arcDone={}; // الملفات المرفوعة في محاولة ناقصة: الإعادة ترفع الناقص فقط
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
    log('📥 جارٍ تحميل البيانات...');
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
    var ak=year+'-'+month,done=_arcDone[ak]=_arcDone[ak]||{},nOk=0,fail=[];
    for(var ei=0;ei<emps.length;ei++){
      var emp=emps[ei];
      log('👤 '+emp.name+'...');
      var supFolderId=null;
      var wSup=getWarehouseSup&&getWarehouseSup();

      var reports=[
        {name:'تقييمات الموظفين',fn:rptEmpEvals},
        {name:'تقييمات الفروع',fn:rptBranchEvals},
        {name:'التقارير اليومية',fn:rptDaily},
        {name:'ملخص الزيارات الأسبوعية',fn:rptVisits},
        {name:'سكن العاملين',fn:rptHousing},
        {name:'ملخص الواتساب ومشاكل الموظفين',fn:rptWAIssues},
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
          if(!ev.length)return '<p class="c-text-3">لا توجد تقارير معمل</p>';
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
          var dk=emp.id+'|'+rpt.name;if(done[dk]){nOk++;log('  ✓ '+rpt.name+': مرفوع من المحاولة السابقة','ok');continue;}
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
          supFolderId=supFolderId||await gdriveGetOrCreate(emp.name,monthFolderId);
          var sectionFolderId=await gdriveGetOrCreate(rpt.name,supFolderId);
          await gdriveUpload(rpt.name+' - '+_monthName(month)+' '+year,fullHTML,sectionFolderId);
          done[dk]=1;nOk++;log('  ✓ '+rpt.name,'ok');
        }catch(re){fail.push(emp.name+': '+rpt.name);log('  ⚠ '+rpt.name+': '+re.message,'err');}
      }
    }

    log('','');
    if(fail.length){
      log('❌ لم يكتمل الأرشيف: رُفع '+nOk+' من '+(nOk+fail.length)+' ملفاً. لم يُرفع:','err');
      fail.forEach(function(f){log('  • '+f,'err');});
      log('زر «إغلاق الشهر» يرفع الناقص فقط. لا يُعرض إقفال الشهر قبل اكتمال الرفع.','err');
      return false;
    }
    delete _arcDone[ak];
    if(!nOk){log('لا توجد بيانات في هذا الشهر، ولم يُرفع أي ملف','err');return false;}
    log('🎉 اكتمل الأرشيف الشهري بنجاح: '+nOk+' ملفاً','ok');
    log('📂 تحقق من مجلد رشف على Google Drive','ok');
    return true;

  }catch(e){
    log('❌ خطأ: '+e.message,'err');
    return false;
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
    '<div class="bg-surface r-13 bd-1-solid-border p-16 mb-14">'+
    '<div class="fs-15 fw-700 mb-4">'+ic('folder')+'أرشيف التقارير الشهرية</div>'+
    '<div class="fs-12 c-text-3 mb-14">يُرفع تلقائياً لـ Google Drive — مجلد رشف</div>'+
    '<div class="d-flex gap-8 mb-12">'+
    '<select id="arc-month" class="flex-1 bd-1-solid-border r-8 p-8 fs-13 ol-none">'+monthOpts+'</select>'+
    '<select id="arc-year" class="w-90 bd-1-solid-border r-8 p-8 fs-13 ol-none">'+yearOpts+'</select>'+
    '</div>'+
    '<button onclick="startArchive()" class="w-100p p-13 bg-navy c-fff bd-none r-10 fs-14 fw-700 cur-pointer">'+
    '🚀 إغلاق الشهر ورفع التقارير</button>'+
    '</div>'+
    '<div class="bg-surface r-13 bd-1-solid-border p-14">'+
    '<div class="fs-13 fw-700 mb-10">'+ic('list')+'سجل العمليات</div>'+
    '<div id="arc-log" class="bg-surface r-9 p-12 fs-11 minh-120 maxh-350 ofy-auto lh-2 ff-monospace">'+
    '<div class="c-text-3">زر "إغلاق الشهر" لبدء رفع التقارير...</div>'+
    '</div>'+
    '<div class="mt-12 bg-ok-soft r-9 p-10 fs-11 c-ok">'+
    '📁 <strong>مسار الملفات:</strong> رشف ← السنة ← الشهر ← اسم المشرف ← التقارير'+
    '</div></div>'+
    '<div class="bg-surface r-13 bd-1-solid-border p-14 mt-14"><div class="fs-13 fw-700 mb-6">'+ic('lock')+'قفل الشهور</div>'+
    '<div class="fs-11 c-text-3 mb-10">في الشهر المقفل لا يمكن للمشرفين إضافة أو تعديل أو حذف الزيارات والتقارير اليومية والتقييمات. التعديل وفتح الشهر للرئيس التنفيذي فقط.</div>'+
    '<div id="ml-body"><div class="load-st">جارٍ التحميل...</div></div></div>';
  mlRender();
}

// ── قفل الشهر (القسم 10): appConfig/monthLocks {months:['YYYY-MM']} ──
async function mlLoad(){try{var d=await attDoc('appConfig','monthLocks');window._rsLocks=(d&&d.months)||[];}catch(e){window._rsLocks=window._rsLocks||[];}return window._rsLocks;}
function mlIsLocked(date){return !!date&&(window._rsLocks||[]).indexOf(String(date).slice(0,7))>=0;}
async function mlRender(){
  var el=document.getElementById('ml-body');if(!el)return;
  var list=(await mlLoad()).slice().sort().reverse(),prev=calShift(opsNow().date.slice(0,7),-1);
  var h='<div class="d-flex gap-8 mb-10"><input type="month" class="finp flex-1" id="ml-ym" value="'+prev+'" style="margin:0"/>'+UI.btn({label:'إقفال',icon:'lock',onclick:"mlSet(document.getElementById('ml-ym').value,true)"})+'</div>';
  h+=list.length?list.map(function(ym){return '<div class="d-flex jc-between ai-center p-8 bdb-1-solid-border"><b class="fs-13">'+esc(ym)+'</b>'+UI.btn({label:'فتح الشهر',variant:'soft',onclick:"mlSet('"+ym+"',false)"})+'</div>';}).join('')
    :'<div class="fs-12 c-text-3">لا توجد أشهر مقفلة</div>';
  el.innerHTML=h;
}
async function mlSet(ym,lock){
  if(!/^\d{4}-\d{2}$/.test(ym||'')){alert('الرجاء اختيار الشهر');return;}
  if(!lock&&!confirm('فتح شهر '+ym+'؟ يمكن للمشرفين التعديل فيه حتى إقفاله مجدداً.'))return;
  var list=(await mlLoad()).filter(function(x){return x!==ym;});if(lock)list.push(ym);
  try{await fbUp('appConfig','monthLocks',{months:list.sort(),updatedAt:new Date().toISOString()});window._rsLocks=list;fbToast(lock?'تم إقفال شهر '+ym:'تم فتح شهر '+ym);mlRender();}
  catch(e){alert('تعذّر: '+(e.message||''));}
}

async function startArchive(){
  var month=parseInt(document.getElementById('arc-month').value);
  var year=parseInt(document.getElementById('arc-year').value);
  var log=document.getElementById('arc-log');
  if(log)log.innerHTML='';
  var btn=document.querySelector('[onclick="startArchive()"]');
  if(btn){btn.disabled=true;btn.textContent='جارٍ الرفع...';}
  var ok=await runMonthlyArchive(month,year,log);
  if(btn){btn.disabled=false;btn.textContent='🚀 إغلاق الشهر ورفع التقارير';}
  var ym=year+'-'+String(month).padStart(2,'0');
  if(ok&&!mlIsLocked(ym)&&confirm('اكتمل الأرشيف. إقفال شهر '+ym+' لمنع التعديل بعد الإغلاق؟'))await mlSet(ym,true);
}

