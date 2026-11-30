'use strict';

const { EmbedBuilder } = require('discord.js');
const db = require('./veritabani.js');

// Bellek önbelleği: kanal_id -> { icerik, son_mesaj_id, kilitli }
const sabitOnbellek = new Map();

async function onbellekYukle() {
    try {
        const [rows] = await db.pool.execute('SELECT * FROM sabitlenen_mesajlar WHERE aktif = 1');
        for (const row of rows) {
            sabitOnbellek.set(row.kanal_id, {
                guildId: row.guild_id,
                icerik: row.icerik,
                sonMesajId: row.son_mesaj_id,
                kilitli: false
            });
        }
    } catch (err) {
        console.warn('[SabitMesaj] Önbellek yüklenemedi:', err.message);
    }
}

// Başlangıçta belleğe al
void onbellekYukle();

async function sabitMesajAyarla(guildId, kanalId, icerik) {
    await db.pool.execute(`
        INSERT INTO sabitlenen_mesajlar (guild_id, kanal_id, icerik, aktif)
        VALUES (?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE icerik = VALUES(icerik), aktif = 1
    `, [guildId, kanalId, icerik]);

    sabitOnbellek.set(kanalId, {
        guildId,
        icerik,
        sonMesajId: null,
        kilitli: false
    });
    return true;
}

async function sabitMesajKaldir(guildId, kanalId) {
    const kayit = sabitOnbellek.get(kanalId);
    if (kayit && kayit.sonMesajId) {
        // Son mesajı silmeyi dene
        sabitOnbellek.delete(kanalId);
    }
    await db.pool.execute('DELETE FROM sabitlenen_mesajlar WHERE guild_id = ? AND kanal_id = ?', [guildId, kanalId]);
    sabitOnbellek.delete(kanalId);
    return true;
}

async function sabitMesajlariGetir(guildId) {
    const [rows] = await db.pool.execute(
        'SELECT * FROM sabitlenen_mesajlar WHERE guild_id = ? ORDER BY olusturma_tarihi DESC',
        [guildId]
    );
    return rows;
}

async function mesajGonderildigindeGuncelle(message) {
    if (!message.guild || message.author.bot) return;
    const kanalId = message.channel.id;
    const kayit = sabitOnbellek.get(kanalId);
    if (!kayit || !kayit.icerik || kayit.kilitli) return;

    kayit.kilitli = true;

    try {
        // Eski sabit mesajı sil
        if (kayit.sonMesajId) {
            try {
                const eskiMesaj = await message.channel.messages.fetch(kayit.sonMesajId).catch(() => null);
                if (eskiMesaj) await eskiMesaj.delete().catch(() => null);
            } catch {}
        }

        // Yeni sabit mesajı en alta gönder
        const { EMOJILER } = require('./emojiler.js');
        const embed = new EmbedBuilder()
            .setColor('#38bdf8')
            .setTitle(`${EMOJILER.pin} Sabit Bilgilendirme`)
            .setDescription(kayit.icerik)
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const yeniMesaj = await message.channel.send({ embeds: [embed] }).catch(() => null);
        if (yeniMesaj) {
            kayit.sonMesajId = yeniMesaj.id;
            await db.pool.execute(
                'UPDATE sabitlenen_mesajlar SET son_mesaj_id = ? WHERE kanal_id = ?',
                [yeniMesaj.id, kanalId]
            ).catch(() => null);
        }
    } catch (err) {
        console.warn('[SabitMesaj] Güncelleme hatası:', err.message);
    } finally {
        kayit.kilitli = false;
    }
}

module.exports = {
    sabitMesajAyarla,
    sabitMesajKaldir,
    sabitMesajlariGetir,
    mesajGonderildigindeGuncelle,
    sabitOnbellek
};
