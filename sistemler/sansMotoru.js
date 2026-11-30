'use strict';

const db = require('./veritabani.js');

/**
 * Yukiora Enterprise - Şans Takviyesi & Buff Motoru
 * Maden, balık, banka soygunu, Blackjack, Rulet, Slot, Kazı Kazan ve Düello dahil
 * TÜM oyun ve casino sistemlerinde aktif olarak kazanma şansını ve ödülleri katlar.
 */

const BOT_KOMUT_KANAL_ID = '1525422199417340026';
let cachedDiscordClient = null;

function setClient(c) {
    if (c) cachedDiscordClient = c;
}

function getClient() {
    return cachedDiscordClient;
}

/**
 * Süreyi emojisi olmayan temiz metin olarak döndürür (kod blokları ve etiketler için).
 */
function sureMetniHam(tur, sureDakika) {
    if (tur === 'sinirsiz' || !sureDakika || Number(sureDakika) <= 0) {
        return 'Sınırsız / Kalıcı';
    }
    const dk = Number(sureDakika);
    if (dk >= 1440) {
        const gun = Math.floor(dk / 1440);
        const kalanDk = dk % 1440;
        const saat = Math.floor(kalanDk / 60);
        const artanDk = kalanDk % 60;
        let parcalar = [`${gun} Gün`];
        if (saat > 0) parcalar.push(`${saat} Saat`);
        if (artanDk > 0) parcalar.push(`${artanDk} Dakika`);
        return parcalar.join(' ');
    } else if (dk >= 60) {
        const saat = Math.floor(dk / 60);
        const artanDk = dk % 60;
        return artanDk > 0 ? `${saat} Saat ${artanDk} Dakika` : `${saat} Saat`;
    }
    return `${dk} Dakika`;
}

/**
 * Süreyi kullanıcı dostu okunabilir metne çevirir.
 */
function sureyiFormatla(tur, sureDakika) {
    const { EMOJILER } = require('./emojiler.js');
    const sonsuzIkon = EMOJILER.sonsuzluk || EMOJILER.sinirsiz || '<:sans_sonsuzluk:1565627831504080966>';
    const sureIkon = EMOJILER.sure || EMOJILER.kum_saati || '<:sans_kumsaati:1565627834565660762>';

    const ham = sureMetniHam(tur, sureDakika);
    if (tur === 'sinirsiz' || !sureDakika || Number(sureDakika) <= 0) {
        return `${sonsuzIkon} ${ham}`;
    }
    return `${sureIkon} ${ham}`;
}

/**
 * Tablonun hazır olduğundan emin olur.
 */
