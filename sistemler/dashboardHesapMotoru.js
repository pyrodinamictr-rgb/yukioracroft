'use strict';

/**
 * ==============================================================================
 * YUKİORA ÇOKLU KULLANICI & KISITLI PANEL ERİŞİM MOTORU (RBAC)
 * ==============================================================================
 * Farklı sunucular için özel kullanıcı adı ve şifreye sahip,
 * sadece izin verilen sekmelere ve atanmış sunucuya erişebilen panel profilleri.
 * ==============================================================================
 */

const crypto = require('crypto');
const { pool } = require('./veritabani.js');

// Mevcut Dashboard Sekmeleri Kataloğu (Gelişmiş & Detaylandırılmış)
const SEKMELER_KATALOGU = [
    // Genel & Metrikler
    { 
        key: 'overview', 
        name: 'Genel Bakış & Sunucu Metrikleri', 
        category: 'Genel', 
        icon: 'fa-chart-pie', 
        color: '#00f0ff',
        risk: 'Temel',
        desc: 'Sunucu canlı istatistikleri, aktif üye sayıları ve bot metrikleri.',
        commands: ['.istatistik', '.sunucubilgi']
    },
    { 
        key: 'system-health', 
        name: '7/24 Sistem Sağlığı & Watchdog', 
        category: 'Genel', 
        icon: 'fa-heart-pulse', 
        color: '#10b981',
        risk: 'Temel',
        desc: 'Canlı bellek (RAM), CPU, Gateway gecikmesi, MariaDB port 3307 durumu ve son SQL yedek sağlığı.',
        commands: ['Watchdog', 'RAM Monitor']
    },
    
    // Güvenlik & Savunma
    { 
        key: 'security', 
        name: 'Anti-Nuke Savunması & Bot Koruması', 
        category: 'Güvenlik', 
        icon: 'fa-shield-halved', 
        color: '#34d399',
        risk: 'Kritik',
        desc: 'Kanal/rol silme koruması, yetki düşürme, bot koruması ve anlık sunucu karantina kilidi.',
        commands: ['.koruma', '.antinuke']
    },
    { 
        key: 'automod', 
        name: 'AutoMod & Akıllı Kalkan', 
        category: 'Güvenlik', 
        icon: 'fa-filter-circle-xmark', 
        color: '#38bdf8',
        risk: 'Yüksek',
        desc: 'Küfür, reklam, link, caps lock, spam ve etiket basma koruma kuralları.',
        commands: ['.filtre', '.kufurengel', '.reklamengel']
    },
    { 
        key: 'honeypot', 
        name: 'Honeypot Gizli Bot Tuzağı', 
        category: 'Güvenlik', 
        icon: 'fa-spider', 
        color: '#f59e0b',
        risk: 'Yüksek',
        desc: 'Görünmez tuzak kanallarla saldırgan kullanıcı ve botları anında tespit edip süresiz banlar.',
        commands: ['.honeypot']
    },
    { 
        key: 'whitelist', 
        name: 'Whitelist & Güvenli Yetkili Listesi', 
        category: 'Güvenlik', 
        icon: 'fa-user-shield', 
        color: '#34d399',
        risk: 'Kritik',
        desc: 'Anti-nuke ve koruma sistemlerinden muaf tutulacak güvenilir bot yöneticileri.',
        commands: ['.whitelist', '.guvenli']
    },
    { 
        key: 'karaliste', 
        name: 'Global Kara Liste (GBan)', 
        category: 'Güvenlik', 
        icon: 'fa-ban', 
        color: '#ef4444',
        risk: 'Kritik',
        desc: 'Tüm bağlı sunucularda anında yasaklanan küresel saldırgan ve dolandırıcı havuzu.',
        commands: ['.karaliste', '.globalban']
    },
    { 
        key: 'logs', 
        name: 'Merkezi Denetim Logları', 
        category: 'Güvenlik', 
        icon: 'fa-scroll', 
        color: '#a78bfa',
        risk: 'Temel',
        desc: 'Moderasyon işlemleri, koruma alarmları, ses kayıtları ve giriş-çıkış denetim defteri.',
        commands: ['.logayarla']
    },
    { 
        key: 'captcha', 
        name: 'Captcha & Yeni Hesap Kalkanı', 
        category: 'Güvenlik', 
        icon: 'fa-user-shield', 
        color: '#34d399',
        risk: 'Yüksek',
        desc: 'Görsel Captcha anti-bot doğrulaması ve 7 günden yeni açılmış hesap karantinası.',
        commands: ['.dogrula', 'Hesap Yaşı Denetimi']
    },

    // Disiplin & Sicil
    { 
        key: 'moderation', 
        name: 'Hızlı Moderasyon Masası', 
        category: 'Disiplin', 
        icon: 'fa-gavel', 
        color: '#ef4444',
        risk: 'Yüksek',
        desc: 'Tek tıkla Ban, Kick, Mute/Timeout, Karantina ve mesaj temizleme operasyonları.',
        commands: ['.ban', '.kick', '.mute', '.sil']
    },
    { 
        key: 'punishments', 
        name: 'Canlı Sicil Geçmişi & Ceza Puanı', 
        category: 'Disiplin', 
        icon: 'fa-handcuffs', 
        color: '#f97316',
        risk: 'Orta',
        desc: 'Kullanıcıların geçmiş cezaları, ihlal puanları, ceza affetme ve sicil arşivi.',
        commands: ['.sicil', '.cezapuan', '.affet']
    },
    { 
        key: 'quarantine', 
        name: 'Karantina & Mazeret Yönetimi', 
        category: 'Disiplin', 
        icon: 'fa-lock', 
        color: '#f59e0b',
        risk: 'Yüksek',
        desc: 'Karantinadaki üyeleri görüntüleme, mazeret taleplerini inceleme ve panelden tek tıkla çıkarma.',
        commands: ['.karantina', 'Karantina Mazeret Paneli']
    },
    { 
        key: 'bot-chat', 
        name: 'Bot Adına Mesaj & Duyuru Gönder', 
        category: 'Disiplin', 
        icon: 'fa-paper-plane', 
        color: '#38bdf8',
        risk: 'Orta',
        desc: 'Seçili herhangi bir kanala bot adına doğrudan metin veya formatlı duyuru gönderimi.',
        commands: ['.yazdir', '.duyuru']
    },

    // Topluluk, Karşılama & Otorol
    { 
        key: 'welcome', 
        name: 'Hoş Geldin & Giriş-Çıkış Masası', 
        category: 'Topluluk', 
        icon: 'fa-door-open', 
        color: '#00f0ff',
        risk: 'Orta',
        desc: 'Özel resimli karşılama kartları, giriş/çıkış duyuru mesajları ve güvenlik uyarıları.',
        commands: ['.giriscikis', '.hgbb']
    },
    { 
        key: 'registration', 
        name: 'Kayıt Masası & Otorol', 
        category: 'Topluluk', 
        icon: 'fa-id-card', 
        color: '#60a5fa',
        risk: 'Yüksek',
        desc: 'Butonlu/komutlu kayıt, tag zorunluluğu, otorol ve kayıtsız rol dağıtım motoru.',
        commands: ['.kayit', '.kayitsistemi', '.otorol']
    },
    { 
        key: 'booster-renkler', 
        name: 'Booster Özel Renkleri & Rolleri', 
        category: 'Topluluk', 
        icon: 'fa-palette', 
        color: '#f47fff',
        risk: 'Orta',
        desc: 'Server Booster üyelerine özel renk paleti seçimi ve otomatik renkli rol yönetimi.',
        commands: ['.booster', '.renk']
    },
    { 
        key: 'tag', 
        name: 'Tag & Sembol Senkronu', 
        category: 'Topluluk', 
        icon: 'fa-tag', 
        color: '#f47fff',
        risk: 'Orta',
        desc: 'İsminde sunucu tagı taşıyan üyelere otomatik rol verilmesi ve tag denetim raporu.',
        commands: ['.tag', '.tagsistemi']
    },
    { 
        key: 'invites', 
        name: 'Davet & Ödül Takipçisi', 
        category: 'Topluluk', 
        icon: 'fa-envelope-open-text', 
        color: '#38bdf8',
        risk: 'Temel',
        desc: 'Gerçek, sahte, ayrılan davet istatistikleri ve davet hedefi rol ödülleri.',
        commands: ['.davet', '.invites']
    },
    { 
        key: 'counters', 
        name: 'Canlı Sayaç Odaları', 
        category: 'Topluluk', 
        icon: 'fa-clock-rotate-left', 
        color: '#38bdf8',
        risk: 'Orta',
        desc: 'Toplam üye, seste olanlar, booster sayısı gibi verileri canlı oda isimlerinde günceller.',
        commands: ['.sayac']
    },
    { 
        key: 'autoresponder', 
        name: 'Akıllı Oto-Cevaplayıcı', 
        category: 'Topluluk', 
        icon: 'fa-reply-all', 
        color: '#00f0ff',
        risk: 'Orta',
        desc: 'Belirli kelimelere (örn: sa, ip, dc) anında önceden tanımlanmış zengin cevaplar verir.',
        commands: ['.otocevap']
    },
    { 
        key: 'custom-commands', 
        name: 'Özel Komutlar Stüdyosu', 
        category: 'Topluluk', 
        icon: 'fa-terminal', 
        color: '#38bdf8',
        risk: 'Yüksek',
        desc: 'Sunucuya özel yeni prefix komutları ve özel parametreli embed yanıtlar üretir.',
        commands: ['.ozelkomut']
    },
    { 
        key: 'sticky-messages', 
        name: 'Sabitlenen Mesajlar', 
        category: 'Topluluk', 
        icon: 'fa-thumbtack', 
        color: '#fbbf24',
        risk: 'Orta',
        desc: 'Mesaj yazıldıkça her zaman kanalın en altında kalan kalıcı bilgilendirme kartları.',
        commands: ['.sabitle']
    },
    { 
        key: 'button-roles', 
        name: 'Buton & Tepki Rolleri', 
        category: 'Topluluk', 
        icon: 'fa-shapes', 
        color: '#a78bfa',
        risk: 'Orta',
        desc: 'Kullanıcıların tıklayarak bildirim, oyun ve ilgi alanı rolleri alabildiği şık buton menüleri.',
        commands: ['.butonrol']
    },
    { 
        key: 'compliments', 
        name: 'İltifat & Sohbet Oyunları', 
        category: 'Topluluk', 
        icon: 'fa-feather-pointed', 
        color: '#f472b6',
        risk: 'Temel',
        desc: 'Sohbet kanalına belirli aralıklarla neşeli iltifatlar ve samimi etkileşim mesajları gönderir.',
        commands: ['.iltifat']
    },
    { 
        key: 'social', 
        name: 'İtiraf & İlişki Masası', 
        category: 'Topluluk', 
        icon: 'fa-heart-pulse', 
        color: '#fb7185',
        risk: 'Orta',
        desc: 'DM üzerinden tamamen anonim veya isimli itiraf paneli, ship ve evlilik etkileşimleri.',
        commands: ['.itiraf', '.ship', '.evlen']
    },

    // Destek & Başvuru
    { 
        key: 'tickets', 
        name: 'Destek Bileti & Canlı Ticket', 
        category: 'Destek', 
        icon: 'fa-ticket', 
        color: '#a78bfa',
        risk: 'Yüksek',
        desc: 'Özel destek kanalları açma, yetkili talep atama, bilet transkripti ve bilet kapatma.',
        commands: ['.bilet', '.ticket']
    },
    { 
        key: 'staff-applications', 
        name: 'Yetkili Başvuru Masası', 
        category: 'Destek', 
        icon: 'fa-user-tie', 
        color: '#60a5fa',
        risk: 'Orta',
        desc: 'Moderatör/yetkili alım formları, başvuru soruları ve kabul/red değerlendirme paneli.',
        commands: ['.basvuru']
    },
    { 
        key: 'suggestions', 
        name: 'Öneri & İstek Masası', 
        category: 'Destek', 
        icon: 'fa-lightbulb', 
        color: '#fbbf24',
        risk: 'Temel',
        desc: 'Üyelerin sunduğu fikirleri oylamaya sunar; kabul veya red durumunu butonla bildirir.',
        commands: ['.oneri']
    },
    { 
        key: 'giveaways', 
        name: 'Canlı Çekiliş Masası', 
        category: 'Destek', 
        icon: 'fa-gift', 
        color: '#f472b6',
        risk: 'Orta',
        desc: 'Butonlu çekiliş başlatma, kazanan belirleme, süre sayacı ve reroll mekanizması.',
        commands: ['.cekilis']
    },

    // Etkileşim & Ses
    { 
        key: 'leveling', 
        name: 'Seviye & XP Sıralama Sistemi', 
        category: 'Etkileşim', 
        icon: 'fa-fire-flame-curved', 
        color: '#00ff9d',
        risk: 'Orta',
        desc: 'Yazı ve ses XP kazanımları, özel rank kartları, liderlik tablosu ve seviye rol ödülleri.',
        commands: ['.rank', '.top', '.seviye']
    },
    { 
        key: 'counting', 
        name: 'Sayı Sayma Oyunu Masası', 
        category: 'Etkileşim', 
        icon: 'fa-arrow-up-9-1', 
        color: '#34d399',
        risk: 'Temel',
        desc: 'Kanalda 1-2-3 şeklinde ardışık sayma oyunu; hata yapıldığında sıfırlama ve rekor takibi.',
        commands: ['.sayisayma']
    },
    { 
        key: 'jtc', 
        name: 'Özel Ses Odaları (JTC Kurulum)', 
        category: 'Etkileşim', 
        icon: 'fa-microphone-lines', 
        color: '#10b981',
        risk: 'Yüksek',
        desc: 'Katılınca otomatik özel ses odası oluşturan JTC kanal kurulumu ve panel ayarları.',
        commands: ['.ozeloda', '.jtc']
    },
    { 
        key: 'jtc-hafiza', 
        name: 'Özel Oda Hafıza & İzin Kasası', 
        category: 'Etkileşim', 
        icon: 'fa-database', 
        color: '#00f0ff',
        risk: 'Orta',
        desc: 'Kullanıcıların kayıtlı oda isimleri, kilitleri, gizlilikleri ve izin havuzu hafızası.',
        commands: ['Memory Engine', 'RAM & DB Sync']
    },
    { 
        key: 'voice-manager', 
        name: 'Canlı Ses Odaları & XP Monitörü', 
        category: 'Etkileşim', 
        icon: 'fa-headphones', 
        color: '#a855f7',
        risk: 'Orta',
        desc: 'Ses kanallarındaki kullanıcılar, susturma durumları, canlı ses XP çarpanları.',
        commands: ['.sesbilgi', '.sesxp']
    },

    // Ekonomi, Market & Şans
    { 
        key: 'economy', 
        name: 'Ekonomi & Kripto Borsa', 
        category: 'Ekonomi', 
        icon: 'fa-coins', 
        color: '#eab308',
        risk: 'Yüksek',
        desc: 'Sunucu bakiyeleri, günlük maaş, meslekler, transferler ve canlı kripto piyasası.',
        commands: ['.bakiye', '.gunluk', '.calis', '.kripto']
    },
    { 
        key: 'market', 
        name: 'Özel Sunucu Marketi & Envanter', 
        category: 'Ekonomi', 
        icon: 'fa-store', 
        color: '#fbbf24',
        risk: 'Yüksek',
        desc: 'Sunucu parasıyla satın alınabilen roller, özel teçhizatlar ve kullanıcı çantası.',
        commands: ['.market', '.envanter', '.satinal']
    },
    { 
        key: 'entertainment', 
        name: 'Eğlence Oyunları (Maden, Balık, Soygun)', 
        category: 'Eğlence', 
        icon: 'fa-gamepad', 
        color: '#c084fc',
        risk: 'Orta',
        desc: 'Madencilik, balık tutma, banka soygunu gibi etkileşimli RPG aktiviteleri.',
        commands: ['.maden', '.balik', '.soygun']
    },
    { 
        key: 'casino-sans', 
        name: 'Kumar Masası & Şans Takviyeleri', 
        category: 'Eğlence', 
        icon: 'fa-dice', 
        color: '#f43f5e',
        risk: 'Yüksek',
        desc: 'Şans çarpanları, süreli/kalıcı kullanıcı şans takviyeleri ve casino limitleri.',
        commands: ['.sans', '.sanslarim']
    },
    { 
        key: 'casino-games', 
        name: 'Kumarhane Oyunları & Düello Masası', 
        category: 'Ekonomi', 
        icon: 'fa-clover', 
        color: '#10b981',
        risk: 'Yüksek',
        desc: 'Canlı Rulet (36x/14x/2x), 3 Makaralı Slot (777 Jackpot), Kazı Kazan ve P2P Yazı-Tura Düello simülasyonu.',
        commands: ['.rulet', '.slot', '.duello']
    },

    // Partner & İş Birlikleri
    { 
        key: 'partner', 
        name: 'Partner Takip & Desk', 
        category: 'Partner', 
        icon: 'fa-handshake', 
        color: '#f472b6',
        risk: 'Orta',
        desc: 'Partner logları, partner yetkililerinin skorları ve otomatik karşılama metinleri.',
        commands: ['.partner', '.partnersay']
    },

    // Tasarım & Kurtarma
    { 
        key: 'embed', 
        name: 'Canlı Embed Stüdyosu', 
        category: 'Tasarım', 
        icon: 'fa-wand-magic-sparkles', 
        color: '#c084fc',
        risk: 'Temel',
        desc: 'Zengin Discord kartları oluşturma, renk/resim/buton ekleme ve canlı önizleme.',
        commands: ['.embed']
    },
    { 
        key: 'backups', 
        name: 'Sunucu Yedekleri & Afet Kurtarma', 
        category: 'Kurtarma', 
        icon: 'fa-cloud-arrow-down', 
        color: '#38bdf8',
        risk: 'Kritik',
        desc: 'Kanal/rol yedekleri ile tüm MariaDB ve SQLite veritabanının anlık SQL snapshot arşivi.',
        commands: ['.yedek', 'mysqldump']
    },

    // Yönetici & Geliştirici Özel (Sadece is_admin: 1 olanlar)
    { 
        key: 'system-permissions', 
        name: 'Sistem Yetkileri', 
        category: 'Yönetici', 
        icon: 'fa-user-gear', 
        color: '#00f0ff', 
        adminOnly: true,
        risk: 'Kritik',
        desc: 'Hangi komut ve sistemlerin hangi rollere açık olduğunu belirleyen merkezi yetki matrisi.',
        commands: ['.yetki']
    },
    { 
        key: 'dashboard-users', 
        name: 'Web Panel Kullanıcıları & Şifreler', 
        category: 'Yönetici', 
        icon: 'fa-users-gear', 
        color: '#38bdf8', 
        adminOnly: true,
        risk: 'Kritik',
        desc: 'Web paneline giriş yapabilecek kişileri, şifrelerini, sunucularını ve sekmelerini kısıtlar.',
        commands: ['RBAC Panel']
    },
    { 
        key: 'developer', 
        name: 'LO Supreme Panel', 
        category: 'Yönetici', 
        icon: 'fa-crown', 
        color: '#fbbf24', 
        adminOnly: true,
        risk: 'Kritik',
        desc: 'Konsol komutları, anlık token kasası yönetimi, kod yeniden yükleme ve genel bot ayarları.',
        commands: ['.eval', 'Core Admin']
    }
];

