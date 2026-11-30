const yanitSozlesmesi = require('./interactionGuvenligi.js');
const { randomBytes } = require('node:crypto');
const {
    ActionRowBuilder,
    AttachmentBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    ModalBuilder,
    StringSelectMenuBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const db = require('./veritabani.js');
const {
    KATEGORILER,
    HAZIR_TEMALAR,
    temaJsonGetir,
    jsonuDogrula,
    ornekJsonGetir,
    ornekVeriOlustur,
    tasarimiOlustur
} = require('./jsonGorselMotoru.js');
const { modulYetkisiVar, erisimRedMesaji } = require('./yonetimYetkisi.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');

const TASLAK_OMRU = 15 * 60_000;
const AZAMI_TASLAK = 250;
const taslaklar = new Map();
const KATEGORI_SECIM_DESENI = /^gorsel_studyo_json_kategori:([A-Za-z0-9_-]{16})$/;
const TEMA_SECIM_DESENI = /^gorsel_studyo_tema:([A-Za-z0-9_-]{16}):(rank|hosgeldin)$/;
const JSON_AC_DESENI = /^gorsel_studyo_json_ac:([A-Za-z0-9_-]{16}):(rank|hosgeldin)$/;
const MODAL_DESENI = /^gorsel_studyo_json_modal:([A-Za-z0-9_-]{16}):(rank|hosgeldin)$/;
const ISLEM_DESENI = /^gorsel_studyo_json_(onay|iptal):([A-Za-z0-9_-]{16})$/;
const GERI_DESENI = /^gorsel_studyo_json_geri:([A-Za-z0-9_-]{16})$/;

function ideHatasi(kod, mesaj) {
    const hata = new Error(mesaj);
    hata.code = kod;
    return hata;
}

function yanitla(interaction, payload) {
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, payload);
    return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { ...payload, flags: 64 });
}

function hatayiArkaPlandaRaporla(interaction, error, komutEvent) {
    void Promise.resolve().then(() => interaction.client?.hataRaporla?.(error, {
            guildId: interaction.guildId,
            userId: interaction.user?.id,
            komutEvent
        })).catch(raporHatasi => console.error('[HATA - gorselStudyo hata raporu]', raporHatasi));
}

function eskiTaslaklariTemizle() {
    const simdi = Date.now();
    for (const [token, taslak] of taslaklar) {
        if (taslak.sonaErme <= simdi) taslaklar.delete(token);
    }
    while (taslaklar.size >= AZAMI_TASLAK) taslaklar.delete(taslaklar.keys().next().value);
}

function taslakOlustur(interaction, ayarlar, seciliKategori = null) {
    eskiTaslaklariTemizle();
    for (const [token, taslak] of taslaklar) {
        if (taslak.guildId === interaction.guildId && taslak.userId === interaction.user.id) taslaklar.delete(token);
    }
    const token = randomBytes(12).toString('base64url');
    const taslak = {
        token,
        guildId: interaction.guildId,
        userId: interaction.user.id,
        sonaErme: Date.now() + TASLAK_OMRU,
        seciliKategori,
        json: null,
        onizlemeHazir: false,
        isleniyor: false,
        kayitliJsonlar: {
            rank: ayarlar.gorsel_json?.rank || null,
            hosgeldin: ayarlar.gorsel_json?.hosgeldin || null,
            seviye_atlama: ayarlar.gorsel_json?.seviye_atlama || null
        }
    };
    taslaklar.set(token, taslak);
    const zamanlayici = setTimeout(() => taslaklar.delete(token), TASLAK_OMRU);
    zamanlayici.unref?.();
    return taslak;
}

function taslagiDogrula(interaction, token) {
    const taslak = taslaklar.get(token);
    if (!taslak || taslak.sonaErme <= Date.now()) {
        taslaklar.delete(token);
        throw ideHatasi('GORSEL_IDE_SURE', 'Görsel IDE oturumunun süresi doldu. Komutu yeniden kullanın.');
    }
    if (taslak.guildId !== interaction.guildId || taslak.userId !== interaction.user.id) {
        throw ideHatasi('GORSEL_IDE_SAHIP', 'Bu Görsel IDE oturumu size ait değil.');
    }
    return taslak;
}

function kategoriEtiketi(kategori) {
    return KATEGORILER[kategori]?.ad || 'Kategori seçilmedi';
}

