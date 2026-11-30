'use strict';

const { sesAktivitesiKaydet } = require('../cekilisMotoru.js');

module.exports = {
    id: 'ses_aktivite',
    name: 'Ses Aktivite & XP Motoru',
    version: '1.0.0',
    priority: 60,
    enabled: true,

    events: {
        async voiceStateUpdate(oldState, newState, core) {
            const member = newState.member || oldState.member;
            if (!member || member.user.bot) return;

            const guild = newState.guild || oldState.guild;
            const ayarlar = await core.getGuildSettings(guild.id);
            if (!ayarlar?.eulaOnay) return;

            try {
                await sesAktivitesiKaydet(oldState, newState);
            } catch (err) {
                console.error('[sesAktivite.module] Hata:', err.message);
            }
        }
    }
};
