'use strict';
const { EMOJILER } = require('../sistemler/emojiler.js');

const core = require('../sistemler/core/CoreManager.js');
const { xpMiktariniHesapla } = require('../sistemler/seviyeIlerlemesi');
const { mesajKomutunuIsle } = require('../sistemler/prefixKomutMotoru.js');
const OtomasyonMotoru = require('../sistemler/otomasyonMotoru.js');
const afkMotoru = require('../sistemler/afkMotoru.js');
const SabitMotoru = require('../sistemler/sabitlenenMesajMotoru.js');
const karaListeMotoru = require('../sistemler/guvenlik/KaraListeMotoru.js');

module.exports = {
    name: 'messageCreate',
    xpMiktariniHesapla,
    async execute(message, client) {
        if (message.author.bot || !message.guild) return;

        // CANLI TÜM KANALLAR CHAT, ÇIKARTMA & EMOJİ LOG MOTORU (Kanal: 1575710990178459739)
        try {
            const kapsamliLog = require('../sistemler/kapsamliChatLogMotoru.js');
            kapsamliLog.mesajGonderildiLog(message, client);
        } catch {}

        // KARANTİNA İZOLASYONU: Karantina rolüne sahip olanlar SADECE karantina kanalında yazabilir
        const KARANTINA_ROL_ID = '1563924211872043159';
        const KARANTINA_KANAL_ID = '1567274974409007235';
        if (message.member?.roles?.cache?.has(KARANTINA_ROL_ID)) {
            if (message.channel.id !== KARANTINA_KANAL_ID) {
                await message.delete().catch(() => {});
                return;
            }
        }

        // GLOBAL BOT KARA LİSTE KONTROLÜ (Çift Doğrulamalı Canlı Kontrol)
        if (karaListeMotoru.karaListedeMi(message.author.id)) {
            const halaYasakli = await karaListeMotoru.dogrula(message.author.id);
            if (halaYasakli) {
                const content = message.content || '';
                const startsWithPrefix = content.charCodeAt(0) === 46 || content.trimStart().startsWith('.');
                if (startsWithPrefix) {
                    const yasakYaniti = karaListeMotoru.yasakYanitiOlustur();
                    await message.reply({ content: yasakYaniti.content, embeds: yasakYaniti.embeds }).catch(() => {});
                }
                return;
            }
        }

        // DEMİR KUBBE: YETKİSİZ TOPLU ETİKET / TOKEN SPAM BLOKAJI
        const isStaff = message.member?.permissions?.has(8n) || message.member?.permissions?.has(8192n); // Admin (8) veya ManageMessages (8192)
        if (!isStaff) {
            const hasEveryone = message.mentions.everyone;
            const mentionCount = message.mentions.users?.size || 0;
            if (hasEveryone || mentionCount >= 4) {
                await message.delete().catch(() => {});
                await message.member?.timeout(24 * 60 * 60 * 1000, 'Yukiora Demir Kubbe: Yetkisiz Toplu Etiket / Token Saldırısı').catch(() => {});
                try {
                    const hedefKanal = await message.guild.channels.fetch('1567274974409007235').catch(() => null);
                    if (hedefKanal && hedefKanal.isTextBased()) {
                        await hedefKanal.send({
                            content: `${EMOJILER.siren || '🚨'} <@&1538109913757384734> **DİKKAT:** <@${message.author.id}> (\`${message.author.tag}\`) kanalda yetkisiz toplu etiket/spam denedi! Mesaj silindi ve kullanıcı 24 saat susturuldu.`
                        }).catch(() => null);
                    }
                } catch {}
                return;
            }
        }

        const content = message.content;
        const firstChar = content.charCodeAt(0);
        const startsWithPrefix = firstChar === 46 || firstChar === 33; // '.' (46) ve '!' (33) (Hızlı O(1) karakter denetimi)

        // 1. '.' PREFIX KOMUT YÖNETİCİSİ (Ultra-Hızlı Express Yolu)
        if (startsWithPrefix || content.trimStart().startsWith('.') || content.trimStart().startsWith('!')) {
            // AFK kontrolünü komut yanıtını geciktirmeden arka planda tamamla
            void afkMotoru.mesajKontrol(message).catch(() => {});

            const islendi = await mesajKomutunuIsle(message, client);
            if (islendi) return;
        }

        // 2. AFK Sistemi (Etiket Bildirimi & Normal Mesajdan AFK Dönüşü)
        try {
            await afkMotoru.mesajKontrol(message);
        } catch {}

        // 3. Özel Otomatik Yanıtlar (Auto-Responder)
        const otoYanitVerildi = await OtomasyonMotoru.mesajKontrolEt(message);
        if (otoYanitVerildi) return;

        // 4. Sabitlenen Mesaj Güncellemesi (Sticky Messages)
        try {
            void SabitMotoru.mesajGonderildigindeGuncelle(message);
        } catch {}

        const userId = message.author.id;
        const guildId = message.guild.id;
        const hafizaAnahtari = `${guildId}:${userId}`;
        const suAn = Date.now();

        // 5. Kullanıcı Hafıza ve İstatistik Güncellemesi (Kilitlenmesiz)
        const kullaniciHafizasi = client.mesajHafizasi?.get(hafizaAnahtari) || {
            sonXpZamani: 0,
            sonGorulme: suAn
        };
        kullaniciHafizasi.sonGorulme = suAn;
        client.mesajHafizasi?.set(hafizaAnahtari, kullaniciHafizasi);
        void core.db.mesajSayisiArtir(guildId, userId).catch(() => null);

        // Yetkili Haftalık Kota Takibi
        try {
            const yetkiliKota = require('../sistemler/yetkiliKotaMotoru.js');
            if (yetkiliKota.yetkiliMi(message.member)) {
                void yetkiliKota.yetkiliMesajEkle(guildId, userId);
            }
        } catch {}

        // 6. Kurumsal Core Event Boru Hattı (AutoMod, DeepShield ve XP motoru)
        await core.pipeline.dispatch('messageCreate', message);
    }
};
