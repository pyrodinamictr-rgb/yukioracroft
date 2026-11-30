'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const ItirafPaneli = require('../../sistemler/paneller/itirafPaneli.js');

const BOT_DEVELOPER_ID = '1210571711255412787';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('itiraftemizle')
        .setDescription('Sunucuda atılan tüm itirafları hem kanaldan hem de sistem arşivinden kalıcı olarak siler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addBooleanOption(opt =>
            opt.setName('onay')
                .setDescription('Onay sormadan doğrudan tüm itirafları sil')
                .setRequired(false)
        ),

    aliases: ['itiraflarisil', 'itiraf-temizle', 'itirafsil', 'itiraf-sil', 'itiraflari-sil', 'itirafhepsinisil'],

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        if (!guild) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komut sadece sunucularda kullanılabilir.`
            });
        }

        const userId = interaction.user?.id || interaction.author?.id;
        const member = interaction.member;
        const isDev = userId === BOT_DEVELOPER_ID;
        const isOwner = guild.ownerId === userId;
        const isAdmin = isDev || isOwner || member?.permissions?.has(PermissionFlagsBits.Administrator) || member?.permissions?.has(PermissionFlagsBits.ManageGuild);

        if (!isAdmin) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} **Yetki Yetersiz:** Bu komutu kullanabilmek için **Sunucu Sahibi** veya **Yönetici** yetkisine sahip olmalısınız.`
            });
        }

        const { durumVeArsivGetir, tumItiraflariSil } = ItirafPaneli;
        const { confessions } = durumVeArsivGetir(guild.id);

        if (!confessions || confessions.length === 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.bilgi} Bu sunucuya ait silinecek herhangi bir itiraf bulunmuyor.`
            });
        }

        // Doğrudan onay bayrağı kontrolü (.itiraftemizle onay / --onay / /itiraftemizle onay:true)
        const args = interaction.args || [];
        const slashOnay = interaction.options?.getBoolean?.('onay');
        const direktOnay = slashOnay === true || args.some(a => ['onay', 'evet', 'yes', '-y', '--onay', 'zorla'].includes(String(a).toLowerCase()));

        if (direktOnay) {
            await yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.Animated_Loading_3 || '⏳'} Tüm itiraflar siliniyor, lütfen bekleyin...`
            });

            const sonuc = await tumItiraflariSil(guild.id, interaction.client);

            const basariEmbed = new EmbedBuilder()
                .setColor('#10B981')
                .setTitle(`${EMOJILER.onay || '✅'} Tüm İtiraflar Başarıyla Temizlendi!`)
                .setDescription(
                    `> ${EMOJILER.onay} **Silinen İtiraf Sayısı:** \`${sonuc.silinenSayisi}\`\n` +
                    `> ${EMOJILER.shield_secure || EMOJILER.kalkan} **İşlemi Yapan Yetkili:** <@${userId}>\n` +
                    `> ${EMOJILER.pin} **Sonuç:** Discord kanalındaki itiraf mesajları ve sistem arşivindeki loglar kalıcı olarak temizlendi.`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: '',
                embeds: [basariEmbed]
            });
        }

        // Onay Butonlu Arayüz Göster
        const onayEmbed = new EmbedBuilder()
            .setColor('#EF4444')
            .setTitle(`${EMOJILER.uyari || '⚠️'} Anonim İtiraf Masası — Toplu Temizleme Onayı`)
            .setDescription(
                `Bu sunucuda şu anda **${confessions.length} adet** anonim itiraf bulunmaktadır.\n\n` +
                `> ${EMOJILER.uyari} **Dikkat:** Bu işlem geri alınamaz!\n` +
                `> Butona bastığınızda hem **Discord kanalındaki mesajlar** hem de web panelindeki **arşiv/log kayıtları** kalıcı olarak silinecektir.\n\n` +
                `Tüm itirafları silmek istediğinizi onaylıyor musunuz?`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const btnSil = new ButtonBuilder()
            .setCustomId(`itiraf_toplu_sil_onay_${userId}`)
            .setLabel(`Tümünü Sil (${confessions.length} İtiraf)`)
            .setStyle(ButtonStyle.Danger);
        const emTrash = btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret);
        if (emTrash) btnSil.setEmoji(emTrash);

        const btnIptal = new ButtonBuilder()
            .setCustomId(`itiraf_toplu_sil_iptal_${userId}`)
            .setLabel('Vazgeç / İptal')
            .setStyle(ButtonStyle.Secondary);

        const row = new ActionRowBuilder().addComponents(btnSil, btnIptal);

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            embeds: [onayEmbed],
            components: [row]
        });
    }
};
