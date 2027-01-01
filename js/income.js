// ══════════════════════════════════════════════════════════
// الدخل اليومي (إقفال الشفت) — مبني على فكرة «نظام الدخل» عند المدير
// ══════════════════════════════════════════════════════════
// يوزر الشفت يقفل شفته: يكتب المبالغ لكل طريقة دفع، ويصوّر مباشرة (بدون الاستديو):
//   ورقة إقفال فودكس، الكاش، ورقة الشبكة (مدى).
// Gemini (في Apps Script، والمفتاح ما يطلع للمتصفح أبداً) يقرا الصور ويكتب ai = {foodics:{id:amt}, foodicsTotal, cashImage, networkImage, warnings, errors, readAt}
// المحاسب يشوف مقارنة: المكتوب × فودكس × الصورة، ويعتمد أو يرجّعه للتعديل.
// المجموعات:
//   incomeCfg/main = {methods:[{id,nameAr,nameEn,isCash,isCard,active,order}]}
//   incomeShifts/{branchId_shiftId_date} (والجرد المفاجئ: نفس المعرّف + _s + الوقت)
//     = {branchId, branchName, shiftId, shiftName, date, by, payments:{id:amt}, total, notes, photos:{foodics:[ids],cash:[],network:[]},
//        status:'new'|'read'|'approved'|'needs_fix', isSurprise, at, ai, review:{payments, note, by, at}}
//   incomePhotos/{id} = {shiftDoc, branchId, cat, date, data}
var INC_CATS=[['foodics','ورقة إقفال فودكس','Foodics close report'],['cash','صورة الكاش','Cash photo'],['network','ورقة الشبكة (مدى)','Card terminal slip']];
var INC_DEF_METHODS=[
  {id:'mada',nameAr:'مدى',nameEn:'mada',order:1,active:true,isCash:false,isCard:true},
  {id:'cash',nameAr:'كاش',nameEn:'Cash',order:2,active:true,isCash:true,isCard:false},
  {id:'jahez',nameAr:'جاهز',nameEn:'Jahez',order:3,active:true},
  {id:'hunger',nameAr:'هنقرستيشن',nameEn:'Hunger Station',order:4,active:true},
  {id:'ninja',nameAr:'نينجا',nameEn:'Ninja',order:5,active:true},
  {id:'keeta',nameAr:'كيتا',nameEn:'Keeta',order:6,active:true},
  {id:'online',nameAr:'أونلاين',nameEn:'Order Online',order:7,active:true}
];
var INC_MAX_PER_CAT=3;
var _inc={cfg:null,list:[],tab:'shifts',from:'',to:'',branch:'',status:''};
function incR2(n){return Math.round((Number(n)||0)*100)/100;}
function incFmt(n){return n==null?'—':incR2(n).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2});}
function incMethods(all){var m=(_inc.cfg&&_inc.cfg.methods&&_inc.cfg.methods.length)?_inc.cfg.methods:INC_DEF_METHODS;m=m.slice().sort(function(a,b){return (a.order||99)-(b.order||99);});return all?m:m.filter(function(x){return x.active!==false;});}
// طرق الدفع للتقارير: الحالية + أي طريقة محذوفة لها مبالغ في الشفتات المعروضة (عشان القديم ما يضيع)
function incHasData(m,list){return (list||[]).some(function(s){var p=s.review&&s.review.payments||s.payments||{};return Number(p[m.id]);});}
function incReportMethods(list){return incMethods(true).filter(function(m){return !m.deleted||incHasData(m,list);});}
function incMName(m){return rsEn()?(m.nameEn||m.nameAr):(m.nameAr||m.nameEn);}
async function incLoadCfg(){try{_inc.cfg=await attDoc('incomeCfg','main');}catch(e){_inc.cfg=null;}return _inc.cfg;}
function incSum(p){return incR2(Object.keys(p||{}).reduce(function(s,k){return s+(Number(p[k])||0);},0));}
var INC_ST={new:['جديد','#636366','#F2F2F7','New'],read:['تمت القراءة','#003B72','#E8EFF8','Read'],diff:['يوجد فرق','#DC2626','#FEF2F2','Difference'],approved:['معتمد','#16A34A','#ECFDF5','Approved'],needs_fix:['يحتاج تعديل','#D97706','#FFF7ED','Needs fix']};
function incChip(k){var c=INC_ST[k]||INC_ST.new;return '<span style="font-size:12px;font-weight:700;padding:3px 9px;border-radius:99px;color:'+c[1]+';background:'+c[2]+';white-space:nowrap;">'+L(c[0],c[3])+'</span>';}

// ── المقارنة: المكتوب × فودكس × الصورة ──
function incCompare(sh){
  var ms=incReportMethods([sh]),p=sh.review&&sh.review.payments||sh.payments||{},ai=sh.ai||null,res={alerts:[],rows:[]};
  var cashIds=ms.filter(function(m){return m.isCash;}).map(function(m){return m.id;}),cardIds=ms.filter(function(m){return m.isCard;}).map(function(m){return m.id;});
  var sumIds=function(o,ids){return incR2(ids.reduce(function(s,id){return s+(Number(o&&o[id])||0);},0));};
  ms.forEach(function(m){var w=Number(p[m.id])||0,f=ai&&ai.foodics?Number(ai.foodics[m.id])||0:null;
    if(!w&&!f&&m.active===false)return;
    res.rows.push({m:m,written:w,foodics:f,diff:f==null?null:incR2(w-f)});
    if(f!=null&&Math.abs(w-f)>=amt('incTol'))res.alerts.push(m.nameAr+': المكتوب '+incFmt(w)+' وفودكس '+incFmt(f));});
  res.total={written:incSum(p),foodics:ai&&ai.foodicsTotal!=null?incR2(ai.foodicsTotal):null};
  if(ai){
    res.cash={written:sumIds(p,cashIds),foodics:ai.foodics?sumIds(ai.foodics,cashIds):null,photo:ai.cashImage||0};
    res.card={written:sumIds(p,cardIds),foodics:ai.foodics?sumIds(ai.foodics,cardIds):null,photo:ai.networkImage||0};
    if(res.cash.photo>0&&Math.abs(res.cash.written-res.cash.photo)>=amt('incTol'))res.alerts.push('الكاش: المكتوب '+incFmt(res.cash.written)+' والمعدود في الصورة '+incFmt(res.cash.photo));
    if(res.card.photo>0&&Math.abs(res.card.written-res.card.photo)>=amt('incTol'))res.alerts.push('الشبكة: المكتوب '+incFmt(res.card.written)+' وورقة الشبكة '+incFmt(res.card.photo));
    if(res.total.foodics!=null&&Math.abs(res.total.written-res.total.foodics)>=amt('incTol'))res.alerts.push('الإجمالي: المكتوب '+incFmt(res.total.written)+' وفودكس '+incFmt(res.total.foodics));
  }
  return res;
}
function incState(sh){if(sh.status==='approved'||sh.status==='needs_fix')return sh.status;if(!sh.ai)return 'new';return incCompare(sh).alerts.length?'diff':'read';}

