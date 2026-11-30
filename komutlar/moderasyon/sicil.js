'use strict';

const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const sicilMotoru = require('../../sistemler/sicilMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sicil')
        .setDescription('Bir kullanıcının sunucudaki resmi sicil ve ceza kayıtlarını gösterir.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kisi')
                .setDescription('Sicili görüntülenecek kişi (boş bırakılırsa kendiniz).')
                .setRequired(false)),

    async execute(interaction) {
        // Hedef kullanıcıyı hem Slash hem de Prefix (.sicil @kisi / .sicil ID) üzerinden çözümle
        let hedef = null;
        if (typeof interaction.options?.getUser === 'function') {
            hedef = interaction.options.getUser('kisi');
        }
        if (!hedef) {
            const rawArgs = interaction.options?.args || [];
            if (rawArgs[0]) {
                const temizId = rawArgs[0].replace(/[<@!>]/g, '');
                hedef = interaction.guild?.members?.cache?.get(temizId)?.user
                    || interaction.client.users.cache.get(temizId)
                    || await interaction.client.users.fetch(temizId).catch(() => null);
            }
        }
        hedef = hedef || interaction.user;

        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        const yetkiliRol = ayarlar.affetYetkiliRol || ayarlar.yetkiliRolId;
        const yetkisiVar = interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)
            || interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)
            || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        const roluVar = yetkiliRol && interaction.member.roles.cache.has(yetkiliRol);

        // Kendi siciline herkes bakabilir; başkalarınınkine yalnızca moderatörler bakabilir
        if (!yetkisiVar && !roluVar && interaction.user.id !== hedef.id) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Başka bir üyenin sicil dosyasını incelemek için moderasyon yetkisine sahip olmalısınız.`,
                flags: 64
            });
        }

        // Kullanıcı sicil tablosundan kayıtları çek
        const kayitlar = await sicilMotoru.sicilKayitlariniGetir(interaction.guild.id, hedef.id);

        if (kayitlar.length === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.onay} **${hedef.username}** kullanıcısının bu sunucudaki sicil kaydı tertemiz! (0 Ceza)`,
                flags: interaction.user.id === hedef.id ? 64 : 0
            });
        }

        const turEtiket = (tur) => {
            const t = String(tur || '').toLowerCase();
            if (t.includes('ban')) return `${EMOJILER.ret || ''} Ban (Yasaklama)`;
            if (t.includes('timeout') || t.includes('sustur') || t.includes('mute')) return `${EMOJILER.ses || ''} Susturma (Timeout)`;
            if (t.includes('kick') || t.includes('atıl')) return `${EMOJILER.ret || ''} Sunucudan Atılma`;
            if (t.includes('unban')) return `${EMOJILER.onay || ''} Yasak Kaldırma`;
            return `${EMOJILER.uyari || ''} Resmi Uyarı`;
        };

        const liste = kayitlar.slice(0, 15).map((k) => {
            const zaman = new Date(k.tarih).getTime();
            const tarih = Number.isFinite(zaman) ? `<t:${Math.floor(zaman / 1000)}:R>` : 'Bilinmiyor';
            const yetkili = /^\d{16,22}$/.test(k.yetkili_id) ? `<@${k.yetkili_id}>` : `\`${k.yetkili_id || 'Sistem'}\``;
            return `\`#${k.id}\` **${turEtiket(k.ceza_turu)}** • ${tarih}\n> **Yetkili:** ${yetkili}\n> **Sebep:** \`${String(k.sebep || 'Belirtilmedi').slice(0, 150)}\``;
        }).join('\n\n');

        const embed = new EmbedBuilder()
            .setColor('#f39c12')
            .setAuthor({
                name: `${hedef.tag || hedef.username} • Resmi Sicil Dosyası`,
                iconURL: hedef.displayAvatarURL({ extension: 'png', size: 256 })
            })
            .setTitle(`${EMOJILER.kalkan || ''} Sicil & Disiplin Geçmişi (${kayitlar.length} Kayıt)`)
            .setDescription([
                `Sunucumuzda <@${hedef.id}> adına kayıtlı ceza ve yaptırımlar aşağıda listelenmiştir:\n`,
                liste,
                '',
                `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
                `*Ceza affetmek için: \`.affet @${hedef.username} [Ceza_ID]\` veya Web Dashboard kullanabilirsiniz.*`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            embeds: [embed],
            flags: interaction.user.id === hedef.id ? 64 : 0
        });
    }
};
