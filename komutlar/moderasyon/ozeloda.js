'use strict';

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const { panelEmbediOlustur, panelButonlariOlustur } = require('../../sistemler/paneller/ozelOdaPaneli.js');
const { otomatikOzelOdaKur } = require('../../sistemler/kurulumMotoru.js');
const ozelOdaHafiza = require('../../sistemler/ozelOdaHafizaMotoru.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ozeloda')
        .setDescription('Özel ses odası (JTC) sistemini kurar veya mevcut odanızı yönetir.')
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('eylem')
                .setDescription('Yapmak istediğiniz işlem')
                .setRequired(false)
                .addChoices(
                    { name: 'Oda Kontrol Paneli', value: 'panel' },
                    { name: 'Odaya Giriş İzni İste (Kapı Zili)', value: 'zil' },
                    { name: 'Oda Hafıza Bilgisi', value: 'hafiza' },
                    { name: 'Oda Hafızasını Sıfırla', value: 'sifirla' },
                    { name: 'Sistemi Kur (Yönetici)', value: 'kur' }
                )
        ),

    async execute(interaction) {
        const slashEylem = interaction.options?.getString?.('eylem');
        const args = interaction.args || [];
        const altEylem = (slashEylem || args[0] || '').toLowerCase();

        // 1. Doğrudan kurulum talebi (.ozeloda kur)
        if (altEylem === 'kur' || altEylem === 'kurulum') {
            if (!interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
                return await interaction.reply({
                    content: `${EMOJILER.ret} Oda sistemini kurmak için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`,
                    flags: 64
                });
            }
            const sonuc = await otomatikOzelOdaKur(interaction.guild);
            return await interaction.reply(sonuc);
        }

        // 2. Hafıza Bilgisini Görüntüleme (.ozeloda hafiza)
        if (altEylem === 'hafiza' || altEylem === 'hafızabilgi' || altEylem === 'bilgi') {
            const hafiza = await ozelOdaHafiza.hafizadanGetir(interaction.guild.id, interaction.user.id);
            if (!hafiza) {
                return await interaction.reply({
                    content: `${EMOJILER.ret || 'ℹ️'} Kayıtlı bir özel oda hafızanız bulunmuyor. Bir odaya girip ayarları değiştirdiğinizde otomatik olarak kaydedilecektir.`,
                    flags: 64
                });
            }

            const izinliSayisi = hafiza.izinli_uyeler?.length || 0;
            const izinliMetin = izinliSayisi > 0
                ? hafiza.izinli_uyeler.slice(0, 10).map(id => `<@${id}>`).join(', ') + (izinliSayisi > 10 ? ` ve +${izinliSayisi - 10} kişi` : '')
                : 'Özel izinli üye yok';

            const engelliSayisi = hafiza.engelli_uyeler?.length || 0;

            const hafizaEmbed = new EmbedBuilder()
                .setColor('#00F0FF')
                .setTitle(`${EMOJILER.hafiza_disk3d || '💾'} Özel Oda Hafıza & İzin Bilgilerin`)
                .setDescription(
                    `Yeni bir özel ses odası açtığında aşağıdaki ayarlar otomatik olarak uygulanır:\n\n` +
                    `> ${EMOJILER.log_etiket || '🏷️'} **Kayıtlı Oda Adı:** \`${hafiza.oda_adi || 'Varsayılan İsim'}\`\n` +
                    `> ${EMOJILER.uyeler3d || '👥'} **Kişi Sınırı:** \`${hafiza.kisi_limiti === 0 ? 'Sınırsız' : hafiza.kisi_limiti + ' Kişi'}\`\n` +
                    `> ${EMOJILER.kilit_kapali3d || '🔒'} **Kapı Durumu:** \`${hafiza.kilitli ? 'Kilitli (İzinsiz Girilmez)' : 'Açık'}\`\n` +
                    `> ${EMOJILER.hayalet3d || '👻'} **Görünürlük:** \`${hafiza.gizli ? 'Hayalet Modu (Gizli)' : 'Görünür'}\`\n` +
                    `> ${EMOJILER.kilit_acik3d || '🔑'} **Giriş İzni Verilenler (${izinliSayisi}):** ${izinliMetin}\n` +
                    `> ${EMOJILER.ret || '🚫'} **Engellenen Kullanıcılar:** \`${engelliSayisi} kişi\`\n\n` +
                    `*Hafızayı sıfırlamak istersen \`/ozeloda eylem:Oda Hafızasını Sıfırla\` veya panelden \`Hafızayı Temizle\` butonunu kullanabilirsin.*`
                )
                .setFooter({ text: 'Yukiora Tech • Memory Data Sistemi' })
                .setTimestamp();

            return await interaction.reply({ embeds: [hafizaEmbed], flags: 64 });
        }

        // 3. Hafızayı Sıfırlama (.ozeloda sifirla)
        if (altEylem === 'sifirla' || altEylem === 'hafiza-sil' || altEylem === 'hafizatemizle') {
            await ozelOdaHafiza.hafizayiSifirla(interaction.guild.id, interaction.user.id);
            return await interaction.reply({
                content: `${EMOJILER.onay || '✅'} **Özel oda hafızan başarıyla sıfırlandı!**\n> Bir sonraki oda açılışında kayıtlı eski izinlerin uygulanmayacak, varsayılan sunucu ayarlarıyla sıfırdan oda oluşturulacaktır.`,
                flags: 64
            });
        }

        // 4. Kapı Zili / Giriş İzni İste (.ozeloda zil)
        if (altEylem === 'zil' || altEylem === 'kapizili' || altEylem === 'izin-iste') {
            const db = require('../../sistemler/veritabani.js');
            const [rows] = await db.pool.query('SELECT channel_id, sahip_id FROM gecici_ses_kanallari WHERE guild_id = ?', [interaction.guild.id]).catch(() => [[]]);

            const aktifKanallar = [];
            for (const r of rows) {
                const ch = interaction.guild.channels.cache.get(r.channel_id);
                if (ch) {
                    aktifKanallar.push({ channel: ch, sahipId: r.sahip_id });
                }
            }

            if (aktifKanallar.length === 0) {
                return await interaction.reply({
                    content: `${EMOJILER.ret || '❌'} Şu anda sunucuda açık bir özel ses odası bulunmuyor.`,
                    flags: 64
                });
            }

            const { StringSelectMenuBuilder } = require('discord.js');
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId(`ozeloda_secim_zilcal_${interaction.user.id}`)
                .setPlaceholder('Kapısını çalmak istediğin odayı seç...')
                .setMinValues(1)
                .setMaxValues(1);

            for (const item of aktifKanallar.slice(0, 25)) {
                const sahipMember = interaction.guild.members.cache.get(item.sahipId);
                selectMenu.addOptions({
                    label: item.channel.name.slice(0, 50),
                    description: `Oda Sahibi: ${sahipMember?.displayName || 'Üye'}`,
                    value: item.channel.id
                });
            }

            return await interaction.reply({
                content: `${EMOJILER.kapi_zili3d || '🔔'} **Kapı Zili:** Hangi kilitli odaya giriş izni talep etmek istiyorsun? Aşağıdan seç:`,
                components: [new ActionRowBuilder().addComponents(selectMenu)],
                flags: 64
            });
        }

        const member = interaction.member;
        const voiceChannel = member.voice?.channel;

        // 2. Ses kanalındaysa doğrudan oda kontrol panelini aç
        if (voiceChannel) {
            const embed = panelEmbediOlustur(voiceChannel, member);
            const butonlar = panelButonlariOlustur(voiceChannel);
            return await interaction.reply({
                embeds: [embed],
                components: butonlar
            });
        }

        // 3. Seste değilse rehber ve anında kurulum menüsünü göster
        const rehberEmbed = new EmbedBuilder()
            .setColor('#6366F1')
            .setTitle(`${EMOJILER.ses_kulaklik3d || EMOJILER.ses_kulaklik} Özel Ses Odaları (JTC) Yönetim & Kurulum`)
            .setDescription(
                `Sunucunuzda üyelerin tıklar tıklamaz kendi adlarına özel geçici ses odası açabilmelerini sağlayan **JTC (Join-to-Create)** sistemidir.\n\n` +
                `• ${EMOJILER.nokta_siyah} **Nasıl Çalışır?** Üye \`[+] | Oda Oluştur\` kanalına bağlandığında bot anında \`[Ses] | [İsim]'in Odası\` oluşturup üyeyi oraya taşır.\n` +
                `• ${EMOJILER.kalkan} **Kişisel Yönetim:** Oda sahibi oda kilitleme, kişi limiti koyma, odaya alma/atma veya oda adını değiştirme işlemlerini bu panelden yönetir.\n` +
                `• ${EMOJILER.cop} **Otomatik Temizlik:** Odanın içi boşaldığında sistem kanalı sunucudan anında siler.\n\n` +
                `*(Sunucunuzda henüz \`[+] | Oda Oluştur\` kanalı yoksa aşağıdaki butona tıklayarak anında kurabilirsiniz.)*`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const butonlar = [];
        const row = new ActionRowBuilder();

        if (interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
            row.addComponents(
                new ButtonBuilder()
                    .setCustomId('ozeloda_kurulum_yap')
                    .setLabel('Oda Sistemini Kur')
                    .setEmoji(btnEmoji(EMOJILER.ses_kulaklik))
                    .setStyle(ButtonStyle.Primary)
            );
        }

        row.addComponents(
            new ButtonBuilder()
                .setCustomId('ozeloda_yenile')
                .setLabel('Yenile')
                .setEmoji(btnEmoji(EMOJILER.parilti))
                .setStyle(ButtonStyle.Secondary)
        );
        butonlar.push(row);

        return await interaction.reply({
            embeds: [rehberEmbed],
            components: butonlar
        });
    }
};