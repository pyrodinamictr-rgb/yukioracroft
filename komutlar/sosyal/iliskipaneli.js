'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { iliskiDashboardEmbedi, iliskiDashboardButonlari } = require('../../sistemler/paneller/iliskiPaneli.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('iliskipaneli')
        .setDescription('İnteraktif aile ve ilişki kontrol masasını açar.')
        .setDMPermission(false),

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;

        const sonuc = await iliskiDashboardEmbedi(guildId, user);
        if (!sonuc.evliMi) {
            return await interaction.reply({
                embeds: [sonuc.embed]
            });
        }

        const butonlar = iliskiDashboardButonlari(sonuc.evlilik.partner_id);
        return await interaction.reply({
            embeds: [sonuc.embed],
            components: butonlar
        });
    }
};