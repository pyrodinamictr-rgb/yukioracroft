const { Events, EmbedBuilder, AuditLogEvent, AttachmentBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');

module.exports = {
    name: Events.MessageBulkDelete,
    async execute(messages, channel) {
        if (!channel.guild) return;
        const ayarlar = await db.veriyiGetir(channel.guild.id);
        if (!logKanalIdGetir(ayarlar, 'mesaj', 'toplu_silinen')) return;
        const mesajIcerikleri = messages.map(mesaj => {
            const yazar = mesaj.author ? `${mesaj.author.tag} (${mesaj.author.id})` : 'Bilinmeyen Kullanıcı';
            const icerik = mesaj.content || '[Sadece görsel/embed veya içerik yok]';
            const tarih = mesaj.createdAt
                ? new Date(mesaj.createdAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })
                : 'Bilinmeyen Tarih';
            return `[${tarih}] ${yazar}:\n${icerik}\n`;
        }).reverse().join('\n------------------------------------------------\n\n');
        const dosya = new AttachmentBuilder(Buffer.from(mesajIcerikleri, 'utf8'), {
            name: 'silinen_mesajlar_karakutu.txt'
        });
        const audit = await auditKaydiBul(
            channel.guild,
            AuditLogEvent.MessageBulkDelete,
            kayit => kayit.target?.id === channel.id,
            { gecikmeMs: 1_200, zamanAraligiMs: 12_000 }
        );
        const yapanKisi = audit?.executor
            ? `<@${audit.executor.id}> (${audit.executor.tag})`
            : 'Bilinmiyor / Audit kaydı bulunamadı';
        const embed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setAuthor({ name: 'Toplu Mesaj Temizliği Yapıldı', iconURL: channel.guild.iconURL({ extension: 'png' }) || undefined })
            .setDescription(`**Kanal:** <#${channel.id}> (\`${channel.name}\`)\n**Silinen Mesaj Sayısı:** \`${messages.size}\`\n**İşlemi Yapan:** ${yapanKisi}\n\nSilinen içerikler ekli kara kutu dosyasındadır.`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        await logGonder(channel.guild, ayarlar, 'mesaj', 'toplu_silinen', {
            embeds: [embed], files: [dosya], allowedMentions: { parse: [] }
        });
    }
};
