// ══ ملخص الرئيسية: مربع لكل مجموعة («التشغيل اليومي»، «الفريق»، «المالية»...) ══
// من نظرة واحدة: مؤشرات صغيرة بجنب بعض لكل قسم فيه شي، وتحتها أهم ثلاث حاجات. الضغط على المؤشر يفتح القسم، وعلى السطر يفتح العنصر نفسه.
// العناصر نفسها من جرس التنبيهات (js/inbox.js ← IB_SRC)، فكل واحد يشوف اللي يخصه وفروعه بس، والمقروء نفس مقروء الجرس على كل أجهزته.
// مكان المؤشر = مجموعة قسمه في الرئيسية (uxGroups في js/struct.js): نقل القسم لمجموعة ثانية ينقل مؤشره معه.
// اللي ينتظر إجراء (متأخر، بانتظارك) يبقى لين ينتهي. والجديد للاطلاع (مثل مهام الفريق) يختفي بعد ما يفتحه.
// الإعدادات في appConfig/main.ui.kpi، يعدّلها المدير العام من «تخصيص الملخص»:
//   off{قسم:1}: مخفي من رئيسية المدير العام. staffOff{قسم:1}: مخفي من رئيسية المشرفين والموظفين.
//   ops{super,supervisor,staff: 'summary'|'missed'|'off', users{رقم البطاقة: ...}}: طريقة ظهور مهام الفروع اليومية لكل واحد.
//   brands{رقم الفرع: 'rshaf'|'rmima'|'perk'}: براند الفرع في مربع المبيعات (بدونه: من اسم الفرع).
var HK={brand:'all',sales:null,salesBusy:false,salesErr:'',sup:null,supBusy:false,edit:null};
// القسم (أيقونة الرئيسية) لكل مصدر في الجرس
var HK_SRC={tt:'team_tasks',tk:'tasks',req:'requests',pur:'purchasing',cm:'complaints',brx:'branch_ops',lv:'attendance',inc:'income',cal:'calendar',adv:'advertisers',lic:'licenses',inv:'inv_reports'};
// المؤشرات اللي تتخصّص، بالترتيب في شاشة التخصيص
var HK_TILES=['ops_tasks','requests','branch_ops','tasks','team_tasks','purchasing','complaints','attendance','licenses','income','sales','inv_reports','calendar','circulars','app_stock','advertisers','other'];
var HK_SP={sales:'المبيعات',other:'تنبيهات أخرى',circulars:'التعاميم'};
var HK_OPS_MODES=[['summary','الملخص فقط (نسبة الالتزام)'],['missed','الملخص والمهام الفائتة'],['off','لا تظهر']];
var HK_OPS_DEF={super:'summary',supervisor:'missed',staff:'off'};
var HK_BRANDS=[['rshaf','رشف'],['rmima','آرميما'],['perk','بيرك']];
// الفرق بين أنواع التنبيهات، يظهر تحت عنوان كل شريط
var HK_HINT={
  ops:'تنبيه آلي من النظام: مهام فاتت، أو فرق في الدخل، أو صورة لا تطابق المرجع. يبقى ظاهراً حتى يُفتح.',
  attn:'مهام اليوم التي انتهى وقتها ولم تُنفَّذ بعد. تختفي عند تنفيذها.',
  nf:'تنبيه موجّه إليك: تصعيد طلب أو مهمة متأخرة، أو تذكير بتعميم، أو نفاد منتج في التطبيق. يختفي بعد فتحه.'
};

function hkCfg(){return ((typeof uxCfg==='function'?uxCfg():null)||{}).kpi||{};}
function hkAud(){return curRole==='super'?'super':curRole==='supervisor'&&curUser&&!_isAdmUser()?'supervisor':'staff';}
// المؤشر ظاهر لهذا المستخدم؟
function hkOn(mod){var c=hkCfg(),o=hkAud()==='super'?c.off:c.staffOff;return !(o&&o[mod]);}
// طريقة ظهور مهام الفروع اليومية لهذا المستخدم: اختيار خاص له، وإلا اختيار نوعه
function hkOpsMode(){
  var c=hkCfg().ops||{},a=hkAud(),u=c.users||{},me=curUser&&curUser.id;
  var m=a!=='super'&&me&&u[me]?u[me]:c[a]||HK_OPS_DEF[a];
  return HK_OPS_MODES.some(function(x){return x[0]===m;})?m:HK_OPS_DEF[a];
}
function hkName(mod){
  if(HK_SP[mod])return HK_SP[mod];
  var m=(typeof MODS!=='undefined'?MODS:[]).find(function(x){return x.id===mod;});
  return typeof uxName==='function'?uxName(mod,m?(m.n0||m.n):mod):(m?m.n:mod);
}