async function tabloyuHazirla() {
    try {
        await db.pool.query(`
            CREATE TABLE IF NOT EXISTS kullanici_sans_takviyeleri (
                id INT AUTO_INCREMENT PRIMARY KEY,
                guild_id VARCHAR(64) NOT NULL,
                user_id VARCHAR(64) NOT NULL,
                carpan DECIMAL(6, 2) NOT NULL DEFAULT 2.00,
                tur ENUM('sureli', 'sinirsiz') NOT NULL DEFAULT 'sureli',
                bitis_zamani BIGINT NULL DEFAULT NULL,
                sebep VARCHAR(255) NULL DEFAULT 'Yönetici Takviyesi',
                ekleyen_id VARCHAR(64) NULL DEFAULT NULL,
                olusturma_zamani BIGINT NOT NULL,
                INDEX idx_sans_guild (guild_id),
                UNIQUE KEY uniq_sans_guild_user (guild_id, user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
    } catch (err) {
        console.error('[ŞansMotoru] Tablo oluşturulurken hata:', err.message);
    }
}

// İlk açılışta tabloyu oluştur
tabloyuHazirla().catch(() => {});

/**
 * Kullanıcının aktif şans çarpanını getirir. Süresi dolmuşsa otomatik siler.
 * @param {string} guildId
 * @param {string} userId
 * @returns {Promise<{ aktif: boolean, carpan: number, tur?: 'sureli'|'sinirsiz', bitisZamani?: number, kalanMs?: number, sebep?: string, ekleyenId?: string }>}
 */
async function kullaniciSansiGetir(guildId, userId) {
    if (!guildId || !userId) return { aktif: false, carpan: 1.0 };

    try {
        const [rows] = await db.pool.query(
            'SELECT * FROM kullanici_sans_takviyeleri WHERE guild_id = ? AND user_id = ?',
            [guildId, userId]
        );

        if (!rows || rows.length === 0) {
            return { aktif: false, carpan: 1.0 };
        }

        const kayit = rows[0];
        const carpan = Math.max(1.0, Number(kayit.carpan) || 1.0);
        const tur = kayit.tur;

        // Süreli takviye kontrolü
        if (tur === 'sureli') {
            const bitisZamani = Number(kayit.bitis_zamani);
            const simdi = Date.now();

            if (simdi >= bitisZamani) {
                // Süresi dolmuş, temizle
                await db.pool.query(
                    'DELETE FROM kullanici_sans_takviyeleri WHERE guild_id = ? AND user_id = ?',
                    [guildId, userId]
                );
                return { aktif: false, carpan: 1.0 };
            }

            return {
                aktif: true,
                carpan,
                tur: 'sureli',
                bitisZamani,
                kalanMs: bitisZamani - simdi,
                sebep: kayit.sebep || 'Yönetici Takviyesi',
                ekleyenId: kayit.ekleyen_id
            };
        }

        // Sınırsız takviye
        return {
            aktif: true,
            carpan,
            tur: 'sinirsiz',
            bitisZamani: null,
            kalanMs: Infinity,
            sebep: kayit.sebep || 'Sınırsız Şans Takviyesi',
            ekleyenId: kayit.ekleyen_id
        };
    } catch (err) {
        console.error('[ŞansMotoru] Şans sorgulama hatası:', err.message);
        return { aktif: false, carpan: 1.0 };
    }
}

/**
 * Kullanıcı şans çarpanını float olarak hızlıca getirir (varsayılan: 1.0).
 * @param {string} guildId 
 * @param {string} userId 
 * @returns {Promise<number>}
 */
async function carpanAl(guildId, userId) {
    const s = await kullaniciSansiGetir(guildId, userId);
    return s && s.aktif && Number(s.carpan) > 1.0 ? Number(s.carpan) : 1.0;
}

/**
 * Bot komut kanalına veya sunucu etkinlik kanalına ilahi şans duyurusu gönderir.
 * @param {import('discord.js').Client} client
 * @param {string} userId
 * @param {object} param2
 * @param {number} param2.carpan
 * @param {string} param2.tur
 * @param {number|null} param2.sureDakika
 * @param {string} [param2.sebep]
 * @param {string} [param2.guildId]
 */
async function sansDuyurusuGonder(client, userId, { carpan, tur, sureDakika = null, sebep = null, guildId = null }) {
    const targetClient = client || cachedDiscordClient;
    if (!targetClient) {
        console.warn('[ŞansMotoru] Discord client bulunamadığı için duyuru gönderilemedi.');
        return false;
    }

    try {
        let kanal = null;

        // 1. Eğer guildId biliniyorsa, sunucunun en uygun kanalını bul
        if (guildId && targetClient.guilds?.cache?.has(guildId)) {
            const guild = targetClient.guilds.cache.get(guildId);
            try {
                const [rows] = await db.pool.query('SELECT veri FROM sunucu_ayarlari WHERE guild_id = ?', [guildId]);
                if (rows && rows.length > 0 && rows[0].veri) {
                    const ayarlar = JSON.parse(rows[0].veri);
                    const oncelikliId = ayarlar.botKomutKanal 
                        || ayarlar.sohbet_etkinlik_kanal 
                        || ayarlar.log_kanallari?.ekonomi?.islemler;
                    if (oncelikliId) {
                        kanal = guild.channels.cache.get(oncelikliId);
                    }
                }
            } catch {}

            if (!kanal) {
                // Kanal ismi eşleşmesi ara
                kanal = guild.channels.cache.find(c => 
                    c.isTextBased?.() && 
                    /^(bot-komut|komutlar|oyun|kumarhane|casino|sohbet|genel)/i.test(c.name)
                ) || guild.systemChannel;
            }
        }

        // 2. Bulunamadıysa genel sabit bot komut kanalına git
        if (!kanal) {
            kanal = targetClient.channels?.cache?.get(BOT_KOMUT_KANAL_ID)
                || await targetClient.channels?.fetch?.(BOT_KOMUT_KANAL_ID).catch(() => null);
        }

        if (!kanal || !kanal.isTextBased?.()) {
            console.warn(`[ŞansMotoru] Şans duyuru kanalı bulunamadı veya metin kanalı değil.`);
            return false;
        }

        const { EmbedBuilder } = require('discord.js');
        const { EMOJILER } = require('./emojiler.js');

        const sureIkon = (tur === 'sinirsiz' || !sureDakika || Number(sureDakika) <= 0)
            ? (EMOJILER.sonsuzluk || EMOJILER.sinirsiz || '<:sans_sonsuzluk:1565627831504080966>')
            : (EMOJILER.sure || EMOJILER.kum_saati || '<:sans_kumsaati:1565627834565660762>');
        const yoncaIkon = EMOJILER.sans || EMOJILER.yonca || '<:sans_yonca:1565627781893853248>';
        const yildizIkon = EMOJILER.shinystar || EMOJILER.parilti_yildiz || '<:shinystar:1562213170985173065>';
        const notIkon = EMOJILER.not_defteri || EMOJILER.rules || '<:not_defteri:1565627968913416302>';
        const madenIkon = EMOJILER.maden_kazma || EMOJILER.kazma || '<:maden_kazma:1561773578192420984>';
        const balikIkon = EMOJILER.balik_av || EMOJILER.balik_olta || '<:balik_av:1561773604499230741>';
        const soygunIkon = EMOJILER.siren_alarm || EMOJILER.alarm || '<a:siren_alarm:1561773562522501190>';
        const kumarIkon = EMOJILER.rulet || EMOJILER.slot || '🎰';
        const temizSure = sureMetniHam(tur, sureDakika);

        const embed = new EmbedBuilder()
            .setColor('#10b981')
            .setAuthor({
                name: 'Göklerden Gelen İlahi Lütuf',
                iconURL: 'https://cdn.discordapp.com/emojis/1565627781893853248.webp?size=96&quality=lossless'
            })
            .setTitle(`${yoncaIkon} Sana Göklerden Bir Şans Armağan Edildi! ${yildizIkon}`)
            .setDescription([
                `Tebrikler <@${userId}>! Göksel güçler senin için harekete geçti ve şans kapılarını ardına kadar araladı.\n`,
                `> ${yoncaIkon} **Şans Çarpanı:** \`${carpan}x Şans\``,
                `> ${sureIkon} **Süre:** \`${temizSure}\``,
                sebep ? `> ${notIkon} **Gerekçe / Not:** *${sebep}*\n` : '',
                `*Bu ilahi takviye ${madenIkon} **.maden**, ${balikIkon} **.balik**, ${soygunIkon} **.soygun** ve ${kumarIkon} **Blackjack, Rulet, Slot, Kazı Kazan, Düello** dahil TÜM oyunlarda kazanma şansınızı ve ganimeti doğrudan katlar!*`
            ].filter(Boolean).join('\n'))
            .setFooter({ text: 'Yukiora Tech • İlahi Şans Takviyesi' })
            .setTimestamp();

        await kanal.send({
            content: `${yildizIkon} <@${userId}> **sana göklerden bir şans armağan edildi!**\n${yoncaIkon} **Şans Çarpanı:** \`${carpan}x\`\n${sureIkon} **Süre:** \`${temizSure}\``,
            embeds: [embed]
        }).catch(err => console.warn('[ŞansMotoru] Mesaj gönderme uyarısı:', err.message));

        return true;
    } catch (err) {
        console.error('[ŞansMotoru] Şans duyurusu gönderilirken hata oluştu:', err.message);
        return false;
    }
}

