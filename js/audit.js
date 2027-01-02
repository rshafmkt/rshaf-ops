// ══ سجل التعديلات: مين عدّل ووش عدّل ومتى ══
// auditLog/{id} = {uid, by, byName, byDept, act create|update|delete, col, doc, label, ch:[{f,b,a}], day 'YYYY-MM-DD', at (وقت الخادم)}
// ينكتب مع التعديل نفسه في عملية وحدة: يا ينحفظون الاثنين يا ولا واحد. القواعد: يزيد بس، ما أحد يعدّله أو يمسحه حتى المدير العام،
// وما أحد يكتب باسم غيره. يقراه المدير العام، ومدير القسم الإداري يشوف تعديلات قسمه بس.
// الخصوصية: القيم تنكتب للحقول اللي في AU_SHOW بس. الباقي (الجوال، الهوية، رموز الدخول، الشهادات...) ينكتب إنه تغيّر بدون قيمته.
// مفتاح السجل. اشتغل 27 ديسمبر 2026 بعد نشر قواعد auditLog في فايربيس. لو رجعت القواعد لنسخة أقدم، رجّعه false: بدونها السجل ما يكون محمي.
var AU_ON=true;
var AU_COLS={sections:'الأقسام الأساسية',employees:'الموظفون',subEmployees:'موظفو الفروع',roles:'حسابات الدخول',appConfig:'الإعدادات',appLists:'القوائم',reqConfig:'إعدادات الطلبات',opsLists:'قوائم التشغيل',opsSchedules:'جدولة القوائم',
  recurringTasks:'المهام المتكررة',attGeo:'أماكن الحضور',attLeaves:'الإجازات',leaveRequests:'الإجازات',empProfiles:'الإجازات',incomeCfg:'إعدادات الدخل',incomeShifts:'مراجعة الدخل',equipment:'المعدات',suppliers:'الموردون',
  branchLicenses:'تراخيص الفروع',labSettings:'إعدادات المعمل',warehouseSettings:'إعدادات المستودع',salesTargets:'هدف المبيعات',bonusData:'البونص',opsCalendar:'تقويم الشهر',circulars:'التعاميم',
  delegations:'التفويض',companyDocs:'أوراق الشركة',staffDocs:'الإقامات والعقود',formDefs:'النماذج',policies:'دليل التشغيل'};
// هذي ينكتب حذفها بس، لأن سجل خطواتها داخلها
var AU_DEL={opsPhotos:'صور المهام',tasks:'المهام',teamTasks:'مهام الفريق',requests:'الطلبات',visits2:'الزيارات',branchEvals:'تقييم الفروع',empIssues:'مشاكل الموظفين',adminVisits:'زيارات الإدارة',waRecords:'الواتساب',attDevices:'ربط جوال الحضور'};
var AU_F={description:'التفاصيل',deadlineDays:'المدة بالأيام',importance:'قيمة الخصم',finalExitDate:'الخروج النهائي',finalExitNote:'ملاحظة الخروج',name:'الاسم',nameEn:'الاسم بالإنجليزي',title:'العنوان',role:'المسمى',modules:'الصلاحيات',deptHead:'مدير القسم',managerId:'المدير المباشر',userType:'النوع',supType:'نوع الإشراف',opsMgr:'مدير التشغيل',active:'مفعّل',
  paused:'إيقاف الدخول',inc:'صلاحية الدخل',status:'الحالة',deleted:'محذوف',steps:'الخطوات',start:'البداية',windowMin:'المدة بالدقائق',listName:'القائمة',roleId:'الدور',userRoles:'الأدوار',viewMods:'اطلاع فقط',items:'المحتوى',branchName:'الفرع',shift:'الشفت',typeName:'النوع',estValue:'القيمة',lifeYears:'العمر',
  purchaseDate:'تاريخ الشراء',serial:'الرقم التسلسلي',archived:'الأرشفة',events:'الفعاليات',phone:'الجوال',healthCertExpiry:'الشهادة الصحية',healthEduExpiry:'التثقيف الصحي',iqama:'تاريخ الإقامة',contract:'تاريخ العقد',branches:'الفروع',supervisorId:'المشرف',
  points:'النقاط',att:'الدوام',leaves:'الإجازات',leaveStart:'الإجازات',leaveEnd:'الإجازات',authUid:'كلمة السر',firstUid:'كلمة السر الأولى',shiftAuth:'كلمات سر الشفتات',accountants:'المحاسبون',opsPaused:'إيقاف الشفتات',shifts:'الشفتات',review:'المراجعة',moves:'التنقلات',maint:'الصيانة',notes:'الملاحظات',decidedBy:'صاحب القرار',types:'أنواع الطلبات',levels:'مستويات الموافقة'};
