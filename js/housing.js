// ── صفحة السكن عند صالح ──
async function initHousingPage(){
  var body=document.getElementById('housing-body');
  if(!body)return;
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  var res=await Promise.all([fbGet('employees'),fbGet('housingEvals')]);
  emps=res[0];
  window._housingEvals=res[1]||[];
  renderHousingAdminPage(body);
}

function renderHousingAdminPage(body){
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var evals=window._housingEvals||[];
  var h='';
  // ملخص الشهر — فقط الفروع المفعّلة (housingRequired >= 1)
  var totalActive=0, totalDone=0;
  emps.forEach(function(emp){
    var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.name.includes('\u0645\u0639\u0645\u0644')&&!b.isLabBranch;});
    branches.forEach(function(b,i){if(_isOvCopy(b,emp))return; // نسخة رقابية مكررة
      var req=b.housingRequired||0;
      if(req<1)return;
      totalActive++;
      var done=evals.filter(function(e){return e.supervisorId===emp.id&&eBranchMatch(e,b&&b.branchId||'',i)&&(e.date||'').startsWith(monthKey);}).length;
      if(done>=req)totalDone++;
    });
  });
  var pct=totalActive>0?Math.round(totalDone/totalActive*100):0;
  var lc=totalActive>0&&totalDone>=totalActive?'#16A34A':totalDone>0?'#D97706':'#C7C7CC';
  h+='<div style="background:#fff;border-radius:12px;border:1.5px solid #E5E5EA;padding:13px;margin-bottom:14px;">';
  h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">';
  h+='<div><div style="font-size:14px;font-weight:700;">\ud83c\udfe0 \u062a\u0642\u0627\u0631\u064a\u0631 \u0627\u0644\u0633\u0643\u0646 \u2014 \u0647\u0630\u0627 \u0627\u0644\u0634\u0647\u0631</div>';
  h+='<div style="font-size:11px;color:#8E8E93;">'+totalActive+' \u0633\u0643\u0646 \u0645\u0641\u0639\u0651\u0644</div></div>';
  h+='<div style="text-align:center;"><div style="font-size:20px;font-weight:800;color:'+lc+';">'+totalDone+'/'+totalActive+'</div>';
  h+='<div style="font-size:10px;color:'+lc+';">'+(totalActive>0&&totalDone>=totalActive?'\u2713 \u0645\u0643\u062a\u0645\u0644':totalDone>0?'\u062c\u0627\u0631\u064a':'\u0644\u0645 \u064a\u0628\u062f\u0623')+'</div></div></div>';
  h+='<div style="height:6px;background:#E5E5EA;border-radius:3px;overflow:hidden;"><div style="height:100%;width:'+pct+'%;background:'+lc+';border-radius:3px;"></div></div>';
  h+='</div>';
  // تفاصيل حسب المشرف
  emps.forEach(function(emp){
    var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.name.includes('\u0645\u0639\u0645\u0644')&&!b.isLabBranch;});
    if(!branches.length)return;
    h+='<div class="sechd">'+emp.name+'</div>';
    branches.forEach(function(b,i){if(_isOvCopy(b,emp))return; // نسخة رقابية مكررة
      var req=b.housingRequired||0;
      var brEvals=evals.filter(function(e){return e.supervisorId===emp.id&&eBranchMatch(e,b&&b.branchId||'',i)&&(e.date||'').startsWith(monthKey);});
      var done=brEvals.length;
      var last=brEvals.slice().sort(function(a,c){return (c.date||'').localeCompare(a.date||'');})[0];
      var isActive=req>=1;
      var completed=done>=req&&req>=1;
      var c=!isActive?'#8E8E93':completed?'#16A34A':done>0?'#D97706':'#C7C7CC';
      var borderC=completed?'#34C759':done>0&&isActive?'#F59E0B':'#E5E5EA';
      h+='<div style="background:#fff;border-radius:10px;border:1px solid '+borderC+';padding:11px;margin-bottom:8px;">';
      h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">';
      h+='<div style="flex:1;"><div style="font-size:13px;font-weight:600;">'+b.name+'</div>';
      h+='<div style="font-size:10px;color:#8E8E93;">'+(b.region||'')+'</div></div>';
      h+='<div style="display:flex;align-items:center;gap:5px;">';
      h+='<button onclick="adjHousingReq(\''+emp.id+'\','+i+',-1)" style="width:24px;height:24px;background:#F2F2F7;border:none;border-radius:50%;font-size:14px;cursor:pointer;line-height:1;">\u2212</button>';
      h+='<span style="font-size:13px;font-weight:700;color:#003B72;min-width:18px;text-align:center;" id="hr-'+emp.id+'-'+i+'">'+req+'</span>';
      h+='<button onclick="adjHousingReq(\''+emp.id+'\','+i+',1)" style="width:24px;height:24px;background:#003B72;color:#fff;border:none;border-radius:50%;font-size:14px;cursor:pointer;line-height:1;">+</button>';
      h+='<span style="font-size:10px;color:#8E8E93;">/\u0634\u0647\u0631</span>';
      h+='</div>';
      h+='<div style="text-align:center;min-width:48px;"><div style="font-size:14px;font-weight:800;color:'+c+';">'+done+(isActive?'/'+req:'')+'</div>';
      h+='<div style="font-size:9px;color:'+c+';">'+(isActive?(completed?'\u2713 \u0645\u0643\u062a\u0645\u0644':done>0?'\u062c\u0627\u0631\u064a':'\u0644\u0645 \u064a\u0628\u062f\u0623'):'\u063a\u064a\u0631 \u0645\u0637\u0644\u0648\u0628')+'</div></div>';
      h+='</div>';
      if(last){
        var lc2=last.pct>=80?'#16A34A':last.pct>=50?'#D97706':'#DC2626';
        h+='<div style="font-size:10px;color:#8E8E93;margin-top:6px;">'+last.date+' \u2014 <span style="color:'+lc2+';font-weight:600;">'+last.yes+'/'+formItems('housing').length+' \u0645\u0637\u0627\u0628\u0642 ('+last.pct+'% \u00b7 '+last.grade+')</span></div>';
      }
      h+='</div>';
    });
  });
  body.innerHTML=h||'<div class="empty-st"><div style="font-size:36px;">\ud83c\udfe0</div><div style="font-size:13px;margin-top:10px;">\u0644\u0627 \u062a\u0648\u062c\u062f \u0641\u0631\u0648\u0639</div></div>';
}

