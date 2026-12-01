const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionsBitField
} = require('discord.js');
const db = require('./veritabani.js');
const { logGonder } = require('./logMotoru.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');

const KARANTINA_ROL_ID = '1563924211872043159';
const KARANTINA_KANAL_ID = '1567274974409007235';
const YONETIM_EKIBI_ROL_ID = '1538109913757384734';
let mazeretTablosuHazir = false;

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

async function mazeretTablosunuHazirla() {
    if (mazeretTablosuHazir) return;
    await db.pool.query(`
        CREATE TABLE IF NOT EXISTS karantina_mazeretleri (
            id INT AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(64) NOT NULL,
            user_id VARCHAR(64) NOT NULL,
            user_tag VARCHAR(128) NULL,
            mazeret TEXT NOT NULL,
            ek_bilgi VARCHAR(512) NULL,
            durum ENUM('beklemede', 'onaylandi', 'reddedildi') DEFAULT 'beklemede',
            yetkili_id VARCHAR(64) NULL,
            yetkili_notu VARCHAR(512) NULL,
            olusturma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            guncelleme_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_km_guild_durum (guild_id, durum),
            INDEX idx_km_guild_user (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    mazeretTablosuHazir = true;
}

async function mazeretKaydet({ guildId, userId, userTag = null, mazeret, ekBilgi = null }) {
    await mazeretTablosunuHazirla();
    const temizMazeret = String(mazeret || '').trim().slice(0, 1500);
    if (temizMazeret.length < 5) {
        throw new Error('Mazeret metni en az 5 karakter olmalıdır.');
    }
    const temizEk = ekBilgi ? String(ekBilgi).trim().slice(0, 500) : null;

    // Aynı kullanıcı 2 dakika içinde tekrar bekleyen talep açtıysa mevcut kaydı güncelle (spam koruması)
    const [recent] = await db.pool.query(
        `SELECT id FROM karantina_mazeretleri
         WHERE guild_id = ? AND user_id = ? AND durum = 'beklemede'
           AND olusturma_tarihi >= DATE_SUB(NOW(), INTERVAL 2 MINUTE)
         ORDER BY id DESC LIMIT 1`,
        [String(guildId), String(userId)]
    );

    if (recent.length > 0) {
        await db.pool.query(
            `UPDATE karantina_mazeretleri SET user_tag = ?, mazeret = ?, ek_bilgi = ?, guncelleme_tarihi = CURRENT_TIMESTAMP WHERE id = ?`,
            [userTag, temizMazeret, temizEk, recent[0].id]
        );
        return { id: recent[0].id, updated: true };
    }

    const [res] = await db.pool.query(
        `INSERT INTO karantina_mazeretleri (guild_id, user_id, user_tag, mazeret, ek_bilgi, durum)
         VALUES (?, ?, ?, ?, ?, 'beklemede')`,
        [String(guildId), String(userId), userTag, temizMazeret, temizEk]
    );
    return { id: res.insertId, updated: false };
}

async function mazeretleriGetir(guildId) {
    await mazeretTablosunuHazirla();
    const [rows] = await db.pool.query(
        `SELECT id, guild_id, user_id, user_tag, mazeret, ek_bilgi, durum, yetkili_id, yetkili_notu, olusturma_tarihi, guncelleme_tarihi
         FROM karantina_mazeretleri
         WHERE guild_id = ?
         ORDER BY FIELD(durum, 'beklemede', 'onaylandi', 'reddedildi'), id DESC
         LIMIT 120`,
        [String(guildId)]
    );
    return rows || [];
}

async function yonetimEkibineMazeretDmiGonder({ guild, user, mazeretId, mazeret, ekBilgi = null, ayarlar = null }) {
    if (!guild || !user) return { sent: 0, total: 0 };
    const cfg = ayarlar || (await db.veriyiGetir(guild.id).catch(() => null)) || {};

    if (guild.members?.cache?.size < Math.min(20, guild.memberCount || 20)) {
        await guild.members.fetch().catch(() => null);
    }

    const rolAdaylari = new Set(
        [
            YONETIM_EKIBI_ROL_ID,
            cfg.yetkiliRolId,
            cfg.yonetimRolId,
            cfg.karantinaYetkiliRolId,
            cfg.adminRolId
        ].filter(Boolean).map(String)
    );

    const alicilar = new Map();
    if (guild.ownerId) {
        const ownerMember = guild.members.cache.get(guild.ownerId) || await guild.members.fetch(guild.ownerId).catch(() => null);
        if (ownerMember && !ownerMember.user?.bot) alicilar.set(ownerMember.id, ownerMember);
    }

    for (const [mId, m] of guild.members?.cache || []) {
        if (!m || m.user?.bot) continue;
        const hasYonetimRole = Array.from(rolAdaylari).some(rId => m.roles?.cache?.has(rId));
        if (hasYonetimRole) {
            alicilar.set(mId, m);
        }
    }

    // Eğer belirtilen rol kimseye eşleşmediyse Administrator yetkisine sahip insan yöneticilere gönder
    if (alicilar.size <= 1) {
        for (const [mId, m] of guild.members?.cache || []) {
            if (!m || m.user?.bot) continue;
            if (m.permissions?.has(PermissionsBitField.Flags.Administrator)) {
                alicilar.set(mId, m);
            }
        }
    }

    const dmEmbed = new EmbedBuilder()
        .setColor('#38BDF8')
        .setTitle(`${EMOJILER.log_etiket || '📝'} Yeni Karantina Mazeret Talebi (#${mazeretId})`)
        .setDescription(
            `**${guild.name}** sunucusunda karantinadaki bir üye çıkış talebi / mazeret bildirdi.\n\n` +
            `> **Üye:** <@${user.id}> (\`${user.tag || user.username}\` • \`${user.id}\`)\n` +
            `> **Mazeret:** ${String(mazeret || '').slice(0, 900)}\n` +
            (ekBilgi ? `> **Ek Bilgi:** ${String(ekBilgi).slice(0, 300)}\n` : '') +
            `\n*Web Dashboard → **Karantina & Mazeret** sekmesinden inceleyip tek tıkla çıkarabilir veya reddedebilirsiniz.*`
        )
        .setThumbnail(user.displayAvatarURL?.({ dynamic: true }) || null)
        .setFooter({ text: 'Yukiora Tech • Yönetim Ekibi DM Bildirimi' })
        .setTimestamp();

    const hedefler = Array.from(alicilar.values()).slice(0, 25);
    const sonuclar = await Promise.allSettled(
        hedefler.map(m => m.send({ embeds: [dmEmbed] }))
    );
    const sent = sonuclar.filter(r => r.status === 'fulfilled').length;
    return { sent, total: hedefler.length };
}

async function mazeretReddiVeDmGonder(guild, { mazeretId, yetkiliId = null, yetkiliLabel = 'Yönetim Ekibi', note = 'Mazeret talebi reddedildi.' }) {
    if (!guild || !mazeretId) throw new Error('Sunucu veya mazeret ID eksik.');
    await mazeretTablosunuHazirla();

    const [rows] = await db.pool.query(
        'SELECT id, user_id, user_tag, mazeret FROM karantina_mazeretleri WHERE id = ? AND guild_id = ? LIMIT 1',
        [Number(mazeretId), String(guild.id)]
    );
    const kayit = rows?.[0];
    if (!kayit) throw new Error('Mazeret kaydı bulunamadı.');

    const temizNot = String(note || 'Mazeret talebi reddedildi.').trim().slice(0, 512);
    await mazeretDurumGuncelle({
        guildId: guild.id,
        mazeretId: kayit.id,
        durum: 'reddedildi',
        yetkiliId: yetkiliId || yetkiliLabel,
        yetkiliNotu: temizNot
    });

    const userId = String(kayit.user_id);
    const hedef = guild.members?.cache?.get(userId)
        || await guild.members?.fetch?.(userId).catch(() => null)
        || await guild.client?.users?.fetch?.(userId).catch(() => null);

    let dmSent = false;
    if (hedef && typeof hedef.send === 'function') {
        const redEmbed = new EmbedBuilder()
            .setColor('#EF4444')
            .setTitle(`${EMOJILER.ret || '🚫'} Karantina Mazeret Talebiniz Reddedildi`)
            .setDescription(
                `**${guild.name}** sunucusuna ilettiğiniz **#${kayit.id}** numaralı karantina mazeret talebiniz yönetim ekibi tarafından incelendi ve **reddedildi**.\n\n` +
                `> **İnceleyen:** ${yetkiliLabel}\n` +
                `> **Red Sebebi / Yetkili Notu:** ${temizNot}\n` +
                `> **Gönderdiğiniz Mazeret:** ${String(kayit.mazeret || '').slice(0, 300)}`
            )
            .setFooter({ text: 'Yukiora Güvenlik & Moderasyon' })
            .setTimestamp();

        const sentRes = await hedef.send({ embeds: [redEmbed] }).catch(() => null);
        dmSent = Boolean(sentRes);
    }

    return { appealId: kayit.id, userId, dmSent };
}
async function mazeretDurumGuncelle({ guildId, mazeretId = null, userId = null, durum, yetkiliId = null, yetkiliNotu = null }) {
    await mazeretTablosunuHazirla();
    if (!['beklemede', 'onaylandi', 'reddedildi'].includes(durum)) {
        throw new Error('Geçersiz mazeret durumu.');
    }
    if (mazeretId) {
        await db.pool.query(
            `UPDATE karantina_mazeretleri SET durum = ?, yetkili_id = ?, yetkili_notu = ? WHERE id = ? AND guild_id = ?`,
            [durum, yetkiliId ? String(yetkiliId) : null, yetkiliNotu ? String(yetkiliNotu).slice(0, 512) : null, Number(mazeretId), String(guildId)]
        );
    }
    if (userId && durum === 'onaylandi') {
        await db.pool.query(
            `UPDATE karantina_mazeretleri SET durum = 'onaylandi', yetkili_id = ?, yetkili_notu = COALESCE(yetkili_notu, ?)
             WHERE guild_id = ? AND user_id = ? AND durum = 'beklemede'`,
            [yetkiliId ? String(yetkiliId) : null, yetkiliNotu ? String(yetkiliNotu).slice(0, 512) : null, String(guildId), String(userId)]
        );
    }
}

async function karantinadanPanelIleCikar(guild, userId, { kaldiranId = null, sebep = 'Web Panel üzerinden karantina kaldırıldı.', mazeretId = null } = {}) {
    if (!guild) throw new Error('Sunucu bulunamadı.');
    const member = guild.members.cache.get(String(userId)) || await guild.members.fetch(String(userId)).catch(() => null);
    const ayarlar = (await db.veriyiGetir(guild.id).catch(() => null)) || {};
    const jailRoleId = ayarlar.karantinaRolId || KARANTINA_ROL_ID;
    const temizSebep = String(sebep || 'Web Panel üzerinden karantina kaldırıldı.').slice(0, 512);

    if (!member) {
        // Kullanıcı sunucudan ayrılmışsa veritabanındaki aktif karantina ve mazeret kaydını temizle
        const [upd] = await db.pool.query(
            `UPDATE karantina_kayitlari
             SET aktif = FALSE, bitis_tarihi = CURRENT_TIMESTAMP, kaldiran_id = ?, sebep = ?
             WHERE guild_id = ? AND user_id = ? AND aktif = TRUE`,
            [kaldiranId, `${temizSebep} (Sunucudan ayrılmış)`, guild.id, String(userId)]
        );
        if (!upd?.affectedRows) {
            throw new Error('Kullanıcı sunucuda veya aktif karantina kayıtlarında bulunamadı.');
        }
        await mazeretDurumGuncelle({
            guildId: guild.id,
            mazeretId,
            userId: String(userId),
            durum: 'onaylandi',
            yetkiliId: kaldiranId,
            yetkiliNotu: temizSebep
        }).catch(() => null);
        return {
            userId: String(userId),
            userTag: String(userId),
            yuklenenRoller: [],
            atlananRoller: [],
            sunucudanAyrilmis: true
        };
    }

    const dbSonuc = await karantinadanCikar(member, { kaldiranId, sebep: temizSebep });
    let rolKaldirildi = !dbSonuc.karantinadaDegil;

    // Hesap yaşı kalkanı veya manuel rol verme nedeniyle karantina_kayitlari kaydı olmadan rolü olan kullanıcılar için fallback
    if (dbSonuc.karantinadaDegil) {
        const hedefRoller = [jailRoleId, KARANTINA_ROL_ID].filter(Boolean);
        const kaldirilacaklar = member.roles.cache.filter(r => hedefRoller.includes(r.id) || /karantina|jail/i.test(r.name));
        if (kaldirilacaklar.size > 0) {
            await member.roles.remove(kaldirilacaklar, temizSebep);
            rolKaldirildi = true;
            // Kullanıcının hiç rolü kalmadıysa ve sunucuda standart otorol tanımlıysa ver
            const uyeRolId = ayarlar.otoRolId || ayarlar.kayitsizRolId || ayarlar.uyeRolId;
            if (uyeRolId && guild.roles.cache.has(uyeRolId)) {
                const rolObj = guild.roles.cache.get(uyeRolId);
                if (rolObj && !rolObj.managed && rolObj.editable && !member.roles.cache.has(uyeRolId)) {
                    await member.roles.add(uyeRolId, 'Karantina kaldırıldı (varsayılan rol verildi).').catch(() => null);
                }
            }
            await karantinaLoguGonder(member, false, kaldiranId, temizSebep).catch(() => null);
        }
    }

    if (!rolKaldirildi) {
        throw new Error('Kullanıcıda aktif karantina kaydı veya karantina rolü bulunamadı.');
    }

    await mazeretDurumGuncelle({
        guildId: guild.id,
        mazeretId,
        userId: member.id,
        durum: 'onaylandi',
        yetkiliId: kaldiranId,
        yetkiliNotu: temizSebep
    }).catch(() => null);

    await member.send({
        embeds: [
            new EmbedBuilder()
                .setColor('#10b981')
                .setTitle(`${EMOJILER.onay || '✅'} Karantinanız Kaldırıldı`)
                .setDescription(
                    `**${guild.name}** sunucusundaki karantina durumunuz yetkililer tarafından sonlandırıldı.\n\n` +
                    `> **Açıklama:** ${temizSebep}`
                )
                .setFooter({ text: 'Yukiora Güvenlik & Moderasyon' })
                .setTimestamp()
        ]
    }).catch(() => null);

    return {
        userId: member.id,
        userTag: member.user.tag,
        yuklenenRoller: dbSonuc.yuklenenRoller || [],
        atlananRoller: dbSonuc.atlananRoller || []
    };
}

function karantinaPaneliOlustur() {
    const embed = new EmbedBuilder()
        .setColor('#F59E0B')
        .setTitle(`${EMOJILER.kalkan || '🛡️'} Karantina Bilgilendirme & Mazeret Masası`)
        .setDescription(
            `Şu anda sunucu güvenliği veya moderasyon işlemi kapsamında **Karantina** alanındasınız.\n\n` +
            `• ${EMOJILER.uyari || '⏳'} **Yeni Hesaplar:** Güvenlik kalkanımız gereği yeni açılmış hesaplar geçici olarak incelemeye alınır.\n` +
            `• ${EMOJILER.log_etiket || '📝'} **Mazeret Bildirimi:** Neden karantinadan çıkmak istediğinizi, eski hesabınızı veya durumunuzu aşağıdaki butona tıklayarak **doğrudan yetkililere ve Web Yönetim Paneline** iletebilirsiniz.\n` +
            `• ${EMOJILER.onay || '✅'} Talebiniz yetkili ekip tarafından incelendikten sonra uygun görülürse karantinanız kaldırılır.`
        )
        .setFooter({ text: 'Yukiora Tech • Karantina & Mazeret Sistemi' })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('karantina_mazeret_ac')
            .setLabel('Mazeret Bildir / Çıkış Talebi')
            .setEmoji(btnEmoji(EMOJILER.log_etiket || '📝'))
            .setStyle(ButtonStyle.Primary)
    );

    return { embeds: [embed], components: [row] };
}

async function karantinaPaneliGonder(channel) {
    if (!channel || !channel.isTextBased()) throw new Error('Geçerli bir metin kanalı bulunamadı.');
    const payload = karantinaPaneliOlustur();
    return await channel.send(payload);
}

async function karantinaEtkilesiminiIsle(interaction) {
    if (!interaction.guild || !interaction.member) return;
    const customId = interaction.customId;

    if (interaction.isButton() && customId === 'karantina_mazeret_ac') {
        if (interaction.deferred || interaction.replied) {
            return await interaction.followUp({
                content: `${EMOJILER.uyari || '⚠️'} Panel etkileşimi zaten işlendi. Lütfen butona tekrar tıklayın.`,
                flags: 64
            }).catch(() => null);
        }
        const modal = new ModalBuilder()
            .setCustomId('karantina_mazeret_modal')
            .setTitle('Karantina Mazeret & Çıkış Talebi');

        const mazeretInput = new TextInputBuilder()
            .setCustomId('karantina_mazeret_metin')
            .setLabel('Neden karantinadan çıkmak istiyorsunuz?')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Örn: Eski hesabımın şifresini kaybettiğim için bu yeni hesabı açtım, topluluk kurallarına uyacağım.')
            .setRequired(true)
            .setMinLength(10)
            .setMaxLength(800);

        const ekInput = new TextInputBuilder()
            .setCustomId('karantina_mazeret_ek')
            .setLabel('Eski hesap adı / Ek bilgi (İsteğe Bağlı)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Örn: Eski nick: @ahmet123 veya davet eden arkadaşım')
            .setRequired(false)
            .setMaxLength(300);

        modal.addComponents(
            new ActionRowBuilder().addComponents(mazeretInput),
            new ActionRowBuilder().addComponents(ekInput)
        );
        return await interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() && customId === 'karantina_mazeret_modal') {
        const mazeret = interaction.fields.getTextInputValue('karantina_mazeret_metin')?.trim();
        let ekBilgi = null;
        try { ekBilgi = interaction.fields.getTextInputValue('karantina_mazeret_ek')?.trim() || null; } catch {}

        const kayit = await mazeretKaydet({
            guildId: interaction.guild.id,
            userId: interaction.user.id,
            userTag: interaction.user.tag || interaction.user.username,
            mazeret,
            ekBilgi
        });

        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            broadcastEvent('karantina_mazeret', {
                userId: interaction.user.id,
                userTag: interaction.user.tag,
                guildName: interaction.guild.name
            });
        } catch {}

        // Moderasyon log kanalına ve Yönetim Ekibine DM bildirimi gönder
        let dmBilgisi = { sent: 0, total: 0 };
        try {
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            const logEmbed = new EmbedBuilder()
                .setColor('#38BDF8')
                .setTitle(`${EMOJILER.log_etiket || '📝'} Yeni Karantina Mazeret Talebi (#${kayit.id})`)
                .setDescription(
                    `> **Üye:** <@${interaction.user.id}> (\`${interaction.user.tag}\` • \`${interaction.user.id}\`)\n` +
                    `> **Mazereti:** ${mazeret}\n` +
                    (ekBilgi ? `> **Ek Bilgi:** ${ekBilgi}\n` : '') +
                    `\n*Bu talebi Web Dashboard üzerinden **Karantina & Mazeret** sekmesinden onaylayıp kullanıcıyı tek tıkla çıkarabilirsiniz.*`
                )
                .setThumbnail(interaction.user.displayAvatarURL?.({ dynamic: true }) || null)
                .setFooter({ text: 'Yukiora Tech • Karantina Mazeret Bildirimi' })
                .setTimestamp();
            await logGonder(interaction.guild, ayarlar, 'moderasyon', 'jail', { embeds: [logEmbed] }).catch(() => null);

            // Yönetim ekibine arka planda DM bildirimi yolla
            void yonetimEkibineMazeretDmiGonder({
                guild: interaction.guild,
                user: interaction.user,
                mazeretId: kayit.id,
                mazeret,
                ekBilgi,
                ayarlar
            }).catch(() => null);
        } catch {}

        const yanitPayload = {
            content: `${EMOJILER.onay || '✅'} **Mazeret Talebiniz İletildi! (#${kayit.id})**\n> Yazdığınız açıklama **yönetim ekibine DM olarak** ve **Web Yönetim Paneline** iletildi. İncelendikten sonra size dönüş yapılacaktır.`,
            flags: 64
        };
        if (interaction.deferred || interaction.replied) {
            const { flags, ...editVeri } = yanitPayload;
            return await interaction.editReply(editVeri).catch(() => null);
        }
        return await interaction.reply(yanitPayload).catch(() => null);
    }
}

module.exports = {
    karantinayaAl,
    karantinadanCikar,
    karantinadanPanelIleCikar,
    karantinaIzinleriniSenkronizeEt,
    karantinaPaneliOlustur,
    karantinaPaneliGonder,
    karantinaEtkilesiminiIsle,
    mazeretTablosunuHazirla,
    mazeretKaydet,
    mazeretleriGetir,
    mazeretDurumGuncelle,
    yonetimEkibineMazeretDmiGonder,
    mazeretReddiVeDmGonder,
    KARANTINA_ROL_ID,
    KARANTINA_KANAL_ID,
    YONETIM_EKIBI_ROL_ID
};
