// ============================================================
// 숫자로 보는 와이낫플래닝 — 관리자에 등록된 공개 실적으로 자동 계산
//  · 분양대행 프로젝트 = 분양실적 건수, 컨설팅 실적 = 컨설팅실적 건수
//  · 분양 세대수 = 분양실적 설명에 적힌 'N세대', 'N실', 'N호실' 의 합
//  · 축적된 노하우 = 올해 - 창립연도(2009)
//  · 최신 소식 = 설명의 연월(예: 2026.12)이 최근인 분양실적 3건
//  · 조회에 실패하면 index.html 에 적힌 내용을 그대로 표시
// ============================================================
(function(){
  const FOUNDED = 2009;

  // 설명에서 세대·호실 수 합계 (관리자 화면 안내와 공용). '2026 실적' 같은 문구는 제외
  window.ynpCountUnits = desc => [...String(desc || '').matchAll(/(\d[\d,]*)\s*(?:세대|호실|실(?!적|내|제|시|험))/g)]
    .reduce((sum, m) => sum + Number(m[1].replace(/,/g, '')), 0);

  // 실적 1건 → 최신 소식 카드 내용. 설명 형식: '620세대 | 서울특별시 서대문구 | 2026.12'
  const toNews = r => {
    const desc = String(r.description || ''), name = String(r.project_name || '').trim();
    const parts = desc.split(/[|\n]/).map(s => s.trim()).filter(Boolean);
    const isDate = s => /^(?:19|20)\d{2}\s*[.\-]/.test(s);
    const m = desc.match(/((?:19|20)\d{2})\s*[.\-]\s*(0?[1-9]|1[0-2])(?!\d)/) || String(r.created_at || '').match(/^(\d{4})-(\d{2})/);
    const kind = /입주대행/.test(desc + name) ? '입주대행' : /컨설팅/.test(desc) ? '컨설팅' : '분양대행';
    const info = parts.filter(s => !isDate(s) && !/컨설팅 참여/.test(s)).slice(0, 2).join(', ');
    return {
      ym: m ? m[1] + '. ' + m[2].padStart(2, '0') : '',
      kind,
      title: name + (kind === '컨설팅' || name.includes(kind) ? '' : ' ' + kind) + (info ? ` (${info})` : '')
    };
  };

  const renderNews = rows => {
    const items = document.querySelectorAll('.news-list .news-item');
    const news = rows.map(r => ({ ...toNews(r), r })).sort((a, b) => b.ym.localeCompare(a.ym)
      || String(b.r.created_at).localeCompare(String(a.r.created_at))
      || b.r.display_order - a.r.display_order || b.r.id - a.r.id);
    if (news.length < items.length) return;
    items.forEach((item, i) => {
      item.querySelector('.news-tag').textContent = news[i].kind;
      item.querySelector('.news-date').textContent = news[i].ym;
      item.querySelector('h3').textContent = news[i].title;
    });
  };

  const el = name => document.querySelector(`.stat-number[data-stat="${name}"]`);
  if (!el('projects')) return;

  const set = (name, value) => {
    const node = el(name);
    if (!node || !(value > 0) || Number(node.dataset.target) === value) return;
    node.dataset.target = value;                       // 아직 안 보였으면 이 값으로 굴러감
    if (node.textContent !== '0') node.textContent = value.toLocaleString('ko-KR'); // 이미 표시됐으면 교체
  };

  set('years', new Date().getFullYear() - FOUNDED);
  if (!window.ynpDB) return;

  window.ynpDB.salesStats().then(({ data, error }) => {
    if (error || !data) return;
    set('projects', data.length);
    set('units', data.reduce((sum, r) => sum + window.ynpCountUnits(r.description), 0));
    renderNews(data);
  }).catch(() => {});
  window.ynpDB.consultingCount().then(({ count, error }) => { if (!error) set('consulting', count); }).catch(() => {});
})();
