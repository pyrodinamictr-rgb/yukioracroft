'use strict';

/**
 * YUKIORA — WINTER EDITION 2027 | RUNTIME MANAGER & APPEARANCE CONTROLLER
 * Controls dashboard seasonal theme, topbar/sidebar/hero mounting, security dimming,
 * live countdown ticker, and Appearance Settings modal without touching backend logic.
 */
window.YukioraWinter = (() => {
  const Cfg = window.YukioraWinterConfig;
  const Snow = window.YukioraSnowEngine;
  const Comp = window.YukioraWinterComponents;

  const SECURITY_TABS = new Set([
    'security',
    'hesap-yasi',
    'automod',
    'honeypot',
    'karaliste',
    'whitelist',
    'logs',
    'system-permissions'
  ]);

  let tickerTimer = null;
  let booted = false;

  function applyDomAttributes(prefs) {
    const active = Cfg.isWinterActive(prefs);
    const root = document.documentElement;
    root.setAttribute('data-winter-transition', '1');
    setTimeout(() => root.removeAttribute('data-winter-transition'), 350);

    if (!active) {
      root.setAttribute('data-season', 'normal');
      root.removeAttribute('data-winter-aurora');
      root.removeAttribute('data-winter-lights');
      root.removeAttribute('data-winter-snowcaps');
      root.removeAttribute('data-winter-anim');
      root.removeAttribute('data-winter-countdown');
      root.removeAttribute('data-winter-perf');
      root.removeAttribute('data-winter-security');
      Snow.stop();
      document.getElementById('winterSnowCanvas')?.remove();
      stopTicker();
      return false;
    }

    root.setAttribute('data-season', 'winter');
    root.setAttribute('data-winter-aurora', prefs.aurora ? 'on' : 'off');
    root.setAttribute('data-winter-lights', prefs.lights ? 'on' : 'off');
    root.setAttribute('data-winter-snowcaps', prefs.snowAccumulation ? 'on' : 'off');
    root.setAttribute('data-winter-anim', prefs.animations ? 'on' : 'off');
    root.setAttribute('data-winter-countdown', prefs.countdown ? 'on' : 'off');
    root.setAttribute('data-winter-perf', prefs.performanceMode ? 'on' : 'off');

    if (prefs.snowfall && prefs.animations) {
      Snow.start({
        density: prefs.snowDensity || 'medium',
        reducedMotion: !prefs.animations,
        performanceMode: Boolean(prefs.performanceMode)
      });
    } else {
      Snow.stop();
    }
    startTicker();
    return true;
  }

  function ensureAuroraLayer() {
    if (document.getElementById('winterAuroraBg')) return;
    const layer = document.createElement('div');
    layer.id = 'winterAuroraBg';
    layer.className = 'winter-aurora-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = Comp.auroraBackdropHtml();
    document.body.prepend(layer);
  }

  function mountShellDecorations() {
    const sidebar = document.getElementById('appSidebar');
    if (sidebar) {
      const sbHeader = sidebar.querySelector('.sidebar-header');
      if (sbHeader && !sbHeader.querySelector('.winter-lights-strip')) {
        const lights = document.createElement('div');
        lights.className = 'winter-lights-strip';
        lights.innerHTML = Comp.festiveLightsSvg(11);
        sbHeader.appendChild(lights);
      }
      if (sbHeader && !sbHeader.querySelector('.winter-snow-cap')) {
        const cap = document.createElement('div');
        cap.className = 'winter-snow-cap';
        cap.innerHTML = Comp.snowCapSvg();
        sbHeader.appendChild(cap);
      }

      const brandIcon = sidebar.querySelector('.brand-icon');
      if (brandIcon && !brandIcon.querySelector('.winter-logo-spark')) {
        const spark = document.createElement('span');
        spark.className = 'winter-logo-spark';
        spark.innerHTML = `<svg viewBox="0 0 16 16" fill="#7DD3FC"><path d="M8 0 L9.6 6.4 L16 8 L9.6 9.6 L8 16 L6.4 9.6 L0 8 L6.4 6.4 Z"/></svg>`;
        brandIcon.appendChild(spark);
      }

      const brandText = sidebar.querySelector('.brand-text');
      if (brandText && !brandText.querySelector('.winter-edition-tag')) {
        const tag = document.createElement('span');
        tag.className = 'winter-edition-tag';
        tag.textContent = 'WINTER 2027';
        brandText.appendChild(tag);
      }
    }

    const topRight = document.querySelector('.topbar-right');
    if (topRight) {
      if (!document.getElementById('winterTopbarCountdown')) {
        const cdPill = document.createElement('div');
        cdPill.id = 'winterTopbarCountdown';
        cdPill.className = 'winter-topbar-countdown hide-mobile';
        cdPill.title = '1 Ocak 2027 (Europe/Istanbul) Geri Sayımı';
        cdPill.innerHTML = `${Comp.snowflakeSvg(12)} <span id="ykTopCdText">2027: --g --:--</span>`;
        topRight.insertBefore(cdPill, topRight.firstChild);
      }

      if (!document.getElementById('winterThemeBtn')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'winterThemeBtn';
        btn.className = 'btn btn-secondary btn-sm winter-theme-trigger';
        btn.title = 'Tema & Görünüm Ayarları (Normal / Winter Edition 2027)';
        btn.innerHTML = `${Comp.snowflakeSvg(13)}<span class="hide-mobile">Tema</span>`;
        btn.addEventListener('click', openSettingsModal);
        topRight.insertBefore(btn, document.getElementById('topbarRefreshBtn') || null);
      }
    }
  }

  function mountAuthDecorations() {
    // Subtle decorative header cap for login/verify cards
    const card = document.querySelector('.auth-card, .card');
    if (card) {
      if (getComputedStyle(card).position === 'static') {
        card.style.position = 'relative';
      }
      if (!card.querySelector('.winter-snow-cap')) {
        const cap = document.createElement('div');
        cap.className = 'winter-snow-cap';
        cap.innerHTML = Comp.snowCapSvg();
        card.appendChild(cap);
      }
      if (!card.querySelector('.winter-lights-strip')) {
        const lights = document.createElement('div');
        lights.className = 'winter-lights-strip';
        lights.innerHTML = Comp.festiveLightsSvg(14);
        card.appendChild(lights);
      }
      const brandLogo = card.querySelector('.auth-logo');
      if (brandLogo && !brandLogo.querySelector('.winter-logo-spark')) {
        const spark = document.createElement('span');
        spark.className = 'winter-logo-spark';
        spark.innerHTML = `<svg viewBox="0 0 16 16" fill="#7DD3FC"><path d="M8 0 L9.6 6.4 L16 8 L9.6 9.6 L8 16 L6.4 9.6 L0 8 L6.4 6.4 Z"/></svg>`;
        brandLogo.appendChild(spark);
      }
    }
  }

  function updateCountdownDom() {
    const prefs = Cfg.loadPrefs();
    if (!Cfg.isWinterActive(prefs) || !prefs.countdown) return;
    const cd = Cfg.getCountdownState();

    const topEl = document.getElementById('ykTopCdText');
    if (topEl) {
      topEl.textContent = cd.reached
        ? 'MUTLU YILLAR 2027'
        : `2027: ${cd.days}g ${Comp.pad2(cd.hours)}:${Comp.pad2(cd.minutes)}:${Comp.pad2(cd.seconds)}`;
    }

    const wrap = document.getElementById('ykWinterCountdownWrap');
    if (cd.reached) {
      if (wrap && !wrap.classList.contains('winter-cd-celebrate')) {
        wrap.outerHTML = `<div class="winter-cd-celebrate" id="ykWinterCountdownWrap">MUTLU YILLAR 2027 • HAPPY NEW YEAR</div>`;
      }
      if (!Cfg.hasCelebrated2027()) {
        Cfg.markCelebrated2027();
        Snow.triggerNewYearCelebration();
      }
      return;
    }

    const dEl = document.getElementById('ykCdDays');
    const hEl = document.getElementById('ykCdHours');
    const mEl = document.getElementById('ykCdMins');
    const sEl = document.getElementById('ykCdSecs');
    if (dEl) dEl.textContent = Comp.pad2(cd.days);
    if (hEl) hEl.textContent = Comp.pad2(cd.hours);
    if (mEl) mEl.textContent = Comp.pad2(cd.minutes);
    if (sEl) sEl.textContent = Comp.pad2(cd.seconds);
  }

  function startTicker() {
    updateCountdownDom();
    if (tickerTimer) return;
    tickerTimer = setInterval(updateCountdownDom, 1000);
  }

  function stopTicker() {
    if (tickerTimer) {
      clearInterval(tickerTimer);
      tickerTimer = null;
    }
  }

  function syncOverviewHero() {
    const existing = document.getElementById('yukioraWinterHero');
    const activeTab = window.Yukiora?.state?.activeTab || 'overview';
    const prefs = Cfg.loadPrefs();
    const active = Cfg.isWinterActive(prefs);

    if (!active || !prefs.hero || activeTab !== 'overview') {
      if (existing) existing.remove();
      return;
    }

    const ws = document.getElementById('workspaceBody');
    if (!ws) return;
    if (!existing) {
      const headerEl = ws.querySelector('.page-header');
      const wrap = document.createElement('div');
      wrap.innerHTML = Comp.buildWinterHeroHtml(prefs);
      const heroNode = wrap.firstElementChild;
      if (headerEl && headerEl.parentNode) {
        headerEl.insertAdjacentElement('afterend', heroNode);
      } else {
        ws.prepend(heroNode);
      }

      const toggleBtn = document.getElementById('winterHeroToggleBtn');
      toggleBtn?.addEventListener('click', () => {
        const current = Cfg.loadPrefs();
        const next = Cfg.savePrefs({ heroCollapsed: !current.heroCollapsed });
        const hero = document.getElementById('yukioraWinterHero');
        hero?.classList.toggle('is-collapsed', next.heroCollapsed);
        toggleBtn.textContent = next.heroCollapsed ? 'Genişlet' : 'Daralt';
      });
      updateCountdownDom();
    }
  }

  function syncSecurityDimming(tabId) {
    const root = document.documentElement;
    if (SECURITY_TABS.has(tabId)) {
      root.setAttribute('data-winter-security', 'on');
    } else {
      root.removeAttribute('data-winter-security');
    }
  }

  function openSettingsModal() {
    const Y = window.Yukiora;
    if (!Y || typeof Y.openModal !== 'function') return;
    const prefs = Cfg.loadPrefs();
    const inAutoWindow = Cfg.isWithinAutoWindow();

    const toggleRow = (id, title, desc, checked, extra = '') => `
      <div class="setting-row" style="padding:11px 4px;">
        <div class="setting-info">
          <div class="setting-name">${title}</div>
          <div class="setting-help">${desc}</div>
        </div>
        ${extra || `<label class="switch"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}><span class="switch-track"></span></label>`}
      </div>
    `;

    const body = `
      <div>
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);margin-bottom:8px;">TEMA MODU SEÇİMİ</div>
        <div class="winter-pref-grid">
          <button type="button" class="winter-mode-card ${prefs.mode === 'winter' ? 'is-selected' : ''}" data-winter-mode="winter">
            <div class="winter-mode-title">Winter Edition 2027</div>
            <div class="winter-mode-desc">Kış teması kalıcı olarak aktif</div>
          </button>
          <button type="button" class="winter-mode-card ${prefs.mode === 'auto' ? 'is-selected' : ''}" data-winter-mode="auto">
            <div class="winter-mode-title">Otomatik Sezonluk</div>
            <div class="winter-mode-desc">1 Ara 2026 – 8 Oca 2027 (${inAutoWindow ? 'Şu an aktif' : 'Takvim dışı'})</div>
          </button>
          <button type="button" class="winter-mode-card ${prefs.mode === 'normal' ? 'is-selected' : ''}" data-winter-mode="normal">
            <div class="winter-mode-title">Normal Tema</div>
            <div class="winter-mode-desc">Klasik Obsidian SaaS görünümü</div>
          </button>
        </div>

        <div class="setting-list">
          ${toggleRow('wkPrefSnow', 'Kar Yağışı Motoru', 'Canvas tabanlı çok katmanlı kar yağışı efekti', prefs.snowfall)}
          <div class="setting-row" style="padding:11px 4px;">
            <div class="setting-info">
              <div class="setting-name">Kar Yoğunluğu</div>
              <div class="setting-help">Cihaz performansına göre yoğunluk seviyesi</div>
            </div>
            <select id="wkPrefDensity" style="width:130px;padding:6px 10px;border-radius:6px;border:1px solid var(--border-subtle);background:var(--bg-input);">
              <option value="low" ${prefs.snowDensity === 'low' ? 'selected' : ''}>Düşük</option>
              <option value="medium" ${prefs.snowDensity === 'medium' ? 'selected' : ''}>Orta</option>
              <option value="high" ${prefs.snowDensity === 'high' ? 'selected' : ''}>Yüksek</option>
            </select>
          </div>
          ${toggleRow('wkPrefAurora', 'Aurora Borealis Efektleri', 'Gece gökyüzü ve yumuşak aurora ışık geçişleri', prefs.aurora)}
          ${toggleRow('wkPrefLights', 'Yılbaşı Işıkları', 'Sidebar ve üst bant mikro ışık zincirleri', prefs.lights)}
          ${toggleRow('wkPrefSnowCaps', 'Kar Birikintileri & Buz', 'Seçili kenarlarda programatik SVG kar dokusu', prefs.snowAccumulation)}
          ${toggleRow('wkPrefAnimations', 'Tema Animasyonları', 'Kar kristali dönüşü ve yumuşak parıltı hareketleri', prefs.animations)}
          ${toggleRow('wkPrefCountdown', '2027 Yılbaşı Geri Sayımı', 'Europe/Istanbul saat dilimi canlı dijital sayaç', prefs.countdown)}
          ${toggleRow('wkPrefHero', 'Ana Sayfa Winter Hero', 'Genel Bakış üzerindeki sinematik yılbaşı bannerı', prefs.hero)}
          ${toggleRow('wkPrefPerf', 'Performans Modu', 'Düşük donanımlar için blur ve ağır efektleri kapatır', prefs.performanceMode)}
        </div>
      </div>
    `;

    const footer = `
      <button type="button" class="btn btn-secondary btn-sm" id="wkPrefResetBtn">Varsayılana Sıfırla</button>
      <button type="button" class="btn btn-primary btn-sm" id="wkPrefCloseBtn">Tamam</button>
    `;

    Y.openModal('Yukiora — Görünüm & Winter Edition 2027', body, footer);

    const applyAndRefresh = (patch) => {
      const next = Cfg.savePrefs({ ...Cfg.loadPrefs(), ...patch });
      applyDomAttributes(next);
      syncOverviewHero();
    };

    document.querySelectorAll('[data-winter-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-winter-mode]').forEach(x => x.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        applyAndRefresh({ mode: btn.getAttribute('data-winter-mode') });
        if (Y.state.activeTab === 'overview') {
          Y.navigate('overview', true);
        }
      });
    });

    const mapChecks = [
      ['wkPrefSnow', 'snowfall'],
      ['wkPrefAurora', 'aurora'],
      ['wkPrefLights', 'lights'],
      ['wkPrefSnowCaps', 'snowAccumulation'],
      ['wkPrefAnimations', 'animations'],
      ['wkPrefCountdown', 'countdown'],
      ['wkPrefHero', 'hero'],
      ['wkPrefPerf', 'performanceMode']
    ];
    for (const [elId, key] of mapChecks) {
      document.getElementById(elId)?.addEventListener('change', (e) => {
        applyAndRefresh({ [key]: Boolean(e.target.checked) });
      });
    }

    document.getElementById('wkPrefDensity')?.addEventListener('change', (e) => {
      applyAndRefresh({ snowDensity: e.target.value });
    });

    document.getElementById('wkPrefResetBtn')?.addEventListener('click', () => {
      const reset = Cfg.savePrefs(Cfg.DEFAULT_PREFS);
      applyDomAttributes(reset);
      syncOverviewHero();
      Y.closeModal();
      Y.toast('Görünüm ayarları Winter Edition 2027 varsayılanına sıfırlandı.', 'info');
    });

    document.getElementById('wkPrefCloseBtn')?.addEventListener('click', () => Y.closeModal());
  }

  function boot() {
    if (booted) return;
    booted = true;
    ensureAuroraLayer();

    const isDashboard = Boolean(document.getElementById('appSidebar'));
    if (isDashboard) {
      mountShellDecorations();
      window.addEventListener('yukiora:navigated', (e) => {
        const tabId = e?.detail?.tabId || window.Yukiora?.state?.activeTab;
        syncSecurityDimming(tabId);
        syncOverviewHero();
      });
    } else {
      mountAuthDecorations();
    }

    const prefs = Cfg.loadPrefs();
    applyDomAttributes(prefs);
    if (isDashboard) {
      syncSecurityDimming(window.Yukiora?.state?.activeTab || 'overview');
      syncOverviewHero();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  return {
    boot,
    openSettingsModal,
    applyPrefs: applyDomAttributes,
    syncOverviewHero,
    getPrefs: () => Cfg.loadPrefs()
  };
})();
