'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('guvenlik')
        .setDescription('Sunucunun güvenlik denetim skorunu (0-100%) hesaplar ve savunma raporunu sunar.')
        .setDMPermission(false),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const guild = interaction.guild;
        const ayarlar = await db.veriyiGetir(guild.id);

        const isDev = interaction.user.id === '1210571711255412787';
        if (!isDev && !modulYetkisiVar(interaction, ayarlar, 'moderasyon')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('moderasyon') });
        }

        try {
            // Yedek kontrolü
            let yedekSayisi = 0;
            try {
                const [rows] = await db.pool.execute(
                    'SELECT COUNT(*) as sayi FROM sunucu_yedekleri WHERE guild_id = ?',
                    [guild.id]
                );
                yedekSayisi = rows[0]?.sayi || 0;
            } catch {}

            const factors = [
                {
                    name: 'Anti-Nuke Savunma Kalkanı',
                    weight: 25,
                    passed: Boolean(ayarlar.antiNuke?.aktif),
                    desc: 'Raid ve hızlı kanal/rol silme saldırılarını engeller.'
                },
                {
                    name: 'AutoMod & Derin Filtre',
                    weight: 20,
                    passed: Boolean(ayarlar.derin_filtre?.kufur || ayarlar.derin_filtre?.reklam),
                    desc: 'Küfür, leetspeak ve zararlı davet linklerini süzer.'
                },
                {
                    name: 'Honeypot Gizli Bot Tuzağı',
                    weight: 15,
                    passed: Boolean(ayarlar.dogrulamaKanalId && ayarlar.karantinaRolId),
                    desc: 'Otomatik kullanıcı botlarını yakalayıp karantinaya alır.'
                },
                {
                    name: 'Merkezi Denetim Logları',
                    weight: 15,
                    passed: Boolean(ayarlar.log_kanallari?.moderasyon?.guvenlik || ayarlar.log_kanallari?.uye?.giris_cikis),
                    desc: 'Sunucu olaylarını ve yetkili işlemlerini kayıt altına alır.'
                },
                {
                    name: 'Kayıt & Otorol Masası',
                    weight: 10,
                    passed: Boolean(ayarlar.kayitsiz_rol || ayarlar.kayit_yetkili_rol),
                    desc: 'Gelen üyeleri kontrollü karşılayıp yetkisiz girişi önler.'
                },
                {
                    name: 'Afet & Konfigürasyon Yedeği',
                    weight: 15,
                    passed: yedekSayisi > 0,
                    desc: 'Olası bir felaket veya nuke sonrası sunucuyu geri yükler.'
                }
            ];

            let totalScore = 0;
            factors.forEach(f => {
                if (f.passed) totalScore += f.weight;
            });

            const onayEmoji = EMOJILER.onay;
            const retEmoji = EMOJILER.ret;
            const kalkanEmoji = EMOJILER.kalkan;

            const scoreColor = totalScore >= 80 ? '#10b981' : totalScore >= 50 ? '#f59e0b' : '#ef4444';
            const gradeText = totalScore >= 90 ? 'Mükemmel (A+ Derece Zırh)' : totalScore >= 75 ? 'Güçlü Savunma (B Derece)' : totalScore >= 50 ? 'Orta Düzey (C Derece)' : 'Kritik Risk (D Derece)';

            const lines = factors.map(f => {
                const mark = f.passed ? `${onayEmoji} **Aktif**` : `${retEmoji} **Eksik**`;
                return `${mark} | **${f.name}** (+${f.weight}p)\n↳ *${f.desc}*`;
            }).join('\n\n');

            const embed = new EmbedBuilder()
                .setColor(scoreColor)
                .setTitle(`${kalkanEmoji} ${guild.name} • Güvenlik Denetim Raporu`)
                .setDescription(`Sunucunun siber saldırılara, nuke ataklarına ve bot baskınlarına karşı direnç puanı:\n\n### ${kalkanEmoji} Güvenlik Skoru: \`%${totalScore}\` • ${gradeText}\n\n${lines}`)
                .addFields(
                    { name: 'Bulut Yedek Sayısı', value: `\`${yedekSayisi}\` Yedek`, inline: true },
                    { name: 'Web Dashboard', value: `[Panelden İncele](http://localhost:3000)`, inline: true }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        } catch (error) {
            console.error('[HATA - komutlar/moderasyon/guvenlik.js]', error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Güvenlik skoru hesaplanırken bir hata oluştu: \`${error.message}\``
            });
        }
    }
};
