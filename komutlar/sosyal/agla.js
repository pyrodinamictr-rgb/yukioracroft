'use strict';

const { sosyalEtkilesimCalistir } = require('../../sistemler/sosyalEtkilesimMotoru.js');

module.exports = {
    name: 'agla',
    aliases: ['ağla', 'cry'],
    category: 'sosyal',
    description: 'Duygulandığınızda veya birine sitem etmek istediğinizde ağlama GIF\'i gönderir.',
    usage: 'agla [@üye]',

    async execute(ctx) {
        return sosyalEtkilesimCalistir(ctx, {
            name: 'agla',
            gifKategori: 'cry',
            renk: '#38BDF8',
            hedefZorunlu: false,
            kendineEngel: false,
            baslik: '💧 HÜZÜNLÜ ANLAR...',
            metinHedefli: (u, h) => `<@${u.id}>, <@${h.id}> yüzünden gözyaşlarına boğuldu...`,
            metinSolo: (u) => `<@${u.id}> bir köşeye çekilip sessizce ağlamaya başladı...`,
            pingMesaj: (u, h) => h.id !== u.id ? `💧 <@${h.id}>, <@${u.id}> senin yüzünden ağlıyor!` : null
        });
    }
};
