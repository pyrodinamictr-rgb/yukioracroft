const { EMOJILER } = require('../../emojiler.js');
/**
 * Partner Desk Service
 * .partnerkur komutu, Karşılama Masası, Yetkili Çağırma ve Metin Onaylama akışını yönetir.
 */

const path = require('path');
const fs = require('fs');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  AttachmentBuilder
} = require('discord.js');

const logger = require('../utils/logger');
const embeds = require('../utils/embeds');
const { EMOJIS } = require('../utils/emojis');
const { isAdmin } = require('../utils/permissions');
const inviteParser = require('../utils/inviteParser');

const DEFAULT_OUR_PARTNER_TEXT = `⠀_ _
⠀⠀⠀⠀🌸 ︵ ◞[࣪ ִֶָ☾.](https://cdn.discordapp.com/attachments/1532095269653713066/1551595644592853142/68461b1d96bac38bf28f6935831abe69.gif?ex=6ab3344c&is=6ab1e2cc&hm=adb94a6667094ba8985997895c51edf569ec916be029d6690b5cf6fc42b99e39&)  **[⎯⎯ Y U K I O R A ⎯⎯](<https://discord.gg/yukiora>)**  ゛🍥
⠀⠀⠀  ⠀  ⠀⌅ ᨀ \`🍡\`  sohbet • anime • manga  ✨
⠀⠀⠀  ⠀  ⠀\`📜\` ꒱ anime ve manga sohbetleri ⊹
-# _ _  \`☕\` ꒱ sıcak ve seviyeli ortam ⊹
⠀⠀⠀⠀\`⚙️\` ꒱ geliştirilmiş altyapı ve sistemler ⊹
-# _ _  \`🛡️\` ꒱ aktif ve ilgili yetkili kadrosu ⊹
⠀⠀⠀⠀\`🎮\` ꒱ eğlence, müzik ve etkinlikler ⊹
⠀⠀ᨀ                           ᨀ
> ⠀   ⠀  ⟢ *@everyone & @here*
⠀_ _`;

async function safeReply(interaction, payload) {
  if (interaction.deferred || interaction.replied) {
    if (typeof interaction.editReply === 'function') {
      return await interaction.editReply(payload);
    }
    if (typeof interaction.followUp === 'function') {
      return await interaction.followUp(payload);
    }
  }
  if (typeof interaction.reply === 'function') {
    return await interaction.reply(payload);
  }
  if (typeof interaction.editReply === 'function') {
    return await interaction.editReply(payload);
  }
}

class PartnerDeskService {
  /**
   * @param {Object} params
   * @param {import('../database/repositories/pendingPartnerRepository')} params.pendingPartnerRepo
   * @param {import('../database/repositories/partnerRepository')} params.partnerRepo
   * @param {import('../database/repositories/settingsRepository')} params.settingsRepo
   * @param {import('./duplicateService')} params.duplicateService
   * @param {import('./partnerService')} params.partnerService
   * @param {import('./statisticsService')} [params.statisticsService]
   * @param {Object} [params.config]
   */
  constructor({
    pendingPartnerRepo,
    partnerRepo,
    settingsRepo,
    duplicateService,
    partnerService,
    statisticsService,
    config
  }) {
    this.pendingPartnerRepo = pendingPartnerRepo;
    this.partnerRepo = partnerRepo;
    this.settingsRepo = settingsRepo;
    this.duplicateService = duplicateService;
    this.partnerService = partnerService;
    this.statisticsService = statisticsService;
    this.config = config || {};

    // Yetkili çağırma anti-spam haritası (kullanıcı ID -> son çağırma zamanı)
    this.callStaffCooldowns = new Map();
  }

