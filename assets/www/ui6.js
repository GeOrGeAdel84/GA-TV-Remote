/* ---------- name this TV ---------- */
function renderName() {
  const d = S.device;
  if (!d) { S.screen = 'catalog'; return renderCatalog(); }
  const ar = S.lang === 'ar';
  const sugg = ar ? ['الاستقبال', 'الصالة', 'الأودة', 'المكتب'] : ['Reception', 'Living room', 'Bedroom', 'Office'];
  return `<div class="screen">
    ${topBar({ back: true, eyebrow: esc(d.model || ''), title: ar ? 'سمّي التلفزيون' : 'Name this TV' })}
    <div class="namewrap">
      <div class="nametv">${ICONS.tv}</div>
      <div class="nametitle">${ar ? 'إيه اسم المكان اللي فيه التلفزيون ده؟' : 'What should this TV be called?'}</div>
      <div class="namesub">${ar ? 'الاسم ده هو اللي هيظهر في قايمة تلفزيوناتك، وتقدر تغيّره بعدين من الإعدادات.' : 'This is the name you will see in your TV list, and you can change it later in settings.'}</div>
      <div class="field"><input id="namein" value="${esc(d.name || d.model || '')}" maxlength="40" placeholder="${t('namePh')}" spellcheck="false"></div>
      <div class="namechips">${sugg.map(s => `<button class="chipbtn" data-act="nameQuick" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <div class="nameacts">
        <button class="btn accent" data-act="saveName2">${t('save')}</button>
        <button class="btn ghost" data-act="skipName">${ar ? 'سيبه باسم الموديل' : 'Keep the model name'}</button>
      </div>
    </div>
  </div>`;
}
