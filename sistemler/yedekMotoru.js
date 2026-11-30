'use strict';

const { ChannelType, PermissionFlagsBits } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');
const db = require('./veritabani.js');
const { randomUUID } = require('crypto');

const YEDEK_KLASORU = path.resolve(__dirname, '../backups');
try {
    if (!fs.existsSync(YEDEK_KLASORU)) {
        fs.mkdirSync(YEDEK_KLASORU, { recursive: true });
    }
} catch {}

/**
 * Sunucu felaket kurtarma ve yapılandırma yedekleme motoru
 */
class YedekMotoru {
    /**
     * Rastgele benzersiz yedek kodu üretir (örn: YDK-A1B2C3D4)
     */
    static kodUret(onEk = 'YDK') {
        const hash = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
        return `${onEk}-${hash}`;
    }

    /**
     * Sunucunun rollerini, kategorilerini ve kanallarını eksiksiz yedekler.
     */
    static async yedekAl(guild, olusturanId, baslik = 'Manuel Yedek') {
        if (!guild || !guild.roles || !guild.channels) {
            throw new Error('Geçersiz sunucu nesnesi!');
        }

        // 1. Rolleri topla (@everyone ve bot entegrasyon rolleri hariç)
        const rolesList = Array.from(guild.roles.cache.values());
        const roller = rolesList
            .filter(r => r.id !== guild.id && !r.managed)
            .sort((a, b) => (b.position || 0) - (a.position || 0))
            .map(r => ({
                id: r.id,
                isim: r.name,
                renk: r.hexColor,
                izinler: r.permissions?.bitfield ? r.permissions.bitfield.toString() : '0',
                ayri: Boolean(r.hoist),
                etiketlenebilir: Boolean(r.mentionable),
                pozisyon: r.position || 0
            }));

        // 2. Kategoriler ve kanalları topla
        const kategoriler = [];
        const kanallar = [];

        guild.channels.cache.forEach(c => {
            const overwrites = c.permissionOverwrites?.cache ? Array.from(c.permissionOverwrites.cache.values()) : [];
            const izinler = overwrites.map(po => ({
                id: po.id,
                tip: po.type,
                izinVer: po.allow?.bitfield ? po.allow.bitfield.toString() : '0',
                reddet: po.deny?.bitfield ? po.deny.bitfield.toString() : '0'
            }));

            if (c.type === ChannelType.GuildCategory) {
                kategoriler.push({
                    id: c.id,
                    isim: c.name,
                    pozisyon: c.position,
                    izinler
                });
            } else {
                kanallar.push({
                    id: c.id,
                    isim: c.name,
                    tip: c.type,
                    ebeveynId: c.parentId,
                    pozisyon: c.position,
                    konu: c.topic || null,
                    nsfw: Boolean(c.nsfw),
                    yavasMod: c.rateLimitPerUser || 0,
                    bitrate: c.bitrate || undefined,
                    kullaniciLimiti: c.userLimit || undefined,
                    izinler
                });
            }
        });

        let botAyarlari = null;
        try {
            botAyarlari = await db.veriyiGetir(guild.id);
        } catch {}

        const veriPaketi = {
            surum: 4,
            sunucuAdi: guild.name,
            olusturmaTarihi: new Date().toISOString(),
            roller,
            kategoriler,
            kanallar,
            botAyarlari
        };

        const yedekKodu = this.kodUret('YDK');
        const jsonVeri = JSON.stringify(veriPaketi);

        await db.pool.execute(
            `INSERT INTO sunucu_yedekler (yedek_kodu, guild_id, olusturan_id, baslik, veri, olusturma_tarihi)
             VALUES (?, ?, ?, ?, ?, NOW())`,
            [yedekKodu, guild.id, olusturanId, baslik.slice(0, 250), jsonVeri]
        );

        // Eski sunucu_yedekleri tablosu ile de senkronize tut
        try {
            await db.pool.execute(
                `INSERT INTO sunucu_yedekleri (yedek_id, guild_id, olusturan_id, veri)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE veri = VALUES(veri)`,
                [yedekKodu, guild.id, olusturanId, jsonVeri]
            );
        } catch {
            // sessiz devam
        }

        // Yerel disk yedeği (Veritabanı çökse bile dosyadan kurtarma için)
        try {
            const diskDosyaYolu = path.join(YEDEK_KLASORU, `guild_${guild.id}_${yedekKodu}.json`);
            fs.writeFileSync(diskDosyaYolu, JSON.stringify({
                yedekKodu,
                guildId: guild.id,
                olusturanId,
                baslik: baslik.slice(0, 250),
                olusturmaTarihi: veriPaketi.olusturmaTarihi,
                veri: veriPaketi
            }, null, 2), 'utf8');
        } catch {}

        return {
            kod: yedekKodu,
            yedekKodu,
            baslik,
            rolSayisi: roller.length,
            kategoriSayisi: kategoriler.length,
            kanalSayisi: kanallar.length,
            tarih: new Date()
        };
    }

