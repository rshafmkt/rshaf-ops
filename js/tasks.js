// ── تحديث حالات المتأخرة تلقائياً ──
// موعد المهمة = وقت وضعها + (عدد الأيام × 24 ساعة) بالضبط
function _taskDue(t){
  var c=Date.parse(t.createdAt||'');
  if(isNaN(c))c=Date.parse((t.date||bizDate())+'T00:00:00');
  var days=parseInt(t.deadlineDays)||7;
  var due=c+days*864e5;
  return{created:c,due:due,left:due-Date.now(),days:days};
}
function _taskLeftTxt(ms){
  var late=ms<0,a=Math.ceil(Math.abs(ms)/6e4)*6e4,d=Math.floor(a/864e5),h=Math.floor((a%864e5)/36e5),m=Math.max(1,Math.floor((a%36e5)/6e4));
  var hs=function(x){return x===1?'ساعة':x===2?'ساعتين':x+' ساعة';};
  var t=d?(d===1?'يوم':d===2?'يومين':d+' أيام')+(h?' و'+hs(h):''):h?hs(h):m+' دقيقة';
  return late?'متأخر '+t:'متبقي '+t;
}
function _taskDueTxt(due){
  var d=new Date(due);
  return d.toLocaleDateString('ar-SA',{weekday:'long',day:'numeric',month:'numeric'})+' '+d.toLocaleTimeString('ar-SA',{hour:'numeric',minute:'2-digit'});
}
function autoUpdateTaskStatus(tasks){
  return tasks.map(function(t){
    // الحالات الجديدة (قيد التنفيذ، متوقفة، بانتظار الاعتماد...) تبقى زي ما هي، والتأخير يطلع كشارة (_taskOverdue)
    if(t.status!=='pending')return t;
    if(_taskDue(t).left<0){
      return Object.assign({},t,{status:'late'});
    }
    return t;
  });
}

