// ── التحميل الخفيف: الجهاز يحفظ نسخة، وكل فتحة تجيب الجديد بس ──
// Firebase المجاني يعد كل مستند ينقرا (50 ألف باليوم)، وكانت كل فتحة تنزّل القوائم كاملة من جديد.
// لكل مجموعة في LT نسخة محفوظة في الجهاز (IndexedDB) لكل حساب لحاله. وعند الفتح نسأل عن ثلاث أشياء بس:
//   1) مستندات آخر أيام (المجموعات اللي لها date)   2) اللي تعدّل من آخر مرة (ختم الوقت)   3) العدد، ولو اختلف نعيد القراءة كاملة
// ومرة كل LT_WEEK نعيد القراءة كاملة احتياطاً، عشان أي تعديل فاتنا ما يبقى.
// uv: وقت آخر تعديل، ينكتب لحاله من fbUp و fbAdd (ltStamp). المهام والطلبات عندها updatedAt من الأساس.
// بيانات الموظفين (subEmployees و employees) ما تنحفظ على الجهاز: فيها جوالات وإقامات.
var LT_ON=true, LT_DAYS=3, LT_WEEK=7*864e5, LT_BACK=3*36e5;
var LT={visits2:{d:1},dailyReports:{d:1},empEvals:{d:1},branchEvals:{d:1},housingEvals:{d:1},warehouseEvals:{d:1},customEvals:{d:1},
  opsLists:{pub:1},opsSchedules:{pub:1},tasks:{s:['updatedAt','createdAt','escalatedAt']},requests:{s:['updatedAt','createdAt','escalatedAt']}}; // escalatedAt: ختم سكربت التصعيد
