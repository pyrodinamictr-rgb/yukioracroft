'use strict';

const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

/**
 * Yukiora Tech - Karanlık & Fantastik Çiftçilik Motoru
 * Ruh Üzümleri, Kanlı Elmalar, Mistik Gece Mantarları ve Kozmik Meyveler
 */

const FANTASTIK_MAHSULLER = {
    'tohum_bugday': {
        id: 'tohum_bugday',
        isim: 'Kadim Güneş Buğdayı Tohumu',
        mahsulId: 'ciftlik_bugday',
        mahsulIsim: 'Kadim Güneş Buğdayı',
        mahsulEmoji: '🌾',
        tohumFiyat: 150,
        buyumeSuresiSaniye: 120, // 2 Dakika
        minHasat: 1,
        maxHasat: 3,
        minFiyat: 250,
        maxFiyat: 480,
        xp: 15,
        aciklama: 'Saf güneş ışığıyla 2 dakikada yetişen altın buğday.'
    },
    'tohum_ayhavucu': {
        id: 'tohum_ayhavucu',
        isim: 'Kristal Ay Havucu Tohumu',
        mahsulId: 'ciftlik_ayhavucu',
        mahsulIsim: 'Kristal Ay Havucu',
        mahsulEmoji: '🥕',
        tohumFiyat: 450,
        buyumeSuresiSaniye: 240, // 4 Dakika
        minHasat: 1,
        maxHasat: 3,
        minFiyat: 750,
        maxFiyat: 1400,
        xp: 30,
        aciklama: 'Ay ışığıyla beslenen, elmas sertliğinde tatlı kristal havuç.'
    },
    'tohum_ruhuzumu': {
        id: 'tohum_ruhuzumu',
        isim: 'Ruh Üzümü Tohumu',
        mahsulId: 'ciftlik_ruhuzumu',
        mahsulIsim: 'Mistik Ruh Üzümü',
        mahsulEmoji: '🍇',
        tohumFiyat: 1500,
        buyumeSuresiSaniye: 480, // 8 Dakika
        minHasat: 2,
        maxHasat: 4,
        minFiyat: 2500,
        maxFiyat: 4800,
        xp: 75,
        aciklama: 'Karanlık arafın ruh enerjisiyle beslenen, mor efsun dumanları saçan üzüm.'
    },
    'tohum_kanlielma': {
        id: 'tohum_kanlielma',
        isim: 'Kanlı Elma Tohumu',
        mahsulId: 'ciftlik_kanlielma',
        mahsulIsim: 'Vampir Kanlı Elması',
        mahsulEmoji: '🍎',
        tohumFiyat: 4500,
        buyumeSuresiSaniye: 900, // 15 Dakika
        minHasat: 2,
        maxHasat: 4,
        minFiyat: 8000,
        maxFiyat: 15000,
        xp: 180,
        aciklama: 'Vampir lordlarının bahçelerinden aşılanan, yakut gibi parlayan kanlı elma.'
    },
    'tohum_seytanmantari': {
        id: 'tohum_seytanmantari',
        isim: 'Lanetli Şeytan Mantarı Tohumu',
        mahsulId: 'ciftlik_seytanmantari',
        mahsulIsim: 'Lanetli Şeytan Mantarı',
        mahsulEmoji: '🍄',
        tohumFiyat: 12000,
        buyumeSuresiSaniye: 1800, // 30 Dakika
        minHasat: 1,
        maxHasat: 3,
        minFiyat: 22000,
        maxFiyat: 42000,
        xp: 350,
        aciklama: 'Yeraltı katakomplarında büyüyen, büyücülerin servet ödediği zehirli siyah mantar.'
    },
    'tohum_ejderhaotu': {
        id: 'tohum_ejderhaotu',
        isim: 'Ejderha Alevi Otu Tohumu',
        mahsulId: 'ciftlik_ejderhaotu',
        mahsulIsim: 'Alevli Ejderha Otu',
        mahsulEmoji: '🌿',
        tohumFiyat: 30000,
        buyumeSuresiSaniye: 3000, // 50 Dakika
        minHasat: 1,
        maxHasat: 3,
        minFiyat: 55000,
        maxFiyat: 105000,
        xp: 800,
        aciklama: 'Ejderhaların küllerinde yeşeren, alev alev parıldayan efsanevi bitki.'
    },
    'tohum_yildizcicegi': {
        id: 'tohum_yildizcicegi',
        isim: 'Astral Yıldız Çiçeği Tohumu',
        mahsulId: 'ciftlik_yildizcicegi',
        mahsulIsim: 'Astral Yıldız Çiçeği',
        mahsulEmoji: '🌸',
        tohumFiyat: 80000,
        buyumeSuresiSaniye: 5400, // 90 Dakika
        minHasat: 1,
        maxHasat: 2,
        minFiyat: 140000,
        maxFiyat: 260000,
        xp: 1800,
        aciklama: 'Kozmik yıldız tozuyla açan, karanlıkta parlak mavi ışık saçan göksel çiçek.'
    },
    'tohum_sonsuzluk': {
        id: 'tohum_sonsuzluk',
        isim: 'Kozmik Sonsuzluk Meyvesi Tohumu',
        mahsulId: 'ciftlik_sonsuzluk',
        mahsulIsim: 'Kozmik Sonsuzluk Meyvesi',
        mahsulEmoji: '💎',
        tohumFiyat: 220000,
        buyumeSuresiSaniye: 10800, // 3 Saat
        minHasat: 1,
        maxHasat: 1,
        minFiyat: 450000,
        maxFiyat: 850000,
        xp: 5000,
        aciklama: 'Evrenin doğumundan kalma tanrısal meyve; sahibine krallar gibi servet kazandırır.'
    }
};

