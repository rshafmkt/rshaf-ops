// ══ شريط «فيه تحديث جديد» ══
// البرنامج المثبّت على الجوال يرجع لنفس الصفحة القديمة لما ينفتح، فما يشوف النسخة الجديدة لين ينعاد فتحه.
// كل ما رجعت الصفحة قدام المستخدم نقارن نسختها (RS_VER) بالنسخة المنشورة (رقم CACHE في sw.js). لو المنشورة أحدث: شريط فيه زر واحد.
// ما يعيد تحميل الصفحة لحاله أبداً. ولو فيه حفظ شغّال ينتظره، ولو فيه نموذج مفتوح أو شي مكتوب ما انحفظ يسأل أول.
var RS_VER=119; // نفس الرقم في sw.js، والاختبار tests/update.test.mjs يتأكد
var UPD={at:0,live:0,busy:0};
function updParse(t){var m=/rshaf-shell-v(\d+)/.exec(t||'');return m?+m[1]:0;}
async function updCheck(force){
  if(!force&&Date.now()-UPD.at<60000)return;UPD.at=Date.now();
  try{var r=await fetch('sw.js',{cache:'no-store'});if(!r.ok)return;UPD.live=updParse(await r.text());if(UPD.live>RS_VER)updBar();}catch(e){}
}
function updBar(){
  if(document.getElementById('upd-bar'))return;
  var b=document.createElement('div');b.id='upd-bar';b.className='upd-bar';b.setAttribute('role','status');
  b.innerHTML='<span class="flex-1">'+L('يتوفر تحديث جديد','A new version is ready')+'</span><button type="button" onclick="updGo()">'+L('تحديث','Update')+'</button>';document.body.appendChild(b);
}
// نموذج مفتوح، أو خانة ظاهرة فيها كلام ما انحفظ
function updDirty(){
  var ov=document.getElementById('ov');if(ov&&ov.style.display==='flex')return true;
  return [].some.call(document.querySelectorAll('input,textarea'),function(x){return !/^(search|checkbox|radio|hidden|file|button)$/.test(x.type)&&x.offsetParent!==null&&x.value!==x.defaultValue&&!!x.value;});
}
async function updGo(){
  var b=document.querySelector('#upd-bar button');if(!b||b.disabled)return;
  if(updDirty()&&!confirm(L('توجد بيانات غير محفوظة ستُفقد مع التحديث. تأكيد التحديث؟','Something you wrote is not saved and will be lost. Update now?')))return;
  b.disabled=true;b.textContent=L('لحظة...','One moment...');
  for(var i=0;i<60&&UPD.busy;i++)await new Promise(function(r){setTimeout(r,500);});
  if(UPD.busy){b.disabled=false;b.textContent=L('تحديث','Update');return;}
  try{var g=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(g)await g.update();}catch(e){}
  updReload();
}
function updReload(){location.reload();}
// حفظ انرفض والجهاز على نسخة قديمة: نقول السبب، ويطلع شريط التحديث
async function updOld(e){
  if(!e||e.status!==403)return;
  try{await Promise.race([updCheck(true),new Promise(function(r){setTimeout(r,3000);})]);}catch(x){}
  if(UPD.live>RS_VER)e.message=L('لم يُحفظ، لأن نسخة النظام في هذا الجهاز قديمة. الرجاء الضغط على «تحديث» ثم المحاولة مرة أخرى','Not saved: this device has an old version. Press Update, then try again');
}
// الحفظ الشغّال الحين (كل كتابة تمر من _fbFetch)
(function(){var f=_fbFetch;_fbFetch=async function(u,o){var w=o&&o.method&&o.method!=='GET'&&!/:(runQuery|batchGet)/.test(u);if(!w)return f(u,o);UPD.busy++;try{return await f(u,o);}catch(e){await updOld(e);throw e;}finally{UPD.busy--;}};})();
document.addEventListener('visibilitychange',function(){if(!document.hidden)updCheck();});
window.addEventListener('pageshow',function(){updCheck();});window.addEventListener('focus',function(){updCheck();});
setTimeout(updCheck,4000);setInterval(function(){if(!document.hidden)updCheck();},30*60000);
