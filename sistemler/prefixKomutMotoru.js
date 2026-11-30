'use strict';

const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { EMOJILER } = require('./emojiler.js');
const { herhangiBirModulYetkisiVar, modulYetkisiVar, komutModulunuBul, yoneticiMi } = require('./yonetimYetkisi.js');
const yetkiMotoru = require('./yetkiMotoru.js');
const db = require('./veritabani.js');

/**
 * Yukiora - Prefix Komut Motoru (. Prefix)
 * Tüm komutları mesaj tabanlı '.' sabit prefixi ile çalıştırır.
 */

const PREFIX = '.';
const DESTEKLENEN_PREFIXLER = ['.', '!'];

const TAKMA_ADLAR = {
    // Profil & Seviye
    'p': 'profil',
    'profile': 'profil',
    'hesap': 'profil',
    'seviyem': 'rank',
    'level': 'rank',
    'lvl': 'rank',
    'xp': 'seviye',
    'xpekle': 'seviye',
    'xp-ekle': 'seviye',
    'xpver': 'seviye',
    'xp-ver': 'seviye',
    'xpsil': 'seviye',
    'xp-sil': 'seviye',
    'xpal': 'seviye',
    'xp-al': 'seviye',
    'bio': 'biyografi',
    'hakkimda': 'biyografi',
    'hakkımda': 'biyografi',
    'marry': 'evlen',
    'divorce': 'bosan',
    'boşan': 'bosan',
    'birthday': 'dogumgunu',
    'doğumgünü': 'dogumgunu',
    'dg': 'dogumgunu',
    'afk': 'afk',
    'away': 'afk',
    'slap': 'tokat',
    'vur': 'tokat',
    'kiss': 'op',
    'öp': 'op',
    'hug': 'saril',
    'sarıl': 'saril',
    'pat': 'sev',
    'okşa': 'sev',
    'oksa': 'sev',
    'kill': 'oldur',
    'öldür': 'oldur',
    'bite': 'isir',
    'ısır': 'isir',
    'punch': 'yumruk',
    'cry': 'agla',
    'ağla': 'agla',
    'coffee': 'kahve',
    'cay': 'kahve',
    'çay': 'kahve',
    'dance': 'dans',
    'flort': 'iltifat',
    'flört': 'iltifat',
    'uyku': 'uyu',
    'cuddle': 'cuddle',
    'sokul': 'cuddle',
    'sokıl': 'cuddle',
    'sarilipuyu': 'uyu',
    'yilbasi': 'yilbasi',
    'yeniyil': 'yilbasi',
    'gerisayim': 'yilbasi',
    'kartopu': 'kartopu',
    'snowball': 'kartopu',
    'noelhediye': 'noelhediye',
    'yilbasihediye': 'noelhediye',
    'danone': 'danonever',
    'danonever': 'danonever',
    'danone-ver': 'danonever',
    'danino': 'danonever',

    // Sıralama & Ekonomi
    'boosterkur': 'boosterkur',
    'booster-kur': 'boosterkur',
    'boosterrenk': 'boosterkur',
    'booster-renk': 'boosterkur',
    'boosterrenkleri': 'boosterkur',
    'sistemyetki': 'sistemyetki',
    'sistem-yetki': 'sistemyetki',
    'yetkiver': 'sistemyetki',
    'yetki-ver': 'sistemyetki',
    'yetkial': 'sistemyetki',
    'yetki-al': 'sistemyetki',
    'yetkiler': 'sistemyetki',
    'yetki': 'sistemyetki',
    'botyasak': 'botyasak',
    'bot-yasak': 'botyasak',
    'botyasakla': 'botyasak',
    'botban': 'botyasak',
    'bot-ban': 'botyasak',
    'globalban': 'botyasak',
    'global-ban': 'botyasak',
    'gban': 'botyasak',
    'g-ban': 'botyasak',
    'globalyasak': 'botyasak',
    'global-yasak': 'botyasak',
    'karaliste': 'botyasak',
    'kara-liste': 'botyasak',
    'blacklisted': 'botyasak',
    'lb': 'top',
    'liderler': 'top',
    'siralama': 'top',
    'daily': 'gunluk',
    'günlük': 'gunluk',
    'maas': 'gunluk',
    'pay': 'gonder',
    'transfer': 'gonder',
    'paragonder': 'gonder',
    'sell': 'sat',
    'ticaret': 'sat',
    'canta': 'envanter',
    'çanta': 'envanter',
    'envanter': 'envanter',
    'depo': 'envanter',
    'inv': 'envanter',
    'inventory': 'envanter',
    'bag': 'envanter',
    'market': 'market',
    'shop': 'market',
    'dukkan': 'market',
    'dükkan': 'market',
    'magaza': 'market',
    'mağaza': 'market',
    'satinal': 'market',
    'satınal': 'market',
    'al': 'market',
    'cantayukselt': 'market',
    'çantayükselt': 'market',
    'canta-yukselt': 'market',
    'çanta-yükselt': 'market',
    'depoyukselt': 'market',
    'cantagelistir': 'market',

    // Oyunlar & Kumarhane
    's': 'slot',
    'slots': 'slot',
    'blackjack': 'bj',
    '21': 'bj',
    'roulette': 'rulet',
    'kazikazan': 'kazikazan',
    'kazıkazan': 'kazikazan',
    'scratch': 'kazikazan',
    'yt': 'yazitura',
    'coinflip': 'yazitura',
    'cf': 'yazitura',
    'mines': 'mayintarlasi',
    'mayin': 'mayintarlasi',
    'mayıntarlası': 'mayintarlasi',
    'fish': 'balik',
    'balık': 'balik',
    'olta': 'balik',
    'av': 'balik',
    'avla': 'balik',
    'avlan': 'balik',
    'hunt': 'balik',
    'mine': 'maden',
    'made': 'maden',
    'madencilik': 'maden',
    'kaz': 'maden',
    'kazi': 'maden',
    'kazı': 'maden',
    'ciftlik': 'ciftlik',
    'çiftlik': 'ciftlik',
    'tarla': 'ciftlik',
    'tarim': 'ciftlik',
    'tarım': 'ciftlik',
    'hasat': 'ciftlik',
    'ek': 'ciftlik',
    'sula': 'ciftlik',
    'crypto': 'borsa',
    'kripto': 'borsa',
    'stock': 'borsa',
    'portfoy': 'portfoy',
    'portföy': 'portfoy',
    'cuzdan': 'portfoy',
    'cüzdan': 'portfoy',
    'kriptocuzdan': 'portfoy',
    'kriptocüzdan': 'portfoy',
    'kriptocüzdanı': 'portfoy',
    'kriptocuzdani': 'portfoy',
    'wallet': 'portfoy',
    'crypto-wallet': 'portfoy',
    'oneri': 'oneri',
    'öneri': 'oneri',
    'istek': 'oneri',
    'tavsiye': 'oneri',
    'oneripaneli': 'oneripaneli',
    'öneripaneli': 'oneripaneli',
    'oneri-paneli': 'oneripaneli',
    'öneri-paneli': 'oneripaneli',
    'cezarehberi': 'cezarehberi',
    'ceza-rehberi': 'cezarehberi',
    'cezahukuku': 'cezarehberi',
    'ceza-hukuku': 'cezarehberi',
    'cezakurallari': 'cezarehberi',
    'ceza-kurallari': 'cezarehberi',
    'cezakuralları': 'cezarehberi',
    'ceza-kuralları': 'cezarehberi',
    'duel': 'duello',
    'düello': 'duello',
    'kapis': 'duello',
    'kapış': 'duello',
    'rob': 'soygun',
    'heist': 'soygun',
    'rehber': 'eglence',
    'oyunlar': 'eglence',
    'eglencepaneli': 'eglence',
    'oyunpaneli': 'eglence',

    // Şans Takviyesi & Buff Motoru
    'sanstakviyesi': 'sanstakviyesi',
    'şanstakviyesi': 'sanstakviyesi',
    'sansekle': 'sanstakviyesi',
    'şansekle': 'sanstakviyesi',
    'sanssil': 'sanstakviyesi',
    'şanssil': 'sanstakviyesi',
    'sanslar': 'sanstakviyesi',
    'şanslar': 'sanstakviyesi',
    'sansim': 'sanstakviyesi',
    'şansım': 'sanstakviyesi',
    'sans': 'sanstakviyesi',
    'şans': 'sanstakviyesi',
    'buff': 'sanstakviyesi',
    'buffekle': 'sanstakviyesi',
    'buffsil': 'sanstakviyesi',
    'bufflar': 'sanstakviyesi',

    // Partner Sistemi
    'partner': 'partner',
    'partnersayac': 'partner',
    'partnersayaç': 'partner',
    'partner-sayac': 'partner',
    'partner-sayaç': 'partner',
    'psayac': 'partner',
    'psayaç': 'partner',
    'partnerkur': 'partnerkur',
    'desk': 'partnerkur',
    'karşılama': 'partnerkur',
    'karsilama': 'partnerkur',
    'partnerayar': 'partnerayar',
    'partnerpanel': 'partnerayar',
    'partnerstat': 'partnerstat',
    'partnerstats': 'partnerstat',
    'pstat': 'partnerstat',
    'pstats': 'partnerstat',
    'partner-stat': 'partnerstat',
    'partner-stats': 'partnerstat',
    'partnertop': 'partnertop',
    'partnerrank': 'partnertop',
    'partnersiralama': 'partnertop',
    'partnersıralama': 'partnertop',
    'partneryardim': 'partner',
    'partneryardım': 'partner',
    'partnerhelp': 'partner',

    // Moderasyon & Yönetim
    'ayar': 'ayarlar',
    'settings': 'ayarlar',
    'web': 'web',
    'panel': 'web',
    'dashboard': 'web',
    'reload': 'yenile',
    'bot': 'sistem',
    'clear': 'sil',
    'purge': 'sil',
    'lock': 'kilit',
    'unlock': 'kilit',
    'kilitac': 'kilit',
    'kilit-ac': 'kilit',
    'panik': 'panik',
    'lockdown': 'panik',
    'acilkilitle': 'panik',
    'guvenlik': 'guvenlik',
    'audit': 'guvenlik',
    'guvenlikskor': 'guvenlik',
    'guvenlik-skor': 'guvenlik',
    'antiraid': 'antiraid',
    'anti-raid': 'antiraid',
    'demirkubbe': 'antiraid',
    'demir-kubbe': 'antiraid',
    'kalkan': 'antiraid',
    'raidkoruma': 'antiraid',
    'tokenkoruma': 'antiraid',
    'ozelkomut': 'ozelkomut',
    'cc': 'ozelkomut',
    'customcommand': 'ozelkomut',
    'customcommands': 'ozelkomut',
    'sabitmesaj': 'sabitmesaj',
    'sabit': 'sabitmesaj',
    'sticky': 'sabitmesaj',
    'stickymessage': 'sabitmesaj',
    'butonrol': 'butonrol',
    'buttonrole': 'butonrol',
    'reactionrole': 'butonrol',
    'rolmenu': 'butonrol',
    'rol-menu': 'butonrol',
    'rolbilgilendirme': 'rolbilgilendirme',
    'rolbilgi': 'rolbilgilendirme',
    'rolbilgilendir': 'rolbilgilendirme',
    'roller': 'rolbilgilendirme',
    'rolrehberi': 'rolbilgilendirme',
    'rolavantaj': 'rolbilgilendirme',
    'rolavantajlari': 'rolbilgilendirme',
    'yetkilibilgilendirme': 'yetkilibilgilendirme',
    'yetkirolbilgi': 'yetkilibilgilendirme',
    'yetkirolleri': 'yetkilibilgilendirme',
    'yetkilirolleri': 'yetkilibilgilendirme',
    'yetkibilgi': 'yetkilibilgilendirme',
    'yetkilirol': 'yetkilibilgilendirme',
    'yetkipanel': 'yetkilibilgilendirme',
    'yetkilipanel': 'yetkilibilgilendirme',
    'kota': 'kota',
    'yetkilikota': 'kota',
    'haftalikkota': 'kota',
    'yetkiliperformans': 'yetkiliperformans',
    'yetkili-performans': 'yetkiliperformans',
    'yetkililer': 'yetkiliperformans',
    'staffperformans': 'yetkiliperformans',
    'yetkilirapor': 'yetkiliperformans',
    'renk': 'renkpaleti',
    'renkler': 'renkpaleti',
    'renkpaleti': 'renkpaleti',
    'renkkur': 'renkpaleti',
    'renkmenu': 'renkpaleti',
    'renk-paleti': 'renkpaleti',
    'renkpaneli': 'renkpaleti',
    'seviyeodul': 'seviyeodul',
    'levelreward': 'seviyeodul',
    'levelrewards': 'seviyeodul',
    'seviyerol': 'seviyeodul',
    'istatistik': 'botbilgi',
    'stats': 'botbilgi',
    'bilgi': 'botbilgi',
    'i': 'botbilgi',
    'ping': 'ping',
    'pong': 'ping',
    'ms': 'ping',
    'gecikme': 'ping',
    'at': 'kick',
    'ban': 'ban',
    'forceban': 'ban',
    'yasaklıkelime': 'yasakla',
    'kufurengel': 'yasakla',
    'kelimeengel': 'yasakla',
    'sistemikur': 'sistemi-kur',
    'unban': 'unban',
    'yasakkaldir': 'unban',
    'yasak-kaldir': 'unban',
    'banac': 'unban',
    'ban-ac': 'unban',
    'af': 'unban',
    'sustur': 'timeout',
    'mute': 'timeout',
    'susturaç': 'unmute',
    'susturac': 'unmute',
    'unmute': 'unmute',
    'warn': 'uyari',
    'uyar': 'uyari',
    'uyarı': 'uyari',
    'ihtar': 'uyari',
    'uyarilar': 'uyarilar',
    'uyarılar': 'uyarilar',
    'warns': 'uyarilar',
    'affet': 'affet',
    'uyarisil': 'affet',
    'uyarısil': 'affet',
    'uyari-sil': 'affet',
    'uyarı-sil': 'affet',
    'cezasil': 'affet',
    'cezasıl': 'affet',
    'ceza': 'sicil',
    'patlat': 'patlat',
    'nuke': 'patlat',
    'patlatma': 'patlat',
    'crash': 'patlat',
    'patla': 'patlat',
    'kur': 'kurulum',
    'kurulum': 'kurulum',
    'sistemkur': 'kurulum',
    'sistem-kur': 'kurulum',
    'sistemi-kur': 'kurulum',
    'logkur': 'kurulum',
    'log-kur': 'kurulum',
    'logsil': 'kurulum',
    'log-sil': 'kurulum',
    'kurulum-sil': 'kurulum',
    'kurulum-temizle': 'kurulum',
    'cift-temizle': 'kurulum',
    'çift-temizle': 'kurulum',
    'cifttemizle': 'kurulum',
    'çifttemizle': 'kurulum',
    'kanaltemizle': 'kurulum',
    'kanal-temizle': 'kurulum',
    'ticketkur': 'kurulum',
    'ticket': 'kurulum',
    'ticket-kur': 'kurulum',
    'guvenlikkur': 'kurulum',
    'guvenlik-kur': 'kurulum',
    'otorolkur': 'kurulum',
    'appemoji': 'app-emoji',
    'emojiler': 'app-emoji',
    'emoji': 'app-emoji',
    'items': 'itemler',
    'giveaway': 'cekilis',

    // Yeni Eğlence, Troll, Sosyal & Yönetim Komutları
    'fakeban': 'fakeban',
    'trollban': 'fakeban',
    'itiraf': 'itiraf',
    'itirafet': 'itiraf',
    'confess': 'itiraf',
    'itirafengel': 'itirafengel',
    'itirafbloke': 'itirafengel',
    'itirafban': 'itirafengel',
    'itirafaf': 'itirafaf',
    'itirafunblock': 'itirafaf',
    'itirafengelkaldır': 'itirafaf',
    'itirafengel-kaldir': 'itirafaf',
    'itiraftemizle': 'itiraftemizle',
    'itiraf-temizle': 'itiraftemizle',
    'itiraflarisil': 'itiraftemizle',
    'itiraflari-sil': 'itiraftemizle',
    'itirafsil': 'itiraftemizle',
    'itiraf-sil': 'itiraftemizle',
    'itirafhepsinisil': 'itiraftemizle',
    'baskin': 'baskin',
    'fbi': 'baskin',
    'polis': 'baskin',
    'rusruleti': 'rusruleti',
    'rulet': 'rulet',
    'iliski': 'iliski',
    'relationship': 'iliski',
    'evlilik': 'iliski',
    'hediye': 'hediye',
    'hediyeler': 'hediye',
    'hediyegonder': 'hediye',
    'hediye-gonder': 'hediye',
    'hediyeet': 'hediye',
    'gift': 'hediye',
    'kasayatir': 'iliski',
    'kasaya-yatir': 'iliski',
    'kasacek': 'iliski',
    'kasa-cek': 'iliski',
    'saril': 'saril',
    'sarıl': 'saril',
    'hug': 'saril',
    'op': 'op',
    'öp': 'op',
    'kiss': 'op',
    'sev': 'sev',
    'pat': 'sev',
    'oksa': 'sev',
    'okşa': 'sev',
    'davetler': 'davetler',
    'davet': 'davetler',
    'invites': 'davetler',

    // Özel İnteraktif Yönetim Masaları & Paneller
    'ozeloda': 'ozeloda',
    'sespanel': 'ozeloda',
    'odapaneli': 'ozeloda',
    'voicepanel': 'ozeloda',
    'itirafpaneli': 'itirafpaneli',
    'itirafkur': 'itirafpaneli',
    'itiraf-paneli': 'itirafpaneli',
    'iliskipaneli': 'iliskipaneli',
    'evlilikpaneli': 'iliskipaneli',
    'ailem': 'iliskipaneli',
    'davetpaneli': 'davetpaneli',
    'davetlerpaneli': 'davetpaneli',
    'cezapaneli': 'cezapaneli',
    'infaz': 'cezapaneli',
    'ceza-paneli': 'cezapaneli',
    'modpaneli': 'cezapaneli',
    'moderasyonpaneli': 'cezapaneli',
    'yetkilibasvuru': 'yetkilibasvuru',
    'yetkili-basvuru': 'yetkilibasvuru',
    'basvuru': 'yetkilibasvuru',
    'basvurupanel': 'yetkilibasvuru',
    'basvuru-panel': 'yetkilibasvuru',
    'yetkilibasvurusu': 'yetkilibasvuru',
    'kayitpaneli': 'kayit',
    'kayit-paneli': 'kayit',
    'yedekpaneli': 'yedek',
    'yedek-paneli': 'yedek',
    'sayacpaneli': 'sayac',
    'sayac-paneli': 'sayac',
    'otocevappaneli': 'otocevap',
    'otomasyonpaneli': 'otocevap',
    'whitelistpaneli': 'whitelist',
    'wlpaneli': 'whitelist',
    'kumarhane': 'kumarhane',
    'casino': 'kumarhane',
    'lobipaneli': 'kumarhane',
    'borsapaneli': 'borsapaneli',
    'kriptopaneli': 'borsapaneli',
    'borsa-paneli': 'borsapaneli',

    // Embed Yönetimi
    'embed': 'embed-olustur',
    'embed-olustur': 'embed-olustur',
    'embed-oluştur': 'embed-olustur',
    'embedolustur': 'embed-olustur',
    'embedoluştur': 'embed-olustur',
    'embedgonder': 'embed-gonder',
    'embed-gonder': 'embed-gonder',
    'embedliste': 'embed-listem',
    'embedlistem': 'embed-listem',
    'embedsil': 'embed-sil',
    'embedduzenle': 'embed-duzenle',
    'embed-duzenle': 'embed-duzenle',

    // Çekiliş
    'cekilis': 'cekilis',
    'çekiliş': 'cekilis',
    'cekilis-baslat': 'cekilis',
    'çekiliş-başlat': 'cekilis',
    'gstart': 'cekilis',

    // Seviye & Rank
    'rank': 'rank',
    'seviye': 'seviye',

    // Kayıt & İsim Arşivi
    'kayit': 'kayit',
    'kayıt': 'kayit',
    'e': 'kayit',
    'k': 'kayit',
    'isimler': 'kayit',
    'kayittop': 'kayit',
    'kayit-top': 'kayit',

    // Sunucu Yedek & Felaket Kurtarma
    'yedek': 'yedek',
    'backup': 'yedek',

    // Canlı Sayaç & Analitik
    'sayac': 'sayac',
    'sayaç': 'sayac',
    'counter': 'sayac',
    'brifing': 'brifing',
    'briefing': 'brifing',
    'analiz': 'brifing',

    // Otomasyon & Hatırlatıcı
    'otocevap': 'otocevap',
    'oto-cevap': 'otocevap',
    'autoresponder': 'otocevap',
    'hatirlat': 'hatirlat',
    'hatırlat': 'hatirlat',
    'remind': 'hatirlat',

    // Whitelist & Developer
    'whitelist': 'whitelist',
    'wl': 'whitelist',
    'beyazliste': 'whitelist',
    'para': 'developer',
    'dev': 'developer',
    'god': 'developer',

    // Yardım ve Komutlar Paneli
    'help': 'yardim',
    'komutlar': 'komutlar',
    'commands': 'komutlar',
    'komut': 'komutlar'
};

