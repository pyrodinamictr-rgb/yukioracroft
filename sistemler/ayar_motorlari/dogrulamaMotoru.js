const yanitSozlesmesi = require('../interactionGuvenligi.js');
const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    StringSelectMenuBuilder,
    RoleSelectMenuBuilder,
    ChannelType,
    PermissionFlagsBits
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');
const { guvenliEtkilesimYaniti } = require('../interactionGuvenligi.js');

async function dogrulamaSayfasiOlustur(interaction, deferred = false) {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);
    const kanal = ayarlar.dogrulamaKanalId ? `<#${ayarlar.dogrulamaKanalId}>` : `${EMOJILER.ret} Ayarlanmamış`;
    const logKanal = ayarlar.dogrulamaLogKanalId ? `<#${ayarlar.dogrulamaLogKanalId}>` : `${EMOJILER.ret} Ayarlanmamış`;
    const cezaTuru = ayarlar.dogrulamaHoneypotCezasi === 'ban' ? `${EMOJILER.kalkan} Ban` : `${EMOJILER.kilit_kapali} Karantina`;
    const karantinaRolu = ayarlar.karantinaRolId ? `<@&${ayarlar.karantinaRolId}>` : `${EMOJILER.ret} Ayarlanmamış`;

    const embed = new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`${EMOJILER.kalkan} Bot Doğrulaması (Honeypot / Tuzak) Sistemi`)
        .setDescription(`Bu sistem, sunucuya giren zararlı token botlarını ve oto-tıklayıcıları otomatik olarak avlamak için tasarlanmıştır.\n\n**${EMOJILER.duyuru} Tuzak Kanalı:** ${kanal}\n**${EMOJILER.kurallar} Doğrulama Log Kanalı:** ${logKanal}\n**${EMOJILER.kalkan} Honeypot Cezası:** ${cezaTuru}\n**${EMOJILER.kilit_kapali} Karantina Rolü:** ${karantinaRolu}`)
        .setFooter({ text: 'Yukiora Tech' });

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ayar_dogrulama_mesaj_gonder').setLabel('Doğrulama Mesajını Gönder').setEmoji(btnEmoji(EMOJILER.mavi_ates)).setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('ayar_ana_menuye_don').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    const kanalSecim = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('ayar_dogrulama_kanal')
            .setPlaceholder('Tuzak Kanalını Seçin...')
            .addChannelTypes(ChannelType.GuildText)
    );

    const logKanalSecim = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('ayar_dogrulama_log_kanal')
            .setPlaceholder('Doğrulama Log Kanalını Seçin...')
            .addChannelTypes(ChannelType.GuildText)
    );

    const cezaSecim = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ayar_dogrulama_ceza')
            .setPlaceholder('Honeypot cezasını seçin...')
            .addOptions(
                { label: 'Karantina', description: 'Rolleri kaydeder ve yalnızca karantina rolünü verir.', value: 'karantina', default: ayarlar.dogrulamaHoneypotCezasi !== 'ban' },
                { label: 'Ban', description: 'Tuzak butonuna basan üyeyi sunucudan yasaklar.', value: 'ban', default: ayarlar.dogrulamaHoneypotCezasi === 'ban' }
            )
    );

    const karantinaRolSecim = new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
            .setCustomId('ayar_dogrulama_karantina_rol')
            .setPlaceholder('Karantina rolünü seçin...')
            .setMinValues(1)
            .setMaxValues(1)
    );

    const mesajVerisi = { embeds: [embed], components: [row, kanalSecim, logKanalSecim, cezaSecim, karantinaRolSecim] };

    if (deferred || interaction.deferred || interaction.replied) await yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
    else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
}

module.exports = {
    async altMenuyuGoster(interaction) {
        if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
        return dogrulamaSayfasiOlustur(interaction, true);
    },

    async etkilesimiIsle(interaction) {
        const ayarlar = await db.veriyiGetir(interaction.guild.id);

        if (interaction.customId === 'ayar_dogrulama_ana_sayfa') {
            if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
            return dogrulamaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_dogrulama_kanal') {
            if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.dogrulamaKanalId = interaction.values[0];
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return dogrulamaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_dogrulama_log_kanal') {
            if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.dogrulamaLogKanalId = interaction.values[0];
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return dogrulamaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_dogrulama_ceza') {
            const ceza = interaction.values[0];
            if (!['ban', 'karantina'].includes(ceza)) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçersiz honeypot cezası.`, flags: 64 });
            }
            if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.dogrulamaHoneypotCezasi = ceza;
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return dogrulamaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_dogrulama_karantina_rol') {
            const rol = interaction.guild?.roles?.cache?.get(interaction.values[0]);
            if (!rol || rol.id === interaction.guild.id || rol.managed || !rol.editable) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Karantina rolü bot tarafından yönetilebilir olmalıdır.`, flags: 64 });
            }
            if (rol.permissions.has(PermissionFlagsBits.Administrator)) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Karantina rolü Yönetici yetkisine sahip olamaz.`, flags: 64 });
            }
            if (!interaction.deferred && !interaction.replied) await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.karantinaRolId = rol.id;
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return dogrulamaSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_dogrulama_mesaj_gonder') {
            if (!ayarlar.dogrulamaKanalId) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Önce tuzak kanalını seçmelisin!`, flags: 64 });
            }

            const kanal = interaction.guild?.channels?.cache?.get(ayarlar.dogrulamaKanalId);
            if (!kanal) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Seçilen tuzak kanalı bulunamadı veya silinmiş!`, flags: 64 });
            }

            if (ayarlar.dogrulamaHoneypotCezasi !== 'ban') {
                const karantinaRolu = interaction.guild?.roles?.cache?.get(ayarlar.karantinaRolId);
                if (!karantinaRolu || karantinaRolu.managed || !karantinaRolu.editable || karantinaRolu.permissions.has(PermissionFlagsBits.Administrator)) {
                    return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Önce botun yönetebildiği ve Yönetici yetkisi olmayan bir karantina rolü seçmelisin!`, flags: 64 });
                }
            }

            if (!interaction.deferred && !interaction.replied) {
                await yanitSozlesmesi.ackDogrula(interaction);
            }

            const cezaMetni = ayarlar.dogrulamaHoneypotCezasi === 'ban'
                ? 'sunucudan kalıcı olarak yasaklanır'
                : 'mevcut rolleri kaydedilerek karantinaya alınır';

            const tuzakEmbed = new EmbedBuilder()
                .setColor('#ff0000')
                .setTitle(`${EMOJILER.uyari} DİKKAT | SAKIN BASMA ${EMOJILER.uyari}`)
                .setDescription(`Bu bir güvenlik tuzağıdır. Aşağıdaki butona basan kullanıcı ${cezaMetni}.\n\n*Sunucuya devam etmek için bu butona basmanız gerekmez.*`)
                .setFooter({ text: 'Yukiora Tech' });

            const tuzakButon = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('bot_trap_button')
                    .setLabel('Tuzak Butonu — Basma')
                    .setEmoji(btnEmoji(EMOJILER.ret))
                    .setStyle(ButtonStyle.Danger)
            );

            try {
                await kanal.send({ embeds: [tuzakEmbed], components: [tuzakButon] });
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} Tuzak mesajı başarıyla ${kanal} kanalına gönderildi!` });
            } catch (error) {
                console.error('[Honeypot] Tuzak mesajı gönderilemedi:', error);
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Tuzak mesajı gönderilemedi. Botun kanal izinlerini kontrol edin.` });
            }
        }
    }
};
