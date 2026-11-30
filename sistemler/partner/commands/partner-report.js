/**
 * /partner-report Komutu
 * Manuel olarak anlık günlük, haftalık veya aylık rapor oluşturur ve gönderir.
 */

const { SlashCommandBuilder, ChannelType } = require('discord.js');
const embeds = require('../utils/embeds');
const { isAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-report')
    .setDescription('Yetkili manuel partner raporu oluşturma.')
    .addStringOption(opt =>
      opt
        .setName('tur')
        .setDescription('Oluşturulacak rapor türü')
        .setRequired(true)
        .addChoices(
          { name: 'Günlük Rapor', value: 'daily' },
          { name: 'Haftalık Rapor', value: 'weekly' },
          { name: 'Aylık Rapor', value: 'monthly' }
        )
    )
    .addBooleanOption(opt =>
      opt
        .setName('zorla')
        .setDescription('Bugün zaten rapor gönderilmiş olsa bile tekrar gönderilsin mi?')
        .setRequired(false)
    )
    .addChannelOption(opt =>
      opt
        .setName('hedef_kanal')
        .setDescription('Raporun gönderileceği kanal (Boş bırakılırsa varsayılan rapor kanalı)')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    ),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { reportService, settingsRepo }) {
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guildId;
    const adminRoleId = settingsRepo.get(guildId, 'admin_role_id');
    const adminUsers = settingsRepo.get(guildId, 'admin_users');

    if (!isAdmin(interaction.member, adminRoleId, adminUsers)) {
      return interaction.editReply({
        embeds: [embeds.error('Yetki Reddedildi', 'Bu komutu kullanmak için yetkili rolüne veya Yönetici iznine sahip olmalısınız.')]
      });
    }

    const reportType = interaction.options.getString('tur');
    const force = interaction.options.getBoolean('zorla') || false;
    const targetChannel = interaction.options.getChannel('hedef_kanal');

    try {
      const result = await reportService.sendReport(
        interaction.client,
        guildId,
        reportType,
        force,
        targetChannel ? targetChannel.id : null
      );

      if (result.success) {
        return interaction.editReply({
          embeds: [
            embeds.success(
              'Rapor Başarıyla Gönderildi',
              `**Tür:** \`${reportType.toUpperCase()}\`\n**Dönem:** \`${result.dateKey}\`\n**Toplam Geçerli Partner:** \`${result.summary.totalPartners}\`\n**Mesaj ID:** \`${result.messageId}\``
            )
          ]
        });
      }

      if (result.reason === 'ALREADY_SENT') {
        return interaction.editReply({
          embeds: [
            embeds.warning(
              'Rapor Zaten Gönderilmiş',
              `Bu döneme (\`${result.dateKey}\`) ait rapor zaten başarıyla gönderilmiş. Tekrar göndermek istiyorsanız \`zorla: True\` seçeneğini kullanın.`
            )
          ]
        });
      }

      return interaction.editReply({
        embeds: [embeds.error('Rapor Gönderilemedi', `Gerekçe: ${result.reason || result.error || 'Bilinmiyor'}`)]
      });
    } catch (err) {
      return interaction.editReply({
        embeds: [embeds.error('Hata Oluştu', err.message)]
      });
    }
  }
};
