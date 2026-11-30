/**
 * Yukiora Partner Bot — Discord Embed Yardımcı Modülü
 * Emoji.gg & Developer Portal tarzı estetik kart şablonları üretir.
 */

const { EmbedBuilder } = require('discord.js');
const { formatDateTime } = require('./timeUtils');
const { EMOJIS, getStatusEmoji } = require('./emojis');

const COLORS = {
  YUKİORA: 0xF47FFF, // Canlı Yukiora Pembesi / Lila
  SUCCESS: 0x57F287, // Discord Yeşili
  ERROR: 0xED4245,   // Kırmızı
  WARNING: 0xFEE75C, // Altın Sarısı
  INFO: 0x5865F2,    // Discord Blurple
  MUTED: 0x95A5A6,   // Gri / Slate
  REPORT: 0x9B59B6   // Asil Mor
};

function createBaseEmbed(color = COLORS.YUKİORA) {
  return new EmbedBuilder()
    .setColor(color)
    .setFooter({ text: 'Yukiora Tech' })
    .setTimestamp();
}

const embeds = {
  COLORS,
  EMOJIS,

  success(title, description) {
    return createBaseEmbed(COLORS.SUCCESS)
      .setTitle(`${EMOJIS.SUCCESS} ${title}`)
      .setDescription(description || null);
  },

  error(title, description) {
    return createBaseEmbed(COLORS.ERROR)
      .setTitle(`${EMOJIS.ERROR} ${title}`)
      .setDescription(description || null);
  },

  warning(title, description) {
    return createBaseEmbed(COLORS.WARNING)
      .setTitle(`${EMOJIS.WARNING} ${title}`)
      .setDescription(description || null);
  },

  info(title, description) {
    return createBaseEmbed(COLORS.YUKİORA)
      .setTitle(`${EMOJIS.YUKİORA} ${title}`)
      .setDescription(description || null);
  },

  /**
   * Kullanıcı Partner İstatistik Kartı (.stats / .partner)
   */
  stats({ user, daily, weekly, monthly, total, lastPartnerAt, rank = null }) {
    const embed = createBaseEmbed(COLORS.YUKİORA)
      .setTitle(`${EMOJIS.YUKİORA} YUKİORA • PARTNER SAYAÇ & İSTATİSTİK`)
      .setDescription(
        `${EMOJIS.STAFF_MEMBERS} **Kullanıcı:** <@${user.id}> (\`${user.username}\`)` +
        (rank ? `\n${EMOJIS.TROPHY} **Sunucu Sıralaması:** \`#${rank}\`` : '')
      )
      .addFields(
        { name: `${EMOJIS.CALENDAR} Bugün`, value: `${EMOJIS.ARROW} \`${daily}\` partner`, inline: true },
        { name: `${EMOJIS.CALENDAR} Bu Hafta`, value: `${EMOJIS.ARROW} \`${weekly}\` partner`, inline: true },
        { name: `${EMOJIS.CALENDAR} Bu Ay`, value: `${EMOJIS.ARROW} \`${monthly}\` partner`, inline: true },
        { name: `${EMOJIS.TROPHY} Toplam Geçerli Partner`, value: `${EMOJIS.ARROW} **${total}** partner`, inline: false },
        {
          name: `${EMOJIS.CLOCK} Son Partner İşlemi`,
          value: lastPartnerAt ? formatDateTime(lastPartnerAt) : 'Henüz işlem yapılmadı',
          inline: false
        }
      );

    if (user.displayAvatarURL) {
      embed.setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 }));
    }

    return embed;
  },

  /**
   * Otomatik Yeni Partner Sayaç Kartı (Partner kanalına metnin hemen ardına atılır)
   */
  partnerCounter({ user, stats, serverName, inviteCode }) {
    const embed = createBaseEmbed(COLORS.YUKİORA)
      .setTitle(`${EMOJIS.YUKİORA} Yeni Partnerlik Kaydedildi!`)
      .setDescription(
        `${EMOJIS.STAFF_MEMBERS} <@${user.id}> yetkilisi yeni bir partnerlik paylaştı.` +
        (serverName ? `\n> ${EMOJIS.LINK} **Sunucu:** \`${serverName}\`` : '')
      )
      .addFields(
        { name: `${EMOJIS.CALENDAR} Günlük`, value: `${EMOJIS.ARROW} **${stats.daily}**`, inline: true },
        { name: `${EMOJIS.CALENDAR} Haftalık`, value: `${EMOJIS.ARROW} **${stats.weekly}**`, inline: true },
        { name: `${EMOJIS.CALENDAR} Aylık`, value: `${EMOJIS.ARROW} **${stats.monthly}**`, inline: true },
        { name: `${EMOJIS.TROPHY} Toplam`, value: `${EMOJIS.ARROW} **${stats.total}**`, inline: true }
      );

    if (user.displayAvatarURL) {
      embed.setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 }));
    }

    return embed;
  },

  /**
   * Sıralama (Leaderboard) Kartı (.top / .sıralama)
   */
  leaderboard(periodTitle, rankings, userRankInfo = null) {
    const embed = createBaseEmbed(COLORS.YUKİORA)
      .setTitle(`${EMOJIS.TROPHY} YUKİORA PARTNER LİDERLİK TABLOSU`)
      .setDescription(`${EMOJIS.PIN} **Dönem:** \`${periodTitle.toUpperCase()}\``);

    if (!rankings || rankings.length === 0) {
      embed.addFields({
        name: 'Sıralama Boş',
        value: `${EMOJIS.HOURGLASS} Bu dönemde henüz kayıtlı partner işlemi bulunmamaktadır.`
      });
      return embed;
    }

    const medals = [EMOJIS.MEDAL_1, EMOJIS.MEDAL_2, EMOJIS.MEDAL_3];
    const lines = rankings.map((item, index) => {
      const medal = medals[index] || `**#${index + 1}**`;
      return `${medal} <@${item.user_id}> ➔ **${item.partner_count}** partner`;
    });

    embed.addFields({
      name: `${EMOJIS.CHART} En Çok Partner Yapanlar (Top 10)`,
      value: lines.join('\n')
    });

    if (userRankInfo) {
      embed.setFooter({ text: 'Yukiora Tech' });
    }

    return embed;
  },

  /**
   * Otomatik veya Manuel Rapor Kartı
   */
  report({ reportType, dateTitle, totalPartners, uniqueUsers, duplicateAttempts, invalidAttempts, pendingChecks, topUsers }) {
    const titleMap = {
      daily: 'GÜNLÜK PARTNER RAPORU',
      weekly: 'HAFTALIK PARTNER RAPORU',
      monthly: 'AYLIK PARTNER RAPORU'
    };

    const embed = createBaseEmbed(COLORS.REPORT)
      .setTitle(`${EMOJIS.REPORT_CHANNEL} YUKİORA • ${titleMap[reportType.toLowerCase()] || 'PARTNER RAPORU'}`)
      .setDescription(`${EMOJIS.CALENDAR} **Rapor Dönemi:** \`${dateTitle}\``)
      .addFields(
        {
          name: `${EMOJIS.CHART} Genel İstatistikler`,
          value: [
            `• ${EMOJIS.SUCCESS} **Geçerli Partner Sayısı:** \`${totalPartners}\``,
            `• ${EMOJIS.STAFF_MEMBERS} **Aktif Partner Yapan Üye:** \`${uniqueUsers}\``,
            `• ${EMOJIS.COOLDOWN} **Engellenen Tekrar Sayısı:** \`${duplicateAttempts}\``,
            `• ${EMOJIS.WARNING} **Geçersiz Davet Sayısı:** \`${invalidAttempts}\``,
            `• ${EMOJIS.STATUS_PENDING} **İnceleme Bekleyen Sunucu:** \`${pendingChecks}\``
          ].join('\n'),
          inline: false
        }
      );

    if (topUsers && topUsers.length > 0) {
      const medals = [EMOJIS.MEDAL_1, EMOJIS.MEDAL_2, EMOJIS.MEDAL_3];
      const topList = topUsers.slice(0, 10).map((u, i) => {
        const medal = medals[i] || `**${i + 1}.**`;
        return `${medal} <@${u.user_id}> — **${u.partner_count}** partner`;
      }).join('\n');

      embed.addFields({
        name: `${EMOJIS.TROPHY} Dönemin Yıldızları (Top 10)`,
        value: topList,
        inline: false
      });
    } else {
      embed.addFields({
        name: `${EMOJIS.TROPHY} Dönemin Yıldızları`,
        value: 'Bu dönemde henüz partner işlemi gerçekleştirilmedi.',
        inline: false
      });
    }

    return embed;
  },

  /**
   * Log Kanalı Denetim Kaydı
   */
  auditLog({ action, user, details, targetServer, color = COLORS.MUTED }) {
    const embed = createBaseEmbed(color)
      .setTitle(`${EMOJIS.SHIELD} Denetim Kaydı: ${action}`);

    if (user) {
      embed.addFields({ name: `${EMOJIS.STAFF_MEMBERS} İlgili Üye`, value: `<@${user.id || user}> (\`${user.id || user}\`)`, inline: true });
    }

    if (targetServer) {
      embed.addFields({ name: `${EMOJIS.LINK} Sunucu / Davet`, value: `\`${targetServer}\``, inline: true });
    }

    if (details) {
      embed.addFields({ name: `${EMOJIS.NOTE} Detaylar`, value: details, inline: false });
    }

    return embed;
  },

  /**
   * Genel Yardım Rehberi (.yardım / .help)
   */
  help() {
    return createBaseEmbed(COLORS.YUKİORA)
      .setTitle(`${EMOJIS.YUKİORA} YUKİORA PARTNER BOTU — KULLANIM KILAVUZU`)
      .setDescription(
        `Yukiora sunucusu için özel olarak optimize edilmiş partner takip, bekleme koruması ve yönetim botudur.\n\n` +
        `**Prefix:** \`.\` (Nokta)`
      )
      .addFields(
        {
          name: `${EMOJIS.STAFF_MEMBERS} Kullanıcı & Yetkili Komutları`,
          value: [
            `• \`.partnerstat [@üye/id]\`: **Yetkili Partner Menüsü!** (Günlük, haftalık, aylık partner listesi ve detayları)`,
            `• \`.stats\` veya \`.partner [@üye]\`: Genel partner sayılarını ve istatistik kartını görüntüler.`,
            `• \`.top\` veya \`.sıralama [günlük/haftalık/aylık/toplam]\`: Partner sıralamasını listeler.`,
            `• \`.yardım\` veya \`.help\`: Bu yardım menüsünü görüntüler.`
          ].join('\n')
        },
        {
          name: `${EMOJIS.SETTINGS} Yönetici & Yetkili Paneli`,
          value: [
            `• \`.partnerkur\`: **Interaktif Partner Karşılama Masası kurar!** (Yetkili Çağır & 4000 karakterlik Metin Gönder formu)`,
            `• \`.panel\` veya \`.ayar\`: **Yukiora Master Kontrol Paneli!**`,
            `  *Tüm kanalları, rolleri, yetkili üyeleri, notları, bekleme süresini ve raporları ID kopyalamadan tek ekrandan yönetmenizi sağlar.*`
          ].join('\n')
        },
        {
          name: `${EMOJIS.COOLDOWN} Tekrar Partner (Cooldown) Sistemi`,
          value: [
            `• Aynı sunucu 60 dakika (veya belirlenen süre) içinde tekrar paylaşılamaz.`,
            `• Süre dolmadan atılan mesajlar otomatik silinir ve kullanıcıya kalan süreyi dinamik bildiren geçici uyarı verilir.`
          ].join('\n')
        }
      );
  }
};

module.exports = embeds;
