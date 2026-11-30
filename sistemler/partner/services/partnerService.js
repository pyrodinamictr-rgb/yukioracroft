/**
 * Ana Partner İşlem Servisi
 * Partner mesajlarının doğrulanması, davet çözümlemesi, tekrar kontrolü,
 * veritabanı atomik kayıtları, uyarı ve log işlemlerini koordine eder.
 */

const logger = require('../utils/logger');
const embeds = require('../utils/embeds');
const { extractAllInvites } = require('../utils/inviteParser');
const { isAdmin, isExempt } = require('../utils/permissions');

class PartnerService {
  /**
   * @param {Object} params
   * @param {import('../database/database').getDatabase} params.db
   * @param {import('../database/repositories/partnerRepository')} params.partnerRepo
   * @param {import('../database/repositories/settingsRepository')} params.settingsRepo
   * @param {import('./duplicateService')} params.duplicateService
   * @param {import('./statisticsService')} [params.statisticsService]
   * @param {Object} [params.config]
   */
  constructor({ db, partnerRepo, settingsRepo, duplicateService, statisticsService, config }) {
    this.db = db;
    this.partnerRepo = partnerRepo;
    this.settingsRepo = settingsRepo;
    this.duplicateService = duplicateService;
    this.statisticsService = statisticsService;
    this.config = config || require('../config/env');
  }

