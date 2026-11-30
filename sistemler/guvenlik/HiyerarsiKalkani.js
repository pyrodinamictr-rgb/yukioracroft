'use strict';

/**
 * ==============================================================================
 * YUKİORA HİYERARŞİ VE ÜST YÖNETİM KORUMA MOTORU (HIERARCHY GUARD)
 * ==============================================================================
 * 1. Alt yetkililerin ve personellerin üst yönetimi, adminleri, sunucu sahibini
 *    veya kendisinden üst/eşit roldeki üyeleri cezalandırmasını (ban, kick, timeout) engeller.
 * 2. Discord arayüzü üzerinden doğrudan (native ban) yapılan yetkisiz banları tespit eder:
 *    - Anında unban atarak işlemi geçersiz kılar.
 *    - Kural ihlali yapan yetkiliyi cezalandırır (24 saat timeout + yetki kısıtlaması).
 *    - Güvenlik ve ceza log kanallarına acil durum bildirimi düşer.
 * 3. Discord Dev Portal Application Emojileriyle (%100 standard emoji içermeyen) uyumludur.
 * ==============================================================================
 */

const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { EMOJILER } = require('../emojiler.js');
const WhitelistMotoru = require('../whitelistMotoru.js');

const YONETIM_KANAL_ID = '1567274974409007235';
const HATA_LOG_KANAL_ID = process.env.HATA_LOG_KANAL_ID || '1561632239136018452';
const GELISDIRICI_ID = '1210571711255412787';

class HiyerarsiKalkani {
    /**
     * Bir moderatörün hedef üyeye moderasyon işlemi uygulayıp uygulayamayacağını denetler.
     * @param {Object} options
     * @param {import('discord.js').Guild} options.guild
     * @param {import('discord.js').GuildMember|string} options.executor - İşlemi yapan yetkili
     * @param {import('discord.js').GuildMember|import('discord.js').User|string} options.target - Hedef üye
     * @param {string} options.action - 'ban' | 'kick' | 'timeout'
     * @returns {Promise<{ izin: boolean, sebep?: string, ihlalTuru?: string }>}
     */
    static async yetkiVeHiyerarsiKontrol({ guild, executor, target, action = 'ban' }) {
        if (!guild) return { izin: true };

        // Executor ID ve Member çözümleme
        const executorId = typeof executor === 'string' ? executor : (executor?.id || executor?.user?.id);
        const targetId = typeof target === 'string' ? target : (target?.id || target?.user?.id);

        if (!executorId || !targetId) return { izin: true };

        // 1. Bot Geliştiricisi tam dokunulmazdır
        if (targetId === GELISDIRICI_ID) {
            return {
                izin: false,
                ihlalTuru: 'GELISDIRICI_KORUMASI',
                sebep: 'Bot Geliştiricisine herhangi bir moderasyon işlemi uygulanamaz!'
            };
        }

        // 2. İşlemi yapan kişi Bot Geliştiricisi ise her şeyi yapabilir
        if (executorId === GELISDIRICI_ID) {
            return { izin: true };
        }

        // 3. Sunucu Sahibi tam dokunulmazdır
        if (targetId === guild.ownerId) {
            return {
                izin: false,
                ihlalTuru: 'SUNUCU_SAHIBI_KORUMASI',
                sebep: 'Sunucu Sahibine hiçbir moderasyon işlemi uygulanamaz!'
            };
        }

        // 4. İşlemi yapan Sunucu Sahibi ise tam yetkilidir
        if (executorId === guild.ownerId) {
            return { izin: true };
        }

        // 5. Kendine işlem uygulama kontrolü
        if (executorId === targetId) {
            return {
                izin: false,
                ihlalTuru: 'KENDINE_ISLEM',
                sebep: 'Kendinize moderasyon işlemi uygulayamazsınız.'
            };
        }

        // Member nesnelerini getir
        const executorMember = executor?.roles?.highest 
            ? executor 
            : await guild.members.fetch(executorId).catch(() => null);
        const targetMember = target?.roles?.highest 
            ? target 
            : await guild.members.fetch(targetId).catch(() => null);

        // Hedef sunucuda değilse (ban senaryolarında ID ban olabilir)
        if (!targetMember) {
            return { izin: true };
        }

        if (!executorMember) {
            return {
                izin: false,
                ihlalTuru: 'YETKILI_BULUNAMADI',
                sebep: 'Yetkili üye verisi doğrulanamadı.'
            };
        }

        // 6. Üst Yönetim & Administrator Yetki Kalkanı
        const hedefYoneticiMi = targetMember.permissions.has(PermissionFlagsBits.Administrator);
        const yetkiliYoneticiMi = executorMember.permissions.has(PermissionFlagsBits.Administrator);

        if (hedefYoneticiMi && !yetkiliYoneticiMi) {
            return {
                izin: false,
                ihlalTuru: 'YONETICI_KORUMASI',
                sebep: 'Yönetici (Administrator) yetkisine sahip üst yönetim üyelerine alt yetkililer işlem uygulayamaz!'
            };
        }

        // 7. Rol Hiyerarşisi (Role Position) Kalkanı
        // Eğer hedef üyenin en yüksek rolü, işlemi yapanın en yüksek rolünden büyük veya eşitse İŞLEM ENGELLENİR
        const executorHighest = executorMember.roles.highest;
        const targetHighest = targetMember.roles.highest;

        if (executorHighest && targetHighest) {
            const karsilastirma = executorHighest.comparePositionTo(targetHighest);
            if (karsilastirma <= 0) {
                return {
                    izin: false,
                    ihlalTuru: 'ROL_HIYERARSISI',
                    sebep: `Rol hiyerarşisi ihlali: <@&${targetHighest.id}> rolü, yetkiniz olan <@&${executorHighest.id}> rolüne eşit veya daha üstte!`
                };
            }
        }

        return { izin: true };
    }

