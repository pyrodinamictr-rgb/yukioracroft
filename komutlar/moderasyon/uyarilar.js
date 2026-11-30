'use strict';
const { EMOJILER } = require('../../sistemler/emojiler.js');

const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../../sistemler/veritabani.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('uyarilar')
        .setDescription('Bir kullanıcının ceza rehberi uyarı geçmişini listeler.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kisi')
                .setDescription('Uyarıları görüntülenecek kişi (boş bırakılırsa kendiniz).')
                .setRequired(false)),

    async execute(interaction) {
        // Hedef kullanıcıyı belirle (Slash veya Prefix)
        let hedef = null;
        if (typeof interaction.options?.getUser === 'function') {
            hedef = interaction.options.getUser('kisi');
        }
        if (!hedef) {
            const rawArgs = interaction.options?.args || interaction.args || [];
            if (rawArgs[0]) {
                const temizId = rawArgs[0].replace(/[<@!>]/g, '');
                hedef = interaction.guild?.members?.cache?.get(temizId)?.user
                    || interaction.client.users.cache.get(temizId)
                    || await interaction.client.users.fetch(temizId).catch(() => null);
            }
        }
        hedef = hedef || interaction.user || interaction.author;

        // Yetki kontrolü (kendi uyarılarına herkes bakabilir, başkasına bakmak yetki ister)
        const yetkisiVar = interaction.member?.permissions?.has(PermissionFlagsBits.ModerateMembers)
            || interaction.member?.permissions?.has(PermissionFlagsBits.ManageMessages)
            || interaction.member?.permissions?.has(PermissionFlagsBits.Administrator)
            || interaction.member?.id === interaction.guild?.ownerId;

        if (!yetkisiVar && interaction.user?.id !== hedef.id) {
            const retMsg = {
                content: `${EMOJILER.uyari || '⚠️'} Başka bir üyenin uyarı geçmişini incelemek için moderasyon yetkisine sahip olmalısınız.`,
                flags: 64
            };
            if (interaction.reply && !interaction.replied) return await interaction.reply(retMsg);
            return yanitSozlesmesi.yanitiDuzenle(interaction, retMsg);
        }

        const [kayitlar] = await db.pool.query(
            "SELECT id, yetkili_id, sebep, tarih FROM kullanici_sicil WHERE guild_id = ? AND user_id = ? AND ceza_turu = 'uyari' ORDER BY id DESC LIMIT 15",
            [interaction.guild.id, hedef.id]
        ).catch(() => [[]]);

        if (!kayitlar || kayitlar.length === 0) {
            const temizMsg = {
                content: `${EMOJILER.uyari || '⚠️'} **${hedef.username || hedef.tag || hedef.id}** kullanıcısının aktif veya geçmiş hiçbir resmi uyarısı bulunmuyor!`,
                flags: interaction.user?.id === hedef.id ? 64 : 0
            };
            if (interaction.reply && !interaction.replied) return await interaction.reply(temizMsg);
            return yanitSozlesmesi.yanitiDuzenle(interaction, temizMsg);
        }

        const liste = kayitlar.map((k, index) => {
            const zaman = new Date(k.tarih).getTime();
            const tarih = Number.isFinite(zaman) ? `<t:${Math.floor(zaman / 1000)}:R>` : 'Bilinmiyor';
            const yetkili = /^\d{16,22}$/.test(k.yetkili_id) ? `<@${k.yetkili_id}>` : `\`${k.yetkili_id || 'Sistem'}\``;
            return `\`#${k.id}\` **${index + 1}. Uyarı** • ${tarih}\n> **Yetkili:** ${yetkili}\n> **Sebep:** \`${String(k.sebep || 'Belirtilmedi').slice(0, 150)}\``;
        }).join('\n\n');

        const embed = new EmbedBuilder()
            .setColor('#e67e22')
            .setTitle(`${EMOJILER.uyari || '⚠️'} ${hedef.tag || hedef.username} • Uyarı Geçmişi`)
            .setDescription(`• Toplam Uyarı Kaydı: **${kayitlar.length}**\n\n${liste}`)
            .setFooter({ text: 'Yukiora Moderasyon • .uyarılar' })
            .setTimestamp();

        const avatar = hedef.displayAvatarURL?.({ extension: 'png', size: 256 });
        if (avatar) embed.setThumbnail(avatar);

        const payload = { embeds: [embed] };
        if (interaction.reply && !interaction.replied) return await interaction.reply(payload);
        return yanitSozlesmesi.yanitiDuzenle(interaction, payload);
    }
};
