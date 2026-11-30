'use strict';

/**
 * Yukiora Bot - İnteraktif Developer Portal Emoji & Paket Yönetim Paneli
 * Menülü, butonlu, modallı ve doğrudan web linki destekli tam arayüz.
 */

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const yanitSozlesmesi = require('./interactionGuvenligi.js');
const { EMOJILER, emojiKaydet, emojiSil, btnEmoji } = require('./emojiler.js');
const { tumBarSegmentleriniUret, TEMALAR } = require('./barUreteci.js');

// emoji.gg Paketleri ve Emojileri Önbelleği (1 saat TTL)
let packsCache = null;
let packsSonGuncelleme = 0;
let emojisCache = null;
let emojisSonGuncelleme = 0;
const linkPacksCache = new Map(); // Link ile çekilen web paketleri
const CACHE_SURESI = 60 * 60 * 1000;

async function packVerileriniGetir() {
    const simdi = Date.now();
    if (packsCache && (simdi - packsSonGuncelleme < CACHE_SURESI)) {
        return packsCache;
    }
    const res = await fetch('https://emoji.gg/api/packs');
    if (!res.ok) throw new Error(`emoji.gg packs API yanıt vermedi (${res.status})`);
    const data = await res.json();
    packsCache = Array.isArray(data) ? data : [];
    packsSonGuncelleme = simdi;
    return packsCache;
}

async function emojiGgVerileriniGetir() {
    const simdi = Date.now();
    if (emojisCache && (simdi - emojisSonGuncelleme < CACHE_SURESI)) {
        return emojisCache;
    }
    const res = await fetch('https://emoji.gg/api');
    if (!res.ok) throw new Error(`emoji.gg API yanıt vermedi (${res.status})`);
    const data = await res.json();
    emojisCache = Array.isArray(data) ? data : [];
    emojisSonGuncelleme = simdi;
    return emojisCache;
}

/**
 * Doğrudan Emoji.gg web sayfasından paket bilgilerini ve emojilerini kazır (Scraper).
 * Örn: https://emoji.gg/pack/538902-slots-packs# veya 538902-slots-packs
 */
async function paketLinkiniAyristirVeGetir(girdi) {
    let slug = girdi.trim()
        .replace(/^https?:\/\/(?:www\.)?(?:emoji\.gg|discordemoji\.com)\/pack\//i, '')
        .replace(/#.*$/, '')
        .replace(/\/.*$/, '')
        .trim();

    if (!slug) throw new Error('Geçersiz paket bağlantısı veya kodu.');

    const url = `https://emoji.gg/pack/${slug}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Emoji.gg sayfası bulunamadı (${res.status})`);
    const html = await res.text();

    const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i) || html.match(/<title>([^<]+)<\/title>/i);
    const packName = titleMatch ? titleMatch[1].replace(/\s*-\s*Emoji Pack/i, '').trim() : slug;

    const descMatch = html.match(/<meta property="og:description" content="([^"]+)"/i);
    const description = descMatch ? descMatch[1].trim() : 'Emoji.gg web paketi.';

    const listingStart = html.indexOf('listing-preview');
    const searchHtml = listingStart !== -1 ? html.slice(listingStart, listingStart + 20000) : html;

    const regex = /https?:\/\/cdn\d?\.emoji\.gg\/emojis\/([0-9a-zA-Z_\-]+)\.(png|gif|webp|jpg)/g;
    const matches = [...searchHtml.matchAll(regex)];
    const emojis = [];
    const seen = new Set();

    for (const m of matches) {
        const fullUrl = m[0];
        const filename = `${m[1]}.${m[2]}`;
        if (!seen.has(fullUrl) && !filename.includes('play-store') && !filename.includes('logo') && !filename.includes('icon')) {
            seen.add(fullUrl);
            emojis.push({
                url: fullUrl,
                filename,
                name: m[1]
            });
        }
    }

    if (emojis.length === 0) {
        throw new Error('Bu sayfada yüklenebilir emoji bulunamadı.');
    }

    const pack = {
        id: slug,
        slug,
        name: packName,
        description,
        amount: emojis.length,
        emojis, // Array of emoji objects
        isLinkPack: true
    };

    linkPacksCache.set(slug, pack);
    return pack;
}

function ismiDuzenle(hamIsim) {
    if (!hamIsim) return 'emoji_' + Math.floor(Math.random() * 89999 + 10000);
    let temiz = hamIsim.toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 32);
    if (temiz.length < 2) temiz = temiz.padEnd(2, '_');
    return temiz;
}

function emojiAyristir(girdi) {
    if (!girdi || typeof girdi !== 'string') return null;
    const temiz = girdi.trim();
    const tagMatch = temiz.match(/^<(a)?:([a-zA-Z0-9_]+):([0-9]{17,21})>$/);
    if (tagMatch) {
        return { animated: Boolean(tagMatch[1]), name: tagMatch[2], id: tagMatch[3] };
    }
    const cdnMatch = temiz.match(/cdn\.discordapp\.com\/emojis\/([0-9]{17,21})\.(gif|png|webp|jpg)/i);
    if (cdnMatch) {
        return { animated: cdnMatch[2].toLowerCase() === 'gif', name: `emoji_${cdnMatch[1].slice(-6)}`, id: cdnMatch[1] };
    }
    const idMatch = temiz.match(/^([0-9]{17,21})$/);
    if (idMatch) {
        return { animated: null, name: `emoji_${idMatch[1].slice(-6)}`, id: idMatch[1] };
    }
    return null;
}

/**
 * ANA DASHBOARD MENÜSÜ
 */
