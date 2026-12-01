'use strict';

const { createCanvas, loadImage } = require('@napi-rs/canvas');
const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    AttachmentBuilder
} = require('discord.js');
const db = require('./veritabani.js');
const { ilerlemeHesapla, profilIlerlemesi } = require('./seviyeIlerlemesi.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');
const sansMotoru = require('./sansMotoru.js');
const yanitSozlesmesi = require('./interactionGuvenligi.js');

const PROFIL_KART_TEMALARI = Object.freeze({
    arctic_winter: {
        id: 'arctic_winter',
        ad: 'Arctic Winter 2027',
        aciklama: 'Buz mavisi aurora, kar kristalleri ve buzlu cam',
        bg1: '#060B14',
        bg2: '#0E1B31',
        bg3: '#091222',
        glow1: 'rgba(125, 211, 252, 0.25)',
        glow2: 'rgba(167, 139, 250, 0.22)',
        accent1: '#7DD3FC',
        accent2: '#A78BFA',
        textPrimary: '#F8FAFC',
        textMuted: '#94A3B8',
        cardBg: 'rgba(14, 24, 42, 0.78)',
        tileBg: 'rgba(17, 29, 46, 0.85)',
        border: 'rgba(125, 211, 252, 0.28)',
        embedColor: '#7DD3FC',
        snowflakes: true
    },
    yukiora_amethyst: {
        id: 'yukiora_amethyst',
        ad: 'Yukiora Amethyst',
        aciklama: 'Mor kristal parıltı ve koyu obsidyen cam',
        bg1: '#090614',
        bg2: '#1B1035',
        bg3: '#0E091E',
        glow1: 'rgba(150, 112, 255, 0.30)',
        glow2: 'rgba(236, 72, 153, 0.20)',
        accent1: '#9670FF',
        accent2: '#F472B6',
        textPrimary: '#F8FAFC',
        textMuted: '#A5B4FC',
        cardBg: 'rgba(20, 13, 40, 0.80)',
        tileBg: 'rgba(27, 18, 54, 0.86)',
        border: 'rgba(167, 139, 250, 0.32)',
        embedColor: '#9670FF',
        snowflakes: false
    },
    cyber_neon: {
        id: 'cyber_neon',
        ad: 'Cyber Neon',
        aciklama: 'Siber camgöbeği & neon pembe ızgara ışığı',
        bg1: '#040B14',
        bg2: '#0A1C2E',
        bg3: '#09091B',
        glow1: 'rgba(0, 240, 255, 0.24)',
        glow2: 'rgba(244, 63, 94, 0.22)',
        accent1: '#00F0FF',
        accent2: '#F43F5E',
        textPrimary: '#F0FDFA',
        textMuted: '#7DD3FC',
        cardBg: 'rgba(8, 19, 34, 0.82)',
        tileBg: 'rgba(12, 26, 46, 0.88)',
        border: 'rgba(0, 240, 255, 0.32)',
        embedColor: '#00F0FF',
        snowflakes: false
    },
    imperial_gold: {
        id: 'imperial_gold',
        ad: 'Imperial Gold',
        aciklama: 'Şampanya altın ve koyu antrasit prestij tasarımı',
        bg1: '#0C0A06',
        bg2: '#1F180B',
        bg3: '#120E08',
        glow1: 'rgba(251, 191, 36, 0.24)',
        glow2: 'rgba(245, 158, 11, 0.18)',
        accent1: '#FBBF24',
        accent2: '#F59E0B',
        textPrimary: '#FFFBEB',
        textMuted: '#D6B882',
        cardBg: 'rgba(22, 18, 11, 0.82)',
        tileBg: 'rgba(32, 25, 14, 0.88)',
        border: 'rgba(251, 191, 36, 0.32)',
        embedColor: '#FBBF24',
        snowflakes: false
    },
    sakura_night: {
        id: 'sakura_night',
        ad: 'Sakura Night',
        aciklama: 'Gece çiçeği pembe ve gece mavisi uyumu',
        bg1: '#120814',
        bg2: '#26122B',
        bg3: '#140B1A',
        glow1: 'rgba(244, 114, 182, 0.28)',
        glow2: 'rgba(192, 132, 252, 0.22)',
        accent1: '#F472B6',
        accent2: '#C084FC',
        textPrimary: '#FDF2F8',
        textMuted: '#F5B8D8',
        cardBg: 'rgba(28, 14, 34, 0.80)',
        tileBg: 'rgba(38, 19, 46, 0.86)',
        border: 'rgba(244, 114, 182, 0.32)',
        embedColor: '#F472B6',
        snowflakes: false
    },
    emerald_shadow: {
        id: 'emerald_shadow',
        ad: 'Emerald Shadow',
        aciklama: 'Zümrüt yeşili aurora ve derin gece tonları',
        bg1: '#05120D',
        bg2: '#0B241B',
        bg3: '#071711',
        glow1: 'rgba(52, 211, 153, 0.26)',
        glow2: 'rgba(45, 212, 191, 0.20)',
        accent1: '#34D399',
        accent2: '#2DD4BF',
        textPrimary: '#ECFDF5',
        textMuted: '#86EFAC',
        cardBg: 'rgba(9, 26, 20, 0.82)',
        tileBg: 'rgba(13, 36, 28, 0.88)',
        border: 'rgba(52, 211, 153, 0.32)',
        embedColor: '#34D399',
        snowflakes: false
    }
});

