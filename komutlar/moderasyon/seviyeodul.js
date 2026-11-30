'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('seviyeodul')
        .setDescription('ProBot tarzı seviye atlama rol ödüllerini yönetir.')
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Belirli bir seviyeye ulaşıldığında verilecek rolü tanımlayın.')
                .addIntegerOption(opt => opt.setName('seviye').setDescription('Gereken seviye (örn: 5, 10, 20)').setRequired(true).setMinValue(1))
                .addRoleOption(opt => opt.setName('rol').setDescription('Verilecek rol').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Mevcut bir seviye rol ödülünü kaldırın.')
                .addIntegerOption(opt => opt.setName('seviye').setDescription('Seviye').setRequired(true).setMinValue(1))
                .addRoleOption(opt => opt.setName('rol').setDescription('Kaldırılacak rol').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Tüm seviye rol ödüllerini listeleyin.')
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = interaction.user.id === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        const sub = interaction.options.getSubcommand?.() || interaction.args?.[0] || 'liste';

        if (sub === 'ekle') {
            let tur = 'chat';
            let seviye = null;
            let rol = null;
            let gerekenXp = 0;

            const arg1 = interaction.args?.[1]?.toLowerCase();
            if (arg1 === 'chat' || arg1 === 'ses' || arg1 === 'voice' || arg1 === 'metin') {
                tur = (arg1 === 'ses' || arg1 === 'voice') ? 'ses' : 'chat';
                seviye = parseInt(interaction.args?.[2], 10);
                rol = interaction.message?.mentions?.roles?.first() || guild.roles.cache.get(interaction.args?.[3]?.replace(/[<@&>]/g, ''));
                gerekenXp = parseInt(interaction.args?.[4], 10) || 0;
            } else {
                seviye = parseInt(interaction.args?.[1], 10);
                rol = interaction.message?.mentions?.roles?.first() || guild.roles.cache.get(interaction.args?.[2]?.replace(/[<@&>]/g, ''));
                gerekenXp = parseInt(interaction.args?.[3], 10) || 0;
            }

            if (!seviye || !rol) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Kullanım:\n• \`.seviyeodul ekle chat <seviye> <@rol> [gereken_xp]\` (Chat Seviye Rolü)\n• \`.seviyeodul ekle ses <seviye> <@rol> [gereken_xp]\` (Ses Seviye Rolü)`
                });
            }

            try {
                await db.pool.execute(`
                    INSERT INTO seviye_rol_odulleri (guild_id, seviye, rol_id, gereken_xp, tur)
                    VALUES (?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        gereken_xp = VALUES(gereken_xp)
                `, [guild.id, seviye, rol.id, gerekenXp, tur]);

                // sunucu_ayarlari seviye.oduller senkronu
                const guncelAyarlar = await db.veriyiGetir(guild.id);
                if (!guncelAyarlar.seviye) guncelAyarlar.seviye = {};
                if (!Array.isArray(guncelAyarlar.seviye.oduller)) guncelAyarlar.seviye.oduller = [];

                const idx = guncelAyarlar.seviye.oduller.findIndex(o => o.seviye === seviye && o.rolId === rol.id && (o.tur || 'chat') === tur);
                if (idx !== -1) {
                    guncelAyarlar.seviye.oduller[idx].gerekenXp = gerekenXp;
                    guncelAyarlar.seviye.oduller[idx].tur = tur;
                } else {
                    guncelAyarlar.seviye.oduller.push({ seviye, rolId: rol.id, gerekenXp, tur });
                }
                await db.veriyiKaydet(guild.id, guncelAyarlar);

                const turEtiketi = tur === 'ses' ? `${EMOJILER.ses || EMOJILER.ses_kulaklik} Ses` : `${EMOJILER.chat || EMOJILER.duyuru} Chat`;
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} ${turEtiketi} Seviye **${seviye}** ödülü olarak <@&${rol.id}> rolü (${gerekenXp > 0 ? `${gerekenXp.toLocaleString('tr-TR')} XP` : 'Standart Eşik'}) başarıyla tanımlandı!`
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Ödül eklenemedi: ${err.message}`
                });
            }
        }

        if (sub === 'sil') {
            let tur = null;
            let seviye = null;
            let rol = null;

            const arg1 = interaction.args?.[1]?.toLowerCase();
            if (arg1 === 'chat' || arg1 === 'ses' || arg1 === 'voice') {
                tur = (arg1 === 'ses' || arg1 === 'voice') ? 'ses' : 'chat';
                seviye = parseInt(interaction.args?.[2], 10);
                rol = interaction.message?.mentions?.roles?.first() || guild.roles.cache.get(interaction.args?.[3]?.replace(/[<@&>]/g, ''));
            } else {
                seviye = parseInt(interaction.args?.[1], 10);
                rol = interaction.message?.mentions?.roles?.first() || guild.roles.cache.get(interaction.args?.[2]?.replace(/[<@&>]/g, ''));
            }

            if (!seviye || !rol) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Kullanım: \`.seviyeodul sil [chat/ses] <seviye> <@rol>\``
                });
            }

            if (tur) {
                await db.pool.execute(
                    'DELETE FROM seviye_rol_odulleri WHERE guild_id = ? AND seviye = ? AND rol_id = ? AND tur = ?',
                    [guild.id, seviye, rol.id, tur]
                );
            } else {
                await db.pool.execute(
                    'DELETE FROM seviye_rol_odulleri WHERE guild_id = ? AND seviye = ? AND rol_id = ?',
                    [guild.id, seviye, rol.id]
                );
            }

            // sunucu_ayarlari senkronu
            const guncelAyarlar = await db.veriyiGetir(guild.id);
            if (guncelAyarlar.seviye && Array.isArray(guncelAyarlar.seviye.oduller)) {
                guncelAyarlar.seviye.oduller = guncelAyarlar.seviye.oduller.filter(o => {
                    const match = o.seviye === seviye && o.rolId === rol.id;
                    return tur ? !(match && (o.tur || 'chat') === tur) : !match;
                });
                await db.veriyiKaydet(guild.id, guncelAyarlar);
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Seviye **${seviye}** için tanımlı <@&${rol.id}> rol ödülü kaldırıldı.`
            });
        }

        // Liste
        const [rows] = await db.pool.execute(
            'SELECT * FROM seviye_rol_odulleri WHERE guild_id = ? ORDER BY tur ASC, seviye ASC',
            [guild.id]
        );

        if (rows.length === 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.bilgi} Bu sunucuda tanımlı seviye rol ödülü bulunmuyor.\n• Chat için: \`.seviyeodul ekle chat <seviye> <@rol>\`\n• Ses için: \`.seviyeodul ekle ses <seviye> <@rol>\``
            });
        }

        const chatRows = rows.filter(r => (r.tur || 'chat') === 'chat');
        const sesRows = rows.filter(r => r.tur === 'ses');

        const embed = new EmbedBuilder()
            .setColor('#10b981')
            .setTitle(`${EMOJILER.kupa} ${guild.name} • Seviye Rol Ödülleri (${rows.length})`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        if (chatRows.length > 0) {
            const chatLines = chatRows.map(r => {
                const xpStr = Number(r.gereken_xp) > 0 ? ` • \`${Number(r.gereken_xp).toLocaleString('tr-TR')} XP\`` : '';
                return `• **Seviye ${r.seviye}:** <@&${r.rol_id}>${xpStr}`;
            });
            embed.addFields({ name: `${EMOJILER.chat || EMOJILER.duyuru} Chat (Metin) Seviye Rolleri`, value: chatLines.join('\n'), inline: false });
        }

        if (sesRows.length > 0) {
            const sesLines = sesRows.map(r => {
                const xpStr = Number(r.gereken_xp) > 0 ? ` • \`${Number(r.gereken_xp).toLocaleString('tr-TR')} XP\`` : '';
                return `• **Seviye ${r.seviye}:** <@&${r.rol_id}>${xpStr}`;
            });
            embed.addFields({ name: `${EMOJILER.ses || EMOJILER.ses_kulaklik} Sesli Sohbet (Voice) Seviye Rolleri`, value: sesLines.join('\n'), inline: false });
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
