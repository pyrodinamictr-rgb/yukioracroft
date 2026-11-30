'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const marketEkipman = require('../../sistemler/marketEkipmanMotoru.js');
const sansMotoru = require('../../sistemler/sansMotoru.js');

const BEKLEME_SURESI = 35 * 1000; // 35 saniye

// Nadirlik kademeleri, renkleri ve ikonları
const NADIRLIK_STILLERI = {
    'Çöp & Hurda': { renk: '#7f8c8d', ikon: EMOJILER.cop || EMOJILER.nokta_siyah },
    'Yaygın': { renk: '#2ecc71', ikon: EMOJILER.yesil_nokta || EMOJILER.balik },
    'Sıradan': { renk: '#3498db', ikon: EMOJILER.mavi_nokta || EMOJILER.balik },
    'Nadir': { renk: '#9b59b6', ikon: EMOJILER.nokta_mor || EMOJILER.parilti },
    'Destansı': { renk: '#e67e22', ikon: EMOJILER.ates || EMOJILER.alev },
    'Efsanevi': { renk: '#e74c3c', ikon: EMOJILER.tac_kirmizi || EMOJILER.kupa },
    'Mitik (Fantastik)': { renk: '#00d2d3', ikon: EMOJILER.tac_cyan || EMOJILER.mavi_ates },
    'İlahi & Kozmik': { renk: '#f1c40f', ikon: EMOJILER.tac_neon || EMOJILER.owner_holographic }
};

