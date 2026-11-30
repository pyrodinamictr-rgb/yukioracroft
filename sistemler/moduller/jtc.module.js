'use strict';

const { ChannelType, PermissionFlagsBits, OverwriteType } = require('discord.js');
const db = require('../veritabani.js');

/**
 * Yukiora - JTC (Join-to-Create) Profesyonel Geçici Ses Odası Modülü
 * Kullanıcı "Oda Oluştur" kanalına girdiğinde anında özel oda oluşturup taşır.
 * Kanalda kimse kalmadığında kanalı anında silerek sunucuyu tertemiz tutar.
 * Arka planda periyodik hayalet oda temizleyicisi çalışır.
 */

const ODA_OLUSTURMA_ISIMLERI = [
    'oda oluştur',
    'oda olustur',
    'ses oluştur',
    'ses olustur',
    'join to create',
    'jtc',
    '[+] oda oluştur',
    '[+] oda olustur'
];

// O(1) arama performansı için bellek içi önbellek
const aktifGeciciKanallar = new Set();
const silinmekteOlanlar = new Set();
const odaSahipleri = new Map(); // channelId -> sahipId
const sonZilIstekleri = new Map(); // `${channelId}:${memberId}` -> timestamp
let periyodikTemizleyiciBaslatildi = false;

async function geciciOdaKontrolEtVeSil(channel) {
    if (!channel || !channel.id) return;
    const channelId = channel.id;

    if (silinmekteOlanlar.has(channelId)) return;

    // Kanal geçici oda mı kontrol et
    let isTemp = aktifGeciciKanallar.has(channelId);
    if (!isTemp) {
        try {
            const [rows] = await db.pool.query('SELECT 1 FROM gecici_ses_kanallari WHERE channel_id = ?', [channelId]);
            if (rows && rows.length > 0) {
                isTemp = true;
                aktifGeciciKanallar.add(channelId);
            }
        } catch {}
    }

    if (!isTemp) return;

    silinmekteOlanlar.add(channelId);

    // Discord gateway durumunun oturması için 1.5 saniye bekle ve kontrol et
    setTimeout(async () => {
        try {
            const guild = channel.guild;
            if (!guild) return;

            const guncelKanal = await guild.channels.fetch(channelId).catch(() => null);
            if (!guncelKanal) {
                aktifGeciciKanallar.delete(channelId);
                await db.pool.query('DELETE FROM gecici_ses_kanallari WHERE channel_id = ?', [channelId]).catch(() => null);
                return;
            }

            const insanSayisi = guncelKanal.members ? (
                typeof guncelKanal.members.filter === 'function'
                    ? guncelKanal.members.filter(m => !m.user?.bot).size
                    : [...guncelKanal.members.values()].filter(m => !m.user?.bot).length
            ) : 0;
            if (insanSayisi === 0) {
                // Oda kapanmadan önce mevcut izin ve ayarları kullanıcının hafızasına kaydet
                try {
                    const [sahipRows] = await db.pool.query('SELECT sahip_id FROM gecici_ses_kanallari WHERE channel_id = ?', [channelId]);
                    if (sahipRows && sahipRows.length > 0 && sahipRows[0].sahip_id) {
                        const ozelOdaHafiza = require('../ozelOdaHafizaMotoru.js');
                        await ozelOdaHafiza.kanaldanHafizayaKaydet(guncelKanal, sahipRows[0].sahip_id);
                    }
                } catch (hafizaErr) {
                    console.warn('[JTC] Kapanan oda hafızaya kaydedilirken uyarı:', hafizaErr.message);
                }

                aktifGeciciKanallar.delete(channelId);
                odaSahipleri.delete(channelId);
                await db.pool.query('DELETE FROM gecici_ses_kanallari WHERE channel_id = ?', [channelId]).catch(() => null);
                await guncelKanal.delete('JTC: Odada kimse kalmadığı için otomatik silindi.').catch(err => {
                    if (err.code !== 10003 && !err.message?.includes('Unknown Channel')) {
                        console.warn(`[JTC] Oda silinirken hata (${channelId}):`, err.message);
                    }
                });
                console.log(`[JTC] Boşalan geçici oda silindi: ${guncelKanal.name} (${channelId})`);
            }
        } catch (err) {
            console.warn('[JTC] geciciOdaKontrolEtVeSil hata:', err.message);
        } finally {
            silinmekteOlanlar.delete(channelId);
        }
    }, 1500).unref();
}

