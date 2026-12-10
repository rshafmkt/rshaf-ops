// ══ قوائم النظام اللي يديرها المدير من الإعدادات ← القوائم ══
// كل قائمة = عناصر {id, name, nameEn?, deleted?} محفوظة في appLists/main تحت مفتاحها.
// الحذف ما يمسح العنصر: يعلّمه deleted عشان البيانات القديمة اللي تشير له تبقى باسمها.
// قائمة جديدة = سطر واحد في LISTS، وبعدها listItems('المفتاح') في الشاشة اللي تستخدمها.
var LISTS={
  platforms:{title:'منصات التقرير اليومي',hint:'المنصات اللي يكتب المشرف ملاحظته عنها في التقرير اليومي.',
    defaults:['جاهز','هنقر','نينجا','كيتا','جوجل ماب','دلفركت','أوردر أونلاين'].map(function(n){return {id:n,name:n};})},
  leaveTypes:{title:'أنواع الإجازات',hint:'الأنواع اللي يختار منها الموظف في طلب الإجازة.',en:true,
    defaults:[{id:'annual',name:'سنوية',nameEn:'Annual'},{id:'sick',name:'مرضية',nameEn:'Sick'},{id:'emergency',name:'اضطرارية',nameEn:'Emergency'},{id:'unpaid',name:'بدون راتب',nameEn:'Unpaid'}]},
  licenses:{title:'تراخيص الفروع',hint:'التراخيص اللي يتسجّل تاريخ انتهائها لكل فرع ويطلع لها تنبيه قبل 30 يوم.',
    defaults:[{id:'commercial',name:'السجل التجاري'},{id:'municipal',name:'رخصة البلدية'},{id:'h24',name:'ترخيص 24 ساعة'},{id:'safety',name:'رخصة السلامة'},{id:'fireExt',name:'طفاية الحريق'}]},
  calKinds:{title:'أنواع التقويم',hint:'أنواع المناسبات في تقويم الشهر، ولكل نوع لونه.',en:true,color:true,
    defaults:[{id:'event',name:'فعالية تسوق',nameEn:'Shopping event',color:'#003B72'},{id:'offer',name:'عرض',nameEn:'Offer',color:'#D97706'}]}
};
var _lists={};
// لو القراءة فشلت نخلّي آخر نسخة محمّلة بدل ما نرجع للافتراضي
async function loadLists(){try{_lists=(await attDoc('appLists','main'))||{};}catch(e){}return _lists;}
function _listAll(key){var saved=_lists[key];return (Array.isArray(saved)&&saved.length?saved:LISTS[key].defaults).slice();}
// العناصر الحالية (بدون المحذوفة)، بترتيب المدير
function listItems(key){return _listAll(key).filter(function(x){return !x.deleted;});}
// للعرض القديم: الحالية + أي عنصر محذوف يرجّع له hasData(item) قيمة
function listItemsFor(key,hasData){return _listAll(key).filter(function(x){return !x.deleted||hasData(x);});}
function listName(key,id){var x=_listAll(key).find(function(i){return i.id===id;});return x?x.name:id;}
function listNameEn(key,id){var x=_listAll(key).find(function(i){return i.id===id;});return x?(x.nameEn||x.name):id;}