async function anaMenu(interaction, guncellemeMi = false) {
    const client = interaction.client;
    const emojis = client.application?.emojis?.fetch ? await client.application.emojis.fetch().catch(() => client.application.emojis.cache) : (client.application?.emojis?.cache || new Map());
    const animasyonluSayisi = [...(emojis?.values ? emojis.values() : [])].filter(e => e.animated).length;
    const statikSayisi = (emojis.size || 0) - animasyonluSayisi;

    const barVarMi = Boolean(
        EMOJILER.bar_sol_dolu &&
        EMOJILER.bar_orta_dolu &&
        EMOJILER.bar_sag_dolu
    );

    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJILER.tac_teal} Yukiora Developer Portal Emoji Yönetim Merkezi`)
        .setDescription(
            `Botunun doğrudan **Discord Developer Portal** uygulama emojilerini bu panelden yönetebilirsin. ` +
            `Yüklenen tüm emojiler botun bulunduğu her kanalda ve sunucuda Nitro gerektirmeden görünür!\n\n` +
            `### ${EMOJILER.grafik_up} Developer Portal Durumu\n` +
            `• **Toplam Yüklü:** \`${emojis.size} / 2000\` Emoji\n` +
            `• **Statik:** \`${statikSayisi}\` • **Animasyonlu (GIF):** \`${animasyonluSayisi}\`\n\n` +
            `### ${EMOJILER.mavi_ates} Rank & Seviye İlerleme Barı\n` +
            `• **Durum:** ${barVarMi ? `${EMOJILER.onay} Özel Kesintisiz Bar Aktif` : `${EMOJILER.uyari} Henüz Kurulmadı (Varsayılan Bar Kullanılıyor)`}\n` +
            `• **Canlı Önizleme:**\n${EMOJILER.bar(0.65, 10)} **%65**\n\n` +
            `Aşağıdaki menüden veya butonlardan yapmak istediğin işlemi seçebilirsin:`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const emojiObj = e => (e && e.id ? { id: e.id, animated: Boolean(e.animated) } : undefined);

    // Hızlı Seçim Menüsü
    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('app_emoji_nav_select')
        .setPlaceholder('Yapmak istediğin emoji işlemini seç...')
        .addOptions([
            {
                label: 'Emoji.gg Paketleri (Packs)',
                description: 'Yüzlerce popüler emoji paketini incele ve tek tıkla yükle',
                value: 'nav_packs',
                emoji: emojiObj(EMOJILER.paket)
            },
            {
                label: 'Animasyonlu Rank Barı Kur',
                description: '5 farklı temada dalgalı rank barı emojilerini otomatik üret',
                value: 'nav_bar',
                emoji: emojiObj(EMOJILER.grafik_up)
            },
            {
                label: 'Emoji.gg Arama',
                description: 'Kelime ile emoji ara ve seçip portala ekle',
                value: 'nav_ara',
                emoji: emojiObj(EMOJILER.buyutec)
            },
            {
                label: 'Başka Sunucudan / ID’den Çal',
                description: 'Emoji tag’i (<:ad:id>) veya ID ile emojiyi portala kopyala',
                value: 'nav_cal',
                emoji: emojiObj(EMOJILER.starcoin)
            },
            {
                label: 'Web Linkinden Yükle',
                description: 'Görsel veya GIF internet bağlantısından ekle',
                value: 'nav_link',
                emoji: emojiObj(EMOJILER.parilti)
            },
            {
                label: 'Yüklü Emojileri Listele',
                description: 'Portaldaki mevcut uygulama emojilerini görüntüle',
                value: 'nav_liste',
                emoji: emojiObj(EMOJILER.kurallar)
            },
            {
                label: 'Emoji Sil',
                description: 'Developer Portal’dan emoji kaldır',
                value: 'nav_sil',
                emoji: emojiObj(EMOJILER.ticket_close)
            }
        ]);

    const row1 = new ActionRowBuilder().addComponents(selectMenu);

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('app_emoji_btn_packs').setLabel('Paketler').setEmoji(btnEmoji(EMOJILER.paket)).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('app_emoji_modal_ac:pack_link').setLabel('Link ile Paket').setEmoji(btnEmoji(EMOJILER.parilti)).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('app_emoji_btn_bar').setLabel('Rank Barı Kur').setEmoji(btnEmoji(EMOJILER.grafik_up)).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('app_emoji_modal_ac:cal').setLabel('Emoji Çal').setEmoji(btnEmoji(EMOJILER.starcoin)).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('app_emoji_btn_yenile').setLabel('Yenile').setEmoji(btnEmoji(EMOJILER.cark)).setStyle(ButtonStyle.Secondary)
    );

    const payload = { embeds: [embed], components: [row1, row2] };
    return yanitSozlesmesi.yanitiDuzenle(interaction, payload);
}

/**
 * EMOJI.GG PAKETLERİ LİSTESİ MENÜSÜ
 */
