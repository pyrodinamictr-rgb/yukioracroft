const { EMOJILER } = require('./emojiler.js');
const derinFiltre = require('./ayar_motorlari/derinFiltreMotoru.js');

const KORUMA_TANIMLARI = Object.freeze({
    spam: Object.freeze({ etiket: 'Spam', emoji: EMOJILER.mavi_ates }),
    flood: Object.freeze({ etiket: 'Flood', emoji: EMOJILER.ates }),
    kufur: Object.freeze({ etiket: 'Küfür & Saldırgan İçerik', emoji: EMOJILER.ret }),
    reklam: Object.freeze({ etiket: 'Reklam & Davet', emoji: EMOJILER.duyuru }),
    caps_lock: Object.freeze({ etiket: 'Caps-Lock', emoji: EMOJILER.bagirma })
});

const SPAM_PENCERESI_MS = 5_000;
const SPAM_MESAJ_LIMITI = 8;
const FLOOD_PENCERESI_MS = 10_000;
const FLOOD_TEKRAR_LIMITI = 5;
const UYARI_COOLDOWN_MS = 4_000;

// GIF gönderimine izin verilen özel sunucu rolleri
const GIF_IZINLI_ROLLER = new Set([
    // Özel / VIP / Booster / Ekip Rolleri
    '1538552252824944654',
    '1538550079885942934',
    '1524716894077321226',
    '1526663938886992056',

    // Eklenen Yetkili, Yönetim, Editör, Guild ve Seviye Rolleri
    '1541475180830916648', // ⸝⸝ 🪻 ꒰ Yetkili ヽ ekibi ｡
    '1538109913757384734', // ⸝⸝ 🌿 ꒰ Yönetim ヽ ekibi
    '1541699436261019649', // ✰ᯓDaimyo ⌞20⌝ ｡
    '1541699721742131261', // ✰ᯓKaze ⌞25⌝ ｡
    '1541700019206357054', // ✰ᯓKenshi ⌞30⌝ ｡
    '1541700497361342514', // ✰ᯓKage ⌞50⌝ ｡
    '1541700661085995139', // ✰ᯓHikari ⌞60⌝ ｡
    '1536723496196116543', // ༄ 編集│Yuki Editör ｡
    '1542253489156259991', // ୨୧ 組合│Yukiora Guild ｡
    '1528141965022072863', // ☾ コハ │ Kohai ｡
    '1528141472648663152', // ⚔ カイ | Kaizen ｡
    '1528141965613465660', // ✧ ソラ│ Sora ｡
    '1528141303009906868', // ☯ ゼン | Zen ｡
    '1544053373014249512', // ❦将軍 │Shōgun ｡
    '1528141965537837197', // ⚘ ネコ│ Choso ｡
    '1544052548527456297', // ✵旗本│Hatamoto
    '1528129630068936704', // ❖ ハヤ│Hayate ｡
    '1528126757583065098'  // 𖦹 ⋆˚꒰Ronin
]);

// Mudae ve oyun botu komut kalıpları ($wa, $ha, $wg, $hg, $wx, $hx, $tu, $dk, $m, $im, owo vb.)
const OYUN_BOTU_KOMUT_REGEX = /^(?:[\$!?.][a-z0-9_-]{1,24}(?:\s+.*)?|m![a-z0-9_-]{1,24}(?:\s+.*)?|owo(?:\s+.*)?|(?:wa|ha|wg|hg|wx|hx|tu|dk|mk|mm|im|ima|wh|wb))$/iu;

// GIF bağlantısı doğrulayıcı (Tenor, Klipy, Giphy, Discord CDN GIF, Imgur, Pinimg veya .gif uzantılı medya)
const GIF_DOMAIN_REGEX = /^https?:\/\/(?:[\w-]+\.)?(?:tenor\.com|klipy\.com|klipy\.co|klipy\.gg|giphy\.com|gfycat\.com|imgur\.com|pinimg\.com|discordapp\.com|discordapp\.net|discord\.com)\/\S+$/i;

function gifMesajiMi(message) {
    const icerik = String(message?.content || '').trim();
    if (icerik) {
        // Doğrudan GIF platformu linkleri (Tenor, Klipy, Giphy, Gfycat)
        if (/^https?:\/\/(?:[\w-]+\.)?(?:tenor\.com|klipy\.com|klipy\.co|klipy\.gg|giphy\.com|gfycat\.com)\/\S+$/i.test(icerik)) {
            return true;
        }
        // Discord CDN, Imgur, Pinimg veya herhangi bir siteden doğrudan .gif / .gifv / /gifs/ içeren medya linki
        if (GIF_DOMAIN_REGEX.test(icerik) && (
            /\.(?:gifv?|webp)(?:\?\S*)?$/i.test(icerik) ||
            /\/gifs?\//i.test(icerik) ||
            /-gif-/i.test(icerik) ||
            /animated=true/i.test(icerik)
        )) {
            return true;
        }
        if (/^https?:\/\/\S+\.gifv?(?:\?\S*)?$/i.test(icerik)) {
            return true;
        }
    }
    if (message?.attachments?.size > 0) {
        return Array.from(message.attachments.values()).every(att =>
            /\.gifv?$/i.test(att.name || '') || /image\/gif/i.test(att.contentType || '')
        );
    }
    return false;
}

