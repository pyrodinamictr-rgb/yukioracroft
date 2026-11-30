'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const antiRaidMotoru = require('../../sistemler/guvenlik/AntiRaidMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('antiraid')
        .setDescription('Yukiora Demir Kubbe: 150 Token & Mass Raid saldırı kalkanı kontrol merkezi.')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('islem')
                .setDescription('Yapılacak işlem (ac, kapat, durum, panik, kilitle, kilitac)')
                .setRequired(false)
                .addChoices(
                    { name: '🛡️ Güvenlik Kalkanını Aç (15 Gün + Avatarsız + Rastgele Nick BAN)', value: 'ac' },
                    { name: '🔓 Demir Kubbe Korumasını Kapat (Standart Mod)', value: 'kapat' },
                    { name: '📊 Kalkan Durumu & Engellenen / Banlanan Tokenler', value: 'durum' },
                    { name: '🚨 Manuel Savaş Modu (20 Dakika Tam Kilit)', value: 'panik' },
                    { name: '🔒 Tüm Metin Kanallarını Manuel Kilitle', value: 'kilitle' },
                    { name: '🔓 Kilitli Kanalların Kilidini Aç', value: 'kilitac' }
                )
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const authorizedUsers = ['1210571711255412787', '967070249876848650'];
        const isDev = authorizedUsers.includes(interaction.user.id);
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        const islem = (interaction.options.getString('islem') || 'durum').toLowerCase();

        const { COLORS, getEmoji } = require('../../sistemler/tasarim/designSystem.js');
        const { createSecurityAlert } = require('../../sistemler/tasarim/messageFactory.js');
        const prefix = interaction.usedPrefix || '.';

        // 1. AÇMA (YÜKSEK ALARM)
        if (islem === 'ac' || islem === 'aktif' || islem === 'baslat') {
            antiRaidMotoru.geceModunuAyarla(true);

            const embed = new EmbedBuilder()
                .setColor(COLORS.SUCCESS)
                .setTitle(`${getEmoji('security.deepshield')} Yukiora Demir Kubbe: Güvenlik Kalkanı Aktif`)
                .setDescription(
                    `**Token ve Mass Raid Saldırılarına Karşı Demir Kubbe Devreye Alındı.**\n` +
                    `Şüpheli hesaplar sunucuya adım attırmadan doğrudan **yasaklanır**.`
                )
                .addFields(
                    { name: `${getEmoji('security.lock')} Minimum Hesap Yaşı`, value: '`15 Gün` (Yeni hesaplar engellenir)', inline: true },
                    { name: `${getEmoji('security.antialt')} Avatarsız Token Filtresi`, value: `${getEmoji('status.online')} \`AKTİF\``, inline: true },
                    { name: `${getEmoji('security.scan')} Rastgele Nickname Avı`, value: `${getEmoji('status.online')} \`AKTİF\``, inline: true },
                    { name: `${getEmoji('security.antinuke')} 10 Eşzamanlı Giriş Kalkanı`, value: `${getEmoji('status.online')} \`AKTİF\` (Otomatik kilit)`, inline: true },
                    { name: `${getEmoji('moderation.ban')} Savunma Aksiyonu`, value: '**Doğrudan Ban**', inline: true },
                    { name: `${getEmoji('ui.logs')} Raporlama Kanalı`, value: '<#1567274974409007235>', inline: true }
                )
                .setFooter({ text: 'Yukiora Demir Kubbe • Zırhlı Koruma' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 2. KAPATMA
        if (islem === 'kapat' || islem === 'deaktif' || islem === 'durdur') {
            antiRaidMotoru.geceModunuAyarla(false);
            antiRaidMotoru.saldiriModunuDurdur();

            if (antiRaidMotoru.kanallarKilitli) {
                await antiRaidMotoru.tumKanallarinKilidiniAc(guild, interaction.user.tag);
            }

            const embed = new EmbedBuilder()
                .setColor(COLORS.WARNING)
                .setTitle(`${getEmoji('status.warning')} Demir Kubbe: Standart Güvenlik Modu`)
                .setDescription(`${getEmoji('security.unlock')} Gece koruma kalkanı kapatıldı ve kilitli kanallar açıldı. Standart 14 günlük yeni hesap kalkanı devrede kalır.`)
                .setFooter({ text: 'Yukiora Güvenlik Merkezi' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 3. PANİK / SAVAŞ MODU
        if (islem === 'panik' || islem === 'lockdown' || islem === 'savas') {
            antiRaidMotoru.saldiriModunuBaslat(20, `${interaction.user.tag} tarafından manuel tetiklendi`);

            const panicAlert = createSecurityAlert({
                system: 'antinuke',
                threatLevel: 'KRİTİK',
                eventType: 'MANUEL SAVAŞ MODU (LOCKDOWN)',
                actor: `<@${interaction.user.id}>`,
                actionTaken: 'Tüm şüpheli hesap & token girişleri doğrudan BANLANIR, hoş geldin akışı durduruldu',
                result: '20 Dakikalık Acil Kilit Devrede',
                incidentId: `PANIC-${Date.now().toString(36).toUpperCase()}`
            });

            return yanitSozlesmesi.yanitiDuzenle(interaction, panicAlert);
        }

        // 4. TÜM KANALLARI KİLİTLE
        if (islem === 'kilitle' || islem === 'kanallari-kilitle' || islem === 'kanalkilit') {
            const kilitSayisi = await antiRaidMotoru.tumKanallariKilitle(guild, `${interaction.user.tag} tarafından manuel kilitlendi`);

            const embed = new EmbedBuilder()
                .setColor(COLORS.CRITICAL)
                .setTitle(`${getEmoji('security.lock')} Tüm Metin Kanalları Kilitlendi`)
                .setDescription(
                    `Sunucudaki **${kilitSayisi}** adet metin kanalı için \`@everyone\` mesaj gönderme izni kapatıldı.\n` +
                    `> ${getEmoji('security.unlock')} Kilitleri açmak için: \`${prefix}antiraid kilitac\``
                )
                .setFooter({ text: 'Yukiora Demir Kubbe • Kanal Güvenliği' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 5. KANALLARIN KİLİDİNİ AÇ
        if (islem === 'kilitac' || islem === 'kanallari-ac' || islem === 'kilit-ac') {
            const acilanSayisi = await antiRaidMotoru.tumKanallarinKilidiniAc(guild, interaction.user.tag);

            const embed = new EmbedBuilder()
                .setColor(COLORS.SUCCESS)
                .setTitle(`${getEmoji('security.unlock')} Kanalların Kilidi Kaldırıldı`)
                .setDescription(`Sunucudaki **${acilanSayisi}** adet metin kanalının kilidi açıldı ve sohbet normale döndü.`)
                .setFooter({ text: 'Yukiora Demir Kubbe • Kanal Güvenliği' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 6. DURUM RAPORU
        const engellenenSayisi = antiRaidMotoru.engellenenTokenler.length;
        const embed = new EmbedBuilder()
            .setColor(antiRaidMotoru.saldiriModu ? COLORS.CRITICAL : antiRaidMotoru.geceModu ? COLORS.SUCCESS : COLORS.INFO)
            .setTitle(`${getEmoji('security.deepshield')} Yukiora Demir Kubbe Kalkan Durumu`)
            .setDescription(
                `Sunucunun token baskınlarına ve raid akınlarına karşı canlı savunma metrikleri:\n\n` +
                `• **Güvenlik Kalkanı:** ${antiRaidMotoru.geceModu ? `${getEmoji('status.online')} **AKTİF (15 Günlük Yaş & Token Avı)**` : `${getEmoji('status.offline')} **Kapalı**`}\n` +
                `• **Savaş Modu (Lockdown):** ${antiRaidMotoru.saldiriModu ? `${getEmoji('security.critical')} **DEVREDE**` : `${getEmoji('status.online')} **Normal İzleme**`}\n` +
                `• **Kanal Kilit Durumu:** ${antiRaidMotoru.kanallarKilitli ? `${getEmoji('security.lock')} **KANALLAR KİLİTLİ**` : `${getEmoji('security.unlock')} **Kanallar Açık**`}\n` +
                `• **Rastgele Nickname Kalkanı:** ${getEmoji('security.scan')} **${antiRaidMotoru.geceModu ? 'AKTİF' : 'Kalkan Açıldığında Devrede'}**\n` +
                `• **10'lu Akın Kalkanı:** ${getEmoji('security.antinuke')} **${antiRaidMotoru.geceModu ? 'AKTİF' : 'İzleme Modu'}**\n` +
                `• **Engellenen Token Sayısı:** \`${engellenenSayisi}\` Adet\n` +
                `• **Savunma Aksiyonu:** ${getEmoji('moderation.ban')} **DOĞRUDAN BAN**`
            )
            .addFields(
                {
                    name: `${getEmoji('ui.settings')} Hızlı Yönetim Komutları`,
                    value:
                        `\`${prefix}kalkan ac\` / \`${prefix}antiraid ac\` — Kalkanı aktif eder\n` +
                        `\`${prefix}kalkan kapat\` — Kalkanı kapatır\n` +
                        `\`${prefix}kalkan panik\` — 20dk acil lockdown başlatır\n` +
                        `\`${prefix}kalkan kilitle\` / \`${prefix}kalkan kilitac\` — Tüm kanalları kilitler/açar\n` +
                        `\`${prefix}kalkan durum\` — Kalkan istatistiklerini gösterir`,
                    inline: false
                }
            )
            .setFooter({ text: 'Yukiora Demir Kubbe' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
