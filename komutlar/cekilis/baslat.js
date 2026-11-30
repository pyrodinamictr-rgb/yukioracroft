const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { ChannelType, SlashCommandBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const cekilisMotoru = require('../../sistemler/cekilisMotoru.js');
const rerollKomutu = require('./reroll.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

function sureCozumle(str) {
    if (!str || typeof str !== 'string') return null;
    const match = str.toLowerCase().match(/^(\d+)(s|sn|saniye|m|dk|dakika|h|sa|saat|d|g|gun|gün)$/);
    if (!match) return null;
    const sayi = parseInt(match[1], 10);
    const birim = match[2];
    if (['s', 'sn', 'saniye'].includes(birim)) return sayi * 1000;
    if (['m', 'dk', 'dakika'].includes(birim)) return sayi * 60 * 1000;
    if (['h', 'sa', 'saat'].includes(birim)) return sayi * 60 * 60 * 1000;
    if (['d', 'g', 'gun', 'gün'].includes(birim)) return sayi * 24 * 60 * 60 * 1000;
    return null;
}

async function hataGoster(interaction, error) {
    const mesaj = String(error.code || '').startsWith('CEKILIS_')
        ? `${EMOJILER.ret} ${error.message}`
        : `${EMOJILER.ret} Çekiliş işlemi tamamlanamadı.`;
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: mesaj });
    return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: mesaj, flags: 64 });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('cekilis')
        .setDescription('Profesyonel çekilişleri başlatır ve yönetir.')
        .setDMPermission(false)
        .addSubcommand(alt => alt
            .setName('baslat')
            .setDescription('Etkileşimli çekiliş tasarım merkezini açar.'))
        .addSubcommand(alt => alt
            .setName('iptal')
            .setDescription('Aktif bir çekilişi iptal eder.')
            .addIntegerOption(secenek => secenek
                .setName('id')
                .setDescription('Başlatma yanıtındaki yönetim ID’si.')
                .setRequired(true)
                .setMinValue(1)))
        .addSubcommand(alt => alt
            .setName('bitir')
            .setDescription('Aktif bir çekilişi hemen sonuçlandırır.')
            .addIntegerOption(secenek => secenek
                .setName('id')
                .setDescription('Başlatma yanıtındaki yönetim ID’si.')
                .setRequired(true)
                .setMinValue(1)))
        .addSubcommand(rerollKomutu.altKomutuOlustur)
        .addSubcommand(alt => alt
            .setName('kanal')
            .setDescription('Merkezi çekiliş kanalını ayarlar; boş bırakırsanız sıfırlar.')
            .addChannelOption(secenek => secenek
                .setName('hedef')
                .setDescription('Çekilişlerin gönderileceği kanal.')
                .setRequired(false)
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const ayarlar = await db.veriyiGetir(interaction.guildId);
        if (!modulYetkisiVar(interaction, ayarlar, 'cekilis')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('cekilis') });
        }

        const rawArgs = interaction.options?.args || [];
        const ilkArg = rawArgs[0]?.toLowerCase();
        const sureMs = sureCozumle(ilkArg);
        if (sureMs && sureMs >= 10000) {
            const kazananSayisi = Math.min(20, Math.max(1, parseInt(rawArgs[1], 10) || 1));
            const odulBaslik = rawArgs.slice(isNaN(parseInt(rawArgs[1], 10)) ? 1 : 2).join(' ') || 'Büyük Ödül';
            try {
                return await cekilisMotoru.cekilisOlustur(interaction, {
                    sureMs,
                    kazananSayisi,
                    baslik: odulBaslik,
                    odulTuru: 'ozel',
                    odulMiktariVeyaId: odulBaslik,
                    odulIcerigi: odulBaslik
                });
            } catch (err) {
                return hataGoster(interaction, err);
            }
        }

        const altKomut = interaction.options.getSubcommand() || 'baslat';
        try {
            if (altKomut === 'kanal') {
                const kanal = interaction.options.getChannel('hedef');
                await db.ayarlariGuncelle(interaction.guildId, guncel => {
                    guncel.cekilis_kanali = kanal?.id || null;
                });
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: kanal
                        ? `${EMOJILER.onay} Merkezi çekiliş kanalı ${kanal} olarak ayarlandı.`
                        : `${EMOJILER.onay} Merkezi çekiliş kanalı temizlendi. Yeni çekilişler komutun kullanıldığı kanala gönderilecek.`
                });
            }

            if (altKomut === 'baslat' || altKomut === 'yeni' || altKomut === 'kur' || altKomut === 'olustur') {
                return cekilisMotoru.cekilisKurulumunuAc(interaction);
            }

            if (altKomut === 'reroll') {
                return rerollKomutu.calistir(interaction, cekilisMotoru);
            }

            const id = String(interaction.options.getInteger('id', true));
            if (altKomut === 'iptal') {
                const cekilis = await cekilisMotoru.cekilisiIptalEt(interaction.client, id, interaction.guildId);
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} **${cekilis.baslik}** iptal edildi.` });
            }

            const sonuc = await cekilisMotoru.cekilisiSonuclandir(interaction.client, id, {
                zorla: altKomut === 'bitir',
                guildId: interaction.guildId
            });
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: sonuc.kazananlar.length
                    ? `${EMOJILER.onay} **${sonuc.cekilis.baslik}** sonuçlandırıldı. Kazananlar: ${sonuc.kazananlar.map(k => `<@${k}>`).join(', ')}`
                    : `${EMOJILER.onay} **${sonuc.cekilis.baslik}** sonuçlandırıldı; katılımcı bulunamadı.`,
                allowedMentions: { parse: [] }
            });
        } catch (error) {
            console.error(`[HATA - komutlar/cekilis/baslat.js:${altKomut}]`, error);
            if (!String(error.code || '').startsWith('CEKILIS_')) {
                await interaction.client.hataRaporla(error, {
                    guildId: interaction.guildId,
                    userId: interaction.user.id,
                    komutEvent: `komut:cekilis:${altKomut}`
                }).catch(raporHatasi => console.error('[HATA - çekiliş komutu hata raporu]', raporHatasi));
            }
            return hataGoster(interaction, error);
        }
    }
};
