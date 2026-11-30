'use strict';

const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

const BOT_DEVELOPER_ID = '1210571711255412787';

// Sunucu bazlı bellek içi hızlı yetki önbelleği: guildId -> Map(hedefId -> Set(yetkiTuru))
const whitelistOnbellegi = new Map();

/**
 * Sistem Bazlı Whitelist & Yetki Kategorileri Tanımları
 */
const YETKI_KATEGORILERI = Object.freeze({
    full: {
        kod: 'full',
        ad: 'Full Guard (Tam Dokunulmazlık)',
        kisaAd: 'Full Guard',
        emoji: EMOJILER.kalkan,
        aciklama: 'Hiçbir sistemden (Anti-Nuke, AutoMod, Reklam, Küfür, Spam, Caps, Cooldown, Honeypot) etkilenmez ve tüm yönetim komutlarını kullanabilir.'
    },
    antinuke: {
        kod: 'antinuke',
        ad: 'Anti-Nuke Guard (Kanal/Rol/Ban Kalkanı)',
        kisaAd: 'Anti-Nuke Guard',
        emoji: EMOJILER.siren,
        aciklama: 'Kanal açma/silme, rol düzenleme ve ban/kick işlemlerinde Anti-Nuke kalkanından etkilenmez.'
    },
    automod: {
        kod: 'automod',
        ad: 'AutoMod & Sohbet Guard (Tüm Sohbet Korumaları)',
        kisaAd: 'AutoMod Guard',
        emoji: EMOJILER.megafon,
        aciklama: 'Küfür, Reklam/Link, GIF, Spam, Flood ve Caps-Lock sohbet filtrelerinin tamamından muaftır.'
    },
    reklam_link: {
        kod: 'reklam_link',
        ad: 'Reklam, Link & GIF İzni',
        kisaAd: 'Link & GIF İzni',
        emoji: EMOJILER.link,
        aciklama: 'Sohbette her türlü bağlantı (URL), davet ve GIF (Tenor, Klipy, Giphy vb.) paylaşabilir.'
    },
    spam_flood: {
        kod: 'spam_flood',
        ad: 'Spam, Flood & Caps-Lock Muafiyeti',
        kisaAd: 'Spam/Caps Muaf',
        emoji: EMOJILER.simsek,
        aciklama: 'Hızlı mesaj (Spam), tekrarlı mesaj (Flood) ve büyük harf (Caps-Lock) korumalarından etkilenmez.'
    },
    kufur: {
        kod: 'kufur',
        ad: 'Küfür & Kelime Filtresi Muafiyeti',
        kisaAd: 'Küfür Muaf',
        emoji: EMOJILER.alev,
        aciklama: 'Yasaklı kelime ve derin küfür filtresinden etkilenmez.'
    },
    cooldown: {
        kod: 'cooldown',
        ad: 'Cooldown (Bekleme Süresi) Muafiyeti',
        kisaAd: 'Cooldown Muaf',
        emoji: EMOJILER.kum_saati,
        aciklama: 'Tüm bot komutlarını bekleme süresine ve hız sınırına takılmadan art arda kullanabilir.'
    },
    moderasyon: {
        kod: 'moderasyon',
        ad: 'Moderasyon & Yönetim Komut Yetkisi',
        kisaAd: 'Moderasyon Yetkisi',
        emoji: EMOJILER.cekic,
        aciklama: 'Botun moderasyon, ceza, kayıt, kilit ve yönetim komutlarını kullanabilir.'
    },
    guvenlik: {
        kod: 'guvenlik',
        ad: 'Genel Güvenlik Kalkanı (Anti-Nuke + AutoMod)',
        kisaAd: 'Güvenlik Muaf',
        emoji: EMOJILER.guvenlik || EMOJILER.kalkan,
        aciklama: 'Hem Anti-Nuke sunucu korumalarından hem de AutoMod sohbet filtrelerinden muaftır.'
    }
});

