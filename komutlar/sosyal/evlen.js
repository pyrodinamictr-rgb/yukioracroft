'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('evlen')
        .setDescription('Sevdiğin kullanıcıya romantik bir evlilik teklifi et!')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kisi')
                .setDescription('Evlilik teklif edeceğiniz kullanıcı')
                .setRequired(true)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const teklifEden = interaction.user;
        const aday = interaction.options.getUser('kisi');
        const guildId = interaction.guild.id;

        if (!aday) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen evlenmek istediğiniz kişiyi etiketleyin! Örnek: \`.evlen @kullanıcı\``
            });
        }
        if (aday.bot) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Botlarla evlenemezsiniz!` });
        }
        if (aday.id === teklifEden.id) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Kendinizle evlenemezsiniz!` });
        }

        // Mevcut evlilik kontrolü
        const [p1Evli] = await db.pool.query('SELECT partner_id FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [guildId, teklifEden.id]);
        if (p1Evli.length > 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Zaten <@${p1Evli[0].partner_id}> ile evlisiniz! Başkasıyla evlenmek için önce \`.bosan\` yazmalısınız.` });
        }

        const [p2Evli] = await db.pool.query('SELECT partner_id FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [guildId, aday.id]);
        if (p2Evli.length > 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} <@${aday.id}> zaten başka biriyle evli!` });
        }

        const yuzukEmoji = EMOJILER.yuzuk;

        const embed = new EmbedBuilder()
            .setColor('#fd79a8')
            .setTitle(`${yuzukEmoji} ROMANTİK EVLİLİK TEKLİFİ!`)
            .setDescription([
                `<@${teklifEden.id}> dizlerinin üzerine çöktü ve cebinden parıldayan bir yüzük kutusu çıkardı...`,
                '',
                `> *"Seninle hayatımın sonuna kadar birlikte olmak istiyorum. Benimle evlenir misin?"*`,
                '',
                `<@${aday.id}>, bu teklife ne cevap veriyorsun?`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const butonlar = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`evlilik_kabul_${teklifEden.id}_${aday.id}`)
                .setLabel('Evet, Sonsuza Kadar!')
                .setEmoji(btnEmoji(EMOJILER.yuzuk))
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`evlilik_red_${teklifEden.id}_${aday.id}`)
                .setLabel('Üzgünüm, Hayır...')
                .setEmoji(btnEmoji(EMOJILER.kirik_kalp))
                .setStyle(ButtonStyle.Danger)
        );

        const mesaj = await yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.kalp_pembe} <@${aday.id}> sana bir evlilik teklifi var!`,
            embeds: [embed],
            components: [butonlar]
        });

        if (!mesaj || typeof mesaj.createMessageComponentCollector !== 'function') return;

        const collector = mesaj.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 60_000
        });

        const oturum = yanitSozlesmesi.collectorOturumu({
            interaction,
            message: mesaj,
            userIds: [teklifEden.id, aday.id],
            filter: i => i.customId.startsWith('evlilik_'),
            time: 60_000,
            once: true
        });

        yanitSozlesmesi.collectorBagla(collector, oturum, async btn => {
            if (btn.user.id !== aday.id) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(btn, { content: `${EMOJILER.ret} Sadece teklif edilen kişi (<@${aday.id}>) bu butona basabilir!`, flags: 64 });
            }

            await yanitSozlesmesi.ackDogrula(btn);

            if (btn.customId.startsWith('evlilik_red_')) {
                collector.stop('red');
                return yanitSozlesmesi.yanitiDuzenle(btn, {
                    content: `${EMOJILER.kirik_kalp} <@${aday.id}> evlilik teklifini geri çevirdi... Aşk acısı zor!`,
                    embeds: [],
                    components: []
                });
            }

            if (btn.customId.startsWith('evlilik_kabul_')) {
                collector.stop('kabul');

                // Veritabanına çift taraflı kaydet
                await db.withTransaction(async connection => {
                    await connection.execute(
                        'INSERT INTO kullanici_evlilik (guild_id, user_id, partner_id) VALUES (?, ?, ?)',
                        [guildId, teklifEden.id, aday.id]
                    );
                    await connection.execute(
                        'INSERT INTO kullanici_evlilik (guild_id, user_id, partner_id) VALUES (?, ?, ?)',
                        [guildId, aday.id, teklifEden.id]
                    );
                });

                const mutluEmbed = new EmbedBuilder()
                    .setColor('#e84393')
                    .setTitle(`${yuzukEmoji} NİKAH KIYILDI! YENİ BİR EVLİLİK!`)
                    .setDescription([
                        `Tebrikler! <@${teklifEden.id}> ve <@${aday.id}> artık resmen evlendi!`,
                        '',
                        `${yuzukEmoji} **Evlilik Yüzüğü:** \`Pırlanta Tektaş\``,
                        `${EMOJILER.nokta_siyah} **Nikah Tarihi:** <t:${Math.floor(Date.now() / 1000)}:D>`,
                        '',
                        `*Profil kartlarınızda (\`.profil\`) artık birbirinizin ismi yer alacak! Sonsuz mutluluklar dileriz!* ${EMOJILER.parilti}`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return yanitSozlesmesi.yanitiDuzenle(btn, {
                    content: `${EMOJILER.hediye} Kutlama zamanı! <@${teklifEden.id}> ${EMOJILER.kalp_mor} <@${aday.id}>`,
                    embeds: [mutluEmbed],
                    components: []
                });
            }
        });

        yanitSozlesmesi.collectorSonlaninca(collector, oturum, (collected, reason) => {
            if (reason === 'time') {
                yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.yukleniyor} Evlilik teklifi yanıtsız kaldığı için zaman aşımına uğradı.`,
                    embeds: [],
                    components: []
                }).catch(() => null);
            }
        });
    }
};
