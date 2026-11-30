'use strict';

(() => {
  const Y = window.Yukiora;
  const UI = window.YukioraUI;
  const { icon, esc, formatDate, pageHeader, api, toast, channelOptions } = Y;

  let jtcActiveSubtab = 'genel'; // 'genel' | 'muafiyet' | 'odalar'

  function renderJtcGeneralTab(jtc) {
    return `
      <div class="bento-grid">
        <div class="card-v3 panel bento-7">
          <div class="panel-header">
            <div>
              <div class="panel-title">${icon('mic', 15)} Lobi, Kategori &amp; Kapı Zili Yapılandırması</div>
              <div class="panel-desc">Katıl-Oluştur (JTC) tetikleyici ses kanalı, oda şablonu ve gizlilik davranışı</div>
            </div>
          </div>
          <div class="panel-body form-stack">
            <div class="setting-row" style="padding:4px 0;border-bottom:1px solid var(--border-subtle);">
              <div class="setting-info">
                <div class="setting-name">Özel Oda (JTC) Sistemi Aktif</div>
                <div class="setting-help">Lobi kanalına giren üyeler için otomatik özel ses odası açılır</div>
              </div>
              <label class="switch"><input type="checkbox" id="jtcAct" ${jtc.aktif !== false ? 'checked' : ''}><span class="switch-track"></span></label>
            </div>
            <div class="setting-row" style="padding:4px 0;border-bottom:1px solid var(--border-subtle);">
              <div class="setting-info">
                <div class="setting-name">Kapı Zili Bildirimleri (Zil Sistemi)</div>
                <div class="setting-help">Kilitli veya dolu odaya girmeye çalışanlar sesten atıldıktan sonra odaya onay zili gönderilir</div>
              </div>
              <label class="switch"><input type="checkbox" id="jtcZilAktif" ${jtc.zilAktif !== false ? 'checked' : ''}><span class="switch-track"></span></label>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label class="field-label">Lobi Ses Kanalı (Giriş)</label>
                <select class="select" id="jtcLobby">${channelOptions('voice', jtc.lobiKanalId)}</select>
              </div>
              <div class="field">
                <label class="field-label">Odaların Açılacağı Kategori</label>
                <select class="select" id="jtcCat">${channelOptions('categories', jtc.kategoriId)}</select>
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label class="field-label">Varsayılan Oda İsim Şablonu</label>
                <input type="text" class="input" id="jtcFormat" value="${esc(jtc.isimSablonu || "{user}'in Odası")}" placeholder="Örn: {user}'in Odası">
                <span class="field-hint">Kullanıcı adı için <code>{user}</code> yer tutucusunu kullanın</span>
              </div>
              <div class="field">
                <label class="field-label">Varsayılan Kişi Sınırı (0 = Sınırsız)</label>
                <input type="number" class="input mono" id="jtcDefaultLimit" value="${esc(jtc.varsayilanLimit ?? 0)}" min="0" max="99">
              </div>
            </div>
          </div>
          <div class="panel-footer">
            <button type="button" class="btn btn-secondary btn-sm" id="btnAutoSetupJtc">${icon('zap', 13)} Sunucuya JTC Kanallarını Kur</button>
            <button type="button" class="btn btn-primary" id="btnSaveJtc">${icon('check', 14)} JTC Ayarlarını Kaydet</button>
          </div>
        </div>

        <div class="card-v3 panel bento-5">
          <div class="panel-header">
            <div class="panel-title">${icon('shield', 15)} Gizlilik &amp; Güvenlik Kuralları</div>
          </div>
          <div class="setting-list">
            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-name">İzinsiz Giriş Kalkanı</div>
                <div class="setting-help">Oda kilitliyken izni olmayan kullanıcı (muaf rol/ID hariç) girdiğinde anında sesten çıkarılır; kilit açıldığında yeniden girebilir.</div>
              </div>
              <span class="badge badge-success">Devrede</span>
            </div>
            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-name">Zil &amp; Kilit Muafiyeti</div>
                <div class="setting-help">Muaf tutulan rol veya Discord kullanıcı ID'leri kilitli/gizli odalarda zil takılması veya atılma yaşamaz.</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-jtc-jump="muafiyet">Muafiyetleri Yönet</button>
            </div>
            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-name">Memory Data Senkronu</div>
                <div class="setting-help">Her kullanıcının son oda adı, limiti ve özel izinleri MariaDB üzerinde kalıcı tutulur.</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-jtc-jump="odalar">Odaları Gör</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderJtcExemptionsTab(jtc, muafKullaniciDetay) {
    const roles = (Y.state.guildData?.roles || []).filter(r => r.id !== Y.state.guildId);
    const selectedRoles = new Set((jtc.muafRoller || []).map(String));
    const userItems = Array.isArray(muafKullaniciDetay) && muafKullaniciDetay.length
      ? muafKullaniciDetay
      : (jtc.muafKullanicilar || []).map(id => ({ id, label: id }));

    return `
      <div class="bento-grid">
        <div class="card-v3 panel bento-6">
          <div class="panel-header">
            <div>
              <div class="panel-title">${icon('shield-check', 15)} Zil &amp; Kilit Muafiyet Rolleri (${selectedRoles.size})</div>
              <div class="panel-desc">Seçili rollere sahip üyeler kilitli özel odalara zil çalmadan ve atılmadan girebilir</div>
            </div>
          </div>
          <div class="panel-body form-stack">
            <input type="text" class="input" id="jtcRoleSearchInput" placeholder="Rol adı veya ID ile filtrele...">
            <div class="check-grid" id="jtcExemptRolesGrid">
              ${roles.map(r => `
                <label class="check-chip" data-role-name="${esc((r.name || '').toLowerCase())}">
                  <input type="checkbox" class="jtc-exempt-role-cb" value="${esc(r.id)}" ${selectedRoles.has(String(r.id)) ? 'checked' : ''}>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">@${esc(r.name)}</span>
                </label>
              `).join('') || '<div class="empty-state" style="padding:16px;">Rol listesi bulunamadı.</div>'}
            </div>
          </div>
        </div>

        <div class="card-v3 panel bento-6">
          <div class="panel-header">
            <div>
              <div class="panel-title">${icon('users', 15)} Zil &amp; Kilit Muaf Kullanıcı ID'leri (${userItems.length})</div>
              <div class="panel-desc">Belirtilen Discord ID'leri hiçbir özel odada kapı ziline takılmaz ve odadan atılmaz</div>
            </div>
          </div>
          <div class="panel-body form-stack">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="text" class="input mono" id="jtcExemptUserInput" placeholder="Kullanıcı ID (virgül veya boşlukla çoklu eklenebilir)" style="flex:1;min-width:200px;">
              <button type="button" class="btn btn-secondary btn-sm" id="btnAddJtcExemptUser">${icon('user-plus', 13)} ID Ekle</button>
            </div>
            <div id="jtcExemptUsersList" style="display:flex;flex-wrap:wrap;gap:8px;min-height:48px;padding:10px;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:var(--radius-md);">
              ${userItems.map(u => `
                <span class="badge badge-accent jtc-exempt-user-chip" data-user-id="${esc(u.id)}" style="padding:4px 9px;gap:6px;">
                  <span>${esc(u.label)}</span>
                  <span class="mono" style="opacity:0.7;font-size:10px;">${u.label !== u.id ? esc(u.id) : ''}</span>
                  <button type="button" class="btn-remove-jtc-user" data-remove-uid="${esc(u.id)}" style="background:transparent;border:none;color:inherit;cursor:pointer;font-weight:700;padding:0 2px;" title="Kaldır">×</button>
                </span>
              `).join('') || '<span style="font-size:12px;color:var(--text-muted);">Henüz muaf kullanıcı ID eklenmedi.</span>'}
            </div>
          </div>
          <div class="panel-footer">
            <button type="button" class="btn btn-primary" id="btnSaveJtcExemptions">${icon('check', 14)} Rol &amp; ID Muafiyetlerini Kaydet</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderJtcRoomsAndMemoryTab(rooms, hafizaList) {
    return `
      <div class="bento-grid">
        <div class="card-v3 panel bento-12">
          <div class="panel-header">
            <div>
              <div class="panel-title">${icon('headphones', 15)} Canlı Açık Özel Ses Odaları (${rooms.length})</div>
              <div class="panel-desc">Şu anda sunucuda aktif olan geçici özel odalar</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btnRefreshJtcLive">${icon('refresh', 13)} Yenile</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Oda Adı</th><th>Oda Sahibi</th><th>Doluluk</th><th>Durum</th><th>İşlem</th></tr></thead>
              <tbody>
                ${rooms.map(rm => `
                  <tr>
                    <td><strong>${esc(rm.name)}</strong><div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(rm.channelId)}</div></td>
                    <td>${esc(rm.ownerTag)}</td>
                    <td class="mono tnum">${rm.membersCount} / ${rm.userLimit === 0 ? '∞' : rm.userLimit}</td>
                    <td>
                      <span class="badge ${rm.isLocked ? 'badge-warning' : 'badge-success'}">${rm.isLocked ? 'Kilitli' : 'Açık'}</span>
                      ${rm.isHidden ? '<span class="badge badge-info">Gizli</span>' : ''}
                    </td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-jtc-close-ch="${esc(rm.channelId)}">Odayı Kapat</button></td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="empty-state">Şu anda açık geçici özel ses odası bulunmuyor.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card-v3 panel bento-12">
          <div class="panel-header">
            <div>
              <div class="panel-title">${icon('database', 15)} Oda Hafıza Kasası (${hafizaList.length})</div>
              <div class="panel-desc">Kullanıcıların kalıcı kayıtlı özel oda ayarları, kilit ve izin sayıları</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Kullanıcı ID</th><th>Kayıtlı Oda Adı</th><th>Limit</th><th>Durum</th><th>İzin / Engel</th><th>İşlem</th></tr></thead>
              <tbody>
                ${hafizaList.map(r => {
                  const allowedLen = Array.isArray(r.izinli_uyeler) ? r.izinli_uyeler.length : 0;
                  const blockedLen = Array.isArray(r.engelli_uyeler) ? r.engelli_uyeler.length : 0;
                  return `
                    <tr>
                      <td class="mono">${esc(r.user_id)}</td>
                      <td>${esc(r.oda_adi || '—')}</td>
                      <td class="mono tnum">${r.kisi_limiti ?? 0}</td>
                      <td>
                        <span class="badge ${r.kilitli ? 'badge-warning' : 'badge-success'}">${r.kilitli ? 'Kilitli' : 'Açık'}</span>
                        ${r.gizli ? '<span class="badge badge-info">Gizli</span>' : ''}
                      </td>
                      <td class="mono" style="font-size:12px;">+${allowedLen} izin • -${blockedLen} engel</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-jtc-reset="${esc(r.user_id)}">Sıfırla</button></td>
                    </tr>`;
                }).join('') || '<tr><td colspan="6" class="empty-state">Kayıtlı oda hafızası bulunmuyor.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // 1. TEK ÇATI ALTINDA BİRLEŞİK ÖZEL ODA SİSTEMİ
  Y.registerView('jtc', {
    async render() {
      const gId = Y.state.guildId;
      const [liveRes, memRes] = await Promise.all([
        api(`/api/guild/${encodeURIComponent(gId)}/jtc/live`),
        api(`/api/jtc/hafiza?guildId=${encodeURIComponent(gId)}`)
      ]);

      const jtc = liveRes?.jtc || Y.state.guildData?.settings?.jtc || {};
      const rooms = liveRes?.rooms || [];
      const hafizaList = memRes?.data || [];
      const muafKullaniciDetay = liveRes?.muafKullaniciDetay || [];
      const exemptRolesCount = Array.isArray(jtc.muafRoller) ? jtc.muafRoller.length : 0;
      const exemptUsersCount = Array.isArray(jtc.muafKullanicilar) ? jtc.muafKullanicilar.length : 0;

      let tabBody = '';
      if (jtcActiveSubtab === 'muafiyet') {
        tabBody = renderJtcExemptionsTab(jtc, muafKullaniciDetay);
      } else if (jtcActiveSubtab === 'odalar') {
        tabBody = renderJtcRoomsAndMemoryTab(rooms, hafizaList);
      } else {
        tabBody = renderJtcGeneralTab(jtc);
      }

      return `
        ${pageHeader(
          'Özel Oda Sistemi (Birleşik Yönetim Merkezi)',
          'Katıl-Oluştur odaları, kapı zili & kilit muafiyetleri (Rol / Kullanıcı ID), canlı odalar ve hafıza kasası',
          `<span class="badge ${jtc.aktif !== false ? 'badge-success' : 'badge-warning'}">${jtc.aktif !== false ? 'Sistem Aktif' : 'Sistem Pasif'}</span>`
        )}

        <div class="bento-grid">
          <div class="bento-3">
            ${UI ? UI.kpiCard({
              title: 'JTC & Kapı Zili',
              value: jtc.aktif !== false ? 'AKTİF' : 'PASİF',
              iconName: 'mic',
              tone: jtc.aktif !== false ? 'success' : 'warning',
              metaLeft: `Kapı zili: ${jtc.zilAktif !== false ? 'Açık' : 'Kapalı'}`
            }) : ''}
          </div>
          <div class="bento-3">
            ${UI ? UI.kpiCard({
              title: 'Canlı Özel Odalar',
              value: String(rooms.length),
              iconName: 'headphones',
              tone: 'info',
              metaLeft: 'Şu an ses kanallarında açık'
            }) : ''}
          </div>
          <div class="bento-3">
            ${UI ? UI.kpiCard({
              title: 'Zil & Kilit Muafiyeti',
              value: `${exemptRolesCount} Rol • ${exemptUsersCount} ID`,
              iconName: 'shield-check',
              tone: 'accent',
              metaLeft: 'Zilden muaf tutulanlar'
            }) : ''}
          </div>
          <div class="bento-3">
            ${UI ? UI.kpiCard({
              title: 'Oda Hafıza Kasası',
              value: String(hafizaList.length),
              iconName: 'database',
              tone: 'info',
              metaLeft: 'Kayıtlı kullanıcı profili'
            }) : ''}
          </div>
        </div>

        <div class="subtabs" id="jtcSubtabs">
          <button type="button" class="subtab-btn ${jtcActiveSubtab === 'genel' ? 'active' : ''}" data-jtc-tab="genel">Genel Ayarlar &amp; Lobi</button>
          <button type="button" class="subtab-btn ${jtcActiveSubtab === 'muafiyet' ? 'active' : ''}" data-jtc-tab="muafiyet">Zil &amp; Kilit Muafiyetleri (${exemptRolesCount + exemptUsersCount})</button>
          <button type="button" class="subtab-btn ${jtcActiveSubtab === 'odalar' ? 'active' : ''}" data-jtc-tab="odalar">Aktif Odalar &amp; Hafıza Kasası</button>
        </div>

        ${tabBody}
      `;
    },

    async mount() {
      const gId = Y.state.guildId;

      document.querySelectorAll('[data-jtc-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          jtcActiveSubtab = btn.getAttribute('data-jtc-tab');
          Y.navigate('jtc', true);
        });
      });

      document.querySelectorAll('[data-jtc-jump]').forEach(btn => {
        btn.addEventListener('click', () => {
          jtcActiveSubtab = btn.getAttribute('data-jtc-jump');
          Y.navigate('jtc', true);
        });
      });

      // Genel Ayarlar Kaydet
      document.getElementById('btnSaveJtc')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            jtc: {
              aktif: document.getElementById('jtcAct').checked,
              zilAktif: document.getElementById('jtcZilAktif').checked,
              lobiKanalId: document.getElementById('jtcLobby').value || null,
              kategoriId: document.getElementById('jtcCat').value || null,
              isimSablonu: document.getElementById('jtcFormat').value.trim() || "{user}'in Odası",
              varsayilanLimit: Number(document.getElementById('jtcDefaultLimit').value) || 0
            }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) {
          await Y.reloadGuildData();
          Y.navigate('jtc', true);
        }
      });

      document.getElementById('btnAutoSetupJtc')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/kurulum/ozeloda`, { method: 'POST' });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) {
          await Y.reloadGuildData();
          Y.navigate('jtc', true);
        }
      });

      // Muafiyet Rol Arama
      document.getElementById('jtcRoleSearchInput')?.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('#jtcExemptRolesGrid .check-chip').forEach(chip => {
          const name = chip.getAttribute('data-role-name') || '';
          const id = chip.querySelector('input')?.value || '';
          chip.style.display = (!q || name.includes(q) || id.includes(q)) ? 'flex' : 'none';
        });
      });

      // Muafiyet Kullanıcı ID Ekle / Kaldır
      const bindRemoveChips = () => {
        document.querySelectorAll('.btn-remove-jtc-user').forEach(btn => {
          btn.addEventListener('click', () => {
            btn.closest('.jtc-exempt-user-chip')?.remove();
          });
        });
      };
      bindRemoveChips();

      document.getElementById('btnAddJtcExemptUser')?.addEventListener('click', () => {
        const inp = document.getElementById('jtcExemptUserInput');
        const raw = (inp?.value || '').trim();
        if (!raw) return;
        const ids = raw.split(/[\s,;]+/).map(s => s.replace(/[<@!>]/g, '').trim()).filter(s => /^\d{16,22}$/.test(s));
        if (!ids.length) {
          toast('Geçerli 17-20 haneli bir Discord kullanıcı ID girmelisiniz.', 'warning');
          return;
        }
        const listEl = document.getElementById('jtcExemptUsersList');
        if (listEl) {
          const emptyMsg = listEl.querySelector('span:not(.badge)');
          if (emptyMsg && !listEl.querySelector('.jtc-exempt-user-chip')) emptyMsg.remove();
          const existing = new Set([...listEl.querySelectorAll('.jtc-exempt-user-chip')].map(el => el.getAttribute('data-user-id')));
          for (const uid of ids) {
            if (existing.has(uid)) continue;
            const span = document.createElement('span');
            span.className = 'badge badge-accent jtc-exempt-user-chip';
            span.setAttribute('data-user-id', uid);
            span.style.cssText = 'padding:4px 9px;gap:6px;';
            span.innerHTML = `<span class="mono">${esc(uid)}</span><button type="button" class="btn-remove-jtc-user" data-remove-uid="${esc(uid)}" style="background:transparent;border:none;color:inherit;cursor:pointer;font-weight:700;padding:0 2px;" title="Kaldır">×</button>`;
            listEl.appendChild(span);
          }
          bindRemoveChips();
        }
        if (inp) inp.value = '';
      });

      document.getElementById('btnSaveJtcExemptions')?.addEventListener('click', async () => {
        const muafRoller = [...document.querySelectorAll('.jtc-exempt-role-cb:checked')].map(el => el.value);
        const muafKullanicilar = [...document.querySelectorAll('.jtc-exempt-user-chip')].map(el => el.getAttribute('data-user-id'));
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            jtc: { muafRoller, muafKullanicilar }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) {
          await Y.reloadGuildData();
          Y.navigate('jtc', true);
        }
      });

      // Canlı Oda Kapatma & Hafıza Sıfırlama
      document.getElementById('btnRefreshJtcLive')?.addEventListener('click', () => Y.navigate('jtc', true));

      document.querySelectorAll('[data-jtc-close-ch]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const channelId = btn.getAttribute('data-jtc-close-ch');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/jtc/close`, {
            method: 'POST',
            body: JSON.stringify({ channelId })
          });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('jtc', true);
        });
      });

      document.querySelectorAll('[data-jtc-reset]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-jtc-reset');
          const res = await api('/api/jtc/hafiza/sil', { method: 'POST', body: JSON.stringify({ guildId: gId, userId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('jtc', true);
        });
      });
    }
  });

  // Eski #jtc-hafiza kısayolu veya favorisi için geriye dönük uyumlu köprü
  Y.registerView('jtc-hafiza', {
    async render() {
      jtcActiveSubtab = 'odalar';
      return Y.state.views.get('jtc').render();
    },
    async mount() {
      return Y.state.views.get('jtc').mount();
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
