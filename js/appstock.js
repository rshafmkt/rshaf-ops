// ══════════════════════════════════════════════════════════════
// توفر منتجات تطبيق رشف: المنتجات والإضافات اللي نفدت كميتها أو مخفية، لكل فرع
// - السكربت checkAppStock (RshafOpsSync.gs) يفحص منيو رشف العام كل 4 ساعات ويكتب appStock/<فرع أوردر>،
//   ويرسل تنبيه داخل الموقع لمشرف الفرع (notifications) ولمن يختارهم المدير العام هنا.
// - شاشة الفرع: بطاقة حمرا فيها المتوقف الحين لين يرجع (تقرا حالة فرعها بس).
// - المدير العام: ربط فروع التطبيق بفروع النظام، وتجاهل منتج مقصود إخفاؤه، ومستلمين إضافيين — appStock/_cfg.
// ══════════════════════════════════════════════════════════════
var STK={list:[],cfg:{},run:null,body:null,br:''};
var STK_ST={oos:['نفدت الكمية','danger'],hidden:['مخفي','warn']};
function _stkTime(s){if(!s)return '—';try{return new Date(s).toLocaleString('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',day:'numeric',month:'numeric',hour:'numeric',minute:'2-digit'});}catch(e){return String(s).slice(0,16).replace('T',' ');}}
function _stkAge(s){var m=(Date.now()-Date.parse(s||''))/6e4;if(isNaN(m))return '';if(m<60)return 'من '+arC(Math.max(1,Math.round(m)),'دقيقة',1);if(m<2880)return 'من '+arC(Math.round(m/60),'ساعة',1);return 'من '+arC(Math.round(m/1440),'يوم',1);}
function _stkMyBranchIds(){
  if(curRole==='super')return null;
  var ids={};(curUser&&curUser.branches||[]).forEach(function(b){if(b&&b.name)ids[b.branchId||b.name]=1;});return ids;
}
async function stkInit(body){
  STK.body=body;body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    var all=await fbGet('appStock',{fresh:true});
    STK.cfg=all.find(function(d){return d.id==='_cfg';})||{};
    STK.run=all.find(function(d){return d.id==='_run';})||null;
    var mine=_stkMyBranchIds();
    STK.list=all.filter(function(d){return d.id.charAt(0)!=='_'&&(!mine||mine[d.opsBranchId]);})
      .sort(function(a,b){return (b.issues||[]).length-(a.issues||[]).length||String(a.opsBranchName||a.name).localeCompare(String(b.opsBranchName||b.name));});
  }catch(e){body.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  stkRender();
}
function stkRender(){
  var L=STK.list,h='';
  var nIt=0,nOp=0;L.forEach(function(d){(d.issues||[]).forEach(function(x){if(x.kind==='item')nIt++;else nOp++;});});
  h+=UI.note('فحص تلقائي كل 4 ساعات من قائمة رشف (كما تظهر للعميل). آخر فحص: <b>'+_stkTime(STK.run&&STK.run.at)+'</b>'+
    (STK.run&&(STK.run.errors||[]).length?' · <span class="c-danger">تعذّر '+arC(STK.run.errors.length,'فرع')+'</span>':''),'info','info');
  h+=UI.stats([{value:L.filter(function(d){return (d.issues||[]).length;}).length,label:'فروع بها توقف',tone:'warn'},{value:nIt,label:'منتجات',tone:'danger'},{value:nOp,label:'إضافات',tone:'danger'}]);
  if(!L.length)h+=UI.empty('list',curRole==='super'?'لا يوجد فحص بعد. يبدأ بعد تشغيل السكربت (installStockTrigger)':'لا توجد فروع مرتبطة بك');
  L.forEach(function(d,i){
    var iss=d.issues||[],nm=d.opsBranchName||d.name;
    var sub='في التطبيق: '+esc(d.name)+(d.opsBranchName?'':' · <span class="c-danger">غير مربوط بفرع في النظام</span>')+' · '+_stkTime(d.at);
    var inner=UI.head(esc(nm),sub,iss.length?UI.chip('المتوقف: '+iss.length,'danger'):UI.chip('الكل متوفر','ok'));
    iss.forEach(function(x){var st=STK_ST[x.state]||[x.state,'neutral'];
      inner+='<div class="ops-row"><span class="flex-1"><b class="fs-13">'+esc(x.kind==='item'?x.item:x.option)+'</b>'+
        '<div class="fs-11 c-text-3">'+(x.kind==='item'?'منتج · '+esc(x.group||''):'إضافة في «'+esc(x.item)+'» · '+esc(x.group||''))+' · '+_stkAge(x.since)+'</div></span>'+
        UI.chip(st[0],st[1])+(curRole==='super'?' <button class="fcancel fs-11" style="padding:4px 8px" title="منتج مخفي عمداً: لا يظهر في الفحص" onclick="stkIgnore(\''+UI.attr(x.k).replace(/'/g,"\\'")+'\',true)">تجاهل</button>':'')+'</div>';
    });
    h+=UI.card(inner,{i:i,tone:iss.length?'danger':''});
  });
  if(curRole==='super')h+='<div class="d-flex gap-8 mt-10" style="flex-wrap:wrap">'+UI.btn({label:'ربط الفروع',variant:'soft',onclick:'stkMapForm()'})+UI.btn({label:'المتجاهل ('+(STK.cfg.ignore||[]).length+')',variant:'soft',onclick:'stkIgnoredList()'})+UI.btn({label:'مستلمون إضافيون للتنبيه',variant:'soft',onclick:'stkExtraForm()'})+'</div>';
  h+='<button onclick="stkInit(STK.body)" class="w-100p p-10 bg-surface-2 bd-none r-10 fs-12 cur-pointer mt-6">↻ تحديث</button>';
  STK.body.innerHTML=h;
}
async function stkSaveCfg(u){Object.assign(STK.cfg,u);await fbUp('appStock','_cfg',u);}
async function stkIgnore(k,on){
  if(on&&!confirm('تجاهل هذا المنتج في الفحص؟ (مثل منتج موسمي مخفي عمداً). يمكن إرجاعه من «المتجاهل».'))return;
  var ig=(STK.cfg.ignore||[]).filter(function(x){return x!==k;});if(on)ig.push(k);
  try{await stkSaveCfg({ignore:ig});
    if(on)STK.list.forEach(function(d){d.issues=(d.issues||[]).filter(function(x){return x.k!==k;});});
    closeM();stkRender();fbToast(on?'تمت الإضافة إلى المتجاهل، ويُطبّق من الفحص القادم':'تمت الإعادة إلى الفحص من الفحص القادم');}
  catch(e){alert('تعذّر الحفظ: '+(e.message||''));}
}
function stkIgnoredList(){
  var ig=STK.cfg.ignore||[];
  var lbl=function(k){var p=k.slice(2).split('|');return k.charAt(0)==='i'?'منتج: '+(STK.cfg.labels&&STK.cfg.labels[k]||p[0]):'إضافة: '+(p[2]||'')+' في '+(p[1]||'');};
  showM('<div class="shtitle">المتجاهل في الفحص</div>'+(ig.length?ig.map(function(k){return '<div class="ops-row"><span class="flex-1 fs-12">'+esc(lbl(k))+'</span><button class="fcancel fs-11" onclick="stkIgnore(\''+UI.attr(k).replace(/'/g,"\\'")+'\',false)">إلغاء الاستبعاد</button></div>';}).join(''):UI.empty('list','لا توجد منتجات متجاهلة'))+
    '<div class="fbrow"><button class="fok" onclick="closeM()">تم</button></div>');
}
function stkMapForm(){
  var brs=[];try{brs=opsAllBranches();}catch(e){}
  var map=STK.cfg.map||{};
  showM('<div class="shtitle">ربط فروع التطبيق بفروع النظام</div><div class="ui-hint">يربط السكربت بالاسم تلقائياً. يمكن تصحيح الربط هنا، ويصل التنبيه لمشرف الفرع المختار.</div>'+
    STK.list.map(function(d){var cur=map[d.id]||d.opsBranchId||'';
      return '<label class="flbl">'+esc(d.name)+(d.match==='auto'?' <span class="fs-10 c-text-3">(تلقائي)</span>':'')+'</label><select class="finp stk-map" data-id="'+UI.attr(d.id)+'"><option value="">— غير مربوط —</option>'+
        brs.map(function(b){return '<option value="'+UI.attr(b.id)+'"'+(b.id===cur?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select>';}).join('')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" onclick="stkMapSave()">حفظ</button></div>');
}
async function stkMapSave(){
  var map={};Array.prototype.forEach.call(document.querySelectorAll('.stk-map'),function(s){if(s.value)map[s.getAttribute('data-id')]=s.value;});
  try{await stkSaveCfg({map:map});closeM();fbToast('تم الحفظ، ويُطبّق من الفحص القادم');}catch(e){alert('تعذّر الحفظ: '+(e.message||''));}
}
function stkExtraForm(){
  var ex=STK.cfg.extra||[],ppl=(emps||[]).filter(function(e){return !e.deleted&&e.authUid;});
  showM('<div class="shtitle">مستلمون إضافيون</div><div class="ui-hint">إضافة إلى مشرف الفرع: من يصله تنبيه كل الفروع (مثل خدمة العملاء أو التسويق).</div>'+
    ppl.map(function(e){return '<label class="d-flex ai-center gap-8 fs-13 mb-6"><input type="checkbox" class="stk-ex" value="'+UI.attr(e.id)+'"'+(ex.indexOf(e.id)!==-1?' checked':'')+'/> '+esc(e.name)+'</label>';}).join('')+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" onclick="stkExtraSave()">حفظ</button></div>');
}
async function stkExtraSave(){
  var ex=Array.prototype.map.call(document.querySelectorAll('.stk-ex:checked'),function(c){return c.value;});
  try{await stkSaveCfg({extra:ex});closeM();fbToast('تم الحفظ');}catch(e){alert('تعذّر الحفظ: '+(e.message||''));}
}
// بطاقة حمرا بالمتوقف الحين في التطبيق، حتى 12 منتجاً والباقي عدد: لشاشة الفرع (فرعه) ولرئيسية المشرف (فروعه)
var STK_BOX_MAX=12;
// صندوق حساب سابق في نفس التبويب ينشال قبل القراءة، حتى لو تعذّرت
function _stkOld(id,who){var o=document.getElementById(id);if(o&&o._who!==who)o.remove();}
function _stkBox(host,id,who,iss,foot){
  var old=document.getElementById(id);
  if(!iss.length){if(old)old.remove();return null;}
  var el=old||document.createElement('div');el.id=id;el.className='alert-red';el.setAttribute('role','alert');
  el.innerHTML='<div class="ar-h">'+(window.rsIcon?rsIcon('alert',17):'')+L_('متوقف في تطبيق رشف حالياً: '+iss.length,'Unavailable in the Rshaf app now: '+iss.length)+'</div>'+
    iss.slice(0,STK_BOX_MAX).map(function(x){return '<div class="ar-i"><span class="ar-dot"></span><div><b>'+(x.branch?esc(x.branch)+' · ':'')+esc(x.kind==='item'?x.item:x.option+' ← '+x.item)+'</b><small>'+(x.state==='oos'?L_('نفدت الكمية','Out of stock'):L_('مخفي','Hidden'))+' · '+_stkAge(x.since)+'</small></div></div>';}).join('')+
    (iss.length>STK_BOX_MAX?'<div class="ar-i"><span class="bg-transparent ar-dot"></span><small>+'+(iss.length-STK_BOX_MAX)+'</small></div>':'')+
    '<div class="fs-11 mt-6">'+foot+'</div>';
  el._who=who;
  if(!old)host.parentNode.insertBefore(el,host);
  return el;
}
var STK_FOOT=['عند توفره، يجب تفعيله في الكاشير/أوردر. الفحص كل 4 ساعات.','If it is back, re-enable it in the POS/Order. Checked every 4 hours.'];
// شاشة الفرع (تقرا حالة فرعها بس)
async function stkBranchAlert(){
  if(curRole!=='branch'||!curBranch)return;
  var host=document.getElementById('br-body');if(!host||!host.parentNode)return;
  _stkOld('stk-alert',curBranch.id);
  var docs;try{docs=await opsQuery('appStock',[['opsBranchId','EQUAL',curBranch.id]]);}catch(e){return;}
  var iss=[];(docs||[]).forEach(function(d){iss=iss.concat(d.issues||[]);});
  _stkBox(host,'stk-alert',curBranch.id,iss,L_(STK_FOOT[0],STK_FOOT[1]));
}
// رئيسية مشرف الفروع: الفرع والمنتج، والتفاصيل داخل «توفر منتجات التطبيق»
async function stkSupAlert(){
  var me=curUser,host=document.getElementById('sup-body');if(!host||!host.parentNode)return;
  var drop=function(){var o=document.getElementById('stk-sup');if(o)o.remove();};
  if(curRole!=='supervisor'||!me||isAdminKind(me)||supType(me)==='quality'||uxHidden('app_stock')){drop();return;}
  var mine=_stkMyBranchIds();if(!Object.keys(mine).length){drop();return;}
  _stkOld('stk-sup',me.id);
  var docs;try{docs=await fbGet('appStock');}catch(e){return;}
  if(curUser!==me||curRole!=='supervisor')return; // تبدّل الحساب وقت الانتظار
  var iss=[];(docs||[]).forEach(function(d){if(String(d.id).charAt(0)==='_'||!mine[d.opsBranchId])return;
    (d.issues||[]).forEach(function(x){iss.push(Object.assign({branch:d.opsBranchName||d.name||''},x));});});
  var el=_stkBox(host,'stk-sup',me.id,iss,L_('للتفاصيل: «توفر منتجات التطبيق».','Details: “App product availability”.'));
  if(el){el.style&&(el.style.cursor='pointer');el.onclick=function(){supModById('app_stock');};}
}
function L_(ar,en){return typeof L==='function'?L(ar,en):ar;}
