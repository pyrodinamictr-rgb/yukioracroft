const { Events, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { EMOJILER, btnEmoji } = require('../sistemler/emojiler.js');

module.exports = {
    name: Events.GuildCreate,
    async execute(guild, client) {
        console.log(`[Sunucu] Yeni sunucuya katıldım: ${guild.name} (${guild.id}) - Üye Sayısı: ${guild.memberCount}`);

        try {
            // Sunucu ayarlarını önceden hazırla/getir
            const ayarlar = await db.veriyiGetir(guild.id);

            // EULA Zaten onaylıysa tekrar göndermeye gerek yok
            if (ayarlar?.eulaOnay) return;

            const eulaEmbed = new EmbedBuilder()
                .setColor('#e67e22')
                .setTitle(`${EMOJILER.kurallar} Yukiora Sunucu Kurulumu ve Kullanıcı Sözleşmesi (EULA)`)
                .setDescription(`Merhaba **${guild.name}**! Yukiora sistemlerini bu sunucuda aktifleştirmeden önce aşağıdaki koşulları dikkatlice okuyup kabul etmeniz gerekmektedir.\n\n`
                    + `• **Yukiora;** Anti-Nuke, Otomatik Moderasyon, Ekonomi, Bilet ve Seviye sistemleri barındırır.\n`
                    + `• Otonom güvenlik önlemlerinin ve sunucu yönetim modüllerinin aktif olabilmesi için sunucu kurucusunun onayı zorunludur.\n`
                    + `• Ayrıntılı yönetim ve modül yapılandırması için dilediğiniz zaman \`.ayarlar\` komutunu kullanabilirsiniz.\n\n`
                    + `*Devam etmek ve bot sistemlerini açmak için lütfen aşağıdaki **“Kabul Ediyorum”** butonuna tıklayın.*`)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            const eulaRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('eula_kabul').setLabel('Kabul Ediyorum').setEmoji(btnEmoji(EMOJILER.onay)).setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('eula_red').setLabel('Reddediyorum (Ayrıl)').setEmoji(btnEmoji(EMOJILER.ret)).setStyle(ButtonStyle.Danger)
            );

            // Bot üye kimliğini güvenli biçimde al (Önbellekte yoksa fetch et)
            const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
            const botResolvable = botMember || client.user?.id;

            // Gönderilecek uygun kanalı bul (Sistem kanalı veya botun yazabildiği ilk metin kanalı)
            let hedefKanal = guild.systemChannel;
            if (!hedefKanal || !hedefKanal.permissionsFor(botResolvable)?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
                hedefKanal = guild.channels.cache.find(ch =>
                    ch.type === ChannelType.GuildText
                    && ch.permissionsFor(botResolvable)?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])
                );
            }

            if (hedefKanal) {
                await hedefKanal.send({ embeds: [eulaEmbed], components: [eulaRow] }).catch(err => {
                    console.warn(`[guildCreate] Hedef kanala mesaj gönderilemedi:`, err.message);
                });
            } else {
                // Kanala yazılamıyorsa doğrudan sunucu sahibine DM ile ilet
                const owner = await guild.fetchOwner().catch(() => null);
                if (owner) {
                    await owner.send({ embeds: [eulaEmbed], components: [eulaRow] }).catch(() => null);
                }
            }
        } catch (error) {
            console.error(`[HATA - events/guildCreate.js]`, error);
            await client.hataRaporla(error, { guildId: guild.id, komutEvent: 'event:guildCreate' });
        }
    }
};
