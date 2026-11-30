'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

// Discord Sunucu İçi Kalıcı Asset CDN URL'i (Sıfır gecikme & anında yükleme için)
const CDN_GIF_URL = 'https://cdn.discordapp.com/attachments/1535952635230822410/1564188881988096080/rolbilgi.gif';

// Özel Uygulama & Sunucu Emojileri
const EMOJILER = {
    lvl5: '<:emoji_150:1541714074855936030>',
    lvl10: '<:emoji_151:1541716240307847250>',
    lvl15: '<:emoji_154:1541717794578759710>',
    lvl20: '<:emoji_152:1541717607332315236>',
    lvl25: '<:emoji_153:1541717735845793862>',
    lvl30: '<:emoji_155:1541722751298179133>',
    lvl40: '<:emoji_155:1541722689935511563>',
    lvl50: '<:emoji_157:1541723220657442836>',
    lvl60: '<:emoji_158:1541724027456847894>',
    bildirim: '<:emoji_186:1544976636360007720>',
    botUye: '<:emoji_185:1544976591421968505>',
    ozel: '<:emoji_178:1544318891751374971>',
    ustDuzey: '<:emoji_171:1544278676978278410>',
    yoneticiEkibi: '<:emoji_176:1544280444000804864>',
    yonetimKadrosu: '<:emoji_172:1544278785191579729>',
    yetkiliEkibi: '<:emoji_177:1544280509428006912>',
    ustYetkili: '<:emoji_173:1544278830041141280>',
    altYetkili: '<:emoji_174:1544278865982001162>',
    yetkiliTurleri: '<:emoji_175:1544279041366827121>'
};

// Rol ID Sabitleri
const ROLLER = {
    // Seviye
    genin: '1538815439424192562',
    jonin: '1538818802538651648',
    bushi: '1541699155120881734',
    daimyo: '1541699436261019649',
    kaze: '1541699721742131261',
    kenshi: '1541700019206357054',
    chunin: '1541700225704403104',
    kage: '1541700497361342514',
    hikari: '1541700661085995139',

    // Bildirim
    etkinlikPing: '1538554528834650225',
    sohbetPing: '1538554598531268659',
    smashPassPing: '1538554664503607398',
    cekilisPing: '1538554782208491551',
    karsilamaPing: '1538555543394713762',
    oyuncuBulma: '1538555629785063464',
    opOldurEvlenPing: '1538555848383799376',

    // Bot & Üye
    partner: '1538555449375326328',
    members: '1528194957779796019',
    bot: '1528858606005387345',

    // Özel
    elite: '1538552252824944654',
    ascended: '1524716894077321226',
    editor: '1536723496196116543',
    guild: '1542253489156259991',
    special: '1538550079885942934',
    senpai: '1532329235900006530',
    premium: '1526663938886992056',
    kizoku: '1532328185377591396',
    haftaninSesli: '1544321404567289946',
    haftaninChat: '1544321456396312596',

    // Yönetim & Yetkili
    kurucu: '1525441253582438460',
    tech: '1528175770508198019',
    yonetimEkibi: '1538109913757384734',
    ronin: '1528126757583065098',
    hayate: '1528129630068936704',
    hatamoto: '1544052548527456297',
    yetkiliEkibi: '1541475180830916648',
    choso: '1528141965537837197',
    shogun: '1544053373014249512',
    zen: '1528141303009906868',
    sora: '1528141965613465660',
    kaizen: '1528141472648663152',
    kohai: '1528141965022072863',
    partnerYetkilisi: '1529227615590678568',
    sohbetYetkilisi: '1543956423585570837',
    sesYetkilisi: '1543956322100445215',
    ticketYetkilisi: '1530281317034361063'
};

const RENK_TEMA = 0x3ae1f1; // #3ae1f1 Pastel Neon Turkuaz / Cyan
const RENK_SEVIYE = 0x9be2f6; // #9be2f6 Açık Pastel Mavi