async function paketlerMenusu(interaction, sayfa = 0, arama = '') {
    const packs = await packVerileriniGetir();
    let filtrelenmis = packs;

    if (arama) {
        const q = arama.toLowerCase();
        filtrelenmis = packs.filter(p =>
            p.name.toLowerCase().includes(q) ||
            (p.description && p.description.toLowerCase().includes(q)) ||
            (p.category && p.category.toLowerCase().includes(q))
        );
    }

    const sayfaBasi = 10;
    const toplamSayfa = Math.max(1, Math.ceil(filtrelenmis.length / sayfaBasi));
    const gecerliSayfa = Math.min(Math.max(0, sayfa), toplamSayfa - 1);
    const baslangic = gecerliSayfa * sayfaBasi;
    const dilim = filtrelenmis.slice(baslangic, baslangic + sayfaBasi);

    const embed = new EmbedBuilder()
        .setColor('#e17055')
        .setTitle(`${EMOJILER.kutu} Emoji.gg Paket Kütüphanesi`)
        .setDescription(
            `Toplam **${filtrelenmis.length}** emoji paketi bulundu.${arama ? ` *(Filtre: "${arama}")*` : ''}\n` +
            `Aşağıdaki menüden bir paket seçebilir veya doğrudan bir **Emoji.gg paket linki** (\`https://emoji.gg/pack/...\`) yapıştırarak yükleyebilirsin!\n\n` +
            dilim.map((p, idx) =>
                `**${baslangic + idx + 1}. ${p.name}**\n` +
                `• ID: \`${p.id}\` • Emoji Sayısı: **${p.amount}** adet\n` +
                `• *${p.description ? p.description.slice(0, 90) : 'Açıklama yok'}*`
            ).join('\n\n')
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const secenekler = dilim.map(p => ({
        label: p.name.slice(0, 50),
        description: `${p.amount} Emoji • ID: ${p.id}`,
        value: `pack_sec_${p.id}`
    }));

    const rows = [];
    if (secenekler.length > 0) {
        const selectRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('app_emoji_pack_secimi')
                .setPlaceholder('İncelemek ve yüklemek için bir paket seçin...')
                .addOptions(secenekler)
        );
        rows.push(selectRow);
    }

    const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`app_emoji_pack_sayfa:${gecerliSayfa - 1}:${encodeURIComponent(arama)}`)
            .setLabel('Önceki')
            .setEmoji(btnEmoji(EMOJILER.sol_ok))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(gecerliSayfa === 0),
        new ButtonBuilder()
            .setCustomId(`app_emoji_pack_sayfa:${gecerliSayfa + 1}:${encodeURIComponent(arama)}`)
            .setLabel('Sonraki')
            .setEmoji(btnEmoji(EMOJILER.sag_ok))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(gecerliSayfa >= toplamSayfa - 1),
        new ButtonBuilder()
            .setCustomId('app_emoji_modal_ac:pack_link')
            .setLabel('Link ile Yükle')
            .setEmoji(btnEmoji(EMOJILER.parilti))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('app_emoji_modal_ac:pack_ara')
            .setLabel('Ara')
            .setEmoji(btnEmoji(EMOJILER.buyutec))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId('app_emoji_nav_home')
            .setLabel('Ana Menü')
            .setEmoji(btnEmoji(EMOJILER.tac_teal))
            .setStyle(ButtonStyle.Secondary)
    );
    rows.push(btnRow);

    return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: rows });
}

/**
 * DOĞRUDAN WEB LINKINDEN ÇEKİLEN PAKETİ GÖSTER
 */
async function paketLinkiniYukleVeGoster(interaction, link) {
    await yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${EMOJILER.yukleniyor} Emoji.gg sayfası taranıyor ve paket analiz ediliyor...`,
        embeds: [],
        components: []
    });

    try {
        const pack = await paketLinkiniAyristirVeGetir(link);
        return await paketDetayi(interaction, pack.slug);
    } catch (error) {
        console.error('[HATA - paketLinkiniYukleVeGoster]', error);
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} **Paket Getirilemedi:** ${error.message}\nLütfen geçerli bir Emoji.gg paket linki girdiğinden emin ol. (Örn: \`https://emoji.gg/pack/538902-slots-packs#\`)`,
            embeds: [],
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('app_emoji_modal_ac:pack_link').setLabel('Tekrar Dene').setEmoji(btnEmoji(EMOJILER.parilti)).setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
                )
            ]
        });
    }
}

/**
 * TEK BİR PAKETİN DETAYI VE YÜKLEME BUTONU
 */
async function paketDetayi(interaction, packId) {
    const packs = await packVerileriniGetir();
    const pack = packs.find(p => String(p.id) === String(packId) || p.slug === String(packId)) || linkPacksCache.get(String(packId));

    if (!pack) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.hata} Paket bulunamadı (ID: ${packId}).`,
            embeds: [],
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('app_emoji_btn_packs').setLabel('Paketlere Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Primary)
                )
            ]
        });
    }

    // Hem API paketi (string) hem Link paketi (array) desteği
    const isArray = Array.isArray(pack.emojis);
    const emojiListesi = isArray
        ? pack.emojis
        : (pack.emojis ? pack.emojis.split(',').map(s => ({
            url: `https://cdn3.emoji.gg/emojis/${s.trim()}`,
            filename: s.trim(),
            name: s.trim().split('-').slice(1).join('-').replace(/\.(png|gif|webp|jpg)$/i, '')
        })) : []);

    const animasyonluSayisi = emojiListesi.filter(e => e.filename.endsWith('.gif')).size;
    const statikSayisi = emojiListesi.length - animasyonluSayisi;

    const onizlemeListesi = emojiListesi.slice(0, 10).map((e, i) =>
        `\`${i + 1}.\` [${e.name || e.filename}](${e.url}) (${e.filename.endsWith('.gif') ? 'GIF' : 'PNG'})`
    ).join('\n');

    const kalanSayi = emojiListesi.length > 10 ? `\n*...ve ${emojiListesi.length - 10} emoji daha.*` : '';

    const embed = new EmbedBuilder()
        .setColor('#fdcb6e')
        .setTitle(`${EMOJILER.kutu} Paket: ${pack.name}`)
        .setDescription(
            `**Açıklama:** ${pack.description || 'Açıklama belirtilmemiş.'}\n` +
            `**Toplam Emoji:** **${emojiListesi.length}** Adet *(Statik: ${statikSayisi} • Animasyonlu: ${animasyonluSayisi})*\n\n` +
            `### ${EMOJILER.duyuru} Paketteki Emojiler:\n${onizlemeListesi}${kalanSayi}\n\n` +
            `Aşağıdaki yeşil butona tıklayarak **tüm paketi otomatik olarak botunun Developer Portal hesabına** yükleyebilirsin!`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    if (emojiListesi.length > 0) {
        embed.setThumbnail(emojiListesi[0].url);
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`app_emoji_pack_yukle:${pack.slug || pack.id}`)
            .setLabel(`Tüm Paketi Yükle (${emojiListesi.length} Emoji)`)
            .setEmoji(btnEmoji(EMOJILER.onay))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('app_emoji_btn_packs')
            .setLabel('Paket Listesi')
            .setEmoji(btnEmoji(EMOJILER.sol_ok))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('app_emoji_nav_home')
            .setLabel('Ana Menü')
            .setEmoji(btnEmoji(EMOJILER.tac_teal))
            .setStyle(ButtonStyle.Secondary)
    );

    return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
}

