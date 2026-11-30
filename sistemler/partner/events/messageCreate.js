/**
 * messageCreate Olayı
 * . (Nokta) Prefix komutlarını yakalar ve partner kanalındaki mesajları işler.
 */

const logger = require('../utils/logger');
const embeds = require('../utils/embeds');
const { isAdmin } = require('../utils/permissions');
const { EMOJIS } = require('../utils/emojis');

const PREFIX = '.';

module.exports = {
  name: 'messageCreate',

  /**
   * @param {import('discord.js').Message} message
   * @param {Object} context
   */
  async execute(message, context) {
    // Botları ve DM mesajlarını yoksay
    if (message.author.bot || !message.guild) return;

    const rawContent = message.content.trim();

    // 1. PREFIX KOMUTLARININ İŞLENMESİ (. ile başlayanlar)
    if (rawContent.startsWith(PREFIX)) {
      const args = rawContent.slice(PREFIX.length).trim().split(/\s+/);
      const commandName = args.shift().toLowerCase();
      const guildId = message.guild.id;

      const {
        settingsRepo,
        panelService,
        statisticsService,
        partnerDeskService
      } = context;

      const member = message.member || await message.guild.members.fetch(message.author.id).catch(() => null);
      const adminRoleId = settingsRepo.get(guildId, 'admin_role_id');
      const adminUsers = settingsRepo.get(guildId, 'admin_users');
      const userIsAdmin = isAdmin(member, adminRoleId, adminUsers);

      // --- KOMUT: .partnerkur / .desk / .karşılama / .karsilama ---
      if (commandName === 'partnerkur' || commandName === 'desk' || commandName === 'karşılama' || commandName === 'karsilama') {
        if (!userIsAdmin) {
          const warnMsg = await message.reply({
            embeds: [embeds.error('Yetki Reddedildi', 'Bu kurulum komutunu yalnızca sunucu yöneticileri veya yetkili üyeler çalıştırabilir.')]
          }).catch(() => null);
          if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => null), 6000);
          return;
        }

        try {
          const payload = partnerDeskService.buildDeskMessage(guildId);
          await message.channel.send(payload);
          settingsRepo.set(guildId, 'partner_desk_channel_id', message.channel.id, message.author.id);

          // Kullanıcının yazdığı komut mesajını temizle (daha şık bir görünüm için)
          await message.delete().catch(() => null);
        } catch (err) {
          logger.error(`[.PARTNERKUR] Hata: ${err.message}`);
          await message.channel.send({
            embeds: [embeds.error('Kurulum Hatası', `Partner masası kurulurken bir hata oluştu: ${err.message}`)]
          }).catch(() => null);
        }
        return;
      }

      // --- KOMUT: .panel / .ayar / .ayarlar ---
      if (commandName === 'panel' || commandName === 'ayar' || commandName === 'ayarlar') {
        if (!userIsAdmin) {
          const warnMsg = await message.reply({
            embeds: [embeds.error('Yetki Reddedildi', 'Bu paneli yalnızca sunucu yöneticileri veya yetkili üyeler açabilir.')]
          }).catch(() => null);
          if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => null), 6000);
          return;
        }

        try {
          const payload = panelService.buildMainPanel(guildId);
          await message.channel.send(payload);
        } catch (err) {
          logger.error(`[.PANEL] Hata: ${err.message}`);
        }
        return;
      }

      // --- KOMUT: .partnerstat / .partnerstats / .pstat ---
      if (commandName === 'partnerstat' || commandName === 'partnerstats' || commandName === 'pstat') {
        let targetUser = message.author;

        // Kullanıcı etiketlendiyse veya ID girildiyse
        const mentionedUser = typeof message.mentions?.users?.first === 'function' ? message.mentions.users.first() : null;
        if (mentionedUser) {
          targetUser = mentionedUser;
        } else if (args[0]) {
          const rawId = args[0].replace(/[<@!>]/g, '');
          if (/^\d+$/.test(rawId)) {
            const fetched = typeof message.client?.users?.fetch === 'function'
              ? await message.client.users.fetch(rawId).catch(() => null)
              : null;
            if (fetched) {
              targetUser = fetched;
            } else {
              targetUser = { id: rawId, tag: `Kullanıcı (${rawId})`, username: rawId };
            }
          }
        }

        try {
          const payload = statisticsService.buildPartnerStatMessage(guildId, targetUser, 'overview');
          await message.channel.send(payload);
        } catch (err) {
          logger.error(`[.PARTNERSTAT] Hata: ${err.message}`, err);
          await message.reply({ embeds: [embeds.error('Hata Oluştu', 'Yetkili partner istatistik menüsü yüklenirken bir sorun oluştu.')] }).catch(() => null);
        }
        return;
      }

      // --- KOMUT: .stats / .partner / .istatistik ---
      if (commandName === 'stats' || commandName === 'partner' || commandName === 'istatistik') {
        let targetUser = message.author;

        // Kullanıcı etiketlendiyse veya ID girildiyse
        const mentionedUser = typeof message.mentions?.users?.first === 'function' ? message.mentions.users.first() : null;
        if (mentionedUser) {
          targetUser = mentionedUser;
        } else if (args[0] && /^\d+$/.test(args[0])) {
          targetUser = await message.client.users.fetch(args[0]).catch(() => message.author);
        }

        try {
          const stats = statisticsService.getUserStats(guildId, targetUser.id);
          const embed = embeds.stats({
            user: targetUser,
            daily: stats.daily,
            weekly: stats.weekly,
            monthly: stats.monthly,
            total: stats.total,
            lastPartnerAt: stats.lastPartnerAt
          });
          await message.channel.send({ embeds: [embed] });
        } catch (err) {
          logger.error(`[.STATS] Hata: ${err.message}`);
          await message.reply({ embeds: [embeds.error('Hata Oluştu', 'İstatistikler alınamadı.')] }).catch(() => null);
        }
        return;
      }

      // --- KOMUT: .top / .sıralama / .leaderboard ---
      if (commandName === 'top' || commandName === 'sıralama' || commandName === 'siralama' || commandName === 'leaderboard') {
        let period = (args[0] || 'toplam').toLowerCase();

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
          const rankings = statisticsService.getLeaderboard(guildId, resolvedPeriod, 10);
          const userRank = statisticsService.getUserRank(guildId, message.author.id, resolvedPeriod);
          const embed = embeds.leaderboard(titleMap[resolvedPeriod] || 'Genel Toplam', rankings, userRank);
          await message.channel.send({ embeds: [embed] });
        } catch (err) {
          logger.error(`[.TOP] Hata: ${err.message}`);
          await message.reply({ embeds: [embeds.error('Hata Oluştu', 'Sıralama alınamadı.')] }).catch(() => null);
        }
        return;
      }

      // --- KOMUT: .yardım / .help ---
      if (commandName === 'yardım' || commandName === 'yardim' || commandName === 'help') {
        try {
          await message.channel.send({ embeds: [embeds.help()] });
        } catch (err) {
          logger.error(`[.YARDIM] Hata: ${err.message}`);
        }
        return;
      }
    }

    // 2. PARTNER KANALI MESAJ KONTROLÜ (Davet ayrıştırma, cooldown ve sayım)
    try {
      await context.partnerService.processMessage(message);
    } catch (err) {
      logger.error(`[MESSAGE_CREATE] Mesaj işlenirken hata: ${err.message}`, err);
    }
  }
};