// ── قسم كل تنبيه ──
// تنبيه السكربت (notifications) حسب نوعه والمستند اللي يشير له
function hkNfMod(n){
  var c=(n&&n.ref||{}).col,k=n&&n.kind;
  return k==='missed'||k==='photo'||c==='opsRuns'?'ops_tasks':k==='income'?'income':c==='appStock'?'app_stock':c==='requests'?'requests':
    c==='complaints'?'complaints':c==='tasks'?'tasks':c==='teamTasks'?'team_tasks':c==='circulars'?'circulars':'other';
}
// التنبيه الأحمر (opsAlerts): السكربت يكتب kind = missed | income | photo
function hkAlertMod(a){var k=a&&a.kind;return k==='income'?'income':k==='missed'||k==='photo'?'ops_tasks':'other';}
// اسم القسم على كل تنبيه، عشان يبان من أول نظرة لأي قسم
function hkSecChip(mod){return '<span class="hk-sec">'+esc(hkName(mod))+'</span>';}
// في وضع «الملخص» تختفي تنبيهات المهام الفائتة المتكررة من الشريط الأحمر، ونسبة الالتزام تكفي
function hkAlertQuiet(a){return !!a&&a.kind==='missed'&&hkOpsMode()!=='missed';}
function hkModOf(i,src){
  if(i.mod)return i.mod;
  if(src==='nf'){var n=(typeof _nf!=='undefined'?_nf:[]).find(function(x){return x.id===i.nf;});return n?hkNfMod(n):'other';}
  if(src==='doc')return /^doc:co:/.test(i.k||'')?'licenses':'attendance';
  return HK_SRC[src]||'other';
}
// العناصر اللي تظهر في المربعات: اللي ينتظر إجراء دائماً، والجديد لين ينفتح
function hkItems(){
  var out=[];if(typeof _ib==='undefined'||!_ib.src)return out;
  Object.keys(_ib.src).forEach(function(s){(_ib.src[s]||[]).forEach(function(i){i.mod=hkModOf(i,s);if(i.home||ibUnread(i))out.push(i);});});
  var w=function(i){return i.home==='late'?0:i.home==='wait'?1:2;};
  return out.filter(function(i){return hkOn(i.mod);}).sort(function(a,b){return w(a)-w(b)||String(b.at).localeCompare(String(a.at));});
}
// مجموعة القسم في الرئيسية. اللي ما له مجموعة يروح لآخر مجموعة
function hkGroups(){return typeof uxGroups==='function'?uxGroups():[];}
function hkGroupOf(mod,G){
  G=G||hkGroups();
  var g=G.find(function(x){return x.m.indexOf(mod)>=0;});
  if(!g&&mod==='sales')g=G.find(function(x){return x.m.indexOf('income')>=0;});
  return g||G[G.length-1]||null;
}

