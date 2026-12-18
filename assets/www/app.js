/* ---------- bridge (native app or browser mock) ---------- */
const Bridge = {
  call(method, payload) {
    payload = payload || {};
    if (window.__android && window.__android.call) {
      try { return window.__android.call(method, JSON.stringify(payload)); }
      catch (e) { return ''; }
    }
    return Mock.call(method, payload);
  }
};

/* Mock: only used when the page is opened outside the app (design preview / screenshots). */
const Mock = {
  /* Preview only: no icon bytes, so the row shows the same placeholder a TV with no icon shows.
     In the app the icons are the TV's own, fetched from the TV. */
  apps: [
    { id: 'youtube.leanback.v4', title: 'YouTube' },
    { id: 'netflix', title: 'Netflix' },
    { id: 'com.shahid.app', title: 'Shahid' },
    { id: 'com.watcheit', title: 'Watch It' },
    { id: 'com.amazon.amazonvideo.livingroom', title: 'Prime Video' },
    { id: 'com.spotify.tv.android', title: 'Spotify' },
    { id: 'com.webos.app.browser', title: 'Browser' }
  ],
  call(method, p) {
    const emit = (o) => setTimeout(() => window.onNative(JSON.stringify(o)), 60);
    if (method === 'devices') return JSON.stringify(Mock.saved || []);
    if (method === 'saveDevice') { Mock.saved = (Mock.saved || []).filter(d => d.id !== p.device.id).concat([p.device]); return 'ok'; }
    if (method === 'deleteDevice') { Mock.saved = (Mock.saved || []).filter(d => d.id !== p.id); return 'ok'; }
    if (method === 'scan') {
      emit({ t: 'found', device: { ip: '192.168.1.42', name: 'LG webOS TV', model: '', mono: 'LG', brand: 'lg' } });
      setTimeout(() => window.onNative(JSON.stringify({ t: 'foundInfo', ip: '192.168.1.42', name: 'LG OLED C5 55', model: 'OLED55C5PUA', serial: '312MAYJ8K552', version: '03.30.40', os: 'webOS 24', mac: 'a4:5e:60:1c:2b:3d', extra: '' })), 320);
      emit({ t: 'found', device: { ip: '192.168.1.51', name: 'Samsung TV', model: '', mono: 'SS', brand: 'samsung' } });
      setTimeout(() => window.onNative(JSON.stringify({ t: 'foundInfo', ip: '192.168.1.51', name: 'Samsung QN90F 55', model: 'QE55QN90FATXXU', serial: '0B4R3C1K900123', version: 'Tizen 9.0', os: 'Tizen', mac: '9c:8c:6e:41:22:07', extra: 'on' })), 520);
      setTimeout(() => window.onNative(JSON.stringify({ t: 'scanDone' })), 900);
      return 'ok';
    }
    if (method === 'pair') {
      Mock.lastDevice = p.device || null;
      emit({ t: 'pairPin' });
      return 'ok';
    }
    if (method === 'submitPin') {
      const d = Mock.lastDevice || {};
      const dev = Object.assign({}, d, { clientKey: 'stub-key', mac: 'a4:5e:60:1c:2b:3d', name: 'LG OLED C5 55', model: 'OLED55C5PUA' });
      setTimeout(() => window.onNative(JSON.stringify({ t: 'paired', device: dev })), 650);
      return 'ok';
    }
    if (method === 'connect') {
      setTimeout(() => window.onNative(JSON.stringify({ t: 'connected' })), 120);
      setTimeout(() => window.onNative(JSON.stringify({ t: 'apps', list: Mock.apps.map(a => ({ id: a.id, title: a.title, icon: '' })) })), 300);
      setTimeout(() => window.onNative(JSON.stringify({ t: 'volume', volume: 24, muted: false })), 400);
      setTimeout(() => window.onNative(JSON.stringify({ t: 'now', app: 'youtube.leanback.v4', media: 'Bassem Youssef — El Bernameg', elapsed: 1320 })), 600);
      return 'ok';
    }
    if (method === 'appName') return 'GA TV Remote';
    if (method === 'phoneModel') return 'samsung SM-G991B';
    if (method === 'clearLog') { Mock.log = ['19:04:06  log cleared']; return 'ok'; }
    if (method === 'log' && Mock.log) return JSON.stringify(Mock.log);
    if (method === 'log') return JSON.stringify([
      '18:41:02  open device Living room TV at 192.168.0.40 (webos, port auto)',
      '18:41:02  connect wss://192.168.0.40:3001',
      '18:41:07  failed wss://192.168.0.40:3001 :: no answer to register within 5s',
      '18:41:07  connect ws://192.168.0.40:3000',
      '18:41:12  failed ws://192.168.0.40:3000 :: No route to host',
      '18:41:12  connect failed :: No route to host',
      '18:41:12  rescan after failure',
      '18:41:15  rescan found LG webOS TV - 49LH602V - 192.168.0.11',
      '18:41:15  rescan found LG webOS TV - 43LF6500 - 192.168.0.40',
      '18:41:26  open device Bedroom TV at 192.168.0.40 (webos, port 3005 set by hand)',
      '18:41:26  connect wss://192.168.0.40:3005 (set by hand)',
      '18:41:27  failed wss://192.168.0.40:3005 :: Connection refused',
      '18:41:27  connect ws://192.168.0.40:3005 (set by hand)',
      '18:41:29  registered on ws://192.168.0.40:3005'
    ]);
    if (method === 'build') return '1.0.6|21';
    if (method === 'version') return '1.0.6';
    if (method === 'airStart') { setTimeout(() => window.onNative(JSON.stringify({ t: 'airMode', sensor: 'gyro' })), 80); return 'ok'; }
    if (method === 'forgetKey') { Mock.saved = (Mock.saved || []).map(d => { const c = Object.assign({}, d); delete c.clientKey; delete c.token; return c; }); return 'ok'; }
    if (method === 'key') return 'ok';
    if (method === 'wake' || method === 'powerOff') return 'ok';
    return 'ok';
  }
};

S.mode = S.mode || 'dpad';
S.sens = S.sens || 2;
S.airOn = false;
S.remote.nowApp = '';
S.remote.nowMedia = '';
S.remote.nowElapsed = 0;

/* ---------- navigation ---------- */
function go(screen) { S.screen = screen; S.menu = false; clearReconnect(); render(); }

/**
 * One rule everywhere: back leads to the main screen, never into a dead end. Settings and the log
 * return to the remote only when that is where he opened them from and a TV is still there.
 */
function back() {
  if (S.menu) { S.menu = false; render(); return; }
  if (S.screen === 'name') { if (S.device) { go('remote'); afterOpen(); } else go('catalog'); return; }
  if (S.screen === 'settings') {
    const to = S.settingsFrom === 'remote' && S.device ? 'remote' : 'catalog';
    S.settingsFrom = null;
    go(to);
    return;
  }
  if (S.screen === 'log') {
    const to = S.logFrom === 'remote' && S.device ? 'remote' : 'catalog';
    S.logFrom = null;
    go(to);
    return;
  }
  if (S.screen === 'remote') {
    if (S.airOn) { S.airOn = false; Bridge.call('airStop', {}); }
    go('catalog');
  }
  else if (S.screen === 'brand' || S.screen === 'connect' || S.screen === 'scan' || S.screen === 'pair') {
    S.brandId = null;
    go('catalog');
  }
  else { go('catalog'); }
}

