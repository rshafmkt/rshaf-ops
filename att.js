// ══════════════════════════════════════════════════════════
// الحضور اليومي (بديل «بصمتك»)
// ══════════════════════════════════════════════════════════
// الموظف يسجّل حضوره وانصرافه من جواله هو:
//   1) بصمة الجوال (أو الوجه) عن طريق WebAuthn، والجوال يرتبط بالموظف أول مرة
//   2) الموقع لازم يكون داخل نطاق الفرع
//   3) صورة سيلفي مباشرة من الكاميرا (بدون الاستديو)
// المجموعات:
//   subEmployees/{id}.att = {enabled, branchId, branchName, start:'HH:MM', end:'HH:MM', off:[0..6], uid}
//   roles/{uid}  = {role:'staff', subId, name, branchId, branchName, supervisorId, start, end}
//   attGeo/{branchId} = {lat, lng, name}، وattGeo/_cfg = {radius, grace}
//   attDevices/{uid} = {credId, at}
//   attLogs/{subId_date} = {subId, name, branchId, branchName, supervisorId, date, start, end, in:{...}, out:{...}}
//   attPhotos/{id} = {subId, date, kind, data, at}
//   attLeaves/{id} = {subId, name, supervisorId, branchName, type, from, to, days, note, status:'pending'|'approved'|'rejected', at, by, decidedAt}
//   الموافقة تضيف الإجازة في subEmployees.leaves (نفس نظام الإجازات الحالي)
// المدير العام يشوف الكل، ومدير القسم (المشرف) يشوف الموظفين اللي تحته ويضبط إعداداتهم.

var ATT_DEF={radius:150,grace:10};
var _att={tab:'today',date:'',month:'',cfg:null,geo:{},logs:{}};
var curStaff=null;

