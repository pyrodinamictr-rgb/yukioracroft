'use strict';

/**
 * Yukiora - Kategorili & Tam Düzenlenebilir Edebi İltifat Motoru v3.0
 *
 * Özellikler:
 * 1. Kategorili İltifat Havuzu (Edebiyat & Şiir, Felsefe & Bilgelik, Romantik & Zarif, Anime & Pop Kültür, Motivasyon & Dostluk, Özel).
 * 2. Tam CRUD Desteği: Dashboard ve bottan yeni iltifat ekleme, mevcut iltifatları düzenleme, silme ve kategori filtreleme.
 * 3. Kalıcı Depolama: Yapılan tüm ekleme ve düzenlemeler `data/iltifat_havuzu.json` dosyasına anında kaydedilir ve botta sıcak (hot) olarak devreye girer.
 * 4. Sıfır Tekrar & 10sn Aktif Sohbet Kuralı.
 */

const fs = require('node:fs');
const path = require('node:path');
const { EMOJILER } = require('../emojiler.js');

const VERI_DOSYASI = path.resolve(__dirname, '../../data/iltifat_havuzu.json');

let HEDEF_KANAL_ID = '1542268437240357014';
let TETIKLENME_MESAJ_SAYISI = 50;
let AKTIF_SURE_MS = 10 * 1000;
let MIN_AKTIF_MESAJ_SAYISI = 2;

const ILTIFAT_KATEGORILERI = Object.freeze({
    edebiyat: { kod: 'edebiyat', ad: 'Türk & Dünya Edebiyatı', renk: '#ec4899' },
    siir: { kod: 'siir', ad: 'Klasik & Modern Şiir', renk: '#a855f7' },
    felsefe: { kod: 'felsefe', ad: 'Felsefe, Doğa & Derinlik', renk: '#38bdf8' },
    anime: { kod: 'anime', ad: 'Anime & Fantastik Evren', renk: '#f59e0b' },
    motivasyon: { kod: 'motivasyon', ad: 'Motivasyon, Neşe & Dostluk', renk: '#10b981' },
    ozel: { kod: 'ozel', ad: 'Sunucu Özel İltifatları', renk: '#f43f5e' }
});

let aktifKategoriler = new Set(Object.keys(ILTIFAT_KATEGORILERI));

