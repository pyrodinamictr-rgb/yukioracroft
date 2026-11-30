'use strict';

const { EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('./emojiler.js');

const CEZALAR_KANAL_ID = '1535179747326435348';
const UYARI_LOG_KANAL_ID = '1535537692459409469';
const UYARI_SILME_LOG_KANAL_ID = '1536269375550521354';
const MUTE_LOG_KANAL_ID = '1536295792376287333';

const sonBanLoglari = new Map(); // key: `${guildId}:${hedefId}`, value: timestamp

/**
 * Moderasyon işlemlerini türüne göre ilgili resmi log kanalına (uyarı, uyarı silme, mute veya genel cezalar)
 * standartlaştırılmış, GIF içermeyen temiz embed ile düşürür.
 */
async function cezalarKanalinaLogDusun({
    guild,
    hedefId,
    hedefTag = null,
    yetkiliId = null,
    yetkiliTag = null,
    islemTuru, // 'ban' | 'kick' | 'uyari' | 'uyari_sil' | 'karantina' | 'timeout' | 'unban' | 'unmute'
    sebep = 'Sebep belirtilmedi.'
}) {
    if (!guild || !hedefId) return false;

    // Ban tekrarlama koruması (15 saniye içinde aynı sunucu & üye için yalnızca 1 kere log atılır)
    if (islemTuru === 'ban') {
        const anahtar = `${guild.id}:${hedefId}`;
        const sonZaman = sonBanLoglari.get(anahtar) || 0;
        if (Date.now() - sonZaman < 15000) {
            return true; // Daha önce loglandı, mükerrer mesajı engelle
        }
        sonBanLoglari.set(anahtar, Date.now());
        if (sonBanLoglari.size > 200) {
            const esik = Date.now() - 60000;
            for (const [k, v] of sonBanLoglari.entries()) {
                if (v < esik) sonBanLoglari.delete(k);
            }
        }
    }

    try {
        const { COLORS, getEmoji, formatDiscordTimestamp } = require('./tasarim/designSystem.js');
        let hedefKanalId = CEZALAR_KANAL_ID;
        let islemBaslik = 'Disiplin İşlemi';
        let renk = COLORS.ERROR;
        let islemEmoji = getEmoji('moderation.ban');

        switch (islemTuru) {
            case 'uyari':
                hedefKanalId = UYARI_LOG_KANAL_ID;
                islemBaslik = 'Resmi Ceza Rehberi Uyarısı (Warn)';
                renk = COLORS.WARNING;
                islemEmoji = getEmoji('moderation.warn');
                break;
            case 'uyari_sil':
            case 'uyarisil':
            case 'af':
                hedefKanalId = UYARI_SILME_LOG_KANAL_ID;
                islemBaslik = 'Ceza / Uyarı Kaydı Silindi (Affedildi)';
                renk = COLORS.SUCCESS;
                islemEmoji = getEmoji('moderation.clear');
                break;
            case 'timeout':
                hedefKanalId = MUTE_LOG_KANAL_ID;
                islemBaslik = 'Geçici Susturma (Timeout)';
                renk = COLORS.WARNING;
                islemEmoji = getEmoji('moderation.timeout');
                break;
            case 'unmute':
                hedefKanalId = MUTE_LOG_KANAL_ID;
                islemBaslik = 'Susturma Kaldırıldı (Unmute)';
                renk = COLORS.SUCCESS;
                islemEmoji = getEmoji('security.unlock');
                break;
            case 'ban':
                hedefKanalId = CEZALAR_KANAL_ID;
                islemBaslik = 'Sunucudan Yasaklama (Ban)';
                renk = COLORS.CRITICAL;
                islemEmoji = getEmoji('moderation.ban');
                break;
            case 'kick':
                hedefKanalId = CEZALAR_KANAL_ID;
                islemBaslik = 'Sunucudan Atılma (Kick)';
                renk = COLORS.WARNING;
                islemEmoji = getEmoji('moderation.kick');
                break;
            case 'karantina':
                hedefKanalId = CEZALAR_KANAL_ID;
                islemBaslik = 'Güvenlik Karantinası (Jail)';
                renk = COLORS.YUKIORA_PURPLE;
                islemEmoji = getEmoji('moderation.jail');
                break;
            case 'unban':
                hedefKanalId = CEZALAR_KANAL_ID;
                islemBaslik = 'Yasak Kaldırma (Unban)';
                renk = COLORS.SUCCESS;
                islemEmoji = getEmoji('moderation.unban');
                break;
        }

        const kanal = guild.channels?.cache?.get(hedefKanalId)
            || await guild.channels?.fetch?.(hedefKanalId).catch(() => null);

        if (!kanal || !kanal.isTextBased()) {
            console.warn(`[CezalarLog] Kanal bulunamadı veya metin kanalı değil: ${hedefKanalId}`);
            return false;
        }

        const embed = new EmbedBuilder()
            .setColor(renk)
            .setTitle(`${islemEmoji} Ceza Bildirimi • ${islemBaslik}`)
            .addFields(
                { name: `${getEmoji('ui.user')} Hedef Üye`, value: `<@${hedefId}> (\`${hedefTag || hedefId}\`)`, inline: true },
                { name: `${getEmoji('registration.staff')} Yetkili`, value: yetkiliId ? `<@${yetkiliId}>${yetkiliTag ? ` (\`${yetkiliTag}\`)` : ''}` : 'Otomatik Sistem', inline: true },
                { name: `${getEmoji('ui.clock')} Zaman`, value: formatDiscordTimestamp(Date.now(), 'R'), inline: true },
                { name: `${getEmoji('ui.logs')} Sebep`, value: String(sebep || 'Sebep belirtilmedi.').slice(0, 1024), inline: false }
            )
            .setFooter({ text: `Hedef ID: ${hedefId} • Yukiora Moderasyon` })
            .setTimestamp();

        await kanal.send({
            embeds: [embed],
            allowedMentions: { parse: [] }
        });
        return true;
    } catch (error) {
        console.warn(`[CezalarLog] Log iletim hatası (${hedefId}):`, error.message);
        return false;
    }
}

module.exports = {
    CEZALAR_KANAL_ID,
    UYARI_LOG_KANAL_ID,
    UYARI_SILME_LOG_KANAL_ID,
    MUTE_LOG_KANAL_ID,
    cezalarKanalinaLogDusun
};
