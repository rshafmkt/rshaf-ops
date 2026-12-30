// ══════════════════════════════════════════════════════════════
// الإضافة 1: دليل التشغيل («اسأل الدليل») — للإدارة بس
// - يشوفه المدير العام، والقسم الإداري (محاسب، تسويق، موارد بشرية...)، واللي علّم له المدير العام قسم «دليل التشغيل» (manual).
//   مشرفين الفروع ويوزرات الشفت وموظفين الفروع ما يشوفونه، لا في الشاشة ولا في قواعد الأمان.
// - policies/{all | نوع المستخدم} = {version, at, sections:[{n,t,x}]}: نسخة مشتركة، ونسخة لكل قسم لو انضافت. كل واحد يقرا المشتركة ونسخة قسمه.
//   النسخة القديمة تنتقل لـ policyArchive (المدير العام بس).
// - السؤال: بحث داخل بنود الدليل في الجهاز نفسه (ما يطلع نص الدليل لأي خدمة خارجية). يعرض البنود الأقرب برقمها، وما يألّف جواب.
// - اللي ما لقى جواب يرسل سؤاله: policyQuestions/{id} = {byId, byName, dept, question, at, status:'new'|'answered', answer, answeredAt}
// ══════════════════════════════════════════════════════════════
var _mn={body:null,tab:'ask',docs:[],qs:[],q:'',draft:null};
function mnCan(){return curRole==='super'||(curRole==='supervisor'&&!!curUser&&(isAdminKind(curUser)||(curUser.modules||[]).indexOf('manual')!==-1));}
function _mnDept(){return curUser?_ciDeptOf(curUser):'';}
function _mnDeptName(id){if(id==='all')return 'الدليل المشترك';var d=_ciDepts().find(function(x){return x.id===id;});return 'دليل '+(d?d.name:id);}

