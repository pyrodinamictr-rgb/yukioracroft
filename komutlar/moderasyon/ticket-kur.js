const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket-kur')
        .setDescription('Üyelerin destek talebi açabileceği butonu bu kanala gönderir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const ticketEmoji = EMOJILER.ticket;
        const destekEmoji = EMOJILER.ticket_destek;

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`${destekEmoji || ''} 𓂃 ࣪˖ YUKİORA DESTEK & ÇÖZÜM MERKEZİ 𓂃 ࣪˖`)
            .setDescription([
                `«Sunucu yetkililerimizle doğrudan ve gizli olarak iletişime geçmek, soru/sorunlarınızı iletmek veya ekibimize katılmak için aşağıdaki butonları kullanabilirsiniz.»\n`,
                `˚ ✦ **HİZMET KATEGORİLERİ**`,
                `• **Genel Destek:** Şikayet, teknik yardım, oda/rol talepleri ve öneriler.`,
                `• **Yetkili Başvurusu:** Yukiora ekibine katılmak için başvuru formu ve mülakat süreci.\n`,
                `˚ ✦ **GİZLİLİK & GÜVENLİK**`,
                `«Oluşturulan destek talepleri yalnızca siz ve yönetim ekibimiz tarafından görülebilir. Gereksiz talep açılması disiplin cezası sebebidir.»`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const buton = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_ac_buton')
                .setLabel('Destek Talebi Oluştur')
                .setEmoji(btnEmoji(EMOJILER.ticket))
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('yetkili_basvuru_baslat')
                .setLabel('Yetkili Başvurusu Yap')
                .setEmoji(btnEmoji(EMOJILER.rozet_uyeler))
                .setStyle(ButtonStyle.Success)
        );

        await interaction.channel.send({ embeds: [embed], components: [buton] });
        await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.onay} Ticket paneli başarıyla <#${interaction.channel.id}> kanalına yerleştirildi!`,
            flags: 64
        });
    },
};
