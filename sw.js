// تطبيق على الجوال: يحفظ ملفات الواجهة عشان تفتح بسرعة، والبيانات دايماً من الإنترنت
var CACHE='rshaf-shell-v127';
var SHELL=['./','./index.html','./config.js','./util.css','./js/ui.js','./js/lists.js','./js/att.js','./js/auth.js','./js/avpoints.js','./js/struct.js','./js/staffimport.js','./js/firstpass.js','./js/prevdata.js','./js/brmove.js','./js/leavebal.js','./js/update.js','./js/sheet.js','./js/notify.js','./js/empbranch.js','./js/finalexit.js','./js/badges.js','./js/biologin.js','./js/bonus.js','./js/cal.js','./js/core.js','./js/light.js','./js/daily.js','./js/employees.js','./js/evalforms.js','./js/evals.js','./js/exemptions.js','./js/home.js','./js/housing.js','./js/icons.js','./js/income.js','./js/issues.js','./js/leaves.js','./js/licenses.js','./js/idle.js','./js/ops.js','./js/pdf-viewer.js','./js/points.js','./js/records.js','./js/requests.js','./js/sales.js','./js/settings.js','./js/summaries.js','./js/sup-router.js','./js/supnotes.js','./js/tasks.js','./js/taskflow.js','./js/circulars.js','./js/xlsxsafe.js','./js/equipment.js','./js/opsx.js','./js/profiles.js','./js/org.js','./js/userroles.js','./js/tasks8.js','./js/passcode.js','./js/team.js','./js/shiftpins.js','./js/audit.js','./js/appstock.js','./ads/config.js','./js/advertisers.js','./js/mktdash.js','./js/invreports.js','./js/manual.js','./js/files.js','./js/inbox.js','./js/homekpi.js','./js/chat.js','./js/push.js','./js/teamtasks.js','./js/branchx.js','./js/purchasing.js','./js/budget.js','./img/brands/rshaf.png','./img/brands/rmima.png','./img/brands/perk.png','./js/visits.js','./js/warehouse.js','./js/whatsapp.js','./design.css','./icons/logo-navy.png','./icons/mark-white.png','./manifest.webmanifest','./icons/icon-192.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL.map(function(u){return new Request(u,{cache:'reload'});}));}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin)return; // Firebase وأي طلب خارجي: بدون كاش
  // الشبكة أولاً عشان أي تحديث يوصل فوراً، والكاش لو ما فيه إنترنت
  // no-cache: يسأل السيرفر عن كل ملف (الاستضافة تخلي المتصفح يحتفظ بالملف 10 دقايق)، فما يختلط ملف قديم مع جديد بعد التحديث
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(function(r){var c=r.clone();caches.open(CACHE).then(function(x){x.put(e.request,c);});return r;})
    .catch(function(){return caches.match(e.request).then(function(r){return r||caches.match('./index.html');});}));
});
// إشعارات الجوال (js/push.js والسكربت): توصل والنظام مقفل، والضغطة تفتح الموضوع نفسه
self.addEventListener('push',function(e){
  var d={};try{d=e.data.json();}catch(x){}
  e.waitUntil(self.registration.showNotification(d.title||'نظام رشف',{body:d.text||'لديك تنبيه جديد',icon:'./icons/icon-192.png',badge:'./icons/mark-white.png',dir:'rtl',lang:'ar',tag:d.id||'rs',renotify:true,data:{col:d.col||'',id:d.id||''}}));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();var d=e.notification.data||{};
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(L){
    var c=L.filter(function(x){return x.url.indexOf(self.registration.scope)===0&&x.url.indexOf('/ads/')<0;})[0];
    if(c){c.postMessage({rsOpen:d});return c.focus();}
    return self.clients.openWindow('./index.html'+(d.id?'#o='+encodeURIComponent(d.col)+'/'+encodeURIComponent(d.id):''));
  }));
});
