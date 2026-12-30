// ══════════════════════════════════════════════════════════════
// ══ الطلبات (صيانة / تحسينات / رخص ووثائق / شراء ...) ══
// وحدة مستقلة: تكتب فقط في المجموعات requests و requestPhotos و reqConfig
// ولا تعدّل أي بيانات لوحدات أخرى (عدا تاريخ الرخصة عند إنجاز طلب تجديد رخصة إذا أدخله المنفّذ).
// ══════════════════════════════════════════════════════════════
var REQ_ST={
  pending:    {n:'بانتظار الموافقة', c:'#D97706', bg:'#FFFBEB', open:1},
  needs_info: {n:'يحتاج إلى توضيح',      c:'#7C3AED', bg:'#F5F3FF', open:1},
  in_progress:{n:'قيد التنفيذ',       c:'#2563EB', bg:'#EFF6FF', open:1},
  done:       {n:'تم التنفيذ — بانتظار التأكيد', c:'#0D9488', bg:'#F0FDFA', open:0},
  closed:     {n:'مغلق',              c:'#16A34A', bg:'#F0FDF4', open:0},
  rejected:   {n:'مرفوض',             c:'#DC2626', bg:'#FEF2F2', open:0},
  cancelled:  {n:'ملغى',              c:'#8E8E93', bg:'#F2F2F7', open:0}
};
var REQ_PRI={
  urgent:{n:'🔴 عاجل',  d:'يوقف البيع أو يشكل خطراً'},
  high:  {n:'🟠 مهم',   d:'يؤثر على العمل'},
  normal:{n:'🟢 عادي',  d:'يتحمل الانتظار'}
};
var REQ_LIC_OTHER='__other';
var _reqList=[],_reqCfg=null,_reqPhotoCache={},_reqNewPhotos=[],_reqActPhotos=[];

// ── الإعدادات الافتراضية (تُستخدم حتى يحفظ المدير إعداداته) ──
function _reqDefaultCfg(){
  var ex='oversight'; // مدير التشغيل
  return {
    levels:[
      {id:'L1',name:'مستوى 1',color:'#16A34A',steps:[],executor:ex,maxCost:0},
      {id:'L2',name:'مستوى 2',color:'#2563EB',steps:[],executor:'admin',maxCost:0},
      {id:'L3',name:'مستوى 3',color:'#D97706',steps:['admin'],executor:ex,maxCost:0},
      {id:'L4',name:'مستوى 4',color:'#DC2626',steps:['oversight','admin'],executor:ex,maxCost:0}
    ],
    types:[
      {id:'maint',  name:'صيانة',         icon:'🔧',level:'L1',license:false},
      {id:'improve',name:'تحسينات',       icon:'✨',level:'L3',license:false},
      {id:'license',name:'رخص ووثائق',    icon:'📄',level:'L2',license:true},
      {id:'purchase',name:'شراء ومستلزمات',icon:'🛒',level:'L3',license:false},
      {id:'other',  name:'أخرى',          icon:'📦',level:'L2',license:false},
      {id:'dept',   name:'طلب لقسم',      icon:'📨',level:'L2',license:false,dept:true}
    ],
    sla:{urgent:24,high:72,normal:168}
  };
}
var _reqNo=0; // آخر رقم طلب (reqConfig/counter)
async function _reqLoadCfg(fresh){
  var d=await fbGet('reqConfig',fresh?{fresh:true}:null);
  var m=(d||[]).find(function(x){return x.id==='main';});
  var ct=(d||[]).find(function(x){return x.id==='counter';});_reqNo=Math.max(_reqNo,ct&&+ct.n||0);
  var def=_reqDefaultCfg();
  _reqCfgTl=m&&Array.isArray(m.types)&&m.types.length?(m.tl||{}):null; // null = الإعدادات ما انحفظت
  _reqCfg=m&&Array.isArray(m.levels)&&m.levels.length?{levels:m.levels,types:Array.isArray(m.types)&&m.types.length?m.types:def.types,sla:Object.assign({},def.sla,m.sla||{})}:def;
  // نوع «طلب لقسم» يظهر دايماً حتى لو المدير حفظ أنواعه قبل إضافته
  if(!_reqCfg.types.some(function(t){return t.dept;}))_reqCfg.types=_reqCfg.types.concat([def.types.find(function(t){return t.dept;})]);
  _reqCfg.levels.forEach(function(l){if(!Array.isArray(l.steps))l.steps=[];l.maxCost=parseFloat(l.maxCost)||0;
    l.steps=l.steps.map(_reqToRole).filter(function(x,i,a){return a.indexOf(x)===i;});l.executor=_reqToRole(l.executor||'admin');});
  return _reqCfg;
}
// {نوع: مستواه}: قواعد الحماية تقرا منها، لأنها ما تقدر تلف على قائمة الأنواع كلها
var _reqCfgTl=null;
function _reqTl(types){var o={};(types||[]).forEach(function(t){if(t&&t.id)o[t.id]=t.level||'';});return o;}
async function _reqSaveCfg(){
  _reqCfgTl=_reqTl(_reqCfg.types);await fbUp('reqConfig','main',{levels:_reqCfg.levels,types:_reqCfg.types,tl:_reqCfgTl,sla:_reqCfg.sla,updatedAt:new Date().toISOString()});
}
// القسم الإداري يقرا طلباته بس (قواعد الأمان تمنع الباقي): كل استعلام لوحده، والنتيجة بدون تكرار. يناديها fbGet
function _reqScoped(){return curRole==='supervisor'&&_isAdmUser();}
async function _reqListScoped(){
  if(typeof dgLoad==='function')await dgLoad();
  var me=_reqMe(),dp=_reqMyDept(),q=[['requesterId',me],['executor.who',me],['executor.who','dept:'+dp]];
  if(_reqIsDeptHead())q.push(['fromDept',dp],['toDept',dp]);
  if(typeof DG!=='undefined')DG.forMe.forEach(function(d){if(dgIsFor(d.fromId))['curWho','executor.who','requesterId','confirmBy'].forEach(function(f){q.push([f,d.fromId]);});});
  var seen={};
  return [].concat.apply([],await Promise.all(q.map(function(x){return ltOpen('requests',x[0],x[1]).then(function(L){return L.map(_fbDoc);});}))).filter(function(r){if(seen[r.id])return false;seen[r.id]=1;return true;});
}
// كل تحديث يحفظ معه عند مين الطلب (curWho)، عشان البديل يلقاه
function _reqUp(r,upd){
  if(upd.status||upd.executor||upd.chain)upd.curWho=_reqCurrentWho(Object.assign({},r,upd));
  return fbUp('requests',r.id,upd);
}
// من جهاز المدير العام: يكمّل curWho للطلبات المفتوحة القديمة، ويثبّت آخر رقم
async function _reqBackfill(){
  if(!_reqIsAdmin())return;
  var tl=_reqTl(_reqCfg&&_reqCfg.types),ks=Object.keys(tl);
  if(_reqCfgTl&&(ks.length!==Object.keys(_reqCfgTl).length||ks.some(function(k){return _reqCfgTl[k]!==tl[k];}))){await fbUp('reqConfig','main',{tl:tl});_reqCfgTl=tl;}
  var mx=_reqList.reduce(function(m,r){return Math.max(m,parseInt(r.no)||0);},0);
  if(mx>_reqNo){await fbUp('reqConfig','counter',{n:mx});_reqNo=mx;}
  for(var i=0;i<_reqList.length;i++){var r=_reqList[i],w=_reqCurrentWho(r);if(w&&r.curWho!==w){await fbUp('requests',r.id,{curWho:w});r.curWho=w;}}
}
async function _reqLoad(fresh){
  var r=await Promise.all([fbGet('requests',fresh?{fresh:true}:null),_reqCfg&&!fresh?Promise.resolve(_reqCfg):_reqLoadCfg(fresh),_isAdmUser()&&!_brDir?brDirLoad():null]);
  _reqList=r[0]||[];
  window._reqList=_reqList;
  return _reqList;
}

// ── هوية المستخدم الحالي ──
function _reqMe(){return curRole==='super'?'admin':(curUser&&curUser.id)||'';}
function _reqMeName(){return curRole==='super'?'الرئيس التنفيذي':(curUser&&curUser.name)||'';}
function _reqIsAdmin(){return curRole==='super';}
// ── الأقسام: القسم = نوع المستخدم (محاسب، تسويق، جودة...) ──
function _reqMyDept(){return curRole==='super'||!curUser?'':userTypeOf(curUser).id;}
function _reqIsDeptHead(){return curRole!=='super'&&!!curUser&&curUser.deptHead===true;}
function _reqDeptOf(empId){var e=(emps||[]).find(function(x){return x.id===empId;});return e?userTypeOf(e).id:'';}
// طلب للمدير العام مباشرة: toDept = 'gm' والمنفّذ 'admin'
// ── مسار «طلب لقسم» (الهيكلة من js/org.js) ──
//   الموظف ← موافقة مدير قسمه ← مدير القسم المستلم ← يخلّصه أو يعطيه واحد من فريقه أو يحوّله لقسم ثاني («توجيه»).
//   «مديري المباشر»: يروح لمدير القسم على طول بدون موافقة. ومدير القسم واللي ما فوقه مدير قسم: طلبه يروح مباشرة.
//   'head:قسم' = مدير القسم بس. 'dept:قسم' = أي واحد في القسم (قسم ما له مدير محدد، والطلبات القديمة).
//   الهيكلة بالمنصب مو بالاسم: لو تغيّر مدير القسم، الطلب يكمّل عند الجديد.
// 'sup' = مشرف موظف الفرع (طلب من صفحة «حضوري»، تحت في هذا الملف)
var REQ_GM='gm',REQ_MY='my',REQ_SUP='sup';
function _reqDeptExec(id){return id===REQ_GM?'admin':(orgDeptHead(id)?'head:':'dept:')+id;}
function _reqWhoDept(who){return /^(dept|head):/.test(who||'')?who.slice(5):'';}
// المسار من اختيار رافع الطلب: {toDept, fromDept, chain, executor}
function _reqDeptRoute(to){
  var h=orgMyHead(),st=function(w){return {who:w,name:_reqWhoName(w),status:'pending',at:'',note:''};};
  if(h&&(to===REQ_MY||to===h.dept)){var w='head:'+h.dept;return {toDept:h.dept,fromDept:h.dept,chain:[],executor:{who:w,name:_reqWhoName(w)}};}
  var ex=_reqDeptExec(to);if(to===_reqMyDept()&&_reqIsDeptHead())ex='dept:'+to; // مدير القسم لفريقه
  return {toDept:to,fromDept:h?h.dept:_reqMyDept(),chain:h?[st('head:'+h.dept)]:[],executor:{who:ex,name:_reqWhoName(ex)}};
}
// الأنواع المتاحة: القسم الإداري (تسويق، محاسب...) يرفع «طلب لقسم» بس، لأن قواعد الأمان تمنع عنه طلبات الفروع
function _reqTypesForMe(){return _isAdmUser()?_reqCfg.types.filter(function(t){return t.dept;}):_reqCfg.types;}
function _reqDeptName(id){if(id===REQ_GM)return 'الرئيس التنفيذي';if(id===REQ_SUP)return 'مشرف الموظف';var t=_listAll('userTypes').find(function(x){return x.id===id;});return t?t.name:id;}
// «أنا» تشمل القسم: طلب منفّذه «قسم المحاسبة» ينتظر أي موظف في المحاسبة
function _reqIsMe(who,me){me=me||_reqMe();if(!who||!me)return false;if(who===me)return true;
  if(me===_reqMe()&&typeof dgIsFor==='function'&&dgIsFor(who))return true; // الإضافة 12: بديل خلال التفويض
  return me!=='admin'&&!!_reqWhoDept(who)&&_reqWhoDept(who)===_reqMyDept()&&(who.indexOf('dept:')===0||_reqIsDeptHead());}
function _reqWhoName(who){
  if(!who)return '—';
  if(who==='admin')return 'الرئيس التنفيذي';
  if(who==='oversight')return 'مدير التشغيل';
  if(who==='owner')return 'مشرف الفرع';
  if(who==='requester')return 'صاحب الطلب نفسه';
  if(who.indexOf('dept:')===0)return 'قسم '+_reqDeptName(who.slice(5));
  if(who.indexOf('head:')===0)return 'مدير قسم '+_reqDeptName(who.slice(5));
  var p=(emps||[]).find(function(e){return e.id===who;})||orgAll().find(function(e){return e.id===who;})||(subs||[]).find(function(e){return e.id===who;});return p?p.name:'—';
}
function _reqLevel(id){return (_reqCfg.levels||[]).find(function(l){return l.id===id;});}
function _reqType(id){return (_reqCfg.types||[]).find(function(t){return t.id===id;});}
// مسار المستوى بالأسهم: رافع الطلب ⬅ المعتمد(ون) ⬅ المنفّذ
function _reqFlowHtml(approvers,execName,requester,extra){
  var chip=function(ic,lbl,name,bg,c){return '<span style="display:inline-flex;flex-direction:column;align-items:center;padding:5px 9px;border-radius:9px;background:'+bg+';color:'+c+';min-width:62px;">'+
    '<span class="fs-9 op-_8">'+ic+' '+lbl+'</span><b class="fs-11 ws-nowrap">'+esc(name)+'</b></span>';};
  var arrow='<span class="fs-16 c-text-3 fw-900">⬅</span>';
  var h='<div class="d-flex wrap-wrap ai-center gap-5">';
  h+=chip('📝','صاحب الطلب',requester||'المشرف','#F2F2F7','#3A3A3C');
  (approvers||[]).forEach(function(a,i){h+=arrow+chip('✅','اعتماد'+(approvers.length>1?' '+(i+1):''),a,'#FFFBEB','#92400E');});
  h+=arrow+chip('🔧','المنفّذ',execName,'#ECFDF5','#065F46');
  if(extra)h+='<span class="fs-10 c-text-2 ms-4">'+extra+'</span>';
  return h+'</div>';
}
function _reqLevelFlow(l){
  if(!l)return '';
  return _reqFlowHtml((l.steps||[]).map(_reqWhoName),_reqWhoName(l.executor),'',(l.steps||[]).length?'':'مباشرة')+(l.maxCost>0?'<div class="fs-10 c-text-3 mt-4">حتى '+_fmtNum(l.maxCost)+' ر.س</div>':'');
}
function _reqLevelDesc(l){
  if(!l)return '';
  var s=(l.steps||[]).length?('موافقة: '+l.steps.map(_reqWhoName).join(' ← ')+' ← ثم يصل إلى '):'يصل مباشرة إلى ';
  return s+_reqWhoName(l.executor)+(l.maxCost>0?' · حتى '+_fmtNum(l.maxCost)+' ر.س':'');
}

// ── الفروع ──
function _reqAllBranches(){
  if(_isAdmUser())return (_brDir&&_brDir.branches||[]).slice(); // القسم الإداري: من دليل الفروع
  var out=[],seen={};
  (emps||[]).forEach(function(emp){
    if(supType(emp)==='quality')return;
    (emp.branches||[]).forEach(function(b){
      if(!b||!b.name||_isOvCopy(b,emp))return;
      var id=b.branchId||b.name;if(seen[id])return;seen[id]=1;
      var ov=b.oversightSupId||((typeof _bonusOversightOf==='function'?_bonusOversightOf({emp:emp,branch:b}):null)||{}).id||'';
      out.push({id:id,name:b.name,owner:emp.id,oversight:ov});
    });
  });
  return out;
}
function _reqMyBranches(){
  if(_reqIsAdmin()||!curUser||_isAdmUser())return _reqAllBranches();
  if(supType(curUser)==='quality')return _reqAllBranches();
  var all=_reqAllBranches(),mine=[],seen={};
  (curUser.branches||[]).forEach(function(b){
    if(!b||!b.name)return;var id=b.branchId||b.name;if(seen[id])return;seen[id]=1;
    var full=all.find(function(x){return x.id===id;})||{id:id,name:b.name,owner:curUser.id,oversight:b.oversightSupId||''};
    mine.push(full);
  });
  return mine;
}
function _reqBranchInfo(id){return _reqAllBranches().find(function(b){return b.id===id;})||null;}

// ── تحويل المستوى إلى سلسلة موافقات فعلية (تُحفظ في الطلب حتى لا تتأثر بتغيير الإعدادات لاحقاً) ──
// إعداد قديم محفوظ باسم شخص → دوره (مدير التشغيل أو مشرف الفرع)
function _reqIsOpsMgr(e){
  if(!e||supType(e)==='quality')return false;
  if(supType(e)==='branch_oversight')return true;
  return (emps||[]).some(function(o){return (o.branches||[]).some(function(b){return b&&(b.oversightSupId===e.id||(o.id===e.id&&_isOvCopy(b,o)));});});
}
function _reqToRole(t){
  if(!t||['admin','oversight','owner','requester'].indexOf(t)!==-1)return t;
  var e=(emps||[]).find(function(x){return x.id===t;});
  return e?(_reqIsOpsMgr(e)?'oversight':'owner'):'admin';
}
// مدير التشغيل للفرع: المعيَّن على الفرع، أو من عنده نسخة الفرع، أو مشرف الفرع إن كان هو مدير تشغيل، أو مدير التشغيل في الشركة
function _reqOpsFor(br){
  if(br&&br.oversight)return br.oversight;
  var own=br&&(emps||[]).find(function(e){return e.id===br.owner;});
  if(own&&_reqIsOpsMgr(own))return own.id;
  var ops=(emps||[]).filter(_reqIsOpsMgr);
  return ops.length===1?ops[0].id:'';
}
function _reqResolve(token,br,requesterId){
  if(token==='oversight')return _reqOpsFor(br);
  if(token==='owner')return br&&br.owner||'';
  if(token==='requester')return requesterId;
  return token||'';
}
function _reqBuildRoute(levelId,branchId,requesterId){
  var l=_reqLevel(levelId)||_reqCfg.levels[0];
  var br=_reqBranchInfo(branchId);
  var chain=[],seen={};
  (l.steps||[]).forEach(function(t){
    var who=_reqResolve(t,br,requesterId);
    if(!who||who===requesterId||seen[who])return; // لا يوافق على طلبه بنفسه ولا تكرار
    seen[who]=1;chain.push({who:who,name:_reqWhoName(who),status:'pending',at:'',note:''});
  });
  var ex=_reqResolve(l.executor,br,requesterId)||'admin';
  return {level:l,chain:chain,executor:{who:ex,name:_reqWhoName(ex)}};
}
// تصعيد تلقائي حسب التكلفة التقديرية
function _reqLevelForCost(levelId,cost){
  var lv=_reqCfg.levels,i=lv.findIndex(function(l){return l.id===levelId;});
  if(i<0)i=0;
  while(cost>0&&lv[i].maxCost>0&&cost>lv[i].maxCost&&i<lv.length-1)i++;
  return lv[i].id;
}

