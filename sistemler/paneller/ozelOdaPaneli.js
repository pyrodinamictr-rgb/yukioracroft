'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    UserSelectMenuBuilder,
    PermissionFlagsBits,
    OverwriteType
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const { COLORS, getEmoji, getBtnEmoji } = require('../tasarim/designSystem.js');
const WhitelistMotoru = require('../whitelistMotoru.js');
const ozelOdaHafiza = require('../ozelOdaHafizaMotoru.js');
const yanitSozlesmesi = require('../interactionGuvenligi.js');

/**
 * Yukiora Tech - Özel Ses Odası (JTC) Yönetim Masası
 */

function panelEmbediOlustur(channel, member, ayarlar = null) {
    const isLocked = Boolean(channel.permissionOverwrites?.cache?.get(channel.guild?.id)?.deny?.has(PermissionFlagsBits.Connect));
    const isHidden = Boolean(channel.permissionOverwrites?.cache?.get(channel.guild?.id)?.deny?.has(PermissionFlagsBits.ViewChannel));
    const limit = channel.userLimit === 0 ? 'Sınırsız' : `${channel.userLimit} Kişi`;

    const roleCache = channel.guild?.roles?.cache;
    const muafKullanicilar = new Set(Array.isArray(ayarlar?.jtc?.muafKullanicilar) ? ayarlar.jtc.muafKullanicilar.map(String) : []);

    // Sadece oda sahibi tarafından izin verilen gerçek üyeler (roller, muaf ID'ler, sahip ve bot hariç)
    const izinliler = [];
    channel.permissionOverwrites?.cache?.forEach((ov, id) => {
        const idStr = String(id);
        if (
            idStr !== String(channel.guild?.id) &&
            idStr !== String(member.id) &&
            idStr !== String(channel.client?.user?.id) &&
            !muafKullanicilar.has(idStr) &&
            ov.type !== (OverwriteType?.Role ?? 0) &&
            !roleCache?.has(idStr)
        ) {
            if (ov.allow?.has(PermissionFlagsBits.Connect)) {
                izinliler.push(`<@${idStr}>`);
            }
        }
    });
    const izinMetni = izinliler.length > 0
        ? (izinliler.slice(0, 8).join(', ') + (izinliler.length > 8 ? ` ve +${izinliler.length - 8} kişi` : ''))
        : 'Yalnızca oda sahibi & muafiyetler';

    return new EmbedBuilder()
        .setColor(COLORS.INFO)
        .setTitle(`${getEmoji('community.voice')} Ses Odası Yönetim Paneli`)
        .setDescription(
            `Odanızın tüm kontrolü sizde: kapıyı kilitleyebilir, kapasiteyi ayarlayabilir veya seçili üyelere özel erişim verebilirsiniz.\n\n` +
            `> ${getEmoji('achievement.crown')} **Oda Sahibi:** <@${member.id}>\n` +
            `> ${getEmoji('ui.users')} **Kapasite Sınırı:** \`${limit}\`\n` +
            `> ${isLocked ? getEmoji('security.lock') : getEmoji('security.unlock')} **Kapı Durumu:** \`${isLocked ? 'Kilitli (İzinsiz girilmez)' : 'Açık (Herkes girebilir)'}\`\n` +
            `> ${isHidden ? getEmoji('security.shield') : getEmoji('community.voice')} **Görünürlük:** \`${isHidden ? 'Gizli Oda (Hayalet Modu)' : 'Görünür Oda'}\`\n` +
            `> ${getEmoji('security.shield')} **Gizlilik & Yetkili Kalkanı:** \`Aktif (Kilitliyken izinsiz giren yetkililer otomatik atılır)\`\n` +
            `> ${getEmoji('ui.users')} **Özel Giriş İzni:** ${izinMetni}\n` +
            `> ${getEmoji('tech.database')} **Oda Hafızası:** \`Aktif (Ayarlarınız kalıcı kaydedilir)\`\n\n` +
            `*Aşağıdaki butonlardan oda kontrollerini yönetebilirsiniz.*`
        )
        .setFooter({ text: 'Yukiora Tech • Özel Ses Odası Sistemi' })
        .setTimestamp();
}