/**
 * Başlık & Banner Embed'i (Discord CDN üzerinden anında yüklenir)
 */
function olusturBannerEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setTitle('YUKİORA • ROL BİLGİLENDİRME REHBERİ')
        .setDescription(
            'Sunucumuzdaki seviye avantajları, bildirim rolleri, özel üye ayrıcalıkları ve yetkili kadromuzun hiyerarşisi aşağıda tek bir panel altında toplanmıştır.\n\n' +
            '*Aşağıdaki açılır menüden veya butonlardan dilediğiniz kategoriyi seçerek ayrıntılı bilgilere anında ulaşabilirsiniz.*'
        )
        .setImage(CDN_GIF_URL);
}

/**
 * 1. Kategori: Genel Bakış & Kompakt Tam Liste Embed'i
 */
function olusturGenelBakisEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setTitle('TÜM SUNUCU ROLLERİ & AYRICALIKLARI (GENEL BAKIŞ)')
        .setDescription('Sunucumuzdaki tüm seviye avantajları, bildirim rolleri, özel ayrıcalıklar ve yönetim kadrosu tek bakışta aşağıdadır:')
        .addFields(
            {
                name: `${EMOJILER.seviye || EMOJILER.parilti} SUNUCU SEVİYE AVANTAJLARI (Level 5 → 60)`,
                value: 
                    `${EMOJILER.lvl5} **Level 5** • <@&${ROLLER.genin}>: Harici Emoji & Tepki (Reaksiyon)\n` +
                    `${EMOJILER.lvl10} **Level 10** • <@&${ROLLER.jonin}>: #2. Renk Paleti & Harici Çıkartma\n` +
                    `${EMOJILER.lvl15} **Level 15** • <@&${ROLLER.bushi}>: Görsel Paylaşımı *(Ayrı Gösterilir)*\n` +
                    `${EMOJILER.lvl20} **Level 20** • <@&${ROLLER.daimyo}>: İsim Değiştirme, Link, #3. Renk Paleti\n` +
                    `${EMOJILER.lvl25} **Level 25** • <@&${ROLLER.kaze}>: Ses Paneli Kullanım İzni\n` +
                    `${EMOJILER.lvl30} **Level 30** • <@&${ROLLER.kenshi}>: #4. Renk Paleti Erişim Hakkı\n` +
                    `${EMOJILER.lvl40} **Level 40** • <@&${ROLLER.chunin}>: #5. Renk Paleti & Eğlence Yetkilisi\n` +
                    `${EMOJILER.lvl50} **Level 50** • <@&${ROLLER.kage}>: 2 Renk Kombinasyonlu Özel Rol\n` +
                    `${EMOJILER.lvl60} **Level 60** • <@&${ROLLER.hikari}>: İsimli, Simgeli & 2 Renkli Özel Rol\n` +
                    '-# Sohbet ettikçe seviye atlarsınız • Keyifli vakitler dileriz!',
                inline: false
            },
            {
                name: `${EMOJILER.bildirim} BİLDİRİM ROLLERİ`,
                value:
                    `<@&${ROLLER.etkinlikPing}> — Sunucu etkinlik duyuruları\n` +
                    `<@&${ROLLER.sohbetPing}> — Sohbet canlandırma bildirimleri\n` +
                    `<@&${ROLLER.smashPassPing}> — Smash or Pass etkinlik duyuruları\n` +
                    `\`@・︙VS & Anket Ping\` — Karakter vs anketleri & oylamalar\n` +
                    `<@&${ROLLER.cekilisPing}> — Çekiliş ve ödüllü etkinlik duyuruları\n` +
                    `<@&${ROLLER.karsilamaPing}> — Yeni üyeleri karşılama bildirim rolü\n` +
                    `<@&${ROLLER.oyuncuBulma}> — Sunucuda oyun arkadaşı bulma rolü\n` +
                    `<@&${ROLLER.opOldurEvlenPing}> — Öp / Öldür / Evlen oylama bildirimleri`,
                inline: false
            },
            {
                name: `${EMOJILER.botUye} BOT & ÜYE ROLLERİ`,
                value:
                    `<@&${ROLLER.partner}> — Partnerlik amacıyla gelen üyelerimizin rolü\n` +
                    `<@&${ROLLER.members}> — Sunucumuzun üye rolü\n` +
                    `<@&${ROLLER.bot}> — Sunucu içerisinde kullanılan sistem botlarının rolü`,
                inline: false
            },
            {
                name: `${EMOJILER.ozel} ÖZEL ROLLER`,
                value:
                    `<@&${ROLLER.elite}> — Kurucu Tanıdıkları • <@&${ROLLER.ascended}> — Sunucu Boostçuları\n` +
                    `<@&${ROLLER.editor}> — Yuki Editörleri • <@&${ROLLER.guild}> — Sunucu Tagı Alanlar\n` +
                    `<@&${ROLLER.special}> — Özel / Dost Sahipleri • <@&${ROLLER.senpai}> — Emektar Üyeler\n` +
                    `<@&${ROLLER.premium}> — Sevilen / Yakın Üyeler • <@&${ROLLER.kizoku}> — Aktif / Etkinlik Üyeleri\n` +
                    `<@&${ROLLER.haftaninSesli}> — Haftanın Ses Aktifi • <@&${ROLLER.haftaninChat}> — Haftanın Chat Aktifi`,
                inline: false
            },
            {
                name: `${EMOJILER.rules} YUKİORA YETKİLİ HİYERARŞİSİ`,
                value:
                    `${EMOJILER.ustDuzey} **Üst Düzey:** <@&${ROLLER.kurucu}> • <@&${ROLLER.tech}>\n` +
                    `${EMOJILER.yoneticiEkibi} **Yönetici Ekibi:** <@&${ROLLER.yonetimEkibi}>\n` +
                    `${EMOJILER.yonetimKadrosu} **Yönetim:** <@&${ROLLER.ronin}> (Baş) • <@&${ROLLER.hayate}> (Orta) • <@&${ROLLER.hatamoto}> (Alt)\n` +
                    `${EMOJILER.yetkiliEkibi} **Yetkili Ekibi:** <@&${ROLLER.yetkiliEkibi}>\n` +
                    `${EMOJILER.ustYetkili} **Üst Yetkililer:** <@&${ROLLER.choso}> (Baş Admin) • <@&${ROLLER.shogun}> (Admin) • <@&${ROLLER.zen}> (Baş Mod)\n` +
                    `${EMOJILER.altYetkili} **Alt Yetkililer:** <@&${ROLLER.sora}> (Moderatör) • <@&${ROLLER.kaizen}> • <@&${ROLLER.kohai}> (Deneme)\n` +
                    `${EMOJILER.yetkiliTurleri} **Birim Yetkilileri:** <@&${ROLLER.partnerYetkilisi}> • <@&${ROLLER.sohbetYetkilisi}> • <@&${ROLLER.sesYetkilisi}> • <@&${ROLLER.ticketYetkilisi}>`,
                inline: false
            }
        )
        .setFooter({ text: 'Yukiora Tech' });
}

