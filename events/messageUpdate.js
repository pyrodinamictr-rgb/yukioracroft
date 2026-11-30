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

async function duzenlenenMesajBildirimiGonder(oldMessage, newMessage, hedefKullanici, client) {
    try {
        const bildirimAcik = await tercihAktifMi(hedefKullanici.id, 'mesaj_duzenleme');
        if (!bildirimAcik) return;

        const hayaletEmbed = new EmbedBuilder()
            .setColor('#e67e22')
            .setTitle(`${EMOJILER.kalkan} Etiketlendiğin Mesaj Değiştirildi!`)
            .setDescription(`**${oldMessage.guild.name}** sunucusunda biri seni etiketlediği mesajın içeriğini sonradan değiştirdi. İşte oynamadan önceki hali ve sonraki hali:`)
            .addFields(
                { name: 'Düzenleyen', value: `<@${oldMessage.author.id}> (\`${oldMessage.author.tag}\`)`, inline: true },
                { name: 'Kanal', value: `<#${oldMessage.channel.id}>`, inline: true },
                { name: 'Senin Etiketlendiğin İlk Mesaj', value: formatKisaMetin(oldMessage.content) },
                { name: 'Düzenlenen Yeni Mesaj', value: formatKisaMetin(newMessage.content) }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        await hedefKullanici.send({
            embeds: [hayaletEmbed],
            components: [butonSatiriOlustur('mesaj_duzenleme', true)]
        }).catch(error => {
            if (error?.code !== 50007 && !error?.message?.includes('Cannot send messages to this user')) {
                console.warn('[UYARI - messageUpdate DM gönderilemedi]', error.message);
            }
        });
    } catch (err) {
        console.error('[HATA - events/messageUpdate.js:dm]', err);
        await raporla(err, {
            client,
            guildId: oldMessage.guild.id,
            userId: oldMessage.author.id,
            komutEvent: 'event:messageUpdate:dm'
        });
    }
}

module.exports = {
    name: 'messageUpdate',
    async execute(oldMessage, newMessage, client) {
        if (!oldMessage.guild || !newMessage.guild || !oldMessage.author || !newMessage.author || oldMessage.author.bot) return;

        // Sadece yazı değiştiyse çalış
        if (oldMessage.content === newMessage.content) return;

        // CANLI TÜM KANALLAR CHAT, ÇIKARTMA & EMOJİ LOG MOTORU (Kanal: 1575710990178459739)
        try {
            const kapsamliLog = require('../sistemler/kapsamliChatLogMotoru.js');
            kapsamliLog.mesajDuzenlendiLog(oldMessage, newMessage, client);
        } catch {}

        // ==========================================
        // BÖLÜM 1: SUNUCU LOG SİSTEMİ
        // ==========================================
        const ayarlar = (await db.veriyiGetir(newMessage.guild.id)) || {};
        const dmBildirimAktif = ayarlar.dmBildirimleri?.mesajDuzenleme === true;
        const embed = new EmbedBuilder()
                    .setColor('#f39c12')
                    .setAuthor({ name: 'Bir Mesaj Düzenlendi!', iconURL: newMessage.author.displayAvatarURL?.({ dynamic: true }) || undefined })
                    .setDescription(`**Mesaj Sahibi:** <@${newMessage.author.id}> (${newMessage.author.tag})\n**Kanal:** <#${newMessage.channel.id}> | [Mesaja Git](${newMessage.url})`)
                    .addFields(
                        { name: 'Eski Hali', value: formatKisaMetin(oldMessage.content) },
                        { name: 'Yeni Hali', value: formatKisaMetin(newMessage.content) }
                    )
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

        await logGonder(newMessage.guild, ayarlar, 'mesaj', 'duzenlenen', { embeds: [embed] })
            .catch(error => raporla(error, {
                client,
                guildId: newMessage.guild.id,
                userId: newMessage.author.id,
                komutEvent: 'event:messageUpdate:log'
            }));

        // ==========================================
        // BÖLÜM 2: ETİKETLİ MESAJ DEĞİŞİM KALKANI (YENİ MANTIK)
        // ==========================================
        if (!dmBildirimAktif) return;
        const eskiEtiketler = oldMessage.mentions.users;
        const eskiIcerik = oldMessage.content || "";

        if (eskiEtiketler && eskiEtiketler.size > 0) {
            const hedefler = [...eskiEtiketler.values()].filter(kullanici =>
                kullanici.id !== oldMessage.author.id
                && !kullanici.bot
                && eskiIcerik.includes(kullanici.id));
            for (const hedefKullanici of hedefler) {
                await duzenlenenMesajBildirimiGonder(oldMessage, newMessage, hedefKullanici, client);
            }
        }
    }
};
