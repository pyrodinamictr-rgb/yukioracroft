'use strict';

const { SlashCommandBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { COLORS, getEmoji, renderProgressBar, buildV2Payload } = require('../sistemler/tasarim/designSystem.js');

module.exports = {
    aliases: ['gecikme', 'latency'],
    category: 'genel',
    description: 'Yukiora anlık WebSocket, API mesaj ve veritabanı yanıt gecikmesi.',
    usage: 'ping',
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Yukiora anlık WebSocket, API mesaj ve veritabanı yanıt gecikmesi.')
        .setDMPermission(false),

    async execute(ctx) {
        const baslangic = Date.now();
        const client = ctx.client;

        const dbStart = Date.now();
        const dbPromise = db.pool.query('SELECT 1').then(() => Date.now() - dbStart).catch(() => -1);

        const mesajZamani = ctx.message?.createdTimestamp || (Date.now() - 5);
        const apiGecikmesi = Math.max(1, Date.now() - mesajZamani);
        const dbGecikme = await dbPromise;
        const wsPing = Math.round(client.ws?.ping ?? 0);
        const islemSuresi = Math.max(1, Date.now() - baslangic);

        let durumKey = 'status.online';
        let durumMetni = 'Mükemmel & Akıcı';
        let accentColor = COLORS.SUCCESS;
        let barTheme = 'emerald';

        if (wsPing > 260 || apiGecikmesi > 500) {
            durumKey = 'status.error';
            durumMetni = 'Yüksek Gecikme';
            accentColor = COLORS.ERROR;
            barTheme = 'crimson';
        } else if (wsPing > 170 || apiGecikmesi > 250) {
            durumKey = 'status.idle';
            durumMetni = 'Normal';
            accentColor = COLORS.WARNING;
            barTheme = 'gold';
        }

        const saglikOran = Math.max(0.1, Math.min(1, 1 - (Math.max(0, wsPing - 40) / 350)));
        const bar = renderProgressBar(saglikOran, { segments: 10, theme: barTheme });

        const payload = buildV2Payload({
            accentColor,
            headerMarkdown: `### ${getEmoji('brand.yukiora')} Yukiora Sistem & Gecikme Telemetrisi\n${getEmoji(durumKey)} **Durum:** **${durumMetni}**`,
            blocks: [
                { separator: true },
                {
                    text: [
                        `${getEmoji('status.heartbeat')} **Discord Gateway (WS):** \`${wsPing} ms\``,
                        `${getEmoji('ui.refresh')} **Mesaj API Tepkisi:** \`${apiGecikmesi} ms\``,
                        `${getEmoji('tech.database')} **MariaDB Veritabanı:** ${dbGecikme >= 0 ? `\`${dbGecikme} ms\`` : '`Hata`'}`,
                        `${getEmoji('profile.levelup')} **Dahili İşlem:** \`${islemSuresi} ms\``,
                        '',
                        `> ${bar} **Hat Kalitesi %${Math.round(saglikOran * 100)}**`
                    ].join('\n')
                }
            ],
            footerMarkdown: `-${getEmoji('tech.server')} Node.js ${process.version} • TR VDS ↔ Discord Gateway`
        });

        return await ctx.reply(payload).catch(() => {});
    }
};
