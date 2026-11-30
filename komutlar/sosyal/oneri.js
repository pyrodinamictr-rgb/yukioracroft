'use strict';

const { SlashCommandBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const db = require('../../sistemler/veritabani.js');
const {
    oneriEmbediOlustur,
    oneriBilesenleriOlustur,
    oneriLogKanaliGetir,
    VARSAYILAN_ONERI_KANAL_ID
} = require('../../sistemler/oneriSistemi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('oneri')
        .setDescription('Sunucumuza yeni bir fikir veya öneri iletir.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('fikir')
                .setDescription('İletmek istediğiniz öneri metni')
                .setRequired(true)
                .setMinLength(10)
                .setMaxLength(1000)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const user = interaction.user;

        if (!guild) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komut yalnızca sunucu içerisinde kullanılabilir!`
            });
        }

        const rawArgs = interaction.options?.args || [];
        let fikir = interaction.options?.getString?.('fikir');
        if (!fikir && rawArgs.length > 0) {
            fikir = rawArgs.join(' ').trim();
        }

        if (!fikir || fikir.trim().length < 5) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen bir öneri metni belirtiniz.\n**Örnek:** \`.oneri Sanat ve çizim odası açılmasını rica ediyorum.\`\nAyrıca <#${VARSAYILAN_ONERI_KANAL_ID}> kanalındaki etkileşimli formu da kullanabilirsiniz.`
            });
        }

        try {
            const baslik = fikir.length > 60 ? fikir.slice(0, 57) + '...' : fikir;
            const [res] = await db.pool.execute(
                `INSERT INTO oneriler 
                (guild_id, user_id, kullanici_adi, kategori, baslik, icerik, durum, evet_oylar, hayir_oylar, oy_kullanicilari) 
                VALUES (?, ?, ?, 'Genel', ?, ?, 'beklemede', 0, 0, '{}')`,
                [guild.id, user.id, user.tag || user.username, baslik, fikir]
            );

            const oneriId = res.insertId;
            const logKanali = await oneriLogKanaliGetir(guild);

            if (logKanali) {
                const oneriVerisi = {
                    id: oneriId,
                    guild_id: guild.id,
                    user_id: user.id,
                    kullanici_adi: user.tag || user.username,
                    avatarURL: user.displayAvatarURL(),
                    kategori: 'Genel',
                    baslik,
                    icerik: fikir,
                    durum: 'beklemede',
                    evet_oylar: 0,
                    hayir_oylar: 0,
                    olusturma_tarihi: new Date()
                };

                const embed = oneriEmbediOlustur(oneriVerisi);
                const components = oneriBilesenleriOlustur(oneriVerisi);

                const logMesaji = await logKanali.send({
                    embeds: [embed],
                    components
                });

                await db.pool.execute(
                    'UPDATE oneriler SET mesaj_id = ? WHERE id = ?',
                    [logMesaji.id, oneriId]
                );

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} **Öneriniz Başarıyla İletildi!**\nFikriniz sistemimize kaydedildi ve <#${logKanali.id}> kanalında oylamaya açıldı (No: \`#${oneriId}\`). Teşekkür ederiz!`
                });
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Öneriniz veritabanına kaydedildi (No: \`#${oneriId}\`).`
            });
        } catch (err) {
            console.error('[HATA - komutlar/sosyal/oneri.js]', err);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Öneriniz iletilirken bir hata oluştu: ${err.message}`
            });
        }
    }
};
