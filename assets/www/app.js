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
    if (method === 'build') return '1.0.1|16';
    if (method === 'version') return '1.0.1 (16)';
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
function go(screen) { S.screen = screen; render(); }

function back() {
  if (S.screen === 'name') { if (S.device) { go('remote'); afterOpen(); } else go('catalog'); return; }
  if (S.screen === 'settings') { go('remote'); return; }
  if (S.screen === 'remote') {
    if (S.airOn) { S.airOn = false; Bridge.call('airStop', {}); }
    go('catalog');
  }
  else if (S.screen === 'brand') { S.brandId = null; go('catalog'); }
  else if (S.screen === 'scan' || S.screen === 'pair') { go('connect'); }
  else if (S.screen === 'connect') { go('brand'); }
  else { go('catalog'); }
}

/* ---------- native events ---------- */
window.onNative = function (raw) {
  let e; try { e = JSON.parse(raw); } catch (err) { return; }
  switch (e.t) {
    case 'found': {
      if (!S.found.some(d => d.ip === e.device.ip)) S.found.push(e.device);
      if (S.screen === 'scan') render();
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
    case 'pairError':
      S.pair.state = 'error'; S.pair.error = e.message || '';
      if (S.screen === 'pair') render();
      else if (S.screen === 'remote') { S.remote.connected = false; render(); toast(e.message || t('pairFail'), true); }
      break;
    case 'connected':
      S.remote.connected = true; S.remote.connecting = false; S.remote.powered = true;
      if (S.screen === 'remote') render();
      break;
    case 'connectError':
      S.remote.connecting = false;
      S.remote.connected = false;
      if (S.screen === 'remote') { render(); toast(e.message || t('pairFail'), true); }
      break;
    case 'disconnected':
      S.remote.connected = false;
      if (S.screen === 'remote') render();
      break;
    case 'apps':
      S.remote.apps = e.list || []; S.remote.loadingApps = false;
      if (S.screen === 'remote') render();
      break;
    case 'appsIcon': {
      const a = (S.remote.apps || []).find(x => x.id === e.id);
      if (a) a.icon = e.icon || '';
      if (e.icon && S.screen === 'remote') patchTile(e.id, e.icon);
      break;
    }
    case 'now': {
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
      S.remote.app = e.app || null;
      const a = (S.remote.apps || []).find(x => x.id === e.app);
      const n = document.querySelector('.readout .appname');
      if (n) n.textContent = a ? a.title : (e.app || '');
      break;
    }
    case 'volume':
      S.remote.volume = e.volume; S.remote.muted = !!e.muted;
      if (S.screen === 'remote') render();
      break;
    case 'power':
      S.remote.powered = !!e.on;
      if (!e.on) S.remote.connected = false;
      if (S.screen === 'remote') render();
      break;
    case 'toast': toast(e.message || '', !!e.bad); break;
  }
};

function afterOpen() {
  const d = S.device;
  if (!d) return;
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
    : renderRemote();
  el('app').innerHTML = v;
  const nextScroll = document.querySelector('.scroll');
  if (nextScroll && keepTop) {
    nextScroll.scrollTop = keepTop;
  }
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
    if (act === 'startScan') {
      S.found = []; S.scanning = true; go('scan');
      Bridge.call('scan', { proto: b ? b.proto : '' });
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
    if (act === 'manualIp') {
      const v = (el('ipin') || {}).value || '';
      const ip = v.trim();
      if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) { toast(t('ipBad'), true); return; }
      startPair(ip, '', '');
      return;
    }
    if (act === 'submitPin') {
      const pin = (((el('pinin') || {}).value || '') + '').replace(/[^0-9]/g, '');
      if (pin.length < 4 || pin.length > 8) { toast(t('pinBad'), true); return; }
      S.pair.state = 'checking';
      render();
      Bridge.call('submitPin', { id: S.device ? S.device.id : '', pin: pin });
      return;
    }
    if (act === 'cancelPair') { back(); return; }
    if (act === 'retryPair') {
      S.pair = { state: 'idle', prompt: false, pin: false, error: '', step: 1 };
      render(); startPair(S.pendingIp || '', S.pendingName || '', S.pendingModel || '');
      return;
    }
    if (act === 'key') {
      const k = n.dataset.k;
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
      S.device = d; S.brandId = d.brand; S.fromScan = false;
      try { localStorage.setItem('lastDevice', d.id); } catch (e) { }
      go('remote'); afterOpen();
      return;
    }
    if (act === 'openSettings') { S.overlay = String(Bridge.call('overlayState', {})) === 'yes'; go('settings'); return; }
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
    if (act === 'reconnect') {
      if (!S.device) return;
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
  if (S.screen === 'catalog') { Bridge.call('exitApp', {}); return; }
  back();
};
