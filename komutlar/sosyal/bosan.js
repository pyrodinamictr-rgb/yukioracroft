'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');

const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('bosan')
        .setDescription('Mevcut evliliğini sonlandır ve boşan.')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const user = interaction.user;
        const guildId = interaction.guild.id;

        const [evlilik] = await db.pool.query('SELECT partner_id FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [guildId, user.id]);
        if (evlilik.length === 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Zaten evli değilsiniz, bekarsınız!` });
        }

        const partnerId = evlilik[0].partner_id;

        const embed = new EmbedBuilder()
            .setColor('#7f8c8d')
            .setTitle(`${EMOJILER.kirik_kalp} Boşanma Mahkemesi`)
            .setDescription([
                `<@${partnerId}> ile olan evliliğinizi sonlandırmak üzeresiniz.`,
                '',
                'Bu işlem geri alınamaz ve evlilik bağınız silinir.',
                'Boşanmayı onaylıyor musunuz?'
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' });

        const butonlar = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`bosanma_onay_${user.id}`)
                .setLabel('Evet, Boşan')
                .setEmoji(btnEmoji(EMOJILER.kirik_kalp))
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId(`bosanma_iptal_${user.id}`)
                .setLabel('Vazgeç')
                .setStyle(ButtonStyle.Secondary)
        );

        const mesaj = await yanitSozlesmesi.yanitiDuzenle(interaction, {
            embeds: [embed],
            components: [butonlar]
        });

        if (!mesaj || typeof mesaj.createMessageComponentCollector !== 'function') return;

        const collector = mesaj.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 30_000
        });

        const oturum = yanitSozlesmesi.collectorOturumu({
            interaction,
            message: mesaj,
            userId: user.id,
            filter: i => i.customId.startsWith('bosanma_'),
            time: 30_000,
            once: true
        });

        yanitSozlesmesi.collectorBagla(collector, oturum, async btn => {
            if (btn.user.id !== user.id) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(btn, { content: `${EMOJILER.ret} Bu işlemi sadece boşanmak isteyen kişi yapabilir!`, flags: 64 });
            }

            await yanitSozlesmesi.ackDogrula(btn);

            if (btn.customId.startsWith('bosanma_iptal_')) {
                collector.stop('iptal');
                return yanitSozlesmesi.yanitiDuzenle(btn, { content: `${EMOJILER.kalp_pembe} Boşanmaktan vazgeçtiniz. Evliliğiniz devam ediyor.`, embeds: [], components: [] });
            }

            if (btn.customId.startsWith('bosanma_onay_')) {
                collector.stop('onay');

                await db.withTransaction(async connection => {
                    await connection.execute('DELETE FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [guildId, user.id]);
                    await connection.execute('DELETE FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [guildId, partnerId]);
                });

                return yanitSozlesmesi.yanitiDuzenle(btn, {
                    content: `${EMOJILER.kurallar} <@${user.id}> ile <@${partnerId}> arasındaki evlilik anlaşması feshedildi. Artık bekarsınız.`,
                    embeds: [],
                    components: []
                });
            }
        });

        yanitSozlesmesi.collectorSonlaninca(collector, oturum, (collected, reason) => {
            if (reason === 'time') {
                yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.kum_saati} Boşanma talebi zaman aşımına uğradı.`,
                    embeds: [],
                    components: []
                }).catch(() => null);
            }
        });
    }
};
