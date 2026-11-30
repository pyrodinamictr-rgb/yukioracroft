'use strict';

const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

/**
 * Yukiora Tech - Market & Oyun Ekipmanları Motoru
 * Madencilik Kazmaları, Balıkçılık Oltaları, Soygun Teçhizatları ve Çanta Yükseltmeleri
 */

const MARKET_KATALOGU = {
    // ==========================================
    // 1. MADENCİLİK KAZMALARI
    // ==========================================
    'kazma_tas': {
        id: 'kazma_tas',
        kategori: 'maden',
        motorTipi: 'kazma',
        isim: 'Taş & Ahşap Destekli Kazma',
        emoji: EMOJILER.kazma,
        fiyat: 800,
        kullanim: 15,
        sansCarpani: 1.5,
        fiyatCarpani: 1.1,
        cokluSans: 0.15,
        aciklama: '15 Kullanım • 1.5x Maden Şansı • %10 Ek Kazı Geliri'
    },
    'kazma_demir': {
        id: 'kazma_demir',
        kategori: 'maden',
        motorTipi: 'kazma',
        isim: 'Güçlendirilmiş Demir Kazma',
        emoji: EMOJILER.kazma,
        fiyat: 2500,
        kullanim: 20,
        sansCarpani: 2.5,
        fiyatCarpani: 1.25,
        cokluSans: 0.25,
        aciklama: '20 Kullanım • 2.5x Maden Şansı • %25 Ek Kazı Geliri'
    },
    'kazma_titanyum': {
        id: 'kazma_titanyum',
        kategori: 'maden',
        motorTipi: 'kazma',
        isim: 'Titanyum Madenci Kazması',
        emoji: EMOJILER.kalkan,
        fiyat: 7500,
        kullanim: 25,
        sansCarpani: 5.0,
        fiyatCarpani: 1.5,
        cokluSans: 0.35,
        aciklama: '25 Kullanım • 5x Maden Şansı • %50 Ek Kazı Geliri'
    },
    'kazma_elmas': {
        id: 'kazma_elmas',
        kategori: 'maden',
        motorTipi: 'kazma',
        isim: 'Kusursuz Elmas Kazma',
        emoji: EMOJILER.elmas,
        fiyat: 20000,
        kullanim: 30,
        sansCarpani: 10.0,
        fiyatCarpani: 2.0,
        cokluSans: 0.45,
        aciklama: '30 Kullanım • 10x Maden Şansı • 2x Ek Kazı Geliri • %45 Çoklu Cevher'
    },
    'kazma_obsidyen': {
        id: 'kazma_obsidyen',
        kategori: 'maden',
        motorTipi: 'kazma',
        isim: 'Obsidyen Lav Ejderhası Kazması',
        emoji: EMOJILER.ates,
        fiyat: 55000,
        kullanim: 40,
        sansCarpani: 20.0,
        fiyatCarpani: 2.5,
        cokluSans: 0.60,
        aciklama: '40 Kullanım • 20x Maden Şansı • 2.5x Ek Kazı Geliri • %60 2-4x Cevher'
    },
    'kazma_kozmik': {
        id: 'kazma_kozmik',
        kategori: 'maden',
        motorTipi: 'kazma',
        isim: 'Kozmik Hiçlik Kazması',
        emoji: EMOJILER.owner_holographic || EMOJILER.tac_neon,
        fiyat: 160000,
        kullanim: 50,
        sansCarpani: 40.0,
        fiyatCarpani: 3.5,
        cokluSans: 0.75,
        aciklama: '50 Kullanım • 40x İlahi/Mitik Şans • 3.5x Ek Gelir • %75 3-5x Cevher'
    },

    // ==========================================
    // 2. BALIKÇILIK OLTALARI
    // ==========================================
    'olta_bambu': {
        id: 'olta_bambu',
        kategori: 'balik',
        motorTipi: 'olta',
        isim: 'Bambu Kamış Olta',
        emoji: EMOJILER.olta,
        fiyat: 800,
        kullanim: 15,
        sansCarpani: 1.5,
        fiyatCarpani: 1.1,
        cokluSans: 0.15,
        aciklama: '15 Kullanım • 1.5x Balık Şansı • %10 Ek Av Geliri'
    },
    'olta_karbon': {
        id: 'olta_karbon',
        kategori: 'balik',
        motorTipi: 'olta',
        isim: 'Karbon Fiber Olta',
        emoji: EMOJILER.olta,
        fiyat: 2500,
        kullanim: 20,
        sansCarpani: 2.5,
        fiyatCarpani: 1.25,
        cokluSans: 0.25,
        aciklama: '20 Kullanım • 2.5x Balık Şansı • %25 Ek Av Geliri'
    },
    'olta_altin': {
        id: 'olta_altin',
        kategori: 'balik',
        motorTipi: 'olta',
        isim: 'Altın Kaplama Derin Su Oltası',
        emoji: EMOJILER.kupa,
        fiyat: 8000,
        kullanim: 25,
        sansCarpani: 5.0,
        fiyatCarpani: 1.5,
        cokluSans: 0.35,
        aciklama: '25 Kullanım • 5x Balık Şansı • %50 Ek Av Geliri'
    },
    'olta_safir': {
        id: 'olta_safir',
        kategori: 'balik',
        motorTipi: 'olta',
        isim: 'Safir Kristal Olta',
        emoji: EMOJILER.tac_mavi || EMOJILER.elmas,
        fiyat: 22000,
        kullanim: 30,
        sansCarpani: 10.0,
        fiyatCarpani: 2.0,
        cokluSans: 0.45,
        aciklama: '30 Kullanım • 10x Balık Şansı • 2x Ek Av Geliri • %45 Çoklu Av'
    },
    'olta_poseidon': {
        id: 'olta_poseidon',
        kategori: 'balik',
        motorTipi: 'olta',
        isim: 'Poseidon\'un Büyülü Oltası',
        emoji: EMOJILER.tac_sari,
        fiyat: 60000,
        kullanim: 40,
        sansCarpani: 20.0,
        fiyatCarpani: 2.5,
        cokluSans: 0.60,
        aciklama: '40 Kullanım • 20x Balık Şansı • 2.5x Ek Av Geliri • %60 2-4x Av'
    },
    'olta_nebula': {
        id: 'olta_nebula',
        kategori: 'balik',
        motorTipi: 'olta',
        isim: 'Nebula Astral Kozmik Olta',
        emoji: EMOJILER.parilti || EMOJILER.tac_neon,
        fiyat: 175000,
        kullanim: 50,
        sansCarpani: 40.0,
        fiyatCarpani: 3.5,
        cokluSans: 0.75,
        aciklama: '50 Kullanım • 40x İlahi/Mitik Şans • 3.5x Ek Gelir • %75 3-5x Av'
    },

    // ==========================================
    // 3. SOYGUN & OPERASYON TEÇHİZATLARI
    // ==========================================
    'soygun_maymuncuk': {
        id: 'soygun_maymuncuk',
        kategori: 'soygun',
        motorTipi: 'soygun_araci',
        isim: 'Karbon Maymuncuk Seti',
        emoji: EMOJILER.anahtar || EMOJILER.kalkan,
        fiyat: 3000,
        kullanim: 20,
        basariBonusu: 15,
        fiyatCarpani: 1.3,
        cezaCarpani: 0.5,
        aciklama: '20 Kullanım • +%15 Soygun Başarısı • 1.3x Ganimet • Polis Cezasını Yarıya İndirir'
    },
    'soygun_termal': {
        id: 'soygun_termal',
        kategori: 'soygun',
        motorTipi: 'soygun_araci',
        isim: 'Termal Plazma Kasa Kesici',
        emoji: EMOJILER.ates,
        fiyat: 10000,
        kullanim: 25,
        basariBonusu: 25,
        fiyatCarpani: 2.0,
        cezaCarpani: 0.5,
        aciklama: '25 Kullanım • +%25 Soygun Başarısı • 2x Büyük Ganimet • %50 Ceza Koruması'
    },
    'soygun_hacker': {
        id: 'soygun_hacker',
        kategori: 'soygun',
        motorTipi: 'soygun_araci',
        isim: 'Kuantum Siber Hacker Tableti',
        emoji: EMOJILER.duyuru || EMOJILER.simsek,
        fiyat: 28000,
        kullanim: 30,
        basariBonusu: 35,
        fiyatCarpani: 3.0,
        cezaCarpani: 0.25,
        aciklama: '30 Kullanım • +%35 Soygun Başarısı • 3x Dev Ganimet • Kameraları Döngüye Alır'
    },
    'soygun_emp': {
        id: 'soygun_emp',
        kategori: 'soygun',
        motorTipi: 'soygun_araci',
        isim: 'Görünmezlik Nanopelerini & EMP',
        emoji: EMOJILER.kalkan,
        fiyat: 75000,
        kullanim: 35,
        basariBonusu: 50,
        fiyatCarpani: 5.0,
        cezaCarpani: 0.0,
        aciklama: '35 Kullanım • +%50 Soygun Başarısı • 5x Devasa Vurgun • Yakalanma Riski Sıfır!'
    },
    'soygun_portal': {
        id: 'soygun_portal',
        kategori: 'soygun',
        motorTipi: 'soygun_araci',
        isim: 'Kozmik Boyut Atlama Portalı',
        emoji: EMOJILER.owner_holographic || EMOJILER.tac_neon,
        fiyat: 220000,
        kullanim: 50,
        basariBonusu: 75,
        fiyatCarpani: 8.0,
        cezaCarpani: 0.0,
        aciklama: '50 Kullanım • %95+ Kesin Başarı • 8x İlahi Hazine Vurgunu • Sıfır Polis Cezası'
    },

    // ==========================================
    // 4. ÇANTA & DEPO GENİŞLETİCİLERİ (Kademeli Yükseltmeler)
    // ==========================================
    'canta_bez': {
        id: 'canta_bez',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Keten Bez Torba (+5 Yuva)',
        emoji: EMOJILER.kutu || EMOJILER.canta,
        fiyat: 1500,
        kapasiteArtisi: 5,
        aciklama: 'Kalıcı +5 Ek Depolama Yuvası Sağlar'
    },
    'canta_kucuk': {
        id: 'canta_kucuk',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Deri Sırt Çantası (+10 Yuva)',
        emoji: EMOJILER.canta || EMOJILER.kutu,
        fiyat: 4000,
        kapasiteArtisi: 10,
        aciklama: 'Kalıcı +10 Çanta & Envanter Depolama Alanı Ekler'
    },
    'canta_orta': {
        id: 'canta_orta',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Askeri Taktik Çanta (+25 Yuva)',
        emoji: EMOJILER.canta || EMOJILER.kutu,
        fiyat: 12000,
        kapasiteArtisi: 25,
        aciklama: 'Kalıcı +25 Çanta & Envanter Depolama Alanı Ekler'
    },
    'canta_dagci': {
        id: 'canta_dagci',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Gezgin Dağcı Çantası (+45 Yuva)',
        emoji: EMOJILER.canta,
        fiyat: 24000,
        kapasiteArtisi: 45,
        aciklama: 'Kalıcı +45 Çanta Depolama Yuvası Ekler'
    },
    'canta_buyuk': {
        id: 'canta_buyuk',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Maceracı Ağır Yük Sandığı (+75 Yuva)',
        emoji: EMOJILER.kutu || EMOJILER.canta,
        fiyat: 42000,
        kapasiteArtisi: 75,
        aciklama: 'Kalıcı +75 Genişletilmiş Depo Alanı Ekler'
    },
    'canta_titanyum': {
        id: 'canta_titanyum',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Titanyum Seferi Sandığı (+125 Yuva)',
        emoji: EMOJILER.kalkan || EMOJILER.canta,
        fiyat: 70000,
        kapasiteArtisi: 125,
        aciklama: 'Kalıcı +125 Yüksek Korumalı Depo Yuvası Ekler'
    },
    'canta_boyutsuz': {
        id: 'canta_boyutsuz',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Büyülü Eterik Boyut Sandığı (+250 Yuva)',
        emoji: EMOJILER.tac_neon || EMOJILER.kutu,
        fiyat: 130000,
        kapasiteArtisi: 250,
        aciklama: 'Kalıcı +250 Boyutlararası Dev Depolama Alanı Ekler'
    },
    'canta_karadelik': {
        id: 'canta_karadelik',
        kategori: 'canta',
        motorTipi: 'canta',
        isim: 'Kozmik Karadelik Sonsuzluk Matrisi (+600 Yuva)',
        emoji: EMOJILER.owner_holographic || EMOJILER.tac_neon,
        fiyat: 300000,
        kapasiteArtisi: 600,
        aciklama: 'Kalıcı +600 Sınırsıza Yakın Kozmik Depolama Alanı Ekler'
    },

    // ==========================================
    // 5. ÇİFTÇİLİK, FANTASTİK TOHUMLAR & EKİPMANLAR
    // ==========================================
    'tohum_bugday': {
        id: 'tohum_bugday',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Kadim Güneş Buğdayı Tohumu',
        emoji: '🌾',
        fiyat: 150,
        aciklama: '2 Dakikada Yetişir • Hasat: 1-3x • Satış Değeri: 250-480 USDT'
    },
    'tohum_ayhavucu': {
        id: 'tohum_ayhavucu',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Kristal Ay Havucu Tohumu',
        emoji: '🥕',
        fiyat: 450,
        aciklama: '4 Dakikada Yetişir • Hasat: 1-3x • Satış Değeri: 750-1.400 USDT'
    },
    'tohum_ruhuzumu': {
        id: 'tohum_ruhuzumu',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Mistik Ruh Üzümü Tohumu',
        emoji: '🍇',
        fiyat: 1500,
        aciklama: '8 Dakikada Yetişir • Hasat: 2-4x • Satış Değeri: 2.500-4.800 USDT • Mor Efsun Saçar'
    },
    'tohum_kanlielma': {
        id: 'tohum_kanlielma',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Vampir Kanlı Elma Tohumu',
        emoji: '🍎',
        fiyat: 4500,
        aciklama: '15 Dakikada Yetişir • Hasat: 2-4x • Satış Değeri: 8.000-15.000 USDT • Yakut Parıltılı'
    },
    'tohum_seytanmantari': {
        id: 'tohum_seytanmantari',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Lanetli Şeytan Mantarı Tohumu',
        emoji: '🍄',
        fiyat: 12000,
        aciklama: '30 Dakikada Yetişir • Hasat: 1-3x • Satış Değeri: 22.000-42.000 USDT • Yeraltı Büyü Mantarı'
    },
    'tohum_ejderhaotu': {
        id: 'tohum_ejderhaotu',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Ejderha Alevi Otu Tohumu',
        emoji: '🌿',
        fiyat: 30000,
        aciklama: '50 Dakikada Yetişir • Hasat: 1-3x • Satış Değeri: 55.000-105.000 USDT • Alev Parıltılı'
    },
    'tohum_yildizcicegi': {
        id: 'tohum_yildizcicegi',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Astral Yıldız Çiçeği Tohumu',
        emoji: '🌸',
        fiyat: 80000,
        aciklama: '90 Dakikada Yetişir • Hasat: 1-2x • Satış Değeri: 140.000-260.000 USDT • Göksel Parlaklık'
    },
    'tohum_sonsuzluk': {
        id: 'tohum_sonsuzluk',
        kategori: 'tarim',
        motorTipi: 'tohum',
        isim: 'Kozmik Sonsuzluk Meyvesi Tohumu',
        emoji: '💎',
        fiyat: 220000,
        aciklama: '3 Saatte Yetişir • Hasat: 1x • Satış Değeri: 450.000-850.000 USDT • Tanrısal Hazine Meyvesi'
    },
    'ciftlik_tapu': {
        id: 'ciftlik_tapu',
        kategori: 'tarim',
        motorTipi: 'ciftlik_tapu',
        isim: 'Kadim Tarla Tapusu (+1 Parsel)',
        emoji: '📜',
        fiyat: 25000,
        aciklama: 'Tarlanıza kalıcı olarak +1 Ekim Parseli kazandırır (Maks: 12 Parsel)'
    },
    'ciftlik_fiskiye': {
        id: 'ciftlik_fiskiye',
        kategori: 'tarim',
        motorTipi: 'ciftlik_fiskiye',
        isim: 'Büyülü Kristal Otomatik Fıskiye',
        emoji: '💧',
        fiyat: 75000,
        aciklama: 'Tüm ekilen ürünleri anında sular, büyüme süresini kalıcı %30 hızlandırır!'
    },
    'ciftlik_korkuluk': {
        id: 'ciftlik_korkuluk',
        kategori: 'tarim',
        motorTipi: 'ciftlik_korkuluk',
        isim: 'Lanetli Ruh Korkuluğu',
        emoji: '🎃',
        fiyat: 40000,
        aciklama: 'Mahsullerin çürümesini engeller ve tarlayı karanlık yaratıklara karşı korur'
    }
};

