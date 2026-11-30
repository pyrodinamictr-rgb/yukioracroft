const { AuditLogEvent, EmbedBuilder, Events } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    name: Events.GuildEmojiCreate,
    async execute(emoji) {
        const ayarlar = await db.veriyiGetir(emoji.guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'emoji_olaylari')) return;
        const audit = await auditKaydiBul(
            emoji.guild,
            AuditLogEvent.EmojiCreate,
            kayit => kayit.target?.id === emoji.id,
            { gecikmeMs: 400 }
        );
        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.parilti} Emoji Oluşturuldu`)
            .setDescription(`**Emoji:** ${emoji} \`${emoji.name}\`\n**İşlemi Yapan:** ${audit?.executor ? `<@${audit.executor.id}>` : 'Bilinmiyor / Sistem'}`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(emoji.guild, ayarlar, 'sunucu', 'emoji_olaylari', { embeds: [embed] });
    }
};
