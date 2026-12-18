/* ---------- connect (after picking a model) ---------- */
function renderConnect() {
  const b = brand(S.brandId), m = S.model;
  if (!b || !m) { S.screen = 'catalog'; return renderCatalog(); }

  if (b.support !== 'full') {
    return `<div class="screen">
      ${topBar({ back: true, eyebrow: esc(L(b.name)), title: m.name, right: langSwitch() })}
      <div class="scroll"><div class="body">
        <div class="hint warn" style="margin-bottom:18px">${t('powerOnly')}</div>
        <p class="lead">${t('powerOnlyBody')}</p>
        <div style="height:20px"></div>
        <div class="eyebrow" style="margin-bottom:8px">${t('mac')}</div>
        <div class="field">
          <input id="macin" placeholder="A4:5E:60:1C:2B:3D" value="${esc(S.mac)}" autocapitalize="characters" spellcheck="false">
        </div>
        <div style="height:14px"></div>
        <button class="btn accent" data-act="wakeMac">${ICONS.power}<span>${t('wake')}</span></button>
        <div class="footnote">${t('macHint')}</div>
      </div></div>
    </div>`;
  }

  return `<div class="screen">
    ${topBar({ back: true, eyebrow: esc(L(b.name)), title: m.name, right: langSwitch() })}
    <div class="scroll"><div class="body">
      <p class="lead">${S.lang === 'ar'
        ? 'الريموت بيتصل بالتلفزيون على نفس شبكة الواي فاي. أول مرة بس هيطلعلك سؤال على الشاشة توافق عليه، وبعدها الموبايل يفتكر التلفزيون.'
        : 'The remote connects to the TV on your Wi-Fi. The first time only, the TV asks you to allow it — after that the phone remembers the TV.'}</p>
      <div style="height:20px"></div>
      <button class="btn" data-act="startScan">${ICONS.scan}<span>${t('scanNet')}</span></button>
      <div style="height:26px"></div>
      <div class="eyebrow" style="margin-bottom:8px">${t('manualIp')}</div>
      <div class="field">
        <input id="ipin" placeholder="192.168.1.20:3005" inputmode="text" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(S.manualIp)}">
        <button class="go" data-act="manualIp">${t('go')}</button>
      </div>
      <div class="cardnote">${S.lang === 'ar'
        ? 'اكتب العنوان زي ما تحب: 192.168.1.20 أو 192.168.1.20:3005 أو ws://192.168.1.20 أو wss://192.168.1.20:3005 أو اسم زي tv.local.'
        : 'Type it however you like: 192.168.1.20, 192.168.1.20:3005, ws://192.168.1.20, wss://192.168.1.20:3005, or a name like tv.local.'}</div>
      <div style="height:12px"></div>
      <button class="btn ghost" data-act="openPortScan">${S.lang === 'ar' ? 'افحص منافذ العنوان ده' : 'Scan this address for open ports'}</button>
      <div class="footnote">${esc(L(b.line))}</div>
    </div></div>
  </div>`;
}

/* ---------- scan ---------- */
function scanRow(d) {
  const lines = [];
  const modelLine = [d.model, d.os].filter(Boolean).join(' · ');
  const netLine = [d.mac, d.ip].filter(Boolean).join(' · ');
  if (modelLine) lines.push(`<span class="fmeta dir-ltr">${esc(modelLine)}</span>`);
  if (netLine) lines.push(`<span class="fmeta dir-ltr">${esc(netLine)}</span>`);
  const mono = d.mono || (d.brand === 'lg' ? 'LG' : d.brand === 'samsung' ? 'SS' : 'TV');
  const logo = brandLogo(brand(d.brand), 'tiny');
  return `<button class="found" data-act="pickFound" data-ip="${esc(d.ip)}">
    <span class="ficon">${logo || esc(mono)}</span>
    <span class="grow">
      <span class="fname">${esc(d.name || d.model || d.ip)}</span>
      ${lines.join('')}
    </span>
    <span class="tapchip">${t('tapToOpen')}</span>
    <span class="chev">${ICONS.chev}</span>
  </button>`;
}

