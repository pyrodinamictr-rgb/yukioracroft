const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, ActionRowBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, EmbedBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('embed-olustur')
        .setDescription('Kişisel embed taslakları oluşturun ve sisteme kaydedin.')
        .setDMPermission(false),

    async execute(interaction) {
        if (typeof interaction.showModal === 'function' && !interaction.message) {
            const modal = new ModalBuilder()
                .setCustomId('embed_olustur_modal')
                .setTitle('Kişisel Embed Tasarımcısı');

            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_isim').setLabel('Taslak İsmi (Örn: duyuru1)').setStyle(TextInputStyle.Short).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_baslik').setLabel('Embed Başlığı (İsteğe Bağlı)').setStyle(TextInputStyle.Short).setRequired(false)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_aciklama').setLabel('Embed Açıklaması (İçerik)').setStyle(TextInputStyle.Paragraph).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_renk').setLabel('Renk Kodu (HEX)').setStyle(TextInputStyle.Short).setValue('#5865F2').setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_gorsel').setLabel('Görsel / GIF Linki (İsteğe Bağlı)').setStyle(TextInputStyle.Short).setPlaceholder('https://... resim linki').setRequired(false))
            );

            return yanitSozlesmesi.modalGoster(interaction, modal);
        }

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`${EMOJILER.parilti || EMOJILER.elmas} Kişisel Embed Tasarımcısı`)
            .setDescription(
                `Kendi özel Discord embed mesajınızı oluşturmak ve kaydetmek için aşağıdaki butona tıklayın:\n\n` +
                `• Başlık, açıklama metni, HEX renk kodu ve görsel linki ekleyebilirsiniz.\n` +
                `• Kaydedilen taslağınızı \`.embed-gonder <isim>\` ile istediğiniz kanala gönderebilirsiniz.`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('embed_btn_modal_ac')
                .setLabel('Embed Formunu Aç')
                .setEmoji(btnEmoji(EMOJILER.parilti) || btnEmoji(EMOJILER.elmas))
                .setStyle(ButtonStyle.Primary)
        );

        return await interaction.reply({ embeds: [embed], components: [row] });
    }
};
