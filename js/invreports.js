// ══════════════════════════════════════════════════════════════
// تقارير المخزون (رشف بس): التحويلات المعلّقة، تعديلات الكمية، الجرد
// - جهاز المكتب يسحب كل يوم من فودكس ورتم (قراءة بس) لشيت «Rshaf Inventory Daily»، والسكربت syncInv (RshafOpsSync.gs) يكتب invReports/current.
//   المحتوى نص JSON في الحقل data، ويوصف في invBuild_ في السكربت.
// - الصفحة عرض بس. اللي مو في البيانات يطلع «غير متوفر».
// ══════════════════════════════════════════════════════════════
var IV={body:null,tab:'tr',d:null,ym:'',at:0};
// مواعيد الجرد الشهرية (نفس فعاليات التقويم، من 25/12/2026): المعمل 25، المستودع آخر يوم في الشهر، الفروع 1 و2.
// جرد قبل الموعد بيومين ينحسب. أقل من 5 مواد: ما ينحسب جرد كامل.
var IV_DUE={from:'2026-12-25',lab:25,store:31,branch:2,early:2,min:5,old:35};
var IV_TYPE={lab:'المعمل',store:'المستودع',branch:'الفروع'};

function _ivNow(){return new Date(Date.now()+3*36e5);} // توقيت الرياض
function _ivToday(){return _ivNow().toISOString().slice(0,10);}
function _ivDays(a,b){return Math.round((Date.parse(b.slice(0,10))-Date.parse(a.slice(0,10)))/864e5);}
function _ivD(s){return /^\d{4}-\d\d-\d\d/.test(s||'')?'<bdi>'+(+s.slice(8,10))+'/'+(+s.slice(5,7))+'/'+s.slice(0,4)+'</bdi>':'<i class="iv-na">غير متوفر</i>';}
function _ivN(n,one,two,few,many){return n===1?one:n===2?two:'<bdi>'+n+'</bdi> '+(n%100>=3&&n%100<=10?few:many);}
function _ivDayTxt(n){return n<=0?'اليوم':_ivN(n,'يوم واحد','يومين','أيام','يوم');}
function _ivItems(n){return typeof n==='number'?_ivN(n,'مادة واحدة','مادتين','مواد','مادة'):'<i class="iv-na">غير متوفر</i>';}
function _ivMonthName(ym){return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(ym+'-15T00:00:00Z'));}

