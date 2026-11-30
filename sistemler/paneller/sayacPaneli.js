'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const SayacMotoru = require('../sayacMotoru.js');
const WhitelistMotoru = require('../whitelistMotoru.js');

/**
 * Yukiora Tech - Canlı Sayaç & Analitik Masası
 */

async function sayacPaneliOlustur(guild) {
    const ayarlar = (await db.veriyiGetir(guild.id)) || {};
    const sayac = ayarlar.sayac || {};
    const aktifMi = Boolean(sayac.aktif);

    const toplamUye = guild.memberCount || 0;
    let sestekiUye = 0;
    guild.channels?.cache?.forEach(c => {
        if (c.isVoiceBased && c.isVoiceBased()) {
            sestekiUye += c.members?.size || 0;
        }
    });

    const hedef = sayac.hedef || 1000;
    const kalan = Math.max(0, hedef - toplamUye);

    const toplamKn = sayac.toplamKanalId ? guild.channels.cache.get(sayac.toplamKanalId) : null;
    const sesKn = sayac.sesKanalId ? guild.channels.cache.get(sayac.sesKanalId) : null;
    const hedefKn = sayac.hedefKanalId ? guild.channels.cache.get(sayac.hedefKanalId) : null;

    const embed = new EmbedBuilder()
        .setColor(aktifMi ? '#2ecc71' : '#e74c3c')
        .setTitle(`${EMOJILER.ses || EMOJILER.pin || ''} Canlı Sayaç & Sunucu İstatistik Masası`)
        .setDescription([
            'Sunucunuzun canlı üye sayısını, seste bulunan kullanıcıları ve belirlediğiniz üye hedefini en tepedeki kilitli ses odalarında kesintisiz görüntüleyin.',
            '',
            `### ${EMOJILER.kalkan || ''} Sayaç Durumu & Hedefler`,
            `> ${EMOJILER.pin || ''} **Sistem Durumu:** ${aktifMi ? `${EMOJILER.onay || '[AÇIK]'} **Aktif**` : `${EMOJILER.ret || '[KAPALI]'} **Devre Dışı**`}`,
            `> ${EMOJILER.uyeler || ''} **Toplam Üye:** \`${toplamUye}\` Kişi`,
            `> ${EMOJILER.ses || ''} **Seste Bulunan Üyeler:** \`${sestekiUye}\` Kişi`,
            `> ${EMOJILER.tac1 || ''} **Üye Hedefi:** \`${hedef}\` (Hedefe Kalan: \`${kalan}\`)`,
            '',
            `### ${EMOJILER.cark || ''} Kilitli Sayaç Kanalları`,
            `• **Toplam Kanalı:** ${toplamKn ? `\`${toplamKn.name}\` (<#${toplamKn.id}>)` : '*Kurulmamış*'}`,
            `• **Ses Kanalı:** ${sesKn ? `\`${sesKn.name}\` (<#${sesKn.id}>)` : '*Kurulmamış*'}`,
            `• **Hedef Kanalı:** ${hedefKn ? `\`${hedefKn.name}\` (<#${hedefKn.id}>)` : '*Kurulmamış*'}`,
            '',
            `*Aşağıdaki butonları kullanarak sistemi tek tıkla kurabilir veya verileri anlık güncelleyebilirsiniz.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('sayac_panel_secim')
            .setPlaceholder('Sayaç ve Analitik Görünümü Seçin...')
            .addOptions([
                {
                    label: 'Sayaç Odaları ve Yapılandırma Bilgisi',
                    value: 'durum',
                    description: 'Aktif kanal isimleri, IDleri ve hedef durumu.',
                    emoji: btnEmoji(EMOJILER.ses || EMOJILER.pin)
                },
                {
                    label: 'Sunucu Analitik ve Güvenlik Brifingi',
                    value: 'brifing',
                    description: 'Sunucunun haftalık aktivite, büyüme ve sağlık analizi.',
                    emoji: btnEmoji(EMOJILER.tac_teal || EMOJILER.kalkan)
                },
                {
                    label: 'Sayaç Hız Limiti ve API Koruması Kılavuzu',
                    value: 'rehber',
                    description: 'Discord kanal güncelleme sınırlamaları hakkında bilgi.',
                    emoji: btnEmoji(EMOJILER.nokta_beyaz)
                }
            ])
    );

    const btnKur = new ButtonBuilder()
        .setCustomId('sayac_panel_btn:kur')
        .setLabel(aktifMi ? 'Yeniden Kur' : 'Otomatik Kur')
        .setStyle(ButtonStyle.Primary);
    const bKur = btnEmoji(EMOJILER.mavi_ates);
    if (bKur) btnKur.setEmoji(bKur);

    const btnGuncelle = new ButtonBuilder()
        .setCustomId('sayac_panel_btn:guncelle')
        .setLabel('Şimdi Güncelle')
        .setStyle(ButtonStyle.Secondary);
    const bGuncelle = btnEmoji(EMOJILER.cark);
    if (bGuncelle) btnGuncelle.setEmoji(bGuncelle);

    const btnBrifing = new ButtonBuilder()
        .setCustomId('sayac_panel_btn:brifing')
        .setLabel('Sunucu Brifingi')
        .setStyle(ButtonStyle.Secondary);
    const bBrifing = btnEmoji(EMOJILER.tac1 || EMOJILER.saritac);
    if (bBrifing) btnBrifing.setEmoji(bBrifing);

    const btnSifirla = new ButtonBuilder()
        .setCustomId('sayac_panel_btn:sifirla')
        .setLabel('Sıfırla / Kaldır')
        .setStyle(ButtonStyle.Danger);
    const bSifirla = btnEmoji(EMOJILER.cop);
    if (bSifirla) btnSifirla.setEmoji(bSifirla);

    const buttonRow = new ActionRowBuilder().addComponents(btnKur, btnGuncelle, btnBrifing, btnSifirla);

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

    // Yetki Kontrolü: ManageGuild
    if (!member.permissions.has(PermissionFlagsBits.ManageGuild) && guild.ownerId !== user.id && !WhitelistMotoru.isDeveloper(user.id)) {
        return await interaction.reply({
            content: `${EMOJILER.ret} Sayaç paneli yalnızca **Sunucuyu Yönet** yetkisine sahip kullanıcılar tarafından yönetilebilir.`,
            flags: 64
        });
    }

    let secim = null;
    if (interaction.isStringSelectMenu() && customId === 'sayac_panel_secim') {
        secim = interaction.values[0];
    } else if (interaction.isButton() && customId.startsWith('sayac_panel_btn:')) {
        secim = customId.split(':')[1];
    }

    // 1. OTOMATİK KUR
    if (secim === 'kur') {
        try {
            const sonuc = await SayacMotoru.sayacKur(guild, 1000);
            const basariEmbed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.onay || ''} Canlı Sayaç Odaları Kuruldu!`)
                .setDescription([
                    'En üst sırada kilitli sayaç kanalları başarıyla oluşturuldu.',
                    '',
                    `> ${EMOJILER.uyeler || ''} **Toplam Üye Kanalı:** <#${sonuc.toplamKanalId}>`,
                    `> ${EMOJILER.ses || ''} **Sesteki Üye Kanalı:** <#${sonuc.sesKanalId}>`,
                    `> ${EMOJILER.tac1 || ''} **Hedef Sayaç Kanalı:** <#${sonuc.hedefKanalId}>`,
                    '',
                    `*Hedef sayıyı değiştirmek için sohbet kanalında:* **\`.sayac kur <hedef>\`** *yazabilirsiniz.*`
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [basariEmbed], flags: 64 });
        } catch (err) {
            return await interaction.reply({
                content: `${EMOJILER.hata} Sayaç kanalları oluşturulurken bir hata oluştu: ${err.message}`,
                flags: 64
            });
        }
    }

    // 2. ŞİMDİ GÜNCELLE
    if (secim === 'guncelle') {
        await SayacMotoru.sayacGuncelle(guild, true);
        const guncelPanel = await sayacPaneliOlustur(guild);
        if (interaction.isButton()) {
            return await interaction.update(guncelPanel);
        }
        return await interaction.reply({
            content: `${EMOJILER.onay} Sayaç kanalları anlık olarak yenilendi!`,
            flags: 64
        });
    }

    // 3. SUNUCU BRİFİNGİ
    if (secim === 'brifing') {
        const toplamUye = guild.memberCount || 0;
        const botSayisi = guild.members?.cache ? Array.from(guild.members.cache.values()).filter(m => m.user?.bot).length : 0;
        const insanSayisi = Math.max(0, toplamUye - botSayisi);

        let sestekiUye = 0;
        guild.channels.cache.forEach(c => {
            if (c.isVoiceBased && c.isVoiceBased()) sestekiUye += c.members?.size || 0;
        });

        let metinKanal = 0;
        let sesKanal = 0;
        let katKanal = 0;
        guild.channels.cache.forEach(c => {
            if (c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement) metinKanal++;
            else if (c.type === ChannelType.GuildVoice || c.type === ChannelType.GuildStageVoice) sesKanal++;
            else if (c.type === ChannelType.GuildCategory) katKanal++;
        });

        const [sicilRows] = await db.pool.query(
            'SELECT COUNT(*) as toplam FROM kullanici_sicil WHERE guild_id = ?',
            [guild.id]
        ).catch(() => [[{ toplam: 0 }]]);

        const brifingEmbed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`${EMOJILER.tac_teal || EMOJILER.tac1 || ''} ${guild.name} • Sunucu Brifing Raporu`)
            .setDescription([
                'Sunucunun genel demografisi, kanal yoğunluğu ve güvenlik durumu özeti:',
                '',
                `### ${EMOJILER.uyeler || ''} Üye & Topluluk Dağılımı`,
                `• **Toplam Nüfus:** \`${toplamUye}\` Kişi`,
                `• **Gerçek Üyeler:** \`${insanSayisi}\` Kişi (${Math.round((insanSayisi / (toplamUye || 1)) * 100)}%)`,
                `• **Bot Hesaplar:** \`${botSayisi}\` Bot`,
                `• **Anlık Seste:** \`${sestekiUye}\` Kişi`,
                '',
                `### ${EMOJILER.pin || ''} Kanal Mimarisi`,
                `• **Yazı Kanalları:** \`${metinKanal}\` Adet`,
                `• **Ses Odaları:** \`${sesKanal}\` Adet`,
                `• **Kategoriler:** \`${katKanal}\` Adet`,
                '',
                `### ${EMOJILER.yargi || ''} Moderasyon & Güvenlik Özeti`,
                `• **İşlenen Toplam Ceza:** \`${sicilRows?.[0]?.toplam || 0}\` Kayıt`,
                `• **Güvenlik Durumu:** \`Derin Kalkan (DeepShield) & CircuitBreaker Devrede\``
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [brifingEmbed], flags: 64 });
    }

    // 4. SIFIRLA / KALDIR
    if (secim === 'sifirla') {
        const basarili = await SayacMotoru.sayacSifirla(guild);
        if (!basarili) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Sunucuda aktif bir sayaç sistemi veya silinecek sayaç kanalı bulunamadı.`,
                flags: 64
            });
        }

        const guncelPanel = await sayacPaneliOlustur(guild);
        if (interaction.isButton()) {
            return await interaction.update(guncelPanel);
        }
        return await interaction.reply({
            content: `${EMOJILER.onay} Canlı sayaç odaları kaldırıldı ve sistem sıfırlandı.`,
            flags: 64
        });
    }

    // 5. DURUM / REHBER
    if (secim === 'durum' || secim === 'rehber') {
        const rehberEmbed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`${EMOJILER.pin || ''} Sayaç Motoru & Hız Limiti Güvencesi`)
            .setDescription([
                'Discord API; bir kanalın adının 10 dakikada en fazla 2 kez değiştirilmesine izin verir.',
                '',
                'Yukiora Canlı Sayaç Motoru:',
                `• Kanalları her üye girdiğinde değil, **60 saniyelik güvenli pencere** ile senkronize eder.`,
                `• Bu sayede botunuz asla Discord API hız limitine (rate limit) girmez veya engellenmez.`,
                `• İstatistik odaları kilitli ses kanalları olarak açılır; üyeler tıklayıp giremez veya düzen bozamaz.`,
                '',
                `*Komut Formatı:* **\`.sayac kur [hedef]\`** • **\`.sayac guncelle\`** • **\`.sayac sifirla\`**`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return await interaction.reply({ embeds: [rehberEmbed], flags: 64 });
    }
}

module.exports = {
    sayacPaneliOlustur,
    etkilesimiIsle
};
