// ══ قارئ Excel آمن (ملفات يرفعها المستخدم) ══
// الملف اللي ينرفع ما نثق فيه: نقرا قيم الخلايا كنص وأرقام بس. ما نشغّل معادلات ولا ماكرو ولا روابط، وما نستخدم مكتبة خارجية في القراءة.
// الحدود: ‎.xlsx بس، لين 1 ميجا، والمفكوك لين 12 ميجا، وأول ورقة بس، لين 600 صف و30 عمود.
var XS={MAX:1024*1024,OUT:12*1024*1024,ROWS:600,COLS:30};
function _xsErr(m){var e=new Error(m);e.xs=true;return e;}
// فهرس ملف zip: {الاسم: {method,csize,off}}
function _xsDir(b){
  var dv=new DataView(b.buffer,b.byteOffset,b.byteLength),n=b.length,i=n-22,min=Math.max(0,n-22-65535);
  for(;i>=min;i--)if(dv.getUint32(i,true)===0x06054b50)break;
  if(i<min||i<0)throw _xsErr('الملف ليس Excel سليماً');
  var cnt=dv.getUint16(i+10,true),p=dv.getUint32(i+16,true),out=Object.create(null);
  if(cnt>500)throw _xsErr('يحتوي الملف على أجزاء كثيرة');
  for(var k=0;k<cnt;k++){
    if(p+46>n||dv.getUint32(p,true)!==0x02014b50)throw _xsErr('الملف ليس Excel سليماً');
    var fl=dv.getUint16(p+8,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true);
    var name=new TextDecoder('utf-8').decode(b.subarray(p+46,p+46+nl));
    if(fl&1)throw _xsErr('الملف محمي بكلمة سر. يجب إزالتها ثم رفعه من جديد');
    out[name]={method:dv.getUint16(p+10,true),csize:dv.getUint32(p+20,true),off:dv.getUint32(p+42,true)};
    p+=46+nl+xl+cl;
  }
  return {files:out,dv:dv,b:b,used:0};
}
// يفك جزء واحد، ويوقف لو كبر عن الحد (ملف صغير ينفك لحجم ضخم)
async function _xsText(z,name){
  var f=z.files[name];if(!f)return null;
  if(f.off+30>z.b.length||z.dv.getUint32(f.off,true)!==0x04034b50)throw _xsErr('الملف ليس Excel سليماً');
  var s=f.off+30+z.dv.getUint16(f.off+26,true)+z.dv.getUint16(f.off+28,true),raw=z.b.subarray(s,s+f.csize);
  if(f.method===0){z.used+=raw.length;if(z.used>XS.OUT)throw _xsErr('الملف أكبر من الحد');return new TextDecoder('utf-8').decode(raw);}
  if(f.method!==8)throw _xsErr('الملف ليس Excel سليماً');
  if(typeof DecompressionStream==='undefined')throw _xsErr('المتصفح قديم. يجب تحديثه أو استخدام كروم');
  var rd=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[],len=0;
  for(;;){var r;try{r=await rd.read();}catch(e){throw _xsErr('الملف ليس Excel سليماً');}
    if(r.done)break;len+=r.value.length;z.used+=r.value.length;
    if(z.used>XS.OUT){try{rd.cancel();}catch(e){}throw _xsErr('الملف أكبر من الحد');}
    parts.push(r.value);}
  var all=new Uint8Array(len),o=0;parts.forEach(function(x){all.set(x,o);o+=x.length;});
  return new TextDecoder('utf-8').decode(all);
}
function _xsXml(t){
  if(/<!DOCTYPE|<!ENTITY/i.test(t))throw _xsErr('يحتوي الملف على محتوى غير مسموح');
  var d=new DOMParser().parseFromString(t,'application/xml');if(d.getElementsByTagName('parsererror').length)throw _xsErr('الملف ليس Excel سليماً');return d;
}
function _xsAll(n,tag){return n.getElementsByTagNameNS('*',tag);}
function _xsRich(n){var s='',L=_xsAll(n,'t');for(var i=0;i<L.length;i++){var p=L[i].parentNode;if(p&&p.localName==='rPh')continue;s+=L[i].textContent;}return s;}
function _xsCol(ref){var m=/^([A-Z]{1,3})\d+$/.exec(ref||''),n=0;if(!m)return -1;for(var i=0;i<m[1].length;i++)n=n*26+m[1].charCodeAt(i)-64;return n-1;}
// يفتح الملف ويرجّع أوراقه: [{name, path}] مع النصوص المشتركة
async function _xsOpen(file,max){
  if(!/\.xlsx$/i.test(file.name||''))throw _xsErr('يجب أن يكون الملف Excel بصيغة ‎.xlsx');
  if(file.size>max)throw _xsErr('الملف أكبر من '+Math.round(max/1048576)+' ميجا');
  var b=new Uint8Array(await file.arrayBuffer());
  if(b.length<30||b[0]!==0x50||b[1]!==0x4b||b[2]!==3||b[3]!==4)throw _xsErr('الملف ليس Excel سليماً');
  var z=_xsDir(b);
  if(Object.keys(z.files).some(function(n){return /vbaProject|\.bin$|activeX|embeddings\//i.test(n)&&!/printerSettings/i.test(n);}))throw _xsErr('يحتوي الملف على ماكرو أو ملفات مدمجة. يجب حفظه بصيغة ‎.xlsx عادية');
  var wbT=await _xsText(z,'xl/workbook.xml');if(!wbT)throw _xsErr('الملف ليس Excel سليماً');
  var wb=_xsXml(wbT),SH=_xsAll(wb,'sheet');if(!SH[0])throw _xsErr('الملف فارغ');
  var pr=_xsAll(wb,'workbookPr')[0],d1904=!!pr&&/^(1|true)$/.test(pr.getAttribute('date1904')||'');
  var relT=await _xsText(z,'xl/_rels/workbook.xml.rels'),rel=Object.create(null);
  if(relT){var R=_xsAll(_xsXml(relT),'Relationship');for(var i=0;i<R.length;i++){var t=R[i].getAttribute('Target')||'';rel[R[i].getAttribute('Id')]=t[0]==='/'?t.slice(1):'xl/'+t;}}
  var sheets=[];for(var k=0;k<SH.length&&k<20;k++){
    var rid=SH[k].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||SH[k].getAttribute('r:id');
    sheets.push({name:String(SH[k].getAttribute('name')||'').slice(0,60),hid:/hidden/i.test(SH[k].getAttribute('state')||''),path:rid&&rel[rid]||'xl/worksheets/sheet'+(k+1)+'.xml'});
  }
  var ssT=await _xsText(z,'xl/sharedStrings.xml'),ss=[];
  if(ssT){var S=_xsAll(_xsXml(ssT),'si');for(var j=0;j<S.length;j++)ss.push(_xsRich(S[j]));}
  return {z:z,ss:ss,d1904:d1904,sheets:sheets};
}
async function _xsRows(w,path,maxRows,maxCols){
  var ss=w.ss,shT=await _xsText(w.z,path);if(!shT)throw _xsErr('الملف ليس Excel سليماً');
  var rows=[],cut=false,RW=_xsAll(_xsXml(shT),'row');
  for(var r=0;r<RW.length;r++){
    var idx=(parseInt(RW[r].getAttribute('r'),10)||rows.length+1)-1,C=_xsAll(RW[r],'c'),row=[],any=false;
    for(var c=0;c<C.length;c++){
      var col=_xsCol(C[c].getAttribute('r'));if(col<0)col=c;if(col>=maxCols)continue;
      var ty=C[c].getAttribute('t')||'n',vn=_xsAll(C[c],'v')[0],v=vn?vn.textContent:'';
      if(ty==='s')v=ss[parseInt(v,10)]||'';else if(ty==='inlineStr')v=_xsRich(C[c]);else if(ty==='e')v='';
      else if(ty==='n'&&v!==''){var n=Number(v);v=isFinite(n)?n:'';}
      if(typeof v==='string')v=v.replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,300);
      if(v!=='')any=true;row[col]=v;
    }
    if(!any)continue;
    if(idx>=maxRows+20||rows.length>=maxRows+20){cut=true;break;}
    for(var q=0;q<row.length;q++)if(row[q]===undefined)row[q]='';
    row.n=idx+1;if(/^(1|true)$/.test(RW[r].getAttribute('hidden')||''))row.hid=true;rows.push(row);
  }
  return {rows:rows,cut:cut};
}
// أول ورقة: {rows:[[قيمة]], cut:فيه صفوف زيادة ما انقرت, d1904}. القيمة نص أو رقم. خلية المعادلة: قيمتها المحفوظة، أو فاضية
async function xsRead(file){var w=await _xsOpen(file,XS.MAX),x=await _xsRows(w,w.sheets[0].path,XS.ROWS,XS.COLS);x.d1904=w.d1904;return x;}
// كل الأوراق (ملف الموظفين): {sheets:[{name,rows,cut}], d1904}
async function xsReadAll(file,cols){
  var w=await _xsOpen(file,3*XS.MAX),out=[];
  for(var i=0;i<w.sheets.length;i++){if(!w.z.files[w.sheets[i].path])continue;var x=await _xsRows(w,w.sheets[i].path,XS.ROWS,cols||XS.COLS);x.name=w.sheets[i].name;x.hid=w.sheets[i].hid;out.push(x);}
  return {sheets:out,d1904:w.d1904};
}
// تاريخ من خلية: رقم Excel، أو 2026-12-27، أو 27/12/2026 (اليوم أول). غير كذا = null
function xsDate(v,d1904){
  var y,m,d;
  if(typeof v==='number'){if(v<1||v>80000)return null;var t=new Date(Date.UTC(1899,11,30)+(Math.floor(v)+(d1904?1462:0))*864e5);return t.toISOString().slice(0,10);}
  var s=String(v).replace(/[٠-٩]/g,function(c){return '٠١٢٣٤٥٦٧٨٩'.indexOf(c);}).trim().replace(/[ T]0?0:00(:00(\.0+)?)?$/,''),a=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s),b=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s);
  if(a){y=+a[1];m=+a[2];d=+a[3];}else if(b){y=+b[3];m=+b[2];d=+b[1];}else return null;
  var x=new Date(Date.UTC(y,m-1,d));return x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d?x.toISOString().slice(0,10):null;
}
function xsNum(v){
  if(typeof v==='number')return v;
  var s=String(v).replace(/[٠-٩]/g,function(c){return '٠١٢٣٤٥٦٧٨٩'.indexOf(c);}).replace(/٫/g,'.').replace(/[,٬\s]|ريال|ر\.س|SAR/gi,'');
  return /^\d+(\.\d+)?$/.test(s)?+s:null;
}
// توحيد الكتابة للمقارنة: المسافات والهمزات والتاء المربوطة
function xsKey(s){return String(s==null?'':s).toLowerCase().replace(/[\u064b-\u0652\u0640\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[<>"'\\`\u2039\u203A\u201D\u2019\u2216\u02CB]/g,'').replace(/\s+/g,' ').trim();}
