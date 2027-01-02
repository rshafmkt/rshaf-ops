// ══════════════════════════════════════════════════════════════
// معلنين تيك توك: اعتماد المعلنين ومتابعتهم لين ينزل الفيديو
// البيانات في شيت خاص خارج Firebase، والسكربت (ads/AdvertiserCodes.gs) يتأكد من جلسة المستخدم وصلاحيته قبل أي رد.
// رسائل الواتساب تفتح جاهزة، والموظف يضغط إرسال من جواله.
// ══════════════════════════════════════════════════════════════
// كل براند له سكربت وشيت لحاله (ads/config.js)، وما تختلط بياناتهم
var ADV={d:null,body:null,tab:'pending',b:'rshaf',camp:null,month:'',sel:{},q:null};
function advB(){return window.ADS_BRANDS[ADV.b];}
var ADV_TABS=[['pending','طلبات'],['active','المعتمدون'],['code','لديهم الكود'],['review','فيديوهات'],['closed','مقفلة']];
var ADV_STEP={pending:['بانتظار الاعتماد','warn','pending'],arrive:['معتمد، بانتظار زيارة الفرع','info','active'],code:['استلم الكود، بانتظار الفيديو','warn','code'],late:['فاتت المهلة','bad','code'],
  review:['الفيديو للمراجعة','info','review'],done:['مكتمل','ok','closed'],rejected:['مرفوض','neutral','closed'],blocked:['مقيد','bad','closed']};
