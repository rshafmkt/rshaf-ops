// ══ إضافات شاشة الفرع (مواصفات «نظام رشف»: بلّغ عن عطل، إثبات طلب توصيل، الإكسبير والتالف، طلب الحلويات) ══
// يوزر الشفت يرفع من شاشة الفرع، والإدارة تراجع من «بلاغات الفروع»، والمحاسب يبحث في إثبات التوصيل من صفحة الدخل.
// faultReports/{id}   = {branchId, branchName, shiftId, shiftName, date, at, by, title, desc, photoId, status: new|converted|closed, requestId?}
// deliveryProofs/{id} = {branchId, branchName, shiftId, shiftName, date, at, by, platformId, platformName, orderLast4, photoId}
// waste/{id}          = {branchId, branchName, shiftId, shiftName, date, at, by, itemNameText, reasonId, reasonName, qty, photoId,
//                        status: pending|registered|rejected, registeredBy?, registeredAt?, systemRef?, itemName?, note?}
// sweetsOrders/{branchId_date} = {branchId, branchName, date, at, by, items:[{productId,name,unit,qty}], status: submitted|prepared|sent, labNote?}
// branchPhotos/{id}   = {kind: fault|delivery|waste, branchId, date, at, data}  (الصورة لحالها عشان القوائم تبقى خفيفة)
// القوائم من الإعدادات: deliveryPlatforms، wasteReasons، labProducts. وأيام طلب الحلويات في appLists/main.sweetsDays = {branchId: [0..6]}
var BX={tab:'fault',from:'',to:'',br:'',list:[],month:''};
var BX_DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var BX_DAYS_EN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function bxGetName(){try{return localStorage.getItem('bx_name')||'';}catch(e){return '';}}
function bxSaveName(n){try{localStorage.setItem('bx_name',n);}catch(e){}}
function bxBase(){
  var n=opsNow();
  return {branchId:curBranch.id,branchName:curBranch.name||'',shiftId:curBranch.shiftId||'',shiftName:curBranch.shiftName||'',date:n.date,at:new Date().toISOString()};
}
function bxSweetsDays(bid){var m=(_lists&&_lists.sweetsDays)||{};return Array.isArray(m[bid])?m[bid]:[];}
function bxIsSweetsDay(bid,date){return bxSweetsDays(bid).indexOf(opsDow(date))!==-1;}
function bxNameField(){
  return '<label class="flbl">'+L('اسمك','Your name')+' *</label><input id="bx-by" class="finp" value="'+UI.attr(bxGetName())+'" autocomplete="name"/>';
}
function bxPhotoField(required){
  return '<label class="flbl">'+L('الصورة','Photo')+(required?' *':' ('+L('اختياري','optional')+')')+'</label>'+
    '<button type="button" id="bx-cam" class="inc-close-btn" onclick="bxShoot()">'+(window.rsIcon?rsIcon('camera',20):'📷')+'<span>'+L('تصوير بالكاميرا','Take a photo')+'</span></button>'+
    '<div id="bx-prev" class="mt-8"></div>';
}
async function bxShoot(){
  var data=await rsCamera({stamp:curBranch.name+(curBranch.shiftName?' · '+curBranch.shiftName:''),maxLen:700000});
  if(!data)return;window._bxPhoto=data;
  var pv=document.getElementById('bx-prev');if(pv)pv.innerHTML='<img src="'+data+'" alt="" style="max-width:100%;border-radius:10px"/>';
  var b=document.getElementById('bx-cam');if(b)b.querySelector('span').textContent=L('إعادة التصوير','Retake');
}
async function bxSavePhoto(kind,base){
  if(!window._bxPhoto)return '';
  var r=await fbAdd('branchPhotos',{kind:kind,branchId:base.branchId,date:base.date,at:base.at,data:window._bxPhoto});
  return r&&r.name?r.name.split('/').pop():'';
}
function bxBusy(btn,on){if(btn){btn.disabled=on;btn.style.opacity=on?'.6':'';}}
function bxDone(msg){closeM();if(typeof fbToast==='function')fbToast(msg,'ok');else alert(msg);opsBranchInit();}

// ── أزرار شاشة الفرع ──
function bxBranchButtons(){
  var h='',n=opsNow();
  var btn=function(fn,ico,ar,en){return '<button class="inc-close-btn" onclick="'+fn+'()">'+(window.rsIcon&&RS_ICONS[ico]?rsIcon(ico,20):'')+'<span>'+L(ar,en)+'</span></button>';};
  if(bxIsSweetsDay(curBranch.id,n.date)&&listItems('labProducts').length)h+=btn('bxSweetsForm','lab','طلب الحلويات من المعمل (اليوم يوم طلبك)','Order sweets from the lab (today is your order day)');
  h+=btn('bxDeliveryForm','requests','إثبات طلب توصيل','Delivery order proof');
  h+=btn('bxWasteForm','warehouse','منتهٍ / تالف','Expired / damaged');
  h+=btn('bxFaultForm','requests','الإبلاغ عن عطل','Report a fault');
  return h;
}

