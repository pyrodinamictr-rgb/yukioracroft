const { Events } = require('discord.js');

module.exports = {
    name: Events.GuildDelete,
    async execute(guild, client) {
        console.log(`[Sunucu] Sunucudan ayrıldım / çıkarıldım: ${guild.name} (${guild.id})`);

        try {
            // İlgili sunucuya ait mesaj hafızası ve cooldown önbelleğini temizle
            if (client.mesajHafizasi) {
                client.mesajHafizasi.sweep((_, key) => key.startsWith(`${guild.id}:`));
            }
            if (client.cooldowns) {
                client.cooldowns.sweep((_, key) => key.startsWith(`${guild.id}:`));
            }
        } catch (error) {
            console.error(`[HATA - events/guildDelete.js]`, error);
        }
    }
};