function kategoriDegiskenleri(kategori) {
    if (kategori === 'rank') return 'isim, avatar, seviye, xp, hedefXp, sira, genislik, yukseklik';
    if (kategori === 'hosgeldin') return 'isim, avatar, sunucuAdi, uyeSayisi, genislik, yukseklik';
    if (kategori === 'seviye_atlama') return 'isim, avatar, yeniSeviye, eskiSeviye, genislik, yukseklik';
    return 'Kategori seçtiğinizde kullanılabilir alanlar burada gösterilir.';
}

function anaPanelVerisi(taslak, bildirim = '') {
    const secili = taslak.seciliKategori;
    const boyut = secili ? KATEGORILER[secili] : null;
    const kayitDurumlari = Object.entries(KATEGORILER).filter(([k]) => k !== 'seviye_atlama')
        .map(([kategori, ayar]) => `${taslak.kayitliJsonlar[kategori] ? `${EMOJILER.aktif} Özel JSON kayıtlı` : `${EMOJILER.kapali} Varsayılan tasarım`} • **${ayar.ad}:** ${ayar.genislik}×${ayar.yukseklik}`)
        .join('\n');
    const embed = new EmbedBuilder()
        .setColor('#8b5cf6')
        .setTitle(`${EMOJILER.parilti} Yukiora Görsel JSON Editörü`)
        .setDescription([
            'Özel görselinizi güvenli JSON komutlarıyla hazırlayın. Buradaki metin hiçbir zaman kod olarak çalıştırılmaz.',
            '',
            kayitDurumlari,
            '',
            `**Seçili kategori:** ${secili ? kategoriEtiketi(secili) : 'Henüz seçilmedi'}`,
            boyut ? `**Sabit çözünürlük:** ${boyut.genislik}×${boyut.yukseklik}` : null,
            secili ? `**Kullanılabilir etiketler:** \`${kategoriDegiskenleri(secili)}\`` : null,
            '',
            'Desteklenen işlemler: `arkaplan`, `metin`, `avatar`, `xp_bari`.',
            'Tuval boyutu sabittir; bilinmeyen işlemler ve geçersiz değerler kaydedilmez.'
        ].filter(Boolean).join('\n'))
        .setFooter({ text: 'Yukiora Tech' });

    const kategoriMenusu = new StringSelectMenuBuilder()
        .setCustomId(`gorsel_studyo_json_kategori:${taslak.token}`)
        .setPlaceholder('Bir görsel kategorisi seçin')
        .addOptions(
            { label: 'Rank / Seviye Kartı', value: 'rank', emoji: btnEmoji(EMOJILER.tac_teal), description: '1000×300', default: secili === 'rank' },
            { label: 'Hoş Geldin Görseli', value: 'hosgeldin', emoji: btnEmoji(EMOJILER.el_salla), description: '1024×450', default: secili === 'hosgeldin' },
        );
    const altButonlar = [
        new ButtonBuilder()
            .setCustomId(`gorsel_studyo_json_ac:${taslak.token}:${secili || 'rank'}`)
            .setLabel('JSON Editörünü Aç')
            .setEmoji(btnEmoji(EMOJILER.cark))
            .setStyle(ButtonStyle.Primary)
            .setDisabled(!secili),
        new ButtonBuilder()
            .setCustomId(`gorsel_studyo_json_geri:${taslak.token}`)
            .setLabel('Geri')
            .setEmoji(btnEmoji(EMOJILER.sol_ok))
            .setStyle(ButtonStyle.Secondary)
    ];

    const components = [
        new ActionRowBuilder().addComponents(kategoriMenusu)
    ];

    if (secili) {
        components.push(
            new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(`gorsel_studyo_tema:${taslak.token}:${secili}`)
                    .setPlaceholder(`${kategoriEtiketi(secili)} için Hazır Tema Uygula...`)
                    .addOptions(
                        Object.entries(HAZIR_TEMALAR).map(([id, t]) => ({
                            label: t.ad,
                            value: id,
                            emoji: btnEmoji(t.emoji),
                            description: `${t.ad} hazır tasarımını önizler.`
                        }))
                    )
            )
        );
    }

    components.push(new ActionRowBuilder().addComponents(...altButonlar));
    return {
        content: bildirim || null,
        embeds: [embed],
        components,
        attachments: [],
        allowedMentions: { parse: [] }
    };
}

