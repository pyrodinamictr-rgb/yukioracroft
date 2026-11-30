'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const YedekMotoru = require('../yedekMotoru.js');
const WhitelistMotoru = require('../whitelistMotoru.js');

/**
 * Yukiora Tech - Sunucu Afet & Felaket Kurtarma Masası
 */

async function yedekPaneliOlustur(guild) {
    const yedekler = await YedekMotoru.yedekListele(guild.id, 10).catch(() => []);
    const sonYedek = yedekler[0];

    const rolSayisi = guild.roles?.cache ? Array.from(guild.roles.cache.values()).filter(r => r.id !== guild.id && !r.managed).length : 0;
    const kanalSayisi = guild.channels?.cache ? guild.channels.cache.size : 0;

    let sonZaman = '*Henüz yedek alınmamış*';
    if (sonYedek) {
        const zamanUnix = Math.floor(new Date(sonYedek.olusturma_tarihi).getTime() / 1000);
        sonZaman = `\`${sonYedek.yedek_kodu}\` (<t:${zamanUnix}:R>)`;
    }

    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJILER.kalkan || EMOJILER.elmas || ''} Sunucu Afet & Felaket Kurtarma Masası`)
        .setDescription([
            'Sunucunuzun tüm kanal hiyerarşisini, rol izinlerini ve kategori yapılandırmasını şifreli yedekleyin; olası saldırı veya nuke durumlarında tek tıkla kurtarın.',
            '',
            `### ${EMOJILER.kalkan || ''} Sunucu Anlık Mimarisi`,
            `> ${EMOJILER.pin || ''} **Toplam Özel Rol:** \`${rolSayisi}\` Adet`,
            `> ${EMOJILER.pin || ''} **Toplam Kanal & Kategori:** \`${kanalSayisi}\` Adet`,
            `> ${EMOJILER.tac1 || ''} **Kayıtlı Yedek Sayısı:** \`${yedekler.length}\` / 10`,
            `> ${EMOJILER.saat || EMOJILER.pin || ''} **Son Alınan Yedek:** ${sonZaman}`,
            '',
            `### ${EMOJILER.chip_altin || ''} Kurtarma Güvencesi`,
            'Yedek şablonları; kanal izinlerini (allow/deny), rol renklerini, sıralamaları ve pozisyonları veritabanında güvenle saklar.',
            '',
            `*Aşağıdaki açılır menüden bir yedeğin içeriğini inceleyebilir veya yeni bir yedek alabilirsiniz.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const menuOptions = [];
    if (yedekler.length > 0) {
        for (const y of yedekler.slice(0, 15)) {
            const trh = new Date(y.olusturma_tarihi).toLocaleDateString('tr-TR');
            menuOptions.push({
                label: `${y.yedek_kodu} • ${y.baslik ? y.baslik.slice(0, 50) : 'Sunucu Yedeği'}`,
                value: `kod:${y.yedek_kodu}`,
                description: `Tarih: ${trh} | Boyut: ${Math.round((y.boyut || 0) / 1024)} KB`,
                emoji: btnEmoji(EMOJILER.kalkan || EMOJILER.pin)
            });
        }
    } else {
        menuOptions.push({
            label: 'Henüz Kayıtlı Yedek Bulunmuyor',
            value: 'bos',
            description: 'Yeni bir yedek oluşturmak için aşağıdaki butona tıklayın.',
            emoji: btnEmoji(EMOJILER.uyari)
        });
    }

    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('yedek_panel_secim')
            .setPlaceholder('İncelenecek Yedek Kodunu Seçin...')
            .addOptions(menuOptions)
    );

    const btnAl = new ButtonBuilder()
        .setCustomId('yedek_panel_btn:al')
        .setLabel('Şimdi Yedek Al')
        .setStyle(ButtonStyle.Primary);
    const bAl = btnEmoji(EMOJILER.mavi_ates);
    if (bAl) btnAl.setEmoji(bAl);

    const btnListe = new ButtonBuilder()
        .setCustomId('yedek_panel_btn:liste')
        .setLabel('Yedek Listesi')
        .setStyle(ButtonStyle.Secondary);
    const bListe = btnEmoji(EMOJILER.pin);
    if (bListe) btnListe.setEmoji(bListe);

    const btnRehber = new ButtonBuilder()
        .setCustomId('yedek_panel_btn:rehber')
        .setLabel('Kurtarma Rehberi')
        .setStyle(ButtonStyle.Secondary);
    const bRehber = btnEmoji(EMOJILER.nokta_beyaz);
    if (bRehber) btnRehber.setEmoji(bRehber);

    const btnYenile = new ButtonBuilder()
        .setCustomId('yedek_panel_btn:yenile')
        .setLabel('Yenile')
        .setStyle(ButtonStyle.Success);
    const bYenile = btnEmoji(EMOJILER.cark);
    if (bYenile) btnYenile.setEmoji(bYenile);

    const btnDbYedek = new ButtonBuilder()
        .setCustomId('yedek_panel_btn:db_al')
        .setLabel('Tam DB Disk Yedeği')
        .setStyle(ButtonStyle.Success);
    const bDb = btnEmoji(EMOJILER.kalkan);
    if (bDb) btnDbYedek.setEmoji(bDb);

    const buttonRow = new ActionRowBuilder().addComponents(btnAl, btnDbYedek, btnListe, btnRehber, btnYenile);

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

    // Yetki Kontrolü: Administrator
    if (!member.permissions.has('Administrator') && guild.ownerId !== user.id && !WhitelistMotoru.isDeveloper(user.id)) {
        return await interaction.reply({
            content: `${EMOJILER.ret} Yedek ve kurtarma paneli yalnızca **Yönetici** yetkisine sahip kullanıcılar tarafından kullanılabilir.`,
            flags: 64
        });
    }

    let secim = null;
    if (interaction.isStringSelectMenu() && customId === 'yedek_panel_secim') {
        secim = interaction.values[0];
    } else if (interaction.isButton() && customId.startsWith('yedek_panel_btn:')) {
        secim = customId.split(':')[1];
    }

    // 1. ANINDA YEDEK AL
    if (secim === 'al') {
        try {
            const sonuc = await YedekMotoru.yedekAl(guild, user.id, `Panel Yedeği (${user.username})`);
            const dbSnap = await YedekMotoru.tamVeritabaniYedegiAl(`Panel Yedeği (${user.username})`).catch(() => null);
            const basariEmbed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.onay || ''} Sunucu & Disk Yedeği Başarıyla Alındı!`)
                .setDescription([
                    `Sunucu şablonu, bot ayarları ve veritabanı disk kopyası mühürlendi.`,
                    '',
                    `> ${EMOJILER.kalkan || ''} **Yedek Kodu:** \`${sonuc.kod}\``,
                    `> ${EMOJILER.pin || ''} **Rol Sayısı:** \`${sonuc.rolSayisi}\` Adet`,
                    `> ${EMOJILER.pin || ''} **Kanal Sayısı:** \`${sonuc.kanalSayisi}\` Adet`,
                    `> ${EMOJILER.pin || ''} **Kategori Sayısı:** \`${sonuc.kategoriSayisi}\` Adet`,
                    dbSnap ? `> ${EMOJILER.onay || ''} **Disk Snapshot:** \`${dbSnap.dosyaAdi}\` (${dbSnap.toplamKayit} kayıt)` : '',
                    '',
                    `*Bu yedeği geri yüklemek için:* **\`.yedek kur ${sonuc.kod}\`**`
                ].filter(Boolean).join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [basariEmbed], flags: 64 });
        } catch (err) {
            return await interaction.reply({
                content: `${EMOJILER.hata} Yedek alınırken bir hata oluştu: ${err.message}`,
                flags: 64
            });
        }
    }

    // 1.5 TAM VERİTABANI DİSK SNAPSHOT AL
    if (secim === 'db_al') {
        try {
            const dbSnap = await YedekMotoru.tamVeritabaniYedegiAl(`Panel DB Yedeği (${user.username})`);
            return await interaction.reply({
                content: `${EMOJILER.onay} **Tam Veritabanı Disk Yedeği Alındı!**\n> **Dosya:** \`backups/${dbSnap.dosyaAdi}\`\n> **Toplam Kayıt:** \`${dbSnap.toplamKayit}\` satır\n> **Geri Yükleme Komutu:** \`.yedek db-kur\``,
                flags: 64
            });
        } catch (err) {
            return await interaction.reply({
                content: `${EMOJILER.hata} Veritabanı disk yedeği alınamadı: ${err.message}`,
                flags: 64
            });
        }
    }

    // 2. YEDEK KODU İNCELE (SELECT MENU)
    if (secim && secim.startsWith('kod:')) {
        const kod = secim.replace('kod:', '');
        const detay = await YedekMotoru.yedekBilgi(kod);

        if (!detay || !detay.veri) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Yedek bilgisi yüklenemedi.`,
                flags: 64
            });
        }

        const veri = detay.veri;
        const roller = veri.roller || [];
        const kanallar = veri.kanallar || [];
        const kategoriler = veri.kategoriler || [];
        const zamanUnix = Math.floor(new Date(detay.olusturmaTarihi).getTime() / 1000);

        const detayEmbed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`${EMOJILER.kalkan || ''} Yedek Detayları • ${detay.yedekKodu}`)
            .setDescription([
                `**Başlık:** ${detay.baslik || 'Sunucu Yedeği'}`,
                `**Oluşturan Yetkili:** <@${detay.olusturanId}>`,
                `**Oluşturulma Tarihi:** <t:${zamanUnix}:F> (<t:${zamanUnix}:R>)`,
                '',
                `### ${EMOJILER.pin || ''} Şablon İçeriği`,
                `• **Roller:** \`${roller.length}\` Adet`,
                `• **Kategoriler:** \`${kategoriler.length}\` Adet`,
                `• **Kanallar:** \`${kanallar.length}\` Adet`,
                '',
                `*Bu yedeği kurmak için sohbet kanalında:* **\`.yedek kur ${detay.yedekKodu}\`** *komutunu çalıştırabilirsiniz.*`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [detayEmbed], flags: 64 });
    }

    // 3. YEDEK LİSTESİ
    if (secim === 'liste') {
        const yedekler = await YedekMotoru.yedekListele(guild.id, 10);
        if (!yedekler || yedekler.length === 0) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Sunucuda henüz kayıtlı bir yedek bulunmuyor.`,
                flags: 64
            });
        }

        const metin = yedekler.map((y, i) => {
            const zamanUnix = Math.floor(new Date(y.olusturma_tarihi).getTime() / 1000);
            return `> \`${i + 1}.\` **${y.yedek_kodu}** — *${y.baslik || 'Sunucu Yedeği'}* (<t:${zamanUnix}:R>) • <@${y.olusturan_id}>`;
        }).join('\n');

        const listeEmbed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle(`${EMOJILER.pin || ''} Kayıtlı Sunucu Yedekleri`)
            .setDescription(metin)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [listeEmbed], flags: 64 });
    }

    // 4. REHBER
    if (secim === 'rehber') {
        const rehberEmbed = new EmbedBuilder()
            .setColor('#9b59b6')
            .setTitle(`${EMOJILER.pin || ''} Felaket Kurtarma Kılavuzu`)
            .setDescription([
                'Yedekleme ve kurtarma komutlarının tam listesi:',
                '',
                `> **\`.yedek al [başlık]\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Sunucunun anlık rollerini, kanallarını ve izinlerini şifreleyerek benzersiz kodla kaydeder.`,
                '',
                `> **\`.yedek kur <kod>\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Belirtilen yedek şablonundaki tüm rol ve kanalları sunucuda yeniden inşa eder.`,
                '',
                `> **\`.yedek bilgi <kod>\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Bir yedek kodunun içinde kaç rol ve kanal olduğunu inceler.`,
                '',
                `> **\`.yedek sil <kod>\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} İhtiyaç kalmayan eski bir yedeği sistemden kalıcı olarak temizler.`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [rehberEmbed], flags: 64 });
    }

    // 5. YENİLE
    if (secim === 'yenile') {
        const yeniPanel = await yedekPaneliOlustur(guild);
        if (interaction.isButton()) {
            return await interaction.update(yeniPanel);
        }
        return await interaction.reply({ ...yeniPanel, flags: 64 });
    }
}

module.exports = {
    yedekPaneliOlustur,
    etkilesimiIsle
};
