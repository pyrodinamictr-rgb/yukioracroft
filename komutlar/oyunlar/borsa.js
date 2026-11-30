'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const {
    tumPiyasaFiyatlari,
    guncelPiyasaHaberi,
    kullaniciPortfoyuGetir,
    koinAl,
    koinSat
} = require('../../sistemler/borsaMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('borsa')
        .setDescription('Kripto para piyasasını takip et, koin al/sat ve servetine servet kat!')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('islem')
                .setDescription('Yapmak istediğiniz işlem (durum, al, sat, cuzdan)')
                .setRequired(false)
                .addChoices(
                    { name: 'Piyasa Durumu', value: 'durum' },
                    { name: 'Koin Satın Al', value: 'al' },
                    { name: 'Koin Sat', value: 'sat' },
                    { name: 'Kripto Cüzdanım', value: 'cuzdan' }
                )
        )
        .addStringOption(option =>
            option.setName('sembol')
                .setDescription('Kripto sembolü (BTC, ETH, SOL, ELY)')
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('adet')
                .setDescription('Alınacak / Satılacak adet veya "all"')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guildId = interaction.guild?.id;
        const userId = interaction.user?.id;

        if (!guildId) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komut yalnızca sunucu içerisinde kullanılabilir!`
            });
        }

        const islem = interaction.options.getString('islem') || 'durum';
        const sembolGirdi = interaction.options.getString('sembol');
        const rawAdet = interaction.options.getString('adet') || interaction.options.getNumber?.('adet') || '1';

        // 1. PİYASA DURUMU (.borsa / .borsa durum)
        if (islem === 'durum') {
            const piyasa = tumPiyasaFiyatlari();
            const satirlar = piyasa.map(k => {
                const ok = k.pozitif ? (EMOJILER.ok_yesil || EMOJILER.onay || '+') : (EMOJILER.ret || '-');
                const isaret = k.pozitif ? '+' : '';
                return `**${k.emoji || ''} ${k.isim} (${k.sembol}):** \`${k.fiyat.toLocaleString('tr-TR')} USDT\` (${ok} \`${isaret}${k.yuzdeDegisim}%\`)`;
            }).join('\n\n');

            const embed = new EmbedBuilder()
                .setColor('#3498db')
                .setTitle(`${EMOJILER.AnimatedBlueFire || EMOJILER.grafik_up || ''} Yukiora Çalkantılı Kripto & Borsa Piyasası`)
                .setDescription([
                    `📰 **GÜNCEL PİYASA MANŞETİ:**`,
                    `> ${guncelPiyasaHaberi()}\n`,
                    `${EMOJILER.grafik || '📊'} **Canlı Kripto Kurları:**\n`,
                    satirlar,
                    '',
                    `${EMOJILER.parilti || ''} **Kullanım İpuçları:**`,
                    `> \`.borsa al BTC 1\` - 1 adet Bitcoin satın alır.`,
                    `> \`.borsa sat ETH all\` - Elinizdeki tüm Ethereum'u satar.`,
                    `> \`.portfoy\` veya \`.borsa cuzdan\` - Kripto varlıklarınızı görüntüler.`,
                    `> \`.borsapaneli\` - Canlı interaktif borsa masasını açar.`
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech • 3 Dakikada Bir Çalkantılı Fiyat Güncellemesi' })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('borsa_btn_al')
                    .setLabel('Kripto Al')
                    .setEmoji(btnEmoji(EMOJILER.chip_yesil || EMOJILER.onay))
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('borsa_btn_sat')
                    .setLabel('Kripto Sat')
                    .setEmoji(btnEmoji(EMOJILER.chip_kirmizi || EMOJILER.ret))
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('borsa_btn_cuzdan')
                    .setLabel('Portföyüm')
                    .setEmoji(btnEmoji(EMOJILER.litecoin || EMOJILER.pi_coin || EMOJILER.cuzdan))
                    .setStyle(ButtonStyle.Primary)
            );

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
        }

        // 2. KRİPTO CÜZDANI & PORTFÖY (.borsa cuzdan / .borsa portfoy)
        if (islem === 'cuzdan' || islem === 'portfoy') {
            const portfoy = await kullaniciPortfoyuGetir(guildId, userId);

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('borsa_btn_al')
                    .setLabel('Kripto Al')
                    .setEmoji(btnEmoji(EMOJILER.chip_yesil || EMOJILER.onay))
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('borsa_btn_sat')
                    .setLabel('Kripto Sat')
                    .setEmoji(btnEmoji(EMOJILER.chip_kirmizi || EMOJILER.ret))
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('borsa_btn_guncelle')
                    .setLabel('Piyasa Masası')
                    .setEmoji(btnEmoji(EMOJILER.AnimatedBlueFire || EMOJILER.grafik_up))
                    .setStyle(ButtonStyle.Secondary)
            );

            if (!portfoy.varliklar || portfoy.varliklar.length === 0) {
                const bosEmbed = new EmbedBuilder()
                    .setColor('#34495e')
                    .setAuthor({
                        name: `${interaction.user.displayName || interaction.user.username} • Kripto Portföyü`,
                        iconURL: interaction.user.displayAvatarURL?.() || undefined
                    })
                    .setTitle(`${EMOJILER.cuzdan || EMOJILER.litecoin || ''} Kripto Cüzdanınız Boş`)
                    .setDescription([
                        `Henüz hiçbir kripto paranız bulunmuyor.\n`,
                        `> ${EMOJILER.usdt || EMOJILER.para || ''} **Kullanılabilir Nakit Bakiye:** \`${Number(portfoy.nakitBakiye || 0).toLocaleString('tr-TR')} USDT\`\n`,
                        `Piyasadaki fırsatları görmek için \`.borsa\`, koin almak için \`.borsa al BTC 1\` yazabilirsiniz!`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [bosEmbed], components: [row] });
            }

            const liste = portfoy.varliklar.map(v =>
                `> ${v.emoji || ''} **${v.isim || v.sembol} (${v.sembol}):** \`${v.adet.toFixed(4)}\` adet ≈ \`${Number(v.deger ?? v.anlikDeger ?? 0).toLocaleString('tr-TR')} USDT\``
            ).join('\n');

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setAuthor({
                    name: `${interaction.user.displayName || interaction.user.username} • Kripto Portföyü`,
                    iconURL: interaction.user.displayAvatarURL?.() || undefined
                })
                .setTitle(`${EMOJILER.cuzdan || EMOJILER.litecoin || ''} Kripto Cüzdanınız`)
                .setDescription([
                    `Sahip olduğunuz kripto varlıklar:\n`,
                    liste,
                    '',
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
                    `> ${EMOJILER.altin || EMOJILER.starcoin || ''} **Toplam Kripto Değeri:** \`${Number(portfoy.toplamDeger || 0).toLocaleString('tr-TR')} USDT\``,
                    `> ${EMOJILER.usdt || EMOJILER.para || ''} **Nakit Cüzdan Bakiyesi:** \`${Number(portfoy.nakitBakiye || 0).toLocaleString('tr-TR')} USDT\``,
                    `> ${EMOJILER.tac_mor || EMOJILER.AnimatedBlueFire || ''} **Toplam Net Servet:** \`${Number(portfoy.toplamServet || 0).toLocaleString('tr-TR')} USDT\``
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });
        }

        // 3. KOİN AL (.borsa al BTC 1 / .borsa al BTC all)
        if (islem === 'al') {
            if (!sembolGirdi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Lütfen satın almak istediğiniz kripto sembolünü belirtin. (Örn: \`.borsa al BTC 1\` veya \`.borsa al ETH all\`)`
                });
            }

            const sonuc = await koinAl(guildId, userId, sembolGirdi, rawAdet);
            if (!sonuc.basarili) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} ${sonuc.mesaj || 'Satın alma işlemi gerçekleştirilemedi.'}`
                });
            }

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.onay} Alım Emri Gerçekleşti!`)
                .setDescription([
                    `Başarıyla **${sonuc.adet} adet ${sonuc.sembol}** satın aldınız.`,
                    '',
                    `${EMOJILER.para || ''} **Birim Fiyat:** \`${sonuc.birimFiyat.toLocaleString('tr-TR')} USDT\``,
                    `${EMOJILER.altin || ''} **Toplam Ödenen:** \`${sonuc.toplamTutar.toLocaleString('tr-TR')} USDT\``,
                    `${EMOJILER.usdt || ''} **Kalan Nakit Bakiye:** \`${sonuc.kalanBakiye?.toLocaleString('tr-TR')} USDT\``,
                    '',
                    `${EMOJILER.grafik_up || ''} Portföyünüzü görmek için: \`.portfoy\` veya \`.borsa cuzdan\``
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 4. KOİN SAT (.borsa sat BTC 1 / .borsa sat BTC all)
        if (islem === 'sat') {
            if (!sembolGirdi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Lütfen satmak istediğiniz kripto sembolünü belirtin. (Örn: \`.borsa sat BTC 1\` veya \`.borsa sat ETH all\`)`
                });
            }

            const sonuc = await koinSat(guildId, userId, sembolGirdi, rawAdet);
            if (!sonuc.basarili) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} ${sonuc.mesaj || 'Satış işlemi gerçekleştirilemedi.'}`
                });
            }

            const embed = new EmbedBuilder()
                .setColor('#e74c3c')
                .setTitle(`${EMOJILER.onay} Satış Emri Gerçekleşti!`)
                .setDescription([
                    `Başarıyla **${sonuc.adet} adet ${sonuc.sembol}** sattınız.`,
                    '',
                    `${EMOJILER.para || ''} **Birim Fiyat:** \`${sonuc.birimFiyat.toLocaleString('tr-TR')} USDT\``,
                    `${EMOJILER.altin || ''} **Hesabınıza Yatan:** \`+${sonuc.toplamTutar.toLocaleString('tr-TR')} USDT\``,
                    `${EMOJILER.cuzdan || ''} **Kalan Koin Adedi:** \`${(sonuc.kalanAdet ?? 0).toFixed(4)} ${sonuc.sembol}\``,
                    '',
                    `${EMOJILER.cuzdan || ''} Güncel portföyünüz için: \`.portfoy\``
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }
    }
};
