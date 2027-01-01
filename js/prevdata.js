// ══ نقل بيانات النظام السابق ══ داخل «بيانات الموظفين»، للرئيس التنفيذي بس.
// ملف Excel ينقرا في متصفحه هو (js/xlsxsafe.js) وما ينرفع لأي مكان: المشرفين وأقسامهم ونقاطهم، وفروعهم وعدد زياراتها، وتواريخ التراخيص.
// أوراقه تنعرف من عناوينها: «المشرف» مع «القسم»، «الفرع» مع «المشرف»، «الفرع» مع أسماء التراخيص، «المشرف» مع «النوع».
// وورقة «الموظف» مع «القسم الإداري»: بطاقة لموظف القسم (المحاسب، أمين المستودع...)، وأيقوناته من ورقة الأقسام نفسها.
// وورقة «الموظف» مع «الفرع» و«الشفت»: موظفو الفروع والسائقون والمعمل، ومشرف كل واحد هو مشرف فرعه بعد النقل. الموجود بالاسم ما يتكرر، وينتقل مع فرعه لمشرفه الجديد بس. والاسم القريب من موجود يوقف للمراجعة.
// الفرع اللي له اسمان ينكتب «اسم / اسم»، ويؤخذ المطابق لاسمه في النظام.
// كل تغيير ينعرض قبل الحفظ (من كذا إلى كذا). ما ينشال قسم من أحد، والترخيص المكتوب في النظام ما يتغير، والملف مرة ثانية ما يكرر شي.
// ينحفظ كله سوا أو ما ينحفظ شي، وبشرط إن ما غيّر أحد البطاقات بعد المعاينة. كلمة السر من زر «كلمة السر» بعدها.
var PV={f:null,plan:null,msg:'',busy:false};
var PV_N=[['tm','زيارات الصباح','targetMorning'],['te','زيارات المساء','targetEvening'],['rm','تقييم الصباح','reqMorning'],['re','تقييم المساء','reqEvening'],['om','إشراف الصباح','ovTargetMorning'],['oe','إشراف المساء','ovTargetEvening'],['qm','جودة الصباح','qTargetMorning'],['qe','جودة المساء','qTargetEvening']];
function pvK(v){return xsKey(v).replace(/^فرع /,'').replace(/[\s\-–]+/g,' ').trim();}
// المطابق للاسم كامل أول، ولو ما فيه: «اسم / اسم» أي واحد منهما
function pvHit(L,v){var k=pvK(v),a=L.filter(function(x){return pvK(x.b.name)===k;});if(a.length)return a;k=String(v).split('/').map(pvK).filter(Boolean);return L.filter(function(x){return k.indexOf(pvK(x.b.name))>=0;});}
// اسمان متقاربان: أحدهما داخل الآخر بكلماته، أو الفرق حرفان أو أقل في اسم طويل
function pvNear(a,b){
  a=xsKey(a);b=xsKey(b);if(!a||!b)return false;var A=a.split(' '),B=b.split(' '),s=A.length<B.length?A:B,l=s===A?B:A;if(s.every(function(w){return l.indexOf(w)>=0;}))return true;
  a=a.replace(/ /g,'');b=b.replace(/ /g,'');var n=Math.min(a.length,b.length),mx=n>=7?2:n>=4?1:0;if(Math.abs(a.length-b.length)>mx)return false;
  var p=[];for(var j=0;j<=b.length;j++)p[j]=j;for(var i=1;i<=a.length;i++){var c=[i];for(j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[b.length]<=mx;
}
// الموظف على هالفرع؟ برقم الفرع، والبطاقة القديمة اللي رقم فرعها فاضي أو هو الاسم نفسه تتطابق بالاسم
function pvOn(s,b){if(s.isLabEmp||b.isLabBranch)return !!s.isLabEmp&&!!b.isLabBranch;var q=bzOf(s);return q.bid&&q.bid===b.branchId?true:(!q.bid||pvK(q.bid)===pvK(q.name))&&!!q.name&&pvK(q.name)===pvK(b.name);}
function pvYes(v){return /^(نعم|yes|1|✓)$/.test(xsKey(v));}
// الأوراق → {sup:{اسم:{name,sys,type,role}}, mod:[{sup,mod,pts}], br:[...], lic:[{br,name,vals}], bad:[]}
function pvParse(x){
  var F={sup:[],mod:[],br:[],lic:[],emp:[],st:[],bad:[]},lic=licFields();
  x.sheets.forEach(function(s){
    var hi=-1,at={},ls=[];
    for(var i=0;i<Math.min(s.rows.length,15)&&hi<0;i++){at={};ls=[];s.rows[i].forEach(function(v,j){var k=pvK(v);if(!k)return;if(k===pvK('الوردية'))k=pvK('الشفت');if(at[k]==null)at[k]=j;var f=lic.find(function(l){return pvK(l.label)===k;});if(f)ls.push([f.key,j]);});if(at[pvK('المشرف')]!=null||(at[pvK('الموظف')]!=null&&(at[pvK('القسم الإداري')]!=null||(at[pvK('الفرع')]!=null&&at[pvK('الشفت')]!=null)))||(at[pvK('الفرع')]!=null&&ls.length))hi=i;}
    if(hi<0)return;if(s.cut)throw _xsErr('يحتوي الملف على أكثر من '+XS.ROWS+' صف. يجب تقسيمه');
    var c=function(n){return at[pvK(n)];},isMod=c('القسم')!=null,isBr=c('الفرع')!=null;
    s.rows.slice(hi+1).forEach(function(r){
      var g=function(n){var j=c(n),v=j==null?'':r[j];return String(v==null?'':v).replace(/\s+/g,' ').trim().slice(0,80);},w='ورقة «'+(s.name||'')+'» صف '+r.n+': ';
      var num=function(n){var t=g(n);if(t==='')return null;var v=xsNum(t);if(v==null||v<0||v>999||v%1){F.bad.push(w+'رقم غير صحيح في «'+n+'»');return null;}return v;};
      if(c('القسم الإداري')!=null){if(!g('الموظف')&&!g('القسم الإداري')&&!g('المسمى'))return;if(!g('الموظف')||!g('القسم الإداري')){F.bad.push(w+(g('الموظف')?'القسم الإداري غير مكتوب':'اسم الموظف غير مكتوب'));return;}F.emp.push({name:g('الموظف'),dept:g('القسم الإداري'),role:g('المسمى'),w:w});return;}
      if(c('الموظف')!=null&&isBr&&c('الشفت')!=null){if((!g('الموظف')&&!g('الفرع'))||/^(ال)?(اجمالي|مجموع)/.test(xsKey(g('الموظف'))))return;if(!g('الموظف')||!g('الفرع')){F.bad.push(w+(g('الموظف')?'فرع «'+g('الموظف')+'» غير مكتوب':'اسم الموظف غير مكتوب'));return;}F.st.push({name:g('الموظف'),br:g('الفرع'),sh:g('الشفت'),role:g('المسمى'),sup:g('المشرف'),nw:pvYes(g('جديد')),w:w});return;}
      if(isMod){if(g('المشرف')&&g('القسم'))F.mod.push({sup:g('المشرف'),mod:g('القسم'),pts:num('النقاط'),w:w});return;}
      if(!isBr){if(g('المشرف'))F.sup.push({name:g('المشرف'),sys:g('الاسم في النظام'),type:g('النوع'),role:g('المسمى'),w:w});return;}
      if(!g('الفرع'))return;
      if(c('المشرف')!=null){var b={br:g('الفرع'),sup:g('المشرف'),ov:g('مشرف الإشراف'),lab:pvYes(g('معمل')),w:w};PV_N.forEach(function(n){b[n[0]]=num(n[1]);});F.br.push(b);}
      if(ls.length){var L={br:g('الفرع'),v:{},w:w};ls.forEach(function(z){var v=r[z[1]];if(v==null||v===''||/^[-–—]$/.test(String(v).trim()))return;var d=xsDate(v,x.d1904);if(d&&d>='2015-01-01'&&d<='2060-01-01')L.v[z[0]]=d;else F.bad.push(w+'تاريخ غير صحيح');});F.lic.push(L);}
    });
  });
  if(!F.sup.length&&!F.emp.length&&!F.st.length&&!F.mod.length&&!F.br.length&&!F.lic.length)throw _xsErr('لا توجد في الملف أوراق المشرفين أو الموظفين أو الفروع أو التراخيص');
  return F;
}
function pvId(n){var a=5381,b=52711,t=xsKey(n);for(var i=0;i<t.length;i++){a=(a*33^t.charCodeAt(i))>>>0;b=(b*31+t.charCodeAt(i))>>>0;}return a.toString(36)+b.toString(36);}
// مقارنة بيانات من قراءتين: قاعدة البيانات قد ترجّع الحقول بترتيب يختلف من قراءة لقراءة، فنرتّبها أول
function pvJ(v){return JSON.stringify(v,function(k,x){return x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce(function(o,q){o[q]=x[q];return o;},{}):x;});}
// ما سيُكتب فقط: البطاقة الجديدة كاملة، ومن الموجودة الحقول التي تُحفظ. تغيّر الجوال أو مكان الحضور مثلاً لا يوقف الحفظ
function pvSig(P){return pvJ([P.say,Object.keys(P.cards).sort().map(function(i){var c=P.cards[i];return P.isNew[i]?c:[i,c.modules||null,c.points||null,c.branches||null];}),P.lic,P.subs,P.smov]);}
// الملف مع الموجود → الخطة. E: كل البطاقات (ومعها المحذوفة)، L: سجلات التراخيص، S: موظفين الفروع، O: اللي انتهى خروجهم النهائي
function pvPlan(F,E,L,S,day,O){
  var P={cards:{},isNew:{},say:[],lic:[],moves:[],subs:[],smov:[],bad:F.bad.slice(),n:0,day:day,near:0},live=E.filter(function(e){return !e.deleted;}),al={},seen={},cl=function(o){return JSON.parse(JSON.stringify(o));};
  var say=function(id,t){var s=P.say.find(function(q){return q.id===id;});if(!s)P.say.push(s={id:id,t:[]});s.t.push(t);P.n++;};
  var find=function(n){var k=xsKey(al[xsKey(n)]||n),a=live.filter(function(e){return xsKey(e.name)===k;});return a.length===1?a[0]:a.length?'dup':null;};
  // الاسم → بطاقته، أو يكتب السبب ويرجّع null. br: لازم يكون ممن يمسكون الفروع
  var who=function(n,w,nm,br){var e=find(n);if(!e||e==='dup'){P.bad.push(w+(e?'يوجد أكثر من بطاقة باسم «'+n+'»':nm+' «'+n+'» غير موجود'));return null;}if(br&&(isAdminKind(e)||supType(e)==='quality')){P.bad.push(w+'«'+e.name+'» ليس مشرف فروع، ولا تُسند إليه الفروع');return null;}return e;};
  var gone=function(n){var k=xsKey(n),q=function(x){return xsKey(x.name)===k;};return E.concat(S||[]).some(function(x){return x.deleted&&q(x);})?' (يوجد بالاسم نفسه بطاقة محذوفة)':(O||[]).some(q)?' (يوجد بالاسم نفسه موظف سُجّل خروجه النهائي)':'';};
  var twice=function(k,w,t){if(seen[k]){P.bad.push(w+t+' مكرر في الملف، ويؤخذ الأول');return true;}seen[k]=1;return false;};
  var card=function(e){return P.cards[e.id]||(P.cards[e.id]=cl(e));};
  // موظف موجود يتبع مشرف فرعه: مشرفه بس يتغير، وفرعه وشفته وكلمة سره كما هي
  var follow=function(s,to){if(s.supervisorId!==to.id&&!P.smov.some(function(x){return x.id===s.id;}))P.smov.push({id:s.id,name:s.name||'',from:s.supervisorId||'',to:to.id,toName:to.name,uid:(s.att||{}).uid||''});};
  var inF={};F.st.forEach(function(r){inF[xsKey(r.name)]=1;});
  // المشرفين
  F.sup.forEach(function(s){
    if(s.sys)al[xsKey(s.name)]=s.sys;var e=find(s.name);
    if(e==='dup'){P.bad.push(s.w+'يوجد أكثر من بطاقة باسم «'+(s.sys||s.name)+'»');return;}
    if(e)return;if(s.sys){P.bad.push(s.w+'الاسم «'+s.sys+'» غير موجود في النظام');return;}
    var id='pv'+pvId(s.name),old=E.find(function(q){return q.id===id;});if(old){P.bad.push(s.w+'«'+s.name+'» محذوف من النظام');return;}
    var kind=/جوده/.test(xsKey(s.type))?'quality':/تشغيل/.test(xsKey(s.type))?'branch_oversight':'branch',ut=listItems('userTypes').find(function(u){return u.id===kind;})||listItems('userTypes').find(function(u){return u.kind===kind;});
    e={id:id,name:s.name,role:s.role||'مشرف',phone:'',healthEduExpiry:'',healthCertExpiry:'',pin:'',modules:[],points:{},supType:kind,userType:ut?ut.id:kind,bonusSet:true,deptHead:false,managerId:'',opsMgr:false,branches:[]};
    live.push(e);P.isNew[id]=1;card(e);say(id,'بطاقة جديدة: '+(SUP_TYPES[kind]||'')+gone(s.name));
  });
  // موظفو الأقسام الإدارية: بطاقة جديدة في قسمهم. الموجود ما يتغير قسمه
  F.emp.forEach(function(s){
    if(twice('e:'+xsKey(s.name),s.w,'الموظف «'+s.name+'»'))return;var e=find(s.name),k=xsKey(s.dept);
    if(e==='dup'){P.bad.push(s.w+'يوجد أكثر من بطاقة باسم «'+s.name+'»');return;}
    var D=listItems('userTypes').filter(function(u){return xsKey(u.name)===k;}),d=D[0];
    if(D.length!==1||(d.kind||'admin')!=='admin'){P.bad.push(s.w+(D.length>1?'يوجد أكثر من قسم باسم «'+s.dept+'»':d?'«'+s.dept+'» ليس قسماً إدارياً':'القسم «'+s.dept+'» غير موجود. يجب الضغط على «مطابقة الأقسام مع الهيكل الإداري» من «الهيكلة» أولاً'));return;}
    if(e){if(orgDept(e)!==d.id)P.bad.push(s.w+'«'+e.name+'» مسجّل في قسم آخر، ولا يتغير قسمه من هنا');else if(s.role&&xsKey(e.role)!==xsKey(s.role))P.bad.push(s.w+'مسمى «'+e.name+'» في النظام «'+(e.role||'')+'»، ولا يتغير من هنا');return;}
    if((S||[]).some(function(q){return !q.deleted&&xsKey(q.name)===xsKey(s.name);})){P.bad.push(s.w+'«'+s.name+'» مسجّل بين موظفي الفروع');return;}
    var id='pv'+pvId(s.name);if(E.some(function(q){return q.id===id;})){P.bad.push(s.w+'«'+s.name+'» محذوف من النظام');return;}
    e={id:id,name:s.name,role:s.role||'موظف',phone:'',pin:'',modules:[],points:{},supType:'admin',userType:d.id,bonusSet:true,deptHead:false,managerId:'',opsMgr:false,branches:[]};
    live.push(e);P.isNew[id]=1;card(e);say(id,'بطاقة جديدة: '+e.role+'، قسم '+d.name+gone(s.name));
  });
  // الأقسام والنقاط: تنضاف وما ينشال شي
  F.mod.forEach(function(m){
    var e=who(m.sup,m.w,'المشرف');if(!e)return;
    var k=xsKey(m.mod),d=MODS.find(function(q){return q.id===m.mod||xsKey(q.n)===k||xsKey(uxName(q.id,q.n))===k;})||(k===xsKey('تقييم الفروع (الجودة)')?{id:'q_branch_eval',n:m.mod,q:1}:k===xsKey('تقييم الموظفين (الجودة)')?{id:'q_emp_eval',n:m.mod,q:1}:null);
    if(!d){P.bad.push(m.w+'القسم «'+m.mod+'» غير معروف');return;}
    if(d.adminOnly){P.bad.push(m.w+'القسم «'+m.mod+'» للرئيس التنفيذي فقط');return;}
    if(d.id==='income'){P.bad.push(m.w+'قسم «'+m.mod+'» يُضاف من بطاقة الموظف');return;}
    if(twice('m:'+e.id+':'+d.id,m.w,'القسم «'+m.mod+'» للمشرف نفسه'))return;
    var c=card(e),has=(c.modules||[]).indexOf(d.id)>=0;
    if(!d.q&&!d.always&&!has){if(_acList(c)){P.bad.push(m.w+'صلاحيات «'+c.name+'» من الأدوار، ويُضاف القسم من هناك');return;}c.modules=(c.modules||[]).concat(d.id);say(c.id,'يُضاف قسم «'+d.n+'»');}
    if(m.pts!=null&&(d.pts||d.q)){var o=(c.points||{})[d.id];if(o!==m.pts){c.points=Object.assign({},c.points);c.points[d.id]=m.pts;say(c.id,'نقاط «'+d.n+'»: '+(o==null?m.pts:'من '+o+' إلى '+m.pts));}}
  });
  // الفروع والزيارات والنقل بين المشرفين
  F.br.forEach(function(r){
    if(twice('b:'+pvK(r.br),r.w,'الفرع «'+r.br+'»'))return;
    var own=null,ix=-1,hit=[],to=r.sup?who(r.sup,r.w,'المشرف',true):null,ov=r.ov?who(r.ov,r.w,'مشرف الإشراف',true):null;if((r.sup&&!to)||(r.ov&&!ov))return;
    live.forEach(function(e){var c=P.cards[e.id]||e;if(supType(c)==='quality')return;(c.branches||[]).forEach(function(b,i){if(b&&b.name&&!_isOvCopy(b,e))hit.push({e:e,i:i,b:b});});});hit=pvHit(hit,r.br);if(hit.length===1){own=hit[0].e;ix=hit[0].i;if(twice('bm:'+pvK(hit[0].b.name),r.w,'الفرع «'+hit[0].b.name+'»'))return;}hit=hit.length;
    if(hit>1){P.bad.push(r.w+'الفرع «'+r.br+'» مكرر في النظام');return;}
    var t=[],c,b;
    if(!hit){
      if(!r.lab||!to){P.bad.push(r.w+'الفرع «'+r.br+'» غير موجود في النظام');return;}
      c=card(to);b={name:r.br.split('/')[0].trim()||r.br,region:'',targetMorning:0,targetEvening:0,weeklyTarget:0,monthlyTarget:0,branchId:'br_'+pvId(r.br),startDate:day,isLabBranch:true};c.branches=(c.branches||[]).concat(b);own=to;t.push('إضافة المعمل');
    }else{
      c=card(own);b=c.branches[ix];
      if(to&&to.id!==own.id){
        if(!b.branchId)b.branchId='br_'+pvId(r.br);
        c.branches.splice(ix,1);var fr=own;c=card(to);c.branches=(c.branches||[]).concat(b);own=to;t.push('ينتقل من '+fr.name+' إلى '+to.name);
        var al0=(S||[]).filter(function(s){return !s.deleted&&!bzGone(s,day)&&pvOn(s,b);}),ns=al0.filter(function(s){return !s.supervisorId||s.supervisorId===fr.id;});if(!b.isLabBranch)al0.forEach(function(s){if(s.supervisorId&&s.supervisorId!==fr.id&&s.supervisorId!==to.id&&!inF[xsKey(s.name)])P.bad.push(r.w+'«'+s.name+'» في الفرع «'+b.name+'» ومسجّل لدى مشرف آخر، ولا يتغير من هنا');});ns.forEach(function(s){follow(s,to);});if(ns.length)t.push('ينتقل معه موظفوه ('+ns.length+'): '+ns.map(function(s){return s.name;}).join(' و'));
        P.moves.push({bid:b.branchId,from:fr.id,fromName:fr.name,to:to.id,toName:to.name});
      }
    }
    var set=function(k,v){if(v==null||(b[k]||0)===v)return false;b[k]=v;return true;},was=PV_N.map(function(n){return b[n[2]]||0;}),z=PV_N.map(function(n){return set(n[2],r[n[0]]);});
    var two=function(i,nm){if(z[i]||z[i+1])t.push(nm+' صباحاً ومساءً: '+(hit&&was[i]+was[i+1]?'من '+was[i]+' و'+was[i+1]+' إلى ':'')+(b[PV_N[i][2]]||0)+' و'+(b[PV_N[i+1][2]]||0));};
    two(0,'الزيارات في الأسبوع');if(z[0]||z[1])b.weeklyTarget=(b.targetMorning||0)+(b.targetEvening||0);two(2,'التقييمات المطلوبة');
    if(ov&&ov.id!==own.id&&b.oversightSupId!==ov.id){t.push('الإشراف: '+ov.name);b.oversightSupId=ov.id;}two(4,'زيارات الإشراف');two(6,'زيارات الجودة');
    if(t.length)say('b:'+b.branchId+':'+b.name,t.join('، '));
  });
  // موظفو الفروع: بعد الفروع، عشان كل واحد يروح لمشرف فرعه الجديد
  F.st.forEach(function(r){
    var k=xsKey(r.name),m=[],drv=/^(ال)?سا[ئي]ق/.test(xsKey(r.br)),lab=/^(ال)?معمل/.test(xsKey(r.br)),am=/صباح/.test(r.sh),pm=/مسا/.test(r.sh),sh=am&&!pm?'am':pm&&!am?'pm':'';
    if(twice('s:'+k,r.w,'الموظف «'+r.name+'»'))return;
    live.forEach(function(e){var c=P.cards[e.id]||e;if(isAdminKind(c)||supType(c)==='quality')return;(c.branches||[]).forEach(function(b){if(b&&b.name&&!_isOvCopy(b,e)&&lab===!!b.isLabBranch)m.push({e:e,b:b});});});if(!lab||!/^(ال)?معمل$/.test(xsKey(r.br)))m=pvHit(m,r.br);
    var sp=r.sup?who(r.sup,r.w,'المشرف',true):null;if(r.sup&&!sp)return;
    if(sp&&!drv&&m.length===1&&m[0].e.id!==sp.id){P.bad.push(r.w+'«'+r.name+'»: مشرف الفرع «'+m[0].b.name+'» هو '+m[0].e.name+'، وفي الملف '+sp.name);return;}
    var on=(S||[]).filter(function(x){return !x.deleted&&!bzGone(x,day);}),at=function(x){return drv?bzOf(x).bid===BZ_DRV:lab?!!x.isLabEmp:m.length===1&&pvOn(x,m[0].b);},hs=on.filter(function(x){return xsKey(x.name)===k;}),h=hs.filter(at)[0]||hs[0];
    if(h){
      if(hs.length>1)P.bad.push(r.w+'يوجد أكثر من موظف باسم «'+r.name+'» في النظام');
      else if(!drv&&m.length!==1)P.bad.push(r.w+'«'+r.name+'» موجود في النظام، والفرع «'+r.br+'» '+(m.length?'مكرر':'غير موجود'));
      else if(!at(h)||(!drv&&!lab&&sh&&bzOf(h).sh!==sh))P.bad.push(r.w+'«'+r.name+'» موجود في النظام بفرع أو شفت مختلف ('+(h.isLabEmp?'المعمل':bzTxt(bzOf(h)))+')، ولا يتغير من هنا');
      else if(!drv&&m.length===1&&h.supervisorId!==m[0].e.id&&!P.smov.some(function(x){return x.id===h.id;})){follow(h,m[0].e);say('s:'+(lab?'lab':m[0].b.branchId)+':'+m[0].b.name+' · '+m[0].e.name,h.name+': ينتقل إلى '+m[0].e.name);}
      return;
    }
    if(live.some(function(e){return xsKey(e.name)===k;})){P.bad.push(r.w+'«'+r.name+'» له بطاقة بين المشرفين وموظفي الأقسام');return;}
    if(!drv&&m.length!==1){P.bad.push(r.w+'«'+r.name+'»: الفرع «'+r.br+'» '+(m.length?'مكرر':'غير موجود')+' في النظام');return;}
    if(!drv&&!lab&&!sh){P.bad.push(r.w+'«'+r.name+'»: الشفت غير مكتوب أو غير واضح');return;}
    var id='pv'+pvId(r.name);if((S||[]).some(function(x){return x.id===id;})||(O||[]).some(function(x){return x.id===id;})){P.bad.push(r.w+'«'+r.name+'» محذوف من النظام أو سُجّل خروجه النهائي');return;}
    // قد يكون هو نفسه باسم مكتوب بشكل مختلف: موظف في الفرع نفسه أو بدون فرع أو باسم قريب، وليس في الملف. يُضاف فقط بعمود «جديد» = نعم
    var tw=r.nw?[]:on.filter(function(x){return !inF[xsKey(x.name)]&&(at(x)||(!x.isLabEmp&&!bzOf(x).name)||pvNear(x.name,r.name));});
    if(tw.length){P.near++;P.bad.push(r.w+'«'+r.name+'» لم يُضف: قد يكون مسجّلاً باسم آخر ('+tw.slice(0,4).map(function(x){return '«'+x.name+'»';}).join(' أو ')+')');return;}
    var e=drv?sp:m[0].e;
    var d={name:r.name,role:r.role||'',phone:'',healthEduExpiry:'',healthCertExpiry:'',supervisorId:e?e.id:'',supervisorName:e?e.name:''},b=drv?null:m[0].b;
    if(!drv&&!b.branchId){card(e);b=P.cards[e.id].branches.find(function(x){return x&&x.name===b.name;});b.branchId='br_'+pvId(b.name);}
    if(lab)d.isLabEmp=true;else bzApply(null,d,drv?{bid:BZ_DRV,name:'السائقين',sh:''}:{bid:b.branchId,name:b.name,sh:sh},day);
    P.subs.push({id:id,d:d});say('s:'+(drv?BZ_DRV:b.branchId)+':'+(drv?'السائقون':b.name)+(e?' · '+e.name:''),r.name+(d.shift?': '+BZ_SH[d.shift]:'')+gone(r.name));
  });
  // التراخيص: الناقص بس
  var BR=[];live.forEach(function(e){((P.cards[e.id]||e).branches||[]).forEach(function(b){if(b&&b.name&&b.branchId&&!_isOvCopy(b,e))BR.push(b);});});
  F.lic.forEach(function(r){
    if(twice('l:'+pvK(r.br),r.w,'الفرع «'+r.br+'»'))return;
    var b=BR.filter(function(q){return pvK(q.name)===pvK(r.br);});if(b.length!==1){P.bad.push(r.w+'الفرع «'+r.br+'» '+(b.length?'مكرر':'غير موجود')+' في النظام');return;}
    b=b[0];var d=(L||[]).find(function(q){return q.branchId===b.branchId;}),n={},t=[],k=[];
    Object.keys(r.v).forEach(function(f){var nm=(licField(f)||{}).label||f;if(d&&d[f]){if(d[f]!==r.v[f])k.push(nm+' مسجّل '+d[f]);return;}n[f]=r.v[f];t.push(nm+' '+r.v[f]);});
    if(k.length)P.bad.push(r.w+'لا يتغير المسجّل: '+k.join('، '));
    if(t.length){P.lic.push({id:d?d.id:b.branchId,has:!!d,bid:b.branchId,v:n});say('l:'+b.branchId+':'+b.name,t.join('، '));}
  });
  Object.keys(P.cards).forEach(function(id){if(!P.isNew[id]&&JSON.stringify(P.cards[id])===JSON.stringify(live.find(function(e){return e.id===id;})))delete P.cards[id];});
  return P;
}
async function pvLoad(){
  await loadLists();
  var r=await Promise.all([fbGet('employees',{fresh:true}),fbGet('branchLicenses',{fresh:true}),fbGet('subEmployees',{fresh:true})]);
  emps=r[0].filter(function(e){return !e.deleted;});PV.E=r[0];PV.L=r[1];PV.S=r[2];subs=r[2].filter(function(s){return !s.deleted;});return pvPlan(PV.f,r[0],r[1],r[2],bizDate(),typeof _subsOut!=='undefined'?_subsOut:[]);
}
// ── الشاشة ──
function pvOpen(){if(curRole!=='super')return;PV={f:null,plan:null,msg:'',busy:false,left:PV.left||[]};pvRender();}
function pvBack(){if(PV.busy)return;PV.f=PV.plan=null;pfInit(PF.body);}
function pvRender(){
  var b=PF.body,P=PV.plan;if(!b)return;
  var h='<div class="mb-10">'+UI.btn({label:'رجوع إلى القائمة',variant:'ghost',small:true,onclick:'pvBack()'})+'</div><b class="fs-16">نقل بيانات النظام السابق</b>'+
    '<div class="fs-12 c-text-2 lh-1_7 mb-10 mt-4">المشرفون وفروعهم وزياراتهم ونقاطهم، وموظفو الفروع والأقسام الإدارية، وتواريخ تراخيص الفروع. الملف يُقرأ في جهازك فقط، ولا يُحفظ شيء قبل المراجعة. لا يحتوي الملف على كلمات سر.</div>'+
    '<label class="ui-btn ui-btn-soft w-100p cur-pointer mb-10">'+UI.icon('upload',16)+'<span>'+(P?'اختيار ملف آخر':'اختيار الملف (‎.xlsx)')+'</span><input type="file" id="pv-f" accept=".xlsx" style="display:none" onchange="pvPick(this)"/></label><div id="pv-out" aria-live="polite">'+PV.msg+'</div>'+((PV.left||[]).length&&!PV.busy?UI.note('لم تنتقل زيارات اليوم وتقييماته للفروع المنقولة ('+PV.left.length+').','warn')+'<div class="mb-10">'+UI.btn({label:'إكمال نقل سجلات اليوم',variant:'soft',block:true,onclick:'pvAfter()'})+'</div>':'');
  if(P){
    if(P.bad.length)h+=UI.note('<b>للمراجعة، ولا يُحفظ ('+P.bad.length+')</b><br>'+P.bad.map(esc).join('<br>')+(P.near?'<br><b>إذا كان الموظف نفسه:</b> يُكتب اسمه في الملف كما هو مسجّل في النظام.<br><b>إذا كان موظفاً جديداً فعلاً:</b> يُكتب «نعم» أمام اسمه في عمود «جديد» بورقة الموظفين، ويُضاف العمود إذا لم يكن موجوداً، ثم يُرفع الملف مرة أخرى.':''),'warn');
    [['','المشرفون وموظفو الأقسام'],['b:','الفروع والزيارات'],['s:','موظفو الفروع'],['l:','تراخيص الفروع']].forEach(function(g){
      var L=P.say.filter(function(s){return g[0]?s.id.indexOf(g[0])===0:!/^[bls]:/.test(s.id);});if(!L.length)return;
      h+='<div class="sechd">'+g[1]+' ('+L.length+')</div>'+L.map(function(s){var c=P.cards[s.id],nm=g[0]?s.id.split(':').slice(2).join(':'):c?c.name:'';return '<div class="card mb-8"><div class="d-flex jc-space-between ai-center gap-8"><b class="fs-14">'+esc(nm)+'</b>'+(P.isNew[s.id]?UI.chip('جديد','ok'):'')+'</div><div class="fs-12 c-text-2 lh-1_7 mt-4">'+s.t.map(esc).join('<br>')+'</div></div>';}).join('');});
    h+='<div class="mt-10" id="pv-go">'+(P.n?UI.btn({label:'حفظ كل التغييرات ('+P.n+')',icon:'check',block:true,onclick:'pvSave()'}):UI.note(P.bad.length?'لا يوجد تغيير جديد للحفظ. تبقى السطور التي تحتاج مراجعة أعلاه.':'كل بيانات الملف محفوظة في النظام، ولا يوجد تغيير جديد.',P.bad.length?'info':'ok'))+'</div>';
  }
  b.innerHTML=h;
}
async function pvPick(inp){
  var f=inp.files&&inp.files[0];inp.value='';if(!f||curRole!=='super'||PV.busy)return;
  PV.plan=null;PV.msg='<div class="load-st">جارٍ قراءة الملف...</div>';pvRender();
  try{var x=await xsReadAll(f,20);await loadLists();PV.f=pvParse(x);PV.plan=await pvLoad();PV.msg='';}
  catch(e){PV.plan=null;PV.msg=UI.note(esc(e.xs?e.message:'تعذّرت قراءة الملف: '+(e.message||'')),'bad');}
  pvRender();
}
async function pvSave(){
  var P=PV.plan;if(curRole!=='super'||PV.busy||!P||!P.n)return;
  if(!confirm('حفظ '+arC(P.n,'تغيير',1)+' من بيانات النظام السابق؟'))return;
  PV.busy=true;document.getElementById('pv-go').innerHTML='<div class="load-st">جارٍ الحفظ...</div>';
  try{
    var N=await pvLoad(),day=bizDate(),W=[],now=new Date().toISOString();
    if(pvSig(N)!==pvSig(P)){
      // بدأ يوم تشغيل جديد بعد المعاينة ولم يتغير شيء آخر؟ نقول السبب بدل «تغيّرت البيانات»
      var nd=N.day!==P.day&&pvSig(pvPlan(PV.f,PV.E,PV.L,PV.S,P.day,typeof _subsOut!=='undefined'?_subsOut:[]))===pvSig(P);
      PV.plan=N;throw _xsErr(nd?'بدأ يوم تشغيل جديد بعد فتح القائمة، فتحدّثت التواريخ فقط. الرجاء مراجعة القائمة ثم الحفظ':'تغيّرت البيانات في النظام أثناء المراجعة. الرجاء مراجعة القائمة ثم الحفظ');
    }
    for(var id in P.cards){
      var c=Object.assign({},P.cards[id]);delete c.id;delete c._createTime;
      if(P.isNew[id]){W.push({col:'employees',id:id,add:Object.assign(c,{createdAt:now,via:'prev'})});continue;}
      var raw=await attRaw('employees',id),o=raw&&_fbDoc(raw),e=emps.find(function(x){return x.id===id;}),d={};if(!o||o.deleted)throw _xsErr('بطاقة «'+c.name+'» لم تعد موجودة في النظام');
      ['modules','points','branches'].forEach(function(k){if(pvJ(c[k]||null)===pvJ(e[k]||null))return;if(pvJ(o[k]||null)!==pvJ(e[k]||null))throw _xsErr('تغيّرت بطاقة «'+c.name+'» أثناء الحفظ. الرجاء المحاولة مرة أخرى');d[k]=c[k];});
      if(Object.keys(d).length)W.push({col:'employees',id:id,data:d,raw:raw});
    }
    for(var i=0;i<P.lic.length;i++){var l=P.lic[i];if(!l.has)W.push({col:'branchLicenses',id:l.id,add:Object.assign({branchId:l.bid},l.v)});else{var rl=await attRaw('branchLicenses',l.id);if(!rl||Object.keys(l.v).some(function(k){return _fbDoc(rl)[k];}))throw _xsErr('تغيّر سجل التراخيص أثناء الحفظ. الرجاء المحاولة مرة أخرى');W.push({col:'branchLicenses',id:l.id,data:l.v,raw:rl});}}
    P.subs.forEach(function(s){W.push({col:'subEmployees',id:s.id,add:Object.assign({},s.d,{createdAt:now,via:'prev'})});});
    for(var j=0;j<P.smov.length;j++){
      var v=P.smov[j],rs=await attRaw('subEmployees',v.id),so=rs&&_fbDoc(rs);if(!so||so.deleted||(so.supervisorId||'')!==v.from||((so.att||{}).uid||'')!==v.uid)throw _xsErr('تغيّرت بطاقة الموظف «'+v.name+'» أثناء الحفظ. الرجاء المحاولة مرة أخرى');
      W.push({col:'subEmployees',id:v.id,data:{supervisorId:v.to,supervisorName:v.toName},raw:rs});
      // حساب حضوره يتبع مشرفه الجديد، مثل النقل من «الموظفون»
      if(v.uid){var rr=await attRaw('roles',v.uid);if(rr)W.push({col:'roles',id:v.uid,data:{supervisorId:v.to},raw:rr});}
      W.push({col:'subTransferLog',id:v.id+'_'+Date.now(),add:{subId:v.id,subName:v.name,fromSupId:v.from,toSupId:v.to,date:day,ts:Date.now()}});
    }
    P.moves.forEach(function(m){var b=(P.cards[m.to].branches||[]).find(function(x){return x.branchId===m.bid;});W.push({col:'branchTransferLog',id:m.bid+'_'+Date.now(),add:{branchId:m.bid,branchName:b.name,branchData:b,fromEmpId:m.from,fromEmpName:m.fromName,toEmpId:m.to,toEmpName:m.toName,date:day,ts:Date.now()}});});
    try{await fbTx(W);}catch(e){
      // الرد ضاع بعد الحفظ؟ نقرا من جديد: لو ما بقى تغيير فهو محفوظ
      var cf=e&&(e.conflict||e.status===409);if(e&&e.status&&!cf)throw e;var z=null;try{z=await pvLoad();}catch(_){}
      if(!z)throw _xsErr('انقطع الاتصال، ولم نتأكد من الحفظ. الرجاء رفع الملف مرة أخرى لمعرفة المتبقي');if(z.n)throw e;
    }
    PV.left=(PV.left||[]).concat(P.moves.map(function(m){return Object.assign({day:day},m);}));PV.saved=P.n;PV.plan=null;
  }catch(e){PV.busy=false;PV.msg=UI.note(esc(e.xs?e.message:e&&e.conflict?'عدّل جهاز آخر البيانات في اللحظة نفسها، ولم يُحفظ شيء. الرجاء الحفظ مرة أخرى':'لم يُحفظ شيء: '+(e&&e.message||'')),'bad');pvRender();var o=document.getElementById('pv-out');if(o&&o.scrollIntoView)o.scrollIntoView({block:'center'});return;}
  PV.busy=false;await pvAfter();
}
// بعد الحفظ: سجلات اليوم للفروع المنقولة تروح للمشرف الجديد. لو انقطعت تبقى في القائمة وزرها يكمّلها
async function pvAfter(){
  if(PV.busy)return;PV.busy=true;var L=PV.left||[],bad=[];
  for(var j=0;j<L.length;j++)if(!await trRecs(L[j].bid,L[j].from,L[j].to,L[j].toName,L[j].day))bad.push(L[j]);
  PV.left=bad;fbInvalidate();
  try{window._branchTransferLog=await fbGet('branchTransferLog');window._subTransferLog=await fbGet('subTransferLog');if(PV.f)PV.plan=await pvLoad();}catch(e){PV.plan=null;}
  PV.busy=false;PV.msg=bad.length&&!PV.saved?'':UI.note(!PV.saved?'تم نقل سجلات اليوم.':'تم حفظ '+arC(PV.saved,'تغيير',1)+'. كلمة السر لكل بطاقة جديدة من زر «كلمة السر» في القائمة.','ok');PV.saved=0;
  pvRender();
}
