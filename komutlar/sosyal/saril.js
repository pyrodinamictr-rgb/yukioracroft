'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const {
    BEKLEME_SURESI_MS,
    kalpBari
} = require('../../sistemler/paneller/iliskiPaneli.js');
const { getGif } = require('../../sistemler/visualMediaEngine.js');

const arkadasSarilmaKutusu = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('saril')
        .setDescription('Eşinize veya bir sunucu üyesine sımsıkı sarılın (30 dk cooldown).')
        .setDMPermission(false)
        .addUserOption(opt =>
            opt.setName('kisi')
                .setDescription('Sarılmak istediğiniz kişi (boş bırakırsanız eşinize sarılır)')
                .setRequired(false)
        ),
    aliases: ['sarıl', 'hug'],
    category: 'sosyal',
    description: 'Eşinize veya bir arkadaşınıza sımsıkı sarılır.',
    usage: 'saril [@üye]',

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;
        let hedef = interaction.options?.getUser?.('kisi');

        // Kullanıcının evlilik kaydını al
        const [evliRows] = await db.pool.query(
            'SELECT partner_id, yuzuk, evlilik_tarihi, COALESCE(ortak_kasa, 0) AS ortak_kasa, COALESCE(sevgi_puani, 100) AS sevgi_puani, son_sarilma FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
            [guildId, user.id]
        );

        const evliMi = evliRows && evliRows.length > 0;
        const partnerId = evliMi ? evliRows[0].partner_id : null;

        // Hedef belirtilmediyse: Evliyse eşi, değilse uyarı
        if (!hedef) {
            if (evliMi) {
                try {
                    hedef = await interaction.client.users.fetch(partnerId);
                } catch {
                    hedef = { id: partnerId, username: 'Eşiniz' };
                }
            } else {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Lütfen kime sarılmak istediğinizi etiketleyin!\n> **Örnek:** \`.saril @kullanıcı\``
                });
            }
        }

        // Kendine sarılma durumu
        if (hedef.id === user.id) {
            const gif = await getGif('hug');
            const selfEmbed = new EmbedBuilder()
                .setColor('#a29bfe')
                .setTitle(`${EMOJILER.kalp_pembe || '💖'} KENDİNE SARILMA & ÖZ SEVGİ`)
                .setDescription(
                    `<@${user.id}> iki kolunu kendine dolayıp sımsıkı sarıldı! İnsanın bazen en çok kendine sarılmaya ihtiyacı vardır... ${EMOJILER.kalp || '💗'}`
                )
                .setImage(gif)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [selfEmbed] });
        }

        // Bota sarılma durumu
        if (hedef.bot) {
            const gif = await getGif('hug');
            const botEmbed = new EmbedBuilder()
                .setColor('#74b9ff')
                .setTitle(`🤖 DİJİTAL BİR SARILMA!`)
                .setDescription(
                    `<@${user.id}> koşup <@${hedef.id}>'a sımsıkı sarıldı! Botun işlemcileri ve devreleri sıcacık oldu... ${EMOJILER.kalp || '💖'}`
                )
                .setImage(gif)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [botEmbed] });
        }

        const simdi = Date.now();

        // 1. EŞE SARILMA DURUMU (Evlilik Kayıtlı)
        if (evliMi && hedef.id === partnerId) {
            const sonSarilmaZamani = evliRows[0].son_sarilma ? new Date(evliRows[0].son_sarilma).getTime() : 0;

            if (simdi - sonSarilmaZamani < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonSarilmaZamani);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonSarilmaZamani + BEKLEME_SURESI_MS) / 1000);

                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sarıldınız! Bir sonraki sarılma için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evliRows[0].sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const gif = await getGif('hug');
            const sarilmaEmbed = new EmbedBuilder()
                .setColor('#ff7675')
                .setTitle(`${EMOJILER.rolepinkheart || '🫂'} SICACIK BİR SARILMA!`)
                .setDescription(
                    `<@${user.id}> koşup eşi <@${partnerId}>'ın boynuna sımsıkı sarıldı! Dünyanın en huzurlu ve tatlı anı... ${EMOJILER.kalp || '💖'}\n\n` +
                    `> ${EMOJILER.parilti || '✨'} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi || '❤️'} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(gif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Sarılabilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `${EMOJILER.rolepinkheart || '💖'} <@${partnerId}>, eşin sana sımsıkı sarıldı!`,
                embeds: [sarilmaEmbed]
            });
        }

        // 2. DOSTA / ARKADAŞA SARILMA DURUMU
        const sonArkadasZamani = arkadasSarilmaKutusu.get(user.id) || 0;
        if (simdi - sonArkadasZamani < BEKLEME_SURESI_MS) {
            const kalanMs = BEKLEME_SURESI_MS - (simdi - sonArkadasZamani);
            const kalanDakika = Math.floor(kalanMs / (60 * 1000));
            const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
            const hedefTimestamp = Math.floor((sonArkadasZamani + BEKLEME_SURESI_MS) / 1000);

            return await interaction.reply({
                content: `${EMOJILER.ret} Daha yeni birine sarıldınız! Bir sonraki arkadaş sarılması için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
            });
        }

        arkadasSarilmaKutusu.set(user.id, simdi);

        const gif = await getGif('hug');
        const hugEmoji = EMOJILER.sosyal_saril || EMOJILER.rolepinkheart || '🫂';
        const { butonSatiriOlustur } = require('../../sistemler/sosyalEtkilesimMotoru.js');
        const dostEmbed = new EmbedBuilder()
            .setColor('#A78BFA')
            .setTitle(`${hugEmoji} DOSTÇA VE SAMİMİ BİR SARILMA!`)
            .setDescription(
                `${hugEmoji} <@${user.id}>, dostu <@${hedef.id}>'a sımsıkı sarıldı! ${EMOJILER.kalp_pembe || ''}`
            )
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Deneyim • 30 Dakika Cooldown' })
            .setTimestamp();

        const row = butonSatiriOlustur({ name: 'saril', gifKategori: 'hug' }, user, hedef);
        return await interaction.reply({
            content: `${hugEmoji} <@${hedef.id}>, <@${user.id}> sana sımsıkı sarıldı!`,
            embeds: [dostEmbed],
            components: [row]
        });
    }
};
