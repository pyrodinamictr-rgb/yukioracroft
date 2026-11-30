const yanitSozlesmesi = require('../interactionGuvenligi.js');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ChannelType, AuditLogEvent, PermissionFlagsBits } = require('discord.js');
const { randomUUID } = require('node:crypto');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');
const { raporla } = require('../hataYoneticisi.js');

const nukeHafiza = new Map();
const islenmisDenetimKayitlari = new Map();

function sayiyiSinirla(deger, varsayilan, min, max) {
    const sayi = Number(deger);
    return Number.isFinite(sayi) ? Math.min(max, Math.max(min, Math.floor(sayi))) : varsayilan;
}

function denetimKaydiIslendiMi(guildId, kayitId) {
    const anahtar = `${guildId}:${kayitId}`;
    const simdi = Date.now();

    for (const [anahtar, bitis] of islenmisDenetimKayitlari) {
        if (bitis <= simdi) islenmisDenetimKayitlari.delete(anahtar);
    }

    if (islenmisDenetimKayitlari.has(anahtar)) return true;
    islenmisDenetimKayitlari.set(anahtar, simdi + 30000);
    return false;
}

async function hedefeAitDenetimKaydiBul(guild, auditLogTurleri, hedefId) {
    if (!guild || !guild.client?.guilds?.cache?.has(guild.id)) return null;
    const botMember = guild.members?.me || await guild.members?.fetchMe().catch(() => null);
    if (!botMember || !botMember.permissions?.has(PermissionFlagsBits.ViewAuditLog)) return null;

    const turler = Array.isArray(auditLogTurleri) ? auditLogTurleri : [auditLogTurleri];
    try {
        const kayitlar = await Promise.all(turler.map(async type => {
            const logs = await guild.fetchAuditLogs({ limit: 8, type }).catch(() => null);
            return logs ? [...logs.entries.values()] : [];
        }));

        return kayitlar
            .flat()
            .filter(kayit => {
                const kayitHedefi = kayit.target?.id || kayit.targetId;
                return (!hedefId || kayitHedefi === hedefId)
                    && Date.now() - kayit.createdTimestamp >= 0
                    && Date.now() - kayit.createdTimestamp < 15000;
            })
            .sort((a, b) => b.createdTimestamp - a.createdTimestamp)[0] || null;
    } catch {
        return null;
    }
}

