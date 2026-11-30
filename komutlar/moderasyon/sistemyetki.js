'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const yetkiMotoru = require('../../sistemler/yetkiMotoru.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { yoneticiMi } = require('../../sistemler/yonetimYetkisi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sistemyetki')
        .setDescription('Kullanıcılara belirli bot sistemlerinde granüler erişim yetkisi tanımlar/kaldırır.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setDMPermission(false),

    async execute(interaction) {
        const member = interaction.member;
        const onayEmoji = EMOJILER.yes_yes || EMOJILER.checkmark || '✅';
        const retEmoji = EMOJILER.Cross_Animated || EMOJILER.ret || '❌';
        const infoEmoji = EMOJILER.developer || EMOJILER.mavi_kalp || '🛡️';

        // Yetki Kontrolü: Yalnızca Yönetici veya Geliştirici
        if (!yoneticiMi(interaction) && !member?.permissions?.has?.(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: `${retEmoji} Bu komutu yalnızca sunucu yöneticileri veya bot geliştiricisi kullanabilir.`,
                ephemeral: true
            });
        }

        let rawArgs = (interaction.args || []).slice();
        const cmdName = (interaction.commandName || '').toLowerCase().replace(/[^a-z]/g, '');

        // Alias yönlendirmesi
        if (cmdName === 'yetkiver') {
            rawArgs.unshift('ekle');
        } else if (cmdName === 'yetkial') {
            rawArgs.unshift('sil');
        } else if (cmdName === 'yetkiler') {
            rawArgs.unshift('liste');
        }

        const altIslem = (rawArgs[0] || '').toLowerCase();
        const args = rawArgs;

        // 1. Yardım / Bilgi Ekranı
        if (!altIslem || altIslem === 'yardim' || altIslem === 'help') {
            const sistemListesi = yetkiMotoru.SISTEMLER_TANIMLARI.map(s =>
                `• \`${s.key}\` — **${s.name}** (${s.desc})`
            ).join('\n');

            const komutOrnekleri = (yetkiMotoru.KOMUTLAR_TANIMLARI || []).slice(0, 12).map(c =>
                `\`${c.name}\``
            ).join(', ');

            const embed = new EmbedBuilder()
                .setColor(0x00F0FF)
                .setTitle(`${EMOJILER.kalkan || '🛡️'} Yukiora Granüler Sistem & Komut Yetki Yönetimi`)
                .setDescription(
                    `Kullanıcılara bot ve web panel üzerindeki sistem ve komut yetkilerini tanımlayabilir veya kaldırabilirsiniz.\n\n` +
                    `${EMOJILER.pin || '📌'} **Komut Kullanımı:**\n` +
                    `• \`.yetkiver <@kullanıcı/ID> <sistem|komut|all> [açıklama]\` — Erişim tanımlar\n` +
                    `• \`.yetkial <@kullanıcı/ID> [sistem|komut]\` — Yetkiyi geri alır\n` +
                    `• \`.yetkiler [@kullanıcı]\` — Atanmış yetkileri listeler\n\n` +
                    `🧩 **Tanımlanabilir Sistem Modülleri:**\n${sistemListesi}\n\n` +
                    `${EMOJILER.simsek || '⚡'} **Tanımlanabilir Özel Bot Komutları:**\n${komutOrnekleri} (+ daha fazlası Web Dashboard'da)`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        // 2. Yetkileri Listele
        if (altIslem === 'liste' || altIslem === 'list') {
            const hedefId = args[1]?.replace(/[<@!>]/g, '').trim();

            if (hedefId) {
                const yetkiler = yetkiMotoru.kullaniciYetkileriniGetir(hedefId);
                if (yetkiler.length === 0) {
                    return interaction.reply({
                        content: `${infoEmoji} <@${hedefId}> kullanıcısına tanımlanmış özel bir sistem yetkisi bulunmuyor.`,
                        ephemeral: true
                    });
                }

                const sistemMetinleri = yetkiler.map(k => {
                    const s = yetkiMotoru.SISTEMLER_TANIMLARI.find(x => x.key === k);
                    return `• \`${k}\` — ${s ? s.name : k}`;
                }).join('\n');

                const embed = new EmbedBuilder()
                    .setColor(0xA855F7)
                    .setTitle(`${EMOJILER.kalkan || '🛡️'} Kullanıcı Sistem Yetkileri`)
                    .setDescription(`**Kullanıcı:** <@${hedefId}>\n\n**Aktif Yetkili Olduğu Sistemler:**\n${sistemMetinleri}`)
                    .setFooter({ text: 'Yukiora Tech' });

                return interaction.reply({ embeds: [embed] });
            }

            const tumListe = await yetkiMotoru.tumYetkileriGetir();
            if (tumListe.length === 0) {
                return interaction.reply({
                    content: `${infoEmoji} Henüz sisteme tanımlanmış granüler kullanıcı yetkisi bulunmuyor.`,
                    ephemeral: true
                });
            }

            const listeMetni = tumListe.slice(0, 15).map(u => {
                const sAdlari = u.sistemler.map(s => `\`${s.name}\``).join(', ');
                return `${EMOJILER.rozet_uyeler || '👤'} <@${u.userId}> (${u.userId})\n↳ **Erişim:** ${sAdlari}`;
            }).join('\n\n');

            const embed = new EmbedBuilder()
                .setColor(0x00F0FF)
                .setTitle(`${EMOJILER.kalkan || '🛡️'} Tüm Sistem Yetkilendirmeleri`)
                .setDescription(listeMetni)
                .setFooter({ text: 'Yukiora Tech' });

            return interaction.reply({ embeds: [embed] });
        }

        // 3. Yetki Ekle: .yetkiver <user> <sistem> [açıklama]
        if (altIslem === 'ekle' || altIslem === 'ver') {
            const rawUser = args[1];
            const rawSistem = (args[2] || '').toLowerCase();
            const aciklama = args.slice(3).join(' ') || 'Discord komutu ile tanımlandı';

            const userId = rawUser?.replace(/[<@!>]/g, '').trim();
            if (!userId || !/^\d{17,20}$/.test(userId)) {
                return interaction.reply({
                    content: `${retEmoji} Lütfen geçerli bir kullanıcı etiketleyin veya ID girin.`,
                    ephemeral: true
                });
            }

            if (!rawSistem) {
                return interaction.reply({
                    content: `${retEmoji} Lütfen verilecek sistemi belirtin (Örn: \`booster_renk\`, \`karaliste\`, \`all\`). Tüm liste için: \`.yetki yardım\``,
                    ephemeral: true
                });
            }

            let sistemler = [];
            if (rawSistem === 'all' || rawSistem === '*') {
                sistemler = yetkiMotoru.SISTEMLER_TANIMLARI.map(s => s.key);
            } else {
                const cleanKey = rawSistem.startsWith('.') ? rawSistem.slice(1) : rawSistem;
                const komutKey = cleanKey.startsWith('komut:') ? cleanKey : 'komut:' + cleanKey;

                const sistemBul = yetkiMotoru.SISTEMLER_TANIMLARI.find(s => s.key === cleanKey);
                const komutBul = (yetkiMotoru.KOMUTLAR_TANIMLARI || []).find(c => 
                    c.key === komutKey || 
                    c.key === cleanKey || 
                    c.name === '.' + cleanKey ||
                    c.name === cleanKey
                );

                if (sistemBul) {
                    sistemler = [sistemBul.key];
                } else if (komutBul) {
                    sistemler = [komutBul.key];
                } else {
                    return interaction.reply({
                        content: `${retEmoji} Geçersiz sistem veya komut anahtarı (\`${rawSistem}\`). Geçerli sistemleri ve komutları görmek için \`.yetki yardım\` yazınız.`,
                        ephemeral: true
                    });
                }
            }

            try {
                await yetkiMotoru.yetkiEkle(userId, sistemler, interaction.user.id, aciklama);

                const sistemAdlari = sistemler.map(k => {
                    const s = yetkiMotoru.SISTEMLER_TANIMLARI.find(x => x.key === k) ||
                              (yetkiMotoru.KOMUTLAR_TANIMLARI || []).find(x => x.key === k);
                    return `\`${s ? s.name : k}\``;
                }).join(', ');

                return interaction.reply({
                    content: `${onayEmoji} <@${userId}> kullanıcısına ${sistemAdlari} erişim yetkisi başarıyla tanımlandı! Artık bot ve web panel üzerinden bu yetkiyi kullanabilir.`
                });
            } catch (err) {
                return interaction.reply({
                    content: `${retEmoji} Yetki eklenirken bir veritabanı hatası oluştu: ${err.message}`,
                    ephemeral: true
                });
            }
        }

        // 4. Yetki Kaldır: .yetkial <user> [sistem]
        if (altIslem === 'sil' || altIslem === 'kaldir' || altIslem === 'al') {
            const rawUser = args[1];
            let rawSistem = (args[2] || '').toLowerCase() || null;

            const userId = rawUser?.replace(/[<@!>]/g, '').trim();
            if (!userId || !/^\d{17,20}$/.test(userId)) {
                return interaction.reply({
                    content: `${retEmoji} Lütfen geçerli bir kullanıcı etiketleyin veya ID girin.`,
                    ephemeral: true
                });
            }

            if (rawSistem) {
                const cleanKey = rawSistem.startsWith('.') ? rawSistem.slice(1) : rawSistem;
                const komutKey = cleanKey.startsWith('komut:') ? cleanKey : 'komut:' + cleanKey;

                const sistemBul = yetkiMotoru.SISTEMLER_TANIMLARI.find(s => s.key === cleanKey);
                const komutBul = (yetkiMotoru.KOMUTLAR_TANIMLARI || []).find(c => 
                    c.key === komutKey || 
                    c.key === cleanKey || 
                    c.name === '.' + cleanKey ||
                    c.name === cleanKey
                );

                if (sistemBul) {
                    rawSistem = sistemBul.key;
                } else if (komutBul) {
                    rawSistem = komutBul.key;
                }
            }

            try {
                await yetkiMotoru.yetkiSil(userId, rawSistem);
                const hedefMetin = rawSistem ? `\`${rawSistem}\` yetkisi` : 'tüm sistem ve komut yetkileri';
                return interaction.reply({
                    content: `${onayEmoji} <@${userId}> kullanıcısının ${hedefMetin} başarıyla kaldırıldı.`
                });
            } catch (err) {
                return interaction.reply({
                    content: `${retEmoji} Yetki kaldırılırken hata oluştu: ${err.message}`,
                    ephemeral: true
                });
            }
        }

        return interaction.reply({
            content: `${retEmoji} Bilinmeyen işlem. Kullanım: \`.yetki yardım\`, \`.yetkiver\`, \`.yetkial\`, \`.yetkiler\``,
            ephemeral: true
        });
    }
};
