'use strict';

(() => {
  const Y = window.Yukiora;
  const UI = window.YukioraUI;
  const { icon, esc, formatDate, pageHeader, api, toast, channelOptions, roleOptions } = Y;

  // 1. SECURITY & ANTI-NUKE & ANTI-RAID
  Y.registerView('security', {
    async render() {
      const gId = Y.state.guildId;
      const [scoreRes, raidRes] = await Promise.all([
        api(`/api/guild/${encodeURIComponent(gId)}/security-score`),
        api(`/api/guild/${encodeURIComponent(gId)}/antiraid`)
      ]);

      const settings = Y.state.guildData?.settings || {};
      const antiNuke = settings.antiNuke || {};
      const korumalar = settings.korumalar || {};
      const botKoruma = korumalar.bot_ekleme || korumalar.bot || {};
      const raid = raidRes?.data || {};
      const score = Number(scoreRes?.score ?? 0);
      const checks = Array.isArray(scoreRes?.checks) ? scoreRes.checks : [];
      const activeChecks = checks.filter(c => Boolean(c.status ?? c.ok)).length;

      return `
        ${pageHeader(
          'Güvenlik & Anti-Nuke Merkezi',
          'Sunucu kalkanı, acil panik kilidi, Anti-Raid token radarı ve Anti-Nuke limitleri',
          `
            <button type="button" class="btn btn-danger btn-sm" id="btnLockdownOn">${icon('lock', 14)} Acil Panik Kilidi</button>
            <button type="button" class="btn btn-success btn-sm" id="btnLockdownOff">${icon('unlock', 14)} Kilidi Kaldır</button>
          `
        )}

        <div class="bento-grid">
          <div class="card-v3 panel bento-4">
            <div class="panel-body" style="display:flex;align-items:center;gap:16px;">
              ${UI ? UI.radialGauge({ value: score, max: 100, size: 108, strokeWidth: 9, subtitle: '/ 100', mode: 'security' }) : ''}
              <div style="flex:1;min-width:0;">
                <div style="font-size:13.5px;font-weight:600;color:var(--text-primary);">Sunucu Güvenlik Skoru</div>
                <div style="font-size:12px;color:var(--text-muted);margin:4px 0 8px;">${activeChecks} / ${checks.length || 6} modül aktif</div>
                ${UI ? UI.linearProgress({ value: activeChecks, max: Math.max(1, checks.length || 6), mode: 'security', size: 'mini' }) : ''}
              </div>
            </div>
          </div>
          <div class="bento-3">
            ${UI ? UI.kpiCard({
              title: 'Gece / Kalkan Modu',
              value: raid.geceModu ? 'AÇIK' : 'KAPALI',
              iconName: 'shield-check',
              tone: raid.geceModu ? 'success' : 'info',
              metaLeft: '15 gün hesap yaşı & nick filtresi',
              metaRight: raid.geceModu ? 'Aktif' : 'Beklemede'
            }) : `<div class="kpi-card"><div class="kpi-value">${raid.geceModu ? 'AÇIK' : 'KAPALI'}</div></div>`}
          </div>
          <div class="bento-2">
            ${UI ? UI.kpiCard({
              title: 'Savaş Modu (Raid)',
              value: raid.saldiriModu ? `${raid.saldiriKalanDk} dk` : 'PASİF',
              iconName: 'shield-alert',
              tone: raid.saldiriModu ? 'danger' : 'success',
              metaLeft: 'Otomatik saldırı savunması'
            }) : `<div class="kpi-card"><div class="kpi-value">${raid.saldiriModu ? `${raid.saldiriKalanDk} dk` : 'PASİF'}</div></div>`}
          </div>
          <div class="bento-3">
            ${UI ? UI.kpiCard({
              title: 'Engellenen Token',
              value: String(raid.toplamEngellenen ?? 0),
              iconName: 'ban',
              tone: (raid.toplamEngellenen ?? 0) > 0 ? 'warning' : 'info',
              metaLeft: `Kanallar: ${raid.kanallarKilitli ? 'Kilitli' : 'Normal'}`,
              metaRight: 'Anti-Raid'
            }) : `<div class="kpi-card"><div class="kpi-value">${raid.toplamEngellenen ?? 0}</div></div>`}
          </div>
        </div>

        <div class="grid grid-2" style="margin-bottom: 18px;">
          <div class="panel">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('shield', 15)} Anti-Nuke & Bot Koruması</div>
                <div class="panel-desc">Yetkisiz kanal/rol silme ve bot ekleme saldırılarını engeller</div>
              </div>
            </div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding: 6px 0; border-bottom: 1px solid var(--border-subtle);">
                <div class="setting-info">
                  <div class="setting-name">Anti-Nuke Koruması</div>
                  <div class="setting-help">Toplu kanal, rol ve ban işlemlerinde yetki düşürme / ceza uygular</div>
                </div>
                <label class="switch"><input type="checkbox" id="secAntiNukeActive" ${antiNuke.aktif ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="setting-row" style="padding: 6px 0; border-bottom: 1px solid var(--border-subtle);">
                <div class="setting-info">
                  <div class="setting-name">Yetkisiz Bot Ekleme Koruması</div>
                  <div class="setting-help">Whitelist dışındaki botları sunucuya girer girmez yasaklar</div>
                </div>
                <label class="switch"><input type="checkbox" id="secBotShieldActive" ${botKoruma.aktif ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="grid grid-2">
                <div class="field">
                  <label class="field-label">Kanal Silme Limiti</label>
                  <input type="number" class="input mono" id="secChannelLimit" value="${esc(antiNuke.kanalSilmeLimiti ?? 2)}" min="1" max="20">
                </div>
                <div class="field">
                  <label class="field-label">Rol Silme Limiti</label>
                  <input type="number" class="input mono" id="secRoleLimit" value="${esc(antiNuke.rolSilmeLimiti ?? 2)}" min="1" max="20">
                </div>
                <div class="field">
                  <label class="field-label">Ban / Kick Limiti</label>
                  <input type="number" class="input mono" id="secBanLimit" value="${esc(antiNuke.banLimiti ?? 3)}" min="1" max="20">
                </div>
                <div class="field">
                  <label class="field-label">Ceza Türü</label>
                  <select class="select" id="secPenaltyType">
                    <option value="ban" ${antiNuke.ceza === 'ban' ? 'selected' : ''}>Yasakla (Ban)</option>
                    <option value="kick" ${antiNuke.ceza === 'kick' ? 'selected' : ''}>Sunucudan At (Kick)</option>
                    <option value="rol_al" ${antiNuke.ceza === 'rol_al' ? 'selected' : ''}>Yetkileri Al</option>
                  </select>
                </div>
              </div>
            </div>
            <div class="panel-footer">
              <button type="button" class="btn btn-primary" id="btnSaveSecurity">${icon('check', 14)} Korumaları Kaydet</button>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <div>
                <div class="panel-title">${icon('shield-alert', 15)} Demir Kubbe — Canlı Anti-Raid Kontrolleri</div>
                <div class="panel-desc">Anlık saldırı savunma modları ve engellenen token geçmişi</div>
              </div>
            </div>
            <div class="panel-body form-stack">
              <div class="grid grid-2">
                <button type="button" class="btn btn-secondary" data-raid-action="${raid.geceModu ? 'gece_kapat' : 'gece_ac'}">
                  ${raid.geceModu ? 'Gece Modunu Kapat' : 'Gece Modunu Aç'}
                </button>
                <button type="button" class="btn ${raid.saldiriModu ? 'btn-danger' : 'btn-secondary'}" data-raid-action="${raid.saldiriModu ? 'savas_durdur' : 'savas_baslat'}">
                  ${raid.saldiriModu ? 'Savaş Modunu Durdur' : '20dk Savaş Modu Başlat'}
                </button>
                <button type="button" class="btn btn-secondary" data-raid-action="kanallari_kilitle">Tüm Kanalları Kilitle</button>
                <button type="button" class="btn btn-secondary" data-raid-action="kanallari_ac">Kanal Kilidini Kaldır</button>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
                <span class="field-label">Son Engellenen Tokenlar</span>
                <button type="button" class="btn btn-ghost btn-sm" data-raid-action="temizle">Kayıtları Temizle</button>
              </div>
              <div class="table-wrap" style="max-height:190px;overflow-y:auto;border:1px solid var(--border-subtle);border-radius:var(--radius-md);">
                <table class="data-table">
                  <thead><tr><th>Kullanıcı</th><th>Sebep</th></tr></thead>
                  <tbody>
                    ${(raid.sonEngellenenler || []).slice(0, 15).map(t => `
                      <tr>
                        <td class="mono" style="font-size:12px;">${esc(t.tag || t.userId || '—')}</td>
                        <td style="font-size:12px;color:var(--text-secondary);">${esc(t.sebep || 'Şüpheli token')}</td>
                      </tr>
                    `).join('') || '<tr><td colspan="2" class="empty-state" style="padding:18px;">Engellenen token kaydı yok.</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnSaveSecurity')?.addEventListener('click', async () => {
        const payload = {
          antiNuke: {
            aktif: document.getElementById('secAntiNukeActive').checked,
            kanalSilmeLimiti: Number(document.getElementById('secChannelLimit').value) || 2,
            rolSilmeLimiti: Number(document.getElementById('secRoleLimit').value) || 2,
            banLimiti: Number(document.getElementById('secBanLimit').value) || 3,
            ceza: document.getElementById('secPenaltyType').value
          },
          korumalar: {
            bot_ekleme: { aktif: document.getElementById('secBotShieldActive').checked }
          }
        };
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/settings`, { method: 'POST', body: JSON.stringify(payload) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });

      document.getElementById('btnLockdownOn')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/emergency-lockdown`, { method: 'POST', body: JSON.stringify({ lock: true }) });
        toast(res?.message || res?.error, res?.success ? 'warning' : 'error');
      });

      document.getElementById('btnLockdownOff')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/emergency-lockdown`, { method: 'POST', body: JSON.stringify({ lock: false }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.querySelectorAll('[data-raid-action]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const action = btn.getAttribute('data-raid-action');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/antiraid/action`, { method: 'POST', body: JSON.stringify({ action }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('security', true);
        });
      });
    }
  });

  // 2. CAPTCHA & ANTI-ALT (HESAP YAŞI + GÜVENLİK KALKANI)
  Y.registerView('hesap-yasi', {
    async render() {
      const gId = Y.state.guildId;
      const [ageRes, shieldRes] = await Promise.all([
        api(`/api/guild/${encodeURIComponent(gId)}/hesap-yasi`),
        api(`/api/guild/${encodeURIComponent(gId)}/guvenlik-kalkani`)
      ]);
      const a = ageRes?.settings || {};
      const s = shieldRes?.settings || {};
      const logs = ageRes?.logs || [];

      return `
        ${pageHeader('Captcha & Hesap Yaşı Kalkanı', 'Yeni açılan şüpheli alt hesapları otomatik tespit edip karantinaya alın veya Captcha doğrulaması uygulayın')}

        <div class="grid grid-2" style="margin-bottom: 18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('user-check', 15)} Gatekeeper (Hesap Yaşı Kalkanı)</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Anti-Alt Koruması Aktif</div></div>
                <label class="switch"><input type="checkbox" id="hyAktif" ${a.aktif ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="grid grid-2">
                <div class="field">
                  <label class="field-label">Minimum Hesap Yaşı (Gün)</label>
                  <input type="number" class="input mono" id="hyMinGun" value="${esc(a.min_gun ?? 15)}" min="1" max="365">
                </div>
                <div class="field">
                  <label class="field-label">Uygulanacak İşlem</label>
                  <select class="select" id="hyAksiyon">
                    <option value="karantina" ${a.aksiyon === 'karantina' ? 'selected' : ''}>Karantinaya Al</option>
                    <option value="kick" ${a.aksiyon === 'kick' ? 'selected' : ''}>Sunucudan At (Kick)</option>
                    <option value="ban" ${a.aksiyon === 'ban' ? 'selected' : ''}>Yasakla (Ban)</option>
                    <option value="log" ${a.aksiyon === 'log' ? 'selected' : ''}>Sadece Logla</option>
                  </select>
                </div>
              </div>
              <div class="field"><label class="field-label">Karantina / Şüpheli Rolü</label><select class="select" id="hyRol">${roleOptions(a.karantina_rol_id)}</select></div>
              <div class="field"><label class="field-label">Log Kanalı</label><select class="select" id="hyLog">${channelOptions('text', a.log_kanal_id)}</select></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveHy">Hesap Yaşı Ayarlarını Kaydet</button></div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('shield', 15)} Görsel Captcha Kalkanı</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Görsel Captcha Doğrulaması</div><div class="setting-help">Şüpheli girişlere görsel kod doğrulaması sunar</div></div>
                <label class="switch"><input type="checkbox" id="gkCaptcha" ${s.captchaAktif ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="grid grid-2">
                <div class="field">
                  <label class="field-label">Minimum Yaş Eşiği (Gün)</label>
                  <input type="number" class="input mono" id="gkMinGun" value="${esc(s.minHesapYasiGun ?? 7)}" min="1" max="365">
                </div>
                <div class="field">
                  <label class="field-label">Captcha Aksiyonu</label>
                  <select class="select" id="gkAksiyon">
                    <option value="karantina" ${s.yeniHesapAksiyonu === 'karantina' ? 'selected' : ''}>Karantina</option>
                    <option value="supheli_rol" ${s.yeniHesapAksiyonu === 'supheli_rol' ? 'selected' : ''}>Şüpheli Rol</option>
                    <option value="kick" ${s.yeniHesapAksiyonu === 'kick' ? 'selected' : ''}>Kick</option>
                    <option value="log" ${s.yeniHesapAksiyonu === 'log' ? 'selected' : ''}>Sadece Log</option>
                  </select>
                </div>
              </div>
              <div class="field"><label class="field-label">Şüpheli Rolü</label><select class="select" id="gkSupheliRol">${roleOptions(s.supheliRolId)}</select></div>
              <div class="field"><label class="field-label">Karantina Rolü</label><select class="select" id="gkKarantinaRol">${roleOptions(s.karantinaRolId)}</select></div>
              <div class="field"><label class="field-label">Güvenlik Log Kanalı</label><select class="select" id="gkLog">${channelOptions('text', s.logKanalId)}</select></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveGk">Captcha Ayarlarını Kaydet</button></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Son Engellenen Yeni Hesaplar</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Kullanıcı ID</th><th>Etiket</th><th>Hesap Yaşı</th><th>Aksiyon</th><th>Tarih</th></tr></thead>
              <tbody>
                ${logs.map(l => `
                  <tr>
                    <td class="mono">${esc(l.user_id)}</td>
                    <td>${esc(l.kullanici_adi || '—')}</td>
                    <td class="mono">${esc(l.hesap_yasi_gun ?? '—')} gün</td>
                    <td><span class="badge badge-warning">${esc(l.aksiyon || 'engellendi')}</span></td>
                    <td class="mono" style="font-size:12px;">${formatDate(l.tarih || l.olusturma_tarihi)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="empty-state">Engellenen hesap kaydı bulunmuyor.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnSaveHy')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/hesap-yasi`, {
          method: 'POST',
          body: JSON.stringify({
            aktif: document.getElementById('hyAktif').checked,
            min_gun: Number(document.getElementById('hyMinGun').value) || 15,
            aksiyon: document.getElementById('hyAksiyon').value,
            karantina_rol_id: document.getElementById('hyRol').value || null,
            log_kanal_id: document.getElementById('hyLog').value || null
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnSaveGk')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/guvenlik-kalkani`, {
          method: 'POST',
          body: JSON.stringify({
            captchaAktif: document.getElementById('gkCaptcha').checked,
            minHesapYasiGun: Number(document.getElementById('gkMinGun').value) || 7,
            yeniHesapAksiyonu: document.getElementById('gkAksiyon').value,
            supheliRolId: document.getElementById('gkSupheliRol').value || null,
            karantinaRolId: document.getElementById('gkKarantinaRol').value || null,
            logKanalId: document.getElementById('gkLog').value || null
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 3. AUTOMOD & DEEPSHIELD
  Y.registerView('automod', {
    async render() {
      const df = Y.state.guildData?.settings?.derin_filtre || {};
      const kor = Y.state.guildData?.settings?.korumalar || {};
      const items = [
        { id: 'amKufur', label: 'Küfür & Hakaret Filtresi', help: 'Türkçe/İngilizce argo ve hakaret içeren mesajları siler', checked: Boolean(df.kufur || kor.kufur?.aktif) },
        { id: 'amReklam', label: 'Discord Davet & Reklam Koruması', help: 'Sunucu dışı discord.gg ve izinsiz reklam linklerini engeller', checked: Boolean(df.reklam || kor.reklam?.aktif) },
        { id: 'amCaps', label: 'Aşırı Büyük Harf (Caps-Lock) Koruması', help: 'Tamamı büyük harfli spam mesajları temizler', checked: Boolean(df.caps || kor.caps_lock?.aktif) },
        { id: 'amSpam', label: 'Flood & Spam Koruması', help: 'Kısa sürede ardışık tekrarlanan mesajları durdurur', checked: Boolean(df.spam || kor.spam?.aktif) }
      ];

      return `
        ${pageHeader('AutoMod & DeepShield', 'Yapay zeka destekli derin sohbet filtreleri ve otomatik koruma kuralları')}
        <div class="panel">
          <div class="panel-header"><div class="panel-title">${icon('shield-alert', 15)} Aktif Sohbet Kalkanları</div></div>
          <div class="setting-list">
            ${items.map(it => `
              <div class="setting-row">
                <div class="setting-info">
                  <div class="setting-name">${esc(it.label)}</div>
                  <div class="setting-help">${esc(it.help)}</div>
                </div>
                <label class="switch"><input type="checkbox" id="${it.id}" ${it.checked ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
            `).join('')}
          </div>
          <div class="panel-footer">
            <button type="button" class="btn btn-primary" id="btnSaveAutomod">${icon('check', 14)} Filtreleri Kaydet</button>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSaveAutomod')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            derin_filtre: {
              kufur: document.getElementById('amKufur').checked,
              reklam: document.getElementById('amReklam').checked,
              caps: document.getElementById('amCaps').checked,
              spam: document.getElementById('amSpam').checked
            }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 4. HONEYPOT BOT TUZAĞI
  Y.registerView('honeypot', {
    async render() {
      const hp = Y.state.guildData?.settings?.honeypot || {};
      return `
        ${pageHeader('Honeypot Bot Tuzağı', 'Self-bot ve spam hesaplarını yakalamak için tuzak kanal yapılandırması')}
        <div class="panel" style="max-width:720px;">
          <div class="panel-header"><div class="panel-title">${icon('bug', 15)} Tuzak Kanal & Cezalandırma</div></div>
          <div class="panel-body form-stack">
            <div class="field"><label class="field-label">Tuzak Metin Kanalı</label><select class="select" id="hpChannel">${channelOptions('text', hp.kanalId)}</select></div>
            <div class="field"><label class="field-label">Karantina Rolü (Seçilen aksiyon karantina ise)</label><select class="select" id="hpRole">${roleOptions(hp.karantinaRolId)}</select></div>
            <div class="field"><label class="field-label">Honeypot Log Kanalı</label><select class="select" id="hpLog">${channelOptions('text', hp.logKanalId)}</select></div>
            <div class="field">
              <label class="field-label">Tuzak Tetiklendiğinde Uygulanacak Ceza</label>
              <select class="select" id="hpPunishment">
                <option value="ban" ${hp.ceza === 'ban' ? 'selected' : ''}>Kalıcı Yasakla (Ban)</option>
                <option value="kick" ${hp.ceza === 'kick' ? 'selected' : ''}>Sunucudan At (Kick)</option>
                <option value="karantina" ${hp.ceza === 'karantina' ? 'selected' : ''}>Karantinaya Al</option>
              </select>
            </div>
          </div>
          <div class="panel-footer">
            <button type="button" class="btn btn-primary" id="btnDeployHoneypot">${icon('send', 14)} Tuzak Mesajını Kur & Aktif Et</button>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnDeployHoneypot')?.addEventListener('click', async () => {
        const channelId = document.getElementById('hpChannel').value;
        if (!channelId) return toast('Lütfen bir tuzak kanalı seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/honeypot/send`, {
          method: 'POST',
          body: JSON.stringify({
            channelId,
            quarantineRoleId: document.getElementById('hpRole').value || null,
            logChannelId: document.getElementById('hpLog').value || null,
            punishment: document.getElementById('hpPunishment').value
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 5. GLOBAL KARA LİSTE
  Y.registerView('karaliste', {
    async render() {
      const res = await api('/api/karaliste');
      const list = res?.list || [];

      return `
        ${pageHeader('Global Kara Liste', 'Bot komutları ve web panel erişimi kalıcı olarak engellenen Discord kullanıcıları')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('ban', 15)} Yasaklı Kullanıcılar (${list.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kullanıcı ID</th><th>Sebep</th><th>Tarih</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${list.map(k => `
                    <tr>
                      <td class="mono">${esc(k.user_id || k.userId)}</td>
                      <td>${esc(k.sebep || 'Belirtilmedi')}</td>
                      <td class="mono" style="font-size:12px;">${formatDate(k.tarih || k.olusturma_tarihi)}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-kl-del="${esc(k.user_id || k.userId)}">Kaldır</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" class="empty-state">Kara listede kullanıcı yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Global Yasak Ekle</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Kullanıcı Discord ID</label><input type="text" class="input mono" id="klUserId" placeholder="1210571711255412787"></div>
              <div class="field"><label class="field-label">Yasaklama Sebebi</label><textarea class="textarea" id="klReason" placeholder="Saldırı girişimi, dolandırıcılık..."></textarea></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-danger" id="btnAddKl">Kara Listeye Ekle</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnAddKl')?.addEventListener('click', async () => {
        const userId = document.getElementById('klUserId').value.trim();
        const sebep = document.getElementById('klReason').value.trim();
        if (!userId) return toast('Kullanıcı ID zorunludur.', 'warning');
        const res = await api('/api/karaliste/ekle', { method: 'POST', body: JSON.stringify({ userId, sebep }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('karaliste', true);
      });

      document.querySelectorAll('[data-kl-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-kl-del');
          const res = await api('/api/karaliste/sil', { method: 'POST', body: JSON.stringify({ userId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('karaliste', true);
        });
      });
    }
  });

  // 6. WHITELIST & ROL MUAFİYETİ
  Y.registerView('whitelist', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/whitelist`);
      const list = res?.whitelist || [];

      return `
        ${pageHeader('Whitelist & Rol Muafiyeti', 'Anti-Nuke ve güvenlik filtrelerinden muaf tutulacak güvenilir kullanıcılar ve roller')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('shield-check', 15)} Muafiyet Listesi (${list.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Tür</th><th>Hedef</th><th>ID</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${list.map(w => `
                    <tr>
                      <td><span class="badge ${w.target_type === 'role' ? 'badge-info' : 'badge-accent'}">${w.target_type === 'role' ? 'Rol' : 'Kullanıcı'}</span></td>
                      <td>${esc(w.targetName || w.target_id)}</td>
                      <td class="mono">${esc(w.target_id)}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-wl-del="${esc(w.target_id)}">Kaldır</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" class="empty-state">Muafiyet listesi boş.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Muafiyet Ekle</div></div>
            <div class="panel-body form-stack">
              <div class="field">
                <label class="field-label">Hedef Türü</label>
                <select class="select" id="wlType">
                  <option value="user">Kullanıcı ID</option>
                  <option value="role">Sunucu Rolü</option>
                </select>
              </div>
              <div class="field" id="wlUserField">
                <label class="field-label">Kullanıcı Discord ID</label>
                <input type="text" class="input mono" id="wlUserId" placeholder="1210571711255412787">
              </div>
              <div class="field" id="wlRoleField" style="display:none;">
                <label class="field-label">Rol Seçin</label>
                <select class="select" id="wlRoleId">${roleOptions()}</select>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddWl">Listeye Ekle</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      const typeSel = document.getElementById('wlType');
      typeSel?.addEventListener('change', () => {
        const isRole = typeSel.value === 'role';
        document.getElementById('wlUserField').style.display = isRole ? 'none' : 'flex';
        document.getElementById('wlRoleField').style.display = isRole ? 'flex' : 'none';
      });

      document.getElementById('btnAddWl')?.addEventListener('click', async () => {
        const type = typeSel.value;
        const targetId = type === 'role' ? document.getElementById('wlRoleId').value : document.getElementById('wlUserId').value.trim();
        if (!targetId) return toast('Lütfen geçerli bir kullanıcı ID veya rol seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/whitelist`, { method: 'POST', body: JSON.stringify({ targetId, type }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('whitelist', true);
      });

      document.querySelectorAll('[data-wl-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const targetId = btn.getAttribute('data-wl-del');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/whitelist`, { method: 'DELETE', body: JSON.stringify({ targetId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('whitelist', true);
        });
      });
    }
  });

  // 7. MERKEZİ DENETİM LOGLARI
  Y.registerView('logs', {
    async render() {
      const lk = Y.state.guildData?.settings?.log_kanallari || {};
      const fields = [
        { id: 'logMesaj', label: 'Mesaj Düzenleme / Silme Logu', val: lk.mesaj?.mesaj || lk.genel?.mesaj },
        { id: 'logUye', label: 'Üye Giriş / Çıkış Logu', val: lk.uye?.giris_cikis || lk.genel?.giris_cikis },
        { id: 'logSes', label: 'Ses Kanalı Hareket Logu', val: lk.ses?.ses || lk.genel?.ses },
        { id: 'logMod', label: 'Moderasyon & Ceza Logu', val: lk.moderasyon?.ceza || lk.genel?.ceza },
        { id: 'logGuvenlik', label: 'Güvenlik & Koruma Logu', val: lk.moderasyon?.guvenlik || lk.moderasyon?.koruma },
        { id: 'logRolKanal', label: 'Rol & Kanal Değişiklik Logu', val: lk.sunucu?.rol || lk.genel?.sunucu },
        { id: 'logEkonomi', label: 'Ekonomi & Oyun Logu', val: lk.ekonomi?.genel || lk.genel?.ekonomi }
      ];

      return `
        ${pageHeader(
          'Merkezi Denetim Logları',
          'Sunucu içi tüm denetim ve etkinlik kayıtlarının yönlendirileceği kanallar',
          `<button type="button" class="btn btn-secondary btn-sm" id="btnAutoLogs">${icon('zap', 14)} 7 Log Kanalını Otomatik Kur</button>`
        )}
        <div class="panel">
          <div class="panel-header"><div class="panel-title">${icon('scroll-text', 15)} Log Kanalı Eşleştirmeleri</div></div>
          <div class="panel-body grid grid-2">
            ${fields.map(f => `
              <div class="field">
                <label class="field-label">${esc(f.label)}</label>
                <select class="select" id="${f.id}">${channelOptions('text', f.val)}</select>
              </div>
            `).join('')}
          </div>
          <div class="panel-footer">
            <button type="button" class="btn btn-primary" id="btnSaveLogs">${icon('check', 14)} Log Kanallarını Kaydet</button>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnAutoLogs')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/logs/auto-setup`, { method: 'POST' });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) {
          await Y.reloadGuildData();
          Y.navigate('logs', true);
        }
      });

      document.getElementById('btnSaveLogs')?.addEventListener('click', async () => {
        const guv = document.getElementById('logGuvenlik').value || null;
        const payload = {
          log_kanallari: {
            mesaj: { mesaj: document.getElementById('logMesaj').value || null },
            uye: { giris_cikis: document.getElementById('logUye').value || null },
            ses: { ses: document.getElementById('logSes').value || null },
            moderasyon: { ceza: document.getElementById('logMod').value || null, guvenlik: guv, koruma: guv },
            sunucu: { rol: document.getElementById('logRolKanal').value || null },
            ekonomi: { genel: document.getElementById('logEkonomi').value || null }
          }
        };
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/settings`, { method: 'POST', body: JSON.stringify(payload) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });
})();
