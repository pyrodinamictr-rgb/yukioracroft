/**
 * ==============================================================================
 * YUKIORA DISCORD - REAL CASINO MONTE CARLO AVRUPA RULETİ
 * ==============================================================================
 * Kullanım:
 *  .rulet [miktar] [seçim]
 *  Örn: .rulet 500 kirmizi (2x - 18 Kırmızı Sayı)
 *  Örn: .rulet 500 siyah (2x - 18 Siyah Sayı)
 *  Örn: .rulet 250 tek (2x - 1, 3, 5... 35)
 *  Örn: .rulet 250 cift (2x - 2, 4, 6... 36)
 *  Örn: .rulet 1000 1-18 (2x - Düşük Sayılar)
 *  Örn: .rulet 1000 19-36 (2x - Yüksek Sayılar)
 *  Örn: .rulet 500 1-12 (3x - 1. Düzine)
 *  Örn: .rulet 500 sutun1 (3x - 1. Sütun)
 *  Örn: .rulet 200 17-18 (18x - Split İkili)
 *  Örn: .rulet 100 0 (14x - Yeşil Sıfır)
 *  Örn: .rulet 100 7 (36x - Tek Sayı Jackpot!)
 * ==============================================================================
 */

'use strict';

const { EmbedBuilder } = require('discord.js');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru.js');
const EMOJILER = require('../sistemler/emojiler');

