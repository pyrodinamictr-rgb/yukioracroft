'use strict';
const { EMOJILER } = require('../../sistemler/emojiler.js');

const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { PermissionFlagsBits, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { cezalarKanalinaLogDusun, MUTE_LOG_KANAL_ID } = require('../../sistemler/cezaLogYardimcisi.js');
const WhitelistMotoru = require('../../sistemler/whitelistMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unmute')
        .setDescription('Kullanıcının susturmasını (timeout) kaldırır.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Susturması kaldırılacak kullanıcı.')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Susturmayı kaldırma sebebi.')
            .setMaxLength(1000)
            .setRequired(false)),

    async execute(interaction) {
        // 1. Hedef kullanıcıyı belirle
        let hedefUser = interaction.options?.getUser?.('kullanici');
        if (!hedefUser) {
            const rawArgs = interaction.options?.args || interaction.args || [];
            if (rawArgs[0]) {
                const temizId = rawArgs[0].replace(/[<@!>]/g, '');
                hedefUser = interaction.guild?.members?.cache?.get(temizId)?.user
                    || interaction.client.users.cache.get(temizId)
                    || await interaction.client.users.fetch(temizId).catch(() => null);
            }
        }

        if (!hedefUser) {
            const hata = {
                content: `${EMOJILER.uyari || '⚠️'} Lütfen susturmasını açmak istediğiniz kullanıcıyı belirtin!\n**Kullanım:** \`.sustur aç @üye [sebep]\` veya \`.susturaç @üye\``
            };
            if (interaction.reply && !interaction.replied) return await interaction.reply(hata);
            return yanitSozlesmesi.yanitiDuzenle(interaction, hata);
        }

        const hedefMember = await interaction.guild.members.fetch(hedefUser.id).catch(() => null);
        if (!hedefMember) {
            const hata = { content: `${EMOJILER.uyari || '⚠️'} Belirtilen kullanıcı sunucuda bulunamadı!` };
            if (interaction.reply && !interaction.replied) return await interaction.reply(hata);
            return yanitSozlesmesi.yanitiDuzenle(interaction, hata);
        }

        // Yetki kontrolü
        const yetkiliId = interaction.user?.id || interaction.author?.id;
        const isDev = WhitelistMotoru.isDeveloper(yetkiliId);
        const yetkisiVar = isDev
            || yetkiliId === interaction.guild.ownerId
            || interaction.member?.permissions?.has(PermissionFlagsBits.ModerateMembers)
            || interaction.member?.permissions?.has(PermissionFlagsBits.Administrator);

        if (!yetkisiVar) {
            const yetkiYok = {
                content: `${EMOJILER.uyari || '⚠️'} Bu komutu kullanmak için üyeleri yönet (Moderate Members) yetkisine sahip olmalısınız!`,
                flags: 64
            };
            if (interaction.reply && !interaction.replied) return await interaction.reply(yetkiYok);
            return yanitSozlesmesi.yanitiDuzenle(interaction, yetkiYok);
        }

        // Hiyerarşi kontrolü
        if (!isDev && yetkiliId !== interaction.guild.ownerId) {
            if (hedefMember.roles.highest.position >= interaction.member.roles.highest.position) {
                const hiyerarsi = {
                    content: `${EMOJILER.uyari || '⚠️'} Hedef üyenin rolü sizinkiyle eşit veya daha yüksek olduğu için işlem uygulayamazsınız!`,
                    flags: 64
                };
                if (interaction.reply && !interaction.replied) return await interaction.reply(hiyerarsi);
                return yanitSozlesmesi.yanitiDuzenle(interaction, hiyerarsi);
            }
        }

        // Aktif susturma kontrolü
        const aktifTimeout = hedefMember.communicationDisabledUntilTimestamp && hedefMember.communicationDisabledUntilTimestamp > Date.now();
        if (!aktifTimeout) {
            const mesaj = {
                content: `${EMOJILER.uyari || '⚠️'} <@${hedefMember.id}> kullanıcısının şu anda aktif bir susturması (timeout) bulunmuyor.`
            };
            if (interaction.reply && !interaction.replied) return await interaction.reply(mesaj);
            return yanitSozlesmesi.yanitiDuzenle(interaction, mesaj);
        }

        // Sebep belirle
        let sebep = interaction.options?.getString?.('sebep');
        if (!sebep) {
            const rawArgs = interaction.options?.args || interaction.args || [];
            if (rawArgs.length > 1) {
                sebep = rawArgs.slice(1).join(' ').trim();
            }
        }
        sebep = sebep || 'Yetkili tarafından susturma açıldı.';

        // Susturmayı kaldır
        try {
            await hedefMember.timeout(null, `${interaction.user?.tag || interaction.author?.tag || yetkiliId}: ${sebep}`);
        } catch (err) {
            const hataMesaj = {
                content: `${EMOJILER.uyari || '⚠️'} Kullanıcının susturması kaldırılırken hata oluştu: \`${err.message}\``
            };
            if (interaction.reply && !interaction.replied) return await interaction.reply(hataMesaj);
            return yanitSozlesmesi.yanitiDuzenle(interaction, hataMesaj);
        }

        // Sicile işle
        await db.pool.query(
            'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
            [interaction.guild.id, hedefMember.id, 'unmute', yetkiliId, sebep]
        ).catch(() => {});

        // Log kanalına ilet
        await cezalarKanalinaLogDusun({
            guild: interaction.guild,
            hedefId: hedefMember.id,
            hedefTag: hedefMember.user?.tag || hedefMember.id,
            yetkiliId,
            yetkiliTag: interaction.user?.tag || interaction.author?.tag || yetkiliId,
            islemTuru: 'unmute',
            sebep
        });

        const sonucEmbed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.uyari || '⚠️'} Susturma Kaldırıldı`)
            .setDescription([
                `• **Kullanıcı:** <@${hedefMember.id}> (\`${hedefMember.user?.tag || hedefMember.id}\`)`,
                `• **Yetkili:** <@${yetkiliId}>`,
                `• **Sebep:** \`${sebep}\``,
                `• **Kayıt:** <#${MUTE_LOG_KANAL_ID}> kanalına iletildi.`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Moderasyon • .sustur aç' })
            .setTimestamp();

        const payload = { embeds: [sonucEmbed] };
        if (interaction.reply && !interaction.replied) return await interaction.reply(payload);
        return yanitSozlesmesi.yanitiDuzenle(interaction, payload);
    }
};
