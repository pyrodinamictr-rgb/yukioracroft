'use strict';

const yanit = require('../sistemler/interactionGuvenligi.js');
const { EmbedBuilder, SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { metniKacir } = require('../sistemler/mesajSablonu.js');
const { EMOJILER, btnEmoji } = require('../sistemler/emojiler.js');

const sayi = n => Number(n || 0).toLocaleString('tr-TR');

function siraRozetiAl(siraNo) {
    if (siraNo === 1) return `${EMOJILER.tac_teal || EMOJILER.tac1} **#1**`;
    if (siraNo === 2) return `${EMOJILER.tac_mor || EMOJILER.tac2} **#2**`;
    if (siraNo === 3) return `${EMOJILER.tac_pembe || EMOJILER.tac3} **#3**`;
    if (siraNo <= 10 && typeof EMOJILER.sayi === 'function') return `${EMOJILER.sayi(siraNo)} **#${siraNo}**`;
    return `\`#${siraNo}\``;
}

function formatDetayliSes(dakika) {
    const dk = Number(dakika) || 0;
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

async function sayfaOlustur(interaction, tur = 'chat', istenen = 0) {
    const sesModu = tur === 'ses' || tur === 'voice';
    const genelMod = tur === 'genel' || tur === 'all' || tur === 'level';
    const chatModu = !sesModu && !genelMod;

    const offset = Math.max(0, Number.isSafeInteger(istenen) ? istenen : 0) * 10;
    let siraSorgusu = 'ORDER BY chat_level DESC, chat_xp DESC, mesaj_sayisi DESC';
    if (sesModu) {
        siraSorgusu = 'ORDER BY ses_level DESC, ses_xp DESC, ses_suresi DESC';
    } else if (genelMod) {
        siraSorgusu = 'ORDER BY level DESC, xp DESC';
    }

    const guildId = interaction.guildId || interaction.guild?.id;
    const userId = interaction.user?.id;

    const [
        [[count]],
        [rows],
        [kullaniciSiraRows]
    ] = await Promise.all([
        db.pool.query('SELECT COUNT(*) AS toplam FROM seviye_sistemi WHERE guild_id = ?', [guildId]),
        db.pool.query(
            `SELECT user_id, xp, level, chat_xp, chat_level, ses_xp, ses_level, mesaj_sayisi, ses_suresi FROM seviye_sistemi
             WHERE guild_id = ? ${siraSorgusu} LIMIT 10 OFFSET ?`,
            [guildId, offset]
        ),
        userId ? db.pool.query(
            `SELECT sira, xp, level, chat_xp, chat_level, ses_xp, ses_level, mesaj_sayisi, ses_suresi FROM (
                SELECT user_id, xp, level, chat_xp, chat_level, ses_xp, ses_level, mesaj_sayisi, ses_suresi,
                ROW_NUMBER() OVER (${siraSorgusu}) AS sira
                FROM seviye_sistemi WHERE guild_id = ?
             ) AS s WHERE user_id = ? LIMIT 1`,
            [guildId, userId]
        ) : [[]]
    ]);

    const toplamUye = Number(count?.toplam || 0);
    const sayfaSayisi = Math.max(1, Math.ceil(toplamUye / 10));
    const sayfa = Math.max(0, Math.min(sayfaSayisi - 1, Number.isSafeInteger(istenen) ? istenen : 0));

    const lines = rows.map((r, index) => {
        const siraNo = sayfa * 10 + index + 1;
        const uye = interaction.guild?.members?.cache?.get(r.user_id);
        const kim = uye
            ? metniKacir(uye.displayName || uye.user.username).slice(0, 32)
            : `<@${r.user_id}>`;
        const rozet = siraRozetiAl(siraNo);

        if (sesModu) {
            return `${rozet} **${kim}**\n> ${EMOJILER.ses_kulaklik} **Ses Lv. ${r.ses_level || 1}** (\`${sayi(r.ses_xp || 0)} XP\`) • ${formatDetayliSes(r.ses_suresi)} seste`;
        } else if (genelMod) {
            return `${rozet} **${kim}**\n> ${EMOJILER.mavi_ates} **Genel Lv. ${r.level}** (\`${sayi(r.xp)} XP\`) • \`Chat Lv. ${r.chat_level || 1}\` • \`Ses Lv. ${r.ses_level || 1}\``;
        } else {
            return `${rozet} **${kim}**\n> ${EMOJILER.duyuru} **Chat Lv. ${r.chat_level || 1}** (\`${sayi(r.chat_xp || 0)} XP\`) • \`${sayi(r.mesaj_sayisi)} Mesaj\``;
        }
    });

    let modBaslik = `${EMOJILER.duyuru || EMOJILER.nokta_beyaz} Metin & Chat Liderlik Tablosu`;
    let modRenk = '#6c5ce7';
    let modAciklama = `${EMOJILER.log_mesaj || EMOJILER.nokta_beyaz} Sunucuda en çok mesaj göndererek sohbeti canlandıran üyeler:`;

    if (sesModu) {
        modBaslik = `${EMOJILER.ses_kulaklik || EMOJILER.parilti} Ses & Voice Odası Liderlik Tablosu`;
        modRenk = '#3498db';
        modAciklama = `${EMOJILER.ses_kulaklik || EMOJILER.parilti} Ses odalarında en çok vakit geçiren üyeler (detaylı süre):`;
    } else if (genelMod) {
        modBaslik = `${EMOJILER.tac_teal || EMOJILER.tac1} Genel Sunucu Prestij Liderliği`;
        modRenk = '#f1c40f';
        modAciklama = `${EMOJILER.starcoin || EMOJILER.altin} Toplam tecrübe puanı (XP) ve seviyeye göre en üstün üyeler:`;
    }

    const kendiVerisi = kullaniciSiraRows?.[0];
    let kendiSirasiMetni = '';
    if (kendiVerisi) {
        const kSira = Number(kendiVerisi.sira);
        if (sesModu) {
            kendiSirasiMetni = `\n\n${EMOJILER.uyeler || EMOJILER.dev} **Senin Sıran:** **#${kSira}** • ${formatDetayliSes(kendiVerisi.ses_suresi)}`;
        } else if (genelMod) {
            kendiSirasiMetni = `\n\n${EMOJILER.uyeler || EMOJILER.dev} **Senin Sıran:** **#${kSira}** • Lv. ${kendiVerisi.level} (${sayi(kendiVerisi.xp)} XP)`;
        } else {
            kendiSirasiMetni = `\n\n${EMOJILER.uyeler || EMOJILER.dev} **Senin Sıran:** **#${kSira}** • ${sayi(kendiVerisi.mesaj_sayisi)} mesaj`;
        }
    }

    const embed = new EmbedBuilder()
        .setColor(modRenk)
        .setTitle(modBaslik)
        .setDescription(
            `### ${modAciklama}\n` +
            `> ${EMOJILER.kalkan || EMOJILER.nokta_cyan} **Sayfa:** \`${sayfa + 1} / ${sayfaSayisi}\` • **Toplam Üye:** \`${sayi(toplamUye)}\`\n\n` +
            (lines.join('\n\n') || '*Henüz sıralamaya girecek aktif üye bulunmuyor.*') +
            kendiSirasiMetni
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const prefix = `top_sayfa:${interaction.id}:`;
    const tabPrefix = `top_tab:${interaction.id}:`;

    const bChat = btnEmoji(EMOJILER.mavi_ates);
    const bSes = btnEmoji(EMOJILER.ses_kulaklik || EMOJILER.parilti);
    const bGenel = btnEmoji(EMOJILER.tac_teal || EMOJILER.tac1);
    const bSol = btnEmoji(EMOJILER.sol_ok);
    const bSag = btnEmoji(EMOJILER.sag_ok);

    const btn1 = new ButtonBuilder()
        .setCustomId(`${tabPrefix}chat`)
        .setLabel('Chat Sıralaması')
        .setStyle(chatModu ? ButtonStyle.Primary : ButtonStyle.Secondary);
    if (bChat) btn1.setEmoji(bChat);

    const btn2 = new ButtonBuilder()
        .setCustomId(`${tabPrefix}ses`)
        .setLabel('Ses Sıralaması')
        .setStyle(sesModu ? ButtonStyle.Primary : ButtonStyle.Secondary);
    if (bSes) btn2.setEmoji(bSes);

    const btn3 = new ButtonBuilder()
        .setCustomId(`${tabPrefix}genel`)
        .setLabel('Genel Seviye')
        .setStyle(genelMod ? ButtonStyle.Primary : ButtonStyle.Secondary);
    if (bGenel) btn3.setEmoji(bGenel);

    const tabRow = new ActionRowBuilder().addComponents(btn1, btn2, btn3);

    const btnPrev = new ButtonBuilder()
        .setCustomId(`${prefix}${tur}:${sayfa - 1}`)
        .setLabel('Önceki')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(sayfa === 0);
    if (bSol) btnPrev.setEmoji(bSol);

    const btnSayi = new ButtonBuilder()
        .setCustomId(`top_sayi_${sayfa}`)
        .setLabel(`${sayfa + 1} / ${sayfaSayisi}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true);

    const btnNext = new ButtonBuilder()
        .setCustomId(`${prefix}${tur}:${sayfa + 1}`)
        .setLabel('Sonraki')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(sayfa >= sayfaSayisi - 1);
    if (bSag) btnNext.setEmoji(bSag);

    const navRow = new ActionRowBuilder().addComponents(btnPrev, btnSayi, btnNext);

    return {
        embeds: [embed],
        components: [tabRow, navRow],
        content: '',
        allowedMentions: { parse: [] }
    };
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('top')
        .setDescription('Sunucunun detaylı ses, chat veya genel liderlik tablosunu gösterir.')
        .setDMPermission(false)
        .addStringOption(o =>
            o.setName('siralama_turu')
                .setDescription('Sıralama türü (chat, ses veya genel)')
                .setRequired(false)
                .addChoices(
                    { name: 'Chat (Metin Sohbeti)', value: 'chat' },
                    { name: 'Ses (Ses Odaları)', value: 'ses' },
                    { name: 'Genel (Seviye & XP)', value: 'genel' }
                )
        ),
    sayfaOlustur,
    async execute(interaction) {
        await yanit.ackDogrula(interaction);
        try {
            let tur = interaction.options?.getString?.('siralama_turu') || 'chat';
            if (!['chat', 'ses', 'voice', 'mesaj', 'genel', 'level'].includes(tur)) tur = 'chat';
            if (tur === 'mesaj') tur = 'chat';
            if (tur === 'voice') tur = 'ses';
            if (tur === 'level') tur = 'genel';

            let aktifTur = tur;
            let aktifSayfa = 0;

            const payload = await sayfaOlustur(interaction, aktifTur, aktifSayfa);
            const message = await yanit.yanitiDuzenle(interaction, payload);
            if (!message?.createMessageComponentCollector) return message;

            const filter = i => i.user.id === interaction.user.id;
            const session = yanit.collectorOturumu({ interaction, message, userId: interaction.user.id, filter, mode: 'update', time: 120000 });
            const collector = message.createMessageComponentCollector({ componentType: ComponentType.Button, time: 120000 });

            yanit.collectorBagla(collector, session, async i => {
                const customId = i.customId;
                if (customId.includes('top_tab:')) {
                    if (customId.endsWith('ses')) aktifTur = 'ses';
                    else if (customId.endsWith('genel')) aktifTur = 'genel';
                    else aktifTur = 'chat';
                    aktifSayfa = 0;
                } else if (customId.includes('top_sayfa:')) {
                    const parts = customId.split(':');
                    const targetPage = Number(parts[parts.length - 1]);
                    if (Number.isSafeInteger(targetPage)) aktifSayfa = targetPage;
                }
                const next = await sayfaOlustur(interaction, aktifTur, aktifSayfa);
                await yanit.yanitiDuzenle(i, next);
            });

            yanit.collectorSonlaninca(collector, session, () => message.edit({ components: [] }).catch(() => {}));
            return message;
        } catch (error) {
            console.warn('[Top Hatası]', error);
            return yanit.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Liderlik tablosu yüklenirken bir sorun oluştu.`, components: [] });
        }
    }
};
