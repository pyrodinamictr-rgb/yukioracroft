'use strict';

const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const sicilMotoru = require('../../sistemler/sicilMotoru.js');
const { cezalarKanalinaLogDusun, UYARI_SILME_LOG_KANAL_ID } = require('../../sistemler/cezaLogYardimcisi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('affet')
        .setDescription('Kullanıcının sicilinden belirli bir ceza kaydını veya tüm geçmişini temizler.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option => option
            .setName('kisi')
                .setDescription('Sicili temizlenecek kişi.')
                .setRequired(false))
        .addIntegerOption(option => option
            .setName('numara')
                .setDescription('Silinecek ceza ID numarası (boş bırakılırsa tümü affedilir).')
                .setMinValue(1)
                .setRequired(false)),

    async execute(interaction) {
        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        const yetkiliRol = ayarlar.affetYetkiliRol || ayarlar.yetkiliRolId;
        const yetkisiVar = interaction.memberPermissions?.has?.(PermissionFlagsBits.ModerateMembers)
            || interaction.member?.permissions?.has?.(PermissionFlagsBits.ModerateMembers)
            || interaction.member?.permissions?.has?.(PermissionFlagsBits.Administrator)
            || false;
        const roluVar = yetkiliRol && interaction.member?.roles?.cache?.has?.(yetkiliRol);

        if (!yetkisiVar && !roluVar) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Bu komut için moderasyon yetkisi veya Affetme Yetkilisi rolü gerekiyor.`,
                flags: 64
            });
        }

        let hedefKullanici = null;
        let cezaId = null;

        if (typeof interaction.options?.getUser === 'function') {
            hedefKullanici = interaction.options.getUser('kisi');
            cezaId = interaction.options.getInteger('numara');
        }

        const rawArgs = interaction.args || interaction.options?.args || [];
        if (!hedefKullanici && rawArgs[0]) {
            const arg0 = rawArgs[0].trim();
            // Eğer doğrudan sayı girildiyse: .affet 12
            if (/^\d{1,10}$/.test(arg0) && !/^\d{16,22}$/.test(arg0)) {
                cezaId = parseInt(arg0, 10);
            } else {
                const temizId = arg0.replace(/[<@!>]/g, '');
                hedefKullanici = interaction.guild?.members?.cache?.get(temizId)?.user
                    || interaction.client.users.cache.get(temizId)
                    || await interaction.client.users.fetch(temizId).catch(() => null);

                if (rawArgs[1] && /^\d+$/.test(rawArgs[1].trim())) {
                    cezaId = parseInt(rawArgs[1].trim(), 10);
                }
            }
        }

        if (!hedefKullanici && !cezaId) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen bir kullanıcıyı etiketleyin veya silmek istediğiniz ceza ID numarasını belirtin!\nÖrnekler:\n• \`.affet @kullanıcı\` *(Tüm cezalarını affeder)*\n• \`.affet @kullanıcı 12\` *(12 numaralı cezayı siler)*\n• \`.affet 12\` *(Doğrudan ceza ID ile siler)*`,
                flags: 64
            });
        }

        if (hedefKullanici && (hedefKullanici.id === interaction.guild.ownerId || hedefKullanici.bot)) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Sunucu sahibi veya botların sicili bu komutla değiştirilemez.`,
                flags: 64
            });
        }

        // 1. Durum: Belirli bir Ceza ID'si siliniyor
        if (cezaId) {
            const sonuc = await sicilMotoru.cezaAffet({
                guildId: interaction.guild.id,
                punishmentId: cezaId
            });

            if (sonuc.silinen === 0) {
                return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} **#${cezaId}** ID numaralı bir ceza kaydı bulunamadı.`,
                    flags: 64
                });
            }

            const kalanKayitlar = sonuc.userId ? await sicilMotoru.sicilKayitlariniGetir(interaction.guild.id, sonuc.userId) : [];
            const userText = sonuc.userId ? `<@${sonuc.userId}> kullanıcısının ` : '';

            // Uyarı Silme Log Kanalına (1536269375550521354) resmi kayıt gönder
            await cezalarKanalinaLogDusun({
                guild: interaction.guild,
                hedefId: sonuc.userId || 'Bilinmiyor',
                yetkiliId: interaction.user?.id || interaction.author?.id,
                yetkiliTag: interaction.user?.tag || interaction.author?.tag,
                islemTuru: 'uyari_sil',
                sebep: `#${cezaId} numaralı ceza kaydı affedildi/silindi. Kalan ceza: ${kalanKayitlar.length}`
            });

            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.onay} ${userText}**#${cezaId}** numaralı ceza kaydı sicilden başarıyla silindi (affedildi). Kalan kayıt: **${kalanKayitlar.length}**. Bildirim <#${UYARI_SILME_LOG_KANAL_ID}> kanalına iletildi.`,
                flags: 0
            });
        }

        // 2. Durum: Kullanıcının tüm cezaları affediliyor
        const mevcutlar = await sicilMotoru.sicilKayitlariniGetir(interaction.guild.id, hedefKullanici.id);
        if (mevcutlar.length === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.onay} **${hedefKullanici.username}** kullanıcısının sicili zaten tertemiz!`,
                flags: 64
            });
        }

        await sicilMotoru.cezaAffet({
            guildId: interaction.guild.id,
            userId: hedefKullanici.id,
            hepsiniSil: true
        });

        // Uyarı Silme Log Kanalına (1536269375550521354) resmi kayıt gönder
        await cezalarKanalinaLogDusun({
            guild: interaction.guild,
            hedefId: hedefKullanici.id,
            hedefTag: hedefKullanici.tag || hedefKullanici.username,
            yetkiliId: interaction.user?.id || interaction.author?.id,
            yetkiliTag: interaction.user?.tag || interaction.author?.tag,
            islemTuru: 'uyari_sil',
            sebep: `Kullanıcının tüm ceza geçmişi (${mevcutlar.length} kayıt) affedildi/temizlendi.`
        });

        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.onay} **${hedefKullanici.username}** kişisinin tüm ceza geçmişi (**${mevcutlar.length} kayıt**) başarıyla temizlendi ve affedildi! Bildirim <#${UYARI_SILME_LOG_KANAL_ID}> kanalına iletildi.`,
            flags: 0
        });
    }
};