  /**
   * Karşılama Masası (Reception Desk) mesaj içeriğini ve butonlarını üretir.
   * @param {string} guildId
   */
  buildDeskMessage(guildId) {
    const deskGifPath = path.resolve(__dirname, '../assets/yukiorapartner.gif');
    const rootGifPath = path.resolve(__dirname, '../../assets/yukiorapartner.gif');
    const targetGif = fs.existsSync(deskGifPath) ? deskGifPath : (fs.existsSync(rootGifPath) ? rootGifPath : null);

    const embed = new EmbedBuilder()
      .setColor('#FF77A9')
      .setTitle(`${EMOJIS.YUKİORA} Yukiora Design • Partnerlik`)
      .setDescription(
        `Yukiora topluluğuna hoş geldiniz! Sunucularımız arasındaki bağı güçlendirmek, ortak bir kitle köprüsü kurmak ve karşılıklı büyümeyi desteklemek adına partnerlik başvurularını bu masa üzerinden karşılıyoruz.\n\n` +
        `İş birliği sürecinizi en rahat ve hızlı şekilde tamamlayabilmeniz için iki farklı yöntem sunuyoruz:\n\n` +
        `${EMOJIS.BELL} **Yetkili ile Görüş (Çağrı Bırak):**\n` +
        `Özel şartları konuşmak, sunucu detaylarını aktarmak veya sorularınızı iletmek için yetkili ekibimize doğrudan çağrı bırakabilirsiniz.\n\n` +
        `${EMOJIS.NOTE} **Doğrudan Başvuru (Metin Gönder):**\n` +
        `Beklemeden işlem yapmak isterseniz; sunucunuzun tanıtım metnini ve sınırsız davet bağlantısını doğrudan iletebilirsiniz. Ekibimiz içeriği inceleyip onayladığı anda partner kanalımızda otomatik olarak yayına alınacaktır.\n\n` +
        `──────────────────────────────────\n` +
        `**Başvuru Öncesi Bilgilendirme:**\n` +
        `• Tanıtım metninizde geçerli ve süresiz bir Discord davet bağlantısı bulunmalıdır.\n` +
        `• Karşılıklı saygı ve Discord Topluluk Kuralları esastır.\n` +
        `• Başvurunuz sonuçlandığında botumuz özel mesaj ile sizi bilgilendirecektir.`
      )
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    const files = [];
    if (targetGif) {
      files.push(new AttachmentBuilder(targetGif, { name: 'yukiorapartner.gif' }));
      embed.setImage('attachment://yukiorapartner.gif');
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('desk_call_staff')
        .setLabel('Yetkili Çağır')
        .setStyle(ButtonStyle.Primary)
        .setEmoji(EMOJIS.BELL),
      new ButtonBuilder()
        .setCustomId('desk_submit_modal')
        .setLabel('Partner Metnini İlet')
        .setStyle(ButtonStyle.Success)
        .setEmoji(EMOJIS.NOTE)
    );

    const payload = {
      embeds: [embed],
      components: [row]
    };

    if (files.length > 0) {
      payload.files = files;
    }

    return payload;
  }

  /**
   * "Yetkili Çağır" butonuna basıldığında tetiklenir.
   * @param {import('discord.js').ButtonInteraction} interaction
   */
  async handleCallStaff(interaction) {
    const userId = interaction.user.id;
    const guildId = interaction.guild.id;
    const now = Date.now();
    const cooldownTime = 5 * 60 * 1000; // 5 dakika anti-spam

    if (this.callStaffCooldowns.has(userId)) {
      const lastCall = this.callStaffCooldowns.get(userId);
      const diff = now - lastCall;
      if (diff < cooldownTime) {
        const remainingSeconds = Math.ceil((cooldownTime - diff) / 1000);
        return safeReply(interaction, {
          content: `${EMOJIS.COOLDOWN} **Zaten kısa süre önce yetkili çağırdınız!** Lütfen **${remainingSeconds} saniye** sonra tekrar deneyin.`,
          ephemeral: true
        });
      }
    }

    this.callStaffCooldowns.set(userId, now);

    // Bildirilecek kanal ve rol (Partner yetkilisi rolü: 1529227615590678568)
    const staffRoleId = this.settingsRepo.get(guildId, 'staff_role_id') ||
                         this.config.STAFF_ROLE_ID ||
                         '1529227615590678568';
    const callStaffChannelId = this.settingsRepo.get(guildId, 'call_staff_channel_id') ||
                               this.settingsRepo.get(guildId, 'log_channel_id') ||
                               this.settingsRepo.get(guildId, 'report_channel_id') ||
                               this.config.LOG_CHANNEL_ID ||
                               this.config.REPORT_CHANNEL_ID;

    const alertEmbed = new EmbedBuilder()
      .setColor('#FFAA00')
      .setTitle(`${EMOJIS.BELL} Partner Yetkili Çağrısı!`)
      .setDescription(
        `**Temsilci:** <@${userId}> (\`${interaction.user.tag}\`)\n` +
        `**Kanal:** <#${interaction.channelId}>\n` +
        `**Tarih:** <t:${Math.floor(now / 1000)}:F> (<t:${Math.floor(now / 1000)}:R>)`
      )
      .addFields(
        { name: 'Sorumlu Yetkili Rolü', value: `<@&${staffRoleId}>`, inline: true }
      )
      .setFooter({ text: 'Yukiora Tech' });

    let notified = false;
    if (callStaffChannelId) {
      const channel = interaction.guild.channels.cache.get(callStaffChannelId) || await interaction.guild.channels.fetch(callStaffChannelId).catch(() => null);
      if (channel && channel.isTextBased()) {
        const rolePing = staffRoleId ? `<@&${staffRoleId}> ` : '';
        await channel.send({
          content: `${rolePing}${EMOJIS.BELL} **Yeni partner yetkili çağrısı!**`,
          embeds: [alertEmbed],
          allowedMentions: { roles: staffRoleId ? [staffRoleId] : [] }
        }).catch(() => null);
        notified = true;
      }
    }

    if (!notified) {
      const currentChannel = interaction.channel || await interaction.guild.channels.fetch(interaction.channelId).catch(() => null);
      if (currentChannel && typeof currentChannel.send === 'function') {
        const rolePing = staffRoleId ? `<@&${staffRoleId}> ` : '';
        const pingMsg = await currentChannel.send({
          content: `${rolePing}${EMOJIS.BELL} <@${userId}> adlı partner temsilcisi yetkili bekliyor!`,
          allowedMentions: { roles: staffRoleId ? [staffRoleId] : [] }
        }).catch(() => null);
        if (pingMsg && typeof pingMsg.delete === 'function') {
          setTimeout(() => pingMsg.delete().catch(() => null), 30000);
        }
      }
    }

    return safeReply(interaction, {
      content: `${EMOJIS.SUCCESS} **Partner yetkililerimiz bilgilendirildi!** Lütfen bu kanalda kısa bir süre bekleyin, uygun olan sorumlumuz sizinle ilgilenecektir. ${EMOJIS.YUKİORA_PARTNER_GIF}`,
      ephemeral: true
    });
  }

