// ══════════════════════════════════════════════════════════
// الحضور اليومي (بديل «بصمتك»)
// ══════════════════════════════════════════════════════════
// الموظف يسجّل حضوره وانصرافه من جواله هو:
//   1) قفل الجوال نفسه (بصمة الإصبع أو اللي مفعّله صاحبه) عن طريق WebAuthn، والجوال يرتبط بالموظف أول مرة
//   2) الموقع لازم يكون داخل نطاق الفرع
//   ما فيه أي تصوير (قرار 28 ديسمبر 2026: الموظفات منتقبات). بصمة الإصبع تكفي، أو رمز قفل الجوال لو ما فيه بصمة إصبع.
// المجموعات:
//   subEmployees/{id}.att = {enabled, branchId, branchName, start:'HH:MM', end:'HH:MM', off:[0..6], uid}
//   roles/{uid}  = {role:'staff', subId, name, branchId, branchName, supervisorId, start, end}
//   attGeo/{branchId} = {lat, lng, name}، وattGeo/_cfg = {radius, grace}
//   attDevices/{uid} = {credId, at}
//   attLogs/{subId_date} = {subId, name, branchId, branchName, supervisorId, date, start, end, in:{...}, out:{...}}
//   attPhotos/{id} = صور حضور قديمة قبل v70. النظام ما عاد يضيف لها ولا يعرضها
//   employees/{id}.att = نفس إعدادات subEmployees.att لحسابات النظام (تسويق، محاسب، مشرفين...): تسجّل من نفس حسابها، ورقمها في السجلات emp_{id}
//     الحضور شغّال لكل حساب من أول دخول، إلا لو enabled===false. بدون وقت دوام: يتسجّل الحضور بس، وما ينحسب تأخير ولا غياب.
//   attGeo/{loc_*} = موقع إضافي مو فرع (مكتب) {lat, lng, name, place:true}
//   attLeaves/{id} = {subId, name, supervisorId, branchName, type, from, to, days, note, status:'pending'|'hr'|'approved'|'rejected', at, by, decidedAt, headBy, headAt, addBy, addByName (مديره أضافها، js/leavebal.js)}
//   الموافقة تضيف الإجازة في subEmployees.leaves (نفس نظام الإجازات الحالي)
// المدير العام يشوف الكل، ومشرف الفرع يشوف موظفين فروعه ويضبط إعداداتهم.
// مدير القسم (أو أي مدير مباشر، js/org.js): حسابات موظفينه هو: مكان الدوام والوقت وأيام الإجازة، حضورهم، فك ربط الجوال، وطلبات إجازتهم توصله ويقرر فيها.
//   ما يضبط دوامه ولا يوافق على إجازته هو. الحدود نفسها في firestore.rules (orgEmp و orgSub).
// قسم «دوام كل الموظفين» (att_all: الموارد البشرية): يشوف حضور الكل ويضبط مكان الدوام والساعات وأيام الإجازة الأسبوعية.
// بدون كلمات السر ولا ربط الجوال ولا اعتماد طلبات الإجازة، وما يضبط دوامه هو.

var ATT_DEF={radius:150,grace:10};
var _att={tab:'today',date:'',month:'',cfg:null,geo:{},logs:{}};
var curStaff=null;

