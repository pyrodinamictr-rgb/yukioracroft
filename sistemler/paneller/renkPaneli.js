'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    PermissionFlagsBits
} = require('discord.js');
const { EMOJILER } = require('../emojiler.js');

// Renk Paneli Başlık GIF Banner'ı
const RENK_BANNER_GIF = 'https://cdn.discordapp.com/attachments/1528178784400834742/1546475976131743794/file_00000000916481f5a759ba4889bfe98c.gif?ex=6adfdc3c&is=6ade8abc&hm=bf9afbc43b1147b6bb833583a95fa72dce83dab0f81a83e1bdf8ef525c5c1cdc&';

const RENK_TEMA = 0x3ae1f1;

// Seviye Rolleri Hiyerarşisi (Min level kontrolü için)
const LEVEL_ROLLER = [
    { id: '1538815439424192562', lvl: 5, name: 'Genin ⌞+5⌝' },
    { id: '1538818802538651648', lvl: 10, name: 'Jonin ⌞+10⌝' },
    { id: '1541699155120881734', lvl: 15, name: 'Bushi ⌞15⌝' },
    { id: '1541699436261019649', lvl: 20, name: 'Daimyo ⌞20⌝' },
    { id: '1541699721742131261', lvl: 25, name: 'Kaze ⌞25⌝' },
    { id: '1541700019206357054', lvl: 30, name: 'Kenshi ⌞30⌝' },
    { id: '1541700225704403104', lvl: 40, name: 'Chunin ⌞40⌝' },
    { id: '1541700497361342514', lvl: 50, name: 'Kage ⌞50⌝' },
    { id: '1541700661085995139', lvl: 60, name: 'Hikari ⌞60⌝' }
];

