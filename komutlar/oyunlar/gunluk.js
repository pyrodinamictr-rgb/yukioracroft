const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { ekonomiLogGonder } = require('../../sistemler/logMotoru.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    aliases: ['günlük', 'daily', 'maas'],
    category: 'ekonomi',
    usage: 'gunluk',
    data: new SlashCommandBuilder()
        .setName('gunluk')
        .setDescription('24 saatte bir günlük maaşınızı/ödülünüzü alırsınız.'),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const user = interaction.user;
        const guildId = interaction.guild.id;

        const ayarlar = await db.veriyiGetir(guildId);
        const ayarMin = Number(ayarlar.ekonomi?.gunlukMin);
        const ayarMax = Number(ayarlar.ekonomi?.gunlukMax);
        const minOdul = Number.isSafeInteger(ayarMin) && ayarMin >= 0 ? ayarMin : 50;
        const maxOdul = Number.isSafeInteger(ayarMax) && ayarMax >= minOdul ? ayarMax : Math.max(150, minOdul);

        const suAn = Date.now();
        const beklemeSuresi = 24 * 60 * 60 * 1000;
        const seriSifirlamaSuresi = 48 * 60 * 60 * 1000;

        const temelOdul = Math.floor(Math.random() * (maxOdul - minOdul + 1)) + minOdul;
        const sonuc = await db.withTransaction(async connection => {
            await connection.execute(
                `INSERT INTO ekonomi_sistemi
                    (guild_id, user_id, bakiye, envanter_limiti, son_gunluk, gunluk_seri, son_gunluk_alinma)
                 VALUES (?, ?, 0, 15, 0, 0, 0)
                 ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
                [guildId, user.id]
            );
            const [ekonomiSorgu] = await connection.execute(
                `SELECT bakiye, son_gunluk, gunluk_seri, son_gunluk_alinma
                 FROM ekonomi_sistemi
                 WHERE guild_id = ? AND user_id = ?
                 FOR UPDATE`,
                [guildId, user.id]
            );
            const mevcut = ekonomiSorgu[0];
            if (!mevcut) throw new Error('Günlük ödül için ekonomi satırı kilitlenemedi.');

            const eskiBakiye = BigInt(mevcut.bakiye || '0');
            const sonGunluk = Number(mevcut.son_gunluk_alinma || mevcut.son_gunluk || 0);
            const gecenSure = suAn - sonGunluk;

            if (sonGunluk > 0 && gecenSure < beklemeSuresi) {
                return { alindi: false, kalanZaman: beklemeSuresi - gecenSure };
            }

            const oncekiSeri = Math.max(0, Number.parseInt(mevcut.gunluk_seri, 10) || 0);
            const gunlukSeri = sonGunluk === 0 || gecenSure > seriSifirlamaSuresi
                ? 1
                : Math.min(2_147_483_647, oncekiSeri + 1);
            const seriBonusu = gunlukSeri * 20;
            const odul = temelOdul + seriBonusu;

            const [guncelleme] = await connection.execute(
                `UPDATE ekonomi_sistemi
                 SET bakiye = bakiye + ?, son_gunluk = ?, son_gunluk_alinma = ?, gunluk_seri = ?
                 WHERE guild_id = ? AND user_id = ?`,
                [odul, suAn, suAn, gunlukSeri, guildId, user.id]
            );
            if (guncelleme.affectedRows !== 1) {
                throw new Error('Günlük seri ve bakiye atomik olarak güncellenemedi.');
            }

            return {
                alindi: true,
                temelOdul,
                seriBonusu,
                odul,
                gunlukSeri,
                eskiBakiye: eskiBakiye.toString(),
                yeniBakiye: (eskiBakiye + BigInt(odul)).toString()
            };
        });

        if (!sonuc.alindi) {
            const kalanZaman = sonuc.kalanZaman;
            const saat = Math.floor(kalanZaman / (1000 * 60 * 60));
            const dakika = Math.floor((kalanZaman % (1000 * 60 * 60)) / (1000 * 60));
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.yukleniyor} Hey yavaş ol! Günlük ödülünü zaten almışsın. Bir sonrakini **${saat} saat ${dakika} dakika** sonra alabilirsin.` });
        }

        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setAuthor({ name: `${user.displayName || user.username} • Günlük Ödül & Maaş`, iconURL: user.displayAvatarURL({ extension: 'png', size: 128 }) })
            .setDescription(`### ${EMOJILER.tac_teal} Günün Kripto Maaşı Hesabına Yattı!\nMevcut Kesintisiz Seri: ${EMOJILER.mavi_ates} **${sonuc.gunlukSeri} Gün**`)
            .addFields(
                { name: `${EMOJILER.usdt} Temel Ödül`, value: `\`+${sonuc.temelOdul.toLocaleString('tr-TR')}\` USDT`, inline: true },
                { name: `${EMOJILER.ates} Seri Bonusu`, value: `\`+${sonuc.seriBonusu.toLocaleString('tr-TR')}\` USDT`, inline: true },
                { name: `${EMOJILER.cuzdan} Toplam Kazanç`, value: `${EMOJILER.usdt} **${sonuc.odul.toLocaleString('tr-TR')}** USDT`, inline: true },
                { name: `${EMOJILER.elmas} Güncel Bakiye`, value: `${EMOJILER.usdt} **${BigInt(sonuc.yeniBakiye).toLocaleString('tr-TR')}** USDT`, inline: false }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        await ekonomiLogGonder(
            interaction.guild,
            user.id,
            'Günlük ödül ve seri bonusu',
            sonuc.odul,
            sonuc.eskiBakiye,
            sonuc.yeniBakiye
        );
    }
};