function renderScan() {
  const ar = S.lang === 'ar';
  const rows = S.found.map(scanRow).join('');
  const net = S.net || { running: false, done: 0, total: 254, hosts: [], reason: '' };
  const tvOnly = S.netTvOnly !== false;

  /* The same search, two depths: TVs only, or every host on the /24. */
  const depth = `<div class="depthrow">
    <button class="${tvOnly ? 'on' : ''}" data-act="netDepth" data-v="tv">${ar ? 'التلفزيونات بس' : 'TVs only'}</button>
    <button class="${tvOnly ? '' : 'on'}" data-act="netDepth" data-v="all">${ar ? 'كل الشبكة' : 'Whole network'}</button>
  </div>`;

  const kindLabel = k => ({
    saved: ar ? 'محفوظين عندك' : 'Saved',
    tv: ar ? 'تلفزيون' : 'TV',
    phone: ar ? 'موبايل' : 'Phone',
    computer: ar ? 'كمبيوتر' : 'Computer',
    router: ar ? 'الراوتر' : 'Router',
    printer: ar ? 'طابعة' : 'Printer',
    unknown: ar ? 'مش معروف' : 'Unknown'
  })[k] || (ar ? 'مش معروف' : 'Unknown');

  /* Why a row has no type: say what is missing instead of a bare unknown. */
  const whyText = w => ({
    shut: ar ? 'العنوان حي بس كل بورتاته مقفولة' : 'the address is alive, every port it was asked about is shut',
    'no-name-no-service': ar ? 'مفيش اسم ولا خدمة معلنة، والبورتات لوحدها مش دليل' : 'no name, no advertised service, and ports alone are not proof',
    'port-only': ar ? 'فيه بورت مفتوح بس مفيش اسم ولا خدمة تقول نوعه' : 'a port is open but nothing said what it is',
    thin: ar ? 'اللي رد منه مفيش حاجة بتقول نوعه' : 'what answered says nothing about its type'
  })[w] || '';

  const hosts = net.hosts || [];
  const ansN = (typeof net.answered === 'number') ? net.answered : hosts.filter(h => h.answered !== false).length;
  const refN = (typeof net.refused === 'number') ? net.refused : hosts.filter(h => h.answered === false && h.refused).length;

  const groups = ['saved', 'tv', 'phone', 'computer', 'router', 'printer', 'unknown'];
  const netRows = groups.map(kind => {
    const list = hosts.filter(h => kind === 'saved' ? !!h.savedId : (!h.savedId && (h.kind || 'unknown') === kind));
    if (!list.length) return '';
    return `<div class="section-label" style="padding:14px 0 6px"><h2>${kindLabel(kind)}</h2><span class="count num">${list.length}</span></div>
      ${list.map(h => {
        const isTv = (h.kind || 'unknown') === 'tv';
        const shut = h.answered === false;
        const evList = (h.evidence || []).filter(x => x !== h.brand);
        const ev = evList.join(' · ');
        const why = whyText(h.why);
        const label = h.savedName || h.name || (shut ? '' : kindLabel(kind));
        const brandChip = h.brandKnown && h.brand
          ? `<span class="brandchip">${esc(h.brand)}</span>`
          : `<span class="brandchip unk">${ar ? 'ماركة غير معروفة' : 'brand unknown'}</span>`;
        return `<${isTv ? 'button' : 'div'} class="netrow${isTv ? ' tappable' : ''}${shut ? ' shut' : ''}" ${isTv ? `data-act="pickFoundIp" data-ip="${esc(h.ip)}"` : ''}>
          <span class="nip num dir-ltr">${esc(h.ip)}</span>
          <span class="grow">
            <span class="nname">${esc(label)}${brandChip}${h.savedId ? `<span class="tagchip">${ar ? 'محفوظ' : 'saved'}</span>` : ''}</span>
            <span class="nmeta evid">${esc(ev || (ar ? 'مفيش دليل' : 'no evidence'))}</span>
            ${why ? `<span class="nwhy">${esc(why)}</span>` : ''}
          </span>
          ${isTv ? `<span class="chev">${ICONS.chev}</span>` : ''}
        </${isTv ? 'button' : 'div'}>`;
      }).join('')}`;
  }).join('');

  const netBody = net.running
    ? `<div class="scanprog"><div class="bar"><span style="width:${net.total ? Math.min(100, Math.round(net.done * 100 / net.total)) : 0}%"></span></div>
         <div class="scanmeta num dir-ltr">${net.done} / ${net.total}</div></div>
       <div class="sectionnote">${ar
         ? `اتفحص ${net.done} من ${net.total} · ردّوا ${ansN} · موجودين بس مقفولين ${refN}`
         : `${net.done} of ${net.total} checked · ${ansN} answered · ${refN} present but shut`}</div>
       <div style="height:10px"></div>
       <button class="btn ghost" data-act="netCancel">${ar ? 'إلغاء الفحص' : 'Cancel the sweep'}</button>
       ${netRows}`
    : net.reason
      ? `<div class="hint warn">${ar
          ? 'الشبكة دي مش بترد خالص على العنوان ده. مفيش جهاز واحد رد، ومش معنى كده إن الأجهزة رافضة — الشبكة نفسها مش موصولة.'
          : 'This subnet did not answer at all. Not one host replied, and that does not mean the devices refused — the subnet is not reachable.'}</div>`
      : (hosts.length
        ? `<div class="scanstate ok">${ar
            ? `ردّوا ${ansN} جهاز من ${net.total || 254}${refN ? ` · و ${refN} موجودين بس مقفولين` : ''}`
            : `${ansN} of ${net.total || 254} hosts answered${refN ? ` · ${refN} present but shut` : ''}`}</div>
           ${refN ? `<div class="sectionnote">${ar
            ? `و ${refN} جهاز تاني موجود على الشبكة بس كل بورتاته مقفولة — العنوان حي، مش بيقبل اتصال.`
            : `${refN} more addresses are alive on the network with every probe port shut — the host is there, it just accepts nothing.`}</div>` : ''}${netRows}`
        : `<div class="scanstate empty">${ar ? 'لسه مفيش فحص. دوس «كل الشبكة» وبعدين ابدأ.' : 'Nothing yet. Pick Whole network, then start.'}</div>`);

  return `<div class="screen">
    ${topBar({ back: true, eyebrow: t('appSub'), title: t('scanNet'), right: langSwitch() })}
    <div class="scroll">
      <div class="scanwrap">
        <div class="radar">${(tvOnly ? S.scanning : net.running) ? '<div class="sweep"></div>' : ''}
          <div class="core">${ICONS.wifi}</div>
        </div>
      </div>
      <div class="body" style="padding-top:0">
        ${depth}
        ${S.devices.length ? `<div class="section-label" style="padding:12px 0 6px"><h2>${t('mydev')}</h2><span class="count">${S.devices.length}</span></div>
        <div class="devlist" style="padding:0">${S.devices.map(d => `<button class="dev" data-act="openDev" data-id="${esc(d.id)}">
          <span class="dot"></span>
          <span class="grow"><span class="dname">${esc(d.name || d.model)}</span>
          <span class="dmeta dir-ltr">${esc(d.model || '')} · ${esc(d.ip)}${d.mac ? ' · ' + esc(d.mac) : ''}</span></span>
          ${connOf(d) === 'on' ? `<span class="livechip">${ar ? 'متصل' : 'live'}</span>`
            : connOf(d) === 'wait' ? `<span class="livechip wait">${ar ? 'بيتصل' : 'connecting'}</span>`
            : `<span class="livechip off">${ar ? 'مقفول' : 'off'}</span>`}
          <span class="chev">${ICONS.chev}</span></button>`).join('')}</div>
        <div style="height:18px"></div>` : ''}
        ${tvOnly
          ? `<div class="scanstate ${S.scanning ? '' : (S.found.length ? 'ok' : 'empty')}">${S.scanning ? t('scanning') : (S.found.length ? t('found') : t('none'))}</div>
             ${rows}
             <div style="height:16px"></div>
             <button class="btn ghost" data-act="startScan">${ICONS.scan}<span>${t('rescan')}</span></button>`
          : `${netBody}
             <div style="height:16px"></div>
             <button class="btn ghost" data-act="startScan">${ICONS.scan}<span>${ar ? (net.running ? 'بيعيد من الأول' : 'ابدأ الفحص') : (net.running ? 'Start over' : 'Start the sweep')}</span></button>`}
        <div style="height:22px"></div>
        <div class="eyebrow" style="margin-bottom:8px">${t('manualIp')}</div>
        <div class="field">
          <input id="ipin" placeholder="192.168.1.20:3005" inputmode="text" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(S.manualIp)}">
          <button class="go" data-act="manualIp">${t('go')}</button>
        </div>
        <div class="cardnote">${ar
          ? 'اكتب العنوان زي ما تحب: 192.168.1.20 أو 192.168.1.20:3005 أو ws://192.168.1.20 أو wss://192.168.1.20:3005 أو اسم زي tv.local.'
          : 'Type it however you like: 192.168.1.20, 192.168.1.20:3005, ws://192.168.1.20, wss://192.168.1.20:3005, or a name like tv.local.'}</div>
        <div style="height:12px"></div>
        <button class="btn ghost" data-act="openPortScan">${ar ? 'افحص منافذ العنوان ده' : 'Scan this address for open ports'}</button>
        <div style="height:22px"></div>
        <div class="eyebrow" style="margin-bottom:8px">${ar ? 'أو دوّر على التلفزيون بالماك بتاعه' : 'Or find the TV by its MAC'}</div>
        <div class="field">
          <input id="macin" inputmode="text" autocapitalize="characters" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(S.macSearch || '')}" placeholder="14:C9:13:67:D9:94">
          <button class="go" data-act="macSearch">${t('go')}</button>
        </div>
        <div class="cardnote">${ar
          ? 'اكتب ماك التلفزيون، والريموت يدوّر عليه على الشبكة ويلاقيه على العنوان اللي الراوتر مديهوله دلوقتي، ويحدّث العنوان المحفوظ لوحده.'
          : 'Type the TV MAC; the remote looks for it on the network, finds the address the router gave it now, and updates the saved one quietly.'}</div>
        <div style="height:26px"></div>
        <button class="btn ghost" data-act="openCatalog">${ar ? 'الكتالوج: كل الماركات والموديلات' : 'Catalog: every brand and model'}</button>
      </div>
    </div>
  </div>`;
}

