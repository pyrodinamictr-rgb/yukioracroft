const { EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { kullaniciTagDegisiminiIsle } = require('../sistemler/tagMotoru');
const { logGonder } = require('../sistemler/logMotoru.js');

module.exports = {
    name: 'userUpdate',
    async execute(oldUser, newUser, client) {
        const tagIslemi = kullaniciTagDegisiminiIsle(oldUser, newUser, client);
        // Botları umursama
        if (oldUser.bot) return tagIslemi;

        const eskiAvatar = oldUser.displayAvatarURL({ extension: 'png', size: 1024, forceStatic: false });
        const yeniAvatar = newUser.displayAvatarURL({ extension: 'png', size: 1024, forceStatic: false });

        const avatarDegisti = eskiAvatar !== yeniAvatar;
        const isimDegisti = oldUser.username !== newUser.username;

        // İkisi de değişmediyse boşuna işlem yapma
        if (!avatarDegisti && !isimDegisti) return tagIslemi;

        // Kullanıcının bulunduğu tüm sunucuları tara (Sadece Log sistemi açık olanlara atacak)
        for (const [guildId, guild] of client.guilds.cache) {
            let uye = guild.members.cache.get(newUser.id);
            if (!uye) {
                uye = await guild.members.fetch(newUser.id).catch(error => {
                    if (error?.code !== 10007) {
                        console.warn('[UYARI - userUpdate üye getirilemedi]', error.message);
                    }
                    return null;
                });
            }
            if (!uye) continue; // Kullanıcı bu sunucuda yoksa diğerine geç

            const ayarlar = await db.veriyiGetir(guildId);
            if (avatarDegisti) {
                    const embed = new EmbedBuilder()
                        .setColor('#9b59b6')
                        .setAuthor({ name: `${newUser.tag} Avatarını Güncelledi!`, iconURL: yeniAvatar })
                        .setDescription(`<@${newUser.id}> profil fotoğrafını değiştirdi.\n\n**[Eski Fotoğraf](${eskiAvatar})** | **[Yeni Fotoğraf](${yeniAvatar})**`)
                        .setThumbnail(eskiAvatar) // Eski pp sağ üste küçük
                        .setImage(yeniAvatar)     // Yeni pp ortaya devasa
                        .setFooter({ text: 'Yukiora Tech' })
                        .setTimestamp();

                await logGonder(guild, ayarlar, 'uye', 'isim_guncelleme', { embeds: [embed] });
            }

            if (isimDegisti) {
                    const embed = new EmbedBuilder()
                        .setColor('#3498db')
                        .setAuthor({ name: 'Kullanıcı Adı Değişti!', iconURL: yeniAvatar })
                        .setDescription(`<@${newUser.id}> kullanıcı adını değiştirdi.`)
                        .addFields(
                            { name: 'Eski İsim', value: `\`${oldUser.username}\``, inline: true },
                            { name: 'Yeni İsim', value: `\`${newUser.username}\``, inline: true }
                        )
                        .setFooter({ text: 'Yukiora Tech' })
                        .setTimestamp();

                await logGonder(guild, ayarlar, 'uye', 'isim_guncelleme', { embeds: [embed] });
            }
        }
        await tagIslemi;
    }
};
