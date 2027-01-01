// ══ رفع ملف الموظفين من Excel ══ داخل «بيانات الموظفين»، للرئيس التنفيذي بس (قواعد الحماية ما تسمح لغيره يضيف موظفين لكل الفروع).
// الملف ينقرا في متصفحه هو (js/xlsxsafe.js) وما ينرفع لأي مكان. ناخذ: الاسم، المباشرة، المستخدم من الإجازات، تواريخ الإجازات، رقم الإقامة، والفرع والشفت والمسمى لو مكتوبين.
// وممكن ينختار معه ملف ثاني فيه الاسم والفرع والشفت والمسمى والشهادة الصحية والتثقيف الصحي وإجازات قادمة وخروج نهائي قادم، ويندمجان بالاسم.
// إجازة قديمة ناقصة من ملف الأرصدة: تنكتب في الملف الثاني وقدامها «تُخصم من الرصيد: نعم»، فتزيد على «المستخدم».
// الراتب والآيبان والجواز والجوال وصور الإقامة ونهاية الخدمة: أعمدتها ما تنقرا أصلاً (SI_H تحت هي كل اللي نعرفه).
// رقم الإقامة ينحفظ في empProfiles.vals بس (يقراه صاحبه ومديره المباشر والرئيس التنفيذي)، وما يطلع في المعاينة ولا في السجل ولا في بطاقة الموظف.
// ما ينحفظ شي قبل المعاينة، وما نعدّل قيمة مكتوبة من قبل: الموجود نكمّل ناقصه بس، فرفع الملف مرة ثانية ما يكرر.
var SI={rows:[],asOf:'',brs:[],cards:[],docs:{},busy:false};
var SI_H=[['name',/^(الاسم|اسم الموظف|الاسم (ب?ال)?عربي)$/],['iq',/^رقم (الاقامه|الهويه)/],['start',/الالتحاق|المباشره|بدايه العمل/],['days',/ايام الخدمه/],['used',/المستخدمه/],
  ['br',/^الفرع$/],['sh',/^(الشفت|الورديه)$/],['role',/^(المسمي( الوظيفي)?|الوظيفه)$/],['hc',/^(انتهاء )?الشهاده الصحيه$/],['he',/^(انتهاء )?التثقيف الصحي$/],['fx',/^خروج نهائي$/],['sys',/^الاسم في النظام$/],['cut',/^تخصم من الرصيد$/]];
