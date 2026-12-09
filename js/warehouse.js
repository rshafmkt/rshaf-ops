// ── صفحة المستودع عند صالح ──
async function initWarehousePage(){
  var body=document.getElementById('warehouse-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  var res=await Promise.all([fbGet('employees'),fbGet('warehouseEvals'),fbGet('warehouseSettings')]);
  emps=res[0];
  window._warehouseEvals=res[1];
  var ws=res[2]||[];
  window._warehouseSettings=ws.length?ws[0]:{supId:'',evalCount:1};
  renderWarehouseAdminPage(body);
}

function renderWarehouseAdminPage(body){
  var settings=window._warehouseSettings||{evalCount:1};
  var sup=getWarehouseSup();
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var evals=(window._warehouseEvals||[]).filter(function(e){return (e.date||'').startsWith(monthKey);});
  var done=evals.length;
  var req=settings.evalCount||1;
  var lc=done>=req?'#16A34A':done>0?'#D97706':'#C7C7CC';
  var h='';

  // Settings card
  var supOpts=emps.map(function(e){return '<option value="'+e.id+'"'+(sup&&e.id===sup.id?' selected':'')+'>'+e.name+'</option>';}).join('');
  h+='<div style="background:#E8EFF8;border-radius:12px;padding:13px;margin-bottom:14px;">';
  h+='<div style="font-size:13px;font-weight:700;color:#003B72;margin-bottom:10px;">⚙️ إعدادات المستودع</div>';
  h+='<label class="flbl" style="color:#003B72;">المشرف المسؤول</label>';
  h+='<div style="display:flex;gap:8px;margin-bottom:10px;">'+
    '<select class="finp" id="wh-sup-sel" style="margin-bottom:0;flex:1;"><option value="">— اختر —</option>'+supOpts+'</select>'+
    '<button onclick="saveWarehouseSup()" style="padding:8px 14px;background:#003B72;color:#fff;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;">حفظ</button>'+
    '</div>';
  h+='<label class="flbl" style="color:#003B72;">عدد التقييمات المطلوبة شهرياً</label>';
  h+='<div style="display:flex;align-items:center;justify-content:center;gap:12px;padding:8px;">'+
    '<button onclick="adjWarehouseSetting(-1)" style="width:32px;height:32px;background:#003B72;color:#fff;border:none;border-radius:50%;font-size:18px;cursor:pointer;">−</button>'+
    '<span id="wh-eval-cnt" style="font-size:26px;font-weight:800;color:#003B72;min-width:32px;text-align:center;">'+req+'</span>'+
    '<button onclick="adjWarehouseSetting(1)" style="width:32px;height:32px;background:#003B72;color:#fff;border:none;border-radius:50%;font-size:18px;cursor:pointer;">+</button>'+
    '</div>';
  h+='<button onclick="saveWarehouseSettings()" style="width:100%;padding:9px;background:#003B72;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">💾 حفظ الإعدادات</button>';
  h+='</div>';

  // Evals this month
  h+='<div class="sechd">تقييمات المستودع هذا الشهر</div>';
  h+='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(done>=req?'#34C759':'#E5E5EA')+';padding:13px;margin-bottom:14px;">';
  h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
    '<div><div style="font-size:14px;font-weight:700;">📦 المستودع</div>'+
    '<div style="font-size:11px;color:#8E8E93;">مشرف: '+(sup?sup.name:'لم يُحدد')+'</div></div>'+
    '<div style="text-align:center;"><div style="font-size:20px;font-weight:800;color:'+lc+';">'+done+'/'+req+'</div>'+
    '<div style="font-size:10px;color:'+lc+';">'+(done>=req?'✓ مكتمل':done>0?'جاري':'لم يبدأ')+'</div></div></div>';
  if(evals.length){
    var last=evals.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})[0];
    var pc=last.pct>=90?'#16A34A':last.pct>=70?'#D97706':'#DC2626';
    h+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">'+
      '<div style="flex:1;height:5px;background:#E5E5EA;border-radius:3px;overflow:hidden;">'+
      '<div style="height:100%;width:'+last.pct+'%;background:'+pc+';border-radius:3px;"></div></div>'+
      '<span style="font-size:11px;font-weight:700;color:'+pc+';">'+last.pct+'% ('+last.grade+')</span></div>';
    h+='<div style="font-size:10px;color:#8E8E93;">آخر تقييم: '+last.date+' · '+last.supervisorName+'</div>';
  }
  h+='</div>';
  body.innerHTML=h;
}

