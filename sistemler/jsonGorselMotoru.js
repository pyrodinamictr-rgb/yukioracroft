const dns = require('node:dns').promises;
const net = require('node:net');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { Agent, request } = require('undici');
const { EMOJILER } = require('./emojiler.js');

const AZAMI_JSON_UZUNLUGU = 4_000;
const AZAMI_ISLEM = 50;
const AZAMI_RESIM_BAYT = 5 * 1024 * 1024;
const AZAMI_RESIM_BOYUTU = 4_096;
const AZAMI_RESIM_PIKSELI = 16_000_000;

const KATEGORILER = Object.freeze({
    rank: Object.freeze({ ad: 'Seviye Kartı', genislik: 1000, yukseklik: 300 }),
    hosgeldin: Object.freeze({ ad: 'Hoş Geldin Görseli', genislik: 1024, yukseklik: 450 }),
    seviye_atlama: Object.freeze({ ad: 'Seviye Atlama Duyurusu', genislik: 800, yukseklik: 250 })
});

const VARSAYILAN_JSONLAR = Object.freeze({
    rank: Object.freeze([
        { islem: 'arkaplan', renk: '#111827' },
        { islem: 'avatar', x: 38, y: 55, boyut: 175, yuvarlak: true },
        { islem: 'metin', icerik: '{isim}', x: 245, y: 105, renk: '#FFFFFF', font: 'bold 42px Arial' },
        { islem: 'metin', icerik: 'Seviye {seviye} • Sıra #{sira}', x: 245, y: 158, renk: '#C4B5FD', font: 'bold 27px Arial' },
        { islem: 'metin', icerik: '{xp} / {hedefXp} XP', x: 245, y: 207, renk: '#CBD5E1', font: '26px Arial' },
        { islem: 'xp_bari', x: 245, y: 235, genislik: 700, yukseklik: 20, dolu_renk: '#8B5CF6', bos_renk: '#374151' }
    ]),
    hosgeldin: Object.freeze([
        { islem: 'arkaplan', renk: '#0F172A' },
        { islem: 'avatar', x: 72, y: 112, boyut: 220, yuvarlak: true },
        { islem: 'metin', icerik: 'Hoş geldin, {isim}!', x: 340, y: 175, renk: '#FFFFFF', font: 'bold 50px Arial' },
        { islem: 'metin', icerik: '{sunucuAdi}', x: 340, y: 235, renk: '#C4B5FD', font: 'bold 31px Arial' },
        { islem: 'metin', icerik: 'Artık {uyeSayisi} kişiyiz.', x: 340, y: 290, renk: '#CBD5E1', font: '29px Arial' }
    ]),
    seviye_atlama: Object.freeze([
        { islem: 'arkaplan', renk: '#111827' },
        { islem: 'avatar', x: 28, y: 35, boyut: 180, yuvarlak: true },
        { islem: 'metin', icerik: 'SEVİYE ATLADIN!', x: 245, y: 82, renk: '#FBBF24', font: 'bold 38px Arial' },
        { islem: 'metin', icerik: '{isim}', x: 245, y: 135, renk: '#FFFFFF', font: 'bold 31px Arial' },
        { islem: 'metin', icerik: '{eskiSeviye}  →  {yeniSeviye}', x: 245, y: 193, renk: '#A78BFA', font: 'bold 35px Arial' }
    ])
});

function motorHatasi(kod, mesaj) {
    const hata = new Error(mesaj);
    hata.code = kod;
    return hata;
}

function kategoriyiGetir(kategori) {
    const ayar = KATEGORILER[kategori];
    if (!ayar) throw motorHatasi('GORSEL_JSON_KATEGORI', 'Geçersiz görsel kategorisi.');
    return ayar;
}

function jsonuDogrula(girdi) {
    let islemler;
    try {
        if (typeof girdi === 'string') {
            if (!girdi.trim() || girdi.length > AZAMI_JSON_UZUNLUGU) throw new Error('uzunluk');
            islemler = JSON.parse(girdi);
        } else {
            islemler = girdi;
        }
    } catch {
        throw motorHatasi('GORSEL_JSON_FORMAT', 'Geçersiz JSON formatı.');
    }
    if (!Array.isArray(islemler) || islemler.length === 0 || islemler.length > AZAMI_ISLEM) {
        throw motorHatasi('GORSEL_JSON_FORMAT', `JSON kökü 1-${AZAMI_ISLEM} işlem içeren bir dizi olmalıdır.`);
    }
    const izinli = new Set(['arkaplan', 'metin', 'avatar', 'xp_bari']);
    for (const islem of islemler) {
        if (!islem || typeof islem !== 'object' || Array.isArray(islem) || !izinli.has(islem.islem)) {
            throw motorHatasi('GORSEL_JSON_ISLEM', 'Desteklenmeyen veya geçersiz JSON işlemi.');
        }
    }
    return islemler;
}

