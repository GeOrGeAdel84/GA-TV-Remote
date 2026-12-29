/* ---------- remote ---------- */
function appTitle(id) {
  if (!id) return '';
  const a = (S.remote.apps || []).find(x => x.id === id);
  if (a && a.title) return a.title;
  return String(id).replace(/^com\./, '').replace(/\.(leanback\.v\d|tv\.android|app|webos\.app)$/,'').split('.').pop();
}

function fmtElapsed(sec) {
  if (!sec || sec < 5) return '—';
  const m = Math.floor(sec / 60);
  if (m < 1) return '<1m';
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  return h + 'h ' + (m % 60) + 'm';
}

/**
 * The tile is the TV's own icon, downloaded from the TV by the native side and handed over as a
 * data URI. Until that icon arrives, or when the TV serves none for an app, the tile holds a plain
 * neutral app glyph: no letter, no text. Nothing here draws a logo of its own.
 */
const APP_GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" '
  + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<rect x="3.4" y="3.4" width="7.2" height="7.2" rx="2.2"/><rect x="13.4" y="3.4" width="7.2" height="7.2" rx="2.2"/>'
  + '<rect x="3.4" y="13.4" width="7.2" height="7.2" rx="2.2"/><rect x="13.4" y="13.4" width="7.2" height="7.2" rx="2.2"/>'
  + '</svg>';

function appTile(a) {
  /* no icon yet: a dashed placeholder with the app's own initial, so the row never shows a blank box */
  const letter = String(a.title || '?').trim().charAt(0).toUpperCase();
  const inner = a.icon ? `<img src="${a.icon}" alt="">` : `<span class="ph">${APP_GLYPH}<span class="phletter">${esc(letter)}</span></span>`;
  return `<button class="app${a.icon ? '' : ' noicon'}" data-act="launch" data-app="${esc(a.id)}">
    <span class="tile">${inner}</span>
    <span class="aname">${esc(a.title || '')}</span>
  </button>`;
}

/** True while any app in the row is still waiting for its icon. */
function missingIcons(r) {
  return !!(r && (r.apps || []).some(a => !a.icon));
}

/**
 * What is playing. When the TV is not connected the card says so in words instead of showing an
 * empty app name and a dash, so it is never a mystery box.
 */
function nowCard(d, r) {
  const ar = S.lang === 'ar';
  if (!r.connected) {
    return `<div class="nowcard off">
      <div class="ngrow">
        <div class="nlabel">${t('nowTitle')}</div>
        <div class="nmedia">${ar ? 'هيبان هنا اللي شغال على التلفزيون أول ما يتصل.' : 'What is playing on the TV shows here once it connects.'}</div>
      </div>
    </div>`;
  }
  const app = appTitle(r.nowApp || r.app);
  const media = r.nowMedia || '';
  const secs = r.nowElapsed || 0;
  return `<div class="nowcard">
    <div class="ngrow">
      <div class="nlabel" id="nowlabel">${t('nowTitle')}</div>
      <div class="napp" id="nowapp">${esc(app || (ar ? 'التلفزيون' : 'TV'))}</div>
      <div class="nmedia" id="nowmedia">${esc(media || (ar ? 'مفيش حاجة مفتوحة' : 'Nothing open'))}</div>
    </div>
    <div class="ntime${secs > 4 ? '' : ' idle'}" id="nowtime" style="${secs > 4 ? '' : 'display:none'}">${secs > 4 ? fmtElapsed(secs) : ''}</div>
  </div>`;
}

function dpadStage(r) {
  const volPct = r.volume == null ? 0 : Math.max(0, Math.min(100, r.volume));
  return `<div class="padarea">
    <div class="rail">
      <span class="lbl">${t('vol')}</span>
      <div class="rock">
        <button data-act="key" data-k="volup">${ICONS.plus}</button>
        <button data-act="key" data-k="voldown">${ICONS.minus}</button>
      </div>
      <span class="lbl num" id="volnum">${r.volume == null ? '—' : volPct}</span>
    </div>
    <div class="dpad">
      <div class="ring"></div><div class="ring2"></div>
      <button class="up" data-act="key" data-k="up">${ICONS.up}</button>
      <button class="down" data-act="key" data-k="down">${ICONS.down}</button>
      <button class="left" data-act="key" data-k="left">${ICONS.left}</button>
      <button class="right" data-act="key" data-k="right">${ICONS.right}</button>
      <button class="ok" data-act="key" data-k="ok">OK</button>
    </div>
    <div class="rail">
      <span class="lbl">${t('ch')}</span>
      <div class="rock">
        <button data-act="key" data-k="chup">${ICONS.chup}</button>
        <button data-act="key" data-k="chdown">${ICONS.chdown}</button>
      </div>
    </div>
  </div>`;
}

