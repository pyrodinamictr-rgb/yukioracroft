'use strict';

/**
 * YUKIORA CORE ENGINE — State, API Client, RBAC, Navigation, SSE & Modals
 */
window.Yukiora = (() => {
  const icon = window.YukioraIcons;

  const NAV_CATEGORIES = [
    {
      id: 'overview',
      label: 'OVERVIEW',
      items: [
        { id: 'overview', label: 'Genel Bakış', icon: 'layout-dashboard', desc: 'Sunucu metrikleri, analitik grafikler ve canlı akış' },
        { id: 'system-health', label: 'Sistem Sağlığı', icon: 'activity', desc: 'CPU, bellek, event loop gecikmesi ve önbellek yönetimi' }
      ]
    },
    {
      id: 'security',
      label: 'SECURITY',
      items: [
        { id: 'security', label: 'Güvenlik & Anti-Nuke', icon: 'shield', desc: 'Güvenlik skoru, acil panik kilidi, Anti-Raid ve Anti-Nuke' },
        { id: 'hesap-yasi', label: 'Captcha & Anti-Alt', icon: 'user-check', desc: 'Görsel Captcha kalkanı ve yeni hesap yaş denetimi' },
        { id: 'automod', label: 'AutoMod & DeepShield', icon: 'shield-alert', desc: 'Küfür, reklam, spam, caps ve link koruma filtreleri' },
        { id: 'honeypot', label: 'Honeypot Tuzağı', icon: 'bug', desc: 'Otomatik bot ve spam tuzağı kanalı' },
        { id: 'karaliste', label: 'Global Kara Liste', icon: 'ban', desc: 'Tüm sunucular ve dashboard genelinde kalıcı yasaklar' },
        { id: 'whitelist', label: 'Whitelist & Muafiyet', icon: 'shield-check', desc: 'Korumalardan muaf kullanıcı ve rol listesi' },
        { id: 'logs', label: 'Denetim Logları', icon: 'scroll-text', desc: 'Modüler log kanalları ve tek tıkla kurulum' }
      ]
    },
    {
      id: 'moderation',
      label: 'MODERATION',
      items: [
        { id: 'moderation', label: 'Hızlı Moderasyon', icon: 'gavel', desc: 'Ban, kick, susturma, uyarı, kanal kilidi ve mesaj temizleme' },
        { id: 'quarantine', label: 'Karantina & Mazeret', icon: 'lock', desc: 'Karantinadaki üyeler, mazeret talepleri ve tek tıkla tahliye paneli' },
        { id: 'punishments', label: 'Sicil Geçmişi', icon: 'file-warning', desc: 'Kullanıcı ceza geçmişi arama ve af işlemleri' },
        { id: 'staff-applications', label: 'Yetkili Başvuruları', icon: 'clipboard-check', desc: 'Yetkili aday başvurularını incele, onayla veya reddet' },
        { id: 'suggestions', label: 'Öneri Masası', icon: 'lightbulb', desc: 'Topluluk önerilerini yönet ve panel gönder' },
        { id: 'complaints', label: 'Şikayet Masası', icon: 'flag', desc: 'Üye şikayetlerini incele, durum güncelle ve kanala panel kur' }
      ]
    },
    {
      id: 'community',
      label: 'COMMUNITY',
      items: [
        { id: 'welcome', label: 'Hoş Geldin & Veda', icon: 'door-open', desc: 'Giriş/çıkış mesajları, şablon değişkenleri ve mod seçimi' },
        { id: 'registration', label: 'Kayıt & Otorol', icon: 'user-plus', desc: 'Üye/bot çoklu otorol ve kayıt rolleri' },
        { id: 'invites', label: 'Davet Takipçisi', icon: 'mail', desc: 'Davet liderlik tablosu ve davet paneli kurulumu' },
        { id: 'tag', label: 'Tag & Sembol', icon: 'tag', desc: 'Otomatik tag taraması, rol ve bildirim kanalı' },
        { id: 'counters', label: 'Canlı Sayaçlar', icon: 'bar-chart', desc: 'Ses kanalı canlı üye sayısı ve hedef sayaçları' },
        { id: 'leveling', label: 'Seviye & XP', icon: 'award', desc: 'Sohbet/ses XP liderliği, seviye ödül rolleri ve XP düzenleme' },
        { id: 'booster-renkler', label: 'Booster Renkleri', icon: 'palette', desc: 'Booster üyeler için özel renk rol paleti kurulumu' },
        { id: 'social', label: 'İtiraf & İlişki', icon: 'heart', desc: 'Anonim itiraf yönetimi, engeller ve evli çiftler' },
        { id: 'compliments', label: 'İltifat & Sohbet Oyunu', icon: 'message-square', desc: 'Otomatik iltifat havuzu ve sohbet bilgi yarışması' },
        { id: 'tickets', label: 'Destek Biletleri', icon: 'ticket', desc: 'Açık/kapalı ticket kayıtları ve ticket paneli kurulumu' }
      ]
    },
    {
      id: 'automation',
      label: 'AUTOMATION',
      items: [
        { id: 'autoresponder', label: 'Oto-Cevaplayıcı', icon: 'zap', desc: 'Tetikleyici kelime ve otomatik yanıt kuralları' },
        { id: 'custom-commands', label: 'Özel Komutlar', icon: 'terminal', desc: 'Medya, spoiler, cooldown ve ID izinli özel komutlar' },
        { id: 'sticky-messages', label: 'Sabit Mesajlar', icon: 'pin', desc: 'Kanalda her mesajın altında yenilenen sabit duyurular' },
        { id: 'button-roles', label: 'Buton Rolleri', icon: 'mouse-pointer-click', desc: 'Tıklanabilir self-rol buton panelleri' },
        { id: 'embed', label: 'Embed Stüdyosu', icon: 'layers', desc: 'Canlı önizlemeli Discord embed tasarlayıcı' },
        { id: 'bot-chat', label: 'Bot Mesaj Gönder', icon: 'send', desc: 'Bot adına herhangi bir kanala metin veya embed mesaj gönder' },
        { id: 'duyurular', label: 'Duyuru Zamanlayıcı', icon: 'megaphone', desc: 'İleri tarihli ve tekrarlayan otomatik duyurular' },
        { id: 'partner', label: 'Partner Yönetimi', icon: 'handshake', desc: 'Partner sistemi, bekleyen talepler, desk ve raporlama' }
      ]
    },
    {
      id: 'economy',
      label: 'ECONOMY & GAMES',
      items: [
        { id: 'economy', label: 'Ekonomi & Borsa', icon: 'coins', desc: 'Sunucu zenginler sıralaması ve ekonomi ayarları' },
        { id: 'market', label: 'Özel Market', icon: 'shopping-bag', desc: 'Sunucu market ürünleri ve ekipman kataloğu' },
        { id: 'entertainment', label: 'Eğlence & Macera', icon: 'gamepad', desc: 'Soygun, maden, balık, çiftlik ve borsa oyun motorları' },
        { id: 'casino-sans', label: 'Kumarhane & Şans', icon: 'dice', desc: 'Şans takviyeleri, şans kasaları ve sezon sıralaması' },
        { id: 'giveaways', label: 'Çekiliş Masası', icon: 'gift', desc: 'Çekiliş başlatma, sonlandırma ve yeniden çekme' },
        { id: 'counting', label: 'Sayı Sayma Oyunu', icon: 'hash', desc: 'Sayı sayma kanalı ve güncel rekor ayarları' }
      ]
    },
    {
      id: 'media',
      label: 'MEDIA & VOICE',
      items: [
        { id: 'jtc', label: 'Özel Oda Sistemi', icon: 'mic', desc: 'Lobi/kategori, zil & kilit muafiyetleri (rol/ID), aktif odalar ve hafıza kasası' },
        { id: 'voice-manager', label: 'Canlı Ses Monitörü', icon: 'headphones', desc: 'Ses kanallarındaki üyeleri canlı izle ve yönet' },
        { id: 'music', label: 'Müzik Çalar', icon: 'music', desc: 'Kuyruk, radyo istasyonları, filtreler, şarkı sözleri ve kontrol' }
      ]
    },
    {
      id: 'admin',
      label: 'SYSTEM & ADMIN',
      items: [
        { id: 'system-permissions', label: 'Sistem Yetkileri', icon: 'key', desc: 'Kullanıcı bazlı özel sistem ve komut erişimleri' },
        { id: 'dashboard-users', label: 'Panel Kullanıcıları', icon: 'users', desc: 'Web panel hesapları ve sekme bazlı RBAC yetkilendirme' },
        { id: 'emoji-manager', label: 'Emoji Asset Manager', icon: 'palette', desc: '2000 Application Emoji galerisi, sağlık denetimi ve registry' },
        { id: 'backups', label: 'Yedekleme & Afet', icon: 'hard-drive', desc: 'Sunucu snapshot yedekleme, geri yükleme ve SQL dump' },
        { id: 'kurulum', label: 'Kurulum & Marka', icon: 'sliders', desc: 'Tek tıkla modüler kurulum ve white-label marka ayarları' },
        { id: 'developer', label: 'Geliştirici Konsolu', icon: 'code', desc: 'Geliştirici araçları, SQL konsolu ve dosya gezgini' }
      ]
    }
  ];

  const ALL_ITEMS = NAV_CATEGORIES.flatMap(c => c.items.map(i => ({ ...i, categoryId: c.id, categoryLabel: c.label })));

  function loadJsonLS(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
  }

  const state = {
    session: null,
    guilds: [],
    guildId: localStorage.getItem('yukiora_last_guild') || null,
    guildData: null,
    status: null,
    activeTab: 'overview',
    favorites: loadJsonLS('yukiora_favorites_v2', ['overview', 'security', 'custom-commands']),
    collapsedCats: loadJsonLS('yukiora_collapsed_cats_v2', {}),
    searchQuery: '',
    sse: null,
    sseConnected: false,
    telemetryHistory: [],
    events: [],
    views: new Map()
  };

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNum(n) {
    return Number(n || 0).toLocaleString('tr-TR');
  }

  function formatDate(d) {
    if (!d) return '—';
    try { return new Date(d).toLocaleString('tr-TR'); } catch { return String(d); }
  }

  function getSavedToken() {
    const params = new URLSearchParams(window.location.search);
    const urlTok = params.get('token');
    if (urlTok) {
      localStorage.setItem('yukiora_token', urlTok);
      window.history.replaceState({}, '', window.location.pathname);
    }
    return localStorage.getItem('yukiora_token') || '';
  }

  function toast(message, type = 'info') {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    const ic = type === 'success' ? 'check' : type === 'error' ? 'shield-alert' : type === 'warning' ? 'file-warning' : 'activity';
    el.innerHTML = `<span style="margin-top:2px;flex-shrink:0;">${icon(ic, 15)}</span><span style="flex:1;">${esc(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 200ms ease';
      setTimeout(() => el.remove(), 220);
    }, 3800);
  }

  async function api(url, options = {}) {
    const token = localStorage.getItem('yukiora_token');
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData) && !options.rawBody && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(url, { ...options, headers });
    if (res.status === 401 && !url.includes('/api/auth/')) {
      localStorage.removeItem('yukiora_token');
      window.location.href = '/login.html';
      return { success: false, error: 'Oturum süresi doldu.' };
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return await res.json();
    }
    const text = await res.text();
    return { success: res.ok, raw: text };
  }

  function canAccessTab(tabId) {
    if (!tabId) return false;
    const s = state.session;
    if (!s) return true;
    if (s.role === 'partner_only') return tabId === 'partner';
    if (s.isAdmin || s.role === 'admin') return true;
    const allowed = new Set(s.allowedTabs || []);
    if (allowed.has('*')) return true;
    if (tabId === 'overview') return true;
    return allowed.has(tabId);
  }

  function saveAccountToLocal(sessionData) {
    if (!sessionData?.token) return;
    let list = loadJsonLS('yukiora_saved_accounts', []);
    list = list.filter(a => a.user !== sessionData.user);
    list.unshift({
      user: sessionData.user,
      displayName: sessionData.displayName || sessionData.user,
      roleTitle: sessionData.roleTitle || 'Yetkili',
      token: sessionData.token
    });
    localStorage.setItem('yukiora_saved_accounts', JSON.stringify(list.slice(0, 8)));
  }

  function channelOptions(type = 'text', selectedId = '', emptyLabel = 'Kanal seçilmedi') {
    const list = state.guildData?.channels?.[type] || [];
    const prefix = type === 'voice' ? '🔊 ' : type === 'categories' ? '📁 ' : '# ';
    let html = `<option value="">${esc(emptyLabel)}</option>`;
    for (const c of list) {
      const sel = String(c.id) === String(selectedId || '') ? 'selected' : '';
      html += `<option value="${esc(c.id)}" ${sel}>${esc(prefix + c.name)}</option>`;
    }
    return html;
  }

  function roleOptions(selectedId = '', emptyLabel = 'Rol seçilmedi') {
    const list = state.guildData?.roles || [];
    let html = `<option value="">${esc(emptyLabel)}</option>`;
    for (const r of list) {
      const sel = String(r.id) === String(selectedId || '') ? 'selected' : '';
      html += `<option value="${esc(r.id)}" ${sel}>@${esc(r.name)}</option>`;
    }
    return html;
  }

  function pageHeader(title, subtitle = '', actionsHtml = '') {
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${title}</h1>
          ${subtitle ? `<p class="page-subtitle">${esc(subtitle)}</p>` : ''}
        </div>
        ${actionsHtml ? `<div class="page-actions">${actionsHtml}</div>` : ''}
      </div>
    `;
  }

  function registerView(tabId, handler) {
    state.views.set(tabId, handler);
  }

  function toggleFavorite(tabId) {
    const idx = state.favorites.indexOf(tabId);
    if (idx >= 0) state.favorites.splice(idx, 1);
    else state.favorites.unshift(tabId);
    state.favorites = state.favorites.slice(0, 6);
    localStorage.setItem('yukiora_favorites_v2', JSON.stringify(state.favorites));
    renderSidebar();
    updateTopbarMeta();
  }

  function toggleCategory(catId) {
    state.collapsedCats[catId] = !state.collapsedCats[catId];
    localStorage.setItem('yukiora_collapsed_cats_v2', JSON.stringify(state.collapsedCats));
    renderSidebar();
  }

  function updateTopbarMeta() {
    const item = ALL_ITEMS.find(i => i.id === state.activeTab) || ALL_ITEMS[0];
    const catEl = document.getElementById('crumbCat');
    const pageEl = document.getElementById('crumbPage');
    const favBtn = document.getElementById('topbarFavBtn');
    if (catEl) catEl.textContent = item.categoryLabel;
    if (pageEl) pageEl.textContent = item.label;
    if (favBtn) {
      const isFav = state.favorites.includes(item.id);
      favBtn.style.color = isFav ? 'var(--status-warning)' : 'var(--text-muted)';
      favBtn.title = isFav ? 'Favorilerden çıkar' : 'Favorilere sabitle';
    }
  }

  function renderSidebar() {
    const navEl = document.getElementById('sidebarNav');
    if (!navEl) return;
    const q = state.searchQuery.trim().toLowerCase();
    let html = '';

    // Pinned Favorites Section (when not searching)
    if (!q && state.favorites.length > 0 && state.session?.role !== 'partner_only') {
      const favItems = state.favorites
        .map(id => ALL_ITEMS.find(i => i.id === id))
        .filter(i => i && canAccessTab(i.id));
      if (favItems.length > 0) {
        html += `<div class="nav-category">
          <div class="nav-category-btn" style="cursor:default;"><span>FAVORİLER</span></div>
          <div class="nav-category-items">`;
        for (const item of favItems) {
          const active = item.id === state.activeTab ? 'active' : '';
          html += `
            <button type="button" class="nav-item ${active}" data-tab="${item.id}" data-tooltip="${esc(item.label)}">
              <span class="nav-item-icon">${icon(item.icon, 15)}</span>
              <span class="nav-item-label">${esc(item.label)}</span>
            </button>`;
        }
        html += `</div></div>`;
      }
    }

    for (const cat of NAV_CATEGORIES) {
      const visibleItems = cat.items.filter(item => {
        if (!canAccessTab(item.id)) return false;
        if (!q) return true;
        return item.label.toLowerCase().includes(q) || item.id.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
      });
      if (visibleItems.length === 0) continue;

      const isCollapsed = !q && Boolean(state.collapsedCats[cat.id]);
      html += `<div class="nav-category ${isCollapsed ? 'collapsed' : ''}" data-cat="${cat.id}">
        <button type="button" class="nav-category-btn" data-toggle-cat="${cat.id}">
          <span>${esc(cat.label)}</span>
          <span class="cat-chevron">${icon('chevron-down', 13)}</span>
        </button>
        <div class="nav-category-items">`;

      for (const item of visibleItems) {
        const active = item.id === state.activeTab ? 'active' : '';
        const isFav = state.favorites.includes(item.id);
        html += `
          <button type="button" class="nav-item ${active}" data-tab="${item.id}" data-tooltip="${esc(item.label)}">
            <span class="nav-item-icon">${icon(item.icon, 15)}</span>
            <span class="nav-item-label">${esc(item.label)}</span>
            <span class="nav-fav-btn ${isFav ? 'is-fav' : ''}" data-fav="${item.id}" title="Favori">
              ${icon('star', 12)}
            </span>
          </button>`;
      }
      html += `</div></div>`;
    }

    navEl.innerHTML = html || `<div class="empty-state" style="padding:20px 10px;">Eşleşen sekme yok.</div>`;

    navEl.querySelectorAll('[data-toggle-cat]').forEach(btn => {
      btn.addEventListener('click', () => toggleCategory(btn.getAttribute('data-toggle-cat')));
    });

    navEl.querySelectorAll('[data-fav]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(btn.getAttribute('data-fav'));
      });
    });

    navEl.querySelectorAll('.nav-item[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-tab')));
    });
  }

  async function navigate(tabId, skipHash = false) {
    if (!canAccessTab(tabId)) {
      toast('Bu modüle erişim yetkiniz bulunmamaktadır.', 'warning');
      return;
    }
    state.activeTab = tabId;
    if (!skipHash) window.location.hash = tabId;
    document.body.classList.remove('mobile-nav-open');
    renderSidebar();
    updateTopbarMeta();

    const ws = document.getElementById('workspaceBody');
    if (!ws) return;

    const handler = state.views.get(tabId);
    if (!handler) {
      ws.innerHTML = pageHeader('Modül Yükleniyor', 'Bu görünüm hazırlanıyor...') + `<div class="panel"><div class="empty-state">Görünüm bulunamadı: ${esc(tabId)}</div></div>`;
      return;
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
    ws.innerHTML = `<div class="empty-state" style="padding:60px 20px;"><span class="winter-loading-badge"><svg class="winter-spin-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="3.34" y1="7" x2="20.66" y2="17"/><line x1="20.66" y1="7" x2="3.34" y2="17"/></svg><span>Veriler yükleniyor...</span></span></div>`;
    try {
      const html = await handler.render();
      if (state.activeTab !== tabId) return; // guard against fast switching
      ws.innerHTML = html;
      if (typeof handler.mount === 'function') {
        await handler.mount(ws);
      }
      window.dispatchEvent(new CustomEvent('yukiora:navigated', { detail: { tabId, workspace: ws } }));
    } catch (err) {
      console.error(`[View Render Error: ${tabId}]`, err);
      ws.innerHTML = pageHeader('Hata Oluştu', tabId) + `<div class="panel"><div class="panel-body" style="color:var(--status-danger);">${esc(err.message)}</div></div>`;
    }
  }

  async function refreshCurrentView() {
    await Promise.allSettled([loadStatus(), loadGuildDetail(state.guildId)]);
    await navigate(state.activeTab, true);
    toast('Veriler güncellendi.', 'success');
  }

  async function loadStatus() {
    try {
      const res = await api('/api/status');
      if (res?.success) {
        state.status = res;
        const pingEl = document.getElementById('topPingText');
        const dotEl = document.getElementById('topStatusDot');
        const uptimeEl = document.getElementById('topUptimeText');
        if (pingEl) pingEl.textContent = `${res.bot?.ping ?? 0} ms`;
        if (dotEl) dotEl.classList.toggle('offline', !res.bot?.id);
        if (uptimeEl) uptimeEl.textContent = res.bot?.uptimeFormatted || '--';

        state.telemetryHistory.push({
          ts: Date.now(),
          ping: Number(res.bot?.ping ?? 0),
          rssMb: Number(res.system?.memoryRssMb ?? 0),
          heapUsedMb: Number(res.system?.memoryHeapUsedMb ?? 0)
        });
        if (state.telemetryHistory.length > 20) {
          state.telemetryHistory = state.telemetryHistory.slice(-20);
        }
      }
    } catch {}
  }

  async function loadGuilds() {
    const res = await api('/api/guilds');
    const select = document.getElementById('guildSelect');
    if (!res?.success) {
      if (select) select.innerHTML = `<option value="">Sunucular alınamadı</option>`;
      return;
    }
    state.guilds = res.guilds || [];
    if (state.guilds.length === 0) {
      if (select) select.innerHTML = `<option value="">Sunucu bulunamadı</option>`;
      return;
    }

    const assigned = state.session?.assignedGuild;
    let targetId = assigned || state.guildId;
    if (!state.guilds.some(g => g.id === targetId)) {
      targetId = state.guilds[0].id;
    }
    state.guildId = targetId;
    localStorage.setItem('yukiora_last_guild', targetId);

    if (select) {
      select.innerHTML = state.guilds.map(g =>
        `<option value="${esc(g.id)}" ${g.id === targetId ? 'selected' : ''}>${esc(g.name)}</option>`
      ).join('');
      select.disabled = Boolean(assigned);
    }
    updateGuildAvatar();
    await loadGuildDetail(targetId);
  }

  function updateGuildAvatar() {
    const g = state.guilds.find(x => x.id === state.guildId);
    const el = document.getElementById('guildAvatarBox');
    if (!el || !g) return;
    if (g.icon) {
      el.innerHTML = `<img src="${esc(g.icon)}" alt="" style="width:100%;height:100%;border-radius:6px;object-fit:cover;">`;
    } else {
      el.textContent = (g.name || 'Y').slice(0, 2).toUpperCase();
    }
  }

  async function loadGuildDetail(guildId) {
    if (!guildId) return;
    const res = await api(`/api/guild/${encodeURIComponent(guildId)}`);
    if (res?.success) {
      state.guildData = res;
    }
  }

  function initSSE() {
    if (state.sse) state.sse.close();
    const token = localStorage.getItem('yukiora_token') || '';
    const es = new EventSource(`/api/stream?token=${encodeURIComponent(token)}`);
    state.sse = es;
    const updateSseDot = (connected) => {
      state.sseConnected = connected;
      const dot = document.getElementById('topSseDot');
      const txt = document.getElementById('topSseText');
      if (dot) dot.classList.toggle('offline', !connected);
      if (txt) txt.textContent = connected ? 'SSE Canlı' : 'SSE Bekliyor';
    };
    es.onopen = () => updateSseDot(true);
    es.onerror = () => updateSseDot(false);
    es.onmessage = (ev) => {
      updateSseDot(true);
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'connected') return;
        state.events.unshift(msg);
        state.events = state.events.slice(0, 40);
        const feed = document.getElementById('liveEventFeed');
        if (feed && state.activeTab === 'overview') {
          window.dispatchEvent(new CustomEvent('yukiora:sse', { detail: msg }));
        }
      } catch {}
    };
  }

  function openModal(title, bodyHtml, footerHtml = '') {
    const bd = document.getElementById('globalModalBackdrop');
    const dlg = document.getElementById('globalModalDialog');
    if (!bd || !dlg) return;
    dlg.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">${esc(title)}</div>
        <button type="button" class="btn btn-ghost btn-icon" id="globalModalClose">${icon('x', 16)}</button>
      </div>
      <div class="panel-body" style="overflow-y:auto;">${bodyHtml}</div>
      ${footerHtml ? `<div class="panel-footer">${footerHtml}</div>` : ''}
    `;
    bd.classList.add('open');
    document.getElementById('globalModalClose')?.addEventListener('click', closeModal);
  }

  function closeModal() {
    document.getElementById('globalModalBackdrop')?.classList.remove('open');
  }

  function openCommandPalette() {
    const bd = document.getElementById('cmdPaletteBackdrop');
    const inp = document.getElementById('cmdPaletteInput');
    if (!bd || !inp) return;
    bd.classList.add('open');
    inp.value = '';
    renderCommandResults('');
    setTimeout(() => inp.focus(), 20);
  }

  function closeCommandPalette() {
    document.getElementById('cmdPaletteBackdrop')?.classList.remove('open');
  }

  function renderCommandResults(q) {
    const box = document.getElementById('cmdPaletteResults');
    if (!box) return;
    const term = q.trim().toLowerCase();
    const matches = ALL_ITEMS.filter(item => {
      if (!canAccessTab(item.id)) return false;
      if (!term) return true;
      return item.label.toLowerCase().includes(term) || item.desc.toLowerCase().includes(term) || item.categoryLabel.toLowerCase().includes(term);
    }).slice(0, 14);

    if (matches.length === 0) {
      box.innerHTML = `<div class="empty-state" style="padding:24px;">Sonuç bulunamadı.</div>`;
      return;
    }

    box.innerHTML = matches.map((m, idx) => `
      <button type="button" class="cmd-item ${idx === 0 ? 'selected' : ''}" data-cmd-tab="${m.id}">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span style="color:var(--accent-primary);display:flex;">${icon(m.icon, 16)}</span>
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:500;">${esc(m.label)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.desc)}</div>
          </div>
        </div>
        <span class="badge badge-neutral">${esc(m.categoryLabel)}</span>
      </button>
    `).join('');

    box.querySelectorAll('[data-cmd-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        closeCommandPalette();
        navigate(btn.getAttribute('data-cmd-tab'));
      });
    });
  }

  function openAccountSwitcher() {
    const accounts = loadJsonLS('yukiora_saved_accounts', []);
    const curr = state.session;
    const rows = accounts.map(acc => {
      const isCurrent = acc.user === curr?.user;
      return `
        <div class="setting-row" style="padding:10px 0;">
          <div class="setting-info">
            <div class="setting-name">${esc(acc.displayName)} <span class="mono" style="color:var(--text-muted);font-size:11px;">@${esc(acc.user)}</span></div>
            <div class="setting-help">${esc(acc.roleTitle)}</div>
          </div>
          ${isCurrent
            ? `<span class="badge badge-success">Aktif</span>`
            : `<button type="button" class="btn btn-secondary btn-sm" data-switch-token="${esc(acc.token)}">Geçiş Yap</button>`}
        </div>`;
    }).join('');

    openModal(
      'Hesap Değiştirici',
      `<div class="setting-list">${rows || '<div class="empty-state">Kayıtlı ek hesap yok.</div>'}</div>`,
      `<a href="/login.html" class="btn btn-primary btn-sm">Yeni Hesap Ekle</a>`
    );

    document.querySelectorAll('[data-switch-token]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tok = btn.getAttribute('data-switch-token');
        const res = await api('/api/auth/switch', { method: 'POST', body: JSON.stringify({ token: tok }) });
        if (res?.success) {
          localStorage.setItem('yukiora_token', res.token);
          window.location.reload();
        } else {
          toast(res?.error || 'Hesap değiştirilemedi.', 'error');
        }
      });
    });
  }

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('yukiora_token');
    window.location.href = '/login.html';
  }

  async function boot() {
    getSavedToken();
    const me = await api('/api/auth/me');
    if (!me?.success) {
      window.location.href = '/login.html';
      return;
    }
    state.session = me;
    saveAccountToLocal(me);

    // Update profile footer
    const nameEl = document.getElementById('footerUserName');
    const roleEl = document.getElementById('footerUserRole');
    const avatarEl = document.getElementById('footerUserAvatar');
    if (nameEl) nameEl.textContent = me.displayName || me.user;
    if (roleEl) roleEl.textContent = me.roleTitle || 'Yetkili';
    if (avatarEl) avatarEl.textContent = (me.displayName || me.user || 'Y').slice(0, 2).toUpperCase();

    // Restore sidebar collapsed state
    if (localStorage.getItem('yukiora_sidebar_collapsed') === '1') {
      document.body.classList.add('sidebar-collapsed');
    }

    // Bind static shell events
    document.getElementById('desktopCollapseBtn')?.addEventListener('click', () => {
      document.body.classList.toggle('sidebar-collapsed');
      localStorage.setItem('yukiora_sidebar_collapsed', document.body.classList.contains('sidebar-collapsed') ? '1' : '0');
    });
    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => document.body.classList.toggle('mobile-nav-open'));
    document.getElementById('sidebarBackdrop')?.addEventListener('click', () => document.body.classList.remove('mobile-nav-open'));

    const searchInp = document.getElementById('sidebarSearchInput');
    const searchClr = document.getElementById('sidebarSearchClear');
    searchInp?.addEventListener('input', () => {
      state.searchQuery = searchInp.value;
      searchClr?.classList.toggle('visible', Boolean(searchInp.value));
      renderSidebar();
    });
    searchClr?.addEventListener('click', () => {
      searchInp.value = '';
      state.searchQuery = '';
      searchClr.classList.remove('visible');
      renderSidebar();
    });

    document.getElementById('guildSelect')?.addEventListener('change', async (e) => {
      state.guildId = e.target.value;
      localStorage.setItem('yukiora_last_guild', state.guildId);
      updateGuildAvatar();
      await loadGuildDetail(state.guildId);
      await navigate(state.activeTab, true);
    });

    document.getElementById('topbarFavBtn')?.addEventListener('click', () => toggleFavorite(state.activeTab));
    document.getElementById('topbarRefreshBtn')?.addEventListener('click', refreshCurrentView);
    document.getElementById('cmdKTrigger')?.addEventListener('click', openCommandPalette);
    document.getElementById('btnSwitchAccount')?.addEventListener('click', openAccountSwitcher);
    document.getElementById('userProfileTrigger')?.addEventListener('click', openAccountSwitcher);
    document.getElementById('btnLogout')?.addEventListener('click', logout);
    document.getElementById('globalModalBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'globalModalBackdrop') closeModal();
    });
    document.getElementById('cmdPaletteBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'cmdPaletteBackdrop') closeCommandPalette();
    });
    document.getElementById('cmdPaletteInput')?.addEventListener('input', (e) => renderCommandResults(e.target.value));

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
      } else if (e.key === 'Escape') {
        closeCommandPalette();
        closeModal();
      }
    });

    await Promise.allSettled([loadStatus(), loadGuilds()]);
    initSSE();
    setInterval(loadStatus, 15000);

    // Determine initial route
    const hashTab = window.location.hash.replace('#', '').trim();
    let initialTab = 'overview';
    if (me.role === 'partner_only') {
      initialTab = 'partner';
    } else if (hashTab && canAccessTab(hashTab) && state.views.has(hashTab)) {
      initialTab = hashTab;
    } else if (!canAccessTab('overview')) {
      const first = ALL_ITEMS.find(i => canAccessTab(i.id));
      if (first) initialTab = first.id;
    }

    renderSidebar();
    await navigate(initialTab, true);
  }

  return {
    state,
    NAV_CATEGORIES,
    ALL_ITEMS,
    icon,
    esc,
    formatNum,
    formatDate,
    toast,
    api,
    canAccessTab,
    channelOptions,
    roleOptions,
    pageHeader,
    registerView,
    navigate,
    openModal,
    closeModal,
    reloadGuildData: () => loadGuildDetail(state.guildId),
    boot
  };
})();
