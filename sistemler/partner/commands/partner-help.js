/**
 * /partner-help Komutu
 * Botun tüm komutlarını ve çalışma prensiplerini detaylıca açıklar.
 */

const { SlashCommandBuilder } = require('discord.js');
const embeds = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('partner-help')
    .setDescription('Partner Takip Botu komut ve kullanım kılavuzu.'),

  /**
   * @param {import('discord.js').ChatInputCommandInteraction} interaction
   */
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const embed = embeds.info(`${embeds.EMOJIS.YUKİORA} PARTNER TAKİP BOTU — KULLANIM KILAVUZU`)
      .setDescription(
        'Bu bot, sunucunuzdaki partnerlik faaliyetlerini otomatik takip eder, mükerrer paylaşımları engeller, üye performanslarını ölçer ve raporlar üretir.'
      )
      .addFields(
        {
          name: `${embeds.EMOJIS.STAFF_MEMBERS} Kullanıcı Komutları`,
          value: [
            '• `.stats` veya `/partner-stats [kullanıcı]`: Belirtilen üyenin (veya kendinizin) günlük, haftalık, aylık ve toplam geçerli partner istatistiklerini gösterir.',
            '• `.top` veya `/partner-leaderboard [dönem]`: Günlük, haftalık, aylık veya genel toplam bazında en çok partner yapan üyeleri listeler.',
            '• `.yardım` veya `/partner-help`: Bu yardım menüsünü görüntüler.'
          ].join('\n')
        },
        {
          name: `${embeds.EMOJIS.SETTINGS} Yönetim ve Denetim Komutları (Yetkili)`,
          value: [
            '• `.partnerkur`: **İnteraktif Karşılama Masası** (Yetkili Çağır & 4000 karakterlik Metin Gönder formu kurar).',
            '• `.panel`: **İnteraktif Kurulum Paneli** (ID girmeden kanal, rol ve yetkili üyeleri buton/menülerle seçmenizi sağlar).',
            '• `/partner-note ekle|listele|ara|sil`: Partner sunucuları hakkında notlar alır, geçmişi sorgular.',
            '• `/partner-status guncelle|goruntule|listele`: Karşı sunucunun aktiflik (PRESENT, LEFT, vb.) durumunu yönetir.',
            '• `/partner-search [kelime]`: Kayıtlı partner sunucularını davet kodu veya isimle arar.',
            '• `/partner-report [tür] [zorla] [kanal]`: Manuel günlük, haftalık veya aylık rapor tetikler.'
          ].join('\n')
        },
        {
          name: `${embeds.EMOJIS.COOLDOWN} Tekrar Partner (Cooldown) Sistemi`,
          value: [
            '• Aynı sunucunun davet bağlantısı 60 dakika içinde tekrar paylaşılamaz.',
            '• Cooldown süresi dolmadan atılan mesajlar otomatik silinir ve istatistiğe eklenmez.',
            '• Kullanıcıya kalan süreyi dinamik gösteren geçici bir uyarı gönderilir.',
            '• Farklı davet bağlantılarıyla aynı sunucunun tekrar sayılması API doğrulamasıyla engellenir.'
          ].join('\n')
        }
      );

    await interaction.editReply({ embeds: [embed] });
  }
};
