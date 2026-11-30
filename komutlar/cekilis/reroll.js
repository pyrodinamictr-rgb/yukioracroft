'use strict';

const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const MESAJ_ID_DESENI = /^\d{16,22}$/;

function altKomutuOlustur(altKomut) {
    return altKomut
        .setName('reroll')
        .setDescription('Bitmiş bir çekiliş için yeni bir kazanan seçer.')
        .addStringOption(secenek => secenek
            .setName('mesaj_id')
            .setDescription('Bitmiş çekiliş mesajının Discord ID’si.')
            .setRequired(true)
            .setMinLength(16)
            .setMaxLength(22));
}

async function calistir(interaction, cekilisMotoru) {
    const mesajId = interaction.options.getString('mesaj_id', true)?.trim();
    if (!mesajId || !MESAJ_ID_DESENI.test(mesajId)) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Geçerli bir Discord çekiliş mesajı ID’si girin. (Örn: \`.reroll 123456789012345678\`)`
        });
    }

    try {
        const sonuc = await cekilisMotoru.mesajIdIleReroll(
            interaction.client,
            mesajId,
            interaction.guildId || interaction.guild?.id
        );
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} **${sonuc.cekilis.baslik}** için yeni kazanan seçildi: ${sonuc.kazananlar.map(id => `<@${id}>`).join(', ')}`,
            allowedMentions: { parse: [] }
        });
    } catch (err) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} ${err.message || 'Çekiliş yeniden çekilemedi.'}`
        });
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reroll')
        .setDescription('Bitmiş bir çekiliş için yeni bir kazanan seçer.')
        .setDMPermission(false)
        .addStringOption(secenek => secenek
            .setName('mesaj_id')
            .setDescription('Bitmiş çekiliş mesajının Discord ID’si.')
            .setRequired(true)),
    altKomutuOlustur,
    calistir,
    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const cekilisMotoru = require('../../sistemler/cekilisMotoru.js');
        return calistir(interaction, cekilisMotoru);
    }
};
