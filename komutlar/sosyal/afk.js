'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const AfkMotoru = require('../../sistemler/afkMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('afk')
        .setDescription('AFK moduna geçersiniz. Birisi sizi etiketlediğinde bot sebebinizi bildirir.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('sebep')
                .setDescription('Neden AFK olduğunuza dair açıklama (Örn: Ders çalışıyorum, Yemekteyim...)')
                .setRequired(false)
                .setMaxLength(200)
        ),

    async execute(interaction) {
        const user = interaction.user || interaction.author;
        const guild = interaction.guild;
        if (!guild || !user) return;

        const args = interaction.args || [];
        let sebep = interaction.options?.getString?.('sebep');

        if (!sebep && args.length > 0) {
            sebep = args.join(' ');
        }

        sebep = sebep ? sebep.trim().slice(0, 200) : 'Şu an AFK';

        const eskiBilgi = AfkMotoru.afkGetir(guild.id, user.id);
        await AfkMotoru.afkYap(guild.id, user.id, sebep);

        const afkIkon = EMOJILER.afk || EMOJILER.uyku || '<:skull_skullcatsleepy:1562192466764103701>';
        const okIkon = EMOJILER.sag_ok || EMOJILER['3770_this_animated_right'] || '<a:3770_this_animated_right:1561682289321189406>';
        const bilgiIkon = EMOJILER.bilgi || EMOJILER.exclamation_animated || '<a:exclamation_animated:1561682296686379049>';
        const pariltiIkon = EMOJILER.pinksparklebutterfly || EMOJILER.parilti || '<a:pinksparklebutterfly:1561703759229231194>';

        const yanitMetni = eskiBilgi
            ? `${pariltiIkon} <@${user.id}> AFK sebebiniz güncellendi!\n> ${okIkon} **Yeni Sebep:** ${sebep}`
            : `${afkIkon} <@${user.id}> başarıyla AFK moduna geçtiniz!\n> ${okIkon} **Sebep:** ${sebep}\n> ${bilgiIkon} *Birisi sizi etiketlediğinde bot sebebinizi bildirecektir. Chat'e mesaj yazdığınızda AFK modunuz otomatik kaldırılır.*`;

        const yanit = await (interaction.reply
            ? interaction.reply({ content: yanitMetni })
            : interaction.channel.send({ content: yanitMetni }));

        // Kanal akışını temiz tutmak için 4 saniye sonra komut yanıtını otomatik temizle
        if (yanit && typeof yanit.delete === 'function') {
            setTimeout(() => {
                yanit.delete().catch(() => null);
            }, 4000).unref();
        }

        // Prefix ile yazıldıysa kullanıcının .afk mesajını da temizle
        if (interaction.message && typeof interaction.message.delete === 'function') {
            setTimeout(() => {
                interaction.message.delete().catch(() => null);
            }, 3000).unref();
        }
    }
};
