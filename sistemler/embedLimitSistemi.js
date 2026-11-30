'use strict';

/**
 * Yukiora - Embed Limit Sistemi
 * Premium sistemi kaldırıldığı için tüm kullanıcılar sınırsız embed hakkına sahiptir.
 */

async function limitKontrol(interaction, islemTipi) {
    return { izin: true, uyari: null };
}

module.exports = { limitKontrol };