/* ---------- native events ---------- */
window.onNative = function (raw) {
  let e; try { e = JSON.parse(raw); } catch (err) { return; }
  switch (e.t) {
    case 'found': {
      const moved = adoptAddress(e.device);
      if (moved) {
        if (S.screen === 'catalog' || S.screen === 'scan') render();
        toast(S.lang === 'ar' ? 'التلفزيون لقيناه على عنوان جديد واتحدّث لوحده' : 'Found the TV on a new address and updated it');
      }
      if (!S.found.some(d => d.ip === e.device.ip)) S.found.push(e.device);
      if (S.screen === 'scan' || S.screen === 'log') render();
      break;
    }
    case 'scanDone': S.scanning = false; if (S.screen === 'scan') render(); break;
    case 'foundInfo': {
      const d = S.found.find(x => x.ip === e.ip);
      if (d) {
        if (e.model) d.model = e.model;
        if (e.serial) d.serial = e.serial;
        if (e.version) d.version = e.version;
        if (e.os) d.os = e.os;
        if (e.mac) d.mac = e.mac;
        if (e.name && e.name.length > (d.name || '').length) d.name = e.name;
        if (S.screen === 'scan') render();
      }
      break;
    }
    case 'pt': ptMove((e.dx || 0) * 0.5, (e.dy || 0) * 0.5); break;
    case 'pairPrompt': S.pair.prompt = true; S.pair.step = 2; if (S.screen === 'pair') render(); break;
    case 'pairPin': S.pair.pin = true; S.pair.prompt = true; S.pair.step = 2; if (S.screen === 'pair') render(); break;
    case 'paired': {
      S.pair.step = 3; S.pair.state = 'done';
      const d = e.device;
      S.devices = S.devices.filter(x => x.id !== d.id).concat([d]);
      Bridge.call('saveDevice', { device: d });
      try { localStorage.setItem('lastDevice', d.id); } catch (e) { }
      S.device = d;
      setTimeout(() => {
        if (S.screen !== 'pair') return;
        if (!d.named) { go('name'); return; }
        go('remote'); afterOpen();
      }, 620);
      break;
    }
    case 'pairError': {
      const ft = failTexts(e.kind || '');
      S.pair.state = 'error';
      S.pair.error = ft.full;
      S.pair.pickBrand = ft.pickBrand || '';
      S.pair.steps = ft.steps !== false;
      S.pair.detail = '';          /* the exception belongs in the log, never on this screen */
      if (S.screen === 'pair') render();
      else if (S.screen === 'remote') { S.remote.connected = false; render(); toast(ft.short || t('pairFail'), true); }
      break;
    }
    case 'netScan': {
      S.net = {
        running: !!e.running,
        done: e.done || 0,
        total: e.total || 254,
        hosts: e.hosts || [],
        reason: e.reason || '',
        prefix: (S.net && S.net.prefix) || ''
      };
      S.scanning = false;
      if (S.screen === 'scan') render();
      break;
    }
    case 'macFound': {
      const known = deviceByMac(e.mac);
      if (known) {
        const changed = known.ip !== e.ip;
        known.ip = e.ip || known.ip;
        if (!known.mac) known.mac = e.mac;
        if (!known.model && e.model) known.model = e.model;
        Bridge.call('saveDevice', { device: known });
        S.device = known;
        S.brandId = known.brand;
        S.macSearch = '';
        go('remote');
        afterOpen();
        toast(changed
          ? (S.lang === 'ar' ? 'لقيناه على عنوان جديد واتحدّث لوحده' : 'Found on a new address and updated quietly')
          : (S.lang === 'ar' ? 'لقيناه — بنتصل' : 'Found it — connecting'));
      } else if (e.ip) {
        /* never seen before: take it as a new TV and pair */
        startPairManual(e.ip, 0, '');
      }
      break;
    }
    case 'macNotFound': {
      toast(S.lang === 'ar'
        ? 'مفيش تلفزيون بالماك ده على الشبكة دلوقتي'
        : 'No TV with that MAC answered on the network', true);
      break;
    }
    case 'portScan': {
      S.ps = Object.assign({}, S.ps || {}, {
        host: e.host || (S.ps && S.ps.host) || '',
        done: e.done || 0,
        total: e.total || 0,
        open: e.open || [],
        running: !!e.running,
        reason: e.reason || ''
      });
      if (S.screen === 'portscan') render();
      break;
    }
    case 'probe': {
      if (e.id && S.device && e.id !== S.device.id) break;
      const k = e.phase === 'failed' ? String(e.detail || '').split('|')[0] : '';
      const sum = e.phase === 'failed' ? String(e.detail || '').split('|').slice(1).join('|') : '';
      S.probe = { label: e.label || '', scheme: e.scheme || '', attempt: e.attempt || 0, phase: e.phase || '', kind: k, summary: sum };
      if (S.screen === 'pair' || S.screen === 'remote') render();
      break;
    }
    case 'connected': {
      const active = !e.id || (S.device && e.id === S.device.id);
      setConn(e.id, 'on');
      if (active) {
        S.remote.connected = true; S.remote.connecting = false; S.remote.powered = true;
        S.probe = null; S.lastError = '';
        clearReconnect();
        S.userDisconnected = false;
      }
      if (S.screen === 'remote' || S.screen === 'catalog' || S.screen === 'scan') render();
      break;
    }
    case 'connectError': {
      const active = !e.id || (S.device && e.id === S.device.id);
      setConn(e.id, 'off');
      if (active) {
        S.remote.connecting = false;
        S.remote.connected = false;
        S.lastError = probeFailText(e.message || '');
        if (S.screen === 'remote') { render(); toast(S.lastError || t('pairFail'), true); }
        scheduleReconnect();
      } else {
        scheduleReconnectFor(e.id);
      }
      break;
    }
    case 'disconnected':
      setConn(e.id, 'off');
      if (e.id && S.device && e.id !== S.device.id) { scheduleReconnectFor(e.id); if (S.screen === 'catalog' || S.screen === 'scan') render(); break; }
      S.remote.connected = false;
      if (S.screen === 'pair' && S.pair.state !== 'error') {
        /* the code on the TV is gone with the socket: say the connection dropped, do not re-register */
        S.pair.state = 'error';
        S.pair.error = S.lang === 'ar' ? 'الاتصال قفل والتلفزيون كان مستني الرقم' : 'The connection dropped while the TV was waiting for the code';
        S.pair.detail = 'socket closed';
        render();
        break;
      }
      if (S.ignoreNextDisconnect) { S.ignoreNextDisconnect = false; if (S.screen === 'remote') render(); break; }
      if (S.screen === 'remote') render();
      scheduleReconnect();
      break;
    /* A request this TV does not implement. The session is fine: say it once, quietly, and go on. */
    case 'warn': {
      const key = e.uri || e.message || 'warn';
      S.warned = S.warned || {};
      if (S.warned[key]) break;
      S.warned[key] = 1;
      const short = String(e.uri || e.message || '').replace(/^ssap:\/\//, '');
      if (short) toast((S.lang === 'ar' ? 'التلفزيون مش بيدعم: ' : 'Not supported by this TV: ') + short);
      break;
    }
    case 'apps':
      if (e.id && S.device && e.id !== S.device.id) break;   /* another TV's apps stay out of this one */
      S.remote.apps = e.list || []; S.remote.loadingApps = false;
      if (S.screen === 'remote') render();
      break;
    case 'appsIcon': {
      const a = (S.remote.apps || []).find(x => x.id === e.id);
      if (a) a.icon = e.icon || '';
      if (e.icon && S.screen === 'remote') patchTile(e.id, e.icon);
      /* once nothing is missing, the "load missing icons" button has nothing left to do */
      if (S.screen === 'remote' && !missingIcons(S.remote)) {
        const btn = document.querySelector('[data-act="reloadIcons"]');
        if (btn) btn.remove();
      }
      break;
    }
    case 'now': {
      if (e.id && S.device && e.id !== S.device.id) break;
      S.remote.nowApp = e.app || '';
      S.remote.nowMedia = e.media || '';
      S.remote.nowElapsed = e.elapsed || 0;
      updateNow();
      break;
    }
    case 'airMode': S.airSensor = e.sensor || ''; if (S.screen === 'remote' && S.mode === 'air') render(); break;
    case 'noGyro':
      if (S.screen === 'remote') { toast(S.lang === 'ar' ? 'الموبايل ده مفيش فيه جيروسكوب — استخدم التاتش' : 'No gyroscope on this phone — use the touchpad', true); setMode('touch'); }
      break;
    case 'app': {
      if (e.id && S.device && e.id !== S.device.id) break;
      S.remote.app = e.app || null;
      const a = (S.remote.apps || []).find(x => x.id === e.app);
      const n = document.querySelector('.readout .appname');
      if (n) n.textContent = a ? a.title : (e.app || '');
      break;
    }
    case 'volume':
      if (e.id && S.device && e.id !== S.device.id) break;
      S.remote.volume = e.volume; S.remote.muted = !!e.muted;
      if (S.screen === 'remote') patchVolume();   /* in place: a re-render here flickered the whole screen */
      break;
    case 'power':
      S.remote.powered = !!e.on;
      if (!e.on) S.remote.connected = false;
      if (S.screen === 'remote') render();
      break;
    case 'toast': toast(e.message || '', !!e.bad); break;
    /* the native log line, appended where it stands so the screen never re-renders under it */
    case 'log': {
      S.logLines = S.logLines || [];
      S.logLines.push(e.line || '');
      if (S.logLines.length > 400) S.logLines.shift();
      const box = document.getElementById('logbox');
      if (box && S.screen === 'log') { box.textContent = S.logLines.join('\n'); box.scrollTop = box.scrollHeight; }
      break;
    }
  }
};

/** Every saved TV keeps its own connection state: on, wait, off. */
function setConn(id, state) {
  if (!id) return;
  S.conn = S.conn || {};
  S.conn[id] = state;
}

function connOf(d) {
  if (!d) return 'off';
  if (S.device && d.id === S.device.id && S.remote.connected) return 'on';
  return (S.conn && S.conn[d.id]) || 'off';
}

/**
 * Retry only after a drop the user did not ask for, and only when the setting is on. A disconnect
 * he performed himself sets userDisconnected and is never retried.
 */
function scheduleReconnect() {
  clearReconnect();
  if (!S.auto || !(S.autoSecs > 0) || S.userDisconnected || !S.device) return;
  if (S.screen !== 'remote') return;
  S.retryAt = Date.now() + S.autoSecs * 1000;
  S.retryTimer = setInterval(tickReconnect, 1000);
  tickReconnect();
}

function tickReconnect() {
  if (!S.retryAt) return;
  const left = Math.max(0, Math.ceil((S.retryAt - Date.now()) / 1000));
  const n = document.getElementById('retryin');
  if (n) {
    n.textContent = left > 0
      ? (S.lang === 'ar' ? `هيحاول تاني بعد ${left} ثانية` : `Retrying in ${left}s`)
      : (S.lang === 'ar' ? 'بيحاول…' : 'Retrying…');
  }
  if (left <= 0) {
    clearReconnect();
    if (S.screen === 'remote' && S.device) afterOpen();
  }
}

/** One retry timer per TV: a background set that dropped comes back without touching the others. */
function scheduleReconnectFor(id) {
  if (!id || !S.auto || !(S.autoSecs > 0)) return;
  if (!S.devices.some(d => d.id === id)) return;
  S.retryTimers = S.retryTimers || {};
  if (S.retryTimers[id]) return;
  setConn(id, 'wait');
  S.retryTimers[id] = setTimeout(() => {
    delete S.retryTimers[id];
    if (!S.auto || !(S.autoSecs > 0)) return;
    Bridge.call('connect', { id: id });
  }, S.autoSecs * 1000);
}

function clearReconnect() {
  if (S.retryTimer) { clearInterval(S.retryTimer); S.retryTimer = null; }
  S.retryAt = 0;
}

function openDevice(d) {
  S.device = d; S.brandId = d.brand; S.fromScan = false;
  S.userDisconnected = false;
  clearReconnect();
  try { localStorage.setItem('lastDevice', d.id); } catch (e) { }
  go('remote');
  /* the other TVs stay connected: switching is just choosing which one gets the commands */
  const state = connOf(d);
  S.remote = { connected: state === 'on', connecting: state !== 'on', volume: null, muted: false, app: null, apps: [], loadingApps: true, powered: true };
  render();
  if (state !== 'on') afterOpen();
}

/** Two taps: the first picks the other TV, this sheet is the confirmation. */
function switchSheet() {
  const ar = S.lang === 'ar';
  const to = devById(S.confirmSwitch);
  const from = S.device;
  const nm = x => esc(x ? (x.name || x.model || '') : '');
  return `<div class="sheetwrap" data-act="closeSwitch">
    <div class="sheet" data-act="sheet">
      <div class="sheetinfo">${ar ? 'التبديل من' : 'Switch from'} <b>${nm(from)}</b> ${ar ? 'إلى' : 'to'} <b>${nm(to)}</b></div>
      <button class="sheetrow" data-act="switchNow">${ar ? 'بدّل على التلفزيون ده' : 'Switch to this TV'}</button>
      <button class="sheetrow cancel" data-act="closeSwitch">${ar ? 'إلغاء' : 'Cancel'}</button>
    </div>
  </div>`;
}

/**
 * A set that opens the socket and then says nothing is a different fault from one that refuses the
 * connection. The screen says which happened instead of one vague failure.
 */
function failTexts(kind) {
  const ar = S.lang === 'ar';
  const k = kind || (S.probe && S.probe.kind) || '';
  const dev = S.device || {};
  const known = (S.found || []).find(x => x.ip && x.ip === dev.ip);
  const otherId = known && known.brand && known.brand !== dev.brand ? known.brand : '';
  const ob = otherId ? brand(otherId) : null;
  const obName = ob ? L(ob.name) : '';

  /* nothing at that address at all */
  if (k === 'noroute') return {
    short: ar ? 'مفيش جهاز على العنوان ده.' : 'No device at that address.',
    steps: false,
    full: ar
      ? 'مفيش جهاز على العنوان ده في الشبكة. اتأكد إن التلفزيون شغال ومتوصّل بنفس الواي فاي، وبعدين اكتب العنوان اللي بيظهر في إعدادات الشبكة عنده.'
      : 'There is no device at that address on the network. Check that the TV is on and joined to the same Wi-Fi, then type the address it shows in its own network settings.',
    pickBrand: ''
  };

  /* the port opened and the TV never answered the register */
  if (k === 'noanswer') return {
    short: ar ? 'التلفزيون فتح الاتصال ومردّش.' : 'The TV opened the connection but never answered.',
    steps: true,
    full: ar
      ? 'العنوان ده بيرد على منفذ LG، بس التلفزيون مردّش على طلب التسجيل. جرّب تقفل التطبيقات المفتوحة على التلفزيون أو أعد تشغيله.'
      : 'That address answers on an LG port, but the TV never answered the pairing request. Close any open apps on the TV or restart it.',
    pickBrand: ''
  };

  /* the address answered, but not like an LG */
  if (k === 'refused' || k === 'mixed') {
    if (dev.manual && dev.brandGuessed) return {
      short: ar ? 'ماركة التلفزيون إيه؟' : 'Which brand is that TV?',
      steps: false,
      full: ar
        ? 'العنوان ده مكتوب بإيدك، فمش هفترض إنه LG. اختار ماركة التلفزيون من الكتالوج الأول، وبعدين جرّب تاني.'
        : 'You typed that address, so we will not assume it is an LG. Pick the TV\'s brand in the catalog first, then try again.',
      pickBrand: 'catalog'
    };
    if (obName) return {
      short: ar ? 'العنوان بيرد، بس مش تلفزيون LG.' : 'That address answers, but not like an LG TV.',
      steps: false,
      full: ar
        ? `العنوان ده بيرد، بس مش تلفزيون LG — اللي عليه ${obName}. اختار ${obName} من الكتالوج وجرّب.`
        : `That address answers, but it is not an LG TV — discovery sees a ${obName} there. Pick ${obName} in the catalog and try again.`,
      pickBrand: otherId
    };
    return {
      short: ar ? 'العنوان بيرد، بس مش تلفزيون LG.' : 'That address answers, but not like an LG TV.',
      steps: false,
      full: ar
        ? 'العنوان ده بيرد، بس مش زي تلفزيون LG. غالبًا ده جهاز تاني — اتأكد من العنوان، أو اختار ماركة تانية من الكتالوج.'
        : 'That address answers, but not like an LG TV. It is probably another kind of device — check the address, or pick a different brand in the catalog.',
      pickBrand: 'catalog'
    };
  }

  /* a brand this app cannot drive */
  if (k === 'noprotocol') return {
    short: ar ? 'التحكم مش مدعوم للماركة دي.' : 'Control is not supported for that brand.',
    steps: false,
    full: ar
      ? 'التطبيق مش بيدعم التحكم في الماركة دي. بيقدر يشغّل التلفزيون بس.'
      : 'This app cannot control that brand. It can switch the TV on, nothing more.',
    pickBrand: ''
  };

  /* nothing answered on the LG ports: the set is off, asleep, or not there */
  return {
    short: ar ? 'التلفزيون مش بيرد.' : 'The TV is not answering.',
    full: ar
      ? 'التلفزيون مش بيرد على العنوان ده. لو كان مقفول، شغّل Mobile TV On من إعدادات التلفزيون عشان الواي فاي يفضل شغال وهو نايم، وبعدين جرّب تاني. ولو التلفزيون شغال، شوف LG Connect Apps في إعدادات التلفزيون ← Network وخليها ON.'
      : 'The TV is not answering at that address. If it is off, turn on Mobile TV On in the TV\'s settings so its Wi-Fi stays up in standby, then try again. And if the TV is on, check LG Connect Apps under Settings → Network on the TV and turn it ON.',
    pickBrand: '',
    steps: true
  };
}

/** The line naming the address, the port and the try running right now. */
function probeLine() {
  const p = S.probe;
  if (!p) return '';
  const ar = S.lang === 'ar';
  const lab = `<span class="dir-ltr num">${esc(p.label || '')}</span>`;
  if (p.phase === 'connecting') return ar ? `بيوصل على ${lab}…` : `Reaching ${lab}…`;
  if (p.phase === 'waiting') return ar ? `مستني رد من ${lab} · محاولة ${p.attempt}` : `Waiting for ${lab} · try ${p.attempt}`;
  if (p.phase === 'refused') return ar ? `${lab} رفض الاتصال — بيجرب اللي بعده` : `${lab} refused — trying the next`;
  if (p.phase === 'noanswer') return ar ? `${lab} فتح الاتصال ومردّش — بيجرب اللي بعده` : `${lab} opened but never answered — trying the next`;
  if (p.phase === 'unreachable') return ar ? `${lab} مش راضي يفتح — بيجرب اللي بعده` : `${lab} could not be reached — trying the next`;
  if (p.phase === 'prompt') return ar ? `${lab} بيستنى الرقم — الرقم صالح 60 ثانية` : `${lab} waiting for the code — valid for 60 seconds`;
  if (p.phase === 'refresh') return ar ? `الرقم اللي على الشاشة اتجدد — اكتب اللي ظاهر دلوقتي` : `The code on the TV was refreshed — type the one showing now`;
  if (p.phase === 'retry') return ar ? `${lab} مفيش رد لسه — بيبعت الطلب تاني` : `${lab} no reply yet — sending the request again`;
  if (p.phase === 'ok') return ar ? `اتصل على ${lab}` : `Connected on ${lab}`;
  return '';
}

/* A redraw must never eat a code he is halfway through typing. */
document.addEventListener('input', function (ev) {
  if (ev.target && ev.target.id === 'pinin') S.pair.typed = ev.target.value;
});

/**
 * However he writes the address: 192.168.0.40, 192.168.0.40:3005, ws://192.168.0.40,
 * wss://192.168.0.40:3005/, living-room.local. Returns {host, port, scheme} or null.
 */
function parseAddress(raw) {
  let s = String(raw || '').trim();
  if (!s) return null;
  let scheme = '';
  const m = s.match(/^(wss|ws|https|http|ssap):\/\//i);
  if (m) {
    const sch = m[1].toLowerCase();
    scheme = (sch === 'ws' || sch === 'http') ? 'ws' : 'wss';
    s = s.slice(m[0].length);
  }
  s = s.replace(/[/?#].*$/, '');
  let port = 0;
  const mPort = s.match(/^(.*):(\d{1,5})$/);
  if (mPort) {
    const p = parseInt(mPort[2], 10);
    if (p >= 1 && p <= 65535) { port = p; s = mPort[1]; }
  }
  s = s.replace(/^\[|\]$/g, '').trim();
  if (!s) return null;
  const isV4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every(o => +o <= 255);
  const isV6 = /^[0-9a-f:]+$/i.test(s) && s.indexOf(':') >= 0;
  const isHost = /^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/i.test(s);
  // four dotted numbers are an IPv4 address or nothing: 999.1.1.1 is not a hostname
  if (/^\d+(\.\d+){3}$/.test(s) && !isV4) return null;
  if (!isV4 && !isV6 && !isHost) return null;
  return { host: s, port: port, scheme: scheme };
}

/** Same shape the phone stores: uppercase, colon separated. */
function normalizeMac(raw) {
  const hex = String(raw || '').toUpperCase().replace(/[^0-9A-F]/g, '');
  if (hex.length !== 12) return '';
  return hex.match(/.{2}/g).join(':');
}

function deviceByMac(mac) {
  const want = normalizeMac(mac);
  if (!want) return null;
  return (S.devices || []).find(d => normalizeMac(d.mac) === want) || null;
}

/**
 * A TV that answered on a new address is the same TV: its MAC says so. Follow it and update the
 * saved address quietly, so he never types an IP again because the router moved it.
 */
function adoptAddress(d) {
  const mac = normalizeMac(d.mac || (d.device && d.device.mac));
  if (!mac) return false;
  const known = deviceByMac(mac);
  if (!known) return false;
  const ip = d.ip || (d.device && d.device.ip) || '';
  if (ip && known.ip !== ip) {
    const old = known.ip;
    known.ip = ip;
    if (!known.mac) known.mac = mac;
    Bridge.call('saveDevice', { device: known });
    if (S.device && S.device.id === known.id) S.device.ip = ip;
    S.logLines = (S.logLines || []).concat(['address for ' + mac + ': ' + old + ' -> ' + ip]);
    return true;
  }
  return false;
}

/** "1000-9999", "1000 9999", or two fields holding 1000 and 9999. */
function parseRange(a, b) {
  const nums = (((a || '') + ' ' + (b || '')).match(/\d{1,5}/g)) || [];
  if (!nums.length) return null;
  let from = parseInt(nums[0], 10);
  let to = nums.length > 1 ? parseInt(nums[1], 10) : from;
  if (to < from) { const t = from; from = to; to = t; }
  if (from < 1 || to > 65535) return null;
  return { from: from, to: to };
}

function openLog() {
  if (S.screen !== 'log') S.logFrom = S.screen;
  S.menu = false;
  try { S.logLines = JSON.parse(Bridge.call('log', {}) || '[]'); } catch (e) { S.logLines = []; }
  try { S.phoneModel = Bridge.call('phoneModel', {}) || ''; } catch (e) { S.phoneModel = ''; }
  go('log');
  if (!(S.found || []).length) Bridge.call('scan', { proto: '' });
}

function afterOpen() {
  const d = S.device;
  if (!d) return;
  S.probe = null; S.lastError = '';
  S.remote = { connected: false, connecting: true, volume: null, muted: false, app: null, apps: [], loadingApps: true, powered: true };
  if (S.screen === 'remote') render();
  Bridge.call('connect', { id: d.id });
  Bridge.call('apps', { id: d.id });
  Bridge.call('volume', { id: d.id });
}

/* ---------- render ---------- */
function render() {
  const prevScroll = document.querySelector('.scroll');
  const keepTop = prevScroll ? prevScroll.scrollTop : 0;
  const keepKey = prevScroll ? prevScroll.dataset.key || '' : '';
  const v = S.screen === 'catalog' ? renderCatalog()
    : S.screen === 'brand' ? renderBrand()
    : S.screen === 'connect' ? renderConnect()
    : S.screen === 'scan' ? renderScan()
    : S.screen === 'pair' ? renderPair()
    : S.screen === 'settings' ? renderSettings()
    : S.screen === 'name' ? renderName()
    : S.screen === 'portscan' ? renderPortScan()
    : S.screen === 'log' ? renderLog()
    : renderRemote();
  /* the menu is app-wide: it opens over whatever screen he is on, connected or not */
  el('app').innerHTML = v + (S.menu ? menuSheet() : '');
  const nextScroll = document.querySelector('.scroll');
  if (nextScroll && keepTop) {
    nextScroll.scrollTop = keepTop;
  }
}

/** Volume and mute are written where they stand, so a step never reflows the screen. */
function patchTransport() {
  const p = document.getElementById('playkey');
  if (p) p.classList.toggle('on', !!S.remote.playing);
}

function patchVolume() {
  const r = S.remote;
  const n = document.getElementById('volnum');
  if (n) n.textContent = r.volume == null ? '—' : Math.max(0, Math.min(100, r.volume));
  const m = document.getElementById('mutekey');
  if (m) m.classList.toggle('on', !!r.muted);
}

function updateNow() {
  const lab = document.getElementById('nowlabel');
  const app = document.getElementById('nowapp');
  const media = document.getElementById('nowmedia');
  const time = document.getElementById('nowtime');
  if (!app) return;
  const r = S.remote;
  const name = r.connected ? (appTitle(r.nowApp || r.app) || (S.device ? S.device.model : '')) : (S.device ? S.device.model : '');
  app.textContent = name;
  if (lab) lab.textContent = t('nowTitle');
  if (media) {
    media.textContent = r.connected
      ? (r.nowMedia || (S.lang === 'ar' ? 'مفيش حاجة مفتوحة' : 'Nothing open'))
      : (S.lang === 'ar' ? 'مش متصل' : 'Not connected');
  }
  if (time) {
    const secs = r.connected ? (r.nowElapsed || 0) : 0;
    time.textContent = secs > 4 ? fmtElapsed(secs) : '—';
    time.className = 'ntime' + (secs > 4 ? '' : ' idle');
    time.style.display = secs > 4 ? '' : 'none';
  }
}

/* on-screen pointer preview: mirrors the deltas being sent to the TV */
const PT = { x: 0, y: 0 };
function ptReset() {
  PT.x = 0; PT.y = 0;
  const p = el('ptr');
  if (p) { p.style.transform = 'translate(0px,0px)'; if (p.parentElement) p.parentElement.classList.remove('active'); }
}
function ptMove(dx, dy) {
  const p = el('ptr');
  if (!p || !p.parentElement) return;
  const r = p.parentElement.getBoundingClientRect();
  const lim = Math.max(20, Math.min(r.width, r.height) / 2 - 30);
  PT.x = Math.max(-lim, Math.min(lim, PT.x + dx));
  PT.y = Math.max(-lim, Math.min(lim, PT.y + dy));
  p.style.transform = `translate(${PT.x.toFixed(1)}px,${PT.y.toFixed(1)}px)`;
  p.parentElement.classList.add('active');
}

function setMode(v) {
  S.mode = v;
  if (v !== 'air' && S.airOn) { S.airOn = false; Bridge.call('airStop', {}); }
  if (v === 'air' && S.device && S.remote.connected) {
    S.airOn = true;
    Bridge.call('airStart', { id: S.device.id, sens: S.sens === 1 ? 500 : S.sens === 3 ? 1900 : 950 });
  }
  render();
  ptReset();
}

/* ---------- actions ---------- */
function bindActions() {
  el('app').addEventListener('input', (ev) => {
    if (ev.target && ev.target.id === 'pinin') {
      const v = (ev.target.value || '').replace(/[^0-9]/g, '').slice(0, 8);
      if (v !== ev.target.value) ev.target.value = v;
      return;
    }
    if (ev.target && ev.target.id === 'modelq') {
      S.q = ev.target.value;
      const pos = ev.target.selectionStart;
      clearTimeout(window.__qT);
      window.__qT = setTimeout(() => {
        render();
        const n = el('modelq');
        if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } }
      }, 90);
    }
  });
  let touchStart = null;
  el('app').addEventListener('touchstart', (ev) => {
    const s = ev.target.closest && ev.target.closest('#surface');
    if (!s) return;
    const t = ev.touches[0];
    touchStart = { x: t.clientX, y: t.clientY, moved: 0, lx: t.clientX, ly: t.clientY, t0: Date.now() };
    ev.preventDefault();
  }, { passive: false });

  el('app').addEventListener('touchmove', (ev) => {
    const s = ev.target.closest && ev.target.closest('#surface');
    if (!s || !touchStart) return;
    const t = ev.touches[0];
    const dx = Math.round((t.clientX - touchStart.lx) * 1.6);
    const dy = Math.round((t.clientY - touchStart.ly) * 1.6);
    touchStart.lx = t.clientX;
    touchStart.ly = t.clientY;
    touchStart.moved += Math.abs(dx) + Math.abs(dy);
    if (S.remote.connected && (dx || dy)) Bridge.call('pointerMove', { id: S.device.id, dx: dx, dy: dy });
    if (dx || dy) ptMove(dx * 0.5, dy * 0.5);
    ev.preventDefault();
  }, { passive: false });

  el('app').addEventListener('touchend', (ev) => {
    const s = ev.target.closest && ev.target.closest('#surface');
    if (!s || !touchStart) return;
    const quick = Date.now() - touchStart.t0 < 300;
    if (touchStart.moved < 12 && quick && S.remote.connected) Bridge.call('pointerClick', { id: S.device.id });
    touchStart = null;
  });

  el('app').addEventListener('click', (ev) => {
    const n = ev.target.closest('[data-act]');
    if (!n) return;
    const act = n.dataset.act;
    const id = n.dataset.id;
    const b = brand(S.brandId);

    if (act === 'lang') { setLang(n.dataset.v); return; }
    if (act === 'back') { back(); return; }

    if (act === 'openBrand') { S.brandId = id; S.found = []; S.q = ''; S.openYears = {}; go('brand'); return; }
    if (act === 'toggleYear') {
      const y = Number(n.dataset.year);
      S.openYears[y] = !S.openYears[y];
      render();
      return;
    }
    if (act === 'clearQ') { S.q = ''; render(); return; }
    if (act === 'pickModel') {
      let m = null;
      if (id.indexOf('|') > 0) {
        const parts = id.split('|');
        const bb = brand(parts[0]);
        const yy = bb && bb.years ? bb.years.find(y => String(y.year) === parts[1]) : null;
        const mm = yy ? yy.models.find(x => x.n === parts[2]) : null;
        if (mm) m = { id: id, name: mm.n, sizes: mm.s || '', year: Number(parts[1]) };
      }
      if (!m && b && b.series) m = b.series.flatMap(s => s.models).find(x => x.id === id);
      S.model = m; S.found = []; S.manualIp = ''; go('connect'); return;
    }
    if (act === 'quickScan') {
      S.found = []; S.scanning = true; S.brandId = null; go('scan');
      Bridge.call('scan', { proto: '' });
      return;
    }
    if (act === 'netDepth') {
      S.netTvOnly = n.dataset.v !== 'all';
      try { localStorage.setItem('netTvOnly', S.netTvOnly ? '1' : '0'); } catch (e) { }
      render();
      return;
    }
    if (act === 'netCancel') {
      Bridge.call('netScanCancel', {});
      S.net = Object.assign({}, S.net || {}, { running: false });
      render();
      return;
    }
    if (act === 'pickFoundIp') {
      const ip = n.dataset.ip;
      const f = (S.found || []).find(x => x.ip === ip);
      if (f) { startPairFound(f); return; }
      const h = ((S.net && S.net.hosts) || []).find(x => x.ip === ip);
      startPairManual(ip, 0, '');
      return;
    }
    if (act === 'startScan') {
      S.found = []; S.scanning = S.netTvOnly !== false;
      go('scan');
      if (S.netTvOnly === false) {
        let prefix = '';
        try { prefix = (JSON.parse(Bridge.call('netInfo', {}) || '{}').prefix) || ''; } catch (e) { prefix = ''; }
        S.net = { running: true, done: 0, total: 254, hosts: [], reason: '', prefix: prefix };
        render();
        Bridge.call('netScan', { prefix: prefix });
      } else {
        Bridge.call('scan', { proto: b ? b.proto : '' });
      }
      return;
    }
    if (act === 'pickFound') {
      const f = S.found.find(x => x.ip === n.dataset.ip);
      if (!f) return;
      if (!f.brand || (f.brand !== 'lg' && f.brand !== 'samsung')) {
        toast(S.lang === 'ar' ? 'الماركة مش معروفة — اختارها من الكتالوج' : 'Brand not recognised — pick it in the catalog', true);
        return;
      }
      startPairFound(f);
      return;
    }
    if (act === 'openCatalog') { S.brandId = null; go('catalog'); return; }
    if (act === 'pickBrand') {
      const want = S.pair && S.pair.pickBrand;
      S.found = []; S.q = ''; S.openYears = {};
      S.pair.pickBrand = '';
      if (want && want !== 'catalog' && brand(want)) { S.brandId = want; go('brand'); }
      else { S.brandId = null; go('catalog'); }
      return;
    }
    if (act === 'manualIp') {
      const raw = (((el('ipin') || {}).value) || '').trim();
      S.manualIp = raw;
      const a = parseAddress(raw);
      if (!a) { toast(t('ipBad'), true); return; }
      startPairManual(a.host, a.port, a.scheme);
      return;
    }
    if (act === 'clearLog') {
      Bridge.call('clearLog', {});
      try { S.logLines = JSON.parse(Bridge.call('log', {}) || '[]'); } catch (e) { S.logLines = []; }
      toast(S.lang === 'ar' ? 'السجل اتمسح' : 'Log cleared');
      render();
      return;
    }
    if (act === 'menuClearLog') {
      Bridge.call('clearLog', {});
      S.menu = false;
      toast(S.lang === 'ar' ? 'السجل اتمسح — ابدأ تجربة نضيفة' : 'Log cleared — start a clean test');
      render();
      return;
    }
    if (act === 'submitPin') {
      const pin = (((el('pinin') || {}).value || '') + '').replace(/[^0-9]/g, '');
      if (pin.length < 4 || pin.length > 8) { toast(t('pinBad'), true); return; }
      S.pair.state = 'checking';
      S.pair.typed = pin;
      render();
      Bridge.call('submitPin', { id: S.device ? S.device.id : '', pin: pin });
      return;
    }
    if (act === 'cancelPair') {
      if (S.device) Bridge.call('disconnect', { id: S.device.id, why: 'user' });
      S.pair.typed = '';
      back();
      return;
    }
    if (act === 'retryPair') {
      S.pair = { state: 'idle', prompt: false, pin: false, error: '', step: 1 };
      render();
      /* a typed address keeps its port and its manual flag on every retry */
      if (S.device && S.device.manual) { startPairManual(S.pendingIp || S.device.ip, S.device.port || 0); return; }
      startPair(S.pendingIp || '', S.pendingName || '', S.pendingModel || '');
      return;
    }
    if (act === 'key') {
      const k = n.dataset.k;
      /* play and pause carry a state: the bar lights whichever one is on */
      if (k === 'play') { S.remote.playing = true; patchTransport(); }
      else if (k === 'pause' || k === 'stop') { S.remote.playing = false; patchTransport(); }
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { }
      if (!S.remote.connected) { toast(t('offline'), true); return; }
      if (k === 'mute') { Bridge.call('setMute', { id: S.device.id, muted: !S.remote.muted }); }
      else { Bridge.call('key', { id: S.device.id, key: k }); }
      return;
    }
    if (act === 'launch') {
      Bridge.call('launch', { id: S.device.id, appId: n.dataset.app });
      return;
    }
    if (act === 'powerOff') {
      Bridge.call('powerOff', { id: S.device.id });
      toast(S.lang === 'ar' ? 'أمر الإطفاء اتبعت' : 'Power-off sent');
      S.remote.connected = false; render();
      return;
    }
    if (act === 'wakeDev') {
      const d = S.device;
      if (!d) return;
      if (!d.mac) { toast(t('macHint'), true); return; }
      Bridge.call('wake', { mac: d.mac, ip: d.ip });
      toast(t('waking'));
      setTimeout(() => { if (S.screen === 'remote') afterOpen(); }, 1800);
      return;
    }
    if (act === 'wakeMac') {
      const mac = ((el('macin') || {}).value || '').trim();
      if (!/^([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}$/.test(mac)) { toast(t('macBad'), true); return; }
      Bridge.call('wake', { mac: mac, ip: '' });
      toast(t('waking'));
      return;
    }
    if (act === 'setMode') { setMode(n.dataset.v); return; }
    if (act === 'sens') {
      S.sens = Number(n.dataset.v);
      if (S.mode === 'air' && S.remote.connected) {
        Bridge.call('airStart', { id: S.device.id, sens: S.sens === 1 ? 500 : S.sens === 3 ? 1900 : 950 });
      }
      render();
      return;
    }
    if (act === 'pclick') {
      if (!S.remote.connected) { toast(t('offline'), true); return; }
      Bridge.call('pointerClick', { id: S.device.id });
      return;
    }
    if (act === 'toBrand') { go('brand'); return; }
    if (act === 'openDev') {
      const d = devById(id); if (!d) return;
      /* another TV is live: ask once, then the second tap closes it and opens this one */
      if (S.remote.connected && S.device && S.device.id !== d.id) {
        S.confirmSwitch = d.id;
        render();
        return;
      }
      openDevice(d);
      return;
    }
    if (act === 'closeSwitch') { S.confirmSwitch = null; render(); return; }
    if (act === 'auto') {
      S.auto = n.dataset.v === '1';
      try { localStorage.setItem('autoReconnect', S.auto ? '1' : '0'); } catch (e) { }
      render();
      return;
    }
    if (act === 'autosecs') {
      const secs = parseInt(n.dataset.v, 10);
      S.autoSecs = isNaN(secs) || secs < 0 ? 15 : secs;
      try { localStorage.setItem('reconnectSecs', String(S.autoSecs)); } catch (e) { }
      render();
      return;
    }
    if (act === 'savePort') {
      const raw = (((el('portin') || {}).value || '') + '').trim();
      const digits = (raw.match(/\d+/g) || []).join('');
      const port = digits ? parseInt(digits, 10) : 0;
      if (raw && (!port || port < 1 || port > 65535)) {
        toast(S.lang === 'ar' ? 'منفذ مش صح — من 1 لـ 65535' : 'That port is not valid — 1 to 65535', true);
        return;
      }
      S.device.port = port || 0;
      Bridge.call('saveDevice', { device: S.device });
      toast(S.lang === 'ar' ? 'المنفذ اتحفظ مع التلفزيون' : 'Port saved with this TV');
      render();
      return;
    }
    if (act === 'switchNow') {
      const to = devById(S.confirmSwitch);
      S.confirmSwitch = null;
      if (!to) { render(); return; }
      openDevice(to);
      return;
    }
    if (act === 'disconnect') {
      /* his own disconnect: no automatic retry, ever */
      S.userDisconnected = true;
      clearReconnect();
      if (S.device && S.retryTimers) { clearTimeout(S.retryTimers[S.device.id]); delete S.retryTimers[S.device.id]; }
      setConn(S.device ? S.device.id : '', 'off');
      if (S.device) Bridge.call('disconnect', { id: S.device.id, why: 'user' });
      S.remote.connected = false;
      S.remote.connecting = false;
      S.menu = false;
      render();
      toast(S.lang === 'ar' ? 'الاتصال اتقطع' : 'Disconnected');
      return;
    }
    if (act === 'findByMac') {
      const mac = normalizeMac(n.dataset.mac || '');
      if (!mac) return;
      toast(S.lang === 'ar' ? 'بندور على الماك على الشبكة…' : 'Looking for that MAC on the network…');
      Bridge.call('findByMac', { mac: mac });
      return;
    }
    if (act === 'macSearch') {
      const raw = (((el('macin') || {}).value) || '').trim();
      const mac = normalizeMac(raw);
      S.macSearch = raw;
      if (!mac) { toast(S.lang === 'ar' ? 'الماك مش صح — 12 رقم سداسي عشري' : 'That MAC is not valid — 12 hex digits', true); return; }
      toast(S.lang === 'ar' ? 'بندور على الماك على الشبكة…' : 'Looking for that MAC on the network…');
      Bridge.call('findByMac', { mac: mac });
      return;
    }
    if (act === 'openPortScan') {
      S.menu = false;
      S.ps = Object.assign({ open: [], done: 0, total: 0, running: false, reason: '' }, S.ps || {});
      S.ps.host = S.ps.host || S.manualIp || (S.device ? S.device.ip : '') || '';
      if (!S.ps.from) S.ps.from = '3000';
      if (!S.ps.to) S.ps.to = '3010';
      go('portscan');
      return;
    }
    if (act === 'psStart') {
      const a = parseAddress((((el('pshost') || {}).value) || '').trim());
      const rg = parseRange(((el('psfrom') || {}).value) || '', ((el('psto') || {}).value) || '');
      if (!a) { toast(S.lang === 'ar' ? 'العنوان مش صح' : 'That address is not valid', true); return; }
      if (!rg) { toast(S.lang === 'ar' ? 'النطاق مش صح — من 1 لـ 65535' : 'That range is not valid — 1 to 65535', true); return; }
      S.ps = { host: a.host, from: String(rg.from), to: String(rg.to), done: 0, total: rg.to - rg.from + 1, open: [], running: true, reason: '' };
      render();
      Bridge.call('portScan', { host: a.host, from: rg.from, to: rg.to });
      return;
    }
    if (act === 'psCancel') {
      Bridge.call('portScanCancel', {});
      S.ps.running = false;
      render();
      return;
    }
    if (act === 'psPick') {
      const port = parseInt(n.dataset.port, 10) || 0;
      const host = (S.ps && S.ps.host) || '';
      if (!port || !host) return;
      const known = S.devices.find(d => d.ip === host);
      if (known) {
        known.port = port;
        Bridge.call('saveDevice', { device: known });
        S.device = known;
        S.brandId = known.brand;
        go('remote');
        afterOpen();
        return;
      }
      startPairManual(host, port, '');
      return;
    }
    if (act === 'openMenu') { S.menu = true; render(); return; }
    if (act === 'closeMenu') { if (S.menu) { S.menu = false; render(); } return; }
    if (act === 'menuDevices') { S.menu = false; go('catalog'); return; }
    if (act === 'menuLog') { openLog(); return; }
    if (act === 'copyLog') { Bridge.call('copyLog', {}); return; }
    if (act === 'shareLog') { Bridge.call('shareLog', {}); return; }
    if (act === 'rescanLog') { S.found = []; render(); Bridge.call('scan', { proto: '' }); return; }
    if (act === 'useAddr') {
      const ip = n.dataset.ip;
      if (S.device && ip) {
        S.device.ip = ip;
        Bridge.call('saveDevice', { device: S.device });
        toast(S.lang === 'ar' ? 'عنوان التلفزيون اتحدّث' : 'The TV address was updated');
        go('remote'); afterOpen();
      }
      return;
    }
    if (act === 'menuSettings') {
      S.menu = false;
      if (!S.device && S.devices.length) { S.device = S.devices[0]; S.brandId = S.device.brand; }
      if (!S.device) {
        toast(S.lang === 'ar' ? 'مفيش تلفزيون محفوظ لسه — ضيف تلفزيون الأول' : 'No saved TV yet — add a TV first');
        render();
        return;
      }
      S.overlay = String(Bridge.call('overlayState', {})) === 'yes';
      S.settingsFrom = S.screen;
      go('settings');
      return;
    }
    if (act === 'openSettings') {
      S.overlay = String(Bridge.call('overlayState', {})) === 'yes';
      S.settingsFrom = S.screen;
      go('settings');
      return;
    }
    if (act === 'askOverlay') {
      Bridge.call('requestOverlay', {});
      toast(S.lang === 'ar' ? 'فعّل «السماح بالعرض فوق التطبيقات» وبعدين ارجع' : 'Turn on "display over other apps", then come back');
      return;
    }
    if (act === 'editDev') {
      const d = devById(id); if (!d) return;
      S.device = d; S.brandId = d.brand;
      go('settings');
      return;
    }
    if (act === 'nameQuick') {
      const inp = el('namein');
      if (inp) { inp.value = n.dataset.v || ''; inp.focus(); }
      return;
    }
    if (act === 'saveName2' || act === 'skipName') {
      const d = S.device; if (!d) { go('catalog'); return; }
      const typed = (((el('namein') || {}).value || '') + '').trim();
      if (act === 'saveName2' && !typed) { toast(t('namePh'), true); return; }
      d.name = act === 'saveName2' ? typed : (d.model || d.name || 'TV');
      d.named = act === 'saveName2';
      const i = S.devices.findIndex(x => x.id === d.id);
      if (i >= 0) S.devices[i] = d; else S.devices = S.devices.concat([d]);
      Bridge.call('saveDevice', { device: d });
      go('remote'); afterOpen();
      return;
    }
    if (act === 'switchTv') { go('catalog'); return; }
    if (act === 'saveName') {
      const v = (((el('devnamein') || {}).value || '') + '').trim();
      if (!v) { toast(t('namePh'), true); return; }
      S.device.name = v;
      S.device.named = true;
      const i = S.devices.findIndex(x => x.id === S.device.id);
      if (i >= 0) S.devices[i] = S.device;
      Bridge.call('saveDevice', { device: S.device });
      toast(S.lang === 'ar' ? 'الاسم اتغير' : 'Name saved');
      render();
      return;
    }
    if (act === 'repair') {
      const d = S.device;
      if (!d) return;
      Bridge.call('forgetKey', { id: d.id });
      delete d.clientKey; delete d.token;
      S.pair = { state: 'idle', prompt: false, pin: false, error: '', step: 1 };
      S.pendingIp = d.ip; S.pendingName = d.name; S.pendingModel = d.model;
      S.fromScan = true;
      go('pair');
      Bridge.call('pair', { ip: d.ip, proto: d.proto || 'webos', device: d });
      return;
    }
    if (act === 'reloadIcons') {
      if (!S.device) return;
      toast(S.lang === 'ar' ? 'بنحمّل الأيقونات الناقصة…' : 'Fetching the missing icons…');
      Bridge.call('refreshIcons', { id: S.device.id });
      return;
    }
    if (act === 'reconnect') {
      if (!S.device) return;
      S.userDisconnected = false;
      clearReconnect();
      afterOpen();
      toast(S.lang === 'ar' ? 'بنتصل…' : 'Reconnecting…');
      return;
    }
    if (act === 'forgetDev') {
      if (!S.confirmForget || Date.now() - S.confirmForget > 4500) {
        S.confirmForget = Date.now();
        if (S.screen === 'settings') render();
        toast(S.lang === 'ar' ? 'اضغط تاني عشان تمسح التلفزيون' : 'Tap again to forget the TV', true);
        return;
      }
      S.confirmForget = 0;
      Bridge.call('deleteDevice', { id: S.device.id });
      S.devices = S.devices.filter(x => x.id !== S.device.id);
      S.device = null; go('catalog');
      toast(S.lang === 'ar' ? 'التلفزيون اتمسح' : 'TV removed');
      return;
    }
  });
}

/** Swap one tile's placeholder for the icon the TV just served, without redrawing the row. */
function patchTile(appId, icon) {
  const nodes = document.querySelectorAll('.app');
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].dataset.app !== appId) continue;
    const tile = nodes[i].querySelector('.tile');
    if (!tile) return;
    tile.innerHTML = '<img src="' + icon + '" alt="">';
    nodes[i].classList.remove('noicon');
    return;
  }
}

