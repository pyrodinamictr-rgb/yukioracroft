/**
 * Client Ready Olayı
 * Bot Discord'a bağlandığında çalışır.
 * Eski slash komutlarını temizler ve prefix tabanlı Yukiora varlığını başlatır.
 */

const { ActivityType } = require('discord.js');
const logger = require('../utils/logger');
const config = require('../config/env');

module.exports = {
  name: 'ready',
  once: true,

  /**
   * @param {import('discord.js').Client} client
   * @param {Object} context
   */
  async execute(client, context) {
    logger.info(`========================================================`);
    logger.info(`🌸 YUKİORA PARTNER BOTU AKTİF!`);
    logger.info(`Giriş Yapılan Hesap: ${client.user.tag} (ID: ${client.user.id})`);
    logger.info(`Prefix: . (Nokta) | Ana Menü: .panel`);
    logger.info(`========================================================`);

    // Bot durumu ve aktivitesi
    client.user.setPresence({
      activities: [{ name: 'Yukiora Partner • .panel & .yardım', type: ActivityType.Watching }],
      status: 'online'
    });

    // Kullanıcının talebi üzerine karmaşık slash komut listesi temizlenir
    try {
      if (config.GUILD_ID) {
        const guild = client.guilds.cache.get(config.GUILD_ID) || await client.guilds.fetch(config.GUILD_ID).catch(() => null);
        if (guild) {
          await guild.commands.set([]);
          logger.info(`[READY] ${guild.name} sunucusundaki eski slash komutları temizlendi (Prefix moduna geçildi).`);
        }
      } else {
        await client.application.commands.set([]);
      }
    } catch (cmdErr) {
      logger.debug(`Slash komut temizleme notu: ${cmdErr.message}`);
    }

    // Rapor zamanlayıcısını başlat
    if (context.scheduler) {
      context.scheduler.start();
    }

    // Developer Portal Application Emojilerini yükle / senkronize et
    if (context.emojiSyncService) {
      try {
        await context.emojiSyncService.loadApplicationEmojis(client);
      } catch (eErr) {
        logger.debug(`Emoji yükleme uyarısı: ${eErr.message}`);
      }
    }
  }
};
