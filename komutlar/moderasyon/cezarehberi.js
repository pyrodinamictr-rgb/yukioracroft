'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { rehberiKanalaGonder, CEZA_REHBERI_KANAL_ID } = require('../../sistemler/cezaRehberiMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('cezarehberi')
        .setDescription('Yukiora Güvenlik & Ceza Hukuku Rehberini bu kanala veya belirtilen kanala gönderir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(opt =>
            opt.setName('kanal')
                .setDescription('Rehberin gönderileceği metin kanalı (isteğe bağlı)')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        let hedefKanal = interaction.options?.getChannel?.('kanal');
        if (!hedefKanal) {
            const rawArgs = interaction.options?.args || [];
            if (rawArgs[0]) {
                const id = rawArgs[0].replace(/[<#>]/g, '');
                hedefKanal = interaction.guild?.channels?.cache?.get(id);
            }
        }

        if (!hedefKanal) {
            hedefKanal = interaction.guild?.channels?.cache?.get(CEZA_REHBERI_KANAL_ID) || interaction.channel;
        }

        if (!hedefKanal || !hedefKanal.isTextBased()) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir metin kanalı belirtiniz.`
            });
        }

        await rehberiKanalaGonder(hedefKanal);

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} Ceza Hukuku & Güvenlik Rehberi başarıyla <#${hedefKanal.id}> kanalına gönderildi!`
        });
    }
};