function kodModaliniOlustur(taslak, kategori) {
    const mevcutJson = taslak.kayitliJsonlar[kategori] || ornekJsonGetir(kategori);
    const kodAlani = new TextInputBuilder()
        .setCustomId('gorsel_json_girdi')
        .setLabel(`${kategoriEtiketi(kategori)} JSON komutları`.slice(0, 45))
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMinLength(10)
        .setMaxLength(4000)
        .setPlaceholder('[{"islem":"arkaplan","renk":"#111827"}]')
        .setValue(mevcutJson.slice(0, 4000));
    return new ModalBuilder()
        .setCustomId(`gorsel_studyo_json_modal:${taslak.token}:${kategori}`)
        .setTitle(`Görsel IDE • ${kategoriEtiketi(kategori)}`.slice(0, 45))
        .addComponents(new ActionRowBuilder().addComponents(kodAlani));
}

function onizlemeVerisi(taslak, png) {
    const kategori = taslak.seciliKategori;
    const boyut = KATEGORILER[kategori];
    const embed = new EmbedBuilder()
        .setColor('#57f287')
        .setTitle(`${EMOJILER.onay} JSON Önizlemesi Hazır`)
        .setDescription([
            `**Kategori:** ${kategoriEtiketi(kategori)}`,
            `**Sabit çözünürlük:** ${boyut.genislik}×${boyut.yukseklik}`,
            '**Komut biçimi:** Güvenli JSON dizisi',
            '',
            'JSON komutları başarıyla çizildi. Kaydetmeden önce önizlemeyi kontrol edin.'
        ].join('\n'))
        .setImage(`attachment://gorsel-ide-${kategori}.png`);
    return {
        content: null,
        embeds: [embed],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`gorsel_studyo_json_ac:${taslak.token}:${kategori}`)
                .setLabel('JSON’u Düzenle')
                .setEmoji(btnEmoji(EMOJILER.cark))
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`gorsel_studyo_json_onay:${taslak.token}`)
                .setLabel('Tasarımı Onayla ve Kaydet')
                .setEmoji(btnEmoji(EMOJILER.onay))
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`gorsel_studyo_json_iptal:${taslak.token}`)
                .setLabel('İptal Et')
                .setEmoji(btnEmoji(EMOJILER.ret))
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId(`gorsel_studyo_json_geri:${taslak.token}`)
                .setLabel('Geri')
                .setEmoji(btnEmoji(EMOJILER.sol_ok))
                .setStyle(ButtonStyle.Secondary)
        )],
        attachments: [],
        files: [new AttachmentBuilder(png, { name: `gorsel-ide-${kategori}.png` })],
        allowedMentions: { parse: [] }
    };
}

async function erisimBilgisiniGetir(interaction, seciliKategori) {
    const ayarlar = await db.veriyiGetir(interaction.guildId);
    const gerekliModul = seciliKategori === 'hosgeldin'
        ? 'hosgeldin'
        : seciliKategori === 'rank'
            ? 'seviye'
            : 'gorsel';
    if (!modulYetkisiVar(interaction, ayarlar, gerekliModul)) {
        await yanitla(interaction, { content: erisimRedMesaji(gerekliModul), embeds: [], components: [] });
        return null;
    }
    return { ayarlar };
}

async function panelAc(interaction, seciliKategori = null) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    if (seciliKategori && !['rank', 'hosgeldin'].includes(seciliKategori)) return yanitla(interaction, { content: 'Seviye atlama bildirimi yalnızca metin kullanır.' });
    const erisim = await erisimBilgisiniGetir(interaction, seciliKategori);
    if (!erisim) return null;
    const taslak = taslakOlustur(interaction, erisim.ayarlar, seciliKategori);
    return yanitSozlesmesi.yanitiDuzenle(interaction, anaPanelVerisi(taslak));
}

async function paneliGoster(interaction, seciliKategori = null) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    return panelAc(interaction, seciliKategori);
}

async function kodModaliniGoster(interaction, token, kategori) {
    const taslak = taslagiDogrula(interaction, token);
    if (taslak.isleniyor) return yanitla(interaction, { content: 'Taslak şu anda işleniyor.', flags: 64 });
    taslak.seciliKategori = kategori;
    taslak.onizlemeHazir = false;
    taslak.json = null;
    return yanitSozlesmesi.modalGoster(interaction, kodModaliniOlustur(taslak, kategori));
}

