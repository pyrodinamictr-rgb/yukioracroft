'use strict';

const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

const KOINLER = {
    BTC: { isim: 'Bitcoin', sembol: 'BTC', tabanFiyat: 65000, dalgalanma: 0.35, emoji: EMOJILER.altin || EMOJILER.starcoin },
    ETH: { isim: 'Ethereum', sembol: 'ETH', tabanFiyat: 3500, dalgalanma: 0.45, emoji: EMOJILER.elmas || EMOJILER.litecoin },
    SOL: { isim: 'Solana', sembol: 'SOL', tabanFiyat: 150, dalgalanma: 0.65, emoji: EMOJILER.solana || EMOJILER.tac_mor },
    ELY: { isim: 'Yukiora Token', sembol: 'ELY', tabanFiyat: 25, dalgalanma: 0.85, emoji: EMOJILER.tac_teal || EMOJILER.AnimatedBlueFire },
    DOGE: { isim: 'Dogecoin (Makara)', sembol: 'DOGE', tabanFiyat: 2, dalgalanma: 0.95, emoji: EMOJILER.kopek || EMOJILER.altin }
};

const KOIN_ESLESMELERI = {
    BTC: 'BTC',
    BITCOIN: 'BTC',
    BITKOIN: 'BTC',
    ETH: 'ETH',
    ETHEREUM: 'ETH',
    ETER: 'ETH',
    SOL: 'SOL',
    SOLANA: 'SOL',
    ELY: 'ELY',
    YUKIORA: 'ELY',
    ELYSIA: 'ELY',
    TOKEN: 'ELY',
    DOGE: 'DOGE',
    DOGECOIN: 'DOGE',
    DOGİ: 'DOGE',
    KOPEK: 'DOGE'
};

const PIYASA_HABERLERI = [
    '🚀 **Elon Musk Twitter\'da kedi-köpek fotoğrafı paylaştı:** Piyasalar çıldırdı, yeşil mumlar göğe yükseliyor!',
    '🐳 **Gizemli Balina Satışı:** Anonim bir balina cüzdanı panikle koinleri boşalttı, piyasa kızıla boyandı!',
    '📉 **Merkez Bankası Faizi Arttırdı:** "Faiz sebep enflasyon sonuçtur" sesleri arasında borsa çalkalandı!',
    '📈 **Sunucu Kurucusu Yüklü Alım Yaptı:** Yukiora Token tahtayı çizdi, aya gidiyoruz to the moon!',
    '☕ **Kahve Molası Düşüşü:** Kripto madencileri çay ocağına gitti, hash rate düşünce grafikler hafif sendeledi!',
    '💎 **Elmas Eller (HODL Dalgası):** Topluluk "Satmayacağız ulan!" diyerek dipten topladı, piyasa toparlanıyor!',
    '🤡 **Zirveden Alan Acemi Yatırımcılar:** "Buradan döner mi abi?" diye beklerken balinalar kahkahalar atıyor!',
    '🍕 **Tarihi 10.000 Kriptolu Pizza Günü:** Topluluk pizza siparişi verdi, borsa hacmi tavan yaptı!',
    '⚡ **Boğa Sezonu Mu Geldi?:** Grafiğe 3 üçgen 1 fincan kulp çizen analistler "Bu sefer kesin zenginiz" diyor!',
    '💸 **FOMO Fırtınası:** Herkes koin almaya koştu, borsa sunucuları hafiften titriyor!'
];

function guncelPiyasaHaberi() {
    const simdi = Date.now();
    const periyot = Math.floor(simdi / (3 * 60 * 1000)); // 3 dakikada bir haber ve döngü değişimi
    const index = (periyot * 17 + 31) % PIYASA_HABERLERI.length;
    return PIYASA_HABERLERI[index];
}

function sembolNormalizeEt(girdi) {
    if (!girdi || typeof girdi !== 'string') return null;
    const temiz = girdi.trim().toUpperCase();
    return KOIN_ESLESMELERI[temiz] || (KOINLER[temiz] ? temiz : null);
}

/**
 * 3 dakikalık periyotlarla yüksek dalgalanmalı, heyecanlı deterministik piyasa hesaplar.
 */
function anlikFiyatHesapla(sembol) {
    const norm = sembolNormalizeEt(sembol);
    if (!norm) return null;
    const koin = KOINLER[norm];
    if (!koin) return null;

    const simdi = Date.now();
    const periyot = Math.floor(simdi / (3 * 60 * 1000)); // 3 dk'da bir döngü
    const seed = (periyot * 9301 + (norm.charCodeAt(0) * 1013) + 49297) % 233280;
    const oran = (seed / 233280) * 2 - 1; // -1.0 ile +1.0 arası

    const degisim = oran * koin.dalgalanma;
    const anlikFiyat = Math.max(0.01, Math.round(koin.tabanFiyat * (1 + degisim) * 100) / 100);
    const yuzdeDegisim = (degisim * 100).toFixed(2);

    return {
        ...koin,
        fiyat: anlikFiyat,
        yuzdeDegisim: Number(yuzdeDegisim),
        pozitif: degisim >= 0
    };
}