function panelButonlariOlustur(channel) {
    const isLocked = Boolean(channel.permissionOverwrites?.cache?.get(channel.guild?.id)?.deny?.has(PermissionFlagsBits.Connect));
    const isHidden = Boolean(channel.permissionOverwrites?.cache?.get(channel.guild?.id)?.deny?.has(PermissionFlagsBits.ViewChannel));

    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ozeloda_kilit_${channel.id}`)
            .setLabel(isLocked ? 'Kilidi Kaldır' : 'Kapıyı Kilitle')
            .setEmoji(btnEmoji(isLocked ? (EMOJILER.kilit_acik3d || EMOJILER.kilit_acik) : (EMOJILER.kilit_kapali3d || EMOJILER.kilit_kapali)))
            .setStyle(isLocked ? ButtonStyle.Success : ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId(`ozeloda_izinver_${channel.id}`)
            .setLabel('Giriş İzni Ver')
            .setEmoji(btnEmoji(EMOJILER.uyeler3d || EMOJILER.onay))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`ozeloda_izinkaldir_${channel.id}`)
            .setLabel('İzni Kaldır')
            .setEmoji(getBtnEmoji('ui.cancel') || btnEmoji(EMOJILER.ret))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ozeloda_limit_${channel.id}`)
            .setLabel('Kişi Sınırı')
            .setEmoji(btnEmoji(EMOJILER.uyeler3d || EMOJILER.roles))
            .setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ozeloda_gizle_${channel.id}`)
            .setLabel(isHidden ? 'Odayı Göster' : 'Hayalet Modu')
            .setEmoji(btnEmoji(EMOJILER.hayalet3d || EMOJILER.shield_secure))
            .setStyle(isHidden ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ozeloda_isim_${channel.id}`)
            .setLabel('Oda Adı')
            .setEmoji(btnEmoji(EMOJILER.log_etiket || EMOJILER.pin))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ozeloda_at_${channel.id}`)
            .setLabel('Odadan At')
            .setEmoji(btnEmoji(EMOJILER.kapi3d || EMOJILER.ret))
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId(`ozeloda_devret_${channel.id}`)
            .setLabel('Odayı Devret')
            .setEmoji(btnEmoji(EMOJILER.tac3d || EMOJILER.saritac))
            .setStyle(ButtonStyle.Primary)
    );

    const row3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ozeloda_yenile_${channel.id}`)
            .setLabel('Yenile')
            .setEmoji(btnEmoji(EMOJILER.parilti))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ozeloda_hafizasifirla_${channel.id}`)
            .setLabel('Hafızayı Temizle')
            .setEmoji(btnEmoji(EMOJILER.hafiza_disk3d || '💾'))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ozeloda_sil_${channel.id}`)
            .setLabel('Odayı Kapat')
            .setEmoji(btnEmoji(EMOJILER.log_sil || EMOJILER.cop))
            .setStyle(ButtonStyle.Danger)
    );

    return [row1, row2, row3];
}

async function guvenliYanit(interaction, payload) {
    const veri = typeof payload === 'string' ? { content: payload } : { ...payload };
    try {
        return await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, veri);
    } catch {
        if (interaction.deferred || interaction.replied) {
            return await interaction.followUp?.(veri).catch(() => null);
        }
        return await interaction.reply?.(veri).catch(() => null);
    }
}

async function guvenliGuncelle(interaction, payload) {
    const veri = typeof payload === 'string' ? { content: payload } : { ...payload };
    try {
        return await yanitSozlesmesi.yanitiDuzenle(interaction, veri);
    } catch {
        if (interaction.deferred || interaction.replied) {
            return await interaction.editReply?.(veri).catch(() => null);
        }
        if (typeof interaction.update === 'function') {
            return await interaction.update(veri).catch(() => null);
        }
        return await interaction.reply?.(veri).catch(() => null);
    }
}

async function odaSahibiMi(channelId, userId, member, voiceChannel = null) {
    if (WhitelistMotoru.isDeveloper(userId) || String(member?.guild?.ownerId || '') === String(userId)) {
        return true;
    }

    // 1. Veritabanı ve bellek sahiplik kontrolü
    try {
        const jtcModul = require('../moduller/jtc.module.js');
        if (String(jtcModul.odaSahipleri?.get(channelId) || '') === String(userId)) {
            return true;
        }
        const [rows] = await db.pool.query('SELECT sahip_id FROM gecici_ses_kanallari WHERE channel_id = ?', [channelId]);
        if (rows && rows.length > 0) {
            if (String(rows[0].sahip_id) === String(userId)) return true;
            // Veritabanında açık sahibi kayıtlıysa başka kimse (yönetici rolü olanlar dahil) paneli yönetemez
            return false;
        }
    } catch {}

    // 2. Kanal üzerinde üye bazlı açık sahiplik izni kontrolü (rol bazlı ManageChannels sayılmaz)
    if (voiceChannel) {
        const overwrite = voiceChannel.permissionOverwrites?.cache?.get(userId);
        if (
            overwrite &&
            overwrite.type !== (OverwriteType?.Role ?? 0) &&
            overwrite.allow?.has(PermissionFlagsBits.ManageChannels)
        ) {
            return true;
        }
    }

    return false;
}

async function getJtcExemptions(guildId) {
    if (!guildId) return { roles: [], users: [] };
    try {
        const ayarlar = (await db.veriyiGetir(guildId)) || {};
        return {
            roles: Array.isArray(ayarlar.jtc?.muafRoller) ? ayarlar.jtc.muafRoller.map(String) : [],
            users: Array.isArray(ayarlar.jtc?.muafKullanicilar) ? ayarlar.jtc.muafKullanicilar.map(String) : []
        };
    } catch {
        return { roles: [], users: [] };
    }
}

async function hafizayiSenkronizeEt(voiceChannel, ownerId) {
    if (!voiceChannel?.guild || !ownerId) return;
    const exemptions = await getJtcExemptions(voiceChannel.guild.id);
    await ozelOdaHafiza.kanaldanHafizayaKaydet(voiceChannel, ownerId, exemptions);
}

async function odaPaneliniGuncelle(voiceChannel, member) {
    if (!voiceChannel) return;
    try {
        const ayarlar = voiceChannel.guild?.id ? await db.veriyiGetir(voiceChannel.guild.id).catch(() => null) : null;
        const yeniEmbed = panelEmbediOlustur(voiceChannel, member, ayarlar);
        const yeniButonlar = panelButonlariOlustur(voiceChannel);

        const messages = await voiceChannel.messages?.fetch({ limit: 10 }).catch(() => null);
        if (messages) {
            const panelMsg = messages.find(m => m.author.id === voiceChannel.client?.user?.id && m.components?.length > 0);
            if (panelMsg) {
                await panelMsg.edit({ embeds: [yeniEmbed], components: yeniButonlar }).catch(() => null);
            }
        }
    } catch {}
}

