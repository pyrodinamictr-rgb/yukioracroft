'use strict';

const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('./veritabani');
const { ilerlemeHesapla, ulasilanLevel } = require('./seviyeIlerlemesi');
const { rolBaglaminiGetir, guvenliRoluBul, uyeRolIsleminiSirala } = require('./rolGuvenligi');
const { seviyeMesajiOlustur, VARSAYILAN_SEVIYE_MESAJI } = require('./seviyeMesajMotoru');
const { EMOJILER } = require('./emojiler');

/**
 * Bir kanalın özel kanal (JTC geçici oda, kilitli/gizli ses, özel metin, ticket vb.) olup olmadığını denetler.
 * Seviye ve XP ilerlemesi özel kanallarda KESİNLİKLE devre dışı bırakılır.
 */
function ozelKanalMi(channel, ayarlar = null) {
    if (!channel) return false;
    if (channel.isDMBased?.()) return true;
    const guild = channel.guild;
    if (!guild) return false;

    // 1. Ayarlardaki yasaklı / hariç tutulan kanal ve kategori kontrolleri
    const seviyeAyari = ayarlar?.seviye || ayarlar || {};
    const yasakliKanallar = seviyeAyari.yasakliKanallar || seviyeAyari.engelliKanallar || [];
    const yasakliKategoriler = seviyeAyari.yasakliKategoriler || [];
    if (Array.isArray(yasakliKanallar) && yasakliKanallar.includes(channel.id)) return true;
    if (channel.parentId && Array.isArray(yasakliKategoriler) && yasakliKategoriler.includes(channel.parentId)) return true;

    // 2. JTC / Geçici Ses Odası Kontrolü (Bellek Set'i ve DB Kayıtları)
    try {
        const jtcModul = require('./moduller/jtc.module.js');
        if (jtcModul.aktifGeciciKanallar?.has(channel.id)) return true;
    } catch {}

    // 3. @everyone İzin Kontrolü (Herkese açık olmayan odalar özeldir)
    const everyoneRole = guild.roles?.everyone;
    if (everyoneRole) {
        // Doğrudan kanal bazlı overwrite denetimi
        const overwrite = channel.permissionOverwrites?.cache?.get(everyoneRole.id);
        if (overwrite) {
            if (overwrite.deny?.has(PermissionFlagsBits.ViewChannel)) return true;
            if (channel.isVoiceBased?.() && overwrite.deny?.has(PermissionFlagsBits.Connect)) return true;
        }

        // Hesaplanmış izin denetimi
        const everyonePerms = channel.permissionsFor?.(everyoneRole);
        if (everyonePerms) {
            if (!everyonePerms.has(PermissionFlagsBits.ViewChannel)) return true;
            if (channel.isVoiceBased?.() && !everyonePerms.has(PermissionFlagsBits.Connect)) return true;
        }
    }

    // 4. İsim ve Kategori İpuçları (JTC Şablonu, Özel Oda, Ticket, Destek, Başvuru vb.)
    const kanalAdi = (channel.name || '').toLowerCase();
    const parentAdi = (channel.parent?.name || '').toLowerCase();

    // JTC oda şablonu veya özel oda ibaresi (Örn: "...'in Odası", "özel oda")
    if (kanalAdi.includes('odası') || kanalAdi.includes('odasi') || kanalAdi.includes('özel oda') || kanalAdi.includes('ozel oda')) return true;
    if (parentAdi.includes('özel oda') || parentAdi.includes('ozel oda') || parentAdi.includes('jtc')) return true;

    // Ticket / Destek / Başvuru / Talep kanalları
    if (kanalAdi.startsWith('ticket-') || kanalAdi.startsWith('talep-') || kanalAdi.startsWith('destek-') || kanalAdi.startsWith('basvuru-') || kanalAdi.startsWith('bilet-')) return true;
    if (parentAdi.includes('ticket') || parentAdi.includes('destek') || parentAdi.includes('bilet') || parentAdi.includes('talep') || parentAdi.includes('başvuru') || parentAdi.includes('basvuru')) return true;

    // Yetkili / Yönetim / Staff kanalları
    if (parentAdi.includes('yetkili') || parentAdi.includes('yönetim') || parentAdi.includes('yonetim') || parentAdi.includes('staff') || parentAdi.includes('admin')) return true;

    return false;
}

/**
 * Yukiora Tech - Gelişmiş Çift Katmanlı Seviye Motoru v3.0
 * (Chat Seviyesi, Ses Seviyesi & Genel Prestij Seviyesi)
 */

const sonucOlustur = (eskiLevel, yeniLevel, totalXp) => ({
    eskiLevel,
    yeniLevel,
    totalXp,
    verilenPara: 0,
    verilenEsyalar: [],
    verilenRoller: [],
    zatenVarOlanRoller: [],
    kaldirilanRoller: [],
    basarisizOduller: []
});

/**
 * Sunucuya tanımlanmış tüm seviye rol ödüllerini (veritabanı + ayarlar) çeker ve normalize eder.
 */
async function getSunucuOdulleri(guildId, ayarlar = null) {
    if (!guildId) return [];

    let ayarOdulleri = [];
    if (Array.isArray(ayarlar?.oduller)) {
        ayarOdulleri = ayarlar.oduller;
    } else if (Array.isArray(ayarlar?.seviye?.oduller)) {
        ayarOdulleri = ayarlar.seviye.oduller;
    }

    let dbOdulleri = [];
    try {
        const [rows] = await db.pool.execute(
            'SELECT * FROM seviye_rol_odulleri WHERE guild_id = ? ORDER BY seviye ASC',
            [guildId]
        );
        if (Array.isArray(rows)) {
            dbOdulleri = rows;
        }
    } catch {}

    const harita = new Map();

    const normalizeVeEkle = (o) => {
        const seviye = Number(o?.seviye);
        if (!Number.isSafeInteger(seviye) || seviye < 1) return;
        const rolId = String(o?.rolId || o?.rol_id || '').trim();
        const tur = String(o?.tur || 'chat').toLowerCase();
        const gerekenXp = Number(o?.gerekenXp || o?.gereken_xp || 0);
        const para = Number(o?.para || 0);
        const esyaId = o?.esyaId || o?.esya_id || null;

        const anahtar = `${tur}:${seviye}:${rolId || esyaId || para}`;
        if (!harita.has(anahtar)) {
            harita.set(anahtar, {
                seviye,
                rolId: rolId || null,
                tur,
                gerekenXp,
                para,
                esyaId
            });
        }
    };

    for (const item of dbOdulleri) normalizeVeEkle(item);
    for (const item of ayarOdulleri) normalizeVeEkle(item);

    return [...harita.values()].sort((a, b) => a.seviye - b.seviye);
}