function ornekJsonGetir(kategori) {
    kategoriyiGetir(kategori);
    return JSON.stringify(VARSAYILAN_JSONLAR[kategori], null, 2);
}

function ornekVeriOlustur(kategori, avatar = null) {
    const boyut = kategoriyiGetir(kategori);
    if (kategori === 'rank') {
        return { isim: 'Test Kullanıcısı', avatar, seviye: 12, xp: 2450, hedefXp: 3200, sira: 7, ...boyut };
    }
    if (kategori === 'hosgeldin') {
        return { isim: 'Test Kullanıcısı', avatar, sunucuAdi: 'Yukiora Topluluğu', uyeSayisi: 1337, ...boyut };
    }
    return { isim: 'Test Kullanıcısı', avatar, yeniSeviye: 13, eskiSeviye: 12, ...boyut };
}

function veriyiHazirla(kategori, veri = {}) {
    const boyut = kategoriyiGetir(kategori);
    const sonuc = Object.create(null);
    for (const [anahtar, deger] of Object.entries({ ...ornekVeriOlustur(kategori), ...veri })) {
        if (['string', 'number', 'boolean'].includes(typeof deger) || deger === null) sonuc[anahtar] = deger;
    }
    sonuc.genislik = boyut.genislik;
    sonuc.yukseklik = boyut.yukseklik;
    return Object.freeze(sonuc);
}

function sayiyiSinirla(deger, asgari, azami, alan) {
    const sayi = Number(deger);
    if (!Number.isFinite(sayi)) throw motorHatasi('GORSEL_JSON_DEGER', `${alan} geçerli bir sayı olmalıdır.`);
    return Math.min(azami, Math.max(asgari, sayi));
}

function rengiDogrula(renk, alan = 'Renk') {
    const metin = String(renk || '').trim();
    if (!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?(?:[0-9a-f]{2})?$/i.test(metin)) {
        throw motorHatasi('GORSEL_JSON_RENK', `${alan} geçerli bir HEX renk olmalıdır.`);
    }
    return metin;
}

function fontuDogrula(font) {
    const eslesme = /^(?:(normal|bold|[1-9]00)\s+)?(\d{1,3})px\s+(Arial|sans-serif|serif|monospace)$/i.exec(String(font || '').trim());
    if (!eslesme) throw motorHatasi('GORSEL_JSON_FONT', 'Font örneğin `30px Arial` biçiminde olmalıdır.');
    const agirlik = eslesme[1] || 'normal';
    const boyut = Math.min(120, Math.max(8, Number(eslesme[2])));
    return `${agirlik} ${boyut}px ${eslesme[3]}`;
}

function metniIsle(sablon, veri) {
    return String(sablon || '').slice(0, 500).replace(/\{([a-zA-Z0-9_]+)\}/g, (eslesme, anahtar) => {
        const deger = veri[anahtar];
        return ['string', 'number', 'boolean'].includes(typeof deger) ? String(deger) : eslesme;
    });
}

function ozelIpv4Mu(adres) {
    const [a, b] = adres.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224
        || (a === 100 && b >= 64 && b <= 127)
        || (a === 169 && b === 254)
        || (a === 172 && b >= 16 && b <= 31)
        || (a === 192 && (b === 0 || b === 168))
        || (a === 198 && (b === 18 || b === 19));
}

function ozelIpMi(adres) {
    if (net.isIPv4(adres)) return ozelIpv4Mu(adres);
    if (!net.isIPv6(adres)) return true;
    const kucuk = adres.toLowerCase();
    if (kucuk.startsWith('::ffff:')) return ozelIpv4Mu(kucuk.slice(7));
    return kucuk === '::' || kucuk === '::1' || kucuk.startsWith('fc') || kucuk.startsWith('fd')
        || /^fe[89ab]/.test(kucuk) || kucuk.startsWith('ff') || kucuk.startsWith('2001:db8');
}

async function guvenliAdresiCoz(hostname) {
    if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
        throw motorHatasi('GORSEL_JSON_URL', 'Yerel ağ adresleri kullanılamaz.');
    }
    const dogrudanIp = net.isIP(hostname);
    const adresler = dogrudanIp
        ? [{ address: hostname, family: dogrudanIp }]
        : await dns.lookup(hostname, { all: true, verbatim: true });
    if (!adresler.length || adresler.some(kayit => ozelIpMi(kayit.address))) {
        throw motorHatasi('GORSEL_JSON_URL', 'Özel veya çözümlenemeyen ağ adresleri kullanılamaz.');
    }
    return adresler[0];
}

