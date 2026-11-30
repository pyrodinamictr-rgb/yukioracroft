'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');

/**
 * Yukiora Tech - Kumarhane & Oyun Masaları
 */

async function kumarLobiEmbedi(guildId, user) {
    const [rows] = await db.pool.query(
        'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
        [guildId, user.id]
    );
    const bakiye = Number(rows[0]?.bakiye || 0);

    return new EmbedBuilder()
        .setColor('#f1c40f')
        .setTitle(`${EMOJILER.chip_altin || ''} Kumarhane & Oyun Masaları`)
        .setThumbnail(user.displayAvatarURL())
        .setDescription(
            `Kasanın karşısına geçmeye cesaretin var mı? İster şansını slotta dene, ister yazı turayla paranı ikiye katla, istersen Rus ruletiyle kaderine meydan oku!\n\n` +
            `> ${EMOJILER.uyeler || EMOJILER.dev} **Oyuncu:** <@${user.id}>\n` +
            `> ${EMOJILER.ekonomi_para_torbasi || ''} **Cebindeki Para:** \`${bakiye.toLocaleString('tr-TR')} USDT\`\n\n` +
            `**Açık Masalar:**\n` +
            `* ${EMOJILER.chip_altin || ''} **Slot:** 3'ü bir arada gelirse parayı anında 3'e katlar!\n` +
            `* ${EMOJILER.zar_hareketli || ''} **Rus Ruleti:** 6 hazneli revolver, mermi çıkarsa 60 saniye yoğun bakım!\n` +
            `* ${EMOJILER.chip_kirmizi || ''} **Yazı Tura:** Ya hep ya hiç (%50 şansla x2 kazanç).\n\n` +
            `${EMOJILER.ampul || '💡'} **İpucu:** Komutlarda veya modalda bahis yerine \`all\` veya \`hepsi\` yazarak tüm paranızı tek seferde basabilirsiniz! (Örn: \`.bj all\`, \`.rulet all\`, \`.slot all\`)\n\n` +
            `*Aşağıdan masanı seç, şansın yaver gitsin!*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();
}

function kumarLobiButonlari() {
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('kumar_btn_slot')
            .setLabel('Slot Döndür')
            .setEmoji(btnEmoji(EMOJILER.chip_altin))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('kumar_btn_rusruleti')
            .setLabel('Rus Ruleti')
            .setEmoji(btnEmoji(EMOJILER.zar_hareketli))
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId('kumar_btn_yazitura')
            .setLabel('Yazı Tura At')
            .setEmoji(btnEmoji(EMOJILER.chip_kirmizi))
            .setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('kumar_btn_bakiye')
            .setLabel('Cüzdanı Yenile')
            .setEmoji(btnEmoji(EMOJILER.ekonomi_para_torbasi))
            .setStyle(ButtonStyle.Secondary)
    );

    return [row1, row2];
}

async function guvenliYanitla(interaction, payload) {
    if (interaction.deferred || interaction.replied) {
        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
            const { flags, ephemeral, ...diger } = payload;
            return await interaction.editReply(diger);
        }
        return await interaction.editReply(payload);
    }
    return await interaction.reply(payload);
}

module.exports = {
    kumarLobiEmbedi,
    kumarLobiButonlari,

    async etkilesimiIsle(interaction) {
        const customId = interaction.customId;
        const guildId = interaction.guild.id;
        const user = interaction.user;

        // 1. CÜZDAN GÜNCELLE
        if (customId === 'kumar_btn_bakiye') {
            const yeniEmbed = await kumarLobiEmbedi(guildId, user);
            const butonlar = kumarLobiButonlari();
            return await interaction.update({ embeds: [yeniEmbed], components: butonlar });
        }

        // 2. RUS RULETİ TETİKLE
        if (customId === 'kumar_btn_rusruleti') {
            const mermiMi = Math.floor(Math.random() * 6) === 0;
            if (mermiMi) {
                const member = interaction.member;
                if (member && member.moderatable && !member.permissions.has('Administrator')) {
                    await member.timeout(60_000, 'Kumarhane: Rus Ruletinde vuruldu').catch(() => null);
                }
                return await guvenliYanitla(interaction, {
                    content: `${EMOJILER.mermi || EMOJILER.ret} **GÜÜÜÜM!** Mermi patladı <@${user.id}>! Kafandan vuruldun, 60 saniye boyunca dinlen bakalım (susturuldun).`
                });
            } else {
                return await guvenliYanitla(interaction, {
                    content: `${EMOJILER.parilti || EMOJILER.onay} **KLİK!** Boş hazne denk geldi <@${user.id}>! Şeytanın bacağını kırdın, hayattasın!`
                });
            }
        }

        // 3. SLOT OYNA (MODAL)
        if (customId === 'kumar_btn_slot') {
            const modal = new ModalBuilder()
                .setCustomId('kumar_modal_slot')
                .setTitle('Slot Bahsi');

            const bahisInput = new TextInputBuilder()
                .setCustomId('slot_bahis')
                .setLabel('Kaç USDT koyuyorsun? (Veya "all")')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: 100 veya all')
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(bahisInput));
            return await interaction.showModal(modal);
        }

        // 4. YAZI TURA (MODAL)
        if (customId === 'kumar_btn_yazitura') {
            const modal = new ModalBuilder()
                .setCustomId('kumar_modal_yazitura')
                .setTitle('Yazı Tura Bahsi');

            const bahisInput = new TextInputBuilder()
                .setCustomId('yt_bahis')
                .setLabel('Kaç USDT basıyorsun? (Veya "all")')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: 100 veya all')
                .setRequired(true);

            const secimInput = new TextInputBuilder()
                .setCustomId('yt_secim')
                .setLabel('Yazı mı Tura mı?')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('yazi veya tura')
                .setRequired(true);

            modal.addComponents(
                new ActionRowBuilder().addComponents(bahisInput),
                new ActionRowBuilder().addComponents(secimInput)
            );
            return await interaction.showModal(modal);
        }

        // ================= MODAL SUBMITS =================
        if (interaction.isModalSubmit()) {
            if (customId === 'kumar_modal_slot') {
                const rawBahis = interaction.fields.getTextInputValue('slot_bahis').trim();
                let bahis = parseInt(rawBahis, 10);
                if (/^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(rawBahis)) {
                    const [bRows] = await db.pool.query('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, user.id]);
                    bahis = Math.max(0, Math.floor(Number(bRows[0]?.bakiye || 0)));
                }

                if (isNaN(bahis) || bahis <= 0) {
                    if (bahis === 0) {
                        return await guvenliYanitla(interaction, { content: `${EMOJILER.ret} Cüzdanında hiç USDT bulunmuyor! (Bakiye: 0 USDT)`, flags: 64 });
                    }
                    return await guvenliYanitla(interaction, { content: `${EMOJILER.ret} Düzgün bir sayı gir lütfen! (Örn: 200 veya all)`, flags: 64 });
                }

                const basarili = await db.withTransaction(async conn => {
                    const [bRows] = await conn.execute('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE', [guildId, user.id]);
                    if ((bRows[0]?.bakiye || 0) < bahis) return false;
                    await conn.execute('UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?', [bahis, guildId, user.id]);
                    return true;
                });

                if (!basarili) return await guvenliYanitla(interaction, { content: `${EMOJILER.ret} Cüzdanında bu kadar para yok ki!`, flags: 64 });

                const semboller = [
                    EMOJILER.chip_altin?.tag || '[ALTIN]',
                    EMOJILER.chip_kirmizi?.tag || '[KIRMIZI]',
                    EMOJILER.chip_siyah?.tag || '[SIYAH]',
                    EMOJILER.saritac?.tag || '[TAC]'
                ];
                const s1 = semboller[Math.floor(Math.random() * semboller.length)];
                const s2 = semboller[Math.floor(Math.random() * semboller.length)];
                const s3 = semboller[Math.floor(Math.random() * semboller.length)];

                const kazandiMi = (s1 === s2 && s2 === s3);
                const carpan = kazandiMi ? 3 : 0;
                const kazanc = bahis * carpan;

                if (kazandiMi) {
                    await db.pool.query('UPDATE ekonomi_sistemi SET bakiye = bakiye + ? WHERE guild_id = ? AND user_id = ?', [kazanc, guildId, user.id]);
                }

                return await guvenliYanitla(interaction, {
                    content: `${EMOJILER.chip_altin || ''} **[MAKARALAR DÖNDÜ]**\n\n` +
                        `[ ${s1} | ${s2} | ${s3} ]\n\n` +
                        (kazandiMi
                            ? `${EMOJILER.onay} **BÜYÜK VURGUN! 3'ü de tuttu!** \`+${kazanc.toLocaleString('tr-TR')} USDT\` cebe indi!`
                            : `${EMOJILER.ret} Kasa kazandı! \`-${bahis.toLocaleString('tr-TR')} USDT\` gitti. Bir el daha çevir bakalım!`)
                });
            }

            if (customId === 'kumar_modal_yazitura') {
                const rawBahis = interaction.fields.getTextInputValue('yt_bahis').trim();
                let bahis = parseInt(rawBahis, 10);
                if (/^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i.test(rawBahis)) {
                    const [bRows] = await db.pool.query('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, user.id]);
                    bahis = Math.max(0, Math.floor(Number(bRows[0]?.bakiye || 0)));
                }
                const secim = interaction.fields.getTextInputValue('yt_secim').toLowerCase().trim();

                if (isNaN(bahis) || bahis <= 0) {
                    if (bahis === 0) {
                        return await guvenliYanitla(interaction, { content: `${EMOJILER.ret} Cüzdanında hiç USDT bulunmuyor! (Bakiye: 0 USDT)`, flags: 64 });
                    }
                    return await guvenliYanitla(interaction, { content: `${EMOJILER.ret} Geçerli bir tutar yaz lütfen! (Örn: 200 veya all)`, flags: 64 });
                }

                const basarili = await db.withTransaction(async conn => {
                    const [bRows] = await conn.execute('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE', [guildId, user.id]);
                    if ((bRows[0]?.bakiye || 0) < bahis) return false;
                    await conn.execute('UPDATE ekonomi_sistemi SET bakiye = bakiye - ? WHERE guild_id = ? AND user_id = ?', [bahis, guildId, user.id]);
                    return true;
                });

                if (!basarili) return await guvenliYanitla(interaction, { content: `${EMOJILER.ret} Cüzdanında bu kadar bakiye yok!`, flags: 64 });

                const gelen = Math.random() < 0.5 ? 'yazi' : 'tura';
                const dogruMu = secim.startsWith(gelen.charAt(0));

                if (dogruMu) {
                    const kazanc = bahis * 2;
                    await db.pool.query('UPDATE ekonomi_sistemi SET bakiye = bakiye + ? WHERE guild_id = ? AND user_id = ?', [kazanc, guildId, user.id]);
                    return await guvenliYanitla(interaction, {
                        content: `${EMOJILER.chip_altin || EMOJILER.altin || ''} Para havada taklalar attı ve **${gelen.toUpperCase()}** geldi!\n> ${EMOJILER.onay} **BİLDİN!** Hesabına tam \`+${kazanc.toLocaleString('tr-TR')} USDT\` eklendi!`
                    });
                } else {
                    return await guvenliYanitla(interaction, {
                        content: `${EMOJILER.chip_altin || EMOJILER.altin || ''} Para döndü dolaştı ve **${gelen.toUpperCase()}** geldi!\n> ${EMOJILER.ret} **PATLADIN!** \`-${bahis.toLocaleString('tr-TR')} USDT\` kasaya kaldı.`
                    });
                }
            }
        }
    }
};