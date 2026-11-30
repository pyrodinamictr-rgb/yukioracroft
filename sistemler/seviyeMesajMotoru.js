const { sablonuIsle, sablonuDogrula, metniKacir } = require('./mesajSablonu');
const VARSAYILAN_SEVIYE_MESAJI = '<a:AnimatedBlueFire:1561682294874316800> Tebrikler {uye}! Seviye **{level}** oldun! <:tealdrippingglowingcrown:1561682548239765586>{oduller}';
const ODUL_BICIMI = Object.freeze({ baslik: '\n\nÖdüller:', madde: '\n• ' });
const SEVIYE_REGISTRY = Object.freeze({
    defaultTemplate: VARSAYILAN_SEVIYE_MESAJI,
    mentionPolicy: { targetUserKey: 'targetUserId' },
    variables: {
        uye: { type: 'mention', description: 'Seviye atlayan üye' },
        isim: { type: 'text', description: 'Üye adı' },
        level: { type: 'number' }, eski_level: { type: 'number' },
        para: { type: 'number' }, rol: { type: 'fragment' }, esya: { type: 'text' },
        oduller: { type: 'fragment', description: 'Teslim edilen ödüller' }, sunucu: { type: 'text' },
        seviye: { alias: 'level', type: 'number' }, yeni_seviye: { alias: 'level', type: 'number' },
        eski_seviye: { alias: 'eski_level', type: 'number' }, uye_ad: { alias: 'isim', type: 'text' },
        odul_rolu: { alias: 'rol', type: 'fragment' }
    }
});
const SEVIYE_MESAJ_DEGISKENLERI = Object.keys(SEVIYE_REGISTRY.variables).map(k => '{' + k + '}');
function seviyeBaglami({ guild, member, user, sonuc }) {
    const roller = [...sonuc.verilenRoller, ...sonuc.zatenVarOlanRoller]
        .filter(r => !sonuc.kaldirilanRoller.some(k => k.id === r.id));
    const benzersizRoller = [...new Map(roller.map(r => [r.id, r])).values()];
    const para = sonuc.verilenPara > 0 ? sonuc.verilenPara.toLocaleString('tr-TR') : '';
    const esyalar = sonuc.verilenEsyalar.map(e => e.isim + (e.miktar > 1 ? ' ×' + e.miktar : ''));
    const satirlar = [para ? para + ' para' : '', ...benzersizRoller.map(r => metniKacir(r.isim || r.id) + ' rolü'),
        ...esyalar.map(e => metniKacir(e) + ' eşyası')].filter(Boolean);

    const isSes = sonuc.tur === 'ses' || Boolean(sonuc.sesLevelAtladi);
    const isChat = sonuc.tur === 'chat' || Boolean(sonuc.chatLevelAtladi);
    const yeniLvl = isSes ? (sonuc.yeniSesLevel || sonuc.yeniLevel) : (isChat ? (sonuc.yeniChatLevel || sonuc.yeniLevel) : sonuc.yeniLevel);
    const eskiLvl = isSes ? (sonuc.eskiSesLevel || sonuc.eskiLevel) : (isChat ? (sonuc.eskiChatLevel || sonuc.eskiLevel) : sonuc.eskiLevel);

    return { targetUserId: user.id, uye: '<@' + user.id + '>', isim: member?.displayName || user.globalName || user.username,
        level: yeniLvl, eski_level: eskiLvl, seviye: yeniLvl, yeni_seviye: yeniLvl, eski_seviye: eskiLvl, sunucu: guild.name, para,
        rol: benzersizRoller.map(r => '<@&' + r.id + '>').join(', '), esya: esyalar.join(', '),
        oduller: satirlar.length ? ODUL_BICIMI.baslik + satirlar.map(s => ODUL_BICIMI.madde + s).join('') : '' };
}
function seviyeMesajiOlustur(template, baglam, { preview = false } = {}) {
    const context = seviyeBaglami(baglam);
    try { return sablonuIsle(template, context, SEVIYE_REGISTRY, { legacy: true, preview }); }
    catch (error) {
        if (preview) throw error;
        // Oversized legacy templates/reward lists use a bounded default without truncating mentions.
        const fallback = sablonuIsle(null, { ...context, oduller: '' }, SEVIYE_REGISTRY, { preview });
        fallback.warnings.push('Mesaj sınırı aşıldı; kısa varsayılan mesaj kullanıldı.');
        return fallback;
    }
}
const seviyeSablonunuDogrula = t => sablonuDogrula(t, SEVIYE_REGISTRY);
module.exports = { VARSAYILAN_SEVIYE_MESAJI, SEVIYE_MESAJ_DEGISKENLERI, SEVIYE_REGISTRY,
    seviyeMesajiOlustur, seviyeSablonunuDogrula };