LT.teamTasks={s:['updatedAt','createdAt','escalatedAt']}; // للرئيس التنفيذي. والقسم الإداري من ltOpen تحت
function ltHas(col){return LT_ON&&!!LT[col];}
// pub: نفس البيانات لكل الحسابات وما فيها شي خاص (قوائم المهام)، فتبقى بين يوزرات الشفتات على نفس الجوال
function _ltKey(col){return 'lt1|'+FB+'|'+(LT[col].pub?'pub':_auth&&_auth.uid||'')+'|'+col;}
// ينادى من fbUp و fbAdd قبل الكتابة: يرجّع نفس البيانات ومعها ختم الوقت
function ltStamp(col,data){
  if(!LT[col]||!data)return data;
  var ks=Object.keys(data),now=window.srvIso?srvIso():new Date().toISOString();
  if(!LT[col].s)return Object.assign({},data,{uv:now});
  if(ks.length===1&&ks[0]==='cmtUnread')return data; // «انقرا» مو تعديل على الطلب
  return Object.assign({},data,{updatedAt:now});
}
function _ltF(f,op,v){return {fieldFilter:{field:{fieldPath:f},op:op,value:{stringValue:v}}};}
function _ltWhere(L){return L.length>1?{compositeFilter:{op:'AND',filters:L}}:L[0];}
async function _ltQuery(col,L){
  var r=await _fbFetch(FB+':runQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:col}],where:_ltWhere(L)}})});
  return {docs:(r||[]).filter(function(x){return x&&x.document;}).map(function(x){return x.document;}),at:((r||[])[0]||{}).readTime||''};
}
async function _ltCount(col,L){
  var q={from:[{collectionId:col}]};if(L.length)q.where=_ltWhere(L);
  var r=await _fbFetch(FB+':runAggregationQuery?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredAggregationQuery:{structuredQuery:q,aggregations:[{alias:'n',count:{}}]}})});
  var v=(((r||[])[0]||{}).result||{}).aggregateFields;return v&&v.n?Number(v.n.integerValue):-1;
}
async function _ltAllRaw(col){
  var all=[],t='';
  for(var i=0;i<50;i++){var d=await _fbFetch(FB+'/'+col+'?key='+KEY+'&pageSize=300'+(t?'&pageToken='+encodeURIComponent(t):''));if(d.documents)all=all.concat(d.documents);t=d.nextPageToken;if(!t)break;}
  return all;
}
function _ltId(d){return d.name.split('/').pop();}
function _ltDay(n){var d=new Date();return fmtDate(new Date(d.getFullYear(),d.getMonth(),d.getDate()-n));}
// ما نحفظ لو طلع صاحب الحساب والقراءة شغّالة
function _ltPut(col,key,v){return _auth&&_auth.uid&&_ltKey(col)===key?_idbSet(key,v):Promise.resolve();}
async function _ltFull(col,now){
  var _ltKey0=_ltKey(col),dated=LT[col].d,since=dated?_fbSince():'',r=dated?await _ltQuery(col,[_ltF('date','GREATER_THAN_OR_EQUAL',since)]):{docs:await _ltAllRaw(col),at:''};
  // آخر مزامنة بوقت الخادم لو عرفناه، وإلا بوقت الجهاز قبل القراءة
  await _ltPut(col,_ltKey0,{docs:r.docs,at:r.at||new Date(now).toISOString(),full:now,day:fmtDate(new Date())});
  return r.docs;
}
// أي رفض غير متوقع في القراءة الخفيفة: نقرا كامل مثل قبل، وما تتعطل الشاشة
async function ltGet(col){
  try{return await _ltGet(col);}catch(e){if(e&&(e.fb||e.status)&&e.status!==400&&e.status!==403)throw e;console.warn('light',col,e.status);return _ltFull(col,Date.now());}
}
async function _ltGet(col){
  var now=Date.now(),L=LT[col],key=_ltKey(col),c=null;try{c=await _idbGet(key);}catch(e){}
  if(!c||!Array.isArray(c.docs)||!c.docs.every(function(d){return d&&typeof d.name==='string'&&d.fields;})||!c.at||isNaN(Date.parse(c.at))||Math.abs(now-Date.parse(c.at))>90*864e5)return _ltFull(col,now);
  var week=now-c.full>LT_WEEK||now<c.full;if(!L.d&&week)return _ltFull(col,now);
  var day=fmtDate(new Date()),since=L.d?_fbSince():'',win=L.d?(week?_fbRecentSince():_ltDay(LT_DAYS)):'',back=new Date(Date.parse(c.at)-LT_BACK).toISOString();
  var qs=(L.s||['uv']).map(function(f){return _ltQuery(col,[_ltF(f,'GREATER_THAN',back)]);});
  if(L.d)qs.push(_ltQuery(col,[_ltF('date','GREATER_THAN_OR_EQUAL',win)]));
  // المجموعات اللي لها تاريخ: العدد مرة باليوم (الحذف القديم نادر). والباقي كل مرة
  var cnt=!L.d?_ltCount(col,[]):c.day!==day||week?_ltCount(col,[_ltF('date','GREATER_THAN_OR_EQUAL',since),_ltF('date','LESS_THAN',win)]):null;
  var rs=await Promise.all(qs),n=cnt===null?null:await cnt;
  var m={};c.docs.forEach(function(d){var x=_rawDate(d);if(!L.d||(x>=since&&x<win))m[_ltId(d)]=d;});
  rs.forEach(function(r){r.docs.forEach(function(d){if(!L.d||_rawDate(d)>=since)m[_ltId(d)]=d;});});
  var docs=Object.keys(m).map(function(k){return m[k];});
  if(n!==null&&n!==(L.d?docs.filter(function(d){return _rawDate(d)<win;}).length:docs.length))return _ltFull(col,now);
  // ترتيب ثابت مثل Firestore (بالرقم)، وللمؤرخ بالتاريخ أول
  docs.sort(function(a,b){var x=L.d?_rawDate(a):'',y=L.d?_rawDate(b):'';return x<y?-1:x>y?1:a.name<b.name?-1:1;});
  await _ltPut(col,key,{docs:docs,at:rs[0].at||new Date(now).toISOString(),full:week?now:c.full,day:day});
  return docs;
}
// ── قوائم القسم الإداري (مهامه وطلباته بس) ── القاعدة تلزمنا نسأل بصاحبها، وما نقدر نضيف «اللي تعدّل بعد كذا» بدون فهرس في Firebase.
// فنجيب المفتوح كل مرة، والمقفول من نسخة الجهاز. اللي كان مفتوح عندنا وما رجع: نقراه لحاله. والعدد مرة مع كل فتحة، والكل أول فتحة باليوم (عشان تعديل على مهمة مقفولة ما يتأخر أكثر من يوم).
var LT_OPEN={teamTasks:['new','doing','review','fix'],requests:['pending','in_progress','needs_info','done']},LT_MIN=12,LT_DAYFULL=864e5,_ltSeen={};
function _ltVal(d,f){var x=d,k=f.split('.');for(var i=0;i<k.length;i++){x=(i?x.mapValue&&x.mapValue.fields:x.fields)||{};x=x[k[i]]||{};}return x.stringValue||'';}
function _ltSt(d){return d.fields&&d.fields.status&&d.fields.status.stringValue||'';}
async function ltOpen(col,field,val){
  var eq=_ltF(field,'EQUAL',val),key='lt1|'+FB+'|'+(_auth&&_auth.uid||'')+'|'+col+':'+field+':'+val,now=Date.now(),op=LT_OPEN[col],c=null;
  var put=function(docs,full){return _auth&&key.indexOf('|'+_auth.uid+'|')>0?_idbSet(key,{docs:docs,full:full,at:new Date(now).toISOString()}):null;};
  var full=async function(){var r=await _ltQuery(col,[eq]);_ltSeen[key]=1;await put(r.docs,now);return r.docs;};
  if(!LT_ON||!op)return (await _ltQuery(col,[eq])).docs;
  try{c=await _idbGet(key);}catch(e){}
  if(!c||!Array.isArray(c.docs)||!c.docs.every(function(d){return d&&typeof d.name==='string'&&d.fields;})||!(now-c.full<LT_DAYFULL)||now<c.full)return full();
  var shut=c.docs.filter(function(d){return op.indexOf(_ltSt(d))<0;});if(shut.length<LT_MIN)return full(); // قليلة: القراءة الكاملة أرخص
  try{
    var r=await _ltQuery(col,[eq,{fieldFilter:{field:{fieldPath:'status'},op:'IN',value:{arrayValue:{values:op.map(function(x){return {stringValue:x};})}}}}]),m={};
    shut.concat(r.docs).forEach(function(d){m[_ltId(d)]=d;});
    var gone=c.docs.filter(function(d){return !m[_ltId(d)];}).map(function(d){return d.name;});
    if(gone.length){
      var g=await _fbFetch(FB+':batchGet?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({documents:gone})});
      (g||[]).forEach(function(x){if(x&&x.found&&_ltVal(x.found,field)===val)m[_ltId(x.found)]=x.found;});
    }
    var docs=Object.keys(m).sort().map(function(k){return m[k];});
    if(!_ltSeen[key]){var n=await _ltCount(col,[eq]);_ltSeen[key]=1;if(n!==docs.length)return full();}
    await put(docs,c.full);return docs;
  }catch(e){if(e&&(e.fb||e.status)&&e.status!==400&&e.status!==403)throw e;console.warn('ltOpen',col,e&&e.status);return full();} // انتقلت لقسم ثاني (403) أو رفض غير متوقع: نقرا الكل
}
// حذف من هالجهاز: ينشال من النسخة المحفوظة مباشرة
async function ltDrop(col,id){
  if(!LT[col])return;var key=_ltKey(col),c=null;try{c=await _idbGet(key);}catch(e){}
  if(c&&Array.isArray(c.docs)){c.docs=c.docs.filter(function(d){return _ltId(d)!==id;});await _idbSet(key,c);}
}
// خروج: كل نسخ الحساب تنمسح من الجوال، ما عدا قوائم المهام العامة (pub)
async function ltWipe(){
  var db=await _idb();if(!db)return;
  try{var st=db.transaction('kv','readwrite').objectStore('kv'),r=st.getAllKeys();
    r.onsuccess=function(){(r.result||[]).forEach(function(k){k=String(k);if(k.indexOf('dated|')===0||(k.indexOf('lt1|')===0&&k.indexOf('|pub|')<0))st.delete(k);});};}catch(e){}
}
// دخل حساب ثاني على نفس الجهاز: نسخة الحساب السابق تنمسح، ومعها النسخ من الطريقة القديمة
async function ltOwner(){
  var me='|'+(_auth&&_auth.uid||'')+'|',db=await _idb();if(!db||!_auth||!_auth.uid)return;
  try{var st=db.transaction('kv','readwrite').objectStore('kv'),r=st.getAllKeys();
    r.onsuccess=function(){(r.result||[]).forEach(function(k){k=String(k);if(k.indexOf('dated|')===0||(k.indexOf('lt1|')===0&&k.indexOf(me)<0&&k.indexOf('|pub|')<0))st.delete(k);});};}catch(e){}
}
