'use strict';

const { EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { getGif } = require('../../sistemler/visualMediaEngine.js');
const { butonSatiriOlustur } = require('../../sistemler/sosyalEtkilesimMotoru.js');

module.exports = {
    name: 'tokat',
    aliases: ['slap', 'vur'],
    category: 'sosyal',
    description: 'Eşinize veya bir arkadaşınıza şakacı bir tokat atar.',
    usage: 'tokat [@üye]',

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;
        let hedef = interaction.options?.getUser?.('kisi');

        const [evliRows] = await db.pool.query(
            'SELECT partner_id FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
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
                    content: `${EMOJILER.ret} Lütfen kimi tokatlamak istediğinizi etiketleyin!\n> **Örnek:** \`${interaction.usedPrefix || '.'}tokat @kullanıcı\``
                });
            }
        }

        if (hedef.id === user.id) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Kendini tokatlamak yerine biraz su içip sakinleşmeyi dene! 😅`
            });
        }

        const gif = await getGif('slap');
        const slapEmoji = EMOJILER.sosyal_tokat || EMOJILER.yargi || EMOJILER.bomba || '💥';
        const embed = new EmbedBuilder()
            .setColor('#ee5253')
            .setTitle(`${slapEmoji} ŞAKACI BİR TOKAT!`)
            .setDescription(`${slapEmoji} <@${user.id}>, <@${hedef.id}> kişisine şakacı bir tokat attı!`)
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Etkileşim' })
            .setTimestamp();

        const row = butonSatiriOlustur({ name: 'tokat', gifKategori: 'slap' }, user, hedef);
        return await interaction.reply({
            content: `${slapEmoji} <@${hedef.id}>, <@${user.id}> sana şakacı bir tokat yapıştırdı!`,
            embeds: [embed],
            components: [row]
        });
    }
};
