'use strict';

/**
 * ==============================================================================
 * YUKİORA ŞİKAYET VE BİLDİRİM MERKEZİ (COMPLAINT SYSTEM)
 * ==============================================================================
 * 1. Sunucu İçi Şikayet, Yetkili Şikayet ve Üye Şikayet kategorilerini destekler.
 * 2. Kullanıcılar ister komutla (.sikayet) ister interaktif panel (.sikayetpaneli)
 *    üzerinden modal form doldurarak şikayet iletebilir.
 * 3. Şikayetler yetkili/yönetim log kanalına gizli/güvenli olarak düşer.
 * 4. Yönetim ekibi tek tıkla durumu güncelleyebilir:
 *    - Çözüldü / İşlem Yapıldı
 *    - İncelemeye Alındı
 *    - Reddet (Gerekçe modalı ile)
 * 5. Kullanıcıya özelden (DM) bilgilendirme gönderilir.
 * 6. %100 Discord Developer Portal Application Emojileriyle tam uyumludur.
 * ==============================================================================
 */

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionFlagsBits
} = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');
const { COLORS, getEmoji, getBtnEmoji } = require('./tasarim/designSystem.js');

const VARSAYILAN_SIKAYET_KANAL_ID = '1538063609559785553';
const VARSAYILAN_LOG_KANAL_ID = '1571560034662617098'; // Gelen şikayetler log kanalı
const YONETIM_ROL_ID = '1538109913757384734';           // Yönetim Ekibi
const YETKILI_ROL_ID = '1541475180830916648';           // Yetkili Ekibi

const SIKAYET_KATEGORILERI = [
    {
        label: 'Sunucu İçi Şikayet',
        value: 'sunucu_ici',
        description: 'Kanal düzeni, sistemler, kurallar veya genel işleyiş şikayeti.',
        emojiKey: 'ui.rules'
    },
    {
        label: 'Yetkili Şikayet',
        value: 'yetkili_sikayet',
        description: 'Haksız ceza, yetkiyi kötüye kullanma veya yetkili davranışı.',
        emojiKey: 'security.shield'
    },
    {
        label: 'Üye Şikayet',
        value: 'uye_sikayet',
        description: 'Taciz, küfür, reklam, DM rahatsızlığı veya kural ihlali.',
        emojiKey: 'ui.user'
    }
];

function yetkiliMi(member, guild) {
    if (!member) return false;
    if (member.id === guild?.ownerId) return true;
    if (member.id === '1210571711255412787' || member.id === '967070249876848650') return true;
    if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
    if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return true;
    if (member.roles?.cache?.has(YONETIM_ROL_ID)) return true;
    if (member.roles?.cache?.has(YETKILI_ROL_ID)) return true;
    return false;
}