/**
 * TÜM PAKETİ DEVELOPER PORTAL'A TOPLU YÜKLE
 */
async function paketiYukle(interaction, packId) {
    const packs = await packVerileriniGetir();
    const pack = packs.find(p => String(p.id) === String(packId) || p.slug === String(packId)) || linkPacksCache.get(String(packId));

    if (!pack) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.hata} Yüklenecek paket bulunamadı.`
        });
    }

    const isArray = Array.isArray(pack.emojis);
    const emojiListesi = isArray
        ? pack.emojis
        : (pack.emojis ? pack.emojis.split(',').map(s => ({
            url: `https://cdn3.emoji.gg/emojis/${s.trim()}`,
            filename: s.trim(),
            name: s.trim().split('-').slice(1).join('-').replace(/\.(png|gif|webp|jpg)$/i, '')
        })) : []);

    if (emojiListesi.length === 0) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.uyari} Bu pakette yüklenecek emoji bulunmuyor.`
        });
    }

    // Bilgilendirme mesajı gönder
    await yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${EMOJILER.yukleniyor} **"${pack.name}"** paketi Developer Portal'a yükleniyor... (${emojiListesi.length} emoji işleniyor, lütfen bekleyin)`,
        embeds: [],
        components: []
    });

    const client = interaction.client;
    const basarili = [];
    const hatali = [];
    const usedNames = new Set();

    for (const item of emojiListesi) {
        try {
            const res = await fetch(item.url);
            if (!res.ok) throw new Error(`İndirilemedi (${res.status})`);
            const buffer = Buffer.from(await res.arrayBuffer());

            if (buffer.length > 256 * 1024) {
                hatali.push({ dosya: item.filename, sebep: '256 KB sınırını aşıyor' });
                continue;
            }

            // Benzersiz isim türet
            let hamAd = item.name || item.filename.split('-').slice(1).join('-').replace(/\.(png|gif|webp|jpg)$/i, '');
            hamAd = ismiDuzenle(hamAd);
            let isim = hamAd;
            let sayac = 1;
            while (usedNames.has(isim)) {
                isim = `${hamAd.slice(0, 28)}_${sayac++}`;
            }
            usedNames.add(isim);

            const yeni = await client.application.emojis.create({
                attachment: buffer,
                name: isim
            });

            emojiKaydet(yeni.name, yeni.id, yeni.animated);
            basarili.push(yeni);
        } catch (err) {
            hatali.push({ dosya: item.filename, sebep: err.message });
        }
    }

    const ornekler = basarili.slice(0, 20).map(e => e.toString()).join(' ');

    const embed = new EmbedBuilder()
        .setColor(basarili.length > 0 ? '#2ecc71' : '#e74c3c')
        .setTitle(`${EMOJILER.onay} Paket Yükleme Tamamlandı!`)
        .setDescription(
            `**Paket:** \`${pack.name}\`\n` +
            `• **Başarıyla Yüklenen:** **${basarili.length} / ${emojiListesi.length}** Emoji\n` +
            (hatali.length > 0 ? `• **Başarısız Olan:** **${hatali.length}** Emoji\n\n` : '\n') +
            `### ${EMOJILER.yildiz_mor} Yüklenen Emojilerden Bazıları:\n${ornekler || 'Hiçbiri yüklenemedi'}\n\n` +
            `*Tüm bu emojiler botun hesabına kalıcı olarak yüklendi ve botun bulunduğu tüm sunucularda anında kullanılabilir!*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('app_emoji_btn_packs').setLabel('Başka Paket Seç').setEmoji(btnEmoji(EMOJILER.paket)).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('app_emoji_modal_ac:pack_link').setLabel('Link ile Başka Paket').setEmoji(btnEmoji(EMOJILER.parilti)).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: null,
        embeds: [embed],
        components: [row]
    });
}

/**
 * RANK İLERLEME BARI KURULUM MENÜSÜ
 */
async function barMenusu(interaction) {
    const embed = new EmbedBuilder()
        .setColor('#00f2fe')
        .setTitle(`${EMOJILER.grafik} Animasyonlu & Kesintisiz Rank Barı Oluşturucu`)
        .setDescription(
            `Bu sihirbaz, \`.rank\` ve \`.profil\` sistemlerinde kullanılan **6 parçalı kesintisiz kapsül (pill) segment emojilerini** otomatik olarak üretir ve Developer Portal hesabına yükler.\n\n` +
            `**Oluşturulan 6 Segment:**\n` +
            `\`bar_sol_dolu\` • \`bar_sol_bos\` • \`bar_orta_dolu\` • \`bar_orta_bos\` • \`bar_sag_dolu\` • \`bar_sag_bos\`\n\n` +
            `### ${EMOJILER.parilti} Mevcut Tasarım Temaları:\n` +
            `• ${EMOJILER.mavi_ates} **Cyberpunk Cyan & Mavi:** Elektrik mavisi parlayan dalgalı kapsül\n` +
            `• ${EMOJILER.ates} **Magma & Alev Kırmızısı:** Akkor kırmızı alev dalgası\n` +
            `• ${EMOJILER.parilti} **Neon Mor & Ametist:** Parlayan neon mor enerji\n` +
            `• ${EMOJILER.tac_lime} **Zümrüt & Matris Yeşili:** Siber yeşil matris akışı\n` +
            `• ${EMOJILER.tac_gold} **Asil Şampiyon Altını:** Altın sarısı asil ışıltı\n\n` +
            `*Aşağıdaki menüden dilediğin temayı seçtiğinde segmentler anında üretilir ve portala yüklenir!*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('app_emoji_bar_tema_sec')
        .setPlaceholder('Bar temasını seç ve hemen oluştur...')
        .addOptions([
            {
                label: 'Cyberpunk Cyan & Mavi (Animasyonlu GIF)',
                description: 'Canlı enerji dalgası geçen elektrik mavisi kapsül',
                value: 'mavi_anim',
                emoji: btnEmoji(EMOJILER.mavi_ates)
            },
            {
                label: 'Alev & Magma Kırmızısı (Animasyonlu GIF)',
                description: 'Akkor kırmızı alev enerjisi dalgası',
                value: 'ates_anim',
                emoji: btnEmoji(EMOJILER.ates)
            },
            {
                label: 'Neon Mor & Ametist (Animasyonlu GIF)',
                description: 'Parlak neon mor enerji akışı',
                value: 'mor_anim',
                emoji: btnEmoji(EMOJILER.parilti)
            },
            {
                label: 'Zümrüt & Matris Yeşili (Animasyonlu GIF)',
                description: 'Siber yeşil matris akışı',
                value: 'yesil_anim',
                emoji: btnEmoji(EMOJILER.tac_lime)
            },
            {
                label: 'Asil Şampiyon Altını (Animasyonlu GIF)',
                description: 'Göz alıcı altın sarısı ışıltı',
                value: 'altin_anim',
                emoji: btnEmoji(EMOJILER.tac_gold)
            },
            {
                label: 'Statik Parlama (PNG - Animasyonsuz)',
                description: 'Hafif, animasyonsuz sabit modern kapsül bar',
                value: 'mavi_statik',
                emoji: btnEmoji(EMOJILER.elmas)
            }
        ]);

    const row1 = new ActionRowBuilder().addComponents(selectMenu);
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menüye Dön').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row1, row2] });
}

/**
 * SEÇİLEN TEMA İLE BAR SEGMENTLERİNİ OLUŞTUR VE YÜKLE
 */
async function barOlustur(interaction, temaSecimi) {
    const animasyonlu = !temaSecimi.endsWith('_statik');
    const tema = temaSecimi.replace('_anim', '').replace('_statik', '');
    const temaBilgi = TEMALAR[tema] || TEMALAR.mavi;

    await yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${EMOJILER.yukleniyor} **${temaBilgi.ad}** bar segmentleri üretiliyor ve Developer Portal'a yükleniyor...`,
        embeds: [],
        components: []
    });

    const client = interaction.client;
    const mevcutEmojiler = await client.application.emojis.fetch();
    const barIsimleri = [
        'bar_sol_dolu', 'bar_sol_bos',
        'bar_orta_dolu', 'bar_orta_bos',
        'bar_sag_dolu', 'bar_sag_bos'
    ];

    // Eski bar segmentleri varsa temizle
    for (const isim of barIsimleri) {
        const eski = mevcutEmojiler.find(e => e.name === isim);
        if (eski) {
            try {
                await client.application.emojis.delete(eski.id);
                emojiSil(isim);
            } catch (err) {
                console.warn(`[UYARI - Eski bar silinemedi: ${isim}]`, err.message);
            }
        }
    }

    // 6 segmenti üret ve yükle
    const segmentler = tumBarSegmentleriniUret({ tema, animasyonlu });
    for (const seg of segmentler) {
        const yeni = await client.application.emojis.create({
            attachment: seg.buffer,
            name: seg.name
        });
        emojiKaydet(yeni.name, yeni.id, yeni.animated);
    }

    const embed = new EmbedBuilder()
        .setColor('#00f2fe')
        .setTitle(`${EMOJILER.tac_beyaz} Kesintisiz Rank Barı Başarıyla Kuruldu!`)
        .setDescription(
            `**${temaBilgi.ad}** temalı 6 segment emojisi Developer Portal'a yüklendi.\n` +
            `Artık \`.rank\` ve \`.profil\` komutlarında aşağıdaki gibi **kesintisiz ve canlı** olarak görünecek:\n\n` +
            `### ${EMOJILER.mavi_ates} Canlı Sistem Önizlemeleri:\n` +
            `**%20 İlerleme:**\n${EMOJILER.bar(0.2, 10)} **%20**\n\n` +
            `**%65 İlerleme:**\n${EMOJILER.bar(0.65, 10)} **%65**\n\n` +
            `**%100 Tam Dolu:**\n${EMOJILER.bar(1.0, 10)} **%100**`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('app_emoji_btn_bar').setLabel('Başka Tema Dene').setEmoji(btnEmoji(EMOJILER.parilti)).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menüye Dön').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: null,
        embeds: [embed],
        components: [row]
    });
}

