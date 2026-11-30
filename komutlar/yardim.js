'use strict';

const { SlashCommandBuilder } = require('discord.js');
const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { yardimSayfasiOlustur } = require('../sistemler/yardimPaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yardim')
        .setDescription('Yukiora yardım menüsünü ve komut rehberini görüntüler.')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const panel = yardimSayfasiOlustur('ana', interaction);
        return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
    }
};
