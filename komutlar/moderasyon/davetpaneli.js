'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { davetPaneliEmbedi, davetPaneliButonlari } = require('../../sistemler/paneller/davetPaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('davetpaneli')
        .setDescription('İnteraktif davet merkezi ve liderlik tablosunu açar.')
        .setDMPermission(false),

    async execute(interaction) {
        const guild = interaction.guild;
        const embed = davetPaneliEmbedi(guild);
        const butonlar = davetPaneliButonlari();

        return await interaction.reply({
            embeds: [embed],
            components: butonlar
        });
    }
};