// ══ المشتريات (مواصفات المدير 8.2) ══
// purchaseRequests/{id} = {no, byId, byName, dept, deptName, note, items:[{itemId,name,unit,qty}],
//   quotes:[{supplier,total,note,fileId,at,by}], status, log:[], date, createdAt, updatedAt, poRef?}
// الحالات: new (جديد) → quoted (فيه عروض أسعار) → approved|rejected (المدير العام) → ordered (اتطلب) → received (وصل). cancelled = ألغاه صاحبه.
// أي مشرف أو موظف إداري يرفع طلب شراء لنفسه. «إدارة المشتريات» (قسم purchasing_mgr) تشوف كل الطلبات وترفق عروض الأسعار وتتابع الطلب والاستلام.
// الاعتماد للمدير العام بس. قائمة المواد = «مواد المخزون» في الإعدادات ← القوائم (تتعبّى يدوي لين ما يتربط مخزون فودكس).
// ملفات العروض في purchaseFiles/{id} = {reqId, name, type, data(base64), at, by}
var PUR={tab:'mine',list:[],items:[],busy:false,body:null};
var PUR_ST={new:['جديد','info'],quoted:['توجد عروض أسعار','warn'],approved:['معتمد','ok'],rejected:['مرفوض','bad'],ordered:['تم الطلب من المورد','info'],received:['وصل','ok'],cancelled:['ملغى','neutral']};
function purIsMgr(){return curRole==='super'||(!!curUser&&(curUser.modules||[]).indexOf('purchasing_mgr')>=0);}
// الإضافة 12: بديل المدير العام (تفويض) يعتمد ويرفض طلبات الشراء نيابة عنه
function purCanApprove(){return curRole==='super'||(typeof dgIsFor==='function'&&dgIsFor('admin'));}
function purMe(){return curRole==='super'?'super':(curUser&&curUser.id)||'';}
function purMeName(){return curRole==='super'?'الإدارة':(curUser&&curUser.name)||'';}
async function purInit(body){
  PUR.body=body||document.getElementById('pur-body');
  if(!PUR.tab||(PUR.tab!=='mine'&&!purIsMgr()))PUR.tab='mine';
  if(purIsMgr()&&PUR.tab==='mine'&&curRole==='super')PUR.tab='all';
  if(typeof dgLoad==='function')await dgLoad();
  if(PUR.tab==='approve'&&!purCanApprove())PUR.tab='mine';
  await loadLists();
  await purLoad();
}
async function purLoad(){
  PUR.body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    PUR.list=(purIsMgr()&&PUR.tab!=='mine')||PUR.tab==='approve'?await fbGet('purchaseRequests',{fresh:true}):await opsQuery('purchaseRequests',[['byId','EQUAL',purMe()]]);
  }catch(e){PUR.body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  PUR.list=(PUR.list||[]).sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');});
  purRender();
}
function purTab(t){PUR.tab=t;purLoad();}
function purRender(){
  var tabs=[];
  if(curRole!=='super')tabs.push(['mine','طلباتي']);
  if(purIsMgr())tabs.push(['all','كل الطلبات'],['prices','تقرير الأسعار'],['suppliers','الموردون']);
  else if(purCanApprove())tabs.push(['approve','بانتظار الاعتماد (نيابة)']);
  var h=(tabs.length>1?UI.tabs(tabs,PUR.tab,'purTab'):'');
  if(PUR.tab==='prices'){PUR.body.innerHTML=h+'<div id="pur-tab"></div>';purPrices();return;}
  if(PUR.tab==='suppliers'){PUR.body.innerHTML=h+'<div id="pur-tab"></div>';suplRender(document.getElementById('pur-tab'));return;}
  if(PUR.tab==='approve'){PUR.list=PUR.list.filter(function(r){return ['new','quoted'].indexOf(r.status)>=0;});}
  h+=UI.btn({label:'+ طلب شراء جديد',block:true,onclick:'purForm()'});
  var L=PUR.list,cnt=function(s){return L.filter(function(x){return s.indexOf(x.status)>=0;}).length;};
  if(L.length)h+=UI.stats([{value:cnt(['new','quoted']),label:'قيد الإجراء',tone:'warn'},{value:cnt(['approved','ordered']),label:'معتمد / تم الطلب',tone:'brand'},{value:cnt(['received']),label:'وصل',tone:'ok'},{value:cnt(['rejected','cancelled']),label:'مرفوض / ملغى',tone:'bad'}]);
  if(!L.length)h+=UI.empty('list','لا توجد طلبات شراء');
  L.forEach(function(r,i){var st=PUR_ST[r.status]||[r.status,'neutral'];
    h+=UI.card(UI.head('طلب #'+esc(r.no||r.id.slice(0,5))+' · '+esc(r.byName||''),esc(r.date||'')+(r.deptName?' · '+esc(r.deptName):''),UI.chip(st[0],st[1]))+
      UI.meta((r.items||[]).map(function(x){return esc(x.name)+' × '+esc(x.qty)+(x.unit?' '+esc(x.unit):'');}).join('، '),'list')+
      ((r.quotes||[]).length?UI.meta('عروض الأسعار: '+(r.quotes||[]).length+' · أقل عرض '+purMoney(Math.min.apply(null,r.quotes.map(function(q){return +q.total||0;}))),'coins'):'')+
      UI.row(UI.btn({label:'فتح',variant:'soft',small:true,onclick:"purOpen('"+r.id+"')"})),{i:i});
  });
  PUR.body.innerHTML=h;
}
function purMoney(n){return (Math.round((+n||0)*100)/100).toLocaleString('en-US')+' ر.س';}
// الشراء = طلب معتمد أو مطلوب من المورد أو واصل. غير المدير يُرتَّب له من طلباته هو
function purBought(L){return (L||[]).filter(function(r){return ['approved','ordered','received'].indexOf(r.status)>=0;});}
function purRecent(items){
  var last={};purBought(PUR.list).forEach(function(r){(r.items||[]).forEach(function(x){if((r.date||'')>(last[x.itemId]||''))last[x.itemId]=r.date;});});
  return items.map(function(x,i){return [x,i];}).sort(function(a,b){return (last[b[0].id]||'').localeCompare(last[a[0].id]||'')||a[1]-b[1];}).map(function(p){return p[0];});
}
function purItemOpts(sel){return '<option value="">— اختيار المادة —</option>'+purRecent(listItems('inventoryItems')).map(function(x){return '<option value="'+UI.attr(x.id)+'"'+(x.id===sel?' selected':'')+'>'+esc(x.name)+(x.unit?' ('+esc(x.unit)+')':'')+'</option>';}).join('');}
function purForm(){
  var items=listItems('inventoryItems');
  var h='<div class="shtitle">طلب شراء جديد</div>';
  if(!items.length)h+=UI.note('قائمة «مواد المخزون» فارغة. يضيفها الرئيس التنفيذي من الإعدادات ← القوائم (حتى ربط مخزون فودكس).','warn','alert');
  h+='<div id="pur-lines"></div>'+UI.btn({label:'+ مادة أخرى',variant:'ghost',block:true,onclick:'purAddLine()'})+
    '<label class="flbl">ملاحظة (اختياري)</label><textarea class="finp rsz-none h-50" id="pur-note" placeholder="سبب الطلب، الفرع أو القسم، الاستعجال"></textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="pur-ok" onclick="purSave()"'+(items.length?'':' disabled')+'>إرسال الطلب</button></div>';
  showM(h);purAddLine();
}
function purAddLine(){
  var box=document.getElementById('pur-lines');if(!box)return;
  var d=document.createElement('div');d.className='pur-line d-grid gap-8';d.style.gridTemplateColumns='minmax(0,2fr) minmax(0,1fr)';
  d.innerHTML='<div><label class="flbl">المادة</label><select class="finp pur-it">'+purItemOpts('')+'</select></div><div><label class="flbl">الكمية</label><input class="finp pur-q" type="number" min="0" step="any" inputmode="decimal"/></div>';
  box.appendChild(d);
}
async function purSave(){
  var lines=[].slice.call(document.querySelectorAll('.pur-line')),items=[],bad=false;
  lines.forEach(function(l){var id=l.querySelector('.pur-it').value,q=parseFloat(l.querySelector('.pur-q').value);
    if(!id&&!l.querySelector('.pur-q').value)return;
    if(!id||!(q>0)){bad=true;return;}
    var x=listItems('inventoryItems').find(function(i){return i.id===id;})||{};
    items.push({itemId:id,name:x.name||id,unit:x.unit||'',qty:q});});
  if(bad){alert('المطلوب في كل سطر مادة وكمية أكبر من صفر');return;}
  if(!items.length){alert('يجب إضافة مادة واحدة على الأقل');return;}
  var b=document.getElementById('pur-ok');b.disabled=true;b.textContent='جارٍ...';
  var t=opsNow(),ut=(curRole!=='super'&&curUser&&typeof userTypeOf==='function')?userTypeOf(curUser):null;
  var data={no:t.date.replace(/-/g,'').slice(2)+'-'+Math.floor(Math.random()*900+100),byId:purMe(),byName:purMeName(),dept:ut?ut.id:'admin',deptName:ut?ut.name:'الإدارة',
    note:(document.getElementById('pur-note').value||'').trim(),items:items,quotes:[],status:'new',date:t.date,createdAt:new Date().toISOString(),
    log:[{at:new Date().toISOString(),by:purMe(),byName:purMeName(),act:'إرسال الطلب'}]};
  try{await fbAdd('purchaseRequests',data);closeM();fbToast('تم إرسال طلب الشراء');purLoad();}
  catch(e){alert('تعذّر الإرسال: '+(e.message||''));b.disabled=false;b.textContent='إرسال الطلب';}
}
function purGet(id){return PUR.list.find(function(x){return x.id===id;});}
function purOpen(id){
  var r=purGet(id);if(!r)return;var st=PUR_ST[r.status]||[r.status,'neutral'],mgr=purIsMgr(),mine=r.byId===purMe();
  var h='<div class="shtitle">طلب شراء #'+esc(r.no||'')+'</div><div class="mb-8">'+UI.chip(st[0],st[1])+' <span class="fs-11 c-text-3">'+esc(r.byName||'')+' · '+esc(r.date||'')+'</span></div>';
  h+='<div class="sechd">المواد</div><table class="w-100p fs-12"><tr><th class="ta-right">المادة</th><th>الكمية</th></tr>'+
    (r.items||[]).map(function(x){return '<tr><td>'+esc(x.name)+'</td><td class="ta-center">'+esc(x.qty)+' '+esc(x.unit||'')+'</td></tr>';}).join('')+'</table>';
  if(r.note)h+='<div class="sechd">ملاحظة</div><div class="fs-12 lh-1_8">'+esc(r.note)+'</div>';
  h+='<div class="sechd">عروض الأسعار ('+(r.quotes||[]).length+')</div>';
  var minT=(r.quotes||[]).length?Math.min.apply(null,r.quotes.map(function(q){return +q.total||0;})):null;
  h+=(r.quotes||[]).length?(r.quotes||[]).map(function(q,i){return '<div class="ui-card mb-6" style="padding:8px 10px"><div class="d-flex jc-between"><b>'+esc(q.supplier)+'</b><b>'+purMoney(q.total)+(+q.total===minT?' '+UI.chip('الأقل','ok'):'')+'</b></div>'+
      (q.note?'<div class="fs-11 c-text-3">'+esc(q.note)+'</div>':'')+(q.fileId?UI.btn({label:'الملف',icon:'paperclip',variant:'ghost',small:true,onclick:"purFile('"+q.fileId+"')"}):'')+'</div>';}).join('')
    :'<div class="fs-12 c-text-3">لا يوجد عرض سعر مرفق بعد</div>';
  if(mgr&&['new','quoted'].indexOf(r.status)>=0)h+=UI.btn({label:'+ إرفاق عرض سعر',variant:'soft',block:true,onclick:"purQuoteForm('"+r.id+"')"});
  var acts='';
  if(purCanApprove()&&['new','quoted'].indexOf(r.status)>=0)acts+=UI.btn({label:'اعتماد',onclick:"purSet('"+r.id+"','approved')"})+UI.btn({label:'رفض',variant:'soft',onclick:"purSet('"+r.id+"','rejected')"});
  if(mgr&&r.status==='approved')acts+=UI.btn({label:'تم الطلب من المورد',onclick:"purSet('"+r.id+"','ordered')"});
  if(mgr&&r.status==='ordered')acts+=UI.btn({label:'تم الاستلام',onclick:"purRecvForm('"+r.id+"')"});
  if(mine&&['new','quoted'].indexOf(r.status)>=0)acts+=UI.btn({label:'إلغاء الطلب',variant:'soft',onclick:"purSet('"+r.id+"','cancelled')"});
  if(acts)h+='<div class="d-flex gap-8 mt-10" style="flex-wrap:wrap">'+acts+'</div>';
  if((r.log||[]).length)h+='<div class="sechd">السجل</div>'+(r.log||[]).map(function(l){return '<div class="fs-11 c-text-3">'+esc((l.at||'').slice(0,16).replace('T',' '))+' · '+esc(l.byName||'')+' · '+esc(l.act||'')+(l.note?' ('+esc(l.note)+')':'')+'</div>';}).join('');
  h+='<div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>';
  showM(h);
}
var PUR_ACT={approved:'اعتماد الطلب',rejected:'رفض الطلب',ordered:'طلبه من المورد',received:'استلم الطلب',cancelled:'ألغى الطلب',quoted:'إرفاق عرض سعر'};
async function purSet(id,st,extra){
  var r=purGet(id);if(!r)return;
  var note='';if(st==='rejected'||st==='cancelled'){note=prompt(st==='rejected'?'سبب الرفض (اختياري)':'سبب الإلغاء (اختياري)','');if(note===null)return;}
  if(st==='approved'&&!(r.quotes||[]).length&&!confirm('لا يوجد عرض سعر مرفق. تأكيد الاعتماد؟'))return;
  var ob=curRole!=='super'&&(st==='approved'||st==='rejected')&&purCanApprove()?'نيابة عن الرئيس التنفيذي':'';
  var log=(r.log||[]).concat([{at:new Date().toISOString(),by:purMe(),byName:purMeName(),act:(PUR_ACT[st]||st)+(ob?' ('+ob+')':''),note:note}]);
  var u=Object.assign({status:st,log:log,updatedAt:new Date().toISOString()},extra||{});
  try{await fbUp('purchaseRequests',id,u);Object.assign(r,u);fbToast('تم تحديث الطلب');purOpen(id);purRender();}
  catch(e){alert('تعذّر: '+(e.message||''));}
}
// الإضافة 9: عند الاستلام، مين ورّد وهل التزم بالموعد (تقييم التوريد)
async function purRecvForm(id){
  var r=purGet(id);if(!r)return;await suplLoad();
  var qs=(r.quotes||[]).slice().sort(function(a,b){return (+a.total||0)-(+b.total||0);}),def=qs[0]||{};
  var opts=SUPL.list.filter(function(s){return s.active!==false;});
  showM('<div class="shtitle">استلام طلب #'+esc(r.no||'')+'</div>'+
    '<label class="flbl">المورد المنفّذ</label><select class="finp" id="pr-s"><option value="">— غير مسجّل في دليل الموردين —</option>'+opts.map(function(s){return '<option value="'+UI.attr(s.id)+'"'+(s.id===def.supplierId?' selected':'')+'>'+esc(s.name)+'</option>';}).join('')+'</select>'+
    '<div class="fs-11 c-text-3 mb-8">'+(def.supplier?'أقل عرض: '+esc(def.supplier):'')+'</div>'+
    '<div class="d-flex gap-8">'+UI.btn({label:'وصل في موعده',grow:true,onclick:"purRecv('"+id+"',true)"})+UI.btn({label:'وصل متأخراً',variant:'soft',grow:true,onclick:"purRecv('"+id+"',false)"})+'</div>'+
    '<div class="fbrow"><button class="fcancel" onclick="purOpen(\''+id+'\')">رجوع</button></div>');
}
function purRecv(id,onTime){
  var sid=document.getElementById('pr-s').value;
  purSet(id,'received',{delivery:{supplierId:sid,supplierName:sid?suplName(sid):'',onTime:!!onTime,at:new Date().toISOString()}});
}
async function purQuoteForm(id){
  await suplLoad();var opts=SUPL.list.filter(function(s){return s.active!==false;});
  showM('<div class="shtitle">إرفاق عرض سعر</div><label class="flbl">المورد *</label>'+
    (opts.length?'<select class="finp" id="pq-sid" onchange="document.getElementById(\'pq-s\').style.display=this.value?\'none\':\'\'"><option value="">مورد خارج الدليل (كتابة الاسم)</option>'+opts.map(function(s){return '<option value="'+UI.attr(s.id)+'">'+esc(s.name)+'</option>';}).join('')+'</select>':'')+
    '<input class="finp" id="pq-s" placeholder="اسم المورد"/>'+
    '<label class="flbl">الإجمالي (ر.س) *</label><input class="finp" id="pq-t" type="number" min="0" step="any" inputmode="decimal"/>'+
    '<label class="flbl">ملاحظة</label><input class="finp" id="pq-n" placeholder="مدة التوريد، الضمان، سعر الوحدة"/>'+
    '<label class="flbl">ملف العرض (صورة أو PDF، اختياري، حتى '+RS_FILE_TXT+')</label><input class="finp" id="pq-f" type="file" accept="image/*,application/pdf"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="purOpen(\''+id+'\')">رجوع</button><button class="fok" id="pq-ok" onclick="purQuoteSave(\''+id+'\')">حفظ</button></div>');
}
async function purQuoteSave(id){
  var r=purGet(id);if(!r)return;
  var sid=(document.getElementById('pq-sid')||{}).value||'';
  var s=sid?suplName(sid):(document.getElementById('pq-s').value||'').trim(),t=parseFloat(document.getElementById('pq-t').value),f=(document.getElementById('pq-f').files||[])[0];
  if(!s){alert('اسم المورد مطلوب');return;}if(!(t>=0)){alert('الإجمالي مطلوب');return;}
  if(f&&f.size>RS_FILE_MAX){alert('الملف أكبر من '+RS_FILE_TXT);return;}
  var b=document.getElementById('pq-ok');b.disabled=true;b.textContent='جارٍ...';
  try{
    var fileId='';
    if(f){var data=await _fileToDataUrl(f);fileId=(await fileAdd('purchaseFiles',{reqId:id,name:f.name,type:f.type,at:new Date().toISOString(),by:purMe()},data,{by:purMe()})).id;}
    var q={supplier:s,supplierId:sid,total:t,note:(document.getElementById('pq-n').value||'').trim(),fileId:fileId,at:new Date().toISOString(),by:purMeName()};
    var quotes=(r.quotes||[]).concat([q]),log=(r.log||[]).concat([{at:q.at,by:purMe(),byName:purMeName(),act:'إرفاق عرض سعر',note:s+' '+t}]);
    await fbUp('purchaseRequests',id,{quotes:quotes,status:'quoted',log:log,updatedAt:q.at});
    r.quotes=quotes;r.status='quoted';r.log=log;purOpen(id);purRender();
  }catch(e){alert('تعذّر الحفظ: '+(e.message||''));b.disabled=false;b.textContent='حفظ';}
}
async function purFile(fid){
  showM('<div class="load-st">جارٍ التحميل...</div>');
  try{var d=await attDoc('purchaseFiles',fid);if(!d||!(d.data||d.parts)){showM(UI.empty('file','الملف غير متوفر'));return;}d.data=await fileData('purchaseFiles',d);
    if(/^data:image/.test(d.data))showM('<img src="'+d.data+'" alt="" style="width:100%;border-radius:12px"/><div class="fbrow"><button class="fok" onclick="closeM()">إغلاق</button></div>');
    else showM('<div class="shtitle">'+esc(d.name||'ملف العرض')+'</div><div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button><a class="fok ta-center td-none" target="_blank" rel="noopener" href="'+URL.createObjectURL(fileBlob(d.data))+'">فتح الملف</a></div>');
  }catch(e){showM(UI.empty('alert','تعذّر تحميل الملف'));}
}
// ── تقرير الأسعار (8.3): لكل مادة آخر سعر مقارنة بالسعر اللي قبله من عروض الطلبات المعتمدة ──
// سعر الوحدة = إجمالي العرض المختار (الأقل) ÷ الكمية، ويُحسب بس لما الطلب فيه مادة وحدة (عشان ما نخترع تقسيم).
// سعر الشراء من فودكس: غير متوفر لين ما يتربط مخزون فودكس.
function purPrices(){
  var el=document.getElementById('pur-tab');if(!el)return;
  var rows={};
  PUR.list.filter(function(r){return ['approved','ordered','received'].indexOf(r.status)>=0&&(r.items||[]).length===1&&(r.quotes||[]).length;}).forEach(function(r){
    var it=r.items[0],q=r.quotes.slice().sort(function(a,b){return (+a.total||0)-(+b.total||0);})[0],qty=+it.qty||0;if(!qty)return;
    (rows[it.itemId]=rows[it.itemId]||{name:it.name,unit:it.unit,pts:[]}).pts.push({date:r.date,price:(+q.total||0)/qty,supplier:q.supplier});
  });
  var lastOf=function(k){return rows[k].pts.reduce(function(a,p){return (p.date||'')>a?p.date:a;},'');};
  var keys=Object.keys(rows).sort(function(a,b){return lastOf(b).localeCompare(lastOf(a));});
  var h=UI.note('من طلبات الشراء المعتمدة ذات المادة الواحدة (سعر الوحدة = أقل عرض ÷ الكمية). آخر سعر شراء: غير متوفر حتى ربط مخزون فودكس.','info','info');
  var t=opsNow().date;
  h+='<div class="d-grid cols-1fr-1fr gap-10"><div><label class="flbl" for="px-f">من</label><input class="finp" id="px-f" type="date" value="'+t.slice(0,8)+'01"/></div><div><label class="flbl" for="px-t">إلى</label><input class="finp" id="px-t" type="date" value="'+t+'"/></div></div>'+
    UI.btn({label:'تصدير مشتريات المدة إلى Excel',variant:'soft',block:true,onclick:'purExport()'});
  if(!keys.length){el.innerHTML=h+UI.empty('chart','لا توجد أسعار كافية للمقارنة بعد');return;}
  h+='<table class="w-100p fs-12"><tr><th class="ta-right">المادة</th><th>آخر سعر</th><th>السابق</th><th>الفرق</th></tr>';
  keys.forEach(function(k){var p=rows[k].pts.sort(function(a,b){return (a.date||'').localeCompare(b.date||'');}),last=p[p.length-1],prev=p.length>1?p[p.length-2]:null;
    var diff=prev?last.price-prev.price:null,pct=prev&&prev.price?diff/prev.price*100:null;
    h+='<tr><td>'+esc(rows[k].name)+(rows[k].unit?' / '+esc(rows[k].unit):'')+'<div class="fs-10 c-text-3">'+esc(last.supplier||'')+' · '+esc(last.date||'')+'</div></td><td class="ta-center">'+purMoney(last.price)+'</td><td class="ta-center">'+(prev?purMoney(prev.price):'—')+'</td>'+
      '<td class="ta-center '+(diff>0?'c-bad':diff<0?'c-ok':'')+'">'+(diff===null?'—':(diff>0?'+':'')+purMoney(diff)+(pct===null?'':' ('+(pct>0?'+':'')+pct.toFixed(1)+'%)'))+'</td></tr>';});
  el.innerHTML=h+'</table>';
}
// ── تصدير مشتريات مدة محددة (حسب تاريخ الطلب). إجمالي الطلب يُكتب مرة واحدة حتى لا يتكرر في المجموع ──
function purExportRows(L,from,to){
  var rows=[['تاريخ الطلب','رقم الطلب','المادة','الوحدة','الكمية','المورد','إجمالي الطلب (ر.س)','سعر الوحدة (ر.س)']];
  purBought(L).filter(function(r){return (r.date||'')>=from&&(r.date||'')<=to;}).sort(function(a,b){return (a.date||'').localeCompare(b.date||'');}).forEach(function(r){
    var q=(r.quotes||[]).slice().sort(function(a,b){return (+a.total||0)-(+b.total||0);})[0],one=(r.items||[]).length===1;
    var sup=(r.delivery&&r.delivery.supplierName)||(q&&q.supplier)||'غير متوفر'; // من ورّد فعلاً إن سُجّل
    (r.items||[]).forEach(function(it,i){var qty=+it.qty||0;
      rows.push([r.date,String(r.no||''),it.name||'',it.unit||'',qty,sup,i?'':q?+q.total||0:'غير متوفر',one&&q&&qty?Math.round((+q.total||0)/qty*100)/100:'غير متوفر']);});
  });
  return rows;
}
function purExport(){
  var from=document.getElementById('px-f').value,to=document.getElementById('px-t').value;
  if(!from||!to||from>to){alert('يجب اختيار تاريخ البداية ثم النهاية');return;}
  if(typeof XLSX==='undefined'){alert('تعذّر تحميل مكتبة Excel. الرجاء التحقق من الإنترنت وتحديث الصفحة.');return;}
  var rows=purExportRows(PUR.list,from,to);if(rows.length<2){alert('لا توجد مشتريات معتمدة في هذه المدة');return;}
  var wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[12,12,26,10,8,22,16,14].map(function(n){return {wch:n};});wb.Workbook={Views:[{RTL:true}]};
  XLSX.utils.book_append_sheet(wb,ws,'المشتريات');XLSX.writeFile(wb,'المشتريات_'+from+'_'+to+'.xlsx');
}
