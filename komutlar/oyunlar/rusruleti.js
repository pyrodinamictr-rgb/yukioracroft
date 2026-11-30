'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

const bekle = ms => new Promise(res => setTimeout(res, ms));

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rusruleti')
        .setDescription('6 hazneli altıpatlarla kaderini sına! (1/6 mermi, vurulursan 60 sn zamanaşımı)')
        .setDMPermission(false),

    async execute(interaction) {
        const user = interaction.user;
        const member = interaction.member;

        // 1. Aşama: Tambur çevrilir ve gerilim yaratılır
        const baslangicMesaj = await interaction.reply({
            content: `${EMOJILER.zar || EMOJILER.elmas} **[RUS RULETİ]** <@${user.id}> altıpatların tamburuna tek mermi sürüp hızla döndürdü...\n*şak... şuk... tıkırt...* Namlu şakağına dayandı. Nefesler tutuldu!`
        });

        await bekle(750);

        // 2. Aşama: 1/6 olasılıkla mermi çıkar
        const mermiCiktiMi = Math.floor(Math.random() * 6) === 0;

        if (mermiCiktiMi) {
            let zamanaAsimiUygulandi = false;

            if (member && member.moderatable && !member.permissions.has('Administrator')) {
                try {
                    await member.timeout(60_000, 'Rus Ruletinde vuruldu (Mizahi oyun)').catch(() => null);
                    zamanaAsimiUygulandi = true;
                } catch {
                    zamanaAsimiUygulandi = false;
                }
            }

            const olumEmbed = new EmbedBuilder()
                .setColor('#c0392b')
                .setTitle(`${EMOJILER.ates} BOOOOOOM! MERMİ PATLADI!`)
                .setDescription(
                    `### ${EMOJILER.kuru_kafa} BAŞIN SAĞ OLSUN <@${user.id}>!\n\n` +
                    `Tetiği çektin ve **GÜÜÜÜM!** Mermi namludan fırladı!\n\n` +
                    (zamanaAsimiUygulandi
                        ? `> ${EMOJILER.uyari} *Ağır yaralandın! Doktorlar seni acilen ameliyata aldı. 60 saniye boyunca Yukiora Yoğun Bakım Servisi'ndesin (Susturuldun).*`
                        : `> ${EMOJILER.kalkan} *Mermi isabet etti ama sunucu yöneticisi/dokunulmaz olduğun için çelik plaka seni kurtardı!*`)
                )
                .setImage('https://media.tenor.com/PZ53r33qgIEAAAAC/rip-grave.gif')
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            if (interaction.channel?.send) {
                await interaction.channel.send({
                    content: `${EMOJILER.kuru_kafa} <@${user.id}> **KAYBETTİ!**`,
                    embeds: [olumEmbed]
                });
            }
        } else {
            const kurtulusEmbed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.onay} *KLİK!* BOŞ KOVAN!`)
                .setDescription(
                    `### ${EMOJILER.kalp} DERİN BİR NEFES AL <@${user.id}>!\n\n` +
                    `Tetiğe bastın ve sadece mekanik bir \`*klik*\` sesi yankılandı!\n\n` +
                    `> ${EMOJILER.kalkan} **Durum:** Hazne boştu!\n` +
                    `> ${EMOJILER.parilti || EMOJILER.elmas} Şans melekleri omzundaydı, bir el daha yaşayacak kadar şanslısın!`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            if (interaction.channel?.send) {
                await interaction.channel.send({
                    content: `${EMOJILER.dans} <@${user.id}> **HAYATTA KALDI!**`,
                    embeds: [kurtulusEmbed]
                });
            }
        }

        // Başlangıç gerilim mesajını sil
        if (baslangicMesaj && typeof baslangicMesaj.delete === 'function') {
            await baslangicMesaj.delete().catch(() => null);
        }
    }
};