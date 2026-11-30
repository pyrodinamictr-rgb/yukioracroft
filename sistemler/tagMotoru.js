const db = require('./veritabani');
const { tagAyarlariniNormallestir, hosgeldinAyarlariniNormallestir } = require('./rolAyarlari');
const { rolBaglaminiGetir, guvenliRoluBul, rolHatasiYaz, uyeRolIsleminiSirala } = require('./rolGuvenligi');
const mesgul = new Map(), devamEden = new Map();

function kullaniciSunucuTaginiKullaniyorMu(user, guildId) {
    return Boolean(user?.primaryGuild?.identityEnabled === true && user.primaryGuild.identityGuildId === guildId);
}
function tagKimligi(user) {
    return [user?.primaryGuild?.identityGuildId || null, user?.primaryGuild?.identityEnabled === true];
}
function tagDegisimGuildleri(oldUser, newUser) {
    if (JSON.stringify(tagKimligi(oldUser)) === JSON.stringify(tagKimligi(newUser))) return [];
    return [...new Set([tagKimligi(oldUser)[0], tagKimligi(newUser)[0]].filter(Boolean))];
}
async function kaydiGuncelle(guildId, userId, ekle = [], sil = []) {
    await db.ayarlariGuncelle(guildId, ayarlar => {
        ayarlar.tag = tagAyarlariniNormallestir(ayarlar.tag);
        const roller = new Set(ayarlar.tag.verilenRoller[userId] || []);
        sil.forEach(id => roller.delete(id)); ekle.forEach(id => roller.add(id));
        if (roller.size) ayarlar.tag.verilenRoller[userId] = [...roller];
        else delete ayarlar.tag.verilenRoller[userId];
    });
}

async function tagRolunuEsitle(member, ayarlar, { user, baglam } = {}) {
    if (mesgul.get(member.guild.id) === 'ayar') return { durum: 'atlandi', eklenen: 0, kaldirilan: 0 };
    const islem = uyeRolIsleminiSirala(member, async uye => {
        const veri = ayarlar || await db.veriyiGetir(uye.guild.id);
        const tag = tagAyarlariniNormallestir(veri.tag);
        const sonuc = { durum: 'dogru', eklenen: 0, kaldirilan: 0 };
        if (!tag.aktif) return { ...sonuc, durum: 'atlandi' };
        const context = baglam || await rolBaglaminiGetir(uye.guild);
        const rol = guvenliRoluBul(uye.guild, tag.rolId, context);
        if (!rol) return { ...sonuc, durum: 'hata' };
        const h = hosgeldinAyarlariniNormallestir(veri);
        if ([...h.uyeRolIds, ...h.botRolIds].includes(tag.rolId)) {
            rolHatasiYaz(uye.guild.id, tag.rolId, 'tag_otorol_cakismasi');
            return { ...sonuc, durum: 'hata' };
        }
        let gerekli = kullaniciSunucuTaginiKullaniyorMu(user || uye.user, uye.guild.id);
        let varMi = uye.roles.cache.has(tag.rolId);
        if (gerekli === varMi) return sonuc;
        try {
            // REST role operations return a clone; gateway cache updates may lag.
            // Recheck only potential mutations to avoid duplicate PUT/DELETE calls.
            uye = await uye.guild.members.fetch({ user: uye.id, force: true });
            gerekli = kullaniciSunucuTaginiKullaniyorMu(uye.user, uye.guild.id);
            varMi = uye.roles.cache.has(tag.rolId);
            if (gerekli === varMi) return sonuc;
            if (gerekli) {
                await uye.roles.add(tag.rolId, 'Yukiora Server Tag');
                sonuc.eklenen = 1;
                await kaydiGuncelle(uye.guild.id, uye.id, [tag.rolId]);
            } else {
                await uye.roles.remove(tag.rolId, 'Yukiora Server Tag artık kullanılmıyor');
                sonuc.kaldirilan = 1;
                await kaydiGuncelle(uye.guild.id, uye.id, [], [tag.rolId]);
            }
            return { ...sonuc, durum: 'degisti' };
        } catch (error) {
            if (error.code === 10011) context.bulunamayan.add(tag.rolId);
            rolHatasiYaz(uye.guild.id, tag.rolId, 'tag_api_veya_kayit_hatasi', error);
            return { ...sonuc, durum: 'hata' };
        }
    });
    const pending = devamEden.get(member.guild.id) || new Set();
    pending.add(islem); devamEden.set(member.guild.id, pending);
    try { return await islem; }
    catch (error) {
        rolHatasiYaz(member.guild.id, null, 'tag_uye_fetch', error);
        return { durum: 'hata', eklenen: 0, kaldirilan: 0 };
    } finally { pending.delete(islem); if (!pending.size) devamEden.delete(member.guild.id); }
}

