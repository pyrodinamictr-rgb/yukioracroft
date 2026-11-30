'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');

/**
 * Yukiora Tech - Profesyonel Kayıt & İsim Arşivi Motoru
 */

/**
 * Kullanıcıyı sunucuya kaydeder (Erkek, Kadın veya Normal Üye)
 * @param {object} params
 * @param {import('discord.js').GuildMember} params.member Kaydedilecek üye
 * @param {import('discord.js').GuildMember} params.yetkili Kaydı yapan yetkili
 * @param {string} params.isim
 * @param {string|number} params.yas
 * @param {'erkek'|'kadin'|'uye'} params.cinsiyet
 */
async function kayitEt({ member, yetkili, isim, yas, cinsiyet }) {
    const guild = member.guild;
    const ayarlar = (await db.veriyiGetir(guild.id)) || {};
    const kayitAyari = ayarlar.kayit_sistemi || {};

    if (!kayitAyari.aktif) {
        return { basarili: false, hata: 'Kayıt sistemi bu sunucuda henüz aktif edilmemiş. `.kayit-ayar` ile kurabilirsiniz.' };
    }

    // Yetki Kontrolü
    const yetkiliRolId = kayitAyari.yetkiliRolId;
    const yetkiliMi = yetkili.permissions?.has?.(PermissionFlagsBits.Administrator) ||
        (yetkiliRolId && yetkili.roles?.cache?.has?.(yetkiliRolId)) ||
        (!yetkiliRolId);

    if (!yetkiliMi) {
        return { basarili: false, hata: 'Kayıt yapmak için kayıt yetkilisi rolüne veya Yönetici iznine sahip olmalısınız.' };
    }

    // Hiyerarşi Kontrolü
    if (member.id === yetkili.id) {
        return { basarili: false, hata: 'Kendinizi kaydedemezsiniz!' };
    }
    if (member.user?.bot) {
        return { basarili: false, hata: 'Botlar kayıt edilemez!' };
    }
    if (member.roles?.highest && yetkili.roles?.highest && member.roles.highest.position >= yetkili.roles.highest.position && !yetkili.permissions?.has?.(PermissionFlagsBits.Administrator)) {
        return { basarili: false, hata: 'Sizden üst veya eşit roldeki bir üyeyi kaydedemezsiniz!' };
    }

    // İsim Formatlama
    const tag = kayitAyari.tag ? `${kayitAyari.tag} ` : '';
    const duzenlenmisIsim = yas ? `${tag}${isim} | ${yas}` : `${tag}${isim}`;
    const eskiIsim = member.displayName || member.user?.username || 'Bilinmiyor';

    // 1. İsim Güncelle
    try {
        await member.setNickname(duzenlenmisIsim.slice(0, 32), `Kayıt Eden: ${yetkili.user?.tag || yetkili.tag || yetkili.id}`);
    } catch (err) {
        console.warn('[KayıtMotoru] Nickname güncellenemedi:', err.message);
    }

    // 2. Rol Güncellemesi
    const eklenecekRoller = [];
    const alinacakRoller = [];

    if (cinsiyet === 'erkek') {
        if (kayitAyari.erkekRolId) eklenecekRoller.push(kayitAyari.erkekRolId);
        if (kayitAyari.kadinRolId) alinacakRoller.push(kayitAyari.kadinRolId);
    } else if (cinsiyet === 'kadin') {
        if (kayitAyari.kadinRolId) eklenecekRoller.push(kayitAyari.kadinRolId);
        if (kayitAyari.erkekRolId) alinacakRoller.push(kayitAyari.erkekRolId);
    }

    // Genel Üye rolü varsa ekle
    if (kayitAyari.uyeRolId) eklenecekRoller.push(kayitAyari.uyeRolId);

    // Kayıtsız rolü varsa kaldır
    if (kayitAyari.kayitsizRolId && member.roles.cache.has(kayitAyari.kayitsizRolId)) {
        alinacakRoller.push(kayitAyari.kayitsizRolId);
    }

    try {
        if (eklenecekRoller.length > 0) await member.roles.add(eklenecekRoller).catch(() => null);
        if (alinacakRoller.length > 0) await member.roles.remove(alinacakRoller).catch(() => null);
    } catch (err) {
        console.error('[KayıtMotoru] Rol güncelleme hatası:', err.message);
    }

    // 3. Veritabanına İsim Geçmişi ve Yetkili İstatistiği Kaydı
    try {
        await db.pool.query(
            'INSERT INTO kullanici_isimler (guild_id, user_id, eski_isim, degistiren_id, islem_turu) VALUES (?, ?, ?, ?, ?)',
            [guild.id, member.id, duzenlenmisIsim, yetkili.id, cinsiyet]
        );

        const erkekArtis = cinsiyet === 'erkek' ? 1 : 0;
        const kadinArtis = cinsiyet === 'kadin' ? 1 : 0;

        await db.pool.query(`
            INSERT INTO kayit_istatistik (guild_id, yetkili_id, erkek_sayisi, kadin_sayisi, toplam)
            VALUES (?, ?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE
                erkek_sayisi = erkek_sayisi + VALUES(erkek_sayisi),
                kadin_sayisi = kadin_sayisi + VALUES(kadin_sayisi),
                toplam = toplam + 1,
                son_kayit_tarihi = CURRENT_TIMESTAMP
        `, [guild.id, yetkili.id, erkekArtis, kadinArtis]);
    } catch (err) {
        console.error('[KayıtMotoru] DB kayıt hatası:', err.message);
    }

    // 4. Yetkili Güncel Skorunu Getir
    const [statRows] = await db.pool.query(
        'SELECT erkek_sayisi, kadin_sayisi, toplam FROM kayit_istatistik WHERE guild_id = ? AND yetkili_id = ?',
        [guild.id, yetkili.id]
    ).catch(() => [[]]);
    const yetkiliSkor = statRows?.[0] || { erkek_sayisi: 0, kadin_sayisi: 0, toplam: 1 };

    // 5. Kayıt Başarı Embedi (Kayıt & Yetkili Görsel Kimliği)
    const { COLORS, getEmoji } = require('./tasarim/designSystem.js');
    const regSuccess = getEmoji('registration.success');
    const genderIcon = cinsiyet === 'erkek' ? getEmoji('ui.user') : getEmoji('social.heart');
    const embed = new EmbedBuilder()
        .setColor(cinsiyet === 'erkek' ? COLORS.INFO : cinsiyet === 'kadin' ? COLORS.BOOSTER_PINK : COLORS.SUCCESS)
        .setTitle(`${regSuccess} Üye Kaydı Tamamlandı`)
        .setThumbnail(member.user?.displayAvatarURL ? member.user.displayAvatarURL() : null)
        .setDescription(
            `Kullanıcının kaydı onaylandı ve sunucu rolleri tanımlandı:\n\n` +
            `> ${getEmoji('registration.card')} **Kaydedilen Üye:** <@${member.id}> (\`${member.user?.tag || member.user?.username || member.id}\`)\n` +
            `> ${getEmoji('ui.edit')} **Güncel İsim:** \`${duzenlenmisIsim}\`\n` +
            `> ${genderIcon} **Tür:** \`${cinsiyet.toUpperCase()}\`\n` +
            `> ${getEmoji('registration.staff')} **Kayıt Yetkilisi:** <@${yetkili.id}> (\`${yetkiliSkor.toplam}\` kayıt)\n\n` +
            `> ${getEmoji('ui.statistics')} **Yetkili Skoru:** \`${yetkiliSkor.erkek_sayisi} Erkek\` • \`${yetkiliSkor.kadin_sayisi} Kadın\` • **Toplam:** \`${yetkiliSkor.toplam}\``
        )
        .setFooter({ text: 'Yukiora Kayıt Sistemi' })
        .setTimestamp();

    // Log Kanalına Bildir
    if (kayitAyari.logKanalId) {
        const logKanal = guild.channels.cache.get(kayitAyari.logKanalId);
        if (logKanal && logKanal.isTextBased()) {
            await logKanal.send({ embeds: [embed] }).catch(() => null);
        }
    }

    return {
        basarili: true,
        embed,
        duzenlenmisIsim,
        yeniIsim: duzenlenmisIsim,
        yetkiliSkor
    };
}

/**
 * Kullanıcının geçmiş isim arşivini listeler
 */
async function isimGecmisiGetir(guildId, userId) {
    const [rows] = await db.pool.query(
        'SELECT eski_isim, degistiren_id, islem_turu, tarih FROM kullanici_isimler WHERE guild_id = ? AND user_id = ? ORDER BY tarih DESC LIMIT 15',
        [guildId, userId]
    );
    return rows || [];
}

/**
 * Sunucunun en çok kayıt yapan yetkililerini listeler
 */
async function kayitTopListesi(guildId) {
    const [rows] = await db.pool.query(
        'SELECT yetkili_id, erkek_sayisi, kadin_sayisi, toplam FROM kayit_istatistik WHERE guild_id = ? ORDER BY toplam DESC LIMIT 10',
        [guildId]
    );
    return rows || [];
}

module.exports = {
    kayitEt,
    isimGecmisiGetir,
    kayitTopListesi
};
