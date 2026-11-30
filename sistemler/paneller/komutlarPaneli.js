'use strict';

const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const yanitSozlesmesi = require('../interactionGuvenligi.js');
const db = require('../veritabani.js');

const SAYFA_BOYUTU = 7;

const KATEGORI_METADATASI = {
    ozet: {
        id: 'ozet',
        ad: 'Tüm Üye & Eğlence Komutları',
        kisaAd: 'Genel Bakış',
        emoji: EMOJILER.yukiora_anim || EMOJILER.yukiora_logo || EMOJILER.tac_teal,
        renk: '#8B5CF6'
    },
    sosyal: {
        id: 'sosyal',
        ad: 'Sosyal, Etkileşim & İlişki',
        kisaAd: 'Sosyal',
        emoji: EMOJILER.sosyal_saril || EMOJILER.yuzuk,
        renk: '#EC4899'
    },
    ekonomi: {
        id: 'ekonomi',
        ad: 'Ekonomi, Profil, Seviye & Borsa',
        kisaAd: 'Ekonomi & Profil',
        emoji: EMOJILER.para || EMOJILER.cuzdan,
        renk: '#22C55E'
    },
    casino: {
        id: 'casino',
        ad: 'Casino & Şans Masaları',
        kisaAd: 'Casino',
        emoji: EMOJILER.chip_altin || EMOJILER.slot,
        renk: '#F59E0B'
    },
    macera: {
        id: 'macera',
        ad: 'Maden, Balık, Çiftlik & Macera',
        kisaAd: 'Macera',
        emoji: EMOJILER.elmas || EMOJILER.maden,
        renk: '#38BDF8'
    },
    genel: {
        id: 'genel',
        ad: 'Genel & Topluluk Araçları',
        kisaAd: 'Genel',
        emoji: EMOJILER.cark || EMOJILER.kurulum,
        renk: '#6366F1'
    }
};

// Varsayılan zenginleştirme meta verileri (ek olarak komut dosyasının kendi fields'ları önceliklidir)
const VARSAYILAN_ORNEK_VE_KATEGORI = {
    // Casino
    bj: { kat: 'casino', usage: 'bj <bahis/all>' },
    blackjack: { kat: 'casino', usage: 'bj <bahis/all>' },
    rulet: { kat: 'casino', usage: 'rulet <bahis/all> [renk]' },
    slot: { kat: 'casino', usage: 'slot <bahis/all>' },
    mayintarlasi: { kat: 'casino', usage: 'mayintarlasi <bahis/all> [bomba]' },
    rusruleti: { kat: 'casino', usage: 'rusruleti' },
    yazitura: { kat: 'casino', usage: 'yazitura <bahis/all> [yazı/tura]' },
    duello: { kat: 'casino', usage: 'duello <@üye> <bahis/all>' },
    kumarhane: { kat: 'casino', usage: 'kumarhane' },
    kazikazan: { kat: 'casino', usage: 'kazikazan' },
    // Macera
    maden: { kat: 'macera', usage: 'maden' },
    balik: { kat: 'macera', usage: 'balik' },
    ciftlik: { kat: 'macera', usage: 'ciftlik' },
    soygun: { kat: 'macera', usage: 'soygun' },
    eglence: { kat: 'macera', usage: 'eglence' },
    // Ekonomi & Profil & Seviye
    profil: { kat: 'ekonomi', usage: 'profil [@üye]' },
    rank: { kat: 'ekonomi', usage: 'rank [@üye]' },
    top: { kat: 'ekonomi', usage: 'top [chat/ses/para]' },
    gunluk: { kat: 'ekonomi', usage: 'gunluk' },
    gonder: { kat: 'ekonomi', usage: 'gonder <@üye> <miktar>' },
    envanter: { kat: 'ekonomi', usage: 'envanter [@üye]' },
    market: { kat: 'ekonomi', usage: 'market' },
    sat: { kat: 'ekonomi', usage: 'sat <eşya/hepsi> [adet]' },
    borsa: { kat: 'ekonomi', usage: 'borsa [al/sat/cuzdan]' },
    portfoy: { kat: 'ekonomi', usage: 'portfoy [@üye]' },
    borsapaneli: { kat: 'ekonomi', usage: 'borsapaneli' },
    // Genel
    yardim: { kat: 'genel', usage: 'yardim' },
    ping: { kat: 'genel', usage: 'ping' },
    botbilgi: { kat: 'genel', usage: 'botbilgi' },
    dogrula: { kat: 'genel', usage: 'dogrula' },
    renkpaleti: { kat: 'genel', usage: 'renkpaleti' },
    rolbilgilendirme: { kat: 'genel', usage: 'rolbilgilendirme' },
    sistem: { kat: 'genel', usage: 'sistem' }
};

