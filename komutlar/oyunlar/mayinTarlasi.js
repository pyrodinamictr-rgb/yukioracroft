const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { randomUUID } = require('node:crypto');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');

// Kaç elmas açtıkça paranın kaçla çarpılacağını belirleyen liste (3 Mayınlı Sistem)
const CARPANLAR = [0.50, 1.00, 1.15, 1.40, 1.65, 1.90, 2.10, 2.50, 3.00, 3.60, 4.00, 5.00, 6.50, 8.00, 10.00, 12.00, 15.00, 20.00];

const aktifMayinOyunlari = new Map();

function tahtaOlustur(oyunVerisi, bittiMi = false) {
    const satirlar = [];
    let kutuIndex = 0;

    // 4 Satır x 5 Sütun (Toplam 20 Kutu)
    for (let i = 0; i < 4; i++) {
        const satir = new ActionRowBuilder();
        for (let j = 0; j < 5; j++) {
            const btn = new ButtonBuilder().setCustomId(`mayin_kutu_${kutuIndex}`);

            if (oyunVerisi.acilanlar.includes(kutuIndex)) {
                // Önceden açılmış güvenli kutular
                btn.setEmoji(btnEmoji(EMOJILER.elmas)).setStyle(ButtonStyle.Success).setDisabled(true);
            } else if (bittiMi) {
                // Oyun bitince tüm kutuların arkasını göster
                if (oyunVerisi.mayinlar.includes(kutuIndex)) {
                    btn.setEmoji(btnEmoji(EMOJILER.bomba)).setStyle(ButtonStyle.Danger).setDisabled(true);
                } else {
                    btn.setEmoji(btnEmoji(EMOJILER.elmas)).setStyle(ButtonStyle.Secondary).setDisabled(true);
                }
            } else {
                // Henüz açılmamış kapalı kutular
                btn.setEmoji(btnEmoji(EMOJILER.nokta_siyah)).setStyle(ButtonStyle.Secondary);
            }
            satir.addComponents(btn);
            kutuIndex++;
        }
        satirlar.push(satir);
    }

    // 5. Satır: Kontrol Paneli (Parayı Çek butonu)
    const kontrolSatiri = new ActionRowBuilder();
    const guncelOdul = Math.floor(oyunVerisi.bahis * CARPANLAR[oyunVerisi.acilanlar.length]);

    const cekilButonu = new ButtonBuilder()
        .setCustomId('mayin_cekil')
        .setLabel(`Parayı Çek (${guncelOdul})`)
        .setEmoji(btnEmoji(EMOJILER.para_torbasi))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(bittiMi || oyunVerisi.acilanlar.length === 0);

    kontrolSatiri.addComponents(cekilButonu);
    satirlar.push(kontrolSatiri);

    return satirlar;
}

function temizleOyun(session) {
    if (session.messageId) aktifMayinOyunlari.delete(session.messageId);
    aktifMayinOyunlari.delete(`${session.guildId}:${session.userId}`);
}