function hedefOduller(kaynak, eskiLevel, yeniLevel, tur = null) {
    let oduller = [];
    if (Array.isArray(kaynak)) {
        oduller = kaynak;
    } else if (Array.isArray(kaynak?.oduller)) {
        oduller = kaynak.oduller;
    } else if (Array.isArray(kaynak?.seviye?.oduller)) {
        oduller = kaynak.seviye.oduller;
    }

    const hedefler = new Map();
    for (const o of oduller) {
        const level = Number(o?.seviye);
        const odulTur = String(o?.tur || 'chat').toLowerCase();
        if (tur && odulTur !== 'genel' && odulTur !== tur) continue;
        if (Number.isSafeInteger(level) && level > eskiLevel && level <= yeniLevel) {
            const rolId = o.rolId || o.rol_id;
            const key = `${odulTur}:${level}:${rolId || o.esyaId || o.para}`;
            if (!hedefler.has(key)) {
                hedefler.set(key, {
                    ...o,
                    seviye: level,
                    rolId: rolId || null,
                    tur: odulTur
                });
            }
        }
    }
    return [...hedefler.values()].sort((a, b) => Number(a.seviye) - Number(b.seviye));
}

function basarisiz(sonuc, tur, odul, neden) {
    sonuc.basarisizOduller.push({
        tur,
        seviye: Number(odul.seviye),
        id: tur === 'esya' ? odul.esyaId : tur.startsWith('rol') ? odul.rolId : null,
        neden
    });
}

/**
 * Chat (Metin) Mesajları için XP İşleme
 */
async function chatXpVeDbOdulleriniIsle(guildId, userId, xp, ayarlar, ekonomiAktif) {
    return db.withTransaction(async connection => {
        await connection.execute(`
            INSERT INTO seviye_sistemi (guild_id, user_id, xp, chat_xp, mesaj_sayisi)
            VALUES (?, ?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE
                xp = xp + VALUES(xp),
                chat_xp = chat_xp + VALUES(chat_xp),
                mesaj_sayisi = mesaj_sayisi + 1
        `, [guildId, userId, xp, xp]);

        const [satirlar] = await connection.execute(
            'SELECT xp, level, chat_xp, chat_level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, userId]
        );
        if (!satirlar[0]) throw new Error('Seviye kaydı bulunamadı.');

        const ozelEsikler = ayarlar?.oduller || ayarlar?.seviye?.oduller || null;
        const eskiChatLevel = Number(satirlar[0].chat_level) || 1;
        const yeniChatLevel = ulasilanLevel(satirlar[0].chat_xp, eskiChatLevel, ozelEsikler, 'chat');

        const eskiGenelLevel = Number(satirlar[0].level) || 1;
        const yeniGenelLevel = ulasilanLevel(satirlar[0].xp, eskiGenelLevel, ozelEsikler, 'genel');

        const chatLevelAtladi = yeniChatLevel > eskiChatLevel;
        const genelLevelAtladi = yeniGenelLevel > eskiGenelLevel;

        if (!chatLevelAtladi && !genelLevelAtladi) return null;

        await connection.execute(
            'UPDATE seviye_sistemi SET chat_level = ?, level = ? WHERE guild_id = ? AND user_id = ?',
            [Math.max(eskiChatLevel, yeniChatLevel), Math.max(eskiGenelLevel, yeniGenelLevel), guildId, userId]
        );

        const sonuc = sonucOlustur(eskiGenelLevel, yeniGenelLevel, satirlar[0].xp);
        sonuc.tur = 'chat';
        sonuc.eskiChatLevel = eskiChatLevel;
        sonuc.yeniChatLevel = yeniChatLevel;
        sonuc.chatLevelAtladi = chatLevelAtladi;
        sonuc.genelLevelAtladi = genelLevelAtladi;

        const chatOdulleri = chatLevelAtladi ? hedefOduller(ayarlar, eskiChatLevel, yeniChatLevel, 'chat') : [];
        const genelOduller = genelLevelAtladi ? hedefOduller(ayarlar, eskiGenelLevel, yeniGenelLevel, 'genel') : [];
        sonuc.yeniOduller = [...chatOdulleri, ...genelOduller];
        sonuc.yeniOdul = sonuc.yeniOduller[0] || null;

        // Seviye Ödüllerini Dağıt
        if (chatLevelAtladi) {
            await dbOdulleriniDagit(connection, guildId, userId, ayarlar, ekonomiAktif, eskiChatLevel, yeniChatLevel, sonuc, 'chat');
        }
        if (genelLevelAtladi) {
            await dbOdulleriniDagit(connection, guildId, userId, ayarlar, ekonomiAktif, eskiGenelLevel, yeniGenelLevel, sonuc, 'genel');
        }
        return sonuc;
    });
}

/**
 * Sesli Sohbet (Voice) Odaları için XP İşleme
 */