/**
 * ID veya metin bazlı esnek eşya arama
 */
function esyaBul(sorgu = '') {
    if (!sorgu) return null;
    const temiz = String(sorgu).trim().toLowerCase();

    // 1. Doğrudan ID eşleşmesi
    if (MARKET_KATALOGU[temiz]) return MARKET_KATALOGU[temiz];

    // 2. Alt tire / boşluk dönüşümlü arama
    const idAday = temiz.replace(/\s+/g, '_');
    if (MARKET_KATALOGU[idAday]) return MARKET_KATALOGU[idAday];

    // 3. Ön ekli denemeler
    const onekliAdaylar = [
        `kazma_${temiz}`,
        `olta_${temiz}`,
        `soygun_${temiz}`,
        `canta_${temiz}`,
        `tohum_${temiz}`,
        `ciftlik_${temiz}`
    ];
    for (const ad of onekliAdaylar) {
        if (MARKET_KATALOGU[ad]) return MARKET_KATALOGU[ad];
    }

    // 4. İsim içerik eşleşmesi
    const tumListe = Object.values(MARKET_KATALOGU);
    const tamIsim = tumListe.find(e => e.isim.toLowerCase() === temiz);
    if (tamIsim) return tamIsim;

    const iceren = tumListe.find(e => e.isim.toLowerCase().includes(temiz) || e.id.toLowerCase().includes(temiz));
    if (iceren) return iceren;

    return null;
}

