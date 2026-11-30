const { AttachmentBuilder, AuditLogEvent, EmbedBuilder, Events } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { otorolleriVer } = require('../sistemler/otorolMotoru');
const { tagRolunuEsitle } = require('../sistemler/tagMotoru');
const { tasarimiVarsayilanlaOlustur } = require('../sistemler/jsonGorselMotoru.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const { raporla } = require('../sistemler/hataYoneticisi.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

function hatayiArkaPlandaRaporla(member, error, komutEvent) {
    void Promise.resolve().then(() => raporla(error, {
            client: member.client,
            guildId: member.guild.id,
            userId: member.id,
            komutEvent
        })).catch(raporHatasi => console.error('[HATA - guildMemberAdd hata raporu]', raporHatasi));
}

function hosgeldinMetniniOlustur(ayarlar, member) {
    const { getEmoji } = require('../sistemler/tasarim/designSystem.js');
    const welcomeEmoji = getEmoji('community.welcome');
    const partyEmoji = getEmoji('community.party');
    const sablon = ayarlar.hosgeldin?.mesaj || `${welcomeEmoji} Hoş geldin {uye}! **{sunucu}** topluluğuna katıldığın için mutluyuz. ${partyEmoji}`;
    const uyeSayisi = String(member.guild?.memberCount || 1);
    return sablon
        .replace(/\{uye\}|\{user\}/gi, `${member}`)
        .replace(/\{sunucu\}|\{server\}/gi, member.guild.name)
        .replace(/\{sayi\}|\{members\}/gi, uyeSayisi)
        .slice(0, 1900);
}

function hosgeldinEmbediniOlustur(member, metin, hataFallback = false) {
    const { COLORS, getEmoji, formatDiscordTimestamp } = require('../sistemler/tasarim/designSystem.js');
    const welcomeIcon = getEmoji('community.welcome');
    const partyIcon = getEmoji('community.party');
    const usersIcon = getEmoji('ui.users');
    const embed = new EmbedBuilder()
        .setColor(hataFallback ? COLORS.WARNING : COLORS.WELCOME_TEAL)
        .setTitle(`${welcomeIcon} ${member.guild.name} — Aramıza Hoş Geldin!`)
        .setDescription(
            `${metin}\n\n` +
            `> ${usersIcon} **Güncel Üye:** \`${member.guild?.memberCount || 1}\`  •  ${partyIcon} **Hesap:** ${formatDiscordTimestamp(member.user?.createdTimestamp || Date.now(), 'R')}`
        )
        .setFooter({ text: 'Yukiora Topluluk' })
        .setTimestamp();
    const avatar = member.user?.displayAvatarURL?.({ extension: 'png', size: 256 }) || null;
    if (avatar) embed.setThumbnail(avatar);
    return embed;
}

async function hosgeldinMesajiniGonder(member, ayarlar) {
    const kanalId = ayarlar.hosgeldin?.kanalId;
    if (!kanalId) return;
    const kanal = await member.guild.channels.fetch(kanalId).catch(error => {
        console.warn('[UYARI - guildMemberAdd hoş geldin kanalı getirilemedi]', error.message);
        return null;
    });
    if (!kanal?.isTextBased()) return;

    const metin = hosgeldinMetniniOlustur(ayarlar, member);
    const allowedMentions = { users: [member.id], roles: [] };
    const gorselAktif = ayarlar.gorsel_gorunumleri?.hosgeldin === 'gorsel';
    if (!gorselAktif) {
        return kanal.send({
            embeds: [hosgeldinEmbediniOlustur(member, metin)],
            allowedMentions
        });
    }
    const avatarUrl = member.user?.displayAvatarURL?.({ extension: 'png', size: 256 }) || null;
    try {
        const sonuc = await tasarimiVarsayilanlaOlustur({
            kategori: 'hosgeldin',
            ozelJson: ayarlar.gorsel_json?.hosgeldin,
            premiumMu: true,
            avatarUrl,
            veri: {
                isim: member.displayName || member.user.globalName || member.user.username,
                avatar: avatarUrl,
                sunucuAdi: member.guild.name,
                uyeSayisi: member.guild.memberCount
            }
        });
        if (sonuc.ozelHata) {
            hatayiArkaPlandaRaporla(member, sonuc.ozelHata, 'event:guildMemberAdd:ozel-tasarim');
        }
        return kanal.send({
            content: metin,
            embeds: [],
            files: [new AttachmentBuilder(sonuc.png, { name: `hosgeldin-${member.id}.png` })],
            allowedMentions
        });
    } catch (error) {
        console.error('[HATA - events/guildMemberAdd.js:gorsel]', error);
        hatayiArkaPlandaRaporla(member, error, 'event:guildMemberAdd:gorsel-fallback');
        return kanal.send({
            embeds: [hosgeldinEmbediniOlustur(member, metin, true)],
            allowedMentions
        });
    }
}

const sonGirisler = new Map();

function isYukioraBot(member) {
    if (!member?.user?.bot) return false;
    const name = `${member.user.username || ''} ${member.user.displayName || ''} ${member.user.globalName || ''} ${member.displayName || ''}`.toLowerCase();
    return name.includes('yukiora');
}

function raidKontrol(guildId) {
    const simdi = Date.now();
    const liste = sonGirisler.get(guildId) || [];
    const guncel = liste.filter(t => simdi - t < 10_000);
    guncel.push(simdi);
    sonGirisler.set(guildId, guncel);
    return guncel.length >= 6;
}

module.exports = {
    name: Events.GuildMemberAdd,
    async execute(member) {
        const core = require('../sistemler/core/CoreManager.js');
        void core.pipeline.dispatch('guildMemberAdd', member);

        const guildId = member.guild.id;
        try {
            try {
                const SayacMotoru = require('../sistemler/sayacMotoru.js');
                void SayacMotoru.sayacGuncelle(member.guild);
            } catch {}
            const ayarlar = await db.veriyiGetir(guildId);

            // YUKİORA EKOSİSTEM BOT MUAFİYETİ:
            // İsminde "Yukiora" geçen hiçbir bot sistemler tarafından banlanmaz, kicklenmez veya engellenmez.
            const yukioraBotMu = isYukioraBot(member);
            if (yukioraBotMu) {
                console.log(`🤖 [Yukiora Ekosistem] Güvenilir Yukiora botu sunucuya katıldı, tüm güvenlik filtrelerinden muaf tutuldu: ${member.user?.tag || member.id}`);
            }

            // 0. GLOBAL KARA LİSTE KONTROLÜ (Bot sistemlerinden engellidir, sunucudan banlanmaz)
            if (!yukioraBotMu) {
                try {
                    const karaListeMotoru = require('../sistemler/guvenlik/KaraListeMotoru.js');
                    if (karaListeMotoru.karaListedeMi(member.id)) {
                        console.log(`🛡️ [Global Kara Liste] Sistemlerden yasaklı kullanıcı sunucuya girdi (Sunucudan atılmadı): ${member.user?.tag || member.id}`);
                        // Kullanıcı sunucuda kalır fakat bot otorol veya kayıt avantajı vermez
                        return;
                    }
                } catch (gbErr) {
                    console.warn('[GuildMemberAdd] Global kara liste kontrol uyarısı:', gbErr.message);
                }
            }

            // 0.1 NİCK / KULLANICI ADI GÜVENLİK DENETİMİ (Troll, cinsel, kayganlaştırıcı vb.)
            if (!yukioraBotMu) {
                try {
                    const { denetleMemberNick } = require('../sistemler/nickGuvenlikMotoru.js');
                    const nickSonuc = denetleMemberNick(member);
                    if (nickSonuc.uygunsuz) {
                        console.warn(`🛡️ [Nick Güvenlik] Uygunsuz kullanıcı adı tespit edildi: ${member.user?.tag || member.id} (${nickSonuc.alan}: ${nickSonuc.orjinal}) -> Yasaklı: ${nickSonuc.kelime}`);
                        
                        // Kullanıcıyı sunucudan derhal at (kick)
                        await member.kick(`Uygunsuz Kullanıcı Adı: ${nickSonuc.kelime}`).catch(err => {
                            console.warn('[GuildMemberAdd] Nick ihlalinde üye kicklenemedi:', err.message);
                        });

                        // 1567274974409007235 ID'li Güvenlik / Şüpheli Bildirim Kanalına gönder ve yönetimi etiketle
                        try {
                            const hedefKanal = await member.guild.channels.fetch('1567274974409007235').catch(() => null);
                            if (hedefKanal && hedefKanal.isTextBased()) {
                                const YONETIM_ROL_ID = '1538109913757384734';
                                const yonetimEtiketi = `<@&${YONETIM_ROL_ID}>`;

                                const { createSecurityAlert } = require('../sistemler/tasarim/messageFactory.js');
                                const alertPayload = createSecurityAlert({
                                    system: 'automod',
                                    threatLevel: 'YÜKSEK',
                                    eventType: 'Uygunsuz Kullanıcı Adı Engellendi',
                                    actor: `<@${member.id}> (\`${member.user.tag}\` • \`${member.id}\`)`,
                                    target: `İhlal Alanı: \`${nickSonuc.alan}\` (Kelime: \`${nickSonuc.kelime}\`)`,
                                    actionTaken: 'Sunucudan Otomatik Atıldı (Kick)',
                                    result: 'Giriş Engellendi',
                                    details: `Tespit edilen kullanıcı adı metni: \`${String(nickSonuc.orjinal || '').slice(0, 120)}\``,
                                    thumbnailUrl: member.user.displayAvatarURL?.({ dynamic: true, size: 256 }) || null
                                });

                                await hedefKanal.send({
                                    content: `${yonetimEtiketi} Uygunsuz kullanıcı adı taşıyan bir hesap tespit edilerek otomatik engellendi.`,
                                    embeds: alertPayload.embeds,
                                    allowedMentions: { parse: ['roles', 'everyone', 'users'] }
                                }).catch(() => null);
                            }
                        } catch (kanalHata) {
                            console.warn('[GuildMemberAdd] Nick ihlali log kanalına gönderilemedi:', kanalHata.message);
                        }

                        return; // Sonraki adımları durdur
                    }
                } catch (nickErr) {
                    console.warn('[GuildMemberAdd] Nick kontrol hatası:', nickErr.message);
                }
            }

            // 0.2 YUKİORA DEMİR KUBBE: 150 TOKEN & MASS RAID AKIN KALKANI
            if (!yukioraBotMu) {
                try {
                    const antiRaidMotoru = require('../sistemler/guvenlik/AntiRaidMotoru.js');
                    const raidSonuc = await antiRaidMotoru.denetle(member);
                    if (raidSonuc?.engellendi) {
                        return; // Token derhal bertaraf edildi, sunucuya kesinlikle erişemez!
                    }
                } catch (arErr) {
                    console.error('[GuildMemberAdd] AntiRaidMotoru kontrol uyarısı:', arErr.message);
                }
            }

            // 0.3 YUKİORA GATEKEEPER: HESAP YAŞI & ANTİ-ALT KALKANI
            if (!yukioraBotMu) {
                try {
                    const hesapYasiKalkani = require('../sistemler/guvenlik/HesapYasiKalkani.js');
                    const gatekeeperSonuc = await hesapYasiKalkani.denetle(member);
                    if (gatekeeperSonuc?.engellendi && (gatekeeperSonuc.aksiyon === 'kick' || gatekeeperSonuc.aksiyon === 'ban')) {
                        return; // Kullanıcı sunucudan atıldı veya banlandı, sonraki adımları durdur
                    }
                } catch (gateErr) {
                    console.warn('[GuildMemberAdd] Gatekeeper Hesap Yaşı kontrol uyarısı:', gateErr.message);
                }
            }

            // 0.5 GÜVENLİK KALKANI: ŞÜPHELİ / YENİ HESAP DENETİMİ
            if (!yukioraBotMu) {
                try {
                    const guvenlikKalkani = require('../sistemler/guvenlikKalkani.js');
                    const denetim = await guvenlikKalkani.denetleYeniUye(member);
                    if (denetim?.supheli && denetim.aksiyon === 'kick') {
                        return; // Kicklendiyse işlem durur
                    }
                } catch (gkErr) {
                    console.warn('[GuildMemberAdd] Güvenlik kalkanı uyarısı:', gkErr.message);
                }
            }

            // 1. ZIRHLI BOT KORUMASI
            if (!yukioraBotMu && member.user.bot && (ayarlar?.antiNuke?.aktif || ayarlar?.korumalar?.bot?.aktif)) {
                const audit = await auditKaydiBul(
                    member.guild,
                    AuditLogEvent.BotAdd,
                    kayit => kayit.target?.id === member.id,
                    { gecikmeMs: 650, zamanAraligiMs: 10_000 }
                );
                const izinliler = Array.isArray(ayarlar?.antiNuke?.izinliKullanicilar) ? ayarlar.antiNuke.izinliKullanicilar : [];
                if (audit?.executor && audit.executor.id !== member.guild.ownerId && !izinliler.includes(audit.executor.id)) {
                    await member.kick('Yukiora Zırhlı Koruma: Yetkisiz Bot Eklendi').catch(() => null);
                    const botLogEmbed = new EmbedBuilder()
                        .setColor('#e74c3c')
                        .setTitle(`${EMOJILER.alarm} ZIRHLI KORUMA: Yetkisiz Bot Sunucudan Atıldı!`)
                        .setDescription(`**Bot:** <@${member.id}> (${member.user.tag})\n**Ekleyen:** <@${audit.executor.id}> (${audit.executor.tag})\n**İşlem:** Bot derhal atıldı.`)
                        .setFooter({ text: 'Yukiora Tech' })
                        .setTimestamp();
                    await logGonder(member.guild, ayarlar, 'moderasyon', 'koruma', { embeds: [botLogEmbed] }).catch(() => null);
                    return;
                }
            }

            // 2. RAIDSHIELD AKIN KONTROLÜ (Kullanıcı İsteği: Kalkan otomatik açılmaz, manuel açılır)
            if (!yukioraBotMu && raidKontrol(guildId)) {
                const raidEmbed = new EmbedBuilder()
                    .setColor('#f59e0b')
                    .setTitle(`${EMOJILER.alarm} RAID UYARISI: Hızlı Giriş Akını Tespiti!`)
                    .setDescription(`Son 10 saniyede sunucuya birden fazla hesap giriş yaptı!\n\n` +
                        `${EMOJILER.kalkan || '🛡️'} **Kalkan Durumu:** Kalkan otomatik devreye girmez. Kalkanı manuel açmak için \`.kalkan ac\` veya \`.antiraid panik\` kullanabilirsiniz.`)
                    .setFooter({ text: 'Yukiora Tech • Güvenlik Kalkanı' })
                    .setTimestamp();
                await logGonder(member.guild, ayarlar, 'moderasyon', 'koruma', { embeds: [raidEmbed] }).catch(() => null);
            }

            // 3. YENİ HESAP GÜVENLİK KALKANI: 15 Günden yeni hesaplar için yetkili bilgilendirmesi
            const HESAP_GUVENLIK_SINIRI_MS = 15 * 24 * 60 * 60 * 1000;
            const hesapYasiMs = Date.now() - member.user.createdTimestamp;

            if (hesapYasiMs < HESAP_GUVENLIK_SINIRI_MS && !member.user.bot) {
                const hesapGunu = Math.floor(hesapYasiMs / (24 * 60 * 60 * 1000));
                const hesapSaati = Math.floor((hesapYasiMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
                const sebep = `Otomatik Güvenlik: Hesap 15 günden yeni (${hesapGunu} gün, ${hesapSaati} saatlik hesap)`;

                // 1567274974409007235 ID'li Güvenlik / Şüpheli Hesap Kanalına bildirim gönder ve Yönetim Ekibini etiketle
                try {
                    const hedefKanal = await member.guild.channels.fetch('1567274974409007235').catch(() => null);
                    if (hedefKanal && hedefKanal.isTextBased()) {
                        const YONETIM_ROL_ID = '1538109913757384734';
                        const yonetimEtiketi = `<@&${YONETIM_ROL_ID}>`;

                        const supheliEmbed = new EmbedBuilder()
                            .setColor('#f59e0b')
                            .setTitle(`${EMOJILER.uyari || '⚠️'} Şüpheli Yeni Hesap Katıldı! (15 Günden Yeni)`)
                            .setDescription(`Sunucuya katılan kullanıcının Discord hesabı **15 günden** daha yeni!\n\n` +
                                `${EMOJILER.rozet_uyeler || '👤'} **Kullanıcı:** <@${member.id}> (\`${member.user.tag}\`)\n` +
                                `🆔 **Kullanıcı ID:** \`${member.id}\`\n` +
                                `📅 **Hesap Açılış:** <t:${Math.floor(member.user.createdTimestamp / 1000)}:F> (<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>)\n` +
                                `${EMOJILER.yukleniyor || '⏳'} **Hesap Yaşı:** **${hesapGunu} gün, ${hesapSaati} saat** (Minimum Eşik: **15 gün**)\n` +
                                `${EMOJILER.kalkan || '🛡️'} *Kalkanı tam devreye almak için \`.kalkan ac\` yazabilirsiniz.*`)
                            .setThumbnail(member.user.displayAvatarURL?.({ dynamic: true, size: 256 }) || null)
                            .setFooter({ text: 'Yukiora Güvenlik Kalkanı • Şüpheli Hesap Takip' })
                            .setTimestamp();

                        await hedefKanal.send({
                            content: `${EMOJILER.siren || '🚨'} ${yonetimEtiketi} **DİKKAT:** Sunucuya 15 günden yeni bir hesap giriş yaptı!`,
                            embeds: [supheliEmbed],
                            allowedMentions: { parse: ['roles', 'everyone', 'users'] }
                        }).catch(() => null);
                    }
                } catch (kanalHata) {
                    console.warn('[GuildMemberAdd] 1567274974409007235 kanalına şüpheli hesap bildirimi gönderilemedi:', kanalHata.message);
                }

                const karantinaRolId = ayarlar?.karantinaRolId || '1563924211872043159';
                const karantinaRolu = member.guild.roles.cache.get(karantinaRolId)
                    || member.guild.roles.cache.find(r => /karantina|jail/i.test(r.name));

                if (karantinaRolu) {
                    try {
                        const { karantinayaAl } = require('../sistemler/karantinaMotoru.js');
                        await karantinayaAl(member, {
                            jailRoleId: karantinaRolu.id,
                            baslatanId: member.client.user.id,
                            sebep
                        });
                    } catch (karantinaHata) {
                        console.warn('[GuildMemberAdd] karantinayaAl başarısız oldu, doğrudan rol atanıyor:', karantinaHata.message);
                        await member.roles.set([karantinaRolu.id], sebep).catch(() => null);
                    }

                    // Cezalar kanalına (1535179747326435348) resmi log mesajı düşür
                    try {
                        const { cezalarKanalinaLogDusun } = require('../sistemler/cezaLogYardimcisi.js');
                        await cezalarKanalinaLogDusun({
                            guild: member.guild,
                            hedefId: member.id,
                            hedefTag: member.user.tag,
                            yetkiliId: member.client.user.id,
                            yetkiliTag: member.client.user.tag,
                            islemTuru: 'karantina',
                            sebep
                        });
                    } catch (logErr) {
                        console.warn('[GuildMemberAdd] Cezalar logu iletilemedi:', logErr.message);
                    }

                    // Kullanıcıya DM ile bilgilendirme yapmayı dene
                    await member.send({
                        embeds: [
                            new EmbedBuilder()
                                .setColor('#e74c3c')
                                .setTitle(`${EMOJILER.channel_lock || EMOJILER.shield_secure || ''} ${member.guild.name} • Güvenlik Karantinası`)
                                .setDescription(
                                    `Merhaba <@${member.id}>,\n\n` +
                                    `Sunucumuzun güvenlik politikası gereği, açılış tarihi **14 günden daha yeni** olan hesaplar otomatik olarak karantinaya alınmaktadır.\n` +
                                    `Hesap yaşınız: **${hesapGunu} gün** (Minimum sınır: **14 gün**)\n\n` +
                                    `Hesabınızı doğrulamak veya yetkililerimizle görüşmek için sunucu içi destek sistemini kullanabilirsiniz.`
                                )
                                .setFooter({ text: 'Yukiora Tech' })
                                .setTimestamp()
                        ]
                    }).catch(() => null);
                }

                // Sunucuya normal girişini durdur (otorol ve hoş geldin mesajı verilmesin!)
                return;
            }

            if (ayarlar?.hosgeldin) {
                await otorolleriVer(member, ayarlar);
                try {
                    await hosgeldinMesajiniGonder(member, ayarlar);
                } catch (error) {
                    console.error('[HATA - events/guildMemberAdd.js:hosgeldin-gonderim]', error);
                    hatayiArkaPlandaRaporla(member, error, 'event:guildMemberAdd:hosgeldin-gonderim');
                }
            }

            await tagRolunuEsitle(member, ayarlar);
            if (!logKanalIdGetir(ayarlar, 'uye', 'giris_cikis')) return;
            let davetEdenBilgisi = 'Davet bilgisi kesin olarak eşleştirilemedi.';
            if (member.user.bot) {
                const audit = await auditKaydiBul(
                    member.guild,
                    AuditLogEvent.BotAdd,
                    kayit => kayit.target?.id === member.id,
                    { gecikmeMs: 650, zamanAraligiMs: 10_000 }
                );
                davetEdenBilgisi = audit?.executor
                    ? `Ekleyen Yetkili: <@${audit.executor.id}> (${audit.executor.tag})`
                    : 'Botu ekleyen yetkili audit kaydından belirlenemedi.';
            }
            const logEmbed = new EmbedBuilder()
                .setColor('#38bdf8')
                .setAuthor({ name: '❄️ Yeni Bir Üye Katıldı!', iconURL: member.user?.displayAvatarURL?.() || undefined })
                .setDescription(`**Üye:** <@${member.id}> (${member.user.tag})\n**Hesap Kuruluş:** <t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`)
                .addFields(
                    { name: 'Davet Bilgisi', value: davetEdenBilgisi },
                    { name: 'Sunucu Üye Sayısı', value: `Toplam **${member.guild.memberCount}** kişi olduk.` }
                )
                .setFooter({ text: 'Yukiora Tech • ❄️ Yılbaşı Özel' })
                .setTimestamp();
            await logGonder(member.guild, ayarlar, 'uye', 'giris_cikis', { embeds: [logEmbed] });

            try {
                const { broadcastEvent } = require('../dashboard/server.js');
                broadcastEvent('member_join', {
                    user: member.user.tag,
                    userId: member.id,
                    guildName: member.guild.name,
                    totalMembers: member.guild.memberCount
                });
            } catch {}
        } catch (error) {
            console.error('[HATA - events/guildMemberAdd.js]', error);
            hatayiArkaPlandaRaporla(member, error, 'event:guildMemberAdd');
            return null;
        }
    }
};

module.exports.hosgeldinMetniniOlustur = hosgeldinMetniniOlustur;
module.exports.hosgeldinEmbediniOlustur = hosgeldinEmbediniOlustur;
