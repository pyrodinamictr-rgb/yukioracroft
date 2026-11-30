/**
 * Zamanlanmış Görevler (Cron Scheduler) Modülü
 * Günlük, haftalık ve aylık raporların otomatik çalıştırılmasını yönetir.
 */

const cron = require('node-cron');
const logger = require('../utils/logger');
const config = require('../config/env');

class ReportScheduler {
  /**
   * @param {Object} params
   * @param {import('discord.js').Client} params.client
   * @param {import('../services/reportService')} params.reportService
   */
  constructor({ client, reportService }) {
    this.client = client;
    this.reportService = reportService;
    this.jobs = [];
  }

  /**
   * Tüm zamanlanmış görevleri başlatır.
   */
  start() {
    const timezone = config.TIMEZONE || 'Europe/Istanbul';

    // 1. Günlük Rapor Görevi (Varsayılan: Her gün 23:00)
    const dailyCron = config.REPORT_CRON || '0 23 * * *';
    const dailyJob = cron.schedule(
      dailyCron,
      async () => {
        logger.info('[SCHEDULER] Otomatik günlük rapor görevi tetiklendi.');
        await this._runReportForAllGuilds('daily');
      },
      { timezone }
    );
    this.jobs.push(dailyJob);

    // 2. Haftalık Rapor Görevi (Varsayılan: Pazartesi 00:05)
    const weeklyCron = config.WEEKLY_REPORT_CRON || '5 0 * * 1';
    const weeklyJob = cron.schedule(
      weeklyCron,
      async () => {
        logger.info('[SCHEDULER] Otomatik haftalık rapor görevi tetiklendi.');
        await this._runReportForAllGuilds('weekly');
      },
      { timezone }
    );
    this.jobs.push(weeklyJob);

    // 3. Aylık Rapor Görevi (Varsayılan: Ayın 1'i 00:10)
    const monthlyCron = config.MONTHLY_REPORT_CRON || '10 0 1 * *';
    const monthlyJob = cron.schedule(
      monthlyCron,
      async () => {
        logger.info('[SCHEDULER] Otomatik aylık rapor görevi tetiklendi.');
        await this._runReportForAllGuilds('monthly');
      },
      { timezone }
    );
    this.jobs.push(monthlyJob);

    logger.info(`[SCHEDULER] Rapor zamanlayıcıları (${timezone}) başarıyla başlatıldı.`);
  }

  /**
   * Botun bulunduğu ilgili tüm sunucularda raporu tetikler.
   */
  async _runReportForAllGuilds(reportType) {
    const guilds = this.client.guilds.cache.values();
    for (const guild of guilds) {
      // Yalnızca sistem aktif edilmiş ve rapor kanalı belirlenmiş sunucularda çalıştır
      const isSystemActive = this.reportService?.settingsRepo?.get(guild.id, 'system_active', 'false') === 'true';
      if (!isSystemActive) {
        continue;
      }

      const hasReportChannel = this.reportService?.settingsRepo?.get(guild.id, 'report_channel_id') ||
        (config.GUILD_ID === guild.id && config.REPORT_CHANNEL_ID);

      if (!hasReportChannel) {
        continue;
      }

      try {
        await this.reportService.sendReport(this.client, guild.id, reportType, false);
      } catch (err) {
        logger.error(`[SCHEDULER] ${guild.name} (${guild.id}) için ${reportType} raporu gönderilirken hata:`, err);
      }
    }
  }

  /**
   * Tüm zamanlayıcıları durdurur.
   */
  stop() {
    for (const job of this.jobs) {
      job.stop();
    }
    this.jobs = [];
    logger.info('[SCHEDULER] Tüm rapor zamanlayıcıları durduruldu.');
  }
}

module.exports = ReportScheduler;