function safeEmojiObj(e) {
    if (!e) return undefined;
    if (typeof e === 'object' && e.id) return { id: e.id, animated: Boolean(e.animated) };
    return undefined;
}

function getPrefixMotoruSafe() {
    try {
        return require('../prefixKomutMotoru.js');
    } catch {
        return { PREFIX: '.', TAKMA_ADLAR: {} };
    }
}

/**
 * client.commands üzerinden üye/eğlence/genel komutlarını otomatik olarak tarar,
 * alias haritasını (TAKMA_ADLAR + komut.aliases) birleştirir.
 */
function komutlariDinamikTopla(client) {
    const { TAKMA_ADLAR } = getPrefixMotoruSafe();
    const tersAliasHaritasi = new Map();
    for (const [alias, target] of Object.entries(TAKMA_ADLAR || {})) {
        if (!tersAliasHaritasi.has(target)) tersAliasHaritasi.set(target, new Set());
        if (alias !== target) tersAliasHaritasi.get(target).add(alias);
    }

    const kategoriler = {
        sosyal: [],
        ekonomi: [],
        casino: [],
        macera: [],
        genel: []
    };

    const gorulenKomutlar = new Set();
    const rawValues = client?.commands ? [...client.commands.values()] : [];

    if (rawValues.length === 0) {
        for (const [ad, meta] of Object.entries(VARSAYILAN_ORNEK_VE_KATEGORI)) {
            if (ad === 'blackjack' || !kategoriler[meta.kat]) continue;
            const aliases = [...(tersAliasHaritasi.get(ad) || [])];
            kategoriler[meta.kat].push({
                ad,
                aciklama: `${ad} komutu.`,
                kullanim: meta.usage || ad,
                aliases
            });
        }
        for (const ad of ['op', 'saril', 'sev', 'tokat', 'dans', 'oldur', 'isir', 'cuddle', 'yumruk', 'agla', 'kahve', 'uyu']) {
            kategoriler.sosyal.push({
                ad,
                aciklama: `${ad} sosyal etkileşim komutu.`,
                kullanim: `${ad} [@üye]`,
                aliases: [...(tersAliasHaritasi.get(ad) || [])]
            });
        }
    }

    for (const cmd of rawValues) {
        if (!cmd) continue;
        const ad = (cmd.name || cmd.data?.name || '').toLowerCase();
        if (!ad || gorulenKomutlar.has(ad)) continue;
        gorulenKomutlar.add(ad);

        // Moderasyon & cekilis admin komutlarını üye yardımından ayır (Yetkili Masası'ndan erişilir)
        const hamKategori = String(cmd.category || cmd.kategori || '').toLowerCase();
        if (hamKategori === 'moderasyon' || hamKategori === 'cekilis') continue;
        if (cmd.data?.default_member_permissions) continue;

        const meta = VARSAYILAN_ORNEK_VE_KATEGORI[ad];
        let hedefKat = meta?.kat || (kategoriler[hamKategori] ? hamKategori : 'genel');
        if (hamKategori === 'sosyal') hedefKat = 'sosyal';

        const aliasSet = new Set(tersAliasHaritasi.get(ad) || []);
        if (Array.isArray(cmd.aliases)) {
            for (const a of cmd.aliases) {
                if (a && a.toLowerCase() !== ad) aliasSet.add(a.toLowerCase());
            }
        }

        const aciklama = cmd.description || cmd.data?.description || 'Açıklama bulunmuyor.';
        const hamKullanim = String(cmd.usage || meta?.usage || ad).trim();
        const kullanim = (hamKullanim === ad || hamKullanim.startsWith(`${ad} `))
            ? hamKullanim
            : `${ad} ${hamKullanim}`.trim();

        kategoriler[hedefKat].push({
            ad,
            aciklama,
            kullanim,
            aliases: [...aliasSet]
        });
    }

    // Sosyal veya diğer kategorileri alfabetik sırala
    for (const k of Object.keys(kategoriler)) {
        kategoriler[k].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    }

    return kategoriler;
}

