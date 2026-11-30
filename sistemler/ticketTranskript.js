'use strict';

const { AttachmentBuilder } = require('discord.js');

/**
 * Ticket sohbet geçmişini Discord temalı modern HTML belgesine dönüştüren motor
 */
class TicketTranskript {
    /**
     * HTML özel karakterlerini kaçış karakterine çevirir
     */
    static htmlKacis(metin) {
        if (!metin) return '';
        return String(metin)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Belirtilen ticket kanalındaki mesajları toplayıp HTML transkripti üretir
     */
    static async htmlTranskriptUret(channel, ticketBilgisi, kapatanKullanici) {
        if (!channel || !channel.messages) {
            throw new Error('Geçersiz kanal nesnesi!');
        }

        // Son 100 mesajı çek (Eski -> Yeni hiyerarşisiyle sırala)
        const mesajKoleksiyonu = await channel.messages.fetch({ limit: 100 }).catch(() => new Map());
        const mesajlar = Array.from(mesajKoleksiyonu.values()).sort((a, b) => a.createdTimestamp - b.createdTimestamp);

        const sunucuAdi = this.htmlKacis(channel.guild?.name || 'Discord Sunucusu');
        const biletNo = ticketBilgisi?.ticketNo || channel.name.replace(/[^0-9]/g, '') || '0';
        const sahipId = ticketBilgisi?.sahipId || 'Bilinmiyor';
        const kapatanIsim = this.htmlKacis(kapatanKullanici?.tag || kapatanKullanici?.username || 'Sistem');
        const tarih = new Date().toLocaleString('tr-TR');

        let mesajlarHtml = '';

        for (const m of mesajlar) {
            const yazar = m.author || {};
            const avatar = (typeof yazar.displayAvatarURL === 'function' ? yazar.displayAvatarURL({ extension: 'png', size: 64 }) : null) || 'https://cdn.discordapp.com/embed/avatars/0.png';
            const yazarAdi = this.htmlKacis(yazar.tag || yazar.username || 'Bilinmeyen');
            const mesajZamani = new Date(m.createdTimestamp).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            const botMu = yazar.bot ? '<span class="bot-badge">BOT</span>' : '';
            const icerik = this.htmlKacis(m.content).replace(/\n/g, '<br>');

            let eklerHtml = '';
            if (m.attachments && m.attachments.size > 0) {
                for (const ek of m.attachments.values()) {
                    if (ek.contentType && ek.contentType.startsWith('image/')) {
                        eklerHtml += `<div class="attachment-image"><a href="${ek.url}" target="_blank"><img src="${ek.url}" alt="Görsel"></a></div>`;
                    } else {
                        eklerHtml += `<div class="attachment-file"><a href="${ek.url}" target="_blank">Dosya: ${this.htmlKacis(ek.name)}</a></div>`;
                    }
                }
            }

            let embedlerHtml = '';
            if (m.embeds && m.embeds.length > 0) {
                for (const emb of m.embeds) {
                    const baslik = emb.title ? `<div class="embed-title">${this.htmlKacis(emb.title)}</div>` : '';
                    const ack = emb.description ? `<div class="embed-desc">${this.htmlKacis(emb.description).replace(/\n/g, '<br>')}</div>` : '';
                    embedlerHtml += `<div class="embed-box">${baslik}${ack}</div>`;
                }
            }

            mesajlarHtml += `
            <div class="message-row">
                <img class="avatar" src="${avatar}" alt="Avatar">
                <div class="message-content">
                    <div class="author-line">
                        <span class="author-name">${yazarAdi}</span>
                        ${botMu}
                        <span class="timestamp">${mesajZamani}</span>
                    </div>
                    ${icerik ? `<div class="text">${icerik}</div>` : ''}
                    ${eklerHtml}
                    ${embedlerHtml}
                </div>
            </div>`;
        }

        const html = `<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Transkript - Ticket #${biletNo} - ${sunucuAdi}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'gg sans', 'Noto Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif; }
        body { background-color: #313338; color: #dbdee1; padding: 24px; line-height: 1.4; }
        .header-card { background-color: #2b2d31; border: 1px solid #1e1f22; border-radius: 8px; padding: 20px; margin-bottom: 24px; }
        .header-card h1 { color: #f2f3f5; font-size: 22px; margin-bottom: 8px; }
        .header-card .meta { font-size: 13px; color: #949ba4; }
        .header-card .meta span { color: #dbdee1; font-weight: 500; }
        .messages-container { display: flex; flex-direction: column; gap: 16px; }
        .message-row { display: flex; gap: 14px; padding: 4px 8px; border-radius: 4px; transition: background 0.1s; }
        .message-row:hover { background-color: #2e3035; }
        .avatar { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
        .message-content { flex-grow: 1; min-width: 0; }
        .author-line { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
        .author-name { font-weight: 600; color: #f2f3f5; font-size: 15px; }
        .bot-badge { background-color: #5865f2; color: #ffffff; font-size: 10px; font-weight: 700; padding: 1px 4px; border-radius: 3px; }
        .timestamp { font-size: 12px; color: #949ba4; }
        .text { font-size: 14px; word-break: break-word; color: #dbdee1; }
        .attachment-image img { max-width: 400px; max-height: 300px; border-radius: 6px; margin-top: 8px; }
        .attachment-file a { display: inline-block; background-color: #2b2d31; color: #00a8fc; text-decoration: none; padding: 8px 12px; border-radius: 6px; font-size: 13px; margin-top: 8px; border: 1px solid #1e1f22; }
        .embed-box { background-color: #2b2d31; border-left: 4px solid #5865f2; border-radius: 4px; padding: 12px; margin-top: 8px; max-width: 520px; }
        .embed-title { font-weight: 600; color: #ffffff; margin-bottom: 6px; font-size: 14px; }
        .embed-desc { font-size: 13px; color: #dbdee1; }
        .footer { margin-top: 32px; text-align: center; font-size: 12px; color: #80848e; border-top: 1px solid #3f4147; padding-top: 16px; }
    </style>
</head>
<body>
    <div class="header-card">
        <h1>Bilet Kaydı #${biletNo}</h1>
        <div class="meta">
            Sunucu: <span>${sunucuAdi}</span> | 
            Bilet Sahibi ID: <span>${sahipId}</span> | 
            Kapatan Yetkili: <span>${kapatanIsim}</span> | 
            Arşivlenme Tarihi: <span>${tarih}</span> | 
            Toplam Mesaj: <span>${mesajlar.length}</span>
        </div>
    </div>
    <div class="messages-container">
        ${mesajlarHtml || '<div style="color: #949ba4;">Bu bilette herhangi bir mesaj bulunmuyor.</div>'}
    </div>
    <div class="footer">
        Yukiora Discord Bot Enterprise System &bull; Powered by Yukiora Tech
    </div>
</body>
</html>`;

        const dosyaAdi = `transcript-ticket-${biletNo}.html`;
        return new AttachmentBuilder(Buffer.from(html, 'utf-8'), { name: dosyaAdi });
    }
}

module.exports = TicketTranskript;