let tablolarOlusturuldu = false;

async function tablolariHazirla() {
    if (tablolarOlusturuldu) return;
    try {
        await db.pool.query(`
            CREATE TABLE IF NOT EXISTS kullanici_ciftlik (
                guild_id VARCHAR(64) NOT NULL,
                user_id VARCHAR(64) NOT NULL,
                seviye INT NOT NULL DEFAULT 1,
                xp INT NOT NULL DEFAULT 0,
                parsel_sayisi INT NOT NULL DEFAULT 4,
                otomatik_fiskiye TINYINT NOT NULL DEFAULT 0,
                korkuluk TINYINT NOT NULL DEFAULT 0,
                guncelleme_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (guild_id, user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);

        await db.pool.query(`
            CREATE TABLE IF NOT EXISTS ciftlik_parselleri (
                id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                guild_id VARCHAR(64) NOT NULL,
                user_id VARCHAR(64) NOT NULL,
                parsel_no INT NOT NULL,
                durum ENUM('bos', 'ekili', 'olgun', 'curumus') NOT NULL DEFAULT 'bos',
                tohum_id VARCHAR(64) NULL,
                tohum_adi VARCHAR(128) NULL,
                ekilme_zamani BIGINT UNSIGNED NULL,
                hasat_zamani BIGINT UNSIGNED NULL,
                gubreli_mi TINYINT NOT NULL DEFAULT 0,
                sulandi_mi TINYINT NOT NULL DEFAULT 0,
                INDEX idx_ciftlik_user (guild_id, user_id, parsel_no)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        tablolarOlusturuldu = true;
    } catch (err) {
        console.error('[CiftlikMotoru.tablolariHazirla Hatası]:', err);
    }
}

function rastgele(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Kullanıcının çiftlik profilini ve tüm parsellerini getirir
 */
async function ciftlikBilgisiGetir(guildId, userId) {
    await tablolariHazirla();
    const simdi = Date.now();

    // 1. Ana Çiftlik Profili
    let [ciftlikRows] = await db.pool.query(
        'SELECT * FROM kullanici_ciftlik WHERE guild_id = ? AND user_id = ?',
        [guildId, userId]
    );

    if (!ciftlikRows || ciftlikRows.length === 0) {
        await db.pool.query(
            'INSERT INTO kullanici_ciftlik (guild_id, user_id, seviye, xp, parsel_sayisi) VALUES (?, ?, 1, 0, 4)',
            [guildId, userId]
        );
        [ciftlikRows] = await db.pool.query(
            'SELECT * FROM kullanici_ciftlik WHERE guild_id = ? AND user_id = ?',
            [guildId, userId]
        );
    }

    const ciftlik = ciftlikRows[0];
    const parselSayisi = Math.min(12, Math.max(4, ciftlik.parsel_sayisi || 4));

    // 2. Parselleri Al
    const [parselRows] = await db.pool.query(
        'SELECT * FROM ciftlik_parselleri WHERE guild_id = ? AND user_id = ? ORDER BY parsel_no ASC',
        [guildId, userId]
    );

    const parselMap = new Map();
    for (const p of parselRows) {
        parselMap.set(p.parsel_no, p);
    }

    // Eksik parselleri tamamla
    const guncelParseller = [];
    for (let i = 1; i <= parselSayisi; i++) {
        let p = parselMap.get(i);
        if (!p) {
            const [insertRes] = await db.pool.query(
                'INSERT INTO ciftlik_parselleri (guild_id, user_id, parsel_no, durum) VALUES (?, ?, ?, "bos")',
                [guildId, userId, i]
            );
            p = {
                id: insertRes.insertId,
                guild_id: guildId,
                user_id: userId,
                parsel_no: i,
                durum: 'bos',
                tohum_id: null,
                tohum_adi: null,
                ekilme_zamani: null,
                hasat_zamani: null,
                gubreli_mi: 0,
                sulandi_mi: 0
            };
        }

        // Büyüme kontrolü: Süre dolduysa durumu 'olgun' yap
        if (p.durum === 'ekili' && p.hasat_zamani && simdi >= p.hasat_zamani) {
            await db.pool.query(
                'UPDATE ciftlik_parselleri SET durum = "olgun" WHERE id = ?',
                [p.id]
            );
            p.durum = 'olgun';
        }

        guncelParseller.push(p);
    }

    // Kullanıcının envanterindeki tohumları çek
    const [tohumEnvanter] = await db.pool.query(
        'SELECT esya_id, isim, miktar FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND esya_id LIKE "tohum_%" AND miktar > 0',
        [guildId, userId]
    );

    return {
        ciftlik,
        parseller: guncelParseller,
        tohumlar: tohumEnvanter || []
    };
}

/**
 * Tarlayı Sula: Ekili ve kuru tüm parselleri sular, kalan süreyi %30 kısaltır!
 */
async function tarlayiSula(guildId, userId) {
    await tablolariHazirla();
    const simdi = Date.now();

    const [parseller] = await db.pool.query(
        'SELECT * FROM ciftlik_parselleri WHERE guild_id = ? AND user_id = ? AND durum = "ekili" AND sulandi_mi = 0',
        [guildId, userId]
    );

    if (!parseller || parseller.length === 0) {
        return { basarili: false, mesaj: 'Tarlada sulanabilecek kuru ekili ürün bulunmuyor!' };
    }

    let sulananAdet = 0;
    for (const p of parseller) {
        const kalanMs = Math.max(0, Number(p.hasat_zamani) - simdi);
        // Kalan süreyi %30 düşür
        const yeniKalanMs = Math.round(kalanMs * 0.70);
        const yeniHasatZamani = simdi + yeniKalanMs;

        await db.pool.query(
            'UPDATE ciftlik_parselleri SET sulandi_mi = 1, hasat_zamani = ? WHERE id = ?',
            [yeniHasatZamani, p.id]
        );
        sulananAdet++;
    }

    return {
        basarili: true,
        adet: sulananAdet,
        mesaj: `💧 **${sulananAdet} adet** parsel başarıyla sulandı! Büyüme süreleri **%30 hızlandırıldı**.`
    };
}

/**
 * Tohum Ek: Envanterden tohum alıp boş parsele eker
 */
async function tohumEk(guildId, userId, tohumId) {
    await tablolariHazirla();
    const tohumBilgisi = FANTASTIK_MAHSULLER[tohumId];
    if (!tohumBilgisi) {
        return { basarili: false, mesaj: 'Geçersiz tohum türü!' };
    }

    // 1. Kullanıcının envanterinde bu tohum var mı kontrol et
    const [envTohum] = await db.pool.query(
        'SELECT id, miktar FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND esya_id = ? AND miktar > 0',
        [guildId, userId, tohumId]
    );

    if (!envTohum || envTohum.length === 0 || envTohum[0].miktar <= 0) {
        return {
            basarili: false,
            mesaj: `Çantanda hiç **${tohumBilgisi.isim}** bulunmuyor! \`.market\` yazarak tohum satın alabilirsin.`
        };
    }

    // 2. Boş parsel bul
    const [bosParseller] = await db.pool.query(
        'SELECT * FROM ciftlik_parselleri WHERE guild_id = ? AND user_id = ? AND durum = "bos" ORDER BY parsel_no ASC',
        [guildId, userId]
    );

    if (!bosParseller || bosParseller.length === 0) {
        return {
            basarili: false,
            mesaj: 'Tarlada hiç boş parsel yok! Önce olgunlaşan mahsullerini hasat etmelisin.'
        };
    }

    // Çiftlik otomatik fıskiye var mı?
    const [ciftlikRows] = await db.pool.query(
        'SELECT otomatik_fiskiye FROM kullanici_ciftlik WHERE guild_id = ? AND user_id = ?',
        [guildId, userId]
    );
    const fiskiyeVar = Boolean(ciftlikRows?.[0]?.otomatik_fiskiye);

    const secilenParsel = bosParseller[0];
    const simdi = Date.now();
    let buyumeMs = tohumBilgisi.buyumeSuresiSaniye * 1000;
    if (fiskiyeVar) {
        buyumeMs = Math.round(buyumeMs * 0.70); // Fıskiye otomatik %30 hızlandırır
    }
    const hasatZamani = simdi + buyumeMs;

    // Tohumu envanterden 1 azalt
    if (envTohum[0].miktar > 1) {
        await db.pool.query('UPDATE envanter_sistemi SET miktar = miktar - 1 WHERE id = ?', [envTohum[0].id]);
    } else {
        await db.pool.query('DELETE FROM envanter_sistemi WHERE id = ?', [envTohum[0].id]);
    }

    // Parsele tohumu ek
    await db.pool.query(
        `UPDATE ciftlik_parselleri SET 
            durum = "ekili", 
            tohum_id = ?, 
            tohum_adi = ?, 
            ekilme_zamani = ?, 
            hasat_zamani = ?, 
            sulandi_mi = ?, 
            gubreli_mi = 0 
         WHERE id = ?`,
        [tohumId, tohumBilgisi.isim, simdi, hasatZamani, fiskiyeVar ? 1 : 0, secilenParsel.id]
    );

    return {
        basarili: true,
        parselNo: secilenParsel.parsel_no,
        tohum: tohumBilgisi,
        hasatZamani,
        mesaj: `🌱 **Parsel ${secilenParsel.parsel_no}** üzerine **${tohumBilgisi.isim}** ekildi! Hasat zamanı: <t:${Math.floor(hasatZamani / 1000)}:R>`
    };
}

/**
 * Hasat Et: Olgunlaşan tüm mahsulleri toplar, envantere ekler ve tecrübe verir
 */
async function hasatEt(guildId, userId) {
    await tablolariHazirla();
    const simdi = Date.now();

    // Süresi dolan parselleri 'olgun' olarak işaretle
    await db.pool.query(
        'UPDATE ciftlik_parselleri SET durum = "olgun" WHERE guild_id = ? AND user_id = ? AND durum = "ekili" AND hasat_zamani <= ?',
        [guildId, userId, simdi]
    );

    const [olgunParseller] = await db.pool.query(
        'SELECT * FROM ciftlik_parselleri WHERE guild_id = ? AND user_id = ? AND durum = "olgun"',
        [guildId, userId]
    );

    if (!olgunParseller || olgunParseller.length === 0) {
        return { basarili: false, mesaj: 'Tarlada şu anda hasada hazır olgunlaşmış mahsul bulunmuyor!' };
    }

    let toplamXp = 0;
    const toplananlar = [];

    for (const p of olgunParseller) {
        const tohum = FANTASTIK_MAHSULLER[p.tohum_id] || FANTASTIK_MAHSULLER['tohum_bugday'];
        let adet = rastgele(tohum.minHasat, tohum.maxHasat);
        if (p.gubreli_mi) adet *= 2; // Gübreli parsel 2x verir!

        // Envantere ekle
        await db.pool.query(
            `INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, miktar)
             VALUES (?, ?, ?, 'ciftlik', ?, ?)
             ON DUPLICATE KEY UPDATE miktar = miktar + ?`,
            [guildId, userId, tohum.mahsulId, tohum.mahsulIsim, adet, adet]
        );

        toplamXp += tohum.xp * adet;
        toplananlar.push({
            isim: tohum.mahsulIsim,
            emoji: tohum.mahsulEmoji,
            adet,
            tohum
        });

        // Parseli boşalt
        await db.pool.query(
            `UPDATE ciftlik_parselleri SET 
                durum = "bos", 
                tohum_id = NULL, 
                tohum_adi = NULL, 
                ekilme_zamani = NULL, 
                hasat_zamani = NULL, 
                gubreli_mi = 0, 
                sulandi_mi = 0 
             WHERE id = ?`,
            [p.id]
        );
    }

    // Çiftlik XP güncellemesi
    await db.pool.query(
        'UPDATE kullanici_ciftlik SET xp = xp + ? WHERE guild_id = ? AND user_id = ?',
        [toplamXp, guildId, userId]
    );

    return {
        basarili: true,
        toplananlar,
        toplamXp,
        mesaj: `🌾 **Hasat Tamamlandı!** Toplam **${olgunParseller.length} parselden** mahsuller toplandı ve çantana eklendi.`
    };
}

/**
 * Mahsulleri Toptan Sat: Envanterdeki tüm çiftlik mahsullerini satar
 */
async function mahsulleriSat(guildId, userId) {
    await tablolariHazirla();

    const [mahsuller] = await db.pool.query(
        'SELECT * FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND motor_tipi = "ciftlik" AND miktar > 0',
        [guildId, userId]
    );

    if (!mahsuller || mahsuller.length === 0) {
        return { basarili: false, mesaj: 'Çantanda satılabilecek hiç çiftlik mahsulü bulunmuyor!' };
    }

    let toplamKazanc = 0;
    let toplamAdet = 0;
    const detay = [];
    const silinecekIdler = [];

    for (const m of mahsuller) {
        const adet = Number(m.miktar) || 1;
        // Mahsulün tohum tanımını bul
        const tohum = Object.values(FANTASTIK_MAHSULLER).find(t => t.mahsulId === m.esya_id);
        const minF = tohum ? tohum.minFiyat : 300;
        const maxF = tohum ? tohum.maxFiyat : 700;

        let mahsulGeliri = 0;
        for (let i = 0; i < adet; i++) {
            mahsulGeliri += rastgele(minF, maxF);
        }

        toplamKazanc += mahsulGeliri;
        toplamAdet += adet;
        silinecekIdler.push(m.id);

        detay.push({
            isim: m.isim,
            emoji: tohum ? tohum.mahsulEmoji : '🌾',
            adet,
            gelir: mahsulGeliri
        });
    }

    // Envanterden sil
    const yerTutucular = silinecekIdler.map(() => '?').join(', ');
    await db.pool.query(`DELETE FROM envanter_sistemi WHERE id IN (${yerTutucular})`, silinecekIdler);

    // Bakiyeye ekle
    await db.bakiyeGuvenliEkle(guildId, userId, toplamKazanc);

    return {
        basarili: true,
        toplamKazanc,
        toplamAdet,
        detay
    };
}

module.exports = {
    FANTASTIK_MAHSULLER,
    tablolariHazirla,
    ciftlikBilgisiGetir,
    tarlayiSula,
    tohumEk,
    hasatEt,
    mahsulleriSat
};