/**
 * YÜKLÜ EMOJİLER LİSTESİ MENÜSÜ
 */
async function listeMenusu(interaction, sayfa = 0) {
    const client = interaction.client;
    const emojis = await client.application.emojis.fetch();

    if (emojis.size === 0) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Henüz Developer Portal'da kayıtlı hiçbir uygulama emojisi bulunmuyor.`,
            embeds: [],
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
                )
            ]
        });
    }

    const dizi = Array.from(emojis.values());
    const sayfaBasi = 15;
    const toplamSayfa = Math.max(1, Math.ceil(dizi.length / sayfaBasi));
    const gecerliSayfa = Math.min(Math.max(0, sayfa), toplamSayfa - 1);
    const baslangic = gecerliSayfa * sayfaBasi;
    const dilim = dizi.slice(baslangic, baslangic + sayfaBasi);

    const satirlar = dilim.map((e, idx) =>
        `**${baslangic + idx + 1}.** ${e.toString()} \`:${e.name}:\` — ID: \`${e.id}\` (${e.animated ? 'GIF' : 'PNG'})`
    ).join('\n');

    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJILER.kurallar} Developer Portal Emojileri (${emojis.size} / 2000)`)
        .setDescription(satirlar)
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`app_emoji_liste_sayfa:${gecerliSayfa - 1}`)
            .setLabel('Önceki')
            .setEmoji(btnEmoji(EMOJILER.sol_ok))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(gecerliSayfa === 0),
        new ButtonBuilder()
            .setCustomId(`app_emoji_liste_sayfa:${gecerliSayfa + 1}`)
            .setLabel('Sonraki')
            .setEmoji(btnEmoji(EMOJILER.sag_ok))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(gecerliSayfa >= toplamSayfa - 1),
        new ButtonBuilder()
            .setCustomId('app_emoji_nav_sil')
            .setLabel('Emoji Sil')
            .setEmoji(btnEmoji(EMOJILER.cop))
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId('app_emoji_nav_home')
            .setLabel('Ana Menü')
            .setEmoji(btnEmoji(EMOJILER.tac_teal))
            .setStyle(ButtonStyle.Secondary)
    );

    return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
}

/**
 * EMOJİ SİLME MENÜSÜ
 */
async function silMenusu(interaction) {
    const client = interaction.client;
    const emojis = await client.application.emojis.fetch();

    if (emojis.size === 0) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Silinebilecek kayıtlı uygulama emojisi bulunmuyor.`,
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
                )
            ]
        });
    }

    const dizi = Array.from(emojis.values()).slice(0, 25);
    const secenekler = dizi.map(e => ({
        label: e.name.slice(0, 50),
        description: `ID: ${e.id} • ${e.animated ? 'Animasyonlu' : 'Statik'}`,
        value: e.id,
        emoji: btnEmoji(e.animated ? EMOJILER.parilti : EMOJILER.kutu)
    }));

    const selectRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('app_emoji_sil_secim')
            .setPlaceholder('Silmek istediğiniz emojiyi seçin...')
            .addOptions(secenekler)
    );

    const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Vazgeç & Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    const embed = new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`${EMOJILER.cop} Developer Portal Emojisi Sil`)
        .setDescription('Aşağıdaki listeden silmek istediğin emojiyi seçtiğinde doğrudan Developer Portal hesabından kaldırılacaktır.')
        .setFooter({ text: 'Yukiora Tech' });

    return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [selectRow, btnRow] });
}

