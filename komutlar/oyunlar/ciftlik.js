'use strict';

const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder
} = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const ciftlikMotoru = require('../../sistemler/ciftlikMotoru.js');

/**
 * Çiftlik Paneli Embedini Oluşturur
 */
async function ciftlikPaneliEmbediOlustur(guild, user, bildirimMesaji = null) {
    const { ciftlik, parseller, tohumlar } = await ciftlikMotoru.ciftlikBilgisiGetir(guild.id, user.id);
    const simdi = Date.now();

    // Parsel görselleştirme
    const parselSatirlari = [];
    let olgunSayisi = 0;
    let ekiliSayisi = 0;
    let bosSayisi = 0;

    for (const p of parseller) {
        if (p.durum === 'bos') {
            bosSayisi++;
            parselSatirlari.push(`🟫 **[Parsel ${p.parsel_no}]** Boş Verimli Toprak *(Tohum ekilebilir)*`);
        } else {
            const tohum = ciftlikMotoru.FANTASTIK_MAHSULLER[p.tohum_id] || ciftlikMotoru.FANTASTIK_MAHSULLER['tohum_bugday'];
            const mahsulEmoji = tohum?.mahsulEmoji || '🌱';
            const mahsulIsim = tohum?.mahsulIsim || p.tohum_adi || 'Bilinmeyen Bitki';

            if (p.durum === 'olgun' || (p.hasat_zamani && simdi >= p.hasat_zamani)) {
                olgunSayisi++;
                parselSatirlari.push(`${EMOJILER.ozel || '✨'} **[Parsel ${p.parsel_no}]** ${mahsulEmoji} **${mahsulIsim}** ➔ **HASATA HAZIR!** ${EMOJILER.yildiz || '🌟'}`);
            } else {
                ekiliSayisi++;
                const bitisMs = Number(p.hasat_zamani || (simdi + 60000));
                const kalanSaniye = Math.max(0, Math.floor((bitisMs - simdi) / 1000));
                const toplamSaniye = Math.max(1, tohum?.buyumeSuresiSaniye || 120);
                const gecenSaniye = Math.max(0, toplamSaniye - kalanSaniye);
                const yuzde = Math.min(100, Math.round((gecenSaniye / toplamSaniye) * 100));

                const suIkonu = p.sulandi_mi ? '💧 *(Sulandı - %30 Hızlı)*' : '🍂 *(Kuru - Sulanabilir)*';
                parselSatirlari.push(`🌱 **[Parsel ${p.parsel_no}]** ${mahsulEmoji} **${mahsulIsim}** • Büyüyor (\`%${yuzde}\`) ➔ <t:${Math.floor(bitisMs / 1000)}:R> ${suIkonu}`);
            }
        }
    }

    // Çantadaki Tohumlar Metni
    let tohumMetni = '*Çantanda ekilmeye hazır tohum yok. Marketten satın alabilirsin.*';
    if (tohumlar && tohumlar.length > 0) {
        tohumMetni = tohumlar.map(t => {
            const bilgi = ciftlikMotoru.FANTASTIK_MAHSULLER[t.esya_id];
            const emj = bilgi?.mahsulEmoji || '🌱';
            return `${emj} **${t.isim}** (\`${t.miktar}x\`)`;
        }).join(' • ');
    }

    // Fıskiye ve Korkuluk Durumu
    const fiskiyeDurumu = ciftlik.otomatik_fiskiye ? '🟢 Aktif (%30 Otomatik Hızlandırma)' : '🔴 Yok (Marketten Alınabilir)';
    const korkulukDurumu = ciftlik.korkuluk ? '🟢 Aktif (Zararlılara Karşı Koruma)' : '🔴 Yok';

    const embed = new EmbedBuilder()
        .setColor('#10b981')
        .setAuthor({
            name: `${user.displayName || user.username} • Karanlık & Fantastik Çiftliği`,
            iconURL: user.displayAvatarURL?.() || undefined
        })
        .setTitle(`🌾 Mistik Mahsul Tarlası & Çiftlik Yönetimi`)
        .setDescription([
            `Yukiora vadisindeki mistik tarlanızı yönetin, fantastik ekinler büyütün ve servetinize servet katın!`,
            '',
            `### ${EMOJILER.grafik || '📊'} Çiftlik Durumu`,
            `> **Tarla Seviyesi:** Seviye \`${ciftlik.seviye || 1}\` • **XP:** \`${ciftlik.xp || 0} XP\``,
            `> **Toplam Ekim Parseli:** \`${parseller.length}/12 Parsel\` *(Tapu ile genişletilebilir)*`,
            `> **Otomatik Fıskiye:** ${fiskiyeDurumu}`,
            `> **Ruh Korkuluğu:** ${korkulukDurumu}`,
            '',
            `### 🚜 Ekim Parselleri (${olgunSayisi} Hasata Hazır • ${ekiliSayisi} Büyüyor • ${bosSayisi} Boş)`,
            ...parselSatirlari,
            '',
            `### ${EMOJILER.canta || '🎒'} Çantadaki Tohumların`,
            `> ${tohumMetni}`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech • .ciftlik | Tohum Ek, Sula, Hasat Et ve Sat!' })
        .setTimestamp();

    if (bildirimMesaji) {
        embed.addFields({
            name: '🔔 Son İşlem Bildirimi',
            value: bildirimMesaji
        });
    }

    return embed;
}

/**
 * Çiftlik Butonlarını Üretir
 */
function ciftlikBilesenleriOlustur(userId, tohumSecimListesi = null) {
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ciftlik_ek_${userId}`)
            .setLabel('Tohum Ek')
            .setEmoji(btnEmoji('🌱'))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`ciftlik_sula_${userId}`)
            .setLabel('Tarlayı Sula')
            .setEmoji(btnEmoji('💧'))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`ciftlik_hasat_${userId}`)
            .setLabel('Hasat Et')
            .setEmoji(btnEmoji('🌾'))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`ciftlik_sat_${userId}`)
            .setLabel('Mahsulleri Sat')
            .setEmoji(btnEmoji('💰'))
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ciftlik_market_${userId}`)
            .setLabel('Tohum Pazarı')
            .setEmoji(btnEmoji('🛒'))
            .setStyle(ButtonStyle.Secondary)
    );

    const rows = [row1];

    if (tohumSecimListesi && tohumSecimListesi.length > 0) {
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`ciftlik_tohum_sec_${userId}`)
            .setPlaceholder('Boş parsele ekmek istediğiniz tohumu seçin...')
            .addOptions(tohumSecimListesi.slice(0, 25).map(t => {
                const bilgi = ciftlikMotoru.FANTASTIK_MAHSULLER[t.esya_id];
                const dk = bilgi ? Math.round(bilgi.buyumeSuresiSaniye / 60) : 5;
                return {
                    label: `${t.isim} (${t.miktar} Adet)`,
                    description: `${dk} Dk Süre • Gelir: ${bilgi?.minFiyat || 500}-${bilgi?.maxFiyat || 1500} USDT`,
                    value: t.esya_id,
                    emoji: btnEmoji(bilgi?.mahsulEmoji || '🌱')
                };
            }));

        rows.push(new ActionRowBuilder().addComponents(selectMenu));
    }

    return rows;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ciftlik')
        .setDescription('Karanlık ve fantastik çiftliğini yönet: Ruh Üzümleri, Kanlı Elmalar ek, sula ve hasat et!')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const user = interaction.user;

        const embed = await ciftlikPaneliEmbediOlustur(guild, user);
        const components = ciftlikBilesenleriOlustur(user.id);

        return await yanitSozlesmesi.yanitiDuzenle(interaction, {
            embeds: [embed],
            components
        });
    },

    /**
     * Buton ve SelectMenu Etkileşimlerini Yönetir
     */
    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const guild = interaction.guild;
        const user = interaction.user;

        // Kullanıcı yetki doğrulaması (Sadece çiftlik sahibi tıklayabilir)
        const parcalar = customId.split('_');
        const sahipId = parcalar[parcalar.length - 1];
        if (sahipId && sahipId.length > 10 && sahipId !== user.id) {
            return await interaction.reply({
                content: `${EMOJILER.uyari} Bu çiftlik paneli size ait değil! Kendi tarlanızı açmak için \`.ciftlik\` yazabilirsiniz.`,
                ephemeral: true
            }).catch(() => {});
        }

        // 1. Tohum Ek Butonu (Seçim menüsünü açar)
        if (customId.startsWith('ciftlik_ek_')) {
            const { tohumlar, parseller } = await ciftlikMotoru.ciftlikBilgisiGetir(guild.id, user.id);
            const bosParselVar = parseller.some(p => p.durum === 'bos');

            if (!bosParselVar) {
                return await interaction.reply({
                    content: `${EMOJILER.uyari} Tarlanızda hiç boş parsel bulunmuyor! Yeni tohum ekmek için önce olgunlaşan ürünlerinizi **Hasat Et**melisiniz.`,
                    ephemeral: true
                }).catch(() => {});
            }

            if (!tohumlar || tohumlar.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.uyari} Çantanızda hiç tohum kalmamış! Tohum satın almak için **\`.market tarim\`** yazabilir veya aşağıdaki **Tohum Pazarı** butonunu kullanabilirsiniz.`,
                    ephemeral: true
                }).catch(() => {});
            }

            const embed = await ciftlikPaneliEmbediOlustur(guild, user, '🌱 *Lütfen aşağıdan ekmek istediğiniz tohumu seçin:*');
            const components = ciftlikBilesenleriOlustur(user.id, tohumlar);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [embed],
                components
            });
        }

        // 2. Tohum Seçim Menüsü
        if (customId.startsWith('ciftlik_tohum_sec_')) {
            const secilenTohumId = interaction.values?.[0];
            const sonuc = await ciftlikMotoru.tohumEk(guild.id, user.id, secilenTohumId);

            const embed = await ciftlikPaneliEmbediOlustur(guild, user, sonuc.mesaj);
            const components = ciftlikBilesenleriOlustur(user.id);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [embed],
                components
            });
        }

        // 3. Tarlayı Sula Butonu
        if (customId.startsWith('ciftlik_sula_')) {
            const sonuc = await ciftlikMotoru.tarlayiSula(guild.id, user.id);
            const embed = await ciftlikPaneliEmbediOlustur(guild, user, sonuc.mesaj);
            const components = ciftlikBilesenleriOlustur(user.id);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [embed],
                components
            });
        }

        // 4. Hasat Et Butonu
        if (customId.startsWith('ciftlik_hasat_')) {
            const sonuc = await ciftlikMotoru.hasatEt(guild.id, user.id);
            let bildirim = sonuc.mesaj;

            if (sonuc.basarili && sonuc.toplananlar?.length > 0) {
                const toplananOzeti = sonuc.toplananlar.map(t => `${t.emoji} **${t.adet}x ${t.isim}**`).join(' • ');
                bildirim += `\n> **Toplanan Mahsuller:** ${toplananOzeti}\n> **Kazanılan Çiftlik XP:** \`+${sonuc.toplamXp} XP\``;
            }

            const embed = await ciftlikPaneliEmbediOlustur(guild, user, bildirim);
            const components = ciftlikBilesenleriOlustur(user.id);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [embed],
                components
            });
        }

        // 5. Mahsulleri Sat Butonu
        if (customId.startsWith('ciftlik_sat_')) {
            const sonuc = await ciftlikMotoru.mahsulleriSat(guild.id, user.id);
            let bildirim = sonuc.mesaj;

            if (sonuc.basarili) {
                bildirim = `${EMOJILER.ekonomi_para_torbasi || '💰'} **Satış Tamamlandı!** Toplam **${sonuc.toplamAdet} adet** mahsul satıldı ve cüzdanına **\`+${sonuc.toplamKazanc.toLocaleString('tr-TR')} USDT\`** eklendi!`;
            }

            const embed = await ciftlikPaneliEmbediOlustur(guild, user, bildirim);
            const components = ciftlikBilesenleriOlustur(user.id);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [embed],
                components
            });
        }

        // 6. Tohum Pazarı Butonu
        if (customId.startsWith('ciftlik_market_')) {
            const marketKomutu = require('./market.js');
            const marketEmbed = await marketKomutu.marketPaneliEmbediOlustur ? 
                await marketKomutu.marketPaneliEmbediOlustur(guild, user, 'tarim') : null;

            if (marketEmbed) {
                const marketBilesenler = marketKomutu.marketBilesenleriOlustur('tarim');
                return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    embeds: [marketEmbed],
                    components: marketBilesenler
                });
            } else {
                return await interaction.reply({
                    content: `🛒 Tohum satın almak için lütfen **\`.market tarim\`** komutunu kullanın!`,
                    ephemeral: true
                }).catch(() => {});
            }
        }
    }
};
