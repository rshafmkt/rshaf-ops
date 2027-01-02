// ══ الرسائل ══ محادثات فردية وجماعية بين حسابات النظام (المدير العام والمشرفين والأقسام)
// chats/{id} = {type 'dm'|'group', name, members:[رقم البطاقة أو 'admin'], names:{رقم: اسم}, createdBy, createdAt,
//   lastAt (وقت الخادم), lastText, lastBy, lastByName, readAt:{رقم: آخر وقت قرا فيه}}
// chats/{id}/messages/{mid} = {by, byName, text, at (وقت الخادم), link:{col,id,label}, file:{id,name,mime}}
// chats/{id}/files/{fid} = ملف (js/files.js)
// ما يقراها إلا أعضاء المحادثة (قاعدة chats في firestore.rules)، حتى المدير العام. الرسالة ما تتعدّل ولا تنحذف.
var _ch={list:[],me:'',open:'',msgs:[],timer:null,poll:null,off:false,file:null,link:null,img:{},back:''};
function _chName(){return curRole==='super'?'الرئيس التنفيذي':(curUser&&curUser.name)||'';}
function _chMs(x){return Date.parse(x||'')||0;}
function chGet(id){return _ch.list.find(function(c){return c.id===id;});}
function chTitle(c){if(c.type==='group')return c.name||'مجموعة';var o=(c.members||[]).find(function(m){return m!==_ch.me;});return o==='admin'?'الرئيس التنفيذي':(c.names||{})[o]||'محادثة';}
function chUnread(c){return !!c.lastBy&&c.lastBy!==_ch.me&&_chMs(c.lastAt)>_chMs((c.readAt||{})[_ch.me]);}
function _chPeople(){
  var L=curRole==='super'||!_isAdmUser()?(emps||[]).map(function(e){return {id:e.id,name:e.name||'',dept:_ciDeptOf(e)};}):((_brDir&&_brDir.people)||[]);
  L=L.filter(function(p){return p.id!==_ch.me&&p.name;}).sort(function(a,b){return a.name.localeCompare(b.name,'ar');});
  return (_ch.me==='admin'?[]:[{id:'admin',name:'الرئيس التنفيذي',dept:''}]).concat(L);
}
function chStart(){
  var me=_nfMe();if(!me||_ch.off)return;
  if(_ch.me!==me){chStop();_ch.me=me;}
  if(!_ch.timer){chLoad();_ch.timer=setInterval(chTick,2*60000);}
}
function chStop(){clearInterval(_ch.timer);clearInterval(_ch.poll);_ch={list:[],me:'',open:'',msgs:[],timer:null,poll:null,off:false,file:null,link:null,img:{},back:''};document.documentElement.classList.remove('ch-off');}
// القائمة: كل دقيقتين وهو في صفحة المحادثات، وبرّاها كل 10 دقايق. ولا شي والجهاز متروك
function chTick(){if(!document.hidden&&!(window.idleNow&&idleNow())&&(_chOn()||Date.now()-(_ch.at||0)>=10*60000))chLoad();}
if(window.idleOnBack)idleOnBack(function(){if(_ch.timer){chTick();chPoll();}});
async function chLoad(){
  var st=_ch;if(!st.me||st.off)return;st.at=Date.now();
  try{var L=await opsQuery('chats',[['members','ARRAY_CONTAINS',st.me]]);if(st!==_ch)return;
    _ch.list=L.sort(function(a,b){return _chMs(b.lastAt)-_chMs(a.lastAt);});}
  catch(e){if(e&&e.status===403&&st===_ch){_ch.off=true;clearInterval(_ch.timer);document.documentElement.classList.add('ch-off');}return;} // القواعد الجديدة ما انتشرت: نخفي الزر
  chBadge();if(_chOn()&&!_ch.open)chListPaint();
}
function chBadge(){_ibBadge('ib-msg',_ch.list.filter(chUnread).length);}
function _chOn(){var p=document.getElementById('pg-chat');return !!p&&p.classList.contains('on');}
function _chBody(){return document.getElementById('chat-body');}
function _chTitle(t){document.getElementById('chat-title').textContent=t;}

