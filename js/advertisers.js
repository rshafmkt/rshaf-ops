// ══════════════════════════════════════════════════════════════
// معلنين تيك توك: اعتماد المعلنين ومتابعتهم لين ينزل الفيديو
// البيانات في شيت خاص خارج Firebase، والسكربت (ads/AdvertiserCodes.gs) يتأكد من جلسة المستخدم وصلاحيته قبل أي رد.
// رسائل الواتساب تفتح جاهزة، والموظف يضغط إرسال من جواله.
// ══════════════════════════════════════════════════════════════
var ADV={d:null,body:null,tab:'pending'};
var ADV_TABS=[['pending','طلبات'],['active','معتمدين'],['code','معهم الكود'],['review','فيديوهات'],['closed','مقفلة']];
var ADV_STEP={pending:['بانتظار الاعتماد','warn','pending'],arrive:['معتمد، ما وصل الفرع','info','active'],code:['أخذ الكود، ننتظر الفيديو','warn','code'],late:['فاتت المهلة','bad','code'],
  review:['الفيديو للمراجعة','info','review'],done:['مكتمل','ok','closed'],rejected:['مرفوض','neutral','closed'],blocked:['مقيد','bad','closed']};
var ADV_EMPTY={pending:'ما فيه طلبات تنتظر الاعتماد',active:'ما فيه معتمدين ينتظرون زيارة الفرع',code:'ما فيه أحد معه كود الحين',review:'ما فيه فيديوهات تنتظر المراجعة',closed:'ما فيه أحد اكتمل أو انرفض'};
// 2026-12-22 21:00 ← الثلاثاء 22 ديسمبر، 9:00 م
function advWhen(s){
  var m=/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)/.exec(s||'');if(!m)return esc(s||'');
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit'}).format(new Date(m[1]+'T'+m[2]+':00+03:00'));
}
async function advApi(action,data){
  var r;
  try{r=await (await fetch(window.ADS_API,{method:'POST',body:JSON.stringify(Object.assign({action:action,idToken:await _authToken()},data))})).json();}
  catch(e){throw new Error('تعذّر الاتصال، حاول مرة ثانية');}
  if(!r.ok)throw new Error(r.error);
  return r.data;
}
async function advInit(body){
  ADV.body=body;
  if(!window.ADS_API){body.innerHTML=UI.empty('link','القسم جاهز وينتظر ربط شيت المعلنين');return;}
  body.innerHTML='<div class="load-st">جاري التحميل...</div>';
  try{ADV.d=await advApi('team_list');advRender();}
  catch(e){body.innerHTML=UI.empty('alert',esc(e.message))+UI.btn({label:'حاول مرة ثانية',variant:'soft',block:true,onclick:'advInit(ADV.body)'});}
}
function advTab(t){ADV.tab=t;advRender();}
function advRender(){
  var d=ADV.d,P=d.people,n=function(t){return P.filter(function(p){return ADV_STEP[p.step][2]===t;}).length;};
  if(!d.open){ADV.body.innerHTML=UI.empty('list','ما فيه حملة شغالة');return;}
  var num=function(v,l,t){return '<div class="adv-num'+(t&&v?' '+t:'')+'"><b>'+v+'</b><span>'+l+'</span></div>';};
  var h='<div class="adv-top"><h2>'+esc(d.name)+'</h2><div class="adv-nums">'+num(d.free,'كود متاح',d.free<10?'warn':'')+num(P.filter(function(p){return p.coded;}).length,'أخذوا الكود')+
    num(P.filter(function(p){return p.step==='done';}).length,'فيديو معتمد')+num(P.filter(function(p){return p.step==='late'||p.step==='blocked';}).length,'ما نزّلوا','warn')+'</div>'+
    (d.free<10?'<p>'+UI.icon('alert',16)+'الأكواد قربت تخلص. اطلبوا ملف جديد من دعم أوردر.</p>':'')+'</div>';
  h+='<div class="adv-tabs" role="tablist">'+ADV_TABS.map(function(t){var k=n(t[0]);return '<button role="tab" aria-selected="'+(t[0]===ADV.tab)+'" onclick="advTab(\''+t[0]+'\')"><b>'+k+'</b>'+t[1]+'</button>';}).join('')+'</div>';
  var c=0;
  P.forEach(function(p,i){if(ADV_STEP[p.step][2]===ADV.tab)h+=advCard(p,i,c++);});
  if(!c)h+=UI.empty('list',ADV_EMPTY[ADV.tab]);
  ADV.body.innerHTML=h+UI.btn({label:'تحديث',icon:'refresh',variant:'ghost',block:true,onclick:'advInit(ADV.body)'});
}
function advCard(p,i,k){
  var st=ADV_STEP[p.step],b=[],a=function(label,what,variant){b.push(UI.btn({label:label,small:true,variant:variant,onclick:'advSet('+i+',\''+what+'\',this)'}));};
  var h=UI.head(esc(p.name),esc(p.branch),UI.chip(st[0],st[1]));
  h+=UI.meta('<a href="https://www.tiktok.com/@'+encodeURIComponent(p.handle)+'" target="_blank" rel="noopener" dir="ltr">@'+esc(p.handle)+'</a> · <span dir="ltr">'+esc(p.phone)+'</span>'+(p.license?' · موثوق: '+esc(p.license):''),'user');
  h+=UI.meta('سجّل '+advWhen(p.registered),'calendar');
  if(p.past)h+=UI.meta(p.past.codes?'من قبل: أخذ '+p.past.codes+' كود، ونزّل '+p.past.videos+' فيديو'+(p.past.missed?'، وما نزّل '+p.past.missed:''):'سجّل من قبل وما أخذ كود','list');
  else h+=UI.meta('أول مشاركة','list');
  if(p.level)h+=UI.meta('معلن '+esc(p.level),'star');
  if(p.arrived)h+=UI.meta('وصل '+advWhen(p.arrived)+' · على بعد '+esc(p.distance)+' متر · الصورة: '+esc(p.check),'pin');
  if(p.coded&&p.step!=='done')h+=UI.meta('مهلة الفيديو '+advWhen(p.deadline),'clock');
  if(/^https:\/\/([a-z]+\.)?tiktok\.com\//.test(p.video))h+=UI.meta('<a href="'+UI.attr(p.video)+'" target="_blank" rel="noopener">افتح الفيديو</a>'+(p.videoCheck?' · '+esc(p.videoCheck):'')+(p.views?' · '+esc(p.views)+' مشاهدة':''),'link');
  if(p.notes)h+=UI.note(esc(p.notes),'warn','info');
  if(p.step==='pending'||p.step==='rejected')a('اعتماد','accept','ok');
  if(p.step==='pending')a('رفض','reject','danger-soft');
  if(p.step==='arrive'&&!p.skip)a('تجاوز فحص الصورة','skip_photo','soft');
  if(p.step==='review'){a('اعتماد الفيديو','video_ok','ok');a('رفض الفيديو','video_no','danger-soft');}
  if(p.photo)b.push(UI.btn({label:'صورة الوصول',small:true,variant:'soft',onclick:'advPhoto('+i+')'}));
  if(advMsg(p))b.push(UI.btn({label:p.step==='arrive'?'بلّغه بالاعتماد':'ذكّره واتساب',icon:'whatsapp',small:true,variant:'soft',onclick:'advWa('+i+')'}));
  return UI.card('<div class="adv-card">'+h+'</div>'+(b.length?UI.row(b.join('')):''),{i:k});
}
function advMsg(p){
  var link=new URL('ads/',location.href).href;
  if(p.step==='arrive')return 'هلا '+p.name+'، اعتمدنا طلبك في حملة رشف. لما توصل '+p.branch+' افتح الرابط واضغط «وصلت» عشان يطلع لك كود الرصيد:\n'+link;
  if(p.step==='code')return 'هلا '+p.name+'، استلمت كود رصيد رشف وننتظر الفيديو قبل '+p.deadline+'. نزّله والصق رابطه هنا:\n'+link;
  if(p.step==='late'||p.step==='blocked')return 'هلا '+p.name+'، استلمت كود رصيد رشف وانتهت المهلة وما وصلنا الفيديو. نرجو ترسل لنا رابطه هنا أو تتواصل معنا.';
  return '';
}
function advWa(i){var p=ADV.d.people[i];window.open('https://wa.me/966'+p.phone.slice(1)+'?text='+encodeURIComponent(advMsg(p)),'_blank','noopener');}
async function advSet(i,what,b){
  var p=ADV.d.people[i];
  if(/reject|_no$/.test(what)&&!confirm('متأكد من الرفض؟'))return;
  b.disabled=true;
  try{ADV.d.people[i]=Object.assign(await advApi('team_set',{phone:p.phone,what:what}),{past:p.past,level:p.level});advRender();fbToast('انحفظ');}
  catch(e){b.disabled=false;alert(e.message);}
}
async function advPhoto(i){
  showM('<div class="shtitle">صورة الوصول</div><div class="load-st">جاري التحميل...</div>');
  try{var src=await advApi('team_photo',{phone:ADV.d.people[i].phone});showM('<div class="shtitle">صورة الوصول</div><img src="'+UI.attr(src)+'" alt="صورة الوصول" style="width:100%;border-radius:14px"/><div class="fbrow"><button class="fok" onclick="closeM()">تم</button></div>');}
  catch(e){closeM();alert(e.message);}
}
