'use strict';

const { komutlarPaneliOlustur, etkilesimiIsle: komutlarEtkilesimiIsle } = require('./paneller/komutlarPaneli.js');

function yardimSayfasiOlustur(kategori = 'ana', interaction = null) {
    const map = {
        ana: 'ozet',
        moderasyon: 'ozet',
        ekonomi: 'ekonomi',
        seviye: 'ekonomi',
        sosyal: 'sosyal',
        casino: 'casino',
        macera: 'macera',
        guvenlik: 'ozet',
        etkilesim: 'sosyal'
    };
    return komutlarPaneliOlustur(map[kategori] || 'ozet', 1, interaction?.client || null, interaction?.usedPrefix || '.');
}

async function etkilesimiIsle(interaction) {
    return await komutlarEtkilesimiIsle(interaction);
}

module.exports = {
    yardimSayfasiOlustur,
    etkilesimiIsle
};
