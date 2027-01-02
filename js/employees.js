// ── HOME ──
function modClick(id,n,ico){
  UX.next=id;
  if(/^x_/.test(id)){go('pg-ux');document.getElementById('ux-title').textContent=_uxN(id);UX.body=null;uxExtraPage(id,document.getElementById('ux-body'));}
  else if(id==='employees'){openSettings('subs',true);}
  else if(id==='monthly_review'){initMonthSel();renderReview();go('pg-review');}
  else if(id==='visits'){go('pg-visits');initVisitsPage();}
  else if(id==='daily'){go('pg-daily');initDailyPage();}
  else if(id==='emp_rating'){go('pg-emp-rating');initAdminEmpRating();}
  else if(id==='branch_rate'){go('pg-branch-eval');initAdminBranchEvals();}
  else if(id==='lab'){go('pg-lab');initLabPage();}
  else if(id==='warehouse'){go('pg-warehouse');initWarehousePage();}
  else if(id==='housing'){go('pg-housing');initHousingPage();}
  else if(id==='tasks'){go('pg-tasks');initTasksAdminPage();setTimeout(function(){markSeen('tasks');},500);}
  else if(id==='whatsapp'){go('pg-whatsapp');initWhatsappAdminPage();setTimeout(function(){markSeen('whatsapp');},500);}
  else if(id==='issues'){go('pg-issues');initIssuesAdminPage();setTimeout(function(){markSeen('issues');},500);}
  else if(id==='bonus'){go('pg-bonus');initBonusPage();}
  else if(id==='sales_target'){go('pg-sales');initSalesAdminPage();}
  else if(id==='pdf_records'){go('pg-pdf-records');initPDFRecordsAdmin();}
  else if(id==='licenses'){go('pg-licenses');initLicensesAdmin();}
  else if(id==='requests'){openRequestsAdmin();}
  else if(id==='ops_tasks'){go('pg-ops');initOpsAdmin();}
  else if(id==='attendance'){go('pg-att');attInit();}
  else if(id==='calendar'){go('pg-cal');calInit(document.getElementById('cal-body'),true);}
  else if(id==='income'){go('pg-income');incInit();}
  else if(id==='team_tasks'){go('pg-tt');ttInit(document.getElementById('tt-body'));}
  else if(id==='branch_ops'){go('pg-bx');bxInit(document.getElementById('bx-body'));}
  else if(id==='purchasing'||id==='purchasing_mgr'){go('pg-pur');purInit(document.getElementById('pur-body'));}
  else if(id==='budget'){go('pg-bud');budInit(document.getElementById('bud-body'));}
  else if(id==='circulars'){go('pg-ci');ciInit(document.getElementById('ci-body'));}
  else if(id==='manual'){go('pg-mn');mnInit(document.getElementById('mn-body'));}
  else if(id==='equipment'){go('pg-eq');eqInit(document.getElementById('eq-body'));}
  else if(id==='ops_kpi'){go('pg-kpi');kpiInit(document.getElementById('kpi-body'));}
  else if(id==='complaints'){go('pg-cm');cmInit(document.getElementById('cm-body'));}
  else if(id==='emp_data'){go('pg-pf');pfInit(document.getElementById('pf-body'));}
  else if(id==='org'){go('pg-org');orgInit(document.getElementById('org-body'));}
  else if(id==='audit'){go('pg-au');auInit(document.getElementById('au-body'));}
  else if(id==='emp_board'){go('pg-eb');ebInit(document.getElementById('eb-body'));}
  else if(id==='advertisers'){go('pg-adv');advInit(document.getElementById('adv-body'));}
  else if(id==='mkt_dash'){go('pg-mkt');mkInit(document.getElementById('mkt-body'));}
  else if(id==='inv_reports'){go('pg-iv');ivInit(document.getElementById('iv-body'));}
  else if(id==='app_stock'){go('pg-stk');stkInit(document.getElementById('stk-body'));}
  else{document.getElementById('coming-title').textContent=n;document.getElementById('coming-icon').textContent=ico;go('pg-coming');}
}

// ── SCORE ──
function score(e){
  return (e.modules||[]).filter(function(m){var mod=MODS.find(function(x){return x.id===m;});return mod&&mod.pts;})
    .reduce(function(s,m){return s+(parseInt((e.points||{})[m])||0);},0);
}
function scls(s){return s>=80?'sg':s>=50?'sy':'sr';}
function avs(){return['a0','a1','a2','a3','a4'];}

