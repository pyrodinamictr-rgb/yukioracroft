const yanitSozlesmesi = require('./interactionGuvenligi.js');
const { randomBytes, randomInt } = require('node:crypto');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    ModalBuilder,
    PermissionsBitField,
    RoleSelectMenuBuilder,
    StringSelectMenuBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');
const {
    yoneticiMi,
    modulYetkisiVar,
    erisimRedMesaji
} = require('./yonetimYetkisi.js');

const TARAMA_ARALIGI = 15_000;
const ODUL_TESLIM_ARALIGI = 60_000;
const KURULUM_OMRU = 30 * 60_000;
const CEKILIS_ID_DESENI = /^cekilis_(katil|liste|cik):(\d{1,20})(?::(\d{16,22}))?$/;
const KURULUM_ID_DESENI = /^cekilis_kurulum_(sure|detay|mesaj|baslat|iptal):([A-Za-z0-9_-]{20,40})$/;
const KURULUM_MODAL_DESENI = /^cekilis_kurulum_(sure|detay|mesaj)_modal:([A-Za-z0-9_-]{20,40})$/;
const KURULUM_SECIM_DESENI = /^cekilis_kurulum_(odul_turu|rol):([A-Za-z0-9_-]{20,40})$/;
const OTOMATIK_ENVANTER_ODULLERI = new Set(['market', 'kasa']);
const aktifCekilisGuildleri = new Set();
const sonuclandirmaKilitleri = new Set();
const cekilisTaslaklari = new Map();
const mesajGuncellemeKuyruklari = new Map();
let tarayiciBaslatildi = false;
let odulTeslimTarayicisiBaslatildi = false;

function jsonOku(deger, varsayilan = {}) {
    if (deger === null || deger === undefined) return varsayilan;
    if (deger && typeof deger === 'object' && !Buffer.isBuffer(deger)) return deger;
    try {
        const cozulmus = JSON.parse(Buffer.isBuffer(deger) ? deger.toString('utf8') : String(deger));
        return cozulmus === null || cozulmus === undefined ? varsayilan : cozulmus;
    } catch {
        return varsayilan;
    }
}

function pozitifTamSayi(deger, varsayilan = 0) {
    const sayi = Number.parseInt(deger, 10);
    return Number.isSafeInteger(sayi) && sayi > 0 ? sayi : varsayilan;
}

function guvenliZamanDamgasi(deger) {
    const sayi = Number(deger);
    return Number.isSafeInteger(sayi) && sayi > 0 ? sayi : null;
}

function urlGuvenliMi(url) {
    if (!url) return false;
    try {
        return ['https:', 'http:'].includes(new URL(String(url)).protocol);
    } catch {
        return false;
    }
}

function sartlariNormalizeEt(sartlar) {
    const veri = jsonOku(sartlar, {});
    const gerekenEsya = veri.gereken_esya && typeof veri.gereken_esya === 'object'
        && typeof veri.gereken_esya.esya_id === 'string'
        ? {
            esya_id: veri.gereken_esya.esya_id,
            isim: String(veri.gereken_esya.isim || veri.gereken_esya.esya_id).slice(0, 255)
        }
        : null;
    return {
        gerekli_rol: typeof veri.gerekli_rol === 'string' && /^\d{16,22}$/.test(veri.gerekli_rol)
            ? veri.gerekli_rol
            : null,
        gereken_esya: gerekenEsya,
        min_mesaj: Math.max(0, Number.parseInt(veri.min_mesaj, 10) || 0),
        mesaj_baslangic: guvenliZamanDamgasi(veri.mesaj_baslangic),
        mesaj_bitis: guvenliZamanDamgasi(veri.mesaj_bitis)
    };
}

function eskiOdulAdiniOlustur(kayit) {
    if (kayit.odul_turu === 'para') {
        return `${Number(kayit.odul_miktari_veya_id || 0).toLocaleString('tr-TR')} para`;
    }
    if (kayit.odul_turu === 'rol') return 'Rol ödülü';
    return String(kayit.odul_miktari_veya_id || 'Özel ödül');
}

function cekilisiNormalizeEt(kayit) {
    if (!kayit) return null;
    const id = String(kayit.id);
    return {
        id,
        mesajId: kayit.mesaj_id ? String(kayit.mesaj_id) : null,
        kanalId: kayit.kanal_id ? String(kayit.kanal_id) : null,
        guildId: String(kayit.guild_id),
        baslatanId: String(kayit.baslatan_id),
        baslatanAdi: String(kayit.baslatan_adi || kayit.baslatan_id || 'Bilinmiyor').slice(0, 255),
        baslatanAvatarUrl: urlGuvenliMi(kayit.baslatan_avatar_url) ? String(kayit.baslatan_avatar_url) : null,
        baslik: String(kayit.baslik || `${EMOJILER.hediye} Çekiliş #${id}`).slice(0, 256),
        odulTuru: String(kayit.odul_turu),
        odulAdi: String(kayit.odul_adi || eskiOdulAdiniOlustur(kayit)).slice(0, 255),
        odul: String(kayit.odul_miktari_veya_id),
        odulVerisi: jsonOku(kayit.odul_verisi, null),
        kazananSayisi: Math.max(1, pozitifTamSayi(kayit.kazanan_sayisi, 1)),
        sartlar: sartlariNormalizeEt(kayit.sartlar),
        bitisZamani: Number(kayit.bitis_zamani),
        durum: kayit.durum,
        sonuc: jsonOku(kayit.sonuc, { turlar: [] })
    };
}

function motorHatasi(kod, mesaj) {
    const hata = new Error(mesaj);
    hata.code = kod;
    return hata;
}

function sureyiMsCevir(girdi) {
    const metin = String(girdi || '').trim().toLowerCase();
    const eslesme = /^(\d{1,6})\s*(s|sn|m|dk|h|sa|d|g)?$/.exec(metin);
    if (!eslesme) return null;
    const miktar = Number(eslesme[1]);
    const birim = eslesme[2] || 'm';
    const carpan = ['s', 'sn'].includes(birim) ? 1_000
        : ['m', 'dk'].includes(birim) ? 60_000
            : ['h', 'sa'].includes(birim) ? 3_600_000
                : 86_400_000;
    const sure = miktar * carpan;
    return Number.isSafeInteger(sure) && sure >= 10_000 && sure <= 365 * 86_400_000 ? sure : null;
}

function odulMetni(cekilis) {
    if (cekilis.odulTuru === 'market') return `${EMOJILER.market} **${cekilis.odulAdi}**`;
    if (cekilis.odulTuru === 'kasa') return `${EMOJILER.kutu} **${cekilis.odulAdi}**`;
    if (cekilis.odulTuru === 'harici') return `${EMOJILER.ticket_vip} **${cekilis.odulAdi}**`;
    if (cekilis.odulTuru === 'rol') return `<@&${cekilis.odul}> rolü`;
    return `${EMOJILER.para} ${Number(cekilis.odul).toLocaleString('tr-TR')} para`;
}

function sartMetni(sartlar) {
    const kosullar = [];
    if (sartlar.gerekli_rol) kosullar.push(`${EMOJILER.kalp_rol} <@&${sartlar.gerekli_rol}> rolü`);
    if (sartlar.gereken_esya) kosullar.push(`${EMOJILER.kutu} **${sartlar.gereken_esya.isim}** eşyası`);
    if (sartlar.min_mesaj > 0) {
        const baslangic = sartlar.mesaj_baslangic
            ? `<t:${Math.floor(sartlar.mesaj_baslangic / 1000)}:d>`
            : 'çekiliş başlangıcı';
        const bitis = sartlar.mesaj_bitis
            ? `<t:${Math.floor(sartlar.mesaj_bitis / 1000)}:d>`
            : 'şimdi';
        kosullar.push(`${EMOJILER.duyuru} ${baslangic}–${bitis} arasında **${sartlar.min_mesaj} mesaj**`);
    }
    return kosullar.length ? kosullar.join('\n') : 'Bu çekilişe sunucudaki herkes katılabilir.';
}

function cekilisKatilButonuOlustur(id, devreDisi = false) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`cekilis_katil:${id}`)
            .setLabel('Katıl')
            .setEmoji(btnEmoji(EMOJILER.hediye))
            .setStyle(ButtonStyle.Primary)
            .setDisabled(devreDisi),
        new ButtonBuilder()
            .setCustomId(`cekilis_liste:${id}`)
            .setLabel('Katılımcıları Gör')
            .setEmoji(btnEmoji(EMOJILER.uyeler))
            .setStyle(ButtonStyle.Secondary)
    );
}

function cikisButonuOlustur(id, userId) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`cekilis_cik:${id}:${userId}`)
            .setLabel('Çekilişten Çık')
            .setEmoji(btnEmoji(EMOJILER.ret))
            .setStyle(ButtonStyle.Danger)
    );
}

