'use strict';

/**
 * ==============================================================================
 * YUKİORA GLOBAL KARA LİSTE VE ERİŞİM ENGELLEME MOTORU
 * ==============================================================================
 * Bu modül bota ve web dashboard'a erişimi tamamen engellenmiş kullanıcıları
 * yönetir. Yasaklı bir kullanıcı bota komut yazdığında, butonlara bastığında
 * veya dashboard'a erişmeye çalıştığında anında engellenir.
 * 
 * Standart Discord emojisi KULLANILMAZ; Discord Developer Portal'dan senkronize
 * edilen özel uygulama emojileri kullanılır.
 * ==============================================================================
 */

const { EmbedBuilder } = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER } = require('../emojiler.js');

// O(1) Hızlı bellek önbelleği
const _karaListeOnbellegi = new Set();
const _karaListeDetaylari = new Map();
let _hazir = false;
let _client = null;

function setClient(client) {
    _client = client;
}

/**
 * Veritabanı tablosunu oluşturur ve önbelleği doldurur.
 */
async function hazirla() {
    if (_hazir) return;
    try {
        await db.hazir();
        const createTableSql = `
            CREATE TABLE IF NOT EXISTS global_karaliste (
                user_id VARCHAR(32) NOT NULL PRIMARY KEY,
                sebep VARCHAR(255) DEFAULT 'Yönetici kararı ile erişim engellendi',
                ekleyen_id VARCHAR(32) DEFAULT NULL,
                eklenme_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `;
        await db.pool.query(createTableSql);

        const [satirlar] = await db.pool.query('SELECT user_id, sebep, ekleyen_id, eklenme_tarihi FROM global_karaliste');
        _karaListeOnbellegi.clear();
        _karaListeDetaylari.clear();

        for (const row of satirlar) {
            _karaListeOnbellegi.add(String(row.user_id));
            _karaListeDetaylari.set(String(row.user_id), {
                sebep: row.sebep,
                ekleyen_id: row.ekleyen_id,
                eklenme_tarihi: row.eklenme_tarihi
            });
        }

        _hazir = true;
        console.log(`🛡️ [Kara Liste Motoru] ${_karaListeOnbellegi.size} adet yasaklı kullanıcı hafızaya alındı.`);
    } catch (err) {
        console.error('❌ [Kara Liste Motoru] Başlatma hatası:', err.message);
    }
}

/**
 * Veritabanındaki tüm kara liste kayıtlarını belleğe senkronize eder.
 * Çoklu PM2 süreçleri (web & bot) arasındaki desenkronizasyonu önler.
 */
async function senkronizeEt() {
    try {
        await db.hazir();
        const [satirlar] = await db.pool.query('SELECT user_id, sebep, ekleyen_id, eklenme_tarihi FROM global_karaliste');
        const guncelSet = new Set();
        const guncelMap = new Map();

        for (const row of satirlar) {
            const uid = String(row.user_id).trim();
            guncelSet.add(uid);
            guncelMap.set(uid, {
                sebep: row.sebep,
                ekleyen_id: row.ekleyen_id,
                eklenme_tarihi: row.eklenme_tarihi
            });
        }

        _karaListeOnbellegi.clear();
        for (const uid of guncelSet) _karaListeOnbellegi.add(uid);

        _karaListeDetaylari.clear();
        for (const [k, v] of guncelMap) _karaListeDetaylari.set(k, v);
    } catch {
        // Sessiz hata - veritabanı geçici ulaşılamazsa mevcut önbelleği koru
    }
}

// PM2 süreçleri arası otomatik senkronizasyon (her 3 saniyede bir)
setInterval(() => {
    senkronizeEt().catch(() => {});
}, 3000).unref();

/**
 * Kullanıcının gerçekten veritabanında kara listede olup olmadığını canlı doğrular.
 * Önbellek desenkronizasyonunu (örneğin Web Dashboard'dan silinip botun habersiz kalması) anında çözer.
 * @param {string} userId 
 * @returns {Promise<boolean>}
 */
async function dogrula(userId) {
    if (!userId) return false;
    const uid = String(userId).trim();
    try {
        await db.hazir();
        const [rows] = await db.pool.query('SELECT 1 FROM global_karaliste WHERE user_id = ? LIMIT 1', [uid]);
        if (!rows || rows.length === 0) {
            _karaListeOnbellegi.delete(uid);
            _karaListeDetaylari.delete(uid);
            return false;
        } else {
            _karaListeOnbellegi.add(uid);
            return true;
        }
    } catch {
        return _karaListeOnbellegi.has(uid);
    }
}

/**
 * Bir kullanıcının kara listede olup olmadığını kontrol eder (hızlı bellek kontrolü).
 * @param {string} userId 
 * @returns {boolean}
 */
