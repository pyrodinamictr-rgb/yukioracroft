'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');

const VARSAYILAN_YONETIM_ROL = '1538109913757384734'; // Yönetim Ekibi
const VARSAYILAN_YETKILI_ROL = '1541475180830916648'; // Yetkili Ekibi
const VARSAYILAN_STAFF_ROL = '1529227615590678568';   // Staff Rolü
const VARSAYILAN_LOG_KANAL = '1564183694019661914';   // Yetkili Log Kanalı

/**
 * Mevcut tarihin ISO Hafta Kodunu üretir (Örn: '2026-W45')
 */
function haftaKoduGetir(d = new Date()) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Kullanıcının yetkili kadrosunda olup olmadığını denetler
 */
function yetkiliMi(member, ayarlar = null) {
    if (!member || member.user?.bot) return false;
    if (member.guild?.ownerId === member.id) return true;
    if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
    if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return true;
    if (member.permissions?.has(PermissionFlagsBits.ManageMessages)) return true;
    if (member.permissions?.has(PermissionFlagsBits.ModerateMembers)) return true;

    const roller = member.roles?.cache;
    if (!roller) return false;

    if (roller.has(VARSAYILAN_YONETIM_ROL)) return true;
    if (roller.has(VARSAYILAN_YETKILI_ROL)) return true;
    if (roller.has(VARSAYILAN_STAFF_ROL)) return true;

    const ozelRoller = ayarlar?.yetkili_kota?.roller || ayarlar?.yetkili_rolleri || [];
    if (Array.isArray(ozelRoller) && ozelRoller.some(rId => roller.has(rId))) {
        return true;
    }

    return false;
}

/**
 * İlerleme barı oluşturur (Örn: [██████░░░░] %60)
 */
function ilerlemeBari(mevcut, hedef, uzunluk = 10) {
    const oran = Math.min(1, Math.max(0, mevcut / (hedef || 1)));
    const dolu = Math.round(oran * uzunluk);
    const bos = uzunluk - dolu;
    const yuzde = Math.round(oran * 100);
    return `\`[${'█'.repeat(dolu)}${'░'.repeat(bos)}]\` **%${yuzde}**`;
}

/**
 * Süreyi "X sa Y dk" formatına dönüştürür
 */
function formatSure(saniye) {
    const saat = Math.floor(saniye / 3600);
    const dakika = Math.floor((saniye % 3600) / 60);
    if (saat === 0) return `${dakika} dk`;
    return `${saat} sa ${dakika} dk`;
}

/**
 * Yetkili mesaj attığında haftalık mesaj kotasına +1 ekler
 */
async function yetkiliMesajEkle(guildId, userId) {
    const hafta = haftaKoduGetir();
    try {
        await db.pool.execute(
            `INSERT INTO yetkili_haftalik_kota (guild_id, user_id, hafta_kodu, mesaj_sayisi)
             VALUES (?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE
                 mesaj_sayisi = mesaj_sayisi + 1`,
            [guildId, userId, hafta]
        );
    } catch (err) {
        // sessiz devam
    }
}

/**
 * Yetkili seste kaldığında haftalık ses süresine ekler
 */
async function yetkiliSesEkle(guildId, userId, saniye = 60) {
    if (!saniye || saniye <= 0) return;
    const hafta = haftaKoduGetir();
    try {
        await db.pool.execute(
            `INSERT INTO yetkili_haftalik_kota (guild_id, user_id, hafta_kodu, ses_suresi)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                 ses_suresi = ses_suresi + VALUES(ses_suresi)`,
            [guildId, userId, hafta, Math.round(saniye)]
        );
    } catch (err) {
        // sessiz devam
    }
}

/**
 * Yetkili bilet çözüp kapattığında haftalık ticket sayısını +1 artırır
 */
async function yetkiliTicketEkle(guildId, userId) {
    const hafta = haftaKoduGetir();
    try {
        await db.pool.execute(
            `INSERT INTO yetkili_haftalik_kota (guild_id, user_id, hafta_kodu, cozulen_ticket)
             VALUES (?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE
                 cozulen_ticket = cozulen_ticket + 1`,
            [guildId, userId, hafta]
        );
    } catch (err) {
        // sessiz devam
    }
}

/**
 * Yetkiliye memnuniyet anketi puanı ekler
 */
