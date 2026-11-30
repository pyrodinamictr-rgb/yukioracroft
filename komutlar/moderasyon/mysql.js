const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { yoneticiMi } = require('../../sistemler/yonetimYetkisi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sistemi-kur')
        .setDescription('Veritabanı tablolarını güvenli şekilde kurar/onarır.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        if (!yoneticiMi(interaction)) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu işlem yalnızca sunucu sahibi veya **Yönetici** yetkisine sahip üyeler tarafından yapılabilir.`, flags: 64 });
        }

        await yanitSozlesmesi.ackDogrula(interaction);

        try {
            await db.hazir();
            return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.onay} Veritabanı şeması kontrol edildi ve eksik tablolar/kolonlar güvenli şekilde hazırlandı. Mevcut veriler korunur.`);
        } catch (error) {
            console.error(error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Kurulum/onarım hatası: ${error.message}`);
        }
    }
};
