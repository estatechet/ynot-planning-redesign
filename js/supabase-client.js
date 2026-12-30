// ============================================================
// 공통 Supabase 클라이언트
// 페이지에서 사용:
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
//   <script src="js/supabase-config.js"></script>
//   <script src="js/supabase-client.js"></script>
//   → window.ynpClient, window.ynpAuth, window.ynpDB 사용
// ============================================================
(function(){
  if (!window.supabase || !window.YNP_SUPABASE) {
    console.error('[YNP] supabase-js 또는 supabase-config.js 가 로드되지 않았습니다.');
    return;
  }

  const client = window.supabase.createClient(
    window.YNP_SUPABASE.url,
    window.YNP_SUPABASE.anonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

  window.ynpClient = client;

  // ── 인증 헬퍼 (아이디 기반 — 내부적으로 username@ynp.kr 가짜 이메일 사용)
  // ※ Supabase 가 .local 같은 reserved TLD 를 거부하므로 실제 TLD 사용
  const USERNAME_DOMAIN = '@ynp.kr';
  const toEmail = u => String(u || '').trim().toLowerCase() + USERNAME_DOMAIN;

  // ── 인증 헬퍼: 관리자 콘솔(/manage)에서만 사용. 공개 회원가입 UI는 없음.
  window.ynpAuth = {
    async signIn({ username, password }) {
      return client.auth.signInWithPassword({ email: toEmail(username), password });
    },
    async signOut() {
      return client.auth.signOut();
    },
    async getUser() {
      const { data } = await client.auth.getUser();
      return data.user || null;
    },
    async getProfile() {
      const user = await this.getUser();
      if (!user) return null;
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      if (error) { console.warn('[YNP] profile fetch', error); return null; }
      return data;
    }
  };

  // ── DB 헬퍼 (자주 쓰는 쿼리)
  window.ynpDB = {
    // 보도자료
    async listPress({ search = '', page = 1, perPage = 20 } = {}) {
      const from = (page - 1) * perPage;
      const to = from + perPage - 1;
      let q = client.from('press_releases')
        .select('*', { count: 'exact' })
        .eq('is_pinned', false)
        .order('published_at', { ascending: false })
        .range(from, to);
      if (search) q = q.ilike('title', `%${search}%`);
      return q;
    },
    async listPinnedPress() {
      return client.from('press_releases')
        .select('*')
        .eq('is_pinned', true)
        .order('published_at', { ascending: false });
    },
    async listPressAdmin({ search = '', page = 1, perPage = 20 } = {}) {
      const from = (page - 1) * perPage;
      const to = from + perPage - 1;
      let q = client.from('press_releases')
        .select('*', { count: 'exact' })
        .order('is_pinned', { ascending: false })
        .order('published_at', { ascending: false })
        .range(from, to);
      if (search) q = q.ilike('title', `%${search}%`);
      return q;
    },
    // 메인 격주 리포트용 (최신 8건 중 js/home-report.js 가 형식에 맞는 것만 사용)
    async listReports() {
      return client.from('press_releases').select('id,title,published_at,file_url')
        .ilike('title', '%weekly%').order('published_at', { ascending: false }).order('id', { ascending: false }).limit(8);
    },
    async getPress(id) {
      return client.from('press_releases').select('*').eq('id', id).single();
    },
    async createPress(row) {
      return client.from('press_releases').insert(row).select().single();
    },
    async updatePress(id, patch) {
      return client.from('press_releases').update(patch).eq('id', id).select().single();
    },
    async deletePress(id) {
      return client.from('press_releases').delete().eq('id', id);
    },

    // 분양실적
    async listSales({ type } = {}) {
      let q = client.from('sales_results')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: false })
        .order('id', { ascending: false });
      if (type && type !== '전체') q = q.eq('type', type);
      return q;
    },
    // 메인 '숫자로 보는' 집계 + 최신 소식용
    async salesStats() {
      const PAGE = 1000, MAX_PAGES = 20;
      let all = [];
      for (let p = 0; p < MAX_PAGES; p++) {
        const { data, error } = await client.from('sales_results').select('id,project_name,description,display_order,created_at')
          .eq('is_published', true).order('id', { ascending: true })
          .range(p * PAGE, (p + 1) * PAGE - 1);
        if (error) return { data: null, error };
        all = all.concat(data || []);
        if (!data || data.length < PAGE) break;
      }
      return { data: all, error: null };
    },
    async consultingCount() {
      return client.from('consulting_results').select('id', { count: 'exact' }).eq('is_published', true).range(0, 0);
    },
    async listSalesAdmin() {
      return client.from('sales_results').select('*')
        .order('display_order', { ascending: false }).order('id', { ascending: false });
    },
    async createSales(row) {
      return client.from('sales_results').insert(row).select().single();
    },
    async updateSales(id, patch) {
      return client.from('sales_results').update(patch).eq('id', id).select().single();
    },
    async deleteSales(id) {
      return client.from('sales_results').delete().eq('id', id);
    },

    // 컨설팅실적 (PostgREST 기본 limit 1000 초과 대응 — 명시적으로 2000건)
    async listConsulting() {
      // PostgREST 기본 max-rows 1000 우회 — 페이지네이션으로 전체 fetch
      const PAGE = 1000, MAX_PAGES = 20;
      let all = [];
      for (let p = 0; p < MAX_PAGES; p++) {
        const { data, error } = await client.from('consulting_results').select('*')
          .eq('is_published', true)
          .order('display_order', { ascending: false }).order('id', { ascending: false })
          .range(p * PAGE, (p + 1) * PAGE - 1);
        if (error) return { data: null, error };
        if (!data || data.length === 0) break;
        all = all.concat(data);
        if (data.length < PAGE) break;
      }
      return { data: all, error: null };
    },
    async listConsultingAdmin() {
      const PAGE = 1000, MAX_PAGES = 20;
      let all = [];
      for (let p = 0; p < MAX_PAGES; p++) {
        const { data, error } = await client.from('consulting_results').select('*')
          .order('display_order', { ascending: false }).order('id', { ascending: false })
          .range(p * PAGE, (p + 1) * PAGE - 1);
        if (error) return { data: null, error };
        if (!data || data.length === 0) break;
        all = all.concat(data);
        if (data.length < PAGE) break;
      }
      return { data: all, error: null };
    },
    async createConsulting(row) {
      return client.from('consulting_results').insert(row).select().single();
    },
    async updateConsulting(id, patch) {
      return client.from('consulting_results').update(patch).eq('id', id).select().single();
    },
    async deleteConsulting(id) {
      return client.from('consulting_results').delete().eq('id', id);
    },

    // 메인 하단 팝업
    async listPopups(limit = 3) {
      return client.from('popups').select('*').eq('is_published', true)
        .order('display_order', { ascending: false }).order('id', { ascending: false }).limit(limit);
    },
    async listPopupsAdmin() {
      return client.from('popups').select('*')
        .order('display_order', { ascending: false }).order('id', { ascending: false });
    },
    async createPopup(row) {
      return client.from('popups').insert(row).select().single();
    },
    async updatePopup(id, patch) {
      return client.from('popups').update(patch).eq('id', id).select().single();
    },
    async deletePopup(id) {
      return client.from('popups').delete().eq('id', id);
    },

    // 회사연혁
    async listHistory() {
      return client.from('company_history').select('*').eq('is_published', true)
        .order('year', { ascending: false }).order('display_order', { ascending: false }).order('id', { ascending: false });
    },
    async listHistoryAdmin() {
      return client.from('company_history').select('*')
        .order('year', { ascending: false }).order('display_order', { ascending: false }).order('id', { ascending: false });
    },
    async createHistory(row) {
      return client.from('company_history').insert(row).select().single();
    },
    async updateHistory(id, patch) {
      return client.from('company_history').update(patch).eq('id', id).select().single();
    },
    async deleteHistory(id) {
      return client.from('company_history').delete().eq('id', id);
    },

    // ── Inquiries (상담 문의) ────────────────────────────────
    async createInquiry(row) {
      return client.from('inquiries').insert(row).select().single();
    },
    async listInquiries({ status = '', search = '', page = 1, perPage = 30 } = {}) {
      const from = (page - 1) * perPage;
      const to = from + perPage - 1;
      let q = client.from('inquiries')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      if (status) q = q.eq('status', status);
      if (search) q = q.or(`name.ilike.%${search}%,phone.ilike.%${search}%,message.ilike.%${search}%`);
      return q;
    },
    async getInquiry(id) {
      return client.from('inquiries').select('*').eq('id', id).single();
    },
    async updateInquiry(id, patch) {
      return client.from('inquiries').update(patch).eq('id', id).select().single();
    },
    async deleteInquiry(id) {
      return client.from('inquiries').delete().eq('id', id);
    }
  };

  // ── Storage 헬퍼
  window.ynpStorage = {
    getPublicUrl(bucket, path) {
      const { data } = client.storage.from(bucket).getPublicUrl(path);
      return data.publicUrl;
    },
    async upload(bucket, path, file) {
      return client.storage.from(bucket).upload(path, file, {
        cacheControl: '3600', upsert: true
      });
    },
    async remove(bucket, paths) {
      return client.storage.from(bucket).remove(Array.isArray(paths) ? paths : [paths]);
    }
  };
})();