function gifIzniVarMi(member, ayarlar) {
    if (!member) return false;
    const ekRoller = Array.isArray(ayarlar?.gifIzinliRoller) ? ayarlar.gifIzinliRoller.map(String) : [];

    // 1. member.roles.cache üzerinden kontrol
    if (member.roles?.cache) {
        for (const [roleId] of member.roles.cache) {
            const rId = String(roleId);
            if (GIF_IZINLI_ROLLER.has(rId) || ekRoller.includes(rId)) {
                return true;
            }
        }
    }

    // 2. Partial/önbelleksiz member._roles dizisi üzerinden kontrol
    if (Array.isArray(member._roles)) {
        for (const roleId of member._roles) {
            const rId = String(roleId);
            if (GIF_IZINLI_ROLLER.has(rId) || ekRoller.includes(rId)) {
                return true;
            }
        }
    }

    return false;
}

// Küfür ve kelime filtresinden muaf tutulan özel sunucu rolleri
const KUFUR_IZINLI_ROLLER = new Set([
    '1528141965022072863', // ☾ コハ │ Kohai ｡
    '1528141472648663152', // ⚔ カイ | Kaizen ｡
    '1528141965613465660', // ✧ ソラ│ Sora ｡
    '1528141303009906868', // ☯ ゼン | Zen ｡
    '1544053373014249512', // ❦将軍 │Shōgun ｡
    '1528141965537837197', // ⚘ ネコ│ Choso ｡
    '1544052548527456297', // ✵旗本│Hatamoto
    '1528129630068936704', // ❖ ハヤ│Hayate ｡
    '1528126757583065098', // 𖦹 ⋆˚꒰Ronin
    '1538109913757384734'  // ⸝⸝ 🌿 ꒰ Yönetim ヽ ekibi
]);

function kufurIzniVarMi(member, ayarlar) {
    if (!member) return false;
    const ekRoller = Array.isArray(ayarlar?.kufurIzinliRoller) ? ayarlar.kufurIzinliRoller.map(String) : [];

    if (member.roles?.cache) {
        for (const [roleId] of member.roles.cache) {
            const rId = String(roleId);
            if (KUFUR_IZINLI_ROLLER.has(rId) || ekRoller.includes(rId)) {
                return true;
            }
        }
    }

    if (Array.isArray(member._roles)) {
        for (const roleId of member._roles) {
            const rId = String(roleId);
            if (KUFUR_IZINLI_ROLLER.has(rId) || ekRoller.includes(rId)) {
                return true;
            }
        }
    }

    return false;
}

function korumaAyariGetir(ayarlar, kategori) {
    const ayar = ayarlar?.korumalar?.[kategori];
    return {
        aktif: ayar?.aktif === true,
        muaf: Array.isArray(ayar?.muaf) ? ayar.muaf.map(String) : []
    };
}

function kanalKimlikleriGetir(kanal) {
    return [kanal?.id, kanal?.parentId].filter(Boolean).map(String);
}

function korumaMuafMi(ayarlar, kategori, kanal) {
    const muaflar = new Set(korumaAyariGetir(ayarlar, kategori).muaf);
    return kanalKimlikleriGetir(kanal).some(id => muaflar.has(id));
}

function kayitMuafMi(kayit, ayar) {
    return ayar.muaf.includes(kayit.kanalId) || (kayit.parentId && ayar.muaf.includes(kayit.parentId));
}

function metniNormalizeEt(metin) {
    return String(metin || '')
        .normalize('NFKC')
        .toLocaleLowerCase('tr-TR')
        .replace(/\s+/g, ' ')
        .trim();
}