function olusturSikayetPaneli(guildId = null) {
    const markaMotoru = require('./markaMotoru.js');
    const marka = markaMotoru.getMarkaSync(guildId);
    const botAdi = (marka.botAdi || 'YUKİORA').toUpperCase();
    const footerText = marka.footerMetni || 'Yukiora Üst Yönetim Muhafızı';
    const embedColor = marka.anaRenk || COLORS.ERROR;

    const embed = new EmbedBuilder()
        .setColor(embedColor)
        .setTitle(`${getEmoji('security.shield')} ${botAdi} Şikayet & Bildirim Merkezi`)
        .setDescription([
            `Sunucumuzda huzuru, adaleti ve saygıyı korumak adına karşılaştığınız tüm ihlalleri doğrudan yönetimimize bildirebilirsiniz.\n`,
            `${getEmoji('support.report')} **Şikayet Kategorileri**`,
            `> ${getEmoji('ui.rules')} **Sunucu İçi Şikayet:** Kanallar, ses odaları, bot sistemleri veya işleyiş.`,
            `> ${getEmoji('security.shield')} **Yetkili Şikayet:** Haksız ceza, yetki suistimali veya yetkili tutumu.`,
            `> ${getEmoji('ui.user')} **Üye Şikayet:** Taciz, küfür, DM reklamı veya topluluk kuralları ihlali.\n`,
            `${getEmoji('security.lock')} **Gizlilik & İnceleme Esasları**`,
            `> İlettiğiniz tüm şikayetler **tamamen gizli** olarak doğrudan Üst Yönetim kanalına iletilir.`,
            `> Şikayet edilen kişi kimliğinizi göremez; gizliliğiniz %100 güvence altındadır.`,
            `> Hızlı inceleme için ekran görüntüsü veya mesaj bağlantısı eklemeniz önerilir.\n`,
            `*Aşağıdaki menüden şikayet türünü seçerek veya hızlı butona tıklayarak formu doldurabilirsiniz.*`
        ].join('\n'))
        .setFooter({ text: footerText, iconURL: marka.logoURL || undefined })
        .setTimestamp();

    const menu = new StringSelectMenuBuilder()
        .setCustomId('sikayet_kategori_sec')
        .setPlaceholder('Şikayet kategorisini seçiniz...')
        .addOptions(SIKAYET_KATEGORILERI.map(k => {
            const opt = {
                label: k.label,
                value: k.value,
                description: k.description
            };
            const optEmj = getBtnEmoji(k.emojiKey);
            if (optEmj) opt.emoji = optEmj;
            return opt;
        }));

    const butonRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('sikayet_btn:sunucu_ici')
            .setLabel('Sunucu Şikayeti')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(btnEmoji(EMOJILER.kalkan || EMOJILER.guvenlik)),
        new ButtonBuilder()
            .setCustomId('sikayet_btn:yetkili_sikayet')
            .setLabel('Yetkili Şikayet')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret)),
        new ButtonBuilder()
            .setCustomId('sikayet_btn:uye_sikayet')
            .setLabel('Üye Şikayet')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(btnEmoji(EMOJILER.yargi || EMOJILER.uyari))
    );

    return {
        embeds: [embed],
        components: [
            new ActionRowBuilder().addComponents(menu),
            butonRow
        ]
    };
}

function sikayetEmbediOlustur(sikayet) {
    let renk = '#e74c3c'; // Varsayılan kırmızı (Beklemede)
    let durumMetni = `${EMOJILER.kum_saati || ''} **İnceleme Bekleniyor**`;

    if (sikayet.durum === 'cozuldu') {
        renk = '#2ecc71';
        durumMetni = `${EMOJILER.onay || ''} **Çözüldü & İşlem Yapıldı**${sikayet.yanit_notu ? ` *(Not: ${sikayet.yanit_notu})*` : ''}`;
    } else if (sikayet.durum === 'reddedildi') {
        renk = '#95a5a6';
        durumMetni = `${EMOJILER.ret || ''} **Reddedildi / Geçersiz**${sikayet.yanit_notu ? ` *(Sebep: ${sikayet.yanit_notu})*` : ''}`;
    } else if (sikayet.durum === 'inceleniyor') {
        renk = '#f39c12';
        durumMetni = `${EMOJILER.AnimatedBlueFire || EMOJILER.parilti || ''} **Yönetim Tarafından İnceleniyor**`;
    }

    const kategoriObj = SIKAYET_KATEGORILERI.find(k => k.value === sikayet.kategori) || { label: sikayet.kategori };

    const embed = new EmbedBuilder()
        .setColor(renk)
        .setAuthor({
            name: `${sikayet.kullanici_adi} • Yeni Şikayet Bildirimi`,
            iconURL: sikayet.avatarURL || undefined
        })
        .setTitle(`${EMOJILER.uyari || ''} #${sikayet.id} — ${sikayet.baslik}`)
        .setDescription([
            `**Kategori:** \`${kategoriObj.label}\``,
            `**Şikayet Eden:** <@${sikayet.user_id}> (\`${sikayet.kullanici_adi}\` | \`${sikayet.user_id}\`)`,
            sikayet.hedef_kisi ? `**Şikayet Edilen Kişi / Yetkili:** \`${sikayet.hedef_kisi}\`` : null,
            '',
            `**Şikayet Açıklaması:**`,
            `> ${(sikayet.icerik || '').split('\n').join('\n> ')}`,
            '',
            sikayet.kanit_url ? `**Kanıt / Bağlantı:**\n${sikayet.kanit_url}` : null,
            '━━━━━━━━━━━━━━━━━━━━━━━━━━',
            `**Mevcut Durum:** ${durumMetni}`,
            sikayet.inceleyen_id ? `**İnceleyen Yetkili:** <@${sikayet.inceleyen_id}>` : null
        ].filter(Boolean).join('\n'))
        .setFooter({ text: 'Yukiora Üst Yönetim Güvenlik Denetimi' })
        .setTimestamp(sikayet.olusturma_tarihi ? new Date(sikayet.olusturma_tarihi) : new Date());

    return embed;
}