    /**
     * Belirtilen yedek kodunun detaylarını getirir
     */
    static async yedekBilgi(yedekKodu) {
        if (!yedekKodu) return null;

        const [satirlar] = await db.pool.query(
            'SELECT * FROM sunucu_yedekler WHERE yedek_kodu = ? LIMIT 1',
            [yedekKodu.trim().toUpperCase()]
        );

        if (!satirlar || satirlar.length === 0) {
            // Eski tablodan kontrol et
            const [eskiSatirlar] = await db.pool.query(
                'SELECT * FROM sunucu_yedekleri WHERE yedek_id = ? LIMIT 1',
                [yedekKodu.trim().toUpperCase()]
            );
            if (!eskiSatirlar || eskiSatirlar.length === 0) return null;

            const eski = eskiSatirlar[0];
            let parsed = null;
            try {
                parsed = typeof eski.veri === 'string' ? JSON.parse(eski.veri) : eski.veri;
            } catch {
                parsed = null;
            }
            return {
                yedekKodu: eski.yedek_id,
                guildId: eski.guild_id,
                olusturanId: eski.olusturan_id,
                baslik: 'Eski Sistem Yedeği',
                olusturmaTarihi: eski.tarih,
                veri: parsed
            };
        }

        const kayit = satirlar[0];
        let parsed = null;
        try {
            parsed = typeof kayit.veri === 'string' ? JSON.parse(kayit.veri) : kayit.veri;
        } catch {
            parsed = null;
        }

        return {
            yedekKodu: kayit.yedek_kodu,
            guildId: kayit.guild_id,
            olusturanId: kayit.olusturan_id,
            baslik: kayit.baslik,
            olusturmaTarihi: kayit.olusturma_tarihi,
            veri: parsed
        };
    }

    /**
     * Sunucuya ait son yedekleri listeler
     */
    static async yedekListele(guildId, limit = 10) {
        const [satirlar] = await db.pool.query(
            `SELECT yedek_kodu, baslik, olusturan_id, olusturma_tarihi, CHAR_LENGTH(veri) as boyut
             FROM sunucu_yedekler
             WHERE guild_id = ?
             ORDER BY olusturma_tarihi DESC
             LIMIT ?`,
            [guildId, Math.min(Math.max(Number(limit) || 10, 1), 25)]
        );

        return satirlar;
    }

    /**
     * Bir yedeği sistemden siler
     */
    static async yedekSil(yedekKodu, guildId) {
        const kod = yedekKodu.trim().toUpperCase();
        const [sonuc] = await db.pool.query(
            'DELETE FROM sunucu_yedekler WHERE yedek_kodu = ? AND guild_id = ?',
            [kod, guildId]
        );

        await db.pool.query(
            'DELETE FROM sunucu_yedekleri WHERE yedek_id = ? AND guild_id = ?',
            [kod, guildId]
        ).catch(() => {});

        return (sonuc.affectedRows || 0) > 0;
    }