const YETKI_TAKMA_ADLARI = Object.freeze({
    full: 'full',
    fullguard: 'full',
    'full-guard': 'full',
    full_guard: 'full',
    tam: 'full',
    hepsi: 'full',
    all: 'full',

    antinuke: 'antinuke',
    'anti-nuke': 'antinuke',
    anti_nuke: 'antinuke',
    nuke: 'antinuke',
    sunucu: 'antinuke',

    automod: 'automod',
    'auto-mod': 'automod',
    sohbet: 'automod',
    chat: 'automod',
    filtre: 'automod',

    reklam_link: 'reklam_link',
    reklam: 'reklam_link',
    link: 'reklam_link',
    gif: 'reklam_link',
    url: 'reklam_link',

    spam_flood: 'spam_flood',
    spam: 'spam_flood',
    flood: 'spam_flood',
    caps: 'spam_flood',
    capslock: 'spam_flood',
    caps_lock: 'spam_flood',

    kufur: 'kufur',
    'küfür': 'kufur',
    kelime: 'kufur',

    cooldown: 'cooldown',
    cd: 'cooldown',
    bekleme: 'cooldown',
    hiz: 'cooldown',

    moderasyon: 'moderasyon',
    mod: 'moderasyon',
    yetkili: 'moderasyon',
    komut: 'moderasyon',
    staff: 'moderasyon',

    guvenlik: 'guvenlik',
    'güvenlik': 'guvenlik',
    guard: 'guvenlik',
    koruma: 'guvenlik'
});

// Hangi yetki kademesinin hangi alt sistemleri kapsadığı (Miras / Hiyerarşi Haritası)
const KAPSAMA_HARITASI = Object.freeze({
    full: new Set(['full', 'antinuke', 'automod', 'reklam_link', 'spam_flood', 'kufur', 'cooldown', 'moderasyon', 'guvenlik']),
    guvenlik: new Set(['guvenlik', 'antinuke', 'automod', 'reklam_link', 'spam_flood', 'kufur']),
    antinuke: new Set(['antinuke']),
    automod: new Set(['automod', 'reklam_link', 'spam_flood', 'kufur']),
    reklam_link: new Set(['reklam_link']),
    spam_flood: new Set(['spam_flood']),
    kufur: new Set(['kufur']),
    cooldown: new Set(['cooldown']),
    moderasyon: new Set(['moderasyon'])
});

function yetkiTuruCoz(girdi) {
    if (!girdi) return null;
    const temiz = String(girdi).trim().toLowerCase();
    return YETKI_TAKMA_ADLARI[temiz] || (YETKI_KATEGORILERI[temiz] ? temiz : null);
}

function yetkiKapsiyorMu(sahipOlunanYetkilerSeti, istenenYetki) {
    if (!sahipOlunanYetkilerSeti || sahipOlunanYetkilerSeti.size === 0) return false;
    if (sahipOlunanYetkilerSeti.has('full') || sahipOlunanYetkilerSeti.has(istenenYetki)) return true;

    for (const mevcut of sahipOlunanYetkilerSeti) {
        const kapsananlar = KAPSAMA_HARITASI[mevcut];
        if (kapsananlar && kapsananlar.has(istenenYetki)) return true;
    }
    return false;
}

/**
 * Çok Kademeli & Sistem Bazlı Gelişmiş Whitelist ve Yetki Motoru
 */
class WhitelistMotoru {
    static get DEVELOPER_ID() {
        return BOT_DEVELOPER_ID;
    }

    static get KATEGORILER() {
        return YETKI_KATEGORILERI;
    }

    static yetkiTuruCoz(girdi) {
        return yetkiTuruCoz(girdi);
    }

    static kategoriBilgisi(yetkiTuru) {
        const kod = yetkiTuruCoz(yetkiTuru) || yetkiTuru;
        return YETKI_KATEGORILERI[kod] || {
            kod: String(yetkiTuru || 'cooldown'),
            ad: String(yetkiTuru || 'Özel Yetki'),
            kisaAd: String(yetkiTuru || 'Özel'),
            emoji: EMOJILER.kalkan,
            aciklama: 'Whitelist muafiyet yetkisi.'
        };
    }

    /**
     * Kullanıcının bot developeri olup olmadığını doğrular
     */
    static isDeveloper(userId) {
        return String(userId) === BOT_DEVELOPER_ID;
    }

