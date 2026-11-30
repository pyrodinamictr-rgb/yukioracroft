'use strict';

/**
 * ============================================================================
 * YUKİORA GATEKEEPER: GELİŞMİŞ HESAP YAŞI & ANTİ-ALT DOĞRULAMA KALKANI
 * ============================================================================
 * Yeni açılmış, şüpheli veya troll hesapların sunucuya girişini denetler.
 * Discord kayıt tarihini, avatar durumunu ve güven faktörünü analiz eder.
 * Belirlenen eşiğin altındaki hesapları otomatik karantinaya alır, kickler,
 * banlar veya şüpheli rolü verir.
 *
 * Kural: Discord standart emojileri KESİNLİKLE kullanılmaz. Tüm simgeler
 * Discord Developer Portal'dan yüklenen resmi Yukiora uygulama emojileridir.
 * ============================================================================
 */

const { EmbedBuilder } = require('discord.js');
const db = require('../veritabani.js');
const { EMOJILER } = require('../emojiler.js');

// Veritabanı tablosu kontrolü
let tabloHazir = false;
async function tabloKontrol() {
    if (tabloHazir) return;
    try {
        await db.hazir();
        await db.pool.query(`
            CREATE TABLE IF NOT EXISTS hesap_yasi_engeller (
                id INT AUTO_INCREMENT PRIMARY KEY,
                guild_id VARCHAR(32) NOT NULL,
                user_id VARCHAR(32) NOT NULL,
                user_tag VARCHAR(100) NOT NULL,
                user_avatar VARCHAR(512),
                hesap_yasi_gun INT NOT NULL,
                guven_skoru INT NOT NULL,
                uygulanan_aksiyon VARCHAR(32) NOT NULL,
                sebep TEXT,
                tarih TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_guild_tarih (guild_id, tarih)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        tabloHazir = true;
    } catch (err) {
        console.warn('⚠️ [HesapYasiKalkani] Tablo kurulum uyarısı:', err.message);
    }
}

/**
 * Varsayılan Güvenlik Ayarları
 */
function varsayilanAyarlar() {
    return {
        aktif: false,
        min_gun: 7, // Varsayılan 7 gün
        aksiyon: 'karantina', // 'karantina' | 'rol_ver' | 'kick' | 'ban'
        supheli_rol_id: null,
        log_kanal_id: null,
        bildirim_dm: true,
        varsayilan_avatar_engeli: false, // Avatarı olmayan varsayılan Discord yumurtası/logosu
        muaf_roller: [],
        muaf_kullanicilar: []
    };
}

/**
 * Bir kullanıcının güven skorunu hesaplar (0 - 100)
 */
function hesaplaGuvenSkoru(member) {
    let skor = 0;
    const simdi = Date.now();
    const olusturmaTarihi = member.user?.createdTimestamp || simdi;
    const hesapYasiMs = simdi - olusturmaTarihi;
    const hesapYasiGun = Math.floor(hesapYasiMs / (1000 * 60 * 60 * 24));

    // 1. Hesap Yaşı Puanı (Maks 50 Puan)
    if (hesapYasiGun >= 365) skor += 50; // 1 yıldan eski
    else if (hesapYasiGun >= 90) skor += 40; // 3 aydan eski
    else if (hesapYasiGun >= 30) skor += 30; // 1 aydan eski
    else if (hesapYasiGun >= 7) skor += 15;  // 1 haftadan eski
    else if (hesapYasiGun >= 3) skor += 5;   // 3 günden eski

    // 2. Özel Avatar Kontrolü (Maks 25 Puan)
    const ozelAvatarVar = Boolean(member.user?.avatar);
    if (ozelAvatarVar) skor += 25;

    // 3. Kullanıcı Adı / Profil Kalitesi (Maks 15 Puan)
    const username = (member.user?.username || '').toLowerCase();
    // Rastgele harf-sayı yığını değilse
    const rastgeleMi = /^[a-z0-9_]{10,25}$/.test(username) && (username.match(/\d/g) || []).length > 5;
    if (!rastgeleMi) skor += 15;

    // 4. Rozet / Bayrak Kontrolü (Maks 10 Puan)
    if (member.user?.flags && member.user.flags.toArray().length > 0) {
        skor += 10;
    }

    return {
        skor: Math.min(100, Math.max(0, skor)),
        hesapYasiGun,
        ozelAvatarVar
    };
}

/**
 * Yeni katılan üyeyi denetler
 */
async function denetle(member) {
    if (!member || !member.guild || !member.user) return { engellendi: false };
    if (member.user.bot) return { engellendi: false }; // Botlar harici güvenlik kurallarında denetlenir

    await tabloKontrol();

    const guildId = member.guild.id;
    const ayarlar = await db.veriyiGetir(guildId);
    const kalkan = Object.assign(varsayilanAyarlar(), ayarlar.hesap_yasi_kalkani || {});

    if (!kalkan.aktif) return { engellendi: false };

    // Muafiyet Kontrolleri
    if (Array.isArray(kalkan.muaf_kullanicilar) && kalkan.muaf_kullanicilar.includes(member.id)) {
        return { engellendi: false, muaf: true };
    }

    const { skor, hesapYasiGun, ozelAvatarVar } = hesaplaGuvenSkoru(member);
    const minGun = Math.max(1, Number(kalkan.min_gun) || 7);

    let ihlalVar = false;
    let ihlalSebebi = '';

    if (hesapYasiGun < minGun) {
        ihlalVar = true;
        ihlalSebebi = `Hesap yaşı (${hesapYasiGun} gün), sunucu barajının (${minGun} gün) altında.`;
    } else if (kalkan.varsayilan_avatar_engeli && !ozelAvatarVar) {
        ihlalVar = true;
        ihlalSebebi = `Hesapta özel profil fotoğrafı (avatar) bulunmuyor (Varsayılan Discord Avatarı).`;
    }

    if (!ihlalVar) {
        return { engellendi: false, skor, hesapYasiGun };
    }

    // İhlal tespit edildi! Aksiyonu uygula
    const aksiyon = kalkan.aksiyon || 'karantina';
    let uygulandi = false;
    let aksiyonDetay = '';

    // DM Bildirimi (Engellemeden hemen önce)
    if (kalkan.bildirim_dm) {
        try {
            const dmEmbed = new EmbedBuilder()
                .setColor('#f43f5e')
                .setTitle(`${EMOJILER.guvenli_kalkan} Güvenlik Kalkanı: Erişim Kısıtlandı`)
                .setDescription(
                    `**${member.guild.name}** sunucusuna katılımınız güvenlik ve anti-alt kalkanı gereğince sınırlandırılmıştır.\n\n` +
                    `${EMOJILER.Cross_Animated} **Tespit:** ${ihlalSebebi}\n` +
                    `${EMOJILER.mod} **Hesap Yaşınız:** \`${hesapYasiGun} gün\` (Gereken: \`${minGun}+ gün\`)\n` +
                    `${EMOJILER.log_guvenlik} **Güven Skoru:** \`%${skor} / 100\`\n\n` +
                    `Bir yanlışlık olduğunu düşünüyorsanız lütfen sunucu yönetimi veya yetkililerle iletişime geçin.`
                )
                .setFooter({ text: 'Yukiora Monolith Gatekeeper Core' })
                .setTimestamp();

            await member.send({ embeds: [dmEmbed] }).catch(() => null);
        } catch {}
    }

    // Aksiyon İcrası
    try {
        if (aksiyon === 'kick') {
            await member.kick(`[Yukiora Gatekeeper] ${ihlalSebebi}`);
            uygulandi = true;
            aksiyonDetay = 'Sunucudan Atıldı (Kick)';
        } else if (aksiyon === 'ban') {
            await member.ban({ deleteMessageSeconds: 3600, reason: `[Yukiora Gatekeeper] ${ihlalSebebi}` });
            uygulandi = true;
            aksiyonDetay = 'Sunucudan Yasaklandı (Ban)';
        } else if (aksiyon === 'rol_ver' || aksiyon === 'karantina') {
            // Şüpheli / Karantina rolü atama
            let rolId = kalkan.supheli_rol_id;
            if (rolId && member.guild.roles.cache.has(rolId)) {
                await member.roles.add(rolId, `[Yukiora Gatekeeper] ${ihlalSebebi}`);
                uygulandi = true;
                aksiyonDetay = `Şüpheli Rolü Verildi (<@&${rolId}>)`;
            } else {
                // Rol tanımlanmamışsa güvenli varsayılan olarak kullanıcıyı kickle
                await member.kick(`[Yukiora Gatekeeper] Rol atanmadı, güvenli kick uygulandı: ${ihlalSebebi}`).catch(() => null);
                uygulandi = true;
                aksiyonDetay = 'Şüpheli rolü atanmadığı için Sunucudan Atıldı (Kick)';
            }
        }
    } catch (islemErr) {
        console.warn(`[HesapYasiKalkani] Aksiyon uygulanırken hata (${aksiyon}):`, islemErr.message);
        aksiyonDetay = `Aksiyon Hata Aldı: ${islemErr.message}`;
    }

    // Veritabanına Engelleme Kaydı Ekle
    try {
        await db.pool.query(
            `INSERT INTO hesap_yasi_engeller 
            (guild_id, user_id, user_tag, user_avatar, hesap_yasi_gun, guven_skoru, uygulanan_aksiyon, sebep) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                guildId,
                member.id,
                member.user.tag || member.user.username,
                member.user.displayAvatarURL({ extension: 'png', size: 128 }),
                hesapYasiGun,
                skor,
                aksiyon,
                ihlalSebebi
            ]
        );
    } catch (dbErr) {
        console.warn('[HesapYasiKalkani] DB Log kaydı hatası:', dbErr.message);
    }

    // Yetkili Log Kanalına Gönderim
    if (kalkan.log_kanal_id) {
        try {
            const logKanal = await member.guild.channels.fetch(kalkan.log_kanal_id).catch(() => null);
            if (logKanal && logKanal.isTextBased()) {
                const logEmbed = new EmbedBuilder()
                    .setColor('#ef4444')
                    .setTitle(`${EMOJILER.guvenli_kalkan} Şüpheli Hesap Engellendi: Gatekeeper Kalkanı`)
                    .setDescription(
                        `Sunucuya katılan yeni bir hesap güvenlik eşiklerini karşılayamadığı için otomatik olarak engellendi.\n\n` +
                        `${EMOJILER.mod} **Kullanıcı:** <@${member.id}> (\`${member.user.tag}\`)\n` +
                        `${EMOJILER.tac_neon} **Kullanıcı ID:** \`${member.id}\`\n` +
                        `${EMOJILER.log_guvenlik} **Hesap Yaşı:** \`${hesapYasiGun} Gün\` (Kural: \`${minGun}+ Gün\`)\n` +
                        `${EMOJILER.parilti} **Güven Skoru:** \`%${skor} / 100\`\n` +
                        `${EMOJILER.Cross_Animated} **Tespit Nedeni:** ${ihlalSebebi}\n` +
                        `${EMOJILER.checkmark} **Uygulanan Aksiyon:** **${aksiyonDetay}**`
                    )
                    .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
                    .setFooter({ text: 'Yukiora Monolith Gatekeeper • Developer Portal Application Emojileriyle Mühürlendi' })
                    .setTimestamp();

                await logKanal.send({ embeds: [logEmbed] }).catch(() => null);
            }
        } catch (logErr) {
            console.warn('[HesapYasiKalkani] Log kanalına mesaj atılamadı:', logErr.message);
        }
    }

    return {
        engellendi: true,
        skor,
        hesapYasiGun,
        aksiyon,
        ihlalSebebi
    };
}

