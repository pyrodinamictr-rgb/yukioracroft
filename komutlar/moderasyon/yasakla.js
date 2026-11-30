const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yasakla')
        .setDescription('Oto-moderatör kara listesine yeni bir kelime ekler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(option =>
            option.setName('kelime')
                .setDescription('Yasaklanacak kelimeyi yazın.')
                .setRequired(true)),

    async execute(interaction) {
        const kelime = interaction.options.getString('kelime')?.toLowerCase()?.trim();
        if (!kelime) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen yasaklanacak kelimeyi belirtin! Örnek: \`.yasakla küfür\``,
                flags: 64
            });
        }

        const ayarlar = await db.veriyiGetir(interaction.guild.id);

        // Eğer bu sunucu için daha önce kara liste dizisi oluşturulmamışsa, boş bir dizi açıyoruz
        if (!ayarlar.yasakliKelimeler) ayarlar.yasakliKelimeler = [];

        // Kelime bu sunucunun listesinde zaten var mı kontrol et
        if (!ayarlar.yasakliKelimeler.includes(kelime)) {
            ayarlar.yasakliKelimeler.push(kelime);

            await db.veriyiKaydet(interaction.guild.id, ayarlar);

            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.onay} "${kelime}" bu sunucunun kara listesine eklendi. Artık bu kelime engellenecektir.`, flags: 64 });
        } else {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.uyari} Bu kelime zaten bu sunucunun kara listesinde bulunuyor.`, flags: 64 });
        }
    },
};
