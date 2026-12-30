// ══ الميزانية التسويقية (لكل براند، لكل شهر) ══
// budgets/{brandId}_{YYYY-MM} = {brand, month, items:[{id, name, kind ad|inf|other, platform, alloc, spent}], updatedAt, updatedBy}
//   - المستخدم يكتب البند والمخصص. المتبقي والإجماليات تنحسب في الشاشة وما تنحفظ.
//   - بنود الإعلانات (kind ad) صرفها ينقرا من imports/adspend_YYYY_MM (سكربت الربط من تبويب «الإنفاق الإعلاني»)، ما ينكتب يدوي.
//   - باقي البنود: «المصروف» يدوي. الفاضي يطلع «غير متوفر» مع مصدره، وما نحط صفر من عندنا.
// budgetLog/{id} = {budgetId, brand, month, item, field, before, after, by, byName, at} — سجل التعديلات، يزيد بس وما ينمسح.
// imports/budgetplan_YYYY_MM = المعتمد من تبويب «الميزانية» في ملف «الميزانية والإنفاق التسويقي» (للاستيراد بضغطة).
// الصلاحيات: المدير العام يعدّل. أي مستخدم عنده قسم «budget» يقرا بس.
var BUD_START='2026-12';
// من يناير 2027 الميزانية في «نظام إدارة الميزانية التسويقية» (مصدر واحد، والصرف يدخله تلقائي كل يوم). هنا يبقى ديسمبر 2026 بس.
var BUD_END='2026-12';
var BUD_NEW_URL='https://claude.ai/artifact/3ycGBjzvVL17Lfe9bFkXBJ';
var BUD_KINDS={ad:'منصة إعلانية',inf:'مؤثرون',other:'أخرى'};
var BUD_PLAT={meta:'ميتا',snap:'سناب',tiktok:'تيك توك',google:'قوقل أدز',x:'إكس'};
var BUD_SRC_AD='تبويب «الإنفاق الإعلاني» في شيت الميزانية التلقائية';
var _bud={el:null,brand:'',month:'',doc:null,spend:null,plan:null,busy:false};
if(window.RS_ICONS&&!RS_ICONS.budget)RS_ICONS.budget=RS_ICONS.coins;

function budCanEdit(){return curRole==='super';}
function _budMe(){return curRole==='super'?'super':(curUser&&curUser.id)||'';}
function _budMeName(){return curRole==='super'?'الإدارة':(curUser&&curUser.name)||'';}
function _budId(){return _bud.brand+'_'+_bud.month;}
function _budBrands(){return listItems('brands').filter(function(b){return b.id!=='all';});}
function _budBrandName(id){var b=_listAll('brands').find(function(x){return x.id===id;});return b?b.name:id;}
// توحيد الأسماء العربية عشان «آرميما» في الشيت تطابق «ارميما» أو «آرميما» في قائمة البراندات
function _budNorm(s){return String(s||'').replace(/[أإآا]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s‏‎.]/g,'').toLowerCase();}
function _budNum(v){
  if(v===null||v===undefined||v==='')return null;
  var s=String(v).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}).replace(/[٫]/g,'.').replace(/[,،\s]/g,'');
  var n=parseFloat(s);return isNaN(n)?null:Math.round(n*100)/100;
}
function budMoney(n){return n===null||n===undefined?'غير متوفر':(Math.round(n*100)/100).toLocaleString('en-US',{maximumFractionDigits:2});}
// تخمين المنصة من اسم البند (لبنود الإعلانات بس)
function budGuessPlat(name){
  var n=String(name||'').toLowerCase();
  if(/meta|insta|انستق|ميتا|فيس/.test(n))return 'meta';
  if(/snap|سناب/.test(n))return 'snap';
  if(/tik|تيك/.test(n))return 'tiktok';
  if(/google|قوقل|جوجل/.test(n))return 'google';
  if(/^x\b|x ads|إكس|اكس|تويتر|twitter/.test(n))return 'x';
  return '';
}
function _budYm(d){return d.toISOString().slice(0,7);}
function _budAddM(ym,n){var p=ym.split('-'),d=new Date(Date.UTC(+p[0],+p[1]-1+n,1));return _budYm(d);}
function _budMonthName(ym){var p=ym.split('-');var M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];return M[+p[1]-1]+' '+p[0];}
function _budImpKey(ym){var p=ym.split('-');return p[0]+'_'+p[1];}

