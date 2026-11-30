'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    StringSelectMenuBuilder
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');

const BEKLEME_SURESI_MS = 30 * 60 * 1000; // 30 Dakika

const SARILMA_GIFLERI = [
    'https://media.tenor.com/kCZ9T3stnnMAAAAC/hug.gif',
    'https://media.tenor.com/ItpTQW2kWOPAAAAC/warm-hug.gif',
    'https://media.tenor.com/gg7n4fWJp1cAAAAC/anime-hug.gif',
    'https://media.tenor.com/7zbB3R6ZpQAAAAAC/hug-anime.gif',
    'https://media.tenor.com/8QjZff13XQ8AAAAC/cuddle-hug.gif',
    'https://media.tenor.com/DVOTq5J6GEAAAAAC/warm-hug-anime.gif'
];

const OPME_GIFLERI = [
    'https://media.tenor.com/dn_KuPyoPDUAAAAC/anime-kiss.gif',
    'https://media.tenor.com/I8kWjuAtRW4AAAAC/anime-kiss.gif',
    'https://media.tenor.com/wDYDiesPvnEAAAAC/anime-kiss.gif',
    'https://media.tenor.com/F02Ep3b2yJgAAAAC/cute-kiss.gif',
    'https://media.tenor.com/e6cYiI8Z1tcAAAAC/kiss-love.gif'
];

const SEVME_GIFLERI = [
    'https://media.tenor.com/E6fWKRzie24AAAAC/head-pat-anime.gif',
    'https://media.tenor.com/Y7X8XzH56SIAAAAC/pat-head.gif',
    'https://media.tenor.com/tV5fL47G4rEAAAAC/anime-head-pat.gif',
    'https://media.tenor.com/DCM_JmFlws0AAAAC/pat-anime.gif',
    'https://media.tenor.com/Av8Fm03XmkkAAAAC/cute-pat.gif'
];

const TOKAT_GIFLERI = [
    'https://media.tenor.com/Ws6Dm1ZW_vMAAAAC/girl-slap.gif',
    'https://media.tenor.com/CvBTA0GyrogAAAAC/anime-slap.gif',
    'https://media.tenor.com/XiYuPIAJ5TMAAAAC/anime-slap-angry.gif',
    'https://media.tenor.com/FJsjkBWBPE8AAAAC/anime-slap-face.gif',
    'https://media.tenor.com/m4h9U05Bf7wAAAAC/slap-anime.gif'
];

const KAHVE_GIFLERI = [
    'https://media.tenor.com/d_nZ3r4n56cAAAAC/anime-coffee.gif',
    'https://media.tenor.com/2U5d4K1qYx0AAAAC/anime-tea-coffee.gif',
    'https://media.tenor.com/f9GgqL4077UAAAAC/coffee-anime.gif',
    'https://media.tenor.com/Z4-d1q58rIEAAAAC/anime-drink-coffee.gif'
];

const DANS_GIFLERI = [
    'https://media.tenor.com/n14iL9Z3XgEAAAAC/anime-dance.gif',
    'https://media.tenor.com/K54J7HwF8zAAAAAC/anime-couple-dance.gif',
    'https://media.tenor.com/0iHh8K4r9V4AAAAC/dance-anime.gif',
    'https://media.tenor.com/5u-f4Yv_U70AAAAC/chika-dance.gif'
];

const FLORT_GIFLERI = [
    'https://media.tenor.com/4q61Z1N5tWIAAAAC/anime-blush.gif',
    'https://media.tenor.com/S6B8N8H_rJ0AAAAC/cute-anime-blush.gif',
    'https://media.tenor.com/N74c43p4i8kAAAAC/anime-shy-blushing.gif',
    'https://media.tenor.com/7b58iM97gHAAAAAC/flirt-anime.gif'
];

const UYU_GIFLERI = [
    'https://media.tenor.com/o8V5v3zNlDMAAAAC/cuddle-sleep-anime.gif',
    'https://media.tenor.com/kK1sR7Z5N8kAAAAC/anime-sleep-couple.gif',
    'https://media.tenor.com/lM3h2u5H_2wAAAAC/anime-cuddle.gif',
    'https://media.tenor.com/N4qJbK49w2wAAAAC/anime-sleeping-cute.gif'
];

/**
 * Zengin Romantik Hediye Kataloğu (20 Özel Hediye - 0 Standart Emoji)
 */
