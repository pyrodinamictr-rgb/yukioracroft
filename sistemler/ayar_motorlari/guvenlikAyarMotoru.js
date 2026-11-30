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
const { autoModYonet } = require('../otoMod.js');
const { KORUMA_TANIMLARI } = require('../guvenlikMotoru.js');

const KORUMA_TURLERI = Object.keys(KORUMA_TANIMLARI);

function korumaYapisiniHazirla(ayarlar) {
    ayarlar.korumalar ??= {};
    for (const tur of KORUMA_TURLERI) {
        ayarlar.korumalar[tur] ??= { aktif: false, muaf: [] };
        ayarlar.korumalar[tur].aktif = ayarlar.korumalar[tur].aktif === true;
        if (!Array.isArray(ayarlar.korumalar[tur].muaf)) ayarlar.korumalar[tur].muaf = [];
    }
}

async function autoModuEsitle(guild, ayarlar) {
    const kufur = ayarlar.korumalar?.kufur || { aktif: false, muaf: [] };
    await autoModYonet(guild, kufur.aktif, ayarlar.yasakliKelimeler || [], kufur.muaf || []);
}

async function sayfaGoster(interaction, seciliTur = 'spam', bildirim = '') {
    const ayarlar = await db.veriyiGetir(interaction.guildId);
    korumaYapisiniHazirla(ayarlar);
    const tur = KORUMA_TANIMLARI[seciliTur] ? seciliTur : 'spam';
    const seciliAyar = ayarlar.korumalar[tur];
    const durumSatirlari = KORUMA_TURLERI.map(korumaTuru => {
        const tanim = KORUMA_TANIMLARI[korumaTuru];
        const koruma = ayarlar.korumalar[korumaTuru];
        return `${tanim.emoji} **${tanim.etiket}:** ${koruma.aktif ? `${EMOJILER.aktif} Açık` : `${EMOJILER.kapali} Kapalı`} • ${koruma.muaf.length} muaf kanal`;
    });

    const embed = new EmbedBuilder()
        .setColor('#e67e22')
        .setTitle(`${EMOJILER.kalkan} Koruma Sistemleri`)
        .setDescription(
            `${bildirim ? `${bildirim}\n\n` : ''}`
            + 'Her koruma bağımsız çalışır. Muaf listedeki kanal ve alt thread’lerinde ilgili kontrol uygulanmaz.\n\n'
            + durumSatirlari.join('\n')
            + `\n\n**Muaf kanalları düzenlenen koruma:** ${KORUMA_TANIMLARI[tur].etiket}`
        );

    const toggleSatiri = new ActionRowBuilder().addComponents(
        KORUMA_TURLERI.map(korumaTuru => {
            const tanim = KORUMA_TANIMLARI[korumaTuru];
            const aktif = ayarlar.korumalar[korumaTuru].aktif;
            return new ButtonBuilder()
                .setCustomId(`ayar_koruma_toggle:${korumaTuru}`)
                .setLabel(tanim.etiket)
                .setEmoji(btnEmoji(tanim.emoji))
                .setStyle(aktif ? ButtonStyle.Success : ButtonStyle.Danger);
        })
    );
    const kategoriSecimi = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ayar_koruma_kategori')
            .setPlaceholder('Muaf kanalları yönetilecek korumayı seçin...')
            .addOptions(KORUMA_TURLERI.map(korumaTuru => ({
                label: KORUMA_TANIMLARI[korumaTuru].etiket,
                emoji: btnEmoji(KORUMA_TANIMLARI[korumaTuru].emoji),
                value: korumaTuru,
                default: korumaTuru === tur
            })))
    );
    const muafKanallar = seciliAyar.muaf.filter(kanalId => interaction.guild.channels.cache.has(kanalId));
    const kanalMenusu = new ChannelSelectMenuBuilder()
        .setCustomId(`ayar_koruma_muaf:${tur}`)
        .setPlaceholder(`${KORUMA_TANIMLARI[tur].etiket} için muaf kanalları seçin...`)
        .setMinValues(0)
        .setMaxValues(25)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum);
    if (muafKanallar.length) kanalMenusu.setDefaultChannels(muafKanallar);

    const kanalSatiri = new ActionRowBuilder().addComponents(kanalMenusu);
    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ayar_koruma_muaf_temizle:${tur}`)
            .setLabel('Muaf Listeyi Temizle')
            .setStyle(ButtonStyle.Danger)
            .setDisabled(seciliAyar.muaf.length === 0),
        new ButtonBuilder()
            .setCustomId('ayar_moderasyon_geri')
            .setLabel('Moderasyona Dön')
            .setEmoji(btnEmoji(EMOJILER.sol_ok))
            .setStyle(ButtonStyle.Secondary)
    );
    const mesaj = { content: '', embeds: [embed], components: [toggleSatiri, kategoriSecimi, kanalSatiri, butonlar] };
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesaj);
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesaj);
}

async function etkilesimiIsle(interaction) {
    if (interaction.customId === 'ayar_koruma_ana') return sayfaGoster(interaction);
    if (interaction.customId === 'ayar_koruma_kategori' && interaction.isStringSelectMenu()) {
        return sayfaGoster(interaction, interaction.values[0]);
    }

    if (interaction.customId.startsWith('ayar_koruma_toggle:')) {
        const tur = interaction.customId.split(':')[1];
        if (!KORUMA_TANIMLARI[tur]) return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçersiz koruma türü.`, flags: 64 });
        if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
        const ayarlar = await db.ayarlariGuncelle(interaction.guildId, guncel => {
            korumaYapisiniHazirla(guncel);
            guncel.korumalar[tur].aktif = !guncel.korumalar[tur].aktif;
            return guncel;
        });
        if (tur === 'kufur') await autoModuEsitle(interaction.guild, ayarlar);
        return sayfaGoster(interaction, tur, `${EMOJILER.onay} ${KORUMA_TANIMLARI[tur].etiket} koruması güncellendi.`);
    }

    if (interaction.customId.startsWith('ayar_koruma_muaf:') && interaction.isChannelSelectMenu()) {
        const tur = interaction.customId.split(':')[1];
        if (!KORUMA_TANIMLARI[tur]) return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçersiz koruma türü.`, flags: 64 });
        if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
        const ayarlar = await db.ayarlariGuncelle(interaction.guildId, guncel => {
            korumaYapisiniHazirla(guncel);
            guncel.korumalar[tur].muaf = [...new Set(interaction.values)].slice(0, 25);
            return guncel;
        });
        if (tur === 'kufur') await autoModuEsitle(interaction.guild, ayarlar);
        return sayfaGoster(interaction, tur, `${EMOJILER.onay} Muaf kanal listesi güncellendi.`);
    }

    if (interaction.customId.startsWith('ayar_koruma_muaf_temizle:')) {
        const tur = interaction.customId.split(':')[1];
        if (!KORUMA_TANIMLARI[tur]) return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçersiz koruma türü.`, flags: 64 });
        if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
        const ayarlar = await db.ayarlariGuncelle(interaction.guildId, guncel => {
            korumaYapisiniHazirla(guncel);
            guncel.korumalar[tur].muaf = [];
            return guncel;
        });
        if (tur === 'kufur') await autoModuEsitle(interaction.guild, ayarlar);
        return sayfaGoster(interaction, tur, `${EMOJILER.onay} Muaf kanal listesi temizlendi.`);
    }
    return guvenliEtkilesimYaniti(interaction, {
        content: `${EMOJILER.ret} Bu güvenlik ayarı etkileşimi artık geçerli değil.`,
        flags: 64
    });
}

module.exports = { sayfaGoster, etkilesimiIsle, korumaYapisiniHazirla };