// ── مصادر إضافية في الجرس: التراخيص والمخزون ──
if(typeof IB_SRC!=='undefined'){
  // تراخيص الفروع اللي انتهت أو تنتهي خلال 30 يوماً (نفس فروع أيقونة التراخيص).
  // المدير العام (مثل js/notify.js): المنتهي دائماً، والقريب بس لو الفرع ما له مشرف يستلمه
  IB_SRC.lic=async function(){
    await ntReady();
    if(curRole!=='super'&&(curRole!=='supervisor'||_isAdmUser()))return [];
    var docs=await fbGet('branchLicenses'),map={},out=[],seen={};(docs||[]).forEach(function(d){map[d.branchId]=d;});
    var br=curRole==='super'?[].concat.apply([],(emps||[]).map(function(e){return e.branches||[];})):(curUser.branches||[]).filter(function(b){return licOwnBranch(b,curUser);});
    br.filter(function(b){return b&&b.name&&!_isLabBr(b)&&!b.hiddenFromLic;}).forEach(function(b){
      var id=b.branchId||b.name;if(seen[id])return;seen[id]=1;var lic=map[id]||{};
      licFields().forEach(function(f){var d=lic[f.key],l=licDaysLeft(d);if(l==null||l>30||(curRole==='super'&&l>=0&&ntBranchOwned(id)))return;
        out.push({k:'lic:'+id+':'+f.key+':'+d,at:new Date(Date.parse(d+'T00:00:00+03:00')-30*864e5).toISOString(),title:(l<0?'انتهت صلاحية ':'تنتهي صلاحية ')+f.label+(l<0?'':l===0?' اليوم':' خلال '+arC(l,'يوم',1)),
          text:b.name+' · '+rsD(d),tone:l<=7?'bad':'warn',home:l<0?'late':'wait',open:function(){if(curRole==='super')modClick('licenses','تراخيص الفروع','');else supModById('licenses');}});});
    });
    return out;
  };
  // تقارير المخزون: الجرد المتأخر عن موعده الشهري، والتحويلات المعلّقة من أسبوع أو أكثر
  IB_SRC.inv=async function(){
    if(curRole!=='super'&&!_ibHas('inv_reports'))return [];
    var r=await _mkDoc('invReports','current'),d=r.d;if(!d)return [];
    var t=_ivToday(),out=[],open=function(){if(curRole==='super')modClick('inv_reports','تقارير المخزون','');else supModById('inv_reports');};
    (d.places||[]).forEach(function(p){if(ivDue(p,t).k!=='late')return;
      out.push({k:'inv:cnt:'+p.name+':'+ivDue(p,t).due,at:ivDue(p,t).due+'T09:00:00+03:00',title:'جرد متأخر عن موعده',text:p.name+(p.last?' · آخر جرد '+rsD(p.last):''),tone:'bad',home:'late',open:open});});
    var P=(d.pending||[]).filter(function(x){return d.retmFirst||x.sys==='foodics';}).filter(function(x){return _ivDays(x.sent,t)>=7;});
    if(P.length){var o=P.reduce(function(a,x){return !a||x.sent<a.sent?x:a;},null);
      out.push({k:'inv:tr:'+P.length+':'+o.sent,at:o.sent,title:P.length===1?'تحويل مخزون معلّق من أسبوع أو أكثر':'تحويلات مخزون معلّقة من أسبوع أو أكثر: '+P.length,text:(o.from||'')+' ← '+(o.to||''),tone:'warn',home:'wait',open:open});}
    return out;
  };
}
if(typeof NT_SRC!=='undefined'){NT_SRC.lic='hr';NT_SRC.inv='ops';}