// ── حالة الطلب ──
function _reqCurrentWho(r){
  if(r.status==='pending'){var s=(r.chain||[])[r.step||0];return s?s.who:'';}
  if(r.status==='in_progress')return r.executor&&r.executor.who||'';
  if(r.status==='done')return r.confirmBy||r.requesterId;
  if(r.status==='needs_info')return r.requesterId;
  return '';
}
// الإضافة 8: مين يأكد إغلاق بلاغ الصيانة = مشرف الفرع (ولو هو اللي نفّذ، المدير العام)
function _reqIsMaint(r){return r.typeId==='maint'&&!!r.branchId;}
function _reqConfirmerFor(r){
  if(!_reqIsMaint(r))return '';
  var br=_reqBranchInfo(r.branchId),own=br&&br.owner;
  if(!own)return '';
  return own===(r.executor&&r.executor.who)?'admin':own;
}
// يأكد الإغلاق أو يرجّعه: مشرف الفرع لبلاغ الصيانة، وإلا رافع الطلب (والمدير العام دايماً)
function _reqIsConfirmer(r,me){me=me||_reqMe();var c=r.confirmBy||r.requesterId;return c===me||(me===_reqMe()&&typeof dgIsFor==='function'&&dgIsFor(c));}
function _reqNeedsMe(r,me){me=me||_reqMe();if(me==='admin'&&r.status==='done')return false; // بانتظاري للمدير: التنفيذ والاعتماد فقط
  if(r.status==='in_progress'&&r.certSubId&&r.taskId)return false; // رُفع الطلب وينتظر إتمام مهمة المشرف
  return !!me&&_reqIsMe(_reqCurrentWho(r),me);}
function _reqAgeH(r){var t=Date.parse(r.createdAt||'');return isNaN(t)?0:(Date.now()-t)/36e5;}
function _reqOverdue(r){
  var st=REQ_ST[r.status];if(!st||!st.open)return false;
  var lim=(_reqCfg&&_reqCfg.sla&&_reqCfg.sla[r.priority])||168;
  return _reqAgeH(r)>lim;
}
function _reqVisible(r){
  if(_reqIsAdmin())return true;
  var me=_reqMe();
  if(r.requesterId===me||(r.executor&&_reqIsMe(r.executor.who,me)))return true;
  // مدير القسم: كل طلبات موظفي قسمه (الطالعة والجاية والداخلية)
  var dp=_reqMyDept();
  if(dp&&_reqIsDeptHead()&&(r.fromDept===dp||r.toDept===dp||_reqDeptOf(r.requesterId)===dp||(r.executor&&_reqDeptOf(r.executor.who)===dp)))return true;
  if((r.chain||[]).some(function(c){return c.who===me;})||(r.staffReq&&r.supId===me))return true;
  if(typeof dgIsFor==='function'&&(dgIsFor(_reqCurrentWho(r))||(r.status==='done'&&dgIsFor(r.confirmBy||r.requesterId))))return true;
  // يرى طلبات فروعه حتى لو رفعها غيره (وطلب القسم المربوط بفرع يبقى بين رافعه والمستلم)
  if(r.toDept||_isAdmUser())return false;
  return _reqMyBranches().some(function(b){return b.id===r.branchId;});
}
function _reqAgeTxt(r){
  var h=_reqAgeH(r);
  if(h<1)return 'الآن';
  if(h<24)return 'قبل '+arC(Math.floor(h),'ساعة',1);
  return 'قبل '+arC(Math.floor(h/24),'يوم',1);
}
function _reqFmtDT(iso){
  if(!iso)return '';
  var d=new Date(iso);if(isNaN(d))return iso;
  return d.toLocaleDateString('ar-SA',{day:'numeric',month:'short'})+' '+d.toLocaleTimeString('ar-SA',{hour:'2-digit',minute:'2-digit'});
}
function _reqLog(r,act,note){
  var log=Array.isArray(r.log)?r.log.slice():[];
  var who=_reqCurrentWho(r),ob=who&&who!==_reqMe()&&!(_reqWhoDept(who)===_reqMyDept()&&(who.indexOf('dept:')===0||_reqIsDeptHead()))&&typeof dgIsFor==='function'&&dgIsFor(who)?(dgFromName(who)||_reqWhoName(who)):'';
  log.push({at:new Date().toISOString(),by:_reqMe(),byName:_reqMeName(),act:act+(ob?' (نيابة عن '+ob+')':''),note:note||''});
  return log;
}

// ══ الإشعار (Badge) ══
async function loadReqBadge(){
  try{
    await _reqLoad();
    var me=_reqMe();
    _badges.requests=_reqList.filter(function(r){return _reqNeedsMe(r,me)||_reqCmtUnreadFor(r,me);}).length; // بانتظاري + تعليقات جديدة
    window._reqUnseenCnt=_reqList.filter(function(r){return _reqUnseen(r,me);}).length;
    renderBadges();
  }catch(e){console.warn('req badge',e);}
}

