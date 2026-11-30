'use strict';

/**
 * ==============================================================================
 * YUKİORA MONOLITH • HORIZON OS (STANDALONE NEW FRONTEND SERVER)
 * ==============================================================================
 * Independent Next-Gen Dashboard host.
 * Serves the isolated frontend on port 3000 (or PORT env) and transparently
 * connects to the existing Yukiora Core API on http://127.0.0.1:80.
 * ==============================================================================
 */

const express = require('express');
const http = require('http');
const path = require('path');

const app = express();
const PORT = process.env.NEW_DASHBOARD_PORT || 3000;
const BACKEND_API_BASE = process.env.BACKEND_API_BASE || 'http://127.0.0.1:80';

// No-cache headers for modern dynamic updates
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Transparent API Proxy to existing backend (Port 80)
app.use('/api', (req, res) => {
  const targetUrl = new URL(req.originalUrl || req.url, BACKEND_API_BASE);

  const options = {
    hostname: targetUrl.hostname,
    port: targetUrl.port || 80,
    path: targetUrl.pathname + targetUrl.search,
    method: req.method,
    headers: {
      ...req.headers,
      host: targetUrl.host
    }
  };

  const isStream = req.path === '/stream';

  const proxyReq = http.request(options, (proxyRes) => {
    // Forward status & headers
    res.status(proxyRes.statusCode);
    for (const [key, val] of Object.entries(proxyRes.headers)) {
      res.setHeader(key, val);
    }

    if (isStream) {
      // SSE streaming support
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Cache-Control', 'no-cache');
      proxyRes.pipe(res);
    } else {
      proxyRes.pipe(res);
    }
  });

  proxyReq.on('error', (err) => {
    console.error('❌ [Horizon Proxy Error]:', err.message);
    if (!res.headersSent) {
      res.status(502).json({
        success: false,
        error: 'Yukiora Backend servisine (Port 80) bağlanılamadı.',
        details: err.message
      });
    }
  });

  req.pipe(proxyReq);
});

// Static files from new-dashboard/public
app.use(express.static(path.join(__dirname, 'public'), {
  dotfiles: 'allow',
  etag: false,
  lastModified: false
}));

// SPA Fallback (Domain bazlı akıllı yönlendirme)
app.use((req, res) => {
  const host = (req.get('host') || '').toLowerCase();
  const p = req.path || '';
  if (p.startsWith('/landing') || p.startsWith('/tanitim') || p.startsWith('/satis') || host.includes('yukiora.com.tr')) {
    return res.sendFile(path.join(__dirname, 'public', 'landing.html'));
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n================================================================`);
  console.log(`🌌 [Yukiora Horizon OS] Next-Gen Dashboard Online!`);
  console.log(`📍 URL: http://localhost:${PORT}`);
  console.log(`🔌 Backend Core Bridge: ${BACKEND_API_BASE}`);
  console.log(`================================================================\n`);
});