function kurulumButonlariniOlustur(taslak) {
    const { token, isleniyor } = taslak;
    const modalButonlari = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`cekilis_kurulum_sure:${token}`)
            .setLabel('Süre ve Kazanan')
            .setEmoji(btnEmoji(EMOJILER.cark))
            .setStyle(ButtonStyle.Primary)
            .setDisabled(isleniyor),
        new ButtonBuilder()
            .setCustomId(`cekilis_kurulum_detay:${token}`)
            .setLabel('Detayları Yaz')
            .setEmoji(btnEmoji(EMOJILER.cark))
            .setStyle(ButtonStyle.Primary)
            .setDisabled(isleniyor),
        new ButtonBuilder()
            .setCustomId(`cekilis_kurulum_mesaj:${token}`)
            .setLabel('Mesaj Şartı')
            .setEmoji(btnEmoji(EMOJILER.duyuru))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(isleniyor)
    );

    const odulTuru = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`cekilis_kurulum_odul_turu:${token}`)
            .setPlaceholder('Ödül Türü Seç')
            .setDisabled(isleniyor)
            .addOptions(
                { label: 'Market Eşyası', value: 'market', emoji: { id: EMOJILER.market.id }, default: taslak.odulTuru === 'market' },
                { label: 'Kasa', value: 'kasa', emoji: { id: EMOJILER.kutu.id }, default: taslak.odulTuru === 'kasa' },
                { label: 'Harici / Özel', value: 'harici', emoji: { id: EMOJILER.ticket_vip.id }, default: taslak.odulTuru === 'harici' }
            )
    );

    const rolSecici = new RoleSelectMenuBuilder()
        .setCustomId(`cekilis_kurulum_rol:${token}`)
        .setPlaceholder('Gerekli Rolü Seç (İsteğe Bağlı)')
        .setMinValues(0)
        .setMaxValues(1)
        .setDisabled(isleniyor);
    if (taslak.gerekliRolId) rolSecici.setDefaultRoles(taslak.gerekliRolId);
    const gerekliRol = new ActionRowBuilder().addComponents(
        rolSecici
    );

    const islemler = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`cekilis_kurulum_baslat:${token}`)
            .setLabel('Çekilişi Başlat')
            .setEmoji(btnEmoji(EMOJILER.onay))
            .setStyle(ButtonStyle.Success)
            .setDisabled(isleniyor),
        new ButtonBuilder()
            .setCustomId(`cekilis_kurulum_iptal:${token}`)
            .setLabel('İptal Et')
            .setEmoji(btnEmoji(EMOJILER.ret))
            .setStyle(ButtonStyle.Danger)
            .setDisabled(isleniyor)
    );
    return [modalButonlari, odulTuru, gerekliRol, islemler];
}

function odulTuruEtiketi(tur) {
    if (tur === 'market') return 'Market Eşyası';
    if (tur === 'kasa') return 'Kasa';
    if (tur === 'harici') return 'Harici / Özel Ödül';
    return 'Ayarlanmadı';
}

function taslakEmbediniOlustur(taslak) {
    const sure = taslak.sureMetni ? `\`${taslak.sureMetni}\`` : '**Ayarlanmadı**';
    const kazanan = taslak.kazananSayisi ? `**${taslak.kazananSayisi}**` : '**Ayarlanmadı**';
    const odulAdi = taslak.odulAdi ? `**${taslak.odulAdi}**` : '**Ayarlanmadı**';
    const baslik = taslak.baslik ? `**${taslak.baslik}**` : 'Otomatik sayaç başlığı';
    const rol = taslak.gerekliRolId ? `<@&${taslak.gerekliRolId}>` : 'Rol şartı yok';
    const esya = taslak.gerekenEsyaAdi ? `**${taslak.gerekenEsyaAdi}**` : 'Eşya şartı yok';
    const mesajSarti = taslak.minMesaj > 0
        ? `**${taslak.minMesaj} mesaj** • ${taslak.mesajBaslangicMetni || 'çekiliş başlangıcı'} → ${taslak.mesajBitisMetni || 'katılım anı'}`
        : 'Mesaj şartı yok';
    const zorunluTamam = Boolean(
        taslak.sureMs
        && taslak.kazananSayisi
        && taslak.odulTuru
        && taslak.odulAdi
    );

    return new EmbedBuilder()
        .setColor(zorunluTamam ? '#57f287' : '#5865f2')
        .setTitle(`${EMOJILER.cark} Çekiliş Tasarım Merkezi`)
        .setDescription([
            'Butonları kullanarak çekiliş taslağınızı adım adım hazırlayın.',
            '',
            `**${EMOJILER.cark} Süre:** ${sure}`,
            `**${EMOJILER.kupa} Kazanan Sayısı:** ${kazanan}`,
            `**${EMOJILER.hediye} Ödül Türü:** **${odulTuruEtiketi(taslak.odulTuru)}**`,
            `**${EMOJILER.kutu} Ödül Adı:** ${odulAdi}`,
            `**${EMOJILER.parilti} Başlık:** ${baslik}`,
            `**${EMOJILER.kalp_rol} Gerekli Rol:** ${rol}`,
            `**${EMOJILER.kutu} Gerekli Eşya:** ${esya}`,
            `**${EMOJILER.duyuru} Mesaj Şartı:** ${mesajSarti}`,
            '',
            zorunluTamam
                ? `${EMOJILER.onay} Zorunlu bilgiler tamamlandı. Çekilişi başlatabilirsiniz.`
                : `${EMOJILER.uyari} Başlatmadan önce süre, kazanan sayısı ve ödül bilgilerini tamamlayın.`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();
}

function cekilisEmbediniOlustur(cekilis, secenekler = {}) {
    const durum = secenekler.durum || cekilis.durum;
    const kazananlar = secenekler.kazananlar || [];
    const onizleme = secenekler.onizleme === true;
    const bitisTimestamp = Math.floor(cekilis.bitisZamani / 1000);
    const footer = { text: 'Yukiora Tech' };

    const durumMetni = onizleme
        ? 'Bu mesaj yalnızca bir önizlemedir. Onay verilene kadar çekiliş başlamaz.'
        : durum === 'aktif'
            ? `Aşağıdaki ${EMOJILER.hediye} butonuyla çekilişe katılabilirsiniz.`
            : durum === 'iptal'
                ? 'Bu çekiliş iptal edildi.'
                : 'Bu çekiliş sona erdi.';

    const embed = new EmbedBuilder()
        .setColor(onizleme ? '#f59e0b' : durum === 'aktif' ? '#5865f2' : durum === 'iptal' ? '#ed4245' : '#f1c40f')
        .setTitle(cekilis.baslik)
        .setDescription([
            `**${EMOJILER.hediye} Ödül:** ${odulMetni(cekilis)}`,
            `**${EMOJILER.kupa} Kazanan Sayısı:** **${cekilis.kazananSayisi}**`,
            `**${EMOJILER.parilti} Başlatan:** <@${cekilis.baslatanId}>`,
            `**${EMOJILER.yukleniyor} Bitiş:** <t:${bitisTimestamp}:R>`,
            '',
            durumMetni
        ].join('\n'))
        .addFields(
            { name: `${EMOJILER.kalkan} Katılım Koşulu`, value: sartMetni(cekilis.sartlar), inline: false },
            { name: `${EMOJILER.uyeler} Katılımcı`, value: String(secenekler.katilimciSayisi ?? 0), inline: true }
        )
        .setFooter(footer)
        .setTimestamp();

    if (onizleme) embed.setAuthor({ name: 'Çekiliş Editörü • Önizleme' });
    if (durum === 'bitti') {
        embed.addFields({
            name: `${EMOJILER.tac_teal} Kazananlar`,
            value: kazananlar.length ? kazananlar.map(id => `<@${id}>`).join(', ') : 'Katılımcı bulunamadı.'
        });
    }
    return embed;
}

function sonucEmbediniOlustur(cekilis, kazananlar, reroll, teslimHatalari = []) {
    const etiketler = kazananlar.map(id => `<@${id}>`).join(', ');
    let teslimMetni;
    if (cekilis.odulTuru === 'harici') {
        teslimMetni = `${EMOJILER.duyuru} **Ödülünüzü teslim almak için yetkililerle iletişime geçin!**`;
    } else if (OTOMATIK_ENVANTER_ODULLERI.has(cekilis.odulTuru)) {
        teslimMetni = `${EMOJILER.onay} **Ödülünüz envanterinize eklendi!**`;
    } else {
        teslimMetni = `${EMOJILER.onay} Ödül teslimatı sistem tarafından işlendi.`;
    }
    if (teslimHatalari.length) teslimMetni += `\n${EMOJILER.uyari} Bazı teslimatlar yeniden denenmek üzere kuyruğa alındı.`;

    const footer = { text: 'Yukiora Tech' };
    return new EmbedBuilder()
        .setColor(reroll ? '#9b59b6' : '#f1c40f')
        .setTitle(reroll ? `${EMOJILER.cark} Yeni Kazanan Seçildi` : `${EMOJILER.hediye} Çekiliş Sonuçlandı`)
        .setDescription(`${etiketler}\n\n**Ödül:** ${odulMetni(cekilis)}\n${teslimMetni}`)
        .setFooter(footer)
        .setTimestamp();
}

function rastgeleSec(liste, adet) {
    const havuz = [...liste];
    const secilenler = [];
    while (havuz.length && secilenler.length < adet) {
        const index = randomInt(havuz.length);
        secilenler.push(havuz.splice(index, 1)[0]);
    }
    return secilenler;
}

function katilimciUygunMu() {
    return true;
}

async function kanalGetir(client, cekilis) {
    if (!client?.guilds) return { guild: null, kanal: null };
    const guild = client.guilds.cache.get(cekilis.guildId)
        || await client.guilds.fetch(cekilis.guildId).catch(error => {
            console.warn('[UYARI - cekilisMotoru sunucu getirilemedi]', error.message);
            return null;
        });
    if (!guild || !cekilis.kanalId) return { guild, kanal: null };
    const kanal = guild.channels.cache.get(cekilis.kanalId)
        || await guild.channels.fetch(cekilis.kanalId).catch(error => {
            console.warn('[UYARI - cekilisMotoru kanal getirilemedi]', error.message);
            return null;
        });
    return { guild, kanal };
}

async function cekilisMesajiniDogrudanGuncelle(client, cekilis, durum, kazananlar = []) {
    if (!cekilis.mesajId) return false;
    const { kanal } = await kanalGetir(client, cekilis);
    if (!kanal?.isTextBased() || !kanal.messages) return false;
    const mesaj = await kanal.messages.fetch(cekilis.mesajId).catch(error => {
        console.warn('[UYARI - cekilisMotoru mesaj getirilemedi]', error.message);
        return null;
    });
    if (!mesaj) return false;
    const [sayim] = await db.pool.execute(
        'SELECT COUNT(*) AS toplam FROM cekilis_katilimcilari WHERE cekilis_id = ?',
        [cekilis.id]
    );
    await mesaj.edit({
        embeds: [cekilisEmbediniOlustur(cekilis, {
            durum,
            kazananlar,
            katilimciSayisi: Number(sayim[0]?.toplam) || 0
        })],
        components: [cekilisKatilButonuOlustur(cekilis.id, durum !== 'aktif')]
    });
    return true;
}

async function cekilisMesajiniGuncelle(client, cekilis, durum, kazananlar = []) {
    const anahtar = String(cekilis.id);
    const onceki = mesajGuncellemeKuyruklari.get(anahtar) || Promise.resolve();
    const guncelleme = onceki
        .catch(error => console.error('[HATA - cekilisMotoru önceki mesaj güncellemesi]', error))
        .then(() => cekilisMesajiniDogrudanGuncelle(client, cekilis, durum, kazananlar));
    mesajGuncellemeKuyruklari.set(anahtar, guncelleme);
    try {
        return await guncelleme;
    } finally {
        if (mesajGuncellemeKuyruklari.get(anahtar) === guncelleme) {
            mesajGuncellemeKuyruklari.delete(anahtar);
        }
    }
}

async function katilimIsle(interaction, cekilisId) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    try {
        const [onizlemeSatirlari] = await db.pool.execute(
            'SELECT * FROM cekilisler WHERE id = ? AND guild_id = ? LIMIT 1',
            [cekilisId, interaction.guildId]
        );
        const onizleme = cekilisiNormalizeEt(onizlemeSatirlari[0]);
        if (!onizleme) throw motorHatasi('CEKILIS_YOK', 'Çekiliş bulunamadı.');
        if (onizleme.durum !== 'aktif' || onizleme.bitisZamani <= Date.now()) {
            throw motorHatasi('CEKILIS_KAPALI', 'Çekiliş süresi doldu.');
        }

        // Önce katılımı kontrol etmek, sonradan rol/eşya kaybeden bir kullanıcının çıkabilmesini sağlar.
        const [mevcutKatilim] = await db.pool.execute(
            'SELECT user_id FROM cekilis_katilimcilari WHERE cekilis_id = ? AND user_id = ? LIMIT 1',
            [cekilisId, interaction.user.id]
        );
        if (mevcutKatilim.length) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.parilti} Bu çekilişe zaten katılmışsınız.`,
                components: [cikisButonuOlustur(cekilisId, interaction.user.id)]
            });
        }

        if (onizleme.sartlar.gerekli_rol) {
            const uye = interaction.member?.roles?.cache
                ? interaction.member
                : await interaction.guild.members.fetch(interaction.user.id).catch(error => {
                    console.warn('[UYARI - cekilisMotoru katılımcı getirilemedi]', error.message);
                    return null;
                });
            if (!uye?.roles?.cache?.has(onizleme.sartlar.gerekli_rol)) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Bu çekilişe katılmak için <@&${onizleme.sartlar.gerekli_rol}> rolüne sahip olmalısın.`,
                    components: [],
                    allowedMentions: { parse: [] }
                });
            }
        }

        const sonuc = await db.withTransaction(async connection => {
            const [cekilisler] = await connection.execute(
                'SELECT * FROM cekilisler WHERE id = ? AND guild_id = ? FOR UPDATE',
                [cekilisId, interaction.guildId]
            );
            const cekilis = cekilisiNormalizeEt(cekilisler[0]);
            if (!cekilis) throw motorHatasi('CEKILIS_YOK', 'Çekiliş bulunamadı.');
            if (cekilis.durum !== 'aktif' || cekilis.bitisZamani <= Date.now()) {
                throw motorHatasi('CEKILIS_KAPALI', 'Çekiliş süresi doldu.');
            }
            const [mevcut] = await connection.execute(
                'SELECT user_id FROM cekilis_katilimcilari WHERE cekilis_id = ? AND user_id = ? LIMIT 1',
                [cekilisId, interaction.user.id]
            );
            if (mevcut.length) return { cekilis, zatenKatildi: true };

            const gerekenEsya = cekilis.sartlar.gereken_esya;
            if (gerekenEsya) {
                const [envanter] = await connection.execute(
                    `SELECT miktar FROM envanter_sistemi
                     WHERE guild_id = ? AND user_id = ? AND esya_id = ? AND miktar > 0
                     LIMIT 1`,
                    [interaction.guildId, interaction.user.id, gerekenEsya.esya_id]
                );
                if (!envanter.length) {
                    throw motorHatasi(
                        'CEKILIS_ESYA_SARTI',
                        `Bu çekilişe katılmak için envanterinizde **${gerekenEsya.isim}** bulunmalıdır.`
                    );
                }
            }

            if (cekilis.sartlar.min_mesaj > 0) {
                const baslangic = cekilis.sartlar.mesaj_baslangic || 0;
                const bitis = Math.min(cekilis.sartlar.mesaj_bitis || Date.now(), Date.now());
                const [sayim] = await connection.execute(
                    `SELECT COUNT(*) AS toplam
                     FROM cekilis_mesaj_kayitlari
                     WHERE guild_id = ? AND user_id = ?
                       AND mesaj_zamani >= ? AND mesaj_zamani <= ?`,
                    [interaction.guildId, interaction.user.id, baslangic, bitis]
                );
                const mesajSayisi = Number(sayim[0]?.toplam) || 0;
                if (mesajSayisi < cekilis.sartlar.min_mesaj) {
                    throw motorHatasi(
                        'CEKILIS_MESAJ_SARTI',
                        `Katılım için **${cekilis.sartlar.min_mesaj} mesaj** gerekiyor. Şu anki sayınız: **${mesajSayisi}**.`
                    );
                }
            }

            await connection.execute(
                `INSERT INTO cekilis_katilimcilari
                    (cekilis_id, user_id, katilim_zamani, mesaj_baslangic, ses_baslangic_saniye, katilim_verisi)
                 VALUES (?, ?, ?, 0, 0, ?)`,
                [cekilisId, interaction.user.id, Date.now(), JSON.stringify({})]
            );
            return { cekilis, zatenKatildi: false };
        });

        if (sonuc.zatenKatildi) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.parilti} Bu çekilişe zaten katılmışsınız.`,
                components: [cikisButonuOlustur(cekilisId, interaction.user.id)]
            });
        }

        await cekilisMesajiniGuncelle(interaction.client, sonuc.cekilis, 'aktif')
            .catch(error => console.error('[HATA - çekiliş katılım sayacı güncellenemedi]', error));
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} Başarıyla katıldınız!`, components: [] });
    } catch (error) {
        if (error.code === 'CEKILIS_KAPALI') {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.yukleniyor} Süre doldu, katılamazsınız!`, components: [] });
        }
        if (['CEKILIS_ESYA_SARTI', 'CEKILIS_MESAJ_SARTI', 'CEKILIS_YOK'].includes(error.code)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} ${error.message}`, components: [] });
        }
        throw error;
    }
}