/* The one case where the app can end his guessing: it knows the brand, so it offers the brand. */
function brandPickLabel(id) {
  const ar = S.lang === 'ar';
  const b = id && id !== 'catalog' ? brand(id) : null;
  if (b) return ar ? `افتح ${L(b.name)} في الكتالوج` : `Open ${L(b.name)} in the catalog`;
  return ar ? 'اختار الماركة' : 'Pick the brand';
}

/* ---------- pairing ---------- */
function renderPair() {
  const b = brand(S.brandId), m = S.model, p = S.pair;
  const stepCls = n => (p.step > n ? 'done' : p.step === n ? 'active' : '');
  const statusText = p.state === 'error' ? t('pairFail')
    : p.pin ? t('pinTitle')
    : p.prompt ? t('pairWait')
    : p.state === 'done' ? t('pairOk')
    : t('pairing');

  const sub = p.state === 'error' ? esc(p.error || '')
    : p.pin ? (S.lang === 'ar' ? 'بص على شاشة التلفزيون واكتب الرقم اللي ظهر عليها هنا.' : 'Look at the TV and type the code it shows into the box below.')
    : p.prompt ? t('pairAsk')
    : p.state === 'done' ? t('pairOk')
    : (S.lang === 'ar' ? 'بندور على التلفزيون وبنتفق معاه على المفتاح.' : 'Reaching the TV and exchanging a key.');

  return `<div class="screen">
    ${topBar({ back: true, eyebrow: esc(b ? L(b.name) : ''), title: m ? m.name : t('pairing'), right: langSwitch() })}
    <div class="pairwrap">
      <div class="pairrings">
        <div class="r"></div><div class="r r2"></div><div class="r r3"></div>
        ${p.state !== 'error' && p.state !== 'done' ? '<div class="pulse"></div>' : ''}
        <div class="tv" style="${p.state === 'error' ? 'color:var(--warn)' : ''}">${ICONS.tv}</div>
      </div>
      <div class="pairstatus">${statusText}</div>
      <div class="pairsub">${sub}</div>
      ${p.state === 'error' ? '' : `<div class="probeline">${probeLine()}</div>`}
      ${p.pin ? `<div class="pinstep">
        <input class="pin" id="pinin" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="1234" autocomplete="off" autofocus value="${esc(p.typed || '')}">
        <div class="pinhint">${S.lang === 'ar' ? 'من ٤ لـ ٨ أرقام، زي ما هي مكتوبة على الشاشة' : '4 to 8 digits, exactly as shown on the TV'}</div>
        <div style="height:12px"></div>
        <button class="btn" data-act="submitPin">${S.lang === 'ar' ? 'أرسل الرقم للتلفزيون' : 'Send the code to the TV'}</button>
      </div>` : ''}
      ${p.state !== 'error' || p.steps !== false ? `<div class="steps">
        <div class="step ${stepCls(1)}"><span class="n">1</span><span>${S.lang === 'ar' ? 'الاتصال بالتلفزيون' : 'Reach the TV'}</span></div>
        <div class="step ${stepCls(2)}"><span class="n">2</span><span>${p.pin ? (S.lang === 'ar' ? 'كتابة الرقم اللي على الشاشة' : 'Type the code from the TV') : (S.lang === 'ar' ? 'الموافقة من الشاشة' : 'Allow on the TV')}</span></div>
        <div class="step ${stepCls(3)}"><span class="n">3</span><span>${S.lang === 'ar' ? 'حفظ المفتاح على الموبايل' : 'Store the key on the phone'}</span></div>
      </div>` : ''}
      ${p.state === 'error' ? `<div style="height:20px"></div><button class="btn" data-act="retryPair">${t('retry')}</button>${p.pickBrand ? `<div style="height:10px"></div><button class="btn ghost" data-act="pickBrand">${brandPickLabel(p.pickBrand)}</button>` : ''}` : ''}
      ${p.state !== 'done' && p.state !== 'error' ? `<div style="height:16px"></div><button class="btn ghost" data-act="cancelPair">${t('cancel')}</button>` : ''}
    </div>
  </div>`;
}