// ── النص ← بنود ──
// عنوان البند: سطر يبدأ بـ # ، أو رقم مركّب (4.2). لو فيه سطر واحد يبدأ بـ # نعتمد عليه بس.
var _MN_NUM=/^(?:(?:البند|المادة|الفصل|القسم)\s+)?([0-9]+(?:[.\-][0-9]+)*)[\s.:)\-–ـ]*(.*)$/;
function _mnDigits(s){return String(s||'').replace(/[٠-٩]/g,function(c){return '٠١٢٣٤٥٦٧٨٩'.indexOf(c);});}
function mnParse(txt){
  var L=String(txt||'').replace(/\r/g,'').split('\n'),hash=L.some(function(l){return /^\s*#/.test(l);}),out=[],cur=null;
  L.forEach(function(l){
    var raw=l.trim(),s=_mnDigits(raw.replace(/^#+\s*/,'')),m=s.match(_MN_NUM);
    var isH=hash?/^#/.test(raw):!!(m&&/[.\-]/.test(m[1])&&m[2]&&m[2].length<=90);
    if(isH){cur={n:m?m[1]:'',t:(m?m[2]:s).trim(),x:''};if(!cur.t)cur.t=cur.n;out.push(cur);return;}
    if(!cur){if(!raw)return;cur={n:'',t:'مقدمة',x:''};out.push(cur);}
    cur.x+=(cur.x?'\n':'')+raw;
  });
  out.forEach(function(s){s.x=s.x.replace(/\n{3,}/g,'\n\n').trim();});
  return out;
}
function mnText(secs){return (secs||[]).map(function(s){return '# '+(s.n&&s.n!==s.t?s.n+' ':'')+s.t+'\n'+s.x;}).join('\n\n');}

// ── البحث ──
var _MN_STOP=' في من على الى عن مع او ثم هل كيف وش ايش شنو متى وين اين ما ماذا هو هي هذا هذه ذا اذا لو كم اللي الذي التي يكون نسوي اسوي لازم ابغى ابي عشان انا احنا حق كل بعد قبل ';
function mnNorm(s){return _mnDigits(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\u0621-\u064Aa-z0-9.]+/g,' ').trim();}
function _mnStem(w){
  w=w.replace(/^[.]+|[.]+$/g,'');
  if(/^[\u0621-\u064A]+$/.test(w)){
    if(w.length>4)w=w.replace(/^(وال|بال|كال|فال|لل|ال)/,'');
    if(w.length>4)w=w.replace(/(ات|ين|ون|ها|هم|ه)$/,'');
  }
  return w;
}
function _mnWords(s){return mnNorm(s).split(' ').filter(function(w){return w&&_MN_STOP.indexOf(' '+w+' ')<0;}).map(_mnStem).filter(function(w){return w.length>1||/\d/.test(w);});}
// يرجّع البنود الأقرب: كل كلمة من السؤال في العنوان = 3، في النص = 1، والكلمة النادرة في الدليل أثقل
function mnSearch(q,secs,max){
  var ws=_mnWords(q).filter(function(w,i,a){return a.indexOf(w)===i;});if(!ws.length)return [];
  var ix=secs.map(function(s){return {s:s,t:_mnWords(s.n+' '+s.t),x:_mnWords(s.x)};});
  var has=function(L,w){return L.some(function(y){return y===w||(w.length>2&&y.length>2&&(y.indexOf(w)===0||(w.indexOf(y)===0&&w.length-y.length<=2)));});};
  var idf={};ws.forEach(function(w){var n=ix.filter(function(d){return has(d.t,w)||has(d.x,w);}).length;idf[w]=n?Math.log(1+secs.length/n):0;});
  return ix.map(function(d){var sc=0,hit=0;ws.forEach(function(w){var a=has(d.t,w),b=has(d.x,w);if(a||b)hit++;sc+=idf[w]*((a?3:0)+(b?1:0));});return {s:d.s,score:sc*hit/ws.length,hit:hit};})
    .filter(function(r){return r.hit>=(ws.length>=3?2:1);}).sort(function(a,b){return b.score-a.score;}).slice(0,max||5);
}

// ── الصفحة ──
async function mnInit(body){
  body=body||document.getElementById('mn-body');if(!body)return;
  // صفحة المدير العام وصفحة الأقسام منفصلتين: نفضّي القديمة عشان ما يبقى نص الدليل فيها
  if(_mn.body&&_mn.body!==body)_mn.body.innerHTML='';
  _mn.body=body;_mn.docs=[];_mn.qs=[];
  if(!mnCan()){body.innerHTML=UI.empty('lock','دليل التشغيل للإدارة فقط');return;}
  body.innerHTML='<div class="load-st">جارٍ التحميل...</div>';
  try{
    var sup=curRole==='super',d=_mnDept();
    var r=await Promise.all([sup?fbGet('policies',{fresh:true}):Promise.all(['all'].concat(d?[d]:[]).map(function(id){return attDoc('policies',id);})),
      sup?fbGet('policyQuestions',{fresh:true}):opsQuery('policyQuestions',[['byId','EQUAL',curUser.id]])]);
    _mn.docs=(r[0]||[]).filter(function(x){return x&&(x.sections||[]).length;}).sort(function(a,b){return a.id==='all'?-1:b.id==='all'?1:0;});
    _mn.qs=(r[1]||[]).sort(function(a,b){return String(b.at).localeCompare(String(a.at));});
  }catch(e){body.innerHTML=UI.empty('alert',e&&e.status===403?'لا توجد صلاحية على دليل التشغيل':'تعذّر التحميل')+UI.btn({label:'إعادة المحاولة',variant:'soft',block:true,onclick:'mnInit(_mn.body)'});return;}
  if(_mn.tab==='edit'&&curRole!=='super')_mn.tab='ask';
  mnRender();
}
function _mnAll(){var o=[];_mn.docs.forEach(function(d){d.sections.forEach(function(s,i){o.push({d:d.id,i:i,n:s.n||'',t:s.t||'',x:s.x||''});});});return o;}
function mnTab(t){_mn.tab=t;mnRender();}
function mnRender(){
  var nw=_mn.qs.filter(function(q){return q.status==='new';}).length,sup=curRole==='super';
  var tabs=[['ask','سؤال الدليل'],['idx','الفهرس'],['qs',(sup?'أسئلة الموظفين':'أسئلتي')+(sup&&nw?' ('+nw+')':'')]];if(sup)tabs.push(['edit','تحديث الدليل']);
  _mn.body.innerHTML=UI.tabs(tabs,_mn.tab,'mnTab')+'<div id="mn-tab" class="rs-in"></div>';
  ({ask:_mnAsk,idx:_mnIdx,qs:_mnQs,edit:_mnEdit})[_mn.tab]();
}
function _mnEl(){return document.getElementById('mn-tab');}
function _mnNone(){return UI.empty('file',curRole==='super'?'لم يُرفع الدليل بعد. الرفع من «تحديث الدليل».':'لم يُرفع الدليل بعد');}
function _mnCard(s,i,snip){
  return '<button type="button" class="ch-item" onclick="mnOpen(\''+UI.attr(s.d)+'\','+s.i+')"><span class="ch-tx"><b>'+(s.n?'<bdi>'+esc(s.n)+'</bdi> · ':'')+esc(s.t)+'</b>'+
    '<small style="white-space:normal">'+(snip||'')+'</small>'+(_mn.docs.length>1?'<small>'+esc(_mnDeptName(s.d))+'</small>':'')+'</span></button>';
}
// المقطع الأقرب للسؤال من نص البند
function _mnSnip(s,q){
  var ws=_mnWords(q),best='',bs=-1;
  s.x.split(/\n|(?<=[.؟!])\s/).forEach(function(l){var k=_mnWords(l),n=ws.filter(function(w){return k.some(function(y){return y.indexOf(w)===0;});}).length;if(l.trim()&&n>bs){bs=n;best=l.trim();}});
  return esc(best.length>170?best.slice(0,170)+'…':best);
}
function _mnAsk(){
  if(!_mn.docs.length){_mnEl().innerHTML=_mnNone();return;}
  _mnEl().innerHTML='<form onsubmit="event.preventDefault();mnGo()"><label class="flbl" for="mn-q">نص السؤال</label><input class="finp" id="mn-q" maxlength="300" placeholder="مثال: متى يبدأ إغلاق الفرع؟" value="'+UI.attr(_mn.q)+'"/>'+
    '<button type="submit" class="ui-btn ui-btn-primary ui-block">'+UI.icon('search',18)+'<span>سؤال الدليل</span></button></form><div id="mn-res" class="ch-list"></div>';
  if(_mn.q)_mnRes();
}
function mnGo(){_mn.q=document.getElementById('mn-q').value.trim();if(_mn.q)_mnRes();}
function _mnRes(){
  var r=mnSearch(_mn.q,_mnAll()),el=document.getElementById('mn-res');
  el.innerHTML=(r.length?'<div class="sechd">أقرب البنود لسؤالك</div>'+r.map(function(x,i){return _mnCard(x.s,i,_mnSnip(x.s,_mn.q));}).join(''):UI.empty('search','لا يوجد جواب في الدليل'))+
    (curRole==='super'?'':'<div class="mt-10">'+UI.btn({label:r.length?'لم أجد الجواب، إرسال السؤال للإدارة':'إرسال السؤال للإدارة',icon:'send',variant:'soft',block:true,id:'mn-send',onclick:'mnSend()'})+'</div>');
}
async function mnSend(){
  var b=document.getElementById('mn-send');b.disabled=true;
  var d={byId:curUser.id,byName:curUser.name||'',dept:_mnDept(),question:_mn.q,at:new Date().toISOString(),status:'new'};
  try{var r=await fbAdd('policyQuestions',d);_mn.qs.unshift(Object.assign({id:r&&r.name?r.name.split('/').pop():''},d));_mn.q='';_mn.tab='qs';mnRender();}
  catch(e){alert('تعذّر الإرسال: '+(e&&e.message||''));b.disabled=false;}
}
function _mnIdx(){
  if(!_mn.docs.length){_mnEl().innerHTML=_mnNone();return;}
  _mnEl().innerHTML=_mn.docs.map(function(d){
    return '<div class="sechd">'+esc(_mnDeptName(d.id))+' · نسخة '+esc(d.version||1)+' · <bdi>'+esc(String(d.at||'').slice(0,10))+'</bdi></div><div class="ch-list">'+
      d.sections.map(function(s,i){return _mnCard({d:d.id,i:i,n:s.n,t:s.t},i);}).join('')+'</div>';}).join('');
}
function mnOpen(did,i){
  var d=_mn.docs.find(function(x){return x.id===did;}),s=d&&d.sections[i];if(!s)return;
  showM('<div class="shtitle">'+(s.n?'<bdi>'+esc(s.n)+'</bdi> · ':'')+esc(s.t)+'</div><div class="fs-12 c-text-2 mb-10">'+esc(_mnDeptName(did))+' · نسخة '+esc(d.version||1)+'</div>'+
    '<div class="fs-14 lh-1_7 mb-12" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:60vh;overflow-y:auto">'+(esc(s.x)||'بدون نص')+'</div><div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');
}

// ── الأسئلة ──
function _mnQs(){
  var sup=curRole==='super';
  _mnEl().innerHTML=_mn.qs.length?_mn.qs.map(function(q,i){
    return UI.card(UI.head(esc(q.question),(sup?esc(q.byName||'')+' · ':'')+'<bdi>'+esc(String(q.at||'').slice(0,10))+'</bdi>',UI.chip(q.status==='answered'?'تمت الإجابة':'بانتظار الإدارة',q.status==='answered'?'ok':'warn'))+
      (q.answer?'<div class="fs-14 lh-1_7 mt-4" style="white-space:pre-wrap">'+esc(q.answer)+'</div>':'')+
      (sup?UI.row(UI.btn({label:q.answer?'تعديل الجواب':'إجابة',variant:'soft',small:true,onclick:"mnAns('"+UI.attr(q.id)+"')"})):''),{i:i});}).join(''):UI.empty('message',sup?'لا توجد أسئلة':'لا توجد أسئلة مرسلة');
}
function mnAns(id){
  var q=_mn.qs.find(function(x){return x.id===id;});if(!q)return;
  showM('<div class="shtitle">جواب السؤال</div><div class="fs-14 mb-10">'+esc(q.question)+'</div><textarea class="finp" id="mn-a" rows="5" maxlength="3000">'+esc(q.answer||'')+'</textarea>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="fok" onclick="mnAnsSave(\''+UI.attr(id)+'\')">حفظ</button></div>');
}
async function mnAnsSave(id){
  var a=document.getElementById('mn-a').value.trim();if(!a){alert('الجواب مطلوب');return;}
  document.getElementById('fok').disabled=true;
  var up={answer:a,status:'answered',answeredAt:new Date().toISOString()};
  try{await fbUp('policyQuestions',id,up);Object.assign(_mn.qs.find(function(x){return x.id===id;}),up);closeM();mnRender();}
  catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));document.getElementById('fok').disabled=false;}
}

