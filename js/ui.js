// ══ مكوّنات الواجهة المشتركة ══
// كل صفحة تبني واجهتها من هذي القطع بدل ما تكرر الألوان والمقاسات داخل الكود.
// الألوان والمسافات كلها في design.css (.ui-*)، وتتبع الوضع الفاتح والداكن.
var UI=(function(){
  function attr(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');}
  function icon(name,size){return (window.rsIcon&&window.RS_ICONS&&RS_ICONS[name])?rsIcon(name,size||18):'';}
  // زر: variant = primary | soft | ok | danger | danger-soft | ghost
  function btn(o){
    var cls='ui-btn ui-btn-'+(o.variant||'primary')+(o.block?' ui-block':'')+(o.small?' ui-sm':'')+(o.grow?' ui-grow':'');
    return '<button type="button" class="'+cls+'"'+(o.id?' id="'+attr(o.id)+'"':'')+(o.onclick?' onclick="'+attr(o.onclick)+'"':'')+
      (o.disabled?' disabled':'')+(o.title?' title="'+attr(o.title)+'" aria-label="'+attr(o.title)+'"':'')+'>'+(o.icon?icon(o.icon,o.small?15:18):'')+(o.label?'<span>'+o.label+'</span>':'')+'</button>';
  }
  // شارة حالة: tone = neutral | ok | warn | bad | info
  function chip(text,tone){return '<span class="ui-chip ui-'+(tone||'neutral')+'">'+text+'</span>';}
  // ملاحظة ملوّنة داخل البطاقة
  function note(html,tone,ic){return '<div class="ui-note ui-'+(tone||'neutral')+'">'+(ic?icon(ic,15):'')+'<span>'+html+'</span></div>';}
  function empty(ic,text){return '<div class="empty-st ui-empty">'+icon(ic,34)+'<div>'+text+'</div></div>';}
  function stats(items){
    return '<div class="ui-stats" style="--n:'+items.length+'">'+items.map(function(s,i){
      return '<div class="ui-stat rs-in" style="--i:'+i+'"><b class="ui-'+(s.tone||'brand')+'-t">'+s.value+'</b><span>'+s.label+'</span></div>';}).join('')+'</div>';
  }
  // تبويبات: items = [[id, label]] ، handler = اسم دالة تستقبل id
  function tabs(items,active,handler){
    return '<div class="seg" role="tablist">'+items.map(function(t){
      return '<button role="tab" class="'+(t[0]===active?'on':'')+'" aria-selected="'+(t[0]===active)+'" onclick="'+handler+'(\''+t[0]+'\')">'+t[1]+'</button>';}).join('')+'</div>';
  }
  // شريط تنقّل بين الشهور
  function monthNav(label,handler){
    return '<div class="ui-month">'+btn({variant:'ghost',icon:'chev',onclick:handler+'(-1)',title:'الشهر السابق'}).replace('ui-btn ','ui-btn ui-flip ')+
      '<b>'+label+'</b>'+btn({variant:'ghost',icon:'chev',onclick:handler+'(1)',title:'الشهر التالي'})+'</div>';
  }
  // بطاقة عنصر في قائمة، مع حركة ظهور متتابعة
  function card(inner,o){o=o||{};return '<div class="ui-card rs-in'+(o.tone?' ui-card-'+o.tone:'')+'" style="--i:'+(o.i||0)+'">'+inner+'</div>';}
  function head(title,sub,right){return '<div class="ui-head"><div><b>'+title+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div>'+(right||'')+'</div>';}
  function meta(html,ic){return '<div class="ui-meta">'+(ic?icon(ic,14):'')+'<span>'+html+'</span></div>';}
  function row(inner){return '<div class="ui-actions">'+inner+'</div>';}
  return {attr:attr,icon:icon,btn:btn,chip:chip,note:note,empty:empty,stats:stats,tabs:tabs,monthNav:monthNav,card:card,head:head,meta:meta,row:row};
})();
// التاريخ في كل الشاشات: ميلادي وبأرقام 123 مهما كانت إعدادات الجوال. rsD('2026-12-30') = 30 ديسمبر 2026 (يرجع نصاً آمناً للعرض)
var RS_LOC='ar-SA-u-ca-gregory-nu-latn';
function rsD(s){
  s=s==null?'':String(s);var d=/^\d{4}-\d{2}-\d{2}$/.test(s)?new Date(s+'T00:00:00Z'):null;if(!d||isNaN(d))return esc(s);
  return new Intl.DateTimeFormat(typeof rsEn==='function'&&rsEn()?'en-GB':RS_LOC,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(d);
}
// أيقونة صغيرة داخل سطر نص (بدل الإيموجي)
function ic(name,size,solo){return '<span class="ic'+(solo?' ic-solo':'')+'">'+UI.icon(name,size||15)+'</span>';}
// تمييز العدد: arC(5,'يوم') = 5 أيام، arC(12,'يوم') = 12 يوماً. الثالث = 1 بعد حرف جر أو في موضع نصب (يومين).
// الترتيب: المفرد | المثنى المرفوع | المثنى المجرور | 3-10 | 11-99
var AR_N={
  'يوم':'يوم واحد|يومان|يومين|أيام|يوماً',
  'شخص':'شخص واحد|شخصان|شخصين|أشخاص|شخصاً',
  'ساعة':'ساعة واحدة|ساعتان|ساعتين|ساعات|ساعة',
  'دقيقة':'دقيقة واحدة|دقيقتان|دقيقتين|دقائق|دقيقة',
  'شهر':'شهر واحد|شهران|شهرين|أشهر|شهراً',
  'بند':'بند واحد|بندان|بندين|بنود|بنداً',
  'تغيير':'تغيير واحد|تغييران|تغييرين|تغييرات|تغييراً',
  'موظف':'موظف واحد|موظفان|موظفين|موظفين|موظفاً',
  'مهمة':'مهمة واحدة|مهمتان|مهمتين|مهام|مهمة',
  'فرع':'فرع واحد|فرعان|فرعين|فروع|فرعاً',
  'قسم':'قسم واحد|قسمان|قسمين|أقسام|قسماً',
  'كود':'كود واحد|كودان|كودين|أكواد|كوداً',
  'جهاز':'جهاز واحد|جهازان|جهازين|أجهزة|جهازاً',
  'صف':'صف واحد|صفان|صفين|صفوف|صفاً',
  'صورة':'صورة واحدة|صورتان|صورتين|صور|صورة',
  'خطوة':'خطوة واحدة|خطوتان|خطوتين|خطوات|خطوة',
  'قائمة':'قائمة واحدة|قائمتان|قائمتين|قوائم|قائمة',
  'جدولة':'جدولة واحدة|جدولتان|جدولتين|جدولات|جدولة',
  'تنبيه':'تنبيه واحد|تنبيهان|تنبيهين|تنبيهات|تنبيهاً',
  'زيارة':'زيارة واحدة|زيارتان|زيارتين|زيارات|زيارة',
  'تقييم':'تقييم واحد|تقييمان|تقييمين|تقييمات|تقييماً',
  'ملاحظة':'ملاحظة واحدة|ملاحظتان|ملاحظتين|ملاحظات|ملاحظة',
  'نقطة':'نقطة واحدة|نقطتان|نقطتين|نقاط|نقطة',
  'مادة':'مادة واحدة|مادتان|مادتين|مواد|مادة',
  'مرة':'مرة واحدة|مرتان|مرتين|مرات|مرة'
};
function arC(n,w,g){if(n==null||n===''||isNaN(n))return 'غير متوفر';n=Math.round(n*100)/100;var f=AR_N[w].split('|'),r=Math.abs(n)%100;
  if(n===1)return f[0];if(n===2)return f[g?2:1];
  return String(n).replace('-','−')+' '+(n%1?w:r>=3&&r<=10?f[3]:r>=11?f[4]:w);}
