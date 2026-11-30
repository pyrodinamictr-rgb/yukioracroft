'use strict';

const db = require('../veritabani.js');

/**
 * Yukiora - Gelişmiş Davet Takipçisi (Invite Tracker) Modülü
 * Sunucuya katılan üyelerin hangi davet linkiyle ve kimin tarafından getirildiğini milisaniyelik hassasiyetle takip eder.
 * Ayrılan ve sahte (7 günden yeni) hesapları otomatik olarak ayırır.
 */

// Guild ID -> Map<inviteCode, uses>
const davetOnbellegi = new Map();

async function sunucuDavetleriniOnbellegeAl(guild) {
    if (!guild || !guild.members?.me?.permissions?.has('ManageGuild')) return;
    try {
        const invites = await guild.invites.fetch().catch(() => null);
        if (!invites) return;

        const kodHaritasi = new Map();
        for (const [code, inv] of invites) {
            kodHaritasi.set(code, inv.uses || 0);
        }
        davetOnbellegi.set(guild.id, kodHaritasi);
    } catch {
        // İzin yoksa veya hata oluşursa sessizce geç
    }
}

module.exports = {
    id: 'davet_takip',
    name: 'Gelişmiş Davet Takipçisi',
    version: '1.0.0',
    priority: 45,
    enabled: true,

    events: {
        async ready(client, core) {
            try {
                for (const guild of client.guilds.cache.values()) {
                    await sunucuDavetleriniOnbellegeAl(guild);
                }
            } catch (err) {
                console.warn('[Davet Takip Modülü] Başlangıç davet önbellekleme hatası:', err.message);
            }
        },

        async guildCreate(guild, core) {
            await sunucuDavetleriniOnbellegeAl(guild);
        },

        async guildMemberAdd(member, core) {
            const guild = member.guild;
            if (!guild || member.user.bot) return;

            const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
            if (!botMember || !botMember.permissions.has('ManageGuild')) return;

            try {
                const eskiDavetler = davetOnbellegi.get(guild.id) || new Map();
                const guncelDavetler = await Promise.race([
                    guild.invites.fetch().catch(() => null),
                    new Promise(res => setTimeout(() => res(null), 3500))
                ]);

                let kullanilanDavet = null;
                let davetEden = null;

                if (guncelDavetler) {
                    for (const [code, inv] of guncelDavetler) {
                        const eskiKullanim = eskiDavetler.get(code) || 0;
                        if ((inv.uses || 0) > eskiKullanim) {
                            kullanilanDavet = inv;
                            davetEden = inv.inviter;
                            break;
                        }
                    }

                    // Yeni önbelleği güncelle
                    const yeniKodHaritasi = new Map();
                    for (const [code, inv] of guncelDavetler) {
                        yeniKodHaritasi.set(code, inv.uses || 0);
                    }
                    davetOnbellegi.set(guild.id, yeniKodHaritasi);
                }

                if (davetEden) {
                    // Hesap sahte mi? (7 günden daha yeni açılmışsa sahte sayılır)
                    const hesapYasiMs = Date.now() - member.user.createdTimestamp;
                    const sahteMi = hesapYasiMs < (7 * 24 * 60 * 60 * 1000);
                    const duzenliArtis = sahteMi ? 0 : 1;
                    const sahteArtis = sahteMi ? 1 : 0;

                    // 1. sunucu_davetler tablosunu güncelle
                    await db.pool.query(
                        `INSERT INTO sunucu_davetler (guild_id, user_id, toplam, duzenli, sahte, ayrilan)
                         VALUES (?, ?, 1, ?, ?, 0)
                         ON DUPLICATE KEY UPDATE
                            toplam = toplam + 1,
                            duzenli = duzenli + VALUES(duzenli),
                            sahte = sahte + VALUES(sahte)`,
                        [guild.id, davetEden.id, duzenliArtis, sahteArtis]
                    ).catch(() => null);

                    // 2. Bu üyenin kimi davet ettiğini kaydet
                    await db.pool.query(
                        `INSERT INTO uye_davet_kayit (guild_id, user_id, davet_eden_id, davet_kodu)
                         VALUES (?, ?, ?, ?)
                         ON DUPLICATE KEY UPDATE
                            davet_eden_id = VALUES(davet_eden_id),
                            davet_kodu = VALUES(davet_kodu)`,
                        [guild.id, member.id, davetEden.id, kullanilanDavet?.code || null]
                    ).catch(() => null);
                }
            } catch (err) {
                console.error('[Davet Takip Modülü:guildMemberAdd]', err.message);
            }
        },

        async guildMemberRemove(member, core) {
            const guild = member.guild;
            if (!guild || member.user.bot) return;

            try {
                // Bu üyeyi kimin getirdiğini bul
                const [kayitlar] = await db.pool.query(
                    'SELECT davet_eden_id FROM uye_davet_kayit WHERE guild_id = ? AND user_id = ?',
                    [guild.id, member.id]
                );

                if (kayitlar && kayitlar.length > 0) {
                    const davetEdenId = kayitlar[0].davet_eden_id;
                    if (davetEdenId) {
                        await db.pool.query(
                            `UPDATE sunucu_davetler
                             SET ayrilan = ayrilan + 1,
                                 duzenli = GREATEST(0, duzenli - 1)
                             WHERE guild_id = ? AND user_id = ?`,
                            [guild.id, davetEdenId]
                        ).catch(() => null);
                    }
                }
            } catch (err) {
                console.error('[Davet Takip Modülü:guildMemberRemove]', err.message);
            }
        }
    }
};