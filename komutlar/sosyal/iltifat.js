'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const iltifatModulu = require('../../sistemler/moduller/iltifat.module.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('iltifat')
        .setDescription('Kategorili edebi iltifat gönderir veya iltifat havuzuna yeni iltifat ekler/düzenler.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('İltifat edilecek üye (boş bırakılırsa kendiniz seçilir)')
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('kategori')
                .setDescription('İltifat kategorisi (siir, edebiyat, felsefe, anime, motivasyon, ozel)')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const args = interaction.options?.args || [];
        const altKomut = (args[0] || '').toLocaleLowerCase('tr-TR');
        const yetkiliMi = interaction.member?.permissions?.has?.(PermissionFlagsBits.ManageGuild) ||
                          interaction.user?.id === '1210571711255412787';

        // 1) .iltifat ekle <kategori> <metin>
        if (altKomut === 'ekle') {
            if (!yetkiliMi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Havuza yeni iltifat eklemek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
                });
            }

            const adayKat = (args[1] || '').toLocaleLowerCase('tr-TR');
            const gecerliKatMi = Boolean(iltifatModulu.KATEGORILER[adayKat]);
            const secilenKat = gecerliKatMi ? adayKat : 'ozel';
            const metin = (gecerliKatMi ? args.slice(2) : args.slice(1)).join(' ').trim();

            if (!metin || metin.length < 3) {
                const katListesi = Object.keys(iltifatModulu.KATEGORILER).map(k => `\`${k}\``).join(', ');
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} **Kullanım:** \`.iltifat ekle <kategori> <iltifat metni>\`\n> **Kategoriler:** ${katListesi}`
                });
            }

            const yeni = iltifatModulu.iltifatEkle({ kategori: secilenKat, metin });
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Yeni iltifat **${iltifatModulu.KATEGORILER[yeni.kategori]?.ad || yeni.kategori}** kategorisine eklendi ve anında bota entegre edildi!\n> **ID:** \`${yeni.id}\`\n> **Metin:** *"${yeni.metin}"*`
            });
        }

        // 2) .iltifat duzenle <id> <yeni metin>
        if (altKomut === 'duzenle' || altKomut === 'düzenle') {
            if (!yetkiliMi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} İltifat düzenlemek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
                });
            }
            const id = args[1];
            const yeniMetin = args.slice(2).join(' ').trim();
            if (!id || !yeniMetin) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} **Kullanım:** \`.iltifat duzenle <id> <yeni iltifat metni>\``
                });
            }
            try {
                const guncel = iltifatModulu.iltifatDuzenle(id, { metin: yeniMetin });
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} \`${guncel.id}\` kodlu iltifat başarıyla güncellendi:\n> *"${guncel.metin}"*`
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} ${err.message}`
                });
            }
        }

        // 3) .iltifat sil <id>
        if (altKomut === 'sil') {
            if (!yetkiliMi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} İltifat silmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
                });
            }
            const id = args[1];
            if (!id) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} **Kullanım:** \`.iltifat sil <id>\``
                });
            }
            try {
                iltifatModulu.iltifatSil(id);
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} \`${id}\` kodlu iltifat havuzdan kaldırıldı.`
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} ${err.message}`
                });
            }
        }

        // 4) .iltifat liste [kategori]
        if (altKomut === 'liste' || altKomut === 'kategoriler') {
            const filtre = (args[1] || '').toLocaleLowerCase('tr-TR');
            const durum = iltifatModulu.durumGetir();
            const liste = iltifatModulu.tumIltifatlariGetir(filtre || null).slice(0, 10);

            const katAciklama = Object.entries(durum.kategoriler)
                .map(([kod, bilgi]) => `${EMOJILER.nokta_mor || '•'} **${bilgi.ad}** (\`${kod}\`): \`${durum.kategoriSayilari[kod] || 0} İltifat\``)
                .join('\n');

            const ornekler = liste.map(x => `\`${x.id}\` • *${x.metin.slice(0, 80)}${x.metin.length > 80 ? '...' : ''}*`).join('\n');

            const embed = new EmbedBuilder()
                .setColor('#ec4899')
                .setTitle(`${EMOJILER.parilti} Yukiora Kategorili İltifat Havuzu`)
                .setDescription(
                    `**Kategoriler ve İltifat Sayıları:**\n${katAciklama}\n\n` +
                    `**Son Eklenen / Seçili İltifatlar (İlk 10):**\n${ornekler || 'Kayıt bulunamadı.'}\n\n` +
                    `> ${EMOJILER.ampul} **Komutlar:**\n` +
                    `> \`.iltifat ekle <kategori> <metin>\`\n` +
                    `> \`.iltifat duzenle <id> <yeni metin>\`\n` +
                    `> \`.iltifat sil <id>\``
                )
                .setFooter({ text: 'Yukiora Tech' });

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 5) Standart kullanım: .iltifat [@üye] [kategori]
        const hedefKullanici = interaction.options?.getUser?.('kullanici') || interaction.message?.mentions?.users?.first() || interaction.user;
        const seciliKat = interaction.options?.getString?.('kategori') || (iltifatModulu.KATEGORILER[altKomut] ? altKomut : null);
        const iltifatMetni = iltifatModulu.rastgeleIltifatSec(seciliKat);

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${hedefKullanici}\n> ${EMOJILER.parilti || ''} ❝ *${iltifatMetni}* ❞`
        });
    }
};
