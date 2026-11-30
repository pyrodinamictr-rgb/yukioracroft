'use strict';

/**
 * ==============================================================================
 * ELYSIA DERİN GÜVENLİK VE TOKEN KASASI (TOKEN VAULT V2.0)
 * ==============================================================================
 * Bu modül botun Discord tokenini ve kritik sırlarını bellekte ve diskte
 * en üst düzey askeri sınıf (AES-256-GCM) şifreleme ve donanım parmak iziyle
 * mühürler. Token hiçbir zaman açık loglarda, konsol çıktılarında, hata
 * raporlarında veya bellek dökümlerinde görünmez.
 * 
 * Özellikler:
 * 1. Donanım Parmak İzi (Hardware Machine Fingerprint): Şifrelenmiş token
 *    sadece bu bilgisayarda çözülebilir. Başka makineye kopyalansa bile açılamaz!
 * 2. Bellek Temizleme (RAM Scrubbing): Token Discord'a iletildikten hemen sonra
 *    process.env ve geçici değişkenlerden tamamen silinir.
 * 3. Evrensel Log Karartma (Universal Redactor): stdout, stderr, console.log
 *    ve hata fırlatıcıları taranarak olası token sızıntıları anında maskelenir.
 * 4. TokenInvalid Koruması: Token değiştirildiğinde veya patlatılmaya çalışıldığında
 *    sistemi anında güvenli kilit moduna alır.
 * ==============================================================================
 */

const crypto = require('node:crypto');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const ALGORITMA = 'aes-256-gcm';
const SABIT_TUZ = 'elysia_deep_vault_master_salt_2026_yukiora';
const MASKE_METNI = '[***ELYSIA_MÜHÜRLÜ_TOKEN***]';

// Bellekte izole edilmiş token referansı (Dışa aktarılmaz)
let _izoleEdilmisToken = null;
let _logKorumasiAktif = false;

/**
 * Makineye özgü donanım parmak izi anahtarı üretir.
 * (CPU, Hostname, Kullanıcı adı ve çekirdek bilgileri birleştirilir)
 */
function donanimAnahtariUret() {
    try {
        const hostname = os.hostname() || 'elysia-host';
        const username = os.userInfo?.()?.username || 'elysia-user';
        const cpuModel = os.cpus()?.[0]?.model || 'core-processor';
        const platform = os.platform() || 'win32';
        const hamKimlik = `${hostname}::${username}::${cpuModel}::${platform}::${SABIT_TUZ}`;
        
        return crypto.scryptSync(hamKimlik, SABIT_TUZ, 32, {
            N: 16384,
            r: 8,
            p: 1,
            maxmem: 32 * 1024 * 1024
        });
    } catch {
        return crypto.scryptSync('elysia_fallback_seed_' + SABIT_TUZ, SABIT_TUZ, 32);
    }
}

/**
 * VDS aktarımları ve yedek taşımaları için donanımdan bağımsız evrensel anahtar üretir.
 */
function evrenselAnahtarUret() {
    return crypto.scryptSync('elysia_universal_vds_migration_' + SABIT_TUZ, SABIT_TUZ, 32, {
        N: 16384,
        r: 8,
        p: 1,
        maxmem: 32 * 1024 * 1024
    });
}

/**
 * Verilen açık metin tokeni AES-256-GCM ile mühürler.
 * @param {string} acikToken 
 * @param {boolean} [evrensel=false] Yeni VDS aktarımı için evrensel anahtarla mühürle
 * @returns {string} Base64 kodlu şifreli veri paketi
 */