// 46 Çeşit Gerçekçi & Fantastik Deniz Canlısı ve Hazine Havuzu
const BALIK_HAVUZU = [
    // ÇÖP & HURDA
    { id: 'balik_cizme', isim: 'Yosunlu Korsan Çizmesi', emoji: EMOJILER.cop, oran: 45, minFiyat: 100, maxFiyat: 300, xp: 5, nadirlik: 'Çöp & Hurda', hikaye: 'Oltan ağırlaştı ama içinden sadece su dolu eski bir çizme çıktı...' },
    { id: 'balik_konserve', isim: 'Paslı Konserve Kutusu', emoji: EMOJILER.cop, oran: 40, minFiyat: 120, maxFiyat: 350, xp: 6, nadirlik: 'Çöp & Hurda', hikaye: 'Denizin dibinden paslanmış bir teneke kutu çektin.' },
    { id: 'balik_sise', isim: 'Gizemli Haritalı Cam Şişe', emoji: EMOJILER.kutu, oran: 30, minFiyat: 180, maxFiyat: 450, xp: 12, nadirlik: 'Çöp & Hurda', hikaye: 'İçinde silinmiş bir korsan notu olan eski bir şişe yakaladın!' },
    { id: 'balik_deniz_yosunu', isim: 'Düğümlü Zehirli Yosun Yumağı', emoji: EMOJILER.cop, oran: 28, minFiyat: 150, maxFiyat: 400, xp: 8, nadirlik: 'Çöp & Hurda', hikaye: 'Kancana takılan tek şey kayalara tutunmuş yeşil yosun yumağı oldu.' },
    { id: 'balik_eski_gazete', isim: 'Tarihi Islak Korsan Gazetesi', emoji: EMOJILER.cop, oran: 22, minFiyat: 160, maxFiyat: 420, xp: 10, nadirlik: 'Çöp & Hurda', hikaye: '1800\'lerden kalma, yazıları okunmaz halde ıslak bir gazete kupürü.' },

    // YAYGIN
    { id: 'balik_hamsi', isim: 'Gümüş Karadeniz Hamsisi', emoji: EMOJILER.balik, oran: 110, minFiyat: 650, maxFiyat: 1400, xp: 15, nadirlik: 'Yaygın', hikaye: 'Kıpır kıpır parlayan taze bir Karadeniz hamsisi oltana takıldı!' },
    { id: 'balik_istavrit', isim: 'Boğaz İstavriti', emoji: EMOJILER.balik, oran: 100, minFiyat: 750, maxFiyat: 1600, xp: 18, nadirlik: 'Yaygın', hikaye: 'Akıntıya karşı yüzen parlak bir Boğaz istavritini tek hamlede çektin!' },
    { id: 'balik_sardalya', isim: 'Ege Sardalyası', emoji: EMOJILER.balik, oran: 95, minFiyat: 850, maxFiyat: 1750, xp: 20, nadirlik: 'Yaygın', hikaye: 'Sürüden ayrılan tombul bir Ege sardalyası yakaladın.' },
    { id: 'balik_izmarit', isim: 'Kaya İzmariti', emoji: EMOJILER.balik, oran: 85, minFiyat: 950, maxFiyat: 1900, xp: 22, nadirlik: 'Yaygın', hikaye: 'Kayalıkların arasından güzel bir izmarit oltanı yokladı!' },
    { id: 'balik_tekir', isim: 'Kızıl Ege Tekiri', emoji: EMOJILER.balik, oran: 80, minFiyat: 1050, maxFiyat: 2100, xp: 25, nadirlik: 'Yaygın', hikaye: 'Kırmızı bıyıklı, pırıl pırıl taze bir tekir balığı oltanda parıldadı.' },
    { id: 'balik_barbun', isim: 'Kaya Barbunu', emoji: EMOJILER.balik, oran: 75, minFiyat: 1200, maxFiyat: 2300, xp: 28, nadirlik: 'Yaygın', hikaye: 'Derin kumluk yataklardan leziz ve parlak bir kaya barbunu çektin.' },

    // SIRADAN
    { id: 'balik_palyaco', isim: 'Mercan Palyaço Balığı', emoji: EMOJILER.balik, oran: 75, minFiyat: 1800, maxFiyat: 3500, xp: 32, nadirlik: 'Sıradan', hikaye: 'Renkli mercan resiflerinin arasından sevimli bir Palyaço Balığı çıktı!' },
    { id: 'balik_cupra', isim: 'Altın Yanaklı Çupra', emoji: EMOJILER.balik, oran: 70, minFiyat: 2200, maxFiyat: 4200, xp: 38, nadirlik: 'Sıradan', hikaye: 'Misinayı sertçe asılan iri bir Çupra balığını kıyıya aldın!' },
    { id: 'balik_levrek', isim: 'Gümüş Sırtlı Deniz Levreği', emoji: EMOJILER.balik, oran: 65, minFiyat: 2600, maxFiyat: 4900, xp: 42, nadirlik: 'Sıradan', hikaye: 'Dalgaların köpüğünde avlanan usta bir Levrek oltana düştü!' },
    { id: 'balik_lufer', isim: 'Boğazın Sultanı Lüfer', emoji: EMOJILER.balik, oran: 58, minFiyat: 3000, maxFiyat: 5600, xp: 48, nadirlik: 'Sıradan', hikaye: 'Keskin dişleriyle misinayı kesmeden önce dev bir Lüfer yakaladın!' },
    { id: 'balik_kalamar', isim: 'Mürekkep Kalamarı', emoji: EMOJILER.balik, oran: 52, minFiyat: 3500, maxFiyat: 6500, xp: 55, nadirlik: 'Sıradan', hikaye: 'Misinaya sarılıp siyah mürekkep püskürten iri bir Akdeniz kalamarı!' },
    { id: 'balik_uskumru', isim: 'Zümrüt Sırtlı Çizgili Uskumru', emoji: EMOJILER.balik, oran: 48, minFiyat: 4000, maxFiyat: 7500, xp: 60, nadirlik: 'Sıradan', hikaye: 'Mavi-yeşil çizgileriyle hız rekoru kıran harika bir uskumru avladın.' },

    // NADİR
    { id: 'balik_balon', isim: 'Dikenli Zehirli Balon Balığı', emoji: EMOJILER.balik, oran: 45, minFiyat: 6000, maxFiyat: 11000, xp: 65, nadirlik: 'Nadir', hikaye: 'Sudan çıkınca bir anda şişen tehlikeli bir Balon Balığı!' },
    { id: 'balik_kilic', isim: 'Okyanus Kılıç Balığı', emoji: EMOJILER.duello || EMOJILER.kalkan, oran: 38, minFiyat: 7500, maxFiyat: 13500, xp: 80, nadirlik: 'Nadir', hikaye: 'Suyu bıçak gibi yaran uzun gagalı bir Kılıç Balığıyla boğuştun!' },
    { id: 'balik_muren', isim: 'Gece Mavisi Elektrikli Müren', emoji: EMOJILER.simsek, oran: 32, minFiyat: 9000, maxFiyat: 16000, xp: 95, nadirlik: 'Nadir', hikaye: 'Mağara kovuğundan kıvrılarak çıkan elektrikli bir Müren yakaladın!' },
    { id: 'balik_orkinos', isim: 'Dev Mavi Yüzgeçli Orkinos', emoji: EMOJILER.balik, oran: 28, minFiyat: 11000, maxFiyat: 19500, xp: 110, nadirlik: 'Nadir', hikaye: 'Kamışı iki büklüm eden devasa bir Orkinos sonunda pes etti!' },
    { id: 'balik_denizati', isim: 'Parlak Sarı Altın Denizatı', emoji: EMOJILER.altin, oran: 25, minFiyat: 13000, maxFiyat: 23000, xp: 125, nadirlik: 'Nadir', hikaye: 'Yosunların arasında saklanan büyüleyici bir minyatür altın denizatı.' },
    { id: 'balik_isparoz', isim: 'Fosforlu Gece Ay Isparozu', emoji: EMOJILER.nokta_mavi || EMOJILER.parilti, oran: 22, minFiyat: 15000, maxFiyat: 26500, xp: 140, nadirlik: 'Nadir', hikaye: 'Karanlık sularda kendi ışığını yayan fosforlu bir gece balığı.' },

    // DESTANSI
    { id: 'balik_kopekbaligi', isim: 'Büyük Beyaz Köpekbalığı', emoji: EMOJILER.balik, oran: 20, minFiyat: 22000, maxFiyat: 42000, xp: 160, nadirlik: 'Destansı', hikaye: 'Su yüzeyi bir anda köpürdü; devasa bir Büyük Beyaz Köpekbalığı çektin!' },
    { id: 'balik_manta', isim: 'Fosforlu İmparator Manta Vatozu', emoji: EMOJILER.kelebek, oran: 17, minFiyat: 26000, maxFiyat: 50000, xp: 195, nadirlik: 'Destansı', hikaye: 'Karanlık sularda neon kanatlarıyla süzülen büyüleyici bir Manta Vatozu!' },
    { id: 'balik_angut', isim: 'Abis Fener Balığı', emoji: EMOJILER.ampul, oran: 15, minFiyat: 3000, maxFiyat: 58000, xp: 230, nadirlik: 'Destansı', hikaye: 'Okyanusun en karanlık çukurundan ışıldayan anteniyle bir Abis Fener Balığı çıktı!' },
    { id: 'balik_altinkoi', isim: 'İmparatorluk Altın Koi Balığı', emoji: EMOJILER.altin, oran: 12, minFiyat: 35000, maxFiyat: 68000, xp: 270, nadirlik: 'Destansı', hikaye: 'Pulları saf 24 ayar altın gibi parıldayan kutsal bir İmparatorluk Koi Balığı!' },
    { id: 'balik_nautilus', isim: 'Sedef Kaplamalı Kadim Nautilus', emoji: EMOJILER.tac_beyaz, oran: 11, minFiyat: 40000, maxFiyat: 78000, xp: 290, nadirlik: 'Destansı', hikaye: 'Milyonlarca yıllık mükemmel spiral kabuğuyla sedef kaplı bir Nautilus yakaladın!' },
    { id: 'balik_kristal_istakoz', isim: 'Yakut Kıskaçlı Kristal Istakoz', emoji: EMOJILER.yakut, oran: 10, minFiyat: 45000, maxFiyat: 88000, xp: 320, nadirlik: 'Destansı', hikaye: 'Cam gibi şeffaf gövdesi ve yakut kıskaçlarıyla efsanevi bir istakoz!' },
    { id: 'balik_elektrikli_vatoz', isim: 'Mega Volt Torpido Vatozu', emoji: EMOJILER.simsek, oran: 9, minFiyat: 52000, maxFiyat: 98000, xp: 370, nadirlik: 'Destansı', hikaye: 'Çekerken oltanı titreten 5000 voltluk devasa bir elektrikli vatoz!' },

    // EFSANEVİ
    { id: 'balik_ahtapot', isim: 'Derin Deniz Dev Kraken Yavrusu', emoji: EMOJILER.balik, oran: 8.5, minFiyat: 70000, maxFiyat: 140000, xp: 380, nadirlik: 'Efsanevi', hikaye: 'Sekiz dev dokunacıyla iskeleyi saran efsanevi bir Kraken Yavrusu yakaladın!' },
    { id: 'balik_megalodon', isim: 'Kadim Megalodon Dişi & Yavrusu', emoji: EMOJILER.kuru_kafa, oran: 6.8, minFiyat: 90000, maxFiyat: 175000, xp: 480, nadirlik: 'Efsanevi', hikaye: 'Tarih öncesi çağlardan kalma yaşayan bir fosil: Genç bir Megalodon!' },
    { id: 'balik_kristal_denizanasi', isim: 'Yıldıztozu Kristal Denizanası', emoji: EMOJILER.parilti, oran: 5.8, minFiyat: 110000, maxFiyat: 210000, xp: 560, nadirlik: 'Efsanevi', hikaye: 'Dokunduğu suyu galaksi gibi aydınlatan büyüleyici bir Yıldıztozu Denizanası!' },
    { id: 'balik_hayalet_vatoz', isim: 'Karanlık Sular Hayalet Vatozu', emoji: EMOJILER.kalkan, oran: 5.2, minFiyat: 130000, maxFiyat: 240000, xp: 620, nadirlik: 'Efsanevi', hikaye: 'Su altında adeta bir hayalet gibi süzülen, yalnızca gözleri parlayan efsanevi vatoz!' },
    { id: 'balik_korsan_sandik', isim: 'Kara Sakal\'ın Kayıp Altın Sandığı', emoji: EMOJILER.kupa, oran: 4.8, minFiyat: 150000, maxFiyat: 275000, xp: 750, nadirlik: 'Efsanevi', hikaye: 'Oltanın kancasına asırlardır dipte yatan mühürlü bir korsan sandığı takıldı!' },
    { id: 'balik_titanik_pusula', isim: 'Titanik Enkazından Antik Pusula', emoji: EMOJILER.tac_beyaz, oran: 4.0, minFiyat: 175000, maxFiyat: 320000, xp: 850, nadirlik: 'Efsanevi', hikaye: 'Okyanus tabanında çamura gömülmüş paha biçilemez tarihi bir deniz yadigârı!' },

    // MİTİK (FANTASTİK)
    { id: 'balik_leviathan', isim: 'Girdap Hükümdarı Genç Leviathan', emoji: EMOJILER.mavi_ates, oran: 3.8, minFiyat: 350000, maxFiyat: 750000, xp: 1200, nadirlik: 'Mitik (Fantastik)', hikaye: 'Denizde devasa bir girdap oluştu ve mavi alevler saçan bir Leviathan oltana takıldı!' },
    { id: 'balik_siren_incisi', isim: 'Siren Kraliçesinin Büyülü Siyah İncisi', emoji: EMOJILER.kalp_siyah, oran: 3.0, minFiyat: 500000, maxFiyat: 950000, xp: 1500, nadirlik: 'Mitik (Fantastik)', hikaye: 'Deniz kızlarının şarkıları eşliğinde okyanus kalbinden eşsiz bir Siyah İnci çıkardın!' },
    { id: 'balik_deniz_ejderi', isim: 'Safir Pullu Su Ejderhası', emoji: EMOJILER.tac_mavi, oran: 2.2, minFiyat: 750000, maxFiyat: 1400000, xp: 1800, nadirlik: 'Mitik (Fantastik)', hikaye: 'Bulutları ve dalgaları birbirine katan Safir Pullu bir Su Ejderhası yakaladın!' },
    { id: 'balik_atlantis_yildizi', isim: 'Atlantis Taç Kristal Denizyıldızı', emoji: EMOJILER.tac_acikmavi, oran: 1.8, minFiyat: 950000, maxFiyat: 1750000, xp: 2200, nadirlik: 'Mitik (Fantastik)', hikaye: 'Batık şehir Atlantis\'in tapınak çatısından kopup gelen büyüyle parıldayan yıldız!' },
    { id: 'balik_kutsal_siren', isim: 'Kristal Sesli Kadim Siren Kalbi', emoji: EMOJILER.tac_pembe, oran: 1.4, minFiyat: 1200000, maxFiyat: 2200000, xp: 2800, nadirlik: 'Mitik (Fantastik)', hikaye: 'Fırtınaları dindirebilen, okyanusun en saf melodisini taşıyan büyüleyici kristal!' },

    // İLAHİ & KOZMİK (2M - 5M Ödül Aralığı)
    { id: 'balik_poseidon_migferi', isim: 'Poseidon\'un Kayıp Altın Üçlü Mızrağı', emoji: EMOJILER.tac_sari, oran: 1.2, minFiyat: 2000000, maxFiyat: 2800000, xp: 4500, nadirlik: 'İlahi & Kozmik', hikaye: 'Şimşekler çaktı, deniz ikiye yarıldı! Oltana Denizler Tanrısı Poseidon\'un kutsal yadigârı takıldı!' },
    { id: 'balik_atlantis_sandigi', isim: 'Batık Atlantis Kraliyet Hazinesi', emoji: EMOJILER.tac_teal, oran: 0.8, minFiyat: 2400000, maxFiyat: 3400000, xp: 6000, nadirlik: 'İlahi & Kozmik', hikaye: 'Binlerce yıldır kayıp olan Atlantis uygarlığının mühürlü kraliyet sandığını çıkardın!' },
    { id: 'balik_kozmik_balina', isim: 'Nebula Kanatlı Astral Gök Balinası', emoji: EMOJILER.owner_holographic, oran: 0.5, minFiyat: 3000000, maxFiyat: 4000000, xp: 8500, nadirlik: 'İlahi & Kozmik', hikaye: 'Yıldızların okyanusa yansıdığı anda boyutlar arası yüzen Kozmik Gök Balinasını yakaladın!' },
    { id: 'balik_chronos_kumsaati', isim: 'Chronos Zaman Büken Okyanus Kum Saati', emoji: EMOJILER.tac_neon, oran: 0.35, minFiyat: 3500000, maxFiyat: 4500000, xp: 11000, nadirlik: 'İlahi & Kozmik', hikaye: 'Zamanın akışını donduran, dip dalgalarında uyuyan tanrısal altın kum saati!' },
    { id: 'balik_galaksi_denizanasi', isim: 'Süpernova Işıklı Sonsuzluk Denizanası', emoji: EMOJILER.tac_sari, oran: 0.2, minFiyat: 4000000, maxFiyat: 5000000, xp: 15000, nadirlik: 'İlahi & Kozmik', hikaye: 'Evrenin derinliklerinden okyanusumuza süzülen, süpernova patlaması gibi parıldayan kozmik varlık!' }
];

