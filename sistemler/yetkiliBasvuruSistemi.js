'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ChannelType,
    PermissionFlagsBits
} = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');
const { COLORS, getEmoji, getBtnEmoji } = require('./tasarim/designSystem.js');

const YONETIM_ROL_ID = '1538109913757384734'; // Yönetim Ekibi
const YETKILI_ROL_ID = '1541475180830916648'; // Yetkili Ekibi
const VARSAYILAN_DESTEK_KATEGORI_ID = '1541517270663168030'; // Biletler Kategorisi
const VARSAYILAN_LOG_KANAL_ID = '1564183694019661914';       // Yetkili Başvuru Log Kanalı

/**
 * Kullanıcının yetkili başvuru işlemlerini yönetme yetkisi olup olmadığını denetler
 */
function yetkiliMi(interaction, ayarlar = {}) {
    const member = interaction.member;
    if (!member) return false;

    if (interaction.guild.ownerId === member.id) return true;
    if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
    if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return true;

    const ozelRol = ayarlar?.yetkili_basvuru?.yetkiliRolId;
    if (ozelRol && member.roles?.cache?.has(ozelRol)) return true;

    if (member.roles?.cache?.has(YONETIM_ROL_ID)) return true;
    if (member.roles?.cache?.has(YETKILI_ROL_ID)) return true;

    return false;
}

/**
 * Kullanıcının sunucu içi mesaj, ses ve seviye istatistiklerini getirir (Eski seviye & rol korumalı)
 */
async function kullaniciIstatistikleriniGetir(guildId, userId, member = null) {
    const [rows] = await db.pool.execute(
        'SELECT mesaj_sayisi, ses_suresi, xp, level, chat_xp, chat_level, ses_xp, ses_level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ? LIMIT 1',
        [guildId, userId]
    ).catch(() => [[]]);

    const row = rows?.[0] || {};
    const mesajSayisi = Number(row.mesaj_sayisi) || 0;
    const sesSuresi = Number(row.ses_suresi) || 0; // saniye cinsinden
    const level = Number(row.level) || 1;
    const chatLevel = Number(row.chat_level) || 1;
    const sesLevel = Number(row.ses_level) || 1;

    // Discord Rollerinden Seviye Tespiti (Eski Seviye & Rol Koruması)
    let rolSeviyesi = 0;
    let rolSesSeviyesi = 0;

    if (member && member.roles?.cache) {
        // Sunucu seviye rol eşleşmeleri
        const chatRolHaritasi = {
            '1538815439424192562': 5,
            '1538818802538651648': 10,
            '1541699155120881734': 15,
            '1541699436261019649': 20,
            '1541699721742131261': 25,
            '1541700019206357054': 30,
            '1541700225704403104': 40,
            '1541700497361342514': 50,
            '1541700661085995139': 60
        };

        const sesRolHaritasi = {
            '1564381766800638035': 5,
            '1564381829652283484': 10,
            '1564381832714395658': 15,
            '1564381833355993138': 20,
            '1564381834438250496': 30,
            '1564381835067400272': 40,
            '1564381840444362813': 50,
            '1564381944253251615': 60,
            '1564381951601811708': 70
        };

        for (const [rId, lvl] of Object.entries(chatRolHaritasi)) {
            if (member.roles.cache.has(rId) && lvl > rolSeviyesi) {
                rolSeviyesi = lvl;
            }
        }

        for (const [rId, lvl] of Object.entries(sesRolHaritasi)) {
            if (member.roles.cache.has(rId) && lvl > rolSesSeviyesi) {
                rolSesSeviyesi = lvl;
            }
        }

        // Rol isimlerinden Seviye / Level eşleştirme
        for (const role of member.roles.cache.values()) {
            const name = role.name.toLowerCase();
            const sesMatch = name.match(/ses\s*(?:seviye|level|lvl)?\s*(\d+)/i);
            if (sesMatch) {
                const sLvl = parseInt(sesMatch[1], 10);
                if (sLvl > rolSesSeviyesi) rolSesSeviyesi = sLvl;
            }
            const chatMatch = name.match(/(?:seviye|level|lvl)\s*(\d+)/i);
            if (chatMatch) {
                const cLvl = parseInt(chatMatch[1], 10);
                if (cLvl > rolSeviyesi) rolSeviyesi = cLvl;
            }
        }
    }

    const efektifChatLevel = Math.max(level, chatLevel, rolSeviyesi);
    const efektifSesLevel = Math.max(level, sesLevel, rolSesSeviyesi);

    // Eğer üyenin Discord rolünden gelen seviyesi DB'den yüksekse, DB'yi de sessizce güncelle
    if (rolSeviyesi > chatLevel || rolSesSeviyesi > sesLevel) {
        db.pool.execute(
            `INSERT INTO seviye_sistemi (guild_id, user_id, level, chat_level, ses_level)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                 level = GREATEST(level, VALUES(level)),
                 chat_level = GREATEST(chat_level, VALUES(chat_level)),
                 ses_level = GREATEST(ses_level, VALUES(ses_level))`,
            [guildId, userId, Math.max(efektifChatLevel, efektifSesLevel), efektifChatLevel, efektifSesLevel]
        ).catch(() => null);
    }

    return {
        mesajSayisi,
        sesSuresi,
        level: Math.max(level, efektifChatLevel, efektifSesLevel),
        chatLevel: efektifChatLevel,
        sesLevel: efektifSesLevel,
        rolSeviyesi,
        rolSesSeviyesi,
        eskiSeviyeGecerli: efektifChatLevel >= 5,
        eskiSesSeviyeGecerli: efektifSesLevel >= 5
    };
}

