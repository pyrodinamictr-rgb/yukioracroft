const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const antiNuke = require('../sistemler/ayar_motorlari/antiNukeMotoru.js');

module.exports = {
    name: Events.GuildRoleUpdate,
    async execute(oldRole, newRole, client) {
        if (!newRole.guild) return;
        const isimDegisti = oldRole.name !== newRole.name;
        const renkDegisti = oldRole.hexColor !== newRole.hexColor;
        const yetkiDegisti = oldRole.permissions.bitfield !== newRole.permissions.bitfield;
        if (!isimDegisti && !renkDegisti && !yetkiDegisti) return;

        await antiNuke.korumaIsle(newRole.guild, client, 'Rol Güncelleme', AuditLogEvent.RoleUpdate, newRole.id);
        const ayarlar = await db.veriyiGetir(newRole.guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'rol_olustur_sil')) return;
        const audit = await auditKaydiBul(
            newRole.guild, AuditLogEvent.RoleUpdate,
            kayit => kayit.target?.id === newRole.id,
            { gecikmeMs: 650, zamanAraligiMs: 10_000 }
        );
        const yapanKisi = audit?.executor ? `<@${audit.executor.id}> (${audit.executor.tag})` : 'Bilinmiyor / Sistem';
        const embed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setAuthor({ name: 'Bir Rol Güncellendi', iconURL: newRole.guild.iconURL({ extension: 'png' }) || undefined })
            .setDescription(`**Rol:** <@&${newRole.id}> (\`${newRole.name}\`)\n**İşlemi Yapan:** ${yapanKisi}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        if (isimDegisti) embed.addFields({ name: 'İsim', value: `**Eski:** \`${oldRole.name}\`\n**Yeni:** \`${newRole.name}\`` });
        if (renkDegisti) embed.addFields({ name: 'Renk', value: `**Eski:** \`${oldRole.hexColor}\`\n**Yeni:** \`${newRole.hexColor}\`` });
        if (yetkiDegisti) embed.addFields({ name: 'Yetki', value: 'Rol izinlerinde değişiklik yapıldı.' });
        await logGonder(newRole.guild, ayarlar, 'sunucu', 'rol_olustur_sil', { embeds: [embed] });
    }
};
