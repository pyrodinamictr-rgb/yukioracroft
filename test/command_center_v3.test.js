'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PUBLIC_DIR = path.resolve(__dirname, '..', 'new-dashboard', 'public');

function loadPrimitives() {
    const code = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'ui', 'designPrimitives.js'), 'utf8');
    const win = {
        Yukiora: { esc: (s) => String(s ?? '') },
        YukioraIcons: (name) => `<svg data-icon="${name}"></svg>`
    };
    const ctx = vm.createContext({ window: win, Math, Number, String, Array, Date, JSON });
    vm.runInContext(code, ctx);
    return ctx.window.YukioraUI;
}

test('1. YukioraUI Progress System (Security vs Usage Color Semantization)', () => {
    const UI = loadPrimitives();

    // High score in security mode -> success (emerald)
    const secHigh = UI.linearProgress({ value: 85, max: 100, mode: 'security', label: 'Güvenlik' });
    assert.ok(secHigh.includes('tone-success') && secHigh.includes('width:85%'));

    // Low score in security mode -> danger
    const secLow = UI.linearProgress({ value: 25, max: 100, mode: 'security' });
    assert.ok(secLow.includes('tone-danger'));

    // High usage in resource mode -> danger
    const ramHigh = UI.linearProgress({ value: 94, max: 100, mode: 'usage', variant: 'segmented', segments: 10 });
    assert.ok(ramHigh.includes('tone-danger') && ramHigh.includes('yk-progress-seg filled'));

    // Low usage in resource mode -> info
    const ramLow = UI.linearProgress({ value: 30, max: 100, mode: 'usage' });
    assert.ok(ramLow.includes('tone-info'));
});

test('2. Radial Gauge, Stacked Bar, Real Sparkline & Live Timeline', () => {
    const UI = loadPrimitives();

    const gauge = UI.radialGauge({ value: 80, max: 100, label: 'Skor', mode: 'security' });
    assert.ok(gauge.includes('stroke="var(--status-success)"') && gauge.includes('>80<'));

    const stacked = UI.stackedProgress({
        total: 1000,
        unit: 'USDT',
        segments: [
            { label: 'Nakit', value: 250, color: '#7DD3FC' },
            { label: 'Banka', value: 750, color: '#A78BFA' }
        ]
    });
    assert.ok(stacked.includes('width:25.00%') && stacked.includes('width:75.00%') && stacked.includes('%75'));

    // Sparkline must return empty string if fewer than 2 real samples
    assert.equal(UI.sparklineSvg([42]), '');
    assert.ok(UI.sparklineSvg([22, 28, 25]).includes('<polyline'));

    const tlEmpty = UI.liveTimeline([], { sseConnected: true });
    assert.ok(tlEmpty.includes('Canlı Olay Bekleniyor'));

    const tlReal = UI.liveTimeline([{ type: 'embed_sent', data: { channelName: 'genel' }, timestamp: Date.now() }], { sseConnected: true });
    assert.ok(tlReal.includes('Embed Gönderildi') && tlReal.includes('#genel'));
});

test('3. Overview, Security & Design CSS Maintain Fluid Bento + Theme Compatibility', () => {
    const compsCss = fs.readFileSync(path.join(PUBLIC_DIR, 'css', 'components.css'), 'utf8');
    assert.ok(compsCss.includes('.bento-grid') && compsCss.includes('.bento-4') && compsCss.includes('.yk-timeline'));

    const tokensCss = fs.readFileSync(path.join(PUBLIC_DIR, 'css', 'tokens.css'), 'utf8');
    assert.ok(tokensCss.includes('--content-max-width: min(1720px, 100%)'));

    const overviewJs = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'views', 'overview.js'), 'utf8');
    assert.ok(overviewJs.includes('Boolean(c.status ?? c.ok)'), 'Must read server status field cleanly');
    assert.ok(overviewJs.includes('UI.radialGauge') && overviewJs.includes('UI.liveTimeline'));
});