// ── EMPS ──
function renderEmps(){
  var el=document.getElementById('emp-list');if(!el)return;
  if(!emps.length){el.innerHTML='<div class="empty-st"><div class="fs-44">'+ic('employees',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون</div></div>';return;}
  el.innerHTML=emps.map(function(e,i){
    var s=score(e);
    return '<div class="card" onclick="openDet(\''+e.id+'\')"><div class="crow">'+
      '<div class="av '+avs()[i%5]+'">'+(e.name||'؟')[0]+'</div>'+
      '<div class="ci"><div class="cn">'+e.name+'</div><div class="cs">'+(e.role||'موظف')+' · '+arC((e.modules||[]).length,'قسم')+'</div></div>'+
      '<div class="csc '+scls(s)+'">'+s+'</div><div class="arr">›</div></div></div>';
  }).join('');
}
function openDet(id){
  curEmp=id;
  var e=emps.find(function(x){return x.id===id;});if(!e)return;
  document.getElementById('det-name').textContent=e.name;
  var idx=emps.findIndex(function(x){return x.id===id;});
  var s=score(e),mods=e.modules||[],pts=e.points||{};
  var mySubs=subs.filter(function(s){return s.supervisorId===id;});
  var onLeaveCnt=mySubs.filter(function(s){return isOnLeave(s);}).length;
  var mh=mods.map(function(mid){
    var m=MODS.find(function(x){return x.id===mid;});if(!m)return'';
    return '<div class="prow"><span class="fs-15">'+m.i+'</span><span class="fs-12 flex-1">'+m.n+'</span>'+
      (m.pts?'<span class="fs-13 fw-700 c-brand">'+arC(pts[mid]||0,'نقطة'):'<span class="fs-11 c-text-3">بدون نقاط</span>')+
      '</div>';
  }).join('');
  var ih='';
  if(e.phone||e.healthEduExpiry||e.healthCertExpiry){
    ih='<div class="sechd">البيانات</div><div class="infosec">';
    if(e.phone)ih+='<div class="inforow"><span class="infoico">'+ic('phone',0,1)+'</span><div class="infotxt"><div class="infolvl">الجوال</div><div class="infoval">'+e.phone+'</div></div></div>';
    if(e.healthCertExpiry)ih+='<div class="inforow"><span class="infoico">'+ic('list',0,1)+'</span><div class="infotxt"><div class="infolvl">الشهادة الصحية</div><div class="infoval">'+e.healthCertExpiry+'</div></div>'+expBadge(e.healthCertExpiry)+'</div>';
    if(e.healthEduExpiry)ih+='<div class="inforow"><span class="infoico">'+ic('stethoscope',0,1)+'</span><div class="infotxt"><div class="infolvl">التثقيف الصحي</div><div class="infoval">'+e.healthEduExpiry+'</div></div>'+expBadge(e.healthEduExpiry)+'</div>';
    ih+='</div>';
  }
  var sh=mySubs.length?mySubs.map(function(s){
    var onLeave=isOnLeave(s);
    return '<div class="sbrow '+(onLeave?'onleave':'')+'"><span class="fs-15">'+ic('user',0,1)+'</span>'+
      '<div class="sbname">'+s.name+(onLeave?' <span class="leavebadge">'+ic('leaves',0,1)+'</span>':'')+'<br><span class="fs-10 c-text-3">'+(s.role||'')+'</span>'+bzLine(s)+'</div>'+
      '<div class="sbbtns">'+
      '<button class="c-warn bg-warn-soft sbbtn" onclick="setLeave(\''+s.id+'\',\''+s.name+'\')">'+ic('leaves',0,1)+'</button>'+
      '<button class="c-brand bg-brand-soft sbbtn" onclick="moveSub(\''+s.id+'\',\''+s.name+'\')">نقل</button>'+
      '</div></div>';
  }).join(''):'<div class="c-text-3 fs-12">لا يوجد موظفون فرعيون</div>';
  document.getElementById('emp-det').innerHTML=
    '<div class="ta-center p-18 card">'+
    '<div class="m-0-auto-10 w-54 h-54 fs-19 av '+avs()[idx%5]+'">'+(e.name||'؟')[0]+'</div>'+
    '<div class="fs-17 fw-700">'+e.name+'</div>'+
    '<div class="fs-12 c-text-3">'+(e.role||'موظف')+'</div>'+
    (e.authUid?'<div class="fs-10 bg-ok-soft c-ok r-5 p-2-10 d-inline-block mt-7">'+ic('lock')+'الدخول مفعّل</div>':'<div class="fs-10 bg-warn-soft c-warn r-5 p-2-10 d-inline-block mt-7">بدون كلمة سر</div>')+
    '<div class="mt-12 fs-26 fw-800 '+scls(s)+'">'+arC(s,'نقطة')+'</div>'+
    (onLeaveCnt?'<div class="fs-11 c-warn mt-5">'+ic('leaves')+onLeaveCnt+' بإجازة</div>':'')+
    '</div>'+
    '<div class="sechd">الأقسام</div>'+(mh||'<div class="c-text-3 fs-12">لا توجد أقسام</div>')+
    ih+
    '<div class="sechd">الموظفون الفرعيون</div>'+sh+
    '<button class="dbtn" onclick="delEmp(\''+e.id+'\',\''+e.name+'\')">حذف '+e.name+'</button>';
  go('pg-emp-det');
}
function expBadge(ds){if(!ds)return'';var d=new Date(ds),n=new Date();n.setHours(0,0,0,0);var df=Math.ceil((d-n)/864e5);var c=df<0?'#DC2626':df<=30?'#D97706':'#16A34A';var bg=df<0?'#FEF2F2':df<=30?'#FFFBEB':'#ECFDF5';var t=df<0?'منتهية':df===0?'اليوم':df<=30?arC(df,'يوم'):'سارية';return'<span class="expbadge" style="color:'+c+';background:'+bg+';">'+t+'</span>';}
async function delEmp(id,name){if(!confirm('حذف '+name+'؟'))return;var de=emps.find(function(x){return x.id===id;});if(de&&de.authUid){try{await fbDel('roles',de.authUid);}catch(e){}}await fbDel('employees',id);emps=emps.filter(function(x){return x.id!==id;});renderEmps();openSettings('sups');}

// ── ADD/EDIT EMP ──
function buildMT(){return MODS.filter(function(m){return !m.always&&!m.adminOnly;}).map(function(m){return'<div class="mt '+(selM[m.id]?'on':'')+'" onclick="togM(\''+m.id+'\')"><span class="mtico">'+m.i+'</span><span class="mtname">'+m.n+acTile(m.id)+'</span><div class="mtchk">'+(selM[m.id]?'✓':'')+'</div></div>';}).join('');}
function buildPT(pts){var act=MODS.filter(function(m){return selM[m.id]&&m.pts;});if(!act.length)return'<div class="c-text-3 fs-11 p-6-0">يجب تفعيل أقسام لتحديد نقاطها</div>';return act.map(function(m){return'<div class="prow"><span class="fs-14">'+m.i+'</span><span class="fs-11 flex-1">'+m.n+'</span><input class="ptinp" type="number" id="pt-'+m.id+'" value="'+(pts[m.id]||10)+'" min="0" max="100"/><span class="fs-10 c-text-3"> نقطة</span></div>';}).join('');}
function togM(id){var cp={};MODS.forEach(function(m){var x=document.getElementById('pt-'+m.id);if(x)cp[m.id]=x.value;});selM[id]=selM[id]?false:/^x_/.test(id)?'ro':true;if(!selM[id])delete selM[id];document.getElementById('mt-grid').innerHTML=buildMT();document.getElementById('pt-grid').innerHTML=buildPT(cp);rlFormHint();}
function empForm(e){
  var pts=e?e.points||{}:{};
  var h='<div class="shtitle">'+(e?'تعديل '+e.name:'إضافة مستخدم')+'</div>';
  var st=supType(e);
  h+='<label class="flbl">النوع</label><select class="finp" id="m-utype" onchange="_empTypeChange(this)">'+userTypeOptions(e)+'</select>';
  h+='<div class="ui-hint mb-11">تُضاف الأنواع (محاسب، تسويق، موارد بشرية...) من الإعدادات ← القوائم ← أنواع المستخدمين.</div>';
  h+='<label class="flbl">الاسم</label><input class="finp" id="m-name" value="'+(e?e.name||'':'')+'" placeholder="مثال: خالد العتيبي"/>';
  h+='<label class="flbl">المسمى الوظيفي</label>'+tmTitleField('m-role',e?e.role||'':'');
  h+='<label class="flbl">الجوال</label><input class="finp" id="m-phone" type="tel" value="'+(e?e.phone||'':'')+'" placeholder="05xxxxxxxx"/>';
  h+='<div class="fgrid"><div><label class="flbl">انتهاء التثقيف</label><input class="mb-0 finp" id="m-hedu" type="date" value="'+(e?e.healthEduExpiry||'':'')+'"/></div>';
  h+='<div><label class="flbl">انتهاء الشهادة</label><input class="mb-0 finp" id="m-hcert" type="date" value="'+(e?e.healthCertExpiry||'':'')+'"/></div></div>';
  h+='<div class="mt-11">'+pcField('m-pin',{label:'كلمة السر',ph:e&&e.authUid?'فارغة = تبقى الحالية':'',phones:[e&&e.phone]})+'</div>';
  h+='<div id="m-qnote" style="display:'+(st==='quality'?'block':'none')+';padding:9px 11px;background:#F3F7FC;border-radius:9px;margin-bottom:11px;font-size:12px;color:#002A52;line-height:1.7;">'+ic('search')+'لمدير الجودة دائماً: تقييم الموظفين، تقييم الفروع، الزيارات الأسبوعية، التقييم الشهري، التراخيص. الأقسام الإضافية بالأسفل. نقاطه من التقييم الشهري ← «'+ic('settings')+'نقاط الأقسام».</div>';
  h+='<label id="m-opswrap" class="d-flex ai-center gap-8 p-9-11 bg-warn-soft r-9 mb-11 fs-12 fw-600 c-warn cur-pointer" style="display:'+(st==='admin'?'none':'')+'"><input type="checkbox" id="m-opsmgr"'+(_isOpsMgr(e)?' checked':'')+' class="w-17 h-17"/> '+ic('leaves')+'مدير التشغيل (يرفع إجازات موظفي كل الفروع)</label>';
  h+='<label class="d-flex ai-center gap-8 p-9-11 bg-brand-tint r-9 mb-11 fs-12 fw-600 c-brand cur-pointer"><input type="checkbox" id="m-depthead"'+(e&&e.deptHead===true?' checked':'')+' class="w-17 h-17"/> '+ic('employees')+'مدير القسم (يطلع على كل طلبات موظفي قسمه ومراسلاتهم)</label>';
  // الإضافة 3: المدير المباشر (يوصله تنبيه التصعيد). فاضي = مدير القسم للأقسام الإدارية، وإلا المدير العام
  h+='<label class="flbl">المدير المباشر (يصله تنبيه التأخير ويطلع على البيانات)</label><select class="finp" id="m-mgr"><option value="">تلقائي (مدير القسم، أو الرئيس التنفيذي)</option><option value="admin"'+(e&&e.managerId==='admin'?' selected':'')+'>الرئيس التنفيذي</option>'+
    (emps||[]).filter(function(x){return !e||x.id!==e.id;}).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(e&&e.managerId===x.id?' selected':'')+'>'+esc(x.name||'')+'</option>';}).join('')+'</select>';
  h+='<div id="m-supmods">'+rlField(e);
  h+='<div class="sechd">الأقسام</div><div class="mtgrid" id="mt-grid">'+buildMT()+'</div><div class="ui-hint mb-10" id="m-fldhint" style="display:'+(st==='admin'?'':'none')+'">'+fieldModsHint()+'</div>';
  h+='<div id="m-ptwrap" style="display:'+(st==='admin'?'none':'')+'"><div class="sechd">النقاط</div><div id="pt-grid">'+buildPT(pts)+'</div></div>';
  h+='</div>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveEmp()">'+(e?'حفظ':'إضافة')+'</button></div>';
  showM(h);rlFormHint();
}
function openAddEmp(){editEmpId=null;selM={};var t=userTypes()[0];if(t)(t.mods||[]).forEach(function(m){selM[m]=true;});empForm(null);}
// اختيار النوع: يعلّم أقسامه الافتراضية (لو له أقسام)، ويخفي اللي ما يخص الأقسام الإدارية
function _empTypeChange(sel){
  var t=_listAll('userTypes').find(function(x){return x.id===sel.value;})||{kind:sel.value,mods:[]};
  if((t.mods||[]).length){selM={};t.mods.forEach(function(m){selM[m]=true;});
    var cp={};MODS.forEach(function(m){var x=document.getElementById('pt-'+m.id);if(x)cp[m.id]=x.value;});
    document.getElementById('mt-grid').innerHTML=buildMT();document.getElementById('pt-grid').innerHTML=buildPT(cp);}
  if((t.mods||[]).length)document.querySelectorAll('#m-rl input:checked').forEach(function(x){x.checked=false;});rlFormHint();
  var adm=t.kind==='admin';
  document.getElementById('m-qnote').style.display=t.kind==='quality'?'block':'none';
  document.getElementById('m-opswrap').style.display=adm?'none':'';
  document.getElementById('m-ptwrap').style.display=adm?'none':'';
  document.getElementById('m-fldhint').style.display=adm?'':'none';
  if(adm){var om=document.getElementById('m-opsmgr');if(om)om.checked=false;}
}
function openEditEmp(){editEmpId=curEmp;var e=emps.find(function(x){return x.id===curEmp;});if(!e)return;selM={};(e.modules||[]).forEach(function(m){selM[m]=_acList(e)?acLet(m,false,e.acts):(e.viewMods||[]).indexOf(m)>=0||(!e.viewMods&&/^x_/.test(m))?'ro':true;});if(!e.bonusSet&&!e.modSet)selM.bonus=true;empForm(e);}
async function saveEmp(){
  var name=(document.getElementById('m-name').value||'').trim();
  var role=(document.getElementById('m-role').value||'').trim();
  var phone=(document.getElementById('m-phone').value||'').trim();
  var hedu=(document.getElementById('m-hedu').value||'').trim();
  var hcert=(document.getElementById('m-hcert').value||'').trim();
  var pr=pcRead('m-pin'),pin=pr.pin,pinErr=pr.err||(pin?pcCheck(pin,[phone]):'');
  if(!name){alert('الاسم مطلوب');return;}
  if(pinErr){alert('كلمة السر: '+pinErr);return;}
  var mods=Object.keys(selM).filter(function(k){return selM[k];});
  var pts={};mods.forEach(function(m){var x=document.getElementById('pt-'+m);if(x)pts[m]=parseInt(x.value)||0;});
  document.getElementById('fok').disabled=true;
  var utEl=document.getElementById('m-utype');
  var ut=utEl?(_listAll('userTypes').find(function(x){return x.id===utEl.value;})||null):null;
  var prev=editEmpId?(emps.find(function(x){return x.id===editEmpId;})||{}):{};
  var oldUid=prev.authUid||''; // يُحفظ قبل الحفظ لأن الكاش يحدّث نفس الكائن
  var newUid='';
  if(pin){
    try{
      newUid=await pcAccount(pin);
    }catch(e){alert((e&&e.pc?'':'تعذّر تفعيل كلمة السر: ')+(e&&e.message||''));document.getElementById('fok').disabled=false;return;}
  }
  var data={name:name,role:role,phone:phone,healthEduExpiry:hedu,healthCertExpiry:hcert,pin:'',modules:mods,
    points:Object.assign({},prev.points||{},pts), // لا تُحذف نقاط «نقاط الأقسام» (الجودة والنماذج)
    supType:ut?ut.kind:supType(prev),userType:ut?ut.id:(prev.userType||supType(prev)),bonusSet:true};
  var rlO=rlOut(_selMap()),rlI=rlFormIds();if(rlO.view.length||prev.viewMods||mods.some(function(m){return /^x_/.test(m);}))data.viewMods=rlO.view;
  if(rlI.length||_acList(prev)){data.acts=rlO.acts;data.viewMods=rlO.view;data.modSet=true;}
  if(rlI.length||rlIds(prev).length){data.roleIds=rlI;data.roleId=rlI[0]||'';}
  var dhEl=document.getElementById('m-depthead');if(dhEl)data.deptHead=!!dhEl.checked;
  var mgEl=document.getElementById('m-mgr');if(mgEl)data.managerId=mgEl.value||'';
  var omEl=document.getElementById('m-opsmgr');
  if(omEl){
    data.opsMgr=!!omEl.checked;
    // أول تعليم: ثبّت القيمة لبقية المشرفين حتى لا يُستنتج مدير تشغيل آخر تلقائياً
    if(!emps.some(function(x){return typeof x.opsMgr==='boolean';})){
      for(var oi=0;oi<emps.length;oi++){var ox=emps[oi];if(ox.id===editEmpId)continue;var ov=_isOpsMgr(ox);try{await fbUp('employees',ox.id,{opsMgr:ov});ox.opsMgr=ov;}catch(err){console.warn('opsMgr',err);}}
    }
  }
  if(editEmpId){
    await fbUp('employees',editEmpId,data);
    if(newUid)pinErr=await _linkPin(Object.assign({},prev,{id:editEmpId,name:name,authUid:oldUid}),newUid,mods);
    else if(oldUid){try{await fbUp('roles',oldUid,{inc:mods.indexOf('income')!==-1?'yes':''});}catch(e){}}
    var i=emps.findIndex(function(x){return x.id===editEmpId;});
    if(i!==-1)emps[i]=Object.assign(emps[i],data,newUid?{authUid:newUid}:{});
    closeM();renderEmps();
    if(document.getElementById('pg-pf').classList.contains('on'))tmRefresh();else openDet(editEmpId);
    if(pinErr)alert(pinErr);else if(newUid)tmDone(name,pin,!!oldUid);
  } else {
    var res=await fbAdd('employees',Object.assign({},data,{createdAt:new Date().toISOString()}));
    var nid=res.name?res.name.split('/').pop():'';
    var ne=Object.assign({id:nid},data);
    if(newUid&&nid)pinErr=await _linkPin(ne,newUid,mods);
    if(!emps.some(function(x){return x.id===nid;}))emps.push(ne);
    closeM();renderEmps();
    if(document.getElementById('pg-pf').classList.contains('on'))tmRefresh();
    if(pinErr)alert(pinErr);else if(newUid&&nid)tmDone(name,pin);
  }
}
// يربط كلمة السر بالبطاقة ويوقف القديمة (js/passcode.js). يرجّع نص الخطأ لو ما اكتملت، والبطاقة نفسها انحفظت
async function _linkPin(e,uid,mods){
  window._pcWho=e.name;
  try{await pcLinkEmp(e,uid,mods);return '';}
  catch(x){return x&&x.pc?x.message:'تم حفظ البيانات، ولم تكتمل كلمة السر. الرجاء حفظها مرة أخرى. ('+(x&&x.message||'')+')';}
  finally{window._pcWho='';}
}

