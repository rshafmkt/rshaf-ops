// نسخة تجريبية من نظام رشف: قاعدة بيانات وهمية داخل الصفحة. ما تتصل بقاعدة النظام ولا بأي خادم.
// ?sim=1 : جوال وهمي (بصمة وموقع) للاختبار من المتصفح. بدونها تستخدم بصمة جوالك وموقعك الفعليين، وما يطلعون من الصفحة.
(function(){
window.RS_TRIAL=true;
var SIM=/[?&]sim=1/.test(location.search),KEYS='rs_trial_db',BASE='projects/demo/databases/(default)/documents',HOST='https://trial.invalid/v1/',n=0;
var ruh=function(k){return new Date(Date.now()+3*36e5+(k||0)*864e5).toISOString().slice(0,10);};
var PH='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
var mo=function(k){var d=ruh().split('-').map(Number),x=new Date(Date.UTC(d[0],d[1]-1+k,Math.min(d[2],28)));return x.toISOString().slice(0,10);}; // قبل كذا شهر
var dt=function(k,h){return new Date(Date.now()+k*864e5+(h||0)*36e5).toISOString();};
// إقفالات دخل وهمية لمربع المبيعات في الرئيسية: 430 يوماً، فرع لكل براند، أرقام ثابتة من نفس البذرة
function trIncome(){var o=[],sd=7,rnd=function(){sd=(sd*16807)%2147483647;return sd/2147483647;},BR=[['b1','فرع التجربة',5200],['b4','آرميما (تجربة)',3800],['b5','بيرك (تجربة)',1900]];
  for(var k=-430;k<=-1;k++){var d=ruh(k),wk=new Date(d+'T12:00:00Z').getUTCDay(),f=(wk===4||wk===5?1.35:1)*(1+(430+k)/430*0.12);
    BR.forEach(function(b){o.push({id:'inc_'+b[0]+'_'+d,branchId:b[0],branchName:b[1],date:d,total:Math.round(b[2]*f*(0.85+rnd()*0.3))});});}
  return o;}
function seed(){var B2={id:'b2',branchId:'b2',name:'فرع الواحة (تجربة)',region:'',targetMorning:0,targetEvening:2,weeklyTarget:2,monthlyTarget:0,startDate:'',qTargetMorning:0,qTargetEvening:1},
  B3={id:'b3',branchId:'b3',name:'فرع النخيل (تجربة)',region:'',targetMorning:1,targetEvening:1,weeklyTarget:2,monthlyTarget:0,startDate:'',qTargetMorning:1,qTargetEvening:1};
  var AV=function(id,k,b,note,ck,o){return Object.assign({id:id,date:ruh(k),time:'10:20',shift:'morning',branchId:b.branchId,branchName:b.name,supId:'e1',supName:'نورة (تجربة)',checklist:ck||[],score:0,total:0,note:note,deduct:false,photoCount:0,createdAt:dt(k)},o||{});};
  var B={id:'b1',branchId:'b1',name:'فرع التجربة',region:'',targetMorning:1,targetEvening:1,weeklyTarget:2,monthlyTarget:0,startDate:'',qTargetMorning:1,qTargetEvening:0};return {
  _v:91,adminVisits:[AV('v1',-9,B,'تنظيف زجاج الواجهة\nإضاءة المدخل ما تشتغل'),AV('v2',-6,B2,'ترتيب الثلاجة'),AV('v3',-1,B,'تنظيف زجاج الواجهة\nملصق السعر ناقص',null,{time:'16:40',shift:'evening'})],
  visits2:[{id:'w1',empId:'e1',branchId:'b2',branchIdx:1,date:ruh(),time:'morning',note:'الفرع جاهز'},{id:'w2',empId:'e2',branchId:'b2',branchIdx:-1,date:ruh(),time:'morning',note:'فحص الجودة تم'},{id:'w3',empId:'e2',branchId:'b3',branchIdx:-1,date:ruh(),time:'evening',note:''}],
  tasks:[{id:'tk1',title:'ترتيب المستودع (تجربة)',description:'',empId:'e1',createdBy:'admin',status:'pending',deadlineDays:7,importance:5,createdAt:dt(-1),date:ruh(-1),log:[],links:[]},{id:'tk2',title:'خطة إعلانات يناير (تجربة)',description:'',empId:'h1',createdBy:'admin',status:'pending_approval',deadlineDays:5,importance:0,createdAt:dt(-2),date:ruh(-2),log:[],links:[]}],dailyReports:[],badgeSeen:[],
  _pw:{'1111111111':'u_s1','2222222222':'u_s2','3333333333':'u_e1','4444444444':'u_acc','6666666666':'u_gm','55555':'u_br','7777777777':'u_h1','8888888888':'u_h2','9999999999':'u_o1','3131313131':'u_e2'},
  roles:[{id:'u_s1',role:'staff',subId:'s1',name:'هند (تجربة)',branchId:'b1',branchName:'فرع التجربة',supervisorId:'e1',start:'08:00',end:'16:00'},
    {id:'u_s2',role:'staff',subId:'s2',name:'سالم (تجربة)',branchId:'b1',branchName:'فرع التجربة',supervisorId:'e1',start:'16:00',end:'01:00'},
    {id:'u_e1',role:'supervisor',empId:'e1',inc:''},{id:'u_acc',role:'accountant',name:'محاسب (تجربة)'},{id:'u_gm',role:'super'},{id:'u_e2',role:'supervisor',empId:'e2',inc:''},{id:'u_h1',role:'supervisor',empId:'h1',inc:''},{id:'u_h2',role:'supervisor',empId:'h2',inc:''},{id:'u_o1',role:'supervisor',empId:'o1',inc:''},{id:'u_br',role:'branch',branchId:'b1',branchName:'فرع التجربة',shiftId:'am',shiftName:'الصباحي',shiftNameEn:'Morning'}],
  employees:[{id:'e1',name:'نورة (تجربة)',role:'مشرفة',supType:'branch',userType:'branch',managerId:'',authUid:'u_e1',modules:['attendance','visits','daily','tasks'],branches:[B,B2,B3],createdAt:'2026-11-20T06:00:00Z'},
    {id:'e2',name:'ريم (تجربة)',role:'مديرة جودة',supType:'quality',userType:'quality',managerId:'',authUid:'u_e2',modules:['visits','daily'],branches:[],createdAt:'2026-11-20T06:00:00Z'},
    {id:'h1',name:'ماجد (تجربة)',role:'مدير التسويق',supType:'admin',userType:'marketing',deptHead:true,opsMgr:false,managerId:'admin',authUid:'u_h1',modules:['advertisers','attendance'],createdAt:'2026-11-20T06:00:00Z'},
    {id:'h2',name:'لمى (تجربة)',role:'مصممة',supType:'admin',userType:'marketing',deptHead:false,opsMgr:false,managerId:'h1',authUid:'u_h2',modules:['advertisers'],createdAt:'2026-11-21T06:00:00Z'},
    {id:'o1',name:'بدر (تجربة)',role:'محاسب',supType:'admin',userType:'accounting',deptHead:false,opsMgr:false,managerId:'admin',authUid:'u_o1',modules:[],createdAt:'2026-11-21T06:00:00Z'}],
  appLists:[{id:'main',userTypes:[{id:'branch',name:'مشرف فروع',kind:'branch',mods:[]},{id:'quality',name:'الجودة',kind:'quality',mods:[]},{id:'marketing',name:'التسويق',kind:'admin',mods:[]},{id:'accounting',name:'المحاسبة',kind:'admin',mods:[]}],
    userRoles:[{id:'r1',name:'محاسب',mods:['income','budget','complaints'],view:['complaints']},{id:'r2',name:'متابع',mods:['tasks'],view:['tasks'],acts:['tasks:R']},{id:'r3',name:'منشئ مهام',mods:['tasks'],view:[],acts:['tasks:o','tasks:c']}]}],
  appConfig:[{id:'main',accountants:{u_acc:'محاسب (تجربة)'}}],auditLog:[],incomeShifts:trIncome(),
  subEmployees:[{id:'s1',name:'هند (تجربة)',role:'كاشير',supervisorId:'e1',att:{enabled:true,branchId:'b1',branchName:'فرع التجربة',start:'08:00',end:'16:00',off:[],uid:'u_s1'}},
    {id:'s2',name:'سالم (تجربة)',role:'باريستا',supervisorId:'e1',att:{enabled:true,branchId:'b1',branchName:'فرع التجربة',start:'16:00',end:'01:00',off:[],uid:'u_s2'},branchId:'b1',branchName:'فرع التجربة',shift:'pm',bsHist:[{d:'2000-01-01',b:'فرع تجربة 2',bid:'b2',sh:'am'},{d:ruh().slice(0,8)+'10',b:'فرع التجربة',bid:'b1',sh:'pm'}]},
    {id:'s3',name:'فهد (تجربة)',role:'كاشير',supervisorId:'e1'},{id:'s4',name:'ناصر (تجربة)',role:'سائق',supervisorId:'e1',branchId:'drivers',branchName:'السائقين',shift:''}],
  empProfiles:[{id:'s1',subId:'s1',reopen:false,vals:{},lv:{start:mo(-2),annual:21,used0:0,asOf:'',adj:[]}},{id:'s2',subId:'s2',reopen:false,vals:{}},{id:'emp_e1',subId:'emp_e1',reopen:false,vals:{},lv:{start:mo(-14),annual:21,used0:12,asOf:ruh(-30),adj:[{id:'a1',d:2,why:'رصيد باقي من النظام السابق',by:'الرئيس التنفيذي',at:ruh(-20)}]}},{id:'emp_h1',subId:'emp_h1',reopen:false,vals:{}},{id:'emp_h2',subId:'emp_h2',reopen:false,vals:{},lv:{start:mo(-8),annual:21,used0:4,asOf:ruh(-1),adj:[]}}],
  companyDocs:[{id:'d1',brandId:'rshaf',name:'وثيقة تجربة 1',number:'',expiry:ruh(20),link:'',note:''},{id:'d2',brandId:'rshaf',name:'وثيقة تجربة 2',number:'',expiry:ruh(-2),link:'',note:''},{id:'d3',brandId:'rshaf',name:'وثيقة تجربة 3',number:'',expiry:ruh(200),link:'',note:''}],
  staffDocs:[{id:'s1',who:'s1',name:'هند (تجربة)',iqama:ruh(5),contract:ruh(300)},{id:'s2',who:'s2',name:'سالم (تجربة)',iqama:'na',contract:ruh(25)}],
  opsLists:[{id:'lc',name:'قائمة التقفيل (تجربة)',active:true,steps:[{id:'a',name:'إطفاء الأجهزة',type:'ok',required:true}]},{id:'lo',name:'قائمة الافتتاح (تجربة)',active:true,steps:[{id:'a',name:'تشغيل الأجهزة',type:'ok',required:true}]}],
  opsSchedules:[{id:'sc',listId:'lc',listName:'قائمة التقفيل (تجربة)',start:'23:00',windowMin:150,days:[0,1,2,3,4,5,6],branchIds:['b1'],shiftId:'',from:ruh(-5),active:true},{id:'so',listId:'lo',listName:'قائمة الافتتاح (تجربة)',start:'08:00',windowMin:120,days:[0,1,2,3,4,5,6],branchIds:['b1'],shiftId:'',from:ruh(-5),active:true}],
  attGeo:[{id:'_cfg',radius:150,grace:30}],attDevices:[],
  attLogs:[{id:'s2_'+ruh(-1),subId:'s2',name:'سالم (تجربة)',branchId:'b1',branchName:'فرع التجربة',supervisorId:'e1',date:ruh(-1),start:'16:00',end:'01:00',in:{at:ruh(-1)+'T13:04:00.000Z',hm:'16:04',dist:12,acc:9,bio:true,lateMin:0,photoId:'old1'}}],
  attPhotos:[{id:'old1',subId:'s2',date:ruh(-1),kind:'in',data:PH,at:ruh(-1)+'T13:04:00.000Z'}]};}
var DB;try{DB=JSON.parse(localStorage.getItem(KEYS));}catch(e){}if(!DB||!DB._pw||!DB.staffDocs||DB._v!==91||DB._day!==ruh()){DB=seed();DB._day=ruh();DB.appConfig.push({id:'branchDir',branches:[],sups:[],people:DB.employees.map(function(e){return {id:e.id,name:e.name,dept:e.userType||'',head:!!e.deptHead,sup:false,mgr:e.managerId||''};})});}
var save=function(){try{localStorage.setItem(KEYS,JSON.stringify(DB));}catch(e){}};save();
window.trLog=[];window.RS_AV_FROM=/[?&]av=0/.test(location.search)?'':dt(-8); // ردود نقاط الزيارات شغّالة في التجربة. ?av=0 = مثل النظام قبل تشغيلها
var enc=function(v){return v===null||v===undefined?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):typeof v==='boolean'?{booleanValue:v}:Array.isArray(v)?{arrayValue:{values:v.map(enc)}}:v.__ts?{timestampValue:v.__ts}:{mapValue:{fields:encF(v)}};};
var encF=function(o,top){var r={};for(var k in o)if(!(top&&k==='id'))r[k]=enc(o[k]);return r;};
var dec=function(v){return 'stringValue' in v?v.stringValue:'integerValue' in v?+v.integerValue:'doubleValue' in v?v.doubleValue:'booleanValue' in v?v.booleanValue:'timestampValue' in v?{__ts:v.timestampValue}:'arrayValue' in v?(v.arrayValue.values||[]).map(dec):'mapValue' in v?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(function(e){return [e[0],dec(e[1])];})):null;};
var raw=function(v){return v&&v.__ts?v.__ts:v;},get=function(o,p){return p.replace(/`/g,'').split('.').reduce(function(a,k){return a==null?a:a[k];},o);};
var doc=function(c,o){return {name:BASE+'/'+c+'/'+o.id,fields:encF(o,true),createTime:'2026-12-01T08:00:00Z',updateTime:utOf(o)};};
// وقت آخر تعديل وهمي: يتغيّر مع المحتوى، يكفي لتجربة «واحد ثاني حفظ قبلك»
var utOf=function(o){var s=JSON.stringify(o),h=7;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return 'u'+h+'_'+s.length;};
var test=function(o,f){if(!f)return true;if(f.compositeFilter)return f.compositeFilter.filters.every(function(x){return test(o,x);});var q=f.fieldFilter,a=raw(get(o,q.field.fieldPath)),b=raw(dec(q.value));
  switch(q.op){case 'EQUAL':return a===b;case 'GREATER_THAN_OR_EQUAL':return a!=null&&a>=b;case 'GREATER_THAN':return a!=null&&a>b;case 'LESS_THAN_OR_EQUAL':return a!=null&&a<=b;case 'LESS_THAN':return a!=null&&a<b;case 'ARRAY_CONTAINS':return (a||[]).indexOf(b)>=0;case 'IN':return b.indexOf(a)>=0;}return true;};
var R=function(j,s){s=s||200;return {ok:s<400,status:s,json:async function(){return j;},text:async function(){return JSON.stringify(j);},clone:function(){return R(j,s);},headers:{get:function(){return null;}}};};
var ER=function(m,s){return R({error:{code:s||400,message:m}},s||400);};
var find=function(c,id){return (DB[c]||[]).find(function(y){return y.id===id;});};
var put=function(c,id,x,mask){var f=find(c,id);if(!f){f={id:id};(DB[c]=DB[c]||[]).push(f);}else if(!mask)Object.keys(f).forEach(function(k){if(k!=='id')delete f[k];});
  var sub={};(Array.isArray(mask)?mask:[]).forEach(function(p){var a=p.replace(/`/g,'').split('.');if(a.length===2){sub[a[0]]=1;f[a[0]]=Object.assign({},f[a[0]]||{});f[a[0]][a[1]]=(x[a[0]]||{})[a[1]];if(f[a[0]][a[1]]===undefined)delete f[a[0]][a[1]];}}); // حقل داخل حقل (fixes.n0)
  Object.keys(x).forEach(function(k){if(!sub[k])f[k]=x[k];});trLog.push('w '+c+'/'+id+' '+Object.keys(x).join(','));save();return f;};
