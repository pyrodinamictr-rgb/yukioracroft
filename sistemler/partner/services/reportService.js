/**
 * Partner Rapor Servisi
 * Günlük, haftalık ve aylık raporların derlenmesi, gönderilmesi ve tekillik kontrolü.
 */

const logger = require('../utils/logger');
const embeds = require('../utils/embeds');
const { getStartOfDay, getStartOfWeek, getStartOfMonth, getDateKey, formatDateTime } = require('../utils/timeUtils');

class ReportService {
  /**
   * @param {Object} params
   * @param {import('./statisticsService')} params.statisticsService
   * @param {import('../database/repositories/reportRepository')} params.reportRepo
   * @param {import('../database/repositories/settingsRepository')} params.settingsRepo
   */
  constructor({ statisticsService, reportRepo, settingsRepo }) {
    this.statisticsService = statisticsService;
    this.reportRepo = reportRepo;
    this.settingsRepo = settingsRepo;
  }

  /**
   * Belirtilen türdeki rapor verisini hazırlar.
   * @param {string} guildId
   * @param {'daily'|'weekly'|'monthly'} reportType
   * @param {Date} [targetDate]
   */
  generateReportData(guildId, reportType = 'daily', targetDate = new Date()) {
    let startTime = 0;
    let endTime = targetDate.getTime();
    let dateTitle = '';

    const type = reportType.toLowerCase();
    const dateKey = getDateKey(targetDate, type);

    if (type === 'daily') {
      startTime = getStartOfDay(targetDate);
      dateTitle = `${formatDateTime(startTime).split(' ')[0]} (Günlük)`;
    } else if (type === 'weekly') {
      startTime = getStartOfWeek(targetDate);
      dateTitle = `${formatDateTime(startTime).split(' ')[0]} - ${formatDateTime(endTime).split(' ')[0]} (Haftalık)`;
    } else if (type === 'monthly') {
      startTime = getStartOfMonth(targetDate);
      dateTitle = `${formatDateTime(startTime).split(' ')[0].substring(3)} (Aylık)`;
    }

    const summary = this.statisticsService.getIntervalSummary(guildId, startTime, endTime);

    const embed = embeds.report({
      reportType: type,
      dateTitle,
      totalPartners: summary.totalPartners,
      uniqueUsers: summary.uniqueUsers,
      duplicateAttempts: summary.duplicateAttempts,
      invalidAttempts: summary.invalidAttempts,
      pendingChecks: summary.pendingChecks,
      topUsers: summary.topUsers
    });

    return {
      dateKey,
      reportType: type,
      dateTitle,
      summary,
      embed
    };
  }

  /**
   * Raporu Discord kanalına gönderir ve veritabanına işler.
   * @param {import('discord.js').Client} client
   * @param {string} guildId
   * @param {'daily'|'weekly'|'monthly'} reportType
   * @param {boolean} [force] - Tekrar kontrolünü atla
   * @param {string|null} [overrideChannelId] - Özel gönderim kanalı
   */
  async sendReport(client, guildId, reportType = 'daily', force = false, overrideChannelId = null) {
    const type = reportType.toUpperCase();
    const targetDate = new Date();
    const dateKey = getDateKey(targetDate, reportType.toLowerCase());

    // Mükerrer gönderim kontrolü
    if (!force && this.reportRepo.hasReportBeenSent(guildId, type, dateKey)) {
      logger.info(`[RAPOR] ${guildId} için ${type} raporu (${dateKey}) zaten gönderilmiş, atlanıyor.`);
      return { success: false, reason: 'ALREADY_SENT', dateKey };
    }

    // Hedef kanalı belirle (Önce override, sonra veritabanı ayarı, en son process.env)
    const channelId = overrideChannelId ||
      this.settingsRepo.get(guildId, 'report_channel_id') ||
      process.env.REPORT_CHANNEL_ID;

    if (!channelId) {
      logger.warn(`[RAPOR] ${guildId} için rapor kanalı tanımlanmamış.`);
      return { success: false, reason: 'NO_CHANNEL' };
    }

    const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);

    if (!channel || !channel.isTextBased()) {
      logger.error(`[RAPOR] Rapor kanalı bulunamadı veya metin kanalı değil: ${channelId}`);
      this.reportRepo.recordReport({
        guildId,
        reportType: type,
        reportDate: dateKey,
        channelId,
        status: 'FAILED'
      });
      return { success: false, reason: 'INVALID_CHANNEL' };
    }

    try {
      const { embed, summary } = this.generateReportData(guildId, reportType, targetDate);
      const sentMessage = await channel.send({ embeds: [embed] });

      this.reportRepo.recordReport({
        guildId,
        reportType: type,
        reportDate: dateKey,
        channelId,
        messageId: sentMessage.id,
        status: 'SUCCESS'
      });

      logger.info(`[RAPOR] ${type} raporu başarıyla gönderildi: #${channel.name} (${channelId})`);
      return { success: true, messageId: sentMessage.id, dateKey, summary };
    } catch (err) {
      logger.error(`[RAPOR] Rapor gönderilirken hata oluştu:`, err);
      this.reportRepo.recordReport({
        guildId,
        reportType: type,
        reportDate: dateKey,
        channelId,
        status: 'FAILED'
      });
      return { success: false, error: err.message };
    }
  }
}

module.exports = ReportService;
