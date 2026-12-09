// ── ملخص التقييمات ──
function openEvalSummary(){
  var now=new Date();
  var curYear=now.getFullYear();
  var curMonth=now.getMonth()+1;

  var monthOpts='';
  for(var mi=1;mi<=12;mi++){
    var mn=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][mi-1];
    monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+mn+'</option>';
  }
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear;yi++) yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';

  var html='<div class="shtitle">📊 ملخص التقييمات</div>';
  // فترة من — إلى
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">';
  html+='<div><label class="flbl" style="font-size:10px;">من شهر</label>';
  html+='<select class="finp" id="es-from-m" style="margin-bottom:0;">'+monthOpts+'</select></div>';
  html+='<div><label class="flbl" style="font-size:10px;">السنة</label>';
  html+='<select class="finp" id="es-from-y" style="margin-bottom:0;">'+yearOpts+'</select></div>';
  html+='</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">';
  html+='<div><label class="flbl" style="font-size:10px;">إلى شهر</label>';

  // For "to" month options — same but default to current
  var monthOpts2='';
  for(var mi2=1;mi2<=12;mi2++){
    var mn2=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][mi2-1];
    monthOpts2+='<option value="'+mi2+'"'+(mi2===curMonth?' selected':'')+'>'+mn2+'</option>';
  }
  html+='<select class="finp" id="es-to-m" style="margin-bottom:0;">'+monthOpts2+'</select></div>';
  html+='<div><label class="flbl" style="font-size:10px;">السنة</label>';
  html+='<select class="finp" id="es-to-y" style="margin-bottom:0;">'+yearOpts+'</select></div>';
  html+='</div>';
  html+='<div id="es-results"></div>';
  html+='<div class="fbrow">';
  html+='<button class="fcancel" onclick="closeM()">إغلاق</button>';
  html+='<button onclick="calcEvalSummary()" style="flex:1;padding:11px;background:#003B72;color:#fff;border:none;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;">عرض النتائج</button>';
  html+='<button onclick="exportEvalSummaryPDF()" style="padding:11px 14px;background:#16A34A;color:#fff;border:none;border-radius:9px;font-size:13px;cursor:pointer;">🖨️</button>';
  html+='</div>';
  showM(html);
  fbGet('empEvals').then(function(r){
    window._empEvals=r||[];
    calcEvalSummary();
  });
}

