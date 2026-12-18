/* ---------- i18n ---------- */
const T = {
  app:      { ar: 'الريموت', en: 'Remote' },
  appSub:   { ar: 'ريموت تلفزيونك على الواي فاي', en: 'Your TV remote over Wi-Fi' },
  brands:   { ar: 'الماركات', en: 'Brands' },
  mydev:    { ar: 'أجهزتي', en: 'My devices' },
  models:   { ar: 'موديل', en: 'models' },
  series:   { ar: 'السلسلة', en: 'Series' },
  connect:  { ar: 'اتصال', en: 'Connect' },
  connectTo:{ ar: 'اتصل بالتلفزيون', en: 'Connect to this TV' },
  scanNet:  { ar: 'دوّر على تلفزيونك', en: 'Find your TV' },
  scanning: { ar: 'بندور على تلفزيونات على نفس الشبكة…', en: 'Looking for TVs on your network…' },
  found:    { ar: 'دوس على التلفزيون اللي عايزه', en: 'Tap the TV you want' },
  none:     { ar: 'مفيش تلفزيون رد. اتأكد إن الموبايل والتلفزيون على نفس الواي فاي، أو اكتب IP التلفزيون تحت.', en: 'No TV answered. Make sure the phone and the TV are on the same Wi-Fi, or type the TV IP below.' },
  rescan:   { ar: 'دوّر تاني', en: 'Scan again' },
  manualIp: { ar: 'التلفزيون مش ظاهر؟ اكتب عنوانه بنفسك', en: 'TV not showing up? Type its address yourself' },
  go:       { ar: 'اتصل', en: 'Go' },
  back:     { ar: 'رجوع', en: 'Back' },
  pairing:  { ar: 'بنتصل بالتلفزيون…', en: 'Connecting to the TV…' },
  pairWait: { ar: 'بص على شاشة التلفزيون دلوقتي', en: 'Look at the TV screen now' },
  pairAsk:  { ar: 'هيطلع على شاشة التلفزيون سؤال باسم الريموت ده — اضغط «موافقة» (Allow) بريموت التلفزيون.', en: 'A prompt will appear on the TV naming this remote — press Allow with the TV remote.' },
  pairPin:  { ar: 'التلفزيون بيعرض رقم على الشاشة', en: 'The TV is showing a code' },
  pairOk:   { ar: 'اتحفظ على الموبايل — مش هيسألك تاني.', en: 'Saved on the phone — it will not ask again.' },
  pairFail: { ar: 'الاتصال فشل', en: 'Connection failed' },
  cancel:   { ar: 'إلغاء', en: 'Cancel' },
  retry:    { ar: 'جرّب تاني', en: 'Try again' },
  online:   { ar: 'متصل', en: 'Connected' },
  offline:  { ar: 'التلفزيون مش متصل', en: 'TV not connected' },
  off:      { ar: 'التلفزيون مقفول', en: 'TV is off' },
  wake:     { ar: 'شغّل التلفزيون', en: 'Turn the TV on' },
  waking:   { ar: 'بعتنا أمر التشغيل…', en: 'Wake signal sent…' },
  vol:      { ar: 'الصوت', en: 'Volume' },
  ch:       { ar: 'القنوات', en: 'Channel' },
  apps:     { ar: 'تطبيقات التلفزيون', en: 'TV apps' },
  noApps:   { ar: 'التطبيقات هتظهر بعد الاتصال.', en: 'Apps appear once connected.' },
  ok:       { ar: 'OK', en: 'OK' },
  home:     { ar: 'الرئيسية', en: 'Home' },
  menu:     { ar: 'القائمة', en: 'Menu' },
  src:      { ar: 'خروج', en: 'Exit' },
  mute:     { ar: 'كتم', en: 'Mute' },
  poweroff: { ar: 'إطفاء', en: 'Power off' },
  forget:   { ar: 'امسح الجهاز', en: 'Remove device' },
  macHint:  { ar: 'التشغيل من الموبايل محتاج عنوان MAC التلفزيون (تلاقيه في إعدادات الشبكة جوه التلفزيون).', en: 'Turning the TV on from the phone needs the TV MAC address (Settings → Network on the TV).' },
  mac:      { ar: 'عنوان MAC', en: 'MAC address' },
  powerOnly:{ ar: 'الماركة دي لسه: تشغيل من الموبايل بس', en: 'This brand for now: power-on from the phone only' },
  powerOnlyBody:{ ar: 'بروتوكول الريموت للماركة دي مش متبني في النسخة الأولى. اللي شغال: أمر التشغيل عبر الواي فاي (Wake-on-LAN) لو عندك عنوان الـ MAC. إل جي وسامسونج فيهم ريموت كامل.', en: 'This brand\'s remote protocol is not in the first build. What works: wake-on-LAN if you have the MAC address. LG and Samsung have the full remote.' },
  savedOk:  { ar: 'التلفزيون اتضاف', en: 'TV added' },
  ipBad:    { ar: 'العنوان مش صح. اكتب زي 192.168.1.20 أو 192.168.1.20:3005', en: 'That address is not valid. Type it like 192.168.1.20 or 192.168.1.20:3005' },
  pinBad:   { ar: 'الرقم لازم ٤ لـ ٨ أرقام زي اللي على الشاشة', en: 'The code is 4 to 8 digits — type it as shown on the TV' },
  switchTv: { ar: 'تغيير التلفزيون', en: 'Switch TV' },
  pinTitle: { ar: 'اكتب الرقم اللي على الشاشة', en: 'Type the code on the TV' },
  macBad:   { ar: 'عنوان MAC مش صح', en: 'That MAC address is not valid' },
  full:     { ar: 'ريموت كامل', en: 'Full remote' },
  limited:  { ar: 'تشغيل فقط', en: 'Power only' },
  protoFull:{ ar: 'الريموت الكامل شغال على الماركة دي عبر الواي فاي.', en: 'The full remote works on this brand over Wi-Fi.' },
  protoLimit:{ ar: 'النسخة الأولى بتشغّل التلفزيون من الموبايل بس للماركة دي.', en: 'In this first build, this brand only turns on from the phone.' },
  foot:     { ar: 'الموبايل والتلفزيون لازم يكونوا على نفس شبكة الواي فاي. إل جي (webOS) وسامسونج (Tizen) ريموت كامل — سامسونج أبسط من إل جي في النسخة دي.', en: 'Phone and TV must be on the same Wi-Fi. LG (webOS) and Samsung (Tizen) have the full remote — Samsung is the thinner one in this build.' },
  tvName:   { ar: 'اسم التلفزيون', en: 'TV name' },
  namePh:   { ar: 'مثال: تلفزيون الصالة', en: 'e.g. Living room TV' },
  save:     { ar: 'احفظ', en: 'Save' },
  connectedTo:{ ar: 'متصل بـ', en: 'Connected to' },
  statusLine:{ ar: 'إل جي · webOS', en: 'LG · webOS' },
  appsTitle:{ ar: 'تطبيقات التلفزيون', en: 'TV apps' },
  nowTitle: { ar: 'اللي شغال دلوقتي', en: 'Now playing' },
  connecting:{ ar: 'بنتصل…', en: 'Connecting…' },
  retryConn:{ ar: 'اتصل تاني', en: 'Reconnect' },
  hintDpad: { ar: 'الأسهم بتنقّل على التلفزيون، وOK بتختار.', en: 'Arrows move on the TV, OK picks.' },
  hintTouch:{ ar: 'اسحب صباعك في المربع ده — المؤشر بيتحرك على التلفزيون. دوسة سريعة = كليك.', en: 'Drag in this box to move the pointer on the TV. A quick tap is a click.' },
  hintAir:  { ar: 'حرّك الموبايل في الهوا — المؤشر بيتحرك على التلفزيون. تحت تختار سرعته.', en: 'Tilt the phone to move the pointer on the TV. Pick its speed below.' },
  modeDpad: { ar: 'أسهم', en: 'D-pad' },
  modeTouch:{ ar: 'لمس', en: 'Touchpad' },
  modeAir:  { ar: 'حركة', en: 'Air mouse' },
  noDevices:{ ar: 'لسه مفيش تلفزيون محفوظ. اختار ماركة من تحت، ودوّر على تلفزيونك على الشبكة.', en: 'No TV saved yet. Pick a brand below and find your TV on the network.' },
  tapToOpen:{ ar: 'دوس للاتصال', en: 'Tap to connect' },
  kRew:     { ar: 'ترجيع', en: 'Rewind' },
  kPlay:    { ar: 'تشغيل', en: 'Play' },
  kPause:   { ar: 'إيقاف', en: 'Pause' },
  kFF:      { ar: 'تقديم', en: 'Forward' },
  kInfo:    { ar: 'معلومات', en: 'Info' },
  noAppsBody:{ ar: 'التطبيقات بتيجي من التلفزيون — هتظهر أول ما يتصل.', en: 'Apps come from the TV — they appear once it connects.' },
  remove:   { ar: 'مسح', en: 'Remove' }
};

