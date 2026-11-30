'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const OtomasyonMotoru = require('../otomasyonMotoru.js');
const WhitelistMotoru = require('../whitelistMotoru.js');

/**
 * Yukiora Tech - Otomasyon & Akıllı Oto-Cevap Masası
 */

async function otomasyonPaneliOlustur(guild) {
    const kurallar = await OtomasyonMotoru.otoCevapListele(guild.id).catch(() => []);

    const tamEslesmeSayisi = kurallar.filter(k => k.tam_eslesme).length;
    const icerirSayisi = kurallar.length - tamEslesmeSayisi;

    let tetikleyiciMetni = '*Henüz kayıtlı bir otomatik yanıt bulunmuyor.*';
    if (kurallar.length > 0) {
        tetikleyiciMetni = kurallar.slice(0, 10).map((k, i) => {
            const mod = k.tam_eslesme ? 'Tam Eşleşme' : 'İçerir';
            const yanitKisa = k.yanit.length > 35 ? `${k.yanit.slice(0, 32)}...` : k.yanit;
            return `> \`${i + 1}.\` **"${k.tetikleyici}"** -> *${yanitKisa}* (\`${mod}\`)`;
        }).join('\n');
    }

    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJILER.cark || EMOJILER.mesaj || ''} Otomasyon & Akıllı Oto-Cevap Masası`)
        .setDescription([
            'Üyelerinizin belirlediğiniz kelimeleri sohbet kanalında yazması durumunda botun bellek içi hızlı önbellek ile anında yanıt vermesini sağlayın.',
            '',
            `### ${EMOJILER.kalkan || ''} Otomasyon İstatistikleri`,
            `> ${EMOJILER.pin || ''} **Toplam Aktif Tetikleyici:** \`${kurallar.length}\` Adet`,
            `> ${EMOJILER.nokta_beyaz || ''} **Birebir Tam Eşleşme:** \`${tamEslesmeSayisi}\` Kural`,
            `> ${EMOJILER.nokta_beyaz || ''} **Cümle İçi Eşleşme:** \`${icerirSayisi}\` Kural`,
            `> ${EMOJILER.mavi_ates || ''} **Tepki Hızı:** \`~0ms (Bellek İçi Mikro Önbellek)\``,
            '',
            `### ${EMOJILER.chip_altin || ''} Aktif Kurallar`,
            tetikleyiciMetni,
            '',
            `*Aşağıdaki menüden bir kuralı seçip inceleyebilir veya hazır şablonları tek tıkla ekleyebilirsiniz.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const menuOptions = [];
    if (kurallar.length > 0) {
        for (const k of kurallar.slice(0, 20)) {
            const yanitOzet = k.yanit.length > 40 ? `${k.yanit.slice(0, 37)}...` : k.yanit;
            menuOptions.push({
                label: `"${k.tetikleyici}"`,
                value: `kural:${k.tetikleyici}`,
                description: yanitOzet,
                emoji: btnEmoji(EMOJILER.mesaj || EMOJILER.pin)
            });
        }
    } else {
        menuOptions.push({
            label: 'Henüz Otomatik Yanıt Eklenmemiş',
            value: 'bos',
            description: 'Aşağıdaki hazır şablon butonlarına tıklayarak hemen ekleyebilirsiniz.',
            emoji: btnEmoji(EMOJILER.uyari)
        });
    }

    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('otocevap_panel_secim')
            .setPlaceholder('İncelenecek Kuralı Seçin...')
            .addOptions(menuOptions)
    );

    const btnSablonSa = new ButtonBuilder()
        .setCustomId('otocevap_panel_btn:sablon_sa')
        .setLabel('Şablon: Selamlaşma (sa-as)')
        .setStyle(ButtonStyle.Primary);
    const bSa = btnEmoji(EMOJILER.onay);
    if (bSa) btnSablonSa.setEmoji(bSa);

    const btnSablonDavet = new ButtonBuilder()
        .setCustomId('otocevap_panel_btn:sablon_davet')
        .setLabel('Şablon: Sunucu Daveti')
        .setStyle(ButtonStyle.Secondary);
    const bDavet = btnEmoji(EMOJILER.pin);
    if (bDavet) btnSablonDavet.setEmoji(bDavet);

    const btnListe = new ButtonBuilder()
        .setCustomId('otocevap_panel_btn:liste')
        .setLabel('Tümünü Listele')
        .setStyle(ButtonStyle.Secondary);
    const bListe = btnEmoji(EMOJILER.tac1 || EMOJILER.saritac);
    if (bListe) btnListe.setEmoji(bListe);

    const btnYenile = new ButtonBuilder()
        .setCustomId('otocevap_panel_btn:yenile')
        .setLabel('Yenile')
        .setStyle(ButtonStyle.Success);
    const bYenile = btnEmoji(EMOJILER.cark);
    if (bYenile) btnYenile.setEmoji(bYenile);

    const buttonRow = new ActionRowBuilder().addComponents(btnSablonSa, btnSablonDavet, btnListe, btnYenile);

    return {
        embeds: [embed],
        components: [selectMenu, buttonRow]
    };
}

async function etkilesimiIsle(interaction) {
    const customId = interaction.customId;
    const guild = interaction.guild;
    const member = interaction.member;
    const user = interaction.user;

    // Yetki Denetimi: ManageGuild
    if (!member.permissions.has(PermissionFlagsBits.ManageGuild) && guild.ownerId !== user.id && !WhitelistMotoru.isDeveloper(user.id)) {
        return await interaction.reply({
            content: `${EMOJILER.ret} Otomasyon paneli yalnızca **Sunucuyu Yönet** yetkisine sahip kullanıcılar tarafından yönetilebilir.`,
            flags: 64
        });
    }

    let secim = null;
    if (interaction.isStringSelectMenu() && customId === 'otocevap_panel_secim') {
        secim = interaction.values[0];
    } else if (interaction.isButton() && customId.startsWith('otocevap_panel_btn:')) {
        secim = customId.split(':')[1];
    }

    // 1. ŞABLON EKLE (sa -> Aleyküm Selam)
    if (secim === 'sablon_sa') {
        await OtomasyonMotoru.otoCevapEkle(
            guild.id,
            'sa',
            `${EMOJILER.tac_teal || EMOJILER.tac1 || ''} Aleyküm Selam, sunucumuza hoş geldin! Keyifli vakitler dileriz.`,
            user.id,
            true
        );

        const guncelPanel = await otomasyonPaneliOlustur(guild);
        if (interaction.isButton()) {
            return await interaction.update(guncelPanel);
        }
        return await interaction.reply({
            content: `${EMOJILER.onay} **"sa"** selamlaşma şablonu başarıyla eklendi!`,
            flags: 64
        });
    }

    // 2. ŞABLON EKLE (davet)
    if (secim === 'sablon_davet') {
        await OtomasyonMotoru.otoCevapEkle(
            guild.id,
            'davet',
            `${EMOJILER.pin || ''} Sunucumuzun davet bağlantısı: **https://discord.gg/${guild.vanityURLCode || 'davet'}**`,
            user.id,
            false
        );

        const guncelPanel = await otomasyonPaneliOlustur(guild);
        if (interaction.isButton()) {
            return await interaction.update(guncelPanel);
        }
        return await interaction.reply({
            content: `${EMOJILER.onay} **"davet"** otomatik bilgi şablonu başarıyla eklendi!`,
            flags: 64
        });
    }

    // 3. KURAL İNCELE VE SİL BUTONU SUN
    if (secim && secim.startsWith('kural:')) {
        const kelime = secim.replace('kural:', '');
        const kurallar = await OtomasyonMotoru.otoCevapListele(guild.id);
        const kural = kurallar.find(k => k.tetikleyici.toLowerCase() === kelime.toLowerCase());

        if (!kural) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Belirtilen kural bulunamadı veya silinmiş.`,
                flags: 64
            });
        }

        const detayEmbed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`${EMOJILER.mesaj || ''} Kural Detayı • "${kural.tetikleyici}"`)
            .setDescription([
                `**Tetikleyici Kelime:** \`${kural.tetikleyici}\``,
                `**Eşleşme Türü:** ${kural.tam_eslesme ? 'Tam Eşleşme (Birebir)' : 'İçerir (Cümle İçi)'}`,
                `**Ekleyen Yetkili:** <@${kural.ekleyen_id}>`,
                '',
                `### ${EMOJILER.pin || ''} Botun Vereceği Yanıt:`,
                `> ${kural.yanit}`,
                '',
                `*Bu kuralı kaldırmak için sohbet kanalında:* **\`.otocevap sil ${kural.tetikleyici}\`** *yazabilirsiniz.*`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [detayEmbed], flags: 64 });
    }

    // 4. TÜMÜNÜ LİSTELE
    if (secim === 'liste') {
        const kurallar = await OtomasyonMotoru.otoCevapListele(guild.id);
        if (!kurallar || kurallar.length === 0) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Sunucuda henüz kayıtlı bir otomatik yanıt bulunmuyor.`,
                flags: 64
            });
        }

        const metin = kurallar.map((k, i) => {
            const tur = k.tam_eslesme ? 'Tam' : 'İçerir';
            return `> \`${i + 1}.\` **"${k.tetikleyici}"** -> *${k.yanit.slice(0, 40)}* (\`${tur}\`)`;
        }).join('\n');

        const listeEmbed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle(`${EMOJILER.pin || ''} Sunucu Otomatik Yanıtları`)
            .setDescription(metin)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [listeEmbed], flags: 64 });
    }

    // 5. YENİLE
    if (secim === 'yenile') {
        const yeniPanel = await otomasyonPaneliOlustur(guild);
        if (interaction.isButton()) {
            return await interaction.update(yeniPanel);
        }
        return await interaction.reply({ ...yeniPanel, flags: 64 });
    }
}

module.exports = {
    otomasyonPaneliOlustur,
    etkilesimiIsle
};
