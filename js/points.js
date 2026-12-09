// ── تحديد نقاط الأقسام لكل مشرف ──
function openSetEmpPointsById(el){
  var empId=el.closest('[data-empid]')&&el.closest('[data-empid]').getAttribute('data-empid')||'';
  if(!empId){
    // fallback: find from rendered list
    var btn=el;
    while(btn&&!btn.getAttribute('data-empid'))btn=btn.parentElement;
    empId=btn?btn.getAttribute('data-empid'):'';
  }
  openSetEmpPoints(empId);
}
function openSetEmpPoints(empId){
  var emp=emps.find(function(e){return e.id===empId;});if(!emp)return;
  var pts=emp.points||{};
  window._setPointsEmpId=empId;
  var SECTIONS=pointSections(emp);
  var html='<div class="shtitle">'+ic('settings')+'نقاط أقسام — '+emp.name+'</div>';
  html+='<div class="fs-11 c-text-3 mb-12 ta-center">✓ مفعّل = يظهر للمشرف ويؤثر على التقييم</div>';
  SECTIONS.forEach(function(s){
    var curPts=pts[s.id]||0;
    var active=curPts>0;
    html+='<div class="d-flex ai-center gap-10 p-9-0 bdb-1-solid-border">';
    html+='<span class="fs-16">'+s.icon+'</span>';
    html+='<input type="checkbox" id="ck-'+s.id+'" '+(active?'checked':'')+' onchange="togglePtField(this,\''+s.id+'\')" class="w-18 h-18 cur-pointer accent-brand"/>';
    html+='<label for="ck-'+s.id+'" class="flex-1 fs-13 fw-600 cur-pointer">'+s.label+'</label>';
    html+='<input id="pt-'+s.id+'" type="number" min="1" max="500" value="'+(curPts||10)+'" '+(active?'':'disabled')+' style="width:65px;border:1px solid '+(active?'#003B72':'#E5E5EA')+';border-radius:8px;padding:6px;font-size:13px;text-align:center;outline:none;opacity:'+(active?'1':'0.35')+';"/>';
    html+='</div>';
  });
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveEmpPointsFromModal()">حفظ</button></div>';
  showM(html);
}

function saveEmpPointsFromModal(){saveEmpPoints(window._setPointsEmpId||'');}
function togglePtField(ck,id){
  var inp=document.getElementById('pt-'+id);
  if(!inp)return;
  inp.disabled=!ck.checked;
  inp.style.opacity=ck.checked?'1':'0.35';
  inp.style.borderColor=ck.checked?'#003B72':'#E5E5EA';
  if(ck.checked&&!parseInt(inp.value))inp.value=10;
}
async function saveEmpPoints(empId){
  var _pe=emps.find(function(e){return e.id===empId;})||{};
  var SECTION_IDS=pointSections(_pe).map(function(x){return x.id;});
  var pts=Object.assign({},_pe.points||{});
  SECTION_IDS.forEach(function(id){
    var ck=document.getElementById('ck-'+id);
    var el=document.getElementById('pt-'+id);
    pts[id]=(ck&&ck.checked)?(parseInt(el?el.value:0)||0):0;
  });
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  await fbUp('employees',empId,{points:pts});
  var i=emps.findIndex(function(e){return e.id===empId;});
  if(i!==-1)emps[i].points=pts;
  closeM();
  renderReview();
}


function printMonthlyReviewById(el){
  var card=el.closest('[data-empid]');
  var empId=card?card.getAttribute('data-empid'):'';
  var sel=document.getElementById('rev-month');
  var monthStr=sel?sel.value:'';
  if(empId&&monthStr)printMonthlyReview(empId,monthStr);
}
