'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatNum, formatDate, pageHeader, api, toast, channelOptions, roleOptions } = Y;

  // 1. OTO-CEVAPLAYICI
  Y.registerView('autoresponder', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/autoresponses`);
      const list = res?.autoresponses || [];

      return `
        ${pageHeader('Akıllı Oto-Cevaplayıcı', 'Belirli anahtar kelimelere otomatik yanıt kuralları tanımlayın')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('zap', 15)} Tanımlı Kurallar (${list.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Tetikleyici</th><th>Yanıt</th><th>Eşleşme</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${list.map(r => `
                    <tr>
                      <td class="mono">${esc(r.tetikleyici || r.trigger)}</td>
                      <td style="max-width:280px;">${esc(r.yanit || r.response)}</td>
                      <td><span class="badge badge-neutral">${r.tam_eslesme ? 'Tam' : 'İçerir'}</span></td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-del-ar="${esc(r.tetikleyici || r.trigger)}">Sil</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" class="empty-state">Kayıtlı oto-cevap yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Oto-Cevap Kuralı</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Tetikleyici Kelime</label><input type="text" class="input" id="arTrigger" placeholder="Örn: ip, site"></div>
              <div class="field"><label class="field-label">Bot Yanıtı</label><textarea class="textarea" id="arResponse" placeholder="Sunucu adresi..."></textarea></div>
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Tam Eşleşme Zorunlu</div></div>
                <label class="switch"><input type="checkbox" id="arExact"><span class="switch-track"></span></label>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddAr">Kuralı Kaydet</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnAddAr')?.addEventListener('click', async () => {
        const trigger = document.getElementById('arTrigger').value.trim();
        const response = document.getElementById('arResponse').value.trim();
        if (!trigger || !response) return toast('Tetikleyici ve yanıt zorunludur.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/autoresponses`, {
          method: 'POST',
          body: JSON.stringify({ trigger, response, exactMatch: document.getElementById('arExact').checked })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('autoresponder', true);
      });

      document.querySelectorAll('[data-del-ar]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const trigger = btn.getAttribute('data-del-ar');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/autoresponses`, { method: 'DELETE', body: JSON.stringify({ trigger }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('autoresponder', true);
        });
      });
    }
  });

  // 2. ÖZEL KOMUTLAR STÜDYOSU
  Y.registerView('custom-commands', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/custom-commands`);
      const cmds = res?.commands || [];

      return `
        ${pageHeader('Özel Komutlar Stüdyosu', 'Medya yükleme (MP4/GIF/Görsel), spoiler, cooldown ve kullanıcı/rol ID kısıtlamalı özel komutlar')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('terminal', 15)} Tanımlı Özel Komutlar (${cmds.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Komut</th><th>Medya</th><th>İzin</th><th>Bekleme</th><th>Kullanım</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${cmds.map(c => {
                    const mUrl = c.medya_url || '';
                    const isFile = mUrl.startsWith('dosya:');
                    const fileUrl = isFile ? `/medya/ozel_komutlar/${encodeURIComponent(mUrl.slice(6))}` : mUrl;
                    return `
                    <tr>
                      <td><code class="mono" style="color:var(--accent-primary);">.${esc(c.komut_adi)}</code>${c.spoiler ? ' <span class="badge badge-neutral">Spoiler</span>' : ''}</td>
                      <td>${mUrl ? `<button type="button" class="btn btn-secondary btn-sm" data-cc-preview="${esc(fileUrl)}" data-cc-title=".${esc(c.komut_adi)}">Önizle</button>` : '—'}</td>
                      <td class="mono" style="font-size:11px;">${c.izinli_idler ? esc(String(c.izinli_idler).slice(0, 18)) + '...' : 'Herkes'}</td>
                      <td class="mono">${c.bekleme_suresi || 0}s</td>
                      <td class="mono">${c.kullanim_sayisi || 0}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-cc-del="${esc(c.komut_adi)}">Sil</button></td>
                    </tr>`;
                  }).join('') || '<tr><td colspan="6" class="empty-state">Özel komut bulunmuyor.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Özel Komut Oluştur</div></div>
            <div class="panel-body form-stack">
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Komut Adı (Noktasız)</label><input type="text" class="input mono" id="ccName" placeholder="site, video"></div>
                <div class="field"><label class="field-label">Yanıt Türü</label><select class="select" id="ccType"><option value="metin">Düz Metin</option><option value="embed">Embed Kartı</option></select></div>
              </div>
              <div class="field"><label class="field-label">Açıklama</label><input type="text" class="input" id="ccDesc" placeholder="İsteğe bağlı açıklama"></div>
              <div class="field"><label class="field-label">Bot Yanıtı</label><textarea class="textarea" id="ccResp" placeholder="Hoş geldin {user}!"></textarea></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">İzinli ID'ler (Virgüllü)</label><input type="text" class="input mono" id="ccAllowedIds" placeholder="Boşsa herkes"></div>
                <div class="field"><label class="field-label">Cooldown (Saniye)</label><input type="number" class="input mono" id="ccCooldown" value="0" min="0" max="86400"></div>
              </div>
              <div class="field">
                <label class="field-label">Bilgisayardan Dosya Yükle (MP4/GIF/PNG - Maks 100MB)</label>
                <input type="file" class="input" id="ccFile" accept="video/*,image/*,.mp4,.webm,.mov,.mkv,.gif,.png,.jpg,.jpeg,.webp">
              </div>
              <div class="field"><label class="field-label">Veya Medya URL</label><input type="url" class="input" id="ccMediaUrl" placeholder="https://..."></div>
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">Medyayı Spoiler Olarak Gönder</div></div>
                <label class="switch"><input type="checkbox" id="ccSpoiler"><span class="switch-track"></span></label>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSaveCc">Özel Komutu Kaydet</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnSaveCc')?.addEventListener('click', async () => {
        const name = document.getElementById('ccName').value.trim().replace(/^\./, '');
        if (!name) return toast('Komut adı zorunludur.', 'warning');

        const fileInput = document.getElementById('ccFile');
        let mediaUrl = document.getElementById('ccMediaUrl').value.trim() || null;

        if (fileInput?.files?.[0]) {
          const f = fileInput.files[0];
          const token = localStorage.getItem('yukiora_token') || '';
          toast('Medya yükleniyor...', 'info');
          const upRes = await fetch(`/api/guild/${encodeURIComponent(gId)}/custom-command/upload-media`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'x-file-name': encodeURIComponent(f.name),
              'x-command-name': encodeURIComponent(name)
            },
            body: f
          });
          const upJson = await upRes.json();
          if (!upJson?.success) return toast(upJson?.error || 'Medya yüklenemedi.', 'error');
          mediaUrl = upJson.mediaUrl;
        }

        const res = await api(`/api/guild/${encodeURIComponent(gId)}/custom-command`, {
          method: 'POST',
          body: JSON.stringify({
            name,
            type: document.getElementById('ccType').value,
            description: document.getElementById('ccDesc').value.trim(),
            response: document.getElementById('ccResp').value,
            allowedIds: document.getElementById('ccAllowedIds').value.trim() || null,
            cooldown: Number(document.getElementById('ccCooldown').value) || 0,
            spoiler: document.getElementById('ccSpoiler').checked,
            mediaUrl
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('custom-commands', true);
      });

      document.querySelectorAll('[data-cc-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const name = btn.getAttribute('data-cc-del');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/custom-command`, { method: 'DELETE', body: JSON.stringify({ name }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('custom-commands', true);
        });
      });

      document.querySelectorAll('[data-cc-preview]').forEach(btn => {
        btn.addEventListener('click', () => {
          const url = btn.getAttribute('data-cc-preview');
          const title = btn.getAttribute('data-cc-title');
          const isVideo = /\.(mp4|webm|mov|mkv)(\?|$)/i.test(url);
          const body = isVideo
            ? `<video controls autoplay style="width:100%;max-height:60vh;border-radius:8px;background:#000;" src="${esc(url)}"></video>`
            : `<img src="${esc(url)}" style="max-width:100%;max-height:60vh;border-radius:8px;">`;
          Y.openModal(`Medya Önizleme — ${title}`, body);
        });
      });
    }
  });

  // 3. SABİTLENEN MESAJLAR
  Y.registerView('sticky-messages', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/sticky-messages`);
      const list = res?.stickyMessages || [];

      return `
        ${pageHeader('Sabitlenen Mesajlar (Sticky)', 'Üyeler yazdıkça kanalın en altında otomatik yenilenen sabit mesajlar')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('pin', 15)} Aktif Sabit Mesajlar (${list.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kanal ID</th><th>Mesaj</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${list.map(s => `
                    <tr>
                      <td class="mono">${esc(s.kanal_id)}</td>
                      <td style="max-width:340px;">${esc(s.icerik)}</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-del-st="${esc(s.kanal_id)}">Kaldır</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="3" class="empty-state">Sabit mesaj yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header"><div class="panel-title">Sabit Mesaj Tanımla</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Hedef Kanal</label><select class="select" id="stCh">${channelOptions('text')}</select></div>
              <div class="field"><label class="field-label">Sabit Mesaj İçeriği</label><textarea class="textarea" id="stContent" placeholder="Kanal kuralları..."></textarea></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddSt">Sabit Mesajı Kaydet</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnAddSt')?.addEventListener('click', async () => {
        const channelId = document.getElementById('stCh').value;
        const content = document.getElementById('stContent').value.trim();
        if (!channelId || !content) return toast('Kanal ve mesaj zorunludur.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/sticky-message`, { method: 'POST', body: JSON.stringify({ channelId, content }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('sticky-messages', true);
      });

      document.querySelectorAll('[data-del-st]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const channelId = btn.getAttribute('data-del-st');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/sticky-message`, { method: 'DELETE', body: JSON.stringify({ channelId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('sticky-messages', true);
        });
      });
    }
  });

  // 4. BUTON ROLLERİ
  Y.registerView('button-roles', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/button-roles`);
      const panels = res?.panels || [];
      const roles = Y.state.guildData?.roles || [];

      return `
        ${pageHeader('Buton & Tepki Rolleri', 'Üyelerin tek tıkla rol alıp bırakabileceği butonlu mesaj panelleri')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('mouse-pointer-click', 15)} Kurulu Paneller (${panels.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>#</th><th>Başlık</th><th>Kanal</th><th>Roller</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${panels.map(p => `
                    <tr>
                      <td class="mono">#${p.id}</td>
                      <td>${esc(p.baslik)}</td>
                      <td class="mono">${esc(p.kanal_id)}</td>
                      <td class="mono">${Array.isArray(p.roller) ? p.roller.length : 0} rol</td>
                      <td><button type="button" class="btn btn-danger btn-sm" data-del-br="${p.id}">Sil</button></td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="empty-state">Buton rol paneli yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Buton Rol Paneli</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Hedef Kanal</label><select class="select" id="brCh">${channelOptions('text')}</select></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Başlık</label><input type="text" class="input" id="brTitle" value="Rol Seçim Masası"></div>
                <div class="field"><label class="field-label">Renk</label><input type="color" class="input" id="brColor" value="#8B5CF6" style="height:36px;padding:2px;"></div>
              </div>
              <div class="field"><label class="field-label">Açıklama</label><textarea class="textarea" id="brDesc">Almak istediğiniz rollere aşağıdan tıklayın.</textarea></div>
              <div class="field">
                <label class="field-label">Dahil Edilecek Roller</label>
                <div class="check-grid" style="max-height:150px;">
                  ${roles.map(r => `<label class="check-chip"><input type="checkbox" class="br-role-chk" value="${esc(r.id)}" data-name="${esc(r.name)}"><span>@${esc(r.name)}</span></label>`).join('')}
                </div>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnAddBr">Paneli Oluştur & Gönder</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnAddBr')?.addEventListener('click', async () => {
        const channelId = document.getElementById('brCh').value;
        const selected = [...document.querySelectorAll('.br-role-chk:checked')].map(el => ({
          roleId: el.value,
          label: el.getAttribute('data-name')
        }));
        if (!channelId || selected.length === 0) return toast('Kanal ve en az bir rol seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/button-role/create`, {
          method: 'POST',
          body: JSON.stringify({
            channelId,
            title: document.getElementById('brTitle').value.trim(),
            description: document.getElementById('brDesc').value.trim(),
            color: document.getElementById('brColor').value,
            roles: selected
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('button-roles', true);
      });

      document.querySelectorAll('[data-del-br]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del-br');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/button-role`, { method: 'DELETE', body: JSON.stringify({ id }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('button-roles', true);
        });
      });
    }
  });

  // 5. CANLI EMBED STÜDYOSU
  Y.registerView('embed', {
    async render() {
      return `
        ${pageHeader('Canlı Embed Stüdyosu', 'Gerçek zamanlı Discord önizlemeli zengin embed mesaj oluşturucu')}
        <div class="grid grid-2">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('layers', 15)} Embed Tasarımı</div></div>
            <div class="panel-body form-stack">
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Hedef Kanal</label><select class="select" id="embCh">${channelOptions('text')}</select></div>
                <div class="field"><label class="field-label">Sol Çizgi Rengi</label><input type="color" class="input" id="embColor" value="#8B5CF6" style="height:36px;padding:2px;"></div>
              </div>
              <div class="field"><label class="field-label">Yazar / Üst Başlık</label><input type="text" class="input" id="embAuthor" placeholder="Yukiora Duyuru"></div>
              <div class="field"><label class="field-label">Ana Başlık</label><input type="text" class="input" id="embTitle" placeholder="Başlık..."></div>
              <div class="field"><label class="field-label">Açıklama</label><textarea class="textarea" id="embDesc" rows="5" placeholder="Markdown destekli açıklama..."></textarea></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Thumbnail URL</label><input type="url" class="input" id="embThumb" placeholder="https://..."></div>
                <div class="field"><label class="field-label">Büyük Görsel URL</label><input type="url" class="input" id="embImage" placeholder="https://..."></div>
              </div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSendEmbed">${icon('send', 14)} Kanala Gönder</button></div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('eye', 15)} Discord Canlı Önizleme</div></div>
            <div class="panel-body">
              <div id="embPreviewCard" style="background:#2B2D31;border-left:4px solid #8B5CF6;border-radius:6px;padding:14px 16px;color:#DBDEE1;">
                <div id="pvAuthor" style="font-size:12px;font-weight:600;color:#fff;margin-bottom:4px;"></div>
                <div id="pvTitle" style="font-size:15px;font-weight:700;color:#fff;margin-bottom:6px;">Önizleme Başlığı</div>
                <div id="pvDesc" style="font-size:13.5px;line-height:1.45;white-space:pre-wrap;">Açıklama burada görünecek...</div>
                <img id="pvImg" src="" style="display:none;max-width:100%;border-radius:6px;margin-top:10px;">
                <div style="font-size:11px;color:#949BA4;margin-top:10px;">Yukiora Tech</div>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      const syncPreview = () => {
        const card = document.getElementById('embPreviewCard');
        if (!card) return;
        card.style.borderLeftColor = document.getElementById('embColor').value || '#8B5CF6';
        const ER = window.YukioraEmojiRenderer;
        const rawAuthor = document.getElementById('embAuthor').value;
        const rawTitle = document.getElementById('embTitle').value || 'Önizleme Başlığı';
        const rawDesc = document.getElementById('embDesc').value || 'Açıklama burada görünecek...';
        document.getElementById('pvAuthor').textContent = rawAuthor;
        if (ER && typeof ER.renderHtml === 'function') {
          document.getElementById('pvTitle').innerHTML = ER.renderHtml(rawTitle, { sizePx: 18 });
          document.getElementById('pvDesc').innerHTML = ER.renderHtml(rawDesc, { sizePx: 18 });
        } else {
          document.getElementById('pvTitle').textContent = rawTitle;
          document.getElementById('pvDesc').textContent = rawDesc;
        }
        const imgUrl = document.getElementById('embImage').value.trim();
        const imgEl = document.getElementById('pvImg');
        if (imgUrl) { imgEl.src = imgUrl; imgEl.style.display = 'block'; } else { imgEl.style.display = 'none'; }
      };
      ['embColor', 'embAuthor', 'embTitle', 'embDesc', 'embImage'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', syncPreview);
      });

      document.getElementById('btnSendEmbed')?.addEventListener('click', async () => {
        const channelId = document.getElementById('embCh').value;
        if (!channelId) return toast('Lütfen hedef kanalı seçin.', 'warning');
        const res = await api('/api/embed/send', {
          method: 'POST',
          body: JSON.stringify({
            guildId: Y.state.guildId,
            channelId,
            embedData: {
              color: document.getElementById('embColor').value,
              author: document.getElementById('embAuthor').value.trim(),
              title: document.getElementById('embTitle').value.trim(),
              description: document.getElementById('embDesc').value,
              thumbnail: document.getElementById('embThumb').value.trim(),
              image: document.getElementById('embImage').value.trim()
            }
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });
    }
  });

  // 6. BOT MESAJ GÖNDER
  Y.registerView('bot-chat', {
    async render() {
      return `
        ${pageHeader('Bot Mesaj Gönder', 'Bot hesabıyla doğrudan seçili metin kanalına mesaj veya embed iletin')}
        <div class="panel" style="max-width:680px;">
          <div class="panel-header"><div class="panel-title">${icon('send', 15)} Mesaj Oluşturucu</div></div>
          <div class="panel-body form-stack">
            <div class="field"><label class="field-label">Hedef Kanal</label><select class="select" id="bcCh">${channelOptions('text')}</select></div>
            <div class="setting-row" style="padding:4px 0;">
              <div class="setting-info"><div class="setting-name">Embed Kartı Olarak Gönder</div></div>
              <label class="switch"><input type="checkbox" id="bcIsEmbed"><span class="switch-track"></span></label>
            </div>
            <div class="grid grid-2" id="bcEmbedOpts" style="display:none;">
              <div class="field"><label class="field-label">Embed Başlığı</label><input type="text" class="input" id="bcTitle"></div>
              <div class="field"><label class="field-label">Renk</label><input type="color" class="input" id="bcColor" value="#38BDF8" style="height:36px;padding:2px;"></div>
            </div>
            <div class="field"><label class="field-label">Mesaj İçeriği</label><textarea class="textarea" id="bcContent" rows="5" placeholder="Mesajınızı yazın..."></textarea></div>
          </div>
          <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSendBc">${icon('send', 14)} Gönder</button></div>
        </div>
      `;
    },

    async mount() {
      const chk = document.getElementById('bcIsEmbed');
      chk?.addEventListener('change', () => {
        document.getElementById('bcEmbedOpts').style.display = chk.checked ? 'grid' : 'none';
      });
      document.getElementById('btnSendBc')?.addEventListener('click', async () => {
        const channelId = document.getElementById('bcCh').value;
        const content = document.getElementById('bcContent').value;
        if (!channelId || !content.trim()) return toast('Kanal ve mesaj zorunludur.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(Y.state.guildId)}/send-bot-message`, {
          method: 'POST',
          body: JSON.stringify({
            channelId,
            content,
            isEmbed: chk.checked,
            embedTitle: document.getElementById('bcTitle').value.trim(),
            embedColor: document.getElementById('bcColor').value
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) document.getElementById('bcContent').value = '';
      });
    }
  });

  // 7. DUYURU ZAMANLAYICI
  Y.registerView('duyurular', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/duyurular`);
      const list = res?.duyurular || [];

      return `
        ${pageHeader('Canlı Duyuru & Zamanlayıcı', 'Anlık veya ileri tarihli/tekrarlı otomatik kanal duyuruları')}
        <div class="grid grid-asymmetric">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('megaphone', 15)} Planlı Duyurular (${list.length})</div></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Başlık</th><th>Tekrar</th><th>Durum</th><th>İşlem</th></tr></thead>
                <tbody>
                  ${list.map(d => `
                    <tr>
                      <td><strong>${esc(d.baslik)}</strong><div class="mono" style="font-size:11px;color:var(--text-muted);">${formatDate(d.gonderim_zamani)}</div></td>
                      <td><span class="badge badge-neutral">${esc(d.tekrarlama || 'none')}</span></td>
                      <td><span class="badge ${d.durum === 'gonderildi' ? 'badge-success' : 'badge-info'}">${esc(d.durum)}</span></td>
                      <td>
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-secondary btn-sm" data-duy-now="${d.id}">Şimdi At</button>
                          <button type="button" class="btn btn-danger btn-sm" data-duy-del="${d.id}">Sil</button>
                        </div>
                      </td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" class="empty-state">Planlanmış duyuru yok.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Yeni Duyuru Oluştur</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Hedef Kanal</label><select class="select" id="duyCh">${channelOptions('text')}</select></div>
              <div class="field"><label class="field-label">Duyuru Başlığı</label><input type="text" class="input" id="duyTitle" placeholder="Önemli Duyuru"></div>
              <div class="field"><label class="field-label">İçerik</label><textarea class="textarea" id="duyBody" rows="4"></textarea></div>
              <div class="grid grid-2">
                <div class="field"><label class="field-label">Etiket</label><select class="select" id="duyTag"><option value="none">Etiketsiz</option><option value="everyone">@everyone</option><option value="here">@here</option></select></div>
                <div class="field"><label class="field-label">Tekrar</label><select class="select" id="duyRepeat"><option value="none">Tek Sefer</option><option value="daily">Günlük</option><option value="weekly">Haftalık</option></select></div>
              </div>
              <div class="setting-row" style="padding:4px 0;">
                <div class="setting-info"><div class="setting-name">İleri Tarihli Zamanla</div></div>
                <label class="switch"><input type="checkbox" id="duyScheduled"><span class="switch-track"></span></label>
              </div>
              <div class="field" id="duyTimeBox" style="display:none;"><label class="field-label">Gönderim Zamanı</label><input type="datetime-local" class="input" id="duyTime"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnCreateDuyuru">Duyuruyu Yayınla / Planla</button></div>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      const schChk = document.getElementById('duyScheduled');
      schChk?.addEventListener('change', () => {
        document.getElementById('duyTimeBox').style.display = schChk.checked ? 'flex' : 'none';
      });

      document.getElementById('btnCreateDuyuru')?.addEventListener('click', async () => {
        const kanalId = document.getElementById('duyCh').value;
        const baslik = document.getElementById('duyTitle').value.trim();
        const icerik = document.getElementById('duyBody').value.trim();
        if (!kanalId || !baslik || !icerik) return toast('Kanal, başlık ve içerik zorunludur.', 'warning');
        const zamanli = schChk.checked;
        const gonderimZamani = zamanli && document.getElementById('duyTime').value ? new Date(document.getElementById('duyTime').value).getTime() : Date.now();
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/duyuru/olustur`, {
          method: 'POST',
          body: JSON.stringify({
            kanalId, baslik, icerik,
            etiket: document.getElementById('duyTag').value,
            tekrarlama: document.getElementById('duyRepeat').value,
            zamanli, gonderimZamani
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('duyurular', true);
      });

      document.querySelectorAll('[data-duy-now]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-duy-now');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/duyuru/${id}/simdi-gonder`, { method: 'POST' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('duyurular', true);
        });
      });

      document.querySelectorAll('[data-duy-del]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-duy-del');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/duyuru/${id}/sil`, { method: 'POST' });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('duyurular', true);
        });
      });
    }
  });

  // 8. PARTNER YÖNETİMİ
  Y.registerView('partner', {
    async render() {
      const gId = Y.state.guildId;
      const res = await api(`/api/guild/${encodeURIComponent(gId)}/partner`);
      const st = res?.stats || {};
      const cfg = res?.settings || {};
      const pending = res?.pendingApplications || res?.pending || [];
      const active = String(cfg.system_active) === 'true' || cfg.system_active === true || cfg.system_active === '1';

      return `
        ${pageHeader(
          'Partner Yönetim Merkezi',
          'Partnerlik başvuruları, master anahtar, karşılama desk kurulumu ve anlık raporlar',
          `<button type="button" class="btn ${active ? 'btn-danger' : 'btn-success'} btn-sm" id="btnTogglePartner">
            ${active ? 'Sistemi Durdur' : 'Sistemi Başlat'}
          </button>`
        )}

        <div class="grid grid-4" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-label">Sistem Durumu</div><div class="kpi-value" style="color:${active ? 'var(--status-success)' : 'var(--status-danger)'};">${active ? 'AÇIK' : 'KAPALI'}</div></div>
          <div class="kpi-card"><div class="kpi-label">Toplam Partner</div><div class="kpi-value">${formatNum(st.totalPartners ?? st.total ?? 0)}</div></div>
          <div class="kpi-card"><div class="kpi-label">Bugünkü İşlem</div><div class="kpi-value">${formatNum(st.todayCount ?? st.today ?? 0)}</div></div>
          <div class="kpi-card"><div class="kpi-label">Bekleyen Talep</div><div class="kpi-value">${pending.length}</div></div>
        </div>

        <div class="grid grid-2" style="margin-bottom:18px;">
          <div class="panel">
            <div class="panel-header"><div class="panel-title">${icon('handshake', 15)} Partner Kanal & Hedef Ayarları</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">Partner Paylaşım Kanalı</label><select class="select" id="ptChannel">${channelOptions('text', cfg.partner_channel_id)}</select></div>
              <div class="field"><label class="field-label">Partner Log / Talep Kanalı</label><select class="select" id="ptLogCh">${channelOptions('text', cfg.log_channel_id)}</select></div>
              <div class="field"><label class="field-label">Yetkili Rolü</label><select class="select" id="ptRole">${roleOptions(cfg.staff_role_id)}</select></div>
              <div class="field"><label class="field-label">Günlük Hedef</label><input type="number" class="input mono" id="ptTarget" value="${esc(cfg.daily_target || 5)}"></div>
            </div>
            <div class="panel-footer"><button type="button" class="btn btn-primary" id="btnSavePt">Partner Ayarlarını Kaydet</button></div>
          </div>

          <div class="panel">
            <div class="panel-header"><div class="panel-title">Hızlı Araçlar & Raporlar</div></div>
            <div class="panel-body form-stack">
              <div class="field"><label class="field-label">İşlem Kanalı</label><select class="select" id="ptActionCh">${channelOptions('text', cfg.partner_channel_id)}</select></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary" id="btnPtDesk">Karşılama Masası Gönder</button>
                <button type="button" class="btn btn-secondary" data-pt-rep="daily">Günlük Rapor</button>
                <button type="button" class="btn btn-secondary" data-pt-rep="weekly">Haftalık Rapor</button>
              </div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><div class="panel-title">Bekleyen Partner Başvuruları (${pending.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Sunucu</th><th>Başvuran</th><th>İşlem</th></tr></thead>
              <tbody>
                ${pending.map(p => `
                  <tr>
                    <td class="mono">#${p.id}</td>
                    <td>${esc(p.server_name || p.guild_name || '—')}</td>
                    <td>${esc(p.requester_tag || p.user_id || '—')}</td>
                    <td>
                      <div style="display:flex;gap:6px;">
                        <button type="button" class="btn btn-success btn-sm" data-pt-act="approve:${p.id}">Onayla</button>
                        <button type="button" class="btn btn-danger btn-sm" data-pt-act="reject:${p.id}">Reddet</button>
                      </div>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="empty-state">Bekleyen başvuru yok.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    async mount() {
      const gId = Y.state.guildId;
      document.getElementById('btnTogglePartner')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/partner/toggle-system`, { method: 'POST' });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('partner', true);
      });

      document.getElementById('btnSavePt')?.addEventListener('click', async () => {
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/partner/settings`, {
          method: 'POST',
          body: JSON.stringify({
            partner_channel_id: document.getElementById('ptChannel').value || null,
            log_channel_id: document.getElementById('ptLogCh').value || null,
            staff_role_id: document.getElementById('ptRole').value || null,
            daily_target: document.getElementById('ptTarget').value
          })
        });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.getElementById('btnPtDesk')?.addEventListener('click', async () => {
        const channelId = document.getElementById('ptActionCh').value;
        if (!channelId) return toast('Lütfen kanal seçin.', 'warning');
        const res = await api(`/api/guild/${encodeURIComponent(gId)}/partner/send-desk`, { method: 'POST', body: JSON.stringify({ channelId }) });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
      });

      document.querySelectorAll('[data-pt-rep]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const reportType = btn.getAttribute('data-pt-rep');
          const channelId = document.getElementById('ptActionCh').value || null;
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/partner/send-report`, { method: 'POST', body: JSON.stringify({ reportType, channelId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        });
      });

      document.querySelectorAll('[data-pt-act]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const [action, pendingId] = btn.getAttribute('data-pt-act').split(':');
          const res = await api(`/api/guild/${encodeURIComponent(gId)}/partner/pending/${action}`, { method: 'POST', body: JSON.stringify({ pendingId }) });
          toast(res?.message || res?.error, res?.success ? 'success' : 'error');
          if (res?.success) Y.navigate('partner', true);
        });
      });
    }
  });
})();
