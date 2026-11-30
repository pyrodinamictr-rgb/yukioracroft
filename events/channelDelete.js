const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const antiNuke = require('../sistemler/ayar_motorlari/antiNukeMotoru.js');

module.exports = {
    name: Events.ChannelDelete,
    async execute(channel, client) {
        if (!channel.guild) return;
        await antiNuke.korumaIsle(channel.guild, client, 'Kanal Silme', AuditLogEvent.ChannelDelete, channel.id);
        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            broadcastEvent('mod_action', { action: 'Kanal Silindi', channel: channel.name, guild: channel.guild.name });
        } catch {}
        const ayarlar = await db.veriyiGetir(channel.guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'kanal_olustur_sil')) return;
        const audit = await auditKaydiBul(
            channel.guild, AuditLogEvent.ChannelDelete,
            kayit => kayit.target?.id === channel.id,
            { gecikmeMs: 650, zamanAraligiMs: 10_000 }
        );
        const yapanKisi = audit?.executor ? `<@${audit.executor.id}> (${audit.executor.tag})` : 'Bilinmiyor / Sistem';
        const embed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setAuthor({ name: 'Bir Kanal Silindi', iconURL: channel.guild.iconURL({ extension: 'png' }) || undefined })
            .setDescription(`**Kanal:** \`${channel.name}\`\n**İşlemi Yapan:** ${yapanKisi}\n**Kategori:** ${channel.parent?.name || 'Kategori Yok'}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(channel.guild, ayarlar, 'sunucu', 'kanal_olustur_sil', { embeds: [embed] });
    }
};
