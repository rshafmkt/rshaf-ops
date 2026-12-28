// فرع وشفت كل موظف فرع: يطلع من مكان دوامه ووقته لو ما انكتب، والتنقلات محفوظة بتاريخها (bsHist) للتقرير الشهري.
// السائقين مجموعة لحالهم بدون شفت. موظفين المعمل ما لهم فرع. البيانات في بطاقة الموظف نفسها (subEmployees).
var BZ_DRV='drivers',BZ_SH={am:'صباحي',pm:'مسائي'};
function bzOf(s){
  if(!s)return {bid:'',name:'',sh:''};
  if(s.branchName)return {bid:s.branchId||'',name:s.branchName,sh:s.branchId===BZ_DRV?'':s.shift||''};
  var a=s.att||{},h=parseInt(a.start,10);
  if(!a.enabled||!a.branchName)return {bid:'',name:'',sh:s.shift||''};
  return {bid:a.branchId||'',name:a.branchName,sh:s.shift||(isNaN(h)?'':h>=4&&h<14?'am':'pm')};
}
function bzGone(s,day){return !!(s&&s.finalExitDate&&s.finalExitDate<=(day||bizDate()));}
function bzMiss(s){
  if(!s||s.isLabEmp||bzGone(s))return '';var b=bzOf(s);if(b.bid===BZ_DRV)return '';
  return [b.name?'':'الفرع',b.sh?'':'الشفت'].filter(Boolean).join(' و');
}
function bzTxt(b){return b.bid===BZ_DRV?'سائق':[b.name||'بدون فرع',BZ_SH[b.sh]||'بدون شفت'].join(' · ');}
function bzLine(s){
  if(!s||s.isLabEmp)return '';var m=bzMiss(s),b=bzOf(s);if(m)return '<div class="fs-11 fw-700 c-bad mt-2">'+ic('alert')+'ناقص: '+m+'</div>';
  var a=s.att||{},x=b.bid!==BZ_DRV&&a.enabled&&a.branchId&&b.bid&&a.branchId!==b.bid;
  return '<div class="fs-11 c-text-2 mt-2">'+esc(bzTxt(b))+'</div>'+(x?'<div class="fs-11 c-warn mt-2">'+ic('alert')+'مكان الحضور لا يزال «'+esc(a.branchName||'')+'»</div>':'');
}
function bzBanner(list,act){
  var n=(list||[]).filter(bzMiss).length;if(!n)return '';
  return '<div role="'+(act?'button':'note')+'"'+(act?' tabindex="0" onclick="'+act+'"':'')+' class="bg-bad-soft c-bad r-11 p-12 mb-12 fs-13 fw-700'+(act?' cur-pointer':'')+'">'+ic('alert')+(n===1?'موظف واحد ينقصه':n===2?'موظفين ينقصهم':n<11?n+' موظفين ينقصهم':n+' موظف ينقصهم')+' الفرع أو الشفت'+(act?'. لعرض الأسماء':'. يمكن الإكمال من «تعديل» عند كل موظف')+'</div>';
}
// ── الخانات (إضافة، تعديل، نقل) ──
function bzBranches(cur){
  var own=curRole==='supervisor'&&curUser&&supType(curUser)!=='admin'&&!(OM_MOVE&&_isOpsMgr(curUser))?(curUser.branches||[]).filter(function(b){return b&&b.name&&!b.isLabBranch;}).map(function(b){return {id:b.branchId||b.name,name:b.name};}):[];
  var l=own.length?own:opsAllBranches();
  if(cur&&cur.name&&cur.bid!==BZ_DRV&&!l.some(function(b){return b.id===cur.bid||b.name===cur.name;}))l=[{id:cur.bid,name:cur.name}].concat(l);
  return l.concat({id:BZ_DRV,name:'السائقين (بدون شفت)'});
}
function bzFields(s){
  if(s&&s.isLabEmp)return '';var c=bzOf(s),l=window._bzBr=bzBranches(c);
  return '<div class="fgrid"><div><label class="flbl" for="bz-br">الفرع</label><select class="finp" id="bz-br" onchange="bzDrv()"><option value="">اختيار</option>'+l.map(function(b,i){return '<option value="'+i+'"'+(c.name&&(b.id===c.bid||b.name===c.name)?' selected':'')+'>'+esc(b.name)+'</option>';}).join('')+'</select></div>'+
    '<div><label class="flbl" for="bz-sh">الشفت</label><select class="finp" id="bz-sh"'+(c.bid===BZ_DRV?' disabled':'')+'><option value="">اختيار</option>'+Object.keys(BZ_SH).map(function(k){return '<option value="'+k+'"'+(c.sh===k?' selected':'')+'>'+BZ_SH[k]+'</option>';}).join('')+'</select></div></div>';
}
function bzDrv(){var b=(window._bzBr||[])[document.getElementById('bz-br').value],h=document.getElementById('bz-sh');h.disabled=!!b&&b.id===BZ_DRV;if(h.disabled)h.value='';}
// {v:{bid,name,sh}} أو {err}. need: النقل ما يمشي بدونها، والإضافة والتعديل يمشون والناقص يطلع بالأحمر
function bzRead(need){
  var e=document.getElementById('bz-br');if(!e)return {v:null};
  var b=(window._bzBr||[])[e.value],drv=!!b&&b.id===BZ_DRV,v={bid:b?b.id:'',name:drv?'السائقين':b?b.name:'',sh:drv?'':document.getElementById('bz-sh').value};
  if(need&&(!v.name||(!drv&&!v.sh)))return {err:'يرجى اختيار الفرع والشفت'};
  return {v:v};
}
// يضيف الفرع والشفت للبيانات اللي بتنحفظ، والسجل لو تغيّروا. أول تغيير يحفظ الوضع اللي قبله
function bzApply(s,data,v,day){
  if(!v)return data;var c=bzOf(s),first=!(s&&s.branchName);
  if(!v.name&&!v.sh&&!c.name&&!c.sh)return data;
  if(c.bid===v.bid&&c.name===v.name&&c.sh===v.sh&&!(first&&v.name))return data;
  data.branchId=v.bid;data.branchName=v.name;data.shift=v.sh;
  if(!v.name||(c.bid===v.bid&&c.name===v.name&&c.sh===v.sh))return data;
  var h=((s&&s.bsHist)||[]).slice();day=day||bizDate();
  if(!h.length&&c.name)h.push({d:'2000-01-01',b:c.name,bid:c.bid,sh:c.sh});
  h=h.filter(function(x){return x.d!==day;});h.push({d:day,b:v.name,bid:v.bid,sh:v.sh});
  data.bsHist=h.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0;}).slice(-60);
  return data;
}
// انتقل لفرع ثاني وحضوره مفعّل: مكان حضوره ينتقل معه، وإلا ما يقدر يسجّل من فرعه الجديد
function bzAtt(s,v){
  var a=s&&s.att;if(!v||!a||!a.enabled||!v.bid||v.bid===BZ_DRV||a.branchId===v.bid)return null;
  return Object.assign({},a,{branchId:v.bid,branchName:v.name});
}
// more: مشرفه الجديد لو انتقل، في نفس الكتابة
async function bzAttRole(att,more){
  if(att&&att.uid)try{await fbUp('roles',att.uid,Object.assign({branchId:att.branchId,branchName:att.branchName},more||{}));}catch(e){console.warn('eb role',e);alert('تم حفظ الفرع، ولم ينتقل مكان الحضور. يمكن تعديله من «الحضور والإجازات» ثم «الموظفين».');}
}
// ── التقرير الشهري ──
function bzSegs(s,ms,me){
  var h=(s.bsHist||[]).filter(function(x){return x&&x.d&&x.d<=me;}).sort(function(a,b){return a.d<b.d?-1:1;}),c=bzOf(s);
  if(!h.length){var f=(s.bsHist||[])[0];if(f)return [];return c.name?[{from:ms,to:me,b:c.name,bid:c.bid,sh:c.sh}]:[];}
  var st=0,out=[];h.forEach(function(x,i){if(x.d<=ms)st=i;});
  for(var i=st;i<h.length;i++){
    var from=h[i].d<ms?ms:h[i].d,to=h[i+1]?opsAddDays(h[i+1].d,-1):me;if(to>=from)out.push({from:from,to:to,b:h[i].b,bid:h[i].bid||'',sh:h[i].sh||''});
  }
  return out;
}
function bzMonth(list,m){
  var ms=m+'-01',me=opsAddDays(opsAddDays(ms,32).slice(0,7)+'-01',-1),br={},moves=[],miss=[],lab=[];
  list.filter(function(s){return s&&!bzGone(s,ms)&&!(String(s.createdAt||'').slice(0,10)>me);}).forEach(function(s){
    if(s.isLabEmp){lab.push(s);return;}
    var g=bzSegs(s,ms,me);if(!g.length||bzMiss(s))miss.push(s);if(g.length>1)moves.push({s:s,g:g});
    g.forEach(function(x){var k=x.bid===BZ_DRV?'السائقين':x.b;br[k]=br[k]||{drv:x.bid===BZ_DRV,am:[],pm:[],no:[]};br[k][x.bid===BZ_DRV||!BZ_SH[x.sh]?'no':x.sh].push({s:s,g:x,full:x.from===ms&&x.to===me});});
  });
  return {ms:ms,me:me,br:br,moves:moves,miss:miss,lab:lab,names:Object.keys(br).sort(function(a,b){return (br[a].drv?1:0)-(br[b].drv?1:0)||a.localeCompare(b,'ar');})};
}
function bzReport(){
  showM('<div class="shtitle">تقرير الفروع والشفتات</div><div class="fs-12 c-text-2 mb-10">الموظفون في كل فرع وشفت، والمنتقلون خلال الشهر.</div><label class="flbl" for="bz-m">الشهر</label><input data-view class="finp" id="bz-m" type="month" value="'+bizDate().slice(0,7)+'"/>'+
    '<div class="fbrow"><button class="fcancel" onclick="closeM()">إلغاء</button><button class="fok" onclick="bzPrint(document.getElementById(\'bz-m\').value)">عرض التقرير</button></div>');
}
function bzReportHtml(list,m){
  var r=bzMonth(list,m),dd=function(x){return x.slice(8)+'/'+x.slice(5,7);},no='<span class="e">لا يوجد</span>';
  var who=function(o){return esc(o.s.name)+(o.full?'':' <span class="p">('+dd(o.g.from)+' إلى '+dd(o.g.to)+')</span>')+(bzGone(o.s,r.me)?' <span class="x">خروج نهائي '+dd(o.s.finalExitDate)+'</span>':'');},L=function(a){return a.map(who).join('<br>')||no;};
  var ids={};r.names.forEach(function(k){['am','pm','no'].forEach(function(z){r.br[k][z].forEach(function(o){ids[o.s.id]=1;});});});
  var rows=r.names.map(function(k){var b=r.br[k];if(b.drv)return '<tr><td class="b">السائقين</td><td colspan="2">'+L(b.no)+'</td><td class="n">'+b.no.length+'</td></tr>';
    return '<tr><td class="b">'+esc(k)+'</td><td>'+L(b.am)+'</td><td>'+L(b.pm)+(b.no.length?'<div class="x">بدون شفت: '+b.no.map(who).join('، ')+'</div>':'')+'</td><td class="n">'+(b.am.length+b.pm.length+b.no.length)+'</td></tr>';}).join('');
  var sec=function(t,a,f){return a.length?'<h2>'+t+' ('+a.length+')</h2><table><tbody>'+a.map(f).join('')+'</tbody></table>':'';};
  return '<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تقرير الفروع والشفتات '+m+'</title><style>'+
    'body{font-family:Tahoma,Arial,sans-serif;padding:22px;font-size:12px;color:#1C1C1E;line-height:1.7}h1{font-size:19px;color:#003a70;margin:0}h2{font-size:14px;color:#003a70;margin:20px 0 6px}.sub{color:#636366;margin-bottom:14px}table{width:100%;border-collapse:collapse}th{background:#003a70;color:#fff;padding:7px;text-align:right}td{border:1px solid #D9D5CC;padding:7px;vertical-align:top}.b{font-weight:700}.n{text-align:center;font-weight:700}.p{color:#92600A;font-size:11px}.x{color:#B42318;font-size:11px}.e{color:#8E8E93}button{margin-top:18px;padding:12px 22px;background:#003a70;color:#fff;border:0;border-radius:9px;font-size:14px}tr{break-inside:avoid}@media print{button{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}'+
    '</style></head><body><h1>تقرير الفروع والشفتات</h1><div class="sub">شهر '+m+' · '+Object.keys(ids).length+' موظف في '+r.names.filter(function(k){return !r.br[k].drv;}).length+' فرع · تمت الطباعة '+bizDate()+'</div>'+
    '<table><thead><tr><th>الفرع</th><th>صباحي</th><th>مسائي</th><th>العدد</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4">لا يوجد موظفون مرتبطون بفرع هذا الشهر</td></tr>')+'</tbody></table>'+
    sec('المنتقلون خلال الشهر',r.moves,function(o){return '<tr><td class="b">'+esc(o.s.name)+'</td><td>'+o.g.map(function(g){return dd(g.from)+' إلى '+dd(g.to)+': '+esc(bzTxt({bid:g.bid,name:g.b,sh:g.sh}));}).join('<br>')+'</td></tr>';})+
    sec('بيانات ناقصة',r.miss,function(s){return '<tr><td class="b">'+esc(s.name)+'</td><td>'+esc(bzMiss(s)||'بدون فرع هذا الشهر')+'</td><td>'+esc(s.supervisorId?_empName(s.supervisorId):'بدون مشرف')+'</td></tr>';})+
    sec('المعمل',r.lab,function(s){return '<tr><td class="b">'+esc(s.name)+'</td></tr>';})+
    '<button onclick="window.print()">طباعة أو حفظ PDF</button></body></html>';
}
function bzPrint(m){
  if(!/^\d{4}-\d{2}$/.test(m||'')){alert('يرجى اختيار الشهر');return;}
  var w=window.open('','_blank');if(!w){alert('منع المتصفح فتح الصفحة. يرجى السماح بالنوافذ المنبثقة والمحاولة مرة أخرى.');return;}
  w.document.write(bzReportHtml(subs.concat(_subsOut),m));w.document.close();closeM();
}
// ── Excel ──
function bzRows(list){
  var k=function(s){var b=bzOf(s);return s.isLabEmp?2:b.bid===BZ_DRV?1:b.name?0:3;};
  return [['الفرع','الشفت','الموظف','المسمى','المشرف','الجوال','انتهاء الشهادة الصحية','انتهاء التثقيف','الحالة']].concat(list.filter(function(s){return !bzGone(s);}).sort(function(a,b){
    var x=bzOf(a),y=bzOf(b);return k(a)-k(b)||x.name.localeCompare(y.name,'ar')||x.sh.localeCompare(y.sh)||String(a.name||'').localeCompare(String(b.name||''),'ar');}).map(function(s){
    var b=bzOf(s),d=b.bid===BZ_DRV;return [s.isLabEmp?'المعمل':b.name||'ناقص',s.isLabEmp||d?'':BZ_SH[b.sh]||'ناقص',s.name||'',s.role||'',s.supervisorId?_empName(s.supervisorId):'',String(s.phone||''),s.healthCertExpiry||'',s.healthEduExpiry||'',isOnLeave(s)?'إجازة':'']; }));
}
function bzXls(){
  if(typeof XLSX==='undefined'){alert('تعذّر تحميل مكتبة Excel. يرجى التحقق من الإنترنت وتحديث الصفحة.');return;}
  var wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(bzRows(subs));ws['!cols']=[22,10,24,18,22,14,20,18,10].map(function(n){return {wch:n};});ws['!views']=[{RTL:true}];wb.Workbook={Views:[{RTL:true}]};
  XLSX.utils.book_append_sheet(wb,ws,'الموظفين');XLSX.writeFile(wb,'الموظفين_بالفروع_'+bizDate()+'.xlsx');
}
function bzTools(){return '<div class="d-grid cols-1fr-1fr gap-8 mb-10"><button onclick="bzReport()" class="p-10 bg-brand-soft c-brand bd-none r-10 fs-12 fw-700 cur-pointer">'+ic('printer')+'تقرير PDF بالفروع</button><button onclick="bzXls()" class="p-10 bg-ok-soft c-ok bd-none r-10 fs-12 fw-700 cur-pointer">'+ic('download')+'تصدير Excel</button></div>';}