/**
 * Kullanıcının sicil kaydı olup olmadığını denetler
 */
async function kullaniciSicilKayitSayisi(guildId, userId) {
    const [rows] = await db.pool.execute(
        'SELECT COUNT(*) as toplam FROM kullanici_sicil WHERE guild_id = ? AND user_id = ?',
        [guildId, userId]
    ).catch(() => [[{ toplam: 0 }]]);

    return rows?.[0]?.toplam || 0;
}

/**
 * Başvuru panel mesajını ve butonlarını üretir (Kullanıcının ilettiği tam konsept)
 */
function olusturBasvuruPaneli(guildId = null) {
    const markaMotoru = require('./markaMotoru.js');
    const marka = markaMotoru.getMarkaSync(guildId);
    const botAdi = (marka.botAdi || 'Yukiora');
    const footerText = marka.footerMetni || 'Yukiora Tech';
    const embedColor = marka.anaRenk || COLORS.INFO;

    const embed1 = new EmbedBuilder()
        .setColor(embedColor)
        .setTitle(`${getEmoji('registration.staff')} ${botAdi} Yetkili Başvuru Merkezi`)
        .setDescription([
            `Yukiora ekibine katılarak topluluğun gelişimine katkı sağlamak isteyen adayların ilgili kategori şartlarını taşıması ve form sorularını eksiksiz yanıtlaması gerekir.\n`,
            `${getEmoji('community.chat')} **Sohbet Yetkilisi**\n`,
            `> **Başvuru Soruları:**`,
            `«01 ⟡ Adın nedir? (Belirtmek zorunda değilsin, nickin yeterlidir.)`,
            `02 ⟡ Günde ne kadar aktifsin?`,
            `03 ⟡ Yukiora'ya neler katmak istiyorsun?`,
            `04 ⟡ Chatte huzuru sağlayabileceğinden emin misin?`,
            `05 ⟡ Daha önce yetkililik yaptın mı?`,
            `06 ⟡ Sorun olursa veya büyürse üst yetkililere haber verebilir misin?`,
            `07 ⟡ Neden yetkili olmak istiyorsun?`,
            `08 ⟡ Kriz anında nasıl bir yol izlersin?»\n`,
            `˚ ✦ **SOHBET YETKİLİSİ ŞARTI**`,
            `«Chat kısmında **en az 5. Seviye veya 500 mesajınız** bulunmalıdır. Başvuru yapmadan önce bu şartı tamamlamanız gerekmektedir.»\n`,
            `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
            `₊˚ ✦ **PARTNER YETKİLİSİ**\n`,
            `"╰─➤ Başvuru Soruları"`,
            `«01 ⟡ Adın nedir? (Belirtmek zorunda değilsin, nickin yeterlidir.)`,
            `02 ⟡ Günde kaç partnerlik yapabilirsin?`,
            `03 ⟡ Daha önce hiç partner yetkilisi vb. oldun mu?`,
            `04 ⟡ Neden partner yetkilisi olmak istiyorsun?»\n`,
            `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
            `₊˚ ✦ **SES YETKİLİSİ**\n`,
            `"╰─➤ Başvuru Soruları"`,
            `«01 ⟡ Adın nedir? (Belirtmek zorunda değilsin, nickin yeterlidir.)`,
            `02 ⟡ Günde kaç saat seste aktif olabilirsin?`,
            `03 ⟡ Sorun olursa veya büyürse üst yetkililere haber verebilir misin?`,
            `04 ⟡ Daha önce hiç ses yetkilisi vb. oldun mu?`,
            `05 ⟡ Neden ses yetkilisi olmak istiyorsun?`,
            `06 ⟡ Kriz anında nasıl bir yol izlersin?»\n`,
            `₊˚ ✦ **SES YETKİLİSİ ŞARTI**`,
            `«Ses kanallarında **en az 5. Seviye veya 2 saat** aktif olmanız gerekmektedir. Aktifliğinizi düzenli olarak sürdürmeniz beklenmektedir.»`
        ].join('\n'))
        .setFooter({ text: footerText, iconURL: marka.logoURL || undefined });

    const embed2 = new EmbedBuilder()
        .setColor(embedColor)
        .setTitle(`${getEmoji('security.shield')} Genel Kurallar & Başvuru Sistemi`)
        .setDescription([
            `«01 ⟡ Minimum yaş sınırı 17'dir.`,
            `02 ⟡ Aktifliğinizi sağlamalı ve sürdürmelisiniz.`,
            `03 ⟡ Yetkililere ve üyelere karşı saygılı olmalısınız.`,
            `04 ⟡ Ragebait, küçümseme ve alay etmek yasaktır.`,
            `05 ⟡ Sunucunun tagını almak zorunludur.`,
            `06 ⟡ Sicilinizin temiz olması gerekmektedir.»\n`,
            `${getEmoji('ui.info')} **Önemli Bilgilendirme**\n`,
            `> "Ben nasıl olsa yetkiliyim, bana kurallar işlemez." düşüncesi kesinlikle kabul edilmez. Yetkili olmak, kuralların dışında kalmak değil; tüm üyelere örnek olmaktır.\n`,
            `> Yetkilik yalnızca bir unvan değil; sorumluluk, sabır ve ekip çalışmasıdır. Görevini kötüye kullanan yetkililer hakkında gerekli işlem uygulanır.\n`,
            `${getEmoji('registration.card')} **Başvuru Süreci**\n`,
            `Aşağıdaki pozisyon butonlarından birini seçerek başvuru formunu doldurabilirsiniz. Başvurular yönetim ekibi tarafından incelendikten sonra dönüş yapılır.\n`,
            `*Başvurular yalnızca destek sistemi ve bot üzerinden alınmaktadır.*`
        ].join('\n'))
        .setFooter({ text: footerText, iconURL: marka.logoURL || undefined })
        .setTimestamp();

    const chatBtn = new ButtonBuilder()
        .setCustomId('yetkili_basvuru_pozisyon:sohbet')
        .setLabel('Sohbet Yetkilisi Başvurusu')
        .setStyle(ButtonStyle.Success);
    const chatEmj = getBtnEmoji('community.chat') || btnEmoji(EMOJILER.rozet_uyeler);
    if (chatEmj) chatBtn.setEmoji(chatEmj);

    const partnerBtn = new ButtonBuilder()
        .setCustomId('yetkili_basvuru_pozisyon:partner')
        .setLabel('Partner Yetkilisi Başvurusu')
        .setStyle(ButtonStyle.Primary);
    const partEmj = getBtnEmoji('community.partner') || btnEmoji(EMOJILER.log_partner);
    if (partEmj) partnerBtn.setEmoji(partEmj);

    const voiceBtn = new ButtonBuilder()
        .setCustomId('yetkili_basvuru_pozisyon:ses')
        .setLabel('Ses Yetkilisi Başvurusu')
        .setStyle(ButtonStyle.Success);
    const voiceEmj = getBtnEmoji('community.voice') || btnEmoji(EMOJILER.ses);
    if (voiceEmj) voiceBtn.setEmoji(voiceEmj);

    const row = new ActionRowBuilder().addComponents(chatBtn, partnerBtn, voiceBtn);

    return { embeds: [embed1, embed2], components: [row] };
}

