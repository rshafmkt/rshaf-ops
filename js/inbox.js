// ══ جرس التنبيهات + «عليك الحين» في الرئيسية ══
// التنبيهات تنحسب من البيانات اللي يقدر المستخدم يقراها أصلاً (مهامه، طلباته، شكاويه، التقويم)، فكل واحد يشوف اللي يخصه بس
// وما نحتاج نكتب تنبيه لكل حركة. تنبيهات السكربت (notifications: التصعيد، نفاد المنتجات، التعاميم) تدخل معها.
// المقروء ينحفظ في badgeSeen (section = 'bell') فيبقى مقروء على كل أجهزته: {userId, section, ts: «الكل مقروء لين هالوقت», keys: [اللي فتحها بعده]}
// عنصر: {k: مفتاح ثابت, at: وقته, title, text, tone, home: 'late'|'wait'|undefined, open: دالة تفتحه}
var IB_EVERY=15*60*1000, IB_DAYS=14;
var _ib={me:'',src:{},seen:null,timer:null,last:0,busy:{}};
function _ibSince(){return new Date(Date.now()-IB_DAYS*864e5).toISOString();}
function _ibHas(m){if(m==='team_tasks')return orgTT(curUser);return curRole==='super'||(!!curUser&&(curUser.modules||[]).indexOf(m)!==-1);}
function _ibIso(ms){return isNaN(ms)?'':new Date(ms).toISOString();}
function _ibLast(l){return (l&&l.length&&l[l.length-1])||{};}

