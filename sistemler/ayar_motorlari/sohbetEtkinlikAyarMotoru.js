const yanitSozlesmesi = require('../interactionGuvenligi.js');
const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../yonetimYetkisi.js');
const { guvenliEtkilesimYaniti } = require('../interactionGuvenligi.js');

function safeButton(id, label, emoji, style, disabled = false) {
    const btn = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
    const parsed = btnEmoji(emoji);
    if (parsed) btn.setEmoji(parsed);
    return btn;
}

async function sayfaOlustur(interaction, deferred = false) {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);
    const durum = ayarlar.sohbet_etkinlik_durum ? `${EMOJILER.aktif} Aktif` : `${EMOJILER.kapali} Kapalı`;
    const kanal = ayarlar.sohbet_etkinlik_kanal
        ? `<#${ayarlar.sohbet_etkinlik_kanal}>`
        : `${EMOJILER.ret} Ayarlanmamış`;

    const embed = new EmbedBuilder()
        .setColor(ayarlar.sohbet_etkinlik_durum ? '#22c55e' : '#2b2d31')
        .setTitle(`${EMOJILER.tac_neon} Sohbet Etkinlikleri`)
        .setDescription(
            `Sohbette belirli aralıklarla Şifre Kırıcı veya Görsel Şifre etkinliği başlatır.\n\n` +
            `**${EMOJILER.mavi_ates} Sistem Durumu:** ${durum}\n` +
            `**${EMOJILER.duyuru} Etkinlik Kanalı:** ${kanal}\n` +
            `**${EMOJILER.kum_saati} Döngü Süresi:** ${ayarlar.sohbet_etkinlik_sure} dakika\n` +
            `**${EMOJILER.para} Kazanan Ödülü:** ${EMOJILER.altin} ${Number(ayarlar.sohbet_etkinlik_odul).toLocaleString('tr-TR')}`
        )
        .setFooter({ text: 'Yukiora Tech' });

    const butonlar = new ActionRowBuilder().addComponents(
        safeButton(
            'ayar_etkinlik_durum',
            ayarlar.sohbet_etkinlik_durum ? 'Sistemi Kapat' : 'Sistemi Aç',
            ayarlar.sohbet_etkinlik_durum ? EMOJILER.kapali : EMOJILER.aktif,
            ayarlar.sohbet_etkinlik_durum ? ButtonStyle.Danger : ButtonStyle.Success
        ),
        safeButton('ayar_etkinlik_degerler', 'Süre ve Ödül', EMOJILER.kum_saati || EMOJILER.yukleniyor, ButtonStyle.Primary),
        safeButton('ayar_etkinlik_kanal_temizle', 'Kanalı Temizle', EMOJILER.cop, ButtonStyle.Danger, !ayarlar.sohbet_etkinlik_kanal),
        safeButton('ayar_ana_menuye_don', 'Ana Menü', EMOJILER.tac_teal, ButtonStyle.Secondary)
    );

    const kanalSecimi = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('ayar_etkinlik_kanal')
            .setPlaceholder('Etkinlik kanalını seçin...')
            .addChannelTypes(ChannelType.GuildText)
    );

    const mesaj = { embeds: [embed], components: [butonlar, kanalSecimi], content: '' };
    if (deferred || interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesaj);
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesaj);
}

async function yetkiKontrolu(interaction) {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);
    if (modulYetkisiVar(interaction, ayarlar, 'eglence')) return true;

    await guvenliEtkilesimYaniti(interaction, {
        content: erisimRedMesaji('eglence'),
        flags: 64
    });
    return false;
}

