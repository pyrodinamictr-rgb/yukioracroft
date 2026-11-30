'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const renkPaneli = require('../sistemler/paneller/renkPaneli.js');
const { yoneticiMi } = require('../sistemler/yonetimYetkisi.js');
const WhitelistMotoru = require('../sistemler/whitelistMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

const RENK_KANAL_ID = '1538553172002345070'; // 〃🫧ㆍrenk・al˙⋆✮

module.exports = {
    data: new SlashCommandBuilder()
        .setName('renkpaleti')
        .setDescription('Yukiora seviyeye göre renk paletleri ve seçim menüleri yönetimi.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('islem')
                .setDescription('İşlem (kur: panelleri kurar, 1-5: tek palet kurar, durum: mevcut rengi gösterir)')
                .setRequired(false)
                .addChoices(
                    { name: 'Tüm Paletleri Kanala Kur (Kurulum)', value: 'kur' },
                    { name: 'Palet 5 (Level 40+ Chunin)', value: '5' },
                    { name: 'Palet 4 (Level 30+ Kenshi)', value: '4' },
                    { name: 'Palet 3 (Level 20+ Daimyo)', value: '3' },
                    { name: 'Palet 2 (Level 10+ Jonin)', value: '2' },
                    { name: 'Palet 1 (Koşulsuz / Başlangıç)', value: '1' },
                    { name: 'Mevcut Rengimi Göster', value: 'durum' }
                )
        ),

    async execute(ctx) {
        const guild = ctx.guild;
        const member = ctx.member;
        const user = ctx.user || ctx.author;

        if (!guild || !member) return;

        // Parametreleri Çözümle
        let islem = null;
        if (ctx.options?.getString) {
            islem = ctx.options.getString('islem');
        }
        if (!islem && Array.isArray(ctx.args) && ctx.args.length > 0) {
            islem = ctx.args[0].toLowerCase();
        }

        const isDev = WhitelistMotoru.isDeveloper(user.id);
        const hasAdmin = member.permissions?.has(PermissionFlagsBits.Administrator) || member.permissions?.has(PermissionFlagsBits.ManageRoles);
        const isManager = yoneticiMi({ member, guild, user });
        const yetkiliMi = isDev || hasAdmin || isManager;

        const channel = ctx.channel || ctx.message?.channel;
        if (!channel) return;

        // 1. TAM KURULUM MODU (.renkpaleti kur / .renkkur)
        if (islem === 'kur' || islem === 'setup' || islem === 'hepsi' || islem === 'all') {
            if (!yetkiliMi) {
                return await ctx.reply({
                    content: `${EMOJILER.ret} Renk paletlerini kurabilmek için **Rolleri Yönet** veya **Yönetici** yetkisine sahip olmalısınız!`,
                    ephemeral: true
                }).catch(() => {});
            }

            try {
                await renkPaneli.tumPanelleriKur(channel);

                // Tetikleyici mesajı temizle
                if (ctx.message?.deletable) {
                    setTimeout(() => ctx.message.delete().catch(() => {}), 1000);
                } else if (ctx.replied === false && ctx.deferred === false) {
                    await ctx.reply({
                        content: `${EMOJILER.onay} Tüm renk paletleri başarıyla kanala kuruldu!`,
                        ephemeral: true
                    }).catch(() => {});
                }
                return;
            } catch (err) {
                console.error('[RenkPaleti Kurulum Hatası]:', err);
                return await ctx.reply({
                    content: `${EMOJILER.ret} Paneller kurulurken hata oluştu: \`${err.message}\``,
                    ephemeral: true
                }).catch(() => {});
            }
        }

        // 2. TEKİL PALET KURULUMU (.renkpaleti 1..5)
        const tekilPaletMatch = islem?.match(/^(?:palet)?([1-5])$/);
        if (tekilPaletMatch) {
            if (!yetkiliMi) {
                return await ctx.reply({
                    content: `${EMOJILER.ret} Palet kurabilmek için **Rolleri Yönet** yetkisine sahip olmalısınız!`,
                    ephemeral: true
                }).catch(() => {});
            }

            const pNo = parseInt(tekilPaletMatch[1], 10);
            try {
                const embed = renkPaneli.olusturPaletEmbed(pNo);
                const row = renkPaneli.olusturPaletMenu(pNo);
                await channel.send({ embeds: [embed], components: [row] });

                if (ctx.message?.deletable) {
                    setTimeout(() => ctx.message.delete().catch(() => {}), 1000);
                }
                return;
            } catch (err) {
                console.error('[RenkPaleti Tekil Kurulum Hatası]:', err);
                return await ctx.reply({
                    content: `${EMOJILER.ret} Palet ${pNo} kurulurken hata oluştu: \`${err.message}\``,
                    ephemeral: true
                }).catch(() => {});
            }
        }

        // 3. MEVCUT RENK BİLGİSİ / KULLANICI GÖRÜNTÜLEME (.renk veya normal kullanıcı)
        const mevcutRenkler = [];
        for (const roleId of renkPaneli.ALL_COLOR_ROLE_IDS) {
            if (member.roles.cache.has(roleId)) {
                mevcutRenkler.push(roleId);
            }
        }

        if (!yetkiliMi || islem === 'durum' || islem === 'renk' || islem === 'me') {
            if (mevcutRenkler.length > 0) {
                return await ctx.reply({
                    content: `${EMOJILER.roles} Aktif renk rolünüz: <@&${mevcutRenkler[0]}>\nRenk değiştirmek veya kaldırmak için <#${RENK_KANAL_ID}> kanalındaki açılır menüleri kullanabilirsiniz!`
                }).catch(() => {});
            } else {
                return await ctx.reply({
                    content: `${EMOJILER.bilgi} Şu anda üzerinizde aktif bir renk rolü bulunmuyor.\nBir renk seçmek için <#${RENK_KANAL_ID}> kanalındaki menüleri kullanabilirsiniz!`
                }).catch(() => {});
            }
        }

        // 4. YETKİLİ REHBER / BİLGİ EMBEDİ (.renkpaleti komutu yalın çağrıldığında)
        const rehberEmbed = new EmbedBuilder()
            .setColor(0x3ae1f1)
            .setTitle('Yukiora Renk Paleti Sistemi')
            .setDescription(
                `${EMOJILER.roles} **Renk paleti kanalı ve menüleri yapılandırma yönergeleri:**\n\n` +
                `• **Tüm Paletleri Kur:** \`.renkpaleti kur\` veya \`.renkkur\`\n` +
                `  *(Header banner ve 5 paleti seçim menüleriyle sırayla kanala atar)*\n\n` +
                `• **Tek Bir Palet Kur:** \`.renkpaleti <1-5>\`\n` +
                `  *(Örn: \`.renkpaleti 3\` sadece Palet 3'ü gönderir)*\n\n` +
                `• **Kanal:** <#${RENK_KANAL_ID}>\n` +
                `• **Aktif Renk Sayısı:** 38 adet özel gradyan ve pastel rol.`
            );

        return await ctx.reply({ embeds: [rehberEmbed] }).catch(() => {});
    }
};