const HEDIYE_KATALOGU = [
    {
        id: 'mektup_50',
        kod: 'mektup',
        isim: 'Romantik Sevgi Mektubu',
        fiyat: 50,
        puan: 2,
        emoji: EMOJILER.kalp_fiyonk || '<a:heartribbon:1561703760923856946>',
        aciklama: '50 USDT (+2 Sevgi Puanı)'
    },
    {
        id: 'gul_150',
        kod: 'gul',
        isim: 'Kırmızı Gül Buketi',
        fiyat: 150,
        puan: 5,
        emoji: EMOJILER.cicek || '<a:pinkgirlyflower:1561703731815256154>',
        aciklama: '150 USDT (+5 Sevgi Puanı)'
    },
    {
        id: 'cikolata_300',
        kod: 'cikolata',
        isim: 'El Yapımı Çikolata Kutusu',
        fiyat: 300,
        puan: 10,
        emoji: EMOJILER.hediye_kutu || '<:hediye_kutu:1561776187200512101>',
        aciklama: '300 USDT (+10 Sevgi Puanı)'
    },
    {
        id: 'kedicik_450',
        kod: 'kedi',
        isim: 'Âşık Sevimli Kedicik Figürü',
        fiyat: 450,
        puan: 14,
        emoji: EMOJILER.kalp_nodlovecat || '<a:kalp_nodlovecat:1562191401498714152>',
        aciklama: '450 USDT (+14 Sevgi Puanı)'
    },
    {
        id: 'ayi_600',
        kod: 'ayi',
        isim: 'Pofuduk Kalpli Oyuncak Ayıcık',
        fiyat: 600,
        puan: 18,
        emoji: EMOJILER.kalp_blueballoonteddybear || '<a:kalp_blueballoonteddybear:1562191444616151081>',
        aciklama: '600 USDT (+18 Sevgi Puanı)'
    },
    {
        id: 'gunluk_800',
        kod: 'gunluk',
        isim: 'Sonsuz Aşk Günlüğü Kitabı',
        fiyat: 800,
        puan: 22,
        emoji: EMOJILER.kalp_booklove || '<a:kalp_booklove:1562191395249324043>',
        aciklama: '800 USDT (+22 Sevgi Puanı)'
    },
    {
        id: 'iksir_1000',
        kod: 'iksir',
        isim: 'Büyülü Aşk İksiri',
        fiyat: 1000,
        puan: 25,
        emoji: EMOJILER.kalp_iksir || '<a:heartpotion:1561703744230522954>',
        aciklama: '1.000 USDT (+25 Sevgi Puanı)'
    },
    {
        id: 'kolye_1500',
        kod: 'kolye',
        isim: 'Pırlanta Elmas Kolye',
        fiyat: 1500,
        puan: 35,
        emoji: EMOJILER.elmas || '<:96597_msp_diamond:1561710126455586930>',
        aciklama: '1.500 USDT (+35 Sevgi Puanı)'
    },
    {
        id: 'biblo_2000',
        kod: 'biblo',
        isim: 'Masum Çift Sevgi Biblosu',
        fiyat: 2000,
        puan: 42,
        emoji: EMOJILER.kalp_poohandtiggerhearts || '<a:kalp_poohandtiggerhearts:1562191450676920421>',
        aciklama: '2.000 USDT (+42 Sevgi Puanı)'
    },
    {
        id: 'kelebek_2500',
        kod: 'kelebek',
        isim: 'Kristal Aşk Kelebeği',
        fiyat: 2500,
        puan: 50,
        emoji: EMOJILER.kalp_ttklovebutterfly || '<:kalp_ttklovebutterfly:1562191415897886771>',
        aciklama: '2.500 USDT (+50 Sevgi Puanı)'
    },
    {
        id: 'cicek_3200',
        kod: 'ebedicicek',
        isim: 'Gökkuşağı Ebedi Çiçeği',
        fiyat: 3200,
        puan: 60,
        emoji: EMOJILER.rainbowflashingflower || '<a:rainbowflashingflower:1561703734809993306>',
        aciklama: '3.200 USDT (+60 Sevgi Puanı)'
    },
    {
        id: 'topuklu_4000',
        kod: 'topuklu',
        isim: 'Parıltılı Kristal Ayakkabı',
        fiyat: 4000,
        puan: 70,
        emoji: EMOJILER.kalp_divasparkleheels || '<a:kalp_divasparkleheels:1562191423158227025>',
        aciklama: '4.000 USDT (+70 Sevgi Puanı)'
    },
    {
        id: 'muzik_5000',
        kod: 'muzik',
        isim: 'Parıltılı Dans & Müzik Kutusu',
        fiyat: 5000,
        puan: 82,
        emoji: EMOJILER.dans_sparklystarflowerdance || '<a:dans_sparklystarflowerdance:1562191885487841311>',
        aciklama: '5.000 USDT (+82 Sevgi Puanı)'
    },
    {
        id: 'tac_6500',
        kod: 'tac',
        isim: 'Kraliçe/Kral Kalp Tacı',
        fiyat: 6500,
        puan: 95,
        emoji: EMOJILER.kalp_tac || '<a:pinkheartcrown:1561703770608508970>',
        aciklama: '6.500 USDT (+95 Sevgi Puanı)'
    },
    {
        id: 'yuzuk_8000',
        kod: 'yakutyuzuk',
        isim: 'Özel Tasarım Yakut Yüzük',
        fiyat: 8000,
        puan: 110,
        emoji: EMOJILER.kalp_gothicheartring || '<:kalp_gothicheartring:1562191245693026456>',
        aciklama: '8.000 USDT (+110 Sevgi Puanı)'
    },
    {
        id: 'panda_10000',
        kod: 'panda',
        isim: 'Romantik Sevimli Kalp Pandası',
        fiyat: 10000,
        puan: 130,
        emoji: EMOJILER.kalp_pinkpandahearts || '<a:kalp_pinkpandahearts:1562191386596606096>',
        aciklama: '10.000 USDT (+130 Sevgi Puanı)'
    },
    {
        id: 'surpriz_15000',
        kod: 'surpriz',
        isim: 'Kocaman Sürpriz Aşk Paketi',
        fiyat: 15000,
        puan: 165,
        emoji: EMOJILER.kalp_joyfulholidaypresents || '<a:kalp_joyfulholidaypresents:1562191429617455154>',
        aciklama: '15.000 USDT (+165 Sevgi Puanı)'
    },
    {
        id: 'yildiz_20000',
        kod: 'yildiz',
        isim: 'Gökyüzünden Tescilli Aşk Yıldızı',
        fiyat: 20000,
        puan: 200,
        emoji: EMOJILER.shinystar || '<:shinystar:1562213170985173065>',
        aciklama: '20.000 USDT (+200 Sevgi Puanı)'
    },
    {
        id: 'saray_35000',
        kod: 'saray',
        isim: 'Büyülü Masal Aşk Sarayı',
        fiyat: 35000,
        puan: 250,
        emoji: EMOJILER.rolesunflower || EMOJILER.kalp_tac || '<a:rolesunflower:1561682315237793813>',
        aciklama: '35.000 USDT (+250 Sevgi Puanı)'
    },
    {
        id: 'ebedi_50000',
        kod: 'ebedi',
        isim: 'Sonsuz Kozmik Aşk Yemini',
        fiyat: 50000,
        puan: 350,
        emoji: EMOJILER.sans_sonsuzluk || EMOJILER.shinystar || '<:sans_sonsuzluk:1565627831504080966>',
        aciklama: '50.000 USDT (+350 Sevgi Puanı)'
    }
];

