'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const marketEkipman = require('../../sistemler/marketEkipmanMotoru.js');
const sansMotoru = require('../../sistemler/sansMotoru.js');

const BEKLEME_SURESI = 30 * 60 * 1000; // 30 dakika

// 36 Adet Gerçekçi & Fantastik Soygun Operasyonları
const BASARILI_OPERASYONLAR = [
    // 1. SIRADAN & YAYGIN VURGUNLAR
    {
        mekan: 'Gece Vardiyası Zırhlı Kurye Aracı',
        zorluk: 'Sıradan Vurgun',
        oran: 25,
        kazanc: [800, 1950],
        xp: 140,
        ganimetEsyasi: 'Mühürlü Nakit Çantası',
        detay: 'EMP cihazıyla aracın elektriğini kestin, arka kapıyı patlatıp mühürlü çantaları sırtlandın!'
    },
    {
        mekan: 'Yeraltı VIP Baron Kumarhanesi',
        zorluk: 'Sıradan Vurgun',
        oran: 22,
        kazanc: [1000, 2500],
        xp: 175,
        ganimetEsyasi: 'Altın Casino Plakaları',
        detay: 'Sahte VIP kimliğiyle kasa odasına sızdın, kameraları döngüye alıp çipleri ve nakiti süpürdün!'
    },
    {
        mekan: 'Liman Kaçakçılarının Gizli Hangarı',
        zorluk: 'Sıradan Vurgun',
        oran: 20,
        kazanc: [1200, 2900],
        xp: 190,
        ganimetEsyasi: 'Gümrüksüz Safir Kol Saatleri',
        detay: 'Gece yarısı konteynerlerin arasından gizlice sızıp kaçakçıların sakladığı lüks saatleri kaptın!'
    },
    {
        mekan: 'Lüks Araba Galerisi Kasa Odası',
        zorluk: 'Sıradan Vurgun',
        oran: 19,
        kazanc: [1350, 3200],
        xp: 210,
        ganimetEsyasi: 'Süper Spor Araba Titanyum Anahtarları',
        detay: 'Alarm sensörlerini devre dışı bırakıp showroom kasasındaki rezerv paraları cebe indirdin!'
    },
    {
        mekan: 'Gece Nöbetindeki Federal Darphane Arşivi',
        zorluk: 'Sıradan Vurgun',
        oran: 18,
        kazanc: [1450, 3400],
        xp: 225,
        ganimetEsyasi: 'Taze Basılmış Seri Numarasız Banknotlar',
        detay: 'Darphane nöbet değişimini fırsat bilip taze basılan banknot destelerini çantana doldurdun!'
    },
    {
        mekan: 'Yüksek Sosyete Açık Artırma Köşkü',
        zorluk: 'Sıradan Vurgun',
        oran: 17,
        kazanc: [1600, 3600],
        xp: 240,
        ganimetEsyasi: 'Antik Victoria Mücevher Kutusu',
        detay: 'Müzayede sonrası özel kilitli vitrini sessizce açıp açık artırmanın en pahalı takılarını aldın!'
    },

    // 2. NADİR VURGUNLAR
    {
        mekan: 'Kraliyet Mücevherat & Elmas Borsası',
        zorluk: 'Nadir Vurgun',
        oran: 18,
        kazanc: [2000, 4500],
        xp: 260,
        ganimetEsyasi: 'Kraliyet Pırlanta Koleksiyonu',
        detay: 'Kızılötesi lazer ağının arasından akrobatik hamlelerle geçip vitrindeki pırlantaları vakumlu çantaya doldurdun!'
    },
    {
        mekan: 'Merkez Bankası Yeraltı Altın Rezervi',
        zorluk: 'Nadir Vurgun',
        oran: 16,
        kazanc: [2800, 6200],
        xp: 340,
        ganimetEsyasi: '24 Ayar Merkez Bankası Külçesi',
        detay: 'Plazma kesiciyle 1 metre kalınlığındaki titanyum kasa kapısını eritip altın rezervini boşalttın!'
    },
    {
        mekan: 'Monaco Marina Özel Milyarder Süperyatı',
        zorluk: 'Nadir Vurgun',
        oran: 15,
        kazanc: [3200, 7100],
        xp: 380,
        ganimetEsyasi: 'Kasa İçi İsviçre Hamiline Yazılı Çekler',
        detay: 'Dalgıç kıyafetiyle süperyata alttan sızdın; kaptan köşkündeki gizli çelik kasayı patlattın!'
    },
    {
        mekan: 'Tokyo Yakuza Yeraltı Mahzeni',
        zorluk: 'Nadir Vurgun',
        oran: 14,
        kazanc: [3600, 7800],
        xp: 410,
        ganimetEsyasi: 'Ejderha İşlemeli Altın Katana & Kripto Cüzdanı',
        detay: 'Gölgelerden süzülerek muhafızları atlattın ve Yakuza liderinin şahsi servetini çaldın!'
    },
    {
        mekan: 'Las Vegas Bellagio Yeraltı Kasa Labirenti',
        zorluk: 'Nadir Vurgun',
        oran: 13,
        kazanc: [4000, 8500],
        xp: 450,
        ganimetEsyasi: 'Platin Casino Çip Sandığı',
        detay: 'Havalandırma tünellerinden ana vezneye indin; milyon dolarlık turnuva kasasını sırtladın!'
    },
    {
        mekan: 'Zürih Kripto & Altın Kiralık Kasa Mahzeni',
        zorluk: 'Nadir Vurgun',
        oran: 12,
        kazanc: [4200, 9200],
        xp: 470,
        ganimetEsyasi: 'İsviçre Bankası Anonim Kasa Anahtarı & Altınlar',
        detay: 'Lazerli kilit mekanizmasını manyetik sarsıcıyla etkisiz hale getirip kiralık kasaları boşalttın!'
    },
    {
        mekan: 'Singapur Marina Bay Sands Özel VIP Odası',
        zorluk: 'Nadir Vurgun',
        oran: 11,
        kazanc: [4600, 9800],
        xp: 490,
        ganimetEsyasi: 'Özel Turnuva Elmas Plakaları',
        detay: 'Gökdelenin çatısındaki helikopter pistinden içeri sızarak Asyalı kodamanların bahis kasasını kaptın!'
    },

    // 3. DESTANSI VURGUNLAR
    {
        mekan: 'Hong Kong Siber-Finans Yüksek Kulesi',
        zorluk: 'Destansı Vurgun',
        oran: 10.5,
        kazanc: [5200, 11000],
        xp: 510,
        ganimetEsyasi: 'Donanım Güvenlik Modülü (HSM) & Özel Anahtarlar',
        detay: 'Fiber optik hatlara fiziksel müdahaleyle anlık likidite havuzunu kendi hesabına transfer ettin!'
    },
    {
        mekan: 'Cayman Adaları Gizli Offshore Bankası',
        zorluk: 'Destansı Vurgun',
        oran: 9.5,
        kazanc: [6200, 13000],
        xp: 580,
        ganimetEsyasi: 'Offshore Şirket Mühürleri & Hamiline Tahviller',
        detay: 'Tropik adadaki gizli yerleşkeye sürat teknesiyle yanaşıp vergi cennetinin gizli kasasını patlattın!'
    },
    {
        mekan: 'Siber-Kartel Soğuk Kripto Veri Merkezi',
        zorluk: 'Destansı Vurgun',
        oran: 10,
        kazanc: [5500, 11500],
        xp: 520,
        ganimetEsyasi: 'Şifreli Ledger Soğuk Cüzdanı',
        detay: 'Kuantum çözücüyle güvenlik duvarını saniyeler içinde aşıp soğuk cüzdanlardaki USDT rezervini aktardın!'
    },
    {
        mekan: 'Uluslararası Hızlı Tren Hazine Vagonu',
        zorluk: 'Destansı Vurgun',
        oran: 9,
        kazanc: [7000, 14500],
        xp: 640,
        ganimetEsyasi: 'İmparatorluk Sanat & Tahvil Sandığı',
        detay: 'Saatte 250 km hızla giden trenin tavanına helikopterden indin, hazine vagonunu ayırıp kayboldun!'
    },
    {
        mekan: 'İsviçre Alplerinde Soğuk Savaş Sığınağı Kasası',
        zorluk: 'Destansı Vurgun',
        oran: 8,
        kazanc: [8500, 17500],
        xp: 720,
        ganimetEsyasi: 'Mühürlü Tarihi Hazine Sandığı',
        detay: 'Dağın 500 metre altındaki nükleer sığınağı deldin; yüzyıllık gizli hanedan servetini boşalttın!'
    },
    {
        mekan: 'Dubai Burj Al-Khalifa Kraliyet Penthouse Kasası',
        zorluk: 'Destansı Vurgun',
        oran: 7.5,
        kazanc: [10000, 21000],
        xp: 800,
        ganimetEsyasi: 'Zümrüt Kakmalı Şeyh Tacı & Nakit Kuleleri',
        detay: 'Cam silme platformundan 150. kata sızıp kraliyet dairesindeki yüksek güvenlikli kasayı açtın!'
    },
    {
        mekan: 'Wall Street Yüksek Frekanslı Borsa Veri Odası',
        zorluk: 'Destansı Vurgun',
        oran: 7,
        kazanc: [11500, 23500],
        xp: 870,
        ganimetEsyasi: 'Gizli Arbitraj Donanımı & Transfer Protokolü',
        detay: 'Milisaniyelik borsa veri hatlarına fiziksel çip bağlayarak devasa fon transferlerini hesabına yönlendirdin!'
    },

    // 4. EFSANEVİ VURGUNLAR
    {
        mekan: 'Kadim Ejderha Kalesi Hazine Mahzeni',
        zorluk: 'Efsanevi Vurgun',
        oran: 5.5,
        kazanc: [15000, 32000],
        xp: 1100,
        ganimetEsyasi: 'Kadim Kızıl Ejderha Yumurtası & Altın Yığını',
        detay: 'Görünmezlik peleriniyle uyuyan Kızıl Ejderhanın burnunun dibine kadar girdin ve en değerli sandığı kaçırdın!'
    },
    {
        mekan: 'Vatikan Gizli Arşivleri & Kutsal Hazine Odası',
        zorluk: 'Efsanevi Vurgun',
        oran: 4.8,
        kazanc: [18000, 38000],
        xp: 1250,
        ganimetEsyasi: 'Altın Varaklı İlk Çağ Bilgelik Parşömenleri',
        detay: 'Yüzyıllardır kilitli yeraltı dehlizlerini aşıp tarihin en gizemli hazinesini gün yüzüne çıkardın!'
    },
    {
        mekan: 'Louvre Müzesi Gizli Yeraltı Kasası',
        zorluk: 'Efsanevi Vurgun',
        oran: 4.2,
        kazanc: [22000, 45000],
        xp: 1400,
        ganimetEsyasi: 'Napolyon\'un Pırlanta Taç Yadigârı',
        detay: 'Yapay zeka güvenlik kameralarını loopa alıp tavandan halatla süzülerek efsanevi tacı cebe indirdin!'
    },
    {
        mekan: 'Area 51 Yabancı Teknoloji Hangarı',
        zorluk: 'Efsanevi Vurgun',
        oran: 3.8,
        kazanc: [26000, 54000],
        xp: 1600,
        ganimetEsyasi: 'Tersine Mühendislik Antigravite Çipi',
        detay: 'Çöl üssünün elektromanyetik kalkanını devre dışı bırakıp dünya dışı teknolojiyi sırtlandın!'
    },
    {
        mekan: 'Fort Knox Yüksek Korumalı Külçe Ambarı',
        zorluk: 'Efsanevi Vurgun',
        oran: 3.5,
        kazanc: [28000, 58000],
        xp: 1700,
        ganimetEsyasi: 'Federal Rezerv Saf Altın Plakaları',
        detay: 'Dünyanın en iyi korunan askeri ambarına yeraltından tünel kazıp külçe altınları tırlara yükledin!'
    },
    {
        mekan: 'Antik Giza Piramidi Gizli Firavun Odası',
        zorluk: 'Efsanevi Vurgun',
        oran: 3.2,
        kazanc: [30000, 62000],
        xp: 1800,
        ganimetEsyasi: 'Saf Altın Lahit Maskesi & Anubis Asası',
        detay: 'Binlerce yıllık tuzakları ve kum labirentlerini aşıp firavun mezarının gizli hazinesini gün yüzüne çıkardın!'
    },

    // 5. MİTİK (FANTASTİK) VURGUNLAR
    {
        mekan: 'Gökyüzü Adası Büyücüler Konseyi Kasası',
        zorluk: 'Mitik (Fantastik)',
        oran: 3.0,
        kazanc: [32000, 68000],
        xp: 1900,
        ganimetEsyasi: 'Mühürlü Astral Mana Kristali & Rün Sandığı',
        detay: 'Antik rün mühürlerini çözüp bulutların üzerindeki konseyin asırlık hazinesini portaldan kaçırdın!'
    },
    {
        mekan: 'Karanlık Lordun Yeraltı Demir Kalesi',
        zorluk: 'Mitik (Fantastik)',
        oran: 2.4,
        kazanc: [42000, 85000],
        xp: 2300,
        ganimetEsyasi: 'Karanlık Güç Yüzüğü & Ruh Kristali',
        detay: 'Cehennem alevleri arasından süzülüp binlerce orkun koruduğu demir kasayı parçaladın!'
    },
    {
        mekan: 'Atlantis Batık İmparatorluk Hazine Odası',
        zorluk: 'Mitik (Fantastik)',
        oran: 1.9,
        kazanc: [55000, 110000],
        xp: 2800,
        ganimetEsyasi: 'Saf Orichalcum Kraliyet Sandığı',
        detay: 'Okyanusun 5000 metre dibinde uyuyan batık sarayın büyülü mühürlerini çözüp serveti yüzeye çıkardın!'
    },
    {
        mekan: 'Asgard Kraliyet Silah Deposu & Hazine Odası',
        zorluk: 'Mitik (Fantastik)',
        oran: 1.7,
        kazanc: [60000, 125000],
        xp: 3100,
        ganimetEsyasi: 'Uru Metalinden Tanrısal Zırh Parçaları & Hazine',
        detay: 'Gökkuşağı köprüsünden gizlice sızarak tanrıların efsanevi hazinesini portatif boyut çantana doldurdun!'
    },
    {
        mekan: 'El Dorado Kayıp Altın Şehri Sunak Kasası',
        zorluk: 'Mitik (Fantastik)',
        oran: 1.5,
        kazanc: [68000, 140000],
        xp: 3400,
        ganimetEsyasi: 'Kutsal Güneş Diski & Katı Altın Heykeller',
        detay: 'Yağmur ormanlarının derinliklerinde gizlenen altın tapınağın ana kasasını çözüp kayboldun!'
    },

    // 6. İLAHİ & KOZMİK VURGUNLAR
    {
        mekan: 'Galaktik İmparatorluk Yıldız Kruvazörü',
        zorluk: 'İlahi & Kozmik Vurgun',
        oran: 1.4,
        kazanc: [75000, 160000],
        xp: 3600,
        ganimetEsyasi: 'Kozmik Karanlık Madde Reaktör Çekirdeği',
        detay: 'Işık hızında seyreden Yıldız Kruvazörünün ana kasasını hackledin ve evrenin en değerli çekirdeğiyle ışınlandın!'
    },
    {
        mekan: 'Olimpos Dağı Tanrıların Altın Kasası',
        zorluk: 'İlahi & Kozmik Vurgun',
        oran: 0.9,
        kazanc: [110000, 240000],
        xp: 5000,
        ganimetEsyasi: 'Tanrısal Nektar & Sonsuzluk Kadehi',
        detay: 'Şimşek fırtınalarının arasından Olimpos\'un zirvesine tırmandın ve tanrıların kutsal hazinesini aşırdın!'
    },
    {
        mekan: 'Kozmik Hiçlik Çekirdeği Muhafaza Merkezi',
        zorluk: 'İlahi & Kozmik Vurgun',
        oran: 0.7,
        kazanc: [140000, 310000],
        xp: 6800,
        ganimetEsyasi: 'Sonsuz Evren Çekirdeği Küresi',
        detay: 'Hiçliğin merkezindeki yerçekimsiz kasayı antimadde matkabıyla delip kainatın en saf enerjisini kaptın!'
    },
    {
        mekan: 'Zaman Gezginleri Kronos Hazine Arşivi',
        zorluk: 'İlahi & Kozmik Vurgun',
        oran: 0.6,
        kazanc: [160000, 350000],
        xp: 7600,
        ganimetEsyasi: 'Zamanı Geri Alan Kronos Saati',
        detay: 'Farklı yüzyıllardan toplanmış paha biçilmez antika hazineleri zaman döngüsü durmuşken sırtlandın!'
    },
    {
        mekan: 'Evrenler Arası Boyutlar Bankası (Multiverse Vault)',
        zorluk: 'İlahi & Kozmik Vurgun',
        oran: 0.5,
        kazanc: [180000, 400000],
        xp: 8500,
        ganimetEsyasi: 'Zaman Çizgisini Yöneten Boyut Kristali',
        detay: 'Zaman ve mekanın ötesindeki kuantum kasasını patlatıp çoklu evrenlerin ortak rezervini tek seferde çaldın!'
    }
];

