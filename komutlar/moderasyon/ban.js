const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { modulerKomutuCalistir } = require('../../sistemler/yargiMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bir kullanıcıyı yasaklar, sicile işler ve moderasyon loglarını gönderir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Yasaklanacak kullanıcı.')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Yasaklama sebebi.')
            .setMaxLength(1000)
            .setRequired(true))
        .addAttachmentOption(option => option
            .setName('kanit')
            .setDescription('Gizli moderasyon loguna eklenecek kanıt dosyası.')
            .setRequired(false))
        .addIntegerOption(option => option
            .setName('mesajlari_sil')
            .setDescription('Kullanıcının ne kadar eski mesajlarının silineceği.')
            .setRequired(false)
            .addChoices(
                { name: 'Yok', value: 0 },
                { name: '1 Saat', value: 3600 },
                { name: '24 Saat', value: 86400 },
                { name: '7 Gün', value: 604800 }
            ))
        .addBooleanOption(option => option
            .setName('gizli')
            .setDescription('Açılırsa işlem halka açık duyuru kanalına gönderilmez.')
            .setRequired(false)),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        return modulerKomutuCalistir(interaction, 'ban');
    }
};