var IB_SRC={
  // تنبيهات السكربت
  nf:async function(me){
    var L=await opsQuery('notifications',[['toId','EQUAL',me],['seen','EQUAL',false]]);_nf=L;
    return L.map(function(n){return {k:'nf:'+n.id,at:n.at||'',title:n.title||'تنبيه',text:n.text||'',tone:'bad',nf:n.id,sec:ntNfSec(n),open:function(){nfOpen(n.id);}};});
  },
  // مهام الفريق
  tt:async function(){
    if(!_ibHas('team_tasks'))return [];
    var me=_ttMe(),out=[],since=_ibSince();
    (await _ttLoad()).forEach(function(t){
      var gm=curRole!=='super'||ntTeamGm(t); // مهام الأقسام عند مدرائها، والرئيس التنفيذي يوصله اللي كلّف فيه أو اللي ما فوقه مدير
      var l=_ibLast(t.log),due=_ttDueMs(t),mine=t.assigneeId===me,open=function(){ibOpenRef('teamTasks',t.id);};
      var add=function(k,at,title,tone,home,text){out.push({k:'tt:'+t.id+':'+k,at:at||t.updatedAt||t.createdAt||'',title:title,text:text||t.title||'',tone:tone,home:home,open:open});};
      if(mine&&t.status!=='done'){
        if(ttIsLate(t))add('late:'+t.due,_ibIso(due),'مهمة متأخرة عليك','bad','late');
        else if(ttIsSoon(t))add('soon:'+t.due,_ibIso(due-TT_SOON),'متبقٍّ أقل من 24 ساعة على التسليم','warn','wait');
        if(t.status==='new')add('new:'+(l.at||''),l.at||t.createdAt,'أُسندت لك مهمة جديدة','info',ttIsLate(t)||ttIsSoon(t)?'':'wait');
        if(t.status==='fix')add('fix:'+(l.at||''),l.at,'أُعيدت إليك مهمة للتعديل','warn',ttIsLate(t)||ttIsSoon(t)?'':'wait');
      }
      if(mine&&t.status==='done'&&l.by!==me&&(t.doneAt||'')>since)add('done:'+t.doneAt,t.doneAt,'تم اعتماد مهمتك','ok');
      if(t.status==='review'&&gm&&_ttCanReview(t))add('rv:'+(t.submittedAt||''),t.submittedAt,'مهمة بانتظار اعتمادك','warn','wait',(t.title||'')+' · '+(t.assigneeName||''));
      else if(t.status==='review'&&!gm&&ntOld(t.submittedAt))add('rv24:'+(t.submittedAt||''),ntOldAt(t.submittedAt),'مهمة فريق بانتظار اعتماد مديرها'+NT_LATE_TX,'warn','wait',(t.title||'')+' · '+(t.assigneeName||''));
      // زميل أسند لزميل في القسم: يوصل مدير القسم سطر مرة وحدة، عشان يكون على اطلاع
      if(_ttIsMgr()&&gm&&!mine&&t.status==='new'&&_ttFrom(t)&&t.createdBy!==me&&!/^(super|admin)$/.test(t.createdBy||'')&&(t.createdAt||'')>since)add('peer',t.createdAt,'أسند '+_ttFrom(t)+' مهمة إلى '+(t.assigneeName||''),'info','',t.title||'');
      if(_ttIsMgr()&&gm&&!mine&&t.status!=='review'&&ttIsLate(t))add('tlate:'+t.due,_ibIso(due),'مهمة متأخرة على الفريق','bad','late',(t.title||'')+' · '+(t.assigneeName||''));
    });
    return out;
  },
  // الطلبات: أول مرة كلها، وبعدها اللي تغيّر بس (توفير لحد القراءة المجاني)
  req:async function(me){
    await ntReady();
    if(typeof dgLoad==='function')await dgLoad();
    var docs=_fbCacheDocs('requests');
    if(!docs||!_reqCfg||_reqList.length!==docs.length)await _reqLoad();
    if(docs&&_reqScoped())await _reqLoad(true); // القسم الإداري: طلباته بس، وعددها قليل
    else if(docs){
      var mx=docs.reduce(function(a,r){return (r.updatedAt||'')>a?r.updatedAt:a;},''),t=Date.parse(mx);
      var nw=await opsQuery('requests',[['updatedAt','GREATER_THAN',_ibIso(isNaN(t)?0:t-10*60000)]]);
      docs=_fbCacheDocs('requests')||docs;
      nw.forEach(function(r){[docs,_reqList].forEach(function(arr){var x=arr.find(function(y){return y.id===r.id;});if(x)Object.assign(x,r);else arr.push(r);});});
    }
    var out=[],since=_ibSince(),W={pending:'طلب بانتظار موافقتك',in_progress:'طلب بانتظار تنفيذك',done:'طلب بانتظار تأكيد الإغلاق',needs_info:'طلب يحتاج إلى توضيح منك'};
    _reqList.forEach(function(r){
      var logs=(r.log||[]).filter(function(x){return !/💬/.test(x.act||'');}),l=_ibLast(logs),od=_reqOverdue(r),nm='#'+(r.no||'')+' '+(r.title||''),open=function(){ibOpenRef('requests',r.id);};
      if(_reqNeedsMe(r,me)&&W[r.status])out.push({k:'rq:'+r.id+':'+r.status+':'+(r.step||0)+(od?':late':''),at:l.at||r.createdAt||'',title:W[r.status]+(od?' (متأخر)':''),text:nm+(r.branchName?' · '+r.branchName:''),tone:od?'bad':'warn',home:od?'late':'wait',open:open});
      else if(curRole==='super'&&/^(pending|in_progress)$/.test(r.status)&&!(r.certSubId&&r.taskId)&&ntGone(_reqCurrentWho(r)))out.push({k:'rg:'+r.id+':'+r.status+':'+(r.step||0),at:l.at||r.createdAt||'',title:'طلب متوقف: دخول المسؤول عنه موقوف',text:nm+' · '+_reqWhoName(_reqCurrentWho(r)),tone:'warn',home:'wait',open:open});
      else if(r.requesterId===me&&!(curRole==='super'&&r.auto)&&l.by&&l.by!==me&&(l.at||'')>since)out.push({k:'rm:'+r.id+':'+l.at,at:l.at,title:'طلبك: '+((REQ_ST[r.status]||{}).n||l.act||''),text:nm+(l.byName?' · '+l.byName:''),tone:r.status==='rejected'?'bad':'ok',open:open});
      if(_reqCmtUnreadFor(r,me))out.push({k:'rc:'+r.id+':'+(r.lastCommentAt||''),at:r.lastCommentAt||'',title:'تعليق جديد على طلب',text:nm,tone:'info',open:open});
    });
    return out;
  },
  // المهام (مشرفين الفروع) والاعتماد للمدير العام
  tk:async function(me){
    await ntReady();
    if(typeof dgLoad==='function')await dgLoad();
    var L=await tkFetch(),out=[];_tasks=L;_tasksLoaded=true;
    L.forEach(function(t){
      if(_taskClosed(t))return;
      var l=_ibLast(t.log),open=function(){ibOpenRef('tasks',t.id);},cor=!!t.needsProof; // التصحيحية لها شريطها في الرئيسية
      if(t.empId===me&&t.status!=='pending_approval'){
        var late=_taskOverdue(t),due=_taskDue(t).due;
        if(late)out.push({k:'tk:'+t.id+':late',at:_ibIso(due),title:'مهمة متأخرة عليك',text:t.title||'',tone:'bad',home:cor?'':'late',open:open});
        else if(t.status==='returned')out.push({k:'tk:'+t.id+':ret:'+(l.at||''),at:l.at||'',title:'أُعيدت إليك مهمة للتعديل',text:t.title||'',tone:'warn',home:cor?'':'wait',open:open});
        else if(due-Date.now()<864e5)out.push({k:'tk:'+t.id+':soon',at:_ibIso(due-864e5),title:'متبقٍّ أقل من 24 ساعة على المهمة',text:t.title||'',tone:'warn',home:cor?'':'wait',open:open});
        else if(t.status==='pending')out.push({k:'tk:'+t.id+':new',at:t.createdAt||'',title:'مهمة جديدة',text:t.title||'',tone:'info',open:open});
      }
      // المدير العام ينتظره اللي مراجعه «الإدارة» أو دخوله موقوف، والمراجع أو بديله ينتظره اللي له
      if(t.status==='pending_approval'&&(curRole==='super'?(t.reviewerId||'admin')==='admin'||ntGone(t.reviewerId):_tfMyReview(t)))
        out.push({k:'tk:'+t.id+':rv:'+(t.submittedAt||l.at||''),at:t.submittedAt||l.at||'',title:'مهمة بانتظار اعتمادك',text:(t.title||'')+(_tfWho(t.empId)?' · '+_tfWho(t.empId):''),tone:'warn',home:cor&&curRole!=='super'?'':'wait',open:open});
      else if(t.status==='pending_approval'&&curRole==='super'&&ntOld(t.submittedAt||l.at))out.push({k:'tk:'+t.id+':rv24:'+(t.submittedAt||l.at||''),at:ntOldAt(t.submittedAt||l.at),title:'مهمة بانتظار اعتماد '+(_tfWho(t.reviewerId)||'المراجع')+NT_LATE_TX,text:(t.title||'')+(_tfWho(t.empId)?' · '+_tfWho(t.empId):''),tone:'warn',home:'wait',open:open});
    });
    return out;
  },
  // الشكاوى
  cm:async function(me){
    var out=[],since=_ibSince(),mgr=cmIsMgr()&&acCan('complaints','R'),L;
    var qs=[];if(mgr)qs.push(opsQuery('complaints',[['updatedAt','GREATER_THAN',since]]));if(curRole!=='super')qs.push(opsQuery('complaints',[['assigneeId','EQUAL',me]]));
    var ids={};L=[].concat.apply([],await Promise.all(qs)).filter(function(c){if(ids[c.id])return false;ids[c.id]=1;return true;});
    L.forEach(function(c){
      var l=_ibLast(c.log),urg=c.urg==='urgent',tx='#'+(c.no||'')+' · '+(c.branchName||'')+' · '+(c.desc||'').slice(0,70),open=function(){ibOpenRef('complaints',c.id);};
      if(c.assigneeId===me&&c.status==='new')out.push({k:'cm:'+c.id+':new:'+me,at:c.createdAt||'',title:urg?'شكوى عاجلة مسندة لك':'شكوى جديدة مسندة لك',text:tx,tone:urg?'bad':'warn',open:open});
      else if(mgr&&l.by&&l.by!==me&&(l.at||'')>since)out.push({k:'cm:'+c.id+':'+l.at,at:l.at,title:c.status==='new'&&(c.log||[]).length===1?(urg?'شكوى عاجلة جديدة':'شكوى جديدة'):'شكوى: '+(CM_ST[c.status]||[c.status])[0],text:tx+(l.byName?' · '+l.byName:''),tone:c.status==='resolved'?'ok':urg?'bad':'info',open:open});
    });
    return out;
  },
  // التقويم: نفس مصدر شريط التقويم (calReminders)، والمهام فيه تجي من مصادرها فوق
  cal:async function(){
    var r=await calReminders(),t=opsNow().date;
    return r.fresh.map(function(e){return {k:'cal:'+e.id+':'+e.at,at:e.at,title:'جديد في التقويم',text:e.title||'',tone:'info',open:calOpenAny};})
      .concat(r.coming.filter(function(e){return e.type==='event';}).map(function(e){return {k:'cald:'+e.date+':'+e.title,at:_ibIso(Date.parse(e.date+'T00:00:00+03:00')-2*864e5),title:e.date===t?'اليوم في التقويم':e.date===opsAddDays(t,1)?'غداً في التقويم':'بعد يومين في التقويم',text:e.title||'',tone:'info',open:calOpenAny};}));
  },
  // حركات الفروع: الأعطال والإكسبير والتالف (لمشرف الفرع والمدير العام)
  brx:async function(me){
    await ntReady();
    if(curRole!=='super'&&(_isAdmUser()||supType(curUser)==='quality'))return [];
    var mine=function(x){if(curRole==='super')return !ntBranchOwned(x.branchId); // لمشرف الفرع، وللرئيس التنفيذي لو الفرع بدون مشرف
     var b=_reqBranchInfo(x.branchId);return !!b&&b.owner===me;};
    var q=await Promise.all([opsQuery('faultReports',[['status','EQUAL','new']]),opsQuery('waste',[['status','EQUAL','pending']])]),out=[];
    var open=function(tab,x){return function(){BX.tab=tab;if(x.date&&x.date<(BX.from||opsAddDays(opsNow().date,-6)))BX.from=x.date;if(curRole==='super')modClick('branch_ops','بلاغات الفروع','');else supModById('branch_ops');};};
    // بلاغ عند مشرفه من أكثر من 24 ساعة: يظهر للمدير العام سطر واحد لكل نوع، مو كومة
    if(curRole==='super')[[q[0],'flt','fault','بلاغ عطل','بلاغات أعطال','bad','wait'],[q[1],'wst','waste','حالة منتج منتهٍ أو تالف','حالات منتجات منتهية أو تالفة','warn','']].forEach(function(z){
      var O=z[0].filter(function(x){return !mine(x)&&ntOld(x.at);}).sort(function(a,b){return String(a.at||'').localeCompare(String(b.at||''));}),x=O[O.length-1];if(!x)return;
      var B=O.map(function(y){return y.branchName||'';}).filter(function(n,i,a){return n&&a.indexOf(n)===i;});
      out.push({k:z[1]+'24:'+x.id,at:ntOldAt(x.at),title:(O.length>1?z[4]+' ('+O.length+')':z[3])+' بلا رد من المشرف'+NT_LATE_TX,text:O.length>1?B.slice(0,4).join('، ')+(B.length>4?' +'+(B.length-4):''):(x.title||x.itemNameText||x.itemName||'')+' · '+(x.branchName||''),tone:z[5],home:z[6],open:open(z[2],O[0])});});
    q[0].filter(mine).forEach(function(x){out.push({k:'flt:'+x.id,at:x.at||'',title:'بلاغ عطل جديد',text:(x.title||'')+' · '+(x.branchName||''),tone:'bad',home:'wait',open:open('fault',x)});});
    q[1].filter(mine).forEach(function(x){out.push({k:'wst:'+x.id,at:x.at||'',title:'منتج منتهٍ أو تالف بانتظار التسجيل',text:(x.itemNameText||x.itemName||'')+' · '+(x.branchName||''),tone:'warn',open:open('waste',x)});});
    return out;
  },
  // طلبات إجازة من الجوال: موظفين الفرع لمشرفهم، وموظفين القسم لمديرهم، والكل للمدير العام
  lv:async function(me){
    await ntReady();
    var L=[],W=[]; // W: ينتظر غير الرئيس التنفيذي من أكثر من 24 ساعة
    var hr=(await attLvLoad())==='hr',q=function(f){return opsQuery('attLeaves',f).catch(function(){return [];});};
    if(hr&&!(subs||[]).length&&(curRole==='super'||!_isAdmUser()||attAll()))try{subs=await fbGet('subEmployees');}catch(e){}
    var PP=null;if(hr&&curRole!=='super'&&_isAdmUser()&&attAll())try{PP=await fbGet('employees');}catch(e){} // الموارد البشرية محمّل عندها قسمها بس
    var gmx=function(x,o){return hr&&typeof attLvGm==='function'&&attLvGm(x,o,PP);},ALL=[];
    // المدير العام في مسار الموارد البشرية: اللي ما فوقه مدير، والنهائي لو ما فيه حساب موارد بشرية أو الطلب لصاحبه
    if(curRole==='super'){var A=L=await opsQuery('attLeaves',[['status','EQUAL','pending']]);
      if(!hr)L=L.filter(function(x){return String(x.subId).indexOf('emp_')===0||!ntHere(x.supervisorId);}); // موظف الفرع عند مشرفه
      if(hr){var H=_ntLive().filter(function(e){return (e.modules||[]).indexOf('att_all')>=0;}).map(function(e){return 'emp_'+e.id;}),P=orgAll();
        var F=await q([['status','EQUAL','hr']]);A=ALL=A.concat(F);
        L=L.filter(function(x){if(gmx(x,A))return true;var p=String(x.subId).indexOf('emp_')===0?P.find(function(y){return 'emp_'+y.id===x.subId;}):null,h=p&&orgHeadAbove(p);return p?!h||!ntHere(h.id):!ntHere(x.supervisorId);})
          .concat(F.filter(function(x){return gmx(x,A)||!H.some(function(i){return i!==x.subId;});}));}
      W=A.filter(function(x){return L.indexOf(x)<0&&ntOld(x.status==='hr'?x.headAt||x.at:x.at);});}
    else{
      // مدير القسم ما يقرا إلا فريقه وطلباته هو. والمتعارضة مع غيرهم تنكشف عند الموارد البشرية وتروح للرئيس التنفيذي
      var O=!hr?[]:_isAdmUser()&&!attAll()?await q([['subId','EQUAL','emp_'+me]]):(await q([['status','EQUAL','pending']])).concat(await q([['status','EQUAL','hr']])); // للتعارض
      if(!_isAdmUser())L=await opsQuery('attLeaves',[['supervisorId','EQUAL',me],['status','EQUAL','pending']]);
      if(hr&&attAll())L=L.concat((await q([['status','EQUAL','hr']])).filter(function(x){return x.subId!=='emp_'+me;}));
      if(hr)(await Promise.all((await orgLoadTeam()).map(function(e){return q([['subId','EQUAL','emp_'+e.id]]);}))).forEach(function(x){O=O.concat(x);L=L.concat(x.filter(function(y){return y.status==='pending';}));});
      if(hr)L=L.filter(function(x){return !gmx(x,O.concat(L));}); // المتعارضة عند الرئيس التنفيذي
    }
    return L.concat(W).map(function(x){var w=W.indexOf(x)>=0;return {k:(w?'lv24:':'lv:')+x.id+(w&&x.status==='hr'?':hr':''),at:w?ntOldAt(x.status==='hr'?x.headAt||x.at:x.at):x.at||'',title:!w&&curRole==='super'&&gmx(x,ALL)?'طلب إجازة متعارض بانتظار قرارك':w?'طلب إجازة بلا رد من '+(x.status==='hr'?'الموارد البشرية':'المدير المباشر')+NT_LATE_TX:x.addByName?'إجازة أضافها '+x.addByName+' بانتظار ردك':'طلب إجازة بانتظار ردك',text:(x.name||'')+' · '+(x.days?arC(+x.days,'يوم'):'')+' من '+(x.from?rsD(x.from):''),tone:'warn',home:'wait',open:function(){_att.tab='leaves';if(curRole==='super')modClick('attendance','الحضور والانصراف','');else supModById('attendance');}};});
  },
  // إقفالات الدخل: سطر واحد بالعدد (للمدير العام واللي عنده قسم الدخل)
  inc:async function(){
    if(!_ibHas('income'))return [];
    var L=(await opsQuery('incomeShifts',[['date','GREATER_THAN_OR_EQUAL',opsAddDays(opsNow().date,-1)]])).filter(function(x){return x.status==='new'||x.status==='read';});if(!L.length)return [];
    var mx=L.reduce(function(a,x){return (x.at||'')>a?x.at:a;},'');
    return [{k:'inc:'+mx,at:mx,title:'إقفالات دخل بانتظار المراجعة',text:'إقفالات من أمس واليوم: '+L.length,tone:'info',home:'',open:function(){if(curRole==='super')modClick('income','الدخل اليومي','');else supModById('income');}}];
  },
  // انتهاء وثائق الشركة والإقامات والعقود (js/licenses.js)
  doc:function(){return docAlerts();},
  // طلبات الشراء للمدير العام، والجديد منها لمسؤول المشتريات (يجمع عروضه)
  pur:async function(){
    var pm=curRole!=='super'&&_ibHas('purchasing_mgr');if(curRole!=='super'&&!pm)return [];
    return (await opsQuery('purchaseRequests',pm?[['status','EQUAL','new']]:[['status','IN',['new','quoted']]])).map(function(p){
      return {k:'pur:'+p.id+':'+p.status,at:p.updatedAt||p.createdAt||'',title:p.status==='quoted'?'طلب شراء وصلت عروضه وبانتظار اعتمادك':'طلب شراء جديد',text:(p.byName||'')+' · '+(p.items||[]).map(function(i){return i.name;}).join('، ').slice(0,70),tone:'warn',home:'wait',open:function(){if(pm)supModById('purchasing');else modClick('purchasing','المشتريات','');}};});
  },
  // أكواد معلنين تيك توك: من شيت كل براند، مرة كل 6 ساعات
  adv:async function(){
    if(!_ibHas('advertisers')||!window.ADS_BRANDS||(curRole==='super'&&ntHasMod('advertisers')))return []; // للتسويق
    var out=[],mem={};try{mem=JSON.parse(localStorage.getItem('rs_adv_free')||'{}');}catch(e){}
    var ks=Object.keys(ADS_BRANDS).filter(function(k){return ADS_BRANDS[k].api;}),go=function(b,id){return function(){ADV.b=b;ADV.focus=id||'';ADV.camp=null;ADV.month='';ADV.sel={};if(curRole==='super')modClick('advertisers','معلنو تيك توك','');else supModById('advertisers');};};
    var ask=async function(k,a){try{return await (await fetch(ADS_BRANDS[k].api,{method:'POST',body:JSON.stringify({action:a,idToken:await _authToken()})})).json();}catch(e){return {};}};
    // كل براند له شيته، فالطلبات تنقرا من الثلاثة سوا. طلبات الاعتماد في الذاكرة فقط، ولا تُحفظ الأسماء على الجهاز
    (await Promise.all(ks.map(async function(k){
      var L=[],m=mem[k],B=ADS_BRANDS[k].name,r=await ask(k,'team_alerts');
      if(r.ok)m=mem[k]={t:m&&m.free===r.data.free?m.t:Date.now(),free:r.data.free,open:!!r.data.open};
      else if(r.error==='طلب غير معروف'&&(!m||Date.now()-m.t>6*36e5)){r=await ask(k,'team_list');if(r.ok)m=mem[k]={t:Date.now(),free:r.data.free,open:!!r.data.open};} // سكربت قديم
      var N=(r.data||{}).news||[],iso=function(t){var d=new Date(String(t||'').replace(' ','T')+(String(t).length>16?'':':00')+'+03:00');return isNaN(d)?'':d.toISOString();};
      // طلب تغيير الفرع لا يصدر إلا من معلن معتمد، فيظهر كل طلب وحده. التسجيلات قد تكثر (أو تُزوّر)، فما زاد عن 5 يظهر في سطر واحد، ويتجدد مع كل تسجيل
      var regs=N.filter(function(n){return n.kind!=='move';}),many=regs.length>5;
      N.forEach(function(n){if(many&&n.kind!=='move')return;
        L.push({k:'advn:'+k+':'+n.id,at:iso(n.at),title:n.kind==='move'?'معلن '+B+' يطلب تغيير الفرع':n.kind==='self'?'معلن '+B+' اختار فرعاً آخر وينتظر الاعتماد':'معلن سابق سجّل في حملة '+B,
          text:n.name+' · '+(n.from?'من '+n.from+' إلى ':'')+n.branch,tone:'warn',home:'wait',open:go(k,n.id)});});
      // مفتاح السطر هو أحدث تسجيل لم يُقرأ، وفتحه يعلّم الكل كمقروء، فاعتمادهم واحداً واحداً لا يعيد التنبيه
      if(many){var key=function(n){return 'advn:'+k+':'+n.id;},seen=(_ib.seen||{}).keys||[],by=regs.slice().sort(function(a,b){return a.at<b.at?1:-1;}),last=by.filter(function(n){return seen.indexOf(key(n))<0;})[0]||by[0];
        L.push({k:key(last),at:iso(last.at),title:regs.length+' من معلني '+B+' بانتظار الاعتماد',text:'تفتح قائمة الطلبات',tone:'warn',home:'wait',open:function(){if(_ib.seen){by.slice(0,150).reverse().forEach(function(n){if(_ib.seen.keys.indexOf(key(n))<0)_ib.seen.keys.push(key(n));});_ibSaveSeen();}go(k,'all')();}});}
      if(m&&m.open&&m.free<10)L.push({k:'adv:'+k+':'+m.free,at:_ibIso(m.t),title:'أكواد معلني '+B+' على وشك الانتهاء',text:'الأكواد المتاحة: '+m.free,tone:'bad',open:go(k)});
      return L;
    }))).forEach(function(L){out=out.concat(L);});
    try{localStorage.setItem('rs_adv_free',JSON.stringify(mem));}catch(e){}
    return out;
  }
};