let kartTemaKolonuHazir = false;

async function profilSemasiniHazirla() {
    if (kartTemaKolonuHazir) return;
    try {
        const [cols] = await db.pool.query("SHOW COLUMNS FROM kullanici_profil LIKE 'kart_tema'");
        if (!cols || cols.length === 0) {
            await db.pool.query("ALTER TABLE kullanici_profil ADD COLUMN kart_tema VARCHAR(48) DEFAULT 'arctic_winter'");
        }
        kartTemaKolonuHazir = true;
    } catch (err) {
        console.warn('[ProfilKartMotoru] Şema kontrol uyarısı:', err.message);
    }
}

async function avatarBufferGetir(url) {
    if (!url) return null;
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) return null;
        return Buffer.from(await res.arrayBuffer());
    } catch {
        return null;
    }
}

function metniKisalt(ctx, text, maxWidth) {
    const clean = String(text || '').replace(/[\r\n]+/g, ' ').trim();
    if (!clean) return '';
    if (ctx.measureText(clean).width <= maxWidth) return clean;
    let lo = 0;
    let hi = clean.length;
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (ctx.measureText(clean.slice(0, mid) + '...').width <= maxWidth) lo = mid;
        else hi = mid - 1;
    }
    return clean.slice(0, lo) + '...';
}

function prestijUnvaniBul(level) {
    if (level >= 100) return 'Ölümsüz Mitolojik Efendi';
    if (level >= 75) return 'Ulu Konsey Lideri';
    if (level >= 50) return 'Efsanevi Master';
    if (level >= 30) return 'Grandmaster';
    if (level >= 20) return 'Elit Şampiyon';
    if (level >= 10) return 'Kıdemli Şövalye';
    if (level >= 5) return 'Cesur Savaşçı';
    return 'Yukiora Üyesi';
}