// ── تحديث الدليل (المدير العام بس) ──
function _mnEdit(){
  var dp=[{id:'all',name:'كل الإدارة (الدليل المشترك)'}].concat(_ciDepts().filter(function(d){return d.id!=='all';}).map(function(d){return {id:d.id,name:'قسم '+d.name+' فقط'};}));
  _mnEl().innerHTML=UI.note('يظهر الدليل للإدارة فقط، ولمن يُفعّل له قسم «دليل التشغيل» في حسابه.','info','lock')+
    '<label class="flbl" for="mn-d">الفئة المستهدفة من الدليل</label><select class="finp" id="mn-d" onchange="_mnLoad()">'+dp.map(function(d){return '<option value="'+UI.attr(d.id)+'">'+esc(d.name)+'</option>';}).join('')+'</select>'+
    '<label class="flbl" for="mn-t">نص الدليل</label><textarea class="finp" id="mn-t" rows="12" placeholder="# 1.1 فتح الفرع&#10;نص البند هنا&#10;&#10;# 1.2 إغلاق الفرع&#10;نص البند هنا"></textarea>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-10">يبدأ عنوان كل بند بعلامة # ورقمه، مثل: # 4.2 إغلاق الفرع</div>'+
    UI.btn({label:'مراجعة البنود',icon:'eye',block:true,onclick:'mnPreview()'})+'<div id="mn-pv" class="mt-10"></div>';
  _mnLoad();
}
function _mnLoad(){var id=document.getElementById('mn-d').value,d=_mn.docs.find(function(x){return x.id===id;});document.getElementById('mn-t').value=d?mnText(d.sections):'';document.getElementById('mn-pv').innerHTML='';_mn.draft=null;}
function mnPreview(){
  var id=document.getElementById('mn-d').value,secs=mnParse(document.getElementById('mn-t').value),pv=document.getElementById('mn-pv');_mn.draft=null;
  if(!secs.length){alert('نص الدليل مطلوب');return;}
  var size=new Blob([JSON.stringify(secs)]).size;
  if(size>850000){pv.innerHTML=UI.note('النص أكبر من الحد لنسخة واحدة. يجب تقسيمه على الأقسام.','bad','alert');return;}
  var seen={},dup=[],mt=secs.filter(function(s){return !s.x;}).length;secs.forEach(function(s){if(s.n){if(seen[s.n])dup.push(s.n);seen[s.n]=1;}});
  _mn.draft={id:id,sections:secs};
  pv.innerHTML='<div class="sechd">'+arC(secs.length,'بند')+'</div>'+(dup.length?UI.note('أرقام مكررة: <bdi>'+esc(dup.join('، '))+'</bdi>','warn','alert'):'')+(mt?UI.note(arC(mt,'بند')+' بدون نص (قد تكون عناوين فصول)','warn','alert'):'')+
    '<div class="card mb-12" style="max-height:44vh;overflow-y:auto">'+secs.map(function(s){return '<div class="ops-row"><span class="flex-1">'+(s.n?'<bdi>'+esc(s.n)+'</bdi> · ':'')+esc(s.t)+'</span><small class="c-text-3">'+'عدد الحروف: '+s.x.length+'</small></div>';}).join('')+'</div>'+
    UI.btn({label:'اعتماد النسخة ونشرها للإدارة',icon:'check',variant:'ok',block:true,id:'mn-ok',onclick:'mnSave()'});
}
async function mnSave(){
  var f=_mn.draft;if(!f||curRole!=='super')return;
  // تغيّر النص بعد المراجعة: يراجع مرة ثانية
  if(document.getElementById('mn-d').value!==f.id||JSON.stringify(mnParse(document.getElementById('mn-t').value))!==JSON.stringify(f.sections)){alert('تغيّر النص بعد المراجعة. يجب مراجعة البنود مرة أخرى.');mnPreview();return;}
  var old=_mn.docs.find(function(x){return x.id===f.id;});
  if(!confirm('نشر '+arC(f.sections.length,'بند',1)+' في «'+_mnDeptName(f.id)+'»؟'+(old?' النسخة الحالية تنتقل للأرشيف.':'')))return;
  document.getElementById('mn-ok').disabled=true;
  try{
    if(old)await fbUp('policyArchive',f.id+'_v'+(old.version||1),{dept:f.id,version:old.version||1,at:old.at||'',sections:old.sections});
    var d={version:(old&&old.version||0)+1,at:new Date().toISOString(),sections:f.sections};
    await fbUp('policies',f.id,d);
    _mn.docs=_mn.docs.filter(function(x){return x.id!==f.id;});_mn.docs[f.id==='all'?'unshift':'push'](Object.assign({id:f.id},d));_mn.tab='idx';mnRender();
  }catch(e){alert('تعذّر الحفظ: '+(e&&e.message||''));var b=document.getElementById('mn-ok');if(b)b.disabled=false;}
}