/**
 * 2. Kategori: Seviye Avantajları Embed'i (Tam Detaylı)
 */
function olusturSeviyeEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_SEVIYE)
        .setTitle('SUNUCU SEVİYE AVANTAJLARI')
        .setDescription(
            'Sunucumuzda aktif sohbet ederek kazanabileceğiniz seviye rollerinin sağladığı tüm ayrıcalıklar aşağıda listelenmiştir.\n'
        )
        .addFields(
            {
                name: `${EMOJILER.lvl5} Level 5`,
                value: `Rol: <@&${ROLLER.genin}>\n• Harici Emoji Kullanımı\n• Tepki (Reaksiyon) Ekleme Yetkisi\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl10} Level 10`,
                value: `Rol: <@&${ROLLER.jonin}>\n• Harici Emoji & Çıkartma Kullanımı\n• **#2. Renk Paleti** Erişim Hakkı\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl15} Level 15`,
                value: `Rol: <@&${ROLLER.bushi}>\n• Harici Emoji & Çıkartma Kullanımı\n• Görsel Paylaşım İzni\n*(Üye listesinde ayrı gösterilir)*\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl20} Level 20`,
                value: `Rol: <@&${ROLLER.daimyo}>\n• Harici Emoji & Çıkartma Kullanımı\n• **İsim Değiştirme Yetkisi**\n• Görsel & Bağlantı (Link) Paylaşımı\n• **#3. Renk Paleti** Erişim Hakkı\n*(Üye listesinde ayrı gösterilir)*\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl25} Level 25`,
                value: `Rol: <@&${ROLLER.kaze}>\n• Harici Emoji & Çıkartma Kullanımı\n• İsim Değiştirme Yetkisi\n• Görsel & Link Paylaşımı\n• Ses Paneli Kullanım İzni\n*(Üye listesinde ayrı gösterilir)*\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl30} Level 30`,
                value: `Rol: <@&${ROLLER.kenshi}>\n• Harici Emoji & Çıkartma Kullanımı\n• İsim Değiştirme Yetkisi\n• Görsel & Link Paylaşımı\n• Ses Paneli Kullanım İzni\n• **#4. Renk Paleti** Erişim Hakkı\n*(Üye listesinde ayrı gösterilir)*\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl40} Level 40`,
                value: `Rol: <@&${ROLLER.chunin}>\n• Harici Emoji & Çıkartma Kullanımı\n• İsim Değiştirme Yetkisi\n• Görsel & Link Paylaşımı\n• Ses Paneli Kullanım İzni\n• **#5. Renk Paleti** Erişim Hakkı\n• Eğlence Kanallarında Yetkililik İmkânı\n*(Üye listesinde ayrı gösterilir)*\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl50} Level 50`,
                value: `Rol: <@&${ROLLER.kage}>\n• Harici Emoji & Çıkartma Kullanımı\n• İsim Değiştirme Yetkisi\n• Görsel & Link Paylaşımı\n• Ses Paneli Kullanım İzni\n• **İstediği 2 Renk Kombinasyonlu Özel Rol**\n• Eğlence Kanallarında Yetkililik İmkânı\n*(Üye listesinde ayrı gösterilir)*\n`,
                inline: false
            },
            {
                name: `${EMOJILER.lvl60} Level 60`,
                value: `Rol: <@&${ROLLER.hikari}>\n• Harici Emoji & Çıkartma Kullanımı\n• İsim Değiştirme Yetkisi\n• Görsel & Link Paylaşımı\n• Ses Paneli Kullanım İzni\n• **İstediği 2 Renk Kombinasyonlu, Simgeli ve İsimli Özel Rol**\n• Eğlence Kanallarında Yetkililik İmkânı\n*(Üye listesinde ayrı gösterilir)*`,
                inline: false
            }
        )
        .setFooter({ text: 'Yukiora Tech' });
}

