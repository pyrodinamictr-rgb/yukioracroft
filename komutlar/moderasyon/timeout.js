const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { modulerKomutuCalistir } = require('../../sistemler/yargiMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Bir kullanıcıya süreli iletişim engeli uygular ve sicile işler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Timeout uygulanacak kullanıcı.')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sure')
            .setDescription('Timeout süresi: 10m, 2h veya 1d gibi.')
            .setMaxLength(20)
            .setRequired(true))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Timeout sebebi.')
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
        return modulerKomutuCalistir(interaction, 'timeout');
    }
};