    /**
     * Yedeği sunucuya kurar (Felaket Kurtarma).
     * Önce güvenlik amacıyla anlık durumu otomatik yedekler.
     */
    static async yedekKur(guild, yedekKodu, yetkili) {
        if (!guild || !guild.members) throw new Error('Geçersiz sunucu!');

        const botMember = guild.members.me;
        if (!botMember || !botMember.permissions.has(PermissionFlagsBits.Administrator)) {
            throw new Error('Bot bu sunucuda Yönetici (Administrator) yetkisine sahip olmalıdır.');
        }

        const yedek = await this.yedekBilgi(yedekKodu);
        if (!yedek || !yedek.veri) {
            throw new Error('Belirtilen yedek kodu bulunamadı veya veri bozuk!');
        }

        // Güvenlik: Kurulumdan önce anlık durumu otomatik yedekle
        const guvenlikYedegi = await this.yedekAl(
            guild,
            yetkili?.id || botMember.id,
            `Otomatik Kurtarma Öncesi Yedek (${yedekKodu})`
        );

        const veri = yedek.veri;
        const roller = Array.isArray(veri.roller) ? veri.roller : [];
        const kategoriler = Array.isArray(veri.kategoriler) ? veri.kategoriler : [];
        const kanallar = Array.isArray(veri.kanallar) ? veri.kanallar : [];

        let olusturulanRol = 0;
        let olusturulanKanal = 0;

        // Rol haritası (Eski rol id/isim -> Yeni Discord Role)
        const rolHaritasi = new Map();

        // 1. Rolleri oluştur veya güncelle
        for (const r of roller) {
            try {
                let mevcutRol = guild.roles.cache.find(x => x.name.toLowerCase() === r.isim.toLowerCase());
                if (!mevcutRol && botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
                    mevcutRol = await guild.roles.create({
                        name: r.isim,
                        color: r.renk || undefined,
                        hoist: Boolean(r.ayri),
                        mentionable: Boolean(r.etiketlenebilir),
                        permissions: BigInt(r.izinler || '0'),
                        reason: `Yukiora Yedek Kurulumu: ${yedekKodu}`
                    });
                    olusturulanRol++;
                }
                if (mevcutRol) {
                    rolHaritasi.set(r.id, mevcutRol.id);
                    rolHaritasi.set(r.isim, mevcutRol.id);
                }
            } catch {
                // yetki sırası hatası vb. olursa devam et
            }
        }

        // İzin haritalama yardımcısı
        const izinleriDonustur = (kayitliIzinler) => {
            if (!Array.isArray(kayitliIzinler)) return [];
            const sonuc = [];

            for (const iz of kayitliIzinler) {
                let hedefId = iz.id;
                if (iz.id === veri.sunucuAdi || iz.id === guild.id) {
                    hedefId = guild.id; // @everyone
                } else if (rolHaritasi.has(iz.id)) {
                    hedefId = rolHaritasi.get(iz.id);
                }

                if (hedefId) {
                    sonuc.push({
                        id: hedefId,
                        allow: BigInt(iz.izinVer || '0'),
                        deny: BigInt(iz.reddet || '0')
                    });
                }
            }
            return sonuc;
        };

        // Kategori haritası
        const kategoriHaritasi = new Map();

        // 2. Kategorileri kur
        for (const kat of kategoriler) {
            try {
                let mevcutKat = guild.channels.cache.find(
                    c => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === kat.isim.toLowerCase()
                );
                if (!mevcutKat) {
                    mevcutKat = await guild.channels.create({
                        name: kat.isim,
                        type: ChannelType.GuildCategory,
                        permissionOverwrites: izinleriDonustur(kat.izinler),
                        reason: `Yukiora Yedek Kurulumu: ${yedekKodu}`
                    });
                    olusturulanKanal++;
                }
                if (mevcutKat) {
                    kategoriHaritasi.set(kat.id, mevcutKat.id);
                    kategoriHaritasi.set(kat.isim, mevcutKat.id);
                }
            } catch {
                // devam et
            }
        }

        // 3. Kanalları kur
        for (const kn of kanallar) {
            try {
                const ebeveynId = kn.ebeveynId ? (kategoriHaritasi.get(kn.ebeveynId) || null) : null;
                const mevcutKanal = guild.channels.cache.find(
                    c => c.name.toLowerCase() === kn.isim.toLowerCase() && c.type === kn.tip
                );

                if (!mevcutKanal) {
                    const secenekler = {
                        name: kn.isim,
                        type: kn.tip,
                        parent: ebeveynId,
                        nsfw: Boolean(kn.nsfw),
                        permissionOverwrites: izinleriDonustur(kn.izinler),
                        reason: `Yukiora Yedek Kurulumu: ${yedekKodu}`
                    };

                    if (kn.konu && [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum].includes(kn.tip)) {
                        secenekler.topic = kn.konu;
                    }
                    if (kn.yavasMod && kn.tip === ChannelType.GuildText) {
                        secenekler.rateLimitPerUser = kn.yavasMod;
                    }
                    if (kn.bitrate && kn.tip === ChannelType.GuildVoice) {
                        secenekler.bitrate = Math.min(kn.bitrate, guild.maximumBitrate || 96000);
                    }
                    if (kn.kullaniciLimiti && kn.tip === ChannelType.GuildVoice) {
                        secenekler.userLimit = kn.kullaniciLimiti;
                    }

                    await guild.channels.create(secenekler);
                    olusturulanKanal++;
                }
            } catch {
                // devam et
            }
        }

        // 4. Bot yapılandırma ayarları yedekte mevcutsa geri yükle
        if (veri.botAyarlari && typeof veri.botAyarlari === 'object') {
            try {
                await db.veriyiKaydet(guild.id, veri.botAyarlari);
                db.ayarOnbelleginiTemizle(guild.id);
            } catch {}
        }

        return {
            baslik: yedek.baslik,
            olusturulanRol,
            olusturulanKanal,
            guvenlikKodu: guvenlikYedegi.kod
        };
    }

