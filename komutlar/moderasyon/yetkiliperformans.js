'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const {
    haftaKoduGetir,
    sunucuHaftalikPerformans,
    liderlikTablosuEmbediOlustur
} = require('../../sistemler/yetkiliKotaMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yetkiliperformans')
        .setDescription('Tüm yetkili ekibinin haftalık performans sıralamasını ve karnesini görüntüler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const istemciUyesi = interaction.member;

        const yoneticiYetkisi = istemciUyesi.permissions.has(PermissionFlagsBits.ManageGuild) ||
                                istemciUyesi.permissions.has(PermissionFlagsBits.Administrator) ||
                                guild.ownerId === istemciUyesi.id ||
                                ['1210571711255412787', '967070249876848650'].includes(istemciUyesi.id);

        if (!yoneticiYetkisi) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret || '❌'} Yetkili performans tablosunu görüntülemek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
            });
        }

        const hafta = haftaKoduGetir();
        const siralamalar = await sunucuHaftalikPerformans(guild.id, hafta);
        const embed = await liderlikTablosuEmbediOlustur(guild, siralamalar, hafta);

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