// أهم حدود القواعد الحقيقية: الدخول بصلاحية، وصور الحضور مقفلة، وكل موظف في سجلاته
var who=function(o){var h=(o.headers||{}).Authorization||'',u=/^Bearer T:(.+)$/.exec(h);return u?find('roles',u[1]):null;};
var uidOf=function(o){var u=/^Bearer T:(.+)$/.exec((o.headers||{}).Authorization||'');return u?u[1]:'';};
// كلمة السر: مدير القسم للي تحته في قسمه بس، والمشرف لموظفين فرعه بس، والباقي للمدير العام (نفس tmLogin و ownStaff في القواعد)
var GMO=['income','att_all','circulars','budget','purchasing_mgr','calendar_edit'];
var tl=function(r,id){var h=find('employees',r.empId),e=find('employees',id);return !!h&&!!e&&h.id!==e.id&&h.deptHead===true&&h.supType==='admin'&&e.supType==='admin'&&e.userType===h.userType&&e.deptHead!==true&&e.opsMgr!==true&&
  (e.managerId===h.id||!e.managerId)&&(e.modules||[]).every(function(m){return h.modules.indexOf(m)>=0&&GMO.indexOf(m)<0;});};
var mayRole=function(r,id,x){var o=find('roles',id),mine=function(z){return z.role==='staff'&&z.supervisorId===r.empId&&(find('subEmployees',z.subId)||{}).supervisorId===r.empId;};
  if(r.role==='super')return true;if(r.role!=='supervisor'||id===r.id)return false;
  if(!x)return !!o&&(o.role==='staff'?o.supervisorId===r.empId:o.role==='supervisor'&&tl(r,o.empId));
  if(o&&o.role==='staff'&&omOk(r)&&Object.keys(x).every(function(k){return ['branchId','branchName','supervisorId'].indexOf(k)>=0;}))return (find('subEmployees',o.subId)||{}).supervisorId===Object.assign({},o,x).supervisorId;
  if(o)return o.role==='staff'&&mine(o)&&mine(Object.assign({},o,x));
  return x.role==='staff'?mine(x):x.role==='supervisor'&&x.inc===''&&tl(r,x.empId);};