// ── التشغيل ──
function ibStart(){
  var me=_nfMe();if(!me)return;
  if(_ib.me!==me){ibStop();_ib.me=me;}
  document.documentElement.classList.add('ib-on');
  if(!_ib.timer)_ib.timer=setInterval(function(){if(!document.hidden&&!(window.idleNow&&idleNow()))ibRefresh();},IB_EVERY);
  // الرئيسية تنرسم من جديد كل رجوع لها: نعرض اللي عندنا، ونحدّث لو مر عليه 5 دقايق
  if(Date.now()-_ib.last>5*60000)ibRefresh();else ibPaint();
  if(window.chStart)chStart();
  if(window.psStart)psStart();
}
function ibStop(){clearInterval(_ib.timer);_ib={me:'',src:{},seen:null,timer:null,last:0,busy:{}};document.documentElement.classList.remove('ib-on');var c=document.getElementById('ib-home');if(c)c.remove();if(window.chStop)chStop();if(window.psStop)psStop();}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&_ib.me&&Date.now()-_ib.last>5*60000)ibRefresh();});
if(window.idleOnBack)idleOnBack(function(){if(_ib.me&&Date.now()-_ib.last>5*60000)ibRefresh();});
// only: مصدر واحد بعد أي حركة عليه (ibRefresh('tt'))
async function ibRefresh(only){
  var st=_ib,me=st.me;if(!me)return;
  if(!only)st.last=Date.now();
  await ntReady();
  if(!st.seen)await _ibLoadSeen(st);
  await Promise.all((only?[only]:Object.keys(IB_SRC)).map(async function(s){
    if(st.busy[s])return;st.busy[s]=1;
    try{st.src[s]=await IB_SRC[s](me);}catch(e){console.warn('bell',s,e);}
    st.busy[s]=0;if(st===_ib)ibPaint();
  }));
}
async function _ibLoadSeen(st){
  st.seen={id:'',ts:'',keys:[]};
  try{(await opsQuery('badgeSeen',[['userId','EQUAL',st.me],['section','EQUAL','bell']])).forEach(function(d){if((d.ts||'')>=st.seen.ts)st.seen={id:d.id,ts:d.ts||'',keys:d.keys||[]};});}catch(e){console.warn('bell seen',e);}
}
async function _ibSaveSeen(){
  var s=_ib.seen,d={userId:_ib.me,section:'bell',ts:s.ts,keys:s.keys.slice(-200)};
  try{if(s.id)await fbUp('badgeSeen',s.id,d);else{var r=await fbAdd('badgeSeen',d);s.id=r&&r.name?r.name.split('/').pop():'';}}catch(e){console.warn('bell seen',e);}
}
function ibItems(){
  var out=[];Object.keys(_ib.src).forEach(function(s){(_ib.src[s]||[]).forEach(function(i){if(!i.sec)i.sec=NT_SRC[s]||'oth';out.push(i);});});
  return out.sort(function(a,b){return String(b.at).localeCompare(String(a.at));});
}
function ibUnread(i){if(i.nf)return true;var s=_ib.seen;return !!s&&(i.at||'')>s.ts&&s.keys.indexOf(i.k)<0;}

