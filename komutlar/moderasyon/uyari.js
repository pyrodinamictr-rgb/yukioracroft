const { EMOJILER } = require('../../sistemler/emojiler.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { uyariMenusuOlustur } = require('../../sistemler/paneller/uyariMenusu.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('uyari')
        .setDescription('Bir kullanıcı için interaktif uyarı panelini açar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Uyarılacak kullanıcı.')
            .setRequired(true)),

    async execute(interaction) {
        // 1. Hedef kullanıcıyı belirle
        let hedefUser = interaction.options?.getUser?.('kullanici');
        if (!hedefUser && interaction.args && interaction.args[0]) {
            const raw = interaction.args[0].replace(/[<@!>]/g, '');
            if (/^\d{17,20}$/.test(raw)) {
                hedefUser = await interaction.client.users.fetch(raw).catch(() => null);
            }
        }

        if (!hedefUser) {
            const kullanimMetni = `${EMOJILER.uyari || '⚠️'} Lütfen uyarmak istediğiniz kullanıcıyı etiketleyin veya ID'sini girin!\n**Kullanım:** \`.uyar @üye\` veya \`.uyar [Kullanıcı ID]\``;
            if (interaction.reply && !interaction.replied) {
                return await interaction.reply({ content: kullanimMetni });
            }
            return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: kullanimMetni });
        }

        const hedefMember = await interaction.guild.members.fetch(hedefUser.id).catch(() => null);
        if (!hedefMember) {
            const hataMetni = `${EMOJILER.uyari || '⚠️'} Belirtilen kullanıcı bu sunucuda bulunamadı!`;
            if (interaction.reply && !interaction.replied) {
                return await interaction.reply({ content: hataMetni });
            }
            return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: hataMetni });
        }

        // Hiyerarşi kontrolü
        const yetkiliMember = interaction.member;
        if (hedefMember.roles.highest.position >= yetkiliMember.roles.highest.position && yetkiliMember.id !== interaction.guild.ownerId) {
            const yetkiMetni = `${EMOJILER.uyari || '⚠️'} Hedef üyenin rolü sizinkiyle eşit veya daha yüksek olduğu için ceza işlemi uygulayamazsınız!`;
            if (interaction.reply && !interaction.replied) {
                return await interaction.reply({ content: yetkiMetni, flags: 64 });
            }
            return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: yetkiMetni });
        }

        // .uyar id atıldığında doğrudan sade interaktif uyarı panelini aç
        const menu = await uyariMenusuOlustur({
            guild: interaction.guild,
            hedefMember,
            yetkiliUser: interaction.user || interaction.author
        });

        if (interaction.reply && !interaction.replied) {
            return await interaction.reply(menu);
        }
        return await yanitSozlesmesi.yanitiDuzenle(interaction, menu);
    }
};