/**
 * Bir kullanıcıya süreli veya sınırsız şans takviyesi tanımlar.
 * @param {string} guildId
 * @param {string} userId
 * @param {object} param2
 * @param {number} param2.carpan (Örn: 2.0, 3.5, 5.0)
 * @param {number|null} param2.sureDakika (Null veya <= 0 ise sınırsız)
 * @param {string} param2.sebep
 * @param {string} param2.ekleyenId
 * @param {import('discord.js').Client} [param2.client]
 * @param {boolean} [param2.duyuruGonder]
 */
async function sansEkle(guildId, userId, { carpan = 2.0, sureDakika = null, sebep = 'Yönetici Takviyesi', ekleyenId = null, client = null, duyuruGonder = true }) {
    await tabloyuHazirla();

    const carpanSayi = Math.min(100.0, Math.max(1.1, parseFloat(carpan) || 2.0));
    const sureDk = (sureDakika !== null && sureDakika !== undefined && !isNaN(sureDakika)) ? Number(sureDakika) : null;
    const tur = (!sureDk || sureDk <= 0) ? 'sinirsiz' : 'sureli';
    const simdi = Date.now();
    const bitisZamani = tur === 'sureli' ? (simdi + Math.round(sureDk * 60 * 1000)) : null;

    await db.pool.query(
        `INSERT INTO kullanici_sans_takviyeleri 
            (guild_id, user_id, carpan, tur, bitis_zamani, sebep, ekleyen_id, olusturma_zamani)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
            carpan = VALUES(carpan),
            tur = VALUES(tur),
            bitis_zamani = VALUES(bitis_zamani),
            sebep = VALUES(sebep),
            ekleyen_id = VALUES(ekleyen_id),
            olusturma_zamani = VALUES(olusturma_zamani)`,
        [guildId, userId, carpanSayi, tur, bitisZamani, sebep.slice(0, 250), ekleyenId, simdi]
    );

    const sonuc = {
        guildId,
        userId,
        carpan: carpanSayi,
        tur,
        bitisZamani,
        sebep,
        ekleyenId
    };

    if (duyuruGonder) {
        const targetClient = client || cachedDiscordClient;
        if (targetClient) {
            sansDuyurusuGonder(targetClient, userId, {
                carpan: carpanSayi,
                tur,
                sureDakika: sureDk,
                sebep,
                guildId
            }).catch(err => console.warn('[ŞansMotoru] Duyuru arka plan uyarısı:', err.message));
        }
    }

    return sonuc;
}

