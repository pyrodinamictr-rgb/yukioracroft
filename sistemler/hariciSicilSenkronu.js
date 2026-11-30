const {
    cezaLoguGonder,
    sicileKaydet,
    yerelYargiIsleminiAuditIleDogrula
} = require('./yargiMotoru.js');

async function hariciModerasyonIsleminiYonet({
    guild,
    ayarlar,
    auditKaydi,
    hedefKullanici,
    islemTuru,
    sureMetni = null
}) {
    const executor = auditKaydi?.executor || null;
    if (executor?.id === guild.client.user.id) {
        const kurtarildi = guild.id
            ? await yerelYargiIsleminiAuditIleDogrula({ guild, hedefKullanici, islemTuru })
            : false;
        return { botIslemi: true, senkronlandi: kurtarildi };
    }

    const uygulayan = executor
        ? `${executor.tag || executor.username || executor.id} (${executor.id})`
        : 'Bilinmiyor / Audit kaydı bulunamadı';
    const asilSebep = auditKaydi?.reason || 'Sebep belirtilmedi.';
    const hariciSebep = `Harici İşlem: ${uygulayan} • ${asilSebep}`.slice(0, 1000);
    let logAyarlari = ayarlar;
    let senkronlandi = false;

    if (ayarlar.harici_sicil_senkron === true && executor) {
        const sonuc = await sicileKaydet({
            guildId: guild.id,
            kullaniciId: hedefKullanici.id,
            islemTuru,
            sebep: hariciSebep,
            yetkiliId: executor.id
        });
        logAyarlari = sonuc.ayarlar;
        senkronlandi = true;
    }

    await cezaLoguGonder({
        guild,
        ayarlar: logAyarlari,
        hedefKullanici,
        islemTuru,
        sebep: hariciSebep,
        yetkiliId: executor?.id || null,
        sureMetni,
        harici: true
    });

    try {
        const { cezalarKanalinaLogDusun } = require('./cezaLogYardimcisi.js');
        await cezalarKanalinaLogDusun({
            guild,
            hedefId: hedefKullanici.id,
            hedefTag: hedefKullanici.tag || hedefKullanici.username,
            yetkiliId: executor?.id || null,
            yetkiliTag: executor?.tag || executor?.username,
            islemTuru,
            sebep: asilSebep
        });
    } catch {}

    return { botIslemi: false, senkronlandi };
}

module.exports = { hariciModerasyonIsleminiYonet };
