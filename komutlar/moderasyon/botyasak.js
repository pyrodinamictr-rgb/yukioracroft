'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const karaListeMotoru = require('../../sistemler/guvenlik/KaraListeMotoru.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { yoneticiMi } = require('../../sistemler/yonetimYetkisi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('botyasak')
        .setDescription('Kullanıcıyı bota ve web paneline kalıcı olarak yasaklar veya yasağını kaldırır.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('ekle')
                .setDescription('Bir kullanıcının ID\'sini bota ve web paneline yasaklar.')
                .addStringOption(opt =>
                    opt.setName('id')
                        .setDescription('Yasaklanacak kullanıcının Discord ID\'si')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('sebep')
                        .setDescription('Yasaklama sebebi')
                        .setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('kaldir')
                .setDescription('Bir kullanıcının yasaklamasını kaldırır.')
                .addStringOption(opt =>
                    opt.setName('id')
                        .setDescription('Yasağı kaldırılacak kullanıcının Discord ID\'si')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('liste')
                .setDescription('Yasaklı tüm kullanıcıların listesini gösterir.')),

    async execute(interaction) {
        // Yetki Kontrolü
        const member = interaction.member;
        if (!member?.permissions?.has?.(PermissionFlagsBits.Administrator) && !yoneticiMi(member)) {
            const retEmoji = EMOJILER.Cross_Animated || EMOJILER.ret || '';
            return interaction.reply({
                content: `${retEmoji} Bu komutu kullanmak için Yönetici yetkisine sahip olmalısınız.`,
                ephemeral: true
            });
        }

        let sub = null;
        let directId = null;

        try {
            sub = interaction.options?.getSubcommand?.();
        } catch {}

        if (!sub && interaction.args && interaction.args.length > 0) {
            const ilk = interaction.args[0].toLowerCase();
            if (['ekle', 'add', 'ban', 'yasakla'].includes(ilk)) {
                sub = 'ekle';
            } else if (['kaldir', 'kaldır', 'sil', 'remove', 'unban', 'af'].includes(ilk)) {
                sub = 'kaldir';
            } else if (['liste', 'list', 'goster', 'göster'].includes(ilk)) {
                sub = 'liste';
            } else {
                // Eğer ilk parametre doğrudan bir Discord ID'si veya etiket ise: otomatik 'ekle' kabul et!
                const parsedId = ilk.replace(/[<@!>]/g, '').trim();
                if (/^\d{17,20}$/.test(parsedId)) {
                    sub = 'ekle';
                    directId = parsedId;
                }
            }
        }

        const cezaEmoji = EMOJILER.ceza || EMOJILER.gavel_ban || '';
        const onayEmoji = EMOJILER.yes_yes || EMOJILER.checkmark || '';
        const retEmoji = EMOJILER.Cross_Animated || EMOJILER.ret || '';
        const unlemEmoji = EMOJILER.animated_red_excl || EMOJILER.uyari || '';

        if (!sub || (sub !== 'ekle' && sub !== 'kaldir' && sub !== 'liste')) {
            return interaction.reply({
                content: `${unlemEmoji} **Global Kara Liste & Bot Yasak Kullanımı:**\n` +
                    `> \`.botyasak <ID> [Sebep]\` — Kullanıcıyı botun tüm sistemlerinden, komutlarından ve web panelden kalıcı yasaklar.\n` +
                    `> \`.botyasak kaldir <ID>\` — Kullanıcının bot ve sistem yasağını kaldırır.\n` +
                    `> \`.botyasak liste\` — Yasaklı kullanıcıları listeler.`,
                ephemeral: true
            });
        }

        if (sub === 'ekle') {
            let userId = directId || interaction.options?.getString?.('id');
            let sebep = null;

            if (!userId && interaction.args) {
                const rawFirst = interaction.args[1] || interaction.args[0];
                userId = rawFirst ? rawFirst.replace(/[<@!>]/g, '').trim() : null;
                if (interaction.args.length > 2) {
                    sebep = interaction.args.slice(2).join(' ');
                } else if (directId && interaction.args.length > 1) {
                    sebep = interaction.args.slice(1).join(' ');
                }
            } else if (directId && interaction.args && interaction.args.length > 1) {
                sebep = interaction.args.slice(1).join(' ');
            }

            if (!sebep) {
                sebep = interaction.options?.getString?.('sebep') || 'Yönetici kararı ile global erişim engellendi';
            }

            if (!userId || !/^\d{17,20}$/.test(userId)) {
                return interaction.reply({
                    content: `${retEmoji} Lütfen geçerli bir Discord kullanıcı ID'si giriniz (17-20 haneli rakam).`,
                    ephemeral: true
                });
            }

            if (userId === interaction.client?.user?.id) {
                return interaction.reply({
                    content: `${retEmoji} Botun kendisini global kara listeye ekleyemezsiniz!`,
                    ephemeral: true
                });
            }

            const authorId = interaction.user?.id || interaction.author?.id;
            const sonuc = await karaListeMotoru.ekle(userId, sebep, authorId, interaction.client);

            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle(`${cezaEmoji} Global Kara Liste Uygulandı`)
                .setDescription(
                    `Belirtilen kullanıcı **Global Kara Liste** veritabanına eklendi; botun tüm sistemlerine, komutlarına, oyunlarına ve web paneline erişimi kalıcı olarak kilitlendi.\n\n` +
                    `> ${EMOJILER.rozet_uyeler || '👤'} **Yasaklanan ID:** \`${userId}\` (<@${userId}>)\n` +
                    `> 📝 **Sebep:** ${sebep}\n` +
                    `> ${EMOJILER.kalkan || '🛡️'} **İşlemi Yapan:** <@${authorId}>\n` +
                    `> ${EMOJILER.ret || '🚫'} **Erişim Durumu:** \`Botun tüm sistemlerinden yasaklandı (Sunucudan banlanmadı)\``
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        if (sub === 'kaldir') {
            let userId = interaction.options?.getString?.('id');
            if (!userId && interaction.args) {
                userId = interaction.args[1]?.replace(/[<@!>]/g, '')?.trim();
            }
            if (userId) userId = userId.trim();

            const listedeVar = await karaListeMotoru.dogrula(userId);
            if (!userId || !listedeVar) {
                return interaction.reply({
                    content: `${unlemEmoji} Belirtilen ID (\`${userId || 'Yok'}\`) zaten yasaklı listesinde bulunmuyor.`,
                    ephemeral: true
                });
            }

            await karaListeMotoru.cikar(userId, interaction.client);

            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle(`${onayEmoji} Bot & Sistem Yasağı Kaldırıldı`)
                .setDescription(`\`${userId}\` ID'li kullanıcının bot ve sistemler üzerindeki global yasağı başarıyla kaldırıldı.`)
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        if (sub === 'liste') {
            const liste = await karaListeMotoru.tumunuGetir();
            if (liste.length === 0) {
                return interaction.reply({
                    content: `${onayEmoji} Şu anda bot genelinde yasaklanmış hiçbir kullanıcı bulunmuyor.`,
                    ephemeral: true
                });
            }

            const satirlar = liste.slice(0, 20).map((u, i) =>
                `**${i + 1}.** \`${u.user_id}\` — *${u.sebep || 'Belirtilmemiş'}* (<t:${Math.floor(new Date(u.eklenme_tarihi).getTime() / 1000)}:R>)`
            ).join('\n');

            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle(`${cezaEmoji} Yasaklı Kullanıcılar Listesi (Toplam: ${liste.length})`)
                .setDescription(satirlar)
                .setFooter({ text: liste.length > 20 ? 'İlk 20 kayıt listeleniyor.' : 'Tüm kayıtlar listelendi.' })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }
    }
};