// ── القائمة ──
function chOpenPage(){
  if(_chOn()){if(_ch.open)chBack();return;}
  var cur=document.querySelector('.pg.on');_ch.back=cur?cur.id:'';_ch.open='';go('pg-chat');chListPaint();chLoad();
}
function chBack(){
  clearInterval(_ch.poll);
  if(_ch.open){_ch.open='';chListPaint();chLoad();return;}
  var b=_ch.back;if(!b||b==='pg-chat')b=curRole==='super'?'pg-home':'pg-sup';
  go(b);if(b==='pg-sup')renderSupHome();
}
function chListPaint(){
  _chTitle('الرسائل');var b=_chBody();b.classList.remove('ch-conv');
  b.innerHTML=UI.btn({label:'محادثة جديدة',icon:'plus',block:true,onclick:'chNew()'})+
    (_ch.list.length?'<div class="ch-list">'+_ch.list.map(function(c){var u=chUnread(c);
      return '<button type="button" class="ch-item'+(u?' un':'')+'" data-id="'+UI.attr(c.id)+'" onclick="chOpen(this.getAttribute(\'data-id\'))"><span class="ch-av">'+UI.icon(c.type==='group'?'employees':'user',19)+'</span><span class="ch-tx"><b>'+esc(chTitle(c))+'</b><small>'+(c.lastBy?(c.lastBy===_ch.me?'أنت: ':c.type==='group'?esc(c.lastByName||'')+': ':'')+esc(c.lastText||''):'لا توجد رسائل بعد')+'</small></span><em>'+(c.lastAt?_tfTime(c.lastAt):'')+'</em>'+(u?'<i class="ib-dot ui-bad-t"></i>':'')+'</button>';}).join('')+'</div>'
      :UI.empty('message','لا توجد محادثات. يمكن بدء محادثة مع شخص أو مجموعة.'));
}