async function adjHousingReq(empId,branchIdx,delta){
  var emp=emps.find(function(e){return e.id===empId;});
  if(!emp)return;
  var branches=[].concat(emp.branches||[]);
  var b=branches[branchIdx];if(!b)return;
  var cur=b.housingRequired||0;
  var nv=Math.max(0,Math.min(8,cur+delta));
  if(nv===cur)return;
  branches[branchIdx]=Object.assign({},b,{housingRequired:nv});
  var el=document.getElementById('hr-'+empId+'-'+branchIdx);
  if(el)el.textContent=nv;
  await fbUp('employees',empId,{branches:branches});
  var i=emps.findIndex(function(x){return x.id===empId;});
  if(i!==-1)emps[i].branches=branches;
  var body=document.getElementById('housing-body');
  if(body)renderHousingAdminPage(body);
}

// ── صفحة السكن للمشرف ──
async function initSupHousingPage(body){
  body.innerHTML='<div class="load-st">\u062c\u0627\u0631\u064a \u0627\u0644\u062a\u062d\u0645\u064a\u0644...</div>';
  var res=await Promise.all([fbGet('housingEvals'),fbGet('employees')]);
  window._housingEvals=res[0]||[];
  emps=res[1];
  if(curUser&&curUser.id){var fresh=emps.find(function(e){return e.id===curUser.id;});if(fresh)curUser=fresh;}
  renderSupHousingPage(body);
}

