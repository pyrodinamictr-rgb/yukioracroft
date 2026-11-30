'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const yanitSozlesmesi = require('../interactionGuvenligi.js');

/**
 * Yukiora Tech - Birleşik Eğlence & Oyun Sistemleri Paneli
 * .soygun, .maden, .balik, .borsa, .kumarhane tek bir panelde toplanmıştır.
 */

function birlesikEglenceRehberiEmbedi(guild) {
    return new EmbedBuilder()
        .setColor('#8b5cf6')
        .setAuthor({
            name: `${guild.name} • Eğlence & Macera Dünyası`,
            iconURL: guild.iconURL?.() || undefined
        })
        .setTitle('Yukiora Eğlence & Oyun Sistemleri Kılavuzu')
        .setDescription([
            `Sunucumuzdaki tüm macera, madencilik, balıkçılık, borsa ve casino oyunları tek bir merkezde toplandı!`,
            '',
            `### ${EMOJILER.market || '🛒'} Ekipman Pazarı & Teçhizat (\`.market\` / \`.satinal\`)`,
            `> Şansınızı ve ganimeti katlayan elmas kazmalar, safir oltalar, hacker tabletleri ve çanta yükseltmeleri satın alın!`,
            `> **Komutlar:** \`.market\` (Kataloğu aç) • \`.market al <eşya>\` (Hızlı satın al)`,
            '',
            `### ${EMOJILER.alarm} Büyük Soygun & Heist Masası (\`.soygun\`)`,
            `> Bankalara, zırhlı kuryelere ve mücevher borsalarına baskın yap!`,
            `> **Ödül & Risk:** \`750 USDT\` ile \`50.000.000 USDT\` arası ganimet. Teçhizatınla cezaları sıfırla ve 8x ganimet topla!`,
            `> **Komut:** \`.soygun\` veya \`/soygun\``,
            '',
            `### ${EMOJILER.maden || EMOJILER.kazma} Yeraltı Maden Galerisi (\`.maden\` / \`.sat maden\`)`,
            `> Kazmanı salla, yerin binlerce metre derinine inip 46 farklı mineral ve kozmik kristal çıkar!`,
            `> **Zengin Damar & Kazma Bonusu:** Kazmanla 40x'e kadar şans ve tek vuruşta 5x cevher fışkırır.`,
            `> **Komutlar:** \`.maden\` (Kazı yap) • \`.sat maden\` (Tüm cevherleri anında sat)`,
            '',
            `### ${EMOJILER.balik} Derin Deniz Balıkçılığı (\`.balik\` / \`.sat balik\`)`,
            `> Oltanı salla; hamsiden dev Kraken'e ve Poseidon mızrağına 46 canlı yakala!`,
            `> **Fırtınalı Deniz & Olta Bonusu:** Güçlü oltalarla tek seferde birden fazla efsanevi canlı çekebilirsin.`,
            `> **Komutlar:** \`.balik\` (Olta at) • \`.sat balik\` (Tüm balıkları pazarda sat)`,
            '',
            `### ${EMOJILER.para_torbasi} Envanter & Ekonomi (\`.envanter\` / \`.bakiye\`)`,
            `> Çantandaki tüm madenleri, balıkları ve ganimetleri listele: \`.envanter\``,
            `> Tüm çantanı tek seferde nakite çevir: \`.sat hepsi\``,
            '',
            `### ${EMOJILER.grafik || EMOJILER.chip_altin} Kripto Borsa & Kumarhane Masaları`,
            `> **Borsa:** BTC, ETH, SOL, ELY canlı kurlarını takip et ve al-sat yap: \`.borsapaneli\``,
            `> **Casino:** Blackjack, Slot, Rulet, Mayın Tarlası, Yazı-Tura ve Rus Ruleti: \`.kumarhane\``,
            '',
            `*Aşağıdaki butonlara tıklayarak mekanları, cevher katmanlarını ve ödül tablolarını anında inceleyebilirsin!*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech • Eğlence & Macera Masası' })
        .setTimestamp();
}

function birlesikEglenceRehberiButonlari() {
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('eglence_btn_soygun')
            .setLabel('Soygun Mekanları')
            .setEmoji(btnEmoji(EMOJILER.alarm))
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId('eglence_btn_maden')
            .setLabel('Maden Katmanları')
            .setEmoji(btnEmoji(EMOJILER.elmas))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('eglence_btn_balik')
            .setLabel('Balık Pazarı & Canlılar')
            .setEmoji(btnEmoji(EMOJILER.balik))
            .setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('eglence_btn_envanter')
            .setLabel('Envanter & Satış')
            .setEmoji(btnEmoji(EMOJILER.para_torbasi))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('eglence_btn_casino')
            .setLabel('Casino & Oyun Masaları')
            .setEmoji(btnEmoji(EMOJILER.chip_altin))
            .setStyle(ButtonStyle.Secondary)
    );

    return [row1, row2];
}

async function etkilesimiIsle(interaction) {
    const customId = interaction.customId;

    if (customId === 'eglence_btn_soygun') {
        const embed = new EmbedBuilder()
            .setColor('#ef4444')
            .setTitle('Büyük Soygun Operasyonları & Mekan Bilgileri')
            .setDescription([
                `**Soygun mekanları rastgele seçilir ve risk/kazanç oranına göre katmanlara ayrılır:**`,
                '',
                `• **Sıradan Vurgunlar:** Gece Kuryesi, Baron Kumarhanesi, Kuyumcu (\`750 - 2.400 USDT\`)`,
                `• **Nadir Vurgunlar:** Merkez Bankası Altın Rezervi, Pırlanta Borsası (\`1.800 - 5.800 USDT\`)`,
                `• **Destansı Vurgunlar:** Lüks Casino VIP Kasası, Federal Zırhlı Kasa (\`4.500 - 14.000 USDT\`)`,
                `• **Efsanevi Vurgunlar:** Monako Rezidansı, Zürih Kripto Deposu (\`12.000 - 45.000 USDT\`)`,
                `• **Mitik & İlahi Vurgunlar:** Dubai Şeyhi Kasası, Kozmik Merkez Kasası (\`35.000 - 50.000.000 USDT\`)`,
                '',
                `> ${EMOJILER.kalkan} **Polis Baskını:** Yakalanırsan kefalet ve ceza ödersin.`,
                `> ${EMOJILER.simsek} **Komut:** \`.soygun\` (Her 120 dakikada bir düzenlenebilir)`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' });

        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (customId === 'eglence_btn_maden') {
        const embed = new EmbedBuilder()
            .setColor('#f59e0b')
            .setTitle('Yeraltı Galerisi & 28 Çeşit Cevher')
            .setDescription([
                `**Kazmanı sallayarak çıkarabileceğin 8 nadirlik seviyesindeki 28 mineral:**`,
                '',
                `• **Hurda & Kaya:** Mağara Molozu, Çakıl, Kızıl Kil (\`8 - 65 USDT\`)`,
                `• **Yaygın:** Antrasit Kömürü, Bakır, Kalay, Beyaz Kuvars (\`55 - 210 USDT\`)`,
                `• **Sıradan:** Saf Demir, Gümüş, Nikel Külçesi, Obsidyen (\`180 - 640 USDT\`)`,
                `• **Nadir:** 24 Ayar Altın, Ametist Jeodu, Platin, Kobalt (\`550 - 2.150 USDT\`)`,
                `• **Destansı:** Orman Zümrüdü, İmparator Yakutu, Safir, Titanyum (\`1.900 - 7.800 USDT\`)`,
                `• **Efsanevi:** Gök Elması, Kan Elması, Göktaşı Cevheri (\`6.500 - 24.000 USDT\`)`,
                `• **Mitik & İlahi:** Radyoaktif Uranyum, Antimadde, Sonsuzluk Taşı (\`18.000 - 150.000 USDT\`)`,
                '',
                `> ${EMOJILER.altin} **Satış Komutu:** \`.sat maden\` ile çantandaki tüm madenleri tek hamlede satarsın!`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' });

        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (customId === 'eglence_btn_balik') {
        const embed = new EmbedBuilder()
            .setColor('#06b6d4')
            .setTitle('Derin Deniz Balıkçılığı & 28 Okyanus Canlısı')
            .setDescription([
                `**Oltana takılabilecek 28 tür deniz canlısı ve antik hazine:**`,
                '',
                `• **Çöp & Hurda:** Korsan Çizmesi, Paslı Teneke, Gizemli Şişe (\`5 - 75 USDT\`)`,
                `• **Yaygın:** Karadeniz Hamsisi, Boğaz İstavriti, Sardalya, İzmarit (\`45 - 165 USDT\`)`,
                `• **Sıradan:** Mercan Palyaço Balığı, Çupra, Levrek, Lüfer (\`150 - 520 USDT\`)`,
                `• **Nadir:** Balon Balığı, Kılıç Balığı, Elektrikli Müren, Orkinos (\`450 - 1.750 USDT\`)`,
                `• **Destansı:** Büyük Beyaz Köpekbalığı, Fosforlu Manta, Fener Balığı, Altın Koi (\`1.600 - 6.200 USDT\`)`,
                `• **Efsanevi:** Dev Kraken Yavrusu, Genç Megalodon (\`5.500 - 15.000 USDT\`)`,
                `• **Mitik & İlahi:** Leviathan Pulu, Poseidon'un Üçbaşlı Mızrağı (\`16.000 - 120.000 USDT\`)`,
                '',
                `> ${EMOJILER.altin} **Satış Komutu:** \`.sat balik\` ile tuttuğun tüm taze balıkları pazarda satarsın!`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' });

        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (customId === 'eglence_btn_envanter') {
        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle('Envanter & Eşya Yönetim Rehberi')
            .setDescription([
                `**Çantandaki eşyaları görüntülemek ve satmak için kullanabileceğin komutlar:**`,
                '',
                `• \`.envanter\` - Çantandaki madenleri, balıkları ve özel eşyaları listeler.`,
                `• \`.bakiye\` - Cebindeki nakit ve banka varlıklarını gösterir.`,
                `• \`.sat maden\` - Sadece maden galerisinden çıkardığın cevherleri satar.`,
                `• \`.sat balik\` - Sadece denizden tuttuğun balıkları ve deniz canlılarını satar.`,
                `• \`.sat hepsi\` - Çantandaki tüm maden ve balıkları tek tıkla toptan satar!`,
                `• \`.gonder @üye <miktar>\` - Başka bir üyeye nakit transfer eder.`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' });

        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (customId === 'eglence_btn_casino') {
        const embed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle('Kumarhane Masaları & Mini Oyunlar')
            .setDescription([
                `**Sunucudaki 7 aktif oyun masası ve kuralları:**`,
                '',
                `• **Blackjack (\`.bj <miktar>\`):** Klasik 21 kart oyunu. Krupiyeyi yenerek 2x / 2.5x kazan.`,
                `• **Slot Makinesi (\`.slot <miktar>\`):** Çarkları çevir; aynı 3 simge ile 3x - 10x kazan.`,
                `• **Rulet (\`.rulet <renk/sayı> <miktar>\`):** Kırmızı/siyah 2x, doğrudan sayı 36x.`,
                `• **Mayın Tarlası (\`.mayintarlasi <miktar>\`):** Mayına basmadan kareleri aç, istediğin an çekil.`,
                `• **Yazı Tura (\`.yazitura <yazı/tura> <miktar>\`):** Ya hep ya hiç; %50 şansla 2x.`,
                `• **Rus Ruleti (\`.rusruleti <miktar>\`):** 6 hazneli revolver. Hayatta kalırsan ödül!`,
                `• **PvP Düello (\`.duello @kullanıcı <miktar>\`):** İki kişi arası canlı koz paylaşımı.`,
                '',
                `${EMOJILER.ampul || '💡'} **All-in Özelliği:** Tüm oyunlarda miktar yerine \`all\` veya \`hepsi\` yazarak bakiyendeki tüm USDT ile oynayabilirsin! (Örn: \`.bj all\`, \`.rulet all\`, \`.slot all\`, \`.yt all\`)`,
                '',
                `> ${EMOJILER.hedef || EMOJILER.pin} **Lobi Aç:** \`.kumarhane\` yazarak butonlu lobi masasını açabilirsin!`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' });

        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }
}

module.exports = {
    birlesikEglenceRehberiEmbedi,
    birlesikEglenceRehberiButonlari,
    etkilesimiIsle
};
