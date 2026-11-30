'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { yoneticiMi } = require('../../sistemler/yonetimYetkisi.js');
const {
    anaMenu,
    otomatikLoglariKur,
    otomatikLoglariSil,
    otomatikTicketKur,
    otomatikGuvenlikKur,
    otomatikSistemKur,
    otomatikOzelOdaKur,
    fazlalikKanalVeKategorileriTemizle
} = require('../../sistemler/kurulumMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kurulum')
        .setDescription('Sunucu altyapı, log, bilet ve güvenlik sistemlerini otomatik olarak kurar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        if (!yoneticiMi(interaction)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Kurulum sihirbazını yalnızca **Sunucu Yöneticileri** çalıştırabilir.`
            });
        }

        const komutAdi = (interaction.komutAdi || interaction.commandName || '').toLowerCase();

        // Silme ve temizleme alt komutları (.logsil, .cift-temizle, vb.)
        if (komutAdi.includes('sil') && komutAdi.includes('log')) {
            const sonuc = await otomatikLoglariSil(interaction.guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
        }

        if (komutAdi.includes('cift') || komutAdi.includes('çift')) {
            const sonuc = await fazlalikKanalVeKategorileriTemizle(interaction.guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
        }

        // Doğrudan çağrılan alt kurulum komutları (.logkur, .ticketkur, vb.)
        if (komutAdi.includes('log')) {
            const sonuc = await otomatikLoglariKur(interaction.guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
        }

        if (komutAdi.includes('ticket')) {
            const sonuc = await otomatikTicketKur(interaction.guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
        }

        if (komutAdi.includes('guvenlik')) {
            const sonuc = await otomatikGuvenlikKur(interaction.guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
        }

        if (komutAdi === 'sistemkur' || komutAdi === 'sistem-kur' || komutAdi === 'toplulukkur') {
            const sonuc = await otomatikSistemKur(interaction.guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
        }

        if (komutAdi.includes('ozeloda') || komutAdi.includes('jtc')) {
            const sonuc = await otomatikOzelOdaKur(interaction.guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
        }

        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        const panel = anaMenu(interaction.guild, ayarlar);
        return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
    }
};