var ADV_CAMP={on:['نشطة','ok'],ended:['انتهت','neutral'],stopped:['متوقفة','warn']};
var ADV_EMPTY={pending:'لا توجد طلبات بانتظار الاعتماد',active:'لا يوجد معتمدون بانتظار زيارة الفرع',code:'لا يوجد من لديه كود حالياً',review:'لا توجد فيديوهات بانتظار المراجعة',closed:'لا توجد طلبات مكتملة أو مرفوضة'};
// 2026-12-22 21:00 ← الثلاثاء 22 ديسمبر، 9:00 م
function advWhen(s){
  var m=/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)/.exec(s||'');if(!m)return esc(s||'');
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit'}).format(new Date(m[1]+'T'+m[2]+':00+03:00'));
}
async function advApi(action,data){
  var r;
  try{r=await (await fetch(advB().api,{method:'POST',body:JSON.stringify(Object.assign({action:action,idToken:await _authToken()},data))})).json();}
  catch(e){throw new Error('تعذّر الاتصال، الرجاء المحاولة مرة أخرى');}
  if(!r.ok)throw new Error(r.error);
  return r.data;
}
function advBrands(){
  return '<div class="adv-brands">'+Object.keys(window.ADS_BRANDS).map(function(k){var x=window.ADS_BRANDS[k];
    return '<button style="--c:'+x.color+'" aria-pressed="'+(k===ADV.b)+'" aria-label="'+x.name+'" onclick="advBrand(\''+k+'\')"><img src="img/brands/'+x.logo+'" alt=""/></button>';}).join('')+'</div>';
}
function advBrand(k){ADV.b=k;ADV.focus='';ADV.tab='pending';ADV.camp=null;ADV.month='';ADV.sel={};advInit(ADV.body);}
async function advInit(body){
  var b=ADV.b,focus=ADV.focus;ADV.body=body;ADV.d=null;ADV.focus='';
  if(!advB().api){body.innerHTML=advBrands()+UI.empty('link','صفحة '+advB().name+' جاهزة وبانتظار ربط الشيت');return;}
  body.innerHTML=advBrands()+'<div class="load-st">جارٍ التحميل...</div>';
  // لو بدّل البراند والرد في الطريق، الرد القديم ما ينعرض تحت براند ثاني
  try{var d=await advApi('team_list');if(b!==ADV.b)return;ADV.d=d;advRender();if(focus)advFocus(focus);}
  catch(e){if(b===ADV.b)ADV.focus=focus;if(b===ADV.b)body.innerHTML=advBrands()+UI.empty('alert',esc(e.message))+UI.btn({label:'إعادة المحاولة',variant:'soft',block:true,onclick:'advInit(ADV.body)'});}
}
// الفلتر: الحملة والشهر (شهر التسجيل). null = الحملة الشغالة أول ما يفتح
function advPick(k,v){ADV[k]=v;ADV.sel={};advRender();}
function advIn(p){return (!ADV.camp||!p.camp||p.camp===ADV.camp)&&(!ADV.month||p.registered.slice(0,7)===ADV.month);}
function advFilter(d){
  if(!d.camps)return ''; // سكربت قديم يرسل الحملة الشغالة بس
  var ms={};d.people.forEach(function(p){if(p.registered)ms[p.registered.slice(0,7)]=1;});if(ADV.month)ms[ADV.month]=1;
  var opt=function(v,t,on){return '<option value="'+UI.attr(v)+'"'+(on?' selected':'')+'>'+esc(t)+'</option>';};
  var mn=function(m){return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(m+'-15T00:00:00Z'));};
  return '<div class="adv-filter"><label>الحملة<select class="finp" onchange="advPick(\'camp\',this.value)">'+opt('','كل الحملات',!ADV.camp)+d.camps.map(function(c){return opt(c.id,c.name+(c.state?' ('+ADV_CAMP[c.state][0]+')':c.id===d.current?' (نشطة)':''),c.id===ADV.camp);}).join('')+'</select></label>'+
    '<label>الشهر<select class="finp" onchange="advPick(\'month\',this.value)">'+opt('','كل الشهور',!ADV.month)+Object.keys(ms).sort().reverse().map(function(m){return opt(m,mn(m),m===ADV.month);}).join('')+'</select></label></div>';
}
// فتح بطاقة المعلن من التنبيه (js/inbox.js). all: تنبيه مجمّع يفتح قائمة الطلبات
function advFocus(id){
  if(id==='all'){ADV.sel={};ADV.camp='';ADV.month='';ADV.tab='pending';advRender();return;}
  var i=ADV.d.people.findIndex(function(p){return p.alert===id;});
  ADV.sel={};
  if(i<0){ADV.camp='';ADV.month='';ADV.tab='pending';advRender();fbToast('تمت معالجة هذا الطلب');return;}
  var p=ADV.d.people[i];ADV.camp=p.camp;ADV.month='';ADV.tab=advTabOf(p);advRender();
  var c=document.getElementById('adv-p'+i);if(c){c.scrollIntoView({block:'center'});c.focus({preventScroll:true});}
}
// المعتمد الذي يطلب فرعاً آخر يظهر مع الطلبات حتى يُرد عليه، ويبقى معتمداً على فرعه الحالي
function advTabOf(p){return p.move?'pending':ADV_STEP[p.step][2];}
function advTab(t){ADV.tab=t;ADV.sel={};advRender();}
function advRender(){
  var d=ADV.d;if(ADV.camp===null)ADV.camp=d.current||'';
  var P=d.people.filter(advIn),sel=(d.camps||[]).filter(function(c){return c.id===ADV.camp;})[0],n=function(t){return P.filter(function(p){return advTabOf(p)===t;}).length;};
  if(!d.open&&!(d.camps&&d.people.length)){ADV.body.innerHTML=advBrands()+UI.empty('list','لا توجد حملة نشطة');return;}
  var num=function(v,l,t){return '<div class="adv-num'+(t&&v?' '+t:'')+'"><b>'+v+'</b><span>'+l+'</span></div>';};
  var h=advBrands()+advAlert(d)+advFilter(d)+'<div class="adv-top" style="--c:'+advB().color+'"><h2>'+esc(sel?sel.name:d.camps?'كل الحملات':d.name)+'</h2><div class="adv-nums">'+num(d.free,'كود متاح',d.free<10?'warn':'')+num(P.filter(function(p){return p.coded;}).length,'استلموا الكود')+
    num(P.filter(function(p){return p.step==='done';}).length,'فيديو معتمد')+num(P.filter(function(p){return p.step==='late'||p.step==='blocked';}).length,'لم ينشروا','warn')+'</div>'+
    (d.free<10?'<p>'+UI.icon('alert',16)+'الأكواد على وشك الانتهاء. يجب طلب ملف جديد من دعم أوردر.</p>':'')+'</div>';
  h+=advCamps(d,sel);
  h+='<div class="adv-tabs" role="tablist">'+ADV_TABS.map(function(t){var k=n(t[0]);return '<button role="tab" aria-selected="'+(t[0]===ADV.tab)+'" onclick="advTab(\''+t[0]+'\')"><b>'+k+'</b>'+t[1]+'</button>';}).join('')+'</div>';
  h+=advBar(P);
  var c=0;
  d.people.forEach(function(p,i){if(advIn(p)&&advTabOf(p)===ADV.tab)h+=advCard(p,i,c++);});
  if(!c)h+=UI.empty('list',ADV_EMPTY[ADV.tab]);
  ADV.body.innerHTML=h+(d.texts?UI.row(UI.btn({label:'المستبعدون ('+d.banned.length+')',icon:'ban',small:true,grow:true,variant:'soft',onclick:'advBanned()'})+UI.btn({label:'نصوص الرسائل',icon:'edit',small:true,grow:true,variant:'soft',onclick:'advTexts()'})):'')+UI.btn({label:'تحديث',icon:'refresh',variant:'ghost',block:true,onclick:'advInit(ADV.body)'});
}
function advCard(p,i,k){
  var st=p.move?['طلب تغيير الفرع','warn']:ADV_STEP[p.step],b=[],a=function(label,what,variant){b.push(UI.btn({label:label,small:true,variant:variant,onclick:'advSet('+i+',\''+what+'\',this)'}));};
  var h=UI.head(esc(p.name),esc(p.branch),UI.chip(st[0],st[1]));
  if(p.ban)h+=UI.note('مستبعد: '+esc(p.ban),'warn','alert');
  h+=UI.meta('<a href="https://www.tiktok.com/@'+encodeURIComponent(p.handle)+'" target="_blank" rel="noopener" dir="ltr">@'+esc(p.handle)+'</a> · <span dir="ltr">'+esc(p.phone)+'</span>'+(p.license?' · موثوق: '+esc(p.license):''),'user');
  if(!ADV.camp&&p.camp){var cn=ADV.d.camps.filter(function(c){return c.id===p.camp;})[0];if(cn)h+=UI.meta(esc(cn.name),'tag');}
  h+=UI.meta('سجّل '+advWhen(p.registered),'calendar');
  if(p.past)h+=UI.meta(p.past.codes?'من قبل: أخذ '+arC(p.past.codes,'كود',1)+'، والفيديوهات المنشورة: '+p.past.videos+(p.past.missed?'، ولم ينشر '+p.past.missed:''):'تسجيل سابق دون استلام كود','list');
  else h+=UI.meta('أول مشاركة','list');
  if(p.level)h+=UI.meta('معلن '+esc(p.level),'star');
  if(p.arrived)h+=UI.meta('وصل '+advWhen(p.arrived)+' · على بعد '+esc(p.distance)+' م · الصورة: '+esc(p.check),'pin');
  if(p.coded&&p.step!=='done')h+=UI.meta('مهلة الفيديو '+advWhen(p.deadline),'clock');
  if(/^https:\/\/([a-z]+\.)?tiktok\.com\//.test(p.video))h+=UI.meta('<a href="'+UI.attr(p.video)+'" target="_blank" rel="noopener">فتح الفيديو</a>'+(p.videoCheck?' · '+esc(p.videoCheck):'')+(p.views?' · المشاهدات: '+esc(p.views):''),'link');
  if(p.told&&p.told.indexOf(p.step+' ')===0)h+=UI.meta('فُتحت له رسالة واتساب '+advWhen(p.told.slice(p.step.length+1)),'whatsapp');
  if(p.notes)h+=UI.note(esc(p.notes),'warn','info');
  if(p.move){a('اعتماد الفرع الجديد','move_ok','ok');a('رفض تغيير الفرع','move_no','danger-soft');}
  if(p.step==='pending'||p.step==='rejected')a('اعتماد','accept','ok');
  if(p.step==='pending')a('رفض','reject','danger-soft');
  if(p.step==='arrive'&&!p.skip)a('تجاوز فحص الصورة','skip_photo','soft');
  if(ADV.d.branches&&(p.step==='pending'||p.step==='arrive'))b.push(UI.btn({label:'تغيير الفرع',icon:'pin',small:true,variant:'soft',onclick:'advBranch('+i+')'}));
  if(p.step==='review'){a('اعتماد الفيديو','video_ok','ok');a('رفض الفيديو','video_no','danger-soft');}
  if(p.photo)b.push(UI.btn({label:'صورة الوصول',small:true,variant:'soft',onclick:'advPhoto('+i+')'}));
  if(advMsg(p))b.push(UI.btn({label:p.step==='arrive'?'تبليغه بالاعتماد':'تذكيره عبر واتساب',icon:'whatsapp',small:true,variant:'soft',onclick:'advWa('+i+')'}));
  if(ADV.d.texts)b.push(p.ban?UI.btn({label:'إلغاء الاستبعاد',small:true,variant:'soft',onclick:'advFree('+i+',0,this)'}):UI.btn({label:'استبعاد',small:true,variant:'danger-soft',onclick:'advBan('+i+')'}));
  if(ADV.d.texts&&p.step==='pending')h='<label class="adv-sel"><input type="checkbox"'+(ADV.sel[advKey(p)]?' checked':'')+' onchange="advSel('+i+',this.checked)"/><span>تحديد</span></label>'+h;
  return UI.card('<div class="adv-card" id="adv-p'+i+'" tabindex="-1">'+h+'</div>'+(b.length?UI.row(b.join('')):''),{i:k});
}
// ══ نصوص الرسايل: الأساسي هنا، والفريق يعدّله لكل براند من «نصوص الرسايل» ══
var ADV_TXT={
  accept:'مرحباً {الاسم}، تم اعتماد طلبك في حملة {البراند}. عند وصولك {الفرع} الرجاء فتح الرابط والضغط على «وصلت» ليظهر كود الرصيد:\n{الرابط}',
  code:'مرحباً {الاسم}، تم استلام كود رصيد {البراند}، وبانتظار الفيديو قبل {المهلة}. الرجاء نشره وإرسال رابطه هنا:\n{الرابط}',
  late:'مرحباً {الاسم}، تم استلام كود رصيد {البراند} وانتهت المهلة ولم يصلنا الفيديو. نأمل إرسال رابطه هنا أو التواصل معنا.'
};
var ADV_TXT_L=[['accept','بعد الاعتماد'],['code','استلم الكود، بانتظار الفيديو'],['late','فاتت المهلة'],['refuse','النص الظاهر للمستبعد في صفحة التسجيل']];
// رابط كل حملة: رقمها يفتحها، واسمها بعده للقراءة بس. فلو تعدّل الاسم الرابط القديم يبقى يفتح
function advSlug(s){return String(s).replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,40).replace(/-+$/,'');}
function advLink(id){
  var c=(ADV.d.camps||[]).filter(function(x){return x.id===id&&x.state;})[0],q=ADV.b==='rshaf'?[]:['b='+ADV.b];
  if(c)q.push('c='+encodeURIComponent(c.id),'n='+advSlug(c.name));
  return new URL('ads/',location.href).href+(q.length?'?'+q.join('&'):'');
}
function advText(k){return (ADV.d.texts||{})[k]||ADV_TXT[k]||'';}
function advMsg(p){
  // اللي استبعده الفريق بنفسه ما نذكّره بفيديو
  var k=p.step==='arrive'?'accept':p.step==='code'?'code':p.step==='late'||(p.step==='blocked'&&p.coded&&(!p.ban||p.ban.indexOf('أخذ الكود وما نزّل')===0))?'late':'';
  if(!k)return '';
  var v={'الاسم':p.name,'البراند':advB().name,'الفرع':p.branch,'الرابط':advLink(p.camp),'الحملة':((ADV.d.camps||[]).filter(function(c){return c.id===p.camp;})[0]||{}).name||'','المهلة':p.deadline?advWhen(p.deadline):''};
  return advText(k).replace(/\{(الاسم|البراند|الحملة|الفرع|الرابط|المهلة)\}/g,function(_,x){return v[x];});
}
function advOpenWa(p,text){
  window.open('https://wa.me/966'+p.phone.slice(1)+'?text='+encodeURIComponent(text),'_blank','noopener');
  // نعلّم إن رسالته انفتحت، عشان زميل ثاني ما يكررها
  if(ADV.d.texts)advApi('team_told',{phone:p.phone,camp:p.camp}).then(function(v){p.told=v;if(!ADV.q)advRender();}).catch(function(){fbToast('فُتحت الرسالة، ولم يُحفظ التبليغ');});
}
function advWa(i){var p=ADV.d.people[i];advOpenWa(p,advMsg(p));}
function advTold(p){return !!p.told&&p.told.indexOf(p.step+' ')===0;}