// مدير التشغيل ينقل الموظفين: نفس omMove
var gr=function(r,m,l){var e=r&&r.role==='supervisor'&&find('employees',r.empId);return !!e&&(e.modules||[]).indexOf(m)>=0&&(e.acts||[]).indexOf(m+':'+l)>=0;};
var omOk=function(r){return gr(r,'employees','m');};
// المهام بالصلاحيات الثمان: نفس قواعد tasks في firestore.rules. يرجّع null لو الشرط القديم هو اللي يحكم
var tk8=function(r,id,w,x){var e=find('employees',r.empId)||{},k=find('tasks',id),me=r.empId,K=x?Object.keys(x):[],only=function(a){return K.every(function(y){return a.indexOf(y)>=0;});};if(!e.acts)return null;
  if(!w)return !id||gr(r,'tasks','R')||!!k&&(k.empId===me||k.createdBy===me||k.reviewerId===me);if(!x)return false;
  if(!k)return gr(r,'tasks','c')&&x.createdBy===me&&x.status==='pending'?!!find('employees',x.empId):null;if(k.del)return false;
  var open=['done','not_done','cancelled'].indexOf(k.status)<0,lg=(x.log||[]).length===(k.log||[]).length+1;
  if(x.del)return gr(r,'tasks','d')&&k.empId!==me&&lg&&x.status==='cancelled'&&x.del.by===me&&x.del.st===k.status;
  if('empId' in x)return gr(r,'tasks','m')&&open&&lg&&only(['empId','updatedAt','log'])&&(k.empId!==me||k.createdBy===me);
  if('title' in x)return gr(r,'tasks','e')&&open&&lg&&k.empId!==me&&only(['title','description','deadlineDays','importance','updatedAt','log']);
  if(k.empId!==me&&gr(r,'tasks','a')&&k.createdBy!==me&&k.status==='pending_approval'&&(x.status==='done'&&x.approvedBy===me||x.status==='returned'))return lg;return null;};
