'use strict';

const { mesajiIncele } = require('../guvenlikMotoru.js');

module.exports = {
    id: 'automod',
    name: 'Oto-Moderatör & Güvenlik Kalkanı',
    version: '1.0.0',
    priority: 10, // En yüksek öncelik: Zararlı içerik hemen engellenmeli
    enabled: true,

    async onInit(core) {
        console.log('🛡️ [Modül] AutoMod güvenlik motoru devrede.');
    },

    events: {
        async messageCreate(message, core) {
            if (message.author.bot || !message.guild) return false;

            const WhitelistMotoru = require('../whitelistMotoru.js');
            if (WhitelistMotoru.isDeveloper(message.author.id)) return false;

            const uyeNesnesi = message.member || { id: message.author.id, guild: message.guild };
            const muafiyetler = await WhitelistMotoru.uyeMuafiyetleriniGetir(message.guild.id, uyeNesnesi);
            if (muafiyetler.full || muafiyetler.automod) return false;

            // Partner veya Desk kanalındaysa reklam / link filtresinden otomatik muaf tut
            try {
                const { getPartnerContext } = require('../partner');
                const partnerCtx = core.partner || getPartnerContext(core.client);
                if (partnerCtx?.settingsRepo) {
                    const pChId = partnerCtx.settingsRepo.get(message.guild.id, 'partner_channel_id');
                    const dChId = partnerCtx.settingsRepo.get(message.guild.id, 'partner_desk_channel_id');
                    if ((pChId && message.channel.id === pChId) || (dChId && message.channel.id === dChId)) {
                        muafiyetler.reklam_link = true;
                    }
                }
            } catch {}

            const ayarlar = await core.getGuildSettings(message.guild.id);
            if (!ayarlar || !ayarlar.eulaOnay) return false;

            try {
                const engellendi = await mesajiIncele(message, core.client, ayarlar, muafiyetler);
                if (engellendi) {
                    return true; // Pipeline'ı durdur (Mesaj silindi/engellendi, XP vs verilmesin)
                }
            } catch (err) {
                console.error('[automod.module] Mesaj inceleme hatası:', err.message);
            }
            return false;
        }
    }
};
