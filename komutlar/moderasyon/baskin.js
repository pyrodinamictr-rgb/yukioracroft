'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

const bekle = ms => new Promise(res => setTimeout(res, ms));

const BASKIN_GIFLERI = [
    'https://media.tenor.com/M6LgO0b87s0AAAAC/fbi-swat.gif',
    'https://media.tenor.com/6a-0Qx-Wn2AAAAAC/door-kick-fbi.gif',
    'https://media.tenor.com/h5HqZ6Yh8aUAAAAC/police-raid.gif',
    'https://media.tenor.com/PZ8G6-1Fj2QAAAAC/swat-breach.gif',
    'https://media.tenor.com/39aTsmc972kAAAAC/police-lights.gif',
    'https://media.tenor.com/jM8c3E3Jd54AAAAC/fbi-open-up.gif',
    'https://media.tenor.com/2sXF5rD_3WAAAAAC/swat-police.gif',
    'https://media.tenor.com/E5Q5_tP0_QoAAAAC/police-siren.gif',
    'https://media.tenor.com/U8hW-sD2wKAAAAAC/swat-raid.gif',
    'https://media.tenor.com/p_N7B_Qv6kMAAAAC/police-car.gif',
    'https://media.tenor.com/8QpPjP_G1V4AAAAC/fbi-warning.gif',
    'https://media.tenor.com/OqD0n6l_l0YAAAAC/door-breach.gif'
];

const TAKTIK_TIMLER = [
    { ad: 'FBI SWAT Ağır Taktik Timi', lider: 'Özel Ajan Johnson', kod: 'SWAT-OMEGA' },
    { ad: 'Polis Özel Harekât (PÖH) 1. Taarruz Bölüğü', lider: 'Başkomiser Kartal', kod: 'POH-KARTAL' },
    { ad: 'Jandarma Özel Harekât (JÖH) Fırtına Timi', lider: 'Yüzbaşı Barlas', kod: 'JOH-FIRTINA' },
    { ad: 'Interpol Kırmızı Bülten Acil Müdahale Masası', lider: 'Başmüfettiş Clouseau', kod: 'INTERPOL-RED' },
    { ad: 'MİT Siber Suçlar ve İstihbarat Dairesi', lider: 'Siber Ajan 007', kod: 'MIT-CYBER' },
    { ad: 'Yukiora Emniyeti Narkotik & Ağır Mizah Şubesi', lider: 'Emniyet Amiri Rıza', kod: 'NARKO-MIZAH' },
    { ad: 'Gelir İdaresi & Mali Suçları Araştırma Timi (MASAK)', lider: 'Başdenetmen Vecihi', kod: 'MASAK-VERGI' },
    { ad: 'Gece Kartalları Taktik Müdahale Mangası', lider: 'Kıdemli Başçavuş', kod: 'KARTAL-06' },
    { ad: 'GIGN Ulusal Jandarma Müdahale Grubu', lider: 'Komutan Pierre', kod: 'GIGN-ALPHA' },
    { ad: 'GSG 9 Federal Taktik Polis Birliği', lider: 'Binbaşı Klaus', kod: 'GSG9-BLITZ' },
    { ad: 'SAS Özel Hava Servisi Terörle Mücadele Timi', lider: 'Yüzbaşı Price', kod: 'SAS-BRAVO6' },
    { ad: 'Sahil Güvenlik & Kaçak Puding Operasyon Timi', lider: 'Üsteğmen Deniz', kod: 'SAHIL-PUDING' },
    { ad: 'Asayiş Şube Gayri-Resmi Gece Kuşları Timi', lider: 'Komiser Muavini Memoli', kod: 'ASAYIS-GECE' },
    { ad: 'Belediye Zabıtası & Kaçak Seyyar Satıcı Avcıları', lider: 'Başkomiser Zabıta İrfan', kod: 'ZABITA-SEYYAR' },
    { ad: 'Yukiora Federal Dedektiflik & Anti-Cringe Masası', lider: 'Dedektif Sherlock', kod: 'CRINGE-PATROL' },
    { ad: 'Oto Hırsızlık & Sanal Egzoz Patlatma Müfettişliği', lider: 'Usta Çırak Hasan', kod: 'SANAL-EGZOZ' },
    { ad: 'Gümrük Muhafaza & Kaçak Enerji İçeceği Timi', lider: 'Muhafaza Müdürü Necmi', kod: 'GUMRUK-RED' },
    { ad: 'Derin Discord İstihbarat & Troll Tasfiye Taburu', lider: 'General Ping', kod: 'DISCORD-GHOST' },
    { ad: 'K9 Özel Köpekli Narkotik ve Abur Cubur Koklama Timi', lider: 'Eğitmen Çavuş & Kurt Köpeği Roket', kod: 'K9-ROKET' },
    { ad: 'Trafik Denetleme & Radar Hız Tuzağı Baskın Mangası', lider: 'Fahri Müfettiş Hilmi', kod: 'RADAR-CEZA' },
    { ad: 'Tüketici Hakları Hakem Heyeti & İade Kabul Etmeme Birimi', lider: 'Hakem Başkanı Cevdet', kod: 'TUKETICI-RED' },
    { ad: 'KYK Yurt Güvenliği & Kaçak Kettle Arama Komandoları', lider: 'Nöbetçi Yurt Müdürü', kod: 'KYK-KETTLE' },
    { ad: 'Sanayi Sitesi Ağır Rot-Balans ve Egzoz Denetim Timi', lider: 'Kaportacı Muhittin Usta', kod: 'SANAYI-ROT' },
    { ad: 'Vakıflar ve Tarihi Eser Kaçakçılığı Önleme Şubesi', lider: 'Arkeolog Komiser Selim', kod: 'TARIH-DEFINE' },
    { ad: 'Sivil Savunma & Afet Bölgesi Kaçak Çorba Dağıtım Ekibi', lider: 'Aşçıbaşı Remzi Usta', kod: 'CORBA-ACIL' }
];