/**
 * Destek sisteminden veya doğrudan başvuru yapan kullanıcıya pozisyon seçim menüsünü gönderir
 */
async function pozisyonMenusuGonder(interaction) {
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('yetkili_basvuru_pozisyon:sohbet')
            .setLabel('Sohbet Yetkilisi Başvurusu')
            .setEmoji(btnEmoji(EMOJILER.rozet_uyeler))
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('yetkili_basvuru_pozisyon:partner')
            .setLabel('Partner Yetkilisi Başvurusu')
            .setEmoji(btnEmoji(EMOJILER.log_partner))
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId('yetkili_basvuru_pozisyon:ses')
            .setLabel('Ses Yetkilisi Başvurusu')
            .setEmoji(btnEmoji(EMOJILER.ses))
            .setStyle(ButtonStyle.Success)
    );

    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJILER.parilti || ''} 𓂃 ࣪˖ YUKİORA YETKİLİ BAŞVURU MASASI 𓂃 ࣪˖`)
        .setDescription([
            `«Yukiora ailesine katkı sağlamak, ekibimizin bir parçası olmak ve sunucumuzun gelişimine destek vermek için lütfen başvurmak istediğiniz pozisyonu seçiniz.»\n`,
            `˚ ✦ **POZİSYONLAR VE GEREKSİNİMLER**`,
            `• **Sohbet Yetkilisi:** En az 5. Seviye veya 500 metin mesajı şartı aranmaktadır.`,
            `• **Partner Yetkilisi:** Günlük aktif partnerlik ve iletişim beklenmektedir.`,
            `• **Ses Yetkilisi:** En az 5. Seviye veya 2 saat seste aktiflik şartı aranmaktadır.\n`,
            `*Butona tıkladığınızda başvuru soruları form olarak açılacaktır.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' });

    if (interaction.deferred || interaction.replied) {
        return interaction.editReply({ embeds: [embed], components: [row] });
    }
    return interaction.reply({ embeds: [embed], components: [row], flags: 64 });
}

/**
 * Güvenli Etkileşim Yanıtlayıcısı (Deferred/Replied çakışmalarını önler)
 */
async function guvenliEtkilesimYaniti(interaction, payload) {
    if (interaction.deferred || interaction.replied) {
        return await interaction.editReply(payload).catch(() => {});
    }
    return await interaction.reply(payload).catch(() => {});
}

async function guvenliModalGoster(interaction, modal) {
    if (interaction.deferred || interaction.replied) {
        return await interaction.editReply({
            content: `${EMOJILER.ret} Başvuru formu zaman aşımına uğradı veya oturum kapandı. Lütfen butona tekrar tıklayınız.`
        }).catch(() => {});
    }
    return await interaction.showModal(modal);
}

/**
 * Pozisyon butonuna basıldığında şartları denetler ve uygunsa modali açar
 */
