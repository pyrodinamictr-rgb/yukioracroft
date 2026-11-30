'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const oyunModulu = require('../../sistemler/moduller/sohbetOyunlari.module.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sohbetoyunu')
        .setDescription('Kategorili sohbet oyunlarını (Genel Kültür, Matematik, Tarih, Anime vb.) başlatır veya yönetir.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('islem')
                .setDescription('Yapılacak işlem (baslat, liste, ekle, duzenle, sil)')
                .setRequired(false)
        )
        .addStringOption(opt =>
            opt.setName('kategori')
                .setDescription('Kategori (genel_kultur, matematik, tarih, anime, cografya, bilim, kelime, hizli_yaz, ozel)')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const args = interaction.options?.args || [];
        const altKomut = (interaction.options?.getString?.('islem') || args[0] || 'baslat').toLocaleLowerCase('tr-TR');
        const yetkiliMi = interaction.member?.permissions?.has?.(PermissionFlagsBits.ManageGuild) ||
                          interaction.user?.id === '1210571711255412787';

        // 1) .sohbetoyunu ekle <kategori> <soru> | <cevap1, cevap2>
        if (altKomut === 'ekle') {
            if (!yetkiliMi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Yeni sohbet oyunu/sorusu eklemek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
                });
            }

            const adayKat = (args[1] || '').toLocaleLowerCase('tr-TR');
            const gecerliKatMi = Boolean(oyunModulu.KATEGORILER[adayKat]);
            const kategori = gecerliKatMi ? adayKat : 'genel_kultur';
            const birlesikMetin = (gecerliKatMi ? args.slice(2) : args.slice(1)).join(' ').trim();
            const parcalar = birlesikMetin.split('|').map(s => s.trim());
            const soru = parcalar[0];
            const cevaplar = parcalar[1] ? parcalar[1].split(',').map(s => s.trim()).filter(Boolean) : [];

            if (!soru || (cevaplar.length === 0 && kategori !== 'kelime' && kategori !== 'hizli_yaz')) {
                const katListesi = Object.keys(oyunModulu.KATEGORILER).map(k => `\`${k}\``).join(', ');
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content:
                        `${EMOJILER.uyari} **Kullanım:** \`.sohbetoyunu ekle <kategori> <soru metni> | <doğru cevap1, cevap2>\`\n` +
                        `> **Örnek:** \`.sohbetoyunu ekle anime Naruto'nun babası kimdir? | minato, minato namikaze\`\n` +
                        `> **Kategoriler:** ${katListesi}`
                });
            }

            try {
                const yeni = oyunModulu.soruEkle({ kategori, soru, cevaplar });
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content:
                        `${EMOJILER.onay} Yeni soru/oyun **${oyunModulu.KATEGORILER[yeni.kategori]?.ad || yeni.kategori}** kategorisine eklendi ve anında bota entegre edildi!\n` +
                        `> **ID:** \`${yeni.id}\`\n` +
                        `> **Soru:** ${yeni.soru}\n` +
                        `> **Cevaplar:** \`${yeni.cevaplar.join(', ')}\``
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} ${err.message}`
                });
            }
        }

        // 2) .sohbetoyunu duzenle <id> <yeni soru> | <yeni cevaplar>
        if (altKomut === 'duzenle' || altKomut === 'düzenle') {
            if (!yetkiliMi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Soru düzenlemek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
                });
            }
            const id = args[1];
            const geriKalan = args.slice(2).join(' ').trim();
            if (!id || !geriKalan) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} **Kullanım:** \`.sohbetoyunu duzenle <id> <yeni soru> | <yeni cevap1, cevap2>\``
                });
            }

            const parcalar = geriKalan.split('|').map(s => s.trim());
            const soru = parcalar[0] || undefined;
            const cevaplar = parcalar[1] ? parcalar[1].split(',').map(s => s.trim()).filter(Boolean) : undefined;

            try {
                const guncel = oyunModulu.soruDuzenle(id, { soru, cevaplar });
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content:
                        `${EMOJILER.onay} \`${guncel.id}\` kodlu soru/oyun başarıyla güncellendi!\n` +
                        `> **Soru:** ${guncel.soru}\n` +
                        `> **Cevaplar:** \`${guncel.cevaplar.join(', ')}\``
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} ${err.message}`
                });
            }
        }

        // 3) .sohbetoyunu sil <id>
        if (altKomut === 'sil') {
            if (!yetkiliMi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Soru silmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
                });
            }
            const id = args[1];
            if (!id) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} **Kullanım:** \`.sohbetoyunu sil <id>\``
                });
            }
            try {
                oyunModulu.soruSil(id);
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} \`${id}\` kodlu soru havuzdan silindi.`
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} ${err.message}`
                });
            }
        }

        // 4) .sohbetoyunu liste [kategori]
        if (altKomut === 'liste' || altKomut === 'kategoriler') {
            const filtre = (args[1] || '').toLocaleLowerCase('tr-TR');
            const durum = oyunModulu.durumGetir();
            const sorular = oyunModulu.tumSorulariGetir(filtre || null).slice(0, 10);

            const katMetni = Object.entries(durum.kategoriler)
                .map(([kod, bilgi]) => `${EMOJILER.nokta_mavi || '•'} **${bilgi.ad}** (\`${kod}\`): \`${durum.kategoriSayilari[kod] || 0} Soru\``)
                .join('\n');

            const soruListesi = sorular
                .map(s => `\`${s.id}\` [${s.kategori}] **${s.soru.slice(0, 60)}** → \`${s.cevaplar.join(', ')}\``)
                .join('\n');

            const embed = new EmbedBuilder()
                .setColor(0x06B6D4)
                .setTitle(`${EMOJILER.oyun || EMOJILER.simsek} Yukiora Kategorili Sohbet Oyunları Havuzu`)
                .setDescription(
                    `**Kategoriler:**\n${katMetni}\n\n` +
                    `**Kayıtlı Sorulardan Örnekler (İlk 10):**\n${soruListesi || 'Soru bulunamadı.'}\n\n` +
                    `> ${EMOJILER.ampul} **Komutlar:**\n` +
                    `> \`.sohbetoyunu baslat [kategori]\`\n` +
                    `> \`.sohbetoyunu ekle <kategori> <soru> | <cevap>\`\n` +
                    `> \`.sohbetoyunu duzenle <id> <soru> | <cevap>\`\n` +
                    `> \`.sohbetoyunu sil <id>\``
                )
                .setFooter({ text: 'Yukiora Tech' });

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 5) .sohbetoyunu [baslat] [kategori]
        if (!yetkiliMi) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Manuel sohbet oyunu başlatmak için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
            });
        }

        const istenenKat = interaction.options?.getString?.('kategori') ||
                           (oyunModulu.KATEGORILER[altKomut] ? altKomut : (args[1] || null));

        await oyunModulu.oyunBaslat(interaction.channel, interaction.guild?.id, istenenKat);
        const bildirim = await yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} Sohbet oyunu <#${interaction.channel.id}> kanalında başlatıldı!`
        });
        if (bildirim && typeof bildirim.delete === 'function') {
            setTimeout(() => bildirim.delete().catch(() => {}), 3500);
        }
        return bildirim;
    }
};