async function kullaniciTagDegisiminiIsle(oldUser, newUser, client) {
    for (const guildId of tagDegisimGuildleri(oldUser, newUser)) {
        const guild = client.guilds.cache.get(guildId);
        if (!guild) continue;
        try {
            const ayarlar = await db.veriyiGetir(guildId);
            if (!ayarlar.tag?.aktif) continue;
            const member = await guild.members.fetch({ user: newUser.id, force: true });
            await tagRolunuEsitle(member, ayarlar, { user: newUser });
        } catch (error) {
            if (error.code !== 10007) rolHatasiYaz(guildId, null, 'tag_event_fetch', error);
        }
    }
}

async function tagUyeleriniSenkronizeEt(guild, { butceMs = 600000 } = {}) {
    if (mesgul.has(guild.id)) throw new Error('Bu sunucuda bir Tag işlemi sürüyor; tamamlanmasını bekleyin.');
    mesgul.set(guild.id, 'sync');
    const ozet = { kontrolEdilen: 0, rolVerilen: 0, rolKaldirilan: 0, zatenDogru: 0, atlananHatali: 0, tamamlandi: true };
    try {
        const ayarlar = await db.veriyiGetir(guild.id), tag = tagAyarlariniNormallestir(ayarlar.tag);
        if (!tag.aktif) throw new Error('Tag sistemi kapalı. Önce etkinleştirin.');
        const baglam = await rolBaglaminiGetir(guild);
        if (!guvenliRoluBul(guild, tag.rolId, baglam)) throw new Error('Tag rolü geçersiz veya botun rol yönetme yetkisi/hiyerarşisi uygun değil.');
        const bitis = Date.now() + butceMs;
        let after;
        do {
            // Paginated REST listing avoids loading the entire guild at once.
            let uyeler;
            try { uyeler = await guild.members.list({ limit: 1000, after, cache: false }); }
            catch (error) {
                rolHatasiYaz(guild.id, null, 'tag_sync_uye_listesi', error);
                return { ...ozet, tamamlandi: false, neden: 'uye_listesi' };
            }
            if (!uyeler.size) break;
            for (const member of uyeler.values()) {
                if (Date.now() >= bitis) { ozet.tamamlandi = false; return ozet; }
                const sonuc = await tagRolunuEsitle(member, ayarlar, { baglam });
                ozet.kontrolEdilen++;
                if (sonuc.eklenen) ozet.rolVerilen++;
                if (sonuc.kaldirilan) ozet.rolKaldirilan++;
                if (sonuc.durum === 'dogru') ozet.zatenDogru++;
                if (['atlandi', 'hata'].includes(sonuc.durum)) ozet.atlananHatali++;
            }
            const sonId = [...uyeler.keys()].reduce((a, b) => BigInt(a) > BigInt(b) ? a : b);
            if (after && BigInt(sonId) <= BigInt(after)) throw new Error('Üye sayfalama ilerlemedi; senkronizasyon durduruldu.');
            after = sonId;
            if (uyeler.size < 1000) break;
        } while (true);
        return ozet;
    } catch (error) { rolHatasiYaz(guild.id, null, 'tag_sync', error); throw error; }
    finally { mesgul.delete(guild.id); }
}

