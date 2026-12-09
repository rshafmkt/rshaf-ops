// ── SUP MOD CLICK ──
function onSupModClick(id,name,ico){
  document.getElementById('sup-mod-title').textContent=name;
  var body=document.getElementById('sup-mod-body');
  go('pg-sup-mod');
  if(id==='q_emp'){renderQEmpPage(body);}
  else if(id==='q_branch'){renderQBranchPage(body);}
  else if(id==='forms'){renderFormsPage(body);}
  else if(id==='visits'){initSupVisits(body);}
  else if(id==='daily'){initSupDailyMod(body);}
  else if(id==='leaves'){if(_isOpsMgr(curUser))renderLvOps(body);else renderSupLeavesList(body);}
  else if(id==='attendance'){attInit(body);}
  else if(id==='calendar'){calInit(body,false);}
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
  else{body.innerHTML='<div class="empty-st"><div style="font-size:44px;">'+ico+'</div><div style="font-size:13px;margin-top:10px;">'+name+'<br>قيد التطوير</div></div>';}
}

function initSupDailyMod(body){
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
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
  var h='<button onclick="openNewSupReportMod()" style="width:100%;padding:13px;background:#003B72;color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:16px;">+ تقرير يوم جديد</button>';
  if(!savedReports.length){
    h+='<div class="empty-st"><div style="font-size:40px;">📋</div><div style="font-size:13px;margin-top:10px;">لا توجد تقارير محفوظة</div></div>';
  } else {
    h+='<div class="sechd">تقاريري ('+savedReports.length+')</div>';
    savedReports.forEach(function(r){
      var dateLabel=_ymd(r.date).toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
      var isToday=r.date===today;
      var isLate=!isReportOnTime(r.date,reportUploadTime(r));
      h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(isToday?'#003B72':isLate?'#DC2626':'#E5E5EA')+';padding:13px;margin-bottom:10px;">'+
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
        '<div style="font-size:13px;font-weight:700;">'+dateLabel+'</div>'+rptStatusBadge(r)+'</div>'+
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'+
        '<button class="sup-rpt-btn" data-date="'+r.date+'" data-eid="'+r.empId+'" data-action="view" onclick="supRptAction(this)" style="padding:9px;background:#F3F7FC;color:#003B72;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;">عرض/تعديل</button>'+
        '<button class="sup-rpt-btn" data-date="'+r.date+'" data-eid="'+r.empId+'" data-action="pdf" onclick="supRptAction(this)" style="padding:9px;background:#F2F2F7;color:#1C1C1E;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;">🖨️ PDF</button>'+
        '</div></div>';
    });
  }
  body.innerHTML=h;
}

function openNewSupReportMod(){
  var body=document.getElementById('sup-mod-body');if(!body)return;
  var today=bizDate();
  body.innerHTML=
    '<button onclick="renderSupDailyMod(document.getElementById(\'sup-mod-body\'))" style="background:none;border:none;color:#003B72;font-size:13px;cursor:pointer;margin-bottom:10px;">← رجوع</button>'+
    '<label class="flbl">اليوم</label><input class="finp" type="date" id="sdr-date" value="'+today+'"/>'+
    '<button onclick="loadSupDailyContent()" style="width:100%;padding:11px;background:#003B72;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;margin-bottom:14px;">عرض زيارات اليوم</button>'+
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
    '<button onclick="renderSupDailyMod(document.getElementById(\'sup-mod-body\'))" style="background:none;border:none;color:#003B72;font-size:13px;cursor:pointer;margin-bottom:10px;">← رجوع</button>'+
    '<label class="flbl">اليوم</label><input class="finp" type="date" id="sdr-date" value="'+date+'"/>'+
    '<div id="sdr-content"><div class="load-st">جاري التحميل...</div></div>';
  setTimeout(function(){loadSupDailyContent();},100);
}

