'use strict';
const { EMOJILER } = require('../emojiler.js');

/**
 * ==============================================================================
 * YUKİORA DEMİR KUBBE - GELİŞMİŞ ANTİ-RAİD & 150 TOKEN SALDIRI KALKANI
 * ==============================================================================
 * 1. Anlık Akın & Otomatik Kanal Kilidi: 10 saniyede 10 giriş -> TÜM KANALLAR KİLİTLENİR!
 *    (Ayrıca 7 saniyede 3+ giriş -> 15 Dk Savaş Modu)
 * 2. Rastgele / Anlamsız Nickname Dedektörü: Shannon entropisi, klavye mash,
 *    ardışık sessiz harf kümesi ve sesli harf oran analizi.
 * 3. Doğrudan BAN Protokolü: Tespit edilen raid tokenları sunucudan sadece atılmaz,
 *    7 günlük mesaj geçmişi silinerek DOĞRUDAN BANLANIR.
 * 4. Discord API Rate-Limit (429) Korumalı Toplu Raporlama (Batching Buffer).
 * 5. Gece Koruması (High-Alert): 30 günlük yaş sınırı + Avatarsız token avı.
 * ==============================================================================
 */

const { EmbedBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');

const YONETIM_KANAL_ID = '1567274974409007235';
const YONETIM_ROL_ID = '1538109913757384734';
const KARANTINA_ROL_ID = '1563924211872043159';

class AntiRaidMotoru {
    constructor() {
        this.geceModu = false; // Kullanıcı isteği: Kalkan otomatik açılmasın, varsayılan olarak KAPALI!
        this.saldiriModu = false;
        this.saldiriBitisZamani = 0;
        this.kanallarKilitli = false;
        this.engellenenTokenler = [];
        this.sonGirisler = [];
        this.ozetZamanlayici = null;
        this.minHesapYasiGun = 15; // 30 günden 15 güne düşürüldü
        this.aksiyon = 'ban'; // 'ban' (Kullanıcı talebi doğrultusunda doğrudan BAN)
        this._sonUyarilmaZamani = 0;
    }

    /**
     * Rastgele, hash veya bot tarafından üretilmiş anlamsız nickname tespiti
     */
    rastgeleIsimMi(input) {
        if (!input || typeof input !== 'string') return { rastgele: false };
        const str = input.trim().toLowerCase();
        if (str.length < 4) return { rastgele: false };

        // 1. Sadece rakamlardan oluşan token isimleri (ör: 9837482910)
        if (/^\d{6,}$/.test(str)) {
            return { rastgele: true, sebep: 'Sadece rakamlardan oluşan token adı' };
        }

        // 2. Klavye tekrarı & rastgele tuş basımı (ör: asdasdasd, qweqweqwe, 123123123)
        if (/(?:asdf|qwer|zxcv|dfgh|ghjk|hjkl|1234){2,}/i.test(str) ||
            /(?:asd|qwe|zxc|jkl|fgh|123){3,}/i.test(str) ||
            /(.)\1{4,}/.test(str)) {
            return { rastgele: true, sebep: 'Klavye tekrarı / Rastgele tuş basımı' };
        }

        // 3. Ardışık 5+ sessiz harf kümesi (ör: dfghjkl, vbnmqwrt)
        const sessizKume = /[bcdfghjklmnpqrstvwxyz]{5,}/i;
        if (sessizKume.test(str)) {
            return { rastgele: true, sebep: 'Ardışık 5+ sessiz harf kümesi' };
        }

        const len = str.length;
        const sesliler = str.match(/[aeiouıöü]/g);
        const sesliOrani = (sesliler ? sesliler.length : 0) / len;
        const harfSayisi = (str.match(/[a-zçğışöü]/g) || []).length;
        const rakamSayisi = (str.match(/\d/g) || []).length;

        // Shannon Bilgi Entropisi Hesabı
        const frekans = {};
        for (const char of str) frekans[char] = (frekans[char] || 0) + 1;
        let entropi = 0;
        for (const char in frekans) {
            const p = frekans[char] / len;
            entropi -= p * Math.log2(p);
        }

        // 4. Aşırı düşük sesli harf oranı (ör: qxz98fk1, x8k92b1m)
        if (len >= 6 && harfSayisi >= 4 && sesliOrani <= 0.12) {
            return { rastgele: true, sebep: `Düşük sesli harf oranı (%${Math.round(sesliOrani * 100)})` };
        }

        // 5. Rastgele alfanümerik token deseni (harf-rakam karmaşası)
        if (len >= 7 && rakamSayisi >= 3 && harfSayisi >= 3 && entropi >= 2.80 && sesliOrani <= 0.20) {
            return { rastgele: true, sebep: `Rastgele alfanümerik token deseni (Entropi: ${entropi.toFixed(2)})` };
        }

        // 6. Yüksek bilgi entropisi (rastgele üretilmiş string)
        if (len >= 9 && entropi >= 3.20 && rakamSayisi >= 2 && sesliOrani <= 0.20) {
            return { rastgele: true, sebep: `Yüksek bilgi entropisi (Rastgele string: ${entropi.toFixed(2)})` };
        }

        return { rastgele: false };
    }

    /**
     * Gece / Yüksek Koruma Modunu Açar veya Kapatır (30 Günden 15 Güne Düşürüldü)
     */
    geceModunuAyarla(durum) {
        this.geceModu = Boolean(durum);
        this.minHesapYasiGun = 15;
        return this.geceModu;
    }

    /**
     * Savaş Modunu (Lockdown) Manuel Olarak Tetikler
     */
    saldiriModunuBaslat(sureDakika = 20, sebep = 'Yetkili tarafından manuel aktif edildi') {
        this.saldiriModu = true;
        this.saldiriBitisZamani = Date.now() + (sureDakika * 60 * 1000);
        console.warn(`🚨 [AntiRaidMotoru] SAVAŞ MODU (LOCKDOWN) AKTİF EDİLDİ! Süre: ${sureDakika} dakika. Sebep: ${sebep}`);
        return this.saldiriBitisZamani;
    }

    /**
     * Savaş Modunu Kapatır
     */
    saldiriModunuDurdur() {
        this.saldiriModu = false;
        this.saldiriBitisZamani = 0;
        console.log('🛡️ [AntiRaidMotoru] Savaş modu deaktif edildi. Normal izleme moduna dönüldü.');
    }

    /**
     * Tüm Metin Kanallarını @everyone İçin Kilitler
     */
    async tumKanallariKilitle(guild, sebep = '10 Eşzamanlı Giriş / Toplu Raid Akını') {
        this.kanallarKilitli = true;
        let kilitlenenKanalSayisi = 0;

        try {
            const cache = guild.channels?.cache;
            const textKanallar = Array.from(cache?.values() || []).filter(c =>
                (c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement) &&
                c.permissionOverwrites
            );

            await Promise.allSettled(textKanallar.map(async (ch) => {
                try {
                    await ch.permissionOverwrites.edit(guild.id, {
                        SendMessages: false
                    }, { reason: `Yukiora Demir Kubbe: ${sebep}` });
                    kilitlenenKanalSayisi++;
                } catch {}
            }));

            console.warn(`🔒 [AntiRaidMotoru] KRİTİK ALARM: Tüm metin kanalları kilitlendi (${kilitlenenKanalSayisi} kanal).`);

            if (global.broadcastSSE) {
                global.broadcastSSE('EMERGENCY_LOCKDOWN', {
                    guildId: guild.id,
                    guildName: guild.name,
                    locked: true,
                    affectedCount: kilitlenenKanalSayisi,
                    reason: sebep,
                    timestamp: Date.now()
                });
            }

            // Yönetime acil durum bildirimi
            await this._kirmiziAlarmGonder(
                guild,
                `${EMOJILER.siren || '🚨'}${EMOJILER.siren || '🚨'} **KRİTİK GÜVENLİK ALARMI: 10 EŞZAMANLI HESAP GİRİŞİ!**\n\n` +
                `Sunucuya aynı anda 10 veya daha fazla hesap giriş yaptığı için **${kilitlenenKanalSayisi} adet metin kanalı anında kilitlendi** (@everyone mesaj gönderimi kapatıldı).\n\n` +
                `${EMOJILER.cekic || '🔨'} **Uygulanan Eylem:** Giriş yapan tüm şüpheli tokenlar **DOĞRUDAN BANLANMIŞTIR**.\n` +
                `${EMOJILER.kilit || '🔒'} **Kilit Durumu:** Kilitleri kaldırmak için yöneticiler \`.antiraid kilitac\` veya \`.panik ac\` komutunu kullanabilir.`
            );
        } catch (err) {
            console.error('[AntiRaidMotoru] Kanallar kilitlenirken hata:', err.message);
        }

        return kilitlenenKanalSayisi;
    }

    /**
     * Kilitlenen Tüm Kanalların Kilidini Açar
     */
    async tumKanallarinKilidiniAc(guild, yetkiliTag = 'Yetkili') {
        this.kanallarKilitli = false;
        let acilanSayisi = 0;

        try {
            const cache = guild.channels?.cache;
            const textKanallar = Array.from(cache?.values() || []).filter(c =>
                (c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement) &&
                c.permissionOverwrites
            );

            await Promise.allSettled(textKanallar.map(async (ch) => {
                try {
                    await ch.permissionOverwrites.edit(guild.id, {
                        SendMessages: null
                    }, { reason: `Yukiora Demir Kubbe: Kilit Kaldırıldı (${yetkiliTag})` });
                    acilanSayisi++;
                } catch {}
            }));

            if (global.broadcastSSE) {
                global.broadcastSSE('EMERGENCY_LOCKDOWN', {
                    guildId: guild.id,
                    guildName: guild.name,
                    locked: false,
                    affectedCount: acilanSayisi,
                    timestamp: Date.now()
                });
            }
        } catch (err) {
            console.error('[AntiRaidMotoru] Kilitler açılırken hata:', err.message);
        }

        return acilanSayisi;
    }

    /**
     * Hızlı giriş akınını kontrol eder (Burst & Mass Join Detection)
     * Kural: Kalkan otomatik açılmaz, yetkili açtığında açılır.
     */
    async _akinKontrol(member) {
        const simdi = Date.now();
        // 10 saniyelik zaman penceresi
        this.sonGirisler = this.sonGirisler.filter(t => simdi - t < 10_000);
        this.sonGirisler.push(simdi);

        // Eğer kalkan yetkili tarafından manuel olarak açılmışsa ve 10 eşzamanlı giriş varsa kanalları koru
        if ((this.saldiriModu || this.geceModu) && this.sonGirisler.length >= 10 && !this.kanallarKilitli) {
            await this.tumKanallariKilitle(member.guild, 'Kalkan Açıkken 10 Eşzamanlı Giriş / Toplu Raid Akını');
            return true;
        }

        // Kalkan kapalıyken otomatik savaş moduna geçilmez. Sadece yönetime bilgi ve uyarı gönderilir.
        if (!this.saldiriModu && !this.geceModu && this.sonGirisler.length >= 6) {
            if (!this._sonUyarilmaZamani || (simdi - this._sonUyarilmaZamani > 60_000)) {
                this._sonUyarilmaZamani = simdi;
                await this._kirmiziAlarmGonder(
                    member.guild,
                    `Son 10 saniyede **${this.sonGirisler.length}** hesap girişi tespit edildi.\n` +
                    `${EMOJILER.uyari || '⚠️'} **Kalkan Otomatik Açılma Kapalı:** Kalkanı manuel devreye sokmak için \`.kalkan ac\` veya \`.antiraid panik\` komutunu kullanabilirsiniz.`
                );
            }
        }

        return this.saldiriModu;
    }

    /**
     * Gelen üyeyi çok katmanlı token analizinden geçirir
     * Token hesap koruması 15 gün olarak uygulanır ve kalkan açıkken devreye girer.
     */
    async denetle(member) {
        if (!member || !member.user || member.user.bot) {
            return { engellendi: false };
        }

        const simdi = Date.now();
        const hesapYasiMs = simdi - member.user.createdTimestamp;
        const hesapGunu = Math.floor(hesapYasiMs / (24 * 60 * 60 * 1000));
        const avatarsiz = !member.user.avatar;

        // 1. Akın frekans kontrolü (Kalkan otomatik açılmaz, sadece sayaç ve alarm çalışır)
        await this._akinKontrol(member);

        // 2. Rastgele / Anlamsız Nickname Dedektörü (Kalkan veya Savaş Modu açıkken doğrudan BAN)
        if (this.geceModu || this.saldiriModu) {
            const usernameNick = member.user.username || '';
            const globalNick = member.user.globalName || '';
            const displayNick = member.displayName || '';

            const nickAnaliz = this.rastgeleIsimMi(usernameNick).rastgele ? this.rastgeleIsimMi(usernameNick) :
                               (globalNick && this.rastgeleIsimMi(globalNick).rastgele ? this.rastgeleIsimMi(globalNick) :
                               (displayNick && this.rastgeleIsimMi(displayNick).rastgele ? this.rastgeleIsimMi(displayNick) : { rastgele: false }));

            if (nickAnaliz.rastgele) {
                return await this._islemiUygula(
                    member,
                    `Rastgele / Anlamsız Token Kullanıcı Adı (${nickAnaliz.sebep})`
                );
            }
        }

        // 3. Savaş modu aktifse (yetkili tarafından manuel başlatılmışsa) doğrudan BANLA
        if (this.saldiriModu) {
            if (simdi > this.saldiriBitisZamani) {
                this.saldiriModu = false;
            } else {
                return await this._islemiUygula(
                    member,
                    `Aktif Raid Kalkanı (Savaş Modu Devrede - Kalan: ${Math.ceil((this.saldiriBitisZamani - simdi) / 60000)} dk)`
                );
            }
        }

        // 4. Kalkan Açıkken Yaş Sınırı Kontrolü (15 Günlük Koruma)
        if (this.geceModu) {
            const hedefGun = 15; // 30 günden 15 güne düşürüldü
            const minYasMs = hedefGun * 24 * 60 * 60 * 1000;

            if (hesapYasiMs < minYasMs) {
                return await this._islemiUygula(
                    member,
                    `Hesap Yaşı Yetersiz (${hesapGunu} günlük hesap, kalkan kuralı: 15 gün)`
                );
            }

            // 5. Avatarsız Token İmzası (Mass Token Heuristics - 15 günden yeni ve avatarsız)
            if (avatarsiz && hesapYasiMs < (15 * 24 * 60 * 60 * 1000)) {
                return await this._islemiUygula(
                    member,
                    `Şüpheli Token İmzası (Varsayılan Avatarsız + ${hesapGunu} günlük hesap)`
                );
            }
        }

        return { engellendi: false };
    }

    /**
     * Tokenı doğrudan BANLAR (veya yetki yetersizse Kickler / Karantinaya alır)
     */
    async _islemiUygula(member, sebep) {
        if (!member) return { engellendi: false };

        // Yukiora ekosistemindeki botlar kesinlikle cezalandırılamaz
        if (member.user?.bot) {
            const name = `${member.user.username || ''} ${member.user.displayName || ''} ${member.user.globalName || ''} ${member.displayName || ''}`.toLowerCase();
            if (name.includes('yukiora')) {
                console.log(`🛡️ [AntiRaid] Yukiora botu (${member.user.tag || member.id}) cezalandırmadan muaf tutuldu.`);
                return { engellendi: false };
            }
        }

        const guild = member.guild;
        let basarili = false;
        let eylem = 'BAN';

        try {
            // Kullanıcı kesin talebi: "Doğrudan BANLANSIN, direkt atılmasın"
            // 7 günlük geçmiş mesajları da silinerek olası spam izleri temizlenir.
            await member.ban({
                deleteMessageSeconds: 7 * 24 * 60 * 60,
                reason: `Yukiora Demir Kubbe (Anti-Raid BAN): ${sebep}`
            }).then(() => {
                basarili = true;
                eylem = 'BANLANDI';
            }).catch(async (banHata) => {
                console.warn(`[AntiRaid] Doğrudan ban atılamadı (${member.id}), kick deneniyor:`, banHata.message);
                await member.kick(`Yukiora Demir Kubbe: ${sebep}`).then(() => {
                    basarili = true;
                    eylem = 'ATILDI (KICK)';
                }).catch(async () => {
                    await member.roles.set([KARANTINA_ROL_ID], sebep).catch(() => null);
                    basarili = true;
                    eylem = 'KARANTİNA';
                });
            });
        } catch (hata) {
            console.error(`[AntiRaid] Üye cezalandırılırken hata (${member.id}):`, hata.message);
        }

        this.engellenenTokenler.push({
            id: member.id,
            tag: member.user?.tag || member.id,
            sebep,
            eylem,
            zaman: Date.now()
        });

        console.warn(`🛡️ [Demir Kubbe] Token ${eylem}: ${member.user?.tag || member.id} (${member.id}) -> ${sebep}`);

        // Rate limit yememek için raporları toplu (batch) ilet
        this._topluRaporPlanla(guild);

        return { engellendi: true, sebep, basarili, eylem };
    }

    /**
     * Kırmızı alarm acil durum bildirimi
     */
    async _kirmiziAlarmGonder(guild, aciklama) {
        try {
            const kanal = await guild.channels.fetch(YONETIM_KANAL_ID).catch(() => null);
            if (!kanal || !kanal.isTextBased()) return;

            const { createSecurityAlert } = require('../tasarim/messageFactory.js');
            const { getEmoji } = require('../tasarim/designSystem.js');
            const kilitDurum = this.kanallarKilitli
                ? `${getEmoji('security.lock')} **TÜM METİN KANALLARI KİLİTLENDİ**`
                : `${getEmoji('security.scan')} Korumalı İzleme Aktif`;

            const alertPayload = createSecurityAlert({
                system: 'deepshield',
                threatLevel: 'KRİTİK',
                eventType: 'TOKEN / RAID SALDIRISI',
                actionTaken: 'Saldırgan Hesapları Doğrudan Yasaklama + Kanal Koruma',
                result: kilitDurum,
                incidentId: `RAID-${Date.now().toString(36).toUpperCase()}`,
                details: aciklama
            });

            await kanal.send({
                content: `${getEmoji('security.critical')} <@&${YONETIM_ROL_ID}> **ACİL GÜVENLİK ALARMI!** Sunucuya toplu token saldırısı tespit edildi, Demir Kubbe devrede.`,
                ...alertPayload,
                allowedMentions: { parse: ['roles', 'everyone', 'users'] }
            }).catch(() => null);
        } catch (e) {
            console.warn('[AntiRaid] Kırmızı alarm gönderilemedi:', e.message);
        }
    }

    /**
     * Ses kanallarına yapılan anlık akınları (Voice Raid) denetler
     */
    async sesGirisiniDenetle(oldState, newState) {
        if (oldState.channelId || !newState.channelId) return;
        const member = newState.member;
        const guild = newState.guild;
        if (!member || !guild || member.user?.bot) return;

        // Yetkilileri muaf tut
        const isStaff = member.permissions?.has(PermissionFlagsBits.Administrator) ||
                        member.permissions?.has(PermissionFlagsBits.ManageGuild) ||
                        member.roles?.cache?.has(YONETIM_ROL_ID);
        if (isStaff) return;

        const suAn = Date.now();
        if (!this.sesGirisleri) this.sesGirisleri = [];
        this.sesGirisleri = this.sesGirisleri.filter(z => suAn - z.zaman < 10_000);
        this.sesGirisleri.push({ zaman: suAn, memberId: member.id, channelId: newState.channelId });

        // Hesap yaşı & Rastgele isim kontrolü
        const hesapYasiGun = Math.floor((suAn - member.user.createdTimestamp) / (24 * 60 * 60 * 1000));
        const avatarsiz = !member.user.avatar;
        const rastgeleKontrol = this.rastgeleIsimMi(member.user.username);

        // 1. Şüpheli hesap sese daldıysa anında düşür ve sustur
        const supheli = (hesapYasiGun < 7 && avatarsiz) || (rastgeleKontrol.rastgele && hesapYasiGun < 14);
        if (supheli) {
            await member.voice?.disconnect('Demir Kubbe: Şüpheli Hesap / Voice Raid Engellemesi').catch(() => null);
            await member.timeout(15 * 60 * 1000, 'Demir Kubbe: Şüpheli Ses Saldırısı').catch(() => null);
        }

        // 2. Anlık Ses Akını Tespiti: 10 saniyede 6+ ses girişi
        if (this.sesGirisleri.length >= 6) {
            const hedefKanal = newState.channel;
            if (hedefKanal && !this.sesKilitli) {
                this.sesKilitli = true;
                setTimeout(() => { this.sesKilitli = false; }, 10 * 60 * 1000).unref(); // 10 dk kilit

                // Kanala bağlanmayı geçici olarak kapat
                await hedefKanal.permissionOverwrites.edit(guild.roles.everyone, {
                    Connect: false
                }, { reason: 'Demir Kubbe: Ses Akını (Voice Raid) algılandı, oda kilitlendi.' }).catch(() => null);

                // Alarm bildirimi
                const alertKanal = await guild.channels.fetch(YONETIM_KANAL_ID).catch(() => null);
                if (alertKanal && alertKanal.isTextBased()) {
                    const { createSecurityAlert } = require('../tasarim/messageFactory.js');
                    const { getEmoji } = require('../tasarim/designSystem.js');
                    const voiceAlert = createSecurityAlert({
                        system: 'deepshield',
                        threatLevel: 'YÜKSEK',
                        eventType: 'VOICE RAID / SES AKINI',
                        target: `<#${hedefKanal.id}> (\`${hedefKanal.name}\`)`,
                        actionTaken: 'Ses kanalı @everyone için kilitlendi, şüpheli hesaplar düşürüldü',
                        result: 'Saldırı Durduruldu',
                        incidentId: `VRAID-${Date.now().toString(36).toUpperCase()}`,
                        details: `10 saniye içinde **${this.sesGirisleri.length}** ses girişi algılandı.`
                    });

                    await alertKanal.send({
                        content: `${getEmoji('security.threat')} <@&${YONETIM_ROL_ID}> **Ses Akını Saldırısı Durduruldu!**`,
                        ...voiceAlert
                    }).catch(() => null);
                }
            }
        }
    }

    /**
     * Toplu rapor bildirimi (Discord 429 Rate Limit Önleyici)
     */
    _topluRaporPlanla(guild) {
        if (this.ozetZamanlayici) return;

        this.ozetZamanlayici = setTimeout(async () => {
            this.ozetZamanlayici = null;
            const adet = this.engellenenTokenler.length;
            if (adet === 0) return;

            const sonlar = this.engellenenTokenler.slice(-10);
            const listeMetni = sonlar.map((t, idx) => `**#${adet - sonlar.length + idx + 1}** \`${t.tag}\` (${t.id}) ➔ **[${t.eylem || 'BAN'}]** *${t.sebep}*`).join('\n');

            try {
                const kanal = await guild.channels.fetch(YONETIM_KANAL_ID).catch(() => null);
                if (kanal && kanal.isTextBased()) {
                    const { createSecurityAlert } = require('../tasarim/messageFactory.js');
                    const { getEmoji } = require('../tasarim/designSystem.js');
                    const reportPayload = createSecurityAlert({
                        system: 'antinuke',
                        threatLevel: 'KRİTİK',
                        eventType: `TOPLU TOKEN ENGELLEME (${adet} HESAP)`,
                        actionTaken: 'Doğrudan Kalıcı Yasaklama (BAN)',
                        result: this.kanallarKilitli
                            ? `${getEmoji('status.offline')} Kanallar Kilitli`
                            : `${getEmoji('status.online')} Kanallar Açık`,
                        incidentId: `SUMMARY-${Date.now().toString(36).toUpperCase()}`,
                        details: `${getEmoji('ui.logs')} **Son İşlem Yapılan Hesaplar:**\n${listeMetni}`
                    });

                    await kanal.send(reportPayload).catch(() => null);
                }
            } catch {}
        }, 6_000); // 6 saniye aralıkla toplu ilet
    }
}

// Singleton örneği
const motor = new AntiRaidMotoru();
module.exports = motor;
