/**
 * Partner İstatistikleri Servisi
 * Günlük, haftalık, aylık ve toplam istatistik hesaplamalarını yönetir.
 */

const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  EmbedBuilder
} = require('discord.js');
const embeds = require('../utils/embeds');
const { EMOJIS } = require('../utils/emojis');
const { getStartOfDay, getStartOfWeek, getStartOfMonth } = require('../utils/timeUtils');

async function safeUpdate(interaction, payload) {
  if (interaction.deferred || interaction.replied) {
    if (typeof interaction.editReply === 'function') {
      return await interaction.editReply(payload);
    }
  }
  if (typeof interaction.update === 'function') {
    return await interaction.update(payload);
  }
  if (typeof interaction.reply === 'function') {
    return await interaction.reply(payload);
  }
}

class StatisticsService {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Belirtilen kullanıcının günlük, haftalık, aylık ve genel geçerli partner istatistiklerini getirir.
   */
  getUserStats(guildId, userId, currentTime = new Date()) {
    const startOfDay = getStartOfDay(currentTime);
    const startOfWeek = getStartOfWeek(currentTime);
    const startOfMonth = getStartOfMonth(currentTime);

    // Tek sorguda tüm dönemleri hesapla (YALNIZCA YETKİLİ SAYIMI - Misafir/Applicant hariç)
    const stmt = this.db.prepare(`
      SELECT
        COUNT(CASE WHEN created_at >= ? THEN 1 END) AS daily,
        COUNT(CASE WHEN created_at >= ? THEN 1 END) AS weekly,
        COUNT(CASE WHEN created_at >= ? THEN 1 END) AS monthly,
        COUNT(*) AS total,
        MAX(created_at) AS last_partner_at
      FROM partner_events
      WHERE guild_id = ? AND user_id = ? AND result = 'SUCCESS' AND event_type NOT IN ('PARTNER_DESK_APPROVED', 'PARTNER_DESK_APPLICANT')
    `);

    const result = stmt.get(startOfDay, startOfWeek, startOfMonth, guildId, userId);

    return {
      userId,
      daily: result?.daily || 0,
      weekly: result?.weekly || 0,
      monthly: result?.monthly || 0,
      total: result?.total || 0,
      lastPartnerAt: result?.last_partner_at || null
    };
  }

  /**
   * Belirtilen döneme göre en çok partner yapan kullanıcıları sıralar.
   * @param {string} guildId
   * @param {'gunluk'|'haftalik'|'aylik'|'toplam'|'daily'|'weekly'|'monthly'|'all'} period
   * @param {number} limit
   * @param {Date} currentTime
   */
  getLeaderboard(guildId, period = 'toplam', limit = 10, currentTime = new Date()) {
    let timeFilter = 0;
    const normalizedPeriod = period.toLowerCase();

    if (normalizedPeriod === 'gunluk' || normalizedPeriod === 'daily') {
      timeFilter = getStartOfDay(currentTime);
    } else if (normalizedPeriod === 'haftalik' || normalizedPeriod === 'weekly') {
      timeFilter = getStartOfWeek(currentTime);
    } else if (normalizedPeriod === 'aylik' || normalizedPeriod === 'monthly') {
      timeFilter = getStartOfMonth(currentTime);
    }

    const stmt = this.db.prepare(`
      SELECT user_id, COUNT(*) AS partner_count
      FROM partner_events
      WHERE guild_id = ? AND result = 'SUCCESS' AND event_type NOT IN ('PARTNER_DESK_APPROVED', 'PARTNER_DESK_APPLICANT') AND created_at >= ?
      GROUP BY user_id
      ORDER BY partner_count DESC, MAX(created_at) ASC
      LIMIT ?
    `);

    return stmt.all(guildId, timeFilter, limit);
  }

  /**
   * Kullanıcının ilgili dönemdeki sıralama sırasını (rank) bulur.
   */
  getUserRank(guildId, userId, period = 'toplam', currentTime = new Date()) {
    const list = this.getLeaderboard(guildId, period, 1000, currentTime);
    const index = list.findIndex(item => item.user_id === userId);
    if (index === -1) {
      return { rank: null, partner_count: 0 };
    }
    return {
      rank: index + 1,
      partner_count: list[index].partner_count
    };
  }

