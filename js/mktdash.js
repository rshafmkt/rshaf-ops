// ══════════════════════════════════════════════════════════════
// تحليل التسويق (رشف بس): الحملات والمؤثرين وتقييمات قوقل ماب من التقرير اليومي
// - السكربت syncMkt (RshafOpsSync.gs) ينقل تقرير كل يوم: mktDaily/<yyyy-MM-dd> للتسويق، وmktSales/<yyyy-MM-dd> لمبيعات الفروع (المدير العام بس).
//   mktDaily/_index = {dates:[الأحدث أول], at}. محتوى التقرير نص JSON في الحقل data.
// - الصفحة عرض بس: ما تكتب ولا تحسب رقم. اللي مو في التقرير يطلع «غير متوفر».
// ══════════════════════════════════════════════════════════════
var MK={body:null,tab:'sum',date:'',idx:null,d:null,s:null,neg:false};
var MK_SRC='المصدر: التقرير اليومي لرشف';

function mkDate(s){var m=/^\d{4}-\d\d-\d\d$/.test(s||'');if(!m)return esc(s||'');
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',weekday:'long',day:'numeric',month:'long'}).format(new Date(s+'T12:00:00+03:00'));}
function _mkNum(v){return typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:2}):esc(v);}
function _mkHas(v){return v!==null&&v!==undefined&&v!=='';}
// 🔴 +7% ← نص ملوّن، والمعنى مكتوب لقارئ الشاشة
function mkCell(t){
  t=String(t==null?'':t);
  var h=esc(t).replace(/(🔴|🟢)\s*/g,function(_,e){return '<i class="mk-dot '+(e==='🟢'?'ok':'bad')+'" role="img" aria-label="'+(e==='🟢'?'أحسن':'أسوأ')+'"></i>';});
  return h.replace(/⚠️?\s*/g,'').replace(/(\d{4}-\d\d-\d\d|[+\-−]?\$?\d(?:[\d,.:]*\d)?[%×x$]?)/g,'<bdi>$1</bdi>');
}
async function mkInit(body){
  MK.body=body;body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    MK.at=Date.now();
    MK.idx=await attDoc('mktDaily','_index');
    var L=(MK.idx&&MK.idx.dates)||[];
    if(!L.length){body.innerHTML=UI.empty('chart','لم يصل أي تقرير بعد');return;}
    if(L.indexOf(MK.date)<0)MK.date=L[0];
    await mkLoad();
  }catch(e){_mkErr(e);}
}
// الصفحة المفتوحة تتحدّث لحالها: لما يرجع لها المستخدم، وكل 10 دقايق وهي ظاهرة. اللي فاتح يوم قديم يبقى عليه.
async function mkFresh(){
  if(!MK.body||!MK.body.isConnected||!MK.body.offsetParent||document.hidden||MK.busy||!MK.idx||Date.now()-MK.at<6e4)return;
  MK.busy=true;MK.at=Date.now();
  try{
    var x=await attDoc('mktDaily','_index'),L=(x&&x.dates)||[],latest=MK.date===(MK.idx.dates||[])[0];
    if(!L.length||x.at===MK.idx.at)_mkReNote();
    else{MK.idx=x;if(latest||L.indexOf(MK.date)<0)MK.date=L[0];await mkLoad();}
  }catch(e){}finally{MK.busy=false;} // انقطاع مؤقت: نخلي اللي ظاهر ونحاول بعدين
}
// نفس البيانات: نعيد الرسم بس لو تنبيه التأخير تغيّر (عدّى وقت وصول التقرير)
function _mkReNote(){if(MK.d&&_mkLate()!==MK.late)mkRender();}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('visibilitychange',mkFresh);window.addEventListener('focus',mkFresh);setInterval(function(){if(!(window.idleNow&&idleNow()))mkFresh();},6e5);
}
// التقرير يوصل كل يوم حوالي 9 الصبح بتوقيت الرياض. قبل 10: ملاحظة عادية، بعدها: تنبيه أصفر.
var MK_DUE=10;
function _mkLate(){
  var L=(MK.idx&&MK.idx.dates)||[],n=Date.now()+3*36e5,day=function(k){return new Date(n-k*864e5).toISOString().slice(0,10);};
  if(MK.date!==L[0]||MK.date>=day(1))return '';
  return MK.date===day(2)&&new Date(n).getUTCHours()<MK_DUE?'soon':'late';
}
function _mkErr(e){MK.body.innerHTML=UI.empty('alert',e&&e.status===403?'لا توجد صلاحية على تحليل التسويق':'تعذّر التحميل')+UI.btn({label:'إعادة المحاولة',variant:'soft',block:true,onclick:'mkInit(MK.body)'});}
// data نص JSON: لازم ينقرا خام، لأن parseDoc يبدّل " و \ بحماية XSS فينكسر الـ JSON. الحماية نفسها (_safeStr) تنطبق على كل نص بعد القراءة.
function _mkParse(raw){if(!raw)return null;try{return JSON.parse(raw,function(k,v){return _safeStr(v);});}catch(e){return null;}}
async function _mkDoc(col,id){
  var d=await attRaw(col,id),f=(d&&d.fields)||{};
  return {d:_mkParse(f.data&&f.data.stringValue),updated:parseVal(f.updated)};
}
async function mkLoad(){
  var want=MK.date;
  var r=await Promise.all([_mkDoc('mktDaily',want),curRole==='super'?_mkDoc('mktSales',want):Promise.resolve(null)]);
  if(want!==MK.date)return; // المستخدم انتقل ليوم ثاني قبل ما يوصل الرد
  MK.d=r[0].d;MK.s=r[1]&&r[1].d;MK.updated=r[0].updated||'';
  if(MK.tab==='sales'&&!MK.s)MK.tab='sum';
  mkRender();
}
function mkDay(n){
  var L=MK.idx.dates,i=L.indexOf(MK.date)-n;if(i<0||i>=L.length)return;
  MK.date=L[i];MK.body.querySelectorAll('.mk-day button').forEach(function(b){b.disabled=true;});
  mkLoad().catch(_mkErr);
}
function mkTab(t){MK.tab=t;mkRender();}
function mkNeg(v){MK.neg=v==='neg';mkRender();}
function _mkSec(k,from){return ((from||MK.d||{}).sec||[]).filter(function(s){return s.k===k;});}

