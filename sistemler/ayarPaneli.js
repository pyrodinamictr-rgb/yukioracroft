const yanitSozlesmesi = require('./interactionGuvenligi.js');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, RoleSelectMenuBuilder } = require('discord.js');
const db = require('./veritabani.js');
const {
    MODUL_TANIMLARI,
    modulYetkisiVar,
    etkilesimModulunuBul,
    erisimRedMesaji
} = require('./yonetimYetkisi.js');
const { auditLogYetkisiVar } = require('./logMotoru.js');
const { ayarEtkilesiminiErkenOnayla, guvenliMesajGuncelle } = require('./interactionGuvenligi.js');
const { EMOJILER } = require('./emojiler.js');

const btnEmoji = e => (e && e.id ? e.id : undefined);

// ---------------------------------------------------------
// YARDIMCI FONKSİYONLAR
// ---------------------------------------------------------

async function moderasyonSayfasiOlustur(interaction, deferred = false, bildirim = '') {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);

    const aktifKorumaSayisi = Object.values(ayarlar?.korumalar || {}).filter(koruma => koruma?.aktif).length;
    const nDurum = ayarlar?.antiNuke?.aktif ? `${EMOJILER.onay} Nöbette (Aktif)` : `${EMOJILER.ret} Kapalı`;
    const hariciSicilDurumu = ayarlar?.harici_sicil_senkron === true ? `${EMOJILER.onay} Açık` : `${EMOJILER.ret} Kapalı`;
    const auditDurumu = auditLogYetkisiVar(interaction.guild) ? `${EMOJILER.onay} Hazır` : `${EMOJILER.ret} ViewAuditLog yetkisi eksik`;

    const embed = new EmbedBuilder()
        .setColor('#2b2d31')
        .setTitle(`${EMOJILER.guvenli_kalkan} Güvenlik ve Moderasyon Yönetimi`)
        .setDescription(`${bildirim ? `${bildirim}\n\n` : ''}Sunucunuzun koruma ve manuel moderasyon sistemlerini buradan yönetebilirsiniz.\n\n**Etkin Koruma:** ${aktifKorumaSayisi}/5\n**Harici Sicil Senkronu:** ${hariciSicilDurumu}\n**Audit Log Erişimi:** ${auditDurumu}\n**Anti-Nuke Kalkanı:** ${nDurum}`)
        .setFooter({ text: 'Yukiora Tech' });

    const yonetimRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ayar_koruma_ana').setLabel('Koruma Sistemleri').setEmoji(btnEmoji(EMOJILER.guvenli_kalkan)).setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('ayar_harici_sicil_senkron')
            .setLabel(`Harici Sicil: ${ayarlar.harici_sicil_senkron === true ? 'Kapat' : 'Aç'}`)
            .setStyle(ayarlar.harici_sicil_senkron === true ? ButtonStyle.Danger : ButtonStyle.Success),
        new ButtonBuilder().setCustomId('ayar_affet_menu').setLabel('Affet Rolü').setEmoji(btnEmoji(EMOJILER.yargi)).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('ayar_ana_menuye_don').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );

    const nukeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ayar_antinuke_menu').setLabel('Anti-Nuke (Sunucu Koruması)').setEmoji(btnEmoji(EMOJILER.alarm)).setStyle(ButtonStyle.Danger)
    );

    const mesajVerisi = {
        embeds: [embed],
        components: [yonetimRow, nukeRow]
    };

    if (deferred || interaction.deferred || interaction.replied) await yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
    else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
}

