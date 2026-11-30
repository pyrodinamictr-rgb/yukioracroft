'use strict';

/**
 * ==============================================================================
 * YUKİORA GRANÜLER SİSTEM YETKİLENDİRME VE ERİŞİM MOTORU
 * ==============================================================================
 * Dashboard ve Bot üzerinde belirli kullanıcılara belirli sistemlerin
 * (Booster Renk, Kara Liste, Anti-Nuke, Çekiliş, Embed vb.) yönetim erişimini sağlar.
 * ==============================================================================
 */

const { pool } = require('./veritabani.js');

const DEVELOPER_ID = '1210571711255412787'; // LO Supreme

// Yetkilendirilebilir Sistemlerin Tanımları
const SISTEMLER_TANIMLARI = [
    {
        key: 'booster_renk',
        name: 'Booster Renk Paleti',
        icon: 'fa-palette',
        color: '#f47fff',
        desc: 'Booster özel renk rollerini ve .boosterkur panelini yönetir'
    },
    {
        key: 'karaliste',
        name: 'Global Kara Liste',
        icon: 'fa-ban',
        color: '#ef4444',
        desc: 'Bota ve dashboarda erişimi kalıcı engelleyen kara liste yönetimi'
    },
    {
        key: 'guvenlik',
        name: 'Anti-Nuke Savunması',
        icon: 'fa-shield-halved',
        color: '#34d399',
        desc: 'Sunucu yıkım kalkanı, darbe engelleme ve acil kilit ayarları'
    },
    {
        key: 'automod',
        name: 'AutoMod & DeepShield',
        icon: 'fa-filter-circle-xmark',
        color: '#38bdf8',
        desc: 'Küfür, spam, reklam ve zararlı bağlantı süzme motoru'
    },
    {
        key: 'bilet',
        name: 'Destek & Bilet Masası',
        icon: 'fa-ticket',
        color: '#a78bfa',
        desc: 'Ticket taleplerini inceleme, kapatma ve transkript kaydı'
    },
    {
        key: 'cekilis',
        name: 'Çekiliş & Ödül Motoru',
        icon: 'fa-gift',
        color: '#fbbf24',
        desc: 'Çekiliş başlatma, yeniden çekme ve teslimat onaylama'
    },
    {
        key: 'kayit',
        name: 'Kayıt & Otorol',
        icon: 'fa-id-card',
        color: '#60a5fa',
        desc: 'Üye kayıt kuralları, otomatik rol verme ve karşılama'
    },
    {
        key: 'embed',
        name: 'Canlı Embed Stüdyosu',
        icon: 'fa-wand-magic-sparkles',
        color: '#c084fc',
        desc: 'Discord kanallarına zengin görsel embed gönderme ve tasarım'
    },
    {
        key: 'duyuru',
        name: 'Bot Duyuru & Mesaj',
        icon: 'fa-paper-plane',
        color: '#00f0ff',
        desc: 'Bot üzerinden kanallara duyuru veya özel mesaj iletme'
    },
    {
        key: 'oneri',
        name: 'Öneri & İstek Masası',
        icon: 'fa-lightbulb',
        color: '#fbbf24',
        desc: 'Topluluk önerilerini kabul etme, reddetme ve oylama'
    },
    {
        key: 'partner',
        name: 'Partner Sistemi',
        icon: 'fa-handshake',
        color: '#f472b6',
        desc: 'Sunucu partnerlik başvuruları ve karşılama mesajları'
    },
    {
        key: 'itiraf',
        name: 'İtiraf Masası',
        icon: 'fa-heart-pulse',
        color: '#fb7185',
        desc: 'Anonim itirafları inceleme, onaylama ve engel listesi'
    },
    {
        key: 'ekonomi',
        name: 'Ekonomi & Oyunlar',
        icon: 'fa-coins',
        color: '#eab308',
        desc: 'Kullanıcı bakiyeleri, borsa, maden, kumarhane denetimi'
    },
    {
        key: 'yedek',
        name: 'Yedekleme & Afet',
        icon: 'fa-cloud-arrow-down',
        color: '#38bdf8',
        desc: 'Sunucu kanallarını, rollerini yedekleme ve geri yükleme'
    }
];

