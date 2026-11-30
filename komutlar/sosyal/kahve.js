'use strict';

const { EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { getGif } = require('../../sistemler/visualMediaEngine.js');

module.exports = {
    name: 'kahve',
    aliases: ['coffee', 'cay', 'çay'],
    category: 'sosyal',
    description: 'Eşinize veya bir arkadaşınıza sıcacık bir kahve ikram edin.',
    usage: 'kahve [@üye]',

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;
        const prefix = interaction.usedPrefix || '.';
        let hedef = interaction.options?.getUser?.('kisi');

        const [evliRows] = await db.pool.query(
            'SELECT partner_id, yuzuk, evlilik_tarihi, COALESCE(ortak_kasa, 0) AS ortak_kasa, COALESCE(sevgi_puani, 100) AS sevgi_puani, son_sarilma FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
            [guildId, user.id]
        );

        const evliMi = evliRows && evliRows.length > 0;
        const partnerId = evliMi ? evliRows[0].partner_id : null;

        if (!hedef) {
            if (evliMi) {
                try {
                    hedef = await interaction.client.users.fetch(partnerId);
                } catch {
                    hedef = { id: partnerId, username: 'Eşiniz' };
                }
            } else {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Lütfen kime kahve ikram etmek istediğinizi etiketleyin!\n> **Örnek:** \`${prefix}kahve @kullanıcı\``
                });
            }
        }

        if (hedef.id === user.id) {
            return await interaction.reply({
                content: `☕ Kendi kendine kahve ısmarlamak da bir yaşam tarzıdır, afiyet olsun!`
            });
        }

        const gif = await getGif('coffee');
        const embed = new EmbedBuilder()
            .setColor('#c8d6e5')
            .setTitle(`☕ SICACIK KAHVE İKRAMI!`)
            .setDescription(`<@${user.id}>, <@${hedef.id}> için dumanı tüten sıcacık bir kahve hazırladı ve keyifle sohbet ettiler! ${EMOJILER.kalp_pembe}`)
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Etkileşim' })
            .setTimestamp();

        return await interaction.reply({
            content: `☕ <@${hedef.id}>, <@${user.id}> sana sıcacık bir kahve ikram etti!`,
            embeds: [embed]
        });
    }
};
