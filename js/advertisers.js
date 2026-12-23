// ══════════════════════════════════════════════════════════════
// معلنين تيك توك: اعتماد المعلنين ومتابعتهم لين ينزل الفيديو
// البيانات في شيت خاص خارج Firebase، والسكربت (ads/AdvertiserCodes.gs) يتأكد من جلسة المستخدم وصلاحيته قبل أي رد.
// رسائل الواتساب تفتح جاهزة، والموظف يضغط إرسال من جواله.
// ══════════════════════════════════════════════════════════════
// كل براند له سكربت وشيت لحاله (ads/config.js)، وما تختلط بياناتهم
var ADV={d:null,body:null,tab:'pending',b:'rshaf',camp:null,month:''};
function advB(){return window.ADS_BRANDS[ADV.b];}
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
  try{r=await (await fetch(advB().api,{method:'POST',body:JSON.stringify(Object.assign({action:action,idToken:await _authToken()},data))})).json();}
  catch(e){throw new Error('تعذّر الاتصال، حاول مرة ثانية');}
  if(!r.ok)throw new Error(r.error);
  return r.data;
}
function advBrands(){
  return '<div class="adv-brands">'+Object.keys(window.ADS_BRANDS).map(function(k){var x=window.ADS_BRANDS[k];
    return '<button style="--c:'+x.color+'" aria-pressed="'+(k===ADV.b)+'" aria-label="'+x.name+'" onclick="advBrand(\''+k+'\')"><img src="img/brands/'+x.logo+'" alt=""/></button>';}).join('')+'</div>';
}
function advBrand(k){ADV.b=k;ADV.tab='pending';ADV.camp=null;ADV.month='';advInit(ADV.body);}
async function advInit(body){
  var b=ADV.b;ADV.body=body;ADV.d=null;
  if(!advB().api){body.innerHTML=advBrands()+UI.empty('link','صفحة '+advB().name+' جاهزة وتنتظر ربط شيتها');return;}
  body.innerHTML=advBrands()+'<div class="load-st">جاري التحميل...</div>';
  // لو بدّل البراند والرد في الطريق، الرد القديم ما ينعرض تحت براند ثاني
  try{var d=await advApi('team_list');if(b!==ADV.b)return;ADV.d=d;advRender();}
  catch(e){if(b===ADV.b)body.innerHTML=advBrands()+UI.empty('alert',esc(e.message))+UI.btn({label:'حاول مرة ثانية',variant:'soft',block:true,onclick:'advInit(ADV.body)'});}
}
// الفلتر: الحملة والشهر (شهر التسجيل). null = الحملة الشغالة أول ما يفتح
function advPick(k,v){ADV[k]=v;advRender();}
function advIn(p){return (!ADV.camp||!p.camp||p.camp===ADV.camp)&&(!ADV.month||p.registered.slice(0,7)===ADV.month);}
function advFilter(d){
  if(!d.camps)return ''; // سكربت قديم يرسل الحملة الشغالة بس
  var ms={};d.people.forEach(function(p){if(p.registered)ms[p.registered.slice(0,7)]=1;});if(ADV.month)ms[ADV.month]=1;
  var opt=function(v,t,on){return '<option value="'+UI.attr(v)+'"'+(on?' selected':'')+'>'+esc(t)+'</option>';};
  var mn=function(m){return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(m+'-15T00:00:00Z'));};
  return '<div class="adv-filter"><label>الحملة<select class="finp" onchange="advPick(\'camp\',this.value)">'+opt('','كل الحملات',!ADV.camp)+d.camps.map(function(c){return opt(c.id,c.name+(c.id===d.current?' (شغالة)':''),c.id===ADV.camp);}).join('')+'</select></label>'+
    '<label>الشهر<select class="finp" onchange="advPick(\'month\',this.value)">'+opt('','كل الشهور',!ADV.month)+Object.keys(ms).sort().reverse().map(function(m){return opt(m,mn(m),m===ADV.month);}).join('')+'</select></label></div>';
}
function advTab(t){ADV.tab=t;advRender();}
function advRender(){
  var d=ADV.d;if(ADV.camp===null)ADV.camp=d.current||'';
  var P=d.people.filter(advIn),sel=(d.camps||[]).filter(function(c){return c.id===ADV.camp;})[0],n=function(t){return P.filter(function(p){return ADV_STEP[p.step][2]===t;}).length;};
  if(!d.open&&!(d.camps&&d.people.length)){ADV.body.innerHTML=advBrands()+UI.empty('list','ما فيه حملة شغالة');return;}
  var num=function(v,l,t){return '<div class="adv-num'+(t&&v?' '+t:'')+'"><b>'+v+'</b><span>'+l+'</span></div>';};
  var h=advBrands()+advFilter(d)+'<div class="adv-top" style="--c:'+advB().color+'"><h2>'+esc(sel?sel.name:d.camps?'كل الحملات':d.name)+'</h2><div class="adv-nums">'+num(d.free,'كود متاح',d.free<10?'warn':'')+num(P.filter(function(p){return p.coded;}).length,'أخذوا الكود')+
    num(P.filter(function(p){return p.step==='done';}).length,'فيديو معتمد')+num(P.filter(function(p){return p.step==='late'||p.step==='blocked';}).length,'ما نزّلوا','warn')+'</div>'+
    (d.free<10?'<p>'+UI.icon('alert',16)+'الأكواد قربت تخلص. اطلبوا ملف جديد من دعم أوردر.</p>':'')+'</div>';
  h+='<div class="adv-tabs" role="tablist">'+ADV_TABS.map(function(t){var k=n(t[0]);return '<button role="tab" aria-selected="'+(t[0]===ADV.tab)+'" onclick="advTab(\''+t[0]+'\')"><b>'+k+'</b>'+t[1]+'</button>';}).join('')+'</div>';
  var c=0;
  d.people.forEach(function(p,i){if(advIn(p)&&ADV_STEP[p.step][2]===ADV.tab)h+=advCard(p,i,c++);});
  if(!c)h+=UI.empty('list',ADV_EMPTY[ADV.tab]);
  ADV.body.innerHTML=h+UI.btn({label:'تحديث',icon:'refresh',variant:'ghost',block:true,onclick:'advInit(ADV.body)'});
}
function advCard(p,i,k){
  var st=ADV_STEP[p.step],b=[],a=function(label,what,variant){b.push(UI.btn({label:label,small:true,variant:variant,onclick:'advSet('+i+',\''+what+'\',this)'}));};
  var h=UI.head(esc(p.name),esc(p.branch),UI.chip(st[0],st[1]));
  h+=UI.meta('<a href="https://www.tiktok.com/@'+encodeURIComponent(p.handle)+'" target="_blank" rel="noopener" dir="ltr">@'+esc(p.handle)+'</a> · <span dir="ltr">'+esc(p.phone)+'</span>'+(p.license?' · موثوق: '+esc(p.license):''),'user');
  if(!ADV.camp&&p.camp){var cn=ADV.d.camps.filter(function(c){return c.id===p.camp;})[0];if(cn)h+=UI.meta(esc(cn.name),'tag');}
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
  var n=advB().name,link=new URL('ads/'+(ADV.b==='rshaf'?'':'?b='+ADV.b),location.href).href;
  if(p.step==='arrive')return 'هلا '+p.name+'، اعتمدنا طلبك في حملة '+n+'. لما توصل '+p.branch+' افتح الرابط واضغط «وصلت» عشان يطلع لك كود الرصيد:\n'+link;
  if(p.step==='code')return 'هلا '+p.name+'، استلمت كود رصيد '+n+' وننتظر الفيديو قبل '+p.deadline+'. نزّله والصق رابطه هنا:\n'+link;
  if(p.step==='late'||p.step==='blocked')return 'هلا '+p.name+'، استلمت كود رصيد '+n+' وانتهت المهلة وما وصلنا الفيديو. نرجو ترسل لنا رابطه هنا أو تتواصل معنا.';
  return '';
}
function advWa(i){var p=ADV.d.people[i];window.open('https://wa.me/966'+p.phone.slice(1)+'?text='+encodeURIComponent(advMsg(p)),'_blank','noopener');}
async function advSet(i,what,b){
  var p=ADV.d.people[i];
  if(/reject|_no$/.test(what)&&!confirm('متأكد من الرفض؟'))return;
  b.disabled=true;var d=ADV.d;
  try{d.people[i]=Object.assign(await advApi('team_set',{phone:p.phone,camp:p.camp,what:what}),{past:p.past,level:p.level});if(d===ADV.d)advRender();fbToast('انحفظ');}
  catch(e){b.disabled=false;alert(e.message);}
}
async function advPhoto(i){
  showM('<div class="shtitle">صورة الوصول</div><div class="load-st">جاري التحميل...</div>');
  try{var src=await advApi('team_photo',{phone:ADV.d.people[i].phone,camp:ADV.d.people[i].camp});showM('<div class="shtitle">صورة الوصول</div><img src="'+UI.attr(src)+'" alt="صورة الوصول" style="width:100%;border-radius:14px"/><div class="fbrow"><button class="fok" onclick="closeM()">تم</button></div>');}
  catch(e){closeM();alert(e.message);}
}
