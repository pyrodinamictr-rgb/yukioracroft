'use strict';
const { EMOJILER } = require('../../sistemler/emojiler.js');

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { getPartnerContext } = require('../../sistemler/partner');
const { isAdmin } = require('../../sistemler/partner/utils/permissions');
const embeds = require('../../sistemler/partner/utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('partnerayar')
        .setDescription('İnteraktif Partner Yönetim ve Ayar Panelini açar.')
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
                embeds: [embeds.error('Yetki Reddedildi', 'Bu paneli yalnızca sunucu yöneticileri veya partner yetkilileri açabilir.')],
                flags: 64
            });
        }

        try {
            const payload = ctx.panelService.buildMainPanel(guildId);
            return interaction.reply(payload);
        } catch (err) {
            console.error('[.partnerayar] Hata:', err);
            return interaction.reply({
                embeds: [embeds.error('Hata', `Panel yüklenirken bir sorun oluştu: ${err.message}`)],
                flags: 64
            });
        }
    }
};