class KomutSecenekleri {
    constructor(message, args, komutAdi, kullaniciBakiyesi = null) {
        this.message = message;
        this.args = args;
        this.komutAdi = komutAdi;
        this.kullaniciBakiyesi = kullaniciBakiyesi;
    }

    getUser(name, required = false) {
        const isSecond = name === 'ikinci_kisi' || name === 'ikinci_kullanici' || name === 'kisi2' || name === 'user2';
        const foundUsers = [];

        // 1. Önce komut argümanlarında açıkça yazılmış @etiket veya ID var mı bak
        for (const arg of this.args) {
            const temizId = arg.replace(/[<@!>]/g, '');
            if (/^\d{17,20}$/.test(temizId)) {
                const u = this.message.mentions?.users?.get?.(temizId)
                    || this.message.client?.users?.cache?.get(temizId)
                    || this.message.guild?.members?.cache?.get(temizId)?.user;
                if (u && !foundUsers.some(x => x.id === u.id)) {
                    foundUsers.push(u);
                }
            }
        }

        if (isSecond) {
            if (foundUsers.length >= 2) return foundUsers[1];
            const mentionsArr = Array.from(this.message.mentions?.users?.values?.() || []);
            if (mentionsArr.length >= 2) return mentionsArr[1];
            return null;
        }

        if (foundUsers.length > 0) return foundUsers[0];

        // 2. Argümanda bulunamadıysa mesajdaki ilk mention (örn: yanıtlanan mesaj)
        const mention = this.message.mentions?.users?.first?.();
        if (mention) return mention;

        // 3. Kullanıcı adı veya takma ad araması
        const aranan = this.args[0]?.toLowerCase();
        if (aranan && this.message.guild?.members?.cache) {
            const member = this.message.guild.members.cache.find(m =>
                m.user?.username?.toLowerCase() === aranan ||
                m.displayName?.toLowerCase() === aranan ||
                m.user?.globalName?.toLowerCase() === aranan
            );
            if (member) return member.user;
        }

        return null;
    }