async function yedekOlustur(guild, olusturanId, onEk = 'YED') {
    if (guild === null || guild === undefined) throw new TypeError('Yedeklenecek sunucu bulunamadı.');
    if (guild.roles === null || guild.roles === undefined) throw new TypeError('Sunucu rol yöneticisi bulunamadı.');
    if (guild.roles.cache === null || guild.roles.cache === undefined) throw new TypeError('Sunucu rol önbelleği hazır değil.');
    if (guild.channels === null || guild.channels === undefined) throw new TypeError('Sunucu kanal yöneticisi bulunamadı.');
    if (guild.channels.cache === null || guild.channels.cache === undefined) throw new TypeError('Sunucu kanal önbelleği hazır değil.');

    const rolCache = guild.roles.cache;
    const kanalCache = guild.channels.cache;
    const roller = [...rolCache.values()]
        .filter(rol => !rol.managed && rol.id !== guild.id)
        .sort((a, b) => a.position - b.position)
        .map(rol => ({
            id: rol.id,
            isim: rol.name,
            renk: rol.hexColor,
            hoist: rol.hoist,
            mentionable: rol.mentionable,
            yetkiler: rol.permissions.bitfield.toString(),
            pozisyon: rol.position
        }));

    const kanallar = [...kanalCache.values()]
        .sort((a, b) => a.rawPosition - b.rawPosition)
        .map(kanal => {
            if (kanal === null || kanal === undefined) throw new TypeError('Kanal önbelleğinde geçersiz kayıt bulundu.');
            if (kanal.permissionOverwrites === null || kanal.permissionOverwrites === undefined) {
                throw new TypeError(`${kanal.id} kanalının izin yöneticisi bulunamadı.`);
            }
            if (kanal.permissionOverwrites.cache === null || kanal.permissionOverwrites.cache === undefined) {
                throw new TypeError(`${kanal.id} kanalının izin önbelleği hazır değil.`);
            }

            return {
                id: kanal.id,
                isim: kanal.name,
                tip: kanal.type,
                parentId: kanal.parentId,
                kategori: kanal.parent?.name || null,
                nsfw: Boolean(kanal.nsfw),
                konu: kanal.topic || null,
                bitrate: kanal.bitrate || null,
                userLimit: kanal.userLimit || null,
                rateLimitPerUser: kanal.rateLimitPerUser || null,
                izinler: [...kanal.permissionOverwrites.cache.values()].map(izin => ({
                    id: izin.id,
                    type: izin.type,
                    hedefIsim: izin.type === 0 ? (izin.id === guild.id ? 'everyone' : rolCache.get(izin.id)?.name || null) : null,
                    allow: izin.allow.bitfield.toString(),
                    deny: izin.deny.bitfield.toString()
                }))
            };
        });

    const yedekId = `${onEk}-${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    await db.pool.execute(
        'INSERT INTO sunucu_yedekleri (yedek_id, guild_id, olusturan_id, veri) VALUES (?, ?, ?, ?)',
        [yedekId, guild.id, olusturanId, JSON.stringify({ surum: 2, roller, kanallar })]
    );
    return yedekId;
}

function yedegiDogrula(veri) {
    return veri
        && typeof veri === 'object'
        && Array.isArray(veri.roller)
        && Array.isArray(veri.kanallar)
        && veri.roller.every(rol => rol && typeof rol.isim === 'string' && rol.yetkiler !== undefined)
        && veri.kanallar.every(kanal => kanal && typeof kanal.isim === 'string' && Number.isInteger(kanal.tip));
}

module.exports = {
    async korumaIsle(guild, client, islemTuru, auditLogType, hedefId = null) {
        if (!guild) return;
        const ayarlar = await db.veriyiGetir(guild.id);
        if (!ayarlar?.antiNuke?.aktif) return;

        setTimeout(async () => {
            let tetikleyenId = null;
            try {
                const log = await hedefeAitDenetimKaydiBul(guild, auditLogType, hedefId);
                if (!log) return;

                const { executor, createdTimestamp } = log;
                tetikleyenId = executor?.id || null;
                const izinliKullanicilar = Array.isArray(ayarlar.antiNuke.izinliKullanicilar)
                    ? ayarlar.antiNuke.izinliKullanicilar
                    : [];

                const WhitelistMotoru = require('../whitelistMotoru.js');
                if (WhitelistMotoru.isDeveloper(executor.id)) return;
                const wlMuaf = await WhitelistMotoru.guvenlikMuafMi(guild.id, { id: executor.id, guild }, 'antinuke');
                if (wlMuaf) return;

                // Yukiora ekosistemindeki kardeş botlar (Örn: Yukiora Music vb.) Anti-Nuke korumasından tam muaftır
                const executorAdi = `${executor.username || ''} ${executor.globalName || ''}`.toLowerCase();
                if (executor.bot && executorAdi.includes('yukiora')) return;

                if (!executor || executor.id === client.user.id || executor.id === guild.ownerId || izinliKullanicilar.includes(executor.id)) return;
                if (Date.now() - createdTimestamp > 15000 || denetimKaydiIslendiMi(guild.id, log.id)) return;

                const maxIslem = sayiyiSinirla(ayarlar.antiNuke.limit, 3, 2, 20);
                const zamanAraligi = sayiyiSinirla(ayarlar.antiNuke.pencereMs, 10000, 1000, 60000);
                const simdi = Date.now();
                for (const [anahtar, veri] of nukeHafiza) {
                    if (simdi - veri.ilkIslem > 60000) nukeHafiza.delete(anahtar);
                }
                const hafizaAnahtari = `${guild.id}-${executor.id}`;
                let yetkiliVerisi = nukeHafiza.get(hafizaAnahtari) || { sayi: 0, ilkIslem: simdi, detaylar: [] };

                if (simdi - yetkiliVerisi.ilkIslem > zamanAraligi) {
                    yetkiliVerisi = { sayi: 1, ilkIslem: simdi, detaylar: [islemTuru] };
                } else {
                    yetkiliVerisi.sayi += 1;
                    yetkiliVerisi.detaylar.push(islemTuru);
                }

                nukeHafiza.set(hafizaAnahtari, yetkiliVerisi);

                if (yetkiliVerisi.sayi >= maxIslem) {
                    nukeHafiza.delete(hafizaAnahtari);
                    const saldirgan = await guild.members.fetch(executor.id).catch(error => {
                        console.warn('[UYARI - antiNukeMotoru saldırgan üye getirilemedi]', error.message);
                        return null;
                    });
                    const sonIslemler = yetkiliVerisi.detaylar.join(', ');
                    const banNedeni = `Yukiora Anti-Nuke: ${zamanAraligi / 1000} saniyede yıkıcı işlem eşiği aşıldı. (${sonIslemler})`;

                    if (saldirgan?.bannable) {
                        await saldirgan.ban({ reason: banNedeni });
                    } else if (saldirgan) {
                        // Saldırgan doğrudan banlanamıyorsa: Hiyerarşideki yönetilebilir tüm rollerini soy, sustur ve acil durum ilan et
                        try {
                            const alinabilirRoller = saldirgan.roles.cache.filter(r => r.id !== guild.id && r.editable);
                            if (alinabilirRoller.size > 0) {
                                await saldirgan.roles.remove(alinabilirRoller, 'Yukiora Anti-Nuke: Yetki kısıtlama').catch(() => null);
                            }
                            if (saldirgan.moderatable) {
                                await saldirgan.timeout(28 * 24 * 60 * 60 * 1000, banNedeni).catch(() => null);
                            }
                        } catch {
                            // sessiz devam
                        }
                    }

                    // Sunucu Sahibine acil DM güvenlik raporu ilet
                    try {
                        const owner = await guild.fetchOwner().catch(() => null);
                        if (owner) {
                            const { createSecurityAlert } = require('../tasarim/messageFactory.js');
                            const dmAlert = createSecurityAlert({
                                system: 'antinuke',
                                threatLevel: 'KRİTİK',
                                eventType: islemTuru.toUpperCase(),
                                actor: `<@${executor.id}> (\`${executor.tag || executor.id}\`)`,
                                target: guild.name,
                                actionTaken: 'Yetkileri kısıtlandı / sunucudan yasaklandı',
                                result: 'Müdahale Edildi',
                                incidentId: `NUKE-${Date.now().toString(36).toUpperCase()}`,
                                details: `**Tespit Edilen İşlemler:** ${sonIslemler}`
                            });
                            await owner.send(dmAlert).catch(() => null);
                        }
                    } catch {
                        // sessiz devam
                    }
                }
            } catch (err) {
                await raporla(err, {
                    client,
                    guildId: guild.id,
                    userId: tetikleyenId,
                    komutEvent: `antiNuke:${islemTuru}`
                });
            }
        }, 2000);
    },

    async sayfaOlustur(interaction, deferred = false) {
        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        if (!ayarlar.antiNuke) ayarlar.antiNuke = { aktif: false };
        const aktifMi = Boolean(ayarlar.antiNuke.aktif);
        const izinliSayisi = Array.isArray(ayarlar.antiNuke.izinliKullanicilar)
            ? ayarlar.antiNuke.izinliKullanicilar.length
            : 0;

        const { COLORS, getEmoji, safeButton } = require('../tasarim/designSystem.js');
        let embed = new EmbedBuilder();
        let kontrolRow;

        if (!aktifMi) {
            embed.setColor(COLORS.WARNING)
                .setTitle(`${getEmoji('security.alert')} Anti-Nuke Güvenlik Merkezi (Devre Dışı)`)
                .setDescription(`${getEmoji('security.shield')} Sunucunuz şu anda Nuke saldırılarına karşı **korumasızdır**.`);
            kontrolRow = new ActionRowBuilder().addComponents(
                safeButton({ customId: 'ayar_antinuke_degistir', label: 'Kalkanı Aktif Et', style: ButtonStyle.Success, emojiKey: 'status.online' }),
                safeButton({ customId: 'ayar_antinuke_istisna', label: `İstisnalar (${izinliSayisi})`, style: ButtonStyle.Secondary, emojiKey: 'security.whitelist' }),
                safeButton({ customId: 'ayar_yedek_ana', label: 'Yedek Merkezi', style: ButtonStyle.Primary, emojiKey: 'tech.database' }),
                safeButton({ customId: 'ayar_ana_menuye_don', label: 'Ana Menü', style: ButtonStyle.Secondary, emojiKey: 'ui.home' })
            );
        } else {
            embed.setColor(COLORS.CRITICAL)
                .setTitle(`${getEmoji('security.antinuke')} Yukiora Anti-Nuke Zırhlı Savunma (Aktif)`)
                .setDescription(`${getEmoji('security.verified')} **Koruma Protokolü Devrede** — Kapatılmaması önerilir.\n\n> ${getEmoji('security.scan')} 10 saniye içinde **3 yıkıcı işlem** tespit edildiğinde saldırgan otomatik yasaklanır.`);
            kontrolRow = new ActionRowBuilder().addComponents(
                safeButton({ customId: 'ayar_antinuke_degistir', label: 'Kalkanı Kapat', style: ButtonStyle.Danger, emojiKey: 'status.offline' }),
                safeButton({ customId: 'ayar_antinuke_istisna', label: `İstisnalar (${izinliSayisi})`, style: ButtonStyle.Secondary, emojiKey: 'security.whitelist' }),
                safeButton({ customId: 'ayar_yedek_ana', label: 'Yedek Merkezi', style: ButtonStyle.Primary, emojiKey: 'tech.database' }),
                safeButton({ customId: 'ayar_ana_menuye_don', label: 'Ana Menü', style: ButtonStyle.Secondary, emojiKey: 'ui.home' })
            );
        }

        embed.setFooter({ text: 'Yukiora Tech' });

        const mesajVerisi = { embeds: [embed], components: [kontrolRow], content: '' };
        if (deferred || interaction.deferred || interaction.replied) await yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
        else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
    },

    async butonIsle(interaction) {
        if (interaction.customId === 'ayar_antinuke_istisna') {
            const modal = new ModalBuilder()
                .setCustomId('ayar_modal_antinuke_istisna')
                .setTitle('Anti-Nuke İstisnası');
            modal.addComponents(new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('kullanici_id')
                    .setLabel('Kullanıcı ID (ekle/kaldır)')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Discord kullanıcı ID’si')
                    .setRequired(true)
            ));
            return yanitSozlesmesi.modalGoster(interaction, modal);
        }

        if (interaction.customId === 'ayar_modal_antinuke_istisna') {
            const kullaniciId = interaction.fields.getTextInputValue('kullanici_id').trim();
            if (!/^\d{17,20}$/.test(kullaniciId)) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçerli bir Discord kullanıcı ID’si girin.`, flags: 64 });
            }

            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            ayarlar.antiNuke ??= { aktif: false, izinliKullanicilar: [] };
            const liste = new Set(Array.isArray(ayarlar.antiNuke.izinliKullanicilar) ? ayarlar.antiNuke.izinliKullanicilar : []);
            const eklendiMi = !liste.has(kullaniciId);
            if (eklendiMi) liste.add(kullaniciId);
            else liste.delete(kullaniciId);
            ayarlar.antiNuke.izinliKullanicilar = [...liste];
            await db.veriyiKaydet(interaction.guild.id, ayarlar);

            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: eklendiMi
                    ? `${EMOJILER.onay} <@${kullaniciId}> Anti-Nuke istisna listesine eklendi.`
                    : `${EMOJILER.onay} <@${kullaniciId}> Anti-Nuke istisna listesinden çıkarıldı.`,
                flags: 64
            });
        }

        if (interaction.customId === 'ayar_antinuke_degistir') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            if (!ayarlar.antiNuke) ayarlar.antiNuke = { aktif: false };
            ayarlar.antiNuke.aktif = !ayarlar.antiNuke.aktif;
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return this.sayfaOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_yedek_ana') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const [sonuc] = await db.pool.query('SELECT yedek_id, tarih FROM sunucu_yedekleri WHERE guild_id = ? ORDER BY tarih DESC LIMIT 5', [interaction.guild.id]);

            let liste = sonuc.length === 0 ? '*Henüz alınmış bir yedek bulunmuyor.*' : sonuc.map((y, i) => `**${i + 1}.** Kod: \`${y.yedek_id}\` | Tarih: <t:${Math.floor(new Date(y.tarih).getTime() / 1000)}:R>`).join('\n');
            const embed = new EmbedBuilder().setColor('#3498db').setTitle(`${EMOJILER.kutu} Sunucu Yedekleme Merkezi`).setDescription(`Buradan sunucunuzun rollerini (yetkileriyle) ve kanallarını (özel izinleriyle) şifreleyerek kaydedebilirsiniz.\n\n**Son Yedekler:**\n${liste}`).setFooter({ text: 'Yukiora Tech' });

            const butonlar = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ayar_yedek_al').setLabel('Yeni Yedek Al').setEmoji(btnEmoji(EMOJILER.onay)).setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('ayar_yedek_yukle_secim').setLabel('Geri Yükle (Bakımda)').setEmoji(btnEmoji(EMOJILER.uyari)).setStyle(ButtonStyle.Secondary).setDisabled(true),
                new ButtonBuilder().setCustomId('ayar_yedek_sil_secim').setLabel('Yedek Sil').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Danger)
            );
            const geri = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_antinuke_menu').setLabel('Kalkan Menüsüne Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary));
            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [butonlar, geri], content: '' });
        }

        // ==========================================
        // YENİ VE GELİŞMİŞ YEDEK ALMA SİSTEMİ
        // ==========================================
        if (interaction.customId === 'ayar_yedek_al') {
            await yanitSozlesmesi.ackDogrula(interaction);
            try {
                const yedekId = await yedekOlustur(interaction.guild, interaction.user.id);
                interaction.customId = 'ayar_yedek_ana';
                return this.butonIsle(interaction);
            } catch (err) {
                await raporla(err, {
                    client: interaction.client,
                    guildId: interaction.guildId,
                    userId: interaction.user.id,
                    komutEvent: 'antiNuke:yedek-olustur'
                });
                return yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Yedek alınırken hata oluştu.`, flags: 64 });
            }
        }

        if (interaction.customId === 'ayar_yedek_yukle_secim') {
            const m = new ModalBuilder().setCustomId('ayar_modal_yedek_yukle').setTitle('Tam Kurtarma Modu');
            m.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('yedek_kodu_input').setLabel('Geri Yüklenecek Yedek Kodu').setStyle(TextInputStyle.Short).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('onay_input').setLabel('Onay için ONAYLA yazın').setStyle(TextInputStyle.Short).setRequired(true))
            );
            return yanitSozlesmesi.modalGoster(interaction, m);
        }

        // ==========================================
        // GELİŞMİŞ KURTARMA (TEMİZLE VE KUR) SİSTEMİ
        // ==========================================
        if (interaction.customId === 'ayar_modal_yedek_yukle') {
            const yedekKodu = interaction.fields.getTextInputValue('yedek_kodu_input');
            const onay = interaction.fields.getTextInputValue('onay_input').trim().toUpperCase();
            if (onay !== 'ONAYLA') {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} Kurtarma iptal edildi. Onay alanına tam olarak \`ONAYLA\` yazılmalıdır.`,
                    flags: 64
                });
            }

            await yanitSozlesmesi.ackDogrula(interaction);

            try {
                const YedekMotoru = require('../yedekMotoru.js');
                const kurulum = await YedekMotoru.yedekKur(interaction.guild, yedekKodu, interaction.user);
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} Tam kurtarma başarıyla tamamlandı. **${kurulum.baslik}** şablonu (\`${yedekKodu}\`) kuruldu (${kurulum.olusturulanRol} yeni rol, ${kurulum.olusturulanKanal} kanal).\n${EMOJILER.kalkan} Önceki durum güvenlik amacıyla \`${kurulum.guvenlikKodu}\` koduyla saklandı.`
                });
            } catch (err) {
                await raporla(err, {
                    client: interaction.client,
                    guildId: interaction.guildId,
                    userId: interaction.user.id,
                    komutEvent: 'antiNuke:tam-kurtarma'
                });
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Yedek kurulurken hata oluştu: ${err.message}`
                });
            }
        }

        if (interaction.customId === 'ayar_yedek_sil_secim') {
            const m = new ModalBuilder().setCustomId('ayar_modal_yedek_sil').setTitle('Sistemden Yedek Sil');
            m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('sil_kodu_input').setLabel('Silinecek Yedek Kodu').setStyle(TextInputStyle.Short).setRequired(true)));
            return yanitSozlesmesi.modalGoster(interaction, m);
        }

        if (interaction.customId === 'ayar_modal_yedek_sil') {
            const yedekKodu = interaction.fields.getTextInputValue('sil_kodu_input');
            await yanitSozlesmesi.ackDogrula(interaction);
            const [sonuc] = await db.pool.query('DELETE FROM sunucu_yedekleri WHERE yedek_id = ? AND guild_id = ?', [yedekKodu, interaction.guild.id]);
            if (sonuc.affectedRows === 0) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Belirtilen koda ait silinebilecek bir yedek bulunamadı!` });
            interaction.customId = 'ayar_yedek_ana';
            await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.onay} **${yedekKodu}** kodlu yedek veritabanından kalıcı olarak silindi.`, flags: 64 });
            return this.butonIsle(interaction);
        }
    },
    async etkilesimiIsle(interaction) {
        return this.butonIsle(interaction);
    },
    yedekOlustur
};