// ── تحميل ──
async function budInit(el){
  _bud.el=el||document.getElementById('bud-body');
  await loadLists();
  var br=_budBrands();
  if(!_bud.brand||!br.some(function(b){return b.id===_bud.brand;}))_bud.brand=(br[0]||{}).id||'';
  if(!_bud.month){var cur=opsNow().date.slice(0,7);_bud.month=cur<BUD_START?BUD_START:cur>BUD_END?BUD_END:cur;}
  await budLoad();
}
async function budLoad(){
  _bud.el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    var r=await Promise.all([
      _bud.brand?attDoc('budgets',_budId()):Promise.resolve(null),
      attDoc('imports','adspend_'+_budImpKey(_bud.month)).catch(function(){return null;}),
      budCanEdit()?attDoc('imports','budgetplan_'+_budImpKey(_bud.month)).catch(function(){return null;}):Promise.resolve(null)
    ]);
    _bud.doc=r[0]||{id:_budId(),brand:_bud.brand,month:_bud.month,items:[]};
    if(!Array.isArray(_bud.doc.items))_bud.doc.items=[];
    _bud.spend=r[1];_bud.plan=r[2];
  }catch(e){_bud.el.innerHTML=UI.empty('alert','تعذّر التحميل'+(e&&e.status===403?' — لا توجد صلاحية على الميزانية':''));return;}
  budRender();
}
function budBrand(id){_bud.brand=id;budLoad();}
function budMonth(ym){_bud.month=ym;budLoad();}

// صرف المنصة من imports: مجموع الأيام للبراند + المنصة. null = ما فيه بيانات (غير متوفر)
function budPlatSpend(plat){
  var d=_bud.spend;if(!d||!Array.isArray(d.rows)||!plat)return null;
  var bn=_budNorm(_budBrandName(_bud.brand)),label=_budNorm(BUD_PLAT[plat]||'');
  var rows=d.rows.filter(function(x){return _budNorm(x.brand)===bn&&_budNorm(x.platform)===label;});
  if(!rows.length)return null;
  return {spend:rows.reduce(function(s,x){return s+(+x.spend||0);},0),days:rows.reduce(function(s,x){return s+(+x.days||0);},0),last:rows.map(function(x){return x.last||'';}).sort().pop()};
}
// صرف كل بند + سبب «غير متوفر»
function budSpentOf(it,seen){
  if(it.kind==='ad'){
    if(!it.platform)return {v:null,why:'يجب تحديد المنصة لقراءة صرفها'};
    if(seen[it.platform])return {v:null,why:'المنصة محسوبة مسبقاً في بند «'+seen[it.platform]+'»'};
    seen[it.platform]=it.name||'—';
    if(!_bud.spend)return {v:null,why:'المصدر: '+BUD_SRC_AD+' — لا توجد بيانات لهذا الشهر'};
    var s=budPlatSpend(it.platform);
    if(!s)return {v:null,why:'المصدر: '+BUD_SRC_AD+' — لا توجد صفوف لـ'+_budBrandName(_bud.brand)+' · '+BUD_PLAT[it.platform]};
    return {v:Math.round(s.spend*100)/100,why:'من المنصة · '+arC(s.days,'يوم')+' · آخر يوم '+(s.last||'—'),auto:true};
  }
  var v=_budNum(it.spent);
  return v===null?{v:null,why:'المصروف غير مسجل (يدوي)'}:{v:v,why:'يدوي'};
}

