'use strict';

const yanit = require('../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { ilerlemeHesapla } = require('../sistemler/seviyeIlerlemesi.js');
const { EMOJILER } = require('../sistemler/emojiler.js');
const { sesSureleri, formatDetayliSure } = require('../events/voiceStateUpdate.js');

function siraEtiketi(sira) {
    if (!sira || sira === 0) return 'Sıralama Dışı';
    if (sira === 1) return `${EMOJILER.tac_teal || EMOJILER.tac1} **#1 (Zirvede!)**`;
    if (sira === 2) return `${EMOJILER.tac_mor || EMOJILER.tac2} **#2**`;
    if (sira === 3) return `${EMOJILER.tac_pembe || EMOJILER.tac3} **#3**`;
    if (sira <= 10 && typeof EMOJILER.sayi === 'function') return `${EMOJILER.sayi(sira)} **#${sira}**`;
    return `**#${sira}**`;
}

function dakikadanDetayliSure(toplamDk) {
    const dk = Number(toplamDk) || 0;
    if (dk <= 0) return '0 dakika';
    const gun = Math.floor(dk / 1440);
    const saat = Math.floor((dk % 1440) / 60);
    const kalanDk = dk % 60;

    const p = [];
    if (gun > 0) p.push(`${gun} gün`);
    if (saat > 0) p.push(`${saat} saat`);
    if (kalanDk > 0 || p.length === 0) p.push(`${kalanDk} dk`);
    return p.join(' ');
}

module.exports = {
    aliases: ['seviyem', 'level', 'lvl'],
    category: 'profil',
    usage: 'rank [@üye]',
    data: new SlashCommandBuilder()
        .setName('rank')
        .setDescription('Kişisel Chat seviyenizi, Ses seviyenizi ve genel istatistiklerinizi görüntüler.')
        .setDMPermission(false)
        .addUserOption(o => o.setName('kisi').setDescription('Rank kartına bakılacak kişi.')),

    async execute(interaction) {
        await yanit.ackDogrula(interaction);
        const user = interaction.options?.getUser?.('kisi') || interaction.user;
        const guildId = interaction.guildId || interaction.guild?.id;

        try {
            const [
                [rows],
                [genelRankRows],
                [chatRankRows],
                [sesRankRows]
            ] = await Promise.all([
                db.pool.query(
                    'SELECT xp, level, chat_xp, chat_level, ses_xp, ses_level, mesaj_sayisi, ses_suresi FROM seviye_sistemi WHERE guild_id = ? AND user_id = ? LIMIT 1',
                    [guildId, user.id]
                ),
                db.pool.query(
                    `SELECT sira FROM (SELECT user_id, ROW_NUMBER() OVER (ORDER BY level DESC, xp DESC, user_id ASC) AS sira
                     FROM seviye_sistemi WHERE guild_id = ?) AS s WHERE user_id = ? LIMIT 1`,
                    [guildId, user.id]
                ),
                db.pool.query(
                    `SELECT sira FROM (SELECT user_id, ROW_NUMBER() OVER (ORDER BY chat_level DESC, chat_xp DESC, mesaj_sayisi DESC, user_id ASC) AS sira
                     FROM seviye_sistemi WHERE guild_id = ?) AS s WHERE user_id = ? LIMIT 1`,
                    [guildId, user.id]
                ),
                db.pool.query(
                    `SELECT sira FROM (SELECT user_id, ROW_NUMBER() OVER (ORDER BY ses_level DESC, ses_xp DESC, ses_suresi DESC, user_id ASC) AS sira
                     FROM seviye_sistemi WHERE guild_id = ?) AS s WHERE user_id = ? LIMIT 1`,
                    [guildId, user.id]
                )
            ]);

            const ayarlar = await db.veriyiGetir(guildId).catch(() => null);
            const ozelEsikler = ayarlar?.seviye?.oduller || null;

            const row = rows[0] || {};
            const genelP = ilerlemeHesapla(row.xp || 0, row.level || 1, ozelEsikler, 'genel');
            const chatP = ilerlemeHesapla(row.chat_xp || 0, row.chat_level || 1, ozelEsikler, 'chat');
            const sesP = ilerlemeHesapla(row.ses_xp || 0, row.ses_level || 1, ozelEsikler, 'ses');

            const genelSira = Number(genelRankRows[0]?.sira || 0);
            const chatSira = Number(chatRankRows[0]?.sira || 0);
            const sesSira = Number(sesRankRows[0]?.sira || 0);

            const mesajSayisi = Number(row.mesaj_sayisi || 0);
            const sesSuresiDk = Number(row.ses_suresi || 0);
            const sesDetayli = dakikadanDetayliSure(sesSuresiDk);

            // Prestij Ünvanı (Developer Portal Emojileri)
            let unvan = `${EMOJILER.rolesunflower || EMOJILER.parilti} Acemi Çırak`;
            if (genelP.level >= 100) unvan = `${EMOJILER.tac_teal || EMOJILER.tac1} Ölümsüz Mitolojik Efendi`;
            else if (genelP.level >= 75) unvan = `${EMOJILER.tac_neon || EMOJILER.tac2} Ulu Konsey Lideri`;
            else if (genelP.level >= 50) unvan = `${EMOJILER.starcoin || EMOJILER.elmas} Efsanevi Master`;
            else if (genelP.level >= 30) unvan = `${EMOJILER.rank_kupa || EMOJILER.kupa} Grandmaster`;
            else if (genelP.level >= 20) unvan = `${EMOJILER.tac_mor || EMOJILER.kupa_altin} Elit Şampiyon`;
            else if (genelP.level >= 10) unvan = `${EMOJILER.kalkan} Kıdemli Şövalye`;
            else if (genelP.level >= 5) unvan = `${EMOJILER.tac_turuncu || EMOJILER.duello_kilic} Cesur Savaşçı`;

            const member = interaction.guild?.members?.cache?.get(user.id);
            const isim = member?.displayName || user.globalName || user.username;
            const avatarUrl = user.displayAvatarURL?.({ dynamic: true, size: 512 }) || null;

            // Bar oluşturucular
            const genelBar = typeof EMOJILER.bar === 'function'
                ? EMOJILER.bar(genelP.progressRatio, 10)
                : `\`[${'■'.repeat(Math.round(genelP.progressRatio * 10))}${'□'.repeat(10 - Math.round(genelP.progressRatio * 10))}]\``;

            const chatBar = typeof EMOJILER.bar === 'function'
                ? EMOJILER.bar(chatP.progressRatio, 8)
                : `\`[${'■'.repeat(Math.round(chatP.progressRatio * 8))}${'□'.repeat(8 - Math.round(chatP.progressRatio * 8))}]\``;

            const sesBar = typeof EMOJILER.bar === 'function'
                ? EMOJILER.bar(sesP.progressRatio, 8)
                : `\`[${'■'.repeat(Math.round(sesP.progressRatio * 8))}${'□'.repeat(8 - Math.round(sesP.progressRatio * 8))}]\``;

            // Anlık seste olma durumu
            const sesAnahtari = `${guildId}:${user.id}`;
            const aktifOturum = sesSureleri?.get?.(sesAnahtari);
            let sesDurumuMetni = `${EMOJILER.kirmizi_nokta || EMOJILER.ret} Şu an seste değil`;

            if (member?.voice?.channel) {
                const anlikGecenMs = aktifOturum ? (Date.now() - (typeof aktifOturum === 'object' ? aktifOturum.joinTime : aktifOturum)) : 0;
                const anlikSure = anlikGecenMs > 0 ? formatDetayliSure(anlikGecenMs) : 'Yeni girdi';
                sesDurumuMetni = `${EMOJILER.yesil_nokta || EMOJILER.onay} <#${member.voice.channel.id}> (${anlikSure})`;
            }

            const embed = new EmbedBuilder()
                .setColor('#F472B6')
                .setAuthor({
                    name: `${isim} • Seviye, Chat & Ses Karnesi`,
                    iconURL: avatarUrl || undefined
                })
                .setDescription(
                    `### ${siraEtiketi(genelSira)} • **${unvan}**\n\n` +
                    `${EMOJILER.mavi_ates} **Genel Prestij Seviyesi:** \`Lv. ${genelP.level}\`  •  ${EMOJILER.parilti} \`%${Math.floor(genelP.progressRatio * 100)}\`\n` +
                    `> ${genelBar}\n` +
                    `> \`${genelP.currentLevelXp.toLocaleString('tr-TR')} / ${genelP.requiredLevelXp.toLocaleString('tr-TR')} XP\` *(Sonraki seviyeye: ${Math.max(0, genelP.requiredLevelXp - genelP.currentLevelXp).toLocaleString('tr-TR')} XP)*\n`
                )
                .addFields(
                    {
                        name: `${EMOJILER.duyuru} Chat Seviyesi (Metin Sohbeti)`,
                        value: [
                            `> ${EMOJILER.pin} **Chat Seviyesi:** \`Lv. ${chatP.level}\` (%${Math.floor(chatP.progressRatio * 100)})`,
                            `> ${chatBar}`,
                            `> ${EMOJILER.grafik} **Chat XP:** \`${chatP.currentLevelXp.toLocaleString('tr-TR')} / ${chatP.requiredLevelXp.toLocaleString('tr-TR')} XP\``,
                            `> ${EMOJILER.kupa} **Chat Sıralaması:** ${chatSira > 0 ? `\`#${chatSira}\`` : '`Yok`'}`,
                            `> ${EMOJILER.mesaj} **Toplam Mesaj:** \`${mesajSayisi.toLocaleString('tr-TR')} adet\``
                        ].join('\n'),
                        inline: true
                    },
                    {
                        name: `${EMOJILER.ses_kulaklik} Ses Seviyesi (Voice Odaları)`,
                        value: [
                            `> ${EMOJILER.pin} **Ses Seviyesi:** \`Lv. ${sesP.level}\` (%${Math.floor(sesP.progressRatio * 100)})`,
                            `> ${sesBar}`,
                            `> ${EMOJILER.grafik} **Ses XP:** \`${sesP.currentLevelXp.toLocaleString('tr-TR')} / ${sesP.requiredLevelXp.toLocaleString('tr-TR')} XP\``,
                            `> ${EMOJILER.kupa} **Ses Sıralaması:** ${sesSira > 0 ? `\`#${sesSira}\`` : '`Yok`'}`,
                            `> ${EMOJILER.saat} **Toplam Ses:** \`${sesDetayli}\``,
                            `> ${EMOJILER.yesil_nokta || EMOJILER.onay} **Durum:** ${sesDurumuMetni}`
                        ].join('\n'),
                        inline: true
                    },
                    {
                        name: `${EMOJILER.starcoin || EMOJILER.elmas} Kümülatif Toplam Puan & Sunucu Sıralaması`,
                        value: [
                            `> ${EMOJILER.parilti} **Toplam XP Havuzu:** \`${genelP.totalXp.toLocaleString('tr-TR')} XP\` *(Chat: ${chatP.totalXp.toLocaleString('tr-TR')} + Ses: ${sesP.totalXp.toLocaleString('tr-TR')})*`,
                            `> ${EMOJILER.tac1} **Genel Sunucu Sırası:** ${siraEtiketi(genelSira)}`
                        ].join('\n'),
                        inline: false
                    }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            if (avatarUrl) {
                embed.setThumbnail(avatarUrl);
            }

            return await yanit.yanitiDuzenle(interaction, { embeds: [embed], files: [], allowedMentions: { parse: [] } });
        } catch (error) {
            console.warn('[Rank Hatası]', error);
            return await yanit.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Seviye verileri alınırken bir pürüz oluştu.`,
                embeds: [],
                files: []
            });
        }
    }
};
