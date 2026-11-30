'use strict';

const { AuditLogEvent, Events, EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder } = require('../sistemler/logMotoru.js');
const { raporla } = require('../sistemler/hataYoneticisi.js');

const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    name: Events.WebhooksUpdate,
    async execute(channel) {
        if (!channel?.guild) return;
        const guild = channel.guild;

        try {
            const ayarlar = await db.veriyiGetir(guild.id);
            if (!ayarlar?.antiNuke?.aktif && !ayarlar?.korumalar?.webhook?.aktif) return;

            const audit = await auditKaydiBul(
                guild,
                AuditLogEvent.WebhookCreate,
                kayit => kayit.target?.channelId === channel.id || (Date.now() - kayit.createdTimestamp) < 5000,
                { gecikmeMs: 700, zamanAraligiMs: 8000 }
            );

            if (!audit || !audit.executor || audit.executor.id === guild.ownerId || audit.executor.id === guild.client.user.id) {
                return;
            }

            const izinliler = Array.isArray(ayarlar.antiNuke?.izinliKullanicilar) ? ayarlar.antiNuke.izinliKullanicilar : [];
            if (izinliler.includes(audit.executor.id)) return;

            // Yetkisiz webhook bulundu! Kanalın webhooklarını çek ve şüpheliyi sil
            const webhooks = await channel.fetchWebhooks().catch(() => null);
            if (webhooks) {
                for (const [, wh] of webhooks) {
                    if (wh.owner?.id === audit.executor.id) {
                        await wh.delete('Yukiora Zırhlı Koruma: Yetkisiz Webhook Tespit Edildi').catch(() => null);
                    }
                }
            }

            const logEmbed = new EmbedBuilder()
                .setColor('#e74c3c')
                .setTitle(`${EMOJILER.alarm} ZIRHLI KORUMA: Yetkisiz Webhook Engellendi!`)
                .setDescription([
                    `**Kanal:** <#${channel.id}>`,
                    `**Tetikleyen:** <@${audit.executor.id}> (${audit.executor.tag})`,
                    `**İşlem:** Oluşturulan izinsiz webhook derhal imha edildi.`
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            await logGonder(guild, ayarlar, 'moderasyon', 'koruma', { embeds: [logEmbed] }).catch(() => null);
        } catch (error) {
            console.error('[HATA - events/webhookUpdate.js]', error);
            await raporla(error, { client: guild.client, guildId: guild.id, komutEvent: 'event:webhookUpdate' }).catch(() => null);
        }
    }
};