function karaListedeMi(userId) {
    if (!userId) return false;
    return _karaListeOnbellegi.has(String(userId).trim());
}

/**
 * Yasaklı kullanıcıya gösterilecek standart mesajı oluşturur.
 * Kesinlikle standart unicode emojisi içermez; Developer Portal emojilerini kullanır.
 * @returns {object} Discord mesaj/yanıt objesi
 */
function yasakYanitiOlustur() {
    const cezaEmoji = EMOJILER.ceza || EMOJILER.gavel_ban || '';
    const retEmoji = EMOJILER.Cross_Animated || EMOJILER.ret || '';
    const unlemEmoji = EMOJILER.animated_red_excl || EMOJILER.uyari || '';

    const embed = new EmbedBuilder()
        .setColor(0xED4245) // Kırmızı
        .setTitle(`${cezaEmoji} Bottan kalıcı olarak yasaklandınız`)
        .setDescription(
            `${retEmoji} **Erişiminiz Kısıtlandı!**\n\n` +
            `Hesabınız bot yöneticileri tarafından sisteme erişim engeli listesine eklenmiştir.\n` +
            `Bot komutlarını, butonları, panelleri ve web dashboard arayüzünü kullanamazsınız.\n\n` +
            `${unlemEmoji} *Bu yasaklama kalıcıdır ve tüm servisler için geçerlidir.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return {
        content: `${cezaEmoji} **Bottan kalıcı olarak yasaklandınız.**`,
        embeds: [embed],
        ephemeral: true,
        flags: 64
    };
}

/**
 * Kullanıcının kara liste kayıt detaylarını döndürür.
 * @param {string} userId
 */
async function bilgiGetir(userId) {
    const uid = String(userId).trim();
    if (!uid) return null;
    await hazirla();
    return _karaListeDetaylari.get(uid) || null;
}

/**
 * Yeni bir kullanıcıyı global kara listeye ekler (Bot ve tüm sistemlerden erişimini engeller).
 * Sunuculardan banlamaz; bot sistemlerini, komutları, panelleri ve web dashboardu kilitler.
 * @param {string} userId 
 * @param {string} [sebep] 
 * @param {string} [ekleyenId] 
 * @param {import('discord.js').Client} [client]
 */
async function ekle(userId, sebep = 'Yönetici kararı ile erişim engellendi', ekleyenId = null, client = null) {
    const uid = String(userId).trim();
    if (!uid) throw new Error('Geçersiz Kullanıcı ID!');

    await hazirla();
    const query = `
        INSERT INTO global_karaliste (user_id, sebep, ekleyen_id, eklenme_tarihi)
        VALUES (?, ?, ?, NOW())
        ON DUPLICATE KEY UPDATE sebep = VALUES(sebep), ekleyen_id = VALUES(ekleyen_id);
    `;
    await db.pool.query(query, [uid, sebep, ekleyenId]);

    const kayit = {
        sebep,
        ekleyen_id: ekleyenId,
        eklenme_tarihi: new Date()
    };

    _karaListeOnbellegi.add(uid);
    _karaListeDetaylari.set(uid, kayit);

    await senkronizeEt().catch(() => {});

    console.log(`🛡️ [Global Kara Liste] Kullanıcı bota ve tüm sistemlere karşı yasaklandı: ${uid} (Sebep: ${sebep})`);
    return { success: true };
}

/**
 * Kullanıcıyı kara listeden çıkarır (Bot ve sistem erişimini tekrar açar).
 * @param {string} userId 
 * @param {import('discord.js').Client} [client]
 */
async function cikar(userId, client = null) {
    const uid = String(userId).trim();
    if (!uid) return false;

    await hazirla();
    await db.pool.query('DELETE FROM global_karaliste WHERE user_id = ?', [uid]);

    _karaListeOnbellegi.delete(uid);
    _karaListeDetaylari.delete(uid);

    await senkronizeEt().catch(() => {});

    console.log(`✅ [Global Kara Liste] Kullanıcının bot ve sistem yasağı kaldırıldı: ${uid}`);
    return { success: true };
}

/**
 * Kara listedeki tüm kullanıcıları döndürür.
 */
async function tumunuGetir() {
    await hazirla();
    const [rows] = await db.pool.query('SELECT user_id, sebep, ekleyen_id, eklenme_tarihi FROM global_karaliste ORDER BY eklenme_tarihi DESC');
    return rows || [];
}

// Otomatik başlat
void hazirla().catch(() => {});

module.exports = {
    setClient,
    hazirla,
    senkronizeEt,
    dogrula,
    karaListedeMi,
    bilgiGetir,
    yasakYanitiOlustur,
    ekle,
    cikar,
    tumunuGetir
};