async function cikisIsle(interaction, cekilisId, butonSahibiId) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    if (butonSahibiId !== interaction.user.id) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu çıkış düğmesi size ait değil.`, components: [] });
    }

    const sonuc = await db.withTransaction(async connection => {
        const [cekilisler] = await connection.execute(
            'SELECT * FROM cekilisler WHERE id = ? AND guild_id = ? FOR UPDATE',
            [cekilisId, interaction.guildId]
        );
        const cekilis = cekilisiNormalizeEt(cekilisler[0]);
        if (!cekilis) throw motorHatasi('CEKILIS_YOK', 'Çekiliş bulunamadı.');
        if (cekilis.durum !== 'aktif' || cekilis.bitisZamani <= Date.now()) {
            throw motorHatasi('CEKILIS_KAPALI', 'Sona ermiş bir çekilişten ayrılamazsınız.');
        }
        const [silme] = await connection.execute(
            'DELETE FROM cekilis_katilimcilari WHERE cekilis_id = ? AND user_id = ?',
            [cekilisId, interaction.user.id]
        );
        return { cekilis, silindi: silme.affectedRows === 1 };
    });

    if (!sonuc.silindi) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.parilti} Bu çekilişin katılımcı listesinde değilsiniz.`, components: [] });
    }
    await cekilisMesajiniGuncelle(interaction.client, sonuc.cekilis, 'aktif')
        .catch(error => console.error('[HATA - çekiliş çıkış sayacı güncellenemedi]', error));
    return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} Çekilişten ayrıldınız.`, components: [] });
}

async function katilimcilariListele(interaction, cekilisId) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const [cekilisler] = await db.pool.execute(
        'SELECT * FROM cekilisler WHERE id = ? AND guild_id = ? LIMIT 1',
        [cekilisId, interaction.guildId]
    );
    const cekilis = cekilisiNormalizeEt(cekilisler[0]);
    if (!cekilis) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Çekiliş bulunamadı.`);
    if (!yoneticiMi(interaction) && cekilis.baslatanId !== interaction.user.id) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Katılımcı listesini yalnızca yöneticiler veya çekilişi başlatan kişi görebilir.`);
    }

    const [sayim] = await db.pool.execute(
        'SELECT COUNT(*) AS toplam FROM cekilis_katilimcilari WHERE cekilis_id = ?',
        [cekilisId]
    );
    const toplam = Number(sayim[0]?.toplam) || 0;
    if (!toplam) return yanitSozlesmesi.yanitiDuzenle(interaction, 'Bu çekilişe henüz kimse katılmadı.');
    const [katilimcilar] = await db.pool.execute(
        `SELECT user_id, kazandi
         FROM cekilis_katilimcilari
         WHERE cekilis_id = ?
         ORDER BY katilim_zamani ASC
         LIMIT 50`,
        [cekilisId]
    );
    const satirlar = katilimcilar.map((kayit, index) => `${index + 1}. <@${kayit.user_id}>${kayit.kazandi ? ` ${EMOJILER.kupa}` : ''}`);
    if (toplam > 50) satirlar.push(`...ve **${toplam - 50} kişi daha**`);
    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${EMOJILER.uyeler} **${cekilis.baslik} Katılımcıları (${toplam})**\n${satirlar.join('\n')}`,
        allowedMentions: { parse: [] }
    });
}