// ══ يوزر الشفت: إقفال الشفت ══
async function incCloseForm(){
  if(!curBranch)return;
  showM('<div class="shtitle">'+L('إقفال الشفت','Close shift')+'</div><div class="load-st">'+L('جارٍ التحميل...','Loading...')+'</div>');
  await incLoadCfg();
  var now=opsNow();window._incCur={photos:{foodics:[],cash:[],network:[]}};
  // شفت المساء يقفل بعد نص الليل: تاريخه يوم أمس (لين 11 الصبح)
  var dDef=/مسا|even|pm/i.test((curBranch.shiftName||'')+' '+(curBranch.shiftNameEn||'')+' '+(curBranch.shiftId||''))&&attRiyadhHM(attNowIso())<'11:00'?opsAddDays(now.date,-1):now.date;
  var h='<div class="run-head"><div class="mb-4 shtitle">'+L('إقفال الشفت','Close shift')+'</div><div class="run-meta">'+esc(curBranch.name)+(curBranch.shiftName?' · '+esc(L(curBranch.shiftName,curBranch.shiftNameEn)):'')+'</div></div>'+
    '<label class="flbl">'+L('تاريخ الشفت','Shift date')+'</label><input type="date" class="finp" id="ic-date" value="'+dDef+'" max="'+now.date+'" min="'+opsAddDays(now.date,-2)+'"/>'+
    '<label class="flbl">'+L('اسمك','Your name')+' <span class="c-bad">*</span></label><input class="finp" id="ic-by" value="'+esc((_opsNames()[0])||'')+'" autocomplete="off"/>'+
    '<div class="sechd">'+L('المبالغ حسب طريقة الدفع','Amounts by payment method')+'</div><div class="inc-grid">'+
    incMethods().map(function(m){return '<label class="inc-m"><span>'+esc(incMName(m))+'</span><input type="number" inputmode="decimal" min="0" step="0.01" class="finp ic-amt" data-id="'+esc(m.id)+'" placeholder="0" oninput="incTotal()"/></label>';}).join('')+
    '</div><div class="inc-total">'+L('الإجمالي','Total')+': <b id="ic-total">0</b> '+L('ر.س','SAR')+'</div>'+
    INC_CATS.map(function(c){return '<div class="run-step"><div class="run-step-h"><span class="run-name">'+L(c[1],c[2])+'</span></div><div class="inc-shots" id="ic-sh-'+c[0]+'"></div>'+
      '<button type="button" class="cam-btn" onclick="incShot(\''+c[0]+'\')">'+(window.rsIcon?rsIcon('camera',19):'📷')+'<span>'+L('تصوير الآن','Take photo')+'</span></button></div>';}).join('')+
    '<div class="mb-10 cam-note">'+L('التصوير مباشر من الكاميرا فقط، بدون رفع من الاستوديو','Live camera only. Gallery uploads are not allowed')+'</div>'+
    '<label class="flbl">'+L('ملاحظات (اختياري)','Notes (optional)')+'</label><textarea class="finp" id="ic-notes" rows="2" maxlength="500"></textarea>'+
    '<div class="fbrow run-foot"><button class="fcancel" onclick="closeM()">'+L('إلغاء','Cancel')+'</button><button class="fok" id="fok" onclick="incSubmit()">'+L('إرسال الإقفال','Submit')+'</button></div>';
  showM(h);var sh=document.querySelector('#ov .sheet');if(sh)sh.classList.add('run-sheet');
}
// رجوع المحاسب «يحتاج تعديل»: يطلع للفرع مع ملاحظته. القواعد تسمح للفرع يقرا إقفاله برقمه بس، فنقرا آخر 3 أيام لشفته
async function incBranchFix(){
  var host=document.getElementById('br-body');if(!host||!curBranch)return;
  var t=opsNow().date,ds=[t,opsAddDays(t,-1),opsAddDays(t,-2)],old=document.getElementById('ic-fix');
  var L1=(await Promise.all(ds.map(function(d){return attDoc('incomeShifts',curBranch.id+'_'+(curBranch.shiftId||'all')+'_'+d).catch(function(){return null;});}))).filter(function(x){return x&&x.status==='needs_fix';});
  if(old)old.remove();if(!L1.length)return;
  var el=document.createElement('div');el.id='ic-fix';el.className='cal-alert';el.setAttribute('role','button');el.onclick=async function(){await incCloseForm();var i=document.getElementById('ic-date');if(i)i.value=L1[0].date;};
  el.innerHTML='<b>'+L('إقفال يحتاج تعديل','Shift close needs a fix')+'</b>'+L1.map(function(x){return '<div>'+rsD(x.date)+(x.review&&x.review.note?': '+esc(x.review.note):'')+'</div>';}).join('');
  host.parentNode.insertBefore(el,host);
}
function incTotal(){var t=0;document.querySelectorAll('.ic-amt').forEach(function(i){t+=Number(i.value)||0;});var e=document.getElementById('ic-total');if(e)e.textContent=incFmt(t);}
async function incShot(cat){
  var c=window._incCur;if(!c)return;
  if(c.photos[cat].length>=INC_MAX_PER_CAT){alert(L('أقصى '+INC_MAX_PER_CAT+' صور','Maximum '+INC_MAX_PER_CAT+' photos'));return;}
  var d=await rsCamera({stamp:curBranch.name+(curBranch.shiftName?' · '+curBranch.shiftName:''),max:1600,maxLen:880000});
  if(!d||window._incCur!==c)return;c.photos[cat].push(d);incShots(cat);
}
function incShots(cat){var c=window._incCur,box=document.getElementById('ic-sh-'+cat);if(!box)return;
  box.innerHTML=c.photos[cat].map(function(d,i){return '<div class="ref-cell"><img src="'+d+'" alt=""/><button type="button" onclick="window._incCur.photos[\''+cat+'\'].splice('+i+',1);incShots(\''+cat+'\')">✕</button></div>';}).join('');}
