'use strict';

(() => {
  const Y = window.Yukiora;
  const { icon, esc, formatNum, formatDate, pageHeader, api, toast, openModal, closeModal } = Y;
  const ER = window.YukioraEmojiRenderer;

  let localState = {
    page: 1,
    limit: 60,
    q: '',
    category: 'all',
    filterType: 'all',
    playAnimated: false, // Animasyonlu emojiler varsayılan olarak hafif webp, hover veya toggle ile GIF
    overview: null,
    listData: null
  };

  async function fetchOverviewAndList() {
    const params = new URLSearchParams({
      page: String(localState.page),
      limit: String(localState.limit),
      q: localState.q,
      category: localState.category,
      type: localState.filterType
    });
    const [overview, listData] = await Promise.all([
      api('/api/emoji-manager/overview'),
      api(`/api/emoji-manager/list?${params.toString()}`)
    ]);
    localState.overview = overview || {};
    localState.listData = listData || { items: [], total: 0, page: 1, totalPages: 1 };
    return { overview: localState.overview, listData: localState.listData };
  }

  function renderGalleryCards(items) {
    if (!items.length) {
      return '<div class="empty-state" style="grid-column:1/-1;padding:36px;">Filtreye uygun emoji bulunamadı.</div>';
    }
    return items.map(e => {
      const imgHtml = ER.createImgHtml(e, { size: 44, playAnimated: localState.playAnimated, className: 'yk-emoji-thumb' });
      const healthBadge = e.active !== false
        ? '<span class="badge badge-success" style="font-size:10px;padding:1px 6px;">Sağlıklı</span>'
        : '<span class="badge badge-danger" style="font-size:10px;padding:1px 6px;">Pasif</span>';
      const animBadge = e.animated
        ? '<span class="badge badge-info" style="font-size:10px;padding:1px 6px;">GIF</span>'
        : '<span class="badge badge-neutral" style="font-size:10px;padding:1px 6px;">PNG</span>';
      const usedBadge = e.inUse
        ? '<span class="badge badge-warning" style="font-size:10px;padding:1px 6px;">Aktif Kullanım</span>'
        : '';

      return `
        <div class="yk-emoji-card" data-emoji-id="${esc(e.id)}" style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px;transition:border-color 0.15s;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div class="yk-emoji-stage" data-id="${esc(e.id)}" data-anim="${e.animated ? '1' : '0'}" style="width:48px;height:48px;border-radius:8px;background:var(--bg-input);border:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${imgHtml}
            </div>
            <div style="min-width:0;flex:1;">
              <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title=":${esc(e.name)}:">:${esc(e.name)}:</div>
              <div class="mono" style="font-size:11px;color:var(--text-muted);">${esc(e.id)}</div>
              <div style="font-size:11px;color:var(--accent-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(e.semanticKey || '—')}</div>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${animBadge}
            <span class="badge badge-neutral" style="font-size:10px;padding:1px 6px;">${esc(e.category || 'genel')}</span>
            ${healthBadge}
            ${usedBadge}
          </div>
          <div style="font-size:11px;color:var(--text-muted);display:flex;justify-content:space-between;align-items:center;">
            <span>${esc(e.source || 'discord')}</span>
            <span>${e.references?.length ? `${e.references.length} dosya` : 'Kullanım yok'}</span>
          </div>
          <div style="display:flex;gap:4px;margin-top:auto;">
            <button type="button" class="btn btn-secondary btn-sm yk-copy-mention" data-mention="${esc(e.tag)}" style="flex:1;font-size:11px;padding:4px 6px;">Tag Kopyala</button>
            <button type="button" class="btn btn-ghost btn-sm yk-copy-id" data-id="${esc(e.id)}" style="font-size:11px;padding:4px 8px;">ID</button>
            <button type="button" class="btn btn-ghost btn-sm yk-inspect-emoji" data-id="${esc(e.id)}" style="font-size:11px;padding:4px 8px;">Detay</button>
          </div>
        </div>
      `;
    }).join('');
  }

  Y.registerView('emoji-manager', {
    async render() {
      const { overview, listData } = await fetchOverviewAndList();
      const cap = overview.capacity || {};
      const health = overview.health || {};
      const up = overview.uploadState || {};
      const cats = overview.categories || [];
      const fillPct = Number(cap.fillPercent || 0);

      return `
        ${pageHeader(
          'Emoji Asset Manager',
          `Discord Application Emoji kapasitesi, merkezi registry, sağlık denetimi ve 2000 slot yönetimi`,
          `<div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="btnEmojiHealthCheck">${icon('activity', 13)} Sağlık Kontrolü</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnEmojiSyncDiscord">${icon('refresh', 13)} Discord API Senkronize Et</button>
          </div>`
        )}

        <div class="bento-grid">
          <div class="card-v3 card-kpi bento-3">
            <div class="card-kpi-top"><span class="card-kpi-label">Application Kapasitesi</span><span class="card-kpi-icon tone-accent">${icon('layers', 15)}</span></div>
            <div class="card-kpi-value mono tnum">${formatNum(cap.total || 0)} <span style="font-size:14px;color:var(--text-muted);">/ 2.000</span></div>
            ${window.YukioraUI ? window.YukioraUI.linearProgress({ value: cap.total || 0, max: 2000, mode: 'neutral', variant: 'segmented', segments: 10, size: 'mini' }) : ''}
            <div class="card-kpi-meta"><span>Doluluk: %${fillPct}</span><span>Kalan: ${formatNum(cap.remainingSlots || 0)}</span></div>
          </div>
          <div class="card-v3 card-kpi bento-3">
            <div class="card-kpi-top"><span class="card-kpi-label">Statik &amp; Animasyonlu</span><span class="card-kpi-icon tone-info">${icon('palette', 15)}</span></div>
            <div class="card-kpi-value mono tnum" style="font-size:20px;">${formatNum(cap.static || 0)} <span style="font-size:12px;color:var(--text-muted);">PNG</span> / ${formatNum(cap.animated || 0)} <span style="font-size:12px;color:var(--status-info);">GIF</span></div>
            ${window.YukioraUI ? window.YukioraUI.stackedProgress({ total: Math.max(1, cap.total || 1), segments: [{ label: 'Statik', value: cap.static || 0, color: 'var(--status-info)' }, { label: 'GIF', value: cap.animated || 0, color: 'var(--accent-primary)' }] }) : ''}
          </div>
          <div class="card-v3 card-kpi bento-3">
            <div class="card-kpi-top"><span class="card-kpi-label">Kullanım &amp; Sağlık</span><span class="card-kpi-icon tone-success">${icon('shield-check', 15)}</span></div>
            <div class="card-kpi-value mono tnum">${formatNum(health.usedCount || 0)} <span style="font-size:13px;color:var(--text-muted);">aktif</span></div>
            ${window.YukioraUI ? window.YukioraUI.linearProgress({ value: health.usedCount || 0, max: Math.max(1, (health.usedCount || 0) + (health.unusedCount || 0)), label: 'Kod Referans Oranı', mode: 'security', size: 'mini' }) : ''}
            <div class="card-kpi-meta"><span>Eksik: ${health.inactiveOrMissingCount || 0}</span><span>Dup: ${health.duplicateCount || 0}</span></div>
          </div>
          <div class="card-v3 card-kpi bento-3">
            <div class="card-kpi-top"><span class="card-kpi-label">Senkronizasyon &amp; Upload</span><span class="card-kpi-icon tone-info">${icon('hard-drive', 15)}</span></div>
            <div class="card-kpi-value mono tnum" style="font-size:20px;">+${formatNum(up.uploadedCount || 0)} <span style="font-size:12px;color:var(--status-danger);">(${up.failedCount || 0} hata)</span></div>
            <div class="card-kpi-meta"><span>Son sync:</span><span>${overview.lastSyncAt ? formatDate(overview.lastSyncAt) : 'Henüz yok'}</span></div>
          </div>
        </div>

        <div class="panel" style="margin-bottom:16px;">
          <div class="panel-body" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
            <div style="flex:1;min-width:220px;">
              <input type="text" id="emSearchInput" class="input" placeholder="Emoji adı, ID, semantic key veya kaynak ara..." value="${esc(localState.q)}">
            </div>
            <select id="emCategorySelect" class="select" style="width:210px;">
              <option value="all">Tüm Kategoriler</option>
              ${cats.map(c => `<option value="${esc(c.key)}" ${localState.category === c.key ? 'selected' : ''}>${esc(c.key)} (${c.count})</option>`).join('')}
            </select>
            <select id="emTypeSelect" class="select" style="width:180px;">
              <option value="all" ${localState.filterType === 'all' ? 'selected' : ''}>Tümü</option>
              <option value="animated" ${localState.filterType === 'animated' ? 'selected' : ''}>Yalnızca Animasyonlu (GIF)</option>
              <option value="static" ${localState.filterType === 'static' ? 'selected' : ''}>Yalnızca Statik (PNG)</option>
              <option value="used" ${localState.filterType === 'used' ? 'selected' : ''}>Kodda Kullanılanlar</option>
              <option value="unused" ${localState.filterType === 'unused' ? 'selected' : ''}>Kullanılmayanlar</option>
              <option value="inactive" ${localState.filterType === 'inactive' ? 'selected' : ''}>Eksik / Pasif Referanslar</option>
            </select>
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);cursor:pointer;">
              <input type="checkbox" id="emPlayAnimToggle" ${localState.playAnimated ? 'checked' : ''}>
              GIF Animasyonlarını Oynat
            </label>
            <button type="button" class="btn btn-secondary btn-sm" id="btnShowDuplicatesReport">${icon('file-warning', 13)} Duplicate & Eksik Raporu</button>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header" style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div class="panel-title">${icon('sparkles', 15)} Sanal Sayfalı Emoji Galerisi (<span id="emTotalMatched">${formatNum(listData.total || 0)}</span>)</div>
              <div class="panel-desc">Performans için sayfa başına 60 emoji DOM'a işlenir; hover ile GIF önizlemesi aktiftir.</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <button type="button" class="btn btn-secondary btn-sm" id="emPrevPage" ${listData.page <= 1 ? 'disabled' : ''}>◀ Önceki</button>
              <span class="mono" id="emPageBadge" style="font-size:12px;">Sayfa ${listData.page} / ${listData.totalPages}</span>
              <button type="button" class="btn btn-secondary btn-sm" id="emNextPage" ${listData.page >= listData.totalPages ? 'disabled' : ''}>Sonraki ▶</button>
            </div>
          </div>
          <div class="panel-body">
            <div id="emGalleryGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:10px;">
              ${renderGalleryCards(listData.items || [])}
            </div>
          </div>
        </div>
      `;
    },

    async mount() {
      let searchTimer = null;

      const refreshListOnly = async () => {
        const params = new URLSearchParams({
          page: String(localState.page),
          limit: String(localState.limit),
          q: localState.q,
          category: localState.category,
          type: localState.filterType
        });
        const res = await api(`/api/emoji-manager/list?${params.toString()}`);
        if (!res) return;
        localState.listData = res;
        document.getElementById('emTotalMatched').textContent = formatNum(res.total || 0);
        document.getElementById('emPageBadge').textContent = `Sayfa ${res.page} / ${res.totalPages}`;
        document.getElementById('emPrevPage').disabled = res.page <= 1;
        document.getElementById('emNextPage').disabled = res.page >= res.totalPages;
        document.getElementById('emGalleryGrid').innerHTML = renderGalleryCards(res.items || []);
        bindGalleryEvents();
      };

      const bindGalleryEvents = () => {
        document.querySelectorAll('.yk-copy-mention').forEach(btn => {
          btn.addEventListener('click', () => {
            navigator.clipboard?.writeText(btn.dataset.mention || '');
            toast(`Mention kopyalandı: ${btn.dataset.mention}`, 'success');
          });
        });
        document.querySelectorAll('.yk-copy-id').forEach(btn => {
          btn.addEventListener('click', () => {
            navigator.clipboard?.writeText(btn.dataset.id || '');
            toast(`Emoji ID kopyalandı: ${btn.dataset.id}`, 'success');
          });
        });
        document.querySelectorAll('.yk-emoji-stage').forEach(stage => {
          if (stage.dataset.anim !== '1' || localState.playAnimated) return;
          const img = stage.querySelector('img');
          if (!img) return;
          stage.addEventListener('mouseenter', () => { img.src = img.dataset.animSrc; });
          stage.addEventListener('mouseleave', () => { img.src = img.dataset.staticSrc; });
        });
        document.querySelectorAll('.yk-inspect-emoji').forEach(btn => {
          btn.addEventListener('click', () => {
            const item = (localState.listData?.items || []).find(x => x.id === btn.dataset.id);
            if (!item) return;
            openModal(`
              <div class="modal-header">
                <div class="modal-title">Emoji Detayı & Eşleştirme: :${esc(item.name)}:</div>
                <button type="button" class="btn btn-ghost btn-icon" onclick="Yukiora.closeModal()">✕</button>
              </div>
              <div class="modal-body form-stack">
                <div style="display:flex;gap:14px;align-items:center;">
                  <div style="width:72px;height:72px;border-radius:12px;background:var(--bg-input);border:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:center;">
                    ${ER.createImgHtml(item, { size: 56, playAnimated: true })}
                  </div>
                  <div>
                    <div class="mono" style="font-size:13px;">Tag: <strong>${esc(item.tag)}</strong></div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">Kaynak: ${esc(item.source || '—')} | Lisans: ${esc(item.license || '—')}</div>
                    <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">SHA-256: <span class="mono">${esc((item.hash || '').slice(0, 20) || '—')}</span></div>
                  </div>
                </div>
                <div class="field">
                  <label class="field-label">Semantic Key Düzenle (Merkezi Registry)</label>
                  <input type="text" class="input mono" id="emEditSemanticKey" value="${esc(item.semanticKey || '')}" placeholder="Örn: security.shield">
                </div>
                <div class="field">
                  <label class="field-label">Kategori</label>
                  <input type="text" class="input" id="emEditCategory" value="${esc(item.category || '')}">
                </div>
                <div class="field">
                  <label class="field-label">Kullanıldığı Dosyalar (${(item.references || []).length})</label>
                  <div style="max-height:110px;overflow:auto;background:var(--bg-input);padding:8px;border-radius:8px;font-size:11px;" class="mono">
                    ${(item.references || []).map(r => `<div>${esc(r)}</div>`).join('') || '<span class="muted">Doğrudan referans bulunamadı</span>'}
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" onclick="Yukiora.closeModal()">Kapat</button>
                <button type="button" class="btn btn-primary" id="btnSaveEmojiMapping">Eşleştirmeyi Kaydet</button>
              </div>
            `);

            document.getElementById('btnSaveEmojiMapping')?.addEventListener('click', async () => {
              const semanticKey = document.getElementById('emEditSemanticKey').value.trim();
              const category = document.getElementById('emEditCategory').value.trim();
              const saveRes = await api(`/api/emoji-manager/mapping/${encodeURIComponent(item.id)}`, {
                method: 'POST',
                body: JSON.stringify({ semanticKey, category, confirmOverride: true })
              });
              toast(saveRes?.message || saveRes?.error, saveRes?.success ? 'success' : 'error');
              if (saveRes?.success) {
                closeModal();
                await refreshListOnly();
              }
            });
          });
        });
      };

      bindGalleryEvents();

      document.getElementById('emSearchInput')?.addEventListener('input', (ev) => {
        localState.q = ev.target.value.trim();
        localState.page = 1;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(refreshListOnly, 220);
      });
      document.getElementById('emCategorySelect')?.addEventListener('change', (ev) => {
        localState.category = ev.target.value;
        localState.page = 1;
        refreshListOnly();
      });
      document.getElementById('emTypeSelect')?.addEventListener('change', (ev) => {
        localState.filterType = ev.target.value;
        localState.page = 1;
        refreshListOnly();
      });
      document.getElementById('emPlayAnimToggle')?.addEventListener('change', (ev) => {
        localState.playAnimated = ev.target.checked;
        refreshListOnly();
      });
      document.getElementById('emPrevPage')?.addEventListener('click', () => {
        if (localState.page > 1) { localState.page--; refreshListOnly(); }
      });
      document.getElementById('emNextPage')?.addEventListener('click', () => {
        if (localState.page < (localState.listData?.totalPages || 1)) { localState.page++; refreshListOnly(); }
      });

      document.getElementById('btnEmojiSyncDiscord')?.addEventListener('click', async () => {
        toast('Discord Application Emoji API ile senkronize ediliyor...', 'info');
        const res = await api('/api/emoji-manager/sync', { method: 'POST' });
        toast(res?.message || res?.error, res?.success ? 'success' : 'error');
        if (res?.success) Y.navigate('emoji-manager');
      });

      document.getElementById('btnEmojiHealthCheck')?.addEventListener('click', async () => {
        toast('Emoji sağlık taraması çalıştırılıyor...', 'info');
        const res = await api('/api/emoji-manager/health', { method: 'POST' });
        if (!res?.success) return toast(res?.error || 'Sağlık taraması başarısız.', 'error');
        const h = res.report;
        openModal(`
          <div class="modal-header">
            <div class="modal-title">Merkezi Emoji Sağlık Raporu</div>
            <button type="button" class="btn btn-ghost btn-icon" onclick="Yukiora.closeModal()">✕</button>
          </div>
          <div class="modal-body form-stack">
            <div>Genel Durum: <strong>${h.healthy ? 'Sağlıklı ✅' : 'Uyarılar Mevcut ⚠️'}</strong></div>
            <div class="mono" style="font-size:12px;">
              <div>Kapasite: ${h.capacity?.total} / 2000 (%${h.capacity?.fillPercent})</div>
              <div>Pasif/Eksik: ${h.issues?.inactiveOrMissingCount}</div>
              <div>İsim Uyuşmazlığı: ${h.issues?.nameMismatchesCount}</div>
              <div>Hash Duplicate: ${h.issues?.duplicateHashCount}</div>
              <div>Kullanılmayan: ${h.issues?.unusedCount}</div>
              <div>Toplam Fallback Kullanımı: ${h.fallbacks?.totalFallbackCount}</div>
            </div>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-primary" onclick="Yukiora.closeModal()">Tamam</button></div>
        `);
      });

      document.getElementById('btnShowDuplicatesReport')?.addEventListener('click', async () => {
        const res = await api('/api/emoji-manager/duplicates');
        if (!res?.success) return toast('Rapor alınamadı.', 'error');
        openModal(`
          <div class="modal-header">
            <div class="modal-title">Duplicate & Kalite Denetim Raporu</div>
            <button type="button" class="btn btn-ghost btn-icon" onclick="Yukiora.closeModal()">✕</button>
          </div>
          <div class="modal-body form-stack">
            <div class="mono" style="font-size:12px;">
              <div>Mevcut Eski Emojilerde Tespit Edilen Duplicate: ${res.existingDuplicatesCount || 0}</div>
              <div>Upload Pipeline'da Elenen Duplicate: ${res.rejectedDuplicateCount || 0}</div>
              <div>Kalite Kontrolünde Elenen: ${res.rejectedQualityCount || 0}</div>
            </div>
            <div style="max-height:200px;overflow:auto;background:var(--bg-input);padding:8px;border-radius:8px;font-size:11px;" class="mono">
              ${(res.existingDuplicates || []).slice(0, 30).map(d => `<div>[Eski] ${esc(d.type)}: ${esc(d.name)} (${esc(d.duplicate)})</div>`).join('') || '<div>Kayıt yok</div>'}
            </div>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" onclick="Yukiora.closeModal()">Kapat</button></div>
        `);
      });
    }
  });
})();
