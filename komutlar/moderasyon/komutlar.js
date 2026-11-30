'use strict';

const { SlashCommandBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { komutlarPaneliOlustur } = require('../../sistemler/paneller/komutlarPaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('komutlar')
        .setDescription('Bottaki tüm komutları kategori kategori ayıran interaktif komut paneli.')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const panel = komutlarPaneliOlustur('ozet', 1, interaction?.client || null, interaction?.usedPrefix || '.');
        return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
    }
};
