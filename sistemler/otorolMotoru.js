const db = require('./veritabani');
const { hosgeldinAyarlariniNormallestir, tagAyarlariniNormallestir } = require('./rolAyarlari');
const { rolBaglaminiGetir, guvenliRoluBul, rolHatasiYaz, uyeRolIsleminiSirala } = require('./rolGuvenligi');

async function otorolleriVer(member, ayarlar) {
    const h = hosgeldinAyarlariniNormallestir(ayarlar);
    const ids = member.user.bot ? h.botRolIds : h.uyeRolIds;
    const sonuc = { verilen: 0, zatenVar: 0, hatali: 0 };
    if (!ids.length) return sonuc;
    try {
        return await uyeRolIsleminiSirala(member, async uye => {
            const baglam = await rolBaglaminiGetir(uye.guild);
            let yenilendi = false;
            for (const id of ids) {
                if (!guvenliRoluBul(uye.guild, id, baglam)) { sonuc.hatali++; continue; }
                if (uye.roles.cache.has(id)) { sonuc.zatenVar++; continue; }
                try {
                    if (!yenilendi) {
                        uye = await uye.guild.members.fetch({ user: uye.id, force: true });
                        yenilendi = true;
                    }
                    if (uye.roles.cache.has(id)) { sonuc.zatenVar++; continue; }
                    // Singular PUT preserves unrelated roles; discord.js array add uses
                    // a full role-set PATCH which could overwrite concurrent tag grants.
                    uye = await uye.roles.add(id, 'Yukiora otorol');
                    sonuc.verilen++;
                } catch (error) { sonuc.hatali++; rolHatasiYaz(uye.guild.id, id, 'otorol_api_hatasi', error); }
            }
            return sonuc;
        });
    } catch (error) { rolHatasiYaz(member.guild.id, null, 'otorol_uye_fetch', error); return { ...sonuc, hatali: ids.length }; }
}

async function silinenRolAyarlariniTemizle(role) {
    const ayarlar = await db.veriyiGetir(role.guild.id);
    const h = hosgeldinAyarlariniNormallestir(ayarlar), tag = tagAyarlariniNormallestir(ayarlar.tag);
    if (![...h.uyeRolIds, ...h.botRolIds, h.uyeRolId, h.botRolId, tag.rolId,
        ...Object.values(tag.verilenRoller).flat()].includes(role.id)) return;
    await db.ayarlariGuncelle(role.guild.id, guncel => {
        guncel.hosgeldin = hosgeldinAyarlariniNormallestir(guncel);
        for (const key of ['uyeRolIds', 'botRolIds']) guncel.hosgeldin[key] = guncel.hosgeldin[key].filter(id => id !== role.id);
        for (const key of ['uyeRolId', 'botRolId']) if (guncel.hosgeldin[key] === role.id) guncel.hosgeldin[key] = null;
        guncel.tag = tagAyarlariniNormallestir(guncel.tag);
        if (guncel.tag.rolId === role.id) { guncel.tag.rolId = null; guncel.tag.aktif = false; }
        for (const [userId, ids] of Object.entries(guncel.tag.verilenRoller)) {
            const kalan = ids.filter(id => id !== role.id);
            if (kalan.length) guncel.tag.verilenRoller[userId] = kalan;
            else delete guncel.tag.verilenRoller[userId];
        }
    });
}
module.exports = { otorolleriVer, silinenRolAyarlariniTemizle };
