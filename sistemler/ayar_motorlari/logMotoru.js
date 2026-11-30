const yanitSozlesmesi = require('../interactionGuvenligi.js');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType,
    EmbedBuilder,
    StringSelectMenuBuilder
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');
const { guvenliEtkilesimYaniti } = require('../interactionGuvenligi.js');
const { LOG_KATEGORILERI } = require('../logMotoru.js');

function logYapisiniHazirla(ayarlar) {
    ayarlar.log_kanallari ??= {};
    for (const [kategori, tanim] of Object.entries(LOG_KATEGORILERI)) {
        ayarlar.log_kanallari[kategori] ??= {};
        for (const tur of Object.keys(tanim.turler)) {
            if (typeof ayarlar.log_kanallari[kategori][tur] !== 'string') {
                ayarlar.log_kanallari[kategori][tur] = null;
            }
        }
    }
}

function kategoriSecimSatiri(seciliKategori = null) {
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ayar_log_kategori')
            .setPlaceholder('Yönetilecek log kategorisini seçin...')
            .addOptions(Object.entries(LOG_KATEGORILERI).map(([kategori, tanim]) => ({
                label: tanim.etiket,
                value: kategori,
                emoji: btnEmoji(tanim.emoji),
                default: kategori === seciliKategori
            })))
    );
}

async function anaSayfaGoster(interaction, bildirim = '') {
    const ayarlar = await db.veriyiGetir(interaction.guildId);
    logYapisiniHazirla(ayarlar);
    const ozet = Object.entries(LOG_KATEGORILERI).map(([kategori, tanim]) => {
        const kanallar = Object.values(ayarlar.log_kanallari[kategori]);
        return `${tanim.emoji} **${tanim.etiket}:** ${kanallar.filter(Boolean).length}/${kanallar.length} kanal ayarlı`;
    }).join('\n');
    const embed = new EmbedBuilder()
        .setColor('#5865f2')
        .setTitle(`${EMOJILER.kurallar} Log Yönetimi`)
        .setDescription(
            `${bildirim ? `${bildirim}\n\n` : ''}`
            + 'Önce bir kategori seçin; sonraki sayfada her olay türü için bağımsız log kanalı atayın.\n\n'
            + ozet
        );
    const geri = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('ayar_ana_menuye_don')
            .setLabel('Ana Menü')
            .setEmoji(btnEmoji(EMOJILER.tac_teal))
            .setStyle(ButtonStyle.Secondary)
    );
    const mesaj = { content: '', embeds: [embed], components: [kategoriSecimSatiri(), geri] };
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesaj);
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesaj);
}

