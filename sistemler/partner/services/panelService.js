/**
 * Yukiora Partner Bot — İnteraktif Master Kontrol Paneli Servisi (.panel)
 * Emoji.gg & Developer Portal tarzı estetik arayüz.
 * ID girmeden kanalları, rolleri, yetkili üyeleri ve raporları tek merkezden yönetir.
 */

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  UserSelectMenuBuilder,
  StringSelectMenuBuilder,
  ChannelType,
  EmbedBuilder
} = require('discord.js');

const embeds = require('../utils/embeds');
const { EMOJIS, getStatusEmoji } = require('../utils/emojis');
const { isAdmin } = require('../utils/permissions');
const logger = require('../utils/logger');
const { formatDateTime } = require('../utils/timeUtils');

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

class PanelService {
  /**
   * @param {Object} params
   * @param {import('../database/repositories/settingsRepository')} params.settingsRepo
   * @param {import('../database/repositories/partnerRepository')} [params.partnerRepo]
   * @param {import('./reportService')} [params.reportService]
   * @param {import('./emojiSyncService').EmojiSyncService} [params.emojiSyncService]
   * @param {Object} [params.config]
   */
  constructor({ settingsRepo, partnerRepo, reportService, emojiSyncService, config }) {
    this.settingsRepo = settingsRepo;
    this.partnerRepo = partnerRepo;
    this.reportService = reportService;
    this.emojiSyncService = emojiSyncService;
    this.config = config || require('../config/env');
  }