// 5 Renk Paleti Tanımı
const PALETLER = {
    1: {
        no: 1,
        baslik: 'Renk Paleti 1',
        gerekliRolId: null,
        minLevel: 0,
        aciklama: 'Bu roller sunucuya girdiğinizden itibaren hiçbir koşul koyulmadan yararlanacağınız renk paletidir.',
        listeBasligi: `${EMOJILER.roles} **Renk Listesi:**`,
        renkler: [
            {
                label: 'Kırmızı',
                roleId: '1529184546673655838',
                emojiTag: '<a:3140redspinningpixelheart:1529928882776444948>',
                emojiObj: { id: '1529928882776444948', name: '3140redspinningpixelheart', animated: true },
                desc: 'Kırmızı renk rolü'
            },
            {
                label: 'Yeşil',
                roleId: '1529185537783758978',
                emojiTag: '<a:7517greenspinningpixelheart:1529929134829211819>',
                emojiObj: { id: '1529929134829211819', name: '7517greenspinningpixelheart', animated: true },
                desc: 'Yeşil renk rolü'
            },
            {
                label: 'Mavi',
                roleId: '1529183606205845624',
                emojiTag: '<a:emoji_131:1538871240645804093>',
                emojiObj: { id: '1538871240645804093', name: 'emoji_131', animated: true },
                desc: 'Mavi renk rolü'
            },
            {
                label: 'Turuncu',
                roleId: '1529187577893228555',
                emojiTag: '<a:7695lightorangespinningpixelhear:1529929163241422991>',
                emojiObj: { id: '1529929163241422991', name: '7695lightorangespinningpixelhear', animated: true },
                desc: 'Turuncu renk rolü'
            },
            {
                label: 'Turkuaz',
                roleId: '1529183733540847816',
                emojiTag: '<a:6472tealspinningpixelheart:1529928991530811462>',
                emojiObj: { id: '1529928991530811462', name: '6472tealspinningpixelheart', animated: true },
                desc: 'Turkuaz renk rolü'
            },
            {
                label: 'Lacivert',
                roleId: '1529183881138274424',
                emojiTag: '<a:emoji_131:1538871410737422357>',
                emojiObj: { id: '1538871410737422357', name: 'emoji_131', animated: true },
                desc: 'Lacivert renk rolü'
            },
            {
                label: 'Mor',
                roleId: '1529183275946479869',
                emojiTag: '<a:5344purplespinningpixelheart:1529928961436418149>',
                emojiObj: { id: '1529928961436418149', name: '5344purplespinningpixelheart', animated: true },
                desc: 'Mor renk rolü'
            },
            {
                label: 'Pembe',
                roleId: '1529183437443956937',
                emojiTag: '<a:7814lightpurplespinningpixelhear:1529929186171687153>',
                emojiObj: { id: '1529929186171687153', name: '7814lightpurplespinningpixelhear', animated: true },
                desc: 'Pembe renk rolü'
            },
            {
                label: 'Sarı',
                roleId: '1529184235393384468',
                emojiTag: '<a:7245yellowspinningpixelheart:1529929108027473970>',
                emojiObj: { id: '1529929108027473970', name: '7245yellowspinningpixelheart', animated: true },
                desc: 'Sarı renk rolü'
            },
            {
                label: 'Siyah',
                roleId: '1529185751873490944',
                emojiTag: '<a:7074blackspinningpixelheart:1529929019514949652>',
                emojiObj: { id: '1529929019514949652', name: '7074blackspinningpixelheart', animated: true },
                desc: 'Siyah renk rolü'
            }
        ]
    },
    2: {
        no: 2,
        baslik: 'Renk Paleti 2',
        gerekliRolId: '1538818802538651648', // Jonin 10
        minLevel: 10,
        aciklama: 'Bu paletten yalnızca belirli bir seviyeye (**<@&1538818802538651648>**) sahip kullanıcılar yararlanabilir.',
        listeBasligi: `${EMOJILER.roles} **Renk Listesi:**`,
        renkler: [
            {
                label: 'Açık Kırmızı',
                roleId: '1539224687165309018',
                emojiTag: '<a:emoji_136:1539223491985809500>',
                emojiObj: { id: '1539223491985809500', name: 'emoji_136', animated: true },
                desc: 'Açık Kırmızı renk rolü'
            },
            {
                label: 'Açık Sarı',
                roleId: '1539226636581601350',
                emojiTag: '<a:emoji_136:1539223473963012146>',
                emojiObj: { id: '1539223473963012146', name: 'emoji_136', animated: true },
                desc: 'Açık Sarı renk rolü'
            },
            {
                label: 'Açık Yeşil',
                roleId: '1539223779341893722',
                emojiTag: '<a:emoji_133:1539223306870464553>',
                emojiObj: { id: '1539223306870464553', name: 'emoji_133', animated: true },
                desc: 'Açık Yeşil renk rolü'
            },
            {
                label: 'Açık Mavi',
                roleId: '1539224441240952833',
                emojiTag: '<a:emoji_135:1539223363682181140>',
                emojiObj: { id: '1539223363682181140', name: 'emoji_135', animated: true },
                desc: 'Açık Mavi renk rolü'
            },
            {
                label: 'Açık Pembe',
                roleId: '1529184019554766928',
                emojiTag: '<a:emoji_134:1539223325027340432>',
                emojiObj: { id: '1539223325027340432', name: 'emoji_134', animated: true },
                desc: 'Açık Pembe renk rolü'
            },
            {
                label: 'Açık Kahverengi',
                roleId: '1539224558610030683',
                emojiTag: '<a:emoji_138:1539226180723671160>',
                emojiObj: { id: '1539226180723671160', name: 'emoji_138', animated: true },
                desc: 'Açık Kahverengi renk rolü'
            },
            {
                label: 'Beyaz',
                roleId: '1539225373148184656',
                emojiTag: '<a:emoji_132:1539223263719202926>',
                emojiObj: { id: '1539223263719202926', name: 'emoji_132', animated: true },
                desc: 'Beyaz renk rolü'
            }
        ]
    },
    3: {
        no: 3,
        baslik: 'Renk Paleti 3',
        gerekliRolId: '1541699436261019649', // Daimyo 20
        minLevel: 20,
        aciklama: 'Bu paletten yalnızca belirli bir seviyeye (**<@&1541699436261019649>**) sahip kullanıcılar yararlanabilir.',
        listeBasligi: `${EMOJILER.roles} **Siyah Gradyanlı Renk Listesi:**`,
        renkler: [
            {
                label: 'Kırmızı / Siyah',
                roleId: '1539912889069215864',
                emojiTag: '<a:emoji_140:1539914748395655228>',
                emojiObj: { id: '1539914748395655228', name: 'emoji_140', animated: true },
                desc: 'Kırmızı/Siyah gradyan renk rolü'
            },
            {
                label: 'Yeşil / Siyah',
                roleId: '1539912950083493988',
                emojiTag: '<a:emoji_143:1539914838900211782>',
                emojiObj: { id: '1539914838900211782', name: 'emoji_143', animated: true },
                desc: 'Yeşil/Siyah gradyan renk rolü'
            },
            {
                label: 'Mavi / Siyah',
                roleId: '1539913044224770048',
                emojiTag: '<a:emoji_142:1539914825465856041>',
                emojiObj: { id: '1539914825465856041', name: 'emoji_142', animated: true },
                desc: 'Mavi/Siyah gradyan renk rolü'
            },
            {
                label: 'Mor / Siyah',
                roleId: '1539913360600997898',
                emojiTag: '<a:emoji_141:1539914803655475201>',
                emojiObj: { id: '1539914803655475201', name: 'emoji_141', animated: true },
                desc: 'Mor/Siyah gradyan renk rolü'
            },
            {
                label: 'Pembe / Siyah',
                roleId: '1539913145550635119',
                emojiTag: '<a:emoji_140:1539914783669620766>',
                emojiObj: { id: '1539914783669620766', name: 'emoji_140', animated: true },
                desc: 'Pembe/Siyah gradyan renk rolü'
            },
            {
                label: 'Beyaz / Siyah',
                roleId: '1539913443824631848',
                emojiTag: '<a:emoji_144:1539914862161825852>',
                emojiObj: { id: '1539914862161825852', name: 'emoji_144', animated: true },
                desc: 'Beyaz/Siyah gradyan renk rolü'
            },
            {
                label: 'Turuncu / Siyah',
                roleId: '1539913525764431919',
                emojiTag: '<a:emoji_145:1539914877236412446>',
                emojiObj: { id: '1539914877236412446', name: 'emoji_145', animated: true },
                desc: 'Turuncu/Siyah gradyan renk rolü'
            }
        ]
    },
    4: {
        no: 4,
        baslik: 'Renk Paleti 4',
        gerekliRolId: '1541700019206357054', // Kenshi 30
        minLevel: 30,
        aciklama: 'Bu paletten yalnızca belirli bir seviyeye (**<@&1541700019206357054>**) sahip kullanıcılar yararlanabilir.',
        listeBasligi: `${EMOJILER.roles} **Renk Listesi:**`,
        renkler: [
            {
                label: 'Kobacha',
                roleId: '1545759293750648832',
                emojiTag: '<a:emoji_266:1546472629240594582>',
                emojiObj: { id: '1546472629240594582', name: 'emoji_266', animated: true },
                desc: 'Kobacha renk rolü'
            },
            {
                label: 'Jaei',
                roleId: '1546444700523700304',
                emojiTag: '<a:emoji_263:1546471641976938547>',
                emojiObj: { id: '1546471641976938547', name: 'emoji_263', animated: true },
                desc: 'Jaei renk rolü'
            },
            {
                label: 'Kodama',
                roleId: '1546446058895319090',
                emojiTag: '<a:emoji_265:1546472335677198366>',
                emojiObj: { id: '1546472335677198366', name: 'emoji_265', animated: true },
                desc: 'Kodama renk rolü'
            },
            {
                label: 'Sakurashõ',
                roleId: '1546446535137693777',
                emojiTag: '<a:emoji_264:1546472254005575690>',
                emojiObj: { id: '1546472254005575690', name: 'emoji_264', animated: true },
                desc: 'Sakurashõ renk rolü'
            },
            {
                label: 'Purin',
                roleId: '1546447232990052402',
                emojiTag: '<a:emoji_269:1546473069638582272>',
                emojiObj: { id: '1546473069638582272', name: 'emoji_269', animated: true },
                desc: 'Purin renk rolü'
            },
            {
                label: 'Seien',
                roleId: '1546447284953153586',
                emojiTag: '<a:emoji_270:1546474866264383579>',
                emojiObj: { id: '1546474866264383579', name: 'emoji_270', animated: true },
                desc: 'Seien renk rolü'
            },
            {
                label: 'Ichigo',
                roleId: '1546447355950276688',
                emojiTag: '<a:emoji_266:1546472705577062470>',
                emojiObj: { id: '1546472705577062470', name: 'emoji_266', animated: true },
                desc: 'Ichigo renk rolü'
            }
        ]
    },
    5: {
        no: 5,
        baslik: 'Renk Paleti 5',
        gerekliRolId: '1541700225704403104', // Chunin 40
        minLevel: 40,
        aciklama: 'Bu paletten yalnızca belirli bir seviyeye (**<@&1541700225704403104>**) sahip kullanıcılar yararlanabilir.',
        listeBasligi: `${EMOJILER.roles} **Renk Listesi:**`,
        renkler: [
            {
                label: 'Suika',
                roleId: '1546538908370599976',
                emojiTag: '<a:emoji_271:1546596683075293234>',
                emojiObj: { id: '1546596683075293234', name: 'emoji_271', animated: true },
                desc: 'Suika renk rolü'
            },
            {
                label: 'Gingashin',
                roleId: '1546538938905268285',
                emojiTag: '<a:emoji_272:1546596742332678174>',
                emojiObj: { id: '1546596742332678174', name: 'emoji_272', animated: true },
                desc: 'Gingashin renk rolü'
            },
            {
                label: 'Inyōgyo',
                roleId: '1546538970559811614',
                emojiTag: '<a:emoji_273:1546597131698184212>',
                emojiObj: { id: '1546597131698184212', name: 'emoji_273', animated: true },
                desc: 'Inyōgyo renk rolü'
            },
            {
                label: 'Rōsoku',
                roleId: '1546538998858653696',
                emojiTag: '<a:emoji_273:1546597089339904150>',
                emojiObj: { id: '1546597089339904150', name: 'emoji_273', animated: true },
                desc: 'Rōsoku renk rolü'
            },
            {
                label: 'Dokuro',
                roleId: '1546541158887596082',
                emojiTag: '<a:emoji_277:1546598162163310663>',
                emojiObj: { id: '1546598162163310663', name: 'emoji_277', animated: true },
                desc: 'Dokuro renk rolü'
            },
            {
                label: 'Kankitsu',
                roleId: '1546541204815224832',
                emojiTag: '<a:emoji_275:1546597464767865004>',
                emojiObj: { id: '1546597464767865004', name: 'emoji_275', animated: true },
                desc: 'Kankitsu renk rolü'
            },
            {
                label: 'Kanmi',
                roleId: '1546541250608500937',
                emojiTag: '<a:emoji_275:1546598500064563361>',
                emojiObj: { id: '1546598500064563361', name: 'emoji_275', animated: true },
                desc: 'Kanmi renk rolü'
            }
        ]
    }
};