/**
 * Belirli bir kategorideki eşyaları döndürür
 */
function kategoriEsyalari(kategori) {
    if (!kategori || kategori === 'hepsi') return Object.values(MARKET_KATALOGU);
    return Object.values(MARKET_KATALOGU).filter(e => e.kategori === kategori);
}

/**
 * Kullanıcının envanterindeki aktif ve kullanılabilir en iyi aleti getirir
 */
async function aktifAletGetir(guildId, userId, motorTipi, connection = null) {
    const conn = connection || db.pool;
    const [rows] = await conn.execute(
        `SELECT * FROM envanter_sistemi 
         WHERE guild_id = ? AND user_id = ? AND motor_tipi = ? AND miktar > 0 
         ORDER BY id DESC`,
        [guildId, userId, motorTipi]
    );

    if (!rows || !rows.length) return null;

    // Kullanım hakkı olan en iyi/yüksek aleti bul
    for (const r of rows) {
        let ayarlar = {};
        try {
            ayarlar = typeof r.ayarlar === 'string' ? JSON.parse(r.ayarlar || '{}') : (r.ayarlar || {});
        } catch {}

        const tanim = MARKET_KATALOGU[r.esya_id];
        const kullanim = Number(ayarlar.kullanim ?? tanim?.kullanim ?? 0);
        if (kullanim > 0) {
            return {
                id: r.id,
                esyaId: r.esya_id,
                motorTipi: r.motor_tipi,
                isim: r.isim || tanim?.isim || 'Özel Alet',
                emoji: tanim?.emoji || EMOJILER.kalkan,
                ayarlar: {
                    ...tanim,
                    ...ayarlar,
                    kullanim,
                    maxKullanim: Number(ayarlar.maxKullanim ?? tanim?.kullanim ?? kullanim)
                }
            };
        }
    }
    return null;
}

