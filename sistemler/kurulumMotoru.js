'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionFlagsBits
} = require('discord.js');
const db = require('./veritabani.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');
const { yoneticiMi, erisimRedMesaji } = require('./yonetimYetkisi.js');
const yanitSozlesmesi = require('./interactionGuvenligi.js');

function safeBtn(customId, label, emojiKey, style = ButtonStyle.Primary) {
    const btn = new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);
    const em = btnEmoji(emojiKey);
    if (em) {
        try {
            btn.setEmoji(em);
        } catch {
            // Güvenli pas geç
        }
    }
    return btn;
}

function haritaSarmala(mapOrCol) {
    if (!mapOrCol) mapOrCol = new Map();
    if (typeof mapOrCol.filter !== 'function') {
        mapOrCol.filter = function(fn) {
            const res = new Map();
            for (const [k, v] of this.entries()) {
                if (fn(v, k, this)) res.set(k, v);
            }
            return haritaSarmala(res);
        };
    }
    if (typeof mapOrCol.find !== 'function') {
        mapOrCol.find = function(fn) {
            for (const [k, v] of this.entries()) {
                if (fn(v, k, this)) return v;
            }
            return undefined;
        };
    }
    return mapOrCol;
}

async function kanallariAl(guild) {
    if (!guild?.channels) return haritaSarmala(new Map());
    try {
        const fetched = await guild.channels.fetch();
        if (fetched && typeof fetched.get === 'function') return haritaSarmala(fetched);
        if (guild.channels.cache && typeof guild.channels.cache.get === 'function') return haritaSarmala(guild.channels.cache);
        return haritaSarmala(new Map());
    } catch {
        return haritaSarmala(guild.channels.cache || new Map());
    }
}

/**
 * Mükerrer kategorileri deduplicate ederek ana kategoriyi döndürür
 */
async function kategoriTeminEt(guild, varsayilanAd, aramaKelimeleri, izinler) {
    const kanallar = await kanallariAl(guild);
    const eslesenKategoriler = [...kanallar.filter(c =>
        c && c.type === ChannelType.GuildCategory &&
        aramaKelimeleri.some(kelime => c.name.toLowerCase().includes(kelime.toLowerCase()))
    ).values()];

    let anaKategori = null;
    if (eslesenKategoriler.length > 0) {
        anaKategori = eslesenKategoriler[0];
        // Birden fazla kopya varsa (kullanıcının SS'lerindeki durum gibi duplicate açılmışsa)
        if (eslesenKategoriler.length > 1) {
            for (let i = 1; i < eslesenKategoriler.length; i++) {
                const kopya = eslesenKategoriler[i];
                const cocuklar = kanallar.filter(ch => ch && ch.parentId === kopya.id);
                for (const [, ch] of cocuklar) {
                    const anaKategorideVarMi = kanallar.find(c =>
                        c && c.parentId === anaKategori.id &&
                        c.name.toLowerCase().trim() === ch.name.toLowerCase().trim()
                    );
                    if (anaKategorideVarMi) {
                        await ch.delete('Yukiora Kurulum: Mükerrer kanal temizliği').catch(() => null);
                    } else {
                        await ch.setParent(anaKategori.id, { lockPermissions: false }).catch(() => null);
                    }
                }
                await kopya.delete('Yukiora Kurulum: Mükerrer kategori temizliği').catch(() => null);
            }
        }
    } else {
        anaKategori = await guild.channels.create({
            name: varsayilanAd,
            type: ChannelType.GuildCategory,
            permissionOverwrites: izinler
        });
    }
    return anaKategori;
}

/**
 * Belirtilen kategorideki kanalı deduplicate ederek temin eder
 */
async function kanalTeminEt(guild, kategoriId, veri) {
    const kanallar = await kanallariAl(guild);
    const eslesenler = [...kanallar.filter(c =>
        c && c.parentId === kategoriId &&
        (c.name.toLowerCase() === veri.ad.toLowerCase() || (veri.key && c.name.toLowerCase().includes(veri.key.toLowerCase())))
    ).values()];

    let anaKanal = null;
    if (eslesenler.length > 0) {
        anaKanal = eslesenler[0];
        if (eslesenler.length > 1) {
            for (let i = 1; i < eslesenler.length; i++) {
                await eslesenler[i].delete('Yukiora Kurulum: Mükerrer kanal temizliği').catch(() => null);
            }
        }
    } else {
        anaKanal = await guild.channels.create({
            name: veri.ad,
            type: veri.type || ChannelType.GuildText,
            parent: kategoriId,
            topic: veri.konu || undefined,
            permissionOverwrites: veri.permissionOverwrites
        });

        if (typeof veri.mesajGonder === 'function') {
            await veri.mesajGonder(anaKanal).catch(() => null);
        }
    }
    return anaKanal;
}

/**
 * Ana Kurulum Hub Menüsünü Oluşturur
 */