// Tüm 38 renk rolünün kümesi (Tek renk rolü kuralı için)
const ALL_COLOR_ROLE_IDS = new Set();
for (const p of Object.values(PALETLER)) {
    for (const r of p.renkler) {
        ALL_COLOR_ROLE_IDS.add(r.roleId);
    }
}

/**
 * Üyenin belirli bir role sahip olup olmadığını güvenli şekilde denetler.
 * (Collection, raw _roles veya array yapılarını eksiksiz kapsar)
 */
function uyeRoluVarMi(member, roleId) {
    if (!member || !roleId) return false;
    const rId = String(roleId);
    if (member.roles?.cache?.has) return member.roles.cache.has(rId);
    if (Array.isArray(member.roles)) return member.roles.some(r => (typeof r === 'string' ? r === rId : r?.id === rId));
    if (Array.isArray(member._roles)) return member._roles.includes(rId);
    return false;
}

/**
 * Kullanıcının ilgili paleti kullanma yetkisi/seviyesi var mı denetler.
 * Kural: O seviye rolü (veya üst seviye rolü) olmayan KESİNLİKLE renk alamaz!
 * (Yönetici bypass'ı kapalıdır; seviye şartı herkes için zorunludur).
 */
function kullaniciPaleteYetkiliMi(member, paletNo) {
    if (paletNo === 1) return true; // Palet 1 koşulsuz / başlangıç

    const palet = PALETLER[paletNo];
    if (!palet || !palet.gerekliRolId) return true;

    // 1. Doğrudan bu paletin istediği seviye rolüne sahip mi?
    if (uyeRoluVarMi(member, palet.gerekliRolId)) return true;

    // 2. Veya bu seviyeden daha yüksek bir seviye rolüne sahip mi? (Örn: Lvl 50 Kage, Lvl 40 paletinden yararlanabilir)
    const dahaYuksekSeviyeVarMi = LEVEL_ROLLER.some(lr => lr.lvl >= palet.minLevel && uyeRoluVarMi(member, lr.id));
    if (dahaYuksekSeviyeVarMi) return true;

    return false;
}