/**
 * Aletin dayanıklılığını (kullanımını) 1 azaltır; biterse kırıldığını bildirir
 */
async function aletKullan(connection, guildId, userId, aktifAlet) {
    if (!connection || !aktifAlet?.id) {
        return { kirildi: false, kalanKullanim: 0, maxKullanim: 0, isim: aktifAlet?.isim || '' };
    }

    const yeniKullanim = Math.max(0, (Number(aktifAlet.ayarlar?.kullanim) || 1) - 1);
    const maxKullanim = Number(aktifAlet.ayarlar?.maxKullanim) || 1;

    if (yeniKullanim <= 0) {
        // Aletin ömrü tükendi
        const [rows] = await connection.execute(
            'SELECT miktar FROM envanter_sistemi WHERE id = ? FOR UPDATE',
            [aktifAlet.id]
        );
        const miktar = Number(rows?.[0]?.miktar || 1);

        if (miktar <= 1) {
            await connection.execute('DELETE FROM envanter_sistemi WHERE id = ?', [aktifAlet.id]);
        } else {
            const tanim = MARKET_KATALOGU[aktifAlet.esyaId];
            const tazeKullanim = tanim?.kullanim || maxKullanim;
            const yeniAyarlar = JSON.stringify({
                ...aktifAlet.ayarlar,
                kullanim: tazeKullanim,
                maxKullanim: tazeKullanim
            });
            await connection.execute(
                'UPDATE envanter_sistemi SET miktar = miktar - 1, ayarlar = ? WHERE id = ?',
                [yeniAyarlar, aktifAlet.id]
            );
        }
        return { kirildi: true, kalanKullanim: 0, maxKullanim, isim: aktifAlet.isim };
    } else {
        const yeniAyarlar = JSON.stringify({
            ...aktifAlet.ayarlar,
            kullanim: yeniKullanim
        });
        await connection.execute(
            'UPDATE envanter_sistemi SET ayarlar = ? WHERE id = ?',
            [yeniAyarlar, aktifAlet.id]
        );
        return { kirildi: false, kalanKullanim: yeniKullanim, maxKullanim, isim: aktifAlet.isim };
    }
}

