// صفحة معلنين تيك توك — رشف. كل التحقق في السكربت (AdvertiserCodes.gs)، والصفحة عرض وإدخال بس.
(function () {
  'use strict';
  var DEMO = new URLSearchParams(location.search).get('demo') === '1', KEY = 'rshaf_ads_token';
  var app = document.getElementById('app'), demoBox = document.getElementById('demo'), info = null, token = '', cur = null;

  function store(v) { if (DEMO) return; try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {} }
  function saved() { if (DEMO) return ''; try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function el(tag, props, kids) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) { if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); });
    (kids || []).forEach(function (c) { e.append(c); });
    return e;
  }
  async function api(action, data) {
    if (DEMO) return window.ADS_DEMO(action, data || {});
    var r;
    // text/plain عشان المتصفح ما يرسل طلب OPTIONS اللي Apps Script ما يرد عليه
    try { r = await (await fetch(window.ADS_API, { method: 'POST', body: JSON.stringify(Object.assign({ action: action, token: token }, data)) })).json(); }
    catch (e) { throw new Error('تعذّر الاتصال. تأكد من النت وحاول مرة ثانية.'); }
    if (!r.ok) throw new Error(r.error);
    return r.data;
  }

  // زر واحد شغال في المرة، والخطأ يطلع تحته
  function button(text, busy, fn, alt) {
    var b = el('button', { type: 'button', textContent: text, className: alt ? 'alt' : '' });
    b.onclick = async function () {
      var old = b.parentNode.querySelector('.err'); if (old) old.remove();
      b.disabled = true; b.textContent = busy;
      try { await fn(); } catch (e) {
        if (e.message === 'LOGIN') { token = ''; store(''); loginForm(); return; }
        if (b.isConnected) b.after(el('p', { className: 'err', role: 'alert', textContent: e.message }));
      }
      b.disabled = false; b.textContent = text;
    };
    return b;
  }
  function show(step, kids) {
    [].forEach.call(document.querySelectorAll('#steps li'), function (li, i) { li.className = i < step ? 'ok' : i === step ? 'on' : ''; if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    app.replaceChildren.apply(app, kids);
    if (DEMO) demoPanel();
  }
  function H(t) { return el('h1', { textContent: t }); }
  function P(t) { return el('p', { textContent: t }); }
  function field(text, props, hint) { var i = el('input', props); return { i: i, l: el('label', {}, [text].concat(hint ? [el('small', { textContent: ' ' + hint })] : [], [i])) }; }

  function registerForm() {
    cur = null;
    var name = field('الاسم', { autocomplete: 'name', maxLength: 60 }), phone = field('رقم الجوال', { type: 'tel', dir: 'ltr', autocomplete: 'tel', placeholder: '05XXXXXXXX' }, '(نفس رقم حسابك في تطبيق رشف)'),
      handle = field('يوزر تيك توك', { dir: 'ltr', autocapitalize: 'none', spellcheck: false, placeholder: '@username' }), lic = field('رقم رخصة موثوق', { dir: 'ltr', maxLength: 30 }, '(لو عندك)');
    var branch = el('select', {}, [el('option', { value: '', textContent: 'اختر الفرع' })].concat(info.branches.map(function (b) { return el('option', { value: b, textContent: b }); })));
    show(0, [H('سجّل في الحملة'), P('عبّ بياناتك، وفريق رشف يراجع طلبك.'), name.l, phone.l, handle.l, el('label', {}, ['الفرع اللي بتزوره', branch]), lic.l,
      el('p', { className: 'note', textContent: 'نحفظ بياناتك وسجل مشاركاتك عند رشف لهذه الحملة والحملات الجاية.' }),
      button('أرسل الطلب', 'جاري الإرسال...', async function () { enter(await api('register', { name: name.i.value, phone: phone.i.value, handle: handle.i.value, license: lic.i.value, branch: branch.value })); }),
      button('مسجل من قبل', 'مسجل من قبل', async function () { loginForm(); }, true)]);
  }
  function loginForm() {
    cur = null;
    var phone = field('رقم الجوال', { type: 'tel', dir: 'ltr', autocomplete: 'tel' }), handle = field('يوزر تيك توك', { dir: 'ltr', autocapitalize: 'none', spellcheck: false });
    show(0, [H('ادخل على طلبك'), P('اكتب نفس الرقم واليوزر اللي سجلت فيهم.'), phone.l, handle.l,
      button('دخول', 'جاري الدخول...', async function () { enter(await api('login', { phone: phone.i.value, handle: handle.i.value })); }),
      button('تسجيل جديد', 'تسجيل جديد', async function () { registerForm(); }, true)]);
  }
  function enter(r) { token = r.token; store(token); render(r.view); }
  function refresh() { return button('تحديث الحالة', 'جاري التحديث...', async function () { render(await api('status')); }, true); }

  function render(v) {
    cur = v;
    if (v.step === 'pending') pending(v);
    else if (v.step === 'rejected') show(0, [H('طلبك ما انقبل في هذه الحملة'), P('لو عندك سؤال كلّم فريق رشف.')]);
    else if (v.step === 'blocked') show(0, [H('ما تقدر تشارك في الحملات'), P('أخذت كود من قبل وما وصلنا الفيديو قبل المهلة. لو فيه خطأ كلّم فريق رشف.')]);
    else if (v.step === 'arrive') arrive(v);
    else if (v.step === 'code') code(v);
    else if (v.step === 'review') show(3, [H('وصلنا الفيديو'), P('الفريق يراجعه. ما عليك شي الحين.'), refresh()]);
    else if (v.step === 'done') show(4, [H('شكراً ' + v.name), P('اعتمدنا الفيديو. تقدر تشارك معنا في الحملات الجاية بنفس الرقم.')].concat(level(v)));
    else show(3, [H('انتهت مهلة الفيديو'), P('كلّم فريق رشف.')]);
  }
  function level(v) {
    if (!v.level) return [];
    var left = 3 - v.videos;
    return [el('div', { className: 'pledge level' }, [el('b', { textContent: 'مستواك: معلن ' + v.level }), el('div', { textContent: 'لك أولوية التسجيل في الحملات اللي نفتحها للملتزمين أول.' + (left > 0 ? ' باقي لك ' + (left === 1 ? 'فيديو واحد' : 'فيديوهين') + ' وتصير معلن مميز.' : '') })])];
  }
  function pending(v) {
    var kids = [H('وصلنا طلبك'), P('فريق رشف يراجعه. ارجع لهذه الصفحة قبل ما تروح الفرع.')];
    if (info.wa) kids.push(P('عشان الفريق يشوفه أسرع، أرسل لنا رسالة على الواتساب:'), el('a', { className: 'wa', target: '_blank', rel: 'noopener', textContent: 'أرسل على واتساب رشف',
      href: 'https://wa.me/' + info.wa + '?text=' + encodeURIComponent('السلام عليكم، سجلت في ' + info.name + '\nالاسم: ' + v.name + '\nالفرع: ' + v.branch) }));
    show(0, kids.concat(level(v), refresh()));
  }
  function arrive(v) {
    var ok = el('input', { type: 'checkbox' });
    show(1, [H('وصلت ' + v.branch + '؟'), P('افتح هذه الخطوة وأنت داخل الفرع. نتأكد من موقعك ومن صورة مباشرة، وبعدها يطلع لك كود الرصيد.'),
      P('عندك ' + info.hours + ' ساعة من استلام الكود تنزّل فيها الفيديو، واللي ما ينزّله ما يشارك في الحملات الجاية. نحفظ موقعك وصورة الوصول لين نعتمد الفيديو.'),
      el('label', { className: 'pledge' }, [ok, el('span', { textContent: info.pledge })]),
      button('وصلت، صوّر الفرع', 'جاري التحقق...', async function () {
        if (!ok.checked) throw new Error('لازم توافق على التعهد أول');
        var pos = await where(), photo = await camera();
        if (!photo) return;
        var sim = DEMO ? document.getElementById('sim').value : '';
        render(await api('claim', { pledge: true, lat: pos.latitude, lng: pos.longitude, acc: pos.accuracy, photo: photo, sim: sim }));
      })]);
  }
  function code(v) {
    var url = field('رابط الفيديو', { type: 'url', dir: 'ltr', placeholder: 'https://www.tiktok.com/...' });
    show(2, [H('هذا كودك'), el('div', { className: 'code', textContent: v.code }),
      button('نسخ الكود', 'انتسخ', async function () {
        try { await navigator.clipboard.writeText(v.code); } catch (e) { throw new Error('ما قدرنا ننسخه. اضغط على الكود مطوّل وانسخه.'); }
        await new Promise(function (r) { setTimeout(r, 1200); });
      }),
      el('p', { style: 'margin-top:14px', textContent: 'أضفه في محفظتك في تطبيق رشف، واطلب المنتجات وصوّرها. الكود لك أنت بس ويشتغل مرة وحدة.' }), el('hr'),
      P(v.videoRejected ? 'الفيديو السابق ما انقبل. نزّل فيديو جديد والصق رابطه قبل:' : 'نزّل الفيديو والصق رابطه هنا قبل:'), el('p', {}, [el('strong', { textContent: when(v.deadline) })]),
      P('خل الفيديو عام، واكتب «رشف» في وصفه.'), url.l, button('أرسل الفيديو', 'جاري الإرسال...', async function () { render(await api('video', { url: url.i.value })); })]);
  }
  function when(s) {
    var d = new Date(s.replace(' ', 'T') + ':00+03:00');
    return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: 'Asia/Riyadh', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(d) + ' بتوقيت الرياض';
  }

  function where() {
    return new Promise(function (ok, no) {
      if (!navigator.geolocation) { no(new Error('الموقع غير متاح. افتح الرابط من كروم أو سفاري.')); return; }
      navigator.geolocation.getCurrentPosition(function (p) { ok(p.coords); }, function () { no(new Error('شغّل الموقع (GPS) واسمح للصفحة تستخدمه. لو فتحت الرابط من داخل تطبيق، افتحه من كروم أو سفاري.')); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    });
  }
  // كاميرا مباشرة بس، ما فيه رفع من الاستديو
  async function camera() {
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); }
    catch (e) { throw new Error('ما قدرنا نفتح الكاميرا. اسمح للصفحة تستخدمها، أو افتح الرابط من كروم أو سفاري.'); }
    return new Promise(function (done) {
      var video = el('video', { muted: true, autoplay: true, playsInline: true }), shot = el('button', { type: 'button', textContent: 'التقط الصورة' }), x = el('button', { type: 'button', className: 'alt', textContent: 'إلغاء' });
      var box = el('section', { className: 'cam', role: 'dialog', 'aria-label': 'تصوير الفرع' }, [video, el('p', { textContent: 'صوّر لوحة الفرع أو شعار رشف بشكل واضح، بدون وجوه' }), el('div', {}, [shot, x])]);
      function end(v) { stream.getTracks().forEach(function (t) { t.stop(); }); box.remove(); done(v); }
      video.srcObject = stream; video.play().catch(function () {});
      x.onclick = function () { end(null); };
      shot.onclick = function () {
        if (!video.videoWidth) return;
        var k = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight)), c = el('canvas', { width: Math.round(video.videoWidth * k), height: Math.round(video.videoHeight * k) });
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        var q = 0.75, d = c.toDataURL('image/jpeg', q);
        while (d.length > 500000 && q > 0.3) { q -= 0.15; d = c.toDataURL('image/jpeg', q); }
        end(d);
      };
      document.body.append(box); shot.focus();
    });
  }

  // لوحة التجربة: تلعب دور الفريق
  function demoPanel() {
    var kids = [el('b', { textContent: 'نسخة تجريبية' }), el('div', { textContent: 'الكود وهمي، والصورة ما تنفحص ولا تنرسل.' })];
    var act = function (a) { return async function () { render(await api(a)); }; };
    if (cur && cur.step === 'pending') kids.push(button('مكان الفريق: اعتمد المعلن', '...', act('approve'), true));
    if (cur && cur.step === 'review') kids.push(button('مكان الفريق: اعتمد الفيديو', '...', act('accept'), true));
    if (cur && cur.step === 'arrive') kids.push(el('label', {}, ['جرّب حالة', el('select', { id: 'sim' }, [['', 'كل شي صحيح'], ['photo', 'الصورة مو من الفرع'], ['away', 'برا الفرع'], ['empty', 'الأكواد خلصت']].map(function (o) { return el('option', { value: o[0], textContent: o[1] }); }))]));
    demoBox.replaceChildren.apply(demoBox, kids); demoBox.hidden = false;
  }

  async function start() {
    if (DEMO) await new Promise(function (ok, no) { document.head.append(el('script', { src: 'demo.js', onload: ok, onerror: no })); });
    else if (!window.ADS_API) { show(0, [H('الصفحة تحت التجهيز'), P('نفتح التسجيل قريب.')]); return; }
    info = await api('info');
    document.getElementById('camp').textContent = info.name;
    if (!info.open) { show(0, [H('ما فيه حملة شغالة الحين'), P('تابعونا، ونفس الرابط يشتغل مع الحملة الجاية.')]); return; }
    token = saved();
    if (!token) { registerForm(); return; }
    try { render(await api('status')); } catch (e) { if (e.message !== 'LOGIN') throw e; token = ''; store(''); registerForm(); }
  }
  start().catch(function (e) { show(0, [H('صار خطأ'), P(e.message || 'حاول مرة ثانية.'), button('حاول مرة ثانية', '...', async function () { location.reload(); })]); });
})();
