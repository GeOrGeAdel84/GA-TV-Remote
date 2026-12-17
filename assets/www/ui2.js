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
        <input id="ipin" placeholder="192.168.1.20" inputmode="decimal" value="${esc(S.manualIp)}" spellcheck="false">
        <button class="go" data-act="manualIp">${t('go')}</button>
      </div>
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
  const rows = S.found.map(scanRow).join('');
  const brandName = brand(S.brandId) ? L(brand(S.brandId).name) : '';
  return `<div class="screen">
    ${topBar({ eyebrow: t('appSub'), title: t('scanNet'), right: langSwitch() })}
    <div class="scroll">
      <div class="scanwrap">
        <div class="radar">${S.scanning ? '<div class="sweep"></div>' : ''}
          <div class="core">${ICONS.wifi}</div>
        </div>
      </div>
      <div class="body" style="padding-top:0">
        ${S.devices.length ? `<div class="section-label" style="padding:0 0 6px"><h2>${t('mydev')}</h2><span class="count">${S.devices.length}</span></div>
        <div class="devlist" style="padding:0">${S.devices.map(d => `<button class="dev" data-act="openDev" data-id="${esc(d.id)}">
          <span class="dot"></span>
          <span class="grow"><span class="dname">${esc(d.name || d.model)}</span>
          <span class="dmeta dir-ltr">${esc(d.model || '')} · ${esc(d.ip)}</span></span>
          <span class="chev">${ICONS.chev}</span></button>`).join('')}</div>
        <div style="height:18px"></div>` : ''}
        <div class="scanstate ${S.scanning ? '' : (S.found.length ? 'ok' : 'empty')}">${S.scanning ? t('scanning') : (S.found.length ? t('found') : t('none'))}</div>
        ${rows}
        <div style="height:16px"></div>
        <button class="btn ghost" data-act="startScan">${ICONS.scan}<span>${t('rescan')}</span></button>
        <div style="height:22px"></div>
        <div class="eyebrow" style="margin-bottom:8px">${t('manualIp')}</div>
        <div class="field">
          <input id="ipin" placeholder="192.168.1.20" inputmode="decimal" value="${esc(S.manualIp)}" spellcheck="false">
          <button class="go" data-act="manualIp">${t('go')}</button>
        </div>
        <div style="height:26px"></div>
        <button class="btn ghost" data-act="openCatalog">${S.lang === 'ar' ? 'الكتالوج: كل الماركات والموديلات' : 'Catalog: every brand and model'}</button>
      </div>
    </div>
  </div>`;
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
      ${p.pin ? `<div class="pinstep">
        <input class="pin" id="pinin" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="1234" autocomplete="off" autofocus>
        <div class="pinhint">${S.lang === 'ar' ? 'من ٤ لـ ٨ أرقام، زي ما هي مكتوبة على الشاشة' : '4 to 8 digits, exactly as shown on the TV'}</div>
        <div style="height:12px"></div>
        <button class="btn" data-act="submitPin">${S.lang === 'ar' ? 'أرسل الرقم للتلفزيون' : 'Send the code to the TV'}</button>
      </div>` : ''}
      <div class="steps">
        <div class="step ${stepCls(1)}"><span class="n">1</span><span>${S.lang === 'ar' ? 'الاتصال بالتلفزيون' : 'Reach the TV'}</span></div>
        <div class="step ${stepCls(2)}"><span class="n">2</span><span>${p.pin ? (S.lang === 'ar' ? 'كتابة الرقم اللي على الشاشة' : 'Type the code from the TV') : (S.lang === 'ar' ? 'الموافقة من الشاشة' : 'Allow on the TV')}</span></div>
        <div class="step ${stepCls(3)}"><span class="n">3</span><span>${S.lang === 'ar' ? 'حفظ المفتاح على الموبايل' : 'Store the key on the phone'}</span></div>
      </div>
      ${p.state === 'error' ? `<div style="height:20px"></div><button class="btn" data-act="retryPair">${t('retry')}</button>` : ''}
      ${p.state !== 'done' && p.state !== 'error' ? `<div style="height:16px"></div><button class="btn ghost" data-act="cancelPair">${t('cancel')}</button>` : ''}
    </div>
  </div>`;
}
