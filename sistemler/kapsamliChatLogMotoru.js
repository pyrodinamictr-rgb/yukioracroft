'use strict';

const { EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('./emojiler.js');
const { getEmoji } = require('./tasarim/designSystem.js');

/**
 * Yukiora Kurumsal - Kapsamlı Canlı Chat, Çıkartma & Emoji Log Motoru
 * Sunucudaki tüm kanallarda yazılan mesajları, çıkartmaları, emojileri ve medya eklerini
 * profilleriyle birlikte belirlenen log kanalına anlık olarak aktarır.
 */

const LOG_KANAL_ID = '1575710990178459739';

// Güvenli karakter sınırlandırıcı
function formatMetin(metin, max = 1000) {
    if (!metin || typeof metin !== 'string' || !metin.trim()) {
        return '*[Metin İçeriği Yok]*';
    }
    const temiz = metin.trim();
    if (temiz.length > max) {
        return temiz.slice(0, max - 15) + '... *(kısaltıldı)*';
    }
    return temiz;
}

// ==========================================
// KUYRUK VE HIZ BARIYERİ (BURST BATCH SENDER)
// ==========================================
const embedKuyrugu = [];
let kuyrukIslemde = false;
let flushTimer = null;

function kuyrugaEkle(embed, client) {
    if (!embed || !client) return;
    embedKuyrugu.push(embed);

    if (!flushTimer) {
        flushTimer = setTimeout(() => {
            flushTimer = null;
            void kuyruguBosalt(client);
        }, 500);
    }
}

async function kuyruguBosalt(client) {
    if (kuyrukIslemde || embedKuyrugu.length === 0) return;
    kuyrukIslemde = true;

    try {
        const kanal = client.channels?.cache?.get(LOG_KANAL_ID)
            || await client.channels?.fetch?.(LOG_KANAL_ID).catch(() => null);

        if (!kanal || !kanal.isTextBased() || typeof kanal.send !== 'function') {
            embedKuyrugu.length = 0; // Kanal erişilemezse hafızayı temizle
            kuyrukIslemde = false;
            return;
        }

        while (embedKuyrugu.length > 0) {
            // Discord tek API çağrısında en fazla 10 embed gönderilmesine izin verir
            const paket = embedKuyrugu.splice(0, 10);
            try {
                await kanal.send({ embeds: paket });
            } catch (err) {
                console.error('[KapsamliLogMotoru Gönderim Hatası]:', err?.message || err);
                await new Promise(r => setTimeout(r, 1000));
                break;
            }

            if (embedKuyrugu.length > 0) {
                await new Promise(r => setTimeout(r, 600));
            }
        }
    } catch (e) {
        console.error('[KapsamliLogMotoru Kuyruk Hatası]:', e?.message || e);
    } finally {
        kuyrukIslemde = false;
        if (embedKuyrugu.length > 0 && !flushTimer) {
            flushTimer = setTimeout(() => {
                flushTimer = null;
                void kuyruguBosalt(client);
            }, 600);
        }
    }
}

// ==========================================
// 1. MESAJ GÖNDERİLDİ LOGU (HER KANAL)
// ==========================================
function mesajGonderildiLog(message, client) {
    try {
        if (!message.guild || !message.channel || message.author?.bot) return;
        if (message.channel.id === LOG_KANAL_ID) return; // Kendi log kanalını kaydetme

        const author = message.author;
        const member = message.member;
        const displayName = member?.displayName || author.username;
        const avatarUrl = author.displayAvatarURL({ dynamic: true, size: 256 });

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setAuthor({
                name: `${displayName} (@${author.tag})`,
                iconURL: avatarUrl,
                url: message.url
            })
            .setThumbnail(avatarUrl)
            .setFooter({ text: `Yukiora Chat Log • #${message.channel.name}` })
            .setTimestamp(message.createdAt || new Date());

        const aciklamaSatirlari = [
            `${getEmoji('tech.logs')} **Yeni Mesaj Gönderildi**`,
            `> ${getEmoji('ui.user')} **Yazan:** <@${author.id}> (\`${author.tag}\` • ID: \`${author.id}\`)`,
            `> ${getEmoji('ui.pin')} **Kanal:** <#${message.channel.id}> (\`#${message.channel.name}\`) • [Mesaja Git](${message.url})`
        ];

        // Yanıtlanan mesaj bilgisi
        if (message.reference?.messageId) {
            aciklamaSatirlari.push(`> ${getEmoji('ui.link')} **Yanıtlanan:** [Mesaja Git](https://discord.com/channels/${message.guild.id}/${message.channel.id}/${message.reference.messageId})`);
        }

        // Metin içeriği
        const metin = formatMetin(message.content, 1200);
        aciklamaSatirlari.push(`\n**İçerik:**\n${metin}`);

        // Çıkartmalar (Stickers)
        if (message.stickers && message.stickers.size > 0) {
            const cikartmaMetinleri = [];
            let ilkCikartmaUrl = null;
            message.stickers.forEach(s => {
                const sUrl = s.url || `https://media.discordapp.net/stickers/${s.id}.png`;
                cikartmaMetinleri.push(`${getEmoji('ui.info')} **Çıkartma:** [${s.name}](${sUrl}) (\`${s.id}\`)`);
                if (!ilkCikartmaUrl) ilkCikartmaUrl = sUrl;
            });
            aciklamaSatirlari.push(`\n${cikartmaMetinleri.join('\n')}`);
            if (ilkCikartmaUrl) {
                embed.setImage(ilkCikartmaUrl);
            }
        }

        // Özel Discord Emojileri
        const ozelEmojiler = message.content?.match(/<a?:([a-zA-Z0-9_]+):([0-9]+)>/g) || [];
        if (ozelEmojiler.length > 0) {
            const tekilEmojiler = [...new Set(ozelEmojiler)];
            aciklamaSatirlari.push(`\n${getEmoji('ui.sparkles')} **Kullanılan Emojiler:** ${tekilEmojiler.slice(0, 15).join(' ')}`);
        }

        // Medya / Dosya Eklentileri
        if (message.attachments && message.attachments.size > 0) {
            const ekSatirlari = [];
            let ilkGorsel = null;
            message.attachments.forEach(a => {
                ekSatirlari.push(`${getEmoji('ui.link')} [${a.name}](${a.url}) (\`${(a.size / 1024).toFixed(1)} KB\`)`);
                const isImage = a.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(a.name);
                if (isImage && !ilkGorsel) ilkGorsel = a.url;
            });
            aciklamaSatirlari.push(`\n**Dosya Eklentileri:**\n${ekSatirlari.join('\n')}`);
            if (ilkGorsel) {
                embed.setImage(ilkGorsel);
            }
        }

        embed.setDescription(aciklamaSatirlari.join('\n'));
        kuyrugaEkle(embed, client);
    } catch (err) {
        console.error('[KapsamliLogMotoru.mesajGonderildiLog]', err?.message || err);
    }
}

// ==========================================
// 2. MESAJ DÜZENLENDİ LOGU
// ==========================================
function mesajDuzenlendiLog(oldMessage, newMessage, client) {
    try {
        if (!newMessage.guild || !newMessage.channel || newMessage.author?.bot) return;
        if (newMessage.channel.id === LOG_KANAL_ID) return;
        if (oldMessage?.content === newMessage?.content) return;

        const author = newMessage.author;
        const member = newMessage.member;
        const displayName = member?.displayName || author.username;
        const avatarUrl = author.displayAvatarURL({ dynamic: true, size: 256 });

        const embed = new EmbedBuilder()
            .setColor('#FEE75C')
            .setAuthor({
                name: `${displayName} (@${author.tag})`,
                iconURL: avatarUrl,
                url: newMessage.url
            })
            .setThumbnail(avatarUrl)
            .setFooter({ text: `Yukiora Mesaj Düzenleme • #${newMessage.channel.name}` })
            .setTimestamp(new Date());

        const aciklamaSatirlari = [
            `${getEmoji('ui.edit')} **Mesaj Düzenlendi**`,
            `> ${getEmoji('ui.user')} **Yazan:** <@${author.id}> (\`${author.tag}\` • ID: \`${author.id}\`)`,
            `> ${getEmoji('ui.pin')} **Kanal:** <#${newMessage.channel.id}> (\`#${newMessage.channel.name}\`) • [Mesaja Git](${newMessage.url})`,
            `\n**Eski Hali:**\n${formatMetin(oldMessage?.content, 800)}`,
            `\n**Yeni Hali:**\n${formatMetin(newMessage?.content, 800)}`
        ];

        embed.setDescription(aciklamaSatirlari.join('\n'));
        kuyrugaEkle(embed, client);
    } catch (err) {
        console.error('[KapsamliLogMotoru.mesajDuzenlendiLog]', err?.message || err);
    }
}

// ==========================================
// 3. MESAJ SİLİNDİ LOGU
// ==========================================
function mesajSilindiLog(message, client) {
    try {
        if (!message.guild || !message.channel || message.author?.bot) return;
        if (message.channel.id === LOG_KANAL_ID) return;

        const author = message.author;
        const member = message.member;
        const displayName = member?.displayName || author.username;
        const avatarUrl = author.displayAvatarURL({ dynamic: true, size: 256 });

        const embed = new EmbedBuilder()
            .setColor('#ED4245')
            .setAuthor({
                name: `${displayName} (@${author.tag})`,
                iconURL: avatarUrl
            })
            .setThumbnail(avatarUrl)
            .setFooter({ text: `Yukiora Mesaj Silindi • #${message.channel.name}` })
            .setTimestamp(new Date());

        const aciklamaSatirlari = [
            `${getEmoji('moderation.clear')} **Mesaj Silindi**`,
            `> ${getEmoji('ui.user')} **Mesaj Sahibi:** <@${author.id}> (\`${author.tag}\` • ID: \`${author.id}\`)`,
            `> ${getEmoji('ui.pin')} **Kanal:** <#${message.channel.id}> (\`#${message.channel.name}\`)`,
            `\n**Silinen İçerik:**\n${formatMetin(message.content, 1200)}`
        ];

        if (message.stickers && message.stickers.size > 0) {
            const cikartmalar = message.stickers.map(s => `${getEmoji('ui.info')} [${s.name}](${s.url || `https://media.discordapp.net/stickers/${s.id}.png`})`);
            aciklamaSatirlari.push(`\n**Silinen Çıkartmalar:** ${cikartmalar.join(', ')}`);
        }

        if (message.attachments && message.attachments.size > 0) {
            const ekler = message.attachments.map(a => `${getEmoji('ui.link')} [${a.name}](${a.url})`);
            aciklamaSatirlari.push(`\n**Silinen Dosyalar (${message.attachments.size}):**\n${ekler.join('\n')}`);
        }

        embed.setDescription(aciklamaSatirlari.join('\n'));
        kuyrugaEkle(embed, client);
    } catch (err) {
        console.error('[KapsamliLogMotoru.mesajSilindiLog]', err?.message || err);
    }
}

// ==========================================
// 4. EMOJİ / TEPKİ EKLENDİ LOGU
// ==========================================
function tepkiEklendiLog(reaction, user, client) {
    try {
        if (!reaction.message?.guild || user?.bot) return;
        if (reaction.message.channel.id === LOG_KANAL_ID) return;

        const avatarUrl = user.displayAvatarURL({ dynamic: true, size: 256 });
        const emojiStr = reaction.emoji.id
            ? `<${reaction.emoji.animated ? 'a' : ''}:${reaction.emoji.name}:${reaction.emoji.id}>`
            : reaction.emoji.name;

        const embed = new EmbedBuilder()
            .setColor('#9B59B6')
            .setAuthor({
                name: `${user.username} (@${user.tag})`,
                iconURL: avatarUrl,
                url: reaction.message.url
            })
            .setThumbnail(avatarUrl)
            .setFooter({ text: `Yukiora Emoji Tepki • #${reaction.message.channel.name}` })
            .setTimestamp(new Date());

        const aciklamaSatirlari = [
            `${getEmoji('achievement.star')} **Mesaja Emoji / Tepki Eklendi**`,
            `> ${getEmoji('ui.user')} **Tepkiyi Bırakan:** <@${user.id}> (\`${user.tag}\` • ID: \`${user.id}\`)`,
            `> ${getEmoji('ui.pin')} **Kanal:** <#${reaction.message.channel.id}> • [Mesaja Git](${reaction.message.url})`,
            `> ${getEmoji('ui.sparkles')} **Eklenen Emoji:** ${emojiStr} (\`${reaction.emoji.name}\`${reaction.emoji.id ? ` • ID: \`${reaction.emoji.id}\`` : ''})`,
            `> ${getEmoji('ui.edit')} **Mesaj Sahibi:** <@${reaction.message.author?.id || 'Bilinmiyor'}>`
        ];

        embed.setDescription(aciklamaSatirlari.join('\n'));
        kuyrugaEkle(embed, client);
    } catch (err) {
        console.error('[KapsamliLogMotoru.tepkiEklendiLog]', err?.message || err);
    }
}

module.exports = {
    LOG_KANAL_ID,
    mesajGonderildiLog,
    mesajDuzenlendiLog,
    mesajSilindiLog,
    tepkiEklendiLog
};
