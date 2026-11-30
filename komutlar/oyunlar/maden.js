'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const marketEkipman = require('../../sistemler/marketEkipmanMotoru.js');
const sansMotoru = require('../../sistemler/sansMotoru.js');

const BEKLEME_SURESI = 45 * 1000; // 45 saniye

const NADIRLIK_STILLERI = {
    'Hurda & Kaya': { renk: '#7f8c8d', ikon: EMOJILER.nokta_siyah || EMOJILER.kazma },
    'Yaygın': { renk: '#95a5a6', ikon: EMOJILER.kazma || EMOJILER.yesil_nokta },
    'Sıradan': { renk: '#e67e22', ikon: EMOJILER.altin || EMOJILER.mavi_nokta },
    'Nadir': { renk: '#3498db', ikon: EMOJILER.kalkan || EMOJILER.nokta_mavi },
    'Destansı': { renk: '#f1c40f', ikon: EMOJILER.kupa || EMOJILER.saritac },
    'Efsanevi': { renk: '#9b59b6', ikon: EMOJILER.elmas || EMOJILER.tac_mor },
    'Mitik (Fantastik)': { renk: '#e84393', ikon: EMOJILER.yakut || EMOJILER.tac_pembe },
    'İlahi & Kozmik': { renk: '#00cec9', ikon: EMOJILER.tac_neon || EMOJILER.owner_holographic }
};

