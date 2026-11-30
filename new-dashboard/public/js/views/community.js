'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatNum, formatDate, pageHeader, api, toast, channelOptions, roleOptions } = Y;

  // 1. HOŞ GELDİN & VEDA
  Y.registerView('welcome', {
    async render() {
      const s = Y.state.guildData?.settings || {};
      const hg = s.hosgeldin || {};
      const gorselTur = s.gorsel_gorunumleri?.hosgeldin || hg.tur || 'embed';

      return `
        ${pageHeader('Hoş Geldin & Karşılama', 'Sunucuya katılan veya ayrılan üyeler için mesaj, kanal ve görsel modu yapılandırması')}
        <div class="panel" style="max-width:780px;">
          <div class="panel-header"><div class="panel-title">${icon('door-open', 15)} Karşılama Ayarları</div></div>
          <div class="panel-body form-stack">
            <div class="grid grid-2">
              <div class="field"><label class="field-label">Hoş Geldin Kanalı</label><select class="select" id="wlcChannel">${channelOptions('text', hg.kanalId)}</select></div>
              <div class="field"><label class="field-label">Ayrılma / Veda Kanalı</label><select class="select" id="wlcByeChannel">${channelOptions('text', hg.cikisKanalId)}</select></div>
            </div>
            <div class="field">
              <label class="field-label">Gönderim Modu</label>
              <select class="select" id="wlcMode">
                <option value="embed" ${gorselTur !== 'gorsel' ? 'selected' : ''}>Zengin Embed Kartı</option>
                <option value="gorsel" ${gorselTur === 'gorsel' ? 'selected' : ''}>Özel Canvas Görsel Kartı</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label">Hoş Geldin Mesaj Şablonu</label>
              <textarea class="textarea" id="wlcMessage" placeholder="Hoş geldin {uye}! {sunucu} sunucusuna katıldın. Toplam {sayi} üyeyiz.">${esc(hg.mesaj || '')}</textarea>
              <span class="field-hint">Değişkenler: <code class="mono">{uye}</code>, <code class="mono">{sunucu}</code>, <code class="mono">{sayi}</code></span>
            </div>
            <div class="field">
              <label class="field-label">Ayrılma Mesaj Şablonu</label>
              <textarea class="textarea" id="wlcByeMessage" placeholder="Görüşürüz {uye}, sunucudan ayrıldı.">${esc(hg.cikisMesaj || '')}</textarea>
            </div>
          </div>
          <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveWelcome">${icon('check', 14)} Karşılama Ayarlarını Kaydet</button></div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSaveWelcome')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            hosgeldin: {
              kanalId: document.getElementById('wlcChannel').value || null,
              cikisKanalId: document.getElementById('wlcByeChannel').value || null,
              tur: document.getElementById('wlcMode').value,
              mesaj: document.getElementById('wlcMessage').value,
              cikisMesaj: document.getElementById('wlcByeMessage').value
            }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 2. KAYIT MASASI & OTOROL
  Y.registerView('registration', {
    async render() {
      const s = Y.state.guildData?.settings || {};
      const roles = Y.state.guildData?.roles || [];
      const uyeOtorolSet = new Set(s.hosgeldin?.uyeRolIds || (s.kayitsiz_rol ? [s.kayitsiz_rol] : []));
      const botOtorolSet = new Set(s.hosgeldin?.botRolIds || []);

      return `
        ${pageHeader('Kayıt Masası & Otorol', 'Kayıt rolleri, yetkili izinleri ve sunucuya katılan üye/botlar için çoklu otomatik roller')}
        <div class="grid grid-2" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('user-plus', 15)} Kayıt Rol & Kanal Yapılandırması</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Kayıt Yetkili Rolü</label><select class="select" id="regStaffRole">${roleOptions(s.kayit_yetkili_rol)}</select></div>
              <div class="field"><label class="field-label">Kayıtsız Rolü</label><select class="select" id="regUnregRole">${roleOptions(s.kayitsiz_rol)}</select></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Erkek Üye Rolü</label><select class="select" id="regMaleRole">${roleOptions(s.kayit_erkek_rol)}</select></div>
                <div class="field"><label class="field-label">Kadın Üye Rolü</label><select class="select" id="regFemaleRole">${roleOptions(s.kayit_kiz_rol)}</select></div>
              </div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Kayıt Kanalı</label><select class="select" id="regChannel">${channelOptions('text', s.kayit_kanali)}</select></div>
                <div class="field"><label class="field-label">Kayıt Log Kanalı</label><select class="select" id="regLogChannel">${channelOptions('text', s.kayit_log_kanali)}</select></div>
              </div>
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Otomatik Kayıt Modu</div><div class="setting-help">Katılan üyelere belirlenen rolü anında tanımlar</div></div>
                <label class="switch"><input type="checkbox" id="regAutoActive" ${s.oto_kayit_aktif ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('users', 15)} Çoklu Otorol Seçimi</div></div>
            <div class="panel-body form-stack">
              <div class="field">
                <label class="field-label">Üye Otorolleri (Birden fazla seçilebilir)</label>
                <div class="check-grid" style="max-height:140px;">
                  ${roles.map(r => `<label class="check-chip"><input type="checkbox" class="reg-uye-rol" value="${esc(r.id)}" ${uyeOtorolSet.has(r.id) ? 'checked' : ''}><span>@${esc(r.name)}</span></label>`).join('')}
                </div>
              </div>
              <div class="field">
                <label class="field-label">Bot Otorolleri</label>
                <div class="check-grid" style="max-height:140px;">
                  ${roles.map(r => `<label class="check-chip"><input type="checkbox" class="reg-bot-rol" value="${esc(r.id)}" ${botOtorolSet.has(r.id) ? 'checked' : ''}><span>@${esc(r.name)}</span></label>`).join('')}
                </div>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveReg">${icon('check', 14)} Kayıt & Otorol Kaydet</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSaveReg')?.addEventListener('click', async () => {
        const uyeRoller = [...document.querySelectorAll('.reg-uye-rol:checked')].map(el => el.value);
        const botRoller = [...document.querySelectorAll('.reg-bot-rol:checked')].map(el => el.value);
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            kayit_yetkili_rol: document.getElementById('regStaffRole').value || null,
            kayitsiz_rol: document.getElementById('regUnregRole').value || null,
            kayit_erkek_rol: document.getElementById('regMaleRole').value || null,
            kayit_kiz_rol: document.getElementById('regFemaleRole').value || null,
            kayit_kanali: document.getElementById('regChannel').value || null,
            kayit_log_kanali: document.getElementById('regLogChannel').value || null,
            oto_kayit_aktif: document.getElementById('regAutoActive').checked,
            otorol_uye_roller: uyeRoller,
            otorol_bot_roller: botRoller
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 3. DAVET TAKİPÇİSİ
  Y.registerView('invites', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/invites`);
      const list = res?.invites || [];

      return `
        ${pageHeader(
          'Davet & Ödül Takipçisi',
          'Üyelerin sunucuya kazandırdığı gerçek, sahte ve ayrılan davet istatistikleri',
          `<select class="select" id="invPanelCh" style="width:200px;height:32px;">${channelOptions('text')}</select>
           <button type="button" class="btn btn-primary btn-sm" id="btnSetupInvPanel">Davet Paneli Kur</button>`
        )}
        <div class="panel">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Sıra</th><th>Kullanıcı</th><th>Net Davet</th><th>Toplam</th><th>Ayrılan</th><th>Sahte</th></tr></thead>
              <tbody>
                ${list.map((inv, idx) => `
                  <tr>
                    <td class="mono">#${idx + 1}</td>
                    <td>${esc(inv.username || inv.userTag || inv.userId)}</td>
                    <td class="mono" style="font-weight:600;color:var(--status-success);">${inv.net ?? inv.real ?? 0}</td>
                    <td class="mono">${inv.total ?? inv.normal ?? 0}</td>
                    <td class="mono">${inv.leaves ?? inv.left ?? 0}</td>
                    <td class="mono">${inv.fake ?? 0}</td>
                  </tr>
                `).join('') || '<tr><td colspan="6" class="empty-state">Davet kaydı bulunamadı.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSetupInvPanel')?.addEventListener('click', async () => {
        const channelId = document.getElementById('invPanelCh').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/invites/setup-panel`, { method: 'POST', body: JSON.stringify({ channelId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 4. TAG & SEMBOL SENKRONU
  Y.registerView('tag', {
    async render() {
      const s = Y.state.guildData?.settings || {};
      return `
        ${pageHeader('Tag & Sembol Senkronizasyonu', 'Kullanıcı adında veya global isminde tag bulunduranlara otomatik rol tanımlama')}
        <div class="panel" style="max-width:640px;">
          <div class="panel-header"><div class="panel-title">${icon('tag', 15)} Tag Ayarları</div></div>
          <div class="panel-body form-stack">
            <div class="field"><label class="field-label">Sunucu Tagı / Sembolü</label><input type="text" class="input" id="tagSymbol" value="${esc(s.tag_sembol || s.tag?.sembol || '')}" placeholder="Örn: ✦ veya Yukiora"></div>
            <div class="field"><label class="field-label">Tag Rolü</label><select class="select" id="tagRole">${roleOptions(s.tag_rol_id || s.tag?.rolId)}</select></div>
            <div class="field"><label class="field-label">Tag Log Kanalı</label><select class="select" id="tagLog">${channelOptions('text', s.tag_log_kanal_id || s.tag?.logKanalId)}</select></div>
          </div>
          <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveTag">${icon('check', 14)} Tag Ayarlarını Kaydet</button></div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSaveTag')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            tag_sembol: document.getElementById('tagSymbol').value.trim(),
            tag_rol_id: document.getElementById('tagRole').value || null,
            tag_log_kanal_id: document.getElementById('tagLog').value || null
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 5. CANLI SAYAÇLAR
  Y.registerView('counters', {
    async render() {
      const s = Y.state.guildData?.settings || {};
      return `
        ${pageHeader('Canlı Sayaç Odaları', 'Ses kanalında gerçek zamanlı üye ve hedef sayacı gösterimi')}
        <div class="grid grid-2">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('bar-chart', 15)} Manuel Sayaç Kanalı</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Sayaç Ses Kanalı</label><select class="select" id="cntCh">${channelOptions('voice', s.sayac_kanal_id || s.sayac?.toplamKanalId)}</select></div>
              <div class="field"><label class="field-label">Hedef Üye Sayısı</label><input type="number" class="input mono" id="cntTarget" value="${esc(s.sayac_hedef || s.sayac?.hedef || 500)}" min="10"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveCounter">Ayarları Kaydet</button></div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('zap', 15)} Otomatik 3'lü Sayaç Kategorisi</div></div>
            <div class="panel-body form-stack">
              <p class="panel-desc">Toplam Üye, Aktif Üye ve Rekor kanallarını tek tıkla sunucuda oluşturur ve bağlar.</p>
              <div class="field"><label class="field-label">Hedef Üye Sayısı</label><input type="number" class="input mono" id="cntAutoTarget" value="${esc(s.sayac_hedef || 1000)}" min="10"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-secondary" id="btnAutoCounter">Otomatik Kategori Kur</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnSaveCounter')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            sayac_kanal_id: document.getElementById('cntCh').value || null,
            sayac_hedef: Number(document.getElementById('cntTarget').value) || 500
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });

      document.getElementById('btnAutoCounter')?.addEventListener('click', async () => {
        const target = Number(document.getElementById('cntAutoTarget').value) || 1000;
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/counters/setup`, { method: 'POST', body: JSON.stringify({ target }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 6. SEVİYE & XP SİSTEMİ
  Y.registerView('leveling', {
    async render() {
      const gId = Y.state.guildId;
      const [rewRes, memRes] = await Promise.all([
        api(`/api/guild/${encodeURIComponent(gId)}/level-rewards`),
        api(`/api/guild/${encodeURIComponent(gId)}/level-members?limit=50`)
      ]);
      const s = Y.state.guildData?.settings || {};
      const rewards = rewRes?.rewards || [];
      const members = memRes?.members || [];

      return `
        ${pageHeader('Seviye & XP Sistemi', 'Sohbet/ses seviye ayarları, seviye rol ödülleri ve üye XP yönetimi')}
        <div class="grid grid-2" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('award', 15)} Seviye Ayarları & XP Verme</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Seviye Sistemi Aktif</div></div>
                <label class="switch"><input type="checkbox" id="lvlActive" ${s.seviye?.aktif !== false ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="field"><label class="field-label">Seviye Atlama Bildirim Kanalı</label><select class="select" id="lvlLogCh">${channelOptions('text', s.seviye?.logKanalId || s.seviye_log_kanal)}</select></div>
              <button type="button" class="btn btn-primary" id="btnSaveLvl">Seviye Ayarlarını Kaydet</button>
              <hr style="border:none;border-top:1px solid var(--border-subtle);margin:6px 0;">
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Kullanıcı ID</label><input type="text" class="input mono" id="xpUserId" placeholder="1210571711255412787"></div>
                <div class="field"><label class="field-label">Miktar (XP)</label><input type="number" class="input mono" id="xpAmount" value="500" min="1"></div>
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-secondary" id="btnGiveXp">XP Ekle</button>
                <button type="button" class="btn btn-danger" id="btnResetXp">Üye XP Sıfırla</button>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Seviye Rol Ödülleri (${rewards.length})</div></div>
            <div class="panel-body form-stack">
              <div class="grid grid-3">
                <div class="field"><label class="field-label">Seviye</label><input type="number" class="input mono" id="rewLevel" value="10" min="1"></div>
                <div class="field"><label class="field-label">Tür</label><select class="select" id="rewType"><option value="chat">Sohbet</option><option value="ses">Ses</option></select></div>
                <div class="field"><label class="field-label">Rol</label><select class="select" id="rewRole">${roleOptions()}</select></div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="btnAddLvlRew">Ödül Rolü Ekle</button>
              <div class="table-wrap" style="max-height:200px;overflow-y:auto;">
                <table class="data-table">
                  <thead><tr><th>Tür</th><th>Seviye</th><th>Rol</th><th>İşlem</th></tr></thead>
                  <tbody>
                    ${rewards.map(r => `
                      <tr>
                        <td><span class="badge ${r.tur === 'ses' ? 'badge-info' : 'badge-accent'}">${esc(r.tur || 'chat')}</span></td>
                        <td class="mono">Lv.${r.seviye}</td>
                        <td class="mono" style="font-size:12px;">${esc(r.rol_id)}</td>
                        <td><button type="button" class="btn btn-ghost btn-icon" data-del-rew="${r.seviye}:${r.rol_id}:${r.tur || 'chat'}">${icon('trash', 14)}</button></td>
                      </tr>
                    `).join('') || '<tr><td colspan="4" class="empty-state">Ödül tanımlı değil.</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Aktif Üye Seviye Sıralaması (Top 50)</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Sıra</th><th>Kullanıcı</th><th>Sohbet Seviye / XP</th><th>Ses Seviye / Süre</th><th>Mesaj</th></tr></thead>
              <tbody>
                ${members.map((m, i) => `
                  <tr>
                    <td class="mono">#${i + 1}</td>
                    <td>${esc(m.username || m.userId)}<div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(m.userId)}</div></td>
                    <td class="mono">Lv.${m.chatLevel ?? m.level ?? 0} (${formatNum(m.chatXp ?? m.xp ?? 0)} XP)</td>
                    <td class="mono">Lv.${m.voiceLevel ?? 0} (${formatNum(m.voiceMinutes ?? 0)} dk)</td>
                    <td class="mono">${formatNum(m.messageCount ?? 0)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="empty-state">Seviye verisi yok.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnSaveLvl')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            seviye: { aktif: document.getElementById('lvlActive').checked, logKanalId: document.getElementById('lvlLogCh').value || null }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });

      document.getElementById('btnGiveXp')?.addEventListener('click', async () => {
        const userId = document.getElementById('xpUserId').value.trim();
        const amount = Number(document.getElementById('xpAmount').value) || 0;
        if (!userId || !amount) return toast('Kullanıcı ID ve miktar girin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/give-xp`, { method: 'POST', body: JSON.stringify({ userId, amount }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('leveling', true);
      });

      document.getElementById('btnResetXp')?.addEventListener('click', async () => {
        const userId = document.getElementById('xpUserId').value.trim();
        if (!userId) return toast('Kullanıcı ID girin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/reset-xp`, { method: 'POST', body: JSON.stringify({ userId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('leveling', true);
      });

      document.getElementById('btnAddLvlRew')?.addEventListener('click', async () => {
        const level = Number(document.getElementById('rewLevel').value);
        const roleId = document.getElementById('rewRole').value;
        const type = document.getElementById('rewType').value;
        if (!level || !roleId) return toast('Seviye ve rol seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/level-reward`, { method: 'POST', body: JSON.stringify({ level, roleId, type }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('leveling', true);
      });

      document.querySelectorAll('[data-del-rew]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const [level, roleId, type] = btn.getAttribute('data-del-rew').split(':');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/level-reward`, { method: 'DELETE', body: JSON.stringify({ level: Number(level), roleId, type }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('leveling', true);
        });
      });
    }
  });

  // 7. BOOSTER RENKLERİ
  Y.registerView('booster-renkler', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/booster-renkler?guildId=${encodeURIComponent(gId)}`);
      const colors = res?.colors || [];
      const boosters = res?.boosters || [];

      return `
        ${pageHeader(
          'Booster Renk Paleti',
          'Sunucuyu takviye eden üyeler için özel renk rolü seçme paneli',
          `<select class="select" id="bstCh" style="width:200px;height:32px;">${channelOptions('text')}</select>
           <button type="button" class="btn btn-primary btn-sm" id="btnDeployBooster">Renk Paneli Kur</button>`
        )}
        <div class="grid grid-2">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('palette', 15)} Tanımlı Renkler (${colors.length})</div></div>
            <div class="setting-list">
              ${colors.map(c => `
                <div class="setting-row">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <span style="width:16px;height:16px;border-radius:4px;background:${esc(c.colorHex)};border:1px solid var(--border-strong);"></span>
                    <span class="setting-name">${esc(c.name)}</span>
                  </div>
                  <span class="mono" style="font-size:12px;color:var(--text-muted);">${esc(c.roleId)}</span>
                </div>
              `).join('') || '<div class="empty-state">Renk tanımı yok.</div>'}
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Aktif Booster Üyeler (${boosters.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Üye</th><th>Seçili Renk</th></tr></thead>
                <tbody>
                  ${boosters.map(b => `
                    <tr>
                      <td>${esc(b.displayName)} <span class="mono" style="font-size:11px;color:var(--text-muted);">@${esc(b.username)}</span></td>
                      <td>${b.activeColor ? `<span class="badge badge-neutral">${esc(b.activeColor.name)}</span>` : '<span style="color:var(--text-muted);">Seçilmedi</span>'}</td>
                    </tr>
                  `).join('') || '<tr><td colspan="2" class="empty-state">Aktif booster bulunamadı.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnDeployBooster')?.addEventListener('click', async () => {
        const channelId = document.getElementById('bstCh').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api('/api/booster-renkler/kur', { method: 'POST', body: JSON.stringify({ channelId, guildId: Y.state.guildId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 8. İTİRAF & İLİŞKİ MASASI
  Y.registerView('social', {
    async render() {
      const gId = Y.state.guildId;
      const [confRes, relRes] = await Promise.all([
        api(`/api/guild/${encodeURIComponent(gId)}/confessions`),
        api(`/api/guild/${encodeURIComponent(gId)}/relationships`)
      ]);

      const locked = confRes?.locked;
      const confessions = confRes?.confessions || [];
      const couples = relRes?.couples || [];

      return `
        ${pageHeader('İtiraf & İlişki Masası', 'Anonim itiraf moderasyonu ve sunucu içi evlilik kayıtları')}

        <div class="grid grid-2" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('lock', 15)} İtiraf Masası Erişimi & Panel</div></div>
            <div class="panel-body form-stack">
              ${locked ? `
                <div class="field">
                  <label class="field-label">İtiraf Paneli Güvenlik Şifresi</label>
                  <div style="display:flex;gap:8px;">
                    <input type="password" class="input" id="confUnlockPass" placeholder="Kurucu parolasını girin...">
                    <button type="button" class="btn btn-primary" id="btnUnlockConf">Kilidi Aç</button>
                  </div>
                </div>
              ` : `
                <div class="field"><label class="field-label">İtiraf Kanalı</label><select class="select" id="confCh">${channelOptions('text', confRes?.channelId)}</select></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" id="btnSaveConfSettings">İtiraf Panelini Kur</button>
                  <button type="button" class="btn btn-danger btn-sm" id="btnClearAllConf">Tüm İtirafları Temizle</button>
                </div>
              `}
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('heart', 15)} Sosyal Panel Gönder</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Hedef Kanal</label><select class="select" id="socCh">${channelOptions('text')}</select></div>
              <div class="field">
                <label class="field-label">Panel Türü</label>
                <select class="select" id="socType">
                  <option value="iliski">İlişki & Evlilik Paneli</option>
                  <option value="itiraf">İtiraf Masası Paneli</option>
                </select>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnDeploySoc">Paneli Gönder</button></div>
          </div>
        </div>

        ${!locked ? `
          <div class="panel" style="margin-bottom:18px;">
            <div class="panel-header"><div class="panel-title">Son İtiraflar (${confessions.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>#</th><th>Yazar</th><th>Kategori</th><th>İçerik</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${confessions.slice(0, 30).map(c => `
                    <tr>
                      <td class="mono">#${esc(c.id)}</td>
                      <td>${esc(c.author?.username || c.author?.id || 'Anonim')}</td>
                      <td><span class="badge badge-neutral">${esc(c.kategori || 'Genel')}</span></td>
                      <td style="max-width:360px;">${esc(c.metin || c.content)}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-del-conf="${esc(c.id)}">Sil</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="empty-state">İtiraf kaydı yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Evli Çiftler (${couples.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Eş 1</th><th>Eş 2</th><th>Ortak Kasa</th><th>Sevgi Puanı</th></tr></thead>
              <tbody>
                ${couples.map(c => `
                  <tr>
                    <td>${esc(c.user1Tag || c.userId)}</td>
                    <td>${esc(c.user2Tag || c.partnerId)}</td>
                    <td class="mono">${formatNum(c.ortakKasa)} USDT</td>
                    <td class="mono">${formatNum(c.sevgiPuani)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="empty-state">Evli çift kaydı yok.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnUnlockConf')?.addEventListener('click', async () => {
        const password = document.getElementById('confUnlockPass').value;
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/confessions/verify-auth`, { method: 'POST', body: JSON.stringify({ password }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('social', true);
      });

      document.getElementById('btnSaveConfSettings')?.addEventListener('click', async () => {
        const channelId = document.getElementById('confCh').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/confessions/settings`, { method: 'POST', body: JSON.stringify({ channelId, deployPanel: true }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnClearAllConf')?.addEventListener('click', async () => {
        if (!confirm('Tüm itiraf arşivini silmek istediğinize emin misiniz?')) return;
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/confessions/clear-all`, { method: 'DELETE' });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('social', true);
      });

      document.querySelectorAll('[data-del-conf]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del-conf');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/confessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('social', true);
        });
      });

      document.getElementById('btnDeploySoc')?.addEventListener('click', async () => {
        const channelId = document.getElementById('socCh').value;
        const panelType = document.getElementById('socType').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/social/deploy-panel`, { method: 'POST', body: JSON.stringify({ channelId, panelType }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 9. İLTİFAT & SOHBET OYUNLARI
  Y.registerView('compliments', {
    async render() {
      const gId = Y.state.guildId;
      const [compRes, gameRes] = await Promise.all([
        api(`/api/guild/${encodeURIComponent(gId)}/compliments`),
        api(`/api/guild/${encodeURIComponent(gId)}/chat-games`)
      ]);
      const cs = compRes?.settings || {};
      const gs = gameRes?.settings || {};
      const cItems = compRes?.items || [];
      const gItems = gameRes?.items || [];

      return `
        ${pageHeader('İltifat & Sohbet Oyunları', 'Otomatik iltifat motoru ve sohbet içi soru-cevap etkinlik ayarları')}
        <div class="grid grid-2" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('heart', 15)} İltifat Motoru (${cItems.length} Mesaj)</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">İltifat Motoru Aktif</div></div>
                <label class="switch"><input type="checkbox" id="cmpActive" ${cs.aktif ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="field"><label class="field-label">İltifat Kanalı</label><select class="select" id="cmpCh">${channelOptions('text', cs.kanalId)}</select></div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-primary btn-sm" id="btnSaveCmp">Ayarları Kaydet</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btnTrigCmp">Şimdi İltifat Tetikle</button>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('message-square', 15)} Sohbet Oyunları (${gItems.length} Soru)</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Sohbet Oyunları Aktif</div></div>
                <label class="switch"><input type="checkbox" id="cgActive" ${gs.aktif ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="field"><label class="field-label">Oyun Kanalı</label><select class="select" id="cgCh">${channelOptions('text', gs.kanalId)}</select></div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-primary btn-sm" id="btnSaveCg">Ayarları Kaydet</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btnTrigCg">Soru Başlat</button>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnSaveCmp')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/compliments/settings`, {
          method: 'POST',
          body: JSON.stringify({ aktif: document.getElementById('cmpActive').checked, kanalId: document.getElementById('cmpCh').value || null })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnTrigCmp')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/compliments/trigger`, { method: 'POST', body: JSON.stringify({ channelId: document.getElementById('cmpCh').value || null }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnSaveCg')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/chat-games/settings`, {
          method: 'POST',
          body: JSON.stringify({ aktif: document.getElementById('cgActive').checked, kanalId: document.getElementById('cgCh').value || null })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnTrigCg')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/chat-games/trigger`, { method: 'POST', body: JSON.stringify({ channelId: document.getElementById('cgCh').value || null }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 10. DESTEK BİLETLERİ (TICKETS)
  Y.registerView('tickets', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/tickets/${encodeURIComponent(gId)}`);
      const tickets = res?.tickets || [];
      const tk = Y.state.guildData?.settings?.ticket || {};

      return `
        ${pageHeader('Destek Biletleri (Tickets)', 'Bilet ayarları, panel gönderimi ve son açılan destek talepleri')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('ticket', 15)} Son Destek Talepleri (${tickets.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>No</th><th>Talep Sahibi</th><th>Konu</th><th>Durum</th><th>Tarih</th></tr></thead>
                <tbody>
                  ${tickets.map(t => `
                    <tr>
                      <td class="mono">#${t.ticketNo}</td>
                      <td>${esc(t.ownerTag)}</td>
                      <td>${esc(t.topic)}</td>
                      <td><span class="badge ${t.status === 'acik' ? 'badge-success' : 'badge-neutral'}">${esc(t.status)}</span></td>
                      <td class="mono" style="font-size:12px;">${formatDate(t.createdAt)}</td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="empty-state">Bilet kaydı yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Bilet Paneli & Ayarlar</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Yetkili Rolü</label><select class="select" id="tkRole">${roleOptions(tk.yetkiliRolId)}</select></div>
              <div class="field"><label class="field-label">Açık Bilet Kategorisi</label><select class="select" id="tkCat">${channelOptions('categories', tk.kategoriId)}</select></div>
              <div class="field"><label class="field-label">Transkript Log Kanalı</label><select class="select" id="tkLog">${channelOptions('text', tk.logKanalId)}</select></div>
              <button type="button" class="btn btn-secondary" id="btnSaveTk">Ayarları Kaydet</button>
              <hr style="border:none;border-top:1px solid var(--border-subtle);margin:4px 0;">
              <div class="field"><label class="field-label">Panel Gönderilecek Kanal</label><select class="select" id="tkPanelCh">${channelOptions('text')}</select></div>
              <div class="field"><label class="field-label">Panel Başlığı</label><input type="text" class="input" id="tkPanelTitle" value="Yukiora Destek Merkezi"></div>
              <button type="button" class="btn btn-primary" id="btnDeployTk">Ticket Panelini Kur</button>
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnSaveTk')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            ticket_yetkili_rol: document.getElementById('tkRole').value || null,
            ticket_kategori_acik: document.getElementById('tkCat').value || null,
            ticket_log_kanal: document.getElementById('tkLog').value || null
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });

      document.getElementById('btnDeployTk')?.addEventListener('click', async () => {
        const channelId = document.getElementById('tkPanelCh').value;
        const title = document.getElementById('tkPanelTitle').value.trim();
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/ticket/setup-panel`, { method: 'POST', body: JSON.stringify({ channelId, title }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });
})();