async function bosGeciciOdalariTemizle(client) {
    if (!client?.guilds?.cache) return;
    try {
        const [rows] = await db.pool.query('SELECT guild_id, channel_id, sahip_id FROM gecici_ses_kanallari');
        for (const row of rows) {
            aktifGeciciKanallar.add(row.channel_id);
            if (row.sahip_id) odaSahipleri.set(row.channel_id, row.sahip_id);
            const guild = client.guilds.cache.get(row.guild_id);
            if (!guild) continue;

            const channel = await guild.channels.fetch(row.channel_id).catch(() => null);
            if (!channel) {
                aktifGeciciKanallar.delete(row.channel_id);
                odaSahipleri.delete(row.channel_id);
                await db.pool.query('DELETE FROM gecici_ses_kanallari WHERE channel_id = ?', [row.channel_id]).catch(() => null);
                continue;
            }

            const insanSayisi = channel.members ? (
                typeof channel.members.filter === 'function'
                    ? channel.members.filter(m => !m.user?.bot).size
                    : [...channel.members.values()].filter(m => !m.user?.bot).length
            ) : 0;
            if (insanSayisi === 0) {
                aktifGeciciKanallar.delete(row.channel_id);
                odaSahipleri.delete(row.channel_id);
                await db.pool.query('DELETE FROM gecici_ses_kanallari WHERE channel_id = ?', [row.channel_id]).catch(() => null);
                await channel.delete('JTC Süpürücü: Boş kalan geçici oda temizlendi.').catch(() => null);
                console.log(`[JTC Süpürücü] Boş geçici oda silindi: ${channel.name} (${row.channel_id})`);
            }
        }
    } catch (err) {
        console.warn('[JTC Süpürücü] Denetim hatası:', err.message);
    }
}

async function uyeOzelOdaMuafMi(guild, member) {
    if (!guild || !member || member.user?.bot) return false;
    try {
        const ayarlar = (await db.veriyiGetir(guild.id)) || {};
        const jtc = ayarlar.jtc || {};
        const muafUsers = Array.isArray(jtc.muafKullanicilar) ? jtc.muafKullanicilar.map(String) : [];
        if (muafUsers.includes(String(member.id))) return true;

        const muafRoles = Array.isArray(jtc.muafRoller) ? jtc.muafRoller.map(String) : [];
        if (muafRoles.length > 0 && member.roles?.cache) {
            for (const roleId of muafRoles) {
                if (member.roles.cache.has(roleId)) return true;
            }
        }
    } catch {}
    return false;
}

async function geciciOdaMi(channelId) {
    if (!channelId) return false;
    if (aktifGeciciKanallar.has(channelId)) return true;
    try {
        const [rows] = await db.pool.query('SELECT sahip_id FROM gecici_ses_kanallari WHERE channel_id = ?', [channelId]);
        if (rows && rows.length > 0) {
            aktifGeciciKanallar.add(channelId);
            if (rows[0].sahip_id) odaSahipleri.set(channelId, rows[0].sahip_id);
            return true;
        }
    } catch {}
    return false;
}

