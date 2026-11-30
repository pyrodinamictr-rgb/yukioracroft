'use strict';

const { SlashCommandBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('biyografi')
        .setDescription('Profil kartınızda (.profil) görünecek kişisel biyografi sözünüzü belirleyin.')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('yazi')
                .setDescription('Biyografiniz (En fazla 200 karakter)')
                .setRequired(true)
                .setMaxLength(200)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const yazi = interaction.options.getString('yazi')?.trim();
        if (!yazi) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen bir biyografi yazısı belirtin! Örnek: \`.biyografi Hayat kısa, kuşlar uçuyor.\``
            });
        }
        const user = interaction.user;
        const guildId = interaction.guild.id;

        await db.pool.query(
            `INSERT INTO kullanici_profil (guild_id, user_id, biyografi)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE biyografi = VALUES(biyografi)`,
            [guildId, user.id, yazi]
        );

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.parilti} Biyografiniz başarıyla güncellendi!\n> *"${yazi}"*\n\nProfilinizi görmek için: \`.profil\``
        });
    }
};
