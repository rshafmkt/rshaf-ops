// ══ نظام الإشعارات (Badges) ══
var _badges={tasks:0,whatsapp:0,issues:0};
var _lastSeen={};

async function loadBadges(){
  if(!curUser||!curUser.id)return;
  var uid=curUser.id;
  try{
    var seen=await opsQuery('badgeSeen',[['userId','EQUAL',uid]]);
    _lastSeen={};
    (seen||[]).forEach(function(d){
      if(d.userId===uid&&d.section){
        _lastSeen[d.section]={docId:d.id||d._docId,ts:d.ts||'2000-01-01T00:00:00'};
      }
    });
  }catch(e){console.warn('badge load error',e);}
  var uid2=uid;
  ['tasks','whatsapp','issues'].forEach(function(sec){
    var lastTs=(_lastSeen[sec]&&_lastSeen[sec].ts)||'';
    var items=sec==='tasks'?(window._dailyTasks||[]):
               sec==='whatsapp'?(_waRecords||[]):(_issues||[]);
    // tasks/wa/issues تستخدم empId للمشرف
    var myItems=items.filter(function(x){
      return x.empId===uid2||x.supervisorId===uid2;
    });
    _badges[sec]=lastTs?myItems.filter(function(x){
      return (x.createdAt||x.savedAt||x.date||'')>lastTs;
    }).length:myItems.length;
  });
  // زيارات المدير الجديدة على فروع المشرف (ملاحظات الزيارات)
  if(!_isAdmUser())try{
    var av=await fbGet('adminVisits'),lv=(_lastSeen.visit_notes&&_lastSeen.visit_notes.ts)||'';
    _badges.visit_notes=(av||[]).filter(function(v){return v.supId===uid2&&((v.createdAt||'')>lv||_avPending(v)>0);}).length;
    if(curRole==='supervisor')_avSweep(av||[]).catch(function(){}); // نقطة بدون رد من 5 أيام ← مهمة
  }catch(e){console.warn('visit notes badge',e);}
  renderBadges();
  _lvOpsBadge();
}

function _paintReqCard(){
  var n=window._reqUnseenCnt||0;
  document.querySelectorAll('.mcard[data-sec="requests"]').forEach(function(card){
    card.title=n?'طلبات لم يُكتب عليها «تم الاطلاع»: '+n:'';
  });
}
function renderBadges(){
  try{renderCmtBanner();}catch(e){}
  setTimeout(_paintReqCard,0);
  ['tasks','whatsapp','issues','licenses','requests','visit_notes','leaves'].forEach(function(sec){
    var cnt=_badges[sec]||0;
    if(!cnt&&sec==='requests')cnt=window._reqUnseenCnt||0; // طلبات وصلت ولم يُكتب عليها «تم الاطلاع»
    document.querySelectorAll('.mcard[data-sec="'+sec+'"]').forEach(function(card){
      var old=card.querySelector('.mbadge');if(old)old.remove();
      card.classList.toggle('mcard-alert',cnt>0);
      if(cnt>0){
        var b=document.createElement('div');
        b.className='mbadge';
        b.textContent=cnt>9?'9+':String(cnt);
        card.appendChild(b);
      }
    });
  });
}

async function markSeen(section){
  if(!curUser||!curUser.id)return;
  var uid=curUser.id;
  var ts=new Date().toISOString();
  var data={userId:uid,section:section,ts:ts};
  try{
    var ex=_lastSeen[section];
    if(ex&&ex.docId){
      await fbUp('badgeSeen',ex.docId,data);
      ex.ts=ts;
    } else {
      var res=await fbAdd('badgeSeen',data);
      var did=res&&res.name?res.name.split('/').pop():'';
      _lastSeen[section]={docId:did,ts:ts};
    }
  }catch(e){console.warn('markSeen error',e);}
  _badges[section]=0;
  renderBadges();
}

