'use strict';

const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder } = require('discord.js');
const { EMOJILER } = require('../sistemler/emojiler.js');
const { profilKartiMesajiOlustur } = require('../sistemler/profilKartMotoru.js');

module.exports = {
    aliases: ['profile', 'p', 'hesap'],
    category: 'profil',
    usage: 'profil [@üye]',
    data: new SlashCommandBuilder()
        .setName('profil')
        .setDescription('Özel profil kartınızı, istatistiklerinizi ve kart temanızı görüntüler.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kisi')
                .setDescription('Başkasının profil kartına bakmak için seçin.')
                .setRequired(false)
        ),

    async execute(interaction) {
        const hedef = interaction.options?.getUser?.('kisi') || interaction.user;

        if (hedef.bot) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Botların profili olmaz!`,
                flags: 64
            });
        }

        await yanitSozlesmesi.ackDogrula(interaction);
        const payload = await profilKartiMesajiOlustur(
            interaction.guild,
            interaction.client.user,
            hedef,
            interaction.user.id
        );
        await yanitSozlesmesi.yanitiDuzenle(interaction, payload);
    }
};