/**
 * Header Banner Embed'i
 */
function olusturHeaderEmbed() {
    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setImage(RENK_BANNER_GIF);
}

/**
 * Belirli bir palet numarasının Embed'ini üretir
 */
function olusturPaletEmbed(paletNo) {
    const palet = PALETLER[paletNo];
    if (!palet) return null;

    let desc = `${palet.aciklama}\n\n${palet.listeBasligi}\n`;
    for (const r of palet.renkler) {
        desc += `${r.emojiTag} **${r.label}** — <@&${r.roleId}>\n`;
    }

    return new EmbedBuilder()
        .setColor(RENK_TEMA)
        .setTitle(palet.baslik)
        .setDescription(desc.trim());
}

/**
 * Belirli bir palet numarasının StringSelectMenu bileşenini üretir
 */
function olusturPaletMenu(paletNo) {
    const palet = PALETLER[paletNo];
    if (!palet) return null;

    const options = palet.renkler.map(r => ({
        label: r.label,
        value: r.roleId,
        description: r.desc,
        emoji: r.emojiObj
    }));

    // Rolümü Kaldır seçeneği ekle (Developer Portal Animasyonlu Çarpı Emojisi)
    options.push({
        label: 'Rolümü Kaldır',
        value: 'kaldir',
        description: 'Mevcut renk rolünüzü üzerinizden alır',
        emoji: { id: '1561682302390505572', name: 'Cross_Animated', animated: true }
    });

    const select = new StringSelectMenuBuilder()
        .setCustomId(`renk_secim_${paletNo}`)
        .setPlaceholder('Bir renk seçin veya rolünüzü kaldırın...')
        .addOptions(options);

    return new ActionRowBuilder().addComponents(select);
}

