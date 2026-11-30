'use strict';

const { EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

const hediyeBekleme = new Map();
const BEKLEME_MS = 24 * 60 * 60 * 1000;

const HEDİYELER = [
    { ad: '🎄 Altın Yılbaşı Kutusu', min: 400, max: 750, sans: 0.15, renk: '#fbbf24' },
    { ad: '❄️ Buz Kristali Paketi', min: 200, max: 399, sans: 0.35, renk: '#38bdf8' },
    { ad: '🎁 Sıcak Çikolata & Şekerleme Kutusu', min: 100, max: 199, sans: 0.45, renk: '#7dd3fc' },
    { ad: '🌟 Efsanevi 2027 Büyük İkramiyesi', min: 1000, max: 1500, sans: 0.05, renk: '#f59e0b' }
];

function kutuSec() {
    const r = Math.random();
    let toplam = 0;
    for (const h of HEDİYELER) {
        toplam += h.sans;
        if (r <= toplam) return h;
    }
    return HEDİYELER[2];
}

module.exports = {
    name: 'noelhediye',
    aliases: ['yilbasihediye', 'hediyekutusu'],
    category: 'sosyal',
    description: '24 saatte bir gizemli yılbaşı hediye kutusu açıp sürpriz USDT kazanır.',
    usage: 'noelhediye',

    async execute(interaction) {
        const user = interaction.user;
        const guildId = interaction.guild?.id;
        if (!guildId) return;

        const key = `${guildId}:${user.id}`;
        const simdi = Date.now();
        const son = hediyeBekleme.get(key) || 0;
        if (simdi - son < BEKLEME_MS) {
            const kalanMs = BEKLEME_MS - (simdi - son);
            const saat = Math.floor(kalanMs / 3_600_000);
            const dakika = Math.floor((kalanMs % 3_600_000) / 60_000);
            return interaction.reply({
                content: `${EMOJILER.yilbasi_hediye || '🎁'} Yılbaşı hediye kutunu zaten açtın! Yeni kutun **${saat} saat ${dakika} dakika** sonra hazır olacak.`
            });
        }

        const kutu = kutuSec();
        const odul = Math.floor(Math.random() * (kutu.max - kutu.min + 1)) + kutu.min;

        let yeniBakiye = odul;
        try {
            yeniBakiye = await db.withTransaction(async connection => {
                await connection.execute(
                    `INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye, envanter_limiti)
                     VALUES (?, ?, 0, 15)
                     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
                    [guildId, user.id]
                );
                await connection.execute(
                    'UPDATE ekonomi_sistemi SET bakiye = bakiye + ? WHERE guild_id = ? AND user_id = ?',
                    [odul, guildId, user.id]
                );
                const [rows] = await connection.execute(
                    'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
                    [guildId, user.id]
                );
                return rows[0]?.bakiye ?? odul;
            });
            hediyeBekleme.set(key, simdi);
        } catch (err) {
            console.error('[HATA - noelhediye]', err);
            return interaction.reply({
                content: `${EMOJILER.ret} Hediye kutusu açılırken bir veritabanı hatası oluştu, lütfen tekrar dene.`
            });
        }

        const embed = new EmbedBuilder()
            .setColor(kutu.renk)
            .setTitle(`${EMOJILER.yilbasi_hediye || '🎁'} Yılbaşı Hediye Kutusu Açıldı!`)
            .setDescription(
                `${EMOJILER.ozel || '✨'} **${user.username}**, karların altından çıkan paketi açtı!\n\n` +
                `📦 **Çıkan Paket:** ${kutu.ad}\n` +
                `${EMOJILER.ekonomi_para_torbasi || '💰'} **Kazanılan Ödül:** \`+${odul} USDT\`\n` +
                `${EMOJILER.ekonomi_altin_para || '💳'} **Güncel Bakiye:** \`${yeniBakiye} USDT\``
            )
            .setFooter({ text: 'Yukiora Tech • ❄️ Yılbaşı Özel 2027' })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }
};