/**
 * Kullanıcının envanterindeki tüm aletleri (Kazma, Olta, Soygun Aracı) listeler
 */
async function kullaniciAletleriGetir(guildId, userId) {
    const [rows] = await db.pool.execute(
        `SELECT * FROM envanter_sistemi 
         WHERE guild_id = ? AND user_id = ? AND motor_tipi IN ('kazma', 'olta', 'soygun_araci') AND miktar > 0 
         ORDER BY id DESC`,
        [guildId, userId]
    );

    const aletler = [];
    for (const r of rows) {
        let ayarlar = {};
        try {
            ayarlar = typeof r.ayarlar === 'string' ? JSON.parse(r.ayarlar || '{}') : (r.ayarlar || {});
        } catch {}

        const tanim = MARKET_KATALOGU[r.esya_id];
        const kullanim = Number(ayarlar.kullanim ?? tanim?.kullanim ?? 0);
        const maxKullanim = Number(ayarlar.maxKullanim ?? tanim?.kullanim ?? kullanim);

        aletler.push({
            id: r.id,
            esyaId: r.esya_id,
            motorTipi: r.motor_tipi,
            isim: r.isim || tanim?.isim || 'Özel Alet',
            emoji: tanim?.emoji || EMOJILER.kalkan,
            miktar: Number(r.miktar) || 1,
            kullanim,
            maxKullanim,
            tanim
        });
    }
    return aletler;
}