function resimBoyutunuOku(buffer) {
    if (buffer.length >= 24 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
        return { genislik: buffer.readUInt32BE(16), yukseklik: buffer.readUInt32BE(20), tur: 'png' };
    }
    if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
        let konum = 2;
        while (konum + 9 < buffer.length) {
            if (buffer[konum] !== 0xff) { konum += 1; continue; }
            const isaret = buffer[konum + 1];
            const uzunluk = buffer.readUInt16BE(konum + 2);
            if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(isaret)) {
                return { genislik: buffer.readUInt16BE(konum + 7), yukseklik: buffer.readUInt16BE(konum + 5), tur: 'jpeg' };
            }
            if (uzunluk < 2) break;
            konum += uzunluk + 2;
        }
    }
    throw motorHatasi('GORSEL_JSON_RESIM', 'Yalnızca geçerli PNG veya JPEG resimleri desteklenir.');
}

async function resimBufferiniGetir(url, yalnizcaDiscord = false) {
    let adres;
    try { adres = new URL(String(url || '')); } catch { throw motorHatasi('GORSEL_JSON_URL', 'Geçersiz resim URL’si.'); }
    if (adres.protocol !== 'https:' || adres.username || adres.password) {
        throw motorHatasi('GORSEL_JSON_URL', 'Resim URL’si kimlik bilgisi içermeyen HTTPS olmalıdır.');
    }
    const alan = adres.hostname.toLowerCase();
    if (yalnizcaDiscord && !['cdn.discordapp.com', 'media.discordapp.net'].some(izinli => alan === izinli || alan.endsWith(`.${izinli}`))) {
        return null;
    }
    const cozum = await guvenliAdresiCoz(alan);
    const dispatcher = new Agent({
        connect: {
            lookup(_hostname, opts, callback) {
                if (typeof opts === 'function') {
                    callback = opts;
                    opts = {};
                }
                if (opts?.all) {
                    callback(null, [cozum]);
                } else {
                    callback(null, cozum.address, cozum.family);
                }
            }
        }
    });
    try {
        const yanit = await request(adres, {
            method: 'GET',
            maxRedirections: 0,
            headersTimeout: 3_000,
            bodyTimeout: 3_000,
            dispatcher
        });
        if (yanit.statusCode !== 200 || !/^image\/(?:png|jpe?g)(?:;|$)/i.test(String(yanit.headers['content-type'] || ''))) {
            yanit.body.destroy();
            throw motorHatasi('GORSEL_JSON_RESIM', 'Resim indirilemedi veya biçimi desteklenmiyor.');
        }
        const bildirilenBoyut = Number(yanit.headers['content-length'] || 0);
        if (bildirilenBoyut > AZAMI_RESIM_BAYT) {
            yanit.body.destroy();
            throw motorHatasi('GORSEL_JSON_RESIM', 'Resim dosyası çok büyük.');
        }
        const parcalar = [];
        let toplam = 0;
        for await (const parca of yanit.body) {
            toplam += parca.length;
            if (toplam > AZAMI_RESIM_BAYT) {
                yanit.body.destroy();
                throw motorHatasi('GORSEL_JSON_RESIM', 'Resim dosyası çok büyük.');
            }
            parcalar.push(parca);
        }
        const buffer = Buffer.concat(parcalar);
        const boyut = resimBoyutunuOku(buffer);
        if (boyut.genislik > AZAMI_RESIM_BOYUTU || boyut.yukseklik > AZAMI_RESIM_BOYUTU
            || boyut.genislik * boyut.yukseklik > AZAMI_RESIM_PIKSELI) {
            throw motorHatasi('GORSEL_JSON_RESIM', 'Resim çözünürlüğü güvenli sınırı aşıyor.');
        }
        return buffer;
    } finally {
        await dispatcher.close().catch(error => console.warn('[UYARI - jsonGorselMotoru dispatcher kapatılamadı]', error.message));
    }
}

async function resmiYukle(url, yalnizcaDiscord = false) {
    const buffer = await resimBufferiniGetir(url, yalnizcaDiscord);
    return buffer ? loadImage(buffer) : null;
}

