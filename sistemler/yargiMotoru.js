const yanitSozlesmesi = require('./interactionGuvenligi.js');
const { randomUUID } = require('crypto');
const fs = require('node:fs');
const path = require('node:path');
const { AttachmentBuilder, AuditLogEvent, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('./veritabani.js');
const { auditDegisikligiVarMi, auditKaydiBul, logGonder } = require('./logMotoru.js');
const { EMOJILER } = require('./emojiler.js');
const WhitelistMotoru = require('./whitelistMotoru.js');
const { modulYetkisiVar, yoneticiMi } = require('./yonetimYetkisi.js');

const BANNED_GIF_YOLU = path.resolve(__dirname, '../assets/banned.gif');
const DMBANNED_GIF_YOLU = path.resolve(__dirname, '../assets/dmbanned.gif');
let cachedBanGifUrl = null;

const { COLORS, getEmoji } = require('./tasarim/designSystem.js');

const ISLEM_TANIMLARI = Object.freeze({
    uyari: Object.freeze({ etiket: 'Uyarı', get emoji() { return getEmoji('moderation.warn'); }, renk: COLORS.WARNING, logTuru: 'mute' }),
    timeout: Object.freeze({ etiket: 'Timeout', get emoji() { return getEmoji('moderation.timeout'); }, renk: COLORS.WARNING, logTuru: 'mute' }),
    kick: Object.freeze({ etiket: 'Kick', get emoji() { return getEmoji('moderation.kick'); }, renk: COLORS.WARNING, logTuru: 'kick' }),
    ban: Object.freeze({ etiket: 'Ban', get emoji() { return getEmoji('moderation.ban'); }, renk: COLORS.CRITICAL, logTuru: 'ban' }),
    unban: Object.freeze({ etiket: 'Yasak Kaldırma (Unban)', get emoji() { return getEmoji('moderation.unban'); }, renk: COLORS.SUCCESS, logTuru: 'ban' })
});

const ISLEM_YETKILERI = Object.freeze({
    uyari: PermissionFlagsBits.ModerateMembers,
    timeout: PermissionFlagsBits.ModerateMembers,
    kick: PermissionFlagsBits.KickMembers,
    ban: PermissionFlagsBits.BanMembers,
    unban: PermissionFlagsBits.BanMembers
});
const MAKS_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000;

function sureyiMsCevir(sure) {
    const eslesme = String(sure || '').trim().toLowerCase().match(/^(\d+)(s|m|h|d)$/);
    if (!eslesme) return null;
    const miktar = Number(eslesme[1]);
    const birimler = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };
    const sureMs = miktar * birimler[eslesme[2]];
    return Number.isSafeInteger(sureMs) && sureMs > 0 && sureMs <= MAKS_TIMEOUT_MS ? sureMs : null;
}

function kanitUrliniNormalizeEt(kanitUrl) {
    if (!kanitUrl) return null;
    try {
        const url = new URL(String(kanitUrl));
        return ['https:', 'http:'].includes(url.protocol) ? url.toString().slice(0, 2048) : null;
    } catch {
        return null;
    }
}

function gorselKanitiMi(kanitUrl) {
    if (!kanitUrl) return false;
    try {
        return /\.(?:png|jpe?g|gif|webp)$/i.test(new URL(kanitUrl).pathname);
    } catch {
        return false;
    }
}

function sicilKaydiOlustur(islemTuru, sebep, yetkiliId) {
    const tanim = ISLEM_TANIMLARI[islemTuru];
    if (!tanim) throw new TypeError('Geçersiz sicil işlem türü.');
    if (!yetkiliId) throw new TypeError('Sicil kaydı için yetkili kimliği eksik.');
    return {
        tarih: new Date().toISOString(),
        'işlem_türü': tanim.etiket,
        sebep: String(sebep || 'Sebep belirtilmedi.').slice(0, 1000),
        yetkili_id: String(yetkiliId)
    };
}

async function siciliAyarlarIcineEkle(connection, guildId, kullaniciId, kayit) {
    return db.ayarlariConnectionIleGuncelle(connection, guildId, guncel => {
        guncel.sicil ??= {};
        const kullaniciSicili = db.sicilKaydiniNormalizeEt(guncel.sicil[kullaniciId]);
        kullaniciSicili.gecmis.push(kayit);
        guncel.sicil[kullaniciId] = kullaniciSicili;
        return guncel;
    });
}

