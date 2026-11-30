'use strict';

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
const { COLORS, getEmoji, getBtnEmoji, renderProgressBar } = require('./tasarim/designSystem.js');

const VARSAYILAN_ONERI_KANAL_ID = '1538063609559785553'; // 〃🍃ㆍönerini・paylaş˙⋆✮
const VARSAYILAN_LOG_KANAL_ID = '1538063484447625268';   // ╰✦・꒰🎏・gelenヽöneriler
const YONETIM_ROL_ID = '1538109913757384734';           // Yönetim Ekibi
const YETKILI_ROL_ID = '1541475180830916648';           // Yetkili Ekibi

const KATEGORILER = [
    {
        label: 'Genel & Sunucu Düzeni',
        value: 'Genel & Sunucu Düzeni',
        description: 'Yukiora topluluk kuralları, roller ve sunucu işleyişi.'
    },
    {
        label: 'Sohbet & Metin Kanalları',
        value: 'Sohbet & Metin Kanalları',
        description: 'Chat alanları, yeni kanallar ve yazılı sohbet düzenlemeleri.'
    },
    {
        label: 'Ses Kanalları & Odalar',
        value: 'Ses Kanalları & Odalar',
        description: 'Ses odaları, müzik ve özel oda sistemi önerileri.'
    },
    {
        label: 'Oyunlar, Ekonomi & Kumarhane',
        value: 'Oyunlar, Ekonomi & Kumarhane',
        description: 'Borsa, soygun, maden, balık, kumarhane ve market önerileri.'
    },
    {
        label: 'Bot & Sistem Geliştirme',
        value: 'Bot & Sistem Geliştirme',
        description: 'Yukiora Bot özellikleri, yeni komutlar ve teknik öneriler.'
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

function olusturOneriPaneli(guildId = null) {
    const markaMotoru = require('./markaMotoru.js');
    const marka = markaMotoru.getMarkaSync(guildId);
    const botAdi = (marka.botAdi || 'Yukiora');
    const footerText = marka.footerMetni || 'Yukiora Tech';
    const embedColor = marka.anaRenk || COLORS.INFO;

    const embed = new EmbedBuilder()
        .setColor(embedColor)
        .setTitle(`${getEmoji('support.suggestion')} ${botAdi} Öneri & İstek Merkezi`)
        .setDescription([
            `${botAdi} topluluğunu daha keyifli, adil ve düzenli hale getirmek için fikirleriniz değerlidir.\n`,
            `${getEmoji('ui.rules')} **Öneri & İstek Esasları**`,
            `> ${getEmoji('ui.edit')} **Açık Dil:** Önerinizi kısa bir başlık ve net bir açıklamayla iletin.`,
            `> ${getEmoji('ui.info')} **Uygulanabilirlik:** Sunucu düzenine ve konseptine uygun fikirler sunun.`,
            `> ${getEmoji('ui.sparkles')} **Yapıcılık:** Eleştiri ve önerilerde saygı çerçevesini koruyun.`,
            `> ${getEmoji('moderation.warn')} **Spam Yasağı:** Troll veya mükerrer öneriler gönderilmemelidir.\n`,
            `${getEmoji('support.upvote')} **Değerlendirme Süreci**`,
            `Öneriniz iletildikten sonra log kanalında topluluk oylamasına açılır ve yönetim ekibi tarafından incelenir.`,
            `*Aşağıdaki menüden kategori seçerek veya butonu kullanarak öneri formunu açabilirsiniz.*`
        ].join('\n'))
        .setFooter({ text: footerText, iconURL: marka.logoURL || undefined })
        .setTimestamp();

    const menu = new StringSelectMenuBuilder()
        .setCustomId('oneri_kategori_sec')
        .setPlaceholder('Öneri kategorinizi seçiniz...')
        .addOptions(KATEGORILER.map(k => ({
            label: k.label,
            value: k.value,
            description: k.description
        })));

    const buton = new ButtonBuilder()
        .setCustomId('oneri_btn_gonder')
        .setLabel('Hızlı Öneri Gönder')
        .setStyle(ButtonStyle.Success);
    const sugBtnEmoji = getBtnEmoji('support.suggestion') || btnEmoji(EMOJILER.yesil_onay);
    if (sugBtnEmoji) buton.setEmoji(sugBtnEmoji);

    return {
        embeds: [embed],
        components: [
            new ActionRowBuilder().addComponents(menu),
            new ActionRowBuilder().addComponents(buton)
        ]
    };
}

function oneriEmbediOlustur(oneri) {
    let renk = COLORS.INFO;
    let durumMetni = `${getEmoji('status.loading')} **Değerlendirme Aşamasında**`;

    if (oneri.durum === 'kabul_edildi') {
        renk = COLORS.SUCCESS;
        durumMetni = `${getEmoji('status.success')} **Kabul Edildi & Onaylandı**`;
    } else if (oneri.durum === 'reddedildi') {
        renk = COLORS.ERROR;
        durumMetni = `${getEmoji('status.error')} **Reddedildi**${oneri.yanit_notu ? ` *(Sebep: ${oneri.yanit_notu})*` : ''}`;
    } else if (oneri.durum === 'inceleniyor') {
        renk = COLORS.WARNING;
        durumMetni = `${getEmoji('ui.refresh')} **Geliştirme Aşamasında / Planlandı**`;
    }

    const evet = oneri.evet_oylar || 0;
    const hayir = oneri.hayir_oylar || 0;
    const toplamOy = evet + hayir;
    const onayRatio = toplamOy > 0 ? evet / toplamOy : 0;
    const onayOran = Math.round(onayRatio * 100);
    const oyBar = toplamOy > 0 ? `\n${renderProgressBar(onayRatio, { segments: 8, theme: 'emerald' })} \`%${onayOran}\`` : '';

    const embed = new EmbedBuilder()
        .setColor(renk)
        .setAuthor({
            name: `${oneri.kullanici_adi} • Sunucu Önerisi`,
            iconURL: oneri.avatarURL || undefined
        })
        .setTitle(`${getEmoji('support.suggestion')} #${oneri.id} — ${oneri.baslik}`)
        .setDescription([
            `**Kategori:** \`${oneri.kategori || 'Genel'}\``,
            `**Gönderen:** <@${oneri.user_id}> (\`${oneri.kullanici_adi}\`)\n`,
            `**Öneri Açıklaması**`,
            `> ${(oneri.icerik || '').split('\n').join('\n> ')}\n`,
            `**Durum:** ${durumMetni}`,
            `**Topluluk Oyları:** ${getEmoji('support.upvote')} \`${evet}\` Katılıyorum • ${getEmoji('support.downvote')} \`${hayir}\` Katılmıyorum${oyBar}`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech • Öneri Sistemi' })
        .setTimestamp(oneri.olusturma_tarihi ? new Date(oneri.olusturma_tarihi) : new Date());

    return embed;
}

function oneriBilesenleriOlustur(oneri) {
    const upBtn = new ButtonBuilder()
        .setCustomId(`oneri_oy_evet:${oneri.id}`)
        .setLabel(`Katılıyorum (${oneri.evet_oylar || 0})`)
        .setStyle(ButtonStyle.Success);
    const upEmj = getBtnEmoji('support.upvote');
    if (upEmj) upBtn.setEmoji(upEmj);

    const downBtn = new ButtonBuilder()
        .setCustomId(`oneri_oy_hayir:${oneri.id}`)
        .setLabel(`Katılmıyorum (${oneri.hayir_oylar || 0})`)
        .setStyle(ButtonStyle.Danger);
    const downEmj = getBtnEmoji('support.downvote');
    if (downEmj) downBtn.setEmoji(downEmj);

    const oyRow = new ActionRowBuilder().addComponents(upBtn, downBtn);

    const acceptBtn = new ButtonBuilder()
        .setCustomId(`oneri_yonetim_kabul:${oneri.id}`)
        .setLabel('Kabul Et')
        .setStyle(ButtonStyle.Secondary);
    const accEmj = getBtnEmoji('ui.confirm');
    if (accEmj) acceptBtn.setEmoji(accEmj);

    const reviewBtn = new ButtonBuilder()
        .setCustomId(`oneri_yonetim_incele:${oneri.id}`)
        .setLabel('İncele / Planla')
        .setStyle(ButtonStyle.Secondary);
    const revEmj = getBtnEmoji('ui.refresh');
    if (revEmj) reviewBtn.setEmoji(revEmj);

    const rejectBtn = new ButtonBuilder()
        .setCustomId(`oneri_yonetim_red:${oneri.id}`)
        .setLabel('Reddet')
        .setStyle(ButtonStyle.Secondary);
    const rejEmj = getBtnEmoji('ui.cancel');
    if (rejEmj) rejectBtn.setEmoji(rejEmj);

    const yonetimRow = new ActionRowBuilder().addComponents(acceptBtn, reviewBtn, rejectBtn);

    return [oyRow, yonetimRow];
}

async function oneriLogKanaliGetir(guild) {
    if (!guild) return null;
    const ayarlar = await db.veriyiGetir(guild.id).catch(() => null);
    const hedefId = ayarlar?.oneri_log_kanal || VARSAYILAN_LOG_KANAL_ID;

    let kanal = guild.channels.cache.get(hedefId) || await guild.channels.fetch(hedefId).catch(() => null);
    if (kanal && kanal.isTextBased()) return kanal;

    return guild.channels.cache.find(c =>
        c.isTextBased() && (c.name.includes('gelen-oneri') || c.name.includes('gelenヽöneriler') || c.name.includes('oneri-log') || c.name.includes('öneri'))
    ) || null;
}

async function oneriKanaliGetir(guild) {
    if (!guild) return null;
    const ayarlar = await db.veriyiGetir(guild.id).catch(() => null);
    const hedefId = ayarlar?.oneri_kanal || VARSAYILAN_ONERI_KANAL_ID;

    let kanal = guild.channels.cache.get(hedefId) || await guild.channels.fetch(hedefId).catch(() => null);
    if (kanal && kanal.isTextBased()) return kanal;

    return guild.channels.cache.find(c =>
        c.isTextBased() && (c.name.includes('önerini・paylaş') || c.name.includes('oneri-paylas') || c.name.includes('oneri'))
    ) || null;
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

    // 1. KATEGORİ SEÇİMİ VEYA BUTON -> MODAL AÇ
    if (customId === 'oneri_kategori_sec' || customId === 'oneri_btn_gonder') {
        const secilenKategori = interaction.isStringSelectMenu()
            ? (interaction.values[0] || 'Genel & Sunucu Düzeni')
            : 'Genel & Sunucu Düzeni';

        const modal = new ModalBuilder()
            .setCustomId(`oneri_modal:${secilenKategori}`)
            .setTitle('Yukiora Öneri Formu');

        const baslikInput = new TextInputBuilder()
            .setCustomId('oneri_baslik')
            .setLabel('Öneri Başlığı (Kısa ve Net)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Örn: Sanat ve çizim odası açılması')
            .setMinLength(5)
            .setMaxLength(80)
            .setRequired(true);

        const icerikInput = new TextInputBuilder()
            .setCustomId('oneri_icerik')
            .setLabel('Detaylı Açıklamanız ve Faydaları')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Önerinizi detaylandırın: Sunucuya nasıl bir katkı sağlayacak?')
            .setMinLength(10)
            .setMaxLength(1000)
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(baslikInput),
            new ActionRowBuilder().addComponents(icerikInput)
        );

        return await interaction.showModal(modal).catch(err => {
            console.error('[HATA - oneri modal açma]', err);
        });
    }

    // 2. MODAL GÖNDERİMİ (ÖNERİYİ OLUŞTUR VE LOG KANALINA AT)
    if (interaction.isModalSubmit() && customId.startsWith('oneri_modal:')) {
        const kategori = customId.split(':')[1] || 'Genel';
        const baslik = interaction.fields.getTextInputValue('oneri_baslik').trim().slice(0, 100);
        const icerik = interaction.fields.getTextInputValue('oneri_icerik').trim().slice(0, 1500);

        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferReply({ flags: 64 }).catch(() => {});
        }

        try {
            const [res] = await db.pool.execute(
                `INSERT INTO oneriler 
                (guild_id, user_id, kullanici_adi, kategori, baslik, icerik, durum, evet_oylar, hayir_oylar, oy_kullanicilari) 
                VALUES (?, ?, ?, ?, ?, ?, 'beklemede', 0, 0, '{}')`,
                [
                    guild.id,
                    user.id,
                    user.tag || user.username,
                    kategori,
                    baslik,
                    icerik
                ]
            );

            const oneriId = res.insertId;
            const logKanali = await oneriLogKanaliGetir(guild);

            if (logKanali) {
                const oneriVerisi = {
                    id: oneriId,
                    guild_id: guild.id,
                    user_id: user.id,
                    kullanici_adi: user.tag || user.username,
                    avatarURL: user.displayAvatarURL(),
                    kategori,
                    baslik,
                    icerik,
                    durum: 'beklemede',
                    evet_oylar: 0,
                    hayir_oylar: 0,
                    olusturma_tarihi: new Date()
                };

                const embed = oneriEmbediOlustur(oneriVerisi);
                const components = oneriBilesenleriOlustur(oneriVerisi);

                const logMesaji = await logKanali.send({
                    embeds: [embed],
                    components
                });

                await db.pool.execute(
                    'UPDATE oneriler SET mesaj_id = ? WHERE id = ?',
                    [logMesaji.id, oneriId]
                );

                return await interaction.editReply({
                    content: `${EMOJILER.onay} **Öneriniz Başarıyla İletildi!**\n\nFikriniz sistemimize kaydedildi ve <#${logKanali.id}> kanalında topluluk oylamasına sunuldu (Öneri No: \`#${oneriId}\`).\nTopluluğumuza katkı sağladığınız için teşekkür ederiz!`
                }).catch(() => {});
            }

            return await interaction.editReply({
                content: `${EMOJILER.onay} Öneriniz veritabanına kaydedildi (No: \`#${oneriId}\`). Ancak öneri kanalı bulunamadığı için yönetim ekranına aktarıldı.`
            }).catch(() => {});
        } catch (err) {
            console.error('[HATA - oneriModalSubmit]', err);
            return await interaction.editReply({
                content: `${EMOJILER.ret} Öneriniz iletilirken bir hata oluştu: ${err.message}`
            }).catch(() => {});
        }
    }

    // 3. OYLAMA BUTONLARI (oneri_oy_evet / oneri_oy_hayir)
    if (customId.startsWith('oneri_oy_evet:') || customId.startsWith('oneri_oy_hayir:')) {
        const parts = customId.split(':');
        const oyTuru = parts[0].endsWith('evet') ? 'evet' : 'hayir';
        const oneriId = parts[1];

        const [rows] = await db.pool.execute(
            'SELECT * FROM oneriler WHERE id = ? AND guild_id = ? LIMIT 1',
            [oneriId, guild.id]
        );

        if (!rows || rows.length === 0) {
            if (interaction.isRepliable()) {
                return interaction.reply({ content: `${EMOJILER.ret} Bu öneri kaydı bulunamadı.`, flags: 64 }).catch(() => {});
            }
            return;
        }

        const oneri = rows[0];
        let oylar = {};
        try {
            oylar = typeof oneri.oy_kullanicilari === 'string'
                ? JSON.parse(oneri.oy_kullanicilari || '{}')
                : (oneri.oy_kullanicilari || {});
        } catch {
            oylar = {};
        }

        const eskiOy = oylar[user.id];
        if (eskiOy === oyTuru) {
            // Oyun geri çekilmesi
            delete oylar[user.id];
            if (oyTuru === 'evet') oneri.evet_oylar = Math.max(0, (oneri.evet_oylar || 0) - 1);
            else oneri.hayir_oylar = Math.max(0, (oneri.hayir_oylar || 0) - 1);
        } else {
            // Oyun değiştirilmesi veya ilk oy
            if (eskiOy === 'evet') oneri.evet_oylar = Math.max(0, (oneri.evet_oylar || 0) - 1);
            else if (eskiOy === 'hayir') oneri.hayir_oylar = Math.max(0, (oneri.hayir_oylar || 0) - 1);

            oylar[user.id] = oyTuru;
            if (oyTuru === 'evet') oneri.evet_oylar = (oneri.evet_oylar || 0) + 1;
            else oneri.hayir_oylar = (oneri.hayir_oylar || 0) + 1;
        }

        await db.pool.execute(
            'UPDATE oneriler SET evet_oylar = ?, hayir_oylar = ?, oy_kullanicilari = ? WHERE id = ?',
            [oneri.evet_oylar, oneri.hayir_oylar, JSON.stringify(oylar), oneriId]
        );

        const hedefUser = await guild.client.users.fetch(oneri.user_id).catch(() => null);
        oneri.avatarURL = hedefUser?.displayAvatarURL?.() || undefined;

        const guncelEmbed = oneriEmbediOlustur(oneri);
        const guncelBilesenler = oneriBilesenleriOlustur(oneri);

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({
                embeds: [guncelEmbed],
                components: guncelBilesenler
            }).catch(() => {});
        } else {
            await interaction.update({
                embeds: [guncelEmbed],
                components: guncelBilesenler
            }).catch(async () => {
                await interaction.editReply({
                    embeds: [guncelEmbed],
                    components: guncelBilesenler
                }).catch(() => {});
            });
        }
        return;
    }

    // 4. YÖNETİM İŞLEMLERİ (oneri_yonetim_kabul / oneri_yonetim_red / oneri_yonetim_incele)
    if (customId.startsWith('oneri_yonetim_')) {
        if (!yetkiliMi(interaction.member, guild)) {
            if (interaction.isRepliable()) {
                return interaction.reply({
                    content: `${EMOJILER.ret} Bu işlem yalnızca sunucu yönetim ekibi tarafından kullanılabilir!`,
                    flags: 64
                }).catch(() => {});
            }
            return;
        }

        const parts = customId.split(':');
        const eylem = parts[0];
        const oneriId = parts[1];

        // Reddetme işlemi için sebep modalı aç
        if (eylem === 'oneri_yonetim_red') {
            const modal = new ModalBuilder()
                .setCustomId(`oneri_red_modal:${oneriId}`)
                .setTitle('Öneri Reddetme Sebebi');

            const sebepInput = new TextInputBuilder()
                .setCustomId('red_sebebi')
                .setLabel('Reddetme Gerekçesi')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Örn: Teknik olarak uygulanamaz / Sunucu dengesini bozabilir')
                .setMinLength(5)
                .setMaxLength(300)
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(sebepInput));
            return await interaction.showModal(modal).catch(err => {
                console.error('[HATA - oneri red modal açma]', err);
            });
        }

        let yeniDurum = 'beklemede';
        if (eylem === 'oneri_yonetim_kabul') yeniDurum = 'kabul_edildi';
        if (eylem === 'oneri_yonetim_incele') yeniDurum = 'inceleniyor';

        await db.pool.execute(
            'UPDATE oneriler SET durum = ?, inceleyen_id = ? WHERE id = ?',
            [yeniDurum, user.id, oneriId]
        );

        const [rows] = await db.pool.execute('SELECT * FROM oneriler WHERE id = ? LIMIT 1', [oneriId]);
        const oneri = rows[0];
        const hedefUser = await guild.client.users.fetch(oneri.user_id).catch(() => null);
        oneri.avatarURL = hedefUser?.displayAvatarURL?.() || undefined;

        const guncelEmbed = oneriEmbediOlustur(oneri);
        const guncelBilesenler = oneriBilesenleriOlustur(oneri);

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({
                embeds: [guncelEmbed],
                components: guncelBilesenler
            }).catch(() => {});
        } else {
            await interaction.update({
                embeds: [guncelEmbed],
                components: guncelBilesenler
            }).catch(async () => {
                await interaction.editReply({
                    embeds: [guncelEmbed],
                    components: guncelBilesenler
                }).catch(() => {});
            });
        }

        // Kullanıcıya DM bilgilendirmesi
        if (hedefUser) {
            hedefUser.send({
                content: `${yeniDurum === 'kabul_edildi' ? EMOJILER.onay : EMOJILER.parilti} **Yukiora Öneri Güncellemesi:**\n\n` +
                    `Sunucumuza sunduğunuz **#${oneriId} — ${oneri.baslik}** başlıklı öneriniz yönetimimiz tarafından incelendi ve **${yeniDurum === 'kabul_edildi' ? 'KABUL EDİLDİ' : 'GELİŞTİRME/PLANLAMA AŞAMASINA ALINDI'}** olarak işaretlendi.\nFikirleriniz için teşekkür ederiz!`
            }).catch(() => {});
        }
        return;
    }

    // 5. RED MODAL GÖNDERİMİ
    if (interaction.isModalSubmit() && customId.startsWith('oneri_red_modal:')) {
        const oneriId = customId.split(':')[1];
        const sebep = interaction.fields.getTextInputValue('red_sebebi').trim();

        await db.pool.execute(
            'UPDATE oneriler SET durum = "reddedildi", inceleyen_id = ?, yanit_notu = ? WHERE id = ?',
            [user.id, sebep, oneriId]
        );

        const [rows] = await db.pool.execute('SELECT * FROM oneriler WHERE id = ? LIMIT 1', [oneriId]);
        const oneri = rows[0];
        const hedefUser = await guild.client.users.fetch(oneri.user_id).catch(() => null);
        oneri.avatarURL = hedefUser?.displayAvatarURL?.() || undefined;

        const guncelEmbed = oneriEmbediOlustur(oneri);
        const guncelBilesenler = oneriBilesenleriOlustur(oneri);

        // Mesajı güncelle
        const logKanali = await oneriLogKanaliGetir(guild);
        if (logKanali && oneri.mesaj_id) {
            const hedefMesaj = await logKanali.messages.fetch(oneri.mesaj_id).catch(() => null);
            if (hedefMesaj) {
                await hedefMesaj.edit({
                    embeds: [guncelEmbed],
                    components: guncelBilesenler
                }).catch(() => {});
            }
        }

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ content: `${EMOJILER.onay} #${oneriId} numaralı öneri gerekçesiyle birlikte reddedildi.` }).catch(() => {});
        } else {
            await interaction.reply({ content: `${EMOJILER.onay} #${oneriId} numaralı öneri gerekçesiyle birlikte reddedildi.`, flags: 64 }).catch(() => {});
        }

        if (hedefUser) {
            hedefUser.send({
                content: `${EMOJILER.ret} **Yukiora Öneri Güncellemesi:**\n\n` +
                    `Sunucumuza sunduğunuz **#${oneriId} — ${oneri.baslik}** başlıklı öneriniz incelendi ancak aşağıdaki gerekçe ile kabul edilemedi:\n` +
                    `> **Gerekçe:** ${sebep}\n\nTopluluğumuza katkı sağlama gayretiniz için teşekkür ederiz.`
            }).catch(() => {});
        }
    }
}

module.exports = {
    KATEGORILER,
    VARSAYILAN_ONERI_KANAL_ID,
    VARSAYILAN_LOG_KANAL_ID,
    olusturOneriPaneli,
    oneriEmbediOlustur,
    oneriBilesenleriOlustur,
    oneriLogKanaliGetir,
    oneriKanaliGetir,
    etkilesimiIsle
};
