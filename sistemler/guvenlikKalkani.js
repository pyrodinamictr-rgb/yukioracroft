const { EMOJILER } = require('./emojiler.js');
/**
 * ==============================================================================
 * YUKIORA ENTERPRISE - GELİŞMİŞ GÜVENLİK KALKANI: CAPTCHA & HESAP YAŞI DEDEKTÖRÜ
 * ==============================================================================
 * 1. @napi-rs/canvas ile dalgalı ve parazit çizgili anti-bot grafik Captcha üretimi.
 * 2. Sahte / Alt / Yeni açılmış Discord hesaplarını (örn. 7 günden yeni) anında tespit.
 * 3. Otomatik Karantina / Şüpheli Rolü verme / Güvenlik Log bildirim mekanizması.
 */

'use strict';

const { createCanvas } = require('@napi-rs/canvas');
const { pool } = require('./veritabani');

class GuvenlikKalkani {
    constructor() {
        // userId => { code, expiresAt, attempts, guildId }
        this.bekleyenCaptchalar = new Map();
        this.varsayilanAyar = {
            captchaAktif: true,
            minHesapYasiGun: 7,
            yeniHesapAksiyonu: 'karantina', // 'karantina', 'kick', 'supheli_rol', 'log'
            supheliRolId: null,
            karantinaRolId: null,
            logKanalId: null
        };
        this.sunucuAyarlari = new Map();
        this._tabloOlustur();
    }