async function uygunKatilimcilariGetir(connection, cekilis, eskiKazananlariHaricTut = false, adayIdleri = null) {
    const [katilimcilar] = await connection.execute(
        'SELECT user_id, kazandi FROM cekilis_katilimcilari WHERE cekilis_id = ?',
        [cekilis.id]
    );
    const adayKumesi = Array.isArray(adayIdleri) ? new Set(adayIdleri.map(String)) : null;
    return katilimcilar.filter(katilimci => {
        if (eskiKazananlariHaricTut && katilimci.kazandi) return false;
        return !adayKumesi || adayKumesi.has(String(katilimci.user_id));
    });
}

async function sonucuHazirla(cekilisId, {
    zorla = false,
    reroll = false,
    guildId = null,
    adayIdleri = null,
    rerollAdedi = 1
} = {}) {
    return db.withTransaction(async connection => {
        const [cekilisler] = await connection.execute('SELECT * FROM cekilisler WHERE id = ? FOR UPDATE', [cekilisId]);
        const cekilis = cekilisiNormalizeEt(cekilisler[0]);
        if (!cekilis) throw motorHatasi('CEKILIS_YOK', 'Çekiliş bulunamadı.');
        if (guildId && cekilis.guildId !== String(guildId)) {
            throw motorHatasi('CEKILIS_YOK', 'Çekiliş bu sunucuya ait değil.');
        }
        if (reroll) {
            if (cekilis.durum !== 'bitti') {
                throw motorHatasi('CEKILIS_REROLL_DURUM', 'Yalnızca bitmiş çekilişlerde reroll yapılabilir.');
            }
        } else {
            if (cekilis.durum !== 'aktif') throw motorHatasi('CEKILIS_DURUM', 'Çekiliş artık aktif değil.');
            if (!zorla && cekilis.bitisZamani > Date.now()) {
                throw motorHatasi('CEKILIS_ERKEN', 'Çekilişin süresi henüz dolmadı.');
            }
        }

        const uygunlar = await uygunKatilimcilariGetir(connection, cekilis, reroll, adayIdleri);
        if (reroll && uygunlar.length === 0) {
            throw motorHatasi('CEKILIS_REROLL_ADAY', 'Reroll için sunucuda bulunan yeni bir katılımcı kalmadı.');
        }
        const secilecekAdet = reroll ? Math.max(1, pozitifTamSayi(rerollAdedi, 1)) : cekilis.kazananSayisi;
        const kazananlar = rastgeleSec(uygunlar.map(k => String(k.user_id)), secilecekAdet);
        if (kazananlar.length) {
            const yerTutucular = kazananlar.map(() => '?').join(', ');
            await connection.execute(
                `UPDATE cekilis_katilimcilari SET kazandi = TRUE WHERE cekilis_id = ? AND user_id IN (${yerTutucular})`,
                [cekilis.id, ...kazananlar]
            );
        }

        const sonuc = cekilis.sonuc && typeof cekilis.sonuc === 'object' ? cekilis.sonuc : { turlar: [] };
        if (!Array.isArray(sonuc.turlar)) sonuc.turlar = [];
        sonuc.turlar.push({ tur: reroll ? 'reroll' : 'ilk', zaman: Date.now(), kazananlar });
        await connection.execute(
            "UPDATE cekilisler SET durum = 'bitti', sonuc = ? WHERE id = ?",
            [JSON.stringify(sonuc), cekilis.id]
        );
        cekilis.durum = 'bitti';
        cekilis.sonuc = sonuc;
        return { cekilis, kazananlar, uygunSayisi: uygunlar.length, reroll };
    });
}

async function envanterOdulunuTeslimEt(cekilis, userId) {
    return db.withTransaction(async connection => {
        const [katilimcilar] = await connection.execute(
            `SELECT odul_teslim_edildi FROM cekilis_katilimcilari
             WHERE cekilis_id = ? AND user_id = ? AND kazandi = TRUE FOR UPDATE`,
            [cekilis.id, userId]
        );
        if (!katilimcilar[0] || katilimcilar[0].odul_teslim_edildi) return false;
        const odul = cekilis.odulVerisi || {};
        const esyaId = String(odul.esya_id || cekilis.odul || '');
        if (!esyaId) throw new Error('Çekiliş envanter ödülünün eşya kimliği eksik.');
        const motorTipi = String(odul.motor_tipi || (cekilis.odulTuru === 'kasa' ? 'kasa' : 'normal'));
        const isim = String(odul.isim || cekilis.odulAdi || esyaId).slice(0, 255);
        const esyaAyarlari = typeof odul.ayarlar === 'string'
            ? JSON.stringify(jsonOku(odul.ayarlar, {}))
            : JSON.stringify(odul.ayarlar || {});

        await connection.execute(
            `INSERT INTO envanter_sistemi
                (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
             VALUES (?, ?, ?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE miktar = miktar + 1`,
            [cekilis.guildId, userId, esyaId, motorTipi, isim, esyaAyarlari]
        );
        await connection.execute(
            'UPDATE cekilis_katilimcilari SET odul_teslim_edildi = TRUE WHERE cekilis_id = ? AND user_id = ?',
            [cekilis.id, userId]
        );
        return true;
    });
}

async function eskiOduluTeslimEt(client, cekilis, userId) {
    if (cekilis.odulTuru === 'para') {
        return db.withTransaction(async connection => {
            const [katilimcilar] = await connection.execute(
                `SELECT odul_teslim_edildi FROM cekilis_katilimcilari
                 WHERE cekilis_id = ? AND user_id = ? AND kazandi = TRUE FOR UPDATE`,
                [cekilis.id, userId]
            );
            if (!katilimcilar[0] || katilimcilar[0].odul_teslim_edildi) return false;
            await db.bakiyeEkle(connection, cekilis.guildId, userId, Number(cekilis.odul));
            await connection.execute(
                'UPDATE cekilis_katilimcilari SET odul_teslim_edildi = TRUE WHERE cekilis_id = ? AND user_id = ?',
                [cekilis.id, userId]
            );
            return true;
        });
    }

    const { guild } = await kanalGetir(client, cekilis);
    const rol = guild?.roles.cache.get(cekilis.odul)
        || await guild?.roles.fetch(cekilis.odul).catch(error => {
            console.warn('[UYARI - cekilisMotoru ödül rolü getirilemedi]', error.message);
            return null;
        });
    const uye = await guild?.members.fetch(userId).catch(error => {
        console.warn('[UYARI - cekilisMotoru kazanan üye getirilemedi]', error.message);
        return null;
    });
    if (!rol || !uye || !rol.editable || rol.managed || rol.permissions.has(PermissionsBitField.Flags.Administrator)) {
        throw new Error('Eski çekilişin rol ödülü veya kazanan üye yönetilebilir değil.');
    }
    await uye.roles.add(rol, `${cekilis.baslik} ödülü`);
    await db.pool.execute(
        'UPDATE cekilis_katilimcilari SET odul_teslim_edildi = TRUE WHERE cekilis_id = ? AND user_id = ? AND kazandi = TRUE',
        [cekilis.id, userId]
    );
    return true;
}

async function oduluTeslimEt(client, cekilis, userId) {
    if (cekilis.odulTuru === 'harici') return null;
    if (OTOMATIK_ENVANTER_ODULLERI.has(cekilis.odulTuru)) return envanterOdulunuTeslimEt(cekilis, userId);
    return eskiOduluTeslimEt(client, cekilis, userId);
}

async function odulleriTeslimEt(client, cekilis, kazananlar) {
    if (cekilis.odulTuru === 'harici') return [];
    const hatalar = [];
    for (const userId of kazananlar) {
        try {
            await oduluTeslimEt(client, cekilis, userId);
        } catch (error) {
            console.error(`[HATA - cekilisMotoru ödül teslimi:${cekilis.id}:${userId}]`, error);
            hatalar.push(userId);
            if (typeof client.hataRaporla === 'function') {
                await client.hataRaporla(error, {
                    guildId: cekilis.guildId,
                    userId,
                    komutEvent: `cekilis:${cekilis.id}:odul-teslimi`
                }).catch(raporHatasi => console.error('[HATA - çekiliş ödül hata raporu]', raporHatasi));
            }
        }
    }
    return hatalar;
}

