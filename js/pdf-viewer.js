// ── عرض PDF داخل التطبيق ──
function openPDFViewer(data){
  var c=data.pct>=90?'#16A34A':data.pct>=70?'#D97706':data.pct>=50?'#F97316':'#DC2626';
  var html='<div class="shtitle">'+data.title+'</div>';
  html+='<div style="text-align:center;margin-bottom:12px;">';
  html+='<div style="font-size:11px;color:#8E8E93;">'+data.date+(data.shift?' · '+data.shift:'')+(data.supervisor?' · '+data.supervisor:'')+'</div>';
  html+='<div style="font-size:36px;font-weight:800;color:'+c+';margin:8px 0;">'+data.pct+'%</div>';
  html+='<div style="font-size:14px;font-weight:700;color:'+c+';">'+data.grade+'</div>';
  if(data.type==='emp_eval'){
    html+='<div style="font-size:12px;color:#636366;">'+data.total+'/'+data.maxPts+' نقطة</div>';
  } else {
    html+='<div style="font-size:12px;color:#636366;">'+data.yes+'/'+data.total+' مطابق</div>';
  }
  html+='</div>';
  // تحويل scores (تقييم موظف) أو items (تقييم فرع) للعرض
  var displayItems=data.items||(data.scores?data.scores.map(function(s,si){if(typeof s==='object')return{label:s.label||'بند '+(si+1),val:s.val||0,cat:s.cat||''};return{label:'بند '+(si+1),val:s||0,cat:''};}):[]);
  if(displayItems.length){
    var lastCat='';
    html+='<div style="background:#F9F9FB;border-radius:10px;padding:10px;margin-bottom:10px;">';
    displayItems.forEach(function(item){
      if(item.cat&&item.cat!==lastCat){
        html+='<div style="font-size:11px;font-weight:700;color:#003B72;margin-top:8px;margin-bottom:4px;">'+item.cat+'</div>';
        lastCat=item.cat;
      }
      // تقييم الموظف: val هو نقاط (0-5)، تقييم الفرع: val هو 0/1
      var isEmpEval=data.type==='emp_eval';
      var displayVal=isEmpEval?(item.val||0)+' نقطة':'';
      var ok=isEmpEval?(item.val>0):(item.val===1);
      html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid #F2F2F7;">';
      html+='<div style="font-size:11px;flex:1;">'+item.label+'</div>';
      if(isEmpEval){
        html+='<span style="font-size:12px;font-weight:700;color:'+(ok?'#16A34A':'#8E8E93')+';">'+displayVal+'</span>';
      } else {
        html+='<span style="font-size:13px;font-weight:700;color:'+(ok?'#16A34A':'#DC2626')+'">'+(ok?'✓':'✗')+'</span>';
      }
      html+='</div>';
    });
    html+='</div>';
  }
  if(data.notes){html+='<div style="background:#FFFBEB;border-radius:9px;padding:10px;margin-bottom:10px;"><div style="font-size:11px;font-weight:700;color:#92400E;margin-bottom:4px;">ملاحظات</div><div style="font-size:12px;color:#1C1C1E;">'+data.notes+'</div></div>';}
  html+='<div class="fbrow">';
  html+='<button class="fcancel" onclick="closeM()">إغلاق</button>';
  html+='<button class="fok" onclick="printPDF()">🖨️ طباعة PDF</button>';
  html+='</div>';
  window._currentPDFData=data;
  showM(html);
}