const GIRIS_YONTEMLERI = [
    'Zırhlı koçbaşıyla çelik kapıyı tek darbede un ufak ederek içeri daldı!',
    'Helikopterden balkona halatla iniş yaparak camları patlatıp salona indi!',
    'Bacadan gaz ve sis bombası atarak şüpheliyi öksürük krizine sokup etkisiz hale getirdi!',
    'Kurye kılığında "Abi çiğ köfte siparişiniz geldi" diyerek kapıyı açtırıp ters kelepçeyi vurdu!',
    'Zırhlı Kobra aracıyla oturma odasının duvarını yıkıp doğrudan içeri girdi!',
    'Havalandırma boşluğundan ninja taklaları atarak şüphelinin tepesine bindi!',
    'Pencereyi vantuzla kesip içeriye flaş bombası fırlatarak şüpheliyi anında kör etti!',
    'Su sayacı okuma memuru numarasıyla kapıyı çalıp içeriye sis bombası yuvarladı!',
    'Çatı kiremitlerini kırıp doğrudan yatak odasına paraşütle iniş yaptı!',
    'Bahçe kapısını C4 ile patlatıp lazerli tüfeklerle odayı çepeçevre kuşattı!',
    'Tavandan SWAT iple sarkarak şüphelinin klavyesini elinden tereyağından kıl çeker gibi kaptı!',
    'Komşu teyze kılığında "Tuz istemeye geldim evladım" diyerek kapıyı açtırıp içeriye daldı!',
    'Fiber internet teknik servisi kılığında modeme format atma bahanesiyle içeri sızıp evi bastı!',
    'Dron filosuyla pencereden içeriye flaş bombası bırakıp şüpheliyi yorganın altında yakaladı!',
    'Kargo kuryesi süsü verip "1 kuruşluk iade teslimatınız var" diyerek kapıyı aralatıp daldı!',
    'Elektrik faturası kontrol memuru bahanesiyle sigortaları indirip şüpheliyi karanlıkta ters kelepçeledi!',
    'Alt kattaki komşunun tavanından dinamitle delik açıp şüphelinin döner koltuğunun altına fırladı!',
    'Damacana su getirme bahanesiyle 19 litrelik damacanayı koçbaşı gibi kullanıp kapıyı indirdi!',
    'Pencereleri termal lazerle kesip içeriye aynı anda 6 adet ses bombası fırlattı!',
    'Yangın merdiveninden sessizce süzülüp balkondaki çamaşır iplerini kamuflaj olarak kullanarak daldı!',
    'Tüpgazcı kılığında kapıya dayanıp "Abla tüpü değiştirmeye geldik" diyerek içeriye çullandı!',
    'Duvarı hilti ve beton kırıcıyla 3 saniyede delip şüphelinin yatak odasına doğrudan giriş yaptı!',
    'Apartman yöneticisi kılığında "Aidatları toplamaya geldim" diyerek kapıyı açtırıp şüpheliyi yere serdi!',
    'Pencereden roket güdümlü kanca fırlatarak camı çerçeveyi söküp içeriye daldı!',
    'Binanın internet kablosunu kesip şüphelinin odadan fırlamasını bekleyerek koridorda pusuya düşürdü!',
    'Balkondaki saksıları basamak yaparak üçüncü kata tırmanıp şüpheliyi bilgisayar başında paketledi!',
    'Halı yıkama servisi kılığında halıyı altından çekerek şüpheliyi sırtüstü düşürüp kelepçeledi!',
    'Apartman boşluğuna gizlenmiş mekanik koçbaşıyla kapı kilit göbeğini havaya uçurup daldı!',
    'Şömine bacasından Noel Baba gibi inip fırının kapağını tekmeleyerek mutfağa daldı!',
    'Teras kapısından patlayıcı macunla giriş yaparak salondaki masayı siper alıp etrafı sardı!',
    'Sivil araçla garaj kapısını kırıp evin kilerine girerek gizli tüneli ele geçirdi!',
    'Postacı kılığında "İmzalı tebligatınız var" diyerek şüphelinin eline kelepçeyi geçirdi!',
    'Doğalgaz kaçağı ihbarı süsü vererek megafonla binayı boşalttırıp şüpheliyi kapıda kıskıvrak yakaladı!',
    'Ses bombasını posta kutusundan içeri itip kapının önünde ters kelepçeyi hazır bekletti!',
    'Pencereden elektroşoklu kement fırlatarak şüphelinin oyuncu koltuğunu dışarı çekti!'
];