var smNo=function(r,id,x){var s=find('subEmployees',id);if(!x||r.role!=='supervisor')return false;var K=Object.keys(x);if('finalExitDate' in x)return true;if(!s||(s.supervisorId===r.empId&&(!('supervisorId' in x)||x.supervisorId===r.empId)))return false;
  if(!('supervisorId' in x)&&!('branchId' in x))return false;return !(omOk(r)&&!s.finalExitDate&&K.every(function(k){return ['supervisorId','supervisorName','branchId','branchName','shift','bsHist','att'].indexOf(k)>=0;})&&find('employees',x.supervisorId||s.supervisorId));};
// درجات الأقسام: نفس canMod و fsMod و sections في firestore.rules
var ROC={visits2:['visits'],exemptRequests:['visits'],dailyReports:['daily'],empEvals:['emp_rating','lab'],branchEvals:['branch_rate','lab'],housingEvals:['housing'],warehouseEvals:['warehouse'],tasks:['tasks'],teamTasks:['team_tasks'],teamTaskFiles:['team_tasks'],
  circulars:['circulars'],complaints:['complaints'],equipment:['equipment'],suppliers:['purchasing_mgr'],purchaseFiles:['purchasing_mgr'],waste:['branch_ops'],faultReports:['branch_ops'],sweetsOrders:['branch_ops'],incomeShifts:['income'],subEmployees:['employees']};
var NOW=['waRecords','waGroups','empIssues','salesTargets','salesActual','bonusData','bonusSettings','budgets','mktDaily','mktSales','invReports','policies','appLists','appConfig'];
var lvNo=function(r,c,id,w,x){if(r.role!=='supervisor')return false;var e=find('employees',r.empId)||{},M=e.modules||[],V=e.viewMods||[],ed=function(m){return M.indexOf(m)>=0&&V.indexOf(m)<0;};
  if(c==='sections')return w?!ed(id)||!e.viewMods:!!id&&M.indexOf(id)<0;if(!w)return false;if(NOW.indexOf(c)>=0)return true;
  if(c==='subEmployees'){if(x&&Object.keys(x).join()==='att'&&ed('att_all'))return false;}
  var g=ROC[c];if(!g)return false;return e.modSet&&['tasks','subEmployees','incomeShifts','teamTasks','teamTaskFiles','waste','faultReports','sweetsOrders'].indexOf(c)<0?!g.some(ed):g.some(function(m){return V.indexOf(m)>=0;})&&!g.some(ed);};
