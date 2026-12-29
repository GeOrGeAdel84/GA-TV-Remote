/* ---------- brand page: full model history by year + model decoder ---------- */

const YEAR_LETTERS_LG = { B: 2014, F: 2015, H: 2016, J: 2017, K: 2018, M: 2019, N: 2020, P: 2021, Q: 2022, R: 2023, T: 2024, A: 2025 };
const YEAR_LETTERS_SS = { H: 2014, J: 2015, K: 2016, M: 2017, N: 2018, R: 2019, T: 2020, A: 2021, B: 2022, C: 2023, D: 2024, F: 2025 };
const OLED_YEAR = { '6': 2016, '7': 2017, '8': 2018, '9': 2019, 'X': 2020, '1': 2021, '2': 2022, '3': 2023, '4': 2024, '5': 2025 };

function yearLabel(y) { return S.lang === 'ar' ? String(y) : String(y); }

/** Read a model number and return {year, platform, support} or null. */
function decodeModel(raw) {
  const q = String(raw || '').toUpperCase().replace(/\s+/g, '');
  if (q.length < 4) return null;

  // LG OLED: OLED55C5 / OLED65G4
  let m = q.match(/OLED(\d{2})([A-Z])(\d)/);
  if (m) {
    const y = OLED_YEAR[m[3]];
    if (y) return { brand: 'lg', year: y, platform: 'webOS', support: y >= 2014 ? 'full' : 'none', series: 'OLED ' + m[2] + m[3] };
  }
  // LG LCD: 55UK6500 / 49UH850V / 65UT80
  m = q.match(/^\d{2}([A-Z]{1,3})([A-Z])\d{2,4}/);
  if (m && YEAR_LETTERS_LG[m[2]]) {
    const y = YEAR_LETTERS_LG[m[2]];
    return { brand: 'lg', year: y, platform: 'webOS', support: 'full', series: m[1] + m[2] };
  }
  // Samsung: UE55NU8000 / QE55QN90F / UN55TU7000 / UE55KU6000 / QE55Q7F
  m = q.match(/(?:UE|UN|UA|QA|QE|GQ|GU)?\d{2}([A-Z]{1,3})(\d{2,4})([A-Z]?)/);
  if (m) {
    const fam = m[1], tail = m[3];
    let letter = '';
    if (/^(NU|TU|AU|BU|CU|DU|MU|KU|JU|HU|RU)$/.test(fam)) letter = fam[0];
    else if (tail) letter = tail;
    else if (fam.length >= 3) letter = fam[2];
    if (YEAR_LETTERS_SS[letter]) {
      const y = YEAR_LETTERS_SS[letter];
      return { brand: 'samsung', year: y, platform: 'Tizen', support: y >= 2016 ? 'full' : (y === 2015 ? 'partial' : 'none'), series: fam + m[2] + tail };
    }
  }
  return null;
}

function supportLine(d) {
  if (!d) return '';
  if (d.support === 'full') return S.lang === 'ar'
    ? 'الريموت شغال على الموديل ده عبر الواي فاي.'
    : 'The remote works on this model over Wi-Fi.';
  if (d.support === 'partial') return S.lang === 'ar'
    ? 'موديل 2015 بسامسونج بيستخدم بروتوكول أقدم مش مدعوم في النسخة دي.'
    : 'This 2015 Samsung uses an older pairing protocol that is not in this build.';
  return S.lang === 'ar'
    ? 'الموديل ده أقدم من إن الريموت يشتغل عليه عبر الواي فاي.'
    : 'This model predates Wi-Fi remote control.';
}

function modelRow(brandId, year, m) {
  const id = brandId + '|' + year + '|' + m.n;
  const meta = m.s ? m.s + ' in' : '';
  return `<button class="model" data-act="pickModel" data-id="${esc(id)}">
    <span class="mname">${esc(m.n)}</span>
    <span class="mmeta num dir-ltr">${esc(meta)}</span>
    <span class="chev">${ICONS.chev}</span>
  </button>`;
}