/**
 * Dinamik, kategorili ve sayfalamalı Yardım & Komutlar Paneli
 */
function komutlarPaneliOlustur(seciliKategori = 'ozet', sayfa = 1, clientOrInteraction = null, customPrefix = null) {
    const client = clientOrInteraction?.commands ? clientOrInteraction : clientOrInteraction?.client || null;
    const prefix = customPrefix || getPrefixMotoruSafe().PREFIX || '.';

    let normKat = String(seciliKategori || 'ozet').toLowerCase();
    if (!KATEGORI_METADATASI[normKat]) {
        if (['moderasyon', 'guvenlik', 'etkilesim', 'partner'].includes(normKat)) normKat = 'ozet';
        else if (normKat === 'seviye') normKat = 'ekonomi';
        else normKat = 'ozet';
    }

    const dinamikKategoriler = komutlariDinamikTopla(client);
    const kategoriMeta = KATEGORI_METADATASI[normKat] || KATEGORI_METADATASI.ozet;

    const embed = new EmbedBuilder()
        .setColor(kategoriMeta.renk)
        .setTitle(`${kategoriMeta.emoji} Yukiora • Komut & Yardım Rehberi`)
        .setTimestamp()
        .setFooter({ text: `Yukiora Tech • Aktif Prefix: ${prefix}` });

    const bilesenler = [];

    // Select Menu
    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('komutlar_kategori_secim')
            .setPlaceholder('Görüntülemek istediğiniz kategoriyi seçin...')
            .addOptions([
                {
                    label: 'Genel Bakış (Tüm Kategoriler)',
                    value: 'ozet',
                    description: 'Sistemdeki aktif tüm üye ve eğlence kategorilerinin özeti.',
                    emoji: safeEmojiObj(EMOJILER.tac_teal || EMOJILER.tac1),
                    default: normKat === 'ozet'
                },
                {
                    label: `Sosyal & Etkileşim (${dinamikKategoriler.sosyal.length})`,
                    value: 'sosyal',
                    description: 'Öp, sarıl, tokat, öldür, ısır, yumruk, dans, ağla, evlilik...',
                    emoji: safeEmojiObj(EMOJILER.yuzuk),
                    default: normKat === 'sosyal'
                },
                {
                    label: `Ekonomi, Profil & Seviye (${dinamikKategoriler.ekonomi.length})`,
                    value: 'ekonomi',
                    description: 'Profil, rank, günlük ödül, envanter, market ve borsa.',
                    emoji: safeEmojiObj(EMOJILER.para || EMOJILER.cuzdan),
                    default: normKat === 'ekonomi'
                },
                {
                    label: `Casino & Şans (${dinamikKategoriler.casino.length})`,
                    value: 'casino',
                    description: 'Blackjack, Rulet, Slot, Mayın Tarlası, Düello...',
                    emoji: safeEmojiObj(EMOJILER.chip_altin),
                    default: normKat === 'casino'
                },
                {
                    label: `Maden, Balık & Çiftlik (${dinamikKategoriler.macera.length})`,
                    value: 'macera',
                    description: 'Madencilik, balıkçılık, fantastik çiftçilik ve soygun.',
                    emoji: safeEmojiObj(EMOJILER.elmas),
                    default: normKat === 'macera'
                },
                {
                    label: `Genel & Araçlar (${dinamikKategoriler.genel.length})`,
                    value: 'genel',
                    description: 'Yardım, ping, botbilgi, doğrulama, renk paleti...',
                    emoji: safeEmojiObj(EMOJILER.cark),
                    default: normKat === 'genel'
                },
                {
                    label: 'Yetkili Masası (.ayarlar)',
                    value: 'ayarlar_paneli',
                    description: 'Yönetici & moderatör paneli (yalnızca yetkililer).',
                    emoji: safeEmojiObj(EMOJILER.admin || EMOJILER.cark),
                    default: false
                }
            ])
    );
    bilesenler.push(selectMenu);

    if (normKat === 'ozet') {
        const toplamKomut = Object.values(dinamikKategoriler).reduce((acc, l) => acc + l.length, 0);
        const kutular = [
            { id: 'sosyal', baslik: `${KATEGORI_METADATASI.sosyal.emoji} Sosyal & Etkileşim (${dinamikKategoriler.sosyal.length})` },
            { id: 'ekonomi', baslik: `${KATEGORI_METADATASI.ekonomi.emoji} Ekonomi, Profil & Seviye (${dinamikKategoriler.ekonomi.length})` },
            { id: 'casino', baslik: `${KATEGORI_METADATASI.casino.emoji} Casino & Şans Masaları (${dinamikKategoriler.casino.length})` },
            { id: 'macera', baslik: `${KATEGORI_METADATASI.macera.emoji} Maden, Balık & Çiftlik (${dinamikKategoriler.macera.length})` },
            { id: 'genel', baslik: `${KATEGORI_METADATASI.genel.emoji} Genel & Araçlar (${dinamikKategoriler.genel.length})` }
        ];

        const ozetSatirlari = kutular.map(k => {
            const liste = dinamikKategoriler[k.id] || [];
            const ornekler = liste.slice(0, 12).map(c => `\`${prefix}${c.ad}\``).join(', ');
            const fazla = liste.length > 12 ? ` *+${liste.length - 12} daha*` : '';
            return `### ${k.baslik}\n> ${ornekler || 'Komut bulunamadı.'}${fazla}`;
        });

        embed.setDescription([
            `### ${EMOJILER.yukiora_anim || EMOJILER.mavi_ates} Yukiora Komut & Yardım Rehberi (${toplamKomut} Komut)`,
            `Tüm komutlar yalnızca **\`${prefix}\`** prefix'i ile çalışır. Menüden kategori seçerek sayfa sayfa açıklamaları, örnek kullanımları ve TR/EN takma adları inceleyebilirsiniz.`,
            '',
            ...ozetSatirlari,
            '',
            `${EMOJILER.kalkan || ''} **Yetkili Masası:** Moderasyon ve yönetim komutları yetki gerektirir; \`${prefix}ayarlar\` panelinden veya aşağıdaki yeşil butondan erişilir.`
        ].join('\n'));
    } else {
        const liste = dinamikKategoriler[normKat] || [];
        const toplamSayfa = Math.max(1, Math.ceil(liste.length / SAYFA_BOYUTU));
        const gecerliSayfa = Math.max(1, Math.min(toplamSayfa, Number(sayfa) || 1));
        const baslangic = (gecerliSayfa - 1) * SAYFA_BOYUTU;
        const dilim = liste.slice(baslangic, baslangic + SAYFA_BOYUTU);

        const komutSatirlari = dilim.map(cmd => {
            const kullanim = `\`${prefix}${cmd.kullanim}\``;
            const aliasMetni = cmd.aliases.length > 0
                ? `\n> ${EMOJILER.sag_ok || EMOJILER.nokta_beyaz} *Takma Adlar:* ${cmd.aliases.slice(0, 6).map(a => `\`${prefix}${a}\``).join(', ')}`
                : '';
            return `**${kullanim}**\n> ${EMOJILER.nokta_beyaz || '•'} ${cmd.aciklama}${aliasMetni}`;
        }).join('\n\n');

        embed.setDescription(
            `### ${kategoriMeta.emoji} ${kategoriMeta.ad} (${liste.length} Komut)\n` +
            `Sayfa **${gecerliSayfa}/${toplamSayfa}** • Örnek kullanım ve alternatif takma adlar listelenmektedir.\n\n` +
            (komutSatirlari || 'Bu kategoride henüz komut bulunmuyor.')
        );

        // Sayfalama Butonları Satırı
        const bPrev = btnEmoji('ui.previous') || btnEmoji(EMOJILER.sol_ok);
        const bNext = btnEmoji('ui.next') || btnEmoji(EMOJILER.sag_ok);
        const bHome = btnEmoji('ui.home') || btnEmoji(EMOJILER.tac_teal);

        const prevBtn = new ButtonBuilder()
            .setCustomId(`komutlar_sayfa:${normKat}:${Math.max(1, gecerliSayfa - 1)}`)
            .setLabel('Önceki')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(gecerliSayfa <= 1);
        if (bPrev) prevBtn.setEmoji(bPrev);

        const nextBtn = new ButtonBuilder()
            .setCustomId(`komutlar_sayfa:${normKat}:${Math.min(toplamSayfa, gecerliSayfa + 1)}`)
            .setLabel('Sonraki')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(gecerliSayfa >= toplamSayfa);
        if (bNext) nextBtn.setEmoji(bNext);

        const homeBtn = new ButtonBuilder()
            .setCustomId('komutlar_nav:ozet')
            .setLabel('Ana Menü')
            .setStyle(ButtonStyle.Secondary);
        if (bHome) homeBtn.setEmoji(bHome);

        const sayfaSatiri = new ActionRowBuilder().addComponents(
            prevBtn,
            new ButtonBuilder()
                .setCustomId(`komutlar_sayfa_bilgi:${normKat}:${gecerliSayfa}`)
                .setLabel(`Sayfa ${gecerliSayfa} / ${toplamSayfa}`)
                .setStyle(ButtonStyle.Primary)
                .setDisabled(true),
            nextBtn,
            homeBtn
        );
        bilesenler.push(sayfaSatiri);
    }

    // Kategori Hızlı Erişim Butonları
    const bSosyal = btnEmoji(EMOJILER.yuzuk);
    const bEko = btnEmoji(EMOJILER.para || EMOJILER.cuzdan);
    const bCasino = btnEmoji(EMOJILER.chip_altin);
    const bMacera = btnEmoji(EMOJILER.elmas);
    const bStaff = btnEmoji('security.shield') || btnEmoji(EMOJILER.kalkan);

    const btnSos = new ButtonBuilder().setCustomId('komutlar_nav:sosyal').setLabel('Sosyal').setStyle(normKat === 'sosyal' ? ButtonStyle.Primary : ButtonStyle.Secondary);
    if (bSosyal) btnSos.setEmoji(bSosyal);
    const btnEko = new ButtonBuilder().setCustomId('komutlar_nav:ekonomi').setLabel('Ekonomi').setStyle(normKat === 'ekonomi' ? ButtonStyle.Primary : ButtonStyle.Secondary);
    if (bEko) btnEko.setEmoji(bEko);
    const btnCas = new ButtonBuilder().setCustomId('komutlar_nav:casino').setLabel('Casino').setStyle(normKat === 'casino' ? ButtonStyle.Primary : ButtonStyle.Secondary);
    if (bCasino) btnCas.setEmoji(bCasino);
    const btnMac = new ButtonBuilder().setCustomId('komutlar_nav:macera').setLabel('Macera').setStyle(normKat === 'macera' ? ButtonStyle.Primary : ButtonStyle.Secondary);
    if (bMacera) btnMac.setEmoji(bMacera);
    const btnAdm = new ButtonBuilder().setCustomId('komutlar_nav:ayarlar_paneli').setLabel('Yetkili (.ayarlar)').setStyle(ButtonStyle.Success);
    if (bStaff) btnAdm.setEmoji(bStaff);

    const rowNav = new ActionRowBuilder().addComponents(btnSos, btnEko, btnCas, btnMac, btnAdm);
    bilesenler.push(rowNav);

    return {
        embeds: [embed],
        components: bilesenler
    };
}

