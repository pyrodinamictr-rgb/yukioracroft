'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const YedekMotoru = require('../../sistemler/yedekMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yedek')
        .setDescription('Sunucu yapılandırmasını (roller, kanallar, izinler) yedekler ve geri yükler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(sub =>
            sub.setName('al')
                .setDescription('Sunucunun anlık rol ve kanal şablonunu güvenle yedekler.')
                .addStringOption(opt =>
                    opt.setName('baslik')
                        .setDescription('Yedek için özel başlık veya not')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('kur')
                .setDescription('Daha önce alınmış bir yedek şablonunu sunucuya kurar.')
                .addStringOption(opt =>
                    opt.setName('kod')
                        .setDescription('Yüklenecek yedek kodu (örn: YDK-A1B2C3D4)')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('bilgi')
                .setDescription('Belirtilen yedek kodunun içeriğini inceler.')
                .addStringOption(opt =>
                    opt.setName('kod')
                        .setDescription('İncelenecek yedek kodu')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Bu sunucuya ait kayıtlı yedekleri listeler.')
        )
        .addSubcommand(sub =>
            sub.setName('panel')
                .setDescription('Etkileşimli yedekleme ve felaket kurtarma masasını açar.')
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Kayıtlı bir yedeği sistemden siler.')
                .addStringOption(opt =>
                    opt.setName('kod')
                        .setDescription('Silinecek yedek kodu')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const member = interaction.member;
        const rawSub = interaction.options?.getSubcommand?.(false);
        const hasArgs = interaction.args && interaction.args.length > 0;
        const subCommand = rawSub || (hasArgs ? interaction.args[0].toLowerCase() : 'panel');
        const user = interaction.user || interaction.author;

        // Yetki denetimi
        if (!member.permissions.has(PermissionFlagsBits.Administrator) && guild.ownerId !== user.id) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komutu kullanabilmek için **Yönetici** (Administrator) yetkisine sahip olmalısınız.`
            });
        }

        // 0. İNTERAKTİF YEDEK VE KURTARMA PANELİ
        if (subCommand === 'panel' || (!rawSub && !hasArgs)) {
            const { yedekPaneliOlustur } = require('../../sistemler/paneller/yedekPaneli.js');
            const panel = await yedekPaneliOlustur(guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
        }

        // 1. YEDEK AL (Sunucu Mimarisi + Bot Ayarları + Yerel Disk DB Snapshot)
        if (subCommand === 'al' || subCommand === 'db-al') {
            const baslik = interaction.options?.getString?.('baslik')
                || (interaction.args && interaction.args.length > 1 ? interaction.args.slice(1).join(' ') : 'Manuel Tam Koruma Yedeği');

            try {
                const sonuc = await YedekMotoru.yedekAl(guild, user.id, baslik);
                const dbSnap = await YedekMotoru.tamVeritabaniYedegiAl(`Manuel Yedek (${user.tag || user.id})`).catch(() => null);

                const embed = new EmbedBuilder()
                    .setTitle(`${EMOJILER.kalkan} Sunucu & Veritabanı Yedeği Oluşturuldu`)
                    .setDescription(`Sunucunun tüm rol hiyerarşisi, kategori yapıları, kanal izinleri, bot ayarları ve yerel disk veritabanı snapshot'ı güvenle kaydedildi.`)
                    .setColor(0x57F287)
                    .addFields(
                        { name: `${EMOJILER.kutu} Yedek Kodu`, value: `\`${sonuc.kod}\``, inline: true },
                        { name: `${EMOJILER.kurulum_ayar} Yedek Başlığı`, value: `${sonuc.baslik}`, inline: true },
                        { name: `${EMOJILER.nokta_beyaz} Kapsam`, value: `Roller: **${sonuc.rolSayisi}** | Kategoriler: **${sonuc.kategoriSayisi}** | Kanallar: **${sonuc.kanalSayisi}**`, inline: false },
                        { name: `${EMOJILER.onay} Yerel Disk Koruması`, value: dbSnap ? `\`${dbSnap.dosyaAdi}\` (${dbSnap.toplamKayit} tablo kaydı mühürlendi)` : `\`guild_${guild.id}_${sonuc.kod}.json\``, inline: false }
                    )
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Yedek alınırken bir hata oluştu: ${err.message}`
                });
            }
        }

        // 1.5 VERİTABANI DİSK SNAPSHOT GERİ YÜKLE (.yedek db-kur)
        if (subCommand === 'db-kur') {
            try {
                const dosya = interaction.args?.[1] || 'latest_snapshot.json';
                const sonuc = await YedekMotoru.tamVeritabaniYedegiKur(dosya);
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} **Veritabanı Disk Yedeği Geri Yüklendi!**\n> **Dosya:** \`${sonuc.dosyaAdi}\`\n> **Kurtarılan Kayıt:** \`${sonuc.geriYuklenenKayit}\` satır`
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Veritabanı disk yedeği yüklenemedi: ${err.message}`
                });
            }
        }

        // 2. YEDEK KUR
        if (subCommand === 'kur') {
            const kod = interaction.options?.getString?.('kod') || interaction.args?.[1];

            if (!kod) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen kurmak istediğiniz yedek kodunu belirtin: \`.yedek kur <YEDEK-KODU>\``
                });
            }

            try {
                const yedek = await YedekMotoru.yedekBilgi(kod);
                if (!yedek) {
                    return yanitSozlesmesi.yanitiDuzenle(interaction, {
                        content: `${EMOJILER.ret} \`${kod}\` kodlu yedek veritabanında bulunamadı!`
                    });
                }

                const kurulum = await YedekMotoru.yedekKur(guild, kod, user);

                const embed = new EmbedBuilder()
                    .setTitle(`${EMOJILER.onay} Felaket Kurtarma Tamamlandı`)
                    .setDescription(`**${kurulum.baslik}** şablonu sunucuya başarıyla uygulandı.\n\nİşlem öncesi güvenlik amacıyla sunucunun eski hali otomatik olarak \`${kurulum.guvenlikKodu}\` koduyla yedeklendi.`)
                    .setColor(0x57F287)
                    .addFields(
                        { name: `${EMOJILER.kalkan} Kurulan Roller`, value: `**${kurulum.olusturulanRol}** adet yeni rol`, inline: true },
                        { name: `${EMOJILER.kutu} Kurulan Kanallar`, value: `**${kurulum.olusturulanKanal}** adet kategori & kanal`, inline: true }
                    )
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Yedek kurulurken hata oluştu: ${err.message}`
                });
            }
        }

        // 3. YEDEK BİLGİ
        if (subCommand === 'bilgi') {
            const kod = interaction.options?.getString?.('kod') || interaction.args?.[1];

            if (!kod) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen incelemek istediğiniz yedek kodunu belirtin: \`.yedek bilgi <YEDEK-KODU>\``
                });
            }

            const yedek = await YedekMotoru.yedekBilgi(kod);
            if (!yedek) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} \`${kod}\` kodlu yedek veritabanında bulunamadı!`
                });
            }

            const v = yedek.veri || {};
            const rolSayisi = Array.isArray(v.roller) ? v.roller.length : 0;
            const katSayisi = Array.isArray(v.kategoriler) ? v.kategoriler.length : 0;
            const knSayisi = Array.isArray(v.kanallar) ? v.kanallar.length : 0;

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.kutu} Yedek Detayları: ${yedek.yedekKodu}`)
                .setDescription(`Aşağıda belirtilen yedek koduna ait teknik yapılandırma verileri yer almaktadır.`)
                .setColor(0x5865F2)
                .addFields(
                    { name: `${EMOJILER.kurulum_ayar} Başlık`, value: `${yedek.baslik || 'Belirtilmedi'}`, inline: true },
                    { name: `${EMOJILER.uyeler} Oluşturan`, value: `<@${yedek.olusturanId}>`, inline: true },
                    { name: `${EMOJILER.kum_saati} Tarih`, value: `<t:${Math.floor(new Date(yedek.olusturmaTarihi).getTime() / 1000)}:R>`, inline: true },
                    { name: `${EMOJILER.kalkan} Rol Sayısı`, value: `${rolSayisi} adet`, inline: true },
                    { name: `${EMOJILER.tac_teal} Kategori Sayısı`, value: `${katSayisi} adet`, inline: true },
                    { name: `${EMOJILER.paket_kutu} Kanal Sayısı`, value: `${knSayisi} adet`, inline: true }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 4. YEDEK SİL
        if (subCommand === 'sil') {
            const kod = interaction.options?.getString?.('kod') || interaction.args?.[1];

            if (!kod) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen silmek istediğiniz yedek kodunu belirtin: \`.yedek sil <YEDEK-KODU>\``
                });
            }

            const basarili = await YedekMotoru.yedekSil(kod, guild.id);
            if (!basarili) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} \`${kod}\` kodlu yedek bulunamadı veya bu sunucuya ait değil!`
                });
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} \`${kod}\` kodlu yedek başarıyla sistemden silindi.`
            });
        }

        // 5. YEDEK LİSTELE (Varsayılan)
        const liste = await YedekMotoru.yedekListele(guild.id, 10);

        if (!liste || liste.length === 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari} Bu sunucuya ait henüz kaydedilmiş bir yedek bulunmuyor. \`.yedek al\` komutuyla ilk yedeği oluşturabilirsiniz.`
            });
        }

        const aciklama = liste.map((y, idx) => {
            const zaman = Math.floor(new Date(y.olusturma_tarihi).getTime() / 1000);
            return `\`${idx + 1}.\` **[${y.yedek_kodu}]** ${y.baslik} • <t:${zaman}:R> • <@${y.olusturan_id}>`;
        }).join('\n');

        const embed = new EmbedBuilder()
            .setTitle(`${EMOJILER.kalkan} Sunucu Yedek Listesi`)
            .setDescription(`Bu sunucuya ait son ${liste.length} adet yedek:\n\n${aciklama}\n\n${EMOJILER.nokta_beyaz} Yedeği kurmak için: \`.yedek kur <KOD>\`\n${EMOJILER.nokta_beyaz} Detayları görmek için: \`.yedek bilgi <KOD>\``)
            .setColor(0x5865F2)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
