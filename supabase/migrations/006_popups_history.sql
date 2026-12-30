-- ============================================================
-- 006_popups_history: 메인 하단 팝업 + 회사연혁을 관리자 화면에서 관리
-- 적용: Supabase Dashboard → SQL Editor 에 붙여넣고 RUN (여러 번 실행해도 안전)
-- ============================================================

-- 1) 메인 하단 팝업
create table if not exists public.popups (
  id bigserial primary key,
  project_name text not null,          -- 현장명
  subtitle text,                       -- 사업 구분 (예: 근린생활시설 분양대행)
  scale text,                          -- 세대수/호실수
  partner_label text,                  -- 시공사 / 발주처 / 시행사
  partner_name text,
  image_url text,                      -- results 버킷 public URL
  display_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists popups_order_idx on public.popups (display_order desc, id desc);

-- 2) 회사연혁
create table if not exists public.company_history (
  id bigserial primary key,
  year int not null check (year between 1990 and 2100),
  content text not null,
  display_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists company_history_order_idx on public.company_history (year desc, display_order desc, id desc);

-- 3) 권한: 공개 항목은 누구나 조회, 쓰기는 관리자만 (분양실적과 동일)
alter table public.popups enable row level security;
alter table public.company_history enable row level security;

grant select on public.popups, public.company_history to anon, authenticated;
grant insert, update, delete on public.popups, public.company_history to authenticated;
grant usage, select on sequence public.popups_id_seq, public.company_history_id_seq to authenticated;

drop policy if exists "popups: 공개항목만 조회" on public.popups;
create policy "popups: 공개항목만 조회" on public.popups for select using (is_published or public.is_admin());
drop policy if exists "popups: 관리자만 INSERT" on public.popups;
create policy "popups: 관리자만 INSERT" on public.popups for insert with check (public.is_admin());
drop policy if exists "popups: 관리자만 UPDATE" on public.popups;
create policy "popups: 관리자만 UPDATE" on public.popups for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "popups: 관리자만 DELETE" on public.popups;
create policy "popups: 관리자만 DELETE" on public.popups for delete using (public.is_admin());
drop policy if exists "history: 공개항목만 조회" on public.company_history;
create policy "history: 공개항목만 조회" on public.company_history for select using (is_published or public.is_admin());
drop policy if exists "history: 관리자만 INSERT" on public.company_history;
create policy "history: 관리자만 INSERT" on public.company_history for insert with check (public.is_admin());
drop policy if exists "history: 관리자만 UPDATE" on public.company_history;
create policy "history: 관리자만 UPDATE" on public.company_history for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "history: 관리자만 DELETE" on public.company_history;
create policy "history: 관리자만 DELETE" on public.company_history for delete using (public.is_admin());

-- 4) 초기 데이터 (표가 비어 있을 때만)
insert into public.popups (project_name, subtitle, scale, partner_label, partner_name, image_url, display_order)
select * from (values
  ('창경궁 롯데캐슬 시그니처', '근린생활시설 분양대행', '20호실, 연면적 1,775.58㎡', '시공사', '롯데건설', '/img/popup/changgyeong.jpg', 3),
  ('홍제3구역', '주택재건축정비사업 분양대행', '620세대', '시공사', '현대건설', '/img/popup/hongje.jpg', 2),
  ('시흥사거리역', '역세권 활성화사업 분양대행', '아파트 200세대, 근린생활시설 21호실', '발주처', 'ST인터내셔널', '/img/popup/siheung.jpg', 1)
) as v where not exists (select 1 from public.popups);