async function profilKartiCiz({
    temaId = 'arctic_winter',
    isim = 'Yukiora Üyesi',
    kullaniciAdi = 'kullanici',
    avatarUrl = null,
    level = 1,
    chatLevel = 1,
    sesLevel = 1,
    currentLevelXp = 0,
    requiredLevelXp = 100,
    progressRatio = 0,
    sira = 0,
    bakiye = 0,
    esyaSayisi = 0,
    envanterLimiti = 15,
    evlilikDurumu = 'Bekar',
    dogumGunu = 'Belirtilmedi',
    biyografi = null,
    sansCarpan = null
}) {
    const t = PROFIL_KART_TEMALARI[temaId] || PROFIL_KART_TEMALARI.arctic_winter;
    const W = 1040;
    const H = 400;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // 1. Arka Plan Gradyan
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, t.bg1);
    bg.addColorStop(0.55, t.bg2);
    bg.addColorStop(1, t.bg3);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. Ambient Glow Katmanları
    const g1 = ctx.createRadialGradient(170, 120, 10, 170, 120, 320);
    g1.addColorStop(0, t.glow1);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(880, 290, 20, 880, 290, 360);
    g2.addColorStop(0, t.glow2);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Dekoratif kar / yıldız tanecikleri
    ctx.save();
    for (let idx = 0; idx < 28; idx++) {
        const px = ((idx * 173) % (W - 40)) + 20;
        const py = ((idx * 97) % (H - 40)) + 20;
        const r = t.snowflakes ? ((idx % 3) + 1.1) : ((idx % 2) + 0.8);
        ctx.globalAlpha = t.snowflakes ? 0.25 : 0.14;
        ctx.fillStyle = idx % 2 === 0 ? t.accent1 : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // 3. Ana Cam Kart Yüzeyi
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(18, 18, W - 36, H - 36, 22);
    ctx.fillStyle = t.cardBg;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = t.border;
    ctx.stroke();
    ctx.restore();

    // Üst ince vurgu şeridi
    const ribbon = ctx.createLinearGradient(50, 18, W - 50, 18);
    ribbon.addColorStop(0, 'rgba(0,0,0,0)');
    ribbon.addColorStop(0.25, t.accent1);
    ribbon.addColorStop(0.75, t.accent2);
    ribbon.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ribbon;
    ctx.fillRect(80, 18, W - 160, 3);

    // 4. Avatar & Parlayan Halka
    const avX = 50;
    const avY = 48;
    const avSize = 148;
    const cx = avX + avSize / 2;
    const cy = avY + avSize / 2;

    ctx.save();
    const ring = ctx.createLinearGradient(avX, avY, avX + avSize, avY + avSize);
    ring.addColorStop(0, t.accent1);
    ring.addColorStop(1, t.accent2);
    ctx.beginPath();
    ctx.arc(cx, cy, avSize / 2 + 5, 0, Math.PI * 2);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = ring;
    ctx.shadowColor = t.accent1;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, avSize / 2, 0, Math.PI * 2);
    ctx.clip();

    let avImg = null;
    const buf = await avatarBufferGetir(avatarUrl);
    if (buf) {
        try { avImg = await loadImage(buf); } catch {}
    }
    if (avImg) {
        ctx.drawImage(avImg, avX, avY, avSize, avSize);
    } else {
        ctx.fillStyle = t.tileBg;
        ctx.fillRect(avX, avY, avSize, avSize);
        ctx.fillStyle = t.accent1;
        ctx.font = 'bold 56px Sans';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(isim || 'Y').slice(0, 1).toUpperCase(), cx, cy);
    }
    ctx.restore();

    // 5. Sağ Üst Tema & Sıra Rozetleri
    const siraEtiketi = sira > 0 ? `#${sira}` : 'ÜYE';
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(W - 210, 42, 162, 34, 10);
    ctx.fillStyle = t.tileBg;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = t.border;
    ctx.stroke();
    ctx.fillStyle = t.accent1;
    ctx.font = 'bold 15px Sans';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${t.ad.toUpperCase()}`, W - 129, 59);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(W - 314, 42, 92, 34, 10);
    ctx.fillStyle = t.tileBg;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = t.border;
    ctx.stroke();
    ctx.fillStyle = t.accent2;
    ctx.font = 'bold 16px Sans';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Sıra ${siraEtiketi}`, W - 268, 59);
    ctx.restore();

    // 6. Kullanıcı İsmi, Kullanıcı Adı, Unvan & Biyografi
    const infoX = 228;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = t.textPrimary;
    ctx.font = 'bold 34px Sans';
    ctx.fillText(metniKisalt(ctx, isim, 470), infoX, 82);

    ctx.fillStyle = t.textMuted;
    ctx.font = '18px Sans';
    const altBilgi = `@${kullaniciAdi}  •  ${prestijUnvaniBul(level)}`;
    ctx.fillText(metniKisalt(ctx, altBilgi, 730), infoX, 112);

    const bioText = biyografi
        ? `"${biyografi}"`
        : 'Biyografi eklenmedi — .biyografi komutu veya aşağıdaki butonla özelleştir';
    ctx.fillStyle = biyografi ? t.textPrimary : t.textMuted;
    ctx.font = biyografi ? 'italic 17px Sans' : '15px Sans';
    ctx.fillText(metniKisalt(ctx, bioText, 750), infoX, 144);

    // 7. Seviye & XP İlerleme Çubuğu
    const barX = infoX;
    const barY = 186;
    const barW = 760;
    const barH = 18;
    const pct = Math.max(0, Math.min(1, Number(progressRatio) || 0));

    ctx.fillStyle = t.textPrimary;
    ctx.font = 'bold 17px Sans';
    ctx.fillText(`Seviye ${level}`, barX, 176);

    ctx.fillStyle = t.textMuted;
    ctx.font = '15px Sans';
    ctx.textAlign = 'right';
    ctx.fillText(`${Number(currentLevelXp).toLocaleString('tr-TR')} / ${Number(requiredLevelXp).toLocaleString('tr-TR')} XP (%${Math.floor(pct * 100)})`, barX + barW, 176);
    ctx.textAlign = 'left';

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 9);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    if (pct > 0) {
        const fillW = Math.max(18, Math.round(barW * pct));
        const barGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
        barGrad.addColorStop(0, t.accent1);
        barGrad.addColorStop(1, t.accent2);
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, 9);
        ctx.fillStyle = barGrad;
        ctx.fill();
    }
    ctx.restore();

    // 8. Alt 4 İstatistik Kartı
    const tiles = [
        {
            baslik: 'BAKİYE & VARLIK',
            deger: `${Number(bakiye || 0).toLocaleString('tr-TR')} USDT`,
            alt: `Çanta: ${esyaSayisi} / ${envanterLimiti} Eşya`
        },
        {
            baslik: 'CHAT & SES SEVİYE',
            deger: `Chat Lv.${chatLevel} • Ses Lv.${sesLevel}`,
            alt: sansCarpan ? `Şans Takviyesi: ${sansCarpan}x Aktif` : 'Detaylar için .rank'
        },
        {
            baslik: 'İLİŞKİ DURUMU',
            deger: evlilikDurumu,
            alt: 'Sosyal Profil & Evlilik'
        },
        {
            baslik: 'DOĞUM GÜNÜ',
            deger: dogumGunu,
            alt: 'Yukiora Edition 2027'
        }
    ];

    const tileY = 238;
    const tileH = 114;
    const gap = 16;
    const tileW = Math.floor((W - 88 - gap * 3) / 4);

    tiles.forEach((tile, i) => {
        const tx = 44 + i * (tileW + gap);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(tx, tileY, tileW, tileH, 14);
        ctx.fillStyle = t.tileBg;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = t.border;
        ctx.stroke();

        ctx.fillStyle = t.accent1;
        ctx.font = 'bold 12px Sans';
        ctx.fillText(tile.baslik, tx + 14, tileY + 28);

        ctx.fillStyle = t.textPrimary;
        ctx.font = 'bold 19px Sans';
        ctx.fillText(metniKisalt(ctx, tile.deger, tileW - 28), tx + 14, tileY + 62);

        ctx.fillStyle = t.textMuted;
        ctx.font = '13px Sans';
        ctx.fillText(metniKisalt(ctx, tile.alt, tileW - 28), tx + 14, tileY + 92);
        ctx.restore();
    });

    return await canvas.encode('png');
}