function anaMenu(guild, ayarlar) {
    const embed = new EmbedBuilder()
        .setColor('#6366F1')
        .setTitle(`${EMOJILER.sihirbaz} Yukiora Sistem ve Altyapı Kurulum Merkezi`)
        .setDescription(
            `Sunucunuzun tüm çekirdek sistemlerini, log kanallarını, güvenlik kalkanını, bilet merkezini ve özel ses odalarını **tek tıkla** otomatik olarak yapılandırabilirsiniz.\n\n` +
            `### ${EMOJILER.kurulum} Hazır Kurulum Modülleri\n` +
            `• ${EMOJILER.log_mod} **Log Kanalları (\`.logkur\`):** ${EMOJILER.klasor} \`LOGLAR & DENETİM\` kategorisi altında 7 özel log kanalını oluşturur, izinleri gizler ve veritabanına bağlar.\n` +
            `• ${EMOJILER.ticket} **Bilet Sistemi (\`.ticketkur\`):** ${EMOJILER.klasor} \`DESTEK & ÇÖZÜM MERKEZİ\` kategorisini, \`Destek Ekibi\` rolünü ve interaktif talep panelini kurar.\n` +
            `• ${EMOJILER.kalkan} **Güvenlik & Karantina (\`.guvenlikkur\`):** ${EMOJILER.klasor} \`GÜVENLİK & KORUMA\` kategorisini, Karantina rolünü ve Honeypot bot tuzağını kurar.\n` +
            `• ${EMOJILER.uyeler} **Topluluk & Otorol (\`.sistemkur\`):** ${EMOJILER.klasor} \`TOPLULUK & KAYIT\` kategorisini, hoş geldin kanalını ve otomatik rolleri yapılandırır.\n` +
            `• ${EMOJILER.ses_kulaklik} **Özel Ses Odaları (JTC - \`.ozeloda\`):** ${EMOJILER.ses_kulaklik} \`ÖZEL SES ODALARI\` kategorisi ve \`[+] Oda Oluştur\` kanalını kurar; tıklandığında anında adınıza özel oda açar.\n` +
            `• ${EMOJILER.sihirbaz} **Tam Otomatik Kurulum:** Yukarıdaki tüm sistemleri sırayla tek tıkla eksiksiz kurar!\n\n` +
            `*(Aşağıdaki butonları kullanarak dilediğiniz kurulumu başlatabilir, çift/fazlalık kanalları temizleyebilirsiniz.)*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const row1 = new ActionRowBuilder().addComponents(
        safeBtn('kurulum_log', 'Log Kanallarını Kur', EMOJILER.log_mod, ButtonStyle.Primary),
        safeBtn('kurulum_ticket', 'Bilet Sistemini Kur', EMOJILER.ticket, ButtonStyle.Primary),
        safeBtn('kurulum_guvenlik', 'Güvenlik & Karantina', EMOJILER.kalkan, ButtonStyle.Primary),
        safeBtn('kurulum_sistem', 'Otorol & Topluluk', EMOJILER.uyeler, ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        safeBtn('kurulum_hepsi', 'Tam Otomatik Kurulum (Hepsi)', EMOJILER.sihirbaz, ButtonStyle.Success),
        safeBtn('kurulum_ozeloda', 'Özel Oda (JTC) Kur', EMOJILER.ses_kulaklik, ButtonStyle.Primary),
        safeBtn('kurulum_rapor', 'Sistem Durum Raporu', EMOJILER.pin, ButtonStyle.Secondary)
    );

    const components = [row1, row2];
    const logVarMi = Boolean(ayarlar?.kurulum_log_kanallari?.kanalIds?.length || ayarlar?.log_kanallari?.moderasyon?.ban || ayarlar?.kurulum_kayitlari?.log);
    if (logVarMi) {
        const row3 = new ActionRowBuilder().addComponents(
            safeBtn('kurulum_log_sil', 'Log Kanallarını Sil', EMOJILER.ret, ButtonStyle.Danger),
            safeBtn('kurulum_cift_temizle', 'Çift / Fazla Kanalları Temizle', EMOJILER.cop, ButtonStyle.Secondary)
        );
        components.push(row3);
    }

    return { embeds: [embed], components };
}

/**
 * Log Kanallarını ve Kategorisini Otomatik Olarak Kurar (Deduplicate Korumalı)
 */
async function otomatikLoglariKur(guild) {
    const ayarlar = await db.veriyiGetir(guild.id);
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    // 1. Kategori Kontrolü / Oluşturma / Deduplicate
    const kategori = await kategoriTeminEt(
        guild,
        'LOGLAR & DENETİM',
        ['loglar', 'denetim'],
        [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageChannels]
            }
        ]
    );

    // 2. 7 Temel Log Kanalını Deduplicate ile Oluşturma
    const logKanalListesi = [
        {
            key: 'mod',
            ad: 'mod-log',
            konu: 'Yukiora Moderasyon, ban, kick ve ceza denetim kayıtları',
            emoji: EMOJILER.log_mod,
            baslik: 'Moderasyon Denetim Kayıtları Başlatıldı',
            aciklama: 'Bu kanal üzerinden sunucuda uygulanan tüm ban, kick, timeout ve uyarı işlemleri anlık olarak kayıt altına alınmaktadır.'
        },
        {
            key: 'mesaj',
            ad: 'mesaj-log',
            konu: 'Yukiora Silinen ve düzenlenen mesaj kayıtları',
            emoji: EMOJILER.log_mesaj,
            baslik: 'Mesaj Hareketleri & Değişiklik Kayıtları Aktif',
            aciklama: 'Bu kanal üzerinden silinen veya içeriği değiştirilen mesajlar orijinal halleriyle arşivlenir.'
        },
        {
            key: 'ses',
            ad: 'ses-log',
            konu: 'Yukiora Ses odası katılım, ayrılma ve taşınma kayıtları',
            emoji: EMOJILER.log_ses,
            baslik: 'Ses Odaları Aktivite Takibi Aktif',
            aciklama: 'Bu kanal üzerinden kullanıcıların ses kanallarına girişi, çıkışı ve taşınma hareketleri listelenir.'
        },
        {
            key: 'giris',
            ad: 'giris-cikis',
            konu: 'Yukiora Üye katılım, ayrılma ve profil güncellemeleri',
            emoji: EMOJILER.log_giris,
            baslik: 'Üye Katılım & Ayrılma Kayıtları Aktif',
            aciklama: 'Sunucuya katılan yeni üyeler ve ayrılan kullanıcıların profil kayıtları bu kanalda raporlanır.'
        },
        {
            key: 'guvenlik',
            ad: 'guvenlik-log',
            konu: 'Yukiora Güvenlik duvarı, anti-nuke ve rol-kanal olayları',
            emoji: EMOJILER.log_guvenlik,
            baslik: 'Güvenlik Duvarı, Karantina & Anti-Nuke Takibi Aktif',
            aciklama: 'Yetkisiz rol/kanal silme girişimleri, honeypot tuzakları ve güvenlik alarmları burada belgelenir.'
        },
        {
            key: 'ekonomi',
            ad: 'ekonomi-log',
            konu: 'Yukiora Borsa, transfer ve finansal işlemler',
            emoji: EMOJILER.log_ekonomi,
            baslik: 'Finansal İşlemler & Kripto Transfer Kayıtları Aktif',
            aciklama: 'Para transferleri, borsa al-sat hareketleri ve yüksek bahisli oyun işlemleri burada denetlenir.'
        },
        {
            key: 'partner',
            ad: 'partner-log',
            konu: 'Yukiora Partnerlik ve sunucu ittifak kayıtları',
            emoji: EMOJILER.log_partner,
            baslik: 'Partnerlik & İttifak Kayıtları Aktif',
            aciklama: 'Sunucular arası ittifak ve onaylanan partnerlik metinleri bu kanalda arşivlenir.'
        }
    ];

    const olusturulanKanallar = {};

    for (const item of logKanalListesi) {
        const kanal = await kanalTeminEt(guild, kategori.id, {
            ad: item.ad,
            key: item.key,
            konu: item.konu,
            type: ChannelType.GuildText,
            permissionOverwrites: [
                {
                    id: guild.roles.everyone.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: botId,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]
                }
            ],
            mesajGonder: async (ch) => {
                const baslangicEmbed = new EmbedBuilder()
                    .setColor('#6366F1')
                    .setTitle(`${item.emoji} ${item.baslik}`)
                    .setDescription(`${item.aciklama}\n\n*Kanal Otomatik Olarak Yapılandırıldı ve Koruma Altına Alındı.*`)
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();
                await ch.send({ embeds: [baslangicEmbed] }).catch(() => null);
            }
        });
        olusturulanKanallar[item.key] = kanal;
    }

    // 3. Veritabanını Güncelle
    ayarlar.log_kanallari = ayarlar.log_kanallari || {};
    ayarlar.log_kanallari.moderasyon = {
        ban: olusturulanKanallar.mod?.id || null,
        kick: olusturulanKanallar.mod?.id || null,
        mute: olusturulanKanallar.mod?.id || null,
        jail: olusturulanKanallar.mod?.id || null,
        kamusal_duyuru: olusturulanKanallar.mod?.id || null
    };
    ayarlar.log_kanallari.uye = {
        giris_cikis: olusturulanKanallar.giris?.id || null,
        rol_guncelleme: olusturulanKanallar.mod?.id || null,
        isim_guncelleme: olusturulanKanallar.giris?.id || null
    };
    ayarlar.log_kanallari.mesaj = {
        silinen: olusturulanKanallar.mesaj?.id || null,
        duzenlenen: olusturulanKanallar.mesaj?.id || null,
        toplu_silinen: olusturulanKanallar.mesaj?.id || null
    };
    ayarlar.log_kanallari.ses = {
        giris_cikis: olusturulanKanallar.ses?.id || null,
        tasinma_atilma: olusturulanKanallar.ses?.id || null,
        kamera_yayin: olusturulanKanallar.ses?.id || null
    };
    ayarlar.log_kanallari.sunucu = {
        rol_olustur_sil: olusturulanKanallar.guvenlik?.id || null,
        kanal_olustur_sil: olusturulanKanallar.guvenlik?.id || null,
        emoji_olaylari: olusturulanKanallar.guvenlik?.id || null
    };
    ayarlar.log_kanallari.ekonomi = {
        islemler: olusturulanKanallar.ekonomi?.id || null
    };

    ayarlar.partner = ayarlar.partner || {};
    ayarlar.partner.kanallar = ayarlar.partner.kanallar || {};
    ayarlar.partner.kanallar.log = olusturulanKanallar.partner?.id || null;

    const gecerliKanalIds = Object.values(olusturulanKanallar).filter(Boolean).map(c => c.id);

    ayarlar.kurulum_log_kanallari = {
        kategoriId: kategori.id,
        kanalIds: gecerliKanalIds,
        tarih: Date.now()
    };

    ayarlar.kurulum_kayitlari = ayarlar.kurulum_kayitlari || {};
    ayarlar.kurulum_kayitlari.log = {
        kategoriId: kategori.id,
        kanalIds: gecerliKanalIds
    };

    await db.ayarlariGuncelle(guild.id, guncel => {
        Object.assign(guncel, ayarlar);
    });

    const embed = new EmbedBuilder()
        .setColor('#2ECC71')
        .setTitle(`${EMOJILER.onay} Log Kanalları Başarıyla Kuruldu!`)
        .setDescription(
            `\`${kategori.name}\` kategorisi oluşturuldu ve 7 adet özel log kanalı izinleri kilitlenerek aktif edildi:\n\n` +
            `• ${EMOJILER.log_mod} **Moderasyon:** <#${olusturulanKanallar.mod?.id || ''}>\n` +
            `• ${EMOJILER.log_mesaj} **Mesaj Logu:** <#${olusturulanKanallar.mesaj?.id || ''}>\n` +
            `• ${EMOJILER.log_ses} **Ses Logu:** <#${olusturulanKanallar.ses?.id || ''}>\n` +
            `• ${EMOJILER.log_giris} **Giriş-Çıkış:** <#${olusturulanKanallar.giris?.id || ''}>\n` +
            `• ${EMOJILER.log_guvenlik} **Güvenlik & Kalkan:** <#${olusturulanKanallar.guvenlik?.id || ''}>\n` +
            `• ${EMOJILER.log_ekonomi} **Ekonomi & Kripto:** <#${olusturulanKanallar.ekonomi?.id || ''}>\n` +
            `• ${EMOJILER.log_partner} **Partnerlik Logu:** <#${olusturulanKanallar.partner?.id || ''}>\n\n` +
            `${EMOJILER.pin} *Tüm olaylar otomatik olarak bu kanallara yönlendirilmeye başlanmıştır.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [] };
}

/**
 * Kurulan Log Kanallarını ve Kategorisini Temizler / Siler (Kapsamlı ve Güvenlik/Giriş-Çıkış Dahil)
 */
async function otomatikLoglariSil(guild) {
    const ayarlar = await db.veriyiGetir(guild.id);
    const kayit = ayarlar.kurulum_log_kanallari || ayarlar.kurulum_kayitlari?.log || {};
    const kanalIds = new Set(kayit.kanalIds || []);

    if (ayarlar.log_kanallari) {
        const topla = obj => {
            if (!obj || typeof obj !== 'object') return;
            for (const v of Object.values(obj)) {
                if (typeof v === 'string' && /^\d{17,20}$/.test(v)) kanalIds.add(v);
                else if (typeof v === 'object') topla(v);
            }
        };
        topla(ayarlar.log_kanallari);
    }
    if (ayarlar.guvenlik_log_kanal) kanalIds.add(ayarlar.guvenlik_log_kanal);
    if (ayarlar.guvenlik_log_kanali) kanalIds.add(ayarlar.guvenlik_log_kanali);
    if (ayarlar.guvenlikLogKanalId) kanalIds.add(ayarlar.guvenlikLogKanalId);
    if (ayarlar.dogrulamaLogKanalId) kanalIds.add(ayarlar.dogrulamaLogKanalId);
    if (ayarlar.dogrulamaKanalId) kanalIds.add(ayarlar.dogrulamaKanalId);
    if (ayarlar.karantinaKanalId) kanalIds.add(ayarlar.karantinaKanalId);
    if (ayarlar.giris_cikis_kanal) kanalIds.add(ayarlar.giris_cikis_kanal);
    if (ayarlar.giris_cikis_kanali) kanalIds.add(ayarlar.giris_cikis_kanali);
    if (ayarlar.girisKanalId) kanalIds.add(ayarlar.girisKanalId);
    if (ayarlar.cikisKanalId) kanalIds.add(ayarlar.cikisKanalId);
    if (ayarlar.karsilamaKanalId) kanalIds.add(ayarlar.karsilamaKanalId);
    if (ayarlar.hosgeldinKanalId) kanalIds.add(ayarlar.hosgeldinKanalId);
    if (ayarlar.hosgeldin_kanali) kanalIds.add(ayarlar.hosgeldin_kanali);

    if (ayarlar.kurulum_kayitlari?.guvenlik?.kanalIds) {
        for (const id of ayarlar.kurulum_kayitlari.guvenlik.kanalIds) kanalIds.add(id);
    }
    if (ayarlar.kurulum_kayitlari?.sistem?.kanalIds) {
        for (const id of ayarlar.kurulum_kayitlari.sistem.kanalIds) kanalIds.add(id);
    }

    const kanallar = await kanallariAl(guild);
    let silinenKanalSayisi = 0;
    const silinenKanalIdleri = new Set();

    // 1. Kategoriler: Adında "loglar", "denetim" veya "güvenlik" geçen kategorileri ve altındaki kanalları sil
    const logKategorileri = kanallar && typeof kanallar.filter === 'function'
        ? kanallar.filter(c => c && c.type === ChannelType.GuildCategory && (
            c.name.toLowerCase().includes('loglar') ||
            c.name.toLowerCase().includes('denetim') ||
            (c.name.toLowerCase().includes('güvenlik') && c.name.toLowerCase().includes('koruma')) ||
            (c.name.toLowerCase().includes('guvenlik') && c.name.toLowerCase().includes('koruma'))
        ))
        : [];

    for (const [, kat] of logKategorileri) {
        const cocuklar = kanallar.filter(c => c && c.parentId === kat.id);
        for (const [, ch] of cocuklar) {
            await ch.delete('Yukiora Kurulum: Log kanalları sıfırlama talebi').catch(() => null);
            silinenKanalSayisi++;
            silinenKanalIdleri.add(ch.id);
        }
        await kat.delete('Yukiora Kurulum: Log kategorisi sıfırlama talebi').catch(() => null);
    }

    // 2. ID ile eşleşen kayıtlı log kanallarını sil
    for (const chId of kanalIds) {
        if (silinenKanalIdleri.has(chId)) continue;
        const ch = (kanallar && typeof kanallar.get === 'function' ? kanallar.get(chId) : null)
            || (guild?.channels?.cache && typeof guild.channels.cache.get === 'function' ? guild.channels.cache.get(chId) : null)
            || await guild?.channels?.fetch(chId).catch(() => null);
        if (ch) {
            await ch.delete('Yukiora Kurulum: Log kanalları sıfırlama talebi').catch(() => null);
            silinenKanalSayisi++;
            silinenKanalIdleri.add(ch.id);
        }
    }

    // 3. İsme göre tarama (güvenlik-log, giriş-çıkış, vb. yetim/artık kalan kanallar)
    const logIsimKaliplari = [
        'güvenlik-log',
        'guvenlik-log',
        'güvenliklog',
        'guvenliklog',
        'giriş-çıkış',
        'giris-cikis',
        'girişçıkış',
        'giriscikis',
        'giriş-çıkış-log',
        'giris-cikis-log',
        'mod-log',
        'modlog',
        'mesaj-log',
        'mesajlog',
        'ses-log',
        'seslog',
        'ekonomi-log',
        'ekonomilog',
        'partner-log',
        'partnerlog',
        'karantina-odası',
        'karantina-odasi',
        'bot-doğrulama',
        'bot-dogrulama'
    ];

    const tumKanallar = await kanallariAl(guild);
    for (const [, ch] of tumKanallar) {
        if (!ch || silinenKanalIdleri.has(ch.id) || ch.type === ChannelType.GuildCategory) continue;
        const normName = ch.name.toLowerCase().replace(/[^a-z0-9çğıöşü-]/g, '');
        const topicLower = ch.topic?.toLowerCase() || '';
        const eslesti = logIsimKaliplari.some(kalip => normName.includes(kalip))
            || ((topicLower.includes('elysia') || topicLower.includes('yukiora')) && (
                normName.includes('guvenlik') ||
                normName.includes('güvenlik') ||
                normName.includes('giris') ||
                normName.includes('giriş') ||
                normName.includes('karantina') ||
                normName.includes('cikis') ||
                normName.includes('çıkış')
            ));
        if (eslesti) {
            await ch.delete('Yukiora Kurulum: Artık log kanalı temizliği').catch(() => null);
            silinenKanalSayisi++;
            silinenKanalIdleri.add(ch.id);
        }
    }

    // 4. Veritabanı Temizliği
    delete ayarlar.kurulum_log_kanallari;
    if (ayarlar.kurulum_kayitlari) {
        delete ayarlar.kurulum_kayitlari.log;
        delete ayarlar.kurulum_kayitlari.guvenlik;
    }
    ayarlar.log_kanallari = {};
    delete ayarlar.guvenlik_log_kanal;
    delete ayarlar.guvenlik_log_kanali;
    delete ayarlar.guvenlikLogKanalId;
    delete ayarlar.dogrulamaLogKanalId;
    delete ayarlar.dogrulamaKanalId;
    delete ayarlar.karantinaKanalId;
    delete ayarlar.giris_cikis_kanal;
    delete ayarlar.giris_cikis_kanali;
    delete ayarlar.girisKanalId;
    delete ayarlar.cikisKanalId;
    delete ayarlar.karsilamaKanalId;
    delete ayarlar.hosgeldinKanalId;
    delete ayarlar.hosgeldin_kanali;
    if (ayarlar.partner?.kanallar?.log) {
        delete ayarlar.partner.kanallar.log;
    }

    await db.ayarlariGuncelle(guild.id, guncel => {
        delete guncel.kurulum_log_kanallari;
        if (guncel.kurulum_kayitlari) {
            delete guncel.kurulum_kayitlari.log;
            delete guncel.kurulum_kayitlari.guvenlik;
        }
        guncel.log_kanallari = {};
        delete guncel.guvenlik_log_kanal;
        delete guncel.guvenlik_log_kanali;
        delete guncel.guvenlikLogKanalId;
        delete guncel.dogrulamaLogKanalId;
        delete guncel.dogrulamaKanalId;
        delete guncel.karantinaKanalId;
        delete guncel.giris_cikis_kanal;
        delete guncel.giris_cikis_kanali;
        delete guncel.girisKanalId;
        delete guncel.cikisKanalId;
        delete guncel.karsilamaKanalId;
        delete guncel.hosgeldinKanalId;
        delete guncel.hosgeldin_kanali;
        if (guncel.partner?.kanallar?.log) {
            delete guncel.partner.kanallar.log;
        }
    });

    const embed = new EmbedBuilder()
        .setColor('#E74C3C')
        .setTitle(`${EMOJILER.onay} Log Kanalları Başarıyla Temizlendi!`)
        .setDescription(
            `Sunucuda otomatik oluşturulmuş olan **${silinenKanalSayisi}** adet log kanalı (güvenlik, giriş-çıkış dahil) ve log kategorisi Discord üzerinden tamamen silindi.\n\n` +
            `• ${EMOJILER.log_mod} Log kanalı eşleştirmeleri veritabanından tamamen temizlendi.\n` +
            `• İleride dilediğiniz zaman \`.kurulum\` menüsünden logları tekrar sıfırdan kurabilirsiniz.`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [] };
}

