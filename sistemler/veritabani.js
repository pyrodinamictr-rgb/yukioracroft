const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { ayarlariNormallestir: partnerAyarlariniNormallestir } = require('./partnerAyarlari');
const { zorluguNormallestir, xpCarpani } = require('./seviyeIlerlemesi');
const { VARSAYILAN_SEVIYE_MESAJI } = require('./seviyeMesajMotoru');
const mysql = require('mysql2/promise');
const { hosgeldinAyarlariniNormallestir, tagAyarlariniNormallestir } = require('./rolAyarlari');
const {
    modulYetkileriniNormalizeEt,
    varsayilanModulYetkileriOlustur
} = require('./yonetimYetkisi.js');
const AYAR_SNAPSHOT = Symbol('ayarSnapshot');

const connectionLimit = Math.min(50, Math.max(15, Number.parseInt(process.env.DB_CONNECTION_LIMIT || '25', 10) || 25));

const rawPool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit,
    queueLimit: 0,
    maxIdle: 10,
    idleTimeout: 30000,
    connectTimeout: 5000,
    supportBigNumbers: true,
    bigNumberStrings: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
});

let schemaReady = null;

function semaHazirliginiBaslat() {
    if (!schemaReady) {
        schemaReady = (async () => {
            const { ensureMariaDBRunning } = require('./core/DatabaseLauncher.js');
            await ensureMariaDBRunning().catch(err => console.warn('[AutoDB Uyarısı]', err.message));
            return await tabloKur();
        })().catch(error => {
            schemaReady = null;
            console.error('[Veritabanı] Şema hazırlanırken hata:', error);
            throw error;
        });
    }

    return schemaReady;
}

const pool = new Proxy(rawPool, {
    get(target, prop) {
        if (prop === 'query' || prop === 'execute') {
            return async (...args) => {
                await semaHazirliginiBaslat();
                return target[prop](...args);
            };
        }

        const value = target[prop];
        return typeof value === 'function' ? value.bind(target) : value;
    }
});

function jsonKopyala(veri) {
    if (veri === undefined) return undefined;
    return JSON.parse(JSON.stringify(veri));
}