function sikayetBilesenleriOlustur(sikayet) {
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sikayet_yonetim_coz:${sikayet.id}`)
            .setLabel('Çözüldü / İşlem Yap')
            .setStyle(ButtonStyle.Success)
            .setEmoji(btnEmoji(EMOJILER.onay || EMOJILER.yesil_onay)),
        new ButtonBuilder()
            .setCustomId(`sikayet_yonetim_incele:${sikayet.id}`)
            .setLabel('İncelemeye Al')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(btnEmoji(EMOJILER.parilti)),
        new ButtonBuilder()
            .setCustomId(`sikayet_yonetim_red:${sikayet.id}`)
            .setLabel('Reddet / Kapat')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret))
    );

    return [row];
}

async function sikayetLogKanaliGetir(guild) {
    if (!guild) return null;
    const ayarlar = await db.veriyiGetir(guild.id).catch(() => null);
    const hedefId = ayarlar?.sikayet_log_kanal || VARSAYILAN_LOG_KANAL_ID;

    let kanal = guild.channels.cache.get(hedefId) || await guild.channels.fetch(hedefId).catch(() => null);
    if (kanal && kanal.isTextBased()) return kanal;

    return guild.channels.cache.find(c =>
        c.isTextBased() && (c.name.includes('sikayet-log') || c.name.includes('yonetim-log') || c.name.includes('gelen-sikayet') || c.name.includes('sikayet'))
    ) || null;
}

async function sikayetModaliniAc(interaction, kategori) {
    const modal = new ModalBuilder()
        .setCustomId(`sikayet_modal:${kategori}`)
        .setTitle('Yukiora Şikayet Formu');

    const baslikInput = new TextInputBuilder()
        .setCustomId('sikayet_baslik')
        .setLabel('Şikayet Konusu / Başlık')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Örn: Sohbette haksız susturma / DM reklamı')
        .setMinLength(5)
        .setMaxLength(80)
        .setRequired(true);

    const hedefInput = new TextInputBuilder()
        .setCustomId('sikayet_hedef')
        .setLabel(kategori === 'sunucu_ici' ? 'İlgili Kanal / Bölüm (Opsiyonel)' : 'Şikayet Edilen Kişi / Yetkili (ID veya Tag)')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Örn: @Kullanıcı veya 123456789012345678')
        .setMaxLength(80)
        .setRequired(kategori !== 'sunucu_ici');

    const icerikInput = new TextInputBuilder()
        .setCustomId('sikayet_icerik')
        .setLabel('Olayın Detaylı Açıklaması')
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('Olay ne zaman ve nasıl gerçekleşti? Lütfen ayrıntılı anlatınız.')
        .setMinLength(10)
        .setMaxLength(1000)
        .setRequired(true);

    const kanitInput = new TextInputBuilder()
        .setCustomId('sikayet_kanit')
        .setLabel('Ekran Görüntüsü / Kanıt URL (Opsiyonel)')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Örn: https://cdn.discordapp.com/... veya https://prnt.sc/...')
        .setMaxLength(255)
        .setRequired(false);

    modal.addComponents(
        new ActionRowBuilder().addComponents(baslikInput),
        new ActionRowBuilder().addComponents(hedefInput),
        new ActionRowBuilder().addComponents(icerikInput),
        new ActionRowBuilder().addComponents(kanitInput)
    );

    if (interaction.deferred || interaction.replied) {
        return await interaction.editReply({
            content: `${EMOJILER.ret || '❌'} Form zaman aşımına uğradı veya oturum kapandı. Lütfen butona tekrar tıklayınız.`
        }).catch(() => {});
    }

    try {
        await interaction.showModal(modal);
    } catch (err) {
        console.error('[HATA - sikayet modal açma]', err);
        if (interaction.isRepliable()) {
            if (interaction.deferred) {
                await interaction.editReply({ content: `${EMOJILER.ret || '❌'} Form açılırken bir hata oluştu: ${err.message}` }).catch(() => {});
            } else if (!interaction.replied) {
                await interaction.reply({ content: `${EMOJILER.ret || '❌'} Form açılırken bir hata oluştu: ${err.message}`, flags: 64 }).catch(() => {});
            }
        }
    }
}

async function etkilesimiIsle(interaction) {
    const customId = interaction.customId;
    const guild = interaction.guild;
    const user = interaction.user;

    if (!guild) {
        if (interaction.isRepliable()) {
            return interaction.reply({ content: `${EMOJILER.ret} Bu işlem sunucu içerisinde kullanılmalıdır.`, flags: 64 }).catch(() => {});
        }
        return;
    }

    // 1. KATEGORİ SEÇİMİ VEYA BUTON TIKLAMASI -> MODAL AÇ
    if (customId === 'sikayet_kategori_sec') {
        const secilenKategori = interaction.values[0] || 'sunucu_ici';
        return await sikayetModaliniAc(interaction, secilenKategori);
    }

    if (customId.startsWith('sikayet_btn:')) {
        const kategori = customId.split(':')[1] || 'sunucu_ici';
        return await sikayetModaliniAc(interaction, kategori);
    }

    // 2. MODAL GÖNDERİMİ (ŞİKAYETİ KAYDET VE YÖNETİM LOGUNA GÖNDER)
    if (interaction.isModalSubmit() && customId.startsWith('sikayet_modal:')) {
        const kategori = customId.split(':')[1] || 'sunucu_ici';
        const baslik = interaction.fields.getTextInputValue('sikayet_baslik').trim().slice(0, 100);
        const hedefKisi = interaction.fields.getTextInputValue('sikayet_hedef')?.trim().slice(0, 100) || null;
        const icerik = interaction.fields.getTextInputValue('sikayet_icerik').trim().slice(0, 1500);
        const kanitUrl = interaction.fields.getTextInputValue('sikayet_kanit')?.trim().slice(0, 255) || null;

        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferReply({ flags: 64 }).catch(() => {});
        }

        try {
            const [res] = await db.pool.execute(
                `INSERT INTO sikayetler 
                (guild_id, user_id, kullanici_adi, kategori, hedef_kisi, baslik, icerik, kanit_url, durum) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'beklemede')`,
                [
                    guild.id,
                    user.id,
                    user.tag || user.username,
                    kategori,
                    hedefKisi,
                    baslik,
                    icerik,
                    kanitUrl
                ]
            );

            const sikayetId = res.insertId;
            const logKanali = await sikayetLogKanaliGetir(guild);

            if (logKanali) {
                const sikayetVerisi = {
                    id: sikayetId,
                    guild_id: guild.id,
                    user_id: user.id,
                    kullanici_adi: user.tag || user.username,
                    avatarURL: user.displayAvatarURL(),
                    kategori,
                    hedef_kisi: hedefKisi,
                    baslik,
                    icerik,
                    kanit_url: kanitUrl,
                    durum: 'beklemede',
                    olusturma_tarihi: new Date()
                };

                const embed = sikayetEmbediOlustur(sikayetVerisi);
                const components = sikayetBilesenleriOlustur(sikayetVerisi);

                const logMesaji = await logKanali.send({
                    content: `${EMOJILER.siren || '🚨'} **Yeni Şikayet Bildirimi!** <@&${YONETIM_ROL_ID}>`,
                    embeds: [embed],
                    components
                });

                await db.pool.execute(
                    'UPDATE sikayetler SET mesaj_id = ? WHERE id = ?',
                    [logMesaji.id, sikayetId]
                );

                return await interaction.editReply({
                    content: `${EMOJILER.onay} **Şikayetiniz Gizlilikle İletildi!**\n\nBildiriminiz Üst Yönetim ekibimize doğrudan aktarıldı (Kayıt No: \`#${sikayetId}\`).\nDurum güncellendiğinde veya işlem tamamlandığında tarafınıza bilgi iletilecektir.`
                }).catch(() => {});
            }

            return await interaction.editReply({
                content: `${EMOJILER.onay} Şikayetiniz veritabanına kaydedildi (No: \`#${sikayetId}\`). Yönetim ekibimiz en kısa sürede inceleyecektir.`
            }).catch(() => {});
        } catch (err) {
            console.error('[HATA - sikayetModalSubmit]', err);
            return await interaction.editReply({
                content: `${EMOJILER.ret} Şikayetiniz iletilirken bir hata oluştu: ${err.message}`
            }).catch(() => {});
        }
    }

    // 3. YÖNETİM İŞLEMLERİ: ÇÖZÜLDÜ MODALI (NOTLU)
    if (customId.startsWith('sikayet_yonetim_coz:')) {
        if (!yetkiliMi(interaction.member, guild)) {
            if (interaction.isRepliable()) {
                return interaction.reply({
                    content: `${EMOJILER.ret} Bu işlem yalnızca sunucu yönetim ekibi tarafından kullanılabilir!`,
                    flags: 64
                }).catch(() => {});
            }
            return;
        }

        const sikayetId = customId.split(':')[1];
        const modal = new ModalBuilder()
            .setCustomId(`sikayet_coz_modal:${sikayetId}`)
            .setTitle('Şikayeti Çöz / İşlem Notu');

        const notInput = new TextInputBuilder()
            .setCustomId('cozum_notu')
            .setLabel('Uygulanan İşlem / Açıklama')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Örn: Şikayet edilen üyeye 24 saat timeout uygulandı / Sorun giderildi.')
            .setMinLength(5)
            .setMaxLength(300)
            .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(notInput));
        if (interaction.deferred || interaction.replied) {
            return await interaction.editReply({
                content: `${EMOJILER.ret || '❌'} Form zaman aşımına uğradı veya oturum kapandı. Lütfen butona tekrar tıklayınız.`
            }).catch(() => {});
        }
        try {
            await interaction.showModal(modal);
        } catch (err) {
            console.error('[HATA - sikayet coz modal açma]', err);
            if (interaction.isRepliable()) {
                if (interaction.deferred) {
                    await interaction.editReply({ content: `${EMOJILER.ret || '❌'} Form açılırken bir hata oluştu: ${err.message}` }).catch(() => {});
                } else if (!interaction.replied) {
                    await interaction.reply({ content: `${EMOJILER.ret || '❌'} Form açılırken bir hata oluştu: ${err.message}`, flags: 64 }).catch(() => {});
                }
            }
        }
    }

    // 4. YÖNETİM İŞLEMLERİ: REDDETME MODALI
    if (customId.startsWith('sikayet_yonetim_red:')) {
        if (!yetkiliMi(interaction.member, guild)) {
            if (interaction.isRepliable()) {
                return interaction.reply({
                    content: `${EMOJILER.ret} Bu işlem yalnızca sunucu yönetim ekibi tarafından kullanılabilir!`,
                    flags: 64
                }).catch(() => {});
            }
            return;
        }

        const sikayetId = customId.split(':')[1];
        const modal = new ModalBuilder()
            .setCustomId(`sikayet_red_modal:${sikayetId}`)
            .setTitle('Şikayet Reddetme Gerekçesi');

        const sebepInput = new TextInputBuilder()
            .setCustomId('red_sebebi')
            .setLabel('Reddetme / Kapatma Gerekçesi')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Örn: Yetersiz kanıt / Kural ihlali tespit edilmedi')
            .setMinLength(5)
            .setMaxLength(300)
            .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(sebepInput));
        if (interaction.deferred || interaction.replied) {
            return await interaction.editReply({
                content: `${EMOJILER.ret || '❌'} Form zaman aşımına uğradı veya oturum kapandı. Lütfen butona tekrar tıklayınız.`
            }).catch(() => {});
        }
        try {
            await interaction.showModal(modal);
        } catch (err) {
            console.error('[HATA - sikayet red modal açma]', err);
            if (interaction.isRepliable()) {
                if (interaction.deferred) {
                    await interaction.editReply({ content: `${EMOJILER.ret || '❌'} Form açılırken bir hata oluştu: ${err.message}` }).catch(() => {});
                } else if (!interaction.replied) {
                    await interaction.reply({ content: `${EMOJILER.ret || '❌'} Form açılırken bir hata oluştu: ${err.message}`, flags: 64 }).catch(() => {});
                }
            }
        }
    }

    // 5. YÖNETİM İŞLEMLERİ: İNCELEMEYE AL
    if (customId.startsWith('sikayet_yonetim_incele:')) {
        if (!yetkiliMi(interaction.member, guild)) {
            if (interaction.isRepliable()) {
                return interaction.reply({
                    content: `${EMOJILER.ret} Bu işlem yalnızca sunucu yönetim ekibi tarafından kullanılabilir!`,
                    flags: 64
                }).catch(() => {});
            }
            return;
        }

        const sikayetId = customId.split(':')[1];
        await db.pool.execute(
            'UPDATE sikayetler SET durum = "inceleniyor", inceleyen_id = ? WHERE id = ?',
            [user.id, sikayetId]
        );

        const [rows] = await db.pool.execute('SELECT * FROM sikayetler WHERE id = ? LIMIT 1', [sikayetId]);
        const sikayet = rows[0];
        const hedefUser = await guild.client.users.fetch(sikayet.user_id).catch(() => null);
        sikayet.avatarURL = hedefUser?.displayAvatarURL?.() || undefined;

        const guncelEmbed = sikayetEmbediOlustur(sikayet);
        const guncelBilesenler = sikayetBilesenleriOlustur(sikayet);

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({
                embeds: [guncelEmbed],
                components: guncelBilesenler
            }).catch(() => {});
        } else {
            await interaction.update({
                embeds: [guncelEmbed],
                components: guncelBilesenler
            }).catch(() => {});
        }

        if (hedefUser) {
            hedefUser.send({
                content: `${EMOJILER.parilti} **Yukiora Şikayet Güncellemesi:**\n\n` +
                    `İlettiğiniz **#${sikayetId} — ${sikayet.baslik}** numaralı şikayetiniz üst yönetim ekibimiz tarafından **İncelemeye Alındı**.\nGerekli kontroller titizlikle sürdürülmektedir.`
            }).catch(() => {});
        }
        return;
    }

    // 6. ÇÖZÜM MODAL GÖNDERİMİ
    if (interaction.isModalSubmit() && customId.startsWith('sikayet_coz_modal:')) {
        const sikayetId = customId.split(':')[1];
        const notu = interaction.fields.getTextInputValue('cozum_notu').trim();

        await db.pool.execute(
            'UPDATE sikayetler SET durum = "cozuldu", inceleyen_id = ?, yanit_notu = ? WHERE id = ?',
            [user.id, notu, sikayetId]
        );

        const [rows] = await db.pool.execute('SELECT * FROM sikayetler WHERE id = ? LIMIT 1', [sikayetId]);
        const sikayet = rows[0];
        const hedefUser = await guild.client.users.fetch(sikayet.user_id).catch(() => null);
        sikayet.avatarURL = hedefUser?.displayAvatarURL?.() || undefined;

        const guncelEmbed = sikayetEmbediOlustur(sikayet);

        const logKanali = await sikayetLogKanaliGetir(guild);
        if (logKanali && sikayet.mesaj_id) {
            const hedefMesaj = await logKanali.messages.fetch(sikayet.mesaj_id).catch(() => null);
            if (hedefMesaj) {
                await hedefMesaj.edit({
                    embeds: [guncelEmbed],
                    components: [] // Tamamlandığında butonları kaldır
                }).catch(() => {});
            }
        }

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ content: `${EMOJILER.onay} #${sikayetId} numaralı şikayet çözüldü olarak işaretlendi.` }).catch(() => {});
        } else {
            await interaction.reply({ content: `${EMOJILER.onay} #${sikayetId} numaralı şikayet çözüldü olarak işaretlendi.`, flags: 64 }).catch(() => {});
        }

        if (hedefUser) {
            hedefUser.send({
                content: `${EMOJILER.onay} **Yukiora Şikayet Bildirimi Sonucu:**\n\n` +
                    `İlettiğiniz **#${sikayetId} — ${sikayet.baslik}** numaralı şikayetiniz incelendi ve **ÇÖZÜLDÜ / GEREKLİ İŞLEM YAPILDI**.\n` +
                    `> **Yönetim Notu:** ${notu}\n\nTopluluğumuzun huzuruna katkı sağladığınız için teşekkür ederiz.`
            }).catch(() => {});
        }
    }

    // 7. RED MODAL GÖNDERİMİ
    if (interaction.isModalSubmit() && customId.startsWith('sikayet_red_modal:')) {
        const sikayetId = customId.split(':')[1];
        const sebep = interaction.fields.getTextInputValue('red_sebebi').trim();

        await db.pool.execute(
            'UPDATE sikayetler SET durum = "reddedildi", inceleyen_id = ?, yanit_notu = ? WHERE id = ?',
            [user.id, sebep, sikayetId]
        );

        const [rows] = await db.pool.execute('SELECT * FROM sikayetler WHERE id = ? LIMIT 1', [sikayetId]);
        const sikayet = rows[0];
        const hedefUser = await guild.client.users.fetch(sikayet.user_id).catch(() => null);
        sikayet.avatarURL = hedefUser?.displayAvatarURL?.() || undefined;

        const guncelEmbed = sikayetEmbediOlustur(sikayet);

        const logKanali = await sikayetLogKanaliGetir(guild);
        if (logKanali && sikayet.mesaj_id) {
            const hedefMesaj = await logKanali.messages.fetch(sikayet.mesaj_id).catch(() => null);
            if (hedefMesaj) {
                await hedefMesaj.edit({
                    embeds: [guncelEmbed],
                    components: []
                }).catch(() => {});
            }
        }

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ content: `${EMOJILER.onay} #${sikayetId} numaralı şikayet kapatıldı/reddedildi.` }).catch(() => {});
        } else {
            await interaction.reply({ content: `${EMOJILER.onay} #${sikayetId} numaralı şikayet kapatıldı/reddedildi.`, flags: 64 }).catch(() => {});
        }

        if (hedefUser) {
            hedefUser.send({
                content: `${EMOJILER.ret} **Yukiora Şikayet Bildirimi Sonucu:**\n\n` +
                    `İlettiğiniz **#${sikayetId} — ${sikayet.baslik}** numaralı şikayetiniz yönetim tarafından incelenmiş olup aşağıdaki gerekçeyle kapatılmıştır:\n` +
                    `> **Gerekçe:** ${sebep}`
            }).catch(() => {});
        }
    }
}

