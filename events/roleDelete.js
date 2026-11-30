const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { silinenRolAyarlariniTemizle } = require('../sistemler/otorolMotoru.js');
const { rolHatasiYaz } = require('../sistemler/rolGuvenligi.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const antiNuke = require('../sistemler/ayar_motorlari/antiNukeMotoru.js');

module.exports = {
    name: Events.GuildRoleDelete,
    async execute(role, client) {
        if (!role.guild) return;
        try { await silinenRolAyarlariniTemizle(role); }
        catch (error) { rolHatasiYaz(role.guild.id, role.id, 'silinen_rol_ayar_temizligi', error); }
        await antiNuke.korumaIsle(role.guild, client, 'Rol Silme', AuditLogEvent.RoleDelete, role.id);
        const ayarlar = await db.veriyiGetir(role.guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'rol_olustur_sil')) return;
        const audit = await auditKaydiBul(
            role.guild, AuditLogEvent.RoleDelete,
            kayit => kayit.target?.id === role.id,
            { gecikmeMs: 650, zamanAraligiMs: 10_000 }
        );
        const yapanKisi = audit?.executor ? `<@${audit.executor.id}> (${audit.executor.tag})` : 'Bilinmiyor / Sistem';
        const embed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setAuthor({ name: 'Bir Rol Silindi', iconURL: role.guild.iconURL({ extension: 'png' }) || undefined })
            .setDescription(`**Rol:** \`${role.name}\`\n**İşlemi Yapan:** ${yapanKisi}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(role.guild, ayarlar, 'sunucu', 'rol_olustur_sil', { embeds: [embed] });
    }
};
