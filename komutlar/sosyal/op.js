'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const {
    BEKLEME_SURESI_MS,
    kalpBari
} = require('../../sistemler/paneller/iliskiPaneli.js');
const { getGif } = require('../../sistemler/visualMediaEngine.js');

const arkadasOpmeKutusu = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('op')
        .setDescription('Eşinize veya sevdiğiniz birine tatlı bir öpücük gönderin (30 dk cooldown).')
        .setDMPermission(false)
        .addUserOption(opt =>
            opt.setName('kisi')
                .setDescription('Öpmek istediğiniz kişi (boş bırakırsanız eşinizi öper)')
                .setRequired(false)
        ),
    aliases: ['öp', 'kiss'],
    category: 'sosyal',
    description: 'Eşinize veya sevdiğiniz birine tatlı bir öpücük gönderir.',
    usage: 'op [@üye]',

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;
        let hedef = interaction.options?.getUser?.('kisi');

        const [evliRows] = await db.pool.query(
            'SELECT partner_id, yuzuk, evlilik_tarihi, COALESCE(ortak_kasa, 0) AS ortak_kasa, COALESCE(sevgi_puani, 100) AS sevgi_puani, son_sarilma FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
            [guildId, user.id]
        );

        const evliMi = evliRows && evliRows.length > 0;
        const partnerId = evliMi ? evliRows[0].partner_id : null;

        if (!hedef) {
            if (evliMi) {
                try {
                    hedef = await interaction.client.users.fetch(partnerId);
                } catch {
                    hedef = { id: partnerId, username: 'Eşiniz' };
                }
            } else {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Lütfen kimi öpmek istediğinizi etiketleyin!\n> **Örnek:** \`.op @kullanıcı\``
                });
            }
        }

        if (hedef.id === user.id) {
            return await interaction.reply({
                content: `${EMOJILER.ret} Aynaya öpücük kondurmak güzel bir özgüven göstergesi ama lütfen başka birini etiketleyin! 😄`
            });
        }

        const simdi = Date.now();

        // 1. EŞİ ÖPME
        if (evliMi && hedef.id === partnerId) {
            const sonZaman = evliRows[0].son_sarilma ? new Date(evliRows[0].son_sarilma).getTime() : 0;

            if (simdi - sonZaman < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonZaman);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonZaman + BEKLEME_SURESI_MS) / 1000);

                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki öpücük için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evliRows[0].sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const gif = await getGif('kiss');
            const opEmbed = new EmbedBuilder()
                .setColor('#fd79a8')
                .setTitle(`${EMOJILER.kalp_fiyonk || '💋'} ROMANTİK BİR ÖPÜCÜK!`)
                .setDescription(
                    `<@${user.id}> yavaşça yaklaşıp eşi <@${partnerId}>'ın yanağına tatlı ve romantik bir öpücük kondurdu! Kalpler pır pır ediyor... ${EMOJILER.kalp_pembe || '💖'}\n\n` +
                    `> ${EMOJILER.parilti || '✨'} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi || '❤️'} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(gif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Öpebilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `${EMOJILER.kalp_fiyonk || '💋'} <@${partnerId}>, eşin seni sımsıcak öptü!`,
                embeds: [opEmbed]
            });
        }

        // 2. SUNUCU ÜYESİNİ ÖPME (Yanak Öpücüğü)
        const sonArkadasZamani = arkadasOpmeKutusu.get(user.id) || 0;
        if (simdi - sonArkadasZamani < BEKLEME_SURESI_MS) {
            const kalanMs = BEKLEME_SURESI_MS - (simdi - sonArkadasZamani);
            const kalanDakika = Math.floor(kalanMs / (60 * 1000));
            const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
            const hedefTimestamp = Math.floor((sonArkadasZamani + BEKLEME_SURESI_MS) / 1000);

            return await interaction.reply({
                content: `${EMOJILER.ret} Daha yeni birine öpücük attınız! Bir sonraki öpücük için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
            });
        }

        arkadasOpmeKutusu.set(user.id, simdi);

        const gif = await getGif('kiss');
        const kissEmoji = EMOJILER.sosyal_opus || EMOJILER.kalp_fiyonk || '💋';
        const { butonSatiriOlustur } = require('../../sistemler/sosyalEtkilesimMotoru.js');
        const dostEmbed = new EmbedBuilder()
            .setColor('#fdcb6e')
            .setTitle(`${kissEmoji} TATLI BİR YANAK ÖPÜCÜĞÜ!`)
            .setDescription(
                `${kissEmoji} <@${user.id}> gülümseyerek <@${hedef.id}>'ın yanağına tatlı bir öpücük kondurdu! ${EMOJILER.ozel || ''}`
            )
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Deneyim • 30 Dakika Cooldown' })
            .setTimestamp();

        const row = butonSatiriOlustur({ name: 'op', gifKategori: 'kiss' }, user, hedef);
        return await interaction.reply({
            content: `${kissEmoji} <@${hedef.id}>, <@${user.id}> seni yanağından öptü!`,
            embeds: [dostEmbed],
            components: [row]
        });
    }
};
