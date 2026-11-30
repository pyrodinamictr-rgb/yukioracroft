'use strict';

const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

/**
 * Yukiora AFK Motoru
 * - Kullanıcıların AFK durumunu hafızada ve MySQL veritabanında yönetir.
 * - AFK bir kullanıcı etiketlendiğinde sebebini bildirip mesajı 2 saniye sonra otomatik siler.
 * - AFK kullanıcı mesaj yazdığında AFK durumunu otomatik kaldırıp hoş geldin mesajı gönderir.
 */

const afkHafizasi = new Map(); // Key: `${guildId}:${userId}`, Value: { sebep, tarih }
let onbellekYuklendi = false;
let yuklemeSozu = null;

function sureMetni(ms) {
    const saniye = Math.floor(Math.max(0, ms) / 1000);
    if (saniye < 60) return `${saniye} saniye`;
    const dakika = Math.floor(saniye / 60);
    if (dakika < 60) return `${dakika} dakika`;
    const saat = Math.floor(dakika / 60);
    const kalanDakika = dakika % 60;
    if (saat < 24) return `${saat} saat${kalanDakika > 0 ? ' ' + kalanDakika + ' dakika' : ''}`;
    const gun = Math.floor(saat / 24);
    return `${gun} gün`;
}

function isAfkKomutu(content) {
    if (!content) return false;
    const trimmed = content.trim().toLowerCase();
    return trimmed.startsWith('.afk') || trimmed.startsWith('!afk') || trimmed.startsWith('.away');
}

const AfkMotoru = {
    sureMetni,
    isAfkKomutu,

    /**
     * Bot açılışında veya ilk çağrıda veritabanındaki aktif AFK kayıtlarını önbelleğe çeker.
     */
    async onbellekYukle() {
        if (onbellekYuklendi) return;
        if (yuklemeSozu) return yuklemeSozu;

        yuklemeSozu = (async () => {
            try {
                if (typeof db.tumAktifAfklariGetir === 'function') {
                    const kayitlar = await db.tumAktifAfklariGetir().catch(() => []);
                    for (const row of kayitlar) {
                        const anahtar = `${row.guild_id}:${row.user_id}`;
                        afkHafizasi.set(anahtar, {
                            sebep: row.sebep || 'Şu an AFK',
                            tarih: Number(row.tarih) || Date.now()
                        });
                    }
                }
                onbellekYuklendi = true;
            } catch (err) {
                console.error('[AFK Motoru] Önbellek yüklenirken hata oluştu:', err);
            } finally {
                yuklemeSozu = null;
            }
        })();

        return yuklemeSozu;
    },

    /**
     * Kullanıcıyı AFK moduna geçirir ve kalıcı olarak kaydeder.
     */
    async afkYap(guildId, userId, sebep) {
        if (!guildId || !userId) return null;
        await this.onbellekYukle();

        const temizSebep = String(sebep || 'Şu an AFK').trim().slice(0, 200) || 'Şu an AFK';
        const suAn = Date.now();
        const anahtar = `${guildId}:${userId}`;

        afkHafizasi.set(anahtar, {
            sebep: temizSebep,
            tarih: suAn
        });

        if (typeof db.afkYap === 'function') {
            await db.afkYap(guildId, userId, temizSebep).catch(() => null);
        }

        return { guildId, userId, sebep: temizSebep, tarih: suAn };
    },

    /**
     * Kullanıcının AFK modunu kaldırır.
     */
    async afkKaldir(guildId, userId) {
        if (!guildId || !userId) return false;
        await this.onbellekYukle();

        const anahtar = `${guildId}:${userId}`;
        afkHafizasi.delete(anahtar);

        if (typeof db.afkKaldir === 'function') {
            await db.afkKaldir(guildId, userId).catch(() => null);
        }

        return true;
    },

    /**
     * Kullanıcının AFK bilgisini döner (Hafıza önbelleğinden anlık O(1)).
     */
    afkGetir(guildId, userId) {
        if (!guildId || !userId) return null;
        const anahtar = `${guildId}:${userId}`;
        return afkHafizasi.get(anahtar) || null;
    },

    /**
     * Testler ve sıfırlama için önbelleği temizler.
     */
    onbellegiTemizle() {
        afkHafizasi.clear();
        onbellekYuklendi = false;
        yuklemeSozu = null;
    },

    /**
     * messageCreate olayında hem AFK etiketlerini hem de AFK'dan dönüşü denetler.
     */
    async mesajKontrol(message) {
        if (!message || message.author?.bot || !message.guild) return false;
        await this.onbellekYukle();

        const guildId = message.guild.id;
        const authorId = message.author.id;

        // 1. AFK'DAN DÖNÜŞ DENETİMİ (Kullanıcı AFK iken başka bir şey yazdıysa)
        if (!isAfkKomutu(message.content)) {
            const yazarAfk = this.afkGetir(guildId, authorId);
            if (yazarAfk) {
                await this.afkKaldir(guildId, authorId);
                const gecenSure = sureMetni(Date.now() - yazarAfk.tarih);
                const hosgeldinIkon = EMOJILER.hosgeldin || EMOJILER.el_salla || '<a:wave_animated:1561682300050346015>';
                const hosgeldinMesaji = await message.reply({
                    content: `${hosgeldinIkon} Hoş geldin <@${authorId}>, AFK modundan çıktın! (${gecenSure} boyunca uzaktaydın)`
                }).catch(() => null);

                if (hosgeldinMesaji && typeof hosgeldinMesaji.delete === 'function') {
                    setTimeout(() => {
                        hosgeldinMesaji.delete().catch(() => null);
                    }, 3500).unref();
                }
            }
        }

        // 2. ETİKETLENEN AFK KULLANICILAR DENETİMİ
        // "birisi afk birini etiketleyince sebebiyle afk etiketi atsın bot mesaj 2 saniye sonra silinsin"
        const mentions = message.mentions?.users;
        if (mentions && mentions.size > 0) {
            const afkOlanlar = [];

            for (const [uId, u] of mentions) {
                if (u.bot || uId === authorId) continue;
                const afkBilgi = this.afkGetir(guildId, uId);
                if (afkBilgi) {
                    afkOlanlar.push({ user: u, bilgi: afkBilgi });
                }
            }

            if (afkOlanlar.length > 0) {
                const afkIkon = EMOJILER.afk || EMOJILER.uyku || EMOJILER.zil || '<:skull_skullcatsleepy:1562192466764103701>';
                const satirlar = afkOlanlar.map(({ user, bilgi }) => {
                    const zamanUnix = Math.floor(bilgi.tarih / 1000);
                    return `${afkIkon} <@${user.id}> kullanıcısı **${bilgi.sebep}** sebebiyle AFK! (<t:${zamanUnix}:R>)`;
                });

                const afkMesaj = await message.reply({
                    content: satirlar.join('\n'),
                    allowedMentions: { users: afkOlanlar.map(k => k.user.id) }
                }).catch(() => null);

                if (afkMesaj && typeof afkMesaj.delete === 'function') {
                    // Kullanıcı talebi doğrultusunda tam 2 saniye sonra silinir:
                    setTimeout(() => {
                        afkMesaj.delete().catch(() => null);
                    }, 2000).unref();
                }
                return true;
            }
        }

        return false;
    }
};

module.exports = AfkMotoru;