function startPairFound(f) {
  const b = brand(f.brand) || brand('lg');
  S.brandId = b.id;
  S.model = { id: b.id + '|' + (f.model || f.name), name: f.model || f.name || f.ip, sizes: '', year: 0 };
  S.device = {
    id: b.id + '-' + f.ip.replace(/\./g, '-'),
    brand: b.id,
    proto: b.proto,
    model: f.model || f.name || f.ip,
    ip: f.ip,
    name: f.name || f.model || f.ip,
    mac: f.mac || '',
    clientKey: '',
    token: ''
  };
  S.pair = { state: 'idle', prompt: false, pin: false, error: '', step: 1 };
  S.fromScan = true;
  go('pair');
  Bridge.call('pair', { ip: f.ip, proto: b.proto, device: S.device });
}

/**
 * An address he typed himself. It is saved as a device before anything is tried, so it stays in his
 * list even when nothing answers, and the attempt never depends on discovery having found it.
 */
function startPairManual(ip, port, scheme) {
  const b = brand(S.brandId) || brand('lg');
  const id = b.id + '-' + String(ip).replace(/[^a-zA-Z0-9]/g, '-');
  const dev = {
    id: id,
    brand: b.id,
    proto: b.proto || 'webos',
    model: '',
    ip: ip,
    port: port || 0,
    name: ip + (port ? ':' + port : ''),
    mac: '', clientKey: '', token: '',
    manual: true,
    named: false,
    brandGuessed: !S.brandId,
    scheme: scheme || ''
  };
  S.brandId = b.id;
  S.model = { id: b.id + '|' + ip, name: dev.name, sizes: '', year: 0 };
  S.devices = S.devices.filter(x => x.id !== id).concat([dev]);
  Bridge.call('saveDevice', { device: dev });
  S.device = dev;
  S.pendingIp = ip; S.pendingName = ''; S.pendingModel = '';
  S.pair = { state: 'idle', prompt: false, pin: false, error: '', step: 1 };
  S.fromScan = false;
  go('pair');
  Bridge.call('pair', { ip: ip, proto: dev.proto, device: dev });
}

