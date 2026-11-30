'use strict';

const { SlashCommandBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { sikayetModaliniAc } = require('../../sistemler/sikayetSistemi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sikayet')
        .setDescription('Sunucu içi, yetkili veya üye şikayetinizi doğrudan üst yönetime iletir.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('kategori')
                .setDescription('Şikayet etmek istediğiniz kategori')
                .setRequired(false)
                .addChoices(
                    { name: 'Sunucu İçi Şikayet', value: 'sunucu_ici' },
                    { name: 'Yetkili Şikayet', value: 'yetkili_sikayet' },
                    { name: 'Üye Şikayet', value: 'uye_sikayet' }
                )
        ),

    async execute(interaction) {
        const kategori = interaction.options?.getString?.('kategori') || 'sunucu_ici';

        // Eğer doğrudan slash ile çağrıldıysa modal açabilir
        if (interaction.showModal) {
            return await sikayetModaliniAc(interaction, kategori);
        }

        // Prefix (.sikayet) çağrısıysa rehber ve buton sun
        const { olusturSikayetPaneli } = require('../../sistemler/sikayetSistemi.js');
        const panel = olusturSikayetPaneli();
        if (interaction.reply) {
            return await interaction.reply(panel);
        }
    }
};