// Yetkilendirilebilir Özel Bot Komutları Listesi
const KOMUTLAR_TANIMLARI = [
    // Moderasyon & Yaptırım Komutları
    { key: 'komut:ban', name: '.ban', icon: 'fa-gavel', color: '#ef4444', desc: 'Kullanıcıyı sunucudan kalıcı yasaklar' },
    { key: 'komut:unban', name: '.unban', icon: 'fa-lock-open', color: '#10b981', desc: 'Yasaklı kullanıcının banını kaldırır' },
    { key: 'komut:kick', name: '.kick', icon: 'fa-user-xmark', color: '#f97316', desc: 'Kullanıcıyı sunucudan atar' },
    { key: 'komut:timeout', name: '.timeout', icon: 'fa-clock', color: '#eab308', desc: 'Kullanıcıya süreli susturma (mute) verir' },
    { key: 'komut:sil', name: '.sil', icon: 'fa-trash-can', color: '#38bdf8', desc: 'Kanaldaki mesajları toplu temizler' },
    { key: 'komut:uyari', name: '.uyari', icon: 'fa-triangle-exclamation', color: '#f59e0b', desc: 'Kullanıcıya resmi uyarı tanımlar ve sicile işler' },
    { key: 'komut:affet', name: '.affet', icon: 'fa-user-check', color: '#10b981', desc: 'Kullanıcının sicil kaydını affeder / temizler' },
    { key: 'komut:sicil', name: '.sicil', icon: 'fa-file-lines', color: '#a855f7', desc: 'Kullanıcının geçmiş ceza ve sicil kaydını döker' },
    { key: 'komut:kilit', name: '.kilit', icon: 'fa-lock', color: '#f43f5e', desc: 'Metin kanalını mesaj gönderimine kilitler / açar' },
    { key: 'komut:karantina', name: '.karantina', icon: 'fa-biohazard', color: '#ef4444', desc: 'Şüpheli üyeyi karantina odasına hapseder' },
    { key: 'komut:panik', name: '.panik', icon: 'fa-shield-halved', color: '#ef4444', desc: 'Acil durumlarda sunucudaki tüm kanalları kilitler' },
    { key: 'komut:botyasak', name: '.botyasak', icon: 'fa-ban', color: '#ef4444', desc: 'Kullanıcıyı bottan ve dashboarddan kalıcı yasaklar' },

    // Özel Panel & Kurulum Komutları
    { key: 'komut:boosterkur', name: '.boosterkur', icon: 'fa-palette', color: '#f47fff', desc: 'Booster özel renk seçim panelini kanala kurar' },
    { key: 'komut:cezapaneli', name: '.cezapaneli', icon: 'fa-scale-balanced', color: '#f43f5e', desc: 'Butonlu infaz ve ceza masasını kanala kurar' },
    { key: 'komut:ticket-kur', name: '.ticket-kur', icon: 'fa-ticket', color: '#a78bfa', desc: 'Destek talebi (ticket) açma panelini kurar' },
    { key: 'komut:cekilis', name: '.cekilis', icon: 'fa-gift', color: '#fbbf24', desc: 'Özel çekiliş ve hediye etkinliği başlatır' },
    { key: 'komut:reroll', name: '.reroll', icon: 'fa-rotate-right', color: '#fbbf24', desc: 'Bitmiş çekilişte yeni kazanan belirler' },
    { key: 'komut:kayit', name: '.kayit', icon: 'fa-id-card', color: '#60a5fa', desc: 'Kullanıcı kayıt ve cinsiyet/isim verme işlemleri' },
    { key: 'komut:sayac', name: '.sayac', icon: 'fa-clock-rotate-left', color: '#38bdf8', desc: 'Canlı ses ve üye sayacı odaları kurar' },
    { key: 'komut:butonrol', name: '.butonrol', icon: 'fa-shapes', color: '#c084fc', desc: 'Butona basınca rol veren interaktif menü kurar' },
    { key: 'komut:otocevap', name: '.otocevap', icon: 'fa-reply-all', color: '#00f0ff', desc: 'Belirli kelimelere otomatik yanıt kuralı tanımlar' },
    { key: 'komut:ozelkomut', name: '.ozelkomut', icon: 'fa-terminal', color: '#38bdf8', desc: 'Sunucuya özel yeni prefix komutu üretir' },
    { key: 'komut:ozeloda', name: '.ozeloda', icon: 'fa-microphone', color: '#10b981', desc: 'Geçici özel ses odası (JTC) kurar' },
    { key: 'komut:sabitmesaj', name: '.sabitmesaj', icon: 'fa-thumbtack', color: '#fbbf24', desc: 'Kanalın en altında sürekli duran mesaj sabitler' },
    { key: 'komut:embedGonder', name: '.embedGonder', icon: 'fa-wand-magic-sparkles', color: '#c084fc', desc: 'Belirtilen kanala zengin embed kartı fırlatır' },
    { key: 'komut:oneripaneli', name: '.oneripaneli', icon: 'fa-lightbulb', color: '#fbbf24', desc: 'Öneri ve istek toplama menüsünü kurar' },
    { key: 'komut:partnerkur', name: '.partnerkur', icon: 'fa-handshake', color: '#f472b6', desc: 'Partnerlik başvuru ve karşılama masası kurar' },
    { key: 'komut:itirafpaneli', name: '.itirafpaneli', icon: 'fa-heart-pulse', color: '#fb7185', desc: 'Anonim itiraf gönderme kutusunu kurar' },
    { key: 'komut:xpekle', name: '.xpekle', icon: 'fa-arrow-up-right-dots', color: '#00ff9d', desc: 'Kullanıcıya özel Seviye XP veya puan tanımlar' }
];

