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
    if(t.status==='done'||t.status==='not_done')return t;
    if(_taskDue(t).left<0&&t.status!=='late'){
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
  renderTasksAdmin(body);
}

function renderTasksAdmin(body){
  if(!body)body=document.getElementById('tasks-body');
  var sel=document.getElementById('tasks-emp-sel');
  var filterEmpId=sel?sel.value:'';
  var tasks=autoUpdateTaskStatus(_tasks);

  var h='';
  // ── زر إضافة مهمة ──
  h+='<div style="display:flex;gap:8px;margin-bottom:14px;">';
  h+='<button onclick="openAddTaskModal()" style="flex:1;padding:12px;background:#003B72;color:#fff;border:none;border-radius:11px;font-size:14px;font-weight:700;cursor:pointer;">+ إضافة مهمة</button>';
  h+='<button onclick="openTasksMonthlySummary()" style="padding:12px 14px;background:#F2F2F7;color:#1C1C1E;border:none;border-radius:11px;font-size:13px;font-weight:600;cursor:pointer;">📊 ملخص</button>';
  h+="</div>";

  // ── ملخص ──
  var filtered=filterEmpId?tasks.filter(function(t){return t.empId===filterEmpId;}):tasks;
  var total=filtered.length;
  var done=filtered.filter(function(t){return t.status==='done';}).length;
  var late=filtered.filter(function(t){return t.status==='late';}).length;
  var pending=filtered.filter(function(t){return t.status==='pending';}).length;
  var notDone=filtered.filter(function(t){return t.status==='not_done';}).length;

  if(total>0){
    h+='<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">';
    h+=_taskStatBox(total,'الكل','#636366');
    h+=_taskStatBox(done,'✓ منجز','#16A34A');
    h+=_taskStatBox(late,'⚠ متأخر','#DC2626');
    h+=_taskStatBox(pending,'⏳ معلق','#D97706');
    h+='</div>';
  }

  // ── قائمة المهام حسب المشرف ──
  var empGroups={};
  filtered.forEach(function(t){
    if(!empGroups[t.empId])empGroups[t.empId]=[];
    empGroups[t.empId].push(t);
  });

  if(!filtered.length){
    h+='<div class="empty-st"><div style="font-size:40px;">✅</div><div style="font-size:13px;margin-top:10px;">لا توجد مهام بعد</div></div>';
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
  return '<div style="background:#fff;border-radius:10px;border:1px solid #E5E5EA;padding:10px;text-align:center;">'+
    '<div style="font-size:20px;font-weight:800;color:'+color+';">'+n+'</div>'+
    '<div style="font-size:10px;color:#8E8E93;">'+label+'</div></div>';
}

function _renderTaskCard(t,isAdmin){
  var statusColors={done:'#16A34A',late:'#DC2626',not_done:'#6B7280',pending:'#D97706'};
  var statusLabels={done:'✓ تم التنفيذ',late:'⚠ متأخر',not_done:'✗ لم ينفذ',pending:'⏳ معلق'};
  var imp=parseInt(t.importance)||0;
  var importanceLabel=imp>0?'−'+imp+' نقطة':'بدون خصم';
  var importanceColor=imp>=10?'#DC2626':imp>=5?'#D97706':'#8E8E93';
  var sc=statusColors[t.status]||'#D97706';
  var sl=statusLabels[t.status]||'معلق';
  var _td=_taskDue(t);
  var daysLeft=_td.left<0?-1:_td.left<864e5?0:1;
  var daysLeftLabel=t.status==='done'?'منجزة':t.status==='not_done'?'لم ينفذ':_taskLeftTxt(_td.left)+' · ينتهي '+_taskDueTxt(_td.due);

  var h='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(t.status==='late'?'#FEE2E2':t.status==='done'?'#DCFCE7':'#E5E5EA')+';padding:12px;margin-bottom:9px;">';
  h+='<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">';
  h+='<div style="flex:1;">';
  h+='<div style="font-size:13px;font-weight:700;color:#1C1C1E;margin-bottom:3px;">'+t.title+'</div>';
  if(t.description)h+='<div style="font-size:11px;color:#636366;margin-bottom:4px;">'+t.description+'</div>';
  h+='<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">';
  h+='<span style="font-size:10px;background:#FEF3C7;color:'+importanceColor+';padding:2px 7px;border-radius:5px;font-weight:700;">'+importanceLabel+'</span>';
  h+='<span style="font-size:10px;background:#F2F2F7;color:#636366;padding:2px 7px;border-radius:5px;">'+t.deadlineDays+' يوم</span>';
  h+='<span style="font-size:10px;background:'+(daysLeft<0&&t.status==='pending'?'#FEE2E2':'#F2F2F7')+';color:'+(daysLeft<0&&t.status==='pending'?'#DC2626':'#636366')+';padding:2px 7px;border-radius:5px;">'+daysLeftLabel+'</span>';
  h+='</div>';
  if(t.hasFile)h+='<button onclick="openTaskFile(\''+t.id+'\')" style="margin-top:7px;padding:6px 11px;background:#EFF6FF;color:#2563EB;border:none;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;">📎 فتح المستند'+(t.fileName?' — '+esc(t.fileName):'')+'</button>';
  h+=_taskAttHtml(t);
  if(t.completedNote)h+='<div style="font-size:11px;color:#003B72;margin-top:5px;">📝 '+t.completedNote+'</div>';
  h+='</div>';
  h+='<div style="text-align:center;flex-shrink:0;">';
  h+='<div style="font-size:11px;font-weight:700;color:'+sc+';background:'+(t.status==='done'?'#DCFCE7':t.status==='late'?'#FEE2E2':t.status==='not_done'?'#F3F4F6':'#FEF3C7')+';padding:4px 9px;border-radius:6px;white-space:nowrap;">'+sl+'</div>';
  h+='</div></div>';

  // ── أزرار التحكم ──
  if(isAdmin){
    h+='<div style="display:flex;gap:6px;margin-top:9px;border-top:1px solid #F2F2F7;padding-top:9px;">';
    h+='<button onclick="changeTaskStatus(\''+t.id+'\',\'done\')" style="flex:1;padding:7px;background:'+(t.status==='done'?'#DCFCE7':'#F2F2F7')+';color:'+(t.status==='done'?'#16A34A':'#636366')+';border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">✓ تم</button>';
    h+='<button onclick="changeTaskStatus(\''+t.id+'\',\'not_done\')" style="flex:1;padding:7px;background:'+(t.status==='not_done'?'#F3F4F6':'#F2F2F7')+';color:'+(t.status==='not_done'?'#6B7280':'#636366')+';border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">✗ لم ينفذ</button>';
    h+='<button onclick="changeTaskStatus(\''+t.id+'\',\'late\')" style="flex:1;padding:7px;background:'+(t.status==='late'?'#FEE2E2':'#F2F2F7')+';color:'+(t.status==='late'?'#DC2626':'#636366')+';border:none;border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">⚠ تأخير</button>';
    h+='<button onclick="openTaskAttachModal(\''+t.id+'\')" title="إضافة مرفقات أو روابط" style="padding:7px 10px;background:#EFF6FF;color:#2563EB;border:none;border-radius:7px;font-size:11px;cursor:pointer;">📎</button>';
    h+='<button onclick="deleteTask(\''+t.id+'\')" style="padding:7px 10px;background:#FEF2F2;color:#DC2626;border:none;border-radius:7px;font-size:11px;cursor:pointer;">🗑</button>';
    h+='</div>';
  } else {
    // المشرف — يقدر يؤكد فقط
    if(t.status==='pending'||t.status==='late'){
      h+='<button onclick="supConfirmTask(\''+t.id+'\')" style="width:100%;margin-top:8px;padding:9px;background:#003B72;color:#fff;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">✓ تأكيد التنفيذ</button>';
    }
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
    '<div id="t-att-list" style="margin-bottom:8px;"></div>'+
    '<label class="flbl">روابط (اختياري — كل رابط في سطر)</label>'+
    '<textarea class="finp" id="t-links" rows="2" style="resize:none;height:52px;direction:ltr;text-align:left;" placeholder="https://..."></textarea>';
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
    items.push('<button onclick="openTaskFileDoc(\''+esc(a.fid)+'\',\''+esc(a.name)+'\')" style="padding:5px 10px;background:#EFF6FF;color:#2563EB;border:none;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+(/^image\//.test(a.type||'')?'🖼️ ':'📄 ')+esc(a.name||'مرفق')+'</button>');
  });
  (Array.isArray(t.links)?t.links:[]).forEach(function(u){
    var host='';try{host=new URL(u).hostname.replace(/^www\./,'');}catch(e){host=u;}
    items.push('<a href="'+esc(u)+'" target="_blank" rel="noopener" style="padding:5px 10px;background:#ECFDF5;color:#047857;border-radius:7px;font-size:11px;font-weight:700;text-decoration:none;">🔗 '+esc(host)+'</a>');
  });
  if(items.length)h='<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;">'+items.join('')+'</div>';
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
  html+='<label class="flbl">التفاصيل (اختياري)</label><textarea class="finp" id="t-desc" rows="2" style="resize:none;height:50px;" placeholder="وصف إضافي..."></textarea>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:4px;">';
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
  await fbUp('tasks',taskId,{status:newStatus,updatedAt:new Date().toISOString()});
  t.status=newStatus;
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
  var tasks=autoUpdateTaskStatus(_tasks.filter(function(t){return t.empId===curUser.id;}));
  tasks.sort(function(a,b){
    var order={late:0,pending:1,not_done:2,done:3};
    return (order[a.status]||1)-(order[b.status]||1);
  });

  var done=tasks.filter(function(t){return t.status==='done';}).length;
  var late=tasks.filter(function(t){return t.status==='late';}).length;
  var pending=tasks.filter(function(t){return t.status==='pending';}).length;

  var h='';

  // ملخص
  if(tasks.length){
    h+='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;">';
    h+=_taskStatBox(done,'✓ منجز','#16A34A');
    h+=_taskStatBox(late,'⚠ متأخر','#DC2626');
    h+=_taskStatBox(pending,'⏳ معلق','#D97706');
    h+='</div>';
  }

  if(!tasks.length){
    h+='<div class="empty-st"><div style="font-size:40px;">✅</div><div style="font-size:13px;margin-top:10px;">لا توجد مهام مسندة إليك</div></div>';
    body.innerHTML=h; return;
  }

  // المتأخرة أولاً
  if(late>0){h+='<div class="sechd" style="color:#DC2626;">⚠ متأخرة ('+late+')</div>';}
  tasks.filter(function(t){return t.status==='late';}).forEach(function(t){h+=_renderTaskCard(t,false);});

  if(pending>0){h+='<div class="sechd">⏳ معلقة ('+pending+')</div>';}
  tasks.filter(function(t){return t.status==='pending';}).forEach(function(t){h+=_renderTaskCard(t,false);});

  if(done>0){h+='<div class="sechd" style="color:#16A34A;">✓ منجزة ('+done+')</div>';}
  tasks.filter(function(t){return t.status==='done';}).forEach(function(t){h+=_renderTaskCard(t,false);});

  body.innerHTML=h;
}

// المشرف يؤكد تنفيذ مهمة
function supConfirmTask(taskId){
  var ct=(_tasks||[]).find(function(x){return x.id===taskId;});
  if(ct&&ct.reqId&&ct.certSubId)return certTaskConfirm(taskId);
  showM('<div class="shtitle">تأكيد التنفيذ</div>'+
    '<label class="flbl">ملاحظة التنفيذ <span style="color:#DC2626;">*</span> إجبارية</label>'+
    '<textarea class="finp" id="task-note" rows="3" style="resize:none;height:80px;" placeholder="اكتب ما تم تنفيذه..."></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>'+
    '<button class="fok" id="fok" onclick="supSaveTaskDone(\''+taskId+'\')">تأكيد ✓</button></div>');
}

async function supSaveTaskDone(taskId){
  var note=(document.getElementById('task-note').value||'').trim();
  if(!note){alert('الملاحظة إجبارية — اكتب ما تم تنفيذه');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var update={status:'done',completedNote:note,completedAt:new Date().toISOString()};
  await fbUp('tasks',taskId,update);
  var t=_tasks.find(function(x){return x.id===taskId;});
  if(t)Object.assign(t,update);
  closeM();
  var body=document.getElementById('sup-mod-body');
  if(body)renderSupTasksPage(body);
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
  showM('<div class="shtitle">📊 ملخص المهام الشهري</div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">'+
    '<select class="finp" id="ms-month" style="margin-bottom:0;">'+monthOpts+'</select>'+
    '<select class="finp" id="ms-emp" style="margin-bottom:0;">'+empOpts+'</select>'+
    '</div>'+
    '<button onclick="renderTasksMonthlySummary()" style="width:100%;padding:10px;background:#003B72;color:#fff;border:none;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;margin-bottom:12px;">عرض</button>'+
    '<div id="ms-body"></div>'+
    '<div class="fbrow" style="margin-top:8px;"><button class="fcancel" onclick="closeM()">إغلاق</button>'+
    '<button class="fok" onclick="printTasksSummary()">🖨️ طباعة</button></div>');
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
    body.innerHTML='<div style="text-align:center;padding:20px;color:#8E8E93;font-size:13px;">لا توجد مهام في هذا الشهر</div>';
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

    h+='<div style="background:#F9F9FB;border-radius:11px;padding:12px;margin-bottom:10px;">';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">';
    h+='<div style="font-size:13px;font-weight:700;">'+g.emp.name+'</div>';
    h+='<div style="font-size:12px;font-weight:800;color:'+(deductions>0?'#DC2626':'#16A34A')+';">'+(deductions>0?'خصم −'+deductions+' نقطة':'بدون خصم')+'</div>';
    h+='</div>';
    // Stats row
    h+='<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:8px;">';
    h+='<div style="text-align:center;background:#DCFCE7;border-radius:7px;padding:6px;"><div style="font-size:16px;font-weight:800;color:#16A34A;">'+done+'</div><div style="font-size:9px;color:#16A34A;">منجز</div></div>';
    h+='<div style="text-align:center;background:#FEE2E2;border-radius:7px;padding:6px;"><div style="font-size:16px;font-weight:800;color:#DC2626;">'+late+'</div><div style="font-size:9px;color:#DC2626;">متأخر</div></div>';
    h+='<div style="text-align:center;background:#F3F4F6;border-radius:7px;padding:6px;"><div style="font-size:16px;font-weight:800;color:#6B7280;">'+notDone+'</div><div style="font-size:9px;color:#6B7280;">لم ينفذ</div></div>';
    h+='<div style="text-align:center;background:#FEF3C7;border-radius:7px;padding:6px;"><div style="font-size:16px;font-weight:800;color:#D97706;">'+pending+'</div><div style="font-size:9px;color:#D97706;">معلق</div></div>';
    h+='</div>';
    // Task list
    gTasks.forEach(function(t){
      var sc={done:'#16A34A',late:'#DC2626',not_done:'#6B7280',pending:'#D97706'}[t.status]||'#D97706';
      var sl={done:'✓ منجز',late:'⚠ متأخر',not_done:'✗ لم ينفذ',pending:'⏳ معلق'}[t.status]||'معلق';
      var imp=parseInt(t.importance)||0;
      var deducted=(t.status==='not_done'||t.status==='late')&&imp>0;
      h+='<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #E5E5EA;">';
      h+='<div style="font-size:11px;flex:1;color:#1C1C1E;">'+t.title+'</div>';
      if(deducted)h+='<span style="font-size:10px;color:#DC2626;font-weight:700;">−'+imp+'</span>';
      h+='<span style="font-size:10px;font-weight:700;color:'+sc+';">'+sl+'</span>';
      h+='</div>';
      if(t.completedNote)h+='<div style="font-size:10px;color:#003B72;padding-right:4px;margin-bottom:2px;">↳ '+t.completedNote+'</div>';
    });
    h+='</div>';
  });

  // Grand total
  if(!filterEmpId&&Object.keys(groups).length>1){
    h+='<div style="background:#1C1C1E;border-radius:11px;padding:12px;margin-top:4px;">';
    h+='<div style="font-size:13px;font-weight:700;color:#fff;margin-bottom:8px;">الإجمالي</div>';
    h+='<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">';
    h+='<div style="text-align:center;"><div style="font-size:16px;font-weight:800;color:#34C759;">'+grandDone+'</div><div style="font-size:9px;color:#8E8E93;">منجز</div></div>';
    h+='<div style="text-align:center;"><div style="font-size:16px;font-weight:800;color:#FF453A;">'+grandLate+'</div><div style="font-size:9px;color:#8E8E93;">متأخر</div></div>';
    h+='<div style="text-align:center;"><div style="font-size:16px;font-weight:800;color:#98989D;">'+grandNotDone+'</div><div style="font-size:9px;color:#8E8E93;">لم ينفذ</div></div>';
    h+='<div style="text-align:center;"><div style="font-size:16px;font-weight:800;color:'+(grandDeduct>0?'#FF453A':'#30D158')+';">'+(grandDeduct>0?'−'+grandDeduct:'0')+'</div><div style="font-size:9px;color:#8E8E93;">خصم</div></div>';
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
    '<h1>📊 ملخص المهام الشهري</h1>'+
    '<div class="sub">'+monthKey+' · '+empName+'</div>'+
    html+
    '<br><button onclick="window.print()" style="width:100%;padding:12px;background:#003B72;color:#fff;border:none;border-radius:9px;font-size:14px;font-weight:700;cursor:pointer;">🖨️ طباعة / حفظ PDF</button>'+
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
