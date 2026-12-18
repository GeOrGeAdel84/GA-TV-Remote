/* ---------- TV settings ---------- */
function renderSettings() {
  const d = S.device;
  if (!d) { S.screen = 'catalog'; return renderCatalog(); }
  const ar = S.lang === 'ar';
  const b = brand(d.brand) || { name: { en: d.brand, ar: d.brand }, os: '' };
  const paired = !!(d.clientKey || d.token);
  const rawKey = String(d.clientKey || d.token || '');
  const masked = rawKey ? '•••• ' + rawKey.slice(-4) : '';
  const s = S.sens || 2;
  const kv = (k, v) => `<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>`;

  return `<div class="screen">
    ${topBar({ back: true, eyebrow: esc(d.name || d.model || ''), title: ar ? 'إعدادات التلفزيون' : 'TV settings', right: langSwitch() })}
    <div class="scroll">
      <div class="card">
        <div class="chead">${ar ? 'التلفزيون' : 'This TV'}</div>
        <div class="namefield">
          <input id="devnamein" value="${esc(d.name || '')}" placeholder="${t('namePh')}" maxlength="40" spellcheck="false">
          <button class="go" data-act="saveName">${t('save')}</button>
        </div>
        ${kv(ar ? 'الماركة' : 'Brand', brandLogo(b, 'tiny') || esc(L(b.name) || d.brand || ''))}
        ${kv(ar ? 'الموديل' : 'Model', `<span class="dir-ltr">${esc(d.model || '—')}</span>`)}
        ${kv('IP', `<span class="dir-ltr num">${esc(d.ip || '—')}</span>`)}
        ${kv('MAC', d.mac ? `<span class="dir-ltr num">${esc(String(d.mac).toUpperCase())}</span>` : `<span class="dim">${ar ? 'مش معروف' : 'Unknown'}</span>`)}
        ${d.mac ? `<button class="actbtn" data-act="findByMac" data-mac="${esc(d.mac)}">${ICONS.link}<span><span>${ar ? 'دوّر عليه بالماك' : 'Find it by its MAC'}</span><span class="sub2">${ar ? 'لو الراوتر غيّر عنوانه، نلاقيه ونحدّث العنوان لوحده' : 'If the router moved it, find it and update the address quietly'}</span></span></button>` : ''}
        ${kv(ar ? 'النظام' : 'OS', `<span class="dir-ltr">${esc(d.os || b.os || '—')}</span>`)}
      </div>

      <div class="card">
        <div class="chead">${ar ? 'الاقتران' : 'Pairing'}</div>
        <div class="row">
          <span class="k">${ar ? 'الحالة' : 'State'}</span>
          <span class="v ${paired ? 'ok' : 'dim'}">${paired ? (ar ? 'متقرن — المفتاح محفوظ' : 'Paired — key stored') : (ar ? 'مش متقرن' : 'Not paired')}</span>
        </div>
        ${paired ? kv(ar ? 'المفتاح' : 'Key', `<span class="dir-ltr num">${esc(masked)}</span>`) : ''}
        <button class="actbtn" data-act="repair">${ICONS.key}<span><span>${ar ? 'اقرن من جديد' : 'Pair again'}</span><span class="sub2">${ar ? 'يمسح المفتاح ويطلب من التلفزيون رقم جديد' : 'Clears the key and asks the TV for a new code'}</span></span></button>
        <button class="actbtn danger" data-act="forgetDev">${ICONS.trash}<span><span>${S.confirmForget ? (ar ? 'متأكد؟ اضغط تاني' : 'Sure? Tap again') : (ar ? 'انسى التلفزيون' : 'Forget this TV')}</span><span class="sub2">${ar ? 'يشيل التلفزيون والمفتاح من الموبايل' : 'Removes the TV and its key from the phone'}</span></span></button>
      </div>

      <div class="card">
        <div class="chead">${ar ? 'المؤشر' : 'Pointer'}</div>
        <div class="row">
          <span class="k">${ar ? 'حساسية الحركة' : 'Air-mouse speed'}</span>
          <span class="v"><span class="seg">
            <button class="${s === 1 ? 'on' : ''}" data-act="sens" data-v="1">${ar ? 'بطيء' : 'Slow'}</button>
            <button class="${s === 2 ? 'on' : ''}" data-act="sens" data-v="2">${ar ? 'وسط' : 'Medium'}</button>
            <button class="${s === 3 ? 'on' : ''}" data-act="sens" data-v="3">${ar ? 'سريع' : 'Fast'}</button>
          </span></span>
        </div>
        <div class="cardnote">${ar ? 'الحساسية بتتحكم في سرعة المؤشر في وضع الحركة (الجيروسكوب). التاتش باد مش بيتأثر بيها.' : 'Sets how fast the pointer moves in air-mouse (gyroscope) mode. The touchpad is not affected.'}</div>
      </div>

      <div class="card">
        <div class="chead">${ar ? 'اللغة' : 'Language'}</div>
        <div class="row">
          <span class="k">${ar ? 'لغة التطبيق' : 'App language'}</span>
          <span class="v"><span class="seg">
            <button class="${ar ? 'on' : ''}" data-act="lang" data-v="ar">العربية</button>
            <button class="${ar ? '' : 'on'}" data-act="lang" data-v="en">English</button>
          </span></span>
        </div>
      </div>

      ${b.proto === 'webos' || b.proto === 'tizen' ? `<div class="card">
        <div class="chead">${ar ? 'إعادة الاتصال' : 'Auto-reconnect'}</div>
        <div class="row">
          <span class="k">${ar ? 'يرجع يتصل لوحده' : 'Reconnect by itself'}</span>
          <span class="v"><span class="seg">
            <button class="${S.auto ? '' : 'on'}" data-act="auto" data-v="0">${ar ? 'إيقاف' : 'Off'}</button>
            <button class="${S.auto ? 'on' : ''}" data-act="auto" data-v="1">${ar ? 'تشغيل' : 'On'}</button>
          </span></span>
        </div>
        <div class="row">
          <span class="k">${ar ? 'كل' : 'Every'}</span>
          <span class="v"><span class="seg">
            ${[0, 5, 15, 30, 60].map(sec => `<button class="${(S.autoSecs == null ? 15 : S.autoSecs) === sec ? 'on' : ''}" data-act="autosecs" data-v="${sec}">${sec === 0 ? (ar ? 'أبدًا' : 'Never') : sec + 's'}</button>`).join('')}
          </span></span>
        </div>
        <div class="cardnote">${ar
          ? 'لو الاتصال قطع لوحده، الريموت يرجع يتصل بعد المدة دي. أبدًا معناها مايحاولش خالص، وتسيب الاتصال مقفول عشان تربط تلفزيون تاني. ولو إنت اللي قطعت الاتصال، مش هيرجع لوحده في كل الأحوال.'
          : 'If the connection drops by itself, the remote tries again after this delay. Never means it does not try at all and leaves the connection down, so you can pair another TV. If you disconnected it yourself, it never comes back on its own.'}</div>
      </div>

      </div>` : ''}

      ${b.proto === 'webos' ? `<div class="card">
        <div class="chead">${ar ? 'المنفذ' : 'Port'}</div>
        <div class="namefield">
          <input id="portin" inputmode="text" autocapitalize="off" autocorrect="off" autocomplete="off" maxlength="5" value="${esc(d.port ? String(d.port) : '')}" placeholder="3000 / 3001" spellcheck="false">
          <button class="go" data-act="savePort">${t('save')}</button>
        </div>
        <div class="cardnote">${ar
          ? 'سيبه فاضي والريموت يجرب المنافذ القياسية لوحده: 3001 بعدين 3000. لو التلفزيون على منفذ تاني، اكتبه هنا ويتحفظ مع التلفزيون ده ويتجرب الأول.'
          : 'Leave it empty and the remote probes the standard ports itself: 3001, then 3000. If this TV answers on another port, type it here; it is remembered with this TV and tried first.'}</div>
        <button class="actbtn" data-act="openPortScan">${ICONS.scan}<span><span>${ar ? 'افحص منافذ التلفزيون' : 'Scan the TV for open ports'}</span><span class="sub2">${ar ? 'يدور على المنافذ الفاتحة على العنوان ده وتختار واحد' : 'Finds the open ports on this address so you can pick one'}</span></span></button>
      </div>` : ''}

      <div class="card">
        <div class="chead">${ar ? 'الاتصال' : 'Connection'}</div>
        <button class="actbtn" data-act="reconnect">${ICONS.link}<span><span>${ar ? 'اتصل تاني' : 'Reconnect'}</span><span class="sub2">${ar ? 'يفتح الاتصال ويقرأ التطبيقات واللي شغال' : 'Reopens the connection, the apps and now-playing'}</span></span></button>
        <button class="actbtn" data-act="wakeDev">${ICONS.power}<span><span>${ar ? 'شغّل التلفزيون من الموبايل' : 'Turn the TV on from the phone'}</span><span class="sub2">${d.mac ? (ar ? 'بيستخدم عنوان MAC المحفوظ' : 'Uses the saved MAC address') : (ar ? 'محتاج عنوان MAC للتلفزيون' : 'Needs the TV MAC address')}</span></span></button>
        <button class="actbtn" data-act="switchTv">${ICONS.scan}<span><span>${t('switchTv')}</span><span class="sub2">${ar ? 'يرجع لقايمة الأجهزة والماركات' : 'Back to the devices and brands list'}</span></span></button>
      </div>

      <div class="card">
        <div class="chead">${ar ? 'الفتح التلقائي' : 'Auto-launch'}</div>
        <div class="row"><span class="k">${ar ? 'يفتح لوحده' : 'Opens by itself'}</span><span class="v ${S.overlay ? 'ok' : 'dim'}">${S.overlay ? (ar ? 'مسموح' : 'Allowed') : (ar ? 'مش مسموح' : 'Not allowed')}</span></div>
        <div class="cardnote">${ar
          ? 'لو مسموح: أول ما تشغّل الشاشة الريموت يرجع لوحده على نفس التلفزيون. لو مش مسموح: مش هيقدر يفتح من نفسه، بس الاتصال بيفضل شغال ويرجع متوصل أول ما تدوس عليه.'
          : 'Allowed: the remote comes back by itself when the screen wakes. Not allowed: it cannot open from the background, but the connection stays up and it returns already connected when you tap it.'}</div>
        ${S.overlay ? '' : `<button class="actbtn" data-act="askOverlay">${ICONS.link}<span><span>${ar ? 'اسمح بالفتح التلقائي' : 'Allow auto-launch'}</span><span class="sub2">${ar ? 'هيفتح إعدادات «العرض فوق التطبيقات»' : 'Opens the "display over other apps" setting'}</span></span></button>`}
      </div>

      <div class="footnote">${ar ? 'الإصدار' : 'Version'} ${esc(S.appVersion || '—')} · ga.tvremote</div>
    </div>
  </div>`;
}