function t(key) {
  if (key === 'app' && S.appName) return S.appName;   /* from @string/app_name, one line to rename */
  const e = T[key];
  return e ? (e[S.lang] || e.en) : key;
}

/* ---------- state ---------- */
const S = {
  lang: localStorage.getItem('lang') || 'ar',
  screen: 'catalog',
  brandId: null,
  model: null,
  device: null,
  devices: [],
  found: [],
  scanning: false,
  manualIp: '',
  mac: '',
  pair: { state: 'idle', prompt: false, pin: false, error: '', step: 1 },
  remote: { connected: false, volume: null, muted: false, app: null, apps: [], loadingApps: false, powered: true },
  busy: false,
  menu: false,
  auto: false,
  autoSecs: 15,
  macSearch: '',
  q: '',
  openYears: {}
};

function el(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function brand(id) { return CATALOG.find(b => b.id === id); }
function devById(id) { return S.devices.find(d => d.id === id); }
function isRTL() { return S.lang === 'ar'; }
function L(obj) { return obj ? (obj[S.lang] || obj.en) : ''; }

/* Brand logos are bundled in assets/www/brands and read from the APK — never fetched at runtime.
   Each one falls back to the brand's short text if the file is missing or the image fails. */
const BRAND_LOGO = { lg: 1, samsung: 1, fresh: 1, toshiba: 1, hisense: 1, tcl: 1, sony: 1, xiaomi: 1, philips: 1 };

function brandLogo(b, size) {
  const id = b ? b.id : '';
  const mono = esc((b && b.mono) || 'TV');
  const alt = esc(b ? L(b.name) : 'TV');
  if (!BRAND_LOGO[id]) return `<span class="blogo-fb on">${mono}</span>`;
  return `<span class="blogowrap"><img class="blogo${size ? ' ' + size : ''} b-${esc(id)}" src="brands/${esc(id)}.svg" alt="${alt}" onerror="this.classList.add('miss')"><span class="blogo-fb">${mono}</span></span>`;
}

/* The build the app is running, read from the APK, so the header can never drift from it. */
function verChip() {
  return S.appVersionName ? `<span class="ver num dir-ltr">${esc(S.appVersionName)}</span>` : '';
}

function toast(msg, bad) {
  const n = el('toast');
  n.textContent = msg;
  n.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(n._t);
  n._t = setTimeout(() => { n.className = 'toast'; }, 2600);
}

function setLang(lang) {
  S.lang = lang;
  localStorage.setItem('lang', lang);
  document.body.dir = isRTL() ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  render();
}

/* ---------- shared chrome ---------- */
function langSwitch() {
  return `<div class="langsw">
    <button class="${isRTL() ? 'on' : ''}" data-act="lang" data-v="ar">AR</button>
    <button class="${isRTL() ? '' : 'on'}" data-act="lang" data-v="en">EN</button>
  </div>`;
}

function menuBtn() {
  return `<button class="iconbtn sq" data-act="openMenu" aria-label="${S.lang === 'ar' ? 'القائمة' : 'Menu'}">${ICONS.menu}</button>`;
}

/**
 * Every screen gets a way out at the start of its bar: back when it has somewhere to go back to,
 * the menu otherwise. No screen can leave him with nothing to press.
 */
function topBar(opts) {
  const back = opts.back ? `<button class="iconbtn sq" data-act="back" aria-label="${t('back')}"><span class="mir">${ICONS.back}</span></button>` : '';
  const menu = opts.nomenu ? '' : menuBtn();
  return `<div class="top">
    ${back || menu}
    <div class="grow">
      ${opts.eyebrow ? `<div class="eyebrow">${esc(opts.eyebrow)}</div>` : ''}
      <div class="titlerow"><div class="title">${esc(opts.title)}</div>${opts.ver ? verChip() : ''}</div>
      ${opts.sub ? `<div class="sub">${esc(opts.sub)}</div>` : ''}
    </div>
    ${opts.right || ''}${back ? menu : ''}
  </div>`;
}

/* ---------- catalog ---------- */
function renderCatalog() {
  const devs = S.devices;
  const ar = S.lang === 'ar';

  /* Saved TVs live under their own brand heading: LG with LG, Samsung with Samsung, and so on. */
  const groups = {};
  devs.forEach(d => { const k = d.brand || 'tv'; (groups[k] = groups[k] || []).push(d); });
  const order = CATALOG.map(b => b.id).filter(id => groups[id]);
  Object.keys(groups).forEach(k => { if (order.indexOf(k) < 0) order.push(k); });

  const tvRow = (d) => `<div class="tvrow">
    <button class="tvopen" data-act="openDev" data-id="${esc(d.id)}">
      <span class="tblogo">${brandLogo(brand(d.brand), 'tiny')}</span>
      <span class="dot ${(d.clientKey || d.token) ? 'paired' : ''}"></span>
      <span class="grow">
        <span class="dname">${esc(d.name || d.model)}</span>
        <span class="dmeta">${esc(d.model || '')} · <span class="dir-ltr">${esc(d.ip)}</span>${d.mac ? ` · <span class="dir-ltr num">${esc(d.mac)}</span>` : ''}</span>
      </span>
      ${(() => { const st = connOf(d); return st === 'on'
        ? `<span class="livechip">${ar ? 'متصل' : 'live'}</span>`
        : st === 'wait' ? `<span class="livechip wait">${ar ? 'بيتصل' : 'connecting'}</span>`
        : `<span class="livechip off">${ar ? 'مقفول' : 'off'}</span>`; })()}
    </button>
    <button class="tvedit" data-act="editDev" data-id="${esc(d.id)}" aria-label="${ar ? 'تعديل التلفزيون' : 'Edit this TV'}">${ICONS.pencil}</button>
  </div>`;

  const tvSections = order.map(k => {
    const b = brand(k);
    return `<div class="tvgroup">
      <div class="tvghead">
        <span class="tvgname">${esc(b ? L(b.name) : k)}</span>
        <span class="tvgcount num">${groups[k].length}</span>
      </div>
      ${groups[k].map(tvRow).join('')}
    </div>`;
  }).join('');

  const cards = CATALOG.map(b => {
    const n = b.years ? b.years.reduce((a, y) => a + y.models.length, 0) : b.series.reduce((a, s) => a + s.models.length, 0);
    return `<button class="brand" data-support="${b.support}" data-act="openBrand" data-id="${b.id}">
      <span class="cap">${b.support === 'full' ? t('full') : t('limited')}</span>
      <span class="blogoslot">${brandLogo(b, 'card')}</span>
      ${(b.mono || '').toUpperCase() === (L(b.name) || '').toUpperCase() ? '' : `<span class="bname">${esc(L(b.name))}</span>`}
      <span class="bmeta"><span class="num">${n}</span> ${t('models')} · <span class="dir-ltr">${esc(b.os)}</span></span>
    </button>`;
  }).join('');

  return `<div class="screen">
    ${topBar({ eyebrow: t('appSub'), title: t('app'), sub: S.appVersionName, right: `<button class="iconbtn sq" data-act="quickScan" aria-label="${ar ? 'ضيف تلفزيون' : 'Add a TV'}">${ICONS.plus}</button>${langSwitch()}` })}
    <div class="scroll">
      <div class="quickrow">
        <button class="btn accent" data-act="quickScan">${ICONS.wifi}<span>${ar ? 'دوّر على تلفزيونك على الشبكة' : 'Find your TV on the network'}</span></button>
      </div>
      <div class="section-label"><h2>${t('mydev')}</h2><span class="count num">${devs.length}</span></div>
      ${devs.length ? tvSections : `<div class="emptycard">${ICONS.tv}<span>${t('noDevices')}</span></div>`}
      ${devs.length ? `<div class="sectionnote">${ar ? 'دوس على القلم جنب أي تلفزيون عشان تغيّر اسمه أو إعداداته.' : 'Tap the pencil next to a TV to change its name or settings.'}</div>` : ''}
      <div class="section-label"><h2>${ar ? 'ضيف تلفزيون' : 'Add a TV'}</h2><span class="count">${CATALOG.length}</span></div>
      <div class="brandgrid">${cards}</div>
      <div class="footnote">${t('foot')}</div>
    </div>
    ${S.confirmSwitch ? switchSheet() : ''}
  </div>`;
}

/* ---------- brand page ---------- */
function renderBrand() {
  const b = brand(S.brandId);
  if (!b) { S.screen = 'catalog'; return renderCatalog(); }
  const series = b.series.map(s => `
    <h3>${esc(L(s.name))}</h3>
    ${s.models.map(m => `<button class="model" data-act="pickModel" data-id="${m.id}">
      <span class="mname">${esc(m.name)}</span>
      <span class="mmeta num dir-ltr">${esc(m.sizes)} in · ${m.year}</span>
      <span class="chev">${ICONS.chev}</span>
    </button>`).join('')}
  `).join('');

  return `<div class="screen">
    ${topBar({ back: true, eyebrow: t('brands'), title: L(b.name), right: langSwitch() })}
    <div class="scroll">
      <div class="brandhero">
        <div class="big">${esc(b.mono)}</div>
        <div class="os">
          <span class="chip ${b.support === 'full' ? 'acc' : 'warn'}">${b.support === 'full' ? t('full') : t('limited')}</span>
          <span class="chip dir-ltr">${esc(b.os)}</span>
        </div>
        <div class="line">${esc(L(b.line))}</div>
      </div>
      <div class="series">${series}</div>
      <div class="footnote">${b.support === 'full' ? t('protoFull') : t('protoLimit')}</div>
    </div>
  </div>`;
}