const BASARISIZ_SENARYOLAR = [
    { ceza: [150, 450], detay: 'Kasa şifresini kırarken sessiz sinyal tetiklendi! Özel Harekat timleri binayı kuşattı, rüşvet vererek zor kurtuldun.' },
    { ceza: [200, 600], detay: 'Kaçış aracının motoru arıza yaptı! Devriye gezen zırhlı polis ekiplerine yakalandın ve kefalet ödemek zorunda kaldın.' },
    { ceza: [250, 750], detay: 'Lazer koridorunda ayağın kaydı ve çelik kafes üstüne kapandı! Avukatın seni kurtarmak için cüzdanını biraz hafifletti.' },
    { ceza: [300, 900], detay: 'İçerideki köstebek seni sattı! Kasayı açtığında içinde ganimet yerine SWAT ekibi seni bekliyordu.' },
    { ceza: [180, 520], detay: 'Siber güvenlik yapay zekası IP adresini ve maskeni deşifre etti! Hesabına anında adli para cezası kesildi.' },
    { ceza: [220, 650], detay: 'Kasa odasının tavanındaki basınç sensörü patladı! Güvenlik gazı bayılttı, nezaretten çıkmak için yüksek ceza ödedin.' },
    { ceza: [280, 800], detay: 'Kaçış helikopterinin pilotu polis helikopterlerini görünce seni çatıda bırakıp kaçtı; kurtulmak için tüm paranı harcadın.' },
    { ceza: [350, 1000], detay: 'Termal kameraya yakalandın! K9 polis köpekleri kaçış güzergahını kapattı; polise yüksek miktarda uzlaşma bedeli ödedin.' },
    { ceza: [400, 1200], detay: 'Kasa şifresi kuantum kilitliydi, ters tepki yapıp alarm sirenlerini tüm şehre duyurdu; avukat ordusu seni zor kurtardı.' },
    { ceza: [250, 700], detay: 'Liman çıkışında sahil güvenlik botları kaçış sürat tekneni ablukaya aldı; elindeki paranın bir kısmına el konuldu.' }
];

