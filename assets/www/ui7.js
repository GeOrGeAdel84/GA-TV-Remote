/* ---------- diagnostic log (behind the menu) ---------- */
function renderLog() {
  const ar = S.lang === 'ar';
  const d = S.device || {};
  const lines = S.logLines || [];
  const found = S.found || [];
  const cur = d.ip || '';
  return `<div class="screen">
    ${topBar({ back: true, title: ar ? 'سجل التشخيص' : 'Diagnostic log', right: langSwitch() })}
    <div class="scroll">
      <div class="card">
        <div class="chead">${ar ? 'النسخة والجهاز' : 'Build and device'}</div>
        <div class="row"><span class="k">${ar ? 'التطبيق' : 'App'}</span><span class="v num dir-ltr">${esc(S.appVersion || '—')}</span></div>
        <div class="row"><span class="k">${ar ? 'الموبايل' : 'Phone'}</span><span class="v dir-ltr">${esc(S.phoneModel || '—')}</span></div>
        <div class="row"><span class="k">${ar ? 'التلفزيون' : 'TV'}</span><span class="v">${esc([d.name || '', d.model || '', d.ip || ''].filter(Boolean).join(' · ') || '—')}</span></div>
      </div>

      <div class="logbar">
        <button class="btn ghost" data-act="copyLog">${ar ? 'نسخ' : 'Copy'}</button>
        <button class="btn ghost" data-act="shareLog">${ar ? 'مشاركة' : 'Share'}</button>
        <button class="btn ghost" data-act="clearLog">${ar ? 'مسح' : 'Clear'}</button>
      </div>

      <div class="card">
        <div class="chead">${ar ? 'أجهزة على الشبكة' : 'Devices on the network'}<span class="count num">${found.length}</span></div>
        ${found.length
          ? found.map(f => `<div class="row">
              <span class="k">${esc(f.name || f.model || '')}<br><span class="dir-ltr num dim">${esc(f.ip || '')}</span></span>
              <span class="v">${f.ip === cur
                ? `<span class="dim">${ar ? 'العنوان الحالي' : 'current'}</span>`
                : `<button class="minibtn" data-act="useAddr" data-ip="${esc(f.ip || '')}">${ar ? 'استخدم' : 'Use'}</button>`}</span>
            </div>`).join('')
          : `<div class="cardnote">${ar ? 'مفيش أجهزة ظاهرة لحد دلوقتي.' : 'Nothing found yet.'}</div>`}
        <button class="actbtn" data-act="rescanLog">${ICONS.scan}<span><span>${ar ? 'ابحث تاني على الشبكة' : 'Search the network again'}</span><span class="sub2">${ar ? 'يمسح القايمة ويبدأ بحث جديد' : 'Clears the list and starts a new search'}</span></span></button>
      </div>

      <pre class="logbox" id="logbox">${esc(lines.join('\n')) || esc(ar ? 'لسه مفيش حاجة.' : 'Nothing yet.')}</pre>
    </div>
  </div>`;
}
