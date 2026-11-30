'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatNum, pageHeader, api, toast } = Y;
  let activityChart = null;
  let economyChart = null;

  Y.registerView('overview', {
    async render() {
      const gId = Y.state.guildId;
      const [analytics, secRes] = await Promise.all([
        gId ? api(`/api/analytics/${encodeURIComponent(gId)}`) : Promise.resolve({}),
        gId ? api(`/api/guild/${encodeURIComponent(gId)}/security-score`) : Promise.resolve({})
      ]);

      const guild = Y.state.guildData?.guild || {};
      const bot = Y.state.status?.bot || {};
      const act = analytics?.activity || {};
      const eco = analytics?.economy || {};
      const pun = analytics?.punishments || [];
      const score = secRes?.score ?? 0;

      const punTotal = pun.reduce((s, x) => s + Number(x.sayi || 0), 0);

      return `
        ${pageHeader(
          `${esc(guild.name || 'Sunucu')} — Genel Bakış`,
          `Sunucu ID: ${esc(guild.id || '—')} • Gerçek zamanlı telemetri ve aktivite özeti`,
          `<span class="badge ${score >= 70 ? 'badge-success' : score >= 40 ? 'badge-warning' : 'badge-danger'}">${icon('shield', 12)} Güvenlik Skoru: ${score}/100</span>`
        )}

        <div class="grid grid-4" style="margin-bottom: 18px;">
          <div class="kpi-card">
            <div class="kpi-label"><span>Toplam Üye</span>${icon('users', 14)}</div>
            <div class="kpi-value">${formatNum(guild.memberCount || bot.totalMembers)}</div>
            <div class="kpi-meta">Ses kanallarında: ${formatNum(bot.totalVoiceMembers || 0)} aktif</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>Sohbet & Ses Aktivitesi</span>${icon('message-square', 14)}</div>
            <div class="kpi-value">${formatNum(act.toplamMesaj)}</div>
            <div class="kpi-meta">${formatNum(act.toplamSesDakika)} dk ses süresi</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>Dolaşımdaki Ekonomi</span>${icon('coins', 14)}</div>
            <div class="kpi-value">${formatNum((eco.toplamNakit || 0) + (eco.toplamBanka || 0))}</div>
            <div class="kpi-meta">${formatNum(eco.hesapSayisi)} kayıtlı cüzdan (USDT)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>Kayıtlı Sicil İşlemi</span>${icon('gavel', 14)}</div>
            <div class="kpi-value">${formatNum(punTotal)}</div>
            <div class="kpi-meta">Gateway Ping: <span class="mono">${bot.ping ?? 0} ms</span></div>
          </div>
        </div>

        <div class="grid grid-2" style="margin-bottom: 18px;">
          <div class="panel">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('bar-chart', 15)} Aktivite & Ceza Dağılımı</div>
                <div class="panel-desc">Veritabanı verilerine dayalı canlı istatistik</div>
              </div>
            </div>
            <div class="panel-body" style="height: 250px;">
              <canvas id="overviewActivityCanvas"></canvas>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('coins', 15)} Ekonomi Likiditesi (Nakit / Banka)</div>
                <div class="panel-desc">Sunucu içi toplam nakit ve banka dağılımı</div>
              </div>
            </div>
            <div class="panel-body" style="height: 250px;">
              <canvas id="overviewEconomyCanvas"></canvas>
            </div>
          </div>
        </div>

        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header">
              <div class="panel-title">${icon('activity', 15)} Canlı Olay Akışı (SSE)</div>
              <span class="badge badge-info">Canlı</span>
            </div>
            <div class="panel-body" id="liveEventFeed" style="max-height: 280px; overflow-y: auto; padding: 0;">
              ${renderEventRows(Y.state.events)}
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <div class="panel-title">${icon('shield-check', 15)} Güvenlik Denetim Özeti</div>
              <button type="button" class="btn btn-secondary btn-sm" id="ovGoSecBtn">Ayarlara Git</button>
            </div>
            <div class="setting-list">
              ${(secRes?.checks || []).map(c => `
                <div class="setting-row">
                  <div class="setting-info">
                    <div class="setting-name">${esc(c.name)}</div>
                  </div>
                  <span class="badge ${c.ok ? 'badge-success' : 'badge-warning'}">${c.ok ? 'Aktif' : 'Eksik'}</span>
                </div>
              `).join('') || '<div class="empty-state">Denetim bilgisi bulunamadı.</div>'}
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('ovGoSecBtn')?.addEventListener('click', () => Y.navigate('security'));

      const gId = Y.state.guildId;
      const analytics = gId ? await api(`/api/analytics/${encodeURIComponent(gId)}`) : {};
      const pun = analytics?.punishments || [];
      const eco = analytics?.economy || {};

      if (typeof Chart !== 'undefined') {
        const ctx1 = document.getElementById('overviewActivityCanvas');
        if (ctx1) {
          if (activityChart) activityChart.destroy();
          activityChart = new Chart(ctx1, {
            type: 'bar',
            data: {
              labels: pun.length ? pun.map(p => String(p.ceza_turu || 'diğer').toUpperCase()) : ['Kayıt Yok'],
              datasets: [{
                label: 'İşlem Sayısı',
                data: pun.length ? pun.map(p => Number(p.sayi || 0)) : [0],
                backgroundColor: '#8B5CF6',
                borderRadius: 6,
                maxBarThickness: 42
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { grid: { display: false }, ticks: { color: '#A1A1AA', font: { size: 11 } } },
                y: { grid: { color: '#27272F' }, ticks: { color: '#A1A1AA', precision: 0 } }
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
                backgroundColor: ['#8B5CF6', '#38BDF8'],
                borderColor: '#111116',
                borderWidth: 2
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '68%',
              plugins: {
                legend: { position: 'bottom', labels: { color: '#A1A1AA', boxWidth: 12, padding: 14 } }
              }
            }
          });
        }
      }

      window.addEventListener('yukiora:sse', onSse);
    }
  });

  function onSse() {
    const el = document.getElementById('liveEventFeed');
    if (el) el.innerHTML = renderEventRows(Y.state.events);
  }

  function renderEventRows(events) {
    if (!events || events.length === 0) {
      return `<div class="empty-state">Gerçek zamanlı olaylar bekleniyor (SSE bağlantısı aktif).</div>`;
    }
    return `<div class="setting-list">` + events.slice(0, 20).map(ev => `
      <div class="setting-row" style="padding:10px 16px;">
        <div class="setting-info">
          <div class="setting-name mono" style="font-size:12px;">${esc(ev.type)}</div>
          <div class="setting-help mono" style="font-size:11px;">${esc(JSON.stringify(ev.data || {}).slice(0, 110))}</div>
        </div>
        <span class="mono" style="font-size:11px;color:var(--text-muted);">${new Date(ev.timestamp || Date.now()).toLocaleTimeString('tr-TR')}</span>
      </div>
    `).join('') + `</div>`;
  }

  Y.registerView('system-health', {
    async render() {
      const res = await api('/api/system-health');
      const mem = res?.memory || {};
      const db = res?.db || {};
      const bot = res?.bot || {};
      const bk = res?.latestBackup || null;

      return `
        ${pageHeader(
          '7/24 Sistem Sağlığı',
          'Process belleği, MariaDB gecikmesi ve otomatik yedekleme durumu',
          `<button type="button" class="btn btn-primary btn-sm" id="btnTriggerGc">${icon('refresh', 14)} Bellek & Önbellek Temizle</button>`
        )}

        <div class="grid grid-4" style="margin-bottom: 18px;">
          <div class="kpi-card">
            <div class="kpi-label"><span>Heap Kullanımı</span>${icon('activity', 14)}</div>
            <div class="kpi-value">${mem.heapUsedMB ?? 0} MB</div>
            <div class="kpi-meta">Toplam Heap: ${mem.heapTotalMB ?? 0} MB</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>RSS Bellek</span>${icon('hard-drive', 14)}</div>
            <div class="kpi-value">${mem.rssMB ?? 0} MB</div>
            <div class="kpi-meta">Anti-Crash: ${esc(res?.watchdog?.antiCrashLevel || 'Aktif')}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>Veritabanı Gecikmesi</span>${icon('database', 14)}</div>
            <div class="kpi-value">${db.latencyMs ?? -1} ms</div>
            <div class="kpi-meta">Durum: ${db.status === 'online' ? 'Çevrimiçi' : 'Hata'}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label"><span>WebSocket Ping</span>${icon('zap', 14)}</div>
            <div class="kpi-value">${bot.ping ?? 0} ms</div>
            <div class="kpi-meta">${bot.guildsCount ?? 0} sunucu • ${formatNum(bot.usersCount)} üye</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div class="panel-title">${icon('hard-drive', 15)} Servis & Son Yedek Bilgileri</div>
          </div>
          <div class="setting-list">
            <div class="setting-row">
              <div class="setting-info"><div class="setting-name">Bot Kimliği</div><div class="setting-help mono">${esc(bot.id || '—')}</div></div>
              <span class="badge badge-neutral">${esc(bot.tag || 'Yukiora')}</span>
            </div>
            <div class="setting-row">
              <div class="setting-info"><div class="setting-name">Web Süreci Çalışma Süresi</div><div class="setting-help">Kesintisiz standalone HTTP/Express servisi</div></div>
              <span class="mono">${formatNum(res?.uptime || 0)} saniye</span>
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
      `;
    },

    async mount() {
      document.getElementById('btnTriggerGc')?.addEventListener('click', async () => {
        const res = await api('/api/system-health/gc', { method: 'POST' });
        toast(res?.message || res?.error || 'İşlem tamamlandı', res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('system-health', true);
      });
    }
  });
})();
