const { profilIlerlemesi } = require('../sistemler/seviyeIlerlemesi');
const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { navigasyonMenusuOlustur } = require('../sistemler/navigasyon.js');
const { EMOJILER } = require('../sistemler/emojiler.js');
const sansMotoru = require('../sistemler/sansMotoru.js');
// Kullanıcı panelindeki merkezi güvenlik modülünü içeri aktarıyoruz
const { guvenlikZamanlayicisiBaslat } = require('../sistemler/kullaniciPaneli.js');

module.exports = {
    aliases: ['profile', 'p', 'hesap'],
    category: 'profil',
    usage: 'profil [@üye]',
    data: new SlashCommandBuilder()
        .setName('profil')
        .setDescription('Kişisel hesap özetinizi, bakiyenizi ve detaylarınızı gösterir (Ana Merkez).')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kisi')
            .setDescription('Başkasının profiline bakmak için seçin.')
            .setRequired(false)),

    async execute(interaction) {
       const hedef = interaction.options.getUser('kisi') || interaction.user;

        if (hedef.bot) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Botların profili olmaz!`, flags: 64 });
        }
        await yanitSozlesmesi.ackDogrula(interaction);

        const [
            [seviyeVerisi],
            [ekonomiVerisi],
            [evlilikDb],
            [profilDb],
            [envanterVerisi],
            kullaniciSansi
        ] = await Promise.all([
            db.pool.query('SELECT xp, level, chat_xp, chat_level, ses_xp, ses_level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?', [interaction.guild.id, hedef.id]),
            db.pool.query('SELECT bakiye, envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [interaction.guild.id, hedef.id]),
            db.pool.query('SELECT partner_id, yuzuk FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [interaction.guild.id, hedef.id]),
            db.pool.query('SELECT biyografi, dogum_gunu FROM kullanici_profil WHERE guild_id = ? AND user_id = ?', [interaction.guild.id, hedef.id]),
            db.pool.query('SELECT SUM(miktar) as toplam FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?', [interaction.guild.id, hedef.id]),
            sansMotoru.kullaniciSansiGetir(interaction.guild.id, hedef.id)
        ]);

        const xp = seviyeVerisi[0]?.xp ?? 0;
        const level = seviyeVerisi[0]?.level ?? 1;
        const chatLevel = seviyeVerisi[0]?.chat_level ?? 1;
        const sesLevel = seviyeVerisi[0]?.ses_level ?? 1;
        const bakiye = ekonomiVerisi[0]?.bakiye ?? 0;
        const envanterLimiti = ekonomiVerisi[0]?.envanter_limiti ?? 15;
        const esyaSayisi = envanterVerisi[0]?.toplam ?? 0;

        const bio = profilDb[0]?.biyografi ? `> ${EMOJILER.dev} *"${profilDb[0].biyografi}"*\n\n` : '';
        const yuzukEmoji = EMOJILER.yuzuk;
        const pastaEmoji = EMOJILER.pasta;
        const evlilikMetni = evlilikDb.length > 0 ? `${yuzukEmoji} <@${evlilikDb[0].partner_id}> ile evli` : `${EMOJILER.kirik_kalp} Bekar`;
        const dogumGunuMetni = profilDb[0]?.dogum_gunu ? `${pastaEmoji} ${profilDb[0].dogum_gunu}` : 'Belirtilmedi';

        const fields = [
            { name: `${EMOJILER.cuzdan} Varlık & Kasa`, value: `**Bakiye:** ${EMOJILER.usdt} \`${Number(bakiye).toLocaleString('tr-TR')}\` USDT\n**Varlık:** ${EMOJILER.elmas} Kripto & Eşya`, inline: true },
            { name: `${EMOJILER.mavi_ates} Seviye & Prestij`, value: `${profilIlerlemesi(xp, level)}\n> ${EMOJILER.chat || EMOJILER.duyuru} **Chat:** \`Lv. ${chatLevel}\` • ${EMOJILER.ses || EMOJILER.ses_kulaklik} **Ses:** \`Lv. ${sesLevel}\`\n${EMOJILER.ok_mor} *(Detaylar için \`.rank\`)*`, inline: true },
            { name: `${yuzukEmoji} İlişki & Bilgi`, value: `**Durum:** ${evlilikMetni}\n**Doğum Günü:** \`${dogumGunuMetni}\``, inline: true },
            { name: `${EMOJILER.kalkan} Çanta Kapasitesi`, value: `**Doluluk:** \`${esyaSayisi} / ${envanterLimiti}\` Depo Alanı`, inline: false }
        ];

        if (kullaniciSansi?.aktif) {
            const durumIkonu = kullaniciSansi.tur === 'sinirsiz' ? EMOJILER.sonsuzluk : EMOJILER.sure;
            const durumMetni = kullaniciSansi.tur === 'sinirsiz' ? 'Sınırsız / Kalıcı' : `${Math.ceil(kullaniciSansi.kalanMs / 60000)} dk kaldı`;
            fields.push({
                name: `${EMOJILER.sans} Aktif Şans Takviyesi (Buff)`,
                value: `\`${kullaniciSansi.carpan}x Şans\` (${durumIkonu} \`${durumMetni}\`)\n> *Maden, balık ve soygun oyunlarında geçerlidir.*`,
                inline: false
            });
        }

        const profilEmbed = new EmbedBuilder()
            .setColor('#6c5ce7')
            .setAuthor({ name: `${hedef.displayName || hedef.username} • Profil Özeti`, iconURL: hedef.displayAvatarURL({ dynamic: true }) })
            .setThumbnail(hedef.displayAvatarURL({ dynamic: true, size: 512 }))
            .setDescription(`### ${EMOJILER.owner_holographic} **${hedef.displayName || hedef.username}**\n${bio}`)
            .addFields(fields)
            .setFooter({ text: 'Yukiora Tech', iconURL: interaction.client.user?.displayAvatarURL ? interaction.client.user.displayAvatarURL() : undefined })
            .setTimestamp();

        await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [profilEmbed], components: [] });
    }
};
