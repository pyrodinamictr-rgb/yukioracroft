/**
 * interactionCreate Olayı
 * Slash komutlarının ve interaktif panel buton/menülerinin yönlendirilmesi.
 */

const logger = require('../utils/logger');
const embeds = require('../utils/embeds');

module.exports = {
  name: 'interactionCreate',

  /**
   * @param {import('discord.js').Interaction} interaction
   * @param {Object} context
   */
  async execute(interaction, context) {
    if (!interaction.guild) {
      if (interaction.isRepliable()) {
        return interaction.reply({
          embeds: [embeds.error('Geçersiz Kullanım', 'Bot komutları ve paneli yalnızca bir Discord sunucusu içerisinde kullanılabilir.')],
          ephemeral: true
        });
      }
      return;
    }

    // 1. Panel Buton ve Seçim Menüsü Etkileşimleri
    if (interaction.isButton() || interaction.isAnySelectMenu()) {
      if (interaction.customId && interaction.customId.startsWith('panel_')) {
        try {
          await context.panelService.handleInteraction(interaction);
        } catch (err) {
          logger.error(`[PANEL_INTERACTION] Hata oluştu: ${err.message}`, err);
        }
        return;
      }

      // Yetkili Partner İstatistik Menüsü (.partnerstat)
      if (interaction.customId && interaction.customId.startsWith('partnerstat_select_')) {
        try {
          await context.statisticsService.handleSelectInteraction(interaction);
        } catch (err) {
          logger.error(`[PARTNERSTAT_INTERACTION] Hata: ${err.message}`, err);
        }
        return;
      }
    }

    // 2. Partner Karşılama Masası (Partner Desk) Buton Etkileşimleri
    if (interaction.isButton() && interaction.customId) {
      if (interaction.customId === 'desk_call_staff') {
        try {
          await context.partnerDeskService.handleCallStaff(interaction);
        } catch (err) {
          logger.error(`[DESK_CALL_STAFF] Hata: ${err.message}`, err);
        }
        return;
      }

      if (interaction.customId === 'desk_submit_modal') {
        try {
          await context.partnerDeskService.handleOpenSubmitModal(interaction);
        } catch (err) {
          logger.error(`[DESK_SUBMIT_MODAL] Hata: ${err.message}`, err);
        }
        return;
      }

      if (interaction.customId.startsWith('desk_approve_')) {
        const pendingId = interaction.customId.replace('desk_approve_', '');
        try {
          await context.partnerDeskService.handleReviewApproval(interaction, pendingId);
        } catch (err) {
          logger.error(`[DESK_APPROVE] Hata: ${err.message}`, err);
        }
        return;
      }

      if (interaction.customId.startsWith('desk_reject_')) {
        const pendingId = interaction.customId.replace('desk_reject_', '');
        try {
          await context.partnerDeskService.handleReviewRejection(interaction, pendingId);
        } catch (err) {
          logger.error(`[DESK_REJECT] Hata: ${err.message}`, err);
        }
        return;
      }
    }

    // 3. Modal Form Gönderimleri
    if (interaction.isModalSubmit()) {
      if (interaction.customId === 'desk_modal_partner_text') {
        try {
          await context.partnerDeskService.handleModalSubmit(interaction);
        } catch (err) {
          logger.error(`[DESK_MODAL_SUBMIT] Hata: ${err.message}`, err);
        }
        return;
      }
    }

    // 4. Slash Komut Etkileşimleri
    if (!interaction.isChatInputCommand()) return;

    const command = interaction.client.commands.get(interaction.commandName);

    if (!command) {
      logger.warn(`Bilinmeyen komut çağrıldı: /${interaction.commandName}`);
      return interaction.reply({
        embeds: [embeds.error('Komut Bulunamadı', 'Bu komut bot sisteminde kayıtlı değil.')],
        ephemeral: true
      });
    }

    try {
      await command.execute(interaction, context);
    } catch (err) {
      logger.error(`/${interaction.commandName} komutu çalıştırılırken hata oluştu:`, err);

      const errorPayload = {
        embeds: [embeds.error('Komut Hatası', 'Komut işlenirken beklenmeyen bir hata meydana geldi.')],
        ephemeral: true
      };

      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(errorPayload).catch(() => null);
      } else {
        await interaction.reply(errorPayload).catch(() => null);
      }
    }
  }
};
