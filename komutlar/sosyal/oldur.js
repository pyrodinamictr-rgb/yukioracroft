'use strict';

const { sosyalEtkilesimCalistir } = require('../../sistemler/sosyalEtkilesimMotoru.js');

module.exports = {
    name: 'oldur',
    aliases: ['öldür', 'kill'],
    category: 'sosyal',
    description: 'Etiketlediğiniz kullanıcıyı anime tarzında mizahi olarak nakavt edersiniz.',
    usage: 'oldur <@üye>',

    async execute(ctx) {
        return sosyalEtkilesimCalistir(ctx, {
            name: 'oldur',
            gifKategori: 'kill',
            renk: '#EF4444',
            hedefZorunlu: true,
            kendineEngel: true,
            kendineMesaj: '😅 Kendine saldırmak yerine biraz dinlenmeyi dene!',
            baslik: '💥 KRİTİK NAKAVT!',
            metinHedefli: (u, h) => `<@${u.id}>, <@${h.id}> adlı kullanıcıyı efsanevi bir anime hamlesiyle yere serdi!`,
            pingMesaj: (u, h) => `⚔️ <@${h.id}>, <@${u.id}> sana kritik bir hamle yaptı!`
        });
    }
};