insert into public.company_history (year, content, display_order)
select * from (values
  (2026, '창경궁 롯데캐슬 시그니처 근린생활시설 분양대행 (20호실, 연면적 1,775.58㎡)', 8),
  (2026, '영종 대방 디에트르 라메르Ⅰ 분양대행 (1,009세대)', 7),
  (2026, '힐스테이트 거제시그니처 분양대행 (1,963세대)', 6),
  (2026, '옥정중앙역 대방 디에트르 분양대행 (3,660세대)', 5),
  (2026, '안양 에버포레 자연&e편한세상 분양대행 (404세대)', 4),
  (2026, 'e편한세상 분당 퍼스트빌리지 분양대행 (1,400세대)', 3),
  (2026, '힐스테이트 평택화양 입주대행 (1,571세대)', 2),
  (2026, '빌리브 명지 듀클래스 오피스텔 분양대행 (1,083실)', 1),
  (2025, '더샵 동성로 센트리엘 입주대행 (392세대)', 9),
  (2025, '송도자이 더 스타 분양대행 (1,533세대)', 8),
  (2025, '송도자이 크리스탈오션 분양대행 (1,503세대)', 7),
  (2025, '힐스테이트 속초 분양대행 (925세대)', 6),
  (2025, '대전 하늘채 루시에르 분양대행 (998세대)', 5),
  (2025, '운정자이 퍼스트시티 분양대행 (920세대)', 4),
  (2025, '오포자이디오브 분양대행 (895세대)', 3),
  (2025, '오포자이오브제 분양대행 (927세대)', 2),
  (2025, 'e편한세상 대장 퍼스티움 분양대행 (1,640세대)', 1),
  (2024, '산성역 자이푸르지오 분양대행 (4,774세대)', 6),
  (2024, '양정 자이더샵 SK뷰 분양대행 (2,276세대)', 5),
  (2024, '서대문 센트럴 아이파크 분양대행 (827세대)', 4),
  (2024, '충남 내포신도시 디에트르 에듀시티 분양대행 (1,474세대)', 3),
  (2024, '롯데캐슬이스트폴 상업시설 분양대행 (21점포)', 2),
  (2024, '상봉역 유보라 퍼스트리브 오피스텔 분양대행 (196실)', 1),
  (2023, '평촌 센텀퍼스트 분양대행 (2,886세대)', 5),
  (2023, '김포 고촌 센트럴자이 분양대행 (1,297세대)', 4),
  (2023, '과천 제이드자이·DMC 한강자이 더 헤리티지 분양대행', 3),
  (2023, '힐스테이트 삼성 오피스텔 분양대행 (165실)', 2),
  (2023, '힐스테이트 세운센트럴 상업시설 분양대행 (156점포)', 1),
  (2022, '평택 화양지구 힐스테이트 분양대행 (1,571세대)', 4),
  (2022, '영종 SK뷰 오피스텔 분양대행 (432실)', 3),
  (2022, '구리 유탑 유블레스시티 분양대행 (695실)', 2),
  (2022, '세운3·4·5구역 힐스테이트 세운센트럴 상업시설 분양대행 (156점포)', 1),
  (2021, '홈플러스 광고 마케팅 위탁 운영대행 (521개)', 5),
  (2021, '서울 마포구 역세권 주거용 오피스텔(96세대) 분양대행', 4),
  (2021, '김포시 풍무동 현대아파트(520세대) 분양대행', 3),
  (2021, '수익형 부동산 오피스 업무시설 매각대행 경험 (2,100억)', 2),
  (2021, '와이낫플래닝 부동산 영업법인 추가 설립 (총 4개 법인)', 1),
  (2020, '경기도 광주시 도척 아파트 마케팅 용역 (134세대)', 4),
  (2020, '평택 브레인시티 주거용 오피스텔(230세대) 분양대행', 3),
  (2020, '수도권 일산 아파트 마케팅 용역 (270세대)', 2),
  (2020, '제주도 JDC 사업 일관 대행', 1),
  (2019, '서울 노원구 주거용 오피스텔(90세대) 분양대행', 4),
  (2019, '인천 검단신도시 아파트(348세대) 분양대행', 3),
  (2019, '용인 주거용 오피스텔(150세대) 분양대행', 2),
  (2019, '오피스텔 매각대행 경험 누적 (1,200억)', 1),
  (2018, '하남시 스타필드 분양지원 마케팅 용역 (현대건설, 2,060세대)', 5),
  (2018, '경기도 광주시 태전지구 주거용 오피스텔(230세대) 분양대행', 4),
  (2018, '평창올림픽 관련 강원도 일원 분양 및 마케팅 용역', 3),
  (2018, '건설업 등록 완료 (2018년 7월)', 2),
  (2018, '부동산 PF 및 신탁 관련 사업 경험 추가 누적', 1),
  (2017, '광주 삼천리 1·2차 아파트(618세대) 분양대행', 4),
  (2017, '하남시 감북지구 공동주택(500세대) 분양대행', 3),
  (2017, '경기도 화성시·남양주 주거용 오피스텔 분양대행', 2),
  (2017, '경기도 안성 아파트(100세대) 분양대행', 1),
  (2016, '경기도 여주 아파트(1,640세대) 분양대행', 4),
  (2016, 'EMPARK 부산 오피스텔(1,784세대) 분양대행', 3),
  (2016, '강원도 횡성 아파트(206세대) 분양대행', 2),
  (2016, '오피스텔 전문 분양대행사로 브랜드 정착', 1),
  (2015, '평택 고덕지구 복합개발 아파트(600세대) 분양대행', 4),
  (2015, '경기도 가평 아파트(350세대) / 연천(115세대) 분양대행', 3),
  (2015, '경기도 안성시 아파트(1,084세대) 분양대행', 2),
  (2015, '경기도 여주시 아파트(500세대) 분양대행', 1),
  (2014, '경기도 가평 아파트(1,084세대) 분양대행', 4),
  (2014, '제주도 BANA리조트 및 골프장 분양대행', 3),
  (2014, '경기도 파주 아파트(800세대) 분양대행', 2),
  (2014, '경기도 안성 서운 아파트(1,084세대) 분양대행', 1),
  (2011, '경기도 남양주 아파트(1,075세대) 분양대행', 2),
  (2011, '경기도 광주시 아파트(1,117세대) 분양대행', 1),
  (2010, '파주 아파트(약 700세대) 분양대행', 1),
  (2009, '(주)와이낫플래닝 창립', 2),
  (2009, '경기도 여주 약 1,500~1,700세대 분양대행 (첫 사업)', 1)
) as v where not exists (select 1 from public.company_history);

-- 새 표를 API 가 바로 인식하도록
notify pgrst, 'reload schema';