async function pozisyonSeciminiIsle(interaction, pozisyonKodu) {
    const guild = interaction.guild;
    const user = interaction.user;

    const ayarlar = await db.veriyiGetir(guild.id);
    const basvuruAyarlari = ayarlar?.yetkili_basvuru || { aktif: true };

    if (basvuruAyarlari.aktif === false) {
        return guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Yetkili başvuruları şu an için kapalıdır. Yeni alım dönemi duyurulduğunda tekrar başvurabilirsiniz.`,
            flags: 64
        });
    }

    // Beklemede başvuru kontrolü
    const [bekleyenler] = await db.pool.execute(
        'SELECT id, pozisyon FROM yetkili_basvurulari WHERE guild_id = ? AND user_id = ? AND durum = "beklemede" LIMIT 1',
        [guild.id, user.id]
    ).catch(() => [[]]);

    if (bekleyenler && bekleyenler.length > 0) {
        return guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Halihazırda inceleme aşamasında olan bir **${bekleyenler[0].pozisyon || 'Yetkili'}** başvurunuz bulunmaktadır (Başvuru No: #${bekleyenler[0].id}). Lütfen yönetimimizin değerlendirmesini bekleyiniz.`,
            flags: 64
        });
    }

    const stats = await kullaniciIstatistikleriniGetir(guild.id, user.id, interaction.member);

    // 1. SOHBET YETKİLİSİ ŞARTI: En az 5. Seviye VEYA en az 500 mesaj (Eski seviye & rol sayılır)
    if (pozisyonKodu === 'sohbet') {
        const sartSaglandi = stats.chatLevel >= 5 || stats.level >= 5 || stats.rolSeviyesi >= 5 || stats.mesajSayisi >= 500;
        if (!sartSaglandi) {
            return guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret || '❌'} **Başvuru Şartı Sağlanamadı!**\n\nSohbet Yetkilisi olabilmek için chat kısmında **en az 5. Seviye veya 500 mesajınız** bulunmalıdır.\n> Mevcut Durumunuz: **Seviye ${stats.chatLevel ?? 0}** / 5 • **${stats.mesajSayisi ?? 0}** / 500 Mesaj\nLütfen aktifliğinizi tamamladıktan sonra tekrar başvurunuz.`,
                flags: 64
            });
        }

        const modal = new ModalBuilder()
            .setCustomId('yetkili_modal:sohbet')
            .setTitle('Sohbet Yetkilisi Başvuru Formu');

        modal.addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('ad_nick_yas')
                    .setLabel('01- Adın/Nickin ve Yaşın')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: Melis / 19')
                    .setMinLength(2)
                    .setMaxLength(45)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('aktiflik_deneyim')
                    .setLabel('02- Aktifliğin & Önceki Yetkililiklerin?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Günde kaç saat aktifsin? Daha önce yetkililik yaptın mı?')
                    .setMinLength(5)
                    .setMaxLength(600)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('katkilar_neden')
                    .setLabel('03- Yukiora\'ya Katkıların & Neden Biz?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Yukiora\'ya neler katmak istiyorsun? Neden yetkili olmak istiyorsun?')
                    .setMinLength(10)
                    .setMaxLength(800)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('huzur_kriz')
                    .setLabel('04- Chat Huzuru & Kriz Yönetimi?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Chatte huzuru sağlayabileceğinden emin misin? Kriz anında nasıl yol izlersin?')
                    .setMinLength(10)
                    .setMaxLength(800)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('ust_yetkili')
                    .setLabel('05- Sorunda Üst Yetkiliye Haber Verme?')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Sorun olursa veya büyürse üst yetkililere haber verebilir misin?')
                    .setMaxLength(100)
                    .setRequired(true)
            )
        );

        return await guvenliModalGoster(interaction, modal);
    }

    // 2. SES YETKİLİSİ ŞARTI: En az 5. Ses Seviyesi VEYA en az 2 saat ses aktifliği (Eski seviye & rol sayılır)
    if (pozisyonKodu === 'ses') {
        const gerekliSaniye = 2 * 3600; // 7200 saniye
        const sartSaglandi = stats.sesLevel >= 5 || stats.level >= 5 || stats.rolSesSeviyesi >= 5 || stats.sesSuresi >= gerekliSaniye;
        if (!sartSaglandi) {
            const saat = Math.floor(stats.sesSuresi / 3600);
            const dakika = Math.floor((stats.sesSuresi % 3600) / 60);
            return guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret || '❌'} **Başvuru Şartı Sağlanamadı!**\n\nSes Yetkilisi olabilmek için ses odalarında **en az 5. Seviye veya 2 saat** aktiflik bulunmalıdır.\n> Mevcut Durumunuz: **Ses Seviyesi ${stats.sesLevel ?? 0}** / 5 • **${saat} saat ${dakika} dk** / 2 saat\nLütfen ses odalarında aktifliğinizi tamamladıktan sonra tekrar başvurunuz.`,
                flags: 64
            });
        }

        const modal = new ModalBuilder()
            .setCustomId('yetkili_modal:ses')
            .setTitle('Ses Yetkilisi Başvuru Formu');

        modal.addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('ad_nick_yas')
                    .setLabel('01- Adın/Nickin ve Yaşın')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: Arda / 20')
                    .setMinLength(2)
                    .setMaxLength(45)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('gunluk_ses')
                    .setLabel('02- Günde Kaç Saat Seste Aktifsin?')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: Günde 4-6 saat ses odalarındayım')
                    .setMinLength(3)
                    .setMaxLength(100)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('deneyim_neden')
                    .setLabel('03- Ses Yetkililiği Deneyimi & Neden?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Daha önce ses yetkilisi oldun mu? Neden ses yetkilisi olmak istiyorsun?')
                    .setMinLength(10)
                    .setMaxLength(800)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('kriz_haber')
                    .setLabel('04- Kriz Anı & Üst Yetkili İletişimi')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Sorun olursa üst yetkililere haber verir misin? Krizde nasıl yol izlersin?')
                    .setMinLength(10)
                    .setMaxLength(800)
                    .setRequired(true)
            )
        );

        return await guvenliModalGoster(interaction, modal);
    }

    // 3. PARTNER YETKİLİSİ: Şart yok
    if (pozisyonKodu === 'partner') {
        const modal = new ModalBuilder()
            .setCustomId('yetkili_modal:partner')
            .setTitle('Partner Yetkilisi Başvuru Formu');

        modal.addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('ad_nick_yas')
                    .setLabel('01- Adın/Nickin ve Yaşın')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: Ece / 18')
                    .setMinLength(2)
                    .setMaxLength(45)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('gunluk_partnerlik')
                    .setLabel('02- Günde Kaç Partnerlik Yapabilirsin?')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: Günde 10-15 partnerlik yapabilirim')
                    .setMinLength(2)
                    .setMaxLength(100)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('deneyim')
                    .setLabel('03- Önceki Partner Yetkililiği Deneyimi?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Daha önce hiç partner yetkilisi oldun mu? Hangi sunucularda?')
                    .setMinLength(5)
                    .setMaxLength(800)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('neden_biz')
                    .setLabel('04- Neden Partner Yetkilisi İstiyorsun?')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('Neden partner yetkilisi olmak istiyorsun?')
                    .setMinLength(10)
                    .setMaxLength(800)
                    .setRequired(true)
            )
        );

        return await guvenliModalGoster(interaction, modal);
    }
}

