'use strict';

/**
 * Yukiora — Kurumsal Partner Takip & Karşılama Masası Modülü
 *
 * Özellikler:
 * 1. Otomatik Partner Takibi, Davet Çözümleme ve Tekrar (Duplicate) Koruması.
 * 2. Karşılama Masası (.partnerkur), Yetkili Çağırma ve Modal Başvuru Akışı.
 * 3. Günlük, Haftalık, Aylık Otomatik Zamanlanmış Raporlar (Europe/Istanbul).
 * 4. Web Dashboard & Discord Çift Yönlü Canlı Entegrasyonu.
 */

const { getPartnerContext } = require('../partner');
const logger = require('../partner/utils/logger');

let partnerContext = null;

module.exports = {
    id: 'partner',
    name: 'Partner Sistemi & İş Birlikleri',
    description: 'Otomatik partner doğrulama, karşılama masası, başvuru kuyruğu ve raporlama sistemi.',
    version: '1.0.0',
    priority: 15, // AutoMod (10) sonrasında en yüksek öncelik
    enabled: true,

    async onInit(core) {
        try {
            partnerContext = getPartnerContext(core.client);
            core.partner = partnerContext;

            // Zamanlanmış raporlama görevlerini başlat (Test süreçleri haricinde)
            const isTest = process.env.NODE_ENV === 'test' || process.argv.some(a => a.includes('test'));
            if (!isTest && partnerContext.scheduler && typeof partnerContext.scheduler.start === 'function') {
                partnerContext.scheduler.start();
            }

            console.log('🤝 [Modül] Partner Takip & Karşılama Masası motoru devrede.');
        } catch (err) {
            console.error('[Modül:partner] Başlatılırken hata:', err.message);
        }
    },

    async onShutdown() {
        if (partnerContext?.scheduler?.stop) {
            partnerContext.scheduler.stop();
        }
    },

    getContext() {
        return partnerContext || getPartnerContext();
    },

    events: {
        /**
         * Partner kanalındaki mesajları inceler ve doğrular
         * @param {import('discord.js').Message} message
         * @param {import('../core/CoreManager')} core
         */
        async messageCreate(message, core) {
            if (!message || message.author?.bot || !message.guild) return false;

            const ctx = partnerContext || getPartnerContext(core?.client);
            if (!ctx?.partnerService) return false;

            try {
                const res = await ctx.partnerService.processMessage(message);
                if (res && res.handled) {
                    // Partner kanalındaki mesaj işlendiyse veya silindiyse sonraki modülleri durdur
                    return true;
                }
            } catch (err) {
                logger.error('[partner.module] Mesaj işlenirken hata:', err);
            }

            return false;
        },

        /**
         * Üye sunucudan ayrıldığında ayrılan üye logu
         * @param {import('discord.js').GuildMember} member
         * @param {import('../core/CoreManager')} core
         */
        async guildMemberRemove(member, core) {
            if (!member || !member.guild) return;

            const ctx = partnerContext || getPartnerContext(core?.client);
            if (!ctx?.settingsRepo || !ctx?.statisticsService) return;

            const isSystemActive = ctx.settingsRepo.get(member.guild.id, 'system_active', 'false') === 'true';
            if (!isSystemActive) return;

            try {
                const guild = member.guild;
                const logChannelId = ctx.settingsRepo.get(guild.id, 'log_channel_id', ctx.config.LOG_CHANNEL_ID);
                if (!logChannelId) return;

                const logChannel = guild.channels.cache.get(logChannelId) || await guild.channels.fetch(logChannelId).catch(() => null);
                if (!logChannel || !logChannel.isTextBased()) return;

                const userStats = ctx.statisticsService.getUserStats(guild.id, member.id);
                if (userStats.total === 0) return; // Geçmişte hiç partnerliği yoksa kanalı gereksiz meşgul etme

                const embeds = require('../partner/utils/embeds');
                const details = [
                    `• **Ayrılan Temsilci:** <@${member.id}> (\`${member.user.tag}\`)`,
                    `• **Sunucudaki Partner Sayısı:** \`${userStats.total}\``,
                    `• **Bilgilendirme:** Sunucumuzdan ayrıldı.`
                ].join('\n');

                const logEmbed = embeds.auditLog({
                    action: 'Partner Temsilcisi Ayrıldı',
                    user: member.user,
                    details,
                    color: embeds.COLORS.WARNING
                });

                await logChannel.send({ embeds: [logEmbed] }).catch(() => null);
            } catch (err) {
                logger.error('[partner.module] guildMemberRemove hatası:', err);
            }
        }
    }
};