function rastgeleSec(dizi) {
    return dizi[Math.floor(Math.random() * dizi.length)];
}

function askSeviyesiGetir(puan) {
    const p = Math.max(0, Math.min(500, Number(puan) || 100));
    if (p >= 500) {
        return {
            seviye: 6,
            unvan: 'Sonsuz & Kusursuz Çift',
            emoji: EMOJILER.shinystar || '<:shinystar:1562213170985173065>',
            aciklama: 'Aşkın Mutlak Zirvesi'
        };
    }
    if (p >= 400) {
        return {
            seviye: 5,
            unvan: 'Efsanevi Aşk',
            emoji: EMOJILER.kalp_tac || '<a:pinkheartcrown:1561703770608508970>',
            aciklama: 'Ömürlük Sadakat & Derin Bağ'
        };
    }
    if (p >= 300) {
        return {
            seviye: 4,
            unvan: 'Kırılmaz Bağ',
            emoji: EMOJILER.elmas || '<:96597_msp_diamond:1561710126455586930>',
            aciklama: 'Ruh İkizi Seviyesi'
        };
    }
    if (p >= 200) {
        return {
            seviye: 3,
            unvan: 'Tutkulu Sevgililer',
            emoji: EMOJILER.kalp_fiyonk || '<a:heartribbon:1561703760923856946>',
            aciklama: 'Ateşli & Aşk Dolu Birliktelik'
        };
    }
    if (p >= 150) {
        return {
            seviye: 2,
            unvan: 'Tatlı Çift',
            emoji: EMOJILER.cicek || '<a:pinkgirlyflower:1561703731815256154>',
            aciklama: 'Gözleri Birbirinden Ayrılmayanlar'
        };
    }
    return {
        seviye: 1,
        unvan: 'Yeni Başlayan Âşıklar',
        emoji: EMOJILER.kalp_pembe || '<:pinkrubycrownheart:1561703725683445810>',
        aciklama: 'Taze Çiçekler & Flört Dönemi'
    };
}

function kalpBari(puan) {
    const p = Math.max(0, Math.min(500, Number(puan) || 100));
    const oran = p / 500;
    const yuzde = Math.floor(oran * 100);
    const toplamKare = 8;
    const doluKare = Math.min(toplamKare, Math.max(1, Math.round(oran * toplamKare)));

    const kalpDolu = EMOJILER.kalp_pembe || EMOJILER.kalp || '<:pinkrubycrownheart:1561703725683445810>';
    const kalpBos = EMOJILER.kalp_siyah || EMOJILER.nokta_siyah || '<a:siyahkalp1:1561682324331167764>';

    const doluStr = String(kalpDolu.tag || kalpDolu);
    const bosStr = String(kalpBos.tag || kalpBos);

    const bar = doluStr.repeat(doluKare) + bosStr.repeat(toplamKare - doluKare);
    const unvanBilgisi = askSeviyesiGetir(p);

    return `${bar} **(%${yuzde})**\n> ${unvanBilgisi.emoji} **${unvanBilgisi.unvan}** • \`${p} / 500 Puan\`\n> *${unvanBilgisi.aciklama}*`;
}

