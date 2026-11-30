'use strict';

/**
 * Yukiora Tech - Derin Filtre & Akıllı Güvenlik Motoru (DeepShield)
 * Sıfır genişlikli boşlukları, leetspeak varyasyonlarını, decoy davet linklerini ve spamı algılar.
 */

// 1. Temel Türkçe & Global Küfür ve Hakaret Kökleri (Türevleri regex ile genişletilir)
const VARSAYILAN_KUFURLER = [
    'amk', 'aq', 'amq', 'mk', 'mq', 'awk', 'amina', 'amına', 'aminakoyim', 'amınakoyayım',
    'aminakoyayim', 'amcık', 'amcik', 'amck', 'oç', 'oc', 'oe', 'orospu', 'oruspu', 'orspu',
    'orospucocugu', 'orospuçocuğu', 'piç', 'pic', 'piçsin', 'picsin', 'piçlik', 'piçkurusu', 'pickurusu',
    'oçsun', 'ocsun', 'sik', 'sikik', 'sikerim', 'sikeyim', 'sikiş', 'sikis', 'siktir', 'sktr', 's2k', 's2m', 's2kerim',
    'yarrak', 'yarak', 'yarram', 'yarağım', 'yaragim', 'yarragim',
    'ananı', 'anani', 'ananızı', 'ananin', 'anasını', 'anasini', 'babanı', 'bacını', 'bacini',
    'sülaleni', 'sulaleni', 'ecdadını', 'ecdadini', 'soyunu', 'zürriyetini',
    'göt', 'got', 'götveren', 'gotveren', 'götlek', 'gotlek', 'götoş',
    'gavat', 'kavat', 'pezevenk', 'pzvnk', 'kahpe', 'kaltak', 'kaşar', 'kasar', 'fahişe', 'fahise',
    'puşt', 'pust', 'ibne', 'ipne', 'döl', 'taşak', 'tasak', 'taşşak', 'tassak',
    'yavşak', 'yavsak', 'ywsk', 'şerefsiz', 'serefsiz', 'haysiyetsiz', 'namussuz',
    'kanıbozuk', 'kanibozuk', 'soysuz', 'itoğluit', 'itogluit',
    'aptal', 'salak', 'gerizekalı', 'gerizekali', 'grzk', 'embesil', 'beyinsiz',
    'angut', 'dallama', 'dangalak', 'zübük', 'lavuk', 'koduğum', 'kodumun', 'sokuk', 'sokarım', 'sokayım',
    'sg', 'bsg', 'fuck', 'motherfucker', 'bitch', 'asshole', 'dickhead', 'cunt', 'whore', 'slut', 'bastard', 'retard', 'faggot', 'nigger', 'nigga'
];

// 2. Davet ve Decoy Link Kalıpları
const DAVET_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:discord\.(?:gg|io|me|li|com\/invite)|discordapp\.com\/invite|dsc\.gg|invite\.gg|top\.gg\/servers|disboard\.org\/server)\/([a-zA-Z0-9-]{2,32})/gi;
const GENEL_LINK_REGEX = /https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_\+.~#?&//=]*)/gi;

// 3. Sıfır Genişlikli ve Gizli Unicode Karakterleri
const SIFIR_GENISLIK_REGEX = /[\u200B-\u200D\uFEFF\u00AD\u2060\u180E\u202A-\u202E]/g;

// 4. Leetspeak Harita Çevirici
const LEET_MAP = {
    '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a',
    '5': 's', '$': 's', '7': 't', '8': 'b', '9': 'g', 'v': 'u'
};

/**
 * Mesajı temizler, gizli karakterleri siler ve leetspeak karakterlerini harfe dönüştürür.
 * @param {string} metin
 * @returns {string}
 */
function metniNormalizeEt(metin) {
    if (!metin || typeof metin !== 'string') return '';

    // 1. Sıfır genişlikli karakterleri temizle
    let temiz = metin.replace(SIFIR_GENISLIK_REGEX, '');

    // 2. Küçük harfe çevir (Türkçe duyarlı)
    temiz = temiz.toLocaleLowerCase('tr-TR');

    // 3. Leetspeak çevrimi
    let leetTemiz = '';
    for (const char of temiz) {
        leetTemiz += LEET_MAP[char] || char;
    }

    // 4. Tekrarlanan noktalama işaretlerini ve harfleri sadeleştir (örn: s.i.k.i.s -> sikis)
    const harfVeRakam = leetTemiz.replace(/[^a-z0-9çğıöşü]/g, '');

    // 5. 3'ten fazla ardışık harf tekrarını teke indir (örn: sssssiiiik -> sik)
    const tekilTekrar = leetTemiz.replace(/(.)\1{2,}/g, '$1');

    return {
        orijinal: metin,
        temiz,
        harfVeRakam,
        tekilTekrar
    };
}

/**
 * Bir mesajı kurallara göre derin filtre testinden geçirir.
 * @param {string} metin
 * @param {object} ayarlar Sunucunun filtre ayarları
 * @returns {{ engellendi: boolean, sebep: string, eslesen: string }}
 */
