const { EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { logGonder } = require('../sistemler/logMotoru.js');
const { raporla } = require('../sistemler/hataYoneticisi.js');
const { tercihAktifMi, butonSatiriOlustur } = require('../sistemler/dmBildirimTercihi.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

/**
 * Discord embed field sınırına (maks 1024 karakter) uygun güvenli metin biçimlendirici
 */
function formatKisaMetin(metin, maxUzunluk = 980) {
    if (!metin || typeof metin !== 'string' || !metin.trim()) {
        return '*[İçerik Yok / Görsel / Embed]*';
    }
    let temiz = metin.replace(/```/g, "'''").trim();
    if (temiz.length > maxUzunluk) {
        temiz = temiz.slice(0, maxUzunluk - 18) + '... (kısaltıldı)';
    }
    return `\`\`\`\n${temiz}\n\`\`\``;
}

async function silinenMesajBildirimiGonder(message, hedefKullanici, client) {
    try {
        const bildirimAcik = await tercihAktifMi(hedefKullanici.id, 'mesaj_silme');
        if (!bildirimAcik) return;

        const hayaletEmbed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setTitle(`${EMOJILER.kalkan} Hayalet Etiket Yakalandı!`)
            .setDescription(`**${message.guild.name}** sunucusunda biri seni etiketledi ama mesajı anında sildi. İşte detaylar:`)
            .addFields(
                { name: 'Etiketi Atan', value: `<@${message.author.id}> (\`${message.author.tag}\`)`, inline: true },
                { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
                { name: 'Silinen Mesajın İçeriği', value: formatKisaMetin(message.content) }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        await hedefKullanici.send({
            embeds: [hayaletEmbed],
            components: [butonSatiriOlustur('mesaj_silme', true)]
        }).catch(error => {
            if (error?.code !== 50007 && !error?.message?.includes('Cannot send messages to this user')) {
                console.warn('[UYARI - messageDelete DM gönderilemedi]', error.message);
            }
        });
    } catch (err) {
        console.error('[HATA - events/messageDelete.js:dm]', err);
        await raporla(err, {
            client,
            guildId: message.guild.id,
            userId: message.author.id,
            komutEvent: 'event:messageDelete:dm'
        });
    }
}

module.exports = {
    name: 'messageDelete',
    async execute(message, client) {
        if (!message.guild || !message.author || message.author.bot) return;

        // CANLI TÜM KANALLAR CHAT, ÇIKARTMA & EMOJİ LOG MOTORU (Kanal: 1575710990178459739)
        try {
            const kapsamliLog = require('../sistemler/kapsamliChatLogMotoru.js');
            kapsamliLog.mesajSilindiLog(message, client);
        } catch {}

        // ==========================================
        // BÖLÜM 1: SUNUCU LOG SİSTEMİ (Mevcut Kodun)
        // ==========================================
        const ayarlar = (await db.veriyiGetir(message.guild.id)) || {};
        const dmBildirimAktif = ayarlar.dmBildirimleri?.mesajSilme === true;
        const embed = new EmbedBuilder()
                    .setColor('#e74c3c')
                    .setAuthor({ name: 'Bir Mesaj Silindi!', iconURL: message.author.displayAvatarURL?.({ dynamic: true }) || undefined })
                    .setDescription(`**Mesaj Sahibi:** <@${message.author.id}> (${message.author.tag})\n**Kanal:** <#${message.channel.id}>\n\n**Silinen Mesaj:**\n${formatKisaMetin(message.content, 2000)}`)
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

        if (message.attachments?.size > 0) {
            embed.addFields({ name: 'Eklentiler', value: `${message.attachments.size} adet dosya/resim silindi.` });
        }
        await logGonder(message.guild, ayarlar, 'mesaj', 'silinen', { embeds: [embed] })
            .catch(error => raporla(error, {
                client,
                guildId: message.guild.id,
                userId: message.author.id,
                komutEvent: 'event:messageDelete:log'
            }));

        // ==========================================
        // BÖLÜM 2: HAYALET ETİKET (GHOST PING) KALKANI
        // ==========================================
        if (!dmBildirimAktif) return;
        const etiketlenenKullanicilar = message.mentions.users;

        // Eğer silinen mesajda birileri etiketlenmişse
        if (etiketlenenKullanicilar && etiketlenenKullanicilar.size > 0) {
            const hedefler = [...etiketlenenKullanicilar.values()]
                .filter(kullanici => kullanici.id !== message.author.id && !kullanici.bot);
            for (const hedefKullanici of hedefler) {
                await silinenMesajBildirimiGonder(message, hedefKullanici, client);
            }
        }
    }
};