// تنبيه الشهادة الصحية/التثقيف: منتهية أو باقٍ عليها 30 يوماً أو أقل → المربع كله أحمر حتى تُحدَّث
function subCertAlert(s){var a=certDaysLeft(s&&s.healthCertExpiry),b=certDaysLeft(s&&s.healthEduExpiry);return (a!==null&&a<=30)||(b!==null&&b<=30);}
var RED_BOX='background:#FEE2E2;border:2px solid #DC2626;';
// عدد الأيام المتبقية لتاريخ انتهاء (YYYY-MM-DD) — null إن لم يُحدَّد
function certDaysLeft(ds){
  if(!ds||!/^\d{4}-\d{2}-\d{2}$/.test(ds))return null;
  return Math.round((_ymd(ds)-_ymd(bizDate()))/864e5);
}
// عدد التراخيص المنتهية أو التي تنتهي خلال 30 يوماً لفروع معيّنة (للتنبيه الأحمر على أيقونة التراخيص)
// هل الفرع من فروع المشرف في التراخيص؟ ليس معملاً، ولا مخفياً («إخفاء من المشرف في التراخيص» — مثل الفروع الموسمية)،
// وليس نسخة إشراف/زيارة لفرع مشرف آخر — ولو كُتب اسمه بشكل مختلف قليلاً (مثل «عنيزة - الفاخرية» و«عنيزة الفاخرية»)
function _isLabBr(b){return !!(b&&(b.isLabBranch||/^\s*معمل/.test(b.name||'')));}
function _brNorm(n){return String(n||'').replace(/[\s\-ـ–—]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه');}
function _isDupOfOther(b,emp){
  if(!b||_hasEvalTarget(b))return false;
  var nb=_brNorm(b.name),oid=emp&&emp.id;
  return (emps||[]).some(function(o){
    return o.id!==oid&&supType(o)!=='quality'&&(o.branches||[]).some(function(x){return x&&x!==b&&_brNorm(x.name)===nb&&_hasEvalTarget(x);});
  });
}
function licOwnBranch(b,emp){
  return !!(b&&b.name&&!_isLabBr(b)&&!b.hiddenFromLic&&branchPerm(b,'primary','licenses')&&!_isOvCopy(b,emp)&&!_isDupOfOther(b,emp));
}
function countExpiringLicenses(branches,docs,max){
  var licMap={};(docs||[]).forEach(function(d){licMap[d.branchId]=d;});
  var n=0;
  (branches||[]).filter(function(b){return b&&b.name&&!_isLabBr(b)&&!b.hiddenFromLic;}).forEach(function(b){
    var lic=licMap[b.branchId||b.name]||{};
    licFields().forEach(function(f){var d=certDaysLeft(lic[f.key]);if(d!==null&&d<=(max==null?30:max))n++;});
  });
  return n;
}
async function loadLicenseBadge(){
  try{
    var docs=await fbGet('branchLicenses');
    var br=curRole==='supervisor'&&curUser?(curUser.branches||[]).filter(function(b){return licOwnBranch(b,curUser);}):[].concat.apply([],(emps||[]).map(function(e){return e.branches||[];}));
    _badges.licenses=countExpiringLicenses(br,docs,curRole==='supervisor'?30:-1); // الرئيس التنفيذي: المنتهية بس، والقريبة عند مشرف الفرع
    renderBadges();
  }catch(e){console.warn('license badge',e);}
}

// ══════════ الإعدادات (الأدمن) ══════════
var SUP_TYPES={branch:'مشرف فروع',branch_oversight:'مشرف فروع + مدير تشغيل',quality:'مدير جودة'};
var PERM_TYPES=[{k:'visits',n:'الزيارات'},{k:'branch_eval',n:'تقييم الفرع'},{k:'housing',n:'تقييم السكن'},{k:'emp_eval',n:'تقييم الموظفين'},{k:'licenses',n:'التراخيص'}];
var PERM_ROLES=[{k:'primary',n:'الأساسي'},{k:'oversight',n:'مدير التشغيل',only:['visits']},{k:'quality',n:'الجودة'}];
var PERM_DEFAULT={primary:{visits:1,branch_eval:1,housing:1,emp_eval:1,licenses:1},oversight:{visits:1},quality:{visits:1,branch_eval:1,emp_eval:1}};
function supType(e){return (e&&e.supType)||'branch';}
// صلاحية دور على فرع (الافتراضي إن لم تُحدَّد)
// نسخة رقابية مكررة: فرع موجود عند مشرف آخر كفرع أساسي (له هدف تقييم)، وهذه النسخة بلا هدف تقييم — أو مُعلَّمة «زيارات فقط»
// تُخفى من قوائم الفروع (التقييمات/السكن/التراخيص/المبيعات/البونص) وتبقى للزيارات فقط. التعليم اليدوي في الإعدادات يتقدّم على الاكتشاف التلقائي.
function _hasEvalTarget(b){return ((b.reqMorning||0)+(b.reqEvening||0))>0||(b.housingRequired||0)>0;}
function _isOvCopy(b,owner){
  if(!b)return false;
  if(b.visitsOnly===true)return true;
  if(b.visitsOnly===false||_hasEvalTarget(b))return false;
  var oid=owner&&owner.id;
  return (emps||[]).some(function(o){
    return o.id!==oid&&supType(o)!=='quality'&&(o.branches||[]).some(function(x){return x&&x!==b&&x.name===b.name&&x.visitsOnly!==true&&_hasEvalTarget(x);});
  });
}
function branchPerm(b,role,type){
  if(role==='primary'&&b&&b.visitsOnly&&type!=='visits')return false; // فرع «زيارات فقط» (مدير تشغيل): بدون تقييمات
  var p=b&&b.perms&&b.perms[role];
  if(p&&p[type]!==undefined)return !!p[type];
  return !!((PERM_DEFAULT[role]||{})[type]);
}
function _empName(id){var e=emps.find(function(x){return x.id===id;});return e?e.name:'—';}
// solo = صفحة لوحدها بدون تبويبات (زر «الموظفون» في الرئيسية يفتح قائمة الموظفين بس)
function openSettings(tab,solo){window._setSolo=!!solo;window._setTab=tab||(solo?'subs':window._setTab)||'sups';go('pg-settings');renderSettings();}
function setTab(t){window._setTab=t;renderSettings();}
function renderSettings(){
  var body=document.getElementById('set-body');if(!body)return;
  var tab=window._setTab||'sups',solo=!!window._setSolo;
  var tt=document.querySelector('#pg-settings .btitle');if(tt)tt.textContent=solo?'الموظفون':'الإعدادات';
  var tabs=[['sups',ic('user')+'المشرفون'],['subs',ic('employees')+'الموظفون'],['branches',ic('branch')+'الفروع'],['reports',ic('edit')+'التقارير'],['requests',ic('requests')+'الطلبات'],['lists',ic('list')+'القوائم']];
  tabs.splice(2,0,['team',ic('employees')+'الفريق']);
  var h=solo?'':'<div class="d-flex gap-6 ofx-auto mb-14 pb-2">';
  if(!solo)tabs.forEach(function(t){
    h+='<button onclick="setTab(\''+t[0]+'\')" style="flex:1;white-space:nowrap;padding:9px 10px;border:none;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;'+
      (tab===t[0]?'background:#003B72;color:#fff;':'background:#F2F2F7;color:#3A3A3C;')+'">'+t[1]+'</button>';
  });
  if(!solo)h+='</div>';
  if(tab==='sups')h+=_setSupsHtml();
  else if(tab==='team')h+=_setTeamHtml();
  else if(tab==='subs')h+=_setSubsHtml();
  else if(tab==='branches')h+=_setBranchesHtml();
  else if(tab==='requests')h+=_setReqsHtml();
  else if(tab==='lists')h+=_setListsHtml();
  else h+=_setReportsHtml();
  if(!solo&&curRole==='super')h+='<div class="mt-14">'+UI.btn({label:'تعديل الأيقونات والأسماء',icon:'edit',variant:'ghost',block:true,onclick:'uxOpen()'})+'</div>';
  body.innerHTML=h;
}
function _refreshSettingsIfOpen(){var pg=document.getElementById('pg-settings');if(pg&&pg.classList.contains('on'))renderSettings();}
