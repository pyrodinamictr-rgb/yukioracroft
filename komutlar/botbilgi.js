'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const os = require('node:os');
const db = require('../sistemler/veritabani.js');
const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { emojiRegistry } = require('../sistemler/emoji/emojiRegistry.js');
const { createSystemStatus } = require('../sistemler/tasarim/messageFactory.js');

module.exports = {
    aliases: ['istatistik', 'stats', 'info', 'botinfo'],
    category: 'genel',
    description: 'Yukiora sistem sağlığı, donanım kaynakları, ping ve canlı emoji kapasitesi paneli.',
    usage: 'botbilgi',
    data: new SlashCommandBuilder()
        .setName('botbilgi')
        .setDescription('Yukiora sistem sağlığı, donanım kaynakları, ping ve genel istatistik paneli.')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const client = interaction.client;

        const dbBaslangic = Date.now();
        let dbStatus = 'Bağlı';
        try {
            await db.pool.query('SELECT 1');
            dbStatus = `Bağlı (\`${Date.now() - dbBaslangic} ms\`)`;
        } catch {
            dbStatus = 'Bağlantı Sorunu';
        }

        const bellek = process.memoryUsage();
        const ramUsedMb = Math.round(bellek.heapUsed / 1024 / 1024);
        const ramTotalMb = Math.max(ramUsedMb, Math.round(bellek.rss / 1024 / 1024));

        const toplamSaniye = Math.floor(process.uptime());
        const gun = Math.floor(toplamSaniye / 86400);
        const saat = Math.floor((toplamSaniye % 86400) / 3600);
        const dakika = Math.floor((toplamSaniye % 3600) / 60);
        const saniye = toplamSaniye % 60;
        const uptimeMetni = `${gun > 0 ? `${gun}g ` : ''}${saat}s ${dakika}d ${saniye}sn`;

        const toplamUye = client.guilds?.cache ? Array.from(client.guilds.cache.values()).reduce((acc, g) => acc + (g.memberCount || 0), 0) : 0;
        const sunucuSayisi = client.guilds?.cache?.size ?? 0;
        const komutSayisi = client.commands?.size ?? 0;
        const wsPing = Math.round(client.ws?.ping ?? 0);
        const avatarDynamic = client.user?.displayAvatarURL?.({ size: 256 }) || null;
        emojiRegistry.load();
        const emojiCount = emojiRegistry.getAll().length || (client.application?.emojis?.cache?.size ?? 0);

        const payload = createSystemStatus({
            botName: client.user?.username || 'Yukiora',
            pingMs: wsPing,
            uptimeText: uptimeMetni,
            ramUsedMb,
            ramTotalMb,
            dbStatus,
            guildCount: sunucuSayisi,
            userCount: toplamUye,
            commandCount: komutSayisi,
            emojiCount,
            version: `Node ${process.version}`,
            avatarUrl: avatarDynamic,
            useV2: true
        });

        return yanitSozlesmesi.yanitiDuzenle(interaction, payload);
    }
};
