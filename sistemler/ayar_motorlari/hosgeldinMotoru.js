const yanitSozlesmesi = require('../interactionGuvenligi.js');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType,
    EmbedBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');
const { hosgeldinAyarlariniNormallestir } = require('../rolAyarlari');
const otorolPaneli = require('./otorolPaneli');
const { guvenliEtkilesimYaniti } = require('../interactionGuvenligi.js');

function mesajModaliniOlustur(ayarlar) {
    const mesaj = new TextInputBuilder()
        .setCustomId('hg_mesaj')
        .setLabel('Karşılama metni ({uye}, {sunucu})')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(1900)
        .setValue((ayarlar.hosgeldin?.mesaj
            || 'Hoş geldin {uye}! **{sunucu}** ailesine katıldığın için mutluyuz.').slice(0, 1900));
    return new ModalBuilder()
        .setCustomId('ayar_modal_hg_mesaj')
        .setTitle('Karşılama Metni')
        .addComponents(new ActionRowBuilder().addComponents(mesaj));
}

async function hosgeldinSayfasiOlustur(interaction) {
    const ayarlar = await db.veriyiGetir(interaction.guildId);
    const hosgeldin = hosgeldinAyarlariniNormallestir(ayarlar);
    const kayitliJson = typeof ayarlar.gorsel_json?.hosgeldin === 'string'
        && ayarlar.gorsel_json.hosgeldin.trim().length > 0;
    const gorselAktif = ayarlar.gorsel_gorunumleri?.hosgeldin === 'gorsel';
    const embed = new EmbedBuilder()
        .setColor('#8B5CF6')
        .setTitle(`${EMOJILER.el_salla} Hoş Geldin & Otorol`)
        .setDescription([
            `**Kanal:** ${hosgeldin.kanalId ? `<#${hosgeldin.kanalId}>` : 'Ayarlanmadı'}`,
            `**Görünüm:** ${gorselAktif ? `${EMOJILER.parilti} Özel Görsel` : `${EMOJILER.kurallar} Embed`}`,
            `**Özel tasarım:** ${kayitliJson ? `${EMOJILER.onay} Özel JSON kayıtlı` : `${EMOJILER.parilti} Görsel Motoru üzerinden tasarlanabilir`}`,
            `**Üye otorolleri:** ${hosgeldin.uyeRolIds.length} rol`,
            `**Bot otorolleri:** ${hosgeldin.botRolIds.length} rol`,
            '',
            '**Karşılama metni:**',
            `\`${(hosgeldin.mesaj || 'Hoş geldin {uye}! {sunucu} ailesine katıldığın için mutluyuz.').slice(0, 500)}\``
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' });
    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('ayar_hg_mesaj_duzenle')
            .setLabel('Karşılama Metnini Düzenle')
            .setEmoji(btnEmoji(EMOJILER.duyuru))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId('ayar_hg_gorunum_degistir')
            .setLabel(`Görünüm: ${gorselAktif ? 'Özel Görsel' : 'Embed'}`)
            .setStyle(gorselAktif ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('ayar_hg_kanal_kapat')
            .setLabel('Kanalı Kapat')
            .setEmoji(btnEmoji(EMOJILER.cop))
            .setStyle(ButtonStyle.Danger)
            .setDisabled(!hosgeldin.kanalId),
        new ButtonBuilder()
            .setCustomId('ayar_ana_menuye_don')
            .setLabel('Ana Menü')
            .setEmoji(btnEmoji(EMOJILER.tac_teal))
            .setStyle(ButtonStyle.Secondary)
    );
    const kanal = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('ayar_hg_kanal')
            .setPlaceholder('Karşılama kanalını seçin')
            .addChannelTypes(ChannelType.GuildText)
    );
    const roller = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ayar_hg_otorol:uye:sayfa:0').setLabel('İnsan Otorollerini Yönet').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('ayar_hg_otorol:bot:sayfa:0').setLabel('Bot Otorollerini Yönet').setStyle(ButtonStyle.Secondary)
    );
    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: null,
        embeds: [embed],
        components: [butonlar, kanal, roller],
        attachments: []
    });
}

module.exports = {
    async altMenuyuGoster(interaction) {
        if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
        return hosgeldinSayfasiOlustur(interaction);
    },

    async etkilesimiIsle(interaction) {
        const id = interaction.customId;
        if (otorolPaneli.coz(id)) return otorolPaneli.etkilesimiIsle(interaction);
        if (id === 'ayar_hg_mesaj_duzenle') {
            const ayarlar = await db.veriyiGetir(interaction.guildId);
            return yanitSozlesmesi.modalGoster(interaction, mesajModaliniOlustur(ayarlar));
        }
        if (id === 'ayar_modal_hg_mesaj') {
            if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
            const mesaj = interaction.fields.getTextInputValue('hg_mesaj').trim();
            await db.ayarlariGuncelle(interaction.guildId, ayarlar => {
                ayarlar.hosgeldin ??= {};
                ayarlar.hosgeldin.mesaj = mesaj;
            });
            return hosgeldinSayfasiOlustur(interaction);
        }

        if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
        if (id === 'ayar_hg_ana_sayfa') return hosgeldinSayfasiOlustur(interaction);
        if (id === 'ayar_hg_gorunum_degistir') {
            const ayarlar = await db.veriyiGetir(interaction.guildId);
            const mevcutGorselAktif = ayarlar.gorsel_gorunumleri?.hosgeldin === 'gorsel';
            const gorseleGeciliyor = !mevcutGorselAktif;
            await db.ayarlariGuncelle(interaction.guildId, guncel => {
                guncel.gorsel_gorunumleri ??= { hosgeldin: 'embed', seviye_atlama: 'embed' };
                guncel.gorsel_gorunumleri.hosgeldin = gorseleGeciliyor ? 'gorsel' : 'embed';
            });
            return hosgeldinSayfasiOlustur(interaction);
        }
        if (id === 'ayar_hg_kanal') {
            const alan = 'kanalId';
            await db.ayarlariGuncelle(interaction.guildId, ayarlar => {
                ayarlar.hosgeldin ??= {};
                ayarlar.hosgeldin[alan] = interaction.values[0];
            });
            return hosgeldinSayfasiOlustur(interaction);
        }
        if (id === 'ayar_hg_kanal_kapat') {
            await db.ayarlariGuncelle(interaction.guildId, ayarlar => {
                ayarlar.hosgeldin ??= {};
                ayarlar.hosgeldin.kanalId = null;
            });
            return hosgeldinSayfasiOlustur(interaction);
        }
        return guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Bu hoş geldin ayarı etkileşimi artık geçerli değil.`,
            flags: 64
        });
    }
};

module.exports.mesajModaliniOlustur = mesajModaliniOlustur;
