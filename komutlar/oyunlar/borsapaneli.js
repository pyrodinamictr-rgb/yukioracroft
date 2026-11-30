'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { borsaPiyasaEmbedi, borsaPiyasaButonlari } = require('../../sistemler/paneller/borsaPaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('borsapaneli')
        .setDescription('Canlı kripto para borsa terminalini ve alım-satım panelini açar.')
        .setDMPermission(false),

    async execute(interaction) {
        const embed = borsaPiyasaEmbedi();
        const butonlar = borsaPiyasaButonlari();

        return await interaction.reply({
            embeds: [embed],
            components: butonlar
        });
    }
};