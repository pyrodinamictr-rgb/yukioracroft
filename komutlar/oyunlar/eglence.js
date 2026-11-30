'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { birlesikEglenceRehberiEmbedi, birlesikEglenceRehberiButonlari } = require('../../sistemler/paneller/eglencePaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('eglence')
        .setDescription('Birleşik Eğlence & Macera Rehberini (.soygun, .maden, .balik, .sat, .kumarhane) açar.')
        .setDMPermission(false),

    async execute(interaction) {
        const guild = interaction.guild;
        const embed = birlesikEglenceRehberiEmbedi(guild);
        const components = birlesikEglenceRehberiButonlari();

        return await interaction.reply({
            embeds: [embed],
            components: components
        });
    }
};