/**
 * Güvenli Ephemeral Yanıt Gönderici (deferred olup olmamasına göre otomatik ayarlar)
 */
async function gonderEphemYanit(interaction, payload) {
    const data = typeof payload === 'string' ? { content: payload } : payload;
    try {
        if (interaction.deferred || interaction.replied) {
            return await interaction.editReply(data);
        }
        return await interaction.reply({ ...data, ephemeral: true });
    } catch (err) {
        try {
            return await interaction.followUp({ ...data, ephemeral: true });
        } catch {}
    }
}

/**
 * StringSelectMenu Renk Seçimi Etkileşim Yöneticisi
 */
async function etkilesimiIsle(interaction) {
    if (!interaction.isStringSelectMenu()) return false;

    // Hem yeni customId formatı (renk_secim_X) hem YAGPDB formatı (templates-renk_secim_paneli_X) desteklenir
    const customId = interaction.customId;
    let paletNo = null;

    const matchYeni = customId.match(/^renk_secim_(\d+)$/);
    const matchEski = customId.match(/^templates-renk_secim_paneli_(\d+)$/);

    if (matchYeni) paletNo = parseInt(matchYeni[1], 10);
    else if (matchEski) paletNo = parseInt(matchEski[1], 10);
    else return false;

    const palet = PALETLER[paletNo];
    if (!palet) return false;

    const guild = interaction.guild;
    if (!guild) return false;

    // Üyenin güncel rollerini garantiye al (cache veya fetch üzerinden)
    let member = interaction.member;
    if (!member?.roles?.cache || member.roles.cache.size === 0) {
        member = guild.members.cache.get(interaction.user.id) || await guild.members.fetch(interaction.user.id).catch(() => null) || member;
    }
    if (!member) return false;

    const secilenDeger = interaction.values[0];

    // Üyenin üzerindeki mevcut renk rollerini tespit et
    const mevcutRenkRolleri = [];
    for (const roleId of ALL_COLOR_ROLE_IDS) {
        if (uyeRoluVarMi(member, roleId)) {
            mevcutRenkRolleri.push(roleId);
        }
    }

    // 1. 'Rolümü Kaldır' seçeneği (Seviye şartı aranmaz, kullanıcı istediği zaman rengini silebilir)
    if (secilenDeger === 'kaldir') {
        if (mevcutRenkRolleri.length === 0) {
            return await gonderEphemYanit(interaction, `${EMOJILER.bilgi} Üzerinizde zaten aktif bir renk rolü bulunmuyor.`);
        }

        try {
            await member.roles.remove(mevcutRenkRolleri, 'Renk rolü kullanıcı isteğiyle kaldırıldı.');
            return await gonderEphemYanit(interaction, `${EMOJILER.onay} Üzerinizdeki renk rolü başarıyla kaldırıldı.`);
        } catch (err) {
            console.error('[RenkPaneli] Rol kaldırma hatası:', err);
            return await gonderEphemYanit(interaction, `${EMOJILER.ret} Renk rolü kaldırılırken bir hata oluştu: \`${err.message}\``);
        }
    }

    // 2. KESİN VE TAVİZSİZ SEVİYE ROLÜ DENETİMİ
    // (O seviye rolü veya daha üst seviye rolü olmayan KESİNLİKLE renk alamaz!)
    if (!kullaniciPaleteYetkiliMi(member, paletNo)) {
        const gerekliRol = palet.gerekliRolId ? `<@&${palet.gerekliRolId}>` : `Level ${palet.minLevel}+`;
        return await gonderEphemYanit(
            interaction,
            `${EMOJILER.ret} Bu renk paletinden yararlanabilmek için sunucuda en az **${gerekliRol}** (veya üzeri) seviye rolüne sahip olmalısınız!\n*(Gerekli seviye rolünüz bulunmuyor).*`
        );
    }

    // 3. Renk Rolü Seçimi (secilenDeger = roleId)
    const hedefRolId = secilenDeger;
    if (!guild.roles.cache.has(hedefRolId)) {
        return await gonderEphemYanit(interaction, `${EMOJILER.ret} Seçilen renk rolü sunucuda bulunamadı!`);
    }

    // Eğer zaten bu role sahipse
    if (uyeRoluVarMi(member, hedefRolId)) {
        return await gonderEphemYanit(interaction, `${EMOJILER.bilgi} Zaten <@&${hedefRolId}> renk rolüne sahipsiniz.`);
    }

    try {
        // Çakışmayı önlemek için eski renk rollerini çıkar
        const silinecekler = mevcutRenkRolleri.filter(id => id !== hedefRolId);
        if (silinecekler.length > 0) {
            await member.roles.remove(silinecekler, 'Yeni renk rolü seçimi sebebiyle eski renkler temizlendi.').catch(e => {
                console.warn('[RenkPaneli] Eski renk rolü silme uyarısı:', e.message);
            });
        }

        // Yeni rolü ver
        await member.roles.add(hedefRolId, 'Renk rolü seçildi.');

        return await gonderEphemYanit(interaction, `${EMOJILER.roles} **<@&${hedefRolId}>** renk rolü başarıyla üzerinize verildi!`);
    } catch (err) {
        console.error('[RenkPaneli] Rol verme hatası:', err);
        return await gonderEphemYanit(interaction, `${EMOJILER.ret} Renk rolü verilirken yetki hatası oluştu: \`${err.message}\`\n*(Botun rolünün renk rollerinden yukarıda olduğundan emin olun.)*`);
    }
}

/**
 * Belirtilen kanala 5 paleti ve başlığı kurar (Sıralı tam pano)
 */
async function tumPanelleriKur(channel) {
    // 0. Header GIF Banner
    const headerEmbed = olusturHeaderEmbed();
    await channel.send({ embeds: [headerEmbed] });

    // 5'ten 1'e doğru (veya 1'den 5'e doğru)
    // Discord sunucusunda mevcut sıra: Palet 5, Palet 4, Palet 3, Palet 2, Palet 1
    const siraliPaletler = [5, 4, 3, 2, 1];

    for (const no of siraliPaletler) {
        const embed = olusturPaletEmbed(no);
        const row = olusturPaletMenu(no);
        await channel.send({
            embeds: [embed],
            components: [row]
        });
    }
}

module.exports = {
    PALETLER,
    ALL_COLOR_ROLE_IDS,
    LEVEL_ROLLER,
    olusturHeaderEmbed,
    olusturPaletEmbed,
    olusturPaletMenu,
    kullaniciPaleteYetkiliMi,
    etkilesimiIsle,
    tumPanelleriKur,
    RENK_BANNER_GIF
};