// ══ الصفحة الرئيسية للطلبات ══
function _reqResetForUser(){if(window._reqTabUser!==_reqMe()){window._reqTab='mine_action';window._reqFlt={};window._reqTabUser=_reqMe();}}
function openRequestsAdmin(){_reqResetForUser();go('pg-requests');renderRequests();setTimeout(function(){loadReqBadge();},300);}
function initSupRequests(body){_reqResetForUser();renderRequests(body);}
function _reqBody(){
  if(_reqIsAdmin())return document.getElementById('requests-body');
  var t=document.getElementById('sup-mod-title');
  return t&&t.textContent==='الطلبات'?document.getElementById('sup-mod-body'):null;
}
async function renderRequests(body){
  if(typeof dgLoad==='function')await dgLoad();
  body=body||_reqBody();if(!body)return;
  if(!_reqList.length||!_reqCfg)body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{await _reqLoad();}catch(e){body.innerHTML='<div class="empty-st">تعذّر التحميل — '+esc(e.message||'')+'</div>';return;}
  var me=_reqMe(),admin=_reqIsAdmin();
  var list=_reqList.filter(_reqVisible);
  var tab=window._reqTab||'mine_action';
  var flt=window._reqFlt||{};
  var needMe=list.filter(function(r){return _reqNeedsMe(r,me);});
  var open=list.filter(function(r){return REQ_ST[r.status]&&REQ_ST[r.status].open;});
  var overdue=open.filter(_reqOverdue);
  var h='';
  h+='<button onclick="openNewRequest()" class="w-100p p-12 bg-navy c-fff bd-none r-12 fs-14 fw-700 cur-pointer mb-12">+ طلب جديد</button>';
  // ملخص
  h+='<div class="d-grid cols-repeat-3-1fr gap-8 mb-12">';
  h+=_reqStat('بانتظارك',needMe.length,'#003B72','mine_action');
  h+=_reqStat('مفتوحة',open.length,'#2563EB','open');
  h+=_reqStat('متأخرة',overdue.length,overdue.length?'#DC2626':'#8E8E93','overdue');
  h+='</div>';
  // تبويبات
  var tabs=[['mine_action','بانتظاري'],['open','المفتوحة'],['overdue','المتأخرة'],['mine','طلباتي'],['finished','المنتهية']];
  if(admin)tabs.splice(3,1);
  h+='<div class="d-flex gap-6 ofx-auto mb-10 pb-2">';
  tabs.forEach(function(t){
    h+='<button onclick="window._reqTab=\''+t[0]+'\';renderRequests();" style="white-space:nowrap;padding:8px 12px;border:none;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;'+(tab===t[0]?'background:#003B72;color:#fff;':'background:#fff;color:#3A3A3C;border:1px solid #E5E5EA;')+'">'+t[1]+'</button>';
  });
  h+='</div>';
  // فلاتر
  var brs=admin?_reqAllBranches():_reqMyBranches();
  h+='<div class="d-flex gap-6 mb-12">';
  h+='<select class="m-0 flex-1 fs-12 p-8 finp" onchange="_reqSetFlt(\'branch\',this.value)"><option value="">كل الفروع</option>'+
    brs.map(function(b){return '<option value="'+esc(b.id)+'"'+(flt.branch===b.id?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'<option value="__none"'+(flt.branch==='__none'?' selected':'')+'>عام (بدون فرع)</option></select>';
  h+='<select class="m-0 flex-1 fs-12 p-8 finp" onchange="_reqSetFlt(\'type\',this.value)"><option value="">كل الأنواع</option>'+
    _reqCfg.types.map(function(t){return '<option value="'+esc(t.id)+'"'+(flt.type===t.id?' selected':'')+'>'+esc(t.icon+' '+t.name)+'</option>';}).join('')+'</select>';
  h+='</div>';

  var shown=list.filter(function(r){
    var st=REQ_ST[r.status]||{};
    if(tab==='mine_action'&&!_reqNeedsMe(r,me))return false;
    if(tab==='open'&&!st.open)return false;
    if(tab==='overdue'&&!_reqOverdue(r))return false;
    if(tab==='mine'&&r.requesterId!==me)return false;
    if(tab==='finished'&&st.open)return false;
    if(flt.branch==='__none'&&r.branchId)return false;
    if(flt.branch&&flt.branch!=='__none'&&r.branchId!==flt.branch)return false;
    if(flt.type&&r.typeId!==flt.type)return false;
    return true;
  });
  var pr={urgent:0,high:1,normal:2};
  shown.sort(function(a,b){
    var oa=_reqOverdue(a)?0:1,ob=_reqOverdue(b)?0:1;if(oa!==ob)return oa-ob;
    if(tab!=='finished'){var pa=pr[a.priority]==null?2:pr[a.priority],pb=pr[b.priority]==null?2:pr[b.priority];if(pa!==pb)return pa-pb;}
    return (b.createdAt||'').localeCompare(a.createdAt||'');
  });
  if(!shown.length){
    h+='<div class="empty-st"><div class="fs-40">'+ic('requests',0,1)+'</div><div class="fs-13 mt-10">'+(tab==='mine_action'?'لا يوجد ما ينتظرك 👌':'لا توجد طلبات')+'</div></div>';
  } else {
    shown.forEach(function(r){h+=_reqCard(r,me);});
  }
  if(admin&&(tab==='finished'||tab==='open'))h+=_reqCostSummary(list);
  body.innerHTML=h;
}
function _reqStat(lbl,n,c,tab){
  return '<div onclick="window._reqTab=\''+tab+'\';renderRequests();" class="bg-surface bd-1-solid-border r-12 p-10 ta-center cur-pointer">'+
    '<div style="font-size:22px;font-weight:800;color:'+c+';">'+n+'</div><div class="fs-11 c-text-2 mt-2">'+lbl+'</div></div>';
}
function _reqSetFlt(k,v){window._reqFlt=window._reqFlt||{};window._reqFlt[k]=v;renderRequests();}
function _reqCard(r,me){
  var st=REQ_ST[r.status]||{n:r.status,c:'#8E8E93',bg:'#F2F2F7'};
  var od=_reqOverdue(r),mine=_reqNeedsMe(r,me);
  var lv=_reqLevel(r.levelId);
  var h='<div class="card" onclick="openRequest(\''+r.id+'\')" style="'+(od?'border:2px solid #DC2626;background:#FFF5F5;':mine?'border:1.5px solid #003B72;':'')+'">';
  h+='<div class="d-flex ai-flex-start gap-10">';
  h+='<div class="fs-24 lh-1">'+esc(r.typeIcon||'📦')+'</div>';
  h+='<div class="flex-1 minw-0">';
  h+='<div class="d-flex jc-space-between gap-6 ai-center">';
  h+='<div class="fs-13 fw-700 c-text of-hidden to-ellipsis ws-nowrap">'+esc(r.title||'')+'</div>';
  h+='<div class="fs-10 c-text-3 ws-nowrap">#'+(r.no||'')+'</div></div>';
  h+='<div class="fs-11 c-text-2 mt-3">'+ic('branch')+esc(r.branchName||'عام')+' · '+esc(r.typeName||'')+' · '+(REQ_PRI[r.priority]?REQ_PRI[r.priority].n:'')+'</div>';
  h+='<div class="d-flex wrap-wrap gap-5 ai-center mt-7">';
  h+='<span style="font-size:10px;font-weight:700;padding:3px 8px;border-radius:6px;background:'+st.bg+';color:'+st.c+';">'+st.n+'</span>';
  var who=_reqCurrentWho(r);
  if(who&&(REQ_ST[r.status]||{}).open||r.status==='done')h+='<span class="fs-10 c-text-2">عند: <b>'+esc(who===me?'أنت':who===r.requesterId?r.requesterName||'':who===(r.executor||{}).who?r.executor.name||'':_reqWhoName(who))+'</b></span>';
  if(od)h+='<span class="fs-10 fw-700 c-bad">'+ic('clock')+'متأخر</span>';
  if(_reqCmtUnreadFor(r,me))h+='<span class="fs-10 fw-800 p-3-8 r-6 bg-dc2626 c-fff">'+ic('message')+'تعليق جديد</span>';
  else if((r.comments||[]).length)h+='<span class="fs-10 c-text-2">'+ic('message')+r.comments.length+'</span>';
  if(lv)h+='<span style="font-size:10px;padding:2px 6px;border-radius:5px;border:1px solid '+lv.color+';color:'+lv.color+';">'+esc(lv.name)+'</span>';
  h+='<span class="fs-10 c-text-3 ms-auto">'+_reqAgeTxt(r)+'</span>';
  h+='</div></div></div></div>';
  return h;
}
function _reqCostSummary(list){
  var ym=bizDate().slice(0,7),by={},tot=0;
  list.forEach(function(r){
    if(!(r.status==='done'||r.status==='closed'))return;
    if((r.doneAt||'').slice(0,7)!==ym)return;
    var c=parseFloat(r.actualCost)||0;if(!c)return;
    var k=r.branchName||'عام';by[k]=(by[k]||0)+c;tot+=c;
  });
  var keys=Object.keys(by).sort(function(a,b){return by[b]-by[a];});
  if(!keys.length)return '';
  var h='<div class="sechd">'+ic('coins')+'تكاليف الطلبات المنجزة هذا الشهر</div><div class="infosec">';
  keys.forEach(function(k){h+='<div class="inforow"><div class="infotxt"><div class="infoval">'+esc(k)+'</div></div><div class="fs-13 fw-700">'+_fmtNum(by[k])+' ر.س</div></div>';});
  h+='<div class="inforow"><div class="infotxt"><div class="infoval">الإجمالي</div></div><div class="fs-14 fw-800 c-brand">'+_fmtNum(tot)+' ر.س</div></div></div>';
  return h;
}

// ══ ضغط الصور ══
function _reqCompress(file){
  return new Promise(function(res,rej){
    var fr=new FileReader();
    fr.onerror=function(){rej(new Error('تعذّرت قراءة الصورة'));};
    fr.onload=function(){
      var img=new Image();
      img.onerror=function(){rej(new Error('صيغة الصورة غير مدعومة'));};
      img.onload=function(){
        var max=1024,w=img.width,h=img.height,s=Math.min(1,max/Math.max(w,h));
        var cv=document.createElement('canvas');cv.width=Math.round(w*s);cv.height=Math.round(h*s);
        cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
        var q=0.7,out=cv.toDataURL('image/jpeg',q);
        while(out.length>400000&&q>0.3){q-=0.1;out=cv.toDataURL('image/jpeg',q);}
        res(out);
      };
      img.src=fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function _reqPickPhotos(input,arrName,boxId,max){
  var arr=window[arrName];max=parseInt(max)||4;
  var files=Array.prototype.slice.call(input.files||[]),had=arr.length;
  for(var i=0;i<files.length&&arr.length<max;i++){
    try{arr.push(await _reqCompress(files[i]));}catch(e){alert(e.message);}
  }
  if(files.length+had>max)alert('الحد الأقصى '+max+(max>10?' صورة':' صور'));
  input.value='';
  _reqRenderThumbs(arrName,boxId);
}
function _reqRenderThumbs(arrName,boxId){
  var box=document.getElementById(boxId);if(!box)return;
  var arr=window[arrName];
  box.innerHTML=arr.map(function(src,i){
    return '<div class="pos-relative w-64 h-64"><img src="'+src+'" class="w-64 h-64 fit-cover r-9 bd-1-solid-border"/>'+
      '<button onclick="window[\''+arrName+'\'].splice('+i+',1);_reqRenderThumbs(\''+arrName+'\',\''+boxId+'\')" class="pos-absolute top-n6 left-n6 w-20 h-20 r-50p bd-none bg-dc2626 c-fff fs-11 cur-pointer">✕</button></div>';
  }).join('');
}
function _reqPhotoInput(arrName,boxId,max){
  max=parseInt(max)||4;
  return '<label class="flbl">'+ic('camera')+'صور (حتى '+max+')</label>'+
    '<div class="d-flex wrap-wrap gap-8 ai-center mb-11"><div id="'+boxId+'" class="d-flex wrap-wrap gap-8"></div>'+
    '<label class="w-64 h-64 bd-1_5-dashed-border-2 r-9 d-flex ai-center jc-center fs-22 c-text-3 cur-pointer">+'+
    '<input type="file" accept="image/*" multiple style="display:none;" onchange="_reqPickPhotos(this,\''+arrName+'\',\''+boxId+'\','+max+')"/></label></div>';
}
async function _reqSavePhotos(reqId,arr,kind){
  for(var i=0;i<arr.length;i++){
    await fbAdd('requestPhotos',{reqId:reqId,kind:kind,data:arr[i],at:new Date().toISOString(),by:_reqMe()});
  }
  delete _reqPhotoCache[reqId];
}
// ملفات الطلب (PDF، إكسل، وورد...): تنحفظ مع الصور في requestPhotos بنوع file
var _reqNewFiles=[];
function _reqPickFiles(input){
  var files=Array.prototype.slice.call(input.files||[]);
  files.forEach(function(f){
    if(_reqNewFiles.length>=3){alert('الحد 3 ملفات');return;}
    if(fileTooBig(f))return;
    var fr=new FileReader();
    fr.onload=function(){if(_reqNewFiles.length<3)_reqNewFiles.push({name:f.name,type:f.type||'application/octet-stream',data:fr.result});_reqRenderFiles();};
    fr.readAsDataURL(f);
  });
  input.value='';
}
function _reqRenderFiles(){
  var box=document.getElementById('rq-files');if(!box)return;
  box.innerHTML=_reqNewFiles.map(function(f,i){return '<div class="d-flex ai-center gap-8 fs-12 p-6-9 bg-surface r-8">'+ic('paperclip')+'<span class="flex-1">'+esc(f.name)+'</span>'+
    '<button onclick="_reqNewFiles.splice('+i+',1);_reqRenderFiles()" class="bd-none bg-none c-bad cur-pointer" aria-label="حذف">✕</button></div>';}).join('');
}
async function _reqSaveFiles(reqId,arr){
  for(var i=0;i<arr.length;i++){
    await fileAdd('requestPhotos',{reqId:reqId,kind:'file',name:arr[i].name,mime:arr[i].type,at:new Date().toISOString(),by:_reqMe()},arr[i].data,{by:_reqMe(),reqId:reqId});
  }
  delete _reqPhotoCache[reqId];
}
async function _reqLoadPhotos(reqId){
  if(_reqPhotoCache[reqId])return _reqPhotoCache[reqId];
  var body={structuredQuery:{from:[{collectionId:'requestPhotos'}],where:{fieldFilter:{field:{fieldPath:'reqId'},op:'EQUAL',value:{stringValue:reqId}}}}};
  var res=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  var docs=(res||[]).filter(function(x){return x&&x.document;}).map(function(x){return _fbDoc(x.document);});
  docs.sort(function(a,b){return (a.at||'').localeCompare(b.at||'');});
  _reqPhotoCache[reqId]=docs;
  return docs;
}
function _reqViewPhoto(el){
  var w=window.open('','_blank');
  if(w){w.document.write('<title>صورة</title><body class="m-0 bg-black d-flex ai-center jc-center minh-100vh"><img src="'+el.src+'" class="maxw-100p maxh-100vh"/></body>');}
}

// ══ طلب جديد ══
function openNewRequest(pre){
  pre=pre||{};
  if(!_reqCfg){_reqLoad().then(function(){openNewRequest(pre);});return;}
  _reqNewPhotos=[];window._reqNewPhotos=_reqNewPhotos;_reqNewFiles=[];
  var brs=_reqMyBranches();
  var types=_reqTypesForMe();
  var t0=types.some(function(t){return t.id===pre.typeId;})?pre.typeId:(types[0]&&types[0].id);
  var h='<div class="shtitle">'+ic('requests')+'طلب جديد</div>';
  h+='<label class="flbl">نوع الطلب</label><div id="rq-types" class="d-grid cols-repeat-3-1fr gap-7 mb-11">';
  types.forEach(function(t){
    h+='<div class="fd-column jc-center p-9-4 mt'+(t.id===t0?' on':'')+'" data-tid="'+esc(t.id)+'" onclick="_reqPickType(this)"><div class="fs-20">'+esc(t.icon)+'</div><div class="ta-center flex-none mtname">'+esc(t.name)+'</div></div>';
  });
  h+='</div><input type="hidden" id="rq-type" value="'+esc(t0)+'"/>';
  // طلب لقسم أو للمدير العام: المستلم + روابط + ملفات
  var myDp=_reqMyDept(),myHead=orgMyHead();
  h+='<div id="rq-dept-wrap" style="display:none;"><label class="flbl">المستلم</label><select class="finp" id="rq-dept" onchange="_reqRoutePreview()">'+
    (myHead?'<option value="'+REQ_MY+'">مديري المباشر ('+esc(myHead.name)+')</option>':'')+
    (_reqIsAdmin()?'':'<option value="'+REQ_GM+'"'+(pre.toDept===REQ_GM?' selected':'')+'>الرئيس التنفيذي</option>')+
    userTypes().filter(function(t){return !myHead||t.id!==myHead.dept;}).map(function(t){return '<option value="'+UI.attr(t.id)+'"'+(pre.toDept===t.id?' selected':'')+'>'+esc(t.name)+(t.id===myDp?' (قسمي)':'')+'</option>';}).join('')+'</select>'+
    '<label class="flbl">روابط (اختياري، كل رابط في سطر)</label><textarea class="finp" id="rq-links" rows="2" dir="ltr" placeholder="https://..."></textarea>'+
    '<label class="flbl">'+ic('paperclip')+'ملفات (اختياري، حتى 3، كل ملف حتى '+RS_FILE_TXT+')</label><div class="mb-11"><div id="rq-files" class="d-flex fd-column gap-5 mb-6"></div>'+
    '<label class="ui-btn ui-soft ui-sm cur-pointer">'+ic('plus')+'إضافة ملف<input type="file" multiple style="display:none;" onchange="_reqPickFiles(this)"/></label></div></div>';
  h+='<div id="rq-branch-wrap"><label class="flbl" id="rq-branch-l">الفرع</label><select class="finp" id="rq-branch">';
  brs.forEach(function(b){h+='<option value="'+esc(b.id)+'"'+(pre.branchId===b.id?' selected':'')+'>'+esc(b.name)+'</option>';});
  h+='<option value=""'+(pre.branchId===''?' selected':'')+'>عام (غير مرتبط بفرع)</option></select></div>';
  h+='<div id="rq-lic-wrap" style="display:none;"><label class="flbl">الرخصة / الوثيقة</label><select class="finp" id="rq-lic" onchange="_reqLicTitle()">';
  h+='<optgroup label="أوراق الفرع">';
  licFields().forEach(function(f){h+='<option value="'+UI.attr(f.key)+'"'+(pre.licenseKey===f.key?' selected':'')+'>'+esc(f.label)+'</option>';});
  h+='</optgroup>';
  var _cs=_reqMySubs();
  if(_cs.length){
    h+='<optgroup label="الشهادات الصحية">';
    _cs.forEach(function(sb){REQ_CERTS.forEach(function(c){var v=c.code+':'+sb.id,dl=certDaysLeft(sb[c.field]);
      h+='<option value="'+esc(v)+'"'+(pre.cert===v?' selected':'')+'>'+c.label+' — '+esc(sb.name)+(dl!==null&&dl<=30?(dl<0?' (منتهية)':' ('+arC(dl,'يوم')+')'):'')+'</option>';});});
    h+='</optgroup>';
  }
  h+='<option value="'+REQ_LIC_OTHER+'">وثيقة أخرى</option></select></div>';
  h+='<label class="flbl">العنوان</label><input class="finp" id="rq-title" maxlength="80" placeholder="مثال: مكيف الشباك لا يبرد" value="'+esc(pre.title||'')+'"/>';
  h+='<label class="flbl">التفاصيل (اختياري)</label><textarea class="finp" id="rq-desc" rows="3" placeholder="وصف المشكلة أو المطلوب">'+esc(pre.desc||'')+'</textarea>';
  h+='<label class="flbl">الأولوية</label><div class="d-grid cols-repeat-3-1fr gap-7 mb-11">';
  ['urgent','high','normal'].forEach(function(k){
    var on=(pre.priority||'normal')===k;
    h+='<div class="fd-column p-8-4 mt'+(on?' on':'')+'" data-pri="'+k+'" onclick="_reqPickPri(this)"><div class="fs-12 fw-700">'+REQ_PRI[k].n+'</div><div class="fs-9 c-text-3 ta-center">'+REQ_PRI[k].d+'</div></div>';
  });
  h+='</div><input type="hidden" id="rq-pri" value="'+(pre.priority||'normal')+'"/>';
  h+='<div class="mb-0 fgrid"><div id="rq-cost-wrap"><label class="flbl">التكلفة التقديرية (اختياري)</label><input class="finp" id="rq-cost" type="number" min="0" inputmode="decimal" placeholder="ريال" oninput="_reqRoutePreview()"/></div>';
  h+='<div><label class="flbl">مطلوب قبل (اختياري)</label><input class="finp" id="rq-need" type="date" value="'+esc(pre.neededBy||'')+'"/></div></div>';
  h+=_reqPhotoInput('_reqNewPhotos','rq-thumbs');
  h+='<div id="rq-route" class="bg-brand-tint bd-1-solid-dce7f4 r-10 p-9-11 fs-11 c-brand mb-6"></div>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="submitRequest()">إرسال الطلب</button></div>';
  showM(h);
  document.getElementById('rq-branch').onchange=_reqRoutePreview;
  _reqTypeChanged();
}
function _reqPickType(el){
  document.querySelectorAll('#rq-types .mt').forEach(function(x){x.classList.remove('on');});
  el.classList.add('on');document.getElementById('rq-type').value=el.getAttribute('data-tid');
  _reqTypeChanged();
}
function _reqPickPri(el){
  el.parentNode.querySelectorAll('.mt').forEach(function(x){x.classList.remove('on');});
  el.classList.add('on');document.getElementById('rq-pri').value=el.getAttribute('data-pri');
}
function _reqTypeChanged(){
  var t=_reqType(document.getElementById('rq-type').value)||{};
  var w=document.getElementById('rq-lic-wrap');if(w)w.style.display=t.license?'block':'none';
  var dw=document.getElementById('rq-dept-wrap');if(dw)dw.style.display=t.dept?'block':'none';
  var cw=document.getElementById('rq-cost-wrap');if(cw)cw.style.display=t.dept?'none':'';
  // طلب لقسم: الفرع اختياري ويبدأ «عام»، وطلب الفرع يبدأ بأول فرع
  var bs=document.getElementById('rq-branch'),bl=document.getElementById('rq-branch-l');
  if(bl)bl.textContent=t.dept?'الفرع (اختياري)':'الفرع';
  if(bs&&(bs.getAttribute('data-dept')==='1')!==!!t.dept){
    if(t.dept){bs.setAttribute('data-prev',bs.value);bs.value='';}else bs.value=bs.getAttribute('data-prev')||'';
    bs.setAttribute('data-dept',t.dept?'1':'0');
  }
  if(t.license)_reqLicTitle(true);
  _reqRoutePreview();
}
function _reqLicTitle(onlyIfEmpty){
  var ti=document.getElementById('rq-title'),sel=document.getElementById('rq-lic');if(!ti||!sel)return;
  if(onlyIfEmpty&&ti.value.trim())return;
  var f=licField(sel.value),c=_reqCertOf(sel.value);
  if(f)ti.value='تجديد '+f.label;else if(c)ti.value='تجديد '+c.label+' — '+c.subName;else if(!onlyIfEmpty)ti.value='';
}
function _reqRoutePreview(){
  var box=document.getElementById('rq-route');if(!box)return;
  var t=_reqType(document.getElementById('rq-type').value)||{};
  var cost=parseFloat((document.getElementById('rq-cost')||{}).value)||0;
  var lid=_reqLevelForCost(t.level,cost);
  if(t.dept){var dv=(document.getElementById('rq-dept')||{}).value||'';
    var dr=_reqDeptRoute(dv);box.innerHTML=_reqFlowHtml(dr.chain.map(function(c){return c.name;}),dr.executor.name,_reqMeName(),dr.chain.length?'':'مباشرة');return;}
  var rt=_reqBuildRoute(lid,(document.getElementById('rq-branch')||{}).value||'',_reqMe());
  var s='<div class="mb-6">'+ic('compass')+'<b>'+esc(rt.level.name)+'</b>'+(lid!==t.level?' <span class="c-warn">(صُعِّد بسبب التكلفة)</span>':'')+'</div>';
  s+=_reqFlowHtml(rt.chain.map(function(c){return c.name;}),rt.executor.name,_reqMeName(),rt.chain.length?'':'مباشرة');
  box.innerHTML=s;
}
// إنشاء طلب (من النموذج أو من زر «رفع» السريع)
// رقم الطلب ينحجز من العدّاد قبل الحفظ، وبشرط ما أحد أخذه في نفس اللحظة. mx: أكبر رقم نشوفه
async function _reqTakeNo(mx){
  for(var i=0;i<5;i++){
    var raw=null;try{raw=await attRaw('reqConfig','counter');}catch(e){break;}
    if(!raw)break;var no=Math.max(+(_fbDoc(raw).n)||0,mx||0)+1;
    try{await fbTx([{col:'reqConfig',id:'counter',data:{n:no},raw:raw}]);_reqNo=Math.max(_reqNo,no);return no;}
    // 403 كمان: لو جهاز ثاني سبق، القاعدة ترفض نفس الرقم قبل ما تفحص الشرط. نقرا العدّاد من جديد ونحاول
    catch(e){if(!e||(!e.conflict&&e.status!==403))break;await new Promise(function(r){setTimeout(r,60+Math.random()*240);});}
  }
  return 0; // ما قدرنا نحجز: الطريقة القديمة
}
function _reqBumpNo(no){_reqNo=Math.max(_reqNo,no);fbUp('reqConfig','counter',{n:no}).catch(function(e){console.warn('req no',e);});}
async function _reqCreate(o){
  await _reqLoad(true);
  var t=o.t,levelId=_reqLevelForCost(t.level,o.cost||0);
  var rt=_reqBuildRoute(levelId,o.branchId||'',_reqMe());
  var dr=t.dept?_reqDeptRoute(o.toDept):null;
  if(dr){o.cost=0;rt={level:{id:'dept',name:dr.toDept===REQ_GM?'طلب للرئيس التنفيذي':o.toDept===REQ_MY?'طلب لمديري':'طلب لقسم'},chain:dr.chain,executor:dr.executor};}
  var br=_reqBranchInfo(o.branchId);
  var mx=_reqList.reduce(function(m,r){return Math.max(m,parseInt(r.no)||0);},_reqNo),no=await _reqTakeNo(mx),took=!!no;if(!took)no=mx+1;
  var now=new Date().toISOString(),c=_reqCertOf(o.lic);
  var r={
    no:no,typeId:t.id,typeName:t.name,typeIcon:t.icon,
    branchId:o.branchId||'',branchName:br?br.name:(o.branchId?(_reqMyBranches().find(function(b){return b.id===o.branchId;})||{}).name||'':''),
    title:o.title,desc:o.desc||'',priority:o.pri||'normal',estCost:o.cost||0,neededBy:o.need||'',
    licenseKey:(!o.lic||o.lic===REQ_LIC_OTHER||c)?'':o.lic,
    certSubId:c?c.subId:'',certField:c?c.field:'',certLabel:c?c.label:'',certSubName:c?c.subName:'',
    levelId:rt.level.id,levelName:rt.level.name,chain:rt.chain,step:0,executor:rt.executor,
    status:rt.chain.length?'pending':'in_progress',execAt:rt.chain.length?'':now,
    requesterId:_reqMe(),requesterName:_reqMeName(),
    createdAt:now,updatedAt:now,date:bizDate(),photoCount:(o.photos||[]).length,
    actualCost:0,doneNote:'',doneAt:'',closedAt:'',
    fromDept:dr?dr.fromDept:_reqMyDept(),toDept:dr?dr.toDept:'',links:t.dept?(o.links||[]):[],fileCount:(o.files||[]).length
  };
  // الإضافة 8: بلاغ الصيانة ما يقفل إلا لما مشرف الفرع يأكد إنه تصلّح (لو هو المنفّذ نفسه، التأكيد للمدير العام)
  var cb=_reqConfirmerFor(r);if(cb)r.confirmBy=cb;
  r.log=[{at:now,by:_reqMe(),byName:_reqMeName(),act:'إنشاء الطلب'+(o.quick?' (رفع سريع)':''),note:rt.chain.length?('بانتظار موافقة '+rt.chain[0].name):('أُرسل مباشرة إلى '+rt.executor.name)}];
  r.curWho=_reqCurrentWho(r);
  var res=await fbAdd('requests',r);
  if(!took)_reqBumpNo(no);
  r.id=res&&res.name?res.name.split('/').pop():'';
  return{r:r,next:rt.chain.length?rt.chain[0].who:rt.executor.who};
}
async function submitRequest(){
  var typeId=document.getElementById('rq-type').value;
  var t=_reqType(typeId);
  var title=(document.getElementById('rq-title').value||'').trim();
  var desc=(document.getElementById('rq-desc').value||'').trim();
  var branchId=document.getElementById('rq-branch').value||'';
  var pri=document.getElementById('rq-pri').value||'normal';
  var cost=parseFloat(document.getElementById('rq-cost').value)||0;if(cost<0){alert('لا يمكن أن تكون التكلفة بالسالب');return;}
  var need=document.getElementById('rq-need').value||'';
  var lic=t&&t.license?(document.getElementById('rq-lic').value||''):'';
  var toDept=t&&t.dept?(document.getElementById('rq-dept').value||''):'';
  var links=t&&t.dept?(document.getElementById('rq-links').value||'').split(/\s+/).filter(function(x){return /^https?:\/\//i.test(x);}).slice(0,10):[];
  if(t&&t.dept&&!toDept){alert('الرجاء اختيار المستلم');return;}
  if(!t){alert('الرجاء اختيار نوع الطلب');return;}
  if(!title){alert('عنوان الطلب مطلوب');return;}
  var btn=document.getElementById('fok');btn.disabled=true;btn.textContent='جارٍ الإرسال...';
  try{
    var files=t.dept?_reqNewFiles:[];
    var x=await _reqCreate({t:t,title:title,desc:desc,branchId:branchId,pri:pri,cost:cost,need:need,lic:lic,photos:_reqNewPhotos,toDept:toDept,links:links,files:files});
    if(x.r.id&&_reqNewPhotos.length){btn.textContent='جارٍ رفع الصور...';await _reqSavePhotos(x.r.id,_reqNewPhotos,'before');}
    if(x.r.id&&files.length){btn.textContent='جارٍ رفع الملفات...';await _reqSaveFiles(x.r.id,files);}
    closeM();
    _reqAfterChange();
    _reqOfferWA(x.r,x.next,'✓ تم إرسال الطلب #'+x.r.no);
  }catch(e){btn.disabled=false;btn.textContent='إعادة المحاولة';throw e;}
}

// ══ الشهادات الصحية في الطلبات + «تنتهي قريباً» في صفحة المشرف ══
var REQ_CERTS=[{code:'hc',field:'healthCertExpiry',label:'الشهادة الصحية'},{code:'he',field:'healthEduExpiry',label:'التثقيف الصحي'}];
function _reqMySubs(){
  var me=curUser;
  return (subs||[]).filter(function(sb){return !sb.isLabEmp&&(_reqIsAdmin()||!me||supType(me)==='quality'||sb.supervisorId===me.id);});
}
function _reqCertOf(v){
  var m=/^(hc|he):(.+)$/.exec(v||'');if(!m)return null;
  var c=REQ_CERTS.find(function(x){return x.code===m[1];}),sb=(subs||[]).find(function(x){return x.id===m[2];});
  return c?{subId:m[2],field:c.field,label:c.label,subName:sb?sb.name:''}:null;
}
function _reqLicType(){return (_reqCfg&&_reqCfg.types||[]).find(function(t){return t.license;})||null;}
// العناصر التي ينتهي ما تبقّى لها خلال 30 يوماً (أوراق فروعه + شهادات موظفيه)
function supExpiringItems(emp,licDocs){
  var out=[],licMap={};(licDocs||[]).forEach(function(d){licMap[d.branchId]=d;});
  (emp.branches||[]).forEach(function(b){
    if(!licOwnBranch(b,emp))return;
    var bid=b.branchId||b.name,lic=licMap[bid]||{};
    licFields().forEach(function(f){var d=certDaysLeft(lic[f.key]);if(d!==null&&d<=30)out.push({kind:'lic',key:f.key,branchId:bid,title:'تجديد '+f.label,label:f.label,who:b.name,days:d,date:lic[f.key]});});
  });
  (subs||[]).filter(function(sb){return sb.supervisorId===emp.id&&!sb.isLabEmp;}).forEach(function(sb){
    REQ_CERTS.forEach(function(c){var d=certDaysLeft(sb[c.field]);if(d!==null&&d<=30)out.push({kind:'cert',key:c.code+':'+sb.id,branchId:'',title:'تجديد '+c.label+' — '+sb.name,label:c.label,who:sb.name,days:d,date:sb[c.field]});});
  });
  return out.sort(function(a,b){return a.days-b.days;});
}
function _reqOpenForItem(it){
  return (window._reqList||[]).find(function(r){
    var live=REQ_ST[r.status]&&(REQ_ST[r.status].open||r.status==='done');if(!live)return false;
    if(it.kind==='lic')return r.branchId===it.branchId&&r.licenseKey===it.key;
    var c=_reqCertOf(it.key);return c&&r.certSubId===c.subId&&r.certField===c.field;
  })||null;
}
async function renderSupExpiring(){
  var box=document.getElementById('sup-exp');if(!box||!curUser)return;
  try{
    var docs=await fbGet('branchLicenses');await _reqLoad();
    var items=supExpiringItems(curUser,docs);
    if(!items.length){box.innerHTML='';return;}
    var h='<div style="'+RED_BOX+'border-radius:13px;padding:12px;margin:0 0 12px;">';
    h+='<div class="fs-13 fw-800 c-bad mb-8">'+ic('alert')+'تنتهي خلال 30 يوماً ('+items.length+')</div>';
    items.forEach(function(it,i){
      var open=_reqOpenForItem(it),st=open?(REQ_ST[open.status]||{}):null;
      h+='<div class="d-flex ai-center gap-8 bg-surface r-10 p-9-10 mb-6">'+
        '<span class="fs-18">'+(it.kind==='lic'?'📄':'🩺')+'</span>'+
        '<div class="flex-1 minw-0"><div class="fs-12 fw-700">'+esc(it.label)+' — '+esc(it.who)+'</div>'+
        '<div class="fs-10 c-bad fw-600">'+(it.days<0?'منتهية منذ '+arC(-it.days,'يوم',1):it.days===0?'تنتهي اليوم':'تنتهي خلال '+arC(it.days,'يوم',1))+' · '+esc(it.date||'')+'</div></div>'+
        (open?'<button onclick="openRequest(\''+open.id+'\')" style="padding:6px 10px;background:'+(st.bg||'#F2F2F7')+';color:'+(st.c||'#636366')+';border:none;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">#'+open.no+' '+(st.n||'')+'</button>'
          :'<button data-i="'+i+'" onclick="supRaiseExpiring(this)" class="p-7-14 bg-dc2626 c-fff bd-none r-8 fs-12 fw-800 cur-pointer">رفع</button>')+
        '</div>';
    });
    box.innerHTML=h+'</div>';
    window._supExpItems=items;
  }catch(e){console.warn('expiring',e);}
}
async function supRaiseExpiring(el){
  var it=(window._supExpItems||[])[parseInt(el.getAttribute('data-i'))];if(!it)return;
  var t=_reqLicType()||(_reqCfg&&_reqCfg.types[0]);if(!t){alert('لا يوجد نوع طلب للأوراق الحكومية — يُضاف من الإعدادات');return;}
  el.disabled=true;el.textContent='جارٍ...';
  var x=await _reqCreate({t:t,title:it.title,desc:'رُفع تلقائياً: '+it.label+' — '+it.who+' (تاريخ الانتهاء '+(it.date||'')+')',branchId:it.branchId,
    pri:it.days<0?'urgent':'high',need:it.date&&it.days>=0?it.date:'',lic:it.key,quick:true});
  loadReqBadge();renderSupExpiring();
  _reqOfferWA(x.r,x.next,'✓ تم رفع الطلب #'+x.r.no);
}
// ══ طلبات التجديد التلقائية ══
// أي رخصة فرع أو شهادة صحية/تثقيف صحي تنتهي خلال 30 يوماً يُنشأ لها طلب تلقائياً في صفحة الطلبات،
// بانتظار اعتماد المشرف المسؤول فقط، ثم ينتقل للمنفّذ حسب مستوى نوع «الأوراق الحكومية».
// معرّف الطلب ثابت (العنصر + تاريخ الانتهاء) حتى لا يتكرر الطلب ولو فتح أكثر من مستخدم النظام بنفس الوقت.
var _reqAutoDone=false;
function _reqAutoId(it){
  var src=it.kind+'|'+(it.kind==='lic'?it.branchId+'|'+it.key:it.key)+'|'+(it.date||''),h1=5381,h2=52711;
  for(var i=0;i<src.length;i++){var ch=src.charCodeAt(i);h1=(h1*33)^ch;h2=(h2*31)^ch;}
  return 'auto_'+it.kind+'_'+(h1>>>0).toString(36)+(h2>>>0).toString(36)+'_'+String(it.date||'').replace(/[^\d]/g,'');
}
async function reqAutoRenewals(){
  if(_reqAutoDone)return;_reqAutoDone=true;
  try{
    var r=await Promise.all([fbGet('branchLicenses'),_reqLoad(true),emps.length?emps:fbGet('employees'),subs.length?subs:fbGet('subEmployees')]);
    var docs=r[0];if(!emps.length)emps=r[2];if(!subs.length)subs=r[3];
    var t=_reqLicType()||(_reqCfg&&_reqCfg.types&&_reqCfg.types[0]);if(!t)return;
    var items=[],seen={};
    supEmps().forEach(function(emp){
      supExpiringItems(emp,docs).forEach(function(it){it.supId=emp.id;var k=it.kind+'|'+it.branchId+'|'+it.key;if(!seen[k]){seen[k]=1;items.push(it);}});
    });
    // موظفون بدون مشرف: يعتمدها المدير العام
    subs.filter(function(sb){return !sb.isLabEmp&&!(sb.supervisorId&&emps.some(function(e){return e.id===sb.supervisorId;}));}).forEach(function(sb){
      REQ_CERTS.forEach(function(c){var d=certDaysLeft(sb[c.field]);if(d!==null&&d<=30)items.push({kind:'cert',key:c.code+':'+sb.id,branchId:'',title:'تجديد '+c.label+' — '+sb.name,label:c.label,who:sb.name,days:d,date:sb[c.field],supId:'admin'});});
    });
    try{await _reqBackfill();}catch(e){console.warn('req backfill',e);}
    await _reqAutoCloseRenewed(docs);
    for(var i=0;i<items.length;i++){
      var it=items[i],id=_reqAutoId(it);
      if(_reqList.some(function(x){return x.id===id;})||_reqOpenForItem(it))continue;
      await _reqCreateAuto(t,it,id);
    }
  }catch(e){console.warn('auto renewals',e);}
}
// ══ الشهادات الصحية: «تم رفع الطلب» ← مهمة للمشرف مرفق فيها مستند أو رسالة رقم الطلب ══
// المنفّذ يضغط «تم رفع الطلب» ويرفق مستنداً (صورة/PDF) أو يكتب رقم الطلب → يُغلق الطلب
// وتُنشأ مهمة لمشرف الموظف «تجديد شهادة صحية — الاسم» مدتها 10 أيام وخصمها 5
var _certUpFile=null;
function reqCertUploaded(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  _certUpFile=null;
  var h='<div class="shtitle">'+ic('upload')+'تم رفع الطلب — #'+r.no+'</div>';
  h+='<div class="fs-12 c-text-2 ta-center mb-12">'+esc(r.title||'')+'</div>';
  h+='<div class="fs-12 bg-f0fdfa c-0f766e r-9 p-9-11 mb-12 lh-1_7">تُنشأ مهمة للمشرف <b>«تجديد شهادة صحية»</b> — المدة 10 أيام، الخصم 5، ويُغلق الطلب بعد إتمام الشهادة وإدخال بياناتها الجديدة. المطلوب: المستند أو رقم الطلب.</div>';
  h+='<label class="flbl">'+ic('paperclip')+'المستند (صورة أو PDF)</label>';
  h+='<label class="d-flex ai-center gap-8 p-12 bd-1_5-dashed-border-2 r-10 cur-pointer mb-11 fs-13 c-text-2"><span class="fs-20">'+ic('paperclip',0,1)+'</span><span id="cu-fname">الرجاء اختيار ملف</span>'+
    '<input type="file" accept="image/*,application/pdf" style="display:none;" onchange="_certPickFile(this)"/></label>';
  h+='<label class="flbl">رقم الطلب / رسالة</label><textarea class="finp" id="cu-note" rows="3" placeholder="مثال: رقم الطلب في بلدي 123456"></textarea>';
  h+='<div class="fbrow"><button class="fcancel" onclick="openRequest(\''+r.id+'\')">رجوع</button><button class="fok" id="fok" onclick="reqCertUploadedSave()">تأكيد</button></div>';
  showM(h);
}
async function _certPickFile(input){
  var f=input.files&&input.files[0];var lbl=document.getElementById('cu-fname');
  _certUpFile=null;if(!f)return;
  try{
    var data,type=f.type||'';
    if(/^image\//.test(type)){data=await _reqCompress(f);type='image/jpeg';}
    else if(type==='application/pdf'||/\.pdf$/i.test(f.name)){
      if(f.size>RS_FILE_MAX)throw new Error('ملف PDF أكبر من '+RS_FILE_TXT+' — يجب تصغيره أو إرسال صورة بدلاً منه');
      data=await new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(fr.result);};fr.onerror=function(){rej(new Error('تعذّرت قراءة الملف'));};fr.readAsDataURL(f);});
      type='application/pdf';
    } else throw new Error('يجب أن يكون الملف صورة أو PDF');
    _certUpFile={name:f.name,type:type,data:data};
    if(lbl)lbl.textContent='✓ '+f.name;
  }catch(e){alert(e.message);input.value='';if(lbl)lbl.textContent='الرجاء اختيار ملف';}
}
async function reqCertUploadedSave(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  var note=((document.getElementById('cu-note')||{}).value||'').trim();
  if(!note&&!_certUpFile){alert('يجب إرفاق المستند أو كتابة رقم الطلب');return;}
  var btn=document.getElementById('fok');btn.disabled=true;btn.textContent='جارٍ...';
  try{
    await _reqLoad(true);
    var fresh=_reqList.find(function(x){return x.id===r.id;});
    if(!fresh){alert('الطلب محذوف');closeM();renderRequests();return;}
    if(fresh.status!==r.status){alert('تم تحديث الطلب من شخص آخر — الرجاء مراجعة حالته الجديدة');openRequest(r.id);return;}
    r=fresh;
    var now=new Date().toISOString(),behalf=_reqIsAdmin()&&_reqCurrentWho(r)!==_reqMe()?' (بالنيابة)':'';
    var taskId=await _certCreateTask(r,note,_certUpFile);
    // الطلب يبقى مفتوحاً حتى يُتمّ المشرف المهمة ويدخل بيانات الشهادة الجديدة (بدون مشرف → يُغلق مباشرة)
    var upd={updatedAt:now,uploadedAt:now,uploadNote:note,uploadFile:_certUpFile?_certUpFile.name:'',taskId:taskId||'',
      log:_reqLog(r,'تم رفع الطلب'+behalf,(note?note+'\n':'')+(_certUpFile?'📎 '+_certUpFile.name+'\n':'')+(taskId?'أُنشئت مهمة للمشرف: تجديد شهادة صحية (10 أيام، خصم 5) — يُغلق الطلب عند إتمامها':'⚠️ لم تُنشأ مهمة — الموظف بدون مشرف'))};
    if(!taskId){upd.status='closed';upd.doneAt=now;upd.closedAt=now;}
    if(!r.seenAt)upd.seenAt=now;if(!r.workAt)upd.workAt=now;
    await _reqUp(r,upd);
    Object.assign(r,upd);
    closeM();_reqAfterChange();
    alert(taskId?'✓ أُرسلت مهمة «تجديد شهادة صحية» للمشرف — يُغلق الطلب عند إتمامها':'✓ أُغلق الطلب (الموظف بدون مشرف، فلم تُنشأ مهمة)');
  }catch(e){btn.disabled=false;btn.textContent='إعادة المحاولة';throw e;}
}
// يعيد معرّف المهمة، أو '' إن لم يكن للموظف مشرف
async function _certCreateTask(r,note,file){
  var sb=(subs||[]).find(function(x){return x.id===r.certSubId;});
  if(!sb&&!subs.length){subs=await fbGet('subEmployees');sb=subs.find(function(x){return x.id===r.certSubId;});}
  var supId=sb&&sb.supervisorId;if(!supId)return '';
  var name=(sb&&sb.name)||r.certSubName||'';
  var lbl=r.certField==='healthEduExpiry'?'تثقيف صحي':'شهادة صحية';
  var id='reqtask_'+String(r.id).replace(/[^\w-]/g,'_');
  var data={empId:supId,title:'تجديد '+lbl+' — '+name,
    description:(note?'📨 '+note:'')+(file?(note?' · ':'')+'📎 مرفق مستند':'')+' · من الطلب #'+(r.no||''),
    deadlineDays:10,importance:5,status:'pending',createdAt:new Date().toISOString(),date:bizDate(),createdBy:'system',
    reqId:r.id,reqNote:note||'',hasFile:!!file,fileName:file?file.name:'',certSubId:r.certSubId,certField:r.certField||'healthCertExpiry'};
  if(file){
    await fileAdd('taskFiles',{taskId:id,name:file.name,type:file.type,at:new Date().toISOString()},file.data,{taskId:id},id);
  }
  var res=await fetch(FB+'/tasks?documentId='+encodeURIComponent(id)+'&key='+KEY,{method:'POST',headers:await authHeaders({'Content-Type':'application/json'}),body:JSON.stringify({fields:toF(data)})});
  if(res.status===409){await fbUp('tasks',id,data);} // نفس الطلب رُفع مرة ثانية → حدّث المهمة
  else if(!res.ok)throw Object.assign(new Error('تعذّر إنشاء المهمة ('+res.status+')'),{fb:true});
  data.id=id;
  if(typeof _tasks!=='undefined'&&Array.isArray(_tasks)){_tasks=_tasks.filter(function(t){return t.id!==id;});_tasks.push(data);}
  return id;
}
// إتمام مهمة «تجديد شهادة صحية»: إجباري إدخال تاريخ انتهاء الشهادة الجديدة → تتحدّث بيانات الموظف ويُغلق الطلب
function certTaskConfirm(taskId){
  var t=(_tasks||[]).find(function(x){return x.id===taskId;});if(!t)return;
  var lbl=t.certField==='healthEduExpiry'?'التثقيف الصحي':'الشهادة الصحية';
  showM('<div class="shtitle">'+ic('check')+'تم التنفيذ — '+esc(t.title||'')+'</div>'+
    '<div class="fs-12 bg-f0fdfa c-0f766e r-9 p-9-11 mb-12 lh-1_7">إدخال بيانات '+lbl+' الجديدة — تُحدَّث في بيانات الموظف ويُغلق الطلب تلقائياً.</div>'+
    '<label class="flbl">تاريخ انتهاء '+lbl+' الجديد <span class="c-bad">*</span></label><input class="finp" id="ct-date" type="date"/>'+
    '<label class="flbl">رقم الشهادة (اختياري)</label><input class="finp" id="ct-no" inputmode="numeric" placeholder="رقم الشهادة الجديدة"/>'+
    '<label class="flbl">ملاحظة (اختياري)</label><textarea class="rsz-none finp" id="ct-note" rows="2"></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="certTaskSave(\''+taskId+'\')">تأكيد ✓</button></div>');
}
async function certTaskSave(taskId){
  var t=(_tasks||[]).find(function(x){return x.id===taskId;});if(!t)return;
  var d=(document.getElementById('ct-date').value||'').trim();
  var no=(document.getElementById('ct-no').value||'').trim();
  var note=(document.getElementById('ct-note').value||'').trim();
  if(!d){alert('تاريخ انتهاء الشهادة الجديدة مطلوب');return;}
  var left=certDaysLeft(d);
  if(left!==null&&left<=30&&!confirm('التاريخ المدخل ينتهي خلال '+arC(left,'يوم',1)+' — تأكيد؟'))return;
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جارٍ...';}
  try{
    var field=t.certField||'healthCertExpiry',now=new Date().toISOString();
    // 1) بيانات الموظف
    var cu={};cu[field]=d;if(no)cu[field==='healthEduExpiry'?'healthEduNo':'healthCertNo']=no;
    try{await fbUp('subEmployees',t.certSubId,cu);}catch(e){
      if(curRole!=='super'&&e&&e.status===403){if(btn){btn.disabled=false;btn.textContent='تأكيد ✓';}alert('لم يتم الحفظ: هذا الموظف لم يعد ضمن فريقك. يُكمل المهمة الرئيس التنفيذي، والرجاء إبلاغه.');return;}
      throw e;}
    var sb=(subs||[]).find(function(x){return x.id===t.certSubId;});if(sb)Object.assign(sb,cu);
    // 2) المهمة
    var cnote='الشهادة الجديدة: تنتهي '+d+(no?' · رقم '+no:'')+(note?' — '+note:'');
    var tu={status:'done',completedNote:cnote,completedAt:now,newCertDate:d};
    await fbUp('tasks',taskId,tu);Object.assign(t,tu);
    // 3) إغلاق الطلب
    try{
      await _reqLoad(true);
      var r=_reqList.find(function(x){return x.id===t.reqId;});
      if(r&&REQ_ST[r.status]&&(REQ_ST[r.status].open||r.status==='done')){
        var ru={status:'closed',closedAt:now,updatedAt:now,doneAt:r.doneAt||now,newCertDate:d,
          log:_reqLog(r,'إغلاق — أتمّ المشرف المهمة',cnote)};
        await _reqUp(r,ru);Object.assign(r,ru);
      }
    }catch(e){console.warn('close cert req',e);}
    closeM();
    loadReqBadge();
    var b1=document.getElementById('tasks-body');if(b1&&document.getElementById('pg-tasks').classList.contains('on'))renderTasksAdmin(b1);
    var b2=document.getElementById('sup-mod-body');if(b2&&curRole==='supervisor')renderSupTasksPage(b2);
    alert('✓ تم — حُدّثت الشهادة وأُغلق الطلب');
  }catch(e){if(btn){btn.disabled=false;btn.textContent='إعادة المحاولة';}throw e;}
}
// فتح مرفق المهمة
function openTaskFile(taskId){return fileOpen('taskFiles',taskId);}
// طلب تجديد تلقائي مفتوح وتم تحديث تاريخ الانتهاء (من صفحة التراخيص أو بيانات الموظف) لأكثر من 30 يوماً → يُغلق تلقائياً
async function _reqAutoCloseRenewed(licDocs){
  var licMap={};(licDocs||[]).forEach(function(d){licMap[d.branchId]=d;});
  var open=_reqList.filter(function(r){return r.auto&&REQ_ST[r.status]&&REQ_ST[r.status].open;});
  for(var i=0;i<open.length;i++){
    var r=open[i],cur='';
    if(r.licenseKey&&r.branchId)cur=(licMap[r.branchId]||{})[r.licenseKey]||'';
    else if(r.certSubId&&r.certField){var sb=(subs||[]).find(function(x){return x.id===r.certSubId;});cur=sb?sb[r.certField]||'':'';}
    var old=r.expiry||(function(m){return m?m[1]+'-'+m[2]+'-'+m[3]:'';})(/_(\d{4})(\d{2})(\d{2})$/.exec(r.id||''));
    var d=certDaysLeft(cur);
    if(!cur||cur===old||d===null||d<=30)continue;
    var now=new Date().toISOString(),log=Array.isArray(r.log)?r.log.slice():[];
    log.push({at:now,by:'system',byName:'النظام',act:'إغلاق تلقائي — تم التجديد',note:'تاريخ الانتهاء الجديد '+cur});
    var upd={status:'closed',closedAt:now,updatedAt:now,log:log};
    try{await _reqUp(r,upd);Object.assign(r,upd);}catch(e){console.warn('auto close',e);}
  }
}
async function _reqCreateAuto(t,it,id){
  var sup=it.supId||'admin',supName=_reqWhoName(sup);
  var levelId=_reqLevelForCost(t.level,0),rt=_reqBuildRoute(levelId,it.branchId||'',sup);
  var ex=rt.executor&&rt.executor.who&&rt.executor.who!==sup?rt.executor:{who:'admin',name:_reqWhoName('admin')};
  if(sup==='admin')ex=rt.executor&&rt.executor.who?rt.executor:ex;
  var br=_reqBranchInfo(it.branchId),c=it.kind==='cert'?_reqCertOf(it.key):null;
  var no=_reqList.reduce(function(m,x){return Math.max(m,parseInt(x.no)||0);},_reqNo)+1;
  var now=new Date().toISOString();
  var r={
    no:no,typeId:t.id,typeName:t.name,typeIcon:t.icon,auto:true,expiry:it.date||'',
    branchId:it.branchId||'',branchName:br?br.name:(it.kind==='lic'?it.who:''),
    title:it.title,desc:'طلب تلقائي: '+it.label+' — '+it.who+' (تاريخ الانتهاء '+(it.date||'')+')',
    priority:it.days<0?'urgent':'high',estCost:0,neededBy:it.date&&it.days>=0?it.date:'',
    licenseKey:it.kind==='lic'?it.key:'',toDept:'',
    certSubId:c?c.subId:'',certField:c?c.field:'',certLabel:c?c.label:'',certSubName:c?c.subName:'',
    levelId:rt.level.id,levelName:rt.level.name,
    chain:[{who:sup,name:supName,status:'pending',at:'',note:''}],step:0,executor:ex,
    status:'pending',execAt:'',
    requesterId:'admin',requesterName:'النظام (تلقائي)',
    createdAt:now,updatedAt:now,date:bizDate(),photoCount:0,
    actualCost:0,doneNote:'',doneAt:'',closedAt:''
  };
  r.log=[{at:now,by:'system',byName:'النظام',act:'إنشاء طلب تجديد تلقائي',note:'بانتظار اعتماد '+supName}];
  r.curWho=sup;
  try{
    // documentId ثابت: لو أنشأه مستخدم آخر قبلنا يرجع 409 ونتجاهله
    r.updatedAt=srvIso();
    var res=await fetch(FB+'/requests?documentId='+encodeURIComponent(id)+'&key='+KEY,{method:'POST',headers:await authHeaders({'Content-Type':'application/json'}),body:JSON.stringify({fields:toF(r)})});
    if(!res.ok)return;
    r.id=id;_reqList.push(r);_reqBumpNo(no);
    var docs=_fbCacheDocs('requests');if(docs)docs.push(_fbDoc({name:FB+'/requests/'+id,fields:toF(r),createTime:now}));
  }catch(e){console.warn('auto req',e);}
}
function _reqAfterChange(){
  loadReqBadge();if(window.ibRefresh)ibRefresh('req');
  var lb=document.getElementById('licenses-body');
  var pgL=document.getElementById('pg-licenses');
  if(pgL&&pgL.classList.contains('on')&&lb)initLicensesAdmin();
  var supL=document.getElementById('sup-mod-title');
  if(supL&&/تراخيص/.test(supL.textContent)&&curUser){initSupLicenses(document.getElementById('sup-mod-body'));return;}
  renderRequests();
}

// ══ واتساب ══
function _reqPhoneOf(who){
  if(!who||who==='admin')return '';
  // طلب لقسم: التذكير يروح لمدير القسم (لو محدد)
  if(_reqWhoDept(who)){var hd=(emps||[]).find(function(x){return x.deptHead===true&&userTypeOf(x).id===_reqWhoDept(who);});who=hd?hd.id:'';if(!who)return '';}
  var e=(emps||[]).find(function(x){return x.id===who;})||(subs||[]).find(function(x){return x.id===who;});
  var p=String(e&&e.phone||'').replace(/\D/g,'');
  if(!p)return '';
  if(p.indexOf('05')===0)p='966'+p.slice(1);
  else if(p.indexOf('5')===0&&p.length===9)p='966'+p;
  return p;
}
function _reqWAText(r){
  var st=REQ_ST[r.status]||{};
  return '🛠️ طلب #'+r.no+' — '+(r.typeName||'')+'\n'+
    '📌 '+(r.title||'')+'\n'+
    (r.toDept?'📨 '+_reqDeptName(r.fromDept||'')+' ← '+_reqDeptName(r.toDept):'🏪 '+(r.branchName||'عام'))+' · '+((REQ_PRI[r.priority]||{}).n||'')+'\n'+
    '📍 الحالة: '+(st.n||r.status)+'\n'+
    'للمتابعة: نظام رشف ← الطلبات';
}
function _reqWALink(r,who){
  var p=_reqPhoneOf(who);
  return 'https://wa.me/'+(p||'')+'?text='+encodeURIComponent(_reqWAText(r));
}
function _reqOfferWA(r,who,title){
  var name=_reqWhoName(who);
  var h='<div class="shtitle">'+esc(title)+'</div>';
  h+='<div class="fs-13 ta-center c-text mb-14">الطلب حالياً لدى <b>'+esc(name)+'</b></div>';
  if(who&&who!=='admin'&&who!==_reqMe()){
    h+='<a href="'+_reqWALink(r,who)+'" target="_blank" onclick="setTimeout(closeM,300)" class="d-block ta-center p-12 bg-25d366 c-fff r-10 fs-14 fw-700 td-none mb-8">'+ic('phone')+'تنبيه '+esc(name)+' على الواتساب</a>';
  }
  h+='<button class="w-100p fcancel" onclick="closeM()">تم</button>';
  showM(h);
}

// ══ تفاصيل الطلب ══
// ══ تعليقات الطلبات + تنبيه واضح للطرف الآخر ══
// التعليقات تُحفظ في الطلب (comments)، ومن لم يقرأها بعد في cmtUnread — يظهر له رقم أحمر على أيقونة الطلبات
// وشريط أحمر أعلى صفحته الرئيسية حتى يفتح الطلب
function _reqCmtUnreadFor(r,me){me=me||_reqMe();return !!me&&Array.isArray(r.cmtUnread)&&r.cmtUnread.some(function(x){return _reqIsMe(x,me);});}
// من يُبلَّغ بالتعليق: كل أطراف الطلب (رافعه، المعتمدون، المنفّذ، مشرف الفرع، والمدير) ما عدا كاتب التعليق
function _reqCmtTargets(r,me){
  var ids={};
  var add=function(x){if(x&&x!=='system')ids[x]=1;};
  add(r.requesterId);(r.chain||[]).forEach(function(c){add(c.who);});add(r.executor&&r.executor.who);
  var br=_reqBranchInfo(r.branchId);if(br)add(br.owner);
  if(r.certSubId){var sb=(subs||[]).find(function(x){return x.id===r.certSubId;});if(sb)add(sb.supervisorId);}
  add('admin');
  delete ids[me];
  return Object.keys(ids);
}
function _reqCommentsHtml(r,me){
  var list=Array.isArray(r.comments)?r.comments:[];
  var h='<div class="sechd">التعليقات'+(list.length?' ('+list.length+')':'')+'</div><div class="ui-thread">';
  list.forEach(function(c){
    var mine=c.by===me;
    h+='<div class="ui-bubble '+(mine?'me':'them')+'"><small>'+esc(mine?'أنت':c.byName||'')+' · '+_reqFmtDT(c.at)+'</small>'+esc(c.text||'')+'</div>';
  });
  h+='</div><div class="ui-compose"><textarea class="finp" id="rq-cmt" rows="2" placeholder="تعليق..."></textarea>'+
    UI.btn({id:'rq-cmt-btn',label:'إرسال',icon:'send',onclick:'reqAddComment()'})+'</div>';
  return h;
}
async function reqAddComment(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  var ta=document.getElementById('rq-cmt');var text=(ta&&ta.value||'').trim();
  if(!text){alert('التعليق مطلوب');return;}
  var btn=document.getElementById('rq-cmt-btn');if(btn){btn.disabled=true;btn.textContent='...';}
  try{
    await _reqLoad(true);
    r=_reqList.find(function(x){return x.id===window._reqOpenId;})||r;
    var me=_reqMe(),now=new Date().toISOString();
    var comments=(Array.isArray(r.comments)?r.comments.slice():[]).concat([{at:now,by:me,byName:_reqMeName(),text:text}]);
    var unread=(Array.isArray(r.cmtUnread)?r.cmtUnread.slice():[]);
    _reqCmtTargets(r,me).forEach(function(x){if(unread.indexOf(x)===-1)unread.push(x);});
    unread=unread.filter(function(x){return x!==me;});
    var upd={comments:comments,cmtUnread:unread,lastCommentAt:now,updatedAt:now,log:_reqLog(r,'💬 تعليق',text)};
    await _reqUp(r,upd);Object.assign(r,upd);
    openRequest(r.id);
    renderRequests();
  }catch(e){if(btn){btn.disabled=false;btn.textContent='إرسال';}throw e;}
}
// عند فتح الطلب: اعتبر التعليقات مقروءة
async function _reqCmtMarkRead(r){
  var me=_reqMe();if(!_reqCmtUnreadFor(r,me))return;
  var unread=r.cmtUnread.filter(function(x){return !_reqIsMe(x,me);});
  r.cmtUnread=unread;
  try{await fbUp('requests',r.id,{cmtUnread:unread});}catch(e){console.warn('cmt read',e);}
  loadReqBadge();
}
// شريط أحمر أعلى الصفحة الرئيسية بالتعليقات غير المقروءة
function renderCmtBanner(){
  var me=_reqMe();
  var list=(window._reqList||[]).filter(function(r){return _reqCmtUnreadFor(r,me);});
  list.sort(function(a,b){return (b.lastCommentAt||'').localeCompare(a.lastCommentAt||'');});
  ['sup-body','pg-home'].forEach(function(pid){
    var host=document.getElementById(pid);if(!host)return;
    var box=host.querySelector('.cmt-banner');
    if(!list.length){if(box)box.remove();return;}
    if(!box){
      box=document.createElement('div');box.className='cmt-banner';
      var grid=host.querySelector('.mgrid');if(!grid)return;
      grid.parentNode.insertBefore(box,grid);
    }
    var h='<div class="bg-dc2626 c-fff r-14 p-12-13 mb-14 sh-0-3-10-rgba-220-38-38-_35">';
    h+='<div class="fs-14 fw-800 mb-8">'+ic('message')+'لديك '+(list.length===1?'تعليق جديد':'تعليقات جديدة ('+list.length+')')+' على الطلبات</div>';
    list.slice(0,4).forEach(function(r){
      var c=(r.comments||[]).slice(-1)[0]||{};
      h+='<div onclick="_reqOpenFromBanner(\''+r.id+'\')" class="bg-surface c-text r-10 p-9-11 mt-6 cur-pointer">'+
        '<div class="fs-11 fw-700 c-bad">'+esc(c.byName||'')+' · طلب #'+r.no+' — '+esc(r.title||'')+'</div>'+
        '<div class="fs-12 mt-3 of-hidden to-ellipsis ws-nowrap">'+esc(c.text||'')+'</div></div>';
    });
    if(list.length>4)h+='<div class="fs-11 mt-6 op-_9">و'+(list.length-4)+' أخرى — في صفحة الطلبات</div>';
    box.innerHTML=h+'</div>';
  });
}
async function _reqOpenFromBanner(id){if(!_reqList.length||!_reqCfg)await _reqLoad();openRequest(id);}
// فتح طلب من تنبيه (التصعيد): يحمّل الطلبات لو ما انحمّلت
async function openRequestById(id){try{await _reqLoad(true);}catch(e){}if(_reqList.some(function(x){return x.id===id;}))return openRequest(id);alert('الطلب غير موجود');}
async function openRequest(id){
  var r=_reqList.find(function(x){return x.id===id;});if(!r)return;
  window._reqOpenId=id;
  var me=_reqMe(),admin=_reqIsAdmin();
  var st=REQ_ST[r.status]||{n:r.status,c:'#8E8E93',bg:'#F2F2F7'};
  var od=_reqOverdue(r);
  var h='<div class="shtitle">'+esc(r.typeIcon||'')+' طلب #'+r.no+'</div>';
  h+='<div style="background:'+st.bg+';color:'+st.c+';border-radius:10px;padding:9px;text-align:center;font-size:13px;font-weight:700;margin-bottom:12px;">'+st.n+(od?' · <span class="c-bad">'+ic('clock')+'متأخر</span>':'')+'</div>';
  h+='<div class="fs-15 fw-700 mb-4">'+esc(r.title||'')+'</div>';
  if(r.desc)h+='<div class="fs-13 c-text ws-pre-wrap mb-10">'+esc(r.desc)+'</div>';
  h+='<div class="infosec">';
  if(r.toDept){h+=_reqRow('📨','من قسم ← إلى قسم',(r.fromDept?_reqDeptName(r.fromDept):r.staffReq?'موظف الفرع':'الإدارة')+' ← '+_reqDeptName(r.toDept));}
  if(!r.toDept||r.branchName)h+=_reqRow('🏪','الفرع',r.branchName||'عام');
  h+=_reqRow('🏷️','النوع',(r.typeName||'')+(r.licenseKey?' — '+((licField(r.licenseKey)||{}).label||''):'')+(r.certSubId?' — '+(r.certLabel||'')+' ('+(r.certSubName||'')+')':''));
  h+=_reqRow('⚡','الأولوية',(REQ_PRI[r.priority]||{}).n||'');
  h+=_reqTimelineHtml(r);
  h+=_reqRow('👤','صاحب الطلب',(r.requesterName||'')+' · '+_reqFmtDT(r.createdAt));
  if(r.estCost)h+=_reqRow('💵','التكلفة التقديرية',_fmtNum(r.estCost)+' ر.س');
  if(r.neededBy)h+=_reqRow('📅','مطلوب قبل',r.neededBy);
  if(r.actualCost)h+=_reqRow('💰','التكلفة الفعلية',_fmtNum(r.actualCost)+' ر.س');
  if(r.doneNote)h+=_reqRow('✅','ملاحظة الإنجاز',r.doneNote);
  h+='</div>';
  if(Array.isArray(r.links)&&r.links.length)h+='<div class="sechd">'+ic('link')+'الروابط</div><div class="d-flex fd-column gap-5 mb-10">'+
    r.links.map(function(u){return /^https?:\/\//i.test(u)?'<a href="'+UI.attr(u)+'" target="_blank" rel="noopener" dir="ltr" class="fs-12 c-brand p-6-9 bg-surface r-8">'+esc(u)+'</a>':'';}).join('')+'</div>';
  // مسار الطلب
  h+='<div class="sechd">'+ic('compass')+'المسار — '+esc(r.levelName||'')+'</div><div class="d-flex fd-column gap-6 mb-10">';
  (r.chain||[]).forEach(function(c,i){
    var ic=c.status==='approved'?'✅':c.status==='rejected'?'❌':(r.status==='pending'&&i===(r.step||0))?'⏳':'⚪';
    h+='<div class="d-flex gap-8 ai-center fs-12 p-7-10 bg-surface r-9">'+ic+' <span class="flex-1">موافقة: <b>'+esc(c.name||_reqWhoName(c.who))+'</b></span><span class="fs-10 c-text-3">'+_reqFmtDT(c.at)+'</span></div>';
  });
  var exIc=r.status==='closed'||r.status==='done'?'✅':r.status==='in_progress'?'🔧':'⚪';
  h+='<div class="d-flex gap-8 ai-center fs-12 p-7-10 bg-surface r-9">'+exIc+' <span class="flex-1">التنفيذ: <b>'+esc(r.executor&&r.executor.name||'')+'</b></span><span class="fs-10 c-text-3">'+_reqFmtDT(r.doneAt)+'</span></div>';
  h+='</div>';
  // الصور
  h+='<div id="rq-photos" class="mb-10">'+(r.photoCount||r.afterPhotoCount||r.fileCount?'<div class="fs-11 c-text-3">جارٍ تحميل الصور...</div>':'')+'</div>';
  // الإجراءات
  h+=_reqActionsHtml(r,me,admin);
  h+=_reqCommentsHtml(r,me);
  // السجل
  h+='<div class="sechd">'+ic('clock')+'السجل</div><div class="d-flex fd-column gap-5 mb-12">';
  (r.log||[]).slice().reverse().forEach(function(l){
    h+='<div class="fs-11 p-7-10 bdr-3-solid-c6d7eb bg-surface r-6"><b>'+esc(l.act||'')+'</b> — '+esc(l.byName||'')+' <span class="c-text-3">· '+_reqFmtDT(l.at)+'</span>'+(l.note?'<div class="c-text mt-2 ws-pre-wrap">'+esc(l.note)+'</div>':'')+'</div>';
  });
  h+='</div>';
  h+='<button class="w-100p fcancel" onclick="closeM()">إغلاق</button>';
  showM(h);
  _reqCmtMarkRead(r);
  if(r.photoCount||r.afterPhotoCount||r.fileCount){
    try{
      var ph=await _reqLoadPhotos(id);
      var box=document.getElementById('rq-photos');
      if(box&&window._reqOpenId===id){
        var grp={before:[],after:[],info:[],file:[]};ph.forEach(function(p){(grp[p.kind]||grp.before).push(p);});
        var lbl={before:'📷 صور الطلب',info:'📷 صور التوضيح',after:'📷 صور بعد الإنجاز'};
        var hh='';
        ['before','info','after'].forEach(function(k){
          if(!grp[k].length)return;
          hh+='<div class="fs-11 c-text-3 m-6-0-5">'+lbl[k]+'</div><div class="d-flex wrap-wrap gap-7">'+
            grp[k].map(function(p){return '<img src="'+p.data+'" onclick="_reqViewPhoto(this)" class="w-78 h-78 fit-cover r-9 bd-1-solid-border cur-pointer"/>';}).join('')+'</div>';
        });
        if(grp.file.length)hh+='<div class="fs-11 c-text-3 m-6-0-5">'+ic('paperclip')+'الملفات</div><div class="d-flex fd-column gap-5">'+
          grp.file.map(function(p){return p.parts?'<button data-f="'+UI.attr(p.id)+'" onclick="fileOpen(\'requestPhotos\',this.getAttribute(\'data-f\'))" class="fs-12 c-brand p-6-9 bg-surface r-8 bd-none ta-right cur-pointer">'+ic('download')+esc(p.name||'ملف')+'</button>':/^data:/.test(p.data||'')?'<a href="'+UI.attr(p.data)+'" download="'+UI.attr(p.name||'file')+'" class="fs-12 c-brand p-6-9 bg-surface r-8">'+ic('download')+esc(p.name||'ملف')+'</a>':'';}).join('')+'</div>';
        box.innerHTML=hh;
      }
    }catch(e){var b2=document.getElementById('rq-photos');if(b2)b2.innerHTML='<div class="fs-11 c-bad">تعذّر تحميل الصور</div>';}
  }
}
function _reqRow(ic,l,v){return '<div class="inforow"><span class="infoico">'+ic+'</span><div class="infotxt"><div class="infolvl">'+l+'</div><div class="ws-pre-wrap infoval">'+esc(v)+'</div></div></div>';}
function _reqBtn(lbl,fn,bg,c){return '<button onclick="'+fn+'" style="flex:1;min-width:30%;padding:11px 8px;background:'+bg+';color:'+(c||'#fff')+';border:none;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">'+lbl+'</button>';}
function _reqActionsHtml(r,me,admin){
  var cur=_reqCurrentWho(r),isCur=_reqIsMe(cur,me),isReq=r.requesterId===me;
  var b=[];
  var onBehalf=admin&&!isCur?' (بالنيابة)':'';
  if(r.status==='pending'&&(isCur||admin)){
    if(isReq&&!admin)b.push('<div class="w-100p fs-12 c-text-2 bg-surface-2 r-10 p-10 ta-center">هذا طلبك، والموافقة عليه من شخص آخر</div>');
    else b.push(_reqBtn('✅ موافقة'+onBehalf,'reqAct(\'approve\')','#16A34A'));
    // طلب التجديد التلقائي: المشرف يعتمد فقط
    if(!(r.auto&&!admin)){
      b.push(_reqBtn('❓ طلب توضيح','reqAct(\'info\')','#7C3AED'));
      b.push(_reqBtn('❌ رفض','reqAct(\'reject\')','#DC2626'));
    }
  }
  if(r.status==='needs_info'&&(isReq||admin))b.push(_reqBtn('📝 إرسال التوضيح','reqAct(\'reply\')','#003B72'));
  if(r.status==='in_progress'&&(isCur||admin)){
    // مراحل المنفّذ بالترتيب: تم الاطلاع ← جارٍ التنفيذ ← تم التنفيذ
    if(r.certSubId&&r.taskId)b.push('<div class="w-100p fs-12 fw-700 c-0f766e bg-f0fdfa r-10 p-10 ta-center">'+ic('upload')+'تم رفع الطلب — بانتظار المشرف لإتمام مهمة «تجديد شهادة صحية»</div>');
    else if(r.certSubId)b.push(_reqBtn('📤 تم رفع الطلب'+onBehalf,'reqCertUploaded()','#0D9488'));
    else if(!r.seenAt)b.push(_reqBtn('👁️ تم الاطلاع'+onBehalf,'reqStage(\'seen\')','#2563EB'));
    else if(!r.workAt)b.push(_reqBtn('🔨 جارٍ التنفيذ'+onBehalf,'reqStage(\'work\')','#D97706'));
    else b.push(_reqBtn('✅ تم التنفيذ'+onBehalf,'reqAct(\'done\')','#0D9488'));
    b.push(_reqBtn('❓ طلب توضيح','reqAct(\'info\')','#7C3AED'));
  }
  if(_reqCanRoute(r)){b.push(_reqBtn('↪️ توجيه','reqRoute()','#E8EFF8','#003B72'));if(isCur||admin)b.push(_reqBtn('❌ رفض','reqAct(\'reject\')','#DC2626'));}
  if(r.status==='done'&&(_reqIsConfirmer(r,me)||admin)){
    b.push(_reqBtn(_reqIsMaint(r)?'👍 تم الإصلاح — إغلاق':'👍 تأكيد وإغلاق','reqAct(\'close\')','#16A34A'));
    b.push(_reqBtn(_reqIsMaint(r)?'↩️ لم يتم الإصلاح — إعادة فتح':'↩️ لم تُحل المشكلة — إعادة فتح','reqAct(\'reopen\')','#F2F2F7','#DC2626'));
  } else if(r.status==='done'&&r.confirmBy)b.push('<div class="w-100p fs-12 fw-700 c-0d9488 bg-f0fdfa r-10 p-10 ta-center">بانتظار تأكيد '+esc(r.confirmBy==='admin'?'الرئيس التنفيذي':_reqWhoName(r.confirmBy))+' بتمام الإصلاح</div>');
  if((r.status==='pending'||r.status==='needs_info')&&(isReq||admin))b.push(_reqBtn('إلغاء الطلب','reqAct(\'cancel\')','#F2F2F7','#636366'));
  var h='';
  if(b.length)h+='<div class="d-flex wrap-wrap gap-7 mb-10">'+b.join('')+'</div>';
  // تنبيه واتساب للمسؤول الحالي
  if(cur&&cur!=='admin'&&cur!==me&&(REQ_ST[r.status]||{}).open||(r.status==='done'&&cur!==me&&cur!=='admin')){
    h+='<a href="'+_reqWALink(r,cur)+'" target="_blank" class="d-block ta-center p-10 bg-ok-soft c-ok r-10 fs-13 fw-700 td-none mb-10">'+ic('phone')+'تذكير '+esc(_reqWhoName(cur))+' على الواتساب</a>';
  }
  if(admin){
    h+='<div class="d-flex gap-7 mb-10">';
    if((REQ_ST[r.status]||{}).open){
      // «طلب لقسم» مساره من الهيكلة، ويتغيّر من «توجيه»
      if(!r.toDept){h+=_reqBtn('🔀 تغيير المستوى','reqChangeLevel()','#E8EFF8','#003B72');
      h+=_reqBtn('👷 تغيير المنفّذ','reqChangeExecutor()','#E8EFF8','#003B72');}
    }
    h+=_reqBtn('🗑️ حذف','reqDelete()','#FEF2F2','#DC2626');
    h+='</div>';
  }
  return h;
}

// ── توجيه «طلب لقسم»: يعطيه واحد من فريقه، أو يحوّله لقسم ثاني (نفس rqPass في firestore.rules) ──
// مدير القسم: الطلب اللي عنده أو على قسمه. مشرف موظف الفرع: طلب موظفه وهو عنده. والمدير العام.
function _reqCanRoute(r){
  if(!r.toDept||r.status!=='in_progress')return false;
  if(_reqIsAdmin())return true;
  var ex=(r.executor||{}).who||'';
  if(_reqIsDeptHead())return _reqIsMe(ex)||r.toDept===_reqMyDept();
  return r.staffReq===true&&ex===_reqMe();
}
async function reqRoute(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r||!_reqCanRoute(r))return;
  var ex=(r.executor||{}).who||'',me=_reqMe(),gm=_reqIsAdmin(),hd=_reqIsDeptHead(),up=orgMyHead(),mine=_reqMyDept();
  if(hd)await orgLoadTeam();
  var opt=function(v,n){return v===ex?'':'<option value="'+UI.attr(v)+'">'+esc(n)+'</option>';};
  var team=hd?ORG.team.map(function(e){return opt(e.id,e.name);}).join(''):'',self=hd&&ex!=='head:'+mine&&ex!==me?opt('head:'+mine,'استلام الطلب'):'';
  var deps=userTypes().filter(function(t){return !hd||t.id!==mine;}).map(function(t){return opt(_reqDeptExec(t.id),t.name);}).join('');
  // مشرف فوقه مدير قسم: يرفعه له، ومدير القسم يحوّله
  if(!gm&&!hd&&up)deps='';
  showM('<div class="shtitle">↪️ توجيه الطلب #'+r.no+'</div><div class="fs-12 c-text-2 ta-center mb-12">'+esc(r.title||'')+'</div>'+
    '<label class="flbl" for="rr-w">تحويل الطلب إلى</label><select class="finp" id="rr-w"><option value="">اختيار</option>'+self+
      (team?'<optgroup label="فريقي">'+team+'</optgroup>':'')+
      (!gm&&!hd&&up?opt('head:'+up.dept,'مدير القسم ('+up.name+')'):'')+
      (deps?'<optgroup label="قسم آخر">'+deps+'</optgroup>':'')+(!gm&&!hd&&up?'':opt('admin',gm?'استلام الطلب':'الرئيس التنفيذي'))+'</select>'+
    '<label class="flbl" for="rr-n">ملاحظة (اختياري)</label><textarea class="finp" id="rr-n" rows="3"></textarea>'+
    '<div class="ui-hint mb-11">يظهر لصاحب الطلب المسؤول الحالي عنه.</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="openRequest(\''+r.id+'\')">رجوع</button><button class="fok" id="fok" onclick="reqRouteSave()">توجيه</button></div>');
}
async function reqRouteSave(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;}),who=document.getElementById('rr-w').value,note=document.getElementById('rr-n').value.trim();
  if(!r)return;if(!who){alert('الرجاء اختيار الشخص المسؤول');return;}
  var b=document.getElementById('fok');b.disabled=true;
  try{
    await _reqLoad(true);var f=_reqList.find(function(x){return x.id===r.id;});
    if(!f||!_reqCanRoute(f)||(f.executor||{}).who!==(r.executor||{}).who){alert('تم تحديث الطلب من شخص آخر، الرجاء مراجعة حالته الجديدة');if(f)openRequest(f.id);else closeM();return;}
    var now=new Date().toISOString(),nm=_reqWhoName(who),to=who==='admin'?REQ_GM:_reqWhoDept(who)||_reqMyDept();
    if(who===_reqMe())nm=_reqMeName();
    var upd={executor:{who:who,name:nm},toDept:to,seenAt:'',workAt:'',execAt:now,updatedAt:now,log:_reqLog(f,'توجيه إلى '+nm,note)};
    if(f.staffReq&&!f.fromDept){var up=orgMyHead();upd.fromDept=up?up.dept:_reqMyDept();} // عشان مدير القسم يبقى يشوفه
    await _reqUp(f,upd);Object.assign(f,upd);
    _reqAfterChange();_reqOfferWA(f,who,'✓ تم توجيه الطلب');
  }catch(e){b.disabled=false;alert('لم يُحفظ: '+(e&&e.message||''));}
}

// ── مراحل التنفيذ ومدة كل مرحلة ──
async function reqStage(stage){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  await _reqLoad(true);
  var f=_reqList.find(function(x){return x.id===r.id;});
  if(!f||f.status!=='in_progress'){alert('تم تحديث الطلب — الرجاء مراجعة حالته');openRequest(r.id);return;}
  var now=new Date().toISOString(),upd={updatedAt:now};
  var behalf=_reqIsAdmin()&&_reqCurrentWho(f)!==_reqMe()?' (بالنيابة)':'';
  if(stage==='seen'){if(f.seenAt)return openRequest(f.id);upd.seenAt=now;if(!f.execAt)upd.execAt=_reqExecAt(f);upd.log=_reqLog(f,'تم الاطلاع'+behalf,'');}
  else{if(!f.seenAt)upd.seenAt=now;upd.workAt=now;upd.log=_reqLog(f,'جارٍ التنفيذ'+behalf,'');}
  await _reqUp(f,upd);Object.assign(f,upd);
  _reqAfterChange();openRequest(f.id);
}
// وقت وصول الطلب للمنفّذ (للطلبات القديمة: آخر موافقة أو وقت الإنشاء)
function _reqExecAt(r){
  if(r.execAt)return r.execAt;
  var ch=(r.chain||[]).filter(function(c){return c.at;}).map(function(c){return c.at;}).sort();
  return ch.length?ch[ch.length-1]:(r.createdAt||'');
}
function _reqDur(a,b){
  var ms=new Date(b)-new Date(a);if(!(ms>=0))return '';
  var m=Math.round(ms/60000);if(m<1)return 'فوري';
  if(m<60)return m+' د';
  var h=Math.floor(m/60);if(h<24)return h+' س'+(m%60?' '+(m%60)+' د':'');
  var d=Math.floor(h/24);return d+' ي'+(h%24?' '+(h%24)+' س':'');
}
function _reqTimelineHtml(r){
  if(['rejected','cancelled'].indexOf(r.status)!==-1)return '';
  var st=[{n:'الإنشاء',t:r.createdAt}];
  if((r.chain||[]).length)st.push({n:'وصل للمنفّذ',t:(r.status==='pending'||r.status==='needs_info')&&!r.execAt?'':_reqExecAt(r)});
  st.push({n:'تم الاطلاع',t:r.seenAt||''},{n:'جارٍ التنفيذ',t:r.workAt||''},{n:'تم التنفيذ',t:r.doneAt||''});
  var h='<div class="d-flex wrap-wrap ai-center gap-4 bg-surface r-11 p-10 mb-10 fs-11">';
  st.forEach(function(x,i){
    if(i){var prev=st[i-1];h+='<span class="c-text-3 fs-10 ws-nowrap">'+(prev.t&&x.t?'◀ '+_reqDur(prev.t,x.t)+' ◀':'◀')+'</span>';}
    h+='<span style="padding:4px 8px;border-radius:7px;font-weight:700;white-space:nowrap;'+(x.t?'background:#ECFDF5;color:#065F46;':'background:#F2F2F7;color:#AEAEB2;')+'">'+x.n+'</span>';
  });
  if(r.doneAt)h+='<span class="ms-6 fw-800 c-0d9488 ws-nowrap">'+ic('clock')+'الإجمالي '+_reqDur(r.createdAt,r.doneAt)+'</span>';
  return h+'</div>';
}
// طلب وصل للمنفّذ ولم يُكتب عليه «تم الاطلاع»
function _reqUnseen(r,me){return r.status==='in_progress'&&!r.seenAt&&!!r.executor&&_reqIsMe(r.executor.who,me);}

// ── نافذة الإجراء (ملاحظة/تكلفة/صور) ──
function reqAct(act){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  _reqActPhotos=[];window._reqActPhotos=_reqActPhotos;
  var T={approve:'✅ موافقة',reject:'❌ رفض الطلب',info:'❓ طلب توضيح',reply:'📝 إرسال التوضيح',done:'✅ تم الإنجاز',close:'👍 تأكيد وإغلاق',reopen:'↩️ إعادة فتح',cancel:'إلغاء الطلب'};
  var needNote={reject:1,info:1,reply:1,reopen:1};
  var h='<div class="shtitle">'+T[act]+' — #'+r.no+'</div>';
  h+='<div class="fs-12 c-text-2 ta-center mb-12">'+esc(r.title||'')+'</div>';
  if(act==='done'){
    h+='<label class="flbl">التكلفة الفعلية (ريال)</label><input class="finp" id="ra-cost" type="number" min="0" inputmode="decimal" value="'+(r.actualCost||'')+'"/>';
    if(r.certSubId)h+='<label class="flbl">تاريخ الانتهاء الجديد لـ'+esc(r.certLabel||'')+' — '+esc(r.certSubName||'')+' (يُحدَّث في بيانات الموظف تلقائياً)</label><input class="finp" id="ra-cert" type="date"/>';
    if(r.licenseKey&&r.branchId){
      var f=licField(r.licenseKey);
      if(f)h+='<label class="flbl">تاريخ الانتهاء الجديد لـ'+esc(f.label)+' (يُحدَّث في التراخيص تلقائياً)</label><input class="finp" id="ra-lic" type="date"/>';
    }
  }
  h+='<label class="flbl">ملاحظة'+(needNote[act]?' (مطلوبة)':' (اختياري)')+'</label><textarea class="finp" id="ra-note" rows="3"></textarea>';
  if(act==='done'||act==='reply')h+=_reqPhotoInput('_reqActPhotos','ra-thumbs');
  h+='<div class="fbrow"><button class="fcancel" onclick="openRequest(\''+r.id+'\')">رجوع</button><button class="fok" id="fok" onclick="reqActSave(\''+act+'\')">تأكيد</button></div>';
  showM(h);
}
async function reqActSave(act){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  var note=((document.getElementById('ra-note')||{}).value||'').trim();
  if({reject:1,info:1,reply:1,reopen:1}[act]&&!note){alert('الملاحظة مطلوبة');return;}
  var btn=document.getElementById('fok');btn.disabled=true;btn.textContent='جارٍ...';
  try{
    // تأكد أن الطلب ما تغيّر من شخص آخر
    await _reqLoad(true);
    var fresh=_reqList.find(function(x){return x.id===r.id;});
    if(!fresh){alert('الطلب محذوف');closeM();renderRequests();return;}
    if(fresh.status!==r.status||(fresh.step||0)!==(r.step||0)){alert('تم تحديث الطلب من شخص آخر — الرجاء مراجعة حالته الجديدة');openRequest(r.id);return;}
    r=fresh;
    var me=_reqMe(),now=new Date().toISOString(),upd={updatedAt:now},next='',msg='';
    var behalf=_reqIsAdmin()&&_reqCurrentWho(r)!==me?' (بالنيابة)':'';
    if(act==='approve'){
      var chain=(r.chain||[]).map(function(c){return Object.assign({},c);});
      var s=r.step||0;chain[s].status='approved';chain[s].at=now;chain[s].note=note;chain[s].by=me;
      upd.chain=chain;
      if(s+1<chain.length){upd.step=s+1;upd.status='pending';next=chain[s+1].who;}
      else{upd.status='in_progress';upd.execAt=now;next=r.executor.who;}
      upd.log=_reqLog(r,'موافقة'+behalf,note);msg='✓ تمت الموافقة';
    } else if(act==='reject'){
      var ch2=(r.chain||[]).map(function(c){return Object.assign({},c);});
      var s2=r.step||0;if(r.status==='pending'&&ch2[s2]){ch2[s2].status='rejected';ch2[s2].at=now;ch2[s2].note=note;ch2[s2].by=me;}
      upd.chain=ch2;upd.status='rejected';upd.closedAt=now;upd.log=_reqLog(r,'رفض'+behalf,note);next=r.requesterId;msg='تم رفض الطلب';
    } else if(act==='info'){
      upd.status='needs_info';upd.infoFrom=r.status;upd.log=_reqLog(r,'طلب توضيح',note);next=r.requesterId;msg='✓ أُرجع الطلب لرافعه للتوضيح';
    } else if(act==='reply'){
      upd.status=r.infoFrom==='in_progress'?'in_progress':'pending';upd.log=_reqLog(r,'توضيح',note);
      next=upd.status==='pending'?((r.chain||[])[r.step||0]||{}).who:r.executor.who;msg='✓ تم إرسال التوضيح';
      if(_reqActPhotos.length)upd.photoCount=(parseInt(r.photoCount)||0)+_reqActPhotos.length;
    } else if(act==='done'){
      upd.status='done';upd.doneAt=now;upd.doneNote=note;
      if(!r.seenAt)upd.seenAt=now;if(!r.workAt)upd.workAt=r.seenAt||now;if(!r.execAt)upd.execAt=_reqExecAt(r);upd.actualCost=parseFloat((document.getElementById('ra-cost')||{}).value)||0;
      var licD=(document.getElementById('ra-lic')||{}).value||'';
      if(licD){await _reqUpdateLicense(r.branchId,r.licenseKey,licD);upd.newLicenseDate=licD;}
      var certD=(document.getElementById('ra-cert')||{}).value||'';
      if(certD&&r.certSubId&&r.certField){var cu={};cu[r.certField]=certD;await fbUp('subEmployees',r.certSubId,cu);var cs=(subs||[]).find(function(x){return x.id===r.certSubId;});if(cs)cs[r.certField]=certD;upd.newCertDate=certD;licD=licD||certD;}
      if(_reqActPhotos.length)upd.afterPhotoCount=(parseInt(r.afterPhotoCount)||0)+_reqActPhotos.length;
      upd.log=_reqLog(r,'تم التنفيذ'+behalf,note+(upd.actualCost?(note?'\n':'')+'التكلفة: '+upd.actualCost+' ر.س':'')+(licD?'\nتاريخ الرخصة الجديد: '+licD:''));
      if(!r.confirmBy){var cb2=_reqConfirmerFor(r);if(cb2)upd.confirmBy=cb2;}
      var conf=upd.confirmBy||r.confirmBy;
      next=conf&&conf!=='admin'?conf:conf==='admin'?'':r.requesterId;
      msg=conf?'✓ تم الإصلاح — بانتظار تأكيد '+(conf==='admin'?'الرئيس التنفيذي':'مشرف الفرع'):'✓ تم التنفيذ — بانتظار تأكيد صاحب الطلب';
    } else if(act==='close'){
      upd.status='closed';upd.closedAt=now;upd.log=_reqLog(r,'تأكيد وإغلاق',note);msg='✓ تم إغلاق الطلب';
    } else if(act==='reopen'){
      upd.status='in_progress';upd.doneAt='';upd.log=_reqLog(r,'إعادة فتح',note);next=r.executor.who;msg='↩️ أُعيد الطلب للمنفّذ';
    } else if(act==='cancel'){
      upd.status='cancelled';upd.closedAt=now;upd.log=_reqLog(r,'إلغاء',note);msg='تم إلغاء الطلب';
    }
    // طلب التوضيح والرد عليه يظهران كتعليق مع تنبيه للطرف الآخر (الشريط الأحمر + رقم أيقونة الطلبات)
    if((act==='info'||act==='reply')&&note){
      upd.comments=(Array.isArray(r.comments)?r.comments.slice():[]).concat([{at:now,by:me,byName:_reqMeName(),text:(act==='info'?'❓ طلب توضيح: ':'📝 توضيح: ')+note}]);
      var cu=(Array.isArray(r.cmtUnread)?r.cmtUnread.slice():[]);
      _reqCmtTargets(r,me).forEach(function(x){if(cu.indexOf(x)===-1)cu.push(x);});
      upd.cmtUnread=cu.filter(function(x){return x!==me;});upd.lastCommentAt=now;
    }
    await _reqUp(r,upd);
    if(_reqActPhotos.length)await _reqSavePhotos(r.id,_reqActPhotos,act==='done'?'after':'info');
    Object.assign(r,upd);
    _reqAfterChange();
    if(next&&next!==me&&next!=='admin')_reqOfferWA(r,next,msg);
    else{closeM();fbToast(msg,'ok');setTimeout(function(){fbToast('');},2500);}
  }catch(e){btn.disabled=false;btn.textContent='إعادة المحاولة';throw e;}
}
async function _reqUpdateLicense(branchId,key,val){
  var docs=await fbGet('branchLicenses',{fresh:true});
  var ex=(docs||[]).find(function(d){return d.branchId===branchId;});
  var upd={};upd[key]=val;
  if(ex&&ex.id)await fbUp('branchLicenses',ex.id,upd);
  else{var data={branchId:branchId};data[key]=val;await fbAdd('branchLicenses',data);}
  if(typeof loadLicenseBadge==='function')loadLicenseBadge();
}

// ── أدوات المدير على الطلب ──
function reqChangeLevel(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  var h='<div class="shtitle">'+ic('shuffle')+'تغيير مستوى الطلب #'+r.no+'</div>';
  h+='<div class="fs-11 c-text-2 mb-10 ta-center">يُعاد بناء مسار الموافقات من البداية حسب المستوى الجديد</div>';
  _reqCfg.levels.forEach(function(l){
    h+='<div onclick="reqChangeLevelSave(\''+l.id+'\')" style="cursor:pointer;padding:10px 12px;border:1.5px solid '+(l.id===r.levelId?'#003B72':'#E5E5EA')+';border-radius:10px;margin-bottom:7px;">'+
      '<div style="font-size:13px;font-weight:700;color:'+l.color+';">'+esc(l.name)+(l.id===r.levelId?' (الحالي)':'')+'</div><div class="mt-5">'+_reqLevelFlow(l)+'</div></div>';
  });
  h+='<button class="w-100p fcancel" onclick="openRequest(\''+r.id+'\')">رجوع</button>';
  showM(h);
}
async function reqChangeLevelSave(lid){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  var rt=_reqBuildRoute(lid,r.branchId,r.requesterId);
  var upd={levelId:rt.level.id,levelName:rt.level.name,chain:rt.chain,step:0,executor:rt.executor,
    status:rt.chain.length?'pending':'in_progress',updatedAt:new Date().toISOString(),
    log:_reqLog(r,'تغيير المستوى إلى '+rt.level.name,'')};
  await _reqUp(r,upd);Object.assign(r,upd);
  _reqAfterChange();openRequest(r.id);
}
function reqChangeExecutor(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  var h='<div class="shtitle">'+ic('user')+'تغيير المنفّذ — #'+r.no+'</div><label class="flbl">يصل الطلب بعد الموافقات إلى</label><select class="finp" id="rq-ex">';
  h+='<option value="admin">الرئيس التنفيذي</option>';
  (emps||[]).forEach(function(e){h+='<option value="'+e.id+'"'+(r.executor&&r.executor.who===e.id?' selected':'')+'>'+esc(e.name)+'</option>';});
  h+='</select><div class="fbrow"><button class="fcancel" onclick="openRequest(\''+r.id+'\')">رجوع</button><button class="fok" id="fok" onclick="reqChangeExecutorSave()">حفظ</button></div>';
  showM(h);
}
async function reqChangeExecutorSave(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  var who=document.getElementById('rq-ex').value;
  var upd={executor:{who:who,name:_reqWhoName(who)},updatedAt:new Date().toISOString(),log:_reqLog(r,'تغيير المنفّذ إلى '+_reqWhoName(who),'')};
  await _reqUp(r,upd);Object.assign(r,upd);
  _reqAfterChange();openRequest(r.id);
}
async function reqDelete(){
  var r=_reqList.find(function(x){return x.id===window._reqOpenId;});if(!r)return;
  if(!confirm('حذف الطلب #'+r.no+' نهائياً مع صوره؟'))return;
  try{var ph=await _reqLoadPhotos(r.id);for(var i=0;i<ph.length;i++){await fileDelParts('requestPhotos',ph[i]);await fbDel('requestPhotos',ph[i].id);}}catch(e){console.warn(e);}
  await fbDel('requests',r.id);
  _reqList=_reqList.filter(function(x){return x.id!==r.id;});
  closeM();_reqAfterChange();
}

// ══ إعدادات الطلبات (تبويب في الإعدادات) ══
function _setReqsHtml(){
  if(!_reqCfg){_reqLoadCfg().then(function(){renderSettings();});return '<div class="load-st">جارٍ التحميل...</div>';}
  setTimeout(function(){var bt=Array.prototype.find.call(document.querySelectorAll('#set-body button'),function(x){return /الطلبات/.test(x.textContent);});if(bt&&bt.scrollIntoView)bt.scrollIntoView({block:'nearest',inline:'nearest'});},30);
  var h='<div class="fs-12 c-text-2 bg-brand-tint r-10 p-10-12 mb-12 lh-1_7">'+
    'كل <b>نوع طلب</b> يتبع <b>مستوى</b>. المستوى يحدد: هل يصل الطلب <b>مباشرة</b> للمنفّذ، أو يمر على <b>موافقات</b> بالترتيب أولاً. '+
    'وإذا كان للمستوى <b>حد تكلفة</b> وتجاوزه الطلب، يُصعَّد تلقائياً إلى المستوى التالي.</div>';
  h+='<div class="sechd">'+ic('compass')+'المستويات (بالترتيب)</div>';
  _reqCfg.levels.forEach(function(l,i){
    var used=_reqCfg.types.filter(function(t){return t.level===l.id;}).map(function(t){return t.icon+' '+t.name;});
    h+='<div style="background:#fff;border-radius:12px;border:1px solid #E5E5EA;border-right:4px solid '+l.color+';padding:11px 12px;margin-bottom:8px;">';
    h+='<div class="d-flex jc-space-between ai-center gap-6"><div style="font-size:14px;font-weight:700;color:'+l.color+';">'+esc(l.name)+'</div><div class="d-flex gap-5">';
    if(i>0)h+='<button onclick="_reqMoveLevel('+i+',-1)" class="p-4-8 bg-surface-2 bd-none r-7 fs-11 cur-pointer">▲</button>';
    if(i<_reqCfg.levels.length-1)h+='<button onclick="_reqMoveLevel('+i+',1)" class="p-4-8 bg-surface-2 bd-none r-7 fs-11 cur-pointer">▼</button>';
    h+='<button onclick="_reqEditLevel(\''+l.id+'\')" class="p-4-10 bg-brand-soft c-brand bd-none r-7 fs-11 fw-700 cur-pointer">تعديل</button></div></div>';
    h+='<div class="mt-7">'+_reqLevelFlow(l)+'</div>';
    h+='<div class="fs-10 c-text-3 mt-4">'+(used.length?'الأنواع: '+esc(used.join('، ')):'لا يوجد نوع مرتبط')+'</div></div>';
  });
  h+='<button class="addbtn" onclick="_reqEditLevel(\'\')">+ إضافة مستوى</button>';
  h+='<div class="sechd">'+ic('tag')+'أنواع الطلبات</div>';
  _reqCfg.types.forEach(function(t){
    h+='<div class="sbrow"><span class="fs-18">'+esc(t.icon)+'</span><span class="sbname">'+esc(t.name)+(t.license?' <span class="fs-10 c-2563eb">(مرتبط بالتراخيص)</span>':'')+'</span>';
    h+='<select class="m-0 w-auto p-5-7 fs-11 finp" data-tid="'+esc(t.id)+'" onchange="_reqSetTypeLevel(this)">'+
      _reqCfg.levels.map(function(l){return '<option value="'+l.id+'"'+(l.id===t.level?' selected':'')+'>'+esc(l.name)+'</option>';}).join('')+'</select>';
    h+='<button onclick="_reqEditType(\''+esc(t.id)+'\')" class="p-5-9 bg-surface-2 bd-none r-7 fs-11 cur-pointer">'+ic('edit',0,1)+'</button></div>';
  });
  h+='<button class="addbtn" onclick="_reqEditType(\'\')">+ إضافة نوع</button>';
  h+='<div class="sechd">'+ic('clock')+'المدة المسموحة قبل اعتبار الطلب متأخراً (بالساعات)</div><div class="d-grid cols-repeat-3-1fr gap-8">';
  ['urgent','high','normal'].forEach(function(k){
    h+='<div><label class="flbl">'+REQ_PRI[k].n+'</label><input class="finp" type="number" min="1" id="sla-'+k+'" value="'+(_reqCfg.sla[k]||'')+'"/></div>';
  });
  h+='</div><button onclick="_reqSaveSla()" class="w-100p p-11 bg-navy c-fff bd-none r-11 fs-13 fw-700 cur-pointer">حفظ المدد</button>';
  return h;
}
function _reqWhoOptions(sel,forExec){
  // أدوار فقط (بدون أسماء أشخاص) — تُحدَّد الشخص تلقائياً حسب الفرع
  var o=[['admin','الرئيس التنفيذي'],['oversight','مدير التشغيل'],['owner','مشرف الفرع']];
  if(forExec)o.push(['requester','صاحب الطلب نفسه']);
  return o.map(function(x){return '<option value="'+esc(x[0])+'"'+(x[0]===sel?' selected':'')+'>'+esc(x[1])+'</option>';}).join('');
}
var REQ_COLORS=['#16A34A','#2563EB','#D97706','#DC2626','#7C3AED','#0D9488','#DB2777','#636366'];
function _reqEditLevel(id){
  var l=id?_reqLevel(id):null;
  window._lvlDraft=l?JSON.parse(JSON.stringify(l)):{id:'L'+Date.now().toString(36),name:'مستوى '+(_reqCfg.levels.length+1),color:REQ_COLORS[_reqCfg.levels.length%REQ_COLORS.length],steps:[],executor:'admin',maxCost:0,_new:true};
  _reqRenderLevelModal();
}
function _reqRenderLevelModal(){
  var d=window._lvlDraft;
  var h='<div class="shtitle">'+ic('compass')+(d._new?'مستوى جديد':'تعديل المستوى')+'</div>';
  h+='<label class="flbl">اسم المستوى</label><input class="finp" id="lv-name" value="'+esc(d.name)+'" oninput="window._lvlDraft.name=this.value"/>';
  h+='<label class="flbl">اللون</label><div class="d-flex gap-7 mb-11">';
  REQ_COLORS.forEach(function(c){h+='<div onclick="window._lvlDraft.color=\''+c+'\';_reqRenderLevelModal();" style="width:28px;height:28px;border-radius:50%;background:'+c+';cursor:pointer;'+(d.color===c?'outline:3px solid #1C1C1E;outline-offset:2px;':'')+'"></div>';});
  h+='</div>';
  h+='<label class="flbl">الموافقات المطلوبة بالترتيب (فارغة = يصل مباشرة)</label>';
  d.steps.forEach(function(s,i){
    h+='<div class="d-flex gap-6 ai-center mb-7"><span class="fs-12 fw-700 c-brand w-18">'+(i+1)+'</span>'+
      '<select class="m-0 flex-1 finp" onchange="window._lvlDraft.steps['+i+']=this.value">'+_reqWhoOptions(s,false)+'</select>'+
      '<button onclick="window._lvlDraft.steps.splice('+i+',1);_reqRenderLevelModal();" class="p-8-10 bg-bad-soft c-bad bd-none r-8 cur-pointer">✕</button></div>';
  });
  h+='<button class="mb-11 addbtn" onclick="window._lvlDraft.steps.push(\'admin\');_reqRenderLevelModal();">+ إضافة موافقة</button>';
  h+='<label class="flbl">بعد الموافقات يصل الطلب إلى (المنفّذ)</label><select class="finp" onchange="window._lvlDraft.executor=this.value">'+_reqWhoOptions(d.executor,true)+'</select>';
  h+='<label class="flbl">حد التكلفة (اختياري) — إذا تجاوزه الطلب يُصعَّد إلى المستوى التالي. 0 = بدون حد</label><input class="finp" type="number" min="0" value="'+(d.maxCost||0)+'" oninput="window._lvlDraft.maxCost=parseFloat(this.value)||0"/>';
  h+='<div class="bg-brand-tint r-9 p-8-10 mb-8">'+_reqLevelFlow(d)+'</div>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="_reqSaveLevel()">حفظ</button></div>';
  if(!d._new)h+='<button class="dbtn" onclick="_reqDeleteLevel()">حذف المستوى</button>';
  showM(h);
}
async function _reqSaveLevel(){
  var d=window._lvlDraft;
  if(!(d.name||'').trim()){alert('اسم المستوى مطلوب');return;}
  var isNew=!!d._new;delete d._new;
  // تنظيف الموافقات المكررة
  var seen={};d.steps=d.steps.filter(function(s){if(seen[s])return false;seen[s]=1;return true;});
  if(isNew)_reqCfg.levels.push(d);
  else _reqCfg.levels=_reqCfg.levels.map(function(l){return l.id===d.id?d:l;});
  document.getElementById('fok').disabled=true;
  await _reqSaveCfg();closeM();renderSettings();
}
async function _reqDeleteLevel(){
  var d=window._lvlDraft;
  var used=_reqCfg.types.filter(function(t){return t.level===d.id;});
  if(used.length){alert('المستوى مستخدم في: '+used.map(function(t){return t.name;}).join('، ')+'\nيجب تغيير مستوى هذه الأنواع أولاً');return;}
  if(_reqCfg.levels.length<=1){alert('يجب بقاء مستوى واحد على الأقل');return;}
  if(!confirm('حذف '+d.name+'؟ (لا تتأثر الطلبات القديمة)'))return;
  _reqCfg.levels=_reqCfg.levels.filter(function(l){return l.id!==d.id;});
  await _reqSaveCfg();closeM();renderSettings();
}
async function _reqMoveLevel(i,dir){
  var a=_reqCfg.levels,j=i+dir;if(j<0||j>=a.length)return;
  var t=a[i];a[i]=a[j];a[j]=t;
  await _reqSaveCfg();renderSettings();
}
async function _reqSetTypeLevel(el){
  var t=_reqType(el.getAttribute('data-tid'));if(!t)return;
  t.level=el.value;el.disabled=true;
  await _reqSaveCfg();renderSettings();
}
function _reqEditType(id){
  var t=id?_reqType(id):null;
  window._typeDraft=t?JSON.parse(JSON.stringify(t)):{id:'t'+Date.now().toString(36),name:'',icon:'📦',level:_reqCfg.levels[0].id,license:false,_new:true};
  var d=window._typeDraft;
  var h='<div class="shtitle">'+ic('tag')+(d._new?'نوع جديد':'تعديل النوع')+'</div>';
  h+='<div class="fgrid"><div><label class="flbl">الأيقونة</label><input class="ta-center fs-20 finp" id="ty-icon" maxlength="4" value="'+esc(d.icon)+'"/></div>';
  h+='<div><label class="flbl">الاسم</label><input class="finp" id="ty-name" value="'+esc(d.name)+'"/></div></div>';
  h+='<label class="flbl">المستوى</label><select class="finp" id="ty-level">'+_reqCfg.levels.map(function(l){return '<option value="'+l.id+'"'+(l.id===d.level?' selected':'')+'>'+esc(l.name)+' — '+esc(_reqLevelDesc(l))+'</option>';}).join('')+'</select>';
  h+='<label class="d-flex ai-center gap-8 fs-12 mb-11"><input type="checkbox" id="ty-lic"'+(d.license?' checked':'')+'/> مرتبط بتراخيص الفروع (يطلب اختيار الرخصة ويحدّث تاريخها عند الإنجاز)</label>';
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="_reqSaveType()">حفظ</button></div>';
  if(!d._new)h+='<button class="dbtn" onclick="_reqDeleteType()">حذف النوع</button>';
  showM(h);
}
async function _reqSaveType(){
  var d=window._typeDraft;
  d.name=(document.getElementById('ty-name').value||'').trim();
  d.icon=(document.getElementById('ty-icon').value||'').trim()||'📦';
  d.level=document.getElementById('ty-level').value;
  d.license=document.getElementById('ty-lic').checked;
  if(!d.name){alert('اسم النوع مطلوب');return;}
  var isNew=!!d._new;delete d._new;
  if(isNew)_reqCfg.types.push(d);else _reqCfg.types=_reqCfg.types.map(function(t){return t.id===d.id?d:t;});
  document.getElementById('fok').disabled=true;
  await _reqSaveCfg();closeM();renderSettings();
}
async function _reqDeleteType(){
  var d=window._typeDraft;
  if(_reqCfg.types.length<=1){alert('يجب بقاء نوع واحد على الأقل');return;}
  if(!confirm('حذف نوع «'+d.name+'»؟ (لا تتأثر الطلبات القديمة)'))return;
  _reqCfg.types=_reqCfg.types.filter(function(t){return t.id!==d.id;});
  await _reqSaveCfg();closeM();renderSettings();
}
async function _reqSaveSla(){
  ['urgent','high','normal'].forEach(function(k){var v=parseFloat(document.getElementById('sla-'+k).value);if(v>0)_reqCfg.sla[k]=v;});
  await _reqSaveCfg();alert('✓ تم الحفظ');renderSettings();
}

// ══ «طلباتي لمديري» لموظف الفرع (حساب الحضور، role staff) ══
// نفس سلسلة «طلب لقسم»: الطلب يروح لمشرفه (toDept='sup')، والمشرف يخلّصه أو يوجّهه لمدير القسم، ومدير القسم لقسم ثاني.
// يطلع في صفحة حضوره، ويشوف عند مين صار، ويأكد إنه خلص أو يرجّعه. requesterId = رقم موظف الفرع (subEmployees).
var _rqs={list:[],open:''};
function rqsCard(){return curUser?'':'<button class="att-leave-btn" onclick="rqsForm()">'+ic('requests')+L('طلب لمديري','Request to my manager')+'</button><div id="att-me-reqs"></div>';}
async function rqsLoad(){
  var s=curStaff,box=document.getElementById('att-me-reqs');if(!box||curUser||!s)return;
  try{_rqs.list=(await opsQuery('requests',[['requesterId','EQUAL',s.subId]])).sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');});}
  catch(e){box.innerHTML='';return;}
  if(curStaff!==s||!document.body.contains(box))return;
  box.innerHTML=_rqs.list.length?'<div class="sechd">'+L('طلباتي','My requests')+'</div>'+_rqs.list.slice(0,10).map(function(r){var st=_rqsState(r);
    return '<div class="ops-row" role="button" tabindex="0" data-id="'+UI.attr(r.id)+'" onclick="rqsOpen(this.getAttribute(\'data-id\'))"><span class="flex-1 minw-0">'+esc(r.title||'')+'<div class="fs-12 c-text-2">'+esc(st[1])+'</div></span><b style="font-size:12px;color:'+st[2]+';">'+esc(st[0])+'</b></div>';}).join(''):'';
}
// [الحالة، عند مين، اللون]
function _rqsState(r){
  var at=(r.executor&&r.executor.name)||'',w=at?L('عند: ','With: ')+at:'';
  return r.status==='in_progress'?[r.workAt?L('قيد التنفيذ','In progress'):r.seenAt?L('تم الاطلاع','Seen'):L('وصل','Sent'),w,'#2563EB']
    :r.status==='needs_info'?[L('يحتاج ردك','Needs your reply'),w,'#7C3AED']:r.status==='done'?[L('اكتمل، تأكيد','Done, please confirm'),w,'#0D9488']
    :r.status==='closed'?[L('مغلق','Closed'),'','#16A34A']:r.status==='rejected'?[L('مرفوض','Rejected'),'','#DC2626']:[L('ملغى','Cancelled'),'','#636366'];
}
function rqsForm(){
  showM('<div class="shtitle">'+L('طلب لمديري','Request to my manager')+'</div>'+
    '<label class="flbl" for="rs-t">'+L('المطلوب','What do you need?')+'</label><input class="finp" id="rs-t" maxlength="80"/>'+
    '<label class="flbl" for="rs-d">'+L('التفاصيل (اختياري)','Details (optional)')+'</label><textarea class="finp" id="rs-d" rows="4" maxlength="1000"></textarea>'+
    '<div class="ui-hint mb-11">'+L('يصل إلى مديرك، ويمكنه تحويله إلى قسم آخر. وتظهر هنا حالة الطلب.','It goes to your manager, who can pass it to another department. You can see here who has it.')+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">'+L('إلغاء','Cancel')+'</button><button class="fok" id="fok" onclick="rqsSend()">'+L('إرسال','Send')+'</button></div>');
}
async function rqsSend(){
  var s=curStaff,t=document.getElementById('rs-t').value.trim(),d=document.getElementById('rs-d').value.trim(),b=document.getElementById('fok');
  if(!t){alert(L('وصف الطلب مطلوب','Write what you need'));return;}b.disabled=true;
  try{
    var tk=await _reqTakeNo(0),ct=tk?null:await attDoc('reqConfig','counter').catch(function(){return null;}),no=tk||((ct&&+ct.n)||0)+1,now=new Date().toISOString(),sup=s.supervisorId||'';
    await fbAdd('requests',{no:no,typeId:'dept',typeName:'طلب لمديري',typeIcon:'📨',branchId:s.branchId||'',branchName:s.branchName||'',title:t,desc:d,priority:'normal',
      levelId:'dept',levelName:'طلب لمديري',chain:[],step:0,executor:{who:sup||'admin',name:sup?'مديري المباشر':'الرئيس التنفيذي'},status:'in_progress',execAt:now,curWho:sup||'admin',
      requesterId:s.subId,requesterName:s.name||'',staffReq:true,supId:sup,fromDept:'',toDept:sup?REQ_SUP:REQ_GM,links:[],photoCount:0,fileCount:0,
      createdAt:now,updatedAt:now,date:bizDate(),log:[{at:now,by:s.subId,byName:s.name||'',act:'إنشاء الطلب',note:''}]});
    if(ct)await fbUp('reqConfig','counter',{n:no}).catch(function(){});
    closeM();opsCelebrate(L('تم إرسال طلبك','Request sent'));rqsLoad();
  }catch(e){alert(L('لم يُرسل: ','Could not send: ')+(e&&e.message||''));b.disabled=false;}
}
function rqsOpen(id){
  var r=_rqs.list.find(function(x){return x.id===id;});if(!r)return;_rqs.open=id;var st=_rqsState(r),b='';
  if(r.status==='needs_info')b=UI.btn({label:L('إرسال الرد','Send reply'),onclick:"rqsAct('reply')"});
  else if(r.status==='done')b=UI.btn({label:L('تأكيد الاكتمال','Yes, it is done'),onclick:"rqsAct('close')"})+UI.btn({label:L('لم يُحل، إعادة الطلب','Not solved, reopen'),variant:'soft',onclick:"rqsAct('reopen')"});
  else if(r.status==='in_progress'&&!r.seenAt)b=UI.btn({label:L('إلغاء الطلب','Cancel request'),variant:'soft',onclick:"rqsAct('cancel')"});
  showM('<div class="shtitle">#'+esc(r.no||'')+' '+esc(r.title||'')+'</div>'+
    '<div class="card p-12 mb-12"><b style="color:'+st[2]+'">'+esc(st[0])+'</b>'+(st[1]?'<div class="fs-13 mt-4">'+esc(st[1])+'</div>':'')+(r.doneNote?'<div class="fs-13 mt-6 ws-pre-wrap">'+esc(r.doneNote)+'</div>':'')+'</div>'+
    (r.desc?'<div class="fs-13 mb-12 ws-pre-wrap">'+esc(r.desc)+'</div>':'')+
    '<div class="sechd">'+L('حالة الطلب','Where it is')+'</div>'+(r.log||[]).filter(function(l){return !/💬/.test(l.act||'');}).map(function(l){return '<div class="fs-12 p-7-10 bdr-3-solid-c6d7eb bg-surface r-6 mb-6"><b>'+esc(l.act||'')+'</b> '+esc(l.byName||'')+' <span class="c-text-3">'+esc(attRiyadhHM(l.at))+' · '+esc(String(l.at||'').slice(0,10))+'</span>'+(l.note?'<div class="mt-2 ws-pre-wrap">'+esc(l.note)+'</div>':'')+'</div>';}).join('')+
    (r.status==='needs_info'||r.status==='done'?'<label class="flbl mt-8" for="rs-n">'+(r.status==='done'?L('ملاحظة (اختياري)','Note (optional)'):L('ردك','Your reply'))+'</label><textarea class="finp" id="rs-n" rows="3" maxlength="1000"></textarea>':'')+
    (b?UI.row(b):'')+'<button class="w-100p fcancel mt-8" onclick="closeM()">'+L('إغلاق','Close')+'</button>');
}
async function rqsAct(act){
  var r=_rqs.list.find(function(x){return x.id===_rqs.open;}),s=curStaff,n=((document.getElementById('rs-n')||{}).value||'').trim();if(!r)return;
  if((act==='reply'||act==='reopen')&&!n){alert(L('الملاحظة مطلوبة','Write a note'));return;}
  var now=new Date().toISOString(),T={reply:'توضيح',close:'تأكيد وإغلاق',reopen:'إعادة فتح',cancel:'إلغاء'},ex=(r.executor||{}).who||'';
  var u={reply:{status:'in_progress',curWho:ex},reopen:{status:'in_progress',doneAt:'',curWho:ex},close:{status:'closed',closedAt:now,curWho:''},cancel:{status:'cancelled',closedAt:now,curWho:''}}[act];
  u.updatedAt=now;u.log=(r.log||[]).concat([{at:now,by:s.subId,byName:s.name||'',act:T[act],note:n}]);
  try{await fbUp('requests',r.id,u);closeM();rqsLoad();}catch(e){alert(L('لم يُحفظ: ','Could not save: ')+(e&&e.message||''));}
}
