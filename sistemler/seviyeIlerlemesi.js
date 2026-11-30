'use strict';

const SEVIYE_SIRALAMASI = 'level DESC, xp DESC, user_id ASC';
const LEGACY_ZORLUK = new Map([[1.5, 1], [1, 2], [0.5, 5], [0.2, 14]]);
const zorlukGecerliMi = n => Number.isInteger(n) && n >= 0 && n <= 14;

function zorluguNormallestir(ayar = {}) {
    if (!ayar || typeof ayar !== 'object') return 2;
    if (Object.hasOwn(ayar, 'zorluk')) return zorlukGecerliMi(ayar.zorluk) ? ayar.zorluk : 2;
    return LEGACY_ZORLUK.get(Number(ayar.zorluk_carpani)) ?? 2;
}

function xpCarpani(zorluk) {
    if (!zorlukGecerliMi(zorluk)) throw new RangeError('Zorluk 0–14 arasında tam sayı olmalı.');
    return 3 / (zorluk + 1);
}

function xpMiktariniHesapla(hamXp, zorluk) {
    return Math.floor(hamXp * xpCarpani(zorluk));
}

/**
 * Özel seviye ödüllerindeki eşik noktalarını baz alarak tüm seviyeler için
 * kesinlikle artan (strictly monotonic) ve düzgün enterpole edilmiş eşik haritası oluşturur.
 */
function esikHaritasiOlustur(ozelEsikler, tur = null) {
    if (!ozelEsikler) return null;
    let list = [];
    if (Array.isArray(ozelEsikler)) {
        list = ozelEsikler
            .filter(x => {
                const s = Number(x.seviye);
                const gx = Number(x.gerekenXp || x.gereken_xp);
                if (s <= 1 || gx <= 0) return false;
                if (tur) {
                    const xTur = String(x.tur || 'chat').toLowerCase();
                    if (xTur !== 'genel' && xTur !== tur) return false;
                }
                return true;
            })
            .map(x => ({ seviye: Number(x.seviye), gerekenXp: Number(x.gerekenXp || x.gereken_xp) }))
            .sort((a, b) => a.seviye - b.seviye);
    } else if (ozelEsikler instanceof Map) {
        for (const [s, gx] of ozelEsikler.entries()) {
            if (Number(s) > 1 && Number(gx) > 0) {
                list.push({ seviye: Number(s), gerekenXp: Number(gx) });
            }
        }
        list.sort((a, b) => a.seviye - b.seviye);
    }

    if (!list.length) return null;

    // Aynı seviye için birden fazla ödül varsa max gerekenXp
    const map = new Map();
    for (const item of list) {
        map.set(item.seviye, Math.max(map.get(item.seviye) || 0, item.gerekenXp));
    }
    const sirali = [...map.entries()]
        .map(([seviye, gerekenXp]) => ({ seviye, gerekenXp }))
        .sort((a, b) => a.seviye - b.seviye);

    const esikler = new Map();
    esikler.set(1, 0);

    let prevLvl = 1;
    let prevXp = 0;

    for (const m of sirali) {
        if (m.seviye <= prevLvl) continue;
        const lvlDiff = m.seviye - prevLvl;
        const targetXp = Math.max(prevXp + lvlDiff, m.gerekenXp);

        // prevLvl ile m.seviye arasındaki ara seviyeleri belirle
        for (let l = prevLvl + 1; l < m.seviye; l++) {
            const rem = m.seviye - l;
            const minAllowed = (esikler.get(l - 1) ?? prevXp) + 1;
            const maxAllowed = targetXp - rem;

            const std = standartToplamEsik(l);
            if (std >= minAllowed && std <= maxAllowed) {
                esikler.set(l, std);
            } else {
                const step = (targetXp - (esikler.get(l - 1) ?? prevXp)) / (rem + 1);
                const val = Math.round((esikler.get(l - 1) ?? prevXp) + step);
                esikler.set(l, Math.min(maxAllowed, Math.max(minAllowed, val)));
            }
        }

        esikler.set(m.seviye, targetXp);
        prevLvl = m.seviye;
        prevXp = targetXp;
    }

    const sonMilestone = sirali[sirali.length - 1];
    const sonStd = standartToplamEsik(sonMilestone.seviye);

    return {
        get(l) {
            const lvl = Number(l) || 1;
            if (lvl <= 1) return 0;
            if (esikler.has(lvl)) return esikler.get(lvl);
            const diff = standartToplamEsik(lvl) - sonStd;
            return prevXp + Math.max(lvl - prevLvl, diff);
        }
    };
}

