// صفحة معلنين تيك توك لرشف وآرميما وبيرك (?b=). كل التحقق في السكربت (AdvertiserCodes.gs)، والصفحة عرض وإدخال بس.
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), DEMO = Q.get('demo') === '1', ID = Object.prototype.hasOwnProperty.call(window.ADS_BRANDS, Q.get('b')) ? Q.get('b') : 'rshaf', B = window.ADS_BRANDS[ID], C = String(Q.get('c') || '').slice(0, 60), KEY = ID + '_ads_token' + (C ? '_' + C : '');
  (function () {
    var st = document.documentElement.style, logo = document.getElementById('logo');
    st.setProperty('--brand', B.color); st.setProperty('--brand-2', B.dark); st.setProperty('--cream', B.tint); st.setProperty('--sky', B.ring);
    logo.src = '../img/brands/' + B.logo; logo.alt = B.name; document.title = 'معلنين ' + B.name; document.querySelector('meta[name=theme-color]').content = B.color;
  })();
  var app = document.getElementById('app'), demoBox = document.getElementById('demo'), info = null, token = '', cur = null;

  function store(v) {
    if (DEMO) return;
    try {
      if (v) { localStorage.setItem(KEY, v); return; }
      var base = ID + '_ads_token'; if (C && localStorage.getItem(base) === localStorage.getItem(KEY)) localStorage.removeItem(base);
      localStorage.removeItem(KEY);
    } catch (e) {}
  }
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
    try { r = await (await fetch(B.api, { method: 'POST', body: JSON.stringify(Object.assign({ action: action, token: token, camp: C }, data)) })).json(); }
    catch (e) { throw new Error('تعذّر الاتصال. تأكد من النت وحاول مرة ثانية.'); }
    if (!r.ok) throw new Error(r.error);
    return r.data;
  }

  function icon(k, size) { var t = document.createElement('template'); t.innerHTML = rsIcon(k, size || 24); return t.content; }
  function state(k, tone) { return el('div', { className: 'state ' + (tone || '') }, [icon(k, 32)]); }

  // زر واحد شغال في المرة، والخطأ يطلع تحته
  function button(text, busy, fn, alt) {
    var b = el('button', { type: 'button', textContent: text, className: alt ? 'alt' : '' });
    b.onclick = async function () {
      var old = b.parentNode.querySelector('.err'); if (old) old.remove();
      b.disabled = true; b.textContent = busy;
      try { await fn(); } catch (e) {
        if (e.message === 'LOGIN') { token = ''; store(''); loginForm(); return; }
        // لو الصفحة انرسمت من جديد وهو ينتظر، الرسالة تطلع عند الزر الجديد بدل ما تضيع
        var at = b.isConnected ? b : [].filter.call(app.querySelectorAll('button'), function (x) { return x.textContent === text; })[0] || app.lastElementChild;
        if (at) at.after(el('p', { className: 'err', role: 'alert' }, [icon('alert', 20), el('span', { textContent: e.message })]));
      }
      b.disabled = false; b.textContent = text;
    };
    return b;
  }
  function show(step, kids) {
    [].forEach.call(document.querySelectorAll('#steps li'), function (li, i) { li.className = i < step ? 'ok' : i === step ? 'on' : ''; li.firstChild.replaceChildren(i < step ? icon('check', 18) : i + 1); if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    app.replaceChildren.apply(app, kids);
    if (DEMO) demoPanel();
  }
  function lines(o) { return el('ul', { className: 'needs' }, o.map(function (x) { return el('li', {}, [icon(x[0]), x[1]]); })); }
  function H(t) { return el('h1', { textContent: t }); }
  function P(t) { return el('p', { textContent: t }); }
  function field(text, props, hint) { var i = el('input', props); return { i: i, l: el('label', {}, [text].concat(hint ? [el('small', { textContent: hint })] : [], [i])) }; }

  function branchPick(first) {
    // «المدينة - الموقع» تتجمع تحت مدينتها، والمدينة اللي لها فرع واحد تطلع لحالها
    var groups = {}, branch = el('select', {}, [el('option', { value: '', textContent: first || 'اختر الفرع' })]);
    info.branches.forEach(function (b) {
      var c = b.split(' - '), box = branch;
      if (c.length > 1) { box = groups[c[0]]; if (!box) { box = groups[c[0]] = el('optgroup', { label: c[0] }); branch.append(box); } }
      box.append(el('option', { value: b, textContent: b }));
    });
    return branch;
  }
  // رجوع لأول الصفحة. الطلب يبقى عندنا، ويرجع له من «مسجل من قبل»
  function first() { cur = null; if (info.open) registerForm(); else closed(); }
  function home() { typed = {}; token = ''; store(''); first(); }
  function back(to) { var b = el('button', { type: 'button', className: 'back' }, [icon('chev', 20), 'رجوع']); b.onclick = to || home; return b; }
  function closed() {
    var why = info.state === 'unknown' ? ['ما لقينا هذه الحملة', 'الرابط ممكن يكون ناقص. اطلب الرابط من فريق ' + B.name + '.'] : info.state === 'ended' ? ['انتهت هذه الحملة', (info.last ? 'كان آخر يوم لها ' + dayName(info.last) + '. ' : '') + 'تابعونا للحملات الجاية.'] : info.state === 'stopped' ? ['التسجيل في هذه الحملة متوقف', 'تابعونا، ولو عندك سؤال كلّم فريق ' + B.name + '.'] : ['ما فيه حملة شغالة الحين', 'تابعونا، ونفس الرابط يشتغل مع الحملة الجاية.'];
    show(0, [state('clock'), H(why[0]), P(why[1]), button('عندي كود وأبي أرسل الفيديو', '...', async function () { loginForm(); }, true)]);
  }
  function dayName(s) { return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(s + 'T00:00:00Z')); }
  var OLD = 'مسجل من قبل؟ ادخل من هنا';
  var typed = {}; // اللي كتبه يبقى لو راح لصفحة ثانية ورجع
  function registerForm(fix) {
    cur = fix || null;
    var name = field('الاسم', { autocomplete: 'name', maxLength: 60 }), phone = field('رقم الجوال', { type: 'tel', dir: 'ltr', autocomplete: 'tel', placeholder: '05XXXXXXXX' }, 'نفس رقم حسابك في تطبيق ' + B.name),
      handle = field('يوزر تيك توك', { dir: 'ltr', autocapitalize: 'none', spellcheck: false, placeholder: '@username' }), lic = field('رقم رخصة موثوق', { dir: 'ltr', maxLength: 30 }, 'لو عندك');
    var branch = branchPick(), all = { name: name.i, phone: phone.i, handle: handle.i, license: lic.i, branch: branch };
    Object.keys(all).forEach(function (k) { all[k].value = typed[k] || (fix && (k === 'name' || k === 'branch') ? fix[k] : ''); all[k].addEventListener('input', function () { typed[k] = all[k].value; }); });
    function vals() { var o = {}; Object.keys(all).forEach(function (k) { o[k] = all[k].value; }); return o; }
    if (fix) {
      show(0, [back(function () { render(fix); }), H('عدّل بياناتك'), P('الخانة اللي تتركها فاضية تبقى مثل ما سجلتها. وطلبك يبقى مكانه.'), name.l, phone.l, handle.l, el('label', {}, ['الفرع اللي بتزوره', branch]), lic.l,
        button('احفظ التعديل', 'جاري الحفظ...', async function () { var v = await api('edit', vals()); typed = {}; render(v); })]);
      return;
    }
    show(0, [H('سجّل في الحملة'), P('عبّ بياناتك، وفريق ' + B.name + ' يراجع طلبك.'), el('div', { className: 'again' }, [button(OLD, OLD, async function () { loginForm(); }, true)]), name.l, phone.l, handle.l, el('label', {}, ['الفرع اللي بتزوره', branch]), lic.l,
      el('p', { className: 'note', textContent: 'نحفظ بياناتك وسجل مشاركاتك عند ' + B.name + ' لهذه الحملة والحملات الجاية.' }),
      button('أرسل الطلب', 'جاري الإرسال...', async function () {
        var o = vals(), r;
        try { r = await api('register', o); } catch (e) {
          // مسجل من قبل بنفس الرقم واليوزر: نفتح له طلبه بدل ما يوقف عند الخطأ، واللي كتبه يبقى في خانات التعديل
          if (!/مسجل من قبل/.test(e.message)) throw e;
          try { r = await api('login', { phone: o.phone, handle: o.handle }); } catch (x) { throw e; }
          if (!r.view) throw e;
          enter(r); app.querySelector('h1').after(el('p', { className: 'note', textContent: 'أنت مسجل من قبل في هذه الحملة، وهذا طلبك.' })); return;
        }
        enter(r);
      })]);
  }
  function loginForm() {
    cur = null;
    var phone = field('رقم الجوال', { type: 'tel', dir: 'ltr', autocomplete: 'tel' }), handle = field('يوزر تيك توك', { dir: 'ltr', autocapitalize: 'none', spellcheck: false });
    // الفرع هنا يطلع مع السكربت الجديد بس (info.move)
    var branch = info.move && info.branches.length ? branchPick('بدون تغيير') : null;
    show(0, [back(first), H('ادخل على طلبك'), P('اكتب نفس الرقم واليوزر اللي سجلت فيهم معنا، في هذه الحملة أو حملة قبلها.'), phone.l, handle.l,
      branch ? el('label', {}, ['الفرع اللي بتزوره', el('small', { textContent: 'لو تبي فرع غير فرعك السابق اختره، والفريق يعتمده' }), branch]) : '',
      button('دخول', 'جاري الدخول...', async function () {
        var me = { phone: phone.i.value, handle: handle.i.value }, to = branch ? branch.value : '', r = await api('login', me);
        if (r.known && !to) { againForm(me); return; }
        if (r.known) r = await api('register', { again: true, phone: me.phone, handle: me.handle, branch: to });
        typed = {}; token = r.token; store(token);
        if (!to || to === r.view.branch || /^(rejected|blocked)$/.test(r.view.step)) { render(r.view); return; }
        if (info.camp && r.view.camp !== info.camp && /^(code|late|review)$/.test(r.view.step)) { var here = info.name; render(r.view); app.querySelector('h1').after(note('باقي عليك فيديو «' + r.view.campName + '». خلّصه، وبعدها سجّل في «' + here + '».')); return; }
        await move(r.view, to);
      }),
      info.open ? button('تسجيل جديد', 'تسجيل جديد', async function () { registerForm(); }, true) : '']);
  }
  // سجل في حملة سابقة: بياناته محفوظة، ويختار الفرع بس
  function againForm(me) {
    var branch = branchPick();
    show(0, [back(loginForm), state('check', 'good'), H('هلا فيك من جديد'), P('بياناتك محفوظة عندنا من مشاركتك السابقة. اختر الفرع اللي بتزوره وأرسل طلبك.'), el('label', {}, ['الفرع اللي بتزوره', branch]),
      button('أرسل الطلب', 'جاري الإرسال...', async function () { enter(await api('register', { again: true, phone: me.phone, handle: me.handle, branch: branch.value })); }),
      button('تغيرت بياناتي، أسجل من جديد', '...', async function () { registerForm(); }, true)]);
  }
  // يختار فرع ثاني: قبل الاعتماد يتغيّر على طلبه، وبعده ينتظر موافقة الفريق
  async function move(v, to) {
    var at = cur;
    try { v = await api('move', { branch: to }); if (cur !== at) return; render(v); } catch (e) {
      if (cur !== at) return; // طلع له الكود أو انتقل وهو ينتظر، فما نرجّعه لشاشة قديمة
      if (e.message === 'LOGIN') throw e;
      render(v); app.querySelector('h1').after(el('p', { className: 'err', role: 'alert' }, [icon('alert', 20), el('span', { textContent: e.message })])); return;
    }
    if (v.step === 'pending') app.querySelector('h1').after(note('اخترت ' + v.branch + '، ووصل طلبك للفريق عشان يعتمده.'));
  }
  function note(t) { return el('p', { className: 'note', textContent: t }); }
  function enter(r) { token = r.token; store(token); render(r.view); }
  function refresh() { return button('تحديث الحالة', 'جاري التحديث...', async function () { render(await api('status')); }, true); }

  function campHead(name) { document.getElementById('camp').textContent = name; if (name) document.title = name + ' | معلنين ' + B.name; }
  function render(v) {
    cur = v;
    if (v.campName) { info.name = v.campName; campHead(v.campName); }
    if (v.step === 'pending') pending(v);
    else if (v.step === 'rejected') show(0, [state('ban', 'stop'), H('طلبك ما انقبل في هذه الحملة'), P('لو عندك سؤال كلّم فريق ' + B.name + '.')]);
    else if (v.step === 'blocked') show(0, [state('ban', 'stop'), H(v.text ? 'شاكرين لك اهتمامك' : 'ما تقدر تشارك في الحملات'), P(v.text || 'أخذت كود من قبل وما وصلنا الفيديو قبل المهلة. لو فيه خطأ كلّم فريق ' + B.name + '.')]);
    else if (v.step === 'arrive') arrive(v);
    else if (v.step === 'code') code(v);
    else if (v.step === 'review') show(3, [state('clock'), H('وصلنا الفيديو'), P('الفريق يراجعه. ما عليك شي الحين.')].concat(wa('لو تبي تبلّغ الفريق إنه نزل:', 'بلّغنا على واتساب ' + B.name, ['السلام عليكم، نزّلت فيديو ' + info.name, 'الاسم: ' + v.name, 'الفرع: ' + v.branch]), refresh()));
    else if (v.step === 'done') show(4, [state('check', 'good'), H('شكراً ' + v.name), P('اعتمدنا الفيديو. تقدر تشارك معنا في الحملات الجاية بنفس الرقم.')].concat(level(v)));
    else show(3, [state('clock', 'stop'), H('انتهت مهلة الفيديو'), P('كلّم فريق ' + B.name + '.')]);
    // كل خطوة ترجع للي قبلها بس. وأول خطوة ترجع لصفحة التسجيل
    var at = AT[v.step] || 0;
    app.prepend(back(at ? function () { peek(v, Math.min(at - 1, 2)); } : home));
  }
  // خطوة خلصت: يشوفها ويرجع يكمّل. عرض بس، فما يتكرر تسجيل ولا وصول ولا كود
  var AT = { arrive: 1, code: 2, late: 2, review: 3, done: 3 };
  function peek(v, k) {
    var go = button('كمّل من مكانك', '...', async function () { render(v); });
    if (k === 0) show(0, [state('check', 'good'), H('تسجيلك معتمد'), lines([['user', v.name], ['pin', v.branch]]), P(info.move && v.step === 'arrive' ? 'لو تبي فرع ثاني، كمّل من مكانك واختره من آخر الصفحة.' : 'لو تبي تغيّر الفرع أو بياناتك كلّم فريق ' + B.name + '.'), go, button('تسجيل برقم ثاني', '...', async function () { home(); }, true)]);
    else if (k === 1) show(1, [state('check', 'good'), H('أكّدنا وصولك'), P(v.branch + '. ما تحتاج تصوّر الفرع مرة ثانية.'), go]);
    else show(2, [H('هذا كودك'), P('هو نفسه، يشتغل مرة وحدة.'), ticket(v), go]);
    if (k) app.prepend(back(function () { peek(v, k - 1); }));
  }
  function level(v) {
    if (!v.level) return [];
    var left = 3 - v.videos;
    return [el('div', { className: 'level' }, [icon('star'), el('div', {}, [el('b', { textContent: 'مستواك: معلن ' + v.level }), el('div', { textContent: 'لك أولوية التسجيل في الحملات اللي نفتحها للملتزمين أول.' + (left > 0 ? ' باقي لك ' + (left === 1 ? 'فيديو واحد' : 'فيديوهين') + ' وتصير معلن مميز.' : '') })])])];
  }
  // رسالة جاهزة على رقم البراند، والمعلن يرسلها بنفسه. بدون رقم في الشيت ما يطلع الزر
  function wa(why, label, lines) {
    if (!info.wa) return [];
    return [P(why), el('a', { className: 'wa', target: '_blank', rel: 'noopener', textContent: label, href: 'https://wa.me/' + info.wa + '?text=' + encodeURIComponent(lines.join('\n')) })];
  }
  function pending(v) {
    var kids = [state('clock'), H('وصلنا طلبك'), P('فريق ' + B.name + ' يراجعه. ارجع لهذه الصفحة قبل ما تروح الفرع.'), lines([['pin', 'الفرع اللي بتزوره: ' + v.branch]])];
    show(0, kids.concat(wa('عشان الفريق يشوفه أسرع، أرسل لنا رسالة على الواتساب:', 'أرسل على واتساب ' + B.name, ['السلام عليكم، سجلت في ' + info.name, 'الاسم: ' + v.name, 'الفرع: ' + v.branch]), level(v), el('div', { className: 'again' }, [button('غيّر الفرع أو بياناتك', '...', async function () { registerForm(v); }, true)]), refresh()));
  }
  function arrive(v) {
    // التعهد انحذف 23/12. يبقى يظهر بس مع سكربت قديم يرفض بدونه
    var ok = el('input', { type: 'checkbox' });
    var ask = [], pick = info.move && !v.want ? branchPick() : null;
    if (v.want) ask = [el('h2', { textContent: 'طلبك تغيّر الفرع' }), P('وصل الفريق طلبك تزور ' + v.want + '، وننتظر موافقتهم. لين يوافقون فرعك ' + v.branch + '.'),
      button('خلّني على ' + v.branch, 'جاري الحفظ...', async function () { await move(v, v.branch); }, true)];
    else if (pick) ask = [el('h2', { textContent: 'بتزور فرع ثاني؟' }), P((v.refused ? 'الفريق ما وافق على تغيير فرعك إلى ' + v.refused + '. لو تبي فرع غيره، ' : '') + 'اختره وأرسل طلبك، ولما يوافق الفريق يتغيّر فرعك هنا. لك كود واحد في الحملة.'), el('label', {}, ['الفرع الثاني', pick]),
      button('أرسل الطلب للفريق', 'جاري الإرسال...', async function () { if (!pick.value) throw new Error('اختر الفرع'); if (pick.value === v.branch) throw new Error('هذا فرعك الحالي. اختر فرع غيره.'); await move(v, pick.value); }, true)];
    else ask = [el('h2', { textContent: 'بتزور فرع ثاني؟' }), P('الفرع ما يتغيّر من هنا بعد الاعتماد. كلّم فريق ' + B.name + ' قبل ما تروح، ويغيّرونه لك.')];
    show(1, [H('وصلت ' + v.branch + '؟'), P('بعد ما نتأكد من وصولك يطلع لك كود الرصيد على طول.'),
      el('ul', { className: 'needs' }, [['pin', 'كن داخل الفرع، والموقع (GPS) شغال'], ['camera', 'صوّر ' + B.proof + ' مباشرة من الكاميرا'], ['clock', 'نزّل الفيديو خلال ' + info.hours + ' ساعة من استلام الكود']].map(function (n) { return el('li', {}, [icon(n[0]), n[1]]); })),
      el('p', { className: 'note', textContent: 'اللي ما ينزّل الفيديو قبل المهلة ما يشارك في الحملات الجاية. نحفظ موقعك وصورة الوصول لين نعتمد الفيديو.' }),
    ].concat(info.pledge ? [el('label', { className: 'pledge' }, [ok, el('span', { textContent: info.pledge })])] : [], [button('وصلت، صوّر الفرع', 'جاري التحقق...', async function () {
        if (info.pledge && !ok.checked) throw new Error('لازم توافق على التعهد أول');
        var pos = await where();
        // البعيد يعرف قبل ما نفتح له الكاميرا. وسكربت قديم ما يعرف «near» يكمل عادي
        try { await api('near', { lat: pos.latitude, lng: pos.longitude, acc: pos.accuracy, sim: DEMO ? document.getElementById('sim').value : '' }); } catch (e) { if (e.message !== 'طلب غير معروف') throw e; }
        var photo = await camera();
        if (!photo) return;
        var sim = DEMO ? document.getElementById('sim').value : '';
        render(await api('claim', { pledge: ok.checked, lat: pos.latitude, lng: pos.longitude, acc: pos.accuracy, photo: photo, sim: sim }));
      })], ask,
      info.wa ? wa('', v.want ? 'بلّغ الفريق على واتساب' : 'اطلب تغيير الفرع على واتساب', ['السلام عليكم، أبي أغيّر فرعي في ' + info.name, 'الاسم: ' + v.name, 'فرعي الحالي: ' + v.branch, 'الفرع اللي أبيه: ' + (v.want || '')]).slice(1) : [], [refresh()]));
  }
  function ticket(v) {
    return el('div', { className: 'ticket' }, [el('span', { textContent: 'كود رصيد ' + B.name + '، لك أنت بس ويشتغل مرة وحدة' }), el('div', { className: 'code', textContent: v.code }),
      button('نسخ الكود', 'انتسخ', async function () {
        try { await navigator.clipboard.writeText(v.code); } catch (e) { throw new Error('ما قدرنا ننسخه. اضغط على الكود مطوّل وانسخه.'); }
        await new Promise(function (r) { setTimeout(r, 1200); });
      })]);
  }
  function code(v) {
    var url = field('رابط الفيديو', { type: 'url', dir: 'ltr', placeholder: 'https://www.tiktok.com/...', value: typed.url || '' }); url.i.addEventListener('input', function () { typed.url = url.i.value; });
    show(2, [H('هذا كودك'), P('أضفه في محفظتك في تطبيق ' + B.name + '، واطلب المنتجات وصوّرها.'),
      ticket(v),
      el('h2', { textContent: v.videoRejected ? 'الفيديو السابق ما انقبل، نزّل فيديو جديد' : 'بعدها نزّل الفيديو' }), P('خل الفيديو عام، واكتب «' + B.name + '» في وصفه.'),
      el('div', { className: 'due' }, [icon('clock', 28), el('div', {}, [el('span', { textContent: 'آخر موعد للفيديو' }), el('b', { textContent: when(v.deadline) })])]),
      url.l, button('أرسل الفيديو', 'جاري الإرسال...', async function () { var r = await api('video', { url: url.i.value }); typed.url = ''; render(r); })].concat(wa('عندك مشكلة في الكود أو الفيديو؟', 'كلّمنا على واتساب ' + B.name, ['السلام عليكم، عندي استفسار عن ' + info.name, 'الاسم: ' + v.name, 'الفرع: ' + v.branch])));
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
  var CAM = {
    NotAllowedError: 'الكاميرا مقفلة على هذه الصفحة. اسمح لها من إعدادات الموقع في المتصفح (جنب الرابط فوق)، وحاول مرة ثانية.',
    NotFoundError: 'هذا الجهاز ما فيه كاميرا. افتح نفس الرابط من جوالك.',
    NotReadableError: 'الكاميرا مشغولة ببرنامج ثاني. قفله وحاول مرة ثانية، أو افتح الرابط من جوالك.'
  };
  // كاميرا مباشرة بس، ما فيه رفع من الاستديو
  async function camera() {
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); }
    catch (e) { throw new Error(CAM[e.name] || 'ما قدرنا نفتح الكاميرا. افتح الرابط من كروم أو سفاري على جوالك.'); }
    return new Promise(function (done) {
      var video = el('video', { muted: true, autoplay: true, playsInline: true }), shot = el('button', { type: 'button', textContent: 'التقط الصورة' }), x = el('button', { type: 'button', className: 'alt', textContent: 'إلغاء' });
      var box = el('section', { className: 'cam', role: 'dialog', 'aria-label': 'تصوير الفرع' }, [el('figure', {}, [video]), el('p', { textContent: 'صوّر ' + B.proof + ' بشكل واضح، بدون وجوه' }), el('div', {}, [shot, x])]);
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
    if (cur && cur.step === 'arrive' && !cur.want) kids.push(button('مكان الفريق: غيّر فرعه', '...', act('branch'), true));
    if (cur && cur.want) kids.push(button('مكان الفريق: وافق على الفرع', '...', act('move_ok'), true), button('مكان الفريق: ارفض الفرع', '...', act('move_no'), true));
    if (cur && cur.step === 'arrive') kids.push(el('label', {}, ['جرّب حالة', el('select', { id: 'sim' }, [['', 'كل شي صحيح'], ['photo', 'الصورة مو من الفرع'], ['away', 'برا الفرع'], ['empty', 'الأكواد خلصت']].map(function (o) { return el('option', { value: o[0], textContent: o[1] }); }))]));
    demoBox.replaceChildren.apply(demoBox, kids); demoBox.hidden = false;
  }

  async function start() {
    if (DEMO) await new Promise(function (ok, no) { document.head.append(el('script', { src: 'demo.js', onload: ok, onerror: no })); });
    else if (!B.api) { show(0, [state('clock'), H('الصفحة تحت التجهيز'), P('نفتح التسجيل قريب.')]); return; }
    info = await api('info');
    // سكربت رشف المنشور أقدم وما يرجّع اسم البراند
    if (!DEMO && (info.brand || 'rshaf') !== ID) throw new Error('الصفحة مربوطة بشيت براند ثاني. كلّم الفريق.');
    campHead(info.name);
    token = saved();
    if (C && !token && !DEMO) { // سجّل من الرابط القديم وفتح رابط حملته
      try { token = localStorage.getItem(ID + '_ads_token') || ''; } catch (e) {}
      if (token) { try { var had = await api('status'); if (had.camp === C) { store(token); render(had); return; } } catch (e) {} token = ''; }
    }
    // حملة انتهت وباقي عليه فيديو: يدخل عادي
    if (token) { try { render(await api('status')); return; } catch (e) { if (e.message !== 'LOGIN' && info.open) throw e; token = ''; if (e.message === 'LOGIN') store(''); } }
    if (!info.open) { closed(); return; }
    registerForm();
  }
  // الجوال يرجّع الصفحة من الذاكرة بدون تحميل: نسأل عن آخر نسخة، ونحدّث حالة اللي ينتظر الاعتماد
  function typingNow() { return [].some.call(app.querySelectorAll('input'), function (i) { return i.type !== 'checkbox' && i.value; }); }
  async function fresh() {
    if (DEMO || document.hidden || document.querySelector('.cam')) return;
    try {
      var now = document.documentElement.getAttribute('data-v'), m = /data-v="(\d+)"/.exec(await (await fetch(location.href.split('#')[0], { cache: 'reload' })).text());
      var typing = typingNow();
      if (m && +m[1] > +now && !typing && sessionStorage.getItem('ads_v') !== m[1]) { sessionStorage.setItem('ads_v', m[1]); location.reload(); return; }
    } catch (e) {}
    if (cur && (cur.step === 'pending' || cur.step === 'arrive') && token) { try { var was = cur, v = await api('status'); if (cur === was && (v.step !== was.step || v.branch !== was.branch || (v.want || '') !== (was.want || '') || (v.refused || '') !== (was.refused || '')) && !typingNow()) render(v); } catch (e) {} }
  }
  document.addEventListener('visibilitychange', fresh);
  window.addEventListener('pageshow', function (e) { if (e.persisted) fresh(); });
  if (!DEMO) fresh();
  start().catch(function (e) { show(0, [state('alert', 'stop'), H('صار خطأ'), P(e.message || 'حاول مرة ثانية.'), button('حاول مرة ثانية', '...', async function () { location.reload(); })]); });
})();
