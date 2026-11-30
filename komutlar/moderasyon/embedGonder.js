const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, ChannelType } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { limitKontrol } = require('../../sistemler/embedLimitSistemi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('embed-gonder')
        .setDescription('Kaydettiğiniz bir embed taslağını seçtiğiniz kanala gönderir.')
        .setDMPermission(false)
        .addStringOption(option => option.setName('isim').setDescription('Taslağın tam ismi').setRequired(true))
        .addChannelOption(option => option.setName('kanal').setDescription('Gönderilecek kanal').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true)),

    async execute(interaction) {
        const rawIsim = interaction.options.getString('isim');
        if (!rawIsim) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen gönderilecek taslağın adını belirtin! Örnek: \`.embed-gonder duyuru1 #kanal\``,
                flags: 64
            });
        }
        const isim = rawIsim.toLowerCase().replace(/\s+/g, '_');
        const kanal = interaction.options.getChannel('kanal') || interaction.channel;
        if (!kanal) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir metin kanalı belirtin!`,
                flags: 64
            });
        }
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        // Kontrol motorunu çalıştır
        const kontrol = await limitKontrol(interaction, 'gonder');

        const [sonuc] = await db.pool.query('SELECT embed_veri FROM kullanici_embedler WHERE user_id = ? AND guild_id = ? AND embed_isim = ?', [userId, guildId, isim]);

        if (sonuc.length === 0) {
            let hataIcerik = `${EMOJILER.ret} **${isim}** adında bir taslağın bulunamadı.`;
            if (kontrol.uyariMesaji) hataIcerik = kontrol.uyariMesaji + '\n\n' + hataIcerik;
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: hataIcerik, flags: 64 });
        }

        try {
            const veri = typeof sonuc[0].embed_veri === 'string'
                ? JSON.parse(sonuc[0].embed_veri)
                : sonuc[0].embed_veri;
            if (!veri || typeof veri !== 'object' || Array.isArray(veri)) {
                throw new TypeError('Embed taslağı geçerli bir JSON nesnesi değil.');
            }
            const gonderilecekEmbed = new EmbedBuilder().setColor(veri.renk).setDescription(veri.aciklama).setFooter({ text: 'Yukiora Tech' });

            if (veri.baslik) gonderilecekEmbed.setTitle(veri.baslik);
            if (veri.gorsel && veri.gorsel.startsWith('http')) gonderilecekEmbed.setImage(veri.gorsel);

            await kanal.send({ embeds: [gonderilecekEmbed] });

            let basariIcerik = `${EMOJILER.onay} Embed başarıyla ${kanal} kanalına gönderildi!`;
            if (kontrol.uyariMesaji) basariIcerik = kontrol.uyariMesaji + '\n\n' + basariIcerik; // Uyarı varsa başa ekler

            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: basariIcerik, flags: 64 });
        } catch (error) {
            console.error(error);
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Embed kanala gönderilirken bir hata oluştu.`, flags: 64 });
        }
    }
};
