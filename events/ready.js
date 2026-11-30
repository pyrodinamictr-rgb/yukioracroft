const { Events, ActivityType } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { sohbetEtkinlikMotorunuBaslat } = require('../sistemler/etkinlikMotoru.js');
const { baslat: panelMotorunuBaslat } = require('../sistemler/panelMotoru.js');
const { baslat: etkilesimliMenuMotorunuBaslat } = require('../sistemler/etkilesimliMenuMotoru.js');
const { baslat: cekilisMotorunuBaslat } = require('../sistemler/cekilisMotoru.js');
const { bekleyenYargiIslemleriniKurtar } = require('../sistemler/yargiMotoru.js');
const { emojileriSenkronizeEt } = require('../sistemler/emojiler.js');
const { otomatikYedeklemeyiBaslat } = require('../sistemler/otomatikYedekleyici.js');
const { sesXpZamanlayicisiniBaslat, seviyeleriSenkronizeEt } = require('../sistemler/seviyeMotoru.js');

function sureliRolDenetleyicisiBaslat(client) {
    let calisiyor = false;
    const denetle = async () => {
        if (calisiyor) return;
        calisiyor = true;
        try {
            const [roller] = await db.pool.query(
                'SELECT id, guild_id, user_id, role_id FROM sureli_roller WHERE aktif = 1 AND bitis_zamani <= ? LIMIT 50',
                [Date.now()]
            );

            for (const kayit of roller) {
                const guild = client.guilds?.cache?.get(kayit.guild_id);
                if (!guild) {
                    await db.pool.query('UPDATE sureli_roller SET aktif = 0 WHERE id = ?', [kayit.id]).catch(() => null);
                    continue;
                }

                const member = await guild.members.fetch(kayit.user_id).catch(() => null);
                if (!member) {
                    await db.pool.query('UPDATE sureli_roller SET aktif = 0 WHERE id = ?', [kayit.id]).catch(() => null);
                    continue;
                }

                let tamamlandi = !member.roles.cache.has(kayit.role_id);
                if (!tamamlandi) {
                    const role = guild.roles.cache.get(kayit.role_id);
                    if (!role || !role.editable || !member.manageable) {
                        console.warn(`[UYARI - ready süreli rol hiyerarşi engeli] ${member.user?.tag || kayit.user_id} üzerinden ${kayit.role_id} rolü yetki/hiyerarşi nedeniyle kaldırılamadı, kayıt pasife alınıyor.`);
                        tamamlandi = true;
                    } else {
                        tamamlandi = await member.roles
                            .remove(kayit.role_id, 'Süreli rol süresi doldu.')
                            .then(() => true)
                            .catch(error => {
                                console.error('[HATA - ready süreli rol kaldırılamadı]', error);
                                return false;
                            });
                    }
                }

                if (tamamlandi) {
                    await db.pool.query('UPDATE sureli_roller SET aktif = 0 WHERE id = ?', [kayit.id]);
                }
            }
        } catch (error) {
            console.error('[HATA - events/ready.js:sureli-rol-denetimi]', error);
            await client.hataRaporla(error, { komutEvent: 'ready:sureli-rol-denetimi' });
        } finally {
            calisiyor = false;
        }
    };

    void denetle();
    setInterval(denetle, 60 * 1000).unref();
}

function bellekTemizliginiBaslat(client) {
    const temizle = () => {
        const simdi = Date.now();
        client.mesajHafizasi.sweep(veri => simdi - (veri.sonGorulme || 0) > 30 * 60 * 1000);
        client.cooldowns.sweep(veri => simdi - (veri.sonGorulme || 0) > 10 * 60 * 1000);
    };

    setInterval(temizle, 10 * 60 * 1000).unref();
}

function yargiKurtarmasiniBaslat(client) {
    let calisiyor = false;
    const kurtar = async () => {
        if (calisiyor) return;
        calisiyor = true;
        try {
            await bekleyenYargiIslemleriniKurtar(client);
        } catch (error) {
            console.error('[HATA - events/ready.js:yargi-kurtarma]', error);
            await client.hataRaporla(error, { komutEvent: 'ready:yargi-kurtarma' });
        } finally {
            calisiyor = false;
        }
    };
    void kurtar();
    setInterval(kurtar, 60_000).unref();
}