async function incSubmit(){
  var c=window._incCur,date=document.getElementById('ic-date').value,by=document.getElementById('ic-by').value.trim();
  if(!by){alert(L('الاسم مطلوب','Enter your name'));return;}
  var now=opsNow();if(!date||date>now.date){alert(L('لا يمكن اختيار تاريخ مستقبلي','The date cannot be in the future'));return;}
  if(date<opsAddDays(now.date,-2)){alert(L('يُرسل الإقفال لآخر يومين فقط. للأقدم الرجاء التواصل مع المحاسب','You can only send the last two days. For older days, contact the accountant'));return;}
  var pay={},bad=false;document.querySelectorAll('.ic-amt').forEach(function(i){if(i.value==='')return;var v=Number(i.value);if(isNaN(v)||v<0)bad=true;else if(v)pay[i.getAttribute('data-id')]=incR2(v);});
  if(bad){alert(L('يجب أن تكون المبالغ أرقاماً موجبة','Amounts must be positive numbers'));return;}
  if(!Object.keys(pay).length){alert(L('يجب إدخال مبلغ واحد على الأقل','Enter at least one amount'));return;}
  if(!c.photos.foodics.length){alert(L('صورة ورقة إقفال فودكس مطلوبة','Take a photo of the Foodics close report'));return;}
  var base=curBranch.id+'_'+(curBranch.shiftId||'all')+'_'+date,id=base,isSurprise=false;
  var old=null,btn=document.getElementById('fok');btn.disabled=true;
  // ما نحفظ قبل ما نعرف هل فيه إقفال سابق، عشان ما ينستبدل بدون سؤال
  try{old=await attDoc('incomeShifts',base);}catch(e){btn.disabled=false;alert(L('تعذّر التأكد من وجود إقفال سابق لهذا اليوم، ولم يُحفظ شيء. الرجاء التحقق من الاتصال ثم المحاولة مرة أخرى','Could not check for an earlier report for this day. Nothing was saved. Check the connection and try again'));return;}
  btn.disabled=false;
  if(old){
    if(old.status==='approved'){if(!confirm(L('إقفال هذا اليوم معتمد. إرساله كجرد مفاجئ؟','This day is already approved. Send this as a surprise audit?')))return;isSurprise=true;}
    else{var rep=confirm(L('يوجد إقفال لليوم والشفت نفسيهما. موافق = استبدال القديم، إلغاء = إرساله كجرد مفاجئ','A report for this day and shift exists. OK = replace it, Cancel = send as a surprise audit'));if(!rep)isSurprise=true;}
    if(isSurprise){c.sid=c.sid&&c.sid.indexOf(base+'_s')===0?c.sid:base+'_s'+Date.now().toString(36);id=c.sid;} // نفس الرقم عند الإعادة
  }
  btn.disabled=true;btn.textContent=L('جارٍ الحفظ...','Saving...');
  try{
    var up=c.up=c.up||{},ids={foodics:[],cash:[],network:[]};
    for(var k in c.photos){for(var i=0;i<c.photos[k].length;i++){
      var pk=id+'|'+k+'|'+c.photos[k][i]; // الصورة المرفوعة ما تنرفع مرة ثانية عند الإعادة
      if(!up[pk]){var r=await fbAdd('incomePhotos',{shiftDoc:id,branchId:curBranch.id,cat:k,date:date,data:c.photos[k][i],at:attNowIso()});up[pk]=r&&r.name?r.name.split('/').pop():'';}
      ids[k].push(up[pk]);}}
    await fbUp('incomeShifts',id,{branchId:curBranch.id,branchName:curBranch.name,shiftId:curBranch.shiftId||'',shiftName:curBranch.shiftName||'',date:date,by:by,payments:pay,total:incSum(pay),
      notes:document.getElementById('ic-notes').value.trim(),photos:ids,status:'new',isSurprise:isSurprise,at:attNowIso(),ai:null,review:null});
    try{var nm=_opsNames().filter(function(x){return x!==by;});nm.unshift(by);localStorage.setItem('opsNames_'+curBranch.id,JSON.stringify(nm.slice(0,8)));}catch(e){}
    closeM();opsCelebrate(L('إقفال الشفت','Shift close'));
  }catch(e){btn.disabled=false;btn.textContent=L('إعادة المحاولة','Retry');alert(L('تعذّر الحفظ: ','Could not save: ')+(e&&e.message||''));}
}

