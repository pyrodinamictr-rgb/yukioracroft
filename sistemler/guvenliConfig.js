'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
    createCipheriv,
    createDecipheriv,
    createHmac,
    randomBytes,
    scryptSync,
    timingSafeEqual
} = require('node:crypto');
const dotenv = require('dotenv');

const FORMAT = 'ELYSIA_CONFIG_V1';
const ALGORITMA = 'aes-256-cbc';
const KDF = 'scrypt';
const SALT_UZUNLUGU = 32;
const IV_UZUNLUGU = 16;
const ANAHTAR_UZUNLUGU = 64;
const MAKSIMUM_CONFIG_BOYUTU = 1024 * 1024;
const SCRYPT_AYARLARI = Object.freeze({
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024
});

function gizliAnahtariBufferYap(gizliAnahtar = process.env.ELYSIA_CONFIG_KEY) {
    if (typeof gizliAnahtar !== 'string' || Buffer.byteLength(gizliAnahtar, 'utf8') < 32) {
        throw new Error('ELYSIA_CONFIG_KEY en az 32 bayt uzunluğunda olmalıdır.');
    }
    return Buffer.from(gizliAnahtar, 'utf8');
}

function altAnahtarlariTuret(gizliAnahtar, salt) {
    const anahtarMalzemesi = scryptSync(gizliAnahtar, salt, ANAHTAR_UZUNLUGU, SCRYPT_AYARLARI);
    return {
        anahtarMalzemesi,
        sifrelemeAnahtari: anahtarMalzemesi.subarray(0, 32),
        dogrulamaAnahtari: anahtarMalzemesi.subarray(32, 64)
    };
}

function dogrulamaVerisiOlustur(salt, iv, sifreliVeri) {
    return Buffer.concat([
        Buffer.from(`${FORMAT}\0${ALGORITMA}\0${KDF}\0`, 'utf8'),
        salt,
        iv,
        sifreliVeri
    ]);
}

function base64Coz(deger, alanAdi) {
    if (typeof deger !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(deger)) {
        throw new Error(`Şifreli yapılandırmadaki ${alanAdi} alanı geçersiz.`);
    }

    const sonuc = Buffer.from(deger, 'base64');
    if (sonuc.length === 0 || sonuc.toString('base64') !== deger) {
        sonuc.fill(0);
        throw new Error(`Şifreli yapılandırmadaki ${alanAdi} alanı bozuk.`);
    }
    return sonuc;
}

function configSifrele(hamConfig, gizliAnahtar = process.env.ELYSIA_CONFIG_KEY) {
    const acikVeri = Buffer.isBuffer(hamConfig)
        ? Buffer.from(hamConfig)
        : Buffer.from(String(hamConfig), 'utf8');
    if (acikVeri.length > MAKSIMUM_CONFIG_BOYUTU) {
        acikVeri.fill(0);
        throw new Error('Şifrelenecek yapılandırma izin verilen boyutu aşıyor.');
    }

    const anahtarBufferi = gizliAnahtariBufferYap(gizliAnahtar);
    const salt = randomBytes(SALT_UZUNLUGU);
    const iv = randomBytes(IV_UZUNLUGU);
    const {
        anahtarMalzemesi,
        sifrelemeAnahtari,
        dogrulamaAnahtari
    } = altAnahtarlariTuret(anahtarBufferi, salt);

    try {
        const sifreleyici = createCipheriv(ALGORITMA, sifrelemeAnahtari, iv);
        const sifreliVeri = Buffer.concat([sifreleyici.update(acikVeri), sifreleyici.final()]);
        const dogrulamaKodu = createHmac('sha256', dogrulamaAnahtari)
            .update(dogrulamaVerisiOlustur(salt, iv, sifreliVeri))
            .digest();

        const paket = {
            format: FORMAT,
            algoritma: ALGORITMA,
            kdf: KDF,
            salt: salt.toString('base64'),
            iv: iv.toString('base64'),
            veri: sifreliVeri.toString('base64'),
            hmac: dogrulamaKodu.toString('base64')
        };

        sifreliVeri.fill(0);
        dogrulamaKodu.fill(0);
        return Buffer.from(`${JSON.stringify(paket)}\n`, 'utf8');
    } finally {
        acikVeri.fill(0);
        anahtarBufferi.fill(0);
        anahtarMalzemesi.fill(0);
        salt.fill(0);
        iv.fill(0);
    }
}

