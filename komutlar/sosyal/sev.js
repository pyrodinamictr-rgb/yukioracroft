'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const {
    BEKLEME_SURESI_MS,
    kalpBari
} = require('../../sistemler/paneller/iliskiPaneli.js');
const { getGif } = require('../../sistemler/visualMediaEngine.js');

const arkadasSevmeKutusu = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sev')
        .setDescription('Eşinizin veya sevdiğiniz birinin başını şefkatle okşayın (30 dk cooldown).')
        .setDMPermission(false)
        .addUserOption(opt =>
            opt.setName('kisi')
                .setDescription('Sevmek istediğiniz kişi (boş bırakırsanız eşinizi sever)')
                .setRequired(false)
        ),
    aliases: ['okşa', 'oksa', 'pat'],
    category: 'sosyal',
    description: 'Eşinizin veya sevdiğiniz birinin başını şefkatle okşar.',
    usage: 'sev [@üye]',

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
                    content: `${EMOJILER.ret} Lütfen kimi sevmek / başını okşamak istediğinizi etiketleyin!\n> **Örnek:** \`.sev @kullanıcı\``
                });
            }
        }

        if (hedef.id === user.id) {
            const gif = await getGif('pat');
            const selfEmbed = new EmbedBuilder()
                .setColor('#a29bfe')
                .setTitle(`🌸 KENDİ BAŞINI OKŞAMA & HUZUR`)
                .setDescription(
                    `<@${user.id}> elini başına koyup "Bugün de çok iyiydim" diyerek kendini sevdi! Harika bir gün seni bekliyor... ${EMOJILER.ozel || '✨'}`
                )
                .setImage(gif)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await interaction.reply({ embeds: [selfEmbed] });
        }

        const simdi = Date.now();

        // 1. EŞİN BAŞINI OKŞAMA / SEVME
        if (evliMi && hedef.id === partnerId) {
            const sonZaman = evliRows[0].son_sarilma ? new Date(evliRows[0].son_sarilma).getTime() : 0;

            if (simdi - sonZaman < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonZaman);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonZaman + BEKLEME_SURESI_MS) / 1000);

                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki sevme için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evliRows[0].sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const gif = await getGif('pat');
            const sevEmbed = new EmbedBuilder()
                .setColor('#a29bfe')
                .setTitle(`${EMOJILER.kalp_iksir || '🌸'} ŞEFKATLE BAŞ OKŞAMA!`)
                .setDescription(
                    `<@${user.id}> şefkatle eşi <@${partnerId}>'ın saçlarını okşadı ve gözlerinin içine sıcacık gülümsedi! Çok tatlısınız... ${EMOJILER.kalp || '💖'}\n\n` +
                    `> ${EMOJILER.parilti || '✨'} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi || '❤️'} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(gif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Sevebilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `${EMOJILER.kalp_iksir || '🌸'} <@${partnerId}>, eşin senin başını şefkatle okşadı!`,
                embeds: [sevEmbed]
            });
        }

        // 2. SUNUCU ÜYESİNİN BAŞINI OKŞAMA
        const sonArkadasZamani = arkadasSevmeKutusu.get(user.id) || 0;
        if (simdi - sonArkadasZamani < BEKLEME_SURESI_MS) {
            const kalanMs = BEKLEME_SURESI_MS - (simdi - sonArkadasZamani);
            const kalanDakika = Math.floor(kalanMs / (60 * 1000));
            const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
            const hedefTimestamp = Math.floor((sonArkadasZamani + BEKLEME_SURESI_MS) / 1000);

            return await interaction.reply({
                content: `${EMOJILER.ret} Daha yeni birini sevdiniz! Bir sonraki şefkat gösterisi için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
            });
        }

        arkadasSevmeKutusu.set(user.id, simdi);

        const gif = await getGif('pat');
        const patEmoji = EMOJILER.sosyal_oksa || EMOJILER.kalp_iksir || '✨';
        const { butonSatiriOlustur } = require('../../sistemler/sosyalEtkilesimMotoru.js');
        const dostEmbed = new EmbedBuilder()
            .setColor('#38BDF8')
            .setTitle(`${patEmoji} ŞEFKATLİ BİR BAŞ OKŞAMASI!`)
            .setDescription(
                `${patEmoji} <@${user.id}>, <@${hedef.id}>'ın başını sevgiyle okşadı! ${EMOJILER.ozel || ''}`
            )
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Deneyim • 30 Dakika Cooldown' })
            .setTimestamp();

        const row = butonSatiriOlustur({ name: 'sev', gifKategori: 'pat' }, user, hedef);
        return await interaction.reply({
            content: `${patEmoji} <@${hedef.id}>, <@${user.id}> senin başını şefkatle okşadı!`,
            embeds: [dostEmbed],
            components: [row]
        });
    }
};