async function sesXpVeDbOdulleriniIsle(guildId, userId, xp, dakika, ayarlar, ekonomiAktif) {
    return db.withTransaction(async connection => {
        await connection.execute(`
            INSERT INTO seviye_sistemi (guild_id, user_id, xp, ses_xp, ses_suresi)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                xp = xp + VALUES(xp),
                ses_xp = ses_xp + VALUES(ses_xp),
                ses_suresi = ses_suresi + VALUES(ses_suresi)
        `, [guildId, userId, xp, xp, dakika]);

        const [satirlar] = await connection.execute(
            'SELECT xp, level, ses_xp, ses_level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, userId]
        );
        if (!satirlar[0]) throw new Error('Seviye kaydı bulunamadı.');

        const ozelEsikler = ayarlar?.oduller || ayarlar?.seviye?.oduller || null;
        const eskiSesLevel = Number(satirlar[0].ses_level) || 1;
        const yeniSesLevel = ulasilanLevel(satirlar[0].ses_xp, eskiSesLevel, ozelEsikler, 'ses');

        const eskiGenelLevel = Number(satirlar[0].level) || 1;
        const yeniGenelLevel = ulasilanLevel(satirlar[0].xp, eskiGenelLevel, ozelEsikler, 'genel');

        const sesLevelAtladi = yeniSesLevel > eskiSesLevel;
        const genelLevelAtladi = yeniGenelLevel > eskiGenelLevel;

        if (!sesLevelAtladi && !genelLevelAtladi) return null;

        await connection.execute(
            'UPDATE seviye_sistemi SET ses_level = ?, level = ? WHERE guild_id = ? AND user_id = ?',
            [Math.max(eskiSesLevel, yeniSesLevel), Math.max(eskiGenelLevel, yeniGenelLevel), guildId, userId]
        );

        const sonuc = sonucOlustur(eskiGenelLevel, yeniGenelLevel, satirlar[0].xp);
        sonuc.tur = 'ses';
        sonuc.eskiSesLevel = eskiSesLevel;
        sonuc.yeniSesLevel = yeniSesLevel;
        sonuc.sesLevelAtladi = sesLevelAtladi;
        sonuc.genelLevelAtladi = genelLevelAtladi;

        const sesOdulleri = sesLevelAtladi ? hedefOduller(ayarlar, eskiSesLevel, yeniSesLevel, 'ses') : [];
        const genelOduller = genelLevelAtladi ? hedefOduller(ayarlar, eskiGenelLevel, yeniGenelLevel, 'genel') : [];
        sonuc.yeniOduller = [...sesOdulleri, ...genelOduller];
        sonuc.yeniOdul = sonuc.yeniOduller[0] || null;

        if (sesLevelAtladi) {
            await dbOdulleriniDagit(connection, guildId, userId, ayarlar, ekonomiAktif, eskiSesLevel, yeniSesLevel, sonuc, 'ses');
        }
        if (genelLevelAtladi) {
            await dbOdulleriniDagit(connection, guildId, userId, ayarlar, ekonomiAktif, eskiGenelLevel, yeniGenelLevel, sonuc, 'genel');
        }
        return sonuc;
    });
}

/**
 * Genel DB Ödüllerini Dağıt (Para & Envanter Eşyası)
 */
async function dbOdulleriniDagit(connection, guildId, userId, ayarlar, ekonomiAktif, eskiLevel, yeniLevel, sonuc, tur = null) {
    const oduller = hedefOduller(ayarlar, eskiLevel, yeniLevel, tur);
    for (const odul of oduller) {
        for (const tur of ['para', 'esya']) {
            if (tur === 'para' ? !Number(odul.para) : !odul.esyaId) continue;
            if (!ekonomiAktif) { basarisiz(sonuc, tur, odul, 'ekonomi_kapali'); continue; }
            if (tur === 'para' && (!Number.isSafeInteger(Number(odul.para)) || Number(odul.para) <= 0)) {
                basarisiz(sonuc, tur, odul, 'gecersiz_miktar'); continue;
            }

            await connection.execute('SAVEPOINT seviye_odulu');
            let esya;
            try {
                if (tur === 'para') {
                    await connection.execute('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE', [guildId, userId]);
                    await db.bakiyeEkle(connection, guildId, userId, Number(odul.para));
                } else {
                    const [rows] = await connection.execute('SELECT * FROM market_esyalari WHERE guild_id = ? AND esya_id = ? FOR UPDATE', [guildId, odul.esyaId]);
                    esya = rows[0];
                    if (!esya) { basarisiz(sonuc, tur, odul, 'esya_bulunamadi'); await connection.execute('RELEASE SAVEPOINT seviye_odulu'); continue; }
                    const ayar = typeof esya.ayarlar === 'object' ? JSON.stringify(esya.ayarlar) : (esya.ayarlar || '{}');
                    await connection.execute(`INSERT INTO envanter_sistemi
                        (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar) VALUES (?, ?, ?, ?, ?, ?, 1)
                        ON DUPLICATE KEY UPDATE miktar = miktar + 1`,
                    [guildId, userId, odul.esyaId, esya.motor_tipi || 'normal', esya.isim, ayar]);
                }
            } catch (error) {
                if (!['ER_WARN_DATA_OUT_OF_RANGE', 'ER_DATA_TOO_LONG', 'ER_INVALID_JSON_TEXT', 'WARN_DATA_TRUNCATED'].includes(error.code)) throw error;
                await connection.execute('ROLLBACK TO SAVEPOINT seviye_odulu');
                await connection.execute('RELEASE SAVEPOINT seviye_odulu');
                basarisiz(sonuc, tur, odul, error.code); continue;
            }
            await connection.execute('RELEASE SAVEPOINT seviye_odulu');
            if (tur === 'para') sonuc.verilenPara += Number(odul.para);
            else sonuc.verilenEsyalar.push({ id: odul.esyaId, isim: esya.isim || odul.esyaId, miktar: 1 });
        }
    }
}

/**
 * Geriye dönük uyumluluk için genel XP işleme fonksiyonu
 */
async function xpVeDbOdulleriniIsle(guildId, userId, xp, ayarlar, ekonomiAktif) {
    return chatXpVeDbOdulleriniIsle(guildId, userId, xp, ayarlar, ekonomiAktif);
}

/**
 * Türkçe seviye sayıları için yönelme ve ayrılma ekleri (Örn: Seviye 1'den Seviye 3'e)
 */
function ayrilmaEki(num) {
    const n = Math.abs(Number(num)) || 0;
    const son2 = n % 100;
    const son1 = n % 10;
    if (son1 === 0) {
        if (son2 === 40 || son2 === 60) return "'tan";
        if (son2 === 70) return "'ten";
        if (son2 === 10 || son2 === 30 || son2 === 90) return "'dan";
        return "'den";
    }
    if (son1 === 3 || son1 === 4 || son1 === 5) return "'ten";
    if (son1 === 6 || son1 === 9) return "'dan";
    return "'den";
}

function yonelmeEki(num) {
    const n = Math.abs(Number(num)) || 0;
    const son2 = n % 100;
    const son1 = n % 10;
    if (son1 === 0) {
        if ([10, 30, 40, 60, 90].includes(son2)) return "'a";
        if ([20, 50, 70].includes(son2)) return "'ye";
        return "'e";
    }
    if (son1 === 6 || son1 === 9) return "'ya";
    if (son1 === 2 || son1 === 7) return "'ye";
    return "'e";
}