// نفس laOk في firestore.rules: يضيف إجازة للي تحته بس
var laUnder=function(r,sid){var me=find('employees',r.empId)||{};if(String(sid).indexOf('emp_')!==0)return (find('subEmployees',sid)||{}).supervisorId===r.empId;var e=find('employees',sid.slice(4));return !!e&&e.id!==me.id&&(e.managerId===me.id||(me.deptHead===true&&!e.deptHead&&e.userType===me.userType&&!e.managerId));};
var may=function(r,c,id,w,x){if(!r)return false;if(!w&&/^warehouse(Evals|Settings|EvalPDFs)$/.test(c)&&r.role==='supervisor'){var ew=find('employees',r.empId)||{};if(!ew.userType||ew.userType!==(find('appLists','main')||{}).accDept||(ew.modules||[]).indexOf('warehouse')<0)return false;}if(c==='tasks'&&r.role==='supervisor'){var k8=tk8(r,id,w,x);if(k8!==null)return k8;}if(lvNo(r,c,id,w,x))return false;
  if(w&&r.role==='supervisor'&&ROC[c]&&c!=='tasks'){var e8=find('employees',r.empId)||{},l8=!x?'d':find(c,id)?'e':'c';if(e8.acts&&ROC[c].some(function(m){return (e8.modules||[]).indexOf(m)>=0;})&&!ROC[c].some(function(m){return e8.acts.indexOf(m+':'+l8)>=0;})&&!(c==='complaints'&&l8==='e'&&(find(c,id)||{}).assigneeId===r.empId))return false;}if(w&&c==='subEmployees'&&smNo(r,id,x))return false;if(w&&c==='subTransferLog'&&r.role==='supervisor')return omOk(r);
  if(c==='empProfiles'&&r.role!=='super'){var me0=r.role==='staff'?r.subId:'emp_'+r.empId,own=!!id&&id===me0,pd=find(c,id);if(w&&x&&'lv' in x)return r.role==='supervisor'&&!own&&laUnder(r,id)&&Object.keys(x).every(function(k){return ['subId','name','lv'].indexOf(k)>=0;});if(w)return own&&!!x&&!('lv' in x)&&(!pd||pd.reopen===true||!pd.vals);
    return own||(!!id&&r.role==='supervisor'&&(/^emp_/.test(id)?tl(r,id.slice(4)):(find('subEmployees',id)||{}).supervisorId===r.empId));}
  if(c==='subEmployees'&&r.role==='staff'&&!w)return id===r.subId;if(c==='roles')return w?mayRole(r,id,x):r.role==='super'||!!id&&(id===r.id||(find('roles',id)||{}).supervisorId===r.empId);
  if(c==='auditLog')return w?!!x&&!find(c,id)&&x.uid===r.id:r.role==='super'||(find('employees',r.empId)||{}).deptHead===true;if(w&&c==='employees'&&r.role==='supervisor')return x&&'managerId' in x&&!find(c,id)?x.managerId===r.empId:tl(r,id);
  if(w&&r.role==='supervisor'&&c==='adminVisits'){var av=find(c,id);return !!av&&!!x&&av.supId===r.empId&&Object.keys(x).every(function(k){return ['fixes','fixKey','fixUpdatedAt','tasked'].indexOf(k)>=0;});}
  if(w&&r.role==='supervisor'&&c==='tasks'){var tk=find(c,id);return tk?tk.empId===r.empId&&!!x&&!('importance' in x):!!x&&/^avtask_/.test(id)&&x.empId===r.empId&&x.importance===5;}
  if(c==='attPhotos')return !w;if(c==='staffDocs'||c==='companyDocs')return r.role==='super';if(w&&r.role==='staff')return c==='attDevices'?id===r.id:c==='attLogs'?id.indexOf(r.subId+'_')===0:c==='attLeaves';if(w&&c==='attLeaves'&&r.role==='supervisor'&&!find(c,id)){var own2='emp_'+r.empId;return !!x&&x.status==='pending'&&(x.subId===own2?!('addBy' in x):x.addBy===r.empId&&laUnder(r,x.subId));}return true;};
// يغيّرها صاحبها بنفسه: نفس pcSwap في firestore.rules (كل العملية سوا، ودخول من أقل من 5 دقايق)
var fresh={};
var swapOk=function(r,b){if(!r||['supervisor','staff','accountant'].indexOf(r.role)<0||!(Date.now()-(fresh[r.id]||0)<3e5))return false;
  var J=JSON.stringify,cln=function(o){o=Object.assign({},o);delete o.id;return J(Object.keys(o).sort().map(function(k){return [k,o[k]];}));},W=b.writes.map(function(w){var s=(w.delete||w.update.name).slice(BASE.length+1).split('/'),id=s.pop();return {c:s.join('/'),id:id,del:!!w.delete,x:w.delete?null:dec({mapValue:{fields:w.update.fields||{}}}),m:((w.updateMask||{}).fieldPaths||[]).join()};});
  if(!W.some(function(w){return w.c==='roles'&&w.del&&w.id===r.id;}))return false;
  var nw=W.filter(function(w){return w.c==='roles'&&!w.del;}),dv=find('attDevices',r.id),u=nw[0]&&nw[0].id;if(nw.length!==1||u===r.id||find('roles',u)||cln(nw[0].x)!==cln(r))return false;
  var ptr=false,dev=!dv,ok=W.every(function(w){if(w.c==='roles')return !w.del||w.id===r.id;
    if(w.c==='employees')return r.role==='supervisor'&&w.id===r.empId&&w.m==='authUid'&&(ptr=w.x.authUid===u);if(w.c==='subEmployees')return r.role==='staff'&&w.id===r.subId&&w.m==='att.uid'&&(ptr=w.x.att.uid===u);
    if(w.c==='appConfig')return r.role==='accountant'&&J(Object.keys(w.x.accountants))===J([u])&&w.x.accountants[u]===find('appConfig','main').accountants[r.id]&&(ptr=true);
    if(w.c==='attDevices')return w.del?w.id===r.id:w.id===u&&!!dv&&cln(w.x)===cln(dv)&&(dev=true);return w.c==='auditLog'&&!w.del&&w.x.uid===r.id;});
  return ok&&ptr&&dev;};
