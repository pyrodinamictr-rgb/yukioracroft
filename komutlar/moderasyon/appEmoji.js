'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const emojiPaneli = require('../../sistemler/emojiPaneli.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('app-emoji')
        .setDescription('Developer Portal Uygulama Emojileri ve Paket Yönetim Merkezi.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        try {
            return await emojiPaneli.anaMenu(interaction);
        } catch (error) {
            console.error('[HATA - komutlar/moderasyon/appEmoji.js]', error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} **Hata:** Emoji kontrol paneli açılırken bir sorun oluştu: ${error.message}`
            });
        }
    }
};
