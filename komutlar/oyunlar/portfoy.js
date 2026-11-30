'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { kullaniciPortfoyuGetir } = require('../../sistemler/borsaMotoru.js');
const { portfoyButonlari } = require('../../sistemler/paneller/borsaPaneli.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('portfoy')
        .setDescription('Kripto para cüzdanınızı ve sahip olduğunuz koinlerin anlık USDT değerini listeler.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Portföyünü görüntülemek istediğiniz kullanıcı (isteğe bağlı)')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guildId = interaction.guild?.id;

        if (!guildId) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komut yalnızca sunucu içerisinde kullanılabilir!`
            });
        }

        const hedefKullanici = interaction.options.getUser?.('kullanici') || interaction.user;
        const portfoy = await kullaniciPortfoyuGetir(guildId, hedefKullanici.id);
        const butonlar = portfoyButonlari();

        const kendisi = hedefKullanici.id === interaction.user.id;
        const baslikIsim = hedefKullanici.displayName || hedefKullanici.username;

        if (!portfoy.varliklar || portfoy.varliklar.length === 0) {
            const bosEmbed = new EmbedBuilder()
                .setColor('#34495e')
                .setAuthor({
                    name: `${baslikIsim} • Kripto Portföyü`,
                    iconURL: hedefKullanici.displayAvatarURL?.() || undefined
                })
                .setTitle(`${EMOJILER.cuzdan || EMOJILER.litecoin || ''} Kripto Cüzdanı Boş`)
                .setDescription([
                    kendisi
                        ? `Henüz hiçbir kripto paranız bulunmuyor.\n\n` +
                          `> ${EMOJILER.usdt || EMOJILER.para || ''} **Kullanılabilir Nakit Bakiye:** \`${portfoy.nakitBakiye.toLocaleString('tr-TR')} USDT\`\n\n` +
                          `Kripto para piyasasını incelemek için \`.borsa\`, koin satın almak için \`.borsa al BTC 1\` komutunu kullanabilirsiniz!`
                        : `<@${hedefKullanici.id}> kullanıcısının cüzdanında henüz kripto para bulunmuyor.\n\n` +
                          `> ${EMOJILER.usdt || EMOJILER.para || ''} **Nakit Bakiyesi:** \`${portfoy.nakitBakiye.toLocaleString('tr-TR')} USDT\``
                ].join(''))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [bosEmbed],
                components: kendisi ? butonlar : []
            });
        }

        const varlikMetin = portfoy.varliklar.map(v => {
            const isim = v.isim || v.sembol;
            const deger = Number(v.deger ?? v.anlikDeger ?? 0);
            return `> ${v.emoji || ''} **${isim} (${v.sembol}):** \`${v.adet.toFixed(4)} Adet\` • Değeri: \`${deger.toLocaleString('tr-TR')} USDT\``;
        }).join('\n');

        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setAuthor({
                name: `${baslikIsim} • Kripto Portföyü`,
                iconURL: hedefKullanici.displayAvatarURL?.() || undefined
            })
            .setTitle(`${EMOJILER.cuzdan || EMOJILER.litecoin || ''} ${kendisi ? 'Kripto Varlık Cüzdanınız' : `${baslikIsim} Kripto Cüzdanı`}`)
            .setDescription([
                `Sahip olunan kripto varlıklar ve anlık piyasa değerleri:\n\n`,
                varlikMetin,
                '\n\n',
                `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
                `> ${EMOJILER.altin || EMOJILER.starcoin || ''} **Kripto Varlık Değeri:** \`${portfoy.toplamDeger.toLocaleString('tr-TR')} USDT\`\n`,
                `> ${EMOJILER.usdt || EMOJILER.para || ''} **Nakit Cüzdan Bakiyesi:** \`${portfoy.nakitBakiye.toLocaleString('tr-TR')} USDT\`\n`,
                `> ${EMOJILER.tac_mor || EMOJILER.AnimatedBlueFire || ''} **Toplam Net Servet:** \`${portfoy.toplamServet.toLocaleString('tr-TR')} USDT\``
            ].join(''))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            embeds: [embed],
            components: kendisi ? butonlar : []
        });
    }
};
