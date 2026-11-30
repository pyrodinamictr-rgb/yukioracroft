/**
 * /partner-note Komutu
 * Partner sunucuları için yetkili not yönetimi (ekle, listele, ara, sil).
 */

const { SlashCommandBuilder } = require('discord.js');
const embeds = require('../utils/embeds');
const { isAdmin } = require('../utils/permissions');
const { formatDateTime } = require('../utils/timeUtils');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-note')
    .setDescription('Partner sunucuları için yetkili not yönetimi.')
    .addSubcommand(sub =>
      sub
        .setName('ekle')
        .setDescription('Bir partner sunucusuna not ekler.')
        .addStringOption(opt =>
          opt
            .setName('hedef')
            .setDescription('Davet kodu veya Sunucu ID')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt
            .setName('not')
            .setDescription('Eklenecek not metni')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('listele')
        .setDescription('Bir partner sunucusunun notlarını listeler.')
        .addStringOption(opt =>
          opt
            .setName('hedef')
            .setDescription('Davet kodu veya Sunucu ID')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('ara')
        .setDescription('Not metinleri içerisinde kelime araması yapar.')
        .addStringOption(opt =>
          opt
            .setName('kelime')
            .setDescription('Aranacak kelime')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('sil')
        .setDescription('Belirtilen ID\'ye sahip bir notu siler.')
        .addIntegerOption(opt =>
          opt
            .setName('not_id')
            .setDescription('Silinecek notun ID numarası')
            .setRequired(true)
        )
    ),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { noteService, settingsRepo }) {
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
      if (sub === 'ekle') {
        const hedef = interaction.options.getString('hedef');
        const notMetni = interaction.options.getString('not');

        const createdNote = noteService.addNote({
          guildId,
          inviteOrId: hedef,
          note: notMetni,
          authorId: interaction.user.id
        });

        return interaction.editReply({
          embeds: [
            embeds.success(
              'Not Eklendi',
              `**Not ID:** \`#${createdNote.id}\`\n**Hedef:** \`${createdNote.invite_code}\`\n**Not:** ${createdNote.note}`
            )
          ]
        });
      }

      if (sub === 'listele') {
        const hedef = interaction.options.getString('hedef');
        const notes = noteService.listNotes(guildId, hedef);

        if (!notes || notes.length === 0) {
          return interaction.editReply({
            embeds: [embeds.info('Not Bulunamadı', `\`${hedef}\` için kayıtlı aktif bir not bulunmuyor.`)]
          });
        }

        const lines = notes.map(n =>
          `• **[#${n.id}]** ${n.note}\n  *(Ekleyen: <@${n.author_id}> • Tarih: ${formatDateTime(n.created_at)})*`
        );

        return interaction.editReply({
          embeds: [
            embeds.info(`Partner Notları — ${hedef}`, lines.join('\n\n'))
          ]
        });
      }

      if (sub === 'ara') {
        const query = interaction.options.getString('kelime');
        const results = noteService.searchNotes(guildId, query);

        if (!results || results.length === 0) {
          return interaction.editReply({
            embeds: [embeds.info('Sonuç Yok', `"${query}" aramasıyla eşleşen bir not bulunamadı.`)]
          });
        }

        const lines = results.map(n =>
          `• **[#${n.id}]** \`${n.invite_code}\`: ${n.note} *(<@${n.author_id}>)*`
        );

        return interaction.editReply({
          embeds: [
            embeds.info(`Not Arama Sonuçları: "${query}"`, lines.join('\n\n'))
          ]
        });
      }

      if (sub === 'sil') {
        const notId = interaction.options.getInteger('not_id');
        const success = noteService.deleteNote(notId, guildId);

        if (success) {
          return interaction.editReply({
            embeds: [embeds.success('Not Silindi', `\`#${notId}\` numaralı not başarıyla silindi.`)]
          });
        } else {
          return interaction.editReply({
            embeds: [embeds.error('Not Bulunamadı', `\`#${notId}\` numaralı aktif bir not bulunamadı veya yetkiniz yok.`)]
          });
        }
      }
    } catch (err) {
      return interaction.editReply({
        embeds: [embeds.error('İşlem Başarısız', err.message)]
      });
    }
  }
};