function mkRender(){
  var d=MK.d;if(!d){MK.body.innerHTML=UI.empty('alert','تعذّرت قراءة تقرير هذا اليوم');return;}
  var L=MK.idx.dates,i=L.indexOf(MK.date);MK.late=_mkLate();
  var h='<div class="mk"><div class="mk-day">'+UI.btn({variant:'ghost',icon:'chev',onclick:'mkDay(-1)',title:'اليوم السابق',disabled:i>=L.length-1}).replace('ui-btn ','ui-btn ui-flip ')+
    '<div><b>'+mkDate(MK.date)+'</b><small>'+(MK.updated?'وصل التقرير '+esc(MK.updated.slice(11,16)||MK.updated):'')+'</small></div>'+
    UI.btn({variant:'ghost',icon:'chev',onclick:'mkDay(1)',title:'اليوم التالي',disabled:i<=0})+'</div>';
  if(MK.late==='soon')h+=UI.note('يصل تقرير اليوم السابق يومياً نحو الساعة 9 صباحاً، وتتحدّث الصفحة تلقائياً.','info','clock');
  if(MK.late==='late')h+=UI.note('آخر تقرير وصل ليوم '+mkDate(MK.date)+'. لم يصل تقرير أمس بعد.','warn','clock');
  var tabs=[['sum','الملخص'],['camp','الحملات'],['inf','المؤثرون'],['maps','قوقل ماب']];
  if(MK.s)tabs.push(['sales','المبيعات']);
  h+=UI.tabs(tabs,MK.tab,'mkTab');
  h+={sum:_mkSum,camp:_mkCamp,inf:_mkInf,maps:_mkMaps,sales:_mkSales}[MK.tab]();
  MK.body.innerHTML=h+'<p class="mk-src">'+MK_SRC+(MK.tab==='maps'?' وشيت تقييمات قوقل ماب':'')+'</p></div>';
}
function _mkKpi(label,v,unit,note,tab){
  return '<button type="button" class="mk-kpi" onclick="mkTab(\''+tab+'\')"><span>'+label+'</span><b'+(_mkHas(v)?'':' class="na"')+'>'+(_mkHas(v)?'<bdi>'+_mkNum(v)+'</bdi>'+(unit?' <i>'+unit+'</i>':''):'غير متوفر')+'</b>'+(note?'<small>'+mkCell(note)+'</small>':'')+'</button>';
}
function _mkStatOf(k,label){var r=null;_mkSec(k).forEach(function(s){(s.stats||[]).forEach(function(x){if(!r&&x[0]===label)r=x;});});return r;}
function _mkRecs(L,title){
  if(!(L||[]).length)return '';
  return '<h3 class="mk-h">'+title+'</h3>'+L.map(function(r,i){return UI.card('<div class="mk-rec"><b>'+esc(r.area||'عام')+'</b><p>'+mkCell(r.text)+'</p></div>',{i:i});}).join('');
}
function _mkSum(){
  var k=MK.d.kpi||{},use=_mkStatOf('codes','الاستخدام'),ret=_mkStatOf('codes','العائد'),h='';
  h+='<div class="mk-kpis">'+
    _mkKpi('صرف الإعلانات',k.spend&&k.spend.v,'ر.س',k.spend&&k.spend.note,'camp')+
    _mkKpi('استخدام أكواد المؤثرين',use&&use[1],'','من بداية الشهر','inf')+
    _mkKpi('عائد المؤثرين',ret&&ret[1],'','من بداية الشهر','inf')+
    _mkKpi('تقييم قوقل ماب',k.reviews&&k.reviews.avg,'نجمة',k.reviews&&_mkHas(k.reviews.n)?arC(k.reviews.n,'تقييم'):'','maps')+'</div>';
  var b=k.budget;
  if(b&&_mkHas(b.spent)&&_mkHas(b.total)){
    var p=Math.max(0,Math.min(100,+b.pct||0));
    h+=UI.card('<div class="mk-bud"><div><b>'+esc(b.label||'ميزانية الحملات')+'</b><span><bdi>'+_mkNum(b.pct)+'%</bdi></span></div><div class="mk-bar'+(p>=90?' hot':'')+'"><i style="width:'+p+'%"></i></div><small>المصروف <bdi>'+_mkNum(b.spent)+'</bdi> من <bdi>'+_mkNum(b.total)+'</bdi> ر.س'+(_mkHas(b.rem)?'، والباقي <bdi>'+_mkNum(b.rem)+'</bdi>':'')+'</small></div>');
  }
  if((MK.d.alerts||[]).length)h+='<h3 class="mk-h">يحتاج إلى انتباه</h3><ul class="mk-al">'+MK.d.alerts.map(function(t){return '<li>'+UI.icon('alert',16)+'<span>'+mkCell(t)+'</span></li>';}).join('')+'</ul>';
  return h+_mkRecs(MK.d.recs,'توصيات اليوم');
}
function _mkTable(tb,noCards){
  if(!tb||tb.length<2)return '';
  var H=tb[0];
  return '<div class="mk-tw"><table class="mk-t'+(noCards||H.length<3?'':' mk-cards')+'"><thead><tr>'+H.map(function(x){return '<th scope="col">'+esc(x)+'</th>';}).join('')+'</tr></thead><tbody>'+
    tb.slice(1).map(function(r){return '<tr>'+H.map(function(x,i){return (i?'<td'+(!_mkHas(r[i])||r[i]==='—'?' class="mk-na"':'')+' data-l="'+UI.attr(x)+'">':'<th scope="row">')+mkCell(_mkHas(r[i])?r[i]:'—')+(i?'</td>':'</th>');}).join('')+'</tr>';}).join('')+'</tbody></table></div>';
}
function _mkStats(st){
  if(!(st||[]).length)return '';
  return '<div class="mk-stats">'+st.map(function(x){
    var c=x[3],tone=typeof c==='number'&&c?((c>0)!==!!x[5]?'ok':'bad'):'';
    return '<div><span>'+esc(x[0])+'</span><b><bdi>'+esc(x[1])+'</bdi>'+(x[2]?' <i>'+esc(x[2])+'</i>':'')+'</b>'+(tone?'<em class="'+tone+'"><bdi>'+(c>0?'+':'')+c+'%</bdi></em>':'')+(x[4]?'<small>'+mkCell(x[4])+'</small>':'')+'</div>';}).join('')+'</div>';
}
function _mkSecHtml(s,o){
  o=o||{};
  return '<section class="mk-sec"><h3 class="mk-h">'+esc(s.t)+'</h3>'+(s.sub?'<p class="mk-sub">'+mkCell(s.sub)+'</p>':'')+(o.noStats?'':_mkStats(s.stats))+(s.parts||[]).map(function(p){
    return (p.h?'<h4>'+esc(p.h)+(p.total?'<span><bdi>'+esc(p.total)+'</bdi></span>':'')+'</h4>':'')+_mkTable(p.tb)+((p.li||[]).length?'<ul class="mk-li">'+p.li.map(function(t){return '<li>'+mkCell(t)+'</li>';}).join('')+'</ul>':'');
  }).join('')+'</section>';
}
function _mkSecs(ks,from,none){
  var h=ks.map(function(k){return _mkSec(k,from).map(function(s){return _mkSecHtml(s);}).join('');}).join('');
  return h||UI.empty('chart',none);
}
function _mkCamp(){return _mkSecs(['ads','camp','budget'],null,'لا توجد أرقام حملات في تقرير هذا اليوم');}
function _mkInf(){return _mkSecs(['codes'],null,'لا توجد أرقام مؤثرين في تقرير هذا اليوم');}
function _mkSales(){return (MK.s.top||[]).map(function(t){return UI.note(mkCell(t),'info','info');}).join('')+_mkSecs(['sales','branches'],MK.s,'لا توجد مبيعات في تقرير هذا اليوم')+_mkRecs(MK.s.recs,'توصيات الفروع');}
function _mkMaps(){
  var L=MK.d.reviews,h=_mkSec('reviews').map(function(s){return _mkStats(s.stats);}).join('');
  if(!L)return (h||'')+UI.empty('star','تعليقات هذا اليوم غير متوفرة من الشيت');
  if(!L.length)return h+UI.empty('star','لم تصل تعليقات في هذا اليوم');
  var neg=L.filter(function(r){return r.stars<=3;});
  h+='<h3 class="mk-h">تعليقات اليوم</h3>'+UI.tabs([['all','الكل '+L.length],['neg','السلبية '+neg.length]],MK.neg?'neg':'all','mkNeg');
  var show=MK.neg?neg:L;
  if(!show.length)return h+UI.empty('check','لا توجد تعليقات سلبية');
  return h+show.map(function(r,i){
    var bad=r.stars<=3;
    return UI.card('<div class="mk-rv"><div class="mk-rv-h"><b>'+esc(r.branch)+'</b><span class="mk-st'+(bad?' bad':'')+'" role="img" aria-label="'+r.stars+' من 5 نجوم">'+'★'.repeat(r.stars)+'<i>'+'★'.repeat(5-r.stars)+'</i></span></div>'+
      '<p>'+(r.text?esc(r.text):'<em>تقييم بدون تعليق</em>')+'</p>'+(r.reply?'<details><summary>رد رشف</summary><p>'+esc(r.reply)+'</p></details>':UI.chip('بدون رد','warn'))+'</div>',{i:Math.min(i,8),tone:bad?'bad':''});
  }).join('');
}
