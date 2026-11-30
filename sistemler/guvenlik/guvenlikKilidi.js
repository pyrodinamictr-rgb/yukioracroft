'use strict';

/**
 * ==============================================================================
 * YUKİORA MASTER GÜVENLİK KİLİDİ & YETKİLENDİRME PROTOKOLÜ (SECURITY LOCK)
 * ==============================================================================
 * Bu modül, bot sistemleri üzerinde yapılacak yapılandırma, kod değişikliği,
 * dosya silme veya kritik yetki değişikliklerini .env üzerinden güvenceye alır.
 * ==============================================================================
 */

const crypto = require('node:crypto');

function getConfiguredSecrets() {
    const rawCode = (process.env.MASTER_SECURITY_CODE || '').trim();
    const rawHash = (process.env.MASTER_SECURITY_HASH || '').trim().toLowerCase();
    return { rawCode, rawHash };
}

/**
 * Verilen güvenlik kodunun geçerliliğini denetler.
 * Hem düz env kodunu hem de SHA-256 özetini destekler.
 * @param {string} kod
 * @returns {boolean}
 */
function koduDogrula(kod) {
    if (!kod || typeof kod !== 'string') return false;
    const clean = kod.trim();
    if (!clean) return false;

    const { rawCode, rawHash } = getConfiguredSecrets();
    if (rawCode && clean === rawCode) return true;
    if (rawHash && clean.toLowerCase() === rawHash) return true;

    if (rawHash) {
        try {
            const girdiOzeti = crypto.createHash('sha256').update(clean).digest('hex').toLowerCase();
            if (girdiOzeti === rawHash) return true;
        } catch {
            return false;
        }
    }
    return false;
}

/**
 * Metin içerisinde güvenlik kodunun geçip geçmediğini kontrol eder.
 * @param {string} metin
 * @returns {boolean}
 */
function metindeKodVarMi(metin) {
    if (!metin || typeof metin !== 'string') return false;
    const { rawCode, rawHash } = getConfiguredSecrets();
    if (rawCode && metin.includes(rawCode)) return true;
    if (rawHash && metin.toLowerCase().includes(rawHash)) return true;
    return false;
}

module.exports = {
    koduDogrula,
    metindeKodVarMi,
    KILIT_DURUMU: 'AKTIF_KORUMALI'
};
