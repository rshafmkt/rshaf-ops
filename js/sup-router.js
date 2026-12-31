// ── SUP MOD CLICK ──
function onSupModClick(id,name,ico){
  document.getElementById('sup-mod-title').textContent=name;
  var body=document.getElementById('sup-mod-body');
  body.classList.remove('tt-scope');
  window._supModId=id;UX.next=id;
  go('pg-sup-mod');
  if(id==='q_emp'){renderQEmpPage(body);}
  else if(id==='q_branch'){renderQBranchPage(body);}
  else if(id==='forms'){renderFormsPage(body);}
  else if(id==='visits'){body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';initSupVisits(body);}
  else if(id==='daily'){initSupDailyMod(body);}
  else if(id==='leaves'){if(_isOpsMgr(curUser))renderLvOps(body);else renderSupLeavesList(body);}
  else if(id==='attendance'||id==='att_all'){attInit(body);}
  else if(id==='calendar'){calInit(body,calCanEdit());}
  else if(id==='team_tasks'){body.classList.add('tt-scope');ttInit(body);}
  else if(id==='branch_ops'){bxInit(body);}
  else if(id==='purchasing'||id==='purchasing_mgr'){purInit(body);}
  else if(id==='budget'){budInit(body);}
  else if(id==='circulars'){ciInit(body);}
  else if(id==='manual'){mnInit(body);}
  else if(id==='equipment'){eqInit(body);}
  else if(id==='ops_kpi'){kpiInit(body);}
  else if(id==='complaints'){cmInit(body);}
  else if(id==='emp_board'){ebInit(body);}
  else if(id==='emp_data'){pfInit(body);}
  else if(id==='audit'){auInit(body);}
  else if(id==='advertisers'){advInit(body);}
  else if(id==='mkt_dash'){mkInit(body);}
  else if(id==='inv_reports'){ivInit(body);}
  else if(id==='app_stock'){stkInit(body);}
  else if(id==='income'){go('pg-income');incInit();}
  else if(id==='visit_notes'){initSupVisitNotes(body);setTimeout(function(){markSeen('visit_notes');},500);}
  else if(id==='employees'){renderSupEmployees(body);}
  else if(id==='emp_rating'){initSupEvals(body);}
  else if(id==='branch_rate'){initBranchEvals(body);}
  else if(id==='lab'){initSupLabPage(body);}
  else if(id==='warehouse'){initSupWarehousePage(body);}
  else if(id==='housing'){initSupHousingPage(body);}
  else if(id==='tasks'){initSupTasksPage(body);setTimeout(function(){markSeen('tasks');},500);}
  else if(id==='whatsapp'){initSupWhatsappPage(body);setTimeout(function(){markSeen('whatsapp');},500);}
  else if(id==='issues'){initSupIssuesPage(body);setTimeout(function(){markSeen('issues');},500);}
  else if(id==='bonus'){initSupBonusPage(body);}
  else if(id==='sales_target'){initSupSalesPage(body);}
  else if(id==='bonus'){initSupBonusPage(body);}
  else if(id==='monthly_review'){initSupReview(body);}
  else if(id==='pdf_records'){initPDFRecords(body);}
  else if(id==='licenses'){initSupLicenses(body);}
  else if(id==='requests'){initSupRequests(body);}
  else if(/^x_/.test(id)){uxExtraPage(id,body);}
  else{body.innerHTML='<div class="empty-st"><div class="fs-44">'+ico+'</div><div class="fs-13 mt-10">'+name+'<br>قيد التطوير</div></div>';}
}

// القسم ما هو مفتوح لنوع هذا الحساب وصفحته للحين تنتظر بياناته: رسالة واضحة بدل صفحة فاضية
function supShut(e){
  var body=document.getElementById('sup-mod-body'),pg=document.getElementById('pg-sup-mod');
  if(!body||!pg||e.mod!==window._supModId)return false;
  // الرفض وصل قبل ما تخلص حركة فتح الصفحة: نعيد الفحص بعدها مرة وحدة
  if(!pg.classList.contains('on')){if(e.re)return false;e.re=1;setTimeout(function(){if(!supShut(e))fbToast(e.message,'err');},600);return true;}
  if(body.querySelector('[data-shut]'))return true;
  if(!body.querySelector('.load-st'))return false;
  body.innerHTML='<div data-shut></div>'+UI.empty('lock','قسم «'+esc(document.getElementById('sup-mod-title').textContent)+'» غير متاح لهذا الحساب.<br>'+(isAdminKind(curUser)?'هذا القسم مخصص لحسابات مشرفي الفروع والجودة.':'يمكن الاستفسار عنه من الرئيس التنفيذي.'));
  return true;
}
function initSupDailyMod(body){
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  fbGet('dailyReports').then(function(dr){
    dailyReports={};
    dr.forEach(function(d){dailyReports[d.empId+'_'+d.date+'_'+(d.isReport?'rpt':(d.branchIdx!==undefined?d.branchIdx:'x'))]=d;});
    renderSupDailyMod(body);
  });
}

function renderSupDailyMod(body){
  if(!curUser)return;
  var empId=curUser.id;
  var savedReports=Object.values(dailyReports).filter(function(d){return d.empId===empId&&d.isReport&&d.savedAt;}).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  var today=bizDate();
  var h='<button onclick="openNewSupReportMod()" class="w-100p p-13 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer mb-16">+ تقرير يوم جديد</button>';
  if(!savedReports.length){
    h+='<div class="empty-st"><div class="fs-40">'+ic('list',0,1)+'</div><div class="fs-13 mt-10">لا توجد تقارير محفوظة</div></div>';
  } else {
    h+='<div class="sechd">تقاريري ('+savedReports.length+')</div>';
    savedReports.forEach(function(r){
      var dateLabel=_ymd(r.date).toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
      var isToday=r.date===today;
      var isLate=!isReportOnTime(r.date,reportUploadTime(r));
      h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(isToday?'#003B72':isLate?'#DC2626':'#E5E5EA')+';padding:13px;margin-bottom:10px;">'+
        '<div class="d-flex ai-center jc-space-between mb-8">'+
        '<div class="fs-13 fw-700">'+dateLabel+'</div>'+rptStatusBadge(r)+'</div>'+
        '<div class="d-grid cols-1fr-1fr gap-8">'+
        '<button class="p-9 bg-brand-tint c-brand bd-none r-8 fs-12 fw-600 cur-pointer sup-rpt-btn" data-date="'+r.date+'" data-eid="'+r.empId+'" data-action="view" onclick="supRptAction(this)">عرض/تعديل</button>'+
        '<button class="p-9 bg-surface-2 c-text bd-none r-8 fs-12 fw-600 cur-pointer sup-rpt-btn" data-date="'+r.date+'" data-eid="'+r.empId+'" data-action="pdf" onclick="supRptAction(this)">'+ic('printer')+'PDF</button>'+
        '</div></div>';
    });
  }
  body.innerHTML=h;
}

function openNewSupReportMod(){
  var body=document.getElementById('sup-mod-body');if(!body)return;
  var today=bizDate();
  body.innerHTML=
    '<button onclick="renderSupDailyMod(document.getElementById(\'sup-mod-body\'))" class="bg-none bd-none c-brand fs-13 cur-pointer mb-10">← رجوع</button>'+
    '<label class="flbl">اليوم</label><input class="finp" type="date" id="sdr-date" value="'+today+'"/>'+
    '<button onclick="loadSupDailyContent()" class="w-100p p-11 bg-navy c-fff bd-none r-10 fs-14 fw-600 cur-pointer mb-14">عرض زيارات اليوم</button>'+
    '<div id="sdr-content"></div>';
}

function supRptAction(el){
  var date=el.getAttribute('data-date');
  var eid=el.getAttribute('data-eid');
  var action=el.getAttribute('data-action');
  if(action==='view')openExistingSupReportMod(date);
  else if(action==='pdf')exportSupReportByDate(eid,date);
}

function goSupDailyList(){renderSupDailyMod(document.getElementById('sup-mod-body'));}

function openExistingSupReportMod(date){
  var body=document.getElementById('sup-mod-body');if(!body)return;
  body.innerHTML=
    '<button onclick="renderSupDailyMod(document.getElementById(\'sup-mod-body\'))" class="bg-none bd-none c-brand fs-13 cur-pointer mb-10">← رجوع</button>'+
    '<label class="flbl">اليوم</label><input class="finp" type="date" id="sdr-date" value="'+date+'"/>'+
    '<div id="sdr-content"><div class="load-st">جارٍ التحميل...</div></div>';
  setTimeout(function(){loadSupDailyContent();},100);
}

function renderSupLeavesList(body){
  var mySubs=subs.filter(function(s){return s.supervisorId===curUser.id;});
  if(!mySubs.length){body.innerHTML='<div class="empty-st"><div class="fs-40">'+ic('user',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون فرعيون</div></div>';return;}
  var h=mySubs.map(function(s){
    var onLeave=isOnLeave(s);
    return '<div class="sbrow '+(onLeave?'onleave':'')+'"><span class="fs-16">'+ic('user',0,1)+'</span>'+
      '<div class="sbname">'+s.name+(onLeave?'<br><span class="leavebadge">'+ic('leaves')+leaveTxt(s)+'</span>':'<br><span class="fs-10 c-text-3">'+(s.role||'')+'</span>')+'</div>'+
      '<div class="sbbtns">'+(onLeave
        ?'<button class="c-ok bg-ok-soft sbbtn" data-sid="'+s.id+'" onclick="doLeaveAction(this,false)">إلغاء</button>'
        :''
      )+'</div></div>';
  }).join('');
  body.innerHTML=UI.note('طلبات الإجازة يرفعها '+esc(_opsMgrName())+' (مدير التشغيل) وتعتمدها الإدارة','warn','leaves')+h;
}

function doLeaveAction(el, setLeave){
  var id=el.getAttribute('data-sid');
  var name=el.getAttribute('data-sname')||'الموظف';
  if(setLeave){
    if(!_isOpsMgr(curUser)){alert('طلبات الإجازة يرفعها مدير التشغيل وتعتمدها الإدارة');return;}
    _lvLoad().then(attLvLoad).catch(function(){}).then(function(){openLvForm(id);});
  }
  else cancelLeaveAndRefresh(id);
}

async function cancelLeaveAndRefresh(id){
  await _cancelSubLeave(id);
  renderSupLeavesList(document.getElementById('sup-mod-body'));
}

function renderSupEmployees(body){
  if(!curUser)return;var om=omSee();if(om&&window._omAll)return omAll(body);
  var mySubs=subs.filter(function(s){return s.supervisorId===curUser.id;});
  var h=(om?omTabs(false):'')+'<div class="greet"><div class="gname">الموظفون الفرعيون</div><div class="gsub">'+arC(mySubs.length,'موظف')+'</div></div>'+bzBanner(mySubs);
  if(!mySubs.length){h+='<div class="empty-st"><div class="fs-40">'+ic('user',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون فرعيون</div></div>';body.innerHTML=h;return;}
  h+=mySubs.map(function(s){
    var onLeave=isOnLeave(s);
    return '<div class="card"'+(subCertAlert(s)||bzMiss(s)?' style="'+RED_BOX+'"':'')+'>'+
      '<div class="crow"><div class="fs-18 av a1">'+ic('user',0,1)+'</div>'+
      '<div class="ci"><div class="cn">'+s.name+(onLeave?' <span class="leavebadge">'+ic('leaves',0,1)+'</span>':'')+'</div>'+
      '<div class="cs">'+(s.role||'موظف فرعي')+(s.phone?' · '+s.phone:'')+'</div>'+bzLine(s)+fxTag(s)+
      (s.healthCertExpiry?'<div class="fs-10 c-text-3">شهادة: '+s.healthCertExpiry+' '+expBadge(s.healthCertExpiry)+'</div>':'')+
      (s.healthEduExpiry?'<div class="fs-10 c-text-3">تثقيف: '+s.healthEduExpiry+' '+expBadge(s.healthEduExpiry)+'</div>':'')+
      '</div>'+
      '<div class="sbbtns">'+
      '<button class="c-brand bg-brand-soft sbbtn" data-sid="'+s.id+'" onclick="supEditSub(this)">تعديل</button>'+
      (onLeave
        ?'<button class="c-ok bg-ok-soft sbbtn" data-sid="'+s.id+'" onclick="doLeaveAction(this,false)">إلغاء إجازة</button>'
        :(_isOpsMgr(curUser)?'<button class="c-warn bg-warn-soft sbbtn" data-sid="'+s.id+'" data-sname="'+s.name+'" onclick="doLeaveAction(this,true)">'+ic('leaves',0,1)+'</button>':'')
      )+
      '</div></div>'+
      (onLeave?'<div class="fs-11 c-warn mt-6 p-5-8 bg-warn-soft r-6">'+leaveTxt(s)+'</div>':'')+
      '</div>';
  }).join('');
  body.innerHTML=h;
}