const ITHAMLAR = [
    'Sunucuda aşırı sempatik olmak ve yasadışı miktarda kafa dengi davranmak!',
    'Gece 03:00\'te buzdolabını yağmalamak ve kaçak puding tüketmek!',
    'Sohbete komik olmayan soğuk espri atıp 45 kişiyi aynı anda dondurmak!',
    'Valorant ve CS maçında bomba kurmayıp tüm takımı tilt etmek!',
    'Discord\'da "Hemen geliyorum kanka" diyip 4 saat ortadan kaybolmak!',
    'Diyetteyim diyip gece gizlice 1.5 porsiyon İskender gömmek!',
    'Ses kanalında açık mikrofonla nefes sesini tüm sunucuya dinletmek!',
    'Mesajlara sadece "tm", "ok", "aynn" yazarak kamu huzurunu bozmak!',
    'Steam indirimlerinde asla oynamayacağı 20 oyunu kredi kartına taksit yaptırmak!',
    'Memleketten kaçak çay ve antep fıstığı getirip devlete bildirmemek!',
    'Grupta herkesin bildiği dedikoduyu "Bomba bir şey duydum" diye satmak!',
    'Sürekli "Bu sene kesin spora başlıyorum" diyerek kamuoyunu yanıltmak!',
    'Sabah 8 alarmını 15 kez erteleyip patrona "Trafik kilitlenmişti" demek!',
    'Spotify Wrapped\'de gizli gizli dinlediği arabesk şarkıları saklamak!',
    'Rulet masasında bütün parayı siyaha basıp kasaya kaptırmak!',
    'Arkadaş grubunda hesabı öderken "Cüzdanı evde unuttum" numarası çekmek!',
    'Sunucu kurallarını okudum butonuna 1 saniye bile bakmadan tıklamak!',
    'Instagram reels linklerini gece 04:00\'te ard arda DM\'den spamlamak!',
    'Sohbette caps açık uzun random atarak Automod filtrelerini zorlamak!',
    'Masaüstünü simgelerle doldurup aradığı dosyayı 20 dakika bulamamak!',
    'Gece yarısı 04:30\'da buzdolabı kapağını açıp 15 dakika boyunca boşluğa bakarak enerji israfı yapmak!',
    'Ses kanalında mikrofonu ağzının içine sokup patlamalı cips ve çekirdek yemek!',
    'WhatsApp grubunda görüldü atıp 3 gün sonra "Görmemişim kanka ya" yalanını uydurmak!',
    'LoL maçında Yasuo alıp 0/11 giderek "Takım gelmedi ki" diye ağlamak!',
    'Sohbette 10 satırlık hüzünlü flood atıp sonuna "Neyse boşverin" yazarak milleti meraktan çatlatmak!',
    'Spotify\'da gizli oturum açıp arkadan Serdar Ortaç ve pop remix dinlemek!',
    'Arkadaşının Netflix hesabını 4 yıldır şifresi değişmeden beleşten sömürmek!',
    'Discord profil fotoğrafına sahte anime veya pinterest kızı koyarak sunucuda gizemli takılmak!',
    'Diyetteyim dedikten 20 dakika sonra gizlice 2 orta boy pizza ve sufle sipariş etmek!',
    'Instagram hikayesine siyah ekran koyup arkaya dertli şarkı ekleyerek ilgi çekmeye çalışmak!',
    'Grupta herkes konuşurken konuyu aniden kendi aşk acısına bağlayıp atmosferi batırmak!',
    'Trendyol indiriminden sırf kargo bedava olsun diye 30 tane gereksiz çorap ve ıslak mendil almak!',
    'Ses odasında ekran paylaşıp masaüstündeki "Yeni Klasör (4)" dosyasını gizlemeye çalışmak!',
    'Sunucuda "Ben bu botu yarım saatte kodlarım" diyip konsola sadece console.log yazabilmek!',
    'Steam kütüphanesinde 400 oyun varken her gün saatlerce "Oynayacak oyun yok" diye yakınmak!',
    'Sesli sohbette esnerken mikrofonu kapatmayıp T-Rex kükremesi efekti yaratmak!',
    'Bütün gün yatakta reels kaydırıp akşam olunca "Bugün de çok yoruldum" demek!',
    'Oyun kaybedince fareyi masaya vurup sonra "Mouse takıldı kesin hile var" bahanesine sığınmak!',
    'Discord DM kutusunu 400 okunmamış mesajla bırakıp bildirim rozeti koleksiyonu yapmak!',
    'Halı sahada topa vururken kalecinin burnunu kırıp "Top falso aldı abi" demek!',
    'Restoranda hesabı Alman usulü ödeyelim diyip en pahalı antrikotu sipariş etmek!',
    'Pazartesi günü işe veya okula gitmemek için sahte dereceyle ateşini ölçtürmeye çalışmak!',
    'Sunucu yetkilisine "Bi baksana" yazıp sonra yetkili cevap verince 2 gün ortadan kaybolmak!',
    'Valorant oynarken ulti açıp kendi takım arkadaşlarını kör ederek maçı kaybettirmek!',
    'Sohbetteki tartışmada haksız olduğunu anlayınca modemi kapatıp "İnternetim gitti" süsü vermek!',
    'Arkadaş ortamında herkesin güldüğü espriyi duymayıp 10 saniye sonra tek başına kahkaha atmak!',
    'Gece 02:00\'de eski sevgilisinin takip ettiklerini sahte hesaptan tek tek stalklamak!',
    'Kuaför saçını berbat edince aynaya bakıp "Eline sağlık abi çok güzel oldu" demek!',
    'Dolaptaki son dilim pastayı yiyip tabağı buzdolabına boş koyarak suçu kardeşine atmak!',
    'Sunucuda spam yapıp ceza alınca "Elim space tuşuna çarptı valla" bahanesini üretmek!',
    'Kahve dükkanında en küçük boy filtre kahve alıp 7 saat boyunca prizi ve Wi-Fi\'yi işgal etmek!',
    'Grupta paylaşılan komik videoyu indirip 5 dakika sonra aynı gruba tekrar atmak!',
    'Okey masasında sahte okeyi yere atıp "Gösterge bende" diye tantana koparmak!',
    'Kendi kendine mesaj atıp ekran görüntüsü alarak "Bana böyle yazdılar" diye dedikodu üretmek!',
    'Sohbette herkes ciddi bir şey tartışırken alakasız kedi çıkartması spamlamak!',
    'Marketten alışveriş yaparken kasada "Kartın temassızı bozuk galiba" diyip 4 kez denetmek!',
    'Arkadaşının doğum gününü unutup gece 23:59\'da "İlk ben kutlamak istedim" yalanını söylemek!',
    'Toplu taşımada yaşlı teyze görünce aniden cam kenarına dönüp uyuma taklidi yapmak!',
    'İnternet faturasını ödemeyip komşunun "Superonline_Guvenli" ağına şifre kırmaya çalışmak!',
    'Sabah kahvaltısında ekmeğin köşesini koparıp ortasını masada bırakarak halkı kışkırtmak!',
    'Arkadaşının attığı 3 dakikalık ses kaydını 2x hızda bile dinlemeden "Aynen kanka haklısın" demek!',
    'Sırf profil rozeti kasmak için bot komutlarını ard arda 50 kez gereksiz yere çalıştırmak!',
    'Ses kanalında afk bırakıp gece boyunca sunucuda horlama konseri vermek!',
    'Sunucudaki çekilişe 6 farklı sahte hesapla katılıp hiçbirinde kazanamamak!',
    'Restoran menüsünde fiyatı yazmayan yemekleri garsona sormaya utanıp patates kızartması istemek!'
];

