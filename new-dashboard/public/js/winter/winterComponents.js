'use strict';

/**
 * YUKIORA — WINTER EDITION 2027 | PROGRAMMATIC SVG & UI COMPONENTS
 * Pure SVG/HTML builders without external PNG/GIF dependencies.
 */
window.YukioraWinterComponents = (() => {
  const Cfg = window.YukioraWinterConfig;

  function snowflakeSvg(size = 14, className = '') {
    return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <line x1="12" y1="2" x2="12" y2="22"/><line x1="3.34" y1="7" x2="20.66" y2="17"/><line x1="20.66" y1="7" x2="3.34" y2="17"/>
      <polyline points="9 5 12 8 15 5"/><polyline points="9 19 12 16 15 19"/>
      <polyline points="5 10.5 8.5 9.5 7 6"/><polyline points="17 18 15.5 14.5 19 13.5"/>
    </svg>`;
  }

  function auroraBackdropHtml() {
    return `
      <div class="winter-aurora-ribbon"></div>
      <svg class="winter-horizon-svg" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="ykMtnBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1E3554" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#060B14" stop-opacity="0.92"/>
          </linearGradient>
          <linearGradient id="ykMtnFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#112238" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#060B14" stop-opacity="1"/>
          </linearGradient>
        </defs>
        <path d="M0,130 L160,72 L320,115 L520,48 L740,112 L960,55 L1180,108 L1340,66 L1440,95 L1440,170 L0,170 Z" fill="url(#ykMtnBack)"/>
        <path d="M0,145 L110,112 L240,140 L390,94 L590,142 L820,88 L1040,136 L1240,96 L1440,132 L1440,170 L0,170 Z" fill="url(#ykMtnFront)"/>
        <g fill="#0A1423" opacity="0.75">
          <polygon points="75,170 86,126 97,170"/><polygon points="94,170 103,136 112,170"/>
          <polygon points="410,170 421,122 432,170"/><polygon points="430,170 439,134 448,170"/>
          <polygon points="865,170 875,130 885,170"/><polygon points="1220,170 1232,124 1244,170"/>
        </g>
        <g fill="#BAE6FD" opacity="0.45">
          <circle cx="180" cy="24" r="1.2"/><circle cx="440" cy="18" r="1"/><circle cx="710" cy="28" r="1.3"/>
          <circle cx="990" cy="14" r="1"/><circle cx="1270" cy="26" r="1.2"/>
        </g>
      </svg>
    `;
  }

  function festiveLightsSvg(count = 14) {
    const colors = ['#EAC879', '#7DD3FC', '#F8FAFC', '#A78BFA', '#BE3455', '#67E8F9'];
    const width = 320;
    const step = width / (count + 1);
    let bulbs = '';
    for (let i = 1; i <= count; i++) {
      const cx = (step * i).toFixed(1);
      const cy = (5 + Math.sin(i * 0.8) * 2.2).toFixed(1);
      const color = colors[(i - 1) % colors.length];
      bulbs += `<circle class="w-bulb" cx="${cx}" cy="${cy}" r="2.2" fill="${color}" style="filter:drop-shadow(0 0 4px ${color});"/>`;
    }
    return `<svg width="100%" height="16" viewBox="0 0 ${width} 16" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,2 Q80,9 160,3 T320,3" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="1"/>
      ${bulbs}
    </svg>`;
  }

  function snowCapSvg() {
    return `<svg width="100%" height="14" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,0 L300,0 L300,4 C272,8 250,2 222,5 C195,8 175,3 145,6 C115,9 92,3 62,6 C34,9 18,4 0,6 Z" fill="rgba(226, 242, 254, 0.22)"/>
      <path d="M26,5 L28,11 L30,5 M118,5 L120,12 L122,5 M218,4 L220,10 L222,4" fill="rgba(186, 230, 253, 0.35)"/>
    </svg>`;
  }

  function pad2(n) {
    return String(Math.max(0, n)).padStart(2, '0');
  }

  function buildWinterHeroHtml(prefs) {
    const cd = Cfg.getCountdownState();
    const collapsedClass = prefs.heroCollapsed ? 'is-collapsed' : '';
    const countdownBlock = prefs.countdown
      ? (cd.reached
        ? `<div class="winter-cd-celebrate" id="ykWinterCountdownWrap">MUTLU YILLAR 2027 • HAPPY NEW YEAR</div>`
        : `<div class="winter-countdown-box" id="ykWinterCountdownWrap">
            <div class="winter-countdown-label">2027 YILBAŞINA KALAN • EUROPE/ISTANBUL</div>
            <div class="winter-countdown-grid">
              <div class="winter-cd-unit"><div class="winter-cd-val" id="ykCdDays">${pad2(cd.days)}</div><div class="winter-cd-name">Gün</div></div>
              <div class="winter-cd-unit"><div class="winter-cd-val" id="ykCdHours">${pad2(cd.hours)}</div><div class="winter-cd-name">Saat</div></div>
              <div class="winter-cd-unit"><div class="winter-cd-val" id="ykCdMins">${pad2(cd.minutes)}</div><div class="winter-cd-name">Dakika</div></div>
              <div class="winter-cd-unit"><div class="winter-cd-val" id="ykCdSecs">${pad2(cd.seconds)}</div><div class="winter-cd-name">Saniye</div></div>
            </div>
          </div>`)
      : '';

    return `
      <section class="winter-hero ${collapsedClass}" id="yukioraWinterHero">
        <svg class="winter-hero-bg-svg" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="ykHeroAurora" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#5EEAD4" stop-opacity="0.18"/>
              <stop offset="50%" stop-color="#7DD3FC" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#A78BFA" stop-opacity="0.20"/>
            </linearGradient>
            <linearGradient id="ykHeroMtnFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#27476E" stop-opacity="0.46"/>
              <stop offset="100%" stop-color="#0B1220" stop-opacity="0.92"/>
            </linearGradient>
            <linearGradient id="ykHeroMtnNear" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#152B47" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#060B14" stop-opacity="0.98"/>
            </linearGradient>
          </defs>
          <path d="M0,45 Q300,10 620,42 T1200,28 L1200,0 L0,0 Z" fill="url(#ykHeroAurora)"/>
          <path d="M0,152 L130,96 L280,140 L450,74 L630,136 L820,82 L1010,134 L1200,90 L1200,200 L0,200 Z" fill="url(#ykHeroMtnFar)"/>
          <path d="M0,170 L180,126 L350,164 L540,112 L730,162 L920,118 L1100,156 L1200,132 L1200,200 L0,200 Z" fill="url(#ykHeroMtnNear)"/>
          <g fill="#07101D" opacity="0.88">
            <polygon points="58,200 68,154 78,200"/><polygon points="76,200 84,165 92,200"/>
            <polygon points="315,200 326,148 337,200"/><polygon points="695,200 704,158 713,200"/>
            <polygon points="975,200 986,152 997,200"/><polygon points="1115,200 1125,160 1135,200"/>
          </g>
          <g fill="#E2E8F0" opacity="0.32">
            <circle cx="95" cy="34" r="1.4"/><circle cx="240" cy="22" r="1"/><circle cx="420" cy="40" r="1.5"/>
            <circle cx="590" cy="24" r="1"/><circle cx="760" cy="36" r="1.3"/><circle cx="940" cy="22" r="1.2"/><circle cx="1110" cy="30" r="1.4"/>
          </g>
        </svg>
        <div class="winter-hero-inner">
          <div class="winter-hero-top">
            <div class="winter-hero-kicker">
              ${snowflakeSvg(14)}
              <span>YUKIORA • WINTER EDITION 2027</span>
              <span class="winter-hero-pill">SEASONAL EXPERIENCE</span>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="winterHeroToggleBtn" style="height:26px;font-size:11.5px;padding:0 10px;">
              ${prefs.heroCollapsed ? 'Genişlet' : 'Daralt'}
            </button>
          </div>
          <div class="winter-hero-body">
            <div class="winter-hero-copy">
              <div class="winter-hero-title">Yeni bir yıl, yeni başlangıçlar.</div>
              <div class="winter-hero-sub">Yukiora ile 2027'ye birlikte adım atın. Arctic Night tasarım sistemi ve tüm yönetim araçlarınız kesintisiz devrede.</div>
            </div>
            ${countdownBlock}
          </div>
        </div>
      </section>
    `;
  }

  function getChartColors() {
    return {
      barPrimary: '#7DD3FC',
      barHover: '#A78BFA',
      grid: 'rgba(43, 64, 88, 0.55)',
      ticks: '#CBD5E1',
      doughnut: ['#7DD3FC', '#A78BFA', '#5EEAD4', '#EAC879'],
      doughnutBorder: '#0D1625'
    };
  }

  return {
    snowflakeSvg,
    auroraBackdropHtml,
    festiveLightsSvg,
    snowCapSvg,
    buildWinterHeroHtml,
    getChartColors,
    pad2
  };
})();
