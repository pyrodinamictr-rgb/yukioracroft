const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yazitura')
        .setDescription('Para koyarak yazı tura oynayın! Kazanırsan paranı ikiye katlarsın.')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('secim')
                .setDescription('Yazı mı gelecek, Tura mı?')
                .setRequired(true)
                .addChoices(
                    { name: 'Yazı', value: 'yazi' },
                    { name: 'Tura', value: 'tura' }
                )
        )
        .addIntegerOption(option =>
            option.setName('bahis')
                .setDescription('Ne kadar para basacaksın?')
                .setRequired(true)
                .setMinValue(1) // Bedavadan oynamayı veya eksi para girmeyi engeller
        ),

    async execute(interaction) {
        const bahis = interaction.options.getInteger('bahis');
        const secim = interaction.options.getString('secim') || 'yazi';
        const guildId = interaction.guild.id;
        const userId = interaction.user.id;

        if (bahis === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Cüzdanınızda hiç para (**0 USDT**) bulunmuyor! Yazı tura atmak için önce para kazanmalısınız (Örn: \`.gunluk\`, \`.maden\`, \`.balik\`).`,
                flags: 64
            });
        }
        if (!bahis || isNaN(bahis) || bahis <= 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir bahis miktarı girin!\n> **Örnek:** \`.yazitura yazı 200\`, \`.yt all tura\` veya \`.yt all\``,
                flags: 64
            });
        }

        // İşlem süreceği için beklemeye alıyoruz
        await yanitSozlesmesi.ackDogrula(interaction);

        // 1. Şans Motoru: Yazı Tura Atışını Yap (%50 İhtimal)
        const sonucDegeri = Math.random() < 0.5 ? 'yazi' : 'tura';
        const kazandiMi = secim === sonucDegeri;

        const sonucIsmi = sonucDegeri === 'yazi' ? 'Yazı' : 'Tura';
        const secimIsmi = secim === 'yazi' ? 'Yazı' : 'Tura';

        const muhasebe = await db.withTransaction(async connection => {
            const [bakiyeVerisi] = await connection.execute(
                'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                [guildId, userId]
            );
            const bakiye = Number(bakiyeVerisi[0]?.bakiye || 0);
            const bakiyeCekildi = await db.bakiyeCikar(connection, guildId, userId, bahis);
            if (!bakiyeCekildi) return { basarili: false, bakiye };

            const odul = kazandiMi ? bahis * 2 : 0;
            if (odul > 0) await db.bakiyeEkle(connection, guildId, userId, odul);
            return { basarili: true, yeniBakiye: bakiye - bahis + odul };
        });

        if (!muhasebe.basarili) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Yetersiz bakiye! Masaya **${EMOJILER.para} ${bahis}** koymak için yeterli paran yok.`);
        }

        // 3. Veritabanı ve Görsel Çıktı İşlemleri
        const embed = new EmbedBuilder().setTimestamp();

        if (kazandiMi) {
            embed.setColor('#2ecc71') // Yeşil
                 .setTitle(`${EMOJILER.altin} Yazı Tura Atıldı!`)
                 .setDescription(`Havaya atıldı ve **${sonucIsmi}** geldi!\n\n${EMOJILER.onay} Tebrikler, tahminin doğru! **${EMOJILER.para} ${bahis}** para kazandın.\n*(Yeni Bakiyen: ${EMOJILER.para} ${muhasebe.yeniBakiye})*`)
                 .setFooter({ text: 'Yukiora Tech' });
        } else {
            embed.setColor('#e74c3c') // Kırmızı
                 .setTitle(`${EMOJILER.altin} Yazı Tura Atıldı!`)
                 .setDescription(`Havaya atıldı ve **${sonucIsmi}** geldi!\n\n${EMOJILER.ret} Maalesef **${secimIsmi}** demiştin. **${EMOJILER.para} ${bahis}** paranı kaybettin.\n*(Yeni Bakiyen: ${EMOJILER.para} ${muhasebe.yeniBakiye})*`)
                 .setFooter({ text: 'Yukiora Tech' });
        }

        // Sonucu Ekrana Bas
        await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