function regexIcinKacir(metin) {
    return metin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const kufurRegexOnbellegi = new Map();

function kufurRegExpGetir(kural) {
    let re = kufurRegexOnbellegi.get(kural);
    if (!re) {
        if (kural.startsWith('/') && kural.endsWith('/') && kural.length > 2) {
            re = new RegExp(`(?:^|[^\\p{L}\\p{N}_])(?:${kural.slice(1, -1)})(?:$|[^\\p{L}\\p{N}_])`, 'iu');
        } else {
            const kelime = regexIcinKacir(kural.trim());
            re = new RegExp(`(?:^|[^\\p{L}\\p{N}_])${kelime}(?:$|[^\\p{L}\\p{N}_])`, 'iu');
        }
        if (kufurRegexOnbellegi.size > 1000) kufurRegexOnbellegi.clear();
        kufurRegexOnbellegi.set(kural, re);
    }
    return re;
}

function kufurVarMi(metin, yasakliKelimeler = []) {
    // URL ve GIF linklerinin içindeki rastgele harf/sayı dizilerinin küfür sanılmasını engelle
    const urlTemizMetin = String(metin || '').replace(/https?:\/\/\S+/gi, ' ').trim();
    if (!urlTemizMetin) return false;

    const denetim = derinFiltre.mesajiDenetle(urlTemizMetin, {
        kufurKorumasi: true,
        kufurKaraListe: yasakliKelimeler,
        reklamKorumasi: false
    });
    if (denetim.engellendi && denetim.kategori === 'kufur') return true;

    if (!Array.isArray(yasakliKelimeler) || yasakliKelimeler.length === 0) return false;
    const icerik = urlTemizMetin.normalize('NFKC');
    return yasakliKelimeler.some(kural => {
        if (typeof kural !== 'string' || !kural.trim()) return false;
        try {
            return kufurRegExpGetir(kural).test(icerik);
        } catch {
            return false;
        }
    });
}

function reklamVarMi(metin) {
    const denetim = derinFiltre.mesajiDenetle(metin, {
        reklamKorumasi: true,
        kufurKorumasi: false
    });
    if (denetim.engellendi && denetim.kategori === 'reklam') return true;

    const icerik = String(metin || '');
    return /(?:https?:\/\/\S+|www\.\S+|discord(?:app)?\.com\/invite\/\S+|discord\.gg\/\S+|dsc\.gg\/\S+|(?:^|\s)[a-z0-9-]{2,63}\.(?:com|net|org|gg|xyz|io|me|co|tr|tk|ru|de|shop|store|site|online|app|dev|tv|link|club|live|fun|pro|info|biz)(?:\/\S*)?(?=$|\s))/iu
        .test(icerik);
}

function capsLockVarMi(metin) {
    const harfler = String(metin || '').match(/\p{L}/gu) || [];
    if (harfler.length <= 60) return false;
    const buyukHarfler = harfler.filter(harf =>
        harf === harf.toLocaleUpperCase('tr-TR') && harf !== harf.toLocaleLowerCase('tr-TR')
    );
    if (buyukHarfler.length <= 60) return false;
    return buyukHarfler.length / harfler.length >= 0.7;
}

function guvenlikKaydiniGuncelle(message, client, simdi = Date.now()) {
    const anahtar = `${message.guildId}:${message.author.id}`;
    const hafiza = client.mesajHafizasi.get(anahtar) || {
        sonXpZamani: 0,
        sonGorulme: simdi
    };
    hafiza.sonGorulme = simdi;
    hafiza.guvenlikMesajlari = Array.isArray(hafiza.guvenlikMesajlari)
        ? hafiza.guvenlikMesajlari.filter(kayit => simdi - kayit.zaman <= FLOOD_PENCERESI_MS)
        : [];
    hafiza.guvenlikMesajlari.push({
        zaman: simdi,
        kanalId: String(message.channelId),
        parentId: message.channel?.parentId ? String(message.channel.parentId) : null,
        metin: metniNormalizeEt(message.content)
    });
    client.mesajHafizasi.set(anahtar, hafiza);
    return hafiza.guvenlikMesajlari;
}

function hizIhlaliniBul(message, client, ayarlar, simdi = Date.now(), muafiyetler = null) {
    if (muafiyetler?.full || muafiyetler?.automod || muafiyetler?.spam_flood) return null;

    const hamMetin = String(message.content || '').trim();
    // Mudae ($wa, $ha, $wg vb.) ve diğer oyun botu komutlarını spam/flood korumasından muaf tut
    if (OYUN_BOTU_KOMUT_REGEX.test(hamMetin)) return null;

    const spamAyari = korumaAyariGetir(ayarlar, 'spam');
    const floodAyari = korumaAyariGetir(ayarlar, 'flood');
    const spamUygulanir = spamAyari.aktif && !korumaMuafMi(ayarlar, 'spam', message.channel);
    const floodUygulanir = floodAyari.aktif && !korumaMuafMi(ayarlar, 'flood', message.channel);
    if (!spamUygulanir && !floodUygulanir) return null;

    const kayitlar = guvenlikKaydiniGuncelle(message, client, simdi);
    if (floodUygulanir) {
        const guncelMetin = metniNormalizeEt(message.content);
        const tekrarSayisi = guncelMetin
            ? kayitlar.filter(kayit =>
                simdi - kayit.zaman <= FLOOD_PENCERESI_MS
                && !kayitMuafMi(kayit, floodAyari)
                && kayit.metin === guncelMetin
            ).length
            : 0;
        if (tekrarSayisi >= FLOOD_TEKRAR_LIMITI || /(\S)\1{19,}/iu.test(message.content || '')) {
            return 'flood';
        }
    }

    if (spamUygulanir) {
        const mesajSayisi = kayitlar.filter(kayit =>
            simdi - kayit.zaman <= SPAM_PENCERESI_MS && !kayitMuafMi(kayit, spamAyari)
        ).length;
        if (mesajSayisi >= SPAM_MESAJ_LIMITI) return 'spam';
    }
    return null;
}

function icerikIhlaliniBul(message, ayarlar, muafiyetler = null) {
    if (muafiyetler?.full || muafiyetler?.automod) return null;

    if (
        !muafiyetler?.kufur
        && korumaAyariGetir(ayarlar, 'kufur').aktif
        && !korumaMuafMi(ayarlar, 'kufur', message.channel)
        && !kufurIzniVarMi(message.member, ayarlar)
        && kufurVarMi(message.content, ayarlar.yasakliKelimeler)
    ) return 'kufur';

    if (
        !muafiyetler?.reklam_link
        && korumaAyariGetir(ayarlar, 'reklam').aktif
        && !korumaMuafMi(ayarlar, 'reklam', message.channel)
        && !(gifMesajiMi(message) && gifIzniVarMi(message.member, ayarlar))
        && (reklamVarMi(message.content) || gifMesajiMi(message))
    ) return 'reklam';

    if (
        !muafiyetler?.spam_flood
        && korumaAyariGetir(ayarlar, 'caps_lock').aktif
        && !korumaMuafMi(ayarlar, 'caps_lock', message.channel)
        && capsLockVarMi(message.content)
    ) return 'caps_lock';

    return null;
}

async function mesajiIncele(message, client, ayarlar, muafiyetler = null) {
    if (!message?.guild || !message.author || message.author.bot || message.webhookId) return false;

    // Eğer mesaj bir GIF ise ve member önbellekte yoksa, rol kontrolü için member'ı getir
    if (!message.member && gifMesajiMi(message) && message.guild?.members?.fetch) {
        try {
            message.member = await message.guild.members.fetch(message.author.id);
        } catch {}
    }

    const kategori = hizIhlaliniBul(message, client, ayarlar, Date.now(), muafiyetler) || icerikIhlaliniBul(message, ayarlar, muafiyetler);
    if (!kategori) return false;

    await message.delete().catch(() => null);

    // Ard arda uyarı spamlamamak için kullanıcı başına 4 saniye uyarı bekleme süresi
    const simdi = Date.now();
    const anahtar = `${message.guildId}:${message.author.id}`;
    const hafiza = client?.mesajHafizasi?.get(anahtar) || { sonXpZamani: 0, sonGorulme: simdi };
    if (simdi - (hafiza.sonUyariZamani || 0) < UYARI_COOLDOWN_MS) {
        return true;
    }
    hafiza.sonUyariZamani = simdi;
    client?.mesajHafizasi?.set(anahtar, hafiza);

    const tanim = KORUMA_TANIMLARI[kategori];
    const { getEmoji } = require('./tasarim/designSystem.js');
    const katEmojiMap = {
        spam_flood: 'moderation.timeout',
        reklam_link: 'security.blocked',
        kufur: 'security.alert',
        caps_lock: 'moderation.warn',
        gif_engeli: 'security.lock'
    };
    const katIcon = getEmoji(katEmojiMap[kategori] || 'security.scan') || EMOJILER.uyari;
    const uyari = await message.channel.send({
        content: `${katIcon} <@${message.author.id}>, mesajın **${tanim?.etiket || kategori} Koruması** tarafından engellendi.`,
        allowedMentions: { users: [message.author.id] }
    }).catch(() => null);
    if (uyari) {
        setTimeout(() => {
            uyari.delete().catch(error => console.warn('[UYARI - güvenlik uyarısı silinemedi]', error.message));
        }, 2_000).unref();
    }
    return true;
}

module.exports = {
    KORUMA_TANIMLARI,
    GIF_IZINLI_ROLLER,
    gifMesajiMi,
    gifIzniVarMi,
    korumaAyariGetir,
    korumaMuafMi,
    kufurVarMi,
    reklamVarMi,
    capsLockVarMi,
    hizIhlaliniBul,
    icerikIhlaliniBul,
    mesajiIncele
};