  /**
   * "Partner Metnini Gönder" butonuna basıldığında Modal açar.
   * Davet alanı kaldırılmış olup tüm içerik tek panelde maksimum 4000 karakter sınırıyla toplanmıştır.
   * @param {import('discord.js').ButtonInteraction} interaction
   */
  async handleOpenSubmitModal(interaction) {
    const modal = new ModalBuilder()
      .setCustomId('desk_modal_partner_text')
      .setTitle('Yukiora Partner Metni İlet');

    const textInput = new TextInputBuilder()
      .setCustomId('desk_input_content')
      .setLabel('Partner Tanıtım Metniniz & Davet')
      .setPlaceholder('Sunucunuzun tanıtım metnini ve sınırsız Discord davet bağlantısını buraya yapıştırın...')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(4000)
      .setRequired(true);

    const row = new ActionRowBuilder().addComponents(textInput);
    modal.addComponents(row);
    await interaction.showModal(modal);
  }

  /**
   * Modal gönderildiğinde başvuruyu doğrular, kaydeder ve yetkili onayına sunar.
   * @param {import('discord.js').ModalSubmitInteraction} interaction
   */
  async handleModalSubmit(interaction) {
    const guildId = interaction.guild.id;
    const submittedText = interaction.fields.getTextInputValue('desk_input_content').trim();

    // 1. Davet bağlantısını metin içerisinden ayrıştır
    const invites = inviteParser.extractAllInvites(submittedText);

    if (invites.length === 0) {
      return safeReply(interaction, {
        content: `${EMOJIS.ERROR} **Metninizin içerisinde geçerli bir Discord davet bağlantısı bulunamadı!**\nLütfen tanıtım metniniz içerisine sunucunuza ait geçerli bir \`discord.gg/davet\` bağlantısı ekleyerek tekrar gönderin.`,
        ephemeral: true
      });
    }

    const firstInvite = invites[0];
    const inviteCode = firstInvite.code;

    // 2. Cooldown ve Duplicate Kontrolü
    const dynamicCooldown = this.settingsRepo.get(guildId, 'duplicate_window_minutes', String(this.config.DUPLICATE_WINDOW_MINUTES || 60));
    const duplicateCheck = this.duplicateService.checkDuplicate({
      guildId,
      inviteCode,
      customMinutes: dynamicCooldown ? parseInt(dynamicCooldown, 10) : null
    });
    if (duplicateCheck.isDuplicate) {
      return safeReply(interaction, {
        content: `${EMOJIS.WARNING} **Bu sunucu son ${dynamicCooldown || 60} dakika içinde zaten partner yapılmış!**\nKalan bekleme süresi: **${duplicateCheck.remainingFormatted}**. Süre dolmadan tekrar başvuru yapılamaz.`,
        ephemeral: true
      });
    }

    // 3. Sunucu bilgisini Discord API'sinden çekmeye çalış (Opsiyonel)
    let serverName = null;
    try {
      const inviteData = await interaction.client.fetchInvite(inviteCode).catch(() => null);
      if (inviteData && inviteData.guild) {
        serverName = inviteData.guild.name;
      }
    } catch (_) {}

    // 4. Veritabanına kaydet
    const pendingId = this.pendingPartnerRepo.create({
      guild_id: guildId,
      applicant_id: interaction.user.id,
      applicant_tag: interaction.user.tag,
      invite_code: inviteCode,
      invite_url: firstInvite.url,
      server_name: serverName,
      partner_text: submittedText
    });

    // 5. Yetkili inceleme kanalına gönder (Partner Onay Kanalı)
    const reviewChannelId = this.settingsRepo.get(guildId, 'partner_onay_channel_id') ||
                            this.settingsRepo.get(guildId, 'review_channel_id') ||
                            (guildId === '1524712653606490223' ? '1563965138581725334' : null) ||
                            this.settingsRepo.get(guildId, 'log_channel_id') ||
                            this.settingsRepo.get(guildId, 'report_channel_id') ||
                            this.config.LOG_CHANNEL_ID ||
                            this.config.REPORT_CHANNEL_ID ||
                            interaction.channelId;

    const staffRoleId = this.settingsRepo.get(guildId, 'staff_role_id') ||
                         this.config.STAFF_ROLE_ID ||
                         '1529227615590678568';
    const rolePing = staffRoleId ? `<@&${staffRoleId}> ` : '';

    const reviewChannel = interaction.guild?.channels?.cache?.get(reviewChannelId) || await interaction.guild?.channels?.fetch(reviewChannelId).catch(() => null);
    let reviewMessageId = null;

    if (reviewChannel && reviewChannel.isTextBased()) {
      const reviewEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJIS.NOTE} Yeni Partner Metni Onay Talebi (#${pendingId})`)
        .setDescription(
          `**Temsilci:** <@${interaction.user.id}> (\`${interaction.user.tag}\`)\n` +
          `**Sunucu:** **${serverName || 'Bilinmiyor'}**\n` +
          `**Davet:** ${firstInvite.url}\n` +
          `**Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>\n\n` +
          `**Gönderilen Tanıtım Metni:**\n` +
          `\`\`\`\n${submittedText.length > 1800 ? submittedText.slice(0, 1800) + '... (metin devam ediyor)' : submittedText}\n\`\`\``
        )
        .addFields(
          { name: 'Sorumlu Yetkili Rolü', value: staffRoleId ? `<@&${staffRoleId}>` : 'Belirlenmedi', inline: true }
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

      const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`desk_approve_${pendingId}`)
          .setLabel('Onayla ve Paylaş')
          .setStyle(ButtonStyle.Success)
          .setEmoji(EMOJIS.CHECK_BOX),
        new ButtonBuilder()
          .setCustomId(`desk_reject_${pendingId}`)
          .setLabel('Reddet')
          .setStyle(ButtonStyle.Danger)
          .setEmoji(EMOJIS.ERROR)
      );

      const reviewMsg = await reviewChannel.send({
        content: `${rolePing}${EMOJIS.SPARKLE} **İnceleme Bekleyen Yeni Partner Metni Var! Lütfen onaylayın veya reddedin:**`,
        embeds: [reviewEmbed],
        components: [actionRow],
        allowedMentions: { roles: staffRoleId ? [staffRoleId] : [] }
      }).catch(err => {
        logger.error(`[PARTNER_DESK] İnceleme mesajı gönderilemedi: ${err.message}`);
        return null;
      });

      if (reviewMsg) {
        reviewMessageId = reviewMsg.id;
        this.pendingPartnerRepo.updateReviewMessage(pendingId, reviewChannelId, reviewMessageId);
      }
    }

