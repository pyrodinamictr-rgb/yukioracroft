'use strict';

const { AuditLogEvent, EmbedBuilder, Events, ChannelType, PermissionFlagsBits } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const { raporla } = require('../sistemler/hataYoneticisi.js');
const { tercihAktifMi, butonSatiriOlustur } = require('../sistemler/dmBildirimTercihi.js');
const { EMOJILER } = require('../sistemler/emojiler.js');
const { sesXpVeDbOdulleriniIsle, rolOdulleriniIsle, seviyeSonucunuYayinla, sesOturumuBaslat, sesOturumuTemizle, sesAyrilisiniIsle, ozelKanalMi } = require('../sistemler/seviyeMotoru.js');

// Aktif ses oturumları: key = `${guildId}:${userId}`, value = { joinTime: number, channelId: string }
const sesSureleri = new Map();
const auditKullanimlari = new Map();

/**
 * Milisaniyeyi "X gün Y saat Z dakika T saniye" biçiminde detaylandırır.
 * Sıfır olan büyük birimleri atlar, saniyeyi her zaman gösterir.
 */
function formatDetayliSure(ms) {
    if (!ms || ms < 1000) return '0 saniye';
    const saniyeToplam = Math.floor(ms / 1000);
    const gun = Math.floor(saniyeToplam / 86400);
    const saat = Math.floor((saniyeToplam % 86400) / 3600);
    const dakika = Math.floor((saniyeToplam % 3600) / 60);
    const saniye = saniyeToplam % 60;

    const parcalar = [];
    if (gun > 0) parcalar.push(`${gun} gün`);
    if (saat > 0) parcalar.push(`${saat} saat`);
    if (dakika > 0) parcalar.push(`${dakika} dakika`);
    if (saniye > 0 || parcalar.length === 0) parcalar.push(`${saniye} saniye`);

    return parcalar.join(' ');
}

function auditKullanimHakkiVar(guildId, kayit) {
    const anahtar = `${guildId}:${kayit.id}`;
    const kullanilan = auditKullanimlari.get(anahtar) || 0;
    const izinli = Math.max(1, Number(kayit.extra?.count) || 1);
    return kullanilan < izinli;
}

function auditKaydiniKullan(guildId, kayit) {
    const anahtar = `${guildId}:${kayit.id}`;
    auditKullanimlari.set(anahtar, (auditKullanimlari.get(anahtar) || 0) + 1);
    setTimeout(() => auditKullanimlari.delete(anahtar), 15_000).unref();
}

async function sesYetkiliIsleminiBul(guild, member, oldChannel, newChannel) {
    const type = newChannel ? AuditLogEvent.MemberMove : AuditLogEvent.MemberDisconnect;
    const kayit = await auditKaydiBul(guild, type, aday => {
        if (!aday.executor || aday.executor.id === member.id || !auditKullanimHakkiVar(guild.id, aday)) return false;
        const hedefId = aday.target?.id;
        if (hedefId && hedefId !== member.id) return false;
        if (newChannel) {
            const hedefKanalId = aday.extra?.channel?.id || aday.extra?.channelId;
            if (hedefKanalId && String(hedefKanalId) !== newChannel.id) return false;
        }
        return true;
    }, { gecikmeMs: 700, zamanAraligiMs: 6_000 });
    if (kayit) auditKaydiniKullan(guild.id, kayit);
    return kayit;
}