function touchStage() {
  return `<div class="airwrap">
    <div class="surface" id="surface">
      <div class="ptr" id="ptr"></div>
      <div class="sicon">${ICONS.pointer}<div class="stext">${S.lang === 'ar' ? 'اسحب هنا' : 'Drag here'}</div></div>
    </div>
    <div class="clickbar">
      <button class="wide" data-act="pclick">${S.lang === 'ar' ? 'دوس' : 'Click'}</button>
      <button data-act="key" data-k="back">${ICONS.back}</button>
      <button data-act="key" data-k="home">${ICONS.home}</button>
    </div>
  </div>`;
}

function airNote() {
  const s = S.airSensor;
  if (!s || s === 'gyro') return '';
  const ar = S.lang === 'ar';
  const txt = s === 'tilt'
    ? (ar ? 'الموبايل ده مفيش فيه جيروسكوب — المؤشر بيتحرك مع ميل الموبايل' : 'No gyroscope on this phone — the pointer follows how you tilt it')
    : (ar ? 'المؤشر بيتحرك من حساس الاتجاه' : 'Pointer driven by the orientation sensor');
  return `<div class="airnote">${esc(txt)}</div>`;
}

function airStage() {
  const s = S.sens || 2;
  return `<div class="airwrap">
    <div class="surface" id="surface">
      <div class="ptr" id="ptr"></div>
      <div class="live" id="airlive">${S.airOn ? (S.lang === 'ar' ? 'شغال' : 'ACTIVE') : ''}</div>
      <div class="sicon">${ICONS.gyro}<div class="stext">${S.lang === 'ar' ? 'حرّك الموبايل' : 'Tilt the phone'}</div></div>
    </div>
    <div class="sens">
      <button class="${s === 1 ? 'on' : ''}" data-act="sens" data-v="1">${S.lang === 'ar' ? 'بطيء' : 'Slow'}</button>
      <button class="${s === 2 ? 'on' : ''}" data-act="sens" data-v="2">${S.lang === 'ar' ? 'وسط' : 'Medium'}</button>
      <button class="${s === 3 ? 'on' : ''}" data-act="sens" data-v="3">${S.lang === 'ar' ? 'سريع' : 'Fast'}</button>
    </div>
    <div class="clickbar">
      <button class="wide" data-act="pclick">${S.lang === 'ar' ? 'دوس' : 'Click'}</button>
      <button data-act="key" data-k="back">${ICONS.back}</button>
      <button data-act="key" data-k="home">${ICONS.home}</button>
    </div>
  </div>`;
}

function renderRemote() {
  const d = S.device;
  if (!d) { S.screen = 'catalog'; return renderCatalog(); }
  const b = brand(d.brand) || { mono: 'TV', name: { en: 'TV', ar: 'تلفزيون' }, support: 'full' };
  const r = S.remote;
  const live = r.connected;
  if (b.support !== 'full') return renderLimitedRemote(d, b);

  const apps = r.apps.length
    ? r.apps.map(appTile).join('')
    : `<div class="appempty">${esc(live
        ? (S.lang === 'ar' ? 'التلفزيون مردّش بأي تطبيقات. جرّب «اتصل تاني».' : 'The TV returned no apps. Try Reconnect.')
        : t('noAppsBody'))}</div>`;

  const mode = S.mode || 'dpad';
  const stage = mode === 'touch' ? touchStage() : mode === 'air' ? airStage() : dpadStage(r);
  const hint = mode === 'touch' ? t('hintTouch') : mode === 'air' ? t('hintAir') : t('hintDpad');
  const state = live ? t('online') : (r.connecting ? t('connecting') : t('offline'));

  return `<div class="screen"><div class="remote">
    <div class="rhead">
      <div class="bchip">${brandLogo(b, 'chip')}</div>
      <div class="who">
        <div class="dname">${esc(S.appName || t('app'))}</div>
        ${verChip() ? `<div class="verline">${verChip()}</div>` : ''}
        <div class="dstat ${live ? 'live' : (r.connecting ? 'wait' : 'off')}"><span class="dot"></span>${esc(d.name || d.model)} · ${state}</div>
      </div>
      <button class="iconbtn sq menubtn" data-act="openMenu" aria-label="${S.lang === 'ar' ? 'القائمة' : 'Menu'}">${ICONS.menu}</button>
      <button class="power ${live ? 'on' : ''}" data-act="${live ? 'powerOff' : 'wakeDev'}" aria-label="${t('poweroff')}">${ICONS.power}</button>
    </div>

    ${live || r.connecting ? '' : `<div class="banner"><span>${t('offline')}<span class="retryin" id="retryin"></span>${probeLine() ? `<span class="probeline">${probeLine()}</span>` : ''}${S.lastError ? `<span class="probeline">${esc(S.lastError)}</span>` : ''}</span><button data-act="reconnect">${t('retryConn')}</button></div>`}

    <div class="rlabel"><span>${t('appsTitle')}</span>${missingIcons(r) ? `<button class="minibtn" data-act="reloadIcons">${S.lang === 'ar' ? 'حمّل الأيقونات الناقصة' : 'Load missing icons'}</button>` : ''}</div>
    <div class="apps">${apps}</div>

    ${nowCard(d, r)}

    <div class="modes">
      <button class="${mode === 'dpad' ? 'on' : ''}" data-act="setMode" data-v="dpad">${ICONS.dpad}<span>${t('modeDpad')}</span></button>
      <button class="${mode === 'touch' ? 'on' : ''}" data-act="setMode" data-v="touch">${ICONS.pointer}<span>${t('modeTouch')}</span></button>
      <button class="${mode === 'air' ? 'on' : ''}" data-act="setMode" data-v="air">${ICONS.gyro}<span>${t('modeAir')}</span></button>
    </div>
    <div class="modehint">${hint}</div>
    ${mode === 'air' ? airNote() : ''}

    <div class="stage">${stage}</div>

    <div class="keys">
      <button data-act="key" data-k="back"><span class="mir">${ICONS.back}</span><span>${t('back')}</span></button>
      <button data-act="key" data-k="home">${ICONS.home}<span>${t('home')}</span></button>
      <button data-act="key" data-k="menu">${ICONS.menu}<span>${t('menu')}</span></button>
      <button id="mutekey" class="${r.muted ? 'on' : ''}" data-act="key" data-k="mute">${ICONS.mute}<span>${t('mute')}</span></button>
      <button data-act="key" data-k="exit" class="warnkey">${ICONS.source}<span>${t('src')}</span></button>
    </div>

    <div class="mediabar">
      <button data-act="key" data-k="rewind">${ICONS.rewind}<span>${t('kRew')}</span></button>
      <button id="playkey" class="${r.playing ? 'on' : ''}" data-act="key" data-k="play">${ICONS.play}<span>${t('kPlay')}</span></button>
      <button data-act="key" data-k="pause">${ICONS.pause}<span>${t('kPause')}</span></button>
      <button data-act="key" data-k="ff">${ICONS.ff}<span>${t('kFF')}</span></button>
      <button data-act="key" data-k="info">${ICONS.info}<span>${t('kInfo')}</span></button>
    </div>
  </div></div>`;
}

