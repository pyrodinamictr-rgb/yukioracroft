const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const antiNuke = require('../sistemler/ayar_motorlari/antiNukeMotoru.js');

module.exports = {
    name: Events.ChannelCreate,
    async execute(channel, client) {
        if (!channel.guild) return;

        // KARANTİNA İZOLASYONU: Yeni oluşturulan kanallara karantina rolü için tam engelleme uygula
        const KARANTINA_ROL_ID = '1563924211872043159';
        const KARANTINA_KANAL_ID = '1567274974409007235';
        const MUSIC_BOT_ROLE_ID = '1568960381538406543';
        if (channel.id !== KARANTINA_KANAL_ID && channel.permissionOverwrites) {
            await channel.permissionOverwrites.edit(KARANTINA_ROL_ID, {
                ViewChannel: false,
                SendMessages: false,
                Connect: false,
                Speak: false
            }, { reason: 'Yeni Kanal Karantina İzolasyonu' }).catch(() => {});

            // Müzik botunun kanallarda embed ve ses kullanabilmesini sağla
            await channel.permissionOverwrites.edit(MUSIC_BOT_ROLE_ID, {
                ViewChannel: true,
                SendMessages: true,
                EmbedLinks: true,
                AttachFiles: true,
                Connect: true,
                Speak: true
            }, { reason: 'Yeni Kanal Müzik Botu Yetkilendirmesi' }).catch(() => {});
        }

        await antiNuke.korumaIsle(channel.guild, client, 'Kanal Oluşturma', AuditLogEvent.ChannelCreate, channel.id);
        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            broadcastEvent('mod_action', { action: 'Kanal Oluşturuldu', channel: channel.name, guild: channel.guild.name });
        } catch {}
        const ayarlar = await db.veriyiGetir(channel.guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'kanal_olustur_sil')) return;
        const audit = await auditKaydiBul(
            channel.guild, AuditLogEvent.ChannelCreate,
            kayit => kayit.target?.id === channel.id,
            { gecikmeMs: 650, zamanAraligiMs: 10_000 }
        );
        const yapanKisi = audit?.executor ? `<@${audit.executor.id}> (${audit.executor.tag})` : 'Bilinmiyor / Sistem';
        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setAuthor({ name: 'Yeni Kanal Oluşturuldu', iconURL: channel.guild.iconURL({ extension: 'png' }) || undefined })
            .setDescription(`**Kanal:** <#${channel.id}> (\`${channel.name}\`)\n**İşlemi Yapan:** ${yapanKisi}\n**Kategori:** ${channel.parent?.name || 'Kategori Yok'}\n**Tip:** ${String(channel.type)}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(channel.guild, ayarlar, 'sunucu', 'kanal_olustur_sil', { embeds: [embed] });
    }
};