function tumPiyasaFiyatlari() {
    return Object.keys(KOINLER).map(s => anlikFiyatHesapla(s));
}

async function kullaniciPortfoyuGetir(guildId, userId) {
    const [satirlar] = await db.pool.query(
        'SELECT sembol, adet FROM kullanici_kripto WHERE guild_id = ? AND user_id = ? AND adet > 0',
        [guildId, userId]
    );

    let bakiyeSatir = [];
    try {
        const [res] = await db.pool.query(
            'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
            [guildId, userId]
        );
        bakiyeSatir = res;
    } catch {}

    const nakitBakiye = Math.max(0, Number(bakiyeSatir?.[0]?.bakiye || 0));

    let toplamDeger = 0;
    const varliklar = (satirlar || []).map(s => {
        const bilgi = anlikFiyatHesapla(s.sembol);
        const adet = Math.round(Number(s.adet) * 10000) / 10000;
        const deger = bilgi ? Math.round(adet * bilgi.fiyat) : 0;
        toplamDeger += deger;
        return {
            sembol: s.sembol,
            isim: bilgi ? bilgi.isim : s.sembol,
            adet,
            fiyat: bilgi ? bilgi.fiyat : 0,
            deger,
            anlikDeger: deger,
            emoji: bilgi ? bilgi.emoji : (EMOJILER.altin || '')
        };
    });

    return {
        varliklar,
        toplamDeger,
        nakitBakiye,
        toplamServet: toplamDeger + nakitBakiye
    };
}

async function koinAl(guildId, userId, sembol, adetGirdi) {
    const norm = sembolNormalizeEt(sembol);
    if (!norm) {
        return {
            basarili: false,
            sebep: 'gecersiz_sembol',
            mesaj: 'Geçersiz kripto para sembolü! İşlem yapılabilir kripto paralar: BTC, ETH, SOL, ELY.'
        };
    }
    const bilgi = anlikFiyatHesapla(norm);
    if (!bilgi) {
        return {
            basarili: false,
            sebep: 'gecersiz_sembol',
            mesaj: 'Kripto kurları şu an hesaplanamıyor. Lütfen tekrar deneyin.'
        };
    }

    const isAll = (typeof adetGirdi === 'string' && /^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(adetGirdi.trim())) || adetGirdi === 'all';

    return await db.withTransaction(async connection => {
        const [bRows] = await connection.execute(
            'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, userId]
        );
        const mevcutBakiye = Math.max(0, Number(bRows[0]?.bakiye || 0));

        let alinacakAdet;
        if (isAll) {
            alinacakAdet = Math.floor((mevcutBakiye / bilgi.fiyat) * 10000) / 10000;
            if (alinacakAdet <= 0) {
                return {
                    basarili: false,
                    sebep: 'yetersiz_bakiye',
                    gereken: bilgi.fiyat,
                    mevcutBakiye,
                    mesaj: `Yetersiz bakiye! En az 0.0001 adet ${bilgi.sembol} alabilmek için cüzdanınızda en az ${(bilgi.fiyat * 0.0001).toFixed(2)} USDT olmalıdır.`
                };
            }
        } else {
            alinacakAdet = parseFloat(adetGirdi);
            if (!Number.isFinite(alinacakAdet) || alinacakAdet <= 0) {
                return {
                    basarili: false,
                    sebep: 'gecersiz_adet',
                    mesaj: 'Lütfen geçerli bir adet giriniz (Örn: 0.5 veya 1).'
                };
            }
            alinacakAdet = Math.round(alinacakAdet * 10000) / 10000;
        }

        const toplamTutar = Math.round(bilgi.fiyat * alinacakAdet);
        if (toplamTutar <= 0) {
            return {
                basarili: false,
                sebep: 'gecersiz_adet',
                mesaj: 'Girilen miktar işlem limitinin altında kalıyor.'
            };
        }

        if (mevcutBakiye < toplamTutar) {
            return {
                basarili: false,
                sebep: 'yetersiz_bakiye',
                gereken: toplamTutar,
                mevcutBakiye,
                mesaj: `Yetersiz bakiye! Bu işlem için ${toplamTutar.toLocaleString('tr-TR')} USDT gerekiyor (Mevcut: ${mevcutBakiye.toLocaleString('tr-TR')} USDT).`
            };
        }

        await connection.execute(
            'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?',
            [toplamTutar, guildId, userId]
        );

        await connection.execute(
            `INSERT INTO kullanici_kripto (guild_id, user_id, sembol, adet)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE adet = adet + VALUES(adet)`,
            [guildId, userId, bilgi.sembol, alinacakAdet]
        );

        return {
            basarili: true,
            sembol: bilgi.sembol,
            isim: bilgi.isim,
            adet: alinacakAdet,
            birimFiyat: bilgi.fiyat,
            toplamTutar,
            toplamKazanc: toplamTutar,
            kalanBakiye: mevcutBakiye - toplamTutar,
            mesaj: `Başarıyla ${alinacakAdet} adet ${bilgi.sembol} satın alındı.`
        };
    });
}