// ══ المحاسب والمدير ══
async function incInit(){
  var body=document.getElementById('income-body');body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  var now=opsNow();_inc.from=_inc.from||opsAddDays(now.date,-6);_inc.to=_inc.to||now.date;
  await incLoadCfg();
  if(curRole==='super'&&!emps.length){try{await loadEmpsOnly();}catch(e){}}
  incRender();
}
function incTab(t){_inc.tab=t;incRender();}
function incRender(){
  var tabs=[['shifts','الإقفالات'],['report','التقرير'],['delivery','إثبات التوصيل']];if(curRole==='super')tabs.push(['settings','الإعدادات']);if(_inc.tab==='settings'&&curRole!=='super')_inc.tab='shifts';
  document.getElementById('income-body').innerHTML='<div class="seg" role="tablist">'+tabs.map(function(t){return '<button role="tab" class="'+(_inc.tab===t[0]?'on':'')+'" onclick="incTab(\''+t[0]+'\')">'+t[1]+'</button>';}).join('')+'</div><div id="inc-tab" class="rs-in"></div>';
  if(curRole==='accountant')document.getElementById('income-body').insertAdjacentHTML('beforeend',pcMineBtn());
  ({shifts:incRenderList,report:incRenderReport,settings:incRenderSettings,delivery:function(){bxAccDelivery(document.getElementById('inc-tab'));}})[_inc.tab]();
}
async function incFetch(){
  var r=await opsQuery('incomeShifts',[['date','GREATER_THAN_OR_EQUAL',_inc.from],['date','LESS_THAN_OR_EQUAL',_inc.to]]);
  _inc.list=r.sort(function(a,b){return (b.date+b.at).localeCompare(a.date+a.at);});return _inc.list;
}
function incFilters(onchange){
  var br={};(_inc.list||[]).forEach(function(s){br[s.branchId]=s.branchName;});
  return '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr gap-8"><div><label class="flbl">من</label><input type="date" class="finp" value="'+_inc.from+'" onchange="_inc.from=this.value;'+onchange+'()"/></div><div><label class="flbl">إلى</label><input type="date" class="finp" value="'+_inc.to+'" onchange="_inc.to=this.value;'+onchange+'()"/></div></div>';
}
async function incRenderList(){
  var el=document.getElementById('inc-tab');el.innerHTML=incFilters('incRenderList')+'<div id="inc-list"><div class="load-st">جارٍ التحميل...</div></div>';
  var list;try{list=await incFetch();}catch(e){document.getElementById('inc-list').innerHTML='<div class="empty-st">تعذّر التحميل</div>';return;}
  var t={new:0,read:0,diff:0,approved:0,needs_fix:0};list.forEach(function(s){t[incState(s)]++;});
  var f=_inc.status,show=f?list.filter(function(s){return incState(s)===f;}):list;
  var h='<div class="inc-filter">'+[['','الكل',list.length],['diff','يوجد فرق',t.diff],['new','جديد',t.new],['read','تمت القراءة',t.read],['needs_fix','يحتاج تعديل',t.needs_fix],['approved','معتمد',t.approved]].map(function(x){
    return '<button class="'+(f===x[0]?'on':'')+'" onclick="_inc.status=\''+x[0]+'\';incRenderList()">'+x[1]+' '+x[2]+'</button>';}).join('')+'</div>';
  if(t.read)h+=UI.btn({label:'اعتماد الكل للمطابق ('+t.read+')',icon:'check',variant:'soft',block:true,onclick:'incApproveMatched(this)'});
  if(!show.length)h+='<div class="empty-st">لا توجد إقفالات في هذه الفترة</div>';
  show.forEach(function(s){
    h+='<div class="mb-8 cur-pointer card rs-in list-row" data-id="'+esc(s.id)+'" onclick="incOpen(this.getAttribute(\'data-id\'))"><div class="flex-1 minw-0"><b class="fs-14">'+esc(s.branchName)+(s.shiftName?' · '+esc(s.shiftName):'')+(s.isSurprise?' <span class="shift-tag">جرد مفاجئ</span>':'')+'</b>'+
      '<div class="fs-12 c-text-2 mt-2">'+rsD(s.date)+' · '+esc(s.by||'')+'</div></div><div class="ta-left flex-none"><b class="fs-15">'+incFmt(s.total)+'</b><div class="mt-3">'+incChip(incState(s))+'</div></div></div>';
  });
  document.getElementById('inc-list').innerHTML=h;
}
async function incOpen(id){
  var s=(_inc.list||[]).find(function(x){return x.id===id;});if(!s)return;
  showM('<div class="shtitle">'+esc(s.branchName)+'</div><div class="load-st">جارٍ التحميل...</div>');
  var ph=[];try{ph=await opsQuery('incomePhotos',[['shiftDoc','EQUAL',id]]);}catch(e){}
  var cmp=incCompare(s),ai=s.ai,p=s.review&&s.review.payments||s.payments||{};
  var cell=function(v,d){return '<td style="text-align:center;padding:6px 4px;'+(d!=null&&Math.abs(d)>=amt('incTol')?'color:#DC2626;font-weight:700;':'')+'">'+incFmt(v)+'</td>';};
  var h='<div class="shtitle">'+esc(s.branchName)+(s.shiftName?' · '+esc(s.shiftName):'')+'</div><div class="fs-12 c-text-2 mb-8">'+rsD(s.date)+' · '+esc(s.by||'')+(s.isSurprise?' · جرد مفاجئ':'')+' · '+incChip(incState(s))+'</div>';
  if(cmp.alerts.length)h+='<div class="inc-alerts">'+cmp.alerts.map(function(a){return '<div>'+ic('alert')+esc(a)+'</div>';}).join('')+'</div>';
  else if(ai)h+='<div class="inc-ok">✓ المكتوب يطابق فودكس والصور</div>';
  else h+='<div class="inc-wait">لم تُقرأ الصور بالذكاء الاصطناعي بعد (تُقرأ خلال دقائق)</div>';
  h+='<table class="inc-tbl"><tr><th class="ta-right">الطريقة</th><th>المكتوب</th><th>فودكس</th></tr>'+cmp.rows.map(function(r){return '<tr><td>'+esc(r.m.nameAr)+'</td>'+
    '<td class="p-4"><input type="number" step="0.01" class="m-0 ta-center p-6 finp inc-edit" data-id="'+esc(r.m.id)+'" value="'+(p[r.m.id]!=null?p[r.m.id]:'')+'"'+(s.status==='approved'?' disabled':'')+'/></td>'+cell(r.foodics,r.diff)+'</tr>';}).join('')+
    '<tr class="fw-700"><td>الإجمالي</td>'+cell(cmp.total.written)+cell(cmp.total.foodics,cmp.total.foodics==null?null:cmp.total.written-cmp.total.foodics)+'</tr></table>';
  if(ai)h+='<div class="d-grid cols-1fr-1fr gap-8 m-10-0"><div class="bg-surface-2 ops-stat"><b>'+incFmt(cmp.cash.photo)+'</b><span>الكاش في الصورة (المكتوب '+incFmt(cmp.cash.written)+')</span></div><div class="bg-surface-2 ops-stat"><b>'+incFmt(cmp.card.photo)+'</b><span>ورقة الشبكة (المكتوب '+incFmt(cmp.card.written)+')</span></div></div>'+
    ((ai.warnings||[]).length||(ai.errors||[]).length?'<div class="fs-11 c-text-3 mb-8">'+esc((ai.warnings||[]).concat(ai.errors||[]).join(' · '))+'</div>':'');
  if(s.notes)h+='<div class="fs-12 m-6-0">'+ic('edit')+esc(s.notes)+'</div>';
  INC_CATS.forEach(function(c){var imgs=ph.filter(function(x){return x.cat===c[0];});if(!imgs.length)return;
    h+='<div class="sechd">'+c[1]+'</div><div class="ref-strip">'+imgs.map(function(x){return '<a href="'+x.data+'" target="_blank" rel="noopener"><img src="'+x.data+'" alt="" class="h-170"/></a>';}).join('')+'</div>';});
  h+='<label class="flbl">ملاحظة المحاسب</label><textarea class="finp" id="inc-rnote" rows="2">'+esc(s.review&&s.review.note||'')+'</textarea>';
  h+='<div class="fbrow">'+(s.status!=='approved'?'<button class="c-warn fcancel" data-id="'+esc(id)+'" onclick="incDecide(this.getAttribute(\'data-id\'),\'needs_fix\')">يحتاج تعديل</button><button class="fok" id="fok" data-id="'+esc(id)+'" onclick="incDecide(this.getAttribute(\'data-id\'),\'approved\')">اعتماد</button>':'<button class="fcancel" data-id="'+esc(id)+'" onclick="incDecide(this.getAttribute(\'data-id\'),\'read\')">إلغاء الاعتماد</button><button class="fok" onclick="closeM()">إغلاق</button>')+'</div>';
  showM(h);
}
async function incDecide(id,st){
  var s=(_inc.list||[]).find(function(x){return x.id===id;});if(!s)return;
  var pay={};document.querySelectorAll('.inc-edit').forEach(function(i){if(i.value!==''&&Number(i.value))pay[i.getAttribute('data-id')]=incR2(i.value);});
  var who=curRole==='super'?'المدير':(curAcc&&curAcc.name)||(curUser&&curUser.name)||'المحاسب';
  var rv={payments:pay,note:(document.getElementById('inc-rnote')||{}).value||'',by:who,at:attNowIso()};
  try{await fbUp('incomeShifts',id,{status:st,review:rv});s.status=st;s.review=rv;closeM();incRenderList();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));}
}
// «اعتماد الكل»: الإقفالات اللي انقرت ومطابقة لفودكس والصور (الحالة «انقرا») بدون أي فرق، بأرقامها المكتوبة نفسها
async function incApproveMatched(btn){
  var ok=(_inc.list||[]).filter(function(s){return incState(s)==='read';});
  if(!ok.length)return;
  if(!confirm('اعتماد الإقفالات المطابقة لفودكس والصور بدون أي فرق؟ العدد: '+ok.length))return;
  if(btn)btn.disabled=true;
  var who=curRole==='super'?'المدير':(curAcc&&curAcc.name)||(curUser&&curUser.name)||'المحاسب',n=0;
  for(var i=0;i<ok.length;i++){var s=ok[i],p=s.review&&s.review.payments||s.payments||{},pay={};
    Object.keys(p).forEach(function(k){if(Number(p[k]))pay[k]=incR2(p[k]);});
    var rv={payments:pay,note:'اعتماد جماعي (مطابق)',by:who,at:attNowIso()};
    try{await fbUp('incomeShifts',s.id,{status:'approved',review:rv});s.status='approved';s.review=rv;n++;}catch(e){}}
  if(typeof fbToast==='function')fbToast('تم اعتماد '+n+' من '+ok.length,'ok');
  incRenderList();
}
// ── التقرير ──
async function incRenderReport(){
  var el=document.getElementById('inc-tab');el.innerHTML=incFilters('incRenderReport')+'<button onclick="incXlsx()" class="w-100p p-10 bg-navy c-fff bd-none r-10 fw-700 cur-pointer mb-6">تنزيل Excel (نموذج تقرير الدخل)</button><button onclick="incCsv()" class="w-100p p-8 bg-brand-soft c-brand bd-none r-10 fs-12 fw-700 cur-pointer mb-10">تنزيل كل البيانات (CSV)</button><div id="inc-rep"><div class="load-st">جارٍ التحميل...</div></div>';
  var list;try{list=await incFetch();}catch(e){return;}
  var ms=incReportMethods(list),byB={},tot={};
  list.filter(function(s){return !s.isSurprise;}).forEach(function(s){var p=s.review&&s.review.payments||s.payments||{},b=byB[s.branchId]=byB[s.branchId]||{n:s.branchName,p:{},t:0,c:0};b.c++;
    Object.keys(p).forEach(function(k){b.p[k]=incR2((b.p[k]||0)+Number(p[k]));tot[k]=incR2((tot[k]||0)+Number(p[k]));});b.t=incR2(b.t+incSum(p));});
  var keys=Object.keys(byB);if(!keys.length){document.getElementById('inc-rep').innerHTML='<div class="empty-st">لا توجد إقفالات</div>';return;}
  var used=ms.filter(function(m){return tot[m.id];});
  document.getElementById('inc-rep').innerHTML='<div class="p-4-8 ofx-auto card"><table class="inc-tbl"><tr><th class="ta-right">الفرع</th>'+used.map(function(m){return '<th>'+esc(m.nameAr)+'</th>';}).join('')+'<th>الإجمالي</th></tr>'+
    keys.map(function(k){var b=byB[k];return '<tr><td>'+esc(b.n)+'<div class="fs-10 c-text-3">الإقفالات: '+b.c+'</div></td>'+used.map(function(m){return '<td class="ta-center">'+incFmt(b.p[m.id]||0)+'</td>';}).join('')+'<td class="ta-center fw-700">'+incFmt(b.t)+'</td></tr>';}).join('')+
    '<tr class="fw-800"><td>الكل</td>'+used.map(function(m){return '<td class="ta-center">'+incFmt(tot[m.id])+'</td>';}).join('')+'<td class="ta-center">'+incFmt(incSum(tot))+'</td></tr></table></div><div class="fs-11 c-text-3 mt-6">لا يُحتسب الجرد المفاجئ في الدخل. الأرقام بعد تعديل المحاسب إن وُجد.</div>';
}
// ── Excel بنموذج الإدارة (تقرير_الدخل): ورقة لكل يوم + «تفاصيل الشفتات» ──
// كل فرع: البند × (الفعلي لكل شفت | البرنامج لكل شفت | الزيادة لكل شفت + إجمالي الزيادة).
// الفعلي = الكاش والشبكة (مدى) اللي كتبها الموظف (أو تصحيح المحاسب)، وباقي الطرق «-».
// البرنامج = قراءة فودكس من الصورة؛ لو ما انقرت، المكتوب (مثل النموذج) وفي التفاصيل «-».
var INC_AR_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function incShiftOrder(list){
  var cfg=(typeof opsShifts==='function'?opsShifts():[]).slice(),seen={},out=[];
  var rank=function(x){var n=(x.name||'')+' '+(x.nameEn||'');return /صباح|morn/i.test(n)?0:/سعود|saudi/i.test(n)?1:/مساء|مسائ|even/i.test(n)?2:3;};
  cfg.sort(function(a,b){return rank(a)-rank(b);}).forEach(function(x){seen[x.id]=1;out.push({id:x.id,name:x.name});});
  list.forEach(function(s){var id=s.shiftId||'';if(!seen[id]){seen[id]=1;out.push({id:id,name:s.shiftName||'بدون شفت'});}});
  return out;
}
function incXlsx(){
  if(typeof XLSX==='undefined'){alert('تعذّر تحميل مكتبة Excel. الرجاء التحقق من الإنترنت وتحديث الصفحة.');return;}
  var all=(_inc.list||[]).slice();if(!all.length){alert('لا توجد إقفالات في الفترة');return;}
  var ms=incMethods(true).filter(function(m){return m.active!==false||all.some(function(s){var p=s.review&&s.review.payments||s.payments||{};return Number(p[m.id]);});});
  var shifts=incShiftOrder(all),wb=XLSX.utils.book_new();
  var pay=function(s){return s.review&&s.review.payments||s.payments||{};};
  var dates={};all.filter(function(s){return !s.isSurprise;}).forEach(function(s){(dates[s.date]=dates[s.date]||[]).push(s);});
  Object.keys(dates).sort().forEach(function(d){
    var day=dates[d],p=d.split('-'),rows=[['تقرير الدخل اليومي رشف يوم '+(+p[2])+' '+INC_AR_MONTHS[+p[1]-1]+' '+p[0]],[]],merges=[{s:{r:0,c:0},e:{r:0,c:2+shifts.length*3}}];
    var brs={};day.forEach(function(s){(brs[s.branchId]=brs[s.branchId]||{n:s.branchName,sh:{}}).sh[s.shiftId||'']=s;});
    Object.keys(brs).sort(function(a,b){return String(brs[a].n).localeCompare(String(brs[b].n),'ar');}).forEach(function(bid){
      var b=brs[bid],S=shifts.length,r0=rows.length;
      rows.push([b.n]);
      var h1=[''];h1[1]='الفعلي';h1[1+S]='البرنامج';h1[1+2*S]='الزيادات (الفعلي − البرنامج)';rows.push(h1);
      merges.push({s:{r:r0+1,c:1},e:{r:r0+1,c:S}},{s:{r:r0+1,c:1+S},e:{r:r0+1,c:2*S}},{s:{r:r0+1,c:1+2*S},e:{r:r0+1,c:3*S+1}});
      rows.push(['البند'].concat(shifts.map(function(x){return x.name;}),shifts.map(function(x){return x.name;}),shifts.map(function(x){return 'زيادة '+x.name;}),['إجمالي الزيادة']));
      var tA=shifts.map(function(){return 0;}),tP=tA.slice(),tZ=tA.slice();
      ms.slice().sort(function(a,c){return (c.isCash?2:c.isCard?1:0)-(a.isCash?2:a.isCard?1:0);}).forEach(function(m){
        var counted=m.isCash||m.isCard,row=[m.nameAr],zs=[],zt=0;
        shifts.forEach(function(x,i){var s=b.sh[x.id];var a=s?Number(pay(s)[m.id])||0:0;row.push(counted?a:'-');if(counted)tA[i]+=a;});
        shifts.forEach(function(x,i){var s=b.sh[x.id],v=0;if(s){var f=s.ai&&s.ai.foodics;v=f?Number(f[m.id])||0:Number(pay(s)[m.id])||0;}row.push(incR2(v));tP[i]+=v;
          if(counted){var z=incR2((s?Number(pay(s)[m.id])||0:0)-v);zs.push(z);zt+=z;tZ[i]+=z;}else zs.push('-');});
        rows.push(row.concat(zs,[counted?incR2(zt):'-']));
      });
      rows.push(['الإجمالي'].concat(tA.map(incR2),tP.map(incR2),tZ.map(incR2),[incR2(tZ.reduce(function(a,c){return a+c;},0))]));
      rows.push([]);
    });
    var ws=XLSX.utils.aoa_to_sheet(rows);ws['!merges']=merges;ws['!cols']=[{wch:16}].concat(Array(shifts.length*3+1).fill({wch:13}));
    XLSX.utils.book_append_sheet(wb,ws,d);
  });
  var head=['التاريخ','البراند','الفرع','الشفت','النوع','الموظف'].concat(ms.map(function(m){return m.nameAr;}),['الإجمالي','إجمالي البرنامج (فودكس)','الحالة','ملاحظات الفرع','ملاحظة المحاسب']);
  var det=[head].concat(all.sort(function(a,b){return (a.date+a.branchName+(a.shiftName||'')).localeCompare(b.date+b.branchName+(b.shiftName||''),'ar');}).map(function(s){var p=pay(s),ai=s.ai||{};
    return [s.date,'رشف',s.branchName,s.shiftName||'',s.isSurprise?'جرد مفاجئ':'عادي',s.by||''].concat(ms.map(function(m){return Number(p[m.id])||0;}),[incSum(p),ai.foodicsTotal!=null?incR2(ai.foodicsTotal):'-',(INC_ST[incState(s)]||[''])[0],s.notes||'',s.review&&s.review.note||'']);}));
  var ws2=XLSX.utils.aoa_to_sheet(det);ws2['!cols']=head.map(function(h,i){return {wch:i<6?14:11};});
  XLSX.utils.book_append_sheet(wb,ws2,'تفاصيل الشفتات');
  wb.Workbook={Views:[{RTL:true}]};
  XLSX.writeFile(wb,'تقرير_الدخل_'+_inc.from+(_inc.to!==_inc.from?'_'+_inc.to:'')+'.xlsx');
}
function incCsv(){
  var ms=incReportMethods(_inc.list),q=function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';};
  var head=['التاريخ','الفرع','الشفت','الموظف','جرد مفاجئ'].concat(ms.map(function(m){return m.nameAr;})).concat(['الإجمالي','فودكس (قراءة)','الكاش في الصورة','ورقة الشبكة','الحالة','ملاحظة المحاسب']);
  var rows=(_inc.list||[]).map(function(s){var p=s.review&&s.review.payments||s.payments||{},ai=s.ai||{};
    return [s.date,s.branchName,s.shiftName||'',s.by||'',s.isSurprise?'نعم':''].concat(ms.map(function(m){return p[m.id]||0;})).concat([incSum(p),ai.foodicsTotal!=null?ai.foodicsTotal:'',ai.cashImage||'',ai.networkImage||'',(INC_ST[incState(s)]||[''])[0],s.review&&s.review.note||'']);});
  var csv='﻿'+head.map(q).join(',')+'\n'+rows.map(function(r){return r.map(q).join(',');}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='الدخل-'+_inc.from+'-'+_inc.to+'.csv';document.body.appendChild(a);a.click();a.remove();
}
// ── الإعدادات: طرق الدفع + حسابات المحاسبين ──
function incRenderSettings(){
  var el=document.getElementById('inc-tab'),all=incMethods(true);
  var ms=all.filter(function(m){return !m.deleted;}),gone=all.filter(function(m){return m.deleted;});
  var h='<div class="sechd">طرق الدفع</div><div class="ui-hint">التغييرات تُطبّق بعد «حفظ». الطريقة المحذوفة تختفي من إقفال الشفت، ومبالغها القديمة تبقى في التقارير.</div>'+
    '<div id="inc-ms">'+ms.map(incMRow).join('')+'</div>'+
    UI.btn({label:'طريقة دفع',icon:'plus',variant:'soft',block:true,onclick:'incMAdd()'})+
    UI.btn({id:'inc-msave',label:'حفظ طرق الدفع',icon:'save',block:true,onclick:'incSaveMethods()'})+
    '<div id="inc-gone">'+gone.map(incMGone).join('')+'</div>';
  if(curRole==='super')h+='<div class="sechd">حسابات المحاسبين</div><div class="fs-12 c-text-2 mb-8">دخول المحاسب بكلمة سر من 10 أرقام، ولصفحة الدخل فقط.</div><div id="inc-accs"><div class="load-st">جارٍ التحميل...</div></div>'+
    '<button onclick="incAddAcc()" class="w-100p p-10 bg-brand-soft c-brand bd-none r-10 fw-700 cur-pointer">+ حساب محاسب</button>';
  el.innerHTML=h;if(curRole==='super')incLoadAccs();
}
function incNewId(){return 'm'+Date.now().toString(36)+Math.floor(Math.random()*99);}
function incMRow(m){
  return '<div class="inc-mrow" data-saved="'+(m.id?'1':'')+'"><input class="m-0 finp im-ar" value="'+esc(m.nameAr||'')+'" placeholder="الاسم"/><input class="m-0 finp im-en" dir="ltr" value="'+esc(m.nameEn||'')+'" placeholder="English"/>'+
    '<select class="m-0 finp im-k"><option value="">أخرى</option><option value="cash"'+(m.isCash?' selected':'')+'>كاش</option><option value="card"'+(m.isCard?' selected':'')+'>شبكة</option></select>'+
    '<label class="fs-11 d-flex ai-center gap-4"><input type="checkbox" class="im-on"'+(m.active!==false?' checked':'')+'/>فعّال</label>'+
    '<div class="inc-mact">'+UI.btn({icon:'chev',variant:'ghost',small:true,title:'فوق',onclick:'incMMove(this,-1)'}).replace('ui-btn ','ui-btn ui-up ')+
      UI.btn({icon:'chev',variant:'ghost',small:true,title:'تحت',onclick:'incMMove(this,1)'}).replace('ui-btn ','ui-btn ui-down ')+
      UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف',onclick:'incMDel(this)'})+'</div>'+
    '<input type="hidden" class="im-id" value="'+esc(m.id||incNewId())+'"/></div>';
}
// طريقة محذوفة: محفوظة باسمها عشان التقارير القديمة، وتقدر ترجع
function incMGone(m){
  return '<div class="inc-gone" data-m="'+UI.attr(JSON.stringify(m))+'"><span>'+esc(m.nameAr||'')+' · محذوفة</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:'incMRestore(this)'})+'</div>';
}
function incMAdd(){document.getElementById('inc-ms').insertAdjacentHTML('beforeend',incMRow({active:true}));var r=document.querySelector('#inc-ms .inc-mrow:last-child .im-ar');if(r)r.focus();}
function incMMove(btn,d){var r=btn.closest('.inc-mrow'),o=d<0?r.previousElementSibling:r.nextElementSibling;if(!o)return;if(d<0)r.parentNode.insertBefore(r,o);else r.parentNode.insertBefore(o,r);}
function incMDel(btn){
  var r=btn.closest('.inc-mrow'),name=r.querySelector('.im-ar').value.trim();
  if(!r.dataset.saved){r.remove();return;} // صف جديد ما انحفظ
  if(!confirm('حذف «'+name+'»؟\nتختفي من إقفال الشفت، والمبالغ القديمة تبقى في التقارير. ينطبق بعد «حفظ».'))return;
  var k=r.querySelector('.im-k').value;
  var m={id:r.querySelector('.im-id').value,nameAr:name,nameEn:r.querySelector('.im-en').value.trim(),isCash:k==='cash',isCard:k==='card',active:false,deleted:true};
  document.getElementById('inc-gone').insertAdjacentHTML('beforeend',incMGone(m));r.remove();
}
function incMRestore(btn){
  var g=btn.closest('.inc-gone'),m=JSON.parse(g.dataset.m);m.deleted=false;m.active=true;
  document.getElementById('inc-ms').insertAdjacentHTML('beforeend',incMRow(m));g.remove();
}
async function incSaveMethods(){
  var out=[],bad='',seen={};
  document.querySelectorAll('#inc-ms .inc-mrow').forEach(function(r,i){
    var n=r.querySelector('.im-ar').value.trim(),k=r.querySelector('.im-k').value;
    if(!n)bad='اسم كل طريقة مطلوب';else if(seen[n])bad='الاسم «'+n+'» مكرر';seen[n]=1;
    out.push({id:r.querySelector('.im-id').value,nameAr:n,nameEn:r.querySelector('.im-en').value.trim(),order:i+1,active:r.querySelector('.im-on').checked,isCash:k==='cash',isCard:k==='card'});
  });
  if(!bad&&!out.some(function(m){return m.active;}))bad='يجب تفعيل طريقة دفع واحدة على الأقل';
  if(bad){alert(bad);return;}
  document.querySelectorAll('#inc-gone .inc-gone').forEach(function(g,i){var m=JSON.parse(g.dataset.m);m.order=900+i;m.active=false;m.deleted=true;out.push(m);});
  var b=document.getElementById('inc-msave');b.disabled=true;
  try{await fbUp('incomeCfg','main',{methods:out});_inc.cfg=Object.assign({},_inc.cfg||{},{methods:out});incRenderSettings();alert('تم الحفظ');}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));}
  b=document.getElementById('inc-msave');if(b)b.disabled=false;
}
async function incLoadAccs(){
  var box=document.getElementById('inc-accs');if(!box)return;var a=(_appCfg&&_appCfg.accountants)||{};
  var ks=Object.keys(a);box.innerHTML=ks.length?ks.map(function(uid){return '<div class="cur-default ops-row"><span class="flex-1">'+esc(a[uid])+'</span><button data-uid="'+esc(uid)+'" onclick="pcOpen(\'acc_\'+this.getAttribute(\'data-uid\'))" class="p-5-10 bg-brand-soft c-brand bd-none r-8 fs-11 fw-700 cur-pointer">كلمة السر</button><button data-uid="'+esc(uid)+'" onclick="incDelAcc(this.getAttribute(\'data-uid\'))" class="p-5-10 bg-bad-soft c-bad bd-none r-8 fs-11 fw-700 cur-pointer">إيقاف</button></div>';}).join(''):'<div class="fs-12 c-text-3 mb-8">لا توجد حسابات</div>';
}
function incAddAcc(){
  showM('<div class="shtitle">حساب محاسب</div><label class="flbl">الاسم</label><input class="finp" id="ia-n"/>'+pcField('ia-pin',{label:'كلمة السر'})+
    '<div class="fs-11 c-text-3 mb-10">يجب حفظها في مكان آمن قبل المتابعة.</div><div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="incSaveAcc()">حفظ</button></div>');
}
async function incSaveAcc(){
  var n=document.getElementById('ia-n').value.trim(),pr=pcRead('ia-pin'),pin=pr.pin;
  if(!n){alert('الاسم مطلوب');return;}if(!pin||pr.err){alert(pin?'كلمة السر: '+pr.err:'كلمة السر مطلوبة');return;}
  var b=document.getElementById('fok');b.disabled=true;
  try{await pcLinkAcc('',n,await pcAccount(pin));closeM();incRender();}
  catch(e){alert((e&&e.pc?'':'تعذّر الحفظ: ')+(e&&e.message||''));b.disabled=false;}
}
async function incDelAcc(uid){
  if(!confirm('إيقاف حساب المحاسب؟'))return;
  try{await fbDel('roles',uid);var a=Object.assign({},(_appCfg&&_appCfg.accountants)||{});delete a[uid];await fbUp('appConfig','main',{accountants:a});_appCfg.accountants=a;incLoadAccs();}catch(e){alert('تعذّر: '+(e&&e.message||''));}
}
var curAcc=null;