function startPair(ip, name, model) {
  const b = brand(S.brandId), m = S.model;
  S.pendingIp = ip; S.pendingName = name; S.pendingModel = model;
  S.pair = { state: 'idle', prompt: false, pin: false, error: '', step: 1 };
  S.device = {
    id: (b ? b.id : 'tv') + '-' + ip.replace(/\./g, '-'),
    brand: b ? b.id : 'lg',
    proto: b ? b.proto : 'webos',
    model: (m ? m.name : (model || 'TV')),
    ip: ip,
    name: name || (m ? m.name : 'TV'),
    mac: '', clientKey: '', token: ''
  };
  go('pair');
  Bridge.call('pair', { ip: ip, proto: b ? b.proto : 'webos', device: S.device });
}

/* ---------- boot ---------- */
(function init() {
  const q = new URLSearchParams(location.search);
  if (q.get('lang')) S.lang = q.get('lang');
  document.body.dir = isRTL() ? 'rtl' : 'ltr';
  document.documentElement.lang = S.lang;

  try { S.appVersion = Bridge.call('version', {}) || ''; } catch (e) { S.appVersion = ''; }
  try {
    S.netTvOnly = localStorage.getItem('netTvOnly') !== '0';
    S.auto = localStorage.getItem('autoReconnect') === '1';
    const secs = parseInt(localStorage.getItem('reconnectSecs') || '15', 10);
    S.autoSecs = isNaN(secs) || secs < 0 ? 15 : secs;
  } catch (e) { }
  try { S.appName = Bridge.call('appName', {}) || ''; } catch (e) { S.appName = ''; }
  try {
    const bv = String(Bridge.call('build', {}) || '').split('|');
    S.appVersionName = bv[0] || '';
  } catch (e) { S.appVersionName = ''; }
  if (S.appName) document.title = S.appName;
  try { S.devices = JSON.parse(Bridge.call('devices', {}) || '[]'); } catch (e) { S.devices = []; }
  if (q.get('devices') === '1') {
    S.devices = [
      { id: 'lg-192', brand: 'lg', proto: 'webos', model: 'OLED55C5PUA', ip: '192.168.1.42', name: 'LG OLED C5 55', mac: 'a4:5e:60:1c:2b:3d', clientKey: 'k' },
      { id: 'ss-51', brand: 'samsung', proto: 'tizen', model: 'QE55QN90FATXXU', ip: '192.168.1.51', name: 'Samsung QN90F 55', mac: '9c:8c:6e:41:22:07', token: 't' }
    ];
  }

  const wantBrand = q.get('brand'), wantModel = q.get('model'), wantScreen = q.get('screen');
  if (q.get('q')) S.q = q.get('q');
  if (q.get('mode')) S.mode = q.get('mode');
  if (wantBrand) S.brandId = wantBrand;
  if (wantModel) {
    const b = brand(wantBrand);
    if (b) S.model = b.series.flatMap(s => s.models).find(x => x.id === wantModel) || b.series[0].models[0];
  }
  if (q.get('anim') === '0') {
    const st = document.createElement('style');
    st.textContent = '*{animation:none !important; transition:none !important;}';
    document.head.appendChild(st);
  }
  bindActions();
  /* every saved TV comes up in the background, so switching never waits and never re-pairs */
  if ((S.devices || []).length && !q.get('devices')) {
    try { Bridge.call('connectAll', {}); } catch (e) { }
  }

  if (wantScreen === 'pair') {
    S.screen = 'pair';
    S.pair = { state: 'waiting', prompt: q.get('prompt') === '1', pin: q.get('pin') === '1', error: '', step: q.get('prompt') === '1' ? 2 : 1 };
    const bb = brand(S.brandId || 'lg');
    S.device = { id: 'dev-192', brand: S.brandId || 'lg', proto: bb ? bb.proto : 'webos', model: (S.model ? S.model.name : 'OLED C5'), ip: '192.168.1.42', name: (bb ? L(bb.name) : 'TV') + ' ' + (S.model ? S.model.name : ''), mac: '', clientKey: '', token: '' };
  } else if (wantScreen === 'remote') {
    S.screen = 'remote';
    const bb2 = brand(S.brandId || 'lg');
    S.device = { id: 'dev-192', brand: S.brandId || 'lg', proto: bb2 ? bb2.proto : 'webos', model: (S.model ? S.model.name : 'OLED C5'), ip: '192.168.1.42', name: (bb2 ? L(bb2.name) : 'TV') + ' ' + (S.model ? S.model.name : 'OLED C5 55'), mac: 'A4:5E:60:1C:2B:3D', clientKey: 'k', token: '' };
    S.remote.connected = true;
    S.remote.volume = 24;
    S.remote.nowApp = 'youtube.leanback.v4';
    S.remote.nowMedia = 'Bassem Youssef — El Bernameg';
    S.remote.nowElapsed = 1320;
    S.remote.apps = Mock.apps.map(a => ({ id: a.id, title: a.title, icon: '' }));
  } else if (wantScreen === 'settings') {
    S.screen = 'settings';
    const bb3 = brand(S.brandId || 'lg');
    S.device = { id: 'dev-192', brand: S.brandId || 'lg', proto: bb3 ? bb3.proto : 'webos', model: (S.model ? S.model.name : 'OLED55C5PUA'), ip: '192.168.1.42', name: (S.lang === 'ar' ? 'تلفزيون الصالة' : 'Living room TV'), mac: 'A4:5E:60:1C:2B:3D', os: 'webOS 24', clientKey: 'stub-key-8f2a91', token: '' };
    S.remote.connected = true;
  } else if (wantScreen === 'scan') {
    S.screen = 'scan'; S.scanning = false;
    S.found = [
      { ip: '192.168.1.42', name: 'LG OLED C5 55', model: 'OLED55C5PUA', os: 'webOS 24', mac: 'a4:5e:60:1c:2b:3d', mono: 'LG', brand: 'lg' },
      { ip: '192.168.1.51', name: 'Samsung QN90F 55', model: 'QE55QN90FATXXU', os: 'Tizen', mac: '9c:8c:6e:41:22:07', mono: 'SS', brand: 'samsung' }
    ];
  } else if (wantScreen === 'brand' || wantScreen === 'connect') {
    S.screen = wantScreen;
    if (wantScreen === 'connect' && !S.model) S.model = brand(S.brandId || 'lg').series[0].models[2];
  } else if (wantScreen === 'catalog') {
    S.screen = 'catalog';
    if (q.get('devices') === '1') {
      S.devices = [
        { id: 'lg-192', brand: 'lg', proto: 'webos', model: 'OLED C5', ip: '192.168.1.42', name: 'LG OLED C5 55', mac: 'A4:5E:60:1C:2B:3D', clientKey: 'k' },
        { id: 'ss-51', brand: 'samsung', proto: 'tizen', model: 'QN90F', ip: '192.168.1.51', name: 'Samsung QN90F', mac: '', token: 't' }
      ];
    }
  } else {
    const lastId = localStorage.getItem('lastDevice');
    const last = S.devices.find(d => d.id === lastId) || S.devices[0];
    if (last) {
      S.device = last; S.brandId = last.brand; S.fromScan = false; S.screen = 'remote';
    } else {
      S.screen = 'scan';
      S.scanning = true;
    }
  }
  render();
  if (S.screen === 'scan') Bridge.call('scan', { proto: '' });
  if (S.screen === 'remote') afterOpen();
})();

window.__resumed = function () {
  if (S.screen === 'remote' && S.device && !S.remote.connected) afterOpen();
  if (S.screen === 'settings') render();
};

window.__backPressed = function () {
  if (S.menu) { S.menu = false; render(); return; }
  if (S.screen === 'catalog') { Bridge.call('exitApp', {}); return; }
  back();
};
