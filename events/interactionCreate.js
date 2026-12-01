const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const ayarPaneli = require('../sistemler/ayarPaneli.js');
const ticketMotoru = require('../sistemler/ticketMotoru.js');
const kullaniciPaneli = require('../sistemler/kullaniciPaneli.js');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { karantinayaAl, karantinaEtkilesiminiIsle } = require('../sistemler/karantinaMotoru.js');
const etkilesimliMenuMotoru = require('../sistemler/etkilesimliMenuMotoru.js');
const cekilisMotoru = require('../sistemler/cekilisMotoru.js');
const gorselStudyo = require('../sistemler/gorselStudyo.js');
const { limitKontrol } = require('../sistemler/embedLimitSistemi.js');
const { EMOJILER, btnEmoji } = require('../sistemler/emojiler.js');
const {
    modulYetkisiVar,
    komutModulunuBul,
    etkilesimModulunuBul,
    erisimRedMesaji
} = require('../sistemler/yonetimYetkisi.js');
const {
    BILDIRIM_TURLERI,
    customIdCoz,
    tercihGuncelle,
    butonSatiriOlustur
} = require('../sistemler/dmBildirimTercihi.js');
const {
    merkeziSahiplen,
    merkeziOnayla,
    guvenliEtkilesimYaniti,
    guvenliHataYaniti
} = require('../sistemler/interactionGuvenligi.js');
const karaListeMotoru = require('../sistemler/guvenlik/KaraListeMotoru.js');

const EKONOMI_KOMUTLARI = new Set([
    'gonder',
    'sat',
    'sistem',
    'bj',
    'gunluk',
    'mayintarlasi',
    'mayıntarlası',
    'rulet',
    'slot',
    'yazitura'
]);

function hatayiArkaPlandaRaporla(interaction, client, error, ad) {
    void Promise.resolve().then(() => client.hataRaporla(error, {
            guildId: interaction.guildId,
            userId: interaction.user?.id,
            komutEvent: ad
        })).catch(raporHatasi => console.error(`[HATA - interactionCreate raporu:${ad}]`, raporHatasi));
}

