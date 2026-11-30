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
const marketEkipman = require('../../sistemler/marketEkipmanMotoru.js');

const KATEGORI_AYARLARI = {
    'hepsi': {
        isim: 'Tüm Ekipmanlar & Teçhizatlar',
        renk: '#6366f1',
        emoji: EMOJILER.market,
        aciklama: 'Madencilik kazmaları, derin deniz oltaları, profesyonel soygun teçhizatları ve sırt çantası yükseltmeleri.'
    },
    'maden': {
        isim: 'Madencilik Kazmaları (Maden Şansı & Çoklu Cevher)',
        renk: '#f59e0b',
        emoji: EMOJILER.kazma,
        aciklama: 'Daha yüksek katman maden çıkarma şansı, katlanan kazı geliri ve tek vuruşta 2x-5x çoklu cevher çıkarma avantajı sağlar.'
    },
    'balik': {
        isim: 'Balıkçılık Oltaları (Nadir Canlı & Zengin Av)',
        renk: '#3b82f6',
        emoji: EMOJILER.olta,
        aciklama: 'Kozmik ve efsanevi deniz yaratıklarını yakalama şansını 40 kata kadar artırır, tek atışta birden fazla balık çekmeyi sağlar.'
    },
    'soygun': {
        isim: 'Büyük Soygun & Heist Teçhizatları',
        renk: '#ef4444',
        emoji: EMOJILER.alarm,
        aciklama: 'Büyük soygunlarda başarı ihtimalini %75\'e kadar artırır, ganimeti 8 kata katlar ve polisin keseceği kefalet cezasını sıfırlar.'
    },
    'canta': {
        isim: 'Çanta & Depo Kapasite Yükseltmeleri',
        renk: '#8b5cf6',
        emoji: EMOJILER.canta,
        aciklama: 'Envanterinizdeki maksimum eşya saklama limitini kalıcı olarak artırır. Maden ve balıklarınızı rahatça depolayın.'
    },
    'tarim': {
        isim: '🌾 Çiftçilik, Tohumlar & Tarım Ekipmanları',
        renk: '#10b981',
        emoji: '🌾',
        aciklama: 'Karanlık ve fantastik tohumlar (Ruh Üzümü, Kanlı Elma vb.), tarla tapuları ve otomatik fıskiye sistemleri.'
    }
};

/**
 * Kullanıcının güncel ekonomi ve donanım durumunu çeker
 */
async function kullaniciDurumuGetir(guildId, userId) {
    const [ekonomiRows] = await db.pool.execute(
        `SELECT bakiye, envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?`,
        [guildId, userId]
    ).catch(() => [[]]);

    const bakiye = BigInt(ekonomiRows[0]?.bakiye || 0);
    const envanterLimiti = Number(ekonomiRows[0]?.envanter_limiti || 15);

    const [envRows] = await db.pool.execute(
        `SELECT SUM(miktar) as toplam FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?`,
        [guildId, userId]
    ).catch(() => [[{ toplam: 0 }]]);
    const toplamEsya = Number(envRows[0]?.toplam || 0);

    const aletler = await marketEkipman.kullaniciAletleriGetir(guildId, userId);

    return {
        bakiye,
        envanterLimiti,
        toplamEsya,
        aletler
    };
}

/**
 * Market Paneli Görsel Embedini Üretir
 */
