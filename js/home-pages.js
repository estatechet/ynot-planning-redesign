// ============================================================
// 메인: 스크롤 한 번에 한 화면씩 이동 (PC 전용)
//  · 화면 단위 = [data-pg]. 화면보다 긴 영역은 잘리지 않게 중간·아래쪽에서 한 번 더 멈춤
//  · 실제 문서 스크롤을 그대로 쓰므로 등장 효과, 상단 메뉴, 맨 위로 버튼은 기존대로 동작
//  · 휴대폰·태블릿, 아주 낮은 창, '동작 줄이기' 설정에서는 일반 스크롤
// ============================================================
(function(){
  const pages = [...document.querySelectorAll('[data-pg]')];
  if (!pages.length) return;
  const DURATION = 1000;      // 한 화면 넘어가는 시간(ms)
  const REST = 250;           // 도착 후 잠깐 멈추는 시간(ms)
  const usable = matchMedia('(min-width:1025px) and (min-height:560px) and (hover:hover) and (prefers-reduced-motion:no-preference)');
  const root = document.documentElement;
  const apply = () => root.classList.toggle('pg-on', usable.matches);
  apply(); usable.addEventListener('change', apply);

  const jump = y => window.scrollTo({ top: y, behavior: 'instant' });
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  // 멈출 위치 목록 — 영역 높이가 바뀔 수 있어 매번 계산
  function stops(){
    const vh = window.innerHeight, max = root.scrollHeight - vh, out = [];
    pages.forEach(p => {
      if (!p.offsetParent && getComputedStyle(p).display === 'none') return;
      const r = p.getBoundingClientRect(), top = r.top + window.scrollY, extra = r.height - vh;
      out.push(top);
      if (extra > 24) {
        const n = Math.ceil(extra / (vh * .8));
        for (let i = 1; i <= n; i++) out.push(top + extra * i / n);
      }
    });
    return [...new Set(out.map(y => Math.round(Math.min(Math.max(y, 0), max))))].sort((a, b) => a - b);
  }

  let raf = 0, moving = false, restUntil = 0;
  function stop(){ cancelAnimationFrame(raf); moving = false; }
  function moveTo(y){
    const from = window.scrollY, begin = performance.now();
    moving = true;
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - begin) / DURATION));
      jump(from + (y - from) * ease(t));
      if (t < 1) raf = requestAnimationFrame(step);
      else { moving = false; restUntil = performance.now() + REST; }
    };
    raf = requestAnimationFrame(step);
  }
  function go(dir){
    const now = window.scrollY, list = stops();
    const y = dir > 0 ? list.find(s => s > now + 24) : list.reverse().find(s => s < now - 24);
    if (y !== undefined) moveTo(y);
  }

  let lastTime = 0, lastSize = 0;
  window.addEventListener('wheel', e => {
    if (!usable.matches || e.ctrlKey || e.shiftKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    e.preventDefault();
    const now = performance.now(), size = Math.abs(e.deltaY) * (e.deltaMode ? 40 : 1);
    // 터치패드는 손을 뗀 뒤에도 점점 약해지는 신호가 이어짐 → 새로 민 것만 인정
    const fresh = now - lastTime > 140 || size > lastSize * 1.4 || (size >= 100 && size === lastSize);
    lastTime = now; lastSize = size;
    if (moving || now < restUntil || !fresh) return;
    go(Math.sign(e.deltaY));
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (!usable.matches || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (e.key === ' ' && e.target.closest('a,button')) return;
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
    if (!dir) { if (e.key === 'Home' || e.key === 'End' || e.key === 'Tab') stop(); return; }
    e.preventDefault();
    if (!moving && performance.now() >= restUntil) go(dir);
  });
  // 스크롤바·맨 위로 버튼 등을 누르면 진행 중이던 이동을 멈추고 양보
  window.addEventListener('pointerdown', stop);
})();