async function sonucuDuyur(client, sonuc) {
    const { cekilis, kazananlar, reroll, teslimHatalari = [] } = sonuc;
    const { kanal } = await kanalGetir(client, cekilis);
    if (!kanal?.isTextBased() || typeof kanal.send !== 'function') return false;
    if (!reroll) {
        await cekilisMesajiniGuncelle(client, cekilis, 'bitti', kazananlar)
            .catch(error => console.error('[HATA - biten çekiliş mesajı güncellenemedi]', error));
    }
    if (!kazananlar.length) {
        await kanal.send({
            embeds: [new EmbedBuilder()
                .setColor('#95a5a6')
                .setTitle(`${EMOJILER.hediye} Çekiliş Sona Erdi`)
                .setDescription(`**${cekilis.baslik}** için katılımcı bulunamadı.`)
                .setTimestamp()],
            allowedMentions: { parse: [] }
        });
        return true;
    }

    const etiketler = kazananlar.map(id => `<@${id}>`).join(', ');
    await kanal.send({
        content: `${EMOJILER.hediye} ${etiketler}`,
        embeds: [sonucEmbediniOlustur(cekilis, kazananlar, reroll, teslimHatalari)],
        allowedMentions: { users: kazananlar, roles: [] }
    });
    return true;
}

async function cekilisiSonuclandir(client, cekilisId, secenekler = {}) {
    const anahtar = String(cekilisId);
    if (sonuclandirmaKilitleri.has(anahtar)) {
        throw motorHatasi('CEKILIS_ISLENIYOR', 'Çekiliş zaten sonuçlandırılıyor.');
    }
    sonuclandirmaKilitleri.add(anahtar);
    try {
        const sonuc = await sonucuHazirla(cekilisId, secenekler);
        sonuc.teslimHatalari = await odulleriTeslimEt(client, sonuc.cekilis, sonuc.kazananlar);
        await sonucuDuyur(client, sonuc);
        return sonuc;
    } finally {
        sonuclandirmaKilitleri.delete(anahtar);
    }
}

async function mesajIdIleReroll(client, mesajId, guildId) {
    if (!/^\d{16,22}$/.test(String(mesajId))) {
        throw motorHatasi('CEKILIS_MESAJ_ID', 'Geçerli bir Discord çekiliş mesajı ID’si girin.');
    }
    const [cekilisler] = await db.pool.execute(
        'SELECT * FROM cekilisler WHERE mesaj_id = ? AND guild_id = ? LIMIT 1',
        [mesajId, guildId]
    );
    const cekilis = cekilisiNormalizeEt(cekilisler[0]);
    if (!cekilis) throw motorHatasi('CEKILIS_YOK', 'Bu mesaj ID’sine ait bir çekiliş bulunamadı.');
    if (cekilis.durum !== 'bitti') {
        throw motorHatasi('CEKILIS_REROLL_DURUM', 'Yalnızca bitmiş çekilişlerde reroll yapılabilir.');
    }

    const [adaySatirlari] = await db.pool.execute(
        'SELECT user_id FROM cekilis_katilimcilari WHERE cekilis_id = ? AND kazandi = FALSE',
        [cekilis.id]
    );
    if (!adaySatirlari.length) {
        throw motorHatasi('CEKILIS_REROLL_ADAY', 'Önceki kazananlar dışında katılımcı kalmadı.');
    }

    const { guild } = await kanalGetir(client, cekilis);
    if (!guild) throw motorHatasi('CEKILIS_SUNUCU', 'Çekiliş sunucusuna erişilemiyor.');
    const karisikAdaylar = rastgeleSec(adaySatirlari.map(kayit => String(kayit.user_id)), adaySatirlari.length);
    let yeniAday = null;
    for (const userId of karisikAdaylar) {
        const uye = guild.members.cache.get(userId)
            || await guild.members.fetch(userId).catch(error => {
                console.warn('[UYARI - cekilisMotoru reroll üyesi getirilemedi]', error.message);
                return null;
            });
        if (uye) {
            yeniAday = userId;
            break;
        }
    }
    if (!yeniAday) throw motorHatasi('CEKILIS_REROLL_ADAY', 'Sunucuda bulunan yeni bir katılımcı kalmadı.');

    return cekilisiSonuclandir(client, cekilis.id, {
        reroll: true,
        guildId,
        adayIdleri: [yeniAday],
        rerollAdedi: 1
    });
}

async function cekilisiIptalEt(client, cekilisId, guildId) {
    const cekilis = await db.withTransaction(async connection => {
        const [cekilisler] = await connection.execute(
            'SELECT * FROM cekilisler WHERE id = ? AND guild_id = ? FOR UPDATE',
            [cekilisId, guildId]
        );
        const kayit = cekilisiNormalizeEt(cekilisler[0]);
        if (!kayit) throw motorHatasi('CEKILIS_YOK', 'Çekiliş bulunamadı.');
        if (kayit.durum !== 'aktif') throw motorHatasi('CEKILIS_DURUM', 'Yalnızca aktif çekilişler iptal edilebilir.');

        // Önceki sürümde ücret/eşya şartıyla oluşturulmuş aktif çekilişlerin güvenli iadeleri.
        const [katilimcilar] = await connection.execute(
            'SELECT user_id, katilim_verisi, iade_edildi FROM cekilis_katilimcilari WHERE cekilis_id = ? FOR UPDATE',
            [cekilisId]
        );
        for (const katilimci of katilimcilar) {
            if (katilimci.iade_edildi) continue;
            const katilimVerisi = jsonOku(katilimci.katilim_verisi, {});
            if (pozitifTamSayi(katilimVerisi.ucret)) {
                await db.bakiyeEkle(connection, kayit.guildId, katilimci.user_id, Number(katilimVerisi.ucret));
            }
            if (katilimVerisi.esya?.esya_id) {
                const esya = katilimVerisi.esya;
                await connection.execute(
                    `INSERT INTO envanter_sistemi
                        (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
                     VALUES (?, ?, ?, ?, ?, ?, 1)
                     ON DUPLICATE KEY UPDATE miktar = miktar + 1`,
                    [
                        kayit.guildId,
                        katilimci.user_id,
                        esya.esya_id,
                        esya.motor_tipi || 'normal',
                        esya.isim || esya.esya_id,
                        JSON.stringify(esya.ayarlar || {})
                    ]
                );
            }
            await connection.execute(
                'UPDATE cekilis_katilimcilari SET iade_edildi = TRUE WHERE cekilis_id = ? AND user_id = ?',
                [cekilisId, katilimci.user_id]
            );
        }
        await connection.execute("UPDATE cekilisler SET durum = 'iptal' WHERE id = ?", [cekilisId]);
        kayit.durum = 'iptal';
        return kayit;
    });

    await cekilisMesajiniGuncelle(client, cekilis, 'iptal')
        .catch(error => console.error('[HATA - iptal edilen çekiliş mesajı güncellenemedi]', error));
    const { kanal } = await kanalGetir(client, cekilis);
    if (kanal?.isTextBased()) {
        await kanal.send({ content: `${EMOJILER.ret} **${cekilis.baslik}** iptal edildi.`, allowedMentions: { parse: [] } });
    }
    return cekilis;
}

async function odulKaydiniCoz(connection, guildId, odulTuru, odulAdi) {
    if (odulTuru === 'harici') return { odul: odulAdi, odulAdi, odulVerisi: null };
    if (!OTOMATIK_ENVANTER_ODULLERI.has(odulTuru)) {
        throw motorHatasi('CEKILIS_ODUL_TURU', 'Desteklenmeyen çekiliş ödül türü.');
    }

    const kasaMi = odulTuru === 'kasa';
    const [satirlar] = await connection.execute(
        `SELECT esya_id, motor_tipi, isim, ayarlar
         FROM market_esyalari
         WHERE guild_id = ? AND isim = ?
           AND ${kasaMi ? "motor_tipi = 'kasa'" : "(motor_tipi IS NULL OR motor_tipi <> 'kasa')"}
         ORDER BY esya_id ASC
         LIMIT 2`,
        [guildId, odulAdi]
    );
    if (!satirlar.length) {
        throw motorHatasi(
            'CEKILIS_ODUL_YOK',
            kasaMi ? `**${odulAdi}** adında bir kasa bulunamadı.` : `**${odulAdi}** adında bir market eşyası bulunamadı.`
        );
    }
    if (satirlar.length > 1) {
        throw motorHatasi('CEKILIS_ODUL_BELIRSIZ', `**${odulAdi}** adı birden fazla kayıtta kullanılıyor.`);
    }

    const esya = satirlar[0];
    const odulVerisi = {
        esya_id: String(esya.esya_id),
        motor_tipi: esya.motor_tipi || 'normal',
        isim: String(esya.isim),
        ayarlar: jsonOku(esya.ayarlar, {})
    };
    return { odul: odulVerisi.esya_id, odulAdi: odulVerisi.isim, odulVerisi };
}

async function gerekliEsyaKaydiniCoz(connection, guildId, esyaAdi) {
    const [satirlar] = await connection.execute(
        `SELECT esya_id, isim
         FROM market_esyalari
         WHERE guild_id = ? AND isim = ?
         ORDER BY esya_id ASC
         LIMIT 2`,
        [guildId, esyaAdi]
    );
    if (!satirlar.length) {
        throw motorHatasi('CEKILIS_GEREKLI_ESYA_YOK', `**${esyaAdi}** adında bir envanter eşyası bulunamadı.`);
    }
    if (satirlar.length > 1) {
        throw motorHatasi('CEKILIS_GEREKLI_ESYA_BELIRSIZ', `**${esyaAdi}** adı birden fazla eşyada kullanılıyor.`);
    }
    return {
        esya_id: String(satirlar[0].esya_id),
        isim: String(satirlar[0].isim).slice(0, 255)
    };
}

function baslatanBilgisiniOlustur(interaction) {
    return {
        baslatanAdi: String(
            interaction.member?.displayName
            || interaction.user.globalName
            || interaction.user.username
        ).slice(0, 255),
        baslatanAvatarUrl: interaction.user?.displayAvatarURL?.({ extension: 'png', size: 256 }) || null
    };
}

