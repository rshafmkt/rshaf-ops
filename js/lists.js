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
    UI.card(UI.head('طرق الدفع','تتعدّل من «الدخل اليومي» ← الإعدادات',''),{i:9});
}
// منصات التقرير اليومي: مفتاح الحقل في التقرير المحفوظ
function pltKey(p){return 'plt_'+String(p.id).replace(/ /g,'_');}
function platList(report){return report?listItemsFor('platforms',function(p){return !!report[pltKey(p)];}):listItems('platforms');}
