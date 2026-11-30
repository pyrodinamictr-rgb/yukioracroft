'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { cezaPaneliEmbedi, cezaPaneliButonlari } = require('../../sistemler/paneller/cezaPaneli.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('cezapaneli')
        .setDescription('Hedef kullanıcı için hızlı moderasyon ve infaz panelini açar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt =>
            opt.setName('kisi')
                .setDescription('İşlem uygulanacak şüpheli kullanıcı (boşsa genel disiplin masası)')
                .setRequired(false)
        ),

    async execute(interaction) {
        let hedefUser = interaction.options?.getUser?.('kisi');
        if (!hedefUser && interaction.args && interaction.args[0]) {
            const raw = interaction.args[0].replace(/[<@!>]/g, '');
            if (/^\d{17,20}$/.test(raw)) {
                hedefUser = await interaction.client.users.fetch(raw).catch(() => null);
            }
        }

        if (!hedefUser) {
            const { genelCezaPaneliEmbedi, genelCezaPaneliBilesenleri } = require('../../sistemler/paneller/cezaPaneli.js');
            const embed = await genelCezaPaneliEmbedi(interaction.guild);
            const bilesenler = genelCezaPaneliBilesenleri();
            return await interaction.reply({
                embeds: [embed],
                components: bilesenler
            });
        }

        const hedefMember = await interaction.guild.members.fetch(hedefUser.id).catch(() => null);
        if (!hedefMember) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Belirtilen kullanıcı bu sunucuda bulunamadı!`
            });
        }

        const [rows] = await db.pool.query(
            'SELECT COUNT(*) as toplam FROM kullanici_sicil WHERE guild_id = ? AND user_id = ?',
            [interaction.guild.id, hedefUser.id]
        );
        const cezaSayisi = rows[0]?.toplam || 0;

        const embed = cezaPaneliEmbedi(hedefMember, cezaSayisi);
        const butonlar = cezaPaneliButonlari(hedefUser.id);

        return await interaction.reply({
            embeds: [embed],
            components: butonlar
        });
    }
};