  /**
   * Rapor oluşturma için belirli bir zaman aralığındaki genel özeti hesaplar.
   */
  getIntervalSummary(guildId, startTimeMs, endTimeMs = Date.now()) {
    const statsStmt = this.db.prepare(`
      SELECT
        COUNT(CASE WHEN result = 'SUCCESS' AND event_type NOT IN ('PARTNER_DESK_APPROVED', 'PARTNER_DESK_APPLICANT') THEN 1 END) AS total_partners,
        COUNT(DISTINCT CASE WHEN result = 'SUCCESS' AND event_type NOT IN ('PARTNER_DESK_APPROVED', 'PARTNER_DESK_APPLICANT') THEN user_id END) AS unique_users,
        COUNT(CASE WHEN result = 'DUPLICATE' THEN 1 END) AS duplicate_attempts,
        COUNT(CASE WHEN result = 'INVALID_INVITE' THEN 1 END) AS invalid_attempts
      FROM partner_events
      WHERE guild_id = ? AND created_at >= ? AND created_at <= ?
    `);

    const summary = statsStmt.get(guildId, startTimeMs, endTimeMs);

    const pendingStmt = this.db.prepare(`
      SELECT COUNT(*) AS pending_checks
      FROM partner_servers
      WHERE guild_id = ? AND status = 'PENDING_CHECK'
    `);
    const pending = pendingStmt.get(guildId);

    // O aralıkta en çok partner yapan ilk 10 yetkili
    const topUsersStmt = this.db.prepare(`
      SELECT user_id, COUNT(*) AS partner_count
      FROM partner_events
      WHERE guild_id = ? AND result = 'SUCCESS' AND event_type NOT IN ('PARTNER_DESK_APPROVED', 'PARTNER_DESK_APPLICANT') AND created_at >= ? AND created_at <= ?
      GROUP BY user_id
      ORDER BY partner_count DESC, MAX(created_at) ASC
      LIMIT 10
    `);
    const topUsers = topUsersStmt.all(guildId, startTimeMs, endTimeMs);

    return {
      totalPartners: summary?.total_partners || 0,
      uniqueUsers: summary?.unique_users || 0,
      duplicateAttempts: summary?.duplicate_attempts || 0,
      invalidAttempts: summary?.invalid_attempts || 0,
      pendingChecks: pending?.pending_checks || 0,
      topUsers: topUsers || []
    };
  }

  /**
   * Belirtilen kullanıcının belirli dönemde yaptığı başarılı partner listesini getirir.
   * @param {string} guildId
   * @param {string} userId
   * @param {'daily'|'weekly'|'monthly'|'all'|'gunluk'|'haftalik'|'aylik'|'toplam'} period
   * @param {number} limit
   * @param {Date} currentTime
   */
  getUserPartnerList(guildId, userId, period = 'all', limit = 25, currentTime = new Date()) {
    let timeFilter = 0;
    const normalized = (period || 'all').toLowerCase();
    if (normalized === 'daily' || normalized === 'gunluk') {
      timeFilter = getStartOfDay(currentTime);
    } else if (normalized === 'weekly' || normalized === 'haftalik') {
      timeFilter = getStartOfWeek(currentTime);
    } else if (normalized === 'monthly' || normalized === 'aylik') {
      timeFilter = getStartOfMonth(currentTime);
    }

    const stmt = this.db.prepare(`
      SELECT 
        pe.id,
        pe.invite_code,
        pe.created_at,
        pe.event_type,
        COALESCE(ps.server_name, pe.invite_code) AS server_name,
        COALESCE(ps.invite_url, 'https://discord.gg/' || pe.invite_code) AS invite_url,
        COALESCE(ps.status, 'PRESENT') AS status
      FROM partner_events pe
      LEFT JOIN partner_servers ps ON pe.partner_server_id = ps.id
      WHERE pe.guild_id = ? AND pe.user_id = ? AND pe.result = 'SUCCESS' AND pe.event_type NOT IN ('PARTNER_DESK_APPROVED', 'PARTNER_DESK_APPLICANT') AND pe.created_at >= ?
      ORDER BY pe.created_at DESC
      LIMIT ?
    `);

    return stmt.all(guildId, userId, timeFilter, limit);
  }

