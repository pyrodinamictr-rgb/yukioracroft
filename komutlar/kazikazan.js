/**
 * ==============================================================================
 * YUKIORA VIP CASINO - KAZI KAZAN MASASI
 * ==============================================================================
 * Kullanım:
 *  .kazikazan [klasik / altin / zumrut]
 *  .kazi [klasik / altin / zumrut]
 * ==============================================================================
 */

'use strict';

const { EmbedBuilder } = require('discord.js');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru.js');
const EMOJILER = require('../sistemler/emojiler');

module.exports = {
    name: 'kazikazan',
    aliases: ['kazi', 'kazı', 'kazıkazan', 'scratch'],
    description: '3x3 Kazı Kazan kartı kazıyın (Klasik, Altın veya Zümrüt VIP).',
    async execute(message, rawArgs) {
        const author = message.author || message.user;
        const guild = message.guild;
        const args = rawArgs || message.args || [];

        const kartTipi = (args[0] || 'klasik').toLowerCase();
        const sonuc = await kumarhaneMotoru.oynaKaziKazan(guild.id, author.id, kartTipi);

        if (!sonuc.basarili) {
            return await message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor('#fbbf24')
                        .setTitle(`${EMOJILER.kazikazan || '🎫'} Kazı Kazan Nasıl Oynanır?`)
                        .setDescription(
                            `${sonuc.hata ? `${EMOJILER.ret || '❌'} ${sonuc.hata}\n\n` : ''}` +
                            `Kullanım: \`.kazikazan [kart_tipi]\`\n\n` +
                            `**Kart Seçenekleri:**\n` +
                            `🥈 \`klasik\` ➔ **50 Kredi** (Maksimum 8x Çarpan)\n` +
                            `🥇 \`altin\` ➔ **250 Kredi** (Maksimum 15x Çarpan) ${EMOJILER.chip_altin || ''}\n` +
                            `${EMOJILER.diamond || '💎'} \`zumrut\` ➔ **1.000 Kredi** (Maksimum 40x VIP Çarpan!) ${EMOJILER.diamond || ''}\n\n` +
                            `*Kural: 9 kutucuğun en az 3 tanesinde aynı çarpanı yakalarsanız kazanırsınız!*`
                        )
                ]
            }).catch(() => {});
        }

        const msg = await message.reply(`${EMOJILER.bilet || '🎫'} *Kazı kazan kartınızın folyosu kazınıyor...*`).catch(() => null);
        if (!msg) return;

        setTimeout(async () => {
            const h = sonuc.hucreler.map(n => n > 0 ? `\`[ ${n}x ]\`` : '`[ 💥 ]`');
            const gridGorseli = 
                `╭───────────────╮\n` +
                `│ ${h[0]} ${h[1]} ${h[2]} │\n` +
                `│ ${h[3]} ${h[4]} ${h[5]} │\n` +
                `│ ${h[6]} ${h[7]} ${h[8]} │\n` +
                `╰───────────────╯`;

            const sansMetni = (sonuc.sansBilgisi?.aktif && Number(sonuc.sansBilgisi.carpan) > 1.0)
                ? `> ${EMOJILER.sans || '🍀'} **${sonuc.sansBilgisi.carpan}x Şans Takviyesi Aktif!**${sonuc.sansEtkisi ? ' *(İlahi şans kutucukları kazandıran çarpana çevirdi!)*' : ''}\n\n`
                : '';

            const embed = new EmbedBuilder().setTimestamp();

            if (sonuc.kazandi) {
                embed
                    .setColor('#10b981')
                    .setAuthor({ name: `🎉 KAZANDINIZ! • ${sonuc.kart.ad}`, iconURL: author.displayAvatarURL() })
                    .setTitle(`${EMOJILER.ozel || '✨'} 3 Adet [ ${sonuc.carpan}x ] Yakaladınız!`)
                    .setDescription(
                        `${gridGorseli}\n\n` +
                        sansMetni +
                        `─────────────────────────────────\n` +
                        `${EMOJILER.ekonomi_altin_para || '💳'} **Kart Maliyeti:** \`${sonuc.kart.maliyet.toLocaleString('tr-TR')} Kredi\`\n` +
                        `${EMOJILER.simsek || '⚡'} **Kazanç Çarpanı:** \`${sonuc.carpan}x\`\n` +
                        `${EMOJILER.ekonomi_para_torbasi || '💰'} **Kazanılan Net Tutar:** \`+${sonuc.kazanc.toLocaleString('tr-TR')} Kredi\` ${EMOJILER.ekonomi_para_torbasi || '💰'}\n` +
                        `${EMOJILER.ekonomi_altin_para || '💳'} **Yeni Cüzdan Bakiyesi:** \`${sonuc.yeniBakiye.toLocaleString('tr-TR')} Kredi\``
                    )
                    .setFooter({ text: 'Yukiora Tech' });
            } else {
                embed
                    .setColor('#ef4444')
                    .setAuthor({ name: `💀 KAYBETTİNİZ • ${sonuc.kart.ad}`, iconURL: author.displayAvatarURL() })
                    .setTitle('Eşleşen 3 çarpan bulunamadı!')
                    .setDescription(
                        `${gridGorseli}\n\n` +
                        sansMetni +
                        `─────────────────────────────────\n` +
                        `💸 **Kaybedilen:** \`-${sonuc.kart.maliyet.toLocaleString('tr-TR')} Kredi\`\n` +
                        `${EMOJILER.ekonomi_altin_para || '💳'} **Kalan Cüzdan Bakiyesi:** \`${sonuc.yeniBakiye.toLocaleString('tr-TR')} Kredi\``
                    )
                    .setFooter({ text: 'Yukiora Tech' });
            }

            await msg.edit({ content: null, embeds: [embed] }).catch(() => {});
        }, 1000);
    }
};