    getMember(name, required = false) {
        const user = this.getUser(name, required);
        if (!user) return null;
        return this.message.guild?.members?.cache?.get(user.id) || null;
    }

    getInteger(name, required = false) {
        // Mention (<@...>) ve 17-20 haneli Discord Snowflake ID'lerini sayı/bahis olarak algılama
        const adaylar = this.args.filter(a => {
            if (a.startsWith('<@') || a.startsWith('<#') || a.startsWith('<:')) return false;
            const temiz = a.replace(/[<@!&#>]/g, '');
            if (/^\d{17,20}$/.test(temiz)) return false;
            return true;
        });

        // "all", "hepsi", "tamamı", "max" gibi tüm bakiyeyi yatırma anahtarları
        const isAll = adaylar.some(a => /^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(a.trim()));
        if (isAll && (name === 'bahis' || name === 'miktar' || ['bj', 'rulet', 'slot', 'mayintarlasi', 'yazitura', 'duello', 'gonder', 'sat'].includes(this.komutAdi))) {
            if (this.kullaniciBakiyesi !== null && this.kullaniciBakiyesi !== undefined) {
                return Math.max(0, Math.floor(Number(this.kullaniciBakiyesi)));
            }
        }

        const sayilar = adaylar.map(a => parseInt(a, 10)).filter(n => !isNaN(n));
        if (sayilar.length === 0) return null;

        if (this.komutAdi === 'sat') {
            if (name === 'ucret' && sayilar.length >= 2) return sayilar[1];
            if (name === 'miktar') return sayilar[0];
        }

        if (this.komutAdi === 'sanstakviyesi' && name === 'sure') {
            return sayilar.length >= 2 ? sayilar[1] : null;
        }

        return sayilar[0];
    }

    getNumber(name, required = false) {
        const adaylar = this.args.filter(a => {
            if (a.startsWith('<@') || a.startsWith('<#') || a.startsWith('<:')) return false;
            const temiz = a.replace(/[<@!&#>]/g, '');
            if (/^\d{17,20}$/.test(temiz)) return false;
            return true;
        });

        const isAll = adaylar.some(a => /^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(a.trim()));
        if (isAll && (name === 'bahis' || name === 'miktar' || (name === 'adet' && this.komutAdi !== 'borsa') || ['bj', 'rulet', 'slot', 'mayintarlasi', 'yazitura', 'duello', 'gonder', 'sat'].includes(this.komutAdi))) {
            if (this.kullaniciBakiyesi !== null && this.kullaniciBakiyesi !== undefined) {
                return Math.max(0, Number(this.kullaniciBakiyesi));
            }
        }

        const sayilar = adaylar.map(a => parseFloat(a)).filter(n => !isNaN(n));
        if (this.komutAdi === 'sanstakviyesi' && name === 'carpan') {
            return sayilar.length > 0 ? sayilar[0] : null;
        }
        return sayilar[0] ?? null;
    }

    getString(name, required = false) {
        if (name === 'kullanici' || name === 'user' || name === 'hedef') {
            for (const arg of this.args) {
                const temiz = arg.replace(/[<@!>]/g, '').trim();
                if (/^\d{17,20}$/.test(temiz)) return temiz;
            }
            return this.args[0] || null;
        }

        if (this.komutAdi === 'top' && name === 'siralama_turu') {
            const metin = this.args.join(' ').toLowerCase();
            if (['ses', 'voice', 'v', 'mic', 'sesli'].some(k => metin.includes(k))) return 'ses';
            if (['genel', 'level', 'seviye', 'xp', 'all', 'toplam'].some(k => metin.includes(k))) return 'genel';
            return 'chat';
        }

        if (this.komutAdi === 'yazitura' && (name === 'secim' || name === 'tahmin')) {
            const metin = this.args.join(' ').toLowerCase();
            if (metin.includes('tura') || this.args.some(a => a.toLowerCase() === 't')) return 'tura';
            return 'yazi';
        }

        if (this.komutAdi === 'rulet' && (name === 'renk' || name === 'secim')) {
            for (const arg of this.args) {
                const low = arg.toLowerCase().trim();
                if (['kirmizi', 'kırmızı', 'k', 'red', '🔴'].includes(low)) return 'kirmizi';
                if (['siyah', 's', 'black', '⚫'].includes(low)) return 'siyah';
                if (['yesil', 'yeşil', 'y', 'green', '0', '🟢'].includes(low)) return 'yesil';
            }
            return null;
        }

        if (this.komutAdi === 'hatirlat') {
            if (name === 'sure') return this.args[0] || null;
            if (name === 'mesaj') return this.args.length >= 2 ? this.args.slice(1).join(' ') : null;
        }

        if (this.komutAdi === 'sanstakviyesi' && name === 'sebep') {
            const kelimeler = this.args.filter(a => {
                if (a.startsWith('<@') || ['ekle', 'sil', 'liste', 'bilgi'].includes(a.toLowerCase())) return false;
                if (!isNaN(parseFloat(a))) return false;
                return true;
            });
            return kelimeler.length > 0 ? kelimeler.join(' ') : 'Yönetici Takviyesi';
        }

        if (this.komutAdi === 'sat' && (name === 'esya' || name === 'kategori')) {
            // Mention ve sayı olmayan argümanları eşya/kategori adı olarak birleştir
            const esyaKelimeleri = this.args.filter(a => !a.startsWith('<@') && isNaN(parseInt(a, 10)));
            return esyaKelimeleri.length > 0 ? esyaKelimeleri.join(' ') : null;
        }

        if (this.komutAdi === 'market') {
            const first = this.args[0]?.toLowerCase();
            if (name === 'kategori') {
                if (['maden', 'kazma', 'kazmalar'].includes(first)) return 'maden';
                if (['balik', 'balık', 'olta', 'oltalar'].includes(first)) return 'balik';
                if (['soygun', 'techizat', 'teçhizat', 'arac', 'araç'].includes(first)) return 'soygun';
                if (['canta', 'çanta', 'depo', 'alan'].includes(first)) return 'canta';
                if (['tarim', 'tarım', 'tohum', 'tohumlar', 'ciftlik', 'çiftlik'].includes(first)) return 'tarim';
                if (first === 'hepsi' || first === 'tumu') return 'hepsi';
                return null;
            }
            if (name === 'al' || name === 'esya') {
                if (['al', 'satinal', 'satınal', 'buy'].includes(first)) {
                    return this.args.slice(1).join(' ') || null;
                }
                return this.args.join(' ') || null;
            }
        }

        if (this.komutAdi === 'timeout' && name === 'sure') {
            for (const arg of this.args) {
                if (/^\d+(s|m|h|d)$/i.test(arg.trim())) return arg.trim().toLowerCase();
                if (/^\d+$/.test(arg.trim()) && arg.trim().length <= 4) return `${arg.trim()}m`;
            }
            return '10m';
        }

        if (['ban', 'unban', 'kick', 'timeout', 'uyari', 'forceban', 'af', 'fakeban', 'trollban', 'karantina', 'jail'].includes(this.komutAdi) && name === 'sebep') {
            // İlk argüman kullanıcı adı/ID/etiketi ise, alt komut (kaldir/uygula) veya timeout süresi ise çıkar, geri kalan tüm metni (sayılar dahil) sebep olarak al
            const kalanArgumanlar = this.args.filter((a, index) => {
                if (a.startsWith('<@')) return false;
                const temiz = a.replace(/[<@!>]/g, '');
                if (/^\d{17,20}$/.test(temiz)) return false;
                if (index === 0 && (this.getUser('kullanici') || this.getUser('kisi'))) return false;
                if (['kaldir', 'kaldır', 'cikar', 'çıkar', 'uygula'].includes(a.toLowerCase())) return false;
                if (this.komutAdi === 'timeout' && (/^\d+(s|m|h|d)$/i.test(a.trim()) || (/^\d+$/.test(a.trim()) && a.trim().length <= 4))) {
                    return false;
                }
                return true;
            });
            return kalanArgumanlar.length > 0 ? kalanArgumanlar.join(' ') : 'Belirtilmedi';
        }

        if (['kilit', 'panik'].includes(this.komutAdi) && name === 'durum') {
            const metin = this.args.join(' ').toLowerCase();
            if (['ac', 'aç', 'unlock', 'serbest', 'open'].some(k => metin.includes(k))) return 'ac';
            return 'kapat';
        }

        if (this.komutAdi === 'borsa') {
            const first = this.args[0]?.toLowerCase();
            if (name === 'islem') {
                if (['al', 'sat', 'cuzdan', 'cüzdan', 'portfoy', 'portföy', 'durum'].includes(first)) {
                    if (first.startsWith('c') || first.startsWith('p')) return 'cuzdan';
                    return first;
                }
                return 'durum';
            }
            if (name === 'sembol') {
                const koinAdaylari = ['BTC', 'ETH', 'SOL', 'YUK', 'BITCOIN', 'ETHEREUM', 'SOLANA', 'YUKIORA'];
                const bulunan = this.args.slice(1).find(a => koinAdaylari.includes(a.toUpperCase()));
                if (bulunan) return bulunan.toUpperCase();
                const olasiKelime = this.args.slice(1).find(a => isNaN(parseFloat(a)) && !/^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(a.trim()));
                return olasiKelime ? olasiKelime.toUpperCase() : (this.args[1]?.toUpperCase() || null);
            }
            if (name === 'adet') {
                const hasAll = this.args.some(a => /^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(a.trim()));
                if (hasAll) return 'all';
                const sayiArg = this.args.find(a => !isNaN(parseFloat(a)) && !a.startsWith('<@'));
                return sayiArg ? String(sayiArg) : '1';
            }
        }

        if (this.komutAdi === 'sil') {
            if (name === 'ilk_tarih' || name === 'son_tarih') {
                const tarih = this.args.find(a => /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(a));
                return tarih || null;
            }
            if (name === 'kelime') return null;
        }

        if (this.komutAdi === 'antiraid' && name === 'islem') {
            const first = this.args[0]?.toLowerCase();
            if (!first) return 'durum';
            if (['ac', 'aç', 'aktif', 'baslat'].includes(first)) return 'ac';
            if (['kapat', 'deaktif', 'durdur', 'kapa'].includes(first)) return 'kapat';
            if (['panik', 'lockdown', 'savas', 'savaş'].includes(first)) return 'panik';
            if (['kilitle', 'kilit', 'kanalkilit', 'kanallari-kilitle'].includes(first)) return 'kilitle';
            if (['kilitac', 'kilit-ac', 'kilit-aç', 'kanallari-ac'].includes(first)) return 'kilitac';
            if (['durum', 'stat', 'stats', 'bilgi'].includes(first)) return 'durum';
            return first;
        }

        if ((this.komutAdi === 'oneri' || this.komutAdi === 'öneri') && (name === 'fikir' || name === 'icerik')) {
            const metin = this.args.filter(a => !a.startsWith('<@')).join(' ').trim();
            return metin || null;
        }

        // Genel metin: mention olmayan kısımlar
        const metinler = this.args.filter(a => !a.startsWith('<@'));
        return metinler.length > 0 ? metinler.join(' ') : null;
    }

    getBoolean(name, required = false) {
        if (name === 'gizli') {
            return this.args.some(a => ['gizli', '-g', '--gizli', 'secret'].includes(a.toLowerCase()));
        }
        for (const arg of this.args) {
            const low = arg.toLowerCase().trim();
            if (['ac', 'aç', 'evet', 'true', 'aktif', 'on'].includes(low)) return true;
            if (['kapat', 'hayir', 'hayır', 'false', 'pasif', 'off'].includes(low)) return false;
        }
        return null;
    }

    getChannel(name, required = false) {
        const mention = this.message.mentions?.channels?.first?.();
        if (mention) return mention;
        for (const arg of this.args) {
            const temizId = arg.replace(/[<#>]/g, '');
            if (/^\d{17,20}$/.test(temizId)) {
                const chan = this.message.guild?.channels?.cache?.get(temizId);
                if (chan) return chan;
            }
        }
        return null;
    }

    getRole(name, required = false) {
        const mention = this.message.mentions?.roles?.first?.();
        if (mention) return mention;
        for (const arg of this.args) {
            const temizId = arg.replace(/[<@&>]/g, '');
            if (/^\d{17,20}$/.test(temizId)) {
                const role = this.message.guild?.roles?.cache?.get(temizId);
                if (role) return role;
            }
        }
        return null;
    }

    getSubcommand(required = false) {
        const first = this.args[0]?.toLowerCase() || null;
        if (!first) return null;
        if (first.startsWith('<@') || /^\d{17,20}$/.test(first)) return null;
        return first;
    }

    getAttachment(name, required = false) {
        return this.message.attachments?.first() || null;
    }

    getMentionable(name, required = false) {
        return this.getUser(name) || this.getRole(name) || this.getChannel(name) || null;
    }
}

class MesajKomutBaglami {
    constructor(message, client, komutAdi, args, kullaniciBakiyesi = null, ozelYetkili = false, usedPrefix = PREFIX) {
        this.message = message;
        this.client = client;
        this.commandName = komutAdi;
        this.args = args;
        this.usedPrefix = usedPrefix;
        this.guild = message.guild;
        this.guildId = message.guild.id;
        this.channel = message.channel;
        this.channelId = message.channel.id;
        this.user = message.author;
        this.author = message.author;
        this.ozelYetkili = ozelYetkili;

        if (ozelYetkili) {
            const mockedPermissions = new Proxy(message.member?.permissions || {}, {
                get(target, prop) {
                    if (prop === 'has') {
                        return () => true;
                    }
                    return Reflect.get(target, prop);
                }
            });
            this.memberPermissions = mockedPermissions;
            this.member = new Proxy(message.member || {}, {
                get(target, prop) {
                    if (prop === 'permissions') {
                        return mockedPermissions;
                    }
                    return Reflect.get(target, prop);
                }
            });
        } else {
            this.member = message.member;
            this.memberPermissions = message.member?.permissions;
        }

        this.id = message.id;
        this.replied = false;
        this.deferred = false;
        this.yanitMesaji = null;
        this.kullaniciBakiyesi = kullaniciBakiyesi;
        this.options = new KomutSecenekleri(message, args, komutAdi, kullaniciBakiyesi);
    }

    inGuild() { return true; }
    isCommand() { return true; }
    isChatInputCommand() { return true; }

    _getChannel() {
        return this.channel 
            || this.message?.channel 
            || this.guild?.channels?.cache?.get(this.channelId) 
            || this.client?.channels?.cache?.get(this.channelId) 
            || null;
    }

    async deferReply() {
        this.deferred = true;
        return this;
    }

    async reply(payload) {
        this.replied = true;
        this.deferred = false;
        const veri = typeof payload === 'string' ? { content: payload } : { ...payload };
        if (!veri.allowedMentions) {
            veri.allowedMentions = { repliedUser: false };
        }

        // 1. Önce doğrudan mesaja yanıt vermeyi dene (Geçici soket kopmasında 1 kez otomatik taze bağlantı açar)
        for (let deneme = 1; deneme <= 2; deneme++) {
            try {
                if (this.message?.reply) {
                    this.yanitMesaji = await this.message.reply(veri);
                    return this.yanitMesaji;
                }
            } catch (err) {
                const isSocketErr = err?.message?.includes('closed') || err?.code === 'UND_ERR_SOCKET' || err?.cause?.code === 'UND_ERR_SOCKET';
                if (deneme === 1 && isSocketErr) {
                    await new Promise(r => setTimeout(r, 60));
                    continue;
                }
                console.error('[MesajKomutBaglami.reply error]', err?.message || err);
                break;
            }
        }

        // 2. Yedek olarak kanala doğrudan gönder (ch.send)
        for (let deneme = 1; deneme <= 2; deneme++) {
            try {
                const ch = this._getChannel();
                if (ch?.send) {
                    this.yanitMesaji = await ch.send(veri);
                    return this.yanitMesaji;
                }
            } catch (err2) {
                const isSocketErr = err2?.message?.includes('closed') || err2?.code === 'UND_ERR_SOCKET' || err2?.cause?.code === 'UND_ERR_SOCKET';
                if (deneme === 1 && isSocketErr) {
                    await new Promise(r => setTimeout(r, 60));
                    continue;
                }
                console.error('[MesajKomutBaglami.send error]', err2?.message || err2);
                break;
            }
        }
        return null;
    }

    async editReply(payload) {
        const veri = typeof payload === 'string' ? { content: payload } : { ...payload };
        if (!veri.allowedMentions) {
            veri.allowedMentions = { repliedUser: false };
        }
        if (this.yanitMesaji && typeof this.yanitMesaji.edit === 'function') {
            if (veri.files && Array.isArray(veri.files) && veri.files.length > 0) {
                try {
                    await this.yanitMesaji.delete().catch(() => {});
                    this.yanitMesaji = null;
                } catch {}
            } else {
                for (let deneme = 1; deneme <= 2; deneme++) {
                    try {
                        this.yanitMesaji = await this.yanitMesaji.edit(veri);
                        return this.yanitMesaji;
                    } catch (editErr) {
                        const isSocketErr = editErr?.message?.includes('closed') || editErr?.code === 'UND_ERR_SOCKET' || editErr?.cause?.code === 'UND_ERR_SOCKET';
                        if (deneme === 1 && isSocketErr) {
                            await new Promise(r => setTimeout(r, 60));
                            continue;
                        }
                        break;
                    }
                }
            }
        }

        this.replied = true;
        this.deferred = false;
        for (let deneme = 1; deneme <= 2; deneme++) {
            try {
                if (this.message?.reply) {
                    this.yanitMesaji = await this.message.reply(veri);
                    return this.yanitMesaji;
                }
            } catch (err) {
                const isSocketErr = err?.message?.includes('closed') || err?.code === 'UND_ERR_SOCKET' || err?.cause?.code === 'UND_ERR_SOCKET';
                if (deneme === 1 && isSocketErr) {
                    await new Promise(r => setTimeout(r, 60));
                    continue;
                }
                console.error('[MesajKomutBaglami.reply error]', err?.message || err);
                break;
            }
        }

        for (let deneme = 1; deneme <= 2; deneme++) {
            try {
                const ch = this._getChannel();
                if (ch?.send) {
                    this.yanitMesaji = await ch.send(veri);
                    return this.yanitMesaji;
                }
            } catch (err2) {
                const isSocketErr = err2?.message?.includes('closed') || err2?.code === 'UND_ERR_SOCKET' || err2?.cause?.code === 'UND_ERR_SOCKET';
                if (deneme === 1 && isSocketErr) {
                    await new Promise(r => setTimeout(r, 60));
                    continue;
                }
                console.error('[MesajKomutBaglami.send error]', err2?.message || err2);
                break;
            }
        }
        return null;
    }

    async followUp(payload) {
        const veri = typeof payload === 'string' ? { content: payload } : payload;
        const ch = this._getChannel();
        if (ch?.send) {
            return await ch.send(veri).catch(() => null);
        }
        return null;
    }

    fetchReply() {
        return this.yanitMesaji;
    }
}

const BOT_KOMUT_KANALLARI = new Set([
    '1525422199417340026', // Ana bot komut kanalı
    '1556389858539208785'  // Oyun & komut kanalı
]);
const BOT_KOMUT_KANAL_ID = '1525422199417340026';

// Moderasyon ve yönetim komutları (.ban, .kick, .sustur, .sil, .uyar vb.) her kanalda serbesttir
const MODERASYON_KOMUTLARI = new Set([
    'ban', 'forceban', 'yasakla',
    'kick', 'at',
    'timeout', 'sustur', 'mute', 'susturaç', 'susturac', 'unmute',
    'unban', 'yasakkaldir', 'yasak-kaldir', 'banac', 'ban-ac', 'af',
    'uyari', 'uyar', 'uyarı', 'warn', 'ihtar',
    'uyarilar', 'uyarılar', 'warns',
    'affet', 'uyarisil', 'uyarısil', 'uyari-sil', 'uyarı-sil', 'cezasil', 'cezasıl',
    'sil', 'temizle', 'clear', 'purge',
    'kilit', 'lock', 'unlock', 'kilitac', 'kilit-ac',
    'karantina',
    'sicil', 'ceza',
    'cezarehberi', 'ceza-rehberi', 'cezahukuku', 'ceza-hukuku', 'cezakurallari', 'cezakuralları', 'cezapaneli',
    'panik', 'lockdown', 'acilkilitle',
    'patlat', 'nuke', 'patlatma', 'crash', 'patla',
    'kufurengel', 'kelimeengel',
    'botyasak', 'bot-yasak', 'botyasakla', 'botban', 'bot-ban', 'globalban', 'global-ban', 'gban', 'g-ban', 'globalyasak', 'karaliste', 'kara-liste', 'blacklisted',
    'sikayetpaneli', 'sikayet-paneli',
    'oneripaneli', 'öneripaneli', 'oneri-paneli', 'öneri-paneli',
    'ticket-kur', 'ticketkur',
    'yetkilibasvuru', 'yetkili-basvuru', 'basvuru',
    'yetkiliperformans', 'yetkili-performans', 'yetkililer', 'staffperformans', 'yetkilirapor',
    'kota', 'yetkilikota', 'haftalikkota',
    'whitelist', 'guvenlik', 'antiraid', 'anti-raid', 'demirkubbe', 'demir-kubbe', 'kalkan', 'raidkoruma', 'tokenkoruma',
    'baskin', 'brifing', 'developer',
    'ayarlar', 'ayar', 'settings',
    'kurulum', 'kur', 'sistemkur', 'sistemi-kur', 'logkur', 'log-kur', 'logsil', 'log-sil',
    'sistemyetki', 'sistem-yetki', 'yetkiver', 'yetki-ver', 'yetkial', 'yetki-al', 'yetkiler', 'yetki',
    'kayit', 'sayac', 'otocevap', 'sabitmesaj', 'sabit', 'sticky', 'stickymessage',
    'butonrol', 'buttonrole', 'reactionrole', 'rolmenu', 'rol-menu',
    'boosterkur', 'booster-kur', 'boosterrenk', 'booster-renk', 'boosterrenkleri',
    'xpekle', 'xp-ekle', 'xpver', 'xp-ver', 'xpsil', 'xp-sil', 'xpal', 'xp-al',
    'seviyeodul', 'levelreward', 'levelrewards', 'seviyerol',
    'itirafengel', 'itirafaf', 'itiraftemizle',
    'fakeban', 'izinver', 'yenile', 'reload', 'web', 'panel', 'dashboard'
]);

const HER_KANALDA_CALISAN_KOMUTLAR = new Set([
    'sil', 'temizle', 'clear', 'purge',
    'sikayetpaneli',
    'p', 'profil', 'profile',
    'danone', 'danonever', 'danone-ver', 'danino',
    'op', 'öp', 'kiss',
    'saril', 'sarıl', 'hug',
    'sev', 'pat', 'oksa', 'okşa',
    'tokat', 'slap', 'vur',
    'oldur', 'öldür', 'kill',
    'isir', 'ısır', 'bite',
    'yumruk', 'punch',
    'agla', 'ağla', 'cry',
    'cuddle', 'sokul', 'sokıl',
    'kahve', 'coffee', 'cay', 'çay',
    'dans', 'dance',
    'flort', 'flört', 'iltifat',
    'uyu', 'uyku', 'sarilipuyu',
    'yilbasi', 'yeniyil', 'gerisayim', 'kartopu', 'snowball', 'noelhediye', 'yilbasihediye',
    ...MODERASYON_KOMUTLARI
]);

async function sunucuPrefixiniGetir(guildId) {
    try {
        const ayarlar = await db.veriyiGetir(guildId);
        const ozelPrefix = ayarlar?.prefix && typeof ayarlar.prefix === 'string' ? ayarlar.prefix.trim() : '';
        if (ozelPrefix && ozelPrefix.length <= 5) return ozelPrefix;
    } catch {}
    return PREFIX;
}

/**
 * .komutlar / .yardim menüsünü oluşturup kullanıcıya sunar.
 */
const WhitelistMotoru = require('./whitelistMotoru.js');

async function yardimMenusuGonder(message, usedPrefix = null) {
    const isYonetici = WhitelistMotoru.isDeveloper(message.author?.id) ||
        (message.guild?.ownerId && message.author?.id === message.guild.ownerId) ||
        message.member?.permissions?.has?.(PermissionFlagsBits.Administrator);
    if (!BOT_KOMUT_KANALLARI.has(message.channel.id) && !isYonetici) {
        await message.reply({
            content: `${EMOJILER.ret} Bu kanalda komut kullanamazsınız! Lütfen komutları <#1525422199417340026> veya <#1556389858539208785> kanalında kullanın.`
        }).catch(() => {});
        return;
    }
    const prefix = usedPrefix || await sunucuPrefixiniGetir(message.guild?.id);
    const { komutlarPaneliOlustur } = require('./paneller/komutlarPaneli.js');
    const panel = komutlarPaneliOlustur('ozet', 1, message.client, prefix);
    await message.reply(panel).catch(() => message.channel.send(panel));
}

const komutCooldownHaritasi = new Map();

// Komutlara özel bekleme süreleri (Saniye cinsinden; varsayılan: 3 sn)
const OZEL_KOMUT_COOLDOWNLARI = {
    'yardim': 3,
    'rank': 4,
    'top': 4,
    'botbilgi': 3,
    'sistem': 3,
    'sayac': 3,
    'brifing': 5,
    'yedek': 5,
    'kurulum': 5,
    'rulet': 3,
    'slot': 3,
    'bj': 3,
    'blackjack': 3,
    'mayintarlasi': 3,
    'yazitura': 3,
    'duello': 5,
    'patlat': 10,
    'baskin': 10,
    'fakeban': 10,
    'itiraf': 5,
    'itirafengel': 2,
    'itirafaf': 2,
    'itiraftemizle': 5,
    'iliski': 3,
    'hediye': 3,
    'saril': 3,
    'op': 3,
    'sev': 3,
    'davetler': 4,
    'profil': 3,
    'partner': 3,
    'partnerstat': 3,
    'partnertop': 4,
    'partnerkur': 5,
    'partnerayar': 5,
    'danone': 600,
    'danonever': 600,
    'danone-ver': 600,
    'danino': 600
};

const komutKullanimHafizasi = new Map();

function kullaniciKomutFloodKontrol(userId) {
    const simdi = Date.now();
    const kayit = komutKullanimHafizasi.get(userId) || { sonKullanim: 0, sayac: 0 };
    if (simdi - kayit.sonKullanim < 500) {
        kayit.sayac++;
        komutKullanimHafizasi.set(userId, kayit);
        if (kayit.sayac >= 2) return false;
    } else {
        kayit.sonKullanim = simdi;
        kayit.sayac = 1;
        komutKullanimHafizasi.set(userId, kayit);
    }
    return true;
}

// 5 dakikada bir eski flood ve cooldown önbelleğini süpür
setInterval(() => {
    const simdi = Date.now();
    for (const [uid, kayit] of komutKullanimHafizasi.entries()) {
        if (simdi - kayit.sonKullanim > 60000) komutKullanimHafizasi.delete(uid);
    }
    for (const [key, bitis] of komutCooldownHaritasi.entries()) {
        if (simdi >= bitis) komutCooldownHaritasi.delete(key);
    }
}, 300000).unref();

/**
 * Gelen mesajın prefix komutu olup olmadığını inceler ve çalıştırır.
 */
async function mesajKomutunuIsle(message, client) {
    if (message.author.bot || !message.guild) return false;

    const trimmed = message.content.trim();
    const guildPrefix = await sunucuPrefixiniGetir(message.guild.id);
    const aktifPrefixler = guildPrefix && !DESTEKLENEN_PREFIXLER.includes(guildPrefix)
        ? [guildPrefix, ...DESTEKLENEN_PREFIXLER]
        : DESTEKLENEN_PREFIXLER;
    const kullanilanPrefix = aktifPrefixler.find(p => trimmed.startsWith(p));
    if (!kullanilanPrefix) return false;

    const rawContent = trimmed.slice(kullanilanPrefix.length).trim();
    if (!rawContent) return false;

    const rawArgs = rawContent.split(/\s+/);
    const girilenAd = rawArgs.shift().toLowerCase();

    // MÜZİK VE RADYO KOMUTLARI: Tamamen Yukiora Music botuna aittir. Yukiora Design kesinlikle karışmaz!
    // DİKKAT: 'p' (profil) ve 's' (slot) bu bottadır, müzik botuna devredilmez.
    const MUZIK_VE_RADYO_KOMUTLARI = new Set([
        'play', 'oynat', 'cal', 'çal', 'muzik', 'müzik', 'music', 'sarki', 'şarkı',
        'radyo', 'radio', 'skip', 'gec', 'geç', 'atla', 'duraklat', 'pause', 'devam',
        'resume', 'durdur', 'stop', 'kuyruk', 'queue', 'q', 'ses', 'vol', 'volume', 'loop',
        'dongu', 'döngü', 'karistir', 'karıştır', 'shuffle', 'nowplaying', 'np', 'calan', 'çalan',
        'radyo-cal', 'radyocal', 'radio-play'
    ]);
    if (MUZIK_VE_RADYO_KOMUTLARI.has(girilenAd)) {
        return false; // Müzik botuna bırak, Yukiora Design hiçbir şey yapmasın
    }

    // Alt komut kısayolları (Standalone alias'lar)
    if (['xpekle', 'xp-ekle', 'xpver', 'xp-ver'].includes(girilenAd)) {
        rawArgs.unshift('xp-ver');
    } else if (['xpsil', 'xp-sil', 'xpal', 'xp-al'].includes(girilenAd)) {
        rawArgs.unshift('xp-sil');
    } else if (['satinal', 'satınal', 'al'].includes(girilenAd)) {
        rawArgs.unshift('al');
    } else if (['cantayukselt', 'çantayükselt', 'canta-yukselt', 'çanta-yükselt', 'depoyukselt', 'cantagelistir'].includes(girilenAd)) {
        rawArgs.unshift('canta');
    } else if (['canta', 'çanta'].includes(girilenAd) && ['yukselt', 'yükselt', 'upgrade', 'al'].includes(rawArgs[0]?.toLowerCase())) {
        const altIslem = rawArgs.shift().toLowerCase();
        if (altIslem === 'al') {
            rawArgs.unshift('al');
        } else {
            rawArgs.unshift('canta');
        }
        rawArgs.unshift('market_yonlendir');
    } else if (['sansekle', 'şansekle', 'buffekle', 'buffver', 'sansver', 'şansver'].includes(girilenAd)) {
        rawArgs.unshift('ekle');
    } else if (['sanssil', 'şanssil', 'buffsil', 'sansal', 'şansal'].includes(girilenAd)) {
        rawArgs.unshift('sil');
    } else if (['sanslar', 'şanslar', 'aktif-sanslar', 'bufflar'].includes(girilenAd)) {
        rawArgs.unshift('liste');
    } else if (['sansim', 'şansım', 'sans', 'şans', 'buff'].includes(girilenAd)) {
        rawArgs.unshift('bilgi');
    } else if (['kasayatir', 'kasaya-yatir', 'kasaparaekle'].includes(girilenAd)) {
        rawArgs.unshift('yatir');
    } else if (['kasacek', 'kasa-cek', 'kasadan-cek', 'kasaparacek'].includes(girilenAd)) {
        rawArgs.unshift('cek');
    } else if (['sustur', 'mute', 'timeout'].includes(girilenAd) && ['aç', 'ac', 'unmute', 'kaldir', 'kaldır'].includes(rawArgs[0]?.toLowerCase())) {
        rawArgs.shift(); // 'aç' argümanını kaldır, hedef kullanıcı rawArgs[0] olsun
        girilenAd = 'susturaç';
    }

    if (girilenAd === 'yardim' || girilenAd === 'help' || girilenAd === 'komutlar') {
        await yardimMenusuGonder(message, kullanilanPrefix);
        return true;
    }

    let hedefAd = TAKMA_ADLAR[girilenAd] || girilenAd;
    if (rawArgs[0] === 'market_yonlendir') {
        rawArgs.shift();
        hedefAd = 'market';
    }
    const komut = client.commands.get(hedefAd);

    if (!komut) {
        // Dyno Standardı: Özel Komutları (Custom Commands) Çalıştır
        try {
            const OzelKomutMotoru = require('./ozelKomutMotoru.js');
            const calisti = await OzelKomutMotoru.komutCalistir(message, girilenAd);
            if (calisti) return true;
        } catch {}
        return false;
    }

    const isDev = WhitelistMotoru.isDeveloper(message.author.id);
    const isYonetici = isDev || message.author.id === message.guild.ownerId || message.member?.permissions?.has(PermissionFlagsBits.Administrator);

    const isYetkili = isYonetici ||
        message.member?.permissions?.has(PermissionFlagsBits.BanMembers) ||
        message.member?.permissions?.has(PermissionFlagsBits.KickMembers) ||
        message.member?.permissions?.has(PermissionFlagsBits.ModerateMembers) ||
        message.member?.permissions?.has(PermissionFlagsBits.ManageMessages) ||
        message.member?.permissions?.has(PermissionFlagsBits.ManageGuild);

    // KANAL KISITLAMASI: Moderasyon ve yönetim komutları (.ban, .kick, .sustur, .sil, .uyar vb.) her kanalda serbesttir.
    // Eğlence, kumar, oyun ve genel ekonomi komutları ise SADECE bot-komut kanalında kullanılabilir.
    const herKanaldaCalisir = 
        komut.kategori === 'moderasyon' ||
        MODERASYON_KOMUTLARI.has(hedefAd) || 
        MODERASYON_KOMUTLARI.has(girilenAd) ||
        HER_KANALDA_CALISAN_KOMUTLAR.has(hedefAd) || 
        HER_KANALDA_CALISAN_KOMUTLAR.has(girilenAd);

    if (!herKanaldaCalisir && !BOT_KOMUT_KANALLARI.has(message.channel.id) && !isYonetici) {
        const mf = require('./tasarim/messageFactory.js');
        await message.reply(mf.createWarningMessage({
            title: 'Kanal Kısıtlaması',
            description: `Bu kanalda yalnızca moderasyon/sosyal komutlar çalışır. Komutları <#1525422199417340026> veya <#1556389858539208785> kanalında kullanın.`
        })).catch(() => {});
        return true;
    }

    // Komut Spam & Flood Hız Bariyeri (Yönetici ve Developer hariç)
    if (!isYonetici && !kullaniciKomutFloodKontrol(message.author.id)) {
        const mf = require('./tasarim/messageFactory.js');
        await message.reply(mf.createWarningMessage({
            title: 'Hız Sınırı',
            description: 'Komutları çok hızlı gönderiyorsunuz! Lütfen birkaç saniye bekleyin.'
        })).catch(() => {});
        return true;
    }

    // Komut Bazlı Cooldown Denetimi (Yönetici, Developer ve Whitelist Muafiyeti)
    if (!isYonetici) {
        const cooldownMuaf = await WhitelistMotoru.cooldownMuafMi(message.guild.id, message.member);
        if (!cooldownMuaf) {
            const cooldownSuresi = (OZEL_KOMUT_COOLDOWNLARI[hedefAd] ?? 3) * 1000;
            const cooldownAnahtari = `${message.guild.id}:${message.author.id}:${hedefAd}`;
            const simdi = Date.now();
            const bitis = komutCooldownHaritasi.get(cooldownAnahtari) || 0;

            if (simdi < bitis) {
                const kalanMs = bitis - simdi;
                const kalanSn = Math.ceil(kalanMs / 1000);
                const mf = require('./tasarim/messageFactory.js');
                const cdPayload = mf.createCooldownMessage({
                    remainingSeconds: kalanSn,
                    commandName: `${kullanilanPrefix}${girilenAd}`
                });
                const cdMsg = await message.reply({ content: cdPayload.content }).catch(() => {});

                if (['danone', 'danonever', 'danone-ver', 'danino'].includes(hedefAd)) {
                    setTimeout(async () => {
                        try {
                            if (cdMsg?.delete) await cdMsg.delete().catch(() => null);
                            if (message?.delete) await message.delete().catch(() => null);
                        } catch {}
                    }, 5000).unref();
                }
                return true;
            }

            komutCooldownHaritasi.set(cooldownAnahtari, simdi + cooldownSuresi);
        }
    }

    // Granüler Komut / Sistem Yetkisi Kontrolü (Yetki motoru üzerinden bu komuta özel izin verilmiş mi?)
    const ozelYetkili = isYonetici ||
                        yetkiMotoru.yetkiVarMi(message.author.id, hedefAd) ||
                        yetkiMotoru.yetkiVarMi(message.author.id, 'komut:' + hedefAd) ||
                        yetkiMotoru.yetkiVarMi(message.author.id, girilenAd) ||
                        yetkiMotoru.yetkiVarMi(message.author.id, 'komut:' + girilenAd);

    // Yetki Kontrolü (Yönetici, Developer, Full Guard, Moderasyon Whitelist, Modül Yetkili Rolü veya Özel Komut İzni olanlar hariç)
    if (komut.data?.default_member_permissions && !ozelYetkili) {
        const modWl = await WhitelistMotoru.yetkiliMi(message.guild.id, message.member, 'moderasyon');
        let rbacYetkisi = false;
        if (!modWl) {
            const ilgiliModul = komutModulunuBul(hedefAd);
            if (ilgiliModul) {
                const ayarlar = await db.veriyiGetir(message.guild.id).catch(() => null);
                rbacYetkisi = modulYetkisiVar({ member: message.member, guild: message.guild, user: message.author }, ayarlar, ilgiliModul);
            }
        }
        if (!modWl && !rbacYetkisi) {
            const gerekliYetki = BigInt(komut.data.default_member_permissions);
            if (!message.member?.permissions?.has(gerekliYetki)) {
                const mf = require('./tasarim/messageFactory.js');
                const permPayload = mf.createPermissionError({
                    target: 'user',
                    commandName: `${kullanilanPrefix}${girilenAd}`
                });
                await message.reply({ content: permPayload.content }).catch(() => {});
                return true;
            }
        }
    }

    // "all" / "hepsi" / "max" / "tamamı" anahtar kelimesi kullanıldıysa bakiyeyi otomatik sorgula
    let kullaniciBakiyesi = null;
    const hasAll = rawArgs.some(a => /^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(a.trim()));
    if (hasAll) {
        try {
            const [bRows] = await db.pool.query(
                'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
                [message.guild.id, message.author.id]
            );
            kullaniciBakiyesi = Number(bRows[0]?.bakiye || 0);
        } catch {
            kullaniciBakiyesi = 0;
        }
    }

    const ctx = new MesajKomutBaglami(message, client, hedefAd, rawArgs, kullaniciBakiyesi, ozelYetkili, kullanilanPrefix);

    try {
        await komut.execute(ctx, rawArgs);
        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            broadcastEvent('command_executed', {
                user: message.author.tag,
                command: hedefAd,
                channel: message.channel.name,
                guildName: message.guild.name
            });
        } catch {}
        return true;
    } catch (error) {
        console.error(`[Prefix Komut Hatası - ${kullanilanPrefix}${girilenAd}]`, error);
        await client.hataRaporla?.(error, {
            guildId: message.guild.id,
            userId: message.author.id,
            komutEvent: `prefix:${girilenAd}`
        });

        const mf = require('./tasarim/messageFactory.js');
        const errPayload = mf.createErrorMessage({
            title: 'Beklenmeyen Komut Hatası',
            description: 'Komut yürütülürken geçici bir teknik sorun oluştu. Detaylar güvenli sistem loguna kaydedildi.',
            ephemeral: false
        });
        await message.reply({ content: errPayload.content }).catch(() => {});
        return true;
    }
}

module.exports = {
    PREFIX,
    TAKMA_ADLAR,
    KomutSecenekleri,
    MesajKomutBaglami,
    mesajKomutunuIsle,
    yardimMenusuGonder,
    sunucuPrefixiniGetir
};
