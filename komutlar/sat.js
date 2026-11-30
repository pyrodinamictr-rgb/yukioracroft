'use strict';

const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { ekonomiLogGonder } = require('../sistemler/logMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');
const { BALIK_HAVUZU, balikFiyatHesapla } = require('./oyunlar/balik.js');
const { MADEN_HAVUZU, madenFiyatHesapla } = require('./oyunlar/maden.js');
const { FANTASTIK_MAHSULLER } = require('../sistemler/ciftlikMotoru.js');

function kategoriBelirle(girdi = '') {
    const temiz = String(girdi || '')
        .trim()
        .toLocaleLowerCase('tr-TR')
        .replace(/ı/g, 'i')
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c');

    if (['balik', 'baliklar', 'fish', 'olta', 'deniz', 'av', 'avlar', 'avlan'].includes(temiz)) return 'balik';
    if (['maden', 'made', 'madenler', 'cevher', 'mine', 'kazi'].includes(temiz)) return 'maden';
    if (['ciftlik', 'tarim', 'hasat', 'mahsul', 'tarla', 'bitki'].includes(temiz)) return 'ciftlik';
    if (['hepsi', 'tumu', 'all', 'canta', 'envanter'].includes(temiz)) return 'hepsi';
    return null;
}

function esyaBilgisiBul(kayit) {
    const esyaId = String(kayit.esya_id || '');
    const motorTipi = String(kayit.motor_tipi || '');
    let ayarlar = {};
    try {
        ayarlar = typeof kayit.ayarlar === 'string' ? JSON.parse(kayit.ayarlar || '{}') : (kayit.ayarlar || {});
    } catch {}

    if (motorTipi === 'balik' || esyaId.startsWith('balik_')) {
        const havuzEsya = BALIK_HAVUZU.find(b => b.id === esyaId);
        return {
            tur: 'balik',
            isim: havuzEsya?.isim || kayit.isim || 'Bilinmeyen Balık',
            emoji: havuzEsya?.emoji || EMOJILER.balik,
            nadirlik: havuzEsya?.nadirlik || ayarlar.nadirlik || 'Yaygın',
            birimFiyatHesapla: () => balikFiyatHesapla(esyaId, ayarlar)
        };
    }

    if (motorTipi === 'maden' || esyaId.startsWith('maden_')) {
        const havuzEsya = MADEN_HAVUZU.find(m => m.id === esyaId);
        return {
            tur: 'maden',
            isim: havuzEsya?.isim || kayit.isim || 'Bilinmeyen Cevher',
            emoji: havuzEsya?.emoji || EMOJILER.elmas,
            nadirlik: havuzEsya?.nadirlik || ayarlar.nadirlik || 'Yaygın',
            birimFiyatHesapla: () => madenFiyatHesapla(esyaId, ayarlar)
        };
    }

    if (motorTipi === 'ciftlik' || esyaId.startsWith('ciftlik_')) {
        const mahsul = Object.values(FANTASTIK_MAHSULLER).find(t => t.mahsulId === esyaId);
        return {
            tur: 'ciftlik',
            isim: mahsul?.mahsulIsim || kayit.isim || 'Bilinmeyen Mahsul',
            emoji: mahsul?.mahsulEmoji || '🌾',
            nadirlik: 'Mistik Hasat',
            birimFiyatHesapla: () => {
                const minF = mahsul ? mahsul.minFiyat : 350;
                const maxF = mahsul ? mahsul.maxFiyat : 850;
                return Math.floor(Math.random() * (maxF - minF + 1)) + minF;
            }
        };
    }

    return null;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sat')
        .setDescription('Çantandaki balıkları, madenleri veya çiftlik mahsullerini anında piyasa fiyatından satar!')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('kategori')
                .setDescription('Satılacak kategori: balik, maden, ciftlik veya hepsi')
                .setRequired(true)
                .addChoices(
                    { name: 'Tüm Balıkları Sat (.sat balik)', value: 'balik' },
                    { name: 'Tüm Madenleri Sat (.sat maden)', value: 'maden' },
                    { name: 'Tüm Çiftlik Mahsullerini Sat (.sat ciftlik)', value: 'ciftlik' },
                    { name: 'Hepsini Sat (.sat hepsi)', value: 'hepsi' }
                )
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        const hamGirdi = interaction.options?.getString?.('kategori') ||
                         interaction.options?.getString?.('esya') ||
                         (interaction.args ? interaction.args.join(' ') : '');

        const secilenTur = kategoriBelirle(hamGirdi);

        if (!secilenTur) {
            const kullanimEmbed = new EmbedBuilder()
                .setColor('#f39c12')
                .setTitle(`${EMOJILER.market || EMOJILER.cuzdan} Yukiora Otomatik Borsa & Mahsul Pazarı`)
                .setDescription([
                    `${EMOJILER.uyari} Oyuncular arası eşya ticareti kapalıdır. Çantanızdaki balıkları, madenleri ve çiftlik mahsullerini doğrudan borsaya satabilirsiniz!`,
                    '',
                    `${EMOJILER.olta} **Tüm Balıkları Satmak İçin:**`,
                    `> **\`.sat balik\`**`,
                    '',
                    `${EMOJILER.kazma} **Tüm Madenleri Satmak İçin:**`,
                    `> **\`.sat maden\`**`,
                    '',
                    `🌾 **Tüm Çiftlik Mahsullerini Satmak İçin:**`,
                    `> **\`.sat ciftlik\`**`,
                    '',
                    `${EMOJILER.para_torbasi} **Çantadaki Her Şeyi Tek Seferde Satmak İçin:**`,
                    `> **\`.sat hepsi\`**`,
                    '',
                    `*Her eşya türüne göre o anki borsa kuru üzerinden hesaplanır ve kazancınız anında cüzdanınıza yatırılır.*`
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech • Hızlı Satış Sistemi' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [kullanimEmbed], components: [] });
        }

        let satisSonucu;
        try {
            satisSonucu = await db.withTransaction(async connection => {
                const [envanterKayitlari] = await connection.execute(
                    `SELECT * FROM envanter_sistemi
                     WHERE guild_id = ? AND user_id = ? AND miktar > 0
                     FOR UPDATE`,
                    [guildId, userId]
                );

                const satilacaklar = [];
                for (const kayit of envanterKayitlari) {
                    const bilgi = esyaBilgisiBul(kayit);
                    if (!bilgi) continue;
                    if (secilenTur !== 'hepsi' && bilgi.tur !== secilenTur) continue;
                    satilacaklar.push({ kayit, bilgi });
                }

                if (satilacaklar.length === 0) {
                    return { basarili: false, bos: true };
                }

                let genelToplamKazanc = 0;
                let toplamAdet = 0;
                const detayListesi = [];
                const silinecekIdler = [];

                for (const { kayit, bilgi } of satilacaklar) {
                    const adet = Math.max(1, Number(kayit.miktar) || 1);
                    let kalemToplam = 0;
                    // Her bir adet için nadirliğine göre kendi aralığında rastgele fiyat çek
                    for (let i = 0; i < adet; i++) {
                        kalemToplam += bilgi.birimFiyatHesapla();
                    }
                    const ortalamaBirim = Math.round(kalemToplam / adet);
                    genelToplamKazanc += kalemToplam;
                    toplamAdet += adet;
                    silinecekIdler.push(kayit.id);

                    detayListesi.push({
                        isim: bilgi.isim,
                        emoji: bilgi.emoji,
                        nadirlik: bilgi.nadirlik,
                        adet,
                        ortalamaBirim,
                        kalemToplam
                    });
                }

                // Envanterden satılan tüm kalemleri tek seferde temizle
                const yerTutucular = silinecekIdler.map(() => '?').join(', ');
                await connection.execute(
                    `DELETE FROM envanter_sistemi WHERE id IN (${yerTutucular})`,
                    silinecekIdler
                );

                // Mevcut bakiyeyi oku ve kazancı ekle
                const [ekonomiRows] = await connection.execute(
                    'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                    [guildId, userId]
                );
                const eskiBakiye = BigInt(ekonomiRows[0]?.bakiye || '0');
                await db.bakiyeEkle(connection, guildId, userId, genelToplamKazanc);
                const yeniBakiye = eskiBakiye + BigInt(genelToplamKazanc);

                return {
                    basarili: true,
                    toplamAdet,
                    genelToplamKazanc,
                    detayListesi: detayListesi.sort((a, b) => b.kalemToplam - a.kalemToplam),
                    eskiBakiye: eskiBakiye.toString(),
                    yeniBakiye: yeniBakiye.toString()
                };
            });
        } catch (err) {
            console.error('[.sat] Otomatik satış hatası:', err);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Satış işlemi sırasında bir hata oluştu, eşyalarınız güvende.`
            });
        }

        if (!satisSonucu.basarili) {
            const turBaslik = secilenTur === 'balik' ? 'balık veya deniz ganimeti' :
                              secilenTur === 'maden' ? 'maden cevheri' :
                              secilenTur === 'ciftlik' ? 'çiftlik mahsulü' : 'balık, maden veya çiftlik mahsulü';
            const komutOneri = secilenTur === 'balik' ? '`.balik`' :
                               secilenTur === 'maden' ? '`.maden`' :
                               secilenTur === 'ciftlik' ? '`.ciftlik`' : '`.balik`, `.maden` veya `.ciftlik`';

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari} Çantanızda satılabilecek hiç **${turBaslik}** bulunmuyor! Hemen ${komutOneri} yazarak toplamaya başlayabilirsiniz.`
            });
        }

        await ekonomiLogGonder(
            interaction.guild,
            userId,
            `Borsa Otomatik Satış (${secilenTur.toUpperCase()} - ${satisSonucu.toplamAdet} Adet)`,
            satisSonucu.genelToplamKazanc,
            satisSonucu.eskiBakiye,
            satisSonucu.yeniBakiye
        ).catch(() => {});

        const gosterilecekKalemler = satisSonucu.detayListesi.slice(0, 14);
        const kalanCesitSayisi = Math.max(0, satisSonucu.detayListesi.length - gosterilecekKalemler.length);

        const satirlar = gosterilecekKalemler.map(d =>
            `${d.emoji} **${d.adet}x ${d.isim}** *(${d.nadirlik})* ${EMOJILER.ok_sag} \`+${d.kalemToplam.toLocaleString('tr-TR')} USDT\` *(Ort: ${d.ortalamaBirim.toLocaleString('tr-TR')})*`
        );
        if (kalanCesitSayisi > 0) {
            satirlar.push(`*...ve ${kalanCesitSayisi} farklı çeşit eşya daha satıldı!*`);
        }

        const baslikIkon = secilenTur === 'balik' ? EMOJILER.olta :
                           secilenTur === 'maden' ? EMOJILER.kazma :
                           secilenTur === 'ciftlik' ? '🌾' : EMOJILER.para_torbasi;
        const baslikMetin = secilenTur === 'balik' ? 'Balık Pazarı Toplu Satış Fişi' :
                            secilenTur === 'maden' ? 'Maden Loncası Toplu Satış Fişi' :
                            secilenTur === 'ciftlik' ? 'Çiftçi Pazarı Toplu Satış Fişi' : 'Kraliyet Borsası Toplu Satış Fişi';

        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setAuthor({
                name: `${interaction.user.displayName || interaction.user.username} • ${baslikMetin}`,
                iconURL: interaction.user.displayAvatarURL?.() || undefined
            })
            .setTitle(`${baslikIkon} Tüm Ürünler Anında Nakite Çevrildi!`)
            .setDescription([
                `Çantandaki **\`${satisSonucu.toplamAdet} adet\`** ürün nadirliklerine göre anlık piyasa kurundan satıldı:`,
                '',
                ...satirlar,
                '',
                `${EMOJILER.para_torbasi} **Toplam Net Kazanç:** \`+${satisSonucu.genelToplamKazanc.toLocaleString('tr-TR')} USDT\``,
                `${EMOJILER.cuzdan} **Yeni Cüzdan Bakiyen:** \`${Number(satisSonucu.yeniBakiye).toLocaleString('tr-TR')} USDT\``
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech • .sat balik | .sat maden | .sat ciftlik | .sat hepsi' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [] });
    }
};