async function kategoriyiSec(interaction, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const kategori = interaction.values?.[0];
    taslagiDogrula(interaction, token);
    if (!(await erisimBilgisiniGetir(interaction, kategori))) return null;
    if (!['rank', 'hosgeldin'].includes(kategori)) throw ideHatasi('GORSEL_IDE_KATEGORI', 'Geçersiz görsel kategorisi seçildi.');
    const taslak = taslagiDogrula(interaction, token);
    if (taslak.isleniyor) return yanitla(interaction, { content: 'Taslak şu anda işleniyor.', flags: 64 });
    taslak.seciliKategori = kategori;
    taslak.onizlemeHazir = false;
    taslak.json = null;
    return yanitSozlesmesi.yanitiDuzenle(interaction, anaPanelVerisi(taslak));
}

async function koduOnizle(interaction, token, kategori) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const taslak = taslagiDogrula(interaction, token);
    if (taslak.isleniyor) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.kum_saati || EMOJILER.yukleniyor} Bu tasarım zaten işleniyor.` });
    taslak.onizlemeHazir = false;
    taslak.json = null;
    taslak.isleniyor = true;
    try {
        if (!(await erisimBilgisiniGetir(interaction, kategori))) return null;
        const json = interaction.fields.getTextInputValue('gorsel_json_girdi');
        const temizJson = JSON.stringify(jsonuDogrula(json));
        const avatarUrl = interaction.user?.displayAvatarURL?.({ extension: 'png', size: 256 }) || null;
        const png = await tasarimiOlustur({ kategori, json: temizJson, veri: ornekVeriOlustur(kategori, avatarUrl), avatarUrl });
        taslak.seciliKategori = kategori;
        taslak.json = temizJson;
        taslak.onizlemeHazir = true;
        taslak.kayitliJsonlar[kategori] = temizJson;
        taslak.isleniyor = false;
        return yanitSozlesmesi.yanitiDuzenle(interaction, onizlemeVerisi(taslak, png));
    } catch (error) {
        console.error(`[HATA - sistemler/gorselStudyo.js:onizleme:${kategori}]`, error);
        taslak.isleniyor = false;
        const kullaniciHatasi = String(error.code || '').startsWith('GORSEL_JSON_');
        const yanit = await yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} ${kullaniciHatasi ? error.message : 'Önizleme güvenli biçimde durduruldu.'}`,
            embeds: [],
            components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`gorsel_studyo_json_ac:${token}:${kategori}`).setLabel('JSON’u Düzenle').setEmoji(btnEmoji(EMOJILER.cark)).setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`gorsel_studyo_json_iptal:${token}`).setLabel('İptal Et').setEmoji(btnEmoji(EMOJILER.ret)).setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId(`gorsel_studyo_json_geri:${token}`).setLabel('Geri').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
            )],
            attachments: []
        });
        if (!kullaniciHatasi) hatayiArkaPlandaRaporla(interaction, error, `gorsel-json:onizleme:${kategori}`);
        return yanit;
    } finally {
        taslak.isleniyor = false;
    }
}

async function tasarimiKaydet(interaction, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const taslak = taslagiDogrula(interaction, token);
    if (!taslak.onizlemeHazir || !taslak.json || !taslak.seciliKategori) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Kaydedilebilecek başarılı bir önizleme bulunmuyor.` });
    }
    if (taslak.isleniyor) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.yukleniyor} Tasarım şu anda işleniyor.` });
    taslak.isleniyor = true;
    try {
        if (!['rank', 'hosgeldin'].includes(taslak.seciliKategori)) throw ideHatasi('GORSEL_IDE_KATEGORI', 'Bu kategori düzenlenemez.');
        if (!(await erisimBilgisiniGetir(interaction, taslak.seciliKategori))) { taslak.isleniyor = false; return null; }
        jsonuDogrula(taslak.json);
        await db.ayarlariGuncelle(interaction.guildId, ayarlar => {
            const modul = taslak.seciliKategori === 'hosgeldin' ? 'hosgeldin' : 'seviye';
            if (!modulYetkisiVar(interaction, ayarlar, modul)) throw ideHatasi('GORSEL_IDE_YETKI', erisimRedMesaji(modul));
            ayarlar.gorsel_json ??= { rank: null, hosgeldin: null, seviye_atlama: null };
            ayarlar.gorsel_json[taslak.seciliKategori] = taslak.json;
        });
        const kategori = taslak.seciliKategori;
        taslaklar.delete(token);
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} **${kategoriEtiketi(kategori)}** tasarımı kaydedildi ve canlı sisteme bağlandı.`,
            embeds: [], components: [], attachments: [], files: []
        });
    } catch (error) {
        console.error('[HATA - sistemler/gorselStudyo.js:kaydet]', error);
        taslak.isleniyor = false;
        if (String(error.code || '').startsWith('GORSEL_IDE_')) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} ${error.message}` });
        throw error;
    }
}

