const { EMOJILER } = require('../../emojiler.js');
/**
 * /partner-config Komutu
 * Sunucuya özel bot ayarlarını görüntüleme ve yapılandırma.
 */

const { SlashCommandBuilder, ChannelType } = require('discord.js');
const embeds = require('../utils/embeds');
const { isAdmin } = require('../utils/permissions');
const config = require('../config/env');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-config')
    .setDescription('Botun sunucu ayarlarını görüntüler ve düzenler.')
    .addSubcommand(sub =>
      sub
        .setName('goruntule')
        .setDescription('Mevcut sunucu yapılandırmasını görüntüler.')
    )
    .addSubcommand(sub =>
      sub
        .setName('kanal_ayarla')
        .setDescription('Partner, log, denetim, onay veya rapor kanalını günceller.')
        .addStringOption(opt =>
          opt
            .setName('tur')
            .setDescription('Yapılandırılacak kanal türü')
            .setRequired(true)
            .addChoices(
              { name: 'Partner Mesaj Kanalı', value: 'partner_channel_id' },
              { name: 'Partner Log Kanalı (Başarılı)', value: 'log_channel_id' },
              { name: 'Partner Denetim Kanalı (Uyarı/Red/Çıkış)', value: 'audit_channel_id' },
              { name: 'Partner Onay / İnceleme Masası', value: 'partner_onay_channel_id' },
              { name: 'Partner Yetkili Çağırma Bildirimi', value: 'call_staff_channel_id' },
              { name: 'Otomatik Rapor Kanalı', value: 'report_channel_id' },
              { name: 'Karşılama Masası Kanalı', value: 'partner_desk_channel_id' }
            )
        )
        .addChannelOption(opt =>
          opt
            .setName('kanal')
            .setDescription('Atanacak metin kanalı')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('rol_ayarla')
        .setDescription('Yetkili yönetim rolünü ayarlar.')
        .addRoleOption(opt =>
          opt
            .setName('rol')
            .setDescription('Yetkili rolü')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('sure_ayarla')
        .setDescription('Tekrar partner engelleme bekleme süresini ayarlar.')
        .addIntegerOption(opt =>
          opt
            .setName('dakika')
            .setDescription('Bekleme süresi (Örn: 60)')
            .setMinValue(1)
            .setMaxValue(1440)
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('yetkili_sayim')
        .setDescription('Yetkili üyelerin mesajlarının partner sayısına dahil edilip edilmeyeceğini belirler.')
        .addBooleanOption(opt =>
          opt
            .setName('aktif')
            .setDescription('True: Yetkililer de sayılır, False: Yetkililer sayılmaz')
            .setRequired(true)
        )
    ),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { settingsRepo }) {
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guildId;
    const adminRoleId = settingsRepo.get(guildId, 'admin_role_id');
    const adminUsers = settingsRepo.get(guildId, 'admin_users');

    if (!isAdmin(interaction.member, adminRoleId, adminUsers)) {
      return interaction.editReply({
        embeds: [embeds.error('Yetki Reddedildi', 'Bu komutu kullanmak için yetkili rolüne veya Yönetici iznine sahip olmalısınız.')]
      });
    }

    const sub = interaction.options.getSubcommand();

    try {
      if (sub === 'goruntule') {
        const pChannel = settingsRepo.get(guildId, 'partner_channel_id', config.PARTNER_CHANNEL_ID);
        const lChannel = settingsRepo.get(guildId, 'log_channel_id', config.LOG_CHANNEL_ID);
        const auditChannel = settingsRepo.get(guildId, 'audit_channel_id', '');
        const onayChannel = settingsRepo.get(guildId, 'partner_onay_channel_id', '');
        const callStaffChannel = settingsRepo.get(guildId, 'call_staff_channel_id', '');
        const rChannel = settingsRepo.get(guildId, 'report_channel_id', config.REPORT_CHANNEL_ID);
        const deskChannel = settingsRepo.get(guildId, 'partner_desk_channel_id', '');
        const aRole = settingsRepo.get(guildId, 'admin_role_id', config.ADMIN_ROLE_ID);
        const cooldown = settingsRepo.get(guildId, 'duplicate_window_minutes', String(config.DUPLICATE_WINDOW_MINUTES));
        const staffCount = settingsRepo.get(guildId, 'staff_stats_count', String(config.STAFF_STATS_COUNT));

        const embed = embeds.info(
          'Sunucu Bot Yapılandırması',
          [
            `• ${embeds.EMOJIS.PARTNER_CHANNEL} **Partner Kanalı:** ${pChannel ? `<#${pChannel}>` : '`Tanımlanmadı`'}`,
            `• ${embeds.EMOJIS.LOG_CHANNEL} **Log Kanalı (Başarılı):** ${lChannel ? `<#${lChannel}>` : '`Tanımlanmadı`'}`,
            `• ${EMOJILER.kalkan || '🛡️'} **Denetim Kanalı (Hata/Red/Çıkış):** ${auditChannel ? `<#${auditChannel}>` : '`Tanımlanmadı`'}`,
            `• 📋 **Onay / İnceleme Masası:** ${onayChannel ? `<#${onayChannel}>` : '`Tanımlanmadı`'}`,
            `• ${EMOJILER.zil || '🔔'} **Yetkili Çağırma Bildirimi:** ${callStaffChannel ? `<#${callStaffChannel}>` : '`Tanımlanmadı`'}`,
            `• ${embeds.EMOJIS.REPORT_CHANNEL} **Rapor Kanalı:** ${rChannel ? `<#${rChannel}>` : '`Tanımlanmadı`'}`,
            `• 🪑 **Karşılama Masası Kanalı:** ${deskChannel ? `<#${deskChannel}>` : '`Tanımlanmadı`'}`,
            `• ${embeds.EMOJIS.OWNER} **Yönetici Rolü:** ${aRole ? `<@&${aRole}>` : '`Tanımlanmadı`'}`,
            `• ${embeds.EMOJIS.COOLDOWN} **Tekrar Bekleme Süresi:** \`${cooldown} dakika\``,
            `• ${embeds.EMOJIS.STAFF_MEMBERS} **Yetkili Partner Sayımı:** \`${staffCount === 'true' ? 'Açık (Sayıma dahil)' : 'Kapalı (Sayıma dahil değil)'}\``
          ].join('\n')
        );

        return interaction.editReply({ embeds: [embed] });
      }

      if (sub === 'kanal_ayarla') {
        const key = interaction.options.getString('tur');
        const channel = interaction.options.getChannel('kanal');

        settingsRepo.set(guildId, key, channel.id, interaction.user.id);

        return interaction.editReply({
          embeds: [embeds.success('Kanal Güncellendi', `Ayar \`${key}\` başarıyla <#${channel.id}> olarak güncellendi.`)]
        });
      }

      if (sub === 'rol_ayarla') {
        const role = interaction.options.getRole('rol');
        settingsRepo.set(guildId, 'admin_role_id', role.id, interaction.user.id);

        return interaction.editReply({
          embeds: [embeds.success('Rol Güncellendi', `Yönetici yetkili rolü <@&${role.id}> olarak tanımlandı.`)]
        });
      }

      if (sub === 'sure_ayarla') {
        const minutes = interaction.options.getInteger('dakika');
        settingsRepo.set(guildId, 'duplicate_window_minutes', String(minutes), interaction.user.id);

        return interaction.editReply({
          embeds: [embeds.success('Süre Güncellendi', `Tekrar partner bekleme süresi \`${minutes} dakika\` olarak belirlendi.`)]
        });
      }

      if (sub === 'yetkili_sayim') {
        const active = interaction.options.getBoolean('aktif');
        settingsRepo.set(guildId, 'staff_stats_count', String(active), interaction.user.id);

        return interaction.editReply({
          embeds: [
            embeds.success(
              'Ayar Güncellendi',
              `Yetkili partner mesajlarının istatistiklere dahil edilmesi: \`${active ? 'AÇIK' : 'KAPALI'}\``
            )
          ]
        });
      }
    } catch (err) {
      return interaction.editReply({
        embeds: [embeds.error('Ayar Kaydedilemedi', err.message)]
      });
    }
  }
};