/**
 * Log kanalını bulur veya otomatik getirir
 */
async function logKanaliniBul(guild) {
    const ayarlar = await db.veriyiGetir(guild.id).catch(() => null);
    const hedefId = ayarlar?.yetkili_basvuru?.logKanalId || VARSAYILAN_LOG_KANAL_ID;
    const kanal = guild.channels.cache.get(hedefId);
    if (kanal && kanal.isTextBased()) return kanal;

    return guild.channels.cache.find(c =>
        c.isTextBased() && (c.name.includes('yetkili-basvuru') || c.name.includes('yetkili-başvuru') || c.name.includes('basvuru-log') || c.name.includes('tünelde-awp-var'))
    ) || null;
}

/**
 * Başvuru Modal Yanıtı
 */
async function modalGonderimiIsle(interaction) {
    const customId = interaction.customId;
    const pozisyonKodu = customId.split(':')[1] || 'sohbet';
    const pozisyonAdi = pozisyonKodu === 'sohbet'
        ? 'Sohbet Yetkilisi'
        : (pozisyonKodu === 'ses' ? 'Ses Yetkilisi' : 'Partner Yetkilisi');

    const guild = interaction.guild;
    const user = interaction.user;

    if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply({ flags: 64 });
    }

    let adNickYas = interaction.fields.getTextInputValue('ad_nick_yas')?.trim() || 'Belirtilmedi';
    let soru2 = '';
    let soru3 = '';
    let soru4 = '';
    let soru5 = '';

    if (pozisyonKodu === 'sohbet') {
        soru2 = interaction.fields.getTextInputValue('aktiflik_deneyim')?.trim() || '';
        soru3 = interaction.fields.getTextInputValue('katkilar_neden')?.trim() || '';
        soru4 = interaction.fields.getTextInputValue('huzur_kriz')?.trim() || '';
        soru5 = interaction.fields.getTextInputValue('ust_yetkili')?.trim() || '';
    } else if (pozisyonKodu === 'ses') {
        soru2 = interaction.fields.getTextInputValue('gunluk_ses')?.trim() || '';
        soru3 = interaction.fields.getTextInputValue('deneyim_neden')?.trim() || '';
        soru4 = interaction.fields.getTextInputValue('kriz_haber')?.trim() || '';
    } else if (pozisyonKodu === 'partner') {
        soru2 = interaction.fields.getTextInputValue('gunluk_partnerlik')?.trim() || '';
        soru3 = interaction.fields.getTextInputValue('deneyim')?.trim() || '';
        soru4 = interaction.fields.getTextInputValue('neden_biz')?.trim() || '';
    }

    try {
        const [res] = await db.pool.execute(
            `INSERT INTO yetkili_basvurulari 
            (guild_id, user_id, pozisyon, kullanici_adi, ad_yas, aktiflik_suresi, deneyim, neden_biz, ek_bilgi, durum) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'beklemede')`,
            [
                guild.id,
                user.id,
                pozisyonAdi,
                user.tag || user.username,
                adNickYas,
                soru2,
                soru3,
                soru4,
                soru5
            ]
        );

        const basvuruId = res.insertId;
        const logKanali = await logKanaliniBul(guild);

        const stats = await kullaniciIstatistikleriniGetir(guild.id, user.id, interaction.member);
        const sicilSayisi = await kullaniciSicilKayitSayisi(guild.id, user.id);

        const saat = Math.floor(stats.sesSuresi / 3600);
        const dakika = Math.floor((stats.sesSuresi % 3600) / 60);

        if (logKanali) {
            const member = interaction.member;
            const hesapZamani = Math.floor(user.createdTimestamp / 1000);
            const katilimZamani = Math.floor((member?.joinedTimestamp || Date.now()) / 1000);

            const chatSartGecildi = stats.chatLevel >= 5 || stats.level >= 5 || stats.rolSeviyesi >= 5 || stats.mesajSayisi >= 500;
            const sesSartGecildi = stats.sesLevel >= 5 || stats.level >= 5 || stats.rolSesSeviyesi >= 5 || stats.sesSuresi >= 7200;

            const logEmbed = new EmbedBuilder()
                .setColor(COLORS.INFO)
                .setAuthor({
                    name: `${user.tag || user.username} • Yeni Yetkili Adayı`,
                    iconURL: user.displayAvatarURL()
                })
                .setTitle(`${getEmoji('registration.staff')} Yeni ${pozisyonAdi} Başvurusu (#${basvuruId})`)
                .setDescription([
                    `**Aday:** <@${user.id}> (\`${user.tag || user.username}\` • \`${user.id}\`)`,
                    `**Başvurulan Görev:** \`${pozisyonAdi}\`\n`,
                    `${getEmoji('tech.stats')} **Sunucu İçi İstatistik & Kriter Doğrulaması**`,
                    `> **Sohbet & Seviye:** \`Seviye ${stats.chatLevel ?? stats.level ?? 0}\` • \`${stats.mesajSayisi ?? 0}\` Mesaj ${chatSartGecildi ? `${getEmoji('status.success')} (Şart Sağlandı)` : ''}`,
                    `> **Ses Aktifliği:** \`Ses Seviyesi ${stats.sesLevel ?? stats.level ?? 0}\` • \`${saat} sa ${dakika} dk\` ${sesSartGecildi ? `${getEmoji('status.success')} (Şart Sağlandı)` : ''}`,
                    `> **Sicil Durumu:** ${sicilSayisi === 0 ? `${getEmoji('status.success')} Temiz (0 Ceza)` : `${getEmoji('status.warning')} Dikkat: \`${sicilSayisi}\` Ceza Kaydı Var`}`,
                    `> **Hesap Açılışı:** <t:${hesapZamani}:R> (<t:${hesapZamani}:d>)`,
                    `> **Sunucuya Giriş:** <t:${katilimZamani}:R>\n`,
                    `${getEmoji('registration.card')} **Başvuru Form Yanıtları**`,
                    `• **Ad / Nick & Yaş:** \`${adNickYas}\``,
                    `• **Aktiflik / Kota:** \`${soru2}\``,
                    `• **Deneyim & Neden Biz:**\n> ${soru3.split('\n').join('\n> ')}`,
                    `• **Huzur / Kriz Yönetimi / Detaylar:**\n> ${soru4.split('\n').join('\n> ')}`,
                    soru5 ? `• **Ek Bilgi / İletişim:** \`${soru5}\`` : ''
                ].filter(Boolean).join('\n'))
                .setFooter({ text: 'Yukiora Tech • Yetkili Başvuru Sistemi' })
                .setTimestamp();

            const approveBtn = new ButtonBuilder()
                .setCustomId(`yetkili_basvuru_onay:${basvuruId}`)
                .setLabel('Onayla (Mülakat Odası Aç)')
                .setStyle(ButtonStyle.Success);
            const appEmj = getBtnEmoji('ui.confirm');
            if (appEmj) approveBtn.setEmoji(appEmj);

            const denyBtn = new ButtonBuilder()
                .setCustomId(`yetkili_basvuru_red:${basvuruId}`)
                .setLabel('Reddet')
                .setStyle(ButtonStyle.Danger);
            const denEmj = getBtnEmoji('ui.cancel');
            if (denEmj) denyBtn.setEmoji(denEmj);

            const actionRow = new ActionRowBuilder().addComponents(approveBtn, denyBtn);

            const logMesaj = await logKanali.send({
                content: `<@&${YONETIM_ROL_ID}> Yeni **${pozisyonAdi}** başvurusu geldi!`,
                embeds: [logEmbed],
                components: [actionRow]
            });

            await db.pool.execute(
                'UPDATE yetkili_basvurulari SET log_mesaj_id = ? WHERE id = ?',
                [logMesaj.id, basvuruId]
            );
        }

        return interaction.editReply({
            content: `${EMOJILER.onay} **${pozisyonAdi} Başvurunuz Başarıyla Alındı!**\n\nBaşvurunuz veritabanımıza kaydedildi ve yönetim ekibimize iletildi (Başvuru No: \`#${basvuruId}\`).\nBaşvurunuz incelendiğinde botumuz tarafından özel mesaj (DM) ile bilgilendirileceksiniz.\nYukiora ailesine gösterdiğiniz ilgi için teşekkür ederiz!`
        });
    } catch (err) {
        console.error('[HATA - modalGonderimiIsle]', err);
        return interaction.editReply({
            content: `${EMOJILER.ret} Başvurunuz kaydedilirken bir hata oluştu: ${err.message}`
        });
    }
}