    /**
     * Discord UI üzerinden doğrudan yapılmış ve audit log ile tespit edilmiş yetkisiz banları geri alır
     * ve kuralı ihlal eden yetkiliyi pasifize eder.
     */
    static async dogrudanBanIhlaliniYonet({ guild, targetUser, executorUser, auditKaydi }) {
        if (!guild || !targetUser || !executorUser) return;

        // Botun kendi işlemiyse müdahale etme
        if (executorUser.id === guild.client.user.id) return;

        const kontrol = await this.yetkiVeHiyerarsiKontrol({
            guild,
            executor: executorUser.id,
            target: targetUser.id,
            action: 'ban'
        });

        if (kontrol.izin) {
            return; // İhlal yok, yetkili işlem yapabilir
        }

        console.warn(`[HIYERARSI KALKANI] ${guild.name} sunucusunda ${executorUser.tag} tarafından ${targetUser.tag} kullanıcısına hiyerarşi ihlali içeren BAN uygulandı! Geri alınıyor...`);

        // 1. Yasaklamayı derhal geri al (Unban)
        let unbanBasarili = false;
        try {
            await guild.bans.remove(targetUser.id, `Hiyerarşi Kalkanı: ${executorUser.tag} tarafından yapılan yetkisiz üst yönetim banı iptal edildi.`);
            unbanBasarili = true;
        } catch (unbanErr) {
            console.error('[HIYERARSI KALKANI] Unban işlemi başarısız:', unbanErr.message);
        }

        // 2. Kural ihlali yapan yetkiliyi sustur (Timeout 24 saat)
        let timeoutBasarili = false;
        const rogueMember = await guild.members.fetch(executorUser.id).catch(() => null);
        if (rogueMember && rogueMember.moderatable) {
            try {
                await rogueMember.timeout(
                    24 * 60 * 60 * 1000, 
                    'Hiyerarşi İhlali: Üst yönetime / eşit yetkiye yetkisiz doğrudan ban girişimi!'
                );
                timeoutBasarili = true;
            } catch (timeErr) {
                console.warn('[HIYERARSI KALKANI] Yetkiliye timeout atılamadı:', timeErr.message);
            }
        }

        // 3. Güvenlik Alert Logu Gönder (Application Emojileriyle)
        const embed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setTitle(`${EMOJILER.kalkan || ''} HİYERARŞİ VE ÜST YÖNETİM KALKANI TETİKLENDİ`)
            .setDescription([
                `${EMOJILER.uyari || ''} **Yetkisiz Doğrudan Ban Girişimi Engellendi!**`,
                `Alt yetkili veya yetkisiz personel, üst yöneticiye karşı ban işlemi uygulamaya çalıştı.`,
                '',
                `**Hedef Üst Yönetim:** <@${targetUser.id}> (\`${targetUser.tag || targetUser.id}\`)`,
                `**İşlemi Yapan Yetkili:** <@${executorUser.id}> (\`${executorUser.tag || executorUser.id}\`)`,
                `**İhlal Nedeni:** ${kontrol.sebep || 'Hiyerarşi İhlali'}`,
                `**Müdahale Sonucu:**`,
                `• Hedefin Yasaklanması Kaldırıldı: ${unbanBasarili ? `${EMOJILER.onay || ''} Başarılı` : `${EMOJILER.ret || ''} Başarısız`}`,
                `• İhlal Yapan Yetkili Cezalandırıldı (24h Timeout): ${timeoutBasarili ? `${EMOJILER.onay || ''} Uygulandı` : `${EMOJILER.ret || ''} Uygulanamadı`}`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Üst Yönetim Muhafızı' })
            .setTimestamp();

        // Yönetim kanalına veya hata/güvenlik log kanalına bildir
        const logKanalId = YONETIM_KANAL_ID || HATA_LOG_KANAL_ID;
        const logKanali = guild.channels.cache.get(logKanalId) || await guild.channels.fetch(logKanalId).catch(() => null);
        if (logKanali && logKanali.isTextBased()) {
            await logKanali.send({ embeds: [embed] }).catch(() => null);
        }

        // Dashboard Canlı Bildirim Yayını
        try {
            const { broadcastEvent } = require('../../dashboard/server.js');
            broadcastEvent('security_alert', {
                title: 'Hiyerarşi İhlali Engellendi',
                target: targetUser.tag || targetUser.id,
                executor: executorUser.tag || executorUser.id,
                action: 'unban_override',
                guild: guild.name
            });
        } catch {}
    }
}

module.exports = HiyerarsiKalkani;