var SI_LONG=90; // إجازة أطول من كذا تنعرض للمراجعة
function siCan(){return curRole==='super';}
function siDig(v){return _pfNum(typeof v==='number'?String(Math.round(v)):v).replace(/[\s-]/g,'');}
// صف العناوين: أول صف فيه عمود الاسم ومعه عمود ثاني نعرفه
function siHead(rows){
  for(var i=0;i<Math.min(rows.length,15);i++){
    var at={},lv={};
    rows[i].forEach(function(v,j){
      var k=xsKey(v).replace(/[*:]/g,'').trim();if(!k)return;
      var m=/^(بدايه|نهايه|عوده) الاجازه ?(\d*)$/.exec(_pfNum(k));
      if(m){var g=lv[m[2]||'1']=lv[m[2]||'1']||{};if(m[1]==='بدايه')g.s=j;else{g.e=j;g.back=m[1]==='عوده';}return;}
      SI_H.forEach(function(h){if(at[h[0]]==null&&h[1].test(k))at[h[0]]=j;});
    });
    var L=Object.keys(lv).filter(function(k){return lv[k].s!=null&&lv[k].e!=null;}).sort(function(a,b){return a-b;}).map(function(k){return lv[k];});
    if(at.name!=null&&(Object.keys(at).length>1||L.length))return {row:i,at:at,lv:L};
  }
  return null;
}
// الأوراق → {rows:[{n,name,start,iq,used,lv,br,sh,role,bad,warn}], asOf}. today: عشان التواريخ القادمة
function siYes(v){return /^(نعم|yes|1|✓)$/.test(xsKey(v));}
function siParse(x,today){
  var P=[],by=Object.create(null),as=Object.create(null),seenStart=false;
  var find=function(name,iq){return (iq&&by['#'+iq])||by['@'+xsKey(name)];};
  x.sheets.map(function(s){return {s:s,h:siHead(s.rows)};}).filter(function(q){return q.h;}).sort(function(a,b){return (a.h.at.start!=null?0:1)-(b.h.at.start!=null?0:1);}).forEach(function(q){
    var at=q.h.at,mine=Object.create(null),d4=q.s.d1904==null?x.d1904:q.s.d1904;if(q.s.cut)throw _xsErr('يحتوي الملف على أكثر من '+XS.ROWS+' صف. يجب تقسيمه');
    if(at.start!=null)seenStart=true;
    q.s.rows.slice(q.h.row+1).forEach(function(r){
      var g=function(k){var v=at[k]==null?'':r[at[k]];return v==null?'':v;},name=String(g('name')).replace(/\s+/g,' ').trim().slice(0,80),key=xsKey(name);
      if(!/[a-z\u0621-\u064a]/.test(key)||/^(ال)?(اجمالي|مجموع|total)/.test(key))return;
      var iq=siDig(g('iq')),dup=mine['@'+key]||(iq&&mine['#'+iq]),p=find(name,iq);
      if(!p){
        if(at.start==null&&seenStart){P.push(p={n:r.n,name:name,iq:iq,lv:[],bad:['الاسم غير موجود في ورقة بيانات الموظفين'],warn:[]});}
        else P.push(p={n:r.n,name:name,iq:iq,lv:[],bad:[],warn:[]});
        if(/\d{7,}/.test(_pfNum(name).replace(/[\s-]/g,''))){p.bad.push('الاسم يحتوي على رقم طويل. يجب نقله إلى عمود رقم الإقامة');p.name=name.replace(/[0-9٠-٩۰-۹]/g,'•');}if(r.hid)p.warn.push('صف مخفي في الملف');if(q.s.hid)p.warn.push('ورقة مخفية في الملف');
        by['@'+key]=p;if(iq)by['#'+iq]=p;
      }else if(dup){ // نفس الورقة: مكرر، ما نختار بينهم
        if(!p.dup){p.dup=1;p.bad.push('مكرر في الملف: صف '+p.n+' وصف '+r.n);}return;
      }else if(iq&&p.iq&&iq!==p.iq)p.warn.push('رقم الإقامة مختلف بين أوراق الملف');
      else if(iq&&!p.iq){p.iq=iq;by['#'+iq]=p;}
      mine['@'+key]=p;if(iq)mine['#'+iq]=p;
      var sv=g('start');
      if(sv!==''){var d=xsDate(sv,d4);
        if(!d||d<'1990-01-01'||d>today){if(!p.start)p.badStart=1;}
        else if(!p.start){p.start=d;p.badStart=0;}else if(p.start!==d)p.warn.push('تاريخ المباشرة مختلف بين أوراق الملف: '+p.start+' و'+d);
        var n=xsNum(g('days'));if(d&&n>0&&n<20000){var z=opsAddDays(d,Math.round(n));if(z<=today)as[z]=(as[z]||0)+1;}
      }
      if(at.used!=null&&p.used!=null){var u2=xsNum(g('used'));if(g('used')!==''&&u2!=null&&Math.abs(u2-p.used)>0.005)p.warn.push('أيام الإجازة المستخدمة مختلفة بين أوراق الملف: '+lbN(p.used)+' و'+lbN(u2)+'، ويؤخذ الأول');}
      else if(at.used!=null){var u=g('used');if(u!==''){u=xsNum(u);if(u==null||u<0||u>900)p.warn.push('أيام الإجازة المستخدمة غير مقروءة');else p.used=Math.round(u*100)/100;}}
      ['br','sh','role','sys'].forEach(function(k){var v=String(g(k)).trim().slice(0,60);if(v&&!p[k])p[k]=v;else if(v&&xsKey(v)!==xsKey(p[k]))p.warn.push({br:'الفرع',sh:'الشفت',role:'المسمى',sys:'الاسم في النظام'}[k]+' مختلف بين أوراق الملف: «'+p[k]+'» و«'+v+'»، ويؤخذ الأول');});
      [['hc','الشهادة الصحية'],['he','التثقيف الصحي'],['fx','الخروج النهائي']].forEach(function(k){var v=g(k[0]);if(v==='')return;var z=xsDate(v,d4);if(p[k[0]]){if(z&&z!==p[k[0]])p.warn.push('تاريخ '+k[1]+' مختلف بين أوراق الملف: '+p[k[0]]+' و'+z+'، ويؤخذ الأول');return;}if(!z||z<'2015-01-01'||z>opsAddDays(today,3650))p.warn.push('تاريخ '+k[1]+' غير صحيح، ولا يُنقل');else if(k[0]==='fx'&&z<=today)p.warn.push(siFxOld(z));else p[k[0]]=z;});
      if(siYes(g('cut'))&&!q.h.lv.some(function(c){return String(r[c.s]==null?'':r[c.s])+String(r[c.e]==null?'':r[c.e])!=='';}))p.warn.push('«تُخصم من الرصيد» مكتوبة بدون تاريخ إجازة');
      q.h.lv.forEach(function(c){
        var a=r[c.s],b=r[c.e];if((a==null||a==='')&&(b==null||b===''))return;
        var s=xsDate(a==null?'':a,d4),e=xsDate(b==null?'':b,d4);if(e&&c.back)e=opsAddDays(e,-1); // «عودة» = يوم رجوعه، فآخر يوم إجازة قبله
        if(!s||!e||e<s||s<'1990-01-01'||e>opsAddDays(today,400)){p.warn.push('إجازة تاريخها غير مكتمل أو غير صحيح، ولا تُنقل');return;}
        var cv=xsKey(g('cut')),l={start:s,end:e};if(siYes(cv))l.cut=true;else if(cv&&!/^(لا|no|0|[-–—])$/.test(cv))p.warn.push('قيمة «تُخصم من الرصيد» غير معروفة، وتُقرأ «لا». المطلوب «نعم» أو «لا»');
        if(!p.lv.some(function(o){return o.start===s&&o.end===e&&!o.cut===!l.cut;}))p.lv.push(l);
      });
    });
  });
  if(!P.length||!seenStart)throw _xsErr('أعمدة «الاسم» و«تاريخ الالتحاق بالعمل» غير موجودة في الملف');
  var asOf=Object.keys(as).sort(function(a,b){return as[b]-as[a]||(a<b?1:-1);})[0]||'';
  P.forEach(function(p){
    p.lv.sort(function(a,b){return a.start!==b.start?(a.start<b.start?-1:1):a.end!==b.end?(a.end>b.end?-1:1):(a.cut?1:0)-(b.cut?1:0);});
    // بعد قراءة كل الأوراق، فما يفرق ترتيب الملفات: إجازة «تُخصم» تتداخل مع مكتوبة في الملف محسوبة في «المستخدم» من قبل
    var keep=[];p.lv.filter(function(l){return !l.cut;}).concat(p.lv.filter(function(l){return l.cut;})).forEach(function(l){if(!l.cut||!keep.some(function(o){return o.start<=l.end&&o.end>=l.start;}))keep.push(l);else p.warn.push('إجازة من '+l.start+' إلى '+l.end+' تتداخل مع إجازة أخرى في الملف، ولا تُضاف ولا تُخصم مرة أخرى');});
    p.lv=p.lv.filter(function(l){return keep.indexOf(l)>=0;});
    if(!p.start)p.bad.push(p.badStart?'تاريخ المباشرة غير صحيح':'تاريخ المباشرة غير مكتوب');
    if(p.iq&&!/^[12]\d{9}$/.test(p.iq)){p.warn.push('رقم الإقامة غير صحيح، ولا يُحفظ');p.iq='';p.iqBad=1;}
    if(!p.iq&&!p.iqBad)p.warn.push('رقم الإقامة غير مكتوب');
    p.lv.forEach(function(l,i){
      var n=attDays(l.start,l.end),o=p.lv[i+1];
      if(o&&o.start<=l.end)p.warn.push('إجازتان متداخلتان: من '+l.start+' إلى '+l.end+'، ومن '+o.start+' إلى '+o.end);
      if(n>SI_LONG)p.warn.push('إجازة طويلة بدون نوع: '+arC(n,'يوم')+' من '+l.start);
      if(p.fx&&l.end>p.fx)p.warn.push('إجازة تنتهي بعد خروجه النهائي: '+l.end);
      if(p.start&&l.start<p.start)p.warn.push('إجازة قبل تاريخ المباشرة: '+l.start);
    });
    var t=p.lv.reduce(function(a,l){return a+(!l.cut&&(!asOf||l.end<=asOf)?attDays(l.start,l.end):0);},0);
    if(p.used!=null&&Math.abs(t-p.used)>0.5)p.warn.push('مجموع الإجازات المكتوبة '+arC(t,'يوم')+'، والمستخدم في الملف '+lbN(p.used));
    if(p.used==null&&p.start)p.warn.push('أيام الإجازة المستخدمة غير مكتوبة');
    p.warn=p.warn.filter(function(x,i){return p.warn.indexOf(x)===i;});
  });
  return {rows:P,asOf:asOf};
}
// رصيده بعد الحفظ. الإجازات القديمة داخلة في «المستخدم» لين asOf، فما تنخصم مرتين
// إجازات «تُخصم من الرصيد»: أيامها لين asOf تنضاف على «المستخدم»، واللي بعده ينخصم لحاله. تنحسب من جديد مع كل تغيير للتاريخ
function siCut(p,asOf){return p.used==null||!asOf||(p.start&&asOf<p.start)?[]:p.lv.filter(function(l){return l.cut&&l.start<=asOf;}).map(function(l){return {start:l.start,end:l.end,n:attDays(l.start,l.end<asOf?l.end:asOf)};});}
function siUsed(p,asOf){return p.used==null?null:Math.round(siCut(p,asOf).reduce(function(a,l){return a+l.n;},p.used)*100)/100;}
function siLv(p,asOf){var u=siUsed(p,asOf)||0,a=p.used!=null&&asOf&&asOf>=p.start&&(u||p.lv.length)?asOf:'';return {start:p.start,annual:lbCfg().annual,used0:a?u:0,asOf:a,adj:[]};}
// مين الموجود: نفس رقم الإقامة، أو نفس الاسم بالضبط. ولو الاسم يشبه (مثل الاسم الأول بس) نسأل
function siMatch(rows,cards,docs){
  var fid=siIqField(),iqOf=function(c){var v=docs[c.pid]&&docs[c.pid].vals;return v&&fid?siDig(v[fid]||''):'';};
  rows.forEach(function(p){
    var k=xsKey(p.sys||p.name),w=k.split(' '),a=p.iq?cards.filter(function(c){return iqOf(c)===p.iq;}):[],b=cards.filter(function(c){return xsKey(c.name)===k;});
    p.card=null;p.like=[];p.clash=0;p.twin=0;p.noSys=0;
    var fx=p.start?cards.find(function(c){return c.id===siId(p);}):null;
    if(fx){if((p.iq&&iqOf(fx)&&iqOf(fx)!==p.iq)||(a.length&&a.indexOf(fx)<0))p.twin=1;p.card=fx;return;}
    var hit=a.length?a:b;if(!a.length&&b.length===1&&w.length===1&&!p.sys){p.like=b;return;} // اسم من كلمة وحدة ينسأل عنه، إلا لو مكتوب في «الاسم في النظام»
    if(p.sys&&!hit.length){p.noSys=1;return;}
    if(hit.length===1){p.card=hit[0];if(!a.length&&p.iq&&iqOf(hit[0])&&iqOf(hit[0])!==p.iq){p.card=null;p.like=hit;}}
    else if(hit.length>1)p.like=hit;
    else p.like=cards.filter(function(c){var q=xsKey(c.name).split(' ');return q[0]===w[0]&&(q.every(function(z){return w.indexOf(z)>=0;})||w.every(function(z){return q.indexOf(z)>=0;}));});
  });
  // بطاقة وحدة ما تنربط باسمين
  rows.forEach(function(p){if(p.card&&rows.some(function(o){return o!==p&&o.card===p.card;})){p.clash=1;}});
}
function siIqField(){var f=listItems('profileFields').find(function(x){return x.kind==='هوية أو جواز';});return f?f.id:'';}
function siCard(p){return p.card||(p.pick&&p.pick!=='new'?p.like.find(function(c){return c.pid===p.pick;}):null)||null;}
// وش ينقص بطاقته الموجودة: يرجّع {lv,iq,lvs} للي بينكتب، وnote للمختلف
function siFill(p,c){
  var d=SI.docs[c.pid]||{},o={note:[]},f=siIqField(),have=lbSubLeaves(c.o).filter(function(h){return h&&h.start&&h.end;}),old=(d.vals||{})[f],hit=function(l){return have.some(function(h){return h.start<=l.end&&h.end>=l.start;});};
  // تتداخل مع المسجّلة بتاريخ مختلف: ما ننقلها وما نزيدها على «المستخدم»، وتنذكر. واللي داخل المسجّلة هي نفسها
  o.ov=p.lv.filter(function(l){return hit(l)&&!have.some(function(h){return h.start<=l.start&&h.end>=l.end;});});
  if(o.ov.length)p=Object.assign({},p,{lv:p.lv.filter(function(l){return o.ov.indexOf(l)<0;})});o.cut=siCut(p,SI.asOf);
  if(!d.lv||!d.lv.start)o.lv=siLv(p,SI.asOf);
  else if(d.lv.start!==p.start)o.note.push('تاريخ المباشرة في النظام '+d.lv.start+'، وفي الملف '+p.start+'. لا يتغير المسجّل');
  else if(p.used!=null&&Math.abs((+d.lv.used0||0)-siUsed(p,SI.asOf))>0.5)o.note.push('الإجازات المستخدمة المسجّلة '+lbN(+d.lv.used0||0)+'، وفي الملف '+lbN(siUsed(p,SI.asOf))+'. لا يتغير المسجّل');
  if(p.iq&&f){if(!old)o.iq=p.iq;else if(siDig(old)!==p.iq)o.note.push('رقم الإقامة المسجّل مختلف عن الملف. لا يتغير المسجّل');}
  var skip=0;o.lvs=p.lv.filter(function(l){
    if(hit(l))return false;
    if(!o.lv&&(l.cut||!(l.end<d.lv.start||(d.lv.asOf&&l.end<=d.lv.asOf)))){skip++;return false;}return true;});
  if(skip)o.note.push('إجازات لم تُنقل لأن رصيده مسجّل من قبل: '+skip);
  ['hc','he'].forEach(function(k){var f2=k==='hc'?'healthCertExpiry':'healthEduExpiry';if(!p[k])return;if(!c.o[f2])(o.ct=o.ct||{})[f2]=p[k];else if(c.o[f2]!==p[k])o.note.push((k==='hc'?'الشهادة الصحية':'التثقيف الصحي')+' في النظام '+c.o[f2]+'، وفي الملف '+p[k]+'. لا يتغير المسجّل');});
  if(p.fx){if(c.col!=='subEmployees')o.note.push('الخروج النهائي '+p.fx+' لا يُنقل لموظفي الأقسام');else if(!c.o.finalExitDate){if(siFxOn(p))o.fx=p.fx;}else if(c.o.finalExitDate!==p.fx)o.note.push('الخروج النهائي في النظام '+c.o.finalExitDate+'، وفي الملف '+p.fx+'. لا يتغير المسجّل');}
  o.all=have.concat(o.lvs);o.any=!!(o.lv||o.iq||o.lvs.length||o.ct||o.fx);return o;
}
// حالة الصف: del بطاقته نفسها محذوفة أو خرج نهائي (ما ينحفظ، والباقي ينحفظ)، bad ناقص، ask تعارض، need ينتظر الفرع، new جديد، fill موجود ويكتمل، same موجود
function siSt(p){
  if(p.done)return 'done';if(p.bad.length)return 'bad';if(p.clash||p.twin||p.noSys)return 'ask';
  var c=siCard(p);if(!c&&p.like.length&&p.pick!=='new')return 'ask';
  if(c)return siFill(p,c).any?'fill':'same';
  if((SI.del||{})[siId(p)])return 'del';
  var b=SI.brs[p.bi];return b&&(b.nosh||p.shv)?'new':'need';
}
// تنبيهات الصف ومعها الرصيد السالب، ويتغير مع تاريخ «محسوبة حتى»
function siBal(p){if(p.bad.length)return null;var c=siCard(p),f=c?siFill(p,c):null;if(f&&!f.lv)return null;return lbCalc(f?f.lv:siLv(p,SI.asOf),f?f.all:p.lv,[],opsNow().date);}
// والاسم المحذوف ينقرا من آخر قراءة للموجود، فينذكر حتى لو انحذف بعد فتح المعاينة
function siOvT(l){return 'إجازة من '+l.start+' إلى '+l.end+' تتداخل مع إجازة مسجّلة في النظام بتاريخ مختلف، ولا تُنقل ولا تُخصم. تُراجع من «إجازات الموظفين»';}
function siWarn(p){
  var b=siBal(p),c=siCard(p),f=c&&!p.bad.length?siFill(p,c):null,w=p.warn;
  if(!p.card&&(p.lost||(SI.gone||[]).indexOf(xsKey(p.name))>=0))w=w.concat('يوجد موظف بالاسم نفسه حُذف من النظام أو سُجّل خروجه النهائي');
  if(f)f.ov.forEach(function(l){w=w.concat(siOvT(l));});
  if(b&&p.used&&p.start&&SI.asOf<p.start)w=w.concat('أيام الإجازة المستخدمة في الملف لا تُحسب، لأن تاريخ «محسوبة حتى» قبل تاريخ المباشرة');
  if(b)(f?f.cut:siCut(p,SI.asOf)).forEach(function(l){w=w.concat('تُضاف إلى المستخدم إجازة من '+l.start+' إلى '+l.end+' ('+arC(l.n,'يوم')+(l.end>SI.asOf?' حتى '+SI.asOf+'، والباقي يُخصم تلقائياً':'')+')');});
  if(p.fx&&!siFxOn(p)){if(!c||!c.o.finalExitDate)w=w.concat(siFxOld(p.fx));}
  else if(p.fx&&(c?f&&f.fx:!p.like.length||p.pick==='new'))w=w.concat('خروج نهائي من '+p.fx+'، ويُسجَّل مع الحفظ');
  return b&&b.left<0?w.concat('الرصيد سالب'):w;
}
function siOk(p){var s=siSt(p);return (s==='new'||s==='fill')&&(!siWarn(p).length||p.ok===true);}
var SI_T={del:['محذوف سابقاً','bad'],bad:['ناقص','bad'],ask:['تعارض','warn'],need:['جديد، المطلوب الفرع والشفت','warn'],'new':['جديد','ok'],fill:['موجود، يُستكمل','info'],same:['موجود ومكتمل','neutral'],done:['تم الحفظ','ok']};
function siBranches(){
  var L=_reqAllBranches().filter(function(b){return b&&b.name;}).map(function(b){return {id:b.id,name:b.name,sup:b.owner||''};}).sort(function(a,b){return a.name.localeCompare(b.name,'ar');}),lab=null;
  supEmps().forEach(function(e){(e.branches||[]).forEach(function(b){if(b&&b.isLabBranch&&!lab)lab={id:'',name:'المعمل',sup:e.id,lab:true,nosh:true};});});
  L=L.filter(function(b){return !lab||b.name!==lab.name;});
  if(lab)L.push(lab);return L.concat({id:BZ_DRV,name:'السائقون (بدون شفت)',sup:'',nosh:true,drv:true});
}
async function siLoad(){
  await loadLists();
  var r=await Promise.all([fbGet('employees',{fresh:true}),fbGet('subEmployees',{fresh:true}),fbGet('empProfiles',{fresh:true})]);
  emps=r[0];subs=r[1];SI.docs={};r[2].forEach(function(d){SI.docs[d.id]=d;});
  SI.cards=r[0].filter(function(e){return !e.deleted;}).map(function(e){return {pid:'emp_'+e.id,id:e.id,col:'employees',name:e.name||'',o:e};})
    .concat(r[1].filter(function(s){return !s.deleted;}).map(function(s){return {pid:s.id,id:s.id,col:'subEmployees',name:s.name||'',o:s};}));
  SI.gone=r[0].concat(r[1]).filter(function(s){return s.deleted;}).concat(typeof _subsOut!=='undefined'?_subsOut:[]).map(function(s){return xsKey(s.name);});SI.del={};r[1].forEach(function(s){if(s.deleted)SI.del[s.id]='del';});(typeof _subsOut!=='undefined'?_subsOut:[]).forEach(function(s){SI.del[s.id]='out';});SI.brs=siBranches();
}
// ── الشاشة ──
function siOpen(){
  if(!siCan())return;SI.rows=[];SI.asOf='';SI.msg='';siRender();
}
function siBack(){if(SI.busy)return;SI.rows=[];SI.docs={};SI.cards=[];pfInit(PF.body);}
function siRender(){
  var b=PF.body;if(!b)return;
  var h='<div class="mb-10">'+UI.btn({label:'رجوع إلى القائمة',variant:'ghost',small:true,onclick:'siBack()'})+'</div><b class="fs-16">رفع ملف الموظفين</b>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-10 mt-4">الملف يُقرأ في جهازك فقط، ولا يُحفظ شيء قبل المراجعة. يؤخذ منه الاسم وتاريخ المباشرة والإجازات ورقم الإقامة، والفرع والشفت والمسمى وتواريخ الشهادات والخروج النهائي القادم إذا كانت موجودة. يمكن اختيار أكثر من ملف معاً (حتى 3)، وتندمج بالاسم. لا يُقرأ الراتب ولا الآيبان ولا رقم الجواز.</div>'+
    '<label class="ui-btn ui-btn-soft w-100p cur-pointer mb-10">'+UI.icon('upload',16)+'<span>'+(SI.rows.length?'اختيار ملف آخر':'اختيار الملف (‎.xlsx حتى 3 ميجا)')+'</span><input type="file" id="si-f" accept=".xlsx" multiple style="display:none" onchange="siPick(this)"/></label><div id="si-out" aria-live="polite">'+(SI.msg||'')+'</div>';
  if(SI.rows.length){
    h+='<label class="flbl" for="si-as">الإجازات المستخدمة في الملف محسوبة حتى يوم</label><input class="finp" type="date" id="si-as" max="'+opsNow().date+'" value="'+UI.attr(SI.asOf)+'" onchange="siAs(this.value)"/>'+
      '<div class="ui-hint mb-10">لا تُخصم إجازات ما قبل هذا اليوم مرة أخرى، ويُخصم ما بعده تلقائياً.</div><div id="si-sum"></div><div id="si-rows"></div><div class="mt-10" id="si-go"></div>';
  }
  b.innerHTML=h;if(SI.rows.length)siPaint();
}
// تغيّر تنبيه الصف بعد تأكيده: التأكيد السابق ما يكفي
function siAgain(L,fn){var t=function(p){return siWarn(p).join('|');},was=L.map(t);fn();L.forEach(function(p,i){if(p.ok&&t(p)!==was[i])p.ok=false;});siPaint();}
function siAs(v){siAgain(SI.rows,function(){if(/^\d{4}-\d\d-\d\d$/.test(v)&&v<=opsNow().date)SI.asOf=v;});}
function siPaint(){
  var n={},ready=0;SI.rows.forEach(function(p){var s=siSt(p);n[s]=(n[s]||0)+1;if(siOk(p))ready++;});
  document.getElementById('si-sum').innerHTML=UI.stats([{value:(n['new']||0)+(n.need||0),label:'جديد',tone:'info'},{value:(n.fill||0)+(n.same||0)+(n.done||0),label:'موجود',tone:'ok'},{value:n.bad||0,label:'ناقص',tone:n.bad?'bad':'ok'},{value:(n.ask||0)+(n.del||0),label:'تعارض',tone:n.ask||n.del?'warn':'ok'}]);
  document.getElementById('si-rows').innerHTML=SI.rows.map(siRowHtml).join('');
  document.getElementById('si-go').innerHTML=ready?UI.btn({label:'حفظ '+ready+' من '+SI.rows.length,icon:'check',block:true,onclick:'siSave()'}):UI.note('لا توجد صفوف جاهزة للحفظ. يجب اختيار الفرع والشفت للموظفين الجدد، وتأكيد الصفوف التي تحتاج مراجعة.','info');
}
function siRowHtml(p,i){
  var s=siSt(p),t=SI_T[s],c=siCard(p),h='',f=c&&(s==='fill'||s==='same')?siFill(p,c):null;
  h+='<div class="card mb-8" id="si-r'+i+'"><div class="list-row"><div class="flex-1 minw-0"><b class="fs-14">'+esc(p.name)+'</b><div class="fs-12 c-text-2 mt-2">صف '+p.n+(p.start?' · المباشرة <span dir="ltr">'+esc(p.start)+'</span>':'')+(p.lv.length?' · إجازات سابقة '+p.lv.length:'')+(p.iq?' · رقم الإقامة موجود':'')+(p.hc||p.he?' · الشهادات موجودة':'')+'</div></div>'+UI.chip(t[0],t[1])+'</div>';
  if(p.bad.length)h+='<div class="fs-12 c-bad lh-1_7 mt-4">'+p.bad.map(esc).join('<br>')+'. يجب تصحيح الملف ورفعه مرة أخرى.</div>';
  if(p.clash)h+='<div class="fs-12 c-bad lh-1_7 mt-4">بطاقة واحدة في النظام تطابق أكثر من صف في الملف.</div>';
  if(p.twin)h+='<div class="fs-12 c-bad lh-1_7 mt-4">يوجد موظف بالاسم نفسه وتاريخ المباشرة نفسه ورقم إقامة مختلف. يجب تمييز الاسم في الملف.</div>';
  if(p.noSys)h+='<div class="fs-12 c-bad lh-1_7 mt-4">الاسم في النظام «'+esc(p.sys)+'» غير موجود. يجب تصحيح الملف ورفعه مرة أخرى، حتى لا تتكرر البطاقة.</div>';
  if(s==='del')h+='<div class="fs-12 c-bad lh-1_7 mt-4">'+siDelT(p)+'. لا يُحفظ هذا الصف، ويُحفظ باقي القائمة.</div>';
  if(s==='done'||(s==='del'&&!p.like.length))return h+'</div>';
  if(!p.bad.length&&!p.clash&&!p.twin&&!p.noSys){
    if(p.like.length)h+='<label class="flbl mt-6" for="si-k'+i+'">يوجد اسم مشابه في النظام</label><select class="finp" id="si-k'+i+'" onchange="siSet('+i+',\'pick\',this.value)"><option value="">اختيار</option>'+p.like.map(function(x){return '<option value="'+UI.attr(x.pid)+'"'+(p.pick===x.pid?' selected':'')+'>الموظف نفسه: '+esc(x.name)+(x.o.role?' ('+esc(x.o.role)+')':'')+'</option>';}).join('')+'<option value="new"'+(p.pick==='new'?' selected':'')+'>موظف آخر جديد</option></select>';
    if(s==='need'||s==='new')h+='<div class="fgrid mt-6"><div><label class="flbl" for="si-b'+i+'">الفرع</label><select class="finp" id="si-b'+i+'" onchange="siSet('+i+',\'bi\',this.value)"><option value="">اختيار</option>'+SI.brs.map(function(b,j){return '<option value="'+j+'"'+(String(p.bi)===String(j)?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select></div>'+
      '<div><label class="flbl" for="si-s'+i+'">الشفت</label><select class="finp" id="si-s'+i+'"'+((SI.brs[p.bi]||{}).nosh?' disabled':'')+' onchange="siSet('+i+',\'shv\',this.value)"><option value="">اختيار</option>'+Object.keys(BZ_SH).map(function(k){return '<option value="'+k+'"'+(p.shv===k?' selected':'')+'>'+BZ_SH[k]+'</option>';}).join('')+'</select></div></div>'+
      '<div class="fs-12 c-text-2">'+(SI.brs[p.bi]?'المشرف: '+esc(siSupName(SI.brs[p.bi].sup)||'غير محدد')+(p.role?' · المسمى: '+esc(p.role):''):'موظفو الأقسام الإدارية يُضافون من «إضافة موظف» أو «نقل بيانات النظام السابق» أولاً، ثم يُرفع الملف لاستكمال بياناتهم.')+'</div>';
    if(f){var w=[f.lv?'تاريخ المباشرة والرصيد':'',f.lvs.length?'إجازات سابقة ('+f.lvs.length+')':'',f.iq?'رقم الإقامة':'',f.ct?'تواريخ الشهادات':'',f.fx?'الخروج النهائي من '+f.fx:''].filter(Boolean);
      h+='<div class="fs-12 c-text-2 lh-1_7 mt-4">'+(w.length?'يُضاف إلى بطاقته: '+w.join('، ')+'.':'لا يوجد جديد لإضافته.')+f.note.map(function(x){return '<br>'+esc(x)+'.';}).join('')+'</div>';}
    var b=siBal(p),wr=siWarn(p);if(b&&s!=='del')h+='<div class="fs-12 mt-4 '+(b.left<0?'c-bad':'c-text-2')+'">الرصيد في النظام بعد الحفظ: '+arC(b.left,'يوم')+(b.left<0?' (سالب)':'')+'</div>';
    if(s==='same'){var w2=wr.filter(function(x){return /^خروجه النهائي بتاريخ|إجازة مسجّلة في النظام/.test(x);});if(w2.length)h+='<div class="fs-12 c-warn lh-1_7 mt-4">'+w2.map(esc).join('<br>')+'</div>';}
    if(wr.length&&s!=='same'&&s!=='del')h+='<div class="fs-12 c-warn lh-1_7 mt-4">'+wr.map(esc).join('<br>')+'</div><label class="fs-13 d-flex ai-center gap-6 mt-6"><input type="checkbox" id="si-o'+i+'"'+(p.ok?' checked':'')+' onchange="siSet('+i+',\'ok\',this.checked)"/> تمت المراجعة، ويُحفظ كما في الملف</label>';
  }
  return h+'</div>';
}
function siSupName(id){var e=emps.find(function(x){return x.id===id;});return e?e.name||'':'';}
function siSet(i,k,v){var p=SI.rows[i];if(!p||SI.busy)return;if(k==='ok'){p.ok=v;p.okW=siWarn(p).join('|');siPaint();return;}siAgain([p],function(){p[k]=k==='bi'?(v===''?null:+v):v;if(k==='bi'&&(SI.brs[p.bi]||{}).nosh)p.shv='';});}
function siPre(p){ // الفرع والشفت من الملف
  var k=function(v){return xsKey(v).replace(/^فرع /,'');},m=p.br?SI.brs.map(function(b,j){return j;}).filter(function(j){return k(SI.brs[j].name)===k(p.br);}):[];
  p.bi=m.length===1?m[0]:null;if(p.br&&p.bi==null&&/^(ال)?سا[ئي]ق/.test(k(p.br)))p.bi=SI.brs.length-1;
  p.shv=/صباح/.test(p.sh||'')?'am':/مسا/.test(p.sh||'')?'pm':'';if(p.br&&p.bi==null)p.warn.push('الفرع «'+p.br+'» غير موجود في النظام');
}
async function siPick(inp){
  var f=[].slice.call(inp.files||[]);inp.value='';if(!f.length||!siCan()||SI.busy)return;if(f.length>3){SI.msg=UI.note('الحد الأعلى 3 ملفات في المرة','bad');siRender();return;}
  SI.rows=[];SI.msg='<div class="load-st">جارٍ قراءة الملف...</div>';siRender();
  try{
    var x={sheets:[]};for(var i=0;i<f.length;i++){var y=await xsReadAll(f[i],40);y.sheets.forEach(function(s){s.d1904=y.d1904;x.sheets.push(s);});}await siLoad();
    var r=siParse(x,opsNow().date);siMatch(r.rows,SI.cards,SI.docs);SI.rows=r.rows;SI.asOf=r.asOf||opsNow().date;SI.rows.forEach(siPre);SI.msg='';
  }catch(e){SI.rows=[];SI.msg=UI.note(esc(e.xs?e.message:'تعذّرت قراءة الملف: '+(e.message||'')),'bad');}
  siRender();
}
// رقم ثابت من الاسم وتاريخ المباشرة (بدون رقم الإقامة): جهازان في نفس اللحظة أو إعادة بعد انقطاع يكتبون نفس البطاقة
function siId(p){var a=5381,b=52711,t=xsKey(p.name)+'|'+p.start;for(var i=0;i<t.length;i++){a=(a*33^t.charCodeAt(i))>>>0;b=(b*31+t.charCodeAt(i))>>>0;}return 'xl'+a.toString(36)+b.toString(36);}
function siDelT(p){return (SI.del||{})[siId(p)]==='out'?'مسجّل خروجه النهائي في النظام بالاسم وتاريخ المباشرة نفسيهما':'محذوف من النظام بالاسم وتاريخ المباشرة نفسيهما';}
function siNew(p){
  var b=SI.brs[p.bi],now=new Date().toISOString(),d={name:p.name,role:p.role||'',phone:'',healthEduExpiry:p.he||'',healthCertExpiry:p.hc||'',supervisorId:b.sup||'',supervisorName:siSupName(b.sup),createdAt:now,via:'excel'};
  Object.assign(d,siFx(p));
  if(b.lab)d.isLabEmp=true;else bzApply(null,d,{bid:b.id,name:b.drv?'السائقين':b.name,sh:b.nosh?'':p.shv});
  return Object.assign(d,siLeaves([],p.lv));
}
// خروج نهائي قادم (نفس حقول fxSet في js/finalexit.js): يبقى في القوائم لين يومه. الموجود له خروج ما يتغير
function siFxOn(p){return !!p.fx&&p.fx>opsNow().date;} // وصل يومه والمعاينة مفتوحة: ما يُسجَّل من هنا
function siFxOld(d){return 'خروجه النهائي بتاريخ '+d+' ليس تاريخاً قادماً، ولا يُنقل. يُسجَّل من «إجازات الموظفين»';}
function siFx(p){return siFxOn(p)?{finalExitDate:p.fx,finalExitAt:new Date().toISOString(),finalExitNote:'من ملف الموظفين'}:{};}
// الإجازات بتواريخها في سجل البطاقة نفسه، وبدون نوع لأن الملف ما يذكره. واللي ما خلصت للحين تصير إجازته الحالية
function siLeaves(old,add){
  if(!add.length)return {};
  var t=opsNow().date,o={leaves:old.concat(add.map(function(l){return {start:l.start,end:l.end,src:'excel'};}))},c=add.find(function(l){return l.end>=t;});
  if(c){o.leaveStart=c.start;o.leaveEnd=c.end;}return o;
}
function siProfile(id,p,o,raw){
  var d=raw?_fbDoc(raw):{},f=siIqField(),u={subId:id,name:d.name||p.name};
  if(o.iq&&f){u.vals=Object.assign({},d.vals||{});u.vals[f]=o.iq;u.at=d.at||attNowIso();if(!d.vals)u.reopen=true;} // reopen: الموظف يكمّل الباقي أول ما يدخل
  if(o.lv){u.lv=o.lv;u.lv.hist=((d.lv&&d.lv.hist)||[]).concat([lbStamp({b:lbF(d.lv||{}),a:lbF(o.lv)})]);if(d.lv&&d.lv.adj)u.lv.adj=d.lv.adj;}
  if(!u.vals&&!u.lv)return null;
  return raw?{col:'empProfiles',id:id,data:u,raw:raw}:{col:'empProfiles',id:id,add:u};
}
// بطاقته انحذفت أو انسجل خروجه والحفظ شغّال: ما ينكتب عليها شي، وصفه يرجع للمراجعة، والباقي ينحفظ بضغطة ثانية
function siLost(p,c){
  SI.cards=SI.cards.filter(function(x){return x!==c&&x.pid!==c.pid;});SI.gone=(SI.gone||[]).concat(xsKey(c.name),xsKey(p.name));
  p.lost=1;p.card=null;p.like=p.like.filter(function(x){return x.pid!==c.pid;});if(p.pick===c.pid)p.pick='';p.ok=false;
  throw _xsErr('الموظف «'+c.name+'» '+(c.o.deleted?'حُذف من النظام':'سُجّل خروجه النهائي')+' أثناء الحفظ، ولم يُحفظ له شيء. يُحفظ باقي القائمة بالضغط على «حفظ» مرة أخرى');
}
// البطاقة وسجلها المحمي ينكتبان سوا أو ما ينكتب شي، وبشرط إن ما غيّرهما أحد بعد ما قريناهما.
// سبقنا جهاز ثاني أو الموظف نفسه: نقرا من جديد ونكمّل الناقص بس. يرجّع true لو انكتب شي
async function siWrite(p){
  for(var t=0;;t++){
    var c=siCard(p),nw=!c,id=c?c.pid:siId(p),W=[],rp=await attRaw('empProfiles',id);
    if(nw){
      if((SI.del||{})[id])throw _xsErr('الموظف «'+p.name+'» '+siDelT(p));
      var rc0=await attRaw('subEmployees',id);
      if(rc0&&_fbDoc(rc0).deleted){(SI.del=SI.del||{})[id]='del';throw _xsErr('الموظف «'+p.name+'» '+siDelT(p)+'. يُحفظ باقي القائمة بالضغط على «حفظ» مرة أخرى');}
      if(rc0){SI.docs[id]=rp?_fbDoc(rp):{};p.card={pid:id,id:id,col:'subEmployees',name:p.name,o:_fbDoc(rc0)};continue;}
      var d=siNew(p);W.push({col:'subEmployees',id:id,add:d});W.push(siProfile(id,p,{iq:p.iq,lv:siLv(p,SI.asOf)},rp));
    }else{
      var rc=await attRaw(c.col,c.id);if(!rc)throw _xsErr('بطاقة «'+c.name+'» لم تعد موجودة في النظام');
      c.o=_fbDoc(rc);if(c.o.deleted||bzGone(c.o,bizDate()))siLost(p,c);
      SI.docs[c.pid]=rp?_fbDoc(rp):{};
      var o=siFill(p,c);if(!o.any)return false;
      if(o.lvs.length||o.ct||o.fx){var u=o.lvs.length?siLeaves([],o.lvs):{};if(u.leaves)u.leaves=fbKeep(rc,'leaves',u.leaves);if(c.o.leaveEnd&&c.o.leaveEnd>=opsNow().date){delete u.leaveStart;delete u.leaveEnd;}W.push({col:c.col,id:c.id,data:Object.assign(u,o.ct||{},o.fx?siFx(p):{}),raw:rc});}
      W.push(siProfile(c.pid,p,o,rp));
    }
    W=W.filter(Boolean);window._lbCh=p.name+': من ملف الموظفين';window._lbWas='';
    try{await fbTx(W);}catch(e){if(t<3&&e&&e.conflict)continue;throw e;}finally{window._lbCh=window._lbWas='';}
    if(nw){d=Object.assign({id:id},W[0].add);subs.push(d);SI.cards.push(p.card={pid:id,id:id,col:'subEmployees',name:p.name,o:d});}
    return true;
  }
}
async function siSave(){
  if(!siCan()||SI.busy)return;
  // المعاينة بقيت مفتوحة وتغيّر التنبيه (مثل خروج وصل يومه): التأكيد السابق ما يكفي
  var old=SI.rows.filter(function(p){return p.ok&&!p.done&&p.okW!=null&&p.okW!==siWarn(p).join('|');});
  if(old.length){old.forEach(function(p){p.ok=false;});SI.msg=UI.note('تغيّرت تنبيهات بعض الصفوف منذ مراجعتها. الرجاء مراجعتها ثم الحفظ','warn');siRender();return;}
  SI.msg='';
  var L=SI.rows.filter(siOk),nw=L.filter(function(p){return siSt(p)==='new';}).length;if(!L.length)return;
  if(!confirm('حفظ '+arC(L.length,'موظف',1)+'؟ الجديد '+nw+'، واستكمال بيانات '+(L.length-nw)+'.'))return;
  SI.busy=true;var n=0,go=document.getElementById('si-go'),say=function(t){if(go)go.innerHTML='<div class="load-st">'+t+'</div>';};say('جارٍ الحفظ...');
  try{
    // نقرا الموجود من جديد: لو جهاز ثاني أضاف أحد في نفس الوقت ما يتكرر
    var key=function(p){var b=SI.brs[p.bi];return b?b.id+'|'+b.name:'';},keep=SI.rows.map(key),st=function(p){var c=siCard(p);return siSt(p)+'|'+(c?c.pid:'')+'|'+siWarn(p).join('|');},was=L.map(st);
    await siLoad();SI.rows.forEach(function(p,i){if(keep[i]){var j=SI.brs.findIndex(function(b){return b.id+'|'+b.name===keep[i];});p.bi=j<0?null:j;}});siMatch(SI.rows,SI.cards,SI.docs);
    var ch=L.filter(function(p,i){return st(p)!==was[i];});ch.forEach(function(p){p.ok=false;}); // تغيّر صفه: مراجعته السابقة ما تكفي
    if(ch.length)throw _xsErr('تغيّرت بيانات الموظفين في النظام أثناء المراجعة. الرجاء مراجعة القائمة ثم الحفظ');
    for(;n<L.length;n++){
      var p=L[n];say('جارٍ الحفظ '+(n+1)+' من '+L.length);await siWrite(p);
      p.done=true;p.iq='';
    }
    SI.busy=false;SI.msg=UI.note('تم حفظ '+arC(n,'موظف',1)+'. كلمة السر لكل موظف من زر «كلمة السر» في القائمة، ويغيّرها الموظف بعد أول دخول.','ok');siRender();
  }catch(e){SI.busy=false;SI.msg=UI.note(esc(e.xs?e.message:'تم حفظ '+n+' من '+L.length+' وتوقف الحفظ: '+(e.message||'')+'. يمكن الضغط على «حفظ» مرة أخرى، ولا يتكرر المحفوظ.'),'bad');siRender();}
}
