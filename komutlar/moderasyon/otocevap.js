'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const OtomasyonMotoru = require('../../sistemler/otomasyonMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('otocevap')
        .setDescription('Sunucuya özel otomatik yanıtları ve mesaj tetikleyicilerini yönetir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Yeni bir otomatik yanıt tetikleyicisi ekler.')
                .addStringOption(opt =>
                    opt.setName('tetikleyici')
                        .setDescription('Yanıt verilecek kelime veya cümle')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('yanit')
                        .setDescription('Botun vereceği otomatik cevap')
                        .setRequired(true)
                )
                .addBooleanOption(opt =>
                    opt.setName('tam_eslesme')
                        .setDescription('Mesajın birebir aynı olması gereksin mi?')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Mevcut bir otomatik yanıt tetikleyicisini siler.')
                .addStringOption(opt =>
                    opt.setName('tetikleyici')
                        .setDescription('Silinecek tetikleyici kelime')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Sunucuda kayıtlı tüm otomatik yanıtları listeler.')
        )
        .addSubcommand(sub =>
            sub.setName('panel')
                .setDescription('Etkileşimli otomasyon ve oto-cevap masasını açar.')
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const member = interaction.member;
        const subCommand = interaction.options?.getSubcommand?.(false) || interaction.args?.[0]?.toLowerCase() || 'liste';
        const user = interaction.user || interaction.author;

        if (!member.permissions.has(PermissionFlagsBits.ManageGuild) && guild.ownerId !== user.id) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komutu kullanabilmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
            });
        }

        // 1. OTO-CEVAP EKLE
        if (subCommand === 'ekle') {
            let tetikleyici = interaction.options?.getString?.('tetikleyici');
            let yanit = interaction.options?.getString?.('yanit');
            let tamEslesme = interaction.options?.getBoolean?.('tam_eslesme') || false;

            // Prefix argüman çözümleme (.otocevap ekle <tetikleyici> | <yanit>)
            if (!tetikleyici && interaction.args && interaction.args.length > 2) {
                const kalan = interaction.args.slice(1).join(' ');
                if (kalan.includes('|')) {
                    const parcalar = kalan.split('|');
                    tetikleyici = parcalar[0].trim();
                    yanit = parcalar.slice(1).join('|').trim();
                } else {
                    tetikleyici = interaction.args[1];
                    yanit = interaction.args.slice(2).join(' ');
                }
            }

            if (!tetikleyici || !yanit) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen geçerli bir tetikleyici ve yanıt belirtin!\nKullanım: \`.otocevap ekle <tetikleyici> | <yanıt>\` veya \`.otocevap ekle <kelime> <cevap>\``
                });
            }

            await OtomasyonMotoru.otoCevapEkle(guild.id, tetikleyici, yanit, user.id, tamEslesme);

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.onay} Otomatik Yanıt Kaydedildi`)
                .setDescription(`Belirtilen tetikleyici kelime algılandığında bot otomatik yanıt verecektir.`)
                .setColor(0x57F287)
                .addFields(
                    { name: `${EMOJILER.log_mesaj} Tetikleyici`, value: `\`${tetikleyici}\``, inline: true },
                    { name: `${EMOJILER.ayar_cark} Eşleşme Türü`, value: tamEslesme ? 'Tam Eşleşme (Birebir)' : 'Kısmi (İçeriyorsa)', inline: true },
                    { name: `${EMOJILER.paket_kutu} Botun Yanıtı`, value: `${yanit}`, inline: false }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 2. OTO-CEVAP SİL
        if (subCommand === 'sil') {
            const tetikleyici = interaction.options?.getString?.('tetikleyici')
                || (interaction.args && interaction.args.length > 1 ? interaction.args.slice(1).join(' ') : null);

            if (!tetikleyici) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen silinecek tetikleyiciyi belirtin: \`.otocevap sil <tetikleyici>\``
                });
            }

            const basarili = await OtomasyonMotoru.otoCevapSil(guild.id, tetikleyici);
            if (!basarili) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} \`${tetikleyici}\` adında kayıtlı bir otomatik yanıt bulunamadı!`
                });
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} \`${tetikleyici}\` tetikleyicisi sistemden başarıyla silindi.`
            });
        }

        // 3. OTO-CEVAP LİSTELE & PANEL (Varsayılan)
        const { otomasyonPaneliOlustur } = require('../../sistemler/paneller/otomasyonPaneli.js');
        const panel = await otomasyonPaneliOlustur(guild);
        return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
    }
};
