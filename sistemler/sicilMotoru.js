'use strict';

const db = require('./veritabani.js');

/**
 * Kullanıcı Sicil Motoru
 * Discord bot komutları (.sicil, .affet, .uyar vb.) ve Web Dashboard arasında
 * tekil ve güvenilir veri kaynağı (Single Source of Truth) sağlar.
 */

/**
 * Legacy ayarlar.sicil içindeki kayıtları kullanici_sicil tablosuna aktarır
 */
async function gecmisSicilleriSenkronizeEt(guildId) {
    if (!guildId) return { aktarilan: 0 };
    try {
        const ayarlar = await db.veriyiGetir(guildId);
        const legacySicil = ayarlar?.sicil;
        if (!legacySicil || typeof legacySicil !== 'object') return { aktarilan: 0 };

        let aktarilan = 0;
        for (const [userId, veri] of Object.entries(legacySicil)) {
            const gecmis = Array.isArray(veri?.gecmis) ? veri.gecmis : [];
            for (const k of gecmis) {
                const cezaTuruHam = String(k['işlem_türü'] || k.ceza_turu || 'uyari').toLowerCase();
                let cezaTuru = 'uyari';
                if (cezaTuruHam.includes('ban')) cezaTuru = 'ban';
                else if (cezaTuruHam.includes('sustur') || cezaTuruHam.includes('timeout') || cezaTuruHam.includes('mute')) cezaTuru = 'timeout';
                else if (cezaTuruHam.includes('kick') || cezaTuruHam.includes('atıl')) cezaTuru = 'kick';
                else if (cezaTuruHam.includes('unban')) cezaTuru = 'unban';

                const yetkiliId = String(k.yetkili_id || k.olusturan_id || 'Bilinmiyor');
                const sebep = String(k.sebep || 'Belirtilmedi');
                const tarih = k.tarih ? new Date(k.tarih) : new Date();

                // Çift kayıt önleme: aynı guild, user, tarih aralığı veya sebep
                const [varMi] = await db.pool.execute(
                    `SELECT id FROM kullanici_sicil 
                     WHERE guild_id = ? AND user_id = ? AND ceza_turu = ? AND sebep = ?
                     LIMIT 1`,
                    [guildId, userId, cezaTuru, sebep]
                );

                if (!varMi || varMi.length === 0) {
                    await db.pool.execute(
                        `INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep, tarih)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [guildId, userId, cezaTuru, yetkiliId, sebep, tarih]
                    );
                    aktarilan++;
                }
            }
        }
        return { aktarilan };
    } catch (err) {
        console.error('[SicilMotoru - gecmisSicilleriSenkronizeEt]', err.message);
        return { aktarilan: 0, error: err.message };
    }
}

/**
 * Belirli bir kullanıcının veya tüm sunucunun sicil kayıtlarını getirir
 */
async function sicilKayitlariniGetir(guildId, userId = null) {
    if (!guildId) return [];
    try {
        let sql = 'SELECT id, guild_id, user_id, ceza_turu, yetkili_id, sebep, tarih FROM kullanici_sicil WHERE guild_id = ?';
        const params = [guildId];
        if (userId) {
            sql += ' AND user_id = ?';
            params.push(userId);
        }
        sql += ' ORDER BY tarih DESC, id DESC LIMIT 100';

        const [rows] = await db.pool.execute(sql, params);
        return rows || [];
    } catch (err) {
        console.error('[SicilMotoru - sicilKayitlariniGetir]', err.message);
        return [];
    }
}

/**
 * Yeni ceza / sicil kaydı ekler (MySQL + Legacy ayarlar.sicil senkron)
 */
async function cezaEkle({ guildId, userId, cezaTuru, yetkiliId, sebep, tarih = null }) {
    if (!guildId || !userId) return null;
    const islemTarihi = tarih ? new Date(tarih) : new Date();
    const tur = String(cezaTuru || 'uyari').toLowerCase();
    const modId = String(yetkiliId || 'Bilinmiyor');
    const gerekce = String(sebep || 'Belirtilmedi').slice(0, 1000);

    try {
        const [res] = await db.pool.execute(
            `INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep, tarih)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [guildId, userId, tur, modId, gerekce, islemTarihi]
        );

        // Legacy ayarlar.sicil senkronizasyonu
        await db.ayarlariGuncelle(guildId, guncel => {
            guncel.sicil ??= {};
            const kullaniciSicili = db.sicilKaydiniNormalizeEt(guncel.sicil[userId]);
            kullaniciSicili.gecmis.push({
                tarih: islemTarihi.toISOString(),
                'işlem_türü': tur === 'uyari' ? 'Uyarı' : (tur === 'ban' ? 'Ban' : (tur === 'timeout' ? 'Susturma' : tur)),
                sebep: gerekce,
                yetkili_id: modId,
                sql_id: res.insertId
            });
            guncel.sicil[userId] = kullaniciSicili;
            return guncel;
        }).catch(() => {});

        return { id: res.insertId, guildId, userId, cezaTuru: tur, yetkiliId: modId, sebep: gerekce, tarih: islemTarihi };
    } catch (err) {
        console.error('[SicilMotoru - cezaEkle]', err.message);
        throw err;
    }
}

/**
 * Sicil kaydı siler / affeder (ID bazlı veya kullanıcı bazlı)
 */
async function cezaAffet({ guildId, userId = null, punishmentId = null, hepsiniSil = false }) {
    if (!guildId) return { silinen: 0 };
    try {
        let silinen = 0;
        let hedefUserId = userId;

        if (punishmentId) {
            const [rows] = await db.pool.execute(
                'SELECT user_id FROM kullanici_sicil WHERE id = ? AND guild_id = ? LIMIT 1',
                [punishmentId, guildId]
            );
            if (rows && rows.length > 0) {
                hedefUserId = rows[0].user_id;
            }
            const [delRes] = await db.pool.execute(
                'DELETE FROM kullanici_sicil WHERE id = ? AND guild_id = ?',
                [punishmentId, guildId]
            );
            silinen = delRes.affectedRows || 0;
        } else if (hepsiniSil && hedefUserId) {
            const [delRes] = await db.pool.execute(
                'DELETE FROM kullanici_sicil WHERE guild_id = ? AND user_id = ?',
                [guildId, hedefUserId]
            );
            silinen = delRes.affectedRows || 0;
        }

        // Legacy ayarlar.sicil senkronizasyonu
        if (hedefUserId) {
            await db.ayarlariGuncelle(guildId, guncel => {
                if (!guncel.sicil || !guncel.sicil[hedefUserId]) return guncel;
                if (hepsiniSil) {
                    delete guncel.sicil[hedefUserId];
                } else if (punishmentId) {
                    const kullaniciSicili = db.sicilKaydiniNormalizeEt(guncel.sicil[hedefUserId]);
                    kullaniciSicili.gecmis = kullaniciSicili.gecmis.filter(k => String(k.sql_id) !== String(punishmentId));
                    if (kullaniciSicili.gecmis.length === 0) delete guncel.sicil[hedefUserId];
                    else guncel.sicil[hedefUserId] = kullaniciSicili;
                }
                return guncel;
            }).catch(() => {});
        }

        return { success: silinen > 0, silinen, userId: hedefUserId, punishmentId };
    } catch (err) {
        console.error('[SicilMotoru - cezaAffet]', err.message);
        throw err;
    }
}

module.exports = {
    gecmisSicilleriSenkronizeEt,
    sicilKayitlariniGetir,
    cezaEkle,
    cezaAffet
};
