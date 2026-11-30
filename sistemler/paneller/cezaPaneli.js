'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
    AttachmentBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionFlagsBits
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const WhitelistMotoru = require('../whitelistMotoru.js');

const BANNED_GIF_YOLU = path.resolve(__dirname, '../../assets/banned.gif');
const DMBANNED_GIF_YOLU = path.resolve(__dirname, '../../assets/dmbanned.gif');

/**
 * Yukiora Tech - Moderasyon & İnfaz Masası
 */

function cezaPaneliEmbedi(hedefMember, cezaSayisi) {
    const embed = new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`${EMOJILER.shield_secure || EMOJILER.guvenlik} Moderasyon & İnfaz Masası`)
        .setDescription(
            `Kullanıcı karşında. Uzun uzun komut ve süre yazmakla vakit kaybetme; susturma, uyarı veya yasaklama kararını tek tıkla ver.\n\n` +
            `> ${EMOJILER.hedef || EMOJILER.elmas} **Kullanıcı:** <@${hedefMember.id}> (\`${hedefMember.user?.tag || hedefMember.user?.username || hedefMember.id}\`)\n` +
            `> ${EMOJILER.pin} **ID:** \`${hedefMember.id}\`\n` +
            `> ${EMOJILER.kurallar} **Geçmiş Ceza:** \`${cezaSayisi} Kayıt Var\`\n` +
            `> ${EMOJILER.kum_saati || EMOJILER.elmas} **Giriş Tarihi:** <t:${Math.floor((hedefMember.joinedTimestamp || Date.now()) / 1000)}:R>\n\n` +
            `*Aşağıdaki butonlara tıklayarak kararı anında infaz edebilirsin.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const avatar = hedefMember.user?.displayAvatarURL?.();
    if (avatar) {
        embed.setThumbnail(avatar);
    }
    return embed;
}

async function genelCezaPaneliEmbedi(guild) {
    const [stats] = await db.pool.query(
        `SELECT 
            COUNT(*) as toplam,
            SUM(CASE WHEN ceza_turu = 'ban' THEN 1 ELSE 0 END) as ban_sayisi,
            SUM(CASE WHEN ceza_turu = 'kick' THEN 1 ELSE 0 END) as kick_sayisi,
            SUM(CASE WHEN ceza_turu = 'timeout' THEN 1 ELSE 0 END) as timeout_sayisi,
            SUM(CASE WHEN ceza_turu = 'uyari' THEN 1 ELSE 0 END) as uyari_sayisi
         FROM kullanici_sicil WHERE guild_id = ?`,
        [guild.id]
    ).catch(() => [[{ toplam: 0, ban_sayisi: 0, kick_sayisi: 0, timeout_sayisi: 0, uyari_sayisi: 0 }]]);

    const s = stats?.[0] || { toplam: 0, ban_sayisi: 0, kick_sayisi: 0, timeout_sayisi: 0, uyari_sayisi: 0 };

    return new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`${EMOJILER.yargi || EMOJILER.shield_secure || ''} Sunucu Moderasyon & Disiplin Masası`)
        .setDescription([
            'Sunucunuzun asayişini ve üye güvenliğini tek merkezden kontrol edin. Uygulanan cezaları, sicil arşivini ve koruma durumunu anlık takip edin.',
            '',
            `### ${EMOJILER.kalkan || ''} Sunucu Ceza & Sicil İstatistikleri`,
            `> ${EMOJILER.pin || ''} **Toplam İşlenen Ceza:** \`${s.toplam || 0}\` Kayıt`,
            `> ${EMOJILER.ret || ''} **Yasaklanan Üye (Ban):** \`${s.ban_sayisi || 0}\` Kişi`,
            `> ${EMOJILER.nokta_beyaz || ''} **Atılan Üye (Kick):** \`${s.kick_sayisi || 0}\` Kişi`,
            `> ${EMOJILER.saat || EMOJILER.pin || ''} **Susturulan Üye (Timeout):** \`${s.timeout_sayisi || 0}\` Kişi`,
            `> ${EMOJILER.uyari || ''} **Resmi Uyarı (Warn):** \`${s.uyari_sayisi || 0}\` Adet`,
            '',
            `### ${EMOJILER.chip_altin || ''} Hızlı İnfaz Masası Kullanımı`,
            'Belirli bir kullanıcı için işlem masasını açmak isterseniz: **`.cezapaneli @üye`**',
            '',
            `*Aşağıdaki menü ve butonları kullanarak son cezaları listeleyebilir veya kilit durumunu inceleyebilirsiniz.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();
}

function genelCezaPaneliBilesenleri() {
    const { StringSelectMenuBuilder } = require('discord.js');
    const selectMenu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ceza_genel_secim')
            .setPlaceholder('Moderasyon ve Disiplin Görünümü Seçin...')
            .addOptions([
                {
                    label: 'Son İşlenen Ceza Kayıtları',
                    value: 'son_sicil',
                    description: 'Sunucuda yakın zamanda uygulanan son cezalar.',
                    emoji: btnEmoji(EMOJILER.yargi)
                },
                {
                    label: 'Moderasyon Komut Kılavuzu',
                    value: 'rehber',
                    description: '.ban, .kick, .timeout, .uyari, .kilit komutları.',
                    emoji: btnEmoji(EMOJILER.pin)
                },
                {
                    label: 'Kanal Kilit Durumu ve Bilgisi',
                    value: 'kilit_bilgi',
                    description: 'Acil durumlarda sohbet kanalını kilitleme rehberi.',
                    emoji: btnEmoji(EMOJILER.kilit || EMOJILER.kalkan)
                }
            ])
    );

    const btnSicil = new ButtonBuilder()
        .setCustomId('ceza_genel_btn:sicil')
        .setLabel('Son Cezalar')
        .setStyle(ButtonStyle.Primary);
    const bSicil = btnEmoji(EMOJILER.yargi);
    if (bSicil) btnSicil.setEmoji(bSicil);

    const btnRehber = new ButtonBuilder()
        .setCustomId('ceza_genel_btn:rehber')
        .setLabel('Komut Kılavuzu')
        .setStyle(ButtonStyle.Secondary);
    const bRehber = btnEmoji(EMOJILER.pin);
    if (bRehber) btnRehber.setEmoji(bRehber);

    const btnKilit = new ButtonBuilder()
        .setCustomId('ceza_genel_btn:kilit_bilgi')
        .setLabel('Kanal Kilit (.kilit)')
        .setStyle(ButtonStyle.Secondary);
    const bKilit = btnEmoji(EMOJILER.kilit || EMOJILER.kalkan);
    if (bKilit) btnKilit.setEmoji(bKilit);

    const btnYenile = new ButtonBuilder()
        .setCustomId('ceza_genel_btn:yenile')
        .setLabel('Yenile')
        .setStyle(ButtonStyle.Success);
    const bYenile = btnEmoji(EMOJILER.cark);
    if (bYenile) btnYenile.setEmoji(bYenile);

    const buttonRow = new ActionRowBuilder().addComponents(btnSicil, btnRehber, btnKilit, btnYenile);

    return [selectMenu, buttonRow];
}

function cezaPaneliButonlari(hedefId) {
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ceza_btn_sustur5m_${hedefId}`)
            .setLabel('5 Dk Sustur')
            .setEmoji(btnEmoji(EMOJILER.shield_1))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ceza_btn_sustur1h_${hedefId}`)
            .setLabel('1 Saat Sustur')
            .setEmoji(btnEmoji(EMOJILER.shield_2))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`ceza_btn_sustur1d_${hedefId}`)
            .setLabel('1 Gün Sustur')
            .setEmoji(btnEmoji(EMOJILER.shield_3))
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId(`ceza_btn_sicil_${hedefId}`)
            .setLabel('Sicil Kayıtları')
            .setEmoji(btnEmoji(EMOJILER.rules))
            .setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ceza_btn_uyar_${hedefId}`)
            .setLabel('Uyarı Yaz')
            .setEmoji(btnEmoji(EMOJILER.exclamation_animated))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`ceza_btn_kick_${hedefId}`)
            .setLabel('Sunucudan At')
            .setEmoji(btnEmoji(EMOJILER.ret))
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId(`ceza_btn_ban_${hedefId}`)
            .setLabel('Kalıcı Banla')
            .setEmoji(btnEmoji(EMOJILER.Cross_Animated))
            .setStyle(ButtonStyle.Danger)
    );

    return [row1, row2];
}