module.exports = {
    panelEmbediOlustur,
    panelButonlariOlustur,
    odaPaneliniGuncelle,

    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const member = interaction.member;
        const guild = interaction.guild;

        if (!guild || !member) return;

        // 1. Kurulum Butonu (Admin için)
        if (customId === 'ozeloda_kurulum_yap') {
            if (!member?.permissions?.has(PermissionFlagsBits.ManageGuild) && !WhitelistMotoru.isDeveloper(interaction.user.id)) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Kurulum yapmak için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`,
                    flags: 64
                });
            }
            await interaction.deferUpdate().catch(() => null);
            const { otomatikOzelOdaKur } = require('../kurulumMotoru.js');
            const sonuc = await otomatikOzelOdaKur(guild);
            return await interaction.editReply(sonuc).catch(() => null);
        }

        // 2. Rehber Paneli Yenileme Butonu
        if (customId === 'ozeloda_yenile') {
            const voiceChannel = member.voice?.channel;
            if (voiceChannel) {
                const embed = panelEmbediOlustur(voiceChannel, member);
                const butonlar = panelButonlariOlustur(voiceChannel);
                return await guvenliGuncelle(interaction, { embeds: [embed], components: butonlar });
            }
            return await guvenliYanit(interaction, {
                content: `${EMOJILER.ret} Henüz bir ses kanalında değilsiniz. \`Oda Oluştur\` kanalına girerek odanızı açabilirsiniz!`,
                flags: 64
            });
        }

        // ==================== KAPI ZİLİ / İZİN TALEBİ BUTONLARI ====================
        if (customId.startsWith('ozeloda_kapi_onayla_') || customId.startsWith('ozeloda_kapi_reddet_')) {
            const isApprove = customId.startsWith('ozeloda_kapi_onayla_');
            const prefix = isApprove ? 'ozeloda_kapi_onayla_' : 'ozeloda_kapi_reddet_';
            const rest = customId.slice(prefix.length); // `${channelId}_${hedefId}`
            const [targetChannelId, targetUserId] = rest.split('_');

            // 1. Oda sahibini bul (DB + Bellek)
            let sahipId = null;
            try {
                const [rows] = await db.pool.query('SELECT sahip_id FROM gecici_ses_kanallari WHERE channel_id = ?', [targetChannelId]);
                if (rows && rows.length > 0) {
                    sahipId = rows[0].sahip_id;
                }
            } catch {}

            if (!sahipId) {
                const jtcModul = require('../moduller/jtc.module.js');
                sahipId = jtcModul.odaSahipleri?.get(targetChannelId);
            }

            // 2. KESİN VE TAVİZSİZ YETKİ KONTROLÜ: SADECE ODA SAHİBİ KARAR VEREBİLİR!
            if (!sahipId || String(interaction.user.id) !== String(sahipId)) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret || '❌'} **Yetkisiz İşlem!** Bu izin talebine yalnızca oda sahibi karar verebilir. Sunucu yöneticileri dahi bu izni onaylayamaz!`,
                    flags: 64
                });
            }

            const voiceChannel = guild.channels.cache.get(targetChannelId) || await guild.channels.fetch(targetChannelId).catch(() => null);
            if (!voiceChannel) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret || '❌'} Bu ses odası artık mevcut değil veya kapatılmış.`,
                    flags: 64
                });
            }

            const hedefMember = await guild.members.fetch(targetUserId).catch(() => null);

            if (isApprove) {
                // İZİN VER
                await voiceChannel.permissionOverwrites.edit(targetUserId, {
                    Connect: true,
                    ViewChannel: true,
                    Speak: true
                }).catch(() => null);

                // Hafızaya kaydet
                await hafizayiSenkronizeEt(voiceChannel, sahipId);

                // Kullanıcı başka bir sesteyse odaya çek
                let cekildi = false;
                if (hedefMember?.voice?.channel) {
                    try {
                        await hedefMember.voice.setChannel(voiceChannel);
                        cekildi = true;
                    } catch {}
                }

                // Hedef kullanıcıya DM gönder
                if (hedefMember) {
                    await hedefMember.send({
                        embeds: [
                            new EmbedBuilder()
                                .setColor('#57F287')
                                .setTitle(`${EMOJILER.konfeti || '🎉'} Giriş Talebiniz Onaylandı!`)
                                .setDescription(
                                    `**${guild.name}** sunucusundaki <#${voiceChannel.id}> odasının sahibi giriş talebinizi onayladı.${cekildi ? '\n> 🚀 **Otomatik olarak odaya taşındınız!**' : '\n> Artık odaya dilediğiniz gibi katılabilirsiniz.'}`
                                )
                                .setFooter({ text: 'Yukiora Tech • Özel Ses Odası Kalkanı' })
                                .setTimestamp()
                        ]
                    }).catch(() => null);
                }

                const onayEmbed = new EmbedBuilder()
                    .setColor('#57F287')
                    .setTitle(`${EMOJILER.onay || '✅'} Giriş İzni Verildi`)
                    .setDescription(
                        `> ${EMOJILER.rozet_uyeler || '👤'} **Üye:** <@${targetUserId}> (\`${hedefMember?.user?.tag || targetUserId}\`)\n` +
                        `> ${EMOJILER.tac || '👑'} **Karar:** Oda Sahibi tarafından onaylandı\n` +
                        `> ${EMOJILER.kilit_acik || '🔓'} **Durum:** Odaya giriş izni başarıyla verildi ve hafızaya kaydedildi.${cekildi ? '\n> 🚀 **Kullanıcı odaya çekildi!**' : ''}`
                    )
                    .setFooter({ text: 'Yukiora Tech • Özel Ses Odası Kalkanı' })
                    .setTimestamp();

                await guvenliGuncelle(interaction, {
                    embeds: [onayEmbed],
                    components: []
                });

                // Ana oda panelini güncelle (özel izinliler listesine yansıması için)
                await odaPaneliniGuncelle(voiceChannel, interaction.member);
                return;
            } else {
                // REDDET & ENGELLE
                await voiceChannel.permissionOverwrites.edit(targetUserId, {
                    Connect: false
                }).catch(() => null);
                await hafizayiSenkronizeEt(voiceChannel, sahipId);

                if (hedefMember) {
                    await hedefMember.send({
                        embeds: [
                            new EmbedBuilder()
                                .setColor('#ED4245')
                                .setTitle(`${EMOJILER.ret || '🚫'} Giriş Talebiniz Reddedildi`)
                                .setDescription(
                                    `**${guild.name}** sunucusundaki <#${voiceChannel.id}> odasının sahibi giriş talebinizi reddetti.`
                                )
                                .setFooter({ text: 'Yukiora Tech • Özel Ses Odası Kalkanı' })
                                .setTimestamp()
                        ]
                    }).catch(() => null);
                }

                const retEmbed = new EmbedBuilder()
                    .setColor('#ED4245')
                    .setTitle(`${EMOJILER.ret || '❌'} Giriş Talebi Reddedildi`)
                    .setDescription(
                        `> ${EMOJILER.rozet_uyeler || '👤'} **Üye:** <@${targetUserId}> (\`${hedefMember?.user?.tag || targetUserId}\`)\n` +
                        `> ${EMOJILER.tac || '👑'} **Karar:** Oda Sahibi tarafından reddedildi\n` +
                        `> ${EMOJILER.kilit || '🔒'} **Durum:** Giriş talebi reddedildi ve kullanıcının odaya girişi engellendi.`
                    )
                    .setFooter({ text: 'Yukiora Tech • Özel Ses Odası Kalkanı' })
                    .setTimestamp();

                await guvenliGuncelle(interaction, {
                    embeds: [retEmbed],
                    components: []
                });
                return;
            }
        }

        // ==================== KAPI ZİLİ SEÇİM MENÜSÜ ====================
        if (customId.startsWith('ozeloda_secim_zilcal_')) {
            const targetChannelId = interaction.values?.[0];
            const voiceChannel = guild.channels.cache.get(targetChannelId) || await guild.channels.fetch(targetChannelId).catch(() => null);
            if (!voiceChannel) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret || '❌'} Bu ses odası artık mevcut değil veya kapatılmış.`,
                    components: [],
                    flags: 64
                });
            }

            let sahipId = null;
            try {
                const [rows] = await db.pool.query('SELECT sahip_id FROM gecici_ses_kanallari WHERE channel_id = ?', [targetChannelId]);
                if (rows && rows.length > 0) sahipId = rows[0].sahip_id;
            } catch {}

            if (!sahipId) {
                const jtcModul = require('../moduller/jtc.module.js');
                sahipId = jtcModul.odaSahipleri?.get(targetChannelId);
            }

            if (String(member.id) === String(sahipId)) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret || '❌'} Kendi odanın kapı zilini çalamazsın!`,
                    components: [],
                    flags: 64
                });
            }

            // Odaya zil kartı gönder
            const zilEmbed = new EmbedBuilder()
                .setColor('#FFA500')
                .setTitle(`${EMOJILER.kalkan || '🛡️'} Özel Oda Güvenlik Kalkanı • Kapı Zili`)
                .setDescription(
                    `> ${EMOJILER.rozet_uyeler || '👤'} **Giriş İzni İsteyen:** <@${member.id}> (\`${member.user.tag}\`)\n` +
                    `> ${EMOJILER.zil || '🔔'} **Durum:** Kullanıcı odana katılmak için kapı zilini çaldı ve giriş izni istiyor!\n\n` +
                    `${EMOJILER.tac || '👑'} **Oda Sahibi:** Aşağıdaki butonları kullanarak bu kullanıcının odaya girmesine izin verebilirsiniz.`
                )
                .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
                .setFooter({ text: 'Yukiora Gizlilik Kalkanı • Yalnızca oda sahibi karar verebilir' })
                .setTimestamp();

            const zilButonlar = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`ozeloda_kapi_onayla_${voiceChannel.id}_${member.id}`)
                    .setLabel('Giriş İzni Ver & Çek')
                    .setEmoji(btnEmoji(EMOJILER.onay || '✅'))
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`ozeloda_kapi_reddet_${voiceChannel.id}_${member.id}`)
                    .setLabel('Reddet & Engelle')
                    .setEmoji(btnEmoji(EMOJILER.ret || '❌'))
                    .setStyle(ButtonStyle.Danger)
            );

            await voiceChannel.send({
                content: `${EMOJILER.zil || '🔔'} <@${member.id}> odana girmek için izin istiyor!`,
                embeds: [zilEmbed],
                components: [zilButonlar]
            }).catch(err => {
                if (err?.code !== 10003 && !err?.message?.includes('Unknown Channel')) {
                    console.warn('[JTC Kalkan] Odaya zil bildirimi gönderilemedi:', err.message);
                }
            });

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay || '✅'} **Kapı Zili Çalındı!**\n> <#${voiceChannel.id}> odasına giriş talebiniz iletildi. Oda sahibi onay verirse odaya katılabileceksiniz.`,
                components: [],
                flags: 64
            });
        }

        // 3. Eylemi ve Kanal ID'sini Akıllıca Çöz
        const channelIdMatch = customId.match(/(\d{17,20})/);
        let channelId = channelIdMatch ? channelIdMatch[1] : null;

        let eylem = null;
        if (customId.startsWith('ozeloda_modal_limit_')) eylem = 'modal_limit';
        else if (customId.startsWith('ozeloda_modal_isim_')) eylem = 'modal_isim';
        else if (customId.startsWith('ozeloda_secim_at_')) eylem = 'secim_at';
        else if (customId.startsWith('ozeloda_secim_devret_')) eylem = 'secim_devret';
        else if (customId.startsWith('ozeloda_secim_izinver_')) eylem = 'secim_izinver';
        else if (customId.startsWith('ozeloda_secim_izinkaldir_')) eylem = 'secim_izinkaldir';
        else {
            const parts = customId.split('_');
            eylem = parts[1]; // kilit, limit, isim, gizle, at, devret, yenile, sil, izinver, izinkaldir
        }

        // 4. Hedef Ses Kanalını Getir (Cache -> Fetch -> Context Fallback)
        let voiceChannel = null;
        if (channelId) {
            voiceChannel = guild.channels.cache.get(channelId)
                || (interaction.channel?.id === channelId ? interaction.channel : null)
                || (member.voice?.channelId === channelId ? member.voice.channel : null);

            if (!voiceChannel) {
                voiceChannel = await guild.channels.fetch(channelId).catch(() => null);
            }
        }

        // Eğer buton üzerindeki ID'ye ulaşılamadıysa (eski mesaj vs.),
        // kullanıcının şu an bağlı olduğu kanala bak:
        if (!voiceChannel && member.voice?.channel) {
            const suAnkiSes = member.voice.channel;
            voiceChannel = suAnkiSes;
            channelId = suAnkiSes.id;
        }

        if (!voiceChannel) {
            return await guvenliYanit(interaction, {
                content: `${EMOJILER.ret} Bu ses odası kapatılmış veya artık mevcut değil. Yeni bir oda açmak için \`Oda Oluştur\` kanalına katılabilirsiniz.`,
                flags: 64
            });
        }

        // 5. Yetki Denetimi (Oda Sahibi mi?)
        const yetkili = await odaSahibiMi(channelId, member.id, member, voiceChannel);
        if (!yetkili) {
            return await guvenliYanit(interaction, {
                content: `${EMOJILER.ret} Bu oda sana ait değil! Ayarları sadece oda sahibi değiştirebilir.`,
                flags: 64
            });
        }

        // ==================== BUTON EYLEMLERİ ====================

        // 1. KİLİTLE / AÇ
        if (eylem === 'kilit') {
            const isLocked = Boolean(voiceChannel.permissionOverwrites.cache.get(guild.id)?.deny?.has(PermissionFlagsBits.Connect));
            await voiceChannel.permissionOverwrites.edit(guild.id, {
                Connect: isLocked ? null : false
            });
            await voiceChannel.permissionOverwrites.edit(member.id, {
                Connect: true,
                ViewChannel: true,
                ManageChannels: true
            }).catch(() => null);

            // Eğer oda kilitleniyorsa, içeride bulunan izinsiz yabancıları anında çıkar (muaf rol/ID ve açık üye izinliler hariç)
            if (!isLocked) {
                try {
                    const ayarlar = (await db.veriyiGetir(guild.id).catch(() => null)) || {};
                    const hafizaVerisi = await ozelOdaHafiza.hafizadanGetir(guild.id, member.id);
                    const izinlilerSet = new Set(Array.isArray(hafizaVerisi?.izinli_uyeler) ? hafizaVerisi.izinli_uyeler.map(String) : []);
                    const botId = guild.client?.user?.id;
                    const jtcModul = require('../moduller/jtc.module.js');

                    const kickPromises = [];
                    for (const [mId, m] of voiceChannel.members.entries()) {
                        if (mId === member.id || mId === botId || m.user?.bot) continue;
                        if (typeof jtcModul.uyeOzelOdaMuafMi === 'function' && await jtcModul.uyeOzelOdaMuafMi(guild, m, ayarlar)) {
                            continue;
                        }
                        const mOver = voiceChannel.permissionOverwrites.cache.get(mId);
                        const isMemberOv = !mOver || mOver.type === undefined || mOver.type === (OverwriteType?.Member ?? 1);
                        const hasAllow = Boolean(isMemberOv && mOver?.allow?.has(PermissionFlagsBits.Connect));
                        if (!hasAllow && !izinlilerSet.has(String(mId))) {
                            kickPromises.push(
                                m.voice.disconnect('Oda sahibi odayı kilitlediği için izinsiz üye sesten çıkarıldı.').catch(() => null)
                            );
                        }
                    }
                    if (kickPromises.length > 0) await Promise.allSettled(kickPromises);
                } catch (kilitAtErr) {
                    console.warn('[JTC Kilit] İzinsizler çıkarılırken hata:', kilitAtErr.message);
                }
            }

            // Değişikliği hafızaya kaydet
            await hafizayiSenkronizeEt(voiceChannel, member.id);

            const ayarlarGuncel = await db.veriyiGetir(guild.id).catch(() => null);
            const yeniEmbed = panelEmbediOlustur(voiceChannel, member, ayarlarGuncel);
            const yeniButonlar = panelButonlariOlustur(voiceChannel);
            return await guvenliGuncelle(interaction, { embeds: [yeniEmbed], components: yeniButonlar });
        }

        // 1.1 GİRİŞ İZNİ VER MENÜSÜ (KİLİTLİ ODAYA ÜYE EKLEME)
        if (eylem === 'izinver') {
            const userSelect = new UserSelectMenuBuilder()
                .setCustomId(`ozeloda_secim_izinver_${channelId}`)
                .setPlaceholder('Kilitli odana kimlerin girebileceğini seç...')
                .setMinValues(1)
                .setMaxValues(10);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay || '✅'} **Odaya Giriş İzni Ver:** Oda kilitli olduğunda dahi içeri girebilmesini istediğin kişileri seç (en fazla 10 kişi):`,
                components: [new ActionRowBuilder().addComponents(userSelect)],
                flags: 64
            });
        }

        // 1.2 GİRİŞ İZNİNİ KALDIR MENÜSÜ
        if (eylem === 'izinkaldir') {
            const userSelect = new UserSelectMenuBuilder()
                .setCustomId(`ozeloda_secim_izinkaldir_${channelId}`)
                .setPlaceholder('Giriş iznini iptal etmek istediğin kişileri seç...')
                .setMinValues(1)
                .setMaxValues(10);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.ret || '🚫'} **Giriş İznini Kaldır:** Özel giriş iznini iptal etmek istediğin kişileri seç:`,
                components: [new ActionRowBuilder().addComponents(userSelect)],
                flags: 64
            });
        }

        // 2. GİZLE / GÖSTER (HAYALET MODU)
        if (eylem === 'gizle') {
            const isHidden = Boolean(voiceChannel.permissionOverwrites.cache.get(guild.id)?.deny?.has(PermissionFlagsBits.ViewChannel));
            await voiceChannel.permissionOverwrites.edit(guild.id, {
                ViewChannel: isHidden ? null : false
            });
            await voiceChannel.permissionOverwrites.edit(member.id, {
                ViewChannel: true,
                Connect: true,
                ManageChannels: true
            }).catch(() => null);

            // Değişikliği hafızaya kaydet
            await hafizayiSenkronizeEt(voiceChannel, member.id);

            const yeniEmbed = panelEmbediOlustur(voiceChannel, member);
            const yeniButonlar = panelButonlariOlustur(voiceChannel);
            return await guvenliGuncelle(interaction, { embeds: [yeniEmbed], components: yeniButonlar });
        }

        // 3. KİŞİ LİMİTİ MODALI
        if (eylem === 'limit') {
            const modal = new ModalBuilder()
                .setCustomId(`ozeloda_modal_limit_${channelId}`)
                .setTitle('Oda Kişi Sınırı');

            const limitInput = new TextInputBuilder()
                .setCustomId('limit_deger')
                .setLabel('Odaya en fazla kaç kişi girebilsin?')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: 4 (0 yazarsanız sınır kalkar)')
                .setValue(String(voiceChannel.userLimit || '0'))
                .setRequired(true)
                .setMinLength(1)
                .setMaxLength(2);

            modal.addComponents(new ActionRowBuilder().addComponents(limitInput));
            return await interaction.showModal(modal);
        }

        // 4. İSİM DEĞİŞTİRME MODALI
        if (eylem === 'isim') {
            const modal = new ModalBuilder()
                .setCustomId(`ozeloda_modal_isim_${channelId}`)
                .setTitle('Oda Adını Değiştir');

            const isimInput = new TextInputBuilder()
                .setCustomId('isim_deger')
                .setLabel('Yeni oda adını yazın:')
                .setStyle(TextInputStyle.Short)
                .setValue(voiceChannel.name)
                .setPlaceholder('Örn: Sohbet Mekanı')
                .setRequired(true)
                .setMinLength(2)
                .setMaxLength(30);

            modal.addComponents(new ActionRowBuilder().addComponents(isimInput));
            return await interaction.showModal(modal);
        }

        // 5. ODADAN KULLANICI ATMA MENÜSÜ
        if (eylem === 'at') {
            const userSelect = new UserSelectMenuBuilder()
                .setCustomId(`ozeloda_secim_at_${channelId}`)
                .setPlaceholder('Odadan çıkarmak istediğin kullanıcıyı seç...')
                .setMinValues(1)
                .setMaxValues(1);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.ret} Odadan çıkarmak istediğin kişiyi seç:`,
                components: [new ActionRowBuilder().addComponents(userSelect)],
                flags: 64
            });
        }

        // 6. SAHİPLİĞİ DEVRETME MENÜSÜ
        if (eylem === 'devret') {
            const devretSelect = new UserSelectMenuBuilder()
                .setCustomId(`ozeloda_secim_devret_${channelId}`)
                .setPlaceholder('Odayı devretmek istediğin kişiyi seç...')
                .setMinValues(1)
                .setMaxValues(1);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.saritac} Odanın tacını kime emanet etmek istiyorsun? Seç:`,
                components: [new ActionRowBuilder().addComponents(devretSelect)],
                flags: 64
            });
        }

        // 7. ODAYI YENİLE
        if (eylem === 'yenile') {
            const freshChannel = await guild.channels.fetch(voiceChannel.id).catch(() => voiceChannel);
            const ayarlar = await db.veriyiGetir(guild.id).catch(() => null);
            const jtcModul = require('../moduller/jtc.module.js');
            let gercekSahipId = jtcModul.odaSahipleri?.get(freshChannel.id);
            if (!gercekSahipId) {
                const [rows] = await db.pool.query('SELECT sahip_id FROM gecici_ses_kanallari WHERE channel_id = ?', [freshChannel.id]).catch(() => [[]]);
                if (rows?.[0]?.sahip_id) gercekSahipId = rows[0].sahip_id;
            }
            const ownerMember = (gercekSahipId && (guild.members.cache.get(gercekSahipId) || await guild.members.fetch(gercekSahipId).catch(() => null))) || member;
            const yeniEmbed = panelEmbediOlustur(freshChannel, ownerMember, ayarlar);
            const yeniButonlar = panelButonlariOlustur(freshChannel);
            await guvenliGuncelle(interaction, { embeds: [yeniEmbed], components: yeniButonlar });
            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay || '✅'} Oda paneli güncel durum ve izinlerle yenilendi!`,
                flags: 64
            });
        }

        // 8. ODAYI KAPAT / SİL
        if (eylem === 'sil') {
            await guvenliYanit(interaction, {
                content: `${EMOJILER.onay} Odan kapatılıyor ve siliniyor...`,
                flags: 64
            });
            try {
                // Kapatılmadan önce oda izinlerini hafızaya güvenceye al
                await hafizayiSenkronizeEt(voiceChannel, member.id);

                const jtcModul = require('../moduller/jtc.module.js');
                if (jtcModul?.aktifGeciciKanallar) {
                    jtcModul.aktifGeciciKanallar.delete(voiceChannel.id);
                }
                if (jtcModul?.odaSahipleri) {
                    jtcModul.odaSahipleri.delete(voiceChannel.id);
                }
                await db.pool.query('DELETE FROM gecici_ses_kanallari WHERE channel_id = ?', [voiceChannel.id]).catch(() => null);
                await voiceChannel.delete('Oda sahibi tarafından kapatıldı.').catch(() => null);
            } catch (err) {
                console.warn('[JTC] Oda silinirken hata:', err.message);
            }
            return;
        }

        // 9. HAFIZAYI TEMİZLE / SIFIRLA
        if (eylem === 'hafizasifirla') {
            const jtcModul = require('../moduller/jtc.module.js');
            const gercekSahipId = jtcModul.odaSahipleri?.get(voiceChannel.id) || member.id;
            await ozelOdaHafiza.hafizayiSifirla(guild.id, gercekSahipId);
            if (String(gercekSahipId) !== String(member.id)) {
                await ozelOdaHafiza.hafizayiSifirla(guild.id, member.id);
            }
            const ayarlar = await db.veriyiGetir(guild.id).catch(() => null);
            const yeniEmbed = panelEmbediOlustur(voiceChannel, member, ayarlar);
            const yeniButonlar = panelButonlariOlustur(voiceChannel);
            await guvenliGuncelle(interaction, { embeds: [yeniEmbed], components: yeniButonlar });
            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay || '✅'} **Özel Oda Hafızanız Sıfırlandı!**\n> Bir sonraki oda açılışınızda kayıtlı geçmiş izinler uygulanmayacak, varsayılan sunucu ayarlarıyla yeni bir oda oluşturulacaktır.`,
                flags: 64
            });
        }

        // ==================== MODAL SUBMIT YÖNETİMİ ====================
        if (eylem === 'modal_limit' || (interaction.isModalSubmit() && customId.startsWith('ozeloda_modal_limit_'))) {
            const limitStr = interaction.fields.getTextInputValue('limit_deger');
            const limitNum = parseInt(limitStr, 10);

            if (isNaN(limitNum) || limitNum < 0 || limitNum > 99) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Lütfen 0 ile 99 arasında geçerli bir sayı girin!`,
                    flags: 64
                });
            }

            await voiceChannel.setUserLimit(limitNum);
            await hafizayiSenkronizeEt(voiceChannel, member.id);
            await odaPaneliniGuncelle(voiceChannel, member);
            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay} Oda kişi sınırı **${limitNum === 0 ? 'Sınırsız' : limitNum + ' Kişi'}** olarak ayarlandı ve hafızaya kaydedildi!`,
                flags: 64
            });
        }

        if (eylem === 'modal_isim' || (interaction.isModalSubmit() && customId.startsWith('ozeloda_modal_isim_'))) {
            const yeniIsim = interaction.fields.getTextInputValue('isim_deger')?.trim();

            if (!yeniIsim || yeniIsim.length < 2) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Oda adı en az 2 karakter olmalıdır!`,
                    flags: 64
                });
            }

            await voiceChannel.setName(yeniIsim);
            await hafizayiSenkronizeEt(voiceChannel, member.id);
            await odaPaneliniGuncelle(voiceChannel, member);
            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay} Odanın adı başarıyla **${yeniIsim}** olarak değiştirildi ve hafızaya kaydedildi!`,
                flags: 64
            });
        }

        // ==================== KULLANICI SEÇİM MENÜLERİ ====================
        if (eylem === 'secim_at' || (interaction.isUserSelectMenu() && customId.startsWith('ozeloda_secim_at_'))) {
            const secilenId = interaction.values[0];

            if (secilenId === member.id) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Kendini kendi odandan atamazsın!`,
                    components: [],
                    flags: 64
                });
            }

            const hedefMember = await guild.members.fetch(secilenId).catch(() => null);
            if (!hedefMember || hedefMember.voice?.channelId !== voiceChannel.id) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Seçtiğin kişi şu anda senin ses odanda değil!`,
                    components: [],
                    flags: 64
                });
            }

            await hedefMember.voice.disconnect('Oda sahibi tarafından odadan çıkarıldı.').catch(() => null);
            await voiceChannel.permissionOverwrites.edit(secilenId, { Connect: false }).catch(() => null);

            // Değişikliği hafızaya kaydet
            await hafizayiSenkronizeEt(voiceChannel, member.id);

            await odaPaneliniGuncelle(voiceChannel, member);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay} <@${secilenId}> odadan atıldı, odaya girişi engellendi ve ayarlar hafızaya kaydedildi!`,
                components: [],
                flags: 64
            });
        }

        if (eylem === 'secim_devret' || (interaction.isUserSelectMenu() && customId.startsWith('ozeloda_secim_devret_'))) {
            const secilenId = interaction.values[0];

            if (secilenId === member.id) {
                return await guvenliYanit(interaction, {
                    content: `${EMOJILER.ret} Odanın sahibi zaten sensin, kendine devredemezsin!`,
                    components: [],
                    flags: 64
                });
            }

            const yeniSahip = await guild.members.fetch(secilenId).catch(() => null);

            await voiceChannel.permissionOverwrites.edit(secilenId, {
                ManageChannels: true,
                MoveMembers: true,
                MuteMembers: true,
                DeafenMembers: true,
                Connect: true,
                Speak: true
            });
            await voiceChannel.permissionOverwrites.delete(member.id).catch(() => null);

            await db.pool.query(
                'UPDATE gecici_ses_kanallari SET sahip_id = ? WHERE channel_id = ?',
                [secilenId, voiceChannel.id]
            ).catch(() => null);

            const jtcModul = require('../moduller/jtc.module.js');
            if (jtcModul?.odaSahipleri) {
                jtcModul.odaSahipleri.set(voiceChannel.id, secilenId);
            }

            // Yeni sahibin hafızasını senkronize et
            await hafizayiSenkronizeEt(voiceChannel, secilenId);

            await odaPaneliniGuncelle(voiceChannel, yeniSahip || member);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.saritac} Odanın tüm kontrolü ve sahipliği <@${secilenId}> kullanıcısına devredildi!`,
                components: [],
                flags: 64
            });
        }

        // ==================== KİLİTLİ ODAYA ÖZEL GİRİŞ İZNİ VER / KALDIR ====================
        if (eylem === 'secim_izinver' || (interaction.isUserSelectMenu() && customId.startsWith('ozeloda_secim_izinver_'))) {
            const secilenler = interaction.values || [];
            const basarili = [];

            for (const uId of secilenler) {
                if (uId === member.id) continue;
                await voiceChannel.permissionOverwrites.edit(uId, {
                    Connect: true,
                    ViewChannel: true,
                    Speak: true
                }).catch(() => null);
                basarili.push(`<@${uId}>`);
            }

            // Değişikliği hafızaya kaydet
            await hafizayiSenkronizeEt(voiceChannel, member.id);

            await odaPaneliniGuncelle(voiceChannel, member);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.onay || '✅'} **Giriş İzni Verildi & Hafızaya Kaydedildi!**\n> ${basarili.length ? basarili.join(', ') : 'Hiç kimse'} kullanıcıları oda kilitli olsa dahi artık odana katılabilir! (Sonraki odalarında da geçerli olacaktır)`,
                components: [],
                flags: 64
            });
        }

        if (eylem === 'secim_izinkaldir' || (interaction.isUserSelectMenu() && customId.startsWith('ozeloda_secim_izinkaldir_'))) {
            const secilenler = interaction.values || [];
            const isLocked = Boolean(voiceChannel.permissionOverwrites.cache.get(guild.id)?.deny?.has(PermissionFlagsBits.Connect));
            const kaldirilan = [];

            for (const uId of secilenler) {
                if (uId === member.id) continue;
                await voiceChannel.permissionOverwrites.delete(uId).catch(() => null);
                if (isLocked) {
                    const icerdekiUye = voiceChannel.members?.get?.(uId);
                    if (icerdekiUye) {
                        await icerdekiUye.voice.disconnect('Giriş izni oda sahibi tarafından kaldırıldı.').catch(() => null);
                    }
                }
                kaldirilan.push(`<@${uId}>`);
            }

            // Değişikliği hafızaya kaydet
            await hafizayiSenkronizeEt(voiceChannel, member.id);

            await odaPaneliniGuncelle(voiceChannel, member);

            return await guvenliYanit(interaction, {
                content: `${EMOJILER.ret || '🚫'} **Giriş İzni Kaldırıldı & Hafızadan Silindi!**\n> ${kaldirilan.length ? kaldirilan.join(', ') : 'Hiç kimse'} kullanıcılarının özel giriş izni silindi.`,
                components: [],
                flags: 64
            });
        }
    }
};
