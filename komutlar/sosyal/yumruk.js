'use strict';

const { sosyalEtkilesimCalistir } = require('../../sistemler/sosyalEtkilesimMotoru.js');

module.exports = {
    name: 'yumruk',
    aliases: ['punch'],
    category: 'sosyal',
    description: 'Etiketlediğiniz kullanıcıya şakacı bir anime yumruğu atarsınız.',
    usage: 'yumruk <@üye>',

    async execute(ctx) {
        return sosyalEtkilesimCalistir(ctx, {
            name: 'yumruk',
            gifKategori: 'punch',
            renk: '#EF4444',
            hedefZorunlu: true,
            kendineEngel: true,
            kendineMesaj: '🥊 Gölge boksu yerine başka birini etiketlemeyi dene!',
            baslik: '🥊 SÜPER YUMRUK!',
            metinHedefli: (u, h) => `<@${u.id}>, <@${h.id}> kişisine tam isabet bir anime yumruğu savurdu!`,
            pingMesaj: (u, h) => `💥 <@${h.id}>, <@${u.id}> sana yumruk attı!`
        });
    }
};