async function tasarimiOlustur({ kategori, json, veri = {}, avatarUrl = null }) {
    console.log("[MOTOR-1] Motor fonksiyonu tetiklendi, Canvas oluşturuluyor...");
    try {
        const boyut = kategoriyiGetir(kategori);
        console.log("[MOTOR-2] JSON verisi ayrıştırılıyor (Parse)...");
        const islemler = jsonuDogrula(json);
        const guvenliVeri = veriyiHazirla(kategori, veri);
        const canvas = createCanvas(boyut.genislik, boyut.yukseklik);
        const ctx = canvas.getContext('2d');
        console.log("[MOTOR-3] Avatar/Arkaplan resimleri yükleniyor...");
        let avatar = null;
        try {
            avatar = await resmiYukle(avatarUrl, true);
        } catch (error) {
            console.warn('[UYARI - jsonGorselMotoru avatar yüklenemedi]', error.message);
        }
        console.log("[MOTOR-4] Resimler yüklendi, Canvas çizim döngüsü başlıyor...");
        let indirilenArkaplan = 0;

    for (const komut of islemler) {
        switch (komut.islem) {
            case 'arkaplan': {
                const kaynak = String(komut.resim_url || komut.renk || '').trim();
                if (/^https:\/\//i.test(kaynak)) {
                    if (++indirilenArkaplan > 3) throw motorHatasi('GORSEL_JSON_RESIM', 'En fazla 3 arka plan resmi kullanılabilir.');
                    let resim = null;
                    try {
                        resim = await resmiYukle(kaynak);
                    } catch (error) {
                        console.warn('[UYARI - jsonGorselMotoru arka plan yüklenemedi]', error.message);
                    }
                    if (resim) {
                        const oran = Math.max(boyut.genislik / resim.width, boyut.yukseklik / resim.height);
                        const genislik = resim.width * oran;
                        const yukseklik = resim.height * oran;
                        ctx.drawImage(resim, (boyut.genislik - genislik) / 2, (boyut.yukseklik - yukseklik) / 2, genislik, yukseklik);
                    } else {
                        ctx.fillStyle = '#1F2937';
                        ctx.fillRect(0, 0, boyut.genislik, boyut.yukseklik);
                    }
                } else {
                    ctx.fillStyle = rengiDogrula(kaynak, 'Arka plan rengi');
                    ctx.fillRect(0, 0, boyut.genislik, boyut.yukseklik);
                }
                break;
            }
            case 'metin': {
                const x = sayiyiSinirla(komut.x, -boyut.genislik, boyut.genislik * 2, 'Metin x');
                const y = sayiyiSinirla(komut.y, -boyut.yukseklik, boyut.yukseklik * 2, 'Metin y');
                ctx.fillStyle = rengiDogrula(komut.renk, 'Metin rengi');
                ctx.font = fontuDogrula(komut.font);
                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                // Discord custom emoji mention (<:name:id> / <a:name:id>) metin olarak Canvas'a yazılmaz; varsa CDN'den ikon çizilir
                const hamMetin = metniIsle(komut.icerik, guvenliVeri);
                const ilkEmoji = hamMetin.match(/<a?:[a-zA-Z0-9_]+:(\d{17,20})>/);
                const temizMetin = hamMetin.replace(/<a?:[a-zA-Z0-9_]+:\d{17,20}>/g, '').trim();
                let metinX = x;
                if (ilkEmoji) {
                    try {
                        const emojiImg = await resmiYukle(`https://cdn.discordapp.com/emojis/${ilkEmoji[1]}.png?size=64`);
                        const fontPx = parseInt(String(komut.font || '28').match(/\d+/)?.[0] || '28', 10);
                        ctx.drawImage(emojiImg, metinX, y - fontPx * 0.85, fontPx, fontPx);
                        metinX += fontPx + 8;
                    } catch {}
                }
                ctx.fillText(temizMetin, metinX, y, boyut.genislik * 1.5);
                break;
            }
            case 'avatar': {
                const x = sayiyiSinirla(komut.x, -boyut.genislik, boyut.genislik * 2, 'Avatar x');
                const y = sayiyiSinirla(komut.y, -boyut.yukseklik, boyut.yukseklik * 2, 'Avatar y');
                const avatarBoyutu = sayiyiSinirla(komut.boyut, 16, Math.min(boyut.genislik, boyut.yukseklik), 'Avatar boyutu');
                ctx.save();
                if (komut.yuvarlak === true) {
                    ctx.beginPath();
                    ctx.arc(x + avatarBoyutu / 2, y + avatarBoyutu / 2, avatarBoyutu / 2, 0, Math.PI * 2);
                    ctx.clip();
                }
                if (avatar) ctx.drawImage(avatar, x, y, avatarBoyutu, avatarBoyutu);
                else {
                    ctx.fillStyle = '#334155';
                    ctx.fillRect(x, y, avatarBoyutu, avatarBoyutu);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = `bold ${Math.max(16, Math.floor(avatarBoyutu * 0.38))}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(String(guvenliVeri.isim || '?').slice(0, 1).toUpperCase(), x + avatarBoyutu / 2, y + avatarBoyutu / 2);
                }
                ctx.restore();
                break;
            }
            case 'xp_bari': {
                const x = sayiyiSinirla(komut.x, -boyut.genislik, boyut.genislik * 2, 'XP barı x');
                const y = sayiyiSinirla(komut.y, -boyut.yukseklik, boyut.yukseklik * 2, 'XP barı y');
                const genislik = sayiyiSinirla(komut.genislik, 1, boyut.genislik * 2, 'XP barı genişliği');
                const yukseklik = sayiyiSinirla(komut.yukseklik, 1, boyut.yukseklik, 'XP barı yüksekliği');
                const hedefXp = Number(guvenliVeri.hedefXp) || 0;
                const oran = Math.max(0, Math.min(1, hedefXp > 0 ? Number(guvenliVeri.xp || 0) / hedefXp : 0));
                ctx.fillStyle = rengiDogrula(komut.bos_renk, 'XP barı boş rengi');
                ctx.fillRect(x, y, genislik, yukseklik);
                ctx.fillStyle = rengiDogrula(komut.dolu_renk, 'XP barı dolu rengi');
                ctx.fillRect(x, y, genislik * oran, yukseklik);
                break;
            }
            default:
                throw motorHatasi('GORSEL_JSON_ISLEM', 'Desteklenmeyen JSON işlemi.');
        }
    }

        ctx.save();
        ctx.resetTransform?.();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.50)';
        ctx.font = 'bold 18px Arial';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Powered by Yukiora', 14, boyut.yukseklik - 12);
        ctx.restore();
        console.log("[MOTOR-5] Çizim bitti, PNG Buffer'a çevriliyor (encode)...");
        const png = await canvas.encode('png');
        if (!Buffer.isBuffer(png)) {
            throw motorHatasi('GORSEL_JSON_BUFFER', 'Canvas encode işlemi geçerli bir Buffer döndürmedi.');
        }
        console.log("[MOTOR-6] Buffer oluşturuldu, başarıyla return ediliyor.");
        return png;
    } catch (error) {
        console.error("[MOTOR-HATA] Görsel motorunda hata:", error);
        throw error;
    }
}

async function modernRankKartiCiz({
    isim = 'Yukiora Traveler',
    seviye = 1,
    sira = 1,
    currentXp = 0,
    requiredXp = 100,
    toplamXp = 0,
    mesajSayisi = 0,
    sesSuresiDk = 0,
    avatarUrl = null
}) {
    const W = 1000;
    const H = 300;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // 1. Arka Plan: Derin Uzay & Gradyan
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#090D16');
    bgGrad.addColorStop(0.5, '#0F172A');
    bgGrad.addColorStop(1, '#0B0F19');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Arka Plan Işık Efektleri (Radial Glow)
    const glow1 = ctx.createRadialGradient(150, 150, 20, 150, 150, 250);
    glow1.addColorStop(0, 'rgba(99, 102, 241, 0.22)');
    glow1.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(850, 150, 20, 850, 150, 300);
    glow2.addColorStop(0, 'rgba(168, 85, 247, 0.18)');
    glow2.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // 3. Ana Cam Kart (Glassmorphism)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(18, 18, W - 36, H - 36, 22);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.stroke();
    ctx.restore();

    // 4. Avatar Çizimi & Parlayan Halka
    const avX = 52;
    const avY = 48;
    const avSize = 170;
    const avCenter = avX + avSize / 2;

    // Avatar Dış Halka Gradyanı
    ctx.save();
    const ringGrad = ctx.createLinearGradient(avX, avY, avX + avSize, avY + avSize);
    if (sira === 1) {
        ringGrad.addColorStop(0, '#F59E0B');
        ringGrad.addColorStop(0.5, '#FBBF24');
        ringGrad.addColorStop(1, '#D97706');
    } else {
        ringGrad.addColorStop(0, '#06B6D4');
        ringGrad.addColorStop(0.5, '#6366F1');
        ringGrad.addColorStop(1, '#A855F7');
    }

    ctx.beginPath();
    ctx.arc(avCenter, avCenter, avSize / 2 + 5, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = ringGrad;
    ctx.shadowColor = sira === 1 ? 'rgba(245, 158, 11, 0.55)' : 'rgba(99, 102, 241, 0.55)';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();

    // Avatar Resmi veya Fallback
    ctx.save();
    ctx.beginPath();
    ctx.arc(avCenter, avCenter, avSize / 2, 0, Math.PI * 2);
    ctx.clip();

    let avatarImg = null;
    if (avatarUrl) {
        try {
            const buf = await resimBufferiniGetir(avatarUrl, true);
            if (buf) avatarImg = await loadImage(buf);
        } catch {}
    }

    if (avatarImg) {
        ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
    } else {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(avX, avY, avSize, avSize);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 64px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isim.charAt(0).toUpperCase(), avCenter, avCenter);
    }
    ctx.restore();

    // 5. Seviye Hapı (Level Pill - Avatar Altı)
    ctx.save();
    const pillW = 100;
    const pillH = 30;
    const pillX = avCenter - pillW / 2;
    const pillY = avY + avSize - 18;

    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 15);
    const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY);
    pillGrad.addColorStop(0, '#6366F1');
    pillGrad.addColorStop(1, '#A855F7');
    ctx.fillStyle = pillGrad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`LVL ${seviye}`, avCenter, pillY + pillH / 2);
    ctx.restore();

    // 6. Başlık & Kullanıcı Adı
    const textStartX = 265;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const gorunenIsim = isim.length > 16 ? isim.slice(0, 16) + '...' : isim;
    ctx.fillText(gorunenIsim, textStartX, 70);

    // Unvan Rozeti (Prestige Title)
    let unvan = 'Acemi';
    let unvanRenk = '#94A3B8';
    if (seviye >= 50) { unvan = 'Efsanevi Master'; unvanRenk = '#38BDF8'; }
    else if (seviye >= 30) { unvan = 'Grandmaster'; unvanRenk = '#FBBF24'; }
    else if (seviye >= 20) { unvan = 'Elit Sampiyon'; unvanRenk = '#C084FC'; }
    else if (seviye >= 10) { unvan = 'Kidemli Sovalye'; unvanRenk = '#34D399'; }
    else if (seviye >= 5) { unvan = 'Savasci'; unvanRenk = '#F472B6'; }

    ctx.font = 'bold 15px Arial';
    const isimGenislik = ctx.measureText(gorunenIsim).width;
    const unvanX = textStartX + isimGenislik + 20;

    if (unvanX < 760) {
        ctx.beginPath();
        ctx.roundRect(unvanX, 54, 150, 28, 14);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.stroke();

        ctx.fillStyle = unvanRenk;
        ctx.fillText(unvan, unvanX + 16, 69);
    }
    ctx.restore();

    // 7. Sıralama Rozeti (Top Right)
    ctx.save();
    const rankPillW = 140;
    const rankPillH = 46;
    const rankPillX = W - 45 - rankPillW;
    const rankPillY = 48;

    ctx.beginPath();
    ctx.roundRect(rankPillX, rankPillY, rankPillW, rankPillH, 14);
    if (sira === 1) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
    } else if (sira <= 3) {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.18)';
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.6)';
    } else {
        ctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.4)';
    }
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = sira === 1 ? '#FBBF24' : (sira <= 3 ? '#E879F9' : '#A5B4FC');
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`SIRA #${sira || '-'}`, rankPillX + rankPillW / 2, rankPillY + rankPillH / 2);
    ctx.restore();

    // 8. İstatistik Kutucukları (Stat Badges)
    const statY = 115;
    const statW = 215;
    const statH = 48;

    const sesSaat = Math.floor(sesSuresiDk / 60);
    const sesDk = sesSuresiDk % 60;
    const sesMetni = sesSaat > 0 ? `${sesSaat}s ${sesDk}d` : `${sesDk} dk`;

    const stats = [
        { etiket: 'Mesaj:', deger: `${mesajSayisi.toLocaleString('tr-TR')}` },
        { etiket: 'Ses:', deger: sesMetni },
        { etiket: 'Toplam:', deger: `${toplamXp.toLocaleString('tr-TR')} XP` }
    ];

    stats.forEach((st, idx) => {
        const sX = textStartX + idx * (statW + 18);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(sX, statY, statW, statH, 12);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.stroke();

        ctx.font = '16px Arial';
        ctx.fillStyle = '#94A3B8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(st.etiket, sX + 16, statY + statH / 2);

        ctx.font = 'bold 16px Arial';
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'right';
        ctx.fillText(st.deger, sX + statW - 14, statY + statH / 2);
        ctx.restore();
    });

    // 9. XP Barı ve İlerleme Metinleri
    const barX = textStartX;
    const barY = 216;
    const barW = 680;
    const barH = 22;
    const ratio = Math.max(0, Math.min(1, requiredXp > 0 ? currentXp / requiredXp : 0));
    const yuzde = Math.floor(ratio * 100);

    // Üst Bilgi Satırı
    ctx.save();
    ctx.font = 'bold 15px Arial';
    ctx.fillStyle = '#A5B4FC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Ilerleme: %${yuzde}`, barX, barY - 8);

    ctx.fillStyle = '#CBD5E1';
    ctx.textAlign = 'right';
    ctx.fillText(`${currentXp.toLocaleString('tr-TR')} / ${requiredXp.toLocaleString('tr-TR')} XP`, barX + barW, barY - 8);
    ctx.restore();

    // Bar Arka Planı
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 11);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    // Bar Dolu Kısmı
    if (ratio > 0.01) {
        const fillW = Math.max(22, barW * ratio);
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, 11);
        const fillGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
        fillGrad.addColorStop(0, '#06B6D4');
        fillGrad.addColorStop(0.5, '#6366F1');
        fillGrad.addColorStop(1, '#A855F7');
        ctx.fillStyle = fillGrad;
        ctx.shadowColor = 'rgba(99, 102, 241, 0.6)';
        ctx.shadowBlur = 10;
        ctx.fill();
    }
    ctx.restore();

    // 10. Footer
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Yukiora Enterprise Level System', 32, H - 24);
    ctx.restore();

    const png = await canvas.encode('png');
    return png;
}

async function tasarimiVarsayilanlaOlustur({ kategori, ozelJson = null, premiumMu = true, veri = {}, avatarUrl = null }) {
    const ozelAktif = typeof ozelJson === 'string' && ozelJson.trim().length > 0;
    if (ozelAktif) {
        try {
            return {
                png: await tasarimiOlustur({ kategori, json: ozelJson, veri, avatarUrl }),
                ozelTasarim: true,
                ozelHata: null
            };
        } catch (ozelHata) {
            if (kategori === 'rank') {
                try {
                    const png = await modernRankKartiCiz({
                        isim: veri.isim,
                        seviye: veri.seviye,
                        sira: veri.sira,
                        currentXp: veri.xp,
                        requiredXp: veri.hedefXp,
                        toplamXp: veri.toplamXp,
                        mesajSayisi: veri.mesajSayisi,
                        sesSuresiDk: veri.sesSuresiDk,
                        avatarUrl
                    });
                    return { png, ozelTasarim: false, ozelHata };
                } catch {}
            }
            return {
                png: await tasarimiOlustur({ kategori, json: ornekJsonGetir(kategori), veri, avatarUrl }),
                ozelTasarim: false,
                ozelHata
            };
        }
    }

    if (kategori === 'rank') {
        try {
            const png = await modernRankKartiCiz({
                isim: veri.isim,
                seviye: veri.seviye,
                sira: veri.sira,
                currentXp: veri.xp,
                requiredXp: veri.hedefXp,
                toplamXp: veri.toplamXp,
                mesajSayisi: veri.mesajSayisi,
                sesSuresiDk: veri.sesSuresiDk,
                avatarUrl
            });
            return { png, ozelTasarim: false, ozelHata: null };
        } catch (rankErr) {
            console.warn('[Rank Modern Kart Hatası - Fallback Standart]', rankErr);
        }
    }

    return {
        png: await tasarimiOlustur({ kategori, json: ornekJsonGetir(kategori), veri, avatarUrl }),
        ozelTasarim: false,
        ozelHata: null
    };
}

const HAZIR_TEMALAR = Object.freeze({
    cyberpunk: Object.freeze({
        ad: 'Cyberpunk 2077',
        emoji: EMOJILER.mavi_ates,
        rank: [
            { islem: 'arkaplan', renk: '#05050e' },
            { islem: 'avatar', x: 38, y: 55, boyut: 175, yuvarlak: true },
            { islem: 'metin', icerik: '{isim}', x: 245, y: 105, renk: '#00f0ff', font: 'bold 42px Arial' },
            { islem: 'metin', icerik: 'LVL.{seviye} // RANK #{sira}', x: 245, y: 158, renk: '#ffe600', font: 'bold 27px Arial' },
            { islem: 'metin', icerik: '{xp} / {hedefXp} XP [CYBER]', x: 245, y: 207, renk: '#ff003c', font: 'bold 24px Arial' },
            { islem: 'xp_bari', x: 245, y: 235, genislik: 700, yukseklik: 20, dolu_renk: '#00f0ff', bos_renk: '#1a1a2e' }
        ],
        hosgeldin: [
            { islem: 'arkaplan', renk: '#05050e' },
            { islem: 'avatar', x: 72, y: 112, boyut: 220, yuvarlak: true },
            { islem: 'metin', icerik: 'SYSTEM BREACH: {isim}', x: 340, y: 175, renk: '#00f0ff', font: 'bold 46px Arial' },
            { islem: 'metin', icerik: 'CONNECTED TO // {sunucuAdi}', x: 340, y: 235, renk: '#ffe600', font: 'bold 29px Arial' },
            { islem: 'metin', icerik: 'TOTAL AGENTS: #{uyeSayisi}', x: 340, y: 290, renk: '#ff003c', font: 'bold 27px Arial' }
        ]
    }),
    neon: Object.freeze({
        ad: 'Neon Synthwave',
        emoji: EMOJILER.tac_neon,
        rank: [
            { islem: 'arkaplan', renk: '#180828' },
            { islem: 'avatar', x: 38, y: 55, boyut: 175, yuvarlak: true },
            { islem: 'metin', icerik: '{isim}', x: 245, y: 105, renk: '#ff007f', font: 'bold 42px Arial' },
            { islem: 'metin', icerik: 'Seviye {seviye} • Sıralama #{sira}', x: 245, y: 158, renk: '#00f5d4', font: 'bold 27px Arial' },
            { islem: 'metin', icerik: '{xp} / {hedefXp} XP', x: 245, y: 207, renk: '#fee440', font: 'bold 25px Arial' },
            { islem: 'xp_bari', x: 245, y: 235, genislik: 700, yukseklik: 20, dolu_renk: '#ff007f', bos_renk: '#2d0c4e' }
        ],
        hosgeldin: [
            { islem: 'arkaplan', renk: '#180828' },
            { islem: 'avatar', x: 72, y: 112, boyut: 220, yuvarlak: true },
            { islem: 'metin', icerik: 'Hoş Geldin, {isim}!', x: 340, y: 175, renk: '#ff007f', font: 'bold 48px Arial' },
            { islem: 'metin', icerik: '{sunucuAdi}', x: 340, y: 235, renk: '#00f5d4', font: 'bold 30px Arial' },
            { islem: 'metin', icerik: 'Aramıza katılan {uyeSayisi}. neon ruh!', x: 340, y: 290, renk: '#fee440', font: '28px Arial' }
        ]
    }),
    minimalist: Object.freeze({
        ad: 'Minimal Antrasit',
        emoji: EMOJILER.kalp_siyah,
        rank: [
            { islem: 'arkaplan', renk: '#1e1e24' },
            { islem: 'avatar', x: 38, y: 55, boyut: 175, yuvarlak: true },
            { islem: 'metin', icerik: '{isim}', x: 245, y: 105, renk: '#ffffff', font: 'bold 42px Arial' },
            { islem: 'metin', icerik: 'Level {seviye} — Rank #{sira}', x: 245, y: 158, renk: '#9ca3af', font: '27px Arial' },
            { islem: 'metin', icerik: '{xp} / {hedefXp} XP', x: 245, y: 207, renk: '#6b7280', font: '24px Arial' },
            { islem: 'xp_bari', x: 245, y: 235, genislik: 700, yukseklik: 16, dolu_renk: '#ffffff', bos_renk: '#374151' }
        ],
        hosgeldin: [
            { islem: 'arkaplan', renk: '#1e1e24' },
            { islem: 'avatar', x: 72, y: 112, boyut: 220, yuvarlak: true },
            { islem: 'metin', icerik: '{isim}', x: 340, y: 175, renk: '#ffffff', font: 'bold 50px Arial' },
            { islem: 'metin', icerik: '{sunucuAdi}', x: 340, y: 235, renk: '#9ca3af', font: '30px Arial' },
            { islem: 'metin', icerik: 'Üye #{uyeSayisi}', x: 340, y: 290, renk: '#6b7280', font: '28px Arial' }
        ]
    }),
    emerald: Object.freeze({
        ad: 'Emerald Midnight',
        emoji: EMOJILER.tac_lime,
        rank: [
            { islem: 'arkaplan', renk: '#061a14' },
            { islem: 'avatar', x: 38, y: 55, boyut: 175, yuvarlak: true },
            { islem: 'metin', icerik: '{isim}', x: 245, y: 105, renk: '#34d399', font: 'bold 42px Arial' },
            { islem: 'metin', icerik: 'Zümrüt Seviye {seviye} • #{sira}', x: 245, y: 158, renk: '#10b981', font: 'bold 27px Arial' },
            { islem: 'metin', icerik: '{xp} / {hedefXp} XP', x: 245, y: 207, renk: '#a7f3d0', font: '25px Arial' },
            { islem: 'xp_bari', x: 245, y: 235, genislik: 700, yukseklik: 20, dolu_renk: '#10b981', bos_renk: '#0b2e24' }
        ],
        hosgeldin: [
            { islem: 'arkaplan', renk: '#061a14' },
            { islem: 'avatar', x: 72, y: 112, boyut: 220, yuvarlak: true },
            { islem: 'metin', icerik: 'Hoş geldin, {isim}', x: 340, y: 175, renk: '#34d399', font: 'bold 48px Arial' },
            { islem: 'metin', icerik: '{sunucuAdi}', x: 340, y: 235, renk: '#10b981', font: 'bold 30px Arial' },
            { islem: 'metin', icerik: 'Zümrüt Topluluk • {uyeSayisi} Üye', x: 340, y: 290, renk: '#a7f3d0', font: '28px Arial' }
        ]
    })
});

function temaJsonGetir(temaAdi, kategori) {
    const tema = HAZIR_TEMALAR[temaAdi];
    if (!tema || !tema[kategori]) return null;
    return JSON.stringify(tema[kategori], null, 2);
}

module.exports = {
    KATEGORILER,
    AZAMI_JSON_UZUNLUGU,
    HAZIR_TEMALAR,
    temaJsonGetir,
    jsonuDogrula,
    ornekJsonGetir,
    ornekVeriOlustur,
    tasarimiOlustur,
    tasarimiVarsayilanlaOlustur,
    modernRankKartiCiz
};