async function ozelOdaGuvenlikKontrolu(newChannel, member, guild) {
    if (!newChannel || !member || member.user?.bot) return;

    let sahipId = odaSahipleri.get(newChannel.id);
    if (!sahipId) {
        try {
            const [rows] = await db.pool.query('SELECT sahip_id FROM gecici_ses_kanallari WHERE channel_id = ?', [newChannel.id]);
            if (rows && rows.length > 0) {
                sahipId = rows[0].sahip_id;
                odaSahipleri.set(newChannel.id, sahipId);
            }
        } catch {}
    }

    // Eğer odaya giren kişi oda sahibi ise engelleme
    if (!sahipId || String(member.id) === String(sahipId)) return;

    // Dashboard üzerinden tanımlanan muaf rol / kullanıcı ID'si ise zil & kilit kalkanından muaf tut
    if (await uyeOzelOdaMuafMi(guild, member)) return;

    const ayarlar = (await db.veriyiGetir(guild.id)) || {};
    const zilAktif = ayarlar.jtc?.zilAktif !== false;

    // Kilit ve limit durumunu kontrol et
    const everyoneOv = newChannel.permissionOverwrites?.cache?.get(guild.id);
    const isLocked = Boolean(everyoneOv?.deny?.has(PermissionFlagsBits.Connect));
    const humanMembersCount = newChannel.members ? (
        typeof newChannel.members.filter === 'function'
            ? newChannel.members.filter(m => !m.user?.bot).size
            : [...newChannel.members.values()].filter(m => !m.user?.bot).length
    ) : 0;
    const limitDolu = newChannel.userLimit > 0 && humanMembersCount > newChannel.userLimit;

    const memberOv = newChannel.permissionOverwrites?.cache?.get(member.id);
    const isBlocked = Boolean(memberOv?.deny?.has(PermissionFlagsBits.Connect));
    const hasMemberAllow = Boolean(memberOv?.allow?.has(PermissionFlagsBits.Connect));

    // Rol bazlı özel izin kontrolü
    let hasRoleAllow = false;
    for (const [ovId, ov] of newChannel.permissionOverwrites?.cache?.entries?.() || []) {
        if (ovId !== guild.id && member.roles.cache.has(ovId)) {
            if (ov.allow?.has(PermissionFlagsBits.Connect)) {
                hasRoleAllow = true;
                break;
            }
        }
    }

    // Hafıza motoru kontrolü
    let isMemoryAllowed = false;
    let isMemoryBlocked = false;
    try {
        const ozelOdaHafiza = require('../ozelOdaHafizaMotoru.js');
        const hafiza = await ozelOdaHafiza.hafizadanGetir(guild.id, sahipId);
        if (hafiza?.izinli_uyeler && Array.isArray(hafiza.izinli_uyeler) && hafiza.izinli_uyeler.includes(member.id)) {
            isMemoryAllowed = true;
        }
        if (hafiza?.engelli_uyeler && Array.isArray(hafiza.engelli_uyeler) && hafiza.engelli_uyeler.includes(member.id)) {
            isMemoryBlocked = true;
        }
    } catch {}

    const explicitAllow = hasMemberAllow || hasRoleAllow || isMemoryAllowed;

    // 1. Kesin engelli kullanıcı (oda sahibi tarafından reddedilmiş/atılmış) ise her durumda çıkar
    if ((isBlocked || isMemoryBlocked) && !explicitAllow) {
        await member.voice?.disconnect('Özel oda gizlilik kalkanı: Bu odaya giriş izniniz bulunmuyor.').catch(() => null);
        return;
    }

    // 2. Oda kilitli veya kişi sınırı dolu ise VE üyenin açık izni yoksa: çıkar + (açıksa) kapı zili gönder!
    // NOT: Kalıcı Connect:false overwrite YAZMA; aksi halde oda sahibi kilidi açtığında üye hala engelli kalır!
    if ((isLocked || limitDolu) && !explicitAllow) {
        await member.voice?.disconnect(
            limitDolu
                ? 'Özel oda gizlilik kalkanı: Bu odanın kişi sınırı doludur.'
                : 'Özel oda gizlilik kalkanı: Bu oda kilitlidir ve oda sahibinin izni olmadan giriş yapamazsınız.'
        ).catch(() => null);

        if (!zilAktif) return;

        // 3. SPAM ÖNLEME & KAPI ZİLİ BİLDİRİMİ GÖNDER
        const zilKey = `${newChannel.id}:${member.id}`;
        const sonZaman = sonZilIstekleri.get(zilKey) || 0;
        const simdi = Date.now();

        if (simdi - sonZaman > 15000) { // 15 saniyede en fazla 1 kez kart gönder
            sonZilIstekleri.set(zilKey, simdi);

            const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
            const { EMOJILER, btnEmoji } = require('../emojiler.js');

            const zilEmbed = new EmbedBuilder()
                .setColor('#FFA500')
                .setTitle(`${EMOJILER.kalkan || '🛡️'} Özel Oda Güvenlik Kalkanı • Kapı Zili`)
                .setDescription(
                    `> ${EMOJILER.rozet_uyeler || '👤'} **Giriş Yapmak İsteyen:** <@${member.id}> (\`${member.user.tag}\`)\n` +
                    `> ${EMOJILER.kilit || '🔒'} **Güvenlik Müdahalesi:** Oda kilitli olduğu için kullanıcı **otomatik olarak sesten çıkarıldı** ve girişi kilitlendi.\n` +
                    `> ${EMOJILER.zil || '🔔'} **Durum:** Kullanıcı odana girmek istiyor!\n\n` +
                    `${EMOJILER.tac || '👑'} **Oda Sahibi:** Aşağıdaki butonları kullanarak bu kullanıcının odaya girmesine izin verebilirsiniz.`
                )
                .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
                .setFooter({ text: 'Yukiora Gizlilik Kalkanı • Yalnızca oda sahibi karar verebilir' })
                .setTimestamp();

            const zilButonlar = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`ozeloda_kapi_onayla_${newChannel.id}_${member.id}`)
                    .setLabel('Giriş İzni Ver & Çek')
                    .setEmoji(btnEmoji(EMOJILER.onay || '✅'))
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`ozeloda_kapi_reddet_${newChannel.id}_${member.id}`)
                    .setLabel('Reddet & Engelle')
                    .setEmoji(btnEmoji(EMOJILER.ret || '❌'))
                    .setStyle(ButtonStyle.Danger)
            );

            await newChannel.send({
                content: `${EMOJILER.zil || '🔔'} <@${member.id}> odana girmeye çalıştı ve güvenlik kalkanı tarafından durduruldu!`,
                embeds: [zilEmbed],
                components: [zilButonlar]
            }).catch(err => {
                if (err?.code !== 10003 && !err?.message?.includes('Unknown Channel')) {
                    console.warn('[JTC Kalkan] Odaya zil bildirimi gönderilemedi:', err.message);
                }
            });

            // Kullanıcıya DM bildirimi gönder
            await member.send({
                embeds: [
                    new EmbedBuilder()
                        .setColor('#ED4245')
                        .setTitle(`${EMOJILER.kilit || '🔒'} Özel Oda Kilitli • İzin Talebiniz İletildi`)
                        .setDescription(
                            `**${guild.name}** sunucusundaki <#${newChannel.id}> odası kilitlidir ve gizlilik kalkanı aktiftir.\n\n` +
                            `> ${EMOJILER.kalkan || '🛡️'} Oda sahibinin izni bulunmadığı için sesten otomatik olarak çıkarıldınız.\n` +
                            `> ${EMOJILER.zil || '🔔'} Giriş talebiniz oda sahibine (<@${sahipId}>) iletildi. Oda sahibi izin verirse odaya katılabileceksiniz.`
                        )
                        .setFooter({ text: 'Yukiora Tech • Ses Odası Gizlilik Sistemi' })
                        .setTimestamp()
                ]
            }).catch(() => null);
        }
    }
}