function renderSupHousingPage(body){
  if(!curUser)return;
  var allBranches=(curUser.branches||[]).filter(function(b){return b&&b.name&&!b.name.includes('\u0645\u0639\u0645\u0644')&&!b.isLabBranch;});
  var activeBranches=allBranches.map(function(b,i){return{b:b,i:i};}).filter(function(obj){return (obj.b.housingRequired||0)>=1&&branchPerm(obj.b,'primary','housing');});
  var evals=window._housingEvals||[];
  var now=new Date();
  var monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var h='';
  if(!activeBranches.length){
    body.innerHTML='<div class="empty-st"><div style="font-size:40px;">\ud83c\udfe0</div><div style="font-size:13px;margin-top:10px;">\u0644\u0627 \u062a\u0648\u062c\u062f \u0633\u0643\u0646\u0627\u062a \u0645\u0637\u0644\u0648\u0628\u0629 \u0647\u0630\u0627 \u0627\u0644\u0634\u0647\u0631</div></div>';
    return;
  }
  h+='<div class="sechd">\u0633\u0643\u0646\u0627\u062a\u064a ('+activeBranches.length+')</div>';
  activeBranches.forEach(function(obj){
    var b=obj.b, i=obj.i;
    var req=b.housingRequired||1;
    var brEvals=evals.filter(function(e){return e.supervisorId===curUser.id&&eBranchMatch(e,b&&b.branchId||'',i)&&(e.date||'').startsWith(monthKey);}).sort(function(a,c){return (c.date||'').localeCompare(a.date||'');});
    var done=brEvals.length;
    var remaining=Math.max(0,req-done);
    var completed=done>=req;
    var last=brEvals[0];
    var c=completed?'#16A34A':done>0?'#D97706':'#DC2626';
    h+='<div style="background:#fff;border-radius:13px;border:1.5px solid '+(completed?'#34C759':done>0?'#F59E0B':'#E5E5EA')+';padding:13px;margin-bottom:11px;">';
    h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">';
    h+='<div style="flex:1;"><div style="font-size:14px;font-weight:700;">'+b.name+'</div>';
    h+='<div style="font-size:11px;color:#8E8E93;">'+(b.region||'')+(req>1?' \u00b7 \u0645\u0637\u0644\u0648\u0628 '+req+'/\u0634\u0647\u0631':'')+'</div></div>';
    h+='<div style="text-align:center;"><div style="font-size:18px;font-weight:800;color:'+c+';">'+done+'/'+req+'</div>';
    h+='<div style="font-size:10px;font-weight:600;color:'+c+';">'+(completed?'\u2713 \u0645\u0643\u062a\u0645\u0644':remaining+' \u0645\u062a\u0628\u0642\u064a')+'</div></div></div>';
    h+='<div style="height:5px;background:#E5E5EA;border-radius:3px;overflow:hidden;margin-bottom:8px;">';
    h+='<div style="height:100%;width:'+Math.min(100,Math.round(done/req*100))+'%;background:'+c+';border-radius:3px;"></div></div>';
    if(last){
      var lc=last.pct>=80?'#16A34A':last.pct>=50?'#D97706':'#DC2626';
      h+='<div style="font-size:10px;color:#8E8E93;margin-bottom:7px;">\u0622\u062e\u0631 \u062a\u0642\u0631\u064a\u0631: '+last.date+' \u2014 <span style="color:'+lc+';font-weight:600;">'+last.yes+'/'+formItems('housing').length+' \u0645\u0637\u0627\u0628\u0642 ('+last.grade+')</span></div>';
    }
    h+='<button data-bidx="'+i+'" data-bname="'+b.name+'" data-bid="'+(b.branchId||'')+'" onclick="_housingBtn(this)" style="width:100%;padding:10px;background:'+(completed?'#F2F2F7':'#003B72')+';color:'+(completed?'#1C1C1E':'#fff')+';border:none;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;">'+(completed?'+ \u062a\u0642\u0631\u064a\u0631 \u0625\u0636\u0627\u0641\u064a':'\ud83d\udccb \u0631\u0641\u0639 \u0627\u0644\u062a\u0642\u0631\u064a\u0631')+'</button>';
    h+='</div>';
  });
  body.innerHTML=h;
}

