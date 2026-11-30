'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const rolBilgiPaneli = require('../sistemler/paneller/rolBilgiPaneli.js');
const { yoneticiMi } = require('../sistemler/yonetimYetkisi.js');
const WhitelistMotoru = require('../sistemler/whitelistMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rolbilgilendirme')
        .setDescription('Yukiora seviye avantajları, bildirim rolleri ve genel rol rehber paneli.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .addStringOption(opt =>
            opt.setName('mod')
                .setDescription('Gönderim modu (panel: tek parça etkileşimli panel, hepsi: tüm sayfaları alt alta gönder)')
                .setRequired(false)
                .addChoices(
                    { name: 'Tek Parça Etkileşimli Panel (Önerilen)', value: 'panel' },
                    { name: 'Tüm Sayfaları Alt Alta Gönder (Tam Kurulum)', value: 'hepsi' }
                )
        ),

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

        // Modu Belirle (Slash veya Prefix Argümanı)
        let mod = 'panel';
        if (ctx.options?.getString) {
            mod = ctx.options.getString('mod') || 'panel';
        } else if (Array.isArray(ctx.args) && ctx.args.length > 0) {
            const ilkArg = ctx.args[0].toLowerCase();
            if (ilkArg === 'hepsi' || ilkArg === 'tumu' || ilkArg === 'kur' || ilkArg === 'all') {
                mod = 'hepsi';
            }
        }

        const channel = ctx.channel || ctx.message?.channel;
        if (!channel) return;

        // Mod 1: 'hepsi' -> 4 ana paneli sıfır gecikmeyle arka arkaya kanala kurar
        if (mod === 'hepsi') {
            try {
                const bannerEmbed = rolBilgiPaneli.olusturBannerEmbed();
                const yetkiliEmbed = rolBilgiPaneli.olusturYetkiliEmbed();
                const ozelEmbed = rolBilgiPaneli.olusturOzelRollerEmbed();
                const botUyeEmbed = rolBilgiPaneli.olusturBotUyeEmbed();
                const bildirimEmbed = rolBilgiPaneli.olusturBildirimEmbed();
                const seviyeEmbed = rolBilgiPaneli.olusturSeviyeEmbed();

                // Hızlı ve seri gönderim (Dosya yükleme beklemesi olmadan, Discord CDN'den anında)
                await channel.send({ embeds: [bannerEmbed, yetkiliEmbed] });
                await channel.send({ embeds: [ozelEmbed, botUyeEmbed] });
                await channel.send({ embeds: [bildirimEmbed] });
                await channel.send({ embeds: [seviyeEmbed] });

                // Tetikleyici mesajı temizle
                if (ctx.message?.deletable) {
                    setTimeout(() => ctx.message.delete().catch(() => {}), 1000);
                }
                return;
            } catch (err) {
                console.error('[Rol Bilgilendirme Hepsi Modu Hatası]:', err);
                return await ctx.reply({
                    content: `${EMOJILER.ret} Paneller gönderilirken bir hata oluştu: \`${err.message}\``
                }).catch(() => {});
            }
        }

        // Mod 2: 'panel' (Varsayılan) -> Tek bir mesajda açılır menülü ve butonlu anında yüklenen interaktif panel
        try {
            const panelVerisi = rolBilgiPaneli.panelVerisiUret('genel');

            await channel.send({
                embeds: panelVerisi.embeds,
                components: panelVerisi.components
            });

            // Tetikleyici .rolbilgilendirme mesajını temizle
            if (ctx.message?.deletable) {
                setTimeout(() => ctx.message.delete().catch(() => {}), 1000);
            }
        } catch (err) {
            console.error('[Rol Bilgilendirme Panel Hatası]:', err);
            await ctx.reply({
                content: `${EMOJILER.ret} Rol bilgilendirme paneli oluşturulurken bir hata oluştu: \`${err.message}\``
            }).catch(() => {});
        }
    }
};
