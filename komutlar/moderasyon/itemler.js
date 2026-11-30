const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ekonomiMotoru = require('../../sistemler/ayar_motorlari/ekonomiMotoru.js');
const db = require('../../sistemler/veritabani.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('itemler')
        .setDescription('Sunucu eşya ve market yönetim panelini açar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    async execute(interaction) {
        const ayarlar = await db.veriyiGetir(interaction.guildId);
        if (!modulYetkisiVar(interaction, ayarlar, 'ekonomi')) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: erisimRedMesaji('ekonomi'), flags: 64 });
        }
        return ekonomiMotoru.panelAc(interaction);
    }
};
