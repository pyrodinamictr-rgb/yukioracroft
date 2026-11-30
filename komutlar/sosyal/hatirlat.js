'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const OtomasyonMotoru = require('../../sistemler/otomasyonMotoru.js');

function sureyiHesapla(sureStr) {
    if (!sureStr) return null;
    const match = sureStr.toLowerCase().match(/^(\d+)\s*(s|sn|m|dk|h|sa|d|g)?$/);
    if (!match) return null;

    const deger = parseInt(match[1], 10);
    const birim = match[2] || 'm';

    if (isNaN(deger) || deger <= 0) return null;

    switch (birim) {
        case 's':
        case 'sn':
            return deger * 1000;
        case 'm':
        case 'dk':
            return deger * 60 * 1000;
        case 'h':
        case 'sa':
            return deger * 60 * 60 * 1000;
        case 'd':
        case 'g':
            return deger * 24 * 60 * 60 * 1000;
        default:
            return deger * 60 * 1000;
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('hatirlat')
        .setDescription('Belirlenen süre sonunda size özel hatırlatma mesajı gönderir.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('sure')
                .setDescription('Hatırlatma süresi (örn: 10m, 1h, 30s, 2d)')
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('mesaj')
                .setDescription('Hatırlatılacak not veya mesaj')
                .setRequired(true)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const channel = interaction.channel;
        const user = interaction.user || interaction.author;

        // Prefix argümanları (.hatirlat 10m Mesajım...)
        if (interaction.args && interaction.args.length >= 2) {
            sureStr = interaction.args[0];
            mesaj = interaction.args.slice(1).join(' ');
        } else if (!sureStr || !mesaj) {
            sureStr = interaction.options?.getString?.('sure');
            mesaj = interaction.options?.getString?.('mesaj');
        }

        if (!sureStr || !mesaj) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari} Lütfen geçerli bir süre ve mesaj belirtin!\nÖrnek: \`.hatirlat 10m Fırındaki yemeği kontrol et\``
            });
        }

        const sureMs = sureyiHesapla(sureStr);
        if (!sureMs || sureMs < 5000 || sureMs > 30 * 24 * 60 * 60 * 1000) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Geçersiz süre formatı! Minimum 5 saniye, maksimum 30 gün belirtebilirsiniz. (Örn: \`30s\`, \`15m\`, \`2h\`, \`3d\`)`
            });
        }

        const hedefZaman = Date.now() + sureMs;
        await OtomasyonMotoru.hatirlaticiEkle(guild.id, user.id, channel.id, mesaj, hedefZaman);

        const unixZaman = Math.floor(hedefZaman / 1000);

        const embed = new EmbedBuilder()
            .setTitle(`${EMOJILER.kum_saati} Hatırlatıcı Kuruldu`)
            .setDescription(`Zaman dolduğunda bu kanalda sizi etiketleyerek bildirim göndereceğim.`)
            .setColor(0x5865F2)
            .addFields(
                { name: `${EMOJILER.saat || EMOJILER.kum_saati} Hatırlatma Zamanı`, value: `<t:${unixZaman}:R> (<t:${unixZaman}:f>)`, inline: true },
                { name: `${EMOJILER.log_mesaj} Not`, value: `${mesaj}`, inline: false }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
