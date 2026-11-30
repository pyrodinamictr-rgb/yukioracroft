'use strict';

const { EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { getGif } = require('../../sistemler/visualMediaEngine.js');
const { butonSatiriOlustur } = require('../../sistemler/sosyalEtkilesimMotoru.js');

module.exports = {
    name: 'dans',
    aliases: ['dance'],
    category: 'sosyal',
    description: 'Tek başınıza veya etiketlediğiniz kişiyle dans eder.',
    usage: 'dans [@üye]',

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;
        let hedef = interaction.options?.getUser?.('kisi');

        if (!hedef) {
            const [evliRows] = await db.pool.query(
                'SELECT partner_id FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                [guildId, user.id]
            );
            if (evliRows && evliRows.length > 0 && evliRows[0].partner_id) {
                try {
                    hedef = await interaction.client.users.fetch(evliRows[0].partner_id);
                } catch {
                    hedef = { id: evliRows[0].partner_id, username: 'Eşiniz' };
                }
            }
        }

        const gif = await getGif('dance');
        const danceEmoji = EMOJILER.sosyal_dans || EMOJILER.dans || '💃';
        const embed = new EmbedBuilder()
            .setColor('#e056fd')
            .setTitle(`${danceEmoji} NEŞELİ DANS!`)
            .setDescription(
                hedef && hedef.id !== user.id
                    ? `${danceEmoji} <@${user.id}>, <@${hedef.id}> ile birlikte müziğin ritmine kapılıp harika bir dans gösterisi sergiledi! ${EMOJILER.sosyal_kalp || EMOJILER.kalp_pembe || '💖'}`
                    : `${danceEmoji} <@${user.id}> müziğin ritmine kapılıp pistin tozunu attırıyor! ${EMOJILER.ozel || '✨'}`
            )
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Etkileşim' })
            .setTimestamp();

        const row = butonSatiriOlustur({ name: 'dans', gifKategori: 'dance' }, user, hedef);
        return await interaction.reply({
            ...(hedef && hedef.id !== user.id ? { content: `${danceEmoji} <@${hedef.id}>, <@${user.id}> seni dansa kaldırdı!` } : {}),
            embeds: [embed],
            components: [row]
        });
    }
};