module.exports = {
    id: 'jtc',
    name: 'Geçici Özel Ses Odaları (JTC)',
    version: '1.2.0',
    priority: 40,
    enabled: true,

    async onInit(core) {
        // Özel oda hafıza tablosunu hazırla
        try {
            const ozelOdaHafiza = require('../ozelOdaHafizaMotoru.js');
            await ozelOdaHafiza.tabloyuHazirla();
        } catch (hErr) {
            console.warn('[JTC Modülü] Hafıza tablosu hazırlık uyarısı:', hErr.message);
        }

        // Bot açılışında veritabanındaki kayıtları önbelleğe al
        try {
            const [rows] = await db.pool.query('SELECT guild_id, channel_id, sahip_id FROM gecici_ses_kanallari');
            for (const row of rows) {
                aktifGeciciKanallar.add(row.channel_id);
                if (row.sahip_id) odaSahipleri.set(row.channel_id, row.sahip_id);
            }
            console.log(`[JTC Modülü] ${aktifGeciciKanallar.size} adet aktif geçici oda hafızaya alındı.`);
        } catch (err) {
            console.warn('[JTC Modülü] Başlangıç önbellek yükleme uyarısı:', err.message);
        }
    },

    events: {
        async ready(client, core) {
            // Başlangıçta boş kalmış eski geçici kanalları temizle
            await bosGeciciOdalariTemizle(client);

            // Periyodik süpürücüyü başlat (Her 30 saniyede bir boş kalan odaları temizler)
            if (!periyodikTemizleyiciBaslatildi) {
                periyodikTemizleyiciBaslatildi = true;
                setInterval(() => {
                    void bosGeciciOdalariTemizle(client);
                }, 30 * 1000).unref();
            }
        },

        async voiceStateUpdate(oldState, newState, core) {
            const guild = newState.guild || oldState.guild;
            const member = newState.member || oldState.member;
            if (!guild || !member || member.user.bot) return;

            const oldChannel = oldState.channel;
            const newChannel = newState.channel;

            // 1. Durum: Kullanıcı bir kanaldan ayrıldı veya başka kanala geçti -> Eski kanal geçici ve boş mu?
            if (oldChannel && oldChannel.id !== newChannel?.id) {
                void geciciOdaKontrolEtVeSil(oldChannel);
            }

            // 2. Durum: Kullanıcı Oda Oluşturma tetikleyici kanalına girdi mi?
            if (newChannel) {
                const ayarlar = (await db.veriyiGetir(guild.id)) || {};
                const tetikleyiciId = ayarlar.jtc?.lobiKanalId || ayarlar.ozeloda_kanal_id || ayarlar.kurulum_kayitlari?.ozeloda?.kanalIds?.[0];
                const kanalAdi = newChannel.name.toLowerCase();
                const normalizeIsim = kanalAdi.replace(/[^a-z0-9ğüşıöç]/gi, ' ').replace(/\s+/g, ' ').trim();
                const tetikleyiciMi = ayarlar.jtc?.aktif !== false && (
                    (tetikleyiciId && newChannel.id === tetikleyiciId)
                    || ODA_OLUSTURMA_ISIMLERI.some(isim => kanalAdi.includes(isim) || normalizeIsim.includes(isim))
                );

                if (tetikleyiciMi) {
                    const karaListeMotoru = require('../guvenlik/KaraListeMotoru.js');
                    if (karaListeMotoru.karaListedeMi(member.id)) {
                        await member.voice?.disconnect('Yukiora Kara Liste: Bot sistemlerine erişim engellendi.').catch(() => null);
                        return;
                    }

                    const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
                    if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageChannels) || !botMember.permissions.has(PermissionFlagsBits.MoveMembers)) {
                        return; // Bot yetkisi yoksa sessizce çık
                    }

                    try {
                        const sahipAdi = member.displayName || member.user.username;
                        const sablon = String(ayarlar.jtc?.isimSablonu || '').trim();
                        const varsayilanKanalAdi = sablon ? sablon.replace(/\{user\}/gi, sahipAdi).slice(0, 95) : `${sahipAdi}'in Odası`;
                        const varsayilanLimit = Math.min(99, Math.max(0, Number(ayarlar.ozeloda_limit) || 0));
                        const hedefKategori = ayarlar.jtc?.kategoriId || newChannel.parentId || null;

                        // Hafıza Motorundan kullanıcının önceki izin ve yapılandırmasını getir
                        const ozelOdaHafiza = require('../ozelOdaHafizaMotoru.js');
                        const hafizaVerisi = await ozelOdaHafiza.hafizadanGetir(guild.id, member.id);
                        const yapilandirma = ozelOdaHafiza.odaYapilandirmasiniDerle(
                            guild,
                            member,
                            botMember,
                            hafizaVerisi,
                            varsayilanKanalAdi,
                            varsayilanLimit,
                            { roles: ayarlar.jtc?.muafRoller || [], users: ayarlar.jtc?.muafKullanicilar || [] }
                        );

                        // Yeni geçici ses kanalını hafıza izinleriyle oluştur (Hata durumunda güvenli yedek izinler)
                        let yeniKanal = null;
                        try {
                            yeniKanal = await guild.channels.create({
                                name: yapilandirma.kanalAdi,
                                type: ChannelType.GuildVoice,
                                parent: hedefKategori,
                                userLimit: yapilandirma.userLimit,
                                permissionOverwrites: yapilandirma.permissionOverwrites,
                                reason: `JTC: ${member.user.tag} için geçici özel oda oluşturuldu${yapilandirma.hafizaUygulandi ? ' (Hafıza izinleri yüklendi)' : ''}.`
                            });
                        } catch (createErr) {
                            console.warn('[JTC Modülü] Özel izinlerle kanal açılamadı, varsayılan izinlerle oluşturuluyor:', createErr.message);
                            yeniKanal = await guild.channels.create({
                                name: yapilandirma.kanalAdi || `${sahipAdi}'in Odası`,
                                type: ChannelType.GuildVoice,
                                parent: hedefKategori,
                                userLimit: yapilandirma.userLimit || 0,
                                permissionOverwrites: [
                                    {
                                        id: guild.id,
                                        type: OverwriteType?.Role ?? 0,
                                        allow: [PermissionFlagsBits.Speak, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel]
                                    },
                                    {
                                        id: member.id,
                                        type: OverwriteType?.Member ?? 1,
                                        allow: [
                                            PermissionFlagsBits.ManageChannels,
                                            PermissionFlagsBits.MoveMembers,
                                            PermissionFlagsBits.MuteMembers,
                                            PermissionFlagsBits.DeafenMembers,
                                            PermissionFlagsBits.Connect,
                                            PermissionFlagsBits.Speak,
                                            PermissionFlagsBits.ViewChannel,
                                            PermissionFlagsBits.SendMessages,
                                            PermissionFlagsBits.ReadMessageHistory
                                        ]
                                    },
                                    {
                                        id: botMember.id,
                                        type: OverwriteType?.Member ?? 1,
                                        allow: [
                                            PermissionFlagsBits.ManageChannels,
                                            PermissionFlagsBits.ManageRoles,
                                            PermissionFlagsBits.MoveMembers,
                                            PermissionFlagsBits.ViewChannel,
                                            PermissionFlagsBits.Connect,
                                            PermissionFlagsBits.Speak,
                                            PermissionFlagsBits.SendMessages,
                                            PermissionFlagsBits.ReadMessageHistory
                                        ]
                                    }
                                ],
                                reason: `JTC: ${member.user.tag} için geçici özel oda (güvenli mod) oluşturuldu.`
                            });
                        }

                        // Belleğe ve veritabanına kaydet
                        aktifGeciciKanallar.add(yeniKanal.id);
                        odaSahipleri.set(yeniKanal.id, member.id);
                        await db.pool.query(
                            'INSERT INTO gecici_ses_kanallari (guild_id, channel_id, sahip_id) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE sahip_id = VALUES(sahip_id)',
                            [guild.id, yeniKanal.id, member.id]
                        ).catch(err => console.warn('[JTC] DB kayıt uyarısı:', err.message));

                        // Yeni odanın canlı durumunu hafıza motoruna anında senkronize et
                        await ozelOdaHafiza.kanaldanHafizayaKaydet(yeniKanal, member.id);

                        // Kullanıcıyı yeni odaya taşı
                        try {
                            await member.voice.setChannel(yeniKanal);
                        } catch {
                            // Taşıma başarısız olursa (örneğin kullanıcı kanaldan o anda çıktıysa) odayı hemen sil
                            setTimeout(() => {
                                void geciciOdaKontrolEtVeSil(yeniKanal);
                            }, 1000).unref();
                        }

                        // Odanın entegre sesli metin sohbetine yönetim masasını gönder
                        try {
                            const { panelEmbediOlustur, panelButonlariOlustur } = require('../paneller/ozelOdaPaneli.js');
                            const { EMOJILER } = require('../emojiler.js');
                            const embed = panelEmbediOlustur(yeniKanal, member);
                            const butonlar = panelButonlariOlustur(yeniKanal);

                            // Hafıza durum özeti
                            const hafizaOzeti = [];
                            if (hafizaVerisi?.kilitli) hafizaOzeti.push('Kapı Kilitli');
                            if (hafizaVerisi?.gizli) hafizaOzeti.push('Hayalet Modu');
                            if (hafizaVerisi?.kisi_limiti > 0) hafizaOzeti.push(`${hafizaVerisi.kisi_limiti} Kişi Sınırı`);
                            if (hafizaVerisi?.izinli_uyeler?.length > 0) hafizaOzeti.push(`${hafizaVerisi.izinli_uyeler.length} Özel İzinli Üye`);
                            if (hafizaVerisi?.engelli_uyeler?.length > 0) hafizaOzeti.push(`${hafizaVerisi.engelli_uyeler.length} Engelli Üye`);

                            const hafizaNotu = yapilandirma.hafizaUygulandi && hafizaOzeti.length > 0
                                ? `\n> 💾 **Hafıza Devrede:** Önceki oda ayarların ve izinlerin otomatik olarak yüklendi! (\`${hafizaOzeti.join(' • ')}\`)`
                                : '';

                            await yeniKanal.send({
                                content: `${EMOJILER.parilti} Selam <@${member.id}>! Özel ses odan başarıyla hazırlandı.${hafizaNotu}\nOdanı aşağıdaki kontrol panelinden anında yönetebilirsin:`,
                                embeds: [embed],
                                components: butonlar
                            });
                        } catch (msgErr) {
                            if (msgErr?.code !== 10003 && !msgErr?.message?.includes('Unknown Channel')) {
                                console.warn('[JTC Modülü] Ses kanalı içine yönetim masası gönderilemedi:', msgErr.message);
                            }
                        }
                    } catch (err) {
                        console.error('[JTC Modülü] Yeni oda oluşturma hatası:', err.message);
                    }
                } else if (oldChannel?.id !== newChannel.id && await geciciOdaMi(newChannel.id)) {
                    // 3. Durum: Kullanıcı mevcut bir geçici özel odaya katıldı (Yetkili & Gizlilik Kalkanı Kontrolü)
                    await ozelOdaGuvenlikKontrolu(newChannel, member, guild);
                }
            }
        }
    }
};

module.exports.aktifGeciciKanallar = aktifGeciciKanallar;
module.exports.odaSahipleri = odaSahipleri;
module.exports.uyeOzelOdaMuafMi = uyeOzelOdaMuafMi;
module.exports.geciciOdaKontrolEtVeSil = geciciOdaKontrolEtVeSil;
module.exports.bosGeciciOdalariTemizle = bosGeciciOdalariTemizle;