// ══ الحملات: حالة كل حملة ورابطها باسمها ══
// حملة مختارة = سطرها بس، و«كل الحملات» = كلهم. سكربت قديم ما يرسل الحالة فما يطلع شي
function advCamps(d,sel){
  var L=(d.camps||[]).filter(function(c){return c.state&&(!sel||c.id===sel.id);});if(!L.length)return '';
  var on=d.camps.filter(function(c){return c.state==='on';});
  return '<div class="adv-camps">'+L.map(function(c){
    var i=d.camps.indexOf(c),n=d.people.filter(function(p){return p.camp===c.id;}).length;
    return '<div><p><b>'+esc(c.name)+'</b> '+UI.chip(ADV_CAMP[c.state][0],ADV_CAMP[c.state][1])+'<small>'+(c.last?(c.state==='ended'?'كان آخر يوم ':'آخر يوم ')+advDay(c.last):'بدون آخر يوم')+' · المسجلون: '+n+'</small></p>'+
      UI.row(UI.btn({label:'نسخ الرابط',icon:'link',small:true,variant:'soft',onclick:'advCopy('+i+')'})+UI.btn({label:'تعديل الاسم',icon:'edit',small:true,variant:'soft',onclick:'advCampEdit('+i+')'}))+'</div>';
  }).join('')+(on.length>1&&!sel?UI.note('توجد '+(on.length===2?'حملتان نشطتان':on.length+' حملات نشطة')+'. لكل حملة رابطها، لأن الرابط القديم بدون اسم يفتح «'+esc(on[0].name)+'».','warn','info'):'')+'</div>';
}
function advDay(s){return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(s+'T00:00:00Z'));}
async function advCopy(i){
  var u=advLink(ADV.d.camps[i].id);
  try{await navigator.clipboard.writeText(u);fbToast('تم نسخ رابط '+ADV.d.camps[i].name);}
  catch(e){showM('<div class="shtitle">رابط '+esc(ADV.d.camps[i].name)+'</div><textarea class="finp" rows="3" dir="ltr" readonly onfocus="this.select()">'+esc(u)+'</textarea><div class="fbrow"><button class="fok" onclick="closeM()">تم</button></div>');}
}
function advCampEdit(i){
  var c=ADV.d.camps[i];
  showM('<div class="shtitle">اسم الحملة</div>'+UI.note('يظهر الاسم في الرابط وصفحة المعلن وتبويب الحملات. الروابط السابقة تبقى صالحة.','neutral','info')+
    '<label class="adv-lbl" for="adv-cn">الاسم</label><input id="adv-cn" class="finp" maxlength="60" value="'+UI.attr(c.name)+'"/><div class="fbrow"><button class="fok" onclick="advCampGo('+i+',this)">حفظ</button><button class="fcancel" onclick="closeM()">إلغاء</button></div>');
}
async function advCampGo(i,b){
  var d=ADV.d,c=d.camps[i],v=document.getElementById('adv-cn').value.trim();if(!v){alert('اسم الحملة مطلوب');return;}
  if(v===c.name){closeM();return;}
  b.disabled=true;
  try{d.camps=await advApi('team_camp',{camp:c.id,name:v});if(d!==ADV.d)return;closeM();fbToast('تم حفظ الاسم');advRender();}
  catch(e){b.disabled=false;alert(e.message);}
}

