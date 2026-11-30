const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const {
    herhangiBirModulYetkisiVar,
    yoneticiMi,
    erisimRedMesaji
} = require('../../sistemler/yonetimYetkisi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ayarlar')
        .setDescription('Sunucu ayarlarını yapılandırma paneli.')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        try {
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            if (!herhangiBirModulYetkisiVar(interaction, ayarlar)) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('ayarlar'), embeds: [], components: [] });
            }
            return yanitSozlesmesi.yanitiDuzenle(interaction, this.paneliOlustur(ayarlar, interaction));
        } catch (error) {
            console.error('[HATA - komutlar/moderasyon/ayarlar.js]', error);
            const hataMesaji = { content: `${EMOJILER.ret} Ayarlar paneli şu anda yüklenemedi.`, embeds: [], components: [] };
            const yanit = yanitSozlesmesi.guvenliHataYaniti(interaction, hataMesaji);
            void Promise.resolve().then(() => interaction.client?.hataRaporla?.(error, {
                    guildId: interaction.guildId,
                    userId: interaction.user.id,
                    komutEvent: 'komut:ayarlar'
                })).catch(raporHatasi => console.error('[HATA - ayarlar hata raporu]', raporHatasi));
            return yanit;
        }
    },

    paneliOlustur(ayarlar, interaction = null) {
        const dashboardUrl = process.env.DASHBOARD_URL || `http://localhost:${process.env.DASHBOARD_PORT || 3000}`;
        const antiNukeDurumu = ayarlar?.antiNuke?.aktif ? `${EMOJILER.yesil_nokta} \`Nöbette\`` : `${EMOJILER.kirmizi_nokta} \`Kapalı\``;
        const ekonomiDurumu = ayarlar?.ekonomi?.aktif !== false ? `${EMOJILER.yesil_nokta} \`Aktif\`` : `${EMOJILER.kirmizi_nokta} \`Kapalı\``;
        const logDurumu = ayarlar?.log_kanallari ? `${EMOJILER.yesil_nokta} \`Bağlı\`` : `${EMOJILER.nokta_beyaz} \`Yapılandırılmamış\``;

        const embed = new EmbedBuilder()
            .setColor('#7c3aed')
            .setTitle(`${EMOJILER.admin || EMOJILER.dev} Yukiora Kurumsal Yönetim & Kontrol Merkezi`)
            .setDescription([
                `### ${EMOJILER.owner_holographic || EMOJILER.tac_neon} Profesyonel Sunucu Yönetim Masası`,
                'Sunucunuzun tüm çekirdek savunma sistemlerini, ekonomisini ve modül izinlerini aşağıdan anlık yönetebilirsiniz.\n',
                `${EMOJILER.kalkan || EMOJILER.admin} **Anti-Nuke Kalkanı:** ${antiNukeDurumu}`,
                `${EMOJILER.cuzdan || EMOJILER.elmas} **Ekonomi Motoru:** ${ekonomiDurumu}`,
                `${EMOJILER.pin || EMOJILER.nokta_beyaz} **Log Altyapısı:** ${logDurumu}`,
                `${EMOJILER.parilti || EMOJILER.tac_neon} **Web Kontrol Masası:** [Dashboard'a Git](${dashboardUrl})\n`,
                `${EMOJILER.dev_mavi || EMOJILER.tac_teal} **Yönetici:** Tüm Kategorilere Sınırsız Erişim`,
                `${EMOJILER.mod || EMOJILER.kalkan} **Modül Yetkilisi:** İzin Verilen Sistemlere Özel Erişim`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech', iconURL: interaction?.client?.user?.displayAvatarURL ? interaction.client.user.displayAvatarURL() : undefined })
            .setTimestamp();

        const opt = (label, description, value, emoji) => {
            const o = { label, description, value };
            const e = btnEmoji(emoji);
            if (e) o.emoji = e;
            return o;
        };

        const secenekler = [
            opt('Tag / Sunucu Etiketi', 'Discord Server Tag rolü ve üye senkronizasyonu.', 'kategori_tag', EMOJILER.pin),
            opt('Güvenlik & Moderasyon', 'Koruma motorlarını ve harici sicil senkronunu yönet.', 'kategori_moderasyon', EMOJILER.kalkan),
            opt('Bilet (Ticket) Sistemi', 'Destek kanalları ve yetkili rolleri.', 'kategori_ticket', EMOJILER.ticket_ac),
            opt('Ekonomi ve Market', 'Para limitleri ve market ürünleri.', 'kategori_ekonomi', EMOJILER.cuzdan),
            opt('Bot Doğrulama (Honeypot)', 'Zararlı botları avlayan tuzak kanalı ayarları.', 'kategori_dogrulama', EMOJILER.verified_bot),
            opt('Log Sistemi', 'Moderasyon, üye, mesaj, ses ve sunucu olaylarını yönlendir.', 'kategori_log', EMOJILER.nokta_beyaz),
            opt('Seviye ve XP Sistemi', 'Sistemi aç/kapat, log kanalı ve rank ödülleri.', 'kategori_seviye', EMOJILER.mavi_ates),
            opt('Hoş Geldin & Otorol', 'Karşılama mesajı ve insan/bot otorol ayarları.', 'kategori_hosgeldin', EMOJILER.kalp_pembe),
            opt('Sohbet Etkinlikleri', 'Şifre oyunları, etkinlik kanalı ve para ödülü.', 'kategori_sohbet_etkinlik', EMOJILER.slot1),
            opt('Sayı Sayma Oyunu', 'Oyun kanalı, cezalar ve sabitleme ödülü.', 'kategori_sayi', EMOJILER.a_number_1),
            opt('Etkileşimli Menü Yönetimi', 'Seviye şartlı rol menülerini kur, listele veya sil.', 'kategori_etkilesimli_menu', EMOJILER.role_holographic),
            opt('Çekiliş Yönetimi', 'Merkezi kanalı ve profesyonel çekilişleri yönet.', 'kategori_cekilis', EMOJILER.hediye),
            opt('Görsel Motoru Ayarları', 'Güvenli JSON komutlarıyla Rank, Hoş Geldin ve Seviye tasarla.', 'kategori_gorsel', EMOJILER.dev_ruby)
        ];

        if (!interaction || yoneticiMi(interaction)) {
            secenekler.push(opt('Modül Yetkilendirme (RBAC)', 'Panellere erişebilecek rolleri belirle.', 'kategori_rbac', EMOJILER.dev));
        }

        const anaMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ayar_ana_menusu')
                .setPlaceholder('Yapılandırmak istediğiniz sistemi seçin...')
                .addOptions(secenekler)
        );

        return { embeds: [embed], components: [anaMenu] };
    }
};