// O(1) Bellek Önbelleği: userId -> Set(sistemKey)
const yetkiOnbellegi = new Map();
let onbellekYuklendi = false;

/**
 * Veritabanından tüm aktif sistem yetkilerini hafızaya yükler.
 */
async function onbellegiYukle() {
    try {
        const [satirlar] = await pool.query(
            'SELECT user_id, sistem FROM kullanici_sistem_yetkileri'
        );
        yetkiOnbellegi.clear();

        for (const row of satirlar) {
            const uId = String(row.user_id).trim();
            if (!yetkiOnbellegi.has(uId)) {
                yetkiOnbellegi.set(uId, new Set());
            }
            yetkiOnbellegi.get(uId).add(row.sistem.toLowerCase());
        }

        onbellekYuklendi = true;
        console.log(`[Yetki Motoru] ${satirlar.length} adet yetki kuralı hafızaya alındı (${yetkiOnbellegi.size} kullanıcı).`);
        return true;
    } catch (err) {
        console.error('[Yetki Motoru] Önbellek yükleme hatası:', err.message);
        return false;
    }
}

/**
 * Bir kullanıcının belirtilen sisteme erişim yetkisi olup olmadığını kontrol eder.
 * @param {string} userId - Discord Kullanıcı ID
 * @param {string} sistemKey - Yetki anahtarı (örn: 'booster_renk', 'karaliste')
 * @returns {boolean}
 */
function yetkiVarMi(userId, sistemKey) {
    if (!userId) return false;
    const cleanId = String(userId).trim();

    // 1. Geliştirici her zaman tam yetkilidir
    if (cleanId === DEVELOPER_ID) return true;

    if (!onbellekYuklendi) {
        // Asenkron yükleme başlat, geçici kontrol yap
        onbellegiYukle();
    }

    const userSet = yetkiOnbellegi.get(cleanId);
    if (!userSet) return false;

    // Tam yetki joker karakteri
    if (userSet.has('*') || userSet.has('all')) return true;

    const lowerKey = String(sistemKey).toLowerCase();
    if (userSet.has(lowerKey)) return true;

    // Komut prefix toleransı ('ban' vs 'komut:ban')
    if (lowerKey.startsWith('komut:')) {
        const rawCmd = lowerKey.replace('komut:', '');
        if (userSet.has(rawCmd)) return true;
    } else {
        if (userSet.has('komut:' + lowerKey)) return true;
    }

    return false;
}

/**
 * Kullanıcının sahip olduğu tüm yetki anahtarlarını döndürür.
 * @param {string} userId
 * @returns {string[]}
 */
function kullaniciYetkileriniGetir(userId) {
    if (!userId) return [];
    const cleanId = String(userId).trim();
    if (cleanId === DEVELOPER_ID) {
        return SISTEMLER_TANIMLARI.map(s => s.key);
    }
    const userSet = yetkiOnbellegi.get(cleanId);
    if (!userSet) return [];
    if (userSet.has('*') || userSet.has('all')) {
        return SISTEMLER_TANIMLARI.map(s => s.key);
    }
    return Array.from(userSet);
}

/**
 * Tüm yetkili kullanıcıları ve sistemlerini detaylı liste olarak getirir.
 */