async function ekonomiSayfasiOlustur(interaction, bildirim = '') {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);
    const ekonomiAktif = ayarlar.ekonomi?.aktif !== false;
    const durumMetni = ekonomiAktif ? `${EMOJILER.onay} Açık` : `${EMOJILER.ret} Kapalı`;
    const embed = new EmbedBuilder()
        .setColor(ekonomiAktif ? '#57f287' : '#ed4245')
        .setTitle(`${EMOJILER.chip_altin || EMOJILER.altin} Ekonomi ve Market Yönetimi`)
        .setDescription(
            `${bildirim ? `${bildirim}\n\n` : ''}` +
            `Sunucunuzun ekonomi sistemini ve marketteki satılık eşyaları buradan yönetebilirsiniz.\n\n**Sistem Durumu:** ${durumMetni}`
        )
        .setFooter({ text: 'Yukiora Tech' });
    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ayar_market_yonetim').setLabel('Market Yönetimi').setEmoji(btnEmoji(EMOJILER.market)).setStyle(ButtonStyle.Primary).setDisabled(!ekonomiAktif),
        new ButtonBuilder().setCustomId('ayar_motor_ekonomi_ac').setLabel('Ekonomi Motoru').setEmoji(btnEmoji(EMOJILER.cuzdan)).setStyle(ButtonStyle.Success).setDisabled(!ekonomiAktif),
        new ButtonBuilder()
            .setCustomId('ayar_ekonomi_durum')
            .setLabel(ekonomiAktif ? 'Ekonomiyi Kapat' : 'Ekonomiyi Aç')
            .setStyle(ekonomiAktif ? ButtonStyle.Danger : ButtonStyle.Success),
        new ButtonBuilder().setCustomId('ayar_ekonomi_sifirla').setLabel('Tüm Ekonomiyi Sıfırla').setEmoji(btnEmoji(EMOJILER.ticket_close)).setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('ayar_ana_menuye_don').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)
    );
    if (interaction.replied || interaction.deferred) await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [butonlar], content: '' });
    else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, { embeds: [embed], components: [butonlar], content: '' });
}

async function affetSayfasiOlustur(interaction) {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);
    const affetRolAd = ayarlar.affetYetkiliRol ? `<@&${ayarlar.affetYetkiliRol}>` : `${EMOJILER.ret} Ayarlanmamış`;
    const embed = new EmbedBuilder().setColor('#2b2d31').setTitle(`${EMOJILER.yargi} Affetme Yetkilisi Ayarları`).setDescription(`".affet" komutunu kullanabilmesini istediğiniz rolü seçin.\n\n**Yetkili Rolü:** ${affetRolAd}`).setFooter({ text: 'Yukiora Tech' });
    const rolSecim = new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('ayar_affet_rol').setPlaceholder('Yetkili Rolü Seçin...'));
    const donus = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_moderasyon_geri').setLabel('Geri').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary));
    if (interaction.replied || interaction.deferred) await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [rolSecim, donus] });
    else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, { embeds: [embed], components: [rolSecim, donus] });
}