const KANIT_HAVUZU = [
    '4 paket kaçak abur cubur ve yarısı yenmiş soğuk pizza',
    '1 adet bozuk, sol tıkı çift basan mekanik gaming mouse',
    '8 sayfa aşırı şüpheli ve utanç verici eski Discord mesajı',
    '1 adet dizleri aşınmış yırtık eşofman altı ve üzerinde kedi tüyü olan battaniye',
    'Masa altında birikmiş 12 kutu boş enerji içeceği tenekesi',
    'Google arama geçmişinde "Uyumadan nasıl milyarder olunur" araması',
    'Klavye tuşlarının arasına kaçmış 2 yıllık ay çekirdeği kabukları',
    '1 adet kırık kulaklık (Sadece sol tarafından ses geliyor)',
    'Yatağın altına gizlenmiş gizli gece abur cubur zulası',
    '3 adet ödenmemiş elektrik faturası ve 1 adet sahte öğrenci kartı',
    'Not defterinde "Yarın sabah 06:00\'da kalkacağım" yazılı yalan manifesto',
    'USB belleğe kaydedilmiş 48 GB kedi videosu ve anime arşivi',
    'Buzdolabında kapağı açık unutulmuş kurumuş ketçap kutusu',
    'Gizli kurgulanmış 5 farklı troll fake Discord hesabı',
    'Çekmecede 10 yıldır duran çalışmayan Nokia 3310 bataryası',
    'Masa kenarında birikmiş 7 adet yarım dolu plastik su şişesi',
    'Yarım kalmış ve asla bitmeyecek olan 3 farklı yazılım projesi',
    'Dolapta unutulmuş ve kendi ekosistemini kurmuş küflü yoğurt kabı',
    'Arkadaşına attığı "Kanka 100 lira ateşle yarın atarım" ses kaydı',
    'Bantla tutturulmuş kırık şarj kablosu (Sadece 45 derece açıyla şarj ediyor)',
    'Korsan indirilmiş 2012 yapımı virüslü GTA San Andreas setup dosyası',
    'Koltuk minderinin arasına kaçmış 50 TL kağıt para ve 2 bozukluk',
    'Yarım kalmış diyet listesi ve üzerinde çikolata lekesi',
    'Discord DM\'lerinde kopyala-yapıştır yapılmış 14 adet flört mesajı',
    'Yatağın kenarında nöbet tutan devasa pelüş ayı',
    'Klavye arkasına sıkışmış 4 adet kurumuş çiğ köfte dürüm kağıdı',
    'Gece lambasının arkasına saklanmış gizli Nutella kavanozu ve çay kaşığı',
    'Çalışma masasında kule gibi dizilmiş 9 adet boş bardak ve kurumuş çay lekeleri',
    'Google arama geçmişinde "Göz teması kurmadan nasıl havalı olunur" kaydı',
    '1 adet bantla yapıştırılmış, sadece tek kulağı çalan pembe kulaklık',
    'Yatak örtüsünün altına gizlenmiş 2 haftalık yıkanmamış şanslı oyun çorabı',
    'Bilgisayar kasasının fanına dolanmış devasa toz yumağı ve kedi kılları',
    'Monitörün köşesine yapıştırılmış "Asla pes etme" yazılı ama üstü karalanmış post-it',
    'Korsan siteden indirilmiş ve bilgisayarı Bitcoin madencisine çeviren virüslü oyun yaması',
    'Instagram DM kutusunda alev emojisi atılmış ama yanıtsız kalmış 27 mesaj',
    'Çekmecede duran yarısı yenmiş bayat gofret ve 1 adet kırık SIM kart yuvası',
    'Telefon galerisinde gizli albüme kilitlenmiş 1.400 adet komik olmayan ekran görüntüsü',
    'Koltuk arkasında kaybolmuş 3 yıldır aranan televizyon kumandası',
    'Discord sunucusunda gönderilip 2 saniye sonra silinmiş 14 adet rezil itiraf mesajı',
    'Yastığın altında unutulmuş şarjı %2 kalmış eski akıllı telefon',
    'Sırf indirimde diye alınmış ama bedeni 3 boy küçük gelen parlak kırmızı mont',
    'Masa üstünde duran kapağı kaybolmuş kurumuş tükenmez kalem koleksiyonu',
    'Arkadaş grubuna atılmak üzere hazırlanmış sahte banka dekontu taslağı',
    'Dolapta saklanan ve kapağını açınca biyolojik silah etkisi yaratan eski peynir kabı',
    'Spotify çalma listesinde adı "Motivasyon" olan ama içi full damar arabesk dolu liste',
    'Klavyenin space tuşunun altına sıkışmış 1 yıllık patates cipsi kırıntısı',
    'WhatsApp arşivinde kilitli tutulan 3 yıllık eski sevgili mesajlaşmaları',
    'Cüzdanda 2018 yılından kalma yıpranmış sinema bileti ve son kullanma tarihi geçmiş indirim kuponu',
    'Oda kapısının arkasına asılmış ve artık sertleşip heykel haline gelmiş 5 adet kapüşonlu',
    'Masa lambasına sarılmış sarı elektrik bandı ve temassızlık yapan ara kablo',
    'YouTube arama geçmişinde "1 gecede yazılımcı olup zengin olma taktikleri" araması',
    'Buzdolabı kapağında duran 2021 yılından kalma sipariş magneti koleksiyonu',
    'Masa çekmecesinde gizlenmiş sahte doktor raporu taslağı ve boş reçete kağıdı',
    'Telefon ekranındaki 18 parça kırık cam koruyucu ve tırnak izleri',
    'Sırf hava atmak için alınmış ama hiç okunmamış 600 sayfalık felsefe kitabı',
    'Steam profilinde sergilenen ve hileyle açılmış 85 adet sahte başarım',
    'Yatağın altına saklanmış kaçak elektrik ısıtıcısı (UFO) ve erimiş priz başlığı',
    'Bilgisayar masaüstünde "Ödevler" adlı klasörün içine gizlenmiş 80 GB meme arşivi',
    'Gruptan gizlice çıkarılmış ve dedikodu için kurulmuş 3 kişilik yan WhatsApp grubu',
    'Çalışma masasında duran içi bozuk para ve ataş dolu eski kupa bardak',
    'Balkona atılmış ve üzerinde güvercin yuva yapmış bozuk vantilatör',
    'Halıya dökülüp halı şampuanıyla kapatılmaya çalışılmış şüpheli kola lekesi',
    'Ayakkabılığın altına sıkışmış ve teki kayıp olan 2 farklı renk çorap',
    'Oyun içi mikrofonu açık unutup annesine "Tamam anne geliyorum" diye bağırdığı ses kaydı',
    'Dolap kapağına yapıştırılmış "Bu yıl üniversiteyi kazanacağım" yazılı yırtık hedef tablosu',
    'Çalışma koltuğunun kolçağına sıkıştırılmış kürdan ve sakız ambalajları',
    'Monitörün arkasına yapıştırılmış unutulan Wi-Fi şifresi yazılı kağıt',
    'Kıyafet dolabının en dibinde unutulmuş kokulu silgi koleksiyonu',
    'Gizli klasörde saklanan "Zengin olunca arkadaşlara hava atma planı" excel tablosu',
    'Oyunda sinirlenip ısırılmış ve diş izi kalmış kulaklık süngeri'
];