async function yetkiliPuanEkle(guildId, userId, puan = 5) {
    const hafta = haftaKoduGetir();
    const gecerliPuan = Math.min(5, Math.max(1, Number(puan) || 5));
    try {
        await db.pool.execute(
            `INSERT INTO yetkili_haftalik_kota (guild_id, user_id, hafta_kodu, puan_toplam, puan_adet)
             VALUES (?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE
                 puan_toplam = puan_toplam + VALUES(puan_toplam),
                 puan_adet = puan_adet + 1`,
            [guildId, userId, hafta, gecerliPuan]
        );
    } catch (err) {
        // sessiz devam
    }
}

/**
 * Kullanıcının haftalık kota ve performans durumunu hesaplar
 */
async function kullaniciKotaDurumu(guildId, userId, ayarlar = null, hedefHafta = null) {
    const hafta = hedefHafta || haftaKoduGetir();
    const kotaAyari = ayarlar?.yetkili_kota || {};

    const hedefMesaj = Math.max(1, Number(kotaAyari.mesajHedef) || 250);        // Varsayılan: 250 mesaj
    const hedefSesSaniye = Math.max(60, Number(kotaAyari.sesHedefSaniye) || (8 * 3600)); // Varsayılan: 8 saat (28800 sn)
    const hedefTicket = Math.max(0, Number(kotaAyari.ticketHedef) || 2);       // Varsayılan: 2 bilet

    let row = { mesaj_sayisi: 0, ses_suresi: 0, cozulen_ticket: 0, puan_toplam: 0, puan_adet: 0 };
    try {
        const [rows] = await db.pool.execute(
            'SELECT mesaj_sayisi, ses_suresi, cozulen_ticket, puan_toplam, puan_adet FROM yetkili_haftalik_kota WHERE guild_id = ? AND user_id = ? AND hafta_kodu = ? LIMIT 1',
            [guildId, userId, hafta]
        );
        if (rows && rows.length > 0) row = rows[0];
    } catch {}

    const mesajSayisi = Number(row.mesaj_sayisi) || 0;
    const sesSuresi = Number(row.ses_suresi) || 0;
    const cozulenTicket = Number(row.cozulen_ticket) || 0;
    const puanToplam = Number(row.puan_toplam) || 0;
    const puanAdet = Number(row.puan_adet) || 0;
    const ortalamaPuan = puanAdet > 0 ? (puanToplam / puanAdet).toFixed(1) : '5.0';

    const mesajTamam = mesajSayisi >= hedefMesaj;
    const sesTamam = sesSuresi >= hedefSesSaniye;
    const ticketTamam = cozulenTicket >= hedefTicket;
    const kotaDoldu = mesajTamam && sesTamam && (hedefTicket === 0 || ticketTamam);

    const mesajOran = Math.min(100, Math.round((mesajSayisi / hedefMesaj) * 100));
    const sesOran = Math.min(100, Math.round((sesSuresi / hedefSesSaniye) * 100));
    const ticketOran = hedefTicket > 0 ? Math.min(100, Math.round((cozulenTicket / hedefTicket) * 100)) : 100;
    const genelOran = Math.round((mesajOran + sesOran + ticketOran) / (hedefTicket > 0 ? 3 : 2));

    return {
        hafta,
        mesajSayisi,
        hedefMesaj,
        mesajTamam,
        mesajOran,
        sesSuresi,
        hedefSesSaniye,
        sesTamam,
        sesOran,
        cozulenTicket,
        hedefTicket,
        ticketTamam,
        ticketOran,
        ortalamaPuan,
        puanAdet,
        kotaDoldu,
        genelOran
    };
}

/**
 * Sunucunun haftalık yetkili performans sıralamasını getirir
 */
async function sunucuHaftalikPerformans(guildId, hedefHafta = null) {
    const hafta = hedefHafta || haftaKoduGetir();
    try {
        const [rows] = await db.pool.execute(
            `SELECT user_id, mesaj_sayisi, ses_suresi, cozulen_ticket, puan_toplam, puan_adet
             FROM yetkili_haftalik_kota
             WHERE guild_id = ? AND hafta_kodu = ?
             ORDER BY (mesaj_sayisi * 1.5 + (ses_suresi / 60) * 1.0 + cozulen_ticket * 50) DESC
             LIMIT 30`,
            [guildId, hafta]
        );
        return rows || [];
    } catch {
        return [];
    }
}

/**
 * Kullanıcı için şık bir haftalık kota kartı embedi üretir
 */
