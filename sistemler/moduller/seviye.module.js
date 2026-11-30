'use strict';

const { xpMiktariniHesapla, zorluguNormallestir } = require('../seviyeIlerlemesi.js');
const { chatXpVeDbOdulleriniIsle, rolOdulleriniIsle, seviyeSonucunuYayinla, ozelKanalMi } = require('../seviyeMotoru.js');

const xpBeklemeHafizasi = new Map(); // guildId:userId -> sonXpZamani
const gunlukXpHafizasi = new Map(); // guildId:userId -> { gun, toplamXp }

// Bellek sızıntısı önleme: Bayat XP bekleme ve günlük hafıza kayıtlarını temizle
setInterval(() => {
    const suAn = Date.now();
    const bugun = new Date().toDateString();
    for (const [key, val] of xpBeklemeHafizasi.entries()) {
        if (suAn - val > 2 * 60 * 60 * 1000) {
            xpBeklemeHafizasi.delete(key);
        }
    }
    for (const [key, val] of gunlukXpHafizasi.entries()) {
        if (val && val.gun !== bugun) {
            gunlukXpHafizasi.delete(key);
        }
    }
}, 30 * 60 * 1000).unref();

module.exports = {
    id: 'seviye',
    name: 'Seviye ve XP İlerleme Motoru',
    version: '1.5.0',
    priority: 30,
    enabled: true,

    events: {
        async messageCreate(message, core) {
            if (message.author.bot || !message.guild) return;

            const ayarlar = await core.getGuildSettings(message.guild.id);
            if (ayarlar?.seviye?.aktif === false || ayarlar?.seviye_sistemi?.aktif === false) return;

            // ÖZEL KANAL KONTROLÜ: Özel odalarda, ticketlarda ve gizli kanallarda XP kazanımı ve seviye atlama engellenir
            if (ozelKanalMi(message.channel, ayarlar)) return;

            const userId = message.author.id;
            const guildId = message.guild.id;
            const anahtar = `${guildId}:${userId}`;
            const suAn = Date.now();
            const sonZaman = xpBeklemeHafizasi.get(anahtar) || 0;

            // Yapılandırılabilir Cooldown Süresi (Saniye)
            const cooldownMs = Math.max(5, Number(ayarlar.seviye?.chatCooldown) || 60) * 1000;
            if (suAn - sonZaman < cooldownMs) return;

            // Günlük XP Limiti Kontrolü
            const gunlukLimit = Math.max(0, Number(ayarlar.seviye?.chatGunlukLimit) || 0);
            if (gunlukLimit > 0) {
                const bugun = new Date().toDateString();
                const gunlukVeri = gunlukXpHafizasi.get(anahtar) || { gun: bugun, toplamXp: 0 };
                if (gunlukVeri.gun !== bugun) {
                    gunlukVeri.gun = bugun;
                    gunlukVeri.toplamXp = 0;
                }
                if (gunlukVeri.toplamXp >= gunlukLimit) {
                    return; // Günlük limit dolmuş
                }
            }

            xpBeklemeHafizasi.set(anahtar, suAn);

            const minXp = Math.max(1, Number(ayarlar.seviye?.chatMinXp) || 15);
            const maxXp = Math.max(minXp, Number(ayarlar.seviye?.chatMaxXp) || 25);
            const hamXP = Math.floor(Math.random() * (maxXp - minXp + 1)) + minXp;
            const kazanilanXP = xpMiktariniHesapla(hamXP, zorluguNormallestir(ayarlar.seviye));

            if (gunlukLimit > 0) {
                const bugun = new Date().toDateString();
                const gunlukVeri = gunlukXpHafizasi.get(anahtar) || { gun: bugun, toplamXp: 0 };
                gunlukVeri.toplamXp += kazanilanXP;
                gunlukXpHafizasi.set(anahtar, gunlukVeri);
            }

            const ekonomiAktif = ayarlar?.ekonomi?.aktif !== false;

            try {
                const sonuc = await chatXpVeDbOdulleriniIsle(guildId, userId, kazanilanXP, ayarlar.seviye, ekonomiAktif);
                if (sonuc && sonuc.chatLevelAtladi) {
                    const uye = await rolOdulleriniIsle(message.guild, userId, ayarlar, sonuc);
                    await seviyeSonucunuYayinla(message, core.client, ayarlar, sonuc, uye || message.member, 'chat');
                }
            } catch (error) {
                console.error('[seviye.module] Chat XP işleme hatası:', error.message);
            }
        }
    }
};