// 46 Çeşit Gerçekçi & Fantastik Cevher, Kristal ve Kozmik Maden Havuzu
const MADEN_HAVUZU = [
    // HURDA & KAYA
    { id: 'maden_tas', isim: 'Çatlak Mağara Molozu', emoji: EMOJILER.bomba || EMOJILER.kazma, oran: 45, minFiyat: 110, maxFiyat: 320, xp: 6, nadirlik: 'Hurda & Kaya', hikaye: 'Kazman sert bir kayaya çarptı, geriye sadece tozlu moloz parçaları kaldı.' },
    { id: 'maden_cakil', isim: 'Kireçli Çakıl Yığını', emoji: EMOJILER.nokta_siyah, oran: 40, minFiyat: 130, maxFiyat: 360, xp: 8, nadirlik: 'Hurda & Kaya', hikaye: 'Tünelin tavanından dökülen sıradan kireç taşlarını topladın.' },
    { id: 'maden_kil', isim: 'Kızıl Mağara Kili', emoji: EMOJILER.nokta_siyah, oran: 30, minFiyat: 160, maxFiyat: 420, xp: 12, nadirlik: 'Hurda & Kaya', hikaye: 'Yeraltı suyunun yumuşattığı yoğun bir kızıl kil tabakası buldun.' },
    { id: 'maden_magma_kulu', isim: 'Kızgın Magma Külü', emoji: EMOJILER.ates || EMOJILER.nokta_siyah, oran: 28, minFiyat: 180, maxFiyat: 460, xp: 14, nadirlik: 'Hurda & Kaya', hikaye: 'Eski volkanik baca ağzından sıcak gri magma külleri topladın.' },
    { id: 'maden_zimpararasi', isim: 'Pürüzlü Zımpara Taşı', emoji: EMOJILER.nokta_siyah, oran: 25, minFiyat: 200, maxFiyat: 500, xp: 15, nadirlik: 'Hurda & Kaya', hikaye: 'Demir ustalarının alet bilemekte kullandığı kaba bir zımpara taşı.' },

    // YAYGIN
    { id: 'maden_komur', isim: 'Parlak Antrasit Kömürü', emoji: EMOJILER.nokta_siyah, oran: 105, minFiyat: 650, maxFiyat: 1450, xp: 18, nadirlik: 'Yaygın', hikaye: 'Yüksek ısılı fırınların vazgeçilmezi olan zengin bir kömür damarı kazdın!' },
    { id: 'maden_bakir', isim: 'Kızıl Bakır Cevheri', emoji: EMOJILER.altin, oran: 95, minFiyat: 750, maxFiyat: 1650, xp: 22, nadirlik: 'Yaygın', hikaye: 'Kayaların arasında kızıl kızıl parlayan saf bir bakır damarı çıkardın!' },
    { id: 'maden_kalay', isim: 'Gümüşi Kalay Damarı', emoji: EMOJILER.kalkan, oran: 85, minFiyat: 850, maxFiyat: 1800, xp: 25, nadirlik: 'Yaygın', hikaye: 'Tunç dökmek için birebir olan kaliteli kalay cevheri topladın.' },
    { id: 'maden_kuvars', isim: 'Süt Beyazı Mağara Kuvarsı', emoji: EMOJILER.nokta_beyaz, oran: 80, minFiyat: 950, maxFiyat: 1950, xp: 28, nadirlik: 'Yaygın', hikaye: 'Fenerinin ışığını yansıtan keskin uçlu beyaz kuvars kristalleri buldun!' },
    { id: 'maden_cinko', isim: 'Ham Çinko Plakası', emoji: EMOJILER.kalkan, oran: 75, minFiyat: 1100, maxFiyat: 2150, xp: 30, nadirlik: 'Yaygın', hikaye: 'Korozyona dayanıklı alaşımlar için aranan saf gri çinko çıkardın.' },
    { id: 'maden_kursun', isim: 'Ağır Galenit Kurşun Külçesi', emoji: EMOJILER.nokta_siyah, oran: 70, minFiyat: 1250, maxFiyat: 2350, xp: 32, nadirlik: 'Yaygın', hikaye: 'Avucunda tarttığında kurşun gibi ağır gelen yoğun bir damar keşfettin.' },

    // SIRADAN
    { id: 'maden_demir', isim: 'Manyetik Saf Demir Külçesi', emoji: EMOJILER.kalkan, oran: 72, minFiyat: 1900, maxFiyat: 3600, xp: 38, nadirlik: 'Sıradan', hikaye: 'Ağır ve sağlam bir demir damarını kazmanla parçalayarak çıkardın!' },
    { id: 'maden_gumus', isim: 'Ay Işığı Gümüş Cevheri', emoji: EMOJILER.tac_beyaz || EMOJILER.altin, oran: 65, minFiyat: 2300, maxFiyat: 4300, xp: 45, nadirlik: 'Sıradan', hikaye: 'Karanlık galeride ay ışığı gibi parıldayan saf gümüş damarına ulaştın!' },
    { id: 'maden_nikel', isim: 'Derin Ocak Nikel Külçesi', emoji: EMOJILER.kalkan, oran: 58, minFiyat: 2700, maxFiyat: 5000, xp: 52, nadirlik: 'Sıradan', hikaye: 'Zırh yapımında kullanılan sert ve dayanıklı nikel cevheri çıkardın.' },
    { id: 'maden_obsidyen', isim: 'Volkanik Kara Obsidyen', emoji: EMOJILER.kalp_siyah || EMOJILER.nokta_siyah, oran: 52, minFiyat: 3200, maxFiyat: 5800, xp: 58, nadirlik: 'Sıradan', hikaye: 'Eski bir lav yatağında donmuş, ustura kadar keskin siyah obsidyen buldun!' },
    { id: 'maden_lapis', isim: 'Firuze Mavisi Lapis Lazuli', emoji: EMOJILER.nokta_mavi, oran: 48, minFiyat: 3600, maxFiyat: 6600, xp: 64, nadirlik: 'Sıradan', hikaye: 'Büyücülük rünlerinde kullanılan koyu mavi altın benekli Lapis taşı!' },
    { id: 'maden_pirit', isim: 'Işıltılı Pirit (Ahmak Altını)', emoji: EMOJILER.altin, oran: 44, minFiyat: 4000, maxFiyat: 7500, xp: 70, nadirlik: 'Sıradan', hikaye: 'Güneş gibi parlayan kübik kristalleriyle aldatıcı güzellikte bir pirit kütlesi.' },

    // NADİR
    { id: 'maden_altin', isim: '24 Ayar Kraliyet Altın Damarı', emoji: EMOJILER.kupa || EMOJILER.saritac, oran: 42, minFiyat: 6000, maxFiyat: 11500, xp: 80, nadirlik: 'Nadir', hikaye: 'Kazman kayayı yardığında göz kamaştıran saf altın külçeleri döküldü!' },
    { id: 'maden_ametist', isim: 'Mor Kristal Ametist Jeodu', emoji: EMOJILER.kalp_mor || EMOJILER.tac_mor, oran: 36, minFiyat: 7500, maxFiyat: 13800, xp: 95, nadirlik: 'Nadir', hikaye: 'İçi mor kristallerle dolu devasa bir Ametist jeodunu ikiye ayırdın!' },
    { id: 'maden_platin', isim: 'Asil Platin Külçesi', emoji: EMOJILER.tac_neon, oran: 30, minFiyat: 9000, maxFiyat: 16500, xp: 115, nadirlik: 'Nadir', hikaye: 'Altından bile daha nadir bulunan parlak bir Platin damarı keşfettin!' },
    { id: 'maden_kobalt', isim: 'Gece Mavisi Kobalt Kristali', emoji: EMOJILER.mavi_ates || EMOJILER.nokta_mavi, oran: 26, minFiyat: 11000, maxFiyat: 19800, xp: 130, nadirlik: 'Nadir', hikaye: 'Derin mağara katmanlarında koyu mavi ışıltılar saçan kobalt cevheri buldun!' },
    { id: 'maden_ay_tasi', isim: 'Gümüş Hale Mistik Aytaşı', emoji: EMOJILER.tac_beyaz || EMOJILER.parilti, oran: 24, minFiyat: 13000, maxFiyat: 23000, xp: 145, nadirlik: 'Nadir', hikaye: 'Geceleri kendi kendine mavi-beyaz parıldayan kadim bir Aytaşı jeodu.' },
    { id: 'maden_kehribar', isim: 'Milyon Yıllık Böcekli Kehribar', emoji: EMOJILER.altin, oran: 22, minFiyat: 15000, maxFiyat: 26500, xp: 160, nadirlik: 'Nadir', hikaye: 'İçinde prehistorik bir yaratık hapsolmuş bal sarısı parlayan nadir kehribar.' },

    // DESTANSI
    { id: 'maden_zumrut', isim: 'Kadim Orman Zümrüdü', emoji: EMOJILER.kalp_yesil || EMOJILER.tac_yesil, oran: 19, minFiyat: 22000, maxFiyat: 42000, xp: 185, nadirlik: 'Destansı', hikaye: 'Yosunlu mağara duvarının ardında yemyeşil ışık saçan kusursuz bir Zümrüt!' },
    { id: 'maden_yakut', isim: 'Kan Kırmızısı İmparator Yakutu', emoji: EMOJILER.yakut || EMOJILER.kalp_kirmizi, oran: 16, minFiyat: 26000, maxFiyat: 50000, xp: 225, nadirlik: 'Destansı', hikaye: 'Lav odasının hemen yanında kor gibi yanan bir İmparator Yakutu çıkardın!' },
    { id: 'maden_safir', isim: 'Okyanus Kalbi Safiri', emoji: EMOJILER.kalp_mavi || EMOJILER.elmas, oran: 14, minFiyat: 30000, maxFiyat: 58000, xp: 265, nadirlik: 'Destansı', hikaye: 'Buzul mağarasının en dibinde donmuş berrak bir Okyanus Safiri buldun!' },
    { id: 'maden_titanyum', isim: 'Saf Beyaz Titanyum Cevheri', emoji: EMOJILER.tac_beyaz || EMOJILER.kalkan, oran: 11, minFiyat: 36000, maxFiyat: 68000, xp: 310, nadirlik: 'Destansı', hikaye: 'Kazmanı bile zorlayan kırılmaz sertlikte saf Titanyum damarı!' },
    { id: 'maden_uranyum', isim: 'Fosforlu Radyoaktif Uranyum-235', emoji: EMOJILER.yesil_nokta || EMOJILER.ates, oran: 10, minFiyat: 42000, maxFiyat: 78000, xp: 360, nadirlik: 'Destansı', hikaye: 'Özel kurşun korumayla çıkarılan, nükleer güç saçan fosfor yeşili uranyum!' },
    { id: 'maden_aleksandrit', isim: 'Bukalemun Aleksandrit Kristali', emoji: EMOJILER.tac_yesil || EMOJILER.elmas, oran: 12, minFiyat: 48000, maxFiyat: 88000, xp: 330, nadirlik: 'Destansı', hikaye: 'Işığa göre rengi zümrüt yeşilinden yakut kırmızısına dönen sihirli Aleksandrit kristali!' },
    { id: 'maden_fulgorit', isim: 'Şimşek Donması Taşlaşmış Fulgorit', emoji: EMOJILER.simsek, oran: 8.5, minFiyat: 55000, maxFiyat: 98000, xp: 400, nadirlik: 'Destansı', hikaye: 'Yıldırım düşmesiyle kumların cama dönüşmesinden oluşan şimşek taşı!' },

    // EFSANEVİ
    { id: 'maden_elmas', isim: 'Kusursuz Gök Elması', emoji: EMOJILER.elmas, oran: 8.5, minFiyat: 70000, maxFiyat: 140000, xp: 440, nadirlik: 'Efsanevi', hikaye: 'Yerin binlerce metre altında milyarlarca yılda oluşmuş dev bir Gök Elması!' },
    { id: 'maden_kan_elmas', isim: 'Kızıl Gölge Kan Elması', emoji: EMOJILER.kalp_kirmizi || EMOJILER.yakut, oran: 6.5, minFiyat: 90000, maxFiyat: 175000, xp: 550, nadirlik: 'Efsanevi', hikaye: 'Karanlıkta kendi kendine kızıl bir nabız gibi atan efsanevi Kan Elması!' },
    { id: 'maden_tanzanit', isim: 'Derin Mor Tanzanit Zirvesi', emoji: EMOJILER.kalp_mor || EMOJILER.tac_mor, oran: 6.0, minFiyat: 110000, maxFiyat: 210000, xp: 620, nadirlik: 'Efsanevi', hikaye: 'Yalnızca derin fay kırıklarında oluşabilen büyüleyici kraliyet moru Tanzanit kristali!' },
    { id: 'maden_meteorit', isim: 'Yıldızlardan Düşen Göktaşı Cevheri', emoji: EMOJILER.parilti || EMOJILER.simsek, oran: 5.5, minFiyat: 130000, maxFiyat: 240000, xp: 680, nadirlik: 'Efsanevi', hikaye: 'Binlerce yıl önce yeryüzüne çarpmış kozmik bir meteoritin çekirdeğini kazdın!' },
    { id: 'maden_plazma', isim: 'Likit Mor Plazma Enerji Kristali', emoji: EMOJILER.tac_mor || EMOJILER.mavi_ates, oran: 4.5, minFiyat: 150000, maxFiyat: 275000, xp: 800, nadirlik: 'Efsanevi', hikaye: 'İçinde saf plazma enerjisi dönen, uzay teknolojilerinin aradığı kristal!' },
    { id: 'maden_antik_cuce_kulu', isim: 'Kayıp Moria Cüce Kraliyeti Külçesi', emoji: EMOJILER.saritac || EMOJILER.kupa, oran: 3.8, minFiyat: 175000, maxFiyat: 320000, xp: 900, nadirlik: 'Efsanevi', hikaye: 'Cüce demircilerin antik mühürleriyle damgalanmış paha biçilmez külçe!' },

    // MİTİK (FANTASTİK)
    { id: 'maden_mithril', isim: 'Cüce Krallığı Saf Mithril Cevheri', emoji: EMOJILER.tac_acikmavi || EMOJILER.kalkan, oran: 3.8, minFiyat: 350000, maxFiyat: 750000, xp: 1200, nadirlik: 'Mitik (Fantastik)', hikaye: 'Tüy kadar hafif ama ejderha pullarından daha sağlam efsanevi Mithril cevheri!' },
    { id: 'maden_orichalcum', isim: 'Kayıp Kıta Orichalcum Külçesi', emoji: EMOJILER.tac_turuncu || EMOJILER.altin, oran: 3.0, minFiyat: 500000, maxFiyat: 950000, xp: 1500, nadirlik: 'Mitik (Fantastik)', hikaye: 'Atlantis demircilerinin tanrısal silahlar dövdüğü kızıl-altın Orichalcum metali!' },
    { id: 'maden_ejder_kristali', isim: 'Uyuyan Ejderha Kalbi Kristali', emoji: EMOJILER.ates || EMOJILER.yakut, oran: 2.2, minFiyat: 750000, maxFiyat: 1400000, xp: 1800, nadirlik: 'Mitik (Fantastik)', hikaye: 'Dokunduğunda avuçlarını ısıtan, içinde kadim ejderha ateşi mühürlü kristal!' },
    { id: 'maden_karanlik_madde', isim: 'Karadelik Yoğunluklu Karanlık Madde', emoji: EMOJILER.kalp_siyah || EMOJILER.nokta_siyah, oran: 1.8, minFiyat: 950000, maxFiyat: 1750000, xp: 2200, nadirlik: 'Mitik (Fantastik)', hikaye: 'Işığı ve yerçekimini büken, evrenin en tehlikeli ve gizemli karanlık maddesi!' },
    { id: 'maden_anka_koru', isim: 'Sonsuz Yanan Anka Kuşu Alev Taşı', emoji: EMOJILER.alev || EMOJILER.ates, oran: 1.5, minFiyat: 1200000, maxFiyat: 2200000, xp: 2800, nadirlik: 'Mitik (Fantastik)', hikaye: 'Küllerinden yeniden doğan efsanevi Anka Kuşunun kalbinden damlayan kor cevher!' },

    // İLAHİ & KOZMİK (2M - 5M Ödül Aralığı)
    { id: 'maden_adamantite', isim: 'Tanrıların Kırılmaz Adamantite Cevheri', emoji: EMOJILER.tac_kirmizi || EMOJILER.kalkan, oran: 1.4, minFiyat: 2000000, maxFiyat: 2800000, xp: 4500, nadirlik: 'İlahi & Kozmik', hikaye: 'Yerkürenin çekirdeğinden sızan, normal hiçbir ateşin eritemeyeceği İlahi Adamantite!' },
    { id: 'maden_solarium', isim: 'Güneş Çekirdeği Solarium Kristali', emoji: EMOJILER.saritac || EMOJILER.altin, oran: 0.9, minFiyat: 2400000, maxFiyat: 3400000, xp: 6000, nadirlik: 'İlahi & Kozmik', hikaye: 'Tüm mağarayı gündüz gibi aydınlatan, saf güneş enerjisiyle yoğrulmuş Solarium!' },
    { id: 'maden_voidstone', isim: 'Hiçlik Boyutu Kozmik Voidstone', emoji: EMOJILER.owner_holographic || EMOJILER.tac_neon, oran: 0.5, minFiyat: 3000000, maxFiyat: 4000000, xp: 8500, nadirlik: 'İlahi & Kozmik', hikaye: 'Gerçekliği büken, etrafında minik yıldızlar dönen paha biçilemez Voidstone cevheri!' },
    { id: 'maden_sonsuzluk_cevheri', isim: 'Kozmik Rünlü Sonsuzluk Taşı', emoji: EMOJILER.tac_neon || EMOJILER.elmas, oran: 0.35, minFiyat: 3500000, maxFiyat: 4500000, xp: 11000, nadirlik: 'İlahi & Kozmik', hikaye: 'Evrenin yaratılışından önce var olan altı kozmik güçten birinin taşa hapsolmuş formu!' },
    { id: 'maden_pulsar_kalbi', isim: 'Manyetik Nötron Yıldızı Pulsar Kalbi', emoji: EMOJILER.tac_sari || EMOJILER.parilti, oran: 0.2, minFiyat: 4000000, maxFiyat: 5000000, xp: 15000, nadirlik: 'İlahi & Kozmik', hikaye: 'Milyonlarca kat manyetik alan üreten, galakside yalnızca bir kez bulunabilecek tanrısal maden!' }
];