// Varsayılan 100+ Kategorili İltifat Koleksiyonu
const VARSAYILAN_ILTIFAT_LISTESI = [
    // Türk & Modern Şiir (siir)
    { id: 'ilt_1', kategori: 'siir', metin: 'Cemal Süreya\'nın dediği gibi: "Senin bir havan var beni asil yapan." Varlığın bu sohbete zarafet katıyor.' },
    { id: 'ilt_2', kategori: 'siir', metin: 'Özdemir Asaf misali: "Sana gitme demeyeceğim ama gitme, incinirsin..." Varlığın burayı güzelleştiren en duru mısra gibi.' },
    { id: 'ilt_3', kategori: 'siir', metin: 'Turgut Uyar\'ın "Göğe Bakma Durağı"nda buluşmuşuz sanki; nereye baksak senin bıraktığın o sakin ve dingin tebessüm var.' },
    { id: 'ilt_4', kategori: 'siir', metin: 'Attila İlhan\'ın "Ben sana mecburum bilemezsin" dizelerindeki o derin, sarsıcı ve büyüleyici zarafet gibisin.' },
    { id: 'ilt_5', kategori: 'siir', metin: 'Nazım Hikmet\'in "En güzel günlerimiz henüz yaşamadıklarımız" derken müjdelediği o umut dolu bahar sabahı gibisin.' },
    { id: 'ilt_6', kategori: 'siir', metin: 'Ahmed Arif\'in dediği gibi: "Terketmedi sevdan beni, aç kaldım, susuz kaldım..." Sohbete her gelişin çöle yağan nisan yağmuru gibi ferahlık getiriyor.' },
    { id: 'ilt_7', kategori: 'siir', metin: 'Edip Cansever\'in "Masa da masaymış ha!" dediği gibi; sen sohbete dahil oldun mu ortama incelik, neşe ve koca bir bahar doluyor.' },
    { id: 'ilt_8', kategori: 'siir', metin: 'Cahit Sıtkı Tarancı\'nın "Haydi Abbas, vakit tamam!" telaşını unutturan o sonsuz ve huzurlu akşamüstü serinliği gibisin.' },
    { id: 'ilt_9', kategori: 'siir', metin: 'Didem Madak\'ın dediği gibi: "Çiçekli şiirler yazmama vesile olan" o nadide ve zarif insanlardan birisin.' },
    { id: 'ilt_10', kategori: 'siir', metin: 'Sezai Karakoç\'un "Mona Rosa"sında saklı kalan siyah güller kadar asil ve büyüleyici bir duruşun var.' },
    { id: 'ilt_11', kategori: 'siir', metin: 'Orhan Veli\'nin "Gün olur, alır başımı giderim..." dediği masmavi deniz kıyısı kadar hür, berrak ve samimisin.' },
    { id: 'ilt_12', kategori: 'siir', metin: 'Ümit Yaşar Oğuzcan\'ın en hüzünlü anında bile karanlığı dağıtan o kırılgan ama sönmeyen son feneri gibisin.' },
    { id: 'ilt_13', kategori: 'siir', metin: 'İlhan Berk\'in atlasında keşfedilmeyi bekleyen, haritaların henüz çizemediği en güzel şiir kasabası gibisin.' },
    { id: 'ilt_14', kategori: 'siir', metin: 'Cahit Zarifoğlu\'nun "Yedi Güzel Adam"ında bahsettiği o içten, derin ve samimi ruhlardan birisin.' },
    { id: 'ilt_15', kategori: 'siir', metin: 'Şükrü Erbaş\'ın "Ömür Hanım\'la Güz Konuşmaları"nda aradığı o sığınılacak dingin ve sıcacık limansın.' },
    { id: 'ilt_16', kategori: 'siir', metin: 'İsmet Özel\'in mısralarındaki tavizsiz duruş gibi; sözlerin net, ruhun ise bir o kadar asil ve derin.' },
    { id: 'ilt_17', kategori: 'siir', metin: 'Cemal Süreya\'nın "Gözlerin göz değil, gözistan..." dediği cinsten; bakışın ve sözlerin koca bir şehri aydınlatmaya yeter.' },
    { id: 'ilt_18', kategori: 'siir', metin: 'Necip Fazıl\'ın "Kaldırımlar"ında yalnız yürüyen bir yolcunun başını kaldırdığında gökte gördüğü kutup yıldızısın.' },
    { id: 'ilt_19', kategori: 'siir', metin: 'Gülten Akın\'ın "Kestim kara saçlarımı..." dediği o cesur ve özgür ruhun bu çağdaki en asil yansımasısın.' },
    { id: 'ilt_20', kategori: 'siir', metin: 'Behçet Necatigil\'in "Sevgilerde" şiirinde ertelenen o bütün sevgileri bir anda yaşatan sıcacık bir tebessümsün.' },

    // Türk & Dünya Edebiyatı (edebiyat)
    { id: 'ilt_21', kategori: 'edebiyat', metin: 'Sabahattin Ali\'nin Kürk Mantolu Madonna\'sındaki Raif Efendi\'nin kalbine dokunan o eşsiz ve naif portre gibisin.' },
    { id: 'ilt_22', kategori: 'edebiyat', metin: 'Ahmet Hamdi Tanpınar\'ın "Ne içindeyim zamanın, ne de büsbütün dışında..." dediği o yekpare, geniş anın ortasındaki huzursun.' },
    { id: 'ilt_23', kategori: 'edebiyat', metin: 'Dostoyevski\'nin "Beyaz Geceler"indeki Nastenka\'nın umudu kadar canlı ve pırıl pırıl bir ışıltıya sahipsin.' },
    { id: 'ilt_24', kategori: 'edebiyat', metin: 'Franz Kafka\'nın Milena\'ya Mektuplar\'da sayfalarca anlatmaya çalıştığı o eşsiz zarafeti hatırlatıyorsun.' },
    { id: 'ilt_25', kategori: 'edebiyat', metin: 'Kemal Tahir\'in bozkırında açan tek bir gelincik çiçeği gibi; hem dayanıklı hem de göz alıcı bir güzelliktesin.' },
    { id: 'ilt_26', kategori: 'edebiyat', metin: 'Oğuz Atay\'ın Tutunamayanlar\'ına inat, hayata ve insanlara böylesine sımsıkı ve sevgiyle tutunman ne kadar ilham verici.' },
    { id: 'ilt_27', kategori: 'edebiyat', metin: 'Victor Hugo\'nun Sefiller\'de karanlığı aydınlatan o saf merhamet ve insan sevgisi senin kalbinde yaşıyor.' },
    { id: 'ilt_28', kategori: 'edebiyat', metin: 'Stefan Zweig\'ın "Bilinmeyen Bir Kadının Mektubu"nda tasvir ettiği o derin, asil ve sarsılmaz bağlılık gibisin.' },
    { id: 'ilt_29', kategori: 'edebiyat', metin: 'Antoine de Saint-Exupéry\'nin Küçük Prens\'e söylediği gibi: "İnsan ancak yüreğiyle baktığı zaman gerçeği görebilir." Sen yüreğiyle bakanlardansın.' },
    { id: 'ilt_30', kategori: 'edebiyat', metin: 'Albert Camus\'nün "Tersi ve Yüzü"nde aradığı o berrak Akdeniz güneşi gibi etrafına ışık ve yaşam saçıyorsun.' },
    { id: 'ilt_31', kategori: 'edebiyat', metin: 'Sabahattin Ali\'nin Değirmen\'inde çalan o büyüleyici keman melodisi gibi, dokunduğun her anı unutulmaz kılıyorsun.' },
    { id: 'ilt_32', kategori: 'edebiyat', metin: 'Oğuz Atay\'ın "Kelimeler, albayım, bazı anlamlara gelmiyor" dediği yerde, tek başına en güzel anlamları yaratan insansın.' },
    { id: 'ilt_33', kategori: 'edebiyat', metin: 'Rainer Maria Rilke\'nin "Genç Bir Şaire Mektuplar"ında bahsettiği o zengin ve asil iç dünyanın canlı bir timsalisin.' },
    { id: 'ilt_34', kategori: 'edebiyat', metin: 'Pablo Neruda\'nın "Yirmi Aşk Şiiri"nde anlattığı o gökyüzü mavisi ve derin deniz dinginliği bakışlarında saklı.' },
    { id: 'ilt_35', kategori: 'edebiyat', metin: 'Charles Baudelaire\'in "Kötülük Çiçekleri" arasında bile saf kalmayı başaran o nadide beyaz zambak gibisin.' },

    // Felsefe, Doğa & Derinlik (felsefe)
    { id: 'ilt_36', kategori: 'felsefe', metin: 'Özdemir Asaf\'ın "Bütün renkler aynı hızla kirleniyordu, birinciliği beyaza verdiler..." sözündeki o kirlenmemiş beyaz gibisin.' },
    { id: 'ilt_37', kategori: 'felsefe', metin: 'Mevlana\'nın engin hoşgörüsü ve bilgeliği gibi; konuştuğun her cümlede insanın kalbini ferahlatan bir derinlik var.' },
    { id: 'ilt_38', kategori: 'felsefe', metin: 'Fuzuli\'nin "Su Kasidesi"ndeki o berrak ve arı akış gibi; sözlerin insanın ruhuna şifa gibi dokunuyor.' },
    { id: 'ilt_39', kategori: 'felsefe', metin: 'Halil Cibran\'ın "Ermiş"indeki sevgi ve dostluk dersleri gibi, sohbetin insan ruhunu tazeleyen bir pınar adeta.' },
    { id: 'ilt_40', kategori: 'felsefe', metin: 'Ömer Hayyam\'ın bir kadehte bulduğu hayat neşesi ve bilgeliği gibi; varlığın hayatı daha anlamlı ve keyifli kılıyor.' },
    { id: 'ilt_41', kategori: 'felsefe', metin: 'Şeyh Galip\'in "Hüsn ü Aşk"ındaki ateş denizinde açan mumdan gemiler kadar cesur ve hayal gücünü aşan bir güzelliktesin.' },
    { id: 'ilt_42', kategori: 'felsefe', metin: 'Hafız-ı Şirazi\'nin Şiraz bağlarında bülbüllere ilham veren o kadim ve zamansız güzelliği hatırlatıyorsun.' },
    { id: 'ilt_43', kategori: 'felsefe', metin: 'Bir kütüphanenin unutulmuş rafında sararmış sayfaların arasından parıldayan o en kıymetli el yazması eser gibisin.' },
    { id: 'ilt_44', kategori: 'felsefe', metin: 'Bir sonbahar yaprağının suya düşerken çıkardığı o kusursuz ahenk, sesinde ve tavırlarında gizli.' },
    { id: 'ilt_45', kategori: 'felsefe', metin: 'Bir nisan yağmuru sonrası toprak kokusunun insana verdiği o tarifsiz ferahlık ve dinginlik gibisin.' },

    // Anime & Fantastik Evren (anime)
    { id: 'ilt_46', kategori: 'anime', metin: 'Gojo Satoru\'nun Sonsuzluk (Infinity) tekniği gibisin; karizman ve enerjinle arana kimse mesafe koyamıyor!' },
    { id: 'ilt_47', kategori: 'anime', metin: 'Howl\'un Yürüyen Şatosu\'ndaki o büyülü yıldız ateşi Calcifer gibi, girdiğin her sohbeti anında ısıtıp canlandırıyorsun.' },
    { id: 'ilt_48', kategori: 'anime', metin: 'Naruto\'nun asla pes etmeyen "Kendi Ninja Yolu" kadar kararlı, samimi ve dostlarına güven veren bir enerjin var.' },
    { id: 'ilt_49', kategori: 'anime', metin: 'Your Name (Kimi no Na wa) filmindeki alacakaranlık vakti (Kataware-doki) kadar büyüleyici ve unutulmaz bir iz bırakıyorsun.' },
    { id: 'ilt_50', kategori: 'anime', metin: 'Attack on Titan\'daki Levi Ackerman kadar soğukkanlı ve net, ama dostlarına karşı bir o kadar sadık bir duruşun var.' },
    { id: 'ilt_51', kategori: 'anime', metin: 'One Piece evreninde herkesin peşinden koştuğu o eşsiz hazine aslında senin bu sohbete kattığın samimi dostluktur.' },
    { id: 'ilt_52', kategori: 'anime', metin: 'Demon Slayer\'da Rengoku\'nun "Kalbindeki ateşi harla!" sözünün vücut bulmuş halisin; enerjinle herkesi motive ediyorsun.' },
    { id: 'ilt_53', kategori: 'anime', metin: 'Violet Evergarden\'ın yazdığı en duygulu mektup kadar zarif, incelikli ve kalbe dokunan bir üslubun var.' },
    { id: 'ilt_54', kategori: 'anime', metin: 'Stüdyo Ghibli filmlerindeki o huzurlu yaz rüzgârı ve yemyeşil tepeler gibi insana tarifsiz bir mutluluk veriyorsun.' },
    { id: 'ilt_55', kategori: 'anime', metin: 'Frieren\'in yüzyıllar geçse bile unutmadığı o en değerli anılar kadar kıymetli ve özel bir insansın.' },

    // Motivasyon, Neşe & Dostluk (motivasyon)
    { id: 'ilt_56', kategori: 'motivasyon', metin: 'Can Yücel\'in dediği gibi: "En uzak mesafe iki kafa arasındaki mesafedir." Sen ise tek bir tatlı cümlenle tüm mesafeleri eritiyorsun.' },
    { id: 'ilt_57', kategori: 'motivasyon', metin: 'Günün bütün yorgunluğunu unutturan, sıcak bir tebessümle ortama neşe saçan en güzel enerji kaynağısın.' },
    { id: 'ilt_58', kategori: 'motivasyon', metin: 'Sunay Akın\'ın kâğıttan gemilerinde taşıdığı o çocuksu sevinç ve tertemiz hayaller senin tebessümünde yaşıyor.' },
    { id: 'ilt_59', kategori: 'motivasyon', metin: 'Ataol Behramoğlu\'nun "Yaşadıklarımdan öğrendiğim bir şey var" mısrasındaki gibi; hayatı dolu dolu ve asil yaşayan birisin.' },
    { id: 'ilt_60', kategori: 'motivasyon', metin: 'Gülten Akın\'ın "Ah, kimselerin vakti yok durup ince şeyleri anlamaya" dediği çağda, o en kıymetli inceliğin ta kendisisin.' },
    { id: 'ilt_61', kategori: 'motivasyon', metin: 'Bir antik kütüphanenin kubbesinden süzülen altın ışık huzmesi gibi, karanlık anları aydınlatan ferah bir nefessin.' },
    { id: 'ilt_62', kategori: 'motivasyon', metin: 'Yüzüncü şiirin son dizesi gibi; öyle eksiksiz, öyle duru ve öyle unutulmaz bir zarafetin var.' }
];

