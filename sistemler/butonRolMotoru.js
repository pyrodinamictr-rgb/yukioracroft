'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

function stilBelirle(styleStr) {
    switch (styleStr?.toLowerCase()) {
        case 'secondary':
        case 'gri':
            return ButtonStyle.Secondary;
        case 'success':
        case 'yesil':
        case 'yeşil':
            return ButtonStyle.Success;
        case 'danger':
        case 'kirmizi':
        case 'kırmızı':
            return ButtonStyle.Danger;
        case 'primary':
        case 'mavi':
        default:
            return ButtonStyle.Primary;
    }
}

async function panelOlustur(guild, kanalId, baslik, aciklama, renk, roller) {
    const kanal = guild.channels.cache.get(kanalId) || await guild.channels.fetch(kanalId).catch(() => null);
    if (!kanal) throw new Error('Hedef metin kanalı bulunamadı.');

    const embed = new EmbedBuilder()
        .setColor(renk || '#8b5cf6')
        .setTitle(baslik || `${EMOJILER.roles || EMOJILER.parilti} Rol Seçim Masası`)
        .setDescription(aciklama || 'Aşağıdaki butonlara tıklayarak dilediğiniz rolleri üzerinize alabilir veya kaldırabilirsiniz.')
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    // Buton satırlarını oluştur (her satır en fazla 5 buton)
    const rows = [];
    let currentRow = new ActionRowBuilder();

    for (let i = 0; i < roller.length; i++) {
        const item = roller[i];
        const targetRole = guild.roles.cache.get(item.rolId);
        const labelText = item.label || targetRole?.name || 'Rol';

        const btn = new ButtonBuilder()
            .setCustomId(`btn_role_${item.rolId}`)
            .setLabel(labelText.slice(0, 80))
            .setStyle(stilBelirle(item.style));

        if (item.emoji) {
            try {
                btn.setEmoji(item.emoji);
            } catch {}
        }

        currentRow.addComponents(btn);

        if (currentRow.components.length === 5 || i === roller.length - 1) {
            rows.push(currentRow);
            currentRow = new ActionRowBuilder();
        }
    }

    const mesaj = await kanal.send({ embeds: [embed], components: rows });

    // Veritabanına kaydet
    await db.pool.execute(`
        INSERT INTO buton_rolleri (guild_id, kanal_id, mesaj_id, baslik, aciklama, renk, roller)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [guild.id, kanalId, mesaj.id, baslik, aciklama, renk || '#8b5cf6', JSON.stringify(roller)]);

    return { success: true, messageId: mesaj.id };
}

async function rolTiklamaIsle(interaction) {
    if (!interaction.isButton() || !interaction.customId.startsWith('btn_role_')) return false;

    const rolId = interaction.customId.replace('btn_role_', '');
    const guild = interaction.guild;
    const member = interaction.member;

    if (!guild || !member) return false;

    const targetRole = guild.roles.cache.get(rolId);
    if (!targetRole) {
        await interaction.reply({
            content: `${EMOJILER.ret} Bu role ait bilgi sunucuda bulunamadı veya silinmiş.`,
            ephemeral: true
        }).catch(() => null);
        return true;
    }

    // Botun yetkisini kontrol et
    const botMember = guild.members.me;
    if (botMember && targetRole.position >= botMember.roles.highest.position) {
        await interaction.reply({
            content: `${EMOJILER.ret} Bu rol botun rolünden daha yüksek olduğu için atanamıyor. Lütfen botun rolünü yukarı taşıyın.`,
            ephemeral: true
        }).catch(() => null);
        return true;
    }

    const hasRole = member.roles.cache.has(rolId);

    try {
        if (hasRole) {
            await member.roles.remove(rolId);
            await interaction.reply({
                content: `${EMOJILER.ret} <@&${rolId}> rolü üzerinizden başarıyla **alındı**.`,
                ephemeral: true
            });
        } else {
            await member.roles.add(rolId);
            await interaction.reply({
                content: `${EMOJILER.onay} <@&${rolId}> rolü üzerinize başarıyla **verildi**!`,
                ephemeral: true
            });
        }
        return true;
    } catch (err) {
        await interaction.reply({
            content: `${EMOJILER.ret} Rol işlemi gerçekleştirilemedi: \`${err.message}\``,
            ephemeral: true
        }).catch(() => null);
        return true;
    }
}

async function butonRolleriGetir(guildId) {
    const [rows] = await db.pool.execute(
        'SELECT * FROM buton_rolleri WHERE guild_id = ? ORDER BY olusturma_tarihi DESC',
        [guildId]
    );
    return rows;
}

async function butonRolSil(guildId, id) {
    const [result] = await db.pool.execute(
        'DELETE FROM buton_rolleri WHERE guild_id = ? AND id = ?',
        [guildId, id]
    );
    return result.affectedRows > 0;
}

module.exports = {
    panelOlustur,
    rolTiklamaIsle,
    butonRolleriGetir,
    butonRolSil
};