function _housingBtn(el){
  var idx=parseInt(el.getAttribute('data-bidx'));
  var bname=el.getAttribute('data-bname');
  var bid=el.getAttribute('data-bid')||'';
  openHousingForm(idx,bname,bid);
}

function openHousingForm(branchIdx,branchName,branchId){
  window._hsBrId=branchId||'';
  var today=bizDate();
  var total=formItems('housing').length;
  var html='<div class="shtitle">\u062a\u0642\u0631\u064a\u0631 \u0633\u0643\u0646 \u2014 '+branchName+'</div>';
  html+='<div style="font-size:11px;color:#8E8E93;text-align:center;margin-bottom:12px;">'+today+' \u00b7 '+total+' \u0628\u0646\u0648\u062f</div>';
  html+='<div style="background:#F9F9FB;border-radius:10px;padding:11px;margin-bottom:10px;">';
  formItems('housing').forEach(function(item,i){
    var id='hsi_'+i;
    html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid #F2F2F7;">';
    html+='<div style="font-size:12px;color:#1C1C1E;flex:1;padding-left:10px;">'+item+'</div>';
    html+='<div style="display:flex;gap:10px;flex-shrink:0;">';
    html+='<label style="cursor:pointer;display:flex;align-items:center;gap:3px;"><input type="radio" name="'+id+'" value="1" onchange="updateHousingTotal()"/><span style="font-size:13px;color:#16A34A;font-weight:700;">\u2713</span></label>';
    html+='<label style="cursor:pointer;display:flex;align-items:center;gap:3px;"><input type="radio" name="'+id+'" value="0" onchange="updateHousingTotal()"/><span style="font-size:13px;color:#DC2626;font-weight:700;">\u2717</span></label>';
    html+='</div></div>';
  });
  html+='</div>';
  html+='<div style="position:sticky;bottom:0;background:#fff;padding:10px 0;border-top:1px solid #E5E5EA;margin-top:8px;">';
  html+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">';
  html+='<span style="font-size:13px;font-weight:600;">\u0627\u0644\u0628\u0646\u0648\u062f \u0627\u0644\u0645\u0637\u0627\u0628\u0642\u0629</span>';
  html+='<span id="hs-total" style="font-size:20px;font-weight:800;color:#003B72;">0/'+total+'</span></div>';
  html+='<label class="flbl">\u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0648\u0627\u0644\u0645\u0639\u0627\u0644\u062c\u0627\u062a</label>';
  html+='<textarea class="finp" id="hs-notes" rows="3" style="resize:none;height:65px;" placeholder="\u0627\u0630\u0643\u0631 \u0623\u064a \u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0623\u0648 \u0628\u0646\u0648\u062f \u062a\u062d\u062a\u0627\u062c \u0645\u0639\u0627\u0644\u062c\u0629..."></textarea>';
  html+='<div class="fbrow"><button class="fcancel" onclick="closeM()">\u0625\u0644\u063a\u0627\u0621</button>';
  html+='<button class="fok" id="fok" onclick="saveHousingEval('+branchIdx+',\''+branchName+'\')">\u062d\u0641\u0638 \u0627\u0644\u062a\u0642\u0631\u064a\u0631</button></div></div>';
  window._hsTotal=total;
  showM(html);
}

