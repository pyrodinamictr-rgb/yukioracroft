/**
 * /partner-search Komutu
 * Kayıtlı partner sunucularında davet kodu veya sunucu adına göre arama yapar.
 */

const { SlashCommandBuilder } = require('discord.js');
const embeds = require('../utils/embeds');
const { formatDateTime } = require('../utils/timeUtils');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-search')
    .setDescription('Kayıtlı partner sunucularında arama yapar.')
    .addStringOption(option =>
      option
        .setName('kelime')
        .setDescription('Aranacak davet kodu veya sunucu adı')
        .setRequired(true)
    ),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { partnerRepo }) {
    await interaction.deferReply({ ephemeral: true });

    const query = interaction.options.getString('kelime');
    const guildId = interaction.guildId;

    try {
      const results = partnerRepo.searchServers(guildId, query, 10);

      if (!results || results.length === 0) {
        return interaction.editReply({
          embeds: [embeds.info('Sonuç Yok', `"${query}" aramasıyla eşleşen bir partner kaydı bulunamadı.`)]
        });
      }

      const lines = results.map(s => {
        const name = s.server_name ? `**${s.server_name}**` : `\`${s.invite_code}\``;
        return `• **[#${s.id}]** ${name}\n  - Davet: \`${s.invite_code}\` | Durum: ${embeds.getStatusEmoji(s.status)} \`${s.status}\`\n  - Son İşlem: ${formatDateTime(s.last_partnered_at)}`;
      });

      const embed = embeds.info(`Partner Arama Sonuçları: "${query}"`, lines.join('\n\n'));
      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      return interaction.editReply({
        embeds: [embeds.error('Arama Hatası', err.message)]
      });
    }
  }
};
