'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const { COLORS, getEmoji, getBtnEmoji } = require('../tasarim/designSystem.js');

/**
 * Yukiora Tech - Davet & Ödül Masası
 */

function davetPaneliEmbedi(guild) {
    return new EmbedBuilder()
        .setColor(COLORS.INFO)
        .setTitle(`${getEmoji('community.invite')} Davet & Ödül Masası`)
        .setDescription(
            `Sunucumuza yeni üyeler kazandırarak liderlik sıralamasına girebilir ve davet ödüllerini toplayabilirsiniz.\n\n` +
            `> ${getEmoji('achievement.crown')} **Liderlik Masası:** Sunucuyu en çok destekleyen ilk 10 üyeyi listeler.\n` +
            `> ${getEmoji('achievement.trophy')} **Ödüller:** Davet hedeflerini tamamladıkça özel roller ve ödüller açılır.\n` +
            `> ${getEmoji('security.shield')} **Güvenlik Filtresi:** 7 günden yeni açılmış hesaplar ve ayrılan üyeler net sayıya dahil edilmez.\n\n` +
            `*Aşağıdaki butonları kullanarak kendi davet durumunuzu inceleyebilirsiniz.*`
        )
        .setFooter({ text: 'Yukiora Tech • Davet Sistemi' })
        .setTimestamp();
}

function davetPaneliButonlari() {
    const b1 = new ButtonBuilder()
        .setCustomId('davet_btn_ozet')
        .setLabel('Benim Davetlerim')
        .setStyle(ButtonStyle.Primary);
    const e1 = getBtnEmoji('community.invite');
    if (e1) b1.setEmoji(e1);

    const b2 = new ButtonBuilder()
        .setCustomId('davet_btn_top')
        .setLabel('Top 10 Liderlik')
        .setStyle(ButtonStyle.Success);
    const e2 = getBtnEmoji('achievement.crown');
    if (e2) b2.setEmoji(e2);

    const b3 = new ButtonBuilder()
        .setCustomId('davet_btn_odul')
        .setLabel('Ödül Tablosu')
        .setStyle(ButtonStyle.Secondary);
    const e3 = getBtnEmoji('achievement.trophy');
    if (e3) b3.setEmoji(e3);

    return [new ActionRowBuilder().addComponents(b1, b2, b3)];
}

module.exports = {
    davetPaneliEmbedi,
    davetPaneliButonlari,

    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const guild = interaction.guild;
        const user = interaction.user;

        // 1. KİŞİSEL İSTATİSTİK
        if (customId === 'davet_btn_ozet') {
            const [rows] = await db.pool.query(
                'SELECT toplam, duzenli, sahte, ayrilan FROM sunucu_davetler WHERE guild_id = ? AND user_id = ?',
                [guild.id, user.id]
            );

            const veri = rows[0] || { toplam: 0, duzenli: 0, sahte: 0, ayrilan: 0 };
            const net = Math.max(0, (veri.duzenli || 0) - (veri.sahte || 0));

            const ozetEmbed = new EmbedBuilder()
                .setColor(COLORS.SUCCESS)
                .setTitle(`${getEmoji('community.invite')} ${user.username} — Davet Özeti`)
                .setDescription(
                    `Davet ettiğiniz üyeler ve sunucudaki güncel durumları:\n\n` +
                    `> ${getEmoji('achievement.gem')} **Net Geçerli Davet:** **${net}** Üye\n\n` +
                    `${getEmoji('community.welcome')} **Toplam Katılım:** \`${veri.toplam || 0}\`\n` +
                    `${getEmoji('status.success')} **Sunucuda Aktif:** \`${veri.duzenli || 0}\`\n` +
                    `${getEmoji('community.goodbye')} **Sunucudan Ayrılan:** \`${veri.ayrilan || 0}\`\n` +
                    `${getEmoji('status.warning')} **Sahte Hesap (<7 Gün):** \`${veri.sahte || 0}\``
                )
                .setFooter({ text: 'Yukiora Tech • Davet İstatistikleri' })
                .setTimestamp();

            return await interaction.reply({ embeds: [ozetEmbed], flags: 64 });
        }

        // 2. TOP 10 SIRALAMASI
        if (customId === 'davet_btn_top') {
            const [rows] = await db.pool.query(
                'SELECT user_id, (duzenli - sahte) AS net_davet, toplam, ayrilan FROM sunucu_davetler WHERE guild_id = ? ORDER BY net_davet DESC LIMIT 10',
                [guild.id]
            );

            if (!rows || rows.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Henüz kimse davet kasmamış, ilk sen başla bence!`,
                    flags: 64
                });
            }

            const liste = rows.map((r, i) => {
                const sira = i === 0 ? (EMOJILER.tac1 || EMOJILER.saritac || '**#1**') : i === 1 ? (EMOJILER.tac2 || '**#2**') : i === 2 ? (EMOJILER.tac3 || '**#3**') : `**#${i + 1}**`;
                return `${sira} <@${r.user_id}> — **${Math.max(0, r.net_davet)}** Net Davet (Toplam: \`${r.toplam}\`)`;
            }).join('\n');

            const topEmbed = new EmbedBuilder()
                .setColor('#f1c40f')
                .setTitle(`${EMOJILER.saritac || ''} Davet Şampiyonları (Top 10)`)
                .setDescription(liste)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [topEmbed], flags: 64 });
        }

        // 3. DAVET ÖDÜLLERİ TABLOSU
        if (customId === 'davet_btn_odul') {
            const odulEmbed = new EmbedBuilder()
                .setColor('#e67e22')
                .setTitle(`${EMOJILER.kupa_altin || ''} Davet Ödülleri`)
                .setDescription(
                    `Sunucuya kazandırdığın her aktif kişiyle seviye atlarsın:\n\n` +
                    `> ${EMOJILER.tac3 || '[3]'} **3 Davet:** \`500 USDT\` + Aktif Üye Rozeti\n` +
                    `> ${EMOJILER.tac2 || '[2]'} **5 Davet:** \`1.500 USDT\` + Özel Sohbet Rengi\n` +
                    `> ${EMOJILER.tac1 || '[1]'} **10 Davet:** \`5.000 USDT\` + VIP Rolü & Özel Odaya Giriş\n` +
                    `> ${EMOJILER.saritac || EMOJILER.tac_teal || '[VIP]'} **25 Davet:** \`20.000 USDT\` + Kendi Özel Rolünü Açma Hakkı!\n\n` +
                    `*Hedefe ulaştığında yetkililere seslen, ödülünü hemen teslim etsinler.*`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [odulEmbed], flags: 64 });
        }
    }
};