const SUPHELI_IFADELERI = [
    '"Memur bey vallahi o mesajları kuzenim yazmış, bilgisayar açık kalmıştı!"',
    '"Kapıyı neden kırdınız anahtar paspasın altındaydı zaten?!"',
    '"Ben sadece YouTube\'da kedi videosu izliyordum ne baskını ya!"',
    '"Avukatımı aramak istiyorum, o abur cuburlar bana ait değil!"',
    '"Ters kelepçeyi biraz gevşetin kolum uyuştu, yarın sabah işe gidecem!"',
    '"Kurban olayım arama geçmişime bakmayın, ne isterseniz itiraf ederim!"',
    '"Beni ihbar eden kesin o ses kanalındaki troll, onun ipini çekeceğim!"',
    '"Ben suçsuzum hakim bey, ortam çok sıcaktı sadece ceketimi çıkardım!"',
    '"Discord\'u kapatmama izin verin bildirimler patlıyor rezil olacağız!"',
    '"Abi en azından bilgisayarın fişini çekseydiniz indirme yarıda kaldı!"',
    '"Çelik yeleğinize hayran kaldım komiserim, markası nedir acaba?"',
    '"Memur bey çay koymuştum altını kapatabilir miyiz ocak açık kaldı?!"',
    '"O pizza dilimi dün akşamdan kalmaydı zehirlenmeyin sakın dokunmayın!"',
    '"Ben bu sunucunun kurucusuyla kankayım, kimi aldığınızı biliyor musunuz?!"',
    '"Memur bey yemin ederim o klavyedeki kırıntılar bana ait değil, eve fare girmiş!"',
    '"Baskın yapacağınıza bir arasaydınız en azından odayı toplardım bu ne rezillik!"',
    '"Durun vurmayın! Bilgisayardaki geçmişi silmeme 10 saniye izin verin sonra vurun!"',
    '"Kelepçeyi takarken farenin sol tıkına basmayın ranked maçım vardı lig düşeceğim!"',
    '"Komiserim vallahi ben sadece sunucuya selamün aleyküm yazıp çıkacaktım!"',
    '"Beni değil yan odadaki kardeşimi tutuklayın, dünkü pudingi o yedi yeminle!"',
    '"Avukatımı arayamam çünkü kontörüm yok, telsizden bir alo diyebilir miyim?"',
    '"Abi kapıyı kırarken vestiyeri de devirdiniz, ev sahibi depozitoyu vermeyecek şimdi!"',
    '"Taktik yeleğiniz çok şıkmış komiserim, nereden aldınız Trendyol linki var mı?"',
    '"Ben devletime milletime bağlı bir insanım, sadece gece 3\'te acıktım hepsi bu!"',
    '"Sirenleri kapatın mahalledeki dedikoducu teyzelere ne açıklama yapacağım ben?!"',
    '"Memur bey o klasörün adı ödevler ama içi... tamam sustum teslim oluyorum!"',
    '"Baskına helikopterle geleceğinize iki kilo mandalina getirseydiniz bari!"',
    '"Ben suçsuzum hakim bey! O mesajı kedi klavyenin üstüne basınca kendi kendine attı!"',
    '"Abi bari terliklerimi giyeyim yerler buz gibi nezarette romatizma olurum!"',
    '"Gözaltına alıyorsanız alın ama lütfen Spotify listemi kimseye göstermeyin!"',
    '"Beni ihbar eden arkadaşıma söyleyin, borç aldığı 200 lirayı helal etmiyorum!"',
    '"Komiserim ters kelepçe omzumu çıtlattı, aslında fena olmadı kireçlenme vardı!"',
    '"Ne demek susma hakkımı kullanabilirim? Ben konuşmadan 5 dakika duramam ki!"',
    '"O abur cubur zulaları bana ait değil, önceki kiracı bırakmış valla haberim yoktu!"',
    '"Abi ekip otosunda AUX kablosu var mı? Güzel bir yol şarkısı açalım öyle gidelim!"',
    '"Baskın saatiniz hiç profesyonelce değil, tam da öğle uykusuna yatmıştım!"',
    '"Memur bey gözünüzü seveyim anneme söylemeyin, terlikle döver valla sizden çok korkarım!"',
    '"Suçlamaları kabul etmiyorum! Ben cringe değilim, sadece hayatı farklı yaşıyorum!"',
    '"Beni tutuklayacağınıza Valorant\'ta AFK kalan Reyna\'yı tutuklayın asıl suçlu o!"',
    '"Çelik koçbaşınız kapıyı tekte kıramadı bu arada, inşaat kalitemiz takdire şayan!"',
    '"Abi nezarette priz var mı? Telefonun şarjı %3 kaldı sabah alarm çalmazsa uyanamam!"',
    '"Kurban olayım Discord hesabımdaki sunucu rollerimi almayın, 2 yıldır o rütbe için uğraşıyorum!"',
    '"Memur bey o gördüğünüz beyaz tozlar kaçak madde değil, pudra şekerli lokum kırıntısı!"',
    '"Beni Silivri\'ye değil de en azından Wi-Fi çeken bir cezaevine sevk edin n\'olur!"',
    '"Kapıyı kıracağınıza zili çalsaydınız ya, kulaklık takılıydı duymamışım!"',
    '"Telsizdeki ses kimin? Tonlaması çok karizmatikmiş rica etsem bir imza alabilir miyim?"',
    '"Ben terörist değilim komiserim, sadece asosyal bir Discord kullanıcısıyım!"',
    '"Arama emriniz var mı? Yoksa önce bir kahvemi içeyim öyle gidelim karakola!"',
    '"Ekipteki köpeğe salam verebilir miyim? Çok tatlı bakıyor bana operasyonu unuttum!"',
    '"Beni ters kelepçelediniz ama montumun cebinde mendil vardı burnumu kim silecek?!"',
    '"Abi YouTube videom yükleniyordu, en azından \'Videoyu Yayınla\' butonuna basayım lütfen!"',
    '"Şüpheli sıfatıyla değil de misafir sanatçı olarak gelseydim keşke karakola!"',
    '"Memur bey bana taktığınız kelepçe bile sahte, baksanıza Made in China yazıyor!"',
    '"Tüm suçlamaları reddediyorum, o saatte ben uyuyordum ruhum mesaj atmış olabilir!"',
    '"Komiserim bari ışıkları kapatın elektrik faturası çok yazmasın devletimiz zarar görmesin!"',
    '"Abi beni tutuklayın ama lütfen son attığım tweet\'i silin çok rezil bir şeydi!"',
    '"Polis amca vallahi ben masumum, o gruptaki linke sadece merakımdan tıkladım!"',
    '"Kelepçeyi takarken bileğimi acıtmayın, daha bu gece sunucuda müzik botu çalacaktım!"',
    '"Ben bu muameleyi hak edecek ne yaptım? Alt tarafı günde 16 saat Discord\'da duruyordum!"',
    '"Baskın için teşekkürler, 2 haftadır evden çıkmıyordum iyi bir hava değişimi oldu!"'
];

