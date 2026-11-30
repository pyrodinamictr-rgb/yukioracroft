'use strict';

const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

// Sunucu bazlı bellek içi hızlı önbellek (Sohbet akışını yavaşlatmamak için)
const otoCevapOnbellegi = new Map();
let hatirlaticiZamanlayici = null;

/**
 * Otomatik Yanıtlar ve Zamanlanmış Hatırlatıcılar Motoru
 */
class OtomasyonMotoru {
    /**
     * Motoru başlatır ve hatırlatıcı arka plan denetleyicisini kurar
     */
    static baslat(client) {
        if (hatirlaticiZamanlayici) clearInterval(hatirlaticiZamanlayici);

        // Her 15 saniyede bir vadesi dolan hatırlatıcıları tara
        hatirlaticiZamanlayici = setInterval(() => {
            this.hatirlaticilariKontrolEt(client).catch(() => {});
        }, 15000);
    }

    /**
     * Sunucunun otomatik yanıt önbelleğini doldurur
     */
    static async onbellekYukle(guildId) {
        try {
            const [satirlar] = await db.pool.query(
                'SELECT tetikleyici, yanit, tam_eslesme FROM otomatik_yanitlar WHERE guild_id = ?',
                [guildId]
            );
            otoCevapOnbellegi.set(String(guildId), satirlar || []);
            return satirlar || [];
        } catch {
            return [];
        }
    }

    /**
     * Yeni bir otomatik yanıt ekler
     */
    static async otoCevapEkle(guildId, tetikleyici, yanit, ekleyenId, tamEslesme = false) {
        const temizTetikleyici = tetikleyici.trim().toLowerCase();
        const temizYanit = yanit.trim();

        await db.pool.execute(
            `INSERT INTO otomatik_yanitlar (guild_id, tetikleyici, yanit, ekleyen_id, tam_eslesme, eklenme_tarihi)
             VALUES (?, ?, ?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE yanit = VALUES(yanit), tam_eslesme = VALUES(tam_eslesme), ekleyen_id = VALUES(ekleyen_id)`,
            [guildId, temizTetikleyici, temizYanit, ekleyenId, tamEslesme ? 1 : 0]
        );

        await this.onbellekYukle(guildId);
        return true;
    }

    /**
     * Otomatik yanıtı siler
     */
    static async otoCevapSil(guildId, tetikleyici) {
        const temizTetikleyici = tetikleyici.trim().toLowerCase();
        const [sonuc] = await db.pool.execute(
            'DELETE FROM otomatik_yanitlar WHERE guild_id = ? AND tetikleyici = ?',
            [guildId, temizTetikleyici]
        );

        await this.onbellekYukle(guildId);
        return (sonuc.affectedRows || 0) > 0;
    }

    /**
     * Sunucudaki tüm otomatik yanıtları listeler
     */
    static async otoCevapListele(guildId) {
        const [satirlar] = await db.pool.query(
            'SELECT id, tetikleyici, yanit, ekleyen_id, tam_eslesme, eklenme_tarihi FROM otomatik_yanitlar WHERE guild_id = ? ORDER BY id ASC',
            [guildId]
        );
        return satirlar || [];
    }

    /**
     * Gelen mesajı otomatik yanıt motorunda denetler
     */
    static async mesajKontrolEt(message) {
        if (!message || !message.guild || message.author?.bot) return false;

        const guildId = String(message.guild.id);
        let kurallar = otoCevapOnbellegi.get(guildId);

        if (!kurallar) {
            kurallar = await this.onbellekYukle(guildId);
        }

        if (!kurallar || kurallar.length === 0) return false;

        const icerik = (message.content || '').toLowerCase().trim();
        if (!icerik) return false;

        for (const kural of kurallar) {
            const tetikleyici = kural.tetikleyici.toLowerCase();
            const eslesti = kural.tam_eslesme
                ? icerik === tetikleyici
                : icerik.includes(tetikleyici);

            if (eslesti) {
                await message.reply({
                    content: kural.yanit,
                    allowedMentions: { repliedUser: false }
                }).catch(() => {});
                return true;
            }
        }

        return false;
    }

    /**
     * Yeni bir zamanlanmış hatırlatıcı kaydeder
     */
    static async hatirlaticiEkle(guildId, userId, kanalId, mesaj, hedefZamanMs) {
        const [sonuc] = await db.pool.execute(
            `INSERT INTO hatirlaticilar (guild_id, user_id, kanal_id, mesaj, hedef_zaman, tamamlandi, olusturma_tarihi)
             VALUES (?, ?, ?, ?, ?, FALSE, NOW())`,
            [guildId, userId, kanalId, mesaj.slice(0, 1000), hedefZamanMs]
        );

        return sonuc.insertId;
    }

    /**
     * Süresi dolan hatırlatıcıları bildirir
     */
    static async hatirlaticilariKontrolEt(client) {
        if (!client || !client.isReady || !client.isReady()) return;

        const simdi = Date.now();
        const [gorevler] = await db.pool.query(
            'SELECT id, guild_id, user_id, kanal_id, mesaj FROM hatirlaticilar WHERE tamamlandi = FALSE AND hedef_zaman <= ? LIMIT 50',
            [simdi]
        );

        if (!gorevler || gorevler.length === 0) return;

        const ids = gorevler.map(g => g.id);
        await db.pool.query(
            `UPDATE hatirlaticilar SET tamamlandi = TRUE WHERE id IN (${ids.map(() => '?').join(',')})`,
            ids
        );

        for (const gorev of gorevler) {
            try {
                const guild = client.guilds.cache.get(gorev.guild_id);
                if (!guild) continue;

                const kanal = guild.channels.cache.get(gorev.kanal_id);
                if (!kanal || !kanal.isTextBased()) continue;

                await kanal.send({
                    content: `${EMOJILER.kum_saati} <@${gorev.user_id}>, **Hatırlatıcı:** ${gorev.mesaj}`,
                    allowedMentions: { users: [gorev.user_id] }
                });
            } catch {
                // kanal silinmiş vb. olursa devam et
            }
        }
    }
}

module.exports = OtomasyonMotoru;
