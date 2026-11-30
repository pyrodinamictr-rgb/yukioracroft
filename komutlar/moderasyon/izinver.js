const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('izinver')
        .setDescription('Oto-moderatör kara listesinden bir kelimeyi siler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(option =>
            option.setName('kelime')
                .setDescription('İzin verilecek kelimeyi yazın.')
                .setRequired(true)),

    async execute(interaction) {
        const kelime = interaction.options.getString('kelime')?.toLowerCase()?.trim();
        if (!kelime) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen listeden çıkarılacak kelimeyi belirtin! Örnek: \`.izinver kelime\``,
                flags: 64
            });
        }

        const ayarlar = await db.veriyiGetir(interaction.guild.id);

        // Eğer bu sunucu için daha önce kara liste oluşturulmamışsa, boş bir dizi açıyoruz
        if (!ayarlar.yasakliKelimeler) ayarlar.yasakliKelimeler = [];

        // Kelime bu sunucunun listesinde var mı diye kontrol et
        if (ayarlar.yasakliKelimeler.includes(kelime)) {
            // Kelimeyi listeden çıkart
            ayarlar.yasakliKelimeler = ayarlar.yasakliKelimeler.filter(k => k !== kelime);

            await db.veriyiKaydet(interaction.guild.id, ayarlar);

            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.onay} "${kelime}" bu sunucunun kara listesinden çıkartıldı. Artık engellenmeyecek.`, flags: 64 });
        } else {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.uyari} Bu kelime zaten kara listede değil.`, flags: 64 });
        }
    },
};