async function kotaKartiEmbediOlustur(member, durum) {
    const user = member.user;
    const avatarUrl = user.displayAvatarURL({ dynamic: true, size: 256 });

    const embed = new EmbedBuilder()
        .setColor(durum.kotaDoldu ? 0x2ECC71 : (durum.genelOran >= 50 ? 0xF1C40F : 0xED4245))
        .setAuthor({
            name: `${user.tag} • Haftalık Yetkili Karnesi`,
            iconURL: avatarUrl
        })
        .setTitle(`${EMOJILER.parilti || '✨'} Yetkili Kota Durumu: Hafta ${durum.hafta}`)
        .setDescription([
            `**Yetkili:** <@${user.id}> (\`${user.displayName}\`)`,
            `**Genel Kota Tamamlama:** ${ilerlemeBari(durum.genelOran, 100)}`,
            `**Durum:** ${durum.kotaDoldu ? '🟢 **Kotayı Tamamladı (Başarılı)**' : '🔴 **Kota Henüz Tamamlanmadı**'}\n`,
            `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
            `${EMOJILER.mesaj || '💬'} **Sohbet Mesajı Kotası:**`,
            `> • Mevcut / Hedef: **${durum.mesajSayisi}** / **${durum.hedefMesaj}** Mesaj`,
            `> • İlerleme: ${ilerlemeBari(durum.mesajSayisi, durum.hedefMesaj)} ${durum.mesajTamam ? '✅' : '⏳'}\n`,
            `${EMOJILER.ses || '🎙️'} **Sesli Kanal Kotası:**`,
            `> • Mevcut / Hedef: **${formatSure(durum.sesSuresi)}** / **${formatSure(durum.hedefSesSaniye)}**`,
            `> • İlerleme: ${ilerlemeBari(durum.sesSuresi, durum.hedefSesSaniye)} ${durum.sesTamam ? '✅' : '⏳'}\n`,
            `${EMOJILER.bilet || '🎫'} **Çözülen Bilet (Ticket) Kotası:**`,
            `> • Mevcut / Hedef: **${durum.cozulenTicket}** / **${durum.hedefTicket}** Bilet`,
            `> • İlerleme: ${ilerlemeBari(durum.cozulenTicket, durum.hedefTicket)} ${durum.ticketTamam ? '✅' : '⏳'}\n`,
            `${EMOJILER.yildiz || '⭐'} **Destek Memnuniyet Puanı:** \`${durum.ortalamaPuan} / 5.0\` (${durum.puanAdet} değerlendirme)`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech • Yetkili Kota & Performans Masası' })
        .setTimestamp();

    return embed;
}

/**
 * Yönetim ekibi için haftalık genel performans liderlik tablosu üretir
 */
async function liderlikTablosuEmbediOlustur(guild, siralamalar, durumHafta) {
    const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`${EMOJILER.kupa_altin || '🏆'} Yetkili Performans Liderlik Tablosu (${durumHafta})`)
        .setDescription(`Sunucudaki yetkililerin haftalık mesaj, ses ve bilet performansı aşağıda sıralanmıştır:\n━━━━━━━━━━━━━━━━━━━━━━━━━━`)
        .setFooter({ text: 'Yukiora Tech • Yetkili Yönetim Masası' })
        .setTimestamp();

    if (!siralamalar || siralamalar.length === 0) {
        embed.setDescription('Bu hafta henüz kayıtlı bir yetkili aktivitesi bulunmuyor.');
        return embed;
    }

    const satirlar = [];
    for (let i = 0; i < siralamalar.length; i++) {
        const r = siralamalar[i];
        const madalya = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `\`#${i + 1}\``));
        const sesMetni = formatSure(Number(r.ses_suresi) || 0);
        satirlar.push(
            `${madalya} <@${r.user_id}>\n` +
            `> ${EMOJILER.mesaj || '💬'} **${r.mesaj_sayisi ?? 0}** mesaj • ${EMOJILER.ses || '🎙️'} **${sesMetni}** • ${EMOJILER.bilet || '🎫'} **${r.cozulen_ticket ?? 0}** bilet • ${EMOJILER.yildiz || '⭐'} **${r.puan_adet > 0 ? (Number(r.puan_toplam) / Number(r.puan_adet)).toFixed(1) : '5.0'}**`
        );
    }

    embed.setDescription(satirlar.join('\n\n'));
    return embed;
}

module.exports = {
    haftaKoduGetir,
    yetkiliMi,
    formatSure,
    ilerlemeBari,
    yetkiliMesajEkle,
    yetkiliSesEkle,
    yetkiliTicketEkle,
    yetkiliPuanEkle,
    kullaniciKotaDurumu,
    sunucuHaftalikPerformans,
    kotaKartiEmbediOlustur,
    liderlikTablosuEmbediOlustur,
    VARSAYILAN_YONETIM_ROL,
    VARSAYILAN_YETKILI_ROL,
    VARSAYILAN_STAFF_ROL,
    VARSAYILAN_LOG_KANAL
};