function calcEvalSummary(){
  var fromM=parseInt((document.getElementById('es-from-m')||{value:1}).value);
  var fromY=parseInt((document.getElementById('es-from-y')||{value:2026}).value);
  var toM=parseInt((document.getElementById('es-to-m')||{value:1}).value);
  var toY=parseInt((document.getElementById('es-to-y')||{value:2026}).value);
  var div=document.getElementById('es-results');if(!div)return;

  // اجمع كل الـ keys في النطاق
  var keys=[];
  var y=fromY,m=fromM;
  while(y<toY||(y===toY&&m<=toM)){
    keys.push(y+'-'+String(m).padStart(2,'0'));
    m++;if(m>12){m=1;y++;}
    if(keys.length>24)break;
  }

  var evals=(window._empEvals||[]).filter(function(e){
    var dk=(e.date||'').substring(0,7);
    if(curUser&&curUser.role!=='admin')
      return e.supervisorId===curUser.id&&keys.indexOf(dk)>-1;
    return keys.indexOf(dk)>-1;
  });

  var periodLabel=keys.length===1?
    ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][fromM-1]+' '+fromY:
    ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][fromM-1]+' '+fromY+
    ' — '+['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][toM-1]+' '+toY;
  window._evalSummaryLabel=periodLabel;

  console.log('branchEvals total:',( window._branchEvals||[]).length,'filtered:',evals.length,'keys:',keys);
  if(!evals.length){
    div.innerHTML='<div style="text-align:center;padding:20px;color:#8E8E93;">لا توجد تقييمات في هذه الفترة<br><small style="font-size:10px;color:#C7C7CC;">evals: '+(window._branchEvals||[]).length+' · keys: '+keys.join(', ')+'</small></div>';
    return;
  }

  // متوسط كل موظف
  var subMap={};
  evals.forEach(function(e){
    if(!subMap[e.subId])subMap[e.subId]={name:e.subName||'—',evals:[]};
    subMap[e.subId].evals.push(e);
  });

  var ranked=Object.keys(subMap).map(function(sid){
    var s=subMap[sid];
    var totalPts=s.evals.reduce(function(sum,e){return sum+(e.total||0);},0);
    var totalMax=s.evals.reduce(function(sum,e){return sum+(e.maxPts||0);},0);
    // استخدم pct المحفوظة — أدق لأنها محسوبة وقت الحفظ
    var avgPct=Math.round(s.evals.reduce(function(sum,e){return sum+(e.pct||0);},0)/s.evals.length);
    var grade=avgPct>=80?'ممتاز':avgPct>=64?'جيد جداً':avgPct>=48?'جيد':avgPct>=37?'متوسط':'ضعيف';
    var color=avgPct>=80?'#16A34A':avgPct>=64?'#003B72':avgPct>=48?'#D97706':'#DC2626';
    return{sid:sid,name:s.name,avgPct:avgPct,totalPts:totalPts,totalMax:totalMax,count:s.evals.length,grade:grade,color:color};
  }).sort(function(a,b){return b.avgPct-a.avgPct;});

  window._evalSummaryRanked=ranked;

  var medals=['🥇','🥈','🥉'];
  var h='<div style="font-size:11px;color:#003B72;font-weight:700;margin-bottom:8px;">'+periodLabel+' · '+ranked.length+' موظف</div>';
  ranked.forEach(function(r,idx){
    var medal=idx<3?medals[idx]:'<span style="font-size:12px;color:#8E8E93;font-weight:700;">'+(idx+1)+'.</span>';
    h+='<div style="display:flex;align-items:center;gap:10px;padding:9px 10px;background:'+(idx%2===0?'#F9F9FB':'#fff')+';border-radius:9px;margin-bottom:5px;">';
    h+='<div style="font-size:20px;min-width:26px;text-align:center;">'+medal+'</div>';
    h+='<div style="flex:1;"><div style="font-size:13px;font-weight:700;">'+r.name+'</div>';
    h+='<div style="font-size:10px;color:#8E8E93;">'+r.count+' تقييم'+(r.count>1?' · متوسط':'')+'</div></div>';
    h+='<div style="text-align:left;">';
    h+='<div style="font-size:15px;font-weight:900;color:'+r.color+';">'+r.totalPts+'/'+r.totalMax+'</div>';
    h+='<div style="font-size:12px;font-weight:700;color:'+r.color+';">'+r.avgPct+'%</div>';
    h+='<div style="font-size:10px;color:'+r.color+';">'+r.grade+'</div>';
    h+='</div></div>';
  });
  div.innerHTML=h;
}

