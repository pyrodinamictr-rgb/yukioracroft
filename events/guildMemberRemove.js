const { AuditLogEvent, EmbedBuilder, Events } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder } = require('../sistemler/logMotoru.js');
const { hariciModerasyonIsleminiYonet } = require('../sistemler/hariciSicilSenkronu.js');
const { raporla } = require('../sistemler/hataYoneticisi.js');
const { sesSureleriniTemizle } = require('./voiceStateUpdate.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    name: Events.GuildMemberRemove,
    async execute(member, client) {
        const core = require('../sistemler/core/CoreManager.js');
        void core.pipeline.dispatch('guildMemberRemove', member);

        const guild = member.guild;
        try {
            try {
                const SayacMotoru = require('../sistemler/sayacMotoru.js');
                void SayacMotoru.sayacGuncelle(guild);
            } catch {}
            sesSureleriniTemizle(member.id, guild.id);
            const ayarlar = await db.veriyiGetir(guild.id);

            // Ban işlemi kendi event'inde sicile ve loga işlenir.
            const banli = await guild.bans.fetch(member.id).catch(error => {
                if (error.code !== 10026) console.warn('[UYARI - guildMemberRemove ban kontrolü]', error.message);
                return null;
            });
            if (banli) return;

            const kickKaydi = await auditKaydiBul(
                guild,
                AuditLogEvent.MemberKick,
                kayit => kayit.target?.id === member.id && Boolean(kayit.executor),
                { gecikmeMs: 1_000, zamanAraligiMs: 10_000 }
            );
            if (kickKaydi) {
                await hariciModerasyonIsleminiYonet({
                    guild,
                    ayarlar,
                    auditKaydi: kickKaydi,
                    hedefKullanici: member.user,
                    islemTuru: 'kick'
                });
                try {
                    const { cezalarKanalinaLogDusun } = require('../sistemler/cezaLogYardimcisi.js');
                    await cezalarKanalinaLogDusun({
                        guild,
                        hedefId: member.id,
                        hedefTag: member.user?.tag || member.user?.username,
                        yetkiliId: kickKaydi.executor?.id,
                        yetkiliTag: kickKaydi.executor?.tag || kickKaydi.executor?.username,
                        islemTuru: 'kick',
                        sebep: kickKaydi.reason || 'Belirtilmedi'
                    });
                } catch (cezaLogHata) {
                    console.warn('[GuildMemberRemove] Cezalar kanalına log iletilemedi:', cezaLogHata.message);
                }
                return;
            }

            const roller = member.roles.cache
                .filter(rol => rol.id !== guild.id)
                .map(rol => `<@&${rol.id}>`)
                .join(', ') || 'Rolü yoktu';
            const katilimTarihi = member.joinedTimestamp
                ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
                : 'Bilinmiyor';
            const { COLORS, getEmoji } = require('../sistemler/tasarim/designSystem.js');
            const embed = new EmbedBuilder()
                .setColor(COLORS.NEUTRAL)
                .setTitle(`${getEmoji('community.goodbye')} Üye Sunucudan Ayrıldı`)
                .setDescription(`${getEmoji('ui.user')} **Üye:** <@${member.id}> (\`${member.user.tag}\`)\n${getEmoji('ui.clock')} **Sunucuda Kalış:** ${katilimTarihi}`)
                .addFields(
                    { name: `${getEmoji('ui.logs')} Üzerindeki Roller`, value: roller.slice(0, 1024), inline: false },
                    { name: `${getEmoji('ui.users')} Kalan Üye Sayısı`, value: String(guild.memberCount), inline: true }
                )
                .setFooter({ text: 'Yukiora Topluluk' })
                .setTimestamp();

            await logGonder(guild, ayarlar, 'uye', 'giris_cikis', { embeds: [embed] });

            try {
                const { broadcastEvent } = require('../dashboard/server.js');
                broadcastEvent('member_leave', {
                    user: member.user?.tag || member.id,
                    userId: member.id,
                    guildName: guild.name,
                    totalMembers: guild.memberCount
                });
            } catch {}
        } catch (error) {
            console.error('[HATA - events/guildMemberRemove.js]', error);
            await raporla(error, {
                client,
                guildId: guild.id,
                userId: member.id,
                komutEvent: 'event:guildMemberRemove'
            }).catch(raporHatasi => console.error('[HATA - guildMemberRemove hata raporu]', raporHatasi));
            return null;
        }
    }
};
