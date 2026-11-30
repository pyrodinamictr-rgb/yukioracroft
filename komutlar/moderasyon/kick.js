const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { modulerKomutuCalistir } = require('../../sistemler/yargiMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Bir kullanıcıyı sunucudan atar, sicile işler ve moderasyon loglarını gönderir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Sunucudan atılacak kullanıcı.')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Sunucudan atılma sebebi.')
            .setMaxLength(1000)
            .setRequired(true))
        .addAttachmentOption(option => option
            .setName('kanit')
            .setDescription('Gizli moderasyon loguna eklenecek kanıt dosyası.')
            .setRequired(false))
        .addBooleanOption(option => option
            .setName('gizli')
            .setDescription('Açılırsa işlem halka açık duyuru kanalına gönderilmez.')
            .setRequired(false)),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        return modulerKomutuCalistir(interaction, 'kick');
    }
};