async function profilKartiMesajiOlustur(guild, clientUser, hedef, goruntuleyenId, overrideTema = null) {
    await profilSemasiniHazirla();

    const [
        [seviyeVerisi],
        [ekonomiVerisi],
        [evlilikDb],
        [profilDb],
        [envanterVerisi],
        [rankRows],
        kullaniciSansi
    ] = await Promise.all([
        db.pool.query('SELECT xp, level, chat_xp, chat_level, ses_xp, ses_level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?', [guild.id, hedef.id]),
        db.pool.query('SELECT bakiye, envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guild.id, hedef.id]),
        db.pool.query('SELECT partner_id, yuzuk FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [guild.id, hedef.id]),
        db.pool.query('SELECT biyografi, dogum_gunu, kart_tema FROM kullanici_profil WHERE guild_id = ? AND user_id = ?', [guild.id, hedef.id]),
        db.pool.query('SELECT SUM(miktar) as toplam FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?', [guild.id, hedef.id]),
        db.pool.query(
            `SELECT sira FROM (SELECT user_id, ROW_NUMBER() OVER (ORDER BY level DESC, xp DESC, user_id ASC) AS sira FROM seviye_sistemi WHERE guild_id = ?) AS s WHERE user_id = ? LIMIT 1`,
            [guild.id, hedef.id]
        ),
        sansMotoru.kullaniciSansiGetir(guild.id, hedef.id)
    ]);

    const ayarlar = await db.veriyiGetir(guild.id).catch(() => null);
    const ozelEsikler = ayarlar?.seviye?.oduller || null;

    const xp = seviyeVerisi[0]?.xp ?? 0;
    const level = seviyeVerisi[0]?.level ?? 1;
    const chatLevel = seviyeVerisi[0]?.chat_level ?? 1;
    const sesLevel = seviyeVerisi[0]?.ses_level ?? 1;
    const progress = ilerlemeHesapla(xp, level, ozelEsikler, 'genel');

    const bakiye = ekonomiVerisi[0]?.bakiye ?? 0;
    const envanterLimiti = ekonomiVerisi[0]?.envanter_limiti ?? 15;
    const esyaSayisi = envanterVerisi[0]?.toplam ?? 0;
    const sira = Number(rankRows[0]?.sira || 0);

    const temaKey = (overrideTema && PROFIL_KART_TEMALARI[overrideTema])
        ? overrideTema
        : (PROFIL_KART_TEMALARI[profilDb[0]?.kart_tema] ? profilDb[0].kart_tema : 'arctic_winter');
    const temaObj = PROFIL_KART_TEMALARI[temaKey];

    let evlilikCanvas = 'Bekar';
    let evlilikEmbed = `${EMOJILER.kirik_kalp} Bekar`;
    if (evlilikDb.length > 0) {
        const partnerId = evlilikDb[0].partner_id;
        const partnerMember = guild.members?.cache?.get(partnerId);
        const partnerAd = partnerMember?.displayName || partnerMember?.user?.username || 'Sevgili';
        evlilikCanvas = `Evli: ${partnerAd}`;
        evlilikEmbed = `${EMOJILER.yuzuk} <@${partnerId}> ile evli`;
    }

    const dogumGunu = profilDb[0]?.dogum_gunu || 'Belirtilmedi';
    const biyografi = profilDb[0]?.biyografi || null;
    const memberObj = guild.members?.cache?.get(hedef.id);
    const gorunenIsim = memberObj?.displayName || hedef.globalName || hedef.username;
    const avatarUrl = hedef.displayAvatarURL?.({ extension: 'png', size: 256 }) || null;

    const pngBuffer = await profilKartiCiz({
        temaId: temaKey,
        isim: gorunenIsim,
        kullaniciAdi: hedef.username,
        avatarUrl,
        level: progress.level,
        chatLevel,
        sesLevel,
        currentLevelXp: progress.currentLevelXp,
        requiredLevelXp: progress.requiredLevelXp,
        progressRatio: progress.progressRatio,
        sira,
        bakiye,
        esyaSayisi,
        envanterLimiti,
        evlilikDurumu: evlilikCanvas,
        dogumGunu,
        biyografi,
        sansCarpan: kullaniciSansi?.aktif ? kullaniciSansi.carpan : null
    });

    const attachment = new AttachmentBuilder(pngBuffer, { name: 'yukiora-profil.png' });

    const bioSatiri = biyografi ? `> ${EMOJILER.dev} *"${biyografi}"*\n\n` : '';
    const fields = [
        { name: `${EMOJILER.cuzdan} Varlık & Kasa`, value: `**Bakiye:** ${EMOJILER.usdt} \`${Number(bakiye).toLocaleString('tr-TR')}\` USDT\n**Çanta:** \`${esyaSayisi} / ${envanterLimiti}\``, inline: true },
        { name: `${EMOJILER.mavi_ates} Seviye & Kart`, value: `${profilIlerlemesi(xp, level)}\n**Aktif Kart:** \`${temaObj.ad}\``, inline: true },
        { name: `${EMOJILER.yuzuk} İlişki & Doğum Günü`, value: `**Durum:** ${evlilikEmbed}\n**Doğum Günü:** ${EMOJILER.pasta} \`${dogumGunu}\``, inline: true }
    ];

    if (kullaniciSansi?.aktif) {
        const durumIkonu = kullaniciSansi.tur === 'sinirsiz' ? EMOJILER.sonsuzluk : EMOJILER.sure;
        const durumMetni = kullaniciSansi.tur === 'sinirsiz' ? 'Sınırsız / Kalıcı' : `${Math.ceil(kullaniciSansi.kalanMs / 60000)} dk kaldı`;
        fields.push({
            name: `${EMOJILER.sans} Aktif Şans Takviyesi`,
            value: `\`${kullaniciSansi.carpan}x Şans\` (${durumIkonu} \`${durumMetni}\`)`,
            inline: false
        });
    }

    const embed = new EmbedBuilder()
        .setColor(temaObj.embedColor)
        .setAuthor({ name: `${gorunenIsim} • Özel Profil Kartı`, iconURL: hedef.displayAvatarURL({ dynamic: true }) })
        .setDescription(`### ${EMOJILER.owner_holographic} **${gorunenIsim}**\n${bioSatiri}`)
        .addFields(fields)
        .setImage('attachment://yukiora-profil.png')
        .setFooter({ text: `Yukiora Tech • Tema: ${temaObj.ad}`, iconURL: clientUser?.displayAvatarURL?.() || undefined })
        .setTimestamp();

    const components = [];
    if (String(goruntuleyenId) === String(hedef.id)) {
        const temaMenu = new StringSelectMenuBuilder()
            .setCustomId(`profil_kart_tema:${hedef.id}`)
            .setPlaceholder(`🎨 Özel Profil Kartı Teması (${temaObj.ad})`)
            .addOptions(
                Object.values(PROFIL_KART_TEMALARI).map(th => ({
                    label: th.ad,
                    description: th.aciklama.slice(0, 90),
                    value: th.id,
                    default: th.id === temaKey
                }))
            );
        components.push(new ActionRowBuilder().addComponents(temaMenu));

        components.push(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`profil_bio_ac:${hedef.id}`)
                    .setLabel('Biyografi Düzenle')
                    .setEmoji(btnEmoji(EMOJILER.log_etiket || '📝'))
                    .setStyle(ButtonStyle.Secondary)
            )
        );
    }

    return { embeds: [embed], files: [attachment], components };
}