  /**
   * .partnerstat komutu için interaktif dönem seçim menülü arayüz oluşturur.
   * @param {string} guildId
   * @param {import('discord.js').User|Object} targetUser
   * @param {'overview'|'daily'|'weekly'|'monthly'|'all'} period
   * @param {Date} currentTime
   */
  buildPartnerStatMessage(guildId, targetUser, period = 'overview', currentTime = new Date()) {
    const stats = this.getUserStats(guildId, targetUser.id, currentTime);
    const rank = this.getUserRank(guildId, targetUser.id, 'toplam', currentTime);

    const embed = new EmbedBuilder()
      .setColor(embeds.COLORS.YUKİORA)
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    if (period === 'daily') {
      const partners = this.getUserPartnerList(guildId, targetUser.id, 'daily', 25, currentTime);
      embed.setTitle(`${EMOJIS.COOLDOWN} Günlük Partner Listesi • ${targetUser.username || targetUser.tag}`);
      const partnerListText = partners.length === 0
        ? `${EMOJIS.INFO} Bugün henüz onaylanmış bir partnerlik işlemi bulunmuyor.`
        : partners.map((p, i) => `${EMOJIS.ARROW} **${i + 1}.** [${p.server_name}](${p.invite_url}) (\`${p.invite_code}\`)\n   └ Zaman: <t:${Math.floor(p.created_at / 1000)}:t> • <t:${Math.floor(p.created_at / 1000)}:R>`).join('\n\n');

      embed.setDescription(
        `Yetkili: <@${targetUser.id}> (${targetUser.tag || targetUser.username})\n` +
        `• **Bugünkü Başarılı Partner:** \`${stats.daily} adet\`\n\n` +
        `${partnerListText}`
      );
    } else if (period === 'weekly') {
      const partners = this.getUserPartnerList(guildId, targetUser.id, 'weekly', 25, currentTime);
      embed.setTitle(`${EMOJIS.TROPHY} Haftalık Partner Listesi • ${targetUser.username || targetUser.tag}`);
      const partnerListText = partners.length === 0
        ? `${EMOJIS.INFO} Bu hafta henüz onaylanmış bir partnerlik işlemi bulunmuyor.`
        : partners.map((p, i) => `${EMOJIS.ARROW} **${i + 1}.** [${p.server_name}](${p.invite_url}) (\`${p.invite_code}\`)\n   └ Tarih: <t:${Math.floor(p.created_at / 1000)}:d> <t:${Math.floor(p.created_at / 1000)}:t> • <t:${Math.floor(p.created_at / 1000)}:R>`).join('\n\n');

      embed.setDescription(
        `Yetkili: <@${targetUser.id}> (${targetUser.tag || targetUser.username})\n` +
        `• **Bu Haftaki Başarılı Partner:** \`${stats.weekly} adet\`\n\n` +
        `${partnerListText}`
      );
    } else if (period === 'monthly') {
      const partners = this.getUserPartnerList(guildId, targetUser.id, 'monthly', 25, currentTime);
      embed.setTitle(`${EMOJIS.MEDAL_1} Aylık Partner Listesi • ${targetUser.username || targetUser.tag}`);
      const partnerListText = partners.length === 0
        ? `${EMOJIS.INFO} Bu ay henüz onaylanmış bir partnerlik işlemi bulunmuyor.`
        : partners.map((p, i) => `${EMOJIS.ARROW} **${i + 1}.** [${p.server_name}](${p.invite_url}) (\`${p.invite_code}\`)\n   └ Tarih: <t:${Math.floor(p.created_at / 1000)}:d> <t:${Math.floor(p.created_at / 1000)}:t> • <t:${Math.floor(p.created_at / 1000)}:R>`).join('\n\n');

      embed.setDescription(
        `Yetkili: <@${targetUser.id}> (${targetUser.tag || targetUser.username})\n` +
        `• **Bu Ayki Başarılı Partner:** \`${stats.monthly} adet\`\n\n` +
        `${partnerListText}`
      );
    } else if (period === 'all') {
      const partners = this.getUserPartnerList(guildId, targetUser.id, 'all', 25, currentTime);
      embed.setTitle(`${EMOJIS.STAR} Tüm Zamanlar Partner Kayıtları • ${targetUser.username || targetUser.tag}`);
      const partnerListText = partners.length === 0
        ? `${EMOJIS.INFO} Kayıtlı bir partner işlemi bulunmuyor.`
        : partners.map((p, i) => `${EMOJIS.ARROW} **${i + 1}.** [${p.server_name}](${p.invite_url}) (\`${p.invite_code}\`)\n   └ Tarih: <t:${Math.floor(p.created_at / 1000)}:d> <t:${Math.floor(p.created_at / 1000)}:t> • <t:${Math.floor(p.created_at / 1000)}:R>`).join('\n\n');

      embed.setDescription(
        `Yetkili: <@${targetUser.id}> (${targetUser.tag || targetUser.username})\n` +
        `• **Genel Toplam Partner:** \`${stats.total} adet\`\n` +
        `• *(En son yapılan 25 partner listelenmektedir)*\n\n` +
        `${partnerListText}`
      );
    } else {
      // overview
      embed.setTitle(`${EMOJIS.STAFF_MEMBERS} YUKİORA • YETKİLİ PARTNER PERFORMANSI ${EMOJIS.SPARKLE}`);
      embed.setDescription(
        `Aşağıdaki açılır seçim menüsünü kullanarak **${targetUser.username || targetUser.tag}** (<@${targetUser.id}>) yetkilisinin gerçekleştirdiği partnerliklerin listesini dönem bazında inceleyebilirsiniz.\n\n` +
        `• **Genel Toplam:** \`${stats.total} Partner\`\n` +
        `• **Sunucu Sıralaması:** \`${rank.rank ? `#${rank.rank}` : 'Sıralamada Yok'}\`\n` +
        `• **Son Partnerlik:** ${stats.lastPartnerAt ? `<t:${Math.floor(stats.lastPartnerAt / 1000)}:f> (<t:${Math.floor(stats.lastPartnerAt / 1000)}:R>)` : '`Henüz Yok`'}`
      );
      embed.addFields(
        { name: `${EMOJIS.COOLDOWN} Günlük (Bugün)`, value: `\`${stats.daily} partner\``, inline: true },
        { name: `${EMOJIS.TROPHY} Haftalık (Bu Hafta)`, value: `\`${stats.weekly} partner\``, inline: true },
        { name: `${EMOJIS.MEDAL_1} Aylık (Bu Ay)`, value: `\`${stats.monthly} partner\``, inline: true }
      );
    }

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId(`partnerstat_select_${targetUser.id}`)
      .setPlaceholder('İncelemek istediğiniz dönemi seçin...')
      .addOptions([
        {
          label: 'Genel Özet & Sayılar',
          value: 'overview',
          description: 'Yetkilinin genel performans özetini görüntüleyin',
          emoji: EMOJIS.CHART,
          default: period === 'overview'
        },
        {
          label: `Günlük Partner Listesi (${stats.daily})`,
          value: 'daily',
          description: 'Bugün yapılan onaylı partner sunucuları',
          emoji: EMOJIS.COOLDOWN,
          default: period === 'daily'
        },
        {
          label: `Haftalık Partner Listesi (${stats.weekly})`,
          value: 'weekly',
          description: 'Bu hafta yapılan onaylı partner sunucuları',
          emoji: EMOJIS.TROPHY,
          default: period === 'weekly'
        },
        {
          label: `Aylık Partner Listesi (${stats.monthly})`,
          value: 'monthly',
          description: 'Bu ay yapılan onaylı partner sunucuları',
          emoji: EMOJIS.MEDAL_1,
          default: period === 'monthly'
        },
        {
          label: `Tüm Zamanlar / Son Kayıtlar (${stats.total})`,
          value: 'all',
          description: 'Geçmişten bugüne yapılan son 25 partner',
          emoji: EMOJIS.STAR,
          default: period === 'all'
        }
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);

    return {
      embeds: [embed],
      components: [row]
    };
  }

  /**
   * .partnerstat menü seçimi etkileşimini işler.
   * @param {import('discord.js').StringSelectMenuInteraction} interaction
   */
  async handleSelectInteraction(interaction) {
    if (!interaction.guild) return;
    const customId = interaction.customId;
    if (!customId.startsWith('partnerstat_select_')) return;

    const targetUserId = customId.replace('partnerstat_select_', '');
    let targetUser = interaction.client?.users?.cache?.get(targetUserId);
    if (!targetUser) {
      targetUser = await interaction.client?.users?.fetch(targetUserId).catch(() => null);
    }
    if (!targetUser) {
      targetUser = { id: targetUserId, tag: `Kullanıcı (${targetUserId})`, username: targetUserId };
    }

    const selectedPeriod = interaction.values[0] || 'overview';
    const payload = this.buildPartnerStatMessage(interaction.guild.id, targetUser, selectedPeriod);
    return safeUpdate(interaction, payload);
  }
}

module.exports = StatisticsService;