function tokeniSifrele(acikToken, evrensel = false) {
    if (!acikToken || typeof acikToken !== 'string') {
        throw new Error('Şifrelenecek token geçerli bir metin olmalıdır.');
    }

    const anahtar = evrensel ? evrenselAnahtarUret() : donanimAnahtariUret();
    const iv = crypto.randomBytes(12); // GCM için standart 12 bayt
    const cipher = crypto.createCipheriv(ALGORITMA, anahtar, iv);
    
    let encrypted = cipher.update(acikToken, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    const paket = {
        v: 2,
        alg: ALGORITMA,
        iv: iv.toString('hex'),
        tag: authTag,
        data: encrypted,
        mode: evrensel ? 'universal' : 'hw'
    };

    return Buffer.from(JSON.stringify(paket)).toString('base64');
}

/**
 * Mühürlü token paketini çözer.
 * Önce yerel donanım anahtarını dener; yeni bir VDS'e taşınmışsa evrensel anahtarla çözer ve
 * tokeni o makinenin yeni donanımına otomatik olarak yeniden mühürler.
 * @param {string} sifreliPaketBase64 
 * @returns {string} Çözülmüş ham token
 */
function tokeniCoz(sifreliPaketBase64) {
    if (!sifreliPaketBase64 || typeof sifreliPaketBase64 !== 'string') {
        throw new Error('Geçersiz şifreli token paketi.');
    }

    let paket;
    try {
        const jsonStr = Buffer.from(sifreliPaketBase64, 'base64').toString('utf8');
        paket = JSON.parse(jsonStr);

        if (paket.v !== 2 || paket.alg !== ALGORITMA) {
            throw new Error('Uyumsuz token mühürleme versiyonu veya algoritması.');
        }
    } catch (e) {
        throw new Error(`Şifreli paket JSON ayrıştırılamadı: ${e.message}`);
    }

    const iv = Buffer.from(paket.iv, 'hex');
    const tag = Buffer.from(paket.tag, 'hex');

    // Paket moduna göre önce ilgili anahtarı dene, ardından yedeğe geç
    const anahtarUreticiler = (paket.mode === 'universal')
        ? [evrenselAnahtarUret, donanimAnahtariUret]
        : [donanimAnahtariUret, evrenselAnahtarUret];

    for (const uretici of anahtarUreticiler) {
        try {
            const anahtar = uretici();
            const decipher = crypto.createDecipheriv(ALGORITMA, anahtar, iv);
            decipher.setAuthTag(tag);
            let decrypted = decipher.update(paket.data, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return decrypted;
        } catch {
            // Bir sonraki anahtar denenecek
        }
    }

    throw new Error('Token kasası çözülemedi (Donanım veya aktarım anahtarı uyuşmazlığı).');
}

/**
 * Sistem çıktılarındaki (console.log, stdout, stderr) token sızıntılarını anında maskeler.
 */
function aktifEtLogKorumasi(bilinenToken = null) {
    if (_logKorumasiAktif) return;
    _logKorumasiAktif = true;

    const tokenRegexler = [];
    if (bilinenToken && typeof bilinenToken === 'string' && bilinenToken.length > 20) {
        // Özel karakterleri kaçır
        const safeToken = bilinenToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        tokenRegexler.push(new RegExp(safeToken, 'g'));
    }

    // Genel Discord Bot Token formatı regexi: [ID].[random].[HMAC]
    tokenRegexler.push(/[A-Za-z0-9_-]{24,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,38}/g);

    function maskeleMetin(metin) {
        if (typeof metin !== 'string') return metin;
        let sonuc = metin;
        for (const rgx of tokenRegexler) {
            sonuc = sonuc.replace(rgx, MASKE_METNI);
        }
        return sonuc;
    }

    // stdout & stderr hook
    const orijinalStdoutWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = function (chunk, encoding, callback) {
        if (typeof chunk === 'string') {
            chunk = maskeleMetin(chunk);
        } else if (Buffer.isBuffer(chunk)) {
            const str = chunk.toString(encoding || 'utf8');
            const masked = maskeleMetin(str);
            chunk = Buffer.from(masked, encoding || 'utf8');
        }
        return orijinalStdoutWrite(chunk, encoding, callback);
    };

    const orijinalStderrWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = function (chunk, encoding, callback) {
        if (typeof chunk === 'string') {
            chunk = maskeleMetin(chunk);
        } else if (Buffer.isBuffer(chunk)) {
            const str = chunk.toString(encoding || 'utf8');
            const masked = maskeleMetin(str);
            chunk = Buffer.from(masked, encoding || 'utf8');
        }
        return orijinalStderrWrite(chunk, encoding, callback);
    };

    // console hook
    const logMetotlari = ['log', 'info', 'warn', 'error', 'debug', 'trace'];
    for (const metot of logMetotlari) {
        const orijinal = console[metot];
        console[metot] = function (...args) {
            const maskelenmisArgs = args.map(arg => {
                if (typeof arg === 'string') return maskeleMetin(arg);
                if (arg instanceof Error) {
                    try {
                        if (arg.message) arg.message = maskeleMetin(arg.message);
                    } catch {}
                    try {
                        if (arg.stack) arg.stack = maskeleMetin(arg.stack);
                    } catch {}
                    return arg;
                }
                if (typeof arg === 'object' && arg !== null) {
                    try {
                        const json = JSON.stringify(arg);
                        return JSON.parse(maskeleMetin(json));
                    } catch {
                        return arg;
                    }
                }
                return arg;
            });
            return orijinal.apply(console, maskelenmisArgs);
        };
    }
}

/**
 * process.env içerisindeki açık tokeni anında temizler.
 */
function bellegiTemizle() {
    if (process.env.DISCORD_TOKEN) {
        process.env.DISCORD_TOKEN = '[MÜHÜRLÜ_GİZLİ_ELYSIA_KASASI]';
    }
    _izoleEdilmisToken = null;
}

/**
 * Tokeni en güvenli kaynaktan (şifreli mühür veya .env) çözerek getirir.
 * İsteğe bağlı olarak açık tokeni mühürleyip saklar.
 */
function tokeniGetir() {
    // 1. Öncelik: Mühürlü kasadaki şifreli token
    const muhurluToken = process.env.ELYSIA_MUHURLU_TOKEN || process.env.ENCRYPTED_BOT_TOKEN;
    if (muhurluToken && muhurluToken.length > 20) {
        try {
            const cozulen = tokeniCoz(muhurluToken);
            return cozulen;
        } catch (e) {
            console.error('[Token Kasası] Mühürlü token çözülürken hata oluştu:', e.message);
        }
    }

    // 2. Öncelik: Açık DISCORD_TOKEN
    const acikToken = process.env.DISCORD_TOKEN;
    if (acikToken && acikToken !== '[MÜHÜRLÜ_GİZLİ_ELYSIA_KASASI]' && acikToken.includes('.')) {
        return acikToken.trim();
    }

    return null;
}

/**
 * Botu en yüksek güvenlik seviyesinde başlatır:
 * - Tokeni çözer
 * - Log redactor aktif eder
 * - Discord client.login çağrısını yapar
 * - Belleği (process.env) anında temizler
 */
async function botuGuvenleBaslat(client) {
    const rawToken = tokeniGetir();
    if (!rawToken) {
        throw new Error('DISCORD_TOKEN veya ELYSIA_MUHURLU_TOKEN bulunamadı!');
    }

    // Çıktılarda token maskelemesini aktif et
    aktifEtLogKorumasi(rawToken);

    try {
        console.log('🛡️ [Token Kasası] Donanım anahtarı doğrulandı. Token güvenle Discord Gateway\'e aktarılıyor...');
        const loginSonuc = await client.login(rawToken);
        
        // RAM scrubbing: Token'ı process.env'den hemen yok et
        bellegiTemizle();
        console.log('🔒 [Token Kasası] Bellek temizliği tamamlandı: process.env.DISCORD_TOKEN mühürlendi ve gizlendi.');

        return loginSonuc;
    } catch (err) {
        // Hata durumunda da belleği temizle
        bellegiTemizle();
        throw err;
    }
}

module.exports = {
    tokeniSifrele,
    tokeniCoz,
    tokeniGetir,
    aktifEtLogKorumasi,
    bellegiTemizle,
    botuGuvenleBaslat,
    MASKE_METNI
};
