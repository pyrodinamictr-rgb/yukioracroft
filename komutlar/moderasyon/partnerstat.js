'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { getPartnerContext } = require('../../sistemler/partner');
const embeds = require('../../sistemler/partner/utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('partnerstat')
        .setDescription('Bir üyenin detaylı partner istatistiğini ve etkileşimli geçmişini görüntüler.')
        .setDMPermission(false)
        .addUserOption(opt => opt.setName('kullanici').setDescription('İstatistikleri görüntülenecek üye')),

    async execute(interaction) {
        const ctx = getPartnerContext(interaction.client);
        const guildId = interaction.guild.id;

        let targetUser = interaction.options?.getUser?.('kullanici') || interaction.user;

        // Argüman çözümlemesi (Prefix motoru için)
        if (Array.isArray(interaction.args) && interaction.args[0]) {
            const rawId = interaction.args[0].replace(/[<@!>]/g, '');
            if (/^\d{17,20}$/.test(rawId)) {
                const fetched = await interaction.client.users.fetch(rawId).catch(() => null);
                if (fetched) targetUser = fetched;
            }
        }

        try {
            const payload = ctx.statisticsService.buildPartnerStatMessage(guildId, targetUser, 'overview');
            return interaction.reply(payload);
        } catch (err) {
            console.error('[.partnerstat] Hata:', err);
            return interaction.reply({
                embeds: [embeds.error('Hata Oluştu', 'Partner istatistikleri yüklenirken bir sorun oluştu.')],
                flags: 64
            });
        }
    }
};
