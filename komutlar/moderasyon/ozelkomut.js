'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const OzelKomutMotoru = require('../../sistemler/ozelKomutMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ozelkomut')
        .setDescription('Özel komut oluşturun, silin veya listeleyin (Dosya ve GIF destekli).')
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Yeni bir özel komut tanımlayın (PC dosyası veya GIF eklenebilir).')
                .addStringOption(opt => opt.setName('ad').setDescription('Komut tetikleyici adı (örn: site, dc, afis, dans)').setRequired(true))
                .addStringOption(opt => opt.setName('yanit').setDescription('Komut yanıt metni (boş bırakılabilir)').setRequired(false))
                .addAttachmentOption(opt => opt.setName('dosya').setDescription('Bilgisayarınızdan bir dosya, görsel veya GIF yükleyin').setRequired(false))
                .addStringOption(opt => opt.setName('gorsel_link').setDescription('GIF veya Görsel linki (Tenor, Giphy veya doğrudan URL)').setRequired(false))
                .addStringOption(opt =>
                    opt.setName('tip')
                        .setDescription('Yanıt biçimi (Metin veya Embed)')
                        .addChoices(
                            { name: 'Metin', value: 'metin' },
                            { name: 'Embed Kartı', value: 'embed' }
                        )
                        .setRequired(false)
                )
                .addStringOption(opt => opt.setName('izinli_idler').setDescription('Sadece bu ID\'ler kullanabilsin (Kullanıcı/Rol ID, virgülle ayırın)').setRequired(false))
                .addIntegerOption(opt => opt.setName('cooldown').setDescription('Kullanıcı başına bekleme süresi (saniye)').setRequired(false))
                .addBooleanOption(opt => opt.setName('spoiler').setDescription('Medyayı / videoyu spoiler (||...||) olarak gizle').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Mevcut bir özel komutu kaldırın.')
                .addStringOption(opt => opt.setName('ad').setDescription('Silinecek komut adı').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Sunucudaki tüm özel komutları listeleyin.')
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = interaction.user.id === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        const sub = interaction.options.getSubcommand?.() || interaction.args?.[0] || 'liste';

        if (sub === 'ekle') {
            const rawArgs = interaction.args ? interaction.args.slice(1) : []; // 'ekle' sonrasını al
            const ad = interaction.options.getString?.('ad') || rawArgs[0];

            // 1. Bilgisayardan yüklenen dosya kontrolü
            const attachment = interaction.options.getAttachment?.('dosya')
                || interaction.message?.attachments?.first()
                || null;

            // 2. Link, tip ve metin çözümleme
            let gorselLink = interaction.options.getString?.('gorsel_link') || null;
            let tip = interaction.options.getString?.('tip') || 'metin';
            let izinliIdler = interaction.options.getString?.('izinli_idler') || null;
            let cooldown = interaction.options.getInteger?.('cooldown') || 0;
            let isSpoiler = interaction.options.getBoolean?.('spoiler') || false;
            const yanitParcalari = [];

            if (rawArgs.length > 1) {
                const icerikArgumanlari = rawArgs.slice(1);
                for (let i = 0; i < icerikArgumanlari.length; i++) {
                    const token = icerikArgumanlari[i];

                    // --tip embed / --tip metin / --embed
                    if (token === '--tip' && icerikArgumanlari[i + 1]) {
                        tip = icerikArgumanlari[i + 1].toLowerCase() === 'embed' ? 'embed' : 'metin';
                        i++;
                        continue;
                    }
                    if (token === '--embed') {
                        tip = 'embed';
                        continue;
                    }

                    // --spoiler / --gizle / --sp
                    if (['--spoiler', '--gizle', '--sp'].includes(token.toLowerCase())) {
                        isSpoiler = true;
                        continue;
                    }

                    // --izin / --yetki / --idler <idler>
                    if (['--izin', '--yetki', '--roller', '--idler'].includes(token.toLowerCase()) && icerikArgumanlari[i + 1]) {
                        izinliIdler = icerikArgumanlari[i + 1];
                        i++;
                        continue;
                    }

                    // --cooldown / --cd / --bekleme <saniye>
                    if (['--cooldown', '--cd', '--bekleme'].includes(token.toLowerCase()) && icerikArgumanlari[i + 1]) {
                        cooldown = parseInt(icerikArgumanlari[i + 1], 10) || 0;
                        i++;
                        continue;
                    }

                    // --link / --gif / --gorsel / --resim <URL>
                    if (['--link', '--gif', '--gorsel', '--resim'].includes(token.toLowerCase()) && icerikArgumanlari[i + 1]) {
                        gorselLink = icerikArgumanlari[i + 1];
                        i++;
                        continue;
                    }

                    // Doğrudan URL (http:// veya https://) tespiti
                    if (!gorselLink && /^https?:\/\//i.test(token)) {
                        gorselLink = token;
                        continue;
                    }

                    yanitParcalari.push(token);
                }
            } else if (interaction.options.getString?.('yanit')) {
                yanitParcalari.push(interaction.options.getString('yanit'));
            }

            const yanitMetni = yanitParcalari.join(' ').trim();

            if (!ad) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Lütfen bir komut adı belirtin!\n**Kullanım:** \`.ozelkomut ekle <komut_adı> [yanıt] [dosya eki veya GIF linki]\``
                });
            }

            // Ne metin ne dosya ne de görsel linki varsa yönlendirme yap
            if (!yanitMetni && !attachment && !gorselLink) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Özel komut oluşturmak için en az bir **yanıt metni**, **GIF/görsel linki** veya **bilgisayarınızdan dosya** eklemelisiniz!\n\n` +
                             `${EMOJILER.pin || '📌'} **Örnek Kullanımlar:**\n` +
                             `• \`.ozelkomut ekle site Sitemize göz atın: https://yukiora.com\`\n` +
                             `• \`.ozelkomut ekle dans https://tenor.com/view/... \` *(Tenor GIF)*\n` +
                             `• \`.ozelkomut ekle afis\` *(Mesaja bilgisayardan afiş/video/gif yükleyerek)*\n` +
                             `• \`.ozelkomut ekle kural Lütfen kurallara uyun --embed\` *(Embed formatında)*`
                });
            }

            try {
                let medyaUrl = gorselLink;

                // Bilgisayardan yüklenen dosya varsa sunucuda kalıcı depola
                if (attachment) {
                    medyaUrl = await OzelKomutMotoru.dosyaIndirVeKaydet(guild.id, ad, attachment);
                }

                await OzelKomutMotoru.ozelKomutKaydet(guild.id, ad, tip, yanitMetni, null, interaction.user.id, medyaUrl, izinliIdler, cooldown, isSpoiler ? 1 : 0);

                let detayEk = '';
                if (attachment) {
                    detayEk += `\n📎 **Eklenen PC Dosyası:** \`${attachment.name}\` *(Kalıcı olarak sunucuya yüklendi)*`;
                } else if (gorselLink) {
                    detayEk += `\n🖼️ **Eklenen GIF/Medya:** <${gorselLink}>`;
                }
                if (isSpoiler) {
                    detayEk += `\n🙈 **Spoiler:** \`Aktif (||spoiler||)\``;
                }
                if (cooldown > 0) {
                    detayEk += `\n${EMOJILER.yukleniyor || '⏳'} **Bekleme Süresi:** \`${cooldown} saniye\``;
                }
                if (izinliIdler) {
                    detayEk += `\n${EMOJILER.kilit || '🔒'} **Özel İzinli ID'ler:** \`${izinliIdler}\``;
                }

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} \`.${ad.toLowerCase()}\` özel komutu başarıyla oluşturuldu!\n` +
                             `• **Biçim:** \`${tip === 'embed' ? 'Embed Kartı' : 'Metin'}\`${detayEk}\n` +
                             `Artık sunucuda \`.${ad.toLowerCase()}\` yazıldığında bu yanıt otomatik gönderilecek.`
                });
            } catch (err) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Hata: ${err.message}`
                });
            }
        }

        if (sub === 'sil') {
            const ad = interaction.options.getString?.('ad') || interaction.args?.[1];
            if (!ad) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Kullanım: \`.ozelkomut sil <komut_adı>\``
                });
            }

            const silindi = await OzelKomutMotoru.ozelKomutSil(guild.id, ad);
            if (silindi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} \`.${ad.toLowerCase()}\` özel komutu (ve varsa bağlı dosyaları) başarıyla kaldırıldı.`
                });
            } else {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} \`.${ad.toLowerCase()}\` adında bir özel komut bulunamadı.`
                });
            }
        }

        // Liste
        const komutlar = await OzelKomutMotoru.ozelKomutlariGetir(guild.id);
        if (komutlar.length === 0) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.bilgi} Bu sunucuda henüz tanımlanmış bir özel komut bulunmuyor.\n` +
                         `Yeni komut eklemek için: \`.ozelkomut ekle <ad> [yanıt] [dosya veya GIF linki]\``
            });
        }

        const lines = komutlar.map(k => {
            const dosyaRozet = k.medya_url ? (k.medya_url.startsWith('dosya:') ? ' 📎' : ' 🖼️') : '';
            const cdRozet = k.cooldown > 0 ? ` ${EMOJILER.yukleniyor || '⏳'}${k.cooldown}s` : '';
            const izinRozet = k.izinli_idler ? ' 🔒Özel' : '';
            const spoilerRozet = k.spoiler ? ' 🙈Spoiler' : '';
            return `• \`.${k.komut_adi}\` (${k.yanit_tipi}${dosyaRozet}${spoilerRozet}${cdRozet}${izinRozet}) — Kullanım: **${k.kullanim_sayisi}** kez`;
        });

        const embed = new EmbedBuilder()
            .setColor('#8b5cf6')
            .setTitle(`${EMOJILER.cark} ${guild.name} • Özel Komutlar (${komutlar.length})`)
            .setDescription(lines.join('\n'))
            .addFields({
                name: '💡 İpuçları',
                value: '• PC\'den dosya eklemek için komutu yazarken mesaja dosya/fotoğraf/GIF iliştirin.\n' +
                       '• Tenor, Giphy veya görsel linklerini doğrudan metne ekleyebilirsiniz.\n' +
                       '• Embed olarak göndermek için komut sonuna `--embed` ekleyebilirsiniz.'
            })
            .setFooter({ text: 'Yukiora Tech • 📎: PC Dosyası | 🖼️: GIF/Görsel Linki' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
