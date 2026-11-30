'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const boosterRenkMotoru = require('../../sistemler/boosterRenkMotoru.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { yoneticiMi } = require('../../sistemler/yonetimYetkisi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boosterkur')
        .setDescription('Booster özel renk seçim panelini belirtilen kanala kurar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addChannelOption(opt =>
            opt.setName('kanal')
                .setDescription('Panelin kurulacağı kanal (Boş bırakılırsa mevcut kanal)')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)),

    async execute(interaction) {
        const member = interaction.member;
        const retEmoji = EMOJILER.Cross_Animated || EMOJILER.ret || '';
        const onayEmoji = EMOJILER.yes_yes || EMOJILER.checkmark || '';

        // Yetki Kontrolü
        if (!member?.permissions?.has?.(PermissionFlagsBits.ManageGuild) && !yoneticiMi(member)) {
            return interaction.reply({
                content: `${retEmoji} Bu komutu kullanmak için Sunucuyu Yönet veya Yönetici yetkisine sahip olmalısınız.`,
                ephemeral: true
            });
        }

        let hedefKanal = interaction.options?.getChannel?.('kanal');
        if (!hedefKanal && interaction.args && interaction.args[0]) {
            const rawId = interaction.args[0].replace(/[<#>]/g, '').trim();
            hedefKanal = interaction.guild?.channels?.cache?.get(rawId);
        }
        if (!hedefKanal) {
            hedefKanal = interaction.channel;
        }

        if (!hedefKanal || !hedefKanal.isTextBased()) {
            return interaction.reply({
                content: `${retEmoji} Geçerli bir metin kanalı bulunamadı.`,
                ephemeral: true
            });
        }

        try {
            const panel = boosterRenkMotoru.panelMesajiOlustur();
            await hedefKanal.send(panel);

            return interaction.reply({
                content: `${onayEmoji} **Booster Renk Paleti** başarıyla <#${hedefKanal.id}> kanalına kuruldu!`,
                ephemeral: true
            });
        } catch (err) {
            console.error('[Booster Kur] Hata:', err.message);
            return interaction.reply({
                content: `${retEmoji} Panel kurulurken bir hata oluştu: ${err.message}`,
                ephemeral: true
            });
        }
    }
};
