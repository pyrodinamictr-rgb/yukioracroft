const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const antiNuke = require('../sistemler/ayar_motorlari/antiNukeMotoru.js');

module.exports = {
    name: Events.GuildRoleCreate,
    async execute(role, client) {
        const guild = role.guild;
        await antiNuke.korumaIsle(guild, client, 'Rol Oluşturma', AuditLogEvent.RoleCreate, role.id);
        const ayarlar = await db.veriyiGetir(guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'rol_olustur_sil')) return;
        const audit = await auditKaydiBul(
            guild, AuditLogEvent.RoleCreate,
            kayit => kayit.target?.id === role.id,
            { gecikmeMs: 900, zamanAraligiMs: 10_000 }
        );
        const yapanKisi = audit?.executor ? `<@${audit.executor.id}> (${audit.executor.tag})` : 'Bilinmiyor / Sistem';
        const embed = new EmbedBuilder()
            .setColor(role.color || '#2ecc71')
            .setAuthor({ name: 'Yeni Rol Oluşturuldu', iconURL: guild.iconURL({ extension: 'png' }) || undefined })
            .setDescription(`**Rol:** <@&${role.id}> (\`${role.name}\`)\n**İşlemi Yapan:** ${yapanKisi}`)
            .addFields(
                { name: 'Renk', value: `\`${role.hexColor}\``, inline: true },
                { name: 'Ayrı Gösterim', value: role.hoist ? 'Evet' : 'Hayır', inline: true }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(guild, ayarlar, 'sunucu', 'rol_olustur_sil', { embeds: [embed] });
    }
};