// ── العرض ──
function _ibBadge(cls,n){document.querySelectorAll('.'+cls+' .ib-n').forEach(function(b){b.textContent=n>9?'9+':n;b.style.display=n?'':'none';});
  document.querySelectorAll('.'+cls).forEach(function(b){b.setAttribute('aria-label',b.title+(n?' ('+n+' جديد)':''));});}
function ibPaint(){_ibBadge('ib-bell',ibItems().filter(ibUnread).length);ibHomeCard();if(window.hkPaint)hkPaint();if(document.getElementById('ib-list'))ibListPaint();}
function _ibWhen(at){return at?_tfTime(at):'';}
function _ibRow(i,un){return '<button type="button" class="ib-row'+(un?' un':'')+'" data-k="'+UI.attr(i.k)+'" onclick="ibOpen(this.getAttribute(\'data-k\'))"><i class="ib-dot ui-'+i.tone+'-t"></i><span><b>'+esc(i.title)+'</b><small>'+esc(i.text)+'</small><em>'+_ibWhen(i.at)+'</em></span></button>';}
function ibShow(){
  showM('<div class="ib-head"><div class="shtitle m-0">التنبيهات</div><span id="ib-allr"></span></div><div id="ib-list"></div><div id="ps-box"></div><div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
  ibListPaint();if(window.psBox)psBox();
  if(Date.now()-_ib.last>60000)ibRefresh();
}
function ibListPaint(){
  var L=ibItems(),n=L.filter(ibUnread).length;
  // اللي ينتظرك أول (المتأخر قبل)، وبعده الباقي حسب القسم
  var row=function(i){return _ibRow(i,ibUnread(i));},late=L.filter(function(i){return i.home==='late';}),mine=late.concat(L.filter(function(i){return i.home==='wait';})),rest=L.filter(function(i){return !i.home;}).slice(0,80);
  var sec=function(t,a){return a.length?'<div class="sechd ib-sh">'+t+' <span>'+a.length+'</span></div>'+a.map(row).join(''):'';};
  document.getElementById('ib-list').innerHTML=L.length?sec('ينتظر إجراءك',mine)+NT_SEC.map(function(s){return sec(s[1],rest.filter(function(i){return i.sec===s[0];}));}).join(''):UI.empty('bell','لا توجد تنبيهات');
  document.getElementById('ib-allr').innerHTML=n?UI.btn({label:'تحديد الكل كمقروء',icon:'check',variant:'soft',small:true,onclick:'ibAllRead(this)'}):'';
}
function _ibMark(i){if(i&&!i.nf&&ibUnread(i)){_ib.seen.keys.push(i.k);_ibSaveSeen();}}
function ibOpen(k){var i=ibItems().find(function(x){return x.k===k;});if(!i)return;_ibMark(i);if(i.nf)_ib.src.nf=_ib.src.nf.filter(function(x){return x.k!==k;});closeM();ibPaint();i.open();}
async function ibAllRead(b){
  if(b)b.disabled=true;
  _ib.seen.ts=new Date().toISOString();_ib.seen.keys=[];
  var nf=(_ib.src.nf||[]).slice(0,60);_ib.src.nf=(_ib.src.nf||[]).slice(60);ibPaint();
  await Promise.all([_ibSaveSeen()].concat(nf.map(function(n){return fbUp('notifications',n.nf,{seen:true,seenAt:new Date().toISOString()}).catch(function(e){console.warn('nf',e);});})));
  if(nf.length)nfHomeAlert();
}
// بطاقة الرئيسية: المتأخر أول، وبعده اللي ينتظرك
function ibHomeCard(){
  var host=curRole==='super'?document.getElementById('mgrid'):document.getElementById('sup-body');if(!host||!host.parentNode)return;
  if(window.hkPaint){var o=document.getElementById('ib-home');if(o)o.remove();return;} // نفس العناصر صارت في ملخص كل مجموعة (js/homekpi.js)
  var L=ibItems(),late=L.filter(function(i){return i.home==='late';}),wait=L.filter(function(i){return i.home==='wait';}),el=document.getElementById('ib-home');
  if(!late.length&&!wait.length){if(el)el.remove();return;}
  if(!el){el=document.createElement('section');el.id='ib-home';host.parentNode.insertBefore(el,host);}
  var sec=function(t,a,cls){if(!a.length)return '';return '<div class="ib-sec '+cls+'">'+t+' <b>'+a.length+'</b></div>'+a.slice(0,3).map(function(i){return _ibRow(i,false);}).join('');};
  var more=Math.max(0,late.length-3)+Math.max(0,wait.length-3);
  el.innerHTML=sec('متأخر',late,'c-bad')+sec('بانتظارك',wait,'c-warn')+(more?'<button type="button" class="ib-more" onclick="ibShowHome()">عرض الباقي ('+more+')</button>':'');
}
function ibShowHome(){
  var L=ibItems().filter(function(i){return i.home;}),f=function(h){return L.filter(function(i){return i.home===h;}).map(function(i){return _ibRow(i,false);}).join('');};
  showM('<div class="shtitle">المتأخر وما ينتظر إجراءك</div>'+(f('late')?'<div class="sechd">متأخر</div>'+f('late'):'')+(f('wait')?'<div class="sechd">بانتظارك</div>'+f('wait'):'')+'<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}

// ── فتح طلب أو مهمة أو شكوى من تنبيه أو رسالة ──
async function ibOpenRef(col,id){
  var no=function(){alert('غير موجود، أو لا توجد صلاحية عليه');};
  try{
    if(col==='requests'){if(!_reqList.some(function(r){return r.id===id;})||!_reqCfg)await _reqLoad(true);var r=_reqList.find(function(x){return x.id===id;});return r&&_reqVisible(r)?openRequest(id):no();}
    if(col==='teamTasks'){if(!_ibHas('team_tasks'))return no();if(!_tt.list.some(function(t){return t.id===id;}))await _ttLoad();if(!_tt.list.some(function(t){return t.id===id;}))return no();if(!_tt.peers.length)await _ttLoadPeers();ttOpenPage();return ttOpen(id);}
    if(col==='tasks'){if(!_tfFind(id)){_tasks=await tkFetch(true);_tasksLoaded=true;}var t=_tfFind(id);return t&&(curRole==='super'||t.empId===curUser.id||t.reviewerId===curUser.id||_tfMyReview(t))?tfDetails(id):no();}
    if(col==='complaints'){
      var c=null;try{c=await attDoc('complaints',id);}catch(e){}
      if(!c)return no();
      if(curRole==='super'){go('pg-cm');await cmInit(document.getElementById('cm-body'));}
      else{supModById('complaints');for(var i=0;i<40&&!cmGet(id);i++)await new Promise(function(z){setTimeout(z,150);});}
      return cmGet(id)?cmOpen(id):no();
    }
  }catch(e){alert('تعذّر الفتح: '+(e.message||''));}
}

// ── الجرس والرسائل في شريط كل صفحة ──
document.addEventListener('DOMContentLoaded',function(){
  var btn=function(cls,t,icon,fn){return '<button type="button" class="icon-btn ib-b '+cls+'" title="'+t+'" aria-label="'+t+'" onclick="'+fn+'">'+UI.icon(icon,19)+'<span class="ib-n" style="display:none"></span></button>';};
  var h=btn('ib-msg','الرسائل','message','chOpenPage()')+btn('ib-bell','التنبيهات','bell','ibShow()');
  document.querySelectorAll('.pg').forEach(function(pg){
    if(['pg-login','pg-branch','pg-att-me'].indexOf(pg.id)>=0)return;
    var tb=pg.querySelector('.topbar'),bb=pg.querySelector('.bbar');
    if(tb&&tb.lastElementChild)tb.lastElementChild.insertAdjacentHTML('afterbegin',h);
    else if(bb)bb.insertAdjacentHTML('beforeend',h);
  });
});