function rastgeleOperasyonSec(aktifEkipman = null, kullaniciSansi = null) {
    const aletCarpani = Number(aktifEkipman?.ayarlar?.fiyatCarpani || 1);
    const buffCarpani = Number(kullaniciSansi?.carpan || 1);
    const sansCarpani = Math.min(2500, aletCarpani * buffCarpani);

    const agirlikli = BASARILI_OPERASYONLAR.map(op => {
        let oran = op.oran;
        const z = op.zorluk;

        if (sansCarpani > 1) {
            if (z.includes('Sıradan')) oran = Math.max(5, oran / 1.5);
            else if (z.includes('Destansı')) oran = oran * (sansCarpani * 0.8);
            else if (z.includes('Efsanevi')) oran = oran * sansCarpani;
            else if (z.includes('Mitik')) oran = oran * (sansCarpani * 1.4);
            else if (z.includes('İlahi')) oran = oran * (sansCarpani * 2.0);
        }
        return { ...op, agirlik: oran };
    });

    const toplam = agirlikli.reduce((a, b) => a + b.agirlik, 0);
    let r = Math.random() * toplam;

    for (const op of agirlikli) {
        if (r < op.agirlik) return op;
        r -= op.agirlik;
    }
    return BASARILI_OPERASYONLAR[0];
}

