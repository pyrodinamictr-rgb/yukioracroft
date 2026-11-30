'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('duello')
        .setDescription('Başka bir oyuncuya bakiye ortaya koyarak düello meydan okuması başlat!')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('rakip')
                .setDescription('Meydan okumak istediğiniz kullanıcı')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option.setName('bahis')
                .setDescription('Ortaya koyulacak USDT miktarı')
                .setRequired(true)
                .setMinValue(50)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const meydanOkuyan = interaction.user;
        const rakip = interaction.options.getUser('rakip');
        const bahis = interaction.options.getInteger('bahis');
        const guildId = interaction.guild.id;

        if (!rakip) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Lütfen düello yapmak istediğiniz kullanıcıyı etiketleyin! Örnek: \`.duello @kullanıcı 100\`` });
        }
        if (bahis === 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Cüzdanınızda hiç para (**0 USDT**) bulunmuyor!` });
        }
        if (!bahis || bahis < 50) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Lütfen en az 50 USDT tutarında geçerli bir bahis miktarı girin! Örnek: \`.duello @kullanıcı 100\` veya \`.duello @kullanıcı all\`` });
        }
        if (rakip.bot) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Botlarla düello yapamazsınız!` });
        }
        if (rakip.id === meydanOkuyan.id) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Kendinize meydan okuyamazsınız!` });
        }

        // Bakiye kontrolleri
        const [p1BakiyeDb] = await db.pool.query('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, meydanOkuyan.id]);
        const p1Bakiye = BigInt(p1BakiyeDb[0]?.bakiye || '0');
        if (p1Bakiye < BigInt(bahis)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Yetersiz bakiye! Bu düello için **${bahis.toLocaleString('tr-TR')} USDT** bakiyeniz olmalı.` });
        }

        const [p2BakiyeDb] = await db.pool.query('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, rakip.id]);
        const p2Bakiye = BigInt(p2BakiyeDb[0]?.bakiye || '0');
        if (p2Bakiye < BigInt(bahis)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Rakibiniz <@${rakip.id}> kullanıcısının bu düelloyu kabul edecek kadar bakiyesi yok (Gereken: ${bahis.toLocaleString('tr-TR')} USDT).` });
        }

        const embed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setTitle(`${EMOJILER.duello} DÜELLO MEYDAN OKUMASI!`)
            .setDescription([
                `<@${meydanOkuyan.id}>, <@${rakip.id}> kullanıcısına meydan okudu!`,
                '',
                `${EMOJILER.para} **Ortaya Koyulan Bahis:** \`${bahis.toLocaleString('tr-TR')} USDT\` (Her iki taraftan)`,
                `${EMOJILER.kupa} **Büyük Ödül Havuzu:** \`${(bahis * 2).toLocaleString('tr-TR')} USDT\``,
                '',
                `<@${rakip.id}>, bu meydan okumayı kabul ediyor musun?`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const butonlar = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`duello_kabul_${meydanOkuyan.id}_${rakip.id}_${bahis}`)
                .setLabel('Meydan Okumayı Kabul Et')
                .setEmoji(btnEmoji(EMOJILER.duello))
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`duello_red_${meydanOkuyan.id}_${rakip.id}_${bahis}`)
                .setLabel('Korkup Kaç (Reddet)')
                .setEmoji(btnEmoji(EMOJILER.ret))
                .setStyle(ButtonStyle.Danger)
        );

        const mesaj = await yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.duello} <@${rakip.id}> seni düelloya çağırıyorlar!`,
            embeds: [embed],
            components: [butonlar]
        });

        const collector = mesaj.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 60_000
        });

        const oturum = yanitSozlesmesi.collectorOturumu({
            interaction,
            message: mesaj,
            userIds: [meydanOkuyan.id, rakip.id],
            filter: i => i.customId.startsWith('duello_'),
            time: 60_000,
            once: true
        });

        yanitSozlesmesi.collectorBagla(collector, oturum, async btn => {
            if (btn.user.id !== rakip.id && btn.user.id !== meydanOkuyan.id) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(btn, { content: `${EMOJILER.ret} Bu düello butonuna sadece taraflar basabilir!`, flags: 64 });
            }

            await yanitSozlesmesi.ackDogrula(btn);

            if (btn.customId.startsWith('duello_red_')) {
                collector.stop('reddedildi');
                return yanitSozlesmesi.yanitiDuzenle(btn, {
                    content: `${EMOJILER.ret} <@${btn.user.id}> düello teklifini iptal etti/reddetti. Kimsenin parasına dokunulmadı.`,
                    embeds: [],
                    components: []
                });
            }

            if (btn.customId.startsWith('duello_kabul_')) {
                if (btn.user.id !== rakip.id) {
                    return yanitSozlesmesi.guvenliEtkilesimYaniti(btn, { content: `${EMOJILER.ret} Sadece meydan okunan kişi (<@${rakip.id}>) düelloyu kabul edebilir!`, flags: 64 });
                }

                collector.stop('kabul');

                // İki taraftan da parayı güvenli işlemle çek
                const islemBasarili = await db.withTransaction(async connection => {
                    const c1 = await db.bakiyeCikar(connection, guildId, meydanOkuyan.id, bahis);
                    if (!c1) return false;
                    const c2 = await db.bakiyeCikar(connection, guildId, rakip.id, bahis);
                    if (!c2) {
                        await db.bakiyeEkle(connection, guildId, meydanOkuyan.id, bahis); // İade
                        return false;
                    }
                    return true;
                });

                if (!islemBasarili) {
                    return yanitSozlesmesi.yanitiDuzenle(btn, {
                        content: `${EMOJILER.ret} Düello başlatılamadı. Taraflardan birinin bakiyesi yetersiz kaldı.`,
                        embeds: [],
                        components: []
                    });
                }

                // Zar veya düello gücü hesapla (1-100)
                let zar1 = Math.floor(Math.random() * 100) + 1;
                let zar2 = Math.floor(Math.random() * 100) + 1;
                while (zar1 === zar2) zar2 = Math.floor(Math.random() * 100) + 1; // Beraberlik olmasın

                const kazanan = zar1 > zar2 ? meydanOkuyan : rakip;
                const kaybeden = zar1 > zar2 ? rakip : meydanOkuyan;
                const kazananZar = Math.max(zar1, zar2);
                const kaybedenZar = Math.min(zar1, zar2);
                const odul = bahis * 2;

                await db.withTransaction(async connection => {
                    await db.bakiyeEkle(connection, guildId, kazanan.id, odul);
                });

                const sonucEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle(`${EMOJILER.duello} DÜELLO SONUÇLANDI!`)
                    .setDescription([
                        `Arenada kılıçlar çekildi ve kıyasıya bir mücadele yaşandı!`,
                        '',
                        `${EMOJILER.zar} **<@${meydanOkuyan.id}> Savaş Gücü:** \`${zar1} Puan\``,
                        `${EMOJILER.zar} **<@${rakip.id}> Savaş Gücü:** \`${zar2} Puan\``,
                        '',
                        `${EMOJILER.tac_teal} **KAZANAN:** <@${kazanan.id}> (\`${kazananZar} Puan\`)`,
                        `${EMOJILER.ret} **KAYBEDEN:** <@${kaybeden.id}> (\`${kaybedenZar} Puan\`)`,
                        '',
                        `${EMOJILER.para_torbasi} **Kazanılan Ödül:** \`+${odul.toLocaleString('tr-TR')} USDT\``
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return yanitSozlesmesi.yanitiDuzenle(btn, {
                    content: `${EMOJILER.kupa} Düello bitti! Kazanan: <@${kazanan.id}>!`,
                    embeds: [sonucEmbed],
                    components: []
                });
            }
        });

        yanitSozlesmesi.collectorSonlaninca(collector, oturum, (collected, reason) => {
            if (reason === 'time') {
                yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.yukleniyor} Düello teklifine 60 saniye boyunca yanıt verilmediği için meydan okuma iptal edildi.`,
                    embeds: [],
                    components: []
                }).catch(() => null);
            }
        });
    }
};
