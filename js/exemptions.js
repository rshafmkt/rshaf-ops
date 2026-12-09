// ══ نظام الإعفاء — نسخة جديدة ══
var _exemptions={}; // key: empId+'|'+weekKey → {docId, days:[]}

// قراءة أيام الإعفاء لمشرف في أسبوع
function xGetDays(empId,wk){
  var ex=_exemptions[empId+'|'+wk];
  return ex?ex.days:[];
}

// تحميل الإعفاءات من Firestore
async function loadExemptions(){
  _exemptions={};
  try{
    var docs=await fbGet('visitExemptions'); // كان يجلب أول 200 فقط بدون ترقيم
    docs.forEach(function(d){
      var days=(d.daysStr||'').split(',').filter(function(x){return /^\d{4}-\d{2}-\d{2}$/.test(x.trim());}).map(function(x){return x.trim();});
      if(d.empId&&d.weekKey)_exemptions[d.empId+'|'+d.weekKey]={docId:d.id,days:days};
    });
  }catch(e){console.error('loadExemptions:',e);if(e&&e.fb)fbToast('⚠️ تعذّر تحميل الإعفاءات: '+e.message,'err');}
}

// حفظ إعفاء
async function xSave(empId,wk,days){
  // تأكد أن كل يوم بصيغة YYYY-MM-DD
  var validDays=days.filter(function(d){return d&&d.match&&d.match(/^\d{4}-\d{2}-\d{2}$/);});
  var daysStr=validDays.join(',');
  var ex=_exemptions[empId+'|'+wk];
  var flat={empId:empId,weekKey:wk,daysStr:daysStr,daysCount:validDays.length};
  var res=ex?await fbUp('visitExemptions',ex.docId,flat):await fbAdd('visitExemptions',flat);
  var newDocId=res.name?res.name.split('/').pop():(ex?ex.docId:'');
  _exemptions[empId+'|'+wk]={docId:newDocId,days:validDays};
  return validDays;
}

// ── نافذة إعفاء صالح ──
function openAdminExemption(el){
  var empId=el.getAttribute('data-empid');
  var wk=el.getAttribute('data-wk');
  if(!empId||!wk){alert('خطأ في تحديد المشرف أو الأسبوع');return;}
  // افتح الـ modal مباشرة بدون إعادة تحميل — الذاكرة محدّثة
  xOpenModal(empId,wk);
}

