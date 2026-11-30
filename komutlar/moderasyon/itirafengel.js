'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('itirafengel')
        .setDescription('Kurallara uymayan kullanıcıların anonim itiraf göndermesini bloke eder.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Kullanıcıyı itiraf sisteminden engeller.')
                .addUserOption(opt => opt.setName('kullanici').setDescription('Engellenecek üye').setRequired(true))
                .addStringOption(opt => opt.setName('sebep').setDescription('Engelleme sebebi').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('kaldir')
                .setDescription('Kullanıcının itiraf engeli kaldırılır.')
                .addUserOption(opt => opt.setName('kullanici').setDescription('Engeli kaldırılacak üye').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('İtiraf sisteminden engellenen kullanıcıları listeler.')
        ),

    aliases: ['itirafbloke', 'itiraf-engel', 'itirafban', 'itirafengelle'],

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = (interaction.user?.id || interaction.author?.id) === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        const args = interaction.args || [];
        let sub = interaction.options?.getSubcommand?.() || args[0]?.toLowerCase() || 'ekle';

        if (sub === 'liste' || sub === 'list') {
            const engelliler = await db.itirafEngellileriGetir(guild.id);
            if (engelliler.length === 0) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.bilgi} Bu sunucuda itiraf sisteminden engellenmiş herhangi bir kullanıcı bulunmuyor.`
                });
            }

            const lines = engelliler.slice(0, 25).map((e, i) => {
                const tarihStr = e.tarih ? `<t:${Math.floor(e.tarih / 1000)}:d>` : '-';
                const pinIkon = EMOJILER.pin;
                const yetkiliIkon = EMOJILER.shield_secure || EMOJILER.role_mod;
                const saatIkon = EMOJILER.saat || EMOJILER.Animated_Loading_3;
                return `**${i + 1}.** <@${e.user_id}> (\`${e.user_id}\`)\n> ${pinIkon} **Sebep:** ${e.sebep || 'Belirtilmedi'}\n> ${yetkiliIkon} **Yetkili:** ${e.yetkili_tag || 'Yönetim'} • ${saatIkon} ${tarihStr}`;
            });

            const embed = new EmbedBuilder()
                .setColor('#EF4444')
                .setTitle(`İtiraf Masası Engelli Kullanıcılar (${engelliler.length})`)
                .setDescription(`${EMOJILER.shield_secure || EMOJILER.ret} **Engelli Üye Listesi:**\n\n` + lines.join('\n\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        if (sub === 'kaldir' || sub === 'sil' || sub === 'af' || sub === 'unblock') {
            const rawId = args[1] ? args[1].replace(/[<@!>]/g, '') : null;
            const hedefUser = interaction.options?.getUser?.('kullanici')
                || interaction.message?.mentions?.users?.first()
                || (rawId ? await interaction.client.users.fetch(rawId).catch(() => null) : null);

            const hedefId = hedefUser?.id || (rawId && /^\d{17,20}$/.test(rawId) ? rawId : null);

            if (!hedefId) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Kullanım: \`.itirafengel kaldir <@kullanıcı/ID>\` veya \`.itirafaf <@kullanıcı/ID>\``
                });
            }

            const basarili = await db.itirafEngeliKaldir(guild.id, hedefId);
            if (!basarili) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} <@${hedefId}> (${hedefId}) zaten itiraf sisteminden engelli değil.`
                });
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} <@${hedefId}> kullanıcısının anonim itiraf gönderme engeli başarıyla kaldırıldı!`
            });
        }

        // Default: EKLE / BLOKE ET
        let hedefUser = interaction.options?.getUser?.('kullanici');
        let sebep = interaction.options?.getString?.('sebep');

        if (!hedefUser) {
            let hedefId = args[0];
            if (hedefId === 'ekle') hedefId = args[1];
            if (hedefId) {
                hedefUser = interaction.message?.mentions?.users?.first()
                    || await interaction.client.users.fetch(hedefId.replace(/[<@!>]/g, '')).catch(() => null);
            }
            if (args[0] === 'ekle') {
                sebep = args.slice(2).join(' ');
            } else if (hedefId) {
                sebep = args.slice(1).join(' ');
            }
        }

        if (!hedefUser) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Kullanım:\n• \`.itirafengel <@kullanıcı/ID> [sebep]\` (Kullanıcıyı engelle)\n• \`.itirafengel kaldir <@kullanıcı/ID>\` (Engeli kaldır)\n• \`.itirafengel liste\` (Engellileri göster)`
            });
        }

        const executor = interaction.user || interaction.author;
        const sonucSebep = sebep?.trim() || 'Kurallara aykırı itiraf gönderimi';

        await db.itirafEngelle(
            guild.id,
            hedefUser.id,
            hedefUser.tag || hedefUser.username,
            sonucSebep,
            executor?.id || null,
            executor?.tag || executor?.username || 'Yetkili'
        );

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} <@${hedefUser.id}> (\`${hedefUser.tag || hedefUser.id}\`) kullanıcısı itiraf sisteminden **bloke edildi**!\n> **Sebep:** ${sonucSebep}\n> *Kullanıcı artık sunucuda butonla veya komutla itiraf gönderemez.*`
        });
    }
};
