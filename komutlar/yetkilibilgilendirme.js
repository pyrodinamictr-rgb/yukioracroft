'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const rolBilgiPaneli = require('../sistemler/paneller/rolBilgiPaneli.js');
const { yoneticiMi } = require('../sistemler/yonetimYetkisi.js');
const WhitelistMotoru = require('../sistemler/whitelistMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yetkilibilgilendirme')
        .setDescription('Yukiora yönetim ve yetkili kadrosu rol hiyerarşisi bilgilendirme panelini gönderir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(ctx) {
        const guild = ctx.guild;
        const member = ctx.member;
        const user = ctx.user || ctx.author;

        if (!guild || !member) return;

        // Yetki Denetimi: Yöneticiler, Rol Yönetme Yetkisi olanlar veya Developer/Whitelist
        const isDev = WhitelistMotoru.isDeveloper(user.id);
        const hasAdmin = member.permissions?.has(PermissionFlagsBits.Administrator) || member.permissions?.has(PermissionFlagsBits.ManageRoles);
        const isManager = yoneticiMi({ member, guild, user });

        if (!isDev && !hasAdmin && !isManager) {
            return await ctx.reply({
                content: `${EMOJILER.ret} Bu komutu kullanabilmek için **Rolleri Yönet** veya **Yönetici** yetkisine sahip olmalısınız.`,
                ephemeral: true
            }).catch(() => {});
        }

        const channel = ctx.channel || ctx.message?.channel;
        if (!channel) return;

        try {
            // Anında yükleme için Discord CDN bağlantılı banner
            const bannerEmbed = new EmbedBuilder()
                .setColor(0x3ae1f1)
                .setTitle('YUKİORA • YÖNETİM & YETKİLİ KADROSU')
                .setDescription('Sunucumuzun güvenliğini, düzenini ve yönetimini sağlayan tüm kadromuzun resmi hiyerarşisi aşağıdadır.')
                .setImage(rolBilgiPaneli.CDN_GIF_URL);

            // Yetkili Hiyerarşi Embed'i (Kullanıcının talep ettiği tam başlık ve format)
            const { ROLLER, EMOJILER: E } = rolBilgiPaneli;
            const yetkiliEmbed = new EmbedBuilder()
                .setColor(0x3ae1f1)
                .setTitle('YUKİORA ROL BİLGİLENDİRME')
                .setDescription('Sunucumuzdaki tüm yönetim ve yetkili kadrosunun rol hiyerarşisi ve sorumlulukları aşağıda listelenmiştir.')
                .addFields(
                    {
                        name: `${E.ustDuzey} ÜST DÜZEY`,
                        value: `<@&${ROLLER.kurucu}> — Kurucu ve kurucu ortaklarının sahip olduğu roldür.\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.tech}> — Daha iyi bir Yukiora için geliştirilmiş botlarımızın sahip olduğu roldür.\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                        inline: false
                    },
                    {
                        name: `${E.yoneticiEkibi} 𝗬Ö𝗡𝗘𝗧İ𝗖İ 𝗘𝗞İ𝗕İ`,
                        value: `<@&${ROLLER.yonetimEkibi}>\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                        inline: false
                    },
                    {
                        name: `${E.yonetimKadrosu} YÖNETİM KADROSU`,
                        value: `<@&${ROLLER.ronin}> — Baş Yönetici\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.hayate}> — Orta Yönetici\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.hatamoto}> — Alt Yönetici\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                        inline: false
                    },
                    {
                        name: `${E.yetkiliEkibi} 𝗬𝗘𝗧𝗞İ𝗟İ 𝗘𝗞İ𝗕İ`,
                        value: `<@&${ROLLER.yetkiliEkibi}>\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                        inline: false
                    },
                    {
                        name: `${E.ustYetkili} ÜST YETKİLİ TÜRLERİ`,
                        value: `<@&${ROLLER.choso}> — Baş Admin / Yönetim Stajı\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.shogun}> — Admin Ekibi\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.zen}> — Baş Moderatör Ekibi\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                        inline: false
                    },
                    {
                        name: `${E.altYetkili} ALT YETKİLİ TÜRLERİ`,
                        value: `<@&${ROLLER.sora}> — Moderatör Ekibi\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.kaizen}> — Denemeyi başarıyla tamamlayan yetkililerimizin eriştiği rol\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.kohai}> — Deneme yetkilisidir, ilk yetkili rolümüzdür\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                        inline: false
                    },
                    {
                        name: `${E.yetkiliTurleri} YETKİLİ TÜRLERİ`,
                        value: `<@&${ROLLER.partnerYetkilisi}> — Sunucumuzun büyümesi adına partnerlik yapan ekibimizdir\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.sohbetYetkilisi}> — Yazılı kanalları gözlemleyen genel chat idaresi ile ilgilenen yetkili rolüdür\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.sesYetkilisi}> — Sesli kanallarını gözlemleyen genel ses idaresi ile ilgilenen yetkili rolüdür\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.ticketYetkilisi}> — Açılan ticketlarla ilgilenme yetkisi olan yetkililerdir`,
                        inline: false
                    }
                )
                .setFooter({ text: 'Yukiora Tech' });

            // Sıfır gecikmeyle gönder (Dosya yüklemesi yok, anında 50ms)
            await channel.send({
                embeds: [bannerEmbed, yetkiliEmbed]
            });

            // Tetikleyici mesajı temizle
            if (ctx.message?.deletable) {
                setTimeout(() => ctx.message.delete().catch(() => {}), 1000);
            }
        } catch (err) {
            console.error('[Yetkili Bilgilendirme Komut Hatası]:', err);
            await ctx.reply({
                content: `${EMOJILER.ret} Yetkili bilgilendirme paneli gönderilirken bir hata oluştu: \`${err.message}\``
            }).catch(() => {});
        }
    }
};
