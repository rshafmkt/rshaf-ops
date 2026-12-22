// تجربة داخل المتصفح بس (?demo=1): أكواد وهمية، ولا شي ينرسل ولا ينحفظ برا الجوال
window.ADS_DEMO = (function () {
  var s = null, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function deadline() {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Riyadh', dateStyle: 'short', timeStyle: 'short' }).format(new Date(Date.now() + 48 * 36e5));
  }
  return async function (action, d) {
    await wait(action === 'claim' ? 1200 : 300);
    if (action === 'info') return { open: true, name: 'حملة تجريبية', hours: 48, wa: '', pledge: 'أتعهد أنا المعلن/ة بالالتزام باستخدام الكود الإعلاني المخصص لي في التطبيق، مقابل تصوير فيديو إعلاني حسب الاتفاق ونشره عبر حسابي الشخصي، وأتحمل كامل المسؤولية القانونية عن أي إخلال بما تم الاتفاق عليه', branches: ['بريدة - قرطبة', 'بريدة - طريق الملك خالد', 'الرس - مجمع سلتي', 'البكيرية'] };
    if (action === 'register') { s = { step: 'pending', name: d.name, branch: d.branch, handle: d.handle.replace(/^@/, '').toLowerCase(), code: '', deadline: '' }; return { token: 'demo', view: s }; }
    if (!s) throw new Error('LOGIN');
    if (action === 'login') return { token: 'demo', view: s };
    if (action === 'approve') s = Object.assign({}, s, { step: 'arrive' });
    if (action === 'claim') {
      if (d.sim === 'away') throw new Error('أنت بعيد عن الفرع حوالي 2400 متر. لازم تكون داخل الفرع.');
      if (d.sim === 'photo') throw new Error('ما قدرنا نتأكد إن الصورة من فرع رشف. صوّر لوحة الفرع أو الشعار بشكل واضح.');
      if (d.sim === 'empty') throw new Error('الأكواد خلصت الحين. كلّم فريق رشف.');
      s = Object.assign({}, s, { step: 'code', code: 'TEST-0001', deadline: deadline() });
    }
    if (action === 'video') {
      var m = String(d.url).match(/tiktok\.com\/@([\w.]+)\/(?:video|photo)\/\d+/i);
      if (!m && !/^https:\/\/(vt|vm)\.tiktok\.com\/\w+/i.test(d.url)) throw new Error('الصق رابط الفيديو من تيك توك');
      if (m && m[1].toLowerCase() !== s.handle) throw new Error('الفيديو من يوزر ثاني غير المسجل');
      s = Object.assign({}, s, { step: 'review' });
    }
    if (action === 'accept') s = Object.assign({}, s, { step: 'done', level: 'ملتزم', videos: 1 });
    return s;
  };
})();
