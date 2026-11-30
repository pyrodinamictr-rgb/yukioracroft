/**
 * /partner-stats Komutu
 * Kullanıcının geçerli partner istatistiklerini görüntüler.
 */

const { SlashCommandBuilder } = require('discord.js');
const embeds = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-stats')
    .setDescription('Bir kullanıcının geçerli partner istatistiklerini gösterir.')
    .addUserOption(option =>
      option
        .setName('kullanici')
        .setDescription('İstatistikleri görüntülenecek kullanıcı (Boş bırakılırsa kendiniz)')
        .setRequired(false)
    ),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { statisticsService }) {
    await interaction.deferReply();

    const targetUser = interaction.options.getUser('kullanici') || interaction.user;
    const guildId = interaction.guildId;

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

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      await interaction.editReply({
        embeds: [embeds.error('Hata Oluştu', 'İstatistikler alınırken beklenmeyen bir hata meydana geldi.')]
      });
    }
  }
};