async function cekilisOlustur(interaction, veri) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    if (!Number.isSafeInteger(veri.sureMs) || veri.sureMs < 10_000) {
        throw motorHatasi('CEKILIS_SURE', 'Geçersiz çekiliş süresi.');
    }
    if (!Number.isSafeInteger(veri.kazananSayisi) || veri.kazananSayisi < 1 || veri.kazananSayisi > 20) {
        throw motorHatasi('CEKILIS_KAZANAN', 'Kazanan sayısı 1 ile 20 arasında olmalıdır.');
    }

    const ayarlar = await db.veriyiGetir(interaction.guildId);
    const ayarKanali = ayarlar.cekilis_kanali
        ? interaction.guild.channels.cache.get(ayarlar.cekilis_kanali)
            || await interaction.guild.channels.fetch(ayarlar.cekilis_kanali).catch(error => {
                console.warn('[UYARI - cekilisMotoru ayarlı kanal getirilemedi]', error.message);
                return null;
            })
        : null;
    const kanal = ayarKanali?.isTextBased() && typeof ayarKanali.send === 'function' ? ayarKanali : interaction.channel;
    if (!kanal?.isTextBased() || typeof kanal.send !== 'function') {
        throw motorHatasi('CEKILIS_KANAL', 'Çekiliş mesajının gönderilebileceği bir metin kanalı bulunamadı.');
    }
    if (veri.gerekliRolId) {
        const gerekliRol = interaction.guild.roles.cache.get(veri.gerekliRolId)
            || await interaction.guild.roles.fetch(veri.gerekliRolId).catch(error => {
                console.warn('[UYARI - cekilisMotoru gerekli rol getirilemedi]', error.message);
                return null;
            });
        if (!gerekliRol || gerekliRol.id === interaction.guildId) {
            throw motorHatasi('CEKILIS_ROL', 'Gerekli rol artık mevcut değil veya kullanılamıyor.');
        }
    }

    const { baslatanAdi, baslatanAvatarUrl } = baslatanBilgisiniOlustur(interaction);
    const baslamaZamani = Date.now();
    const bitisZamani = baslamaZamani + veri.sureMs;
    const olusturulan = await db.withTransaction(async connection => {
        const odulAdi = String(veri.odulAdi || '').trim().slice(0, 255);
        if (!odulAdi) throw motorHatasi('CEKILIS_ODUL_ADI', 'Ödül adı boş olamaz.');
        const odulKaydi = await odulKaydiniCoz(connection, interaction.guildId, veri.odulTuru, odulAdi);
        const sayac = await db.ayarlariConnectionIleGuncelle(connection, interaction.guildId, guncel => {
            const mevcut = Number(guncel.cekilis_sayaci || 0);
            if (!Number.isSafeInteger(mevcut) || mevcut < 0 || mevcut >= Number.MAX_SAFE_INTEGER) {
                throw motorHatasi('CEKILIS_SAYAC', 'Çekiliş sayacı güvenli sınırların dışında.');
            }
            guncel.cekilis_sayaci = mevcut + 1;
            return guncel.cekilis_sayaci;
        });
        const baslik = veri.baslik?.trim()
            ? String(veri.baslik).trim().slice(0, 256)
            : `${EMOJILER.hediye} Çekiliş #${sayac}`;
        const gerekenEsya = veri.gerekenEsyaAdi
            ? await gerekliEsyaKaydiniCoz(connection, interaction.guildId, veri.gerekenEsyaAdi)
            : null;
        const minMesaj = Math.max(0, Number.parseInt(veri.minMesaj, 10) || 0);
        const sartlar = sartlariNormalizeEt({
            gerekli_rol: veri.gerekliRolId || null,
            gereken_esya: gerekenEsya,
            min_mesaj: minMesaj,
            mesaj_baslangic: minMesaj > 0 ? (veri.mesajBaslangic || baslamaZamani) : null,
            mesaj_bitis: minMesaj > 0 ? (veri.mesajBitis || null) : null
        });
        const [ekleme] = await connection.execute(
            `INSERT INTO cekilisler
                (mesaj_id, kanal_id, guild_id, baslatan_id, baslatan_adi, baslatan_avatar_url,
                 baslik, odul_turu, odul_adi, odul_miktari_veya_id, odul_verisi,
                 kazanan_sayisi, sartlar, bitis_zamani, durum)
             VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif')`,
            [
                kanal.id,
                interaction.guildId,
                interaction.user.id,
                baslatanAdi,
                baslatanAvatarUrl,
                baslik,
                veri.odulTuru,
                odulKaydi.odulAdi,
                odulKaydi.odul,
                odulKaydi.odulVerisi ? JSON.stringify(odulKaydi.odulVerisi) : null,
                veri.kazananSayisi,
                JSON.stringify(sartlar),
                bitisZamani
            ]
        );
        return cekilisiNormalizeEt({
            id: ekleme.insertId,
            mesaj_id: null,
            kanal_id: kanal.id,
            guild_id: interaction.guildId,
            baslatan_id: interaction.user.id,
            baslatan_adi: baslatanAdi,
            baslatan_avatar_url: baslatanAvatarUrl,
            baslik,
            odul_turu: veri.odulTuru,
            odul_adi: odulKaydi.odulAdi,
            odul_miktari_veya_id: odulKaydi.odul,
            odul_verisi: odulKaydi.odulVerisi,
            kazanan_sayisi: veri.kazananSayisi,
            sartlar,
            bitis_zamani: bitisZamani,
            durum: 'aktif',
            sonuc: null
        });
    });

    let mesaj = null;
    try {
        mesaj = await kanal.send({
            embeds: [cekilisEmbediniOlustur(olusturulan, { durum: 'aktif', katilimciSayisi: 0 })],
            components: [cekilisKatilButonuOlustur(olusturulan.id)],
            allowedMentions: { parse: [] }
        });
        await db.pool.execute('UPDATE cekilisler SET mesaj_id = ? WHERE id = ?', [mesaj.id, olusturulan.id]);
        olusturulan.mesajId = mesaj.id;
        aktifCekilisGuildleri.add(interaction.guildId);
        await yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} **${olusturulan.baslik}** başarıyla başlatıldı.\nYönetim ID: \`${olusturulan.id}\`${mesaj.url ? `\n${mesaj.url}` : ''}`,
            embeds: [],
            components: [],
            allowedMentions: { parse: [] }
        });
        return olusturulan;
    } catch (error) {
        console.error('[HATA - cekilisMotoru çekiliş oluşturma]', error);
        if (typeof mesaj?.delete === 'function') {
            await mesaj.delete().catch(temizlikHatasi => console.error('[HATA - çekiliş mesajı temizlenemedi]', temizlikHatasi));
        }
        await db.pool.execute('DELETE FROM cekilisler WHERE id = ?', [olusturulan.id])
            .catch(temizlikHatasi => console.error('[HATA - çekiliş DB kaydı temizlenemedi]', temizlikHatasi));
        throw error;
    }
}

function taslagiDogrula(interaction, token) {
    const taslak = cekilisTaslaklari.get(token);
    if (!taslak || taslak.sonaErme <= Date.now()) {
        cekilisTaslaklari.delete(token);
        throw motorHatasi('CEKILIS_KURULUM_SURE', 'Bu çekiliş taslağının süresi doldu. Komutu yeniden kullanın.');
    }
    if (taslak.guildId !== interaction.guildId || taslak.userId !== interaction.user.id) {
        throw motorHatasi('CEKILIS_KURULUM_SAHIP', 'Bu çekiliş taslağı size ait değil.');
    }
    return taslak;
}

function taslakPanelVerisi(taslak, bildirim = '') {
    return {
        content: bildirim || null,
        embeds: [taslakEmbediniOlustur(taslak)],
        components: kurulumButonlariniOlustur(taslak),
        allowedMentions: { parse: [] }
    };
}

async function taslakPaneliniGuncelle(interaction, taslak, bildirim = '') {
    return yanitSozlesmesi.yanitiDuzenle(interaction, taslakPanelVerisi(taslak, bildirim));
}

function metinGirdisi(customId, etiket, stil, zorunlu, maxLength, placeholder, deger = null) {
    const girdi = new TextInputBuilder()
        .setCustomId(customId)
        .setLabel(etiket)
        .setStyle(stil)
        .setRequired(zorunlu)
        .setMaxLength(maxLength)
        .setPlaceholder(placeholder);
    if (deger) girdi.setValue(String(deger).slice(0, maxLength));
    return new ActionRowBuilder().addComponents(girdi);
}

function kurulumModaliniOlustur(taslak, tur) {
    if (tur === 'sure') {
        return new ModalBuilder()
            .setCustomId(`cekilis_kurulum_sure_modal:${taslak.token}`)
            .setTitle('Süre ve Kazanan Ayarları')
            .addComponents(
                metinGirdisi('cekilis_sure', 'Çekiliş süresi', TextInputStyle.Short, true, 12, 'Örn: 10m, 2h, 3g', taslak.sureMetni),
                metinGirdisi('cekilis_kazanan', 'Kazanan sayısı', TextInputStyle.Short, true, 2, '1 ile 20 arasında', taslak.kazananSayisi)
            );
    }
    if (tur === 'detay') {
        return new ModalBuilder()
            .setCustomId(`cekilis_kurulum_detay_modal:${taslak.token}`)
            .setTitle('Çekiliş Detayları')
            .addComponents(
                metinGirdisi('cekilis_odul_adi', 'Ödül adı', TextInputStyle.Short, true, 255, 'Market/kasa tam adı veya özel ödül', taslak.odulAdi),
                metinGirdisi('cekilis_baslik', 'Özel başlık (isteğe bağlı)', TextInputStyle.Short, false, 256, 'Boşsa otomatik başlık kullanılır', taslak.baslik),
                metinGirdisi('cekilis_esya', 'Gerekli eşya (isteğe bağlı)', TextInputStyle.Short, false, 255, 'Envanterde bulunması gereken eşyanın tam adı', taslak.gerekenEsyaAdi)
            );
    }
    return new ModalBuilder()
        .setCustomId(`cekilis_kurulum_mesaj_modal:${taslak.token}`)
        .setTitle('Mesaj Şartı')
        .addComponents(
            metinGirdisi('cekilis_min_mesaj', 'Gerekli mesaj sayısı (isteğe bağlı)', TextInputStyle.Short, false, 7, 'Örn: 25', taslak.minMesaj),
            metinGirdisi('cekilis_mesaj_baslangic', 'Başlangıç tarihi (GG.AA.YYYY)', TextInputStyle.Short, false, 10, 'Boşsa çekiliş başlangıcı', taslak.mesajBaslangicMetni),
            metinGirdisi('cekilis_mesaj_bitis', 'Bitiş tarihi (GG.AA.YYYY)', TextInputStyle.Short, false, 10, 'Boşsa katılım anı', taslak.mesajBitisMetni)
        );
}