// ── بلّغ عن عطل ──
function bxFaultForm(){
  window._bxPhoto=null;
  showM('<div class="shtitle">'+L('الإبلاغ عن عطل','Report a fault')+'</div>'+
    '<div class="ui-hint">'+L('يصل البلاغ إلى المشرف، ويحوّله إلى طلب صيانة.','The report goes to your supervisor, who turns it into a maintenance request.')+'</div>'+
    bxNameField()+
    '<label class="flbl">'+L('وصف العطل','What is broken?')+' *</label><input id="bx-title" class="finp" placeholder="'+UI.attr(L('مثال: ماكينة القهوة لا تسخّن','e.g. Coffee machine not heating'))+'"/>'+
    '<label class="flbl">'+L('تفاصيل','Details')+'</label><textarea id="bx-desc" class="finp" rows="3"></textarea>'+
    bxPhotoField(false)+
    UI.btn({label:L('إرسال البلاغ','Send report'),block:true,onclick:'bxFaultSave(this)'}));
}
async function bxFaultSave(btn){
  var by=document.getElementById('bx-by').value.trim(),title=document.getElementById('bx-title').value.trim(),desc=document.getElementById('bx-desc').value.trim();
  if(!by||!title){alert(L('الاسم ووصف العطل مطلوبان','Enter your name and the fault'));return;}
  bxBusy(btn,true);
  try{
    var b=bxBase();bxSaveName(by);
    var pid=await bxSavePhoto('fault',b);
    await fbAdd('faultReports',Object.assign(b,{by:by,title:title,desc:desc,photoId:pid,status:'new'}));
    bxDone(L('وصل البلاغ للمشرف','Report sent to your supervisor'));
  }catch(e){bxBusy(btn,false);alert(L('لم يتم الحفظ، الرجاء المحاولة مرة أخرى','Not saved, try again')+' — '+(e&&e.message||''));}
}