/**
 * Bilet (Ticket) Sistemini Otomatik Olarak Kurar (Deduplicate Korumalı)
 */
async function otomatikTicketKur(guild) {
    const ayarlar = await db.veriyiGetir(guild.id);
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    // 1. Destek Ekibi Rolü
    const roller = await guild.roles.fetch().catch(() => guild.roles.cache);
    let destekRolu = roller?.find(r => r && r.name.toLowerCase().includes('destek'));
    if (!destekRolu) {
        destekRolu = await guild.roles.create({
            name: 'Destek Ekibi',
            color: '#38BDF8',
            hoist: true,
            mentionable: true,
            reason: 'Yukiora Otomatik Ticket Kurulumu'
        });
    }

    // 2. Destek Kategorisi (Deduplicate Korumalı)
    const kategori = await kategoriTeminEt(
        guild,
        'DESTEK & ÇÖZÜM MERKEZİ',
        ['destek', 'ticket', 'çözüm'],
        [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: destekRolu.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels]
            }
        ]
    );

    // 3. Bilet Açma Kanalı (Deduplicate Korumalı)
    const panelKanali = await kanalTeminEt(guild, kategori.id, {
        ad: 'destek-talebi',
        key: 'destek-talebi',
        konu: 'Üyelerin resmi destek talebi açabileceği bilet paneli',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
                deny: [PermissionFlagsBits.SendMessages]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]
            }
        ],
        mesajGonder: async (ch) => {
            const panelEmbed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle(`${EMOJILER.ticket_destek || ''} Yukiora Gelişmiş Destek & Çözüm Merkezi`)
                .setDescription(
                    `Sunucu yetkililerimizle özel ve güvenli bir ortamda iletişime geçmek için aşağıdaki butona tıklayabilirsiniz.\n\n` +
                    `• ${EMOJILER.tac_teal} **Aktif Yetkili Ekibi:** <@&${destekRolu.id}>\n` +
                    `• ${EMOJILER.kalkan} **Otomatik Güvenli Arşivleme & Transkript**\n` +
                    `• ${EMOJILER.nokta_mavi} **Hızlı Çözüm Odası**\n\n` +
                    `*(Lütfen gereksiz yere talep açmayınız; suistimaller ceza sebebidir.)*`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            const panelRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('ticket_ac_buton')
                    .setLabel('Destek Talebi Oluştur')
                    .setEmoji(btnEmoji(EMOJILER.ticket))
                    .setStyle(ButtonStyle.Primary)
            );
            await ch.send({ embeds: [panelEmbed], components: [panelRow] }).catch(() => null);
        }
    });

    // 4. Veritabanını Güncelle
    ayarlar.ticket_kategori_acik = kategori.id;
    ayarlar.ticket_kategori_kapali = kategori.id;
    ayarlar.modulYetkileri = ayarlar.modulYetkileri || {};
    ayarlar.modulYetkileri.ticket_yetkilisi = ayarlar.modulYetkileri.ticket_yetkilisi || [];
    if (!ayarlar.modulYetkileri.ticket_yetkilisi.includes(destekRolu.id)) {
        ayarlar.modulYetkileri.ticket_yetkilisi.push(destekRolu.id);
    }
    ayarlar.kurulum_kayitlari = ayarlar.kurulum_kayitlari || {};
    ayarlar.kurulum_kayitlari.ticket = {
        kategoriId: kategori.id,
        kanalIds: [panelKanali.id],
        rolId: destekRolu.id
    };

    await db.ayarlariGuncelle(guild.id, guncel => {
        Object.assign(guncel, ayarlar);
    });

    const embed = new EmbedBuilder()
        .setColor('#2ECC71')
        .setTitle(`${EMOJILER.onay} Bilet (Ticket) Sistemi Başarıyla Kuruldu!`)
        .setDescription(
            `Bilet sistemi yapılandırması tamamlandı:\n\n` +
            `• ${EMOJILER.ticket} **Panel Kanalı:** <#${panelKanali.id}>\n` +
            `• ${EMOJILER.admin} **Destek Yetkili Rolü:** <@&${destekRolu.id}>\n` +
            `• ${EMOJILER.klasor} **Destek Kategorisi:** \`${kategori.name}\`\n\n` +
            `${EMOJILER.pin} *Üyeler artık butona basarak otomatik bilet odaları açabilir.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [] };
}

/**
 * Güvenlik & Karantina & Honeypot Sistemini Otomatik Kurar (Deduplicate Korumalı)
 */
async function otomatikGuvenlikKur(guild) {
    const ayarlar = await db.veriyiGetir(guild.id);
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    // 1. Karantina Rolü
    const roller = await guild.roles.fetch().catch(() => guild.roles.cache);
    let karantinaRolu = roller?.find(r => r && r.name.toLowerCase().includes('karantina'));
    if (!karantinaRolu) {
        karantinaRolu = await guild.roles.create({
            name: 'Karantina',
            color: '#EF4444',
            hoist: false,
            mentionable: false,
            reason: 'Yukiora Otomatik Güvenlik Kurulumu'
        });
    }

    // 2. Kategori (Deduplicate Korumalı)
    const kategori = await kategoriTeminEt(
        guild,
        'GÜVENLİK & KORUMA',
        ['güvenlik', 'koruma', 'karantina'],
        [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels]
            }
        ]
    );

    // 3. Karantina Kanalı (Deduplicate Korumalı)
    const karantinaKanali = await kanalTeminEt(guild, kategori.id, {
        ad: 'karantina-odasi',
        key: 'karantina',
        konu: 'Karantinaya alınan kullanıcıların tecrit odası',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: karantinaRolu.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]
            }
        ],
        mesajGonder: async (ch) => {
            const karantinaEmbed = new EmbedBuilder()
                .setColor('#EF4444')
                .setTitle(`${EMOJILER.log_guvenlik} Karantina Odası`)
                .setDescription(`Bu oda şüpheli veya kural ihlali yapan kullanıcıların tecrit edildiği güvenli alandır.`)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();
            await ch.send({ embeds: [karantinaEmbed] }).catch(() => null);
        }
    });

    // 4. Honeypot Bot Tuzağı Kanalı (Deduplicate Korumalı)
    const tuzakKanali = await kanalTeminEt(guild, kategori.id, {
        ad: 'bot-dogrulama',
        key: 'bot-doğrulama',
        konu: 'Zararlı botları tespit edip avlayan tuzak kanalı',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
                deny: [PermissionFlagsBits.SendMessages]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]
            }
        ],
        mesajGonder: async (ch) => {
            const tuzakEmbed = new EmbedBuilder()
                .setColor('#F59E0B')
                .setTitle(`${EMOJILER.bot} Sunucu Bot Doğrulama Noktası`)
                .setDescription(
                    `Aşağıdaki buton sunucudaki otonom spam botlarını ve saldırgan hesapları tespit etmek amacıyla yerleştirilmiş özel bir güvenlik tuzağıdır.\n\n` +
                    `**UYARI:** Gerçek kullanıcıların bu butona basması **kesinlikle yasaktır**! Basılması durumunda hesap otomatik olarak karantinaya alınır.`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            const tuzakRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('bot_trap_button')
                    .setLabel('Hızlı Doğrulama (Basmayınız)')
                    .setEmoji(btnEmoji(EMOJILER.kalkan))
                    .setStyle(ButtonStyle.Danger)
            );
            await ch.send({ embeds: [tuzakEmbed], components: [tuzakRow] }).catch(() => null);
        }
    });

    // 5. DB Kaydı
    ayarlar.karantinaRolId = karantinaRolu.id;
    ayarlar.dogrulamaKanalId = tuzakKanali.id;
    ayarlar.kurulum_kayitlari = ayarlar.kurulum_kayitlari || {};
    ayarlar.kurulum_kayitlari.guvenlik = {
        kategoriId: kategori.id,
        kanalIds: [karantinaKanali.id, tuzakKanali.id],
        rolId: karantinaRolu.id
    };

    await db.ayarlariGuncelle(guild.id, guncel => {
        Object.assign(guncel, ayarlar);
    });

    const embed = new EmbedBuilder()
        .setColor('#2ECC71')
        .setTitle(`${EMOJILER.onay} Güvenlik & Karantina Altyapısı Kuruldu!`)
        .setDescription(
            `Güvenlik sistemleri aktif hale getirildi:\n\n` +
            `• ${EMOJILER.kalkan} **Karantina Rolü:** <@&${karantinaRolu.id}>\n` +
            `• ${EMOJILER.log_guvenlik} **Karantina Kanalı:** <#${karantinaKanali.id}>\n` +
            `• ${EMOJILER.bot} **Honeypot Bot Tuzağı:** <#${tuzakKanali.id}>\n\n` +
            `${EMOJILER.pin} *Zararlı girişimler otomatik olarak algılanıp engellenecektir.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [] };
}

/**
 * Topluluk & Hoş Geldin & Otorol Sistemini Otomatik Kurar (Deduplicate Korumalı)
 */
async function otomatikSistemKur(guild) {
    const ayarlar = await db.veriyiGetir(guild.id);
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    // 1. Üye ve Bot Rolleri
    const roller = await guild.roles.fetch().catch(() => guild.roles.cache);
    let uyeRolu = roller?.find(r => r && (r.name.toLowerCase() === 'üye' || r.name.toLowerCase() === 'uye'));
    if (!uyeRolu) {
        uyeRolu = await guild.roles.create({
            name: 'Üye',
            color: '#94A3B8',
            reason: 'Yukiora Otomatik Otorol Kurulumu'
        });
    }

    let botRolu = roller?.find(r => r && (r.name.toLowerCase() === 'bot' || r.name.toLowerCase() === 'botlar'));
    if (!botRolu) {
        botRolu = await guild.roles.create({
            name: 'Bot',
            color: '#6366F1',
            reason: 'Yukiora Otomatik Otorol Kurulumu'
        });
    }

    // 2. Kategori (Deduplicate Korumalı)
    const kategori = await kategoriTeminEt(
        guild,
        'TOPLULUK & KAYIT',
        ['topluluk', 'kayıt', 'kayit'],
        [
            {
                id: guild.roles.everyone.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels]
            }
        ]
    );

    // 3. Hoş Geldin Kanalı (Deduplicate Korumalı)
    const hosgeldinKanali = await kanalTeminEt(guild, kategori.id, {
        ad: 'hos-geldin',
        key: 'hoş-geldin',
        konu: 'Yeni katılan üyelerin karşılama ve kayıt kanalı',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
                deny: [PermissionFlagsBits.SendMessages]
            },
            {
                id: botId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]
            }
        ]
    });

    // 4. DB Güncelleme
    ayarlar.hosgeldin = ayarlar.hosgeldin || {};
    ayarlar.hosgeldin.uyeRolIds = [uyeRolu.id];
    ayarlar.hosgeldin.botRolIds = [botRolu.id];
    ayarlar.hosgeldin.kanalId = hosgeldinKanali.id;
    ayarlar.kurulum_kayitlari = ayarlar.kurulum_kayitlari || {};
    ayarlar.kurulum_kayitlari.sistem = {
        kategoriId: kategori.id,
        kanalIds: [hosgeldinKanali.id],
        rolIds: [uyeRolu.id, botRolu.id]
    };

    await db.ayarlariGuncelle(guild.id, guncel => {
        Object.assign(guncel, ayarlar);
    });

    const embed = new EmbedBuilder()
        .setColor('#2ECC71')
        .setTitle(`${EMOJILER.onay} Topluluk & Otorol Altyapısı Kuruldu!`)
        .setDescription(
            `Topluluk ve karşılama altyapısı başarıyla kuruldu:\n\n` +
            `• ${EMOJILER.giris} **Hoş Geldin Kanalı:** <#${hosgeldinKanali.id}>\n` +
            `• ${EMOJILER.uyeler} **İnsan Otorolü:** <@&${uyeRolu.id}>\n` +
            `• ${EMOJILER.bot} **Bot Otorolü:** <@&${botRolu.id}>\n\n` +
            `${EMOJILER.pin} *Sunucuya yeni katılan herkese otomatik olarak bu roller verilecektir.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [] };
}

/**
 * Özel Ses Odası (JTC) Sistemini Otomatik Olarak Kurar (Deduplicate Korumalı)
 */
async function otomatikOzelOdaKur(guild) {
    const ayarlar = await db.veriyiGetir(guild.id);
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    // 1. Kategori
    const kategori = await kategoriTeminEt(
        guild,
        'ÖZEL SES ODALARI',
        ['özel ses', 'ozel ses', 'özel oda', 'ozel oda', 'ses odaları', 'jtc'],
        [
            {
                id: guild.roles.everyone.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]
            },
            {
                id: botId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.Connect,
                    PermissionFlagsBits.Speak,
                    PermissionFlagsBits.ManageChannels,
                    PermissionFlagsBits.MoveMembers
                ]
            }
        ]
    );

    // 2. Tetikleyici Ses Kanalı (JTC)
    const sesKanali = await kanalTeminEt(guild, kategori.id, {
        ad: 'Oda Oluştur',
        key: 'jtc-olustur',
        type: ChannelType.GuildVoice,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]
            },
            {
                id: botId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.Connect,
                    PermissionFlagsBits.Speak,
                    PermissionFlagsBits.ManageChannels,
                    PermissionFlagsBits.MoveMembers
                ]
            }
        ]
    });

    // 3. DB Kaydı
    ayarlar.ozeloda_kategori_id = kategori.id;
    ayarlar.ozeloda_kanal_id = sesKanali.id;
    ayarlar.kurulum_kayitlari = ayarlar.kurulum_kayitlari || {};
    ayarlar.kurulum_kayitlari.ozeloda = {
        kategoriId: kategori.id,
        kanalIds: [sesKanali.id]
    };

    await db.ayarlariGuncelle(guild.id, guncel => {
        guncel.ozeloda_kategori_id = kategori.id;
        guncel.ozeloda_kanal_id = sesKanali.id;
        guncel.kurulum_kayitlari = guncel.kurulum_kayitlari || {};
        guncel.kurulum_kayitlari.ozeloda = {
            kategoriId: kategori.id,
            kanalIds: [sesKanali.id]
        };
    });

    const embed = new EmbedBuilder()
        .setColor('#2ECC71')
        .setTitle(`${EMOJILER.onay} Özel Ses Odası (JTC) Altyapısı Kuruldu!`)
        .setDescription(
            `Özel ses odası sistemi aktif hale getirildi:\n\n` +
            `• ${EMOJILER.klasor} **Kategori:** \`${kategori.name}\`\n` +
            `• ${EMOJILER.ses_kulaklik} **Tetikleyici Kanal:** <#${sesKanali.id}>\n\n` +
            `${EMOJILER.pin} *Bir üye <#${sesKanali.id}> kanalına bağlandığında, bot anında \`[İsim]'in Odası\` oluşturur ve kullanıcıyı otomatik olarak odaya taşır.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [] };
}

/**
 * Sunucuda Fazlalık / Mükerrer Açılmış Kategori ve Kanalları Temizler
 */
async function fazlalikKanalVeKategorileriTemizle(guild) {
    const kanallar = await kanallariAl(guild);
    let silinenKategoriSayisi = 0;
    let silinenKanalSayisi = 0;

    const tanimlar = [
        { terms: ['loglar', 'denetim'], name: 'LOGLAR & DENETİM' },
        { terms: ['destek', 'ticket', 'çözüm'], name: 'DESTEK & ÇÖZÜM MERKEZİ' },
        { terms: ['güvenlik', 'koruma', 'karantina'], name: 'GÜVENLİK & KORUMA' },
        { terms: ['topluluk', 'kayıt', 'kayit'], name: 'TOPLULUK & KAYIT' },
        { terms: ['özel ses', 'ozel ses', 'özel oda', 'ozel oda'], name: 'ÖZEL SES ODALARI' }
    ];

    for (const tanim of tanimlar) {
        const cats = [...kanallar.filter(c =>
            c && c.type === ChannelType.GuildCategory &&
            tanim.terms.some(t => c.name.toLowerCase().includes(t.toLowerCase()))
        ).values()];

        if (cats.length > 0) {
            const mainCat = cats[0];
            // 1. Duplicate kategorileri temizle ve içindekileri ana kategoriye taşı veya deduplicate et
            if (cats.length > 1) {
                for (let i = 1; i < cats.length; i++) {
                    const dup = cats[i];
                    const chs = kanallar.filter(c => c && c.parentId === dup.id);
                    for (const [, ch] of chs) {
                        const existing = kanallar.find(c =>
                            c && c.parentId === mainCat.id &&
                            c.name.toLowerCase().trim() === ch.name.toLowerCase().trim()
                        );
                        if (existing) {
                            await ch.delete('Yukiora Kurulum: Mükerrer kanal temizliği').catch(() => null);
                            silinenKanalSayisi++;
                        } else {
                            await ch.setParent(mainCat.id, { lockPermissions: false }).catch(() => null);
                        }
                    }
                    await dup.delete('Yukiora Kurulum: Mükerrer kategori temizliği').catch(() => null);
                    silinenKategoriSayisi++;
                }
            }

            // 2. Ana kategori içindeki mükerrer aynı isimli kanalları deduplicate et
            const refreshed = await kanallariAl(guild);
            const mainChildren = [...refreshed.filter(c => c && c.parentId === mainCat.id).values()];
            const gorulenIsimler = new Map();
            for (const ch of mainChildren) {
                const normName = ch.name.toLowerCase().trim();
                if (gorulenIsimler.has(normName)) {
                    await ch.delete('Yukiora Kurulum: Mükerrer kanal temizliği').catch(() => null);
                    silinenKanalSayisi++;
                } else {
                    gorulenIsimler.set(normName, ch.id);
                }
            }
        }
    }

    const embed = new EmbedBuilder()
        .setColor('#2ECC71')
        .setTitle(`${EMOJILER.onay} Mükerrer / Çift Kanallar Temizlendi!`)
        .setDescription(
            `Sunucu baştan aşağı taranarak Yukiora kurulum modüllerine ait mükerrer yapılar başarıyla temizlendi:\n\n` +
            `• ${EMOJILER.cop} **Silinen Çift Kategori:** \`${silinenKategoriSayisi}\` adet\n` +
            `• ${EMOJILER.cop} **Silinen Mükerrer Kanal:** \`${silinenKanalSayisi}\` adet\n\n` +
            `${EMOJILER.pin} *Tüm modüller ana kategorileri altında tekil, düzenli ve canlı tutulmaktadır.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [] };
}

/**
 * Şikayet & Bildirim Merkezini Otomatik Olarak Kurar
 */
async function otomatikSikayetKur(guild) {
    const ayarlar = (await db.veriyiGetir(guild.id)) || {};
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    // 1. Kategori: TOPLULUK & KAYIT
    const kategori = await kategoriTeminEt(
        guild,
        'TOPLULUK & KAYIT',
        ['topluluk', 'kayit', 'merkez'],
        [
            { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] }
        ]
    );

    // 2. Log Kategorisi: LOGLAR & DENETİM
    const logKategori = await kategoriTeminEt(
        guild,
        'LOGLAR & DENETİM',
        ['loglar', 'denetim'],
        [
            { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks] }
        ]
    );

    // 3. Log Kanalı: sikayet-log
    const logKanal = await kanalTeminEt(guild, logKategori.id, {
        ad: 'sikayet-log',
        key: 'sikayet-log',
        konu: 'Gelen kullanıcı ve yetkili şikayetlerinin yönetim denetim kayıtları',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks] }
        ]
    });

    // 4. Panel Kanalı: sikayet-bildirim
    const sikayetSistemi = require('./sikayetSistemi.js');
    const panel = sikayetSistemi.olusturSikayetPaneli(guild.id);
    const panelKanal = await kanalTeminEt(guild, kategori.id, {
        ad: 'sikayet-bildirim',
        key: 'sikayet-bildirim',
        konu: 'Sunucu içi, yetkili ve üye şikayet bildirim merkezi',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] },
            { id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks] }
        ],
        mesajGonder: async (ch) => {
            await ch.send(panel).catch(() => null);
        }
    });

    ayarlar.sikayet_log_kanal = logKanal.id;
    ayarlar.sikayet_panel_kanal = panelKanal.id;
    await db.veriyiKaydet(guild.id, ayarlar);

    const embed = new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`${EMOJILER.kalkan || '🛡️'} Şikayet & Bildirim Merkezi Kuruldu!`)
        .setDescription(
            `Şikayet sistemi kanalları ve interaktif paneli başarıyla oluşturuldu:\n\n` +
            `• **Bildirim Paneli Kanalı:** <#${panelKanal.id}>\n` +
            `• **Yönetim Log Kanalı:** <#${logKanal.id}>\n\n` +
            `*Üyeler panel üzerinden modal form ile gizli şikayet iletebilir, yönetim ekibi log kanalından tek tıkla inceleyebilir veya çözebilir.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [], logKanal, panelKanal };
}

/**
 * Yetkili Başvuru Masasını Otomatik Olarak Kurar
 */
async function otomatikBasvuruKur(guild) {
    const ayarlar = (await db.veriyiGetir(guild.id)) || {};
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    // Kategori: TOPLULUK & KAYIT
    const kategori = await kategoriTeminEt(
        guild,
        'TOPLULUK & KAYIT',
        ['topluluk', 'kayit', 'merkez'],
        [
            { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] }
        ]
    );

    // Panel Kanalı: yetkili-basvuru
    const yetkiliBasvuru = require('./yetkiliBasvuruSistemi.js');
    const panel = yetkiliBasvuru.olusturBasvuruPaneli(guild.id);
    const panelKanal = await kanalTeminEt(guild, kategori.id, {
        ad: 'yetkili-basvuru',
        key: 'yetkili-basvuru',
        konu: 'Yetkili alım ve mülakat başvuru merkezi',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] },
            { id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks] }
        ],
        mesajGonder: async (ch) => {
            await ch.send(panel).catch(() => null);
        }
    });

    ayarlar.yetkili_basvuru = ayarlar.yetkili_basvuru || {};
    ayarlar.yetkili_basvuru.kanal_id = panelKanal.id;
    await db.veriyiKaydet(guild.id, ayarlar);

    const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`${EMOJILER.parilti || '✨'} Yetkili Başvuru Masası Kuruldu!`)
        .setDescription(
            `Yetkili başvuru paneli başarıyla oluşturuldu:\n\n` +
            `• **Başvuru Paneli Kanalı:** <#${panelKanal.id}>\n\n` +
            `*Üyeler Sohbet, Partner veya Ses Yetkilisi butonlarına tıklayarak başvuru formunu doldurabilir.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [], panelKanal };
}

/**
 * Öneri & İstek Masasını Otomatik Olarak Kurar
 */
async function otomatikOneriKur(guild) {
    const ayarlar = (await db.veriyiGetir(guild.id)) || {};
    const botMember = guild.members?.me || await guild.members.fetchMe().catch(() => null);
    const botId = botMember?.id || guild.client?.user?.id;

    const kategori = await kategoriTeminEt(
        guild,
        'TOPLULUK & KAYIT',
        ['topluluk', 'kayit', 'merkez'],
        [
            { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] }
        ]
    );

    const oneriSistemi = require('./oneriSistemi.js');
    const panel = oneriSistemi.olusturOneriPaneli(guild.id);
    const panelKanal = await kanalTeminEt(guild, kategori.id, {
        ad: 'oneri-istek',
        key: 'oneri-istek',
        konu: 'Sunucu gelişim ve topluluk önerileri merkezi',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] },
            { id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks] }
        ],
        mesajGonder: async (ch) => {
            await ch.send(panel).catch(() => null);
        }
    });

    ayarlar.oneri = ayarlar.oneri || {};
    ayarlar.oneri.kanal_id = panelKanal.id;
    await db.veriyiKaydet(guild.id, ayarlar);

    const embed = new EmbedBuilder()
        .setColor('#2ecc71')
        .setTitle(`${EMOJILER.parilti || '💡'} Öneri & İstek Masası Kuruldu!`)
        .setDescription(
            `Öneri paneli başarıyla oluşturuldu:\n\n` +
            `• **Öneri Paneli Kanalı:** <#${panelKanal.id}>\n\n` +
            `*Üyeler kategori seçerek fikir ve önerilerini sunucuya sunabilir.*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return { embeds: [embed], components: [], panelKanal };
}

/**
 * Bütün Sistemleri Sırayla Tek Tıkla Kurar (White-Label & Marka Uyumlu)
 */
async function tamOtomatikKurulum(guild) {
    const markaMotoru = require('./markaMotoru.js');
    const marka = await markaMotoru.getMarka(guild.id);

    await otomatikLoglariKur(guild);
    await otomatikTicketKur(guild);
    await otomatikGuvenlikKur(guild);
    await otomatikSistemKur(guild);
    await otomatikOzelOdaKur(guild);
    await otomatikSikayetKur(guild);
    await otomatikBasvuruKur(guild);
    await otomatikOneriKur(guild);

    const masterEmbed = new EmbedBuilder()
        .setColor(marka.anaRenk || '#6366F1')
        .setTitle(`${EMOJILER.sihirbaz} ${marka.botAdi || 'Yukiora'} Tek Tuşla Full Kurulum Tamamlandı!`)
        .setDescription(
            `Sunucunun tüm altyapısı, kanalları, rolleri, izinleri ve özel interaktif panelleri eksiksiz olarak kuruldu ve veritabanına bağlandı:\n\n` +
            `### ${EMOJILER.onay} Kurulan Sistemlerin Özeti\n` +
            `• ${EMOJILER.log_mod} **Log Kanalları:** 7 Özel log kanalı oluşturuldu ve kilitlendi.\n` +
            `• ${EMOJILER.ticket} **Bilet (Ticket) Sistemi:** Destek kategorisi, Destek Ekibi rolü ve talep paneli kuruldu.\n` +
            `• ${EMOJILER.kalkan} **Güvenlik & Karantina:** Karantina odası, Karantina rolü ve Honeypot bot tuzağı devrede.\n` +
            `• ${EMOJILER.uyeler} **Topluluk & Otorol:** Karşılama kanalı ve Üye/Bot otorolleri hazırlandı.\n` +
            `• ${EMOJILER.ses_kulaklik} **Özel Ses Odaları (JTC):** \`ÖZEL SES ODALARI\` ve \`[+] Oda Oluştur\` kanalı hazırlandı.\n` +
            `• ${EMOJILER.kalkan || '🛡️'} **Şikayet & Bildirim Merkezi:** \`sikayet-bildirim\` kanalı ve interaktif şikayet formu paneli kuruldu.\n` +
            `• 📋 **Yetkili Başvuru Masası:** \`yetkili-basvuru\` kanalı ve interaktif mülakat başvuru paneli kuruldu.\n` +
            `• ${EMOJILER.ampul || '💡'} **Öneri & İstek Masası:** \`oneri-istek\` kanalı ve oylamalı öneri paneli kuruldu.\n\n` +
            `${EMOJILER.tac_teal} **Tüm sistemler özel markanız (\`${marka.footerMetni}\`) ile canlı ve aktif olarak çalışmaktadır.**`
        )
        .setFooter({ text: marka.footerMetni || 'Yukiora Tech', iconURL: marka.logoURL || undefined })
        .setTimestamp();

    return { embeds: [masterEmbed], components: [] };
}