/**
 * Başvuruyu onaylar, mülakat ticket kanalını açar, log embedini günceller ve DM gönderir
 */
async function basvuruOnayla(guild, basvuruId, yetkiliUser, interaction = null) {
    const [rows] = await db.pool.execute(
        'SELECT * FROM yetkili_basvurulari WHERE id = ? AND guild_id = ? LIMIT 1',
        [basvuruId, guild.id]
    );

    if (!rows || rows.length === 0) {
        if (interaction) return interaction.reply({ content: `${EMOJILER.ret} Başvuru kaydı bulunamadı.`, flags: 64 });
        return { success: false, error: 'Başvuru bulunamadı' };
    }

    const basvuru = rows[0];
    if (basvuru.durum !== 'beklemede') {
        const msg = `${EMOJILER.ret} Bu başvuru zaten sonuçlandırılmış (Durum: \`${basvuru.durum}\`).`;
        if (interaction) return interaction.reply({ content: msg, flags: 64 });
        return { success: false, error: msg };
    }

    // Mülakat kanalını Biletler kategorisi altına aç
    let kategori = guild.channels.cache.get(VARSAYILAN_DESTEK_KATEGORI_ID);
    if (!kategori || kategori.type !== ChannelType.GuildCategory) {
        kategori = guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && (c.name.toLowerCase().includes('bilet') || c.name.toLowerCase().includes('destek')));
    }

    const adayUser = await guild.client.users.fetch(basvuru.user_id).catch(() => null);
    const adayMember = adayUser ? await guild.members.fetch(adayUser.id).catch(() => null) : null;
    const kanalAdi = `mülakat-${(adayUser?.username || 'aday').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase().slice(0, 15) || basvuruId}`;

    let mulakatKanali = null;
    try {
        mulakatKanali = await guild.channels.create({
            name: kanalAdi,
            type: ChannelType.GuildText,
            parent: kategori ? kategori.id : null,
            topic: `Yukiora Yetkili Mülakat Odası • Aday: ${adayUser?.tag || basvuru.kullanici_adi} (#${basvuruId})`,
            permissionOverwrites: [
                {
                    id: guild.roles.everyone.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: guild.members.me.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ManageChannels]
                },
                ...(adayMember ? [{
                    id: adayMember.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles]
                }] : []),
                ...(guild.roles.cache.has(YONETIM_ROL_ID) ? [{
                    id: YONETIM_ROL_ID,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
                }] : [])
            ]
        });
    } catch (err) {
        console.error('[HATA - mulakatKanaliOlustur]', err);
    }

    await db.pool.execute(
        'UPDATE yetkili_basvurulari SET durum = "onaylandi", inceleyen_id = ?, ticket_kanal_id = ? WHERE id = ?',
        [yetkiliUser.id, mulakatKanali?.id || null, basvuruId]
    );

    // Mülakat kanalına karşılama mesajı at
    if (mulakatKanali) {
        const mulakatEmbed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.parilti || ''} Yukiora Yetkili Mülakat Masası`)
            .setDescription([
                `Hoş geldin <@${basvuru.user_id}>! **${basvuru.pozisyon || 'Yetkili'}** başvurunuz ön incelemeyi başarıyla geçti.`,
                '',
                `Bu özel kanal mülakat süreciniz için oluşturulmuştur. Yönetim ekibimiz en kısa sürede sizinle buradan iletişime geçecektir.`,
                '',
                `• **Başvuru ID:** \`#${basvuruId}\``,
                `• **İnceleyen Yetkili:** <@${yetkiliUser.id}>`,
                `• **Başvurulan Pozisyon:** \`${basvuru.pozisyon || 'Yetkili Ekibi'}\``
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const mulakatRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`yetkili_mulakat_kapat:${basvuruId}`)
                .setLabel('Mülakatı Sonlandır & Kapat')
                .setStyle(ButtonStyle.Danger)
                .setEmoji(btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret))
        );

        await mulakatKanali.send({
            content: `<@${basvuru.user_id}> <@&${YONETIM_ROL_ID}> Mülakat odası hazır!`,
            embeds: [mulakatEmbed],
            components: [mulakatRow]
        });
    }

    // Adaya DM gönder
    if (adayUser) {
        adayUser.send({
            content: `${EMOJILER.onay} **Tebrikler! Yukiora ${basvuru.pozisyon || 'Yetkili'} Başvurunuz Ön İncelemeyi Geçti!**\n\n` +
                `Başvurunuz yönetimimiz tarafından onaylandı ve sizin için özel mülakat odası açıldı:\n` +
                (mulakatKanali ? `> Mülakat Kanalınız: <#${mulakatKanali.id}>\n\n` : '') +
                `Lütfen kanala katılarak yönetim ekibimizin sorularını bekleyiniz. Başarılar dileriz!`
        }).catch(() => {});
    }

    // Log mesajını güncelle
    if (basvuru.log_mesaj_id) {
        const logKanali = await logKanaliniBul(guild);
        if (logKanali) {
            const eskiMesaj = await logKanali.messages.fetch(basvuru.log_mesaj_id).catch(() => null);
            if (eskiMesaj && eskiMesaj.embeds.length > 0) {
                const yetkiliEtiket = yetkiliUser.id === 'Dashboard' ? (yetkiliUser.tag || 'Dashboard Yetkilisi') : `<@${yetkiliUser.id}>`;
                const guncelEmbed = EmbedBuilder.from(eskiMesaj.embeds[0])
                    .setColor('#2ecc71')
                    .spliceFields(-1, 1, {
                        name: 'Durum',
                        value: `${EMOJILER.onay} **Onaylandı** (İnceleyen: ${yetkiliEtiket}${mulakatKanali ? ` • Mülakat: <#${mulakatKanali.id}>` : ''})`,
                        inline: false
                    });

                await eskiMesaj.edit({ embeds: [guncelEmbed], components: [] }).catch(() => {});
            }
        }
    }

    if (interaction) {
        return interaction.reply({
            content: `${EMOJILER.onay} Başvuru (#${basvuruId}) onaylandı! Mülakat odası: ${mulakatKanali ? `<#${mulakatKanali.id}>` : 'Açılamadı'}.`,
            flags: 64
        });
    }

    return { success: true, channelId: mulakatKanali?.id };
}