/* ---------- port scan: which ports on this host are open ---------- */
function renderPortScan() {
  const ar = S.lang === 'ar';
  const ps = S.ps || { host: '', from: '3000', to: '3010', open: [], done: 0, total: 0, running: false, reason: '' };
  const open = ps.open || [];
  const total = ps.total || 0;
  const done = ps.done || 0;
  const pct = total ? Math.min(100, Math.round((done * 100) / total)) : 0;
  const unreachable = !ps.running && !open.length && /route|unreach/i.test(ps.reason || '');

  const result = unreachable
    ? `<div class="hint warn" style="margin-top:14px">${ar
        ? 'العنوان ده مش موصول على الشبكة خالص (No route to host). مفيش منفذ اتفحص، ومش معنى كده إن التلفزيون رافض — هو مش موصول. اتأكد إنه شغال وعلى نفس الواي فاي.'
        : 'That address is not reachable on the network at all (No route to host). No port was checked, and this does not mean the TV refused — it is not reachable. Check that it is on and on the same Wi-Fi.'}</div>`
    : open.length
      ? `<div class="section-label" style="padding:14px 0 8px"><h2>${ar ? 'منافذ مفتوحة' : 'Open ports'}</h2><span class="count num">${open.length}</span></div>
         ${open.map(port => `<button class="portrow" data-act="psPick" data-port="${port}">
            <span class="pnum num dir-ltr">${port}</span>
            <span class="grow">${ar ? 'فاتح — دوس تستخدمه' : 'Open — tap to use it'}</span>
            <span class="chev">${ICONS.chev}</span></button>`).join('')}
         <div class="sectionnote">${ar ? 'دوس على أي منفذ والتلفزيون يتفتح بيه ويتحفظ مع الجهاز.' : 'Tap a port and the TV opens with it, remembered with the device.'}</div>`
      : (!ps.running && total ? `<div class="sectionnote" style="padding-top:14px">${ar ? 'خلصنا الفحص: مفيش منفذ فاتح في النطاق ده.' : 'Scan finished: no open port in that range.'}</div>` : '');

  return `<div class="screen">
    ${topBar({ back: true, eyebrow: ar ? 'منافذ مفتوحة' : 'Open ports', title: ar ? 'فحص المنافذ' : 'Port scan', right: langSwitch() })}
    <div class="scroll"><div class="body">
      <p class="lead">${ar
        ? 'اكتب العنوان ونطاق المنافذ، والريموت يقولك أنهي منافذ فاتحة على التلفزيون، وتختار واحد منهم.'
        : 'Type the address and a port range; the remote reports which ports are open on the TV so you can pick one.'}</p>
      <div style="height:16px"></div>
      <div class="eyebrow" style="margin-bottom:8px">${ar ? 'العنوان' : 'Address'}</div>
      <div class="field"><input id="pshost" inputmode="text" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(ps.host || '')}" placeholder="192.168.0.40"></div>
      <div style="height:14px"></div>
      <div class="eyebrow" style="margin-bottom:8px">${ar ? 'نطاق المنافذ' : 'Port range'}</div>
      <div class="rangebar">
        <input id="psfrom" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(ps.from || '')}" placeholder="1000">
        <span class="dash">—</span>
        <input id="psto" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(ps.to || '')}" placeholder="9999">
      </div>
      <div class="cardnote">${ar
        ? `تقدر تكتب النطاق كله في خانة واحدة كمان: <span class="dir-ltr num">1000-9999</span>.`
        : 'You can also type the whole range into one box: <span class="dir-ltr num">1000-9999</span>.'}</div>
      <div style="height:16px"></div>
      ${ps.running
        ? `<div class="scanprog"><div class="bar"><span style="width:${pct}%"></span></div>
             <div class="scanmeta num dir-ltr">${done} / ${total}</div></div>
           <div style="height:12px"></div>
           <button class="btn ghost" data-act="psCancel">${ar ? 'إلغاء الفحص' : 'Cancel the scan'}</button>`
        : `<button class="btn accent" data-act="psStart">${ICONS.scan}<span>${ar ? 'ابدأ الفحص' : 'Start the scan'}</span></button>`}
      ${ps.running ? `<div class="sectionnote">${ar ? `اتفحص ${done} من ${total}${open.length ? ' · مفتوح ' + open.length : ''}` : `${done} of ${total} checked${open.length ? ' · ' + open.length + ' open' : ''}`}</div>` : ''}
      ${result}
    </div></div>
  </div>`;
}
