/**
 * guildMemberRemove Olayı
 * Sunucumuzdan bir üye ayrıldığında tetiklenir.
 * 
 * TEKNİK AÇIKLAMA:
 * Discord API'si gereği, bot yalnızca BULUNDUĞU sunucudaki üyelik ayrılmalarını takip edebilir.
 * Harici bir üçüncü parti partner sunucusundan birinin çıkıp çıkmadığı,
 * bot o sunucuda bulunmadıkça Discord API'si üzerinden otomatik tespit edilemez.
 * Bu nedenle harici sunucu durumları sahte olarak işaretlenmez; UNKNOWN / PENDING_CHECK
 * olarak tutulur ve yetkili denetimiyle güncellenir.
 */

const logger = require('../utils/logger');
const embeds = require('../utils/embeds');

module.exports = {
  name: 'guildMemberRemove',

  /**
   * @param {import('discord.js').GuildMember} member
   * @param {Object} context
   */
  async execute(member, { settingsRepo, statisticsService, config }) {
    try {
      const guild = member.guild;
      const auditChannelId = settingsRepo.get(guild.id, 'audit_channel_id') ||
                             settingsRepo.get(guild.id, 'log_channel_id', config.LOG_CHANNEL_ID);

      if (!auditChannelId) return;

      const logChannel = guild.channels.cache.get(auditChannelId) || await guild.channels.fetch(auditChannelId).catch(() => null);
      if (!logChannel || !logChannel.isTextBased()) return;

      // Ayrılan kullanıcının geçmiş partner istatistiği var mı kontrol et
      const userStats = statisticsService.getUserStats(guild.id, member.id);

      const details = [
        `• **Üye:** <@${member.id}> (\`${member.user.tag}\`)`,
        `• **Sunucudaki Partner Sayısı:** \`${userStats.total}\``,
        `• **Bilgilendirme:** Üye sunucumuzdan ayrıldı.`
      ].join('\n');

      const logEmbed = embeds.auditLog({
        action: 'Üye Sunucudan Ayrıldı',
        user: member.user,
        details,
        color: embeds.COLORS.WARNING
      });

      await logChannel.send({ embeds: [logEmbed] });
    } catch (err) {
      logger.error(`[GUILD_MEMBER_REMOVE] Olay işlenirken hata oluştu: ${err.message}`);
    }
  }
};
