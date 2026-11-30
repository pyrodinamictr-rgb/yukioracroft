'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { getPartnerContext } = require('../../sistemler/partner');
const { isAdmin } = require('../../sistemler/partner/utils/permissions');
const embeds = require('../../sistemler/partner/utils/embeds');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('partnerkur')
        .setDescription('Partner Karşılama Masasını (.desk) bulunduğunuz kanala kurar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const ctx = getPartnerContext(interaction.client);
        const guildId = interaction.guild.id;

        const isSystemActive = ctx.settingsRepo.get(guildId, 'system_active', 'false') === 'true';
        if (!isSystemActive) {
            return interaction.reply({
                content: `${EMOJILER.uyari || '⚠️'} **Partnerlik sistemi şu anda devre dışı bırakılmıştır.** (Tüm geçmiş loglar ve kayıtlar sistemde güvenle saklanmaktadır.)`,
                ephemeral: true
            }).catch(() => null);
        }

        const member = interaction.member || await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
        const adminRoleId = ctx.settingsRepo.get(guildId, 'admin_role_id');
        const staffRoleId = ctx.settingsRepo.get(guildId, 'staff_role_id') || ctx.config.STAFF_ROLE_ID || '1529227615590678568';
        const adminUsers = ctx.settingsRepo.get(guildId, 'admin_users');
        const userIsAdmin = isAdmin(member, adminRoleId, adminUsers, staffRoleId);

        if (!userIsAdmin) {
            return interaction.reply({
                embeds: [embeds.error('Yetki Reddedildi', 'Bu kurulum komutunu yalnızca sunucu yöneticileri veya partner yetkilileri çalıştırabilir.')],
                flags: 64
            });
        }

        try {
            const channel = interaction.channel 
                || (interaction.guild?.channels?.cache?.get(interaction.channelId)) 
                || await interaction.guild?.channels?.fetch(interaction.channelId).catch(() => null);

            if (!channel) {
                return interaction.reply({
                    embeds: [embeds.error('Hata', 'Kanal bulunamadı veya erişilemedi.')],
                    flags: 64
                }).catch(() => null);
            }

            const payload = ctx.partnerDeskService.buildDeskMessage(guildId);
            await channel.send(payload);
            ctx.settingsRepo.set(guildId, 'partner_desk_channel_id', channel.id, interaction.user.id);

            // Eğer tetikleyici normal prefix mesajıysa mesajı temizle
            if (interaction.message?.delete) {
                interaction.message.delete().catch(() => null);
                // Prefix komutunda masa zaten doğrudan kanala gönderildiği için ekstra onay mesajı kanalı kirletmesin
                return;
            }

            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({
                    content: `${EMOJILER.onay} **Partner Karşılama Masası** başarıyla <#${channel.id}> kanalına kuruldu!`,
                    flags: 64
                }).catch(() => null);
            }
        } catch (err) {
            console.error('[.partnerkur] Hata:', err);
            return interaction.reply({
                embeds: [embeds.error('Kurulum Hatası', `Partner masası kurulurken hata oluştu: ${err.message}`)],
                flags: 64
            }).catch(() => null);
        }
    }
};
