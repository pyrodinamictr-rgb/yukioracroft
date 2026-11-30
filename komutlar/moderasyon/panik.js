'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('panik')
        .setDescription('Acil durum protokolü: Tüm metin kanallarını @everyone için anında kilitler veya açar.')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('durum')
                .setDescription('Kilit durumu (kapat = kilitle, ac = kilidi kaldır)')
                .setRequired(false)
                .addChoices(
                    { name: 'Tüm Sunucuyu Kilitle (Panik)', value: 'kapat' },
                    { name: 'Kilitleri Kaldır (Normal Mod)', value: 'ac' }
                )
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = interaction.user.id === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        const durum = interaction.options.getString('durum') || 'kapat';
        const kilitle = durum === 'kapat';
        const kilitEmoji = kilitle ? (EMOJILER.kilit_kapali || EMOJILER.ret) : (EMOJILER.kilit_acik || EMOJILER.onay);

        let count = 0;
        try {
            const cache = guild.channels?.cache;
            const channelsList = typeof cache?.filter === 'function'
                ? Array.from(cache.filter(c => (c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement) && c.permissionOverwrites).values())
                : Array.from(cache?.values() || []).filter(c => (c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement) && c.permissionOverwrites);

            for (const ch of channelsList) {
                try {
                    await ch.permissionOverwrites.edit(guild.id, {
                        SendMessages: kilitle ? false : null
                    }, { reason: `Yukiora Acil Panik Protokolü (${interaction.user.tag})` });
                    count++;
                } catch {}
            }

            // SSE yayını
            if (global.broadcastSSE) {
                global.broadcastSSE('EMERGENCY_LOCKDOWN', {
                    guildId: guild.id,
                    guildName: guild.name,
                    locked: kilitle,
                    affectedCount: count,
                    executor: interaction.user.tag
                });
            }

            const embed = new EmbedBuilder()
                .setColor(kilitle ? '#ef4444' : '#10b981')
                .setTitle(`${kilitEmoji} Acil Durum Panik Protokolü`)
                .setDescription(kilitle
                    ? `${EMOJILER.siren} **ACİL DURUM İLAN EDİLDİ!**\nSunucudaki **${count}** metin kanalı \`@everyone\` için geçici olarak mesaj gönderimine kapatıldı.`
                    : `${EMOJILER.onay} **ACİL DURUM KALDIRILDI!**\nSunucudaki **${count}** metin kanalının kilidi kaldırıldı ve normal işleyişe dönüldü.`
                )
                .addFields(
                    { name: 'İşlem Yapan', value: `<@${interaction.user.id}> (${interaction.user.tag})`, inline: true },
                    { name: 'Etkilenen Kanallar', value: `\`${count}\` Metin Kanalı`, inline: true },
                    { name: 'Protokol Durumu', value: kilitle ? `${EMOJILER.kirmizi_nokta} **KİLİTLİ**` : `${EMOJILER.yesil_nokta} **AÇIK**`, inline: true }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        } catch (error) {
            console.error('[HATA - komutlar/moderasyon/panik.js]', error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Panik protokolü çalıştırılırken bir hata oluştu: \`${error.message}\``
            });
        }
    }
};