function exportEvalSummaryPDF(){
  var ranked=window._evalSummaryRanked;
  var label=window._evalSummaryLabel||'الملخص';
  if(!ranked||!ranked.length){alert('لا توجد نتائج لتصديرها');return;}
  var medals=['🥇','🥈','🥉'];
  var rows=ranked.map(function(r,i){
    return '<tr style="background:'+(i%2===0?'#F9F9FB':'#fff')+'">'
      +'<td style="padding:8px;text-align:center;font-size:13px;">'+(i<3?medals[i]:(i+1))+'</td>'
      +'<td style="padding:8px;font-weight:700;">'+r.name+'</td>'
      +'<td style="padding:8px;text-align:center;">'+r.count+'</td>'
      +'<td style="padding:8px;text-align:center;font-weight:700;">'+r.totalPts+'/'+r.totalMax+'</td>'
      +'<td style="padding:8px;text-align:center;font-weight:900;color:'+r.color+';">'+r.avgPct+'%</td>'
      +'<td style="padding:8px;text-align:center;color:'+r.color+';font-weight:700;">'+r.grade+'</td>'
      +'</tr>';
  }).join('');

  var html='<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8">'
    +'<style>body{font-family:Arial,sans-serif;padding:24px;direction:rtl;color:#1C1C1E;}'
    +'h1{font-size:18px;color:#1A4A7A;margin-bottom:4px;}'
    +'.sub{font-size:12px;color:#8E8E93;margin-bottom:20px;}'
    +'table{width:100%;border-collapse:collapse;}'
    +'th{background:#1A4A7A;color:#fff;padding:9px;text-align:right;font-size:12px;}'
    +'td{font-size:12px;border-bottom:1px solid #E5E5EA;}'
    +'.footer{margin-top:24px;font-size:10px;color:#8E8E93;border-top:1px solid #E5E5EA;padding-top:8px;text-align:center;}'
    +'@media print{@page{margin:1.5cm;}}</style></head><body>'
    +'<h1>📊 ملخص تقييمات الموظفين</h1>'
    +'<div class="sub">'+label+' · '+(curUser?curUser.name:'')+'</div>'
    +'<table><tr>'
    +'<th style="width:40px;">الترتيب</th>'
    +'<th>اسم الموظف</th>'
    +'<th style="width:60px;text-align:center;">عدد التقييمات</th>'
    +'<th style="width:80px;text-align:center;">المجموع</th>'
    +'<th style="width:60px;text-align:center;">النسبة</th>'
    +'<th style="width:70px;text-align:center;">التقدير</th>'
    +'</tr>'+rows+'</table>'
    +'<div class="footer">نظام رشف · '+new Date().toLocaleDateString('ar-SA')+'</div>'
    +'</body></html>';

  var w=window.open('','_blank');
  if(!w){alert('فعّل النوافذ المنبثقة');return;}
  w.document.write(html);w.document.close();
  setTimeout(function(){w.print();},500);
}

