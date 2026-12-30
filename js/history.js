// 회사연혁 — 관리자(/manage → 회사연혁)에 등록된 내용으로 교체.
// DB 조회에 실패하거나 비어 있으면 about.html 에 적힌 기존 연혁이 그대로 보인다.
(async function(){
  const box = document.querySelector('#history .history-timeline');
  if (!box || !window.ynpDB) return;
  const { data, error } = await window.ynpDB.listHistory();
  if (error || !data || !data.length) { if (error) console.warn('[YNP] history', error.message); return; }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const years = new Map();
  data.forEach(r => { if (!years.has(r.year)) years.set(r.year, []); years.get(r.year).push(r.content); });
  box.innerHTML = [...years].map(([y, list]) => `
    <div class="hist-item${y === 2009 ? ' hist-item--founded' : ''}">
      <div class="hist-year">${y}</div>
      <ul class="hist-list">${list.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>`).join('');
})();