// ── محادثة جديدة / أعضاء المجموعة ──
function _chPick(sel){
  return '<input class="finp" placeholder="بحث بالاسم" aria-label="بحث بالاسم" oninput="chFind(this.value)"/><div id="ch-ppl">'+_chPeople().map(function(p){
    var d=p.dept?listName('userTypes',p.dept):'';
    return '<label class="ch-p" data-n="'+UI.attr(p.name)+'"><input type="checkbox" value="'+UI.attr(p.id)+'" data-name="'+UI.attr(p.name)+'"'+(sel&&sel.indexOf(p.id)>=0?' checked':'')+' onchange="chPicked()"/><span>'+esc(p.name)+(d?'<small>'+esc(d)+'</small>':'')+'</span></label>';}).join('')+'</div>';
}
function chFind(v){v=v.trim();document.querySelectorAll('#ch-ppl .ch-p').forEach(function(l){l.style.display=!v||l.dataset.n.indexOf(v)>=0?'':'none';});}
function _chSel(){return Array.prototype.map.call(document.querySelectorAll('#ch-ppl input:checked'),function(i){return {id:i.value,name:i.dataset.name};});}
function chPicked(){var g=document.getElementById('ch-gn');if(g&&!_ch.edit)g.style.display=_chSel().length>1?'':'none';}
function chNew(){
  _ch.edit='';
  if(!_chPeople().length){alert('لم تصل قائمة الأسماء. يجب دخول الرئيس التنفيذي للنظام مرة، ثم تسجيل دخولك من جديد.');return;}
  showM('<div class="shtitle">محادثة جديدة</div><div class="ui-hint">شخص واحد لمحادثة فردية، أو أكثر لمجموعة.</div>'+_chPick()+
    '<div id="ch-gn" style="display:none"><label class="flbl">اسم المجموعة *</label><input class="finp" id="ch-name" maxlength="60"/></div>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="ch-ok" onclick="chCreate()">بدء</button></div>');
}
async function chCreate(){
  var s=_chSel(),name=document.getElementById('ch-name').value.trim();
  if(!s.length){alert('يجب اختيار شخص واحد على الأقل');return;}
  if(s.length>1&&!name){alert('اسم المجموعة مطلوب');return;}
  if(s.length>49){alert('الحد 50 شخصاً في المجموعة');return;}
  var b=document.getElementById('ch-ok');b.disabled=true;
  try{
    var id;
    if(s.length===1){await chLoad();var ex=_ch.list.find(function(c){return c.type==='dm'&&c.members.indexOf(s[0].id)>=0;});if(ex){closeM();return chOpen(ex.id);}}
    var names={};names[_ch.me]=_chName();s.forEach(function(p){names[p.id]=p.name;});
    var d={type:s.length===1?'dm':'group',name:s.length===1?'':name,members:[_ch.me].concat(s.map(function(p){return p.id;})),names:names,createdBy:_ch.me,createdAt:new Date().toISOString(),lastAt:'',lastText:'',lastBy:'',lastByName:'',readAt:{}};
    var r=await fbAdd('chats',d);id=r.name.split('/').pop();d.id=id;_ch.list.unshift(d);closeM();chOpen(id);
  }catch(e){alert('تعذّر: '+(e.message||''));b.disabled=false;}
}
function chMembers(){
  var c=chGet(_ch.open);if(!c)return;var own=c.createdBy===_ch.me;
  if(!own){showM('<div class="shtitle">'+esc(chTitle(c))+'</div>'+c.members.map(function(m){return UI.meta(esc((c.names||{})[m]||'—'),'user');}).join('')+'<div class="fbrow"><button class="fcancel" onclick="closeM()">إغلاق</button></div>');return;}
  _ch.edit=c.id;
  showM('<div class="shtitle">أعضاء المجموعة</div><label class="flbl">اسم المجموعة *</label><input class="finp" id="ch-name" maxlength="60" value="'+UI.attr(c.name||'')+'"/>'+_chPick(c.members)+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" id="ch-ok" onclick="chMembersSave()">حفظ</button></div>');
}
async function chMembersSave(){
  var c=chGet(_ch.edit),s=_chSel(),name=document.getElementById('ch-name').value.trim();
  if(!name){alert('اسم المجموعة مطلوب');return;}if(!s.length){alert('يجب اختيار شخص واحد على الأقل');return;}if(s.length>49){alert('الحد 50 شخصاً في المجموعة');return;}
  var names=Object.assign({},c.names);s.forEach(function(p){names[p.id]=p.name;});
  var u={name:name,members:[_ch.me].concat(s.map(function(p){return p.id;})),names:names},b=document.getElementById('ch-ok');b.disabled=true;
  try{await fbUp('chats',c.id,u);Object.assign(c,u);closeM();_chTitle(chTitle(c));}catch(e){alert('تعذّر الحفظ: '+(e.message||''));b.disabled=false;}
}

// ── المحادثة ──
async function _chMsgs(id,op,at,dir,n){
  var q={from:[{collectionId:'messages'}],orderBy:[{field:{fieldPath:'at'},direction:dir}],limit:n};
  if(op)q.where={fieldFilter:{field:{fieldPath:'at'},op:op,value:{timestampValue:at}}};
  var r=await _fbFetch(FB+'/chats/'+encodeURIComponent(id)+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:q})});
  return (r||[]).filter(function(x){return x&&x.document;}).map(function(x){return _fbDoc(x.document);});
}
async function chOpen(id){
  var c=chGet(id);if(!c)return;
  if(!_chOn()){var cur=document.querySelector('.pg.on');_ch.back=cur?cur.id:'';go('pg-chat');}
  clearInterval(_ch.poll);_ch.open=id;_ch.msgs=[];_ch.file=null;_ch.link=null;_chTitle(chTitle(c));
  var b=_chBody();b.classList.add('ch-conv');
  b.innerHTML=(c.type==='group'?'<button type="button" class="ib-more" onclick="chMembers()">الأعضاء: '+c.members.length+'</button>':'')+'<div id="ch-msgs" class="ch-msgs" aria-live="polite"><div class="load-st">جارٍ التحميل...</div></div>'+
    '<div class="ch-send"><div id="ch-att"></div><div class="ch-bar"><label class="icon-btn" title="صورة أو ملف" aria-label="صورة أو ملف">'+UI.icon('paperclip',18)+'<input type="file" hidden onchange="chFile(this)"/></label>'+
    '<button type="button" class="icon-btn" title="ربط بمهمة أو طلب أو شكوى" aria-label="ربط بمهمة أو طلب أو شكوى" onclick="chLinkPick()">'+UI.icon('link',18)+'</button>'+
    '<textarea class="finp m-0" id="ch-t" rows="1" maxlength="3000" placeholder="نص الرسالة" aria-label="نص الرسالة"></textarea>'+
    '<button type="button" class="icon-btn ch-go" id="ch-go" title="إرسال" aria-label="إرسال" onclick="chSend()">'+UI.icon('send',18)+'</button></div></div>';
  try{var L=await _chMsgs(id,'','','DESCENDING',40);if(_ch.open!==id)return;_ch.msgs=L.reverse();_ch.more=L.length===40;}
  catch(e){var box=document.getElementById('ch-msgs');if(box)box.innerHTML=UI.empty('alert','تعذّر التحميل');return;}
  chPaint(true);chMarkRead();
  _ch.poll=setInterval(chPoll,20000);
}
async function chPoll(){
  var id=_ch.open;if(!id||document.hidden||!_chOn()||_ch.polling||(window.idleNow&&idleNow()))return;
  _ch.polling=true;
  try{
    var l=_ch.msgs[_ch.msgs.length-1],L=l?await _chMsgs(id,'GREATER_THAN',l.at,'ASCENDING',50):(await _chMsgs(id,'','','DESCENDING',40)).reverse();
    if(_ch.open===id&&_chAdd(L)){chPaint();chMarkRead();}
  }catch(e){}
  _ch.polling=false;
}
function _chAdd(L){var n=0;L.forEach(function(m){if(!_ch.msgs.some(function(x){return x.id===m.id;})){_ch.msgs.push(m);n++;}});return n;}
async function chOlder(b){
  b.disabled=true;var id=_ch.open,f=_ch.msgs[0];
  try{var L=await _chMsgs(id,'LESS_THAN',f.at,'DESCENDING',40);if(_ch.open!==id)return;_ch.more=L.length===40;_ch.msgs=L.reverse().concat(_ch.msgs);
    var box=document.getElementById('ch-msgs'),h=box.scrollHeight;chPaint();box.scrollTop=box.scrollHeight-h;}catch(e){b.disabled=false;}
}
function _chUrls(t){return esc(t).replace(/https?:\/\/[^\s<]+/g,function(u){return '<a href="'+u+'" target="_blank" rel="noopener" dir="ltr">'+u+'</a>';});}
function chPaint(end){
  var box=document.getElementById('ch-msgs'),c=chGet(_ch.open);if(!box||!c)return;
  var stick=end||box.scrollHeight-box.scrollTop-box.clientHeight<80;
  box.innerHTML=(_ch.more?'<button type="button" class="ib-more" onclick="chOlder(this)">رسائل أقدم</button>':'')+(_ch.msgs.length?_ch.msgs.map(function(m){
    var me=m.by===_ch.me,f=m.file,l=m.link;
    return '<div class="ch-m'+(me?' me':'')+'">'+(!me&&c.type==='group'?'<b>'+esc(m.byName||'')+'</b>':'')+
      (f?(/^image\//.test(f.mime||'')?'<img data-f="'+UI.attr(f.id)+'" alt="صورة مرفقة" onclick="chFileOpen(this.getAttribute(\'data-f\'))"'+(_ch.img[f.id]?' src="'+_ch.img[f.id]+'"':'')+'/>':'<button type="button" class="tt-file" data-f="'+UI.attr(f.id)+'" onclick="chFileOpen(this.getAttribute(\'data-f\'))">'+ic('paperclip')+esc(f.name||'ملف')+'</button>'):'')+
      (l?'<button type="button" class="tt-file" data-c="'+UI.attr(l.col)+'" data-i="'+UI.attr(l.id)+'" onclick="ibOpenRef(this.getAttribute(\'data-c\'),this.getAttribute(\'data-i\'))">'+ic('link')+esc(l.label||'')+'</button>':'')+
      (m.text?'<div class="ch-t">'+_chUrls(m.text)+'</div>':'')+'<em>'+_tfTime(m.at)+'</em></div>';}).join(''):'<div class="load-st">بدء المحادثة</div>');
  if(stick)box.scrollTop=box.scrollHeight;
  chImgs(_ch.open,stick);
}
async function chImgs(id,stick){
  var els=Array.prototype.filter.call(document.querySelectorAll('#ch-msgs img[data-f]'),function(i){return !i.src;});
  for(var i=0;i<els.length;i++){var fid=els[i].dataset.f,col='chats/'+id+'/files';
    try{var d=await fileData(col,await attDoc(col,fid));if(!/^data:image\/(jpeg|png|webp|gif);base64,/.test(d))continue;_ch.img[fid]=d;els[i].src=d;
      if(stick)els[i].onload=function(){var b=document.getElementById('ch-msgs');if(b)b.scrollTop=b.scrollHeight;};}catch(e){}}
}
function chFileOpen(fid){return fileOpen('chats/'+_ch.open+'/files',fid);}
async function chMarkRead(){
  var c=chGet(_ch.open),l=_ch.msgs[_ch.msgs.length-1];if(!c||!l)return;
  if(_chMs(l.at)>=_chMs(c.lastAt)){c.lastAt=l.at;c.lastBy=l.by;c.lastByName=l.byName;}
  c.readAt=c.readAt||{};if(_chMs(c.readAt[_ch.me])>=_chMs(l.at)){chBadge();return;}
  c.readAt[_ch.me]=l.at;chBadge();
  var f={};f[_ch.me]={timestampValue:l.at};
  try{await _fbFetch(FB+'/chats/'+encodeURIComponent(c.id)+'?key='+KEY+'&updateMask.fieldPaths='+encodeURIComponent('readAt.`'+_ch.me+'`'),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:{readAt:{mapValue:{fields:f}}}})});}catch(e){console.warn('chat read',e);}
}