/**
 * Standart matematiksel eğri (Chat seviye 2 = 540 XP)
 */
function standartToplamEsik(level) {
    const lvl = Number(level) || 1;
    if (lvl <= 1) return 0;
    return Math.round(40 * (lvl - 1) * (lvl - 1) + 200 * (lvl - 1) + 300);
}

/**
 * Seviye için gereken kümülatif XP eşiğini hesaplar.
 * Seviye 1 her zaman 0 XP'dir.
 * Seviye L'ye ulaşmak için gereken toplam XP eşiğini döndürür.
 */
function toplamEsik(level, ozelEsikler = null, tur = null) {
    const lvl = Number(level) || 1;
    if (lvl <= 1) return 0;

    const harita = esikHaritasiOlustur(ozelEsikler, tur);
    if (harita) {
        return harita.get(lvl);
    }

    return standartToplamEsik(lvl);
}

function ulasilanLevel(xp, kayitliLevel = 1, ozelEsikler = null, tur = null) {
    const totalXp = Math.max(0, Number(xp) || 0);
    const minLevel = Math.max(1, Number(kayitliLevel) || 1);

    const harita = esikHaritasiOlustur(ozelEsikler, tur);
    let level = 1;

    if (harita) {
        while (harita.get(level + 1) <= totalXp) {
            level++;
            if (level >= 1000) break;
        }
        return Math.max(minLevel, level);
    }

    while (standartToplamEsik(level + 1) <= totalXp) {
        level++;
        if (level >= 1000) break;
    }
    return Math.max(minLevel, level);
}

function ilerlemeHesapla(xp = 0, kayitliLevel = 1, ozelEsikler = null, tur = null) {
    const totalXp = Number.isSafeInteger(Number(xp)) && Number(xp) >= 0 ? Number(xp) : 0;
    const computedLevel = ulasilanLevel(totalXp, 1, ozelEsikler, tur);
    const level = Math.max(Number.isSafeInteger(Number(kayitliLevel)) && Number(kayitliLevel) >= 1 ? Number(kayitliLevel) : 1, computedLevel);

    const currentLevelStartXp = toplamEsik(level, ozelEsikler, tur);
    const nextLevelTotalXp = toplamEsik(level + 1, ozelEsikler, tur);
    const currentLevelXp = Math.max(0, totalXp - currentLevelStartXp);
    const requiredLevelXp = Math.max(1, nextLevelTotalXp - currentLevelStartXp);
    const progressRatio = Math.min(1, Math.max(0, currentLevelXp / requiredLevelXp));

    return {
        totalXp,
        level,
        currentLevelStartXp,
        nextLevelTotalXp,
        currentLevelXp,
        requiredLevelXp,
        progressRatio
    };
}

function profilIlerlemesi(xp, level, ozelEsikler = null, tur = null) {
    const p = ilerlemeHesapla(xp, level, ozelEsikler, tur);
    let bar = '';
    try {
        const { EMOJILER } = require('./emojiler');
        bar = typeof EMOJILER.bar === 'function' ? EMOJILER.bar(p.progressRatio, 8) : null;
    } catch {}

    if (!bar) {
        const dolu = Math.min(8, Math.max(0, Math.round(p.progressRatio * 8)));
        bar = '▰'.repeat(dolu) + '▱'.repeat(8 - dolu);
    }

    return `**Level:** ${p.level}\n${bar} **(%${Math.floor(p.progressRatio * 100)})**\n**XP:** ${p.currentLevelXp.toLocaleString('tr-TR')} / ${p.requiredLevelXp.toLocaleString('tr-TR')}\n**Toplam XP:** ${p.totalXp.toLocaleString('tr-TR')}`;
}

module.exports = {
    toplamEsik,
    ilerlemeHesapla,
    ulasilanLevel,
    profilIlerlemesi,
    zorluguNormallestir,
    zorlukGecerliMi,
    xpCarpani,
    xpMiktariniHesapla,
    SEVIYE_SIRALAMASI
};
