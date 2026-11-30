'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { kayitEt, isimGecmisiGetir, kayitTopListesi } = require('../../sistemler/kayitMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kayit')
        .setDescription('Kullanıcıyı sunucuya kaydeder veya isim/kayıt istatistiklerini gösterir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
        .addSubcommand(sub =>
            sub.setName('kullanici')
                .setDescription('Bir üyeyi erkek, kadın veya normal üye olarak kaydeder.')
                .addUserOption(opt => opt.setName('uye').setDescription('Kaydedilecek üye').setRequired(true))
                .addStringOption(opt => opt.setName('isim').setDescription('Kullanıcının ismi').setRequired(true))
                .addStringOption(opt => opt.setName('yas').setDescription('Kullanıcının yaşı').setRequired(false))
                .addStringOption(opt =>
                    opt.setName('cinsiyet')
                        .setDescription('Cinsiyet veya kayıt türü')
                        .setRequired(false)
                        .addChoices(
                            { name: 'Erkek', value: 'erkek' },
                            { name: 'Kadın', value: 'kadin' },
                            { name: 'Normal Üye', value: 'uye' }
                        )
                )
        )
        .addSubcommand(sub =>
            sub.setName('isimler')
                .setDescription('Kullanıcının geçmiş isim arşivini görüntüler.')
                .addUserOption(opt => opt.setName('uye').setDescription('İsim geçmişine bakılacak üye').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('siralama')
                .setDescription('Sunucunun en çok kayıt yapan yetkililer listesini gösterir.')
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const komutAdi = (interaction.komutAdi || interaction.commandName || '').toLowerCase();
        const subCommand = interaction.options?.getSubcommand?.(false) || '';

        // 1. İSİMLER LİSTESİ (.isimler @üye veya /kayit isimler)
        if (komutAdi.includes('isimler') || subCommand === 'isimler') {
            const hedefUser = interaction.options?.getUser?.('uye') || interaction.user;
            const gecmis = await isimGecmisiGetir(guild.id, hedefUser.id);

            if (!gecmis || gecmis.length === 0) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} <@${hedefUser.id}> kullanıcısının kayıtlı eski bir isim geçmişi bulunmuyor.`
                });
            }

            const satirlar = gecmis.map((g, idx) => {
                const zaman = Math.floor(new Date(g.tarih).getTime() / 1000);
                return `> \`${idx + 1}.\` **${g.eski_isim}** • Yetkili: <@${g.degistiren_id}> (<t:${zaman}:R>)`;
            }).join('\n');

            const isimEmbed = new EmbedBuilder()
                .setColor('#9b59b6')
                .setTitle(`${EMOJILER.pin} ${hedefUser.username} İsim Arşivi`)
                .setDescription(
                    `Kullanıcının sunucudaki geçmiş isim değişiklikleri:\n\n` +
                    satirlar
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [isimEmbed] });
        }

        // 2. KAYIT TOP LİSTESİ (.kayittop / .kayit-top veya /kayit siralama)
        if (komutAdi.includes('top') || subCommand === 'siralama') {
            const liste = await kayitTopListesi(guild.id);
            if (!liste || liste.length === 0) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Sunucuda henüz kayıt yapmış bir yetkili bulunmuyor.`
                });
            }

            const siraliMetin = liste.map((r, i) => {
                const rozet = i === 0 ? (EMOJILER.tac1 || '**#1**') : i === 1 ? (EMOJILER.tac2 || '**#2**') : i === 2 ? (EMOJILER.tac3 || '**#3**') : `**#${i + 1}**`;
                return `${rozet} <@${r.yetkili_id}> — **${r.toplam}** Kayıt (\`${r.erkek_sayisi} Erkek\`, \`${r.kadin_sayisi} Kadın\`)`;
            }).join('\n');

            const topEmbed = new EmbedBuilder()
                .setColor('#f1c40f')
                .setTitle(`${EMOJILER.kupa_altin || EMOJILER.saritac || ''} Kayıt Yetkilileri Liderlik Tablosu`)
                .setDescription(siraliMetin)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [topEmbed] });
        }

        // 3. DOĞRUDAN KAYIT İŞLEMİ (.e, .k, .kayit)
        let cinsiyet = interaction.options?.getString?.('cinsiyet') || 'uye';
        if (komutAdi === 'e' || komutAdi === 'erkek') cinsiyet = 'erkek';
        if (komutAdi === 'k' || komutAdi === 'kadin' || komutAdi === 'kadın') cinsiyet = 'kadin';

        const hedefUser = interaction.options?.getUser?.('uye');
        if (!hedefUser) {
            const { kayitPaneliOlustur } = require('../../sistemler/paneller/kayitPaneli.js');
            const panel = await kayitPaneliOlustur(guild);
            return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
        }

        const hedefMember = await guild.members.fetch(hedefUser.id).catch(() => null);
        if (!hedefMember) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Belirtilen kullanıcı bu sunucuda bulunamadı.`
            });
        }

        const isim = interaction.options?.getString?.('isim') || 'Üye';
        const yas = interaction.options?.getString?.('yas') || '';
        const yetkiliMember = await guild.members.fetch(interaction.user.id).catch(() => null);

        const sonuc = await kayitEt({
            member: hedefMember,
            yetkili: yetkiliMember,
            isim,
            yas,
            cinsiyet
        });

        if (!sonuc.basarili) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} ${sonuc.hata}`
            });
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            embeds: [sonuc.embed]
        });
    }
};