/**
 * 3. Kategori: Bildirim Rolleri Embed'i (Tam Detaylı)
 */
function olusturBildirimEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setTitle(`${EMOJILER.bildirim} BİLDİRİM ROLLERİ`)
        .setDescription(
            `<@&${ROLLER.etkinlikPing}> — Sunucumuzda düzenlenen eğlenceli etkinliklerden anında haberdar olmanızı sağlar.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.sohbetPing}> — Sohbeti canlandırmak amacıyla günlük olarak gönderilen mesajların bildirimini alırsınız.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.smashPassPing}> — Günlük olarak paylaşılan Smash or Pass etkinliklerinden haberdar olmak isteyenler içindir.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `\`@・︙VS & Anket Ping\` — İki karakter arasındaki çekişmeli vs anketlerini ve oylamaları kaçırmamanızı sağlar.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.cekilisPing}> — Sunucumuzda gerçekleştirilen çekilişler ve ödüllü etkinlikler için bildirim almanızı sağlar.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.karsilamaPing}> — Yukiora ailesine yeni katılan üyelerimizi sıcak bir şekilde karşılamak için verilen bildirim rolüdür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.oyuncuBulma}> — Sunucumuzda oyun arkadaşı bulmak veya takımlara katılmak için etiketleyebileceğiniz roldür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.opOldurEvlenPing}> — Günlük olarak düzenlenen Öp / Öldür / Evlen oylamalarından haberdar olmanızı sağlar.`
        )
        .setFooter({ text: 'Yukiora Tech' });
}

