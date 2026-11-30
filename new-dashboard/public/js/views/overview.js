'use strict';

(() => {
  const Y = window.Yukiora;
  const UI = window.YukioraUI;
  const { icon, esc, formatNum, pageHeader, api, toast } = Y;
  const ER = window.YukioraEmojiRenderer;

  let activityChart = null;
  let economyChart = null;
  let healthTelemetryChart = null;
  let healthPollTimer = null;

  const CHECK_POINTS_MAX = {
    'Anti-Nuke Savunması': 20,
    'AutoMod DeepShield (Küfür & Reklam)': 20,
    'AutoMod DeepShield': 20,
    'Honeypot Bot Tuzağı': 15,
    'Merkezi Güvenlik Logları': 15,
    'Kayıt Masası & Otorol': 15,
    'Felaket Kurtarma Yedeği': 15
  };

  function resolveModuleIcon(name = '') {
    const n = name.toLowerCase();
    if (n.includes('nuke')) return 'shield';
    if (n.includes('automod') || n.includes('deepshield')) return 'shield-alert';
    if (n.includes('honeypot')) return 'bug';
    if (n.includes('log')) return 'scroll-text';
    if (n.includes('kayıt') || n.includes('otorol')) return 'user-plus';
    if (n.includes('yedek')) return 'hard-drive';
    return 'shield-check';
  }

  function renderQuickActions() {
    const candidates = [
      { id: 'security', label: 'Güvenlik Merkezi', icon: 'shield' },
      { id: 'moderation', label: 'Hızlı Moderasyon', icon: 'gavel' },
      { id: 'logs', label: 'Denetim Logları', icon: 'scroll-text' },
      { id: 'system-health', label: 'Sistem Sağlığı', icon: 'activity' },
      { id: 'embed', label: 'Embed Stüdyosu', icon: 'layers' },
      { id: 'kurulum', label: 'Kurulum & Marka', icon: 'sliders' }
    ].filter(a => Y.canAccessTab(a.id));

    if (!candidates.length) return '';
    return `
      <div class="yk-qa-grid" style="margin-top:12px;">
        ${candidates.map(a => `
          <button type="button" class="yk-qa-btn" data-qa-tab="${esc(a.id)}">
            ${icon(a.icon, 14)}
            <span>${esc(a.label)}</span>
          </button>
        `).join('')}
      </div>`;
  }

  function renderEmojiAndActionsCard(emojiOverview, emojiList) {
    const qaHtml = renderQuickActions();
    if (emojiOverview && emojiOverview.capacity) {
      const cap = emojiOverview.capacity;
      const total = Number(cap.total || 0);
      const max = Math.max(1, Number(cap.max || 2000));
      const remaining = Math.max(0, Number(cap.remainingSlots ?? cap.remaining ?? (max - total)));
      const anim = Number(cap.animated || 0);
      const stat = Number(cap.static || Math.max(0, total - anim));
      const thumbs = (emojiList?.items || []).slice(0, 6).map(e =>
        `<span class="yk-emoji-mini-pill" title=":${esc(e.name)}:">${ER ? ER.createImgHtml(e, { size: 22, playAnimated: false }) : ''}</span>`
      ).join('');

      return `
        <div class="card-v3 panel bento-4">
          <div class="panel-header">
            <div>
              <div class="panel-title">${icon('palette', 15)} Application Emoji &amp; Hızlı Erişim</div>
              <div class="panel-desc">Kapasite: ${formatNum(total)} / ${formatNum(max)} (${formatNum(remaining)} boş slot)</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="ovGoEmojiBtn">Galeri</button>
          </div>
          <div class="panel-body">
            ${UI.linearProgress({
              value: total,
              max,
              label: 'Application Slot Kullanımı',
              sublabel: `${formatNum(total)} / ${formatNum(max)}`,
              mode: 'neutral',
              variant: 'segmented',
              segments: 12
            })}
            <div style="margin-top:12px;">
              ${UI.stackedProgress({
                total: Math.max(1, total),
                segments: [
                  { label: 'Statik (PNG)', value: stat, color: 'var(--status-info)' },
                  { label: 'Animasyonlu (GIF)', value: anim, color: 'var(--accent-primary)' }
                ]
              })}
            </div>
            ${thumbs ? `<div class="yk-emoji-mini-strip" style="margin-top:12px;">${thumbs}</div>` : ''}
            ${qaHtml}
          </div>
        </div>`;
    }

    const bot = Y.state.status?.bot || {};
    const sys = Y.state.status?.system || {};
    return `
      <div class="card-v3 panel bento-4">
        <div class="panel-header">
          <div>
            <div class="panel-title">${icon('zap', 15)} Hızlı İşlemler &amp; Köprü Durumu</div>
            <div class="panel-desc">Anlık oturum ve hızlı modül geçişleri</div>
          </div>
        </div>
        <div class="panel-body">
          <div style="display:flex;flex-direction:column;gap:8px;font-size:12.5px;color:var(--text-secondary);">
            <div style="display:flex;justify-content:space-between;"><span>Bot Kimliği</span><span class="mono">${esc(bot.tag || 'Yukiora')}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>Veritabanı</span><span class="mono">${esc(sys.database || 'MariaDB')}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>Aktif Kanal</span><span class="mono">${formatNum(bot.totalChannels || 0)}</span></div>
          </div>
          ${qaHtml}
        </div>
      </div>`;
  }

  Y.registerView('overview', {
    async render() {
      const gId = Y.state.guildId;
      const canEmoji = Y.canAccessTab('emoji-manager');

      const [analytics, secRes, emojiOverview, emojiSample] = await Promise.all([
        gId ? api(`/api/analytics/${encodeURIComponent(gId)}`) : Promise.resolve({}),
        gId ? api(`/api/guild/${encodeURIComponent(gId)}/security-score`) : Promise.resolve({}),
        canEmoji ? api('/api/emoji-manager/overview').catch(() => null) : Promise.resolve(null),
        canEmoji ? api('/api/emoji-manager/list?page=1&limit=6').catch(() => null) : Promise.resolve(null)
      ]);

      const guild = Y.state.guildData?.guild || {};
      const bot = Y.state.status?.bot || {};
      const act = analytics?.activity || {};
      const eco = analytics?.economy || {};
      const pun = analytics?.punishments || [];
      const score = Number(secRes?.score ?? 0);
      const checks = Array.isArray(secRes?.checks) ? secRes.checks : [];
      const activeChecksCount = checks.filter(c => Boolean(c.status ?? c.ok)).length;

      const memberCount = Number(guild.memberCount || bot.totalMembers || 0);
      const voiceMembers = Number(bot.totalVoiceMembers || 0);
      const punTotal = pun.reduce((s, x) => s + Number(x.sayi || 0), 0);
      const nakit = Number(eco.toplamNakit || 0);
      const banka = Number(eco.toplamBanka || 0);
      const ecoTotal = nakit + banka;
      const voiceHours = Math.round(Number(act.toplamSesDakika || 0) / 60);

      const pingHistory = (Y.state.telemetryHistory || []).map(p => p.ping);
      const pingSpark = UI.sparklineSvg(pingHistory, {
        color: Number(bot.ping || 0) > 180 ? 'var(--status-warning)' : 'var(--status-success)'
      });

      const secBadgeCls = score >= 70 ? 'badge-success' : score >= 40 ? 'badge-warning' : 'badge-danger';
      const secBadgeTxt = score >= 70 ? 'Güçlü Koruma' : score >= 40 ? 'Orta Seviye' : 'İyileştirme Gerekli';

      return `
        ${pageHeader(
          `${esc(guild.name || 'Sunucu')} — Command Center`,
          `Sunucu ID: ${esc(guild.id || '—')} • Gerçek zamanlı sunucu telemetrisi ve güvenlik komuta merkezi`,
          `<span class="badge ${secBadgeCls}">${icon('shield', 12)} Güvenlik Skoru: ${score}/100</span>`
        )}

        <div class="bento-grid">
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'Toplam Sunucu Üyesi',
              value: UI.formatCompact(memberCount),
              fullTitle: `Tam Üye Sayısı: ${formatNum(memberCount)}`,
              iconName: 'users',
              tone: 'info',
              progressHtml: UI.linearProgress({
                value: voiceMembers,
                max: Math.max(1, memberCount),
                label: 'Anlık Ses Katılımı',
                sublabel: `${formatNum(voiceMembers)} üye`,
                mode: 'neutral',
                size: 'mini'
              }),
              metaLeft: 'Discord sunucu önbelleği',
              metaRight: `${formatNum(voiceMembers)} seste`
            })}
          </div>
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'Toplam Mesaj & Ses',
              value: UI.formatCompact(act.toplamMesaj || 0),
              fullTitle: `Toplam Mesaj: ${formatNum(act.toplamMesaj || 0)} • Ses: ${formatNum(act.toplamSesDakika || 0)} dk`,
              iconName: 'message-square',
              tone: 'accent',
              metaLeft: `Ses toplamı: ${formatNum(voiceHours)} saat`,
              metaRight: `${formatNum(act.toplamSesDakika || 0)} dk`
            })}
          </div>
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'Dolaşımdaki Ekonomi',
              value: `${UI.formatCompact(ecoTotal)}`,
              fullTitle: `Tam Tutar: ${formatNum(ecoTotal)} USDT (Nakit: ${formatNum(nakit)}, Banka: ${formatNum(banka)})`,
              iconName: 'coins',
              tone: 'success',
              progressHtml: UI.linearProgress({
                value: banka,
                max: Math.max(1, ecoTotal),
                label: 'Banka Likidite Oranı',
                mode: 'neutral',
                size: 'mini'
              }),
              metaLeft: `${formatNum(eco.hesapSayisi || 0)} aktif cüzdan`,
              metaRight: 'USDT'
            })}
          </div>
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'Gateway & Sicil Kaydı',
              value: `${bot.ping ?? 0} ms`,
              fullTitle: `Gateway Ping: ${bot.ping ?? 0} ms • Toplam Sicil İşlemi: ${formatNum(punTotal)}`,
              iconName: 'zap',
              tone: Number(bot.ping || 0) > 180 ? 'warning' : 'success',
              sparklineHtml: pingSpark,
              metaLeft: `Kayıtlı sicil: ${formatNum(punTotal)} işlem`,
              metaRight: bot.id ? 'Çevrimiçi' : 'Bağlanıyor'
            })}
          </div>
        </div>

        <div class="bento-grid">
          <div class="card-v3 panel bento-4">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('shield', 15)} Güvenlik Skoru Analizi</div>
                <div class="panel-desc">${activeChecksCount} / ${checks.length || 6} güvenlik katmanı aktif</div>
              </div>
              <span class="badge ${secBadgeCls}">${secBadgeTxt}</span>
            </div>
            <div class="panel-body" style="display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:14px;">
              ${UI.radialGauge({
                value: score,
                max: 100,
                size: 156,
                strokeWidth: 12,
                label: 'Sunucu Savunma Puanı',
                subtitle: '/ 100 Puan',
                mode: 'security'
              })}
              <div style="width:100%;">
                ${UI.linearProgress({
                  value: activeChecksCount,
                  max: Math.max(1, checks.length || 6),
                  label: 'Modül Yapılandırma Oranı',
                  sublabel: `${activeChecksCount}/${checks.length || 6}`,
                  mode: 'security'
                })}
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="ovGoSecBtn" style="width:100%;">Güvenlik Ayarlarını Yönet</button>
            </div>
          </div>

          <div class="card-v3 panel bento-4">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('shield-check', 15)} Güvenlik Modül Durumları</div>
                <div class="panel-desc">Anlık kalkan bileşeni puan dağılımı</div>
              </div>
            </div>
            <div class="setting-list">
              ${checks.length ? checks.map(c => {
                const isOk = Boolean(c.status ?? c.ok);
                const maxPts = CHECK_POINTS_MAX[c.name] || 15;
                const earnedPts = Number(c.points ?? (isOk ? maxPts : 0));
                return `
                  <div class="yk-sec-row">
                    <div class="yk-sec-icon ${isOk ? 'ok' : 'miss'}">${icon(resolveModuleIcon(c.name), 14)}</div>
                    <div style="flex:1;min-width:0;">
                      <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                        <span style="font-size:12.5px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.name)}</span>
                        <span class="badge ${isOk ? 'badge-success' : 'badge-warning'}" style="font-size:10.5px;padding:1px 7px;">${isOk ? `Aktif • +${earnedPts}` : 'Eksik'}</span>
                      </div>
                      <div style="margin-top:5px;">
                        ${UI.linearProgress({ value: earnedPts, max: maxPts, showPercent: false, mode: 'security', size: 'mini' })}
                      </div>
                      ${(!isOk && c.tip) ? `<div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${esc(c.tip)}</div>` : ''}
                    </div>
                  </div>`;
              }).join('') : '<div class="empty-state">Denetim bilgisi bulunamadı.</div>'}
            </div>
          </div>

          ${renderEmojiAndActionsCard(emojiOverview, emojiSample)}
        </div>

        <div class="bento-grid">
          <div class="card-v3 panel bento-7">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('bar-chart', 15)} Moderasyon &amp; Ceza Dağılımı</div>
                <div class="panel-desc">Veritabanı sicil kayıtlarına göre ceza türleri dağılımı</div>
              </div>
              <span class="badge badge-neutral tnum">${formatNum(punTotal)} Kayıt</span>
            </div>
            <div class="panel-body" style="height:260px;">
              ${pun.length
                ? '<canvas id="overviewActivityCanvas"></canvas>'
                : `<div class="empty-state" style="padding:70px 16px;">Bu sunucuda kayıtlı ceza/moderasyon işlemi bulunmuyor.</div>`}
            </div>
          </div>

          <div class="card-v3 panel bento-5">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('coins', 15)} Ekonomi Likiditesi (Nakit / Banka)</div>
                <div class="panel-desc">Toplam ${formatNum(eco.hesapSayisi || 0)} kayıtlı kullanıcı cüzdanı</div>
              </div>
            </div>
            <div class="panel-body" style="display:flex;flex-direction:column;gap:14px;">
              <div style="position:relative;height:185px;">
                <canvas id="overviewEconomyCanvas"></canvas>
                <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;padding-bottom:24px;">
                  <span style="font-size:10.5px;color:var(--text-muted);text-transform:uppercase;">Toplam</span>
                  <strong class="mono tnum" style="font-size:17px;color:var(--text-primary);">${esc(UI.formatCompact(ecoTotal))}</strong>
                </div>
              </div>
              ${UI.stackedProgress({
                total: Math.max(1, ecoTotal),
                unit: 'USDT',
                segments: [
                  { label: 'Cüzdan Nakit', value: nakit, color: document.documentElement.getAttribute('data-season') === 'winter' ? '#7DD3FC' : '#8B5CF6' },
                  { label: 'Banka Mevduatı', value: banka, color: document.documentElement.getAttribute('data-season') === 'winter' ? '#A78BFA' : '#38BDF8' }
                ]
              })}
            </div>
          </div>
        </div>

        <div class="bento-grid">
          <div class="card-v3 panel bento-12">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('activity', 15)} Canlı Olay Akışı (SSE Timeline)</div>
                <div class="panel-desc">Sunucudan ve panelden gerçekleşen anlık sistem olayları</div>
              </div>
              <span class="badge ${Y.state.sseConnected ? 'badge-success' : 'badge-warning'}" id="ovSseBadge">
                ${Y.state.sseConnected ? 'SSE Canlı Bağlı' : 'Bağlantı Bekleniyor'}
              </span>
            </div>
            <div class="panel-body" id="liveEventFeed" style="max-height: 310px; overflow-y: auto; padding: 0;">
              ${UI.liveTimeline(Y.state.events, { sseConnected: Y.state.sseConnected })}
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('ovGoSecBtn')?.addEventListener('click', () => Y.navigate('security'));
      document.getElementById('ovGoEmojiBtn')?.addEventListener('click', () => Y.navigate('emoji-manager'));
      document.querySelectorAll('[data-qa-tab]').forEach(btn => {
        btn.addEventListener('click', () => Y.navigate(btn.getAttribute('data-qa-tab')));
      });

      const gId = Y.state.guildId;
      const analytics = gId ? await api(`/api/analytics/${encodeURIComponent(gId)}`) : {};
      const pun = analytics?.punishments || [];
      const eco = analytics?.economy || {};

      if (typeof Chart !== 'undefined') {
        const isWinter = document.documentElement.getAttribute('data-season') === 'winter';
        const wPalette = isWinter && window.YukioraWinterComponents ? window.YukioraWinterComponents.getChartColors() : null;

        const ctx1 = document.getElementById('overviewActivityCanvas');
        if (ctx1 && pun.length) {
          if (activityChart) activityChart.destroy();
          const c2d = ctx1.getContext('2d');
          const grad = c2d.createLinearGradient(0, 0, 420, 0);
          grad.addColorStop(0, wPalette ? wPalette.barPrimary : '#8B5CF6');
          grad.addColorStop(1, wPalette ? wPalette.barHover : '#38BDF8');

          activityChart = new Chart(ctx1, {
            type: 'bar',
            data: {
              labels: pun.map(p => String(p.ceza_turu || 'diğer').toUpperCase()),
              datasets: [{
                label: 'İşlem Sayısı',
                data: pun.map(p => Number(p.sayi || 0)),
                backgroundColor: grad,
                borderRadius: 6,
                maxBarThickness: 28
              }]
            },
            options: {
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { grid: { color: wPalette ? wPalette.grid : '#27272F' }, ticks: { color: wPalette ? wPalette.ticks : '#A1A1AA', precision: 0 } },
                y: { grid: { display: false }, ticks: { color: wPalette ? wPalette.ticks : '#A1A1AA', font: { size: 11, weight: '600' } } }
              }
            }
          });
        }

        const ctx2 = document.getElementById('overviewEconomyCanvas');
        if (ctx2) {
          if (economyChart) economyChart.destroy();
          economyChart = new Chart(ctx2, {
            type: 'doughnut',
            data: {
              labels: ['Cüzdan Nakit', 'Banka Mevduatı'],
              datasets: [{
                data: [Number(eco.toplamNakit || 0), Number(eco.toplamBanka || 0)],
                backgroundColor: wPalette ? [wPalette.doughnut[0], wPalette.doughnut[1]] : ['#8B5CF6', '#38BDF8'],
                borderColor: wPalette ? wPalette.doughnutBorder : '#111116',
                borderWidth: 2
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '72%',
              plugins: {
                legend: { position: 'bottom', labels: { color: wPalette ? wPalette.ticks : '#A1A1AA', boxWidth: 10, padding: 12 } }
              }
            }
          });
        }
      }

      window.removeEventListener('yukiora:sse', onSse);
      window.addEventListener('yukiora:sse', onSse);
    }
  });

  function onSse() {
    const el = document.getElementById('liveEventFeed');
    if (el) el.innerHTML = UI.liveTimeline(Y.state.events, { sseConnected: Y.state.sseConnected });
  }

  // 2. SYSTEM HEALTH COMMAND CENTER (Real Telemetry Only)
  Y.registerView('system-health', {
    async render() {
      const res = await api('/api/system-health');
      const mem = res?.memory || {};
      const db = res?.db || {};
      const bot = res?.bot || {};
      const bk = res?.latestBackup || null;
      const statusSys = Y.state.status?.system || {};

      const heapUsed = Number(mem.heapUsedMB ?? 0);
      const heapTotal = Math.max(1, Number(mem.heapTotalMB ?? 1));
      const rssMB = Number(mem.rssMB ?? 0);
      const dbMs = Number(db.latencyMs ?? -1);
      const wsPing = Number(bot.ping ?? 0);

      if (Y.state.telemetryHistory) {
        const lastTs = Y.state.telemetryHistory[Y.state.telemetryHistory.length - 1]?.ts || 0;
        if (Date.now() - lastTs > 2000) {
          Y.state.telemetryHistory.push({ ts: Date.now(), ping: wsPing, rssMb: rssMB, heapUsedMb: heapUsed });
          if (Y.state.telemetryHistory.length > 20) Y.state.telemetryHistory = Y.state.telemetryHistory.slice(-20);
        }
      }

      const samples = Y.state.telemetryHistory || [];
      const heapSpark = UI.sparklineSvg(samples.map(s => s.heapUsedMb), { color: 'var(--status-info)' });
      const pingSpark = UI.sparklineSvg(samples.map(s => s.ping), { color: 'var(--status-success)' });

      return `
        ${pageHeader(
          'Sistem Sağlığı & Telemetri Komuta Merkezi',
          'Canlı process belleği, MariaDB sorgu gecikmesi, WebSocket durumu ve otomatik yedekler',
          `<button type="button" class="btn btn-primary btn-sm" id="btnTriggerGc">${icon('refresh', 14)} Bellek &amp; Önbellek Temizle</button>`
        )}

        <div class="bento-grid">
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'Heap Bellek Kullanımı',
              value: `${heapUsed} MB`,
              fullTitle: `Heap Kullanılan: ${heapUsed} MB / Ayrılan: ${heapTotal} MB`,
              iconName: 'activity',
              tone: heapUsed / heapTotal > 0.85 ? 'warning' : 'info',
              sparklineHtml: heapSpark,
              progressHtml: UI.linearProgress({
                value: heapUsed,
                max: heapTotal,
                label: 'Heap Doluluğu',
                sublabel: `${heapUsed}/${heapTotal} MB`,
                mode: 'usage'
              }),
              metaLeft: 'V8 JS Heap',
              metaRight: `${rssMB} MB RSS`
            })}
          </div>
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'MariaDB Sorgu Gecikmesi',
              value: dbMs >= 0 ? `${dbMs} ms` : 'Hata',
              iconName: 'database',
              tone: dbMs < 0 ? 'danger' : dbMs > 80 ? 'warning' : 'success',
              progressHtml: UI.linearProgress({
                value: Math.max(0, Math.min(150, dbMs >= 0 ? dbMs : 150)),
                max: 150,
                label: 'Sorgu Tepki Eşiği',
                sublabel: dbMs >= 0 ? `${dbMs} ms` : 'Err',
                mode: 'usage',
                showPercent: false
              }),
              metaLeft: 'Havuz Durumu',
              metaRight: db.status === 'online' ? 'Çevrimiçi' : 'Hata'
            })}
          </div>
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'Discord Gateway Ping',
              value: `${wsPing} ms`,
              iconName: 'zap',
              tone: wsPing > 180 ? 'warning' : 'success',
              sparklineHtml: pingSpark,
              metaLeft: `${bot.guildsCount ?? 0} sunucu`,
              metaRight: `${formatNum(bot.usersCount)} üye`
            })}
          </div>
          <div class="bento-3">
            ${UI.kpiCard({
              title: 'Servis Kesintisiz Süre',
              value: UI.formatUptimeDigital(res?.uptime || 0),
              iconName: 'clock',
              tone: 'accent',
              metaLeft: `Node ${statusSys.nodeVersion || 'v22'}`,
              metaRight: res?.watchdog?.antiCrashLevel || 'Ultra Shield'
            })}
          </div>
        </div>

        <div class="bento-grid">
          <div class="card-v3 panel bento-7">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('activity', 15)} Oturum İçi Gerçek Telemetri Serisi</div>
                <div class="panel-desc">Bu oturum boyunca toplanan gerçek WebSocket Ping ve Heap Bellek ölçümleri (${samples.length} örnek)</div>
              </div>
            </div>
            <div class="panel-body" style="height:250px;">
              ${samples.length >= 2
                ? '<canvas id="healthTelemetryCanvas"></canvas>'
                : '<div class="empty-state" style="padding:70px 16px;">Zaman serisi çizimi için oturum içi ikinci ölçüm bekleniyor (15 saniyede bir otomatik toplanır).</div>'}
            </div>
          </div>

          <div class="card-v3 panel bento-5">
            <div class="panel-header">
              <div class="panel-title">${icon('hard-drive', 15)} Bağlantı Matrisi &amp; Son Yedek</div>
            </div>
            <div class="setting-list">
              <div class="setting-row">
                <div class="setting-info"><div class="setting-name">Bot Kimliği</div><div class="setting-help mono">${esc(bot.id || '—')}</div></div>
                <span class="badge badge-neutral">${esc(bot.tag || 'Yukiora')}</span>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="setting-name">Canlı SSE Kanalı</div><div class="setting-help">Aktif istemciler: ${formatNum(statusSys.activeWebSockets || 0)}</div></div>
                <span class="badge ${Y.state.sseConnected ? 'badge-success' : 'badge-warning'}">${Y.state.sseConnected ? 'Bağlı' : 'Bekliyor'}</span>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="setting-name">Watchdog &amp; Anti-Crash</div><div class="setting-help">Otomatik kurtarma gecikmesi: ${res?.watchdog?.autoRestartDelaySec ?? 3}sn</div></div>
                <span class="badge badge-success">${esc(res?.watchdog?.antiCrashLevel || 'Aktif')}</span>
              </div>
              <div class="setting-row">
                <div class="setting-info">
                  <div class="setting-name">Son Otomatik Veritabanı Yedeği</div>
                  <div class="setting-help mono">${bk ? esc(bk.dosya) : 'Kayıt yok'}</div>
                </div>
                <span class="badge badge-success">${bk ? `${bk.boyutMB} MB` : '—'}</span>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      if (healthPollTimer) { clearInterval(healthPollTimer); healthPollTimer = null; }
      document.getElementById('btnTriggerGc')?.addEventListener('click', async () => {
        const res = await api('/api/system-health/gc', { method: 'POST' });
        toast(res?.message || res?.error || 'İşlem tamamlandı', res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('system-health', true);
      });

      const samples = Y.state.telemetryHistory || [];
      if (typeof Chart !== 'undefined' && samples.length >= 2) {
        const ctx = document.getElementById('healthTelemetryCanvas');
        if (ctx) {
          if (healthTelemetryChart) healthTelemetryChart.destroy();
          const isWinter = document.documentElement.getAttribute('data-season') === 'winter';
          const tickColor = isWinter ? '#CBD5E1' : '#A1A1AA';
          const gridColor = isWinter ? 'rgba(43, 64, 88, 0.55)' : '#27272F';

          healthTelemetryChart = new Chart(ctx, {
            type: 'line',
            data: {
              labels: samples.map(s => new Date(s.ts).toLocaleTimeString('tr-TR')),
              datasets: [
                {
                  label: 'Gateway Ping (ms)',
                  data: samples.map(s => s.ping),
                  borderColor: isWinter ? '#5EEAD4' : '#22C55E',
                  backgroundColor: isWinter ? 'rgba(94, 234, 212, 0.14)' : 'rgba(34, 197, 94, 0.14)',
                  tension: 0.35,
                  fill: true,
                  pointRadius: 3
                },
                {
                  label: 'Heap Bellek (MB)',
                  data: samples.map(s => s.heapUsedMb),
                  borderColor: isWinter ? '#7DD3FC' : '#8B5CF6',
                  backgroundColor: isWinter ? 'rgba(125, 211, 252, 0.10)' : 'rgba(139, 92, 246, 0.10)',
                  tension: 0.35,
                  fill: true,
                  pointRadius: 3
                }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { labels: { color: tickColor, boxWidth: 12 } } },
              scales: {
                x: { grid: { display: false }, ticks: { color: tickColor, font: { size: 10.5 } } },
                y: { grid: { color: gridColor }, ticks: { color: tickColor, precision: 0 } }
              }
            }
          });
        }
      }
    }
  });
})();
