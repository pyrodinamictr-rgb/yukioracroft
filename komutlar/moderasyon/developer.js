'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const WhitelistMotoru = require('../../sistemler/whitelistMotoru.js');
const db = require('../../sistemler/veritabani.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('developer')
        .setDescription('Yalnızca bot geliştiricisine özel ekonomi ve sistem müdahale komutları.')
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Belirtilen kullanıcıya anında bakiye (USDT) ekler.')
                .addUserOption(opt => opt.setName('uye').setDescription('Hedef kullanıcı').setRequired(true))
                .addIntegerOption(opt => opt.setName('miktar').setDescription('Eklenecek bakiye miktarı').setRequired(true).setMinValue(1))
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Belirtilen kullanıcının bakiyesinden para eksiltir.')
                .addUserOption(opt => opt.setName('uye').setDescription('Hedef kullanıcı').setRequired(true))
                .addIntegerOption(opt => opt.setName('miktar').setDescription('Eksiltilecek miktar').setRequired(true).setMinValue(1))
        )
        .addSubcommand(sub =>
            sub.setName('sifirla')
                .setDescription('Belirtilen kullanıcının cüzdan ve banka bakiyesini tamamen sıfırlar.')
                .addUserOption(opt => opt.setName('uye').setDescription('Hedef kullanıcı').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('xp')
                .setDescription('Belirtilen kullanıcıya anında seviye XPsi ekler.')
                .addUserOption(opt => opt.setName('uye').setDescription('Hedef kullanıcı').setRequired(true))
                .addIntegerOption(opt => opt.setName('miktar').setDescription('Eklenecek XP miktarı').setRequired(true).setMinValue(1))
        )
        .addSubcommand(sub =>
            sub.setName('esya')
                .setDescription('Kullanıcının envanterine doğrudan market eşyası tanımlar.')
                .addUserOption(opt => opt.setName('uye').setDescription('Hedef kullanıcı').setRequired(true))
                .addStringOption(opt => opt.setName('esya_id').setDescription('Eşya IDsi veya kodu').setRequired(true))
                .addIntegerOption(opt => opt.setName('adet').setDescription('Eşya adedi').setRequired(false).setMinValue(1))
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const user = interaction.user || interaction.author;
        const guild = interaction.guild;

        // KESİN GÜVENLİK BARİYERİ: Yalnızca Bot Geliştiricisi (ID: 1210571711255412787)
        if (!WhitelistMotoru.isDeveloper(user.id)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komut yalnızca **Bot Geliştiricisi** (<@${WhitelistMotoru.DEVELOPER_ID}>) tarafından kullanılabilir!`
            });
        }

        const args = interaction.args || [];
        let subCommand = interaction.options?.getSubcommand?.(false) || args[0]?.toLowerCase();

        // Prefix desteği: .para ekle @üye 1000 | .para sil @üye 500 | .para sifirla @üye
        let hedefUser = interaction.options?.getUser?.('uye');
        let miktar = interaction.options?.getInteger?.('miktar');

        if (!hedefUser) {
            for (const arg of args.slice(1)) {
                const raw = arg.replace(/[<@!>]/g, '');
                if (/^\d{17,20}$/.test(raw)) {
                    hedefUser = await interaction.client.users.fetch(raw).catch(() => null);
                    if (hedefUser) break;
                }
            }
        }

        if (!miktar) {
            for (const arg of args.slice(1)) {
                if (arg.startsWith('<@') || /^\d{17,20}$/.test(arg)) continue;
                const sayi = parseInt(arg, 10);
                if (!isNaN(sayi)) {
                    miktar = sayi;
                    break;
                }
            }
        }

        // Eğer ilk argüman subCommand değil de doğrudan işlemse
        if (!['ekle', 'sil', 'sifirla', 'xp', 'esya'].includes(subCommand)) {
            if (args[0] && ['ekle', 'sil', 'sifirla', 'xp', 'esya'].includes(args[0].toLowerCase())) {
                subCommand = args[0].toLowerCase();
            } else {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Kullanım Formatı:\n• \`.para ekle <@üye/ID> <miktar>\`\n• \`.para sil <@üye/ID> <miktar>\`\n• \`.para sifirla <@üye/ID>\`\n• \`.para xp <@üye/ID> <miktar>\`\n• \`.para esya <@üye/ID> <esya_kodu> [adet]\``
                });
            }
        }

        if (!hedefUser) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.uyari} Lütfen geçerli bir kullanıcı etiketleyin veya ID belirtin!`
            });
        }

        // 1. PARA EKLE
        if (subCommand === 'ekle') {
            if (!miktar || miktar <= 0) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen eklenecek geçerli bir pozitif miktar belirtin!`
                });
            }

            await db.bakiyeGuvenliEkle(guild.id, hedefUser.id, miktar);

            const [hesap] = await db.pool.query(
                'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
                [guild.id, hedefUser.id]
            );
            const guncelBakiye = Number(hesap?.[0]?.bakiye || 0);

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.onay} Geliştirici Bakiye Yüklemesi`)
                .setDescription(`<@${hedefUser.id}> kullanıcısının cüzdanına **+${miktar.toLocaleString('tr-TR')} USDT** eklendi!`)
                .setColor(0x57F287)
                .addFields(
                    { name: `${EMOJILER.cuzdan} Güncel Bakiye`, value: `${guncelBakiye.toLocaleString('tr-TR')} USDT`, inline: true },
                    { name: `${EMOJILER.tac_teal} İşlem Yapan`, value: `Kurucu / Geliştirici`, inline: true }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 2. PARA SİL
        if (subCommand === 'sil') {
            if (!miktar || miktar <= 0) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen eksiltilecek geçerli bir pozitif miktar belirtin!`
                });
            }

            await db.pool.execute(
                'UPDATE ekonomi_sistemi SET bakiye = GREATEST(0, bakiye - ?) WHERE guild_id = ? AND user_id = ?',
                [miktar, guild.id, hedefUser.id]
            );

            const [hesap] = await db.pool.query(
                'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?',
                [guild.id, hedefUser.id]
            );
            const guncelBakiye = Number(hesap?.[0]?.bakiye || 0);

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.onay} Geliştirici Bakiye Kesintisi`)
                .setDescription(`<@${hedefUser.id}> kullanıcısının cüzdanından **-${miktar.toLocaleString('tr-TR')} USDT** eksiltildi.`)
                .setColor(0xED4245)
                .addFields(
                    { name: `${EMOJILER.cuzdan} Kalan Bakiye`, value: `${guncelBakiye.toLocaleString('tr-TR')} USDT`, inline: true }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 3. PARA SIFIRLA
        if (subCommand === 'sifirla') {
            await db.pool.execute(
                'UPDATE ekonomi_sistemi SET bakiye = 0, banka = 0 WHERE guild_id = ? AND user_id = ?',
                [guild.id, hedefUser.id]
            );

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.cop} Bakiye Tamamen Sıfırlandı`)
                .setDescription(`<@${hedefUser.id}> kullanıcısının cüzdan ve bankadaki tüm bakiyesi sıfırlandı.`)
                .setColor(0xED4245)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 4. XP EKLE
        if (subCommand === 'xp') {
            if (!miktar || miktar <= 0) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen eklenecek geçerli bir XP miktarı belirtin!`
                });
            }

            await db.xpEkle(guild.id, hedefUser.id, miktar);

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.onay} Geliştirici XP Yüklemesi`)
                .setDescription(`<@${hedefUser.id}> kullanıcısına **+${miktar.toLocaleString('tr-TR')} XP** verildi.`)
                .setColor(0x57F287)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 5. EŞYA VER
        if (subCommand === 'esya') {
            let esyaId = interaction.options?.getString?.('esya_id');
            let adet = interaction.options?.getInteger?.('adet');

            if (!esyaId) {
                const nonTargetArgs = args.slice(1).filter(a => !a.startsWith('<@') && !/^\d{17,20}$/.test(a.replace(/[<@!>]/g, '')));
                for (const arg of nonTargetArgs) {
                    const num = parseInt(arg, 10);
                    if (isNaN(num)) {
                        if (!esyaId) esyaId = arg;
                    } else if (!adet) {
                        adet = num;
                    }
                }
            }
            if (!adet || adet <= 0) adet = 1;

            if (!esyaId) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen verilecek eşya kodunu belirtin: \`.para esya @üye <esya_id> [adet]\``
                });
            }

            await db.envantereEkle(guild.id, hedefUser.id, esyaId, adet);

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.onay} Geliştirici Eşya Tanımlaması`)
                .setDescription(`<@${hedefUser.id}> kullanıcısının envanterine **${adet} adet \`${esyaId}\`** tanımlandı.`)
                .setColor(0x57F287)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }
    }
};