var AU_SHOW={deadlineDays:1,importance:1,finalExitDate:1,name:1,nameEn:1,title:1,role:1,modules:1,deptHead:1,managerId:1,userType:1,supType:1,opsMgr:1,active:1,paused:1,inc:1,status:1,deleted:1,steps:1,start:1,windowMin:1,listName:1,branchName:1,roleId:1,items:1,shift:1,typeName:1,estValue:1,lifeYears:1,purchaseDate:1,serial:1,archived:1,events:1,types:1,levels:1};
var AU_W={approved:'معتمد',rejected:'مرفوض',active:'نشط',repair:'في الصيانة',retired:'خارج الخدمة',supervisor:'موظف إداري أو مشرف',staff:'موظف فرع',branch:'فرع',accountant:'محاسب','new':'جديد',pending:'قيد المراجعة',late:'متأخرة',not_done:'لم تُنفّذ',done:'مكتملة',pending_approval:'بانتظار الاعتماد',in_progress:'قيد التنفيذ',on_hold:'متوقفة',returned:'مرجّعة',cancelled:'ملغاة'};
var AU_SKIP={uv:1,accDept:1,finalExitAt:1,modSet:1,bonusSet:1,bsHist:1,supervisorName:1,updatedAt:1,updatedBy:1,createdAt:1,createdBy:1,decidedAt:1,at:1,pin:1,log:1,seen:1,ownerId:1,typeId:1,listId:1,branchId:1,uid:1,empId:1,subId:1,who:1,byName:1,by:1};
function _auCut(s,n){s=String(s==null?'':s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s;}
function _auName(id){if(id==='admin')return 'الرئيس التنفيذي';var e=(emps||[]).find(function(x){return x.id===id;});return e?e.name||'':'';}
// هل هالكتابة تنسجل؟ يرجّع اسم القسم أو ''
function auSec(col,id,act){
  if(!AU_ON)return '';
  if(curRole!=='super'&&curRole!=='supervisor'&&curRole!=='accountant')return '';
  if(!_auth.uid)return '';
  if(id==='branchDir'||id==='counter'||id==='_run')return ''; // يكتبها النظام لحاله
  if(col==='empProfiles'&&act==='delete')return '';
  if(col==='tasks'&&(window._tkAu||/^avtask_/.test(id)))return AU_DEL.tasks; // مهام خصم نقاط الزيارات: كل تغيير فيها ينكتب
  return AU_COLS[col]||(act==='delete'&&AU_DEL[col])||'';
}
function _auVal(k,v){
  if(v===undefined||v===null||v==='')return '';
  if(v===true)return 'نعم';if(v===false)return 'لا';
  if((k==='modules'||k==='viewMods')&&Array.isArray(v))return v.map(function(m){var x=MODS.find(function(y){return y.id===m;});return x?x.n:m;}).join('، ');
  if(k==='roleId'){var rr=typeof rlRaw==='function'&&rlRaw().find(function(x){return x.id===v;});return rr?rr.name:'دور محذوف';}
  if(k==='managerId')return _auName(v)||'موظف';
  if(k==='userType'||k==='supType')return typeof listName==='function'?listName('userTypes',v)||v:v;
  if(k==='status'||k==='role')return AU_W[v]||String(v);
  if(typeof v==='object')return '';
  if(k==='shift'&&typeof BZ_SH!=='undefined'&&BZ_SH[v])return BZ_SH[v];
  return String(v);
}
// فرق حقل واحد: {f,b,a} أو null
function _auDiff(k,b,a){
  if(k==='lv')return {f:'رصيد الإجازات',b:_auCut(window._lbWas||'',300),a:_auCut(window._lbCh||'تغيّر',300)};
  if(k==='del')return {f:a?'حذف':'استرجاع',b:'',a:a?'نُقلت إلى المحذوف':'أُعيدت من المحذوف'};
  if(k==='acts'||k==='roleIds'){var tx=_auActs(k,b,a);return tx&&{f:k==='acts'?'الصلاحيات':'الأدوار',b:tx[0],a:tx[1]};}if(k==='roleId')return null; // نفس roleIds
  if(k==='lvBal')return {f:'إعدادات رصيد الإجازات',b:'',a:a?'السنوي '+arC(a.annual,'يوم'):''};
  if(k==='ui')return {f:'الأيقونات',b:'',a:_auCut(window._uxCh||'تغيّر',300)};
  if(AU_SKIP[k]||JSON.stringify(b===undefined?null:b)===JSON.stringify(a===undefined?null:a))return null;
  if((b===undefined||b===null||b===''||b===false)&&(a===undefined||a===null||a===''||a===false))return null;
  var f=AU_F[k]||(AU_LISTS()[k]&&AU_LISTS()[k].title)||'بيانات أخرى';
  // قوائم فيها عناصر بأسماء: وش انضاف وانشال وتعدّل
  if(Array.isArray(a)&&a.length+(Array.isArray(b)?b.length:0)&&[].concat(a,b||[]).every(function(x){return x&&typeof x==='object'&&x.id;})&&(AU_SHOW[k]||AU_LISTS()[k])){
    var B={},A={},nm=function(L){return L.slice(0,4).map(function(x){return _auCut(x.name||x.title||x.t||x.id,30);}).join('، ')+(L.length>4?' و'+(L.length-4)+' غيرها':'');};
    (b||[]).forEach(function(x){B[x.id]=x;});a.forEach(function(x){A[x.id]=x;});
    var add=a.filter(function(x){return !B[x.id];}),rem=(b||[]).filter(function(x){return !A[x.id]||(A[x.id].deleted&&!x.deleted);}),chg=a.filter(function(x){return B[x.id]&&!(x.deleted&&!B[x.id].deleted)&&JSON.stringify(B[x.id])!==JSON.stringify(x);});
    var t=[add.length?'إضافة: '+nm(add):'',rem.length?'إزالة: '+nm(rem):'',chg.length?'تعديل: '+nm(chg):''].filter(Boolean).join(' | ')||'تغيّر الترتيب';
    return {f:_auCut(f,60),b:'',a:_auCut(t,300)};
  }
  if(k==='modules'||k==='viewMods'){
    var X=Array.isArray(b)?b:[],Y=Array.isArray(a)?a:[],p=Y.filter(function(m){return X.indexOf(m)<0;}),q=X.filter(function(m){return Y.indexOf(m)<0;});
    if(!p.length&&!q.length)return null;
    return {f:_auCut(f,60),b:q.length?_auCut('إزالة: '+_auVal(k,q),300):'',a:p.length?_auCut('إضافة: '+_auVal(k,p),300):''};
  }
  if(!AU_SHOW[k]||typeof a==='object'&&a!==null)return {f:_auCut(f,60),b:'',a:'تغيّر'};
  return {f:_auCut(f,60),b:_auCut(_auVal(k,b),120)||'فارغ',a:_auCut(_auVal(k,a),120)||'فارغ'};
}
// الصلاحيات والأدوار: وش انضاف ووش انشال، بأسمائها
function _auActs(k,b,a){
  var X=Array.isArray(b)?b:[],Y=Array.isArray(a)?a:[],p=Y.filter(function(x){return X.indexOf(x)<0;}),q=X.filter(function(x){return Y.indexOf(x)<0;});if(!p.length&&!q.length)return null;
  var tx=function(L){if(k==='roleIds')return L.map(function(x){var r=rlRaw().find(function(z){return z.id===x;});return r?r.name:'دور محذوف';}).join('، ');var o={};L.forEach(function(x){var i=x.lastIndexOf(':'),m=x.slice(0,i);(o[m]=o[m]||[]).push(acName(x.slice(i+1)));});return Object.keys(o).map(function(m){return rlModName(m)+' ('+o[m].join('، ')+')';}).join('، ');};
  return [q.length?_auCut('إزالة: '+tx(q),300):'',p.length?_auCut('إضافة: '+tx(p),300):''];
}
function AU_LISTS(){return typeof LISTS==='object'&&LISTS?LISTS:{};}
function _auLabel(col,id,o){
  if(col==='roles')return o.role==='super'?'الرئيس التنفيذي':_auName(o.empId)||o.name||window._pcWho||(o.branchName?o.branchName+(o.shiftName?' '+o.shiftName:''):'')||'حساب دخول';
  if(col==='opsCalendar')return id==='0000-00'?'المتكرر كل شهر':id;
  if(col==='appConfig'||col==='appLists'||col==='reqConfig')return '';
  return o.name||o.title||o.listName||o.subName||(o.branchName?o.branchName+(o.date?' '+o.date:''):'')||o.date||'';
}
function auEntry(col,id,act,before,data,blind){
  if(col==='empProfiles'){if(!data||!data.lv)return null;act='update';before=before||{};data={lv:data.lv};} // البيانات الشخصية ما تدخل السجل، رصيد الإجازات بس
  var all=Object.assign({},before||{},data||{}),ch=[],done={};
  if(act==='update')Object.keys(data).forEach(function(k){if('acts' in data&&(k==='modules'||k==='viewMods'))return; /* تنحسب من الصلاحيات */var d=_auDiff(k,before?before[k]:undefined,data[k]);if(d&&!(d.a==='تغيّر'&&done[d.f])){done[d.f]=1;if(blind)d.b='';ch.push(d);}});
  if(act==='create'&&data.modules&&data.modules.length)ch.push({f:AU_F.modules,b:'',a:_auCut(_auVal('modules',data.modules),300)});
  if(col==='tasks'&&act==='update'&&data.empId&&before&&before.empId&&data.empId!==before.empId&&typeof tkName==='function')ch.push({f:'المسؤول',b:_auCut(tkName(before.empId)||'—',80),a:_auCut(tkName(data.empId)||'—',80)});
  if(col==='roles'&&act!=='update')ch.push({f:'كلمة السر',b:'',a:act==='create'?'جديدة':'توقفت'});
  if(act==='update'&&!ch.length)return null;
  // مهمة خصم نقاط الزيارة: ينكتب هل الخصم انحسب ولا انشال (نفس evalTasksRating)
  if(col==='tasks'&&act==='update'&&data.status&&/^avtask_/.test(id)&&['late','not_done','done','cancelled'].indexOf(data.status)>=0)ch.push({f:'خصم '+arC(all.importance||AV_TASK_DEDUCT,'نقطة',1),b:'',a:data.status==='late'||data.status==='not_done'?'محتسب':'غير محتسب'});
  var sup=curRole==='supervisor'&&curUser;
  return {uid:_auth.uid,by:curRole==='super'?'admin':curRole==='accountant'?'acc':sup?curUser.id:'',byName:_auCut(curRole==='super'?'الرئيس التنفيذي':sup?curUser.name:(typeof curAcc!=='undefined'&&curAcc&&curAcc.name)||'المحاسب',80),
    byDept:sup?String(curUser.userType!=null?curUser.userType:curUser.supType!=null?curUser.supType:'branch'):'',act:act,col:col,doc:String(id).slice(0,200),label:_auCut(_auLabel(col,id,all),150),ch:ch.slice(0,20),day:opsNow().date};
}
function _auId(){var A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',b=new Uint8Array(20),s='';crypto.getRandomValues(b);for(var i=0;i<20;i++)s+=A[b[i]%62];return s;}
function _auRoot(){return FB.slice(FB.indexOf('/v1/')+4);}
async function _auCommit(w,entry){
  var log={update:{name:_auRoot()+'/auditLog/'+_auId(),fields:toF(entry)},currentDocument:{exists:false},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]};
  return _fbFetch(FB+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:[w,log]})});
}
// لو رفض الخادم العمليتين مع بعض (مثلاً قواعد السجل ما انتشرت)، نجرّب التعديل لحاله، ونقول للمستخدم إنه ما انسجل
async function _auTry(w,entry,plain){
  try{return {r:await _auCommit(w,entry)};}
  catch(e){
    if(!e||e.status!==403)throw e;
    var p=await plain();console.warn('auditLog: حُفظ التعديل بدون سجل',entry.col);
    if(window.fbToast){fbToast('تم حفظ التعديل، ولم يُكتب في سجل التعديلات','err');setTimeout(function(){fbToast('');},5000);}
    return {p:p};
  }
}
// تستخدمها js/core.js داخل fbUp و fbAdd و fbDel. ترجّع نفس شكل رد Firestore
async function auUp(col,id,data,fs,keys,plain){
  // القيمة القديمة من الخادم. لو ما يقدر يقراها (blind) ينكتب الجديد بس
  // حسابات الدخول ما يقراها إلا المدير العام، فغيره ما نحاول نقراها
  var raw=null,blind=col==='roles'&&curRole!=='super';if(!blind)try{raw=await attRaw(col,id);}catch(e){blind=true;}
  var ex=!!(raw&&raw.fields),en=auEntry(col,id,ex||(blind&&!(col==='roles'&&data.role))?'update':'create',ex?_fbDoc(raw):null,data,blind);
  if(!en)return plain();
  var name=_auRoot()+'/'+col+'/'+id,x=await _auTry({update:{name:name,fields:fs},updateMask:{fieldPaths:keys}},en,plain);
  if(x.p)return x.p;
  var t=((x.r&&x.r.writeResults||[])[0]||{}).updateTime||(x.r&&x.r.commitTime)||'';
  return {name:name,fields:Object.assign({},ex?raw.fields:{},fs),createTime:ex?raw.createTime:t,updateTime:t};
}
async function auAdd(col,data,fs,plain,nid){
  var id=nid||_auId(),name=_auRoot()+'/'+col+'/'+id,x=await _auTry({update:{name:name,fields:fs},currentDocument:{exists:false}},auEntry(col,id,'create',null,data),plain);
  if(x.p)return x.p;
  var t=((x.r&&x.r.writeResults||[])[0]||{}).updateTime||(x.r&&x.r.commitTime)||'';
  return {name:name,fields:fs,createTime:t,updateTime:t};
}
async function auDel(col,id,plain){
  var raw=null;if(col!=='roles'||curRole==='super')try{raw=await attRaw(col,id);}catch(e){raw=null;}
  await _auTry({delete:_auRoot()+'/'+col+'/'+id},auEntry(col,id,'delete',raw&&raw.fields?_fbDoc(raw):{},{}),plain);
}

