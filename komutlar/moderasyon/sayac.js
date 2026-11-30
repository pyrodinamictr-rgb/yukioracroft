'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const SayacMotoru = require('../../sistemler/sayacMotoru.js');
const db = require('../../sistemler/veritabani.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sayac')
        .setDescription('Canlı sunucu istatistik ve kilitli sayaç ses odalarını yönetir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub =>
            sub.setName('kur')
                .setDescription('Canlı üye, sesteki üye ve hedef sayaç odalarını oluşturur.')
                .addIntegerOption(opt =>
                    opt.setName('hedef')
                        .setDescription('Ulaşılmak istenen üye hedefi (örn: 1000)')
                        .setRequired(false)
                        .setMinValue(1)
                )
        )
        .addSubcommand(sub =>
            sub.setName('sifirla')
                .setDescription('Mevcut sayaç odalarını kaldırır ve sistemi kapatır.')
        )
        .addSubcommand(sub =>
            sub.setName('guncelle')
                .setDescription('Sayaç odalarını anlık olarak yeniler.')
        )
        .addSubcommand(sub =>
            sub.setName('durum')
                .setDescription('Sayaç sisteminin mevcut yapılandırmasını görüntüler.')
        )
        .addSubcommand(sub =>
            sub.setName('panel')
                .setDescription('Canlı sayaç ve sunucu analiz masasını açar.')
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const member = interaction.member;
        const subCommand = interaction.options?.getSubcommand?.(false) || interaction.args?.[0]?.toLowerCase() || 'durum';

        if (!member.permissions.has(PermissionFlagsBits.ManageGuild) && guild.ownerId !== (interaction.user || interaction.author).id) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komutu kullanabilmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
            });
        }

        // 1. SAYAÇ KUR
        if (subCommand === 'kur') {
            const hedef = interaction.options?.getInteger?.('hedef')
                || (interaction.args && interaction.args[1] ? parseInt(interaction.args[1], 10) : null)
                || 1000;

            try {
                const sonuc = await SayacMotoru.sayacKur(guild, hedef);

                const embed = new EmbedBuilder()
                    .setTitle(`${EMOJILER.onay} Canlı Sayaç Sistemi Kuruldu`)
                    .setDescription(`Sunucu istatistikleri için kilitli ses kanalları oluşturuldu ve en tepeye yerleştirildi.`)
                    .setColor(0x57F287)
                    .addFields(
                        { name: `${EMOJILER.uyeler} Toplam Üye`, value: `${sonuc.toplamUye.toLocaleString('tr-TR')}`, inline: true },
                        { name: `${EMOJILER.ses_kulaklik} Sesteki Üyeler`, value: `${sonuc.sestekiUye.toLocaleString('tr-TR')}`, inline: true },
                        { name: `${EMOJILER.tac_teal} Hedef`, value: `${sonuc.hedef.toLocaleString('tr-TR')}`, inline: true }
                    )
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Sayaç kurulurken bir hata oluştu: ${err.message}`
                });
            }
        }

        // 2. SAYAÇ SIFIRLA
        if (subCommand === 'sifirla' || subCommand === 'kapat') {
            const silindi = await SayacMotoru.sayacSifirla(guild);
            if (!silindi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Bu sunucuda aktif bir sayaç sistemi bulunmuyor.`
                });
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Sayaç odaları silindi ve sistem başarıyla sıfırlandı.`
            });
        }

        // 3. SAYAÇ GÜNCELLE
        if (subCommand === 'guncelle') {
            await SayacMotoru.sayacGuncelle(guild, true);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Sayaç kanalları başarıyla güncellendi.`
            });
        }

        // 4. SAYAÇ DURUM & PANEL (Varsayılan)
        const { sayacPaneliOlustur } = require('../../sistemler/paneller/sayacPaneli.js');
        const panel = await sayacPaneliOlustur(guild);
        return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
    }
};