/**
 * Seviye Rol Ödüllerini Kullanıcıya Tanımla / Eski Rolü Kaldır
 */
async function rolOdulleriniIsle(guild, userId, ayarlar, sonuc) {
    if (!guild || !userId || !sonuc) return null;

    // Hem veritabanından hem de ayarlardan tüm rol ödüllerini topla
    const tumOduller = await getSunucuOdulleri(guild.id, ayarlar);
    if (!tumOduller.length) return null;

    const eskiChat = Number(sonuc.eskiChatLevel ?? (sonuc.yeniChatLevel ? sonuc.yeniChatLevel - 1 : sonuc.eskiLevel)) || 1;
    const yeniChat = Number(sonuc.yeniChatLevel ?? sonuc.yeniLevel) || 1;

    const eskiSes = Number(sonuc.eskiSesLevel ?? (sonuc.yeniSesLevel ? sonuc.yeniSesLevel - 1 : sonuc.eskiLevel)) || 1;
    const yeniSes = Number(sonuc.yeniSesLevel ?? sonuc.yeniLevel) || 1;

    const eskiGenel = Number(sonuc.eskiLevel ?? (sonuc.yeniLevel ? sonuc.yeniLevel - 1 : 1)) || 1;
    const yeniGenel = Number(sonuc.yeniLevel) || 1;

    let oduller = [];
    if (sonuc.tur === 'chat' || sonuc.chatLevelAtladi) {
        const chatAdaylar = tumOduller.filter(o => {
            const oTur = String(o.tur || 'chat').toLowerCase();
            return (oTur === 'chat' || oTur === 'genel') && Number(o.seviye) > eskiChat && Number(o.seviye) <= yeniChat && o.rolId;
        });
        oduller = oduller.concat(chatAdaylar);
    }
    if (sonuc.tur === 'ses' || sonuc.sesLevelAtladi) {
        const sesAdaylar = tumOduller.filter(o => {
            const oTur = String(o.tur || 'ses').toLowerCase();
            return (oTur === 'ses' || oTur === 'genel') && Number(o.seviye) > eskiSes && Number(o.seviye) <= yeniSes && o.rolId;
        });
        oduller = oduller.concat(sesAdaylar);
    }
    if ((sonuc.tur === 'genel' || (!sonuc.chatLevelAtladi && !sonuc.sesLevelAtladi)) && sonuc.genelLevelAtladi) {
        const genelAdaylar = tumOduller.filter(o => {
            const oTur = String(o.tur || 'genel').toLowerCase();
            return oTur === 'genel' && Number(o.seviye) > eskiGenel && Number(o.seviye) <= yeniGenel && o.rolId;
        });
        oduller = oduller.concat(genelAdaylar);
    }

    if (!oduller.length) return null;

    // Tekilleştir
    const tekilOduller = [];
    const gorulen = new Set();
    for (const o of oduller) {
        const k = `${o.tur}:${o.seviye}:${o.rolId}`;
        if (!gorulen.has(k)) {
            gorulen.add(k);
            tekilOduller.push(o);
        }
    }

    const seviyeAyar = ayarlar?.seviye || ayarlar || {};
    const eskiRoluAl = Boolean(seviyeAyar.eskiRoluAl);

    // Eğer eskiRoluAl aktifse ve aynı kategori için birden çok yeni rol hak edildiyse sadece EN YÜKSEK olanı ver
    let verilecekOduller = tekilOduller;
    if (eskiRoluAl && tekilOduller.length > 1) {
        const enYuksekHarita = new Map();
        for (const o of tekilOduller) {
            const t = String(o.tur || 'chat').toLowerCase();
            if (!enYuksekHarita.has(t) || Number(o.seviye) > Number(enYuksekHarita.get(t).seviye)) {
                enYuksekHarita.set(t, o);
            }
        }
        verilecekOduller = Array.from(enYuksekHarita.values());
    }

    try {
        const member = await guild.members.fetch({ user: userId, force: true });
        return await uyeRolIsleminiSirala(member, async uye => {
            const baglam = await rolBaglaminiGetir(guild);

            for (const odul of verilecekOduller) {
                const rol = guvenliRoluBul(guild, odul.rolId, baglam);
                if (!rol) {
                    console.warn(`[Seviye Rol Uyarısı] Guild: ${guild.id}, Rol ID: ${odul.rolId} bulunamadı veya hiyerarşi engeli var.`);
                    basarisiz(sonuc, 'rol', odul, 'guvensiz_rol_veya_hiyerarsi');
                    continue;
                }

                const bilgi = { id: rol.id, isim: rol.name, seviye: odul.seviye, tur: odul.tur };
                if (uye.roles.cache.has(rol.id)) {
                    sonuc.zatenVarOlanRoller.push(bilgi);
                } else {
                    try {
                        uye = await uye.roles.add(rol.id, `Yukiora Seviye Sistemi - Seviye ${odul.seviye} Ödülü`);
                        sonuc.verilenRoller.push(bilgi);
                    } catch (error) {
                        console.warn(`[Seviye Rol Hatası] ${rol.name} (${rol.id}) verilemedi:`, error.message);
                        basarisiz(sonuc, 'rol', odul, String(error.code || 'rol_api'));
                        continue;
                    }
                }

                if (eskiRoluAl) {
                    const hedefTur = String(odul.tur || 'chat').toLowerCase();
                    const eskiIds = new Set(
                        tumOduller
                            .filter(o => {
                                const oTur = String(o.tur || 'chat').toLowerCase();
                                return (oTur === hedefTur || oTur === 'genel') && Number(o.seviye) < Number(odul.seviye) && o.rolId && o.rolId !== rol.id;
                            })
                            .map(o => o.rolId)
                    );

                    for (const id of eskiIds) {
                        if (!uye.roles.cache.has(id)) continue;
                        const eski = guvenliRoluBul(guild, id, baglam);
                        if (!eski) continue;
                        try {
                            uye = await uye.roles.remove(id, `Yukiora Seviye Sistemi - Üst seviyeye geçildiği için eski rol kaldırıldı`);
                            sonuc.kaldirilanRoller.push({ id, isim: eski.name, seviye: odul.seviye, tur: odul.tur });
                        } catch (error) {
                            basarisiz(sonuc, 'rol_kaldirma', { ...odul, rolId: id }, String(error.code || 'rol_api'));
                        }
                    }
                }
            }
            return uye;
        });
    } catch (error) {
        console.error('[rolOdulleriniIsle Üye Hatası]', error.message);
        for (const odul of verilecekOduller) basarisiz(sonuc, 'rol', odul, 'uye_getirilemedi');
        return null;
    }
}