    /**
     * Sunucunun whitelist kayıtlarını veritabanından önbelleğe yükler
     */
    static async onbellekYukle(guildId) {
        try {
            const [satirlar] = await db.pool.query(
                'SELECT hedef_id, hedef_tipi, yetki_turu FROM sunucu_whitelist WHERE guild_id = ?',
                [String(guildId)]
            );

            const hedefHaritasi = new Map();
            for (const row of (satirlar || [])) {
                const hId = String(row.hedef_id);
                if (!hedefHaritasi.has(hId)) {
                    hedefHaritasi.set(hId, new Set());
                }
                hedefHaritasi.get(hId).add(row.yetki_turu);
            }

            whitelistOnbellegi.set(String(guildId), hedefHaritasi);
            return hedefHaritasi;
        } catch {
            return new Map();
        }
    }

    /**
     * Kullanıcı veya rolün belirtilen sistem yetkisine/muafiyetine sahip olup olmadığını denetler.
     */
    static async yetkiliMi(guildId, member, istenenYetki = 'cooldown') {
        if (!member) return false;
        const userId = String(member.id || member.user?.id || '');
        if (!userId) return false;

        // 1. Bot Developeri ve Sunucu Sahibi her şeyden koşulsuz muaftır (Full Guard)
        if (this.isDeveloper(userId)) return true;
        if (member.guild && String(member.guild.ownerId) === userId) return true;

        if (!guildId) return false;

        const gId = String(guildId);
        let hedefHaritasi = whitelistOnbellegi.get(gId);
        if (!hedefHaritasi) {
            hedefHaritasi = await this.onbellekYukle(gId);
        }

        const cozulmusYetki = yetkiTuruCoz(istenenYetki) || istenenYetki;

        // 2. Kullanıcı bazlı whitelist kontrolü
        const userYetkileri = hedefHaritasi.get(userId);
        if (yetkiKapsiyorMu(userYetkileri, cozulmusYetki)) return true;

        // 3. Rol bazlı whitelist kontrolü (member.roles.cache, member._roles veya guild.members.cache)
        let etkinMember = member;
        if (!etkinMember.roles?.cache && !Array.isArray(etkinMember._roles) && etkinMember.guild?.members?.cache) {
            etkinMember = etkinMember.guild.members.cache.get(userId) || etkinMember;
        }

        if (etkinMember.roles?.cache) {
            for (const [roleId] of etkinMember.roles.cache) {
                const roleYetkileri = hedefHaritasi.get(String(roleId));
                if (yetkiKapsiyorMu(roleYetkileri, cozulmusYetki)) return true;
            }
        } else if (Array.isArray(etkinMember._roles)) {
            for (const roleId of etkinMember._roles) {
                const roleYetkileri = hedefHaritasi.get(String(roleId));
                if (yetkiKapsiyorMu(roleYetkileri, cozulmusYetki)) return true;
            }
        }

        return false;
    }

    /**
     * Kullanıcının sahip olduğu tüm aktif muafiyet bayraklarını tek seferde döndürür (Sohbet & AutoMod hızı için)
     */
    static async uyeMuafiyetleriniGetir(guildId, member) {
        const hepsiAcik = {
            full: true,
            antinuke: true,
            automod: true,
            reklam_link: true,
            spam_flood: true,
            kufur: true,
            cooldown: true,
            moderasyon: true
        };
        const hepsiKapali = {
            full: false,
            antinuke: false,
            automod: false,
            reklam_link: false,
            spam_flood: false,
            kufur: false,
            cooldown: false,
            moderasyon: false
        };

        if (!member) return hepsiKapali;
        const userId = String(member.id || member.user?.id || '');
        if (!userId) return hepsiKapali;

        if (this.isDeveloper(userId)) return hepsiAcik;
        if (member.guild && String(member.guild.ownerId) === userId) return hepsiAcik;
        if (!guildId) return hepsiKapali;

        const gId = String(guildId);
        let hedefHaritasi = whitelistOnbellegi.get(gId);
        if (!hedefHaritasi) {
            hedefHaritasi = await this.onbellekYukle(gId);
        }

        const toplanan = new Set();
        const ekleSet = (setObj) => {
            if (!setObj) return;
            for (const y of setObj) {
                toplanan.add(y);
                const alt = KAPSAMA_HARITASI[y];
                if (alt) {
                    for (const a of alt) toplanan.add(a);
                }
            }
        };

        ekleSet(hedefHaritasi.get(userId));

        let etkinMember = member;
        if (!etkinMember.roles?.cache && !Array.isArray(etkinMember._roles) && etkinMember.guild?.members?.cache) {
            etkinMember = etkinMember.guild.members.cache.get(userId) || etkinMember;
        }

        if (etkinMember.roles?.cache) {
            for (const [roleId] of etkinMember.roles.cache) {
                ekleSet(hedefHaritasi.get(String(roleId)));
            }
        } else if (Array.isArray(etkinMember._roles)) {
            for (const roleId of etkinMember._roles) {
                ekleSet(hedefHaritasi.get(String(roleId)));
            }
        }

        if (toplanan.has('full')) return hepsiAcik;

        return {
            full: false,
            antinuke: toplanan.has('antinuke') || toplanan.has('guvenlik'),
            automod: toplanan.has('automod') || toplanan.has('guvenlik'),
            reklam_link: toplanan.has('reklam_link') || toplanan.has('automod') || toplanan.has('guvenlik'),
            spam_flood: toplanan.has('spam_flood') || toplanan.has('automod') || toplanan.has('guvenlik'),
            kufur: toplanan.has('kufur') || toplanan.has('automod') || toplanan.has('guvenlik'),
            cooldown: toplanan.has('cooldown'),
            moderasyon: toplanan.has('moderasyon')
        };
    }