module.exports = {
    name: Events.ClientReady,
    once: true, // Sadece bir kere çalışır
    async execute(client) {
        console.log(`[Sistem] Aktif: ${client.user.tag}`);

        // Global Kara Liste motoruna client referansını bağla ve önbelleği ısıt
        try {
            const karaListeMotoru = require('../sistemler/guvenlik/KaraListeMotoru.js');
            karaListeMotoru.setClient(client);
            await karaListeMotoru.hazirla();
        } catch (klErr) {
            console.warn('[KaraListe] Başlatma uyarısı:', klErr.message);
        }

        // Yukiora Design Custom RPC / Yılbaşı Özel Oynuyor Durumu
        const yilbasiDurumlari = [
            { name: '❄️ Yılbaşı Özel • .yilbasi | .kartopu', state: '🎄 Yukiora 2027 • Kış Sezonu Aktif' },
            { name: '🎁 .noelhediye ile Şansını Dene!', state: '✨ Kurumsal Koruma & Yılbaşı Eğlencesi' },
            { name: '⛄ Yukiora Design • Mutlu Yıllar', state: '❄️ .yardim ile Tüm Komutları Keşfet' }
        ];
        let rpcIndex = 0;
        const rpcGuncelle = () => {
            try {
                const secilen = yilbasiDurumlari[rpcIndex % yilbasiDurumlari.length];
                rpcIndex++;
                client.user?.setPresence({
                    status: 'online',
                    activities: [
                        {
                            name: secilen.name,
                            type: ActivityType.Playing,
                            state: secilen.state
                        }
                    ]
                });
            } catch {}
        };
        rpcGuncelle();
        setInterval(rpcGuncelle, 2 * 60 * 1000).unref();

        await db.hazir();
        await db.yarimKalanOyunlariIadeEt();
        await panelMotorunuBaslat(client);
        let etkilesimliMenuSayisi = 0;
        try {
            etkilesimliMenuSayisi = await etkilesimliMenuMotorunuBaslat();
        } catch (error) {
            console.error('[HATA - events/ready.js:etkilesimli-menu-cache]', error);
            await client.hataRaporla(error, { komutEvent: 'ready:etkilesimli-menu-cache' });
        }
        sohbetEtkinlikMotorunuBaslat(client);
        try {
            await cekilisMotorunuBaslat(client);
        } catch (error) {
            console.error('[HATA - events/ready.js:cekilis-motoru]', error);
            await client.hataRaporla(error, { komutEvent: 'ready:cekilis-motoru' });
        }
        sureliRolDenetleyicisiBaslat(client);
        yargiKurtarmasiniBaslat(client);

        // İtiraf masası mevcut panellerini canlı olarak güncelle
        try {
            const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
            for (const guild of client.guilds.cache.values()) {
                ItirafPaneli.mevcutPaneliGuncelle(client, guild.id).catch(() => null);
            }
        } catch {}
        bellekTemizliginiBaslat(client);
        await emojileriSenkronizeEt(client);
        otomatikYedeklemeyiBaslat(client);
        sesXpZamanlayicisiniBaslat(client);

        // Canlı Duyuru & Zamanlanmış Mesaj Stüdyosu motorunu başlat
        try {
            const duyuruMotoru = require('../sistemler/duyuruMotoru.js');
            duyuruMotoru.baslat(client);
        } catch (dmErr) {
            console.warn('[DuyuruMotoru] Başlatma uyarısı:', dmErr.message);
        }
        try {
            await seviyeleriSenkronizeEt();
            console.log('[Seviye Motoru] Kullanıcı seviyeleri ve XP eşikleri veritabanıyla senkronize edildi.');
        } catch (sErr) {
            console.warn('[Seviye Senkron Hatası]', sErr.message);
        }
        try {
            const OtomasyonMotoru = require('../sistemler/otomasyonMotoru.js');
            OtomasyonMotoru.baslat(client);
        } catch (err) {
            console.error('[HATA - events/ready.js:otomasyonMotoru]', err);
        }

        // Core Modül Pipeline Başlatma
        const core = require('../sistemler/core/CoreManager.js');
        void core.pipeline.dispatch('ready', client);

        // Slash komutlarını tamamen temizle (Sadece '.' prefixi ile çalışır)
        try {
            await client.application.commands.set([]);
            for (const guild of client.guilds.cache.values()) {
                await guild.commands.set([]).catch(() => {});
            }
        } catch (err) {
            console.warn('[Ready] Slash komutları sıfırlama uyarısı:', err.message);
        }

        // Karantina İzin Senkronizasyonu (Karantina rolünün tüm kanallardaki izolasyonunu doğrula)
        try {
            const { karantinaIzinleriniSenkronizeEt } = require('../sistemler/karantinaMotoru.js');
            for (const guild of client.guilds.cache.values()) {
                void karantinaIzinleriniSenkronizeEt(guild).then(res => {
                    if (res?.basarili) {
                        console.log(`[Karantina] ${guild.name} sunucusunda ${res.basariliKanalSayisi} kanal başarıyla senkronize edildi.`);
                    }
                }).catch(() => {});
            }
        } catch (err) {
            console.warn('[Ready] Karantina senkronizasyon uyarısı:', err.message);
        }

        // Web Dashboard'a Botun Hazır ve Bağlı Olduğunu Canlı Yayınla
        try {
            const { broadcastEvent } = require('../dashboard/server.js');
            broadcastEvent('bot_ready', {
                name: client.user.username,
                tag: client.user.tag,
                id: client.user.id,
                avatar: client.user.displayAvatarURL(),
                guildsCount: client.guilds.cache.size,
                totalMembers: [...client.guilds.cache.values()].reduce((sum, g) => sum + (g.memberCount || 0), 0)
            });
        } catch {}

        console.log(`[Sistem] '.' Prefix komut sistemi aktif. Slash komutları tamamen devre dışı bırakıldı.`);
    },
};
