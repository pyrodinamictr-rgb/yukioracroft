const kimlikMi = id => typeof id === 'string' && /^\d{16,22}$/.test(id);
const rolIdleriniNormallestir = ids => [...new Set((Array.isArray(ids) ? ids : []).filter(kimlikMi))];
const nesne = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};

function hosgeldinAyarlariniNormallestir(veri = {}) {
    const kaynak = nesne(veri.hosgeldin), sonuc = { ...kaynak };
    for (const [coklu, tekli, eski] of [['uyeRolIds', 'uyeRolId', 'otorolUye'], ['botRolIds', 'botRolId', 'otorolBot']]) {
        // An explicit [] or null is a deliberate clear, never revive a legacy role.
        sonuc[coklu] = kaynak[coklu] !== undefined
            ? rolIdleriniNormallestir(kaynak[coklu])
            : rolIdleriniNormallestir([kaynak[tekli] !== undefined ? kaynak[tekli] : veri[eski]]);
    }
    if (kaynak.kanalId === undefined && veri.hosgeldinKanalId !== undefined) sonuc.kanalId = veri.hosgeldinKanalId;
    if (kaynak.mesaj === undefined && veri.hosgeldinMesaj !== undefined) sonuc.mesaj = veri.hosgeldinMesaj;
    return sonuc;
}

function tagAyarlariniNormallestir(veri) {
    const kaynak = nesne(veri), verilenRoller = {};
    for (const [uyeId, ids] of Object.entries(nesne(kaynak.verilenRoller))) {
        const roller = rolIdleriniNormallestir(ids);
        if (kimlikMi(uyeId) && roller.length) verilenRoller[uyeId] = roller;
    }
    return { ...kaynak, aktif: kaynak.aktif === true, rolId: kimlikMi(kaynak.rolId) ? kaynak.rolId : null, verilenRoller };
}
module.exports = { kimlikMi, rolIdleriniNormallestir, hosgeldinAyarlariniNormallestir, tagAyarlariniNormallestir };