// ══ الاعتماد الجماعي ══
function advKey(p){return p.camp+'|'+p.phone;}
function advSel(i,on){var k=advKey(ADV.d.people[i]);if(on)ADV.sel[k]=1;else delete ADV.sel[k];advRender();}
function advAll(on){ADV.sel={};if(on)ADV.d.people.forEach(function(p){if(advIn(p)&&p.step==='pending')ADV.sel[advKey(p)]=1;});advRender();}
function advBar(P){
  if(!ADV.d.texts)return '';
  if(ADV.tab==='pending'){
    var all=P.filter(function(p){return p.step==='pending';}).length,n=Object.keys(ADV.sel).length;if(!all)return '';
    return '<div class="adv-bar"><label class="adv-sel"><input type="checkbox"'+(n===all?' checked':'')+' onchange="advAll(this.checked)"/><span>تحديد الكل ('+all+')</span></label>'+UI.btn({label:n?'اعتماد المحدد ('+n+')':'اعتماد المحدد',small:true,variant:'ok',disabled:!n,onclick:'advBulk(this)'})+'</div>';
  }
  var step={active:'arrive',code:'code'}[ADV.tab],W=step?P.filter(function(p){return p.step===step&&!p.move;}):[],left=W.filter(function(p){return !advTold(p);}).length;
  if(!W.length)return '';
  return '<div class="adv-bar"><span>'+(left?(step==='arrive'?'لم تصلهم رسالة الاعتماد: ':'لم يصلهم تذكير الفيديو: ')+left:'تم فتح الرسالة للجميع')+'</span>'+(left?UI.btn({label:step==='arrive'?'تبليغ الجميع':'تذكير الجميع',icon:'whatsapp',small:true,variant:'ok',onclick:'advQueue(\''+step+'\')'}):'')+'</div>';
}
async function advBulk(b){
  var d=ADV.d,L=d.people.filter(function(p){return ADV.sel[advKey(p)]&&p.step==='pending';});
  if(!L.length||!confirm('اعتماد '+L.length+' من الطلبات؟'))return;
  b.disabled=true;
  try{
    var R=await advApi('team_bulk',{what:'accept',list:L.map(function(p){return {camp:p.camp,phone:p.phone,rev:p.rev};})}),ok=[];
    R.forEach(function(r){var i=d.people.findIndex(function(p){return p.camp===r.camp&&p.phone===r.phone;});if(r.ok&&i>=0){d.people[i]=Object.assign(r.person,{past:d.people[i].past,level:d.people[i].level});ok.push(d.people[i]);}});
    if(d!==ADV.d)return;
    ADV.sel={};
    if(ok.length<L.length)alert('تم اعتماد '+ok.length+' من '+L.length+'. تغيّرت حالة الباقي، الرجاء تحديث القائمة.');else fbToast('تم اعتماد '+ok.length);
    if(!ok.length){advRender();return;}
    advBell();ADV.tab='active';advRender();advStartQ(ok);
  }catch(e){b.disabled=false;alert(e.message);}
}
// ══ طابور الرسايل: ضغطة لكل شخص، والواتساب يفتح برسالته جاهزة ══
function advQueue(step){advStartQ(ADV.d.people.filter(function(p){return advIn(p)&&p.step===step&&!p.move&&!advTold(p);}));}
function advStartQ(list){ADV.q={list:list,at:0,sent:0};advStep();}
function advStep(){
  var q=ADV.q,p=q.list[q.at];
  if(!p){showM('<div class="shtitle">اكتملت الرسائل</div>'+UI.note('الرسائل المفتوحة: '+q.sent+' من '+q.list.length+'.'+(q.sent<q.list.length?' تبقى الرسائل المتجاوزة في القائمة ويمكن الرجوع إليها.':''),q.sent<q.list.length?'warn':'ok','check')+'<div class="fbrow"><button class="fok" onclick="advEndQ()">تم</button></div>');return;}
  showM('<div class="shtitle">رسالة '+(q.at+1)+' من '+q.list.length+'</div>'+UI.head(esc(p.name),esc(p.branch),'<span dir="ltr">'+esc(p.phone)+'</span>')+
    '<label class="adv-lbl" for="adv-q">نص رسالته، والتعديل يخصه فقط</label><textarea id="adv-q" class="finp" rows="7">'+esc(advMsg(p))+'</textarea>'+
    '<div class="fbrow"><button class="fok" onclick="advSendQ()">'+UI.icon('whatsapp',18)+' فتح الواتساب والإرسال</button><button class="fcancel" onclick="advNextQ()">تخطٍّ</button></div><button class="fcancel adv-wide" onclick="advEndQ()">متابعة لاحقاً</button>');
}
function advSendQ(){
  var q=ADV.q,t=document.getElementById('adv-q').value.trim();if(!t){alert('الرسالة فارغة');return;}
  advOpenWa(q.list[q.at],t);q.sent++;advNextQ();
}
function advNextQ(){ADV.q.at++;advStep();}
function advEndQ(){ADV.q=null;closeM();advRender();}