const SEVK_TESISLERI = [
    'Yukiora Yüksek Güvenlikli Ağır Ceza & Trolling Kampüsü',
    'Metris T Tipi Klavyeciler ve Gececiler Kapalı Cezaevi',
    'Silivri Soğuk Hava & Discord Ağır Ceza İnfaz Kurumu',
    'Sincan 1 Nolu Aşırı Sempatikler Rehabilitasyon Merkezi',
    'Yukiora Emniyeti Ağır Suçlar ve Boş Muhabbet Nezarethanesi',
    'Bakırköy Ruh ve Sinir Hastalıkları Klavyeciler Koğuşu',
    'Mamaktaki Gizli Taktik Sorgu ve Çay İkram Odası',
    'Kandıra F Tipi Yüksek Güvenlikli İnternet Bağımlıları İnfaz Kurumu',
    'Alcatraz Açık Deniz Discord Trolleri Sürgün Adası',
    'Gölbaşı Özel Taktik Eğitim ve Cringe Arındırma Kampı',
    'Kartal H Tipi Soğuk Espri Yapanlar Kapalı İnfaz Kurumu',
    'Diyarbakır D Tipi Gece 3 Buzdolabı Yağmacıları Koğuşu',
    'Bursa E Tipi Kaçak Puding Tüketicileri Cezaevi',
    'İmralı Yüksek Güvenlikli AFK Kalanlar Tecrit Hücresi',
    'Bayrampaşa Eski Cezaevi Müzesi & Nostaljik Sorgu Odası',
    'Yukiora Ruh Sağlığı & Discord Detoks ve Çim Biçme Kliniği',
    'Menemen T Tipi Menemene Soğan Koyanlar Kapalı Cezaevi',
    'Trabzon Yaylaları Zorunlu Oksijen ve Çobanlık Rehabilitasyon Kampı',
    'Polis Akademisi Ağır Mizah ve Şaka Kaldıramayanlar Laboratuvarı',
    'Uzay Üssü Taktik Karantina ve Yerçekimsiz Hücre Birimi'
];