function adjWarehouseSetting(delta){
  if(!window._warehouseSettings)window._warehouseSettings={evalCount:1};
  window._warehouseSettings.evalCount=Math.max(1,Math.min(8,(window._warehouseSettings.evalCount||1)+delta));
  var el=document.getElementById('wh-eval-cnt');
  if(el)el.textContent=window._warehouseSettings.evalCount;
}

async function saveWarehouseSup(){
  var sel=document.getElementById('wh-sup-sel');
  if(!sel||!sel.value){alert('اختر مشرفاً');return;}
  if(!window._warehouseSettings)window._warehouseSettings={evalCount:1};
  window._warehouseSettings.supId=sel.value;
  await saveWarehouseSettingsToDb();
  var body=document.getElementById('warehouse-body');
  if(body)renderWarehouseAdminPage(body);
}

async function saveWarehouseSettings(){
  await saveWarehouseSettingsToDb();
  var body=document.getElementById('warehouse-body');
  if(body)renderWarehouseAdminPage(body);
}

async function saveWarehouseSettingsToDb(){
  var s=window._warehouseSettings||{evalCount:1};
  var existing=await fbGet('warehouseSettings');
  if(existing&&existing.length&&existing[0].id){
    await fbUp('warehouseSettings',existing[0].id,s);
  } else {
    await fbAdd('warehouseSettings',s);
  }
}

// ── صفحة المستودع للمشرف ──
async function initSupWarehousePage(body){
  if(!window._warehouseSettings)await loadWarehouseSettings();
  var wSup=getWarehouseSup();
  if(!wSup||!curUser||wSup.id!==curUser.id){
    body.innerHTML='<div class="empty-st"><div style="font-size:40px;">📦</div>'+
      '<div style="font-size:13px;margin-top:10px;">لستَ المشرف المسؤول عن المستودع</div></div>';
    return;
  }
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  var res=await fbGet('warehouseEvals');
  window._warehouseEvals=res;
  renderSupWarehousePage(body);
}

function renderSupWarehousePage(body){
  var settings=window._warehouseSettings||{evalCount:1};
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var evals=(window._warehouseEvals||[]).filter(function(e){return (e.date||'').startsWith(monthKey);});
  var req=settings.evalCount||1;
  var done=evals.length;
  var lc=done>=req?'#16A34A':done>0?'#D97706':'#C7C7CC';
  var h='<div style="background:#fff;border-radius:12px;border:1.5px solid '+(done>=req?'#34C759':'#E5E5EA')+';padding:13px;margin-bottom:14px;">';
  h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'+
    '<div><div style="font-size:15px;font-weight:700;">📦 المستودع</div>'+
    '<div style="font-size:11px;color:#8E8E93;">مطلوب '+req+' تقييم هذا الشهر</div></div>'+
    '<div style="font-size:20px;font-weight:800;color:'+lc+';">'+done+'/'+req+'</div></div>';
  if(evals.length){
    var last=evals.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');})[0];
    var pc=last.pct>=90?'#16A34A':last.pct>=70?'#D97706':'#DC2626';
    h+='<div style="font-size:11px;color:#8E8E93;margin-bottom:6px;">آخر تقييم: '+last.date+' — '+last.pct+'% ('+last.grade+')</div>';
  }
  h+='<button onclick="openWarehouseEval()" style="width:100%;padding:11px;background:#003B72;color:#fff;border:none;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;">📋 تقييم المستودع</button>';
  h+='</div>';
  body.innerHTML=h;
}

