/**
 * ==============================================================================
 * YUKIORA VIP CASINO - PREMIER BLACKJACK (SLASH & PREFIX BRIDGE)
 * ==============================================================================
 */

'use strict';

const { SlashCommandBuilder } = require('discord.js');
const bjModule = require('../bj.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('bj')
        .setDescription('Kasa ile teke tek VIP Blackjack (21) oynayın.')
        .setDMPermission(false)
        .addIntegerOption(option =>
            option.setName('bahis')
                .setDescription('Masaya koyacağınız kredi miktarı')
                .setRequired(true)
                .setMinValue(10)),

    async execute(interaction, rawArgs) {
        if (interaction.isChatInputCommand && interaction.isChatInputCommand()) {
            const bahis = interaction.options.getInteger('bahis');
            return await bjModule.execute(interaction, [String(bahis)]);
        }
        return await bjModule.execute(interaction, rawArgs);
    }
};