/**
 * Seviye Atlama Bildirimini Kanala Gönder
 */
async function seviyeSonucunuYayinla(message, client, ayarlar, sonuc, member, varsayilanTur = 'chat') {
    const guild = message?.guild || member?.guild;
    if (!guild) return false;
    const user = message?.author || member?.user;
    if (!user) return false;

    const tur = sonuc.tur || varsayilanTur;

    try {
        client.emit('yukioraLevelUp', {
            guild,
            member,
            user,
            tur,
            sonuc,
            yeniSeviye: sonuc.yeniLevel,
            eskiSeviye: sonuc.eskiLevel
        });
        client.emit('elysiaLevelUp', {
            guild,
            member,
            user,
            channel: message?.channel || null,
            message,
            content: message?.content,
            sonuc,
            tur,
            seviye: sonuc.yeniLevel,
            yeniSeviye: sonuc.yeniLevel,
            eskiSeviye: sonuc.eskiLevel,
            odulRolId: sonuc.verilenRoller.at(-1)?.id || sonuc.zatenVarOlanRoller.at(-1)?.id || null
        });
    } catch (error) {
        console.warn('[Seviye event]', { code: error.code || error.name });
    }

    let kanal = null;
    let hedefKanalId = null;

    if (tur === 'ses' || sonuc.sesLevelAtladi) {
        hedefKanalId = ayarlar?.sesLogKanalId || ayarlar?.seviye?.sesLogKanalId || ayarlar?.logKanalId || ayarlar?.seviye?.logKanalId;
    } else if (tur === 'chat' || sonuc.chatLevelAtladi) {
        hedefKanalId = ayarlar?.chatLogKanalId || ayarlar?.seviye?.chatLogKanalId || ayarlar?.logKanalId || ayarlar?.seviye?.logKanalId;
    } else {
        hedefKanalId = ayarlar?.logKanalId || ayarlar?.seviye?.logKanalId;
    }

    if (hedefKanalId) {
        kanal = await guild.channels.fetch(hedefKanalId).catch(() => null);
    }
    if (!kanal && message?.channel && !ozelKanalMi(message.channel, ayarlar)) {
        kanal = message.channel;
    }
    if (!kanal && guild.systemChannel && !ozelKanalMi(guild.systemChannel, ayarlar)) {
        kanal = guild.systemChannel;
    }
    if (!kanal) {
        kanal = guild.channels.cache.find(c =>
            c.isTextBased?.() &&
            c.permissionsFor?.(guild.members.me)?.has('SendMessages') &&
            !ozelKanalMi(c, ayarlar)
        ) || null;
    }

    if (!kanal?.isTextBased?.() || typeof kanal.send !== 'function') return false;

    try {
        const eskiChat = Number(sonuc.eskiChatLevel ?? (sonuc.yeniChatLevel ? sonuc.yeniChatLevel - 1 : sonuc.eskiLevel)) || 1;
        const yeniChat = Number(sonuc.yeniChatLevel ?? sonuc.yeniLevel) || 1;
        const eskiSes = Number(sonuc.eskiSesLevel ?? (sonuc.yeniSesLevel ? sonuc.yeniSesLevel - 1 : sonuc.eskiLevel)) || 1;
        const yeniSes = Number(sonuc.yeniSesLevel ?? sonuc.yeniLevel) || 1;
        const eskiGenel = Number(sonuc.eskiLevel ?? (sonuc.yeniLevel ? sonuc.yeniLevel - 1 : 1)) || 1;
        const yeniGenel = Number(sonuc.yeniLevel) || 1;

        const eski = tur === 'ses' ? eskiSes : (tur === 'chat' ? eskiChat : eskiGenel);
        const yeni = tur === 'ses' ? yeniSes : (tur === 'chat' ? yeniChat : yeniGenel);

        // Seviye artışı yoksa duyurma
        if (yeni <= eski) return false;

        // Rol bilgilendirme & ayrıcalık kanalı
        const rolBilgiKanalId = ayarlar?.rolBilgiKanalId
            || ayarlar?.seviye?.rolBilgiKanalId
            || guild.channels?.cache?.find(c => c.isTextBased?.() && (
                c.name.includes('rol-bilgilendirme') ||
                c.name.includes('rol・bilgilendirme') ||
                c.name.includes('rol_bilgilendirme') ||
                c.name.includes('bilgilendirme')
            ))?.id
            || '1529549661692629143';

        // Bu seviye geçişinde yeni kazanılan veya hak edilen rol ödülü tespiti
        const tumOduller = await getSunucuOdulleri(guild.id, ayarlar);
        const yeniKazanilanRol = (sonuc.verilenRoller || []).find(r => 
            (!r.seviye || Number(r.seviye) === Number(yeni)) && 
            (!r.tur || r.tur === tur || r.tur === 'genel')
        );
        const buSeviyeTanimi = tumOduller.find(o => {
            const oTur = String(o.tur || 'chat').toLowerCase();
            return (oTur === tur || oTur === 'genel') && Number(o.seviye) === Number(yeni) && o.rolId;
        });

        const hedefRolId = yeniKazanilanRol?.id || (buSeviyeTanimi ? buSeviyeTanimi.rolId : null);

        const displayName = member?.displayName || user.globalName || user.username;
        const avatarUrl = user.displayAvatarURL?.({ dynamic: true, size: 256 })
            || member?.displayAvatarURL?.({ dynamic: true, size: 256 })
            || 'https://cdn.discordapp.com/embed/avatars/0.png';

        // Özel Animasyonlu / Görsel Emojiler (Standart Discord emojisi kalmayacak şekilde)
        const baslangicEmoji = EMOJILER.pinkheartbounce || '<a:pinkheartbounce:1561703762865688637>';
        const sonEmoji = tur === 'ses'
            ? (EMOJILER.pinkmusicplayer || '<a:pinkmusicplayer:1561703755706007555>')
            : (EMOJILER.pinkgirlyflower || '<a:pinkgirlyflower:1561703731815256154>');
        const rehberEmoji = EMOJILER.kalp_cutepinkbunnygirl || '<a:kalp_cutepinkbunnygirl:1562191093150392390>';
        const rolKazanildiEmoji = EMOJILER.rolepinkheart || EMOJILER.roles || '✨';

        const ayrilma = ayrilmaEki(eski);
        const yonelme = yonelmeEki(yeni);

        // Özel şablon kontrolü (Eski varsayılan şablonlar hariç)
        const hamMesaj = (tur === 'ses' ? (ayarlar?.sesMesaj || ayarlar?.seviye?.sesMesaj) : (tur === 'chat' ? (ayarlar?.chatMesaj || ayarlar?.seviye?.chatMesaj) : null))
            || ayarlar?.mesaj || ayarlar?.seviye?.mesaj || null;
        const ozelSablon = hamMesaj && !hamMesaj.includes('AnimatedBlueFire') && hamMesaj !== VARSAYILAN_SEVIYE_MESAJI ? hamMesaj : null;

        let ilkSatir = `${baslangicEmoji} Tebrikler <@${user.id}>, **Seviye ${eski}**${ayrilma} **Seviye ${yeni}**${yonelme} yükseldin! ${sonEmoji}`;
        if (ozelSablon) {
            const { content } = seviyeMesajiOlustur(ozelSablon, { guild, member, user, sonuc });
            if (content) ilkSatir = content;
        }

        let embedAciklama = ilkSatir;
        if (hedefRolId) {
            embedAciklama += `\n> ${rolKazanildiEmoji} **Kazanılan Rol:** <@&${hedefRolId}>`;
        }
        embedAciklama += `\n\n${rehberEmoji} Seviye yükseldikçe daha iyi ayrıcalıklara sahip olabilirsin! Böyle devam! <#${rolBilgiKanalId}>`;

        const embed = new EmbedBuilder()
            .setColor('#FEE75C')
            .setTitle(`${displayName} leveled up!`)
            .setThumbnail(avatarUrl)
            .setDescription(embedAciklama)
            .setFooter({ text: 'Yukiora Tech' });

        await kanal.send({
            content: `<@${user.id}>`,
            embeds: [embed],
            allowedMentions: { users: [user.id] }
        });
        return true;
    } catch (error) {
        console.warn('[Seviye bildirimi gönderilemedi]', { guildId: guild.id, code: error.code || error.name });
        return false;
    }
}

