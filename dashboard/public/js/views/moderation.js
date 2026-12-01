'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatDate, pageHeader, api, toast, channelOptions } = Y;

  // 1. HIZLI MODERASYON
  Y.registerView('moderation', {
    async render() {
      return `
        ${pageHeader('Hızlı Moderasyon Masası', 'Doğrudan web panelinden ban, kick, timeout, uyarı, kanal kilidi ve toplu mesaj silme')}

        <div class="grid grid-2">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('gavel', 15)} Üye Yaptırım İşlemi</div></div>
            <div class="panel-body form-stack">
              <div class="field">
                <label class="field-label">İşlem Türü</label>
                <select class="select" id="modActionType">
                  <option value="warn">Resmi Uyarı Ver & Sicile İşle</option>
                  <option value="timeout">Süreli Sustur (Timeout)</option>
                  <option value="kick">Sunucudan At (Kick)</option>
                  <option value="ban">Kalıcı Yasakla (Ban)</option>
                  <option value="set_nickname">Takma Ad Değiştir</option>
                </select>
              </div>
              <div class="field"><label class="field-label">Hedef Kullanıcı ID</label><input type="text" class="input mono" id="modTargetId" placeholder="1210571711255412787"></div>
              <div class="field" id="modDurationBox" style="display:none;"><label class="field-label">Susturma Süresi (Dakika)</label><input type="number" class="input mono" id="modDuration" value="10" min="1" max="40320"></div>
              <div class="field" id="modNickBox" style="display:none;"><label class="field-label">Yeni Sunucu Adı</label><input type="text" class="input" id="modNickname" placeholder="Yeni İsim"></div>
              <div class="field"><label class="field-label">Sebep / Açıklama</label><input type="text" class="input" id="modReason" placeholder="Kural ihlali..."></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-danger" id="btnRunModAction">İşlemi Uygula</button></div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('sliders', 15)} Kanal Kontrol & Ceza Rehberi</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Hedef Metin Kanalı</label><select class="select" id="modChannelId">${channelOptions('text')}</select></div>
              <div class="field"><label class="field-label">Silinecek Mesaj Adedi (1 - 100)</label><input type="number" class="input mono" id="modClearCount" value="20" min="1" max="100"></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary" id="btnClearMsgs">Mesajları Temizle</button>
                <button type="button" class="btn btn-danger" id="btnLockCh">${icon('lock', 14)} Kanalı Kilitle</button>
                <button type="button" class="btn btn-success" id="btnUnlockCh">${icon('unlock', 14)} Kilidi Aç</button>
              </div>
              <hr style="border:none;border-top:1px solid var(--border-subtle);margin:6px 0;">
              <div class="field"><label class="field-label">Ceza Rehberi Panelini Gönder</label><select class="select" id="modGuideChannel">${channelOptions('text')}</select></div>
              <button type="button" class="btn btn-primary" id="btnDeployGuide">Ceza Hukuku Rehberini Gönder</button>
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      const typeSel = document.getElementById('modActionType');
      typeSel?.addEventListener('change', () => {
        document.getElementById('modDurationBox').style.display = typeSel.value === 'timeout' ? 'flex' : 'none';
        document.getElementById('modNickBox').style.display = typeSel.value === 'set_nickname' ? 'flex' : 'none';
      });

      document.getElementById('btnRunModAction')?.addEventListener('click', async () => {
        const action = typeSel.value;
        const targetId = document.getElementById('modTargetId').value.trim();
        if (!targetId) return toast('Lütfen hedef kullanıcı ID girin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/action`, {
          method: 'POST',
          body: JSON.stringify({
            action,
            targetId,
            reason: document.getElementById('modReason').value.trim(),
            durationMinutes: Number(document.getElementById('modDuration').value) || 10,
            nickname: document.getElementById('modNickname').value.trim()
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      const runChAction = async (action, extra = {}) => {
        const channelId = document.getElementById('modChannelId').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/action`, {
          method: 'POST',
          body: JSON.stringify({ action, channelId, ...extra })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      };

      document.getElementById('btnClearMsgs')?.addEventListener('click', () => runChAction('clear_messages', { count: Number(document.getElementById('modClearCount').value) || 20 }));
      document.getElementById('btnLockCh')?.addEventListener('click', () => runChAction('lock_channel'));
      document.getElementById('btnUnlockCh')?.addEventListener('click', () => runChAction('unlock_channel'));
      document.getElementById('btnDeployGuide')?.addEventListener('click', async () => {
        const channelId = document.getElementById('modGuideChannel').value;
        if (!channelId) return toast('Lütfen rehber kanalı seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/moderation/deploy-ceza-rehberi`, { method: 'POST', body: JSON.stringify({ channelId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 2. SİCİL GEÇMİŞİ
  Y.registerView('punishments', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/punishments`);
      const list = res?.punishments || [];

      return `
        ${pageHeader('Canlı Sicil Geçmişi', 'Sunucu içi ceza kayıtlarını görüntüleyin veya aktif cezaları affedin')}
        <div class="panel">
          <div class="panel-header">
            <div class="panel-title">${icon('file-warning', 15)} Sicil Kayıtları (${list.length})</div>
            <div style="display:flex;gap:8px;">
              <input type="text" class="input mono" id="sicilSearchUser" placeholder="Kullanıcı ID filtrele..." style="width:220px;height:30px;">
              <button type="button" class="btn btn-secondary btn-sm" id="btnSearchSicil">Ara</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Kullanıcı</th><th>Tür</th><th>Yetkili</th><th>Sebep</th><th>Tarih</th><th>İşlem</th></tr></thead>
              <tbody id="sicilTableBody">
                ${renderPunRows(list)}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      const bindPardon = () => {
        document.querySelectorAll('[data-pardon-id]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const punishmentId = btn.getAttribute('data-pardon-id');
            const res = await api(`/api/guild/${encodeURIComponent(gId)}/punishment/pardon`, { method: 'POST', body: JSON.stringify({ punishmentId }) });
            toast(res?.message || res?.error, res?.success ? 'success' : 'error');
            if (res?.success) Y.navigate('punishments', true);
          });
        });
      };
      bindPardon();

      document.getElementById('btnSearchSicil')?.addEventListener('click', async () => {
        const uid = document.getElementById('sicilSearchUser').value.trim();
        const url = `/api/guild/${encodeURIComponent(gId)}/punishments` + (uid ? `?userId=${encodeURIComponent(uid)}` : '');
        const res = await api(url);
        document.getElementById('sicilTableBody').innerHTML = renderPunRows(res?.punishments || []);
        bindPardon();
      });
    }
  });

  function renderPunRows(list) {
    if (!list.length) return '<tr><td colspan="7" class="empty-state">Sicil kaydı bulunamadı.</td></tr>';
    return list.map(p => `
      <tr>
        <td class="mono">#${esc(p.id)}</td>
        <td>${esc(p.userTag || p.user_id)}</td>
        <td><span class="badge badge-danger">${esc(p.ceza_turu)}</span></td>
        <td style="font-size:12px;color:var(--text-secondary);">${esc(p.modTag || p.yetkili_id)}</td>
        <td>${esc(p.sebep || '—')}</td>
        <td class="mono" style="font-size:12px;">${formatDate(p.tarih)}</td>
        <td><button type="button" class="btn btn-secondary btn-sm" data-pardon-id="${esc(p.id)}">Affet</button></td>
      </tr>
    `).join('');
  }

  // 3. YETKİLİ BAŞVURULARI
  Y.registerView('staff-applications', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/staff-applications`);
      const apps = res?.applications || [];
      const c = res?.counts || {};

      return `
        ${pageHeader(
          'Yetkili Başvuru Masası',
          'Aday başvurularını inceleyin, mülakat odası açın veya reddedin',
          `
            <select class="select" id="saDeployChannel" style="width:200px;height:32px;">${channelOptions('text')}</select>
            <button type="button" class="btn btn-primary btn-sm" id="btnDeploySa">Başvuru Paneli Gönder</button>
          `
        )}
        <div class="grid grid-4" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-label">Toplam</div><div class="kpi-value">${c.total ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Bekleyen</div><div class="kpi-value" style="color:var(--status-warning);">${c.pending ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Onaylanan</div><div class="kpi-value" style="color:var(--status-success);">${c.approved ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Reddedilen</div><div class="kpi-value" style="color:var(--status-danger);">${c.rejected ?? 0}</div></div>
        </div>
        <div class="panel">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Aday</th><th>Pozisyon</th><th>Ad / Yaş</th><th>Aktiflik</th><th>Deneyim</th><th>Durum</th><th>İşlem</th></tr></thead>
              <tbody>
                ${apps.map(a => `
                  <tr>
                    <td class="mono">#${a.id}</td>
                    <td>${esc(a.userTag)}<div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(a.userId)}</div></td>
                    <td><span class="badge badge-accent">${esc(a.pozisyon)}</span></td>
                    <td>${esc(a.adYas)}</td>
                    <td>${esc(a.aktiflik)}</td>
                    <td style="max-width:240px;font-size:12px;">${esc(a.deneyim)}</td>
                    <td><span class="badge ${a.durum === 'onaylandi' ? 'badge-success' : a.durum === 'reddedildi' ? 'badge-danger' : 'badge-warning'}">${esc(a.durum)}</span></td>
                    <td>
                      ${a.durum === 'beklemede' ? `
                        <div style="display:flex;gap:6px;">
                          <button type="button" class="btn btn-success btn-sm" data-sa-approve="${a.id}">Onayla</button>
                          <button type="button" class="btn btn-danger btn-sm" data-sa-reject="${a.id}">Reddet</button>
                        </div>
                      ` : '—'}
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="8" class="empty-state">Yetkili başvurusu yok.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnDeploySa')?.addEventListener('click', async () => {
        const channelId = document.getElementById('saDeployChannel').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/staff-applications/deploy-panel`, { method: 'POST', body: JSON.stringify({ channelId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.querySelectorAll('[data-sa-approve]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-sa-approve');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/staff-applications/${id}/approve`, { method: 'POST' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('staff-applications', true);
        });
      });

      document.querySelectorAll('[data-sa-reject]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-sa-reject');
          const reason = prompt('Red sebebi (isteğe bağlı):') || '';
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/staff-applications/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('staff-applications', true);
        });
      });
    }
  });

  // 4. ÖNERİ MASASI
  Y.registerView('suggestions', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/suggestions`);
      const list = res?.suggestions || [];
      const c = res?.counts || {};

      return `
        ${pageHeader(
          'Öneri & İstek Masası',
          'Topluluk önerilerini değerlendirin, oylamaları takip edin',
          `<select class="select" id="sugChannel" style="width:200px;height:32px;">${channelOptions('text')}</select>
           <button type="button" class="btn btn-primary btn-sm" id="btnDeploySug">Öneri Paneli Gönder</button>`
        )}
        <div class="grid grid-4" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-label">Toplam</div><div class="kpi-value">${c.total ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Bekleyen</div><div class="kpi-value">${c.pending ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Kabul Edilen</div><div class="kpi-value" style="color:var(--status-success);">${c.approved ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Reddedilen</div><div class="kpi-value" style="color:var(--status-danger);">${c.rejected ?? 0}</div></div>
        </div>
        <div class="panel">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Üye</th><th>Başlık & İçerik</th><th>Oy</th><th>Durum</th><th>İşlem</th></tr></thead>
              <tbody>
                ${list.map(s => `
                  <tr>
                    <td class="mono">#${s.id}</td>
                    <td>${esc(s.userTag)}</td>
                    <td style="max-width:340px;"><strong>${esc(s.title)}</strong><div style="font-size:12px;color:var(--text-secondary);">${esc(s.content)}</div></td>
                    <td class="mono">👍 ${s.yesVotes} / 👎 ${s.noVotes}</td>
                    <td><span class="badge ${s.status === 'kabul_edildi' ? 'badge-success' : s.status === 'reddedildi' ? 'badge-danger' : 'badge-warning'}">${esc(s.status)}</span></td>
                    <td>
                      <div style="display:flex;gap:4px;">
                        <button type="button" class="btn btn-success btn-sm" data-sug-status="${s.id}:kabul_edildi">Kabul</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-sug-status="${s.id}:inceleniyor">İncele</button>
                        <button type="button" class="btn btn-danger btn-sm" data-sug-status="${s.id}:reddedildi">Red</button>
                        <button type="button" class="btn btn-ghost btn-icon" data-sug-del="${s.id}" title="Sil">${icon('trash', 14)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="6" class="empty-state">Henüz öneri yok.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnDeploySug')?.addEventListener('click', async () => {
        const channelId = document.getElementById('sugChannel').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/suggestions/deploy-panel`, { method: 'POST', body: JSON.stringify({ channelId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.querySelectorAll('[data-sug-status]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const [id, status] = btn.getAttribute('data-sug-status').split(':');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/suggestions/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('suggestions', true);
        });
      });

      document.querySelectorAll('[data-sug-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-sug-del');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/suggestions/${id}`, { method: 'DELETE' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('suggestions', true);
        });
      });
    }
  });

  // 5. ŞİKAYET MASASI (Önceden gizli olan tam backend API'si!)
  Y.registerView('complaints', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/complaints`);
      const list = res?.complaints || [];
      const c = res?.counts || {};

      return `
        ${pageHeader(
          'Şikayet Masası',
          'Üye ve yetkili şikayetlerini yönetin, durum güncelleyin ve panel dağıtın',
          `<select class="select" id="cmpChannel" style="width:200px;height:32px;">${channelOptions('text')}</select>
           <button type="button" class="btn btn-primary btn-sm" id="btnDeployCmp">Şikayet Paneli Gönder</button>`
        )}
        <div class="grid grid-4" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-label">Toplam</div><div class="kpi-value">${c.total ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Bekleyen</div><div class="kpi-value">${c.pending ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">İnceleniyor</div><div class="kpi-value" style="color:var(--status-info);">${c.reviewing ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Çözüldü</div><div class="kpi-value" style="color:var(--status-success);">${c.resolved ?? 0}</div></div>
        </div>
        <div class="panel">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Gönderen</th><th>Hedef</th><th>Şikayet</th><th>Durum</th><th>İşlem</th></tr></thead>
              <tbody>
                ${list.map(s => `
                  <tr>
                    <td class="mono">#${s.id}</td>
                    <td>${esc(s.userTag)}</td>
                    <td>${esc(s.targetPerson || '—')}</td>
                    <td style="max-width:340px;"><strong>${esc(s.title)}</strong><div style="font-size:12px;color:var(--text-secondary);">${esc(s.content)}</div></td>
                    <td><span class="badge ${s.status === 'cozuldu' ? 'badge-success' : s.status === 'reddedildi' ? 'badge-danger' : 'badge-warning'}">${esc(s.status)}</span></td>
                    <td>
                      <div style="display:flex;gap:4px;">
                        <button type="button" class="btn btn-success btn-sm" data-cmp-status="${s.id}:cozuldu">Çözüldü</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-cmp-status="${s.id}:inceleniyor">İncele</button>
                        <button type="button" class="btn btn-danger btn-sm" data-cmp-status="${s.id}:reddedildi">Red</button>
                        <button type="button" class="btn btn-ghost btn-icon" data-cmp-del="${s.id}" title="Sil">${icon('trash', 14)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="6" class="empty-state">Şikayet kaydı bulunmuyor.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnDeployCmp')?.addEventListener('click', async () => {
        const channelId = document.getElementById('cmpChannel').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/complaints/deploy-panel`, { method: 'POST', body: JSON.stringify({ channelId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.querySelectorAll('[data-cmp-status]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const [id, status] = btn.getAttribute('data-cmp-status').split(':');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/complaints/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('complaints', true);
        });
      });

      document.querySelectorAll('[data-cmp-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-cmp-del');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/complaints/${id}`, { method: 'DELETE' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('complaints', true);
        });
      });
    }
  });

  // 6. KARANTİNA & MAZERET YÖNETİMİ
  Y.registerView('quarantine', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/quarantine`);
      const activeUsers = res?.activeUsers || [];
      const appeals = res?.appeals || [];
      const c = res?.counts || {};
      const defaultKanalId = res?.karantinaKanalId || '1567274974409007235';

      return `
        ${pageHeader(
          'Karantina & Mazeret Yönetimi',
          'Karantinadaki üyeleri ve gönderdikleri mazeretleri inceleyip tek tıkla tahliye edin',
          `
            <select class="select" id="quarPanelChannel" style="width:200px;height:32px;">${channelOptions('text', defaultKanalId)}</select>
            <button type="button" class="btn btn-primary btn-sm" id="btnDeployQuarPanel">${icon('send', 13)} Mazeret Panelini Gönder</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btnSyncQuarPerms">${icon('shield', 13)} İzinleri Senkronize Et</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btnRefreshQuar">${icon('refresh-cw', 13)} Yenile</button>
          `
        )}

        <div class="grid grid-4" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-label">Karantinadaki Üye</div><div class="kpi-value" style="color:var(--status-danger);">${c.active ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Bekleyen Mazeret</div><div class="kpi-value" style="color:var(--status-warning);">${c.pendingAppeals ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Onaylanan Talep</div><div class="kpi-value" style="color:var(--status-success);">${c.approvedAppeals ?? 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">Reddedilen Talep</div><div class="kpi-value">${c.rejectedAppeals ?? 0}</div></div>
        </div>

        <div class="panel" style="margin-bottom:18px;">
          <div class="panel-header"><div class="panel-title">${icon('lock', 15)} Hızlı Karantina İşlemi</div></div>
          <div class="panel-body">
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
              <div class="field" style="flex:1;min-width:200px;">
                <label class="field-label">Kullanıcı Discord ID</label>
                <input type="text" class="input mono" id="quarJailUserId" placeholder="1210571711255412787">
              </div>
              <div class="field" style="flex:2;min-width:240px;">
                <label class="field-label">Karantina Sebebi</label>
                <input type="text" class="input" id="quarJailReason" placeholder="Örn: Şüpheli hesap veya kural ihlali">
              </div>
              <button type="button" class="btn btn-danger" id="btnQuarJailUser">${icon('lock', 14)} Karantinaya Al</button>
            </div>
          </div>
        </div>

        <div class="panel" style="margin-bottom:18px;">
          <div class="panel-header">
            <div class="panel-title">${icon('users', 15)} Şu An Karantinada Olan Üyeler (${activeUsers.length})</div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Üye</th><th>Alınma Sebebi</th><th>Yetkili / Kaynak</th><th>Son Mazeret Bildirimi</th><th>Tarih</th><th>İşlem</th></tr></thead>
              <tbody>
                ${activeUsers.map(u => `
                  <tr>
                    <td>
                      <div style="font-weight:600;">${esc(u.userTag)}</div>
                      <div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(u.userId)} • ${u.prevRolesCount ?? 0} kayıtlı rol</div>
                    </td>
                    <td style="max-width:240px;font-size:12px;">${esc(u.reason)}</td>
                    <td style="font-size:12px;color:var(--text-secondary);">${esc(u.modTag)}</td>
                    <td style="max-width:280px;font-size:12px;">
                      ${u.appeal ? `
                        <span class="badge ${u.appeal.durum === 'beklemede' ? 'badge-warning' : u.appeal.durum === 'onaylandi' ? 'badge-success' : 'badge-danger'}" style="margin-bottom:4px;">${esc(u.appeal.durum)}</span>
                        <div>${esc(u.appeal.mazeret)}</div>
                        ${u.appeal.ek_bilgi ? `<div style="font-size:11px;color:var(--text-muted);">Ek: ${esc(u.appeal.ek_bilgi)}</div>` : ''}
                      ` : '<span style="color:var(--text-muted);">Henüz mazeret göndermedi</span>'}
                    </td>
                    <td class="mono" style="font-size:12px;">${formatDate(u.startedAt)}</td>
                    <td>
                      <button type="button" class="btn btn-success btn-sm" data-quar-release="${esc(u.userId)}" data-quar-appeal="${esc(u.appeal?.id || '')}">
                        ${icon('unlock', 13)} Karantinadan Çıkar
                      </button>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="6" class="empty-state">Şu anda karantinada üye bulunmuyor.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">${icon('scroll-text', 15)} Gelen Mazeret & Çıkış Talepleri (${appeals.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Kullanıcı</th><th>Mazeret & Açıklama</th><th>Durum</th><th>Tarih</th><th>İşlem</th></tr></thead>
              <tbody>
                ${appeals.map(a => `
                  <tr>
                    <td class="mono">#${a.id}</td>
                    <td>
                      <div>${esc(a.user_tag || a.user_id)}</div>
                      <div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(a.user_id)}</div>
                    </td>
                    <td style="max-width:360px;font-size:12px;">
                      <div>${esc(a.mazeret)}</div>
                      ${a.ek_bilgi ? `<div style="font-size:11px;color:var(--text-muted);margin-top:3px;">Ek Bilgi: ${esc(a.ek_bilgi)}</div>` : ''}
                      ${a.yetkili_notu ? `<div style="font-size:11px;color:var(--text-secondary);margin-top:3px;">Not: ${esc(a.yetkili_notu)}</div>` : ''}
                    </td>
                    <td><span class="badge ${a.durum === 'onaylandi' ? 'badge-success' : a.durum === 'reddedildi' ? 'badge-danger' : 'badge-warning'}">${esc(a.durum)}</span></td>
                    <td class="mono" style="font-size:12px;">${formatDate(a.olusturma_tarihi)}</td>
                    <td>
                      ${a.durum === 'beklemede' ? `
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-success btn-sm" data-quar-release="${esc(a.user_id)}" data-quar-appeal="${a.id}">Onayla & Çıkar</button>
                          <button type="button" class="btn btn-danger btn-sm" data-quar-reject="${a.id}">Reddet</button>
                        </div>
                      ` : '—'}
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="6" class="empty-state">Henüz mazeret talebi gönderilmemiş.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;

      document.getElementById('btnDeployQuarPanel')?.addEventListener('click', async () => {
        const channelId = document.getElementById('quarPanelChannel').value;
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/quarantine/deploy-panel`, {
          method: 'POST',
          body: JSON.stringify({ channelId })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnSyncQuarPerms')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/quarantine/sync-perms`, { method: 'POST' });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnRefreshQuar')?.addEventListener('click', () => {
        Y.navigate('quarantine', true);
      });

      document.getElementById('btnQuarJailUser')?.addEventListener('click', async () => {
        const userId = document.getElementById('quarJailUserId').value.trim();
        const reason = document.getElementById('quarJailReason').value.trim();
        if (!userId) return toast('Lütfen kullanıcı ID girin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/quarantine/jail`, {
          method: 'POST',
          body: JSON.stringify({ userId, reason })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('quarantine', true);
      });

      document.querySelectorAll('[data-quar-release]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-quar-release');
          const mazeretId = btn.getAttribute('data-quar-appeal') || null;
          const reason = prompt('Karantina kaldırma açıklaması (isteğe bağlı):', 'Web Panel üzerinden mazereti onaylandı / tahliye edildi') || '';
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/quarantine/release`, {
            method: 'POST',
            body: JSON.stringify({ userId, mazeretId, reason })
          });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('quarantine', true);
        });
      });

      document.querySelectorAll('[data-quar-reject]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const appealId = btn.getAttribute('data-quar-reject');
          const note = prompt('Red sebebi / notu (isteğe bağlı):') || '';
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/quarantine/appeals/${appealId}/reject`, {
            method: 'POST',
            body: JSON.stringify({ note })
          });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('quarantine', true);
        });
      });
    }
  });
})();