    /**
     * Tüm MySQL veritabanı tablolarını yerel diske (backups/) anlık görüntü (snapshot) olarak yedekler.
     * VDS veya veritabanı çökmesi durumunda sıfır veri kaybı sağlar.
     */
    /**
     * Tüm MySQL ve SQLite veritabanı tablolarını yerel diske (backups/) tam anlık görüntü (snapshot & SQL dump) olarak yedekler.
     * VDS veya veritabanı çökmesi durumunda sıfır veri kaybı sağlar.
     */
    static async tamVeritabaniYedegiAl(sebep = 'Otomatik Koruma') {
        let tablolar = [];
        try {
            const [rows] = await db.pool.query('SHOW TABLES');
            if (Array.isArray(rows) && rows.length > 0) {
                const prop = Object.keys(rows[0])[0];
                tablolar = rows.map(r => r[prop]).filter(Boolean);
            }
        } catch {}

        if (!tablolar || tablolar.length === 0) {
            tablolar = [
                'sunucu_ayarlari',
                'ekonomi_sistemi',
                'kullanici_profilleri',
                'ozel_komutlar',
                'otomatik_yanitlar',
                'sabitlenen_mesajlar',
                'buton_rolleri',
                'seviye_rol_odulleri',
                'sunucu_whitelist',
                'market_esyalari',
                'kullanici_sicil',
                'sunucu_yedekler',
                'dashboard_kullanicilari',
                'ozel_oda_hafiza'
            ];
        }

        const veriSeti = {};
        let toplamKayit = 0;

        for (const tablo of tablolar) {
            try {
                const [satirlar] = await db.pool.query(`SELECT * FROM \`${tablo}\``);
                veriSeti[tablo] = satirlar || [];
                toplamKayit += (satirlar?.length || 0);
            } catch {
                veriSeti[tablo] = [];
            }
        }

        const zamanDamgasi = new Date().toISOString().replace(/[:.]/g, '-');
        const dosyaAdi = `db_snapshot_${zamanDamgasi}.json`;
        const tamYol = path.join(YEDEK_KLASORU, dosyaAdi);
        const enSonYol = path.join(YEDEK_KLASORU, 'latest_snapshot.json');

        const paket = {
            surum: 2,
            sebep,
            olusturmaTarihi: new Date().toISOString(),
            toplamTablo: tablolar.length,
            toplamKayit,
            tablolar: veriSeti
        };

        const icerik = JSON.stringify(paket, null, 2);
        fs.writeFileSync(tamYol, icerik, 'utf8');
        fs.writeFileSync(enSonYol, icerik, 'utf8');

        // 2. MySQL Dump (.sql) Yedeği (Eğer mysqldump mevcutsa)
        let sqlDumpDosyasi = null;
        try {
            const mysqldumpYollari = [
                'C:\\xampp\\mysql\\bin\\mysqldump.exe',
                'D:\\xampp\\mysql\\bin\\mysqldump.exe',
                'mysqldump'
            ];
            let mysqldumpExe = null;
            for (const p of mysqldumpYollari) {
                if (p === 'mysqldump' || fs.existsSync(p)) {
                    mysqldumpExe = p;
                    break;
                }
            }

            if (mysqldumpExe) {
                const sqlAdi = `db_dump_${zamanDamgasi}.sql`;
                const sqlYolu = path.join(YEDEK_KLASORU, sqlAdi);
                const host = process.env.DB_HOST || '127.0.0.1';
                const port = process.env.DB_PORT || '3307';
                const user = process.env.DB_USER || 'root';
                const pass = process.env.DB_PASS ? `-p"${process.env.DB_PASS}"` : '';
                const dbName = process.env.DB_NAME || 'elysia_bot';

                const { execSync } = require('child_process');
                execSync(`"${mysqldumpExe}" -h ${host} -P ${port} -u ${user} ${pass} ${dbName} --result-file="${sqlYolu}"`, {
                    stdio: 'ignore',
                    timeout: 30000
                });
                sqlDumpDosyasi = sqlAdi;
                try {
                    fs.copyFileSync(sqlYolu, path.join(YEDEK_KLASORU, 'latest_dump.sql'));
                } catch {}
            }
        } catch (dumpErr) {
            // JSON yedeği zaten alındığı için dump hatası süreci kesintiye uğratmaz
        }

        // 3. SQLite Veritabanı Yedeği (data/partner.db vs.)
        try {
            const sqliteYollari = [
                path.resolve(__dirname, '../data/partner.db')
            ];
            for (const sqlitePath of sqliteYollari) {
                if (fs.existsSync(sqlitePath)) {
                    const sqliteBase = path.basename(sqlitePath, path.extname(sqlitePath));
                    const sqliteYedekYol = path.join(YEDEK_KLASORU, `${sqliteBase}_${zamanDamgasi}.sqlite`);
                    fs.copyFileSync(sqlitePath, sqliteYedekYol);
                    fs.copyFileSync(sqlitePath, path.join(YEDEK_KLASORU, `latest_${sqliteBase}.sqlite`));
                }
            }
        } catch {}

        // Eski snapshot ve dump dosyalarını temizle (Son 20 snapshot saklanır)
        try {
            const dosyalar = fs.readdirSync(YEDEK_KLASORU);
            const dosyaGruplari = {
                json: dosyalar.filter(f => f.startsWith('db_snapshot_') && f.endsWith('.json')).sort().reverse(),
                sql: dosyalar.filter(f => f.startsWith('db_dump_') && f.endsWith('.sql')).sort().reverse(),
                sqlite: dosyalar.filter(f => f.startsWith('partner_db_') && f.endsWith('.sqlite')).sort().reverse()
            };
            for (const liste of Object.values(dosyaGruplari)) {
                for (const eski of liste.slice(20)) {
                    try { fs.unlinkSync(path.join(YEDEK_KLASORU, eski)); } catch {}
                }
            }
        } catch {}

        return {
            dosyaAdi,
            sqlDumpDosyasi,
            tamYol,
            toplamKayit,
            toplamTablo: tablolar.length,
            tarih: paket.olusturmaTarihi
        };
    }

