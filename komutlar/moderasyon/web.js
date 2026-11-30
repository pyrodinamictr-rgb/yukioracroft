'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const { herhangiBirModulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');

function formatUptime(seconds) {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const parts = [];
    if (d > 0) parts.push(`${d} gün`);
    if (h > 0) parts.push(`${h} saat`);
    parts.push(`${m} dakika`);
    return parts.join(' ');
}

function paneliOlustur(guild, client, ayarlar) {
    const dashboardUrl = process.env.DASHBOARD_URL || `http://localhost:${process.env.DASHBOARD_PORT || 3000}`;
    const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    const ping = client?.ws?.ping ?? 0;
    const uptime = formatUptime(process.uptime());

    const antiNukeDurum = ayarlar?.antiNuke?.aktif ? '`Aktif (Nöbette)`' : '`Devre Dışı`';
    const ekonomiDurum = ayarlar?.ekonomi?.aktif !== false ? '`Çalışıyor`' : '`Donduruldu`';
    const logDurum = ayarlar?.log_kanallari ? '`Senkronize`' : '`Yapılandırılmamış`';

    const embed = new EmbedBuilder()
        .setColor('#8b5cf6')
        .setTitle(`${EMOJILER.parilti || EMOJILER.tac_neon} Yukiora Enterprise • Canlı Web Kontrol Masası`)
        .setDescription([
            `### ${EMOJILER.dev || EMOJILER.admin} Tarayıcı Üzerinden Tam Denetim ve Otomasyon`,
            'Yukiora Web Dashboard üzerinden sunucunuzun güvenliğini, ekonomi dengesini, canlı sayaç odalarını ve log akışlarını anlık olarak yönetebilirsiniz.\n',
            `> ${EMOJILER.kalkan || EMOJILER.admin} **Anti-Nuke Savunması:** ${antiNukeDurum}`,
            `> ${EMOJILER.cuzdan || EMOJILER.elmas} **Kripto & Nakit Motoru:** ${ekonomiDurum}`,
            `> ${EMOJILER.pin || EMOJILER.nokta_beyaz} **Merkezi Denetim Logu:** ${logDurum}`,
            `> ${EMOJILER.kum_saati || EMOJILER.elmas} **Kesintisiz Çalışma (Uptime):** \`${uptime}\``,
            `> ${EMOJILER.yesil_onay || EMOJILER.tik} **Gecikme (Ping):** \`${ping} ms\` | **Bellek:** \`${memMb} MB\`\n`,
            `${EMOJILER.mavi_ates || EMOJILER.parilti} **Aktif Web Modülleri:**`,
            `• ${EMOJILER.kalkan || EMOJILER.admin} **Güvenlik & AutoMod:** Anti-Nuke, DeepShield, Honeypot Bot Tuzağı`,
            `• ${EMOJILER.uyeler || EMOJILER.dev} **Topluluk:** Karşılama, Kayıt Masası, Tag Senkronu, Canlı Sayaçlar`,
            `• ${EMOJILER.cuzdan || EMOJILER.elmas} **Ekonomi & Oyunlar:** Borsa, Maaş, Seviye XP, JTC Özel Ses Odaları`,
            `• ${EMOJILER.ticket_ac || EMOJILER.pin} **Yönetim:** Canlı Sicil Kayıtları, Destek Masası, Anlık Afet Yedekleri`,
            `• ${EMOJILER.parilti || EMOJILER.tac_neon} **Stüdyo:** Canlı Discord Embed Builder & LO Supreme Developer Masası`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const linkBtn = new ButtonBuilder()
        .setLabel('Web Paneline Git')
        .setStyle(ButtonStyle.Link)
        .setURL(dashboardUrl);
    const linkEmoji = btnEmoji(EMOJILER.parilti || EMOJILER.tac_neon);
    if (linkEmoji) linkBtn.setEmoji(linkEmoji);

    const refreshBtn = new ButtonBuilder()
        .setCustomId('btn_web_panel_yenile')
        .setLabel('Durumu Yenile')
        .setStyle(ButtonStyle.Secondary);
    const refreshEmoji = btnEmoji(EMOJILER.kum_saati || EMOJILER.nokta_beyaz);
    if (refreshEmoji) refreshBtn.setEmoji(refreshEmoji);

    const row = new ActionRowBuilder().addComponents(linkBtn, refreshBtn);
    return { embeds: [embed], components: [row] };
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('web')
        .setDescription('Yukiora Web Dashboard ve canlı yönetim paneli bağlantısını görüntüler.')
        .setDMPermission(false),

    paneliOlustur,

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        try {
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            if (!herhangiBirModulYetkisiVar(interaction, ayarlar)) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: erisimRedMesaji('web'),
                    embeds: [],
                    components: []
                });
            }

            const yanit = paneliOlustur(interaction.guild, interaction.client, ayarlar);
            return yanitSozlesmesi.yanitiDuzenle(interaction, yanit);
        } catch (error) {
            console.error('[HATA - komutlar/moderasyon/web.js]', error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret || ''} Web paneli bilgileri alınırken bir hata oluştu.`,
                embeds: [],
                components: []
            });
        }
    }
};
