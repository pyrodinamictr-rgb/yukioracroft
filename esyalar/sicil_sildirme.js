const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { logGonder } = require('../sistemler/logMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

function guvenliYanit(interaction, payload) {
    return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, payload).catch(error => {
        console.error('[Sicil Sildirme Eşyası] Commit sonrası yanıt gönderilemedi:', error);
    });
}

module.exports = {
    id: 'sicil_sildirme',
    isim: 'Sicil Temizleme Belgesi',
    aciklama: 'Kullanıcının sunucudaki ceza geçmişinden belirlediğiniz sayıda kaydı siler.',
    ayarlarGUI: [
        { id: 'silinecek_sayi', isim: 'Silinecek Sicil Sayısı (0 = Tümü)', tip: 'text', placeholder: 'Örn: 1 veya 0' }
    ],

    async execute(interaction, envanterAyarlari, esyaId, baglam = {}) {
        if (!baglam.connection) {
            const sonuc = await db.withTransaction(connection => this.execute(
                interaction, envanterAyarlari, esyaId, { ...baglam, connection }
            ));
            if (sonuc?.transactionSonrasi) await sonuc.transactionSonrasi();
            return sonuc;
        }

        const connection = baglam.connection;
        const guildId = interaction.guild.id;
        const userId = interaction.user.id;
        const [marketVerisi] = await connection.execute(
            'SELECT ayarlar FROM market_esyalari WHERE guild_id = ? AND esya_id = ? FOR UPDATE',
            [guildId, esyaId]
        );

        if (marketVerisi.length === 0) {
            await connection.execute(
                'DELETE FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND esya_id = ?',
                [guildId, userId, esyaId]
            );
            return {
                basarili: false,
                envanteriIsledi: true,
                transactionSonrasi: () => guvenliYanit(interaction, {
                    content: `${EMOJILER.cop} Bu Sicil Belgesi marketten kaldırıldığı için çantandan temizlendi.`, flags: 64
                })
            };
        }

        let guncelAyarlar = marketVerisi[0].ayarlar && typeof marketVerisi[0].ayarlar === 'object'
            ? marketVerisi[0].ayarlar
            : envanterAyarlari;
        if (typeof marketVerisi[0].ayarlar === 'string') {
            try {
                guncelAyarlar = JSON.parse(marketVerisi[0].ayarlar);
            } catch {
                return {
                    basarili: false,
                    transactionSonrasi: () => guvenliYanit(interaction, {
                        content: `${EMOJILER.ret} Bu eşyanın ayarları bozuk. Eşyan envanterinden düşürülmedi.`, flags: 64
                    })
                };
            }
        }

        const silinecekSayi = Number.parseInt(guncelAyarlar.silinecek_sayi, 10);
        if (!Number.isSafeInteger(silinecekSayi) || silinecekSayi < 0) {
            return {
                basarili: false,
                transactionSonrasi: () => guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Bu eşyanın silme miktarı geçersiz. Eşyan envanterinden düşürülmedi.`, flags: 64
                })
            };
        }

        const [mevcutDbKayitlari] = await connection.execute(
            'SELECT id FROM kullanici_sicil WHERE guild_id = ? AND user_id = ? ORDER BY tarih DESC, id DESC',
            [guildId, userId]
        );
        if (mevcutDbKayitlari.length > 0) {
            if (silinecekSayi === 0 || silinecekSayi >= mevcutDbKayitlari.length) {
                await connection.execute(
                    'DELETE FROM kullanici_sicil WHERE guild_id = ? AND user_id = ?',
                    [guildId, userId]
                );
            } else {
                const silinecekIds = mevcutDbKayitlari.slice(0, silinecekSayi).map(r => r.id);
                const placeholders = silinecekIds.map(() => '?').join(',');
                await connection.execute(
                    `DELETE FROM kullanici_sicil WHERE id IN (${placeholders})`,
                    silinecekIds
                );
            }
        }

        const sonuc = await db.ayarlariConnectionIleGuncelle(connection, guildId, ayarlar => {
            ayarlar.sicil ??= {};
            const kullaniciSicil = db.sicilKaydiniNormalizeEt(ayarlar.sicil[userId]);
            const mevcutSicilSayisi = kullaniciSicil.gecmis.length;
            if (mevcutSicilSayisi === 0) return { durum: 'sicil_yok' };

            let logMesaji;
            let islemTuru;
            if (silinecekSayi === 0 || silinecekSayi >= mevcutSicilSayisi) {
                delete ayarlar.sicil[userId];
                islemTuru = 'Tümü Silindi';
                logMesaji = `${EMOJILER.parilti} Sicil temizleme belgesini kullandın; tüm ceza geçmişin silindi.`;
            } else {
                kullaniciSicil.gecmis.splice(-silinecekSayi);
                ayarlar.sicil[userId] = kullaniciSicil;
                islemTuru = `${silinecekSayi} Adet Silindi`;
                logMesaji = `${EMOJILER.onay} Son **${silinecekSayi}** sicil kaydın silindi. Kalan kayıt: **${mevcutSicilSayisi - silinecekSayi}**.`;
            }
            return { durum: 'basarili', ayarlar, logMesaji, islemTuru, mevcutSicilSayisi };
        });

        if (sonuc.durum === 'sicil_yok') {
            return {
                basarili: false,
                transactionSonrasi: () => guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Sicilin zaten temiz; eşyan envanterinde bırakıldı.`, flags: 64
                })
            };
        }

        const transactionSonrasi = async () => {
            await guvenliYanit(interaction, { content: sonuc.logMesaji, flags: 64 });
            const logEmbed = new EmbedBuilder()
                .setColor('#f1c40f')
                .setTitle(`${EMOJILER.kalkan} Market Eşyasıyla Sicil Temizlendi`)
                .setDescription(`<@${userId}> bir **${guncelAyarlar.isim || 'Sicil Temizleme Belgesi'}** kullanarak sicilini temizledi.`)
                .addFields(
                    { name: 'Kullanıcı', value: `<@${userId}>`, inline: true },
                    { name: 'İşlem', value: sonuc.islemTuru, inline: true },
                    { name: 'Eski Kayıt Sayısı', value: String(sonuc.mevcutSicilSayisi), inline: true }
                );
            const avatar = interaction.user?.displayAvatarURL?.({ extension: 'png', size: 256 });
            if (avatar) logEmbed.setThumbnail(avatar);
            logEmbed.setFooter({ text: 'Yukiora Tech' });
            logEmbed.setTimestamp();
            await logGonder(interaction.guild, sonuc.ayarlar, 'moderasyon', 'jail', {
                embeds: [logEmbed], allowedMentions: { parse: [] }
            }).catch(error => console.error('[Sicil Sildirme Eşyası] Log gönderilemedi:', error));
        };
        return { basarili: true, transactionSonrasi };
    }
};