async function profilEtkilesiminiIsle(interaction) {
    if (!interaction.guild || !interaction.member) return;
    const customId = String(interaction.customId || '');
    const parts = customId.split(':');
    const action = parts[0];
    const ownerId = parts[1];

    if (ownerId && String(ownerId) !== String(interaction.user.id)) {
        return await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Yalnızca kendi profil kartınızı özelleştirebilirsiniz.`,
            flags: 64
        });
    }

    if (action === 'profil_kart_tema' && interaction.isStringSelectMenu()) {
        const secilenTema = interaction.values?.[0];
        if (!PROFIL_KART_TEMALARI[secilenTema]) return;

        await profilSemasiniHazirla();
        await db.pool.query(
            `INSERT INTO kullanici_profil (guild_id, user_id, kart_tema)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE kart_tema = VALUES(kart_tema)`,
            [interaction.guild.id, interaction.user.id, secilenTema]
        );

        const payload = await profilKartiMesajiOlustur(
            interaction.guild,
            interaction.client.user,
            interaction.user,
            interaction.user.id,
            secilenTema
        );
        return await yanitSozlesmesi.yanitiDuzenle(interaction, payload);
    }

    if (action === 'profil_bio_ac' && interaction.isButton()) {
        const modal = new ModalBuilder()
            .setCustomId(`profil_bio_modal:${interaction.user.id}`)
            .setTitle('Profil Biyografini Düzenle');

        const input = new TextInputBuilder()
            .setCustomId('profil_bio_metin')
            .setLabel('Yeni Biyografi Sözü (Maks. 200 Karakter)')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Kendini tanıtan kısa bir söz yaz...')
            .setRequired(true)
            .setMinLength(2)
            .setMaxLength(200);

        modal.addComponents(new ActionRowBuilder().addComponents(input));
        return await interaction.showModal(modal);
    }

    if (action === 'profil_bio_modal' && interaction.isModalSubmit()) {
        const yeniBio = interaction.fields.getTextInputValue('profil_bio_metin')?.trim().slice(0, 200);
        await profilSemasiniHazirla();
        await db.pool.query(
            `INSERT INTO kullanici_profil (guild_id, user_id, biyografi)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE biyografi = VALUES(biyografi)`,
            [interaction.guild.id, interaction.user.id, yeniBio]
        );

        return await yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} Biyografiniz güncellendi! Yeni halini görmek için \`.profil\` yazabilirsin.\n> *"${yeniBio}"*`
        });
    }
}

module.exports = {
    PROFIL_KART_TEMALARI,
    profilSemasiniHazirla,
    profilKartiCiz,
    profilKartiMesajiOlustur,
    profilEtkilesiminiIsle
};
