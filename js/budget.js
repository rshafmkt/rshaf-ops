// ══ الميزانية التسويقية (لكل براند، لكل شهر) ══
// budgets/{brandId}_{YYYY-MM} = {brand, month, items:[{id, name, kind ad|inf|other, platform, alloc, spent}], updatedAt, updatedBy}
//   - المستخدم يكتب البند والمخصص. المتبقي والإجماليات تنحسب في الشاشة وما تنحفظ.
//   - بنود الإعلانات (kind ad) صرفها ينقرا من imports/adspend_YYYY_MM (سكربت الربط من تبويب «الإنفاق الإعلاني»)، ما ينكتب يدوي.
//   - باقي البنود: «المصروف» يدوي. الفاضي يطلع «غير متوفر» مع مصدره، وما نحط صفر من عندنا.
// budgetLog/{id} = {budgetId, brand, month, item, field, before, after, by, byName, at} — سجل التعديلات، يزيد بس وما ينمسح.
// imports/budgetplan_YYYY_MM = المعتمد من تبويب «الميزانية» في ملف «الميزانية والإنفاق التسويقي» (للاستيراد بضغطة).
// الصلاحيات: المدير العام يعدّل. أي مستخدم عنده قسم «budget» يقرا بس.
var BUD_START='2026-12';
var BUD_KINDS={ad:'منصة إعلانية',inf:'مؤثرين',other:'أخرى'};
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
  if(!_bud.month){var cur=opsNow().date.slice(0,7);_bud.month=cur<BUD_START?BUD_START:cur;}
  await budLoad();
}
async function budLoad(){
  _bud.el.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{
    var r=await Promise.all([
      _bud.brand?attDoc('budgets',_budId()):Promise.resolve(null),
      attDoc('imports','adspend_'+_budImpKey(_bud.month)).catch(function(){return null;}),
      budCanEdit()?attDoc('imports','budgetplan_'+_budImpKey(_bud.month)).catch(function(){return null;}):Promise.resolve(null)
    ]);
    _bud.doc=r[0]||{id:_budId(),brand:_bud.brand,month:_bud.month,items:[]};
    if(!Array.isArray(_bud.doc.items))_bud.doc.items=[];
    _bud.spend=r[1];_bud.plan=r[2];
  }catch(e){_bud.el.innerHTML=UI.empty('alert','تعذّر التحميل'+(e&&e.status===403?' — ما عندك صلاحية على الميزانية':''));return;}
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
    if(!it.platform)return {v:null,why:'حدد المنصة عشان ينقرا صرفها'};
    if(seen[it.platform])return {v:null,why:'نفس المنصة محسوبة في بند «'+seen[it.platform]+'»'};
    seen[it.platform]=it.name||'—';
    if(!_bud.spend)return {v:null,why:'المصدر: '+BUD_SRC_AD+' — ما وصل للموقع لهالشهر'};
    var s=budPlatSpend(it.platform);
    if(!s)return {v:null,why:'المصدر: '+BUD_SRC_AD+' — ما فيه صفوف لـ'+_budBrandName(_bud.brand)+' · '+BUD_PLAT[it.platform]};
    return {v:Math.round(s.spend*100)/100,why:'من المنصة · '+s.days+' يوم · آخر يوم '+(s.last||'—'),auto:true};
  }
  var v=_budNum(it.spent);
  return v===null?{v:null,why:'ما انكتب المصروف (يدوي)'}:{v:v,why:'يدوي'};
}

