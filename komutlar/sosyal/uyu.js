'use strict';

const { EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { getGif } = require('../../sistemler/visualMediaEngine.js');

module.exports = {
    name: 'uyu',
    aliases: ['uyku', 'sleep', 'sarilipuyu'],
    category: 'sosyal',
    description: 'Eşiniz veya bir arkadaşınızla sarılarak huzurlu bir uykuya dalın.',
    usage: 'uyu [@üye]',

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
                    content: `${EMOJILER.ret} Lütfen kiminle sarılıp uyumak istediğinizi etiketleyin!\n> **Örnek:** \`${prefix}uyu @kullanıcı\``
                });
            }
        }

        const gif = await getGif('sleep');
        const embed = new EmbedBuilder()
            .setColor('#54a0ff')
            .setTitle(`💤 TATLI RÜYALAR & HUZURLU UYKU!`)
            .setDescription(`<@${user.id}> ve <@${hedef.id}> sıcacık battaniyenin altında sarılarak mışıl mışıl uykuya daldı... ${EMOJILER.kalp_pembe}`)
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Etkileşim' })
            .setTimestamp();

        return await interaction.reply({
            content: `💤 <@${hedef.id}>, <@${user.id}> sana sarılarak uykuya daldı!`,
            embeds: [embed]
        });
    }
};
