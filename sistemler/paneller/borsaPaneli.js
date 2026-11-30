'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
const {
    tumPiyasaFiyatlari,
    guncelPiyasaHaberi,
    kullaniciPortfoyuGetir,
    koinAl,
    koinSat
} = require('../borsaMotoru.js');

/**
 * Yukiora Tech - Kripto & Borsa Masası
 */

function borsaPiyasaEmbedi() {
    const piyasa = tumPiyasaFiyatlari();
    const satirlar = piyasa.map(k => {
        const ok = k.pozitif ? (EMOJILER.ok_yesil || EMOJILER.onay || '+') : (EMOJILER.ret || '-');
        const isaret = k.pozitif ? '+' : '';
        return `> ${k.emoji || ''} **${k.isim} (${k.sembol}):** \`${k.fiyat.toLocaleString('tr-TR')} USDT\` (${ok} \`${isaret}${k.yuzdeDegisim}%\`)`;
    }).join('\n\n');

    return new EmbedBuilder()
        .setColor('#2980b9')
        .setTitle(`${EMOJILER.AnimatedBlueFire || ''} Çalkantılı Kripto & Borsa Masası`)
        .setDescription(
            `📰 **GÜNCEL PİYASA MANŞETİ:**\n> ${guncelPiyasaHaberi()}\n\n` +
            `Piyasa son derece hareketli, grafikler çalkalanıyor! Düşükten toplayıp tepeden satarak servetine servet katabilirsin.\n\n` +
            `${satirlar}\n\n` +
            `*Fiyatlar piyasa dinamiklerine göre 3 dakikada bir otomatik dalgalanır.*`
        )
        .setFooter({ text: 'Yukiora Tech • 3 Dakikada Bir Çalkantılı Fiyat Güncellemesi' })
        .setTimestamp();
}

function borsaPiyasaButonlari() {
    return [
        new ActionRowBuilder().addComponents(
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
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('borsa_btn_guncelle')
                .setLabel('Kurları Yenile')
                .setEmoji(btnEmoji(EMOJILER.AnimatedBlueFire || EMOJILER.parilti))
                .setStyle(ButtonStyle.Secondary)
        )
    ];
}

function portfoyButonlari() {
    return [
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('borsa_btn_al')
                .setLabel('Kripto Satın Al')
                .setEmoji(btnEmoji(EMOJILER.chip_yesil || EMOJILER.onay))
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('borsa_btn_sat')
                .setLabel('Kripto Bozdur')
                .setEmoji(btnEmoji(EMOJILER.chip_kirmizi || EMOJILER.ret))
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('portfoy_btn_yenile')
                .setLabel('Portföyü Yenile')
                .setEmoji(btnEmoji(EMOJILER.litecoin || EMOJILER.pi_coin || EMOJILER.cuzdan))
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('borsa_btn_guncelle')
                .setLabel('Piyasaya Dön')
                .setEmoji(btnEmoji(EMOJILER.AnimatedBlueFire || EMOJILER.grafik_up))
                .setStyle(ButtonStyle.Secondary)
        )
    ];
}

async function guvenliYanitla(interaction, payload) {
    if (interaction.deferred || interaction.replied) {
        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
            const { flags, ephemeral, ...diger } = payload;
            return await interaction.editReply(diger);
        }
        return await interaction.editReply(payload);
    }
    return await interaction.reply(payload);
}