async function koinSat(guildId, userId, sembol, adetGirdi) {
    const norm = sembolNormalizeEt(sembol);
    if (!norm) {
        return {
            basarili: false,
            sebep: 'gecersiz_sembol',
            mesaj: 'Geçersiz kripto para sembolü! İşlem yapılabilir kripto paralar: BTC, ETH, SOL, ELY.'
        };
    }
    const bilgi = anlikFiyatHesapla(norm);
    if (!bilgi) {
        return {
            basarili: false,
            sebep: 'gecersiz_sembol',
            mesaj: 'Kripto kurları şu an hesaplanamıyor. Lütfen tekrar deneyin.'
        };
    }

    const isAll = (typeof adetGirdi === 'string' && /^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(adetGirdi.trim())) || adetGirdi === 'all';

    return await db.withTransaction(async connection => {
        const [mevcut] = await connection.execute(
            'SELECT adet FROM kullanici_kripto WHERE guild_id = ? AND user_id = ? AND sembol = ? FOR UPDATE',
            [guildId, userId, bilgi.sembol]
        );

        const mevcutAdet = Math.round(Number(mevcut[0]?.adet || 0) * 10000) / 10000;
        if (mevcutAdet <= 0) {
            return {
                basarili: false,
                sebep: 'yetersiz_adet',
                mevcut: 0,
                mesaj: `Cüzdanınızda satılacak ${bilgi.sembol} bulunmuyor!`
            };
        }

        let satilacakAdet;
        if (isAll) {
            satilacakAdet = mevcutAdet;
        } else {
            satilacakAdet = parseFloat(adetGirdi);
            if (!Number.isFinite(satilacakAdet) || satilacakAdet <= 0) {
                return {
                    basarili: false,
                    sebep: 'gecersiz_adet',
                    mesaj: 'Lütfen geçerli bir adet giriniz (Örn: 0.5 veya 1).'
                };
            }
            satilacakAdet = Math.round(satilacakAdet * 10000) / 10000;
        }

        if (mevcutAdet < satilacakAdet) {
            return {
                basarili: false,
                sebep: 'yetersiz_adet',
                mevcut: mevcutAdet,
                mesaj: `Yetersiz varlık! Cüzdanınızda yalnızca ${mevcutAdet.toFixed(4)} adet ${bilgi.sembol} bulunuyor.`
            };
        }

        const toplamTutar = Math.max(1, Math.round(bilgi.fiyat * satilacakAdet));

        const kalanAdet = Math.round((mevcutAdet - satilacakAdet) * 10000) / 10000;
        if (kalanAdet <= 0) {
            await connection.execute(
                'DELETE FROM kullanici_kripto WHERE guild_id = ? AND user_id = ? AND sembol = ?',
                [guildId, userId, bilgi.sembol]
            );
        } else {
            await connection.execute(
                'UPDATE kullanici_kripto SET adet = ? WHERE guild_id = ? AND user_id = ? AND sembol = ?',
                [kalanAdet, guildId, userId, bilgi.sembol]
            );
        }

        await db.bakiyeEkle(connection, guildId, userId, toplamTutar);

        return {
            basarili: true,
            sembol: bilgi.sembol,
            isim: bilgi.isim,
            adet: satilacakAdet,
            birimFiyat: bilgi.fiyat,
            toplamTutar,
            toplamKazanc: toplamTutar,
            kalanAdet,
            mesaj: `Başarıyla ${satilacakAdet} adet ${bilgi.sembol} satıldı.`
        };
    });
}

module.exports = {
    KOINLER,
    KOIN_ESLESMELERI,
    sembolNormalizeEt,
    anlikFiyatHesapla,
    guncelPiyasaHaberi,
    tumPiyasaFiyatlari,
    kullaniciPortfoyuGetir,
    koinAl,
    koinSat
};
