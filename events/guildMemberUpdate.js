const { AuditLogEvent, EmbedBuilder, Events } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditDegisikligiVarMi, auditKaydiBul, logGonder } = require('../sistemler/logMotoru.js');
const { hariciModerasyonIsleminiYonet } = require('../sistemler/hariciSicilSenkronu.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

async function yapanKisiyiBul(guild, type, memberId, degisiklikAnahtari = null) {
    return auditKaydiBul(
        guild,
        type,
        kayit => kayit.target?.id === memberId
            && Boolean(kayit.executor)
            && (!degisiklikAnahtari || auditDegisikligiVarMi(kayit, degisiklikAnahtari)),
        { gecikmeMs: 750, zamanAraligiMs: 10_000 }
    );
}

module.exports = {
    name: Events.GuildMemberUpdate,
    async execute(oldMember, newMember) {
        if (oldMember.user.bot) return;
        const guild = newMember.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        if (oldMember.nickname !== newMember.nickname) {
            // Uygunsuz takma ad kontrolü (troll, kayganlaştırıcı vb.)
            try {
                const { denetleMemberNick } = require('../sistemler/nickGuvenlikMotoru.js');
                const nickSonuc = denetleMemberNick(newMember);
                if (nickSonuc.uygunsuz) {
                    await newMember.setNickname(null, `Uygunsuz takma ad tespit edildi: ${nickSonuc.kelime}`).catch(() => null);
                    const hedefKanal = await guild.channels.fetch('1567274974409007235').catch(() => null);
                    if (hedefKanal && hedefKanal.isTextBased()) {
                        const YONETIM_ROL_ID = '1538109913757384734';
                        const yonetimEtiketi = `<@&${YONETIM_ROL_ID}>`;
                        const ihlalEmbed = new EmbedBuilder()
                            .setColor('#ef4444')
                            .setTitle(`${EMOJILER.siren || '🚨'} Güvenlik Kalkanı: Uygunsuz Takma Ad Sıfırlandı!`)
                            .setDescription(`Sunucudaki bir üye takma adını uygunsuz/troll kelimeyle değiştirmeye çalıştı ve takma adı otomatik olarak **sıfırlandı**.\n\n` +
                                `${EMOJILER.rozet_uyeler || '👤'} **Kullanıcı:** <@${newMember.id}> (\`${newMember.user.tag}\`)\n` +
                                `📝 **Denenen Takma Ad:** \`${newMember.nickname}\`\n` +
                                `${EMOJILER.ret || '🚫'} **Yasaklı İçerik:** \`${nickSonuc.kelime}\``)
                            .setFooter({ text: 'Yukiora Güvenlik Kalkanı' })
                            .setTimestamp();
                        await hedefKanal.send({
                            content: `${EMOJILER.siren || '🚨'} ${yonetimEtiketi} **DİKKAT:** Uygunsuz takma ad denemesi engellendi!`,
                            embeds: [ihlalEmbed],
                            allowedMentions: { parse: ['roles', 'everyone', 'users'] }
                        }).catch(() => null);
                    }
                }
            } catch (err) {
                console.warn('[GuildMemberUpdate] Nick denetim uyarısı:', err.message);
            }

            const audit = await yapanKisiyiBul(guild, AuditLogEvent.MemberUpdate, newMember.id, 'nick');
            const embed = new EmbedBuilder()
                .setColor('#3498db')
                .setTitle(`${EMOJILER.parilti} Sunucu İçi İsim Değişti`)
                .setDescription(`**Üye:** <@${newMember.id}>${audit ? `\n**İşlemi Yapan:** <@${audit.executor.id}>` : ''}`)
                .addFields(
                    { name: 'Eski İsim', value: `\`${oldMember.nickname || oldMember.user.username}\``, inline: true },
                    { name: 'Yeni İsim', value: `\`${newMember.nickname || newMember.user.username}\``, inline: true }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();
            await logGonder(guild, ayarlar, 'uye', 'isim_guncelleme', { embeds: [embed] });
        }

        const eklenenRoller = newMember.roles.cache.filter(rol => !oldMember.roles.cache.has(rol.id));
        const alinanRoller = oldMember.roles.cache.filter(rol => !newMember.roles.cache.has(rol.id));
        if (eklenenRoller.size || alinanRoller.size) {
            const audit = await yapanKisiyiBul(guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
            const embed = new EmbedBuilder()
                .setColor('#9b59b6')
                .setTitle(`${EMOJILER.kalkan} Kullanıcı Rolleri Güncellendi`)
                .setDescription(`**Üye:** <@${newMember.id}>${audit ? `\n**İşlemi Yapan:** <@${audit.executor.id}>` : ''}`)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();
            if (eklenenRoller.size) {
                embed.addFields({
                    name: `${EMOJILER.onay} Eklenen Roller`,
                    value: eklenenRoller.map(rol => `<@&${rol.id}>`).join('\n').slice(0, 1024)
                });
            }
            if (alinanRoller.size) {
                embed.addFields({
                    name: `${EMOJILER.ret} Alınan Roller`,
                    value: alinanRoller.map(rol => `<@&${rol.id}>`).join('\n').slice(0, 1024)
                });
            }
            await logGonder(guild, ayarlar, 'uye', 'rol_guncelleme', { embeds: [embed] });
        }

        const eskiTimeout = oldMember.communicationDisabledUntilTimestamp || 0;
        const yeniTimeout = newMember.communicationDisabledUntilTimestamp || 0;
        if (eskiTimeout !== yeniTimeout) {
            const audit = await yapanKisiyiBul(
                guild,
                AuditLogEvent.MemberUpdate,
                newMember.id,
                'communication_disabled_until'
            );
            const timeoutAktif = yeniTimeout > Date.now();

            if (timeoutAktif) {
                await hariciModerasyonIsleminiYonet({
                    guild,
                    ayarlar,
                    auditKaydi: audit,
                    hedefKullanici: newMember.user,
                    islemTuru: 'timeout',
                    sureMetni: `<t:${Math.floor(yeniTimeout / 1000)}:R> sona erecek`
                });
                return;
            }

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.onay} Üyenin Timeout’u Kaldırıldı`)
                .setDescription(
                    `**Üye:** <@${newMember.id}>\n`
                    + `**İşlemi Yapan:** ${audit?.executor ? `<@${audit.executor.id}>` : 'Bilinmiyor / Sistem'}\n`
                    + '**Bitiş:** Kaldırıldı\n'
                    + `**Sebep:** ${audit?.reason || 'Belirtilmedi'}`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();
            await logGonder(guild, ayarlar, 'moderasyon', 'mute', { embeds: [embed] });
        }
    }
};
