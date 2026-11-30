'use strict';

const fs = require('fs');
const path = require('path');
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const db = require('./veritabani.js');

// Sunucu bazlı bellek içi özel komut önbelleği (0ms sorgulama)
const ozelKomutOnbellegi = new Map();

// Kullanıcı bazlı komut bekleme süresi (Cooldown) hafızası
const komutCooldownHaritasi = new Map();

// 5 dakikada bir süresi dolan cooldown kayıtlarını temizle
setInterval(() => {
    const simdi = Date.now();
    for (const [k, bitis] of komutCooldownHaritasi.entries()) {
        if (simdi >= bitis) komutCooldownHaritasi.delete(k);
    }
}, 5 * 60 * 1000).unref();

// Bilgisayardan yüklenen özel komut dosyalarının kalıcı depolama dizini
const MEDYA_KLASORU = path.join(__dirname, '../data/ozel_komutlar');

// Medya klasörünün varlığını garantiye al
if (!fs.existsSync(MEDYA_KLASORU)) {
    try {
        fs.mkdirSync(MEDYA_KLASORU, { recursive: true });
    } catch {}
}

async function onbellekYukle(guildId) {
    const gId = String(guildId);
    try {
        const [rows] = await db.pool.execute(
            'SELECT * FROM ozel_komutlar WHERE guild_id = ? ORDER BY kullanim_sayisi DESC, olusturma_tarihi DESC',
            [gId]
        );
        const liste = rows || [];
        const harita = new Map();
        for (const r of liste) {
            if (r.komut_adi) harita.set(String(r.komut_adi).toLowerCase(), r);
        }
        ozelKomutOnbellegi.set(gId, { liste, harita, zaman: Date.now() });
        return { liste, harita };
    } catch {
        return { liste: [], harita: new Map() };
    }
}

function degiskenleriIsle(metin, message) {
    if (!metin || typeof metin !== 'string') return '';
    const user = message.author;
    const member = message.member;
    const guild = message.guild;
    const channel = message.channel;

    let res = metin
        .replace(/\{user\}/gi, `<@${user.id}>`)
        .replace(/\{user\.mention\}/gi, `<@${user.id}>`)
        .replace(/\{user\.name\}/gi, user.username)
        .replace(/\{user\.tag\}/gi, user.tag || user.username)
        .replace(/\{user\.id\}/gi, user.id)
        .replace(/\{user\.display\}/gi, member?.displayName || user.username)
        .replace(/\{server\}/gi, guild.name)
        .replace(/\{server\.name\}/gi, guild.name)
        .replace(/\{server\.id\}/gi, guild.id)
        .replace(/\{members\}/gi, String(guild.memberCount || 0))
        .replace(/\{server\.members\}/gi, String(guild.memberCount || 0))
        .replace(/\{channel\}/gi, `<#${channel.id}>`)
        .replace(/\{channel\.name\}/gi, channel.name || '');

    // {random:min-max}
    res = res.replace(/\{random:(\d+)-(\d+)\}/gi, (_, min, max) => {
        const nMin = parseInt(min, 10);
        const nMax = parseInt(max, 10);
        return String(Math.floor(Math.random() * (nMax - nMin + 1)) + nMin);
    });

    // {choose:a;b;c}
    res = res.replace(/\{choose:([^}]+)\}/gi, (_, optionsStr) => {
        const opts = optionsStr.split(';').map(o => o.trim()).filter(Boolean);
        if (opts.length === 0) return '';
        return opts[Math.floor(Math.random() * opts.length)];
    });

    return res;
}

/**
 * Bilgisayardan Discord'a yüklenen eki sunucuya indirir ve kalıcı olarak depolar.
 */
