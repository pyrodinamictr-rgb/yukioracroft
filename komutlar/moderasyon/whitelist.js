'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const WhitelistMotoru = require('../../sistemler/whitelistMotoru.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('whitelist')
        .setDescription('3 aşamalı kurumsal whitelist ve yetki muafiyet sistemini yönetir.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Kullanıcı veya role özel whitelist yetkisi tanımlar.')
                .addMentionableOption(opt =>
                    opt.setName('hedef')
                        .setDescription('Yetkilendirilecek üye veya rol')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('tur')
                        .setDescription('Yetki ve muafiyet türü')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Full Guard (Hiçbir Şeyden Etkilenmez / Tam Yetki)', value: 'full' },
                            { name: 'Anti-Nuke Guard (Kanal/Rol/Ban Kalkanı Muafiyeti)', value: 'antinuke' },
                            { name: 'AutoMod & Sohbet Guard (Tüm Sohbet Filtreleri Muaf)', value: 'automod' },
                            { name: 'Reklam, Link & GIF İzni (Bağlantı/GIF Muafiyeti)', value: 'reklam_link' },
                            { name: 'Spam, Flood & Caps-Lock Muafiyeti', value: 'spam_flood' },
                            { name: 'Küfür & Kelime Filtresi Muafiyeti', value: 'kufur' },
                            { name: 'Cooldown Muafiyeti (Komut Bekleme Süresiz)', value: 'cooldown' },
                            { name: 'Moderasyon & Yönetim Komut Yetkisi', value: 'moderasyon' },
                            { name: 'Genel Güvenlik Muafiyeti (Anti-Nuke + AutoMod)', value: 'guvenlik' }
                        )
                )
        )
        .addSubcommand(sub =>
            sub.setName('sil')
                .setDescription('Kullanıcı veya rolden whitelist yetkisini kaldırır.')
                .addMentionableOption(opt =>
                    opt.setName('hedef')
                        .setDescription('Yetkisi kaldırılacak üye veya rol')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('tur')
                        .setDescription('Kaldırılacak spesifik yetki türü (boşsa tümü)')
                        .setRequired(false)
                        .addChoices(
                            { name: 'Full Guard', value: 'full' },
                            { name: 'Anti-Nuke Guard', value: 'antinuke' },
                            { name: 'AutoMod Guard', value: 'automod' },
                            { name: 'Reklam, Link & GIF İzni', value: 'reklam_link' },
                            { name: 'Spam, Flood & Caps Muafiyeti', value: 'spam_flood' },
                            { name: 'Küfür Muafiyeti', value: 'kufur' },
                            { name: 'Cooldown Muafiyeti', value: 'cooldown' },
                            { name: 'Moderasyon Komut Yetkisi', value: 'moderasyon' },
                            { name: 'Genel Güvenlik Muafiyeti', value: 'guvenlik' }
                        )
                )
        )
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Sunucuda kayıtlı tüm whitelist kullanıcı ve rollerini listeler.')
        )
        .addSubcommand(sub =>
            sub.setName('panel')
                .setDescription('Etkileşimli 3 kademeli whitelist masasını açar.')
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const member = interaction.member;
        const user = interaction.user || interaction.author;
        const subCommand = interaction.options?.getSubcommand?.(false) || interaction.args?.[0]?.toLowerCase() || 'liste';

        // Yetki denetimi (Sunucu Sahibi, Yönetici veya Bot Developeri)
        const isDev = WhitelistMotoru.isDeveloper(user.id);
        if (!isDev && guild.ownerId !== user.id && !member.permissions.has(PermissionFlagsBits.Administrator)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komutu sadece **Sunucu Sahibi**, **Yöneticiler** veya **Bot Geliştiricisi** kullanabilir.`
            });
        }

        // 1. WHITELIST EKLE
        if (subCommand === 'ekle') {
            let hedefId = null;
            let hedefTipi = 'user';
            let yetkiTuru = interaction.options?.getString?.('tur');

            // Slash / Option mentionable
            const mentionable = interaction.options?.getMentionable?.('hedef');
            if (mentionable) {
                hedefId = mentionable.id;
                hedefTipi = mentionable.permissions ? 'user' : (mentionable.color !== undefined ? 'role' : 'user');
            }

            // Prefix argüman çözümleme (.whitelist ekle <@üye/@rol/ID> <full|antinuke|automod|reklam|spam|kufur|cooldown|mod>)
            if (!hedefId && interaction.args && interaction.args.length >= 2) {
                const rawHedef = interaction.args[1].replace(/[<@!&>]/g, '');
                if (/^\d{17,20}$/.test(rawHedef)) {
                    hedefId = rawHedef;
                    hedefTipi = (interaction.message?.mentions?.roles?.has(hedefId) || guild.roles?.cache?.has(hedefId))
                        ? 'role'
                        : 'user';
                }
                yetkiTuru = interaction.args[2]?.toLowerCase() || 'full';
            } else if (hedefId && !yetkiTuru && interaction.args?.[2]) {
                yetkiTuru = interaction.args[2]?.toLowerCase();
            }

            if (hedefId && guild.roles?.cache?.has(hedefId)) {
                hedefTipi = 'role';
            }

            const cozulmusTur = WhitelistMotoru.yetkiTuruCoz(yetkiTuru || 'full');

            if (!hedefId || !cozulmusTur) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: [
                        `${EMOJILER.uyari} Geçerli bir hedef (\`@üye\` / \`@rol\` / \`ID\`) ve sistem yetkisi belirtmelisiniz!`,
                        `> **Kullanılabilir Sistem Kodları:**`,
                        `> • \`full\` — **Full Guard** (Hiçbir şeyden etkilenmez, tam dokunulmazlık)`,
                        `> • \`antinuke\` — **Anti-Nuke Guard** (Kanal/Rol/Ban kalkanından muaf)`,
                        `> • \`automod\` — **AutoMod Guard** (Tüm sohbet korumalarından muaf)`,
                        `> • \`reklam\` / \`gif\` — **Reklam, Link & GIF İzni**`,
                        `> • \`spam\` — **Spam, Flood & Caps-Lock Muafiyeti**`,
                        `> • \`kufur\` — **Küfür & Kelime Filtresi Muafiyeti**`,
                        `> • \`cooldown\` — **Komut Bekleme Süresi Muafiyeti**`,
                        `> • \`mod\` — **Moderasyon & Yönetim Komut Yetkisi**`,
                        `> **Örnek:** \`.whitelist ekle @kullanıcı full\` veya \`.whitelist ekle @rol reklam\``
                    ].join('\n')
                });
            }

            await WhitelistMotoru.whitelistEkle(guild.id, hedefId, hedefTipi, cozulmusTur, user.id);
            const katBilgi = WhitelistMotoru.kategoriBilgisi(cozulmusTur);

            const embed = new EmbedBuilder()
                .setTitle(`${EMOJILER.onay} Whitelist Yetkisi Tanımlandı`)
                .setDescription(`${katBilgi.aciklama}`)
                .setColor(0x57F287)
                .addFields(
                    { name: `${EMOJILER.uyeler} Yetkilendirilen Hedef`, value: `${hedefTipi === 'role' ? `<@&${hedefId}> (Rol)` : `<@${hedefId}> (Kullanıcı)`}\n(\`${hedefId}\`)`, inline: true },
                    { name: `${EMOJILER.kalkan} Sistem / Yetki Kademesi`, value: `${katBilgi.emoji} **${katBilgi.ad}**\n(\`${katBilgi.kod}\`)`, inline: true },
                    { name: `${EMOJILER.tac_teal} Tanımlayan Yetkili`, value: `<@${user.id}>`, inline: false }
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // 2. WHITELIST SİL
        if (subCommand === 'sil') {
            let hedefId = null;
            let yetkiTuru = interaction.options?.getString?.('tur') || null;

            const mentionable = interaction.options?.getMentionable?.('hedef');
            if (mentionable) {
                hedefId = mentionable.id;
            }

            if (!hedefId && interaction.args && interaction.args.length >= 2) {
                const rawHedef = interaction.args[1].replace(/[<@!&>]/g, '');
                if (/^\d{17,20}$/.test(rawHedef)) {
                    hedefId = rawHedef;
                }
                if (interaction.args[2]) {
                    yetkiTuru = interaction.args[2].toLowerCase();
                }
            }

            if (!hedefId) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} Lütfen yetkisi kaldırılacak hedefi belirtin: \`.whitelist sil @üye [tur]\``
                });
            }

            const silindi = await WhitelistMotoru.whitelistSil(guild.id, hedefId, yetkiTuru);
            if (!silindi) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Belirtilen hedefe ait whitelist kaydı bulunamadı!`
                });
            }

            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} Hedefin whitelist yetkisi sistemden başarıyla kaldırıldı.`
            });
        }

        // 3. WHITELIST LİSTELE & PANEL (Varsayılan)
        const { whitelistPaneliOlustur } = require('../../sistemler/paneller/whitelistPaneli.js');
        const panel = await whitelistPaneliOlustur(guild);
        return yanitSozlesmesi.yanitiDuzenle(interaction, panel);
    }
};