async function anaMenuyeDon(interaction, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    taslagiDogrula(interaction, token);
    taslaklar.delete(token);
    const ayarlarKomutu = interaction.client?.commands?.get('ayarlar');
    if (!ayarlarKomutu?.paneliOlustur) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Ayarlar ana menüsü şu anda oluşturulamadı.`, embeds: [], components: [], attachments: [] });
    }
    const ayarlar = await db.veriyiGetir(interaction.guildId);
    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        ...ayarlarKomutu.paneliOlustur(ayarlar, interaction),
        content: null,
        attachments: [],
        files: []
    });
}

async function temaUygula(interaction, token, kategori) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    const temaId = interaction.values?.[0];
    const taslak = taslagiDogrula(interaction, token);
    const json = temaJsonGetir(temaId, kategori);
    if (!json) return null;
    taslak.seciliKategori = kategori;
    taslak.json = json;
    taslak.onizlemeHazir = true;
    taslak.kayitliJsonlar[kategori] = json;
    const avatarUrl = interaction.user?.displayAvatarURL?.({ extension: 'png', size: 256 }) || null;
    const png = await tasarimiOlustur({ kategori, json, veri: ornekVeriOlustur(kategori, avatarUrl), avatarUrl });
    return yanitSozlesmesi.yanitiDuzenle(interaction, onizlemeVerisi(taslak, png));
}

async function iptalEt(interaction, token) {
    if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
    taslagiDogrula(interaction, token);
    taslaklar.delete(token);
    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${EMOJILER.ret} Görsel IDE oturumu iptal edildi. Hiçbir değişiklik kaydedilmedi.`,
        embeds: [], components: [], attachments: [], files: []
    });
}

async function etkilesimiIsle(interaction) {
    const id = String(interaction.customId || '');
    try {
        const kategoriSecimi = interaction.isStringSelectMenu?.() ? KATEGORI_SECIM_DESENI.exec(id) : null;
        if (kategoriSecimi) return await kategoriyiSec(interaction, kategoriSecimi[1]);
        const temaSecimi = interaction.isStringSelectMenu?.() ? TEMA_SECIM_DESENI.exec(id) : null;
        if (temaSecimi) return await temaUygula(interaction, temaSecimi[1], temaSecimi[2]);
        const jsonAc = interaction.isButton?.() ? JSON_AC_DESENI.exec(id) : null;
        if (jsonAc) return await kodModaliniGoster(interaction, jsonAc[1], jsonAc[2]);
        const modal = interaction.isModalSubmit?.() ? MODAL_DESENI.exec(id) : null;
        if (modal) return await koduOnizle(interaction, modal[1], modal[2]);
        const islem = interaction.isButton?.() ? ISLEM_DESENI.exec(id) : null;
        if (islem) return islem[1] === 'onay'
            ? await tasarimiKaydet(interaction, islem[2])
            : await iptalEt(interaction, islem[2]);
        const geri = interaction.isButton?.() ? GERI_DESENI.exec(id) : null;
        if (geri) return await anaMenuyeDon(interaction, geri[1]);

        return yanitla(interaction, {
            content: `${EMOJILER.ret} Bu görsel editörü etkileşimi artık geçerli değil. Paneli yeniden açın.`,
            embeds: [], components: [], attachments: []
        });
    } catch (error) {
        const beklenen = String(error.code || '').startsWith('GORSEL_IDE_') || String(error.code || '').startsWith('GORSEL_JSON_');
        const yanit = await yanitla(interaction, {
            content: `${EMOJILER.ret} ${beklenen ? error.message : 'Görsel IDE işlemi güvenli biçimde durduruldu.'}`,
            embeds: [], components: [], attachments: []
        });
        if (!beklenen) hatayiArkaPlandaRaporla(interaction, error, `gorsel-json:${id}`);
        return yanit;
    }
}

module.exports = { panelAc, paneliGoster, etkilesimiIsle, taslaklar, anaPanelVerisi, kodModaliniOlustur };