async function tumYetkileriGetir() {
    try {
        const [satirlar] = await pool.query(`
            SELECT id, user_id, sistem, ekleyen_id, eklenme_tarihi, aciklama
            FROM kullanici_sistem_yetkileri
            ORDER BY eklenme_tarihi DESC
        `);

        // Kullanıcı bazında grupla
        const kullaniciGruplari = new Map();

        for (const row of satirlar) {
            const uId = row.user_id;
            if (!kullaniciGruplari.has(uId)) {
                kullaniciGruplari.set(uId, {
                    userId: uId,
                    ekleyenId: row.ekleyen_id,
                    eklenmeTarihi: row.eklenme_tarihi,
                    aciklama: row.aciklama,
                    sistemler: []
                });
            }
            const sTanim = SISTEMLER_TANIMLARI.find(s => s.key === row.sistem) ||
                           KOMUTLAR_TANIMLARI.find(c => c.key === row.sistem) ||
                           KOMUTLAR_TANIMLARI.find(c => c.key === 'komut:' + row.sistem) || {
                key: row.sistem,
                name: row.sistem.startsWith('komut:') ? '.' + row.sistem.replace('komut:', '') : row.sistem,
                icon: row.sistem.startsWith('komut:') ? 'fa-terminal' : 'fa-cube',
                color: '#38bdf8'
            };
            kullaniciGruplari.get(uId).sistemler.push(sTanim);
        }

        return Array.from(kullaniciGruplari.values());
    } catch (err) {
        console.error('[Yetki Motoru] Liste getirme hatası:', err.message);
        return [];
    }
}

/**
 * Belirtilen kullanıcıya bir veya birden fazla sistem yetkisi tanımlar.
 * @param {string} userId
 * @param {string[]|string} sistemler
 * @param {string} ekleyenId
 * @param {string} aciklama
 */
async function yetkiEkle(userId, sistemler, ekleyenId = '1210571711255412787', aciklama = '') {
    const cleanUserId = String(userId).trim();
    const sistemDizisi = Array.isArray(sistemler) ? sistemler : [sistemler];

    if (!cleanUserId || sistemDizisi.length === 0) {
        throw new Error('Geçerli bir kullanıcı ID ve en az bir sistem seçilmelidir.');
    }

    for (const sis of sistemDizisi) {
        const sKey = String(sis).trim().toLowerCase();
        await pool.query(`
            INSERT INTO kullanici_sistem_yetkileri (user_id, sistem, ekleyen_id, aciklama)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE aciklama = VALUES(aciklama)
        `, [cleanUserId, sKey, String(ekleyenId), String(aciklama || '')]);

        if (!yetkiOnbellegi.has(cleanUserId)) {
            yetkiOnbellegi.set(cleanUserId, new Set());
        }
        yetkiOnbellegi.get(cleanUserId).add(sKey);
    }

    return true;
}

/**
 * Belirtilen kullanıcının bir sistem yetkisini veya tüm yetkilerini kaldırır.
 * @param {string} userId
 * @param {string|null} sistemKey - Boş ise tüm yetkileri siler
 */
async function yetkiSil(userId, sistemKey = null) {
    const cleanUserId = String(userId).trim();
    if (!cleanUserId) throw new Error('Kullanıcı ID zorunludur.');

    if (sistemKey) {
        const sKey = String(sistemKey).trim().toLowerCase();
        await pool.query(
            'DELETE FROM kullanici_sistem_yetkileri WHERE user_id = ? AND sistem = ?',
            [cleanUserId, sKey]
        );
        const userSet = yetkiOnbellegi.get(cleanUserId);
        if (userSet) {
            userSet.delete(sKey);
            if (userSet.size === 0) yetkiOnbellegi.delete(cleanUserId);
        }
    } else {
        await pool.query(
            'DELETE FROM kullanici_sistem_yetkileri WHERE user_id = ?',
            [cleanUserId]
        );
        yetkiOnbellegi.delete(cleanUserId);
    }

    return true;
}

// Otomatik başlatma
onbellegiYukle();

module.exports = {
    DEVELOPER_ID,
    SISTEMLER_TANIMLARI,
    KOMUTLAR_TANIMLARI,
    yetkiVarMi,
    kullaniciYetkileriniGetir,
    tumYetkileriGetir,
    yetkiEkle,
    yetkiSil,
    onbellegiYukle
};
