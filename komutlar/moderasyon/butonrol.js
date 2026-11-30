'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const butonRolMotoru = require('../../sistemler/butonRolMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('butonrol')
        .setDescription('Carl-bot tarzı butonlu rol alma/bırakma paneli oluşturur.')
        .setDMPermission(false)
        .addChannelOption(opt =>
            opt.setName('kanal')
                .setDescription('Panelin gönderileceği kanal')
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('baslik')
                .setDescription('Embed başlığı')
                .setRequired(true)
        )
        .addRoleOption(opt =>
            opt.setName('rol1')
                .setDescription('1. Rol')
                .setRequired(true)
        )
        .addRoleOption(opt => opt.setName('rol2').setDescription('2. Rol').setRequired(false))
        .addRoleOption(opt => opt.setName('rol3').setDescription('3. Rol').setRequired(false))
        .addRoleOption(opt => opt.setName('rol4').setDescription('4. Rol').setRequired(false))
        .addRoleOption(opt => opt.setName('rol5').setDescription('5. Rol').setRequired(false)),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = interaction.user.id === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        // Kanal
        const hedefKanal = interaction.options.getChannel?.('kanal') || interaction.message?.mentions?.channels?.first() || interaction.channel;
        const baslik = interaction.options.getString?.('baslik') || `${EMOJILER.roles} Rol Seçim Masası`;

        // Rolleri topla
        const roller = [];
        for (let i = 1; i <= 5; i++) {
            const r = interaction.options.getRole?.(`rol${i}`);
            if (r) {
                roller.push({ rolId: r.id, label: r.name, style: 'primary' });
            }
        }

        // Prefix desteği için mention edilen roller
        if (roller.length === 0 && interaction.message?.mentions?.roles?.size > 0) {
            interaction.message.mentions.roles.forEach(r => {
                if (roller.length < 5) {
                    roller.push({ rolId: r.id, label: r.name, style: 'primary' });
                }
            });
        }

        if (roller.length === 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen panelde yer alacak en az 1 rol belirtin!\nÖrnek: \`.butonrol #roller @Duyuru @Etkinlik\``
            });
        }

        try {
            await butonRolMotoru.panelOlustur(
                guild,
                hedefKanal.id,
                baslik,
                'Aşağıdaki butonlara basarak ilgili rolü üzerinize alabilir veya tekrar basarak kaldırabilirsiniz.',
                '#8b5cf6',
                roller
            );

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Buton rol paneli <#${hedefKanal.id}> kanalına başarıyla gönderildi!`
            });
        } catch (err) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Panel oluşturulamadı: ${err.message}`
            });
        }
    }
};
