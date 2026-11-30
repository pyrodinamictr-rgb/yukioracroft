'use strict';

const itirafEngelKomutu = require('./itirafengel.js');

module.exports = {
    data: {
        name: 'itirafaf',
        description: 'Kullanıcının anonim itiraf gönderme engelini kaldırır.'
    },
    aliases: ['itirafengelkaldır', 'itirafengeli-kaldir', 'itirafunblock'],

    async execute(interaction) {
        // Alt komut olarak 'kaldir' moduna yönlendir
        if (interaction.args) {
            interaction.args = ['kaldir', ...interaction.args];
        }
        return await itirafEngelKomutu.execute(interaction);
    }
};
