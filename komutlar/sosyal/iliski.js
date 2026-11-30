'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const {
    BEKLEME_SURESI_MS,
    SARILMA_GIFLERI,
    OPME_GIFLERI,
    SEVME_GIFLERI,
    TOKAT_GIFLERI,
    KAHVE_GIFLERI,
    DANS_GIFLERI,
    FLORT_GIFLERI,
    UYU_GIFLERI,
    HEDIYE_KATALOGU,
    kalpBari,
    iliskiDashboardEmbedi,
    iliskiDashboardButonlari,
    hediyeSatinAlVeGonder
} = require('../../sistemler/paneller/iliskiPaneli.js');

function rastgeleSec(dizi) {
    return dizi[Math.floor(Math.random() * dizi.length)];
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('iliski')
        .setDescription('Evlilik durumunu görüntüler, ortak kasayı yönetir veya hediye gönderirsiniz.')
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('durum')
                .setDescription('İlişki ve aşk kartını görüntüler.')
                .addUserOption(opt => opt.setName('kisi').setDescription('İlişkisini görmek istediğiniz üye')))
        .addSubcommand(sub =>
            sub.setName('yatir')
                .setDescription('Ortak aile kasasına para yatırır.')
                .addStringOption(opt => opt.setName('miktar').setDescription('Yatırılacak tutar veya "all"').setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('cek')
                .setDescription('Ortak aile kasasından para çeker.')
                .addStringOption(opt => opt.setName('miktar').setDescription('Çekilecek tutar veya "all"').setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('hediye')
                .setDescription('Eşinize romantik bir hediye gönderirsiniz.')
                .addStringOption(opt => opt.setName('secim').setDescription('Hediye türü (boş bırakılırsa hediye menüsü açılır)')))
        .addSubcommand(sub =>
            sub.setName('saril')
                .setDescription('Eşinize sevgiyle sarılır ve sevgi puanınızı artırırsınız (30 dk cooldown).'))
        .addSubcommand(sub =>
            sub.setName('op')
                .setDescription('Eşinize tatlı bir öpücük verirsiniz (30 dk cooldown).'))
        .addSubcommand(sub =>
            sub.setName('sev')
                .setDescription('Eşinizin başını şefkatle okşar/seversiniz (30 dk cooldown).'))
        .addSubcommand(sub =>
            sub.setName('kahve')
                .setDescription('Eşinize sıcacık bir kahve ısmarlarsınız (30 dk cooldown).'))
        .addSubcommand(sub =>
            sub.setName('dans')
                .setDescription('Eşinizle romantik bir dansa kalkarsınız (30 dk cooldown).'))
        .addSubcommand(sub =>
            sub.setName('flort')
                .setDescription('Eşinize tatlı bir iltifat / flört edersiniz (30 dk cooldown).'))
        .addSubcommand(sub =>
            sub.setName('uyu')
                .setDescription('Eşinizle sarılıp huzurla uyursunuz (30 dk cooldown).'))
        .addSubcommand(sub =>
            sub.setName('tokat')
                .setDescription('Eşinize şakacı bir tokat atarsınız (30 dk cooldown).')),

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const user = interaction.user;
        const rawArgs = interaction.options?.args || [];

        // Prefix desteği için alt komut tespiti (.iliski yatir 500, .iliski cek all, .iliski hediye, .iliski saril, .iliski op, .iliski sev)
        let altKomut = 'durum';
        try {
            altKomut = interaction.options?.getSubcommand?.(false) || 'durum';
        } catch {
            altKomut = 'durum';
        }

        const ilkKelime = (rawArgs[0] || '').toLowerCase();
        if (['yatir', 'yatır', 'depozit'].includes(ilkKelime)) {
            altKomut = 'yatir';
        } else if (['cek', 'çek'].includes(ilkKelime)) {
            altKomut = 'cek';
        } else if (['hediye', 'hediyeler', 'gift'].includes(ilkKelime)) {
            altKomut = 'hediye';
        } else if (['saril', 'sarıl', 'hug'].includes(ilkKelime)) {
            altKomut = 'saril';
        } else if (['op', 'öp', 'kiss'].includes(ilkKelime)) {
            altKomut = 'op';
        } else if (['sev', 'pat', 'oksa', 'okşa'].includes(ilkKelime)) {
            altKomut = 'sev';
        } else if (['kahve', 'coffee', 'cay', 'çay'].includes(ilkKelime)) {
            altKomut = 'kahve';
        } else if (['dans', 'dance'].includes(ilkKelime)) {
            altKomut = 'dans';
        } else if (['flort', 'flört', 'iltifat'].includes(ilkKelime)) {
            altKomut = 'flort';
        } else if (['uyu', 'uyku', 'cuddle', 'sarilipuyu'].includes(ilkKelime)) {
            altKomut = 'uyu';
        } else if (['tokat', 'slap', 'vur'].includes(ilkKelime)) {
            altKomut = 'tokat';
        }

        // Kullanıcının evlilik kaydını al
        const [evliRows] = await db.pool.query(
            'SELECT partner_id, yuzuk, evlilik_tarihi, COALESCE(ortak_kasa, 0) AS ortak_kasa, COALESCE(sevgi_puani, 100) AS sevgi_puani, son_sarilma FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?',
            [guildId, user.id]
        );

        // ==================== ALT KOMUT: YATIR ====================
        if (altKomut === 'yatir') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Ortak aile kasası kullanabilmek için evli olmalısınız! Evlenmek için: \`.evlen @kullanıcı\``
                });
            }

            const partnerId = evliRows[0].partner_id;

            // Cüzdan bakiyesini al
            const [bRows] = await db.pool.query(
                'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
                [guildId, user.id]
            );
            const mevcutBakiye = Number(bRows[0]?.bakiye || 0);

            const miktarArg = (interaction.options?.getString?.('miktar') || interaction.options?.getInteger?.('miktar') || rawArgs[1] || '').toString().toLowerCase().trim();
            let miktar = 0;

            if (['all', 'hepsi', 'tamami', 'tamamı', 'tumu', 'tümü', 'max'].includes(miktarArg)) {
                miktar = mevcutBakiye;
            } else {
                miktar = parseInt(miktarArg, 10);
            }

            if (isNaN(miktar) || miktar <= 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Lütfen ortak kasaya yatırmak istediğiniz geçerli bir tutar yazın! Örnek: \`.iliski yatir 250\` veya \`.iliski yatir all\``
                });
            }

            if (mevcutBakiye < miktar) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Cüzdanınızda yeterli bakiye bulunmuyor! (Cüzdanınız: \`${mevcutBakiye.toLocaleString('tr-TR')} USDT\`)`
                });
            }

            const basarili = await db.withTransaction(async conn => {
                const [bCheck] = await conn.execute(
                    'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                    [guildId, user.id]
                );
                const guncelBakiye = Number(bCheck[0]?.bakiye || 0);
                if (guncelBakiye < miktar) return false;

                // Cüzdandan düş
                await conn.execute(
                    'UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?',
                    [miktar, guildId, user.id]
                );

                // Ortak kasayı ve sevgi puanını artır
                await conn.execute(
                    'UPDATE kullanici_evlilik SET ortak_kasa = COALESCE(ortak_kasa, 0) + ?, sevgi_puani = LEAST(500, COALESCE(sevgi_puani, 100) + 2) WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [miktar, guildId, user.id, partnerId]
                );
                return true;
            });

            if (!basarili) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Cüzdanınızda yeterli bakiye bulunmuyor!`
                });
            }

            const yeniKasa = Number(evliRows[0].ortak_kasa) + miktar;
            return await interaction.reply({
                content: `${EMOJILER.onay} Ortak aile kasasına **${miktar.toLocaleString('tr-TR')} USDT** yatırdınız! ${EMOJILER.cuzdan}\n> ${EMOJILER.cuzdan} **Yeni Ortak Kasa:** \`${yeniKasa.toLocaleString('tr-TR')} USDT\`\n> ${EMOJILER.parilti || EMOJILER.shinystar} *İlişkinize yaptığınız katkı sevgi puanınızı +2 artırdı!*`
            });
        }

        // ==================== ALT KOMUT: ÇEK ====================
        if (altKomut === 'cek') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Ortak aile kasası kullanabilmek için evli olmalısınız! Evlenmek için: \`.evlen @kullanıcı\``
                });
            }

            const partnerId = evliRows[0].partner_id;
            const mevcutKasa = Number(evliRows[0].ortak_kasa || 0);

            const miktarArg = (interaction.options?.getString?.('miktar') || interaction.options?.getInteger?.('miktar') || rawArgs[1] || '').toString().toLowerCase().trim();
            let miktar = 0;

            if (['all', 'hepsi', 'tamami', 'tamamı', 'tumu', 'tümü', 'max'].includes(miktarArg)) {
                miktar = mevcutKasa;
            } else {
                miktar = parseInt(miktarArg, 10);
            }

            if (isNaN(miktar) || miktar <= 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Lütfen ortak kasadan çekmek istediğiniz geçerli bir tutar yazın! Örnek: \`.iliski cek 100\` veya \`.iliski cek all\``
                });
            }

            if (mevcutKasa < miktar) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Ortak aile kasasında bu kadar para bulunmuyor! (Mevcut Kasa: \`${mevcutKasa.toLocaleString('tr-TR')} USDT\`)`
                });
            }

            const basarili = await db.withTransaction(async conn => {
                const [kCheck] = await conn.execute(
                    'SELECT ortak_kasa FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                    [guildId, user.id]
                );
                const guncelKasa = Number(kCheck[0]?.ortak_kasa || 0);
                if (guncelKasa < miktar) return false;

                // Ortak kasadan düş
                await conn.execute(
                    'UPDATE kullanici_evlilik SET ortak_kasa = ortak_kasa - ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                    [miktar, guildId, user.id, partnerId]
                );

                // Cüzdana aktar
                await conn.execute(
                    'INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE bakiye = bakiye + VALUES(bakiye)',
                    [guildId, user.id, miktar]
                );
                return true;
            });

            if (!basarili) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Ortak aile kasasında bu kadar para bulunmuyor!`
                });
            }

            const kalanKasa = Math.max(0, mevcutKasa - miktar);
            return await interaction.reply({
                content: `${EMOJILER.onay} Ortak kasadan cüzdanınıza **${miktar.toLocaleString('tr-TR')} USDT** çektiniz! ${EMOJILER.cuzdan}\n> ${EMOJILER.cuzdan} **Kalan Ortak Kasa:** \`${kalanKasa.toLocaleString('tr-TR')} USDT\``
            });
        }

        // ==================== ALT KOMUT: HEDİYE ====================
        if (altKomut === 'hediye') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Hediye gönderebilmek için evli olmalısınız! Evlenmek için: \`.evlen @kullanıcı\``
                });
            }

            const partnerId = evliRows[0].partner_id;
            const arananHediye = (interaction.options?.getString?.('secim') || rawArgs[1] || '').toLowerCase().trim();

            // Eğer kullanıcı doğrudan hediye adı/kodu girdiyse (örn: .iliski hediye gul, .iliski hediye cikolata)
            if (arananHediye) {
                const eslesenHediye = HEDIYE_KATALOGU.find(h =>
                    h.id.toLowerCase() === arananHediye ||
                    h.kod.toLowerCase() === arananHediye ||
                    h.isim.toLowerCase().includes(arananHediye)
                );

                if (!eslesenHediye) {
                    const katalogListesi = HEDIYE_KATALOGU.map((h, i) => `\`${i + 1}.\` ${h.emoji} **${h.isim}** — \`${h.fiyat.toLocaleString('tr-TR')} USDT\` *(+${h.puan} Sevgi)*`).join('\n');
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Belirttiğiniz hediye bulunamadı! Mevcut hediye seçenekleri:\n\n${katalogListesi}\n\nKullanım: \`.hediye ${HEDIYE_KATALOGU[0].kod}\` veya \`.hediye\``
                    });
                }

                const sonuc = await hediyeSatinAlVeGonder({
                    guildId,
                    senderUser: user,
                    targetPartnerId: partnerId,
                    hediyeId: eslesenHediye.id
                });

                if (!sonuc.success) {
                    if (sonuc.reason === 'YETERSIZ_BAKIYE') {
                        return await interaction.reply({
                            content: `${EMOJILER.ret} Bu hediyeyi almak için cüzdanınızda yeterli bakiye yok! (Gereken: \`${sonuc.fiyat.toLocaleString('tr-TR')} USDT\`, Cüzdanınız: \`${sonuc.bakiye.toLocaleString('tr-TR')} USDT\`)`
                        });
                    }
                    return await interaction.reply({
                        content: `${EMOJILER.ret} Hediye teslim edilemedi: ${sonuc.message || 'Hata'}`
                    });
                }

                const h = sonuc.hediye;
                const hediyeEmbed = new EmbedBuilder()
                    .setColor('#fd79a8')
                    .setAuthor({
                        name: `${user.username} tarafından romantik bir hediye!`,
                        iconURL: user.displayAvatarURL?.()
                    })
                    .setTitle(`${h.emoji} ${h.isim}`)
                    .setDescription(
                        `<@${user.id}>, eşi <@${partnerId}> için büyük bir aşkla **${h.isim}** hediye etti!\n\n` +
                        `> ${EMOJILER.cuzdan} **Hediye Bedeli:** \`${h.fiyat.toLocaleString('tr-TR')} USDT\`\n` +
                        `> ${EMOJILER.parilti || EMOJILER.shinystar} **Kazanılan Sevgi:** \`+${h.puan} Sevgi Puanı\`\n\n` +
                        `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(sonuc.yeniPuan)}`
                    )
                    .setFooter({ text: 'Yukiora Tech • Romantik Hediye Kataloğu' })
                    .setTimestamp();

                return await interaction.reply({
                    content: `${h.emoji} <@${partnerId}>, eşin <@${user.id}> sana harika bir hediye gönderdi! ${EMOJILER.kalp_pembe}`,
                    embeds: [hediyeEmbed]
                });
            }

            // Parametre verilmediyse interaktif açılır menü gönder
            const hediyeMenu = new StringSelectMenuBuilder()
                .setCustomId(`iliski_secim_hediye_${partnerId}`)
                .setPlaceholder('Eşine göndermek istediğin romantik hediyeyi seç...')
                .addOptions(
                    HEDIYE_KATALOGU.map(h => ({
                        label: h.isim,
                        description: h.aciklama,
                        value: h.id,
                        emoji: btnEmoji(h.emoji)
                    }))
                );

            const katalogEmbed = new EmbedBuilder()
                .setColor('#fd79a8')
                .setAuthor({
                    name: `${user.username} • Hediye Seçim Masası`,
                    iconURL: user.displayAvatarURL?.()
                })
                .setTitle(`${EMOJILER.hediye || EMOJILER.hediye_kutu} Romantik Hediye Kataloğu`)
                .setDescription(
                    `Eşiniz <@${partnerId}>'ın kalbini fethedecek, sevgi puanınızı zirveye taşıyacak bir hediye seçin:\n\n` +
                    HEDIYE_KATALOGU.map(h => `> ${h.emoji} **${h.isim}** — \`${h.fiyat.toLocaleString('tr-TR')} USDT\` *(+${h.puan} Sevgi)*`).join('\n') +
                    `\n\n*Aşağıdaki menüden dilediğiniz hediyeyi anında seçip gönderebilirsiniz!*`
                )
                .setFooter({ text: 'Yukiora Tech • Sevgi Puanı Maksimum 500 Seviyesine Ulaşabilir' })
                .setTimestamp();

            return await interaction.reply({
                embeds: [katalogEmbed],
                components: [new ActionRowBuilder().addComponents(hediyeMenu)]
            });
        }

        // ==================== ALT KOMUT: SARIL ====================
        if (altKomut === 'saril') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Henüz evli değilsiniz! Evlilik teklifi etmek için: \`.evlen @kullanıcı\``
                });
            }

            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonSarilmaZamani = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonSarilmaZamani < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonSarilmaZamani);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonSarilmaZamani + BEKLEME_SURESI_MS) / 1000);

                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sarıldınız! Bir sonraki sevgi gösterisi için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(SARILMA_GIFLERI);
            const sarilmaEmbed = new EmbedBuilder()
                .setColor('#ff7675')
                .setTitle(`${EMOJILER.rolepinkheart || EMOJILER.kalp_rol} SICACIK BİR SARILMA!`)
                .setDescription(
                    `<@${user.id}> koşup eşi <@${partnerId}>'ın boynuna sımsıkı sarıldı! Dünyanın en huzurlu ve tatlı anı... ${EMOJILER.kalp_pembe}\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Sarılabilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `${EMOJILER.rolepinkheart || EMOJILER.kalp_rol} <@${partnerId}>, eşin sana sımsıkı sarıldı!`,
                embeds: [sarilmaEmbed]
            });
        }

        // ==================== ALT KOMUT: ÖP ====================
        if (altKomut === 'op') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Henüz evli değilsiniz! Evlilik teklifi etmek için: \`.evlen @kullanıcı\``
                });
            }

            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonSarilmaZamani = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonSarilmaZamani < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonSarilmaZamani);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonSarilmaZamani + BEKLEME_SURESI_MS) / 1000);

                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki öpücük için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(OPME_GIFLERI);
            const opEmbed = new EmbedBuilder()
                .setColor('#fd79a8')
                .setTitle(`${EMOJILER.kalp_fiyonk} ROMANTİK BİR ÖPÜCÜK!`)
                .setDescription(
                    `<@${user.id}> yavaşça yaklaşıp eşi <@${partnerId}>'ın yanağına tatlı ve romantik bir öpücük kondurdu! Kalpler pır pır ediyor... ${EMOJILER.kalp_pembe}\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Öpebilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `${EMOJILER.kalp_fiyonk} <@${partnerId}>, eşin seni sımsıcak öptü!`,
                embeds: [opEmbed]
            });
        }

        // ==================== ALT KOMUT: SEV (BAŞINI OKŞA) ====================
        if (altKomut === 'sev') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Henüz evli değilsiniz! Evlilik teklifi etmek için: \`.evlen @kullanıcı\``
                });
            }

            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonSarilmaZamani = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonSarilmaZamani < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonSarilmaZamani);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonSarilmaZamani + BEKLEME_SURESI_MS) / 1000);

                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki sevme için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(SEVME_GIFLERI);
            const sevEmbed = new EmbedBuilder()
                .setColor('#a29bfe')
                .setTitle(`${EMOJILER.kalp_iksir || EMOJILER.cicek} ŞEFKATLE BAŞ OKŞAMA!`)
                .setDescription(
                    `<@${user.id}> şefkatle eşi <@${partnerId}>'ın saçlarını okşadı ve gözlerinin içine gülümsedi! Çok tatlısınız... ${EMOJILER.kalp_pembe}\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Sevebilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `${EMOJILER.kalp_iksir || EMOJILER.cicek} <@${partnerId}>, eşin senin başını şefkatle okşadı!`,
                embeds: [sevEmbed]
            });
        }

        // ==================== ALT KOMUT: KAHVE ====================
        if (altKomut === 'kahve') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz! Evlenmek için: \`.evlen @kullanıcı\`` });
            }
            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonZaman = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonZaman < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonZaman);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonZaman + BEKLEME_SURESI_MS) / 1000);
                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki kahve için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(KAHVE_GIFLERI);
            const kahveEmbed = new EmbedBuilder()
                .setColor('#c8d6e5')
                .setTitle(`${EMOJILER.ampul || EMOJILER.hediye_kutu} SICACIK BİR KAHVE RANDEVUSU!`)
                .setDescription(
                    `<@${user.id}> eşi <@${partnerId}> için sıcacık dumanı tüten bir kahve hazırladı ve baş başa sohbet ettiler! Kahve kokulu huzur... ${EMOJILER.kalp_pembe}\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Kahve İçebilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `☕ <@${partnerId}>, eşin sana sıcacık bir kahve ikram etti!`,
                embeds: [kahveEmbed]
            });
        }

        // ==================== ALT KOMUT: DANS ====================
        if (altKomut === 'dans') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz! Evlenmek için: \`.evlen @kullanıcı\`` });
            }
            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonZaman = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonZaman < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonZaman);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonZaman + BEKLEME_SURESI_MS) / 1000);
                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki dans için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 12);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(DANS_GIFLERI);
            const dansEmbed = new EmbedBuilder()
                .setColor('#e056fd')
                .setTitle(`${EMOJILER.dans_sparklystarflowerdance || EMOJILER.parilti} ROMANTİK BİR DANS!`)
                .setDescription(
                    `<@${user.id}> elini uzatıp eşi <@${partnerId}>'ı dansa kaldırdı! Müziğin ve parıltıların eşliğinde büyüleyici bir vals... ${EMOJILER.kalp_pembe}\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+12 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Dans Edebilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `💃🕺 <@${partnerId}>, eşin seni romantik bir dansa kaldırdı!`,
                embeds: [dansEmbed]
            });
        }

        // ==================== ALT KOMUT: FLÖRT ====================
        if (altKomut === 'flort') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz! Evlenmek için: \`.evlen @kullanıcı\`` });
            }
            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonZaman = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonZaman < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonZaman);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonZaman + BEKLEME_SURESI_MS) / 1000);
                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki flört için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 10);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(FLORT_GIFLERI);
            const flortEmbed = new EmbedBuilder()
                .setColor('#ff9ff3')
                .setTitle(`${EMOJILER.kalp_nodlovecat || EMOJILER.kalp_pembe} TATLI BİR FLÖRT & İLTİFAT!`)
                .setDescription(
                    `<@${user.id}> eşi <@${partnerId}>'ın kulağına fısıldayarak kalbini eriten bir iltifat etti! Yanaklar al al oldu... ${EMOJILER.kalp_pembe}\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+10 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Flört Edebilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `🌸 <@${partnerId}>, eşin sana çok tatlı bir iltifat etti!`,
                embeds: [flortEmbed]
            });
        }

        // ==================== ALT KOMUT: UYU ====================
        if (altKomut === 'uyu') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz! Evlenmek için: \`.evlen @kullanıcı\`` });
            }
            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonZaman = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonZaman < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonZaman);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonZaman + BEKLEME_SURESI_MS) / 1000);
                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni sevgi gösterdiniz! Bir sonraki uyku için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 15);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(UYU_GIFLERI);
            const uyuEmbed = new EmbedBuilder()
                .setColor('#54a0ff')
                .setTitle(`${EMOJILER.kalp_pinkpandahearts || EMOJILER.kalp_rol} HUZURLU BİR UYKU & CUDDLE!`)
                .setDescription(
                    `<@${user.id}> ve eşi <@${partnerId}> yumuşacık battaniyenin altında birbirine sarılarak mışıl mışıl uykuya daldı... ${EMOJILER.kalp_pembe}\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+15 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Uyuya Kalabilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `💤 <@${partnerId}>, eşin sana sarılarak tatlı tatlı uykuya daldı!`,
                embeds: [uyuEmbed]
            });
        }

        // ==================== ALT KOMUT: TOKAT ====================
        if (altKomut === 'tokat') {
            if (!evliRows || evliRows.length === 0) {
                return await interaction.reply({ content: `${EMOJILER.ret} Evli değilsiniz! Evlenmek için: \`.evlen @kullanıcı\`` });
            }
            const evlilik = evliRows[0];
            const partnerId = evlilik.partner_id;
            const simdi = Date.now();
            const sonZaman = evlilik.son_sarilma ? new Date(evlilik.son_sarilma).getTime() : 0;

            if (simdi - sonZaman < BEKLEME_SURESI_MS) {
                const kalanMs = BEKLEME_SURESI_MS - (simdi - sonZaman);
                const kalanDakika = Math.floor(kalanMs / (60 * 1000));
                const kalanSaniye = Math.floor((kalanMs % (60 * 1000)) / 1000);
                const hedefTimestamp = Math.floor((sonZaman + BEKLEME_SURESI_MS) / 1000);
                return await interaction.reply({
                    content: `${EMOJILER.ret} Eşinize daha yeni etkileşimde bulundunuz! Bir sonraki tokat için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisiniz. (<t:${hedefTimestamp}:R>)`
                });
            }

            const yeniPuan = Math.min(500, Number(evlilik.sevgi_puani || 100) + 2);
            await db.pool.query(
                'UPDATE kullanici_evlilik SET son_sarilma = CURRENT_TIMESTAMP, sevgi_puani = ? WHERE guild_id = ? AND (user_id = ? OR user_id = ?)',
                [yeniPuan, guildId, user.id, partnerId]
            );

            const rastgeleGif = rastgeleSec(TOKAT_GIFLERI);
            const tokatEmbed = new EmbedBuilder()
                .setColor('#ee5253')
                .setTitle(`${EMOJILER.yargi || EMOJILER.bomba} ŞAKACI BİR TOKAT!`)
                .setDescription(
                    `<@${user.id}> eşi <@${partnerId}>'a şakacı bir tokat attı!\n\n` +
                    `> ${EMOJILER.parilti || EMOJILER.shinystar} **+2 Sevgi Puanı** kazanıldı!\n\n` +
                    `### ${EMOJILER.kalp_kirmizi} Güncel Aşk Derecesi:\n${kalpBari(yeniPuan)}`
                )
                .setImage(rastgeleGif)
                .setFooter({ text: 'Yukiora Tech • 30 Dakika Sonra Tekrar Tokatlayabilirsiniz' })
                .setTimestamp();

            return await interaction.reply({
                content: `💢 <@${partnerId}>, eşin sana şakacı bir tokat yapıştırdı!`,
                embeds: [tokatEmbed]
            });
        }

        // ==================== VARSAYILAN: İLİŞKİ KARTI (DURUM) ====================
        const hedefUser = interaction.options?.getUser?.('kisi') || user;
        const sonuc = await iliskiDashboardEmbedi(guildId, user, hedefUser);

        if (!sonuc.evliMi) {
            return await interaction.reply({
                embeds: [sonuc.embed]
            });
        }

        // Eğer bakan kişi evli olan kullanıcılardan biriyse butonları ekle
        const kendiKartimi = user.id === sonuc.gosterilenUser.id || user.id === sonuc.partnerId;
        const components = kendiKartimi ? iliskiDashboardButonlari(sonuc.partnerId) : [];

        return await interaction.reply({
            embeds: [sonuc.embed],
            components
        });
    }
};