/**
 * Sunucunun Kurulum Durum Raporunu Çıkarır
 */
async function durumRaporu(guild) {
    const ayarlar = await db.veriyiGetir(guild.id);

    const logDurumu = Boolean(ayarlar.log_kanallari?.moderasyon?.ban);
    const ticketDurumu = Boolean(ayarlar.ticket_kategori_acik);
    const guvenlikDurumu = Boolean(ayarlar.karantinaRolId);
    const otorolDurumu = Boolean(ayarlar.hosgeldin?.uyeRolIds?.length > 0);
    const ozelOdaDurumu = Boolean(ayarlar.ozeloda_kanal_id || ayarlar.kurulum_kayitlari?.ozeloda);

    const simge = durum => (durum ? `${EMOJILER.onay} **Kurulu & Aktif**` : `${EMOJILER.ret} *Henüz Kurulmadı*`);

    const embed = new EmbedBuilder()
        .setColor('#6366F1')
        .setTitle(`${EMOJILER.pin} Yukiora Sunucu Altyapı ve Kurulum Raporu`)
        .setDescription(`Sunucunuzun mevcut kurulum durumu aşağıda özetlenmiştir:\n`)
        .addFields(
            { name: `${EMOJILER.log_mod} Log Kanalları`, value: `${simge(logDurumu)}\n*(Detay: \`.logkur\`)*`, inline: true },
            { name: `${EMOJILER.ticket} Bilet (Ticket) Sistemi`, value: `${simge(ticketDurumu)}\n*(Detay: \`.ticketkur\`)*`, inline: true },
            { name: `${EMOJILER.kalkan} Güvenlik & Karantina`, value: `${simge(guvenlikDurumu)}\n*(Detay: \`.guvenlikkur\`)*`, inline: true },
            { name: `${EMOJILER.uyeler} Topluluk & Otorol`, value: `${simge(otorolDurumu)}\n*(Detay: \`.sistemkur\`)*`, inline: true },
            { name: `${EMOJILER.ses_kulaklik} Özel Ses Odaları (JTC)`, value: `${simge(ozelOdaDurumu)}\n*(Detay: \`.ozeloda\`)*`, inline: true }
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        safeBtn('kurulum_ana_menu', 'Kurulum Merkezine Dön', EMOJILER.kurulum, ButtonStyle.Secondary)
    );

    return { embeds: [embed], components: [row] };
}

