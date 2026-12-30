// ============================================================
// 메인 하단 미니 팝업 — 관리자(/manage → 팝업)에서 등록한 공개 항목을 최대 3개 표시
//  · 카드별 × : 브라우저를 닫을 때까지 숨김
//  · 오늘 하루 보지 않기 : 오늘 자정까지 숨김 (새 현장이 추가되면 다시 표시)
// ============================================================
(function(){
  const MAX = 3; // 문구 등장을 기다리지 않고 접속 즉시 표시 (바로 다른 메뉴로 넘어가는 방문자가 많음)
  const HIDE_KEY = 'ynp_pop_hide', CLOSED_KEY = 'ynp_pop_closed';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl = u => /^(https?:\/\/|\/(?!\/)|blob:)/i.test(u || '') ? String(u).replace(/["'()\\\s]/g, encodeURIComponent) : '';

  // 카드 HTML (관리자 미리보기와 공용)
  window.ynpPopupCard = function(r, closable){
    const img = safeUrl(r.image_url);
    const partner = [r.partner_label, r.partner_name].filter(Boolean).join(' ');
    return `<article class="ynp-pop-card" data-id="${esc(r.id)}">
      <div class="ynp-pop-img" role="img" aria-label="${esc(r.project_name)}"${img ? ` style="background-image:url('${img}')"` : ''}></div>
      <div class="ynp-pop-txt">
        <p class="t">${esc(r.project_name)}</p>
        ${r.subtitle ? `<p>${esc(r.subtitle)}</p>` : ''}
        ${r.scale ? `<p class="n">${esc(r.scale)}</p>` : ''}
        ${partner ? `<p>${esc(partner)}</p>` : ''}
      </div>
      ${closable ? `<button type="button" class="ynp-pop-x" aria-label="${esc(r.project_name)} 닫기">×</button>` : ''}
    </article>`;
  };

  const hero = document.getElementById('main-hero');
  if (!hero || !window.ynpDB) return;

  const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch (e) { return null; } };
  const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch (e) {} };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate(); };

  (async function(){
    const { data, error } = await window.ynpDB.listPopups(MAX);
    const noPop = () => document.body.classList.remove('has-pop');   // index.html 에서 미리 잡아 둔 자리 되돌리기
    if (error) { console.warn('[YNP] popup', error.message); return noPop(); }
    const hide = read(localStorage, HIDE_KEY);
    const hidden = hide && hide.day === today() ? hide.ids || [] : [];
    const closed = read(sessionStorage, CLOSED_KEY) || [];
    const all = data || [];
    write(localStorage, 'ynp_pop_ids', all.map(r => r.id));   // 다음 접속 때 문구 위치를 처음부터 맞추는 데 사용
    if (all.every(r => hidden.includes(r.id))) return noPop();
    const rows = all.filter(r => !closed.includes(r.id));
    if (!rows.length) return noPop();

    document.body.classList.add('has-pop');
    const box = document.createElement('section');
    box.className = 'ynp-pop';
    box.setAttribute('aria-label', '신규 수주 현장');
    box.innerHTML = `<div class="ynp-pop-top"><b>신규 수주 현장</b><button type="button" class="ynp-pop-today">오늘 하루 보지 않기</button></div>
      <div class="ynp-pop-row">${rows.map(r => window.ynpPopupCard(r, true)).join('')}</div>`;
    hero.appendChild(box);

    const close = () => { box.remove(); document.body.classList.remove('has-pop'); };
    box.addEventListener('click', e => {
      if (e.target.closest('.ynp-pop-today')) {
        write(localStorage, HIDE_KEY, { day: today(), ids: all.map(r => r.id) });
        return close();
      }
      const x = e.target.closest('.ynp-pop-x');
      if (!x) return;
      const card = x.closest('.ynp-pop-card');
      closed.push(Number(card.dataset.id));
      write(sessionStorage, CLOSED_KEY, closed);
      card.remove();
      if (!box.querySelector('.ynp-pop-card')) close();
    });
  })();
})();
