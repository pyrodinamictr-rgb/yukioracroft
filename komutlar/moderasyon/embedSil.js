const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('embed-sil')
        .setDescription('Kaydettiğiniz bir embed taslağını sistemden tamamen siler.')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('isim')
                .setDescription('Silmek istediğiniz taslağın tam ismi (Örn: duyuru1)')
                .setRequired(true)
        ),

    async execute(interaction) {
        const rawIsim = interaction.options.getString('isim');
        if (!rawIsim) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen silinecek taslağın adını belirtin! Örnek: \`.embed-sil duyuru1\``,
                flags: 64
            });
        }
        const isim = rawIsim.toLowerCase().replace(/\s+/g, '_');
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        try {
            const [sonuc] = await db.pool.query('SELECT id FROM kullanici_embedler WHERE user_id = ? AND guild_id = ? AND embed_isim = ?', [userId, guildId, isim]);

            if (sonuc.length === 0) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} **${isim}** adında bir taslağın bulunamadı.`, flags: 64 });
            }

            await db.pool.query('DELETE FROM kullanici_embedler WHERE user_id = ? AND guild_id = ? AND embed_isim = ?', [userId, guildId, isim]);
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.cop} **${isim}** isimli embed taslağın başarıyla silindi ve yeni taslaklar için yer açıldı!`, flags: 64 });
        } catch (error) {
            console.error(error);
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Taslak silinirken veritabanında bir hata oluştu.`, flags: 64 });
        }
    }
};