function tarihiCoz(metin, gunSonu = false) {
    const deger = String(metin || '').trim();
    if (!deger) return null;
    const eslesme = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(deger);
    if (!eslesme) return false;
    const gun = Number(eslesme[1]);
    const ay = Number(eslesme[2]);
    const yil = Number(eslesme[3]);
    if (yil < 2020 || yil > 2100) return false;
    const utcGun = Date.UTC(yil, ay - 1, gun);
    const dogrulama = new Date(utcGun);
    if (dogrulama.getUTCFullYear() !== yil || dogrulama.getUTCMonth() !== ay - 1 || dogrulama.getUTCDate() !== gun) {
        return false;
    }
    // GG.AA.YYYY değerleri Türkiye saatiyle (UTC+3) gün sınırlarına çevrilir.
    const turkiyeGunBaslangici = utcGun - (3 * 60 * 60 * 1000);
    return gunSonu ? turkiyeGunBaslangici + 86_400_000 - 1 : turkiyeGunBaslangici;
}

async function cekilisKurulumunuAc(interaction) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    for (const [token, taslak] of cekilisTaslaklari) {
        if (taslak.guildId === interaction.guildId && taslak.userId === interaction.user.id) {
            cekilisTaslaklari.delete(token);
        }
    }

    const token = randomBytes(18).toString('base64url');
    const taslak = {
        token,
        guildId: interaction.guildId,
        userId: interaction.user.id,
        kanalId: interaction.channelId,
        sonaErme: Date.now() + KURULUM_OMRU,
        isleniyor: false,
        sureMs: null,
        sureMetni: null,
        kazananSayisi: null,
        odulTuru: null,
        odulAdi: null,
        baslik: null,
        gerekliRolId: null,
        gerekenEsyaAdi: null,
        minMesaj: 0,
        mesajBaslangic: null,
        mesajBitis: null,
        mesajBaslangicMetni: null,
        mesajBitisMetni: null
    };
    cekilisTaslaklari.set(token, taslak);
    const temizleyici = setTimeout(() => cekilisTaslaklari.delete(token), KURULUM_OMRU);
    temizleyici.unref?.();
    return yanitSozlesmesi.yanitiDuzenle(interaction, taslakPanelVerisi(taslak));
}

async function kurulumModaliniGoster(interaction, tur, token) {
    const taslak = taslagiDogrula(interaction, token);
    if (taslak.isleniyor) {
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.kum_saati || EMOJILER.yukleniyor} Bu taslak şu anda işleniyor.`, flags: 64 });
    }
    // Discord modalı ilk interaction yanıtı olarak ister; burada deferUpdate kullanılamaz.
    return yanitSozlesmesi.modalGoster(interaction, kurulumModaliniOlustur(taslak, tur));
}

async function kurulumModaliniIsle(interaction, tur, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const taslak = taslagiDogrula(interaction, token);
    if (tur === 'sure') {
        const sureMetni = interaction.fields.getTextInputValue('cekilis_sure').trim();
        const sureMs = sureyiMsCevir(sureMetni);
        const kazananSayisi = Number.parseInt(interaction.fields.getTextInputValue('cekilis_kazanan').trim(), 10);
        if (!sureMs) {
            return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Süreyi \`10m\`, \`2h\` veya \`3g\` biçiminde girin.`);
        }
        if (!Number.isSafeInteger(kazananSayisi) || kazananSayisi < 1 || kazananSayisi > 20) {
            return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Kazanan sayısı 1 ile 20 arasında olmalıdır.`);
        }
        taslak.sureMs = sureMs;
        taslak.sureMetni = sureMetni.toLowerCase();
        taslak.kazananSayisi = kazananSayisi;
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.onay} Süre ve kazanan sayısı güncellendi.`);
    }

    if (tur === 'detay') {
        const odulAdi = interaction.fields.getTextInputValue('cekilis_odul_adi').trim().slice(0, 255);
        const baslik = interaction.fields.getTextInputValue('cekilis_baslik').trim().slice(0, 256);
        const gerekenEsyaAdi = interaction.fields.getTextInputValue('cekilis_esya').trim().slice(0, 255);
        if (!odulAdi) return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Ödül adı boş olamaz.`);
        try {
            const cozulmusOdul = taslak.odulTuru
                ? await odulKaydiniCoz(db.pool, interaction.guildId, taslak.odulTuru, odulAdi)
                : null;
            const cozulmusEsya = gerekenEsyaAdi
                ? await gerekliEsyaKaydiniCoz(db.pool, interaction.guildId, gerekenEsyaAdi)
                : null;
            taslak.odulAdi = cozulmusOdul?.odulAdi || odulAdi;
            taslak.baslik = baslik || null;
            taslak.gerekenEsyaAdi = cozulmusEsya?.isim || null;
            return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.onay} Çekiliş detayları güncellendi.`);
        } catch (error) {
            if (!String(error.code || '').startsWith('CEKILIS_')) throw error;
            return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} ${error.message}`);
        }
    }

    const minMesajMetni = interaction.fields.getTextInputValue('cekilis_min_mesaj').trim();
    const baslangicMetni = interaction.fields.getTextInputValue('cekilis_mesaj_baslangic').trim();
    const bitisMetni = interaction.fields.getTextInputValue('cekilis_mesaj_bitis').trim();
    if (!minMesajMetni) {
        if (baslangicMetni || bitisMetni) {
            return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Tarih aralığı kullanmak için gerekli mesaj sayısını da girin.`);
        }
        taslak.minMesaj = 0;
        taslak.mesajBaslangic = null;
        taslak.mesajBitis = null;
        taslak.mesajBaslangicMetni = null;
        taslak.mesajBitisMetni = null;
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.onay} Mesaj şartı kaldırıldı.`);
    }

    const minMesaj = Number.parseInt(minMesajMetni, 10);
    if (!/^\d+$/.test(minMesajMetni) || !Number.isSafeInteger(minMesaj) || minMesaj < 1 || minMesaj > 1_000_000) {
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Gerekli mesaj sayısı 1 ile 1.000.000 arasında olmalıdır.`);
    }
    const baslangic = tarihiCoz(baslangicMetni, false);
    const bitis = tarihiCoz(bitisMetni, true);
    if (baslangic === false || bitis === false) {
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Tarihleri \`GG.AA.YYYY\` biçiminde girin.`);
    }
    if (baslangic && bitis && baslangic > bitis) {
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Başlangıç tarihi bitiş tarihinden sonra olamaz.`);
    }
    taslak.minMesaj = minMesaj;
    taslak.mesajBaslangic = baslangic || null;
    taslak.mesajBitis = bitis || null;
    taslak.mesajBaslangicMetni = baslangicMetni || null;
    taslak.mesajBitisMetni = bitisMetni || null;
    return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.onay} Mesaj şartı güncellendi.`);
}

async function kurulumSeciminiIsle(interaction, tur, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const taslak = taslagiDogrula(interaction, token);
    if (taslak.isleniyor) {
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.yukleniyor} Bu taslak şu anda işleniyor.`);
    }

    if (tur === 'rol') {
        const rolId = interaction.values?.[0] || null;
        if (rolId === interaction.guildId) {
            return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} \`@everyone\` gerekli rol olarak kullanılamaz.`);
        }
        if (rolId) {
            const rol = interaction.guild.roles.cache.get(rolId)
                || await interaction.guild.roles.fetch(rolId).catch(error => {
                    console.warn('[UYARI - cekilisMotoru taslak rolü getirilemedi]', error.message);
                    return null;
                });
            if (!rol) return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Seçilen rol artık bu sunucuda bulunmuyor.`);
        }
        taslak.gerekliRolId = rolId;
        return taslakPaneliniGuncelle(interaction, taslak, rolId ? `${EMOJILER.onay} Gerekli rol güncellendi.` : `${EMOJILER.onay} Rol şartı kaldırıldı.`);
    }

    const odulTuru = interaction.values?.[0];
    if (!['market', 'kasa', 'harici'].includes(odulTuru)) {
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.ret} Geçersiz ödül türü seçildi.`);
    }
    taslak.odulTuru = odulTuru;
    if (taslak.odulAdi) {
        try {
            const odulKaydi = await odulKaydiniCoz(db.pool, interaction.guildId, odulTuru, taslak.odulAdi);
            taslak.odulAdi = odulKaydi.odulAdi;
        } catch (error) {
            if (!String(error.code || '').startsWith('CEKILIS_')) throw error;
            taslak.odulAdi = null;
            return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.uyari} Ödül türü seçildi; ancak ödül adını düzeltmelisiniz: ${error.message}`);
        }
    }
    return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.onay} Ödül türü güncellendi.`);
}

