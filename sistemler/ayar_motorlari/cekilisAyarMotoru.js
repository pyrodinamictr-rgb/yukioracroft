const yanitSozlesmesi = require('../interactionGuvenligi.js');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType,
    EmbedBuilder
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');

async function sayfaGoster(interaction, bildirim = '') {
    const ayarlar = await db.veriyiGetir(interaction.guildId);
    const [sayim] = await db.pool.execute(
        "SELECT COUNT(*) AS toplam FROM cekilisler WHERE guild_id = ? AND durum = 'aktif'",
        [interaction.guildId]
    );
    const embed = new EmbedBuilder()
        .setColor('#f59e0b')
        .setTitle(`${EMOJILER.cekilis} Çekiliş Yönetimi`)
        .setDescription(
            `${bildirim ? `${bildirim}\n\n` : ''}` +
            `**Merkezi kanal:** ${ayarlar.cekilis_kanali ? `<#${ayarlar.cekilis_kanali}>` : 'Ayarlanmamış; komutun kullanıldığı kanal'}\n` +
            `**Aktif çekiliş:** ${Number(sayim[0]?.toplam) || 0}\n\n` +
            'Çekilişleri `.cekilis baslat` komutuyla başlatabilir; bitirebilir, iptal edebilir veya yeniden çekebilirsiniz.'
        )
        .setFooter({ text: 'Yukiora Tech' });
    const kanalSecimi = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('ayar_cekilis_kanal')
            .setPlaceholder('Merkezi çekiliş kanalını seçin...')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    );
    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('ayar_cekilis_kanal_temizle')
            .setLabel('Kanalı Temizle')
            .setEmoji(btnEmoji(EMOJILER.cop))
            .setStyle(ButtonStyle.Danger)
            .setDisabled(!ayarlar.cekilis_kanali),
        new ButtonBuilder()
            .setCustomId('ayar_ana_menuye_don')
            .setLabel('Ana Menü')
            .setEmoji(btnEmoji(EMOJILER.tac_teal))
            .setStyle(ButtonStyle.Secondary)
    );
    const veri = { content: '', embeds: [embed], components: [kanalSecimi, butonlar] };
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, veri);
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, veri);
}

async function etkilesimiIsle(interaction) {
    if (interaction.customId === 'ayar_cekilis_ana') return sayfaGoster(interaction);
    if (interaction.customId === 'ayar_cekilis_kanal') {
        const kanalId = interaction.values[0];
        await db.ayarlariGuncelle(interaction.guildId, ayarlar => {
            ayarlar.cekilis_kanali = kanalId;
        });
        return sayfaGoster(interaction, `${EMOJILER.onay} Merkezi çekiliş kanalı <#${kanalId}> olarak ayarlandı.`);
    }
    if (interaction.customId === 'ayar_cekilis_kanal_temizle') {
        await db.ayarlariGuncelle(interaction.guildId, ayarlar => {
            ayarlar.cekilis_kanali = null;
        });
        return sayfaGoster(interaction, `${EMOJILER.onay} Merkezi çekiliş kanalı temizlendi.`);
    }
}

module.exports = { sayfaGoster, etkilesimiIsle };