function configCoz(sifreliConfig, gizliAnahtar = process.env.ELYSIA_CONFIG_KEY) {
    const paketBufferi = Buffer.isBuffer(sifreliConfig)
        ? Buffer.from(sifreliConfig)
        : Buffer.from(String(sifreliConfig), 'utf8');
    if (paketBufferi.length === 0 || paketBufferi.length > MAKSIMUM_CONFIG_BOYUTU * 2) {
        paketBufferi.fill(0);
        throw new Error('Şifreli yapılandırma boyutu geçersiz.');
    }

    let paket;
    try {
        paket = JSON.parse(paketBufferi.toString('utf8'));
    } catch {
        throw new Error('Şifreli yapılandırma biçimi geçersiz.');
    } finally {
        paketBufferi.fill(0);
    }

    if (
        !paket
        || paket.format !== FORMAT
        || paket.algoritma !== ALGORITMA
        || paket.kdf !== KDF
    ) {
        throw new Error('Şifreli yapılandırma sürümü veya algoritması desteklenmiyor.');
    }

    const salt = base64Coz(paket.salt, 'salt');
    const iv = base64Coz(paket.iv, 'iv');
    const sifreliVeri = base64Coz(paket.veri, 'veri');
    const beklenenHmac = base64Coz(paket.hmac, 'hmac');
    if (salt.length !== SALT_UZUNLUGU || iv.length !== IV_UZUNLUGU || beklenenHmac.length !== 32) {
        salt.fill(0);
        iv.fill(0);
        sifreliVeri.fill(0);
        beklenenHmac.fill(0);
        throw new Error('Şifreli yapılandırmanın kriptografik alanları geçersiz.');
    }

    const anahtarBufferi = gizliAnahtariBufferYap(gizliAnahtar);
    const {
        anahtarMalzemesi,
        sifrelemeAnahtari,
        dogrulamaAnahtari
    } = altAnahtarlariTuret(anahtarBufferi, salt);

    try {
        const hesaplananHmac = createHmac('sha256', dogrulamaAnahtari)
            .update(dogrulamaVerisiOlustur(salt, iv, sifreliVeri))
            .digest();
        const dogrulandi = hesaplananHmac.length === beklenenHmac.length
            && timingSafeEqual(hesaplananHmac, beklenenHmac);
        hesaplananHmac.fill(0);
        if (!dogrulandi) throw new Error('Şifreli yapılandırmanın bütünlük doğrulaması başarısız.');

        const cozucu = createDecipheriv(ALGORITMA, sifrelemeAnahtari, iv);
        return Buffer.concat([cozucu.update(sifreliVeri), cozucu.final()]);
    } catch (error) {
        if (error.message === 'Şifreli yapılandırmanın bütünlük doğrulaması başarısız.') throw error;
        throw new Error('Şifreli yapılandırma çözülemedi.');
    } finally {
        anahtarBufferi.fill(0);
        anahtarMalzemesi.fill(0);
        salt.fill(0);
        iv.fill(0);
        sifreliVeri.fill(0);
        beklenenHmac.fill(0);
    }
}

function guvenliConfigYukle({
    dosyaYolu = path.resolve(__dirname, '..', 'config.enc'),
    gizliAnahtar = process.env.ELYSIA_CONFIG_KEY,
    mevcutDegerleriEz = false,
    anahtariOrtamdanSil = true
} = {}) {
    const gercekDosyaYolu = path.resolve(dosyaYolu);
    const dosyaBilgisi = fs.statSync(gercekDosyaYolu);
    if (!dosyaBilgisi.isFile() || dosyaBilgisi.size <= 0 || dosyaBilgisi.size > MAKSIMUM_CONFIG_BOYUTU * 2) {
        throw new Error('config.enc geçerli bir dosya değil.');
    }

    const sifreliVeri = fs.readFileSync(gercekDosyaYolu);
    let acikVeri;
    try {
        acikVeri = configCoz(sifreliVeri, gizliAnahtar);
    } finally {
        sifreliVeri.fill(0);
    }

    try {
        const config = dotenv.parse(acikVeri);
        if (Object.prototype.hasOwnProperty.call(config, 'ELYSIA_CONFIG_KEY')) {
            throw new Error('ELYSIA_CONFIG_KEY şifreli yapılandırmanın içinde bulunamaz.');
        }

        for (const [anahtar, deger] of Object.entries(config)) {
            if (mevcutDegerleriEz || process.env[anahtar] === undefined) {
                process.env[anahtar] = deger;
            }
        }

        if (anahtariOrtamdanSil) delete process.env.ELYSIA_CONFIG_KEY;
        return Object.freeze(Object.keys(config));
    } finally {
        acikVeri.fill(0);
    }
}

module.exports = {
    configSifrele,
    configCoz,
    guvenliConfigYukle
};