/**
 * Marketten güvenli transactional eşya satın alma fonksiyonu
 */
async function esyaSatinAl(guildId, userId, esyaIdVeyaIsim, miktar = 1) {
    const urun = esyaBul(esyaIdVeyaIsim);
    if (!urun) {
        return {
            basarili: false,
            hata: 'gecersiz_esya',
            mesaj: `Belirtilen eşya markette bulunamadı! Market listesini görmek için \`.market\` yazabilirsiniz.`
        };
    }

    const adet = Math.max(1, parseInt(miktar, 10) || 1);
    const toplamFiyat = urun.fiyat * adet;

    return await db.withTransaction(async connection => {
        // Kullanıcı ekonomi kaydını oluştur veya getir
        await connection.execute(
            `INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye, banka, envanter_limiti)
             VALUES (?, ?, 0, 0, 15)
             ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
            [guildId, userId]
        );

        const [ekonomiRows] = await connection.execute(
            'SELECT bakiye, envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, userId]
        );
        const bakiye = Number(ekonomiRows[0]?.bakiye || 0);
        const envanterLimiti = Number(ekonomiRows[0]?.envanter_limiti || 15);

        if (bakiye < toplamFiyat) {
            return {
                basarili: false,
                hata: 'yetersiz_bakiye',
                gerekli: toplamFiyat,
                mevcut: bakiye,
                mesaj: `Bakiyeniz yetersiz! **${urun.isim}** için **${toplamFiyat.toLocaleString('tr-TR')} USDT** gerekiyor, cüzdanınızda **${bakiye.toLocaleString('tr-TR')} USDT** var.`
            };
        }

        // 1. ÇANTA YÜKSELTME SATIN ALIMI
        if (urun.kategori === 'canta') {
            const yeniLimit = envanterLimiti + (urun.kapasiteArtisi * adet);
            await connection.execute(
                'UPDATE ekonomi_sistemi SET bakiye = bakiye - ?, envanter_limiti = ? WHERE guild_id = ? AND user_id = ?',
                [toplamFiyat, yeniLimit, guildId, userId]
            );

            return {
                basarili: true,
                esya: urun,
                adet,
                toplamFiyat,
                odenenTutar: toplamFiyat,
                kalanBakiye: bakiye - toplamFiyat,
                eskiLimit: envanterLimiti,
                yeniLimit,
                yeniKapasite: yeniLimit,
                mesaj: `Tebrikler! **${adet > 1 ? `${adet}x ` : ''}${urun.isim}** satın aldınız. Çanta kapasiteniz **\`${envanterLimiti}\`** ➔ **\`${yeniLimit}\`** yuvaya genişletildi!`
            };
        }

        // 2. TARLA TAPUSU SATIN ALIMI (+1 Parsel)
        if (urun.motorTipi === 'ciftlik_tapu') {
            await connection.execute(`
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

            const [ciftlikRows] = await connection.execute(
                'SELECT parsel_sayisi FROM kullanici_ciftlik WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                [guildId, userId]
            );
            const mevcutParsel = Number(ciftlikRows[0]?.parsel_sayisi || 4);
            if (mevcutParsel >= 12) {
                return {
                    basarili: false,
                    hata: 'maksimum_parsel',
                    mesaj: 'Tarlanız zaten maksimum kapasite olan **12 Parsel** büyüklüğündedir!'
                };
            }
            const yeniParsel = Math.min(12, mevcutParsel + (1 * adet));
            await connection.execute(
                'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?',
                [toplamFiyat, guildId, userId]
            );
            await connection.execute(
                `INSERT INTO kullanici_ciftlik (guild_id, user_id, parsel_sayisi) 
                 VALUES (?, ?, ?) 
                 ON DUPLICATE KEY UPDATE parsel_sayisi = ?`,
                [guildId, userId, yeniParsel, yeniParsel]
            );
            return {
                basarili: true,
                esya: urun,
                adet,
                toplamFiyat,
                odenenTutar: toplamFiyat,
                kalanBakiye: bakiye - toplamFiyat,
                mesaj: `🌾 **Tebrikler!** Tarla Tapusu onaylandı. Tarlanız genişletildi: **\`${mevcutParsel}\`** ➔ **\`${yeniParsel}\` Parsel**!`
            };
        }

        // 3. ÇİFTLİK YÜKSELTMELERİ (OTOMATİK FISKİYE / KORKULUK)
        if (urun.motorTipi === 'ciftlik_fiskiye' || urun.motorTipi === 'ciftlik_korkuluk') {
            await connection.execute(`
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

            const kolon = urun.motorTipi === 'ciftlik_fiskiye' ? 'otomatik_fiskiye' : 'korkuluk';
            const [ciftlikRows] = await connection.execute(
                `SELECT ${kolon} FROM kullanici_ciftlik WHERE guild_id = ? AND user_id = ? FOR UPDATE`,
                [guildId, userId]
            );
            if (ciftlikRows[0]?.[kolon] === 1) {
                return {
                    basarili: false,
                    hata: 'zaten_sahip',
                    mesaj: `Tarlanızda zaten aktif bir **${urun.isim}** kurulu bulunuyor!`
                };
            }
            await connection.execute(
                'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?',
                [toplamFiyat, guildId, userId]
            );
            await connection.execute(
                `INSERT INTO kullanici_ciftlik (guild_id, user_id, ${kolon}) 
                 VALUES (?, ?, 1) 
                 ON DUPLICATE KEY UPDATE ${kolon} = 1`,
                [guildId, userId]
            );
            return {
                basarili: true,
                esya: urun,
                adet: 1,
                toplamFiyat,
                odenenTutar: toplamFiyat,
                kalanBakiye: bakiye - toplamFiyat,
                mesaj: `${EMOJILER.ozel || '✨'} **Tebrikler!** **${urun.isim}** çiftliğinize başarıyla kuruldu ve kalıcı olarak aktif edildi!`
            };
        }

        // 2. ALET / EKİPMAN SATIN ALIMI
        await connection.execute(
            'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?',
            [toplamFiyat, guildId, userId]
        );

        const ayarlarObj = {
            kullanim: urun.kullanim,
            maxKullanim: urun.kullanim,
            sansCarpani: urun.sansCarpani || 1,
            fiyatCarpani: urun.fiyatCarpani || 1,
            cokluSans: urun.cokluSans || 0,
            basariBonusu: urun.basariBonusu || 0,
            cezaCarpani: urun.cezaCarpani !== undefined ? urun.cezaCarpani : 1
        };

        await connection.execute(
            `INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE miktar = miktar + VALUES(miktar), ayarlar = VALUES(ayarlar)`,
            [guildId, userId, urun.id, urun.motorTipi, urun.isim, JSON.stringify(ayarlarObj), adet]
        );

        return {
            basarili: true,
            esya: urun,
            adet,
            toplamFiyat,
            odenenTutar: toplamFiyat,
            kalanBakiye: bakiye - toplamFiyat,
            mesaj: `Tebrikler! **${adet > 1 ? `${adet}x ` : ''}${urun.isim}** satın aldınız. Çantanıza tanımlandı ve hemen kullanıma hazır!`
        };
    });
}

module.exports = {
    MARKET_KATALOGU,
    esyaBul,
    kategoriEsyalari,
    aktifAletGetir,
    aletKullan,
    kullaniciAletleriGetir,
    esyaSatinAl
};
