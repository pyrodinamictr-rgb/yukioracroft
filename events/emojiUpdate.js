const { AuditLogEvent, EmbedBuilder, Events } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    name: Events.GuildEmojiUpdate,
    async execute(oldEmoji, newEmoji) {
        if (oldEmoji.name === newEmoji.name) return;
        const ayarlar = await db.veriyiGetir(newEmoji.guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'emoji_olaylari')) return;
        const audit = await auditKaydiBul(
            newEmoji.guild,
            AuditLogEvent.EmojiUpdate,
            kayit => kayit.target?.id === newEmoji.id,
            { gecikmeMs: 400 }
        );
        const embed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle(`${EMOJILER.parilti} Emoji Güncellendi`)
            .setDescription(`**Emoji:** ${newEmoji}\n**Eski İsim:** \`${oldEmoji.name}\`\n**Yeni İsim:** \`${newEmoji.name}\`\n**İşlemi Yapan:** ${audit?.executor ? `<@${audit.executor.id}>` : 'Bilinmiyor / Sistem'}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(newEmoji.guild, ayarlar, 'sunucu', 'emoji_olaylari', { embeds: [embed] });
    }
};