// نموذج تقييم المستودع
function openWarehouseEval(){
  var form=formSections('warehouse');
  var total=form.reduce(function(s,sec){return s+sec.items.length;},0);
  var today=bizDate();
  var html='<div class="shtitle">تقييم المستودع</div>';
  html+='<div style="font-size:11px;color:#8E8E93;text-align:center;margin-bottom:10px;">'+today+' · '+total+' بند</div>';
  var itemIdx=0;
  form.forEach(function(sec){
    html+='<div style="background:#F9F9FB;border-radius:10px;padding:11px;margin-bottom:10px;">';
    html+='<div style="font-size:12px;font-weight:700;color:#003B72;margin-bottom:8px;">'+sec.sec+'</div>';
    sec.items.forEach(function(item){
      var id='whi_'+itemIdx;
      html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid #F2F2F7;">';
      html+='<div style="font-size:12px;color:#1C1C1E;flex:1;padding-left:8px;">'+item+'</div>';
      html+='<div style="display:flex;gap:8px;flex-shrink:0;">';
      html+='<label style="cursor:pointer;display:flex;align-items:center;gap:3px;">'+
        '<input type="radio" name="'+id+'" value="1" onchange="updateWarehouseTotal()"/>'+
        '<span style="font-size:12px;color:#16A34A;font-weight:700;">✓</span></label>';
      html+='<label style="cursor:pointer;display:flex;align-items:center;gap:3px;">'+
        '<input type="radio" name="'+id+'" value="0" onchange="updateWarehouseTotal()"/>'+
        '<span style="font-size:12px;color:#DC2626;font-weight:700;">✗</span></label>';
      html+='</div></div>';
      itemIdx++;
    });
    html+='</div>';
  });
  html+='<div style="position:sticky;bottom:0;background:#fff;padding:10px 0;border-top:1px solid #E5E5EA;margin-top:10px;">';
  html+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">';
  html+='<span style="font-size:13px;font-weight:600;">البنود المطابقة</span>';
  html+='<span id="wh-total" style="font-size:20px;font-weight:800;color:#003B72;">0/'+total+'</span></div>';
  html+='<label class="flbl">ملاحظات</label>';
  html+='<textarea class="finp" id="wh-notes" rows="2" style="resize:none;height:50px;" placeholder="أي ملاحظات..."></textarea>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button>';
  html+='<button class="fok" id="fok" onclick="saveWarehouseEval()">حفظ التقييم</button></div></div>';
  window._whItemCount=itemIdx; window._whTotal=total;
  showM(html);
}

function updateWarehouseTotal(){
  var count=window._whItemCount||0,total=window._whTotal||1,yes=0;
  for(var i=0;i<count;i++){var s=document.querySelector('input[name=whi_'+i+']:checked');if(s&&s.value==='1')yes++;}
  var pct=Math.round(yes/total*100);
  var c=pct>=90?'#16A34A':pct>=70?'#D97706':pct>=50?'#F97316':'#DC2626';
  var el=document.getElementById('wh-total');
  if(el){el.textContent=yes+'/'+total+' ('+pct+'%)';el.style.color=c;}
}

async function saveWarehouseEval(){
  var count=window._whItemCount||0,total=window._whTotal||1;
  var scores=[],missing=0;
  for(var i=0;i<count;i++){var s=document.querySelector('input[name=whi_'+i+']:checked');if(!s){missing++;scores.push(0);}else scores.push(parseInt(s.value));}
  if(missing>0&&!confirm(missing+' بند لم يُقيَّم. متابعة؟'))return;
  var yes=scores.filter(function(v){return v===1;}).length;
  var pct=Math.round(yes/total*100);
  var grade=pct>=90?'ممتاز':pct>=70?'جيد جداً':pct>=50?'جيد':pct>=30?'متوسط':'ضعيف';
  var notes=(document.getElementById('wh-notes').value||'').trim();
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='جاري...';}
  var data={supervisorId:curUser?curUser.id:'',supervisorName:curUser?curUser.name:'',
    date:bizDate(),savedAt:new Date().toISOString(),
    scores:scores,yes:yes,total:total,pct:pct,grade:grade,notes:notes};
  var res=await fbAdd('warehouseEvals',data);
  if(!window._warehouseEvals)window._warehouseEvals=[];
  window._warehouseEvals.push(Object.assign({id:res&&res.name?res.name.split('/').pop():''},data));
  await savePDFRecord('warehouseEvalPDFs',buildWarehouseEvalPDF(data));
  closeM();
  var body=document.getElementById('sup-mod-body');
  if(body)renderSupWarehousePage(body);
  alert('✓ تم الحفظ: '+yes+'/'+total+' ('+grade+')');
}

// تقييم المستودع في التقييم الشهري