async function iliskiDashboardEmbedi(guildId, viewerUser, targetUser = null) {
    const gosterilenUser = targetUser || viewerUser;

    const [evliRows] = await db.pool.query(
        'SELECT partner_id, yuzuk, evlilik_tarihi, COALESCE(ortak_kasa, 0) AS ortak_kasa, COALESCE(sevgi_puani, 100) AS sevgi_puani, son_sarilma FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
        [guildId, gosterilenUser.id]
    );

    if (!evliRows || evliRows.length === 0) {
        const kendiKartimi = gosterilenUser.id === viewerUser.id;
        const aciklama = kendiKartimi
            ? `Görünüşe göre henüz bir eşiniz yok, bekarlık sultanlıktır modunda takılıyorsunuz!\n\n` +
              `> ${EMOJILER.kalp || EMOJILER.kalp_pembe} Kalbinizin sahibine evlilik teklifi etmek için: \`.evlen @kullanıcı\`\n` +
              `> ${EMOJILER.parilti || EMOJILER.shinystar} Evlenince ortak aile kasası, \`.saril\`, \`.op\`, hediyeleşme ve sevgi dereceleri açılır!`
            : `<@${gosterilenUser.id}> henüz evli değil, şu anda bekar!`;

        return {
            evliMi: false,
            embed: new EmbedBuilder()
                .setColor('#e74c3c')
                .setAuthor({
                    name: `${gosterilenUser.username} • İlişki Durumu`,
                    iconURL: gosterilenUser.displayAvatarURL?.()
                })
                .setTitle(`${EMOJILER.kalp_kirik_3d || EMOJILER.ret} Bekarlık Sultanlıktır • Yalnız Kalpler`)
                .setDescription(aciklama)
                .setFooter({ text: 'Yukiora Tech • Aşk & İlişki Sistemi' })
                .setTimestamp()
        };
    }

    const evlilik = evliRows[0];
    const partnerId = evlilik.partner_id;

    let partnerUser = null;
    try {
        partnerUser = await (viewerUser.client?.users?.fetch?.(partnerId) || Promise.resolve(null));
    } catch {
        partnerUser = null;
    }

    const partnerAdi = partnerUser ? partnerUser.username : 'Bilinmeyen Eş';
    const evlilikTarihi = evlilik.evlilik_tarihi ? new Date(evlilik.evlilik_tarihi) : new Date();
    const evliKalinanMs = Math.max(0, Date.now() - evlilikTarihi.getTime());
    const evliGun = Math.floor(evliKalinanMs / (24 * 60 * 60 * 1000));
    const evliSaat = Math.floor((evliKalinanMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    const nikahUnix = Math.floor(evlilikTarihi.getTime() / 1000);

    const simdi = Date.now();
    const sonSarilmaZamani = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;
    const hazirMi = (simdi - sonSarilmaZamani) >= BEKLEME_SURESI_MS;

    let sarilmaDurumStr = '';
    if (hazirMi) {
        sarilmaDurumStr = `${EMOJILER.onay} **Sevgi Gösterisi Hazır!** *(Butonlarla hemen sarılabilir veya öpebilirsiniz)*`;
    } else {
        const hedefTimestamp = Math.floor((sonSarilmaZamani + BEKLEME_SURESI_MS) / 1000);
        const sureIkon = EMOJILER.sure || EMOJILER.kum_saati || '<:sans_kumsaati:1565627834565660762>';
        sarilmaDurumStr = `${sureIkon} **Sonraki Sevgi Gösterisi:** <t:${hedefTimestamp}:R>`;
    }

    const embed = new EmbedBuilder()
        .setColor('#fd79a8')
        .setAuthor({
            name: `${gosterilenUser.username} & ${partnerAdi} • Aşk Kartı`,
            iconURL: gosterilenUser.displayAvatarURL?.()
        })
        .setTitle(`${EMOJILER.yuzuk || EMOJILER.sosyal_yuzuk} Romantik Evlilik & İlişki Masası`)
        .setThumbnail(partnerUser?.displayAvatarURL?.({ extension: 'png', size: 256 }) || gosterilenUser.displayAvatarURL?.())
        .setDescription(
            `### ${EMOJILER.kalp_mor || EMOJILER.kalp} BİRLİKTELİK DETAYLARI\n\n` +
            `> ${EMOJILER.kalp_pembe} **Âşık Çift:** <@${gosterilenUser.id}> ${EMOJILER.kalp_mor || '&'} <@${partnerId}>\n` +
            `> ${EMOJILER.yuzuk || EMOJILER.sosyal_yuzuk} **Yüzük:** \`${evlilik.yuzuk || 'Pırlanta Tektaş'}\`\n` +
            `> ${EMOJILER.sure || EMOJILER.kum_saati} **Nikah Tarihi:** <t:${nikahUnix}:D> (<t:${nikahUnix}:R>)\n` +
            `> ${EMOJILER.parilti || EMOJILER.shinystar} **Birlikte Geçen Süre:** **${evliGun} gün, ${evliSaat} saat**\n` +
            `> ${EMOJILER.cuzdan} **Ortak Aile Kasası:** \`${Number(evlilik.ortak_kasa).toLocaleString('tr-TR')} USDT\`\n` +
            `> ${EMOJILER.rolepinkheart || EMOJILER.kalp_rol} **Sarılma / Öpme:** ${sarilmaDurumStr}\n\n` +
            `### ${EMOJILER.kalp_kirmizi} SEVGİ DERECESİ & AŞK DERECELENDİRMESİ\n` +
            `${kalpBari(Number(evlilik.sevgi_puani))}\n\n` +
            `*${EMOJILER.parilti || EMOJILER.ampul} İpucu: Kasaya para atmak için \`.iliski yatir <tutar/all>\`, hediye göndermek için \`.hediye\` veya aşağıdaki butonları kullanabilirsiniz.*`
        )
        .setFooter({ text: 'Yukiora Tech • 30 Dakikalık Sevgi Cooldown Sistemi Devrede' })
        .setTimestamp();

    return {
        evliMi: true,
        embed,
        evlilik,
        partnerId,
        partnerUser,
        gosterilenUser
    };
}

function iliskiDashboardButonlari(partnerId) {
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`iliski_btn_saril_${partnerId}`)
            .setLabel('Sımsıkı Sarıl')
            .setEmoji(btnEmoji(EMOJILER.rolepinkheart || EMOJILER.kalp_rol || EMOJILER.kalp))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_op_${partnerId}`)
            .setLabel('Tatlı Öpücük')
            .setEmoji(btnEmoji(EMOJILER.kalp_fiyonk || EMOJILER.kalp_pembe))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_sev_${partnerId}`)
            .setLabel('Başı Okşa / Sev')
            .setEmoji(btnEmoji(EMOJILER.kalp_iksir || EMOJILER.kalp_pembe))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_kahve_${partnerId}`)
            .setLabel('Kahve Ismarla')
            .setEmoji(btnEmoji(EMOJILER.ampul || EMOJILER.hediye_kutu))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_dans_${partnerId}`)
            .setLabel('Dans Et')
            .setEmoji(btnEmoji(EMOJILER.dans_sparklystarflowerdance || EMOJILER.parilti))
            .setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`iliski_btn_flort_${partnerId}`)
            .setLabel('Flört Et')
            .setEmoji(btnEmoji(EMOJILER.kalp_nodlovecat || EMOJILER.kalp_pembe))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_uyu_${partnerId}`)
            .setLabel('Birlikte Uyu')
            .setEmoji(btnEmoji(EMOJILER.kalp_pinkpandahearts || EMOJILER.kalp_rol))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_tokat_${partnerId}`)
            .setLabel('Şakacı Tokat')
            .setEmoji(btnEmoji(EMOJILER.yargi || EMOJILER.bomba))
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_hediye_${partnerId}`)
            .setLabel('Hediye Gönder')
            .setEmoji(btnEmoji(EMOJILER.hediye || EMOJILER.hediye_kutu))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_bosan_${partnerId}`)
            .setLabel('Boşan')
            .setEmoji(btnEmoji(EMOJILER.kalp_kirik_3d || EMOJILER.ret))
            .setStyle(ButtonStyle.Danger)
    );

    const row3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`iliski_btn_yatir_${partnerId}`)
            .setLabel('Kasaya Para At')
            .setEmoji(btnEmoji(EMOJILER.ekonomi_para_torbasi || EMOJILER.cuzdan))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`iliski_btn_cek_${partnerId}`)
            .setLabel('Kasadan Para Çek')
            .setEmoji(btnEmoji(EMOJILER.chip_altin || EMOJILER.elmas))
            .setStyle(ButtonStyle.Primary)
    );

    return [row1, row2, row3];
}

