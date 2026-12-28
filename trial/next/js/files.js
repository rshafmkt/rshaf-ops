// ══ المرفقات الكبيرة ══
// الملف ينحفظ نص (base64) داخل قاعدة البيانات، والمستند الواحد حده 1 ميجا. الملف الأكبر ينقسم على أكثر من مستند في نفس المجموعة:
//   المستند الأساسي = {…بيانات الملف، data:'', parts:عدد الأجزاء, grp}
//   الجزء {grp}_p{i} = {partOf:grp, i, data, at, …} ، ينكتب قبل الأساسي، فلو انقطع الرفع ما يطلع ملف ناقص.
// الحد 3 ميجا للملف عشان ما تمتلي المساحة المجانية (1 جيجا لكل النظام). الأكبر على درايف.
var RS_FILE_MAX=3*1024*1024, RS_FILE_TXT='3 ميجا', _FILE_PART=900000;
function fileTooBig(f){if(f.size<=RS_FILE_MAX)return false;alert('«'+f.name+'» أكبر من '+RS_FILE_TXT+'. يمكن رفعه على درايف ووضع رابطه.');return true;}
// partMeta: الحقول اللي تطلبها قواعد الأمان في كل مستند (by، taskId). id: رقم ثابت للمستند (اختياري). يرجّع {id, parts, grp}
async function fileAdd(col,meta,data,partMeta,id){
  var doc=Object.assign({},meta,{data:data}),n=0,grp='';
  if(data.length>_FILE_PART){
    n=Math.ceil(data.length/_FILE_PART);grp=id||'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
    for(var i=0;i<n;i++)await fbUp(col,grp+'_p'+i,Object.assign({},partMeta||{},{partOf:grp,i:i,data:data.slice(i*_FILE_PART,(i+1)*_FILE_PART),at:new Date().toISOString()}));
    doc.data='';
  }
  if(n||id){doc.parts=n;doc.grp=grp;}
  if(id){await fbUp(col,id,doc);return {id:id,parts:n,grp:grp};}
  var r=await fbAdd(col,doc);
  return {id:r&&r.name?r.name.split('/').pop():'',parts:n,grp:grp};
}
// نص الملف كامل من مستنده الأساسي
async function fileData(col,d){
  if(!d)return '';
  if(!d.parts)return d.data||'';
  var ids=[];for(var i=0;i<d.parts;i++)ids.push(d.grp+'_p'+i);
  var ps=await Promise.all(ids.map(function(x){return attDoc(col,x);}));
  if(ps.some(function(p){return !p||!p.data;}))throw new Error('الملف غير مكتمل');
  return ps.map(function(p){return p.data;}).join('');
}
async function fileDelParts(col,d){for(var i=0;i<((d&&d.parts)||0);i++)await fbDel(col,d.grp+'_p'+i);}
function fileBlob(data){
  var m=/^data:([^;,]*)[^,]*;base64,/.exec(String(data||'').slice(0,300));if(!m)throw new Error('المرفق غير موجود');
  var bin=atob(data.slice(m[0].length)),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);
  return new Blob([a],{type:m[1]||'application/octet-stream'});
}
// يفتح الملف: الصور وPDF في صفحة جديدة، والباقي ينزل على الجهاز
async function fileOpen(col,id,name){
  var w=window.open('','_blank'); // تنفتح مباشرة حتى لا يمنعها المتصفح
  try{
    var d=await attDoc(col,id),b=fileBlob(await fileData(col,d)),url=URL.createObjectURL(b);
    if(/^image\/(?!svg)|pdf|text\/plain/.test(b.type)){if(w)w.location.href=url;else window.location.href=url;}
    else{if(w)w.close();var a=document.createElement('a');a.href=url;a.download=name||d.name||'file';document.body.appendChild(a);a.click();a.remove();}
  }catch(e){if(w)w.close();alert('تعذّر فتح المرفق — '+(e.message||''));}
}
