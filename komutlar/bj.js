/**
 * ==============================================================================
 * YUKIORA VIP CASINO - PREMIER BLACKJACK (21)
 * ==============================================================================
 * Kullanım:
 *  .bj [miktar/all]
 *  .blackjack [miktar/all]
 *  .21 [miktar/all]
 * 
 * Özellikler:
 *  - 6 Desteli Profesyonel Casino Ayakkabısı
 *  - Doğal Blackjack (3:2 Kazanç Oranı)
 *  - İnteraktif Butonlar: [Kart Çek] [Kal] [İkiye Katla] [Teslim Ol]
 *  - 5-Card Charlie Otomatik Zafer
 *  - Soft 17 Kasa Durma Kuralı
 * ==============================================================================
 */

'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ComponentType
} = require('discord.js');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru.js');
const sansMotoru = require('../sistemler/sansMotoru.js');
const EMOJILER = require('../sistemler/emojiler');
const { btnEmoji } = EMOJILER;

module.exports = {
    name: 'bj',
    aliases: ['blackjack', '21'],
    description: 'Kasa ile teke tek VIP Blackjack (21) oynayın.',
    async execute(message, rawArgs) {
        const author = message.author || message.user;
        const guild = message.guild;
        const args = rawArgs || message.args || [];

        // 1. Bahis Argüman Denetimi
        if (!args[0]) {
            const helpEmbed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setAuthor({ name: '🃏 Yukiora Diamond Casino • VIP Blackjack Masası', iconURL: author.displayAvatarURL() })
                .setTitle('♠️ Blackjack (21) Nasıl Oynanır?')
                .setDescription(
                    `Kullanım: \`.bj [miktar/all]\`\n\n` +
                    `🎯 **Amaç:** 21'i aşmadan kurpiyerin (kasanın) elinden daha yüksek bir el puanına ulaşmak.\n\n` +
                    `**Kurallar & Casino Avantajları:**\n` +
                    `${EMOJILER.tac || '👑'} **Doğal Blackjack (3:2):** İlk 2 kartta As + 10/J/Q/K ile 21 yaparsanız **1.5x Kâr** elde edersiniz.\n` +
                    `${EMOJILER.ekonomi_para_torbasi || '💰'} **İkiye Katla (Double Down):** İlk elde bahsinizi ikiye katlayıp tam 1 kart çeker ve durursunuz.\n` +
                    `${EMOJILER.yildiz || '🌟'} **5-Card Charlie:** 5 kart çekip 21'i aşmazsanız otomatik kazanırsınız!\n` +
                    `🏳️ **Teslim Ol (Surrender):** Kötü başlangıç elinde bahsinizin yarısını kurtararak oyundan çekilebilirsiniz.\n` +
                    `🏛️ **Kasa Kuralı:** Kurpiyer 16 ve altında mutlaka çeker, 17 ve üzerinde durur.\n\n` +
                    `*Örnek:* \`.bj 250\` • \`.bj 1000\` • \`.bj all\``
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await message.reply({ embeds: [helpEmbed] }).catch(() => {});
        }

        let miktarStr = args[0].toLowerCase().trim();
        let miktar = 0;

        if (/^(all|hepsi|tamami|tamamı|max|full)$/i.test(miktarStr)) {
            miktar = await kumarhaneMotoru.bakiyeGetir(guild.id, author.id);
        } else {
            miktar = parseInt(miktarStr, 10);
        }

        if (isNaN(miktar) || miktar < 10) {
            return await message.reply('❌ Minimum Blackjack bahsi **10 kredi**dir!').catch(() => {});
        }

        // 2. Oyunu Başlat
        const init = await kumarhaneMotoru.baslatBlackjack(guild.id, author.id, miktar);
        if (!init.basarili) {
            return await message.reply(`${EMOJILER.ret || '❌'} ${init.hata}`).catch(() => {});
        }

        // Doğal Blackjack Durumunda Anında Biter
        if (init.anindaBitti) {
            let renk = '#10b981';
            if (init.sonucKodu === 'dealer_bj') renk = '#ef4444';
            else if (init.sonucKodu === 'push') renk = '#94a3b8';

            const instantEmbed = new EmbedBuilder()
                .setColor(renk)
                .setAuthor({ name: '🃏 VIP Blackjack Masası • Sonuç', iconURL: author.displayAvatarURL() })
                .setTitle(init.sonucMetni)
                .setDescription(
                    `🏛️ **KURPİYERİN ELİ** [ ${init.kurpiyerPuani} ]\n` +
                    `${kumarhaneMotoru.elGoster(init.kurpiyerEli, false)}\n\n` +
                    `${EMOJILER.rozet_uyeler || '👤'} **SENİN ELİN** [ ${init.oyuncuPuani} ]\n` +
                    `${kumarhaneMotoru.elGoster(init.oyuncuEli, false)}\n\n` +
                    `─────────────────────────────────\n` +
                    `${EMOJILER.ekonomi_para_torbasi || '💰'} **Masadaki Bahis:** \`${init.bahis.toLocaleString('tr-TR')} Kredi\`\n` +
                    `${EMOJILER.ekonomi_altin_para || '💳'} **Yeni Cüzdan Bakiyesi:** \`${init.yeniBakiye.toLocaleString('tr-TR')} Kredi\``
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await message.reply({ embeds: [instantEmbed] }).catch(() => {});
        }

        // 3. Devam Eden Oyun Paneli ve Butonlar
        const sessionId = init.sessionId;
        let canDouble = init.canDouble;
        let canSurrender = init.canSurrender;

        const buildButtons = (enableDouble = false, enableSurrender = false) => {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`bj_hit_${sessionId}`)
                    .setLabel('Kart Çek (Hit)')
                    .setEmoji(btnEmoji(EMOJILER.kart) || '🃏')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`bj_stand_${sessionId}`)
                    .setLabel('Kal (Stand)')
                    .setEmoji(btnEmoji(EMOJILER.kalkan) || '🛑')
                    .setStyle(ButtonStyle.Danger)
            );

            if (enableDouble) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`bj_double_${sessionId}`)
                        .setLabel('İkiye Katla (2x)')
                        .setEmoji(btnEmoji(EMOJILER.chip_altin) || btnEmoji(EMOJILER.para) || '💰')
                        .setStyle(ButtonStyle.Success)
                );
            }

            if (enableSurrender) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`bj_surrender_${sessionId}`)
                        .setLabel('Teslim Ol')
                        .setEmoji(btnEmoji(EMOJILER.ret) || '🏳️')
                        .setStyle(ButtonStyle.Secondary)
                );
            }

            return [row];
        };

        const renderGameEmbed = (pHand, dHand, hideDealer = true, extraText = '') => {
            const pScore = kumarhaneMotoru.elPuaniHesapla(pHand);
            const dScore = hideDealer ? dHand[0].puan : kumarhaneMotoru.elPuaniHesapla(dHand);
            const sans = init.sans;
            const sansBanner = (sans?.aktif && Number(sans.carpan) > 1.0)
                ? `\n> ${EMOJILER.sans || '🍀'} **${sans.carpan}x Şans Takviyesi Aktif!** *(Kart seçimleri ve kasanın patlama oranı lehinize çalışıyor)*\n`
                : '';

            return new EmbedBuilder()
                .setColor('#2b2d31')
                .setAuthor({ name: '🃏 Yukiora VIP Casino • Blackjack Masası', iconURL: author.displayAvatarURL() })
                .setTitle(`Masadaki Bahis: ${miktar.toLocaleString('tr-TR')} Kredi`)
                .setDescription(
                    `🏛️ **KURPİYERİN ELİ** [ ${hideDealer ? `${dScore} + ?` : dScore} ]\n` +
                    `${kumarhaneMotoru.elGoster(dHand, hideDealer)}\n\n` +
                    `${EMOJILER.rozet_uyeler || '👤'} **SENİN ELİN** [ ${pScore} ]\n` +
                    `${kumarhaneMotoru.elGoster(pHand, false)}\n\n` +
                    sansBanner +
                    (extraText ? `> ${extraText}\n\n` : '') +
                    `*Sıra sende! Kart çekmek için **[Kart Çek]**, elini korumak için **[Kal]** butonuna bas.*`
                )
                .setFooter({ text: 'Yukiora Tech' });
        };

        const initialEmbed = renderGameEmbed(init.oyuncuEli, init.kurpiyerEli, true);
        const gameMsg = await message.reply({
            embeds: [initialEmbed],
            components: buildButtons(canDouble, canSurrender)
        }).catch(() => null);

        if (!gameMsg) return;

        // 4. Buton Etkileşim Dinleyicisi
        const filter = i => i.user.id === author.id && i.customId.includes(sessionId);
        const collector = gameMsg.createMessageComponentCollector({
            filter,
            componentType: ComponentType.Button,
            time: 60_000
        });

        let oyunBitti = false;

        collector.on('collect', async interaction => {
            if (oyunBitti) return;

            const cid = interaction.customId;

            // KART ÇEK (HIT)
            if (cid.startsWith('bj_hit_')) {
                const res = await kumarhaneMotoru.blackjackKartCek(sessionId);
                if (!res.basarili) {
                    return await interaction.reply({ content: `${EMOJILER.ret || '❌'} ${res.hata}`, ephemeral: true }).catch(() => {});
                }

                if (res.bitti) {
                    oyunBitti = true;
                    collector.stop('finished');

                    const endEmbed = new EmbedBuilder()
                        .setColor(res.sonucKodu === 'charlie' ? '#10b981' : '#ef4444')
                        .setAuthor({ name: '🃏 VIP Blackjack Masası • Sonuç', iconURL: author.displayAvatarURL() })
                        .setTitle(res.sonucMetni)
                        .setDescription(
                            `🏛️ **KURPİYERİN ELİ** [ ${res.kurpiyerPuani} ]\n` +
                            `${kumarhaneMotoru.elGoster(res.kurpiyerEli, false)}\n\n` +
                            `${EMOJILER.rozet_uyeler || '👤'} **SENİN ELİN** [ ${res.oyuncuPuani} ]\n` +
                            `${kumarhaneMotoru.elGoster(res.oyuncuEli, false)}\n\n` +
                            `─────────────────────────────────\n` +
                            `${EMOJILER.ekonomi_para_torbasi || '💰'} **Toplam Bahis:** \`${res.bahis.toLocaleString('tr-TR')} Kredi\`\n` +
                            `${EMOJILER.ekonomi_altin_para || '💳'} **Yeni Cüzdan Bakiyesi:** \`${res.yeniBakiye.toLocaleString('tr-TR')} Kredi\``
                        )
                        .setTimestamp();

                    return await interaction.update({ embeds: [endEmbed], components: [] }).catch(() => {});
                } else {
                    // Devam ediyor (Double down ve surrender hakkı kalkar)
                    const updatedEmbed = renderGameEmbed(res.oyuncuEli, res.kurpiyerEli, true, '🃏 Bir kart çektiniz!');
                    return await interaction.update({
                        embeds: [updatedEmbed],
                        components: buildButtons(false, false)
                    }).catch(() => {});
                }
            }

            // KAL (STAND)
            else if (cid.startsWith('bj_stand_')) {
                oyunBitti = true;
                collector.stop('finished');

                const res = await kumarhaneMotoru.blackjackDur(sessionId);
                if (!res.basarili) {
                    return await interaction.reply({ content: `${EMOJILER.ret || '❌'} ${res.hata}`, ephemeral: true }).catch(() => {});
                }

                let renk = '#10b981';
                if (res.sonucKodu === 'dealer_win') renk = '#ef4444';
                else if (res.sonucKodu === 'push') renk = '#94a3b8';

                const standEmbed = new EmbedBuilder()
                    .setColor(renk)
                    .setAuthor({ name: '🃏 VIP Blackjack Masası • Sonuç', iconURL: author.displayAvatarURL() })
                    .setTitle(res.sonucMetni)
                    .setDescription(
                        `🏛️ **KURPİYERİN ELİ** [ ${res.kurpiyerPuani} ]\n` +
                        `${kumarhaneMotoru.elGoster(res.kurpiyerEli, false)}\n\n` +
                        `${EMOJILER.rozet_uyeler || '👤'} **SENİN ELİN** [ ${res.oyuncuPuani} ]\n` +
                        `${kumarhaneMotoru.elGoster(res.oyuncuEli, false)}\n\n` +
                        `─────────────────────────────────\n` +
                        `${EMOJILER.ekonomi_para_torbasi || '💰'} **Masadaki Bahis:** \`${res.bahis.toLocaleString('tr-TR')} Kredi\`\n` +
                        `${EMOJILER.ekonomi_altin_para || '💳'} **Yeni Cüzdan Bakiyesi:** \`${res.yeniBakiye.toLocaleString('tr-TR')} Kredi\``
                    )
                    .setTimestamp();

                return await interaction.update({ embeds: [standEmbed], components: [] }).catch(() => {});
            }

            // İKİYE KATLA (DOUBLE DOWN)
            else if (cid.startsWith('bj_double_')) {
                oyunBitti = true;
                collector.stop('finished');

                const res = await kumarhaneMotoru.blackjackIkiyeKatla(sessionId);
                if (!res.basarili) {
                    return await interaction.reply({ content: `${EMOJILER.ret || '❌'} ${res.hata}`, ephemeral: true }).catch(() => {});
                }

                let renk = '#10b981';
                if (res.sonucKodu === 'dealer_win' || res.sonucKodu === 'bust') renk = '#ef4444';
                else if (res.sonucKodu === 'push') renk = '#94a3b8';

                const doubleEmbed = new EmbedBuilder()
                    .setColor(renk)
                    .setAuthor({ name: '💰 İkiye Katlandı • VIP Blackjack', iconURL: author.displayAvatarURL() })
                    .setTitle(res.sonucMetni)
                    .setDescription(
                        `🏛️ **KURPİYERİN ELİ** [ ${res.kurpiyerPuani} ]\n` +
                        `${kumarhaneMotoru.elGoster(res.kurpiyerEli, false)}\n\n` +
                        `${EMOJILER.rozet_uyeler || '👤'} **SENİN ELİN (DOUBLE)** [ ${res.oyuncuPuani} ]\n` +
                        `${kumarhaneMotoru.elGoster(res.oyuncuEli, false)}\n\n` +
                        `─────────────────────────────────\n` +
                        `${EMOJILER.ekonomi_para_torbasi || '💰'} **Katlanmış Toplam Bahis:** \`${res.bahis.toLocaleString('tr-TR')} Kredi\`\n` +
                        `${EMOJILER.ekonomi_altin_para || '💳'} **Yeni Cüzdan Bakiyesi:** \`${res.yeniBakiye.toLocaleString('tr-TR')} Kredi\``
                    )
                    .setTimestamp();

                return await interaction.update({ embeds: [doubleEmbed], components: [] }).catch(() => {});
            }

            // TESLİM OL (SURRENDER)
            else if (cid.startsWith('bj_surrender_')) {
                oyunBitti = true;
                collector.stop('finished');

                const res = await kumarhaneMotoru.blackjackTeslimOl(sessionId);
                if (!res.basarili) {
                    return await interaction.reply({ content: `${EMOJILER.ret || '❌'} ${res.hata}`, ephemeral: true }).catch(() => {});
                }

                const surrenderEmbed = new EmbedBuilder()
                    .setColor('#f97316')
                    .setAuthor({ name: '🏳️ Teslim Olundu • VIP Blackjack', iconURL: author.displayAvatarURL() })
                    .setTitle(res.sonucMetni)
                    .setDescription(
                        `🏛️ **KURPİYERİN ELİ**\n` +
                        `${kumarhaneMotoru.elGoster(res.kurpiyerEli, true)}\n\n` +
                        `${EMOJILER.rozet_uyeler || '👤'} **SENİN ELİN** [ ${res.oyuncuPuani} ]\n` +
                        `${kumarhaneMotoru.elGoster(res.oyuncuEli, false)}\n\n` +
                        `─────────────────────────────────\n` +
                        `${EMOJILER.ekonomi_para_torbasi || '💰'} **Başlangıç Bahsi:** \`${res.bahis.toLocaleString('tr-TR')} Kredi\`\n` +
                        `${EMOJILER.ekonomi_altin_para || '💳'} **Yeni Cüzdan Bakiyesi:** \`${res.yeniBakiye.toLocaleString('tr-TR')} Kredi\``
                    )
                    .setTimestamp();

                return await interaction.update({ embeds: [surrenderEmbed], components: [] }).catch(() => {});
            }
        });

        collector.on('end', async (collected, reason) => {
            if (reason === 'time' && !oyunBitti) {
                oyunBitti = true;
                await kumarhaneMotoru.blackjackZamanAsimi(sessionId);

                const timeoutEmbed = new EmbedBuilder()
                    .setColor('#94a3b8')
                    .setAuthor({ name: '⏰ Zaman Aşımı • Blackjack Masası', iconURL: author.displayAvatarURL() })
                    .setDescription(`**${author.username}**, masa 60 saniye boyunca hareketsiz kaldığı için oyun sonlandırıldı.\n\n${EMOJILER.ekonomi_para_torbasi || '💰'} **${miktar.toLocaleString('tr-TR')}** kredilik bahsiniz güvenli şekilde cüzdanınıza iade edildi.`);

                await gameMsg.edit({ embeds: [timeoutEmbed], components: [] }).catch(() => {});
            }
        });
    }
};