function jsonEsit(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

function duzNesneMi(veri) {
    return veri !== null && typeof veri === 'object' && !Array.isArray(veri);
}

function ayarFarklariniBul(eskiVeri, yeniVeri, yol = [], farklar = []) {
    if (jsonEsit(eskiVeri, yeniVeri)) return farklar;

    if (duzNesneMi(eskiVeri) && duzNesneMi(yeniVeri)) {
        const anahtarlar = new Set([...Object.keys(eskiVeri), ...Object.keys(yeniVeri)]);
        for (const anahtar of anahtarlar) {
            if (!Object.prototype.hasOwnProperty.call(yeniVeri, anahtar)) {
                farklar.push({ yol: [...yol, anahtar], sil: true, eskiDeger: jsonKopyala(eskiVeri[anahtar]) });
            } else {
                ayarFarklariniBul(eskiVeri[anahtar], yeniVeri[anahtar], [...yol, anahtar], farklar);
            }
        }
        return farklar;
    }

    farklar.push({
        yol,
        sil: false,
        eskiDeger: jsonKopyala(eskiVeri),
        yeniDeger: jsonKopyala(yeniVeri)
    });
    return farklar;
}

function diziBaslangiciMi(dizi, baslangic) {
    return Array.isArray(dizi)
        && Array.isArray(baslangic)
        && dizi.length >= baslangic.length
        && baslangic.every((deger, index) => jsonEsit(dizi[index], deger));
}

function ayarFarkiniUygula(ayarlar, fark) {
    if (fark.yol.length === 0) return fark.sil ? {} : jsonKopyala(fark.yeniDeger);

    let hedef = ayarlar;
    for (let index = 0; index < fark.yol.length - 1; index++) {
        const anahtar = fark.yol[index];
        if (!duzNesneMi(hedef[anahtar])) hedef[anahtar] = {};
        hedef = hedef[anahtar];
    }

    const sonAnahtar = fark.yol[fark.yol.length - 1];
    if (fark.sil) {
        delete hedef[sonAnahtar];
        return ayarlar;
    }

    const guncelDeger = hedef[sonAnahtar];
    if (
        Array.isArray(fark.eskiDeger)
        && Array.isArray(fark.yeniDeger)
        && Array.isArray(guncelDeger)
        && diziBaslangiciMi(fark.yeniDeger, fark.eskiDeger)
        && diziBaslangiciMi(guncelDeger, fark.eskiDeger)
    ) {
        hedef[sonAnahtar] = [
            ...guncelDeger,
            ...jsonKopyala(fark.yeniDeger.slice(fark.eskiDeger.length))
        ];
    } else {
        hedef[sonAnahtar] = jsonKopyala(fark.yeniDeger);
    }

    return ayarlar;
}

function ayarSnapshotiniEkle(ayarlar) {
    Object.defineProperty(ayarlar, AYAR_SNAPSHOT, {
        value: jsonKopyala(ayarlar),
        enumerable: false,
        configurable: false,
        writable: false
    });
    return ayarlar;
}

async function tabloVarMi(tablo) {
    const [rows] = await rawPool.query(
        'SELECT COUNT(*) AS toplam FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
        [tablo]
    );
    return rows[0].toplam > 0;
}

async function kolonlariGetir(tablo) {
    const [rows] = await rawPool.query(
        'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
        [tablo]
    );
    return new Set(rows.map(row => row.COLUMN_NAME));
}

async function kolonEkle(tablo, kolon, tanim) {
    const kolonlar = await kolonlariGetir(tablo);
    if (!kolonlar.has(kolon)) {
        await rawPool.query(`ALTER TABLE \`${tablo}\` ADD COLUMN \`${kolon}\` ${tanim}`);
    }
}

async function indexEkle(tablo, indexAdi, sql) {
    const [rows] = await rawPool.query(
        'SELECT COUNT(*) AS toplam FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?',
        [tablo, indexAdi]
    );
    if (rows[0].toplam === 0) {
        try {
            await rawPool.query(sql);
        } catch (error) {
            console.error(`[Veritabanı] ${tablo}.${indexAdi} indeksi oluşturulamadı:`, error);
            throw error;
        }
    }
}

async function sunucuAyarlariniGocEt() {
    const [satirlar] = await rawPool.query('SELECT guild_id, veri FROM sunucu_ayarlari');
    let guncellenen = 0;
    for (const satir of satirlar) {
        try {
            const eskiAyarlar = ayarVerisiniCoz(satir.veri);
            const yeniAyarlar = ayarlariBirlestir(eskiAyarlar);
            if (jsonEsit(eskiAyarlar, yeniAyarlar)) continue;
            await rawPool.execute(
                'UPDATE sunucu_ayarlari SET veri = ? WHERE guild_id = ?',
                [JSON.stringify(yeniAyarlar), satir.guild_id]
            );
            guncellenen++;
        } catch (error) {
            console.error(`[Veritabanı] ${satir.guild_id} sunucu ayarı migrate edilemedi:`, error);
        }
    }
    if (guncellenen > 0) console.log(`[Veritabanı] ${guncellenen} sunucu ayarı yeni şemaya taşındı.`);
}

async function migrasyonuBirKezCalistir(migrasyonId, islem) {
    const [mevcut] = await rawPool.execute(
        'SELECT migrasyon_id FROM elysia_migrasyonlari WHERE migrasyon_id = ? LIMIT 1',
        [migrasyonId]
    );
    if (mevcut[0]) return false;
    await islem();
    await rawPool.execute(
        'INSERT IGNORE INTO elysia_migrasyonlari (migrasyon_id) VALUES (?)',
        [migrasyonId]
    );
    return true;
}

async function envanterTablosunuKur() {
    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS envanter_sistemi (
            id INT AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            esya_id VARCHAR(255) NOT NULL,
            motor_tipi VARCHAR(50) DEFAULT 'normal',
            isim VARCHAR(255) DEFAULT 'Bilinmeyen Eşya',
            ayarlar JSON NULL,
            miktar INT DEFAULT 1,
            tarih TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_envanter_esya (guild_id, user_id, esya_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
}

async function envanterKolasyonunuDogrula() {
    const [rows] = await rawPool.query(
        `SELECT TABLE_COLLATION
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'envanter_sistemi'
         LIMIT 1`
    );

    if (rows[0]?.TABLE_COLLATION !== 'utf8mb4_unicode_ci') {
        await rawPool.query(
            'ALTER TABLE envanter_sistemi CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
        );
    }
}

async function envanterTablosunuOnar() {
    const varMi = await tabloVarMi('envanter_sistemi');

    if (!varMi) {
        await envanterTablosunuKur();
        return;
    }

    const kolonlar = await kolonlariGetir('envanter_sistemi');
    const yeniFormattaMi = kolonlar.has('id') && kolonlar.has('esya_id') && kolonlar.has('miktar');

    if (yeniFormattaMi) {
        await kolonEkle('envanter_sistemi', 'motor_tipi', "VARCHAR(50) DEFAULT 'normal'");
        await kolonEkle('envanter_sistemi', 'isim', "VARCHAR(255) DEFAULT 'Bilinmeyen Eşya'");
        await kolonEkle('envanter_sistemi', 'ayarlar', 'JSON NULL');
        await kolonEkle('envanter_sistemi', 'tarih', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
        await indexEkle(
            'envanter_sistemi',
            'uniq_envanter_esya',
            'ALTER TABLE envanter_sistemi ADD UNIQUE KEY uniq_envanter_esya (guild_id, user_id, esya_id)'
        );
        await indexEkle(
            'envanter_sistemi',
            'idx_envanter_kullanici',
            'ALTER TABLE envanter_sistemi ADD INDEX idx_envanter_kullanici (guild_id, user_id)'
        );
        return;
    }

    const yedekTablo = `envanter_sistemi_eski_${Date.now()}`;
    await rawPool.query(`RENAME TABLE envanter_sistemi TO \`${yedekTablo}\``);
    await envanterTablosunuKur();

    const eskiKolonlar = await kolonlariGetir(yedekTablo);
    const esyaKolonu = eskiKolonlar.has('esya_id') ? 'esya_id' : (eskiKolonlar.has('item_id') ? 'item_id' : null);
    const miktarKolonu = eskiKolonlar.has('miktar') ? 'miktar' : (eskiKolonlar.has('adet') ? 'adet' : null);

    if (esyaKolonu && miktarKolonu && eskiKolonlar.has('guild_id') && eskiKolonlar.has('user_id')) {
        const motorExpr = eskiKolonlar.has('motor_tipi') ? 'motor_tipi' : "'normal'";
        const isimExpr = eskiKolonlar.has('isim') ? 'isim' : "'Bilinmeyen Eşya'";
        const ayarExpr = eskiKolonlar.has('ayarlar') ? 'ayarlar' : "'{}'";

        await rawPool.query(`
            INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
            SELECT guild_id, user_id, ${esyaKolonu}, ${motorExpr}, ${isimExpr}, ${ayarExpr}, ${miktarKolonu}
            FROM \`${yedekTablo}\`
            WHERE ${esyaKolonu} IS NOT NULL
            ON DUPLICATE KEY UPDATE miktar = envanter_sistemi.miktar + VALUES(miktar)
        `).catch(error => {
            console.error('[Veritabanı] Eski envanter verisi taşınamadı:', error.message);
        });
    }
}

async function marketTablosunuKur() {
    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS market_esyalari (
            guild_id VARCHAR(255) NOT NULL,
            esya_id VARCHAR(255) NOT NULL,
            isim VARCHAR(255) NOT NULL,
            aciklama TEXT,
            fiyat INT NOT NULL,
            motor_tipi VARCHAR(50) NOT NULL,
            ayarlar JSON,
            satista_mi BOOLEAN DEFAULT TRUE,
            PRIMARY KEY(guild_id, esya_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
}

async function marketTablosunuOnar() {
    const varMi = await tabloVarMi('market_esyalari');

    if (!varMi) {
        await marketTablosunuKur();
        return;
    }

    const kolonlar = await kolonlariGetir('market_esyalari');
    if (!kolonlar.has('guild_id') || !kolonlar.has('esya_id')) {
        const yedekTablo = `market_esyalari_eski_${Date.now()}`;
        await rawPool.query(`RENAME TABLE market_esyalari TO \`${yedekTablo}\``);
        await marketTablosunuKur();
        return;
    }

    await kolonEkle('market_esyalari', 'isim', "VARCHAR(255) DEFAULT 'Bilinmeyen Eşya'");
    await kolonEkle('market_esyalari', 'aciklama', 'TEXT NULL');
    await kolonEkle('market_esyalari', 'fiyat', 'INT DEFAULT 0');
    await kolonEkle('market_esyalari', 'motor_tipi', "VARCHAR(50) DEFAULT 'normal'");
    await kolonEkle('market_esyalari', 'ayarlar', 'JSON NULL');
    await kolonEkle('market_esyalari', 'satista_mi', 'BOOLEAN DEFAULT TRUE');
    await indexEkle(
        'market_esyalari',
        'PRIMARY',
        'ALTER TABLE market_esyalari ADD PRIMARY KEY (guild_id, esya_id)'
    );
}

async function tabloKur() {
    await require('./partnerSchema').kur(rawPool);
    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sunucu_ayarlari (
            guild_id VARCHAR(255) PRIMARY KEY,
            veri JSON,
            is_premium BOOLEAN NOT NULL DEFAULT FALSE,
            gunluk_min INT DEFAULT 50,
            gunluk_max INT DEFAULT 150
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('sunucu_ayarlari', 'is_premium', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await kolonEkle('sunucu_ayarlari', 'gunluk_min', 'INT DEFAULT 50');
    await kolonEkle('sunucu_ayarlari', 'gunluk_max', 'INT DEFAULT 150');

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS elysia_migrasyonlari (
            migrasyon_id VARCHAR(100) PRIMARY KEY,
            tamamlanma_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sunucu_yedekleri (
            yedek_id VARCHAR(100) PRIMARY KEY,
            guild_id VARCHAR(255),
            olusturan_id VARCHAR(255),
            tarih TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            veri JSON
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS seviye_sistemi (
            guild_id VARCHAR(255),
            user_id VARCHAR(255),
            xp INT DEFAULT 0,
            level INT DEFAULT 1,
            mesaj_sayisi INT DEFAULT 0,
            ses_suresi INT DEFAULT 0,
            PRIMARY KEY (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('seviye_sistemi', 'mesaj_sayisi', 'INT DEFAULT 0');
    await kolonEkle('seviye_sistemi', 'ses_suresi', 'INT DEFAULT 0');
    await kolonEkle('seviye_sistemi', 'chat_xp', 'INT DEFAULT 0');
    await kolonEkle('seviye_sistemi', 'chat_level', 'INT DEFAULT 1');
    await kolonEkle('seviye_sistemi', 'ses_xp', 'INT DEFAULT 0');
    await kolonEkle('seviye_sistemi', 'ses_level', 'INT DEFAULT 1');
    await indexEkle('seviye_sistemi', 'idx_seviye_siralama', 'ALTER TABLE seviye_sistemi ADD INDEX idx_seviye_siralama (guild_id, level DESC, xp DESC)');
    await indexEkle('seviye_sistemi', 'idx_seviye_mesaj', 'ALTER TABLE seviye_sistemi ADD INDEX idx_seviye_mesaj (guild_id, mesaj_sayisi DESC)');
    await indexEkle('seviye_sistemi', 'idx_seviye_ses', 'ALTER TABLE seviye_sistemi ADD INDEX idx_seviye_ses (guild_id, ses_suresi DESC)');
    await indexEkle('seviye_sistemi', 'idx_seviye_chat_lvl', 'ALTER TABLE seviye_sistemi ADD INDEX idx_seviye_chat_lvl (guild_id, chat_level DESC, chat_xp DESC)');
    await indexEkle('seviye_sistemi', 'idx_seviye_ses_lvl', 'ALTER TABLE seviye_sistemi ADD INDEX idx_seviye_ses_lvl (guild_id, ses_level DESC, ses_xp DESC)');

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS yetkili_haftalik_kota (
            guild_id VARCHAR(64) NOT NULL,
            user_id VARCHAR(64) NOT NULL,
            hafta_kodu VARCHAR(16) NOT NULL,
            mesaj_sayisi INT DEFAULT 0,
            ses_suresi INT DEFAULT 0,
            cozulen_ticket INT DEFAULT 0,
            puan_toplam INT DEFAULT 0,
            puan_adet INT DEFAULT 0,
            guncellenme_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (guild_id, user_id, hafta_kodu),
            INDEX idx_kota_hafta (guild_id, hafta_kodu)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS etkilesimli_menuler (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            mesaj_id VARCHAR(255) NULL,
            kanal_id VARCHAR(255) NOT NULL,
            min_seviye INT NOT NULL DEFAULT 0,
            secenekler JSON NOT NULL,
            INDEX idx_etkilesimli_menuler_guild (guild_id),
            UNIQUE KEY uniq_etkilesimli_menuler_mesaj (mesaj_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS cekilisler (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            mesaj_id VARCHAR(255) NULL,
            kanal_id VARCHAR(255) NOT NULL,
            guild_id VARCHAR(255) NOT NULL,
            baslatan_id VARCHAR(255) NOT NULL,
            baslatan_adi VARCHAR(255) NULL,
            baslatan_avatar_url VARCHAR(2048) NULL,
            baslik VARCHAR(256) NULL,
            odul_turu ENUM('para', 'rol', 'market', 'kasa', 'harici') NOT NULL,
            odul_adi VARCHAR(255) NULL,
            odul_miktari_veya_id VARCHAR(255) NOT NULL,
            odul_verisi JSON NULL,
            kazanan_sayisi INT UNSIGNED NOT NULL DEFAULT 1,
            sartlar JSON NOT NULL,
            bitis_zamani BIGINT UNSIGNED NOT NULL,
            durum ENUM('aktif', 'bitti', 'iptal') NOT NULL DEFAULT 'aktif',
            sonuc JSON NULL,
            olusturulma_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_cekilis_mesaj (mesaj_id),
            INDEX idx_cekilis_aktif_bitis (durum, bitis_zamani),
            INDEX idx_cekilis_guild (guild_id, id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('cekilisler', 'kanal_id', 'VARCHAR(255) NULL');
    await kolonEkle('cekilisler', 'sonuc', 'JSON NULL');
    await kolonEkle('cekilisler', 'baslatan_adi', 'VARCHAR(255) NULL');
    await kolonEkle('cekilisler', 'baslatan_avatar_url', 'VARCHAR(2048) NULL');
    await kolonEkle('cekilisler', 'baslik', 'VARCHAR(256) NULL');
    await kolonEkle('cekilisler', 'odul_adi', 'VARCHAR(255) NULL');
    await kolonEkle('cekilisler', 'odul_verisi', 'JSON NULL');
    await migrasyonuBirKezCalistir('2026-08-cekilis-profesyonel-odul-turleri', async () => {
        await rawPool.query(
            "ALTER TABLE cekilisler MODIFY COLUMN odul_turu ENUM('para', 'rol', 'market', 'kasa', 'harici') NOT NULL"
        );
    });
    await indexEkle(
        'cekilisler',
        'idx_cekilis_aktif_bitis',
        'ALTER TABLE cekilisler ADD INDEX idx_cekilis_aktif_bitis (durum, bitis_zamani)'
    );
    await indexEkle(
        'cekilisler',
        'idx_cekilis_guild',
        'ALTER TABLE cekilisler ADD INDEX idx_cekilis_guild (guild_id, id)'
    );

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS cekilis_katilimcilari (
            cekilis_id BIGINT UNSIGNED NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            katilim_zamani BIGINT UNSIGNED NOT NULL,
            mesaj_baslangic BIGINT UNSIGNED NOT NULL DEFAULT 0,
            ses_baslangic_saniye BIGINT UNSIGNED NOT NULL DEFAULT 0,
            katilim_verisi JSON NULL,
            kazandi BOOLEAN NOT NULL DEFAULT FALSE,
            odul_teslim_edildi BOOLEAN NOT NULL DEFAULT FALSE,
            iade_edildi BOOLEAN NOT NULL DEFAULT FALSE,
            PRIMARY KEY (cekilis_id, user_id),
            INDEX idx_cekilis_katilimci_user (user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('cekilis_katilimcilari', 'katilim_zamani', 'BIGINT UNSIGNED NOT NULL DEFAULT 0');
    await kolonEkle('cekilis_katilimcilari', 'mesaj_baslangic', 'BIGINT UNSIGNED NOT NULL DEFAULT 0');
    await kolonEkle('cekilis_katilimcilari', 'ses_baslangic_saniye', 'BIGINT UNSIGNED NOT NULL DEFAULT 0');
    await kolonEkle('cekilis_katilimcilari', 'katilim_verisi', 'JSON NULL');
    await kolonEkle('cekilis_katilimcilari', 'kazandi', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await kolonEkle('cekilis_katilimcilari', 'odul_teslim_edildi', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await kolonEkle('cekilis_katilimcilari', 'iade_edildi', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await indexEkle(
        'cekilis_katilimcilari',
        'idx_cekilis_katilimci_user',
        'ALTER TABLE cekilis_katilimcilari ADD INDEX idx_cekilis_katilimci_user (user_id)'
    );

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS yargi_islemleri (
            id VARCHAR(36) PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            islem_turu VARCHAR(20) NOT NULL,
            sebep VARCHAR(1000) NOT NULL,
            yetkili_id VARCHAR(255) NOT NULL,
            sure_metni VARCHAR(100) NULL,
            kanit_url VARCHAR(2048) NULL,
            gizli BOOLEAN NOT NULL DEFAULT FALSE,
            durum ENUM('bekliyor', 'uygulandi', 'tamamlandi', 'basarisiz') NOT NULL DEFAULT 'bekliyor',
            log_durumu ENUM('bekliyor', 'gonderiliyor', 'gonderildi', 'iletilemedi') NOT NULL DEFAULT 'bekliyor',
            hata TEXT NULL,
            olusturulma_tarihi TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            guncellenme_tarihi TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
            INDEX idx_yargi_yerel_eslestirme (guild_id, user_id, islem_turu, durum, olusturulma_tarihi),
            INDEX idx_yargi_kurtarma (durum, log_durumu, guncellenme_tarihi)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('yargi_islemleri', 'kanit_url', 'VARCHAR(2048) NULL');
    await kolonEkle('yargi_islemleri', 'gizli', 'BOOLEAN NOT NULL DEFAULT FALSE');
    try {
        await rawPool.query(`
            ALTER TABLE yargi_islemleri
            MODIFY COLUMN log_durumu ENUM('bekliyor', 'gonderiliyor', 'gonderildi', 'iletilemedi') NOT NULL DEFAULT 'bekliyor'
        `);
    } catch {}

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS cekilis_aktivite (
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            mesaj_sayisi BIGINT UNSIGNED NOT NULL DEFAULT 0,
            ses_saniyesi BIGINT UNSIGNED NOT NULL DEFAULT 0,
            ses_baslangic BIGINT UNSIGNED NULL,
            PRIMARY KEY (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS cekilis_mesaj_kayitlari (
            mesaj_id VARCHAR(255) PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            mesaj_zamani BIGINT UNSIGNED NOT NULL,
            INDEX idx_cekilis_mesaj_aralik (guild_id, user_id, mesaj_zamani),
            INDEX idx_cekilis_mesaj_zamani (mesaj_zamani)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS ekonomi_sistemi (
            guild_id VARCHAR(255),
            user_id VARCHAR(255),
            bakiye BIGINT DEFAULT 0,
            banka BIGINT DEFAULT 0,
            envanter_limiti INT DEFAULT 15,
            son_gunluk BIGINT DEFAULT 0,
            gunluk_seri INT NOT NULL DEFAULT 0,
            son_gunluk_alinma BIGINT NOT NULL DEFAULT 0,
            PRIMARY KEY (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('ekonomi_sistemi', 'banka', 'BIGINT DEFAULT 0');
    await kolonEkle('ekonomi_sistemi', 'envanter_limiti', 'INT DEFAULT 15');
    await kolonEkle('ekonomi_sistemi', 'son_gunluk', 'BIGINT DEFAULT 0');
    await kolonEkle('ekonomi_sistemi', 'gunluk_seri', 'INT NOT NULL DEFAULT 0');
    await kolonEkle('ekonomi_sistemi', 'son_gunluk_alinma', 'BIGINT NOT NULL DEFAULT 0');
    await kolonEkle('ekonomi_sistemi', 'son_soygun', 'BIGINT NOT NULL DEFAULT 0');
    await kolonEkle('ekonomi_sistemi', 'son_balik', 'BIGINT NOT NULL DEFAULT 0');
    await kolonEkle('ekonomi_sistemi', 'son_maden', 'BIGINT NOT NULL DEFAULT 0');
    await rawPool.query(`
        UPDATE ekonomi_sistemi
        SET son_gunluk_alinma = son_gunluk
        WHERE son_gunluk_alinma = 0 AND son_gunluk > 0
    `);
    await indexEkle('ekonomi_sistemi', 'idx_ekonomi_siralama', 'ALTER TABLE ekonomi_sistemi ADD INDEX idx_ekonomi_siralama (guild_id, bakiye DESC)');

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS aktif_oyunlar (
            oyun_id VARCHAR(64) PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            tur VARCHAR(50) NOT NULL,
            bahis BIGINT NOT NULL,
            durum JSON NULL,
            aktif BOOLEAN NOT NULL DEFAULT TRUE,
            olusturma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_aktif_oyunlar (aktif, guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await envanterTablosunuOnar();
    await envanterKolasyonunuDogrula();

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kullanici_asistan (
            user_id VARCHAR(255) PRIMARY KEY,
            ses_bildirim BOOLEAN DEFAULT 1,
            etiket_bildirim BOOLEAN DEFAULT 1,
            mesaj_silme_bildirim BOOLEAN DEFAULT 1,
            mesaj_duzenleme_bildirim BOOLEAN DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('kullanici_asistan', 'ses_bildirim', 'BOOLEAN DEFAULT 1');
    await kolonEkle('kullanici_asistan', 'etiket_bildirim', 'BOOLEAN DEFAULT 1');
    const asistanKolonlari = await kolonlariGetir('kullanici_asistan');
    if (!asistanKolonlari.has('mesaj_silme_bildirim')) {
        await kolonEkle('kullanici_asistan', 'mesaj_silme_bildirim', 'BOOLEAN DEFAULT 1');
        await rawPool.query('UPDATE kullanici_asistan SET mesaj_silme_bildirim = etiket_bildirim');
    }
    if (!asistanKolonlari.has('mesaj_duzenleme_bildirim')) {
        await kolonEkle('kullanici_asistan', 'mesaj_duzenleme_bildirim', 'BOOLEAN DEFAULT 1');
        await rawPool.query('UPDATE kullanici_asistan SET mesaj_duzenleme_bildirim = etiket_bildirim');
    }

    await migrasyonuBirKezCalistir('2026-08-legacy-gorsel-motoru-temizligi', async () => {
        await rawPool.query('DROP TABLE IF EXISTS kullanici_gorselleri');
    });
    await migrasyonuBirKezCalistir('2026-08-legacy-gorsel-json-temizligi', async () => {
        await sunucuAyarlariniGocEt();
    });
    await migrasyonuBirKezCalistir('2026-08-gorsel-embed-iptali', async () => {
        await sunucuAyarlariniGocEt();
    });
    await migrasyonuBirKezCalistir('2026-08-gorsel-gorunum-salterleri', async () => {
        await sunucuAyarlariniGocEt();
    });
    await migrasyonuBirKezCalistir('2026-08-json-gorsel-motoru-v1', async () => {
        await sunucuAyarlariniGocEt();
    });

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kullanici_embedler (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id VARCHAR(255),
            guild_id VARCHAR(255),
            embed_isim VARCHAR(255),
            embed_veri JSON,
            tarih TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await indexEkle(
        'kullanici_embedler',
        'uniq_kullanici_embed',
        'ALTER TABLE kullanici_embedler ADD UNIQUE KEY uniq_kullanici_embed (user_id, guild_id, embed_isim)'
    );


    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sans_kasalari (
            id INT AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            isim VARCHAR(255) NOT NULL,
            icerikler JSON
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kullanici_kripto (
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            sembol VARCHAR(10) NOT NULL,
            adet DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
            PRIMARY KEY (guild_id, user_id, sembol)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kullanici_evlilik (
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            partner_id VARCHAR(255) NOT NULL,
            evlilik_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            yuzuk VARCHAR(50) DEFAULT 'Elmas Yüzük',
            ortak_kasa BIGINT DEFAULT 0,
            sevgi_puani INT DEFAULT 100,
            son_sarilma TIMESTAMP NULL DEFAULT NULL,
            PRIMARY KEY (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('kullanici_evlilik', 'ortak_kasa', 'BIGINT DEFAULT 0');
    await kolonEkle('kullanici_evlilik', 'sevgi_puani', 'INT DEFAULT 100');
    await kolonEkle('kullanici_evlilik', 'son_sarilma', 'TIMESTAMP NULL DEFAULT NULL');

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sunucu_davetler (
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            toplam INT DEFAULT 0,
            ayrilan INT DEFAULT 0,
            sahte INT DEFAULT 0,
            duzenli INT DEFAULT 0,
            PRIMARY KEY (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS uye_davet_kayit (
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            davet_eden_id VARCHAR(255) DEFAULT NULL,
            davet_kodu VARCHAR(50) DEFAULT NULL,
            katilma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS gecici_ses_kanallari (
            guild_id VARCHAR(255) NOT NULL,
            channel_id VARCHAR(255) NOT NULL PRIMARY KEY,
            sahip_id VARCHAR(255) NOT NULL,
            olusturma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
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
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kullanici_profil (
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            biyografi VARCHAR(250) DEFAULT NULL,
            dogum_gunu VARCHAR(20) DEFAULT NULL,
            PRIMARY KEY (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await marketTablosunuOnar();

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sureli_roller (
            id INT AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            role_id VARCHAR(255) NOT NULL,
            bitis_zamani BIGINT NOT NULL,
            kaynak_esya_id VARCHAR(255) DEFAULT NULL,
            aktif BOOLEAN DEFAULT 1,
            tarih TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_sureli_roller_bitis (aktif, bitis_zamani)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS karantina_kayitlari (
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            jail_role_id VARCHAR(255) NOT NULL,
            onceki_roller JSON NOT NULL,
            baslatan_id VARCHAR(255) DEFAULT NULL,
            kaldiran_id VARCHAR(255) DEFAULT NULL,
            sebep VARCHAR(512) DEFAULT NULL,
            aktif BOOLEAN NOT NULL DEFAULT TRUE,
            baslangic_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            bitis_tarihi TIMESTAMP NULL DEFAULT NULL,
            PRIMARY KEY (guild_id, user_id),
            INDEX idx_karantina_aktif (guild_id, aktif)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('karantina_kayitlari', 'kaldiran_id', 'VARCHAR(255) DEFAULT NULL');

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS ticket_sayaclari (
            guild_id VARCHAR(255) NOT NULL,
            son_ticket_no BIGINT UNSIGNED NOT NULL DEFAULT 0,
            guncellenme_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (guild_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS ticket_kayitlari (
            guild_id VARCHAR(255) NOT NULL,
            ticket_no BIGINT UNSIGNED NOT NULL,
            kanal_id VARCHAR(255) NULL,
            sahip_id VARCHAR(255) NOT NULL,
            durum VARCHAR(20) NOT NULL DEFAULT 'olusturuluyor',
            konu_kodu VARCHAR(100) NULL,
            ayar_snapshot JSON NULL,
            olusturma_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            guncellenme_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            kapanma_tarihi TIMESTAMP NULL DEFAULT NULL,
            PRIMARY KEY (guild_id, ticket_no),
            UNIQUE KEY uniq_ticket_kanal (kanal_id),
            INDEX idx_ticket_sahip_durum (guild_id, sahip_id, durum)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('ticket_kayitlari', 'ayar_snapshot', 'JSON NULL');
    await kolonEkle(
        'ticket_kayitlari',
        'guncellenme_tarihi',
        'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
    );

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kullanici_sicil (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            ceza_turu VARCHAR(50) NOT NULL,
            yetkili_id VARCHAR(255) NOT NULL,
            sebep TEXT NULL,
            tarih TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_sicil_guild_user (guild_id, user_id),
            INDEX idx_sicil_tarih (tarih)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kullanici_isimler (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            eski_isim VARCHAR(255) NOT NULL,
            degistiren_id VARCHAR(255) NOT NULL,
            islem_turu VARCHAR(50) DEFAULT 'kayit',
            tarih TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_isimler_guild_user (guild_id, user_id),
            INDEX idx_isimler_tarih (tarih)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS kayit_istatistik (
            guild_id VARCHAR(255) NOT NULL,
            yetkili_id VARCHAR(255) NOT NULL,
            erkek_sayisi INT UNSIGNED NOT NULL DEFAULT 0,
            kadin_sayisi INT UNSIGNED NOT NULL DEFAULT 0,
            toplam INT UNSIGNED NOT NULL DEFAULT 0,
            son_kayit_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (guild_id, yetkili_id),
            INDEX idx_kayit_toplam (guild_id, toplam)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sunucu_yedekler (
            yedek_kodu VARCHAR(64) NOT NULL PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            olusturan_id VARCHAR(255) NOT NULL,
            baslik VARCHAR(255) NOT NULL,
            veri MEDIUMTEXT NOT NULL,
            olusturma_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_yedek_guild (guild_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS otomatik_yanitlar (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            tetikleyici VARCHAR(255) NOT NULL,
            yanit TEXT NOT NULL,
            ekleyen_id VARCHAR(255) NOT NULL,
            tam_eslesme BOOLEAN NOT NULL DEFAULT FALSE,
            eklenme_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_guild_tetikleyici (guild_id, tetikleyici)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS hatirlaticilar (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            kanal_id VARCHAR(255) NOT NULL,
            mesaj TEXT NOT NULL,
            hedef_zaman BIGINT NOT NULL,
            tamamlandi BOOLEAN NOT NULL DEFAULT FALSE,
            olusturma_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_hatirlat_zaman (tamamlandi, hedef_zaman)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sunucu_whitelist (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(255) NOT NULL,
            hedef_id VARCHAR(255) NOT NULL,
            hedef_tipi ENUM('user', 'role') NOT NULL DEFAULT 'user',
            yetki_turu ENUM('full', 'cooldown', 'guvenlik') NOT NULL,
            ekleyen_id VARCHAR(255) NOT NULL,
            eklenme_tarihi TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_guild_hedef_tur (guild_id, hedef_id, yetki_turu),
            INDEX idx_wl_guild (guild_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Dyno / Carl-bot / ProBot Kurumsal Altyapı Tabloları
    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS sabitlenen_mesajlar (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(64) NOT NULL,
            kanal_id VARCHAR(64) NOT NULL,
            son_mesaj_id VARCHAR(64) NULL,
            icerik TEXT NOT NULL,
            aktif BOOLEAN NOT NULL DEFAULT 1,
            olusturma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_sabitlenen_guild (guild_id),
            UNIQUE KEY uniq_sabitlenen_kanal (kanal_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS ozel_komutlar (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(64) NOT NULL,
            komut_adi VARCHAR(64) NOT NULL,
            yanit_tipi VARCHAR(16) NOT NULL DEFAULT 'metin',
            yanit_icerik TEXT NOT NULL,
            aciklama VARCHAR(255) NULL,
            olusturan_id VARCHAR(64) NULL,
            kullanim_sayisi INT NOT NULL DEFAULT 0,
            olusturma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_ozel_komut_guild (guild_id),
            UNIQUE KEY uniq_ozel_komut (guild_id, komut_adi)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('ozel_komutlar', 'medya_url', 'TEXT NULL');
    await kolonEkle('ozel_komutlar', 'izinli_idler', 'TEXT NULL');
    await kolonEkle('ozel_komutlar', 'cooldown', 'INT NOT NULL DEFAULT 0');
    await kolonEkle('ozel_komutlar', 'spoiler', 'TINYINT(1) NOT NULL DEFAULT 0');

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS seviye_rol_odulleri (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(64) NOT NULL,
            seviye INT NOT NULL,
            rol_id VARCHAR(64) NOT NULL,
            olusturma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_seviye_rol_guild (guild_id),
            UNIQUE KEY uniq_seviye_rol (guild_id, seviye, rol_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await kolonEkle('seviye_rol_odulleri', 'gereken_xp', 'INT NOT NULL DEFAULT 0');
    await kolonEkle('seviye_rol_odulleri', 'tur', 'VARCHAR(32) NOT NULL DEFAULT "chat"');
    try {
        await rawPool.query('ALTER TABLE seviye_rol_odulleri DROP INDEX uniq_seviye_rol');
    } catch {}
    try {
        await rawPool.query('ALTER TABLE seviye_rol_odulleri ADD UNIQUE KEY uniq_seviye_tur_rol (guild_id, seviye, tur, rol_id)');
    } catch {}

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS buton_rolleri (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(64) NOT NULL,
            kanal_id VARCHAR(64) NOT NULL,
            mesaj_id VARCHAR(64) NULL,
            baslik VARCHAR(255) NOT NULL,
            aciklama TEXT NOT NULL,
            renk VARCHAR(16) NOT NULL DEFAULT '#8b5cf6',
            roller JSON NOT NULL,
            olusturma_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_buton_rol_guild (guild_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS itiraf_engelliler (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(64) NOT NULL,
            user_id VARCHAR(64) NOT NULL,
            user_tag VARCHAR(100) NULL,
            sebep VARCHAR(255) DEFAULT 'Kurallara aykırı itiraf gönderimi',
            yetkili_id VARCHAR(64) NULL,
            yetkili_tag VARCHAR(100) NULL,
            tarih BIGINT NOT NULL,
            INDEX idx_itiraf_engelli_guild (guild_id),
            UNIQUE KEY uniq_itiraf_engelli (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
        CREATE TABLE IF NOT EXISTS afk_kullanicilar (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id VARCHAR(64) NOT NULL,
            user_id VARCHAR(64) NOT NULL,
            sebep VARCHAR(255) DEFAULT 'Şu an AFK',
            tarih BIGINT NOT NULL,
            INDEX idx_afk_guild (guild_id),
            UNIQUE KEY uniq_afk_guild_user (guild_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await rawPool.query(`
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

    await migrasyonuBirKezCalistir('2026-08-sicil-ve-granuler-log', sunucuAyarlariniGocEt);

    console.log('[Veritabanı] MySQL şeması hazır.');
}

function sicilKaydiniNormalizeEt(kayit) {
    const hamGecmis = Array.isArray(kayit)
        ? kayit
        : (kayit && typeof kayit === 'object' && Array.isArray(kayit.gecmis) ? kayit.gecmis : []);
    const gecmis = hamGecmis
        .filter(gecmisKaydi => gecmisKaydi && typeof gecmisKaydi === 'object')
        .map(gecmisKaydi => {
            const tarihAdayi = gecmisKaydi.tarih
                || (Number.isFinite(Number(gecmisKaydi.zaman))
                    ? new Date(Number(gecmisKaydi.zaman)).toISOString()
                    : null);
            const tarih = tarihAdayi && !Number.isNaN(new Date(tarihAdayi).getTime())
                ? new Date(tarihAdayi).toISOString()
                : new Date(0).toISOString();
            return {
                tarih,
                'işlem_türü': String(
                    gecmisKaydi['işlem_türü']
                    || gecmisKaydi.islem_turu
                    || gecmisKaydi.ceza
                    || gecmisKaydi.tur
                    || 'Uyarı'
                ).slice(0, 100),
                sebep: String(
                    gecmisKaydi.sebep
                    || gecmisKaydi.detay
                    || gecmisKaydi.kaynak
                    || 'Eski sicil kaydı'
                ).slice(0, 1000),
                yetkili_id: String(gecmisKaydi.yetkili_id || 'bilinmiyor').slice(0, 32)
            };
        });

    return { gecmis };
}

function siciliNormalizeEt(sicil) {
    if (!sicil || typeof sicil !== 'object' || Array.isArray(sicil)) return {};
    return Object.fromEntries(
        Object.entries(sicil)
            .map(([kullaniciId, kayit]) => [kullaniciId, sicilKaydiniNormalizeEt(kayit)])
    );
}

const KORUMA_KATEGORILERI = Object.freeze(['spam', 'flood', 'kufur', 'reklam', 'caps_lock', 'bot']);

function kanalIdDizisiniNormalizeEt(deger) {
    if (!Array.isArray(deger)) return [];
    return [...new Set(deger.map(String).filter(id => /^\d{16,22}$/.test(id)))].slice(0, 25);
}

function korumalariNormalizeEt(gelen) {
    const kaynak = duzNesneMi(gelen.korumalar) ? gelen.korumalar : {};
    const df = duzNesneMi(gelen.derin_filtre) ? gelen.derin_filtre : {};
    const eskiDurumlar = {
        spam: typeof df.spam === 'boolean' ? df.spam : false,
        flood: typeof df.flood === 'boolean' ? df.flood : (typeof df.spam === 'boolean' ? df.spam : false),
        kufur: typeof df.kufur === 'boolean' ? df.kufur : gelen.kufurKorumasi === true,
        reklam: typeof df.reklam === 'boolean' ? df.reklam : (gelen.reklamKorumasi === true || gelen.urlKorumasi === true),
        caps_lock: typeof df.caps === 'boolean' ? df.caps : (typeof df.caps_lock === 'boolean' ? df.caps_lock : false),
        bot: false
    };

    return Object.fromEntries(KORUMA_KATEGORILERI.map(kategori => {
        const ayar = duzNesneMi(kaynak[kategori]) ? kaynak[kategori] : {};
        return [kategori, {
            aktif: typeof ayar.aktif === 'boolean' ? ayar.aktif : eskiDurumlar[kategori],
            muaf: kanalIdDizisiniNormalizeEt(ayar.muaf)
        }];
    }));
}

function logKanallariniNormalizeEt(gelen) {
    const yeni = duzNesneMi(gelen.log_kanallari) ? gelen.log_kanallari : {};
    const eski = duzNesneMi(gelen.logSistemi?.kanallar) ? gelen.logSistemi.kanallar : {};
    const eskiDegeriGetir = (anahtar, yedek) => Object.prototype.hasOwnProperty.call(gelen, anahtar)
        ? (typeof gelen[anahtar] === 'string' && gelen[anahtar] ? gelen[anahtar] : null)
        : (typeof yedek === 'string' && yedek ? yedek : null);
    const mesaj = eskiDegeriGetir('log_mesaj', eski.mesaj);
    const ses = eskiDegeriGetir('log_ses', eski.ses);
    const moderasyon = eskiDegeriGetir('log_moderasyon', eski.sunucu || eski.uye);
    const girisCikis = eskiDegeriGetir('log_giriscikis', eski.girisCikis);
    const ekonomi = eskiDegeriGetir('log_ekonomi', eski.ekonomi);
    const kanalOku = (kategori, tur, yedek) => {
        const kategoriVerisi = duzNesneMi(yeni[kategori]) ? yeni[kategori] : {};
        if (Object.prototype.hasOwnProperty.call(kategoriVerisi, tur)) {
            return typeof kategoriVerisi[tur] === 'string' && kategoriVerisi[tur] ? kategoriVerisi[tur] : null;
        }
        return yedek || null;
    };

    const guvenlikKanal = kanalOku('moderasyon', 'guvenlik', null)
        || kanalOku('moderasyon', 'koruma', null)
        || (typeof gelen.guvenlik_log_kanal === 'string' && gelen.guvenlik_log_kanal ? gelen.guvenlik_log_kanal : null);

    const rolLogYedek = (duzNesneMi(yeni.rol) && typeof yeni.rol.olusturma === 'string' && yeni.rol.olusturma)
        ? yeni.rol.olusturma
        : (moderasyon || eski.sunucu);

    const kanalLogYedek = (duzNesneMi(yeni.kanal) && typeof yeni.kanal.olusturma === 'string' && yeni.kanal.olusturma)
        ? yeni.kanal.olusturma
        : (moderasyon || eski.sunucu);

    const rolOlusturSil = kanalOku('sunucu', 'rol_olustur_sil', rolLogYedek);
    const kanalOlusturSil = kanalOku('sunucu', 'kanal_olustur_sil', kanalLogYedek);

    return {
        moderasyon: {
            ban: kanalOku('moderasyon', 'ban', moderasyon),
            kick: kanalOku('moderasyon', 'kick', moderasyon),
            mute: kanalOku('moderasyon', 'mute', moderasyon),
            jail: kanalOku('moderasyon', 'jail', moderasyon),
            kamusal_duyuru: kanalOku('moderasyon', 'kamusal_duyuru', null),
            guvenlik: guvenlikKanal,
            koruma: kanalOku('moderasyon', 'koruma', guvenlikKanal)
        },
        uye: {
            giris_cikis: kanalOku('uye', 'giris_cikis', girisCikis),
            rol_guncelleme: kanalOku('uye', 'rol_guncelleme', rolOlusturSil || moderasyon || eski.uye),
            isim_guncelleme: kanalOku('uye', 'isim_guncelleme', moderasyon || eski.uye)
        },
        mesaj: {
            silinen: kanalOku('mesaj', 'silinen', mesaj),
            duzenlenen: kanalOku('mesaj', 'duzenlenen', kanalOku('mesaj', 'silinen', mesaj)),
            toplu_silinen: kanalOku('mesaj', 'toplu_silinen', kanalOku('mesaj', 'silinen', mesaj))
        },
        ses: {
            giris_cikis: kanalOku('ses', 'giris_cikis', ses),
            tasinma_atilma: kanalOku('ses', 'tasinma_atilma', kanalOku('ses', 'giris_cikis', ses)),
            kamera_yayin: kanalOku('ses', 'kamera_yayin', kanalOku('ses', 'giris_cikis', ses))
        },
        sunucu: {
            rol_olustur_sil: rolOlusturSil,
            kanal_olustur_sil: kanalOlusturSil,
            emoji_olaylari: kanalOku('sunucu', 'emoji_olustur_sil', null) || kanalOku('sunucu', 'emoji_olaylari', rolOlusturSil || moderasyon || eski.sunucu)
        },
        rol: {
            olusturma: rolOlusturSil
        },
        kanal: {
            olusturma: kanalOlusturSil
        },
        ekonomi: {
            islemler: kanalOku('ekonomi', 'islemler', ekonomi)
        }
    };
}

function gorselJsonlariniNormalizeEt(deger) {
    const kaynak = duzNesneMi(deger) ? deger : {};
    const jsonuOku = kategori => {
        const girdi = kaynak[kategori];
        if (typeof girdi !== 'string' || !girdi.trim() || girdi.length > 4000) return null;
        try {
            const islemler = JSON.parse(girdi);
            const izinliIslemler = new Set(['arkaplan', 'metin', 'avatar', 'xp_bari']);
            if (!Array.isArray(islemler) || islemler.length === 0 || islemler.length > 50) return null;
            if (islemler.some(islem => !duzNesneMi(islem) || !izinliIslemler.has(islem.islem))) return null;
            return JSON.stringify(islemler);
        } catch {
            return null;
        }
    };
    return {
        rank: jsonuOku('rank'),
        hosgeldin: jsonuOku('hosgeldin'),
        // Passive historical data: no runtime consumer/editor, retain the original value.
        seviye_atlama: kaynak.seviye_atlama ?? null
    };
}

function gorselGorunumleriniNormalizeEt(deger) {
    const kaynak = duzNesneMi(deger) ? deger : {};
    const gorunumuOku = kategori => kaynak[kategori] === 'gorsel' ? 'gorsel' : 'embed';
    return {
        hosgeldin: gorunumuOku('hosgeldin'),
        seviye_atlama: gorunumuOku('seviye_atlama')
    };
}

function varsayilanAyarlarOlustur() {
    const varsayilanYasiklilar = [
        // 1. Temel Küfürler ve Kısaltmalar
        'amk', 'aq', 'amq', 'mk', 'mq', 'awk', 'oç', 'oc', 'oe', 'piç', 'pic', 'piçkurusu', 'pickurusu',
        'orospu', 'oruspu', 'orspu', 'orospucocugu', 'orospuçocuğu', 'sik', 'sikik', 'sikerim', 'sikeyim',
        'sikiş', 'sikis', 'siktir', 'sktr', 's2k', 's2m', 's2kerim', 'yarrak', 'yarak', 'yarram', 'yarağım',
        'yaragim', 'yarragim', 'amina', 'amına', 'aminakoyim', 'amınakoyayım', 'aminakoyayim', 'amcık', 'amcik', 'amck',
        // 2. Ailevi, Ahlaki ve Ağır Hakaretler
        'ananı', 'anani', 'ananızı', 'ananin', 'anasını', 'anasini', 'babanı', 'bacını', 'bacini',
        'sülaleni', 'sulaleni', 'ecdadını', 'ecdadini', 'soyunu', 'zürriyetini',
        'göt', 'got', 'götveren', 'gotveren', 'götlek', 'gotlek', 'götoş', 'gavat', 'kavat',
        'pezevenk', 'pzvnk', 'kahpe', 'kaltak', 'kaşar', 'kasar', 'fahişe', 'fahise',
        'puşt', 'pust', 'ibne', 'ipne', 'topitoş', 'döl', 'taşak', 'tasak', 'taşşak', 'tassak',
        'yavşak', 'yavsak', 'ywsk', 'şerefsiz', 'serefsiz', 'haysiyetsiz', 'namussuz',
        'kanıbozuk', 'kanibozuk', 'soysuz', 'itoğluit', 'itogluit', 'koduğum', 'kodumun',
        'sokuk', 'sokarım', 'sokayım', 'sg', 'bsg',
        // 3. Aşağılama ve Saldırgan Argo
        'aptal', 'salak', 'gerizekalı', 'gerizekali', 'grzk', 'embesil', 'beyinsiz',
        'angut', 'dallama', 'dangalak', 'zübük', 'lavuk',
        // 4. Global / İngilizce Ağır Küfürler
        'fuck', 'fucker', 'motherfucker', 'bitch', 'asshole', 'dickhead', 'pussy',
        'cunt', 'whore', 'slut', 'bastard', 'retard', 'faggot', 'nigger', 'nigga', 'stfu', 'gtfo',
        // 5. Noktalı, Tireli, Boşluklu ve Leetspeak Regex Kalıpları
        '/a[._\\-\\s]*m[._\\-\\s]*[kq]/',
        '/a[._\\-\\s]*q/',
        '/o[._\\-\\s]*[çc]/',
        '/s[._\\-\\s]*[i1!ı][._\\-\\s]*k/',
        '/p[._\\-\\s]*[i1!ı][._\\-\\s]*[çc]/',
        '/o[._\\-\\s]*r[._\\-\\s]*[o0][._\\-\\s]*s[._\\-\\s]*p[._\\-\\s]*u/',
        '/y[._\\-\\s]*a[._\\-\\s]*r+[._\\-\\s]*a[._\\-\\s]*k/',
        '/a[._\\-\\s]*m[._\\-\\s]*c[._\\-\\s]*[ıi1!][._\\-\\s]*k/',
        '/s[._\\-\\s]*[i1!ı][._\\-\\s]*k[._\\-\\s]*t[._\\-\\s]*[i1!ı][._\\-\\s]*r/',
        '/g[._\\-\\s]*[öo0][._\\-\\s]*t[._\\-\\s]*v[._\\-\\s]*e[._\\-\\s]*r[._\\-\\s]*e[._\\-\\s]*n/',
        '/p[._\\-\\s]*e[._\\-\\s]*z[._\\-\\s]*e[._\\-\\s]*v[._\\-\\s]*e[._\\-\\s]*n[._\\-\\s]*k/',
        '/y[._\\-\\s]*a[._\\-\\s]*v[._\\-\\s]*[şs5][._\\-\\s]*a[._\\-\\s]*k/',
        '/k[._\\-\\s]*a[._\\-\\s]*h[._\\-\\s]*p[._\\-\\s]*e/',
        '/a[._\\-\\s]*n[._\\-\\s]*a[._\\-\\s]*n[._\\-\\s]*[ıi1!]/',
        '/b[._\\-\\s]*a[._\\-\\s]*c[._\\-\\s]*[ıi1!][._\\-\\s]*n[._\\-\\s]*[ıi1!]/',
        '/[şs5][._\\-\\s]*e[._\\-\\s]*r[._\\-\\s]*e[._\\-\\s]*f[._\\-\\s]*s[._\\-\\s]*[i1!ı][._\\-\\s]*z/',
        '/f[._\\-\\s]*u[._\\-\\s]*c[._\\-\\s]*k/',
        '/b[._\\-\\s]*[i1!][._\\-\\s]*t[._\\-\\s]*c[._\\-\\s]*h/'
    ];

    return {
        eulaOnay: true,
        cekilis_kanali: null,
        cekilis_sayaci: 0,
        modulYetkileri: varsayilanModulYetkileriOlustur(),
        korumalar: korumalariNormalizeEt({}),
        yasakliKelimeler: varsayilanYasiklilar,
        ticket: { kategoriler: [], yapayZekaAktif: false, sadeceYetkiliKapatabilir: false },
        ticket_kategori_acik: null,
        ticket_kategori_kapali: null,
        partner: partnerAyarlariniNormallestir(),
        ekonomi: { aktif: true, gunlukMin: 50, gunlukMax: 150 },
        seviye: {
            aktif: false,
            logKanalId: null,
            eskiRoluAl: true,
            oduller: [],
            zorluk: 2,
            zorluk_carpani: 1.0,
            mesaj: VARSAYILAN_SEVIYE_MESAJI,
            // Chat XP Sınırları & Limitleri
            chatMinXp: 15,
            chatMaxXp: 25,
            chatCooldown: 60,
            chatGunlukLimit: 0, // 0 = limitsiz
            // Sesli Sohbet XP Sınırları & Limitleri
            sesDakikaXp: 15,
            sesDakikaPara: 10,
            sesMaxOturumXp: 1000,
            sesDeafXp: false,
            sesYalnizXp: false
        },
        dmBildirimleri: { mesajSilme: true, mesajDuzenleme: true, sesSuresi: true },
        sayiSayma: { aktif: false, kanalId: null, odulMiktari: 1000, gecerliSayi: 0, sonYazan: null },
        log_kanallari: logKanallariniNormalizeEt({}),
        sicil: {},
        harici_sicil_senkron: false,
        affetYetkiliRol: null,
        hosgeldin: hosgeldinAyarlariniNormallestir({}),
        tag: tagAyarlariniNormallestir({}),
        gorsel_json: gorselJsonlariniNormalizeEt({}),
        gorsel_gorunumleri: gorselGorunumleriniNormalizeEt({}),
        sohbet_etkinlik_durum: false,
        sohbet_etkinlik_kanal: null,
        sohbet_etkinlik_sure: 15,
        sohbet_etkinlik_odul: 250,
        dogrulamaKanalId: null,
        dogrulamaLogKanalId: null,
        dogrulamaHoneypotCezasi: 'karantina',
        karantinaRolId: null,
        antiNuke: {
            aktif: false,
            limit: 3,
            pencereMs: 10000,
            izinliKullanicilar: []
        },
        yetkili_basvuru: {
            aktif: true,
            logKanalId: null,
            kategoriId: null,
            yetkiliRolId: null
        }
    };
}

function derinAyarBirlestir(hedef, kaynak) {
    if (!duzNesneMi(hedef) || !duzNesneMi(kaynak)) return kaynak;
    for (const [anahtar, deger] of Object.entries(kaynak)) {
        if (deger === undefined) {
            delete hedef[anahtar];
        } else if (duzNesneMi(deger) && duzNesneMi(hedef[anahtar])) {
            derinAyarBirlestir(hedef[anahtar], deger);
        } else {
            hedef[anahtar] = jsonKopyala(deger);
        }
    }
    return hedef;
}

function ayarlariBirlestir(veri) {
    const varsayilan = varsayilanAyarlarOlustur();
    const gelen = veri && typeof veri === 'object' ? veri : {};
    const etkinlikSuresi = Number.parseInt(gelen.sohbet_etkinlik_sure, 10);
    const etkinlikOdulu = Number.parseInt(gelen.sohbet_etkinlik_odul, 10);
    const eskiKisaListeMi = Array.isArray(gelen.yasakliKelimeler) &&
        gelen.yasakliKelimeler.length <= 20 &&
        gelen.yasakliKelimeler[0] === 'amk';
    const yasakliKelimeler = Array.isArray(gelen.yasakliKelimeler) && gelen.yasakliKelimeler.length > 0
        ? (eskiKisaListeMi
            ? [...new Set([...gelen.yasakliKelimeler, ...varsayilan.yasakliKelimeler])]
            : gelen.yasakliKelimeler)
        : varsayilan.yasakliKelimeler;
    const gorselJson = gorselJsonlariniNormalizeEt(gelen.gorsel_json);

    const normalizeKorumalar = korumalariNormalizeEt(gelen);
    const mevcutDf = duzNesneMi(gelen.derin_filtre) ? gelen.derin_filtre : {};
    const senkronDerinFiltre = {
        ...mevcutDf,
        kufur: typeof mevcutDf.kufur === 'boolean' ? mevcutDf.kufur : normalizeKorumalar.kufur.aktif,
        reklam: typeof mevcutDf.reklam === 'boolean' ? mevcutDf.reklam : normalizeKorumalar.reklam.aktif,
        caps: typeof mevcutDf.caps === 'boolean' ? mevcutDf.caps : normalizeKorumalar.caps_lock.aktif,
        spam: typeof mevcutDf.spam === 'boolean' ? mevcutDf.spam : normalizeKorumalar.spam.aktif,
        aktif: typeof mevcutDf.aktif === 'boolean'
            ? mevcutDf.aktif
            : Boolean(normalizeKorumalar.kufur.aktif || normalizeKorumalar.reklam.aktif || normalizeKorumalar.caps_lock.aktif || normalizeKorumalar.spam.aktif)
    };

    const normalizeSeviyeAktif = typeof gelen.seviye?.aktif === 'boolean'
        ? gelen.seviye.aktif
        : (typeof gelen.seviye_sistemi?.aktif === 'boolean' ? gelen.seviye_sistemi.aktif : varsayilan.seviye.aktif);
    const normalizeSeviyeLog = gelen.seviye?.logKanalId || gelen.seviye_log_kanal || varsayilan.seviye.logKanalId;

    const normalizeTagSrc = duzNesneMi(gelen.tag) ? { ...gelen.tag } : {};
    if (gelen.tag_rol_id !== undefined && !normalizeTagSrc.rolId) normalizeTagSrc.rolId = gelen.tag_rol_id || null;
    if (gelen.tag_sembol !== undefined && !normalizeTagSrc.sembol) normalizeTagSrc.sembol = gelen.tag_sembol || '';
    if (gelen.tag_log_kanal_id !== undefined && !normalizeTagSrc.logKanalId) normalizeTagSrc.logKanalId = gelen.tag_log_kanal_id || null;
    if (normalizeTagSrc.rolId && normalizeTagSrc.aktif === undefined) normalizeTagSrc.aktif = true;
    const normalizeTag = tagAyarlariniNormallestir(normalizeTagSrc);

    const mevcutKayit = duzNesneMi(gelen.kayit_sistemi) ? gelen.kayit_sistemi : {};
    const kayitYetkiliRol = gelen.kayit_yetkili_rol ?? mevcutKayit.yetkiliRolId ?? null;
    const kayitsizRol = gelen.kayitsiz_rol ?? mevcutKayit.kayitsizRolId ?? null;
    const kayitErkekRol = gelen.kayit_erkek_rol ?? mevcutKayit.erkekRolId ?? null;
    const kayitKizRol = gelen.kayit_kiz_rol ?? mevcutKayit.kadinRolId ?? null;
    const senkronKayitSistemi = {
        ...mevcutKayit,
        aktif: typeof mevcutKayit.aktif === 'boolean'
            ? mevcutKayit.aktif
            : Boolean(kayitYetkiliRol || kayitsizRol || kayitErkekRol || kayitKizRol),
        yetkiliRolId: kayitYetkiliRol,
        kayitsizRolId: kayitsizRol,
        erkekRolId: kayitErkekRol,
        kadinRolId: kayitKizRol,
        tag: gelen.tag_sembol ?? mevcutKayit.tag ?? normalizeTag.sembol ?? null
    };

    const normalizeHosgeldin = hosgeldinAyarlariniNormallestir(gelen);
    if (kayitsizRol && (!Array.isArray(normalizeHosgeldin.uyeRolIds) || normalizeHosgeldin.uyeRolIds.length === 0)) {
        normalizeHosgeldin.uyeRolIds = [String(kayitsizRol)];
    }

    const mevcutSayac = duzNesneMi(gelen.sayac) ? gelen.sayac : {};
    const sayacKanal = gelen.sayac_kanal_id ?? mevcutSayac.toplamKanalId ?? null;
    const sayacHedef = Number(gelen.sayac_hedef ?? mevcutSayac.hedef ?? 0) || 0;
    const senkronSayac = (sayacKanal || sayacHedef || mevcutSayac.aktif) ? {
        ...mevcutSayac,
        aktif: mevcutSayac.aktif !== undefined ? Boolean(mevcutSayac.aktif) : Boolean(sayacKanal || sayacHedef),
        toplamKanalId: sayacKanal,
        hedef: sayacHedef || 100
    } : mevcutSayac;

    const mevcutTicket = { ...varsayilan.ticket, ...(gelen.ticket || {}) };
    if (gelen.ticket_yetkili_rol !== undefined) mevcutTicket.yetkiliRolId = gelen.ticket_yetkili_rol || null;
    if (gelen.ticket_log_kanal !== undefined) mevcutTicket.logKanalId = gelen.ticket_log_kanal || null;

    const birlesmis = {
        ...varsayilan,
        ...gelen,
        cekilis_kanali: typeof gelen.cekilis_kanali === 'string' ? gelen.cekilis_kanali : null,
        cekilis_sayaci: Number.isSafeInteger(Number(gelen.cekilis_sayaci)) && Number(gelen.cekilis_sayaci) >= 0
            ? Number(gelen.cekilis_sayaci)
            : 0,
        modulYetkileri: modulYetkileriniNormalizeEt(gelen.modulYetkileri || gelen),
        korumalar: normalizeKorumalar,
        derin_filtre: senkronDerinFiltre,
        log_kanallari: logKanallariniNormalizeEt(gelen),
        harici_sicil_senkron: gelen.harici_sicil_senkron === true,
        affetYetkiliRol: typeof gelen.affetYetkiliRol === 'string' && /^\d{16,22}$/.test(gelen.affetYetkiliRol)
            ? gelen.affetYetkiliRol
            : null,
        gorsel_json: gorselJson,
        gorsel_gorunumleri: gorselGorunumleriniNormalizeEt(gelen.gorsel_gorunumleri),
        hosgeldin: normalizeHosgeldin,
        tag: normalizeTag,
        kayit_sistemi: senkronKayitSistemi,
        sayac: senkronSayac,
        sohbet_etkinlik_durum: gelen.sohbet_etkinlik_durum === true,
        sohbet_etkinlik_kanal: typeof gelen.sohbet_etkinlik_kanal === 'string'
            ? gelen.sohbet_etkinlik_kanal
            : null,
        sohbet_etkinlik_sure: Number.isSafeInteger(etkinlikSuresi) && etkinlikSuresi >= 1 && etkinlikSuresi <= 1440
            ? etkinlikSuresi
            : varsayilan.sohbet_etkinlik_sure,
        sohbet_etkinlik_odul: Number.isSafeInteger(etkinlikOdulu) && etkinlikOdulu >= 1 && etkinlikOdulu <= 1_000_000
            ? etkinlikOdulu
            : varsayilan.sohbet_etkinlik_odul,
        ticket_kategori_acik: typeof gelen.ticket_kategori_acik === 'string'
            ? gelen.ticket_kategori_acik
            : (typeof gelen.ticket?.kategoriId === 'string' ? gelen.ticket.kategoriId : null),
        ticket_kategori_kapali: typeof gelen.ticket_kategori_kapali === 'string'
            ? gelen.ticket_kategori_kapali
            : null,
        ticket: mevcutTicket,
        partner: partnerAyarlariniNormallestir({ ...varsayilan.partner, ...(gelen.partner || {}) }),
        ekonomi: {
            ...varsayilan.ekonomi,
            ...(gelen.ekonomi || {}),
            aktif: gelen.ekonomi?.aktif !== false
        },
        seviye: {
            ...varsayilan.seviye,
            ...(gelen.seviye || {}),
            aktif: normalizeSeviyeAktif,
            logKanalId: normalizeSeviyeLog,
            zorluk: zorluguNormallestir(gelen.seviye),
            zorluk_carpani: xpCarpani(zorluguNormallestir(gelen.seviye)),
            mesaj: typeof gelen.seviye?.mesaj === 'string' ? gelen.seviye.mesaj : varsayilan.seviye.mesaj,
            chatMinXp: Math.max(1, Number(gelen.seviye?.chatMinXp) || varsayilan.seviye.chatMinXp),
            chatMaxXp: Math.max(1, Number(gelen.seviye?.chatMaxXp) || varsayilan.seviye.chatMaxXp),
            chatCooldown: Math.max(5, Number(gelen.seviye?.chatCooldown) || varsayilan.seviye.chatCooldown),
            chatGunlukLimit: Math.max(0, Number(gelen.seviye?.chatGunlukLimit) || 0),
            sesDakikaXp: Math.max(1, Number(gelen.seviye?.sesDakikaXp) || varsayilan.seviye.sesDakikaXp),
            sesDakikaPara: Math.max(0, Number(gelen.seviye?.sesDakikaPara) || varsayilan.seviye.sesDakikaPara),
            sesMaxOturumXp: Math.max(50, Number(gelen.seviye?.sesMaxOturumXp) || varsayilan.seviye.sesMaxOturumXp),
            sesDeafXp: Boolean(gelen.seviye?.sesDeafXp),
            sesYalnizXp: Boolean(gelen.seviye?.sesYalnizXp)
        },
        seviye_sistemi: {
            ...(duzNesneMi(gelen.seviye_sistemi) ? gelen.seviye_sistemi : {}),
            aktif: normalizeSeviyeAktif
        },
        seviye_log_kanal: normalizeSeviyeLog,
        dmBildirimleri: { ...varsayilan.dmBildirimleri, ...(gelen.dmBildirimleri || {}) },
        sayiSayma: { ...varsayilan.sayiSayma, ...(gelen.sayiSayma || {}) },
        antiNuke: { ...varsayilan.antiNuke, ...(gelen.antiNuke || {}) },
        yasakliKelimeler,
        sicil: siciliNormalizeEt(gelen.sicil)
    };

    for (const eskiAnahtar of [
        'kufurKorumasi',
        'reklamKorumasi',
        'urlKorumasi',
        'logSistemi',
        'logKanaliId',
        'logKanalId',
        'log_mesaj',
        'log_ses',
        'log_moderasyon',
        'log_giriscikis',
        'log_ekonomi',
        'cezalar',
        'carpanlar',
        'karsilama_turu',
        'karsilama_arkaplan',
        'karsilama_renk',
        'karsilama_gorsel_ayarlari',
        'liderlik_gorsel_ayarlari',
        'gorsel_modlari',
        'gorsel_ide',
        'gorsel_yetkilisi',
        'hosgeldinKanalId',
        'hosgeldinMesaj',
        'otorolUye',
        'otorolBot'
    ]) {
        delete birlesmis[eskiAnahtar];
    }
    delete birlesmis.seviye.gorselAktif;
    delete birlesmis.seviye.gorselAyarlari;

    return birlesmis;
}

function ayarVerisiniCoz(hamVeri) {
    if (hamVeri === null || hamVeri === undefined) return {};
    if (duzNesneMi(hamVeri)) return hamVeri;
    if (typeof hamVeri !== 'string') return {};

    try {
        const cozulmus = JSON.parse(hamVeri);
        if (!duzNesneMi(cozulmus)) return {};
        return cozulmus;
    } catch {
        return {};
    }
}

const ayarlarOnbellegi = new Map();
const AYAR_ONBELLEK_TTL = 30_000;

// Süresi dolmuş sunucu ayar önbelleklerini temizle (Bellek koruması)
setInterval(() => {
    const simdi = Date.now();
    for (const [key, val] of ayarlarOnbellegi.entries()) {
        if (val && val.sonKullanma < simdi) {
            ayarlarOnbellegi.delete(key);
        }
    }
}, 60 * 1000).unref();

function ayarOnbelleginiTemizle(guildId) {
    if (guildId) {
        ayarlarOnbellegi.delete(String(guildId));
        try {
            const core = require('./core/CoreManager.js');
            core?.cache?.del?.(`guild_settings:${guildId}`);
        } catch {}
    } else {
        ayarlarOnbellegi.clear();
        try {
            const core = require('./core/CoreManager.js');
            core?.cache?.clear?.();
        } catch {}
    }
}

async function ayarlariBaglantidanGetir(connection, guildId, kilitle = false) {
    const kilit = kilitle ? ' FOR UPDATE' : '';
    const [rows] = await connection.execute(
        `SELECT veri, gunluk_min, gunluk_max FROM sunucu_ayarlari WHERE guild_id = ?${kilit}`,
        [guildId]
    );

    if (rows.length === 0) return varsayilanAyarlarOlustur();

    const ayarlar = ayarlariBirlestir(ayarVerisiniCoz(rows[0].veri));
    if (rows[0].gunluk_min !== null && rows[0].gunluk_min !== undefined) {
        ayarlar.ekonomi.gunlukMin = Number(rows[0].gunluk_min);
    }
    if (rows[0].gunluk_max !== null && rows[0].gunluk_max !== undefined) {
        ayarlar.ekonomi.gunlukMax = Number(rows[0].gunluk_max);
    }
    return ayarlar;
}

async function ayarlariBaglantiyaKaydet(connection, guildId, ayarlar) {
    ayarOnbelleginiTemizle(guildId);
    const birlesmisAyarlar = ayarlariBirlestir(ayarlar);
    await connection.execute(
        `INSERT INTO sunucu_ayarlari (guild_id, veri, gunluk_min, gunluk_max)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            veri = VALUES(veri),
            gunluk_min = VALUES(gunluk_min),
            gunluk_max = VALUES(gunluk_max)`,
        [
            guildId,
            JSON.stringify(birlesmisAyarlar),
            birlesmisAyarlar.ekonomi?.gunlukMin ?? 50,
            birlesmisAyarlar.ekonomi?.gunlukMax ?? 150
        ]
    );
}

async function ayarlariConnectionIleGuncelle(connection, guildId, islem) {
    const ayarlar = await ayarlariBaglantidanGetir(connection, guildId, true);
    let sonuc;
    if (typeof islem === 'function') {
        sonuc = await islem(ayarlar, connection);
    } else if (islem && typeof islem === 'object') {
        derinAyarBirlestir(ayarlar, islem);
        sonuc = ayarlar;
    }
    await ayarlariBaglantiyaKaydet(connection, guildId, ayarlar);
    return sonuc;
}

async function ayarlariGuncelle(guildId, islem) {
    return withTransaction(connection => ayarlariConnectionIleGuncelle(connection, guildId, islem));
}

async function withTransaction(islem) {
    await semaHazirliginiBaslat();
    const connection = await rawPool.getConnection();

    try {
        await connection.beginTransaction();
        const sonuc = await islem(connection);
        await connection.commit();
        return sonuc;
    } catch (error) {
        try {
            await connection.rollback();
        } catch (rollbackHatasi) {
            console.error('[Veritabanı] Transaction rollback başarısız:', rollbackHatasi);
        }
        throw error;
    } finally {
        connection.release();
    }
}

async function bakiyeCikar(connection, guildId, userId, miktar) {
    const tutar = Number(miktar);
    if (!Number.isSafeInteger(tutar) || tutar <= 0) return false;

    const [sonuc] = await connection.execute(
        'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ? AND bakiye >= ?',
        [tutar, guildId, userId, tutar]
    );
    return sonuc.affectedRows === 1;
}

const AZAMI_GUVENLI_BAKIYE = 100_000_000_000_000;

async function bakiyeEkle(connection, guildId, userId, miktar) {
    const tutar = Number(miktar);
    if (!Number.isSafeInteger(tutar) || tutar < 0) {
        throw new Error('Geçersiz bakiye miktarı.');
    }
    if (tutar === 0) return;

    await connection.execute(
        `INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye)
         VALUES (?, ?, LEAST(?, ${AZAMI_GUVENLI_BAKIYE}))
         ON DUPLICATE KEY UPDATE bakiye = LEAST(bakiye + VALUES(bakiye), ${AZAMI_GUVENLI_BAKIYE})`,
        [guildId, userId, tutar]
    );
}

async function bakiyeGuvenliCikar(guildId, userId, miktar) {
    await semaHazirliginiBaslat();
    return bakiyeCikar(rawPool, guildId, userId, miktar);
}

async function bakiyeGuvenliEkle(guildId, userId, miktar) {
    await semaHazirliginiBaslat();
    return bakiyeEkle(rawPool, guildId, userId, miktar);
}

async function aktiviteBeklemeKontrol(guildId, userId, aktiviteTuru, beklemeMs) {
    await semaHazirliginiBaslat();
    const kolon = aktiviteTuru === 'soygun' ? 'son_soygun' : (aktiviteTuru === 'balik' ? 'son_balik' : 'son_maden');
    const [rows] = await rawPool.query(
        `SELECT ${kolon} as son_zaman FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? LIMIT 1`,
        [guildId, userId]
    );
    const sonZaman = Number(rows?.[0]?.son_zaman || 0);
    const simdi = Date.now();
    const gecen = simdi - sonZaman;
    if (gecen < beklemeMs) {
        return { hazir: false, kalanMs: beklemeMs - gecen, sonZaman };
    }
    return { hazir: true, kalanMs: 0, sonZaman };
}

async function aktiviteBeklemeGuncelle(guildId, userId, aktiviteTuru, zaman = Date.now()) {
    await semaHazirliginiBaslat();
    const kolon = aktiviteTuru === 'soygun' ? 'son_soygun' : (aktiviteTuru === 'balik' ? 'son_balik' : 'son_maden');
    await rawPool.execute(
        `INSERT INTO ekonomi_sistemi (guild_id, user_id, ${kolon})
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE ${kolon} = VALUES(${kolon})`,
        [guildId, userId, zaman]
    );
}

async function oyunOturumuOlustur(connection, oyunId, guildId, userId, tur, bahis, durum = {}) {
    await connection.execute(
        'INSERT INTO aktif_oyunlar (oyun_id, guild_id, user_id, tur, bahis, durum) VALUES (?, ?, ?, ?, ?, ?)',
        [oyunId, guildId, userId, tur, bahis, JSON.stringify(durum)]
    );
}

async function oyunOturumuBitir(connection, oyunId) {
    await connection.execute('UPDATE aktif_oyunlar SET aktif = FALSE WHERE oyun_id = ?', [oyunId]);
}

async function yarimKalanOyunlariIadeEt() {
    await withTransaction(async connection => {
        const [oyunlar] = await connection.execute(
            'SELECT oyun_id, guild_id, user_id, bahis FROM aktif_oyunlar WHERE aktif = TRUE FOR UPDATE'
        );

        for (const oyun of oyunlar) {
            await bakiyeEkle(connection, oyun.guild_id, oyun.user_id, Number(oyun.bahis));
            await oyunOturumuBitir(connection, oyun.oyun_id);
        }

        if (oyunlar.length > 0) {
            console.warn(`[Ekonomi] Yeniden başlatma sonrası ${oyunlar.length} yarım oyun bahsi iade edildi.`);
        }
    });
}

async function ekonomiyiSifirla(guildId) {
    return withTransaction(async connection => {
        await connection.execute(
            'UPDATE aktif_oyunlar SET aktif = FALSE WHERE guild_id = ? AND aktif = TRUE',
            [guildId]
        );
        const [sonuc] = await connection.execute(
            'DELETE FROM ekonomi_sistemi WHERE guild_id = ?',
            [guildId]
        );
        return { silinenHesapSayisi: Number(sonuc.affectedRows || 0) };
    });
}

async function seviyeleriSifirla(guildId) {
    return withTransaction(async connection => {
        const [sonuc] = await connection.execute(
            'DELETE FROM seviye_sistemi WHERE guild_id = ?',
            [guildId]
        );
        return { silinenSeviyeSayisi: Number(sonuc.affectedRows || 0) };
    });
}

module.exports = {
    async hazir() {
        await semaHazirliginiBaslat();
    },

    async kapat() {
        if (rawPool) {
            await rawPool.end().catch(() => {});
        }
    },

    async veriyiGetir(guildId) {
        await this.hazir();
        const simdi = Date.now();
        const onbellek = ayarlarOnbellegi.get(String(guildId));
        if (onbellek && onbellek.sonKullanma > simdi) {
            return ayarSnapshotiniEkle(jsonKopyala(onbellek.ayarlar));
        }

        const ayarlar = await ayarlariBaglantidanGetir(rawPool, guildId, false);
        ayarlarOnbellegi.set(String(guildId), {
            ayarlar: jsonKopyala(ayarlar),
            sonKullanma: simdi + AYAR_ONBELLEK_TTL
        });
        return ayarSnapshotiniEkle(ayarlar);
    },

    async ayarlariGetir(guildId) {
        return this.veriyiGetir(guildId);
    },

    async veriyiKaydet(guildId, ayarlar, deger = null) {
        await this.hazir();
        ayarOnbelleginiTemizle(guildId);

        if (typeof ayarlar === 'string') {
            return ayarlariGuncelle(guildId, mevcutAyarlar => {
                mevcutAyarlar[ayarlar] = deger;
            });
        }

        if (!duzNesneMi(ayarlar)) throw new TypeError('Kaydedilecek sunucu ayarları bir nesne olmalıdır.');

        const snapshot = ayarlar[AYAR_SNAPSHOT];
        if (!snapshot) {
            return ayarlariGuncelle(guildId, mevcutAyarlar => {
                Object.assign(mevcutAyarlar, jsonKopyala(ayarlar));
            });
        }

        const farklar = ayarFarklariniBul(snapshot, ayarlar);
        if (farklar.length === 0) return;

        return withTransaction(async connection => {
            let guncelAyarlar = await ayarlariBaglantidanGetir(connection, guildId, true);
            for (const fark of farklar) {
                guncelAyarlar = ayarFarkiniUygula(guncelAyarlar, fark);
            }
            await ayarlariBaglantiyaKaydet(connection, guildId, guncelAyarlar);
        });
    },

    async veriyiYaz(guildId, ayarlar, deger = null) {
        return this.veriyiKaydet(guildId, ayarlar, deger);
    },

    async xpEkle(guildId, userId, xpMiktari) {
        await this.hazir();
        await rawPool.query(
            'INSERT INTO seviye_sistemi (guild_id, user_id, xp) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE xp = xp + ?',
            [guildId, userId, xpMiktari, xpMiktari]
        );
    },

    async chatXpEkle(guildId, userId, xpMiktari) {
        await this.hazir();
        const xp = Math.max(0, Number(xpMiktari) || 0);
        await rawPool.query(
            `INSERT INTO seviye_sistemi (guild_id, user_id, xp, chat_xp, mesaj_sayisi)
             VALUES (?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE
                 xp = xp + VALUES(xp),
                 chat_xp = chat_xp + VALUES(chat_xp),
                 mesaj_sayisi = mesaj_sayisi + 1`,
            [guildId, userId, xp, xp]
        );
    },

    async sesXpEkle(guildId, userId, xpMiktari, dakika) {
        await this.hazir();
        const xp = Math.max(0, Number(xpMiktari) || 0);
        const dk = Math.max(0, Number(dakika) || 0);
        await rawPool.query(
            `INSERT INTO seviye_sistemi (guild_id, user_id, xp, ses_xp, ses_suresi)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                 xp = xp + VALUES(xp),
                 ses_xp = ses_xp + VALUES(ses_xp),
                 ses_suresi = ses_suresi + VALUES(ses_suresi)`,
            [guildId, userId, xp, xp, dk]
        );
    },

    async seviyeVerisiGetir(guildId, userId) {
        await this.hazir();
        const [rows] = await rawPool.query(
            `SELECT xp, level, chat_xp, chat_level, ses_xp, ses_level, mesaj_sayisi, ses_suresi
             FROM seviye_sistemi WHERE guild_id = ? AND user_id = ? LIMIT 1`,
            [guildId, userId]
        );
        return rows[0] || null;
    },

    async envantereEkle(guildId, userId, esyaId, adet = 1) {
        await this.hazir();
        const gId = String(guildId);
        const uId = String(userId);
        const eId = String(esyaId);
        const miktar = Math.max(1, parseInt(adet, 10) || 1);

        const [market] = await rawPool.query(
            'SELECT isim, motor_tipi FROM market_esyalari WHERE guild_id = ? AND esya_id = ? LIMIT 1',
            [gId, eId]
        );
        const isim = market?.[0]?.isim || eId;
        const motorTipi = market?.[0]?.motor_tipi || 'normal';

        await rawPool.execute(
            `INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, miktar)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE miktar = envanter_sistemi.miktar + VALUES(miktar)`,
            [gId, uId, eId, motorTipi, isim, miktar]
        );
        return true;
    },

    async sunucuPremiumMu(guildId) {
        return true;
    },

    async mesajSayisiArtir(guildId, userId) {
        await this.hazir();
        await rawPool.query(
            'INSERT INTO seviye_sistemi (guild_id, user_id, mesaj_sayisi) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE mesaj_sayisi = mesaj_sayisi + 1',
            [guildId, userId]
        ).catch(() => null);
    },

    async sesSuresiEkle(guildId, userId, dakika) {
        const dk = Number(dakika) || 0;
        if (dk <= 0) return;
        await this.hazir();
        await rawPool.query(
            'INSERT INTO seviye_sistemi (guild_id, user_id, ses_suresi) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE ses_suresi = ses_suresi + ?',
            [guildId, userId, dk, dk]
        ).catch(() => null);
    },

    async itirafEngelliMi(guildId, userId) {
        await this.hazir();
        const [rows] = await rawPool.query(
            'SELECT * FROM itiraf_engelliler WHERE guild_id = ? AND user_id = ? LIMIT 1',
            [String(guildId), String(userId)]
        );
        return rows[0] || null;
    },

    async itirafEngelle(guildId, userId, userTag = '', sebep = 'Kurallara aykırı itiraf gönderimi', yetkiliId = null, yetkiliTag = null) {
        await this.hazir();
        const suAn = Date.now();
        await rawPool.execute(`
            INSERT INTO itiraf_engelliler (guild_id, user_id, user_tag, sebep, yetkili_id, yetkili_tag, tarih)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                user_tag = VALUES(user_tag),
                sebep = VALUES(sebep),
                yetkili_id = VALUES(yetkili_id),
                yetkili_tag = VALUES(yetkili_tag),
                tarih = VALUES(tarih)
        `, [String(guildId), String(userId), String(userTag || ''), String(sebep || ''), yetkiliId ? String(yetkiliId) : null, yetkiliTag ? String(yetkiliTag) : null, suAn]);
        return { guildId, userId, userTag, sebep, yetkiliId, yetkiliTag, tarih: suAn };
    },

    async itirafEngeliKaldir(guildId, userId) {
        await this.hazir();
        const [res] = await rawPool.execute(
            'DELETE FROM itiraf_engelliler WHERE guild_id = ? AND user_id = ?',
            [String(guildId), String(userId)]
        );
        return res.affectedRows > 0;
    },

    async itirafEngellileriGetir(guildId) {
        await this.hazir();
        const [rows] = await rawPool.query(
            'SELECT * FROM itiraf_engelliler WHERE guild_id = ? ORDER BY tarih DESC',
            [String(guildId)]
        );
        return rows || [];
    },

    async afkYap(guildId, userId, sebep) {
        await this.hazir();
        const suAn = Date.now();
        const temizSebep = String(sebep || 'Şu an AFK').trim().slice(0, 250);
        await rawPool.execute(`
            INSERT INTO afk_kullanicilar (guild_id, user_id, sebep, tarih)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                sebep = VALUES(sebep),
                tarih = VALUES(tarih)
        `, [String(guildId), String(userId), temizSebep, suAn]);
        return { guildId, userId, sebep: temizSebep, tarih: suAn };
    },

    async afkKaldir(guildId, userId) {
        await this.hazir();
        const [res] = await rawPool.execute(
            'DELETE FROM afk_kullanicilar WHERE guild_id = ? AND user_id = ?',
            [String(guildId), String(userId)]
        );
        return res.affectedRows > 0;
    },

    async afkBilgi(guildId, userId) {
        await this.hazir();
        const [rows] = await rawPool.query(
            'SELECT guild_id, user_id, sebep, tarih FROM afk_kullanicilar WHERE guild_id = ? AND user_id = ? LIMIT 1',
            [String(guildId), String(userId)]
        );
        return rows[0] || null;
    },

    async tumAktifAfklariGetir() {
        await this.hazir();
        const [rows] = await rawPool.query(
            'SELECT guild_id, user_id, sebep, tarih FROM afk_kullanicilar'
        );
        return rows || [];
    },

    sicilKaydiniNormalizeEt,
    varsayilanAyarlarOlustur,
    ayarlariBirlestir,
    korumalariNormalizeEt,
    logKanallariniNormalizeEt,
    ayarlariGuncelle,
    ayarlariConnectionIleGuncelle,
    withTransaction,
    bakiyeCikar,
    bakiyeEkle,
    bakiyeGuvenliCikar,
    bakiyeGuvenliEkle,
    aktiviteBeklemeKontrol,
    aktiviteBeklemeGuncelle,
    oyunOturumuOlustur,
    oyunOturumuBitir,
    yarimKalanOyunlariIadeEt,
    ekonomiyiSifirla,
    seviyeleriSifirla,
    ayarOnbelleginiTemizle,
    pool
};