function rastgeleSec(dizi) {
    return dizi[Math.floor(Math.random() * dizi.length)];
}

function rastgeleKanitlar(sayi = 3) {
    const kopya = [...KANIT_HAVUZU];
    const secilenler = [];
    for (let i = 0; i < sayi && kopya.length > 0; i++) {
        const idx = Math.floor(Math.random() * kopya.length);
        secilenler.push(kopya.splice(idx, 1)[0]);
    }
    return secilenler;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('baskin')
        .setDescription('Belirtilen kullanıcıya zengin senaryolu FBI / Özel Harekât baskını düzenler!')
        .setDMPermission(false)
        .addUserOption(opt =>
            opt.setName('kisi')
                .setDescription('Baskın yapılacak şüpheli kullanıcı')
                .setRequired(true)
        ),

    // Test ve dış modüller için havuzları dışa aktar
    HAVUZLAR: {
        BASKIN_GIFLERI,
        TAKTIK_TIMLER,
        GIRIS_YONTEMLERI,
        ITHAMLAR,
        KANIT_HAVUZU,
        SUPHELI_IFADELERI,
        SEVK_TESISLERI
    },

    rastgeleSec,
    rastgeleKanitlar,

    async execute(interaction) {
        const hedef = interaction.options?.getUser?.('kisi');
        const cagiran = interaction.user;

        if (!hedef) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Lütfen baskın yapılacak şüpheliyi etiketleyin!\n> **Örnek:** \`.baskin @kullanıcı\``
            });
        }

        const tim = rastgeleSec(TAKTIK_TIMLER);
        const giris = rastgeleSec(GIRIS_YONTEMLERI);
        const itham = rastgeleSec(ITHAMLAR);
        const kanitlar = rastgeleKanitlar(3);
        const ifade = rastgeleSec(SUPHELI_IFADELERI);
        const tesis = rastgeleSec(SEVK_TESISLERI);
        const gif = rastgeleSec(BASKIN_GIFLERI);
        const dosyaNo = `DOSYA-${Math.floor(100000 + Math.random() * 900000)}/2026`;
        const tehlikeSeviyesi = rastgeleSec([
            'Kritik Seviye (Kırmızı Alarm)',
            'Yüksek Tehdit (Turuncu Alarm)',
            'Maksimum Taktik Risk (Alfa-1)',
            'Aşırı Doz Mizah Tehdidi (Mor Alarm)',
            'Geri Dönüşü Olmayan Cringe Riski (Kara Kod)'
        ]);

        // 1. Aşama: Sirenler ve Acil Durum İntikali
        const alarmMsg = await interaction.reply({
            content: `${EMOJILER.alarm || EMOJILER.uyari} **DIIIIIT! DIIIIIT! ACİL DURUM KODU: 10-99!**\n` +
                     `${EMOJILER.guvenlik} **${tim.ad}** sirenleri yakarak son sürat <@${hedef.id}> konutuna intikal ediyor...\n` +
                     `*Telsiz Anonsu: "Tüm ekipler hedefe kilitlendi, operasyon başlıyor!"*`
        });

        // 2. Aşama: Gerilim beklemesi
        await bekle(850);

        // 3. Aşama: Operasyon Sonuç Embed'i
        const baskinEmbed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setTitle(`${EMOJILER.ates} ${tim.kod} • BASKIN GERÇEKLEŞTİ! ELLER YUKARI!`)
            .setDescription(
                `### ${EMOJILER.alarm || EMOJILER.uyari} POLİS! YERE YAT, ELLERİNİ GÖREYİM!\n\n` +
                `**${tim.ad}** intikal etti ve ${giris}\n\n` +
                `> ${EMOJILER.guvenlik} **Operasyonu Yöneten:** <@${cagiran.id}>\n` +
                `> ${EMOJILER.hedef} **Kıskıvrak Yakalanan Şüpheli:** <@${hedef.id}> (\`${hedef.tag || hedef.username}\`)\n` +
                `> ${EMOJILER.kurallar} **İtham & Suçlama:** *${itham}*\n` +
                `> ${EMOJILER.unlem} **Tehlike Seviyesi:** \`${tehlikeSeviyesi}\`\n` +
                `> ${EMOJILER.klasor} **Tahkikat Dosyası:** \`${dosyaNo}\`\n\n` +
                `### ${EMOJILER.kutu} Olay Yerinde Ele Geçirilen Deliller:\n` +
                kanitlar.map((k, i) => `> **${i + 1}.** ${k}`).join('\n') + '\n\n' +
                `> ${EMOJILER.mesaj} **Şüphelinin İlk İfadesi:**\n> *${ifade}*\n\n` +
                `*Şüpheli zırhlı sivil araçla **${tesis}** bünyesine sevk edildi.* ${EMOJILER.ates}`
            )
            .setImage(gif)
            .setFooter({ text: `Yukiora Tech • Operasyon Kodu: ${tim.kod}` })
            .setTimestamp();

        if (interaction.channel?.send) {
            await interaction.channel.send({
                content: `${EMOJILER.ates} **KAPI KIRILDI, ŞÜPHELİ PAKETLENDİ!** <@${hedef.id}>`,
                embeds: [baskinEmbed]
            });
        }

        // Alarm mesajını temizle
        if (alarmMsg && typeof alarmMsg.delete === 'function') {
            await alarmMsg.delete().catch(() => null);
        } else if (typeof interaction.deleteReply === 'function') {
            await interaction.deleteReply().catch(() => null);
        }
    }
};
