'use strict';

/**
 * ==============================================================================
 * YUKİORA BOOSTER RENK PALETİ VE ROL YÖNETİM MOTORU
 * ==============================================================================
 * Sunucuya takviye yapan (@✰ サポ │Ascended ｡) kullanıcılara özel renk paletini,
 * Discord menülerini ve tekil rol değiştirme mantığını yönetir.
 * ==============================================================================
 */

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder
} = require('discord.js');
const { EMOJILER } = require('./emojiler.js');
const { COLORS, getEmoji, getBtnEmoji } = require('./tasarim/designSystem.js');

const BOOSTER_ROLE_ID = '1524716894077321226';

const BOOSTER_RENKLER = [
    {
        key: 'reito',
        name: 'Reitō',
        roleId: '1542801370355208243',
        colorHex: '#2a2d3a',
        emojiTag: '<a:emoji_160:1543154416625000549>',
        emojiId: '1543154416625000549',
        emojiName: 'emoji_160',
        animated: true
    },
    {
        key: 'reiren',
        name: 'Reiren',
        roleId: '1542802256326430750',
        colorHex: '#a855f7',
        emojiTag: '<a:emoji_165:1543159245334126592>',
        emojiId: '1543159245334126592',
        emojiName: 'emoji_165',
        animated: true
    },
    {
        key: 'hibana',
        name: 'Hibana',
        roleId: '1543150869472874506',
        colorHex: '#970000',
        emojiTag: '<a:emoji_165:1543159221292634122>',
        emojiId: '1543159221292634122',
        emojiName: 'emoji_165',
        animated: true
    },
    {
        key: 'mugen',
        name: 'Mugen',
        roleId: '1542800635043254332',
        colorHex: '#ffd700',
        emojiTag: '<a:emoji_161:1543154449424318464>',
        emojiId: '1543154449424318464',
        emojiName: 'emoji_161',
        animated: true
    },
    {
        key: 'kyorei',
        name: 'Kyōrei',
        roleId: '1542801850871447593',
        colorHex: '#d50000',
        emojiTag: '<a:emoji_165:1543158721948033134>',
        emojiId: '1543158721948033134',
        emojiName: 'emoji_165',
        animated: true
    },
    {
        key: 'koguma',
        name: 'Koguma',
        roleId: '1542801072387784794',
        colorHex: '#ff8c00',
        emojiTag: '<a:emoji_165:1543158703539097663>',
        emojiId: '1543158703539097663',
        emojiName: 'emoji_165',
        animated: true
    },
    {
        key: 'shingen',
        name: 'Shingen',
        roleId: '1542802972797309008',
        colorHex: '#ff80df',
        emojiTag: '<a:emoji_166:1543158208732987432>',
        emojiId: '1543158208732987432',
        emojiName: 'emoji_166',
        animated: true
    },
    {
        key: 'kyomu',
        name: 'Kyomu',
        roleId: '1543151612866990160',
        colorHex: '#ff1744',
        emojiTag: '<a:emoji_167:1543161444491726968>',
        emojiId: '1543161444491726968',
        emojiName: 'emoji_167',
        animated: true
    },
    {
        key: 'kaiba',
        name: 'Kaiba',
        roleId: '1546610930761334904',
        colorHex: '#76ff03',
        emojiTag: '<a:emoji_276:1546611606899916901>',
        emojiId: '1546611606899916901',
        emojiName: 'emoji_276',
        animated: true
    },
    {
        key: 'kocho',
        name: 'Kōchō',
        roleId: '1546611261800841329',
        colorHex: '#ff1744',
        emojiTag: '<a:emoji_276:1546611639376158777>',
        emojiId: '1546611639376158777',
        emojiName: 'emoji_276',
        animated: true
    }
];

/**
 * Booster Renk Paneli Mesajını ve Seçim Menüsünü Oluşturur.
 */
function panelMesajiOlustur() {
    const renkListesiMetni = BOOSTER_RENKLER.map(r =>
        `${r.emojiTag} **${r.name}** — <@&${r.roleId}>`
    ).join('\n');

    const embed = new EmbedBuilder()
        .setColor(COLORS.BOOSTER_PINK)
        .setTitle(`${getEmoji('booster.premium')} Booster Renk Paleti`)
        .setDescription(
            `Bu paletten yalnızca sunucuya takviye yapan (<@&${BOOSTER_ROLE_ID}>) üyelerimiz yararlanabilir.\n\n` +
            `${getEmoji('booster.sparkle')} **Özel Renk Listesi**\n` +
            `${renkListesiMetni}\n\n` +
            `Aşağıdaki menüden dilediğiniz rengi seçebilirsiniz. Başka bir renk seçtiğinizde önceki renginiz otomatik olarak kaldırılır.`
        )
        .setFooter({ text: 'Yukiora Tech • Booster Sistemi' })
        .setTimestamp();

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('booster_renk_secimi')
        .setPlaceholder('Bir renk seçin veya mevcut rolünüzü kaldırın...')
        .setMinValues(1)
        .setMaxValues(1);

    for (const r of BOOSTER_RENKLER) {
        selectMenu.addOptions(
            new StringSelectMenuOptionBuilder()
                .setLabel(r.name)
                .setValue(`renk_${r.roleId}`)
                .setDescription(`${r.name} renk rolünü üzerinize tanımlar.`)
                .setEmoji({ id: r.emojiId, name: r.emojiName, animated: r.animated })
        );
    }

    // Sıfırlama Seçeneği
    const cancelBtnEmoji = getBtnEmoji('ui.cancel');
    const sifirlaOption = new StringSelectMenuOptionBuilder()
        .setLabel('Rolü Kaldır / Sıfırla')
        .setValue('renk_sifirla')
        .setDescription('Mevcut booster renk rolünüzü üzerinizden kaldırır.');
    if (cancelBtnEmoji) sifirlaOption.setEmoji(cancelBtnEmoji);
    selectMenu.addOptions(sifirlaOption);

    const row = new ActionRowBuilder().addComponents(selectMenu);

    return { embeds: [embed], components: [row] };
}