    /**
     * Kullanıcının komut bekleme (cooldown) süresinden muaf olup olmadığını denetler
     */
    static async cooldownMuafMi(guildId, member) {
        return this.yetkiliMi(guildId, member, 'cooldown');
    }

    /**
     * Kullanıcının Anti-Nuke, AutoMod ve Filtre güvenlik kalkanlarından muaf olup olmadığını denetler
     */
    static async guvenlikMuafMi(guildId, member, altSistem = 'guvenlik') {
        if (!member) return false;
        const userId = String(member.id || member.user?.id || '');
        if (this.isDeveloper(userId)) return true;
        if (member.guild && String(member.guild.ownerId) === userId) return true;
        return this.yetkiliMi(guildId, member, altSistem);
    }

    /**
     * Whitelist'e yeni bir kullanıcı veya rol kaydeder
     */
    static async whitelistEkle(guildId, hedefId, hedefTipi = 'user', yetkiTuru = 'cooldown', ekleyenId) {
        const gId = String(guildId);
        const hId = String(hedefId);
        const tur = yetkiTuruCoz(yetkiTuru) || 'cooldown';
        const tip = hedefTipi === 'role' ? 'role' : 'user';

        await db.pool.execute(
            `INSERT INTO sunucu_whitelist (guild_id, hedef_id, hedef_tipi, yetki_turu, ekleyen_id, eklenme_tarihi)
             VALUES (?, ?, ?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE ekleyen_id = VALUES(ekleyen_id), eklenme_tarihi = NOW()`,
            [gId, hId, tip, tur, ekleyenId]
        );

        await this.onbellekYukle(gId);
        return true;
    }

    /**
     * Whitelist kaydını siler
     */
    static async whitelistSil(guildId, hedefId, yetkiTuru = null) {
        const gId = String(guildId);
        const hId = String(hedefId);

        let query = 'DELETE FROM sunucu_whitelist WHERE guild_id = ? AND hedef_id = ?';
        const params = [gId, hId];

        const cozulmusTur = yetkiTuru ? yetkiTuruCoz(yetkiTuru) : null;
        if (cozulmusTur) {
            query += ' AND yetki_turu = ?';
            params.push(cozulmusTur);
        }

        const [sonuc] = await db.pool.execute(query, params);
        await this.onbellekYukle(gId);
        return (sonuc.affectedRows || 0) > 0;
    }

    /**
     * Sunucuya ait tüm whitelist kayıtlarını listeler
     */
    static async whitelistListele(guildId) {
        const [satirlar] = await db.pool.query(
            `SELECT id, hedef_id, hedef_tipi, yetki_turu, ekleyen_id, eklenme_tarihi
             FROM sunucu_whitelist
             WHERE guild_id = ?
             ORDER BY FIELD(yetki_turu, 'full', 'guvenlik', 'antinuke', 'automod', 'moderasyon', 'reklam_link', 'spam_flood', 'kufur', 'cooldown'), eklenme_tarihi DESC`,
            [String(guildId)]
        );

        return satirlar || [];
    }
}

module.exports = WhitelistMotoru;
