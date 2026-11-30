'use strict';

const { EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

const beklemeHaritasi = new Map();
const BEKLEME_MS = 10_000;

const SENARYOLAR = [
    {
        baslik: '💥 TAM İSABET!',
        renk: '#38bdf8',
        metin: (atan, hedef) => `${EMOJILER.yilbasi_kar || '❄️'} **${atan}**, buz gibi sıkıştırılmış bir kartopunu tam **${hedef}**'in yüzüne fırlattı! Üstü başı kar içinde kaldı!`
    },
    {
        baslik: '⛄ KARDAN ADAMA DÖNDÜ!',
        renk: '#bae6fd',
        metin: (atan, hedef) => `🌨️ **${atan}** dev bir kar topu yuvarlayıp **${hedef}**'in üzerine bıraktı! Artık yürüyen bir kardan adam!`
    },
    {
        baslik: '💨 SON ANDA KAÇTI!',
        renk: '#fbbf24',
        metin: (atan, hedef) => `🧣 **${atan}** hızlı bir kartopu fırlattı ama **${hedef}** çevik bir hamleyle eğilip kurtuldu!`
    },
    {
        baslik: '✨ KRİTİK KIŞ ATIŞI!',
        renk: '#f59e0b',
        metin: (atan, hedef) => `${EMOJILER.yilbasi_kar || '❄️'} **${atan}** çifte kartopu kombosuyla **${hedef}**'i kar fırtınasına boğdu! Soğuk ama eğlenceli bir zafer!`
    }
];

module.exports = {
    name: 'kartopu',
    aliases: ['snowball', 'kartopuat'],
    category: 'sosyal',
    description: 'Bir sunucu üyesine yılbaşı kartopu fırlatır.',
    usage: 'kartopu <@üye>',

    async execute(interaction) {
        const user = interaction.user;
        const hedef = interaction.options?.getUser?.('kisi') || interaction.mentions?.users?.first?.();

        if (!hedef) {
            return interaction.reply({
                content: `${EMOJILER.ret} Kime kartopu atacağını etiketlemelisin! Örnek: \`.kartopu @kullanıcı\``
            });
        }

        if (hedef.id === user.id) {
            return interaction.reply({
                content: '⛄ Kendi kafana kartopu atıp kardan adama dönüşmek istediğine emin misin? Başka birini etiketle!'
            });
        }

        const simdi = Date.now();
        const sonKullanim = beklemeHaritasi.get(user.id) || 0;
        if (simdi - sonKullanim < BEKLEME_MS) {
            const kalanSn = Math.ceil((BEKLEME_MS - (simdi - sonKullanim)) / 1000);
            return interaction.reply({
                content: `${EMOJILER.yilbasi_kar || '❄️'} Yeni bir kartopu hazırlıyorsun! Lütfen **${kalanSn} saniye** bekle.`
            });
        }
        beklemeHaritasi.set(user.id, simdi);

        const secilen = SENARYOLAR[Math.floor(Math.random() * SENARYOLAR.length)];
        const embed = new EmbedBuilder()
            .setColor(secilen.renk)
            .setTitle(`${EMOJILER.yilbasi_kar || '❄️'} ${secilen.baslik}`)
            .setDescription(secilen.metin(user.username, hedef.username))
            .setThumbnail(hedef.displayAvatarURL({ extension: 'png', size: 128 }))
            .setFooter({ text: 'Yukiora Tech • ❄️ Kış Savaşı' })
            .setTimestamp();

        return interaction.reply({ content: `<@${hedef.id}>`, embeds: [embed] });
    }
};
