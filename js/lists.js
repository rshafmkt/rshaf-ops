// ══ قوائم النظام اللي يديرها المدير من الإعدادات ← القوائم ══
// كل قائمة = عناصر {id, name, nameEn?, deleted?} محفوظة في appLists/main تحت مفتاحها.
// الحذف ما يمسح العنصر: يعلّمه deleted عشان البيانات القديمة اللي تشير له تبقى باسمها.
// قائمة جديدة = سطر واحد في LISTS، وبعدها listItems('المفتاح') في الشاشة اللي تستخدمها.
var LISTS={
  platforms:{title:'منصات التقرير اليومي',hint:'المنصات التي يكتب المشرف ملاحظته عنها في التقرير اليومي. «إجباري» للحقول المطلوبة.',
    extra:[{k:'req',type:'check',label:'إجباري',def:true}],
    defaults:['جاهز','هنقر','نينجا','كيتا','جوجل ماب','دلفركت','أوردر أونلاين'].map(function(n){return {id:n,name:n};})},
  leaveTypes:{title:'أنواع الإجازات',hint:'أنواع الإجازات المتاحة في طلب الموظف. «الرصيد السنوي» بالأيام (فارغ = بدون رصيد).',en:true,
    extra:[{k:'bal',type:'num',label:'الرصيد السنوي (يوم)'}],
    defaults:[{id:'annual',name:'سنوية',nameEn:'Annual'},{id:'sick',name:'مرضية',nameEn:'Sick'},{id:'emergency',name:'اضطرارية',nameEn:'Emergency'},{id:'unpaid',name:'بدون راتب',nameEn:'Unpaid'}]},
  licenses:{title:'تراخيص الفروع',hint:'التراخيص المسجّل تاريخ انتهائها لكل فرع، ويظهر لها تنبيه قبل 30 يوماً.',
    defaults:[{id:'commercial',name:'السجل التجاري'},{id:'municipal',name:'رخصة البلدية'},{id:'h24',name:'ترخيص 24 ساعة'},{id:'safety',name:'رخصة السلامة'},{id:'fireExt',name:'طفاية الحريق'}]},
  userTypes:{title:'أنواع المستخدمين',hint:'الأقسام والأدوار المتاحة عند إضافة مستخدم (محاسب، تسويق، موارد بشرية...)، ولكل نوع أقسامه الافتراضية.',custom:true,
    defaults:[{id:'branch',name:'مشرف فروع',kind:'branch',mods:[]},{id:'branch_oversight',name:'مشرف فروع + مدير تشغيل',kind:'branch_oversight',mods:[]},{id:'quality',name:'مدير جودة',kind:'quality',mods:[]}]},
  brands:{title:'البراندات',hint:'البراندات المستخدمة في مهام الفريق وفعاليات التقويم وشكاوى العملاء، ولكل براند لونه.',color:true,
    defaults:[{id:'rshaf',name:'رشف',color:'#003B72'},{id:'rmima',name:'آرميما',color:'#B4536B'},{id:'perk',name:'بيرك',color:'#0F766E'},{id:'all',name:'عام',color:'#64748B'}]},
  jobTitles:{title:'المسميات الوظيفية',hint:'يختار كل موظف مسماه من هذه القائمة. تعديل المسمى ينطبق على كل موظفيه. «الوصف» سطر مختصر، و«رابط الوصف الوظيفي» رابط الملف في درايف.',
    extra:[{k:'group',type:'select',label:'المجموعة',opts:['الفروع','المعمل','الإشراف والتشغيل','الإدارة']},{k:'desc',type:'text',label:'الوصف'},{k:'file',type:'text',label:'رابط الوصف الوظيفي'}],defaults:[]},
  inventoryItems:{title:'مواد المخزون (للمشتريات)',hint:'المواد الظاهرة في طلب الشراء. تُعبأ يدوياً حتى ربط مخزون فودكس، ثم تُسحب تلقائياً.',
    extra:[{k:'unit',type:'text',label:'الوحدة'},{k:'sku',type:'text',label:'SKU'},{k:'category',type:'text',label:'التصنيف'},{k:'cost',type:'num',label:'تكلفة الوحدة (ر.س)'}],defaults:[]},
  equipmentTypes:{title:'أنواع المعدات',hint:'أنواع أجهزة الفروع. «العمر الافتراضي» بالسنوات للإهلاك، و«الصيانة الوقائية كل» بالأيام (فارغ = بدون صيانة وقائية). القيمة الفارغة تظهر بعبارة «غير متوفر».',
    extra:[{k:'lifeYears',type:'num',label:'العمر الافتراضي (سنة)'},{k:'everyDays',type:'num',label:'الصيانة الوقائية كل (يوم)'}],
    defaults:['ماكينة قهوة','مطحنة','ثلاجة','فريزر','فرن','جهاز كاشير','مكيّف'].map(function(n){return {id:n,name:n};})},
  deliveryPlatforms:{title:'منصات التوصيل',hint:'المنصات المتاحة في «إثبات طلب توصيل» من شاشة الفرع.',en:true,
    defaults:[{id:'keeta',name:'كيتا',nameEn:'Keeta'},{id:'ninja',name:'نينجا',nameEn:'Ninja'},{id:'jahez',name:'جاهز',nameEn:'Jahez'},{id:'hunger',name:'هنقرستيشن',nameEn:'HungerStation'}]},
  wasteReasons:{title:'أسباب المنتهي والتالف',hint:'الأسباب المتاحة عند رفع منتج منتهٍ أو تالف.',en:true,
    defaults:[{id:'expired',name:'منتهي الصلاحية',nameEn:'Expired'},{id:'damaged',name:'تالف',nameEn:'Damaged'},{id:'spoiled',name:'فاسد / تغيّر طعمه',nameEn:'Spoiled'},{id:'dropped',name:'سقط / انكسر',nameEn:'Dropped / broken'},{id:'other',name:'أخرى',nameEn:'Other'}]},
  complaintTypes:{title:'أنواع الشكاوى',hint:'أنواع شكاوى العملاء المتاحة عند تسجيل شكوى.',
    defaults:[{id:'product',name:'جودة المنتج'},{id:'service',name:'الخدمة والتعامل'},{id:'delay',name:'تأخير الطلب'},{id:'wrong',name:'طلب ناقص أو خاطئ'},{id:'clean',name:'النظافة'},{id:'price',name:'السعر أو الدفع'},{id:'other',name:'أخرى'}]},
  labProducts:{title:'منتجات المعمل',hint:'المنتجات المتاحة للفروع في يوم طلب الحلويات. «الوحدة» مثل: حبة، علبة، صينية.',en:true,
    extra:[{k:'unit',type:'text',label:'الوحدة'}],defaults:[]},
  profileFields:{title:'بيانات الموظف الشخصية',hint:'الحقول المطلوبة من الموظف مرة واحدة قبل أول حضور. تظهر له ولمديره المباشر والرئيس التنفيذي فقط.',en:true,
    extra:[{k:'kind',type:'select',label:'نوع الحقل',opts:['نص','هوية أو جواز','جوال','تاريخ']},{k:'req',type:'check',label:'إجباري',def:true}],
    defaults:[{id:'fullName',name:'الاسم الكامل',nameEn:'Full name',kind:'نص',req:true},{id:'nation',name:'الجنسية',nameEn:'Nationality',kind:'نص',req:true},{id:'natId',name:'رقم الهوية أو جواز السفر',nameEn:'National ID or passport number',kind:'هوية أو جواز',req:true},{id:'address',name:'مكان الإقامة',nameEn:'Place of residence',kind:'نص',req:true},{id:'mobile',name:'رقم الجوال',nameEn:'Mobile number',kind:'جوال',req:true}]},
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
  return '<div class="le-row'+(en?' le-en':'')+(col?' le-col':'')+(LISTS[_le.key].extra?' le-has-x':'')+'" data-id="'+UI.attr(x.id||_leNewId())+'" data-new="'+(isNew?'1':'')+'">'+
    '<input class="m-0 finp le-n" value="'+UI.attr(x.name||'')+'" placeholder="الاسم"/>'+
    (en?'<input class="m-0 finp le-e" dir="ltr" value="'+UI.attr(x.nameEn||'')+'" placeholder="English"/>':'')+
    (col?'<input class="le-c" type="color" title="اللون" aria-label="اللون" value="'+(/^#[0-9a-fA-F]{6}$/.test(x.color||'')?x.color:'#003B72')+'"/>':'')+
    _leExtraHtml(x)+
    '<div class="le-act">'+UI.btn({icon:'chev',variant:'ghost',small:true,title:'فوق',onclick:'_leMove(this,-1)'}).replace('ui-btn ','ui-btn ui-up ')+
    UI.btn({icon:'chev',variant:'ghost',small:true,title:'تحت',onclick:'_leMove(this,1)'}).replace('ui-btn ','ui-btn ui-down ')+
    UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف',onclick:'_leDel(this)'})+'</div></div>';
}
// حقول إضافية لبعض القوائم (إجباري للمنصات، الرصيد السنوي للإجازات)
function _leExtraHtml(x){
  return (LISTS[_le.key].extra||[]).map(function(f){var v=x[f.k];if(v===undefined)v=f.def;
    if(f.type==='check')return '<label class="le-x d-flex ai-center gap-6 fs-12 fw-600"><input type="checkbox" class="le-x-'+f.k+'"'+(v!==false?' checked':'')+'/>'+esc(f.label)+'</label>';
    if(f.type==='select')return '<label class="le-x d-flex ai-center gap-6 fs-12">'+esc(f.label)+'<select class="m-0 finp le-x-'+f.k+'">'+f.opts.map(function(o){return '<option'+(o===v?' selected':'')+'>'+esc(o)+'</option>';}).join('')+'</select></label>';
    if(f.type==='text')return '<label class="le-x d-flex ai-center gap-6 fs-12">'+esc(f.label)+'<input class="m-0 finp w-80 le-x-'+f.k+'" value="'+(v==null?'':UI.attr(v))+'"/></label>';
    return '<label class="le-x d-flex ai-center gap-6 fs-12">'+esc(f.label)+'<input type="number" min="0" step="any" class="m-0 finp w-80 le-x-'+f.k+'" value="'+(v==null||v===''?'':UI.attr(v))+'"/></label>';}).join('');
}
function _leGoneHtml(){
  return _le.gone.map(function(x,i){return '<div class="inc-gone"><span>'+esc(x.name)+' · محذوف</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:'_leRestore('+i+')'})+'</div>';}).join('');
}
function openListEditor(key){
  var def=LISTS[key],all=_listAll(key);_le={key:key,gone:all.filter(function(x){return x.deleted;})};
  showM('<div class="shtitle">'+esc(def.title)+'</div><div class="ui-hint">'+esc(def.hint)+' العنصر المحذوف يختفي من النماذج الجديدة، والبيانات القديمة تبقى باسمه.</div>'+
    '<div id="le-rows">'+all.filter(function(x){return !x.deleted;}).map(function(x){return _leRow(x);}).join('')+'</div>'+
    UI.btn({label:'إضافة',icon:'plus',variant:'soft',block:true,onclick:'_leAdd()'})+
    (key==='inventoryItems'?'<label class="flbl mt-10">استيراد من فودكس: يُصدَّر تقرير «حركة المخزون» (Excel أو CSV) ويُرفع هنا</label><input type="file" class="finp" accept=".xlsx,.xls,.csv" onchange="invImport(this)"/><div id="inv-imp" class="fs-11 c-text-3"></div>':'')+
    '<div id="le-gone">'+_leGoneHtml()+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="le-save" onclick="saveListEditor()">حفظ</button></div>');
}
function _leAdd(){document.getElementById('le-rows').insertAdjacentHTML('beforeend',_leRow({},true));var i=document.querySelector('#le-rows .le-row:last-child .le-n');if(i)i.focus();}
function _leMove(btn,d){var r=btn.closest('.le-row'),o=d<0?r.previousElementSibling:r.nextElementSibling;if(!o)return;if(d<0)r.parentNode.insertBefore(r,o);else r.parentNode.insertBefore(o,r);}
function _leRead(r){var e=r.querySelector('.le-e'),x={id:r.dataset.id,name:r.querySelector('.le-n').value.trim()};if(e)x.nameEn=e.value.trim();var c=r.querySelector('.le-c');if(c)x.color=c.value;
  (LISTS[_le.key].extra||[]).forEach(function(f){var i=r.querySelector('.le-x-'+f.k);if(!i)return;if(f.type==='check')x[f.k]=i.checked;else if(f.type==='text'||f.type==='select')x[f.k]=i.value.trim();else{var n=parseFloat(i.value);x[f.k]=isNaN(n)?null:n;}});return x;}
function _leDel(btn){
  var r=btn.closest('.le-row'),x=_leRead(r);
  if(!r.dataset.new){if(!confirm('حذف «'+x.name+'»؟ ينطبق بعد «حفظ».'))return;x.deleted=true;_le.gone.push(x);document.getElementById('le-gone').innerHTML=_leGoneHtml();}
  r.remove();
}
function _leRestore(i){var x=_le.gone.splice(i,1)[0];delete x.deleted;document.getElementById('le-rows').insertAdjacentHTML('beforeend',_leRow(x));document.getElementById('le-gone').innerHTML=_leGoneHtml();}
async function saveListEditor(){
  var out=[],seen=Object.create(null),bad='';
  document.querySelectorAll('#le-rows .le-row').forEach(function(r){var x=_leRead(r);if(!x.name)bad='اسم كل عنصر مطلوب';else if(seen[x.name])bad='الاسم «'+x.name+'» مكرر';seen[x.name]=1;out.push(x);});
  if(!bad&&!out.length)bad='المطلوب عنصر واحد على الأقل';
  if(bad){alert(bad);return;}
  out=out.concat(_le.gone.map(function(x){return Object.assign({},x,{deleted:true});}));
  var b=document.getElementById('le-save');b.disabled=true;
  var before=_listAll(_le.key);if(_le.key==='inventoryItems')invCostKeep(before,out);
  try{var patch={};patch[_le.key]=out;await fbUp('appLists','main',patch);_lists[_le.key]=out;
    if(_le.key==='jobTitles')await jtRenamed(before,out);
    closeM();if(window.renderSettings)renderSettings();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));b.disabled=false;}
}
// تبويب «القوائم» في الإعدادات
function _setListsHtml(){
  return '<div class="ui-hint">القوائم المتغيّرة مع العمل. الإضافة والحذف والترتيب بدون تعديل في البرنامج.</div>'+
    Object.keys(LISTS).filter(function(k){return k!=='jobTitles';}).map(function(k,i){var n=listItems(k);
      return UI.card(UI.head(esc(LISTS[k].title),n.map(function(x){return esc(x.name);}).join('، '),UI.btn({label:'تعديل',icon:'edit',variant:'soft',small:true,onclick:LISTS[k].custom?"openUserTypeEditor()":"openListEditor('"+k+"')"})),{i:i});}).join('')+
    _setJobTitlesCard(7)+_setAmountsCard(8)+
    UI.card(UI.head('طرق الدفع','تُعدّل من «الدخل اليومي» ← الإعدادات',''),{i:9});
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
  incTol:{d:1,label:'فرق الدخل الموجب للتنبيه',unit:'ريال',min:0.01,max:1000},
  opsKeepDays:{d:14,label:'أيام حفظ ملفات المهام قبل الحذف',unit:'يوم',min:14,max:90,int:true},
  escGraceH:{d:24,label:'مدة السماح بعد موعد المهمة أو الطلب قبل التصعيد لمدير المسؤول',unit:'ساعة',min:0,max:720,int:true},
  corrDays:{d:1,label:'مهلة مهمة الإجراء التصحيحي من تقييم الفرع',unit:'يوم',min:1,max:30,int:true},
  circRemindDays:{d:2,label:'تذكير من لم يقرأ التعميم بعد',unit:'يوم',min:1,max:30,int:true}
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
    if(raw===''||!isFinite(n)||n<a.min||n>a.max||(a.int&&n!==Math.round(n)))bad=bad||('«'+a.label+'» يجب أن يكون رقماً'+(a.int?' صحيحاً':'')+' بين '+a.min+' و'+a.max);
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

// ══ أنواع المستخدمين ══
// كل نوع: {id, name, kind, mods}. kind يحدد سلوك الشاشات:
//   branch / branch_oversight = مشرف فروع (زيارات، تقرير يومي، بونص...)، quality = مدير جودة،
//   admin = قسم إداري (محاسب، تسويق، موارد بشرية...): يشوف أقسامه المختارة بس، وما يدخل في البونص ولا تقييم المشرفين.
// mods = الأقسام اللي تتعلّم لحالها لما يختار المدير النوع (ويقدر يعدّلها لكل شخص).
var USER_KINDS={branch:'مشرف فروع',branch_oversight:'مشرف فروع + مدير تشغيل',quality:'مدير جودة',admin:'قسم إداري'};
function userTypes(){return listItems('userTypes');}
// نوع المستخدم: المحفوظ في بطاقته، وإلا حسب نوع الإشراف القديم
function userTypeOf(e){
  var all=_listAll('userTypes'),id=e&&e.userType;
  return (id&&all.find(function(x){return x.id===id;}))||all.find(function(x){return x.id===supType(e);})||{id:supType(e),name:USER_KINDS[supType(e)]||supType(e),kind:supType(e),mods:[]};
}
function userTypeName(e){return userTypeOf(e).name;}
function isAdminKind(e){return supType(e)==='admin';}
// المشرفين اللي لهم فروع (بدون الأقسام الإدارية): للبونص والزيارات والتقييم الشهري
function supEmps(){return emps.filter(function(e){return !isAdminKind(e);});}
// خيارات القائمة المنسدلة (مع النوع الحالي لو انحذف)
function userTypeOptions(e){
  var cur=e?userTypeOf(e):null,list=userTypes();
  if(cur&&!list.some(function(x){return x.id===cur.id;}))list=list.concat([cur]);
  return list.map(function(x){var k=USER_KINDS[x.kind];return '<option value="'+UI.attr(x.id)+'"'+(cur&&x.id===cur.id?' selected':'')+'>'+esc(x.name+(k&&x.kind!=='admin'&&k!==x.name?' ('+k+')':''))+'</option>';}).join('');
}
// أقسام بياناتها لمشرفي الفروع والجودة: لو تحددت لقسم إداري تطلع أيقونتها وما تفتح، فنذكرها عند الاختيار
function fieldModsHint(){return 'تعمل زيارات الفروع والتقارير اليومية والتقييمات والتقييم الشهري والسكن والتفاعل مع الواتساب ومشاكل الموظفين وهدف المبيعات والبونص لمشرفي الفروع والجودة فقط، ولا تفتح لموظفي الأقسام الإدارية. ويُستثنى قسم التسويق في «تقييمات الفروع» و«هدف المبيعات»، للاطلاع فقط.';}
function _utModsPick(){return MODS.filter(function(m){return !m.always&&!m.adminOnly;});}
var _ut={gone:[]};
function _utRow(x,isNew){
  x=x||{};var mods=x.mods||[];
  var kinds=Object.keys(USER_KINDS).map(function(k){return '<option value="'+k+'"'+((x.kind||'admin')===k?' selected':'')+'>'+USER_KINDS[k]+'</option>';}).join('');
  return '<div class="ut-row" data-id="'+UI.attr(x.id||_leNewId())+'" data-new="'+(isNew?'1':'')+'">'+
    '<div class="ut-top"><input class="m-0 finp ut-n" value="'+UI.attr(x.name||'')+'" placeholder="مثال: محاسب"/>'+
    '<select class="m-0 finp ut-k" aria-label="نوعه">'+kinds+'</select>'+
    '<div class="le-act">'+UI.btn({icon:'chev',variant:'ghost',small:true,title:'فوق',onclick:'_utMove(this,-1)'}).replace('ui-btn ','ui-btn ui-up ')+
    UI.btn({icon:'chev',variant:'ghost',small:true,title:'تحت',onclick:'_utMove(this,1)'}).replace('ui-btn ','ui-btn ui-down ')+
    UI.btn({icon:'trash',variant:'danger-soft',small:true,title:'حذف',onclick:'_utDel(this)'})+'</div></div>'+
    '<div class="ut-mods">'+_utModsPick().map(function(m){return '<label class="ut-m"><input type="checkbox" value="'+m.id+'"'+(mods.indexOf(m.id)!==-1?' checked':'')+'/> '+esc(m.n)+'</label>';}).join('')+'</div></div>';
}
function _utMove(btn,d){var r=btn.closest('.ut-row'),o=d<0?r.previousElementSibling:r.nextElementSibling;if(!o)return;if(d<0)r.parentNode.insertBefore(r,o);else r.parentNode.insertBefore(o,r);}
function _utGoneHtml(){return _ut.gone.map(function(x,i){return '<div class="inc-gone"><span>'+esc(x.name)+' · محذوف</span>'+UI.btn({label:'استرجاع',icon:'refresh',variant:'ghost',small:true,onclick:'_utRestore('+i+')'})+'</div>';}).join('');}
function openUserTypeEditor(){
  var all=_listAll('userTypes');_ut={gone:all.filter(function(x){return x.deleted;})};
  showM('<div class="shtitle">أنواع المستخدمين</div><div class="ui-hint">لكل نوع: اسمه، وطريقة عمله (مشرف فروع، مدير جودة، أو قسم إداري)، وأقسامه التلقائية في «إضافة مستخدم». يمكن تعديل أقسام كل شخص لاحقاً، وحذف النوع لا يغيّر مستخدميه. '+fieldModsHint()+'</div>'+
    '<div id="ut-rows">'+all.filter(function(x){return !x.deleted;}).map(function(x){return _utRow(x);}).join('')+'</div>'+
    UI.btn({label:'إضافة نوع',icon:'plus',variant:'soft',block:true,onclick:'_utAdd()'})+'<div id="ut-gone">'+_utGoneHtml()+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="ut-save" onclick="saveUserTypes()">حفظ</button></div>');
}
function _utAdd(){document.getElementById('ut-rows').insertAdjacentHTML('beforeend',_utRow({kind:'admin'},true));var i=document.querySelector('#ut-rows .ut-row:last-child .ut-n');if(i)i.focus();}
function _utRead(r){return {id:r.dataset.id,name:r.querySelector('.ut-n').value.trim(),kind:r.querySelector('.ut-k').value,
  mods:[].map.call(r.querySelectorAll('.ut-mods input:checked'),function(c){return c.value;})};}
function _utDel(btn){
  var r=btn.closest('.ut-row'),x=_utRead(r);
  if(!r.dataset.new){
    var n=emps.filter(function(e){return userTypeOf(e).id===x.id;}).length;
    if(!confirm('حذف «'+x.name+'»؟'+(n?' عدد مستخدميه: '+n+'، ويبقون عليه.':'')+' ينطبق بعد «حفظ».'))return;
    x.deleted=true;_ut.gone.push(x);document.getElementById('ut-gone').innerHTML=_utGoneHtml();
  }
  r.remove();
}
function _utRestore(i){var x=_ut.gone.splice(i,1)[0];delete x.deleted;document.getElementById('ut-rows').insertAdjacentHTML('beforeend',_utRow(x));document.getElementById('ut-gone').innerHTML=_utGoneHtml();}
async function saveUserTypes(){
  var out=[],seen=Object.create(null),bad='';
  document.querySelectorAll('#ut-rows .ut-row').forEach(function(r){var x=_utRead(r);if(!x.name)bad='اسم كل نوع مطلوب';else if(seen[x.name])bad='الاسم «'+x.name+'» مكرر';seen[x.name]=1;out.push(x);});
  if(!bad&&!out.length)bad='المطلوب نوع واحد على الأقل';
  if(bad){alert(bad);return;}
  var b=document.getElementById('ut-save');b.disabled=true;
  try{
    // نقرا القائمة من جديد ونوقف لو ما انقرت: الحقول اللي ما تظهر هنا (tpl و parent من «الهيكلة») تبقى، والقسم اللي انضاف من جهاز ثاني ما ينمسح
    _lists=(await attDoc('appLists','main'))||{};var had={},ids={},now=_listAll('userTypes');now.forEach(function(x){had[x.id]=x;});
    out=out.map(function(x){var o=Object.assign({},had[x.id]||{},x);delete o.deleted;return o;}).concat(_ut.gone.map(function(x){return Object.assign({},had[x.id]||{},x,{deleted:true});}));
    out.forEach(function(x){ids[x.id]=1;});now.forEach(function(x){if(!ids[x.id])out.push(x);});
    var acc=orgAccId(out);await fbUp('appLists','main',{userTypes:out,accDept:acc});_lists.userTypes=out;_lists.accDept=acc;closeM();if(window.renderSettings)renderSettings();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));b.disabled=false;}
}

// منصة التقرير إجبارية؟ (القديم بدون الحقل = إجباري زي قبل)
function platReq(p){return !p||p.req!==false;}

// ══ المسميات الوظيفية ══
// الحقل في النماذج: قائمة منسدلة من المسميات (لو القائمة فاضية يبقى حقل نص زي قبل)
function jtField(id,cur,ph){
  var items=listItems('jobTitles');
  if(!items.length)return '<input class="finp" id="'+id+'" value="'+UI.attr(cur||'')+'"'+(ph?' placeholder="'+UI.attr(ph)+'"':'')+'/>';
  var has=items.some(function(x){return x.name===cur;});
  return '<select class="finp" id="'+id+'">'+(cur&&!has?'<option selected value="'+UI.attr(cur)+'">'+esc(cur)+'</option>':(cur?'':'<option value="">— اختيار المسمى —</option>'))+
    items.map(function(x){return '<option value="'+UI.attr(x.name)+'"'+(x.name===cur?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select>';
}
// عدد الموظفين على كل مسمى (المشرفين + موظفين الفروع)
function jtCounts(){var m={};(emps||[]).concat(subs||[]).forEach(function(e){if(e.role)m[e.role]=(m[e.role]||0)+1;});return m;}
// تعديل اسم مسمى: يتطبّق على كل موظفينه
async function jtRenamed(before,after){
  var ren=[];after.forEach(function(x){var o=before.find(function(b){return b.id===x.id;});if(o&&o.name!==x.name)ren.push([o.name,x.name]);});
  for(var i=0;i<ren.length;i++){var r=ren[i];
    var es=(emps||[]).filter(function(e){return e.role===r[0];}),ss=(subs||[]).filter(function(e){return e.role===r[0];});
    for(var j=0;j<es.length;j++){try{await fbUp('employees',es[j].id,{role:r[1]});es[j].role=r[1];}catch(e){}}
    for(var k=0;k<ss.length;k++){try{await fbUp('subEmployees',ss[k].id,{role:r[1]});ss[k].role=r[1];}catch(e){}}
  }
}
// أول مرة: نبدأ القائمة من المسميات المكتوبة حالياً في بطاقات الموظفين (بدون اختراع)
async function jtImportCurrent(){
  var c=jtCounts(),names=Object.keys(c).filter(function(n){return !listItems('jobTitles').some(function(x){return x.name===n;});});
  if(!names.length){alert('كل المسميات المكتوبة موجودة في القائمة');return;}
  if(!confirm('إضافة المسميات المكتوبة حالياً ('+names.length+') في بطاقات الموظفين؟\n'+names.join('، ')))return;
  var out=_listAll('jobTitles').concat(names.map(function(n){return {id:_leNewId(),name:n,group:/مشرف|مدير تشغيل/.test(n)?'الإشراف والتشغيل':/معمل/.test(n)?'المعمل':'الفروع',desc:'',file:''};}));
  try{await fbUp('appLists','main',{jobTitles:out});_lists.jobTitles=out;if(window.renderSettings)renderSettings();}catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));}
}
function _setJobTitlesCard(i){
  var c=jtCounts(),items=listItems('jobTitles'),groups={};
  items.forEach(function(x){(groups[x.group||'بدون مجموعة']=groups[x.group||'بدون مجموعة']||[]).push(x);});
  var body=items.length?Object.keys(groups).map(function(g){return '<div class="fs-12 fw-700 mt-8 mb-4">'+esc(g)+'</div>'+groups[g].map(function(x){
      return '<div class="d-flex jc-space-between gap-8 fs-13 mb-4"><span>'+esc(x.name)+(x.desc?' <span class="c-text-3 fs-12">· '+esc(x.desc)+'</span>':'')+(x.file?' <a href="'+UI.attr(x.file)+'" target="_blank" rel="noopener" class="fs-12">الوصف الوظيفي</a>':'')+'</span><b>'+arC(c[x.name]||0,'موظف')+'</b></div>';}).join('');}).join('')
    :'<div class="fs-13 c-text-3">القائمة فارغة. يمكن البدء من المسميات المسجلة حالياً.</div>';
  var unl=Object.keys(c).filter(function(n){return items.length&&!items.some(function(x){return x.name===n;});});
  return UI.card(UI.head('المسميات الوظيفية وعدد الموظفين','',UI.btn({label:'تعديل',icon:'edit',variant:'soft',small:true,onclick:"openListEditor('jobTitles')"}))+body+
    (unl.length?UI.note('مسميات مسجلة في بطاقات الموظفين وغير موجودة في القائمة: '+unl.map(esc).join('، '),'warn'):'')+
    UI.btn({label:'إضافة المسميات المكتوبة حالياً للقائمة',icon:'plus',variant:'ghost',small:true,onclick:'jtImportCurrent()'}),{i:i});
}

// ── استيراد مواد المخزون من ملف فودكس (تقرير «حركة المخزون» أو أي تقرير مخزون فيه الاسم وSKU) ──
// يضيف المواد الجديدة ويحدّث الوحدة والتصنيف للموجود (بالـSKU ثم بالاسم). ما يحذف شي. الأسعار غير متوفرة في الملف.
function _invRows(file){return new Promise(function(res,rej){var fr=new FileReader();
  fr.onload=function(){try{var wb;if(/\.csv$/i.test(file.name)){var t=new TextDecoder('utf-8').decode(new Uint8Array(fr.result)).replace(/^\ufeff/,'');wb=XLSX.read(t,{type:'string'});}
    else wb=XLSX.read(new Uint8Array(fr.result),{type:'array'});
    res(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:'',raw:false}));}catch(e){rej(e);}};
  fr.onerror=function(){rej(new Error('تعذّرت قراءة الملف'));};fr.readAsArrayBuffer(file);});}
function invParse(rows){
  var norm=function(v){return String(v==null?'':v).trim();},hi=-1,c={};
  for(var i=0;i<Math.min(rows.length,30)&&hi<0;i++){var r=rows[i].map(norm),n=-1,s=-1;
    r.forEach(function(v,j){if(n<0&&/^(الاسم|اسم المادة|المادة|name|item name)$/i.test(v))n=j;if(s<0&&/^sku$/i.test(v))s=j;});
    if(n>=0&&s>=0){hi=i;c.n=n;c.s=s;
      r.forEach(function(v,j){if(c.u==null&&/وحدة التخزين|storage unit/i.test(v))c.u=j;});
      if(c.u==null)r.forEach(function(v,j){if(c.u==null&&/^(الوحدة|وحدة|unit)$/i.test(v))c.u=j;});
      r.forEach(function(v,j){if(c.c==null&&/^(التصنيف|category)$/i.test(v))c.c=j;});}}
  if(hi<0)return null;
  var out=[],seen=Object.create(null);
  rows.slice(hi+1).forEach(function(r){var name=norm(r[c.n]),sku=norm(r[c.s]);if(!name||/^(الإجمالي|المجموع|total)$/i.test(name))return;
    var k=sku||('n:'+name);if(seen[k])return;seen[k]=1;
    out.push({name:name,sku:sku,unit:c.u!=null?norm(r[c.u]):'',category:c.c!=null?norm(r[c.c]):''});});
  return out;
}
function invMerge(cur,items){
  var out=(cur||[]).map(function(x){return Object.assign({},x);}),add=0,upd=0;
  items.forEach(function(it){
    var ex=out.find(function(x){return it.sku&&x.sku===it.sku;})||out.find(function(x){return x.name===it.name&&(!x.sku||!it.sku);});
    if(ex){var ch=false;['unit','category','sku'].forEach(function(k){if(it[k]&&ex[k]!==it[k]){ex[k]=it[k];ch=true;}});if(ex.name!==it.name&&ex.name!==it.name+' ('+it.sku+')'&&it.sku&&ex.sku===it.sku){ex.name=it.name;ch=true;}if(ch)upd++;return;}
    var id='f_'+(it.sku||it.name).replace(/[^A-Za-z0-9_\-\u0600-\u06FF]/g,'_').slice(0,60),base=id,n=2;
    while(out.some(function(x){return x.id===id;}))id=base+'_'+(n++);
    out.push({id:id,name:it.name,sku:it.sku,unit:it.unit,category:it.category});add++;});
  // الاسم لازم ما يتكرر (شرط القوائم): لو مادتين بنفس الاسم وSKU مختلف نضيف الـSKU للاسم
  var cnt=Object.create(null);out.forEach(function(x){if(!x.deleted)cnt[x.name]=(cnt[x.name]||0)+1;});
  out.forEach(function(x){if(!x.deleted&&cnt[x.name]>1&&x.sku)x.name=x.name+' ('+x.sku+')';});
  return {out:out,add:add,upd:upd};
}
async function invImport(input){
  var f=input.files&&input.files[0],msg=document.getElementById('inv-imp');if(!f)return;
  if(typeof XLSX==='undefined'){alert('تعذّر تحميل مكتبة Excel. الرجاء تحديث الصفحة والمحاولة مرة أخرى.');return;}
  msg.textContent='جارٍ قراءة الملف...';
  try{
    var items=invParse(await _invRows(f));
    if(!items){msg.textContent='';alert('عمودا «الاسم» و«SKU» غير موجودين في الملف. يجب تصدير تقرير «حركة المخزون» من فودكس.');input.value='';return;}
    if(!items.length){msg.textContent='لا توجد مواد في الملف.';input.value='';return;}
    var m=invMerge(_listAll('inventoryItems'),items);
    if(!confirm('في الملف '+arC(items.length,'مادة')+'، الجديد منها: '+m.add+'، والمحدَّث: '+m.upd+'. لا يُحذف شيء. تأكيد الحفظ؟')){msg.textContent='';input.value='';return;}
    await fbUp('appLists','main',{inventoryItems:m.out});_lists.inventoryItems=m.out;
    closeM();if(window.renderSettings)renderSettings();if(window.fbToast)fbToast('تمت إضافة '+arC(m.add,'مادة',1)+' وتحديث '+arC(m.upd,'مادة',1));
  }catch(e){msg.textContent='';alert('تعذّر الاستيراد: '+(e&&e.message||''));}
  input.value='';
}
