'use strict';

/**
 * YUKIORA — WINTER EDITION 2027 | OPTIMIZED CANVAS SNOWFALL & ONE-SHOT CELEBRATION ENGINE
 * Supports multi-depth crystals, wind sway, parallax, Visibility API, mobile throttling, and reduced motion.
 */
window.YukioraSnowEngine = (() => {
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let running = false;
  let particles = [];
  let confetti = [];
  let lastTime = 0;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let pointerOffsetX = 0;
  let scrollOffsetY = 0;
  let config = { density: 'medium', reducedMotion: false, performanceMode: false };
  let listenersBound = false;

  function reducedMotionMedia() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function computeCount() {
    const w = window.innerWidth || 1280;
    const isMobile = w < 768;
    const isWide = w >= 2200;
    let base = 42;
    if (config.density === 'low') base = 22;
    if (config.density === 'high') base = 74;
    if (isMobile) base = Math.round(base * 0.45);
    if (isWide) base = Math.round(base * 1.25);
    if (config.performanceMode) base = Math.min(base, 18);
    return Math.max(10, base);
  }

  function spawnFlake(randomY = false) {
    const depth = Math.random(); // 0 = far, 1 = near
    const isCrystal = depth > 0.78 && !config.performanceMode;
    const radius = isCrystal
      ? 3.8 + depth * 3.4
      : 1.0 + depth * 2.2;

    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -12 - Math.random() * 40,
      r: radius,
      depth,
      isCrystal,
      speedY: 16 + depth * 36,
      windPhase: Math.random() * Math.PI * 2,
      windAmp: 8 + depth * 18,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.65,
      alpha: isCrystal ? 0.35 + depth * 0.32 : 0.22 + depth * 0.42
    };
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth || document.documentElement.clientWidth || 1280;
    height = window.innerHeight || document.documentElement.clientHeight || 720;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = computeCount();
    while (particles.length < targetCount) particles.push(spawnFlake(true));
    if (particles.length > targetCount) particles.length = targetCount;
  }

  function onMouseMove(e) {
    if (!running || config.performanceMode) return;
    const ratio = (e.clientX / Math.max(1, width)) - 0.5;
    pointerOffsetX = ratio * 18;
  }

  function onScroll() {
    if (!running || config.performanceMode) return;
    scrollOffsetY = (window.scrollY || 0) * 0.08;
  }

  function onVisibilityChange() {
    if (!running) return;
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function bindListeners() {
    if (listenersBound) return;
    listenersBound = true;
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function unbindListeners() {
    if (!listenersBound) return;
    listenersBound = false;
    window.removeEventListener('resize', resize);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }

  function drawCrystal(x, y, size, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(226, 242, 254, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI) / 3;
      const dx = Math.cos(angle) * size;
      const dy = Math.sin(angle) * size;
      ctx.moveTo(-dx, -dy);
      ctx.lineTo(dx, dy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function tick(now) {
    if (!running || !ctx) return;
    const rawDt = (now - (lastTime || now)) / 1000;
    lastTime = now;
    const dt = Math.min(0.05, Math.max(0.008, rawDt));

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.windPhase += dt * 0.8;
      p.y += p.speedY * dt;
      p.x += Math.sin(p.windPhase) * p.windAmp * dt;
      p.rot += p.rotSpeed * dt;

      if (p.y > height + 16) {
        particles[i] = spawnFlake(false);
        continue;
      }
      if (p.x < -20) p.x = width + 18;
      if (p.x > width + 20) p.x = -18;

      const drawX = p.x + pointerOffsetX * p.depth;
      const drawY = ((p.y - scrollOffsetY * p.depth * 0.25) % (height + 24));

      if (p.isCrystal) {
        drawCrystal(drawX, drawY, p.r, p.rot, p.alpha);
      } else {
        ctx.fillStyle = p.depth > 0.55
          ? `rgba(248, 250, 252, ${p.alpha})`
          : `rgba(186, 230, 253, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(drawX, drawY, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // One-time midnight 2027 confetti burst particles (auto-clears in ~3.5s)
    if (confetti.length > 0) {
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.vy += 120 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.life -= dt;
        if (c.life <= 0 || c.y > height + 20) {
          confetti.splice(i, 1);
          continue;
        }
        ctx.fillStyle = c.color;
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life / 1.2));
        ctx.fillRect(c.x, c.y, c.w, c.h);
      }
      ctx.globalAlpha = 1;
    }

    rafId = requestAnimationFrame(tick);
  }

  function ensureCanvas() {
    if (canvas && document.body.contains(canvas)) return canvas;
    canvas = document.getElementById('winterSnowCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'winterSnowCanvas';
      canvas.className = 'winter-snow-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext('2d', { alpha: true });
    return canvas;
  }

  function start(opts = {}) {
    const osReduced = reducedMotionMedia();
    config = {
      density: osReduced ? 'low' : (opts.density || 'medium'),
      reducedMotion: Boolean(opts.reducedMotion),
      performanceMode: Boolean(opts.performanceMode || osReduced)
    };
    if (config.reducedMotion) {
      stop();
      return;
    }
    ensureCanvas();
    bindListeners();
    resize();
    if (!running) {
      running = true;
      lastTime = performance.now();
      if (!document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    }
  }

  function configure(opts = {}) {
    if (!running) return;
    start(opts);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (ctx && width && height) {
      ctx.clearRect(0, 0, width, height);
    }
    particles = [];
    confetti = [];
    unbindListeners();
  }

  function triggerNewYearCelebration() {
    if (!running || config.reducedMotion || config.performanceMode) return;
    const palette = ['#EAC879', '#7DD3FC', '#A78BFA', '#5EEAD4', '#F8FAFC'];
    const originX = (width || 1000) * 0.5;
    const originY = (height || 600) * 0.28;
    for (let i = 0; i < 65; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 240;
      confetti.push({
        x: originX + (Math.random() - 0.5) * 140,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        w: 4 + Math.random() * 4,
        h: 4 + Math.random() * 5,
        color: palette[i % palette.length],
        life: 2.6 + Math.random() * 1.2
      });
    }
  }

  return {
    start,
    configure,
    stop,
    triggerNewYearCelebration,
    isRunning: () => running
  };
})();
