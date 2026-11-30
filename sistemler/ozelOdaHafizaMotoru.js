'use strict';

/**
 * ==============================================================================
 * YUKİORA ÖZEL SES ODASI (JTC) MEMORY DATA & İZİN HAFIZA MOTORU
 * ==============================================================================
 * Kullanıcının açtığı geçici odada yaptığı tüm özelleştirmeleri (Kilit, Hayalet Modu,
 * Kişi Sınırı, İsim, Özel İzinli Üyeler, Engellenenler) hem yüksek hızlı RAM önbelleğinde
 * hem de MariaDB veritabanında kalıcı olarak saklar.
 *
 * Kullanıcı tekrar "Oda Oluştur" kanalına katıldığında önceki tüm izinleri ve ayarları
 * otomatik olarak yeni odaya aktarılır.
 * ==============================================================================
 */

const { ChannelType, PermissionFlagsBits, OverwriteType } = require('discord.js');
const { pool } = require('./veritabani.js');

// O(1) hızında bellek içi önbellek: key = `${guildId}:${userId}`
const memoryCache = new Map();

let tabloHazir = false;

/**
 * MariaDB üzerinde özel oda hafıza tablosunu oluşturur ve doğrular.
 */
async function tabloyuHazirla() {
    if (tabloHazir) return;
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS ozel_oda_hafiza (
                guild_id VARCHAR(64) NOT NULL,
                user_id VARCHAR(64) NOT NULL,
                oda_adi VARCHAR(100) NULL,
                kisi_limiti INT DEFAULT 0,
                kilitli TINYINT(1) DEFAULT 0,
                gizli TINYINT(1) DEFAULT 0,
                izinli_uyeler JSON NULL,
                engelli_uyeler JSON NULL,
                guncelleme_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (guild_id, user_id),
                INDEX idx_hafiza_guild (guild_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        tabloHazir = true;
        console.log('[Oda Hafıza Motoru] ozel_oda_hafiza tablosu doğrulandı ve hazır.');
    } catch (err) {
        console.warn('[Oda Hafıza Motoru] Tablo oluşturma uyarısı:', err.message);
    }
}

/**
 * Tüm kayıtlı özel oda hafıza verilerini başlangıçta RAM önbelleğine yükler.
 */
async function tumHafizayiOnbellekle() {
    try {
        await tabloyuHazirla();
        const [rows] = await pool.query(
            'SELECT guild_id, user_id, oda_adi, kisi_limiti, kilitli, gizli, izinli_uyeler, engelli_uyeler, guncelleme_tarihi FROM ozel_oda_hafiza'
        );
        for (const row of rows || []) {
            const cacheKey = `${row.guild_id}:${row.user_id}`;
            const parseArr = (v) => {
                if (Array.isArray(v)) return v;
                if (typeof v === 'string') {
                    try { const p = JSON.parse(v || '[]'); return Array.isArray(p) ? p : []; } catch { return []; }
                }
                return [];
            };
            memoryCache.set(cacheKey, {
                oda_adi: row.oda_adi || null,
                kisi_limiti: Number(row.kisi_limiti) || 0,
                kilitli: Boolean(row.kilitli),
                gizli: Boolean(row.gizli),
                izinli_uyeler: parseArr(row.izinli_uyeler),
                engelli_uyeler: parseArr(row.engelli_uyeler),
                guncelleme_tarihi: row.guncelleme_tarihi
            });
        }
        return rows?.length || 0;
    } catch (err) {
        console.warn('[Oda Hafıza Motoru] Ön yükleme hatası:', err.message);
        return 0;
    }
}

/**
 * Kullanıcının kayıtlı oda hafızasını RAM önbelleğinden veya MariaDB'den getirir.
 * @param {string} guildId
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
async function hafizadanGetir(guildId, userId) {
    if (!guildId || !userId) return null;
    const cacheKey = `${guildId}:${userId}`;

    // 1. RAM önbelleğinde varsa doğrudan dön
    if (memoryCache.has(cacheKey)) {
        return memoryCache.get(cacheKey);
    }

    // 2. Veritabanından sorgula
    try {
        await tabloyuHazirla();
        const [rows] = await pool.query(
            'SELECT oda_adi, kisi_limiti, kilitli, gizli, izinli_uyeler, engelli_uyeler, guncelleme_tarihi FROM ozel_oda_hafiza WHERE guild_id = ? AND user_id = ?',
            [guildId, userId]
        );

        if (rows && rows.length > 0) {
            const row = rows[0];
            const veri = {
                oda_adi: row.oda_adi || null,
                kisi_limiti: Number(row.kisi_limiti) || 0,
                kilitli: Boolean(row.kilitli),
                gizli: Boolean(row.gizli),
                izinli_uyeler: Array.isArray(row.izinli_uyeler)
                    ? row.izinli_uyeler
                    : (typeof row.izinli_uyeler === 'string' ? JSON.parse(row.izinli_uyeler || '[]') : []),
                engelli_uyeler: Array.isArray(row.engelli_uyeler)
                    ? row.engelli_uyeler
                    : (typeof row.engelli_uyeler === 'string' ? JSON.parse(row.engelli_uyeler || '[]') : []),
                guncelleme_tarihi: row.guncelleme_tarihi
            };

            memoryCache.set(cacheKey, veri);
            return veri;
        }
    } catch (err) {
        console.warn(`[Oda Hafıza Motoru] Hafıza okuma hatası (${cacheKey}):`, err.message);
    }

    return null;
}

/**
 * Kullanıcının oda izin ve yapılandırma verisini hafızaya yazar.
 * @param {string} guildId
 * @param {string} userId
 * @param {object} veri
 */
async function hafizayaKaydet(guildId, userId, veri) {
    if (!guildId || !userId || !veri) return;
    const cacheKey = `${guildId}:${userId}`;

    const temizVeri = {
        oda_adi: veri.oda_adi ? String(veri.oda_adi).slice(0, 95).trim() : null,
        kisi_limiti: Math.max(0, Math.min(99, Number(veri.kisi_limiti) || 0)),
        kilitli: Boolean(veri.kilitli),
        gizli: Boolean(veri.gizli),
        izinli_uyeler: Array.isArray(veri.izinli_uyeler) ? Array.from(new Set(veri.izinli_uyeler.filter(id => id && typeof id === 'string'))) : [],
        engelli_uyeler: Array.isArray(veri.engelli_uyeler) ? Array.from(new Set(veri.engelli_uyeler.filter(id => id && typeof id === 'string'))) : [],
        guncelleme_tarihi: new Date()
    };

    // RAM önbelleğini anında güncelle
    memoryCache.set(cacheKey, temizVeri);

    // MariaDB'ye asenkron upsert yap
    try {
        await tabloyuHazirla();
        await pool.query(
            `INSERT INTO ozel_oda_hafiza 
                (guild_id, user_id, oda_adi, kisi_limiti, kilitli, gizli, izinli_uyeler, engelli_uyeler)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                oda_adi = VALUES(oda_adi),
                kisi_limiti = VALUES(kisi_limiti),
                kilitli = VALUES(kilitli),
                gizli = VALUES(gizli),
                izinli_uyeler = VALUES(izinli_uyeler),
                engelli_uyeler = VALUES(engelli_uyeler),
                guncelleme_tarihi = CURRENT_TIMESTAMP`,
            [
                guildId,
                userId,
                temizVeri.oda_adi,
                temizVeri.kisi_limiti,
                temizVeri.kilitli ? 1 : 0,
                temizVeri.gizli ? 1 : 0,
                JSON.stringify(temizVeri.izinli_uyeler),
                JSON.stringify(temizVeri.engelli_uyeler)
            ]
        );
    } catch (err) {
        console.warn(`[Oda Hafıza Motoru] Hafıza kaydetme hatası (${cacheKey}):`, err.message);
    }
}

/**
 * Canlı Discord ses kanalının mevcut tüm izinlerini ve ayarlarını analiz edip hafızaya aktarır.
 * Yalnızca üye bazlı (OverwriteType.Member) açık izin/engelleri kaydeder; rol veya sistem muafiyetlerini kirletmez.
 * @param {import('discord.js').VoiceChannel} channel
 * @param {string} userId - Oda sahibinin Discord ID'si
 * @param {{roles?: string[], users?: string[]}|null} [exemptions=null]
 */
async function kanaldanHafizayaKaydet(channel, userId, exemptions = null) {
    if (!channel || !channel.guild || !userId) return;

    try {
        const guildId = channel.guild.id;
        const botId = channel.client?.user?.id;

        const everyoneOverwrite = channel.permissionOverwrites?.cache?.get(guildId);
        const kilitli = Boolean(everyoneOverwrite?.deny?.has(PermissionFlagsBits.Connect));
        const gizli = Boolean(everyoneOverwrite?.deny?.has(PermissionFlagsBits.ViewChannel));

        const MUSIC_ROLE_ID = '1568960381538406543';
        const KARANTINA_ROLE_ID = '1563924211872043159';
        const exemptSet = new Set([
            ...(Array.isArray(exemptions?.roles) ? exemptions.roles.map(String) : []),
            ...(Array.isArray(exemptions?.users) ? exemptions.users.map(String) : []),
            MUSIC_ROLE_ID,
            KARANTINA_ROLE_ID
        ]);

        const izinliSet = new Set();
        const engelliSet = new Set();
        const roleCache = channel.guild.roles?.cache;

        channel.permissionOverwrites?.cache?.forEach((ov, targetId) => {
            const idStr = String(targetId);
            if (idStr === String(guildId) || idStr === String(userId) || idStr === String(botId) || exemptSet.has(idStr)) return;

            // Rol overwrite'larını asla kişisel üye izin/engel hafızasına kaydetme
            if (ov.type === (OverwriteType?.Role ?? 0) || roleCache?.has(idStr)) return;

            if (ov.allow?.has(PermissionFlagsBits.Connect)) {
                izinliSet.add(idStr);
            } else if (ov.deny?.has(PermissionFlagsBits.Connect)) {
                engelliSet.add(idStr);
            }
        });

        for (const allowedId of izinliSet) {
            engelliSet.delete(allowedId);
        }

        await hafizayaKaydet(guildId, userId, {
            oda_adi: channel.name,
            kisi_limiti: channel.userLimit || 0,
            kilitli,
            gizli,
            izinli_uyeler: [...izinliSet],
            engelli_uyeler: [...engelliSet]
        });
    } catch (err) {
        console.warn('[Oda Hafıza Motoru] kanaldanHafizayaKaydet hata:', err.message);
    }
}

/**
 * Bir kullanıcının oda hafıza kaydını sıfırlar (RAM + DB).
 * @param {string} guildId
 * @param {string} userId
 */
async function hafizayiSifirla(guildId, userId) {
    if (!guildId || !userId) return;
    const cacheKey = `${guildId}:${userId}`;
    memoryCache.delete(cacheKey);

    try {
        await tabloyuHazirla();
        await pool.query('DELETE FROM ozel_oda_hafiza WHERE guild_id = ? AND user_id = ?', [guildId, userId]);
        return true;
    } catch (err) {
        console.warn(`[Oda Hafıza Motoru] Hafıza sıfırlama hatası (${cacheKey}):`, err.message);
        return false;
    }
}

/**
 * Yeni geçici oda açılırken hafızadaki izin ve konfigürasyonu uygulayacak overwrite listesini ve kanal özelliklerini derler.
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').GuildMember} member
 * @param {import('discord.js').GuildMember} botMember
 * @param {object|null} hafiza
 * @param {string} varsayilanOdaAdi
 * @param {number} varsayilanLimit
 */
function odaYapilandirmasiniDerle(guild, member, botMember, hafiza, varsayilanOdaAdi, varsayilanLimit = 0, exemptions = null) {
    let finalKanalAdi = varsayilanOdaAdi;
    let finalLimit = varsayilanLimit;
    let hafizaUygulandi = false;

    // Temel @everyone izinleri
    const everyoneAllow = [
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory
    ];
    const everyoneDeny = [];

    if (hafiza) {
        hafizaUygulandi = true;
        if (hafiza.oda_adi && hafiza.oda_adi.trim().length >= 2) {
            finalKanalAdi = hafiza.oda_adi.trim();
        }
        if (typeof hafiza.kisi_limiti === 'number' && hafiza.kisi_limiti >= 0 && hafiza.kisi_limiti <= 99) {
            finalLimit = hafiza.kisi_limiti;
        }

        // Kilit durumu
        if (hafiza.kilitli) {
            everyoneDeny.push(PermissionFlagsBits.Connect);
        } else {
            everyoneAllow.push(PermissionFlagsBits.Connect);
        }

        // Gizli (Hayalet) durumu
        if (hafiza.gizli) {
            everyoneDeny.push(PermissionFlagsBits.ViewChannel);
        } else {
            everyoneAllow.push(PermissionFlagsBits.ViewChannel);
        }
    } else {
        everyoneAllow.push(PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel);
    }

    // Overwrites listesi (Discord.js Type zorunludur, aksi halde önbellekte olmayan üyeler için hata fırlatır)
    const permissionOverwrites = [
        {
            id: guild.id,
            type: OverwriteType?.Role ?? 0,
            allow: everyoneAllow,
            deny: everyoneDeny
        },
        {
            id: member.id,
            type: OverwriteType?.Member ?? 1,
            allow: [
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.MoveMembers,
                PermissionFlagsBits.MuteMembers,
                PermissionFlagsBits.DeafenMembers,
                PermissionFlagsBits.Connect,
                PermissionFlagsBits.Speak,
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory
            ]
        },
        {
            id: botMember.id,
            type: OverwriteType?.Member ?? 1,
            allow: [
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.ManageRoles,
                PermissionFlagsBits.MoveMembers,
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.Connect,
                PermissionFlagsBits.Speak,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory
            ]
        }
    ];

    // Yukiora Music Bot rolü (Eğer sunucuda bu rol tanımlıysa ekle)
    const MUSIC_ROLE_ID = '1568960381538406543';
    if (guild.roles?.cache?.has(MUSIC_ROLE_ID)) {
        permissionOverwrites.push({
            id: MUSIC_ROLE_ID,
            type: OverwriteType?.Role ?? 0,
            allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.Connect,
                PermissionFlagsBits.Speak,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.EmbedLinks,
                PermissionFlagsBits.AttachFiles,
                PermissionFlagsBits.ReadMessageHistory,
                PermissionFlagsBits.UseExternalEmojis,
                PermissionFlagsBits.UseExternalStickers,
                PermissionFlagsBits.UseVAD,
                PermissionFlagsBits.PrioritySpeaker
            ]
        });
    }

    const overwriteMap = new Map();
    const putOverwrite = (ow) => {
        if (!ow || !ow.id) return;
        overwriteMap.set(String(ow.id), ow);
    };

    for (const ow of permissionOverwrites) {
        putOverwrite(ow);
    }

    const roleCache = guild.roles?.cache;
    const rawIzinli = Array.isArray(hafiza?.izinli_uyeler) ? hafiza.izinli_uyeler.map(String) : [];
    const exemptRoleIds = Array.isArray(exemptions?.roles) ? exemptions.roles.map(String) : [];
    const exemptUserIds = Array.isArray(exemptions?.users) ? exemptions.users.map(String) : [];
    const muafSet = new Set([...exemptRoleIds, ...exemptUserIds]);
    // Eski kirli hafıza kayıtlarındaki rol ID'lerini izinli üye listesinden ayıkla
    const izinliSet = new Set(rawIzinli.filter(id => !roleCache?.has(id)));

    // Karantina rolü varsa odaya girişi/görünürlüğü kapalı tut (sunucu standart yalıtımı)
    const KARANTINA_ROLE_ID = '1563924211872043159';
    if (roleCache?.has(KARANTINA_ROLE_ID) && !muafSet.has(KARANTINA_ROLE_ID)) {
        putOverwrite({
            id: KARANTINA_ROLE_ID,
            type: OverwriteType?.Role ?? 0,
            deny: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.Connect
            ]
        });
    }

    // Muaf rol ve kullanıcı ID'lerini odaya erişebilir olarak ekle (kilitli/gizli odalarda bile engel yemez)
    for (const exId of muafSet) {
        if (!/^\d{17,20}$/.test(exId) || exId === String(member.id) || exId === String(botMember.id) || exId === String(guild.id)) continue;
        const isRole = roleCache?.has(exId);
        if (!isRole && exemptRoleIds.includes(exId)) continue;
        putOverwrite({
            id: exId,
            type: isRole ? (OverwriteType?.Role ?? 0) : (OverwriteType?.Member ?? 1),
            allow: [
                PermissionFlagsBits.Connect,
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.Speak,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory
            ]
        });
    }

    // Kayıtlı özel izinli üyeleri ekle (Sadece gerçek üye ID'leri; roller ve geçersizler hariç)
    for (const targetId of izinliSet) {
        if (
            targetId &&
            /^\d{17,20}$/.test(targetId) &&
            targetId !== String(member.id) &&
            targetId !== String(botMember.id) &&
            targetId !== String(guild.id) &&
            !roleCache?.has(targetId)
        ) {
            putOverwrite({
                id: targetId,
                type: OverwriteType?.Member ?? 1,
                allow: [
                    PermissionFlagsBits.Connect,
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.Speak,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            });
        }
    }

    // Kayıtlı engelli üyeleri ekle (izinliler, muaf olanlar, roller ve MUSIC_ROLE_ID hariç)
    if (hafiza?.engelli_uyeler && Array.isArray(hafiza.engelli_uyeler)) {
        for (const rawId of hafiza.engelli_uyeler) {
            const targetId = String(rawId || '');
            if (
                targetId &&
                /^\d{17,20}$/.test(targetId) &&
                targetId !== String(member.id) &&
                targetId !== String(botMember.id) &&
                targetId !== String(guild.id) &&
                targetId !== MUSIC_ROLE_ID &&
                targetId !== KARANTINA_ROLE_ID &&
                !roleCache?.has(targetId) &&
                !izinliSet.has(targetId) &&
                !muafSet.has(targetId)
            ) {
                putOverwrite({
                    id: targetId,
                    type: OverwriteType?.Member ?? 1,
                    deny: [
                        PermissionFlagsBits.Connect
                    ]
                });
            }
        }
    }

    return {
        kanalAdi: finalKanalAdi,
        userLimit: finalLimit,
        permissionOverwrites: Array.from(overwriteMap.values()),
        hafizaUygulandi,
        hafiza
    };
}

/**
 * Sunucuya ait tüm kayıtlı özel oda hafıza kayıtlarını listeler.
 * @param {string} guildId
 * @returns {Promise<Array>}
 */
async function tumHafizayiGetir(guildId) {
    await tabloyuHazirla();
    if (!guildId) return [];
    try {
        const [rows] = await pool.query(
            'SELECT guild_id, user_id, oda_adi, kisi_limiti, kilitli, gizli, izinli_uyeler, engelli_uyeler, guncelleme_tarihi FROM ozel_oda_hafiza WHERE guild_id = ? ORDER BY guncelleme_tarihi DESC LIMIT 150',
            [String(guildId)]
        );
        return rows || [];
    } catch (err) {
        console.warn('[Oda Hafıza Motoru] Liste getirme hatası:', err.message);
        return [];
    }
}

module.exports = {
    tabloyuHazirla,
    tumHafizayiOnbellekle,
    hafizadanGetir,
    hafizayaKaydet,
    kanaldanHafizayaKaydet,
    hafizayiSifirla,
    odaYapilandirmasiniDerle,
    tumHafizayiGetir,
    memoryCache
};
