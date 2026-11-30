'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { kumarLobiEmbedi, kumarLobiButonlari } = require('../../sistemler/paneller/kumarPaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kumarhane')
        .setDescription('İnteraktif kumarhane ve mini oyun lobisini açar.')
        .setDMPermission(false),

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;

        const embed = await kumarLobiEmbedi(guildId, user);
        const butonlar = kumarLobiButonlari();

        return await interaction.reply({
            embeds: [embed],
            components: butonlar
        });
    }
};