  /**
   * Kayıtlı yetkili üyelerin ID listesini döndürür.
   * @param {string} guildId
   * @returns {string[]}
   */
  getAdminUserIds(guildId) {
    const raw = this.settingsRepo.get(guildId, 'admin_users', '[]');
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return raw ? raw.split(',').map(s => s.trim()) : [];
    }
  }

  /**
   * 1. Ana Kontrol Paneli Görünümü (Dashboard)
   */
  buildMainPanel(guildId, alertMessage = null) {
    const isSystemActive = this.settingsRepo.get(guildId, 'system_active', 'false') === 'true';
    const pChannel = this.settingsRepo.get(guildId, 'partner_channel_id', this.config.PARTNER_CHANNEL_ID);
    const rChannel = this.settingsRepo.get(guildId, 'report_channel_id', this.config.REPORT_CHANNEL_ID);
    const lChannel = this.settingsRepo.get(guildId, 'log_channel_id', this.config.LOG_CHANNEL_ID);
    const aRole = this.settingsRepo.get(guildId, 'admin_role_id', this.config.ADMIN_ROLE_ID);
    const staffRoleId = this.settingsRepo.get(guildId, 'staff_role_id');
    const adminUserIds = this.getAdminUserIds(guildId);
    const cooldown = this.settingsRepo.get(guildId, 'duplicate_window_minutes', String(this.config.DUPLICATE_WINDOW_MINUTES));
    const staffCount = this.settingsRepo.get(guildId, 'staff_stats_count', String(this.config.STAFF_STATS_COUNT)) === 'true';

    const embed = new EmbedBuilder()
      .setColor(isSystemActive ? embeds.COLORS.YUKİORA : embeds.COLORS.ERROR)
      .setTitle(`${EMOJIS.YUKİORA} YUKİORA • PARTNER MASTER KONTROL PANELİ ${EMOJIS.SPARKLE}`)
      .setDescription(
        `${alertMessage ? alertMessage + '\n\n' : ''}` +
        `Hoş geldiniz! Aşağıdaki açılır seçim menüsünü kullanarak tüm bot ayarlarını ID kopyalamadan, tek noktadan kolayca yapılandırabilirsiniz.\n\n` +
        `**Sistem Durumu:** ${isSystemActive ? `${EMOJIS.SUCCESS} \`AÇIK (Aktif)\`` : `${EMOJIS.ERROR} \`KAPALI (Devre Dışı / Kurulum Bekliyor)\``}`
      )
      .addFields(
        {
          name: `${EMOJIS.SETTINGS} Sistem Durumu (Master Switch)`,
          value: isSystemActive
            ? `${EMOJIS.SUCCESS} **AÇIK (Aktif)** — Bot, belirlenen partner kanalındaki mesajları denetliyor ve sayıyor.`
            : `${EMOJIS.ERROR} **KAPALI (Pasif Mod / Kurulum Bekliyor)** — Bot hiçbir kanaldaki mesaja dokunmaz, genel sohbet dahil mesaj silmez.`,
          inline: false
        },
        {
          name: `${EMOJIS.PARTNER_CHANNEL} Aktif Kanallar`,
          value: [
            `• **Partner Kanalı:** ${pChannel ? `<#${pChannel}>` : `${EMOJIS.WARNING} \`Ayarlanmadı\``}`,
            `• **Rapor Kanalı:** ${rChannel ? `<#${rChannel}>` : `${EMOJIS.WARNING} \`Ayarlanmadı\``}`,
            `• **Denetim & Log Kanalı:** ${lChannel ? `<#${lChannel}>` : `${EMOJIS.WARNING} \`Ayarlanmadı\``}`
          ].join('\n'),
          inline: false
        },
        {
          name: `${EMOJIS.STAFF_MEMBERS} Yetkili & Sorumlu Yapılandırması`,
          value: [
            `• **Partner Yetkilisi Rolü:** ${staffRoleId ? `<@&${staffRoleId}>` : `${EMOJIS.WARNING} \`Ayarlanmadı (Yetkili Çağrısı İçin)\``}`,
            `• **Yönetici Rolü:** ${aRole ? `<@&${aRole}>` : `${EMOJIS.WARNING} \`Ayarlanmadı\``}`,
            `• **Yetkili Üyeler:** ${adminUserIds.length > 0 ? adminUserIds.map(id => `<@${id}>`).join(', ') : `${EMOJIS.WARNING} \`Henüz Üye Seçilmedi\``}`
          ].join('\n'),
          inline: false
        },
        {
          name: `${EMOJIS.COOLDOWN} Kural ve Davranış Ayarları`,
          value: [
            `• **Tekrar Bekleme Süresi:** \`${cooldown} dakika\``,
            `• **Yetkili Partner Sayımı:** ${staffCount ? `${EMOJIS.SUCCESS} \`AÇIK (Sayılıyor)\`` : `${EMOJIS.ERROR} \`KAPALI (Sayılmıyor)\``}`
          ].join('\n'),
          inline: false
        }
      )
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('panel_main_select')
      .setPlaceholder('Yapılandırmak istediğiniz ayarı seçin...')
      .addOptions([
        {
          label: `Sistemi ${isSystemActive ? 'Kapat (Pasif Yap)' : 'Aç (Aktifleştir)'}`,
          value: 'panel_toggle_system',
          description: isSystemActive ? 'Partner botunu tamamen pasif moda alır' : 'Partner takibini ve onaylarını devreye sokar',
          emoji: isSystemActive ? EMOJIS.STATUS_LEFT : EMOJIS.STATUS_PRESENT
        },
        {
          label: 'Kanalları Yapılandır',
          value: 'panel_nav_channels',
          description: 'Partner, rapor ve denetim log kanallarını belirleyin',
          emoji: EMOJIS.PARTNER_CHANNEL
        },
        {
          label: 'Yetkili Rol & Üyeleri Seç',
          value: 'panel_nav_roles',
          description: 'Yetkili rolünü ve partner sorumlusu üyeleri seçin',
          emoji: EMOJIS.STAFF_MEMBERS
        },
        {
          label: 'Tekrar Bekleme Süresi (Cooldown)',
          value: 'panel_nav_cooldown',
          description: 'Aynı sunucu için bekleme süresini (15 dk - 24 saat) seçin',
          emoji: EMOJIS.COOLDOWN
        },
        {
          label: `Yetkili Sayımı: ${staffCount ? 'KAPAT' : 'AÇ'}`,
          value: 'panel_toggle_staff',
          description: staffCount ? 'Yetkili mesajları sayaca eklenmesin' : 'Yetkili mesajları da sayaca eklensin',
          emoji: staffCount ? EMOJIS.STATUS_LEFT : EMOJIS.STATUS_PRESENT
        },
        {
          label: 'Kayıtlı Partner Sunucuları',
          value: 'panel_nav_servers',
          description: 'Son partner yapılan sunucu listesini ve durumları görün',
          emoji: EMOJIS.CHART
        },
        {
          label: 'Anlık Rapor Gönder',
          value: 'panel_nav_reports',
          description: 'Günlük veya haftalık raporu hemen kanala gönderin',
          emoji: EMOJIS.NOTE
        },
        {
          label: 'Portal Emojilerini Güncelle',
          value: 'panel_sync_emojis',
          description: 'Developer Portal emojilerini emoji.gg üzerinden senkronize edin',
          emoji: EMOJIS.YUKİORA
        },
        {
          label: 'Paneli Yenile',
          value: 'panel_nav_main',
          description: 'Mevcut ayarları ve panel durumunu yeniden yükleyin',
          emoji: EMOJIS.REFRESH
        },
        {
          label: 'Paneli Kapat',
          value: 'panel_close',
          description: 'Yönetim panelini sonlandırır ve mesajı kapatır',
          emoji: EMOJIS.ERROR
        }
      ]);

    const row1 = new ActionRowBuilder().addComponents(selectMenu);

    return {
      embeds: [embed],
      components: [row1]
    };
  }

  /**
   * 2. Kanal Seçim Menüsü
   */
  buildChannelsPanel(guildId, alertMessage = null) {
    const embed = new EmbedBuilder()
      .setColor(embeds.COLORS.YUKİORA)
      .setTitle(`${EMOJIS.PARTNER_CHANNEL} YUKİORA • KANAL AYARLARI`)
      .setDescription(
        `${alertMessage ? alertMessage + '\n\n' : ''}` +
        `Aşağıdaki açılır menülerden sunucunuzun kanallarını doğrudan seçin. ID kopyalamanıza gerek yoktur:`
      )
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    const row1 = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('panel_set_partner_channel')
        .setPlaceholder('1. Partner Mesaj Kanalını Seçin')
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1)
        .setMaxValues(1)
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('panel_set_report_channel')
        .setPlaceholder('2. Günlük Rapor Kanalını Seçin')
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1)
        .setMaxValues(1)
    );

    const row3 = new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('panel_set_log_channel')
        .setPlaceholder('3. Denetim & Log Kanalını Seçin')
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1)
        .setMaxValues(1)
    );

    const row4 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('panel_nav_main')
        .setLabel('Ana Menüye Dön')
        .setEmoji(EMOJIS.YUKİORA)
        .setStyle(ButtonStyle.Success)
    );

    return {
      embeds: [embed],
      components: [row1, row2, row3, row4]
    };
  }

  /**
   * 3. Rol & Üye Seçim Menüsü
   */
  buildRolesPanel(guildId, alertMessage = null) {
    const adminUserIds = this.getAdminUserIds(guildId);
    const adminRoleId = this.settingsRepo.get(guildId, 'admin_role_id', this.config.ADMIN_ROLE_ID);
    const staffRoleId = this.settingsRepo.get(guildId, 'staff_role_id');

    const embed = new EmbedBuilder()
      .setColor(embeds.COLORS.YUKİORA)
      .setTitle(`${EMOJIS.OWNER} YUKİORA • YETKİLİ VE ROL SEÇİMİ`)
      .setDescription(
        `${alertMessage ? alertMessage + '\n\n' : ''}` +
        `Partner yetkilisini (Yetkili Çağır bildirimleri & onaylar için), yönetici rolünü ve sorumlu üyeleri belirleyin:`
      )
      .addFields(
        {
          name: `${EMOJIS.KEY} Mevcut Durum`,
          value: [
            `• **Partner Yetkilisi Rolü:** ${staffRoleId ? `<@&${staffRoleId}>` : `${EMOJIS.WARNING} \`Ayarlanmadı (Varsayılan: Yönetici Rolü)\``}`,
            `• **Yönetici Rolü:** ${adminRoleId ? `<@&${adminRoleId}>` : `${EMOJIS.WARNING} \`Ayarlanmadı\``}`,
            `• **Yetkili Üyeler:** ${adminUserIds.length > 0 ? adminUserIds.map(id => `<@${id}>`).join(', ') : `${EMOJIS.WARNING} \`Seçilen Üye Yok\``}`
          ].join('\n')
        }
      )
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    const row1 = new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('panel_set_staff_role')
        .setPlaceholder('1. Partner Yetkilisi Rolünü Seçin (Yetkili Çağır İçin)')
        .setMinValues(1)
        .setMaxValues(1)
    );

    const row2 = new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('panel_set_admin_role')
        .setPlaceholder('2. Yönetici Rolünü Seçin (Panel Yönetimi İçin)')
        .setMinValues(1)
        .setMaxValues(1)
    );

    const row3 = new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId('panel_set_admin_users')
        .setPlaceholder('3. Yetkili Üyeleri Seçin (Çoklu Seçim)')
        .setMinValues(1)
        .setMaxValues(10)
    );

    const row4 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('panel_clear_staff_role')
        .setLabel('Yetkili Rolünü Kaldır')
        .setEmoji(EMOJIS.TRASH)
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('panel_clear_admin_role')
        .setLabel('Yönetici Rolünü Kaldır')
        .setEmoji(EMOJIS.TRASH)
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('panel_clear_admin_users')
        .setLabel('Üyeleri Temizle')
        .setEmoji(EMOJIS.TRASH)
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('panel_nav_main')
        .setLabel('Ana Menüye Dön')
        .setEmoji(EMOJIS.YUKİORA)
        .setStyle(ButtonStyle.Success)
    );

    return {
      embeds: [embed],
      components: [row1, row2, row3, row4]
    };
  }

  /**
   * 4. Cooldown Süresi Seçim Paneli
   */
  buildCooldownPanel(guildId, alertMessage = null) {
    const current = this.settingsRepo.get(guildId, 'duplicate_window_minutes', String(this.config.DUPLICATE_WINDOW_MINUTES));

    const embed = new EmbedBuilder()
      .setColor(embeds.COLORS.YUKİORA)
      .setTitle(`${EMOJIS.COOLDOWN} Yukiora Design • Tekrar Partner Bekleme Süresi`)
      .setDescription(
        `${alertMessage ? alertMessage + '\n\n' : ''}` +
        `Aynı sunucunun davetinin tekrar partner sayılabilmesi için gereken süreyi aşağıdaki menüden seçin:\n\n` +
        `• **Mevcut Bekleme Süresi:** \`${current} dakika\`\n` +
        `• *Bu süre dolmadan atılan aynı sunucu davetleri otomatik silinir ve sayaca eklenmez.*`
      )
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    const row1 = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('panel_select_cooldown')
        .setPlaceholder('Tekrar partner bekleme süresini seçin...')
        .addOptions([
          { label: '15 Dakika', value: '15', description: 'Hızlı test ve yoğun sunucular için', emoji: EMOJIS.COOLDOWN, default: current === '15' },
          { label: '30 Dakika', value: '30', description: 'Yarım saatlik bekleme süresi', emoji: EMOJIS.COOLDOWN, default: current === '30' },
          { label: '60 Dakika (1 Saat - Standart)', value: '60', description: 'Önerilen standart bekleme süresi', emoji: EMOJIS.STATUS_PRESENT, default: current === '60' },
          { label: '120 Dakika (2 Saat)', value: '120', description: 'Orta yoğunluktaki sunucular için', emoji: EMOJIS.COOLDOWN, default: current === '120' },
          { label: '240 Dakika (4 Saat)', value: '240', description: 'Geniş aralıklı partner döngüsü', emoji: EMOJIS.COOLDOWN, default: current === '240' },
          { label: '360 Dakika (6 Saat)', value: '360', description: 'Çeyrek günlük kural', emoji: EMOJIS.COOLDOWN, default: current === '360' },
          { label: '1440 Dakika (24 Saat / 1 Gün)', value: '1440', description: 'Günde en fazla 1 partner kuralı', emoji: EMOJIS.STAR, default: current === '1440' }
        ])
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('panel_nav_main')
        .setLabel('Ana Menüye Dön')
        .setEmoji(EMOJIS.YUKİORA)
        .setStyle(ButtonStyle.Success)
    );

    return {
      embeds: [embed],
      components: [row1, row2]
    };
  }

  /**
   * 5. Anlık Rapor Tetikleme Paneli
   */
  buildReportsPanel(guildId, alertMessage = null) {
    const rChannel = this.settingsRepo.get(guildId, 'report_channel_id', this.config.REPORT_CHANNEL_ID);

    const embed = new EmbedBuilder()
      .setColor(embeds.COLORS.YUKİORA)
      .setTitle(`${EMOJIS.REPORT_CHANNEL} Yukiora Design • Anlık Rapor Gönder`)
      .setDescription(
        `${alertMessage ? alertMessage + '\n\n' : ''}` +
        `Otomatik zamanlayıcıyı beklemeden, anlık partner istatistik raporunu aşağıdaki menüden seçerek doğrudan kanalda yayınlayabilirsiniz:\n\n` +
        `• **Hedef Rapor Kanalı:** ${rChannel ? `<#${rChannel}>` : `${EMOJIS.WARNING} \`Ayarlanmadı (Önce kanal seçin)\``}`
      )
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    const row1 = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('panel_select_report')
        .setPlaceholder('Göndermek istediğiniz rapor türünü seçin...')
        .addOptions([
          { label: 'Günlük Partner Raporu (DAILY)', value: 'daily', description: 'Bugünün partner özetini gönderir', emoji: EMOJIS.CHART },
          { label: 'Haftalık Partner Raporu (WEEKLY)', value: 'weekly', description: 'Haftalık partner performansını gönderir', emoji: EMOJIS.TROPHY },
          { label: 'Aylık Partner Raporu (MONTHLY)', value: 'monthly', description: 'Bu ayın genel partner dökümünü gönderir', emoji: EMOJIS.MEDAL_1 }
        ])
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('panel_nav_main')
        .setLabel('Ana Menüye Dön')
        .setEmoji(EMOJIS.YUKİORA)
        .setStyle(ButtonStyle.Success)
    );

    return {
      embeds: [embed],
      components: [row1, row2]
    };
  }

  /**
   * 6. Son Partner Sunucuları & Durum Paneli
   */
  buildServersPanel(guildId, alertMessage = null) {
    const embed = new EmbedBuilder()
      .setColor(embeds.COLORS.YUKİORA)
      .setTitle(`${EMOJIS.CHART} YUKİORA • PARTNER SUNUCU KAYITLARI`)
      .setDescription(alertMessage || 'Son partnerlik yapılan sunucuların güncel durumları:')
      .setFooter({ text: 'Yukiora Tech' })
      .setTimestamp();

    if (this.partnerRepo) {
      const recentServers = this.partnerRepo.searchServers(guildId, '', 5);
      if (recentServers && recentServers.length > 0) {
        const lines = recentServers.map(s => {
          const emoji = getStatusEmoji(s.status);
          const name = s.server_name || s.invite_code;
          return `${emoji} **${name}** (\`${s.invite_code}\`)\n   └ Durum: \`${s.status}\` • Son: ${formatDateTime(s.last_partnered_at)}`;
        });
        embed.addFields({ name: 'Son 5 Sunucu', value: lines.join('\n') });
      } else {
        embed.addFields({ name: 'Kayıt Yok', value: 'Henüz kayıtlı bir partner sunucusu bulunmuyor.' });
      }
    }

    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('panel_nav_main')
        .setLabel('Ana Menüye Dön')
        .setEmoji(EMOJIS.YUKİORA)
        .setStyle(ButtonStyle.Success)
    );

    return {
      embeds: [embed],
      components: [row1]
    };
  }

  /**
   * Panel Etkileşim Yönlendiricisi
   * @param {import('discord.js').Interaction} interaction
   */
  async handleInteraction(interaction) {
    if (!interaction.guild) return;

    const guildId = interaction.guild.id;
    const adminRoleId = this.settingsRepo.get(guildId, 'admin_role_id');
    const adminUsers = this.settingsRepo.get(guildId, 'admin_users');

    // Yetki kontrolü
    if (!isAdmin(interaction.member, adminRoleId, adminUsers)) {
      return interaction.reply({
        embeds: [embeds.error('Yetki Reddedildi', 'Bu paneli yalnızca sunucu yöneticileri veya yetkili üyeler kullanabilir.')],
        ephemeral: true
      });
    }

    const customId = interaction.customId;

    try {
      // 1. Ana Açılır Seçim Menüsü (Master Select Menu)
      if (customId === 'panel_main_select') {
        const selected = interaction.values[0];
        if (selected === 'panel_toggle_system') {
          const isSystemActive = this.settingsRepo.get(guildId, 'system_active', 'false') === 'true';
          const pChannel = this.settingsRepo.get(guildId, 'partner_channel_id', this.config.PARTNER_CHANNEL_ID);

          if (!isSystemActive) {
            if (!pChannel) {
              return safeUpdate(interaction, this.buildMainPanel(
                guildId,
                `${EMOJIS.WARNING} **Sistem Açılamadı!** Partner takibini başlatmak için önce **Kanalları Yapılandır** menüsünden bir **Partner Mesaj Kanalı** seçmelisiniz.`
              ));
            }
            this.settingsRepo.set(guildId, 'system_active', 'true', interaction.user.id);
            return safeUpdate(interaction, this.buildMainPanel(
              guildId,
              `${EMOJIS.SUCCESS} **Partner Sistemi Başarıyla AÇILDI!**\nBot artık <#${pChannel}> kanalındaki partner mesajlarını aktif olarak inceleyecek ve kaydedecektir.`
            ));
          } else {
            this.settingsRepo.set(guildId, 'system_active', 'false', interaction.user.id);
            return safeUpdate(interaction, this.buildMainPanel(
              guildId,
              `${EMOJIS.ERROR} **Partner Sistemi KAPATILDI (Pasif Mod)!**\nBot tamamen devre dışıdır; hiçbir kanalda mesaj silmeyecek veya denetlemeyecektir.`
            ));
          }
        }
        if (selected === 'panel_nav_channels') return safeUpdate(interaction, this.buildChannelsPanel(guildId));
        if (selected === 'panel_nav_roles') return safeUpdate(interaction, this.buildRolesPanel(guildId));
        if (selected === 'panel_nav_cooldown') return safeUpdate(interaction, this.buildCooldownPanel(guildId));
        if (selected === 'panel_nav_reports') return safeUpdate(interaction, this.buildReportsPanel(guildId));
        if (selected === 'panel_nav_servers') return safeUpdate(interaction, this.buildServersPanel(guildId));
        if (selected === 'panel_nav_main') return safeUpdate(interaction, this.buildMainPanel(guildId));
        if (selected === 'panel_close') {
          return safeUpdate(interaction, {
            embeds: [embeds.info('Panel Kapatıldı', `${EMOJIS.SUCCESS} Yönetim paneli kapatıldı. \`.panel\` yazarak tekrar açabilirsiniz.`)],
            components: []
          });
        }
        if (selected === 'panel_sync_emojis') {
          if (!this.emojiSyncService) {
            return interaction.reply({ content: 'Emoji servisi hazır değil.', ephemeral: true });
          }
          await interaction.deferUpdate();
          try {
            const res = await this.emojiSyncService.syncEmojisToApplication(interaction.client);
            const alert = `${EMOJIS.YUKİORA} **Developer Portal Emojileri Güncellendi!**\n` +
              `• **${res.uploadedCount}** yeni emoji emoji.gg üzerinden Developer Portal'a aktarıldı.\n` +
              `• **${res.existingCount}** emoji zaten portala kayıtlıydı.\n` +
              `Artık Developer Portal > Emojiler sekmesinde tüm özel emojilerinizi görebilirsiniz!`;
            return interaction.editReply(this.buildMainPanel(guildId, alert));
          } catch (syncErr) {
            return interaction.editReply(this.buildMainPanel(guildId, `${EMOJIS.ERROR} Emoji yükleme hatası: ${syncErr.message}`));
          }
        }
        if (selected === 'panel_toggle_staff') {
          const current = this.settingsRepo.get(guildId, 'staff_stats_count', String(this.config.STAFF_STATS_COUNT)) === 'true';
          const newVal = !current;
          this.settingsRepo.set(guildId, 'staff_stats_count', String(newVal), interaction.user.id);
          const alert = newVal
            ? `${EMOJIS.SUCCESS} **Yetkili partner sayımı AÇILDI:** Yetkili üyelerin mesajları da partner sayaçlarına eklenecek.`
            : `${EMOJIS.ERROR} **Yetkili partner sayımı KAPATILDI:** Yetkili mesajları muaf tutulacak ancak istatistiklere sayılmayacak.`;
          return safeUpdate(interaction, this.buildMainPanel(guildId, alert));
        }
      }

      // 2. Cooldown ve Rapor Seçim Menüleri
      if (customId === 'panel_select_cooldown') {
        const minutes = parseInt(interaction.values[0], 10);
        this.settingsRepo.set(guildId, 'duplicate_window_minutes', String(minutes), interaction.user.id);
        return safeUpdate(interaction, this.buildCooldownPanel(guildId, `${EMOJIS.SUCCESS} Tekrar bekleme süresi **${minutes} dakika** olarak güncellendi!`));
      }

      if (customId === 'panel_select_report') {
        const reportType = interaction.values[0];
        if (!this.reportService) {
          return interaction.reply({ content: 'Rapor servisi hazır değil.', ephemeral: true });
        }
        const sendResult = await this.reportService.sendReport(interaction.client, guildId, reportType, true);
        if (sendResult.success) {
          return safeUpdate(interaction, this.buildReportsPanel(guildId, `${EMOJIS.SUCCESS} **${reportType.toUpperCase()}** raporu başarıyla gönderildi!`));
        } else {
          return safeUpdate(interaction, this.buildReportsPanel(guildId, `${EMOJIS.ERROR} Rapor gönderilemedi: ${sendResult.reason || sendResult.error}`));
        }
      }

      // 3. Menü Gezinmeleri
      if (customId === 'panel_nav_main') {
        return safeUpdate(interaction, this.buildMainPanel(guildId));
      }
      if (customId === 'panel_nav_channels') {
        return safeUpdate(interaction, this.buildChannelsPanel(guildId));
      }
      if (customId === 'panel_nav_roles') {
        return safeUpdate(interaction, this.buildRolesPanel(guildId));
      }
      if (customId === 'panel_nav_cooldown') {
        return safeUpdate(interaction, this.buildCooldownPanel(guildId));
      }
      if (customId === 'panel_nav_reports') {
        return safeUpdate(interaction, this.buildReportsPanel(guildId));
      }
      if (customId === 'panel_nav_servers') {
        return safeUpdate(interaction, this.buildServersPanel(guildId));
      }

      if (customId === 'panel_close') {
        return safeUpdate(interaction, {
          embeds: [embeds.info('Panel Kapatıldı', `${EMOJIS.SUCCESS} Yönetim paneli kapatıldı. \`.panel\` yazarak tekrar açabilirsiniz.`)],
          components: []
        });
      }

      // 2. Sistem Aç/Kapat Toggle
      if (customId === 'panel_toggle_system') {
        const isSystemActive = this.settingsRepo.get(guildId, 'system_active', 'false') === 'true';
        const pChannel = this.settingsRepo.get(guildId, 'partner_channel_id', this.config.PARTNER_CHANNEL_ID);

        if (!isSystemActive) {
          if (!pChannel) {
            return safeUpdate(interaction, this.buildMainPanel(
              guildId,
              `${EMOJIS.WARNING} **Sistem Açılamadı!** Partner takibini başlatmak için önce **Kanalları Yapılandır** menüsünden bir **Partner Mesaj Kanalı** seçmelisiniz.`
            ));
          }
          this.settingsRepo.set(guildId, 'system_active', 'true', interaction.user.id);
          return safeUpdate(interaction, this.buildMainPanel(
            guildId,
            `${EMOJIS.SUCCESS} **Partner Sistemi Başarıyla AÇILDI!**\nBot artık <#${pChannel}> kanalındaki partner mesajlarını aktif olarak inceleyecek ve kaydedecektir.`
          ));
        } else {
          this.settingsRepo.set(guildId, 'system_active', 'false', interaction.user.id);
          return safeUpdate(interaction, this.buildMainPanel(
            guildId,
            `${EMOJIS.ERROR} **Partner Sistemi KAPATILDI (Pasif Mod)!**\nBot tamamen devre dışıdır; hiçbir kanalda mesaj silmeyecek veya denetlemeyecektir.`
          ));
        }
      }

      // 3. Yetkili Sayımı Toggle
      if (customId === 'panel_toggle_staff') {
        const current = this.settingsRepo.get(guildId, 'staff_stats_count', String(this.config.STAFF_STATS_COUNT)) === 'true';
        const newVal = !current;
        this.settingsRepo.set(guildId, 'staff_stats_count', String(newVal), interaction.user.id);

        const alert = newVal
          ? `${EMOJIS.SUCCESS} **Yetkili partner sayımı AÇILDI:** Yetkili üyelerin mesajları da partner sayaçlarına eklenecek.`
          : `${EMOJIS.ERROR} **Yetkili partner sayımı KAPATILDI:** Yetkili mesajları muaf tutulacak ancak istatistiklere sayılmayacak.`;

        return safeUpdate(interaction, this.buildMainPanel(guildId, alert));
      }

      // 3. Kanal Seçimleri
      if (customId === 'panel_set_partner_channel') {
        const channelId = interaction.values[0];
        this.settingsRepo.set(guildId, 'partner_channel_id', channelId, interaction.user.id);
        return safeUpdate(interaction, this.buildChannelsPanel(guildId, `${EMOJIS.SUCCESS} **Partner Kanalı** başarıyla <#${channelId}> olarak ayarlandı!`));
      }

      if (customId === 'panel_set_report_channel') {
        const channelId = interaction.values[0];
        this.settingsRepo.set(guildId, 'report_channel_id', channelId, interaction.user.id);
        return safeUpdate(interaction, this.buildChannelsPanel(guildId, `${EMOJIS.SUCCESS} **Günlük Rapor Kanalı** başarıyla <#${channelId}> olarak ayarlandı!`));
      }

      if (customId === 'panel_set_log_channel') {
        const channelId = interaction.values[0];
        this.settingsRepo.set(guildId, 'log_channel_id', channelId, interaction.user.id);
        return safeUpdate(interaction, this.buildChannelsPanel(guildId, `${EMOJIS.SUCCESS} **Denetim & Log Kanalı** başarıyla <#${channelId}> olarak ayarlandı!`));
      }

      // 4. Rol & Üye Seçimleri
      if (customId === 'panel_set_staff_role') {
        const roleId = interaction.values[0];
        this.settingsRepo.set(guildId, 'staff_role_id', roleId, interaction.user.id);
        return safeUpdate(interaction, this.buildRolesPanel(guildId, `${EMOJIS.SUCCESS} **Partner Yetkilisi Rolü** <@&${roleId}> olarak belirlendi! Yetkili çağrılarında bu rol etiketlenecektir.`));
      }

      if (customId === 'panel_clear_staff_role') {
        this.settingsRepo.set(guildId, 'staff_role_id', '', interaction.user.id);
        return safeUpdate(interaction, this.buildRolesPanel(guildId, `${EMOJIS.TRASH} Partner yetkilisi rolü kaldırıldı.`));
      }

      if (customId === 'panel_set_admin_role') {
        const roleId = interaction.values[0];
        this.settingsRepo.set(guildId, 'admin_role_id', roleId, interaction.user.id);
        return safeUpdate(interaction, this.buildRolesPanel(guildId, `${EMOJIS.SUCCESS} **Yönetici Rolü** <@&${roleId}> olarak belirlendi!`));
      }

      if (customId === 'panel_clear_admin_role') {
        this.settingsRepo.set(guildId, 'admin_role_id', '', interaction.user.id);
        return safeUpdate(interaction, this.buildRolesPanel(guildId, `${EMOJIS.TRASH} Yönetici rolü kaldırıldı.`));
      }

      if (customId === 'panel_set_admin_users') {
        const selectedUserIds = interaction.values;
        this.settingsRepo.set(guildId, 'admin_users', JSON.stringify(selectedUserIds), interaction.user.id);
        const mentions = selectedUserIds.map(id => `<@${id}>`).join(', ');
        return safeUpdate(interaction, this.buildRolesPanel(
          guildId,
          `${EMOJIS.SUCCESS} **Yetkili Üyeler Seçildi:** ${mentions}\nBu üyeler bot komutlarını ve muafiyetlerini anında kullanabilir.`
        ));
      }

      if (customId === 'panel_clear_admin_users') {
        this.settingsRepo.set(guildId, 'admin_users', '[]', interaction.user.id);
        return safeUpdate(interaction, this.buildRolesPanel(guildId, `${EMOJIS.TRASH} Seçilen yetkili üyeler listesi temizlendi.`));
      }

      // 5. Cooldown Seçimleri
      if (customId.startsWith('panel_cd_')) {
        const minutes = parseInt(customId.replace('panel_cd_', ''), 10);
        this.settingsRepo.set(guildId, 'duplicate_window_minutes', String(minutes), interaction.user.id);
        return safeUpdate(interaction, this.buildCooldownPanel(guildId, `${EMOJIS.SUCCESS} Tekrar bekleme süresi **${minutes} dakika** olarak güncellendi!`));
      }

      // 6. Anlık Rapor Tetikleyicileri
      if (customId.startsWith('panel_trigger_')) {
        if (!this.reportService) {
          return interaction.reply({ content: 'Rapor servisi hazır değil.', ephemeral: true });
        }

        const reportType = customId.includes('weekly') ? 'weekly' : (customId.includes('monthly') ? 'monthly' : 'daily');
        const sendResult = await this.reportService.sendReport(interaction.client, guildId, reportType, true);

        if (sendResult.success) {
          return safeUpdate(interaction, this.buildReportsPanel(guildId, `${EMOJIS.SUCCESS} **${reportType.toUpperCase()}** raporu başarıyla gönderildi!`));
        } else {
          return safeUpdate(interaction, this.buildReportsPanel(guildId, `${EMOJIS.ERROR} Rapor gönderilemedi: ${sendResult.reason || sendResult.error}`));
        }
      }

      // 7. Developer Portal Emoji Senkronizasyonu
      if (customId === 'panel_sync_emojis') {
        if (!this.emojiSyncService) {
          return interaction.reply({ content: 'Emoji servisi hazır değil.', ephemeral: true });
        }
        await interaction.deferUpdate();
        try {
          const res = await this.emojiSyncService.syncEmojisToApplication(interaction.client);
          const alert = `${EMOJIS.YUKİORA} **Developer Portal Emojileri Güncellendi!**\n` +
            `• **${res.uploadedCount}** yeni emoji emoji.gg üzerinden Developer Portal'a aktarıldı.\n` +
            `• **${res.existingCount}** emoji zaten portala kayıtlıydı.\n` +
            `Artık Developer Portal > Emojiler sekmesinde tüm özel emojilerinizi görebilirsiniz!`;
          return interaction.editReply(this.buildMainPanel(guildId, alert));
        } catch (syncErr) {
          return interaction.editReply(this.buildMainPanel(guildId, `${EMOJIS.ERROR} Emoji yükleme hatası: ${syncErr.message}`));
        }
      }
    } catch (err) {
      logger.error('[PANEL] Etkileşim işlenirken hata oluştu:', err);
      if (!interaction.replied && !interaction.deferred && typeof interaction.reply === 'function') {
        return interaction.reply({
          embeds: [embeds.error('İşlem Hatası', `Ayar güncellenirken bir sorun oluştu: ${err.message}`)],
          ephemeral: true
        });
      }
    }
  }
}

module.exports = PanelService;
