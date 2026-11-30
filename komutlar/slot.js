/**
 * ==============================================================================
 * YUKIORA DISCORD - SLOT MAKİNESİ (JACKPOT) KOMUTU
 * ==============================================================================
 * Kullanım:
 *  .slot [miktar]
 */

'use strict';

const { EmbedBuilder } = require('discord.js');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru');
const EMOJILER = require('../sistemler/emojiler');

module.exports = {
    name: 'slot',
    aliases: ['slots', 'slot-makinesi', 'kumar'],
    description: '3 çarklı slot makinesini çevirir.',
    async execute(message, args) {
        const author = message.author || message.user;
        const guild = message.guild;
        const rawArg = args[0] ? String(args[0]).toLowerCase().trim() : '';

        let miktar = 0;
        if (/^(all|hepsi|tamami|tamamı|max|full)$/i.test(rawArg)) {
            miktar = await kumarhaneMotoru.bakiyeGetir(guild.id, author.id);
        } else {
            miktar = parseInt(rawArg, 10);
        }

        if (isNaN(miktar) || miktar < 10) {
            return message.reply(`${EMOJILER.uyari || '⚠️'} Lütfen geçerli bir bahis miktarı belirtin! (Minimum: \`10 kredi\`).\nÖrnek: \`.slot 100\` veya \`.slot all\``);
        }

        const msg = await message.reply(`${EMOJILER.slot || '🎰'} \`[ ❓ | ❓ | ❓ ]\` *Makaralar dönüyor...*`);

        setTimeout(async () => {
            const sonuc = await kumarhaneMotoru.oynaSlot(guild.id, author.id, miktar);
            if (!sonuc.basarili) {
                return msg.edit(`${EMOJILER.ret || '❌'} ${sonuc.hata}`);
            }

            const makaralarStr = `[  ${sonuc.makaralar[0]}  |  ${sonuc.makaralar[1]}  |  ${sonuc.makaralar[2]}  ]`;
            const sansMetni = (sonuc.sansBilgisi?.aktif && Number(sonuc.sansBilgisi.carpan) > 1.0)
                ? `\n> ${EMOJILER.sans || '🍀'} **${sonuc.sansBilgisi.carpan}x Şans Takviyesi Aktif!**${sonuc.sansEtkisi ? ' *(Makaralar ilahi şansla hizalandı!)*' : ''}\n`
                : '';

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.slot || '🎰'} Slot Makinesi Sonucu`)
                .setColor(sonuc.kazandi ? '#10b981' : '#ef4444')
                .setDescription(
                    `# ${makaralarStr}\n\n` +
                    `**${sonuc.durumMetni}**\n\n` +
                    sansMetni +
                    `**Bahis:** \`${sonuc.bahisMiktari.toLocaleString('tr-TR')} kredi\`\n` +
                    (sonuc.kazandi ? `**Kazanılan:** \`+${sonuc.kazanc.toLocaleString('tr-TR')} kredi\` (${sonuc.carpan}x) ${EMOJILER.para || '💰'}\n` : `**Kaybedilen:** \`-${sonuc.bahisMiktari.toLocaleString('tr-TR')} kredi\`\n`) +
                    `**Yeni Bakiye:** \`${sonuc.yeniBakiye.toLocaleString('tr-TR')} kredi\``
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            await msg.edit({ content: null, embeds: [embed] });
        }, 1200);
    }
};
