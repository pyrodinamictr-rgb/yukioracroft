'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PUBLIC_DIR = path.resolve(__dirname, '..', 'new-dashboard', 'public');

function loadWinterConfigInSandbox(storage = {}) {
    const windowObj = {
        localStorage: {
            getItem: (k) => (k in storage ? storage[k] : null),
            setItem: (k, v) => { storage[k] = String(v); }
        }
    };
    const code = fs.readFileSync(path.join(PUBLIC_DIR, 'js', 'winter', 'seasonalConfig.js'), 'utf8');
    const context = vm.createContext({ window: windowObj, localStorage: windowObj.localStorage, Date, Number, Math, Object, JSON });
    vm.runInContext(code, context);
    return context.window.YukioraWinterConfig;
}

test('1. Winter Calendar Schedule & Mode Switching (Europe/Istanbul)', () => {
    const cfg = loadWinterConfigInSandbox();
    const { SEASON_CONFIG, isWithinAutoWindow, isWinterActive, getCountdownState } = cfg;

    assert.equal(SEASON_CONFIG.timezone, 'Europe/Istanbul');
    assert.equal(isWithinAutoWindow(Date.parse('2026-11-30T23:59:59+03:00')), false);
    assert.equal(isWithinAutoWindow(Date.parse('2026-12-01T00:00:00+03:00')), true);
    assert.equal(isWithinAutoWindow(Date.parse('2027-01-01T00:00:00+03:00')), true);
    assert.equal(isWithinAutoWindow(Date.parse('2027-01-08T00:00:01+03:00')), false);

    assert.equal(isWinterActive({ mode: 'normal' }, Date.parse('2026-12-25T12:00:00+03:00')), false);
    assert.equal(isWinterActive({ mode: 'winter' }, Date.parse('2027-05-01T12:00:00+03:00')), true);
    assert.equal(isWinterActive({ mode: 'auto' }, Date.parse('2026-12-25T12:00:00+03:00')), true);
    assert.equal(isWinterActive({ mode: 'auto' }, Date.parse('2027-01-10T12:00:00+03:00')), false);

    const beforeNY = getCountdownState(Date.parse('2026-12-31T22:58:55+03:00'));
    assert.equal(beforeNY.reached, false);
    assert.equal(beforeNY.days, 0);
    assert.equal(beforeNY.hours, 1);
    assert.equal(beforeNY.minutes, 1);
    assert.equal(beforeNY.seconds, 5);

    const atNY = getCountdownState(Date.parse('2027-01-01T00:00:00+03:00'));
    assert.equal(atNY.reached, true);
});

test('2. Preference Persistence & Winter CSS Tokens Present', () => {
    const store = {};
    const cfg = loadWinterConfigInSandbox(store);
    cfg.savePrefs({ mode: 'normal', snowDensity: 'low', performanceMode: true });
    const reloaded = cfg.loadPrefs();
    assert.equal(reloaded.mode, 'normal');
    assert.equal(reloaded.snowDensity, 'low');
    assert.equal(reloaded.performanceMode, true);

    const css = fs.readFileSync(path.join(PUBLIC_DIR, 'css', 'winter-theme.css'), 'utf8');
    for (const token of ['#060B14', '#0B1220', '#7DD3FC', '#67E8F9', '#F8FAFC', '#A78BFA', '#5EEAD4', '#EAC879', '#BE3455', '#15803D']) {
        assert.ok(css.includes(token), `winter-theme.css must include palette token ${token}`);
    }
    assert.ok(css.includes('pointer-events: none !important'), 'Snowfall layer must preserve pointer-events: none');
    assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Reduced motion must be supported');
});

test('3. Entrypoints Load Winter Theme Layer Without Breaking OAuth2 or Core Hooks', () => {
    const indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('/css/winter-theme.css'));
    assert.ok(indexHtml.includes('/js/winter/winterManager.js'));
    assert.ok(indexHtml.includes('window.Yukiora.boot()'));

    const loginHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'login.html'), 'utf8');
    assert.ok(loginHtml.includes('/css/winter-theme.css'));
    assert.ok(loginHtml.includes('/api/auth/discord'));

    const verifyHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'verify.html'), 'utf8');
    assert.ok(verifyHtml.includes('/css/winter-theme.css'));
    assert.ok(verifyHtml.includes('/api/auth/discord'));
});
