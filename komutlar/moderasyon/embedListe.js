const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { limitKontrol } = require('../../sistemler/embedLimitSistemi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('embed-listem')
        .setDescription('Kişisel olarak kaydettiğiniz tüm embed taslaklarını listeler.')
        .setDMPermission(false),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        // Kontrol motorunu çalıştır (Silinecek varsa tam burada silinir)
        const kontrol = await limitKontrol(interaction, 'listele');

        // Güncel listeyi (varsa silinmiş haliyle) çek
        const [sonuclar] = await db.pool.query(
            'SELECT embed_isim FROM kullanici_embedler WHERE user_id = ? AND guild_id = ?',
            [userId, guildId]
        );

        if (sonuclar.length === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.uyari} Henüz hiç embed taslağı oluşturmamışsın.`, flags: 64 });
        }

        const liste = sonuclar.map((taslak, index) => `**${index + 1}.** \`${taslak.embed_isim}\``).join('\n');

        let aciklama = `Aşağıdaki isimleri \`.embed-gonder\` komutunda kullanabilirsin:\n\n${liste}`;

        // Eğer sistem bir uyarı veya silme işlemi yaptıysa bunu metnin en üstüne kırmızı şekilde ekle
        if (kontrol.uyariMesaji) {
            aciklama = kontrol.uyariMesaji + '\n\n' + aciklama;
        }

        const listeEmbed = new EmbedBuilder()
            .setColor(kontrol.uyariMesaji ? '#e67e22' : '#2b2d31') // Uyarı varsa renk turuncu olur
            .setTitle(`${EMOJILER.kutu} Kayıtlı Embed Taslakların`)
            .setDescription(aciklama)
            .setFooter({ text: 'Yukiora Tech' });

        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { embeds: [listeEmbed], flags: 64 });
    }
};