/**
 * Başvuruyu reddeder, adaya DM gönderir ve log embedini günceller
 */
async function basvuruReddet(guild, basvuruId, yetkiliUser, sebep = 'Belirtilmedi', interaction = null) {
    const [rows] = await db.pool.execute(
        'SELECT * FROM yetkili_basvurulari WHERE id = ? AND guild_id = ? LIMIT 1',
        [basvuruId, guild.id]
    );

    if (!rows || rows.length === 0) {
        if (interaction) return interaction.reply({ content: `${EMOJILER.ret} Başvuru kaydı bulunamadı.`, flags: 64 });
        return { success: false, error: 'Başvuru bulunamadı' };
    }

    const basvuru = rows[0];
    if (basvuru.durum !== 'beklemede') {
        const msg = `${EMOJILER.ret} Bu başvuru zaten sonuçlandırılmış (Durum: \`${basvuru.durum}\`).`;
        if (interaction) return interaction.reply({ content: msg, flags: 64 });
        return { success: false, error: msg };
    }

    await db.pool.execute(
        'UPDATE yetkili_basvurulari SET durum = "reddedildi", inceleyen_id = ?, red_sebebi = ? WHERE id = ?',
        [yetkiliUser.id, sebep, basvuruId]
    );

    // Adaya DM gönder
    if (basvuru.user_id) {
        const adayUser = await guild.client?.users?.fetch(basvuru.user_id).catch(() => null);
        if (adayUser) {
            adayUser.send({
                content: `${EMOJILER.ret} **Yukiora ${basvuru.pozisyon || 'Yetkili'} Başvuru Güncellemesi:**\n\n` +
                    `Sunucumuza yapmış olduğunuz yetkili başvurunuz değerlendirilmiş ancak aşağıdaki gerekçe sebebiyle olumlu sonuçlandırılamamıştır:\n` +
                    `> **Gerekçe:** ${sebep}\n\n` +
                    `Yukiora ailesine gösterdiğiniz ilgi ve ayırdığınız vakit için teşekkür ederiz.`
            }).catch(() => {});
        }
    }

    // Log mesajını güncelle
    if (basvuru.log_mesaj_id) {
        const logKanali = await logKanaliniBul(guild);
        if (logKanali) {
            const eskiMesaj = await logKanali.messages.fetch(basvuru.log_mesaj_id).catch(() => null);
            if (eskiMesaj && eskiMesaj.embeds.length > 0) {
                const yetkiliEtiket = yetkiliUser.id === 'Dashboard' ? (yetkiliUser.tag || 'Dashboard Yetkilisi') : `<@${yetkiliUser.id}>`;
                const guncelEmbed = EmbedBuilder.from(eskiMesaj.embeds[0])
                    .setColor('#e74c3c')
                    .spliceFields(-1, 1, {
                        name: 'Durum',
                        value: `${EMOJILER.ret} **Reddedildi** (İnceleyen: ${yetkiliEtiket} • Gerekçe: \`${sebep}\`)`,
                        inline: false
                    });

                await eskiMesaj.edit({ embeds: [guncelEmbed], components: [] }).catch(() => {});
            }
        }
    }

    if (interaction) {
        return interaction.reply({
            content: `${EMOJILER.onay} Başvuru (#${basvuruId}) başarıyla reddedildi ve adaya DM bilgilendirmesi iletildi.`,
            flags: 64
        });
    }

    return { success: true };
}