var tok=function(u){return {T:'T:'+u,R:'R:'+u};};
// ?live=99: النسخة المنشورة وهمياً، عشان يتجرب شريط «فيه تحديث جديد»
var LV=/[?&]live=(\d+)/.exec(location.search);
window.fetch=async function(u,o){o=o||{};u=String(u&&u.url||u);if(u==='sw.js')return new Response("var CACHE='rshaf-shell-v"+(window.trLive||(LV?LV[1]:0))+"'");var m=(o.method||'GET').toUpperCase(),b=null;try{b=JSON.parse(o.body);}catch(e){}
  if(/signInWithPassword/.test(u)){var pw=String(b.password).replace('rshaf-pin-',''),id0=DB._pw[pw];if(!id0)return ER('INVALID_LOGIN_CREDENTIALS');fresh[id0]=Date.now();return R({idToken:tok(id0).T,refreshToken:tok(id0).R,expiresIn:'3600',localId:id0});}
  if(/accounts:signUp/.test(u)){var np=String(b.password).replace('rshaf-pin-','');if(DB._pw[np])return ER('EMAIL_EXISTS');var nu='u_n'+Date.now()+(++n);DB._pw[np]=nu;save();return R({idToken:tok(nu).T,refreshToken:tok(nu).R,expiresIn:'3600',localId:nu});}
  if(/\/sts/.test(u)){if(window.trOffline)throw new Error('net');var rt=/refresh_token=([^&]+)/.exec(o.body),id2=rt&&decodeURIComponent(rt[1]).slice(2);trLog.push('sts '+id2);return R({id_token:tok(id2).T,refresh_token:tok(id2).R,expires_in:'3600',user_id:id2});}
  if(u.indexOf(HOST)!==0)return R({},404);
  var me=who(o),no=function(){return ER('Missing or insufficient permissions.',403);};
  var p=decodeURIComponent(u.slice((HOST+BASE).length).split('?')[0]);
  if(/:runQuery$/.test(p)){if(!me)return no();var q=b.structuredQuery,c=q.from[0].collectionId;if(!may(me,c,'',false))return no();var L=(DB[c]||[]).filter(function(x){return test(x,q.where);});if(c==='tasks'&&L.some(function(x){return !may(me,c,x.id,false);}))return no();
    [].concat(q.orderBy||[]).reverse().forEach(function(s){var k=s.field.fieldPath,d=s.direction==='DESCENDING'?-1:1;L=L.slice().sort(function(a,z){return (raw(get(a,k))>raw(get(z,k))?1:-1)*d;});});if(q.limit)L=L.slice(0,q.limit);trLog.push('q '+c+' '+Math.max(1,L.length));var rt0=new Date().toISOString();return R(L.length?L.map(function(x){return {document:doc(c,x),readTime:rt0};}):[{readTime:rt0}]);}
  if(/:runAggregationQuery$/.test(p)){if(!me)return no();var aq=b.structuredAggregationQuery.structuredQuery,ac=aq.from[0].collectionId;if(!may(me,ac,'',false))return no();trLog.push('n '+ac+' 1');return R([{result:{aggregateFields:{n:{integerValue:String((DB[ac]||[]).filter(function(x){return test(x,aq.where);}).length)}}},readTime:new Date().toISOString()}]);}
  if(/:batchGet$/.test(p)){if(!me||b.documents.some(function(x){var s=x.slice(BASE.length+1).split('/'),id=s.pop();return !may(me,s.join('/'),id,false);}))return no();return R(b.documents.map(function(x){var s=x.slice(BASE.length+1).split('/'),id=s.pop(),c=s.join('/'),f=find(c,id);return f?{found:doc(c,f)}:{missing:x};}));}
  if(/:commit$/.test(p)){var now=new Date().toISOString(),bad=b.writes.some(function(w){var s=(w.delete||w.update.name).slice(BASE.length+1).split('/'),id=s.pop();return !may(me,s.join('/'),id,true,w.delete?null:dec({mapValue:{fields:w.update.fields||{}}}));});if(bad&&!swapOk(me,b))return no();
    if(b.writes.some(function(w){var e=(w.currentDocument||{}).exists,s=(w.delete||w.update.name).slice(BASE.length+1).split('/'),id=s.pop();return e!==undefined&&e!==!!find(s.join('/'),id);}))return ER('FAILED_PRECONDITION',400);
    if(b.writes.some(function(w){var ut=(w.currentDocument||{}).updateTime;if(!ut)return false;var s=w.update.name.slice(BASE.length+1).split('/'),id=s.pop(),f=find(s.join('/'),id);return !f||utOf(f)!==ut;}))return ER('the stored version does not match the required base version',400);
    b.writes.forEach(function(w){var s=(w.delete||w.update.name).slice(BASE.length+1).split('/'),id=s.pop(),c=s.join('/');if(w.delete){DB[c]=(DB[c]||[]).filter(function(y){return y.id!==id;});save();return;}
      var x=dec({mapValue:{fields:w.update.fields||{}}});(w.updateTransforms||[]).forEach(function(t){x[t.fieldPath]={__ts:now};});put(c,id,x,w.updateMask?w.updateMask.fieldPaths:false);});return R({writeResults:b.writes.map(function(){return {updateTime:now};}),commitTime:now});}
  var s=p.replace(/^\//,'').split('/');
  if(s.length%2){var c1=s.join('/');if(m==='POST'){var id1=(/documentId=([^&]+)/.exec(u)||[])[1];id1=id1?decodeURIComponent(id1):'n'+Date.now()+(++n);if(find(c1,id1))return ER('Document already exists',409);if(!may(me,c1,id1,true,dec({mapValue:{fields:b.fields}})))return no();return R(doc(c1,put(c1,id1,dec({mapValue:{fields:b.fields}}))));}if(!may(me,c1,'',false)||c1==='tasks'&&(DB.tasks||[]).some(function(x){return !may(me,c1,x.id,false);}))return no();trLog.push('l '+c1+' '+(DB[c1]||[]).length);return R({documents:(DB[c1]||[]).map(function(x){return doc(c1,x);})});}
  var id=s.pop(),c2=s.join('/');
  if(c2==='roles'&&m==='GET'&&id===uidOf(o)&&!me)return ER('not found',404);
  if(!may(me,c2,id,m!=='GET',b&&b.fields?dec({mapValue:{fields:b.fields}}):null))return no();
  if(m==='PATCH')return R(doc(c2,put(c2,id,dec({mapValue:{fields:b.fields}}),true)));
  if(m==='DELETE'){DB[c2]=(DB[c2]||[]).filter(function(y){return y.id!==id;});save();return R({});}
  var f=find(c2,id);return f?R(doc(c2,f)):ER('not found',404);};
window.RS_FB=HOST+BASE;window.RS_KEY='k';window.RS_IDT_URL='https://trial.invalid/idt/';window.RS_STS_URL='https://trial.invalid/sts';

// ── جوال وهمي للاختبار (?sim=1) ──
if(SIM){
  window.trSim={bio:'ok',prf:'both',pos:[26.1,43.9],calls:[]};
  var hm=async function(id,salt){var k=await crypto.subtle.importKey('raw',new TextEncoder().encode('dev:'+id),{name:'HMAC',hash:'SHA-256'},false,['sign']);return crypto.subtle.sign('HMAC',k,salt);};
  var b64=function(x){return btoa(String.fromCharCode.apply(null,new Uint8Array(x)));};
  var held=function(){try{return JSON.parse(localStorage.getItem('rs_trial_dev')||'[]');}catch(e){return [];}};
  var deny=function(){var e=new Error('denied');e.name='NotAllowedError';return e;};
  var cred=function(rid,prf){return {type:'public-key',rawId:rid,getClientExtensionResults:function(){return prf?{prf:prf}:{};}};};
  var api={
    create:async function(o){o=o.publicKey;trSim.calls.push('create');if(trSim.bio!=='ok')throw deny();
      var un=b64(o.user.id),rid=crypto.getRandomValues(new Uint8Array(16)).buffer,h=held().filter(function(x){return x.u!==un;});h.push({u:un,id:b64(rid)});localStorage.setItem('rs_trial_dev',JSON.stringify(h)); // نفس رقم المستخدم يستبدل المفتاح، زي الجوال الحقيقي
      var e=o.extensions&&o.extensions.prf;if(!e)return cred(rid);if(trSim.prf==='none')return cred(rid);
      return cred(rid,trSim.prf==='late'?{enabled:true}:{enabled:true,results:{first:await hm(b64(rid),e.eval.first)}});},
    get:async function(o){o=o.publicKey;trSim.calls.push('get');var id=b64(o.allowCredentials[0].id);if(trSim.bio!=='ok'||!held().some(function(x){return x.id===id;}))throw deny();
      var e=o.extensions&&o.extensions.prf;return cred(o.allowCredentials[0].id,e&&trSim.prf!=='none'?{results:{first:await hm(id,e.eval.first)}}:null);}};
  try{Object.defineProperty(navigator,'credentials',{value:api,configurable:true});}catch(e){}
  window.PublicKeyCredential={isUserVerifyingPlatformAuthenticatorAvailable:async function(){return true;}};
  try{Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:function(ok){ok({coords:{latitude:trSim.pos[0],longitude:trSim.pos[1],accuracy:10}});}},configurable:true});}catch(e){}
  if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=function(){trSim.calls.push('CAMERA');return Promise.reject(new Error('camera'));};
}