/**
 * Etkileşim Yönlendiricisi
 */
async function etkilesimiIsle(interaction) {
    if (!yoneticiMi(interaction)) {
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: erisimRedMesaji('moderasyon'),
            flags: 64
        });
    }

    await interaction.deferUpdate().catch(() => null);

    const id = interaction.customId;
    let sonuc;

    try {
        if (id === 'kurulum_log') {
            sonuc = await otomatikLoglariKur(interaction.guild);
        } else if (id === 'kurulum_log_sil') {
            sonuc = await otomatikLoglariSil(interaction.guild);
        } else if (id === 'kurulum_ticket') {
            sonuc = await otomatikTicketKur(interaction.guild);
        } else if (id === 'kurulum_guvenlik') {
            sonuc = await otomatikGuvenlikKur(interaction.guild);
        } else if (id === 'kurulum_sistem') {
            sonuc = await otomatikSistemKur(interaction.guild);
        } else if (id === 'kurulum_ozeloda') {
            sonuc = await otomatikOzelOdaKur(interaction.guild);
        } else if (id === 'kurulum_cift_temizle') {
            sonuc = await fazlalikKanalVeKategorileriTemizle(interaction.guild);
        } else if (id === 'kurulum_hepsi') {
            sonuc = await tamOtomatikKurulum(interaction.guild);
        } else if (id === 'kurulum_rapor') {
            sonuc = await durumRaporu(interaction.guild);
        } else {
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            sonuc = anaMenu(interaction.guild, ayarlar);
        }
    } catch (err) {
        console.error(`[HATA - kurulumMotoru:${id}]`, err);
        const errEmbed = new EmbedBuilder()
            .setColor('#EF4444')
            .setTitle(`${EMOJILER.ret} Kurulum Sırasında Hata Oluştu`)
            .setDescription(`İşlem gerçekleştirilirken bir hata meydana geldi:\n\`\`\`\n${err?.message || err}\n\`\`\`\nLütfen botun gerekli yetkilere (Rolleri Yönet, Kanalları Yönet) sahip olduğundan emin olun.`)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        sonuc = { embeds: [errEmbed], components: [] };
    }

    // Geri Dön Butonu Ekle
    if (id !== 'kurulum_ana_menu') {
        const geriButon = new ActionRowBuilder().addComponents(
            safeBtn('kurulum_ana_menu', 'Kurulum Merkezine Dön', EMOJILER.kurulum, ButtonStyle.Secondary)
        );
        sonuc.components = [geriButon];
    }

    return await yanitSozlesmesi.yanitiDuzenle(interaction, sonuc);
}

module.exports = {
    anaMenu,
    otomatikLoglariKur,
    otomatikLoglariSil,
    otomatikTicketKur,
    otomatikGuvenlikKur,
    otomatikSistemKur,
    otomatikOzelOdaKur,
    otomatikSikayetKur,
    otomatikBasvuruKur,
    otomatikOneriKur,
    fazlalikKanalVeKategorileriTemizle,
    tamOtomatikKurulum,
    durumRaporu,
    etkilesimiIsle
};
