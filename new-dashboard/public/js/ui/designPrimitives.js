'use strict';

/**
 * YUKIORA COMMAND CENTER V3 — REUSABLE DESIGN PRIMITIVES
 * Progress Bars, Radial/Semi Gauges, KPI Cards, Sparklines (real samples only),
 * Capacity Meters, and Live SSE Event Timeline.
 * Strictly renders real supplied metrics without fabricated data.
 */
window.YukioraUI = (() => {
  const Y = window.Yukiora;

  function esc(s) {
    if (Y && typeof Y.esc === 'function') return Y.esc(s);
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function icon(name, size = 14) {
    if (window.YukioraIcons) return window.YukioraIcons(name, size);
    return '';
  }

  function formatCompact(num) {
    const n = Number(num || 0);
    if (!Number.isFinite(n)) return '0';
    if (Math.abs(n) >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
    if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
    if (Math.abs(n) >= 100_000) return `${(n / 1_000).toFixed(1)}K`;
    return n.toLocaleString('tr-TR');
  }

  function formatUptimeDigital(seconds) {
    const sec = Math.max(0, Math.floor(Number(seconds || 0)));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = v => String(v).padStart(2, '0');
    return `${d > 0 ? `${d}g ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  function resolveTone(ratio, mode = 'usage') {
    const pct = ratio * 100;
    if (mode === 'security') {
      if (pct >= 70) return 'success';
      if (pct >= 40) return 'warning';
      return 'danger';
    }
    if (mode === 'usage') {
      if (pct >= 90) return 'danger';
      if (pct >= 72) return 'warning';
      return 'info';
    }
    return 'accent';
  }

  function linearProgress({ value = 0, max = 100, label = '', sublabel = '', mode = 'usage', variant = 'gradient', showPercent = true, size = 'md', segments = 10 } = {}) {
    const safeMax = Math.max(1, Number(max || 100));
    const safeVal = Math.max(0, Number(value || 0));
    const ratio = Math.min(1, safeVal / safeMax);
    const pct = Math.round(ratio * 100);
    const tone = resolveTone(ratio, mode);

    const headHtml = (label || showPercent) ? `
      <div class="yk-progress-head">
        <span class="yk-progress-label">${esc(label)}</span>
        <span class="yk-progress-val">${sublabel ? `${esc(sublabel)} • ` : ''}${showPercent ? `%${pct}` : ''}</span>
      </div>` : '';

    if (variant === 'segmented') {
      const filledCount = Math.round(ratio * segments);
      let segs = '';
      for (let i = 0; i < segments; i++) {
        segs += `<div class="yk-progress-seg ${i < filledCount ? `filled tone-${tone}` : ''}"></div>`;
      }
      return `
        <div class="yk-progress-wrap" title="${esc(label ? `${label}: ${safeVal} / ${safeMax}` : `%${pct}`)}">
          ${headHtml}
          <div class="yk-progress-segmented" style="grid-template-columns:repeat(${segments},minmax(0,1fr));">${segs}</div>
        </div>`;
    }

    const sizeCls = size === 'mini' ? 'is-mini' : size === 'lg' ? 'is-lg' : '';
    return `
      <div class="yk-progress-wrap" title="${esc(label ? `${label}: ${safeVal} / ${safeMax}` : `%${pct}`)}">
        ${headHtml}
        <div class="yk-progress-track ${sizeCls}">
          <div class="yk-progress-fill tone-${tone}" style="width:${pct}%"></div>
        </div>
      </div>`;
  }

  function stackedProgress({ segments = [], total = null, unit = '' } = {}) {
    const computedTotal = total !== null ? Math.max(1, Number(total)) : Math.max(1, segments.reduce((s, x) => s + Math.max(0, Number(x.value || 0)), 0));
    const bars = segments.map(seg => {
      const val = Math.max(0, Number(seg.value || 0));
      const pct = ((val / computedTotal) * 100).toFixed(2);
      return `<div class="yk-stacked-seg" style="width:${pct}%;background:${esc(seg.color || 'var(--accent-primary)')}" title="${esc(seg.label)}: ${Number(val).toLocaleString('tr-TR')} ${esc(unit)} (%${Math.round(Number(pct))})"></div>`;
    }).join('');

    const legend = segments.map(seg => {
      const val = Math.max(0, Number(seg.value || 0));
      const pct = Math.round((val / computedTotal) * 100);
      return `<span><i class="yk-legend-dot" style="background:${esc(seg.color || 'var(--accent-primary)')}"></i>${esc(seg.label)}: <strong class="tnum">${formatCompact(val)}${unit ? ` ${esc(unit)}` : ''}</strong> (%${pct})</span>`;
    }).join('');

    return `
      <div class="yk-progress-wrap">
        <div class="yk-stacked-track">${bars}</div>
        <div class="yk-stacked-legend">${legend}</div>
      </div>`;
  }

  function radialGauge({ value = 0, max = 100, size = 148, strokeWidth = 11, label = '', subtitle = '', mode = 'security' } = {}) {
    const safeMax = Math.max(1, Number(max || 100));
    const safeVal = Math.max(0, Math.min(safeMax, Number(value || 0)));
    const ratio = safeVal / safeMax;
    const tone = resolveTone(ratio, mode);
    const strokeMap = {
      success: 'var(--status-success)',
      warning: 'var(--status-warning)',
      danger: 'var(--status-danger)',
      info: 'var(--status-info)',
      accent: 'var(--accent-primary)'
    };
    const r = (size - strokeWidth) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - ratio);

    return `
      <div class="yk-gauge-container">
        <div class="yk-gauge-svg-wrap" style="width:${size}px;height:${size}px;">
          <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
            <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bg-input)" stroke-width="${strokeWidth}"/>
            <circle class="yk-gauge-ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none"
              stroke="${strokeMap[tone]}" stroke-width="${strokeWidth}" stroke-linecap="round"
              stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>
          </svg>
          <div class="yk-gauge-center">
            <div class="yk-gauge-score tnum">${Math.round(safeVal)}</div>
            <div class="yk-gauge-sub">${esc(subtitle || `/ ${safeMax}`)}</div>
          </div>
        </div>
        ${label ? `<div style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">${esc(label)}</div>` : ''}
      </div>`;
  }

  function sparklineSvg(samples = [], { width = 92, height = 28, color = 'var(--status-info)' } = {}) {
    if (!Array.isArray(samples) || samples.length < 2) return '';
    const vals = samples.map(Number).filter(Number.isFinite);
    if (vals.length < 2) return '';
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1, max - min);
    const pts = vals.map((v, i) => {
      const x = (i / (vals.length - 1)) * width;
      const y = height - 4 - ((v - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <polyline fill="none" stroke="${esc(color)}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
    </svg>`;
  }

  function kpiCard({ title, value, fullTitle = '', metaLeft = '', metaRight = '', iconName = 'activity', tone = 'accent', progressHtml = '', sparklineHtml = '' } = {}) {
    return `
      <div class="card-v3 card-kpi" ${fullTitle ? `title="${esc(fullTitle)}"` : ''}>
        <div class="card-kpi-top">
          <span class="card-kpi-label">${esc(title)}</span>
          <span class="card-kpi-icon tone-${esc(tone)}">${icon(iconName, 15)}</span>
        </div>
        <div class="card-kpi-value-row">
          <div class="card-kpi-value tnum">${esc(String(value))}</div>
          ${sparklineHtml ? `<div>${sparklineHtml}</div>` : ''}
        </div>
        ${progressHtml ? `<div>${progressHtml}</div>` : ''}
        ${(metaLeft || metaRight) ? `
          <div class="card-kpi-meta">
            <span>${esc(metaLeft)}</span>
            ${metaRight ? `<span class="mono">${esc(metaRight)}</span>` : ''}
          </div>` : ''}
      </div>`;
  }

  const EVENT_META = {
    bot_ready: { label: 'Sistem Çevrimiçi', icon: 'zap', tone: 'success' },
    settings_updated: { label: 'Ayarlar Güncellendi', icon: 'sliders', tone: 'info' },
    embed_sent: { label: 'Embed Gönderildi', icon: 'layers', tone: 'info' },
    ban: { label: 'Yasaklama İşlemi', icon: 'ban', tone: 'danger' },
    kick: { label: 'Sunucudan Atma', icon: 'gavel', tone: 'warning' },
    warn: { label: 'Resmi Uyarı', icon: 'file-warning', tone: 'warning' },
    emergency_lockdown: { label: 'Acil Panik Kilidi', icon: 'lock', tone: 'danger' },
    backup_created: { label: 'Yedek Oluşturuldu', icon: 'hard-drive', tone: 'success' },
    emoji_sync: { label: 'Emoji Senkronizasyonu', icon: 'palette', tone: 'info' }
  };

  function liveTimeline(events = [], { sseConnected = false } = {}) {
    if (!events || events.length === 0) {
      return `
        <div class="empty-state" style="padding:36px 20px;">
          <div style="margin-bottom:8px;color:var(--accent-primary);">${icon('activity', 22)}</div>
          <div style="font-weight:600;color:var(--text-primary);margin-bottom:4px;">Canlı Olay Bekleniyor</div>
          <div style="font-size:12px;color:var(--text-muted);">
            ${sseConnected ? 'SSE akışı bağlı; sunucu olayları gerçekleştiğinde zaman akışına otomatik düşecektir.' : 'SSE bağlantısı hazırlanıyor...'}
          </div>
        </div>`;
    }

    return `<div class="yk-timeline">` + events.slice(0, 18).map(ev => {
      const meta = EVENT_META[ev.type] || { label: ev.type || 'Sistem Olayı', icon: 'activity', tone: 'info' };
      const dataObj = ev.data || {};
      const detailParts = [];
      if (dataObj.channelName) detailParts.push(`#${dataObj.channelName}`);
      if (dataObj.title) detailParts.push(dataObj.title);
      if (dataObj.tag) detailParts.push(dataObj.tag);
      if (dataObj.guildsCount !== undefined) detailParts.push(`${dataObj.guildsCount} sunucu`);
      if (dataObj.message) detailParts.push(dataObj.message);
      const desc = detailParts.length ? detailParts.join(' • ') : JSON.stringify(dataObj).slice(0, 110);
      const timeStr = new Date(ev.timestamp || Date.now()).toLocaleTimeString('tr-TR');

      return `
        <div class="yk-tl-item">
          <div class="yk-tl-rail">
            <div class="yk-tl-node tone-${esc(meta.tone)}">${icon(meta.icon, 13)}</div>
            <div class="yk-tl-line"></div>
          </div>
          <div class="yk-tl-body">
            <div class="yk-tl-head">
              <span class="yk-tl-title">${esc(meta.label)}</span>
              <span class="yk-tl-time">${esc(timeStr)}</span>
            </div>
            <div class="yk-tl-desc">${esc(desc)}</div>
          </div>
        </div>`;
    }).join('') + `</div>`;
  }

  return {
    formatCompact,
    formatUptimeDigital,
    resolveTone,
    linearProgress,
    stackedProgress,
    radialGauge,
    sparklineSvg,
    kpiCard,
    liveTimeline
  };
})();
