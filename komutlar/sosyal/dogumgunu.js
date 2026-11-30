'use strict';

const { SlashCommandBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');

const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dogumgunu')
        .setDescription('Profilinize doğum gününüzü kaydedin (Gün/Ay formatında).')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('tarih')
                .setDescription('Doğum tarihiniz (Örn: 24/07 veya 15/10)')
                .setRequired(true)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const tarih = interaction.options.getString('tarih')?.trim();
        const user = interaction.user;
        const guildId = interaction.guild.id;

        if (!tarih) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen doğum tarihinizi belirtin! Örnek: \`.dogumgunu 18/09\``
            });
        }

        if (!/^\d{1,2}[\/\.]\d{1,2}$/.test(tarih)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Geçersiz tarih formatı! Lütfen \`Gün/Ay\` olarak girin. (Örn: \`.dogumgunu 18/09\`)`
            });
        }

        await db.pool.query(
            `INSERT INTO kullanici_profil (guild_id, user_id, dogum_gunu)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE dogum_gunu = VALUES(dogum_gunu)`,
            [guildId, user.id, tarih]
        );

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.pasta} Doğum gününüz **${tarih}** olarak kaydedildi! Profilinizde görünecektir.`
        });
    }
};
