'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatDate, pageHeader, api, toast, channelOptions } = Y;

  // 1. ÖZEL SES ODALARI (JTC)
  Y.registerView('jtc', {
    async render() {
      const jtc = Y.state.guildData?.settings?.jtc || {};
      return `
        ${pageHeader('Özel Ses Odaları (Join-to-Create)', 'Üyeler lobi kanalına girdiğinde otomatik özel ses kanalı oluşturma ayarları')}
        <div class="panel" style="max-width:640px;">
          <div class="panel-header"><div class="panel-title">${icon('mic', 15)} JTC Kanal & Kategori Yapılandırması</div></div>
          <div class="panel-body form-stack">
            <div class="setting-row" style="padding:4px 0;">
              <div class="setting-info"><div class="setting-name">JTC Özel Oda Sistemi Aktif</div></div>
              <label class="switch"><input type="checkbox" id="jtcAct" ${jtc.aktif ? 'checked' : ''}><span class="switch-track"></span></label>
            </div>
            <div class="field"><label class="field-label">Lobi Ses Kanalı (Giriş Kanalı)</label><select class="select" id="jtcLobby">${channelOptions('voice', jtc.lobiKanalId || jtc.kanalId)}</select></div>
            <div class="field"><label class="field-label">Odaların Açılacağı Kategori</label><select class="select" id="jtcCat">${channelOptions('categories', jtc.kategoriId)}</select></div>
            <div class="field"><label class="field-label">Varsayılan Oda İsim Şablonu</label><input type="text" class="input" id="jtcFormat" value="${esc(jtc.isimSablonu || '🔊 {user} Odası')}"></div>
          </div>
          <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveJtc">${icon('check', 14)} JTC Ayarlarını Kaydet</button></div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSaveJtc')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            jtc: {
              aktif: document.getElementById('jtcAct').checked,
              lobiKanalId: document.getElementById('jtcLobby').value || null,
              kategoriId: document.getElementById('jtcCat').value || null,
              isimSablonu: document.getElementById('jtcFormat').value.trim()
            }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 2. ODA HAFIZA KASASI
  Y.registerView('jtc-hafiza', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/jtc/hafiza?guildId=${encodeURIComponent(gId)}`);
      const list = res?.data || [];

      return `
        ${pageHeader('Oda Hafıza Kasası', 'Kullanıcıların kayıtlı özel oda isimleri, üye limitleri ve kilit tercihleri')}
        <div class="panel">
          <div class="panel-header"><div class="panel-title">${icon('database', 15)} Kayıtlı Oda Profilleri (${list.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Kullanıcı ID</th><th>Kayıtlı Oda Adı</th><th>Limit</th><th>Durum</th><th>İşlem</th></tr></thead>
              <tbody>
                ${list.map(r => `
                  <tr>
                    <td class="mono">${esc(r.user_id)}</td>
                    <td>${esc(r.oda_adi || '—')}</td>
                    <td class="mono">${r.oda_limiti ?? 0}</td>
                    <td><span class="badge ${r.kilitli ? 'badge-warning' : 'badge-success'}">${r.kilitli ? 'Kilitli' : 'Açık'}</span></td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-jtc-reset="${esc(r.user_id)}">Sıfırla</button></td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="empty-state">Kayıtlı oda hafızası bulunmuyor.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.querySelectorAll('[data-jtc-reset]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-jtc-reset');
          const res = await api('/api/jtc/hafiza/sil', { method: 'POST', body: JSON.stringify({ guildId: gId, userId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('jtc-hafiza', true);
        });
      });
    }
  });

  // 3. CANLI SES MONİTÖRÜ
  Y.registerView('voice-manager', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/voice-states`);
      const channels = res?.channels || [];
      const totalUsers = channels.reduce((s, c) => s + (c.members?.length || 0), 0);

      return `
        ${pageHeader(
          'Canlı Ses Monitörü',
          `Aktif ses kanallarındaki ${totalUsers} üyeyi anlık olarak görüntüleyin`,
          `<button type="button" class="btn btn-secondary btn-sm" id="btnRefreshVoice">${icon('refresh', 14)} Yenile</button>`
        )}
        <div class="grid grid-2">
          ${channels.map(ch => `
            <div class="panel">
              <div class="panel-header">
                <div class="panel-title">${icon('headphones', 15)} ${esc(ch.name)}</div>
                <span class="badge badge-info">${ch.members.length} Üye</span>
              </div>
              <div class="setting-list">
                ${ch.members.map(m => `
                  <div class="setting-row" style="padding:10px 16px;">
                    <div class="setting-info">
                      <div class="setting-name">${esc(m.displayName || m.name)} ${m.bot ? '<span class="badge badge-neutral">BOT</span>' : ''}</div>
                      <div class="setting-help mono">${esc(m.id)}</div>
                    </div>
                    <div style="display:flex;gap:6px;">
                      ${m.mute ? '<span class="badge badge-danger">Susturulu</span>' : ''}
                      ${m.deaf ? '<span class="badge badge-warning">Sağır</span>' : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('') || '<div class="panel" style="grid-column:1/-1;"><div class="empty-state">Şu an ses kanallarında aktif üye bulunmuyor.</div></div>'}
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnRefreshVoice')?.addEventListener('click', () => Y.navigate('voice-manager', true));
    }
  });

  // 4. YUKİORA MÜZİK ÇALAR
  Y.registerView('music', {
    async render() {
      const gId = Y.state.guildId;
      const [statusRes, queueRes, radiosRes, filtersRes, vcRes] = await Promise.all([
        api('/api/music/status'),
        api(`/api/music/queue/${encodeURIComponent(gId)}`).catch(() => ({})),
        api('/api/music/radios').catch(() => ({})),
        api('/api/music/filters').catch(() => ({})),
        api(`/api/music/voice-channels/${encodeURIComponent(gId)}`).catch(() => ({}))
      ]);

      const online = Boolean(statusRes?.online);
      const q = queueRes?.queue || queueRes?.tracks || [];
      const curr = queueRes?.current || statusRes?.currentTrack || null;
      const radios = radiosRes?.radios || [];
      const filters = filtersRes?.filters || [];
      const vcs = vcRes?.channels || Y.state.guildData?.channels?.voice || [];

      return `
        ${pageHeader(
          'Yukiora Müzik Çalar',
          'Müzik kuyruğu, radyo yayınları, ses filtreleri ve canlı oynatma kontrolleri',
          `<span class="badge ${online ? 'badge-success' : 'badge-danger'}">${online ? 'Müzik Servisi Çevrimiçi' : 'Müzik Servisi Çevrimdışı'}</span>`
        )}

        <div class="grid grid-2" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('music', 15)} Şu An Çalıyor & Kontroller</div></div>
            <div class="panel-body form-stack">
              <div style="padding:12px;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:var(--radius-md);">
                <div style="font-weight:600;font-size:14px;">${curr ? esc(curr.title || curr.name) : 'Aktif parça yok'}</div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${curr ? esc(curr.author || curr.artist || '') : 'Oynatmak için aşağıdan şarkı veya radyo seçin'}</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary btn-sm" data-m-ctrl="pause">${icon('pause', 14)} Duraklat</button>
                <button type="button" class="btn btn-primary btn-sm" data-m-ctrl="resume">${icon('play', 14)} Devam Et</button>
                <button type="button" class="btn btn-secondary btn-sm" data-m-ctrl="skip">${icon('skip-forward', 14)} Geç</button>
                <button type="button" class="btn btn-danger btn-sm" data-m-ctrl="stop">${icon('square', 14)} Durdur</button>
              </div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Ses Seviyesi (%)</label><input type="number" class="input mono" id="musVol" value="80" min="0" max="150"></div>
                <div class="field" style="justify-content:flex-end;"><button type="button" class="btn btn-secondary" id="btnMusVol">Sesi Ayarla</button></div>
              </div>
              ${filters.length ? `
                <div class="field">
                  <label class="field-label">Ses Filtresi</label>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${filters.slice(0, 8).map(f => `<button type="button" class="btn btn-secondary btn-sm" data-m-filter="${esc(f.id || f)}">${esc(f.name || f)}</button>`).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Parça veya Radyo Çal</div></div>
            <div class="panel-body form-stack">
              <div class="field">
                <label class="field-label">Ses Kanalı</label>
                <select class="select" id="musVoiceCh">
                  <option value="">Ses kanalı seçin...</option>
                  ${vcs.map(v => `<option value="${esc(v.id)}">🔊 ${esc(v.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label class="field-label">Şarkı Adı veya YouTube / Spotify URL</label><input type="text" class="input" id="musQuery" placeholder="Örn: Daft Punk - Veridis Quo"></div>
              <button type="button" class="btn btn-primary" id="btnMusPlay">${icon('play', 14)} Kuyruğa Ekle & Çal</button>
              ${radios.length ? `
                <div class="field">
                  <label class="field-label">Canlı Radyo İstasyonları</label>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${radios.slice(0, 8).map(r => `<button type="button" class="btn btn-secondary btn-sm" data-m-radio="${esc(r.url || r.id)}">${esc(r.name)}</button>`).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Oynatma Kuyruğu (${q.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Parça</th><th>Süre</th></tr></thead>
              <tbody>
                ${q.map((t, i) => `
                  <tr>
                    <td class="mono">#${i + 1}</td>
                    <td>${esc(t.title || t.name)}</td>
                    <td class="mono">${esc(t.duration || '—')}</td>
                  </tr>
                `).join('') || '<tr><td colspan="3" class="empty-state">Kuyruk şu an boş.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      const ctrl = async (action, extra = {}) => {
        const res = await api('/api/music/control', { method: 'POST', body: JSON.stringify({ guildId: gId, action, ...extra }) });
        toast(res?.message || res?.error || 'Komut gönderildi', res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('music', true);
      };

      document.querySelectorAll('[data-m-ctrl]').forEach(btn => btn.addEventListener('click', () => ctrl(btn.getAttribute('data-m-ctrl'))));
      document.getElementById('btnMusVol')?.addEventListener('click', () => ctrl('volume', { volume: Number(document.getElementById('musVol').value) || 80 }));
      document.querySelectorAll('[data-m-filter]').forEach(btn => btn.addEventListener('click', () => ctrl('filter', { filter: btn.getAttribute('data-m-filter') })));

      const playTrack = async (query) => {
        const voiceChannelId = document.getElementById('musVoiceCh').value;
        if (!voiceChannelId) return toast('Lütfen ses kanalı seçin.', 'warning');
        if (!query) return toast('Lütfen şarkı adı veya bağlantı girin.', 'warning');
        const res = await api('/api/music/play', { method: 'POST', body: JSON.stringify({ guildId: gId, voiceChannelId, query }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('music', true);
      };

      document.getElementById('btnMusPlay')?.addEventListener('click', () => playTrack(document.getElementById('musQuery').value.trim()));
      document.querySelectorAll('[data-m-radio]').forEach(btn => btn.addEventListener('click', () => playTrack(btn.getAttribute('data-m-radio'))));
    }
  });
})();
