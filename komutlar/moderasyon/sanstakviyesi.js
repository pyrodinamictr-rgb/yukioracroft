'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const sansMotoru = require('../../sistemler/sansMotoru.js');
const { yoneticiMi } = require('../../sistemler/yonetimYetkisi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sanstakviyesi')
        .setDescription('Kullanıcılara maden, balık, soygun ve casino oyunlarında süreli/sınırsız şans takviyesi tanımlar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Kullanıcıya şans çarpanı tanımlar.')
                .addUserOption(opt => opt.setName('hedef').setDescription('Şans verilecek kullanıcı').setRequired(true))
                .addNumberOption(opt => opt.setName('carpan').setDescription('Şans çarpanı (Örn: 2.0, 3.5, 5.0, 10.0)').setRequired(true).setMinValue(1.1).setMaxValue(100.0))
                .addIntegerOption(opt => opt.setName('sure').setDescription('Süre (Dakika cinsinden; boş bırakılırsa sınırsız)').setRequired(false).setMinValue(1))
                .addStringOption(opt => opt.setName('sebep').setDescription('Verilme sebebi (Örn: VIP Hediyesi, Turnuva Ödülü)').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Kullanıcının aktif şans takviyesini kaldırır.')
                .addUserOption(opt => opt.setName('hedef').setDescription('Şansı kaldırılacak kullanıcı').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Sunucudaki tüm aktif şans takviyelerini listeler.')
        )
        .addSubcommand(sub =>
            sub.setName('bilgi')
                .setDescription('Kendi veya belirtilen üyenin aktif şans durumunu görüntüler.')
                .addUserOption(opt => opt.setName('hedef').setDescription('İncelenecek kullanıcı').setRequired(false))
        ),

    async execute(interaction) {
        const guildId = interaction.guild?.id;
        if (!guildId) return;

        const sub = interaction.options?.getSubcommand?.() || 'bilgi';

        // 1. Şans Bilgisi Görüntüleme (Her üye kullanabilir)
        if (sub === 'bilgi' || sub === 'sansim') {
            const hedef = interaction.options.getUser('hedef') || interaction.user;
            const sans = await sansMotoru.kullaniciSansiGetir(guildId, hedef.id);

            if (!sans || !sans.aktif) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                    content: `<@${hedef.id}> kullanıcısının şu anda aktif bir **Şans Takviyesi** bulunmuyor. (Standart Şans: \`1.0x\`)`,
                    flags: 64
                });
            }

            const durumIkonu = sans.tur === 'sinirsiz' ? EMOJILER.sonsuzluk : EMOJILER.sure;
            const kalanMetin = sans.tur === 'sinirsiz' ? 'Sınırsız / Kalıcı' : `${Math.ceil(sans.kalanMs / 60000)} dakika kaldı`;

            const embed = new EmbedBuilder()
                .setColor('#10b981')
                .setTitle(`${EMOJILER.sans} Şans Takviyesi Durumu: ${hedef.displayName || hedef.username}`)
                .setThumbnail(hedef.displayAvatarURL?.() || undefined)
                .setDescription([
                    `> <@${hedef.id}> kullanıcısının ekonomi, maden, balık ve casino oyunlarında geçerli aktif takviyesi mevcuttur.\n`,
                    `${EMOJILER.shinystar || EMOJILER.parilti} **Şans Çarpanı:** \`${sans.carpan}x Şans\``,
                    `${durumIkonu} **Geçerlilik:** \`${kalanMetin}\``,
                    `${EMOJILER.not_defteri} **Açıklama / Sebep:** *${sans.sebep || 'Yönetici Takviyesi'}*`,
                    '',
                    `${EMOJILER.ampul} **Kapsam:** Maden, balık, banka soygunu, Blackjack, Rulet, Slot, Kazı Kazan ve Düello dahil TÜM şans oyunlarında aktif olarak kazanma oranını katlar!`
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech • Eğlence Buff Sistemi' })
                .setTimestamp();

            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { embeds: [embed] });
        }

        // Yetki Denetimi: ekle, sil, liste alt komutları için en az Yönetici veya ManageGuild gerekli
        const isMod = yoneticiMi(interaction) || interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild);
        if (!isMod) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Bu işlemi gerçekleştirmek için sunucu yönetim yetkisine sahip olmalısınız!`,
                flags: 64
            });
        }

        // 2. Şans Ekle
        if (sub === 'ekle') {
            const hedef = interaction.options.getUser('hedef');
            const carpan = interaction.options.getNumber('carpan');
            const sureDakika = interaction.options.getInteger('sure');
            const sebep = interaction.options.getString('sebep') || 'Yönetici Takviyesi';

            if (!hedef || !carpan) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} Lütfen bir kullanıcı ve şans çarpanı belirtin! Örn: \`.sansekle @üye 2.5 60 VIP Ödülü\``,
                    flags: 64
                });
            }

            const sonuc = await sansMotoru.sansEkle(guildId, hedef.id, {
                carpan,
                sureDakika,
                sebep,
                ekleyenId: interaction.user.id,
                client: interaction.client,
                duyuruGonder: true
            });

            const durumIkonu = sonuc.tur === 'sinirsiz' ? EMOJILER.sonsuzluk : EMOJILER.sure;
            const durumMetni = sonuc.tur === 'sinirsiz' ? 'Sınırsız / Kalıcı' : `${sureDakika} dakika süresince`;

            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.onay} <@${hedef.id}> kullanıcısına **${sonuc.carpan}x Şans Takviyesi** başarıyla tanımlandı! (${durumIkonu} \`${durumMetni}\`)\n> ${EMOJILER.ampul} *Maden, balık, soygun, Blackjack, Rulet, Slot ve Kazı Kazan dahil TÜM oyunlarda çarpan aktif olarak uygulanacaktır.*`
            });
        }

        // 3. Şans Sil
        if (sub === 'sil') {
            const hedef = interaction.options.getUser('hedef');
            if (!hedef) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} Şansı silinecek kullanıcıyı etiketleyin! Örn: \`.sanssil @üye\``,
                    flags: 64
                });
            }

            const silindi = await sansMotoru.sansSil(guildId, hedef.id);
            if (!silindi) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} <@${hedef.id}> kullanıcısının zaten aktif bir şans takviyesi yok.`,
                    flags: 64
                });
            }

            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.onay} <@${hedef.id}> kullanıcısının şans takviyesi başarıyla kaldırıldı (Standart \`1.0x\` oranına dönüldü).`
            });
        }

        // 4. Şansları Listele
        if (sub === 'liste' || sub === 'sanslar') {
            const liste = await sansMotoru.aktifSanslariListele(guildId);

            if (!liste || liste.length === 0) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.sans} Bu sunucuda şu anda aktif şans takviyesine sahip herhangi bir üye bulunmuyor.`,
                    flags: 64
                });
            }

            const satirlar = liste.map((s, idx) => {
                const durumIkonu = s.tur === 'sinirsiz' ? EMOJILER.sonsuzluk : EMOJILER.sure;
                const durumMetni = s.tur === 'sinirsiz' ? 'Sınırsız' : `${s.kalanDk} dk kaldı`;
                return `**${idx + 1}.** <@${s.userId}> • \`${s.carpan}x Şans\` (${durumIkonu} \`${durumMetni}\`) — *${s.sebep}*`;
            }).slice(0, 20);

            const embed = new EmbedBuilder()
                .setColor('#10b981')
                .setTitle(`${EMOJILER.sans} Sunucudaki Aktif Şans Takviyeleri (${liste.length} Üye)`)
                .setDescription(satirlar.join('\n\n'))
                .setFooter({ text: 'Yukiora Tech • Maden, Balık & Soygun Şans Sistemi' })
                .setTimestamp();

            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { embeds: [embed] });
        }
    }
};
