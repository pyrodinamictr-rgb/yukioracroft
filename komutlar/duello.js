/**
 * ==============================================================================
 * YUKIORA DISCORD - CANLI YAZI-TURA DÜELLO KOMUTU
 * ==============================================================================
 * Kullanım:
 *  .duello @üye [miktar]
 */

'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru');
const EMOJILER = require('../sistemler/emojiler');
const { btnEmoji } = EMOJILER;

module.exports = {
    name: 'duello',
    aliases: ['yazitura', 'meydan-oku', 'duel', 'vs'],
    description: 'Başka bir üyeye bahisli canlı yazı-tura düellosu teklif eder.',
    async execute(message, args) {
        const hedefUye = message.mentions.members.first();
        const miktar = parseInt(args[1] || args[0]);

        if (!hedefUye || isNaN(miktar) || miktar < 50) {
            return message.reply('⚠️ Kullanım: `.duello @üye [miktar]`\nÖrnek: `.duello @Ahmet 250` (Minimum: 50 kredi).');
        }

        if (hedefUye.user.bot) {
            return message.reply('🤖 Botlarla düello yapamazsınız!');
        }

        const teklif = await kumarhaneMotoru.duelloTeklifEt(
            message.guild.id,
            message.author.id,
            hedefUye.id,
            miktar
        );

        if (!teklif.basarili) {
            return message.reply(`${EMOJILER.ret || '❌'} ${teklif.hata}`);
        }

        const duello = teklif.duello;

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`duello_kabul_${duello.id}`)
                .setLabel('Kabul Et (Yazı-Tura Başlasın)')
                .setStyle(ButtonStyle.Success)
                .setEmoji(btnEmoji(EMOJILER.duello) || '⚔️'),
            new ButtonBuilder()
                .setCustomId(`duello_red_${duello.id}`)
                .setLabel('Reddet')
                .setStyle(ButtonStyle.Danger)
                .setEmoji(btnEmoji(EMOJILER.ret) || '✖️')
        );

        const embed = new EmbedBuilder()
            .setColor('#f59e0b')
            .setTitle(`${EMOJILER.duello || '⚔️'} Canlı Yazı-Tura Düello Meydan Okuması!`)
            .setDescription(
                `${hedefUye}, **${message.author.username}** seninle **${miktar.toLocaleString('tr-TR')} kredi** değerinde bir düello başlatmak istiyor!\n\n` +
                `**Toplam Ödül Havuzu:** \`${(miktar * 2 * 0.97).toLocaleString('tr-TR')} kredi\` ${EMOJILER.para || '💰'}\n` +
                `*Cevap vermek için 60 saniyeniz var.*`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const msg = await message.reply({ content: `${hedefUye}`, embeds: [embed], components: [row] });

        // Buton etkileşim dinleyicisi
        const filter = (i) => i.customId.startsWith(`duello_`) && i.customId.includes(duello.id);
        const collector = msg.createMessageComponentCollector({ filter, time: 60_000 });

        collector.on('collect', async (interaction) => {
            if (interaction.user.id !== hedefUye.id) {
                return interaction.reply({ content: `${EMOJILER.ret || '❌'} Bu düello daveti sizin için değil!`, ephemeral: true });
            }

            const kabulMu = interaction.customId.startsWith(`duello_kabul_`);
            await interaction.deferUpdate();

            const sonuc = await kumarhaneMotoru.duelloCevapla(duello.id, hedefUye.id, kabulMu);
            collector.stop('answered');

            if (!sonuc.basarili) {
                return msg.edit({ content: null, embeds: [], components: [], content: `${EMOJILER.ret || '❌'} ${sonuc.hata}` });
            }

            if (sonuc.reddedildi) {
                const redEmbed = new EmbedBuilder()
                    .setColor('#ef4444')
                    .setTitle(`${EMOJILER.ret || '❌'} Düello Reddedildi`)
                    .setDescription(`${hedefUye}, **${message.author.username}** tarafından gelen düello teklifini reddetti.`);
                return msg.edit({ content: null, embeds: [redEmbed], components: [] });
            }

            // Düello Sonuçlandı
            const sonucEmbed = new EmbedBuilder()
                .setColor('#10b981')
                .setTitle('🪙 Düello Tamamlandı! Para Havada Döndü...')
                .setDescription(
                    `# ${EMOJILER.kupa_altin || '🏆'} KAZANAN: <@${sonuc.kazananId}>\n\n` +
                    `**Sonuç:** \`${sonuc.sonuc}\`\n` +
                    `**Kazanılan Ödül:** \`+${sonuc.netOdul.toLocaleString('tr-TR')} kredi\` ${EMOJILER.ekonomi_para_torbasi || '💰'}\n` +
                    `**Kaybeden:** <@${sonuc.kaybedenId}> (\`-${sonuc.miktar.toLocaleString('tr-TR')} kredi\`)`
                )
                .setTimestamp();

            await msg.edit({ content: null, embeds: [sonucEmbed], components: [] });
        });

        collector.on('end', (collected, reason) => {
            if (reason === 'time') {
                msg.edit({
                    content: `${EMOJILER.saat || '⏰'} Düello teklifinin 60 saniyelik süresi doldu.`,
                    components: []
                }).catch(() => {});
            }
        });
    }
};
