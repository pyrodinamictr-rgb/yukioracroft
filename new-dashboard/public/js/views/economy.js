'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatNum, formatDate, pageHeader, api, toast, channelOptions, roleOptions } = Y;

  // 1. EKONOMİ & BORSA
  Y.registerView('economy', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/economy/top?guildId=${encodeURIComponent(gId)}`);
      const top = res?.top || [];
      const eco = Y.state.guildData?.settings?.ekonomi || {};

      return `
        ${pageHeader('Ekonomi & Kripto Borsa', 'Sunucu zenginler sıralaması ve günlük maaş / ekonomi parametreleri')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('coins', 15)} Zenginler Sıralaması (Top 20)</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>#</th><th>Üye</th><th>Nakit</th><th>Banka</th><th>Toplam</th></tr></thead>
                <tbody>
                  ${top.map(u => `
                    <tr>
                      <td class="mono">#${u.rank}</td>
                      <td>${esc(u.username)}<div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(u.userId)}</div></td>
                      <td class="mono">${formatNum(u.bakiye)}</td>
                      <td class="mono">${formatNum(u.banka)}</td>
                      <td class="mono" style="font-weight:600;color:var(--status-success);">${formatNum(u.toplam)} USDT</td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="empty-state">Ekonomi kaydı yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Ekonomi Parametreleri</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Günlük Minimum Ödül (USDT)</label><input type="number" class="input mono" id="ecoMin" value="${esc(eco.gunlukMin ?? 50)}" min="0"></div>
              <div class="field"><label class="field-label">Günlük Maksimum Ödül (USDT)</label><input type="number" class="input mono" id="ecoMax" value="${esc(eco.gunlukMax ?? 150)}" min="1"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveEco">Ayarları Kaydet</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSaveEco')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/settings`, {
          method: 'POST',
          body: JSON.stringify({
            ekonomi: {
              gunlukMin: Number(document.getElementById('ecoMin').value) || 50,
              gunlukMax: Number(document.getElementById('ecoMax').value) || 150
            }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });

  // 2. ÖZEL MARKET & EŞYALAR
  Y.registerView('market', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/market`);
      const items = res?.items || [];
      const eq = res?.equipmentCatalog || [];

      return `
        ${pageHeader('Özel Market & Eşyalar', 'Sunucuya özel market ürünleri tanımlayın veya yerleşik ekipman kataloğunu inceleyin')}
        <div class="grid grid-asymmetric" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('shopping-bag', 15)} Özel Market Ürünleri (${items.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kod</th><th>Ad</th><th>Fiyat</th><th>Tür</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${items.map(it => `
                    <tr>
                      <td class="mono">${esc(it.esya_id)}</td>
                      <td>${esc(it.isim)}<div style="font-size:11.5px;color:var(--text-muted);">${esc(it.aciklama || '')}</div></td>
                      <td class="mono">${formatNum(it.fiyat)} USDT</td>
                      <td><span class="badge badge-neutral">${esc(it.tur || 'esya')}</span></td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-del-mkt="${esc(it.esya_id)}">Sil</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="empty-state">Özel market ürünü yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Ürün Ekle</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Eşya Kodu</label><input type="text" class="input mono" id="mktId" placeholder="vip_kasa"></div>
              <div class="field"><label class="field-label">Ürün Adı</label><input type="text" class="input" id="mktName" placeholder="VIP Üyelik Paketi"></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Fiyat (USDT)</label><input type="number" class="input mono" id="mktPrice" value="5000" min="1"></div>
                <div class="field"><label class="field-label">Tür</label><select class="select" id="mktType"><option value="esya">Eşya</option><option value="rol">Rol</option><option value="kasa">Kasa</option></select></div>
              </div>
              <div class="field"><label class="field-label">Açıklama</label><input type="text" class="input" id="mktDesc" placeholder="Ürün açıklaması"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddMkt">Markete Ekle</button></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Yerleşik Oyun Ekipman Kataloğu (${eq.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Ekipman</th><th>Kategori</th><th>Fiyat</th></tr></thead>
              <tbody>
                ${eq.map(e => `
                  <tr>
                    <td class="mono">${esc(e.id)}</td>
                    <td>${esc(e.emoji || '')} ${esc(e.isim)}</td>
                    <td><span class="badge badge-accent">${esc(e.kategori || 'ekipman')}</span></td>
                    <td class="mono">${formatNum(e.fiyat)} USDT</td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="empty-state">Katalog verisi yok.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnAddMkt')?.addEventListener('click', async () => {
        const itemId = document.getElementById('mktId').value.trim();
        const name = document.getElementById('mktName').value.trim();
        if (!itemId || !name) return toast('Kod ve ad zorunludur.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/market`, {
          method: 'POST',
          body: JSON.stringify({
            itemId, name,
            price: Number(document.getElementById('mktPrice').value) || 1000,
            type: document.getElementById('mktType').value,
            description: document.getElementById('mktDesc').value.trim()
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('market', true);
      });

      document.querySelectorAll('[data-del-mkt]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const itemId = btn.getAttribute('data-del-mkt');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/market`, { method: 'DELETE', body: JSON.stringify({ itemId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('market', true);
        });
      });
    }
  });

  // 3. EĞLENCE & MACERA SİSTEMLERİ
  Y.registerView('entertainment', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/game-systems`);
      const s = res?.settings || {};
      const st = res?.stats || {};

      return `
        ${pageHeader(
          'Eğlence & Macera Sistemleri',
          'Maden, balık, soygun, borsa ve kumarhane oyun motorlarını ve rehber panellerini yönetin',
          `<select class="select" id="entPanelCh" style="width:190px;height:32px;">${channelOptions('text')}</select>
           <button type="button" class="btn btn-primary btn-sm" id="btnEntSendAll">Rehber Paneli Kur</button>`
        )}

        <div class="grid grid-4" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-label">Kazılan Maden</div><div class="kpi-value">${formatNum(st.maden?.totalMined)}</div><div class="kpi-meta">${st.maden?.totalTypes || 0} çeşit cevher</div></div>
          <div class="kpi-card"><div class="kpi-label">Tutulan Balık</div><div class="kpi-value">${formatNum(st.balik?.totalFish)}</div><div class="kpi-meta">${st.balik?.totalTypes || 0} çeşit balık</div></div>
          <div class="kpi-card"><div class="kpi-label">Kripto Yatırımcı</div><div class="kpi-value">${formatNum(st.borsa?.cryptoInvestors)}</div><div class="kpi-meta">${st.borsa?.activeCoins || 0} aktif coin</div></div>
          <div class="kpi-card"><div class="kpi-label">Soygun Mekanı</div><div class="kpi-value">${formatNum(st.soygun?.totalOperations)}</div><div class="kpi-meta">7 kumarhane oyunu</div></div>
        </div>

        <div class="panel" style="margin-bottom:18px;">
          <div class="panel-header"><div class="panel-title">Ortak Eğlence Log Kanalı & Panel Gönderimi</div></div>
          <div class="panel-body grid grid-2">
            <div class="field">
              <label class="field-label">Ortak Oyun Log Kanalı</label>
              <div style="display:flex;gap:8px;">
                <select class="select" id="entLogCh">${channelOptions('text', s.eglenceLogKanalId)}</select>
                <button type="button" class="btn btn-primary btn-sm" id="btnSaveEntLog">Kaydet</button>
              </div>
            </div>
            <div class="field">
              <label class="field-label">Modül Paneli Gönder</label>
              <div style="display:flex;gap:8px;">
                <select class="select" id="entPanelType">
                  <option value="eglence">Genel Eğlence Rehberi</option>
                  <option value="borsa">Canlı Kripto Borsa Paneli</option>
                  <option value="kumarhane">Kumarhane HQ Lobisi</option>
                  <option value="komutlar">Üye Komut Rehberi</option>
                </select>
                <button type="button" class="btn btn-secondary btn-sm" id="btnEntSendSpecific">Gönder</button>
              </div>
            </div>
          </div>
        </div>

        <div class="grid grid-3">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">Maden Motoru</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:2px 0;"><span class="setting-name">Aktif</span><label class="switch"><input type="checkbox" id="gsMadenAct" ${s.maden?.aktif !== false ? 'checked' : ''}><span class="switch-track"></span></label></div>
              <div class="field"><label class="field-label">Bekleme (sn)</label><input type="number" class="input mono" id="gsMadenCd" value="${esc(s.maden?.cooldown ?? 45)}"></div>
              <div class="field"><label class="field-label">Fiyat Çarpanı</label><input type="text" class="input mono" id="gsMadenMult" value="${esc(s.maden?.marketMultiplier ?? '1.0')}"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary btn-sm" id="btnSaveMaden">Kaydet</button></div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Balıkçılık Motoru</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:2px 0;"><span class="setting-name">Aktif</span><label class="switch"><input type="checkbox" id="gsBalikAct" ${s.balik?.aktif !== false ? 'checked' : ''}><span class="switch-track"></span></label></div>
              <div class="field"><label class="field-label">Bekleme (sn)</label><input type="number" class="input mono" id="gsBalikCd" value="${esc(s.balik?.cooldown ?? 30)}"></div>
              <div class="field"><label class="field-label">Fiyat Çarpanı</label><input type="text" class="input mono" id="gsBalikMult" value="${esc(s.balik?.marketMultiplier ?? '1.0')}"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary btn-sm" id="btnSaveBalik">Kaydet</button></div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Soygun Motoru</div></div>
            <div class="panel-body form-stack">
              <div class="setting-row" style="padding:2px 0;"><span class="setting-name">Aktif</span><label class="switch"><input type="checkbox" id="gsSoygunAct" ${s.soygun?.aktif !== false ? 'checked' : ''}><span class="switch-track"></span></label></div>
              <div class="field"><label class="field-label">Bekleme (dk)</label><input type="number" class="input mono" id="gsSoygunCd" value="${esc(s.soygun?.cooldown ?? 120)}"></div>
              <div class="field"><label class="field-label">Ceza Çarpanı</label><input type="text" class="input mono" id="gsSoygunMult" value="${esc(s.soygun?.penaltyMultiplier ?? '1.0')}"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary btn-sm" id="btnSaveSoygun">Kaydet</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      const saveSys = async (system, settings) => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/game-systems/settings`, { method: 'POST', body: JSON.stringify({ system, settings }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      };

      document.getElementById('btnSaveEntLog')?.addEventListener('click', () => saveSys('eglence_log', { logKanalId: document.getElementById('entLogCh').value || null }));
      document.getElementById('btnSaveMaden')?.addEventListener('click', () => saveSys('maden', {
        aktif: document.getElementById('gsMadenAct').checked,
        cooldown: Number(document.getElementById('gsMadenCd').value) || 45,
        marketMultiplier: document.getElementById('gsMadenMult').value
      }));
      document.getElementById('btnSaveBalik')?.addEventListener('click', () => saveSys('balik', {
        aktif: document.getElementById('gsBalikAct').checked,
        cooldown: Number(document.getElementById('gsBalikCd').value) || 30,
        marketMultiplier: document.getElementById('gsBalikMult').value
      }));
      document.getElementById('btnSaveSoygun')?.addEventListener('click', () => saveSys('soygun', {
        aktif: document.getElementById('gsSoygunAct').checked,
        cooldown: Number(document.getElementById('gsSoygunCd').value) || 120,
        penaltyMultiplier: document.getElementById('gsSoygunMult').value
      }));

      const sendPanel = async (sysType) => {
        const channelId = document.getElementById('entPanelCh').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/game-systems/send-panel`, { method: 'POST', body: JSON.stringify({ system: sysType, channelId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      };
      document.getElementById('btnEntSendAll')?.addEventListener('click', () => sendPanel('eglence'));
      document.getElementById('btnEntSendSpecific')?.addEventListener('click', () => sendPanel(document.getElementById('entPanelType').value));
    }
  });

  // 4. KUMARHANE & ŞANS MASASI (Sezon Sıralaması + Şans Takviyeleri)
  Y.registerView('casino-sans', {
    async render() {
      const gId = Y.state.guildId;
      const [boostsRes, sezonRes] = await Promise.all([
        api(`/api/guild/${encodeURIComponent(gId)}/luck-boosts`),
        api(`/api/guild/${encodeURIComponent(gId)}/kumarhane/sezon`)
      ]);
      const boosts = boostsRes?.boosts || [];
      const ranking = sezonRes?.ranking || [];

      return `
        ${pageHeader('Kumarhane & Şans Masası', 'Kullanıcı şans çarpanı takviyeleri ve aktif kumarhane sezon sıralaması')}
        <div class="grid grid-asymmetric" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('dice', 15)} Aktif Şans Takviyeleri (${boosts.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kullanıcı</th><th>Çarpan</th><th>Sebep</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${boosts.map(b => `
                    <tr>
                      <td>${esc(b.userTag || b.userId)}</td>
                      <td class="mono"><span class="badge badge-warning">${esc(b.multiplier || b.carpan)}x</span></td>
                      <td>${esc(b.reason || b.sebep || '—')}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-del-boost="${esc(b.userId || b.user_id)}">Kaldır</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" class="empty-state">Aktif şans takviyesi yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Şans Takviyesi Tanımla</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Kullanıcı ID</label><input type="text" class="input mono" id="lbUserId" placeholder="1210571711255412787"></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Çarpan (Örn: 2.0)</label><input type="number" step="0.1" class="input mono" id="lbMult" value="1.5" min="1.1" max="10"></div>
                <div class="field"><label class="field-label">Süre (Dakika)</label><input type="number" class="input mono" id="lbDur" value="60" min="1"></div>
              </div>
              <div class="field"><label class="field-label">Sebep</label><input type="text" class="input" id="lbReason" value="Yönetici Şans Takviyesi"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddBoost">Takviye Ver</button></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Kumarhane Sezon Liderlik Tablosu (${ranking.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Sıra</th><th>Oyuncu ID</th><th>Net Kazanç / Puan</th><th>Toplam Oyun</th></tr></thead>
              <tbody>
                ${ranking.map((r, i) => `
                  <tr>
                    <td class="mono">#${i + 1}</td>
                    <td class="mono">${esc(r.userId || r.user_id)}</td>
                    <td class="mono" style="color:var(--status-success);">${formatNum(r.netKazanc ?? r.puan ?? 0)} USDT</td>
                    <td class="mono">${formatNum(r.oyunSayisi ?? r.toplam_oyun ?? 0)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="empty-state">Sezon sıralaması kaydı yok.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnAddBoost')?.addEventListener('click', async () => {
        const userId = document.getElementById('lbUserId').value.trim();
        if (!userId) return toast('Kullanıcı ID zorunludur.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/luck-boosts`, {
          method: 'POST',
          body: JSON.stringify({
            userId,
            multiplier: Number(document.getElementById('lbMult').value) || 1.5,
            durationMinutes: Number(document.getElementById('lbDur').value) || 60,
            reason: document.getElementById('lbReason').value.trim()
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('casino-sans', true);
      });

      document.querySelectorAll('[data-del-boost]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const userId = btn.getAttribute('data-del-boost');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/luck-boosts`, { method: 'DELETE', body: JSON.stringify({ userId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('casino-sans', true);
        });
      });
    }
  });

  // 5. ÇEKİLİŞ MASASI
  Y.registerView('giveaways', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/giveaways`);
      const list = res?.giveaways || [];

      return `
        ${pageHeader('Canlı Çekiliş Masası', 'Ödüllü çekilişler başlatın, erken bitirin veya yeniden kazanan seçin')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('gift', 15)} Çekiliş Kayıtları (${list.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>#</th><th>Ödül</th><th>Kazanan</th><th>Durum</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${list.map(g => `
                    <tr>
                      <td class="mono">#${g.id}</td>
                      <td><strong>${esc(g.odul)}</strong></td>
                      <td class="mono">${g.kazanan_sayisi || 1} kişi</td>
                      <td><span class="badge ${g.bitti ? 'badge-neutral' : 'badge-success'}">${g.bitti ? 'Bitti' : 'Aktif'}</span></td>
                      <td>
                        <div style="display:flex;gap:4px;">
                          ${!g.bitti ? `<button type="button" class="btn btn-danger btn-sm" data-gw-end="${g.id}">Bitir</button>` : ''}
                          <button type="button" class="btn btn-secondary btn-sm" data-gw-reroll="${g.id}">Reroll</button>
                        </div>
                      </td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="empty-state">Çekiliş kaydı yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Çekiliş Başlat</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Çekiliş Kanalı</label><select class="select" id="gwCh">${channelOptions('text')}</select></div>
              <div class="field"><label class="field-label">Ödül</label><input type="text" class="input" id="gwPrize" placeholder="1x Discord Nitro"></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Süre (Dakika)</label><input type="number" class="input mono" id="gwDuration" value="60" min="1"></div>
                <div class="field"><label class="field-label">Kazanan Sayısı</label><input type="number" class="input mono" id="gwWinners" value="1" min="1" max="20"></div>
              </div>
              <div class="field"><label class="field-label">Katılım Şartı Rolü (İsteğe bağlı)</label><select class="select" id="gwRole">${roleOptions('', 'Şart Yok')}</select></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnStartGw">Çekilişi Başlat</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnStartGw')?.addEventListener('click', async () => {
        const channelId = document.getElementById('gwCh').value;
        const prize = document.getElementById('gwPrize').value.trim();
        if (!channelId || !prize) return toast('Kanal ve ödül zorunludur.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/giveaway/start`, {
          method: 'POST',
          body: JSON.stringify({
            channelId, prize,
            durationMinutes: Number(document.getElementById('gwDuration').value) || 60,
            winnersCount: Number(document.getElementById('gwWinners').value) || 1,
            requiredRoleId: document.getElementById('gwRole').value || null
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('giveaways', true);
      });

      document.querySelectorAll('[data-gw-end]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-gw-end');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/giveaway/${id}/end`, { method: 'POST' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('giveaways', true);
        });
      });

      document.querySelectorAll('[data-gw-reroll]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-gw-reroll');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/giveaway/${id}/reroll`, { method: 'POST' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        });
      });
    }
  });

  // 6. SAYI SAYMA OYUNU
  Y.registerView('counting', {
    async render() {
      const s = Y.state.guildData?.settings || {};
      const ss = s.sayi_sayma || s.counting || {};
      return `
        ${pageHeader('Sayı Sayma Oyunu', 'Üyelerin sırayla 1, 2, 3... şeklinde sayı saydığı kanal ayarları')}
        <div class="panel" style="max-width:600px;">
          <div class="panel-header"><div class="panel-title">${icon('hash', 15)} Sayı Sayma Yapılandırması</div></div>
          <div class="panel-body form-stack">
            <div class="setting-row" style="padding:4px 0;">
              <div class="setting-info"><div class="setting-name">Oyun Aktif</div></div>
              <label class="switch"><input type="checkbox" id="cntGameAct" ${ss.aktif ? 'checked' : ''}><span class="switch-track"></span></label>
            </div>
            <div class="field"><label class="field-label">Oyun Kanalı</label><select class="select" id="cntGameCh">${channelOptions('text', ss.kanalId)}</select></div>
            <div class="field"><label class="field-label">Başlangıç / Güncel Sayı</label><input type="number" class="input mono" id="cntGameVal" value="${esc(ss.mevcutSayi ?? 0)}" min="0"></div>
          </div>
          <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveCounting">Ayarları Kaydet</button></div>
        </div>
      `;
    },

    async mount() {
      document.getElementById('btnSaveCounting')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/counting/settings`, {
          method: 'POST',
          body: JSON.stringify({
            aktif: document.getElementById('cntGameAct').checked,
            kanalId: document.getElementById('cntGameCh').value || null,
            mevcutSayi: Number(document.getElementById('cntGameVal').value) || 0
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) await Y.reloadGuildData();
      });
    }
  });
})();