/**
 * Şikayet durumunu günceller (Panelden veya API'den), embed'i günceller ve kullanıcıya DM gönderir.
 */
async function sikayetDurumGuncelle(guild, sikayetId, status, note = null, staffName = 'Yönetim') {
    const [rows] = await db.pool.execute('SELECT * FROM sikayetler WHERE id = ? LIMIT 1', [sikayetId]);
    if (!rows || rows.length === 0) {
        return { success: false, error: 'Şikayet bulunamadı.' };
    }

    const sikayet = rows[0];

    await db.pool.execute(
        'UPDATE sikayetler SET durum = ?, inceleyen_id = ?, yanit_notu = ? WHERE id = ?',
        [status, staffName, note || null, sikayetId]
    );

    sikayet.durum = status;
    sikayet.inceleyen_id = staffName;
    sikayet.yanit_notu = note || null;

    if (guild) {
        const hedefUser = await guild.client?.users?.fetch(sikayet.user_id).catch(() => null);
        if (hedefUser) {
            sikayet.avatarURL = hedefUser.displayAvatarURL?.() || undefined;

            let dmIcerik = '';
            if (status === 'cozuldu') {
                dmIcerik = `${EMOJILER.onay} **Yukiora Şikayet Bildirimi Sonucu:**\n\n` +
                    `İlettiğiniz **#${sikayetId} — ${sikayet.baslik}** numaralı şikayetiniz incelendi ve **ÇÖZÜLDÜ / GEREKLİ İŞLEM YAPILDI**.\n` +
                    (note ? `> **Yönetim Notu:** ${note}\n\n` : '\n') +
                    `Topluluğumuzun huzuruna katkı sağladığınız için teşekkür ederiz.`;
            } else if (status === 'reddedildi') {
                dmIcerik = `${EMOJILER.ret} **Yukiora Şikayet Bildirimi Sonucu:**\n\n` +
                    `İlettiğiniz **#${sikayetId} — ${sikayet.baslik}** numaralı şikayetiniz yönetim tarafından incelenmiş olup aşağıdaki gerekçeyle kapatılmıştır:\n` +
                    (note ? `> **Gerekçe:** ${note}\n\n` : '\n') +
                    `Yukiora ailesine gösterdiğiniz hassasiyet için teşekkür ederiz.`;
            } else if (status === 'inceleniyor') {
                dmIcerik = `${EMOJILER.parilti} **Yukiora Şikayet Güncellemesi:**\n\n` +
                    `İlettiğiniz **#${sikayetId} — ${sikayet.baslik}** numaralı şikayetiniz üst yönetim ekibimiz tarafından **İncelemeye Alındı**.\nGerekli kontroller titizlikle sürdürülmektedir.`;
            }

            if (dmIcerik) {
                hedefUser.send({ content: dmIcerik }).catch(() => {});
            }
        }

        const guncelEmbed = sikayetEmbediOlustur(sikayet);
        const logKanali = await sikayetLogKanaliGetir(guild);
        if (logKanali && sikayet.mesaj_id) {
            const hedefMesaj = await logKanali.messages.fetch(sikayet.mesaj_id).catch(() => null);
            if (hedefMesaj) {
                const bilesenler = (status === 'cozuldu' || status === 'reddedildi') ? [] : sikayetBilesenleriOlustur(sikayet);
                await hedefMesaj.edit({
                    embeds: [guncelEmbed],
                    components: bilesenler
                }).catch(() => {});
            }
        }
    }

    return { success: true, sikayet };
}

module.exports = {
    SIKAYET_KATEGORILERI,
    VARSAYILAN_SIKAYET_KANAL_ID,
    VARSAYILAN_LOG_KANAL_ID,
    olusturSikayetPaneli,
    sikayetEmbediOlustur,
    sikayetBilesenleriOlustur,
    sikayetLogKanaliGetir,
    sikayetDurumGuncelle,
    etkilesimiIsle,
    sikayetModaliniAc
};
