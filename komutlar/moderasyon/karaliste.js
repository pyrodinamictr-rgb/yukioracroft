const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('karaliste')
        .setDescription('Bu sunucuya kayıtlı yasaklı kelimelerin tam listesini gösterir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addBooleanOption(option =>
            option.setName('gizli')
                .setDescription('Liste sadece size mi (gizli) görünsün? (Varsayılan: Evet)')
                .setRequired(false)),

    async execute(interaction) {
        // Güvenlik: Varsayılan olarak sadece moderatöre (gizli) görünsün
        const gizli = interaction.options.getBoolean('gizli') ?? true;

        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        const liste = ayarlar.yasakliKelimeler || [];

        if (liste.length === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.uyari} Bu sunucunun kara listesi şu an tamamen boş.`, flags: gizli ? 64 : 0 });
        }

        const formatliListe = liste.map(k => `\`${k}\``).join(', ');

        // Discord mesaj sınırını (2000 karakter) aşmamak için kontrol
        if (formatliListe.length > 1950) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.kurallar} **Yasaklı Kelimeler Listesi:**\nListe çok uzun olduğu için hepsini tek mesajda gösteremiyorum ama toplam **${liste.length}** kelime engelleniyor.`,
                flags: gizli ? 64 : 0
            });
        }

        await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.kurallar} **Yasaklı Kelimeler Listesi (${liste.length} adet):**\n${formatliListe}`,
            flags: gizli ? 64 : 0
        });
    },
};
