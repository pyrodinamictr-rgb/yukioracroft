'use strict';

const { sosyalEtkilesimCalistir } = require('../../sistemler/sosyalEtkilesimMotoru.js');

module.exports = {
    name: 'cuddle',
    aliases: ['sokul', 'sokıl'],
    category: 'sosyal',
    description: 'Sevdiğiniz birine veya arkadaşınıza sıcacık sokulursunuz.',
    usage: 'cuddle <@üye>',

    async execute(ctx) {
        return sosyalEtkilesimCalistir(ctx, {
            name: 'cuddle',
            gifKategori: 'cuddle',
            renk: '#EC4899',
            hedefZorunlu: true,
            kendineEngel: false,
            baslik: '🧸 SICACIK BİR SOKULMA!',
            metinHedefli: (u, h) => `<@${u.id}>, <@${h.id}> adlı kullanıcıya sıcacık ve huzurla sokuldu.`,
            pingMesaj: (u, h) => `💞 <@${h.id}>, <@${u.id}> sana sokuldu!`
        });
    }
};