module.exports = {
    cezaPaneliEmbedi,
    cezaPaneliButonlari,
    genelCezaPaneliEmbedi,
    genelCezaPaneliBilesenleri,

    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const guild = interaction.guild;
        const moderator = interaction.member;

        // Yetki kontrolü
        if (!moderator.permissions.has(PermissionFlagsBits.ModerateMembers) && !moderator.permissions.has(PermissionFlagsBits.Administrator) && !WhitelistMotoru.isDeveloper(moderator.id)) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Bu masayı kullanmak için moderatör veya yönetici olman gerekiyor kanka!`,
                flags: 64
            });
        }

        // GENEL CEZA / DİSİPLİN MASASI ETKİLEŞİMLERİ
        if (customId.startsWith('ceza_genel_') || customId === 'ceza_genel_secim') {
            let secim = null;
            if (interaction.isStringSelectMenu()) {
                secim = interaction.values[0];
            } else if (interaction.isButton()) {
                secim = customId.split(':')[1];
            }

            if (secim === 'son_sicil' || secim === 'sicil') {
                const [rows] = await db.pool.query(
                    'SELECT user_id, yetkili_id, ceza_turu, sebep, tarih FROM kullanici_sicil WHERE guild_id = ? ORDER BY tarih DESC LIMIT 8',
                    [guild.id]
                ).catch(() => [[]]);

                if (!rows || rows.length === 0) {
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Sunucuda henüz işlenmiş bir ceza kaydı bulunmuyor.`,
                        flags: 64
                    });
                }

                const metin = rows.map((r, i) => {
                    const zaman = Math.floor(new Date(r.tarih).getTime() / 1000);
                    return `> \`${i + 1}.\` <@${r.user_id}> -> \`${r.ceza_turu.toUpperCase()}\` (Yetkili: <@${r.yetkili_id}> • <t:${zaman}:R>)\n> *Sebep: ${r.sebep || 'Belirtilmedi'}*`;
                }).join('\n\n');

                const sicilEmbed = new EmbedBuilder()
                    .setColor('#e74c3c')
                    .setTitle(`${EMOJILER.yargi || ''} Sunucu Son Ceza Kayıtları`)
                    .setDescription(metin)
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return await interaction.reply({ embeds: [sicilEmbed], flags: 64 });
            }

            if (secim === 'kilit_bilgi') {
                const kilitEmbed = new EmbedBuilder()
                    .setColor('#3498db')
                    .setTitle(`${EMOJILER.kilit || EMOJILER.kalkan || ''} Kanal Kilit Yönetimi (.kilit)`)
                    .setDescription([
                        'Acil baskın veya sohbet taşkınlarında kanalı tek komutla kapatıp açabilirsiniz:',
                        '',
                        `> **\`.kilit\`** veya **\`.kilit kapat\`**`,
                        `> ${EMOJILER.nokta_beyaz || ''} Bulunulan kanalı \`@everyone\` rolünün mesaj göndermesine kapatır.`,
                        '',
                        `> **\`.kilit ac\`**`,
                        `> ${EMOJILER.nokta_beyaz || ''} Kanal kilidini kaldırarak sohbeti yeniden üyelerin kullanımına açar.`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return await interaction.reply({ embeds: [kilitEmbed], flags: 64 });
            }

            if (secim === 'rehber') {
                const rehberEmbed = new EmbedBuilder()
                    .setColor('#9b59b6')
                    .setTitle(`${EMOJILER.pin || ''} Moderasyon Komut Rehberi`)
                    .setDescription([
                        `• **\`.ban <@üye> [sebep]\`** : Kullanıcıyı sunucudan kalıcı olarak yasaklar ve sicile işler.`,
                        `• **\`.kick <@üye> [sebep]\`** : Kullanıcıyı sunucudan atar.`,
                        `• **\`.timeout <@üye> <süre>\`** : Kullanıcıyı susturur (örn: 10m, 1h, 1d).`,
                        `• **\`.uyari <@üye> [sebep]\`** : Resmi uyarı ekler ve DM ile bildirir.`,
                        `• **\`.cezapaneli <@üye>\`** : Hedef kullanıcı için hızlı infaz masasını açar.`,
                        `• **\`.sicil <@üye>\`** : Kullanıcının geçmiş tüm cezalarını listeler.`,
                        `• **\`.affet <@üye>\`** : Kullanıcının sicilini veya karantinasını temizler.`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return await interaction.reply({ embeds: [rehberEmbed], flags: 64 });
            }

            if (secim === 'yenile') {
                const guncelEmbed = await genelCezaPaneliEmbedi(guild);
                const guncelBilesenler = genelCezaPaneliBilesenleri();
                if (interaction.isButton()) {
                    return await interaction.update({ embeds: [guncelEmbed], components: guncelBilesenler });
                }
                return await interaction.reply({ embeds: [guncelEmbed], components: guncelBilesenler, flags: 64 });
            }

            return;
        }

        const parts = customId.split('_');
        const eylem = parts[2];
        const hedefId = parts[3];

        const hedefMember = await guild.members.fetch(hedefId).catch(() => null);
        if (!hedefMember) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Bu kullanıcı sunucuda bulunamadı, çıkmış olabilir!`,
                flags: 64
            });
        }

        // Hiyerarşi kontrolü
        if (hedefMember.roles.highest.position >= moderator.roles.highest.position && moderator.id !== guild.ownerId) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Bu kişinin rolü seninle aynı veya senden daha yüksek, ceza veremezsin!`,
                flags: 64
            });
        }

        // 1. SUSTURMALAR
        if (eylem.startsWith('sustur')) {
            const sureMs = eylem === 'sustur5m' ? 5 * 60 * 1000 : eylem === 'sustur1h' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
            const sureMetin = eylem === 'sustur5m' ? '5 Dakika' : eylem === 'sustur1h' ? '1 Saat' : '1 Gün';

            await hedefMember.timeout(sureMs, `İnfaz Masası: ${moderator.user.tag}`).catch(err => {
                return interaction.reply({ content: `${EMOJILER.ret} Sustururken hata çıktı: ${err.message}`, flags: 64 });
            });

            await db.pool.query(
                'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
                [guild.id, hedefId, 'timeout', moderator.id, `Hızlı İnfaz (${sureMetin})`]
            ).catch(() => null);

            return await interaction.reply({
                content: `${EMOJILER.onay} <@${hedefId}> **${sureMetin}** boyunca susturuldu, biraz sakinleşsin bakalım.`,
                flags: 64
            });
        }

        // 2. SİCİL
        if (eylem === 'sicil') {
            const [kayitlar] = await db.pool.query(
                'SELECT ceza_turu, yetkili_id, sebep, tarih FROM kullanici_sicil WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT 10',
                [guild.id, hedefId]
            );

            if (!kayitlar || kayitlar.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.onay} <@${hedefId}> tertemiz bir kullanıcı! Geçmişinde tek bir ceza bile yok.`,
                    flags: 64
                });
            }

            const dokum = kayitlar.map(k => {
                return `> ${EMOJILER.nokta_siyah || '•'} **[${k.ceza_turu.toUpperCase()}]** Yetkili: <@${k.yetkili_id}> • *${k.sebep || 'Gerekçe belirtilmemiş'}*`;
            }).join('\n');

            const sicilEmbed = new EmbedBuilder()
                .setColor('#f39c12')
                .setTitle(`${EMOJILER.rules || ''} ${hedefMember.user.username} Ceza Sicili`)
                .setDescription(dokum)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [sicilEmbed], flags: 64 });
        }

        // 3. UYARI
        if (eylem === 'uyar') {
            const modal = new ModalBuilder()
                .setCustomId(`ceza_modal_uyari_${hedefId}`)
                .setTitle('Kullanıcıya Uyarı');

            const sebepInput = new TextInputBuilder()
                .setCustomId('uyari_sebep')
                .setLabel('Neden uyarı veriyorsun?')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: Küfürlü / kışkırtıcı mesaj')
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(sebepInput));
            return await interaction.showModal(modal);
        }

        // 4. KICK
        if (eylem === 'kick') {
            await hedefMember.kick(`İnfaz Masası: ${moderator.user.tag}`).catch(err => {
                return interaction.reply({ content: `${EMOJILER.ret} Kick hatası: ${err.message}`, flags: 64 });
            });

            const kickSebep = 'Hızlı İnfaz Masası';
            await db.pool.query(
                'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
                [guild.id, hedefId, 'kick', moderator.id, kickSebep]
            ).catch(() => null);

            try {
                const { cezalarKanalinaLogDusun } = require('../cezaLogYardimcisi.js');
                await cezalarKanalinaLogDusun({
                    guild,
                    hedefId,
                    hedefTag: hedefMember.user?.tag || hedefId,
                    yetkiliId: moderator.id,
                    yetkiliTag: moderator.user?.tag || moderator.id,
                    islemTuru: 'kick',
                    sebep: kickSebep
                });
            } catch {}

            return await interaction.reply({
                content: `${EMOJILER.onay} <@${hedefId}> sunucudan kapı dışarı edildi (Kick)!`
            });
        }

        // 5. BAN
        if (eylem === 'ban') {
            const banSebep = 'Hızlı İnfaz Masası Kalıcı Ban';

            let banHata = null;
            await hedefMember.ban({ reason: `İnfaz Masası: ${moderator.user.tag}` }).catch(err => {
                banHata = err;
            });
            if (banHata) {
                return interaction.reply({ content: `${EMOJILER.ret} Ban hatası: ${banHata.message}`, flags: 64 });
            }

            await db.pool.query(
                'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
                [guild.id, hedefId, 'ban', moderator.id, banSebep]
            ).catch(() => null);

            try {
                const { cezalarKanalinaLogDusun } = require('../cezaLogYardimcisi.js');
                await cezalarKanalinaLogDusun({
                    guild,
                    hedefId,
                    hedefTag: hedefMember.user?.tag || hedefId,
                    yetkiliId: moderator.id,
                    yetkiliTag: moderator.user?.tag || moderator.id,
                    islemTuru: 'ban',
                    sebep: banSebep
                });
            } catch {}

            const banEmbed = new EmbedBuilder()
                .setColor('#e74c3c')
                .setTitle(`${EMOJILER.yargi} Adalet Çekici İndi • İyi Uçuşlar!`)
                .setDescription(
                    `${EMOJILER.ban_tokmak || EMOJILER.yargi} <@${hedefId}> üye **${banSebep}** sebebiyle banlandı, kendisine iyi uçuşlar dileriz!\n\n` +
                    `> ${EMOJILER.kalkan} **Yetkili:** <@${moderator.id}>\n` +
                    `> ${EMOJILER.kurallar} **Sebep:** \`${banSebep}\``
                )
                .setFooter({ text: 'Yukiora Tech • .ban' })
                .setTimestamp();

            return await interaction.reply({
                content: `<@${hedefId}> üye **${banSebep}** sebebiyle banlandı, kendisine iyi uçuşlar dileriz!`,
                embeds: [banEmbed]
            });
        }

        // MODAL UYARI CEVABI
        if (interaction.isModalSubmit() && eylem === 'modal') {
            const targetUser = parts[3];
            const sebep = interaction.fields.getTextInputValue('uyari_sebep');

            await db.pool.query(
                'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
                [guild.id, targetUser, 'uyari', moderator.id, sebep]
            ).catch(() => null);

            try {
                const { cezalarKanalinaLogDusun } = require('../cezaLogYardimcisi.js');
                await cezalarKanalinaLogDusun({
                    guild,
                    hedefId: targetUser,
                    yetkiliId: moderator.id,
                    yetkiliTag: moderator.user?.tag || moderator.id,
                    islemTuru: 'uyari',
                    sebep
                });
            } catch {}

            return await interaction.reply({
                content: `${EMOJILER.onay} <@${targetUser}> kullanıcısının siciline resmi uyarı işlendi!\n> ${EMOJILER.kurallar || EMOJILER.nokta_beyaz || ''} **Gerekçe:** \`${sebep}\``,
                flags: 64
            });
        }
    }
};