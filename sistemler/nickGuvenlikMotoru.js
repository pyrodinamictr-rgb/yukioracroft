'use strict';

/**
 * ==============================================================================
 * YUKIORA ENTERPRISE - NİCK & KULLANICI ADI GÜVENLİK MOTORU
 * ==============================================================================
 * Sunucuya katılan veya kullanıcı adında troll, cinsel, kayganlaştırıcı vb.
 * uygunsuz içerikler barındıran hesapları tespit eder ve engeller.
 * ==============================================================================
 */

// Yasaklı troll, cinsel ve argo kök kelimeler
const YASAKLI_NICK_KOKLERI = [
    'kayganlastirici',
    'kayganlastir',
    'kayganlasdirici',
    'prezervatif',
    'kondom',
    'condom',
    'dildo',
    'vibrator',
    'masturbasyon',
    'masturbatör',
    'escort',
    'eskort',
    'porno',
    'porn',
    'seks',
    'sex',
    'sikis',
    'sikis',
    'amcik',
    'yarrak',
    'yarak',
    'orospu',
    'kahpe',
    'gotveren',
    'gotlek',
    'pic',
    'sikik',
    'sikerim',
    'sikeyim',
    'sakso',
    'swinger',
    'fetis',
    'ensest',
    'vajina',
    'penis',
    'gotcu'
];

/**
 * Metni harf benzerlikleri, leetspeak ve Türkçe karakterlerden arındırarak sadeleştirir
 */
function normalizeMetin(metin) {
    if (!metin || typeof metin !== 'string') return '';

    let temiz = metin.toLowerCase();

    // Türkçe karakter normalizasyonu
    temiz = temiz
        .replace(/ı/g, 'i')
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c');

    // Leetspeak ve sembol dönüşümleri
    temiz = temiz
        .replace(/0/g, 'o')
        .replace(/1/g, 'i')
        .replace(/!/g, 'i')
        .replace(/\|/g, 'i')
        .replace(/3/g, 'e')
        .replace(/4/g, 'a')
        .replace(/@/g, 'a')
        .replace(/5/g, 's')
        .replace(/\$/g, 's')
        .replace(/7/g, 't')
        .replace(/8/g, 'b');

    return temiz;
}

/**
 * Metinde yasaklı kelime olup olmadığını tespit eder
 * @param {string} metin 
 * @returns {{ yasakli: boolean, kelime?: string }}
 */
function metinYasakliMi(metin) {
    if (!metin) return { yasakli: false };

    const norm = normalizeMetin(metin);
    // Boşluk ve noktalama işaretleri silinmiş sıkıştırılmış hali (örn: "k a y g a n l a s t i r i c i" -> "kayganlastirici")
    const sikistirilmis = norm.replace(/[^a-z0-9]/g, '');

    for (const kelime of YASAKLI_NICK_KOKLERI) {
        // 1. Sıkıştırılmış metin içinde tam alt-dize kontrolü
        if (sikistirilmis.includes(kelime)) {
            return { yasakli: true, kelime };
        }

        // 2. Regex ile kelime sınırı veya parazitli arama kontrolü
        const regex = new RegExp(`\\b${kelime}\\b`, 'i');
        if (regex.test(norm)) {
            return { yasakli: true, kelime };
        }
    }

    return { yasakli: false };
}

/**
 * Discord GuildMember nesnesinin kullanıcı adı, global adı ve sunucu takma adını denetler
 * @param {import('discord.js').GuildMember} member 
 * @returns {{ uygunsuz: boolean, kelime?: string, alan?: string, orjinal?: string }}
 */
function denetleMemberNick(member) {
    if (!member || !member.user) return { uygunsuz: false };

    const adaylar = [
        { alan: 'Kullanıcı Adı (Username)', deger: member.user.username },
        { alan: 'Görünen Ad (Global Name)', deger: member.user.globalName },
        { alan: 'Sunucu Takma Adı (Nickname)', deger: member.displayName },
        { alan: 'Özel Nick', deger: member.nickname }
    ];

    for (const item of adaylar) {
        if (!item.deger) continue;
        const sonuc = metinYasakliMi(item.deger);
        if (sonuc.yasakli) {
            return {
                uygunsuz: true,
                kelime: sonuc.kelime,
                alan: item.alan,
                orjinal: item.deger
            };
        }
    }

    return { uygunsuz: false };
}

module.exports = {
    YASAKLI_NICK_KOKLERI,
    normalizeMetin,
    metinYasakliMi,
    denetleMemberNick
};
