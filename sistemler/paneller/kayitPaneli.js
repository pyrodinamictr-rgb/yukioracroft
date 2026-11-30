'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const { kayitTopListesi } = require('../kayitMotoru.js');

/**
 * Yukiora Tech - Kayıt ve Kimlik Yönetim Masası
 */

async function kayitPaneliOlustur(guild) {
    const ayarlar = (await db.veriyiGetir(guild.id)) || {};
    const kayitAyari = ayarlar.kayit_sistemi || {};
    const aktifMi = Boolean(kayitAyari.aktif);

    const [[istatistik]] = await db.pool.query(
        'SELECT COALESCE(SUM(toplam), 0) as toplam_kayit, COALESCE(SUM(erkek_sayisi), 0) as toplam_erkek, COALESCE(SUM(kadin_sayisi), 0) as toplam_kadin, COUNT(*) as yetkili_sayisi FROM kayit_istatistik WHERE guild_id = ?',
        [guild.id]
    ).catch(() => [[{ toplam_kayit: 0, toplam_erkek: 0, toplam_kadin: 0, yetkili_sayisi: 0 }]]);

    const [[isimIstat]] = await db.pool.query(
        'SELECT COUNT(*) as toplam_isim FROM kullanici_isimler WHERE guild_id = ?',
        [guild.id]
    ).catch(() => [[{ toplam_isim: 0 }]]);

    const yetkiliRol = kayitAyari.yetkiliRolId ? `<@&${kayitAyari.yetkiliRolId}>` : '*Ayarlanmamış (Yöneticiler)*';
    const erkekRol = kayitAyari.erkekRolId ? `<@&${kayitAyari.erkekRolId}>` : '*Tanımlanmamış*';
    const kadinRol = kayitAyari.kadinRolId ? `<@&${kayitAyari.kadinRolId}>` : '*Tanımlanmamış*';
    const kayitsizRol = kayitAyari.kayitsizRolId ? `<@&${kayitAyari.kayitsizRolId}>` : '*Tanımlanmamış*';
    const sembol = kayitAyari.tag ? `\`${kayitAyari.tag}\`` : '*Yok*';

    const embed = new EmbedBuilder()
        .setColor(aktifMi ? '#2ecc71' : '#e74c3c')
        .setTitle(`${EMOJILER.tac_teal || EMOJILER.tac1 || ''} Kurumsal Kayıt ve Kimlik Masası`)
        .setDescription([
            'Sunucunuza katılan üyeleri güvenle karşılayın, rollerini tek tıkla tanımlayın ve yetkili ekibinizin performansını canlı takip edin.',
            '',
            `### ${EMOJILER.kalkan || ''} Sistem Yapılandırması`,
            `> ${EMOJILER.pin || ''} **Sistem Durumu:** ${aktifMi ? `${EMOJILER.onay || '[AÇIK]'} **Aktif**` : `${EMOJILER.ret || '[KAPALI]'} **Devre Dışı**`}`,
            `> ${EMOJILER.pin || ''} **Sunucu Tag / Sembol:** ${sembol}`,
            `> ${EMOJILER.yargi || ''} **Kayıt Yetkilisi:** ${yetkiliRol}`,
            `> ${EMOJILER.nokta_beyaz || ''} **Erkek Rolü:** ${erkekRol}`,
            `> ${EMOJILER.nokta_beyaz || ''} **Kadın Rolü:** ${kadinRol}`,
            `> ${EMOJILER.nokta_beyaz || ''} **Kayıtsız Rolü:** ${kayitsizRol}`,
            '',
            `### ${EMOJILER.chip_altin || ''} Genel Kayıt İstatistikleri`,
            `• **Toplam Kayıt Edilen:** \`${istatistik?.toplam_kayit || 0}\` Üye`,
            `• **Erkek Üyeler:** \`${istatistik?.toplam_erkek || 0}\` • **Kadın Üyeler:** \`${istatistik?.toplam_kadin || 0}\``,
            `• **Aktif Kayıt Yetkilisi:** \`${istatistik?.yetkili_sayisi || 0}\` Kişi`,
            `• **Arşivlenen İsim Kaydı:** \`${isimIstat?.toplam_isim || 0}\` Değişiklik`,
            '',
            `*Aşağıdaki menüden liderlik tablosunu veya son isim arşivini inceleyebilirsiniz.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('kayit_panel_secim')
            .setPlaceholder('Kayıt İşlemi veya Görünüm Seçin...')
            .addOptions([
                {
                    label: 'Yetkili Kayıt Sıralaması (Top 10)',
                    value: 'top',
                    description: 'En çok üye kaydeden personelleri puanlarıyla listeler.',
                    emoji: btnEmoji(EMOJILER.saritac || EMOJILER.tac1)
                },
                {
                    label: 'Son İsim Değişiklikleri Arşivi',
                    value: 'son_isimler',
                    description: 'Sunucuda yakın zamanda değiştirilen son isim kayıtları.',
                    emoji: btnEmoji(EMOJILER.pin)
                },
                {
                    label: 'Hızlı Kayıt Komut Kılavuzu',
                    value: 'rehber',
                    description: '.e, .k, .kayit, .isimler komut formatları.',
                    emoji: btnEmoji(EMOJILER.nokta_beyaz)
                },
                {
                    label: 'Kayıt Rolleri & Ayar Özeti',
                    value: 'ayarlar',
                    description: 'Mevcut rol eşleştirmeleri ve kanal konfigürasyonu.',
                    emoji: btnEmoji(EMOJILER.cark)
                }
            ])
    );

    const btnTop = new ButtonBuilder()
        .setCustomId('kayit_btn:top')
        .setLabel('Kayıt Sıralaması')
        .setStyle(ButtonStyle.Primary);
    const bTop = btnEmoji(EMOJILER.saritac || EMOJILER.tac1);
    if (bTop) btnTop.setEmoji(bTop);

    const btnIsim = new ButtonBuilder()
        .setCustomId('kayit_btn:son_isimler')
        .setLabel('Son İsimler')
        .setStyle(ButtonStyle.Secondary);
    const bIsim = btnEmoji(EMOJILER.pin);
    if (bIsim) btnIsim.setEmoji(bIsim);

    const btnRehber = new ButtonBuilder()
        .setCustomId('kayit_btn:rehber')
        .setLabel('Komut Kılavuzu')
        .setStyle(ButtonStyle.Secondary);
    const bRehber = btnEmoji(EMOJILER.nokta_beyaz);
    if (bRehber) btnRehber.setEmoji(bRehber);

    const btnYenile = new ButtonBuilder()
        .setCustomId('kayit_btn:yenile')
        .setLabel('Yenile')
        .setStyle(ButtonStyle.Success);
    const bYenile = btnEmoji(EMOJILER.mavi_ates);
    if (bYenile) btnYenile.setEmoji(bYenile);

    const buttonRow = new ActionRowBuilder().addComponents(btnTop, btnIsim, btnRehber, btnYenile);

    return {
        embeds: [embed],
        components: [selectMenu, buttonRow]
    };
}

async function etkilesimiIsle(interaction) {
    const customId = interaction.customId;
    const guild = interaction.guild;
    let secim = null;

    if (interaction.isStringSelectMenu() && customId === 'kayit_panel_secim') {
        secim = interaction.values[0];
    } else if (interaction.isButton() && customId.startsWith('kayit_btn:')) {
        secim = customId.split(':')[1];
    }

    // 1. KAYIT SIRALAMASI
    if (secim === 'top') {
        const liste = await kayitTopListesi(guild.id);
        if (!liste || liste.length === 0) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Sunucuda henüz kayıt yapmış bir yetkili bulunmuyor.`,
                flags: 64
            });
        }

        const siraliMetin = liste.map((r, i) => {
            const rozet = i === 0 ? (EMOJILER.tac1 || '**#1**') : i === 1 ? (EMOJILER.tac2 || '**#2**') : i === 2 ? (EMOJILER.tac3 || '**#3**') : `**#${i + 1}**`;
            return `${rozet} <@${r.yetkili_id}> — **${r.toplam}** Kayıt (\`${r.erkek_sayisi} Erkek\`, \`${r.kadin_sayisi} Kadın\`)`;
        }).join('\n');

        const topEmbed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle(`${EMOJILER.saritac || EMOJILER.tac1 || ''} Kayıt Yetkilileri Liderlik Tablosu`)
            .setDescription(siraliMetin)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [topEmbed], flags: 64 });
    }

    // 2. SON İSİM DEĞİŞİKLİKLERİ
    if (secim === 'son_isimler') {
        const [rows] = await db.pool.query(
            'SELECT user_id, eski_isim, degistiren_id, islem_turu, tarih FROM kullanici_isimler WHERE guild_id = ? ORDER BY tarih DESC LIMIT 8',
            [guild.id]
        ).catch(() => [[]]);

        if (!rows || rows.length === 0) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Sunucuda henüz kaydedilmiş eski bir isim geçmişi bulunmuyor.`,
                flags: 64
            });
        }

        const metin = rows.map((r, i) => {
            const zaman = Math.floor(new Date(r.tarih).getTime() / 1000);
            return `> \`${i + 1}.\` <@${r.user_id}> -> **${r.eski_isim}** (Yetkili: <@${r.degistiren_id}> • <t:${zaman}:R>)`;
        }).join('\n');

        const isimEmbed = new EmbedBuilder()
            .setColor('#9b59b6')
            .setTitle(`${EMOJILER.pin || ''} Son İsim Arşivi`)
            .setDescription(`Sunucuda yakın zamanda gerçekleştirilen isim güncellemeleri:\n\n${metin}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [isimEmbed], flags: 64 });
    }

    // 3. KOMUT KILAVUZU
    if (secim === 'rehber') {
        const rehberEmbed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`${EMOJILER.pin || ''} Hızlı Kayıt Komut Kılavuzu`)
            .setDescription([
                'Yetkili ekibinizin kullanabileceği hızlı kayıt komutları:',
                '',
                `> **\`.e <@üye> <İsim> [Yaş]\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Belirtilen üyeyi Erkek olarak kaydeder ve erkek rolünü tanımlar.`,
                '',
                `> **\`.k <@üye> <İsim> [Yaş]\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Belirtilen üyeyi Kadın olarak kaydeder ve kadın rolünü tanımlar.`,
                '',
                `> **\`.kayit <@üye> <İsim> [Yaş]\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Genel üye kaydını gerçekleştirir.`,
                '',
                `> **\`.isimler <@üye>\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Hedef kullanıcının tüm geçmiş sunucu isimlerini dökümler.`,
                '',
                `> **\`.kayit-top\`**`,
                `> ${EMOJILER.nokta_beyaz || ''} Sunucunun en çok kayıt yapan yetkililer tablosunu listeler.`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [rehberEmbed], flags: 64 });
    }

    // 4. ROLLER & AYARLAR
    if (secim === 'ayarlar') {
        const ayarlar = (await db.veriyiGetir(guild.id)) || {};
        const kayitAyari = ayarlar.kayit_sistemi || {};

        const ayarEmbed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.cark || ''} Kayıt Sistemi Konfigürasyonu`)
            .setDescription([
                `• **Sistem Aktif Mi:** ${kayitAyari.aktif ? `${EMOJILER.onay} Evet` : `${EMOJILER.ret} Hayır`}`,
                `• **Yetkili Rolü:** ${kayitAyari.yetkiliRolId ? `<@&${kayitAyari.yetkiliRolId}>` : 'Herkes / Yöneticiler'}`,
                `• **Erkek Rolü:** ${kayitAyari.erkekRolId ? `<@&${kayitAyari.erkekRolId}>` : 'Tanımsız'}`,
                `• **Kadın Rolü:** ${kayitAyari.kadinRolId ? `<@&${kayitAyari.kadinRolId}>` : 'Tanımsız'}`,
                `• **Kayıtsız Rolü:** ${kayitAyari.kayitsizRolId ? `<@&${kayitAyari.kayitsizRolId}>` : 'Tanımsız'}`,
                `• **Kayıt Log Kanalı:** ${kayitAyari.logKanalId ? `<#${kayitAyari.logKanalId}>` : 'Tanımsız'}`,
                `• **Ön Ek / Tag:** ${kayitAyari.tag ? `\`${kayitAyari.tag}\`` : 'Yok'}`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [ayarEmbed], flags: 64 });
    }

    // 5. YENİLE
    if (secim === 'yenile') {
        const yeniPanel = await kayitPaneliOlustur(guild);
        if (interaction.isButton()) {
            return await interaction.update(yeniPanel);
        }
        return await interaction.reply({ ...yeniPanel, flags: 64 });
    }
}

module.exports = {
    kayitPaneliOlustur,
    etkilesimiIsle
};