/**
 * Dashboard için sunucu ayarlarını getir
 */
async function ayarlarıGetir(guildId) {
    await tabloKontrol();
    const ayarlar = await db.veriyiGetir(guildId);
    return Object.assign(varsayilanAyarlar(), ayarlar.hesap_yasi_kalkani || {});
}

/**
 * Dashboard için son engellenen hesapları listele
 */
async function sonEngelleriGetir(guildId, limit = 20) {
    await tabloKontrol();
    try {
        const [rows] = await db.pool.query(
            `SELECT id, user_id, user_tag, user_avatar, hesap_yasi_gun, guven_skoru, uygulanan_aksiyon, sebep, tarih 
             FROM hesap_yasi_engeller 
             WHERE guild_id = ? 
             ORDER BY id DESC LIMIT ?`,
            [String(guildId), Number(limit) || 20]
        );
        return rows || [];
    } catch (err) {
        console.warn('[HesapYasiKalkani] sonEngelleriGetir hatası:', err.message);
        return [];
    }
}

/**
 * Dashboard için ayarları kaydet
 */
async function ayarlariKaydet(guildId, yeniAyarlar) {
    await tabloKontrol();
    const guncel = Object.assign(varsayilanAyarlar(), yeniAyarlar);
    await db.veriyiKaydet(guildId, 'hesap_yasi_kalkani', guncel);
    return guncel;
}

module.exports = {
    denetle,
    hesaplaGuvenSkoru,
    ayarlarıGetir,
    sonEngelleriGetir,
    ayarlariKaydet,
    varsayilanAyarlar
};