// ── العرض ──
function budRender(){
  var ed=budCanEdit(),items=_bud.doc.items,h='';
  // البراند
  var br=_budBrands();
  if(!br.length){_bud.el.innerHTML=UI.empty('alert','قائمة البراندات فاضية (الإعدادات ← القوائم ← البراندات)');return;}
  h+=UI.tabs(br.map(function(b){return [b.id,esc(b.name)];}),_bud.brand,'budBrand');
  // الشهور: من ديسمبر 2026 لين الشهر الجاي
  var cur=opsNow().date.slice(0,7),last=_budAddM(cur<BUD_START?BUD_START:cur,1),ms=[];
  for(var m=BUD_START;m<=last;m=_budAddM(m,1))ms.push([m,_budMonthName(m)]);
  if(ms.length>6)ms=ms.slice(-6);
  if(!ms.some(function(x){return x[0]===_bud.month;}))ms.unshift([_bud.month,_budMonthName(_bud.month)]);
  h+='<div class="bud-months">'+UI.tabs(ms,_bud.month,'budMonth')+'</div>';

  // الحسابات
  var seen={},rows=items.map(function(it){return {it:it,sp:budSpentOf(it,seen)};});
  var tA=0,tS=0,miss=0;
  rows.forEach(function(r){tA+=_budNum(r.it.alloc)||0;if(r.sp.v===null)miss++;else tS+=r.sp.v;});
  var tR=tA-tS;
  h+=UI.stats([{value:budMoney(tA),label:'إجمالي الميزانية',tone:'brand'},{value:budMoney(tS),label:'إجمالي المصروف'+(miss?' (ناقص '+miss+')':''),tone:'warn'},{value:budMoney(tR),label:'المتبقي',tone:tR<0?'bad':'ok'}]);
  if(miss)h+=UI.note(miss+' بند صرفه «غير متوفر»، فالمصروف والمتبقي فوق محسوبين من غيرهم.','warn','alert');

  if(!items.length){
    h+=UI.empty('coins','ما فيه بنود لـ'+esc(_budBrandName(_bud.brand))+' في '+_budMonthName(_bud.month));
  }else{
    h+='<div class="bud-wrap"><table class="bud-t"><thead><tr><th>البند</th><th>النوع</th><th>المخصص</th><th>المصروف</th><th>المتبقي</th>'+(ed?'<th></th>':'')+'</tr></thead><tbody>';
    rows.forEach(function(r,i){
      var it=r.it,a=_budNum(it.alloc),sp=r.sp,rem=(a!==null&&sp.v!==null)?Math.round((a-sp.v)*100)/100:null,over=rem!==null&&rem<0;
      h+='<tr class="'+(over?'bud-over':'')+'">';
      if(ed){
        h+='<td><input class="finp bud-in" value="'+UI.attr(it.name||'')+'" onchange="budSet('+i+',\'name\',this.value)" aria-label="البند"/></td>';
        h+='<td><select class="finp bud-in" onchange="budSet('+i+',\'kind\',this.value)" aria-label="النوع">'+Object.keys(BUD_KINDS).map(function(k){return '<option value="'+k+'"'+(it.kind===k?' selected':'')+'>'+BUD_KINDS[k]+'</option>';}).join('')+'</select>'+
          (it.kind==='ad'?'<select class="finp bud-in mt-4" onchange="budSet('+i+',\'platform\',this.value)" aria-label="المنصة"><option value="">— المنصة —</option>'+Object.keys(BUD_PLAT).map(function(k){return '<option value="'+k+'"'+(it.platform===k?' selected':'')+'>'+BUD_PLAT[k]+'</option>';}).join('')+'</select>':'')+'</td>';
        h+='<td><input class="finp bud-in bud-num" inputmode="decimal" value="'+UI.attr(a===null?'':a)+'" onchange="budSet('+i+',\'alloc\',this.value)" aria-label="المخصص"/></td>';
        h+=it.kind==='ad'?'<td class="bud-auto" title="'+UI.attr(sp.why)+'">'+_budCell(sp)+'</td>'
          :'<td><input class="finp bud-in bud-num" inputmode="decimal" placeholder="غير متوفر" value="'+UI.attr(sp.v===null?'':sp.v)+'" onchange="budSet('+i+',\'spent\',this.value)" aria-label="المصروف"/></td>';
      }else{
        h+='<td><b>'+esc(it.name||'—')+'</b></td><td class="fs-11">'+(BUD_KINDS[it.kind]||'')+(it.kind==='ad'&&it.platform?'<br>'+BUD_PLAT[it.platform]:'')+'</td>';
        h+='<td class="bud-n">'+budMoney(a)+'</td><td class="bud-n" title="'+UI.attr(sp.why)+'">'+_budCell(sp)+'</td>';
      }
      h+='<td class="bud-n bud-rem">'+(rem===null?'<span class="c-text-3">غير متوفر</span>':budMoney(rem))+'</td>';
      if(ed)h+='<td>'+UI.btn({icon:'trash',variant:'ghost',small:true,title:'حذف البند',onclick:'budDel('+i+')'})+'</td>';
      h+='</tr>';
    });
    h+='</tbody><tfoot><tr><td colspan="2">الإجمالي</td><td class="bud-n">'+budMoney(tA)+'</td><td class="bud-n">'+budMoney(tS)+'</td><td class="bud-n bud-rem'+(tR<0?' bud-neg':'')+'">'+budMoney(tR)+'</td>'+(ed?'<td></td>':'')+'</tr></tfoot></table></div>';
  }
  // المصدر
  h+='<div class="fs-11 c-text-3 mt-8 lh-1_8">صرف بنود الإعلانات: '+BUD_SRC_AD+(_bud.spend&&_bud.spend.updatedAt?' · آخر سحب '+esc(String(_bud.spend.updatedAt).slice(0,16).replace('T',' ')):' · ما وصل لهالشهر لسه')+'. باقي البنود: المصروف يدوي.</div>';
  // الأزرار
  if(ed){
    h+='<div class="d-flex gap-8 mt-10" style="flex-wrap:wrap">'+UI.btn({label:'+ بند',onclick:'budAdd()'})+
      UI.btn({label:'نسخ ميزانية الشهر اللي فات',variant:'soft',onclick:'budCopyPrev()'})+
      (_bud.plan&&Array.isArray(_bud.plan.rows)?UI.btn({label:'استيراد المخصص من الملف',variant:'soft',onclick:'budImportPlan()'}):'')+
      UI.btn({label:'سجل التعديلات',variant:'ghost',icon:'clock',onclick:'budLog()'})+'</div>';
  }else{
    h+=UI.row(UI.btn({label:'سجل التعديلات',variant:'ghost',icon:'clock',onclick:'budLog()'}));
  }
  _bud.el.innerHTML=h;
}
function _budCell(sp){return sp.v===null?'<span class="c-text-3">غير متوفر</span>':budMoney(sp.v)+(sp.auto?' <span class="ui-chip ui-info bud-chip">تلقائي</span>':'');}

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
    fbToast('انحفظ');return true;
  }catch(e){alert('ما انحفظ: '+(e.message||''));budLoad();return false;}
  finally{_bud.busy=false;}
}
var BUD_FIELDS={name:'البند',kind:'النوع',platform:'المنصة',alloc:'المخصص',spent:'المصروف'};
async function budSet(i,field,val){
  var it=_bud.doc.items[i];if(!it)return;
  var before=it[field],after=val;
  if(field==='alloc'||field==='spent'){
    after=_budNum(val);
    if(val!==''&&after===null){alert('اكتب رقم بس');budRender();return;}
    if(after!==null&&after<0){alert('الرقم لازم يكون صفر أو أكثر');budRender();return;}
  }else after=String(val||'').trim();
  if(String(before==null?'':before)===String(after==null?'':after))return;
  if(field==='name'&&!after){alert('اسم البند ما يكون فاضي');budRender();return;}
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
  if(!confirm('تحذف بند «'+it.name+'» من '+_budMonthName(_bud.month)+'؟'))return;
  _bud.doc.items.splice(i,1);
  await _budSave([{item:it.name,field:'حذف بند',before:'المخصص '+budMoney(_budNum(it.alloc)),after:''}]);budRender();
}
async function budCopyPrev(){
  var prev=_budAddM(_bud.month,-1),src=null;
  try{src=await attDoc('budgets',_bud.brand+'_'+prev);}catch(e){}
  if(!src||!(src.items||[]).length){alert('ما فيه ميزانية لـ'+_budBrandName(_bud.brand)+' في '+_budMonthName(prev));return;}
  if(_bud.doc.items.length&&!confirm('هالشهر فيه '+_bud.doc.items.length+' بند. تستبدلهم ببنود '+_budMonthName(prev)+'؟ (المصروف اليدوي ما ينتقل)'))return;
  _bud.doc.items=src.items.map(function(x){return {id:_budNewId(),name:x.name,kind:x.kind||'other',platform:x.platform||'',alloc:_budNum(x.alloc),spent:null};});
  await _budSave([{item:'',field:'نسخ من '+_budMonthName(prev),before:'',after:_bud.doc.items.length+' بند'}]);budRender();
}
// المعتمد من تبويب «الميزانية» (ملف «الميزانية والإنفاق التسويقي») — براند الصفحة بس
async function budImportPlan(){
  var bn=_budNorm(_budBrandName(_bud.brand));
  var rows=(_bud.plan.rows||[]).filter(function(r){return _budNorm(r.brand)===bn;});
  if(!rows.length){alert('الملف ما فيه بنود لـ'+_budBrandName(_bud.brand)+' في '+_budMonthName(_bud.month));return;}
  if(_bud.doc.items.length&&!confirm('هالشهر فيه '+_bud.doc.items.length+' بند. تستبدلهم بـ'+rows.length+' بند من الملف؟'))return;
  _bud.doc.items=rows.map(function(r){
    var k=/منص|اعلان|إعلان/.test(r.kind||'')?'ad':/مؤثر|معلن/.test(r.kind||'')?'inf':'other';
    return {id:_budNewId(),name:String(r.item||''),kind:k,platform:k==='ad'?budGuessPlat(r.item):'',alloc:_budNum(r.alloc),spent:null};
  });
  await _budSave([{item:'',field:'استيراد من ملف الميزانية',before:'',after:rows.length+' بند'}]);budRender();
}
async function budLog(){
  showM('<div class="shtitle">سجل التعديلات</div><div class="load-st">جاري التحميل...</div>');
  var L=[];
  try{L=await opsQuery('budgetLog',[['budgetId','EQUAL',_budId()]]);}catch(e){showM('<div class="shtitle">سجل التعديلات</div>'+UI.empty('alert','تعذّر التحميل')+'<div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>');return;}
  L.sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});
  var h='<div class="shtitle">سجل التعديلات · '+esc(_budBrandName(_bud.brand))+' · '+_budMonthName(_bud.month)+'</div>';
  h+=L.length?L.map(function(l){return '<div class="bud-log"><div class="fs-11 c-text-3">'+esc((l.at||'').slice(0,16).replace('T',' '))+' · '+esc(l.byName||'')+'</div><div class="fs-12"><b>'+esc(l.field||'')+'</b>'+(l.item?' · '+esc(l.item):'')+
    (l.before!==''||l.after!==''?' : <span class="c-text-3">'+esc(l.before===''?'—':l.before)+'</span> ← <b>'+esc(l.after===''?'—':l.after)+'</b>':'')+'</div></div>';}).join('')
    :'<div class="fs-12 c-text-3">ما فيه تعديلات لسه</div>';
  h+='<div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
