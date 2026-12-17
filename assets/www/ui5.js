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
      <div class="sechead"><span class="n">01</span><span class="h">${ar ? 'التلفزيون' : 'THIS TV'}</span><i></i></div>
      <div class="card">
        <div class="namefield">
          <input id="devnamein" value="${esc(d.name || '')}" placeholder="${t('namePh')}" maxlength="40" spellcheck="false">
          <button class="go" data-act="saveName">${t('save')}</button>
        </div>
        ${kv(ar ? 'الماركة' : 'Brand', esc(L(b.name) || d.brand || ''))}
        ${kv(ar ? 'الموديل' : 'Model', `<span class="dir-ltr">${esc(d.model || '—')}</span>`)}
        ${kv('IP', `<span class="dir-ltr num">${esc(d.ip || '—')}</span>`)}
        ${kv('MAC', d.mac ? `<span class="dir-ltr num">${esc(String(d.mac).toUpperCase())}</span>` : `<span class="dim">${ar ? 'مش معروف' : 'Unknown'}</span>`)}
        ${kv(ar ? 'النظام' : 'OS', `<span class="dir-ltr">${esc(d.os || b.os || '—')}</span>`)}
      </div>

      <div class="sechead"><span class="n">02</span><span class="h">${ar ? 'الاقتران' : 'PAIRING'}</span><i></i></div>
      <div class="card">
        <div class="row">
          <span class="k">${ar ? 'الحالة' : 'State'}</span>
          <span class="v ${paired ? 'ok' : 'dim'}">${paired ? (ar ? 'متقرن — المفتاح محفوظ' : 'Paired — key stored') : (ar ? 'مش متقرن' : 'Not paired')}</span>
        </div>
        ${paired ? kv(ar ? 'المفتاح' : 'Key', `<span class="dir-ltr num">${esc(masked)}</span>`) : ''}
        <button class="actbtn" data-act="repair">${ICONS.key}<span><span>${ar ? 'اقرن من جديد' : 'Pair again'}</span><span class="sub2">${ar ? 'يمسح المفتاح ويطلب من التلفزيون رقم جديد' : 'Clears the key and asks the TV for a new code'}</span></span></button>
        <button class="actbtn danger" data-act="forgetDev">${ICONS.trash}<span><span>${S.confirmForget ? (ar ? 'متأكد؟ اضغط تاني' : 'Sure? Tap again') : (ar ? 'انسى التلفزيون' : 'Forget this TV')}</span><span class="sub2">${ar ? 'يشيل التلفزيون والمفتاح من الموبايل' : 'Removes the TV and its key from the phone'}</span></span></button>
      </div>

      <div class="sechead"><span class="n">03</span><span class="h">${ar ? 'المؤشر' : 'POINTER'}</span><i></i></div>
      <div class="card">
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

      <div class="sechead"><span class="n">04</span><span class="h">${ar ? 'اللغة' : 'LANGUAGE'}</span><i></i></div>
      <div class="card">
        <div class="row">
          <span class="k">${ar ? 'لغة التطبيق' : 'App language'}</span>
          <span class="v"><span class="seg">
            <button class="${ar ? 'on' : ''}" data-act="lang" data-v="ar">العربية</button>
            <button class="${ar ? '' : 'on'}" data-act="lang" data-v="en">English</button>
          </span></span>
        </div>
      </div>

      <div class="sechead"><span class="n">05</span><span class="h">${ar ? 'الاتصال' : 'CONNECTION'}</span><i></i></div>
      <div class="card">
        <button class="actbtn" data-act="reconnect">${ICONS.link}<span><span>${ar ? 'اتصل تاني' : 'Reconnect'}</span><span class="sub2">${ar ? 'يفتح الاتصال ويقرأ التطبيقات واللي شغال' : 'Reopens the connection, the apps and now-playing'}</span></span></button>
        <button class="actbtn" data-act="wakeDev">${ICONS.power}<span><span>${ar ? 'شغّل التلفزيون من الموبايل' : 'Turn the TV on from the phone'}</span><span class="sub2">${d.mac ? (ar ? 'بيستخدم عنوان MAC المحفوظ' : 'Uses the saved MAC address') : (ar ? 'محتاج عنوان MAC للتلفزيون' : 'Needs the TV MAC address')}</span></span></button>
        <button class="actbtn" data-act="switchTv">${ICONS.scan}<span><span>${t('switchTv')}</span><span class="sub2">${ar ? 'يرجع لقايمة الأجهزة والماركات' : 'Back to the devices and brands list'}</span></span></button>
      </div>

      <div class="sechead"><span class="n">06</span><span class="h">${ar ? 'الفتح التلقائي' : 'AUTO-LAUNCH'}</span><i></i></div>
      <div class="card">
        <div class="row"><span class="k">${ar ? 'يفتح لوحده' : 'Opens by itself'}</span><span class="v ${S.overlay ? 'ok' : 'dim'}">${S.overlay ? (ar ? 'مسموح' : 'Allowed') : (ar ? 'مش مسموح' : 'Not allowed')}</span></div>
        <div class="cardnote">${ar
          ? 'لو مسموح: أول ما تشغّل الشاشة الريموت يرجع لوحده على نفس التلفزيون. لو مش مسموح: مش هيقدر يفتح من نفسه، بس الاتصال بيفضل شغال ويرجع متوصل أول ما تدوس عليه.'
          : 'Allowed: the remote comes back by itself when the screen wakes. Not allowed: it cannot open from the background, but the connection stays up and it returns already connected when you tap it.'}</div>
        ${S.overlay ? '' : `<button class="actbtn" data-act="askOverlay">${ICONS.link}<span><span>${ar ? 'اسمح بالفتح التلقائي' : 'Allow auto-launch'}</span><span class="sub2">${ar ? 'هيفتح إعدادات «العرض فوق التطبيقات»' : 'Opens the "display over other apps" setting'}</span></span></button>`}
      </div>

      <div class="footnote">${ar ? 'الإصدار' : 'Version'} ${esc(S.appVersion || '—')} · com.instinct.tvremote</div>
    </div>
  </div>`;
}
