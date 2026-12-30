// ============================================================
// 메인 격주 리포트 — 보도자료에 등록된 최신 Biweekly Report 를 자동 표시
//  · 제목 형식: 'Biweekly Report 443호 (기사1 / 기사2 / 기사3)'
//  · 표지: 관리자 화면이 PDF 첫 장을 '<PDF 주소>.jpg' 로 저장 → 없으면 img/report/<호수>.jpg → 없으면 글자 표지
// ============================================================
(function(){
  // 보도자료 1건 → { no, topics, date, url } (리포트가 아니면 null). 관리자 화면과 공용
  window.ynpParseReport = r => {
    const m = String(r.title || '').trim().match(/^(?:bi)?weekly\s*repo+rt\s*(\d+)\s*호?\s*(.*)$/i);
    if (!m) return null;
    const body = m[2].replace(/^\(\s*/, '').replace(m[2].startsWith('(') ? /\)\s*$/ : /$^/, '').trim();
    return {
      no: Number(m[1]),
      topics: body.split(/\s+\/\s*|\s*\/\s+/).map(s => s.trim()).filter(Boolean),
      date: String(r.published_at || '').slice(0, 10).replace(/-/g, '. '),
      published: String(r.published_at || ''),
      url: /^(https?:\/\/|\/(?!\/))/i.test(r.file_url || '') ? r.file_url : ''
    };
  };
  // 최신순 정렬 (같은 날이면 호수가 큰 것 먼저), 파일이 있는 것만
  window.ynpLatestReports = rows => rows.map(window.ynpParseReport).filter(r => r && r.url && r.topics.length)
    .sort((a, b) => b.published.localeCompare(a.published) || b.no - a.no);

  const box = document.getElementById('homeReport');
  if (!box || !window.ynpDB) return;
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const link = (cls, href) => { const a = make('a', cls); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };

  function setCover(holder, r){
    const text = make('div', 'rpt-cover-text');
    text.append(make('b', '', 'Biweekly Report'), make('span', '', `${r.no}호`), make('span', '', r.date));
    holder.append(text);
    const sources = [/\.pdf$/i.test(r.url) ? r.url + '.jpg' : '', `/img/report/${r.no}.jpg`].filter(Boolean);
    const next = () => {
      const src = sources.shift(); if (!src) return;
      const img = new Image();
      img.alt = `Biweekly Report ${r.no}호 표지`;
      img.onload = () => holder.replaceChildren(img);
      img.onerror = next;
      img.src = src;
    };
    next();
  }

  window.ynpDB.listReports().then(({ data, error }) => {
    const list = error || !data ? [] : window.ynpLatestReports(data);
    if (!list.length) return;               // 조회 실패 시 영역을 숨긴 채로 둠
    const [now, ...past] = list;
    box.querySelector('[data-no]').textContent = now.no;
    box.querySelector('[data-date]').textContent = now.date;
    box.querySelector('[data-open]').href = now.url;
    box.querySelector('[data-topics]').replaceChildren(...now.topics.slice(0, 4).map(t => make('li', '', t)));
    const cover = link('rpt-cover', now.url); cover.setAttribute('aria-label', `Biweekly Report ${now.no}호 보기`);
    setCover(cover, now);
    box.querySelector('[data-cover]').replaceChildren(cover);
    box.querySelector('[data-past]').replaceChildren(...past.slice(0, 3).map(r => {
      const a = link('', r.url);
      a.append(make('b', '', `${r.no}호`), make('span', '', r.topics[0]), make('i', '', r.date));
      return a;
    }));
    box.hidden = false;
  }).catch(() => {});
})();
