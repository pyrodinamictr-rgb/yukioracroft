'use strict';

const { mesajAktivitesiKaydet } = require('../cekilisMotoru.js');

module.exports = {
    id: 'cekilis',
    name: 'Çekiliş Aktivite Motoru',
    version: '1.0.0',
    priority: 50,
    enabled: true,

    events: {
        async messageCreate(message, core) {
            if (message.author.bot || !message.guild) return;

            const ayarlar = await core.getGuildSettings(message.guild.id);
            if (!ayarlar?.eulaOnay) return;

            try {
                await mesajAktivitesiKaydet(message);
            } catch (err) {
                console.error('[cekilis.module] Çekiliş aktivite hatası:', err.message);
            }
        }
    }
};