/**
 * EMOJI.GG ARAMA VE SEÇİM MENÜSÜ
 */
async function emojiGgAramaGoster(interaction, kelime) {
    // Eğer doğrudan paket linki yapıştırıldıysa paket yükleyiciye yönlendir
    if (kelime.includes('emoji.gg/pack') || kelime.includes('discordemoji.com/pack') || /^[0-9]+-[a-z0-9_-]+$/i.test(kelime)) {
        return await paketLinkiniYukleVeGoster(interaction, kelime);
    }

    const tumEmojiler = await emojiGgVerileriniGetir();
    const q = kelime.toLowerCase();
    const bulunanlar = tumEmojiler.filter(e =>
        e.title.toLowerCase().includes(q) ||
        (e.slug && e.slug.toLowerCase().includes(q)) ||
        (e.description && e.description.toLowerCase().includes(q))
    ).slice(0, 25);

    if (bulunanlar.length === 0) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.uyari} **emoji.gg** üzerinde \`${kelime}\` terimiyle eşleşen emoji bulunamadı.`,
            embeds: [],
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('app_emoji_modal_ac:ara').setLabel('Yeniden Ara').setEmoji(btnEmoji(EMOJILER.buyutec)).setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('app_emoji_modal_ac:pack_link').setLabel('Paket Linki ile Yükle').setEmoji(btnEmoji(EMOJILER.parilti)).setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
                )
            ]
        });
    }

    const secenekler = bulunanlar.map(e => ({
        label: e.title.slice(0, 50),
        description: `ID: ${e.id} • ${e.image.endsWith('.gif') ? 'Animasyonlu (GIF)' : 'Statik'}`,
        value: String(e.id)
    }));

    const selectRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('app_emoji_emojigg_tekli_sec')
            .setPlaceholder('Yüklemek istediğin emojiyi seç...')
            .addOptions(secenekler)
    );

    const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('app_emoji_modal_ac:ara').setLabel('Başka Kelime Ara').setEmoji(btnEmoji(EMOJILER.buyutec)).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    const onizlemeListesi = bulunanlar.slice(0, 10).map((e, idx) =>
        `**${idx + 1}.** [${e.title}](${e.image}) *(ID: \`${e.id}\`)* - ${e.image.endsWith('.gif') ? 'GIF' : 'PNG'}`
    ).join('\n');

    const embed = new EmbedBuilder()
        .setColor('#ff7675')
        .setTitle(`${EMOJILER.buyutec} Emoji.gg Arama Sonuçları: "${kelime}"`)
        .setDescription(
            `Aşağıdaki menüden seçtiğin emoji **doğrudan Developer Portal hesabına** yüklenecektir!\n\n${onizlemeListesi}`
        )
        .setFooter({ text: 'Yukiora Tech' });

    return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [selectRow, btnRow] });
}

/**
 * MERKEZİ ETKİLEŞİM YÖNLENDİRİCİSİ (ROUTER)
 */