/**
 * Hediye satın alma ve eşe teslim etme motoru
 */
async function hediyeSatinAlVeGonder({ guildId, senderUser, targetPartnerId, hediyeId }) {
    const hediye = HEDIYE_KATALOGU.find(h => h.id === hediyeId || h.kod === hediyeId);
    if (!hediye) {
        return { success: false, reason: 'GECERSIZ_HEDIYE', message: 'Geçersiz hediye seçimi!' };
    }

    const sonuc = await db.withTransaction(async conn => {
        const [bRows] = await conn.execute(
            'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, senderUser.id]
        );
        const bakiye = Number(bRows[0]?.bakiye || 0);
        if (bakiye < hediye.fiyat) {
            return { success: false, reason: 'YETERSIZ_BAKIYE', bakiye, fiyat: hediye.fiyat };
        }

        // Cüzdandan hediye parasını düş
        await conn.execute(
            'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?',
            [hediye.fiyat, guildId, senderUser.id]
        );

        // Her iki tarafın evlilik sevgi puanını artır (Maks 500)
        await conn.execute(
            'UPDATE kullanici_evlilik SET sevgi_puani = LEAST(500, COALESCE(sevgi_puani, 100) + ?) WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
            [hediye.puan, guildId, senderUser.id, targetPartnerId]
        );

        const [puanRows] = await conn.execute(
            'SELECT sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
            [guildId, senderUser.id]
        );
        const yeniPuan = Number(puanRows[0]?.sevgi_puani || 100);

        return { success: true, hediye, yeniPuan, kalanBakiye: bakiye - hediye.fiyat };
    });

    return sonuc;
}