  /**
   * Gelen bir Discord mesajını partner kurallarına göre inceler ve işler.
   * @param {import('discord.js').Message} message
   */
  async processMessage(message) {
    // Botların ve sistem mesajlarının yok sayılması
    if (message.author.bot || !message.guild) {
      return { handled: false, reason: 'BOT_OR_DM' };
    }

    const guildId = message.guild.id;

    // 1. KESİN KORUMA: Sistem Açık/Kapalı (Master Switch) Kontrolü
    // Sunucuda sistem aktif edilmemişse veya pasifse bot KESİNLİKLE hiçbir mesaja dokunmaz
    const isSystemActive = this.settingsRepo.get(
      guildId,
      'system_active',
      'false'
    ) === 'true';

    if (!isSystemActive) {
      return { handled: false, reason: 'SYSTEM_DISABLED' };
    }

    // 2. KESİN KORUMA: Partner Kanalı Kontrolü
    const partnerChannelId = this.settingsRepo.get(guildId, 'partner_channel_id') ||
      (this.config.GUILD_ID && guildId === this.config.GUILD_ID ? this.config.PARTNER_CHANNEL_ID : null);

    // Eğer partner kanalı ayarlanmamışsa VEYA mesaj belirlenen partner kanalında değilse (örn. genel sohbet)
    // KESİNLİKLE işlem yapma ve mesaja dokunma!
    if (!partnerChannelId || !partnerChannelId.trim() || message.channel.id !== partnerChannelId) {
      return { handled: false, reason: 'NOT_PARTNER_CHANNEL' };
    }

    // Aynı mesaj ID'sinin iki kez işlenmesini önle (Concurreny/Idempotency check)
    if (this.partnerRepo.hasMessageBeenProcessed(message.id)) {
      logger.warn(`Mesaj ID ${message.id} zaten işlenmiş, tekrar işlem engellendi.`);
      return { handled: false, reason: 'ALREADY_PROCESSED' };
    }

    const member = message.member || await message.guild.members.fetch(message.author.id).catch(() => null);
    const dynamicAdminRole = this.settingsRepo.get(guildId, 'admin_role_id', this.config.ADMIN_ROLE_ID);
    const dynamicStaffRole = this.settingsRepo.get(guildId, 'staff_role_id') || this.config.STAFF_ROLE_ID || '1529227615590678568';
    const dynamicAdminUsers = this.settingsRepo.get(guildId, 'admin_users');
    const userIsExempt = isExempt(member, dynamicAdminRole, dynamicAdminUsers, dynamicStaffRole);
    const userIsAdmin = isAdmin(member, dynamicAdminRole, dynamicAdminUsers, dynamicStaffRole);

    // Mesajdaki Discord davetlerini ayıkla
    const invites = extractAllInvites(message.content);

    // 1. DURUM: Davet bağlantısı yok
    if (invites.length === 0) {
      if (userIsExempt) {
        // Yetkililerin sohbete veya duyuruya izin veren muafiyeti (silinmez, sayılmaz)
        return { handled: true, status: 'EXEMPT_NON_PARTNER' };
      }

      // Normal kullanıcı partner kanalına davetsiz mesaj atamaz
      await this._handleInvalidMessage(message, 'Mesajınızda geçerli bir Discord davet bağlantısı bulunamadı.');
      return { handled: true, status: 'NO_INVITE_FOUND' };
    }

    // 2. DURUM: Davet bulundu, ilk daveti esas al
    const targetInvite = invites[0];
    const inviteCode = targetInvite.normalizedCode;
    const inviteUrl = targetInvite.url;

    // Discord API üzerinden daveti doğrula ve karşı sunucu ID'sini almaya çalış
    let externalGuildId = null;
    let serverName = null;
    let isInviteResolvable = true;

    try {
      const fetchedInvite = await message.client.fetchInvite(targetInvite.code);
      if (fetchedInvite && fetchedInvite.guild) {
        externalGuildId = fetchedInvite.guild.id;
        serverName = fetchedInvite.guild.name;
      }
    } catch (err) {
      // 404 Unknown Invite vb.
      if (err.code === 10006 || err.status === 404) {
        isInviteResolvable = false;
      } else {
        // Rate limit veya geçici ağ hatası durumunda daveti tamamen reddetmeyip kontrollü incelemeye alıyoruz
        logger.warn(`Discord API davet sorgulama uyarısı (${inviteCode}): ${err.message}`);
      }
    }

    // Eğer davet Discord API'sinde kesinlikle geçersizse/süresi dolmuşsa
    if (!isInviteResolvable) {
      this.partnerRepo.createEvent({
        guildId,
        userId: message.author.id,
        messageId: message.id,
        inviteCode,
        eventType: 'PARTNER_SUBMISSION',
        result: 'INVALID_INVITE',
        createdAt: message.createdTimestamp || Date.now()
      });

      await this._handleInvalidMessage(
        message,
        'Gönderilen Discord davet bağlantısı geçersiz, süresi dolmuş veya ulaşılamıyor.'
      );

      this._sendLog(message.guild, {
        action: 'Geçersiz Davet Reddedildi',
        user: message.author,
        targetServer: inviteCode,
        details: 'Geçersiz veya süresi dolmuş davet bağlantısı paylaşıldı ve mesaj silindi.',
        isAudit: true
      });

      return { handled: true, status: 'INVALID_INVITE' };
    }

    // 3. DURUM: Tekrar Partner (Duplicate Cooldown) Kontrolü
    const dynamicCooldown = this.settingsRepo.get(guildId, 'duplicate_window_minutes', String(this.config.DUPLICATE_WINDOW_MINUTES || 60));
    const duplicateCheck = this.duplicateService.checkDuplicate({
      guildId,
      inviteCode,
      externalGuildId,
      currentTime: message.createdTimestamp || Date.now(),
      customMinutes: dynamicCooldown ? parseInt(dynamicCooldown, 10) : null
    });

    if (duplicateCheck.isDuplicate) {
      // Tekrar denemesini veritabanına DUPLICATE olarak kaydet (istatistiğe dahil edilmez)
      this.partnerRepo.createEvent({
        guildId,
        userId: message.author.id,
        messageId: message.id,
        inviteCode,
        eventType: 'PARTNER_SUBMISSION',
        result: 'DUPLICATE',
        createdAt: message.createdTimestamp || Date.now()
      });

      // Mesajı sil ve kalan süreyi dinamik bildir
      const warningText = `Bu partner henüz bekleme süresini doldurmadı. Mesajın silindi ve partner sayına eklenmedi.\n${embeds.EMOJIS.COOLDOWN} **Kalan bekleme süresi:** ${duplicateCheck.remainingFormatted}`;
      await this._handleInvalidMessage(message, warningText);

      this._sendLog(message.guild, {
        action: 'Tekrar Partner Engellendi',
        user: message.author,
        targetServer: serverName ? `${serverName} (${inviteCode})` : inviteCode,
        details: `Bekleme süresi dolmadan paylaşım yapıldı. Kalan süre: ${duplicateCheck.remainingFormatted}`,
        isAudit: true
      });

      return {
        handled: true,
        status: 'DUPLICATE',
        remainingMs: duplicateCheck.remainingMs,
        remainingFormatted: duplicateCheck.remainingFormatted
      };
    }

    // 4. DURUM: YALNIZCA PARTNER YETKİLİLERİ SAYILIR (Kritik Kural)
    // Partnere gelen harici temsilciler/misafirler yetkili partner istatistiğine KESİNLİKLE dahil edilmez!
    let eventResult = 'SUCCESS';
    let isCounted = true;

    if (!userIsAdmin) {
      // Kullanıcı partner yetkilisi rolüne veya yönetici haklarına sahip değil (Partnere gelen misafir)
      eventResult = 'GUEST';
      isCounted = false;
    }

    // Karşı sunucunun daha önce kaydı var mı? (NEW_PARTNER vs EXISTING_PARTNER ayrımı)
    const existingServer = this.partnerRepo.findServerByInvite(guildId, inviteCode) ||
      (externalGuildId ? this.partnerRepo.findServerByExternalGuildId(guildId, externalGuildId) : null);

    const partnerType = existingServer ? 'EXISTING_PARTNER' : 'NEW_PARTNER';
    const serverStatus = existingServer ? existingServer.status : (externalGuildId ? 'PRESENT' : 'PENDING_CHECK');

    // Atomik Veritabanı Kaydı (Transaction ile eş zamanlı çift kayıt önlenir)
    const runTransaction = this.db.transaction(() => {
      const server = this.partnerRepo.upsertPartnerServer({
        guildId,
        inviteCode,
        inviteUrl,
        externalGuildId,
        serverName,
        status: serverStatus,
        userId: message.author.id,
        timestamp: message.createdTimestamp || Date.now()
      });

      this.partnerRepo.createEvent({
        guildId,
        partnerServerId: server.id,
        userId: message.author.id,
        messageId: message.id,
        inviteCode,
        eventType: 'PARTNER_SUBMISSION',
        result: eventResult,
        createdAt: message.createdTimestamp || Date.now()
      });

      return server;
    });

    const recordedServer = runTransaction();

    // Mesaja onay emojisi bırak (Özel Yukiora Çiçeği)
    try {
      await message.react(embeds.EMOJIS.YUKİORA).catch(async () => {
        await message.react('1561703731815256154').catch(() => null);
      });
    } catch (reactErr) {
      logger.debug(`Onay emojisi eklenemedi: ${reactErr.message}`);
    }

    // Partner Kanalına Sayaç Kartını Gönder
    try {
      if (this.statisticsService && isCounted) {
        const userStats = this.statisticsService.getUserStats(guildId, message.author.id);
        const counterEmbed = embeds.partnerCounter({
          user: message.author,
          stats: userStats,
          serverName: serverName,
          inviteCode: inviteCode
        });
        await message.channel.send({ embeds: [counterEmbed] }).catch((err) => {
          logger.warn(`[PARTNER_SERVICE] Sayaç embedi gönderilemedi: ${err.message}`);
        });
      }
    } catch (countErr) {
      logger.warn(`[PARTNER_SERVICE] Sayaç embed oluşturma hatası: ${countErr.message}`);
    }

    // Denetim logu gönder
    this._sendLog(message.guild, {
      action: isCounted ? 'Yeni Geçerli Partner' : 'Yetkili Partneri (Sayılmadı)',
      user: message.author,
      targetServer: serverName ? `${serverName} (${inviteCode})` : inviteCode,
      details: [
        `• **Durum:** ${isCounted ? `${embeds.EMOJIS.SUCCESS} Geçerli Sayıldı` : `${embeds.EMOJIS.INFO} Yetkili Muafiyeti (İstatistiğe eklenmedi)`}`,
        `• **Partner Türü:** ${partnerType === 'NEW_PARTNER' ? `${embeds.EMOJIS.SPARKLE} İlk Kez Partner Yapıldı` : `${embeds.EMOJIS.REFRESH} Yeniden Partner Yapıldı`}`,
        `• **Sunucu Durumu:** \`${serverStatus}\``
      ].join('\n'),
      color: embeds.COLORS.SUCCESS
    });

    return {
      handled: true,
      status: eventResult,
      isCounted,
      partnerType,
      server: recordedServer
    };
  }

