// تجربة داخل المتصفح بس (?demo=1): أكواد وهمية، ولا شي ينرسل ولا ينحفظ برا الجوال
window.ADS_DEMO = (function () {
  var s = null, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function deadline() {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Riyadh', dateStyle: 'short', timeStyle: 'short' }).format(new Date(Date.now() + 48 * 36e5));
  }
  return async function (action, d) {
    await wait(action === 'claim' ? 1200 : 300);
    if (action === 'info') return { move: true, open: true, name: 'حملة تجريبية', hours: 48, wa: '', branches: ['المدينة - فرع التجربة 1', 'المدينة - فرع التجربة 2', 'فرع التجربة 3'] };
    if (action === 'register' && s && s.handle === d.handle.replace(/^@/, '').toLowerCase()) throw new Error('الرقم أو الحساب مسجل من قبل. الدخول من «مسجل من قبل».');
    if (action === 'register') { s = { step: 'pending', name: d.name || 'معلن تجريبي', branch: d.branch, handle: d.handle.replace(/^@/, '').toLowerCase(), code: '', deadline: '' }; return { token: 'demo', view: s }; }
    if (action === 'login') return s ? { token: 'demo', view: s } : { known: true };
    if (!s) throw new Error('LOGIN');
    if (action === 'approve') s = Object.assign({}, s, { step: 'arrive' });
    if (action === 'branch') s = Object.assign({}, s, { branch: s.branch === 'فرع التجربة 3' ? 'المدينة - فرع التجربة 1' : 'فرع التجربة 3' });
    if (action === 'edit' && s.step !== 'pending') throw new Error('تمت مراجعة طلبك، ولا يمكن تعديله من هنا. الرجاء التواصل مع الفريق.');
    if (action === 'edit') { s = Object.assign({}, s, { name: d.name || s.name, branch: d.branch || s.branch, handle: d.handle ? d.handle.replace(/^@/, '').toLowerCase() : s.handle }); return s; }
    if (action === 'move') {
      if (d.branch && d.branch === s.refused) throw new Error('لم يوافق الفريق على تغيير فرعك إلى ' + d.branch + '. الرجاء اختيار فرع آخر أو التواصل مع الفريق.');
      if (s.code) throw new Error('صدر كودك من ' + s.branch + '، ولك كود واحد في الحملة، ولا يمكن تغيير الفرع بعد صدوره.');
      s = Object.assign({}, s, s.step === 'pending' ? { branch: d.branch } : { want: d.branch === s.branch ? '' : d.branch, refused: '' }); return s;
    }
    if (action === 'move_ok') s = Object.assign({}, s, { branch: s.want, want: '' });
    if (action === 'move_no') s = Object.assign({}, s, { refused: s.want, want: '' });
    if (action === 'near') { if (d.sim === 'away') throw new Error('موقعك بعيد عن الفرع حوالي 2400 متر. يجب الوجود داخل الفرع.'); return { away: 0 }; }
    if (action === 'claim') {
      if (d.sim === 'away') throw new Error('موقعك بعيد عن الفرع حوالي 2400 متر. يجب الوجود داخل الفرع.');
      if (d.sim === 'photo') throw new Error('تعذّر التحقق من الصورة. يجب تصوير المطلوب بشكل واضح.');
      if (d.sim === 'empty') throw new Error('انتهت الأكواد حالياً. الرجاء التواصل مع الفريق.');
      s = Object.assign({}, s, { step: 'code', code: 'TEST-0001', deadline: deadline() });
    }
    if (action === 'video') {
      var m = String(d.url).match(/tiktok\.com\/@([\w.]+)\/(?:video|photo)\/\d+/i);
      if (!m && !/^https:\/\/(vt|vm)\.tiktok\.com\/\w+/i.test(d.url)) throw new Error('رابط الفيديو من تيك توك مطلوب');
      if (m && m[1].toLowerCase() !== s.handle) throw new Error('الفيديو من حساب آخر غير المسجل');
      s = Object.assign({}, s, { step: 'review' });
    }
    if (action === 'accept') s = Object.assign({}, s, { step: 'done', level: 'ملتزم', videos: 1 });
    return s;
  };
})();