// ── إثبات طلب توصيل ──
function bxDeliveryForm(){
  window._bxPhoto=null;
  var pl=listItems('deliveryPlatforms');
  showM('<div class="shtitle">'+L('إثبات طلب توصيل','Delivery order proof')+'</div>'+
    '<div class="ui-hint">'+L('يُصوَّر الطلب قبل تسليمه للمندوب، ويرجع إليه المحاسب عند فرض المنصة تعويضاً.','Photograph the order before it leaves with the driver. Accounting uses it if the platform charges compensation.')+'</div>'+
    bxNameField()+
    '<label class="flbl">'+L('المنصة','Platform')+' *</label><select id="bx-pl" class="finp">'+pl.map(function(p){return '<option value="'+UI.attr(p.id)+'">'+esc(rsEn()&&p.nameEn?p.nameEn:p.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">'+L('آخر 4 أرقام من رقم الطلب','Last 4 digits of the order number')+' *</label><input id="bx-l4" class="finp dir-ltr" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" placeholder="1234"/>'+
    bxPhotoField(true)+
    UI.btn({label:L('حفظ الإثبات','Save proof'),block:true,onclick:'bxDeliverySave(this)'}));
}
async function bxDeliverySave(btn){
  var by=document.getElementById('bx-by').value.trim(),pl=document.getElementById('bx-pl').value,l4=document.getElementById('bx-l4').value.trim();
  if(!by){alert(L('الاسم مطلوب','Enter your name'));return;}
  if(!/^[0-9]{4}$/.test(l4)){alert(L('آخر 4 أرقام فقط','Exactly 4 digits'));return;}
  if(!pl){alert(L('المنصة مطلوبة','Choose the platform'));return;}
  if(!window._bxPhoto){alert(L('صورة الطلب إجبارية','The order photo is required'));return;}
  bxBusy(btn,true);
  try{
    var b=bxBase();bxSaveName(by);
    var pid=await bxSavePhoto('delivery',b);
    await fbAdd('deliveryProofs',Object.assign(b,{by:by,platformId:pl,platformName:listName('deliveryPlatforms',pl),orderLast4:l4,photoId:pid}));
    bxDone(L('تم حفظ الإثبات','Proof saved'));
  }catch(e){bxBusy(btn,false);alert(L('لم يتم الحفظ، الرجاء المحاولة مرة أخرى','Not saved, try again')+' — '+(e&&e.message||''));}
}

// ── الإكسبير والتالف ──
function bxWasteForm(){
  window._bxPhoto=null;
  var rs=listItems('wasteReasons');
  showM('<div class="shtitle">'+L('منتهٍ / تالف','Expired / damaged')+'</div>'+
    '<div class="ui-hint">'+L('يصل إلى المشرف، ويسجّله في النظام.','It goes to your supervisor, who records it in the POS system.')+'</div>'+
    bxNameField()+
    '<label class="flbl">'+L('اسم المنتج','Product name')+' *</label><input id="bx-item" class="finp"/>'+
    '<label class="flbl">'+L('السبب','Reason')+' *</label><select id="bx-rs" class="finp">'+rs.map(function(r){return '<option value="'+UI.attr(r.id)+'">'+esc(rsEn()&&r.nameEn?r.nameEn:r.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl">'+L('الكمية','Quantity')+'</label><input id="bx-qty" class="finp dir-ltr" type="number" min="0" step="any"/>'+
    bxPhotoField(true)+
    UI.btn({label:L('إرسال للمشرف','Send to supervisor'),block:true,onclick:'bxWasteSave(this)'}));
}
async function bxWasteSave(btn){
  var by=document.getElementById('bx-by').value.trim(),item=document.getElementById('bx-item').value.trim(),rs=document.getElementById('bx-rs').value,q=document.getElementById('bx-qty').value;
  if(q!==''&&!(Number(q)>0)){alert(L('يجب أن تكون الكمية أكبر من صفر','Quantity must be more than zero'));return;}
  if(!by||!item){alert(L('الاسم واسم المنتج مطلوبان','Enter your name and the product'));return;}
  if(!rs){alert(L('السبب مطلوب','Choose the reason'));return;}
  if(!window._bxPhoto){alert(L('صورة المنتج إجبارية','The product photo is required'));return;}
  bxBusy(btn,true);
  try{
    var b=bxBase();bxSaveName(by);
    var pid=await bxSavePhoto('waste',b);
    await fbAdd('waste',Object.assign(b,{by:by,itemNameText:item,reasonId:rs,reasonName:listName('wasteReasons',rs),qty:q===''?null:Number(q),photoId:pid,status:'pending'}));
    bxDone(L('وصل للمشرف','Sent to your supervisor'));
  }catch(e){bxBusy(btn,false);alert(L('لم يتم الحفظ، الرجاء المحاولة مرة أخرى','Not saved, try again')+' — '+(e&&e.message||''));}
}

// ── طلب الحلويات ──
async function bxSweetsForm(){
  var n=opsNow(),id=curBranch.id+'_'+n.date,ex=null;
  try{ex=await attDoc('sweetsOrders',id);}catch(e){}
  var got={};(ex&&ex.items||[]).forEach(function(i){got[i.productId]=i.qty;});
  var locked=ex&&ex.status&&ex.status!=='submitted';
  showM('<div class="shtitle">'+L('طلب الحلويات من المعمل','Sweets order from the lab')+' · '+rsD(n.date)+'</div>'+
    (ex?UI.note(locked?L('بدأ المعمل تجهيز الطلب، ولا يمكن تعديله','The lab started preparing your order; it can no longer be changed'):L('تم إرسال طلب اليوم، ويمكن تعديله حتى بدء المعمل','You sent today’s order; you can edit it until the lab starts'),locked?'warn':'ok'):'')+
    bxNameField()+
    listItems('labProducts').map(function(p){
      return '<div class="d-flex ai-center gap-8 mb-6"><span class="flex-1 fs-14">'+esc(rsEn()&&p.nameEn?p.nameEn:p.name)+(p.unit?' <span class="c-text-3 fs-12">('+esc(p.unit)+')</span>':'')+'</span>'+
        '<input class="finp m-0 w-80 dir-ltr bx-sw" data-id="'+UI.attr(p.id)+'" type="number" min="0" step="1" value="'+(got[p.id]!=null?UI.attr(got[p.id]):'')+'"'+(locked?' disabled':'')+'/></div>';
    }).join('')+
    (locked?'':UI.btn({label:L('إرسال الطلب للمعمل','Send order to the lab'),block:true,onclick:'bxSweetsSave(this)'})));
}
async function bxSweetsSave(btn){
  var by=document.getElementById('bx-by').value.trim();if(!by){alert(L('الاسم مطلوب','Enter your name'));return;}
  var items=[];
  document.querySelectorAll('.bx-sw').forEach(function(i){var q=Number(i.value);if(i.value!==''&&q>0){var p=listItems('labProducts').find(function(x){return x.id===i.getAttribute('data-id');})||{};items.push({productId:p.id,name:p.name||'',unit:p.unit||'',qty:q});}});
  if(!items.length){alert(L('يجب تحديد العدد لمنتج واحد على الأقل','Enter a quantity for at least one product'));return;}
  bxBusy(btn,true);
  try{
    var b=bxBase();bxSaveName(by);
    await fbUp('sweetsOrders',b.branchId+'_'+b.date,{branchId:b.branchId,branchName:b.branchName,date:b.date,at:b.at,by:by,items:items,status:'submitted'});
    bxDone(L('وصل طلبك للمعمل','Your order was sent to the lab'));
  }catch(e){bxBusy(btn,false);alert(L('لم يتم الحفظ، الرجاء المحاولة مرة أخرى','Not saved, try again')+' — '+(e&&e.message||''));}
}

// ══ صفحة «بلاغات الفروع» (المدير العام والمشرف) ══
var BX_TABS=[['fault','الأعطال'],['waste','المنتهي والتالف'],['sweets','طلبات الحلويات'],['delivery','إثبات التوصيل']];
var BX_COL={fault:'faultReports',waste:'waste',delivery:'deliveryProofs'};
async function bxInit(body){
  BX.body=body||document.getElementById('bx-body');
  var n=opsNow();BX.from=BX.from||opsAddDays(n.date,-6);BX.to=BX.to||n.date;BX.month=BX.month||n.date.slice(0,7);BX.sweetsDate=BX.sweetsDate||n.date;
  await loadLists();
  if(curRole==='super'&&!emps.length){try{await loadEmpsOnly();}catch(e){}}
  bxRender();
}
function bxTab(t){BX.tab=t;bxRender();}
function bxRender(){
  var tabs=BX_TABS.slice();if(curRole==='super')tabs.push(['settings','الإعدادات']);
  BX.body.innerHTML=UI.tabs(tabs,BX.tab,'bxTab')+'<div id="bx-tab" class="rs-in"></div>';
  ({fault:bxRenderFault,waste:bxRenderWaste,sweets:bxRenderSweets,delivery:bxRenderDelivery,settings:bxRenderSettings})[BX.tab]();
}
function bxRange(fn){
  return '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr gap-8"><div><label class="flbl">من</label><input type="date" class="finp" value="'+BX.from+'" onchange="BX.from=this.value;'+fn+'()"/></div>'+
    '<div><label class="flbl">إلى</label><input type="date" class="finp" value="'+BX.to+'" onchange="BX.to=this.value;'+fn+'()"/></div></div>';
}
function bxBranchSel(list,fn){
  var br={};list.forEach(function(x){br[x.branchId]=x.branchName;});
  return '<label class="flbl">الفرع</label><select class="finp" onchange="BX.br=this.value;'+fn+'(true)"><option value="">كل الفروع</option>'+
    Object.keys(br).map(function(id){return '<option value="'+UI.attr(id)+'"'+(BX.br===id?' selected':'')+'>'+esc(br[id])+'</option>';}).join('')+'</select>';
}
async function bxFetch(col){
  var r=await opsQuery(col,[['date','GREATER_THAN_OR_EQUAL',BX.from],['date','LESS_THAN_OR_EQUAL',BX.to]]);
  return r.sort(function(a,b){return (b.at||'').localeCompare(a.at||'');});
}
function bxWhen(x){return rsD(x.date)+' · '+esc(attRiyadhHM(x.at))+(x.shiftName?' · '+esc(x.shiftName):'');}
async function bxShowPhoto(id){
  if(!id){alert('لا توجد صورة');return;}
  showM('<div class="load-st">جارٍ تحميل الصورة...</div>');
  try{var p=await attDoc('branchPhotos',id);showM(p&&p.data?'<img src="'+p.data+'" alt="" style="width:100%;border-radius:12px"/>':'<div class="empty-st">الصورة غير متوفرة</div>');}
  catch(e){showM('<div class="empty-st">تعذّر تحميل الصورة</div>');}
}
function bxPhotoBtn(x){return x.photoId?UI.btn({label:'الصورة',icon:'camera',variant:'ghost',small:true,onclick:"bxShowPhoto('"+UI.attr(x.photoId)+"')"}):'';}

// ── الأعطال ──
// بلاغ من فرع المشرف نفسه (القاعدة كذلك)، والمدير العام ومدير التشغيل الكل
function bxMine(x){return curRole==='super'||!!(curUser&&curUser.opsMgr)||((curUser&&curUser.branches)||[]).some(function(b){return b&&b.branchId&&b.branchId===x.branchId;});}
async function bxRenderFault(keep){
  var el=document.getElementById('bx-tab');
  if(!keep){el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';try{BX.list=await bxFetch('faultReports');}catch(e){el.innerHTML=UI.empty('requests','تعذّر التحميل');return;}}
  var all=BX.list,list=all.filter(function(x){return !BX.br||x.branchId===BX.br;});
  var st={new:['جديد','warn'],converted:['تحول إلى طلب صيانة','ok'],closed:['مقفل','neutral']};
  el.innerHTML=bxRange('bxRenderFault')+bxBranchSel(all,'bxRenderFault')+
    UI.stats([{label:'جديد',value:list.filter(function(x){return x.status==='new';}).length},{label:'تحول إلى طلب',value:list.filter(function(x){return x.status==='converted';}).length},{label:'الكل',value:list.length}])+
    (list.length?list.map(function(x,i){var s=st[x.status]||st.new;
      return UI.card(UI.head(esc(x.title),esc(x.branchName)+' · '+bxWhen(x),UI.chip(s[0],s[1]))+(x.desc?'<div class="fs-13 mb-6">'+esc(x.desc)+'</div>':'')+
        UI.meta('رفعه: '+esc(x.by||'—'))+UI.row(bxPhotoBtn(x)+(x.status==='new'&&bxMine(x)?UI.btn({label:'تحويله إلى طلب صيانة',icon:'requests',small:true,onclick:"bxFaultToReq('"+x.id+"',this)"})+
        UI.btn({label:'إقفال بدون طلب',variant:'ghost',small:true,onclick:"bxFaultClose('"+x.id+"')"}):'')),{i:i});}).join(''):UI.empty('requests','لا توجد بلاغات في الفترة'));
}
async function bxFaultToReq(id,btn){
  var x=BX.list.find(function(f){return f.id===id;});if(!x)return;
  bxBusy(btn,true);
  try{
    await _reqLoad(true);
    var t=_reqType('maint')||(_reqCfg.types||[]).find(function(y){return !y.license&&!y.dept;});
    if(!t)throw new Error('نوع «صيانة» غير موجود في إعدادات الطلبات');
    var res=await _reqCreate({t:t,branchId:x.branchId,title:'عطل: '+x.title,desc:(x.desc?x.desc+'\n':'')+'بلاغ من الفرع ('+(x.by||'')+'، '+x.date+(x.shiftName?' · '+x.shiftName:'')+')',pri:'normal',cost:0,photos:[]});
    await fbUp('faultReports',id,{status:'converted',requestId:res.r.id||'',requestNo:res.r.no||0});
    x.status='converted';bxRenderFault(true);
    if(typeof fbToast==='function')fbToast('تم فتح طلب صيانة رقم '+res.r.no,'ok');
  }catch(e){bxBusy(btn,false);alert('لم يُفتح الطلب — '+(e&&e.message||''));}
}
async function bxFaultClose(id){
  if(!confirm('إقفال البلاغ بدون طلب صيانة؟'))return;
  await fbUp('faultReports',id,{status:'closed'});var x=BX.list.find(function(f){return f.id===id;});if(x)x.status='closed';bxRenderFault(true);
}

// ── الإكسبير والتالف + تقرير الهدر الشهري ──
async function bxRenderWaste(keep){
  var el=document.getElementById('bx-tab');
  if(!keep){el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';try{BX.list=await bxFetch('waste');}catch(e){el.innerHTML=UI.empty('warehouse','تعذّر التحميل');return;}}
  var all=BX.list,list=all.filter(function(x){return !BX.br||x.branchId===BX.br;});
  var st={pending:['بانتظار التسجيل','warn'],registered:['تم التسجيل','ok'],rejected:['مرفوض','bad']};
  el.innerHTML=bxRange('bxRenderWaste')+bxBranchSel(all,'bxRenderWaste')+
    UI.btn({label:'تقرير الهدر الشهري',icon:'chart',variant:'soft',block:true,onclick:'bxWasteReport()'})+
    UI.stats([{label:'بانتظار التسجيل',value:list.filter(function(x){return x.status==='pending';}).length},{label:'تم التسجيل',value:list.filter(function(x){return x.status==='registered';}).length},{label:'الكل',value:list.length}])+
    (list.length?list.map(function(x,i){var s=st[x.status]||st.pending;
      return UI.card(UI.head(esc(x.itemNameText)+(x.qty!=null?' × '+esc(x.qty):''),esc(x.branchName)+' · '+bxWhen(x),UI.chip(s[0],s[1]))+
        UI.meta('السبب: '+esc(x.reasonName||'—')+' · رفعه: '+esc(x.by||'—'))+
        (x.status==='registered'?UI.meta('تسجيل '+esc(x.registeredBy||'')+(x.systemRef?' · المرجع '+esc(x.systemRef):'')+(x.itemName?' · المادة: '+esc(x.itemName):'')):'')+
        (x.status==='rejected'&&x.note?UI.meta('سبب الرفض: '+esc(x.note)):'')+
        UI.row(bxPhotoBtn(x)+(x.status==='pending'?UI.btn({label:'تم التسجيل',icon:'check',small:true,onclick:"bxWasteRegForm('"+x.id+"')"})+
        UI.btn({label:'رفض',variant:'danger-soft',small:true,onclick:"bxWasteReject('"+x.id+"')"}):'')),{i:i});}).join(''):UI.empty('warehouse','لا توجد حالات في الفترة'));
}
function bxMe(){return curRole==='super'?'الرئيس التنفيذي':(curUser&&curUser.name)||'';}
function bxWasteRegForm(id){
  var x=BX.list.find(function(w){return w.id===id;});if(!x)return;
  showM('<div class="shtitle">تسجيل الهدر على النظام</div><div class="ui-hint">'+esc(x.itemNameText)+' · '+esc(x.branchName)+'. يجب تسجيله في فودكس أو رتم، ثم كتابة رقم المرجع.</div>'+
    '<label class="flbl">رقم المرجع في النظام</label><input id="bx-ref" class="finp dir-ltr"/>'+
    '<label class="flbl">اسم المادة في المخزون (اختياري، يوحّد التقرير)</label><input id="bx-iname" class="finp" value="'+UI.attr(x.itemNameText)+'"/>'+
    (listItems('inventoryItems').length?'<label class="flbl">المادة من قائمة المخزون (لحساب تكلفة الهدر)</label><select id="bx-iid" class="finp"><option value="">— غير مربوطة —</option>'+
      listItems('inventoryItems').map(function(it){return '<option value="'+UI.attr(it.id)+'"'+(it.name===x.itemNameText?' selected':'')+'>'+esc(it.name)+(it.unit?' ('+esc(it.unit)+')':'')+'</option>';}).join('')+'</select>':'')+
    UI.btn({label:'حفظ',block:true,onclick:"bxWasteReg('"+id+"',this)"}));
}
async function bxWasteReg(id,btn){
  var ref=document.getElementById('bx-ref').value.trim(),nm=document.getElementById('bx-iname').value.trim(),iid=(document.getElementById('bx-iid')||{}).value||'';
  if(iid&&!nm)nm=listName('inventoryItems',iid);
  bxBusy(btn,true);
  try{
    var u={status:'registered',registeredBy:bxMe(),registeredAt:new Date().toISOString(),systemRef:ref,itemName:nm,itemId:iid};
    await fbUp('waste',id,u);var x=BX.list.find(function(w){return w.id===id;});if(x)Object.assign(x,u);closeM();bxRenderWaste(true);
  }catch(e){bxBusy(btn,false);alert('لم يتم الحفظ — '+(e&&e.message||''));}
}
async function bxWasteReject(id){
  var note=prompt('سبب الرفض؟');if(note===null)return;
  var u={status:'rejected',registeredBy:bxMe(),registeredAt:new Date().toISOString(),note:note};
  await fbUp('waste',id,u);var x=BX.list.find(function(w){return w.id===id;});if(x)Object.assign(x,u);bxRenderWaste(true);
}
function bxMonthRange(m){var y=+m.slice(0,4),mo=+m.slice(5,7),last=new Date(Date.UTC(y,mo,0)).getUTCDate();return [m+'-01',m+'-'+String(last).padStart(2,'0')];}
async function bxWasteReport(){
  showM('<div class="shtitle">تقرير الهدر الشهري</div><label class="flbl">الشهر</label><input type="month" data-view class="finp" value="'+BX.month+'" onchange="BX.month=this.value;bxWasteReport()"/><div id="bx-wr"><div class="load-st">جارٍ التحميل...</div></div>');
  var rg=bxMonthRange(BX.month),rows;
  try{rows=await opsQuery('waste',[['date','GREATER_THAN_OR_EQUAL',rg[0]],['date','LESS_THAN_OR_EQUAL',rg[1]]]);}catch(e){document.getElementById('bx-wr').innerHTML=UI.empty('chart','تعذّر التحميل');return;}
  rows=rows.filter(function(x){return x.status!=='rejected'&&(!BX.br||x.branchId===BX.br);});BX.wasteRows=rows;
  var by=function(f){var m={};rows.forEach(function(x){var k=f(x);m[k]=(m[k]||0)+1;});return Object.keys(m).sort(function(a,b){return m[b]-m[a];}).map(function(k){return [k,m[k]];});};
  var tbl=function(t,arr){return '<div class="fs-13 fw-700 mt-10 mb-6">'+t+'</div><table class="w-100p fs-13">'+arr.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td class="ta-left fw-700">'+r[1]+'</td></tr>';}).join('')+'</table>';};
  document.getElementById('bx-wr').innerHTML=rows.length?
    UI.stats([{label:'حالات الشهر',value:rows.length},{label:'بانتظار التسجيل',value:rows.filter(function(x){return x.status==='pending';}).length}])+
    tbl('حسب الفرع',by(function(x){return x.branchName;}))+tbl('حسب السبب',by(function(x){return x.reasonName||'—';}))+tbl('حسب المنتج',by(function(x){return x.itemName||x.itemNameText;}))+
    UI.btn({label:'تصدير Excel',icon:'download',variant:'soft',block:true,onclick:'bxWasteXlsx()'}):UI.empty('chart','لا توجد حالات في هذا الشهر');
}
function bxWasteXlsx(){
  if(typeof XLSX==='undefined'){alert('تعذّر تحميل مكتبة Excel. الرجاء التحقق من الإنترنت وتحديث الصفحة.');return;}
  var rows=[['التاريخ','الفرع','الشفت','المنتج (كما كتبه الموظف)','المادة في المخزون','السبب','الكمية','رفعه','الحالة','رقم المرجع']];
  (BX.wasteRows||[]).forEach(function(x){rows.push([x.date,x.branchName,x.shiftName||'',x.itemNameText,x.itemName||'',x.reasonName||'',x.qty==null?'':x.qty,x.by||'',x.status==='registered'?'تم التسجيل':'بانتظار التسجيل',x.systemRef||'']);});
  var wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(rows);ws['!views']=[{RTL:true}];
  XLSX.utils.book_append_sheet(wb,ws,'الهدر');XLSX.writeFile(wb,'تقرير_الهدر_'+BX.month+'.xlsx');
}

// ── طلبات الحلويات (شاشة مشرف المعمل) ──
async function bxRenderSweets(){
  var el=document.getElementById('bx-tab'),d=BX.sweetsDate;
  el.innerHTML='<label class="flbl">يوم الطلب</label><input type="date" class="finp" value="'+d+'" onchange="BX.sweetsDate=this.value;bxRenderSweets()"/><div id="bx-sw"><div class="load-st">جارٍ التحميل...</div></div>';
  var list;try{list=await opsQuery('sweetsOrders',[['date','EQUAL',d]]);}catch(e){document.getElementById('bx-sw').innerHTML=UI.empty('lab','تعذّر التحميل');return;}
  BX.sweets=list;
  var tot={};list.forEach(function(o){(o.items||[]).forEach(function(i){var k=i.productId||i.name;(tot[k]=tot[k]||{name:i.name,unit:i.unit,qty:0}).qty+=Number(i.qty)||0;});});
  var due=(typeof opsAllBranches==='function'?opsAllBranches():[]).filter(function(b){return bxIsSweetsDay(b.id,d);});
  var missing=due.filter(function(b){return !list.some(function(o){return o.branchId===b.id;});});
  var st={submitted:['وصل','warn'],prepared:['تم التجهيز','ok'],sent:['تم الإرسال','ok']};
  document.getElementById('bx-sw').innerHTML=
    UI.stats([{label:'الطلبات الواردة',value:list.length},{label:'فروع يومها اليوم',value:due.length},{label:'لم ترسل',value:missing.length}])+
    (missing.length?UI.note('لم ترسل طلبها: '+missing.map(function(b){return esc(b.name);}).join('، '),'warn'):'')+
    (Object.keys(tot).length?UI.card(UI.head('إجمالي كل منتج لكل الفروع','للتجهيز والإنتاج')+'<table class="w-100p fs-14">'+Object.keys(tot).map(function(k){var t=tot[k];return '<tr><td>'+esc(t.name)+'</td><td class="ta-left fw-700">'+t.qty+(t.unit?' '+esc(t.unit):'')+'</td></tr>';}).join('')+'</table>'):'')+
    list.map(function(o,i){var s=st[o.status]||st.submitted;
      return UI.card(UI.head(esc(o.branchName),'إرسال '+esc(o.by||'—')+' · '+esc(attRiyadhHM(o.at)),UI.chip(s[0],s[1]))+
        '<table class="w-100p fs-13">'+(o.items||[]).map(function(it){return '<tr><td>'+esc(it.name)+'</td><td class="ta-left">'+esc(it.qty)+(it.unit?' '+esc(it.unit):'')+'</td></tr>';}).join('')+'</table>'+
        UI.row((o.status==='submitted'?UI.btn({label:'تم التجهيز',icon:'check',small:true,onclick:"bxSweetsSt('"+o.id+"','prepared')"}):'')+
          (o.status!=='sent'?UI.btn({label:'أُرسل إلى الفرع',variant:'soft',small:true,onclick:"bxSweetsSt('"+o.id+"','sent')"}):'')),{i:i});}).join('')+
    (!list.length?UI.empty('lab','لا توجد طلبات في هذا اليوم'):'');
}
async function bxSweetsSt(id,s){await fbUp('sweetsOrders',id,{status:s});bxRenderSweets();}

// ── إثبات التوصيل (المحاسب والمدير والمشرف): بحث بآخر 4 أرقام + المنصة + التاريخ + الفرع ──
async function bxRenderDelivery(keep,target){
  var el=target||document.getElementById('bx-tab');BX.delEl=el;
  if(!keep){el.innerHTML='<div class="load-st">جارٍ التحميل...</div>';try{BX.dlist=await bxFetch('deliveryProofs');}catch(e){el.innerHTML=UI.empty('requests','تعذّر التحميل');return;}}
  var all=BX.dlist||[],q=BX.q||{};
  var list=all.filter(function(x){return (!BX.br||x.branchId===BX.br)&&(!q.pl||x.platformId===q.pl)&&(!q.l4||String(x.orderLast4||'').indexOf(q.l4)===0);});
  var pls=listItemsFor('deliveryPlatforms',function(p){return all.some(function(x){return x.platformId===p.id;});});
  el.innerHTML=bxRange('bxRenderDeliveryR')+bxBranchSel(all,'bxRenderDeliveryK')+
    '<div class="d-grid cols-minmax-0-1fr-minmax-0-1fr gap-8"><div><label class="flbl">المنصة</label><select class="finp" onchange="BX.q=Object.assign(BX.q||{},{pl:this.value});bxRenderDeliveryK()"><option value="">الكل</option>'+
      pls.map(function(p){return '<option value="'+UI.attr(p.id)+'"'+(q.pl===p.id?' selected':'')+'>'+esc(p.name)+'</option>';}).join('')+'</select></div>'+
    '<div><label class="flbl">آخر 4 أرقام</label><input class="finp dir-ltr" inputmode="numeric" maxlength="4" value="'+UI.attr(q.l4||'')+'" onchange="BX.q=Object.assign(BX.q||{},{l4:this.value.trim()});bxRenderDeliveryK()"/></div></div>'+
    UI.meta('العدد: '+list.length)+
    (list.length?list.map(function(x,i){
      return UI.card(UI.head(esc(x.platformName)+' · <span class="dir-ltr">'+esc(x.orderLast4)+'</span>',esc(x.branchName)+' · '+bxWhen(x))+UI.meta('رفعه: '+esc(x.by||'—'))+UI.row(bxPhotoBtn(x)),{i:i});}).join(''):UI.empty('requests','لا يوجد إثبات مطابق للبحث'));
}
function bxRenderDeliveryR(){bxRenderDelivery(false,BX.delEl);}
function bxRenderDeliveryK(){bxRenderDelivery(true,BX.delEl);}
// للمحاسب في صفحة الدخل: نفس البحث
async function bxAccDelivery(el){var n=opsNow();BX.from=BX.from||opsAddDays(n.date,-6);BX.to=BX.to||n.date;await loadLists();bxRenderDelivery(false,el);}

// ── الإعدادات (المدير العام): القوائم + يوم طلب الحلويات لكل فرع ──
function bxRenderSettings(){
  var el=document.getElementById('bx-tab'),brs=typeof opsAllBranches==='function'?opsAllBranches():[];
  el.innerHTML=UI.card(UI.head('القوائم','تُعدّل من هنا وتظهر في شاشة الفرع')+
    UI.row(UI.btn({label:'منصات التوصيل',variant:'soft',small:true,onclick:"openListEditor('deliveryPlatforms')"})+
      UI.btn({label:'أسباب المنتهي والتالف',variant:'soft',small:true,onclick:"openListEditor('wasteReasons')"})+
      UI.btn({label:'منتجات المعمل',variant:'soft',small:true,onclick:"openListEditor('labProducts')"})))+
    UI.card(UI.head('يوم طلب الحلويات لكل فرع','يظهر زر «طلب الحلويات» للفرع في يومه')+
      (brs.length?'<table class="w-100p fs-12"><tr><th></th>'+[6,0,1,2,3,4,5].map(function(d){return '<th>'+BX_DAYS[d]+'</th>';}).join('')+'</tr>'+
        brs.map(function(b){var ds=bxSweetsDays(b.id);return '<tr><td class="fw-600">'+esc(b.name)+'</td>'+[6,0,1,2,3,4,5].map(function(d){return '<td class="ta-center"><input type="checkbox" class="bx-sd" data-b="'+UI.attr(b.id)+'" data-d="'+d+'"'+(ds.indexOf(d)!==-1?' checked':'')+'/></td>';}).join('')+'</tr>';}).join('')+'</table>'+
        UI.btn({label:'حفظ الأيام',icon:'check',block:true,onclick:'bxSaveDays(this)'}):UI.empty('lab','لا توجد فروع')));
}
async function bxSaveDays(btn){
  var m={};document.querySelectorAll('.bx-sd').forEach(function(c){if(c.checked)(m[c.getAttribute('data-b')]=m[c.getAttribute('data-b')]||[]).push(+c.getAttribute('data-d'));});
  bxBusy(btn,true);
  try{await fbUp('appLists','main',{sweetsDays:m});_lists.sweetsDays=m;if(typeof fbToast==='function')fbToast('تم حفظ الأيام','ok');}
  catch(e){alert('لم يتم الحفظ — '+(e&&e.message||''));}
  bxBusy(btn,false);
}
