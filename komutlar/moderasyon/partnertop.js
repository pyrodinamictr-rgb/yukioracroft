'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { getPartnerContext } = require('../../sistemler/partner');
const embeds = require('../../sistemler/partner/utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('partnertop')
        .setDescription('Sunucunun partner sıralamasını (liderlik tablosu) görüntüler.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('donem')
                .setDescription('Sıralama dönemi')
                .addChoices(
                    { name: 'Günlük', value: 'gunluk' },
                    { name: 'Haftalık', value: 'haftalik' },
                    { name: 'Aylık', value: 'aylik' },
                    { name: 'Genel Toplam', value: 'toplam' }
                )
        ),

    async execute(interaction) {
        const ctx = getPartnerContext(interaction.client);
        const guildId = interaction.guild.id;

        let period = interaction.options?.getString?.('donem') || (Array.isArray(interaction.args) ? interaction.args[0] : null) || 'toplam';
        period = period.toLowerCase();

        const periodMap = {
            gunluk: 'gunluk',
            günlük: 'gunluk',
            daily: 'gunluk',
            haftalik: 'haftalik',
            haftalık: 'haftalik',
            weekly: 'haftalik',
            aylik: 'aylik',
            aylık: 'aylik',
            monthly: 'aylik',
            toplam: 'toplam',
            all: 'toplam'
        };

        const resolvedPeriod = periodMap[period] || 'toplam';
        const titleMap = {
            gunluk: 'Günlük',
            haftalik: 'Haftalık',
            aylik: 'Aylık',
            toplam: 'Genel Toplam'
        };

        try {
            const rankings = ctx.statisticsService.getLeaderboard(guildId, resolvedPeriod, 10);
            const userRank = ctx.statisticsService.getUserRank(guildId, interaction.user.id, resolvedPeriod);
            const embed = embeds.leaderboard(titleMap[resolvedPeriod] || 'Genel Toplam', rankings, userRank);
            return interaction.reply({ embeds: [embed] });
        } catch (err) {
            console.error('[.partnertop] Hata:', err);
            return interaction.reply({
                embeds: [embeds.error('Hata Oluştu', 'Partner sıralaması alınamadı.')],
                flags: 64
            });
        }
    }
};