/**
 * 4. Kategori: Bot & Üye Rolleri Embed'i (Tam Detaylı)
 */
function olusturBotUyeEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setTitle(`${EMOJILER.botUye} BOT & ÜYE ROLLERİ`)
        .setDescription(
            `<@&${ROLLER.partner}> — Sunucumuza partnerlik amacıyla gelen üyelerimizin rolüdür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.members}> — Sunucumuzun üye rolüdür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.bot}> — Sunucumuzda iyi vakit geçirmeniz için sunucu içerisinde kullandığımız sistem botlarının rolüdür.`
        )
        .setFooter({ text: 'Yukiora Tech' });
}

/**
 * 5. Kategori: Özel Roller Embed'i (Tam Detaylı)
 */
function olusturOzelRollerEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setTitle(`${EMOJILER.ozel} ÖZEL ROLLER`)
        .setDescription(
            `<@&${ROLLER.elite}> — Kurucu tanıdıklarına verilen özel roldür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.ascended}> — Sunucumuza boost basan destekçilerimize verilen roldür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.editor}> — Edit konusunda kendini kanıtlamış üyelerimize verilir.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.guild}> — Sunucu tagını alan üyelerimize otomatik verilir.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.special}> — Dost veya yakın sunucu sahiplerine verilen roldür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.senpai}> — Saygın ve emektar üyelerimize verilen roldür.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.premium}> — Sunucumuzdaki yakın ve sevilen üyelerimize verilir.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.kizoku}> — Aktiflik sağlayan ve etkinliklere katılan üyelere verilir.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.haftaninSesli}> — Haftalık sesli kanallarda en çok vakit geçiren üyemize verilir.\n` +
            `⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n` +
            `<@&${ROLLER.haftaninChat}> — Haftalık sohbet kanallarında en çok mesaj atan üyemize verilir.`
        )
        .setFooter({ text: 'Yukiora Tech' });
}

/**
 * 6. Kategori: Yetkili Hiyerarşisi Embed'i (Tam Detaylı)
 */
function olusturYetkiliEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setTitle('YUKİORA ROL BİLGİLENDİRME')
        .setDescription(
            'Sunucumuzdaki tüm yönetim ve yetkili kadrosunun rol hiyerarşisi ve sorumlulukları aşağıda listelenmiştir.\n'
        )
        .addFields(
            {
                name: `${EMOJILER.ustDuzey} ÜST DÜZEY`,
                value: `<@&${ROLLER.kurucu}> — Kurucu ve kurucu ortaklarının sahip olduğu roldür.\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.tech}> — Daha iyi bir Yukiora için geliştirilmiş botlarımızın sahip olduğu roldür.\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                inline: false
            },
            {
                name: `${EMOJILER.yoneticiEkibi} 𝗬Ö𝗡𝗘𝗧İ𝗖İ 𝗘𝗞İ𝗕İ`,
                value: `<@&${ROLLER.yonetimEkibi}>\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                inline: false
            },
            {
                name: `${EMOJILER.yonetimKadrosu} YÖNETİM KADROSU`,
                value: `<@&${ROLLER.ronin}> — Baş Yönetici\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.hayate}> — Orta Yönetici\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.hatamoto}> — Alt Yönetici\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                inline: false
            },
            {
                name: `${EMOJILER.yetkiliEkibi} 𝗬𝗘𝗧𝗞İ𝗟İ 𝗘𝗞İ𝗕İ`,
                value: `<@&${ROLLER.yetkiliEkibi}>\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                inline: false
            },
            {
                name: `${EMOJILER.ustYetkili} ÜST YETKİLİ TÜRLERİ`,
                value: `<@&${ROLLER.choso}> — Baş Admin / Yönetim Stajı\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.shogun}> — Admin Ekibi\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.zen}> — Baş Moderatör Ekibi\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                inline: false
            },
            {
                name: `${EMOJILER.altYetkili} ALT YETKİLİ TÜRLERİ`,
                value: `<@&${ROLLER.sora}> — Moderatör Ekibi\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.kaizen}> — Denemeyi başarıyla tamamlayan yetkililerimizin eriştiği rol\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.kohai}> — Deneme yetkilisidir, ilk yetkili rolümüzdür\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯`,
                inline: false
            },
            {
                name: `${EMOJILER.yetkiliTurleri} YETKİLİ TÜRLERİ`,
                value: `<@&${ROLLER.partnerYetkilisi}> — Sunucumuzun büyümesi adına partnerlik yapan ekibimizdir\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.sohbetYetkilisi}> — Yazılı kanalları gözlemleyen genel chat idaresi ile ilgilenen yetkili rolüdür\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.sesYetkilisi}> — Sesli kanallarını gözlemleyen genel ses idaresi ile ilgilenen yetkili rolüdür\n⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯\n<@&${ROLLER.ticketYetkilisi}> — Açılan ticketlarla ilgilenme yetkisi olan yetkililerdir`,
                inline: false
            }
        )
        .setFooter({ text: 'Yukiora Tech' });
}

/**
 * Açılır Menü ve Buton Bileşenleri (Discord Developer Portal Emojileriyle)
 */
function olusturBilesenler(aktifKategori = 'genel') {
    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('rolbilgi_kategori_secim')
        .setPlaceholder('İncelemek istediğiniz rol kategorisini seçin...')
        .addOptions([
            {
                label: 'Genel Bakış & Tüm Roller',
                value: 'genel',
                description: 'Tüm rol sistemi özeti ve hızlı indeks',
                emoji: { id: '1561682275714867310', name: 'roles' },
                default: aktifKategori === 'genel'
            },
            {
                label: 'Sunucu Seviye Avantajları',
                value: 'seviye',
                description: 'Level 5 - 60 arası seviye rollerinin ayrıcalıkları',
                emoji: { id: '1561704285400731738', name: 'whitedrippingneonglowingcrown', animated: true },
                default: aktifKategori === 'seviye'
            },
            {
                label: 'Bildirim Rolleri',
                value: 'bildirim',
                description: 'Etkinlik, sohbet, çekiliş ve duyuru pingleri',
                emoji: { id: '1561682303539871786', name: 'animated_announcements', animated: true },
                default: aktifKategori === 'bildirim'
            },
            {
                label: 'Bot & Üye Rolleri',
                value: 'botuye',
                description: 'Partner, üye ve sistem botları rolleri',
                emoji: { id: '1561704308561678396', name: 'holographicroleicon' },
                default: aktifKategori === 'botuye'
            },
            {
                label: 'Özel Roller',
                value: 'ozel',
                description: 'Ascended (Boost), tag, dost, VIP ve aktiflik rolleri',
                emoji: { id: '1561704314781958225', name: '96597_msp_diamond' },
                default: aktifKategori === 'ozel'
            },
            {
                label: 'Yönetim & Yetkili Kadrosu',
                value: 'yetkili',
                description: 'Üst Düzey, Yönetim, Admin ve Moderatör hiyerarşisi',
                emoji: { id: '1561773530616434759', name: 'rules' },
                default: aktifKategori === 'yetkili'
            }
        ]);

    const selectRow = new ActionRowBuilder().addComponents(selectMenu);

    const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rolbilgi_btn_genel')
            .setLabel('Genel')
            .setEmoji({ id: '1561682275714867310', name: 'roles' })
            .setStyle(aktifKategori === 'genel' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('rolbilgi_btn_seviye')
            .setLabel('Seviye')
            .setEmoji({ id: '1561704285400731738', name: 'whitedrippingneonglowingcrown', animated: true })
            .setStyle(aktifKategori === 'seviye' ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('rolbilgi_btn_bildirim')
            .setLabel('Bildirimler')
            .setEmoji({ id: '1561682303539871786', name: 'animated_announcements', animated: true })
            .setStyle(aktifKategori === 'bildirim' ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('rolbilgi_btn_ozel')
            .setLabel('Özel Roller')
            .setEmoji({ id: '1561704314781958225', name: '96597_msp_diamond' })
            .setStyle(aktifKategori === 'ozel' ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('rolbilgi_btn_yetkili')
            .setLabel('Yetkililer')
            .setEmoji({ id: '1561773530616434759', name: 'rules' })
            .setStyle(aktifKategori === 'yetkili' ? ButtonStyle.Primary : ButtonStyle.Secondary)
    );

    return [selectRow, btnRow];
}

/**
 * Belirtilen kategoriye göre Embed ve Bileşen paketini hazırlar (Sıfır gecikmeli)
 */
function panelVerisiUret(kategori = 'genel') {
    const banner = olusturBannerEmbed();
    let embeds = [];

    switch (kategori) {
        case 'seviye':
            embeds = [banner, olusturSeviyeEmbed()];
            break;
        case 'bildirim':
            embeds = [banner, olusturBildirimEmbed()];
            break;
        case 'botuye':
            embeds = [banner, olusturBotUyeEmbed()];
            break;
        case 'ozel':
            embeds = [banner, olusturOzelRollerEmbed()];
            break;
        case 'yetkili':
            embeds = [banner, olusturYetkiliEmbed()];
            break;
        case 'genel':
        case 'tumu':
        default:
            embeds = [banner, olusturGenelBakisEmbed()];
            break;
    }

    const components = olusturBilesenler(kategori);
    return { embeds, components, files: [] };
}

/**
 * Discord Etkileşim Yöneticisi (Anlık, donmasız güncelleme)
 */
async function etkilesimiIsle(interaction) {
    if (!interaction.isStringSelectMenu() && !interaction.isButton()) return false;

    let secilenKategori = 'genel';

    if (interaction.isStringSelectMenu() && interaction.customId === 'rolbilgi_kategori_secim') {
        secilenKategori = interaction.values[0] || 'genel';
    } else if (interaction.isButton() && interaction.customId.startsWith('rolbilgi_btn_')) {
        secilenKategori = interaction.customId.replace('rolbilgi_btn_', '');
    } else {
        return false;
    }

    try {
        const veri = panelVerisiUret(secilenKategori);
        await interaction.update({
            embeds: veri.embeds,
            components: veri.components
        });
        return true;
    } catch (err) {
        console.error('[Rol Bilgi Paneli Etkileşim Hatası]:', err);
        return false;
    }
}

module.exports = {
    panelVerisiUret,
    etkilesimiIsle,
    olusturBannerEmbed,
    olusturGenelBakisEmbed,
    olusturSeviyeEmbed,
    olusturBildirimEmbed,
    olusturBotUyeEmbed,
    olusturOzelRollerEmbed,
    olusturYetkiliEmbed,
    CDN_GIF_URL,
    ROLLER,
    EMOJILER
};