async function kutuyuVeyaCekilmeyiIsle(i, session) {
    const { oyunVerisi, guildId, userId, oyunId } = session;

    if (session.oyunBitti) return yanitSozlesmesi.ackDogrula(i);
    if (oyunVerisi.islemYapiliyor) return yanitSozlesmesi.ackDogrula(i);

    oyunVerisi.islemYapiliyor = true;
    await yanitSozlesmesi.ackDogrula(i);

    try {
        if (i.customId === 'mayin_cekil') {
            session.oyunBitti = true;
            temizleOyun(session);
            const kazanilanPara = Math.floor(oyunVerisi.bahis * CARPANLAR[oyunVerisi.acilanlar.length]);
            const netKar = kazanilanPara - oyunVerisi.bahis;

            await db.withTransaction(async connection => {
                await db.bakiyeEkle(connection, guildId, userId, kazanilanPara);
                await db.oyunOturumuBitir(connection, oyunId);
            });

            const bitisEmbed = new EmbedBuilder()
                .setColor('#f1c40f')
                .setTitle(`${EMOJILER.para_torbasi} Nakit Çıkışı Yapıldı!`)
                .setDescription(`Tebrikler! Güvenli bir şekilde oyundan çekildin.\n\n**Açılan Elmas:** ${oyunVerisi.acilanlar.length}\n**Kazanılan Tutar:** ${EMOJILER.para} ${kazanilanPara}\n**Net Kar:** ${EMOJILER.para} ${netKar}`)
                .setFooter({ text: 'Yukiora Tech' });

            await yanitSozlesmesi.yanitiDuzenle(i, { embeds: [bitisEmbed], components: tahtaOlustur(oyunVerisi, true) });
            if (session.collector && !session.collector.ended) session.collector.stop('kullanici_cekildi');
            return;
        }

        const tiklananKutu = parseInt(i.customId.replace('mayin_kutu_', ''), 10);
        if (isNaN(tiklananKutu)) return;

        if (oyunVerisi.acilanlar.includes(tiklananKutu)) {
            oyunVerisi.islemYapiliyor = false;
            return yanitSozlesmesi.ackDogrula(i);
        }

        if (oyunVerisi.mayinlar.includes(tiklananKutu)) {
            session.oyunBitti = true;
            temizleOyun(session);

            const kayipEmbed = new EmbedBuilder()
                .setColor('#e74c3c')
                .setTitle(`${EMOJILER.bomba} GÜÜM! Mayına Bastın!`)
                .setDescription(`Maalesef mayına denk geldin ve **${EMOJILER.para} ${oyunVerisi.bahis}** paran havaya uçtu!\nBir dahaki sefere daha dikkatli ol.`)
                .setFooter({ text: 'Yukiora Tech' });

            await db.withTransaction(connection => db.oyunOturumuBitir(connection, oyunId));
            await yanitSozlesmesi.yanitiDuzenle(i, { embeds: [kayipEmbed], components: tahtaOlustur(oyunVerisi, true) });
            if (session.collector && !session.collector.ended) session.collector.stop('mayina_basti');
            return;
        } else {
            oyunVerisi.acilanlar.push(tiklananKutu);
            const yeniCarpan = CARPANLAR[oyunVerisi.acilanlar.length];
            const guncelOdul = Math.floor(oyunVerisi.bahis * yeniCarpan);

            if (oyunVerisi.acilanlar.length === 17) {
                session.oyunBitti = true;
                temizleOyun(session);

                await db.withTransaction(async connection => {
                    await db.bakiyeEkle(connection, guildId, userId, guncelOdul);
                    await db.oyunOturumuBitir(connection, oyunId);
                });

                const jackpotEmbed = new EmbedBuilder()
                    .setColor('#f39c12')
                    .setTitle(`${EMOJILER.kupa} JACKPOT! TÜM ELMASLARI BULDUN!`)
                    .setDescription(`İnanılmaz bir şans! Kusursuz oynadın ve tüm elmasları buldun.\n**Kazanılan Tutar:** ${EMOJILER.para} ${guncelOdul}`)
                    .setFooter({ text: 'Yukiora Tech' });

                await yanitSozlesmesi.yanitiDuzenle(i, { embeds: [jackpotEmbed], components: tahtaOlustur(oyunVerisi, true) });
                if (session.collector && !session.collector.ended) session.collector.stop('jackpot');
                return;
            }

            const devamEmbed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.elmas} Elmas Bulundu!`)
                .setDescription(`Güvendesin! Çarpanın yükseldi.\n\n**Güncel Çarpan:** x${yeniCarpan}\n**İçerideki Para:** ${EMOJILER.para} ${guncelOdul}\n\nDevam mı edeceksin, yoksa parayı alıp kaçacak mısın?`)
                .setFooter({ text: 'Yukiora Tech' });

            await yanitSozlesmesi.yanitiDuzenle(i, { embeds: [devamEmbed], components: tahtaOlustur(oyunVerisi) });
        }
    } catch (err) {
        console.error('[Mayın] İşlem hatası:', err);
        await yanitSozlesmesi.guvenliHataYaniti(i, 'İşlem sonucu doğrulanamadı; mevcut bakiyenizi kontrol edin.');
    } finally {
        oyunVerisi.islemYapiliyor = false;
    }
}

async function etkilesimiIsle(interaction) {
    const session = aktifMayinOyunlari.get(interaction.message?.id)
        || aktifMayinOyunlari.get(`${interaction.guildId}:${interaction.user.id}`);

    if (!session) {
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Bu oyun oturumu sona ermiş veya bu menü size ait değil. Yeni bir oyun başlatmak için \`.mayintarlasi\` komutunu kullanın.`,
            flags: 64
        });
    }

    if (session.userId !== interaction.user.id) {
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Bu oyun size ait değil!`,
            flags: 64
        });
    }

    return await kutuyuVeyaCekilmeyiIsle(interaction, session);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mayintarlasi')
        .setDescription('Elmasları bularak paranı katla, mayınlara dikkat et!')
        .addIntegerOption(option =>
            option.setName('bahis')
                .setDescription('Oynamak istediğiniz para miktarı')
                .setRequired(true)
                .setMinValue(1)
        ),

    etkilesimiIsle,

    async execute(interaction) {
        const bahis = interaction.options.getInteger('bahis');
        const guildId = interaction.guild.id;
        const userId = interaction.user.id;

        if (bahis === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Cüzdanınızda hiç para (**0 USDT**) bulunmuyor! Mayın tarlasına girmek için önce para kazanmalısınız (Örn: \`.gunluk\`, \`.maden\`, \`.balik\`).`,
                flags: 64
            });
        }
        if (!bahis || isNaN(bahis) || bahis <= 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir bahis miktarı girin!\n> **Örnek:** \`.mayintarlasi 200\` veya \`.mayintarlasi all\``,
                flags: 64
            });
        }

        await yanitSozlesmesi.ackDogrula(interaction);

        const oyunId = randomUUID();
        const bahisKabulEdildi = await db.withTransaction(async connection => {
            const bakiyeCekildi = await db.bakiyeCikar(connection, guildId, userId, bahis);
            if (!bakiyeCekildi) return false;
            await db.oyunOturumuOlustur(connection, oyunId, guildId, userId, 'mayin_tarlasi', bahis);
            return true;
        });

        if (!bahisKabulEdildi) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Yetersiz bakiye! Bu bahsi oynamak için **${EMOJILER.para} ${bahis}** paraya ihtiyacın var.` });
        }

        const oyunVerisi = {
            bahis: bahis,
            mayinlar: [],
            acilanlar: [],
            islemYapiliyor: false
        };

        while (oyunVerisi.mayinlar.length < 3) {
            const rastgele = Math.floor(Math.random() * 20);
            if (!oyunVerisi.mayinlar.includes(rastgele)) oyunVerisi.mayinlar.push(rastgele);
        }

        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.bomba} Mayın Tarlası - Oyun Başladı!`)
            .setDescription(`**Yatırılan Bahis:** ${EMOJILER.para} ${bahis}\n**Mayın Sayısı:** 3 Adet\n\nElmasları ${EMOJILER.elmas} buldukça çarpanın artar. İstediğin zaman parayı çekip kaçabilirsin. Mayına ${EMOJILER.bomba} basarsan her şey gider!`)
            .setFooter({ text: 'Yukiora Tech' });

        const mesaj = await yanitSozlesmesi.yanitiDuzenle(interaction, {
            embeds: [embed],
            components: tahtaOlustur(oyunVerisi)
        });

        if (!mesaj) {
            await db.withTransaction(async connection => {
                await db.bakiyeEkle(connection, guildId, userId, bahis);
                await db.oyunOturumuBitir(connection, oyunId);
            });
            return;
        }

        const session = {
            oyunId,
            guildId,
            userId,
            oyunVerisi,
            messageId: mesaj.id,
            oyunBitti: false,
            collector: null
        };

        aktifMayinOyunlari.set(mesaj.id, session);
        aktifMayinOyunlari.set(`${guildId}:${userId}`, session);

        if (mesaj.createMessageComponentCollector) {
            const collector = mesaj.createMessageComponentCollector({
                filter: i => /^mayin_(?:kutu_\d+|cekil)$/.test(i.customId),
                componentType: ComponentType.Button,
                time: 300000
            });
            session.collector = collector;

            const oturum = yanitSozlesmesi.collectorOturumu({
                interaction,
                message: mesaj,
                userId: userId,
                filter: i => /^mayin_(?:kutu_\d+|cekil)$/.test(i.customId),
                time: 300000,
                once: false
            });

            yanitSozlesmesi.collectorBagla(collector, oturum, async i => {
                if (i.user.id !== userId) {
                    return yanitSozlesmesi.guvenliEtkilesimYaniti(i, { content: `${EMOJILER.ret} Bu oyun sana ait değil!`, flags: 64 });
                }
                return await kutuyuVeyaCekilmeyiIsle(i, session);
            });

            yanitSozlesmesi.collectorSonlaninca(collector, oturum, async (collected, reason) => {
                if (reason === 'time' && !session.oyunBitti) {
                    session.oyunBitti = true;
                    temizleOyun(session);
                    try {
                        await db.withTransaction(async connection => {
                            await db.bakiyeEkle(connection, guildId, userId, bahis);
                            await db.oyunOturumuBitir(connection, oyunId);
                        });
                        const zamanAsimiEmbed = new EmbedBuilder()
                            .setColor('#95a5a6')
                            .setTitle(`${EMOJILER.yukleniyor} Zaman Aşımı`)
                            .setDescription(`Oyun 5 dakika boyunca hareketsiz kaldığı için otomatik olarak sonlandırıldı. Yatırılan **${EMOJILER.para} ${bahis}** kasana iade edildi.`)
                            .setFooter({ text: 'Yukiora Tech' });

                        await mesaj.edit({ embeds: [zamanAsimiEmbed], components: tahtaOlustur(oyunVerisi, true) }).catch(() => null);
                    } catch (error) {
                        console.error('[HATA - mayın tarlası zaman aşımı işlemi]', error);
                    }
                }
            });
        }
    }
};