async function kategoriSayfasiGoster(interaction, kategori, bildirim = '', moderasyonSayfasi = 'loglar') {
    const tanim = LOG_KATEGORILERI[kategori];
    if (!tanim) return anaSayfaGoster(interaction);
    const ayarlar = await db.veriyiGetir(interaction.guildId);
    logYapisiniHazirla(ayarlar);
    const mevcut = ayarlar.log_kanallari[kategori];
    const embed = new EmbedBuilder()
        .setColor('#3498db')
        .setTitle(`${tanim.emoji} ${tanim.etiket}`)
        .setDescription(
            `${bildirim ? `${bildirim}\n\n` : ''}`
            + Object.entries(tanim.turler).map(([tur, etiket]) =>
                `**${etiket}:** ${mevcut[tur] ? `<#${mevcut[tur]}>` : 'Ayarlanmamış'}`
            ).join('\n')
            + '\n\nBir menüdeki seçimi kaldırarak ilgili log kanalını temizleyebilirsiniz.'
        );
    const gorunenTurler = Object.entries(tanim.turler).filter(([tur]) => {
        if (kategori !== 'moderasyon') return true;
        return moderasyonSayfasi === 'duyuru' ? tur === 'kamusal_duyuru' : tur !== 'kamusal_duyuru';
    });
    const kanalSatirlari = gorunenTurler.map(([tur, etiket]) => {
        const menu = new ChannelSelectMenuBuilder()
            .setCustomId(`ayar_log_kanal:${kategori}:${tur}`)
            .setPlaceholder(`${etiket} kanalını seçin...`)
            .setMinValues(0)
            .setMaxValues(1)
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);
        if (mevcut[tur] && interaction.guild.channels.cache.has(mevcut[tur])) {
            menu.setDefaultChannels(mevcut[tur]);
        }
        return new ActionRowBuilder().addComponents(menu);
    });
    const geri = new ActionRowBuilder();
    if (kategori === 'moderasyon') {
        geri.addComponents(
            new ButtonBuilder()
                .setCustomId(moderasyonSayfasi === 'duyuru' ? 'ayar_log_moderasyon_loglar' : 'ayar_log_moderasyon_duyuru')
                .setLabel(moderasyonSayfasi === 'duyuru' ? 'Moderasyon Logları' : 'Duyuru Kanalı')
                .setEmoji(btnEmoji(moderasyonSayfasi === 'duyuru' ? EMOJILER.sol_ok : EMOJILER.duyuru))
                .setStyle(moderasyonSayfasi === 'duyuru' ? ButtonStyle.Secondary : ButtonStyle.Primary)
        );
    }
    geri.addComponents(
        new ButtonBuilder()
            .setCustomId('ayar_log_ana_sayfa')
            .setLabel('Log Kategorilerine Dön')
            .setEmoji(btnEmoji(EMOJILER.sol_ok))
            .setStyle(ButtonStyle.Secondary)
    );
    const mesaj = { content: '', embeds: [embed], components: [...kanalSatirlari, geri] };
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesaj);
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesaj);
}

async function etkilesimiIsle(interaction) {
    if (interaction.customId === 'ayar_log_ana_sayfa') return anaSayfaGoster(interaction);
    if (interaction.customId === 'ayar_log_moderasyon_duyuru') {
        return kategoriSayfasiGoster(interaction, 'moderasyon', '', 'duyuru');
    }
    if (interaction.customId === 'ayar_log_moderasyon_loglar') {
        return kategoriSayfasiGoster(interaction, 'moderasyon');
    }
    if (interaction.customId === 'ayar_log_kategori' && interaction.isStringSelectMenu()) {
        return kategoriSayfasiGoster(interaction, interaction.values[0]);
    }
    if (interaction.customId.startsWith('ayar_log_kanal:') && interaction.isChannelSelectMenu()) {
        const [, kategori, tur] = interaction.customId.split(':');
        if (!LOG_KATEGORILERI[kategori]?.turler?.[tur]) {
            return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçersiz log türü seçildi.`, flags: 64 });
        }
        if (!interaction.deferred && !interaction.replied) {
            await yanitSozlesmesi.ackDogrula(interaction);
        }
        const kanalId = interaction.values[0] || null;
        await db.ayarlariGuncelle(interaction.guildId, ayarlar => {
            logYapisiniHazirla(ayarlar);
            ayarlar.log_kanallari[kategori][tur] = kanalId;
        });
        return kategoriSayfasiGoster(
            interaction,
            kategori,
            kanalId ? `${EMOJILER.onay} **${LOG_KATEGORILERI[kategori].turler[tur]}** kanalı güncellendi.` : `${EMOJILER.onay} Log kanalı temizlendi.`,
            kategori === 'moderasyon' && tur === 'kamusal_duyuru' ? 'duyuru' : 'loglar'
        );
    }
    return guvenliEtkilesimYaniti(interaction, {
        content: `${EMOJILER.ret} Bu log ayarı etkileşimi artık geçerli değil.`,
        flags: 64
    });
}

module.exports = {
    anaSayfaGoster,
    kategoriSayfasiGoster,
    etkilesimiIsle,
    logYapisiniHazirla
};
