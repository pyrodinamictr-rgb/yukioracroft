const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');

const BILDIRIM_TURLERI = {
    ses: { sutunlar: ['ses_bildirim'], etiket: 'Ses' },
    mesaj_silme: { sutunlar: ['mesaj_silme_bildirim'], etiket: 'Silinen Mesaj Etiketi' },
    mesaj_duzenleme: { sutunlar: ['mesaj_duzenleme_bildirim'], etiket: 'Düzenlenen Mesaj Etiketi' },
    etiket: {
        sutunlar: ['mesaj_silme_bildirim', 'mesaj_duzenleme_bildirim'],
        etiket: 'Mesaj Etiketleri'
    }
};

function bildirimTurunuGetir(tur) {
    const ayar = BILDIRIM_TURLERI[tur];
    if (!ayar) throw new Error(`Geçersiz DM bildirim türü: ${tur}`);
    return ayar;
}

function customIdCoz(customId) {
    const eslesme = /^(kapat|ac)_(ses|mesaj_silme|mesaj_duzenleme|etiket)_bildirim$/.exec(customId || '');
    if (!eslesme) return null;
    return { tur: eslesme[2], aktif: eslesme[1] === 'ac' };
}

async function tercihGuncelle(userId, tur, aktif) {
    const { sutunlar } = bildirimTurunuGetir(tur);
    const kolonlar = sutunlar.join(', ');
    const yerTutucular = sutunlar.map(() => '?').join(', ');
    const guncellemeler = sutunlar.map(sutun => `${sutun} = VALUES(${sutun})`).join(', ');
    const deger = aktif ? 1 : 0;
    await db.pool.execute(
        `INSERT INTO kullanici_asistan (user_id, ${kolonlar}) VALUES (?, ${yerTutucular})
         ON DUPLICATE KEY UPDATE ${guncellemeler}`,
        [userId, ...sutunlar.map(() => deger)]
    );
}

async function tercihAktifMi(userId, tur) {
    const { sutunlar } = bildirimTurunuGetir(tur);
    const [satirlar] = await db.pool.execute(
        `SELECT ${sutunlar.join(', ')} FROM kullanici_asistan WHERE user_id = ? LIMIT 1`,
        [userId]
    );
    if (satirlar.length === 0) return true;
    return sutunlar.every(sutun => satirlar[0][sutun] === true || Number(satirlar[0][sutun]) === 1);
}

function butonSatiriOlustur(tur, aktif) {
    bildirimTurunuGetir(tur);
    const buton = aktif
        ? new ButtonBuilder()
            .setCustomId(`kapat_${tur}_bildirim`)
            .setLabel('Bildirimleri Kapat')
            .setEmoji(btnEmoji(EMOJILER.ret))
            .setStyle(ButtonStyle.Danger)
        : new ButtonBuilder()
            .setCustomId(`ac_${tur}_bildirim`)
            .setLabel('Bildirimleri Aç')
            .setEmoji(btnEmoji(EMOJILER.alarm))
            .setStyle(ButtonStyle.Success);
    return new ActionRowBuilder().addComponents(buton);
}

module.exports = {
    BILDIRIM_TURLERI,
    customIdCoz,
    tercihGuncelle,
    tercihAktifMi,
    butonSatiriOlustur
};