function rastgeleArasi(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Kazma çarpanlarını ve aktif şans takviyesini göz önünde bulundurarak ağırlıklı maden seçer
 */
function rastgeleMadenSec(aktifKazma = null, kullaniciSansi = null) {
    const aletCarpani = Number(aktifKazma?.ayarlar?.sansCarpani || 1);
    const buffCarpani = Number(kullaniciSansi?.carpan || 1);
    const sansCarpani = Math.min(5000, aletCarpani * buffCarpani);

    const agirliklar = MADEN_HAVUZU.map(m => {
        let carpilmisOran = m.oran;
        const n = m.nadirlik;

        if (sansCarpani > 1) {
            if (n === 'Hurda & Kaya') {
                carpilmisOran = Math.max(1, m.oran / (sansCarpani * 1.5));
            } else if (n === 'Yaygın') {
                carpilmisOran = Math.max(10, m.oran / (sansCarpani * 0.8));
            } else if (n === 'Nadir') {
                carpilmisOran = m.oran * (sansCarpani * 0.8);
            } else if (n === 'Destansı') {
                carpilmisOran = m.oran * sansCarpani;
            } else if (n === 'Efsanevi') {
                carpilmisOran = m.oran * (sansCarpani * 1.3);
            } else if (n === 'Mitik (Fantastik)') {
                carpilmisOran = m.oran * (sansCarpani * 1.6);
            } else if (n === 'İlahi & Kozmik') {
                carpilmisOran = m.oran * (sansCarpani * 2.2);
            }
        }

        return { ...m, agirlik: carpilmisOran };
    });

    const toplamAgirlik = agirliklar.reduce((acc, cur) => acc + cur.agirlik, 0);
    let rand = Math.random() * toplamAgirlik;

    for (const m of agirliklar) {
        if (rand < m.agirlik) {
            return {
                ...m,
                birimFiyat: rastgeleArasi(m.minFiyat, m.maxFiyat)
            };
        }
        rand -= m.agirlik;
    }

    const varsayilan = MADEN_HAVUZU[5];
    return {
        ...varsayilan,
        birimFiyat: rastgeleArasi(varsayilan.minFiyat, varsayilan.maxFiyat)
    };
}

function madenFiyatHesapla(esyaId, ayarlar = {}) {
    // 1. Envanterde kazma çarpanı ile özel kaydedilmiş minFiyat/maxFiyat varsa öncelikli kullan
    if (ayarlar && Number(ayarlar.minFiyat) > 0 && Number(ayarlar.maxFiyat) >= Number(ayarlar.minFiyat)) {
        return rastgeleArasi(Number(ayarlar.minFiyat), Number(ayarlar.maxFiyat));
    }
    // 2. Havuz kaydını bul ve varsa fiyat çarpanını uygula
    const kayitli = MADEN_HAVUZU.find(m => m.id === esyaId);
    const aletCarpani = Number(ayarlar?.fiyatCarpani || 1);
    if (kayitli) {
        const taban = rastgeleArasi(kayitli.minFiyat, kayitli.maxFiyat);
        return Math.round(taban * Math.max(1, aletCarpani));
    }
    return Math.round(rastgeleArasi(650, 1650) * Math.max(1, aletCarpani));
}

module.exports = {
    MADEN_HAVUZU,
    NADIRLIK_STILLERI,
    madenFiyatHesapla,
    rastgeleMadenSec,

    data: new SlashCommandBuilder()
        .setName('maden')
        .setDescription('Kazmanı al, yeraltı galerilerinde gerçekçi ve fantastik cevherler çıkar; .sat maden ile sat!')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        const ayarlar = await db.ayarlariGetir(guildId);
        const madenAyar = ayarlar?.oyun_sistemleri?.maden;
        if (madenAyar && madenAyar.aktif === false) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} **Madencilik Sistemi Devre Dışı:** Bu sunucuda maden galerileri yönetici tarafından geçici olarak kapatılmıştır.`
            });
        }

        const beklemeSuresi = (madenAyar?.cooldown ? Number(madenAyar.cooldown) * 1000 : BEKLEME_SURESI);
        const durum = await db.aktiviteBeklemeKontrol(guildId, userId, 'maden', beklemeSuresi);
        if (!durum.hazir) {
            const kalanSaniye = Math.ceil(durum.kalanMs / 1000);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.kum_saati || EMOJILER.yukleniyor} Kazman aşırı ısındı ve yoruldun! Maden ocağına tekrar inmek için **${kalanSaniye} saniye** dinlenmelisin.`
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
                         `Yeni cevher çıkarabilmek için çantanızdaki madenleri satın veya marketten çantanızı büyütün!\n` +
                         `• Madenleri satmak için: **\`.sat maden\`**\n` +
                         `• Çantayı genişletmek için: **\`.market\`**`
            });
        }

        // Kullanıcının envanterindeki aktif kazmayı bul
        const aktifKazma = await marketEkipman.aktifAletGetir(guildId, userId, 'kazma');

        // Kullanıcının aktif şans takviyesini (Buff) sorgula
        const kullaniciSansi = await sansMotoru.kullaniciSansiGetir(guildId, userId);

        // Kazma ve takviye şansına göre cevher seç
        const cevher = rastgeleMadenSec(aktifKazma, kullaniciSansi);

        // Çıkarılan adet hesabı (Kazma varsa çoklu çıkma şansı katlanır)
        let adet = 1;
        if (aktifKazma?.ayarlar?.cokluSans) {
            const zar = Math.random();
            if (zar < aktifKazma.ayarlar.cokluSans * 0.4) {
                adet = 4;
            } else if (zar < aktifKazma.ayarlar.cokluSans * 0.8) {
                adet = 3;
            } else if (zar < aktifKazma.ayarlar.cokluSans) {
                adet = 2;
            }
        } else {
            adet = Math.random() < 0.05 ? 3 : (Math.random() < 0.18 ? 2 : 1);
        }

        // Yüksek şans takviyesi (10x - 100x) çoklu cevher çıkarma şansını olağanüstü artırır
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
        const fiyatCarpani = Number(aktifKazma?.ayarlar?.fiyatCarpani || 1.0);
        const hamBonus = Math.max(10, Math.round((cevher.birimFiyat * adet) * 0.15));
        const anlikBonus = Math.round(hamBonus * fiyatCarpani);
        const toplamXp = Math.round(cevher.xp * adet * (fiyatCarpani > 1 ? 1.25 : 1));

        await db.aktiviteBeklemeGuncelle(guildId, userId, 'maden');

        const metaVeri = JSON.stringify({
            nadirlik: cevher.nadirlik,
            minFiyat: Math.round(cevher.minFiyat * fiyatCarpani),
            maxFiyat: Math.round(cevher.maxFiyat * fiyatCarpani),
            sonBirimFiyat: Math.round(cevher.birimFiyat * fiyatCarpani),
            kazmaKullanildi: aktifKazma ? aktifKazma.isim : null
        });

        let toplamMadenSayisi = adet;
        let aletSonuc = null;

        await db.withTransaction(async connection => {
            await db.bakiyeEkle(connection, guildId, userId, anlikBonus);

            await connection.execute(
                `INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
                 VALUES (?, ?, ?, 'maden', ?, ?, ?)
                 ON DUPLICATE KEY UPDATE miktar = miktar + VALUES(miktar), isim = VALUES(isim), ayarlar = VALUES(ayarlar)`,
                [guildId, userId, cevher.id, cevher.isim, metaVeri, adet]
            );

            // Eğer kazma kullanıldıysa dayanıklılığını düşür
            if (aktifKazma) {
                aletSonuc = await marketEkipman.aletKullan(connection, guildId, userId, aktifKazma);
            }

            const [sorgu] = await connection.execute(
                `SELECT COALESCE(SUM(miktar), 0) AS top FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND (motor_tipi = 'maden' OR esya_id LIKE 'maden_%')`,
                [guildId, userId]
            );
            toplamMadenSayisi = Number(sorgu[0]?.top || adet);
        });

        const stil = NADIRLIK_STILLERI[cevher.nadirlik] || NADIRLIK_STILLERI['Yaygın'];
        const tahminiSatisMin = Math.round(cevher.minFiyat * adet * fiyatCarpani);
        const tahminiSatisMax = Math.round(cevher.maxFiyat * adet * fiyatCarpani);

        // Ekipman Bilgilendirme Satırı
        let ekipmanMetni = '';
        if (aktifKazma && aletSonuc) {
            if (aletSonuc.kirildi) {
                ekipmanMetni = `\n${EMOJILER.Cross_Animated || EMOJILER.ret} **KAZMAN KIRILDI!** \`${aktifKazma.isim}\` son vuruşta parçalandı! Yeni bir kazma için **\`.market\`** yaz.`;
            } else {
                ekipmanMetni = `\n${aktifKazma.emoji || EMOJILER.kazma} **Kullanılan Kazma:** \`${aktifKazma.isim}\` \`[${aletSonuc.kalanKullanim}/${aletSonuc.maxKullanim} Dayanıklılık]\` • **${aktifKazma.ayarlar.sansCarpani}x Şans Aktif!**`;
            }
        }

        let sansMetni = '';
        if (kullaniciSansi?.aktif) {
            sansMetni = sansMotoru.formatSansMetni(kullaniciSansi, EMOJILER);
        }

        const embed = new EmbedBuilder()
            .setColor(stil.renk)
            .setAuthor({
                name: `${interaction.user.displayName || interaction.user.username} • Derin Galeri & Fantastik Madencilik`,
                iconURL: interaction.user.displayAvatarURL?.() || undefined
            })
            .setTitle(`${EMOJILER.kazma} Kazma Zengin Bir Damara Çarptı!`)
            .setDescription([
                `> *${cevher.hikaye}*`,
                ekipmanMetni,
                sansMetni,
                '',
                `${cevher.emoji || EMOJILER.elmas} **Çıkarılan Cevher:** \`${adet}x ${cevher.isim}\``,
                `${stil.ikon} **Nadirlik Sınıfı:** \`${cevher.nadirlik}\``,
                `${EMOJILER.cuzdan} **Lonca Piyasa Değeri (Rastgele):** \`${tahminiSatisMin.toLocaleString('tr-TR')} ~ ${tahminiSatisMax.toLocaleString('tr-TR')} USDT\``,
                `${EMOJILER.para} **Kazı Primi (Anlık):** \`+${anlikBonus.toLocaleString('tr-TR')} USDT\``,
                `${EMOJILER.parilti} **Madencilik Puanı:** \`+${toplamXp} Puan\``,
                '',
                `${EMOJILER.kutu} **Maden Çantan:** Çantanda toplam **\`${toplamMadenSayisi} adet\`** işlenmemiş cevher var (\`${mevcutToplamEsya + adet}/${envanterLimiti}\`).`,
                `${EMOJILER.ok_sag} *Madenlerini loncada satmak için **\`.sat maden\`** | Yeni kazmalar için **\`.market\`** yaz!*`
            ].filter(Boolean).join('\n'))
            .setFooter({ text: 'Yukiora Tech • Maden Borsası: .sat maden | Ekipmanlar: .market' })
            .setTimestamp();

        // Eğlence Sistemleri Ortak Log Kanalına Bildirim (Nadir ve üstü cevherlerde)
        const logKanalId = ayarlar?.oyun_sistemleri?.eglence_log_kanal || madenAyar?.logKanalId;
        if (logKanalId && ['Destansı', 'Efsanevi', 'Mitik', 'İlahi', 'Nadir'].includes(cevher.nadirlik)) {
            try {
                const logKanal = interaction.guild?.channels?.cache?.get(logKanalId);
                if (logKanal && logKanal.isTextBased()) {
                    const kazmaDetay = aktifKazma ? ` (${aktifKazma.isim} ile)` : '';
                    const duyuru = new EmbedBuilder()
                        .setColor(stil.renk)
                        .setTitle('Değerli Maden Keşfi!')
                        .setDescription(`> ${EMOJILER.elmas} <@${userId}> mağara galerilerinde **${adet}x ${cevher.isim}** (\`${cevher.nadirlik}\`)${kazmaDetay} çıkardı!\n> **Tahmini Piyasa:** \`${tahminiSatisMin.toLocaleString('tr-TR')} ~ ${tahminiSatisMax.toLocaleString('tr-TR')} USDT\``)
                        .setFooter({ text: 'Yukiora Tech' })
                        .setTimestamp();
                    void logKanal.send({ embeds: [duyuru] }).catch(() => null);
                }
            } catch {}
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
