// تطبيق على الجوال: يحفظ ملفات الواجهة عشان تفتح بسرعة، والبيانات دايماً من الإنترنت
var CACHE='rshaf-shell-v6';
var SHELL=['./','./index.html','./config.js','./auth.js','./ops.js','./att.js','./income.js','./cal.js','./icons.js','./design.css','./icons/logo-navy.png','./icons/mark-white.png','./manifest.webmanifest','./icons/icon-192.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin)return; // Firebase وأي طلب خارجي: بدون كاش
  // الشبكة أولاً عشان أي تحديث يوصل فوراً، والكاش لو ما فيه إنترنت
  e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(CACHE).then(function(x){x.put(e.request,c);});return r;})
    .catch(function(){return caches.match(e.request).then(function(r){return r||caches.match('./index.html');});}));
});