async function etkilesimiIsle(interaction) {
    const customId = interaction.customId || '';

    // ==========================================
    // 1. MODAL AÇICILAR (showModal)
    // ==========================================
    if (customId === 'app_emoji_modal_ac:cal') {
        const modal = new ModalBuilder()
            .setCustomId('app_emoji_modal_submit:cal')
            .setTitle('Başka Sunucudan Emoji Çal');

        const emojiInput = new TextInputBuilder()
            .setCustomId('cal_emoji')
            .setLabel('Emoji (<:ad:id>, <a:ad:id>, Link veya ID)')
            .setPlaceholder('<:hype:1234567890> veya 1234567890')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        const isimInput = new TextInputBuilder()
            .setCustomId('cal_isim')
            .setLabel('İsteğe Bağlı Yeni İsim')
            .setPlaceholder('Varsayılan orijinal adını korur')
            .setStyle(TextInputStyle.Short)
            .setRequired(false);

        modal.addComponents(
            new ActionRowBuilder().addComponents(emojiInput),
            new ActionRowBuilder().addComponents(isimInput)
        );
        return await interaction.showModal(modal);
    }

    if (customId === 'app_emoji_modal_ac:link') {
        const modal = new ModalBuilder()
            .setCustomId('app_emoji_modal_submit:link')
            .setTitle('Web Bağlantısından Emoji Yükle');

        const urlInput = new TextInputBuilder()
            .setCustomId('link_url')
            .setLabel('Görsel veya GIF Linki (https://...)')
            .setPlaceholder('https://example.com/emoji.gif')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        const isimInput = new TextInputBuilder()
            .setCustomId('link_isim')
            .setLabel('Emojinin İsmi')
            .setPlaceholder('havali_kedi')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(urlInput),
            new ActionRowBuilder().addComponents(isimInput)
        );
        return await interaction.showModal(modal);
    }

    if (customId === 'app_emoji_modal_ac:ara') {
        const modal = new ModalBuilder()
            .setCustomId('app_emoji_modal_submit:ara')
            .setTitle('Emoji.gg Kütüphanesinde Ara');

        const kelimeInput = new TextInputBuilder()
            .setCustomId('ara_kelime')
            .setLabel('Aranacak Emoji Adı, Teması veya Paket Linki')
            .setPlaceholder('cat, fire, anime, heart veya https://emoji.gg/pack/...')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(kelimeInput));
        return await interaction.showModal(modal);
    }

    if (customId === 'app_emoji_modal_ac:pack_ara') {
        const modal = new ModalBuilder()
            .setCustomId('app_emoji_modal_submit:pack_ara')
            .setTitle('Emoji Paketi Ara');

        const packInput = new TextInputBuilder()
            .setCustomId('ara_pack')
            .setLabel('Paket Adı, Kategori veya Link')
            .setPlaceholder('stars, halloween veya https://emoji.gg/pack/538902-slots-packs#')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(packInput));
        return await interaction.showModal(modal);
    }

    if (customId === 'app_emoji_modal_ac:pack_link') {
        const modal = new ModalBuilder()
            .setCustomId('app_emoji_modal_submit:pack_link')
            .setTitle('Emoji.gg Paket Linki');

        const linkInput = new TextInputBuilder()
            .setCustomId('pack_link')
            .setLabel('Emoji.gg Paket Linki veya Kodu')
            .setPlaceholder('https://emoji.gg/pack/538902-slots-packs#')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(linkInput));
        return await interaction.showModal(modal);
    }

    // ==========================================
    // 2. MODAL YANITLARI (MODAL SUBMIT)
    // ==========================================
    if (interaction.isModalSubmit()) {
        await yanitSozlesmesi.ackDogrula(interaction);

        if (customId === 'app_emoji_modal_submit:pack_link') {
            const link = interaction.fields.getTextInputValue('pack_link').trim();
            return await paketLinkiniYukleVeGoster(interaction, link);
        }

        if (customId === 'app_emoji_modal_submit:cal') {
            const girdi = interaction.fields.getTextInputValue('cal_emoji');
            const ozelIsim = interaction.fields.getTextInputValue('cal_isim')?.trim();
            const parsed = emojiAyristir(girdi);

            if (!parsed || !parsed.id) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.hata} **Geçersiz Format:** Lütfen geçerli bir emoji tag’i (\`<:ad:id>\`), link veya ID girin.`
                });
            }

            const isim = ismiDuzenle(ozelIsim || parsed.name);
            let indirmeUrl = `https://cdn.discordapp.com/emojis/${parsed.id}.gif?size=128&quality=lossless`;
            let res = await fetch(indirmeUrl);
            if (!res.ok) {
                indirmeUrl = `https://cdn.discordapp.com/emojis/${parsed.id}.png?size=128&quality=lossless`;
                res = await fetch(indirmeUrl);
            }

            if (!res.ok) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.hata} Emoji Discord sunucularından indirilemedi (ID: \`${parsed.id}\`).`
                });
            }

            const buffer = Buffer.from(await res.arrayBuffer());
            const yeniEmoji = await interaction.client.application.emojis.create({
                attachment: buffer,
                name: isim
            });
            emojiKaydet(yeniEmoji.name, yeniEmoji.id, yeniEmoji.animated);

            const embed = new EmbedBuilder()
                .setColor('#00d2ff')
                .setTitle(`${EMOJILER.onay} Emoji Kopyalandı & Portala Eklendi!`)
                .setDescription(
                    `**Görünüm:** ${yeniEmoji.toString()}\n` +
                    `**İsim:** \`${yeniEmoji.name}\`\n` +
                    `**ID:** \`${yeniEmoji.id}\`\n` +
                    `**Tür:** ${yeniEmoji.animated ? `Animasyonlu (GIF) ${EMOJILER.parilti}` : 'Statik'}`
                )
                .setThumbnail(yeniEmoji.url);

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('app_emoji_modal_ac:cal').setLabel('Başka Emoji Çal').setEmoji(btnEmoji(EMOJILER.buyutec)).setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
            );

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
        }

        if (customId === 'app_emoji_modal_submit:link') {
            const url = interaction.fields.getTextInputValue('link_url').trim();
            const hamIsim = interaction.fields.getTextInputValue('link_isim');
            const isim = ismiDuzenle(hamIsim);

            const res = await fetch(url);
            if (!res.ok) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.hata} Verilen bağlantıdan görsel indirilemedi (${res.status}).`
                });
            }

            const buffer = Buffer.from(await res.arrayBuffer());
            const yeniEmoji = await interaction.client.application.emojis.create({
                attachment: buffer,
                name: isim
            });
            emojiKaydet(yeniEmoji.name, yeniEmoji.id, yeniEmoji.animated);

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.onay} Bağlantıdan Emoji Eklendi!`)
                .setDescription(
                    `**Görünüm:** ${yeniEmoji.toString()}\n` +
                    `**İsim:** \`${yeniEmoji.name}\`\n` +
                    `**ID:** \`${yeniEmoji.id}\``
                )
                .setThumbnail(yeniEmoji.url);

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('app_emoji_modal_ac:link').setLabel('Başka Link Ekle').setEmoji(btnEmoji(EMOJILER.parilti)).setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
            );

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
        }

        if (customId === 'app_emoji_modal_submit:ara') {
            const kelime = interaction.fields.getTextInputValue('ara_kelime').trim();
            return await emojiGgAramaGoster(interaction, kelime);
        }

        if (customId === 'app_emoji_modal_submit:pack_ara') {
            const kelime = interaction.fields.getTextInputValue('ara_pack').trim();
            if (kelime.includes('emoji.gg/pack') || kelime.includes('discordemoji.com/pack') || /^[0-9]+-[a-z0-9_-]+$/i.test(kelime)) {
                return await paketLinkiniYukleVeGoster(interaction, kelime);
            }
            return await paketlerMenusu(interaction, 0, kelime);
        }
    }

    // ==========================================
    // 3. BUTONLAR VE SEÇİM MENÜLERİ (COMPONENTS)
    // ==========================================
    await yanitSozlesmesi.ackDogrula(interaction);

    // Ana Menüye Dönüş
    if (customId === 'app_emoji_nav_home' || customId === 'app_emoji_btn_yenile') {
        return await anaMenu(interaction, true);
    }

    // Ana Menü Dropdown Seçimi
    if (customId === 'app_emoji_nav_select') {
        const secilen = interaction.values[0];
        if (secilen === 'nav_packs') return await paketlerMenusu(interaction, 0);
        if (secilen === 'nav_bar') return await barMenusu(interaction);
        if (secilen === 'nav_cal') return await interaction.followUp({ content: 'Lütfen yukarıdaki butonlardan "Emoji Çal" seçeneğine tıklayın.' });
        if (secilen === 'nav_liste') return await listeMenusu(interaction, 0);
        if (secilen === 'nav_sil') return await silMenusu(interaction);
    }

    // Paket Listesine Geçiş
    if (customId === 'app_emoji_btn_packs') {
        return await paketlerMenusu(interaction, 0);
    }

    // Paket Sayfalama
    if (customId.startsWith('app_emoji_pack_sayfa:')) {
        const [, sayfaStr, aramaEncoded] = customId.split(':');
        const sayfa = Number(sayfaStr) || 0;
        const arama = decodeURIComponent(aramaEncoded || '');
        return await paketlerMenusu(interaction, sayfa, arama);
    }

    // Paket Seçimi (Detay Görüntüleme)
    if (customId === 'app_emoji_pack_secimi') {
        const val = interaction.values[0];
        const packId = val.replace('pack_sec_', '');
        return await paketDetayi(interaction, packId);
    }

    // Paketi Yükleme Butonu
    if (customId.startsWith('app_emoji_pack_yukle:')) {
        const packId = customId.split(':')[1];
        return await paketiYukle(interaction, packId);
    }

    // Bar Menüsüne Geçiş
    if (customId === 'app_emoji_btn_bar' || customId === 'app_emoji_nav_bar') {
        return await barMenusu(interaction);
    }

    // Bar Tema Seçimi
    if (customId === 'app_emoji_bar_tema_sec') {
        const secilenTema = interaction.values[0];
        return await barOlustur(interaction, secilenTema);
    }

    // Liste Sayfalama
    if (customId.startsWith('app_emoji_liste_sayfa:')) {
        const sayfa = Number(customId.split(':')[1]) || 0;
        return await listeMenusu(interaction, sayfa);
    }

    // Silme Ekranına Geçiş
    if (customId === 'app_emoji_nav_sil') {
        return await silMenusu(interaction);
    }

    // Emojiyi Silme Aksiyonu
    if (customId === 'app_emoji_sil_secim') {
        const silinecekId = interaction.values[0];
        const client = interaction.client;
        const emojis = await client.application.emojis.fetch();
        const emoji = emojis.get(silinecekId);

        if (!emoji) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.hata} Emoji bulunamadı veya daha önce silinmiş.`
            });
        }

        const ad = emoji.name;
        await client.application.emojis.delete(silinecekId);
        emojiSil(ad);

        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.onay} Emoji Silindi!`)
            .setDescription(`\`${ad}\` (${silinecekId}) isimli uygulama emojisi Developer Portal'dan silindi.`);

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('app_emoji_nav_sil').setLabel('Başka Emoji Sil').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
        );

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
    }

    // Emoji.gg Tekli Seçim Yüklemesi
    if (customId === 'app_emoji_emojigg_tekli_sec') {
        const secilenId = Number(interaction.values[0]);
        const tum = await emojiGgVerileriniGetir();
        const secilen = tum.find(e => e.id === secilenId);

        if (!secilen) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.hata} Seçilen emoji bulunamadı.`
            });
        }

        const res = await fetch(secilen.image);
        if (!res.ok) throw new Error('Emoji.gg görseli indirilemedi.');
        const buffer = Buffer.from(await res.arrayBuffer());

        const isim = ismiDuzenle(secilen.title);
        const yeniEmoji = await interaction.client.application.emojis.create({
            attachment: buffer,
            name: isim
        });
        emojiKaydet(yeniEmoji.name, yeniEmoji.id, yeniEmoji.animated);

        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.onay} Emoji.gg’den Eklendi!`)
            .setDescription(
                `**Görünüm:** ${yeniEmoji.toString()}\n` +
                `**İsim:** \`${yeniEmoji.name}\`\n` +
                `**ID:** \`${yeniEmoji.id}\`\n` +
                `**Format:** ${yeniEmoji.animated ? `Animasyonlu (GIF) ${EMOJILER.parilti}` : 'Statik'}`
            )
            .setThumbnail(yeniEmoji.url);

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('app_emoji_modal_ac:ara').setLabel('Başka Emoji Ara').setEmoji(btnEmoji(EMOJILER.buyutec)).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('app_emoji_nav_home').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
        );

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
    }
}

module.exports = {
    anaMenu,
    paketlerMenusu,
    paketDetayi,
    paketiYukle,
    paketLinkiniAyristirVeGetir,
    paketLinkiniYukleVeGoster,
    barMenusu,
    barOlustur,
    listeMenusu,
    silMenusu,
    etkilesimiIsle
};
