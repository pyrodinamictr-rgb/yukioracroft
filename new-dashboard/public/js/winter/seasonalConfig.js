'use strict';

/**
 * YUKIORA — WINTER EDITION 2027 | CENTRAL SEASONAL CONFIG & USER PREFERENCES
 * Manages seasonal schedule (Europe/Istanbul) and client-only appearance settings.
 */
window.YukioraWinterConfig = (() => {
  const STORAGE_KEY = 'yukiora_winter_prefs_v1';
  const CELEBRATION_KEY = 'yukiora_newyear_2027_celebrated_v1';

  // Central seasonal schedule (update once for future years)
  const SEASON_CONFIG = Object.freeze({
    seasonName: 'Winter Edition 2027',
    timezone: 'Europe/Istanbul',
    startIso: '2026-12-01T00:00:00+03:00',
    newYearIso: '2027-01-01T00:00:00+03:00',
    endIso: '2027-01-08T00:00:00+03:00'
  });

  const DEFAULT_PREFS = Object.freeze({
    mode: 'winter', // 'winter' | 'normal' | 'auto'
    snowfall: true,
    snowDensity: 'medium', // 'low' | 'medium' | 'high'
    aurora: true,
    lights: true,
    snowAccumulation: true,
    animations: true,
    countdown: true,
    hero: true,
    heroCollapsed: false,
    performanceMode: false
  });

  function loadPrefs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_PREFS, ...parsed };
      }
    } catch {}
    return { ...DEFAULT_PREFS };
  }

  function savePrefs(next) {
    const merged = { ...DEFAULT_PREFS, ...next };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {}
    return merged;
  }

  function isWithinAutoWindow(nowMs = Date.now()) {
    const startMs = Date.parse(SEASON_CONFIG.startIso);
    const endMs = Date.parse(SEASON_CONFIG.endIso);
    return Number.isFinite(startMs) && Number.isFinite(endMs) && nowMs >= startMs && nowMs <= endMs;
  }

  function isWinterActive(prefs = loadPrefs(), nowMs = Date.now()) {
    if (prefs.mode === 'normal') return false;
    if (prefs.mode === 'winter') return true;
    return isWithinAutoWindow(nowMs);
  }

  function getCountdownState(nowMs = Date.now()) {
    const targetMs = Date.parse(SEASON_CONFIG.newYearIso);
    const diff = targetMs - nowMs;
    if (!Number.isFinite(targetMs) || diff <= 0) {
      return {
        reached: true,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0
      };
    }
    const totalSec = Math.floor(diff / 1000);
    return {
      reached: false,
      days: Math.floor(totalSec / 86400),
      hours: Math.floor((totalSec % 86400) / 3600),
      minutes: Math.floor((totalSec % 3600) / 60),
      seconds: totalSec % 60
    };
  }

  function hasCelebrated2027() {
    try {
      return localStorage.getItem(CELEBRATION_KEY) === '1';
    } catch {
      return false;
    }
  }

  function markCelebrated2027() {
    try {
      localStorage.setItem(CELEBRATION_KEY, '1');
    } catch {}
  }

  return {
    SEASON_CONFIG,
    DEFAULT_PREFS,
    loadPrefs,
    savePrefs,
    isWithinAutoWindow,
    isWinterActive,
    getCountdownState,
    hasCelebrated2027,
    markCelebrated2027
  };
})();
