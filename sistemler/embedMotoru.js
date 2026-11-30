const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const db = require('./veritabani.js');


module.exports = {
    async embedOlusturmaIstegi(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        // Herhangi bir limit veya premium kısıtlaması olmadan modal aç

        // 3. Sınırın altındaysa veya Premium'sa Modal (Form) açarak tasarım sihirbazını başlat
        const modal = new ModalBuilder()
            .setCustomId('embed_olustur_modal')
            .setTitle('Kişisel Embed Tasarımcısı');

        modal.addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('embed_isim').setLabel('Taslak İsmi (Kategori için)').setStyle(TextInputStyle.Short).setPlaceholder('Örn: duyuru1').setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('embed_baslik').setLabel('Embed Başlığı').setStyle(TextInputStyle.Short).setPlaceholder('Buraya başlık yazın...').setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('embed_aciklama').setLabel('Embed Açıklaması (İçerik)').setStyle(TextInputStyle.Paragraph).setPlaceholder('Mesajınızı buraya yazın...').setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('embed_renk').setLabel('Renk Kodu (HEX)').setStyle(TextInputStyle.Short).setPlaceholder('#5865F2').setValue('#5865F2').setRequired(true)
            )
        );

        return interaction.showModal(modal);
    }
};