// ── العرض ──
var BUD_PCOL={meta:'#1877F2',snap:'#F7C600',tiktok:'#EE1D52',google:'#34A853',x:'#64748B'};
var BUD_KIND_IC={ad:'chart',inf:'star',other:'coins'};
function _budBrandColor(id){var b=_listAll('brands').find(function(x){return x.id===id;});return (b&&b.color)||'#003B72';}
// نسبة الأيام اللي مرّت من الشهر (للمقارنة مع نسبة الصرف). الشهر اللي فات = 100%، الجاي = 0
function _budPace(){
  var t=opsNow().date,ym=t.slice(0,7);
  if(_bud.month<ym)return {pct:100,day:0,days:0};
  if(_bud.month>ym)return {pct:0,day:0,days:0};
  var p=ym.split('-'),days=new Date(Date.UTC(+p[0],+p[1],0)).getUTCDate(),day=+t.slice(8,10);
  return {pct:Math.round(day/days*100),day:day,days:days};
}
function _budRing(pct,over){
  var r=46,c=2*Math.PI*r,v=Math.max(0,Math.min(pct,100));
  return '<svg class="bud-ring'+(over?' is-over':'')+'" viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="'+r+'"/>'+
    '<circle class="val" cx="60" cy="60" r="'+r+'" stroke-dasharray="'+c.toFixed(1)+'" stroke-dashoffset="'+c.toFixed(1)+'" data-off="'+(c*(1-v/100)).toFixed(1)+'"/></svg>';
}
function _budN(n,cls){return '<b class="bud-cnt '+(cls||'')+'" data-n="'+(n===null?'':n)+'">'+(n===null?'غير متوفر':'0')+'</b>';}
var BUD_LOGO={rshaf:'img/brands/rshaf.png',rmima:'img/brands/rmima.png',perk:'img/brands/perk.png'};
function budRender(){
  var ed=budCanEdit(),items=_bud.doc.items,h='';
  var br=_budBrands();
  if(!br.length){_bud.el.innerHTML=UI.empty('alert','قائمة البراندات فارغة (الإعدادات ← القوائم ← البراندات)');return;}
  var cur=opsNow().date.slice(0,7),last=BUD_END,ms=[];
  for(var m=BUD_START;m<=last;m=_budAddM(m,1))ms.push(m);
  if(ms.length>6)ms=ms.slice(-6);
  if(ms.indexOf(_bud.month)<0)ms.unshift(_bud.month);

  var seen={},rows=items.map(function(it,i){return {i:i,it:it,a:_budNum(it.alloc),sp:budSpentOf(it,seen)};});
  var tA=0,tS=0,miss=0;
  rows.forEach(function(r){tA+=r.a||0;if(r.sp.v===null)miss++;else tS+=r.sp.v;});
  tS=Math.round(tS*100)/100;
  var tR=Math.round((tA-tS)*100)/100,used=tA?Math.round(tS/tA*100):0,pace=_budPace();
  var left=pace.days?pace.days-pace.day+1:0;

  // تنبيه الانتقال: الشهور الجاية في النظام الجديد
  var moved='<a class="bud-moved" href="'+BUD_NEW_URL+'" target="_blank" rel="noopener">'+UI.icon('coins',16)+'<span>من يناير 2027 الميزانية والصرف في <b>«نظام إدارة الميزانية التسويقية»</b>. يبقى هنا ديسمبر 2026 فقط.</span></a>';
  // ── الهيدر: البراند + الشهر + الرقم الأساسي ──
  h+='<header class="bud-hd">';
  h+='<div class="bud-brands" role="tablist">'+br.map(function(b){
    var on=b.id===_bud.brand,lg=BUD_LOGO[b.id];
    return '<button type="button" role="tab" aria-selected="'+on+'" class="bud-bc'+(on?' on':'')+'" onclick="budBrand(\''+b.id+'\')" title="'+UI.attr(b.name)+'">'+
      (lg?'<img src="'+lg+'" alt="'+UI.attr(b.name)+'"/>':'<b>'+esc(b.name)+'</b>')+(on?'<i>'+UI.icon('check',12)+'</i>':'')+'</button>';}).join('')+'</div>';
  h+='<div class="bud-ms">'+ms.map(function(m){return '<button type="button" class="'+(m===_bud.month?'on':'')+'" onclick="budMonth(\''+m+'\')">'+_budMonthName(m)+'</button>';}).join('')+'</div>';
  if(items.length){
    h+='<div class="bud-big"><span>'+(tR<0?'تجاوز الميزانية':'المتبقي من ميزانية '+esc(_budBrandName(_bud.brand)))+'</span>'+
      '<b class="bud-cnt'+(tR<0?' is-bad':'')+'" data-n="'+Math.abs(tR)+'">0</b><small>ر.س من '+budMoney(tA)+'</small></div>';
    // شريط: المصروف مقابل الأيام اللي مرّت
    h+='<div class="bud-hbar"><div class="bud-hbar-t"><i class="'+(tS>tA?'is-bad':'')+'" style="--w:'+Math.min(used,100)+'%"></i>'+(pace.days?'<u style="--p:'+pace.pct+'%"><em>اليوم '+pace.day+'</em></u>':'')+'</div>'+
      '<div class="bud-hbar-l"><span>المصروف '+used+'%</span>'+(pace.days?'<span>مرّ من الشهر '+pace.pct+'%</span>':'')+'</div></div>';
    h+='<div class="bud-kp">'+
      '<div><span>المصروف</span>'+_budN(tS)+(miss?'<em>ناقص '+arC(miss,'بند')+'</em>':'')+'</div>';
    if(pace.days&&pace.day>0){
      var fc=Math.round(tS/pace.day*pace.days);
      h+='<div><span>نهاية الشهر بالمعدل نفسه</span>'+_budN(fc,fc>tA?'is-bad':'')+'<em>تقديري</em></div>'+
        '<div><span>المتاح في اليوم</span>'+(tR>0?_budN(Math.round(tR/left)):'<b>0</b>')+'<em>لباقي '+arC(left,'يوم',1)+'</em></div>';
    }else h+='<div><span>إجمالي الميزانية</span>'+_budN(tA)+'</div>';
    h+='</div>';
  }
  h+='</header>'+moved;

  if(!items.length){
    h+=UI.empty('coins','لا توجد بنود لـ'+esc(_budBrandName(_bud.brand))+' في '+_budMonthName(_bud.month));
  }
  // ── تنبيهات ──
  var al=[];
  rows.forEach(function(r){
    if(r.sp.v===null||!r.a)return;var pct=Math.round(r.sp.v/r.a*100);
    if(pct>100)al.push(['bad','«'+esc(r.it.name)+'» تجاوز المخصص بـ'+budMoney(Math.round((r.sp.v-r.a)*100)/100)+' ر.س']);
    else if(pace.days&&pct>=pace.pct+20)al.push(['warn','«'+esc(r.it.name)+'» صرف '+pct+'% ومضى من الشهر '+pace.pct+'%']);
  });
  if(miss)al.push(['na','بنود صرفها «غير متوفر»: '+miss+'. الأرقام أعلاه لا تشملها']);
  if(al.length)h+='<div class="bud-al">'+al.map(function(x,j){return '<div class="is-'+x[0]+'" style="--i:'+j+'">'+UI.icon(x[0]==='na'?'info':'alert',15)+'<span>'+x[1]+'</span></div>';}).join('')+'</div>';

  // ── البنود ──
  var k=1;
  ['ad','inf','other'].forEach(function(kind){
    var g=rows.filter(function(r){return (r.it.kind||'other')===kind;});if(!g.length)return;
    var gA=0,gS=0;g.forEach(function(r){gA+=r.a||0;if(r.sp.v!==null)gS+=r.sp.v;});
    h+='<section class="bud-sec"><div class="bud-sec-h"><b>'+(kind==='ad'?'إعلانات المنصات':kind==='inf'?'المؤثرون':'بنود أخرى')+'</b><span>'+budMoney(Math.round(gS*100)/100)+' / '+budMoney(gA)+'</span></div><div class="bud-cards">';
    g.forEach(function(r){
      var it=r.it,a=r.a,sp=r.sp,known=sp.v!==null&&a!==null&&a>0,pct=known?Math.round(sp.v/a*100):0;
      var rem=(a!==null&&sp.v!==null)?Math.round((a-sp.v)*100)/100:null;
      var tone=!known?'na':pct>100?'bad':(pace.days&&pct>=pace.pct+20)?'warn':'ok';
      var pc=it.kind==='ad'&&it.platform?BUD_PCOL[it.platform]:'var(--bc)';
      var ab=it.kind==='ad'&&it.platform?BUD_PLAT[it.platform]:(kind==='inf'?'مؤثرون':'أخرى');
      var tag=ed?'button type="button" onclick="budEdit('+r.i+')"':'div';
      h+='<'+tag+' class="bud-c is-'+tone+'" style="--i:'+(k++)+';--pc:'+pc+'">'+
        '<div class="bud-c-h"><span class="bud-dot"></span><div><b>'+esc(it.name||'—')+'</b><small>'+ab+(sp.auto?' · تلقائي':(sp.v!==null&&it.kind!=='ad'?' · يدوي':''))+'</small></div>'+
        (known?'<span class="bud-pct">'+pct+'%</span>':'')+'</div>'+
        '<div class="bud-c-v">'+(sp.v===null?'<b class="na">غير متوفر</b>':'<b>'+budMoney(sp.v)+'</b>')+'<span>من '+budMoney(a)+'</span></div>'+
        '<div class="bud-bar'+(known?'':' is-na')+'"><i style="--w:'+Math.min(pct,100)+'%"></i>'+(pace.days&&known?'<u style="--p:'+pace.pct+'%"></u>':'')+'</div>'+
        '<div class="bud-c-f">'+(rem===null?'<span class="why">'+esc(sp.why)+'</span>':(rem<0?'<span class="bad">زيادة '+budMoney(-rem)+'</span>':'<span>المتبقي '+budMoney(rem)+'</span>'))+'</div>'+
      '</'+(ed?'button':'div')+'>';
    });
    h+='</div></section>';
  });

  h+='<div class="bud-src">'+UI.icon('info',13)+'<span>صرف الإعلانات: '+BUD_SRC_AD+(_bud.spend&&_bud.spend.updatedAt?' · آخر سحب '+esc(String(_bud.spend.updatedAt).slice(0,16).replace('T',' ')):' · لم يصل لهذا الشهر بعد')+'. بقية البنود: المصروف يدوي.'+(ed?' يمكن تعديل أي بند بالضغط عليه.':'')+'</span></div>';
  var acts=ed?UI.btn({label:'بند جديد',icon:'plus',onclick:'budAdd()'})+UI.btn({label:'نسخ الشهر السابق',icon:'refresh',variant:'soft',onclick:'budCopyPrev()'})+
      (_bud.plan&&Array.isArray(_bud.plan.rows)?UI.btn({label:'استيراد المخصص من الملف',icon:'download',variant:'soft',onclick:'budImportPlan()'}):''):'';
  h+='<div class="bud-acts">'+acts+UI.btn({label:'سجل التعديلات',icon:'clock',variant:'ghost',onclick:'budLog()'})+'</div>';
  _bud.el.innerHTML='<div class="bud" style="--bc:'+UI.attr(_budBrandColor(_bud.brand))+'">'+h+'</div>';
  _budAnimate(_bud.el);
}
// حركة: العدّاد يطلع من صفر، والحلقة والشرايط تتعبّى
function _budAnimate(root){
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelectorAll('.bud-cnt').forEach(function(el){
    var raw=el.getAttribute('data-n');if(raw==='')return;var n=+raw,suf=el.getAttribute('data-suf')||'';
    var fmt=function(v){return suf?Math.round(v)+suf:budMoney(Math.round(v*100)/100);};
    if(reduce||!n){el.textContent=fmt(n);return;}
    var t0=null,d=650;function st(ts){if(!t0)t0=ts;var p=Math.min((ts-t0)/d,1),e=1-Math.pow(1-p,3);el.textContent=fmt(n*e);if(p<1)requestAnimationFrame(st);else el.textContent=fmt(n);}
    requestAnimationFrame(st);
  });
  requestAnimationFrame(function(){requestAnimationFrame(function(){
    root.querySelectorAll('.bud-ring .val').forEach(function(c){c.style.strokeDashoffset=c.getAttribute('data-off');});
    root.querySelectorAll('.bud-bar i,.bud-hbar-t i').forEach(function(i){i.classList.add('on');});
  });});
}
// تعديل بند: نافذة فيها كل خانات البند، والحفظ يسجّل كل تغيير في السجل
function budEdit(i){
  var it=_bud.doc.items[i];if(!it||!budCanEdit())return;
  var kOpts=Object.keys(BUD_KINDS).map(function(k){return '<option value="'+k+'"'+(it.kind===k?' selected':'')+'>'+BUD_KINDS[k]+'</option>';}).join('');
  var pOpts='<option value="">— المنصة —</option>'+Object.keys(BUD_PLAT).map(function(k){return '<option value="'+k+'"'+(it.platform===k?' selected':'')+'>'+BUD_PLAT[k]+'</option>';}).join('');
  var a=_budNum(it.alloc),sp=_budNum(it.spent);
  showM('<div class="shtitle">تعديل البند</div>'+
    '<label class="flbl">البند</label><input class="finp" id="be-name" value="'+UI.attr(it.name||'')+'"/>'+
    '<div class="d-grid cols-1fr-1fr gap-8"><div><label class="flbl">النوع</label><select class="finp" id="be-kind" onchange="document.getElementById(\'be-pw\').style.display=this.value===\'ad\'?\'\':\'none\';document.getElementById(\'be-sw\').style.display=this.value===\'ad\'?\'none\':\'\'">'+kOpts+'</select></div>'+
    '<div id="be-pw"'+(it.kind==='ad'?'':' style="display:none"')+'><label class="flbl">المنصة</label><select class="finp" id="be-plat">'+pOpts+'</select></div></div>'+
    '<div class="d-grid cols-1fr-1fr gap-8"><div><label class="flbl">المخصص (ر.س)</label><input class="finp" id="be-alloc" inputmode="decimal" value="'+UI.attr(a===null?'':a)+'"/></div>'+
    '<div id="be-sw"'+(it.kind==='ad'?' style="display:none"':'')+'><label class="flbl">المصروف (ر.س)</label><input class="finp" id="be-spent" inputmode="decimal" placeholder="غير متوفر" value="'+UI.attr(sp===null?'':sp)+'"/></div></div>'+
    (it.kind==='ad'?'<div class="fs-11 c-text-3 mt-6">يُقرأ صرف المنصة تلقائياً، ولا يُكتب هنا.</div>':'')+
    '<div class="fbrow"><button class="fcancel" onclick="budDel('+i+')">حذف البند</button><button class="fok" id="be-ok" onclick="budEditSave('+i+')">حفظ</button></div>');
}
async function budEditSave(i){
  var it=_bud.doc.items[i];if(!it)return;
  var v={name:document.getElementById('be-name').value.trim(),kind:document.getElementById('be-kind').value,
    platform:document.getElementById('be-plat').value,alloc:document.getElementById('be-alloc').value.trim(),spent:document.getElementById('be-spent').value.trim()};
  if(!v.name){alert('اسم البند مطلوب');return;}
  var na=_budNum(v.alloc),ns=_budNum(v.spent);
  if((v.alloc&&na===null)||(v.spent&&v.kind!=='ad'&&ns===null)){alert('يجب إدخال رقم فقط');return;}
  if((na!==null&&na<0)||(ns!==null&&ns<0)){alert('يجب أن يكون الرقم صفراً أو أكثر');return;}
  if(v.kind==='ad'&&!v.platform)v.platform=budGuessPlat(v.name);
  var nv={name:v.name,kind:v.kind,platform:v.kind==='ad'?v.platform:'',alloc:na,spent:v.kind==='ad'?null:ns},ch=[],label=function(f,x){return f==='kind'?BUD_KINDS[x]:f==='platform'?BUD_PLAT[x]:x;};
  ['name','kind','platform','alloc','spent'].forEach(function(f){
    var b=it[f]==null?'':String(f==='alloc'||f==='spent'?_budNum(it[f])===null?'':_budNum(it[f]):it[f]),a=nv[f]==null?'':String(nv[f]);
    if(f==='spent'&&v.kind==='ad')return;
    if(b!==a)ch.push({item:nv.name,field:BUD_FIELDS[f],before:label(f,it[f])==null?'':label(f,it[f]),after:label(f,nv[f])==null?'':label(f,nv[f])});
  });
  if(!ch.length){closeM();return;}
  var btn=document.getElementById('be-ok');btn.disabled=true;btn.textContent='جارٍ...';
  Object.keys(nv).forEach(function(f){it[f]=nv[f];});
  var ok=await _budSave(ch);closeM();if(ok)budRender();
}
// ── الحفظ (كل تعديل يتحفظ على طول ويتسجّل) ──
function _budClean(items){return items.map(function(it){var o={id:it.id,name:String(it.name||''),kind:it.kind||'other',platform:it.kind==='ad'?(it.platform||''):'',alloc:_budNum(it.alloc)};if(it.kind!=='ad')o.spent=_budNum(it.spent);return o;});}
async function _budSave(changes){
  if(!budCanEdit()||_bud.busy)return false;
  _bud.busy=true;
  var t=new Date().toISOString();
  try{
    await fbUp('budgets',_budId(),{brand:_bud.brand,month:_bud.month,items:_budClean(_bud.doc.items),updatedAt:t,updatedBy:_budMeName()});
    for(var i=0;i<changes.length;i++){var c=changes[i];
      await fbAdd('budgetLog',{budgetId:_budId(),brand:_bud.brand,month:_bud.month,item:c.item||'',field:c.field,before:c.before==null?'':String(c.before),after:c.after==null?'':String(c.after),by:_budMe(),byName:_budMeName(),at:t});}
    fbToast('تم الحفظ');return true;
  }catch(e){alert('لم يُحفظ: '+(e.message||''));budLoad();return false;}
  finally{_bud.busy=false;}
}
var BUD_FIELDS={name:'البند',kind:'النوع',platform:'المنصة',alloc:'المخصص',spent:'المصروف'};
async function budSet(i,field,val){
  var it=_bud.doc.items[i];if(!it)return;
  var before=it[field],after=val;
  if(field==='alloc'||field==='spent'){
    after=_budNum(val);
    if(val!==''&&after===null){alert('يجب إدخال رقم فقط');budRender();return;}
    if(after!==null&&after<0){alert('يجب أن يكون الرقم صفراً أو أكثر');budRender();return;}
  }else after=String(val||'').trim();
  if(String(before==null?'':before)===String(after==null?'':after))return;
  if(field==='name'&&!after){alert('اسم البند مطلوب');budRender();return;}
  it[field]=after;
  var ch=[{item:it.name,field:BUD_FIELDS[field]||field,before:field==='kind'?BUD_KINDS[before]:field==='platform'?BUD_PLAT[before]:before,after:field==='kind'?BUD_KINDS[after]:field==='platform'?BUD_PLAT[after]:after}];
  if(field==='kind'&&after==='ad'&&!it.platform)it.platform=budGuessPlat(it.name);
  await _budSave(ch);budRender();
}
function _budNewId(){return 'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);}
async function budAdd(){
  var name=prompt('اسم البند','');if(name===null)return;name=name.trim();if(!name)return;
  var plat=budGuessPlat(name);
  _bud.doc.items.push({id:_budNewId(),name:name,kind:plat?'ad':'other',platform:plat,alloc:null,spent:null});
  await _budSave([{item:name,field:'إضافة بند',before:'',after:name}]);budRender();
}
async function budDel(i){
  var it=_bud.doc.items[i];if(!it)return;
  if(!confirm('حذف بند «'+it.name+'» من '+_budMonthName(_bud.month)+'؟'))return;
  _bud.doc.items.splice(i,1);closeM();
  await _budSave([{item:it.name,field:'حذف بند',before:'المخصص '+budMoney(_budNum(it.alloc)),after:''}]);budRender();
}
async function budCopyPrev(){
  var prev=_budAddM(_bud.month,-1),src=null;
  try{src=await attDoc('budgets',_bud.brand+'_'+prev);}catch(e){}
  if(!src||!(src.items||[]).length){alert('لا توجد ميزانية لـ'+_budBrandName(_bud.brand)+' في '+_budMonthName(prev));return;}
  if(_bud.doc.items.length&&!confirm('هذا الشهر فيه '+arC(_bud.doc.items.length,'بند')+'. استبدالها ببنود '+_budMonthName(prev)+'؟ (المصروف اليدوي لا ينتقل)'))return;
  _bud.doc.items=src.items.map(function(x){return {id:_budNewId(),name:x.name,kind:x.kind||'other',platform:x.platform||'',alloc:_budNum(x.alloc),spent:null};});
  await _budSave([{item:'',field:'نسخ من '+_budMonthName(prev),before:'',after:arC(_bud.doc.items.length,'بند')}]);budRender();
}
// المعتمد من تبويب «الميزانية» (ملف «الميزانية والإنفاق التسويقي») — براند الصفحة بس
async function budImportPlan(){
  var bn=_budNorm(_budBrandName(_bud.brand));
  var rows=(_bud.plan.rows||[]).filter(function(r){return _budNorm(r.brand)===bn;});
  if(!rows.length){alert('لا توجد في الملف بنود لـ'+_budBrandName(_bud.brand)+' في '+_budMonthName(_bud.month));return;}
  if(_bud.doc.items.length&&!confirm('هذا الشهر فيه '+arC(_bud.doc.items.length,'بند')+'. استبدالها بـ'+arC(rows.length,'بند',1)+' من الملف؟'))return;
  _bud.doc.items=rows.map(function(r){
    var k=/منص|اعلان|إعلان/.test(r.kind||'')?'ad':/مؤثر|معلن/.test(r.kind||'')?'inf':'other';
    return {id:_budNewId(),name:String(r.item||''),kind:k,platform:k==='ad'?budGuessPlat(r.item):'',alloc:_budNum(r.alloc),spent:null};
  });
  await _budSave([{item:'',field:'استيراد من ملف الميزانية',before:'',after:arC(rows.length,'بند')}]);budRender();
}
async function budLog(){
  showM('<div class="shtitle">سجل التعديلات</div><div class="load-st">جارٍ التحميل...</div>');
  var L=[];
  try{L=await opsQuery('budgetLog',[['budgetId','EQUAL',_budId()]]);}catch(e){showM('<div class="shtitle">سجل التعديلات</div>'+UI.empty('alert','تعذّر التحميل')+'<div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>');return;}
  L.sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});
  var h='<div class="shtitle">سجل التعديلات · '+esc(_budBrandName(_bud.brand))+' · '+_budMonthName(_bud.month)+'</div>';
  h+=L.length?L.map(function(l){return '<div class="bud-log"><div class="fs-11 c-text-3">'+esc((l.at||'').slice(0,16).replace('T',' '))+' · '+esc(l.byName||'')+'</div><div class="fs-12"><b>'+esc(l.field||'')+'</b>'+(l.item?' · '+esc(l.item):'')+
    (l.before!==''||l.after!==''?' : <span class="c-text-3">'+esc(l.before===''?'—':l.before)+'</span> ← <b>'+esc(l.after===''?'—':l.after)+'</b>':'')+'</div></div>';}).join('')
    :'<div class="fs-12 c-text-3">لا توجد تعديلات بعد</div>';
  h+='<div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