async function tagAyariniDegistir(guild, islem, rolId = null, yetkiKontrol = () => true) {
    if (mesgul.has(guild.id)) throw new Error('Bu sunucuda bir Tag işlemi sürüyor; tamamlanmasını bekleyin.');
    mesgul.set(guild.id, 'ayar');
    try {
        await Promise.allSettled([...(devamEden.get(guild.id) || [])]);
        const ayarlar = await db.veriyiGetir(guild.id), tag = tagAyarlariniNormallestir(ayarlar.tag);
        if (!yetkiKontrol(ayarlar)) throw new Error('Tag modül yetkiniz bulunmuyor.');
        const baglam = await rolBaglaminiGetir(guild);
        const yeniRol = islem === 'rol' ? rolId : tag.rolId;
        if ((islem === 'rol' && yeniRol) || (islem === 'durum' && !tag.aktif)) {
            if (!guvenliRoluBul(guild, yeniRol, baglam)) throw new Error('Rol geçersiz; @everyone, managed, Administrator veya yönetilemeyen rol seçilemez.');
            const h = hosgeldinAyarlariniNormallestir(ayarlar);
            if ([...h.uyeRolIds, ...h.botRolIds].includes(yeniRol)) throw new Error('Otorol olarak kullanılan bir rol Tag rolü seçilemez. Ayrı bir rol kullanın.');
        }
        if (islem === 'rol' && yeniRol !== tag.rolId) {
            const bitis = Date.now() + 600000;
            for (const [userId, ids] of Object.entries(tag.verilenRoller)) {
                if (Date.now() >= bitis) throw new Error('Temizleme süre sınırına ulaştı; rol ayarı değişmedi. Tekrar deneyin.');
                let member;
                try { member = await guild.members.fetch({ user: userId, force: true }); }
                catch (error) {
                    if (error.code !== 10007) throw error;
                    await kaydiGuncelle(guild.id, userId, [], ids); continue;
                }
                await uyeRolIsleminiSirala(member, async uye => {
                    for (const id of ids.filter(id => id !== yeniRol)) {
                        if (!baglam) throw new Error('Rol bilgileri alınamadı; ayar değiştirilmedi.');
                        if (uye.roles.cache.has(id) && baglam.roller.has(id)) {
                            if (!guvenliRoluBul(guild, id, baglam)) throw new Error('Eski Tag rolü temizlenemedi; yetki ve hiyerarşiyi kontrol edin. Ayar değişmedi.');
                            uye = await uye.roles.remove(id, 'Yukiora Tag rol ayarı değişiyor');
                        }
                        await kaydiGuncelle(guild.id, userId, [], [id]);
                    }
                });
            }
        }
        await db.ayarlariGuncelle(guild.id, guncel => {
            if (!yetkiKontrol(guncel)) throw new Error('Tag modül yetkiniz bulunmuyor.');
            // Another settings interaction may have added this autorole during cleanup.
            const h = hosgeldinAyarlariniNormallestir(guncel);
            if (yeniRol && (islem === 'rol' || !tag.aktif) && [...h.uyeRolIds, ...h.botRolIds].includes(yeniRol)) throw new Error('Bu rol artık otorol olarak kullanılıyor. Ayrı bir Tag rolü seçin.');
            guncel.tag = tagAyarlariniNormallestir(guncel.tag);
            if (islem === 'durum') guncel.tag.aktif = !guncel.tag.aktif;
            else if (islem === 'rol') { guncel.tag.rolId = yeniRol; if (!yeniRol) guncel.tag.aktif = false; }
        });
    } finally { mesgul.delete(guild.id); }
}
module.exports = { kullaniciSunucuTaginiKullaniyorMu, tagDegisimGuildleri, tagRolunuEsitle,
    kullaniciTagDegisiminiIsle, tagUyeleriniSenkronizeEt, tagAyariniDegistir };
