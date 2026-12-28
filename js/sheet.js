// ══ إغلاق النافذة بالسحب لتحت ══
// كل النوافذ تفتح من showM (js/core.js)، فالسحب يشتغل عليها كلها. قواعده:
//  - يبدأ بس لما النافذة تكون في أولها، فالنزول والطلوع داخلها ما يقفلها.
//  - لو انكتب فيها شي أو انلقطت صورة وما انحفظ: يسأل قبل ما يقفل.
//  - خانة تصفية في نافذة عرض (شهر التقرير مثلاً) تاخذ data-view وما تنحسب.
//  - يقفل من نفس زر «إلغاء» الموجود فيها، عشان أي شي يسويه الزر ينفّذ.
var SH={el:null,dirty:false,sig:null,g:null};
function _shEl(){var ov=document.getElementById('ov');return ov&&ov.style.display==='flex'?ov.querySelector('.sheet'):null;}
function _shTitle(e){var t=e&&e.querySelector('.shtitle');return t?t.textContent.replace(/\d+/g,''):'';}
// صورة من حالة النافذة: القيم والمحدد والأرقام اللي تتغير بالأزرار
function _shSig(e){
  return [].map.call(e.querySelectorAll('input:not([type=search]):not([type=file]):not([data-view]),textarea,select:not([data-view])'),function(x){return x.type==='checkbox'||x.type==='radio'?+x.checked:x.value;}).join('|')+'#'+
    [].map.call(e.querySelectorAll('.on,[aria-pressed="true"]'),function(x){return (x.textContent||'').slice(0,20);}).join('|')+'#'+[].map.call(e.querySelectorAll('button~span,button~b,.vn'),function(x){return /^\s*\d+\s*$/.test(x.textContent)?x.textContent.trim():'';}).join('|')+'#'+e.querySelectorAll('.run-step.done').length;
}
// الكاميرا رجعت بصورة: هذي بيانات ما انحفظت، حتى لو ما تغيّرت أي خانة (js/ops.js ← rsCamera)
function shShot(){var e=_shEl();if(e&&e===SH.el)SH.dirty=true;}
// فيها شي ينكتب أو ينرفع؟ نوافذ العرض ما تسأل. ما نعتمد على شكل زر الحفظ، فأي نموذج جديد محمي لحاله
function _shForm(e){return !!e.querySelector('.fok,textarea,.run-step,#bx-cam,input:not([type=search]):not([type=hidden]):not([data-view]),select:not([data-view])');}
function shDirty(){var e=_shEl();if(!e||e!==SH.el||!_shForm(e))return false;return SH.dirty||(SH.sig!==null&&_shSig(e)!==SH.sig);}
function shClose(){
  var e=_shEl();if(!e)return true;
  if(shDirty()&&!confirm(L('لديك بيانات لم تُحفظ. هل تريد الإغلاق دون حفظها؟','You have unsaved changes. Close without saving?')))return false;
  var b=[].filter.call(e.querySelectorAll('.fcancel'),function(x){return /closeM\(/.test(x.getAttribute('onclick')||'')&&!x.disabled;}).pop();
  SH.dirty=false;if(b)b.click();if(_shEl()===e)closeM();return true;
}
(function(){
  var f=showM;
  showM=function(h){
    var old=_shEl(),was=old&&shDirty()?_shTitle(old):null;f(h);var e=_shEl();if(!e)return;
    SH.el=e;SH.sig=null;SH.dirty=was!==null&&was===_shTitle(e); // نفس النموذج انرسم من جديد: اللي انكتب قبل يبقى محسوب
    e.addEventListener('input',function(x){if(x.target&&x.target.type!=='search'&&!x.target.hasAttribute('data-view'))SH.dirty=true;});
    e.addEventListener('change',function(x){if(x.target&&x.target.type==='file')SH.dirty=true;});
    // نصوّر الحالة أول ما يلمسها المستخدم (بعد ما تتعبى البيانات)
    ['touchstart','mousedown','keydown'].forEach(function(t){e.addEventListener(t,function(){if(SH.el===e&&SH.sig===null)SH.sig=_shSig(e);},{capture:true,passive:true});});
    shBind(e);
  };
})();
// هل اللمسة على شي له سحب خاص فيه، أو داخل جزء نازل فيه؟
function _shFree(e,t){
  if(e.scrollTop>1)return false;
  for(var x=t;x&&x!==e;x=x.parentElement){
    if(/^(CANVAS|VIDEO)$/.test(x.tagName)||x.type==='range'||x.hasAttribute('data-noswipe')||x.isContentEditable)return false;
    if(x.scrollTop>1)return false;
    if(x.tagName==='TEXTAREA'&&(x===document.activeElement||x.scrollHeight>x.clientHeight+2))return false;
    if(x.tagName==='SELECT'&&x===document.activeElement)return false;
  }
  return true;
}
function shBind(e){
  var g=null;
  function set(y){e.style.animation='none';e.style.transition='none';e.style.transform='translateY('+y+'px)';e.parentElement.style.background='rgba(8,18,32,'+Math.max(0,.45*(1-y/Math.max(1,e.offsetHeight))).toFixed(3)+')';}
  function back(){e.style.transition='transform .2s ease-out';e.style.transform='none';if(e.parentElement)e.parentElement.style.removeProperty('background');}
  e.addEventListener('touchstart',function(v){
    g=null;if(v.touches.length!==1||!_shFree(e,v.target))return;var t=v.touches[0];g={x:t.clientX,y:t.clientY,t:Date.now(),on:false,d:0};
  },{passive:true});
  e.addEventListener('touchmove',function(v){
    if(!g)return;if(v.touches.length!==1){if(g.on)back();g=null;return;}
    var t=v.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
    if(!g.on){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;if(dy<0||dy<Math.abs(dx)*1.4||e.scrollTop>1){g=null;return;}g.on=true;g.y=t.clientY;g.t=Date.now();dy=0;}
    if(v.cancelable)v.preventDefault();g.d=Math.max(0,dy);set(g.d);
  },{passive:false});
  function end(cancel){
    if(!g||!g.on){g=null;return;}
    var d=g.d,sp=d/Math.max(1,Date.now()-g.t);g=null;
    if(cancel||!(d>Math.min(140,e.offsetHeight*.3)||(d>50&&sp>.6))){back();return;}
    if(!shClose())back();else if(e.parentElement)e.parentElement.style.removeProperty('background');
  }
  e.addEventListener('touchend',function(){end(false);},{passive:true});e.addEventListener('touchcancel',function(){end(true);},{passive:true});
}