let iltifatHavuzu = [];
let mesajSayaci = 0;
let sonDosyaMtime = 0;
const kullanilanIltifatIdleri = new Set();
const sonIltifatEdilenler = [];
const aktifSohbetHafizasi = new Map();

function havuzuSenkronla() {
    try {
        if (fs.existsSync(VERI_DOSYASI)) {
            const st = fs.statSync(VERI_DOSYASI);
            if (st.mtimeMs > sonDosyaMtime) {
                havuzuYukle();
            }
        }
    } catch {}
}

function havuzuYukle() {
    try {
        const dir = path.dirname(VERI_DOSYASI);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

        if (fs.existsSync(VERI_DOSYASI)) {
            const st = fs.statSync(VERI_DOSYASI);
            sonDosyaMtime = st.mtimeMs;
            const raw = fs.readFileSync(VERI_DOSYASI, 'utf8');
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.items) && parsed.items.length > 0) {
                iltifatHavuzu = parsed.items;
                if (parsed.hedefKanalId) HEDEF_KANAL_ID = String(parsed.hedefKanalId);
                if (parsed.tetiklenmeMesajSayisi) TETIKLENME_MESAJ_SAYISI = Number(parsed.tetiklenmeMesajSayisi);
                if (parsed.aktifSureMs) AKTIF_SURE_MS = Number(parsed.aktifSureMs);
                if (Array.isArray(parsed.aktifKategoriler) && parsed.aktifKategoriler.length > 0) {
                    aktifKategoriler = new Set(parsed.aktifKategoriler);
                }
                return;
            }
        }
    } catch (err) {
        console.warn('[Edebi İltifat] Havuz dosyası okunamadı, varsayılanlar yükleniyor:', err.message);
    }

    iltifatHavuzu = VARSAYILAN_ILTIFAT_LISTESI.map(x => ({ ...x }));
    havuzuKaydet();
}

