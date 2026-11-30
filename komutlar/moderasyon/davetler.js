'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('davetler')
        .setDescription('Kullanıcının sunucu davet istatistiklerini görüntüler.')
        .setDMPermission(false)
        .addUserOption(opt =>
            opt.setName('kisi')
                .setDescription('Davet istatistiğine bakılacak kullanıcı')
                .setRequired(false)
        ),

    async execute(interaction) {
        const hedef = interaction.options?.getUser?.('kisi') || interaction.user;
        const guild = interaction.guild;

        if (hedef.bot) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Botların davet istatistiği tutulmaz!`
            });
        }

        const [rows] = await db.pool.query(
            'SELECT toplam, duzenli, sahte, ayrilan FROM sunucu_davetler WHERE guild_id = ? AND user_id = ?',
            [guild.id, hedef.id]
        );

        const veri = rows[0] || { toplam: 0, duzenli: 0, sahte: 0, ayrilan: 0 };
        const toplam = Number(veri.toplam) || 0;
        const duzenli = Number(veri.duzenli) || 0;
        const sahte = Number(veri.sahte) || 0;
        const ayrilan = Number(veri.ayrilan) || 0;
        const netDavet = Math.max(0, duzenli - sahte);

        const embed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`${EMOJILER.parilti || EMOJILER.elmas} ${hedef.username} Davet İstatistikleri`)
            .setThumbnail(hedef.displayAvatarURL({ extension: 'png', size: 256 }))
            .setDescription(
                `### ${EMOJILER.grafik_up || EMOJILER.elmas} SUNUCUYA KAZANDIRILAN ÜYELER\n\n` +
                `> ${EMOJILER.elmas} **Net Başarılı Davet:** **${netDavet}** Üye\n\n` +
                `**Ayrıntılı İstatistik Dökümü:**\n` +
                `* ${EMOJILER.giris || EMOJILER.sol_ok} **Toplam Giriş:** \`${toplam}\`\n` +
                `* ${EMOJILER.onay} **Aktif & Düzenli:** \`${duzenli}\`\n` +
                `* ${EMOJILER.cikis || EMOJILER.sag_ok} **Sunucudan Ayrılan:** \`${ayrilan}\`\n` +
                `* ${EMOJILER.uyari} **Sahte / Şüpheli Hesap:** \`${sahte}\` *(<7 günlük hesaplar)*\n\n` +
                `*Sunucumuza yeni üyeler davet ederek destek olduğunuz için teşekkürler!* ${EMOJILER.parilti || EMOJILER.elmas}`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({
            embeds: [embed]
        });
    }
};