async function dosyaIndirVeKaydet(guildId, komutAdi, attachment) {
    if (!attachment || !attachment.url) return null;

    if (!fs.existsSync(MEDYA_KLASORU)) {
        fs.mkdirSync(MEDYA_KLASORU, { recursive: true });
    }

    const MAX_BOYUT = 25 * 1024 * 1024; // 25 MB
    if (attachment.size && attachment.size > MAX_BOYUT) {
        throw new Error('Yüklenen dosya çok büyük! Maksimum dosya boyutu 25 MB olabilir.');
    }

    const rawName = attachment.name || 'dosya.bin';
    const ext = path.extname(rawName).toLowerCase() || '.bin';
    const baseName = path.basename(rawName, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
    const uniqueFileName = `${guildId}_${komutAdi}_${Date.now()}_${baseName}${ext}`;
    const tamYol = path.join(MEDYA_KLASORU, uniqueFileName);

    const response = await fetch(attachment.url);
    if (!response.ok) {
        throw new Error(`Dosya indirilemedi (HTTP ${response.status})`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.promises.writeFile(tamYol, buffer);

    return `dosya:${uniqueFileName}`;
}

/**
 * Eski veya silinen yerel dosyayı diskten temizler.
 */
function yerelDosyayiSil(dosyaBelirteci) {
    if (!dosyaBelirteci || typeof dosyaBelirteci !== 'string') return;
    if (dosyaBelirteci.startsWith('dosya:')) {
        const dosyaAdi = dosyaBelirteci.slice(6);
        const tamYol = path.join(MEDYA_KLASORU, dosyaAdi);
        try {
            if (fs.existsSync(tamYol)) {
                fs.unlinkSync(tamYol);
            }
        } catch (err) {
            console.warn('[OzelKomut] Eski dosya silinemedi:', err.message);
        }
    }
}

async function ozelKomutlariGetir(guildId) {
    const kayit = await onbellekYukle(guildId);
    return kayit.liste;
}

async function ozelKomutKaydet(guildId, komutAdi, yanitTipi, yanitIcerik, aciklama, olusturanId, medyaUrl = null, izinliIdler = null, cooldown = 0, spoiler = 0) {
    const temizAd = komutAdi.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!temizAd) throw new Error('Geçersiz komut adı.');

    // Varsa önceki kaydı kontrol et; eski dosya değiştiyse diski temizle
    try {
        const [rows] = await db.pool.execute(
            'SELECT medya_url FROM ozel_komutlar WHERE guild_id = ? AND komut_adi = ?',
            [guildId, temizAd]
        );
        const eskiMedya = rows?.[0]?.medya_url;
        if (eskiMedya && eskiMedya !== medyaUrl && eskiMedya.startsWith('dosya:')) {
            yerelDosyayiSil(eskiMedya);
        }
    } catch {}

    const safeCooldown = Math.max(0, parseInt(cooldown, 10) || 0);
    const safeIzinliIdler = izinliIdler ? String(izinliIdler).trim() : null;
    const safeSpoiler = (spoiler === true || spoiler === 1 || spoiler === '1') ? 1 : 0;

    await db.pool.execute(`
        INSERT INTO ozel_komutlar (guild_id, komut_adi, yanit_tipi, yanit_icerik, aciklama, olusturan_id, medya_url, izinli_idler, cooldown, spoiler)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            yanit_tipi = VALUES(yanit_tipi),
            yanit_icerik = VALUES(yanit_icerik),
            aciklama = VALUES(aciklama),
            medya_url = VALUES(medya_url),
            izinli_idler = VALUES(izinli_idler),
            cooldown = VALUES(cooldown),
            spoiler = VALUES(spoiler)
    `, [guildId, temizAd, yanitTipi || 'metin', yanitIcerik || '', aciklama || null, olusturanId || null, medyaUrl || null, safeIzinliIdler, safeCooldown, safeSpoiler]);

    await onbellekYukle(guildId);
    return true;
}

async function ozelKomutSil(guildId, komutAdi) {
    const temizAd = komutAdi.toLowerCase().replace(/[^a-z0-9_-]/g, '');

    // Varsa yerel dosyasını temizle
    try {
        const [rows] = await db.pool.execute(
            'SELECT medya_url FROM ozel_komutlar WHERE guild_id = ? AND komut_adi = ?',
            [guildId, temizAd]
        );
        if (rows?.[0]?.medya_url) {
            yerelDosyayiSil(rows[0].medya_url);
        }
    } catch {}

    const [result] = await db.pool.execute(
        'DELETE FROM ozel_komutlar WHERE guild_id = ? AND komut_adi = ?',
        [guildId, temizAd]
    );
    await onbellekYukle(guildId);
    return result.affectedRows > 0;
}

async function komutCalistir(message, komutAdi) {
    if (!message.guild) return false;
    const temizAd = komutAdi.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!temizAd) return false;

    try {
        const gId = String(message.guild.id);
        const suAn = Date.now();
        let kayit = ozelKomutOnbellegi.get(gId);
        if (!kayit || (suAn - (kayit.zaman || 0) > 15000)) {
            kayit = await onbellekYukle(gId);
        }

        let komut = kayit?.harita?.get(temizAd);
        if (!komut) {
            kayit = await onbellekYukle(gId);
            komut = kayit?.harita?.get(temizAd);
        }
        if (!komut) return false;

        // 1. Yetki / İzinli ID Kontrolü
        if (komut.izinli_idler && komut.izinli_idler.trim()) {
            const izinliListe = komut.izinli_idler.split(/[,;\s]+/).map(id => id.trim()).filter(Boolean);
            if (izinliListe.length > 0) {
                const userId = message.author.id;
                const memberRoles = message.member?.roles?.cache ? Array.from(message.member.roles.cache.keys()) : [];
                const isDev = userId === '1210571711255412787';
                const isOwner = message.guild.ownerId === userId;
                const isAllowed = isDev || isOwner || izinliListe.includes(userId) || memberRoles.some(rId => izinliListe.includes(rId));

                if (!isAllowed) {
                    const warnMsg = await message.reply({
                        content: `${EMOJILER.kilit || '🔒'} Bu özel komutu (\`.${komut.komut_adi}\`) kullanma izniniz bulunmuyor!`
                    }).catch(() => null);
                    if (warnMsg?.delete) {
                        setTimeout(() => warnMsg.delete().catch(() => null), 4000).unref();
                    }
                    return true;
                }
            }
        }

        // 2. Cooldown (Bekleme Süresi) Kontrolü
        const cooldownSaniye = parseInt(komut.cooldown, 10) || 0;
        if (cooldownSaniye > 0) {
            const userId = message.author.id;
            const cdKey = `${gId}:${temizAd}:${userId}`;
            const sonBitis = komutCooldownHaritasi.get(cdKey) || 0;
            const simdi = Date.now();

            if (simdi < sonBitis) {
                const kalan = Math.ceil((sonBitis - simdi) / 1000);
                const cdMsg = await message.reply({
                    content: `${EMOJILER.yukleniyor || '⏳'} Lütfen yavaşlayın! \`.${komut.komut_adi}\` komutunu tekrar kullanabilmek için **${kalan} saniye** beklemelisiniz.`
                }).catch(() => null);
                if (cdMsg?.delete) {
                    setTimeout(() => cdMsg.delete().catch(() => null), 4000).unref();
                }
                return true;
            }

            komutCooldownHaritasi.set(cdKey, simdi + (cooldownSaniye * 1000));
        }

        // Kullanım sayısını artır
        komut.kullanim_sayisi = (Number(komut.kullanim_sayisi) || 0) + 1;
        void db.pool.execute(
            'UPDATE ozel_komutlar SET kullanim_sayisi = kullanim_sayisi + 1 WHERE id = ?',
            [komut.id]
        ).catch(() => null);

        const islenmisMetin = degiskenleriIsle(komut.yanit_icerik, message);
        const medya = komut.medya_url;

        // 1. Bilgisayardan Yüklenmiş Yerel Dosya
        if (medya && medya.startsWith('dosya:')) {
            const dosyaAdi = medya.slice(6);
            const tamYol = path.join(MEDYA_KLASORU, dosyaAdi);

            if (fs.existsSync(tamYol)) {
                const parcalar = dosyaAdi.split('_');
                const orijinalAd = parcalar.slice(3).join('_') || 'dosya.bin';
                const isVideo = /\.(mp4|webm|mov|mkv)$/i.test(orijinalAd);
                const isGorsel = /\.(jpe?g|png|gif|webp)$/i.test(orijinalAd);

                if (isVideo) {
                    // Ultra-hızlı video gönderimi (~100-200ms):
                    // Doğrudan streaming URL'si ile gönderildiğinde Discord API anında HTML5 oynatıcısını açar ve sıfır bekleme süresiyle oynatır.
                    const streamUrl = `https://yukiora.xyz/medya/ozel_komutlar/${encodeURIComponent(dosyaAdi)}`;
                    const formattedUrl = Boolean(komut.spoiler) ? `||${streamUrl}||` : streamUrl;
                    const payload = {
                        content: islenmisMetin ? `${islenmisMetin}\n${formattedUrl}` : formattedUrl
                    };
                    await message.channel.send(payload).catch(() => null);
                    return true;
                }

                let fileBuffer = null;
                try {
                    fileBuffer = await fs.promises.readFile(tamYol);
                } catch (readErr) {
                    console.warn('[OzelKomut] Dosya okuma hatası:', readErr.message);
                }

                const gonderilecekDosyaAdi = Boolean(komut.spoiler) ? `SPOILER_${orijinalAd}` : orijinalAd;

                if (komut.yanit_tipi === 'embed') {
                    const { EMOJILER } = require('./emojiler.js');
                    const embed = new EmbedBuilder()
                        .setColor('#8b5cf6')
                        .setTitle(`${EMOJILER.pin} .${komut.komut_adi}`)
                        .setFooter({ text: 'Yukiora Tech' })
                        .setTimestamp();

                    if (islenmisMetin) embed.setDescription(islenmisMetin);
                    if (isGorsel) {
                        embed.setImage(`attachment://${gonderilecekDosyaAdi}`);
                    }

                    const attachment = fileBuffer ? new AttachmentBuilder(fileBuffer, { name: gonderilecekDosyaAdi }) : null;
                    const sendOpts = { embeds: [embed] };
                    if (attachment) sendOpts.files = [attachment];

                    for (let deneme = 1; deneme <= 2; deneme++) {
                        try {
                            await message.channel.send(sendOpts);
                            return true;
                        } catch (err) {
                            if (deneme === 1) {
                                await new Promise(r => setTimeout(r, 150));
                                continue;
                            }
                        }
                    }
                    return true;
                } else {
                    const attachment = fileBuffer ? new AttachmentBuilder(fileBuffer, { name: gonderilecekDosyaAdi }) : null;
                    const payload = {};
                    if (attachment) payload.files = [attachment];
                    if (islenmisMetin) payload.content = islenmisMetin;

                    for (let deneme = 1; deneme <= 2; deneme++) {
                        try {
                            await message.channel.send(payload);
                            return true;
                        } catch (err) {
                            if (deneme === 1) {
                                await new Promise(r => setTimeout(r, 150));
                                continue;
                            }
                            console.warn('[OzelKomut] Dosya gönderilemedi:', err.message);
                        }
                    }
                    return true;
                }
            }
        }

        // 2. Web / GIF / Video Linki (Tenor, Giphy, Imgur, MP4 URL vb.)
        if (medya && (medya.startsWith('http://') || medya.startsWith('https://'))) {
            const isWebVideo = /\.(mp4|webm|mov|mkv)($|\?)/i.test(medya);

            if (isWebVideo) {
                const formattedUrl = Boolean(komut.spoiler) ? `||${medya}||` : medya;
                let finalContent = islenmisMetin ? islenmisMetin.trim() : '';
                if (!finalContent) finalContent = formattedUrl;
                else if (!finalContent.includes(formattedUrl)) finalContent = `${finalContent}\n${formattedUrl}`;
                await message.channel.send({ content: finalContent }).catch(() => null);
                return true;
            }

            if (Boolean(komut.spoiler)) {
                const formattedUrl = `||${medya}||`;
                let finalContent = islenmisMetin ? islenmisMetin.trim() : '';
                if (!finalContent) finalContent = formattedUrl;
                else if (!finalContent.includes(formattedUrl)) finalContent = `${finalContent}\n${formattedUrl}`;
                await message.channel.send({ content: finalContent }).catch(() => null);
                return true;
            }

            if (komut.yanit_tipi === 'embed') {
                const { EMOJILER } = require('./emojiler.js');
                const embed = new EmbedBuilder()
                    .setColor('#8b5cf6')
                    .setTitle(`${EMOJILER.pin} .${komut.komut_adi}`)
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                if (islenmisMetin) embed.setDescription(islenmisMetin);

                const isDirectImage = /\.(jpe?g|png|gif|webp)(\?.*)?$/i.test(medya) || medya.includes('media.tenor.com') || medya.includes('media.giphy.com');
                if (isDirectImage) {
                    embed.setImage(medya);
                    await message.channel.send({ embeds: [embed] }).catch(() => null);
                } else {
                    // Tenor veya web GIF linki ise Discord otomatik önizleme üretmesi için content ile birlikte gönder
                    await message.channel.send({ content: medya, embeds: [embed] }).catch(() => null);
                }
                return true;
            } else {
                let finalContent = islenmisMetin ? islenmisMetin.trim() : '';
                if (!finalContent) {
                    finalContent = medya;
                } else if (!finalContent.includes(medya)) {
                    finalContent = `${finalContent}\n${medya}`;
                }
                await message.channel.send({ content: finalContent }).catch(() => null);
                return true;
            }
        }

        // 3. Standart Metin veya Embed (Dosyasız / Medyasız)
        if (komut.yanit_tipi === 'embed') {
            const { EMOJILER } = require('./emojiler.js');
            const embed = new EmbedBuilder()
                .setColor('#8b5cf6')
                .setTitle(`${EMOJILER.pin} .${komut.komut_adi}`)
                .setDescription(islenmisMetin || '...')
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            await message.channel.send({ embeds: [embed] }).catch(() => null);
        } else {
            await message.channel.send({ content: islenmisMetin || '...' }).catch(() => null);
        }

        return true;
    } catch (err) {
        console.warn('[OzelKomut] Çalıştırma hatası:', err.message);
        return false;
    }
}

module.exports = {
    degiskenleriIsle,
    dosyaIndirVeKaydet,
    yerelDosyayiSil,
    ozelKomutlariGetir,
    ozelKomutKaydet,
    ozelKomutSil,
    komutCalistir
};
