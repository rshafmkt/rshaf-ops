// تطبيق على الجوال: يحفظ ملفات الواجهة عشان تفتح بسرعة، والبيانات دايماً من الإنترنت
var CACHE='rshaf-shell-v51';
var SHELL=['./','./index.html','./config.js','./util.css','./js/ui.js','./js/lists.js','./js/att.js','./js/auth.js','./js/badges.js','./js/bonus.js','./js/cal.js','./js/core.js','./js/daily.js','./js/employees.js','./js/evals.js','./js/exemptions.js','./js/home.js','./js/housing.js','./js/icons.js','./js/income.js','./js/issues.js','./js/leaves.js','./js/licenses.js','./js/ops.js','./js/pdf-viewer.js','./js/points.js','./js/records.js','./js/requests.js','./js/sales.js','./js/settings.js','./js/summaries.js','./js/sup-router.js','./js/supnotes.js','./js/tasks.js','./js/taskflow.js','./js/circulars.js','./js/equipment.js','./js/opsx.js','./js/appstock.js','./ads/config.js','./js/advertisers.js','./js/mktdash.js','./js/files.js','./js/inbox.js','./js/chat.js','./js/teamtasks.js','./js/branchx.js','./js/purchasing.js','./js/budget.js','./img/brands/rshaf.png','./img/brands/rmima.png','./img/brands/perk.png','./js/visits.js','./js/warehouse.js','./js/whatsapp.js','./design.css','./icons/logo-navy.png','./icons/mark-white.png','./manifest.webmanifest','./icons/icon-192.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin)return; // Firebase وأي طلب خارجي: بدون كاش
  // الشبكة أولاً عشان أي تحديث يوصل فوراً، والكاش لو ما فيه إنترنت
  e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(CACHE).then(function(x){x.put(e.request,c);});return r;})
    .catch(function(){return caches.match(e.request).then(function(r){return r||caches.match('./index.html');});}));
});