    // 6. Başvuru yapan kullanıcının DM'ine sunucumuzun partner tanıtım metnini ilet
    const ourPartnerText = this.settingsRepo.get(guildId, 'server_partner_text') || DEFAULT_OUR_PARTNER_TEXT;
    let dmSent = false;
    try {
      await interaction.user.send({
        content: `🌸 **Merhaba!** \`${interaction.guild.name}\` sunucusuna yaptığınız partnerlik başvurusu için teşekkür ederiz.\n\nSizin sunucunuzda paylaşılmak üzere **bizim partner tanıtım metnimiz:**\n\n${ourPartnerText}`
      });
      dmSent = true;
    } catch (dmErr) {
      logger.warn(`[PARTNER_DESK] ${interaction.user.tag} kullanıcısına DM ile partner metni iletilemedi: ${dmErr.message}`);
    }

    let replyMsg = `${EMOJIS.SUCCESS} **Partner tanıtım metniniz başarıyla yetkili onayına gönderildi!**\n`;
    if (dmSent) {
      replyMsg += `📩 **Bizim partner tanıtım metnimiz özel mesajınıza (DM) gönderildi!** Lütfen kendi sunucunuzda paylaşın.\n`;
    } else {
      replyMsg += `${EMOJILER.uyari || '⚠️'} **Özel mesajlarınız (DM) kapalı olduğu için metnimiz DM kutunuza iletilemedi.** Lütfen aşağıdaki metnimizi kopyalayıp sunucunuzda paylaşın:\n\n${ourPartnerText}\n\n`;
    }
    replyMsg += `Yetkili ekibimiz başvurunuzu kontrol edip onayladığında partner kanalımızda otomatik yayına alınacaktır. İlginiz için teşekkür ederiz! ${EMOJIS.YUKİORA_PARTNER_GIF}`;