// ── محرّر عام: إضافة، تعديل اسم، ترتيب، حذف، استرجاع ──
var _le={key:'',gone:[]};
function _leNewId(){return 'i'+Date.now().toString(36)+Math.floor(Math.random()*99);}
function _leRow(x,isNew){
  var en=LISTS[_le.key].en;
  var col=LISTS[_le.key].color;
  return '<div class="le-row'+(en?' le-en':'')+(col?' le-col':'')+'" data-id="'+UI.attr(x.id||_leNewId())+'" data-new="'+(isNew?'1':'')+'">'+
    '<input class="m-0 finp le-n" value="'+UI.attr(x.name||'')+'" placeholder="الاسم"/>'+
    (en?'<input class="m-0 finp le-e" dir="ltr" value="'+UI.attr(x.nameEn||'')+'" placeholder="English"/>':'')+
    (col?'<input class="le-c" type="color" title="اللون" aria-label="اللون" value="'+(/^#[0-9a-fA-F]{6}$/.test(x.color||'')?x.color:'#003B72')+'"/>':'')+
    '<div class="le-act">'+UI.btn({icon:'chev',variant:'ghost',small:true,title:'فوق',onclick:'_leMove(this,-1)'}).replace('ui-btn ','ui-btn ui-up ')+
    UI.btn({icon:'chev',variant:'ghost',small:true,title:'تحت',onclick:'_leMove(this,1)'}).replace('ui-btn ','ui-btn ui-down ')+
    UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف',onclick:'_leDel(this)'})+'</div></div>';
}
function _leGoneHtml(){
  return _le.gone.map(function(x,i){return '<div class="inc-gone"><span>'+esc(x.name)+' · محذوف</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:'_leRestore('+i+')'})+'</div>';}).join('');
}
function openListEditor(key){
  var def=LISTS[key],all=_listAll(key);_le={key:key,gone:all.filter(function(x){return x.deleted;})};
  showM('<div class="shtitle">'+esc(def.title)+'</div><div class="ui-hint">'+esc(def.hint)+' العنصر المحذوف يختفي من النماذج الجديدة، والبيانات القديمة تبقى باسمه.</div>'+
    '<div id="le-rows">'+all.filter(function(x){return !x.deleted;}).map(function(x){return _leRow(x);}).join('')+'</div>'+
    UI.btn({label:'إضافة',icon:'plus',variant:'soft',block:true,onclick:'_leAdd()'})+'<div id="le-gone">'+_leGoneHtml()+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="le-save" onclick="saveListEditor()">حفظ</button></div>');
}
function _leAdd(){document.getElementById('le-rows').insertAdjacentHTML('beforeend',_leRow({},true));var i=document.querySelector('#le-rows .le-row:last-child .le-n');if(i)i.focus();}
function _leMove(btn,d){var r=btn.closest('.le-row'),o=d<0?r.previousElementSibling:r.nextElementSibling;if(!o)return;if(d<0)r.parentNode.insertBefore(r,o);else r.parentNode.insertBefore(o,r);}
function _leRead(r){var e=r.querySelector('.le-e'),x={id:r.dataset.id,name:r.querySelector('.le-n').value.trim()};if(e)x.nameEn=e.value.trim();var c=r.querySelector('.le-c');if(c)x.color=c.value;return x;}
function _leDel(btn){
  var r=btn.closest('.le-row'),x=_leRead(r);
  if(!r.dataset.new){if(!confirm('حذف «'+x.name+'»؟ ينطبق بعد «حفظ».'))return;x.deleted=true;_le.gone.push(x);document.getElementById('le-gone').innerHTML=_leGoneHtml();}
  r.remove();
}
function _leRestore(i){var x=_le.gone.splice(i,1)[0];delete x.deleted;document.getElementById('le-rows').insertAdjacentHTML('beforeend',_leRow(x));document.getElementById('le-gone').innerHTML=_leGoneHtml();}
async function saveListEditor(){
  var out=[],seen=Object.create(null),bad='';
  document.querySelectorAll('#le-rows .le-row').forEach(function(r){var x=_leRead(r);if(!x.name)bad='كل عنصر يحتاج اسم';else if(seen[x.name])bad='الاسم «'+x.name+'» مكرر';seen[x.name]=1;out.push(x);});
  if(!bad&&!out.length)bad='لازم عنصر واحد على الأقل';
  if(bad){alert(bad);return;}
  out=out.concat(_le.gone.map(function(x){return Object.assign({},x,{deleted:true});}));
  var b=document.getElementById('le-save');b.disabled=true;
  try{var patch={};patch[_le.key]=out;await fbUp('appLists','main',patch);_lists[_le.key]=out;closeM();if(window.renderSettings)renderSettings();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));b.disabled=false;}
}
// تبويب «القوائم» في الإعدادات
function _setListsHtml(){
  return '<div class="ui-hint">القوائم اللي تتغيّر مع الشغل. تضيف وتحذف وترتّب بدون تعديل في البرنامج.</div>'+
    Object.keys(LISTS).map(function(k,i){var n=listItems(k);
      return UI.card(UI.head(esc(LISTS[k].title),n.map(function(x){return esc(x.name);}).join('، '),UI.btn({label:'تعديل',icon:'edit',variant:'soft',small:true,onclick:"openListEditor('"+k+"')"})),{i:i});}).join('')+
    _setAmountsCard(8)+
    UI.card(UI.head('طرق الدفع','تتعدّل من «الدخل اليومي» ← الإعدادات',''),{i:9});
}
// منصات التقرير اليومي: مفتاح الحقل في التقرير المحفوظ
function pltKey(p){return 'plt_'+String(p.id).replace(/ /g,'_');}
function platList(report){return report?listItemsFor('platforms',function(p){return !!report[pltKey(p)];}):listItems('platforms');}

// ══ المبالغ والنِّسب: تتعدّل من الإعدادات ← القوائم ══
// محفوظة في appLists/main.amountsLog = [{from:'YYYY-MM', v:{...}}]. التعديل يسري من الشهر الحالي،
// والشهور السابقة تبقى على قيمها (عشان بونص شهر فات ما يتغيّر).
var AMOUNTS={
  bonusEmp:{d:4,label:'بونص الموظفين لكل 1000 ريال مبيعات',unit:'ريال',min:0,max:1000},
  bonusSup:{d:1,label:'بونص المشرف لكل 1000 ريال مبيعات',unit:'ريال',min:0,max:1000},
  bonusOps:{d:0.5,label:'بونص مدير التشغيل لكل 1000 ريال مبيعات',unit:'ريال',min:0,max:1000},
  noteDeduct:{d:10,label:'خصم كل ملاحظة على المشرف',unit:'ريال',min:0,max:10000},
  dailyPerWeek:{d:6,label:'التقارير اليومية المطلوبة في الأسبوع',unit:'تقرير',min:1,max:7,int:true},
  incTol:{d:1,label:'فرق الدخل اللي يطلع عليه تنبيه',unit:'ريال',min:0.01,max:1000},
  opsKeepDays:{d:14,label:'أيام حفظ ملفات المهام قبل الحذف',unit:'يوم',min:14,max:90,int:true}
};
function _ym(y,m){return y+'-'+String(m).padStart(2,'0');}
function _amtLog(){var a=_lists.amountsLog;return Array.isArray(a)?a.slice().sort(function(x,y){return String(x.from).localeCompare(String(y.from));}):[];}
// amt(key) = القيمة الحالية. amt(key,year,month) = القيمة اللي كانت سارية في ذاك الشهر.
function amt(key,year,month){
  var log=_amtLog(),ym=year?_ym(year,month):'9999-12',v;
  log.forEach(function(e){if(String(e.from)<=ym&&e.v&&typeof e.v[key]==='number'&&isFinite(e.v[key]))v=e.v[key];});
  return v===undefined?AMOUNTS[key].d:v;
}
function _amtNowYM(){var d=new Date();return _ym(d.getFullYear(),d.getMonth()+1);}
function _setAmountsCard(i){
  return UI.card(UI.head('المبالغ والنِّسب',Object.keys(AMOUNTS).map(function(k){return esc(AMOUNTS[k].label)+': '+amt(k);}).join(' · '),
    UI.btn({label:'تعديل',icon:'edit',variant:'soft',small:true,onclick:'openAmountsEditor()'})),{i:i});
}
function openAmountsEditor(){
  showM('<div class="shtitle">المبالغ والنِّسب</div><div class="ui-hint">التعديل يسري من الشهر الحالي. الشهور السابقة تبقى على قيمها.</div>'+
    Object.keys(AMOUNTS).map(function(k){var a=AMOUNTS[k];
      return '<label class="flbl">'+esc(a.label)+' ('+esc(a.unit)+')</label><input class="finp dir-ltr" id="am-'+k+'" type="number" inputmode="decimal" step="'+(a.int?1:'any')+'" min="'+a.min+'" max="'+a.max+'" value="'+amt(k)+'"/>';}).join('')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="am-save" onclick="saveAmounts()">حفظ</button></div>');
}
async function saveAmounts(){
  var v={},bad='';
  Object.keys(AMOUNTS).forEach(function(k){var a=AMOUNTS[k],raw=document.getElementById('am-'+k).value.trim(),n=Number(raw);
    if(raw===''||!isFinite(n)||n<a.min||n>a.max||(a.int&&n!==Math.round(n)))bad=bad||('«'+a.label+'» لازم يكون رقم'+(a.int?' صحيح':'')+' بين '+a.min+' و'+a.max);
    v[k]=n;});
  if(bad){alert(bad);return;}
  var now=_amtNowYM(),log=_amtLog().filter(function(e){return e.from!==now;});
  // أول تعديل: نثبّت القيم الأصلية للشهور السابقة صراحةً
  if(!log.length){var d0={};Object.keys(AMOUNTS).forEach(function(k){d0[k]=AMOUNTS[k].d;});log.push({from:'2000-01',v:d0});}
  log.push({from:now,v:v,at:new Date().toISOString()});
  var b=document.getElementById('am-save');b.disabled=true;
  try{await fbUp('appLists','main',{amountsLog:log});_lists.amountsLog=log;closeM();if(window.renderSettings)renderSettings();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));b.disabled=false;}
}