/**
 * .komutlar / .yardim Paneli Buton & Select Menü Etkileşim Yöneticisi
 */
async function etkilesimiIsle(interaction) {
    let kategori = 'ozet';
    let sayfa = 1;

    if (interaction.isStringSelectMenu() && interaction.customId === 'komutlar_kategori_secim') {
        kategori = interaction.values[0] || 'ozet';
    } else if (interaction.isButton() && interaction.customId.startsWith('komutlar_nav:')) {
        kategori = interaction.customId.split(':')[1] || 'ozet';
    } else if (interaction.isButton() && interaction.customId.startsWith('komutlar_sayfa:')) {
        const parts = interaction.customId.split(':');
        kategori = parts[1] || 'ozet';
        sayfa = Number(parts[2]) || 1;
    }

    if (kategori === 'ayarlar_paneli') {
        const { herhangiBirModulYetkisiVar, yoneticiMi } = require('../yonetimYetkisi.js');
        const ayarlar = await db.veriyiGetir(interaction.guildId);
        if (!herhangiBirModulYetkisiVar(interaction, ayarlar) && !yoneticiMi(interaction)) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret || '❌'} **Yetkisiz Erişim!**\n> Moderasyon, güvenlik ve sunucu yönetim modülleri üye komutlarından ayrılmıştır.\n> Bu araçlara yalnızca sunucu yetkilileri \`.ayarlar\` paneli üzerinden erişebilir.`,
                flags: 64
            });
        }
        const ayarlarKomutu = require('../../komutlar/moderasyon/ayarlar.js');
        const panel = ayarlarKomutu.paneliOlustur(ayarlar, interaction);
        const bGeri = btnEmoji(EMOJILER.tac_teal || EMOJILER.tac1);
        const donButonu = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('komutlar_nav:ozet')
                .setLabel('Komut Paneline Dön')
                .setStyle(ButtonStyle.Secondary)
        );
        if (bGeri) donButonu.components[0].setEmoji(bGeri);

        panel.components = panel.components || [];
        panel.components.push(donButonu);
        if (!interaction.deferred && !interaction.replied) {
            return await yanitSozlesmesi.guvenliMesajGuncelle(interaction, panel);
        }
        return await yanitSozlesmesi.yanitiDuzenle(interaction, panel);
    }

    let prefix = '.';
    try {
        const ayarlar = await db.veriyiGetir(interaction.guildId);
        if (ayarlar?.prefix && typeof ayarlar.prefix === 'string') prefix = ayarlar.prefix.trim();
    } catch {}

    const panelVerisi = komutlarPaneliOlustur(kategori, sayfa, interaction.client, prefix);

    if (!interaction.deferred && !interaction.replied) {
        await yanitSozlesmesi.guvenliMesajGuncelle(interaction, panelVerisi);
    } else {
        await yanitSozlesmesi.yanitiDuzenle(interaction, panelVerisi);
    }
}

module.exports = {
    KATEGORI_METADATASI,
    KOMUT_KATEGORILERI: KATEGORI_METADATASI,
    komutlarPaneliOlustur,
    etkilesimiIsle
};