async function rbacSayfasiOlustur(interaction, seciliModul = 'moderasyon', bildirim = '') {
    const ayarlar = await db.veriyiGetir(interaction.guild.id);
    const modul = MODUL_TANIMLARI[seciliModul] ? seciliModul : 'moderasyon';
    const tanim = MODUL_TANIMLARI[modul];
    const rolIdleri = ayarlar.modulYetkileri?.[tanim.ayarAnahtari] || [];
    const tumAtamalar = Object.entries(MODUL_TANIMLARI).map(([modulId, modulTanimi]) => {
        const roller = ayarlar.modulYetkileri?.[modulTanimi.ayarAnahtari] || [];
        return `**${modulTanimi.etiket}:** ${roller.length ? roller.map(id => `<@&${id}>`).join(', ') : 'Atama yok'}`;
    }).join('\n');

    const embed = new EmbedBuilder()
        .setColor('#5865f2')
        .setTitle(`${EMOJILER.dev} Modül Yetkilendirme (RBAC)`)
        .setDescription(
            `${bildirim ? `${bildirim}\n\n` : ''}` +
            'Sunucu sahibi ve **Administrator** üyeleri her zaman sınırsız erişime sahiptir. Aşağıdan bir modül seçip o paneli yönetebilecek rolleri atayın.\n\n' +
            `${tumAtamalar.slice(0, 3500)}`
        )
        .addFields({
            name: `Seçili modül: ${tanim.etiket}`,
            value: `${tanim.aciklama}\nMevcut roller: ${rolIdleri.length ? rolIdleri.map(id => `<@&${id}>`).join(', ') : 'Atama yok'}`
        })
        .setFooter({ text: 'Yukiora Tech' });

    const modulSecimi = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ayar_rbac_modul_sec')
            .setPlaceholder('Yetkilendirilecek modülü seçin...')
            .addOptions(Object.entries(MODUL_TANIMLARI).map(([deger, modulTanimi]) => ({
                label: modulTanimi.etiket,
                description: modulTanimi.aciklama.slice(0, 100),
                value: deger,
                default: deger === modul
            })))
    );
    const rolSecimi = new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
            .setCustomId(`ayar_rbac_rol_sec:${modul}`)
            .setPlaceholder(`${tanim.etiket} rollerini seçin...`)
            .setMinValues(1)
            .setMaxValues(10)
    );
    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ayar_rbac_temizle:${modul}`)
            .setLabel('Atamaları Temizle')
            .setStyle(ButtonStyle.Danger)
            .setDisabled(rolIdleri.length === 0),
        new ButtonBuilder()
            .setCustomId('ayar_ana_menuye_don')
            .setLabel('Ana Menü')
            .setEmoji(btnEmoji(EMOJILER.tac_teal))
            .setStyle(ButtonStyle.Secondary)
    );
    const mesaj = { content: '', embeds: [embed], components: [modulSecimi, rolSecimi, butonlar], allowedMentions: { parse: [] } };
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesaj);
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesaj);
}

async function erisimReddet(interaction, modul) {
    const mesaj = { content: erisimRedMesaji(modul), flags: 64 };
    return yanitSozlesmesi.guvenliHataYaniti(interaction, mesaj);
}

// ---------------------------------------------------------
// ANA İŞLEM MOTORU (Yönlendirici)
// ---------------------------------------------------------
module.exports = {
    async isle(interaction) {
        await ayarEtkilesiminiErkenOnayla(interaction);
        const erisimAyarlari = await db.veriyiGetir(interaction.guild.id);
        const gerekliModul = etkilesimModulunuBul(interaction) || 'ayarlar';
        if (!modulYetkisiVar(interaction, erisimAyarlari, gerekliModul)) {
            return erisimReddet(interaction, gerekliModul);
        }

        if (interaction.customId.startsWith('ayar_tag_')) return require('./ayar_motorlari/tagMotoru').etkilesimiIsle(interaction);

        if (interaction.customId === 'ayar_rbac_modul_sec') {
            return rbacSayfasiOlustur(interaction, interaction.values[0]);
        }
        if (interaction.customId.startsWith('ayar_rbac_rol_sec:') && interaction.isRoleSelectMenu()) {
            const modul = interaction.customId.split(':')[1];
            const tanim = MODUL_TANIMLARI[modul];
            if (!tanim) return erisimReddet(interaction, 'rbac');

            const rolIdleri = [...new Set(interaction.values)]
                .filter(rolId => rolId !== interaction.guild.id && interaction.guild.roles.cache.has(rolId))
                .slice(0, 10);
            await db.ayarlariGuncelle(interaction.guild.id, ayarlar => {
                ayarlar.modulYetkileri ??= {};
                ayarlar.modulYetkileri[tanim.ayarAnahtari] = rolIdleri;
            });
            return rbacSayfasiOlustur(interaction, modul, `${EMOJILER.onay} **${tanim.etiket}** yetkili rolleri güncellendi.`);
        }
        if (interaction.customId.startsWith('ayar_rbac_temizle:')) {
            const modul = interaction.customId.split(':')[1];
            const tanim = MODUL_TANIMLARI[modul];
            if (!tanim) return erisimReddet(interaction, 'rbac');

            await db.ayarlariGuncelle(interaction.guild.id, ayarlar => {
                ayarlar.modulYetkileri ??= {};
                ayarlar.modulYetkileri[tanim.ayarAnahtari] = [];
            });
            return rbacSayfasiOlustur(interaction, modul, `${EMOJILER.onay} **${tanim.etiket}** rol atamaları temizlendi.`);
        }

        if (interaction.customId.startsWith('ayar_cekilis_')) {
            const cekilisAyarMotoru = require('./ayar_motorlari/cekilisAyarMotoru.js');
            return cekilisAyarMotoru.etkilesimiIsle(interaction);
        }

        if (interaction.customId.startsWith('ayar_koruma_')) {
            const guvenlikAyarMotoru = require('./ayar_motorlari/guvenlikAyarMotoru.js');
            return guvenlikAyarMotoru.etkilesimiIsle(interaction);
        }

        // ANTI-NUKE VE YEDEK MOTORU
        if (
            interaction.customId.startsWith('ayar_antinuke_') ||
            interaction.customId.startsWith('ayar_modal_antinuke_') ||
            interaction.customId.startsWith('ayar_yedek_') ||
            interaction.customId.startsWith('ayar_modal_yedek_')
        ) {
            const antiNukeMotoru = require('./ayar_motorlari/antiNukeMotoru.js');

            if (interaction.customId === 'ayar_antinuke_menu') {
                await yanitSozlesmesi.ackDogrula(interaction);
                return antiNukeMotoru.sayfaOlustur(interaction, true);
            }

            return antiNukeMotoru.butonIsle(interaction);
        }

        // EKONOMI MOTORU YONLENDIRMESI
        if (
            interaction.customId.startsWith('ekonomi_') ||
            (interaction.customId.startsWith('ayar_motor_') && interaction.customId !== 'ayar_motor_ekonomi_ac') ||
            interaction.customId.startsWith('ayar_modal_kasa_') ||
            interaction.customId.startsWith('ayar_modal_esya_') ||
            interaction.customId === 'ayar_modal_ekonomi_gunluk' ||
            interaction.customId === 'ayar_modal_yeni_kasa'
        ) {
            const ekonomiMotoru = require('./ayar_motorlari/ekonomiMotoru.js');
            return ekonomiMotoru.etkilesimiIsle(interaction);
        }

        if (interaction.customId === 'ayar_motor_ekonomi_ac') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const ekonomiMotoru = require('./ayar_motorlari/ekonomiMotoru.js');
            return ekonomiMotoru.altMenuyuGoster(interaction);
        }

        if (interaction.customId === 'ayar_ekonomi_durum') {
            let yeniDurum = true;
            await db.ayarlariGuncelle(interaction.guild.id, guncel => {
                guncel.ekonomi ??= {};
                yeniDurum = guncel.ekonomi.aktif === false;
                guncel.ekonomi.aktif = yeniDurum;
            });
            await yanitSozlesmesi.ekYanit(interaction, {
                content: `${EMOJILER.onay} Ekonomi sistemi ${yeniDurum ? 'açıldı' : 'kapatıldı'}.`,
                flags: 64
            });
            return ekonomiSayfasiOlustur(interaction);
        }

        if (interaction.customId === 'ayar_ekonomi_sifirla') {
            const sonuc = await db.ekonomiyiSifirla(interaction.guild.id);
            await yanitSozlesmesi.ekYanit(interaction, {
                content: `${EMOJILER.onay} Sistem başarıyla sıfırlandı! ${sonuc.silinenHesapSayisi} ekonomi hesabı temizlendi.`,
                flags: 64
            });
            return ekonomiSayfasiOlustur(interaction, `${EMOJILER.onay} Sunucunun ekonomi verileri sıfırlandı.`);
        }

        if (interaction.customId === 'ayar_ekonomi_ana_sayfa') {
            await yanitSozlesmesi.ackDogrula(interaction);
            return ekonomiSayfasiOlustur(interaction);
        }

        // SEVIYE MOTORU YONLENDIRMESI
        if (interaction.customId.startsWith('ayar_seviye_')) {
            const seviyeMotoru = require('./ayar_motorlari/seviyeMotoru.js');
            return seviyeMotoru.etkilesimiIsle(interaction);
        }

        // HOS GELDIN MOTORU YONLENDIRMESI
        if (
            interaction.customId.startsWith('ayar_hg_') ||
            interaction.customId.startsWith('ayar_modal_hg_')
        ) {
            const hosgeldinMotoru = require('./ayar_motorlari/hosgeldinMotoru.js');
            return hosgeldinMotoru.etkilesimiIsle(interaction);
        }

        // SOHBET ETKINLIKLERI MOTORU YONLENDIRMESI
        if (
            interaction.customId.startsWith('ayar_etkinlik_') ||
            interaction.customId.startsWith('ayar_modal_etkinlik_')
        ) {
            const sohbetEtkinlikAyarMotoru = require('./ayar_motorlari/sohbetEtkinlikAyarMotoru.js');
            return sohbetEtkinlikAyarMotoru.etkilesimiIsle(interaction);
        }

        // BOT DOGRULAMA MOTORU YONLENDIRMESI
        if (interaction.customId.startsWith('ayar_dogrulama_')) {
            const dogrulamaMotoru = require('./ayar_motorlari/dogrulamaMotoru.js');
            return dogrulamaMotoru.etkilesimiIsle(interaction);
        }

        // SAYI SAYMA MOTORU YONLENDIRMESI
        if (
            interaction.customId.startsWith('ayar_sayi_') ||
            interaction.customId === 'ayar_modal_sayi_odul'
        ) {
            const sayiMotoru = require('./ayar_motorlari/sayiMotoru.js');
            return sayiMotoru.etkilesimiIsle(interaction);
        }

        // TICKET (BILET) MOTORU YONLENDIRMESI
        if (
            interaction.customId.startsWith('ayar_ticket_') ||
            interaction.customId.startsWith('ayar_modal_ayar_ticket_')
        ) {
            const ticketMotoru = require('./ayar_motorlari/ticketMotoru.js');
            return ticketMotoru.etkilesimiIsle(interaction);
        }

        // GELISMIS LOG MOTORU
        if (interaction.customId.startsWith('ayar_log_')) {
            const logMotoru = require('./ayar_motorlari/logMotoru.js');
            return logMotoru.etkilesimiIsle(interaction);
        }

        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        const ayarlarKomutu = interaction.client.commands.get('ayarlar');

        // ANA MENÜ SEÇİMLERİ
        if (interaction.isStringSelectMenu() && interaction.customId === 'ayar_ana_menusu') {
            const secim = interaction.values[0];

            if (secim === 'kategori_moderasyon') return moderasyonSayfasiOlustur(interaction);
            if (secim === 'kategori_ekonomi') return ekonomiSayfasiOlustur(interaction);
            if (secim === 'kategori_rbac') return rbacSayfasiOlustur(interaction);
            if (secim === 'kategori_etkilesimli_menu') {
                const etkilesimliMenuMotoru = require('./etkilesimliMenuMotoru.js');
                return etkilesimliMenuMotoru.paneliGoster(interaction);
            }
            if (secim === 'kategori_cekilis') {
                const cekilisAyarMotoru = require('./ayar_motorlari/cekilisAyarMotoru.js');
                return cekilisAyarMotoru.sayfaGoster(interaction);
            }
            if (secim === 'kategori_gorsel') {
                const gorselStudyo = require('./gorselStudyo.js');
                return gorselStudyo.paneliGoster(interaction);
            }
            if (secim === 'kategori_ticket') {
                const ticketMotoru = require('./ayar_motorlari/ticketMotoru.js');
                interaction.customId = 'ayar_ticket_ana_sayfa';
                return ticketMotoru.etkilesimiIsle(interaction);
            }

            if (secim === 'kategori_tag') {
                interaction.customId = 'ayar_tag_ana';
                return require('./ayar_motorlari/tagMotoru').etkilesimiIsle(interaction);
            }
            if (secim === 'kategori_seviye') {
                const seviyeMotoru = require('./ayar_motorlari/seviyeMotoru.js');
                interaction.customId = 'ayar_seviye_ana';
                return seviyeMotoru.etkilesimiIsle(interaction);
            }

            if (secim === 'kategori_hosgeldin') {
                const hosgeldinMotoru = require('./ayar_motorlari/hosgeldinMotoru.js');
                interaction.customId = 'ayar_hg_ana_sayfa';
                return hosgeldinMotoru.etkilesimiIsle(interaction);
            }

            if (secim === 'kategori_sohbet_etkinlik') {
                const sohbetEtkinlikAyarMotoru = require('./ayar_motorlari/sohbetEtkinlikAyarMotoru.js');
                interaction.customId = 'ayar_etkinlik_ana_sayfa';
                return sohbetEtkinlikAyarMotoru.etkilesimiIsle(interaction);
            }

            if (secim === 'kategori_dogrulama') {
                const dogrulamaMotoru = require('./ayar_motorlari/dogrulamaMotoru.js');
                interaction.customId = 'ayar_dogrulama_ana_sayfa';
                return dogrulamaMotoru.etkilesimiIsle(interaction);
            }

            if (secim === 'kategori_sayi') {
                const sayiMotoru = require('./ayar_motorlari/sayiMotoru.js');
                interaction.customId = 'ayar_sayi_ana_sayfa';
                return sayiMotoru.etkilesimiIsle(interaction);
            }

            if (secim === 'kategori_log') {
                const logMotoru = require('./ayar_motorlari/logMotoru.js');
                interaction.customId = 'ayar_log_ana_sayfa';
                return logMotoru.etkilesimiIsle(interaction);
            }
        }

        if (interaction.customId === 'ayar_ana_menuye_don') {
            if (ayarlarKomutu) {
                return guvenliMesajGuncelle(interaction, ayarlarKomutu.paneliOlustur(ayarlar, interaction));
            }
        }
        if (interaction.customId === 'ayar_moderasyon_geri') return moderasyonSayfasiOlustur(interaction);

        // =========================================================
        // MODERASYON ISLEMLERI
        // =========================================================
        if (interaction.customId === 'ayar_harici_sicil_senkron') {
            await yanitSozlesmesi.ackDogrula(interaction);
            if (erisimAyarlari.harici_sicil_senkron !== true && !auditLogYetkisiVar(interaction.guild)) {
                return moderasyonSayfasiOlustur(
                    interaction,
                    true,
                    `${EMOJILER.ret} Harici sicil senkronu açılamadı: botun **Denetim Kaydını Görüntüle** yetkisi yok.`
                );
            }
            await db.ayarlariGuncelle(interaction.guild.id, guncel => {
                guncel.harici_sicil_senkron = guncel.harici_sicil_senkron !== true;
            });
            return moderasyonSayfasiOlustur(interaction, true);
        }

        if (interaction.customId === 'ayar_affet_menu') return affetSayfasiOlustur(interaction);
        if (interaction.customId === 'ayar_affet_rol') {
            await db.ayarlariGuncelle(interaction.guild.id, guncel => {
                guncel.affetYetkiliRol = interaction.values[0] || null;
            });
            return affetSayfasiOlustur(interaction);
        }

        // =========================================================
        // MARKET YONETIMI
        // =========================================================
        if (interaction.customId.startsWith('ayar_market_') && erisimAyarlari.ekonomi?.aktif === false) {
            return yanitSozlesmesi.ekYanit(interaction, {
                content: `${EMOJILER.ret} Ekonomi sistemi kapalıyken market yönetimi kullanılamaz.`,
                flags: 64
            });
        }

        if (interaction.customId === 'ayar_market_yonetim') {
            await yanitSozlesmesi.ackDogrula(interaction);

            let esiyalar = [];
            try {
                const [sonuc] = await db.pool.query('SELECT esya_id, isim, fiyat FROM market_esyalari WHERE guild_id = ? AND satista_mi = TRUE', [interaction.guild.id]);
                esiyalar = sonuc;
            } catch (error) {
                console.error('[Ayar Paneli] Market listesi alınamadı:', error);
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Market listesi veritabanından alınamadı.`, embeds: [], components: [] });
            }

            const embed = new EmbedBuilder().setColor('#2b2d31').setTitle(`${EMOJILER.market} Market Yönetimi`).setDescription(esiyalar.length === 0 ? '*Markette şu an satışta hiç eşya yok.*' : esiyalar.map(e => `${EMOJILER.elmas} **${e.isim}** (${EMOJILER.altin} ${e.fiyat}) - *ID: ${e.esya_id}*`).join('\n')).setFooter({ text: 'Yukiora Tech' });

            const btnSatir = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ayar_market_esya_ekle_secim').setLabel('Eşya Ekle').setEmoji(btnEmoji(EMOJILER.onay)).setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('ayar_market_esya_sil_secim').setLabel('Marketten Kaldır').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('ayar_ekonomi_ana_sayfa').setLabel('Geri Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
            );

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [btnSatir], content: '' });
        }

        if (interaction.customId === 'ayar_market_esya_ekle_secim') {
            await yanitSozlesmesi.ackDogrula(interaction);

            let depodakiler = [];
            try {
                const [sonuc] = await db.pool.query('SELECT esya_id, isim, fiyat FROM market_esyalari WHERE guild_id = ? AND satista_mi = FALSE', [interaction.guild.id]);
                depodakiler = sonuc;
            } catch (error) {
                console.error('[Ayar Paneli] Market deposu alınamadı:', error);
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Market deposu veritabanından alınamadı.`, embeds: [], components: [] });
            }

            if (depodakiler.length === 0) {
                return yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Markete eklenebilecek eşya bulunmuyor. Önce \`Ekonomi Motoru > Eşyalar\` menüsünden yeni eşya üretin!`, flags: 64 });
            }

            const secenekler = depodakiler.map(e => ({
                label: e.isim.substring(0, 99),
                description: `Fiyat: ${EMOJILER.altin} ${e.fiyat} | ID: ${e.esya_id}`,
                value: `ekle_${e.esya_id}`
            })).slice(0, 25);

            const menu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('ayar_market_esya_ekle_onay')
                    .setPlaceholder('Markete eklenecek eşyayı seçin...')
                    .addOptions(secenekler)
            );
            const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_market_yonetim').setLabel('İptal / Geri Dön').setStyle(ButtonStyle.Secondary));

            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: 'Lütfen markete eklemek istediğiniz eşyayı listeden seçin:', components: [menu, iptal], embeds: [] });
        }

        if (interaction.isStringSelectMenu() && interaction.customId === 'ayar_market_esya_ekle_onay') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const esyaId = interaction.values[0].replace('ekle_', '');

            try {
                const [guncelleme] = await db.pool.query(
                    'UPDATE market_esyalari SET satista_mi = TRUE WHERE esya_id = ? AND guild_id = ?',
                    [esyaId, interaction.guild.id]
                );
                if (guncelleme.affectedRows !== 1) {
                    return yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Seçilen eşya bulunamadı veya zaten markette.`, flags: 64 });
                }
            } catch (error) {
                console.error('[Ayar Paneli] Eşya markete eklenemedi:', error);
                return yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Eşya markete eklenirken veritabanı hatası oluştu.`, flags: 64 });
            }

            interaction.customId = 'ayar_market_yonetim';
            return this.isle(interaction);
        }

        if (interaction.customId === 'ayar_market_esya_sil_secim') {
            await yanitSozlesmesi.ackDogrula(interaction);

            let esiyalar = [];
            try {
                const [sonuc] = await db.pool.query('SELECT esya_id, isim FROM market_esyalari WHERE guild_id = ? AND satista_mi = TRUE', [interaction.guild.id]);
                esiyalar = sonuc;
            } catch (error) {
                console.error('[Ayar Paneli] Satıştaki ürünler alınamadı:', error);
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Satıştaki ürünler veritabanından alınamadı.`, embeds: [], components: [] });
            }

            if (esiyalar.length === 0) {
                return yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Markette satıştan kaldırılabilecek aktif ürün bulunmuyor.`, flags: 64 });
            }

            const secenekler = esiyalar.map(e => ({ label: e.isim.substring(0, 99), value: `msil_${e.esya_id}` })).slice(0, 25);
            const menu = new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ayar_market_esya_sil_onay').setPlaceholder('Satışı durdurulacak ürünü seçin...').addOptions(secenekler));
            const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_market_yonetim').setLabel('İptal / Geri Dön').setStyle(ButtonStyle.Secondary));

            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: 'Seçtiğiniz ürün sistemden silinmez, sadece marketten kalkar:', components: [menu, iptal], embeds: [] });
        }

        if (interaction.isStringSelectMenu() && interaction.customId === 'ayar_market_esya_sil_onay') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const esyaId = interaction.values[0].replace('msil_', '');

            try {
                const [guncelleme] = await db.pool.query(
                    'UPDATE market_esyalari SET satista_mi = FALSE WHERE esya_id = ? AND guild_id = ?',
                    [esyaId, interaction.guild.id]
                );
                if (guncelleme.affectedRows !== 1) {
                    return yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Seçilen eşya bulunamadı veya zaten satışta değil.`, flags: 64 });
                }
            } catch (error) {
                console.error('[Ayar Paneli] Eşya marketten kaldırılamadı:', error);
                return yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Eşya marketten kaldırılırken veritabanı hatası oluştu.`, flags: 64 });
            }

            interaction.customId = 'ayar_market_yonetim';
            return this.isle(interaction);
        }

        return guvenliMesajGuncelle(interaction, {
            content: `${EMOJILER.ret} Bu ayar etkileşimi artık geçerli değil. \`.ayarlar\` panelini yeniden açın.`,
            embeds: [],
            components: []
        });
    }
};
