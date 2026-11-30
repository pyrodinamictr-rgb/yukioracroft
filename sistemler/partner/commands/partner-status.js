/**
 * /partner-status Komutu
 * Partner sunucusu durum takibi ve güncellemesi.
 */

const { SlashCommandBuilder } = require('discord.js');
const embeds = require('../utils/embeds');
const { isAdmin } = require('../utils/permissions');
const { formatDateTime } = require('../utils/timeUtils');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-status')
    .setDescription('Partner sunucularının durumunu yönetir ve takip eder.')
    .addSubcommand(sub =>
      sub
        .setName('guncelle')
        .setDescription('Bir partner sunucusunun durumunu günceller.')
        .addStringOption(opt =>
          opt
            .setName('hedef')
            .setDescription('Davet kodu veya Sunucu ID')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt
            .setName('durum')
            .setDescription('Yeni partnerlik durumu')
            .setRequired(true)
            .addChoices(
              { name: 'PRESENT (Mevcut / Aktif)', value: 'PRESENT' },
              { name: 'LEFT (Ayrıldı / Çıktı)', value: 'LEFT' },
              { name: 'UNKNOWN (Bilinmiyor)', value: 'UNKNOWN' },
              { name: 'PENDING_CHECK (Kontrol Edilecek)', value: 'PENDING_CHECK' },
              { name: 'REPARTNER_APPROVED (Yeniden Partner Onaylı)', value: 'REPARTNER_APPROVED' }
            )
        )
        .addStringOption(opt =>
          opt
            .setName('aciklama')
            .setDescription('Durum değişikliği gerekçesi veya açıklaması')
            .setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('goruntule')
        .setDescription('Bir partner sunucusunun durumunu ve değişiklik geçmişini görüntüler.')
        .addStringOption(opt =>
          opt
            .setName('hedef')
            .setDescription('Davet kodu veya Sunucu ID')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('listele')
        .setDescription('Belirli bir durumdaki tüm sunucuları listeler.')
        .addStringOption(opt =>
          opt
            .setName('durum')
            .setDescription('Listelenecek durum')
            .setRequired(true)
            .addChoices(
              { name: 'PRESENT (Aktifler)', value: 'PRESENT' },
              { name: 'LEFT (Ayrılanlar)', value: 'LEFT' },
              { name: 'UNKNOWN (Bilinmeyenler)', value: 'UNKNOWN' },
              { name: 'PENDING_CHECK (Kontrol Bekleyenler)', value: 'PENDING_CHECK' },
              { name: 'REPARTNER_APPROVED (Onaylılar)', value: 'REPARTNER_APPROVED' }
            )
        )
    ),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   * @param {Object} context
   */
  async execute(interaction, { statusService, settingsRepo }) {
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
      if (sub === 'guncelle') {
        const hedef = interaction.options.getString('hedef');
        const yeniDurum = interaction.options.getString('durum');
        const aciklama = interaction.options.getString('aciklama') || 'Açıklama belirtilmedi';

        const updateResult = statusService.updateStatus({
          guildId,
          inviteOrId: hedef,
          newStatus: yeniDurum,
          note: aciklama,
          updatedBy: interaction.user.id
        });

        return interaction.editReply({
          embeds: [
            embeds.success(
              'Durum Güncellendi',
              `**Sunucu ID:** \`#${updateResult.serverId}\`\n**Önceki Durum:** \`${updateResult.previousStatus}\`\n**Yeni Durum:** \`${updateResult.newStatus}\`\n**Açıklama:** ${updateResult.note}`
            )
          ]
        });
      }

      if (sub === 'goruntule') {
        const hedef = interaction.options.getString('hedef');
        const details = statusService.getServerStatusDetails(guildId, hedef);

        if (!details) {
          return interaction.editReply({
            embeds: [embeds.error('Bulunamadı', `\`${hedef}\` ile eşleşen bir partner sunucusu kaydı bulunamadı.`)]
          });
        }

        const server = details.server;
        const embed = embeds.info(
          `Sunucu Durumu: ${server.server_name || server.invite_code}`,
          [
            `• **Kayıt ID:** \`#${server.id}\``,
            `• **Davet Kodu:** \`${server.invite_code}\``,
            `• **Karşı Sunucu ID:** \`${server.external_guild_id || 'Bilinmiyor'}\``,
            `• **Mevcut Durum:** ${embeds.getStatusEmoji(server.status)} \`${server.status}\``,
            `• **İlk Partner:** ${formatDateTime(server.first_partnered_at)}`,
            `• **Son Partner:** ${formatDateTime(server.last_partnered_at)}`
          ].join('\n')
        );

        if (details.history && details.history.length > 0) {
          const histLines = details.history.slice(0, 5).map(h =>
            `• **${h.previous_status} ➔ ${h.new_status}** (${formatDateTime(h.created_at)} - <@${h.updated_by}>)\n  *${h.note || 'Not yok'}*`
          );
          embed.addFields({ name: `${embeds.EMOJIS.NOTE} Son Durum Değişiklikleri`, value: histLines.join('\n') });
        }

        return interaction.editReply({ embeds: [embed] });
      }

      if (sub === 'listele') {
        const durum = interaction.options.getString('durum');
        const servers = statusService.listServersByStatus(guildId, durum, 25);

        if (!servers || servers.length === 0) {
          return interaction.editReply({
            embeds: [embeds.info('Sonuç Yok', `\`${durum}\` durumunda kayıtlı herhangi bir partner sunucusu bulunamadı.`)]
          });
        }

        const lines = servers.map(s =>
          `• **[#${s.id}]** \`${s.invite_code}\` (${s.server_name || 'Bilinmeyen İsim'}) — Son: ${formatDateTime(s.last_partnered_at)}`
        );

        return interaction.editReply({
          embeds: [
            embeds.info(`Partner Sunucuları: ${durum} (${servers.length} Adet)`, lines.join('\n'))
          ]
        });
      }
    } catch (err) {
      return interaction.editReply({
        embeds: [embeds.error('İşlem Başarısız', err.message)]
      });
    }
  }
};
