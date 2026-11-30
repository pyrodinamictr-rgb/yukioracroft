'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { yetkiliMi, olusturBasvuruPaneli } = require('../../sistemler/yetkiliBasvuruSistemi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yetkilibasvuru')
        .setDescription('Yetkili başvuru sistemini yönetir (Panel, Aç/Kapat, Log, Durum).')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub =>
            sub.setName('panel')
                .setDescription('Yetkili başvuru panelini bu kanala veya belirtilen kanala gönderir.')
                .addChannelOption(opt =>
                    opt.setName('kanal')
                        .setDescription('Panelin gönderileceği metin kanalı (boş bırakılırsa bu kanal).')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('ac')
                .setDescription('Yetkili alımlarını ve başvurularını aktifleştirir.')
        )
        .addSubcommand(sub =>
            sub.setName('kapat')
                .setDescription('Yetkili alımlarını ve başvurularını geçici olarak kapatır.')
        )
        .addSubcommand(sub =>
            sub.setName('log')
                .setDescription('Başvuruların düşeceği log kanalını ayarlar.')
                .addChannelOption(opt =>
                    opt.setName('kanal')
                        .setDescription('Yetkili başvuru log kanalı.')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('durum')
                .setDescription('Yetkili başvuru sistemi durumunu ve istatistiklerini görüntüler.')
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const ayarlar = await db.veriyiGetir(interaction.guildId);

        if (!yetkiliMi(interaction, ayarlar)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komutu kullanmak için yetkili veya yönetici yetkisine sahip olmalısınız.`
            });
        }

        // Subcommand belirle (Slash veya Prefix üzerinden)
        let altKomut = null;
        if (typeof interaction.options?.getSubcommand === 'function') {
            try {
                altKomut = interaction.options.getSubcommand(false);
            } catch {}
        }

        if (!altKomut) {
            const rawArgs = interaction.options?.args || [];
            const ilkArg = rawArgs[0]?.toLowerCase();
            if (['panel', 'ac', 'aç', 'kapat', 'log', 'durum', 'stat', 'stats'].includes(ilkArg)) {
                if (ilkArg === 'aç') altKomut = 'ac';
                else if (ilkArg === 'stat' || ilkArg === 'stats') altKomut = 'durum';
                else altKomut = ilkArg;
            }
        }

        // Subcommand: PANEL
        if (altKomut === 'panel') {
            let hedefKanal = interaction.options?.getChannel?.('kanal');
            if (!hedefKanal) {
                const kanalArg = interaction.options?.args?.[1];
                if (kanalArg) {
                    const temizId = kanalArg.replace(/[<#>]/g, '');
                    hedefKanal = interaction.guild.channels.cache.get(temizId);
                }
            }
            hedefKanal = hedefKanal || interaction.channel;

            if (!hedefKanal || !hedefKanal.isTextBased()) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Belirtilen kanal geçerli bir metin kanalı değil.`
                });
            }

            const panelVerisi = olusturBasvuruPaneli();
            await hedefKanal.send(panelVerisi);

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Yetkili başvuru paneli <#${hedefKanal.id}> kanalına başarıyla gönderildi!`
            });
        }

        // Subcommand: AC
        if (altKomut === 'ac') {
            await db.ayarlariGuncelle(interaction.guildId, guncel => {
                guncel.yetkili_basvuru = guncel.yetkili_basvuru || {};
                guncel.yetkili_basvuru.aktif = true;
            });

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} **Yetkili başvuruları açıldı!** Artık üyeler başvuru paneli üzerinden başvuru yapabilir.`
            });
        }

        // Subcommand: KAPAT
        if (altKomut === 'kapat') {
            await db.ayarlariGuncelle(interaction.guildId, guncel => {
                guncel.yetkili_basvuru = guncel.yetkili_basvuru || {};
                guncel.yetkili_basvuru.aktif = false;
            });

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} **Yetkili başvuruları kapatıldı.** Yeni başvurular geçici olarak durduruldu.`
            });
        }

        // Subcommand: LOG
        if (altKomut === 'log') {
            let logKanal = interaction.options?.getChannel?.('kanal');
            if (!logKanal) {
                const kanalArg = interaction.options?.args?.[1];
                if (kanalArg) {
                    const temizId = kanalArg.replace(/[<#>]/g, '');
                    logKanal = interaction.guild.channels.cache.get(temizId);
                }
            }

            if (!logKanal || !logKanal.isTextBased()) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Lütfen geçerli bir log metin kanalı belirtiniz. Örnek: \`.yetkilibasvuru log #yetkili-başvuru\``
                });
            }

            await db.ayarlariGuncelle(interaction.guildId, guncel => {
                guncel.yetkili_basvuru = guncel.yetkili_basvuru || {};
                guncel.yetkili_basvuru.logKanalId = logKanal.id;
            });

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Yetkili başvuru log kanalı <#${logKanal.id}> olarak ayarlandı!`
            });
        }

        // Subcommand: DURUM (veya parametresiz)
        let bekleyen = 0;
        let onaylanan = 0;
        let reddedilen = 0;
        let toplam = 0;

        try {
            const [rows] = await db.pool.execute(
                `SELECT durum, COUNT(*) as sayi 
                FROM yetkili_basvurulari 
                WHERE guild_id = ? 
                GROUP BY durum`,
                [interaction.guildId]
            );

            for (const r of rows || []) {
                const count = Number(r.sayi) || 0;
                toplam += count;
                if (r.durum === 'beklemede') bekleyen = count;
                else if (r.durum === 'onaylandi') onaylanan = count;
                else if (r.durum === 'reddedildi') reddedilen = count;
            }
        } catch (err) {
            console.error('[HATA - yetkilibasvuru durum DB]', err);
        }

        const aktifMi = ayarlar?.yetkili_basvuru?.aktif !== false;
        const logId = ayarlar?.yetkili_basvuru?.logKanalId;
        const logKanalMetni = logId ? `<#${logId}>` : '`Ayarlanmadı (Otomatik Bulunur)`';

        const embed = new EmbedBuilder()
            .setColor(aktifMi ? 0x2ECC71 : 0xED4245)
            .setTitle(`${EMOJILER.roles} Yetkili Başvuru Sistemi Durumu`)
            .setDescription(
                `${EMOJILER.sag_ok} **Sistem Durumu:** ${aktifMi ? `${EMOJILER.onay} **Açık (Başvuru Alınıyor)**` : `${EMOJILER.ret} **Kapalı**`}\n` +
                `${EMOJILER.sag_ok} **Log Kanalı:** ${logKanalMetni}\n\n` +
                `${EMOJILER.parilti} **Başvuru İstatistikleri:**\n` +
                `• ${EMOJILER.kum_saati} **İnceleme Bekleyen:** \`${bekleyen}\`\n` +
                `• ${EMOJILER.onay} **Onaylanan Başvuru:** \`${onaylanan}\`\n` +
                `• ${EMOJILER.ret} **Reddedilen Başvuru:** \`${reddedilen}\`\n` +
                `• ${EMOJILER.chat} **Toplam Başvuru:** \`${toplam}\`\n\n` +
                `${EMOJILER.roles} **Kullanılabilir Komutlar:**\n` +
                `• \`.yetkilibasvuru panel [#kanal]\` - Başvuru panelini gönderir.\n` +
                `• \`.yetkilibasvuru ac\` - Başvuruları alıma açar.\n` +
                `• \`.yetkilibasvuru kapat\` - Başvuruları geçici kapatır.\n` +
                `• \`.yetkilibasvuru log #kanal\` - İnceleme log kanalını ayarlar.\n` +
                `• \`.yetkilibasvuru durum\` - Bu bilgi ekranını açar.`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