module.exports = {
    name: 'rulet',
    aliases: ['roulette', 'rlt'],
    description: 'Avrupa Ruleti: Kırmızı/Siyah, Tek/Çift, Düzineler, Sütunlar ve Tek Sayı (2x - 36x).',
    async execute(message, rawArgs) {
        // message hem normal message hem de MesajKomutBaglami olabilir
        const author = message.author || message.user;
        const guild = message.guild;
        const args = rawArgs || message.args || [];

        // 1. Argüman Kontrolü & Detaylı Yardım Rehberi
        if (!args[0] || !args[1]) {
            const gecmis = kumarhaneMotoru.ruletGecmisiGetir(guild.id);
            const helpEmbed = new EmbedBuilder()
                .setColor('#fbbf24')
                .setAuthor({ name: '🎰 Yukiora Grand Casino • Avrupa Rulet Masası', iconURL: author.displayAvatarURL() })
                .setTitle(`${EMOJILER.rulet || '🎡'} Rulet Nasıl Oynanır? (Bahis Tipleri & Oranlar)`)
                .setDescription(
                    `Kullanım: \`.rulet [miktar/all] [seçim]\`\n\n` +
                    `${EMOJILER.kurallar || '📜'} **Masadaki Son Sayılar:**\n> ${gecmis}\n\n` +
                    `**1:1 Eşit Şans Bahisleri (2x Çarpan):**\n` +
                    `${EMOJILER.chip_kirmizi || '🔴'} \`kirmizi\` / \`red\` ➔ 18 Kırmızı Sayı\n` +
                    `${EMOJILER.chip_siyah || '⚫'} \`siyah\` / \`black\` ➔ 18 Siyah Sayı\n` +
                    `${EMOJILER.zar || '🎲'} \`tek\` / \`odd\` ➔ Tek Sayılar (1, 3, 5... 35)\n` +
                    `🎯 \`cift\` / \`even\` ➔ Çift Sayılar (2, 4, 6... 36)\n` +
                    `📉 \`1-18\` / \`dusuk\` ➔ Düşük Bölge (1 ile 18 arası)\n` +
                    `${EMOJILER.grafik || '📈'} \`19-36\` / \`yuksek\` ➔ Yüksek Bölge (19 ile 36 arası)\n\n` +
                    `**2:1 Düzine & Sütun Bahisleri (3x Çarpan):**\n` +
                    `📦 \`1-12\` / \`13-24\` / \`25-36\` ➔ 1., 2. ve 3. Düzineler\n` +
                    `🏛️ \`sutun1\` / \`sutun2\` / \`sutun3\` ➔ 12'şerli Dikey Sütunlar\n\n` +
                    `**Yüksek Kazançlı İç Bahisler:**\n` +
                    `⚔️ \`17-18\` (Split) ➔ **18x Çarpan** (İki Komşu Sayı)\n` +
                    `${EMOJILER.chip_yesil || '🟢'} \`0\` / \`yesil\` ➔ **14x Çarpan** (Yeşil Sıfır Cep)\n` +
                    `${EMOJILER.tac || '👑'} \`[0-36]\` (Straight-Up) ➔ **36x BÜYÜK JACKPOT!**\n\n` +
                    `*Örnek:* \`.rulet 500 kirmizi\` • \`.rulet 250 1-12\` • \`.rulet 100 17\` • \`.rulet all siyah\``
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return await message.reply({ embeds: [helpEmbed] }).catch(() => {});
        }

        let miktarStr = args[0].toLowerCase().trim();
        const secimStr = args.slice(1).join(' ').toLowerCase().trim();

        // "all", "hepsi", "max" desteği
        let miktar = 0;
        if (/^(all|hepsi|tamami|tamamı|max|full)$/i.test(miktarStr)) {
            miktar = await kumarhaneMotoru.bakiyeGetir(guild.id, author.id);
        } else {
            miktar = parseInt(miktarStr, 10);
        }

        if (isNaN(miktar) || miktar < 10) {
            return await message.reply('❌ Minimum rulet bahsi **10 kredi**dir!').catch(() => {});
        }

        // 2. Bahsi Oyna (Atomik Bakiye Düşümü ve Çark Çevrimi)
        const sonuc = await kumarhaneMotoru.oynaRulet(guild.id, author.id, miktar, secimStr);
        if (!sonuc.basarili) {
            return await message.reply(`${EMOJILER.ret || '❌'} ${sonuc.hata}`).catch(() => {});
        }

        // 3. Gerçekçi Kumarhane Animasyon Aşamaları
        // Aşama 1: Bahisler Masada (Krupiye Çağrısı)
        const stage1Embed = new EmbedBuilder()
            .setColor('#f59e0b')
            .setAuthor({ name: '🎰 Yukiora Grand Casino • Canlı Rulet Masası', iconURL: author.displayAvatarURL() })
            .setTitle('🛎️ Krupiye: "Faites vos jeux! Bahisler masada..."')
            .setDescription(
                `${EMOJILER.rozet_uyeler || '👤'} **Oyuncu:** <@${author.id}>\n` +
                `${EMOJILER.ekonomi_para_torbasi || '💰'} **Masadaki Bahis:** \`${miktar.toLocaleString('tr-TR')} Kredi\` ➔ **${sonuc.bahisAdi.toUpperCase()}**\n\n` +
                `🎡 **Çark:** \`[  35⚫ | 03🔴 | 26⚫ | 00🟢 | 32🔴  ]\`\n` +
                `⚪ *Fildişi top rulet çarkına fırlatıldı, hızla dönüyor...*`
            )
            .setFooter({ text: 'Yukiora Tech' });

        const spinMsg = await message.reply({ embeds: [stage1Embed] }).catch(() => null);
        if (!spinMsg) return;

        // Aşama 2: Top Yavaşlıyor ve Cepler Arasında Sekiyor (800ms sonra)
        setTimeout(async () => {
            const stage2Embed = new EmbedBuilder()
                .setColor('#f59e0b')
                .setAuthor({ name: '🎰 Yukiora Grand Casino • Canlı Rulet Masası', iconURL: author.displayAvatarURL() })
                .setTitle('🔔 Krupiye: "Rien ne va plus! Bahisler kapandı!"')
                .setDescription(
                    `${EMOJILER.rozet_uyeler || '👤'} **Oyuncu:** <@${author.id}>\n` +
                    `${EMOJILER.ekonomi_para_torbasi || '💰'} **Masadaki Bahis:** \`${miktar.toLocaleString('tr-TR')} Kredi\` ➔ **${sonuc.bahisAdi.toUpperCase()}**\n\n` +
                    `🎡 **Çark:** \`[  07🔴 | 29⚫ | 18🔴 | 22⚫ | 09🔴  ]\`\n` +
                    `⚪ *Top çarkın pirinç bölmelerinde sekiyor... Karar anı!*`
                )
                .setFooter({ text: 'Yukiora Tech' });

            await spinMsg.edit({ embeds: [stage2Embed] }).catch(() => {});

            // Aşama 3: Top Durdu - Büyük Sonuç & Kazanç Tablosu (800ms sonra)
            setTimeout(async () => {
                const cikanSayiStr = sonuc.cikanSayi.toString().padStart(2, '0');
                const ozellikler = [];

                if (sonuc.cikanSayi === 0) {
                    ozellikler.push('Yeşil Sıfır (House Edge)');
                } else {
                    ozellikler.push(sonuc.cikanRenk === 'kirmizi' ? '🔴 Kırmızı' : '⚫ Siyah');
                    ozellikler.push(sonuc.ciftMi ? 'Çift (Even)' : 'Tek (Odd)');
                    ozellikler.push(sonuc.dusukMu ? 'Düşük (1-18)' : 'Yüksek (19-36)');
                    if (sonuc.duzineNo > 0) ozellikler.push(`${sonuc.duzineNo}. Düzine`);
                    if (sonuc.sutunNo > 0) ozellikler.push(`${sonuc.sutunNo}. Sütun`);
                }

                const finalEmbed = new EmbedBuilder().setTimestamp();

                const sansMetni = (sonuc.sansBilgisi?.aktif && Number(sonuc.sansBilgisi.carpan) > 1.0)
                    ? `\n> ${EMOJILER.sans || '🍀'} **${sonuc.sansBilgisi.carpan}x Şans Takviyesi Aktif!**${sonuc.sansEtkisi ? ' *(İlahi şans çarkı lehinize çevirdi!)*' : ''}\n`
                    : '';

                if (sonuc.kazandi) {
                    finalEmbed
                        .setColor('#10b981')
                        .setAuthor({ name: '🏆 KAZANDINIZ! • Rulet Masası', iconURL: author.displayAvatarURL() })
                        .setTitle(`🎯 Top Durdu: ${sonuc.renkEmoji} [ ${cikanSayiStr} ] - KAZANDINIZ!`)
                        .setDescription(
                            `${EMOJILER.ozel || '✨'} **Çark Görünümü:**\n${sonuc.carkGorseli}\n\n` +
                            `${EMOJILER.pin || '📌'} **Düşen Sayı Detayları:**\n> **${ozellikler.join('  •  ')}**\n\n` +
                            sansMetni +
                            `─────────────────────────────────\n` +
                            `🎯 **Oynanan Bahis:** \`${sonuc.bahisAdi}\`\n` +
                            `${EMOJILER.simsek || '⚡'} **Kazanç Çarpanı:** \`${sonuc.carpan}x\`\n` +
                            `${EMOJILER.ekonomi_para_torbasi || '💰'} **Kazanılan Net Tutar:** \`+${sonuc.kazanc.toLocaleString('tr-TR')} Kredi\` ${EMOJILER.konfeti || '🎉'}\n` +
                            `${EMOJILER.ekonomi_altin_para || '💳'} **Yeni Cüzdan Bakiyesi:** \`${sonuc.yeniBakiye.toLocaleString('tr-TR')} Kredi\`\n` +
                            `─────────────────────────────────\n\n` +
                            `${EMOJILER.kurallar || '📜'} **Masadaki Son 10 Sayı:**\n> ${sonuc.gecmisSeridi}`
                        )
                        .setFooter({ text: 'Yukiora Tech' });
                } else {
                    finalEmbed
                        .setColor('#ef4444')
                        .setAuthor({ name: '💀 KASA KAZANDI • Rulet Masası', iconURL: author.displayAvatarURL() })
                        .setTitle(`🎯 Top Durdu: ${sonuc.renkEmoji} [ ${cikanSayiStr} ] - Kaybettiniz`)
                        .setDescription(
                            `${EMOJILER.ozel || '✨'} **Çark Görünümü:**\n${sonuc.carkGorseli}\n\n` +
                            `${EMOJILER.pin || '📌'} **Düşen Sayı Detayları:**\n> **${ozellikler.join('  •  ')}**\n\n` +
                            sansMetni +
                            `─────────────────────────────────\n` +
                            `🎯 **Oynanan Bahis:** \`${sonuc.bahisAdi}\`\n` +
                            `💸 **Kaybedilen Tutar:** \`-${sonuc.bahisMiktari.toLocaleString('tr-TR')} Kredi\`\n` +
                            `${EMOJILER.ekonomi_altin_para || '💳'} **Kalan Cüzdan Bakiyesi:** \`${sonuc.yeniBakiye.toLocaleString('tr-TR')} Kredi\`\n` +
                            `─────────────────────────────────\n\n` +
                            `${EMOJILER.kurallar || '📜'} **Masadaki Son 10 Sayı:**\n> ${sonuc.gecmisSeridi}`
                        )
                        .setFooter({ text: 'Yukiora Tech' });
                }

                await spinMsg.edit({ embeds: [finalEmbed] }).catch(() => {});
            }, 800);
        }, 800);
    }
};