async function ivInit(body){
  IV.body=body;body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{
    IV.at=Date.now();
    var r=await _mkDoc('invReports','current');
    IV.d=r.d;
    if(!r.d){body.innerHTML=UI.empty('chart',r.updated?'تعذّرت قراءة البيانات':'لم تصل بيانات المخزون بعد');return;}
    IV.ym=IV.ym||_ivToday().slice(0,7);
    ivRender();
  }catch(e){body.innerHTML=UI.empty('alert',e&&e.status===403?'لا توجد صلاحية على تقارير المخزون':'تعذّر التحميل')+UI.btn({label:'إعادة المحاولة',variant:'soft',block:true,onclick:'ivInit(IV.body)'});}
}
function ivTab(t){IV.tab=t;ivRender();}
function ivMonth(n){
  var y=+IV.ym.slice(0,4),m=+IV.ym.slice(5,7)-1+n,x=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
  if(x<IV.d.from.slice(0,7)||x>_ivToday().slice(0,7))return;
  IV.ym=x;ivRender();
}
// السحب اليومي يوصل قبل 8 الصبح. بعد 10 بدون سحب اليوم: تنبيه.
function _ivLate(s){var t=_ivToday(),d=String((s||{}).at||'').slice(0,10);return !d||_ivDays(d,t)>1||(d<t&&_ivNow().getUTCHours()>=10);}
function _ivTable(H,rows){
  return '<div class="mk-tw"><table class="mk-t mk-cards"><thead><tr>'+H.map(function(x){return '<th scope="col">'+x+'</th>';}).join('')+'</tr></thead><tbody>'+
    rows.map(function(r){return '<tr>'+r.map(function(c,i){return i?'<td'+(c==='0'?' class="mk-na"':'')+' data-l="'+UI.attr(H[i])+'">'+c+'</td>':'<th scope="row">'+c+'</th>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';
}
function _ivNav(){return UI.monthNav(_ivMonthName(IV.ym),'ivMonth');}
function _ivInMonth(L,k){return (L||[]).filter(function(x){return String(x[k]||'').slice(0,7)===IV.ym;});}

function ivRender(){
  var d=IV.d,s=d.sys||{},h='<div class="mk iv">',bad=[['foodics','فودكس'],['retm','رتم']].filter(function(x){return _ivLate(s[x[0]])||(s[x[0]]||{}).st!=='OK';});
  bad.forEach(function(x){var at=(s[x[0]]||{}).at;h+=UI.note('آخر سحب ناجح من '+x[1]+': '+(at?_ivD(at)+' <bdi>'+esc(at.slice(11,16))+'</bdi>':'غير متوفر')+'. الأرقام أدناه حتى هذا الوقت.','warn','clock');});
  h+=UI.tabs([['tr','التحويلات'],['adj','تعديلات الكمية'],['cnt','الجرد']],IV.tab,'ivTab')+{tr:_ivTr,adj:_ivAdj,cnt:_ivCnt}[IV.tab]();
  IV.body.innerHTML=h+'<p class="mk-src">المصدر: فودكس ورتم، سحب يومي من <bdi>'+esc(d.from)+'</bdi></p></div>';
}

// ── التحويلات ──
function _ivPendRows(L){
  var t=_ivToday();
  return L.slice().sort(function(a,b){return a.sent<b.sent?-1:1;}).map(function(x){var n=_ivDays(x.sent,t);
    return ['<bdi>'+esc(x.no)+'</bdi>',esc(x.from),esc(x.to),_ivD(x.sent),UI.chip(_ivDayTxt(n),n>=7?'bad':n>=2?'warn':'neutral')];});
}
function _ivTr(){
  var d=IV.d,P=d.pending||[],f=P.filter(function(x){return x.sys==='foodics';}),r=P.filter(function(x){return x.sys==='retm';}),
    // فروع رتم ما بدأت تسجّل الاستلام: معلّقاتها ما تنحسب متأخرة لين أول استلام مسجّل
    on=!!d.retmFirst,main=on?P:f,H=['رقم التحويل','من','إلى','تم الإرسال','معلّق من'],m=(d.months||{})[IV.ym],
    old=main.reduce(function(a,x){return !a||x.sent<a?x.sent:a;},'');
  var h=UI.stats([{value:main.length,label:'تحويل معلّق حالياً',tone:main.length?'warn':'ok'},{value:old?_ivDayTxt(_ivDays(old,_ivToday())):'لا يوجد',label:'أقدم معلّق'}]);
  h+='<h3 class="mk-h">معلّقة: أُرسلت ولم يُسجل استلامها</h3>'+(main.length?_ivTable(H,_ivPendRows(main)):UI.empty('check','كل التحويلات مستلمة'));
  if(f.length)h+='<p class="mk-sub">لا يعرض فودكس الفرع المستلم قبل الاستلام، لذلك خانة «إلى» مستنتجة من مواد التحويل.</p>';
  if(!on&&r.length){
    h+='<h3 class="mk-h">فروع رتم: بالطريق <bdi>'+r.length+'</bdi></h3>'+UI.note('لم يُسجل أي استلام في رتم بعد، لذلك لا يمكن تحديد ما وصل. تُضاف التحويلات إلى المعلّقة أعلاه عند بدء تسجيل الاستلام.','info','info')+'<details><summary>عرض التحويلات</summary>'+_ivTable(H.slice(0,4).concat('من كم يوم'),_ivPendRows(r).map(function(x){x[4]=x[4].replace(/ui-(bad|warn)/,'ui-neutral');return x;}))+'</details>';
  }
  h+='<h3 class="mk-h">حركة الشهر</h3>'+_ivNav();
  if(!m)return h+UI.empty('chart','لا توجد تحويلات في هذا الشهر');
  h+=UI.stats([{value:m.sent,label:'تم الإرسال'},{value:m.ok,label:'تم الاستلام',tone:'ok'},{value:m.late,label:'استلام متأخر',tone:m.late?'warn':'ok'},{value:m.diff,label:'فيها فرق كمية',tone:m.diff?'bad':'ok'}]);
  var L=_ivInMonth(d.issues,'sent');
  if(L.length)h+='<p class="mk-sub">المتأخر: استُلم بعد اليوم التالي للإرسال.</p><details'+(L.length>10?'':' open')+'><summary>المتأخر وفرق الكمية: <bdi>'+L.length+'</bdi></summary>'+_ivTable(['رقم التحويل','من','إلى','تم الإرسال','تم الاستلام','الملاحظة'],L.map(function(x){
    var n=_ivDays(x.sent,x.recv);
    return ['<bdi>'+esc(x.no)+'</bdi>',esc(x.from),esc(x.to),_ivD(x.sent),_ivD(x.recv),(n>1?UI.chip('بعد '+_ivDayTxt(n),'warn')+' ':'')+(x.diff?UI.chip('فرق في '+_ivItems(x.diff),'bad'):'')];}))+'</details>';
  return h;
}

// ── تعديلات الكمية ──
function _ivAdj(){
  var L=_ivInMonth(IV.d.adj,'at'),h=_ivNav();
  if(!L.length)return h+UI.empty('check','لا توجد تعديلات كمية في هذا الشهر');
  var by={},T=['lab','store','branch'];
  L.forEach(function(x){var k=x.reason||'بدون سبب',o=by[k]=by[k]||{n:0,lab:0,store:0,branch:0};o.n++;o[x.type]++;});
  h+='<h3 class="mk-h">حسب السبب: '+_ivN(L.length,'عملية واحدة','عمليتين','عمليات','عملية')+'</h3>'+
    _ivTable(['السبب','المجموع'].concat(T.map(function(t){return IV_TYPE[t];})),Object.keys(by).sort(function(a,b){return by[b].n-by[a].n;}).map(function(k){
      return [esc(k),'<b>'+by[k].n+'</b>'].concat(T.map(function(t){return String(by[k][t]);}));}));
  if(by['مبيعات'])h+=UI.note('«مبيعات»: خروج مواد باسم مبيعات، وغير محسوبة ضمن مبيعات الفروع. لا توجد لها طلبات في فودكس لشهر ديسمبر.','info','info');
  return h+'<h3 class="mk-h">العمليات</h3>'+_ivTable(['رقم العملية','المكان','التاريخ','السبب','المواد','المنفّذ'],L.slice().sort(function(a,b){return a.at<b.at?1:-1;}).map(function(x){
    return ['<bdi>'+esc(x.no)+'</bdi>',esc(x.place),_ivD(x.at)+' <bdi>'+esc(x.at.slice(11,16))+'</bdi>',esc(x.reason||'بدون سبب'),_ivItems(x.n),x.by?esc(x.by):'<i class="iv-na">غير متوفر</i>'];}));
}

// ── الجرد ──
function _ivDueIn(type,y,m){ // m من 0، والشهر القصير: آخر يوم
  var last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(IV_DUE[type],last))).toISOString().slice(0,10);
}
// ما انجرد جرد كامل من أكثر من 35 يوم (شهر + مهلة)، أو ما انجرد أبد
function ivOld(p,today){return !p.full||_ivDays(p.full,today)>IV_DUE.old;}
// حالة المكان: آخر موعد فات (بعد بداية النظام) لازم له جرد كامل من قبله بيومين أو بعده
function ivDue(p,today){
  var y=+today.slice(0,4),m=+today.slice(5,7)-1,a=_ivDueIn(p.type,y,m),prev=a<=today?a:_ivDueIn(p.type,y,m-1),next=a>today?a:_ivDueIn(p.type,y,m+1);
  var done=function(due){return !!p.full&&_ivDays(p.full,due)<=IV_DUE.early;};
  if(prev>=IV_DUE.from&&!done(prev))return prev===today?{k:'today',due:prev}:{k:'late',due:prev};
  if(done(next))return {k:'ok',due:next};
  return {k:prev>=IV_DUE.from?'ok':'wait',due:prev>=IV_DUE.from?prev:next};
}
function _ivCnt(){
  var t=_ivToday(),ord={late:0,today:1,wait:2,ok:3},P=(IV.d.places||[]).map(function(p){return {p:p,s:ivDue(p,t)};}).sort(function(a,b){return ord[a.s.k]-ord[b.s.k]||((a.p.last||'')<(b.p.last||'')?-1:1);}),
    late=P.filter(function(x){return x.s.k==='late';}).length,old=P.filter(function(x){return ivOld(x.p,t);}).length,chip={late:['تجاوز موعده','bad'],today:['موعده اليوم','warn'],wait:['الموعد القادم','neutral'],ok:['تم','ok']};
  var h=UI.stats([{value:old,label:'مكان بدون جرد كامل من أكثر من '+IV_DUE.old+' يوم',tone:old?'bad':'ok'},{value:late,label:'مكان تجاوز موعده الشهري',tone:late?'bad':'neutral'},{value:P.length,label:'مكان عليه جرد شهري'}])+
    '<p class="mk-sub">تُحسب المواعيد الشهرية من '+_ivD(IV_DUE.from)+'، والجرد الناقص قبلها يظهر في الخانة الأولى فقط.</p>'+'<h3 class="mk-h">آخر جرد لكل مكان</h3>'+
    _ivTable(['المكان','آخر جرد','من كم','المواد','الموعد'],P.map(function(x){var p=x.p,c=chip[x.s.k];
      return [esc(p.name),p.last?_ivD(p.last):'<i class="iv-na">لا يوجد جرد في '+_ivToday().slice(0,4)+'</i>',p.last?(ivOld(p,t)?UI.chip(_ivDayTxt(_ivDays(p.last,t)),'bad'):_ivDayTxt(_ivDays(p.last,t))):'—',p.last?_ivItems(p.n)+(p.n<IV_DUE.min?' '+UI.chip('جرد جزئي','warn'):''):'—',UI.chip(c[0],c[1])+' '+_ivD(x.s.due)];}));
  var L=_ivInMonth(IV.d.counts,'at');
  h+='<h3 class="mk-h">عمليات الجرد في الشهر</h3>'+_ivNav();
  if(!L.length)return h+UI.empty('chart','لا يوجد جرد مسجّل في هذا الشهر');
  return h+_ivTable(['المكان','التاريخ','المواد','فيها فرق','المنفّذ'],L.slice().sort(function(a,b){return a.at<b.at?1:-1;}).map(function(x){
    return [esc(x.place),_ivD(x.at),_ivItems(x.n),typeof x.diff==='number'?UI.chip(String(x.diff),x.diff?'bad':'ok'):'<i class="iv-na">غير متوفر</i>',x.by?esc(x.by):'<i class="iv-na">غير متوفر</i>'];}));
}