function hashPassword(password, salt = null) {
    const s = salt || crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, s, 10000, 64, 'sha512').toString('hex');
    return { hash, salt: s };
}

function verifyPassword(password, hash, salt) {
    if (!password || !hash || !salt) return false;
    const computed = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return computed === hash;
}

let tableInitialized = false;

async function initTablo() {
    if (tableInitialized) return;
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS dashboard_kullanicilari (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(64) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                password_salt VARCHAR(64) NOT NULL,
                display_name VARCHAR(100) NOT NULL,
                role_title VARCHAR(100) DEFAULT 'Sunucu Yöneticisi',
                assigned_guild_id VARCHAR(32) NULL,
                allowed_tabs LONGTEXT NOT NULL,
                is_admin TINYINT(1) DEFAULT 0,
                status ENUM('active', 'disabled') DEFAULT 'active',
                created_by VARCHAR(64) DEFAULT 'developer',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        tableInitialized = true;
        console.log('[Dashboard Hesap Motoru] dashboard_kullanicilari tablosu doğrulandı.');
    } catch (err) {
        console.error('[Dashboard Hesap Motoru] Tablo oluşturma hatası:', err.message);
    }
}

/**
 * Giriş bilgilerini kontrol eder ve geçerliyse kullanıcı profilini döndürür.
 */