/** One control for the two screens that no longer sit on the remote itself. */
function menuSheet() {
  const ar = S.lang === 'ar';
  const live = S.remote.connected && S.device;
  return `<div class="sheetwrap" data-act="closeMenu">
    <div class="sheet" data-act="sheet">
      ${live ? `<div class="sheetinfo">${ar ? 'متصل بـ' : 'Connected to'} <b>${esc(S.device.name || S.device.model || '')}</b></div>` : ''}
      ${live ? `<button class="sheetrow danger" data-act="disconnect">${ICONS.power}<span>${ar ? 'قطع الاتصال' : 'Disconnect'}</span></button>` : ''}
      <button class="sheetrow" data-act="menuDevices">${ICONS.tv}<span>${ar ? 'أجهزتي' : 'My devices'}</span></button>
      <button class="sheetrow" data-act="menuSettings">${ICONS.gear}<span>${ar ? 'إعدادات' : 'Settings'}</span></button>
      <button class="sheetrow" data-act="menuLog">${ICONS.info}<span>${ar ? 'سجل التشخيص' : 'Diagnostic log'}</span></button>
      <button class="sheetrow" data-act="menuClearLog">${ICONS.trash}<span>${ar ? 'امسح السجل وابدأ من جديد' : 'Clear log and start clean'}</span></button>
      <button class="sheetrow cancel" data-act="closeMenu">${ar ? 'إغلاق' : 'Close'}</button>
    </div>
  </div>`;
}

function renderLimitedRemote(d, b) {
  return `<div class="screen">
    ${topBar({ back: true, eyebrow: esc(L(b.name)), title: d.name || d.model, right: `<button class="iconbtn sq" data-act="openSettings" aria-label="${S.lang === 'ar' ? 'إعدادات التلفزيون' : 'TV settings'}">${ICONS.gear}</button>${langSwitch()}` })}
    <div class="scroll"><div class="body">
      <div class="hint warn" style="margin-bottom:18px">${t('powerOnly')}</div>
      <p class="lead">${t('powerOnlyBody')}</p>
      <div style="height:22px"></div>
      <button class="btn accent" data-act="wakeDev">${ICONS.power}<span>${t('wake')}</span></button>
      <div style="height:24px"></div>
      <div class="kv"><span>${t('mac')}</span><span class="dir-ltr">${esc(d.mac || '—')}</span></div>
      <div class="kv"><span>IP</span><span class="dir-ltr">${esc(d.ip)}</span></div>
      <div style="height:22px"></div>
      <button class="btn ghost" data-act="forgetDev">${t('forget')}</button>
    </div></div>
  </div>`;
}
