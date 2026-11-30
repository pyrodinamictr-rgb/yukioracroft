'use strict';

/**
 * ============================================================================
 * YUKİORA DUYURU VE ZAMANLANMIŞ MESAJ STÜDYOSU (BROADCASTER ENGINE)
 * ============================================================================
 * Web Dashboard üzerinden anlık ve ileri tarihli zamanlanmış duyuruları yönetir.
 * Discord Developer Portal'dan senkronize edilen resmi Yukiora uygulama
 * emojilerini kullanır. Standart Discord emojileri kullanılmaz.
 * ============================================================================
 */

const { EmbedBuilder } = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

let tabloHazir = false;
let zamanlayiciInterval = null;
let discordClient = null;

async function tabloKontrol() {
    if (tabloHazir) return;
    try {
        await db.hazir();
        await db.pool.query(`
            CREATE TABLE IF NOT EXISTS zamanlanmis_duyurular (
                id INT AUTO_INCREMENT PRIMARY KEY,
                guild_id VARCHAR(32) NOT NULL,
                kanal_id VARCHAR(32) NOT NULL,
                baslik VARCHAR(256) NOT NULL,
                icerik TEXT NOT NULL,
                renk VARCHAR(16) DEFAULT '#8b5cf6',
                gorsel_url VARCHAR(512),
                thumbnail_url VARCHAR(512),
                etiket VARCHAR(32) DEFAULT 'none',
                gonderim_zamani BIGINT NOT NULL,
                tekrarlama VARCHAR(16) DEFAULT 'none',
                olusturan_id VARCHAR(32),
                olusturan_tag VARCHAR(100),
                durum VARCHAR(16) DEFAULT 'bekliyor',
                hata_mesaji TEXT,
                son_gonderim_tarihi TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_durum_zaman (durum, gonderim_zamani),
                INDEX idx_guild (guild_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        tabloHazir = true;
    } catch (err) {
        console.warn('⚠️ [DuyuruMotoru] Tablo oluşturma uyarısı:', err.message);
    }
}

/**
 * Duyuru Mesajını Discord İçin İnşa Eder (Uygulama Emojileriyle)
 */
function embedOlustur({ baslik, icerik, renk, gorselUrl, thumbnailUrl, guildName }) {
    const baslikIkon = EMOJILER.duyuru || EMOJILER.animated_announcements || EMOJILER.parilti;
    const embed = new EmbedBuilder()
        .setColor(renk && /^#[0-9A-Fa-f]{6}$/.test(renk) ? renk : '#8b5cf6')
        .setTitle(`${baslikIkon} ${baslik}`)
        .setDescription(icerik)
        .setFooter({ text: `${guildName ? guildName + ' • ' : ''}Yukiora Monolith Broadcaster` })
        .setTimestamp();

    if (gorselUrl && gorselUrl.startsWith('http')) {
        embed.setImage(gorselUrl);
    }
    if (thumbnailUrl && thumbnailUrl.startsWith('http')) {
        embed.setThumbnail(thumbnailUrl);
    }

    return embed;
}

/**
 * Doğrudan ve Anında Duyuru Gönder
 */
async function anindaDuyuruGonder(client, { guildId, kanalId, baslik, icerik, renk, gorselUrl, thumbnailUrl, etiket, olusturanTag }) {
    if (!client) throw new Error('Discord istemcisi bağlı değil.');

    const guild = await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) throw new Error('Sunucu bulunamadı.');

    const kanal = await guild.channels.fetch(kanalId).catch(() => null);
    if (!kanal || !kanal.isTextBased()) throw new Error('Geçerli bir metin kanalı bulunamadı.');

    let content = '';
    const allowedMentions = { parse: [] };

    if (etiket === 'everyone') {
        content = '@everyone';
        allowedMentions.parse.push('everyone');
    } else if (etiket === 'here') {
        content = '@here';
        allowedMentions.parse.push('everyone');
    } else if (etiket && etiket.startsWith('role:')) {
        const roleId = etiket.split(':')[1];
        content = `<@&${roleId}>`;
        allowedMentions.roles = [roleId];
    }

    const embed = embedOlustur({
        baslik,
        icerik,
        renk,
        gorselUrl,
        thumbnailUrl,
        guildName: guild.name
    });

    const msg = await kanal.send({
        content: content || undefined,
        embeds: [embed],
        allowedMentions
    });

    // Gönderim kaydını veritabanına ekle
    await tabloKontrol();
    try {
        await db.pool.query(
            `INSERT INTO zamanlanmis_duyurular 
            (guild_id, kanal_id, baslik, icerik, renk, gorsel_url, thumbnail_url, etiket, gonderim_zamani, tekrarlama, olusturan_tag, durum, son_gonderim_tarihi)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'none', ?, 'gonderildi', NOW())`,
            [
                guildId,
                kanalId,
                baslik,
                icerik,
                renk || '#8b5cf6',
                gorselUrl || null,
                thumbnailUrl || null,
                etiket || 'none',
                Date.now(),
                olusturanTag || 'Web Panel'
            ]
        );
    } catch (e) {
        console.warn('[DuyuruMotoru] DB Kayıt uyarısı:', e.message);
    }

    return { success: true, messageId: msg.id };
}

/**
 * İleri Tarihli Duyuru Zamanla
 */
async function duyuruZamanla({ guildId, kanalId, baslik, icerik, renk, gorselUrl, thumbnailUrl, etiket, gonderimZamani, tekrarlama, olusturanId, olusturanTag }) {
    await tabloKontrol();

    const zaman = Number(gonderimZamani);
    if (!zaman || isNaN(zaman)) throw new Error('Geçerli bir gönderim tarihi ve saati belirtilmelidir.');

    const [res] = await db.pool.query(
        `INSERT INTO zamanlanmis_duyurular 
        (guild_id, kanal_id, baslik, icerik, renk, gorsel_url, thumbnail_url, etiket, gonderim_zamani, tekrarlama, olusturan_id, olusturan_tag, durum)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'bekliyor')`,
        [
            guildId,
            kanalId,
            baslik,
            icerik,
            renk || '#8b5cf6',
            gorselUrl || null,
            thumbnailUrl || null,
            etiket || 'none',
            zaman,
            tekrarlama || 'none',
            olusturanId || null,
            olusturanTag || 'Web Panel'
        ]
    );

    return { success: true, id: res.insertId };
}

/**
 * Zamanı Gelmiş Duyuruları İşleyen Periyodik Görev
 */
async function bekleyenDuyurulariGonder() {
    if (!discordClient || !discordClient.isReady()) return;

    await tabloKontrol();
    const simdi = Date.now();

    try {
        const [rows] = await db.pool.query(
            `SELECT * FROM zamanlanmis_duyurular 
             WHERE durum = 'bekliyor' AND gonderim_zamani <= ? 
             ORDER BY gonderim_zamani ASC LIMIT 10`,
            [simdi]
        );

        if (!rows || rows.length === 0) return;

        for (const duyuru of rows) {
            try {
                const guild = await discordClient.guilds.fetch(duyuru.guild_id).catch(() => null);
                if (!guild) {
                    await db.pool.query(
                        `UPDATE zamanlanmis_duyurular SET durum = 'hata', hata_mesaji = 'Sunucu bulunamadı' WHERE id = ?`,
                        [duyuru.id]
                    );
                    continue;
                }

                const kanal = await guild.channels.fetch(duyuru.kanal_id).catch(() => null);
                if (!kanal || !kanal.isTextBased()) {
                    await db.pool.query(
                        `UPDATE zamanlanmis_duyurular SET durum = 'hata', hata_mesaji = 'Kanal bulunamadı veya metin kanalı değil' WHERE id = ?`,
                        [duyuru.id]
                    );
                    continue;
                }

                let content = '';
                const allowedMentions = { parse: [] };
                if (duyuru.etiket === 'everyone') {
                    content = '@everyone';
                    allowedMentions.parse.push('everyone');
                } else if (duyuru.etiket === 'here') {
                    content = '@here';
                    allowedMentions.parse.push('everyone');
                } else if (duyuru.etiket && duyuru.etiket.startsWith('role:')) {
                    const roleId = duyuru.etiket.split(':')[1];
                    content = `<@&${roleId}>`;
                    allowedMentions.roles = [roleId];
                }

                const embed = embedOlustur({
                    baslik: duyuru.baslik,
                    icerik: duyuru.icerik,
                    renk: duyuru.renk,
                    gorselUrl: duyuru.gorsel_url,
                    thumbnailUrl: duyuru.thumbnail_url,
                    guildName: guild.name
                });

                await kanal.send({
                    content: content || undefined,
                    embeds: [embed],
                    allowedMentions
                });

                // Tekrarlama durumuna göre güncelle
                if (duyuru.tekrarlama === 'daily') {
                    const sonrakiZaman = duyuru.gonderim_zamani + (24 * 60 * 60 * 1000);
                    await db.pool.query(
                        `UPDATE zamanlanmis_duyurular 
                         SET gonderim_zamani = ?, son_gonderim_tarihi = NOW(), durum = 'bekliyor' 
                         WHERE id = ?`,
                        [sonrakiZaman, duyuru.id]
                    );
                } else if (duyuru.tekrarlama === 'weekly') {
                    const sonrakiZaman = duyuru.gonderim_zamani + (7 * 24 * 60 * 60 * 1000);
                    await db.pool.query(
                        `UPDATE zamanlanmis_duyurular 
                         SET gonderim_zamani = ?, son_gonderim_tarihi = NOW(), durum = 'bekliyor' 
                         WHERE id = ?`,
                        [sonrakiZaman, duyuru.id]
                    );
                } else {
                    await db.pool.query(
                        `UPDATE zamanlanmis_duyurular 
                         SET durum = 'gonderildi', son_gonderim_tarihi = NOW() 
                         WHERE id = ?`,
                        [duyuru.id]
                    );
                }

                console.log(`📢 [DuyuruMotoru] Zamanlanmış duyuru başarıyla gönderildi: #${kanal.name} - "${duyuru.baslik}"`);
            } catch (err) {
                console.error(`[DuyuruMotoru] Duyuru #${duyuru.id} gönderim hatası:`, err.message);
                await db.pool.query(
                    `UPDATE zamanlanmis_duyurular SET durum = 'hata', hata_mesaji = ? WHERE id = ?`,
                    [err.message.slice(0, 500), duyuru.id]
                );
            }
        }
    } catch (dbErr) {
        console.warn('[DuyuruMotoru] bekleyenDuyurulariGonder DB hatası:', dbErr.message);
    }
}