// ==========================================
// CANLI PERİYODİK SES XP MOTORU (60 SANİYE)
// ==========================================
const sesSonXpZamanlari = new Map(); // `${guildId}:${userId}` -> timestamp
let sesXpCalisiyor = false;

function sesOturumuBaslat(guildId, userId) {
    if (guildId && userId) {
        sesSonXpZamanlari.set(`${guildId}:${userId}`, Date.now());
    }
}

function sesOturumuTemizle(guildId, userId) {
    if (guildId && userId) {
        sesSonXpZamanlari.delete(`${guildId}:${userId}`);
    }
}

/**
 * Kullanıcı sesten ayrıldığında biriken süreyi ve hak ettiği XP'yi hemen işler
 */
async function sesAyrilisiniIsle(guild, member, ayarlar, kalinanSureMs = 0, channel = null) {
    if (!guild || !member || member.user?.bot) return;
    if (channel && ozelKanalMi(channel, ayarlar)) return;
    const key = `${guild.id}:${member.id}`;
    const sonZaman = sesSonXpZamanlari.get(key);
    sesSonXpZamanlari.delete(key);

    const seviyeAyari = ayarlar?.seviye || {};
    if (ayarlar?.seviye?.aktif === false || ayarlar?.seviye_sistemi?.aktif === false) return;

    const simdi = Date.now();
    const referansZamani = sonZaman || (kalinanSureMs > 0 ? (simdi - kalinanSureMs) : null);
    if (!referansZamani) return;

    const gecenMs = Math.max(0, simdi - referansZamani);
    // En az 30 saniye geçmişse hak edilen dakikayı hesapla
    const hakEdilenDk = Math.floor(gecenMs / 60_000) + ((gecenMs % 60_000) >= 30_000 ? 1 : 0);
    if (hakEdilenDk < 1) return;

    const deafIzinli = Boolean(seviyeAyari.sesDeafXp);
    const deafMi = Boolean(member.voice?.selfDeaf || member.voice?.serverDeaf);
    if (deafMi && !deafIzinli) return;

    const sesDakikaXp = Math.max(1, Number(seviyeAyari.sesDakikaXp) || 15);
    const sesDakikaPara = Math.max(0, Number(seviyeAyari.sesDakikaPara) || 10);
    const ekonomiAktif = ayarlar?.ekonomi?.aktif !== false;

    const toplamKazanilanXp = hakEdilenDk * sesDakikaXp;
    const toplamKazanilanPara = hakEdilenDk * sesDakikaPara;

    const sonuc = await sesXpVeDbOdulleriniIsle(
        guild.id,
        member.id,
        toplamKazanilanXp,
        hakEdilenDk,
        seviyeAyari,
        ekonomiAktif
    );

    if (toplamKazanilanPara > 0 && ekonomiAktif) {
        void db.bakiyeGuvenliEkle(guild.id, member.id, toplamKazanilanPara).catch(() => null);
    }

    // Yetkili Haftalık Ses Kotası Takibi
    try {
        const yetkiliKota = require('./yetkiliKotaMotoru.js');
        if (yetkiliKota.yetkiliMi(member, ayarlar)) {
            void yetkiliKota.yetkiliSesEkle(guild.id, member.id, hakEdilenDk * 60);
        }
    } catch {}

    if (sonuc && sonuc.sesLevelAtladi) {
        const guncelUye = await rolOdulleriniIsle(guild, member.id, ayarlar, sonuc);
        await seviyeSonucunuYayinla(null, guild.client, ayarlar, sonuc, guncelUye || member, 'ses');
    }
}

// 24 saatten eski bayat ses zamanlarını temizle (Bellek sızıntısı önleme)
setInterval(() => {
    const simdi = Date.now();
    for (const [anahtar, zaman] of sesSonXpZamanlari.entries()) {
        if (simdi - zaman > 24 * 60 * 60 * 1000) {
            sesSonXpZamanlari.delete(anahtar);
        }
    }
}, 60 * 60 * 1000).unref();

