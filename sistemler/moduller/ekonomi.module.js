'use strict';

const ekonomiBeklemeHafizasi = new Map(); // guildId:userId -> sonZaman

module.exports = {
    id: 'ekonomi',
    name: 'Ekonomi ve Bakiye Motoru',
    version: '1.0.0',
    priority: 35,
    enabled: true,

    events: {
        async messageCreate(message, core) {
            if (message.author.bot || !message.guild) return;

            const ayarlar = await core.getGuildSettings(message.guild.id);
            if (!ayarlar?.eulaOnay || ayarlar?.ekonomi?.aktif === false) return;

            const userId = message.author.id;
            const guildId = message.guild.id;
            const anahtar = `${guildId}:${userId}`;
            const suAn = Date.now();
            const sonZaman = ekonomiBeklemeHafizasi.get(anahtar) || 0;

            if (suAn - sonZaman < 60_000) return;
            ekonomiBeklemeHafizasi.set(anahtar, suAn);

            const kazanilanPara = Math.floor(Math.random() * (10 - 5 + 1)) + 5;
            try {
                await core.db.bakiyeGuvenliEkle(guildId, userId, kazanilanPara);
            } catch (err) {
                console.error('[ekonomi.module] Bakiye ekleme hatası:', err.message);
            }
        }
    }
};
