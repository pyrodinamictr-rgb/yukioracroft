'use strict';

const { ChannelType, PermissionFlagsBits } = require('discord.js');
const db = require('./veritabani.js');

// Discord API kanal yeniden adlandırma hız limiti koruması (Kanal başına 10 dakikada 2 hak)
const sonGuncellemeler = new Map();
const GUNCELLEME_ARALIGI_MS = 60 * 1000; // En az 60 saniye arayla kanal ismi güncelle

/**
 * Canlı sunucu sayaç ve istatistik kanalları motoru
 */
class SayacMotoru {
    /**
     * Sunucu sayaç odalarını oluşturur ve yapılandırır
     */
    static async sayacKur(guild, hedef = 1000) {
        if (!guild || !guild.channels) throw new Error('Geçersiz sunucu nesnesi!');

        const ayarlar = await db.veriyiGetir(guild.id);
        const mevcutSayac = ayarlar.sayac || {};

        // Varsa eski kanalları temizle
        if (mevcutSayac.kategoriId) {
            const eskiKat = guild.channels.cache.get(mevcutSayac.kategoriId);
            if (eskiKat) await eskiKat.delete().catch(() => {});
        }
        if (mevcutSayac.toplamKanalId) {
            const eskiKn = guild.channels.cache.get(mevcutSayac.toplamKanalId);
            if (eskiKn) await eskiKn.delete().catch(() => {});
        }
        if (mevcutSayac.sesKanalId) {
            const eskiKn = guild.channels.cache.get(mevcutSayac.sesKanalId);
            if (eskiKn) await eskiKn.delete().catch(() => {});
        }
        if (mevcutSayac.hedefKanalId) {
            const eskiKn = guild.channels.cache.get(mevcutSayac.hedefKanalId);
            if (eskiKn) await eskiKn.delete().catch(() => {});
        }

        // 1. İstatistik Kategorisi Oluştur
        const kategori = await guild.channels.create({
            name: 'SUNUCU ISTATISTIKLERI',
            type: ChannelType.GuildCategory,
            position: 0,
            permissionOverwrites: [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.Connect],
                    allow: [PermissionFlagsBits.ViewChannel]
                }
            ],
            reason: 'Yukiora Canlı Sayaç Kurulumu'
        });

        // 2. İstatistikleri Hesapla
        const toplamUye = guild.memberCount || 0;
        let sestekiUye = 0;
        guild.channels.cache.forEach(c => {
            if (c.isVoiceBased && c.isVoiceBased()) {
                sestekiUye += c.members?.size || 0;
            }
        });

        const hedefSayi = Math.max(Number(hedef) || 1000, toplamUye);
        const kalanHedef = Math.max(0, hedefSayi - toplamUye);

        // 3. Kilitli Ses Kanallarını Oluştur
        const toplamKanal = await guild.channels.create({
            name: `Toplam Uye: ${toplamUye.toLocaleString('tr-TR')}`,
            type: ChannelType.GuildVoice,
            parent: kategori.id,
            permissionOverwrites: [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.Connect],
                    allow: [PermissionFlagsBits.ViewChannel]
                }
            ],
            reason: 'Yukiora Canlı Sayaç Kurulumu'
        });

        const sesKanal = await guild.channels.create({
            name: `Sesteki Uyeler: ${sestekiUye.toLocaleString('tr-TR')}`,
            type: ChannelType.GuildVoice,
            parent: kategori.id,
            permissionOverwrites: [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.Connect],
                    allow: [PermissionFlagsBits.ViewChannel]
                }
            ],
            reason: 'Yukiora Canlı Sayaç Kurulumu'
        });

        const hedefKanal = await guild.channels.create({
            name: `Kalan Hedef: ${kalanHedef.toLocaleString('tr-TR')}`,
            type: ChannelType.GuildVoice,
            parent: kategori.id,
            permissionOverwrites: [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.Connect],
                    allow: [PermissionFlagsBits.ViewChannel]
                }
            ],
            reason: 'Yukiora Canlı Sayaç Kurulumu'
        });

        // 4. Veritabanına kaydet
        const yeniAyar = {
            aktif: true,
            kategoriId: kategori.id,
            toplamKanalId: toplamKanal.id,
            sesKanalId: sesKanal.id,
            hedefKanalId: hedefKanal.id,
            hedef: hedefSayi,
            kurulumTarihi: new Date().toISOString()
        };

        await db.veriyiKaydet(guild.id, 'sayac', yeniAyar);
        sonGuncellemeler.set(guild.id, Date.now());

        return {
            kategoriId: kategori.id,
            toplamKanalId: toplamKanal.id,
            sesKanalId: sesKanal.id,
            hedefKanalId: hedefKanal.id,
            toplamUye,
            sestekiUye,
            hedef: hedefSayi
        };
    }

    /**
     * Sayaç sistemini kapatır ve sayaç kanallarını kaldırır
     */
    static async sayacSifirla(guild) {
        if (!guild || !guild.channels) return false;

        const ayarlar = await db.veriyiGetir(guild.id);
        const sayac = ayarlar.sayac;
        if (!sayac || !sayac.aktif) return false;

        if (sayac.toplamKanalId) {
            const kn = guild.channels.cache.get(sayac.toplamKanalId);
            if (kn) await kn.delete().catch(() => {});
        }
        if (sayac.sesKanalId) {
            const kn = guild.channels.cache.get(sayac.sesKanalId);
            if (kn) await kn.delete().catch(() => {});
        }
        if (sayac.hedefKanalId) {
            const kn = guild.channels.cache.get(sayac.hedefKanalId);
            if (kn) await kn.delete().catch(() => {});
        }
        if (sayac.kategoriId) {
            const kat = guild.channels.cache.get(sayac.kategoriId);
            if (kat) await kat.delete().catch(() => {});
        }

        await db.veriyiKaydet(guild.id, 'sayac', { aktif: false });
        sonGuncellemeler.delete(guild.id);
        return true;
    }

    /**
     * Sayaç kanallarının isimlerini hız limitlerine dikkat ederek günceller
     */
    static async sayacGuncelle(guild, zorla = false) {
        if (!guild || !guild.channels) return;

        const simdi = Date.now();
        const sonGuncelleme = sonGuncellemeler.get(guild.id) || 0;
        if (!zorla && (simdi - sonGuncelleme < GUNCELLEME_ARALIGI_MS)) {
            return;
        }

        const ayarlar = await db.veriyiGetir(guild.id);
        const sayac = ayarlar.sayac;
        if (!sayac || !sayac.aktif) return;

        const toplamUye = guild.memberCount || 0;
        let sestekiUye = 0;
        guild.channels.cache.forEach(c => {
            if (c.isVoiceBased && c.isVoiceBased()) {
                sestekiUye += c.members?.size || 0;
            }
        });

        const hedefSayi = Number(sayac.hedef) || 1000;
        const kalanHedef = Math.max(0, hedefSayi - toplamUye);

        // Toplam üye kanalı
        if (sayac.toplamKanalId) {
            const kn = guild.channels.cache.get(sayac.toplamKanalId);
            const yeniIsim = `Toplam Uye: ${toplamUye.toLocaleString('tr-TR')}`;
            if (kn && kn.name !== yeniIsim) {
                await kn.setName(yeniIsim).catch(() => {});
            }
        }

        // Sesteki üyeler kanalı
        if (sayac.sesKanalId) {
            const kn = guild.channels.cache.get(sayac.sesKanalId);
            const yeniIsim = `Sesteki Uyeler: ${sestekiUye.toLocaleString('tr-TR')}`;
            if (kn && kn.name !== yeniIsim) {
                await kn.setName(yeniIsim).catch(() => {});
            }
        }

        // Hedef kanalı
        if (sayac.hedefKanalId) {
            const kn = guild.channels.cache.get(sayac.hedefKanalId);
            const yeniIsim = `Kalan Hedef: ${kalanHedef.toLocaleString('tr-TR')}`;
            if (kn && kn.name !== yeniIsim) {
                await kn.setName(yeniIsim).catch(() => {});
            }
        }

        sonGuncellemeler.set(guild.id, simdi);
    }
}

module.exports = SayacMotoru;