// ── مهام الفروع اليومية في المربع ──
// المدير العام: نفس أرقام بطاقة «مهام الفروع اليوم» (js/ops.js يكتبها في _opsToday). المشرف: فروعه هو.
function hkSupBranches(){
  if(!curUser)return [];
  if(typeof _isOpsMgr==='function'&&_isOpsMgr(curUser)&&(emps||[]).length)return opsAllBranches();
  var seen={};return (curUser.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch&&!_isOvCopy(b,curUser);}).map(function(b){return {id:b.branchId||b.name,name:b.name};})
    .filter(function(b){if(seen[b.id])return false;seen[b.id]=1;return true;});
}
async function hkSupOps(){
  if(hkAud()==='super'||hkOpsMode()==='off'||!hkOn('ops_tasks')||HK.supBusy)return;
  if(HK.sup&&Date.now()-HK.sup.at<10*60000)return;
  HK.supBusy=true;
  try{
    var now=opsNow(),B=hkSupBranches();await opsLoadDefs(false);
    var ids={};B.forEach(function(b){ids[b.id]=1;});
    var runs={};(await opsQuery('opsRuns',[['date','EQUAL',now.date]])).forEach(function(r){if(ids[r.branchId])runs[r.id]=r;});
    var items=opsItemsFor(now.date,B,runs,now);
    HK.sup={at:Date.now(),t:hkOpsCount(items),missed:items.filter(function(x){return x.status==='missed';}),err:''};
  }catch(e){console.warn('hk ops',e);HK.sup={at:Date.now(),t:null,missed:[],err:e&&e.status===403?'لا توجد صلاحية على مهام الفروع لهذا الحساب':'تعذّر تحميل مهام الفروع'};}
  HK.supBusy=false;hkPaint();
}
function hkOpsCount(items){var t={done:0,missed:0,open:0,next:0,tot:items.length};items.forEach(function(x){t[x.status]=(t[x.status]||0)+1;});return t;}
// المؤشر: نسبة التزام الفروع اليوم
function hkOpsTile(){
  if(!hkOn('ops_tasks')||hkOpsMode()==='off')return null;
  var t=hkAud()==='super'?window._opsToday:HK.sup&&HK.sup.t;
  if(HK.sup&&HK.sup.err&&hkAud()!=='super')return {mod:'ops_tasks',v:'—',l:HK.sup.err,tone:'neutral'};
  if(!t||!t.tot)return null;
  var pct=Math.round(t.done*100/t.tot);
  return {mod:'ops_tasks',v:'<bdi>'+pct+'%</bdi>',l:'التزام الفروع اليوم'+(t.missed?' · الفائتة: '+t.missed:''),tone:pct>=90?'ok':pct>=70?'warn':'bad'};
}
function hkOpsMissedShow(){
  var L=(HK.sup&&HK.sup.missed)||[];
  showM('<div class="shtitle">مهام فائتة اليوم في فروعك</div>'+(L.length?L.map(function(x){
    return '<div class="attn-i"><span class="t">'+esc(x.s.start)+'</span><span class="n">'+esc(x.s.listName||'')+'<small>'+esc(x.b.name||'')+'</small></span>'+opsChip('missed')+'</div>';}).join(''):UI.empty('check','لا توجد مهام فائتة'))+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}

// ── الرسم ──
function hkGo(mod){
  if(mod==='ops_tasks'){if(curRole==='super')return opsBellOpen();return hkOpsMissedShow();}
  if(mod==='other'||mod==='sales')return hkGroupShow('');
  if(curRole==='super')modClick(mod,hkName(mod),'');else supModById(mod);
}
function hkRow(i){
  return '<button type="button" class="ib-row'+(ibUnread(i)?' un':'')+'" data-k="'+UI.attr(i.k)+'" onclick="ibOpen(this.getAttribute(\'data-k\'))"><i class="ib-dot ui-'+i.tone+'-t"></i><span><b>'+esc(i.title)+'</b><small>'+hkSecChip(i.mod)+esc(i.text)+'</small></span></button>';
}
function hkTile(t){return '<button type="button" class="hk-t hk-'+t.tone+'" onclick="hkGo(\''+t.mod+'\')"><b>'+t.v+'</b><span>'+esc(t.l)+'</span></button>';}
// مربع مجموعة: المؤشرات بترتيب أقسامها، ثم أهم ثلاث حاجات
function hkCardHtml(g,G,items,opsT){
  var mine=items.filter(function(i){return hkGroupOf(i.mod,G)===g;}),by={},tiles=[];
  mine.forEach(function(i){var o=by[i.mod]=by[i.mod]||{n:0,bad:0,warn:0};o.n++;if(i.tone==='bad')o.bad++;else if(i.tone==='warn')o.warn++;});
  if(opsT&&hkGroupOf('ops_tasks',G)===g)tiles.push(opsT);
  g.m.concat(['other']).forEach(function(mod){var o=by[mod];if(!o)return;delete by[mod];tiles.push({mod:mod,v:'<bdi>'+o.n+'</bdi>',l:hkName(mod),tone:o.bad?'bad':o.warn?'warn':'info'});});
  Object.keys(by).forEach(function(mod){tiles.push({mod:mod,v:'<bdi>'+by[mod].n+'</bdi>',l:hkName(mod),tone:'info'});});
  var sales=curRole==='super'&&hkOn('sales')&&hkGroupOf('sales',G)===g;
  if(!tiles.length&&!sales)return '';
  var h='<section class="hk-card rs-in" data-g="'+UI.attr(g.id)+'"><div class="hk-h"><b>ملخص '+esc(g.n)+'</b>'+(mine.length>3?'<button type="button" class="hk-all" onclick="hkGroupShow(\''+UI.attr(g.id)+'\')">عرض الكل ('+mine.length+')</button>':'')+'</div>';
  if(tiles.length)h+='<div class="hk-ts">'+tiles.map(hkTile).join('')+'</div>';
  h+=mine.slice(0,3).map(hkRow).join('');
  if(sales)h+='<div id="hk-sales">'+hkSalesHtml()+'</div>';
  return h+'</section>';
}
function hkGroupShow(gid){
  var G=hkGroups(),g=G.find(function(x){return x.id===gid;}),L=hkItems().filter(function(i){return !g||hkGroupOf(i.mod,G)===g;}),un=L.filter(function(i){return !i.home&&ibUnread(i);});
  HK.gid=gid;
  showM('<div class="ib-head"><div class="shtitle m-0">'+esc(g?'ملخص '+g.n:'كل الملخص')+'</div>'+(un.length?UI.btn({label:'تم الاطلاع على الجديد',icon:'check',variant:'soft',small:true,onclick:'hkSeenGroup(this)'}):'')+'</div>'+
    (L.length?L.map(hkRow).join(''):UI.empty('check','لا يوجد شيء جديد'))+'<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
// الجديد للاطلاع فقط (مو اللي ينتظر إجراء) يتعلّم مقروء، فيختفي من المربع
function hkSeenGroup(b){
  if(b)b.disabled=true;var G=hkGroups(),g=G.find(function(x){return x.id===HK.gid;});
  hkItems().filter(function(i){return (!g||hkGroupOf(i.mod,G)===g)&&!i.home&&ibUnread(i)&&!i.nf;}).forEach(function(i){_ib.seen.keys.push(i.k);});
  _ibSaveSeen();closeM();ibPaint();
}
function hkPaint(){
  var G=hkGroups();if(!G.length)return;
  var items=hkItems(),opsT=hkOpsTile();
  if(curRole==='super'){
    document.querySelectorAll('#mgrid .hk-slot').forEach(function(s){var g=G.find(function(x){return x.id===s.getAttribute('data-g');});s.innerHTML=g?hkCardHtml(g,G,items,opsT):'';});
    if(hkOn('sales'))hkSalesLoad();
    return;
  }
  if(curRole!=='supervisor')return;
  var body=document.getElementById('sup-body');if(!body)return;
  var box=document.getElementById('hk-sup');
  if(!box){box=document.createElement('div');box.id='hk-sup';var gr=body.querySelector('.greet');if(gr)gr.insertAdjacentElement('afterend',box);else body.insertBefore(box,body.firstChild);}
  box.innerHTML=G.map(function(g){return hkCardHtml(g,G,items,opsT);}).join('');
  hkSupOps();
}

// ══ مربع المبيعات (المدير العام): من إقفالات الدخل اليومي لكل الفروع ══
// أمس مقارنة بنفس اليوم من الشهر الماضي والعام الماضي، والفترة (1–10، 11–20، 21–آخر الشهر) مقارنة بنفس الفترة.
// الإقفال المعتمد بمبالغ المحاسب، وغيره بالمكتوب. الجرد المفاجئ مو مبيعات. اللي ما له إقفال في النظام يطلع «لا توجد بيانات».
function hkPad(n){return (n<10?'0':'')+n;}
function hkDim(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate();} // m من 1 لـ 12
// نفس اليوم قبل/بعد عدد شهور. اليوم الزايد عن الشهر ينزل لآخره، وآخر يوم في الشهر يقابله آخر يوم
function hkShift(ds,months){
  var y=+ds.slice(0,4),m=+ds.slice(5,7),d=+ds.slice(8,10),end=d===hkDim(y,m);m+=months;
  while(m<1){m+=12;y--;}while(m>12){m-=12;y++;}
  var dim=hkDim(y,m);if(end||d>dim)d=dim;return y+'-'+hkPad(m)+'-'+hkPad(d);
}
// الفترة اللي فيها أمس (لين أمس)، والفترة الكاملة اللي قبلها
function hkPeriods(y){
  var yy=+y.slice(0,4),mm=+y.slice(5,7),d=+y.slice(8,10),ym=y.slice(0,7),s=d<=10?1:d<=20?11:21,dim=hkDim(yy,mm);
  var cur={from:ym+'-'+hkPad(s),to:y,s:s,e:d,full:s===21?d===dim:d===s+9};
  var prev;
  if(s===1){var p=hkShift(ym+'-01',-1).slice(0,7),pe=hkDim(+p.slice(0,4),+p.slice(5,7));prev={from:p+'-21',to:p+'-'+hkPad(pe),s:21,e:pe,full:true};}
  else prev={from:ym+'-'+hkPad(s-10),to:ym+'-'+hkPad(s-1),s:s-10,e:s-1,full:true};
  return {cur:cur,prev:prev};
}
function hkSpan(sp,months){return {from:hkShift(sp.from,months),to:hkShift(sp.to,months)};}
function hkBrandOf(id,name){
  var o=(hkCfg().brands||{})[id];if(HK_BRANDS.some(function(b){return b[0]===o;}))return o;
  var n=String(name||'');return /[آا]ر\s?ميما|مطعم|mima/i.test(n)?'rmima':/بيرك|perk/i.test(n)?'perk':'rshaf';
}
function hkShAmt(s){if(!s||s.isSurprise)return 0;var p=s.review&&s.review.payments;return p?incSum(p):(Number(s.total)||0);}
// جمع الإقفالات حسب اليوم والبراند: {يوم: {rshaf, rmima, perk, n}}
function hkSalesByDay(list){
  var by={};(list||[]).forEach(function(s){if(!s||!s.date||s.isSurprise)return;var d=by[s.date]=by[s.date]||{rshaf:0,rmima:0,perk:0,n:0};d[hkBrandOf(s.branchId,s.branchName)]+=hkShAmt(s);d.n++;});
  return by;
}
// مجموع فترة: null لو ما فيه ولا إقفال (يعني لا توجد بيانات)
function hkSum(by,from,to,brand){
  var t=0,n=0;Object.keys(by).forEach(function(d){if(d<from||d>to)return;var x=by[d];n+=x.n;t+=brand==='all'?x.rshaf+x.rmima+x.perk:x[brand]||0;});
  return n?Math.round(t*100)/100:null;
}
// الأيام القديمة (قبل أكثر من 3 أيام) ثابتة، فتنحفظ على الجهاز. أمس وما قبله بيومين تتحدّث كل نص ساعة
var HK_KEEP_MS=30*60000;
function _hkSalesStore(){try{var x=JSON.parse(localStorage.getItem('hk_sales')||'{}');return x&&typeof x==='object'&&x.by?x:{by:{},at:{}};}catch(e){return {by:{},at:{}};}}
function _hkFresh(st,d,today){var at=st.at[d];if(!at)return false;return at>Date.parse(opsAddDays(d,3)+'T00:00:00+03:00')||Date.now()-at<HK_KEEP_MS;}
function hkSalesRanges(y){
  var P=hkPeriods(y),f=P.prev.from<P.cur.from?P.prev.from:P.cur.from,base={from:f,to:y};
  return [base,hkSpan(base,-1),hkSpan(base,-12)];
}
async function hkSalesLoad(force){
  if(HK.salesBusy||curRole!=='super')return;
  var today=opsNow().date,y=opsAddDays(today,-1);
  if(!force&&HK.sales&&HK.sales.y===y&&Date.now()-HK.sales.t<HK_KEEP_MS)return;
  HK.salesBusy=true;HK.salesErr='';
  try{
    var st=_hkSalesStore(),now=Date.now();
    for(var r of hkSalesRanges(y)){
      var miss=[];for(var d=r.from;d<=r.to;d=opsAddDays(d,1))if(force||!_hkFresh(st,d,today))miss.push(d);
      if(!miss.length)continue;
      var L=await opsQuery('incomeShifts',[['date','GREATER_THAN_OR_EQUAL',miss[0]],['date','LESS_THAN_OR_EQUAL',miss[miss.length-1]]],['branchId','branchName','date','total','review','isSurprise']);
      var by=hkSalesByDay(L);
      for(var d2=miss[0];d2<=miss[miss.length-1];d2=opsAddDays(d2,1)){if(by[d2])st.by[d2]=by[d2];else delete st.by[d2];st.at[d2]=now;}
    }
    // ما نحتفظ بأكثر من سنة وشهرين
    var old=opsAddDays(today,-430);Object.keys(st.at).forEach(function(d){if(d<old){delete st.at[d];delete st.by[d];}});
    try{localStorage.setItem('hk_sales',JSON.stringify(st));}catch(e){}
    HK.sales={y:y,t:Date.now(),by:st.by};
  }catch(e){console.warn('hk sales',e);HK.salesErr=e&&e.status===403?'لا توجد صلاحية على الدخل اليومي':'تعذّر تحميل المبيعات';HK.sales=HK.sales||null;}
  HK.salesBusy=false;
  var el=document.getElementById('hk-sales');if(el)el.innerHTML=hkSalesHtml();
}
function hkMoney(n){return n==null?'<i class="hk-na">لا توجد بيانات</i>':'<bdi>'+Math.round(n).toLocaleString('en-US')+'</bdi>';}
function hkDelta(cur,base){
  if(cur==null||base==null||!base)return '<i class="hk-na">لا توجد بيانات للمقارنة</i>';
  var p=Math.round((cur-base)*1000/base)/10;
  return UI.chip('<bdi>'+(p>0?'+':'')+p+'%</bdi>',p>=0?'ok':'bad');
}
function hkDayTxt(d){try{return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(new Date(d+'T12:00:00Z'));}catch(e){return d;}}
function hkSalesBrand(b){HK.brand=b;var el=document.getElementById('hk-sales');if(el)el.innerHTML=hkSalesHtml();}
function hkSalesHtml(){
  if(!HK.sales)return '<div class="hk-sl"><div class="hk-sh"><b>المبيعات</b></div>'+(HK.salesErr?UI.note(esc(HK.salesErr),'warn','alert'):'<div class="load-st">جارٍ التحميل...</div>')+'</div>';
  var by=HK.sales.by,y=HK.sales.y,b=HK.brand,P=hkPeriods(y),S=function(f,t){return hkSum(by,f,t,b);};
  var row=function(label,sub,v,lm,ly){return '<div class="hk-sr"><div class="hk-sn"><b>'+label+'</b><small>'+sub+'</small></div><div class="hk-sv">'+hkMoney(v)+'</div>'+
    '<div class="hk-sc"><small>عن الشهر الماضي</small>'+hkDelta(v,lm)+'</div><div class="hk-sc"><small>عن العام الماضي</small>'+hkDelta(v,ly)+'</div></div>';};
  var per=function(p,label){var a=hkSpan(p,-1),c=hkSpan(p,-12);
    return row(label,'من '+p.s+' إلى '+p.e+(p.full?'':' (حتى أمس)'),S(p.from,p.to),S(a.from,a.to),S(c.from,c.to));};
  var lm=hkShift(y,-1),ly=hkShift(y,-12);
  var h='<div class="hk-sl"><div class="hk-sh"><b>المبيعات</b><small>من إقفالات الدخل اليومي'+(HK.salesErr?' · '+esc(HK.salesErr):'')+'</small></div>'+
    '<div class="hk-bs">'+[['all','كل البراندات']].concat(HK_BRANDS).map(function(x){return '<button type="button" class="'+(x[0]===b?'on':'')+'" onclick="hkSalesBrand(\''+x[0]+'\')">'+x[1]+'</button>';}).join('')+'</div>'+
    row('أمس',hkDayTxt(y),S(y,y),S(lm,lm),S(ly,ly))+per(P.cur,'الفترة الحالية')+per(P.prev,'الفترة السابقة');
  return h+'<p class="hk-src">نفس اليوم من الشهر الماضي: '+hkDayTxt(lm)+'، ومن العام الماضي: '+hkDayTxt(ly)+'. المبالغ بالريال وتشمل الإقفالات المرفوعة حتى الآن.</p></div>';
}

// ══ شاشة «تخصيص الملخص» (المدير العام) ══
function hkSettings(){
  if(curRole!=='super')return;
  HK.edit=JSON.parse(JSON.stringify(hkCfg()));['off','staffOff','brands'].forEach(function(k){HK.edit[k]=HK.edit[k]||{};});
  HK.edit.ops=HK.edit.ops||{};HK.edit.ops.users=HK.edit.ops.users||{};
  hkSetRender();
}
function _hkSel(id,val,opts,on){return '<select class="finp mb-0" id="'+id+'"'+(on?' onchange="'+on+'"':'')+'>'+opts.map(function(o){return '<option value="'+UI.attr(o[0])+'"'+(o[0]===val?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select>';}
function hkSetRender(){
  var e=HK.edit,o=e.ops,people=_ntLive().filter(function(x){return !o.users[x.id];}).sort(function(a,b){return String(a.name).localeCompare(String(b.name),'ar');});
  var tiles=HK_TILES.map(function(m){return '<div class="hk-set-r"><span>'+esc(hkName(m))+'</span>'+
    '<label><input type="checkbox" data-hk="off" data-m="'+m+'"'+(e.off[m]?'':' checked')+'/> رئيسيتي</label>'+
    (m==='sales'?'<span></span>':'<label><input type="checkbox" data-hk="staffOff" data-m="'+m+'"'+(e.staffOff[m]?'':' checked')+'/> الموظفون</label>')+'</div>';}).join('');
  var aud=[['super','الرئيس التنفيذي'],['supervisor','مشرفو الفروع'],['staff','بقية الموظفين']].map(function(a){
    return '<label class="flbl" for="hk-ops-'+a[0]+'">'+a[1]+'</label>'+_hkSel('hk-ops-'+a[0],o[a[0]]||HK_OPS_DEF[a[0]],HK_OPS_MODES);}).join('');
  var users=Object.keys(o.users).map(function(id){var p=(emps||[]).find(function(x){return x.id===id;});
    return '<div class="org-row"><span class="flex-1 minw-0 fs-13">'+esc(p?p.name:'موظف محذوف')+' · '+esc((HK_OPS_MODES.find(function(x){return x[0]===o.users[id];})||['',''])[1])+'</span>'+
      UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف',onclick:"hkUserDel('"+UI.attr(id)+"')"})+'</div>';}).join('');
  var B=opsAllBranches(),brands=B.map(function(b){var v=e.brands[b.id]||'';return '<div class="hk-set-r"><span>'+esc(b.name)+'</span>'+
    _hkSel('',v,[['','تلقائي ('+HK_BRANDS.find(function(x){return x[0]===hkBrandOf('',b.name);})[1]+')']].concat(HK_BRANDS)).replace('<select','<select data-hk-br="'+UI.attr(b.id)+'"')+'</div>';}).join('');
  showM('<div class="shtitle">تخصيص الملخص</div>'+
    '<div class="ui-group"><b>المؤشرات</b><div class="ui-hint">«رئيسيتي» لشاشتك، و«الموظفون» لشاشات المشرفين والموظفين. كل واحد يرى ما يخص فروعه وقسمه فقط.</div>'+tiles+'</div>'+
    '<div class="ui-group mt-10"><b>مهام الفروع اليومية</b><div class="ui-hint">المهام الفائتة تظهر لمن يُحدد له ذلك فقط، ونسبة الالتزام تكفي للباقي.</div>'+aud+
      '<div class="mt-10 fs-13 fw-700">اختيار خاص لموظف</div>'+users+
      '<div class="d-grid cols-1fr-1fr gap-8 mt-6">'+_hkSel('hk-u',people[0]?people[0].id:'',people.map(function(p){return [p.id,p.name];}))+_hkSel('hk-um','missed',HK_OPS_MODES)+'</div>'+
      UI.btn({label:'إضافة',icon:'plus',variant:'ghost',small:true,block:true,onclick:'hkUserAdd()'})+'</div>'+
    '<div class="ui-group mt-10"><b>براند كل فرع في مربع المبيعات</b><div class="ui-hint">بدون اختيار: يُعرف البراند من اسم الفرع.</div>'+(brands||'<div class="fs-12 c-text-3">لا توجد فروع</div>')+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="hkSetSave()">حفظ</button></div>');
}
// يقرا الشاشة في HK.edit قبل أي إعادة رسم، عشان ما يضيع اختيار
function _hkSetRead(){
  var e=HK.edit;if(!e)return;
  document.querySelectorAll('[data-hk]').forEach(function(c){var k=c.getAttribute('data-hk'),m=c.getAttribute('data-m');if(c.checked)delete e[k][m];else e[k][m]=1;});
  ['super','supervisor','staff'].forEach(function(a){var s=document.getElementById('hk-ops-'+a);if(s)e.ops[a]=s.value;});
  document.querySelectorAll('[data-hk-br]').forEach(function(s){var id=s.getAttribute('data-hk-br');if(s.value)e.brands[id]=s.value;else delete e.brands[id];});
}
function hkUserAdd(){_hkSetRead();var u=document.getElementById('hk-u'),m=document.getElementById('hk-um');if(!u||!u.value)return;HK.edit.ops.users[u.value]=m.value;hkSetRender();}
function hkUserDel(id){_hkSetRead();delete HK.edit.ops.users[id];hkSetRender();}
async function hkSetSave(){
  _hkSetRead();var e=HK.edit,b=document.getElementById('fok');if(b)b.disabled=true;
  try{await uxSave('تخصيص ملخص الرئيسية',function(u){u.kpi=e;});closeM();HK.sales=null;}catch(x){_uxErr(x);}
}
