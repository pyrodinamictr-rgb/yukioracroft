'use strict';

const { EMOJILER } = require('../emojiler.js');

module.exports = {
    id: 'sayi_sayma',
    name: 'Sayı Sayma Oyunu Motoru',
    version: '1.0.0',
    priority: 40,
    enabled: true,

    events: {
        async messageCreate(message, core) {
            if (message.author.bot || !message.guild) return;

            const ayarlar = await core.getGuildSettings(message.guild.id);
            if (!ayarlar?.sayiSayma?.aktif || ayarlar.sayiSayma.kanalId !== message.channel.id) return;

            const sayiMetni = message.content.trim();
            const sayi = /^\d+$/.test(sayiMetni) ? Number(sayiMetni) : Number.NaN;
            const userId = message.author.id;
            const guildId = message.guild.id;

            try {
                const sonuc = await core.db.withTransaction(connection =>
                    core.db.ayarlariConnectionIleGuncelle(connection, guildId, async guncelAyarlar => {
                        const sayiAyarlari = guncelAyarlar.sayiSayma;
                        if (!sayiAyarlari?.aktif || sayiAyarlari.kanalId !== message.channel.id) {
                            return { durum: 'devre_disi' };
                        }
                        if (!Number.isSafeInteger(sayi)) return { durum: 'gecersiz' };

                        const mevcutSayi = Number(sayiAyarlari.gecerliSayi || 0);
                        const beklenenSayi = mevcutSayi + 1;
                        if (sayi !== beklenenSayi) return { durum: 'yanlis', beklenenSayi };
                        if (sayiAyarlari.sonYazan === userId) return { durum: 'ardisik' };

                        sayiAyarlari.gecerliSayi = sayi;
                        sayiAyarlari.sonYazan = userId;

                        let odul = 0;
                        if (sayi % 100 === 0 && guncelAyarlar.ekonomi?.aktif !== false) {
                            const ayarOdulu = Number(sayiAyarlari.odulMiktari || 0);
                            odul = Number.isSafeInteger(ayarOdulu) && ayarOdulu > 0 ? ayarOdulu : 0;
                            if (odul > 0) {
                                await connection.execute(
                                    'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                                    [guildId, userId]
                                );
                                await core.db.bakiyeEkle(connection, guildId, userId, odul);
                            }
                        }

                        return { durum: 'basarili', odul };
                    })
                );

                if (sonuc.durum === 'devre_disi') return;
                if (sonuc.durum === 'gecersiz') {
                    await message.delete().catch(() => null);
                    return;
                }
                if (sonuc.durum === 'yanlis') {
                    await message.delete().catch(() => null);
                    const uyari = await message.channel.send(`${EMOJILER.ret} ${message.author}, yanlış sayı! Sıradaki sayı **${sonuc.beklenenSayi}** olmalı.`).catch(() => null);
                    if (uyari) setTimeout(() => uyari.delete().catch(() => null), 3500);
                    return;
                }
                if (sonuc.durum === 'ardisik') {
                    await message.delete().catch(() => null);
                    const uyari = await message.channel.send(`${EMOJILER.uyari} ${message.author}, art arda iki kere sayı yazamazsın! Lütfen başkasının yazmasını bekle.`).catch(() => null);
                    if (uyari) setTimeout(() => uyari.delete().catch(() => null), 3500);
                    return;
                }

                if (EMOJILER.onay?.id) await message.react(EMOJILER.onay.id).catch(() => null);

                if (sayi % 100 === 0) {
                    await message.pin().catch(() => null);
                    const odulMetni = sonuc.odul > 0 ? ` Ödül olarak hesabına **${EMOJILER.altin} ${sonuc.odul}** yatırıldı!` : '';
                    const tebrik = await message.channel.send(`${EMOJILER.parilti} **TEBRİKLER!** ${message.author}\n**${sayi}** sayısına ulaştık!${odulMetni}`).catch(() => null);
                    if (tebrik) setTimeout(() => tebrik.delete().catch(() => null), 3500);
                }
            } catch (error) {
                console.error('[sayiSayma.module] Hata:', error.message);
            }
        }
    }
};