/**
 * Kullanıcının şans takviyesini kaldırır.
 * @param {string} guildId
 * @param {string} userId
 */
async function sansSil(guildId, userId) {
    const [result] = await db.pool.query(
        'DELETE FROM kullanici_sans_takviyeleri WHERE guild_id = ? AND user_id = ?',
        [guildId, userId]
    );
    return result.affectedRows > 0;
}

/**
 * Sunucudaki aktif şans takviyelerini listeler (süresi dolanları otomatik süpürür).
 * @param {string} guildId
 */
async function aktifSanslariListele(guildId) {
    await tabloyuHazirla();
    const simdi = Date.now();

    // Süresi dolmuş sürelileri temizle
    await db.pool.query(
        "DELETE FROM kullanici_sans_takviyeleri WHERE guild_id = ? AND tur = 'sureli' AND bitis_zamani <= ?",
        [guildId, simdi]
    ).catch(() => {});

    const [rows] = await db.pool.query(
        'SELECT * FROM kullanici_sans_takviyeleri WHERE guild_id = ? ORDER BY carpan DESC, olusturma_zamani DESC',
        [guildId]
    );

    return (rows || []).map(r => {
        const tur = r.tur;
        const bitis = Number(r.bitis_zamani);
        const kalanMs = tur === 'sureli' ? Math.max(0, bitis - simdi) : Infinity;
        const kalanDk = tur === 'sureli' ? Math.ceil(kalanMs / 60000) : null;

        return {
            id: r.id,
            userId: r.user_id,
            carpan: Number(r.carpan),
            tur,
            bitisZamani: bitis || null,
            kalanMs,
            kalanDk,
            sebep: r.sebep || 'Yönetici Takviyesi',
            ekleyenId: r.ekleyen_id,
            olusturmaZamani: Number(r.olusturma_zamani)
        };
    });
}

/**
 * Şans durumunu Discord embedleri için formatlar (Developer Portal emojileriyle).
 */
function formatSansMetni(sans, ozelEmojiler = null) {
    if (!sans || !sans.aktif) return '';
    const { EMOJILER } = require('./emojiler.js');
    const aktifEmojiler = ozelEmojiler || EMOJILER;
    const yoncaIkon = aktifEmojiler.sans || aktifEmojiler.yonca || '<:sans_yonca:1565627781893853248>';
    const sonsuzIkon = aktifEmojiler.sonsuzluk || aktifEmojiler.sinirsiz || '<:sans_sonsuzluk:1565627831504080966>';
    const sureIkon = aktifEmojiler.sure || aktifEmojiler.kum_saati || '<:sans_kumsaati:1565627834565660762>';

    const durumIkonu = sans.tur === 'sinirsiz' ? sonsuzIkon : sureIkon;
    const kalanMetin = sans.tur === 'sinirsiz' ? 'Sınırsız / Kalıcı' : `${Math.ceil(sans.kalanMs / 60000)} dk kaldı`;

    return `${yoncaIkon} **Şans Takviyesi:** \`${sans.carpan}x Şans\` (${durumIkonu} \`${kalanMetin}\`)`;
}

module.exports = {
    setClient,
    getClient,
    BOT_KOMUT_KANAL_ID,
    sureMetniHam,
    sureyiFormatla,
    sansDuyurusuGonder,
    tabloyuHazirla,
    kullaniciSansiGetir,
    sansCarpaniGetir: kullaniciSansiGetir,
    carpanAl,
    sansEkle,
    sansSil,
    aktifSanslariListele,
    formatSansMetni
};