function rastgeleArasi(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Olta çarpanlarını ve aktif şans takviyesini göz önünde bulundurarak ağırlıklı balık/hazine seçer
 */
function rastgeleBalikSec(aktifOlta = null, kullaniciSansi = null) {
    const aletCarpani = Number(aktifOlta?.ayarlar?.sansCarpani || 1);
    const buffCarpani = Number(kullaniciSansi?.carpan || 1);
    const sansCarpani = Math.min(5000, aletCarpani * buffCarpani);

    const agirliklar = BALIK_HAVUZU.map(b => {
        let carpilmisOran = b.oran;
        const n = b.nadirlik;

        if (sansCarpani > 1) {
            if (n === 'Çöp & Hurda') {
                carpilmisOran = Math.max(1, b.oran / (sansCarpani * 1.5));
            } else if (n === 'Yaygın') {
                carpilmisOran = Math.max(10, b.oran / (sansCarpani * 0.8));
            } else if (n === 'Nadir') {
                carpilmisOran = b.oran * (sansCarpani * 0.8);
            } else if (n === 'Destansı') {
                carpilmisOran = b.oran * sansCarpani;
            } else if (n === 'Efsanevi') {
                carpilmisOran = b.oran * (sansCarpani * 1.3);
            } else if (n === 'Mitik (Fantastik)') {
                carpilmisOran = b.oran * (sansCarpani * 1.6);
            } else if (n === 'İlahi & Kozmik') {
                carpilmisOran = b.oran * (sansCarpani * 2.2);
            }
        }

        return { ...b, agirlik: carpilmisOran };
    });

    const toplamAgirlik = agirliklar.reduce((acc, cur) => acc + cur.agirlik, 0);
    let rand = Math.random() * toplamAgirlik;

    for (const b of agirliklar) {
        if (rand < b.agirlik) {
            return {
                ...b,
                birimFiyat: rastgeleArasi(b.minFiyat, b.maxFiyat)
            };
        }
        rand -= b.agirlik;
    }

    const varsayilan = BALIK_HAVUZU[5];
    return {
        ...varsayilan,
        birimFiyat: rastgeleArasi(varsayilan.minFiyat, varsayilan.maxFiyat)
    };
}

function balikFiyatHesapla(esyaId, ayarlar = {}) {
    // 1. Envanterde olta çarpanı ile özel kaydedilmiş minFiyat/maxFiyat varsa öncelikli kullan
    if (ayarlar && Number(ayarlar.minFiyat) > 0 && Number(ayarlar.maxFiyat) >= Number(ayarlar.minFiyat)) {
        return rastgeleArasi(Number(ayarlar.minFiyat), Number(ayarlar.maxFiyat));
    }
    // 2. Havuz kaydını bul ve varsa fiyat çarpanını uygula
    const kayitli = BALIK_HAVUZU.find(b => b.id === esyaId);
    const aletCarpani = Number(ayarlar?.fiyatCarpani || 1);
    if (kayitli) {
        const taban = rastgeleArasi(kayitli.minFiyat, kayitli.maxFiyat);
        return Math.round(taban * Math.max(1, aletCarpani));
    }
    return Math.round(rastgeleArasi(650, 1600) * Math.max(1, aletCarpani));
}

module.exports = {
    BALIK_HAVUZU,
    NADIRLIK_STILLERI,
    balikFiyatHesapla,
    rastgeleBalikSec,

    data: new SlashCommandBuilder()
        .setName('balik')
        .setDescription('Oltanı derin sulara at, gerçekçi ve fantastik deniz canlıları yakala; .sat balik ile sat!')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        const ayarlar = await db.ayarlariGetir(guildId);
        const balikAyar = ayarlar?.oyun_sistemleri?.balik;
        if (balikAyar && balikAyar.aktif === false) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} **Balıkçılık Sistemi Devre Dışı:** Bu sunucuda balık avı suları yönetici tarafından geçici olarak kapatılmıştır.`
            });
        }

        const beklemeSuresi = (balikAyar?.cooldown ? Number(balikAyar.cooldown) * 1000 : BEKLEME_SURESI);
        const durum = await db.aktiviteBeklemeKontrol(guildId, userId, 'balik', beklemeSuresi);
        if (!durum.hazir) {
            const kalanSaniye = Math.ceil(durum.kalanMs / 1000);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.kum_saati || EMOJILER.yukleniyor} Oltanı henüz yeni topladın! Tekrar olta atmak için **${kalanSaniye} saniye** beklemelisin.`
            });
        }

        // Çanta Doluluk ve Kapasite Kontrolü
        const [ekonomiSatirlar] = await db.pool.execute(
            'SELECT envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
            [guildId, userId]
        );
        const [envanterSayim] = await db.pool.execute(
            'SELECT COALESCE(SUM(miktar), 0) AS toplam FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?',
            [guildId, userId]
        );
        const envanterLimiti = Number(ekonomiSatirlar?.[0]?.envanter_limiti || 15);
        const mevcutToplamEsya = Number(envanterSayim?.[0]?.toplam || 0);

        if (mevcutToplamEsya >= envanterLimiti) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari} **Çantanız Tamamen Dolu!** (\`${mevcutToplamEsya}/${envanterLimiti}\` Yuva)\n` +
                         `Yeni av toplayabilmek için çantanızdaki balıkları satın veya marketten çantanızı büyütün!\n` +
                         `• Balıkları satmak için: **\`.sat balik\`**\n` +
                         `• Çantayı genişletmek için: **\`.market\`**`
            });
        }

        // Kullanıcının envanterindeki aktif oltayı bul
        const aktifOlta = await marketEkipman.aktifAletGetir(guildId, userId, 'olta');

        // Kullanıcının aktif şans takviyesini (Buff) sorgula
        const kullaniciSansi = await sansMotoru.kullaniciSansiGetir(guildId, userId);

        // Olta ve takviye şansına göre balık seç
        const av = rastgeleBalikSec(aktifOlta, kullaniciSansi);

        // Çıkarılan adet hesabı (Olta varsa çoklu av şansı katlanır)
        let adet = 1;
        if (aktifOlta?.ayarlar?.cokluSans) {
            const zar = Math.random();
            if (zar < aktifOlta.ayarlar.cokluSans * 0.4) {
                adet = 4;
            } else if (zar < aktifOlta.ayarlar.cokluSans * 0.8) {
                adet = 3;
            } else if (zar < aktifOlta.ayarlar.cokluSans) {
                adet = 2;
            }
        } else {
            adet = Math.random() < 0.05 ? 3 : (Math.random() < 0.18 ? 2 : 1);
        }

        // Yüksek şans takviyesi (10x - 100x) çoklu balık tutma şansını olağanüstü artırır
        if (kullaniciSansi?.aktif && Number(kullaniciSansi.carpan) >= 10) {
            const carpan = Number(kullaniciSansi.carpan);
            if (carpan >= 50) {
                adet = Math.max(adet, Math.floor(Math.random() * 3) + 3); // 3 - 5 adet
            } else if (carpan >= 25) {
                adet = Math.max(adet, Math.floor(Math.random() * 3) + 2); // 2 - 4 adet
            } else {
                adet = Math.max(adet, Math.floor(Math.random() * 2) + 2); // 2 - 3 adet
            }
        }

        // Fiyat ve Prim çarpanı
        const fiyatCarpani = Number(aktifOlta?.ayarlar?.fiyatCarpani || 1.0);
        const hamBonus = Math.max(5, Math.round((av.birimFiyat * adet) * 0.15));
        const anlikBonus = Math.round(hamBonus * fiyatCarpani);
        const toplamXp = Math.round(av.xp * adet * (fiyatCarpani > 1 ? 1.25 : 1));

        await db.aktiviteBeklemeGuncelle(guildId, userId, 'balik');

        const metaVeri = JSON.stringify({
            nadirlik: av.nadirlik,
            minFiyat: Math.round(av.minFiyat * fiyatCarpani),
            maxFiyat: Math.round(av.maxFiyat * fiyatCarpani),
            sonBirimFiyat: Math.round(av.birimFiyat * fiyatCarpani),
            oltaKullanildi: aktifOlta ? aktifOlta.isim : null
        });

        let toplamBalikSayisi = adet;
        let aletSonuc = null;

        await db.withTransaction(async connection => {
            await db.bakiyeEkle(connection, guildId, userId, anlikBonus);

            await connection.execute(
                `INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
                 VALUES (?, ?, ?, 'balik', ?, ?, ?)
                 ON DUPLICATE KEY UPDATE miktar = miktar + VALUES(miktar), isim = VALUES(isim), ayarlar = VALUES(ayarlar)`,
                [guildId, userId, av.id, av.isim, metaVeri, adet]
            );

            // Eğer olta kullanıldıysa dayanıklılığını düşür
            if (aktifOlta) {
                aletSonuc = await marketEkipman.aletKullan(connection, guildId, userId, aktifOlta);
            }

            const [sorgu] = await connection.execute(
                `SELECT COALESCE(SUM(miktar), 0) AS top FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND (motor_tipi = 'balik' OR esya_id LIKE 'balik_%')`,
                [guildId, userId]
            );
            toplamBalikSayisi = Number(sorgu[0]?.top || adet);
        });

        const stil = NADIRLIK_STILLERI[av.nadirlik] || NADIRLIK_STILLERI['Yaygın'];
        const tahminiSatisMin = Math.round(av.minFiyat * adet * fiyatCarpani);
        const tahminiSatisMax = Math.round(av.maxFiyat * adet * fiyatCarpani);

        // Ekipman Bilgilendirme Satırı
        let ekipmanMetni = '';
        if (aktifOlta && aletSonuc) {
            if (aletSonuc.kirildi) {
                ekipmanMetni = `\n${EMOJILER.Cross_Animated || EMOJILER.ret} **OLTAN KIRILDI!** \`${aktifOlta.isim}\` misinası koptu ve parçalandı! Yeni bir olta için **\`.market\`** yaz.`;
            } else {
                ekipmanMetni = `\n${aktifOlta.emoji || EMOJILER.olta} **Kullanılan Olta:** \`${aktifOlta.isim}\` \`[${aletSonuc.kalanKullanim}/${aletSonuc.maxKullanim} Dayanıklılık]\` • **${aktifOlta.ayarlar.sansCarpani}x Şans Aktif!**`;
            }
        }

        let sansMetni = '';
        if (kullaniciSansi?.aktif) {
            sansMetni = sansMotoru.formatSansMetni(kullaniciSansi, EMOJILER);
        }

        const embed = new EmbedBuilder()
            .setColor(stil.renk)
            .setAuthor({
                name: `${interaction.user.displayName || interaction.user.username} • Okyanus & Fantastik Balıkçılık`,
                iconURL: interaction.user.displayAvatarURL?.() || undefined
            })
            .setTitle(`${EMOJILER.olta} Oltaya Muazzam Bir Av Takıldı!`)
            .setDescription([
                `> *${av.hikaye}*`,
                ekipmanMetni,
                sansMetni,
                '',
                `${av.emoji || EMOJILER.balik} **Yakalanan Av:** \`${adet}x ${av.isim}\``,
                `${stil.ikon} **Nadirlik Sınıfı:** \`${av.nadirlik}\``,
                `${EMOJILER.cuzdan} **Piyasa Değeri (Rastgele):** \`${tahminiSatisMin.toLocaleString('tr-TR')} ~ ${tahminiSatisMax.toLocaleString('tr-TR')} USDT\``,
                `${EMOJILER.para} **Avlanma Primi (Anlık):** \`+${anlikBonus.toLocaleString('tr-TR')} USDT\``,
                `${EMOJILER.parilti} **Balıkçılık Puanı:** \`+${toplamXp} Puan\``,
                '',
                `${EMOJILER.kutu} **Balık Sepetin:** Çantanda toplam **\`${toplamBalikSayisi} adet\`** balık/deniz ganimeti var (\`${mevcutToplamEsya + adet}/${envanterLimiti}\`).`,
                `${EMOJILER.ok_sag} *Tüm balıklarını satmak için **\`.sat balik\`** | Yeni oltalar için **\`.market\`** yaz!*`
            ].filter(Boolean).join('\n'))
            .setFooter({ text: 'Yukiora Tech • Balık Pazarı: .sat balik | Ekipmanlar: .market' })
            .setTimestamp();

        // Eğlence Sistemleri Ortak Log Kanalına Bildirim (Nadir ve üstü canlılarda)
        const logKanalId = ayarlar?.oyun_sistemleri?.eglence_log_kanal || balikAyar?.logKanalId;
        if (logKanalId && ['Destansı', 'Efsanevi', 'Mitik', 'İlahi', 'Nadir'].includes(av.nadirlik)) {
            try {
                const logKanal = interaction.guild?.channels?.cache?.get(logKanalId);
                if (logKanal && logKanal.isTextBased()) {
                    const oltaDetay = aktifOlta ? ` (${aktifOlta.isim} ile)` : '';
                    const duyuru = new EmbedBuilder()
                        .setColor(stil.renk)
                        .setTitle('Değerli Balık Avı!')
                        .setDescription(`> ${EMOJILER.balik} <@${userId}> derin sulardan **${adet}x ${av.isim}** (\`${av.nadirlik}\`)${oltaDetay} çekti!\n> **Tahmini Piyasa:** \`${tahminiSatisMin.toLocaleString('tr-TR')} ~ ${tahminiSatisMax.toLocaleString('tr-TR')} USDT\``)
                        .setFooter({ text: 'Yukiora Tech' })
                        .setTimestamp();
                    void logKanal.send({ embeds: [duyuru] }).catch(() => null);
                }
            } catch {}
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