/**
 * Seçim menüsü etkileşimini işler (Yalnızca booster olanlar, tekil seçim, eskisini kaldırma).
 * @param {import('discord.js').StringSelectMenuInteraction} interaction 
 */
async function etkilesimIsle(interaction) {
    if (interaction.customId !== 'booster_renk_secimi') return false;

    const member = interaction.member;
    const isBooster = member?.roles?.cache?.has(BOOSTER_ROLE_ID) || Boolean(member?.premiumSince);

    const retEmoji = EMOJILER.Cross_Animated || EMOJILER.ret || '';
    const onayEmoji = EMOJILER.yes_yes || EMOJILER.checkmark || '';

    // 1. Yetki Kontrolü: Yalnızca Takviye Yapanlar
    if (!isBooster) {
        await interaction.reply({
            content: `${retEmoji} Bu paletten yalnızca sunucumuza takviye yapan (<@&${BOOSTER_ROLE_ID}>) kullanıcılarımız yararlanabilir!`,
            ephemeral: true
        });
        return true;
    }

    const secim = interaction.values[0];

    // 2. Rolü Kaldırma / Sıfırlama
    if (secim === 'renk_sifirla') {
        const mevcutRenkler = BOOSTER_RENKLER.map(r => r.roleId).filter(id => member.roles.cache.has(id));
        if (mevcutRenkler.length === 0) {
            await interaction.reply({
                content: `${retEmoji} Üzerinizde zaten aktif bir booster renk rolü bulunmuyor.`,
                ephemeral: true
            });
            return true;
        }

        try {
            await member.roles.remove(mevcutRenkler, 'Booster renk rolü kullanıcı isteğiyle kaldırıldı.');
            await interaction.reply({
                content: `${onayEmoji} Booster renk rolünüz başarıyla üzerinizden kaldırıldı.`,
                ephemeral: true
            });
        } catch (err) {
            console.error('[Booster Renk] Rol silme hatası:', err.message);
            await interaction.reply({
                content: `${getEmoji('status.error')} Rol kaldırılırken bir yetki veya Discord API hatası oluştu.`,
                ephemeral: true
            });
        }
        return true;
    }

    // 3. Renk Rolü Seçimi (Eskisini kaldırıp yenisini tekil ekleme)
    if (secim.startsWith('renk_')) {
        const secilenRoleId = secim.replace('renk_', '');
        const secilenRenk = BOOSTER_RENKLER.find(r => r.roleId === secilenRoleId);

        if (!secilenRenk) {
            await interaction.reply({
                content: `${retEmoji} Seçilen renk rolü bulunamadı.`,
                ephemeral: true
            });
            return true;
        }

        // Kullanıcının üzerindeki diğer tüm booster renklerini bul
        const kaldirilacakRoller = BOOSTER_RENKLER.map(r => r.roleId).filter(id => id !== secilenRoleId && member.roles.cache.has(id));

        try {
            if (kaldirilacakRoller.length > 0) {
                await member.roles.remove(kaldirilacakRoller, 'Yeni booster rengi seçildiği için eski renk rolü kaldırıldı.');
            }

            if (!member.roles.cache.has(secilenRoleId)) {
                await member.roles.add(secilenRoleId, 'Booster renk paletinden yeni renk seçildi.');
            }

            await interaction.reply({
                content: `${onayEmoji} ${secilenRenk.emojiTag} **${secilenRenk.name}** rengi üzerinize başarıyla tanımlandı!`,
                ephemeral: true
            });
        } catch (err) {
            console.error('[Booster Renk] Rol atama hatası:', err.message);
            await interaction.reply({
                content: `${getEmoji('status.error')} Rol atanırken bir hata oluştu; botun rol sırası hedef rolden yukarıda olmalıdır.`,
                ephemeral: true
            });
        }
        return true;
    }

    return false;
}

module.exports = {
    BOOSTER_ROLE_ID,
    BOOSTER_RENKLER,
    panelMesajiOlustur,
    etkilesimIsle
};