module.exports = {
    borsaPiyasaEmbedi,
    borsaPiyasaButonlari,
    portfoyButonlari,

    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const guildId = interaction.guild?.id;
        const user = interaction.user;

        if (!guildId) {
            return await guvenliYanitla(interaction, {
                content: `${EMOJILER.ret} Bu işlem yalnızca sunucu içerisinde kullanılabilir!`,
                flags: 64
            });
        }

        // 1. FİYATLARI YENİLE VEYA PİYASAYA DÖN
        if (customId === 'borsa_btn_guncelle') {
            const yeniEmbed = borsaPiyasaEmbedi();
            const butonlar = borsaPiyasaButonlari();
            if (interaction.isButton()) {
                return await interaction.update({ embeds: [yeniEmbed], components: butonlar });
            }
            return await guvenliYanitla(interaction, { embeds: [yeniEmbed], components: butonlar });
        }

        // 2. PORTFÖYÜMÜ GÖRÜNTÜLE / YENİLE
        if (customId === 'borsa_btn_cuzdan' || customId === 'portfoy_btn_yenile') {
            const portfoy = await kullaniciPortfoyuGetir(guildId, user.id);
            const butonlar = portfoyButonlari();

            if (!portfoy.varliklar || portfoy.varliklar.length === 0) {
                const bosEmbed = new EmbedBuilder()
                    .setColor('#34495e')
                    .setAuthor({
                        name: `${user.displayName || user.username} • Kripto Portföyü`,
                        iconURL: user.displayAvatarURL?.() || undefined
                    })
                    .setTitle(`${EMOJILER.cuzdan || EMOJILER.litecoin || ''} Kripto Cüzdanınız Boş`)
                    .setDescription(
                        `Henüz hiçbir kripto paranız bulunmuyor.\n\n` +
                        `> ${EMOJILER.usdt || EMOJILER.para || ''} **Kullanılabilir Nakit Bakiye:** \`${Number(portfoy.nakitBakiye || 0).toLocaleString('tr-TR')} USDT\`\n\n` +
                        `Koin almak için aşağıdaki **"Kripto Satın Al"** butonuna basabilir veya \`.borsa al BTC 1\` komutunu kullanabilirsiniz!`
                    )
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                if (interaction.isButton() && customId === 'portfoy_btn_yenile') {
                    return await interaction.update({ embeds: [bosEmbed], components: butonlar });
                }
                return await guvenliYanitla(interaction, { embeds: [bosEmbed], components: butonlar, flags: 64 });
            }

            const varlikMetin = portfoy.varliklar.map(v => {
                const isim = v.isim || v.sembol;
                const deger = Number(v.deger ?? v.anlikDeger ?? 0);
                return `> ${v.emoji || ''} **${isim} (${v.sembol}):** \`${v.adet.toFixed(4)} Adet\` • Değeri: \`${deger.toLocaleString('tr-TR')} USDT\``;
            }).join('\n');

            const portfoyEmbed = new EmbedBuilder()
                .setColor('#27ae60')
                .setAuthor({
                    name: `${user.displayName || user.username} • Kripto Portföyü`,
                    iconURL: user.displayAvatarURL?.() || undefined
                })
                .setTitle(`${EMOJILER.cuzdan || EMOJILER.litecoin || ''} Kripto Varlık Cüzdanınız`)
                .setDescription(
                    `Sahip olduğunuz kripto varlıklar ve anlık piyasa değerleri:\n\n` +
                    `${varlikMetin}\n\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `> ${EMOJILER.altin || EMOJILER.starcoin || ''} **Kripto Varlık Değeri:** \`${Number(portfoy.toplamDeger || 0).toLocaleString('tr-TR')} USDT\`\n` +
                    `> ${EMOJILER.usdt || EMOJILER.para || ''} **Nakit Cüzdan Bakiyesi:** \`${Number(portfoy.nakitBakiye || 0).toLocaleString('tr-TR')} USDT\`\n` +
                    `> ${EMOJILER.tac_mor || EMOJILER.AnimatedBlueFire || ''} **Toplam Net Servet:** \`${Number(portfoy.toplamServet || 0).toLocaleString('tr-TR')} USDT\``
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            if (interaction.isButton() && customId === 'portfoy_btn_yenile') {
                return await interaction.update({ embeds: [portfoyEmbed], components: butonlar });
            }
            return await guvenliYanitla(interaction, { embeds: [portfoyEmbed], components: butonlar, flags: 64 });
        }

        // 3. KOİN AL MODALINI AÇ
        if (customId === 'borsa_btn_al') {
            const modal = new ModalBuilder()
                .setCustomId('borsa_modal_al')
                .setTitle('Kripto Para Satın Al');

            const sembolInput = new TextInputBuilder()
                .setCustomId('al_sembol')
                .setLabel('Alınacak Koin (BTC, ETH, SOL, ELY)')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('BTC')
                .setRequired(true);

            const adetInput = new TextInputBuilder()
                .setCustomId('al_adet')
                .setLabel('Alınacak Adet (Sayı veya "all")')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: 0.5, 2 veya all')
                .setRequired(true);

            modal.addComponents(
                new ActionRowBuilder().addComponents(sembolInput),
                new ActionRowBuilder().addComponents(adetInput)
            );
            if (interaction.deferred || interaction.replied) {
                return await interaction.editReply({
                    content: `${EMOJILER.ret} İşlem zaman aşımına uğradı. Lütfen butona tekrar basınız.`
                });
            }
            return await interaction.showModal(modal);
        }

        // 4. KOİN SAT MODALINI AÇ
        if (customId === 'borsa_btn_sat') {
            const modal = new ModalBuilder()
                .setCustomId('borsa_modal_sat')
                .setTitle('Kripto Para Sat');

            const sembolInput = new TextInputBuilder()
                .setCustomId('sat_sembol')
                .setLabel('Bozdurulacak Koin (BTC, ETH, SOL, ELY)')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('BTC')
                .setRequired(true);

            const adetInput = new TextInputBuilder()
                .setCustomId('sat_adet')
                .setLabel('Satılacak Adet (Sayı veya "all")')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: 0.5, 2 veya all')
                .setRequired(true);

            modal.addComponents(
                new ActionRowBuilder().addComponents(sembolInput),
                new ActionRowBuilder().addComponents(adetInput)
            );
            if (interaction.deferred || interaction.replied) {
                return await interaction.editReply({
                    content: `${EMOJILER.ret} İşlem zaman aşımına uğradı. Lütfen butona tekrar basınız.`
                });
            }
            return await interaction.showModal(modal);
        }

        // 5. MODAL CEVAPLARI
        if (interaction.isModalSubmit()) {
            if (customId === 'borsa_modal_al') {
                const sembol = interaction.fields.getTextInputValue('al_sembol');
                const adetInput = interaction.fields.getTextInputValue('al_adet');

                try {
                    const sonuc = await koinAl(guildId, user.id, sembol, adetInput);
                    if (!sonuc.basarili) {
                        return await guvenliYanitla(interaction, {
                            content: `${EMOJILER.ret} ${sonuc.mesaj || 'Satın alma işlemi gerçekleştirilemedi.'}`,
                            flags: 64
                        });
                    }

                    return await guvenliYanitla(interaction, {
                        content: `${EMOJILER.onay} Alım Gerçekleşti! Hesabınıza **${sonuc.adet} Adet ${sonuc.sembol}** eklendi (\`-${sonuc.toplamTutar?.toLocaleString('tr-TR')} USDT\`).`,
                        flags: 64
                    });
                } catch (err) {
                    return await guvenliYanitla(interaction, {
                        content: `${EMOJILER.ret} İşlem sırasında hata oluştu: ${err.message}`,
                        flags: 64
                    });
                }
            }

            if (customId === 'borsa_modal_sat') {
                const sembol = interaction.fields.getTextInputValue('sat_sembol');
                const adetInput = interaction.fields.getTextInputValue('sat_adet');

                try {
                    const sonuc = await koinSat(guildId, user.id, sembol, adetInput);
                    if (!sonuc.basarili) {
                        return await guvenliYanitla(interaction, {
                            content: `${EMOJILER.ret} ${sonuc.mesaj || 'Satış işlemi gerçekleştirilemedi.'}`,
                            flags: 64
                        });
                    }

                    return await guvenliYanitla(interaction, {
                        content: `${EMOJILER.onay} Satış Gerçekleşti! **${sonuc.adet} Adet ${sonuc.sembol}** satıldı, cüzdanınıza \`+${(sonuc.toplamKazanc ?? sonuc.toplamTutar)?.toLocaleString('tr-TR')} USDT\` aktarıldı!`,
                        flags: 64
                    });
                } catch (err) {
                    return await guvenliYanitla(interaction, {
                        content: `${EMOJILER.ret} İşlem sırasında hata oluştu: ${err.message}`,
                        flags: 64
                    });
                }
            }
        }
    }
};