async function kurulumuIptalEt(interaction, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    taslagiDogrula(interaction, token);
    cekilisTaslaklari.delete(token);
    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${EMOJILER.ret} Çekiliş kurulumu iptal edildi. Veritabanına herhangi bir kayıt yazılmadı.`,
        embeds: [],
        components: []
    });
}

async function kurulumuBaslat(interaction, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const taslak = taslagiDogrula(interaction, token);
    const eksikler = [];
    if (!taslak.sureMs) eksikler.push('süre');
    if (!taslak.kazananSayisi) eksikler.push('kazanan sayısı');
    if (!taslak.odulTuru || !taslak.odulAdi) eksikler.push('ödül');
    if (eksikler.length) {
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.uyari} Önce şu alanları tamamlayın: **${eksikler.join(', ')}**.`);
    }
    if (taslak.isleniyor) {
        return taslakPaneliniGuncelle(interaction, taslak, `${EMOJILER.yukleniyor} Bu çekiliş zaten başlatılıyor.`);
    }

    taslak.isleniyor = true;
    try {
        const ayarlar = await db.veriyiGetir(interaction.guildId);
        if (!modulYetkisiVar(interaction, ayarlar, 'cekilis')) {
            cekilisTaslaklari.delete(token);
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('cekilis'), embeds: [], components: [] });
        }
        const cekilis = await cekilisOlustur(interaction, {
            sureMs: taslak.sureMs,
            kazananSayisi: taslak.kazananSayisi,
            odulTuru: taslak.odulTuru,
            odulAdi: taslak.odulAdi,
            baslik: taslak.baslik,
            gerekliRolId: taslak.gerekliRolId,
            gerekenEsyaAdi: taslak.gerekenEsyaAdi,
            minMesaj: taslak.minMesaj,
            mesajBaslangic: taslak.mesajBaslangic,
            mesajBitis: taslak.mesajBitis
        });
        cekilisTaslaklari.delete(token);
        return cekilis;
    } catch (error) {
        console.error('[HATA - cekilisMotoru kurulum başlatma]', error);
        taslak.isleniyor = false;
        if (!String(error.code || '').startsWith('CEKILIS_') && typeof interaction.client.hataRaporla === 'function') {
            await interaction.client.hataRaporla(error, {
                guildId: interaction.guildId,
                userId: interaction.user.id,
                komutEvent: 'cekilis:kurulum-baslat'
            }).catch(raporHatasi => console.error('[HATA - çekiliş kurulum hata raporu]', raporHatasi));
        }
        const mesaj = String(error.code || '').startsWith('CEKILIS_')
            ? `${EMOJILER.ret} ${error.message}`
            : `${EMOJILER.ret} Çekiliş başlatılamadı. Taslak korunuyor; tekrar deneyebilirsiniz.`;
        return taslakPaneliniGuncelle(interaction, taslak, mesaj);
    }
}

async function etkilesimiIsle(interaction) {
    const customId = interaction.customId || '';
    const kurulumEslesmesi = interaction.isButton?.() ? KURULUM_ID_DESENI.exec(customId) : null;
    const modalEslesmesi = interaction.isModalSubmit?.() ? KURULUM_MODAL_DESENI.exec(customId) : null;
    const secimEslesmesi = (interaction.isStringSelectMenu?.() || interaction.isRoleSelectMenu?.())
        ? KURULUM_SECIM_DESENI.exec(customId)
        : null;
    if (kurulumEslesmesi || modalEslesmesi || secimEslesmesi) {
        try {
            if (modalEslesmesi) {
                return await kurulumModaliniIsle(interaction, modalEslesmesi[1], modalEslesmesi[2]);
            }
            if (secimEslesmesi) {
                return await kurulumSeciminiIsle(interaction, secimEslesmesi[1], secimEslesmesi[2]);
            }
            const [, tur, token] = kurulumEslesmesi;
            if (['sure', 'detay', 'mesaj'].includes(tur)) return await kurulumModaliniGoster(interaction, tur, token);
            if (tur === 'baslat') return await kurulumuBaslat(interaction, token);
            return await kurulumuIptalEt(interaction, token);
        } catch (error) {
            console.error(`[HATA - cekilisMotoru bekleyen ödül:${cekilis.id}]`, error);
            if (!String(error.code || '').startsWith('CEKILIS_KURULUM_')) throw error;
            const payload = { content: `${EMOJILER.ret} ${error.message}`, embeds: [], components: [], flags: 64 };
            if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, payload);
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, payload);
        }
    }

    if (!interaction.isButton?.()) return false;
    const eslesme = CEKILIS_ID_DESENI.exec(customId);
    if (!eslesme) return false;
    if (eslesme[1] === 'katil') return katilimIsle(interaction, eslesme[2]);
    if (eslesme[1] === 'cik') return cikisIsle(interaction, eslesme[2], eslesme[3]);
    return katilimcilariListele(interaction, eslesme[2]);
}

async function bekleyenOdulleriTeslimEt(client) {
    const [satirlar] = await db.pool.execute(
        `SELECT c.*, p.user_id
         FROM cekilisler c
         INNER JOIN cekilis_katilimcilari p ON p.cekilis_id = c.id
         WHERE c.durum = 'bitti'
           AND c.odul_turu IN ('market', 'kasa', 'para', 'rol')
           AND p.kazandi = TRUE
           AND p.odul_teslim_edildi = FALSE`
    );
    for (const satir of satirlar) {
        const cekilis = cekilisiNormalizeEt(satir);
        try {
            await oduluTeslimEt(client, cekilis, String(satir.user_id));
        } catch (error) {
            if (typeof client.hataRaporla === 'function') {
                await client.hataRaporla(error, {
                    guildId: cekilis.guildId,
                    userId: satir.user_id,
                    komutEvent: `cekilis:${cekilis.id}:bekleyen-odul`
                }).catch(raporHatasi => console.error('[HATA - çekiliş bekleyen ödül raporu]', raporHatasi));
            }
        }
    }
}

async function cekilisleriTara(client) {
    const [cekilisler] = await db.pool.execute(
        "SELECT id FROM cekilisler WHERE durum = 'aktif' AND bitis_zamani <= ? ORDER BY bitis_zamani ASC LIMIT 20",
        [Date.now()]
    );
    for (const cekilis of cekilisler) {
        try {
            await cekilisiSonuclandir(client, String(cekilis.id));
        } catch (error) {
            if (error.code === 'CEKILIS_ISLENIYOR' || error.code === 'CEKILIS_DURUM') continue;
            console.error(`[HATA - cekilisMotoru otomatik sonuç:${cekilis.id}]`, error);
            if (typeof client.hataRaporla === 'function') {
                await client.hataRaporla(error, { komutEvent: `cekilis:${cekilis.id}:otomatik-sonuc` })
                    .catch(raporHatasi => console.error('[HATA - çekiliş otomatik sonuç raporu]', raporHatasi));
            }
        }
    }
}

async function mesajAktivitesiKaydet(message) {
    if (!message?.guild?.id || !message.author?.id || message.author.bot || !message.id) return false;
    if (!aktifCekilisGuildleri.has(String(message.guild.id))) return false;
    const zaman = Number(message.createdTimestamp) || Date.now();
    const [sonuc] = await db.pool.execute(
        `INSERT IGNORE INTO cekilis_mesaj_kayitlari
            (mesaj_id, guild_id, user_id, mesaj_zamani)
         VALUES (?, ?, ?, ?)`,
        [message.id, message.guild.id, message.author.id, zaman]
    );
    return sonuc.affectedRows === 1;
}
async function sesAktivitesiKaydet() {}

async function baslat(client) {
    const [aktifGuildler] = await db.pool.execute("SELECT DISTINCT guild_id FROM cekilisler WHERE durum = 'aktif'");
    aktifCekilisGuildleri.clear();
    for (const satir of aktifGuildler) aktifCekilisGuildleri.add(String(satir.guild_id));
    await bekleyenOdulleriTeslimEt(client);
    await cekilisleriTara(client);
    if (!tarayiciBaslatildi) {
        tarayiciBaslatildi = true;
        setInterval(() => {
            void cekilisleriTara(client).catch(error => {
                if (typeof client.hataRaporla === 'function') {
                    return client.hataRaporla(error, { komutEvent: 'cekilis:periyodik-tarama' });
                }
            });
        }, TARAMA_ARALIGI).unref();
    }
    if (!odulTeslimTarayicisiBaslatildi) {
        odulTeslimTarayicisiBaslatildi = true;
        setInterval(() => {
            void bekleyenOdulleriTeslimEt(client).catch(error => {
                if (typeof client.hataRaporla === 'function') {
                    return client.hataRaporla(error, { komutEvent: 'cekilis:bekleyen-odul-taramasi' });
                }
            });
        }, ODUL_TESLIM_ARALIGI).unref();
    }
    return aktifGuildler.length;
}

module.exports = {
    baslat,
    cekilisKurulumunuAc,
    cekilisOlustur,
    cekilisiSonuclandir,
    mesajIdIleReroll,
    cekilisiIptalEt,
    etkilesimiIsle,
    mesajAktivitesiKaydet,
    sesAktivitesiKaydet,
    sureyiMsCevir,
    sartlariNormalizeEt,
    katilimciUygunMu,
    cekilisiNormalizeEt,
    cekilisEmbediniOlustur,
    sonucEmbediniOlustur,
    odulMetni,
    oduluTeslimEt,
    odulKaydiniCoz,
    sonucuDuyur,
    aktifCekilisGuildleri,
    cekilisTaslaklari,
    taslakEmbediniOlustur,
    taslakPanelVerisi
};