// ── SUBS ──
function renderSubs(){
  _refreshSettingsIfOpen();
  var el=document.getElementById('sub-list');if(!el)return;
  if(!subs.length){el.innerHTML='<div class="empty-st"><div class="fs-44">'+ic('user',0,1)+'</div><div class="fs-13 mt-10">لا يوجد موظفون فرعيون</div></div>';return;}
  el.innerHTML=subs.map(function(s){
    var sup=emps.find(function(e){return e.id===s.supervisorId;});
    var onLeave=isOnLeave(s);
    return '<div class="card"><div class="crow">'+
      '<div class="fs-17 av a1">'+ic('user',0,1)+'</div>'+
      '<div class="ci"><div class="cn">'+s.name+(onLeave?' <span class="leavebadge">'+ic('leaves',0,1)+'</span>':'')+
      (s.healthCertExpiry?' '+expBadge(s.healthCertExpiry):'')+
      '</div><div class="cs">'+(s.role||'موظف فرعي')+' · '+(sup?'مشرف: '+sup.name:'غير معيّن')+'</div>'+bzLine(s)+'</div>'+
      '<div class="sbbtns">'+
      '<button class="c-ok bg-ok-soft sbbtn" onclick="editSub(\''+s.id+'\')">تعديل</button>'+
      (onLeave?'<button class="c-ok bg-ok-soft sbbtn" onclick="cancelLeave(\''+s.id+'\')">إلغاء إجازة</button>':
               '<button class="c-warn bg-warn-soft sbbtn" onclick="setLeave(\''+s.id+'\',\''+s.name+'\')">'+ic('leaves',0,1)+'</button>')+
      '<button class="c-brand bg-brand-soft sbbtn" onclick="moveSub(\''+s.id+'\',\''+s.name+'\')">نقل</button>'+
      '<button class="c-bad bg-bad-soft sbbtn" onclick="delSub(\''+s.id+'\')">حذف</button>'+
      '</div></div></div>';
  }).join('');
}
function subForm(s){
  var supOpts=orgSups(s&&s.supervisorId).map(function(e){return'<option value="'+e.id+'"'+(s&&e.id===s.supervisorId?' selected':'')+'>'+e.name+'</option>';}).join('');
  var h='<div class="shtitle">'+(s?'تعديل '+s.name:'إضافة موظف فرعي')+'</div>';
  h+='<label class="flbl">الاسم</label><input class="finp" id="sn" value="'+(s?s.name||'':'')+'" placeholder="مثال: محمد العمري"/>';
  h+='<label class="flbl">المسمى الوظيفي</label>'+jtField('sr',s?s.role||'':'','مثال: موظف كاشير')+'';
  h+='<label class="flbl">الجوال</label><input class="finp" id="sph" type="tel" value="'+(s?s.phone||'':'')+'" placeholder="05xxxxxxxx"/>';
  h+='<div class="fgrid"><div><label class="flbl">انتهاء التثقيف</label><input class="mb-0 finp" id="she" type="date" value="'+(s?s.healthEduExpiry||'':'')+'"/></div>';
  h+='<div><label class="flbl">انتهاء الشهادة</label><input class="mb-0 finp" id="shc" type="date" value="'+(s?s.healthCertExpiry||'':'')+'"/></div></div>';
  h+='<label class="mt-11 flbl">تعيين للمشرف</label>';
  h+='<select class="finp" id="ss"><option value="">— اختيار المشرف —</option>'+supOpts+'</select>';
  h+=bzFields(s);
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveSub(\''+(s?s.id:'')+'\')">'+( s?'حفظ':'إضافة')+'</button></div>';
  showM(h);
}
function openAddSub(){subForm(null);}
function editSub(id){var s=subs.find(function(x){return x.id===id;});if(s)subForm(s);}
async function saveSub(id){
  var name=(document.getElementById('sn').value||'').trim();if(!name){alert('الاسم مطلوب');return;}
  var role=(document.getElementById('sr').value||'').trim();
  var phone=(document.getElementById('sph').value||'').trim();
  var hedu=(document.getElementById('she').value||'').trim();
  var hcert=(document.getElementById('shc').value||'').trim();
  var supId=document.getElementById('ss').value;
  var sup=emps.find(function(e){return e.id===supId;});
  document.getElementById('fok').disabled=true;
  var data={name:name,role:role,phone:phone,healthEduExpiry:hedu,healthCertExpiry:hcert,supervisorId:supId||'',supervisorName:sup?sup.name:''};
  var old=id?subs.find(function(x){return x.id===id;}):null,bs=bzRead().v,na=bzAtt(old,bs);bzApply(old,data,bs);if(na)data.att=na;
  if(id){
    await fbUp('subEmployees',id,data);
    var i=subs.findIndex(function(x){return x.id===id;});
    if(i!==-1)subs[i]=Object.assign(subs[i],data);
    await bzAttRole(na);
  } else {
    var res=await fbAdd('subEmployees',Object.assign({},data,{createdAt:new Date().toISOString()}));
    var nid=res.name?res.name.split('/').pop():'';
    subs.push(Object.assign({id:nid},data));
  }
  closeM();renderSubs();
}
async function delSub(id){if(!confirm('حذف الموظف الفرعي؟'))return;await fbDel('subEmployees',id);subs=subs.filter(function(x){return x.id!==id;});renderSubs();}
function moveSub(id,name){
  var s=subs.find(function(x){return x.id===id;})||{},b=bzOf(s);
  var opts=orgSups(s.supervisorId).map(function(e){return'<option value="'+e.id+'"'+(e.id===s.supervisorId?' selected':'')+'>'+e.name+'</option>';}).join('');
  showM('<div class="shtitle">نقل '+name+'</div>'+(s.isLabEmp?'':'<div class="fs-12 c-text-2 bg-surface-2 r-9 p-9-11 mb-10">الحالي: '+esc(bzTxt(b))+'</div>')+
    '<label class="flbl">المشرف</label>'+
    '<select class="finp" id="ns"><option value="">— اختيار —</option>'+opts+'</select>'+bzFields(s)+
    '<label class="flbl" for="mv-d">من تاريخ</label><input class="finp" id="mv-d" type="date" value="'+bizDate()+'" max="'+bizDate()+'"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="doMove(\''+id+'\')">نقل</button></div>');
}
async function doMove(id){
  var nid=document.getElementById('ns').value;
  var sup=emps.find(function(e){return e.id===nid;});
  if(!nid){alert('يجب اختيار المشرف الجديد');return;}
  var s0=subs.find(function(x){return x.id===id;})||{},prevSup=s0.supervisorId||'',day=(document.getElementById('mv-d')||{}).value||bizDate();
  var rd=s0.isLabEmp?{v:null}:bzRead(true),c0=bzOf(s0),v=rd.v,hs=s0.bsHist||[],last=hs.length?hs[hs.length-1].d:'';
  if(rd.err){alert(rd.err);return;}
  if(day>bizDate()){alert('التاريخ لاحق لليوم. يُسجَّل النقل في يومه.');return;}
  if(v&&last&&day<last){alert('آخر نقل له كان '+last+'. يجب اختيار اليوم نفسه أو بعده.');return;}
  if(prevSup===nid&&(!v||(v.bid===c0.bid&&v.name===c0.name&&v.sh===c0.sh))){closeM();return;}
  var btn=document.getElementById('fok');if(btn)btn.disabled=true;
  // نقل الموظف
  var up=bzApply(s0,{supervisorId:nid||'',supervisorName:sup?sup.name:''},v,day),na=bzAtt(s0,v);if(na)up.att=na;
  try{await fbUp('subEmployees',id,up);}catch(e){alert('لم يُحفظ النقل: '+(e&&e.message||'الرجاء المحاولة مرة أخرى'));if(btn)btn.disabled=false;return;}
  var i=subs.findIndex(function(x){return x.id===id;}),mu=((subs[i]||{}).att||{}).uid,rx=mu&&prevSup!==nid&&(curRole==='super'||omCanMove())?{supervisorId:nid}:null;
  await bzAttRole(na,rx);
  // حساب حضوره يتبع مشرفه الجديد: إجازاته وطلباته توصل له هو
  if(rx&&!(na&&na.uid))try{await fbUp('roles',mu,rx);}catch(e){console.warn('move role',e);}
  if(i!==-1)Object.assign(subs[i],up);
  // سجل النقل — التقييمات السابقة تبقى للمشرف القديم ولا تُعدَّل
  if(prevSup!==nid){
    var logRec={subId:id,subName:(subs[i]||{}).name||'',fromSupId:prevSup,toSupId:nid||'',date:day,ts:Date.now()};
    await fbAdd('subTransferLog',logRec);
    (window._subTransferLog=window._subTransferLog||[]).push(logRec);
  }
  closeM();if(curRole==='supervisor'){renderSupEmployees(document.getElementById('sup-mod-body'));alert('انتقل '+(s0.name||''));return;}
  renderSubs();if(curEmp)openDet(curEmp);
}

// ── LEAVE ──
function setLeave(id,name){
  window._leaveId=id;
  showM('<div class="shtitle">إجازة '+name+'</div>'+
    '<label class="flbl">بداية الإجازة</label><input class="finp" id="ls" type="date" value="'+bizDate()+'"/>'+
    '<label class="flbl">نهاية الإجازة</label><input class="finp" id="le" type="date" value="'+bizDate()+'"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="saveLeave(\''+id+'\')">تأكيد</button></div>');
}
async function saveLeave(id){
  var s=document.getElementById('ls').value,e=document.getElementById('le').value;
  if(!s||!e){alert('التاريخان مطلوبان');return;}
  document.getElementById('fok').disabled=true;
  if(e<s){alert('نهاية الإجازة قبل بدايتها');document.getElementById('fok').disabled=false;return;}
  var cf=_lvConflicts(id,s,e);
  if(cf.length&&!confirm('⚠️ الفترة تتداخل مع إجازة: '+cf.map(function(x){return x.name+' ('+rsD(x.start)+' ← '+rsD(x.end)+')';}).join('، ')+'\nتسجيلها مع ذلك؟')){document.getElementById('fok').disabled=false;return;}
  await _saveSubLeave(id,s,e);
  closeM();renderSubs();if(curEmp)openDet(curEmp);
}
async function cancelLeave(id){
  await _cancelSubLeave(id);
  renderSubs();if(curEmp)openDet(curEmp);
}

// ── MONTH SEL ──
function initMonthSel(){
  var sel=document.getElementById('rev-month');if(!sel||sel.options.length>0)return;
  var n=new Date();
  for(var i=0;i<6;i++){var d=new Date(n.getFullYear(),n.getMonth()-i,1);var v=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');var l=d.toLocaleDateString(RS_LOC,{year:'numeric',month:'long'});var o=document.createElement('option');o.value=v;o.textContent=l;sel.appendChild(o);}
}

// ── SUPERVISOR HOME ──
function renderSupHome(){
  var body=document.getElementById('sup-body');if(!body||!curUser)return;
  if(window.calHomeAlert)setTimeout(calHomeAlert,300);
  if(window.stkSupAlert)setTimeout(stkSupAlert,320);
  if(window.mlLoad)setTimeout(mlLoad,400);
  if(window.ibStart)setTimeout(ibStart,350);
  if(window.nfHomeAlert)setTimeout(nfHomeAlert,380);
  if(window.tkHomeAlert)setTimeout(tkHomeAlert,420);
  if(window.ciHomeAlert)setTimeout(ciHomeAlert,460);
  if(window.cmHomeAlert)setTimeout(cmHomeAlert,500);
  if(window.dgLoad)dgLoad(true).then(function(){if(window.renderBadges)renderBadges();});
  var emp=curUser;
  var rl=document.getElementById('sup-role');if(rl)rl.textContent=isAdminKind(emp)||supType(emp)==='quality'?userTypeName(emp):'مشرف';
  if(supType(emp)==='quality'){renderQualityHome(body,emp);setTimeout(renderBadges,50);return;}
  if(isAdminKind(emp)){_renderAdminKindHome(body,emp);return;}
  var mySubs=subs.filter(function(s){return s.supervisorId===emp.id;});
  var onLeaveCnt=mySubs.filter(function(s){return isOnLeave(s);}).length;
  var mods=orgMods(emp);
  var showMods=MODS.filter(function(m){return m.id!=='purchasing_mgr'&&m.id!=='calendar_edit'&&m.id!=='push_try'&&!uxHidden(m.id)&&(m.always||mods.indexOf(m.id)!==-1||(m.id==='bonus'&&!emp.bonusSet&&!emp.modSet));});
  var extraIds=['visits','daily','tasks','monthly_review','sales_target','equipment'];
  if(emp.modSet)extraIds=[]; // مربوط بدور: أقسامه المكتوبة بس
  extraIds.forEach(function(eid){if(!uxHidden(eid)&&!showMods.find(function(m){return m.id===eid;})){var m=MODS.find(function(x){return x.id===eid;});if(m)showMods.unshift(m);}});
  var h='<div class="greet"><div class="gname">مرحباً، '+emp.name+'</div>'+
    '<div class="gsub">'+'الموظفون الفرعيون: '+mySubs.length+(onLeaveCnt?' · '+onLeaveCnt+' بإجازة':'')+'</div></div>';
  h+='<div class="mgrid">'+attMineCard();
  showMods.forEach(function(m){
    h+='<div class="mcard"'+(m.id==="tasks"||m.id==="whatsapp"||m.id==="issues"||m.id==="licenses"||m.id==="requests"?' data-sec="'+m.id+'"':'')+' onclick="supModById(\''+m.id+'\')">'+
      '<div class="mico">'+modIco(m.id,m.i)+'</div><div class="mname">'+esc(m.n)+'</div></div>';
  });
  if(customFormsFor(emp).length)h+='<div class="mcard" onclick="supModById(\'forms\')"><div class="mico">'+modIco('forms','📝')+'</div><div class="mname">النماذج</div></div>';
  h+='<div class="mcard" data-sec="leaves" onclick="supModById(\'leaves\')">'+
    '<div class="mico">'+modIco('leaves','🌴')+'</div><div class="mname">'+esc(uxName('leaves',_isOpsMgr(emp)?'إجازات الموظفين':'الإجازات'))+'</div></div>';
  h+=pfCardHtml()+pcMineCard();
  h+='<div class="mcard" data-sec="visit_notes" onclick="supModById(\'visit_notes\')"><div class="mico">'+modIco('visit_notes','📝')+'</div><div class="mname">'+esc(uxName('visit_notes','ملاحظات الزيارات'))+'</div></div>';
  // تقييمي تم حذفه — التقييم الشهري الآن موحد في monthly_review
  h+='</div>';
  body.innerHTML=h;
  pfCardShow();
  // أعد رسم الإشعارات بعد بناء الصفحة
  setTimeout(renderBadges,50);
}

// قسم إداري (محاسب، تسويق، موارد بشرية...): أقسامه المختارة + الطلبات والتقويم، بدون زيارات ولا تقرير يومي
function _renderAdminKindHome(body,emp){
  var mods=orgMods(emp);
  var card=function(m){return '<div class="mcard"'+(m.id==='requests'?' data-sec="requests"':'')+' onclick="supModById(\''+m.id+'\')"><div class="mico">'+modIco(m.id,m.i)+'</div><div class="mname">'+esc(m.n)+'</div></div>';};
  var shared=['requests','calendar','emp_board','manual'],isShared=function(m){return shared.indexOf(m.id)!==-1&&!uxHidden(m.id);};
  var own=MODS.filter(function(m){return mods.indexOf(m.id)!==-1&&m.id!=='calendar_edit'&&m.id!=='push_try'&&!uxHidden(m.id)&&!isShared(m);});
  var tt=document.getElementById('sup-title');if(tt)tt.textContent='نظام التشغيل';
  var h='<div class="greet"><div class="gname">مرحباً، '+esc(emp.name)+'</div></div>';
  if(attMine())h+='<section class="mgroup"><div class="mgrid">'+attMineCard()+'</div></section>';
  if(own.length)h+='<section class="mgroup"><div class="mgroup-h">'+esc(userTypeName(emp))+'</div><div class="mgrid">'+own.map(card).join('')+'</div></section>';
  h+='<section class="mgroup"><div class="mgroup-h">مشترك مع الأقسام</div><div class="mgrid">'+MODS.filter(isShared).map(card).join('')+pfCardHtml()+attTeamCard()+pcMineCard();
  if(customFormsFor(emp).length)h+='<div class="mcard" onclick="supModById(\'forms\')"><div class="mico">'+modIco('forms','📝')+'</div><div class="mname">النماذج</div></div>';
  body.innerHTML=h+'</div></section>';
  pfCardShow();attTeamCardShow();
  setTimeout(renderBadges,50);
}
function supModById(id){
  var mod=MODS.find(function(m){return m.id===id;});
  var name=mod?mod.n:uxName(id,id==='leaves'?'الإجازات':EXTRA_MOD_NAMES[id]?EXTRA_MOD_NAMES[id][0]:id);
  var ico=mod?mod.i:(id==='leaves'?'🌴':EXTRA_MOD_NAMES[id]?EXTRA_MOD_NAMES[id][1]:'');
  onSupModClick(id,name,ico);
}

// ── HANDLER FUNCTIONS ──
function handleBranchClick(el){
  var idx=parseInt(el.getAttribute('data-bidx'));
  var bid=el.getAttribute('data-bid')||'';
  window._svBrId=bid;
  openSupVisitModal(idx);
}
function handleAdminBranchClick(el){
  var idx=parseInt(el.getAttribute('data-bidx'));
  var bid=el.getAttribute('data-bid')||'';
  var empId=el.getAttribute('data-empid');
  var emp=emps.find(function(e){return e.id===empId;});
  var branches=emp?(emp.branches||[]).filter(function(b){return b&&b.name;}):[];
  var b=branches[idx];
  window._vBrId=bid;
  // التاريخ الافتراضي: اليوم إن كان ضمن الأسبوع المختار، وإلا سبت ذلك الأسبوع
  if(b)openVisitModal(empId,idx,b.name,bid,_defaultVisitDate(periodFromKey(window._adminVisitPeriod||periodOf(bizDate()).key)));
}
// ── كل شهر مستقل: الأسبوع (سبت→جمعة) يُقطع عند حدود الشهر، والهدف بنسبة أيام الجزء ──
function periodOf(ds){
  var d=_ymd(ds),sat=_satOf(d),fri=new Date(sat);fri.setDate(sat.getDate()+6);
  var ms=new Date(d.getFullYear(),d.getMonth(),1),me=new Date(d.getFullYear(),d.getMonth()+1,0);
  var st=sat<ms?ms:sat,en=fri>me?me:fri;
  return{key:_fmt(st)+'_'+_fmt(en),start:st,end:en,wk:_fmt(sat),days:Math.round((en-st)/864e5)+1};
}
function periodFromKey(k){var x=String(k||'');return periodOf(/^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):bizDate());}
function prevPeriod(p){var d=new Date(p.start);d.setDate(d.getDate()-1);return periodOf(_fmt(d));}
function nextPeriod(p){var d=new Date(p.end);d.setDate(d.getDate()+1);return periodOf(_fmt(d));}
function periodLabel(p){
  var o={day:'numeric',month:'short'};
  return p.start.toLocaleDateString(RS_LOC,o)+' ← '+p.end.toLocaleDateString(RS_LOC,o)+(p.days<7?' ('+arC(p.days,'يوم')+')':'');
}
function periodSelectorHtml(curKey,changeFn,shiftFn,selId){
  var cur=periodOf(bizDate()),p=cur,opts='',found=false;
  for(var i=0;i<14;i++){
    if(p.key===curKey)found=true;
    opts+='<option value="'+p.key+'"'+(p.key===curKey?' selected':'')+'>'+(i===0?'الحالي · ':'')+periodLabel(p)+'</option>';
    p=prevPeriod(p);
  }
  if(!found){var q=periodFromKey(curKey);opts+='<option value="'+q.key+'" selected>'+periodLabel(q)+'</option>';}
  var btn='min-width:44px;padding:8px 12px;background:#F2F2F7;border:none;border-radius:9px;font-size:14px;font-weight:700;cursor:pointer;';
  return '<div class="d-flex gap-6 ai-center mb-12">'+
    '<button onclick="'+shiftFn+'(-1)" style="'+btn+'" title="السابق">→</button>'+
    '<select class="m-0 flex-1 finp"'+(selId?' id="'+selId+'"':'')+' onchange="'+changeFn+'(this.value)">'+opts+'</select>'+
    '<button onclick="'+shiftFn+'(1)" style="'+btn+'" title="التالي"'+(curKey===cur.key?' disabled':'')+'>←</button></div>';
}
function _shiftPeriodKey(curKey,dir){
  var P=periodFromKey(curKey||periodOf(bizDate()).key),n=dir<0?prevPeriod(P):nextPeriod(P);
  return n.start>periodOf(bizDate()).start?P.key:n.key;
}
function changeAdminVisitWeek(k){window._adminVisitPeriod=k;renderVisits();}
function shiftAdminVisitWeek(dir){changeAdminVisitWeek(_shiftPeriodKey(window._adminVisitPeriod,dir));}
function _supVisitsBody(){return curRole==='supervisor'?document.getElementById('sup-mod-body'):(document.getElementById('visits-body')||document.getElementById('sup-mod-body'));}
function shiftSupWeek(dir){changeSupWeek(_shiftPeriodKey(window._supPeriodKey,dir));}
function _defaultVisitDate(P){var t=bizDate();return (t>=_fmt(P.start)&&t<=_fmt(P.end))?t:_fmt(P.start);}
function admEditVisitDay(el){
  var empId=el.getAttribute('data-empid'),idx=parseInt(el.getAttribute('data-bidx')),bid=el.getAttribute('data-bid')||'';
  var emp=emps.find(function(e){return e.id===empId;});
  var b=emp?(emp.branches||[]).filter(function(x){return x&&x.name;})[idx]:null;
  window._vBrId=bid;
  if(b)openVisitModal(empId,idx,b.name,bid,el.getAttribute('data-date'));
}

// ── LEAVE HELPERS ──
// ── الإجازات ──
// سجل الإجازات يُحفظ في leaves[] (حتى يبقى تقييم الأشهر الماضية صحيحاً)، والإجازة الحالية في leaveStart/leaveEnd
function subLeaves(sub){
  var l=(Array.isArray(sub&&sub.leaves)?sub.leaves:[]).filter(function(x){return x&&x.start&&x.end;}).map(function(x){return{start:x.start,end:x.end};});
  if(sub&&sub.leaveStart&&sub.leaveEnd&&!l.some(function(x){return x.start===sub.leaveStart;}))l.push({start:sub.leaveStart,end:sub.leaveEnd});
  return l;
}
function isOnLeave(sub,ds){
  var d=ds||bizDate();
  return subLeaves(sub).some(function(x){return d>=x.start&&d<=x.end;});
}
function leaveOverlapsRange(sub,from,to){
  return subLeaves(sub).some(function(x){return x.start<=to&&x.end>=from;});
}
function leaveTxt(sub){
  if(!sub.leaveStart||!sub.leaveEnd)return'';
  return 'إجازة: '+sub.leaveStart+' ← '+sub.leaveEnd;
}
async function _saveSubLeave(id,s,e){
  var sub=subs.find(function(x){return x.id===id;})||{};
  var hist=subLeaves(sub).filter(function(x){return x.start!==s&&x.start!==sub.leaveStart;});
  hist.push({start:s,end:e});
  await fbUp('subEmployees',id,{leaveStart:s,leaveEnd:e,leaves:hist});
  sub.leaveStart=s;sub.leaveEnd=e;sub.leaves=hist;
}
async function _cancelSubLeave(id){
  var sub=subs.find(function(x){return x.id===id;})||{};
  var today=bizDate(),y=_ymd(today);y.setDate(y.getDate()-1);var yesterday=_fmt(y),hist=[];
  // على آخر نسخة من البطاقة، والإجازة الحالية بس هي اللي تتغير: النوع ورقم الطلب وباقي الإجازات تبقى بالحرف
  var c=await fbEdit('subEmployees',id,function(cur,raw){
    var o=Array.isArray(cur.leaves)?cur.leaves:[],V=(((raw.fields.leaves||{}).arrayValue||{}).values||[]).slice(),s=cur.leaveStart||'',e=cur.leaveEnd||'',k=-1;
    o.forEach(function(x,i){if(x&&x.start===s&&x.end===e)k=i;});
    if(s&&k<0){if(s<=yesterday)V.push(toFVal({start:s,end:e>yesterday?yesterday:e}));}   // بطاقة قديمة: التاريخ مو في القائمة
    else if(s&&e>yesterday){
      if(s>yesterday)V.splice(k,1);                                                       // لم تبدأ بعد → تُلغى بالكامل
      else V[k]={mapValue:{fields:Object.assign({},V[k].mapValue.fields,{end:toFVal(yesterday)})}}; // قُطعت → تنتهي أمس
    }
    return {leaveStart:'',leaveEnd:'',leaves:{__fv:{arrayValue:{values:V}}}};
  });
  hist=c.leaves;
  sub.leaveStart='';sub.leaveEnd='';sub.leaves=hist;
}