module.exports = {
    BEKLEME_SURESI_MS,
    SARILMA_GIFLERI,
    OPME_GIFLERI,
    SEVME_GIFLERI,
    TOKAT_GIFLERI,
    KAHVE_GIFLERI,
    DANS_GIFLERI,
    FLORT_GIFLERI,
    UYU_GIFLERI,
    HEDIYE_KATALOGU,
    kalpBari,
    askSeviyesiGetir,
    iliskiDashboardEmbedi,
    iliskiDashboardButonlari,
    hediyeSatinAlVeGonder,

    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const guildId = interaction.guild?.id;
        const user = interaction.user;

        if (!guildId) return;

        const parts = customId.split('_');

        // ==========================================
        // 1. MODAL SUBMIT İŞLEMLERİ (YATIR / ÇEK)
        // ==========================================
        if (interaction.isModalSubmit()) {
            const eylem = parts[2]; // 'yatir' veya 'cek'
            const partnerId = parts.slice(3).join('_');

            // 1.1 KASAYA PARA YATIR
            if (eylem === 'yatir') {
                const rawGirdi = interaction.fields.getTextInputValue('yatir_miktar')?.trim()?.toLowerCase();
                let miktar = 0;

                const [bRows] = await db.pool.query(
                    'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                const mevcutBakiye = Number(bRows[0]?.bakiye || 0);

                if (['all', 'hepsi', 'tamami', 'tamamı', 'tumu', 'tümü', 'max'].includes(rawGirdi)) {
                    miktar = mevcutBakiye;
                } else {
                    miktar = parseInt(rawGirdi, 10);
                }

                if (isNaN(miktar) || miktar <= 0) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Lütfen ortak kasaya yatırmak için geçerli bir tutar yazın! (Örn: \`500\` veya \`all\`)`,
                        flags: 64
                    });
                }

                if (mevcutBakiye < miktar) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Cüzdanınızda yeterli bakiye bulunmuyor! (Cüzdanınız: \`${mevcutBakiye.toLocaleString('tr-TR')} USDT\`)`,
                        flags: 64
                    });
                }

                const basarili = await db.withTransaction(async conn => {
                    const [bCheck] = await conn.execute(
                        'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                        [guildId, user.id]
                    );
                    if (Number(bCheck[0]?.bakiye || 0) < miktar) return false;

                    await conn.execute(
                        'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?',
                        [miktar, guildId, user.id]
                    );
                    await conn.execute(
                        'UPDATE kullanici_evlilik SET ortak_kasa = COALESCE(ortak_kasa, 0) + ?, sevgi_puani = LEAST(500, COALESCE(sevgi_puani, 100) + 2) WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                        [miktar, guildId, user.id, partnerId]
                    );
                    return true;
                });

                if (!basarili) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} İşlem anında cüzdanınızda yeterli bakiye bulunamadı!`,
                        flags: 64
                    });
                }

                const [kasaRows] = await db.pool.query(
                    'SELECT COALESCE(ortak_kasa, 0) AS ortak_kasa FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                const yeniKasa = Number(kasaRows[0]?.ortak_kasa || 0);

                return await interaction.reply({
                    content: `${EMOJILER.onay} Ortak aile kasasına **${miktar.toLocaleString('tr-TR')} USDT** yatırdınız! ${EMOJILER.cuzdan}\n> ${EMOJILER.cuzdan} **Yeni Ortak Kasa:** \`${yeniKasa.toLocaleString('tr-TR')} USDT\`\n> ${EMOJILER.parilti || EMOJILER.shinystar} *İlişkinize yaptığınız katkı sevgi puanınızı +2 artırdı!*`
                });
            }

            // 1.2 KASADAN PARA ÇEK
            if (eylem === 'cek') {
                const rawGirdi = interaction.fields.getTextInputValue('cek_miktar')?.trim()?.toLowerCase();
                let miktar = 0;

                const [kRows] = await db.pool.query(
                    'SELECT COALESCE(ortak_kasa, 0) AS ortak_kasa FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                const mevcutKasa = Number(kRows[0]?.ortak_kasa || 0);

                if (['all', 'hepsi', 'tamami', 'tamamı', 'tumu', 'tümü', 'max'].includes(rawGirdi)) {
                    miktar = mevcutKasa;
                } else {
                    miktar = parseInt(rawGirdi, 10);
                }

                if (isNaN(miktar) || miktar <= 0) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Lütfen ortak kasadan çekmek için geçerli bir tutar yazın! (Örn: \`250\` veya \`all\`)`,
                        flags: 64
                    });
                }

                if (mevcutKasa < miktar) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Ortak aile kasasında bu kadar para bulunmuyor! (Mevcut Kasa: \`${mevcutKasa.toLocaleString('tr-TR')} USDT\`)`,
                        flags: 64
                    });
                }

                const basarili = await db.withTransaction(async conn => {
                    const [kCheck] = await conn.execute(
                        'SELECT ortak_kasa FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                        [guildId, user.id]
                    );
                    if (Number(kCheck[0]?.ortak_kasa || 0) < miktar) return false;

                    await conn.execute(
                        'UPDATE kullanici_evlilik SET ortak_kasa = ortak_kasa - ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                        [miktar, guildId, user.id, partnerId]
                    );
                    await conn.execute(
                        'INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE bakiye = bakiye + VALUES(bakiye)',
                        [guildId, user.id, miktar]
                    );
                    return true;
                });

                if (!basarili) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Kasada yeterli bakiye bulunamadı!`,
                        flags: 64
                    });
                }

                const kalanKasa = Math.max(0, mevcutKasa - miktar);
                return await interaction.reply({
                    content: `${EMOJILER.onay} Ortak aile kasasından cüzdanınıza **${miktar.toLocaleString('tr-TR')} USDT** çektiniz! ${EMOJILER.cuzdan}\n> ${EMOJILER.cuzdan} **Kalan Ortak Kasa:** \`${kalanKasa.toLocaleString('tr-TR')} USDT\``
                });
            }

            return;
        }

        // ==========================================
        // 2. SELECT MENULER (HEDİYE SEÇİMİ)
        // ==========================================
        if (interaction.isStringSelectMenu()) {
            if (customId.startsWith('iliski_secim_hediye_')) {
                const targetPartner = parts.slice(3).join('_');
                const secilenHediyeId = interaction.values[0];

                const sonuc = await hediyeSatinAlVeGonder({
                    guildId,
                    senderUser: user,
                    targetPartnerId: targetPartner,
                    hediyeId: secilenHediyeId
                });

                if (!sonuc.success) {
                    if (sonuc.reason === 'YETERSIZ_BAKIYE') {
                        return await interaction.reply({
                            content: `${EMOJILER.ret} Bu hediyeyi almak için cüzdanınızda yeterli bakiye bulunmuyor! (Gereken: \`${sonuc.fiyat.toLocaleString('tr-TR')} USDT\`, Cüzdanınız: \`${sonuc.bakiye.toLocaleString('tr-TR')} USDT\`)`,
                            flags: 64
                        });
                    }
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Hediye teslim edilemedi: ${sonuc.message || 'Hata'}`,
                        flags: 64
                    });
                }

                const h = sonuc.hediye;
                const hediyeEmbed = new EmbedBuilder()
                    .setColor('#fd79a8')
                    .setAuthor({
                        name: `${user.username} tarafından romantik bir sürpriz!`,
                        iconURL: user.displayAvatarURL?.()
                    })
                    .setTitle(`${h.emoji} ${h.isim}`)
                    .setDescription(
                        `<@${user.id}>, eşi <@${targetPartner}> için romantik bir jest yaparak **${h.isim}** hediye etti!\n\n` +
                        `> ${EMOJILER.cuzdan} **Hediye Bedeli:** \`${h.fiyat.toLocaleString('tr-TR')} USDT\`\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **Sevgi Kazancı:** \`+${h.puan} Sevgi Puanı\`\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(sonuc.yeniPuan)}`
                    )
                    .setFooter({ text: 'Yukiora Tech • Romantik Hediye Kataloğu' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `${h.emoji} <@${targetPartner}>, eşin <@${user.id}> sana harika bir hediye gönderdi! ${EMOJILER.kalp_pembe}`,
                    embeds: [hediyeEmbed]
                });
            }
            return;
        }

        // ==========================================
        // 3. BUTONLAR (KASA, HEDİYE, SEVGİ, BOŞANMA)
        // ==========================================
        if (interaction.isButton()) {
            const eylem = parts[2];
            const partnerId = parts.slice(3).join('_');

            // 3.1. KASAYA PARA YATIR BUTONU -> MODAL AÇ
            if (eylem === 'yatir') {
                const modal = new ModalBuilder()
                    .setCustomId(`iliski_modal_yatir_${partnerId}`)
                    .setTitle('Ortak Kasaya Para Ekle');

                const miktarInput = new TextInputBuilder()
                    .setCustomId('yatir_miktar')
                    .setLabel('Ne kadar USDT yatıracaksın? (all = hepsi)')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: 500 veya all')
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder().addComponents(miktarInput));
                return await interaction.showModal(modal);
            }

            // 3.2. KASADAN PARA ÇEK BUTONU -> MODAL AÇ
            if (eylem === 'cek') {
                const modal = new ModalBuilder()
                    .setCustomId(`iliski_modal_cek_${partnerId}`)
                    .setTitle('Ortak Kasadan Para Al');

                const miktarInput = new TextInputBuilder()
                    .setCustomId('cek_miktar')
                    .setLabel('Ne kadar USDT çekeceksin? (all = hepsi)')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: 250 veya all')
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder().addComponents(miktarInput));
                return await interaction.showModal(modal);
            }

            // 3.3. HEDİYE MENÜSÜ BUTONU -> SELECT MENU GÖNDER
            if (eylem === 'hediye') {
                const hediyeMenu = new StringSelectMenuBuilder()
                    .setCustomId(`iliski_secim_hediye_${partnerId}`)
                    .setPlaceholder('Eşine göndermek istediğin romantik hediyeyi seç...')
                    .addOptions(
                        HEDIYE_KATALOGU.map(h => ({
                            label: h.isim,
                            description: h.aciklama,
                            value: h.id,
                            emoji: btnEmoji(h.emoji)
                        }))
                    );

                return await interaction.reply({
                    content: `${EMOJILER.hediye || EMOJILER.hediye_kutu} **Romantik Hediye Kataloğu:** Eşinizin kalbini fethedecek bir hediye seçin:`,
                    components: [new ActionRowBuilder().addComponents(hediyeMenu)],
                    flags: 64
                });
            }

            // 3.4. SIMSIKI SARIL (30 Dakika Cooldown)
            if (eylem === 'saril') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Evli değilsiniz! Evlenmek için: \`.evlen @kullanıcı\``,
                        flags: 64
                    });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni sarıldınız! Bir sonraki sarılmaya **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 10);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(SARILMA_GIFLERI);
                const sarilEmbed = new EmbedBuilder()
                    .setColor('#ff7675')
                    .setTitle(`${EMOJILER.rolepinkheart || EMOJILER.kalp_rol} SICACIK BİR SARILMA!`)
                    .setDescription(
                        `<@${user.id}> koşup eşi <@${partnerId}>'ın boynuna sımsıkı sarıldı! Dünyanın en huzurlu ve tatlı anı... ${EMOJILER.kalp_pembe}\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Sarılabilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `${EMOJILER.rolepinkheart || EMOJILER.kalp_rol} <@${partnerId}>, eşin <@${user.id}> sana sımsıkı sarıldı!`,
                    embeds: [sarilEmbed]
                });
            }

            // 3.5. TATLI BİR ÖPÜCÜK (30 Dakika Cooldown)
            if (eylem === 'op') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz!`, flags: 64 });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki öpücüğe **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 10);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(OPME_GIFLERI);
                const opEmbed = new EmbedBuilder()
                    .setColor('#fd79a8')
                    .setTitle(`${EMOJILER.kalp_fiyonk} ROMANTİK BİR ÖPÜCÜK!`)
                    .setDescription(
                        `<@${user.id}> yavaşça yaklaşıp eşi <@${partnerId}>'ın yanağına tatlı ve romantik bir öpücük kondurdu! Kalpler pır pır ediyor... ${EMOJILER.kalp_pembe}\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Öpebilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `${EMOJILER.kalp_fiyonk} <@${partnerId}>, eşin <@${user.id}> seni sımsıcak öptü!`,
                    embeds: [opEmbed]
                });
            }

            // 3.6. BAŞI OKŞA / SEV (30 Dakika Cooldown)
            if (eylem === 'sev') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz!`, flags: 64 });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki sevme için **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 10);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(SEVME_GIFLERI);
                const sevEmbed = new EmbedBuilder()
                    .setColor('#a29bfe')
                    .setTitle(`${EMOJILER.kalp_iksir || EMOJILER.cicek} ŞEFKATLE BAŞ OKŞAMA!`)
                    .setDescription(
                        `<@${user.id}> şefkatle eşi <@${partnerId}>'ın saçlarını okşadı ve gözlerinin içine gülümsedi! Çok tatlısınız... ${EMOJILER.kalp_pembe}\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Sevebilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `${EMOJILER.kalp_iksir || EMOJILER.cicek} <@${partnerId}>, eşin <@${user.id}> senin başını şefkatle okşadı!`,
                    embeds: [sevEmbed]
                });
            }

            // 3.7. KAHVE ISMARLA (30 Dakika Cooldown)
            if (eylem === 'kahve') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz!`, flags: 64 });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki kahve randevusuna **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 10);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(KAHVE_GIFLERI);
                const kahveEmbed = new EmbedBuilder()
                    .setColor('#c8d6e5')
                    .setTitle(`${EMOJILER.ampul || EMOJILER.hediye_kutu} SICACIK BİR KAHVE RANDEVUSU!`)
                    .setDescription(
                        `<@${user.id}> eşi <@${partnerId}> için sıcacık dumanı tüten bir kahve hazırladı ve baş başa sohbet ettiler! Kahve kokulu huzur... ${EMOJILER.kalp_pembe}\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Kahve İçebilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `☕ <@${partnerId}>, eşin <@${user.id}> sana sıcacık bir kahve ikram etti!`,
                    embeds: [kahveEmbed]
                });
            }

            // 3.8. DANS ET (30 Dakika Cooldown)
            if (eylem === 'dans') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz!`, flags: 64 });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki dansa **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 12);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(DANS_GIFLERI);
                const dansEmbed = new EmbedBuilder()
                    .setColor('#e056fd')
                    .setTitle(`${EMOJILER.dans_sparklystarflowerdance || EMOJILER.parilti} ROMANTİK BİR DANS!`)
                    .setDescription(
                        `<@${user.id}> elini uzatıp eşi <@${partnerId}>'ı dansa kaldırdı! Müziğin ve parıltıların eşliğinde büyüleyici bir vals... ${EMOJILER.kalp_pembe}\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+12 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Dans Edebilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `💃🕺 <@${partnerId}>, eşin <@${user.id}> seni romantik bir dansa kaldırdı!`,
                    embeds: [dansEmbed]
                });
            }

            // 3.9. FLÖRT ET / İLTİFAT (30 Dakika Cooldown)
            if (eylem === 'flort') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz!`, flags: 64 });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki flörte **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 10);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(FLORT_GIFLERI);
                const flortEmbed = new EmbedBuilder()
                    .setColor('#ff9ff3')
                    .setTitle(`${EMOJILER.kalp_nodlovecat || EMOJILER.kalp_pembe} TATLI BİR FLÖRT & İLTİFAT!`)
                    .setDescription(
                        `<@${user.id}> eşi <@${partnerId}>'ın kulağına fısıldayarak kalbini eriten bir iltifat etti! Yanaklar al al oldu... ${EMOJILER.kalp_pembe}\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Flört Edebilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `🌸 <@${partnerId}>, eşin <@${user.id}> sana çok tatlı bir iltifat etti!`,
                    embeds: [flortEmbed]
                });
            }

            // 3.10. BİRLİKTE UYU (30 Dakika Cooldown)
            if (eylem === 'uyu') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz!`, flags: 64 });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki sarılıp uyumaya **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 15);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(UYU_GIFLERI);
                const uyuEmbed = new EmbedBuilder()
                    .setColor('#54a0ff')
                    .setTitle(`${EMOJILER.kalp_pinkpandahearts || EMOJILER.kalp_rol} HUZURLU BİR UYKU & CUDDLE!`)
                    .setDescription(
                        `<@${user.id}> ve eşi <@${partnerId}> yumuşacık battaniyenin altında birbirine sarılarak mışıl mışıl uykuya daldı... ${EMOJILER.kalp_pembe}\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+15 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Uyuya Kalabilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `💤 <@${partnerId}>, eşin <@${user.id}> sana sarılarak uykuya daldı!`,
                    embeds: [uyuEmbed]
                });
            }

            // 3.11. ŞAKACI TOKAT (30 Dakika Cooldown)
            if (eylem === 'tokat') {
                const [rows] = await db.pool.query(
                    'SELECT son_sarilma, sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                if (!rows || rows.length === 0) {
                    return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz!`, flags: 64 });
                }

                const son = rows[0]?.son_sarilma ? new Date(rows[0].son_sarilma).getTime() : 0;
                const simdi = Date.now();

                if (simdi - son < BEKLEME_SURESI_MS) {
                    const kalanMs = BEKLEME_SURESI_MS - (simdi - son);
                    const dk = Math.floor(kalanMs / (60 * 1000));
                    const sn = Math.floor((kalanMs % (60 * 1000)) / 1000);
                    const hedefTimestamp = Math.floor((son + BEKLEME_SURESI_MS) / 1000);
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Eşinize daha yeni etkileşimde bulundunuz! Bir sonraki tokat için **${dk} dakika ${sn} saniye** var. (<t:${hedefTimestamp}:R>)`,
                        flags: 64
                    });
                }

                const yeniPuan = Math.min(500, Number(rows[0].sevgi_puani || 100) + 2);
                await db.pool.query(
                    'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [yeniPuan, guildId, user.id, partnerId]
                );

                const gif = rastgeleSec(TOKAT_GIFLERI);
                const tokatEmbed = new EmbedBuilder()
                    .setColor('#ee5253')
                    .setTitle(`${EMOJILER.yargi || EMOJILER.bomba} ŞAKACI BİR TOKAT!`)
                    .setDescription(
                        `<@${user.id}> eşi <@${partnerId}>'a şakacı bir tokat attı!\n\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **+2 Sevgi Puanı** kazanıldı!\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                    )
                    .setImage(gif)
                    .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Tokatlayabilirsiniz' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `💢 <@${partnerId}>, eşin <@${user.id}> sana şakacı bir tokat yapıştırdı!`,
                    embeds: [tokatEmbed]
                });
            }

            // 3.7. BOŞANMA ONAY MENÜSÜ
            if (eylem === 'bosan') {
                const onayButonlari = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`iliski_bosan_onay_${partnerId}`)
                        .setLabel('Evet, Ayrılmak İstiyorum')
                        .setEmoji(btnEmoji(EMOJILER.kalp_kirik_3d || EMOJILER.ret))
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId(`iliski_bosan_iptal_${partnerId}`)
                        .setLabel('Vazgeçtim, Aşkımıza Devam')
                        .setEmoji(btnEmoji(EMOJILER.onay))
                        .setStyle(ButtonStyle.Secondary)
                );

                return await interaction.reply({
                    content: `${EMOJILER.uyari || EMOJILER.ret} **[DUR BİR DAKİKA]** <@${user.id}>, <@${partnerId}> ile yollarınızı gerçekten ayırmak istiyor musunuz? Boşanırsanız ortak aile kasası sıfırlanır ve evlilik bağı sonlandırılır.`,
                    components: [onayButonlari],
                    flags: 64
                });
            }

            // 3.8. BOŞANMA ONAY / İPTAL BUTONLARI
            if (parts[1] === 'bosan') {
                if (parts[2] === 'onay') {
                    const targetPartner = parts.slice(3).join('_');
                    await db.pool.query(
                        'DELETE FROM kullanici_evlilik WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                        [guildId, user.id, targetPartner]
                    );
                    return await interaction.reply({
                        content: `${EMOJILER.kalp_kirik_3d || EMOJILER.ret} <@${user.id}> ve <@${targetPartner}> arasındaki nikah sonlandırıldı. İkinize de hayatınızda mutluluklar dileriz.`
                    });
                }
                if (parts[2] === 'iptal') {
                    return await interaction.reply({
                        content: `${EMOJILER.onay} Boşanmaktan vazgeçildi, yuva kurtuldu! Mutluluğunuz daim olsun. ${EMOJILER.kalp_pembe}`,
                        flags: 64
                    });
                }
            }
        }
    }
};
