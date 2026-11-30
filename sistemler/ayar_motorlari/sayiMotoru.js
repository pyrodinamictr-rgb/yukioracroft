const yanitSozlesmesi = require('../interactionGuvenligi.js');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelSelectMenuBuilder, ChannelType, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');

async function sayiSaymaSayfasiOlustur(interaction, deferred = false) {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);
    if (!ayarlar.sayiSayma) ayarlar.sayiSayma = { aktif: false, kanalId: null, odulMiktari: 1000, gecerliSayi: 0, sonYazan: null };

    const durum = ayarlar.sayiSayma.aktif ? `${EMOJILER.aktif} Aktif` : `${EMOJILER.kapali} Kapalı`;
    const kanal = ayarlar.sayiSayma.kanalId ? `<#${ayarlar.sayiSayma.kanalId}>` : `${EMOJILER.ret} Ayarlanmamış`;
    const odul = ayarlar.sayiSayma.odulMiktari;
    const gecerliSayi = ayarlar.sayiSayma.gecerliSayi || 0;

    const embed = new EmbedBuilder()
        .setColor('#f1c40f')
        .setTitle(`${EMOJILER.tac_lime} Ödüllü Sayı Sayma Oyunu`)
        .setDescription(`Üyelerin sırayla sayı saydığı, 100 ve katlarına ulaşıldığında mesajın sabitlenip ödül verildiği oyun sistemidir.\n\n**${EMOJILER.mavi_ates} Sistem Durumu:** ${durum}\n**${EMOJILER.duyuru} Oyun Kanalı:** ${kanal}\n**${EMOJILER.para} Verilecek Ödül:** ${EMOJILER.altin} ${odul}\n**${EMOJILER.grafik} Şu Anki Sayı:** ${gecerliSayi}\n\n*Not: Üyeler art arda iki kere sayı yazamazlar ve yanlış sayılar otomatik silinir.*`)
        .setFooter({ text: 'Yukiora Tech' });

    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ayar_sayi_ac_kapat').setLabel(ayarlar.sayiSayma.aktif ? 'Sistemi Kapat' : 'Sistemi Aç').setEmoji(btnEmoji(ayarlar.sayiSayma.aktif ? EMOJILER.kapali : EMOJILER.aktif)).setStyle(ayarlar.sayiSayma.aktif ? ButtonStyle.Danger : ButtonStyle.Success),
        new ButtonBuilder().setCustomId('ayar_sayi_odul_belirle').setLabel('Ödül Miktarı').setEmoji(btnEmoji(EMOJILER.para)).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('ayar_sayi_sifirla').setLabel('Sıfırla').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ayar_ana_menuye_don').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    const kanalSecim = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('ayar_sayi_kanal')
            .setPlaceholder('Sayı Sayma Kanalını Seçin...')
            .addChannelTypes(ChannelType.GuildText)
    );

    const mesajVerisi = { embeds: [embed], components: [row1, row2, kanalSecim] };

    if (deferred || interaction.deferred || interaction.replied) await yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
    else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
}

module.exports = {
    async altMenuyuGoster(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        return sayiSaymaSayfasiOlustur(interaction, true);
    },

    async etkilesimiIsle(interaction) {
        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        if (!ayarlar.sayiSayma) ayarlar.sayiSayma = { aktif: false, kanalId: null, odulMiktari: 1000, gecerliSayi: 0, sonYazan: null };

        // AÇ/KAPAT BUTONU İŞLEVİ
        if (interaction.customId === 'ayar_sayi_ac_kapat') {
            await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.sayiSayma.aktif = !ayarlar.sayiSayma.aktif;
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return sayiSaymaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_sayi_ana_sayfa') {
            await yanitSozlesmesi.ackDogrula(interaction);
            return sayiSaymaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_sayi_kanal') {
            await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.sayiSayma.kanalId = interaction.values[0];
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return sayiSaymaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_sayi_sifirla') {
            await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.sayiSayma.gecerliSayi = 0;
            ayarlar.sayiSayma.sonYazan = null;
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return sayiSaymaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_sayi_odul_belirle') {
            const modal = new ModalBuilder().setCustomId('ayar_modal_sayi_odul').setTitle('Ödül Miktarı');
            modal.addComponents(new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId('odul_miktari').setLabel('100\'ün katlarında verilecek ödül:').setStyle(TextInputStyle.Short).setValue(String(ayarlar.sayiSayma.odulMiktari)).setRequired(true)
            ));
            return yanitSozlesmesi.modalGoster(interaction, modal);
        }

        if (interaction.customId === 'ayar_modal_sayi_odul') {
            await yanitSozlesmesi.yanitiDuzenle(interaction, {content:'Yükleniyor...', components:[]});
            const girilenMiktar = parseInt(interaction.fields.getTextInputValue('odul_miktari'));

            if (!isNaN(girilenMiktar)) {
                ayarlar.sayiSayma.odulMiktari = girilenMiktar;
                await db.veriyiKaydet(interaction.guild.id, ayarlar);
            }
            return sayiSaymaSayfasiOlustur(interaction, true);
        }
    }
};
