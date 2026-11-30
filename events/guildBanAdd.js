const { AuditLogEvent, Events } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul } = require('../sistemler/logMotoru.js');
const { hariciModerasyonIsleminiYonet } = require('../sistemler/hariciSicilSenkronu.js');
const { cezalarKanalinaLogDusun } = require('../sistemler/cezaLogYardimcisi.js');
const HiyerarsiKalkani = require('../sistemler/guvenlik/HiyerarsiKalkani.js');

module.exports = {
    name: Events.GuildBanAdd,
    async execute(ban) {
        const { guild, user } = ban;
        const ayarlar = await db.veriyiGetir(guild.id);
        const auditKaydi = await auditKaydiBul(
            guild,
            AuditLogEvent.MemberBanAdd,
            kayit => kayit.target?.id === user.id && Boolean(kayit.executor),
            { gecikmeMs: 1_200, zamanAraligiMs: 12_000 }
        );

        const executor = auditKaydi?.executor;
        const isBotIslemi = executor?.id === guild.client.user.id;

        // Discord doğrudan ban koruması (Alt yetkililerin üst yönetimi doğrudan banlamasını engelleme)
        if (!isBotIslemi && executor) {
            await HiyerarsiKalkani.dogrudanBanIhlaliniYonet({
                guild,
                targetUser: user,
                executorUser: executor,
                auditKaydi
            });
        }

        // Bot tarafından yapılan işlemse zaten yargiMotoru tarafında loglandı
        if (!isBotIslemi) {
            await hariciModerasyonIsleminiYonet({
                guild,
                ayarlar,
                auditKaydi,
                hedefKullanici: user,
                islemTuru: 'ban'
            });

            const sebep = auditKaydi?.reason || 'Belirtilmedi';
            const yetkiliId = executor?.id;
            const yetkiliTag = executor?.tag || executor?.username;

            // Cezalar kanalına (1535179747326435348) resmi tekil ceza bildirimini düşür
            await cezalarKanalinaLogDusun({
                guild,
                hedefId: user.id,
                hedefTag: user.tag || user.username,
                yetkiliId,
                yetkiliTag,
                islemTuru: 'ban',
                sebep
            });
        }

        // Sohbet kanalına ban duyurusu ASLA gönderilmez (Kullanıcı talebi doğrultusunda sohbet bildirimleri tamamen kaldırıldı)

        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            broadcastEvent('mod_action', { action: 'ban', user: user.tag || user.username, guild: guild.name });
        } catch {}
    }
};