async function sicileKaydet({ guildId, kullaniciId, islemTuru, sebep, yetkiliId }) {
    if (!guildId || !kullaniciId || !yetkiliId) {
        throw new TypeError('Sicil kaydı için zorunlu kimlikler eksik.');
    }
    const kayit = sicilKaydiOlustur(islemTuru, sebep, yetkiliId);
    const ayarlar = await db.ayarlariGuncelle(guildId, guncel => {
        guncel.sicil ??= {};
        const kullaniciSicili = db.sicilKaydiniNormalizeEt(guncel.sicil[kullaniciId]);
        kullaniciSicili.gecmis.push(kayit);
        guncel.sicil[kullaniciId] = kullaniciSicili;
        return guncel;
    });
    return { ayarlar, kayit };
}

async function yerelYargiIslemiBaslat({
    guildId,
    kullaniciId,
    islemTuru,
    sebep,
    yetkiliId,
    sureMetni = null,
    kanitUrl = null,
    gizli = false
}) {
    if (!ISLEM_TANIMLARI[islemTuru]) throw new TypeError('Geçersiz yerel yargı işlem türü.');
    const id = randomUUID();
    await db.pool.execute(
        `INSERT INTO yargi_islemleri
            (id, guild_id, user_id, islem_turu, sebep, yetkili_id, sure_metni, kanit_url, gizli)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            String(guildId),
            String(kullaniciId),
            islemTuru,
            String(sebep || 'Sebep belirtilmedi.').slice(0, 1000),
            String(yetkiliId),
            sureMetni ? String(sureMetni).slice(0, 100) : null,
            kanitUrliniNormalizeEt(kanitUrl),
            gizli === true
        ]
    );
    return id;
}

async function yerelYargiIsleminiUygulandiIsaretle(islemId) {
    await db.pool.execute(
        `UPDATE yargi_islemleri
         SET durum = 'uygulandi', hata = NULL
         WHERE id = ? AND durum IN ('bekliyor', 'uygulandi')`,
        [islemId]
    );
}

async function yerelYargiIsleminiBasarisizIsaretle(islemId, error) {
    await db.pool.execute(
        `UPDATE yargi_islemleri
         SET durum = 'basarisiz', hata = ?
         WHERE id = ? AND durum = 'bekliyor'`,
        [String(error?.message || error || 'Discord işlemi uygulanamadı.').slice(0, 2000), islemId]
    );
}

async function yerelYargiIsleminiBul({ guildId, kullaniciId, islemTuru }) {
    const [satirlar] = await db.pool.execute(
        `SELECT * FROM yargi_islemleri
         WHERE guild_id = ? AND user_id = ? AND islem_turu = ?
           AND durum <> 'basarisiz'
           AND olusturulma_tarihi >= CURRENT_TIMESTAMP(3) - INTERVAL 90 SECOND
         ORDER BY olusturulma_tarihi DESC
         LIMIT 1`,
        [String(guildId), String(kullaniciId), islemTuru]
    );
    return satirlar[0] || null;
}

async function yerelYargiIsleminiTamamla(islemId) {
    return db.withTransaction(async connection => {
        const [satirlar] = await connection.execute(
            'SELECT * FROM yargi_islemleri WHERE id = ? FOR UPDATE',
            [islemId]
        );
        const islem = satirlar[0];
        if (!islem) throw new Error('Yerel yargı işlem kaydı bulunamadı.');
        if (islem.durum === 'basarisiz') throw new Error('Başarısız Discord işlemi sicile yazılamaz.');
        if (islem.durum === 'tamamlandi') return { islem, ilkTamamlama: false };

        const kayit = sicilKaydiOlustur(islem.islem_turu, islem.sebep, islem.yetkili_id);
        await siciliAyarlarIcineEkle(connection, islem.guild_id, islem.user_id, kayit);
        await connection.execute(
            "UPDATE yargi_islemleri SET durum = 'tamamlandi', hata = NULL WHERE id = ?",
            [islemId]
        );
        return { islem: { ...islem, durum: 'tamamlandi' }, kayit, ilkTamamlama: true };
    });
}

async function cezaLoguGonder({
    guild,
    ayarlar,
    hedefKullanici,
    islemTuru,
    sebep,
    yetkiliId,
    sureMetni = null,
    kanitUrl = null,
    harici = false
}) {
    const tanim = ISLEM_TANIMLARI[islemTuru];
    if (!tanim || !guild || !hedefKullanici) return false;
    const embed = new EmbedBuilder()
        .setColor(tanim.renk)
        .setTitle(`${tanim.emoji} ${harici ? 'Harici Moderasyon İşlemi' : 'Moderasyon Sicil Kaydı'} • ${tanim.etiket}`)
        .setDescription(`${getEmoji('ui.user')} **Hedef:** <@${hedefKullanici.id}> (\`${hedefKullanici.tag || hedefKullanici.username || hedefKullanici.id}\`)`)
        .addFields(
            { name: `${tanim.emoji} İşlem`, value: tanim.etiket, inline: true },
            { name: `${getEmoji('registration.staff')} Yetkili`, value: yetkiliId ? `<@${yetkiliId}>` : 'Otomatik Sistem', inline: true },
            { name: `${getEmoji('ui.logs')} Sebep`, value: String(sebep || 'Sebep belirtilmedi.').slice(0, 1024), inline: false }
        )
        .setFooter({ text: 'Yukiora Moderasyon Sicili' })
        .setTimestamp();
    if (sureMetni) embed.addFields({ name: `${getEmoji('ui.clock')} Süre`, value: String(sureMetni).slice(0, 1024), inline: true });
    const guvenliKanitUrl = kanitUrliniNormalizeEt(kanitUrl);
    if (guvenliKanitUrl) {
        embed.addFields({ name: 'Kanıt', value: `[Ekli kanıtı aç](${guvenliKanitUrl})`, inline: false });
        if (gorselKanitiMi(guvenliKanitUrl)) embed.setImage(guvenliKanitUrl);
    }
    const avatar = hedefKullanici.displayAvatarURL?.({ extension: 'png', size: 256 });
    if (avatar) embed.setThumbnail(avatar);
    return logGonder(guild, ayarlar, 'moderasyon', tanim.logTuru, {
        embeds: [embed],
        allowedMentions: { parse: [] }
    });
}

async function kamusalDuyuruGonder({ guild, ayarlar, hedefKullanici, islemTuru, sebep, sureMetni = null }) {
    const tanim = ISLEM_TANIMLARI[islemTuru];
    if (!tanim || !guild || !hedefKullanici) return false;
    const embed = new EmbedBuilder()
        .setColor(tanim.renk)
        .setTitle(`${tanim.emoji} Bir üyeye adalet dağıtıldı!`)
        .setDescription('Sunucu düzenini korumak amacıyla bir moderasyon işlemi uygulandı.')
        .addFields(
            { name: 'Hedef', value: `<@${hedefKullanici.id}>`, inline: true },
            { name: 'İşlem', value: tanim.etiket, inline: true },
            { name: 'Sebep', value: String(sebep || 'Sebep belirtilmedi.').slice(0, 1024), inline: false }
        )
        .setTimestamp();
    if (sureMetni) embed.addFields({ name: 'Süre', value: String(sureMetni).slice(0, 1024), inline: true });
    const avatar = hedefKullanici.displayAvatarURL?.({ extension: 'png', size: 256 });
    if (avatar) embed.setThumbnail(avatar);
    return logGonder(guild, ayarlar, 'moderasyon', 'kamusal_duyuru', {
        embeds: [embed],
        allowedMentions: { parse: [] }
    });
}

async function yerelYargiLogunuGonder({ islemId, guild, hedefKullanici }) {
    const sahiplenilen = await db.withTransaction(async connection => {
        const [satirlar] = await connection.execute(
            'SELECT * FROM yargi_islemleri WHERE id = ? FOR UPDATE',
            [islemId]
        );
        const islem = satirlar[0];
        if (!islem || islem.durum !== 'tamamlandi' || islem.log_durumu === 'gonderildi') return null;
        if (islem.log_durumu === 'gonderiliyor'
            && Date.now() - new Date(islem.guncellenme_tarihi).getTime() < 120_000) return null;
        await connection.execute(
            "UPDATE yargi_islemleri SET log_durumu = 'gonderiliyor' WHERE id = ?",
            [islemId]
        );
        return islem;
    });
    if (!sahiplenilen) return false;

    try {
        const ayarlar = await db.veriyiGetir(sahiplenilen.guild_id);
        const logGonderildi = await cezaLoguGonder({
            guild,
            ayarlar,
            hedefKullanici,
            islemTuru: sahiplenilen.islem_turu,
            sebep: sahiplenilen.sebep,
            yetkiliId: sahiplenilen.yetkili_id,
            sureMetni: sahiplenilen.sure_metni,
            kanitUrl: sahiplenilen.kanit_url
        });
        const logTuru = ISLEM_TANIMLARI[sahiplenilen.islem_turu]?.logTuru;
        if (ayarlar.log_kanallari?.moderasyon?.[logTuru] && !logGonderildi) {
            console.warn(`[UYARI - yargiMotoru log teslimi] ${sahiplenilen.guild_id} sunucusunda ${logTuru} log kanalına erişilemedi.`);
        }
        if (!Boolean(sahiplenilen.gizli)) {
            const duyuruGonderildi = await kamusalDuyuruGonder({
                guild,
                ayarlar,
                hedefKullanici,
                islemTuru: sahiplenilen.islem_turu,
                sebep: sahiplenilen.sebep,
                sureMetni: sahiplenilen.sure_metni
            });
            if (ayarlar.log_kanallari?.moderasyon?.kamusal_duyuru && !duyuruGonderildi) {
                console.warn(`[UYARI - yargiMotoru kamusal duyuru] ${sahiplenilen.guild_id} sunucusunda kamusal duyuru kanalına erişilemedi.`);
            }
        }
        const yeniLogDurumu = logGonderildi ? 'gonderildi' : 'iletilemedi';
        await db.pool.execute(
            "UPDATE yargi_islemleri SET log_durumu = ?, hata = NULL WHERE id = ?",
            [yeniLogDurumu, islemId]
        );
        try {
            const { cezalarKanalinaLogDusun } = require('./cezaLogYardimcisi.js');
            await cezalarKanalinaLogDusun({
                guild,
                hedefId: hedefKullanici.id,
                hedefTag: hedefKullanici.tag || hedefKullanici.username,
                yetkiliId: sahiplenilen.yetkili_id,
                islemTuru: sahiplenilen.islem_turu,
                sebep: sahiplenilen.sebep
            });
        } catch {}
        return true;
    } catch (error) {
        console.error(`[HATA - yargiMotoru log teslimi:${islemId}]`, error);
        await db.pool.execute(
            "UPDATE yargi_islemleri SET log_durumu = 'iletilemedi', hata = ? WHERE id = ?",
            [String(error?.message || error).slice(0, 2000), islemId]
        ).catch(dbHatasi => console.error('[HATA - yargı log durumu güncellenemedi]', dbHatasi));
        return false;
    }
}

async function cezaUygula({
    hedefKullanici,
    yetkili,
    tur,
    sebep,
    kanitUrl = null,
    sure = null,
    guild,
    gizli = false,
    islemId = null
}) {
    if (!guild?.id || !hedefKullanici?.id || !yetkili?.id || !ISLEM_TANIMLARI[tur]) {
        throw new TypeError('Ceza işlemi için zorunlu bilgiler eksik veya geçersiz.');
    }

    if (islemId) {
        await yerelYargiIsleminiUygulandiIsaretle(islemId);
        const tamamlama = await yerelYargiIsleminiTamamla(islemId);
        const bildirimGonderildi = await yerelYargiLogunuGonder({
            islemId,
            guild,
            hedefKullanici
        });
        return { kayit: tamamlama.kayit || null, bildirimGonderildi };
    }

    const sonuc = await sicileKaydet({
        guildId: guild.id,
        kullaniciId: hedefKullanici.id,
        islemTuru: tur,
        sebep,
        yetkiliId: yetkili.id
    });
    const logGonderildi = await cezaLoguGonder({
        guild,
        ayarlar: sonuc.ayarlar,
        hedefKullanici,
        islemTuru: tur,
        sebep,
        yetkiliId: yetkili.id,
        sureMetni: sure,
        kanitUrl
    });
    const logTuru = ISLEM_TANIMLARI[tur].logTuru;
    if (sonuc.ayarlar.log_kanallari?.moderasyon?.[logTuru] && !logGonderildi) {
        console.warn(`[UYARI - cezaUygula] ${guild.id} sunucusunda ${logTuru} log kanalına erişilemedi.`);
    }

    let duyuruGonderildi = false;
    if (!gizli) {
        duyuruGonderildi = await kamusalDuyuruGonder({
            guild,
            ayarlar: sonuc.ayarlar,
            hedefKullanici,
            islemTuru: tur,
            sebep,
            sureMetni: sure
        });
        if (sonuc.ayarlar.log_kanallari?.moderasyon?.kamusal_duyuru && !duyuruGonderildi) {
            console.warn(`[UYARI - cezaUygula] ${guild.id} sunucusunda kamusal duyuru kanalına erişilemedi.`);
        }
    }

    try {
        const { cezalarKanalinaLogDusun } = require('./cezaLogYardimcisi.js');
        await cezalarKanalinaLogDusun({
            guild,
            hedefId: hedefKullanici.id,
            hedefTag: hedefKullanici.tag || hedefKullanici.username,
            yetkiliId: yetkili.id,
            yetkiliTag: yetkili.tag || yetkili.username,
            islemTuru: tur,
            sebep
        });
    } catch {}

    return { kayit: sonuc.kayit, logGonderildi, duyuruGonderildi };
}

async function modulerKomutuCalistir(interaction, tur) {
    await yanitSozlesmesi.ackDogrula(interaction);
    const tanim = ISLEM_TANIMLARI[tur];
    const gerekliYetki = ISLEM_YETKILERI[tur];
    if (!tanim || !gerekliYetki) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Geçersiz moderasyon işlemi.` });
    }

    let hedefKullanici = interaction.options.getUser('kullanici');
    if (!hedefKullanici) {
        const adayHavuzu = [
            interaction.options.getString?.('kullanici'),
            ...(interaction.args || [])
        ].filter(Boolean);
        for (const arg of adayHavuzu) {
            const adayId = String(arg || '').replace(/[<@!>]/g, '').trim();
            if (/^\d{17,20}$/.test(adayId)) {
                hedefKullanici = await interaction.client.users.fetch(adayId).catch(() => null)
                    || { id: adayId, tag: adayId, username: adayId, bot: false };
                if (hedefKullanici) break;
            }
        }
    }
    if (!hedefKullanici) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Lütfen işlem yapılacak kullanıcıyı etiketleyin veya ID'sini girin! Örnek: \`.${tur} @kullanıcı [sebep]\``
        });
    }
    const sebep = (interaction.options.getString('sebep') || 'Belirtilmedi').trim();
    const kanit = interaction.options.getAttachment('kanit');
    const gizli = interaction.options.getBoolean('gizli') === true;
    const sureMetni = tur === 'timeout' ? (interaction.options.getString('sure') || '10m').trim() : null;
    const mesajSilmeSuresi = tur === 'ban' ? (interaction.options.getInteger('mesajlari_sil') ?? 0) : 0;

    const isDev = WhitelistMotoru.isDeveloper(interaction.user.id);
    const modWl = await WhitelistMotoru.yetkiliMi(interaction.guild.id, interaction.member, 'moderasyon').catch(() => false);
    const ayarlar = await db.veriyiGetir(interaction.guild.id).catch(() => null);
    const rbacYetkili = modulYetkisiVar(interaction, ayarlar, 'moderasyon') || yoneticiMi(interaction);

    const yetkiMotoru = require('./yetkiMotoru.js');
    const ozelKomutYetkili = Boolean(
        interaction.ozelYetkili ||
        yetkiMotoru.yetkiVarMi(interaction.user.id, tur) ||
        yetkiMotoru.yetkiVarMi(interaction.user.id, 'komut:' + tur) ||
        yetkiMotoru.yetkiVarMi(interaction.user.id, 'moderasyon')
    );

    if (!isDev && !modWl && !rbacYetkili && !ozelKomutYetkili && !interaction.memberPermissions?.has(gerekliYetki)) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu işlem için gerekli Discord yetkisine veya Moderasyon Whitelist yetkisine sahip değilsiniz.` });
    }
    if (hedefKullanici.id === '1210571711255412787') {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.kalkan} Bot Geliştiricisine moderasyon işlemi uygulanamaz.` });
    }
    if (hedefKullanici.id === interaction.user.id) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Kendinize moderasyon işlemi uygulayamazsınız.` });
    }
    if (hedefKullanici.id === interaction.guild.ownerId) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Sunucu sahibine moderasyon işlemi uygulanamaz.` });
    }
    if (hedefKullanici.bot && tur !== 'unban') {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bot hesapları bu komutlarla cezalandırılamaz.` });
    }

    // Ban ve Unban Durum Kontrolleri
    if (tur === 'ban') {
        const mevcutBan = await interaction.guild.bans.fetch(hedefKullanici.id).catch(() => null);
        if (mevcutBan) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari} <@${hedefKullanici.id}> (\`${hedefKullanici.tag || hedefKullanici.id}\`) kullanıcısı zaten bu sunucudan yasaklanmış durumda.`
            });
        }
    }

    if (tur === 'unban') {
        const mevcutBan = await interaction.guild.bans.fetch(hedefKullanici.id).catch(() => null);
        if (!mevcutBan) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari} <@${hedefKullanici.id}> (\`${hedefKullanici.tag || hedefKullanici.id}\`) kullanıcısı bu sunucuda yasaklı (banlı) değil.`
            });
        }
    }

    const hedefUye = interaction.options.getMember('kullanici')
        || await interaction.guild.members.fetch(hedefKullanici.id).catch(error => {
            if (error?.code !== 10007 && tur !== 'ban' && tur !== 'unban') {
                console.warn('[UYARI - yargiMotoru hedef üye getirilemedi]', error.message);
            }
            return null;
        });
    if ((tur === 'kick' || tur === 'timeout') && !hedefUye) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu işlem için kullanıcının sunucuda bulunması gerekiyor.` });
    }

    const yetkiliUye = interaction.member?.roles?.highest
        ? interaction.member
        : await interaction.guild.members.fetch(interaction.user.id).catch(error => {
            console.warn('[UYARI - yargiMotoru yetkili üye getirilemedi]', error.message);
            return null;
        });

    if (hedefUye && tur !== 'unban') {
        const HiyerarsiKalkani = require('./guvenlik/HiyerarsiKalkani.js');
        const hiyerarsiSonuc = await HiyerarsiKalkani.yetkiVeHiyerarsiKontrol({
            guild: interaction.guild,
            executor: yetkiliUye || interaction.user.id,
            target: hedefUye,
            action: tur
        });
        if (!hiyerarsiSonuc.izin) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} **Hiyerarşi & Üst Yönetim Koruması:** ${hiyerarsiSonuc.sebep}`
            });
        }
    }

    const timeoutMs = tur === 'timeout' ? sureyiMsCevir(sureMetni) : null;
    if (tur === 'timeout' && !timeoutMs) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Süre \`10m\`, \`2h\` veya \`1d\` biçiminde ve en fazla 28 gün olmalıdır.` });
    }
    if (tur === 'timeout' && hedefUye.moderatable !== true) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Botun rolü bu kullanıcıya timeout uygulamak için yeterli değil.` });
    }
    if (tur === 'kick' && hedefUye.kickable !== true) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Botun rolü bu kullanıcıyı sunucudan atmak için yeterli değil.` });
    }
    if (tur === 'ban' && hedefUye && hedefUye.bannable !== true) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Botun rolü bu kullanıcıyı yasaklamak için yeterli değil.` });
    }

    // Kullanıcı isteği: Moderasyon işlemlerinde DM bildirimi tamamen iptal edildi.

    let islemId = null;
    try {
        islemId = await yerelYargiIslemiBaslat({
            guildId: interaction.guild.id,
            kullaniciId: hedefKullanici.id,
            islemTuru: tur,
            sebep,
            yetkiliId: interaction.user.id,
            sureMetni,
            kanitUrl: kanit?.url || null,
            gizli
        });
    } catch (dbInitErr) {
        console.warn('[UYARI - yerelYargiIslemiBaslat]', dbInitErr.message);
    }
    const discordSebebi = `${interaction.user.tag} (${interaction.user.id}): ${sebep}`.slice(0, 512);
    let discordUygulandi = tur === 'uyari';

    try {
        if (tur === 'timeout') await hedefUye.timeout(timeoutMs, discordSebebi);
        if (tur === 'kick') await hedefUye.kick(discordSebebi);
        if (tur === 'ban') {
            await interaction.guild.members.ban(hedefKullanici.id, {
                deleteMessageSeconds: mesajSilmeSuresi,
                reason: discordSebebi
            });
        }
        if (tur === 'unban') {
            await interaction.guild.bans.remove(hedefKullanici.id, discordSebebi);
        }
        discordUygulandi = true;
    } catch (error) {
        console.error(`[HATA - yargiMotoru:${tur}]`, error);
        await interaction.client.hataRaporla?.(error, {
            guildId: interaction.guild.id,
            userId: hedefKullanici.id,
            komutEvent: `komut:${tur}`
        }).catch(raporHatasi => console.error('[HATA - yargı hata raporu]', raporHatasi));
        if (!discordUygulandi) {
            if (islemId) {
                await yerelYargiIsleminiBasarisizIsaretle(islemId, error)
                    .catch(dbHatasi => console.error('[HATA - yargı işlemi başarısız işaretlenemedi]', dbHatasi));
            }
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Moderasyon işlemi Discord üzerinde uygulanamadı: \`${error.message}\`` });
        }
    }

    // Sicil ve log işlemlerini hata korumalı çalıştır (kanal yanıtını asla engellemesin)
    try {
        await cezaUygula({
            hedefKullanici,
            yetkili: interaction.user,
            tur,
            sebep,
            kanitUrl: kanit?.url || null,
            sure: sureMetni,
            guild: interaction.guild,
            gizli,
            islemId
        });
        await db.pool.query(
            'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
            [interaction.guild.id, hedefKullanici.id, tur, interaction.user.id, sebep]
        ).catch(() => {});
    } catch (logErr) {
        console.warn(`[UYARI - yargiMotoru sicil/log:${tur}]`, logErr.message);
    }

    let ekKademeMesaji = '';
    if (tur === 'uyari' && hedefUye && hedefUye.timeout) {
        try {
            const [uyariRows] = await db.pool.execute(
                "SELECT COUNT(*) as uyariSayisi FROM yargi_islemleri WHERE guild_id = ? AND user_id = ? AND islem_turu = 'uyari' AND durum = 'uygulandi'",
                [interaction.guild.id, hedefKullanici.id]
            );
            const toplamUyari = uyariRows[0]?.uyariSayisi || 1;

            if (toplamUyari >= 5) {
                await hedefUye.timeout(60 * 60 * 1000, `Yukiora Otomatik Kademe: 5. Uyarıya ulaşıldı (${interaction.user.tag})`);
                ekKademeMesaji = `\n${EMOJILER.siren} **OTOMATİK KADEME (Dyno Standardı):** Kullanıcı **5.** uyarısına ulaştığı için **1 saat** boyunca susturuldu!`;
            } else if (toplamUyari >= 3) {
                await hedefUye.timeout(10 * 60 * 1000, `Yukiora Otomatik Kademe: 3. Uyarıya ulaşıldı (${interaction.user.tag})`);
                ekKademeMesaji = `\n${EMOJILER.uyari} **OTOMATİK KADEME (Dyno Standardı):** Kullanıcı **3.** uyarısına ulaştığı için **10 dakika** boyunca susturuldu!`;
            }
        } catch (kademeHata) {
            console.warn('[Yargı] Otomatik uyarı kademesi uygulanamadı:', kademeHata.message);
        }
    }

    if (tur === 'unban') {
        const unbanEmbed = new EmbedBuilder()
            .setColor(COLORS.SUCCESS)
            .setTitle(`${getEmoji('moderation.unban')} Kullanıcının Yasağı Kaldırıldı`)
            .addFields(
                { name: `${getEmoji('ui.user')} Üye`, value: `<@${hedefKullanici.id}> (\`${hedefKullanici.tag || hedefKullanici.id}\`)`, inline: true },
                { name: `${getEmoji('registration.staff')} Yetkili`, value: `<@${interaction.user.id}>`, inline: true },
                { name: `${getEmoji('ui.logs')} Sebep`, value: `\`${sebep}\``, inline: false }
            )
            .setFooter({ text: 'Yukiora Moderasyon' })
            .setTimestamp();

        const unbanPayload = { embeds: [unbanEmbed] };

        if (interaction.channel && typeof interaction.channel.send === 'function') {
            await interaction.channel.send(unbanPayload).catch(() => null);
        } else {
            await yanitSozlesmesi.yanitiDuzenle(interaction, unbanPayload).catch(() => null);
        }
        return unbanPayload;
    }

    if (tur === 'ban') {
        const banBilgi = {
            content: `${getEmoji('moderation.ban')} <@${hedefKullanici.id}> (\`${hedefKullanici.id}\`) kullanıcısı yasaklandı ve ceza log kanalına işlendi.`,
            flags: 64
        };

        // Sohbet kanalına genel duyuru gönderilmez
        if (interaction.replied || interaction.deferred) {
            await yanitSozlesmesi.yanitiDuzenle(interaction, banBilgi).catch(() => null);
        } else if (typeof interaction.reply === 'function') {
            await interaction.reply(banBilgi).catch(() => null);
        }

        return banBilgi;
    }

    if (tur === 'kick') {
        const kickEmbed = new EmbedBuilder()
            .setColor(COLORS.WARNING)
            .setTitle(`${getEmoji('moderation.kick')} Kullanıcı Sunucudan Atıldı (Kick)`)
            .addFields(
                { name: `${getEmoji('ui.user')} Üye`, value: `<@${hedefKullanici.id}> (\`${hedefKullanici.tag || hedefKullanici.username}\`)`, inline: true },
                { name: `${getEmoji('registration.staff')} Yetkili`, value: `<@${interaction.user.id}>`, inline: true },
                { name: `${getEmoji('ui.logs')} Sebep`, value: `\`${sebep}\``, inline: false }
            )
            .setFooter({ text: 'Yukiora Moderasyon' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [kickEmbed] });
    }

    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${tanim.emoji} **${hedefKullanici.tag || hedefKullanici.username}** için **${tanim.etiket}** işlemi uygulandı ve sicile kaydedildi.${ekKademeMesaji}`
    });
}

async function yerelYargiIsleminiAuditIleDogrula({ guild, hedefKullanici, islemTuru }) {
    const islem = await yerelYargiIsleminiBul({ guildId: guild.id, kullaniciId: hedefKullanici.id, islemTuru });
    if (!islem) return false;
    if (islem.durum === 'bekliyor') await yerelYargiIsleminiUygulandiIsaretle(islem.id);
    await yerelYargiIsleminiTamamla(islem.id);
    await yerelYargiLogunuGonder({ islemId: islem.id, guild, hedefKullanici });
    return true;
}

async function bekleyenYargiIslemleriniKurtar(client, limit = 50) {
    const guvenliLimit = Math.max(1, Math.min(100, Number(limit) || 50));
    const [satirlar] = await db.pool.query(
        `SELECT * FROM yargi_islemleri
         WHERE durum IN ('bekliyor', 'uygulandi', 'tamamlandi')
           AND log_durumu NOT IN ('gonderildi', 'iletilemedi')
         ORDER BY guncellenme_tarihi ASC
         LIMIT ${guvenliLimit}`
    );
    let tamamlanan = 0;
    for (const islem of satirlar) {
        const guild = client.guilds.cache.get(islem.guild_id);
        if (!guild) continue;
        const hedefKullanici = client.users.cache.get(islem.user_id)
            || await client.users.fetch(islem.user_id).catch(error => {
                console.warn('[UYARI - yargiMotoru kurtarma kullanıcısı getirilemedi]', error.message);
                return null;
            });
        if (!hedefKullanici) continue;
        try {
            if (islem.durum === 'bekliyor') {
                if (islem.islem_turu !== 'uyari') {
                    const auditTuru = {
                        timeout: AuditLogEvent.MemberUpdate,
                        kick: AuditLogEvent.MemberKick,
                        ban: AuditLogEvent.MemberBanAdd
                    }[islem.islem_turu];
                    const olusturulma = new Date(islem.olusturulma_tarihi).getTime();
                    const audit = auditTuru && await auditKaydiBul(
                        guild,
                        auditTuru,
                        kayit => kayit.target?.id === islem.user_id
                            && kayit.executor?.id === client.user.id
                            && (islem.islem_turu !== 'timeout'
                                || auditDegisikligiVarMi(kayit, 'communication_disabled_until'))
                            && kayit.createdTimestamp >= olusturulma - 5_000,
                        {
                            gecikmeMs: 0,
                            zamanAraligiMs: Math.min(24 * 60 * 60 * 1000, Math.max(30_000, Date.now() - olusturulma + 30_000)),
                            limit: 25
                        }
                    );
                    if (!audit) continue;
                }
                await yerelYargiIsleminiUygulandiIsaretle(islem.id);
            }
            await yerelYargiIsleminiTamamla(islem.id);
            await yerelYargiLogunuGonder({ islemId: islem.id, guild, hedefKullanici });
            tamamlanan++;
        } catch (error) {
            await client.hataRaporla?.(error, {
                guildId: islem.guild_id,
                userId: islem.user_id,
                komutEvent: `yargi-kurtarma:${islem.id}`
            });
        }
    }
    return tamamlanan;
}

module.exports = {
    ISLEM_TANIMLARI,
    ISLEM_YETKILERI,
    sureyiMsCevir,
    sicileKaydet,
    cezaLoguGonder,
    kamusalDuyuruGonder,
    cezaUygula,
    modulerKomutuCalistir,
    yerelYargiIslemiBaslat,
    yerelYargiIsleminiUygulandiIsaretle,
    yerelYargiIsleminiBasarisizIsaretle,
    yerelYargiIsleminiBul,
    yerelYargiIsleminiTamamla,
    yerelYargiLogunuGonder,
    yerelYargiIsleminiAuditIleDogrula,
    bekleyenYargiIslemleriniKurtar
};