  /**
   * Geçersiz mesajları siler ve kullanıcıya kendi kendini silen uyarı gönderir.
   */
  async _handleInvalidMessage(message, reasonText) {
    const autoDelete = this.settingsRepo.get(message.guild.id, 'auto_delete_invalid', String(this.config.AUTO_DELETE_INVALID)) !== 'false';
    const deleteSeconds = parseInt(this.settingsRepo.get(message.guild.id, 'warning_delete_seconds', String(this.config.WARNING_DELETE_SECONDS)), 10) || 10;

    // Mesajı silme denemesi
    if (autoDelete) {
      try {
        if (message.deletable) {
          await message.delete();
        }
      } catch (err) {
        logger.warn(`Mesaj silinirken hata oluştu (Yetki eksik olabilir): ${err.message}`);
      }
    }

    // Kanala geçici uyarı gönderme
    try {
      const warnEmbed = embeds.warning('Partner Mesajı Uyarısı', `<@${message.author.id}>, ${reasonText}`);
      const warnMsg = await message.channel.send({ embeds: [warnEmbed] });

      // Belirtilen süre sonra uyarıyı sil (Kanalda spam oluşmasını önler)
      setTimeout(async () => {
        try {
          if (warnMsg.deletable) {
            await warnMsg.delete();
          }
        } catch {
          // Zaten silinmişse veya kanal kapatılmışsa hata fırlatma
        }
      }, deleteSeconds * 1000);
    } catch (err) {
      logger.error(`Uyarı mesajı gönderilemedi: ${err.message}`);
    }
  }

  /**
   * Log veya Denetim kanalına kayıt gönderir.
   */
  async _sendLog(guild, { action, user, targetServer, details, color, isAudit = false }) {
    try {
      const channelId = isAudit
        ? (this.settingsRepo.get(guild.id, 'audit_channel_id') || this.settingsRepo.get(guild.id, 'log_channel_id', this.config.LOG_CHANNEL_ID))
        : this.settingsRepo.get(guild.id, 'log_channel_id', this.config.LOG_CHANNEL_ID);

      if (!channelId) return;

      const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) return;

      const embed = embeds.auditLog({ action, user, targetServer, details, color });
      await channel.send({ embeds: [embed] });
    } catch (err) {
      logger.error(`Log/Denetim kanalına mesaj gönderilemedi: ${err.message}`);
    }
  }
}

module.exports = PartnerService;