function renderSupLeavesList(body){
  var mySubs=subs.filter(function(s){return s.supervisorId===curUser.id;});
  if(!mySubs.length){body.innerHTML='<div class="empty-st"><div style="font-size:40px;">👤</div><div style="font-size:13px;margin-top:10px;">لا يوجد موظفون فرعيون</div></div>';return;}
  var h=mySubs.map(function(s){
    var onLeave=isOnLeave(s);
    return '<div class="sbrow '+(onLeave?'onleave':'')+'"><span style="font-size:16px;">👤</span>'+
      '<div class="sbname">'+s.name+(onLeave?'<br><span class="leavebadge">🌴 '+leaveTxt(s)+'</span>':'<br><span style="font-size:10px;color:#8E8E93;">'+(s.role||'')+'</span>')+'</div>'+
      '<div class="sbbtns">'+(onLeave
        ?'<button class="sbbtn" data-sid="'+s.id+'" onclick="doLeaveAction(this,false)" style="color:#065F46;background:#ECFDF5;">إلغاء</button>'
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
    _lvLoad().catch(function(){}).then(function(){openLvForm(id);});
  }
  else cancelLeaveAndRefresh(id);
}

function setLeaveAndRefresh(id,name){
  window._leaveId=id;
  showM('<div class="shtitle">إجازة '+name+'</div>'+
    '<label class="flbl">بداية</label><input class="finp" id="ls" type="date" value="'+bizDate()+'"/>'+
    '<label class="flbl">نهاية</label><input class="finp" id="le" type="date" value="'+bizDate()+'"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="saveLeaveRefresh(window._leaveId)">تأكيد</button></div>');
}
async function saveLeaveRefresh(id){
  var s=document.getElementById('ls').value,e=document.getElementById('le').value;
  if(!s||!e){alert('حدد التاريخين');return;}
  document.getElementById('fok').disabled=true;
  if(e<s){alert('نهاية الإجازة قبل بدايتها');document.getElementById('fok').disabled=false;return;}
  await _saveSubLeave(id,s,e);
  closeM();renderSupLeavesList(document.getElementById('sup-mod-body'));
}
async function cancelLeaveAndRefresh(id){
  await _cancelSubLeave(id);
  renderSupLeavesList(document.getElementById('sup-mod-body'));
}

function renderSupEmployees(body){
  if(!curUser)return;
  var mySubs=subs.filter(function(s){return s.supervisorId===curUser.id;});
  var h='<div class="greet"><div class="gname">موظفوني الفرعيون</div><div class="gsub">'+mySubs.length+' موظف</div></div>';
  if(!mySubs.length){h+='<div class="empty-st"><div style="font-size:40px;">👤</div><div style="font-size:13px;margin-top:10px;">لا يوجد موظفون فرعيون</div></div>';body.innerHTML=h;return;}
  h+=mySubs.map(function(s){
    var onLeave=isOnLeave(s);
    return '<div class="card"'+(subCertAlert(s)?' style="'+RED_BOX+'"':'')+'>'+
      '<div class="crow"><div class="av a1" style="font-size:18px;">👤</div>'+
      '<div class="ci"><div class="cn">'+s.name+(onLeave?' <span class="leavebadge">🌴</span>':'')+'</div>'+
      '<div class="cs">'+(s.role||'موظف فرعي')+(s.phone?' · '+s.phone:'')+'</div>'+
      (s.healthCertExpiry?'<div style="font-size:10px;color:#8E8E93;">شهادة: '+s.healthCertExpiry+' '+expBadge(s.healthCertExpiry)+'</div>':'')+
      (s.healthEduExpiry?'<div style="font-size:10px;color:#8E8E93;">تثقيف: '+s.healthEduExpiry+' '+expBadge(s.healthEduExpiry)+'</div>':'')+
      '</div>'+
      '<div class="sbbtns">'+
      '<button class="sbbtn" data-sid="'+s.id+'" onclick="supEditSub(this)" style="color:#003B72;background:#E8EFF8;">تعديل</button>'+
      (onLeave
        ?'<button class="sbbtn" data-sid="'+s.id+'" onclick="doLeaveAction(this,false)" style="color:#065F46;background:#ECFDF5;">إلغاء إجازة</button>'
        :(_isOpsMgr(curUser)?'<button class="sbbtn" data-sid="'+s.id+'" data-sname="'+s.name+'" onclick="doLeaveAction(this,true)" style="color:#92400E;background:#FEF3C7;">🌴</button>':'')
      )+
      '</div></div>'+
      (onLeave?'<div style="font-size:11px;color:#92400E;margin-top:6px;padding:5px 8px;background:#FEF3C7;border-radius:6px;">'+leaveTxt(s)+'</div>':'')+
      '</div>';
  }).join('');
  body.innerHTML=h;
}