function renderBrandYears() {
  const b = brand(S.brandId);
  if (!b) { S.screen = 'catalog'; return renderCatalog(); }
  const years = b.years || [];
  const q = (S.q || '').trim();
  const total = years.reduce((a, y) => a + y.models.length, 0);

  let body = '';
  if (q) {
    const needles = (function (raw) {
      const s = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
      const set = new Set([s]);
      const noSize = s.replace(/^\d{2}/, '');
      set.add(noSize);
      set.add(noSize.replace(/^(UE|UN|UA|QA|QE|GQ|GU)/, ''));
      [4, 5, 6, 7].forEach(n => set.add(noSize.slice(0, n)));
      return Array.from(set).filter(x => x.length >= 3);
    })(q);
    const hits = [];
    years.forEach(y => y.models.forEach(m => {
      const nm = m.n.toUpperCase();
      if (needles.some(n => nm.includes(n) || n.includes(nm))) hits.push({ y: y.year, m: m });
    }));
    const dec = decodeModel(q);
    const decCard = dec ? `<div class="hint" style="margin-bottom:14px">
        <b>${esc(q)}</b> — ${esc(String(dec.year))} · ${esc(dec.platform)}<br>${esc(supportLine(dec))}
        ${dec.support === 'full' ? `<div style="height:12px"></div><button class="btn" data-act="pickModel" data-id="${esc(b.id + '|' + dec.year + '|' + q.toUpperCase())}">${t('connectTo')}</button>` : ''}
      </div>` : '';
    const rows = hits.slice(0, 40).map(h => `<button class="model" data-act="pickModel" data-id="${esc(b.id + '|' + h.y + '|' + h.m.n)}">
        <span class="mname">${esc(h.m.n)}</span>
        <span class="mmeta num dir-ltr">${h.m.s ? esc(h.m.s) + ' in · ' : ''}${esc(String(h.y))}</span>
        <span class="chev">${ICONS.chev}</span>
      </button>`).join('');
    body = `<div style="padding:0 var(--pad)">${decCard}
      ${rows || `<div class="hint">${S.lang === 'ar' ? 'مفيش موديل بالاسم ده في القايمة. جرّب رقم الموديل كامل زي 55UK6500 أو QE55QN90F.' : 'No model by that name in the list. Try the full number, e.g. 55UK6500 or QE55QN90F.'}</div>`}
      </div>`;
  } else {
    body = years.map(y => {
      const open = S.openYears[y.year] === undefined ? (y.year === years[0].year) : S.openYears[y.year];
      const head = `<button class="yearhead" data-act="toggleYear" data-year="${y.year}">
        <span class="y">${esc(String(y.year))}</span>
        <span class="yos">${esc(y.os || '')}</span>
        <span class="ynum num">${y.models.length}</span>
        <span class="chev ${open ? 'up' : ''}">${ICONS.chevDown}</span>
      </button>`;
      const rows = open ? `<div class="yearbody">${y.models.map(m => modelRow(b.id, y.year, m)).join('')}</div>` : '';
      return `<div class="yearblock">${head}${rows}</div>`;
    }).join('');
  }

  return `<div class="screen">
    ${topBar({ back: true, eyebrow: t('brands'), title: L(b.name), right: langSwitch() })}
    <div class="scroll">
      <div class="brandhero">
        <div class="big">${brandLogo(b, 'hero')}</div>
        <div class="os">
          <span class="chip ${b.support === 'full' ? 'acc' : 'warn'}">${b.support === 'full' ? t('full') : t('limited')}</span>
          <span class="chip dir-ltr">${esc(b.os)}</span>
          <span class="chip num">${total} ${t('models')}</span>
        </div>
        <div class="line">${esc(L(b.line))}</div>
      </div>
      <div class="searchwrap">
        <div class="field">
          <input id="modelq" value="${esc(S.q || '')}" placeholder="${S.lang === 'ar' ? 'اكتب موديلك — 55UK6500 أو QN90F' : 'Type your model — 55UK6500 or QN90F'}" spellcheck="false" autocapitalize="characters">
          ${S.q ? `<button class="go" data-act="clearQ">✕</button>` : ''}
        </div>
      </div>
      ${body}
      <div class="footnote">${b.support === 'full' ? t('protoFull') : t('protoLimit')}
        ${S.lang === 'ar' ? ' القايمة على سلاسل الموديلات لكل سنة من 2014؛ المقاسات بتظهر لما تكون معروفة.' : ' The list is by model series per year from 2014; sizes show where they are known.'}</div>
    </div>
  </div>`;
}

function renderBrand() { return renderBrandYears(); }
