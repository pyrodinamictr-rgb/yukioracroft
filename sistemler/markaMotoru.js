'use strict';

const db = require('./veritabani.js');

const VARSAYILAN_MARKA = {
    botAdi: 'Yukiora',
    footerMetni: 'Yukiora Tech',
    anaRenk: '#6366F1',
    logoURL: null,
    musicFooter: 'Yukiora Music'
};

// RAM önbelleği: guildId -> markaData
const cache = new Map();

/**
 * Belirtilen sunucunun marka / white-label yapılandırmasını getirir.
 * @param {string} guildId 
 * @returns {Promise<typeof VARSAYILAN_MARKA>}
 */
async function getMarka(guildId) {
    if (!guildId) return { ...VARSAYILAN_MARKA };
    if (cache.has(guildId)) return cache.get(guildId);

    try {
        const ayarlar = await db.veriyiGetir(guildId);
        const saved = ayarlar?.marka || {};
        const marka = {
            botAdi: saved.botAdi || VARSAYILAN_MARKA.botAdi,
            footerMetni: saved.footerMetni || VARSAYILAN_MARKA.footerMetni,
            anaRenk: saved.anaRenk || VARSAYILAN_MARKA.anaRenk,
            logoURL: saved.logoURL || null,
            musicFooter: saved.musicFooter || VARSAYILAN_MARKA.musicFooter
        };
        cache.set(guildId, marka);
        return marka;
    } catch {
        return { ...VARSAYILAN_MARKA };
    }
}

/**
 * Sunucuya özel marka / white-label ayarlarını günceller.
 * @param {string} guildId 
 * @param {object} yeniMarka 
 */
async function setMarka(guildId, yeniMarka) {
    if (!guildId) return null;
    const ayarlar = (await db.veriyiGetir(guildId)) || {};
    ayarlar.marka = {
        botAdi: (yeniMarka.botAdi || 'Yukiora').trim().slice(0, 50),
        footerMetni: (yeniMarka.footerMetni || 'Yukiora Tech').trim().slice(0, 100),
        anaRenk: (yeniMarka.anaRenk || '#6366F1').trim(),
        logoURL: (yeniMarka.logoURL || '').trim() || null,
        musicFooter: (yeniMarka.musicFooter || 'Yukiora Music').trim().slice(0, 100)
    };
    await db.veriyiKaydet(guildId, ayarlar);
    cache.set(guildId, ayarlar.marka);
    return ayarlar.marka;
}

/**
 * Verilen embed nesnesine sunucunun özel footer ve renk yapılandırmasını uygular.
 * @param {import('discord.js').EmbedBuilder} embed 
 * @param {string} guildId 
 * @param {object} options 
 */
function applyEmbed(embed, guildId, options = {}) {
    if (!embed) return embed;
    const marka = cache.get(guildId) || VARSAYILAN_MARKA;
    
    // Renk
    const color = options.color || marka.anaRenk || VARSAYILAN_MARKA.anaRenk;
    if (color && typeof embed.setColor === 'function') {
        try { embed.setColor(color); } catch {}
    }

    // Footer
    const footerText = options.footer || marka.footerMetni || VARSAYILAN_MARKA.footerMetni;
    const footerIcon = options.iconURL || marka.logoURL || undefined;
    if (footerText && typeof embed.setFooter === 'function') {
        try {
            embed.setFooter({
                text: footerText,
                iconURL: footerIcon || undefined
            });
        } catch {}
    }

    return embed;
}

/**
 * RAM önbelleğindeki marka verisini senkron olarak döner (Önbellekte yoksa varsayılanı verir).
 * @param {string} guildId 
 * @returns {typeof VARSAYILAN_MARKA}
 */
function getMarkaSync(guildId) {
    if (!guildId) return { ...VARSAYILAN_MARKA };
    return cache.get(guildId) || { ...VARSAYILAN_MARKA };
}

module.exports = {
    VARSAYILAN_MARKA,
    getMarka,
    getMarkaSync,
    setMarka,
    applyEmbed
};
