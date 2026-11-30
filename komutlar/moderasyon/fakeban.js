'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

const bekle = ms => new Promise(res => setTimeout(res, ms));

const TROLL_GIF = 'https://media.tenor.com/2s_j1p_Z-1sAAAAd/rickroll-dance.gif';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fakeban')
        .setDescription('Kullanıcıya sahte ban şakası yapar (Troll).')
        .setDMPermission(false)
        .addUserOption(opt => opt.setName('kisi').setDescription('Şaka yapılacak kişi').setRequired(true))
        .addStringOption(opt => opt.setName('sebep').setDescription('Sahte ban sebebi').setRequired(false)),

    async execute(interaction) {
        const hedef = interaction.options.getUser('kisi');
        const sebep = interaction.options.getString('sebep') || 'Sunucu huzurunu bozmak ve aşırı tatlı olmak';

        if (!hedef) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Lütfen şaka yapılacak kullanıcıyı etiketleyin! Örnek: \`.fakeban @kullanıcı [sebep]\``
            });
        }

        // 1. Aşama: Ciddi ve korkutucu resmi ban duyurusu
        const banMsg = await interaction.reply({
            content: `${EMOJILER.yargi} **[YASAKLAMA]** <@${hedef.id}> (\`${hedef.tag || hedef.username}\`) adlı kullanıcı sunucudan kalıcı olarak **YASAKLANDI!**\n> ${EMOJILER.kurallar} **Sebep:** \`${sebep}\`\n> ${EMOJILER.guvenlik} **Yetkili:** <@${interaction.user.id}>\n*Sunucu bağlantısı kesiliyor...*`
        });

        // 2. Aşama: 750ms Gerilim beklemesi
        await bekle(750);

        // 3. Aşama: Büyük sürpriz & Troll açığa çıkışı
        const embed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle(`${EMOJILER.dans} ŞAKA ŞAKA! YEMEDİN DİĞ Mİ?`)
            .setDescription(
                `### ${EMOJILER.dans} RAHATLA <@${hedef.id}>, BANLANMADIN!\n\n` +
                `<@${interaction.user.id}> sana sadece ufak bir sürpriz yaşatmak istedi! ${EMOJILER.kalp}\n\n` +
                `> *"Kabul et, o bir saniye boyunca Discord'u kapatıp açmayı düşündün değil mi?"* ${EMOJILER.ates}`
            )
            .setImage(TROLL_GIF)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        if (interaction.channel?.send) {
            await interaction.channel.send({
                content: `${EMOJILER.ates} **GÜNÜN TROLLÜ GELDİ!** <@${hedef.id}>`,
                embeds: [embed]
            });
        }

        // Sahte ban mesajını temizle
        if (banMsg && typeof banMsg.delete === 'function') {
            await banMsg.delete().catch(() => null);
        }
    }
};
