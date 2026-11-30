'use strict';
const { EMOJILER } = require('../../sistemler/emojiler.js');

const { SlashCommandBuilder } = require('discord.js');
const { getPartnerContext } = require('../../sistemler/partner');
const embeds = require('../../sistemler/partner/utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('partner')
        .setDescription('Partner sistemi ana komutu ve alt işlemler.')
        .setDMPermission(false)
        .addSubcommand(sub => sub.setName('stats').setDescription('Partnerlik istatistiklerinizi görüntüler'))
        .addSubcommand(sub => sub.setName('top').setDescription('Partner sıralamasını görüntüler'))
        .addSubcommand(sub => sub.setName('kur').setDescription('Karşılama masasını kurar'))
        .addSubcommand(sub => sub.setName('ayar').setDescription('Partner ayar panelini açar')),

    async execute(interaction) {
        const altKomut = interaction.options?.getSubcommand?.(false) || (Array.isArray(interaction.args) ? interaction.args[0]?.toLowerCase() : null);

        const { getPartnerContext } = require('../../sistemler/partner');
        const ctxCheck = getPartnerContext(interaction.client);
        const isSystemActive = ctxCheck.settingsRepo.get(interaction.guild?.id, 'system_active', 'false') === 'true';

        // 1. .partner kur / .partner desk
        if (altKomut === 'kur' || altKomut === 'desk' || altKomut === 'karşılama' || altKomut === 'karsilama') {
            if (!isSystemActive) {
                return interaction.reply({
                    content: `${EMOJILER.uyari || '⚠️'} **Partnerlik sistemi şu anda devre dışı bırakılmıştır.** (Tüm geçmiş loglar ve kayıtlar sistemde güvenle saklanmaktadır.)`,
                    ephemeral: true
                }).catch(() => null);
            }
            const partnerkur = require('./partnerkur.js');
            return partnerkur.execute(interaction);
        }

        // 2. .partner ayar / .partner panel
        if (altKomut === 'ayar' || altKomut === 'ayarlar' || altKomut === 'panel') {
            if (!isSystemActive) {
                return interaction.reply({
                    content: `${EMOJILER.uyari || '⚠️'} **Partnerlik sistemi şu anda devre dışı bırakılmıştır.** (Tüm geçmiş loglar ve kayıtlar sistemde güvenle saklanmaktadır.)`,
                    ephemeral: true
                }).catch(() => null);
            }
            const partnerayar = require('./partnerayar.js');
            return partnerayar.execute(interaction);
        }

        // 3. .partner top / .partner sıralama
        if (altKomut === 'top' || altKomut === 'sıralama' || altKomut === 'siralama' || altKomut === 'leaderboard') {
            const partnertop = require('./partnertop.js');
            if (Array.isArray(interaction.args)) interaction.args.shift();
            return partnertop.execute(interaction);
        }

        // 4. .partner stat
        if (altKomut === 'stat' || altKomut === 'pstat') {
            const partnerstat = require('./partnerstat.js');
            if (Array.isArray(interaction.args)) interaction.args.shift();
            return partnerstat.execute(interaction);
        }

        // 5. .partner yardım
        if (altKomut === 'yardım' || altKomut === 'yardim' || altKomut === 'help') {
            return interaction.reply({ embeds: [embeds.help()] });
        }

        // 5.5. .partner sayac / .partner sayaç / .partner stats
        if (altKomut === 'sayac' || altKomut === 'sayaç' || altKomut === 'stats') {
            if (Array.isArray(interaction.args)) interaction.args.shift();
        }

        // 6. Varsayılan: .partner / .partnersayac (Kullanıcı İstatistik & Sayaç Özeti)
        const ctx = getPartnerContext(interaction.client);
        const guildId = interaction.guild.id;
        let targetUser = interaction.user;

        if (Array.isArray(interaction.args) && interaction.args[0]) {
            const rawId = interaction.args[0].replace(/[<@!>]/g, '');
            if (/^\d{17,20}$/.test(rawId)) {
                const fetched = await interaction.client.users.fetch(rawId).catch(() => null);
                if (fetched) targetUser = fetched;
            }
        }

        try {
            const stats = ctx.statisticsService.getUserStats(guildId, targetUser.id);
            const userRank = ctx.statisticsService.getUserRank(guildId, targetUser.id, 'toplam');
            const embed = embeds.stats({
                user: targetUser,
                daily: stats.daily,
                weekly: stats.weekly,
                monthly: stats.monthly,
                total: stats.total,
                lastPartnerAt: stats.lastPartnerAt,
                rank: userRank?.rank || null
            });
            return interaction.reply({ embeds: [embed] });
        } catch (err) {
            console.error('[.partner stats] Hata:', err);
            return interaction.reply({
                embeds: [embeds.error('Hata Oluştu', 'İstatistikler alınamadı.')],
                flags: 64
            });
        }
    }
};