async function marketPaneliEmbediOlustur(guild, user, kategori = 'hepsi') {
    const durum = await kullaniciDurumuGetir(guild.id, user.id);
    const ayar = KATEGORI_AYARLARI[kategori] || KATEGORI_AYARLARI['hepsi'];
    const esyalar = marketEkipman.kategoriEsyalari(kategori);

    const kazmaMetni = durum.aletler.kazma
        ? `**${durum.aletler.kazma.isim}** \`[${durum.aletler.kazma.kullanim}/${durum.aletler.kazma.maxKullanim} Dayanıklılık]\``
        : '*Aktif kazma yok (Sıradan Taş Kazma)*';

    const oltaMetni = durum.aletler.olta
        ? `**${durum.aletler.olta.isim}** \`[${durum.aletler.olta.kullanim}/${durum.aletler.olta.maxKullanim} Dayanıklılık]\``
        : '*Aktif olta yok (Sıradan Misina)*';

    const soygunMetni = durum.aletler.soygun_araci
        ? `**${durum.aletler.soygun_araci.isim}** \`[${durum.aletler.soygun_araci.kullanim}/${durum.aletler.soygun_araci.maxKullanim} Dayanıklılık]\``
        : '*Aktif teçhizat yok (Doğaçlama)*';

    const embed = new EmbedBuilder()
        .setColor(ayar.renk)
        .setAuthor({
            name: `${guild.name} • Şehir & Ekipman Pazarı`,
            iconURL: guild.iconURL?.() || undefined
        })
        .setTitle(`${ayar.emoji} ${ayar.isim}`)
        .setDescription([
            ayar.aciklama,
            '',
            `### ${EMOJILER.rozet_uyeler || '👤'} **${user.displayName || user.username}** — Donanım & Bakiye Özeti`,
            `> ${EMOJILER.usdt} **Cüzdan Bakiyesi:** \`${durum.bakiye.toLocaleString('tr-TR')} USDT\``,
            `> ${EMOJILER.canta} **Çanta Kapasitesi:** \`${durum.toplamEsya} / ${durum.envanterLimiti} Yuva\``,
            `> ${EMOJILER.kazma} **Kazma:** ${kazmaMetni}`,
            `> ${EMOJILER.olta} **Olta:** ${oltaMetni}`,
            `> ${EMOJILER.alarm} **Soygun:** ${soygunMetni}`,
            '',
            `*Hızlı satın almak için aşağıdaki menüyü kullanabilir veya \`.market al <eşya>\` yazabilirsiniz.*`,
            '──────────────────────────────────────────'
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech • Market & Ekipman Motoru' })
        .setTimestamp();

    if (esyalar.length === 0) {
        embed.addFields({
            name: 'Katalog Boş',
            value: 'Bu kategoride listelenen eşya bulunamadı.',
            inline: false
        });
    } else {
        // En fazla 15 eşyayı embed field olarak şıkça ekle
        const listelenecekler = esyalar.slice(0, 15);
        for (const item of listelenecekler) {
            let detay = `> **Fiyat:** ${EMOJILER.usdt} \`${Number(item.fiyat).toLocaleString('tr-TR')} USDT\``;
            if (item.kullanim) detay += ` • **Dayanıklılık:** \`${item.kullanim} Kullanım\``;
            if (item.kapasiteArtisi) detay += ` • **Kapasite:** \`+${item.kapasiteArtisi} Yuva\``;
            detay += `\n> ${item.aciklama}`;
            detay += `\n> *Satın Al: \`.market al ${item.id}\`*`;

            embed.addFields({
                name: `${item.emoji} ${item.isim}`,
                value: detay,
                inline: false
            });
        }
    }

    return embed;
}

/**
 * Market Buton ve Seçim Menüsü Bileşenlerini Üretir
 */
function marketBilesenleriOlustur(seciliKategori = 'hepsi') {
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('market_kat_hepsi')
            .setLabel('Tümü')
            .setEmoji(btnEmoji(EMOJILER.market))
            .setStyle(seciliKategori === 'hepsi' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('market_kat_maden')
            .setLabel('Kazmalar')
            .setEmoji(btnEmoji(EMOJILER.kazma))
            .setStyle(seciliKategori === 'maden' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('market_kat_balik')
            .setLabel('Oltalar')
            .setEmoji(btnEmoji(EMOJILER.olta))
            .setStyle(seciliKategori === 'balik' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('market_kat_soygun')
            .setLabel('Soygun')
            .setEmoji(btnEmoji(EMOJILER.alarm))
            .setStyle(seciliKategori === 'soygun' ? ButtonStyle.Success : ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('market_kat_canta')
            .setLabel('Çantalar')
            .setEmoji(btnEmoji(EMOJILER.canta))
            .setStyle(seciliKategori === 'canta' ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('market_kat_tarim')
            .setLabel('Tarım & Tohumlar')
            .setEmoji(btnEmoji('🌾'))
            .setStyle(seciliKategori === 'tarim' ? ButtonStyle.Success : ButtonStyle.Secondary)
    );

    const esyalar = marketEkipman.kategoriEsyalari(seciliKategori);
    const options = esyalar.slice(0, 25).map(esya => {
        let desc = `${Number(esya.fiyat).toLocaleString('tr-TR')} USDT`;
        if (esya.kullanim) desc += ` • ${esya.kullanim} Hak`;
        if (esya.kapasiteArtisi) desc += ` • +${esya.kapasiteArtisi} Yuva`;
        if (desc.length > 50) desc = desc.substring(0, 47) + '...';

        return {
            label: esya.isim.substring(0, 50),
            description: desc,
            value: `market_al_${esya.id}`,
            emoji: btnEmoji(esya.emoji)
        };
    });

    const rows = [row1, row2];

    if (options.length > 0) {
        const rowSelect = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('market_esya_secimi')
                .setPlaceholder('Satın almak istediğiniz eşyayı seçin...')
                .addOptions(options)
        );
        rows.push(rowSelect);
    }

    return rows;
}

/**
 * Satın alma sonucu için şık makbuz embedi
 */
function satinAlmaMakbuzuEmbedi(sonuc, user) {
    if (!sonuc.basarili) {
        return new EmbedBuilder()
            .setColor('#ef4444')
            .setTitle(`${EMOJILER.ret} Satın Alma Başarısız!`)
            .setDescription(sonuc.mesaj)
            .setFooter({ text: 'Yukiora Tech • Market İşlemleri' })
            .setTimestamp();
    }

    const esya = sonuc.esya;
    const embed = new EmbedBuilder()
        .setColor('#10b981')
        .setTitle(`${EMOJILER.onay} Satın Alma Başarılı!`)
        .setDescription([
            `Tebrikler **${user.displayName || user.username}**, siparişiniz teslim edildi!`,
            '',
            `### ${esya.emoji} **${esya.isim}**`,
            `> **Ödenen Tutar:** ${EMOJILER.usdt} \`${Number(sonuc.odenenTutar).toLocaleString('tr-TR')} USDT\``,
            `> **Kalan Bakiyeniz:** ${EMOJILER.usdt} \`${sonuc.kalanBakiye.toLocaleString('tr-TR')} USDT\``,
            ''
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech • Market İşlemleri' })
        .setTimestamp();

    if (esya.kategori === 'canta') {
        embed.addFields({
            name: `${EMOJILER.canta} Genişletilmiş Çanta Deposu`,
            value: `> **Yeni Kapasite:** \`${sonuc.yeniKapasite} Yuva\`\n> Artık daha fazla maden ve balık toplayabilirsiniz!`
        });
    } else {
        embed.addFields(
            {
                name: `${EMOJILER.kalkan || EMOJILER.ayar_cark} Ekipman Özellikleri`,
                value: `> **Dayanıklılık:** \`${esya.kullanim} / ${esya.kullanim} Kullanım\`\n> **Avantaj:** ${esya.aciklama}`
            },
            {
                name: `${EMOJILER.ampul} Nasıl Kullanılır?`,
                value: esya.kategori === 'maden'
                    ? '> \`.maden\` yazarak kazıya başlayın; kazmanız otomatik kullanılır ve yüksek katman cevher şansını katlar!'
                    : esya.kategori === 'balik'
                        ? '> \`.balik\` yazarak oltayı savurun; oltanız otomatik kullanılır ve efsanevi canlı şansını katlar!'
                        : '> \`.soygun\` yazarak operasyonu başlatın; teçhizatınız yakalanma riskinizi sıfırlar ve ganimeti katlar!'
            }
        );
    }

    return embed;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('market')
        .setDescription('Maden kazmaları, balık oltaları, soygun teçhizatları ve çanta yükseltmeleri pazarı.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('kategori')
                .setDescription('Görüntülenecek pazar kategorisi')
                .setRequired(false)
                .addChoices(
                    { name: 'Tümü', value: 'hepsi' },
                    { name: 'Madencilik Kazmaları', value: 'maden' },
                    { name: 'Balıkçılık Oltaları', value: 'balik' },
                    { name: 'Soygun & Operasyon Teçhizatı', value: 'soygun' },
                    { name: 'Çanta & Depo Genişletmeleri', value: 'canta' }
                )
        )
        .addStringOption(opt =>
            opt.setName('al')
                .setDescription('Doğrudan satın almak istediğiniz eşyanın adı veya ID\'si')
                .setRequired(false)
        ),

    async execute(interaction) {
        const guild = interaction.guild;
        const user = interaction.user || interaction.author;
        const args = interaction.args || [];

        // 1. Argüman Kontrolü (Prefix komutları için: .market al <esya>, .satinal <esya>, vb.)
        let islem = 'goruntule';
        let hedefEsyaStr = null;
        let seciliKategori = 'hepsi';

        const ilkArg = args[0]?.toLowerCase();
        if (ilkArg === 'al' || ilkArg === 'satinal' || ilkArg === 'satınal' || ilkArg === 'buy') {
            islem = 'satinal';
            hedefEsyaStr = args.slice(1).join(' ');
        } else if (['maden', 'kazma', 'kazmalar'].includes(ilkArg)) {
            seciliKategori = 'maden';
        } else if (['balik', 'balık', 'olta', 'oltalar'].includes(ilkArg)) {
            seciliKategori = 'balik';
        } else if (['soygun', 'techizat', 'teçhizat', 'arac', 'araç'].includes(ilkArg)) {
            seciliKategori = 'soygun';
        } else if (['canta', 'çanta', 'depo', 'alan'].includes(ilkArg)) {
            seciliKategori = 'canta';
        } else if (['tarim', 'tarım', 'tohum', 'tohumlar', 'ciftlik', 'çiftlik'].includes(ilkArg)) {
            seciliKategori = 'tarim';
        } else if (args.length > 0) {
            // Kullanıcı doğrudan eşya adı yazmış olabilir: .market elmas veya .market kazma_elmas
            const olasiEsya = marketEkipman.esyaBul(args.join(' '));
            if (olasiEsya) {
                islem = 'satinal';
                hedefEsyaStr = olasiEsya.id;
            }
        }

        // Slash komut seçenekleri
        if (interaction.options?.getString) {
            const optKat = interaction.options.getString('kategori');
            const optAl = interaction.options.getString('al');
            if (optKat) seciliKategori = optKat;
            if (optAl) {
                islem = 'satinal';
                hedefEsyaStr = optAl;
            }
        }

        // 2. Doğrudan Satın Alma İsteği
        if (islem === 'satinal') {
            if (!hedefEsyaStr) {
                const hataEmbed = new EmbedBuilder()
                    .setColor('#ef4444')
                    .setTitle(`${EMOJILER.uyari} Eşya Belirtilmedi!`)
                    .setDescription('Lütfen satın almak istediğiniz eşyayı belirtin.\n**Örnek:** `.market al kazma_elmas` veya `.market al safir`')
                    .setFooter({ text: 'Yukiora Tech • Market' });

                return await interaction.reply({ embeds: [hataEmbed] });
            }

            const esya = marketEkipman.esyaBul(hedefEsyaStr);
            if (!esya) {
                const hataEmbed = new EmbedBuilder()
                    .setColor('#ef4444')
                    .setTitle(`${EMOJILER.ret} Eşya Bulunamadı!`)
                    .setDescription(`\`${hedefEsyaStr}\` isimli bir pazar eşyası bulunamadı.\nKatalogu incelemek için \`.market\` yazabilirsiniz.`)
                    .setFooter({ text: 'Yukiora Tech • Market' });

                return await interaction.reply({ embeds: [hataEmbed] });
            }

            const sonuc = await marketEkipman.esyaSatinAl(guild.id, user.id, esya.id, 1);
            const makbuz = satinAlmaMakbuzuEmbedi(sonuc, user);

            return await interaction.reply({ embeds: [makbuz] });
        }

        // 3. Normal Market Kataloğu Paneli
        const embed = await marketPaneliEmbediOlustur(guild, user, seciliKategori);
        const components = marketBilesenleriOlustur(seciliKategori);

        return await interaction.reply({
            embeds: [embed],
            components
        });
    },

    /**
     * Buton ve StringSelectMenu etkileşimlerini işler
     */
    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const guild = interaction.guild;
        const user = interaction.user;

        // Kategori Değiştirme Butonları (market_kat_*)
        if (customId.startsWith('market_kat_')) {
            const kategori = customId.replace('market_kat_', '');
            const embed = await marketPaneliEmbediOlustur(guild, user, kategori);
            const components = marketBilesenleriOlustur(kategori);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [embed],
                components
            });
        }

        // Seçim Menüsünden Satın Alma (market_esya_secimi)
        if (customId === 'market_esya_secimi') {
            const secilenDeger = interaction.values?.[0] || '';
            const esyaId = secilenDeger.replace('market_al_', '');

            const sonuc = await marketEkipman.esyaSatinAl(guild.id, user.id, esyaId, 1);
            const makbuz = satinAlmaMakbuzuEmbedi(sonuc, user);

            // Makbuz ephemeral yanıt olarak veya güncellenerek verilir
            if (sonuc.basarili) {
                // Ana mesajdaki bakiye ve durumu güncelle
                const guncelEmbed = await marketPaneliEmbediOlustur(guild, user, 'hepsi');
                const guncelBilesenler = marketBilesenleriOlustur('hepsi');
                await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    embeds: [guncelEmbed],
                    components: guncelBilesenler
                }).catch(() => {});

                // Kullanıcıya satın alma makbuzunu followUp ile bildir
                return await interaction.followUp({
                    embeds: [makbuz],
                    ephemeral: true
                }).catch(() => {});
            } else {
                return await interaction.followUp({
                    embeds: [makbuz],
                    ephemeral: true
                }).catch(() => {});
            }
        }
    }
};
