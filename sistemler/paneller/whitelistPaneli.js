'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    UserSelectMenuBuilder,
    RoleSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const WhitelistMotoru = require('../whitelistMotoru.js');

// Yönetici başına panelde o an seçili olan yetki kategorisini tutar (varsayılan: 'full')
const seciliKategoriHafizasi = new Map();

/**
 * Yukiora Tech - Sistem Bazlı Modüler Whitelist & Full Guard Dağıtım Masası
 */
async function whitelistPaneliOlustur(guild, seciliTur = 'full') {
    const kayitlar = await WhitelistMotoru.whitelistListele(guild.id).catch(() => []);
    const aktifKategori = WhitelistMotoru.kategoriBilgisi(seciliTur || 'full');

    const sayac = {
        full: kayitlar.filter(k => k.yetki_turu === 'full').length,
        antinuke: kayitlar.filter(k => k.yetki_turu === 'antinuke' || k.yetki_turu === 'guvenlik').length,
        automod: kayitlar.filter(k => ['automod', 'reklam_link', 'spam_flood', 'kufur'].includes(k.yetki_turu)).length,
        cooldown: kayitlar.filter(k => k.yetki_turu === 'cooldown').length,
        moderasyon: kayitlar.filter(k => k.yetki_turu === 'moderasyon').length
    };

    let kayitMetni = '*Henüz kayıtlı bir whitelist kullanıcısı veya rolü bulunmuyor.*';
    if (kayitlar.length > 0) {
        kayitMetni = kayitlar.slice(0, 12).map((k, i) => {
            const hedefEtiket = k.hedef_tipi === 'role' ? `<@&${k.hedef_id}>` : `<@${k.hedef_id}>`;
            const kat = WhitelistMotoru.kategoriBilgisi(k.yetki_turu);
            return `> \`${i + 1}.\` ${hedefEtiket} • ${kat.emoji} \`[${kat.kisaAd}]\``;
        }).join('\n');
    }

    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJILER.kalkan || EMOJILER.tac1 || ''} Sistem Bazlı Whitelist & Full Guard Dağıtım Merkezi`)
        .setDescription([
            'İstediğiniz yetkiliye (`@üye`) veya role (`@rol`) sistem bazlı özel koruma muafiyetleri ve yetkiler dağıtın.',
            '',
            `### ${EMOJILER.hedef || EMOJILER.pin} Şu An Seçili Dağıtım Modu: ${aktifKategori.emoji} **${aktifKategori.ad}**`,
            `> *${aktifKategori.aciklama}*`,
            '',
            `### ${EMOJILER.kalkan || ''} Sistemlere Göre Aktif Dağılım`,
            `> ${EMOJILER.kalkan} **Full Guard (Hiçbir Şeyden Etkilenmez):** \`${sayac.full}\` Kayıt`,
            `> ${EMOJILER.siren} **Anti-Nuke & Güvenlik Guard:** \`${sayac.antinuke}\` Kayıt`,
            `> ${EMOJILER.megafon} **AutoMod / Link / GIF / Spam / Küfür Muafiyeti:** \`${sayac.automod}\` Kayıt`,
            `> ${EMOJILER.kum_saati} **Cooldown (0 Bekleme) Muafiyeti:** \`${sayac.cooldown}\` Kayıt`,
            `> ${EMOJILER.cekic} **Moderasyon & Yönetim Komut Yetkisi:** \`${sayac.moderasyon}\` Kayıt`,
            `> ${EMOJILER.tac_teal || EMOJILER.saritac} **Bot Geliştiricisi:** <@${WhitelistMotoru.DEVELOPER_ID}> *(Mutlak Full Guard)*`,
            '',
            `### ${EMOJILER.chip_altin || ''} Kayıtlı Yetkili & Roller (${kayitlar.length})`,
            kayitMetni,
            '',
            `*1. Menüden vereceğiniz yetki sistemini seçin, ardından 2. veya 3. menüden istediğiniz kullanıcıyı veya rolü seçerek anında yetkilendirin.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    // 1. SATIR: Verilecek Sistem / Yetki Kategorisi Seçici
    const kategoriSecenekleri = Object.values(WhitelistMotoru.KATEGORILER).map(kat => ({
        label: `${kat.ad}`,
        value: `kat:${kat.kod}`,
        description: kat.aciklama.slice(0, 95),
        emoji: btnEmoji(kat.emoji),
        default: kat.kod === aktifKategori.kod
    }));

    const kategoriMenuRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('whitelist_panel_kategori')
            .setPlaceholder('1. Adım: Dağıtılacak Sistem Yetkisini Seçin...')
            .addOptions(kategoriSecenekleri)
    );

    // 2. SATIR: Doğrudan Kullanıcı Seçerek Yetki Verme (UserSelectMenu)
    const uyeSecRow = new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
            .setCustomId('whitelist_panel_uye_ekle')
            .setPlaceholder(`2. Adım: [${aktifKategori.kisaAd}] Verilecek Kullanıcıyı Seçin...`)
            .setMinValues(1)
            .setMaxValues(1)
    );

    // 3. SATIR: Doğrudan Rol Seçerek Yetki Verme (RoleSelectMenu)
    const rolSecRow = new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
            .setCustomId('whitelist_panel_rol_ekle')
            .setPlaceholder(`3. Adım: [${aktifKategori.kisaAd}] Verilecek Rolü Seçin...`)
            .setMinValues(1)
            .setMaxValues(1)
    );

    // 4. SATIR: Mevcut Kayıtları İnceleme & Kaldırma Menüsü
    const menuOptions = [];
    if (kayitlar.length > 0) {
        for (const k of kayitlar.slice(0, 25)) {
            const tipIsim = k.hedef_tipi === 'role' ? 'Rol' : 'Üye';
            const kat = WhitelistMotoru.kategoriBilgisi(k.yetki_turu);
            const hedefIsim = k.hedef_tipi === 'role'
                ? (guild.roles?.cache?.get(k.hedef_id)?.name || k.hedef_id)
                : (guild.members?.cache?.get(k.hedef_id)?.user?.username || k.hedef_id);
            menuOptions.push({
                label: `${tipIsim}: ${hedefIsim.slice(0, 35)} (${ kat.kisaAd })`,
                value: `wl:${k.hedef_id}:${k.yetki_turu}`,
                description: `ID: ${k.hedef_id} • Kaldırmak veya incelemek için seçin`,
                emoji: btnEmoji(kat.emoji)
            });
        }
    } else {
        menuOptions.push({
            label: 'Henüz Whitelist Kaydı Eklenmemiş',
            value: 'bos',
            description: 'Yukarıdaki menülerden üye veya rol seçerek hemen ekleyebilirsiniz.',
            emoji: btnEmoji(EMOJILER.uyari)
        });
    }

    const selectMenuRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('whitelist_panel_secim')
            .setPlaceholder('Mevcut Whitelist Kaydını İncele veya Kaldır...')
            .addOptions(menuOptions)
    );

    // 5. SATIR: Eylem Butonları
    const btnListe = new ButtonBuilder()
        .setCustomId('whitelist_panel_btn:liste')
        .setLabel('Tümünü Listele')
        .setStyle(ButtonStyle.Primary);
    const bListe = btnEmoji(EMOJILER.pin);
    if (bListe) btnListe.setEmoji(bListe);

    const btnRehber = new ButtonBuilder()
        .setCustomId('whitelist_panel_btn:rehber')
        .setLabel('Sistem Kademeleri Rehberi')
        .setStyle(ButtonStyle.Secondary);
    const bRehber = btnEmoji(EMOJILER.nokta_beyaz);
    if (bRehber) btnRehber.setEmoji(bRehber);

    const btnDev = new ButtonBuilder()
        .setCustomId('whitelist_panel_btn:dev')
        .setLabel('Full Guard & Dev')
        .setStyle(ButtonStyle.Secondary);
    const bDev = btnEmoji(EMOJILER.tac1 || EMOJILER.saritac);
    if (bDev) btnDev.setEmoji(bDev);

    const btnYenile = new ButtonBuilder()
        .setCustomId('whitelist_panel_btn:yenile')
        .setLabel('Yenile')
        .setStyle(ButtonStyle.Success);
    const bYenile = btnEmoji(EMOJILER.cark);
    if (bYenile) btnYenile.setEmoji(bYenile);

    const buttonRow = new ActionRowBuilder().addComponents(btnListe, btnRehber, btnDev, btnYenile);

    return {
        embeds: [embed],
        components: [kategoriMenuRow, uyeSecRow, rolSecRow, selectMenuRow, buttonRow]
    };
}

async function etkilesimiIsle(interaction) {
    const customId = interaction.customId;
    const guild = interaction.guild;
    const member = interaction.member;
    const user = interaction.user;

    // Yetki Denetimi: Administrator, Sunucu Sahibi veya Bot Developeri
    if (!member.permissions.has(PermissionFlagsBits.Administrator) && guild.ownerId !== user.id && !WhitelistMotoru.isDeveloper(user.id)) {
        return await interaction.reply({
            content: `${EMOJILER.ret} Whitelist ve yetki dağıtım paneli yalnızca **Sunucu Sahibi** ve **Yöneticiler** tarafından yönetilebilir.`,
            flags: 64
        });
    }

    const hafizaAnahtari = `${guild.id}:${user.id}`;
    const aktifTur = seciliKategoriHafizasi.get(hafizaAnahtari) || 'full';

    // A. SİSTEM KATEGORİSİ SEÇİMİ (1. Menü)
    if (interaction.isStringSelectMenu() && customId === 'whitelist_panel_kategori') {
        const secilenKod = (interaction.values[0] || 'kat:full').replace('kat:', '');
        seciliKategoriHafizasi.set(hafizaAnahtari, secilenKod);
        const guncelPanel = await whitelistPaneliOlustur(guild, secilenKod);
        return await interaction.update(guncelPanel);
    }

    // B. KULLANICI SEÇEREK WHITELIST EKLEME (2. Menü - UserSelectMenu)
    if (interaction.isUserSelectMenu?.() && customId === 'whitelist_panel_uye_ekle') {
        const hedefId = interaction.values[0];
        await WhitelistMotoru.whitelistEkle(guild.id, hedefId, 'user', aktifTur, user.id);
        const kat = WhitelistMotoru.kategoriBilgisi(aktifTur);
        const guncelPanel = await whitelistPaneliOlustur(guild, aktifTur);
        await interaction.update(guncelPanel);
        return await interaction.followUp({
            content: `${EMOJILER.onay} <@${hedefId}> (\`${hedefId}\`) kullanıcısına **${kat.emoji} ${kat.ad}** yetkisi başarıyla tanımlandı!`,
            flags: 64
        });
    }

    // C. ROL SEÇEREK WHITELIST EKLEME (3. Menü - RoleSelectMenu)
    if (interaction.isRoleSelectMenu?.() && customId === 'whitelist_panel_rol_ekle') {
        const hedefId = interaction.values[0];
        await WhitelistMotoru.whitelistEkle(guild.id, hedefId, 'role', aktifTur, user.id);
        const kat = WhitelistMotoru.kategoriBilgisi(aktifTur);
        const guncelPanel = await whitelistPaneliOlustur(guild, aktifTur);
        await interaction.update(guncelPanel);
        return await interaction.followUp({
            content: `${EMOJILER.onay} <@&${hedefId}> (\`${hedefId}\`) rolüne **${kat.emoji} ${kat.ad}** yetkisi başarıyla tanımlandı!`,
            flags: 64
        });
    }

    let secim = null;
    if (interaction.isStringSelectMenu() && customId === 'whitelist_panel_secim') {
        secim = interaction.values[0];
    } else if (interaction.isButton() && customId.startsWith('whitelist_panel_btn:')) {
        secim = customId.slice('whitelist_panel_btn:'.length);
    }

    // D. TEK TIKLA YETKİ KALDIRMA BUTONU
    if (secim && secim.startsWith('kaldir:')) {
        const [, hedefId, yetkiTuru] = secim.split(':');
        await WhitelistMotoru.whitelistSil(guild.id, hedefId, yetkiTuru);
        const kat = WhitelistMotoru.kategoriBilgisi(yetkiTuru);
        return await interaction.update({
            content: `${EMOJILER.onay} \`${hedefId}\` hedefinden **${kat.emoji} ${kat.ad}** yetkisi başarıyla kaldırıldı.`,
            embeds: [],
            components: []
        });
    }

    // 1. TÜMÜNÜ LİSTELE
    if (secim === 'liste') {
        const kayitlar = await WhitelistMotoru.whitelistListele(guild.id);
        if (!kayitlar || kayitlar.length === 0) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Sunucuda henüz kayıtlı bir whitelist kullanıcısı veya rolü bulunmuyor.`,
                flags: 64
            });
        }

        const metin = kayitlar.map((k, i) => {
            const hedefEtiket = k.hedef_tipi === 'role' ? `<@&${k.hedef_id}> (Rol)` : `<@${k.hedef_id}> (Üye)`;
            const kat = WhitelistMotoru.kategoriBilgisi(k.yetki_turu);
            const zamanUnix = Math.floor(new Date(k.eklenme_tarihi).getTime() / 1000);
            return `> \`${i + 1}.\` ${hedefEtiket} — ${kat.emoji} **${kat.kisaAd}** (\`${kat.kod}\`) • Ekleyen: <@${k.ekleyen_id}> (<t:${zamanUnix}:R>)`;
        }).join('\n');

        const listeEmbed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle(`${EMOJILER.kalkan || ''} Sunucu Whitelist & Yetki Dağılım Listesi`)
            .setDescription(metin)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [listeEmbed], flags: 64 });
    }

    // 2. SİSTEM KADEMELERİ REHBERİ
    if (secim === 'rehber') {
        const satirlar = Object.values(WhitelistMotoru.KATEGORILER).map(kat =>
            `> ${kat.emoji} **${kat.ad} (\`${kat.kod}\`)**\n> ${kat.aciklama}`
        );

        const rehberEmbed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`${EMOJILER.pin || ''} Sistem Bazlı Whitelist & Yetki Dağıtım Rehberi`)
            .setDescription([
                'İstediğiniz kullanıcıya (`@üye`) veya role (`@rol`) aşağıdaki sistem yetkilerini ayrı ayrı veya **Full Guard** olarak verebilirsiniz:',
                '',
                ...satirlar,
                '',
                `*Komut Formatı:* **\`.whitelist ekle <@üye/@rol> <full|antinuke|automod|reklam|spam|kufur|cooldown|mod>\`**`,
                `*Silme Formatı:* **\`.whitelist sil <@üye/@rol> [tur]\`**`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [rehberEmbed], flags: 64 });
    }

    // 3. GELİŞTİRİCİ & FULL GUARD DOKUNULMAZLIĞI
    if (secim === 'dev') {
        const devEmbed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setTitle(`${EMOJILER.tac_teal || EMOJILER.tac1 || ''} Full Guard & Geliştirici Dokunulmazlığı`)
            .setDescription([
                `**Kurucu / Developer ID:** \`${WhitelistMotoru.DEVELOPER_ID}\` (<@${WhitelistMotoru.DEVELOPER_ID}>)`,
                '',
                `**${EMOJILER.kalkan} Full Guard (\`full\`) verilen yetkili veya roller:**`,
                `• Hiçbir Anti-Nuke (kanal/rol/ban) kalkanından etkilenmez.`,
                `• Hiçbir AutoMod (Küfür, Reklam, Link, GIF, Caps-Lock, Spam, Flood) filtresine takılmaz.`,
                `• Honeypot tuzaklarından ve komut bekleme sürelerinden (Cooldown) muaftır.`,
                `• Tüm moderasyon ve yönetim komutlarını doğrudan kullanabilir.`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [devEmbed], flags: 64 });
    }

    // 4. TEKİL WHİTELİST KAYDI İNCELE VE TEK TIKLA SİL
    if (secim && secim.startsWith('wl:')) {
        const [, hedefId, yetkiTuru] = secim.split(':');
        const kat = WhitelistMotoru.kategoriBilgisi(yetkiTuru);
        const btnKaldir = new ButtonBuilder()
            .setCustomId(`whitelist_panel_btn:kaldir:${hedefId}:${yetkiTuru}`)
            .setLabel(`${kat.kisaAd} Yetkisini Kaldır`)
            .setStyle(ButtonStyle.Danger);
        const bCop = btnEmoji(EMOJILER.cop || EMOJILER.ret);
        if (bCop) btnKaldir.setEmoji(bCop);
        const silBtn = new ActionRowBuilder().addComponents(btnKaldir);

        const detayEmbed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${kat.emoji} Whitelist Kaydı Yönetimi`)
            .setDescription([
                `**Hedef:** <@${hedefId}> / <@&${hedefId}> (\`${hedefId}\`)`,
                `**Tanımlı Sistem Yetkisi:** ${kat.emoji} **${kat.ad}** (\`${kat.kod}\`)`,
                `**Kapsam:** ${kat.aciklama}`,
                '',
                `*Bu yetkiyi kaldırmak için aşağıdaki butona tıklayabilir veya \`.whitelist sil ${hedefId} ${yetkiTuru}\` yazabilirsiniz.*`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [detayEmbed], components: [silBtn], flags: 64 });
    }

    // 5. YENİLE
    if (secim === 'yenile') {
        const yeniPanel = await whitelistPaneliOlustur(guild, aktifTur);
        if (interaction.isButton()) {
            return await interaction.update(yeniPanel);
        }
        return await interaction.reply({ ...yeniPanel, flags: 64 });
    }
}

module.exports = {
    whitelistPaneliOlustur,
    etkilesimiIsle
};