module.exports = {
    async etkilesimiIsle(interaction) {
        if (!(await yetkiKontrolu(interaction))) return;

        const id = interaction.customId;

        if (id === 'ayar_etkinlik_ana_sayfa') {
            await yanitSozlesmesi.ackDogrula(interaction);
            return sayfaOlustur(interaction, true);
        }

        if (id === 'ayar_etkinlik_degerler') {
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            const modal = new ModalBuilder()
                .setCustomId('ayar_modal_etkinlik_degerler')
                .setTitle('Sohbet Etkinliği Ayarları');

            modal.addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('etkinlik_sure')
                        .setLabel('Döngü Süresi (Dakika)')
                        .setStyle(TextInputStyle.Short)
                        .setValue(String(ayarlar.sohbet_etkinlik_sure))
                        .setMinLength(1)
                        .setMaxLength(4)
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('etkinlik_odul')
                        .setLabel('Kazanan Para Ödülü')
                        .setStyle(TextInputStyle.Short)
                        .setValue(String(ayarlar.sohbet_etkinlik_odul))
                        .setMinLength(1)
                        .setMaxLength(7)
                        .setRequired(true)
                )
            );

            return yanitSozlesmesi.modalGoster(interaction, modal);
        }

        if (id === 'ayar_etkinlik_durum') {
            await yanitSozlesmesi.ackDogrula(interaction);

            try {
                await db.ayarlariGuncelle(interaction.guild.id, guncelAyarlar => {
                    const yeniDurum = !guncelAyarlar.sohbet_etkinlik_durum;
                    if (yeniDurum && !guncelAyarlar.sohbet_etkinlik_kanal) {
                        const hata = new Error('Etkinlik kanalı ayarlanmadan sistem açılamaz.');
                        hata.code = 'ETKINLIK_KANALI_GEREKLI';
                        throw hata;
                    }
                    guncelAyarlar.sohbet_etkinlik_durum = yeniDurum;
                });
            } catch (error) {
                if (error.code !== 'ETKINLIK_KANALI_GEREKLI') throw error;
                await yanitSozlesmesi.ekYanit(interaction, {
                    content: `${EMOJILER.ret} Sistemi açmadan önce bir etkinlik kanalı seçmelisiniz.`,
                    flags: 64
                });
            }

            return sayfaOlustur(interaction, true);
        }

        if (id === 'ayar_etkinlik_kanal') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const kanalId = interaction.values[0];
            await db.ayarlariGuncelle(interaction.guild.id, guncelAyarlar => {
                guncelAyarlar.sohbet_etkinlik_kanal = kanalId;
            });
            return sayfaOlustur(interaction, true);
        }

        if (id === 'ayar_etkinlik_kanal_temizle') {
            await yanitSozlesmesi.ackDogrula(interaction);
            await db.ayarlariGuncelle(interaction.guild.id, guncelAyarlar => {
                guncelAyarlar.sohbet_etkinlik_kanal = null;
                guncelAyarlar.sohbet_etkinlik_durum = false;
            });
            return sayfaOlustur(interaction, true);
        }

        if (id === 'ayar_modal_etkinlik_degerler') {
            const sure = Number.parseInt(interaction.fields.getTextInputValue('etkinlik_sure'), 10);
            const odul = Number.parseInt(interaction.fields.getTextInputValue('etkinlik_odul'), 10);

            if (!Number.isSafeInteger(sure) || sure < 1 || sure > 1440) {
                return guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} Döngü süresi 1 ile 1440 dakika arasında olmalıdır.`,
                    flags: 64
                });
            }
            if (!Number.isSafeInteger(odul) || odul < 1 || odul > 1_000_000) {
                return guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} Etkinlik ödülü 1 ile 1.000.000 arasında olmalıdır.`,
                    flags: 64
                });
            }

            await yanitSozlesmesi.ackDogrula(interaction);
            await db.ayarlariGuncelle(interaction.guild.id, guncelAyarlar => {
                guncelAyarlar.sohbet_etkinlik_sure = sure;
                guncelAyarlar.sohbet_etkinlik_odul = odul;
            });
            return sayfaOlustur(interaction, true);
        }
        return guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Bu sohbet etkinliği ayarı artık geçerli değil.`,
            flags: 64
        });
    }
};