// ── الإرسال ──
async function chFile(inp){
  var f=(inp.files||[])[0];inp.value='';if(!f)return;
  try{
    if(/^image\//.test(f.type)&&!/svg/.test(f.type))_ch.file={name:f.name,mime:'image/jpeg',data:await _reqCompress(f)};
    else{if(fileTooBig(f))return;_ch.file={name:f.name,mime:f.type||'application/octet-stream',data:await _fileToDataUrl(f)};}
    chAttPaint();
  }catch(e){alert(e.message);}
}
function chAttPaint(){
  var b=document.getElementById('ch-att');if(!b)return;
  var x=function(ico,t,k){return '<div class="tt-file">'+ic(ico)+'<span class="flex-1">'+esc(t)+'</span><button type="button" onclick="_ch.'+k+'=null;chAttPaint()" class="bd-none bg-none c-bad cur-pointer" aria-label="حذف">✕</button></div>';};
  b.innerHTML=(_ch.file?x('paperclip',_ch.file.name,'file'):'')+(_ch.link?x('link',_ch.link.label,'link'):'');
}
async function chLinkPick(){
  showM('<div class="load-st">جارٍ التحميل...</div>');
  var G=[];
  try{if(!_reqList.length||!_reqCfg)await _reqLoad();}catch(e){}
  G.push(['الطلبات','requests',_reqList.filter(_reqVisible).sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');}).map(function(r){return [r.id,'طلب #'+(r.no||'')+' '+(r.title||'')];})]);
  if(_ibHas('team_tasks')){try{if(!_tt.list.length)await _ttLoad();}catch(e){}G.push(['مهام الفريق','teamTasks',_tt.list.slice().sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');}).map(function(t){return [t.id,'مهمة: '+(t.title||'')];})]);}
  try{var cs=cmIsMgr()&&acCan('complaints','R')?await opsQuery('complaints',[['updatedAt','GREATER_THAN',_ibSince()]]):await opsQuery('complaints',[['assigneeId','EQUAL',_ch.me]]);
    G.push(['الشكاوى','complaints',cs.sort(function(a,b){return (b.createdAt||'').localeCompare(a.createdAt||'');}).map(function(c){return [c.id,'شكوى #'+(c.no||'')+' '+(c.branchName||'')];})]);}catch(e){}
  var h=G.filter(function(g){return g[2].length;}).map(function(g){return '<div class="sechd">'+g[0]+'</div>'+g[2].slice(0,30).map(function(x){return '<button type="button" class="ib-row" data-c="'+g[1]+'" data-i="'+UI.attr(x[0])+'" data-l="'+UI.attr(x[1])+'" onclick="chLinkSet(this)"><span><b>'+esc(x[1])+'</b></span></button>';}).join('');}).join('');
  showM('<div class="shtitle">ربط الرسالة</div>'+(h||UI.empty('link','لا توجد طلبات أو مهام أو شكاوى للربط'))+'<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button></div>');
}
function chLinkSet(b){_ch.link={col:b.dataset.c,id:b.dataset.i,label:b.dataset.l.slice(0,120)};closeM();chAttPaint();}
async function chSend(){
  var id=_ch.open,c=chGet(id),t=document.getElementById('ch-t'),text=t.value.trim(),f=_ch.file,l=_ch.link;
  if(!c||(!text&&!f&&!l))return;
  var b=document.getElementById('ch-go');b.disabled=true;
  try{
    var m={by:_ch.me,byName:_chName(),text:text};
    if(f){if(!f.id)f.id=(await fileAdd('chats/'+id+'/files',{name:f.name,mime:f.mime,at:new Date().toISOString(),by:_ch.me},f.data,{by:_ch.me})).id;m.file={id:f.id,name:f.name,mime:f.mime};if(/^image\//.test(f.mime))_ch.img[f.id]=f.data;}
    if(l)m.link=l;
    // الرسالة وآخر رسالة في المحادثة ينكتبون مع بعض، والوقت وقت الخادم (ساعات الأجهزة تختلف)
    var root=FB.slice(FB.indexOf('/v1/')+4)+'/chats/'+id,mid='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
    var last={lastText:(text||(l?l.label:f.name)).slice(0,80),lastBy:_ch.me,lastByName:_chName()},now='REQUEST_TIME';
    await _fbFetch(FB+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:[
      {update:{name:root+'/messages/'+mid,fields:toF(m)},updateTransforms:[{fieldPath:'at',setToServerValue:now}]},
      {update:{name:root,fields:toF(last)},updateMask:{fieldPaths:Object.keys(last)},currentDocument:{exists:true},updateTransforms:[{fieldPath:'lastAt',setToServerValue:now},{fieldPath:'readAt.`'+_ch.me+'`',setToServerValue:now}]}]})});
    if(window.pushPing)pushPing('chats',id);
    Object.assign(c,last);if(_ch.open!==id)return;
    t.value='';_ch.file=null;_ch.link=null;chAttPaint();_ch.polling=false;await chPoll();chPaint(true);
  }catch(e){alert('لم تُرسل: '+(e.message||''));}
  b.disabled=false;
}
