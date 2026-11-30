'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const SabitMotoru = require('../../sistemler/sabitlenenMesajMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sabitmesaj')
        .setDescription('Kanala otomatik en altta yenilenen sabit bilgilendirme mesajı ekler veya kaldırır.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('islem')
                .setDescription('İşlem türü')
                .setRequired(true)
                .addChoices(
                    { name: 'Sabit Mesajı Ayarla', value: 'ayarla' },
                    { name: 'Sabit Mesajı Kaldır', value: 'kaldir' },
                    { name: 'Listele', value: 'liste' }
                )
        )
        .addStringOption(opt =>
            opt.setName('icerik')
                .setDescription('Sabitlenecek duyuru / kural metni')
                .setRequired(false)
        )
        .addChannelOption(opt =>
            opt.setName('kanal')
                .setDescription('Hedef kanal (Varsayılan: Mevcut kanal)')
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = interaction.user.id === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        const islem = interaction.options.getString?.('islem') || interaction.args?.[0] || 'ayarla';
        const hedefKanal = interaction.options.getChannel?.('kanal') || interaction.channel;

        if (islem === 'kaldir' || islem === 'sil') {
            await SabitMotoru.sabitMesajKaldir(guild.id, hedefKanal.id);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} <#${hedefKanal.id}> kanalındaki sabit mesaj başarıyla kaldırıldı.`
            });
        }

        if (islem === 'liste') {
            const liste = await SabitMotoru.sabitMesajlariGetir(guild.id);
            if (liste.length === 0) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.bilgi} Bu sunucuda aktif sabitlenmiş mesaj bulunmuyor.`
                });
            }

            const rows = liste.map(s => `• <#${s.kanal_id}>: \`${s.icerik.slice(0, 50)}${s.icerik.length > 50 ? '...' : ''}\``);
            const embed = new EmbedBuilder()
                .setColor('#38bdf8')
                .setTitle(`${EMOJILER.pin} ${guild.name} • Sabit Mesajlar (${liste.length})`)
                .setDescription(rows.join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // Ayarla
        const icerik = interaction.options.getString?.('icerik') || (interaction.args?.[0] === 'ayarla' ? interaction.args.slice(1).join(' ') : interaction.args?.join(' '));

        if (!icerik) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Lütfen sabitlenecek mesaj içeriğini girin!\nÖrnek: \`.sabit Kurallara uyunuz, flood yapmak yasaktır!\``
            });
        }

        await SabitMotoru.sabitMesajAyarla(guild.id, hedefKanal.id, icerik);

        // İlk mesajı hemen gönder
        const embed = new EmbedBuilder()
            .setColor('#38bdf8')
            .setTitle(`${EMOJILER.pin} Sabit Bilgilendirme`)
            .setDescription(icerik)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const msg = await hedefKanal.send({ embeds: [embed] }).catch(() => null);
        if (msg) {
            const kayit = SabitMotoru.sabitOnbellek.get(hedefKanal.id);
            if (kayit) kayit.sonMesajId = msg.id;
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} <#${hedefKanal.id}> kanalına sabit mesaj başarıyla tanımlandı! Üyeler mesaj yazdıkça bu mesaj otomatik olarak en altta yenilenecek.`
        });
    }
};