async function kullaniciDogrula(username, password) {
    await initTablo();
    if (!username || !password) return null;

    try {
        const [rows] = await pool.query(
            'SELECT * FROM dashboard_kullanicilari WHERE username = ? LIMIT 1',
            [String(username).trim().toLowerCase()]
        );
        if (rows.length === 0) return null;

        const user = rows[0];
        if (user.status !== 'active') return { disabled: true, username: user.username };

        const isMatch = verifyPassword(password, user.password_hash, user.password_salt);
        if (!isMatch) return null;

        let allowedTabs = [];
        try {
            allowedTabs = JSON.parse(user.allowed_tabs || '[]');
        } catch {
            allowedTabs = [];
        }

        return {
            id: user.id,
            username: user.username,
            displayName: user.display_name,
            roleTitle: user.role_title,
            assignedGuildId: user.assigned_guild_id,
            allowedTabs,
            isAdmin: Boolean(user.is_admin),
            status: user.status
        };
    } catch (err) {
        console.error('[Dashboard Hesap Motoru] Doğrulama hatası:', err.message);
        return null;
    }
}

/**
 * Yeni bir kısıtlı veya tam yetkili panel kullanıcısı oluşturur.
 */
async function kullaniciEkle({
    username,
    password,
    displayName,
    roleTitle = 'Sunucu Yöneticisi',
    assignedGuildId = null,
    allowedTabs = [],
    isAdmin = false,
    createdBy = 'developer'
}) {
    await initTablo();

    const cleanUsername = String(username || '').trim().toLowerCase().replace(/[^a-z0-9_\-\.]/g, '');
    if (!cleanUsername || cleanUsername.length < 3) {
        throw new Error('Kullanıcı adı en az 3 karakterden oluşmalı ve sadece harf, rakam, alt tire içermelidir.');
    }

    if (!password || String(password).length < 6) {
        throw new Error('Şifre en az 6 karakter olmalıdır.');
    }

    const { hash, salt } = hashPassword(password);
    const tabsJson = JSON.stringify(Array.isArray(allowedTabs) ? allowedTabs : []);

    try {
        const [result] = await pool.query(`
            INSERT INTO dashboard_kullanicilari 
            (username, password_hash, password_salt, display_name, role_title, assigned_guild_id, allowed_tabs, is_admin, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            cleanUsername,
            hash,
            salt,
            String(displayName || cleanUsername).trim(),
            String(roleTitle || 'Sunucu Yöneticisi').trim(),
            assignedGuildId ? String(assignedGuildId).trim() : null,
            tabsJson,
            isAdmin ? 1 : 0,
            String(createdBy || 'developer')
        ]);

        return { id: result.insertId, username: cleanUsername };
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            throw new Error(`'${cleanUsername}' kullanıcı adı zaten kullanımda.`);
        }
        throw err;
    }
}

/**
 * Mevcut kullanıcıyı günceller (şifre, sekmeler, sunucu kısıtı vb.)
 */
async function kullaniciGuncelle(id, {
    password = null,
    displayName = null,
    roleTitle = null,
    assignedGuildId = undefined,
    allowedTabs = null,
    isAdmin = undefined,
    status = undefined
}) {
    await initTablo();

    const updates = [];
    const params = [];

    if (password && String(password).length >= 6) {
        const { hash, salt } = hashPassword(password);
        updates.push('password_hash = ?', 'password_salt = ?');
        params.push(hash, salt);
    }

    if (displayName !== null && displayName !== undefined) {
        updates.push('display_name = ?');
        params.push(String(displayName).trim());
    }

    if (roleTitle !== null && roleTitle !== undefined) {
        updates.push('role_title = ?');
        params.push(String(roleTitle).trim());
    }

    if (assignedGuildId !== undefined) {
        updates.push('assigned_guild_id = ?');
        params.push(assignedGuildId ? String(assignedGuildId).trim() : null);
    }

    if (allowedTabs !== null && allowedTabs !== undefined) {
        updates.push('allowed_tabs = ?');
        params.push(JSON.stringify(Array.isArray(allowedTabs) ? allowedTabs : []));
    }

    if (isAdmin !== undefined) {
        updates.push('is_admin = ?');
        params.push(isAdmin ? 1 : 0);
    }

    if (status !== undefined) {
        updates.push('status = ?');
        params.push(status === 'disabled' ? 'disabled' : 'active');
    }

    if (updates.length === 0) return true;

    params.push(Number(id));
    await pool.query(
        `UPDATE dashboard_kullanicilari SET ${updates.join(', ')} WHERE id = ?`,
        params
    );

    return true;
}

/**
 * Kullanıcıyı tamamen siler.
 */
async function kullaniciSil(id) {
    await initTablo();
    await pool.query('DELETE FROM dashboard_kullanicilari WHERE id = ?', [Number(id)]);
    return true;
}

/**
 * Tüm kullanıcıları şifreleri gizlenmiş olarak listeler.
 */
async function tumKullanicilariGetir() {
    await initTablo();
    try {
        const [rows] = await pool.query(`
            SELECT id, username, display_name, role_title, assigned_guild_id, allowed_tabs, is_admin, status, created_by, created_at, updated_at
            FROM dashboard_kullanicilari
            ORDER BY created_at DESC
        `);

        return rows.map(r => {
            let tabs = [];
            try {
                tabs = JSON.parse(r.allowed_tabs || '[]');
            } catch {
                tabs = [];
            }
            return {
                id: r.id,
                username: r.username,
                displayName: r.display_name,
                roleTitle: r.role_title,
                assignedGuildId: r.assigned_guild_id,
                allowedTabs: tabs,
                isAdmin: Boolean(r.is_admin),
                status: r.status,
                createdBy: r.created_by,
                createdAt: r.created_at,
                updatedAt: r.updated_at
            };
        });
    } catch (err) {
        console.error('[Dashboard Hesap Motoru] Liste hatası:', err.message);
        return [];
    }
}

// Otomatik başlat
initTablo();

module.exports = {
    SEKMELER_KATALOGU,
    hashPassword,
    verifyPassword,
    initTablo,
    kullaniciDogrula,
    kullaniciEkle,
    kullaniciGuncelle,
    kullaniciSil,
    tumKullanicilariGetir
};