    /**
     * Yerel diskteki tam veritabanı snapshot'ını (varsayılan: latest_snapshot.json) MySQL'e geri yükler.
     */
    static async tamVeritabaniYedegiKur(dosyaAdi = 'latest_snapshot.json') {
        const guvenliAd = path.basename(dosyaAdi);
        const tamYol = path.join(YEDEK_KLASORU, guvenliAd);
        if (!fs.existsSync(tamYol)) {
            throw new Error(`Yedek dosyası bulunamadı: ${guvenliAd}`);
        }

        const paket = JSON.parse(fs.readFileSync(tamYol, 'utf8'));
        if (!paket?.tablolar || typeof paket.tablolar !== 'object') {
            throw new Error('Geçersiz snapshot dosya formatı.');
        }

        let geriYuklenenKayit = 0;
        for (const [tablo, satirlar] of Object.entries(paket.tablolar)) {
            if (!Array.isArray(satirlar) || satirlar.length === 0) continue;
            for (const satir of satirlar) {
                const sutunlar = Object.keys(satir);
                if (sutunlar.length === 0) continue;
                const degerler = sutunlar.map(k => {
                    const v = satir[k];
                    if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
                        return JSON.stringify(v);
                    }
                    return v;
                });
                const yerTutucular = sutunlar.map(() => '?').join(', ');
                const guncellemeler = sutunlar.map(k => `\`${k}\` = VALUES(\`${k}\`)`).join(', ');
                try {
                    await db.pool.query(
                        `INSERT INTO \`${tablo}\` (${sutunlar.map(k => `\`${k}\``).join(', ')}) VALUES (${yerTutucular}) ON DUPLICATE KEY UPDATE ${guncellemeler}`,
                        degerler
                    );
                    geriYuklenenKayit++;
                } catch {}
            }
        }

        db.ayarOnbelleginiTemizle();
        return {
            dosyaAdi: guvenliAd,
            geriYuklenenKayit,
            olusturmaTarihi: paket.olusturmaTarihi
        };
    }

    /**
     * Yerel diskteki veritabanı snapshot dosyalarını listeler.
     */
    static diskYedekleriniListele() {
        try {
            if (!fs.existsSync(YEDEK_KLASORU)) return [];
            return fs.readdirSync(YEDEK_KLASORU)
                .filter(f => f.startsWith('db_snapshot_') && f.endsWith('.json'))
                .sort()
                .reverse()
                .slice(0, 15)
                .map(f => {
                    const stat = fs.statSync(path.join(YEDEK_KLASORU, f));
                    return {
                        dosyaAdi: f,
                        boyutKB: Math.round(stat.size / 1024),
                        tarih: stat.mtime
                    };
                });
        } catch {
            return [];
        }
    }
}

module.exports = YedekMotoru;