// الوقت بتوقيت الرياض HH:MM من تاريخ ISO
function attRiyadhHM(iso){var t=Date.parse(iso||'');return isNaN(t)?'':new Date(t+3*36e5).toISOString().slice(11,16);}
function attNowIso(){return window.RS_NOW?new Date(window.RS_NOW).toISOString():new Date().toISOString();}
async function attDoc(col,id){var d=await attRaw(col,id);return d?_fbDoc(d):null;}
// المستند الخام من Firestore بدون parseDoc
async function attRaw(col,id){
  // batchGet بدل GET: السجل اللي ما انكتب لسه يرجع «missing» بدل خطأ 404 في الكونسول. نفس صلاحية القراءة.
  var d=await _fbFetch(FB+':batchGet?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({documents:[FB.slice(FB.indexOf('/v1/')+4)+'/'+col+'/'+id]})});
  d=(Array.isArray(d)?d:[d]).find(function(x){return x&&x.found;});return d?d.found:null;
}
function attDist(a,b,c,d){var R=6371000,r=Math.PI/180,x=(c-a)*r,y=(d-b)*r,h=Math.sin(x/2)*Math.sin(x/2)+Math.cos(a*r)*Math.cos(c*r)*Math.sin(y/2)*Math.sin(y/2);return Math.round(2*R*Math.asin(Math.sqrt(h)));}
function attB64(buf){var s='',b=new Uint8Array(buf);for(var i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function attUnB64(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var bin=atob(s),b=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return b.buffer;}
function attRand(n){var b=new Uint8Array(n||32);crypto.getRandomValues(b);return b;}
function attIsWork(sub,date){var a=sub.att||{};return (a.off||[]).map(Number).indexOf(opsDow(date))<0;}

// ══ صفحة المدير / مدير القسم ══
// حسابات النظام (الأقسام والمشرفين) كأنها موظفين في شاشات الحضور (المدير العام بس يشوفها ويضبطها)
function attEmpAsSub(e){return {id:'emp_'+e.id,emp:e,name:e.name||'',supervisorId:'',leaves:e.leaves,leaveStart:e.leaveStart,leaveEnd:e.leaveEnd,att:Object.assign({},e.att||{},{uid:e.authUid||''})};}
function attFind(id){
  if(String(id).indexOf('emp_')===0){var e=(emps||[]).concat(ORG.team).find(function(x){return 'emp_'+x.id===id;});return e?attEmpAsSub(e):null;}
  return (subs||[]).find(function(x){return x.id===id;})||null;
}
// بطاقة «دوام موظفيني» في رئيسية القسم الإداري والجودة: تطلع بس للي تحته أحد. مشرف الفرع عنده «الحضور والإجازات» من الأصل.
function attTeamCard(){return '<div class="mcard" id="att-team-card" style="display:none" onclick="supModById(\'attendance\')"><div class="mico">'+modIco('attendance','🖐️')+'</div><div class="mname">دوام الموظفين وإجازاتهم</div></div>';}
async function attTeamCardShow(){
  if(curRole!=='supervisor'||!curUser||!document.getElementById('att-team-card'))return;
  var l=await orgLoadTeam(),c=document.getElementById('att-team-card');if(c)c.style.display=l.length?'':'none';
}
// الفروع + المواقع الإضافية (المكتب). القسم الإداري ما يقرا بطاقات المشرفين، ففروعه من دليل الفروع.
function attPlaces(){return (_isAdmUser()&&!attAll()?_reqAllBranches():opsAllBranches()).concat(Object.keys(_att.geo||{}).filter(function(k){return _att.geo[k].place===true;}).map(function(k){return {id:k,name:_att.geo[k].name||'موقع'};}));}
// صاحب الحساب: يفتح شاشة تسجيل الحضور من نفس حسابه
function attMine(){return curRole==='supervisor'&&!!curUser&&(curUser.att||{}).enabled!==false;}
// الحضور شغّال له؟ حساب النظام: شغّال للي عنده رمز دخول إلا لو انوقف. موظف الفرع: لازم يتفعّل له.
function attOn(s){var a=s.att||{};return s.emp?a.enabled===true||(a.enabled!==false&&!!a.uid):!!a.enabled;}
function attMineCard(){return attMine()?'<div class="mcard" onclick="openMyAtt()"><div class="mico">'+modIco('attendance','🖐️')+'</div><div class="mname">حضوري</div></div>':'';}
function openMyAtt(){
  if(!attMine())return;var a=curUser.att||{};
  curStaff={subId:'emp_'+curUser.id,name:curUser.name||'',branchId:a.branchId||'',branchName:a.branchName||'',supervisorId:'',start:a.start||'',end:a.end||''};
  go('pg-att-me');attMeInit();
}
function closeMyAtt(){curStaff=null;go('pg-sup');}
function attAll(){return curRole==='supervisor'&&!!curUser&&(curUser.modules||[]).indexOf('att_all')>=0;}
// موظفه المباشر (أو المدير العام): كلمة السر وفك ربط الجوال. حساب القسم: مديره حسب الهيكلة
function attDirect(s){return curRole==='super'||(!!s&&!!curUser&&(s.emp?orgUnder(s.emp):s.supervisorId===curUser.id));}
// ── مين يعتمد الإجازة (appConfig/orgLeave.mode، يغيّره المدير العام من «الهيكلة»، ونفسه lvHr في firestore.rules) ──
//   'gm' (الأصل): حسابات الأقسام والمشرفين عند المدير العام، وموظف الفرع عند مشرفه.
//   'hr': المدير يوافق أول (status = 'hr')، وبعده الموارد البشرية (قسم «دوام كل الموظفين») توافق نهائي وتنضاف الإجازة.
//   المدير العام يقرر في أي طلب في الحالتين. واللي ما فوقه مدير، وإجازة الموارد البشرية نفسها، عند المدير العام.
//   وفي 'hr' استثناءين يروحون للرئيس التنفيذي (قرار الإدارة 1 يناير 2027): إجازة تتعارض مع إجازة مرفوعة قبلها (attClash)، والخروج النهائي (js/finalexit.js).
async function attLvLoad(){try{_att.lvMode=((await attDoc('appConfig','orgLeave'))||{}).mode==='hr'?'hr':'gm';}catch(e){_att.lvMode=_att.lvMode||'gm';}return _att.lvMode;}
// الإجازات اللي سبقت هذا الطلب وتتداخل معه: موظف الفرع مع باقي موظفين الفروع (نفس قاعدة _lvConflicts)، والإداري مع قسمه.
// open: الطلبات. اللي ينتظر يحجز لو ارتفع قبله، والمعتمد من البطاقات (تنكتب مع القرار، ولو انلغت الإجازة تنشال منها). people: البطاقات لو غير المحمّلة.
// إجازة راحت وسجّلها مديره بعدين ما فيها تعارض ينقرر.
function attClash(x,open,people){
  if(!x||!x.from||!x.to||(x.addBy&&x.to<String(x.at||'').slice(0,10)))return [];
  var EM=people||emps||[],adm=String(x.subId).indexOf('emp_')===0,me=adm?EM.concat(ORG.team).find(function(e){return 'emp_'+e.id===x.subId;}):null,dep=me?_ciDeptOf(me):'',out=[],
    add=function(id,n,a,b,w){if(a<=x.to&&b>=x.from&&!out.some(function(o){return o.id===id&&o.start===a;}))out.push({id:id,name:n,start:a,end:b,wait:w});},
    same=function(id){if(!adm)return id.indexOf('emp_')!==0;if(id===x.subId)return true;var e=EM.find(function(y){return 'emp_'+y.id===id;});return !!(e&&dep&&_ciDeptOf(e)===dep);};
  (adm?EM.filter(function(e){return !e.deleted&&same('emp_'+e.id);}).map(function(e){return ['emp_'+e.id,e];}):(subs||[]).map(function(s){return [s.id,s];})).forEach(function(p){
    subLeaves(p[1]).forEach(function(l){add(p[0],p[1].name||'',l.start,l.end,false);});});
  (open||_att.lvAll||_att.leaves||[]).forEach(function(y){
    if(y.id!==x.id&&(y.status==='pending'||y.status==='hr')&&String(y.at||'')<String(x.at||'')&&same(String(y.subId)))add(y.subId,y.name||'',y.from,y.to,true);});
  return out;
}
// تعارض يغيّر المسار: في مسار الموارد البشرية بس
function attLvGm(x,open,people){return _att.lvMode==='hr'&&(x.status==='pending'||x.status==='hr')&&attClash(x,open,people).length>0;}
// أقدر أقرر في هذا الطلب الحين؟ '' لا، 'head' موافقة أولى، 'final' نهائية
function attCanLeave(x){
  var s=attFind(x.subId),st=x.status;if(st!=='pending'&&st!=='hr')return '';
  if(curRole==='super')return 'final';if(!s||attIsSelf(s))return '';
  if(_att.lvMode!=='hr')return st==='pending'&&!s.emp&&s.supervisorId===curUser.id?'final':'';
  if(attLvGm(x))return '';
  if(st==='hr')return attAll()&&!acRo('att_all')?'final':'';
  return (s.emp?orgUnder(s.emp):orgUnderSub(s))?'head':'';
}
function attLvAt(x){return attLvGm(x)?'تتعارض مع إجازة أخرى، والقرار لدى الرئيس التنفيذي':x.status==='hr'?'وافق المدير، والقرار النهائي لدى الموارد البشرية':_att.lvMode==='hr'?'لدى المدير المباشر، ثم الموارد البشرية':String(x.subId).indexOf('emp_')===0?'القرار لدى الرئيس التنفيذي':'القرار لدى المشرف أو الرئيس التنفيذي';}
function attIsSelf(s){return !!(s&&s.emp&&curUser&&curRole!=='super'&&s.emp.id===curUser.id);}
// day: اللي خرج نهائي بعد هذا اليوم يطلع في سجله (js/finalexit.js)
function attScopeSubs(day){
  var all=fxSubs(day);
  if(curRole==='super'||attAll())return all.concat((emps||[]).filter(function(e){return !e.deleted;}).map(attEmpAsSub));
  if(curRole==='supervisor'&&curUser)return all.filter(orgUnderSub).concat(ORG.team.map(attEmpAsSub));
  return [];
}
async function attInit(body){
  window._attBody=body||document.getElementById('att-body');
  _att.date=_att.date||opsNow().date;_att.month=_att.month||_att.date.slice(0,7);
  _attBodyEl().innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    // القسم الإداري يدخل وعنده بطاقات قسمه بس، فاللي معه «دوام كل الموظفين» يحمّل الكل
    if(attAll())emps=await fbGet('employees',{fresh:true});
    var limited=_isAdmUser()&&!attAll();
    var r=await Promise.all([limited?[]:subs&&subs.length?subs:fbGet('subEmployees',{fresh:true}),emps.length?null:loadEmpsOnly(),fbGet('attGeo',{fresh:true}),orgLoadTeam(),limited&&!_brDir?brDirLoad():null]);
    if(!subs||!subs.length)subs=r[0]||[];
    _att.geo={};(r[2]||[]).forEach(function(g){_att.geo[g.id]=g;});
    _att.cfg=Object.assign({},ATT_DEF,_att.geo._cfg||{});
    await Promise.all([attLoadLeaves(),attLvLoad()]);
    var lbW=lbCanSee()?attScopeSubs().filter(function(s){return (_att.leaves||[]).some(function(x){return x.subId===s.id&&attCanLeave(x);});}):[];if(lbW.length)try{await lbLoad(lbW);}catch(e){}
  }catch(e){_attBodyEl().innerHTML='<div class="empty-st">تعذّر التحميل</div>';return;}
  attRender();
}
function _attBodyEl(){return window._attBody||document.getElementById('att-body');}
function attTab(t){_att.tab=t;attRender();}
function attRender(){
  var pend=(_att.leaves||[]).filter(attCanLeave).length;
  var tabs=[['today','اليوم'],['leaves','الإجازات'+(pend?' ('+pend+')':'')],['month','الشهر'],['staff','الموظفون']];if(lbCanSee())tabs.splice(2,0,['bal','الأرصدة']);if(attAll())tabs.push(['docs','الإقامات والعقود']);if(curRole==='super')tabs.push(['settings','المواقع والإعدادات']);
  if(!tabs.some(function(t){return t[0]===_att.tab;}))_att.tab='today';
  [].forEach.call(document.querySelectorAll?document.querySelectorAll('#att-tab'):[],function(x){x.removeAttribute('id');}); // نسخة قديمة من حساب ثاني على نفس الجهاز
  _attBodyEl().innerHTML='<div class="seg" role="tablist">'+tabs.map(function(t){return '<button role="tab" class="'+(_att.tab===t[0]?'on':'')+'" onclick="attTab(\''+t[0]+'\')">'+t[1]+'</button>';}).join('')+'</div><div id="att-tab" class="rs-in"></div>';
  ({today:attRenderToday,leaves:attRenderLeaves,month:attRenderMonth,staff:attRenderStaff,bal:lbRender,settings:attRenderSettings,docs:function(){sdRender(document.getElementById('att-tab'));}})[_att.tab]();
}
var ATT_ST={leave:['إجازة','#7C3AED','#F5F3FF'],on:['حاضر','#16A34A','#ECFDF5'],late:['متأخر','#D97706','#FFF7ED'],out:['انصرف','#003B72','#E8EFF8'],absent:['غائب','#DC2626','#FEF2F2'],wait:['بانتظار','#636366','#F2F2F7'],off:['إجازة','#636366','#F2F2F7']};
function attChip(k,extra){var c=ATT_ST[k];return '<span style="font-size:12px;font-weight:700;padding:3px 9px;border-radius:99px;color:'+c[1]+';background:'+c[2]+';white-space:nowrap;">'+c[0]+(extra||'')+'</span>';}
function attStatus(sub,log,date,now){
  var a=sub.att||{};if(!(log&&log.in)&&bzGone(sub,date))return 'off';
  if(!(log&&log.in)&&typeof isOnLeave==='function'&&isOnLeave(sub,date))return 'leave';
  if(!attIsWork(sub,date))return log&&log.in?(log.out?'out':'on'):'off';
  if(log&&log.in){if(log.out)return 'out';return (log.in.lateMin>0)?'late':'on';}
  if(!a.start)return 'wait'; // بدون وقت دوام: لا تأخير ولا غياب
  var st=opsMin(a.start||'08:00')+((_att.cfg&&_att.cfg.grace)||ATT_DEF.grace);
  if(date<now.date||(date===now.date&&now.min>st))return 'absent';
  return 'wait';
}
// سجلات الحضور لأيام محددة. القسم الإداري ما يقرا السجلات كلها، فيسأل عن موظفينه واحد واحد (كل 30 يوم في سؤال)
async function attLogsOf(list,days){
  if(!_isAdmUser()||attAll())return days.length===1?opsQuery('attLogs',[['date','EQUAL',days[0]]]):opsQuery('attLogs',[['date','GREATER_THAN_OR_EQUAL',days[0]],['date','LESS_THAN_OR_EQUAL',days[days.length-1]]]);
  var q=[];list.forEach(function(s){for(var i=0;i<days.length;i+=30)q.push(opsQuery('attLogs',[['subId','EQUAL',s.id],['date','IN',days.slice(i,i+30)]]));});
  return [].concat.apply([],await Promise.all(q));
}
async function attRenderToday(){
  var el=document.getElementById('att-tab');
  el.innerHTML='<input type="date" class="finp" value="'+_att.date+'" onchange="_att.date=this.value;attRenderToday();"/><div id="att-day"><div class="load-st">جارٍ التحميل...</div></div>';
  var list=attScopeSubs(_att.date<opsNow().date?_att.date:'').filter(attOn);
  var day=document.getElementById('att-day');
  if(!list.length){day.innerHTML='<div class="empty-st">لا يوجد موظفون بحضور مفعّل. التفعيل من تبويب «الموظفون».</div>';return;}
  var logs=[];try{logs=await attLogsOf(list,[_att.date]);}catch(e){day.innerHTML='<div class="empty-st">تعذّر تحميل الحضور، الرجاء المحاولة مرة أخرى</div>';return;}
  var byS={};logs.forEach(function(l){byS[l.subId]=l;});_att.logs=byS;
  var now=opsNow(),t={on:0,late:0,out:0,absent:0,wait:0,off:0,leave:0};
  var rows=list.map(function(s){var lg=byS[s.id],k=attStatus(s,lg,_att.date,now);t[k]++;return {s:s,lg:lg,k:k};});
  var h='<div class="d-grid cols-repeat-4-minmax-0-1fr gap-6 mb-12">'+
    [['on',t.on+t.out],['late',t.late],['absent',t.absent],['wait',t.wait]].map(function(x){var c=ATT_ST[x[0]];return '<div class="ops-stat" style="background:'+c[2]+';color:'+c[1]+';"><b>'+x[1]+'</b><span>'+(x[0]==='on'?'حضور':c[0])+'</span></div>';}).join('')+'</div>';
  var byB={};rows.forEach(function(r){var b=(r.s.att.branchName||(r.s.emp?'بدون مكان دوام':'بدون فرع'));(byB[b]=byB[b]||[]).push(r);});
  Object.keys(byB).forEach(function(b){
    h+='<div class="p-12 mb-10 card"><b class="fs-14">'+esc(b)+'</b>';
    byB[b].forEach(function(r){
      var lg=r.lg,tm=lg&&lg.in?'<span class="dir-ltr">'+lg.in.hm+(lg.out?' – '+lg.out.hm:'')+'</span>':'<span class="dir-ltr">'+(r.s.att.start||'')+'</span>';
      h+='<div class="ops-row" '+(lg?'onclick="attShowLog(\''+esc(r.s.id)+'\')"':'')+'><span class="flex-none w-86 c-text-2 fs-12">'+tm+'</span><span class="flex-1">'+esc(r.s.name)+'</span>'+attChip(r.k,lg&&lg.in&&lg.in.lateMin>0?' '+lg.in.lateMin+' د':'')+'</div>';
    });
    h+='</div>';
  });
  day.innerHTML=h;
}
function attShowLog(subId){
  var lg=_att.logs[subId];if(!lg)return;
  function part(k,t){var x=lg[k];if(!x)return '';
    return '<div class="p-9-0 bdt-1-solid-border"><b class="fs-13">'+t+' <span class="dir-ltr">'+x.hm+'</span></b>'+
      '<div class="fs-12 c-text-2 m-4-0">'+(x.bio?'✓ بصمة الجوال':'')+(x.dist!=null?' · على بُعد '+x.dist+' م من الفرع':' · موقع الفرع غير محدد')+(x.lateMin>0?' · تأخير '+x.lateMin+' د':'')+(x.earlyMin>0?' · خروج مبكر '+x.earlyMin+' د':'')+'</div></div>';}
  showM('<div class="shtitle">'+esc(lg.name)+'</div><div class="fs-12 c-text-2 mb-6">'+esc(lg.branchName||'')+' · '+rsD(lg.date)+(lg.start?' · الدوام '+esc(lg.start)+'–'+esc(lg.end||''):' · بدون وقت دوام')+'</div>'+part('in','الحضور')+part('out','الانصراف')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
// ── الشهر ──
async function attRenderMonth(){
  var el=document.getElementById('att-tab');
  el.innerHTML='<div class="d-flex gap-8"><input type="month" class="flex-1 finp" id="att-m" value="'+_att.month+'" onchange="_att.month=this.value;attRenderMonth();"/><button onclick="attCsv()" class="flex-none p-0-14 mb-11 bg-brand-soft c-brand bd-none r-10 fw-700 cur-pointer">تنزيل CSV</button></div><div id="att-mo"><div class="load-st">جارٍ التحميل...</div></div>';
  var m=_att.month,from=m+'-01',to=opsAddDays(opsAddDays(from,32).slice(0,7)+'-01',-1),now=opsNow();if(to>now.date)to=now.date;
  var list=attScopeSubs(from).filter(attOn),days=[],logs=[];for(var x=from;x<=to;x=opsAddDays(x,1))days.push(x);
  try{if(days.length)logs=await attLogsOf(list,days);}catch(e){document.getElementById('att-mo').innerHTML='<div class="empty-st">تعذّر تحميل الحضور، الرجاء المحاولة مرة أخرى</div>';return;}
  var idx={};logs.forEach(function(l){idx[l.subId+'_'+l.date]=l;});
  _att.monthRows=list.map(function(s){
    var r={s:s,days:0,late:0,lateMin:0,early:0,absent:0,leave:0};
    for(var d=from;d<=to;d=opsAddDays(d,1)){
      var lg=idx[s.id+'_'+d];
      if(lg&&lg.in){r.days++;if(lg.in.lateMin>0){r.late++;r.lateMin+=lg.in.lateMin;}if(lg.out&&lg.out.earlyMin>0)r.early++;}
      else{var k=attStatus(s,null,d,now);if(k==='leave')r.leave++;else if(k==='absent')r.absent++;}
    }
    return r;
  });
  var out=document.getElementById('att-mo');
  if(!list.length){out.innerHTML='<div class="empty-st">لا يوجد موظفون بحضور مفعّل</div>';return;}
  out.innerHTML='<div class="p-4-12 ofx-auto card"><table class="w-100p fs-12 bc-collapse"><tr class="c-text-2"><th class="ta-right p-8-4">الموظف</th><th>حضور</th><th>تأخير</th><th>دقائق</th><th>إجازة</th><th>غياب</th></tr>'+
    _att.monthRows.map(function(r){return '<tr class="bdt-1-solid-border"><td class="p-8-4">'+esc(r.s.name)+'<div class="c-text-3 fs-11">'+esc(r.s.att.branchName||'')+'</div></td><td class="ta-center">'+r.days+'</td><td style="text-align:center;color:'+(r.late?'#D97706':'inherit')+';">'+r.late+'</td><td class="ta-center">'+r.lateMin+'</td><td class="ta-center">'+r.leave+'</td><td style="text-align:center;color:'+(r.absent?'#DC2626':'inherit')+';font-weight:700;">'+r.absent+'</td></tr>';}).join('')+'</table></div>';
}
function attCsv(){
  var rows=_att.monthRows||[];if(!rows.length){alert('لا توجد بيانات');return;}
  var q=function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';};
  var csv='\ufeff'+['الموظف','الفرع','أيام الحضور','مرات التأخير','دقائق التأخير','خروج مبكر','أيام الإجازة','أيام الغياب'].map(q).join(',')+'\n'+
    rows.map(function(r){return [r.s.name,r.s.att.branchName||'',r.days,r.late,r.lateMin,r.early,r.leave,r.absent].map(q).join(',');}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='الحضور-'+_att.month+'.csv';document.body.appendChild(a);a.click();a.remove();
}
// ── الموظفين: إعدادات الحضور لكل موظف ──
function attRenderStaff(){
  var el=document.getElementById('att-tab'),list=attScopeSubs();
  var h='<div class="fs-12 c-text-2 lh-1_7 mb-10">'+(curRole==='super'||attAll()?'كل الموظفين.':'الموظفون التابعون لك فقط.')+(attAll()?' هنا مكان الدوام والساعات وأيام الإجازة الأسبوعية. كلمة سر الموظف وربط جواله عند مديره المباشر أو الرئيس التنفيذي.':_isAdmUser()?' هنا مكان الدوام ووقته وأيام الإجازة لكل موظف. طلبات الإجازة في تبويب «الإجازات»، ودوامك يضبطه الرئيس التنفيذي. لنقل موظف إلى مدير آخر: «ضبط».':' الأقسام والمشرفون: الحضور مفعّل من أول دخول، والمطلوب المكان والوقت فقط. موظف الفرع: المطلوب تفعيل الحضور والفرع ووقت الدوام وكلمة سر، ثم يسجل حضوره ببصمة جواله.')+'</div>';
  if(!list.length)h+='<div class="empty-st">لا يوجد موظفون</div>';
  list.forEach(function(s){var a=s.att||{},on=attOn(s);
    h+='<div class="mb-8 card rs-in list-row"><span class="list-ico" style="'+(on?'background:#ECFDF5;color:#16A34A;':'')+'">'+(window.rsIcon?rsIcon(a.uid?'lock':'employees',20):'')+'</span><div class="flex-1 minw-0"><b class="fs-14">'+esc(s.name)+'</b><div class="fs-12 c-text-2 mt-2">'+(on?(s.emp&&!a.branchName?'بدون مكان دوام':esc(a.branchName||''))+' · '+(!a.start?'بدون وقت دوام':'<span class="dir-ltr">'+esc(a.start||'')+'–'+esc(a.end||'')+'</span>')+(a.uid?' · الدخول مفعّل':' · بدون كلمة سر'):'الحضور غير مفعّل')+'</div></div>'+
      (attIsSelf(s)?'<span class="fs-11 c-text-3">يضبطه الرئيس التنفيذي</span>':acRo('att_all')&&!attDirect(s)?'':'<button data-id="'+esc(s.id)+'" onclick="attEditStaff(this.getAttribute(\'data-id\'))" class="p-8-13 bg-brand-soft c-brand bd-none r-8 fs-12 fw-700 cur-pointer">ضبط</button>')+'</div>';
  });
  el.innerHTML=h;
}
function attEditStaff(id){
  var s=attFind(id);if(!s||attIsSelf(s))return;var a=s.att||{},dir=attDirect(s);window._attEdit=id;
  var br=attPlaces();
  if(a.branchId&&!br.some(function(b){return b.id===a.branchId;}))br=br.concat({id:a.branchId,name:a.branchName||'المكان الحالي'});window._attBr=br;
  showM('<div class="shtitle">الحضور — '+esc(s.name)+'</div>'+
    '<label class="d-flex ai-center gap-8 fs-14 mb-10"><input type="checkbox" id="at-on"'+((s.emp?a.enabled!==false:a.enabled)?' checked':'')+' class="w-20 h-20"/> تفعيل الحضور لهذا الموظف</label>'+
    '<label class="flbl">'+(s.emp?'مكان الدوام':'الفرع')+'</label><select class="finp" id="at-br"><option value="">— اختيار —</option>'+br.map(function(b){return '<option value="'+esc(b.id)+'"'+(a.branchId===b.id?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>'+
    '<div class="d-grid cols-1fr-1fr gap-8"><div><label class="flbl">بداية الدوام</label><input type="time" class="finp" id="at-st" value="'+esc(a.start||(s.emp?'':'08:00'))+'"/></div><div><label class="flbl">نهاية الدوام</label><input type="time" class="finp" id="at-en" value="'+esc(a.end||(s.emp?'':'16:00'))+'"/></div></div>'+
    '<label class="flbl">أيام الإجازة الأسبوعية</label><div class="d-flex wrap-wrap gap-6 mb-12">'+OPS_DAYS.map(function(d,i){return '<label class="fs-12 bg-surface-2 p-6-10 r-8"><input type="checkbox" class="at-off" value="'+i+'"'+((a.off||[]).map(Number).indexOf(i)>-1?' checked':'')+'/> '+d+'</label>';}).join('')+'</div>'+
    (s.emp?'<div class="fs-12 c-text-2 mb-12">بدون وقت دوام: يُسجَّل الحضور فقط بدون تأخير أو غياب. بدون مكان: لا تُحسب المسافة. التسجيل من «حضوري» في الرئيسية، ويرتبط الجوال والبصمة مع أول تسجيل.</div>':!dir?'':
    '<div class="sechd">الدخول من جوال الموظف</div>'+
    '<div class="fs-12 c-text-2 mb-8">'+(a.uid?'الدخول مفعّل. يمكن تغيير كلمة السر أو فك ربط الجوال عند استبداله.':'يجب إدخال كلمة سر له. يرتبط الجوال والبصمة عند أول تسجيل حضور.')+'</div>'+
    pcField('at-pin',{label:a.uid?'كلمة سر جديدة (اختياري)':'كلمة السر',ph:a.uid?'فارغة = تبقى الحالية':'',phones:[s.phone]}))+
    (a.uid&&dir?'<button type="button" onclick="attResetDevice()" class="w-100p p-10 bg-warn-soft c-warn bd-none r-10 fw-700 cur-pointer mb-12">فك ربط الجوال (يرتبط الجوال الجديد عند أول تسجيل)</button>':'')+
    attMoveHtml(s)+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="attSaveStaff()">حفظ</button></div>');
}
// مدير القسم ينقل واحد من اللي تحته لمدير قسم ثاني (managerId). يرجّعه المدير الثاني أو المدير العام من «الهيكلة»
function attMoveHtml(s){
  if(!s.emp||!_reqIsDeptHead()||!orgUnder(s.emp))return '';
  var hs=orgAll().filter(function(p){return p.head&&p.id!==curUser.id;});if(!hs.length)return '';
  return '<label class="flbl" for="at-mv">مديره</label><select class="finp" id="at-mv"><option value="">أنا (بدون تغيير)</option>'+hs.map(function(p){return '<option value="'+UI.attr(p.id)+'">نقله إلى '+esc(p.name)+'</option>';}).join('')+'</select>';
}
async function attSaveStaff(){
  var s=attFind(window._attEdit);if(!s||attIsSelf(s))return;var dir=attDirect(s);
  var bid=document.getElementById('at-br').value,b=(window._attBr||[]).find(function(x){return x.id===bid;});
  var on=document.getElementById('at-on').checked,st=document.getElementById('at-st').value,en=document.getElementById('at-en').value;
  var off=[].map.call(document.querySelectorAll('.at-off:checked'),function(c){return parseInt(c.value,10);});
  var pr=s.emp||!dir?{pin:'',err:''}:pcRead('at-pin'),pin=pr.pin,had=!!(s.att&&s.att.uid);
  if(on&&!b&&!s.emp){alert('الرجاء اختيار الفرع');return;}
  if(on&&!(s.emp&&!st&&!en)&&(!/^\d\d:\d\d$/.test(st)||!/^\d\d:\d\d$/.test(en))){alert('وقت الدوام مطلوب');return;}
  if(pr.err){alert('كلمة السر: '+pr.err);return;}
  var mv=(document.getElementById('at-mv')||{}).value||'';
  if(mv&&!confirm('نقل '+s.name+' إلى '+(orgAll().find(function(p){return p.id===mv;})||{}).name+'؟ تنتقل مهامه وإجازاته الجديدة إلى مديره الجديد، ويختفي من قائمتك.'))return;
  var btn=document.getElementById('fok');btn.disabled=true;
  try{
    var a=Object.assign({},s.att||{},{enabled:on,branchId:bid,branchName:b?b.name:'',start:st,end:en,off:off});
    if(s.emp){delete a.uid;await fbUp('employees',s.emp.id,{att:a});s.emp.att=a;
      if(mv){await fbUp('employees',s.emp.id,{managerId:mv});orgPool().forEach(function(e){if(e.id===s.emp.id)e.managerId=mv;});ORG.team=ORG.team.filter(orgUnder);}
      closeM();attRender();return;}
    var uid=pin?await pcAccount(pin):'';
    var place={branchId:bid,branchName:a.branchName,start:st,end:en};
    // بدون إدارة مباشرة: مكان الدوام والوقت بس في حساب الموظف
    if(a.uid&&!uid)await fbUp('roles',a.uid,dir?Object.assign({role:'staff',subId:s.id,name:s.name,supervisorId:s.supervisorId||''},place):place);
    var up={att:a};if(b&&(curRole==='super'||s.supervisorId===(curUser||{}).id)&&s.branchName&&b.id!==s.branchId&&s.branchId!==BZ_DRV)bzApply(s,up,{bid:b.id,name:b.name,sh:bzOf(s).sh}); // فرعه في بطاقته يتبع مكان دوامه
    await fbUp('subEmployees',s.id,up);Object.assign(s,up);
    if(uid){window._pcWho=s.name;await pcLinkSub(s,uid);}
    closeM();attRender();if(uid)tmDone(s.name,pin,had);
  }catch(e){alert((e&&e.pc?'':'تعذّر الحفظ: ')+(e&&e.message||''));btn.disabled=false;}
  finally{window._pcWho='';}
}
async function attResetDevice(){
  var s=attFind(window._attEdit);if(!s||!s.att||!s.att.uid)return;
  if(!confirm('فك ربط جوال '+s.name+'؟ يرتبط الجوال الجديد عند أول تسجيل.'))return;
  try{await fbDel('attDevices',s.att.uid);alert('تم. يرتبط الجوال الجديد عند أول تسجيل.');}catch(e){alert('تعذّر: '+(e&&e.message||''));}
}
// ── المواقع والإعدادات (المدير العام) ──
function attRenderSettings(){
  var el=document.getElementById('att-tab'),c=_att.cfg||ATT_DEF;
  var h='<div class="mb-12 card"><div class="d-grid cols-1fr-1fr gap-8"><div><label class="flbl">نطاق الفرع (متر)</label><input type="number" class="finp" id="as-rad" min="30" max="2000" value="'+c.radius+'"/></div><div><label class="flbl">سماح التأخير (دقيقة)</label><input type="number" class="finp" id="as-gr" min="0" max="120" value="'+c.grace+'"/></div></div>'+
    '<button onclick="attSaveCfg()" class="w-100p p-10 bg-navy c-fff bd-none r-10 fw-700 cur-pointer">حفظ</button></div>'+
    '<button onclick="attAddBranch()" class="w-100p p-10 mb-10 bg-brand-soft c-brand bd-none r-10 fw-700 cur-pointer">+ إضافة فرع</button>'+
    '<button onclick="attAddPlace()" class="w-100p p-10 mb-10 bg-brand-soft c-brand bd-none r-10 fw-700 cur-pointer">+ إضافة موقع مكتب</button>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-10">موقع كل مكان: لصق رابطه من قوقل ماب، ثم التأكد منه وحفظه. ومن داخل المكان: «موقعي الحالي».</div>';
  attPlaces().forEach(function(b){var g=_att.geo[b.id];
    h+='<div class="mb-8 card rs-in"><div class="list-row"><span class="list-ico" style="'+(g?'background:#ECFDF5;color:#16A34A;':'')+'">'+(window.rsIcon?rsIcon('branch',20):'')+'</span><div class="flex-1"><b class="fs-14">'+esc(b.name)+'</b><div class="fs-12 c-text-2 dir-ltr ta-right">'+(g?g.lat.toFixed(5)+', '+g.lng.toFixed(5):'الموقع غير محدد')+'</div></div></div>'+
      '<div class="mt-8">'+attLocField(b.id)+'</div>'+
      '<button id="ags-'+esc(b.id)+'" style="display:none" data-id="'+esc(b.id)+'" data-n="'+esc(b.name)+'" onclick="attSaveGeo(this)" class="w-100p p-10 mt-8 bg-navy c-fff bd-none r-10 fw-700 cur-pointer">المكان صحيح، حفظ</button></div>';
  });
  el.innerHTML=h;
}
// موقع مو فرع (المكتب): لحضور حسابات الأقسام، وما يدخل في الفروع ولا الزيارات
function attAddPlace(){
  showM('<div class="shtitle">إضافة موقع مكتب</div><label class="flbl">الاسم</label><input class="finp" id="apl-n" maxlength="60" placeholder="مثال: مكتب الإدارة"/>'+
    '<label class="flbl" for="ag-_new">الموقع</label>'+attLocField('_new')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="attAddPlaceSave()">إضافة</button></div>');
}
async function attAddPlaceSave(){
  var name=document.getElementById('apl-n').value.trim();if(!name){alert('الاسم مطلوب');return;}
  if(attPlaces().some(function(b){return String(b.name).trim()===name;})){alert('يوجد موقع بالاسم نفسه');return;}
  var p=attLocGet('_new');if(!p){attLocShow('_new',true);return;}
  var id='loc_'+Date.now().toString(36),g={lat:p.lat,lng:p.lng,name:name,place:true};
  document.getElementById('fok').disabled=true;
  try{await fbUp('attGeo',id,g);_att.geo[id]=Object.assign({id:id},g);closeM();attRenderSettings();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}
// إضافة فرع من شاشة المواقع: ينضاف على مشرف (نفس فروع الإعدادات) ومعه موقعه لو انكتب
function attAddBranch(){
  var sups=supEmps().filter(function(e){return supType(e)!=='quality';});
  if(!sups.length){alert('يجب إضافة مشرف من الإعدادات أولاً');return;}
  showM('<div class="shtitle">إضافة فرع</div>'+
    '<label class="flbl">اسم الفرع</label><input class="finp" id="aab-n" placeholder="اسم الفرع"/>'+
    '<label class="flbl">مشرف الفرع</label><select class="finp" id="aab-s">'+sups.map(function(e){return '<option value="'+esc(e.id)+'">'+esc(e.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl" for="ag-_new">الموقع (اختياري)</label>'+attLocField('_new')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="aab-ok" onclick="attAddBranchSave()">إضافة</button></div>');
}
async function attAddBranchSave(){
  var name=(document.getElementById('aab-n').value||'').trim();if(!name){alert('اسم الفرع مطلوب');return;}
  var dup=opsAllBranches().some(function(b){return String(b.name).trim()===name;});if(dup){alert('يوجد فرع بالاسم نفسه');return;}
  var raw=(document.getElementById('ag-_new').value||'').trim(),p=attLocGet('_new');
  if(raw&&!p){attLocShow('_new',true);return;}
  var emp=emps.find(function(e){return e.id===document.getElementById('aab-s').value;});if(!emp)return;
  document.getElementById('aab-ok').disabled=true;
  var bid=genBranchId(),branches=[].concat(emp.branches||[],{name:name,region:'',targetMorning:1,targetEvening:1,weeklyTarget:2,monthlyTarget:0,branchId:bid,startDate:''});
  try{
    await fbUp('employees',emp.id,{branches:branches});emp.branches=branches;
    if(p){await fbUp('attGeo',bid,{lat:p.lat,lng:p.lng,name:name});_att.geo[bid]={id:bid,lat:p.lat,lng:p.lng};}
  }catch(e){alert('تعذّر: '+(e&&e.message||''));document.getElementById('aab-ok').disabled=false;return;}
  closeM();attRenderSettings();
}
async function attSaveCfg(){
  var r=parseInt(document.getElementById('as-rad').value,10)||ATT_DEF.radius,g=parseInt(document.getElementById('as-gr').value,10);if(isNaN(g))g=ATT_DEF.grace;
  await fbUp('attGeo','_cfg',{radius:r,grace:g});_att.cfg={radius:r,grace:g};_att.geo._cfg=_att.cfg;alert('تم الحفظ');
}
// ── المكان من رابط قوقل ماب ──
// يقرا المكان نفسه من الرابط بس، وما يخمّن: وسط الخريطة (@) مو المكان، ورابط الاتجاهات أو أكثر من مكان ما ينقبل.
// الرابط القصير (maps.app.goo.gl) ما فيه مكان، والمتصفح ممنوع يفتحه لنا، فنعلّم صاحبه وش ينسخ بداله.
// يرجع {lat,lng} أو {err: السبب, short: الرابط القصير}
var ATT_SHORT=/https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|share\.google)\/[\w\-./?=&]+/i;
function attLocRead(text){
  var t=_pfNum(String(text||'')).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/٫/g,'.').replace(/،/g,',').trim(),out=[];
  if(!t)return {err:'رابط المكان من قوقل ماب مطلوب'};
  try{t=decodeURIComponent(t);}catch(e){}
  var N='([-+]?\\d{1,3}(?:\\.\\d+)?)',add=function(a,b){a=parseFloat(a);b=parseFloat(b);if(Math.abs(a)<=90&&Math.abs(b)<=180&&(a||b)&&!out.some(function(p){return attDist(p.lat,p.lng,a,b)<30;}))out.push({lat:a,lng:b});},m,re;
  var url=/https?:\/\//i.test(t);
  if(url){
    if(/\/maps\/dir\/|[?&]daddr=/i.test(t))return {err:'رابط الاتجاهات يتضمن أكثر من مكان. يجب نسخ رابط المكان نفسه.'};
    re=new RegExp('!3d'+N+'!4d'+N,'g');while((m=re.exec(t)))add(m[1],m[2]);
    if(!out.length){re=new RegExp('[?&](?:q|query|ll|coordinate|destination|center)=(?:loc:)?\\s*'+N+'\\s*,[\\s+]*'+N,'gi');while((m=re.exec(t)))if(!/^[?&]center/i.test(m[0]))add(m[1],m[2]);}
    if(!out.length){m=new RegExp('/maps/(?:search|place)/'+N+'\\s*,[\\s+]*'+N+'(?=[/?&\\s]|$)','i').exec(t);if(m)add(m[1],m[2]);}
  }else{m=new RegExp('^\\(?\\s*'+N+'\\s*[,\\s]\\s*'+N+'\\s*\\)?$').exec(t);if(m){if(!/\./.test(m[1])||!/\./.test(m[2]))return {err:'الإحداثيات ناقصة. يجب نسخها كاملة من قوقل ماب.'};add(m[1],m[2]);}}
  if(!out.length){
    // 26°19'33.6"N 43°58'30.0"E
    m=/(\d{1,2})°\s*(\d{1,2})['’′]\s*(\d{1,2}(?:\.\d+)?)["”″]?\s*([NS])[\s,+]*(\d{1,3})°\s*(\d{1,2})['’′]\s*(\d{1,2}(?:\.\d+)?)["”″]?\s*([EW])/i.exec(t);
    if(m)add((+m[1]+m[2]/60+m[3]/3600)*(/s/i.test(m[4])?-1:1),(+m[5]+m[6]/60+m[7]/3600)*(/w/i.test(m[8])?-1:1));
  }
  if(out.length===1)return out[0];
  if(out.length>1)return {err:'الرابط يتضمن أكثر من مكان. يجب نسخ رابط المكان نفسه.'};
  if((m=ATT_SHORT.exec(t)))return {err:'short',short:m[0]};
  if(url&&/@-?\d/.test(t))return {err:'الرابط للخريطة فقط وليس للمكان. يجب تحديد المكان في الخريطة ثم نسخ الرابط.'};
  return {err:url?'لا يوجد مكان في هذا الرابط. المطلوب رابط المكان من قوقل ماب.':'رابط المكان من قوقل ماب، أو إحداثيات مثل 26.32601, 43.97502'};
}
function attLocField(id){
  id=esc(id);
  return '<div class="d-flex gap-6"><input class="m-0 finp" id="ag-'+id+'" dir="ltr" maxlength="3000" autocomplete="off" placeholder="رابط قوقل ماب" aria-label="رابط المكان من قوقل ماب" data-id="'+id+'" oninput="attLocShow(this.getAttribute(\'data-id\'))"/>'+
    '<button type="button" data-id="'+id+'" onclick="attHere(this.getAttribute(\'data-id\'))" class="flex-none p-0-10 bg-surface-2 bd-none r-9 fs-12 cur-pointer">موقعي الحالي</button></div>'+
    '<div id="agr-'+id+'" class="fs-13 lh-1_7 mt-6" role="status"></div>';
}
function attLocGet(id){var i=document.getElementById('ag-'+id),p=i&&i.value.trim()?attLocRead(i.value):null;return p&&!p.err?p:null;}
// نتيجة القراءة تحت الخانة: المكان على الخريطة عشان يتأكد قبل الحفظ، أو وش ينقص
function attLocShow(id,must){
  var i=document.getElementById('ag-'+id),box=document.getElementById('agr-'+id),sv=document.getElementById('ags-'+id);if(!i||!box)return;
  if(sv)sv.style.display='none';
  if(!i.value.trim()){box.innerHTML=must?'<span class="c-bad">رابط المكان مطلوب، أو «موقعي الحالي»</span>':'';return;}
  var p=attLocRead(i.value);
  if(p.short){
    box.innerHTML='<b>الرابط مختصر ولا يتضمن المكان.</b><ol class="m-4-0" style="padding-inline-start:18px;"><li><a class="c-brand fw-700" target="_blank" rel="noopener noreferrer" href="'+esc(p.short)+'">فتح في قوقل ماب</a></li><li>من الجوال: ضغطة مطولة على المكان تُظهر الإحداثيات في خانة البحث لنسخها.</li><li>من الكمبيوتر: نسخ الرابط الطويل من شريط العنوان.</li><li>ثم لصقه هنا بدلاً من الرابط المختصر.</li></ol>';return;
  }
  if(p.err){box.innerHTML='<span class="c-bad">'+esc(p.err)+'</span>';return;}
  var near=null;attPlaces().forEach(function(b){var g=_att.geo[b.id];if(!g||g.lat==null)return;var d=attDist(p.lat,p.lng,g.lat,g.lng);if(!near||d<near.d)near={d:d,n:b.name,id:b.id};});
  var c=p.lat.toFixed(6)+','+p.lng.toFixed(6),far=p.lat<16||p.lat>33||p.lng<34||p.lng>56;
  box.innerHTML='<b class="c-ok">✓ تم العثور على المكان</b> <span class="dir-ltr c-text-2">'+c.replace(',',', ')+'</span>'+
    (far?'<div class="c-bad fw-700">المكان خارج السعودية، ويجب التحقق منه.</div>':near?'<div class="c-text-2">'+(near.id===id?'يبعد عن المكان المحفوظ حالياً ':'أقرب مكان مسجّل: '+esc(near.n)+'، يبعد ')+(near.d<1000?near.d+' م':(near.d/1000).toFixed(1)+' كم')+'</div>':'')+
    '<a class="d-block ta-center p-10 mt-6 bg-brand-soft c-brand r-10 fw-700" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c)+'">عرض على الخريطة قبل الحفظ</a>';
  if(sv)sv.style.display='';
}
function attHere(bid){
  if(!navigator.geolocation){alert('الموقع غير متاح');return;}
  navigator.geolocation.getCurrentPosition(function(p){var i=document.getElementById('ag-'+bid);if(!i)return;i.value=p.coords.latitude.toFixed(6)+', '+p.coords.longitude.toFixed(6);attLocShow(bid);
      if(p.coords.accuracy>60){var b=document.getElementById('agr-'+bid);if(b)b.insertAdjacentHTML('beforeend','<div class="c-warn">الدقة '+Math.round(p.coords.accuracy)+' م. يمكن تشغيل GPS والمحاولة مرة أخرى، أو لصق رابط المكان.</div>');}},
    function(){alert('تعذّر تحديد الموقع. يجب السماح بالموقع من إعدادات المتصفح.');},{enableHighAccuracy:true,timeout:15000});
}
async function attSaveGeo(btn){
  var bid=btn.getAttribute('data-id'),p=attLocGet(bid);if(!p){attLocShow(bid,true);return;}
  btn.disabled=true;
  try{await fbUp('attGeo',bid,{lat:p.lat,lng:p.lng,name:btn.getAttribute('data-n')});_att.geo[bid]=Object.assign({},_att.geo[bid],{id:bid,lat:p.lat,lng:p.lng});attRenderSettings();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));btn.disabled=false;}
}

// ══ صفحة الموظف (من جواله) ══
async function attMeInit(){
  rsApplyLang();
  var s=curStaff,body=document.getElementById('att-me-body');
  document.getElementById('att-me-title').textContent=s.name||'';
  document.getElementById('att-me-back').style.display=curUser?'':'none';
  body.innerHTML='<div class="load-st">'+L('جارٍ التحميل...','Loading...')+'</div>';
  try{
    var now=opsNow(),y=opsAddDays(now.date,-1);
    var r=await Promise.all([attDoc('attLogs',s.subId+'_'+now.date),attDoc('attLogs',s.subId+'_'+y)]);
    s._today=r[0];s._yday=r[1];
    var open=attOpenLog(),lg=s._today;
    if(!open&&!(lg&&lg.in)&&await pfNeeded(s)){await pfForm(body);return;}
    var h='<div class="att-me card"><div class="att-me-clock" id="att-clock">'+opsHHMM(now.min)+'</div>'+
      '<div class="c-text-2 fs-13">'+L(OPS_DAYS[opsDow(now.date)],OPS_DAYS_EN[opsDow(now.date)])+' · '+rsD(now.date)+'</div>'+
      '<div class="fs-13 mt-6">'+(s.branchName?esc(s.branchName)+' · ':'')+(s.start?L('الدوام','Shift')+' <span class="dir-ltr">'+esc(s.start)+'–'+esc(s.end||'')+'</span>':L('لم يُحدد وقت الدوام بعد','Shift time is not set yet'))+'</div></div>';
    if(lg&&lg.in&&lg.out){
      h+='<div class="att-done">✓ '+L('سجّلت حضورك وانصرافك اليوم','You checked in and out today')+'<div><span dir="ltr">'+lg.in.hm+' – '+lg.out.hm+'</span></div></div>';
    }else{
      var isOut=!!open;
      h+='<button class="att-big '+(isOut?'out':'')+'" onclick="attPunch()">'+(window.rsIcon?rsIcon(isOut?'logout':'check',30):'')+'<span>'+(isOut?L('تسجيل انصراف','Check out'):L('تسجيل حضور','Check in'))+'</span></button>';
      if(isOut)h+='<div class="ta-center fs-13 c-ok mt-10">'+L('حضورك مسجّل الساعة ','Checked in at ')+'<span dir="ltr">'+open.in.hm+'</span></div>';
    }
    h+='<button class="att-leave-btn" onclick="attLeaveForm()">'+ic('leaves')+L('طلب إجازة','Request leave')+'</button><div id="att-me-leaves"></div>'+rqsCard()+(curRole==='staff'?pcMineBtn():'');
    h+='<div class="att-steps"><div>👆 '+L('بصمة جوالك','Your phone fingerprint')+'</div><div>'+ic('pin')+L('داخل مكان الدوام','At your workplace')+'</div></div><div class="ta-center fs-12 c-text-2 lh-1_7 mt-10">'+L('تكفي بصمة الإصبع، بدون أي تصوير. وعند عدم توفرها يُستخدم رمز قفل الجوال.','Your fingerprint is enough, no photo is taken. If your phone has no fingerprint sensor, use its screen lock passcode.')+'</div>';
    body.innerHTML=h;attMeLeaves();rqsLoad();
  }catch(e){body.innerHTML='<div class="empty-st">'+L('تعذّر التحميل، الرجاء المحاولة مرة أخرى','Could not load, try again')+'</div><button onclick="attMeInit()" class="w-100p p-10">↻</button>';}
}
// انصراف بعد نص الليل من حضور أمس: دوام يعدّي نص الليل (لين 4 ساعات بعد نهايته)، أو دوام ينتهي من 6 المغرب وتأخر (لين 4 الفجر)
function _attLateOut(st,en,now){if(!st&&!en)return now<240; // بدون وقت دوام: انصراف أمس متاح حتى 4 الفجر
  var a=opsMin(st||'0:0'),b=opsMin(en||'0:0');return b<a?now<=b+240:b>=1080&&now<240;}
// السجل المفتوح (حضور بدون انصراف): اليوم، أو أمس لو الدوام يعدّي نص الليل
function attOpenLog(){
  var s=curStaff;
  if(s._today&&s._today.in&&!s._today.out)return s._today;
  if(!(s._today&&s._today.in)&&s._yday&&s._yday.in&&!s._yday.out&&_attLateOut(s._yday.start,s._yday.end,opsNow().min))return s._yday;
  return null;
}
function attMsg(t,bad){var m=document.getElementById('att-msg');if(!m){m=document.createElement('div');m.id='att-msg';document.getElementById('att-me-body').appendChild(m);}m.className='att-msg'+(bad?' bad':'');m.textContent=t;}
async function attBio(){
  if(!window.PublicKeyCredential||!navigator.credentials)throw new Error(L('الجوال أو المتصفح لا يدعم البصمة. المطلوب كروم أو سفاري بآخر تحديث.','Your phone or browser does not support fingerprint sign-in. Use an updated Chrome or Safari.'));
  var uid=_auth&&_auth.uid,dev=await attDoc('attDevices',uid);
  if(!dev){
    var cred=await navigator.credentials.create({publicKey:{challenge:attRand(32),rp:{name:'Rshaf Ops'},
      user:{id:new TextEncoder().encode(uid).slice(0,64),name:curStaff.name||'staff',displayName:curStaff.name||'staff'},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000,attestation:'none'}});
    if(!cred)throw new Error(L('لم يتم ربط البصمة','Fingerprint was not set up'));
    await fbUp('attDevices',uid,{credId:attB64(cred.rawId),at:attNowIso()});
    return true;
  }
  var got=await navigator.credentials.get({publicKey:{challenge:attRand(32),allowCredentials:[{type:'public-key',id:attUnB64(dev.credId)}],userVerification:'required',timeout:60000}});
  if(!got)throw new Error(L('البصمة غير متطابقة','Fingerprint did not match'));
  return true;
}
function attPos(){
  return new Promise(function(res,rej){
    if(!navigator.geolocation){rej(new Error(L('الموقع غير متاح في هذا الجوال','Location is not available on this phone')));return;}
    navigator.geolocation.getCurrentPosition(function(p){res(p.coords);},function(){rej(new Error(L('الرجاء تشغيل الموقع (GPS) والسماح للبرنامج باستخدامه، ثم المحاولة مرة أخرى','Turn on location (GPS), allow it for this app and try again')));},{enableHighAccuracy:true,timeout:20000,maximumAge:0});
  });
}
// المدير غيّر فرعه أو وقت دوامه والتطبيق مفتوح: القاعدة تقارن بآخر بيانات، فنجيبها ونعيد مرة وحدة. ترجع true لو تغيّر شي
async function attMeFresh(){
  var s=curStaff,n=null;
  if(curRole==='staff')n=await attDoc('roles',_auth.uid);
  else if(curUser){var e=await attDoc('employees',curUser.id);if(e){curUser.att=e.att;n=e.att||{};}}
  if(!n||curStaff!==s)return false;
  var ch=false;['branchId','branchName','start','end'].concat(curRole==='staff'?['supervisorId']:[]).forEach(function(k){if((n[k]||'')!==(s[k]||'')){s[k]=n[k]||'';ch=true;}});
  return ch;
}
async function attPunch(){
  var s=curStaff,btn=document.querySelector('.att-big');if(btn)btn.disabled=true;
  try{
    var open=attOpenLog(),kind=open?'out':'in';
    attMsg(L('👆 البصمة أو رمز قفل الجوال...','👆 Touch the fingerprint sensor, or enter your phone passcode...'));
    try{await attBio();}catch(e){if(e&&e.name==='NotAllowedError')throw new Error(L('أُلغيت البصمة أو لم تتطابق. يجب استخدام الجوال المرتبط بالحساب.','Fingerprint was cancelled or did not match. This must be your registered phone.'));if(e&&e.name==='SecurityError')throw new Error(L('البصمة تحتاج فتح البرنامج من رابطه الرسمي (https)','Fingerprint needs the app opened from its official https link'));if(e&&e.name==='InvalidStateError')throw new Error(L('هذا الجوال مرتبط مسبقاً. يمكن فك الربط عن طريق المدير.','This phone is already registered. Ask your manager to reset it.'));throw e;}
    attMsg(L('📍 جارٍ التأكد من موقعك...','📍 Checking your location...'));
    var c=await attPos();
    for(var tr=0;;tr++){try{
    var geo=s.branchId?await attDoc('attGeo',s.branchId):null,cfg=Object.assign({},ATT_DEF,(await attDoc('attGeo','_cfg'))||{});
    var dist=null;
    if(geo&&geo.lat!=null){
      dist=attDist(c.latitude,c.longitude,geo.lat,geo.lng);
      if(dist>cfg.radius+Math.min(c.accuracy||0,100))throw Object.assign(new Error(L('المسافة عن مكان الدوام بعيدة ('+dist+' م). يجب الوجود داخله.','You are '+dist+' m away from the branch. You must be inside the branch.')),{far:1});
    }
    attMsg(L('جارٍ الحفظ...','Saving...'));
    var now=opsNow(),at=attNowIso(),date=kind==='in'?now.date:open.date;
    var rec={at:at,hm:opsHHMM(now.min),dist:dist,acc:Math.round(c.accuracy||0),bio:true};
    if(kind==='in'){var late=s.start?now.min-opsMin(s.start)-cfg.grace:0;rec.lateMin=late>0?late+cfg.grace:0;
      await fbUp('attLogs',s.subId+'_'+date,{subId:s.subId,name:s.name,branchId:s.branchId,branchName:s.branchName||'',supervisorId:s.supervisorId||'',date:date,start:s.start||'',end:s.end||'',in:rec});}
    else{var em=opsMin(open.end||'0:0')-now.min;if(date!==now.date)em=-1;rec.earlyMin=em>0?em:0;
      await fbUp('attLogs',s.subId+'_'+date,{out:rec});}
    break;
    }catch(e){if(tr||kind!=='in'||!e||!(e.far||e.status===403)||!(await attMeFresh().catch(function(){return false;})))throw e;}}
    opsCelebrate(kind==='in'?L('الحضور','Check-in'):L('الانصراف','Check-out'));
    attMeInit();
  }catch(e){if(e&&e.status===403)e={message:L('لم يُقبل التسجيل. الرجاء ضبط وقت وتاريخ الجوال على «تلقائي»، ثم المحاولة مرة أخرى.','Not accepted. Set your phone date and time to automatic and try again.')};attMsg((e&&e.message)||L('تعذّر التسجيل','Could not record'),true);if(btn)btn.disabled=false;}
}

// ══ الإجازات: الموظف يطلب من جواله، ومديره يوافق أو يرفض ══
// أنواع الإجازات تتدار من الإعدادات ← القوائم (js/lists.js)
function attLeaveType(k){return listName('leaveTypes',k);}
function attDays(a,b){return Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/864e5)+1;}
async function attLoadLeaves(){
  _att.lvErr=null;
  try{var all;
    if(_isAdmUser()&&!attAll())all=[].concat.apply([],await Promise.all([curUser].concat(ORG.team).map(function(e,i){var r=opsQuery('attLeaves',[['subId','EQUAL','emp_'+e.id]]);return i?r:r.catch(function(){return [];});})));
    else all=await fbGet('attLeaves',{fresh:true});
    _att.lvAll=all||[];var ids={};attScopeSubs().forEach(function(x){ids[x.id]=1;});
    _att.leaves=(all||[]).filter(function(x){return curRole==='super'||ids[x.subId];}).sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});}
  catch(e){_att.leaves=[];_att.lvAll=[];_att.lvErr=e;}
}
// سطر التعارض. الأسماء للرئيس التنفيذي والموارد البشرية بس
function attClashHtml(x){
  var c=attLvGm(x)?attClash(x):[];if(!c.length)return '';
  return '<div class="fs-12 c-bad mt-4">'+(curRole==='super'||attAll()?'تتعارض مع: '+c.map(function(o){return esc(o.name)+' ('+rsD(o.start)+' ← '+rsD(o.end)+(o.wait?'، بانتظار القرار':'')+')';}).join('، '):'تتعارض مع إجازة مرفوعة قبلها')+'</div>';
}
function attRenderLeaves(){
  var el=document.getElementById('att-tab'),L2=_att.leaves||[];
  var op=function(x){return x.status==='pending'||x.status==='hr';},pend=L2.filter(op),done=L2.filter(function(x){return !op(x);}).slice(0,30);pend.sort(function(a,b){return (attCanLeave(a)?0:1)-(attCanLeave(b)?0:1);});
  var row=function(x){var st=x.status==='approved'?['موافق عليها','#16A34A','#ECFDF5']:x.status==='rejected'?['مرفوضة','#DC2626','#FEF2F2']:x.status==='hr'?['لدى الموارد البشرية','#7C3AED','#F5F3FF']:['بانتظار','#D97706','#FFF7ED'],can=attCanLeave(x);
    return '<div class="mb-8 card rs-in"><div class="d-flex jc-space-between gap-8 ai-center"><b class="fs-14">'+esc(x.name)+'</b><span style="font-size:12px;font-weight:700;padding:3px 9px;border-radius:99px;color:'+st[1]+';background:'+st[2]+';">'+st[0]+'</span></div>'+
      '<div class="fs-12 c-text-2 mt-4">'+esc(attLeaveType(x.type))+' · '+arC(x.days,'يوم')+' · '+rsD(x.from)+' ← '+rsD(x.to)+(x.branchName?' · '+esc(x.branchName):'')+'</div>'+
      (x.addByName?'<div class="fs-12 mt-4">أضافها: '+esc(x.addByName)+'</div>':'')+(x.note?'<div class="fs-12 mt-4">'+esc(x.note)+'</div>':'')+lbReqHtml(x)+
      (x.headBy&&x.status==='hr'?'<div class="fs-12 mt-4">وافق: '+esc(x.headBy)+'</div>':'')+(op(x)?attClashHtml(x):'')+
      (op(x)&&!can?'<div class="fs-12 c-text-3 mt-8">'+attLvAt(x)+'</div>':op(x)?'<div class="d-flex gap-8 mt-10"><button data-id="'+esc(x.id)+'" onclick="attDecide(this.getAttribute(\'data-id\'),\'approved\')" class="flex-1 p-9 bg-16a34a c-fff bd-none r-9 fw-700 cur-pointer">'+(can==='head'?'موافقة، وترسل للموارد البشرية':'موافقة')+'</button><button data-id="'+esc(x.id)+'" onclick="attDecide(this.getAttribute(\'data-id\'),\'rejected\')" class="flex-1 p-9 bg-bad-soft c-bad bd-none r-9 fw-700 cur-pointer">رفض</button></div>':'')+'</div>';};
  el.innerHTML=laBtn()+(pend.length?'<div class="sechd">'+(pend.every(attCanLeave)?'بانتظار قرارك':'بانتظار القرار')+' ('+pend.length+')</div>'+pend.map(row).join(''):'<div class="empty-st">لا توجد طلبات إجازة بانتظار الموافقة</div>')+(done.length?'<div class="sechd">السابقة</div>'+done.map(row).join(''):'');
}
async function attDecide(id,status){
  var x=(_att.leaves||[]).find(function(l){return l.id===id;});var can=x&&attCanLeave(x);if(!can)return;
  var q=(status==='approved'?'موافقة على ':'رفض ')+'إجازة '+x.name+' ('+arC(x.days,'يوم')+')؟';
  // ما تتداخل إجازتين معتمدتين (نفس قاعدة «إجازات الموظفين»)، إلا بقرار الرئيس التنفيذي بعد ما يشوف التعارض
  if(status==='approved'&&_att.lvMode==='hr'){
    // القرار على آخر وضع: ممكن جهاز ثاني اعتمد إجازة تتعارض معها بعد ما انفتحت الشاشة
    try{await attLoadLeaves();if(_att.lvErr)throw _att.lvErr;await attLvLoad();if(!_isAdmUser()||attAll())subs=await fbGet('subEmployees',{fresh:true});if(attAll()||curRole==='super')emps=await fbGet('employees',{fresh:true});}catch(e){alert('تعذّر التحقق من الإجازات: '+(e&&e.message||''));await attLoadLeaves();attRender();return;}
    x=(_att.leaves||[]).find(function(l){return l.id===id;});can=x&&attCanLeave(x);
    if(!can){alert(!x?'تم حذف الطلب':x.status==='approved'?'تمت الموافقة عليها من مسؤول آخر':x.status==='rejected'?'تم رفضها من مسؤول آخر':'تغيّرت حالة الطلب: '+attLvAt(x));attRender();return;}
  }
  if(status==='approved'&&curRole==='super'&&_att.lvMode==='hr'){var gc=attClash(x);if(gc.length)q='تتعارض هذه الإجازة مع:\n'+gc.map(function(c){return '• '+c.name+' ('+rsD(c.start)+' ← '+rsD(c.end)+')'+(c.wait?' بانتظار القرار':'');}).join('\n')+'\n\n'+q;}
  else if(status==='approved'&&String(x.subId).indexOf('emp_')!==0&&typeof _lvConflicts==='function'){
    if(!subs||!subs.length){try{subs=await fbGet('subEmployees');}catch(e){}}
    var cf=_lvConflicts(x.subId,x.from,x.to);
    if(cf.length){alert('تعذّرت الموافقة: الفترة تتداخل مع إجازة معتمدة لـ\n'+cf.map(function(c){return '• '+c.name+' ('+rsD(c.start)+' ← '+rsD(c.end)+')';}).join('\n')+'\n\nيجب رفضها أو تغيير التاريخ من الموظف.');return;}
  }
  if(!confirm(q))return;
  try{await attDecideGo(x,status,can);}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));}
  attRender();
}
// القرار نفسه، بدون سؤال: 'head' موافقة أولى وتروح للموارد البشرية، 'final' تنضاف الإجازة في بطاقته
// القرار والبطاقة ينكتبون سوا، وبشرط إن الطلب ما قرر فيه أحد قبلنا: ما يصير طلب مرفوض وإجازته منخصمة
async function attDecideGo(x,status,can){
  var id=x.id,by=curRole==='super'?'المدير':(curUser&&curUser.name)||'';
  var lv=can==='head'&&status==='approved'?{status:'hr',headBy:by,headAt:attNowIso()}:{status:status,decidedBy:by,decidedAt:attNowIso()},up=null,s=null,err=null;
  for(var k=0;;k++){
    var raw=await attRaw('attLeaves',id),now=raw&&_fbDoc(raw);
    // الرد ضاع بعد ما انحفظ قرارنا: محفوظ، وما نقول «واحد ثاني»
    if(k&&now&&now.status===lv.status&&(now.decidedAt||'')===(lv.decidedAt||now.decidedAt||'')&&(now.headAt||'')===(lv.headAt||now.headAt||''))break;
    if(!now||now.status!==x.status){var st=now&&now.status;if(now)Object.assign(x,now);throw new Error(!now?'تم حذف الطلب':st==='approved'?'تمت الموافقة عليها من مسؤول آخر':st==='rejected'?'تم رفضها من مسؤول آخر':'تغيّرت حالة الطلب من جهاز آخر، الرجاء فتحها من جديد');}
    if(err&&!err.conflict)throw err;
    var W=[{col:'attLeaves',id:id,data:lv,raw:raw}];up=null;
    if(lv.status==='approved'&&(s=attFind(x.subId))){
      var col=s.emp?'employees':'subEmployees',cid=s.emp?s.emp.id:s.id,cr=await attRaw(col,cid),c=cr&&_fbDoc(cr);
      if(c){
        var hist=Array.isArray(c.leaves)?c.leaves.slice():[];if(!hist.some(function(l){return l&&l.reqId===id;}))hist.push({start:x.from,end:x.to,type:x.type,reqId:id});
        up={leaves:hist};if(x.to>=opsNow().date&&(!c.leaveEnd||x.from<=c.leaveEnd||c.leaveEnd<opsNow().date)){up.leaveStart=x.from;up.leaveEnd=x.to;}
        W.push({col:col,id:cid,data:Object.assign({},up,{leaves:fbKeep(cr,'leaves',hist.slice((Array.isArray(c.leaves)?c.leaves:[]).length))}),raw:cr});
      }
    }
    // 403 ممكن تكون إعادة محاولة لقرار انحفظ فعلاً (ما عاد «ينتظر»)، فنقرا قبل ما نقول خطأ
    try{await fbTx(W);break;}catch(e){if(e&&(e.conflict||e.status===403)&&k<2){err=e;continue;}throw e;}
  }
  Object.assign(x,lv);if(up)Object.assign(s.emp||s,up);
}
// ── من جوال الموظف ──
async function attMeLeaves(){
  var s=curStaff,box=document.getElementById('att-me-leaves');if(!box)return;
  await loadLists();
  try{
    var mine=await opsQuery('attLeaves',[['subId','EQUAL',s.subId]]);
    mine.sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});
    window._attMine=mine;
    var lb=await lbMine(s,mine),bals=listItems('leaveTypes').filter(function(x){return x.bal!=null&&x.bal!==''&&!(LB_ON&&x.id===lbCfg().type);});
    box.innerHTML=lbMineHtml(s)+'<div class="sechd">'+L('إجازاتي','My leaves')+'</div>'+
      (bals.length?'<div class="card mb-8">'+bals.map(function(x){var b=attLvBal(x.id);return '<div class="cur-default ops-row"><span class="flex-1">'+esc(L(x.name,x.nameEn||x.name))+'</span><span class="fs-12">'+attLvBalTxt(b)+'</span></div>';}).join('')+'</div>':'')+(mine.length?mine.slice(0,6).map(function(x){
      var st=x.status==='approved'?L('موافق عليها','Approved'):x.status==='rejected'?L('مرفوضة','Rejected'):x.status==='hr'?L('وافق مديرك، وبانتظار الموارد البشرية','Manager approved, waiting for HR'):L('بانتظار الموافقة','Pending');
      var c=x.status==='approved'?'#16A34A':x.status==='rejected'?'#DC2626':'#D97706';
      var t=['',listName('leaveTypes',x.type),listNameEn('leaveTypes',x.type)];
      return '<div class="cur-default ops-row"><span class="flex-1">'+esc(L(t[1],t[2]))+' · '+rsD(x.from)+L(' ← ',' → ')+rsD(x.to)+(x.addByName?'<span class="d-block fs-12 c-text-2">'+L('أضافها ','Added by ')+esc(x.addByName)+'</span>':'')+'</span><b style="font-size:12px;color:'+c+';">'+st+'</b></div>';}).join(''):'<div class="fs-12 c-text-3">'+L('لا توجد طلبات','No requests')+'</div>');
  }catch(e){box.innerHTML='';}
}
// رصيد الإجازة السنوي: الرصيد من «أنواع الإجازات»، والمستخدم = الموافق عليها من نفس النوع هالسنة
function attLvBal(type){
  var x=listItems('leaveTypes').find(function(i){return i.id===type;});if(!x||x.bal==null||x.bal==='')return null;
  var y=opsNow().date.slice(0,4),used=0;
  (window._attMine||[]).forEach(function(l){if(l.type!==type||l.status!=='approved')return;
    var f=l.from>y+'-01-01'?l.from:y+'-01-01',t=l.to<y+'-12-31'?l.to:y+'-12-31';if(t>=f)used+=attDays(f,t);});
  return {bal:+x.bal,used:used,left:Math.max(0,+x.bal-used)};
}
function attLvBalTxt(b){return b?L('الرصيد ','Balance ')+b.bal+' · '+L('المستخدم ','Used ')+b.used+' · <b>'+L('المتبقي ','Left ')+b.left+'</b>':'';}
// نوع الإجازة اللي له رصيد يتجمّع (js/leavebal.js)
function attLbFor(type){var b=curStaff&&curStaff._lb;return b&&type===lbCfg().type?b:null;}
function attLvBalShow(){
  var c=attLbFor(document.getElementById('lv-type').value),f=document.getElementById('lv-from').value,t=document.getElementById('lv-to').value,d=f&&t&&t>=f?attDays(f,t):0,x=!!c&&d>c.ok,k=document.getElementById('fok'),nl=document.getElementById('lv-nl');
  if(k)k.textContent=x?L('إرسال طلب استثناء','Send exception request'):L('إرسال','Send');if(nl)nl.textContent=x?L('سبب الاستثناء','Reason for the exception'):L('ملاحظة (اختياري)','Note (optional)');
  if(c){var e0=document.getElementById('lv-bal');e0.style.display='';e0.innerHTML=L('المتاح لك حالياً ','Available to you now: ')+'<b>'+L(arC(c.ok,'يوم'),c.ok+' days')+'</b>'+(x?'<div class="c-warn fw-700 mt-4">'+L('طلبك '+arC(d,'يوم')+'، أكثر من المتاح. يُحال إلى مديرك كطلب استثناء، والسبب مطلوب.','You asked for '+d+' days, more than you have. It goes to your manager as an exception, so write the reason.')+'</div>':'');return;}
  var el=document.getElementById('lv-bal'),b=attLvBal(document.getElementById('lv-type').value);if(el){el.innerHTML=b?attLvBalTxt(b)+' '+L('(بالأيام)','(days)'):'';el.style.display=b?'':'none';}}
function attLeaveForm(){
  var t=opsNow().date;
  showM('<div class="shtitle">'+L('طلب إجازة','Leave request')+'</div>'+
    '<label class="flbl">'+L('النوع','Type')+'</label><select class="finp" id="lv-type" onchange="attLvBalShow()">'+listItems('leaveTypes').map(function(x){return '<option value="'+UI.attr(x.id)+'">'+esc(L(x.name,x.nameEn||x.name))+'</option>';}).join('')+'</select>'+
    '<div id="lv-bal" class="fs-12 c-brand bg-brand-tint p-6-10 r-8 mb-8"></div>'+
    '<div class="d-grid cols-1fr-1fr gap-8"><div><label class="flbl">'+L('من','From')+'</label><input type="date" class="finp" id="lv-from" value="'+t+'" onchange="attLvBalShow()"/></div><div><label class="flbl">'+L('إلى','To')+'</label><input type="date" class="finp" id="lv-to" value="'+t+'" onchange="attLvBalShow()"/></div></div>'+
    '<label class="flbl" id="lv-nl" for="lv-note">'+L('ملاحظة (اختياري)','Note (optional)')+'</label><textarea class="finp" id="lv-note" rows="2" maxlength="300"></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">'+L('إلغاء','Cancel')+'</button><button class="fok" id="fok" onclick="attSendLeave()">'+L('إرسال','Send')+'</button></div>');
  attLvBalShow();
}
async function attSendLeave(){
  var s=curStaff,f=document.getElementById('lv-from').value,t=document.getElementById('lv-to').value;
  if(!f||!t||t<f){alert(L('الرجاء اختيار تاريخ صحيح','Choose valid dates'));return;}
  var d=attDays(f,t);if(d>60){alert(L('أقصى طلب 60 يوماً','Maximum 60 days'));return;}
  var lc=attLbFor(document.getElementById('lv-type').value),exc=!!lc&&d>lc.ok,bl=lc?null:attLvBal(document.getElementById('lv-type').value);
  if(exc&&!document.getElementById('lv-note').value.trim()){alert(L('سبب الاستثناء مطلوب','Write the reason for the exception'));return;}
  if(bl&&d>bl.left&&!confirm(L('الأيام ('+d+') أكثر من المتبقي ('+bl.left+'). تأكيد إرسال الطلب؟','Days ('+d+') exceed your remaining balance ('+bl.left+'). Send anyway?')))return;
  document.getElementById('fok').disabled=true;
  try{
    await fbAdd('attLeaves',Object.assign(exc?{exc:true}:{},{subId:s.subId,name:s.name,supervisorId:s.supervisorId||'',branchName:s.branchName||'',type:document.getElementById('lv-type').value,from:f,to:t,days:d,
      note:document.getElementById('lv-note').value.trim(),status:'pending',at:attNowIso()}));
    closeM();opsCelebrate(L('طلب الإجازة','Leave request'));attMeLeaves();
  }catch(e){alert(L('تعذّر الإرسال: ','Could not send: ')+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}