    return safeReply(interaction, {
      content: replyMsg,
      ephemeral: true
    });
  }

  /**
   * Yetkili "Onayla ve Paylaş" butonuna bastığında çalışır.
   * @param {import('discord.js').ButtonInteraction} interaction
   * @param {number|string} pendingId
   */
  async handleReviewApproval(interaction, pendingId) {
    const guildId = interaction.guild.id;
    const member = interaction.member;
    const adminRoleId = this.settingsRepo.get(guildId, 'admin_role_id') || this.config.ADMIN_ROLE_ID;
    const staffRoleId = this.settingsRepo.get(guildId, 'staff_role_id');
    const adminUsers = this.settingsRepo.get(guildId, 'admin_users');

    // Yetki kontrolü (Yönetici veya Partner Yetkilisi)
    if (!isAdmin(member, adminRoleId, adminUsers, staffRoleId)) {
      return safeReply(interaction, {
        content: `${EMOJIS.ERROR} Bu işlemi yalnızca yetkili partner ekibi gerçekleştirebilir.`,
        ephemeral: true
      });
    }

    const pending = this.pendingPartnerRepo.findById(pendingId);
    if (!pending) {
      return safeReply(interaction, {
        content: `${EMOJIS.ERROR} Başvuru kaydı bulunamadı.`,
        ephemeral: true
      });
    }

    if (pending.status !== 'PENDING') {
      return safeReply(interaction, {
        content: `${EMOJIS.WARNING} Bu başvuru zaten sonuçlandırılmış: **${pending.status}**`,
        ephemeral: true
      });
    }

    // Hedef partner kanalını bul
    const partnerChannelId = this.settingsRepo.get(guildId, 'partner_channel_id') || this.config.PARTNER_CHANNEL_ID;
    if (!partnerChannelId) {
      return safeReply(interaction, {
        content: `${EMOJIS.ERROR} Partner kanalı yapılandırılmamış! Lütfen önce \`.panel\` komutundan partner kanalını belirleyin.`,
        ephemeral: true
      });
    }

    const partnerChannel = interaction.guild.channels.cache.get(partnerChannelId) || await interaction.guild.channels.fetch(partnerChannelId).catch(() => null);
    if (!partnerChannel || !partnerChannel.isTextBased()) {
      return safeReply(interaction, {
        content: `${EMOJIS.ERROR} Belirtilen partner kanalı (<#${partnerChannelId}>) bulunamadı veya bir metin kanalı değil.`,
        ephemeral: true
      });
    }

    await interaction.deferUpdate().catch(() => null);

    // 1. Metni Partner Kanalında Paylaş (2000 karakter sınırına göre otomatik bölme)
    let postedMsg;
    try {
      if (pending.partner_text.length <= 2000) {
        postedMsg = await partnerChannel.send({
          content: pending.partner_text
        });
      } else {
        const chunks = [];
        let text = pending.partner_text;
        while (text.length > 0) {
          chunks.push(text.slice(0, 2000));
          text = text.slice(2000);
        }
        for (const chunk of chunks) {
          postedMsg = await partnerChannel.send({ content: chunk });
        }
      }
    } catch (sendErr) {
      logger.error(`[PARTNER_DESK] Metin partner kanalına gönderilemedi: ${sendErr.message}`);
      return interaction.followUp({
        content: `${EMOJIS.ERROR} Metin partner kanalına atılırken hata oluştu: ${sendErr.message}`,
        ephemeral: true
      });
    }

    // 2. Veritabanına Partner Olarak Kaydet (İstatistikler artsın)
    try {
      const partnerServer = this.partnerRepo.upsertPartnerServer({
        guildId,
        inviteCode: pending.invite_code,
        inviteUrl: pending.invite_url,
        serverName: pending.server_name,
        status: 'PRESENT',
        createdBy: pending.applicant_id
      });

      // 1. Onaylayan yetkiliye (+1) partner puanı/sayısı işlenir (SADECE PARTNER YETKİLİSİ SAYILIR)
      this.partnerRepo.recordEvent({
        guildId,
        partnerServerId: partnerServer ? partnerServer.id : null,
        userId: interaction.user.id,
        messageId: postedMsg.id,
        inviteCode: pending.invite_code,
        eventType: 'PARTNER_DESK_REVIEWED',
        result: 'SUCCESS'
      });

      // 2. Başvuran misafir / temsilci (Partnere gelen kullanıcı - İstatistiğe ve yetkili sıralamasına DAHİL EDİLMEZ)
      this.partnerRepo.recordEvent({
        guildId,
        partnerServerId: partnerServer ? partnerServer.id : null,
        userId: pending.applicant_id,
        messageId: `${postedMsg.id}_applicant`,
        inviteCode: pending.invite_code,
        eventType: 'PARTNER_DESK_APPLICANT',
        result: 'GUEST'
      });

      // Mesaja onay emojisi ekle (Özel Çiçek)
      if (postedMsg && typeof postedMsg.react === 'function') {
        await postedMsg.react(EMOJIS.YUKİORA).catch(async () => {
          await postedMsg.react('1561703731815256154').catch(() => null);
        });
      }
    } catch (dbErr) {
      logger.warn(`[PARTNER_DESK] İstatistik kaydı oluşturulurken uyarı: ${dbErr.message}`);
    }

    // 2.5. Partner Kanalına Onaylayan Yetkilinin Sayaç Kartını Gönder
    try {
      if (this.statisticsService && partnerChannel) {
        const staffStats = this.statisticsService.getUserStats(guildId, interaction.user.id);
        const counterEmbed = embeds.partnerCounter({
          user: interaction.user,
          stats: staffStats,
          serverName: pending.server_name,
          inviteCode: pending.invite_code
        });
        await partnerChannel.send({ embeds: [counterEmbed] }).catch((cntErr) => {
          logger.warn(`[PARTNER_DESK] Sayaç embedi kanala gönderilemedi: ${cntErr.message}`);
        });
      }
    } catch (countErr) {
      logger.warn(`[PARTNER_DESK] Sayaç embed oluşturma hatası: ${countErr.message}`);
    }

    // 3. Başvuruyu onayla
    this.pendingPartnerRepo.approve(pendingId, interaction.user.tag, postedMsg.id);

    // 4. Partner Onay Kanalındaki Başvuru Mesajını Sil
    try {
      if (interaction.message && typeof interaction.message.delete === 'function') {
        await interaction.message.delete().catch(() => null);
      }
    } catch (delErr) {
      logger.warn(`[PARTNER_DESK] Onay mesajı silinirken hata: ${delErr.message}`);
    }

    // 5. Partner Log Kanalına Bildirim ve Yetkili Etiketi Gönder
    try {
      const logChannelId = this.settingsRepo.get(guildId, 'log_channel_id') ||
                           (guildId === '1524712653606490223' ? '1563963508897480784' : null) ||
                           this.config.LOG_CHANNEL_ID;

      if (logChannelId) {
        const logChannel = interaction.guild?.channels?.cache?.get(logChannelId) ||
                           await interaction.guild?.channels?.fetch(logChannelId).catch(() => null);

        if (logChannel && logChannel.isTextBased()) {
          const staffStats = this.statisticsService ? this.statisticsService.getUserStats(guildId, interaction.user.id) : null;

          const logEmbed = new EmbedBuilder()
            .setColor('#57F287')
            .setTitle(`${EMOJIS.CHECK_BOX} Partnerlik Başvurusu Onaylandı (#${pendingId})`)
            .setDescription(`🌸 <@${interaction.user.id}> yetkilisi bir partnerlik başvurusunu onayladı ve paylaştı.`)
            .addFields(
              {
                name: `${EMOJIS.STAFF_MEMBERS} Onaylayan Yetkili`,
                value: `<@${interaction.user.id}> (\`${interaction.user.tag}\`)`,
                inline: true
              },
              {
                name: `${EMOJILER.rozet_uyeler || '👤'} Başvuran / Temsilci`,
                value: `<@${pending.applicant_id}> (\`${pending.applicant_tag || pending.applicant_id}\`)`,
                inline: true
              },
              {
                name: `🌐 Sunucu Adı`,
                value: `**${pending.server_name || 'Bilinmiyor'}**`,
                inline: true
              },
              {
                name: `${EMOJILER.link || '🔗'} Davet Bağlantısı`,
                value: `${pending.invite_url || ('https://discord.gg/' + pending.invite_code)}`,
                inline: true
              },
              {
                name: `${EMOJILER.duyuru || '📢'} Paylaşılan Kanal`,
                value: `<#${partnerChannel.id}>`,
                inline: true
              },
              {
                name: `${EMOJILER.grafik || '📊'} Yetkili Güncel Sayaç`,
                value: `\`Günlük: ${staffStats?.daily ?? 1}\` • \`Haftalık: ${staffStats?.weekly ?? 1}\` • \`Toplam: ${staffStats?.total ?? 1}\``,
                inline: true
              },
              {
                name: `${EMOJILER.kurallar || '📜'} Tanıtım Metni Özeti`,
                value: `\`\`\`\n${pending.partner_text.length > 500 ? pending.partner_text.slice(0, 500) + '...' : pending.partner_text}\n\`\`\``,
                inline: false
              }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

          if (interaction.user.displayAvatarURL) {
            logEmbed.setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 256 }));
          }

          await logChannel.send({
            content: `${EMOJIS.CHECK_BOX} **Partner Başvurusu Onaylandı:** <@${interaction.user.id}>`,
            embeds: [logEmbed],
            allowedMentions: { users: [interaction.user.id] }
          }).catch(err => {
            logger.warn(`[PARTNER_DESK] Partner logu gönderilemedi: ${err.message}`);
          });
        }
      }
    } catch (logErr) {
      logger.warn(`[PARTNER_DESK] Partner log kanalı hatası: ${logErr.message}`);
    }

    // 6. Onaylayan yetkiliye geçici bildirim
    try {
      if (typeof interaction.followUp === 'function') {
        await interaction.followUp({
          content: `${EMOJIS.SUCCESS} **Partner metni başarıyla onaylandı ve yayınlandı!** Başvuru onay kanalından kaldırıldı ve partner log kanalına işlendi.`,
          ephemeral: true
        }).catch(() => null);
      }
    } catch (_) {}

    // 7. Başvuru sahibine DM ile haber ver ve sunucumuzun partner metnini ilet
    try {
      const applicant = await interaction.client.users.fetch(pending.applicant_id).catch(() => null);
      if (applicant) {
        const ourPartnerText = this.settingsRepo.get(guildId, 'server_partner_text') || DEFAULT_OUR_PARTNER_TEXT;
        await applicant.send({
          content: `${EMOJIS.SUCCESS} **Tebrikler!** \`${interaction.guild.name}\` sunucusuna yaptığınız partner başvurusu onaylandı ve <#${partnerChannel.id}> kanalında paylaşıldı! Birlikte güzel bir iş birliği geçirmemiz dileğiyle. ${EMOJIS.YUKİORA_PARTNER_GIF}\n\n**Bizim Partner Tanıtım Metnimiz:**\n${ourPartnerText}`
        }).catch(() => null);
      }
    } catch (_) {}
  }

  /**
   * Yetkili "Reddet" butonuna bastığında çalışır.
   * @param {import('discord.js').ButtonInteraction} interaction
   * @param {number|string} pendingId
   */
  async handleReviewRejection(interaction, pendingId) {
    const guildId = interaction.guild.id;
    const member = interaction.member;
    const adminRoleId = this.settingsRepo.get(guildId, 'admin_role_id') || this.config.ADMIN_ROLE_ID;
    const staffRoleId = this.settingsRepo.get(guildId, 'staff_role_id');
    const adminUsers = this.settingsRepo.get(guildId, 'admin_users');

    // Yetki kontrolü (Yönetici veya Partner Yetkilisi)
    if (!isAdmin(member, adminRoleId, adminUsers, staffRoleId)) {
      return safeReply(interaction, {
        content: `${EMOJIS.ERROR} Bu işlemi yalnızca yetkili partner ekibi gerçekleştirebilir.`,
        ephemeral: true
      });
    }

    const pending = this.pendingPartnerRepo.findById(pendingId);
    if (!pending) {
      return safeReply(interaction, {
        content: `${EMOJIS.ERROR} Başvuru kaydı bulunamadı.`,
        ephemeral: true
      });
    }

    if (pending.status !== 'PENDING') {
      return safeReply(interaction, {
        content: `${EMOJIS.WARNING} Bu başvuru zaten sonuçlandırılmış: **${pending.status}**`,
        ephemeral: true
      });
    }

    await interaction.deferUpdate().catch(() => null);

    this.pendingPartnerRepo.reject(pendingId, interaction.user.tag, 'Yetkili tarafından uygun görülmedi.');

    // 1. Onay Kanalındaki İnceleme Mesajını Sil
    try {
      if (interaction.message && typeof interaction.message.delete === 'function') {
        await interaction.message.delete().catch(() => null);
      }
    } catch (delErr) {
      logger.warn(`[PARTNER_DESK] Ret mesajı silinirken hata: ${delErr.message}`);
    }

    // 2. Partner Denetim / Log Kanalına Ret Kaydı Gönder ve Reddeden Yetkiliyi Etiketle
    try {
      const rejectChannelId = this.settingsRepo.get(guildId, 'audit_channel_id') ||
                              this.settingsRepo.get(guildId, 'log_channel_id') ||
                              (guildId === '1524712653606490223' ? '1563963508897480784' : null) ||
                              this.config.LOG_CHANNEL_ID;

      if (rejectChannelId) {
        const logChannel = interaction.guild?.channels?.cache?.get(rejectChannelId) ||
                           await interaction.guild?.channels?.fetch(rejectChannelId).catch(() => null);

        if (logChannel && logChannel.isTextBased()) {
          const rejectEmbed = new EmbedBuilder()
            .setColor('#ED4245')
            .setTitle(`${EMOJIS.ERROR} Partnerlik Başvurusu Reddedildi (#${pendingId})`)
            .setDescription(`${EMOJILER.uyari || '⚠️'} <@${interaction.user.id}> yetkilisi bir partnerlik başvurusunu reddetti.`)
            .addFields(
              {
                name: `${EMOJIS.STAFF_MEMBERS} Reddeden Yetkili`,
                value: `<@${interaction.user.id}> (\`${interaction.user.tag}\`)`,
                inline: true
              },
              {
                name: `${EMOJILER.rozet_uyeler || '👤'} Başvuran / Temsilci`,
                value: `<@${pending.applicant_id}> (\`${pending.applicant_tag || pending.applicant_id}\`)`,
                inline: true
              },
              {
                name: `🌐 Sunucu Adı`,
                value: `**${pending.server_name || 'Bilinmiyor'}**`,
                inline: true
              },
              {
                name: `${EMOJILER.link || '🔗'} Davet Bağlantısı`,
                value: `${pending.invite_url || ('https://discord.gg/' + pending.invite_code)}`,
                inline: true
              }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

          if (interaction.user.displayAvatarURL) {
            rejectEmbed.setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 256 }));
          }

          await logChannel.send({
            content: `${EMOJIS.ERROR} **Partner Başvurusu Reddedildi:** <@${interaction.user.id}>`,
            embeds: [rejectEmbed],
            allowedMentions: { users: [interaction.user.id] }
          }).catch(err => {
            logger.warn(`[PARTNER_DESK] Partner ret logu gönderilemedi: ${err.message}`);
          });
        }
      }
    } catch (logErr) {
      logger.warn(`[PARTNER_DESK] Ret logu hatası: ${logErr.message}`);
    }

    // 3. Yetkiliye geçici bildirim
    try {
      if (typeof interaction.followUp === 'function') {
        await interaction.followUp({
          content: `${EMOJIS.ERROR} **Başvuru reddedildi.** Onay kanalından kaldırıldı ve partner log kanalına işlendi.`,
          ephemeral: true
        }).catch(() => null);
      }
    } catch (_) {}

    // Başvuru sahibine DM
    try {
      const applicant = await interaction.client.users.fetch(pending.applicant_id).catch(() => null);
      if (applicant) {
        await applicant.send({
          content: `${EMOJIS.WARNING} \`${interaction.guild.name}\` sunucusuna yaptığınız partner başvurusu yetkililerce uygun görülmedi.`
        }).catch(() => null);
      }
    } catch (_) {}
  }
}

module.exports = PartnerDeskService;
