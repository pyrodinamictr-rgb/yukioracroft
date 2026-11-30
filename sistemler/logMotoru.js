const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

const LOG_KATEGORILERI = Object.freeze({
    moderasyon: Object.freeze({
        etiket: 'Moderasyon Logları',
        emoji: EMOJILER.kalkan,
        turler: Object.freeze({
            ban: 'Ban',
            kick: 'Kick',
            mute: 'Mute / Timeout',
            jail: 'Jail / Karantina',
            kamusal_duyuru: 'Halka Açık Duyuru',
            guvenlik: 'Güvenlik & Anti-Nuke',
            koruma: 'Zırhlı Koruma & Raid'
        })
    }),
    uye: Object.freeze({
        etiket: 'Üye Logları',
        emoji: EMOJILER.uyeler,
        turler: Object.freeze({ giris_cikis: 'Giriş / Çıkış', rol_guncelleme: 'Rol Güncelleme', isim_guncelleme: 'İsim / Avatar Güncelleme' })
    }),
    mesaj: Object.freeze({
        etiket: 'Mesaj Logları',
        emoji: EMOJILER.duyuru,
        turler: Object.freeze({ silinen: 'Silinen Mesaj', duzenlenen: 'Düzenlenen Mesaj', toplu_silinen: 'Toplu Silinen Mesaj' })
    }),
    ses: Object.freeze({
        etiket: 'Ses Logları',
        emoji: EMOJILER.kulaklik,
        turler: Object.freeze({ giris_cikis: 'Giriş / Çıkış', tasinma_atilma: 'Taşınma / Atılma', kamera_yayin: 'Kamera / Yayın' })
    }),
    sunucu: Object.freeze({
        etiket: 'Sunucu Logları',
        emoji: EMOJILER.tac_teal,
        turler: Object.freeze({ rol_olustur_sil: 'Rol Olayları', kanal_olustur_sil: 'Kanal Olayları', emoji_olaylari: 'Emoji Olayları' })
    }),
    ekonomi: Object.freeze({
        etiket: 'Ekonomi Logları',
        emoji: EMOJILER.altin,
        turler: Object.freeze({ islemler: 'Ekonomi İşlemleri' })
    })
});

const auditHataRaporZamanlari = new Map();

const ESKI_TUR_YOLLARI = Object.freeze({
    mesaj: ['mesaj', 'silinen'],
    ses: ['ses', 'giris_cikis'],
    moderasyon: ['moderasyon', 'mute'],
    giriscikis: ['uye', 'giris_cikis']
});

function logKanalIdGetir(ayarlar, kategori, tur = null) {
    if (!ayarlar) return null;
    const yol = tur ? [kategori, tur] : ESKI_TUR_YOLLARI[kategori];
    if (!yol) return null;
    let kanalId = ayarlar.log_kanallari?.[yol[0]]?.[yol[1]];
    if (!kanalId && yol[0] === 'moderasyon' && (yol[1] === 'koruma' || yol[1] === 'guvenlik')) {
        kanalId = ayarlar.log_kanallari?.moderasyon?.guvenlik || ayarlar.log_kanallari?.moderasyon?.koruma;
    }
    if (!kanalId && typeof ayarlar.log_kanallari?.[yol[0]] === 'string') {
        kanalId = ayarlar.log_kanallari[yol[0]];
    }
    if (!kanalId && typeof ayarlar.log_kanallari?.[`${yol[0]}_log`] === 'string') {
        kanalId = ayarlar.log_kanallari[`${yol[0]}_log`];
    }
    if (!kanalId && yol[0] === 'moderasyon') {
        if (yol[1] === 'mute') kanalId = '1536295792376287333';
        if (yol[1] === 'warn' || yol[1] === 'uyari') kanalId = '1535537692459409469';
    }
    return typeof kanalId === 'string' && kanalId ? kanalId : null;
}

async function logKanaliniGetir(guild, ayarlar, kategori, tur) {
    const kanalId = logKanalIdGetir(ayarlar, kategori, tur);
    if (!kanalId || !guild) return null;
    const kanal = guild.channels?.cache?.get(kanalId)
        || await guild.channels?.fetch?.(kanalId).catch(error => {
            console.warn('[UYARI - logMotoru kanal getirilemedi]', error.message);
            return null;
        });
    return kanal?.isTextBased() && typeof kanal.send === 'function' ? kanal : null;
}

async function logGonder(guild, ayarlar, kategori, tur, payload) {
    const kanal = await logKanaliniGetir(guild, ayarlar, kategori, tur);
    if (!kanal) return false;
    try {
        await kanal.send(payload);
        return true;
    } catch (error) {
        console.warn(`[LogMotoru] ${kategori}/${tur} kanalına log gönderilemedi:`, error.message);
        return false;
    }
}