// ══ صفحة المهام عند صالح (مدير) ══
async function initTasksAdminPage(){
  var body=document.getElementById('tasks-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  await Promise.all([loadTasks(), (emps.length?Promise.resolve():fbGet('employees').then(function(r){emps=r;}))]);
  // fill emp selector
  var sel=document.getElementById('tasks-emp-sel');
  if(sel){
    sel.innerHTML='<option value="">كل المشرفين</option>'+emps.map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
    sel.onchange=function(){renderTasksAdmin(body);};
  }
  await recGenerate();
  renderTasksAdmin(body);
}

function renderTasksAdmin(body){
  if(!body)body=document.getElementById('tasks-body');
  var sel=document.getElementById('tasks-emp-sel');
  var filterEmpId=sel?sel.value:'';
  var tasks=autoUpdateTaskStatus(_tasks);

  var h='';
  // ── زر إضافة مهمة ──
  h+='<div class="d-flex gap-8 mb-14">';
  h+='<button onclick="openAddTaskModal()" class="flex-1 p-12 bg-navy c-fff bd-none r-11 fs-14 fw-700 cur-pointer">+ إضافة مهمة</button>';
  h+='<button onclick="openTasksMonthlySummary()" class="p-12-14 bg-surface-2 c-text bd-none r-11 fs-13 fw-600 cur-pointer">'+ic('chart')+'ملخص</button>';
  h+='<button onclick="recOpen()" class="p-12-14 bg-surface-2 c-text bd-none r-11 fs-13 fw-600 cur-pointer">'+ic('calendar')+'شهرية ثابتة</button>';
  h+="</div>";

  // ── ملخص ──
  var filtered=filterEmpId?tasks.filter(function(t){return t.empId===filterEmpId;}):tasks;
  var total=filtered.length;
  var done=filtered.filter(function(t){return t.status==='done';}).length;
  var late=filtered.filter(function(t){return t.status==='late'||_taskOverdue(t);}).length;
  var pending=filtered.filter(function(t){return !_taskClosed(t)&&t.status!=='late'&&!_taskOverdue(t);}).length;
  var waitAp=filtered.filter(function(t){return t.status==='pending_approval';}).length;

  if(total>0){
    h+='<div class="d-grid cols-repeat-4-1fr gap-8 mb-14">';
    h+=_taskStatBox(total,'الكل','#636366');
    h+=_taskStatBox(done,'✓ منجز','#16A34A');
    h+=_taskStatBox(late,'⚠ متأخر','#DC2626');
    h+=_taskStatBox(pending,'⏳ مفتوحة','#D97706');
    h+='</div>';
    if(waitAp)h+='<div class="fs-12 fw-700 c-0d9488 bg-f0fdfa r-10 p-10 ta-center mb-12">'+ic('hourglass')+waitAp+' مهمة بانتظار اعتمادك</div>';
  }

  // ── قائمة المهام حسب المشرف ──
  var empGroups={};
  filtered.forEach(function(t){
    if(!empGroups[t.empId])empGroups[t.empId]=[];
    empGroups[t.empId].push(t);
  });

  if(!filtered.length){
    h+='<div class="empty-st"><div class="fs-40">'+ic('check',0,1)+'</div><div class="fs-13 mt-10">لا توجد مهام بعد</div></div>';
    body.innerHTML=h; return;
  }

  Object.keys(empGroups).forEach(function(empId){
    var emp=emps.find(function(e){return e.id===empId;});
    var empTasks=empGroups[empId].slice().sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');});
    h+='<div class="sechd">'+(emp?emp.name:'مشرف')+'</div>';
    empTasks.forEach(function(t){
      h+=_renderTaskCard(t,true);
    });
  });

  body.innerHTML=h;
}

function _taskStatBox(n,label,color){
  return '<div class="bg-surface r-10 bd-1-solid-border p-10 ta-center">'+
    '<div style="font-size:20px;font-weight:800;color:'+color+';">'+n+'</div>'+
    '<div class="fs-10 c-text-3">'+label+'</div></div>';
}

function _renderTaskCard(t,isAdmin){
  var statusColors={},statusLabels={};Object.keys(TASK_ST).forEach(function(k){statusColors[k]=TASK_ST[k].c;statusLabels[k]=TASK_ST[k].n;});
  var imp=parseInt(t.importance)||0;
  var importanceLabel=imp>0?'−'+imp+' نقطة':'بدون خصم';
  var importanceColor=imp>=10?'#DC2626':imp>=5?'#D97706':'#8E8E93';
  var sc=statusColors[t.status]||'#D97706';
  var sl=statusLabels[t.status]||'معلق';
  var _td=_taskDue(t);
  var daysLeft=_td.left<0?-1:_td.left<864e5?0:1;
  var daysLeftLabel=t.status==='done'?'منجزة':t.status==='not_done'?'لم ينفذ':_taskLeftTxt(_td.left)+' · ينتهي '+_taskDueTxt(_td.due);

  var h='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(t.status==='late'?'#FEE2E2':t.status==='done'?'#DCFCE7':'#E5E5EA')+';padding:12px;margin-bottom:9px;">';
  h+='<div class="d-flex ai-flex-start jc-space-between gap-8">';
  h+='<div class="flex-1">';
  h+='<div class="fs-13 fw-700 c-text mb-3">'+t.title+'</div>';
  if(t.description)h+='<div class="fs-11 c-text-2 mb-4">'+t.description+'</div>';
  h+='<div class="d-flex gap-5 wrap-wrap mt-4">';
  h+='<span style="font-size:10px;background:#FEF3C7;color:'+importanceColor+';padding:2px 7px;border-radius:5px;font-weight:700;">'+importanceLabel+'</span>';
  h+='<span class="fs-10 bg-surface-2 c-text-2 p-2-7 r-5">'+t.deadlineDays+' يوم</span>';
  h+='<span style="font-size:10px;background:'+(daysLeft<0&&t.status==='pending'?'#FEE2E2':'#F2F2F7')+';color:'+(daysLeft<0&&t.status==='pending'?'#DC2626':'#636366')+';padding:2px 7px;border-radius:5px;">'+daysLeftLabel+'</span>';
  h+='</div>';
  if(t.hasFile)h+='<button onclick="openTaskFile(\''+t.id+'\')" class="mt-7 p-6-11 bg-brand-tint c-2563eb bd-none r-7 fs-11 fw-700 cur-pointer">'+ic('paperclip')+'فتح المستند'+(t.fileName?' — '+esc(t.fileName):'')+'</button>';
  h+=_taskAttHtml(t);
  if(t.completedNote)h+='<div class="fs-11 c-brand mt-5">'+ic('edit')+esc(t.completedNote)+'</div>';
  h+=tfReasonHtml(t);
  h+='</div>';
  h+='<div class="ta-center shrink-0">';
  h+='<div style="font-size:11px;font-weight:700;color:'+sc+';background:'+((TASK_ST[t.status]||{}).bg||'#FEF3C7')+';padding:4px 9px;border-radius:6px;white-space:nowrap;">'+sl+'</div>';
  h+=tfBadgesHtml(t);
  h+='</div></div>';

  // ── أزرار التحكم ──
  if(isAdmin){
    h+='<div class="d-flex gap-6 mt-9 bdt-1-solid-border pt-9">';
    h+='<button onclick="changeTaskStatus(\''+t.id+'\',\'done\')" style="flex:1;padding:7px;background:'+(t.status==='done'?'#DCFCE7':'#F2F2F7')+';color:'+(t.status==='done'?'#16A34A':'#636366')+';border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">✓ تم</button>';
    h+='<button onclick="changeTaskStatus(\''+t.id+'\',\'not_done\')" style="flex:1;padding:7px;background:'+(t.status==='not_done'?'#F3F4F6':'#F2F2F7')+';color:'+(t.status==='not_done'?'#6B7280':'#636366')+';border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">✗ لم ينفذ</button>';
    h+='<button onclick="changeTaskStatus(\''+t.id+'\',\'late\')" style="flex:1;padding:7px;background:'+(t.status==='late'?'#FEE2E2':'#F2F2F7')+';color:'+(t.status==='late'?'#DC2626':'#636366')+';border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">⚠ تأخير</button>';
    h+='<button onclick="openTaskAttachModal(\''+t.id+'\')" title="إضافة مرفقات أو روابط" class="p-7-10 bg-brand-tint c-2563eb bd-none r-7 fs-11 cur-pointer">'+ic('paperclip',0,1)+'</button>';
    h+='<button onclick="deleteTask(\''+t.id+'\')" class="p-7-10 bg-bad-soft c-bad bd-none r-7 fs-11 cur-pointer">'+ic('trash',0,1)+'</button>';
    h+='</div>';
    h+=tfActionsHtml(t,true);
  } else {
    // المشرف: يمشّي مهمته بالمسار (ابدأ، أوقف بسبب، أرسل للاعتماد)، ومراجع الإجراء التصحيحي يعتمد أو يرجّع
    h+=tfActionsHtml(t,false);
  }
  h+='</div>';
  return h;
}

// ── مرفقات المهام: ملفات/صور (كل ملف مستند مستقل في taskFiles) + روابط ──
var _tAtt=[];
function _taskAttachFormHtml(){
  return '<label class="flbl">المرفقات (صور أو ملفات — اختياري)</label>'+
    '<label class="ui-drop">'+UI.icon('paperclip',16)+'<span>اختر صور أو ملفات</span>'+
    '<input type="file" multiple accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" hidden onchange="_taskPickFiles(this)"/></label>'+
    '<div id="t-att-list" class="mb-8"></div>'+
    '<label class="flbl">روابط (اختياري — كل رابط في سطر)</label>'+
    '<textarea class="rsz-none h-52 dir-ltr ta-left finp" id="t-links" rows="2" placeholder="https://..."></textarea>';
}
function _taskAttListRender(){
  var el=document.getElementById('t-att-list');if(!el)return;
  el.innerHTML=_tAtt.map(function(f,i){
    return '<div class="ui-file">'+(/^image\//.test(f.type)?'<img src="'+f.data+'" alt=""/>':UI.icon('file',20))+
      '<span>'+esc(f.name)+'</span>'+UI.btn({icon:'x',variant:'danger-soft',small:true,title:'إزالة',onclick:'_tAtt.splice('+i+',1);_taskAttListRender()'})+'</div>';
  }).join('');
}
function _fileToDataUrl(f){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(fr.result);};fr.onerror=function(){rej(new Error('تعذّر قراءة الملف'));};fr.readAsDataURL(f);});}
async function _taskPickFiles(input){
  var files=[].slice.call(input.files||[]);
  for(var i=0;i<files.length;i++){
    var f=files[i];
    try{
      var type=f.type||'application/octet-stream',data;
      if(/^image\//.test(type)&&!/svg/.test(type)){data=await _reqCompress(f);type='image/jpeg';}
      else{
        if(f.size>700*1024)throw new Error('«'+f.name+'» أكبر من 700 كيلوبايت — صغّره أو أرسله كصورة/رابط');
        data=await _fileToDataUrl(f);
        if(!/^data:[^;]+;base64,/.test(data))data='data:'+type+';base64,'+(data.split(',')[1]||'');
      }
      _tAtt.push({name:f.name,type:type,data:data});
    }catch(e){alert(e.message);}
  }
  input.value='';_taskAttListRender();
}
function _taskParseLinks(txt){
  return String(txt||'').split(/[\n\s]+/).map(function(x){return x.trim();}).filter(Boolean).map(function(u){
    if(!/^https?:\/\//i.test(u))u='https://'+u;return u;
  }).filter(function(u){try{new URL(u);return true;}catch(e){return false;}});
}
async function _taskUploadAtt(taskId){
  var out=[];
  for(var i=0;i<_tAtt.length;i++){
    var f=_tAtt[i];
    var r=await fbAdd('taskFiles',{taskId:taskId,name:f.name,type:f.type,data:f.data,at:new Date().toISOString()});
    out.push({fid:r&&r.name?r.name.split('/').pop():'',name:f.name,type:f.type});
  }
  _tAtt=[];
  return out.filter(function(x){return x.fid;});
}
function _taskAttHtml(t){
  var h='',items=[];
  (Array.isArray(t.attachments)?t.attachments:[]).forEach(function(a){
    items.push('<button onclick="openTaskFileDoc(\''+esc(a.fid)+'\',\''+esc(a.name)+'\')" class="p-5-10 bg-brand-tint c-2563eb bd-none r-7 fs-11 fw-700 cur-pointer maxw-100p of-hidden to-ellipsis ws-nowrap">'+(/^image\//.test(a.type||'')?'🖼️ ':'📄 ')+esc(a.name||'مرفق')+'</button>');
  });
  (Array.isArray(t.links)?t.links:[]).forEach(function(u){
    var host='';try{host=new URL(u).hostname.replace(/^www\./,'');}catch(e){host=u;}
    items.push('<a href="'+esc(u)+'" target="_blank" rel="noopener" class="p-5-10 bg-ok-soft c-ok r-7 fs-11 fw-700 td-none">'+ic('link')+esc(host)+'</a>');
  });
  if(items.length)h='<div class="d-flex wrap-wrap gap-6 mt-7">'+items.join('')+'</div>';
  return h;
}
async function openTaskFileDoc(fid,name){
  var w=window.open('','_blank');
  try{
    var d=_fbDoc(await _fbFetch(FB+'/taskFiles/'+encodeURIComponent(fid)+'?key='+KEY));
    var m=/^data:([^;]+);base64,(.*)$/.exec(d.data||'');if(!m)throw new Error('المرفق غير موجود');
    var bin=atob(m[2]),arr=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
    var url=URL.createObjectURL(new Blob([arr],{type:m[1]}));
    if(/^image\/|pdf|text\//.test(m[1])){if(w)w.location.href=url;else window.location.href=url;}
    else{if(w)w.close();var a=document.createElement('a');a.href=url;a.download=name||d.name||'file';document.body.appendChild(a);a.click();a.remove();}
  }catch(e){if(w)w.close();alert('تعذّر فتح المرفق — '+(e.message||''));}
}
// إضافة مرفقات/روابط لمهمة موجودة (الأدمن)
function openTaskAttachModal(taskId){
  var t=_tasks.find(function(x){return x.id===taskId;});if(!t)return;
  _tAtt=[];window._tAttTask=taskId;
  showM('<div class="shtitle">مرفقات — '+esc(t.title)+'</div>'+_taskAttachFormHtml()+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveTaskAttach()">حفظ</button></div>');
}
async function saveTaskAttach(){
  var t=_tasks.find(function(x){return x.id===window._tAttTask;});if(!t)return;
  var links=_taskParseLinks((document.getElementById('t-links')||{}).value);
  if(!_tAtt.length&&!links.length){alert('أضف ملفاً أو رابطاً');return;}
  var btn=document.getElementById('fok');btn.disabled=true;btn.textContent='جاري الرفع...';
  try{
    var att=await _taskUploadAtt(t.id);
    var upd={attachments:(Array.isArray(t.attachments)?t.attachments:[]).concat(att),links:(Array.isArray(t.links)?t.links:[]).concat(links)};
    await fbUp('tasks',t.id,upd);Object.assign(t,upd);
  }catch(e){alert('تعذّر الحفظ — '+(e.message||''));btn.disabled=false;btn.textContent='حفظ';return;}
  closeM();var body=document.getElementById('tasks-body');if(body)renderTasksAdmin(body);
}
// ── إضافة مهمة (صالح) ──
function openAddTaskModal(){
  var empOpts=emps.map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var html='<div class="shtitle">إضافة مهمة</div>';
  html+='<label class="flbl">المشرف</label><select class="finp" id="t-emp"><option value="">— اختر —</option>'+empOpts+'</select>';
  html+='<label class="flbl">عنوان المهمة *</label><input class="finp" id="t-title" placeholder="عنوان المهمة..."/>';
  html+='<label class="flbl">التفاصيل (اختياري)</label><textarea class="rsz-none h-50 finp" id="t-desc" rows="2" placeholder="وصف إضافي..."></textarea>';
  html+='<div class="d-grid cols-1fr-1fr gap-10 mb-4">';
  html+='<div><label class="flbl">المدة (أيام) *</label><input class="finp" id="t-days" type="number" min="1" max="90" value="7"/></div>';
  html+='<div><label class="flbl">قيمة الخصم (اختياري)</label><input class="finp" id="t-imp" type="number" min="0" max="100" placeholder="0 = بدون خصم"/></div>';
  html+='</div>';
  html+=_taskAttachFormHtml();
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveNewTask()">إضافة</button></div>';
  _tAtt=[];
  showM(html);
}


async function saveNewTask(){
  var empId=(document.getElementById('t-emp').value||'').trim();
  var title=(document.getElementById('t-title').value||'').trim();
  var desc=(document.getElementById('t-desc').value||'').trim();
  var days=parseInt(document.getElementById('t-days').value)||7;
  var impVal=document.getElementById('t-imp').value.trim();
  var importance=impVal===''?0:Math.max(0,parseInt(impVal)||0);
  if(!empId){alert('اختر المشرف');return;}
  if(!title){alert('العنوان مطلوب');return;}
  var links=_taskParseLinks((document.getElementById('t-links')||{}).value);
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var data={
    empId:empId,title:title,description:desc,links:links,
    deadlineDays:days,importance:importance,
    status:'pending',
    createdAt:new Date().toISOString(),
    date:bizDate(),
    createdBy:'admin'
  };
  var res=await fbAdd('tasks',data);
  var newId=res&&res.name?res.name.split('/').pop():'t'+Date.now();
  data.id=newId;
  _tasks.push(data);
  if(_tAtt.length&&res&&res.name){
    if(btn)btn.textContent='جاري رفع المرفقات...';
    try{var att=await _taskUploadAtt(newId);if(att.length){await fbUp('tasks',newId,{attachments:att});data.attachments=att;}}
    catch(e){alert('تمت إضافة المهمة لكن تعذّر رفع بعض المرفقات — '+(e.message||'')+'\nتقدر تضيفها من زر 📎 في المهمة');}
  }
  closeM();
  renderTasksAdmin(document.getElementById('tasks-body'));
}

async function changeTaskStatus(taskId,newStatus){
  var t=_tasks.find(function(x){return x.id===taskId;});if(!t)return;
  if(newStatus==='done'&&t.status!=='done'&&t.reqId&&t.certSubId)return certTaskConfirm(taskId); // مهمة شهادة صحية: لازم بيانات الشهادة الجديدة
  var _cu={status:newStatus,updatedAt:new Date().toISOString(),log:tfLogAdd(t,newStatus,'')};
  if(newStatus==='done'&&!t.completedAt)_cu.completedAt=_cu.updatedAt;
  await fbUp('tasks',taskId,_cu);
  Object.assign(t,_cu);
  var body=document.getElementById('tasks-body');
  if(body)renderTasksAdmin(body);
  else{
    var body2=document.getElementById('sup-mod-body');
    if(body2)renderSupTasksPage(body2);
  }
}

async function deleteTask(taskId){
  if(!confirm('حذف هذه المهمة؟'))return;
  var _dt=_tasks.find(function(x){return x.id===taskId;});
  await fbDel('tasks',taskId);
  ((_dt&&_dt.attachments)||[]).forEach(function(a){if(a&&a.fid)fbDel('taskFiles',a.fid).catch(function(){});});
  _tasks=_tasks.filter(function(t){return t.id!==taskId;});
  renderTasksAdmin(document.getElementById('tasks-body'));
}

// ══ صفحة المهام عند المشرف ══
async function initSupTasksPage(body){
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  _tasks=await fbGet('tasks');
  _tasksLoaded=true;
  renderSupTasksPage(body);
}

function renderSupTasksPage(body){
  if(!curUser)return;
  var tasks=autoUpdateTaskStatus(_tasks.filter(function(t){return t.empId===curUser.id&&t.status!=='cancelled';}));
  var done=tasks.filter(function(t){return t.status==='done';}).length;
  var late=tasks.filter(function(t){return t.status==='late'||_taskOverdue(t);}).length;
  var pending=tasks.filter(function(t){return !_taskClosed(t)&&t.status!=='late'&&!_taskOverdue(t);}).length;

  var h=tfReviewSectionHtml();

  // ملخص
  if(tasks.length){
    h+='<div class="d-grid cols-repeat-3-1fr gap-8 mb-14">';
    h+=_taskStatBox(done,'✓ منجز','#16A34A');
    h+=_taskStatBox(late,'⚠ متأخر','#DC2626');
    h+=_taskStatBox(pending,'⏳ معلق','#D97706');
    h+='</div>';
  }

  if(!tasks.length){
    h+='<div class="empty-st"><div class="fs-40">'+ic('check',0,1)+'</div><div class="fs-13 mt-10">لا توجد مهام مسندة إليك</div></div>';
    body.innerHTML=h; return;
  }

  // المتأخرة أولاً
  var isLate=function(t){return t.status==='late'||_taskOverdue(t);};
  if(late>0){h+='<div class="c-bad sechd">⚠ متأخرة ('+late+')</div>';}
  tasks.filter(isLate).forEach(function(t){h+=_renderTaskCard(t,false);});

  if(pending>0){h+='<div class="sechd">'+ic('hourglass')+'مفتوحة ('+pending+')</div>';}
  tasks.filter(function(t){return !_taskClosed(t)&&!isLate(t);}).forEach(function(t){h+=_renderTaskCard(t,false);});

  if(done>0){h+='<div class="c-ok sechd">✓ منجزة ('+done+')</div>';}
  tasks.filter(function(t){return t.status==='done';}).forEach(function(t){h+=_renderTaskCard(t,false);});

  body.innerHTML=h;
}

// المشرف يؤكد تنفيذ مهمة
function supConfirmTask(taskId){
  var ct=(_tasks||[]).find(function(x){return x.id===taskId;});
  if(ct&&ct.reqId&&ct.certSubId)return certTaskConfirm(taskId);
  showM('<div class="shtitle">تأكيد التنفيذ وإرساله للاعتماد</div>'+
    '<label class="flbl">ملاحظة التنفيذ <span class="c-bad">*</span> إجبارية</label>'+
    '<textarea class="rsz-none h-80 finp" id="task-note" rows="3" placeholder="اكتب ما تم تنفيذه..."></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="supSaveTaskDone(\''+taskId+'\')">تأكيد ✓</button></div>');
}

async function supSaveTaskDone(taskId){
  var note=(document.getElementById('task-note').value||'').trim();
  if(!note){alert('الملاحظة إجبارية — اكتب ما تم تنفيذه');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var t=_tasks.find(function(x){return x.id===taskId;});
  // الإضافة 4: تأكيد المشرف يرسلها «بانتظار الاعتماد»، والمدير يعتمدها أو يرجّعها
  var now=new Date().toISOString();
  var update={status:'pending_approval',completedNote:note,submittedAt:now,updatedAt:now,log:tfLogAdd(t,'pending_approval',note)};
  try{await fbUp('tasks',taskId,update);}catch(e){alert('ما انحفظت — '+(e.message||''));if(btn){btn.disabled=false;btn.textContent='تأكيد ✓';}return;}
  if(t)Object.assign(t,update);
  if(t&&typeof eqPrevDone==='function')eqPrevDone(t);
  closeM();
  tfRerender();
}

// ── تقييم المهام في التقييم الشهري ──
function evalTasksRating(emp, year, month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var empTasks=(_tasks||[]).filter(function(t){
    return t.empId===emp.id&&(t.createdAt||t.date||'').startsWith(monthKey);
  });
  if(!empTasks.length)return{noData:true};
  var totalDeductions=0;
  empTasks.forEach(function(t){
    if(t.status==='not_done'||t.status==='late'){
      totalDeductions+=parseInt(t.importance)||5;
    }
  });
  return{total:empTasks.length,deductions:totalDeductions,done:empTasks.filter(function(t){return t.status==='done';}).length,noData:false};
}

// ── ملخص المهام الشهري ──
function openTasksMonthlySummary(){
  var now=new Date();
  var curYear=now.getFullYear();
  var curMonth=now.getMonth();
  // Build month options (last 12 months)
  var monthOpts='';
  for(var i=0;i<12;i++){
    var d=new Date(curYear,curMonth-i,1);
    var y=d.getFullYear();
    var m=d.getMonth();
    var mk=y+'-'+String(m+1).padStart(2,'0');
    var lbl=d.toLocaleDateString('ar',{year:'numeric',month:'long'});
    monthOpts+='<option value="'+mk+'"'+(i===0?' selected':'')+'>'+lbl+'</option>';
  }
  var empOpts='<option value="">كل المشرفين</option>'+emps.map(function(e){return'<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  showM('<div class="shtitle">'+ic('chart')+'ملخص المهام الشهري</div>'+
    '<div class="d-grid cols-1fr-1fr gap-8 mb-12">'+
    '<select class="mb-0 finp" id="ms-month">'+monthOpts+'</select>'+
    '<select class="mb-0 finp" id="ms-emp">'+empOpts+'</select>'+
    '</div>'+
    '<button onclick="renderTasksMonthlySummary()" class="w-100p p-10 bg-navy c-fff bd-none r-9 fs-13 fw-600 cur-pointer mb-12">عرض</button>'+
    '<div id="ms-body"></div>'+
    '<div class="mt-8 fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button>'+
    '<button class="fok" onclick="printTasksSummary()">'+ic('printer')+'طباعة</button></div>');
  renderTasksMonthlySummary();
}

function renderTasksMonthlySummary(){
  var monthKey=(document.getElementById('ms-month')||{value:''}).value;
  var filterEmpId=(document.getElementById('ms-emp')||{value:''}).value;
  var body=document.getElementById('ms-body');
  if(!body||!monthKey)return;

  var tasks=autoUpdateTaskStatus(_tasks).filter(function(t){
    var tDate=(t.createdAt||t.date||'').slice(0,7);
    return tDate===monthKey&&(filterEmpId?t.empId===filterEmpId:true);
  });

  if(!tasks.length){
    body.innerHTML='<div class="ta-center p-20 c-text-3 fs-13">لا توجد مهام في هذا الشهر</div>';
    return;
  }

  // Group by emp
  var groups={};
  tasks.forEach(function(t){
    if(!groups[t.empId])groups[t.empId]={emp:emps.find(function(e){return e.id===t.empId;})||{name:'—'},tasks:[]};
    groups[t.empId].tasks.push(t);
  });

  var h='';
  var grandTotal=0,grandDeduct=0,grandDone=0,grandLate=0,grandPending=0,grandNotDone=0;

  Object.values(groups).forEach(function(g){
    var gTasks=g.tasks;
    var done=gTasks.filter(function(t){return t.status==='done';}).length;
    var late=gTasks.filter(function(t){return t.status==='late';}).length;
    var notDone=gTasks.filter(function(t){return t.status==='not_done';}).length;
    var pending=gTasks.filter(function(t){return t.status==='pending';}).length;
    var deductions=gTasks.reduce(function(s,t){
      return s+((t.status==='not_done'||t.status==='late')&&t.importance>0?parseInt(t.importance)||0:0);
    },0);

    grandTotal+=gTasks.length; grandDeduct+=deductions;
    grandDone+=done; grandLate+=late; grandPending+=pending; grandNotDone+=notDone;

    h+='<div class="bg-surface r-11 p-12 mb-10">';
    h+='<div class="d-flex ai-center jc-space-between mb-8">';
    h+='<div class="fs-13 fw-700">'+g.emp.name+'</div>';
    h+='<div style="font-size:12px;font-weight:800;color:'+(deductions>0?'#DC2626':'#16A34A')+';">'+(deductions>0?'خصم −'+deductions+' نقطة':'بدون خصم')+'</div>';
    h+='</div>';
    // Stats row
    h+='<div class="d-grid cols-repeat-4-1fr gap-6 mb-8">';
    h+='<div class="ta-center bg-ok-soft r-7 p-6"><div class="fs-16 fw-800 c-ok">'+done+'</div><div class="fs-9 c-ok">منجز</div></div>';
    h+='<div class="ta-center bg-bad-soft r-7 p-6"><div class="fs-16 fw-800 c-bad">'+late+'</div><div class="fs-9 c-bad">متأخر</div></div>';
    h+='<div class="ta-center bg-surface-2 r-7 p-6"><div class="fs-16 fw-800 c-text-3">'+notDone+'</div><div class="fs-9 c-text-3">لم ينفذ</div></div>';
    h+='<div class="ta-center bg-warn-soft r-7 p-6"><div class="fs-16 fw-800 c-warn">'+pending+'</div><div class="fs-9 c-warn">معلق</div></div>';
    h+='</div>';
    // Task list
    gTasks.forEach(function(t){
      var sc={done:'#16A34A',late:'#DC2626',not_done:'#6B7280',pending:'#D97706'}[t.status]||'#D97706';
      var sl={done:'✓ منجز',late:'⚠ متأخر',not_done:'✗ لم ينفذ',pending:'⏳ معلق'}[t.status]||'معلق';
      var imp=parseInt(t.importance)||0;
      var deducted=(t.status==='not_done'||t.status==='late')&&imp>0;
      h+='<div class="d-flex ai-center gap-8 p-6-0 bdb-1-solid-border">';
      h+='<div class="fs-11 flex-1 c-text">'+t.title+'</div>';
      if(deducted)h+='<span class="fs-10 c-bad fw-700">−'+imp+'</span>';
      h+='<span style="font-size:10px;font-weight:700;color:'+sc+';">'+sl+'</span>';
      h+='</div>';
      if(t.completedNote)h+='<div class="fs-10 c-brand pr-4 mb-2">↳ '+t.completedNote+'</div>';
    });
    h+='</div>';
  });

  // Grand total
  if(!filterEmpId&&Object.keys(groups).length>1){
    h+='<div class="bg-ink r-11 p-12 mt-4">';
    h+='<div class="fs-13 fw-700 c-fff mb-8">الإجمالي</div>';
    h+='<div class="d-grid cols-repeat-4-1fr gap-6">';
    h+='<div class="ta-center"><div class="fs-16 fw-800 c-ok">'+grandDone+'</div><div class="fs-9 c-text-3">منجز</div></div>';
    h+='<div class="ta-center"><div class="fs-16 fw-800 c-bad">'+grandLate+'</div><div class="fs-9 c-text-3">متأخر</div></div>';
    h+='<div class="ta-center"><div class="fs-16 fw-800 c-text-3">'+grandNotDone+'</div><div class="fs-9 c-text-3">لم ينفذ</div></div>';
    h+='<div class="ta-center"><div style="font-size:16px;font-weight:800;color:'+(grandDeduct>0?'#FF453A':'#30D158')+';">'+(grandDeduct>0?'−'+grandDeduct:'0')+'</div><div class="fs-9 c-text-3">خصم</div></div>';
    h+='</div></div>';
  }

  window._taskSummaryHTML=h;
  body.innerHTML=h;
}

function printTasksSummary(){
  var monthKey=(document.getElementById('ms-month')||{value:''}).value;
  var empId=(document.getElementById('ms-emp')||{value:''}).value;
  var empName=empId?(emps.find(function(e){return e.id===empId;})||{name:'كل المشرفين'}).name:'كل المشرفين';
  var html=window._taskSummaryHTML||'';
  var w=window.open('','_blank','width=800,height=900');
  w.document.write('<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><title>ملخص المهام</title>'+
    '<style>body{font-family:Arial,sans-serif;padding:24px;direction:rtl;color:#1C1C1E;}'+
    'h1{font-size:18px;font-weight:700;color:#1A4A7A;margin-bottom:4px;}'+
    '.sub{font-size:12px;color:#8E8E93;margin-bottom:18px;}'+
    '@media print{button{display:none;}}'+
    '</style></head><body>'+
    '<h1>'+ic('chart')+'ملخص المهام الشهري</h1>'+
    '<div class="sub">'+monthKey+' · '+empName+'</div>'+
    html+
    '<br><button onclick="window.print()" class="w-100p p-12 bg-navy c-fff bd-none r-9 fs-14 fw-700 cur-pointer">'+ic('printer')+'طباعة / حفظ PDF</button>'+
    '</body></html>');
  w.document.close();
}

// ══════════════════════════════════════════════════════════
// نظام التفاعل مع الواتس
// ══════════════════════════════════════════════════════════

var _waGroups={};   // empId -> [{name,id}]
var _waRecords=[];  // ملاحظات مسجلة

async function loadWhatsappData(){
  var res=await Promise.all([fbGet('waGroups'),fbGet('waRecords')]);
  // waGroups: single doc with shared groups list [{id,name}]
  var gDocs=res[0]||[];
  window._waGroupsDoc=gDocs.length?gDocs[0]:null;
  window._waGroupsList=(window._waGroupsDoc&&window._waGroupsDoc.groups)||[];
  _waRecords=res[1]||[];
}

// ══════════════════════════════════════════════════════════════
// المهام الشهرية الثابتة (القسم 7): قالب يتكرر كل شهر.
// المدير العام يضيف القالب (المشرف، العنوان، يوم الفتح، المدة). كل ما يفتح الرئيسية أو صفحة المهام
// وعدّى يوم الفتح، تنفتح مهمة الشهر تلقائي برقم ثابت rec_<القالب>_<الشهر> عشان ما تتكرر.
// ══════════════════════════════════════════════════════════════
var _rec={list:null,busy:false};
async function _recLoad(force){if(!_rec.list||force){try{_rec.list=await fbGet('recurringTasks')||[];}catch(e){_rec.list=[];}}return _rec.list;}
async function recGenerate(){
  if(curRole!=='super'||_rec.busy)return 0;
  _rec.busy=true;var made=0;
  try{
    var tpls=(await _recLoad()).filter(function(t){return t.active!==false&&t.empId&&t.title;});
    if(!tpls.length)return 0;
    var today=opsNow().date,ym=today.slice(0,7),dom=+today.slice(8,10);
    for(var i=0;i<tpls.length;i++){
      var t=tpls[i],day=Math.min(28,Math.max(1,+t.day||1));
      if(t.lastYm===ym||dom<day)continue;
      var id='rec_'+t.id+'_'+ym;
      var data={empId:t.empId,title:t.title,description:t.description||'',links:t.links||[],
        deadlineDays:+t.days||7,importance:+t.importance||0,status:'pending',
        createdAt:new Date().toISOString(),date:ym+'-'+String(day).padStart(2,'0'),createdBy:'recurring',recurringId:t.id,month:ym};
      await fbUp('tasks',id,data);
      await fbUp('recurringTasks',t.id,{lastYm:ym});t.lastYm=ym;
      if(window._tasks&&_tasksLoaded&&!_tasks.some(function(x){return x.id===id;})){data.id=id;_tasks.push(data);}
      made++;
    }
  }catch(e){console.warn('recGenerate',e);}
  finally{_rec.busy=false;}
  if(made&&window.fbToast)fbToast('انفتحت '+made+' مهمة شهرية ثابتة');
  return made;
}
async function recOpen(){
  showM('<div class="shtitle">المهام الشهرية الثابتة</div><div id="rec-body"><div class="load-st">جاري التحميل...</div></div>');
  if(!emps.length){try{emps=await fbGet('employees');}catch(e){}}
  await _recLoad(true);_recRender();
}
function _recRender(){
  var el=document.getElementById('rec-body');if(!el)return;
  var h=UI.note('كل قالب يفتح مهمة للمشرف كل شهر في اليوم المحدد (من 1 لـ 28). المهمة تنفتح أول ما تفتح الرئيسية بعد اليوم ده، ومرة وحدة بس في الشهر.','info');
  h+=UI.btn({label:'+ قالب شهري جديد',block:true,onclick:'recForm()'});
  if(!_rec.list.length)h+=UI.empty('لا توجد مهام شهرية ثابتة بعد');
  _rec.list.slice().sort(function(a,b){return (+a.day||0)-(+b.day||0);}).forEach(function(t){
    var e=emps.find(function(x){return x.id===t.empId;});
    h+='<div class="ui-card mt-8" style="padding:10px 12px"><div class="d-flex jc-between ai-center gap-8"><div><div class="fw-700 fs-13">'+esc(t.title)+'</div>'+
      '<div class="fs-11 c-muted">'+esc(e?e.name:'مشرف غير موجود')+' · يوم '+(+t.day||1)+' كل شهر · مدة '+(+t.days||7)+' أيام'+(t.lastYm?' · آخر فتح '+esc(t.lastYm):'')+'</div></div>'+
      UI.chip(t.active===false?'موقوف':'شغّال',t.active===false?'neutral':'ok')+'</div>'+
      '<div class="d-flex gap-6 mt-8">'+UI.btn({label:'تعديل',variant:'soft',onclick:"recForm('"+t.id+"')"})+
      UI.btn({label:t.active===false?'تشغيل':'إيقاف',variant:'soft',onclick:"recToggle('"+t.id+"')"})+
      UI.btn({label:'حذف',variant:'soft',onclick:"recDel('"+t.id+"')"})+'</div></div>';
  });
  h+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>';
  el.innerHTML=h;
}
function recForm(id){
  var t=id?_rec.list.find(function(x){return x.id===id;}):{};t=t||{};
  var opts=emps.map(function(e){return '<option value="'+e.id+'"'+(e.id===t.empId?' selected':'')+'>'+esc(e.name)+'</option>';}).join('');
  var el=document.getElementById('rec-body');if(!el)return;
  el.innerHTML='<label class="flbl">المشرف *</label><select class="finp" id="rc-emp"><option value="">— اختر —</option>'+opts+'</select>'+
    '<label class="flbl">عنوان المهمة *</label><input class="finp" id="rc-title" value="'+esc(t.title||'')+'" placeholder="مثال: جرد المستودع الشهري"/>'+
    '<label class="flbl">التفاصيل</label><textarea class="finp rsz-none h-50" id="rc-desc">'+esc(t.description||'')+'</textarea>'+
    '<div class="d-grid cols-1fr-1fr gap-10"><div><label class="flbl">يوم الفتح في الشهر (1-28)</label><input class="finp" id="rc-day" type="number" min="1" max="28" value="'+(+t.day||1)+'"/></div>'+
    '<div><label class="flbl">المدة (أيام)</label><input class="finp" id="rc-days" type="number" min="1" max="28" value="'+(+t.days||7)+'"/></div></div>'+
    '<label class="flbl">قيمة الخصم (اختياري)</label><input class="finp" id="rc-imp" type="number" min="0" max="100" value="'+(+t.importance||0)+'"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="_recRender()">رجوع</button><button class="fok" id="rc-ok" onclick="recSave(\''+(id||'')+'\')">حفظ</button></div>';
}
async function recSave(id){
  var v=function(k){return (document.getElementById(k).value||'').trim();};
  var empId=v('rc-emp'),title=v('rc-title');
  if(!empId){alert('اختر المشرف');return;}if(!title){alert('العنوان مطلوب');return;}
  var data={empId:empId,title:title,description:v('rc-desc'),day:Math.min(28,Math.max(1,parseInt(v('rc-day'))||1)),
    days:Math.max(1,parseInt(v('rc-days'))||7),importance:Math.max(0,parseInt(v('rc-imp'))||0),updatedAt:new Date().toISOString()};
  var b=document.getElementById('rc-ok');if(b){b.disabled=true;b.textContent='جاري...';}
  try{
    if(id){await fbUp('recurringTasks',id,data);}
    else{data.active=true;data.createdAt=data.updatedAt;await fbAdd('recurringTasks',data);}
    await _recLoad(true);_recRender();
    var n=await recGenerate();if(n&&document.getElementById('tasks-body'))renderTasksAdmin(document.getElementById('tasks-body'));
  }catch(e){alert('تعذّر الحفظ: '+(e.message||''));if(b){b.disabled=false;b.textContent='حفظ';}}
}
async function recToggle(id){var t=_rec.list.find(function(x){return x.id===id;});if(!t)return;
  await fbUp('recurringTasks',id,{active:t.active===false});t.active=(t.active===false);_recRender();}
async function recDel(id){if(!confirm('حذف القالب؟ المهام اللي انفتحت قبل كده تفضل زي ما هي.'))return;
  await fbDel('recurringTasks',id);_rec.list=_rec.list.filter(function(x){return x.id!==id;});_recRender();}