// ── الشاشة ──
if(AU_ON&&window.MODS)MODS.push({id:'audit',n:'سجل التعديلات',i:'🕓',pts:false,adminOnly:true});
var AU={body:null,days:7,who:'',sec:'',list:[],max:100};
if(window.RS_ICONS&&!RS_ICONS.audit)RS_ICONS.audit=RS_ICONS.clock;
function auCan(){return AU_ON&&(curRole==='super'||tmHead());}
async function auInit(body){
  if(body)AU.body=body;if(!auCan()){AU.body.innerHTML=UI.empty('lock','السجل للرئيس التنفيذي ومدير القسم فقط');return;}
  AU.body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';AU.max=100;
  var t=opsNow().date,days=[];for(var i=0;i<AU.days;i++)days.push(opsAddDays(t,-i));
  var f=[['day','IN',days]];if(curRole!=='super')f.push(['byDept','EQUAL',curUser.userType!=null?curUser.userType:curUser.supType||'branch']);
  try{AU.list=(await opsQuery('auditLog',f)).sort(function(a,b){return String(b.at).localeCompare(String(a.at));});}
  catch(e){AU.body.innerHTML=UI.empty('alert','تعذّر تحميل السجل');return;}
  auRender();
}
function auSet(k,v){if(k==='days'){AU.days=+v;auInit();return;}AU[k]=v;AU.max=100;auRender();}
function _auSecName(c){return AU_COLS[c]||AU_DEL[c]||c;}
function _auWho(l){return l.by==='acc'?l.byName||'المحاسب':_auName(l.by)||l.byName||'';}
function auRender(){
  var who={},sec={};AU.list.forEach(function(l){who[l.by]=_auWho(l);sec[_auSecName(l.col)]=1;});
  var L=AU.list.filter(function(l){return (!AU.who||l.by===AU.who)&&(!AU.sec||_auSecName(l.col)===AU.sec);});
  var opt=function(v,n,cur){return '<option value="'+UI.attr(v)+'"'+(String(cur)===String(v)?' selected':'')+'>'+esc(n)+'</option>';};
  var h='<div class="fs-12 c-text-2 lh-1_7 mb-10">'+(curRole==='super'?'كل تعديل في الإعدادات والموظفين والصلاحيات والمعدات، وكل حذف.':'تعديلات موظفي قسمك فقط.')+' السجل للقراءة فقط، ولا يمكن تعديله أو مسحه.</div>'+
    '<div class="d-grid cols-repeat-3-1fr gap-7 mb-11"><select class="finp m-0" aria-label="الفترة" onchange="auSet(\'days\',this.value)">'+opt(1,'اليوم',AU.days)+opt(7,'آخر 7 أيام',AU.days)+opt(30,'آخر 30 يوماً',AU.days)+'</select>'+
    '<select class="finp m-0" aria-label="الشخص" onchange="auSet(\'who\',this.value)">'+opt('','كل الأشخاص',AU.who)+Object.keys(who).map(function(k){return opt(k,who[k],AU.who);}).join('')+'</select>'+
    '<select class="finp m-0" aria-label="القسم" onchange="auSet(\'sec\',this.value)">'+opt('','كل الأقسام',AU.sec)+Object.keys(sec).map(function(k){return opt(k,k,AU.sec);}).join('')+'</select></div>';
  if(!L.length)h+=UI.empty('clock','لا توجد تعديلات في هذه الفترة');
  var A={create:['إضافة','ok'],update:['تعديل','info'],delete:['حذف','bad']},day='';
  L.slice(0,AU.max).forEach(function(l){
    if(l.day!==day){day=l.day;h+='<div class="sechd">'+esc(day)+'</div>';}
    var a=A[l.act]||[l.act,'neutral'];
    h+='<div class="card p-10 mb-8"><div class="d-flex jc-space-between ai-center gap-8"><b class="fs-13">'+esc(_auWho(l))+'</b><span class="fs-11 c-text-3">'+esc(attRiyadhHM(l.at))+'</span></div>'+
      '<div class="fs-12 mt-4">'+UI.chip(a[0],a[1])+' '+esc(_auSecName(l.col))+(l.label?' · <b>'+esc(l.label)+'</b>':'')+'</div>'+
      (l.ch||[]).map(function(c){return '<div class="fs-12 c-text-2 mt-4 lh-1_7">'+esc(c.f)+': '+(c.b?'<span class="c-text-3">'+esc(c.b)+'</span>'+(c.a?' ← ':''):'')+(c.a?'<b>'+esc(c.a)+'</b>':'')+'</div>';}).join('')+'</div>';
  });
  if(L.length>AU.max)h+=UI.btn({label:'عرض المزيد ('+(L.length-AU.max)+')',variant:'soft',block:true,onclick:'AU.max+=100;auRender()'});
  AU.body.innerHTML=h;
}