function adminAddSub(){
  if(!emps.length){alert('لا يوجد مشرفون');return;}
  var supOpts=emps.map(function(e){return '<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var html='<div class="shtitle">+ إضافة موظف فرعي</div>';
  html+='<label class="flbl">المشرف</label><select class="finp" id="as-sup">'+supOpts+'</select>';
  html+='<label class="flbl">الاسم</label><input class="finp" id="as-name" placeholder="الاسم الكامل"/>';
  html+='<label class="flbl">المسمى</label><input class="finp" id="as-role" value="موظف فرعي"/>';
  html+='<label class="flbl">تقييمات/شهر</label><input class="finp" id="as-count" type="number" min="0" max="10" value="2"/>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveNewSub()">حفظ</button></div>';
  showM(html);
}
async function saveNewSub(){
  var supId=(document.getElementById('as-sup')||{value:''}).value;
  var name=(document.getElementById('as-name')||{value:''}).value.trim();
  var role=(document.getElementById('as-role')||{value:'موظف فرعي'}).value.trim()||'موظف فرعي';
  var count=parseInt((document.getElementById('as-count')||{value:2}).value)||2;
  if(!name){alert('الاسم مطلوب');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var data={name:name,role:role,supervisorId:supId,evalCount:count,evalForm:'branch',isLabEmp:false};
  var res=await fbAdd('subEmployees',data);
  data.id=res&&res.name?res.name.split('/').pop():'';
  subs.push(data);
  closeM();
  var body=document.getElementById('emp-rating-body');
  if(body)renderAdminEmpRating(body);
  alert('تم إضافة '+name);
}
function adminTransferSub(){
  if(!subs.length){alert('لا يوجد موظفون');return;}
  var subOpts=subs.filter(function(s){return !s.isLabEmp;}).map(function(s){return '<option value="'+s.id+'">'+s.name+'</option>';}).join('');
  var supOpts=emps.map(function(e){return '<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var html='<div class="shtitle">↔ نقل موظف</div>';
  html+='<label class="flbl">الموظف</label><select class="finp" id="tr-sub">'+subOpts+'</select>';
  html+='<label class="flbl">إلى مشرف</label><select class="finp" id="tr-sup">'+supOpts+'</select>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveTransferSub()">نقل</button></div>';
  showM(html);
}
async function saveTransferSub(){
  var subId=(document.getElementById('tr-sub')||{value:''}).value;
  var supId=(document.getElementById('tr-sup')||{value:''}).value;
  if(!subId||!supId){alert('اختر الموظف والمشرف');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  await fbUp('subEmployees',subId,{supervisorId:supId});
  var sub=subs.find(function(s){return s.id===subId;});if(sub)sub.supervisorId=supId;
  closeM();
  var body=document.getElementById('emp-rating-body');if(body)renderAdminEmpRating(body);
  alert('تم النقل');
}

// ── إدارة الموظفين الفرعيين (صالح) ──
function adminOpenEvalSettings(el){
  var sid=el.getAttribute('data-sid');
  var sub=subs.find(function(s){return s.id===sid;});
  if(!sub){alert('الموظف غير موجود');return;}
  var supOpts=emps.map(function(e){return '<option value="'+e.id+'"'+(e.id===sub.supervisorId?' selected':'')+'>'+e.name+'</option>';}).join('');
  var html='<div class="shtitle">⚙️ تعديل — '+sub.name+'</div>';
  html+='<label class="flbl">الاسم</label><input class="finp" id="aes-name" value="'+sub.name+'"/>';
  html+='<label class="flbl">المسمى</label><input class="finp" id="aes-role" value="'+(sub.role||'موظف فرعي')+'"/>';
  html+='<label class="flbl">المشرف</label><select class="finp" id="aes-sup">'+supOpts+'</select>';
  html+='<label class="flbl">تقييمات مطلوبة/شهر</label><input class="finp" id="aes-count" type="number" min="0" max="10" value="'+(sub.evalCount||2)+'"/>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveEvalSettingsFn()">حفظ</button></div>';
  showM(html);
}

function saveEvalSettingsFn(){saveEvalSettings(window._aesSid);}
async function saveEvalSettings(sid){
  var name=(document.getElementById('aes-name')||{value:''}).value.trim();
  var role=(document.getElementById('aes-role')||{value:''}).value.trim();
  var supId=(document.getElementById('aes-sup')||{value:''}).value;
  var count=parseInt((document.getElementById('aes-count')||{value:2}).value)||0;
  if(!name){alert('الاسم مطلوب');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var data={name:name,role:role,supervisorId:supId,evalCount:count};
  await fbUp('subEmployees',sid,data);
  var sub=subs.find(function(s){return s.id===sid;});
  if(sub){sub.name=name;sub.role=role;sub.supervisorId=supId;sub.evalCount=count;}
  closeM();
  var body=document.getElementById('emp-rating-body');
  if(body)renderAdminEmpRating(body);
  alert('✓ تم الحفظ');
}

function adminDelSub(el){
  var sid=el.getAttribute('data-sid');
  var sname=el.getAttribute('data-sname')||'هذا الموظف';
  if(!confirm('هل تريد حذف '+sname+'؟ لن تُحذف تقييماته السابقة.'))return;
  doAdminDelSub(sid,sname);
}

async function doAdminDelSub(sid,sname){
  await fbDel('subEmployees',sid);
  var idx=subs.findIndex(function(s){return s.id===sid;});
  if(idx>-1)subs.splice(idx,1);
  var body=document.getElementById('emp-rating-body');
  if(body)renderAdminEmpRating(body);
  alert('✓ تم حذف '+sname);
}

// ── ملخص تقييمات الفروع ──
function openBranchEvalSummary(){
  var now=new Date();
  var curYear=now.getFullYear();
  var curMonth=now.getMonth()+1;
  var MN=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var monthOpts='',monthOpts2='';
  for(var mi=1;mi<=12;mi++){
    monthOpts+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+MN[mi-1]+'</option>';
    monthOpts2+='<option value="'+mi+'"'+(mi===curMonth?' selected':'')+'>'+MN[mi-1]+'</option>';
  }
  var yearOpts='';
  for(var yi=curYear-1;yi<=curYear;yi++) yearOpts+='<option value="'+yi+'"'+(yi===curYear?' selected':'')+'>'+yi+'</option>';

  var html='<div class="shtitle">📊 ملخص تقييمات الفروع</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">';
  html+='<div><label class="flbl" style="font-size:10px;">من شهر</label><select class="finp" id="bs-from-m" style="margin-bottom:0;">'+monthOpts+'</select></div>';
  html+='<div><label class="flbl" style="font-size:10px;">السنة</label><select class="finp" id="bs-from-y" style="margin-bottom:0;">'+yearOpts+'</select></div>';
  html+='</div>';
  html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">';
  html+='<div><label class="flbl" style="font-size:10px;">إلى شهر</label><select class="finp" id="bs-to-m" style="margin-bottom:0;">'+monthOpts2+'</select></div>';
  html+='<div><label class="flbl" style="font-size:10px;">السنة</label><select class="finp" id="bs-to-y" style="margin-bottom:0;">'+yearOpts+'</select></div>';
  html+='</div>';
  html+='<div id="bs-results"></div>';
  html+='<div class="fbrow">';
  html+='<button class="fcancel" onclick="closeM()">إغلاق</button>';
  html+='<button onclick="calcBranchEvalSummary()" style="flex:1;padding:11px;background:#003B72;color:#fff;border:none;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;">عرض</button>';
  html+='<button onclick="exportBranchSummaryPDF()" style="padding:11px 14px;background:#16A34A;color:#fff;border:none;border-radius:9px;font-size:13px;cursor:pointer;">🖨️</button>';
  html+='</div>';
  showM(html);
  // تحميل بيانات تقييمات الفروع أولاً
  fbGet('branchEvals').then(function(r){
    window._branchEvals=r||[];
    calcBranchEvalSummary();
  });
}

function calcBranchEvalSummary(){
  var fromM=parseInt((document.getElementById('bs-from-m')||{value:1}).value);
  var fromY=parseInt((document.getElementById('bs-from-y')||{value:2026}).value);
  var toM=parseInt((document.getElementById('bs-to-m')||{value:1}).value);
  var toY=parseInt((document.getElementById('bs-to-y')||{value:2026}).value);
  var div=document.getElementById('bs-results');if(!div)return;
  var MN=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  var keys=[];
  var y=fromY,m=fromM;
  while(y<toY||(y===toY&&m<=toM)){
    keys.push(y+'-'+String(m).padStart(2,'0'));
    m++;if(m>12){m=1;y++;}
    if(keys.length>24)break;
  }

  var evals=(window._branchEvals||[]).filter(function(e){
    var dk=(e.date||'').substring(0,7);
    var inRange=keys.indexOf(dk)>-1&&(e.formType==='branch_eval'||e.branchName||e.branchId);
    if(!inRange)return false;
    // المشرف يرى فروعه فقط، صالح يرى الكل
    if(curUser&&curUser.id&&curUser.empId)return e.supervisorId===curUser.id;
    return true;
  });

  var periodLabel=keys.length===1?MN[fromM-1]+' '+fromY:MN[fromM-1]+' '+fromY+' — '+MN[toM-1]+' '+toY;
  window._branchSummaryLabel=periodLabel;

  if(!evals.length){
    div.innerHTML='<div style="text-align:center;padding:20px;color:#8E8E93;">لا توجد تقييمات في هذه الفترة</div>';
    return;
  }

  // متوسط كل فرع
  var brMap={};
  evals.forEach(function(e){
    // استخدم اسم الفرع كمفتاح
    var name=(e.branchName||'').trim()||e.branchId||'—';
    if(!brMap[name])brMap[name]={name:name,sup:e.supervisorName||'—',evals:[]};
    brMap[name].evals.push(e);
  });

  var ranked=Object.keys(brMap).map(function(k){
    var b=brMap[k];
    var totalPts=b.evals.reduce(function(s,e){return s+(e.yes||e.total||0);},0);
    var totalMax=b.evals.reduce(function(s,e){return s+(e.total||e.maxPts||0);},0);
    // المتوسط = مجموع النقاط / مجموع النقاط القصوى (أدق من متوسط النسب)
    var avgPct=Math.round(b.evals.reduce(function(s,e){return s+(e.pct||0);},0)/b.evals.length);
    var avgPct=Math.round(b.evals.reduce(function(s,e){return s+(e.pct||0);},0)/b.evals.length);
    var grade=avgPct>=80?'ممتاز':avgPct>=64?'جيد جداً':avgPct>=48?'جيد':avgPct>=37?'متوسط':'ضعيف';
    var color=avgPct>=80?'#16A34A':avgPct>=64?'#003B72':avgPct>=48?'#D97706':'#DC2626';
    return{name:b.name,sup:b.sup,avgPct:avgPct,totalPts:totalPts,totalMax:totalMax,count:b.evals.length,grade:grade,color:color};
  }).sort(function(a,b){return b.avgPct-a.avgPct;});

  window._branchSummaryRanked=ranked;

  var medals=['🥇','🥈','🥉'];
  var h='<div style="font-size:11px;color:#003B72;font-weight:700;margin-bottom:8px;">'+periodLabel+' · '+ranked.length+' فرع</div>';
  ranked.forEach(function(r,idx){
    var medal=idx<3?medals[idx]:'<span style="font-size:12px;color:#8E8E93;font-weight:700;">'+(idx+1)+'.</span>';
    h+='<div style="display:flex;align-items:center;gap:10px;padding:9px 10px;background:'+(idx%2===0?'#F9F9FB':'#fff')+';border-radius:9px;margin-bottom:5px;">';
    h+='<div style="font-size:20px;min-width:26px;text-align:center;">'+medal+'</div>';
    h+='<div style="flex:1;"><div style="font-size:13px;font-weight:700;">'+r.name+'</div>';
    h+='<div style="font-size:10px;color:#8E8E93;">'+r.sup+' · '+r.count+' تقييم</div></div>';
    h+='<div style="text-align:left;">';
    h+='<div style="font-size:18px;font-weight:900;color:'+r.color+';">'+r.avgPct+'%</div>';
    h+='<div style="font-size:10px;font-weight:700;color:'+r.color+';">'+r.grade+'</div>';
    h+='</div></div>';
  });
  div.innerHTML=h;
}

function exportBranchSummaryPDF(){
  var ranked=window._branchSummaryRanked;
  var label=window._branchSummaryLabel||'الملخص';
  if(!ranked||!ranked.length){alert('لا توجد نتائج');return;}
  var medals=['🥇','🥈','🥉'];
  var rows=ranked.map(function(r,i){
    return '<tr style="background:'+(i%2===0?'#F9F9FB':'#fff')+'">'+
      '<td style="padding:8px;text-align:center;">'+( i<3?medals[i]:(i+1))+'</td>'+
      '<td style="padding:8px;font-weight:700;">'+r.name+'</td>'+
      '<td style="padding:8px;">'+r.sup+'</td>'+
      '<td style="padding:8px;text-align:center;">'+r.count+'</td>'+
      '<td style="padding:8px;text-align:center;font-weight:900;color:'+r.color+';">'+r.avgPct+'%</td>'+
      '<td style="padding:8px;text-align:center;color:'+r.color+';font-weight:700;">'+r.grade+'</td>'+
      '</tr>';
  }).join('');
  var html='<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8">'+
    '<style>body{font-family:Arial,sans-serif;padding:24px;direction:rtl;}'+
    'h1{font-size:18px;color:#1A4A7A;margin-bottom:4px;}'+
    '.sub{font-size:12px;color:#8E8E93;margin-bottom:20px;}'+
    'table{width:100%;border-collapse:collapse;}'+
    'th{background:#1A4A7A;color:#fff;padding:9px;text-align:right;font-size:12px;}'+
    'td{font-size:12px;border-bottom:1px solid #E5E5EA;}'+
    '.footer{margin-top:24px;font-size:10px;color:#8E8E93;border-top:1px solid #E5E5EA;padding-top:8px;text-align:center;}'+
    '@media print{@page{margin:1.5cm;}}</style></head><body>'+
    '<h1>📊 ملخص تقييمات الفروع</h1>'+
    '<div class="sub">'+label+'</div>'+
    '<table><tr>'+
    '<th style="width:40px;">الترتيب</th><th>الفرع</th><th>المشرف</th>'+
    '<th style="width:60px;text-align:center;">التقييمات</th>'+
    '<th style="width:60px;text-align:center;">المتوسط</th>'+
    '<th style="width:70px;text-align:center;">التقدير</th>'+
    '</tr>'+rows+'</table>'+
    '<div class="footer">نظام رشف · '+new Date().toLocaleDateString('ar-SA')+'</div>'+
    '</body></html>';
  var w=window.open('','_blank');
  if(!w){alert('فعّل النوافذ المنبثقة');return;}
  w.document.write(html);w.document.close();
  setTimeout(function(){w.print();},500);
}

// ── إضافة فرع (صالح) ──
function adminAddBranch(){
  if(!emps.length){alert('لا يوجد مشرفون');return;}
  var supOpts=emps.map(function(e){return '<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var html='<div class="shtitle">+ إضافة فرع</div>';
  html+='<label class="flbl">المشرف</label><select class="finp" id="ab-sup">'+supOpts+'</select>';
  html+='<label class="flbl">اسم الفرع</label><input class="finp" id="ab-name" placeholder="مثل: بريدة الملك فهد"/>';
  html+='<label class="flbl">هدف صباحي (زيارة/أسبوع)</label><input class="finp" id="ab-tm" type="number" min="0" value="2"/>';
  html+='<label class="flbl">هدف مسائي (زيارة/أسبوع)</label><input class="finp" id="ab-te" type="number" min="0" value="2"/>';
  html+='<label class="flbl">تقييمات مطلوبة/شهر</label><input class="finp" id="ab-req" type="number" min="0" value="4"/>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveNewBranch()">حفظ</button></div>';
  showM(html);
}

async function saveNewBranch(){
  var supId=(document.getElementById('ab-sup')||{value:''}).value;
  var name=(document.getElementById('ab-name')||{value:''}).value.trim();
  var tm=parseInt((document.getElementById('ab-tm')||{value:2}).value)||0;
  var te=parseInt((document.getElementById('ab-te')||{value:2}).value)||0;
  var req=parseInt((document.getElementById('ab-req')||{value:4}).value)||0;
  if(!name){alert('اسم الفرع مطلوب');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var emp=emps.find(function(e){return e.id===supId;});
  if(!emp){alert('المشرف غير موجود');if(btn){btn.disabled=false;btn.textContent='حفظ';}return;}
  var branchId='br_'+Date.now();
  var newBranch={name:name,branchId:branchId,targetMorning:tm,targetEvening:te,reqMorning:Math.ceil(req/2),reqEvening:Math.floor(req/2)};
  var branches=(emp.branches||[]).concat([newBranch]);
  await fbUp('employees',supId,{branches:branches});
  emp.branches=branches;
  closeM();
  var body=document.getElementById('branch-eval-body');
  if(body)renderAdminBranchEvals(body);
  alert('✓ تم إضافة فرع: '+name);
}

// ── إدارة الفروع (صالح) ──
function adminTransferBranch(){
  // نقل فرع من مشرف لآخر
  var branchList=[];
  emps.forEach(function(emp){
    (emp.branches||[]).forEach(function(b){
      if(b&&b.name&&!b.isLabBranch)branchList.push({name:b.name,bid:b.branchId||b.name,empId:emp.id,empName:emp.name});
    });
  });
  if(!branchList.length){alert('لا توجد فروع');return;}
  var brOpts=branchList.map(function(b){return '<option value="'+b.bid+'|'+b.empId+'">'+b.name+' ('+b.empName+')</option>';}).join('');
  var supOpts=emps.map(function(e){return '<option value="'+e.id+'">'+e.name+'</option>';}).join('');
  var html='<div class="shtitle">↔ نقل فرع</div>';
  html+='<label class="flbl">الفرع</label><select class="finp" id="tb-branch">'+brOpts+'</select>';
  html+='<label class="flbl">نقل إلى مشرف</label><select class="finp" id="tb-sup">'+supOpts+'</select>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveTransferBranch()">نقل</button></div>';
  showM(html);
}

async function saveTransferBranch(){
  var val=(document.getElementById('tb-branch')||{value:''}).value;
  var newSupId=(document.getElementById('tb-sup')||{value:''}).value;
  if(!val||!newSupId){alert('اختر الفرع والمشرف');return;}
  var parts=val.split('|');
  var bid=parts[0], oldEmpId=parts[1];
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var oldEmp=emps.find(function(e){return e.id===oldEmpId;});
  var newEmp=emps.find(function(e){return e.id===newSupId;});
  if(!oldEmp||!newEmp){alert('مشرف غير موجود');return;}
  // احذف من القديم وأضف للجديد
  var branch=null;
  var oldBranches=(oldEmp.branches||[]).filter(function(b){
    if((b.branchId||b.name)===bid){branch=b;return false;}return true;
  });
  if(!branch){alert('الفرع غير موجود');return;}
  var newBranches=(newEmp.branches||[]).concat([branch]);
  await fbUp('employees',oldEmpId,{branches:oldBranches});
  await fbUp('employees',newSupId,{branches:newBranches});
  oldEmp.branches=oldBranches;newEmp.branches=newBranches;
  closeM();
  var body=document.getElementById('branch-eval-body');
  if(body)renderAdminBranchEvals(body);
  alert('✓ تم نقل '+branch.name+' إلى '+newEmp.name);
}

function openBranchEvalTarget(el){
  var empId=el.getAttribute('data-eid');
  var bidx=parseInt(el.getAttribute('data-bidx'));
  var emp=emps.find(function(e){return e.id===empId;});
  if(!emp){alert('المشرف غير موجود');return;}
  var b=(emp.branches||[])[bidx];
  if(!b){alert('الفرع غير موجود');return;}
  var html='<div class="shtitle">⚙️ إعداد — '+b.name+'</div>';
  html+='<label class="flbl">اسم الفرع</label><input class="finp" id="bet-name" value="'+b.name+'"/>';
  html+='<label class="flbl">هدف صباحي (زيارة/أسبوع)</label><input class="finp" id="bet-tm" type="number" min="0" value="'+(b.targetMorning||0)+'"/>';
  html+='<label class="flbl">هدف مسائي (زيارة/أسبوع)</label><input class="finp" id="bet-te" type="number" min="0" value="'+(b.targetEvening||0)+'"/>';
  html+='<label class="flbl">تقييمات صباحية مطلوبة/شهر</label><input class="finp" id="bet-rm" type="number" min="0" value="'+(b.reqMorning||0)+'"/>';
  html+='<label class="flbl">تقييمات مسائية مطلوبة/شهر</label><input class="finp" id="bet-re" type="number" min="0" value="'+(b.reqEvening||0)+'"/>';
  html+='<label class="flbl">تاريخ البدء (يُحسب من هذا التاريخ فقط)</label><input class="finp" type="date" id="bet-start" value="'+(b.startDate||'')+'"/>';
  html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:10px;background:#FEF2F2;border-radius:9px;margin-bottom:10px;">';
  html+='<label style="font-size:13px;font-weight:600;color:#DC2626;cursor:pointer;" for="bet-hidden">إخفاء من المشرف في التراخيص</label>';
  html+='<input type="checkbox" id="bet-hidden" '+(b.hiddenFromLic?'checked':'')+' style="width:20px;height:20px;accent-color:#DC2626;cursor:pointer;"/>';
  html+='</div>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="saveBranchEvalTarget()">حفظ</button></div>';
  window._betEmpId=empId;window._betBidx=bidx;
  showM(html);
}
async function saveBranchEvalTarget(){
  var empId=window._betEmpId;var bidx=window._betBidx;
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var name=(document.getElementById('bet-name')||{value:''}).value.trim();
  if(!name){alert('الاسم مطلوب');return;}
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var hiddenVal=document.getElementById('bet-hidden')&&document.getElementById('bet-hidden').checked;
  var branches=(emp.branches||[]).map(function(b,i){
    if(i!==bidx)return b;
    return Object.assign({},b,{
      name:name,
      targetMorning:parseInt((document.getElementById('bet-tm')||{value:0}).value)||0,
      targetEvening:parseInt((document.getElementById('bet-te')||{value:0}).value)||0,
      reqMorning:parseInt((document.getElementById('bet-rm')||{value:0}).value)||0,
      reqEvening:parseInt((document.getElementById('bet-re')||{value:0}).value)||0,
      hiddenFromLic:hiddenVal||false,
      startDate:(document.getElementById('bet-start')||{value:''}).value||b.startDate||'',
    });
  });
  await fbUp('employees',empId,{branches:branches});
  emp.branches=branches;
  closeM();
  var body=document.getElementById('branch-eval-body');if(body)renderAdminBranchEvals(body);
  alert('✓ تم حفظ إعدادات '+name);
}