function attNowIso(){return window.RS_NOW?new Date(window.RS_NOW).toISOString():new Date().toISOString();}
async function attDoc(col,id){
  try{var d=await _fbFetch(FB+'/'+col+'/'+encodeURIComponent(id)+'?key='+KEY);return d&&d.name?_fbDoc(d):null;}
  catch(e){if(e.status===404)return null;throw e;}
}
function attDist(a,b,c,d){var R=6371000,r=Math.PI/180,x=(c-a)*r,y=(d-b)*r,h=Math.sin(x/2)*Math.sin(x/2)+Math.cos(a*r)*Math.cos(c*r)*Math.sin(y/2)*Math.sin(y/2);return Math.round(2*R*Math.asin(Math.sqrt(h)));}
function attB64(buf){var s='',b=new Uint8Array(buf);for(var i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function attUnB64(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var bin=atob(s),b=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return b.buffer;}
function attRand(n){var b=new Uint8Array(n||32);crypto.getRandomValues(b);return b;}
function attIsWork(sub,date){var a=sub.att||{};return (a.off||[]).map(Number).indexOf(opsDow(date))<0;}

// ══ صفحة المدير / مدير القسم ══
function attScopeSubs(){
  var all=(subs||[]).filter(function(s){return !s.deleted;});
  if(curRole==='super')return all;
  if(curRole==='supervisor'&&curUser)return all.filter(function(s){return s.supervisorId===curUser.id;});
  return [];
}
async function attInit(body){
  window._attBody=body||document.getElementById('att-body');
  _att.date=_att.date||opsNow().date;_att.month=_att.month||_att.date.slice(0,7);
  _attBodyEl().innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{
    var r=await Promise.all([subs&&subs.length?subs:fbGet('subEmployees',{fresh:true}),emps.length?null:loadEmpsOnly(),fbGet('attGeo',{fresh:true})]);
    if(!subs||!subs.length)subs=r[0]||[];
    _att.geo={};(r[2]||[]).forEach(function(g){_att.geo[g.id]=g;});
    _att.cfg=Object.assign({},ATT_DEF,_att.geo._cfg||{});
    await attLoadLeaves();
  }catch(e){_attBodyEl().innerHTML='<div class="empty-st">تعذّر التحميل</div>';return;}
  attRender();
}
function _attBodyEl(){return window._attBody||document.getElementById('att-body');}
function attTab(t){_att.tab=t;attRender();}
function attRender(){
  var pend=(_att.leaves||[]).filter(function(x){return x.status==='pending';}).length;
  var tabs=[['today','اليوم'],['leaves','الإجازات'+(pend?' ('+pend+')':'')],['month','الشهر'],['staff','الموظفين']];if(curRole==='super')tabs.push(['settings','المواقع والإعدادات']);
  if(!tabs.some(function(t){return t[0]===_att.tab;}))_att.tab='today';
  _attBodyEl().innerHTML='<div class="seg" role="tablist">'+tabs.map(function(t){return '<button role="tab" class="'+(_att.tab===t[0]?'on':'')+'" onclick="attTab(\''+t[0]+'\')">'+t[1]+'</button>';}).join('')+'</div><div id="att-tab" class="rs-in"></div>';
  ({today:attRenderToday,leaves:attRenderLeaves,month:attRenderMonth,staff:attRenderStaff,settings:attRenderSettings})[_att.tab]();
}
var ATT_ST={leave:['إجازة','#7C3AED','#F5F3FF'],on:['حاضر','#16A34A','#ECFDF5'],late:['متأخر','#D97706','#FFF7ED'],out:['انصرف','#003B72','#E8EFF8'],absent:['غايب','#DC2626','#FEF2F2'],wait:['لسه','#636366','#F2F2F7'],off:['إجازة','#636366','#F2F2F7']};
function attChip(k,extra){var c=ATT_ST[k];return '<span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;color:'+c[1]+';background:'+c[2]+';white-space:nowrap;">'+c[0]+(extra||'')+'</span>';}
function attStatus(sub,log,date,now){
  var a=sub.att||{};
  if(!(log&&log.in)&&typeof isOnLeave==='function'&&isOnLeave(sub,date))return 'leave';
  if(!attIsWork(sub,date))return log&&log.in?(log.out?'out':'on'):'off';
  if(log&&log.in){if(log.out)return 'out';return (log.in.lateMin>0)?'late':'on';}
  var st=opsMin(a.start||'08:00')+((_att.cfg&&_att.cfg.grace)||ATT_DEF.grace);
  if(date<now.date||(date===now.date&&now.min>st))return 'absent';
  return 'wait';
}
async function attRenderToday(){
  var el=document.getElementById('att-tab');
  el.innerHTML='<input type="date" class="finp" value="'+_att.date+'" onchange="_att.date=this.value;attRenderToday();"/><div id="att-day"><div class="load-st">جاري التحميل...</div></div>';
  var list=attScopeSubs().filter(function(s){return s.att&&s.att.enabled;});
  var day=document.getElementById('att-day');
  if(!list.length){day.innerHTML='<div class="empty-st">ما فيه موظفين مفعّل لهم الحضور. فعّلهم من تبويب «الموظفين».</div>';return;}
  var logs=[];try{logs=await opsQuery('attLogs',[['date','EQUAL',_att.date]]);}catch(e){}
  var byS={};logs.forEach(function(l){byS[l.subId]=l;});_att.logs=byS;
  var now=opsNow(),t={on:0,late:0,out:0,absent:0,wait:0,off:0,leave:0};
  var rows=list.map(function(s){var lg=byS[s.id],k=attStatus(s,lg,_att.date,now);t[k]++;return {s:s,lg:lg,k:k};});
  var h='<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:12px;">'+
    [['on',t.on+t.out],['late',t.late],['absent',t.absent],['wait',t.wait]].map(function(x){var c=ATT_ST[x[0]];return '<div class="ops-stat" style="background:'+c[2]+';color:'+c[1]+';"><b>'+x[1]+'</b><span>'+(x[0]==='on'?'حضروا':c[0])+'</span></div>';}).join('')+'</div>';
  var byB={};rows.forEach(function(r){var b=(r.s.att.branchName||'بدون فرع');(byB[b]=byB[b]||[]).push(r);});
  Object.keys(byB).forEach(function(b){
    h+='<div class="card" style="padding:12px;margin-bottom:10px;"><b style="font-size:14px;">'+esc(b)+'</b>';
    byB[b].forEach(function(r){
      var lg=r.lg,tm=lg&&lg.in?'<span style="direction:ltr;">'+lg.in.hm+(lg.out?' – '+lg.out.hm:'')+'</span>':'<span style="direction:ltr;">'+(r.s.att.start||'')+'</span>';
      h+='<div class="ops-row" '+(lg?'onclick="attShowLog(\''+esc(r.s.id)+'\')"':'')+'><span style="flex:none;width:86px;color:#636366;font-size:12px;">'+tm+'</span><span style="flex:1;">'+esc(r.s.name)+'</span>'+attChip(r.k,lg&&lg.in&&lg.in.lateMin>0?' '+lg.in.lateMin+' د':'')+'</div>';
    });
    h+='</div>';
  });
  day.innerHTML=h;
}
async function attShowLog(subId){
  var lg=_att.logs[subId];if(!lg)return;
  showM('<div class="shtitle">'+esc(lg.name)+'</div><div class="load-st">جاري التحميل...</div>');
  var ph=[];try{ph=await opsQuery('attPhotos',[['subId','EQUAL',subId],['date','EQUAL',lg.date]]);}catch(e){}
  var pm={};ph.forEach(function(p){pm[p.id]=p.data;});
  function part(k,t){var x=lg[k];if(!x)return '';
    return '<div style="padding:9px 0;border-top:1px solid #F2F2F7;"><b style="font-size:13px;">'+t+' <span style="direction:ltr;">'+x.hm+'</span></b>'+
      '<div style="font-size:12px;color:#636366;margin:4px 0;">'+(x.bio?'✓ بصمة الجوال':'')+(x.dist!=null?' · على بُعد '+x.dist+' م من الفرع':' · موقع الفرع غير محدد')+(x.lateMin>0?' · تأخير '+x.lateMin+' د':'')+(x.earlyMin>0?' · خروج مبكر '+x.earlyMin+' د':'')+'</div>'+
      (pm[x.photoId]?'<img src="'+pm[x.photoId]+'" style="max-width:220px;border-radius:10px;"/>':'')+'</div>';}
  showM('<div class="shtitle">'+esc(lg.name)+'</div><div style="font-size:12px;color:#636366;margin-bottom:6px;">'+esc(lg.branchName||'')+' · '+lg.date+' · الدوام '+esc(lg.start||'')+'–'+esc(lg.end||'')+'</div>'+part('in','الحضور')+part('out','الانصراف')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
// ── الشهر ──
async function attRenderMonth(){
  var el=document.getElementById('att-tab');
  el.innerHTML='<div style="display:flex;gap:8px;"><input type="month" class="finp" id="att-m" value="'+_att.month+'" onchange="_att.month=this.value;attRenderMonth();" style="flex:1;"/><button onclick="attCsv()" style="flex:none;padding:0 14px;margin-bottom:11px;background:#E8EFF8;color:#003B72;border:none;border-radius:10px;font-weight:700;cursor:pointer;">تنزيل CSV</button></div><div id="att-mo"><div class="load-st">جاري التحميل...</div></div>';
  var m=_att.month,from=m+'-01',to=opsAddDays(opsAddDays(from,32).slice(0,7)+'-01',-1),now=opsNow();if(to>now.date)to=now.date;
  var logs=[];try{logs=await opsQuery('attLogs',[['date','GREATER_THAN_OR_EQUAL',from],['date','LESS_THAN_OR_EQUAL',m+'-31']]);}catch(e){}
  var idx={};logs.forEach(function(l){idx[l.subId+'_'+l.date]=l;});
  var list=attScopeSubs().filter(function(s){return s.att&&s.att.enabled;});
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
  if(!list.length){out.innerHTML='<div class="empty-st">ما فيه موظفين مفعّل لهم الحضور</div>';return;}
  out.innerHTML='<div class="card" style="padding:4px 12px;overflow-x:auto;"><table style="width:100%;font-size:12px;border-collapse:collapse;"><tr style="color:#636366;"><th style="text-align:right;padding:8px 4px;">الموظف</th><th>حضور</th><th>تأخير</th><th>دقائق</th><th>إجازة</th><th>غياب</th></tr>'+
    _att.monthRows.map(function(r){return '<tr style="border-top:1px solid #F2F2F7;"><td style="padding:8px 4px;">'+esc(r.s.name)+'<div style="color:#8E8E93;font-size:11px;">'+esc(r.s.att.branchName||'')+'</div></td><td style="text-align:center;">'+r.days+'</td><td style="text-align:center;color:'+(r.late?'#D97706':'inherit')+';">'+r.late+'</td><td style="text-align:center;">'+r.lateMin+'</td><td style="text-align:center;">'+r.leave+'</td><td style="text-align:center;color:'+(r.absent?'#DC2626':'inherit')+';font-weight:700;">'+r.absent+'</td></tr>';}).join('')+'</table></div>';
}
function attCsv(){
  var rows=_att.monthRows||[];if(!rows.length){alert('ما فيه بيانات');return;}
  var q=function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';};
  var csv='\ufeff'+['الموظف','الفرع','أيام الحضور','مرات التأخير','دقائق التأخير','خروج مبكر','أيام الإجازة','أيام الغياب'].map(q).join(',')+'\n'+
    rows.map(function(r){return [r.s.name,r.s.att.branchName||'',r.days,r.late,r.lateMin,r.early,r.leave,r.absent].map(q).join(',');}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='الحضور-'+_att.month+'.csv';document.body.appendChild(a);a.click();a.remove();
}
// ── الموظفين: إعدادات الحضور لكل موظف ──
function attRenderStaff(){
  var el=document.getElementById('att-tab'),list=attScopeSubs();
  var h='<div style="font-size:12px;color:#636366;line-height:1.7;margin-bottom:10px;">'+(curRole==='super'?'كل الموظفين.':'الموظفين اللي تحتك بس.')+' فعّل الحضور وحدد الفرع ووقت الدوام، وبعدها اعطِ الموظف كلمة سر يدخل فيها من جواله ويسجّل حضوره ببصمة جواله.</div>';
  if(!list.length)h+='<div class="empty-st">ما فيه موظفين</div>';
  list.forEach(function(s){var a=s.att||{};
    h+='<div class="card rs-in list-row" style="margin-bottom:8px;"><span class="list-ico" style="'+(a.enabled?'background:#ECFDF5;color:#16A34A;':'')+'">'+(window.rsIcon?rsIcon(a.uid?'lock':'employees',20):'')+'</span><div style="flex:1;min-width:0;"><b style="font-size:14px;">'+esc(s.name)+'</b><div style="font-size:12px;color:#636366;margin-top:2px;">'+(a.enabled?esc(a.branchName||'')+' · <span style="direction:ltr;">'+esc(a.start||'')+'–'+esc(a.end||'')+'</span>'+(a.uid?' · الدخول مفعّل':' · بدون كلمة سر'):'الحضور غير مفعّل')+'</div></div>'+
      '<button data-id="'+esc(s.id)+'" onclick="attEditStaff(this.getAttribute(\'data-id\'))" style="padding:8px 13px;background:#E8EFF8;color:#003B72;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">ضبط</button></div>';
  });
  el.innerHTML=h;
}
function attEditStaff(id){
  var s=(subs||[]).find(function(x){return x.id===id;});if(!s)return;var a=s.att||{};window._attEdit=id;
  var br=opsAllBranches();
  showM('<div class="shtitle">الحضور — '+esc(s.name)+'</div>'+
    '<label style="display:flex;align-items:center;gap:8px;font-size:14px;margin-bottom:10px;"><input type="checkbox" id="at-on"'+(a.enabled?' checked':'')+' style="width:20px;height:20px;"/> تفعيل الحضور لهذا الموظف</label>'+
    '<label class="flbl">الفرع</label><select class="finp" id="at-br"><option value="">— اختر —</option>'+br.map(function(b){return '<option value="'+esc(b.id)+'"'+(a.branchId===b.id?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><div><label class="flbl">بداية الدوام</label><input type="time" class="finp" id="at-st" value="'+esc(a.start||'08:00')+'"/></div><div><label class="flbl">نهاية الدوام</label><input type="time" class="finp" id="at-en" value="'+esc(a.end||'16:00')+'"/></div></div>'+
    '<label class="flbl">أيام الإجازة الأسبوعية</label><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">'+OPS_DAYS.map(function(d,i){return '<label style="font-size:12px;background:#F2F2F7;padding:6px 10px;border-radius:8px;"><input type="checkbox" class="at-off" value="'+i+'"'+((a.off||[]).map(Number).indexOf(i)>-1?' checked':'')+'/> '+d+'</label>';}).join('')+'</div>'+
    '<div class="sechd">الدخول من جوال الموظف</div>'+
    '<div style="font-size:12px;color:#636366;margin-bottom:8px;">'+(a.uid?'الدخول مفعّل. تقدر تغيّر كلمة السر أو تفك ربط الجوال لو غيّر جواله.':'أعطه كلمة سر من 10 أرقام. أول مرة يسجّل فيها حضور، جواله وبصمته يرتبطون فيه.')+'</div>'+
    '<div style="display:flex;gap:6px;margin-bottom:12px;"><input class="finp" id="at-pin" inputmode="numeric" maxlength="10" placeholder="كلمة سر جديدة (اختياري)" autocomplete="off" style="margin:0;font-family:monospace;letter-spacing:2px;"/><button type="button" onclick="document.getElementById(\'at-pin\').value=Array.from({length:10},function(){return Math.floor(Math.random()*10);}).join(\'\')" style="flex:none;padding:0 12px;background:#F2F2F7;border:none;border-radius:10px;cursor:pointer;">'+(window.rsIcon?rsIcon('shuffle',16):'🎲')+'</button></div>'+
    (a.uid?'<button type="button" onclick="attResetDevice()" style="width:100%;padding:10px;background:#FFF7ED;color:#D97706;border:none;border-radius:10px;font-weight:700;cursor:pointer;margin-bottom:12px;">فك ربط الجوال (يربط جوال جديد أول مرة يسجّل)</button>':'')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="attSaveStaff()">حفظ</button></div>');
}
async function attSaveStaff(){
  var s=(subs||[]).find(function(x){return x.id===window._attEdit;});if(!s)return;
  var bid=document.getElementById('at-br').value,b=opsAllBranches().find(function(x){return x.id===bid;});
  var on=document.getElementById('at-on').checked,st=document.getElementById('at-st').value,en=document.getElementById('at-en').value;
  var off=[].map.call(document.querySelectorAll('.at-off:checked'),function(c){return parseInt(c.value,10);});
  var pin=document.getElementById('at-pin').value.trim();
  if(on&&!b){alert('اختر الفرع');return;}
  if(on&&(!/^\d\d:\d\d$/.test(st)||!/^\d\d:\d\d$/.test(en))){alert('حدد وقت الدوام');return;}
  if(pin&&!/^\d{10}$/.test(pin)){alert('كلمة السر 10 أرقام');return;}
  var btn=document.getElementById('fok');btn.disabled=true;
  try{
    var a=Object.assign({},s.att||{},{enabled:on,branchId:bid,branchName:b?b.name:'',start:st,end:en,off:off});
    if(pin){
      var uid=await authAccountFor(pin),owner=null;
      try{owner=await authRoleOf(uid);}catch(e){owner=null;}
      if(owner&&!(owner.role==='staff'&&owner.subId===s.id)){alert('كلمة السر مستخدمة — اختر غيرها');btn.disabled=false;return;}
      if(a.uid&&a.uid!==uid){try{await fbDel('roles',a.uid);}catch(e){}try{await fbDel('attDevices',a.uid);}catch(e){}}
      a.uid=uid;
    }
    if(a.uid)await fbUp('roles',a.uid,{role:'staff',subId:s.id,name:s.name,branchId:bid,branchName:a.branchName,supervisorId:s.supervisorId||'',start:st,end:en});
    await fbUp('subEmployees',s.id,{att:a});s.att=a;
    closeM();attRender();
  }catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));btn.disabled=false;}
}
async function attResetDevice(){
  var s=(subs||[]).find(function(x){return x.id===window._attEdit;});if(!s||!s.att||!s.att.uid)return;
  if(!confirm('فك ربط جوال '+s.name+'؟ أول مرة يسجّل بعدها، جواله الجديد يرتبط.'))return;
  try{await fbDel('attDevices',s.att.uid);alert('تم. الجوال الجديد يرتبط أول مرة يسجّل.');}catch(e){alert('تعذّر: '+(e&&e.message||''));}
}
// ── المواقع والإعدادات (المدير العام) ──
function attRenderSettings(){
  var el=document.getElementById('att-tab'),c=_att.cfg||ATT_DEF;
  var h='<div class="card" style="margin-bottom:12px;"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><div><label class="flbl">نطاق الفرع (متر)</label><input type="number" class="finp" id="as-rad" min="30" max="2000" value="'+c.radius+'"/></div><div><label class="flbl">سماح التأخير (دقيقة)</label><input type="number" class="finp" id="as-gr" min="0" max="120" value="'+c.grace+'"/></div></div>'+
    '<button onclick="attSaveCfg()" style="width:100%;padding:10px;background:#003B72;color:#fff;border:none;border-radius:10px;font-weight:700;cursor:pointer;">حفظ</button></div>'+
    '<div style="font-size:12px;color:#636366;line-height:1.7;margin-bottom:10px;">موقع كل فرع: الأسهل تفتح الصفحة وأنت داخل الفرع وتضغط «موقعي الحالي». أو الصق الإحداثيات من قوقل ماب (مثال 26.3260, 43.9750).</div>';
  opsAllBranches().forEach(function(b){var g=_att.geo[b.id];
    h+='<div class="card rs-in" style="margin-bottom:8px;"><div class="list-row"><span class="list-ico" style="'+(g?'background:#ECFDF5;color:#16A34A;':'')+'">'+(window.rsIcon?rsIcon('branch',20):'')+'</span><div style="flex:1;"><b style="font-size:14px;">'+esc(b.name)+'</b><div style="font-size:12px;color:#636366;direction:ltr;text-align:right;">'+(g?g.lat.toFixed(5)+', '+g.lng.toFixed(5):'الموقع غير محدد')+'</div></div></div>'+
      '<div style="display:flex;gap:6px;margin-top:8px;"><input class="finp" id="ag-'+esc(b.id)+'" dir="ltr" placeholder="lat, lng" value="'+(g?g.lat+', '+g.lng:'')+'" style="margin:0;"/>'+
      '<button data-id="'+esc(b.id)+'" onclick="attHere(this.getAttribute(\'data-id\'))" style="flex:none;padding:0 10px;background:#F2F2F7;border:none;border-radius:9px;font-size:12px;cursor:pointer;">موقعي الحالي</button>'+
      '<button data-id="'+esc(b.id)+'" data-n="'+esc(b.name)+'" onclick="attSaveGeo(this)" style="flex:none;padding:0 12px;background:#E8EFF8;color:#003B72;border:none;border-radius:9px;font-size:12px;font-weight:700;cursor:pointer;">حفظ</button></div></div>';
  });
  el.innerHTML=h;
}
async function attSaveCfg(){
  var r=parseInt(document.getElementById('as-rad').value,10)||ATT_DEF.radius,g=parseInt(document.getElementById('as-gr').value,10);if(isNaN(g))g=ATT_DEF.grace;
  await fbUp('attGeo','_cfg',{radius:r,grace:g});_att.cfg={radius:r,grace:g};_att.geo._cfg=_att.cfg;alert('انحفظ');
}
function attHere(bid){
  if(!navigator.geolocation){alert('الموقع غير متاح');return;}
  navigator.geolocation.getCurrentPosition(function(p){var i=document.getElementById('ag-'+bid);if(i)i.value=p.coords.latitude.toFixed(6)+', '+p.coords.longitude.toFixed(6);},
    function(){alert('ما قدرنا نجيب موقعك. اسمح للموقع من إعدادات المتصفح.');},{enableHighAccuracy:true,timeout:15000});
}
async function attSaveGeo(btn){
  var bid=btn.getAttribute('data-id'),v=(document.getElementById('ag-'+bid).value||'').split(/[,،\s]+/).filter(Boolean);
  var lat=parseFloat(v[0]),lng=parseFloat(v[1]);
  if(isNaN(lat)||isNaN(lng)||Math.abs(lat)>90||Math.abs(lng)>180){alert('اكتب الإحداثيات مثل 26.3260, 43.9750');return;}
  await fbUp('attGeo',bid,{lat:lat,lng:lng,name:btn.getAttribute('data-n')});_att.geo[bid]={id:bid,lat:lat,lng:lng};attRenderSettings();
}

// ══ صفحة الموظف (من جواله) ══
async function attMeInit(){
  rsApplyLang();
  var s=curStaff,body=document.getElementById('att-me-body');
  document.getElementById('att-me-title').textContent=s.name||'';
  body.innerHTML='<div class="load-st">'+L('جاري التحميل...','Loading...')+'</div>';
  try{
    var now=opsNow(),y=opsAddDays(now.date,-1);
    var r=await Promise.all([attDoc('attLogs',s.subId+'_'+now.date),attDoc('attLogs',s.subId+'_'+y)]);
    s._today=r[0];s._yday=r[1];
    var open=attOpenLog(),lg=s._today;
    var h='<div class="att-me card"><div class="att-me-clock" id="att-clock">'+opsHHMM(now.min)+'</div>'+
      '<div style="color:#636366;font-size:13px;">'+L(OPS_DAYS[opsDow(now.date)],OPS_DAYS_EN[opsDow(now.date)])+' · '+now.date+'</div>'+
      '<div style="font-size:13px;margin-top:6px;">'+esc(s.branchName||'')+' · '+L('الدوام','Shift')+' <span style="direction:ltr;">'+esc(s.start||'')+'–'+esc(s.end||'')+'</span></div></div>';
    if(lg&&lg.in&&lg.out){
      h+='<div class="att-done">✓ '+L('سجّلت حضورك وانصرافك اليوم','You checked in and out today')+'<div><span dir="ltr">'+lg.in.hm+' – '+lg.out.hm+'</span></div></div>';
    }else{
      var isOut=!!open;
      h+='<button class="att-big '+(isOut?'out':'')+'" onclick="attPunch()">'+(window.rsIcon?rsIcon(isOut?'logout':'check',30):'')+'<span>'+(isOut?L('تسجيل انصراف','Check out'):L('تسجيل حضور','Check in'))+'</span></button>';
      if(isOut)h+='<div style="text-align:center;font-size:13px;color:#16A34A;margin-top:10px;">'+L('حضورك مسجّل الساعة ','Checked in at ')+'<span dir="ltr">'+open.in.hm+'</span></div>';
    }
    h+='<button class="att-leave-btn" onclick="attLeaveForm()">🌴 '+L('طلب إجازة','Request leave')+'</button><div id="att-me-leaves"></div>';
    h+='<div class="att-steps"><div>👆 '+L('بصمة جوالك','Your phone fingerprint')+'</div><div>📍 '+L('داخل الفرع','Inside the branch')+'</div><div>🤳 '+L('صورة مباشرة','Live selfie')+'</div></div>';
    body.innerHTML=h;attMeLeaves();
  }catch(e){body.innerHTML='<div class="empty-st">'+L('تعذّر التحميل، حاول مرة ثانية','Could not load, try again')+'</div><button onclick="attMeInit()" style="width:100%;padding:10px;">↻</button>';}
}
// السجل المفتوح (حضور بدون انصراف): اليوم، أو أمس لو الدوام يعدّي نص الليل
function attOpenLog(){
  var s=curStaff;
  if(s._today&&s._today.in&&!s._today.out)return s._today;
  if(!(s._today&&s._today.in)&&s._yday&&s._yday.in&&!s._yday.out&&opsMin(s._yday.end||'0:0')<opsMin(s._yday.start||'0:0')&&opsNow().min<=opsMin(s._yday.end)+240)return s._yday;
  return null;
}
function attMsg(t,bad){var m=document.getElementById('att-msg');if(!m){m=document.createElement('div');m.id='att-msg';document.getElementById('att-me-body').appendChild(m);}m.className='att-msg'+(bad?' bad':'');m.textContent=t;}
async function attBio(){
  if(!window.PublicKeyCredential||!navigator.credentials)throw new Error(L('جوالك أو المتصفح ما يدعم البصمة. استخدم كروم أو سفاري بآخر تحديث.','Your phone or browser does not support fingerprint sign-in. Use an updated Chrome or Safari.'));
  var uid=_auth&&_auth.uid,dev=await attDoc('attDevices',uid);
  if(!dev){
    var cred=await navigator.credentials.create({publicKey:{challenge:attRand(32),rp:{name:'Rshaf Ops'},
      user:{id:new TextEncoder().encode(uid).slice(0,64),name:curStaff.name||'staff',displayName:curStaff.name||'staff'},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000,attestation:'none'}});
    if(!cred)throw new Error(L('ما تم ربط البصمة','Fingerprint was not set up'));
    await fbUp('attDevices',uid,{credId:attB64(cred.rawId),at:attNowIso()});
    return true;
  }
  var got=await navigator.credentials.get({publicKey:{challenge:attRand(32),allowCredentials:[{type:'public-key',id:attUnB64(dev.credId)}],userVerification:'required',timeout:60000}});
  if(!got)throw new Error(L('البصمة ما تطابقت','Fingerprint did not match'));
  return true;
}
function attPos(){
  return new Promise(function(res,rej){
    if(!navigator.geolocation){rej(new Error(L('الموقع غير متاح في هذا الجوال','Location is not available on this phone')));return;}
    navigator.geolocation.getCurrentPosition(function(p){res(p.coords);},function(){rej(new Error(L('شغّل الموقع (GPS) واسمح للبرنامج يستخدمه، وحاول مرة ثانية','Turn on location (GPS), allow it for this app and try again')));},{enableHighAccuracy:true,timeout:20000,maximumAge:0});
  });
}
async function attPunch(){
  var s=curStaff,btn=document.querySelector('.att-big');if(btn)btn.disabled=true;
  try{
    var open=attOpenLog(),kind=open?'out':'in';
    attMsg(L('👆 حط إصبعك على البصمة...','👆 Touch the fingerprint sensor...'));
    try{await attBio();}catch(e){if(e&&e.name==='NotAllowedError')throw new Error(L('البصمة انلغت أو ما تطابقت. هذا لازم يكون الجوال المرتبط فيك.','Fingerprint was cancelled or did not match. This must be your registered phone.'));if(e&&e.name==='SecurityError')throw new Error(L('البصمة تحتاج فتح البرنامج من رابطه الرسمي (https)','Fingerprint needs the app opened from its official https link'));if(e&&e.name==='InvalidStateError')throw new Error(L('هذا الجوال مرتبط من قبل. اطلب من مديرك يفك الربط.','This phone is already registered. Ask your manager to reset it.'));throw e;}
    attMsg(L('📍 جاري التأكد من موقعك...','📍 Checking your location...'));
    var c=await attPos(),geo=await attDoc('attGeo',s.branchId),cfg=Object.assign({},ATT_DEF,(await attDoc('attGeo','_cfg'))||{});
    var dist=null;
    if(geo&&geo.lat!=null){
      dist=attDist(c.latitude,c.longitude,geo.lat,geo.lng);
      if(dist>cfg.radius+Math.min(c.accuracy||0,100))throw new Error(L('أنت بعيد عن الفرع ('+dist+' م). لازم تكون داخل الفرع.','You are '+dist+' m away from the branch. You must be inside the branch.'));
    }
    attMsg(L('🤳 صوّر وجهك...','🤳 Take a selfie...'));
    var photo=await rsCamera({facing:'user',stamp:s.name+' · '+(s.branchName||''),max:640,maxLen:250000,hint:L('صورة لوجهك','Your face')});
    if(!photo)throw new Error(L('لازم صورة مباشرة عشان يتسجّل','A live photo is required'));
    attMsg(L('جاري الحفظ...','Saving...'));
    var now=opsNow(),at=attNowIso(),date=kind==='in'?now.date:open.date;
    var ph=await fbAdd('attPhotos',{subId:s.subId,date:date,kind:kind,data:photo,at:at});
    var rec={at:at,hm:opsHHMM(now.min),dist:dist,acc:Math.round(c.accuracy||0),bio:true,photoId:ph&&ph.name?ph.name.split('/').pop():''};
    if(kind==='in'){var late=now.min-opsMin(s.start||'0:0')-cfg.grace;rec.lateMin=late>0?late+cfg.grace:0;
      await fbUp('attLogs',s.subId+'_'+date,{subId:s.subId,name:s.name,branchId:s.branchId,branchName:s.branchName||'',supervisorId:s.supervisorId||'',date:date,start:s.start||'',end:s.end||'',in:rec});}
    else{var em=opsMin(open.end||'0:0')-now.min;if(date!==now.date)em=-1;rec.earlyMin=em>0?em:0;
      await fbUp('attLogs',s.subId+'_'+date,{out:rec});}
    opsCelebrate(kind==='in'?L('الحضور','Check-in'):L('الانصراف','Check-out'));
    attMeInit();
  }catch(e){attMsg((e&&e.message)||L('تعذّر التسجيل','Could not record'),true);if(btn)btn.disabled=false;}
}

// ══ الإجازات: الموظف يطلب من جواله، ومديره يوافق أو يرفض ══
var ATT_LEAVE_TYPES=[['annual','سنوية','Annual'],['sick','مرضية','Sick'],['emergency','اضطرارية','Emergency'],['unpaid','بدون راتب','Unpaid']];
function attLeaveType(k){var t=ATT_LEAVE_TYPES.find(function(x){return x[0]===k;});return t?t[1]:k;}
function attDays(a,b){return Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/864e5)+1;}
async function attLoadLeaves(){
  try{var all=await fbGet('attLeaves',{fresh:true});var ids={};attScopeSubs().forEach(function(x){ids[x.id]=1;});
    _att.leaves=(all||[]).filter(function(x){return curRole==='super'||ids[x.subId];}).sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});}
  catch(e){_att.leaves=[];}
}
function attRenderLeaves(){
  var el=document.getElementById('att-tab'),L2=_att.leaves||[];
  var pend=L2.filter(function(x){return x.status==='pending';}),done=L2.filter(function(x){return x.status!=='pending';}).slice(0,30);
  var row=function(x){var st=x.status==='approved'?['موافق عليها','#16A34A','#ECFDF5']:x.status==='rejected'?['مرفوضة','#DC2626','#FEF2F2']:['تنتظر','#D97706','#FFF7ED'];
    return '<div class="card rs-in" style="margin-bottom:8px;"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;"><b style="font-size:14px;">'+esc(x.name)+'</b><span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;color:'+st[1]+';background:'+st[2]+';">'+st[0]+'</span></div>'+
      '<div style="font-size:12px;color:#636366;margin-top:4px;">'+attLeaveType(x.type)+' · '+x.days+' يوم · <span style="direction:ltr;">'+x.from+' → '+x.to+'</span>'+(x.branchName?' · '+esc(x.branchName):'')+'</div>'+
      (x.note?'<div style="font-size:12px;margin-top:4px;">'+esc(x.note)+'</div>':'')+
      (x.status==='pending'?'<div style="display:flex;gap:8px;margin-top:10px;"><button data-id="'+esc(x.id)+'" onclick="attDecide(this.getAttribute(\'data-id\'),\'approved\')" style="flex:1;padding:9px;background:#16A34A;color:#fff;border:none;border-radius:9px;font-weight:700;cursor:pointer;">موافقة</button><button data-id="'+esc(x.id)+'" onclick="attDecide(this.getAttribute(\'data-id\'),\'rejected\')" style="flex:1;padding:9px;background:#FEF2F2;color:#DC2626;border:none;border-radius:9px;font-weight:700;cursor:pointer;">رفض</button></div>':'')+'</div>';};
  el.innerHTML=(pend.length?'<div class="sechd">تنتظر قرارك ('+pend.length+')</div>'+pend.map(row).join(''):'<div class="empty-st">ما فيه طلبات إجازة تنتظر</div>')+(done.length?'<div class="sechd">السابقة</div>'+done.map(row).join(''):'');
}
async function attDecide(id,status){
  var x=(_att.leaves||[]).find(function(l){return l.id===id;});if(!x)return;
  // ما تتداخل إجازتين معتمدتين (نفس قاعدة «إجازات الموظفين»)
  if(status==='approved'&&typeof _lvConflicts==='function'){
    if(!subs||!subs.length){try{subs=await fbGet('subEmployees');}catch(e){}}
    var cf=_lvConflicts(x.subId,x.from,x.to);
    if(cf.length){alert('ما تقدر توافق: الفترة تتداخل مع إجازة معتمدة لـ\n'+cf.map(function(c){return '• '+c.name+' ('+c.start+' → '+c.end+')';}).join('\n')+'\n\nارفضها أو اطلب من الموظف يغيّر التاريخ.');return;}
  }
  if(!confirm((status==='approved'?'موافقة على ':'رفض ')+'إجازة '+x.name+' ('+x.days+' يوم)؟'))return;
  try{
    var by=curRole==='super'?'المدير':(curUser&&curUser.name)||'';
    await fbUp('attLeaves',id,{status:status,decidedBy:by,decidedAt:attNowIso()});x.status=status;
    if(status==='approved'){
      var s=(subs||[]).find(function(z){return z.id===x.subId;});
      if(s){var hist=(Array.isArray(s.leaves)?s.leaves.slice():[]);hist.push({start:x.from,end:x.to,type:x.type,reqId:id});
        var up={leaves:hist};if(!s.leaveEnd||x.from<=s.leaveEnd||s.leaveEnd<opsNow().date){up.leaveStart=x.from;up.leaveEnd=x.to;}
        await fbUp('subEmployees',s.id,up);Object.assign(s,up);}
    }
    attRender();
  }catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));}
}
// ── من جوال الموظف ──
async function attMeLeaves(){
  var s=curStaff,box=document.getElementById('att-me-leaves');if(!box)return;
  try{
    var mine=await opsQuery('attLeaves',[['subId','EQUAL',s.subId]]);
    mine.sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});
    box.innerHTML='<div class="sechd">'+L('إجازاتي','My leaves')+'</div>'+(mine.length?mine.slice(0,6).map(function(x){
      var st=x.status==='approved'?L('موافق عليها','Approved'):x.status==='rejected'?L('مرفوضة','Rejected'):L('تنتظر الموافقة','Pending');
      var c=x.status==='approved'?'#16A34A':x.status==='rejected'?'#DC2626':'#D97706';
      var t=ATT_LEAVE_TYPES.find(function(y){return y[0]===x.type;})||['',x.type,x.type];
      return '<div class="ops-row" style="cursor:default;"><span style="flex:1;">'+L(t[1],t[2])+' · <span dir="ltr">'+x.from+' → '+x.to+'</span></span><b style="font-size:12px;color:'+c+';">'+st+'</b></div>';}).join(''):'<div style="font-size:12px;color:#8E8E93;">'+L('ما فيه طلبات','No requests')+'</div>');
  }catch(e){box.innerHTML='';}
}
function attLeaveForm(){
  var t=opsNow().date;
  showM('<div class="shtitle">'+L('طلب إجازة','Leave request')+'</div>'+
    '<label class="flbl">'+L('النوع','Type')+'</label><select class="finp" id="lv-type">'+ATT_LEAVE_TYPES.map(function(x){return '<option value="'+x[0]+'">'+L(x[1],x[2])+'</option>';}).join('')+'</select>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><div><label class="flbl">'+L('من','From')+'</label><input type="date" class="finp" id="lv-from" value="'+t+'"/></div><div><label class="flbl">'+L('إلى','To')+'</label><input type="date" class="finp" id="lv-to" value="'+t+'"/></div></div>'+
    '<label class="flbl">'+L('ملاحظة (اختياري)','Note (optional)')+'</label><textarea class="finp" id="lv-note" rows="2" maxlength="300"></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">'+L('إلغاء','Cancel')+'</button><button class="fok" id="fok" onclick="attSendLeave()">'+L('إرسال','Send')+'</button></div>');
}
async function attSendLeave(){
  var s=curStaff,f=document.getElementById('lv-from').value,t=document.getElementById('lv-to').value;
  if(!f||!t||t<f){alert(L('اختر تاريخ صحيح','Choose valid dates'));return;}
  var d=attDays(f,t);if(d>60){alert(L('أقصى طلب 60 يوم','Maximum 60 days'));return;}
  document.getElementById('fok').disabled=true;
  try{
    await fbAdd('attLeaves',{subId:s.subId,name:s.name,supervisorId:s.supervisorId||'',branchName:s.branchName||'',type:document.getElementById('lv-type').value,from:f,to:t,days:d,
      note:document.getElementById('lv-note').value.trim(),status:'pending',at:attNowIso()});
    closeM();opsCelebrate(L('طلب الإجازة','Leave request'));attMeLeaves();
  }catch(e){alert(L('تعذّر الإرسال: ','Could not send: ')+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}
