/**
 * ==============================================================================
 * YUKIORA DISCORD - GÜVENLİK VE CAPTCHA DOĞRULAMA KOMUTU
 * ==============================================================================
 * Kullanım:
 *  .dogrula -> Resimli güvenlik Captcha'sı üretir
 *  .dogrula [kod] -> Güvenlik kodunu doğrular
 */

'use strict';

const { EmbedBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const guvenlikKalkani = require('../sistemler/guvenlikKalkani');
const EMOJILER = require('../sistemler/emojiler');

module.exports = {
    name: 'dogrula',
    aliases: ['captcha', 'guvenlik-kodu', 'verify'],
    description: 'Resimli Captcha güvenlik kodunu doğrular.',
    async execute(message, args) {
        const girilenKod = args[0]?.trim();

        // 1. Kod girildiyse doğrula
        if (girilenKod) {
            const sonuc = guvenlikKalkani.dogrula(message.author.id, girilenKod);
            if (sonuc.basarili) {
                const embed = new EmbedBuilder()
                    .setColor('#10b981')
                    .setTitle(`${EMOJILER.dogrulama || '✅'} Güvenlik Doğrulaması Başarılı!`)
                    .setDescription(`Tebrikler **${message.author.username}**, güvenlik kodunu başarıyla doğruladınız. Bot veya sahte hesap olmadığınız onaylandı. ${EMOJILER.onay || ''}`)
                    .setTimestamp();

                // Eğer sunucuda onaylı üye rolü varsa verebilir
                return message.reply({ embeds: [embed] });
            } else {
                return message.reply(`${EMOJILER.ret || '❌'} ${sonuc.sebep}`);
            }
        }

        // 2. Kod girilmediyse yeni Captcha resmi oluştur ve gönder
        try {
            const { code, buffer } = await guvenlikKalkani.captchaOlustur(message.author.id, message.guild.id);
            const attachment = new AttachmentBuilder(buffer, { name: 'captcha.png' });

            const embed = new EmbedBuilder()
                .setColor('#00f0ff')
                .setTitle(`${EMOJILER.captcha || '🛡️'} Yukiora Güvenlik & Captcha Doğrulaması`)
                .setDescription(
                    `Lütfen aşağıdaki resimde gördüğünüz **5 haneli güvenlik kodunu** aşağıdaki komutla yazınız:\n\n` +
                    `\`\`\`.dogrula [GÖRDÜĞÜNÜZ_KOD]\`\`\`\n` +
                    `*Kod 3 dakika boyunca geçerlidir. Büyük/küçük harf fark etmez.*`
                )
                .setImage('attachment://captcha.png')
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return message.reply({ embeds: [embed], files: [attachment] });
        } catch (err) {
            return message.reply(`${EMOJILER.ret || '❌'} Güvenlik kodu görseli oluşturulurken bir hata oluştu: ${err.message}`);
        }
    }
};