/**
 * Başvuru Red Modal Açımı ve Sonuçlandırma
 */
async function etkilesimiIsle(interaction) {
    const customId = interaction.customId;
    const guild = interaction.guild;
    const user = interaction.user;

    // 0. Başvuru Başlat Butonu (Destek Kanalları & Paneller)
    if (customId === 'yetkili_basvuru_baslat') {
        return pozisyonMenusuGonder(interaction);
    }

    // 1. Pozisyon Butonları
    if (customId.startsWith('yetkili_basvuru_pozisyon:')) {
        const pozisyonKodu = customId.split(':')[1];
        return pozisyonSeciminiIsle(interaction, pozisyonKodu);
    }

    // 2. Başvuru Modal Gönderimi
    if (interaction.isModalSubmit() && customId.startsWith('yetkili_modal:')) {
        return modalGonderimiIsle(interaction);
    }

    // 3. Yetkili Onay Butonu
    if (customId.startsWith('yetkili_basvuru_onay:')) {
        if (!yetkiliMi(interaction)) {
            return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu işlem yalnızca yönetim ekibi içindir!`, flags: 64 });
        }
        const basvuruId = customId.split(':')[1];
        return basvuruOnayla(guild, basvuruId, user, interaction);
    }

    // 4. Yetkili Red Butonu (Modal aç)
    if (customId.startsWith('yetkili_basvuru_red:')) {
        if (!yetkiliMi(interaction)) {
            return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu işlem yalnızca yönetim ekibi içindir!`, flags: 64 });
        }
        const basvuruId = customId.split(':')[1];

        const modal = new ModalBuilder()
            .setCustomId(`yetkili_red_modal:${basvuruId}`)
            .setTitle('Başvuru Reddetme Gerekçesi');

        const input = new TextInputBuilder()
            .setCustomId('red_sebebi')
            .setLabel('Red Gerekçesi (Adaya DM ile iletilecektir)')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Örn: Yaş sınırı kriteri / Yetersiz aktiflik süresi...')
            .setMinLength(5)
            .setMaxLength(500)
            .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(input));
        return await guvenliModalGoster(interaction, modal);
    }

    // 5. Red Modal Submit
    if (interaction.isModalSubmit() && customId.startsWith('yetkili_red_modal:')) {
        const basvuruId = customId.split(':')[1];
        const sebep = interaction.fields.getTextInputValue('red_sebebi').trim();
        return basvuruReddet(guild, basvuruId, user, sebep, interaction);
    }

    // 6. Mülakat Kanalı Kapat Butonu
    if (customId.startsWith('yetkili_mulakat_kapat:')) {
        if (!yetkiliMi(interaction)) {
            return interaction.reply({ content: `${EMOJILER.ret} Bu işlem yalnızca yönetim ekibi içindir!`, flags: 64 });
        }
        await interaction.reply({ content: `${EMOJILER.kum_saati} Mülakat kanalı 5 saniye içerisinde siliniyor...` });
        setTimeout(() => {
            interaction.channel?.delete().catch(() => {});
        }, 5000);
    }
}

module.exports = {
    YONETIM_ROL_ID,
    YETKILI_ROL_ID,
    VARSAYILAN_DESTEK_KATEGORI_ID,
    VARSAYILAN_LOG_KANAL_ID,
    yetkiliMi,
    olusturBasvuruPaneli,
    pozisyonMenusuGonder,
    kullaniciIstatistikleriniGetir,
    kullaniciSicilKayitSayisi,
    basvuruOnayla,
    basvuruReddet,
    etkilesimiIsle
};
