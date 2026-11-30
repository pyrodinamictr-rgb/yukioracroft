'use strict';

const ID = /^\d{16,22}$/;
const DEFAULTS = Object.freeze({
    aktif: false,
    schemaVersion: 1,
    yetkiliRolId: null,
    bildirimRolId: null,
    kanallar: Object.freeze({ talepler: null, basvurular: null, yayin: null, notlar: null, log: null }),
    cooldownlar: Object.freeze({
        triggerMs: 2_500,
        basvuruMs: 30 * 24 * 60 * 60 * 1_000,
        redMs: 7 * 24 * 60 * 60 * 1_000,
        islemMs: 30 * 24 * 60 * 60 * 1_000
    }),
    partnerSuresiMs: 30 * 24 * 60 * 60 * 1_000,
    expirationActions: Object.freeze({ pasiflestir: true, yayinKaldir: false, yetkiliBildir: false, kullaniciDm: false })
});

function id(value) { return typeof value === 'string' && ID.test(value) ? value : null; }
function sure(value, fallback) {
    return Number.isSafeInteger(value) && value >= 0 && value <= 3660 * 24 * 60 * 60 * 1_000 ? value : fallback;
}
function ayarlariNormallestir(input = {}) {
    const raw = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const channels = raw.kanallar && typeof raw.kanallar === 'object' ? raw.kanallar : {};
    const cooldowns = raw.cooldownlar && typeof raw.cooldownlar === 'object' ? raw.cooldownlar : {};
    const expiration = raw.expirationActions && typeof raw.expirationActions === 'object' ? raw.expirationActions : {};
    return {
        aktif: raw.aktif === true,
        schemaVersion: DEFAULTS.schemaVersion,
        yetkiliRolId: id(raw.yetkiliRolId),
        bildirimRolId: id(raw.bildirimRolId),
        kanallar: Object.fromEntries(Object.keys(DEFAULTS.kanallar).map(key => [key, id(channels[key])])),
        cooldownlar: Object.fromEntries(Object.entries(DEFAULTS.cooldownlar).map(([key, fallback]) => [key, sure(cooldowns[key], fallback)])),
        partnerSuresiMs: sure(raw.partnerSuresiMs, DEFAULTS.partnerSuresiMs),
        expirationActions: Object.fromEntries(Object.entries(DEFAULTS.expirationActions).map(([key, fallback]) => [key, expiration[key] === true || (fallback && expiration[key] !== false)]))
    };
}

module.exports = { ID, DEFAULTS, ayarlariNormallestir };