async function sesLoglariniGonder(oldState, newState, ayarlar, oturumDetayi = {}) {
    const member = newState.member || oldState.member;
    const guild = newState.guild || oldState.guild;
    if (!member || !guild || !member.user) return;
    const oldChannel = oldState.channel;
    const newChannel = newState.channel;
    const avatarUrl = member.user?.displayAvatarURL?.({ dynamic: true, size: 256 }) || null;

    // 1. Kamera veya Yayın Durumu Değişikliği
    if (oldState.selfVideo !== newState.selfVideo || oldState.streaming !== newState.streaming) {
        const kameraDegisti = oldState.selfVideo !== newState.selfVideo;
        const aktif = kameraDegisti ? newState.selfVideo : newState.streaming;
        const embed = new EmbedBuilder()
            .setColor(aktif ? '#2ecc71' : '#e74c3c')
            .setAuthor({ name: `${member.user.tag} • ${kameraDegisti ? 'Kamera' : 'Ekran Yayını'}`, iconURL: avatarUrl })
            .setTitle(`${aktif ? (EMOJILER.aktif || EMOJILER.onay) : (EMOJILER.kapali || EMOJILER.ret)} ${kameraDegisti ? 'Kamera' : 'Yayın'} ${aktif ? 'Açıldı' : 'Kapatıldı'}`)
            .setDescription(`> ${EMOJILER.uyeler || EMOJILER.dev} **Kullanıcı:** <@${member.id}> (\`${member.user.tag}\` - \`${member.id}\`)\n> ${EMOJILER.ses_kulaklik || EMOJILER.parilti} **Bulunduğu Kanal:** ${newChannel ? `<#${newChannel.id}> (\`${newChannel.name}\`)` : 'Ses kanalında değil'}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        if (avatarUrl) embed.setThumbnail(avatarUrl);
        await logGonder(guild, ayarlar, 'ses', 'kamera_yayin', { embeds: [embed] });
    }

    if (oldState.channelId === newState.channelId) return;

    // 2. Yetkili Tarafından Taşınma veya Sesten Atılma
    let yetkiliIslemi = null;
    if (oldChannel && logKanalIdGetir(ayarlar, 'ses', 'tasinma_atilma')) {
        yetkiliIslemi = await sesYetkiliIsleminiBul(guild, member, oldChannel, newChannel);
    }

    if (yetkiliIslemi) {
        const tasindi = Boolean(newChannel);
        const embed = new EmbedBuilder()
            .setColor(tasindi ? '#f1c40f' : '#e74c3c')
            .setAuthor({ name: `${member.user.tag} • Moderasyon İşlemi`, iconURL: avatarUrl })
            .setTitle(tasindi
                ? `${EMOJILER.ses_kulaklik || EMOJILER.parilti} Üye Yetkili Tarafından Taşındı`
                : `${EMOJILER.yargi || EMOJILER.ret} Üye Yetkili Tarafından Sesten Atıldı`
            )
            .addFields(
                { name: `${EMOJILER.uyeler || EMOJILER.dev} Hedef Üye`, value: `<@${member.id}>\n\`${member.user.tag}\` (\`${member.id}\`)`, inline: true },
                { name: `${EMOJILER.guvenlik || EMOJILER.kalkan} Yetkili`, value: `<@${yetkiliIslemi.executor.id}>\n\`${yetkiliIslemi.executor.tag}\``, inline: true },
                { name: `${EMOJILER.sol_ok || EMOJILER.cikis} Eski Kanal`, value: `<#${oldChannel.id}>\n\`${oldChannel.name}\``, inline: true }
            );

        if (tasindi) {
            embed.addFields(
                { name: `${EMOJILER.sag_ok || EMOJILER.giris} Yeni Kanal`, value: `<#${newChannel.id}>\n\`${newChannel.name}\``, inline: true }
            );
        }

        if (oturumDetayi.gecenSureMs) {
            embed.addFields(
                { name: `${EMOJILER.kum_saati || EMOJILER.elmas} Önceki Kanalda Kalınan Süre`, value: `**${formatDetayliSure(oturumDetayi.gecenSureMs)}**`, inline: true }
            );
        }

        embed.addFields(
            { name: `${EMOJILER.kurallar || EMOJILER.duyuru} Sebep`, value: String(yetkiliIslemi.reason || 'Belirtilmedi').slice(0, 1024), inline: false }
        );

        if (avatarUrl) embed.setThumbnail(avatarUrl);
        embed.setFooter({ text: 'Yukiora Tech' }).setTimestamp();
        await logGonder(guild, ayarlar, 'ses', 'tasinma_atilma', { embeds: [embed] });
        return;
    }

    // 3. Normal Giriş, Çıkış veya Kanal Değiştirme Logları
    const embed = new EmbedBuilder()
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    if (avatarUrl) embed.setThumbnail(avatarUrl);

    // SESE GİRİŞ LOGU
    if (!oldChannel && newChannel) {
        const durumlar = [
            `Mikrofon: **${newState.selfMute ? 'Kapalı' : 'Açık'}**`,
            `Kulaklık: **${newState.selfDeaf ? 'Kapalı' : 'Açık'}**`,
            newState.selfVideo ? '**Kamera Açık**' : null,
            newState.streaming ? '**Yayın Yapıyor**' : null
        ].filter(Boolean).join(' • ');

        embed.setColor('#2ecc71')
            .setAuthor({ name: `${member.user.tag} • Sesli Kanala Katıldı`, iconURL: avatarUrl })
            .setTitle(`${EMOJILER.giris || EMOJILER.ses_kulaklik} Sesli Kanala Katıldı`)
            .setDescription(
                `> ${EMOJILER.uyeler || EMOJILER.dev} **Kullanıcı:** <@${member.id}> (\`${member.user.tag}\`)\n` +
                `> ${EMOJILER.pin || EMOJILER.nokta_beyaz} **Kullanıcı ID:** \`${member.id}\`\n` +
                `> ${EMOJILER.ses_kulaklik || EMOJILER.parilti} **Katıldığı Kanal:** <#${newChannel.id}> (\`${newChannel.name}\`)\n` +
                `> ${EMOJILER.kalp || EMOJILER.uyeler} **Kanaldaki Toplam Üye:** **${newChannel.members.size}** Üye\n` +
                `> ${EMOJILER.parilti || EMOJILER.elmas} **Cihaz / Donanım:** ${durumlar}\n` +
                `> ${EMOJILER.kum_saati || EMOJILER.elmas} **Katılma Zamanı:** <t:${Math.floor(Date.now() / 1000)}:F> (<t:${Math.floor(Date.now() / 1000)}:R>)`
            );
    }
    // SESTEN ÇIKIŞ LOGU
    else if (oldChannel && !newChannel) {
        const sureMs = oturumDetayi.kalinanSureMs || 0;
        const sureMetni = formatDetayliSure(sureMs);
        const girisZamaniSec = oturumDetayi.girisZamani ? Math.floor(oturumDetayi.girisZamani / 1000) : null;
        const cikisZamaniSec = Math.floor(Date.now() / 1000);

        embed.setColor('#e74c3c')
            .setAuthor({ name: `${member.user.tag} • Sesli Kanaldan Ayrıldı`, iconURL: avatarUrl })
            .setTitle(`${EMOJILER.cikis || EMOJILER.ret} Sesli Kanaldan Ayrıldı`)
            .setDescription(
                `> ${EMOJILER.uyeler || EMOJILER.dev} **Kullanıcı:** <@${member.id}> (\`${member.user.tag}\`)\n` +
                `> ${EMOJILER.pin || EMOJILER.nokta_beyaz} **Kullanıcı ID:** \`${member.id}\`\n` +
                `> ${EMOJILER.sol_ok || EMOJILER.ses_kulaklik} **Ayrıldığı Kanal:** <#${oldChannel.id}> (\`${oldChannel.name}\`)\n` +
                `> ${EMOJILER.kum_saati || EMOJILER.elmas} **Seste Kalma Süresi:** **${sureMetni}**\n` +
                (girisZamaniSec ? `> ${EMOJILER.parilti || EMOJILER.elmas} **Oturum:** <t:${girisZamaniSec}:T> → <t:${cikisZamaniSec}:T> (<t:${cikisZamaniSec}:R>)\n` : '') +
                (oturumDetayi.sesXp > 0 ? `> ${EMOJILER.starcoin || EMOJILER.altin} **Kazanılan Ödül:** \`+${oturumDetayi.sesXp} XP\` • \`+${oturumDetayi.sesPara} USDT\`\n` : '')
            );
    }
    // KANAL DEĞİŞTİRME LOGU
    else if (oldChannel && newChannel) {
        const gecenSureMs = oturumDetayi.gecenSureMs || 0;
        const sureMetni = formatDetayliSure(gecenSureMs);

        embed.setColor('#3498db')
            .setAuthor({ name: `${member.user.tag} • Kanal Değiştirdi`, iconURL: avatarUrl })
            .setTitle(`${EMOJILER.ses_kulaklik || EMOJILER.parilti} Ses Kanalı Değiştirdi`)
            .setDescription(
                `> ${EMOJILER.uyeler || EMOJILER.dev} **Kullanıcı:** <@${member.id}> (\`${member.user.tag}\`)\n` +
                `> ${EMOJILER.sol_ok || EMOJILER.cikis} **Eski Kanal:** <#${oldChannel.id}> (\`${oldChannel.name}\`)\n` +
                `> ${EMOJILER.sag_ok || EMOJILER.giris} **Yeni Kanal:** <#${newChannel.id}> (\`${newChannel.name}\`)\n` +
                `> ${EMOJILER.kum_saati || EMOJILER.elmas} **Eski Kanalda Geçirilen Süre:** **${sureMetni}**\n` +
                `> ${EMOJILER.kalp || EMOJILER.uyeler} **Yeni Kanaldaki Üye Sayısı:** **${newChannel.members.size}** Üye`
            );
    }

    await logGonder(guild, ayarlar, 'ses', 'giris_cikis', { embeds: [embed] });
}

module.exports = {
    name: Events.VoiceStateUpdate,
    async execute(oldState, newState) {
        let member = newState.member || oldState.member;
        const guild = newState.guild || oldState.guild;
        if (!member && guild) {
            member = await guild.members.fetch(newState.id || oldState.id).catch(() => null);
        }
        if (!member || member.user?.bot) return;

        // KARANTİNA İZOLASYONU: Karantina rolüne sahip kullanıcılar hiçbir ses kanalında kalamaz
        const KARANTINA_ROL_ID = '1563924211872043159';
        if (newState.channel && member.roles.cache.has(KARANTINA_ROL_ID)) {
            await member.voice.disconnect('Karantinadaki kullanıcılar ses kanallarına katılamaz.').catch(() => {});
            return;
        }

        const sesAnahtari = `${guild.id}:${member.id}`;
        const oldChannel = oldState.channel;
        const newChannel = newState.channel;
        const ayarlar = (await db.veriyiGetir(guild.id)) || {};

        const core = require('../sistemler/core/CoreManager.js');
        void core.pipeline.dispatch('voiceStateUpdate', oldState, newState);

        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            const action = !oldChannel && newChannel ? 'Giriş Yaptı' : (oldChannel && !newChannel ? 'Ayrıldı' : 'Kanal Değiştirdi');
            broadcastEvent('voice_update', {
                user: member.user?.tag || member.displayName,
                action,
                channel: (newChannel || oldChannel)?.name,
                guildName: guild.name
            });
        } catch {}

        let oturumDetayi = {};

        // SESE YENİ GİRİŞ YAPTI
        if (!oldChannel && newChannel) {
            sesSureleri.set(sesAnahtari, {
                joinTime: Date.now(),
                channelId: newChannel.id
            });
            sesOturumuBaslat(guild.id, member.id);

            // Sesli Demir Kubbe: Voice Raid & Toplu Giriş Koruması
            try {
                const antiRaidMotoru = require('../sistemler/guvenlik/AntiRaidMotoru.js');
                void antiRaidMotoru.sesGirisiniDenetle(oldState, newState);
            } catch {}
        }
        // KANAL DEĞİŞTİRDİ
        else if (oldChannel && newChannel && oldChannel.id !== newChannel.id) {
            const eskiOturum = sesSureleri.get(sesAnahtari);
            const gecenSureMs = eskiOturum ? (Date.now() - eskiOturum.joinTime) : 0;
            oturumDetayi.gecenSureMs = gecenSureMs;

            // Yeni kanal için oturumu güncelle (Periyodik döngü dakika bazında XP vermeye devam eder)
            sesSureleri.set(sesAnahtari, {
                joinTime: Date.now(),
                channelId: newChannel.id
            });
        }
        // SESTEN TAMAMEN ÇIKTI
        else if (oldChannel && !newChannel) {
            const eskiOturum = sesSureleri.get(sesAnahtari);
            const girisZamani = eskiOturum ? eskiOturum.joinTime : (Date.now() - 1000);
            sesSureleri.delete(sesAnahtari);

            const kalinanSureMs = Math.max(1000, Date.now() - girisZamani);
            const dakika = Math.floor(kalinanSureMs / 60_000);
            const saniye = Math.floor((kalinanSureMs % 60_000) / 1_000);

            // Sesten çıkışta biriken pending XP ve seviye atlamasını işle (Özel odalar hariç)
            const ozelOda = ozelKanalMi(oldChannel, ayarlar);
            if (!ozelOda) {
                try {
                    await sesAyrilisiniIsle(guild, member, ayarlar, kalinanSureMs, oldChannel);
                } catch (aErr) {
                    console.warn('[voiceStateUpdate:sesAyrilisi]', aErr.message);
                }
            }
            sesOturumuTemizle(guild.id, member.id);

            const sesDakikaXp = Math.max(1, Number(ayarlar.seviye?.sesDakikaXp) || 15);
            const sesDakikaPara = Math.max(0, Number(ayarlar.seviye?.sesDakikaPara) || 10);
            const sesXp = ozelOda ? 0 : (dakika * sesDakikaXp);
            const sesPara = ozelOda ? 0 : (dakika * sesDakikaPara);

            oturumDetayi = {
                girisZamani,
                kalinanSureMs,
                dakika,
                saniye,
                sesXp,
                sesPara
            };

            // Kullanıcı DM bildirimi açıksa özel özet gönder
            if (ayarlar.dmBildirimleri?.sesSuresi === true && (dakika > 0 || saniye >= 10)) {
                try {
                    if (await tercihAktifMi(member.id, 'ses')) {
                        const asistanEmbed = new EmbedBuilder()
                            .setColor('#9b59b6')
                            .setTitle(`${EMOJILER.parilti} Sesli Sohbet Özeti`)
                            .setDescription(`**${guild.name}** sunucusundaki **${oldChannel.name}** kanalından ayrıldın.`)
                            .addFields(
                                { name: 'Geçirilen Süre', value: `\`${formatDetayliSure(kalinanSureMs)}\``, inline: true }
                            );

                        if (sesXp > 0) {
                            asistanEmbed.addFields(
                                { name: 'Ses XP & Para', value: `\`+${sesXp} XP\` • \`+${sesPara} USDT\``, inline: true }
                            );
                        }

                        asistanEmbed.setFooter({ text: 'Yukiora Tech' }).setTimestamp();
                        await member.user.send({
                            embeds: [asistanEmbed],
                            components: [butonSatiriOlustur('ses', true)]
                        }).catch(error => {
                            if (error?.code !== 50007 && !error?.message?.includes('Cannot send messages to this user')) {
                                console.warn('[UYARI - voiceStateUpdate DM gönderilemedi]', error.message);
                            }
                        });
                    }
                } catch (error) {
                    console.error('[HATA - events/voiceStateUpdate.js:dm]', error);
                }
            }
        }

        // Ses log kanalına bildirimi gönder
        try {
            await sesLoglariniGonder(oldState, newState, ayarlar, oturumDetayi);
        } catch (error) {
            console.error('[HATA - events/voiceStateUpdate.js:log]', error);
            await raporla(error, {
                client: guild.client,
                guildId: guild.id,
                userId: member.id,
                komutEvent: 'event:voiceStateUpdate:log'
            });
        }

        try {
            const SayacMotoru = require('../sistemler/sayacMotoru.js');
            void SayacMotoru.sayacGuncelle(guild);
        } catch {}
    }
};

function sesSureleriniTemizle(userId, guildId) {
    if (guildId && userId) {
        sesSureleri.delete(`${guildId}:${userId}`);
    }
}

setInterval(() => {
    const simdi = Date.now();
    for (const [anahtar, veri] of sesSureleri.entries()) {
        const zaman = typeof veri === 'object' ? veri.joinTime : veri;
        if (simdi - zaman > 7 * 24 * 60 * 60 * 1000) {
            sesSureleri.delete(anahtar);
        }
    }
}, 60 * 60 * 1000).unref();

module.exports.sesSureleri = sesSureleri;
module.exports.formatDetayliSure = formatDetayliSure;
module.exports.sesSureleriniTemizle = sesSureleriniTemizle;
