'use strict';

/**
 * ==============================================================================
 * YUKİORA - MANUEL XP VE SEVİYE EKLEME KOMUTU (.xpekle / /xpekle)
 * ==============================================================================
 * Yetkili veya sunucu yöneticilerinin istediği kullanıcıya Chat, Ses veya Genel
 * XP eklemesini sağlar. Seviye atlama durumunda rol ödülleri otomatik tanımlanır.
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
        .setName('xpekle')
        .setDescription('Belirtilen kullanıcıya istediğiniz miktarda XP tanımlar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addUserOption(opt =>
            opt.setName('kullanici')
                .setDescription('XP verilecek kullanıcıyı seçin veya etiketleyin.')
                .setRequired(true)
        )
        .addIntegerOption(opt =>
            opt.setName('miktar')
                .setDescription('Eklenecek XP miktarı')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(5000000)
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
                content: `${EMOJILER.ret || '❌'} Lütfen XP verilecek kullanıcıyı etiketleyin veya ID girin! Örnek: \`.xpekle @kullanıcı 1000\``
            });
        }

        if (targetUser.bot) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.hata || '⚠️'} Bot hesaplarına XP eklenemez!`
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
                content: `${EMOJILER.ret || '❌'} Lütfen geçerli bir XP miktarı belirtin! Örnek: \`.xpekle @kullanıcı 500\``
            });
        }

        // 3. XP Türünü Belirle (Chat, Ses veya Genel)
        let tur = interaction.options?.getString?.('tur');
        if (!tur && interaction.args) {
            const joinedArgs = interaction.args.join(' ').toLowerCase();
            if (joinedArgs.includes('ses') || joinedArgs.includes('voice')) {
                tur = 'ses';
            } else if (joinedArgs.includes('genel') || joinedArgs.includes('all')) {
                tur = 'genel';
            } else {
                tur = 'chat';
            }
        }
        if (!tur) tur = 'chat';

        // 4. XP'yi Veritabanına ve Seviye Motoruna İşle
        try {
            const sonuc = await manuelXpEkle({
                guild,
                userId: targetUser.id,
                miktar,
                tur,
                client: interaction.client
            });

            // Dashboard Canlı Bildirimi (WebSocket)
            try {
                const { broadcastEvent } = require('../../dashboard/server.js');
                broadcastEvent('member_xp_updated', {
                    guildId: guild.id,
                    userId: targetUser.id,
                    amount: miktar,
                    type: tur,
                    newXp: sonuc.yeniTotalXp,
                    newLevel: sonuc.yeniGenelLevel
                });
            } catch {}

            const turLabels = {
                chat: '💬 Chat (Metin) XP',
                ses: '🎙️ Sesli Sohbet XP',
                genel: '⭐ Genel (Prestij) XP'
            };

            const embed = new EmbedBuilder()
                .setColor('#10b981')
                .setTitle(`${EMOJILER.simsek || '⚡'} XP Başarıyla Tanımlandı!`)
                .setDescription([
                    `${EMOJILER.rozet_uyeler || '👤'} **Hedef Üye:** <@${targetUser.id}> (\`${targetUser.tag || targetUser.username}\`)`,
                    `➕ **Eklenen XP:** **+${miktar.toLocaleString('tr-TR')} XP** (${turLabels[tur] || tur})`,
                    `${EMOJILER.kalkan || '🛡️'} **İşlemi Yapan:** <@${author.id}>`,
                    '',
                    `${EMOJILER.grafik || '📊'} **Güncel Seviye ve Durum:**`,
                    `> ${EMOJILER.mesaj || '💬'} **Chat Seviyesi:** \`Lv. ${sonuc.yeniChatLevel}\``,
                    `> ${EMOJILER.ses || '🎙️'} **Ses Seviyesi:** \`Lv. ${sonuc.yeniSesLevel}\``,
                    `> ${EMOJILER.yildiz || '⭐'} **Genel Prestij:** \`Lv. ${sonuc.yeniGenelLevel}\` (Toplam: **${sonuc.yeniTotalXp.toLocaleString('tr-TR')} XP**)`,
                    ''
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            if (sonuc.levelAtladi) {
                let tebrik = `${EMOJILER.konfeti || '🎉'} **Tebrikler! Üye seviye atladı!**`;
                if (sonuc.sonuc?.verilenRoller?.length > 0) {
                    const rolIsimleri = sonuc.sonuc.verilenRoller.map(r => `\`@${r.isim}\``).join(', ');
                    tebrik += `\n🎖️ **Kazanılan Rol(ler):** ${rolIsimleri}`;
                }
                embed.addFields({ name: '🏆 Seviye Atlama', value: tebrik });
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        } catch (err) {
            console.error('[xpekle] Hata:', err);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.hata || '❌'} XP eklenirken bir hata oluştu: ${err.message}`
            });
        }
    }
};