// ══ الاستبعاد ══
// اللي حاول يسجّل وهو مستبعد آخر 7 أيام يطلع فوق بالأصفر
function advAlert(d){
  var now=Date.now(),L=(d.banned||[]).filter(function(x){return x.last&&now-new Date(x.last.replace(' ','T')+':00+03:00')<7*864e5;}).sort(function(a,b){return a.last<b.last?1:-1;});
  if(!L.length)return '';
  return '<div class="adv-warn" role="status">'+UI.icon('alert',18)+'<div><b>'+(L.length===1?'مستبعد حاول التسجيل':'عدد المستبعدين الذين حاولوا التسجيل: '+L.length)+'</b>'+L.slice(0,3).map(function(x){return '<p>'+advWho(x)+' · '+advWhen(x.last)+(x.tries>1?' · المحاولات: '+x.tries:'')+'<br/>السبب: '+esc(x.reason)+'</p>';}).join('')+(L.length>3?'<p>والباقي في «المستبعدون».</p>':'')+'</div></div>';
}
function advWho(x){return [x.handle?'<span dir="ltr">@'+esc(String(x.handle).replace(/^@/,''))+'</span>':'',x.phone?'<span dir="ltr">'+esc(x.phone)+'</span>':''].filter(String).join(' · ');}
function advBan(i){
  var p=ADV.d.people[i];
  showM('<div class="shtitle">استبعاد '+esc(p.name)+'</div>'+UI.note('لا يمكنه التسجيل في حملات '+advB().name+' القادمة، بالرقم أو بالحساب. ويمكن إلغاء الاستبعاد في أي وقت.','neutral','info')+
    '<label class="adv-lbl" for="adv-why">السبب (يظهر للفريق فقط)</label><input id="adv-why" class="finp" maxlength="150" placeholder="مثال: عدم الالتزام بالمتفق عليه"/><div class="fbrow"><button class="fok" onclick="advBanGo('+i+',this)">استبعاد</button><button class="fcancel" onclick="closeM()">إلغاء</button></div>');
}
async function advBanGo(i,b){
  var p=ADV.d.people[i],why=document.getElementById('adv-why').value.trim();if(!why){alert('السبب مطلوب، ليطلع عليه الفريق');return;}
  b.disabled=true;
  try{await advApi('team_ban',{list:[{phone:p.phone,handle:p.handle,reason:why}]});closeM();fbToast('تم الاستبعاد');advReload();}
  catch(e){b.disabled=false;alert(e.message);}
}
// نحدّث القائمة ونبقى على نفس التبويب
// الطلب المعالج يختفي من الجرس مباشرة
function advBell(){if(window.ibRefresh)ibRefresh('adv');}
async function advReload(){advBell();var b=ADV.b;try{var d=await advApi('team_list');if(b===ADV.b){ADV.d=d;advRender();}}catch(e){alert(e.message);}}
async function advFree(i,fromList,b){
  var x=fromList?ADV.d.banned[i]:ADV.d.people[i];
  if(!confirm('إلغاء الاستبعاد؟ يصبح التسجيل في الحملات متاحاً له من جديد.'))return;
  b.disabled=true;
  try{var r=await advApi('team_unban',{phone:x.phone,handle:x.handle});ADV.d.banned=r.banned;fbToast('تم إلغاء الاستبعاد');if(fromList)advBanned();advReload();}
  catch(e){b.disabled=false;alert(e.message);}
}
function advBanned(){
  var L=ADV.d.banned;
  showM('<div class="shtitle">المستبعدون من حملات '+advB().name+'</div><div class="adv-list">'+(L.length?L.map(function(x,i){return '<div><p>'+advWho(x)+'<small>'+esc(x.reason)+(x.date?' · '+advWhen(x.date):'')+(x.bad?'<br/><span class="ui-warn-t">الحساب أو الرقم غير صحيح في الشيت، فلا يُطبّق الاستبعاد</span>':'')+'</small></p>'+UI.btn({label:'إلغاء الاستبعاد',small:true,variant:'soft',onclick:'advFree('+i+',1,this)'})+'</div>';}).join(''):UI.empty('list','لا يوجد مستبعدون'))+'</div>'+
    '<label class="adv-lbl" for="adv-old">إضافة مستبعدين من حملات سابقة: كل شخص في سطر، جواله أو حسابه، ثم السبب</label><textarea id="adv-old" class="finp" rows="4" placeholder="@username لم ينشر الفيديو\n05XXXXXXXX السبب"></textarea>'+
    '<div class="fbrow"><button class="fok" onclick="advOld(this)">إضافة</button><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}
// «05XXXXXXXX @user السبب» بأي ترتيب. السطر اللي ما فيه جوال ولا يوزر يرجع في bad
function advParse(text){
  var out=[],bad=[];
  String(text).split(/\n/).forEach(function(l){
    l=l.replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}).replace(/[\u200e\u200f\u202a-\u202e]/g,'').trim();if(!l)return;
    var x={phone:'',handle:'',reason:''},r=l;
    var u=r.match(/(?:https?:\/\/)?(?:www\.)?tiktok\.com\/@([\w.]+)\S*/i)||r.match(/@([\w.]{2,24})/);if(u){x.handle=u[1];r=r.replace(u[0],' ');}
    var m=r.match(/(?:^|[^\d])((?:(?:\+|00)?966[\s-]?)?0?5(?:[\s-]?\d){8})(?!\d)/);if(m){x.phone=m[1];r=r.replace(m[1],' ');}
    if(!x.handle&&!x.phone){u=r.match(/^([a-z0-9._]{2,24})(?=[\s,،]|$)/i);if(u&&/[a-z]/i.test(u[1])){x.handle=u[1];r=r.replace(u[1],' ');}}
    x.reason=r.replace(/^[\s,،:\-|]+|[\s,،:\-|]+$/g,'').replace(/\s+/g,' ');
    if(x.phone||x.handle)out.push(x);else bad.push(l);
  });
  return {list:out,bad:bad};
}
async function advOld(b){
  var r=advParse(document.getElementById('adv-old').value);
  if(r.bad.length){alert('سطور بدون جوال أو حساب واضح:\n'+r.bad.slice(0,5).join('\n'));return;}
  if(!r.list.length){alert('المطلوب جوال أو حساب واحد على الأقل');return;}
  if(!confirm('استبعاد '+r.list.length+' من حملات '+advB().name+'؟'))return;
  b.disabled=true;
  try{var x=await advApi('team_ban',{list:r.list.map(function(o){return {phone:o.phone,handle:o.handle,reason:o.reason||'من حملات سابقة'};})});ADV.d.banned=x.banned;advBanned();
    fbToast('المضافون: '+x.added+(x.already?'، والموجودون من قبل: '+x.already:'')+(x.bad?'، ومن رقمه أو حسابه غير صحيح: '+x.bad:''));advReload();}
  catch(e){b.disabled=false;alert(e.message);}
}
function advTexts(){
  showM('<div class="shtitle">نصوص رسائل '+advB().name+'</div>'+UI.note('هذه الكلمات تتغيّر تلقائياً لكل شخص: {الاسم} {البراند} {الحملة} {الفرع} {الرابط} {المهلة}. مسح النص كاملاً يرجع النص الأساسي.','neutral','info')+
    ADV_TXT_L.map(function(t){return '<label class="adv-lbl" for="adv-t-'+t[0]+'">'+t[1]+'</label><textarea id="adv-t-'+t[0]+'" class="finp" rows="4">'+esc(advText(t[0]))+'</textarea>';}).join('')+
    '<div class="fbrow"><button class="fok" onclick="advTextsGo(this)">حفظ</button><button class="fcancel" onclick="closeM()">إلغاء</button></div>');
}
async function advTextsGo(b){
  b.disabled=true;var d=ADV.d;
  try{
    for(var i=0;i<ADV_TXT_L.length;i++){var k=ADV_TXT_L[i][0],v=document.getElementById('adv-t-'+k).value.trim();if(v!==advText(k))d.texts[k]=await advApi('team_text',{key:k,text:v});}
    closeM();fbToast('تم حفظ النصوص');
  }catch(e){b.disabled=false;alert(e.message);}
}
async function advSet(i,what,b){
  var p=ADV.d.people[i];
  if(/reject|_no$/.test(what)&&!confirm('تأكيد الرفض؟'))return;
  b.disabled=true;var d=ADV.d;
  try{d.people[i]=Object.assign(await advApi('team_set',{phone:p.phone,camp:p.camp,what:what,rev:p.rev}),{past:p.past,level:p.level});if(d===ADV.d)advRender();fbToast('تم الحفظ');advBell();}
  catch(e){b.disabled=false;alert(e.message);}
}
// الفرع يتغيّر لين ياخذ الكود. المعلن يغيّره بنفسه قبل الاعتماد، وبعده الفريق من هنا
function advBranch(i){
  var p=ADV.d.people[i];
  showM('<div class="shtitle">فرع '+esc(p.name)+'</div>'+UI.note(p.step==='arrive'?'يجب تبليغه بعد الحفظ، لأن الكود يظهر داخل الفرع الجديد فقط.':'يتغيّر الفرع في الطلب نفسه، ويبقى بانتظار الاعتماد.','neutral','info')+
    '<label class="adv-lbl" for="adv-br">الفرع</label><select id="adv-br" class="finp">'+ADV.d.branches.map(function(x){return '<option value="'+UI.attr(x)+'"'+(x===p.branch?' selected':'')+'>'+esc(x)+'</option>';}).join('')+'</select><div class="fbrow"><button class="fok" onclick="advBranchGo('+i+',this)">حفظ</button><button class="fcancel" onclick="closeM()">إلغاء</button></div>');
}
async function advBranchGo(i,b){
  var d=ADV.d,p=d.people[i],v=document.getElementById('adv-br').value;
  if(v===p.branch){closeM();return;}
  b.disabled=true;
  try{d.people[i]=Object.assign(await advApi('team_set',{phone:p.phone,camp:p.camp,what:'branch',branch:v,rev:p.rev}),{past:p.past,level:p.level});if(d!==ADV.d)return;closeM();fbToast('تغيير الفرع إلى '+v);advRender();advBell();}
  catch(e){b.disabled=false;alert(e.message);}
}
async function advPhoto(i){
  showM('<div class="shtitle">صورة الوصول</div><div class="load-st">جارٍ التحميل...</div>');
  try{var src=await advApi('team_photo',{phone:ADV.d.people[i].phone,camp:ADV.d.people[i].camp});showM('<div class="shtitle">صورة الوصول</div><img src="'+UI.attr(src)+'" alt="صورة الوصول" style="width:100%;border-radius:14px"/><div class="fbrow"><button class="fok" onclick="closeM()">تم</button></div>');}
  catch(e){closeM();alert(e.message);}
}
