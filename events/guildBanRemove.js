const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');

module.exports = {
    name: Events.GuildBanRemove,
    async execute(ban) {
        const { guild, user } = ban;
        const ayarlar = await db.veriyiGetir(guild.id);
        if (!logKanalIdGetir(ayarlar, 'moderasyon', 'ban')) return;
        const audit = await auditKaydiBul(
            guild, AuditLogEvent.MemberBanRemove,
            kayit => kayit.target?.id === user.id,
            { gecikmeMs: 650, zamanAraligiMs: 10_000 }
        );
        const yapanKisi = audit?.executor ? `<@${audit.executor.id}> (${audit.executor.tag})` : 'Bilinmiyor / Sistem';
        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setAuthor({ name: 'Bir Üyenin Yasağı Kaldırıldı', iconURL: user.displayAvatarURL({ extension: 'png' }) })
            .setDescription(`**Kullanıcı:** <@${user.id}> (\`${user.tag}\`)\n**Yetkili:** ${yapanKisi}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(guild, ayarlar, 'moderasyon', 'ban', { embeds: [embed] });

        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            broadcastEvent('mod_action', { action: 'unban', user: user.tag, guild: guild.name });
        } catch {}
    }
};
