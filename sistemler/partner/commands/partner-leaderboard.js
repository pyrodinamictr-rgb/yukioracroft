/**
 * /partner-leaderboard Komutu
 * En çok geçerli partner yapan kullanıcıları sıralar.
 */

const { SlashCommandBuilder } = require('discord.js');
const embeds = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-leaderboard')
    .setDescription('En çok partner yapan kullanıcıların sıralamasını gösterir.')
    .addStringOption(option =>
      option
        .setName('donem')
        .setDescription('Sıralama dönemi seçiniz')
        .setRequired(false)
        .addChoices(
          { name: 'Günlük (Bugün)', value: 'gunluk' },
          { name: 'Haftalık (Bu Hafta)', value: 'haftalik' },
          { name: 'Aylık (Bu Ay)', value: 'aylik' },
          { name: 'Genel Toplam', value: 'toplam' }
        )
    ),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { statisticsService }) {
    await interaction.deferReply();

    const period = interaction.options.getString('donem') || 'toplam';
    const guildId = interaction.guildId;

    const periodTitles = {
      gunluk: 'Günlük',
      haftalik: 'Haftalık',
      aylik: 'Aylık',
      toplam: 'Genel Toplam'
    };

    try {
      const rankings = statisticsService.getLeaderboard(guildId, period, 10);
      const userRank = statisticsService.getUserRank(guildId, interaction.user.id, period);

      const embed = embeds.leaderboard(periodTitles[period] || period, rankings, userRank);
      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      await interaction.editReply({
        embeds: [embeds.error('Hata Oluştu', 'Sıralama tablosu oluşturulurken hata meydana geldi.')]
      });
    }
  }
};