function printPDF(){
  var data=window._currentPDFData;if(!data)return;
  var c=data.pct>=90?'#16A34A':data.pct>=70?'#D97706':data.pct>=50?'#F97316':'#DC2626';
  var itemsHTML='';
  var printItems=data.items||(data.scores?data.scores.map(function(s,si){if(typeof s==='object')return{label:s.label||'بند '+(si+1),val:s.val||0,cat:s.cat||''};return{label:'بند '+(si+1),val:s||0,cat:''};}):[]);
  var isEmpEval=data.type==='emp_eval';
  if(printItems.length){
    var lastCat='';
    printItems.forEach(function(item){
      if(item.cat&&item.cat!==lastCat){
        itemsHTML+='<div class="cat-hd">'+item.cat+'</div>';lastCat=item.cat;
      }
      if(isEmpEval){
        itemsHTML+='<div class="row"><span class="lbl">'+item.label+'</span><span style="color:'+(item.val>0?'#16A34A':'#8E8E93')+';font-weight:700">'+(item.val||0)+' نقطة</span></div>';
      } else {
        itemsHTML+='<div class="row"><span class="lbl">'+item.label+'</span><span style="color:'+(item.val===1?'#16A34A':'#DC2626')+';font-weight:700">'+(item.val===1?'✓':'✗')+'</span></div>';
      }
    });
  }
  var w=window.open('','_blank','width=800,height=900');
  w.document.write('<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><title>'+data.title+'</title><style>'+
    'body{font-family:Arial,sans-serif;padding:30px;direction:rtl;color:#1C1C1E;}'+
    'h1{font-size:20px;margin-bottom:4px;color:#1A4A7A;}.sub{font-size:12px;color:#8E8E93;margin-bottom:16px;}'+
    '.score-box{text-align:center;background:#F9F9FB;border-radius:12px;padding:16px;margin-bottom:20px;}'+
    '.pct{font-size:48px;font-weight:800;color:'+c+';}.grade{font-size:18px;font-weight:700;color:'+c+';}'+
    '.cat-hd{font-size:12px;font-weight:700;color:#003B72;margin:12px 0 4px;border-bottom:2px solid #E8EFF8;padding-bottom:4px;}'+
    '.row{display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #F2F2F7;font-size:12px;}'+
    '.lbl{flex:1;}.notes{background:#FFFBEB;border-radius:8px;padding:10px;margin-top:16px;font-size:12px;}'+
    '.footer{margin-top:24px;font-size:10px;color:#8E8E93;text-align:center;border-top:1px solid #E5E5EA;padding-top:12px;}'+
    '@media print{body{padding:15px;}button{display:none;}}'+
    '</style></head><body>'+
    '<h1>'+data.title+'</h1>'+
    '<div class="sub">'+data.date+(data.shift?' · '+data.shift:'')+(data.supervisor?' · '+data.supervisor:'')+'</div>'+
    '<div class="score-box"><div class="pct">'+data.pct+'%</div><div class="grade">'+data.grade+'</div>'+
    '<div style="font-size:13px;color:#636366;margin-top:4px;">'+(data.type==='emp_eval'?data.total+'/'+data.maxPts+' نقطة':data.yes+'/'+data.total+' مطابق')+'</div></div>'+
    itemsHTML+
    (data.notes?'<div class="notes"><strong>ملاحظات:</strong><br>'+data.notes+'</div>':'')+
    '<div class="footer">نظام رشف · '+data.savedAt+'</div>'+
    '<br><button onclick="window.print()" style="width:100%;padding:12px;background:#003B72;color:#fff;border:none;border-radius:9px;font-size:14px;font-weight:700;cursor:pointer;">🖨️ طباعة / حفظ PDF</button>'+
    '</body></html>');
  w.document.close();
}

// ══════════════════════════════════════════════════════════
// صفحة السجلات المحفوظة — للرجوع لأي تقييم
// ══════════════════════════════════════════════════════════


async function initPDFRecords(body){
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  var cols=['branchEvalPDFs','empEvalPDFs','warehouseEvalPDFs','housingEvalPDFs'];
  var all=[];
  for(var i=0;i<cols.length;i++){
    try{
      var recs=await fbGet(cols[i]);
      recs.forEach(function(r){r._col=cols[i];});
      all=all.concat(recs);
    }catch(e){}
  }
  all.sort(function(a,b){return (b.savedAt||'').localeCompare(a.savedAt||'');});
  renderPDFRecords(body,all);
}

function renderPDFRecords(body,all){
  if(!all||!all.length){
    body.innerHTML='<div class="empty-st"><div style="font-size:40px;">📄</div><div style="font-size:13px;margin-top:10px;">لا توجد سجلات محفوظة بعد</div></div>';
    return;
  }
  var h='<div class="sechd">السجلات المحفوظة ('+all.length+')</div>';
  var typeIcons={'branch_eval':'🏪','emp_eval':'⭐','warehouse_eval':'📦','housing_eval':'🏠'};
  all.forEach(function(r,ri){
    var icon=typeIcons[r.type]||'📄';
    var c=(r.pct||0)>=90?'#16A34A':(r.pct||0)>=70?'#D97706':(r.pct||0)>=50?'#F97316':'#DC2626';
    h+='<div style="background:#fff;border-radius:11px;border:1px solid #E5E5EA;padding:12px;margin-bottom:8px;display:flex;align-items:center;gap:11px;" onclick="openPDFViewer(window._pdfRecs['+ri+'])" style="cursor:pointer;">';
    h+='<div style="font-size:26px;">'+icon+'</div>';
    h+='<div style="flex:1;"><div style="font-size:13px;font-weight:600;">'+r.title+'</div>';
    h+='<div style="font-size:11px;color:#8E8E93;">'+r.date+(r.shift?' · '+r.shift:'')+(r.supervisor?' · '+r.supervisor:'')+'</div></div>';
    h+='<div style="text-align:center;"><div style="font-size:16px;font-weight:800;color:'+c+';">'+(r.pct||0)+'%</div>';
    h+='<div style="font-size:10px;color:'+c+';">'+r.grade+'</div></div>';
    h+='</div>';
  });
  window._pdfRecs=all;
  body.innerHTML=h;
  // Make rows clickable
  body.querySelectorAll('[onclick]').forEach(function(el){el.style.cursor='pointer';});
}

// ══════════════════════════════════════════════════════════
// نظام المهام اليومية
// ══════════════════════════════════════════════════════════

var _tasks=[], _tasksLoaded=false;

async function loadTasks(){
  if(_tasksLoaded)return;
  _tasks=await fbGet('tasks');
  _tasksLoaded=true;
}
