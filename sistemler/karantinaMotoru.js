const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const db = require('./veritabani.js');
const { logGonder } = require('./logMotoru.js');
const { EMOJILER } = require('./emojiler.js');

const KARANTINA_ROL_ID = '1563924211872043159';
const KARANTINA_KANAL_ID = '1567274974409007235';

/**
 * Sunucudaki tüm kanalların karantina izinlerini senkronize eder:
 * - Karantina kanalı (1567274974409007235): @everyone görmez, Karantina rolü görür ve yazar.
 * - Diğer TÜM kanallar: Karantina rolü kesinlikle göremez, yazamaz ve sesli kanallara bağlanamaz.
 */
async function karantinaIzinleriniSenkronizeEt(guild) {
    if (!guild) return { basarili: false, sebep: 'Sunucu bulunamadı.' };

    const karantinaRolu = guild.roles.cache.get(KARANTINA_ROL_ID) || await guild.roles.fetch(KARANTINA_ROL_ID).catch(() => null);
    if (!karantinaRolu) {
        return { basarili: false, sebep: 'Karantina rolü sunucuda bulunamadı.' };
    }

    let basariliKanalSayisi = 0;
    let hataliKanalSayisi = 0;

    let kanallar;
    try {
        kanallar = await guild.channels.fetch();
    } catch {
        kanallar = guild.channels.cache;
    }

    for (const [chId, ch] of kanallar) {
        if (!ch || !ch.permissionOverwrites) continue;
        try {
            if (chId === KARANTINA_KANAL_ID) {
                // Karantina kanalı: @everyone kapalı, Karantina rolü açık
                if (guild.roles.everyone) {
                    await ch.permissionOverwrites.edit(guild.roles.everyone.id, {
                        ViewChannel: false,
                        SendMessages: false
                    }, { reason: 'Karantina Kanal İzolasyonu (@everyone kapatıldı)' }).catch(() => {});
                }

                await ch.permissionOverwrites.edit(karantinaRolu.id, {
                    ViewChannel: true,
                    SendMessages: true,
                    ReadMessageHistory: true,
                    AttachFiles: true,
                    AddReactions: true
                }, { reason: 'Karantina Kanal İzolasyonu (Karantina rolü açıldı)' });
            } else {
                // Diğer tüm kanallar: Karantina rolü göremez, yazamaz, bağlanamaz
                await ch.permissionOverwrites.edit(karantinaRolu.id, {
                    ViewChannel: false,
                    SendMessages: false,
                    Connect: false,
                    Speak: false
                }, { reason: 'Karantina Rolü İzolasyonu (Erişim Engellendi)' });
            }
            basariliKanalSayisi++;
        } catch (err) {
            hataliKanalSayisi++;
        }
    }

    return { basarili: true, basariliKanalSayisi, hataliKanalSayisi };
}

async function karantinaLoguGonder(member, uygulandi, yetkiliId, sebep) {
    const ayarlar = await db.veriyiGetir(member.guild.id);
    const { createModerationLog } = require('./tasarim/messageFactory.js');
    const payload = createModerationLog({
        action: uygulandi ? 'jail' : 'unmute',
        target: `<@${member.id}> (\`${member.id}\`)`,
        moderator: yetkiliId ? `<@${yetkiliId}>` : 'Otomatik Sistem',
        reason: sebep || 'Belirtilmedi',
        result: uygulandi ? 'Karantinaya Alındı' : 'Karantinadan Çıkarıldı',
        isLog: true
    });
    await logGonder(member.guild, ayarlar, 'moderasyon', 'jail', payload);
}

function rolDizisiniCoz(veri) {
    if (Array.isArray(veri)) return veri.filter(rolId => typeof rolId === 'string');
    if (typeof veri !== 'string') return [];

    try {
        const sonuc = JSON.parse(veri);
        return Array.isArray(sonuc) ? sonuc.filter(rolId => typeof rolId === 'string') : [];
    } catch (error) {
        console.error('[Karantina] Kayıtlı rol listesi okunamadı:', error);
        return [];
    }
}

function karantinaKosullariniDogrula(member, jailRole) {
    const guild = member.guild;
    const botMember = guild.members.me;

    if (!botMember) throw new Error('Botun sunucu üye kaydı bulunamadı.');
    if (member.id === guild.ownerId) throw new Error('Sunucu sahibi karantinaya alınamaz.');
    if (member.user.bot) throw new Error('Bot hesapları karantinaya alınamaz.');
    if (!member.manageable) throw new Error('Botun rolü hedef kullanıcının rolünden yukarıda olmalıdır.');
    if (!jailRole || jailRole.guild.id !== guild.id || jailRole.id === guild.id) {
        throw new Error('Geçerli bir karantina rolü yapılandırılmamış.');
    }
    if (jailRole.managed || !jailRole.editable) {
        throw new Error('Karantina rolü bot tarafından yönetilebilir olmalıdır.');
    }
    if (jailRole.permissions.has(PermissionsBitField.Flags.Administrator)) {
        throw new Error('Karantina rolü Yönetici yetkisine sahip olamaz.');
    }

    const kaldirilamazYoneticiRolu = member.roles.cache.some(
        rol => rol.managed && rol.permissions.has(PermissionsBitField.Flags.Administrator)
    );
    if (kaldirilamazYoneticiRolu) {
        throw new Error('Kullanıcının kaldırılamayan yönetilen bir Yönetici rolü var.');
    }
}