/**
 * Duyuru Listesini Getir (Dashboard İçin)
 */
async function duyurulariGetir(guildId) {
    await tabloKontrol();
    try {
        const [rows] = await db.pool.query(
            `SELECT * FROM zamanlanmis_duyurular 
             WHERE guild_id = ? 
             ORDER BY id DESC LIMIT 50`,
            [String(guildId)]
        );
        return rows || [];
    } catch (err) {
        console.warn('[DuyuruMotoru] duyurulariGetir hatası:', err.message);
        return [];
    }
}

/**
 * Zamanlanmış Duyuruyu İptal Et / Sil
 */
async function duyuruSil(guildId, duyuruId) {
    await tabloKontrol();
    const [res] = await db.pool.query(
        `DELETE FROM zamanlanmis_duyurular WHERE guild_id = ? AND id = ?`,
        [String(guildId), Number(duyuruId)]
    );
    return res.affectedRows > 0;
}

/**
 * Zamanlanmış Duyuruyu Bekletmeden Anında Şimdi Gönder
 */
async function duyuruSimdiGonder(client, guildId, duyuruId) {
    await tabloKontrol();
    const [rows] = await db.pool.query(
        `SELECT * FROM zamanlanmis_duyurular WHERE guild_id = ? AND id = ? LIMIT 1`,
        [String(guildId), Number(duyuruId)]
    );

    if (!rows || rows.length === 0) throw new Error('Duyuru bulunamadı.');
    const d = rows[0];

    const sonuc = await anindaDuyuruGonder(client, {
        guildId: d.guild_id,
        kanalId: d.kanal_id,
        baslik: d.baslik,
        icerik: d.icerik,
        renk: d.renk,
        gorselUrl: d.gorsel_url,
        thumbnailUrl: d.thumbnail_url,
        etiket: d.etiket,
        olusturanTag: d.olusturan_tag
    });

    // Durumu güncelle
    if (d.tekrarlama === 'none') {
        await db.pool.query(`UPDATE zamanlanmis_duyurular SET durum = 'gonderildi', son_gonderim_tarihi = NOW() WHERE id = ?`, [d.id]);
    }

    return sonuc;
}

/**
 * Motoru Başlat (Arka Plan Kontrol Döngüsü)
 */
function baslat(client) {
    discordClient = client;
    if (zamanlayiciInterval) clearInterval(zamanlayiciInterval);

    // Her 15 saniyede bir bekleyen duyuruları kontrol et
    zamanlayiciInterval = setInterval(() => {
        bekleyenDuyurulariGonder().catch(() => {});
    }, 15000);

    // İlk çalıştırma
    setTimeout(() => {
        bekleyenDuyurulariGonder().catch(() => {});
    }, 3000);

    console.log('📢 [DuyuruMotoru] Canlı Duyuru & Zamanlanmış Mesaj Stüdyosu devrede (15s periyot).');
}

module.exports = {
    baslat,
    anindaDuyuruGonder,
    duyuruZamanla,
    duyurulariGetir,
    duyuruSil,
    duyuruSimdiGonder,
    embedOlustur
};