function auditLogYetkisiVar(guild) {
    return Boolean(guild?.members?.me?.permissions?.has?.(PermissionFlagsBits.ViewAuditLog));
}

function auditDegisikligiVarMi(kayit, anahtar) {
    return Array.isArray(kayit?.changes) && kayit.changes.some(degisiklik => degisiklik?.key === anahtar);
}

async function auditHatasiniRaporla(guild, error, baglam) {
    if (auditHataRaporZamanlari.size > 500) auditHataRaporZamanlari.clear();
    const anahtar = `${guild?.id || 'bilinmiyor'}:${error.code || error.name || 'audit'}`;
    const sonRapor = auditHataRaporZamanlari.get(anahtar) || 0;
    if (Date.now() - sonRapor < 5 * 60 * 1000) return;
    auditHataRaporZamanlari.set(anahtar, Date.now());
    console.error(`[Audit Log] ${baglam}:`, error);
    await guild?.client?.hataRaporla?.(error, {
        guildId: guild?.id,
        komutEvent: `audit-log:${baglam}`
    });
}

async function auditKaydiBul(guild, type, eslestir = () => true, secenekler = {}) {
    const gecikmeMs = Math.max(0, Number(secenekler.gecikmeMs ?? 650));
    const zamanAraligiMs = Math.max(1_000, Number(secenekler.zamanAraligiMs ?? 10_000));
    if (gecikmeMs) await new Promise(resolve => setTimeout(resolve, gecikmeMs));
    if (!auditLogYetkisiVar(guild)) {
        const error = new Error('Botun Denetim Kaydını Görüntüle (ViewAuditLog) yetkisi bulunmuyor.');
        error.code = 'AUDIT_LOG_YETKISI_YOK';
        await auditHatasiniRaporla(guild, error, String(type));
        return null;
    }
    try {
        const kayitlar = await guild.fetchAuditLogs({ type, limit: secenekler.limit || 6 });
        return kayitlar.entries.find(kayit =>
            Date.now() - kayit.createdTimestamp <= zamanAraligiMs && eslestir(kayit)
        ) || null;
    } catch (error) {
        await auditHatasiniRaporla(guild, error, String(type));
        return null;
    }
}

function bigintDeger(deger) {
    try {
        return BigInt(String(deger ?? 0));
    } catch {
        return 0n;
    }
}

function paraMetni(deger) {
    return bigintDeger(deger).toLocaleString('tr-TR');
}

async function ekonomiLogGonder(guild, kullaniciId, islemTuru, miktar, eskiBakiye, yeniBakiye) {
    if (!guild?.id || !kullaniciId) return false;

    try {
        const ayarlar = await db.veriyiGetir(guild.id);
        const kanalId = logKanalIdGetir(ayarlar, 'ekonomi', 'islemler');
        if (!kanalId) return false;

        const kanal = guild.channels?.cache?.get(kanalId) || await guild.channels.fetch(kanalId);
        if (!kanal?.isTextBased() || typeof kanal.send !== 'function') return false;

        const eski = bigintDeger(eskiBakiye);
        const yeni = bigintDeger(yeniBakiye);
        const fark = yeni - eski;
        const gelirMi = fark >= 0n;
        const mutlakDegisim = fark === 0n
            ? (bigintDeger(miktar) < 0n ? -bigintDeger(miktar) : bigintDeger(miktar))
            : (fark < 0n ? -fark : fark);
        const embed = new EmbedBuilder()
            .setColor(gelirMi ? '#2ecc71' : '#e74c3c')
            .setTitle(gelirMi ? `${EMOJILER.aktif} Ekonomi İşlem Dekontu` : `${EMOJILER.kapali} Ekonomi İşlem Dekontu`)
            .addFields(
                { name: 'İşlem', value: String(islemTuru || 'Bilinmeyen işlem').slice(0, 1024), inline: false },
                { name: 'Kim tarafından', value: `<@${kullaniciId}>\n\`${kullaniciId}\``, inline: true },
                { name: 'Değişim', value: `${gelirMi ? '+' : '-'} ${EMOJILER.altin} ${mutlakDegisim.toLocaleString('tr-TR')}`, inline: true },
                { name: 'Sonuç', value: `${EMOJILER.altin} ${paraMetni(eski)} → ${EMOJILER.altin} ${paraMetni(yeni)}`, inline: false }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        await kanal.send({ embeds: [embed], allowedMentions: { parse: [] } });
        return true;
    } catch (error) {
        console.error('[Ekonomi Log] Denetim kaydı gönderilemedi:', error);
        return false;
    }
}

module.exports = {
    LOG_KATEGORILERI,
    logKanalIdGetir,
    logKanaliniGetir,
    logGonder,
    auditLogYetkisiVar,
    auditDegisikligiVarMi,
    auditKaydiBul,
    ekonomiLogGonder
};
