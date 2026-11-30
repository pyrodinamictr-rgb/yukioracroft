'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { olusturSikayetPaneli } = require('../../sistemler/sikayetSistemi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sikayetpaneli')
        .setDescription('Sunucu içi, yetkili ve üye şikayet panelini belirtilen kanala kurar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(opt =>
            opt.setName('kanal')
                .setDescription('Panelin gönderileceği metin kanalı (isteğe bağlı)')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        let hedefKanal = interaction.options?.getChannel?.('kanal');
        if (!hedefKanal) {
            const rawArgs = interaction.options?.args || [];
            if (rawArgs[0]) {
                const id = rawArgs[0].replace(/[<#>]/g, '');
                hedefKanal = interaction.guild?.channels?.cache?.get(id) ||
                             await interaction.guild?.channels?.fetch(id).catch(() => null);
            }
        }
        if (!hedefKanal) hedefKanal = interaction.channel;

        if (!hedefKanal || !hedefKanal.isTextBased()) {
            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir metin kanalı belirtin!`
            });
        }

        const panel = olusturSikayetPaneli();
        await hedefKanal.send(panel);

        return await yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} **Şikayet & Bildirim Paneli** başarıyla <#${hedefKanal.id}> kanalına gönderildi!`
        });
    }
};
