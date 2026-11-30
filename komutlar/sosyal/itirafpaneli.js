'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { itirafPaneliEmbediOlustur, itirafPaneliButonlariOlustur } = require('../../sistemler/paneller/itirafPaneli.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

const BOT_DEVELOPER_ID = '1210571711255412787';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('itirafpaneli')
        .setDescription('Kanala kalıcı ve butonlu interaktif anonim itiraf panelini kurar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const guild = interaction.guild;
        const userId = interaction.user?.id || interaction.author?.id;

        const isAuthorized = userId === BOT_DEVELOPER_ID || (guild && userId === guild.ownerId);

        if (!isAuthorized) {
            const redMesaji = `${EMOJILER.ret} **Özel Güvenlik Kilidi:** İtiraf paneli sistemini yönetme ve kurma yetkisi yalnızca sunucu sahibine aittir.`;
            if (interaction.reply) {
                return await interaction.reply({ content: redMesaji, flags: 64 });
            }
            return await interaction.channel.send({ content: redMesaji });
        }

        const embed = itirafPaneliEmbediOlustur(guild);
        const butonlar = itirafPaneliButonlariOlustur();

        await interaction.channel.send({
            embeds: [embed],
            components: butonlar
        });

        if (interaction.reply) {
            return await interaction.reply({
                content: `${EMOJILER.onay} İtiraf paneli kanala başarıyla kuruldu! Üyeler butona basarak anonim olarak içini dökebilir.`,
                flags: 64
            });
        }
    }
};