async function sesXpDongusunuIsle(client) {
    if (sesXpCalisiyor || !client?.guilds?.cache) return;
    sesXpCalisiyor = true;

    try {
        const simdi = Date.now();
        for (const guild of client.guilds.cache.values()) {
            try {
                const ayarlar = await db.veriyiGetir(guild.id);
                if (ayarlar?.seviye?.aktif === false || ayarlar?.seviye_sistemi?.aktif === false) continue;

                const seviyeAyari = ayarlar.seviye || {};
                const sesDakikaXp = Math.max(1, Number(seviyeAyari.sesDakikaXp) || 15);
                const sesDakikaPara = Math.max(0, Number(seviyeAyari.sesDakikaPara) || 10);
                const deafIzinli = Boolean(seviyeAyari.sesDeafXp);
                const yalnizIzinli = seviyeAyari.sesYalnizXp !== false; // varsayılan izinli (tek başına da xp kazanabilir)
                const ekonomiAktif = ayarlar?.ekonomi?.aktif !== false;

                const voiceChannels = guild.channels.cache.filter(c =>
                    c.isVoiceBased?.() &&
                    (!guild.afkChannelId || c.id !== guild.afkChannelId) &&
                    !ozelKanalMi(c, ayarlar)
                );

                for (const channel of voiceChannels.values()) {
                    // Hem channel.members hem de guild.voiceStates.cache üzerinden tespit et
                    const channelVoiceStates = guild.voiceStates.cache.filter(vs => vs.channelId === channel.id);
                    if (channelVoiceStates.size === 0) continue;

                    const nonBotVoiceStates = channelVoiceStates.filter(vs => !vs.member?.user?.bot);
                    if (nonBotVoiceStates.size === 0) continue;

                    const yalnizMi = nonBotVoiceStates.size <= 1;
                    if (yalnizMi && !yalnizIzinli) continue;

                    for (const vs of nonBotVoiceStates.values()) {
                        try {
                            const member = vs.member || await guild.members.fetch(vs.id).catch(() => null);
                            if (!member || member.user?.bot) continue;

                            const deafMi = Boolean(vs.selfDeaf || vs.serverDeaf);
                            if (deafMi && !deafIzinli) continue;

                            const key = `${guild.id}:${member.id}`;
                            const sonZaman = sesSonXpZamanlari.get(key);

                            if (!sonZaman) {
                                sesSonXpZamanlari.set(key, simdi);
                                continue;
                            }

                            // En az 50 saniye geçmişse 1 dakikalık XP ve süre ekle
                            if (simdi - sonZaman < 50_000) continue;

                            sesSonXpZamanlari.set(key, simdi);

                            // XP işle
                            const sonuc = await sesXpVeDbOdulleriniIsle(
                                guild.id,
                                member.id,
                                sesDakikaXp,
                                1,
                                seviyeAyari,
                                ekonomiAktif
                            );

                            // Para ödülü
                            if (sesDakikaPara > 0 && ekonomiAktif) {
                                void db.bakiyeGuvenliEkle(guild.id, member.id, sesDakikaPara).catch(() => null);
                            }

                            // Yetkili Haftalık Ses Kotası Takibi
                            try {
                                const yetkiliKota = require('./yetkiliKotaMotoru.js');
                                if (yetkiliKota.yetkiliMi(member, ayarlar)) {
                                    void yetkiliKota.yetkiliSesEkle(guild.id, member.id, 60);
                                }
                            } catch {}

                            // Seviye atladıysa rol ver ve duyur
                            if (sonuc && sonuc.sesLevelAtladi) {
                                const guncelUye = await rolOdulleriniIsle(guild, member.id, ayarlar, sonuc);
                                await seviyeSonucunuYayinla(null, client, ayarlar, sonuc, guncelUye || member, 'ses');
                            }
                        } catch (mErr) {
                            console.warn(`[Ses XP Üye Hatası] ${guild.id}/${vs.id}:`, mErr.message);
                        }
                    }
                }
            } catch (gErr) {
                console.warn(`[Ses XP Sunucu Hatası] ${guild.id}:`, gErr.message);
            }
        }
    } catch (err) {
        console.error('[Ses XP Döngü Hatası]', err);
    } finally {
        sesXpCalisiyor = false;
    }
}

function sesXpZamanlayicisiniBaslat(client) {
    setTimeout(() => {
        void sesXpDongusunuIsle(client);
        setInterval(() => {
            void sesXpDongusunuIsle(client);
        }, 60 * 1000).unref();
    }, 15 * 1000).unref();
    console.log('[Ses XP Motoru] Canlı ses XP periyodik döngüsü devrede (60sn periyot).');
}

/**
 * Kullanıcıya bot veya dashboard üzerinden manuel XP ekler (Chat, Ses veya Genel).
 * Seviye atlarsa rol ödüllerini otomatik tanımlar.
 */