module.exports = {
    name: 'interactionCreate',
    async execute(interaction, client) {
        // GLOBAL BOT KARA LİSTE KONTROLÜ (Çift Doğrulamalı Canlı Kontrol)
        if (interaction.user && karaListeMotoru.karaListedeMi(interaction.user.id)) {
            const halaYasakli = await karaListeMotoru.dogrula(interaction.user.id);
            if (halaYasakli) {
                if (interaction.isAutocomplete?.()) return;
                const yasakYaniti = karaListeMotoru.yasakYanitiOlustur();
                if (interaction.isRepliable()) {
                    if (interaction.deferred || interaction.replied) {
                        await interaction.followUp({
                            content: yasakYaniti.content,
                            embeds: yasakYaniti.embeds,
                            flags: 64
                        }).catch(() => {});
                    } else {
                        await interaction.reply({
                            content: yasakYaniti.content,
                            embeds: yasakYaniti.embeds,
                            flags: 64
                        }).catch(() => {});
                    }
                }
                return;
            }
        }

        const rota = merkeziSahiplen(interaction);
        if (!rota.process) return;
        if (!await merkeziOnayla(interaction)) return;
        if (rota.expired) return guvenliHataYaniti(interaction, 'Bu oturum sona ermiş veya bu menü size ait değil. Komutu yeniden açın.');

        try {
            try {
                const { broadcastEvent } = require('../dashboard/server.js');
                broadcastEvent('interaction', {
                    user: interaction.user?.tag || interaction.user?.id,
                    customId: interaction.customId || interaction.commandName,
                    guildName: interaction.guild?.name || 'Direkt Mesaj'
                });
            } catch {}

        if (interaction.isButton()) {
            const bildirimEtkilesimi = customIdCoz(interaction.customId);
            if (bildirimEtkilesimi) {
                const { tur, aktif } = bildirimEtkilesimi;
                try {
                    await tercihGuncelle(interaction.user.id, tur, aktif);
                    return yanitSozlesmesi.yanitiDuzenle(interaction, { components: [butonSatiriOlustur(tur, aktif)] });
                } catch (err) {
                    console.error('[HATA - interactionCreate:dm-bildirim-tercihi]', err);
                    await yanitSozlesmesi.yanitiDuzenle(interaction, { components: interaction.message.components });
                    const yanit = await guvenliHataYaniti(interaction);
                    hatayiArkaPlandaRaporla(interaction, client, err, `dm-bildirim-tercihi:${BILDIRIM_TURLERI[tur].etiket}`);
                    return yanit;
                }
            }
        }

        // 1. DM GÜVENLİK DUVARI
        if (!interaction.inGuild()) {
            if (interaction.isRepliable()) {
                if (interaction.deferred) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Güvenlik Protokolü: Komutlarımı yalnızca sunucular içerisinde kullanabilirsiniz.` });
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Güvenlik Protokolü: Komutlarımı yalnızca sunucular içerisinde kullanabilirsiniz.`, flags: 64 });
            }
            return;
        }


        if (interaction.isButton() && require('../sistemler/ayar_motorlari/ticketMotoru').modalMi(interaction.customId)) {
            return await require('../sistemler/ayar_motorlari/ticketMotoru').etkilesimiIsle(interaction);
        }


        // Modal açacak bu kullanıcı akışlarında showModal ilk yanıt olmalıdır; DB/RBAC bekletilmez.
        if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_kategori_secim') {
            return await ticketMotoru.isle(interaction);
        }
        if (interaction.isButton() && /^cekilis_kurulum_(?:sure|detay|mesaj):/.test(interaction.customId)) {
            return await cekilisMotoru.etkilesimiIsle(interaction);
        }
        const gorselJsonModalAcici = interaction.isButton()
            && /^gorsel_studyo_json_ac:/.test(interaction.customId);
        if (gorselJsonModalAcici) {
            return await gorselStudyo.etkilesimiIsle(interaction);
        }
        if (interaction.isButton() && interaction.customId.startsWith('app_emoji_modal_ac:')) {
            const emojiPaneli = require('../sistemler/emojiPaneli.js');
            return await emojiPaneli.etkilesimiIsle(interaction);
        }
        if (interaction.isButton() && interaction.customId === 'itiraf_modal_ac') {
            return await require('../sistemler/paneller/itirafPaneli.js').etkilesimiIsle(interaction);
        }
        if ((interaction.isButton() && interaction.customId === 'karantina_mazeret_ac') || (interaction.isModalSubmit() && interaction.customId === 'karantina_mazeret_modal')) {
            return await karantinaEtkilesiminiIsle(interaction);
        }
        if ((interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) && interaction.customId.startsWith('profil_')) {
            return await require('../sistemler/profilKartMotoru.js').profilEtkilesiminiIsle(interaction);
        }
        if (interaction.isButton() && interaction.customId.startsWith('eglence_btn_')) {
            const eglencePaneli = require('../sistemler/paneller/eglencePaneli.js');
            return await eglencePaneli.etkilesimiIsle(interaction);
        }

        // CEZA REHBERİ UYARI MASASI ETKİLEŞİMLERİ (.uyar)
        if (interaction.customId.startsWith('ceza_uyar_') || interaction.customId.startsWith('ceza_modal_uyar_')) {
            const uyariMenusu = require('../sistemler/paneller/uyariMenusu.js');
            return await uyariMenusu.uyariEtkilesiminiIsle(interaction);
        }

        // YETKİLİ BAŞVURU SİSTEMİ ETKİLEŞİMLERİ (Başvuru Formu, Pozisyonlar, Onay, Red, Mülakat Kapat)
        if (interaction.customId.startsWith('yetkili_')) {
            const yetkiliBasvuru = require('../sistemler/yetkiliBasvuruSistemi.js');
            return await yetkiliBasvuru.etkilesimiIsle(interaction);
        }

        // ŞİKAYET SİSTEMİ ETKİLEŞİMLERİ (Kategori Menüsü, Butonlar, Modallar, Yönetim Çöz/Reddet)
        if (interaction.customId.startsWith('sikayet_')) {
            const sikayetSistemi = require('../sistemler/sikayetSistemi.js');
            return await sikayetSistemi.etkilesimiIsle(interaction);
        }

        // BORSA MODAL ETKİLEŞİMLERİ (Kripto Al & Sat modal açılışları)
        if (interaction.isButton() && (interaction.customId === 'borsa_btn_al' || interaction.customId === 'borsa_btn_sat')) {
            const borsaPaneli = require('../sistemler/paneller/borsaPaneli.js');
            return await borsaPaneli.etkilesimiIsle(interaction);
        }
        // PARTNER SİSTEMİ ETKİLEŞİMLERİ (Karşılama Masası, Yetkili Çağırma, Modal & Ayarlar)
        if (interaction.customId?.startsWith('desk_')) {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            const isSystemActive = ctx.settingsRepo.get(interaction.guildId, 'system_active', 'false') === 'true';
            if (!isSystemActive) {
                return interaction.reply({
                    content: `${EMOJILER.uyari || '⚠️'} **Partnerlik sistemi şu anda devre dışı bırakılmıştır.** Yeni başvuru veya işlem alınmamaktadır. (Kayıtlar ve loglar korunmaktadır.)`,
                    flags: 64
                }).catch(() => null);
            }
        }

        if (interaction.isButton() && interaction.customId === 'desk_submit_modal') {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            return await ctx.partnerDeskService.handleOpenSubmitModal(interaction);
        }

        if (interaction.isButton() && interaction.customId === 'desk_call_staff') {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            return await ctx.partnerDeskService.handleCallStaff(interaction);
        }

        if (interaction.isModalSubmit() && interaction.customId === 'desk_modal_partner_text') {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            return await ctx.partnerDeskService.handleModalSubmit(interaction);
        }

        if (interaction.isButton() && interaction.customId.startsWith('desk_approve_')) {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            const pendingId = interaction.customId.replace('desk_approve_', '');
            return await ctx.partnerDeskService.handleReviewApproval(interaction, pendingId);
        }

        if (interaction.isButton() && interaction.customId.startsWith('desk_reject_')) {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            const pendingId = interaction.customId.replace('desk_reject_', '');
            return await ctx.partnerDeskService.handleReviewRejection(interaction, pendingId);
        }

        if ((interaction.isButton() || interaction.isAnySelectMenu()) && interaction.customId?.startsWith('panel_')) {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            return await ctx.panelService.handleInteraction(interaction);
        }

        if (interaction.isAnySelectMenu() && interaction.customId?.startsWith('partnerstat_select_')) {
            const { getPartnerContext } = require('../sistemler/partner');
            const ctx = getPartnerContext(client);
            return await ctx.statisticsService.handleSelectInteraction(interaction);
        }

        // MERKEZİ RBAC: yayımlanmış rmenu_<id> kullanıcı menüleri bu kontrolden muaftır.
        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        const gerekliModul = interaction.isChatInputCommand()
            ? komutModulunuBul(interaction.commandName)
            : etkilesimModulunuBul(interaction);

        if (gerekliModul && !modulYetkisiVar(interaction, ayarlar, gerekliModul)) {
            if (interaction.isRepliable()) {
                return guvenliEtkilesimYaniti(interaction, { content: erisimRedMesaji(gerekliModul), flags: 64 });
            }
            return;
        }

        // 1.5 EULA (SON KULLANICI LİSANS SÖZLEŞMESİ)

        if (interaction.isButton() && (interaction.customId === 'eula_kabul' || interaction.customId === 'eula_red')) {
            if (interaction.user.id !== interaction.guild.ownerId) {
                return guvenliHataYaniti(interaction, `${EMOJILER.ret} Bu işlemi yalnızca sunucu sahibi (kurucu) yapabilir.`);
            }

            if (interaction.customId === 'eula_kabul') {
                ayarlar.eulaOnay = true;
                await db.veriyiKaydet(interaction.guild.id, ayarlar);
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.parilti} **Teşekkürler!** Kullanıcı Sözleşmesi onaylandı. Bütün sistemler başarıyla aktifleştirildi.`, embeds: [], components: [] });
            }

            if (interaction.customId === 'eula_red') {
                await yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Sözleşmeyi reddettiniz. Sorumluluk reddi şartları kabul edilmediği için bot sunucudan ayrılıyor. Hoşça kalın!`, embeds: [], components: [] });
                setTimeout(() => {
                    interaction.guild.leave().catch(error => console.error('[HATA - interactionCreate sunucudan ayrılma]', error));
                }, 2000);
                return;
            }
        }

        // Ekonomi kapalıyken bakiye değiştiren komutları ve market alımlarını
        // merkezi olarak durdurur. Profil/envanter görüntüleme akışları açıktır.
        if (ayarlar.ekonomi?.aktif === false) {
            const ekonomiKomutu = interaction.isChatInputCommand() && EKONOMI_KOMUTLARI.has(interaction.commandName);
            const marketAlimi = interaction.isStringSelectMenu() && interaction.customId === 'market_satin_al';
            if (ekonomiKomutu || marketAlimi) {
                return guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} Ekonomi sistemi bu sunucuda kapalı.`,
                    flags: 64
                });
            }
        }

        // 2. GELİŞMİŞ VE ADİL ANTİ-SPAM KALKANI (Yetkililer ve Menü Gezintileri Muaf)
        const isYonetici = interaction.member?.permissions?.has(PermissionFlagsBits.Administrator)
            || interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild)
            || interaction.user.id === interaction.guild?.ownerId;

        const isMuafEtkilesim = !interaction.customId
            || /^(?:kurulum_|ayar_|setup_|rmenu_|ozeloda_|itiraf_|iliski_|davet_|ceza_|kumar_|borsa_|portfoy_|market_|ciftlik_|oneri_|sikayet_|yetkili_|ticket_|cekilis_|yardim_|komutlar_|app_emoji_|embed_|kayit_|yedek_panel_|sayac_panel_|otocevap_panel_|whitelist_panel_|panel_|desk_|partnerstat_|rolbilgi_|renk_secim_|templates-renk_|karantina_|profil_)/.test(interaction.customId);

        if (!isYonetici && !isMuafEtkilesim) {
            const userId = interaction.user.id;
            const cooldownKey = `${interaction.guild.id}:${userId}`;
            const suAn = Date.now();
            const beklemeSuresi = 400; // Akıcı 400ms sınır

            if (!client.cooldowns.has(cooldownKey)) {
                client.cooldowns.set(cooldownKey, { sonIslem: suAn, spamSayisi: 1, sonGorulme: suAn });
            } else {
                const kullaniciVerisi = client.cooldowns.get(cooldownKey);
                kullaniciVerisi.sonGorulme = suAn;
                if (suAn < kullaniciVerisi.sonIslem + beklemeSuresi) {
                    kullaniciVerisi.spamSayisi += 1;
                    client.cooldowns.set(cooldownKey, kullaniciVerisi);
                    if (kullaniciVerisi.spamSayisi >= 6) {
                        return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.kum_saati} Lütfen butonlara bu kadar hızlı basmayın, biraz yavaşlayın.`, flags: 64 });
                    }
                } else {
                    kullaniciVerisi.sonIslem = suAn;
                    kullaniciVerisi.spamSayisi = 1;
                    client.cooldowns.set(cooldownKey, kullaniciVerisi);
                }
            }
        }

        // 3. SLASH KOMUTLARI (Devre Dışı)
        if (interaction.isChatInputCommand()) {
            return guvenliHataYaniti(interaction, `${EMOJILER.uyari} Slash (/) komutları kaldırılmıştır. Lütfen komutları **.** prefixi ile kullanın (Örn: \`.yardim\`, \`.${interaction.commandName}\`).`);
        }

        // 4. DİĞER MOTORLAR (TİCKET, TUZAK, PARTNER)
        if ((interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) && interaction.customId.startsWith('ticket_')) return await ticketMotoru.isle(interaction);

        if (interaction.isButton() && interaction.customId === 'bot_trap_button') {
            try {
                const WhitelistMotoru = require('../sistemler/whitelistMotoru.js');
                const wlMuaf = await WhitelistMotoru.guvenlikMuafMi(
                    interaction.guild.id,
                    interaction.member || { id: interaction.user.id, guild: interaction.guild },
                    'antinuke'
                );
                if (interaction.user.id === interaction.guild.ownerId || wlMuaf) {
                    return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.onay} Sunucu sahibi ve Full Guard / Whitelist yetkilileri honeypot cezasından muaftır.`, flags: 64 });
                }

                const hedefUye = await interaction.guild.members.fetch(interaction.user.id);
                const cezaTuru = ayarlar.dogrulamaHoneypotCezasi === 'ban' ? 'ban' : 'karantina';

                if (cezaTuru === 'ban') {
                    const botMe = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
                    if (!botMe?.permissions?.has(PermissionFlagsBits.BanMembers)) {
                        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Botun **Üyeleri Yasakla** yetkisi yok!` });
                    }
                    if (!hedefUye.bannable) {
                        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu hesap rol hiyerarşisi nedeniyle yasaklanamıyor.` });
                    }
                    await hedefUye.ban({ reason: 'Bot Doğrulama Tuzağı (Honeypot)' });
                } else {
                    if (!ayarlar.karantinaRolId) {
                        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Sunucuda karantina rolü yapılandırılmamış.` });
                    }
                    await karantinayaAl(hedefUye, {
                        jailRoleId: ayarlar.karantinaRolId,
                        baslatanId: interaction.client.user.id,
                        sebep: 'Bot Doğrulama Tuzağı (Honeypot)'
                    });
                }

                const logKanalId = ayarlar.dogrulamaLogKanalId;
                if (logKanalId) {
                    const logKanal = await interaction.guild?.channels?.fetch?.(logKanalId).catch(error => {
                        console.warn('[UYARI - interactionCreate honeypot log kanalı getirilemedi]', error.message);
                        return null;
                    });
                    if (logKanal?.isTextBased()) {
                        const logEmbed = new EmbedBuilder()
                            .setColor('#e74c3c')
                            .setTitle(`${EMOJILER.alarm} Tuzak Butonu Tetiklendi`)
                            .addFields(
                                { name: 'Kullanıcı', value: `${interaction.user.tag} (${interaction.user.id})`, inline: false },
                                { name: 'Uygulanan Ceza', value: cezaTuru === 'ban' ? 'Ban' : 'Karantina', inline: true }
                            )
                            .setFooter({ text: 'Yukiora Tech' })
                            .setTimestamp();
                        try {
                            await logKanal.send({ embeds: [logEmbed] });
                        } catch (logHatasi) {
                            await client.hataRaporla(logHatasi, {
                                guildId: interaction.guildId,
                                userId: interaction.user.id,
                                komutEvent: 'honeypot:log'
                            }).catch(raporHatasi => console.error('[HATA - honeypot log hata raporu]', raporHatasi));
                        }
                    }
                }
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: cezaTuru === 'ban' ? `${EMOJILER.ret} Güvenlik ihlali tespit edildi. Sunucudan yasaklandınız.` : `${EMOJILER.ret} Güvenlik ihlali tespit edildi. Karantinaya alındınız.` });
            } catch (error) {
                console.error('[HATA - events/interactionCreate.js:honeypot]', error);
                await client.hataRaporla(error, {
                    guildId: interaction.guildId,
                    userId: interaction.user.id,
                    komutEvent: 'honeypot:ceza'
                }).catch(raporHatasi => console.error('[HATA - honeypot ceza hata raporu]', raporHatasi));
                return guvenliHataYaniti(interaction, `${EMOJILER.ret} İşlem gerçekleştirilemedi. Bot yetkilerini ve rol hiyerarşisini kontrol edin.`);
            }
        }

        const cekilisEtkilesimi = (interaction.isButton() || interaction.isModalSubmit() || interaction.isAnySelectMenu())
            && /^cekilis_(?:kurulum_|katil:|cik:|liste:)/.test(interaction.customId);
        if (cekilisEtkilesimi) {
            return await cekilisMotoru.etkilesimiIsle(interaction);
        }

        if ((interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) && interaction.customId.startsWith('rmenu_')) {
            return await etkilesimliMenuMotoru.etkilesimiIsle(interaction);
        }

        if ((interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) && interaction.customId.startsWith('gorsel_studyo_')) {
            return await gorselStudyo.etkilesimiIsle(interaction);
        }

        // YENİ SEVİYE SİSTEMİ BUTONLARI İÇİN DOĞRUDAN YÖNLENDİRME
        if ((interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) && interaction.customId.startsWith('s_')) {
            const seviyeMotoru = require('../sistemler/ayar_motorlari/seviyeMotoru.js');
            return await seviyeMotoru.etkilesimiIsle(interaction);
        }

        // DEVELOPER PORTAL EMOJİ VE PAKET PANELİ YÖNLENDİRMESİ
        if ((interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) && interaction.customId.startsWith('app_emoji_')) {
            const emojiPaneli = require('../sistemler/emojiPaneli.js');
            return await emojiPaneli.etkilesimiIsle(interaction);
        }

        // YARDIM MENÜSÜ ETKİLEŞİM YÖNLENDİRMESİ
        if ((interaction.isButton() || interaction.isStringSelectMenu()) && (interaction.customId === 'yardim_kategori_secim' || interaction.customId.startsWith('yardim_nav:'))) {
            const yardimPaneli = require('../sistemler/yardimPaneli.js');
            return await yardimPaneli.etkilesimiIsle(interaction);
        }

        // KOMUTLAR PANELİ ETKİLEŞİM YÖNLENDİRMESİ (.komutlar / .yardim)
        if ((interaction.isButton() || interaction.isStringSelectMenu()) && (interaction.customId === 'komutlar_kategori_secim' || interaction.customId.startsWith('komutlar_nav:') || interaction.customId.startsWith('komutlar_sayfa:'))) {
            const komutlarPaneli = require('../sistemler/paneller/komutlarPaneli.js');
            return await komutlarPaneli.etkilesimiIsle(interaction);
        }

        // SOSYAL ETKİLEŞİM BUTONLARI (Karşılık Ver / GIF Değiştir / İstatistikler)
        if (interaction.isButton() && interaction.customId.startsWith('sosyal_')) {
            const sosyalMotor = require('../sistemler/sosyalEtkilesimMotoru.js');
            return await sosyalMotor.etkilesimiIsle(interaction);
        }

        // ROL BİLGİLENDİRME PANELİ ETKİLEŞİM YÖNLENDİRMESİ (.rolbilgilendirme)
        if ((interaction.isButton() || interaction.isStringSelectMenu()) && (interaction.customId === 'rolbilgi_kategori_secim' || interaction.customId.startsWith('rolbilgi_'))) {
            const rolBilgiPaneli = require('../sistemler/paneller/rolBilgiPaneli.js');
            return await rolBilgiPaneli.etkilesimiIsle(interaction);
        }

        // RENK SEÇİM PANELİ ETKİLEŞİM YÖNLENDİRMESİ (.renkpaleti ve YAGPDB menüleri)
        if (interaction.isStringSelectMenu() && (interaction.customId.startsWith('renk_secim_') || interaction.customId.startsWith('templates-renk_secim_paneli_'))) {
            const renkPaneli = require('../sistemler/paneller/renkPaneli.js');
            return await renkPaneli.etkilesimiIsle(interaction);
        }

        // BOOSTER RENK PALETİ ETKİLEŞİMİ
        if (interaction.isStringSelectMenu() && interaction.customId === 'booster_renk_secimi') {
            const boosterRenkMotoru = require('../sistemler/boosterRenkMotoru.js');
            return await boosterRenkMotoru.etkilesimIsle(interaction);
        }

        // KURULUM SİHİRBAZI ETKİLEŞİM YÖNLENDİRMESİ
        if ((interaction.isButton() || interaction.isStringSelectMenu()) && (interaction.customId.startsWith('kurulum_') || interaction.customId.startsWith('setup_'))) {
            const kurulumMotoru = require('../sistemler/kurulumMotoru.js');
            return await kurulumMotoru.etkilesimiIsle(interaction);
        }

        // 7 ÖZEL ETKİLEŞİMLİ PANEL YÖNLENDİRMESİ
        if (interaction.customId.startsWith('ozeloda_')) {
            return await require('../sistemler/paneller/ozelOdaPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('itiraf_')) {
            return await require('../sistemler/paneller/itirafPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('iliski_')) {
            return await require('../sistemler/paneller/iliskiPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('davet_')) {
            return await require('../sistemler/paneller/davetPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('ceza_btn_kendi_sicilim') || interaction.customId.startsWith('ceza_btn_infaz_masasi')) {
            return await require('../sistemler/cezaRehberiMotoru.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('ceza_')) {
            return await require('../sistemler/paneller/cezaPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('kumar_')) {
            return await require('../sistemler/paneller/kumarPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('borsa_') || interaction.customId.startsWith('portfoy_')) {
            return await require('../sistemler/paneller/borsaPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('oneri_')) {
            return await require('../sistemler/oneriSistemi.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('mayin_')) {
            const mayinTarlasi = require('../komutlar/oyunlar/mayinTarlasi.js');
            return await mayinTarlasi.etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('market_')) {
            const marketKomutu = require('../komutlar/oyunlar/market.js');
            return await marketKomutu.etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('ciftlik_')) {
            const ciftlikKomutu = require('../komutlar/oyunlar/ciftlik.js');
            return await ciftlikKomutu.etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('kayit_')) {
            return await require('../sistemler/paneller/kayitPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('yedek_panel_')) {
            return await require('../sistemler/paneller/yedekPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('sayac_panel_')) {
            return await require('../sistemler/paneller/sayacPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('otocevap_panel_')) {
            return await require('../sistemler/paneller/otomasyonPaneli.js').etkilesimiIsle(interaction);
        }
        if (interaction.customId.startsWith('whitelist_panel_')) {
            return await require('../sistemler/paneller/whitelistPaneli.js').etkilesimiIsle(interaction);
        }

        // 6. AYAR PANELİ VE EKONOMİ/EŞYA YÖNLENDİRİCİSİ (s_ buradan çıkarıldı)
        const isAyar = (interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) && (interaction.customId.startsWith('ayar_') || interaction.customId.startsWith('modal_') || interaction.customId.startsWith('yedek_') || interaction.customId.startsWith('ekonomi_') || interaction.customId === 'ana_menuye_don');
        if (isAyar) {
            return await ayarPaneli.isle(interaction);
        }

        if (
            (interaction.isStringSelectMenu() && (interaction.customId === 'evrensel_navigasyon' || interaction.customId === 'market_satin_al' || interaction.customId === 'envanter_kullanici_menu'))
            || (interaction.isButton() && /^(market|envanter)_sayfa_\d+$/.test(interaction.customId))
        ) return await kullaniciPaneli.isle(interaction);

        // EMBED OLUŞTURMA BUTONU (MODAL TETİKLEYİCİ)
        if (interaction.isButton() && interaction.customId === 'embed_btn_modal_ac') {
            const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
            const modal = new ModalBuilder()
                .setCustomId('embed_olustur_modal')
                .setTitle('Kişisel Embed Tasarımcısı');

            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_isim').setLabel('Taslak İsmi (Örn: duyuru1)').setStyle(TextInputStyle.Short).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_baslik').setLabel('Embed Başlığı (İsteğe Bağlı)').setStyle(TextInputStyle.Short).setRequired(false)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_aciklama').setLabel('Embed Açıklaması (İçerik)').setStyle(TextInputStyle.Paragraph).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_renk').setLabel('Renk Kodu (HEX)').setStyle(TextInputStyle.Short).setValue('#5865F2').setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('embed_gorsel').setLabel('Görsel / GIF Linki (İsteğe Bağlı)').setStyle(TextInputStyle.Short).setPlaceholder('https://... resim linki').setRequired(false))
            );

            return await interaction.showModal(modal);
        }

        if (interaction.isModalSubmit() && interaction.customId === 'embed_olustur_modal') {
            const kontrol = await limitKontrol(interaction, 'olustur');
            if (!kontrol) return;
            const isim = interaction.fields.getTextInputValue('embed_isim').toLowerCase().replace(/\s+/g, '_');
            let baslik = null;
            try { baslik = interaction.fields.getTextInputValue('embed_baslik') || null; } catch { baslik = null; }
            let aciklama = '';
            try { aciklama = interaction.fields.getTextInputValue('embed_aciklama') || ''; } catch { aciklama = ''; }
            let renk = '#5865F2';
            try { renk = interaction.fields.getTextInputValue('embed_renk').trim(); } catch { renk = '#5865F2'; }
            if (!renk.startsWith('#')) renk = '#' + renk;
            if (!/^#([A-Fa-f0-9]{6})$/.test(renk)) {
                return guvenliHataYaniti(interaction, `${EMOJILER.ret} **Hata:** Girdiğiniz renk kodu geçersiz! Lütfen geçerli bir HEX kodu girin (Örn: \`#5865F2\`).`);
            }
            let gorsel = null;
            try { gorsel = interaction.fields.getTextInputValue('embed_gorsel')?.trim() || null; } catch { gorsel = null; }
            if (gorsel) {
                try {
                    new URL(gorsel);
                    if (!gorsel.startsWith('http')) throw new Error();
                } catch {
                    return guvenliHataYaniti(interaction, `${EMOJILER.ret} **Hata:** Görsel linki geçersiz! Lütfen \`http://\` veya \`https://\` ile başlayan geçerli bir görsel linki girin.`);
                }
            }
            const embedVerisi = JSON.stringify({ baslik, aciklama, renk, gorsel });

            try {
                await db.pool.query('INSERT INTO kullanici_embedler (user_id, guild_id, embed_isim, embed_veri) VALUES (?, ?, ?, ?)', [interaction.user.id, interaction.guild.id, isim, embedVerisi]);
                const onizlemeEmbed = new EmbedBuilder().setColor(renk).setDescription(aciklama).setFooter({ text: 'Yukiora Tech' });
                if (baslik) onizlemeEmbed.setTitle(baslik);
                if (gorsel) onizlemeEmbed.setImage(gorsel);
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} **${isim}** isimli embed taslağın başarıyla kaydedildi!`, embeds: [onizlemeEmbed] });
            } catch (error) {
                return guvenliHataYaniti(interaction, `${EMOJILER.ret} Embed kaydedilirken hata oluştu. İsmi önceden kullanmış olabilirsiniz.`);
            }
        }
        if (interaction.isButton() && interaction.customId === 'btn_web_panel_yenile') {
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            const webKomutu = require('../komutlar/moderasyon/web.js');
            const yanit = webKomutu.paneliOlustur(interaction.guild, interaction.client, ayarlar);
            return yanitSozlesmesi.yanitiDuzenle(interaction, yanit);
        }

        // Carl-bot Standardı: Buton Rol Etkileşimi (Self-Assignable Roles)
        if (interaction.isButton() && interaction.customId.startsWith('btn_role_')) {
            const butonRolMotoru = require('../sistemler/butonRolMotoru.js');
            return await butonRolMotoru.rolTiklamaIsle(interaction);
        }

        if (interaction.isRepliable()) {
            return guvenliHataYaniti(interaction, `${EMOJILER.ret} Bu etkileşim artık geçerli değil. İlgili komutu veya paneli yeniden açın.`);
        }
        } catch (error) {
            const code = Number(error?.code || error?.rawError?.code);
            if (code === 10062 || code === 40060) return;
            const olay = `interaction:${interaction.commandName || interaction.customId || interaction.type}`;
            console.error(`[HATA - events/interactionCreate.js:${olay}]`, error);
            const yanit = await guvenliHataYaniti(interaction, `${EMOJILER.ret} İşlem sonucu doğrulanamadı. Tekrar işlem yapmadan önce mevcut durumu kontrol edin.`);
            hatayiArkaPlandaRaporla(interaction, client, error, olay);
            return yanit;
        }
    },
};