async function karantinayaAl(member, { jailRoleId, baslatanId = null, sebep = 'Karantina işlemi' } = {}) {
    const jailRole = member.guild?.roles?.cache?.get(jailRoleId);
    karantinaKosullariniDogrula(member, jailRole);

    const oncekiRoller = member.roles.cache
        .filter(rol => rol.id !== member.guild.id && rol.id !== jailRole.id && !rol.managed)
        .map(rol => rol.id);
    const denetimSebebi = String(sebep || 'Karantina işlemi').slice(0, 512);
    let rollerDegisti = false;

    try {
        const sonuc = await db.withTransaction(async connection => {
            const [kayitlar] = await connection.execute(
                'SELECT jail_role_id FROM karantina_kayitlari WHERE guild_id = ? AND user_id = ? AND aktif = TRUE FOR UPDATE',
                [member.guild.id, member.id]
            );

            if (kayitlar.length > 0) {
                return { zatenKarantinada: true, jailRoleId: kayitlar[0].jail_role_id };
            }

            await connection.execute(
                `INSERT INTO karantina_kayitlari
                    (guild_id, user_id, jail_role_id, onceki_roller, baslatan_id, sebep, aktif, baslangic_tarihi, bitis_tarihi)
                 VALUES (?, ?, ?, ?, ?, ?, TRUE, CURRENT_TIMESTAMP, NULL)
                 ON DUPLICATE KEY UPDATE
                    jail_role_id = VALUES(jail_role_id),
                    onceki_roller = VALUES(onceki_roller),
                    baslatan_id = VALUES(baslatan_id),
                    sebep = VALUES(sebep),
                    aktif = TRUE,
                    baslangic_tarihi = CURRENT_TIMESTAMP,
                    bitis_tarihi = NULL`,
                [member.guild.id, member.id, jailRole.id, JSON.stringify(oncekiRoller), baslatanId, denetimSebebi]
            );

            await member.roles.set([jailRole.id], denetimSebebi);
            rollerDegisti = true;

            // Karantinaya alınan üye seste ise derhal sesten çıkar
            if (member.voice?.channel) {
                await member.voice.disconnect('Karantinaya alındığı için sesten çıkarıldı.').catch(() => {});
            }

            return { zatenKarantinada: false, jailRoleId: jailRole.id, kaldirilanRoller: oncekiRoller };
        });
        if (!sonuc.zatenKarantinada) {
            await karantinaLoguGonder(member, true, baslatanId, denetimSebebi)
                .catch(error => console.error('[HATA - karantinaMotoru karantina logu]', error));
        }
        return sonuc;
    } catch (error) {
        if (rollerDegisti) {
            try {
                const geriYuklenebilirRoller = oncekiRoller.filter(rolId => {
                    const rol = member.guild?.roles?.cache?.get(rolId);
                    return rol && !rol.managed && rol.editable;
                });
                await member.roles.set(geriYuklenebilirRoller, 'Karantina işlemi veritabanında tamamlanamadı; roller geri alındı.');
            } catch (geriAlmaHatasi) {
                console.error('[Karantina] Başarısız işlem sonrası roller geri yüklenemedi:', geriAlmaHatasi);
            }
        }
        throw error;
    }
}

async function karantinadanCikar(member, { kaldiranId = null, sebep = 'Karantina kaldırıldı' } = {}) {
    const denetimSebebi = String(sebep || 'Karantina kaldırıldı').slice(0, 512);
    let jailRoleId = null;
    let rollerDegisti = false;

    try {
        const sonuc = await db.withTransaction(async connection => {
            const [kayitlar] = await connection.execute(
                `SELECT jail_role_id, onceki_roller
                 FROM karantina_kayitlari
                 WHERE guild_id = ? AND user_id = ? AND aktif = TRUE
                 FOR UPDATE`,
                [member.guild.id, member.id]
            );

            if (kayitlar.length === 0) return { karantinadaDegil: true, yuklenenRoller: [], atlananRoller: [] };

            jailRoleId = kayitlar[0].jail_role_id;
            const kayitliRoller = rolDizisiniCoz(kayitlar[0].onceki_roller);
            const yuklenenRoller = [];
            const atlananRoller = [];

            for (const rolId of kayitliRoller) {
                const rol = member.guild?.roles?.cache?.get(rolId);
                if (rol && !rol.managed && rol.editable) yuklenenRoller.push(rolId);
                else atlananRoller.push(rolId);
            }

            await member.roles.set(yuklenenRoller, denetimSebebi);
            rollerDegisti = true;

            await connection.execute(
                `UPDATE karantina_kayitlari
                 SET aktif = FALSE, bitis_tarihi = CURRENT_TIMESTAMP, kaldiran_id = ?, sebep = ?
                 WHERE guild_id = ? AND user_id = ? AND aktif = TRUE`,
                [kaldiranId, denetimSebebi, member.guild.id, member.id]
            );

            return { karantinadaDegil: false, yuklenenRoller, atlananRoller };
        });
        if (!sonuc.karantinadaDegil) {
            await karantinaLoguGonder(member, false, kaldiranId, denetimSebebi)
                .catch(error => console.error('[HATA - karantinaMotoru çıkarma logu]', error));
        }
        return sonuc;
    } catch (error) {
        if (rollerDegisti && jailRoleId) {
            try {
                const jailRole = member.guild?.roles?.cache?.get(jailRoleId);
                if (jailRole?.editable) {
                    await member.roles.set([jailRole.id], 'Karantina kaldırma işlemi veritabanında tamamlanamadı.');
                }
            } catch (geriAlmaHatasi) {
                console.error('[Karantina] Başarısız kaldırma sonrası karantina rolü geri verilemedi:', geriAlmaHatasi);
            }
        }
        throw error;
    }
}

module.exports = {
    karantinayaAl,
    karantinadanCikar,
    karantinaIzinleriniSenkronizeEt,
    KARANTINA_ROL_ID,
    KARANTINA_KANAL_ID
};