// ── شريط التجربة ──
var say=window.trSay=function(t){var d=document.getElementById('tr-say');if(!d)return;d.textContent=t;d.style.display='block';clearTimeout(say.t);say.t=setTimeout(function(){d.style.display='none';},6000);};
var geo=function(lat,lng){put('attGeo','b1',{lat:lat,lng:lng,name:'فرع التجربة'});};
window.trAct=function(k){
  var uid=window._auth&&_auth.uid;
  if(k==='here'||k==='far')return navigator.geolocation.getCurrentPosition(function(p){geo(p.coords.latitude+(k==='far'?.02:0),p.coords.longitude);say(k==='far'?'أصبح الفرع على بُعد 2 كم تقريباً. جرّبوا التسجيل الآن، ويجب أن يُرفض.':'موقعكم الآن هو موقع الفرع.');},function(){say('الرجاء السماح بالوصول إلى الموقع أولاً.');},{enableHighAccuracy:true,timeout:20000});
  if(k==='night'){window.RS_NOW=window.RS_NOW?'':ruh()+'T00:30:00+03:00';say(window.RS_NOW?'الوقت الآن 12:30 بعد منتصف الليل. ادخلوا بحساب الشفت الليلي وسجّلوا الانصراف، أو بحساب الفرع وافتحوا قائمة الإقفال.':'عاد الوقت الفعلي.');if(window.curStaff)attMeInit();if(window.curBranch)opsBranchInit();return;}
  if(k==='other'){if(!uid||!find('attDevices',uid)){say('سجّلوا الحضور أولاً، ثم جرّبوا جوالاً آخر.');return;}find('attDevices',uid).credId='b3RoZXItcGhvbmUtY3JlZA';save();say('أصبح الحساب مرتبطاً بجوال آخر. جرّبوا التسجيل من هذا الجوال، ويجب أن يُرفض.');return;}
  if(k==='pass'){var pin='9'+String(Math.floor(1e8+Math.random()*9e8)),old=DB._pw['1111111111']||DB._last,r=find('roles',old);if(!r){say('الرجاء البدء من جديد أولاً.');return;}
    var nu='u_s1_'+Date.now();var cp=Object.assign({},r);delete cp.id;put('roles',nu,cp);DB.roles=DB.roles.filter(function(x){return x.id!==old;});Object.keys(DB._pw).forEach(function(x){if(DB._pw[x]===old)delete DB._pw[x];});DB._pw[pin]=nu;DB._last=nu;save();say('تغيّرت كلمة سر هند إلى '+pin+'. اخرجوا وجرّبوا الدخول بالبصمة، ويجب أن يُرفض.');window.trPin=pin;return;}
  if(k==='reset'){['rs_trial_db','rs_trial_dev','rs_bio_trial'].forEach(function(x){localStorage.removeItem(x);});location.reload();}
};
window.trDB=function(){return DB;};
// ?who=gm&open=notes : يفتح شاشة جاهزة بحساب وهمي للتصوير. الشاشات من جدول ثابت، وما ينفّذ شي من الرابط.
var acSim=function(ids,plus){var e=DB.employees.find(function(x){return x.id===curUser.id;}),a=[];(DB.appLists[0].userRoles||[]).forEach(function(r){if(ids.indexOf(r.id)>=0)a=a.concat(r.acts||[]);});a=a.concat(plus||[]).filter(function(x,i,z){return z.indexOf(x)===i;});var u={roleIds:ids,modules:['tasks'],viewMods:[],acts:a,modSet:true};Object.assign(e,u);Object.assign(curUser,u);_tasksLoaded=false;fbInvalidate('tasks');renderSupHome();};
var omSim=function(){DB.employees.forEach(function(e){e.opsMgr=e.id==='e1';if(e.id==='e1'){e.modules=e.modules.concat('employees');e.acts=['tasks:o','visits:o','visits:c','visits:e','daily:o','daily:c','employees:o','employees:e','employees:R','employees:m','employees:x'];e.modSet=true;e.viewMods=[];curUser.modules=e.modules;curUser.acts=e.acts;curUser.modSet=true;curUser.viewMods=[];}});emps.forEach(function(e){e.opsMgr=e.id==='e1';});curUser.opsMgr=true;};
var WHO={gm:'u_gm',sup:'u_e1',q:'u_e2',head:'u_h1',emp:'u_h2',staff:'u_s1'},OPEN={
  notes:function(){UX_go('visit_notes');go('pg-supnotes');initSupNotesPage();},supnotes:function(){supModById('visit_notes');},org:function(){modClick('org','','');},ux:function(){uxOpen();},
  uxedit:function(){uxOpen();uxEdit('complaints');},dept:function(){modClick('org','','');setTimeout(function(){orgDeptEdit('');},500);},audit:function(){modClick('audit','','');},subs:function(){openSettings('subs',true);},
  daily:function(){supModById('daily');openNewSupReportMod();setTimeout(function(){loadSupDailyContent();},300);},mysubs:function(){supModById('employees');},roles:function(){modClick('org','','');},role:function(){modClick('org','','');setTimeout(function(){rlEdit('r1');},700);},rolenew:function(){modClick('org','','');setTimeout(function(){rlEdit('','محاسب');},700);},secnew:function(){modClick('org','','');setTimeout(secNew,700);},tasks8:function(){acSim(['r2']);supModById('tasks');setTimeout(function(){tkTab('all');},600);},tasksc:function(){acSim(['r3']);supModById('tasks');setTimeout(openAddTaskModal,600);},tasksall:function(){acSim(['r2','r3'],['tasks:e','tasks:m','tasks:a','tasks:d','tasks:x']);supModById('tasks');setTimeout(function(){tkTab('all');},600);},trash:function(){var x=DB.tasks[0];x.del={at:dt(0),by:'e1',byName:'نورة (تجربة)',st:'pending'};x.status='cancelled';modClick('tasks','','');setTimeout(function(){tkTab('trash');},700);},role2:function(){modClick('org','','');setTimeout(function(){rlEdit('r3');RL.open={tasks:true};rlDraw();},700);},rolepeople:function(){modClick('org','','');setTimeout(function(){rlEdit('r2');RL.on.h1=true;rlDraw();setTimeout(function(){document.getElementById('rl-s').scrollIntoView();},200);},700);},empform:function(){openSettings('sups');curEmp='h1';openEditEmp();},
  omall:function(){omSim();supModById('employees');omTab('1');},ommove:function(){omSim();supModById('employees');omTab('1');omMove('s2');},exitreq:function(){omSim();supModById('leaves');setTimeout(fxForm,600);},exits:function(){var s=DB.subEmployees[1];s.finalExitDate=opsAddDays(bizDate(),3);s.finalExitNote='استقالة (تجربة)';fbInvalidate();fbGet('subEmployees').then(function(l){subs=l;_lvTab='exits';initLeavesAdmin();});},pass:function(){pcOpen('self');},bal:function(){_att.tab='bal';modClick('attendance','','');},balone:function(){_att.tab='bal';modClick('attendance','','');setTimeout(function(){lbShow('emp_e1');},900);},lvask:function(){attLeaveForm();var t=opsNow().date;document.getElementById('lv-to').value=opsAddDays(t,9);attLvBalShow();},lvreq:function(){_att.tab='leaves';modClick('attendance','','');},myatt:function(){openMyAtt();},mbal:function(){_att.tab='bal';supModById('attendance');},mbaledit:function(){_att.tab='bal';supModById('attendance');setTimeout(async function(){LB.id='emp_h2';await lbSave(_lbS('emp_h2'),'تجربة',function(v){v.annual=30;return v;});await lbSave(_lbS('emp_h2'),'تجربة',function(v){v.adj=(v.adj||[]).concat([lbStamp({d:2,why:'بدل يوم إجازة رسمية'})]);return v;});lbRows();lbShow('emp_h2');},1200);},lvadd:function(){_att.tab='leaves';supModById('attendance');setTimeout(function(){laForm('emp_h2');document.getElementById('la-f').value=opsAddDays(opsNow().date,-6);document.getElementById('la-t').value=opsAddDays(opsNow().date,-3);document.getElementById('la-w').value='إجازة سنوية';DB.empProfiles.forEach(function(x){if(x.id==='emp_h2')x.lv.asOf=opsAddDays(opsNow().date,-30);});laCheck();},900);},lvlist:function(){_att.tab='leaves';supModById('attendance');setTimeout(function(){laForm('emp_h2');laSave();},900);}};
function UX_go(id){if(window.UX)UX.next=id;}
var qw=new URLSearchParams(location.search),q0=WHO[qw.get('who')],q1=OPEN[qw.get('open')];
if(q0)window.addEventListener('load',function(){setTimeout(async function(){p=Object.keys(DB._pw).find(function(x){return DB._pw[x]===q0;})||'';upd();await doLogin();setTimeout(function(){if(q1)q1();},900);},300);});
window.trPw=function(x){if(window._auth&&_auth.uid)doLogout();p=x;upd();say('تمت كتابة كلمة السر. اضغطوا «دخول».');};
if(SIM){window.alert=function(t){trLog.push('alert '+t);say(t);};window.confirm=function(t){trLog.push('confirm '+t);return true;};}
})();