function updateHousingTotal(){
  var total=window._hsTotal||formItems('housing').length,yes=0;
  for(var i=0;i<total;i++){var s=document.querySelector('input[name=hsi_'+i+']:checked');if(s&&s.value==='1')yes++;}
  var pct=Math.round(yes/total*100);
  var c=pct>=80?'#16A34A':pct>=50?'#D97706':'#DC2626';
  var el=document.getElementById('hs-total');
  if(el){el.textContent=yes+'/'+total+' ('+pct+'%)';el.style.color=c;}
}

async function saveHousingEval(branchIdx,branchName){
  var total=window._hsTotal||formItems('housing').length;
  var scores=[],missing=0;
  for(var i=0;i<total;i++){var s=document.querySelector('input[name=hsi_'+i+']:checked');if(!s){missing++;scores.push(-1);}else scores.push(parseInt(s.value));}
  if(missing>0&&!confirm(missing+' \u0628\u0646\u062f \u0644\u0645 \u064a\u064f\u062d\u062f\u062f. \u0645\u062a\u0627\u0628\u0639\u0629\u061f'))return;
  var yes=scores.filter(function(v){return v===1;}).length;
  var pct=Math.round(yes/total*100);
  var grade=pct>=90?'\u0645\u0645\u062a\u0627\u0632':pct>=70?'\u062c\u064a\u062f \u062c\u062f\u0627\u064b':pct>=50?'\u062c\u064a\u062f':pct>=30?'\u0645\u062a\u0648\u0633\u0637':'\u0636\u0639\u064a\u0641';
  var notes=(document.getElementById('hs-notes').value||'').trim();
  var btn=document.getElementById('fok');if(btn){btn.disabled=true;btn.textContent='\u062c\u0627\u0631\u064a...';}
  var data={supervisorId:curUser?curUser.id:'',supervisorName:curUser?curUser.name:'',branchIdx:branchIdx,branchId:window._hsBrId||'',branchName:branchName,date:bizDate(),savedAt:new Date().toISOString(),scores:scores,yes:yes,total:total,pct:pct,grade:grade,notes:notes};
  var res=await fbAdd('housingEvals',data);
  if(!window._housingEvals)window._housingEvals=[];
  window._housingEvals.push(Object.assign({id:res&&res.name?res.name.split('/').pop():''},data));
  await savePDFRecord('housingEvalPDFs',buildHousingEvalPDF(data));
  closeM();
  var body=document.getElementById('sup-mod-body');
  if(body)renderSupHousingPage(body);
  alert('\u2713 \u062a\u0645 \u0627\u0644\u062d\u0641\u0638: '+branchName+'\n'+yes+'/'+total+' \u0645\u0637\u0627\u0628\u0642 ('+grade+')');
}

function evalHousingRating(emp, year, month){
  var monthKey=year+'-'+String(month+1).padStart(2,'0');
  var branches=(emp.branches||[]).filter(function(b){return b&&b.name&&!b.name.includes('\u0645\u0639\u0645\u0644')&&!b.isLabBranch;});
  var activeBranches=branches.map(function(b,i){return{b:b,i:i};}).filter(function(obj){return (obj.b.housingRequired||0)>=1&&branchPerm(obj.b,'primary','housing');});
  if(!activeBranches.length)return{noData:true};
  var evals=(window._housingEvals||[]).filter(function(e){return e.supervisorId===emp.id&&(e.date||'').startsWith(monthKey);});
  var totalReq=activeBranches.length, done=0, avgPct=0;
  activeBranches.forEach(function(obj){
    var req=obj.b.housingRequired||1;
    var brEvals=evals.filter(function(e){return eBranchMatch(e,obj.b.branchId,obj.i);});
    if(brEvals.length>=req)done++;
  });
  // النقاط على رفع التقرير (الإجراء) وليس على نسبة المطابقة
  var completionPct=totalReq>0?Math.min(100,Math.round(done/totalReq*100)):0;
  return{done:done,required:totalReq,pct:completionPct,noData:false};
}
// ══════════════════════════════════════════════════════════
// نظام PDF — حفظ التقييمات وعرضها
// ══════════════════════════════════════════════════════════
