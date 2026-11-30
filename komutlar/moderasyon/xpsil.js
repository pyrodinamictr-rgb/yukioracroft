'use strict';

/**
 * ==============================================================================
 * YUKİORA - MANUEL XP VE SEVİYE EKSİLTME KOMUTU (.xpsil / /xpsil)
 * ==============================================================================
 * Yetkili veya sunucu yöneticilerinin bir kullanıcıdan XP eksiltmesini sağlar.
 * ==============================================================================
 */

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { manuelXpEkle } = require('../../sistemler/seviyeMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('xpsil')
        .setDescription('Belirtilen kullanıcının mevcut XP’sinden eksiltir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addUserOption(opt =>
            opt.setName('kullanici')
                .setDescription('XP eksiltilecek kullanıcı')
                .setRequired(true)
        )
        .addIntegerOption(opt =>
            opt.setName('miktar')
                .setDescription('Eksiltilecek XP miktarı')
                .setRequired(true)
                .setMinValue(1)
        )
        .addStringOption(opt =>
            opt.setName('tur')
                .setDescription('XP türü (Varsayılan: Chat XP)')
                .setRequired(false)
                .addChoices(
                    { name: '💬 Chat (Metin) XP', value: 'chat' },
                    { name: '🎙️ Sesli Sohbet XP', value: 'ses' },
                    { name: '⭐ Genel (Prestij) XP', value: 'genel' }
                )
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const author = interaction.user;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = author.id === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon') && !interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        // 1. Hedef Kullanıcıyı Belirle
        let targetUser = interaction.options?.getUser?.('kullanici');
        if (!targetUser && interaction.args && interaction.args.length > 0) {
            for (const arg of interaction.args) {
                const temizId = arg.replace(/[<@!>]/g, '').trim();
                if (/^\d{17,20}$/.test(temizId)) {
                    targetUser = interaction.client?.users?.cache?.get(temizId)
                        || guild?.members?.cache?.get(temizId)?.user
                        || await interaction.client?.users?.fetch(temizId).catch(() => null);
                    if (targetUser) break;
                }
            }
        }

        if (!targetUser) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret || '❌'} Lütfen XP eksiltilecek kullanıcıyı etiketleyin veya ID girin! Örnek: \`.xpsil @kullanıcı 500\``
            });
        }

        // 2. Miktarı Belirle
        let miktar = interaction.options?.getInteger?.('miktar');
        if (!miktar && interaction.args && interaction.args.length > 0) {
            for (const arg of interaction.args) {
                const val = parseInt(arg, 10);
                if (!isNaN(val) && val > 0 && !/^\d{17,20}$/.test(arg)) {
                    miktar = val;
                    break;
                }
            }
        }

        if (!miktar || miktar <= 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret || '❌'} Lütfen geçerli bir XP miktarı belirtin! Örnek: \`.xpsil @kullanıcı 250\``
            });
        }

        let tur = interaction.options?.getString?.('tur') || 'chat';
        if (interaction.args) {
            const joinedArgs = interaction.args.join(' ').toLowerCase();
            if (joinedArgs.includes('ses') || joinedArgs.includes('voice')) tur = 'ses';
            else if (joinedArgs.includes('genel') || joinedArgs.includes('all')) tur = 'genel';
        }

        try {
            // Negatif miktar göndererek eksiltme yap
            const sonuc = await manuelXpEkle({
                guild,
                userId: targetUser.id,
                miktar: -miktar,
                tur,
                client: interaction.client
            });

            try {
                const { broadcastEvent } = require('../../dashboard/server.js');
                broadcastEvent('member_xp_updated', {
                    guildId: guild.id,
                    userId: targetUser.id,
                    amount: -miktar,
                    type: tur,
                    newXp: sonuc.yeniTotalXp,
                    newLevel: sonuc.yeniGenelLevel
                });
            } catch {}

            const embed = new EmbedBuilder()
                .setColor('#f59e0b')
                .setTitle(`📉 XP Eksiltildi`)
                .setDescription([
                    `${EMOJILER.rozet_uyeler || '👤'} **Hedef Üye:** <@${targetUser.id}> (\`${targetUser.tag || targetUser.username}\`)`,
                    `➖ **Silinen XP:** **-${miktar.toLocaleString('tr-TR')} XP**`,
                    `${EMOJILER.kalkan || '🛡️'} **İşlemi Yapan:** <@${author.id}>`,
                    '',
                    `${EMOJILER.grafik || '📊'} **Yeni Seviye ve Durum:**`,
                    `> ${EMOJILER.mesaj || '💬'} **Chat Seviyesi:** \`Lv. ${sonuc.yeniChatLevel}\``,
                    `> ${EMOJILER.ses || '🎙️'} **Ses Seviyesi:** \`Lv. ${sonuc.yeniSesLevel}\``,
                    `> ${EMOJILER.yildiz || '⭐'} **Genel Prestij:** \`Lv. ${sonuc.yeniGenelLevel}\` (Toplam: **${sonuc.yeniTotalXp.toLocaleString('tr-TR')} XP**)`,
                    ''
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        } catch (err) {
            console.error('[xpsil] Hata:', err);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.hata || '❌'} XP eksiltilirken bir hata oluştu: ${err.message}`
            });
        }
    }
};
