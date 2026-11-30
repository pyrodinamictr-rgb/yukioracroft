const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { modulerKomutuCalistir } = require('../../sistemler/yargiMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('Yasaklı bir kullanıcının yasağını kaldırır ve moderasyon loglarına işler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addStringOption(option => option
            .setName('kullanici')
            .setDescription('Yasağı kaldırılacak kullanıcının ID\'si veya @etiketi.')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Yasak kaldırma sebebi.')
            .setMaxLength(1000)
            .setRequired(false)),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        return modulerKomutuCalistir(interaction, 'unban');
    }
};
