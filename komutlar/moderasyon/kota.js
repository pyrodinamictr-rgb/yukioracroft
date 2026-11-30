'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const {
    yetkiliMi,
    kullaniciKotaDurumu,
    kotaKartiEmbediOlustur
} = require('../../sistemler/yetkiliKotaMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kota')
        .setDescription('Haftalık yetkili mesaj, ses ve bilet kota ilerlemenizi görüntüler.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('yetkili')
                .setDescription('Kota durumunu incelemek istediğiniz yetkili (Yöneticiler için).')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);
        const istemciUyesi = interaction.member;

        const yoneticiYetkisi = istemciUyesi.permissions.has(PermissionFlagsBits.ManageGuild) ||
                                istemciUyesi.permissions.has(PermissionFlagsBits.Administrator) ||
                                guild.ownerId === istemciUyesi.id ||
                                ['1210571711255412787', '967070249876848650'].includes(istemciUyesi.id);

        const rawArgs = interaction.options?.args || [];
        const altEylem = (rawArgs[0] || '').toLowerCase();

        // KOTA AYARLAMA: .kota ayarla <mesaj> <sesSaat> <ticket>
        if (altEylem === 'ayarla' || altEylem === 'ayar') {
            if (!yoneticiYetkisi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret || '❌'} Kota ayarlarını düzenlemek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
                });
            }

            const mesajHedef = Math.max(1, Number(rawArgs[1]) || 250);
            const sesHedefSaat = Math.max(1, Number(rawArgs[2]) || 8);
            const ticketHedef = Math.max(0, Number(rawArgs[3]) || 2);

            await db.ayarlariGuncelle(guild.id, guncel => {
                guncel.yetkili_kota = guncel.yetkili_kota || {};
                guncel.yetkili_kota.mesajHedef = mesajHedef;
                guncel.yetkili_kota.sesHedefSaniye = sesHedefSaat * 3600;
                guncel.yetkili_kota.ticketHedef = ticketHedef;
            });

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay || '✅'} **Haftalık Yetkili Kotası Başarıyla Güncellendi!**\n> ${EMOJILER.mesaj || '💬'} **Haftalık Mesaj Hedefi:** \`${mesajHedef}\` mesaj\n> ${EMOJILER.ses || '🎙️'} **Haftalık Ses Hedefi:** \`${sesHedefSaat}\` saat\n> ${EMOJILER.bilet || '🎫'} **Haftalık Ticket Hedefi:** \`${ticketHedef}\` bilet`
            });
        }

        // Hedef kullanıcıyı belirle (Slash veya Prefix)
        let hedefUye = interaction.options?.getMember?.('yetkili');
        if (!hedefUye && rawArgs[0]) {
            const temizId = rawArgs[0].replace(/[<@!>]/g, '');
            if (/^\d{17,20}$/.test(temizId)) {
                hedefUye = await guild.members.fetch(temizId).catch(() => null);
            }
            if (!hedefUye) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret || '❌'} Belirtilen yetkili kullanıcı bulunamadı.`
                });
            }
        }
        hedefUye = hedefUye || istemciUyesi || (await guild.members.fetch(interaction.user?.id).catch(() => null));
        if (!hedefUye) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret || '❌'} Kullanıcı bilgisi çözümlenemedi.`
            });
        }

        if (hedefUye.id !== istemciUyesi.id && !yoneticiYetkisi) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret || '❌'} Başka bir yetkilinin kota durumunu incelemek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
            });
        }

        // Hedef kullanıcının yetkili kadrosunda olup olmadığını kontrol et
        if (!yetkiliMi(hedefUye, ayarlar)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari || '⚠️'} <@${hedefUye.id}> kullanıcısı sunucunun yetkili kadrosunda kayıtlı görünmüyor.`
            });
        }

        const durum = await kullaniciKotaDurumu(guild.id, hedefUye.id, ayarlar);
        const embed = await kotaKartiEmbediOlustur(hedefUye, durum);

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
