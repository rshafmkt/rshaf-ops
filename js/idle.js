// ── الجهاز المتروك ── لو ما أحد لمس الشاشة من 5 دقايق، التحديثات الدورية توقف عشان ما تستهلك قراءات Firebase، وترجع مع أول لمسة
var IDLE_MS=5*60000,_idleAt=Date.now(),_idleBack=[];
function idleNow(){return Date.now()-_idleAt>IDLE_MS;}
// fn تنادى أول ما يرجع المستخدم بعد توقف
function idleOnBack(fn){_idleBack.push(fn);}
function idleTouch(){
  var was=idleNow();_idleAt=Date.now();
  if(was)_idleBack.forEach(function(fn){try{fn();}catch(e){console.warn('idle',e);}});
}
// بدون scroll: المحادثة تمرر نفسها لحالها لما توصل رسالة، وهذا مو لمسة من المستخدم
['pointerdown','keydown','touchstart','wheel','mousemove'].forEach(function(ev){document.addEventListener(ev,idleTouch,{passive:true,capture:true});});
document.addEventListener('visibilitychange',function(){if(!document.hidden)idleTouch();});
