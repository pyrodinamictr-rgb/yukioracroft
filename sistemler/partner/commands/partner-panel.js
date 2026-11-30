/**
 * /partner-panel Komutu
 * İnteraktif Yönetim Panelini açar.
 */

const { SlashCommandBuilder } = require('discord.js');
const embeds = require('../utils/embeds');
const { isAdmin } = require('../utils/permissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-panel')
    .setDescription('İnteraktif bot yönetim panelini açar (Kanal, rol ve üye seçimi).'),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { panelService, settingsRepo }) {
    const guildId = interaction.guildId;
    const adminRoleId = settingsRepo.get(guildId, 'admin_role_id');
    const adminUsers = settingsRepo.get(guildId, 'admin_users');

    if (!isAdmin(interaction.member, adminRoleId, adminUsers)) {
      return interaction.reply({
        embeds: [embeds.error('Yetki Reddedildi', 'Bu paneli yalnızca sunucu yöneticileri veya yetkili üyeler açabilir.')],
        ephemeral: true
      });
    }

    const payload = panelService.buildMainPanel(guildId);
    await interaction.reply(payload);
  }
};
