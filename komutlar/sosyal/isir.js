'use strict';

const { sosyalEtkilesimCalistir } = require('../../sistemler/sosyalEtkilesimMotoru.js');

module.exports = {
    name: 'isir',
    aliases: ['ısır', 'bite'],
    category: 'sosyal',
    description: 'Etiketlediğiniz kullanıcıyı şakacı bir şekilde ısırırsınız.',
    usage: 'isir <@üye>',

    async execute(ctx) {
        return sosyalEtkilesimCalistir(ctx, {
            name: 'isir',
            gifKategori: 'bite',
            renk: '#F59E0B',
            hedefZorunlu: true,
            kendineEngel: true,
            kendineMesaj: '😆 Kendi kolunu ısırmak iyi bir fikir olmayabilir!',
            baslik: '🦷 HAM! TATLI BİR ISIRIK!',
            metinHedefli: (u, h) => `<@${u.id}> yaklaşıp <@${h.id}> adlı kullanıcıyı şakacı bir şekilde ısırdı!`,
            pingMesaj: (u, h) => `👀 <@${h.id}>, <@${u.id}> seni ısırdı!`
        });
    }
};