function xOpenModal(empId,wk){
  var emp=emps.find(function(e){return e.id===empId;})||{name:'—'};
  var existing=xGetDays(empId,wk);
  // احسب أيام الأسبوع
  var parts=wk.split('-');
  var y=parseInt(parts[0]),m=parseInt(parts[1])-1,d=parseInt(parts[2]);
  var AR=['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
  var html='<div class="shtitle">⚡ إعفاء زيارات — '+emp.name+'</div>';
  html+='<div style="font-size:11px;color:#8E8E93;text-align:center;margin-bottom:12px;">'+getWeekLabelForKey(wk)+'</div>';
  for(var i=0;i<7;i++){
    var dd=new Date(y,m,d+i);
    var ds=dd.getFullYear()+'-'+pad(dd.getMonth()+1)+'-'+pad(dd.getDate());
    var checked=existing.indexOf(ds)>-1;
    html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:9px;';
    html+='background:'+(checked?'#FEF3C7':'#F9F9FB')+';border-radius:9px;margin-bottom:6px;">';
    html+='<label style="font-size:13px;font-weight:600;cursor:pointer;" for="xd'+i+'">'+AR[i]+' '+pad(dd.getDate())+'/'+pad(dd.getMonth()+1)+'</label>';
    html+='<input type="checkbox" id="xd'+i+'" data-ds="'+ds+'" '+(checked?'checked':'')+' style="width:20px;height:20px;cursor:pointer;accent-color:#F59E0B;"/>';
    html+='</div>';
  }
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="xSaveFromModal()">حفظ</button></div>';
  window._xEmpId=empId;window._xWk=wk;
  showM(html);
}

function pad(n){return String(n).padStart(2,'0');}

function xSaveFromModal(){xSaveModal(window._xEmpId,window._xWk);}
async function xSaveModal(empId,wk){
  var days=[];
  for(var i=0;i<7;i++){
    var el=document.getElementById('xd'+i);
    if(el&&el.checked){var ds=el.getAttribute('data-ds');if(ds)days.push(ds);}
  }
  console.log('xSaveModal days before filter:',days,'empId=',empId,'wk=',wk);
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  try{
    await xSave(empId,wk,days);
    closeM();
    // _exemptions محدّث في الذاكرة — renderVisits يقرأها مباشرة
    var bodyEl=document.getElementById('visits-body');
    if(bodyEl){
      // Force re-render of current emp
      var sel=document.getElementById('visits-emp-sel');
      if(sel)renderVisits();
    }
    var sb=document.getElementById('sup-mod-body');
    if(sb&&curUser&&curUser.id===empId)renderSupVisitsPage(sb);
    alert('✓ تم حفظ الإعفاء ('+days.length+' يوم)');
  }catch(e){
    alert('خطأ: '+e.message);
    if(btn){btn.disabled=false;btn.textContent='حفظ';}
  }
}

// ── نافذة طلب إعفاء المشرف ──


function xSubmitFromModal(){xSubmitRequest(window._xrEmpId,window._xrWk);}

// موافقة الطلب
async function xApproveRequest(docId){
  if(!docId){alert('خطأ: معرف الطلب مفقود');return;}
  var req=(window._exemptRequests||[]).find(function(r){return (r._docId||r.id)===docId;});
  if(!req){alert('الطلب غير موجود في الذاكرة');return;}
  await fbUp('exemptRequests',docId,{status:'approved'});
  req.status='approved';
  var existing=xGetDays(req.empId,req.weekKey);
  if(existing.indexOf(req.date)===-1){
    await xSave(req.empId,req.weekKey,existing.concat([req.date]));
  }
  await loadExemptions();
  renderVisits();
  alert('✓ تمت الموافقة ليوم '+req.date);
}

// رفض الطلب
async function xRejectRequest(docId){
  if(!docId){alert('خطأ: معرف الطلب مفقود');return;}
  await fbUp('exemptRequests',docId,{status:'rejected'});
  var req=(window._exemptRequests||[]).find(function(r){return (r._docId||r.id)===docId;});
  if(req)req.status='rejected';
  renderVisits();alert('تم الرفض');
}

// ══ طلبات الإعفاء ══
async function loadExemptRequests(){
  var docs=await fbGet('exemptRequests');
  window._exemptRequests=(docs||[]).map(function(d){
    if(!d._docId&&d.id)d._docId=d.id;
    return d;
  });
}

function openExemptRequestFn(){
  var eid=window._supEmpId||(curUser&&curUser.id);
  var wk=window._supWeekKey||getWeekKey();
  if(!eid||!wk){alert('خطأ: لم يتم تحديد المشرف أو الأسبوع');return;}
  xOpenRequestModal(eid,wk);
}
function xOpenRequestModal(empId,weekKey){
  var DAYNAMES=['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
  var parts=weekKey.split('-');
  var sat=new Date(parseInt(parts[0]),parseInt(parts[1])-1,parseInt(parts[2]));
  var html='<div class="shtitle">⚡ طلب إعفاء من زيارة</div>';
  html+='<div style="font-size:11px;color:#8E8E93;text-align:center;margin-bottom:12px;">'+getWeekLabelForKey(weekKey)+'</div>';
  html+='<label class="flbl">اليوم</label><select class="finp" id="er-day">';
  for(var i=0;i<7;i++){
    var day=new Date(sat.getFullYear(),sat.getMonth(),sat.getDate()+i);
    var ds=day.getFullYear()+'-'+String(day.getMonth()+1).padStart(2,'0')+'-'+String(day.getDate()).padStart(2,'0');
    html+='<option value="'+ds+'">'+DAYNAMES[i]+' '+day.toLocaleDateString('ar-SA',{day:'numeric',month:'short'})+'</option>';
  }
  html+='</select>';
  html+='<label class="flbl">السبب *</label>';
  html+='<textarea class="finp" id="er-reason" rows="3" style="resize:none;height:70px;" placeholder="اذكر السبب..."></textarea>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="xSubmitRequest(window._erEmpId,window._erWeekKey)">إرسال الطلب</button></div>';
  window._erEmpId=empId;window._erWeekKey=weekKey;
  showM(html);
}

async function xSubmitRequest(empId,wk){
  var empId=window._erEmpId,weekKey=window._erWeekKey;
  var date=(document.getElementById('er-day')||{value:''}).value;
  var reason=(document.getElementById('er-reason')||{value:''}).value.trim();
  if(!reason){alert('السبب مطلوب');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var data={empId:empId,weekKey:weekKey,date:date,reason:reason,status:'pending',createdAt:new Date().toISOString()};
  var res=await fbAdd('exemptRequests',data);
  data._docId=res&&res.name?res.name.split('/').pop():'';
  (window._exemptRequests=window._exemptRequests||[]).push(data);
  closeM();
  var body=document.getElementById('sup-mod-body');if(body)initSupVisits(body);
  alert('✓ تم إرسال الطلب — في انتظار موافقة صالح');
}

async function approveExemptRequest(docId){
  if(!docId){alert('خطأ: معرف الطلب غير موجود');return;}
  var req=(window._exemptRequests||[]).find(function(r){return (r._docId||r.id)===docId;});
  if(!req){alert('خطأ: الطلب غير موجود');return;}
  var btn=event&&event.target;if(btn){btn.disabled=true;btn.textContent='جاري...';}
  await fbUp('exemptRequests',docId,{status:'approved'});
  req.status='approved';
  var existing=xGetDays(req.empId,req.weekKey);
  if(existing.indexOf(req.date)===-1){
    await xSave(req.empId,req.weekKey,existing.concat(req.date));
  }
  await loadExemptions();
  renderVisits();
  alert('✓ تمت الموافقة وتم تطبيق الإعفاء ليوم '+req.date);
}

async function rejectExemptRequest(docId){
  if(!docId){alert('خطأ: معرف الطلب غير موجود');return;}
  var req=(window._exemptRequests||[]).find(function(r){return (r._docId||r.id)===docId;});
  if(!req){alert('خطأ: الطلب غير موجود');return;}
  await fbUp('exemptRequests',docId,{status:'rejected'});
  req.status='rejected';
  renderVisits();
  alert('تم الرفض');
}


function xApproveById(el){
  var card=el.closest('[data-docid]');
  var docId=card?card.getAttribute('data-docid'):(el.getAttribute('data-docid')||'');
  xApproveRequest(docId);
}
function xRejectById(el){
  var card=el.closest('[data-docid]');
  var docId=card?card.getAttribute('data-docid'):(el.getAttribute('data-docid')||'');
  xRejectRequest(docId);
}
