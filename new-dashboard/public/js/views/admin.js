'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatDate, pageHeader, api, toast } = Y;

  // 1. SİSTEM YETKİLERİ (GRANULAR ACCESS CONTROL)
  Y.registerView('system-permissions', {
    async render() {
      const res = await api('/api/yetkiler');
      const defs = res?.definitions || [];
      const cmds = res?.commands || [];
      const users = res?.users || [];
      const allPerms = [...defs, ...cmds.map(c => ({ ...c, isCmd: true }))];

      return `
        ${pageHeader('Sistem & Komut Yetkileri', 'Belirli kullanıcılara bot ve dashboard üzerindeki özel sistem veya komut yetkilerini tanımlayın')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('key', 15)} Aktif Yetkili Kullanıcılar (${users.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kullanıcı</th><th>Yetkiler</th><th>Açıklama</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${users.map(u => `
                    <tr>
                      <td>${esc(u.globalName || u.username)}<div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(u.userId)}</div></td>
                      <td>
                        <div style="display:flex;gap:4px;flex-wrap:wrap;">
                          ${(u.sistemler || []).map(s => `<span class="badge badge-accent">${esc(s)}</span>`).join('')}
                        </div>
                      </td>
                      <td style="font-size:12px;color:var(--text-secondary);">${esc(u.aciklama || '—')}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-perm-del="${esc(u.userId)}">Tümünü Kaldır</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" class="empty-state">Yetki verilmiş kullanıcı bulunmuyor.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Yetki Tanımla</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Kullanıcı Discord ID</label><input type="text" class="input mono" id="permUserId" placeholder="1210571711255412787"></div>
              <div class="field"><label class="field-label">Not / Açıklama</label><input type="text" class="input" id="permNote" placeholder="Yetkilendirme notu"></div>
              <div class="field">
                <div class="field-label">
                  <span>Sistemler & Komutlar (${allPerms.length})</span>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-ghost btn-sm" id="permSelectAll">Tümü</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="permSelectNone">Temizle</button>
                  </div>
                </div>
                <input type="text" class="input" id="permSearch" placeholder="Yetki ara..." style="margin-bottom:6px;">
                <div class="check-grid" id="permCheckGrid">
                  ${allPerms.map(p => {
                    const permKey = p.key || p.id || '';
                    const permName = p.name || p.ad || p.label || permKey;
                    return `
                    <label class="check-chip" data-perm-label="${esc(permName.toLowerCase())}" title="${esc(p.desc || permName)}">
                      <input type="checkbox" class="perm-chk" value="${esc(permKey)}">
                      <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(permName)}</span>
                    </label>`;
                  }).join('')}
                </div>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddPerm">Yetkiyi Kaydet</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('permSearch')?.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('#permCheckGrid [data-perm-label]').forEach(el => {
          el.style.display = !q || el.getAttribute('data-perm-label').includes(q) ? 'flex' : 'none';
        });
      });
      document.getElementById('permSelectAll')?.addEventListener('click', () => document.querySelectorAll('.perm-chk').forEach(c => { c.checked = true; }));
      document.getElementById('permSelectNone')?.addEventListener('click', () => document.querySelectorAll('.perm-chk').forEach(c => { c.checked = false; }));

      document.getElementById('btnAddPerm')?.addEventListener('click', async () => {
        const userId = document.getElementById('permUserId').value.trim();
        const sistemler = [...document.querySelectorAll('.perm-chk:checked')].map(c => c.value);
        if (!userId || sistemler.length === 0) return toast('Kullanıcı ID ve en az bir yetki seçin.', 'warning');
        const res = await api('/api/yetkiler/ekle', {
          method: 'POST',
          body: JSON.stringify({ userId, sistemler, aciklama: document.getElementById('permNote').value.trim() })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('system-permissions', true);
      });

      document.querySelectorAll('[data-perm-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-perm-del');
          const res = await api('/api/yetkiler/sil', { method: 'POST', body: JSON.stringify({ userId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('system-permissions', true);
        });
      });
    }
  });

  // 2. WEB PANEL KULLANICILARI (RBAC MULTI-USER)
  Y.registerView('dashboard-users', {
    async render() {
      const res = await api('/api/dashboard-users');
      const users = res?.users || [];
      const catalog = res?.catalog || [];
      const guilds = Y.state.guilds || [];

      return `
        ${pageHeader('Web Panel Kullanıcıları (RBAC)', 'Alt yöneticiler için kullanıcı adı, şifre, sunucu ve sekme kısıtlamalı panel hesapları')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('users', 15)} Panel Hesapları (${users.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kullanıcı</th><th>Rol</th><th>Sunucu</th><th>Durum</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${users.map(u => `
                    <tr>
                      <td><strong>${esc(u.displayName)}</strong><div class="mono" style="font-size:11px;color:var(--text-muted);">@${esc(u.username)}</div></td>
                      <td><span class="badge ${u.isAdmin ? 'badge-accent' : 'badge-neutral'}">${esc(u.roleTitle || (u.isAdmin ? 'Admin' : 'Özel'))}</span></td>
                      <td class="mono" style="font-size:11px;">${esc(u.assignedGuildId || 'Tümü')}</td>
                      <td><span class="badge ${u.status === 'active' ? 'badge-success' : 'badge-danger'}">${esc(u.status)}</span></td>
                      <td>
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-secondary btn-sm" data-du-toggle="${u.id}:${u.status === 'active' ? 'suspended' : 'active'}">${u.status === 'active' ? 'Askıya Al' : 'Aktifleştir'}</button>
                          <button type="button" class="btn btn-danger btn-sm" data-du-del="${u.id}">Sil</button>
                        </div>
                      </td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="empty-state">Veritabanında kayıtlı panel kullanıcısı yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Panel Kullanıcısı Oluştur</div></div>
            <div class="panel-body form-stack">
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Kullanıcı Adı</label><input type="text" class="input" id="duUser" placeholder="mod_ahmet"></div>
                <div class="field"><label class="field-label">Şifre</label><input type="password" class="input" id="duPass" placeholder="Güçlü şifre"></div>
              </div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Görünen Ad</label><input type="text" class="input" id="duDisplay" placeholder="Ahmet"></div>
                <div class="field"><label class="field-label">Ünvan / Rol</label><input type="text" class="input" id="duRole" placeholder="Sunucu Moderatörü"></div>
              </div>
              <div class="field">
                <label class="field-label">Yetkili Olduğu Sunucu</label>
                <select class="select" id="duGuild">
                  <option value="">Tüm Sunucular</option>
                  ${guilds.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}
                </select>
              </div>
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Tam Yönetici (Tüm Sekmeler)</div></div>
                <label class="switch"><input type="checkbox" id="duIsAdmin"><span class="switch-track"></span></label>
              </div>
              <div class="field">
                <label class="field-label">Erişim Verilecek Sekmeler</label>
                <div class="check-grid" style="max-height:220px;">
                  ${catalog.map(c => {
                    const tabKey = c.key || c.id || '';
                    const tabName = c.name || c.ad || c.label || tabKey;
                    return `
                    <label class="check-chip" title="${esc(c.desc || tabName)}">
                      <input type="checkbox" class="du-tab-chk" value="${esc(tabKey)}">
                      <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(tabName)}</span>
                    </label>`;
                  }).join('')}
                </div>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddDu">Kullanıcıyı Oluştur</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnAddDu')?.addEventListener('click', async () => {
        const username = document.getElementById('duUser').value.trim();
        const password = document.getElementById('duPass').value;
        const isAdmin = document.getElementById('duIsAdmin').checked;
        const allowedTabs = isAdmin ? ['*'] : [...document.querySelectorAll('.du-tab-chk:checked')].map(c => c.value);
        if (!username || !password) return toast('Kullanıcı adı ve şifre zorunludur.', 'warning');
        const res = await api('/api/dashboard-users/ekle', {
          method: 'POST',
          body: JSON.stringify({
            username, password,
            displayName: document.getElementById('duDisplay').value.trim() || username,
            roleTitle: document.getElementById('duRole').value.trim() || 'Panel Yetkilisi',
            assignedGuildId: document.getElementById('duGuild').value || null,
            allowedTabs, isAdmin
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('dashboard-users', true);
      });

      document.querySelectorAll('[data-du-toggle]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const [id, status] = btn.getAttribute('data-du-toggle').split(':');
          const res = await api('/api/dashboard-users/guncelle', { method: 'POST', body: JSON.stringify({ id: Number(id), status }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('dashboard-users', true);
        });
      });

      document.querySelectorAll('[data-du-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (!confirm('Bu panel kullanıcısını kalıcı olarak silmek istiyor musunuz?')) return;
          const id = Number(btn.getAttribute('data-du-del'));
          const res = await api('/api/dashboard-users/sil', { method: 'POST', body: JSON.stringify({ id }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('dashboard-users', true);
        });
      });
    }
  });

  // 3. YEDEKLEME & AFET KURTARMA
  Y.registerView('backups', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/backups`);
      const backups = res?.backups || [];

      return `
        ${pageHeader(
          'Sunucu Yedekleri & Afet Kurtarma',
          'Kanal, rol ve ayar yedeklerini alın, geri yükleyin veya tam SQL yedeği oluşturun',
          `<button type="button" class="btn btn-secondary btn-sm" id="btnDumpSql">${icon('database', 14)} Tam SQL Dump Al</button>`
        )}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('hard-drive', 15)} Alınan Sunucu Yedekleri (${backups.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kod</th><th>Başlık</th><th>Tarih</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${backups.map(b => `
                    <tr>
                      <td class="mono">${esc(b.kod)}</td>
                      <td>${esc(b.baslik)}</td>
                      <td class="mono" style="font-size:12px;">${esc(b.tarih)}</td>
                      <td><button type="button" class="btn btn-secondary btn-sm" data-bk-restore="${esc(b.kod)}">Geri Yükle</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" class="empty-state">Yedek kaydı yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Manuel Yedek Al</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Yedek Başlığı</label><input type="text" class="input" id="bkTitle" placeholder="Örn: Büyük Güncelleme Öncesi"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnCreateBk">Sunucu & DB Yedeği Al</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnCreateBk')?.addEventListener('click', async () => {
        const title = document.getElementById('bkTitle').value.trim();
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/backup/create`, { method: 'POST', body: JSON.stringify({ title }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('backups', true);
      });

      document.getElementById('btnDumpSql')?.addEventListener('click', async () => {
        const res = await api('/api/backups/dump-sql', { method: 'POST' });
        toast(res?.success ? 'Tam SQL dump başarıyla diske alındı.' : (res?.error || 'Hata'), res?.success ? 'success' : 'error');
      });

      document.querySelectorAll('[data-bk-restore]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const backupCode = btn.getAttribute('data-bk-restore');
          if (!confirm(`${backupCode} kodlu yedeği sunucuya geri yüklemek istediğinize emin misiniz?`)) return;
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/backup/restore`, { method: 'POST', body: JSON.stringify({ backupCode }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        });
      });
    }
  });

  // 4. KURULUM & WHITE-LABEL MARKA
  Y.registerView('kurulum', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/branding`);
      const m = res?.marka || {};
      const modules = [
        { key: 'log', label: '7 Adet Denetim Logu' },
        { key: 'ticket', label: 'Ticket & Destek Sistemi' },
        { key: 'guvenlik', label: 'Güvenlik, Karantina & Honeypot' },
        { key: 'sistem', label: 'Karşılama & Otorol' },
        { key: 'ozeloda', label: 'Özel Ses Odaları (JTC)' },
        { key: 'sikayet', label: 'Şikayet Bildirim Sistemi' },
        { key: 'basvuru', label: 'Yetkili Başvuru Masası' },
        { key: 'oneri', label: 'Öneri & İstek Masası' },
        { key: 'temizle', label: 'Mükerrer Kanalları Temizle' }
      ];

      return `
        ${pageHeader(
          'Kurulum & Marka (White-Label)',
          'Tek tıkla modüler sunucu kurulumu ve özel sunucu markalama ayarları',
          `<button type="button" class="btn btn-primary btn-sm" id="btnFullSetup">${icon('zap', 14)} Tek Tıkla Tam Sunucu Kurulumu</button>`
        )}

        <div class="grid grid-2">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('sliders', 15)} Modüler Otomatik Kurulumlar</div></div>
            <div class="panel-body grid grid-2">
              ${modules.map(mod => `
                <button type="button" class="btn ${mod.key === 'temizle' ? 'btn-danger' : 'btn-secondary'}" data-setup-mod="${mod.key}">${esc(mod.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('palette', 15)} White-Label Marka Ayarları</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Özel Marka / Footer Adı</label><input type="text" class="input" id="brMarkaName" value="${esc(m.footerMetni || m.isim || '')}" placeholder="Örn: Sunucu Tech"></div>
              <div class="field"><label class="field-label">Vurgu Rengi (Hex)</label><input type="color" class="input" id="brMarkaColor" value="${esc(m.renk || '#8B5CF6')}" style="height:36px;padding:2px;"></div>
              <div class="field"><label class="field-label">Logo / İkon URL</label><input type="url" class="input" id="brMarkaIcon" value="${esc(m.ikonUrl || '')}" placeholder="https://..."></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveBranding">Marka Ayarlarını Kaydet</button></div>
          </div>
        </div>

        <div class="panel" style="margin-top: 16px;">
          <div class="panel-header">
            <div>
              <div class="panel-title">${icon('sliders', 15)} Kontrol Paneli Görünümü &amp; Sezonluk Tema</div>
              <div class="panel-desc">Winter Edition 2027, Normal Tema, Otomatik Takvim (1 Ara – 8 Oca), Kar Yağışı ve Performans tercihleri</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btnOpenWinterPrefs">Görünüm Ayarlarını Aç</button>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnOpenWinterPrefs')?.addEventListener('click', () => {
        if (window.YukioraWinter) window.YukioraWinter.openSettingsModal();
      });
      const gId = Y.state.guildId;
      document.getElementById('btnFullSetup')?.addEventListener('click', async () => {
        if (!confirm('Tüm kanallar, roller ve paneller otomatik kurulacak. Onaylıyor musunuz?')) return;
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/kurulum/tam`, { method: 'POST' });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });

      document.querySelectorAll('[data-setup-mod]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const mod = btn.getAttribute('data-setup-mod');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/kurulum/${mod}`, { method: 'POST' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) await Y.reloadGuildData();
        });
      });

      document.getElementById('btnSaveBranding')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/branding`, {
          method: 'POST',
          body: JSON.stringify({
            footerMetni: document.getElementById('brMarkaName').value.trim(),
            renk: document.getElementById('brMarkaColor').value,
            ikonUrl: document.getElementById('brMarkaIcon').value.trim()
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 5. GELİŞTİRİCİ KONSOLU (LO SUPREME)
  Y.registerView('developer', {
    async render() {
      const filesRes = await api('/api/developer/files').catch(() => ({ files: [] }));
      const files = filesRes?.files || [];

      return `
        ${pageHeader('Geliştirici Konsolu (LO Supreme)', 'Sistem onarımı, hot-reload, salt-okunur SQL konsolu, para enjeksiyonu ve kaynak dosya gezgini')}
        <div class="grid grid-2" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('code', 15)} Hızlı Sistem İşlemleri</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Geliştirici ID veya Gizli Anahtar</label><input type="password" class="input mono" id="devAuthKey" placeholder="Geliştirici ID (1210...) veya Secret Key"></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="btnDevRepair">Tüm Sistemleri Onar</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btnDevReload">Hot Reload</button>
              </div>
              <hr style="border:none;border-top:1px solid var(--border-subtle);margin:4px 0;">
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Kullanıcı ID</label><input type="text" class="input mono" id="devMoneyUid" placeholder="Discord ID"></div>
                <div class="field"><label class="field-label">Miktar (USDT)</label><input type="number" class="input mono" id="devMoneyAmt" value="10000"></div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="btnDevAddMoney">Bakiye Ekle</button>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('database', 15)} SQL Sorgu Konsolu (SELECT)</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">SQL (Yalnızca SELECT)</label><textarea class="textarea mono" id="devSqlQuery" rows="3">SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema = DATABASE() LIMIT 20;</textarea></div>
              <button type="button" class="btn btn-primary btn-sm" id="btnDevRunSql">Sorguyu Çalıştır</button>
              <pre id="devSqlOut" class="mono" style="background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:10px;font-size:11.5px;max-height:180px;overflow:auto;color:var(--text-secondary);">Sonuç burada görünecek...</pre>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Proje Dosya Gezgini (${files.length} dosya)</div></div>
          <div class="panel-body" style="max-height:220px;overflow-y:auto;">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px;">
              ${files.slice(0, 120).map(f => `<div class="mono" style="font-size:11.5px;padding:4px 8px;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(f)}</div>`).join('') || '<div class="empty-state">Dosya listesi alınamadı.</div>'}
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      const callGod = async (action, payload = {}) => {
        const keyVal = document.getElementById('devAuthKey').value.trim();
        const isNumeric = /^\d{17,22}$/.test(keyVal);
        return await api('/api/developer/god', {
          method: 'POST',
          body: JSON.stringify({
            developerId: isNumeric ? keyVal : '',
            secretKey: isNumeric ? '' : keyVal,
            action,
            payload
          })
        });
      };

      document.getElementById('btnDevRepair')?.addEventListener('click', async () => {
        const res = await callGod('auto_repair');
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.logs) document.getElementById('devSqlOut').textContent = res.logs.join('\n');
      });

      document.getElementById('btnDevReload')?.addEventListener('click', async () => {
        const res = await callGod('hot_reload');
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnDevAddMoney')?.addEventListener('click', async () => {
        const userId = document.getElementById('devMoneyUid').value.trim();
        const miktar = Number(document.getElementById('devMoneyAmt').value) || 0;
        if (!userId || !miktar) return toast('ID ve miktar zorunludur.', 'warning');
        const res = await callGod('para_ekle', { guildId: Y.state.guildId, userId, miktar });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnDevRunSql')?.addEventListener('click', async () => {
        const query = document.getElementById('devSqlQuery').value.trim();
        const res = await callGod('sql_query', { query });
        const out = document.getElementById('devSqlOut');
        if (res?.success) {
          out.textContent = JSON.stringify(res.rows || [], null, 2);
          toast(`${(res.rows || []).length} satır döndü.`, 'success');
        } else {
          out.textContent = res?.error || 'Sorgu hatası';
          toast(res?.error || 'Sorgu başarısız', 'error');
        }
      });
    }
  });
})();