    async _tabloOlustur() {
        if (!pool) return;
        try {
            await pool.query(`
                CREATE TABLE IF NOT EXISTS guvenlik_kalkan_ayarlari (
                    guild_id VARCHAR(32) PRIMARY KEY,
                    captcha_aktif TINYINT DEFAULT 1,
                    min_hesap_yasi_gun INT DEFAULT 7,
                    yeni_hesap_aksiyonu VARCHAR(32) DEFAULT 'karantina',
                    supheli_rol_id VARCHAR(32) NULL,
                    karantina_rol_id VARCHAR(32) NULL,
                    log_kanal_id VARCHAR(32) NULL,
                    guncellenme_tarihi TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);
        } catch (err) {
            console.warn('[Güvenlik Kalkanı] Tablo oluşturma uyarısı:', err.message);
        }
    }

    async ayarGetir(guildId) {
        if (this.sunucuAyarlari.has(guildId)) {
            return this.sunucuAyarlari.get(guildId);
        }

        let ayar = { ...this.varsayilanAyar };
        if (pool) {
            try {
                const [rows] = await pool.query('SELECT * FROM guvenlik_kalkan_ayarlari WHERE guild_id = ?', [guildId]);
                if (rows.length > 0) {
                    const r = rows[0];
                    ayar = {
                        captchaAktif: !!r.captcha_aktif,
                        minHesapYasiGun: r.min_hesap_yasi_gun || 7,
                        yeniHesapAksiyonu: r.yeni_hesap_aksiyonu || 'karantina',
                        supheliRolId: r.supheli_rol_id || null,
                        karantinaRolId: r.karantina_rol_id || null,
                        logKanalId: r.log_kanal_id || null
                    };
                }
            } catch {}
        }

        this.sunucuAyarlari.set(guildId, ayar);
        return ayar;
    }

    async ayarKaydet(guildId, yeniAyarlar) {
        const guncel = { ...(await this.ayarGetir(guildId)), ...yeniAyarlar };
        this.sunucuAyarlari.set(guildId, guncel);

        if (pool) {
            try {
                await pool.query(`
                    INSERT INTO guvenlik_kalkan_ayarlari 
                        (guild_id, captcha_aktif, min_hesap_yasi_gun, yeni_hesap_aksiyonu, supheli_rol_id, karantina_rol_id, log_kanal_id)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        captcha_aktif = VALUES(captcha_aktif),
                        min_hesap_yasi_gun = VALUES(min_hesap_yasi_gun),
                        yeni_hesap_aksiyonu = VALUES(yeni_hesap_aksiyonu),
                        supheli_rol_id = VALUES(supheli_rol_id),
                        karantina_rol_id = VALUES(karantina_rol_id),
                        log_kanal_id = VALUES(log_kanal_id)
                `, [
                    guildId,
                    guncel.captchaAktif ? 1 : 0,
                    guncel.minHesapYasiGun,
                    guncel.yeniHesapAksiyonu,
                    guncel.supheliRolId,
                    guncel.karantinaRolId,
                    guncel.logKanalId
                ]);
            } catch (err) {
                console.error('[Güvenlik Kalkanı] Ayar kaydetme hatası:', err.message);
            }
        }
        return guncel;
    }

    /**
     * Rastgele 5 karakterli okunabilir Captcha kodu üretir
     */
    rastgeleKodUret(uzunluk = 5) {
        const karakterler = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // Karışıklığı önlemek için 0, 1, I, O çıkarıldı
        let sonuc = '';
        for (let i = 0; i < uzunluk; i++) {
            sonuc += karakterler.charAt(Math.floor(Math.random() * karakterler.length));
        }
        return sonuc;
    }

    /**
     * @napi-rs/canvas ile grafik Captcha görseli (PNG Buffer) oluşturur
     */
    async olusturCaptchaGorseli(kod) {
        const width = 340;
        const height = 120;
        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');

        // 1. Arka Plan: Koyu Siber Degrade
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#0a0d18');
        grad.addColorStop(0.5, '#121829');
        grad.addColorStop(1, '#070a12');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // 2. Siber Izgara & Parazit Çizgileri
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 9; i++) {
            ctx.strokeStyle = `rgba(0, 240, 255, ${Math.random() * 0.25 + 0.1})`;
            ctx.beginPath();
            ctx.moveTo(Math.random() * width, Math.random() * height);
            ctx.bezierCurveTo(
                Math.random() * width, Math.random() * height,
                Math.random() * width, Math.random() * height,
                Math.random() * width, Math.random() * height
            );
            ctx.stroke();
        }

        // 3. Rastgele Parazit Noktaları (Gürültü)
        for (let i = 0; i < 90; i++) {
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0, 240, 255, 0.4)' : 'rgba(168, 85, 247, 0.4)';
            ctx.beginPath();
            ctx.arc(Math.random() * width, Math.random() * height, Math.random() * 2 + 0.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // 4. Dalgalı ve Renkli Karakter Çizimi
        const colors = ['#00f0ff', '#38bdf8', '#c084fc', '#a855f7', '#34d399', '#f472b6'];
        const startX = 35;
        const charSpacing = 55;

        for (let i = 0; i < kod.length; i++) {
            const char = kod[i];
            const color = colors[i % colors.length];
            const x = startX + (i * charSpacing) + (Math.random() * 6 - 3);
            const y = 72 + (Math.random() * 12 - 6);
            const angle = (Math.random() - 0.5) * 0.4; // -12° ile +12° arası rastgele eğim

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.font = 'bold 44px Arial, sans-serif';
            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 10;
            ctx.fillText(char, 0, 0);
            ctx.restore();
        }

        // 5. Üst Çizgi (Anti-OCR Çizgisi)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(20, height / 2 + (Math.random() * 20 - 10));
        ctx.lineTo(width - 20, height / 2 + (Math.random() * 20 - 10));
        ctx.stroke();

        // 6. Çerçeve
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, width - 2, height - 2);

        return canvas.toBuffer('image/png');
    }

    /**
     * Kullanıcıya özel Captcha oturumu oluşturur
     */
    async captchaOlustur(userId, guildId) {
        const kod = this.rastgeleKodUret(5);
        const buffer = await this.olusturCaptchaGorseli(kod);

        this.bekleyenCaptchalar.set(userId, {
            code: kod.toUpperCase(),
            guildId,
            expiresAt: Date.now() + 180_000, // 3 dakika geçerli
            attempts: 0
        });

        return { code: kod, buffer };
    }

    /**
     * Kullanıcının girdiği kodu doğrular
     */
    dogrula(userId, girilenKod) {
        const session = this.bekleyenCaptchalar.get(userId);
        if (!session) {
            return { basarili: false, sebep: 'Süresi dolmuş veya Captcha bulunamadı. Lütfen yeni bir kod isteyin.' };
        }

        if (Date.now() > session.expiresAt) {
            this.bekleyenCaptchalar.delete(userId);
            return { basarili: false, sebep: 'Güvenlik kodunun süresi doldu (3 dakika).' };
        }

        session.attempts++;
        const temizKod = (girilenKod || '').trim().toUpperCase();

        if (temizKod === session.code) {
            this.bekleyenCaptchalar.delete(userId);
            return { basarili: true };
        }

        if (session.attempts >= 3) {
            this.bekleyenCaptchalar.delete(userId);
            return { basarili: false, sebep: '3 kez hatalı kod girdiniz. Lütfen yeni kod oluşturun.' };
        }

        return { basarili: false, sebep: `Hatalı güvenlik kodu! Kalan deneme hakkı: ${3 - session.attempts}` };
    }

    /**
     * Discord hesap yaşını gün bazında hesaplar
     */
    hesapYasiGun(user) {
        if (!user || !user.createdTimestamp) return 0;
        const diffMs = Date.now() - user.createdTimestamp;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    }

    /**
     * Yeni katılan üyenin hesap yaşını kontrol eder ve politika uygular
     */
    async denetleYeniUye(member) {
        const ayar = await this.ayarGetir(member.guild.id);
        const hesapYasi = this.hesapYasiGun(member.user);
        const minGun = ayar.minHesapYasiGun || 7;

        if (hesapYasi < minGun) {
            console.log(`🛡️ [Güvenlik Kalkanı] Şüpheli yeni hesap tespit edildi: ${member.user.tag} (Hesap Yaşı: ${hesapYasi} gün, Eşik: ${minGun} gün)`);
            
            const aksiyon = ayar.yeniHesapAksiyonu;

            if (aksiyon === 'karantina' && ayar.karantinaRolId) {
                try {
                    await member.roles.add(ayar.karantinaRolId);
                } catch {}
            } else if (aksiyon === 'supheli_rol' && ayar.supheliRolId) {
                try {
                    await member.roles.add(ayar.supheliRolId);
                } catch {}
            } else if (aksiyon === 'kick') {
                try {
                    await member.send(`${EMOJILER.uyari || '⚠️'} **${member.guild.name}** sunucusuna katılımınız güvenlik nedeniyle reddedildi. Sunucuya katılabilmek için hesabınızın en az ${minGun} günlük olması gerekmektedir (Hesabınız: ${hesapYasi} günlük).`).catch(() => {});
                    await member.kick(`[Güvenlik Kalkanı] Yeni hesap şüphesi (${hesapYasi} günlük).`);
                } catch {}
            }

            return {
                supheli: true,
                hesapYasi,
                minGun,
                aksiyon
            };
        }

        return { supheli: false, hesapYasi };
    }
}

const guvenlikKalkani = new GuvenlikKalkani();
module.exports = guvenlikKalkani;
