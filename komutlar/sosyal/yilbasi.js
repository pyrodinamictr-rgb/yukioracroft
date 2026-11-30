'use strict';
const { EMOJILER } = require('../../sistemler/emojiler.js');

const { EmbedBuilder } = require('discord.js');

const YILBASI_DILEKLERI = [
    'Yeni yıl sana sağlık, huzur, şans ve bol kazanç getirsin!',
    '2027 yılı hayallerinin gerçeğe dönüştüğü, başarılarla dolu bir yıl olsun!',
    'Soğuk kış gecelerinde için ısıtan dostluklar ve unutulmaz anılar seninle olsun.',
    'Yeni yılda tüm kederler kar gibi erisin, mutluluklar çığ gibi büyüsün!',
    'Birlikte nice güzel sohbetlere, zaferlere ve mutlu yıllara!'
];

function ilerlemeCubugu(yuzde, uzunluk = 14) {
    const dolu = Math.max(0, Math.min(uzunluk, Math.round((yuzde / 100) * uzunluk)));
    return '🟦'.repeat(dolu) + '⬛'.repeat(uzunluk - dolu);
}

module.exports = {
    name: 'yilbasi',
    aliases: ['yeniyil', 'gerisayim', 'newyear'],
    category: 'sosyal',
    description: 'Yeni yıla kalan canlı geri sayımı ve yılbaşı mesajını gösterir.',
    usage: 'yilbasi',

    async execute(interaction) {
        const simdi = new Date();
        const hedefYil = simdi.getMonth() === 0 && simdi.getDate() === 1
            ? simdi.getFullYear()
            : simdi.getFullYear() + 1;

        const yeniYilTarihi = new Date(`${hedefYil}-01-01T00:00:00+03:00`);
        const yilBasiBaslangic = new Date(`${hedefYil - 1}-01-01T00:00:00+03:00`);
        const kalanMs = yeniYilTarihi.getTime() - simdi.getTime();
        const dilek = YILBASI_DILEKLERI[Math.floor(Math.random() * YILBASI_DILEKLERI.length)];

        if (kalanMs <= 0) {
            const kutlamaEmbed = new EmbedBuilder()
                .setColor('#fbbf24')
                .setTitle(`🎆 HOŞ GELDİN ${hedefYil}! MUTLU YILLAR! 🎄`)
                .setDescription(
                    `${EMOJILER.ozel || '✨'} **${hedefYil} yılı resmen başladı!**\n\n` +
                    `> ${EMOJILER.yilbasi_kar || '❄️'} *${dilek}*\n\n` +
                    `${EMOJILER.yilbasi_hediye || '🎁'} Günlük yılbaşı sürprizini açmak için \`.noelhediye\`, arkadaşlarına kartopu atmak için \`.kartopu @üye\` yazabilirsin!`
                )
                .setFooter({ text: `Yukiora Tech • ❄️ Yılbaşı Özel ${hedefYil}` })
                .setTimestamp();

            return interaction.reply({ embeds: [kutlamaEmbed] });
        }

        const toplamSaniye = Math.floor(kalanMs / 1000);
        const gun = Math.floor(toplamSaniye / 86400);
        const saat = Math.floor((toplamSaniye % 86400) / 3600);
        const dakika = Math.floor((toplamSaniye % 3600) / 60);
        const saniye = toplamSaniye % 60;

        const toplamYilMs = yeniYilTarihi.getTime() - yilBasiBaslangic.getTime();
        const gecenYilMs = Math.max(0, simdi.getTime() - yilBasiBaslangic.getTime());
        const yuzde = Math.min(100, (gecenYilMs / toplamYilMs) * 100);

        const embed = new EmbedBuilder()
            .setColor('#38bdf8')
            .setTitle(`${EMOJILER.yilbasi_kar || '❄️'} ${hedefYil} Yılbaşı Geri Sayımı ${EMOJILER.ozel || '✨'}`)
            .setDescription(
                `🎄 **${hedefYil}** yılına girmemize çok az kaldı!\n\n` +
                `${EMOJILER.yukleniyor || '⏳'} **Kalan Süre:** \`${gun} gün, ${saat} saat, ${dakika} dakika, ${saniye} saniye\`\n` +
                `${EMOJILER.grafik || '📊'} **Yıl İlerlemesi (%${yuzde.toFixed(1)}):**\n${ilerlemeCubugu(yuzde)}\n\n` +
                `> ${EMOJILER.ozel || '✨'} *${dilek}*`
            )
            .addFields(
                { name: '🎁 Yılbaşı Hediyesi', value: '`.noelhediye`', inline: true },
                { name: '⛄ Kartopu Savaşı', value: '`.kartopu @üye`', inline: true }
            )
            .setFooter({ text: `Yukiora Tech • ❄️ Yılbaşı Özel ${hedefYil}` })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }
};
