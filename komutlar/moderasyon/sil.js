'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const WhitelistMotoru = require('../../sistemler/whitelistMotoru.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sil')
        .setDescription('Kullanılan kanaldaki mesajları topluca siler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addIntegerOption(opt =>
            opt.setName('miktar')
                .setDescription('Silinecek mesaj sayısı (1-100)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(100)
        )
        .addUserOption(opt =>
            opt.setName('kullanici')
                .setDescription('Sadece bu kullanıcının mesajlarını siler')
                .setRequired(false)
        )
        .addBooleanOption(opt =>
            opt.setName('bot')
                .setDescription('Sadece bot mesajlarını siler')
                .setRequired(false)
        ),

    async execute(ctx) {
        const guild = ctx.guild;
        const member = ctx.member;
        const user = ctx.user || ctx.author;
        const channel = ctx.channel || ctx.message?.channel;

        if (!guild || !member || !channel) return;

        // 1. Yetki Denetimi: Mesajları Yönet, Yönetici veya Whitelist
        const isDev = WhitelistMotoru.isDeveloper(user.id);
        const hasAdmin = member.permissions?.has(PermissionFlagsBits.Administrator);
        const hasManage = member.permissions?.has(PermissionFlagsBits.ManageMessages);

        let modWl = false;
        try {
            modWl = await WhitelistMotoru.yetkiliMi(guild.id, member, 'moderasyon');
        } catch {}

        if (!isDev && !hasAdmin && !hasManage && !modWl) {
            return await ctx.reply({
                content: `${EMOJILER.ret} Bu komutu kullanabilmek için **Mesajları Yönet** veya **Yönetici** yetkisine sahip olmalısınız!`,
                ephemeral: true
            }).catch(() => {});
        }

        // 2. Bot Yetki Denetimi (Botun bu kanalda mesaj silme yetkisi var mı?)
        const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
        const botPerms = botMember?.permissionsIn ? botMember.permissionsIn(channel) : botMember?.permissions;
        if (!botPerms?.has(PermissionFlagsBits.ManageMessages)) {
            return await ctx.reply({
                content: `${EMOJILER.ret} Botun bu kanalda (<#${channel.id}>) **Mesajları Yönet** yetkisi bulunmuyor!`,
                ephemeral: true
            }).catch(() => {});
        }

        // 3. Miktar ve Filtreleri Belirle
        let miktar = null;
        let hedefKullanici = null;
        let sadeceBot = false;

        // Slash seçenekleri
        if (ctx.options?.getInteger) {
            miktar = ctx.options.getInteger('miktar');
            hedefKullanici = ctx.options.getUser?.('kullanici') || null;
            sadeceBot = ctx.options.getBoolean?.('bot') || false;
        }

        // Prefix Argüman Çözümlemesi (.sil 50, .sil 50 @user, .sil @user 50, .sil bot 50 vb.)
        if (Array.isArray(ctx.args) && ctx.args.length > 0) {
            for (const arg of ctx.args) {
                const clean = arg.trim().toLowerCase();
                if (/^\d+$/.test(clean)) {
                    const parsed = parseInt(clean, 10);
                    if (!isNaN(parsed) && parsed > 0 && miktar === null) {
                        miktar = parsed;
                    }
                } else if (clean === 'bot' || clean === 'bots') {
                    sadeceBot = true;
                } else if (clean.startsWith('<@') || /^\d{17,20}$/.test(clean)) {
                    const uId = clean.replace(/[<@!>]/g, '');
                    hedefKullanici = guild.client.users.cache.get(uId) || await guild.client.users.fetch(uId).catch(() => null);
                }
            }
        }

        // Miktar belirtilmediyse kullanıcıya rehber sun
        if (!miktar || miktar <= 0) {
            return await ctx.reply({
                content: `${EMOJILER.uyari} Lütfen silinecek mesaj miktarını belirtin!\n**Kullanım:** \`.sil <miktar>\` *(Örn: \`.sil 50\` veya \`.sil 100\`)*\n**Kullanıcıya özel:** \`.sil 50 @kullanıcı\`\n**Bot mesajları:** \`.sil 50 bot\``
            }).catch(() => {});
        }

        // Güvenlik tavanı: Tek seferde maksimum 300 mesaj
        if (miktar > 300) {
            miktar = 300;
        }

        // Tetikleyici .sil komut mesajını hemen sil (Kanal akışı temiz kalsın)
        if (ctx.message?.deletable) {
            await ctx.message.delete().catch(() => {});
        }

        try {
            let kalan = miktar;
            let toplamSilinen = 0;
            let eskiAtlanan = 0;
            const onDortGunOnce = Date.now() - (14 * 24 * 60 * 60 * 1000);

            // Paketler halinde (Discord bulkDelete maks 100) mesajları çek ve sil
            while (kalan > 0) {
                const fetchLimit = Math.min(kalan, 100);
                const fetchCount = (hedefKullanici || sadeceBot) ? 100 : fetchLimit;

                const messages = await channel.messages.fetch({ limit: fetchCount }).catch(() => null);
                if (!messages || messages.size === 0) break;

                let silinebilir = messages.filter(m => m.createdTimestamp > onDortGunOnce);
                const eski = messages.size - silinebilir.size;
                eskiAtlanan += eski;

                if (hedefKullanici) {
                    silinebilir = silinebilir.filter(m => m.author.id === hedefKullanici.id);
                }
                if (sadeceBot) {
                    silinebilir = silinebilir.filter(m => m.author.bot);
                }

                if (silinebilir.size > kalan) {
                    const keys = Array.from(silinebilir.keys()).slice(0, kalan);
                    silinebilir = silinebilir.filter((_, id) => keys.includes(id));
                }

                if (silinebilir.size === 0) break;

                const deleted = await channel.bulkDelete(silinebilir, true).catch(() => null);
                const deletedCount = deleted ? deleted.size : 0;
                toplamSilinen += deletedCount;
                kalan -= deletedCount;

                if (deletedCount === 0 || messages.size < fetchCount) break;
            }

            // Sonuç Bildirimi
            const { getEmoji } = require('../../sistemler/tasarim/designSystem.js');
            const { createErrorMessage } = require('../../sistemler/tasarim/messageFactory.js');
            const clearEmoji = getEmoji('moderation.clear');
            let sonucMetni = `${clearEmoji} **${toplamSilinen}** adet mesaj başarıyla temizlendi.`;
            if (hedefKullanici) {
                sonucMetni = `${clearEmoji} <@${hedefKullanici.id}> kullanıcısına ait **${toplamSilinen}** adet mesaj başarıyla temizlendi.`;
            } else if (sadeceBot) {
                sonucMetni = `${clearEmoji} Botlara ait **${toplamSilinen}** adet mesaj başarıyla temizlendi.`;
            }

            if (eskiAtlanan > 0 && toplamSilinen === 0) {
                sonucMetni += `\n> *(14 günden eski mesajlar Discord API kuralı gereği topluca silinemez.)*`;
            }

            const bilgiMesaji = await channel.send({ content: sonucMetni }).catch(() => null);

            // 3.5 saniye sonra bilgi mesajını otomatik temizle
            if (bilgiMesaji && typeof bilgiMesaji.delete === 'function') {
                setTimeout(() => {
                    bilgiMesaji.delete().catch(() => {});
                }, 3500);
            }
        } catch (err) {
            console.error('[Sil Komutu Hatası]:', err);
            const { createErrorMessage } = require('../../sistemler/tasarim/messageFactory.js');
            const errPayload = createErrorMessage({
                title: 'Mesaj Temizleme Başarısız',
                description: 'Mesajlar silinirken geçici bir Discord API sorunu oluştu.',
                ephemeral: false
            });
            const errMesaji = await channel.send({ content: errPayload.content }).catch(() => null);
            if (errMesaji?.deletable) {
                setTimeout(() => errMesaji.delete().catch(() => {}), 4000);
            }
        }
    }
};
