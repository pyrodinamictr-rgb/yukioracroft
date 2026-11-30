'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kilit')
        .setDescription('Kanalı acil durumlarda mesaj gönderimine kapatır veya kilidi açar.')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('durum')
                .setDescription('Kanal kilit durumu (kapat, ac)')
                .setRequired(false)
                .addChoices(
                    { name: 'Kilitle (Kapat)', value: 'kapat' },
                    { name: 'Kilidi Aç (Serbest)', value: 'ac' }
                )
        )
        .addChannelOption(option =>
            option.setName('kanal')
                .setDescription('Kilitlenecek kanal (Varsayılan: Mevcut kanal)')
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        if (!modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        const durum = interaction.options.getString('durum') || 'kapat';
        const hedefKanal = interaction.options.getChannel('kanal') || interaction.channel;

        if (!hedefKanal || (typeof hedefKanal.isTextBased === 'function' ? !hedefKanal.isTextBased() : false)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Geçerli bir metin kanalı bulunamadı.` });
        }

        const kilitle = durum === 'kapat';
        const kilitEmoji = kilitle ? EMOJILER.kilit_kapali : EMOJILER.kilit_acik;

        try {
            if (hedefKanal.permissionOverwrites?.edit) {
                await hedefKanal.permissionOverwrites.edit(guild.id, {
                    SendMessages: kilitle ? false : null
                }, { reason: `Yukiora Kanal Kilidi (${interaction.user.tag})` });
            }

            const embed = new EmbedBuilder()
                .setColor(kilitle ? '#e74c3c' : '#2ecc71')
                .setTitle(`${kilitEmoji} ${kilitle ? 'Kanal Kilitlendi!' : 'Kanal Kilidi Açıldı!'}`)
                .setDescription(kilitle
                    ? `Bu kanal sunucu yönetimi tarafından geçici olarak **mesaj gönderimine kapatılmıştır**.`
                    : `Bu kanalın kilidi açıldı. Sohbet kurallarına uyarak yazışmaya devam edebilirsiniz.`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            await hedefKanal.send({ embeds: [embed] }).catch(() => null);

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} <#${hedefKanal.id}> kanalı başarıyla **${kilitle ? 'kilitlendi' : 'açıldı'}**.`
            });
        } catch (error) {
            console.error('[HATA - komutlar/moderasyon/kilit.js]', error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Kanal izinleri değiştirilirken hata oluştu. Botun rolünün ve \`Kanalları Yönet\` yetkisinin tam olduğundan emin olun.`
            });
        }
    }
};