function havuzuKaydet() {
    try {
        const dir = path.dirname(VERI_DOSYASI);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(VERI_DOSYASI, JSON.stringify({
            hedefKanalId: HEDEF_KANAL_ID,
            tetiklenmeMesajSayisi: TETIKLENME_MESAJ_SAYISI,
            aktifSureMs: AKTIF_SURE_MS,
            aktifKategoriler: [...aktifKategoriler],
            items: iltifatHavuzu
        }, null, 2), 'utf8');
        try {
            sonDosyaMtime = fs.statSync(VERI_DOSYASI).mtimeMs;
        } catch {}
    } catch (err) {
        console.error('[Edebi İltifat] Havuz dosyası kaydedilemedi:', err.message);
    }
}

havuzuYukle();

module.exports = {
    id: 'edebi_iltifat',
    name: 'Edebi & Şiirsel İltifat Motoru',
    version: '3.0.0',
    priority: 45,
    enabled: true,

    get HEDEF_KANAL_ID() { return HEDEF_KANAL_ID; },
    get TETIKLENME_MESAJ_SAYISI() { return TETIKLENME_MESAJ_SAYISI; },
    get AKTIF_SURE_MS() { return AKTIF_SURE_MS; },
    get MIN_AKTIF_MESAJ_SAYISI() { return MIN_AKTIF_MESAJ_SAYISI; },
    get ILTIFATLAR() { return iltifatHavuzu.map(x => x.metin); },
    KATEGORILER: ILTIFAT_KATEGORILERI,

    tumIltifatlariGetir(kategori = null) {
        havuzuSenkronla();
        if (kategori && kategori !== 'all' && kategori !== 'tumu') {
            return iltifatHavuzu.filter(x => x.kategori === kategori);
        }
        return iltifatHavuzu;
    },

    iltifatEkle({ metin, kategori = 'edebiyat' }) {
        havuzuSenkronla();
        const temizMetin = String(metin || '').trim();
        if (!temizMetin || temizMetin.length < 3) {
            throw new Error('İltifat metni en az 3 karakter olmalıdır.');
        }
        const katKod = ILTIFAT_KATEGORILERI[kategori] ? kategori : 'ozel';
        const yeni = {
            id: `ilt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kategori: katKod,
            metin: temizMetin
        };
        iltifatHavuzu.unshift(yeni);
        havuzuKaydet();
        return yeni;
    },

    iltifatDuzenle(id, { metin, kategori }) {
        havuzuSenkronla();
        const item = iltifatHavuzu.find(x => String(x.id) === String(id));
        if (!item) throw new Error('Düzenlenecek iltifat bulunamadı.');
        if (metin !== undefined) {
            const temiz = String(metin).trim();
            if (temiz.length < 3) throw new Error('İltifat metni çok kısa.');
            item.metin = temiz;
        }
        if (kategori && ILTIFAT_KATEGORILERI[kategori]) {
            item.kategori = kategori;
        }
        havuzuKaydet();
        return item;
    },

    iltifatSil(id) {
        havuzuSenkronla();
        const oncekiUzunluk = iltifatHavuzu.length;
        iltifatHavuzu = iltifatHavuzu.filter(x => String(x.id) !== String(id));
        if (iltifatHavuzu.length === oncekiUzunluk) {
            throw new Error('Silinecek iltifat bulunamadı.');
        }
        kullanilanIltifatIdleri.delete(String(id));
        havuzuKaydet();
        return true;
    },

    yapilandir(yeniAyar = {}) {
        havuzuSenkronla();
        if (yeniAyar.hedefKanalId) HEDEF_KANAL_ID = String(yeniAyar.hedefKanalId);
        if (yeniAyar.tetiklenmeMesajSayisi && Number(yeniAyar.tetiklenmeMesajSayisi) >= 5) {
            TETIKLENME_MESAJ_SAYISI = Math.floor(Number(yeniAyar.tetiklenmeMesajSayisi));
        }
        if (yeniAyar.aktifSureSaniye && Number(yeniAyar.aktifSureSaniye) >= 3) {
            AKTIF_SURE_MS = Math.floor(Number(yeniAyar.aktifSureSaniye) * 1000);
        }
        if (Array.isArray(yeniAyar.aktifKategoriler) && yeniAyar.aktifKategoriler.length > 0) {
            aktifKategoriler = new Set(yeniAyar.aktifKategoriler.filter(k => ILTIFAT_KATEGORILERI[k]));
        }
        havuzuKaydet();
        return this.durumGetir();
    },

    durumGetir() {
        havuzuSenkronla();
        const aktifHavuz = iltifatHavuzu.filter(x => aktifKategoriler.has(x.kategori));
        const kategoriSayilari = {};
        for (const k of Object.keys(ILTIFAT_KATEGORILERI)) {
            kategoriSayilari[k] = iltifatHavuzu.filter(x => x.kategori === k).length;
        }

        return {
            mesajSayaci,
            kalanMesaj: Math.max(0, TETIKLENME_MESAJ_SAYISI - mesajSayaci),
            tetiklenmeMesajSayisi: TETIKLENME_MESAJ_SAYISI,
            aktifSureSaniye: Math.round(AKTIF_SURE_MS / 1000),
            hedefKanalId: HEDEF_KANAL_ID,
            aktifKullaniciSayisi: aktifSohbetHafizasi.size,
            kullanilanIltifatSayisi: kullanilanIltifatIdleri.size,
            kalanBenzersizIltifatSayisi: Math.max(0, aktifHavuz.length - kullanilanIltifatIdleri.size),
            toplamIltifatSayisi: iltifatHavuzu.length,
            aktifKategoriler: [...aktifKategoriler],
            kategoriler: ILTIFAT_KATEGORILERI,
            kategoriSayilari
        };
    },

    sayacAyarla(sayi = 0) {
        mesajSayaci = Math.max(0, Number(sayi) || 0);
        return mesajSayaci;
    },

    iltifatHafizasiniSifirla() {
        kullanilanIltifatIdleri.clear();
        return true;
    },

    rastgeleIltifatSec(ozelKategori = null) {
        const secilenItem = this.rastgeleIltifatNesnesiSec(ozelKategori);
        return secilenItem ? secilenItem.metin : 'Varlığınla bu günü güzelleştirdin.';
    },

    rastgeleIltifatNesnesiSec(ozelKategori = null) {
        havuzuSenkronla();
        let uygunHavuz = iltifatHavuzu;
        if (ozelKategori && ILTIFAT_KATEGORILERI[ozelKategori]) {
            uygunHavuz = iltifatHavuzu.filter(x => x.kategori === ozelKategori);
        } else {
            uygunHavuz = iltifatHavuzu.filter(x => aktifKategoriler.has(x.kategori));
        }

        if (uygunHavuz.length === 0) uygunHavuz = iltifatHavuzu;
        if (uygunHavuz.length === 0) {
            return { id: 'fallback', kategori: 'edebiyat', metin: 'Varlığınla bu günü güzelleştirdin.' };
        }

        let secilebilir = uygunHavuz.filter(x => !kullanilanIltifatIdleri.has(x.id));
        if (secilebilir.length === 0) {
            kullanilanIltifatIdleri.clear();
            secilebilir = uygunHavuz;
        }

        const secilen = secilebilir[Math.floor(Math.random() * secilebilir.length)];
        kullanilanIltifatIdleri.add(secilen.id);
        return secilen;
    },

    async iltifatGonder(channel, guild, tetikleyenId = null, core = null, ozelKategori = null) {
        if (!channel) return false;

        const botUserId = core?.client?.user?.id || channel.client?.user?.id;
        const suAn = Date.now();
        const aktifAdaylar = new Map();

        try {
            if (typeof channel.messages?.fetch === 'function') {
                const sonMesajlar = await channel.messages.fetch({ limit: 50 }).catch(() => null);
                if (sonMesajlar && typeof sonMesajlar.values === 'function') {
                    for (const msg of sonMesajlar.values()) {
                        const uid = msg.author?.id;
                        if (!msg.author?.bot && uid && uid !== botUserId) {
                            const mesajZamani = msg.createdTimestamp || suAn;
                            if (suAn - mesajZamani <= AKTIF_SURE_MS) {
                                const mevcut = aktifAdaylar.get(uid) || 0;
                                aktifAdaylar.set(uid, mevcut + 1);
                            }
                        }
                    }
                }
            }
        } catch {}

        for (const [uid, veri] of aktifSohbetHafizasi.entries()) {
            if (uid !== botUserId && (suAn - veri.sonZaman <= AKTIF_SURE_MS)) {
                const mevcut = aktifAdaylar.get(uid) || 0;
                aktifAdaylar.set(uid, Math.max(mevcut, veri.mesajSayisi));
            }
        }

        let nitelikliAdaylar = [];
        for (const [uid, sayi] of aktifAdaylar.entries()) {
            if (sayi >= MIN_AKTIF_MESAJ_SAYISI) {
                nitelikliAdaylar.push(uid);
            }
        }

        if (nitelikliAdaylar.length === 0) {
            nitelikliAdaylar = Array.from(aktifAdaylar.keys());
        }

        if (nitelikliAdaylar.length === 0 && tetikleyenId && tetikleyenId !== botUserId) {
            nitelikliAdaylar.push(tetikleyenId);
        }

        if (nitelikliAdaylar.length === 0) return false;

        let secilecekHavuz = nitelikliAdaylar;
        if (nitelikliAdaylar.length > 1) {
            const filtrelenmis = nitelikliAdaylar.filter(id => !sonIltifatEdilenler.slice(-3).includes(id));
            if (filtrelenmis.length > 0) {
                secilecekHavuz = filtrelenmis;
            }
        }

        const secilenId = secilecekHavuz[Math.floor(Math.random() * secilecekHavuz.length)];

        sonIltifatEdilenler.push(secilenId);
        if (sonIltifatEdilenler.length > 10) {
            sonIltifatEdilenler.shift();
        }

        const iltifatNesnesi = this.rastgeleIltifatNesnesiSec(ozelKategori);
        const katEmoji = iltifatNesnesi.kategori === 'siir'
            ? (EMOJILER.kalp_mor || EMOJILER.parilti)
            : iltifatNesnesi.kategori === 'edebiyat'
                ? (EMOJILER.kalp_pembe || EMOJILER.parilti)
                : iltifatNesnesi.kategori === 'felsefe'
                    ? (EMOJILER.kelebek || EMOJILER.parilti)
                    : iltifatNesnesi.kategori === 'anime'
                        ? (EMOJILER.dans || EMOJILER.parilti)
                        : (EMOJILER.kalp_tac || EMOJILER.parilti);
        const gonderilecekMesaj = `<@${secilenId}>\n> ${katEmoji} ❝ *${iltifatNesnesi.metin}* ❞ ${EMOJILER.parilti || ''}`;

        try {
            await channel.send({ content: gonderilecekMesaj });
            return true;
        } catch (err) {
            console.error('[Edebi İltifat] Mesaj gönderilemedi:', err.message);
            return false;
        }
    },

    events: {
        async messageCreate(message, core) {
            if (!message || message.author?.bot || !message.channel || !message.guild) return;
            havuzuSenkronla();
            if (String(message.channel.id) !== HEDEF_KANAL_ID) return;

            const uid = message.author.id;
            const suAn = Date.now();

            const mevcutVeri = aktifSohbetHafizasi.get(uid) || { sonZaman: suAn, mesajSayisi: 0 };
            mevcutVeri.sonZaman = suAn;
            mevcutVeri.mesajSayisi = (mevcutVeri.mesajSayisi || 0) + 1;
            aktifSohbetHafizasi.set(uid, mevcutVeri);

            for (const [kId, veri] of aktifSohbetHafizasi.entries()) {
                if (suAn - veri.sonZaman > AKTIF_SURE_MS) {
                    aktifSohbetHafizasi.delete(kId);
                }
            }

            mesajSayaci++;

            if (mesajSayaci >= TETIKLENME_MESAJ_SAYISI) {
                mesajSayaci = 0;
                for (const [, veri] of aktifSohbetHafizasi.entries()) {
                    veri.mesajSayisi = 0;
                }

                await module.exports.iltifatGonder(
                    message.channel,
                    message.guild,
                    message.author.id,
                    core
                );
            }
        }
    }
};