function rastgeleArasi(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

module.exports = {
    BASARILI_OPERASYONLAR,
    BASARISIZ_SENARYOLAR,
    BEKLEME_SURESI,

    data: new SlashCommandBuilder()
        .setName('soygun')
        .setDescription('Büyük mekanlara soygun düzenle, devasa ganimetleri kap; teçhizatınla cezaları sıfırla!')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        const ayarlar = await db.ayarlariGetir(guildId);
        const soygunAyar = ayarlar?.oyun_sistemleri?.soygun;
        if (soygunAyar && soygunAyar.aktif === false) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.alarm} **Soygun Sistemi Devre Dışı:** Bu sunucuda soygun ve yeraltı operasyonları yönetici tarafından geçici olarak askıya alınmıştır.`
            });
        }

        const beklemeSuresi = (soygunAyar?.cooldown ? Number(soygunAyar.cooldown) * 60 * 1000 : BEKLEME_SURESI);
        const durum = await db.aktiviteBeklemeKontrol(guildId, userId, 'soygun', beklemeSuresi);
        if (!durum.hazir) {
            const kalanDakika = Math.ceil(durum.kalanMs / (60 * 1000));
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.alarm} Polisler ve dedektifler hala senin peşinde! Ortalık sakinleşene kadar **${kalanDakika} dakika** saklanmalısın.`
            });
        }

        // Aktif soygun ekipmanını ve kullanıcının şans takviyesini (Buff) kontrol et
        const aktifEkipman = await marketEkipman.aktifAletGetir(guildId, userId, 'soygun_araci');
        const kullaniciSansi = await sansMotoru.kullaniciSansiGetir(guildId, userId);

        await db.aktiviteBeklemeGuncelle(guildId, userId, 'soygun');

        // Başarı oranı hesabı
        const sunucuBonusu = Number(soygunAyar?.successBonus || 0) / 100;
        const ekipmanBonusu = Number(aktifEkipman?.ayarlar?.basariBonusu || 0) / 100;
        const sansBonusu = kullaniciSansi.aktif ? Math.min(0.35, (kullaniciSansi.carpan - 1) * 0.08) : 0;
        const toplamBonus = sunucuBonusu + ekipmanBonusu + sansBonusu;

        const basariSans = Math.max(0.25, Math.min(0.96, 0.60 + toplamBonus));
        const basarili = Math.random() < basariSans;

        let aletSonuc = null;

        if (basarili) {
            const senaryo = rastgeleOperasyonSec(aktifEkipman, kullaniciSansi);
            const [minK, maxK] = senaryo.kazanc;
            const hamGanimet = rastgeleArasi(minK, maxK);

            const ganimetCarpani = Number(aktifEkipman?.ayarlar?.fiyatCarpani || 1.0);
            const sansGanimetCarpani = (kullaniciSansi.aktif && Number(kullaniciSansi.carpan) > 1)
                ? (1.0 + Math.min(4.0, (Number(kullaniciSansi.carpan) - 1) * 0.05))
                : 1.0;
            const ganimet = Math.round(hamGanimet * ganimetCarpani * sansGanimetCarpani);
            const toplamXp = Math.round(senaryo.xp * (ganimetCarpani > 1 ? 1.3 : 1));

            await db.withTransaction(async connection => {
                await db.bakiyeEkle(connection, guildId, userId, ganimet);
                if (aktifEkipman) {
                    aletSonuc = await marketEkipman.aletKullan(connection, guildId, userId, aktifEkipman);
                }
            });

            const renk = senaryo.zorluk.includes('İlahi') ? '#f1c40f' :
                         senaryo.zorluk.includes('Mitik') ? '#00d2d3' :
                         senaryo.zorluk.includes('Efsanevi') ? '#e74c3c' :
                         senaryo.zorluk.includes('Destansı') ? '#9b59b6' :
                         senaryo.zorluk.includes('Nadir') ? '#3498db' : '#2ecc71';

            let ekipmanMetni = '';
            if (aktifEkipman && aletSonuc) {
                if (aletSonuc.kirildi) {
                    ekipmanMetni = `\n${EMOJILER.Cross_Animated || EMOJILER.ret} **TEÇHİZAT TÜKENDİ!** \`${aktifEkipman.isim}\` operasyon sonrasında kullanılamaz hale geldi! Yeni alet için **\`.market\`** yaz.`;
                } else {
                    ekipmanMetni = `\n${aktifEkipman.emoji || EMOJILER.kalkan} **Kullanılan Teçhizat:** \`${aktifEkipman.isim}\` \`[${aletSonuc.kalanKullanim}/${aletSonuc.maxKullanim} Kullanım]\` • **+%${aktifEkipman.ayarlar.basariBonusu} Başarı & ${aktifEkipman.ayarlar.fiyatCarpani}x Ganimet!**`;
                }
            }

            let sansMetni = '';
            if (kullaniciSansi?.aktif) {
                const durumIkonu = kullaniciSansi.tur === 'sinirsiz' ? EMOJILER.sonsuzluk : EMOJILER.sure;
                const kalanMetin = kullaniciSansi.tur === 'sinirsiz' ? 'Sınırsız' : `${Math.ceil(kullaniciSansi.kalanMs / 60000)} dk kaldı`;
                sansMetni = `\n${EMOJILER.sans} **Özel Şans Takviyesi:** \`${kullaniciSansi.carpan}x Şans\` (${durumIkonu} \`${kalanMetin}\`) • **+%${Math.round(sansBonusu * 100)} Başarı!**`;
            }

            const embed = new EmbedBuilder()
                .setColor(renk)
                .setAuthor({
                    name: `${interaction.user.displayName || interaction.user.username} • Kusursuz Soygun Operasyonu`,
                    iconURL: interaction.user.displayAvatarURL?.() || undefined
                })
                .setTitle(`${EMOJILER.banka} ${senaryo.mekan} Vurgunu!`)
                .setDescription([
                    `> *${senaryo.detay}*`,
                    ekipmanMetni,
                    sansMetni,
                    '',
                    `${EMOJILER.parilti} **Operasyon Sınıfı:** \`${senaryo.zorluk}\``,
                    `${EMOJILER.elmas} **Çalınan Özel Parça:** \`${senaryo.ganimetEsyasi}\``,
                    `${EMOJILER.para_torbasi} **Karaborsa Nakit Kazancı:** \`+${ganimet.toLocaleString('tr-TR')} USDT\``,
                    `${EMOJILER.parilti} **Soygun Puanı:** \`+${toplamXp} Puan\``,
                    '',
                    `${EMOJILER.onay} *İzini tamamen kaybettirdin ve ganimeti anında soğuk cüzdanına aktardın!*`
                ].filter(Boolean).join('\n'))
                .setFooter({ text: 'Yukiora Tech • Yeraltı Operasyon Merkezi • Teçhizatlar: .market' })
                .setTimestamp();

            // Eğlence Sistemleri Ortak Log Kanalına Bildirim
            const logKanalId = ayarlar?.oyun_sistemleri?.eglence_log_kanal || soygunAyar?.logKanalId;
            if (logKanalId) {
                try {
                    const logKanal = interaction.guild?.channels?.cache?.get(logKanalId);
                    if (logKanal && logKanal.isTextBased()) {
                        const ekipmanBilgi = aktifEkipman ? ` (${aktifEkipman.isim} ile)` : '';
                        const duyuru = new EmbedBuilder()
                            .setColor(renk)
                            .setTitle('Başarılı Soygun Vurgunu!')
                            .setDescription(`> ${EMOJILER.banka} <@${userId}> **${senaryo.mekan}** kasasını patlatıp \`+${ganimet.toLocaleString('tr-TR')} USDT\` ganimetle kayboldu!${ekipmanBilgi}\n> **Operasyon:** \`${senaryo.zorluk}\` • **Parça:** \`${senaryo.ganimetEsyasi}\``)
                            .setFooter({ text: 'Yukiora Tech' })
                            .setTimestamp();
                        void logKanal.send({ embeds: [duyuru] }).catch(() => null);
                    }
                } catch {}
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        } else {
            const senaryo = BASARISIZ_SENARYOLAR[Math.floor(Math.random() * BASARISIZ_SENARYOLAR.length)];
            const cezaCarpaniSunucu = Number(soygunAyar?.penaltyMultiplier || 1.0);
            const aletCezaCarpani = aktifEkipman?.ayarlar?.cezaCarpani !== undefined ? Number(aktifEkipman.ayarlar.cezaCarpani) : 1.0;

            const hamCeza = rastgeleArasi(senaryo.ceza[0], senaryo.ceza[1]);
            const cezaMiktari = Math.round(hamCeza * cezaCarpaniSunucu * aletCezaCarpani);

            await db.withTransaction(async connection => {
                if (cezaMiktari > 0) {
                    await db.bakiyeCikar(connection, guildId, userId, cezaMiktari);
                }
                if (aktifEkipman) {
                    aletSonuc = await marketEkipman.aletKullan(connection, guildId, userId, aktifEkipman);
                }
            });

            let cezaDurumMetni = `${EMOJILER.para} **Ödenen Kefalet & Ceza:** \`-${cezaMiktari.toLocaleString('tr-TR')} USDT\``;
            if (aletCezaCarpani === 0 && cezaMiktari === 0) {
                cezaDurumMetni = `${EMOJILER.kalkan} **Ceza Muafiyeti Aktif:** \`${aktifEkipman?.isim}\` sayesinde polis takibinden sıyrılarak **0 USDT** ceza ile sıyrıldın!`;
            }

            let ekipmanMetni = '';
            if (aktifEkipman && aletSonuc) {
                if (aletSonuc.kirildi) {
                    ekipmanMetni = `\n${EMOJILER.Cross_Animated || EMOJILER.ret} **TEÇHİZAT TÜKENDİ!** \`${aktifEkipman.isim}\` kaçış sırasında kullanılamaz hale geldi!`;
                } else {
                    ekipmanMetni = `\n${aktifEkipman.emoji || EMOJILER.kalkan} **Kullanılan Teçhizat:** \`${aktifEkipman.isim}\` \`[${aletSonuc.kalanKullanim}/${aletSonuc.maxKullanim} Kullanım]\``;
                }
            }

            const embed = new EmbedBuilder()
                .setColor('#e74c3c')
                .setAuthor({
                    name: `${interaction.user.displayName || interaction.user.username} • Baskın & Yakalanma!`,
                    iconURL: interaction.user.displayAvatarURL?.() || undefined
                })
                .setTitle('OPERASYON PATLADI, YAKALANDIN!')
                .setDescription([
                    `> *${senaryo.detay}*`,
                    ekipmanMetni,
                    '',
                    cezaDurumMetni,
                    `${EMOJILER.kalkan} **Durum:** *Kefaleti ödeyip arka kapıdan çıktın; bir sonraki vurgun için marketten daha iyi ekipman al!*`
                ].filter(Boolean).join('\n'))
                .setFooter({ text: 'Yukiora Tech • Yeraltı Operasyon Merkezi • Teçhizatlar: .market' })
                .setTimestamp();

            // Eğlence Sistemleri Ortak Log Kanalına Bildirim (Yakalanma)
            const logKanalId = ayarlar?.oyun_sistemleri?.eglence_log_kanal || soygunAyar?.logKanalId;
            if (logKanalId) {
                try {
                    const logKanal = interaction.guild?.channels?.cache?.get(logKanalId);
                    if (logKanal && logKanal.isTextBased()) {
                        const duyuru = new EmbedBuilder()
                            .setColor('#e74c3c')
                            .setTitle('Soygun Patladı, Polis Yakaladı!')
                            .setDescription(`> ${EMOJILER.alarm} <@${userId}> **${senaryo.mekan}** operasyonunda yakalandı!\n> **Kefalet & Ceza:** \`-${cezaMiktari.toLocaleString('tr-TR')} USDT\``)
                            .setFooter({ text: 'Yukiora Tech' })
                            .setTimestamp();
                        void logKanal.send({ embeds: [duyuru] }).catch(() => null);
                    }
                } catch {}
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }
    }
};