async function manuelXpEkle({ guild, userId, miktar, tur = 'chat', client = null }) {
    const guildId = typeof guild === 'string' ? guild : guild?.id;
    if (!guildId || !userId) throw new Error('guildId ve userId zorunludur.');
    const intMiktar = parseInt(miktar, 10);
    if (!intMiktar || isNaN(intMiktar)) throw new Error('Geçerli bir XP miktarı giriniz.');

    const ayarlar = await db.veriyiGetir(guildId);
    const ozelEsikler = ayarlar?.oduller || ayarlar?.seviye?.oduller || null;

    return db.withTransaction(async connection => {
        // Kullanıcı kaydını oluştur ya da mevcut tut
        await connection.execute(`
            INSERT INTO seviye_sistemi (guild_id, user_id, xp, level, chat_xp, chat_level, ses_xp, ses_level)
            VALUES (?, ?, 0, 1, 0, 1, 0, 1)
            ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)
        `, [guildId, userId]);

        const [satirlar] = await connection.execute(
            'SELECT xp, level, chat_xp, chat_level, ses_xp, ses_level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, userId]
        );
        const row = satirlar[0] || {};
        const eskiTotalXp = Number(row.xp) || 0;
        const eskiChatXp = Number(row.chat_xp) || 0;
        const eskiSesXp = Number(row.ses_xp) || 0;
        const eskiChatLevel = Number(row.chat_level) || 1;
        const eskiSesLevel = Number(row.ses_level) || 1;
        const eskiGenelLevel = Number(row.level) || 1;

        let yeniChatXp = eskiChatXp;
        let yeniSesXp = eskiSesXp;
        let yeniTotalXp = Math.max(0, eskiTotalXp + intMiktar);

        if (tur === 'ses') {
            yeniSesXp = Math.max(0, eskiSesXp + intMiktar);
        } else if (tur === 'chat') {
            yeniChatXp = Math.max(0, eskiChatXp + intMiktar);
        } else {
            // genel
            yeniChatXp = Math.max(0, eskiChatXp + intMiktar);
        }

        const yeniChatLevel = ulasilanLevel(yeniChatXp, 1, ozelEsikler, 'chat');
        const yeniSesLevel = ulasilanLevel(yeniSesXp, 1, ozelEsikler, 'ses');
        const yeniGenelLevel = ulasilanLevel(yeniTotalXp, 1, ozelEsikler, 'genel');

        await connection.execute(`
            UPDATE seviye_sistemi
            SET xp = ?, level = ?, chat_xp = ?, chat_level = ?, ses_xp = ?, ses_level = ?
            WHERE guild_id = ? AND user_id = ?
        `, [yeniTotalXp, yeniGenelLevel, yeniChatXp, yeniChatLevel, yeniSesXp, yeniSesLevel, guildId, userId]);

        const chatLevelAtladi = yeniChatLevel > eskiChatLevel;
        const sesLevelAtladi = yeniSesLevel > eskiSesLevel;
        const genelLevelAtladi = yeniGenelLevel > eskiGenelLevel;
        const levelAtladi = chatLevelAtladi || sesLevelAtladi || genelLevelAtladi;

        const sonuc = sonucOlustur(eskiGenelLevel, yeniGenelLevel, yeniTotalXp);
        sonuc.tur = tur;
        sonuc.eskiChatLevel = eskiChatLevel;
        sonuc.yeniChatLevel = yeniChatLevel;
        sonuc.chatLevelAtladi = chatLevelAtladi;
        sonuc.eskiSesLevel = eskiSesLevel;
        sonuc.yeniSesLevel = yeniSesLevel;
        sonuc.sesLevelAtladi = sesLevelAtladi;
        sonuc.genelLevelAtladi = genelLevelAtladi;

        // Rol ödüllerini ver ve duyur
        if (levelAtladi && typeof guild === 'object' && guild?.members) {
            try {
                const guncelUye = await rolOdulleriniIsle(guild, userId, ayarlar, sonuc);
                const hedefUye = guncelUye || (typeof guild?.members?.fetch === 'function' ? await guild.members.fetch(userId).catch(() => null) : null);
                if (client && hedefUye) {
                    await seviyeSonucunuYayinla(null, client, ayarlar, sonuc, hedefUye, tur).catch(() => null);
                }
            } catch (rErr) {
                console.warn('[manuelXpEkle] Rol ödülü hatası:', rErr.message);
            }
        }

        return {
            guildId,
            userId,
            miktar: intMiktar,
            tur,
            eskiTotalXp,
            yeniTotalXp,
            eskiGenelLevel,
            yeniGenelLevel,
            eskiChatLevel,
            yeniChatLevel,
            eskiSesLevel,
            yeniSesLevel,
            levelAtladi,
            sonuc
        };
    });
}

/**
 * Kullanıcının seviye ve XP verilerini sıfırlar.
 */
async function manuelXpSifirla({ guildId, userId }) {
    if (!guildId || !userId) throw new Error('guildId ve userId zorunludur.');
    await db.pool.execute(
        `UPDATE seviye_sistemi
         SET xp = 0, level = 1, chat_xp = 0, chat_level = 1, ses_xp = 0, ses_level = 1
         WHERE guild_id = ? AND user_id = ?`,
        [guildId, userId]
    );
    return { success: true };
}

/**
 * Mevcut kullanıcıların chat_level ve ses_level değerlerini veritabanındaki
 * chat_xp ve ses_xp verilerine göre yeniden hesaplar ve senkronize eder.
 */
async function seviyeleriSenkronizeEt(guildId = null) {
    const where = guildId ? 'WHERE guild_id = ?' : '';
    const params = guildId ? [guildId] : [];
    const [rows] = await db.pool.execute(
        `SELECT guild_id, user_id, xp, level, chat_xp, chat_level, ses_xp, ses_level FROM seviye_sistemi ${where}`,
        params
    );

    let guncellenenSayi = 0;
    for (const row of rows) {
        const ayarlar = await db.veriyiGetir(row.guild_id);
        const ozelEsikler = ayarlar?.oduller || ayarlar?.seviye?.oduller || null;

        const dogruChatLevel = ulasilanLevel(row.chat_xp, 1, ozelEsikler, 'chat');
        const dogruSesLevel = ulasilanLevel(row.ses_xp, 1, ozelEsikler, 'ses');
        const dogruGenelLevel = ulasilanLevel(row.xp, 1, ozelEsikler, 'genel');

        const yeniChat = Math.max(row.chat_level || 1, dogruChatLevel);
        const yeniSes = Math.max(row.ses_level || 1, dogruSesLevel);
        const yeniGenel = Math.max(row.level || 1, dogruGenelLevel);

        if (yeniChat !== row.chat_level || yeniSes !== row.ses_level || yeniGenel !== row.level) {
            await db.pool.execute(
                'UPDATE seviye_sistemi SET chat_level = ?, ses_level = ?, level = ? WHERE guild_id = ? AND user_id = ?',
                [yeniChat, yeniSes, yeniGenel, row.guild_id, row.user_id]
            );
            guncellenenSayi++;
        }
    }
    return guncellenenSayi;
}

module.exports = {
    sonucOlustur,
    hedefOduller,
    getSunucuOdulleri,
    chatXpVeDbOdulleriniIsle,
    sesXpVeDbOdulleriniIsle,
    xpVeDbOdulleriniIsle,
    rolOdulleriniIsle,
    seviyeSonucunuYayinla,
    sesXpDongusunuIsle,
    sesXpZamanlayicisiniBaslat,
    sesOturumuBaslat,
    sesOturumuTemizle,
    sesAyrilisiniIsle,
    manuelXpEkle,
    manuelXpSifirla,
    seviyeleriSenkronizeEt,
    ozelKanalMi,
    ayrilmaEki,
    yonelmeEki
};