function mesajiDenetle(metin, ayarlar = {}) {
    if (!metin || typeof metin !== 'string') {
        return { engellendi: false };
    }

    const { reklamKorumasi, kufurKorumasi, linkKorumasi, capsKorumasi, spamKorumasi } = ayarlar;
    const norm = metniNormalizeEt(metin);

    // A. REKLAM VE DISCORD DAVET KONTROLÜ
    if (reklamKorumasi !== false) {
        DAVET_REGEX.lastIndex = 0;
        const davetEslesme = norm.temiz.match(DAVET_REGEX) || metin.match(DAVET_REGEX);
        if (davetEslesme && davetEslesme.length > 0) {
            return {
                engellendi: true,
                sebep: 'Sunucu Davet Linki Paylaşımı',
                kategori: 'reklam',
                eslesen: davetEslesme[0]
            };
        }
    }

    // B. GENEL HARİCİ LİNK KONTROLÜ
    if (linkKorumasi === true) {
        GENEL_LINK_REGEX.lastIndex = 0;
        const linkEslesme = norm.temiz.match(GENEL_LINK_REGEX) || metin.match(GENEL_LINK_REGEX);
        if (linkEslesme && linkEslesme.length > 0) {
            // Beyaz listedeki alan adları kontrol edilebilir
            const beyazListe = ayarlar.linkBeyazListe || ['tenor.com', 'giphy.com'];
            const guvenliMi = beyazListe.some(domain => linkEslesme[0].includes(domain));
            if (!guvenliMi) {
                return {
                    engellendi: true,
                    sebep: 'Harici Web Bağlantısı Paylaşımı',
                    kategori: 'link',
                    eslesen: linkEslesme[0]
                };
            }
        }
    }

    // C. DERİN KÜFÜR & HAKARET FİLTRESİ
    if (kufurKorumasi !== false) {
        const urlTemizMetin = metin.replace(/https?:\/\/\S+/gi, ' ').trim();
        if (urlTemizMetin) {
            const kufurNorm = metniNormalizeEt(urlTemizMetin);
            const ozelKaraListe = Array.isArray(ayarlar.kufurKaraListe) ? ayarlar.kufurKaraListe : [];
            const tumKufurler = [...new Set([...VARSAYILAN_KUFURLER, ...ozelKaraListe])];
            const beyazListe = Array.isArray(ayarlar.kufurBeyazListe) ? ayarlar.kufurBeyazListe : [];

            for (const kelime of tumKufurler) {
                if (!kelime || typeof kelime !== 'string' || beyazListe.includes(kelime)) continue;

                // Özel /regex/ kuralı ise kelime sınırlarıyla derle ve test et
                if (kelime.startsWith('/') && kelime.endsWith('/') && kelime.length > 2) {
                    try {
                        const ozelRegex = new RegExp(`(?:^|[^\\p{L}\\p{N}_])(?:${kelime.slice(1, -1)})(?:$|[^\\p{L}\\p{N}_])`, 'iu');
                        if (ozelRegex.test(urlTemizMetin) || ozelRegex.test(kufurNorm.temiz)) {
                            return {
                                engellendi: true,
                                sebep: 'Yasaklı Kalıp (Regex Filtresi)',
                                kategori: 'kufur',
                                eslesen: kelime
                            };
                        }
                    } catch {}
                    continue;
                }

                const kacirilmis = kelime.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                // Kelime sınırları ile tam eşleşme (Leetspeak dahil; koyarak/duyarak gibi Türkçe zarf-fiilleri yanlış pozitiften korur)
                const kelimeRegex = new RegExp(`(?:^|\\s|[^a-z0-9çğıöşü])${kacirilmis}(?:$|\\s|[^a-z0-9çğıöşü])`, 'i');
                if (
                    kelimeRegex.test(kufurNorm.temiz) ||
                    kelimeRegex.test(kufurNorm.tekilTekrar)
                ) {
                    return {
                        engellendi: true,
                        sebep: 'Yasaklı veya Saldırgan Kelime',
                        kategori: 'kufur',
                        eslesen: kelime
                    };
                }
            }
        }
    }

    // D. CAPS-LOCK (AŞIRI BÜYÜK HARF) KONTROLÜ (60 harfe kadar büyük harf / random serbest)
    if (capsKorumasi === true && metin.length > 60) {
        const harfler = metin.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ]/g, '');
        if (harfler.length > 60) {
            const buyukHarfler = harfler.replace(/[^A-ZÇĞİÖŞÜ]/g, '');
            if (buyukHarfler.length > 60) {
                const oran = buyukHarfler.length / harfler.length;
                if (oran >= 0.70) {
                    return {
                        engellendi: true,
                        sebep: 'Aşırı Büyük Harf Kullanımı (Caps-Lock)',
                        kategori: 'caps',
                        eslesen: `%${Math.round(oran * 100)} Büyük Harf`
                    };
                }
            }
        }
    }

    // E. SPAM / FLOOD KONTROLÜ (Satır atlama & Karakter patlaması)
    if (spamKorumasi === true) {
        const satirSayisi = (metin.match(/\n/g) || []).length;
        if (satirSayisi >= 12) {
            return {
                engellendi: true,
                sebep: 'Aşırı Satır Atlama (Flood)',
                kategori: 'flood',
                eslesen: `${satirSayisi} Satır`
            };
        }

        // Tek bir karakter 25 kereden fazla tekrar etmişse
        if (/(.)\1{24,}/.test(metin)) {
            return {
                engellendi: true,
                sebep: 'Karakter Tekrarı (Spam)',
                kategori: 'spam',
                eslesen: 'Harf/Karakter Spamı'
            };
        }
    }

    return { engellendi: false };
}

function kufurVarMi(metin, ekKufurler = []) {
    return mesajiDenetle(metin, { kufurKorumasi: true, reklamKorumasi: false, ekKufurler }).engellendi;
}

function reklamVarMi(metin, izinliLinkler = []) {
    return mesajiDenetle(metin, { reklamKorumasi: true, kufurKorumasi: false, izinliLinkler }).engellendi;
}

module.exports = {
    metniNormalizeEt,
    mesajiDenetle,
    kufurVarMi,
    reklamVarMi,
    VARSAYILAN_KUFURLER,
    DAVET_REGEX,
    GENEL_LINK_REGEX
};
