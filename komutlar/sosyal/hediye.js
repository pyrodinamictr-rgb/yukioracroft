'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const {
    HEDIYE_KATALOGU,
    kalpBari,
    hediyeSatinAlVeGonder
} = require('../../sistemler/paneller/iliskiPaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('hediye')
        .setDescription('Eşinize romantik hediyeler gönderir ve sevgi derecenizi artırırsınız.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('hediye')
                .setDescription('Göndermek istediğiniz hediyenin adı veya kodu (boş bırakılırsa menü açılır)')
                .setRequired(false))
        .addUserOption(opt =>
            opt.setName('kullanici')
                .setDescription('Hediyeyi göndereceğiniz kişi (varsayılan eşiniz)')
                .setRequired(false)),

    async execute(interaction) {
        const guildId = interaction.guild?.id;
        const user = interaction.user;
        const rawArgs = interaction.options?.args || [];

        if (!guildId) return;

        // Kullanıcının evlilik kaydını sorgula
        const [evliRows] = await db.pool.query(
            'SELECT partner_id, yuzuk, evlilik_tarihi, COALESCE(ortak_kasa, 0) AS ortak_kasa, COALESCE(sevgi_puani, 100) AS sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
            [guildId, user.id]
        );

        if (!evliRows || evliRows.length === 0) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Romantik hediye gönderebilmek için evli olmalısınız! Kalbinizin sahibine evlilik teklifi etmek için: \`.evlen @kullanıcı\``
            });
        }

        const partnerId = evliRows[0].partner_id;

        // Argümandan hediye adını/kodunu çöz
        let arananHediye = (interaction.options?.getString?.('hediye') || rawArgs[0] || '').toLowerCase().trim();

        // Eğer ilk argüman mention ise (örn: .hediye @esim gul)
        if (arananHediye.startsWith('<@') || /^\d{17,20}$/.test(arananHediye)) {
            arananHediye = (rawArgs[1] || '').toLowerCase().trim();
        }

        // Kullanıcı doğrudan hediye adı/kodu girdiyse (örn: .hediye gul, .hediye cikolata, .hediye yildiz)
        if (arananHediye) {
            const eslesenHediye = HEDIYE_KATALOGU.find(h =>
                h.id.toLowerCase() === arananHediye ||
                h.kod.toLowerCase() === arananHediye ||
                h.isim.toLowerCase().includes(arananHediye)
            );

            if (!eslesenHediye) {
                const katalogListesi = HEDIYE_KATALOGU.map((h, i) => `\`${i + 1}.\` ${h.emoji} **${h.isim}** — \`${h.fiyat.toLocaleString('tr-TR')} USDT\` *(+${h.puan} Sevgi)*`).join('\n');
                return await interaction.reply({
                    content: `${EMOJILER.ret} Belirttiğiniz hediye kataloğumuzda bulunamadı! Mevcut hediye seçenekleri:\n\n${katalogListesi}\n\nKullanım: \`.hediye ${HEDIYE_KATALOGU[0].kod}\` veya \`.hediye\``
                });
            }

            const sonuc = await hediyeSatinAlVeGonder({
                guildId,
                senderUser: user,
                targetPartnerId: partnerId,
                hediyeId: eslesenHediye.id
            });

            if (!sonuc.success) {
                if (sonuc.reason === 'YETERSIZ_BAKIYE') {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Bu hediyeyi almak için cüzdanınızda yeterli bakiye bulunmuyor! (Gereken: \`${sonuc.fiyat.toLocaleString('tr-TR')} USDT\`, Cüzdanınız: \`${sonuc.bakiye.toLocaleString('tr-TR')} USDT\`)`
                    });
                }
                return await interaction.reply({
                    content: `${EMOJILER.ret} Hediye teslim edilemedi: ${sonuc.message || 'Hata'}`
                });
            }

            const h = sonuc.hediye;
            const hediyeEmbed = new EmbedBuilder()
                .setColor('#fd79a8')
                .setAuthor({
                    name: `${user.username} tarafından romantik bir jest!`,
                    iconURL: user.displayAvatarURL?.()
                })
                .setTitle(`${h.emoji} ${h.isim}`)
                .setDescription(
                    `${EMOJILER.kalp || '💖'} <@${user.id}>, eşi <@${partnerId}> için büyük bir aşkla **${h.isim}** hediye etti!\n\n` +
                    `> ${EMOJILER.cuzdan} **Hediye Bedeli:** \`${h.fiyat.toLocaleString('tr-TR')} USDT\`\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **Kazanılan Sevgi:** \`+${h.puan} Sevgi Puanı\`\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(sonuc.yeniPuan)}`
                )
                .setFooter({ text: 'Yukiora Tech • Romantik Hediye Kataloğu' })
                .setTimestamp();

            return await interaction.reply({
                content: `${h.emoji} <@${partnerId}>, eşin <@${user.id}> sana harika bir hediye gönderdi! ${EMOJILER.kalp_pembe}`,
                embeds: [hediyeEmbed]
            });
        }

        // Parametre verilmediyse interaktif açılır menü gönder
        const hediyeMenu = new StringSelectMenuBuilder()
            .setCustomId(`iliski_secim_hediye_${partnerId}`)
            .setPlaceholder('Eşine göndermek istediğin romantik hediyeyi seç...')
            .addOptions(
                HEDIYE_KATALOGU.map(h => ({
                    label: h.isim,
                    description: h.aciklama,
                    value: h.id,
                    emoji: btnEmoji(h.emoji)
                }))
            );

        const katalogEmbed = new EmbedBuilder()
            .setColor('#fd79a8')
            .setAuthor({
                name: `${user.username} • Romantik Hediye Masası`,
                iconURL: user.displayAvatarURL?.()
            })
            .setTitle(`${EMOJILER.hediye || EMOJILER.hediye_kutu} Zengin Romantik Hediye Kataloğu`)
            .setDescription(
                `Eşiniz <@${partnerId}>'a sevginizi hissettirecek ve sevgi puanınızı artıracak 10 özel hediye seçeneği:\n\n` +
                HEDIYE_KATALOGU.map((h, i) => `\`${i + 1}.\` ${h.emoji} **${h.isim}** — \`${h.fiyat.toLocaleString('tr-TR')} USDT\` *(+${h.puan} Sevgi Puanı)*`).join('\n') +
                `\n\n*Aşağıdaki açılır menüden dilediğiniz hediyeyi anında seçip gönderebilirsiniz!*`
            )
            .setFooter({ text: 'Yukiora Tech • Sevgi Puanı Maksimum 500 Puan Olabilir' })
            .setTimestamp();

        return await interaction.reply({
            embeds: [katalogEmbed],
            components: [new ActionRowBuilder().addComponents(hediyeMenu)]
        });
    }
};
