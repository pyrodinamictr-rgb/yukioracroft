'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const db = require('../../sistemler/veritabani.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('itiraf')
        .setDescription('Sunucuda tamamen anonim bir itiraf paylaşırsınız.')
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('mesaj')
                .setDescription('Paylaşmak istediğiniz gizli itirafınız')
                .setRequired(true)
        ),

    async execute(interaction) {
        // Orijinal mesajı kimlik gizliliği için sil (prefix komut ise)
        if (interaction.message && typeof interaction.message.delete === 'function') {
            await interaction.message.delete().catch(() => null);
        }

        const args = interaction.options?.args || [];
        let itirafMetni = interaction.options?.getString?.('mesaj');

        if (!itirafMetni && args.length > 0) {
            itirafMetni = args.join(' ');
        }

        if (!itirafMetni || itirafMetni.trim().length === 0) {
            const uyariMetni = `${EMOJILER.ret} Lütfen bir itiraf metni yazın!\n> **Örnek:** \`.itiraf Gece 3'te gizlice dolaptan tatlı aşıran o kişiyim.\`\n> *Veya itiraf kanalındaki butonlu **Anonim İtiraf Masası**'nı kullanabilirsiniz.*`;
            const uyari = await (interaction.reply
                ? interaction.reply({
                    content: uyariMetni,
                    flags: 64
                })
                : interaction.channel.send({
                    content: uyariMetni
                }));

            // 6 saniye sonra uyarı mesajını temizle
            setTimeout(() => {
                if (uyari && typeof uyari.delete === 'function') {
                    uyari.delete().catch(() => null);
                }
            }, 6000).unref();
            return;
        }

        // Yazar bilgisi (Sadece yetkili web paneli loglarında kimin yazdığını denetlemek için, kanalda anonim kalır)
        const user = interaction.user || interaction.author;
        if (user && interaction.guild) {
            const engelli = typeof db?.itirafEngelliMi === 'function'
                ? await db.itirafEngelliMi(interaction.guild.id, user.id).catch(() => null)
                : null;
            if (engelli) {
                const msg = `${EMOJILER.ret} **İtiraf Masası Erişiminiz Engellendi!**\n> **Sebep:** ${engelli.sebep || 'Kurallara aykırı itiraf gönderimi'}\n> *Bu sunucuda itiraf gönderme hakkınız yönetim tarafından bloke edilmiştir.*`;
                const uyari = await (interaction.reply ? interaction.reply({ content: msg, flags: 64 }) : interaction.channel.send({ content: msg }));
                setTimeout(() => { if (uyari?.delete) uyari.delete().catch(() => null); }, 8000).unref();
                return;
            }
        }

        // İtiraf kanalını bul (varsa ayarlı itiraf_kanal_id veya #itiraf kanalı, yoksa bulunulan kanal)
        const { hedefItirafKanaliniBul, kanalaAnonimItirafGonder, itirafMetniKuralKontrolu } = require('../../sistemler/paneller/itirafPaneli.js');
        const kuralSonucu = itirafMetniKuralKontrolu(itirafMetni);
        if (!kuralSonucu.uygun) {
            const msg = `${EMOJILER.ret} **İtirafınız Kurallara Aykırı Olduğu İçin Reddedildi!**\n> **Sebep:** ${kuralSonucu.sebep}\n> *Lütfen kurallara uygun şekilde tekrar deneyin.*`;
            const uyari = await (interaction.reply ? interaction.reply({ content: msg, flags: 64 }) : interaction.channel.send({ content: msg }));
            setTimeout(() => { if (uyari?.delete) uyari.delete().catch(() => null); }, 8000).unref();
            return;
        }

        const itirafKanali = await hedefItirafKanaliniBul(interaction);
        const author = user ? {
            id: user.id,
            username: user.username,
            discriminator: user.discriminator || '0',
            tag: user.tag || user.username,
            globalName: user.globalName || user.displayName || user.username,
            avatar: user.displayAvatarURL ? user.displayAvatarURL({ extension: 'png', size: 128 }) : null,
            source: interaction.isChatInputCommand?.() ? 'Discord Slash Komutu' : 'Discord Prefix Komut (.itiraf)'
        } : null;

        const gonderilen = await kanalaAnonimItirafGonder(itirafKanali, {
            guildId: interaction.guild?.id,
            metin: itirafMetni,
            kime: 'Genel / Herkes',
            kategori: 'Komut İtirafı',
            author
        }).catch(err => {
            console.warn('[UYARI - itiraf gönderilemedi]', err.message);
            return null;
        });

        if (!gonderilen) {
            return (interaction.reply ? interaction.reply({
                content: `${EMOJILER.ret} İtiraf kanalına mesaj iletilemedi. Botun bu kanalda mesaj ve embed gönderme izinlerini kontrol edin!`,
                flags: 64
            }) : interaction.channel.send({
                content: `${EMOJILER.ret} İtiraf kanalına mesaj iletilemedi. Botun bu kanalda mesaj ve embed gönderme izinlerini kontrol edin!`
            }));
        }

        // Eğer komut itiraf kanalından farklı bir kanalda yazıldıysa kullanıcıyı bilgilendirip mesajı temizle
        if (itirafKanali.id !== interaction.channel.id) {
            const onay = await interaction.channel.send({
                content: `${EMOJILER.onay} İtirafınız tamamen anonim olarak <#${itirafKanali.id}> kanalına gönderildi!`
            }).catch(() => null);

            if (onay && typeof onay.delete === 'function') {
                setTimeout(() => onay.delete().catch(() => null), 4000).unref();
            }
        } else if (interaction.reply && !interaction.replied) {
            await interaction.reply({
                content: `${EMOJILER.onay} İtirafınız tamamen anonim olarak bu kanala yayınlandı!`,
                flags: 64
            }).catch(() => null);
        }
    }
};
