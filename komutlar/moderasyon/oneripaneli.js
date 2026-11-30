'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { olusturOneriPaneli, VARSAYILAN_ONERI_KANAL_ID } = require('../../sistemler/oneriSistemi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('oneripaneli')
        .setDescription('Öneri & İstek panelini bu kanala veya belirtilen kanala gönderir.')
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
                hedefKanal = interaction.guild?.channels?.cache?.get(id);
            }
        }

        if (!hedefKanal) {
            // Eğer kanal belirtilmemişse varsayılan öneri kanalına bak
            hedefKanal = interaction.guild?.channels?.cache?.get(VARSAYILAN_ONERI_KANAL_ID)
                || await interaction.guild?.channels?.fetch(VARSAYILAN_ONERI_KANAL_ID).catch(() => null)
                || interaction.channel;
        }

        if (!hedefKanal || !hedefKanal.isTextBased()) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir metin kanalı belirtin.`
            });
        }

        const panel = olusturOneriPaneli();
        await hedefKanal.send(panel);

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} Öneri & İstek paneli başarıyla <#${hedefKanal.id}> kanalına gönderildi!`
        });
    }
};
