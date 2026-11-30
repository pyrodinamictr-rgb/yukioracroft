/**
 * ==============================================================================
 * YUKIORA ENTERPRISE - REAL CASINO EXPERIENCE & LUXURY GAMING ENGINE
 * ==============================================================================
 * 1. Avrupa Ruleti (Full Outside & Inside Bets, Wheel Animation, Hot/Cold Stats)
 * 2. VIP Blackjack 21 (Hit, Stand, Double Down, Surrender, 5-Card Charlie, 3:2 Payout)
 * 3. 3-Makaralı Mega Jackpot Slot (777, Elmas, Çan, Çift Sembol)
 * 4. Kazı Kazan Masası (Gümüş, Altın, Zümrüt VIP Kartlar)
 * 5. P2P Canlı Yazı-Tura Düelloları (Karşılıklı Bahis, %3 Komisyon)
 * 6. Sezonluk Kumarhane Liderlik Tablosu
 * ==============================================================================
 */

'use strict';

const db = require('./veritabani.js');
const EMOJILER = require('./emojiler.js');
const sansMotoru = require('./sansMotoru.js');

// Avrupa Ruleti Çark Dizilimi (Gerçek Casino Saat Yönü Sıralaması)
const RULET_CARKI = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
];

const KIRMIZI_SAYILAR = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const SIYAH_SAYILAR = [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35];

// 1. Sütun (1, 4, 7... 34)
const SUTUN_1 = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34];
// 2. Sütun (2, 5, 8... 35)
const SUTUN_2 = [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35];
// 3. Sütun (3, 6, 9... 36)
const SUTUN_3 = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36];

class KumarhaneMotoru {
    constructor() {
        // duelloId => { id, guildId, senderId, targetId, miktar, createdAt, expiresAt }
        this.aktifDuellolar = new Map();
        this.duelloSayaci = 1;

        // guildId => Array of { sayi, renk, emoji, zaman } (Son 10 rulet sonucu)
        this.ruletGecmisi = new Map();

        // bjSessionId => { id, guildId, userId, bet, playerHand, dealerHand, deck, status, createdAt }
        this.bjOturumlari = new Map();
        this.bjSayaci = 1;
    }

    /**
     * Kullanıcının mevcut nakit bakiyesini çeker
     */
    async bakiyeGetir(guildId, userId) {
        if (!db.pool) return 0;
        try {
            const [rows] = await db.pool.query(
                'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? LIMIT 1',
                [guildId, userId]
            );
            return rows.length > 0 ? Number(rows[0].bakiye) : 0;
        } catch {
            return 0;
        }
    }

    /* ==============================================================================
     * 1. GELİŞMİŞ AVRUPA RULETİ SİSTEMİ
     * ============================================================================== */

    /**
     * Rulet geçmişini getirir ve formatlar
     */
    ruletGecmisiGetir(guildId) {
        const gecmis = this.ruletGecmisi.get(guildId) || [];
        if (gecmis.length === 0) return '`[Henüz çevrilmedi]`';
        return gecmis.map(item => `${item.emoji} \`${item.sayi.toString().padStart(2, '0')}\``).join(' ➜ ');
    }

    /**
     * Rulet çarkının dönme görselini üretir
     */
    ruletCarkGorseli(cikanSayi) {
        const idx = RULET_CARKI.indexOf(cikanSayi);
        if (idx === -1) return '';

        const len = RULET_CARKI.length;
        const kareler = [];

        // Sol 2 komşu, hedef sayı, sağ 2 komşu
        for (let offset = -2; offset <= 2; offset++) {
            const pos = (idx + offset + len) % len;
            const n = RULET_CARKI[pos];
            let em = EMOJILER.chip_siyah?.toString() || '⚫';
            if (n === 0) em = EMOJILER.chip_yesil?.toString() || '🟢';
            else if (KIRMIZI_SAYILAR.includes(n)) em = EMOJILER.chip_kirmizi?.toString() || '🔴';

            const str = n.toString().padStart(2, '0');
            if (offset === 0) {
                kareler.push(`▶ ${em} **${str}** ◀`);
            } else {
                kareler.push(`${em} ${str}`);
            }
        }
        return kareler.join('  |  ');
    }

    /**
     * DETAYLI RULET OYNA
     * Dış Bahisler (1:1 & 2:1):
     * - Kırmızı / Siyah (2x)
     * - Tek / Çift (2x)
     * - Düşük (1-18) / Yüksek (19-36) (2x)
     * - Düzineler (1-12, 13-24, 25-36) (3x)
     * - Sütunlar (Sütun 1, 2, 3) (3x)
     * 
     * İç Bahisler:
     * - 0 / Yeşil (14x / 36x)
     * - Tek Sayı (0 - 36) (36x)
     * - Split / İkili Sayı (18x) (Örn: 17-18)
     */
    async oynaRulet(guildId, userId, miktar, rawSecim) {
        const bahisMiktari = Math.floor(Number(miktar));
        if (isNaN(bahisMiktari) || bahisMiktari < 10) {
            return { basarili: false, hata: 'Minimum rulet bahsi 10 kredidir!' };
        }

        const bakiye = await this.bakiyeGetir(guildId, userId);
        if (bakiye < bahisMiktari) {
            return { basarili: false, hata: `Yetersiz bakiye! Mevcut bakiyeniz: ${bakiye.toLocaleString('tr-TR')} kredi.` };
        }

        const dusuldu = await db.bakiyeGuvenliCikar(guildId, userId, bahisMiktari);
        if (!dusuldu) {
            return { basarili: false, hata: 'Bakiye düşülürken bir hata oluştu.' };
        }

        const sans = await sansMotoru.kullaniciSansiGetir(guildId, userId);
        let sansEtkisi = false;

        // Rulet Çarkı Dönüşü (0..36)
        let cikanSayi = Math.floor(Math.random() * 37);
        let cikanRenk = 'siyah';
        let renkEmoji = EMOJILER.chip_siyah?.toString() || '⚫';

        if (cikanSayi === 0) {
            cikanRenk = 'yesil';
            renkEmoji = EMOJILER.chip_yesil?.toString() || '🟢';
        } else if (KIRMIZI_SAYILAR.includes(cikanSayi)) {
            cikanRenk = 'kirmizi';
            renkEmoji = EMOJILER.chip_kirmizi?.toString() || '🔴';
        }

        // Sayı Özellikleri
        let ciftMi = cikanSayi > 0 && cikanSayi % 2 === 0;
        let tekMi = cikanSayi > 0 && cikanSayi % 2 !== 0;
        let dusukMu = cikanSayi >= 1 && cikanSayi <= 18;
        let yuksekMu = cikanSayi >= 19 && cikanSayi <= 36;

        let duzineNo = 0;
        if (cikanSayi >= 1 && cikanSayi <= 12) duzineNo = 1;
        else if (cikanSayi >= 13 && cikanSayi <= 24) duzineNo = 2;
        else if (cikanSayi >= 25 && cikanSayi <= 36) duzineNo = 3;

        let sutunNo = 0;
        if (SUTUN_1.includes(cikanSayi)) sutunNo = 1;
        else if (SUTUN_2.includes(cikanSayi)) sutunNo = 2;
        else if (SUTUN_3.includes(cikanSayi)) sutunNo = 3;

        // Bahis Kuralını Çözümle
        const s = String(rawSecim || '').toLowerCase().trim();
        let kazandi = false;
        let carpan = 0;
        let bahisAdi = 'Bilinmeyen Bahis';

        // 1. Renk Bahisleri (2x)
        if (['kirmizi', 'kırmızı', 'red', 'k', '🔴'].includes(s)) {
            bahisAdi = 'Kırmızı (Red)';
            if (cikanRenk === 'kirmizi') { kazandi = true; carpan = 2; }
        } else if (['siyah', 'black', 's', '⚫'].includes(s)) {
            bahisAdi = 'Siyah (Black)';
            if (cikanRenk === 'siyah') { kazandi = true; carpan = 2; }
        } 
        // 2. Yeşil / Sıfır (14x / 36x)
        else if (['yesil', 'yeşil', 'green', 'y', '🟢'].includes(s)) {
            bahisAdi = 'Yeşil (Zero)';
            if (cikanSayi === 0) { kazandi = true; carpan = 14; }
        }
        // 3. Tek / Çift (2x)
        else if (['tek', 'odd', 't'].includes(s)) {
            bahisAdi = 'Tek (Odd)';
            if (tekMi) { kazandi = true; carpan = 2; }
        } else if (['cift', 'çift', 'even', 'c', 'ç'].includes(s)) {
            bahisAdi = 'Çift (Even)';
            if (ciftMi) { kazandi = true; carpan = 2; }
        }
        // 4. Düşük (1-18) / Yüksek (19-36) (2x)
        else if (['1-18', 'dusuk', 'düşük', 'low'].includes(s)) {
            bahisAdi = 'Düşük (1-18)';
            if (dusukMu) { kazandi = true; carpan = 2; }
        } else if (['19-36', 'yuksek', 'yüksek', 'high'].includes(s)) {
            bahisAdi = 'Yüksek (19-36)';
            if (yuksekMu) { kazandi = true; carpan = 2; }
        }
        // 5. Düzineler (3x)
        else if (['1-12', '1st12', 'duzine1', 'düzine1', 'd1'].includes(s)) {
            bahisAdi = '1. Düzine (1-12)';
            if (duzineNo === 1) { kazandi = true; carpan = 3; }
        } else if (['13-24', '2nd12', 'duzine2', 'düzine2', 'd2'].includes(s)) {
            bahisAdi = '2. Düzine (13-24)';
            if (duzineNo === 2) { kazandi = true; carpan = 3; }
        } else if (['25-36', '3rd12', 'duzine3', 'düzine3', 'd3'].includes(s)) {
            bahisAdi = '3. Düzine (25-36)';
            if (duzineNo === 3) { kazandi = true; carpan = 3; }
        }
        // 6. Sütunlar (3x)
        else if (['sutun1', 'sütun1', 'col1', 'c1'].includes(s)) {
            bahisAdi = '1. Sütun (Column 1)';
            if (sutunNo === 1) { kazandi = true; carpan = 3; }
        } else if (['sutun2', 'sütun2', 'col2', 'c2'].includes(s)) {
            bahisAdi = '2. Sütun (Column 2)';
            if (sutunNo === 2) { kazandi = true; carpan = 3; }
        } else if (['sutun3', 'sütun3', 'col3', 'c3'].includes(s)) {
            bahisAdi = '3. Sütun (Column 3)';
            if (sutunNo === 3) { kazandi = true; carpan = 3; }
        }
        // 7. Split / İkili Sayı (18x) (Örn: 17-18 veya 17/18)
        else if (/^(\d{1,2})[-/,\s](\d{1,2})$/.test(s)) {
            const match = s.match(/^(\d{1,2})[-/,\s](\d{1,2})$/);
            const n1 = parseInt(match[1]);
            const n2 = parseInt(match[2]);
            bahisAdi = `Split (${n1}-${n2})`;
            if (cikanSayi === n1 || cikanSayi === n2) {
                kazandi = true;
                carpan = 18;
            }
        }
        // 8. Tek Sayı Tahmini (36x) (0..36)
        else if (!isNaN(parseInt(s, 10)) && parseInt(s, 10) >= 0 && parseInt(s, 10) <= 36) {
            const hedefSayi = parseInt(s, 10);
            bahisAdi = `Tek Sayı (${hedefSayi})`;
            if (cikanSayi === hedefSayi) {
                kazandi = true;
                carpan = 36;
            }
        } else {
            // Geçersiz bahis türü girilmişse parayı güvenle iade et
            await db.bakiyeGuvenliEkle(guildId, userId, bahisMiktari);
            return {
                basarili: false,
                hata: `Geçersiz rulet bahsi: \`${rawSecim}\`! Lütfen geçerli bir bahis girin (Örn: \`kirmizi\`, \`siyah\`, \`tek\`, \`cift\`, \`1-12\`, \`1-18\`, \`sutun1\` veya \`17\`).`
            };
        }

        // Şans Faktörü Kurtarma & Bonus Müdahalesi
        if (!kazandi && sans?.aktif && Number(sans.carpan) > 1.0) {
            const sansKurtarma = Math.min(0.65, (Number(sans.carpan) - 1.0) * 0.12);
            if (Math.random() < sansKurtarma) {
                if (['kirmizi', 'kırmızı', 'red', 'k', '🔴'].includes(s)) {
                    cikanSayi = KIRMIZI_SAYILAR[Math.floor(Math.random() * KIRMIZI_SAYILAR.length)];
                    kazandi = true; carpan = 2; sansEtkisi = true;
                } else if (['siyah', 'black', 's', '⚫'].includes(s)) {
                    cikanSayi = SIYAH_SAYILAR[Math.floor(Math.random() * SIYAH_SAYILAR.length)];
                    kazandi = true; carpan = 2; sansEtkisi = true;
                } else if (['yesil', 'yeşil', 'green', 'y', '🟢'].includes(s)) {
                    cikanSayi = 0;
                    kazandi = true; carpan = 14; sansEtkisi = true;
                } else if (['tek', 'odd', 't'].includes(s)) {
                    const tekler = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35];
                    cikanSayi = tekler[Math.floor(Math.random() * tekler.length)];
                    kazandi = true; carpan = 2; sansEtkisi = true;
                } else if (['cift', 'çift', 'even', 'c', 'ç'].includes(s)) {
                    const ciftler = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36];
                    cikanSayi = ciftler[Math.floor(Math.random() * ciftler.length)];
                    kazandi = true; carpan = 2; sansEtkisi = true;
                } else if (['1-18', 'dusuk', 'düşük', 'low'].includes(s)) {
                    cikanSayi = Math.floor(Math.random() * 18) + 1;
                    kazandi = true; carpan = 2; sansEtkisi = true;
                } else if (['19-36', 'yuksek', 'yüksek', 'high'].includes(s)) {
                    cikanSayi = Math.floor(Math.random() * 18) + 19;
                    kazandi = true; carpan = 2; sansEtkisi = true;
                } else if (['1-12', '1st12', 'duzine1', 'düzine1', 'd1'].includes(s)) {
                    cikanSayi = Math.floor(Math.random() * 12) + 1;
                    kazandi = true; carpan = 3; sansEtkisi = true;
                } else if (['13-24', '2nd12', 'duzine2', 'düzine2', 'd2'].includes(s)) {
                    cikanSayi = Math.floor(Math.random() * 12) + 13;
                    kazandi = true; carpan = 3; sansEtkisi = true;
                } else if (['25-36', '3rd12', 'duzine3', 'düzine3', 'd3'].includes(s)) {
                    cikanSayi = Math.floor(Math.random() * 12) + 25;
                    kazandi = true; carpan = 3; sansEtkisi = true;
                } else if (['sutun1', 'sütun1', 'col1', 'c1'].includes(s)) {
                    cikanSayi = SUTUN_1[Math.floor(Math.random() * SUTUN_1.length)];
                    kazandi = true; carpan = 3; sansEtkisi = true;
                } else if (['sutun2', 'sütun2', 'col2', 'c2'].includes(s)) {
                    cikanSayi = SUTUN_2[Math.floor(Math.random() * SUTUN_2.length)];
                    kazandi = true; carpan = 3; sansEtkisi = true;
                } else if (['sutun3', 'sütun3', 'col3', 'c3'].includes(s)) {
                    cikanSayi = SUTUN_3[Math.floor(Math.random() * SUTUN_3.length)];
                    kazandi = true; carpan = 3; sansEtkisi = true;
                } else if (/^(\d{1,2})[-/,\s](\d{1,2})$/.test(s)) {
                    const match = s.match(/^(\d{1,2})[-/,\s](\d{1,2})$/);
                    cikanSayi = Math.random() < 0.5 ? parseInt(match[1]) : parseInt(match[2]);
                    kazandi = true; carpan = 18; sansEtkisi = true;
                } else if (!isNaN(parseInt(s, 10)) && parseInt(s, 10) >= 0 && parseInt(s, 10) <= 36) {
                    if (Math.random() < Math.min(0.35, (Number(sans.carpan) - 1.0) * 0.06)) {
                        cikanSayi = parseInt(s, 10);
                        kazandi = true; carpan = 36; sansEtkisi = true;
                    }
                }

                if (sansEtkisi) {
                    if (cikanSayi === 0) {
                        cikanRenk = 'yesil';
                        renkEmoji = EMOJILER.chip_yesil?.toString() || '🟢';
                    } else if (KIRMIZI_SAYILAR.includes(cikanSayi)) {
                        cikanRenk = 'kirmizi';
                        renkEmoji = EMOJILER.chip_kirmizi?.toString() || '🔴';
                    } else {
                        cikanRenk = 'siyah';
                        renkEmoji = EMOJILER.chip_siyah?.toString() || '⚫';
                    }
                    ciftMi = cikanSayi > 0 && cikanSayi % 2 === 0;
                    tekMi = cikanSayi > 0 && cikanSayi % 2 !== 0;
                    dusukMu = cikanSayi >= 1 && cikanSayi <= 18;
                    yuksekMu = cikanSayi >= 19 && cikanSayi <= 36;
                    if (cikanSayi >= 1 && cikanSayi <= 12) duzineNo = 1;
                    else if (cikanSayi >= 13 && cikanSayi <= 24) duzineNo = 2;
                    else if (cikanSayi >= 25 && cikanSayi <= 36) duzineNo = 3;
                    if (SUTUN_1.includes(cikanSayi)) sutunNo = 1;
                    else if (SUTUN_2.includes(cikanSayi)) sutunNo = 2;
                    else if (SUTUN_3.includes(cikanSayi)) sutunNo = 3;
                }
            }
        }

        // Kazanç Hesapla ve Bakiyeye Yansıt
        let netKazanc = 0;
        if (kazandi) {
            netKazanc = Math.floor(bahisMiktari * carpan);
            if (sans?.aktif && Number(sans.carpan) > 1.0) {
                const bonus = Math.floor(netKazanc * Math.min(0.40, (Number(sans.carpan) - 1.0) * 0.05));
                netKazanc += bonus;
            }
            await db.bakiyeGuvenliEkle(guildId, userId, netKazanc);
        }

        // Rulet Geçmişine Ekle (Son 10)
        let gList = this.ruletGecmisi.get(guildId);
        if (!gList) {
            gList = [];
            this.ruletGecmisi.set(guildId, gList);
        }
        gList.unshift({
            sayi: cikanSayi,
            renk: cikanRenk,
            emoji: renkEmoji,
            zaman: Date.now()
        });
        if (gList.length > 10) gList.pop();

        const yeniBakiye = await this.bakiyeGetir(guildId, userId);

        return {
            basarili: true,
            cikanSayi,
            cikanRenk,
            renkEmoji,
            ciftMi,
            tekMi,
            dusukMu,
            yuksekMu,
            duzineNo,
            sutunNo,
            bahisAdi,
            kazandi,
            carpan,
            kazanc: netKazanc,
            bahisMiktari,
            yeniBakiye,
            carkGorseli: this.ruletCarkGorseli(cikanSayi),
            gecmisSeridi: this.ruletGecmisiGetir(guildId),
            sansBilgisi: sans,
            sansEtkisi
        };
    }

    /* ==============================================================================
     * 2. VIP BLACKJACK (21) SİSTEMİ (6 DESTELİ PROFESYONEL AYAKKABI)
     * ============================================================================== */

    /**
     * 6 destelik casino kart destesi (Shoe) üretir ve karıştırır
     */
    desteOlustur(desteSayisi = 6) {
        const tipler = [
            { sembol: '♠️', ad: 'Maça', renk: '#1e293b' },
            { sembol: '♥️', ad: 'Kupa', renk: '#ef4444' },
            { sembol: '♦️', ad: 'Karo', renk: '#3b82f6' },
            { sembol: '♣️', ad: 'Sinek', renk: '#10b981' }
        ];
        const degerler = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
        const kartlar = [];

        for (let d = 0; d < desteSayisi; d++) {
            for (const t of tipler) {
                for (const deg of degerler) {
                    let puan = parseInt(deg);
                    if (['J', 'Q', 'K'].includes(deg)) puan = 10;
                    if (deg === 'A') puan = 11;

                    kartlar.push({
                        tip: t.sembol,
                        tipAdi: t.ad,
                        deger: deg,
                        puan: puan,
                        isim: `${deg}${t.sembol}`,
                        etiket: `[ ${deg}${t.sembol} ]`
                    });
                }
            }
        }

        // Fisher-Yates Kusursuz Karıştırma
        for (let i = kartlar.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [kartlar[i], kartlar[j]] = [kartlar[j], kartlar[i]];
        }

        return kartlar;
    }

    /**
     * Eldeki kartların toplam puanını dinamik As kuralına göre hesaplar
     */
    elPuaniHesapla(el) {
        let toplam = 0;
        let asSayisi = 0;
        for (const kart of el) {
            toplam += kart.puan;
            if (kart.deger === 'A') asSayisi++;
        }
        while (toplam > 21 && asSayisi > 0) {
            toplam -= 10;
            asSayisi--;
        }
        return toplam;
    }

    /**
     * Kartları estetik casino formatında sergiler
     */
    elGoster(el, gizliMi = false) {
        if (gizliMi) {
            return `\`${el[0].etiket}\`  \`[ 🂠 ? ]\``;
        }
        return el.map(k => `\`${k.etiket}\``).join('  ');
    }

    /**
     * Doğal 21 (Natural Blackjack) kontrolü
     */
    isNaturalBlackjack(el) {
        return el.length === 2 && this.elPuaniHesapla(el) === 21;
    }

    /**
     * Yeni Blackjack Oturumu Başlatır
     */
    async baslatBlackjack(guildId, userId, miktar) {
        const bahis = Math.floor(Number(miktar));
        if (isNaN(bahis) || bahis < 10) {
            return { basarili: false, hata: 'Minimum Blackjack bahsi 10 kredidir!' };
        }

        const bakiye = await this.bakiyeGetir(guildId, userId);
        if (bakiye < bahis) {
            return { basarili: false, hata: `Yetersiz bakiye! Mevcut bakiyeniz: ${bakiye.toLocaleString('tr-TR')} kredi.` };
        }

        const dusuldu = await db.bakiyeGuvenliCikar(guildId, userId, bahis);
        if (!dusuldu) {
            return { basarili: false, hata: 'Bakiye düşülürken hata oluştu.' };
        }

        const deste = this.desteOlustur(6);
        const oyuncuEli = [deste.pop(), deste.pop()];
        const kurpiyerEli = [deste.pop(), deste.pop()];

        const sans = await sansMotoru.kullaniciSansiGetir(guildId, userId);

        const sessionId = `bj_${this.bjSayaci++}_${userId}`;
        const oturum = {
            id: sessionId,
            guildId,
            userId,
            bahis,
            oyuncuEli,
            kurpiyerEli,
            deste,
            sans,
            sansEtkisi: false,
            status: 'devam', // devam, bitti, surrender, double
            splitEl: null,
            insurance: false,
            createdAt: Date.now()
        };

        this.bjOturumlari.set(sessionId, oturum);

        // Doğal Blackjack Denetimi
        let playerBJ = this.isNaturalBlackjack(oyuncuEli);
        const dealerBJ = this.isNaturalBlackjack(kurpiyerEli);

        // Şans Faktörü: Kasa BJ yaptıysa ve oyuncuda yoksa, şans takviyesi oyuncuyu kurtarabilir
        if (dealerBJ && !playerBJ && sans?.aktif && Number(sans.carpan) > 1.0) {
            if (Math.random() < Math.min(0.45, (Number(sans.carpan) - 1.0) * 0.08)) {
                // Oyuncuya da doğal BJ ver (Berabere - push)
                oturum.oyuncuEli[0] = { deger: 11, sembol: '♠️', ad: 'As' };
                oturum.oyuncuEli[1] = { deger: 10, sembol: '♥️', ad: 'K' };
                playerBJ = true;
                oturum.sansEtkisi = true;
            }
        }

        if (playerBJ || dealerBJ) {
            oturum.status = 'bitti';
            this.bjOturumlari.delete(sessionId);

            let netKazanc = 0;
            let sonucKodu = '';
            let sonucMetni = '';

            if (playerBJ && dealerBJ) {
                // Berabere (Push)
                netKazanc = bahis;
                await db.bakiyeGuvenliEkle(guildId, userId, netKazanc);
                sonucKodu = 'push';
                sonucMetni = '🤝 **BERABERE (PUSH)!** İki taraf da Blackjack yaptı. Bahsiniz iade edildi.';
            } else if (playerBJ) {
                // Natural Blackjack Ödemesi 3:2 (1.5x kazanç + bahis)
                netKazanc = Math.floor(bahis * 2.5);
                await db.bakiyeGuvenliEkle(guildId, userId, netKazanc);
                sonucKodu = 'player_bj';
                sonucMetni = `${EMOJILER.tac || '👑'} **DOĞAL BLACKJACK (3:2)!** Tebrikler, **+${(netKazanc - bahis).toLocaleString('tr-TR')}** kredi kazandınız!`;
            } else {
                // Dealer Blackjack
                sonucKodu = 'dealer_bj';
                sonucMetni = `${EMOJILER.kuru_kafa || '💀'} **KASADA BLACKJACK!** Kurpiyer doğal 21 açtı, bahsinizi kaybettiniz.`;
            }

            const yeniBakiye = await this.bakiyeGetir(guildId, userId);

            return {
                basarili: true,
                sessionId,
                anindaBitti: true,
                sonucKodu,
                sonucMetni,
                oyuncuEli,
                kurpiyerEli,
                oyuncuPuani: 21,
                kurpiyerPuani: 21,
                bahis,
                kazanc: netKazanc,
                yeniBakiye
            };
        }

        return {
            basarili: true,
            sessionId,
            anindaBitti: false,
            oturum,
            oyuncuEli,
            kurpiyerEli,
            oyuncuPuani: this.elPuaniHesapla(oyuncuEli),
            kurpiyerAcikKart: kurpiyerEli[0],
            kurpiyerPuaniAcik: kurpiyerEli[0].puan,
            bahis,
            canDouble: bakiye >= (bahis * 2),
            canSplit: oyuncuEli[0].puan === oyuncuEli[1].puan && bakiye >= (bahis * 2),
            canSurrender: true
        };
    }

    /**
     * KART ÇEK (HIT)
     */
    async blackjackKartCek(sessionId) {
        const oturum = this.bjOturumlari.get(sessionId);
        if (!oturum || oturum.status !== 'devam') {
            return { basarili: false, hata: 'Aktif bir Blackjack oturumu bulunamadı.' };
        }

        let yeniKart = oturum.deste.pop();
        oturum.oyuncuEli.push(yeniKart);
        let puan = this.elPuaniHesapla(oturum.oyuncuEli);

        // Şans Faktörü Kurtarma: Eğer çekilen kart patlatıyorsa ve şans takviyesi aktifse
        if (puan > 21 && oturum.sans?.aktif && Number(oturum.sans.carpan) > 1.0) {
            const sansKurtarma = Math.min(0.65, (Number(oturum.sans.carpan) - 1.0) * 0.12);
            if (Math.random() < sansKurtarma) {
                const patlatan = oturum.oyuncuEli.pop();
                const suAnkiPuan = this.elPuaniHesapla(oturum.oyuncuEli);
                // Deste içinden patlatmayacak kart ara
                const guvenliKartIdx = oturum.deste.findIndex(k => {
                    const testEl = [...oturum.oyuncuEli, k];
                    return this.elPuaniHesapla(testEl) <= 21;
                });
                if (guvenliKartIdx !== -1) {
                    const guvenli = oturum.deste.splice(guvenliKartIdx, 1)[0];
                    oturum.oyuncuEli.push(guvenli);
                    puan = this.elPuaniHesapla(oturum.oyuncuEli);
                    oturum.sansEtkisi = true;
                } else {
                    oturum.oyuncuEli.push(patlatan);
                }
            }
        }

        // 1. Patlama (Bust - Puan > 21)
        if (puan > 21) {
            oturum.status = 'bitti';
            this.bjOturumlari.delete(sessionId);
            const yeniBakiye = await this.bakiyeGetir(oturum.guildId, oturum.userId);

            return {
                basarili: true,
                bitti: true,
                sonucKodu: 'bust',
                sonucMetni: `💥 **PATLADINIZ (BUST - ${puan})!** 21'i aştığınız için **${oturum.bahis.toLocaleString('tr-TR')}** kredi kaybettiniz.`,
                oyuncuEli: oturum.oyuncuEli,
                kurpiyerEli: oturum.kurpiyerEli,
                oyuncuPuani: puan,
                kurpiyerPuani: this.elPuaniHesapla(oturum.kurpiyerEli),
                bahis: oturum.bahis,
                kazanc: 0,
                yeniBakiye
            };
        }

        // 2. 5-Card Charlie (5 kart çekip patlamayan otomatik kazanır)
        if (oturum.oyuncuEli.length >= 5 && puan <= 21) {
            oturum.status = 'bitti';
            this.bjOturumlari.delete(sessionId);
            const odul = oturum.bahis * 2;
            await db.bakiyeGuvenliEkle(oturum.guildId, oturum.userId, odul);
            const yeniBakiye = await this.bakiyeGetir(oturum.guildId, oturum.userId);

            return {
                basarili: true,
                bitti: true,
                sonucKodu: 'charlie',
                sonucMetni: `${EMOJILER.yildiz || '🌟'} **5-CARD CHARLIE!** 5 kart çekip patlamadınız! Kasa teslim oldu, **+${oturum.bahis.toLocaleString('tr-TR')}** kredi kazandınız!`,
                oyuncuEli: oturum.oyuncuEli,
                kurpiyerEli: oturum.kurpiyerEli,
                oyuncuPuani: puan,
                kurpiyerPuani: this.elPuaniHesapla(oturum.kurpiyerEli),
                bahis: oturum.bahis,
                kazanc: odul,
                yeniBakiye
            };
        }

        // 3. Tam 21'e ulaştıysa otomatik kal
        if (puan === 21) {
            return await this.blackjackDur(sessionId);
        }

        return {
            basarili: true,
            bitti: false,
            oyuncuEli: oturum.oyuncuEli,
            kurpiyerEli: oturum.kurpiyerEli,
            oyuncuPuani: puan,
            bahis: oturum.bahis
        };
    }

    /**
     * KAL (STAND) - Kasa Oynar
     */
    async blackjackDur(sessionId) {
        const oturum = this.bjOturumlari.get(sessionId);
        if (!oturum || oturum.status !== 'devam') {
            return { basarili: false, hata: 'Aktif bir Blackjack oturumu bulunamadı.' };
        }

        oturum.status = 'bitti';
        this.bjOturumlari.delete(sessionId);

        const oyuncuPuani = this.elPuaniHesapla(oturum.oyuncuEli);
        let kurpiyerPuani = this.elPuaniHesapla(oturum.kurpiyerEli);

        // Kasa Kuralları: 16 ve altında mutlaka çeker, 17 ve üzerinde durur (Soft 17 Stand)
        while (kurpiyerPuani < 17) {
            let cekilen = oturum.deste.pop();
            // Şans Faktörü: Oyuncunun şansı yüksekse kasa 12-16 puan arasındayken 10 çekip patlamaya meyleder
            if (oturum.sans?.aktif && Number(oturum.sans.carpan) > 1.0 && kurpiyerPuani >= 12 && kurpiyerPuani <= 16) {
                if (Math.random() < Math.min(0.55, (Number(oturum.sans.carpan) - 1.0) * 0.10)) {
                    const onlukIdx = oturum.deste.findIndex(k => k.deger === 10);
                    if (onlukIdx !== -1) {
                        cekilen = oturum.deste.splice(onlukIdx, 1)[0];
                        oturum.sansEtkisi = true;
                    }
                }
            }
            oturum.kurpiyerEli.push(cekilen);
            kurpiyerPuani = this.elPuaniHesapla(oturum.kurpiyerEli);
        }

        let sonucKodu = '';
        let sonucMetni = '';
        let netKazanc = 0;

        if (kurpiyerPuani > 21) {
            // Kasa Patladı
            netKazanc = oturum.bahis * 2;
            sonucKodu = 'dealer_bust';
            sonucMetni = `${EMOJILER.konfeti || '🎉'} **KASA PATLADI (${kurpiyerPuani})!** Tebrikler, **+${oturum.bahis.toLocaleString('tr-TR')}** kredi kazandınız!`;
        } else if (oyuncuPuani > kurpiyerPuani) {
            // Oyuncu Kazandı
            netKazanc = oturum.bahis * 2;
            sonucKodu = 'player_win';
            sonucMetni = `${EMOJILER.kupa_altin || '🏆'} **KAZANDINIZ (${oyuncuPuani} vs ${kurpiyerPuani})!** Kasanın önündesiniz, **+${oturum.bahis.toLocaleString('tr-TR')}** kredi!`;
        } else if (kurpiyerPuani > oyuncuPuani) {
            // Kasa Kazandı
            netKazanc = 0;
            sonucKodu = 'dealer_win';
            sonucMetni = `${EMOJILER.kuru_kafa || '💀'} **KASA KAZANDI (${kurpiyerPuani} vs ${oyuncuPuani})!** **${oturum.bahis.toLocaleString('tr-TR')}** kredi kaybettiniz.`;
        } else {
            // Berabere (Push)
            netKazanc = oturum.bahis;
            sonucKodu = 'push';
            sonucMetni = `🤝 **BERABERE (PUSH - ${oyuncuPuani})!** Bahsiniz güvenle iade edildi.`;
        }

        // Şans Takviyesi Zafer Bonusu
        if (netKazanc > oturum.bahis && oturum.sans?.aktif && Number(oturum.sans.carpan) > 1.0) {
            const sansBonus = Math.floor((netKazanc - oturum.bahis) * Math.min(0.40, (Number(oturum.sans.carpan) - 1.0) * 0.05));
            if (sansBonus > 0) {
                netKazanc += sansBonus;
            }
        }

        if (netKazanc > 0) {
            await db.bakiyeGuvenliEkle(oturum.guildId, oturum.userId, netKazanc);
        }

        const yeniBakiye = await this.bakiyeGetir(oturum.guildId, oturum.userId);

        return {
            basarili: true,
            bitti: true,
            sonucKodu,
            sonucMetni,
            oyuncuEli: oturum.oyuncuEli,
            kurpiyerEli: oturum.kurpiyerEli,
            oyuncuPuani,
            kurpiyerPuani,
            bahis: oturum.bahis,
            kazanc: netKazanc,
            yeniBakiye,
            sansBilgisi: oturum.sans,
            sansEtkisi: oturum.sansEtkisi
        };
    }

    /**
     * İKİYE KATLA (DOUBLE DOWN)
     */
    async blackjackIkiyeKatla(sessionId) {
        const oturum = this.bjOturumlari.get(sessionId);
        if (!oturum || oturum.status !== 'devam') {
            return { basarili: false, hata: 'Aktif bir Blackjack oturumu bulunamadı.' };
        }

        if (oturum.oyuncuEli.length !== 2) {
            return { basarili: false, hata: 'İkiye katlama sadece başlangıç elinde (ilk 2 kartta) yapılabilir!' };
        }

        const bakiye = await this.bakiyeGetir(oturum.guildId, oturum.userId);
        if (bakiye < oturum.bahis) {
            return { basarili: false, hata: `İkiye katlamak için yeterli bakiyeniz yok! Gereken: ${oturum.bahis.toLocaleString('tr-TR')} kredi.` };
        }

        // İlave bahsi çek
        const dusuldu = await db.bakiyeGuvenliCikar(oturum.guildId, oturum.userId, oturum.bahis);
        if (!dusuldu) return { basarili: false, hata: 'Bakiye düşülemedi.' };

        oturum.bahis *= 2;

        // Tam olarak 1 kart çekilir
        oturum.oyuncuEli.push(oturum.deste.pop());
        const puan = this.elPuaniHesapla(oturum.oyuncuEli);

        if (puan > 21) {
            oturum.status = 'bitti';
            this.bjOturumlari.delete(sessionId);
            const yeniBakiye = await this.bakiyeGetir(oturum.guildId, oturum.userId);
            return {
                basarili: true,
                bitti: true,
                sonucKodu: 'bust',
                sonucMetni: `💥 **İKİYE KATLARKEN PATLADINIZ (${puan})!** 21'i aştığınız için toplam **${oturum.bahis.toLocaleString('tr-TR')}** kredi kaybettiniz.`,
                oyuncuEli: oturum.oyuncuEli,
                kurpiyerEli: oturum.kurpiyerEli,
                oyuncuPuani: puan,
                kurpiyerPuani: this.elPuaniHesapla(oturum.kurpiyerEli),
                bahis: oturum.bahis,
                kazanc: 0,
                yeniBakiye
            };
        }

        // Patlamadıysa hemen durur ve kasanın eline geçer
        return await this.blackjackDur(sessionId);
    }

    /**
     * TESLİM OL (SURRENDER)
     */
    async blackjackTeslimOl(sessionId) {
        const oturum = this.bjOturumlari.get(sessionId);
        if (!oturum || oturum.status !== 'devam') {
            return { basarili: false, hata: 'Aktif bir Blackjack oturumu bulunamadı.' };
        }

        if (oturum.oyuncuEli.length !== 2) {
            return { basarili: false, hata: 'Teslim olma sadece ilk 2 kartta geçerlidir!' };
        }

        oturum.status = 'bitti';
        this.bjOturumlari.delete(sessionId);

        // Bahsin yarısını geri iade et
        const iade = Math.floor(oturum.bahis / 2);
        await db.bakiyeGuvenliEkle(oturum.guildId, oturum.userId, iade);
        const yeniBakiye = await this.bakiyeGetir(oturum.guildId, oturum.userId);

        return {
            basarili: true,
            bitti: true,
            sonucKodu: 'surrender',
            sonucMetni: `🏳️ **TESLİM OLDUNUZ!** Bahsinizin yarısı (**${iade.toLocaleString('tr-TR')}** kredi) cüzdanınıza iade edildi.`,
            oyuncuEli: oturum.oyuncuEli,
            kurpiyerEli: oturum.kurpiyerEli,
            oyuncuPuani: this.elPuaniHesapla(oturum.oyuncuEli),
            kurpiyerPuani: this.elPuaniHesapla(oturum.kurpiyerEli),
            bahis: oturum.bahis,
            kazanc: iade,
            yeniBakiye
        };
    }

    /**
     * ZAMAN AŞIMI İADESİ (Collector Timeout)
     */
    async blackjackZamanAsimi(sessionId) {
        const oturum = this.bjOturumlari.get(sessionId);
        if (!oturum || oturum.status !== 'devam') return;
        oturum.status = 'bitti';
        this.bjOturumlari.delete(sessionId);
        await db.bakiyeGuvenliEkle(oturum.guildId, oturum.userId, oturum.bahis);
    }

    /* ==============================================================================
     * 3. 3-MAKARALI SLOT SİSTEMİ
     * ============================================================================== */

    async oynaSlot(guildId, userId, miktar) {
        const bahisMiktari = Math.floor(Number(miktar));
        if (isNaN(bahisMiktari) || bahisMiktari < 10) {
            return { basarili: false, hata: 'Minimum slot bahsi 10 kredidir!' };
        }

        const bakiye = await this.bakiyeGetir(guildId, userId);
        if (bakiye < bahisMiktari) {
            return { basarili: false, hata: `Yetersiz bakiye! Mevcut bakiyeniz: ${bakiye.toLocaleString('tr-TR')} kredi.` };
        }

        const dusuldu = await db.bakiyeGuvenliCikar(guildId, userId, bahisMiktari);
        if (!dusuldu) {
            return { basarili: false, hata: 'Bakiye düşülürken hata oluştu.' };
        }

        const semboller = [
            { icon: (EMOJILER['466211_slotsitem4']?.toString() || '🍒'), ad: 'Kiraz', carpan: 2.5, agirlik: 30 },
            { icon: (EMOJILER['755872_slotsitem2']?.toString() || '🍋'), ad: 'Limon', carpan: 3, agirlik: 25 },
            { icon: (EMOJILER['835738_slotsitem3']?.toString() || '🍇'), ad: 'Üzüm', carpan: 4, agirlik: 20 },
            { icon: (EMOJILER['77959_msp_starcoin']?.toString() || EMOJILER.chip_altin?.toString() || '🔔'), ad: 'Çan', carpan: 6, agirlik: 14 },
            { icon: (EMOJILER['96597_msp_diamond']?.toString() || EMOJILER.elmas?.toString() || '💎'), ad: 'Elmas', carpan: 12, agirlik: 8 },
            { icon: (EMOJILER.slot_jackpot?.toString() || EMOJILER['31890_slotsitem1']?.toString() || '7️⃣'), ad: 'Yedi (Jackpot)', carpan: 25, agirlik: 3 }
        ];

        const rastgeleSembol = () => {
            const toplamAgirlik = semboller.reduce((acc, s) => acc + s.agirlik, 0);
            let rnd = Math.random() * toplamAgirlik;
            for (const s of semboller) {
                if (rnd < s.agirlik) return s;
                rnd -= s.agirlik;
            }
            return semboller[0];
        };

        const s1 = rastgeleSembol();
        let s2 = rastgeleSembol();
        let s3 = rastgeleSembol();

        // Şans Faktörü Slot İyileştirmesi
        const sans = await sansMotoru.kullaniciSansiGetir(guildId, userId);
        let sansEtkisi = false;
        if (sans?.aktif && Number(sans.carpan) > 1.0) {
            const sansBonus = Math.min(0.65, (Number(sans.carpan) - 1.0) * 0.12);
            if (Math.random() < sansBonus) {
                sansEtkisi = true;
                const sansliSemboller = semboller.filter(s => s.carpan >= 4);
                const secilen = sansliSemboller[Math.floor(Math.random() * sansliSemboller.length)] || s1;
                s1.icon = secilen.icon; s1.ad = secilen.ad; s1.carpan = secilen.carpan;
                s2 = { ...secilen };
                s3 = { ...secilen };
            } else if (Math.random() < Math.min(0.80, (Number(sans.carpan) - 1.0) * 0.20)) {
                sansEtkisi = true;
                s2 = { ...s1 };
            }
        }

        let kazandi = false;
        let carpan = 0;
        let durumMetni = 'Kaybettiniz!';

        if (s1.icon === s2.icon && s2.icon === s3.icon) {
            kazandi = true;
            carpan = s1.carpan;
            durumMetni = s1.icon === '7️⃣' ? '🎉 BÜYÜK JACKPOT KAZANDINIZ! 777! 🎉' : `${EMOJILER.ates || '🔥'} 3x ${s1.ad}! Harika Kazanç!`;
        } else if (s1.icon === s2.icon || s2.icon === s3.icon || s1.icon === s3.icon) {
            kazandi = true;
            carpan = 1.4;
            durumMetni = '✨ Çift sembol yakaladınız!';
        }

        let netKazanc = 0;
        if (kazandi) {
            netKazanc = Math.floor(bahisMiktari * carpan);
            if (sans?.aktif && Number(sans.carpan) > 1.0) {
                const bonus = Math.floor(netKazanc * Math.min(0.40, (Number(sans.carpan) - 1.0) * 0.05));
                netKazanc += bonus;
            }
            await db.bakiyeGuvenliEkle(guildId, userId, netKazanc);
        }

        const yeniBakiye = await this.bakiyeGetir(guildId, userId);

        return {
            basarili: true,
            makaralar: [s1.icon, s2.icon, s3.icon],
            kazandi,
            carpan,
            kazanc: netKazanc,
            durumMetni,
            bahisMiktari,
            yeniBakiye,
            sansBilgisi: sans,
            sansEtkisi
        };
    }

    /* ==============================================================================
     * 4. KAZI KAZAN SİSTEMİ
     * ============================================================================== */

    async oynaKaziKazan(guildId, userId, kartTipi = 'klasik') {
        const kartlar = {
            klasik: { ad: 'Gümüş Kart', maliyet: 50, carpanMax: 8 },
            altin: { ad: 'Altın Kart', maliyet: 250, carpanMax: 15 },
            zumrut: { ad: 'Zümrüt VIP Kart', maliyet: 1000, carpanMax: 40 }
        };

        const secilenKart = kartlar[kartTipi.toLowerCase()] || kartlar.klasik;
        const bakiye = await this.bakiyeGetir(guildId, userId);

        if (bakiye < secilenKart.maliyet) {
            return { basarili: false, hata: `Yetersiz bakiye! ${secilenKart.ad} ücreti: ${secilenKart.maliyet} kredi (Bakiyeniz: ${bakiye}).` };
        }

        const dusuldu = await db.bakiyeGuvenliCikar(guildId, userId, secilenKart.maliyet);
        if (!dusuldu) return { basarili: false, hata: 'Bakiye düşülemedi.' };

        const havuz = [0, 0, 0, 1, 1, 2, 2, 3, 5, 10, secilenKart.carpanMax];
        const hucreler = [];
        for (let i = 0; i < 9; i++) {
            hucreler.push(havuz[Math.floor(Math.random() * havuz.length)]);
        }

        // Şans Faktörü Kazı Kazan Desteği
        const sans = await sansMotoru.kullaniciSansiGetir(guildId, userId);
        let sansEtkisi = false;
        if (sans?.aktif && Number(sans.carpan) > 1.0) {
            const sansBonus = Math.min(0.70, (Number(sans.carpan) - 1.0) * 0.12);
            if (Math.random() < sansBonus) {
                sansEtkisi = true;
                const yuksekCarpanlar = [3, 5, 10, secilenKart.carpanMax];
                const hedefC = yuksekCarpanlar[Math.floor(Math.random() * yuksekCarpanlar.length)];
                hucreler[0] = hedefC;
                hucreler[4] = hedefC;
                hucreler[8] = hedefC;
            }
        }

        const sayac = {};
        hucreler.forEach(n => sayac[n] = (sayac[n] || 0) + 1);

        let kazananCarpan = 0;
        for (const [sayi, adet] of Object.entries(sayac)) {
            if (adet >= 3 && Number(sayi) > kazananCarpan) {
                kazananCarpan = Number(sayi);
            }
        }

        const kazandi = kazananCarpan > 0;
        let kazanc = kazandi ? Math.floor(secilenKart.maliyet * kazananCarpan) : 0;

        if (kazandi) {
            if (sans?.aktif && Number(sans.carpan) > 1.0) {
                const bonus = Math.floor(kazanc * Math.min(0.40, (Number(sans.carpan) - 1.0) * 0.05));
                kazanc += bonus;
            }
            await db.bakiyeGuvenliEkle(guildId, userId, kazanc);
        }

        const yeniBakiye = await this.bakiyeGetir(guildId, userId);

        return {
            basarili: true,
            kart: secilenKart,
            hucreler,
            kazandi,
            carpan: kazananCarpan,
            kazanc,
            yeniBakiye,
            sansBilgisi: sans,
            sansEtkisi
        };
    }

    /* ==============================================================================
     * 5. P2P CANLI YAZI-TURA DÜELLOLARI
     * ============================================================================== */

    async duelloTeklifEt(guildId, gonderenId, hedefId, miktar) {
        if (gonderenId === hedefId) {
            return { basarili: false, hata: 'Kendinize düello teklif edemezsiniz!' };
        }

        const bahis = Math.floor(Number(miktar));
        if (isNaN(bahis) || bahis < 50) {
            return { basarili: false, hata: 'Minimum düello bahsi 50 kredidir!' };
        }

        const gonderenBakiye = await this.bakiyeGetir(guildId, gonderenId);
        if (gonderenBakiye < bahis) {
            return { basarili: false, hata: `Yetersiz bakiye! Bakiyeniz: ${gonderenBakiye.toLocaleString('tr-TR')}` };
        }

        const hedefBakiye = await this.bakiyeGetir(guildId, hedefId);
        if (hedefBakiye < bahis) {
            return { basarili: false, hata: `Rakibinizin yeterli bakiyesi yok! Rakibin bakiyesi: ${hedefBakiye.toLocaleString('tr-TR')}` };
        }

        const duelloId = `duel_${this.duelloSayaci++}`;
        const duello = {
            id: duelloId,
            guildId,
            senderId: gonderenId,
            targetId: hedefId,
            miktar: bahis,
            createdAt: Date.now(),
            expiresAt: Date.now() + 60_000
        };

        this.aktifDuellolar.set(duelloId, duello);
        return { basarili: true, duello };
    }

    async duelloCevapla(duelloId, cevaplayanUserId, kabulMu) {
        const duello = this.aktifDuellolar.get(duelloId);
        if (!duello) {
            return { basarili: false, hata: 'Bu düello teklifinin süresi dolmuş veya bulunamadı.' };
        }

        if (duello.targetId !== cevaplayanUserId) {
            return { basarili: false, hata: 'Bu düelloyu yalnızca davet edilen kullanıcı cevaplayabilir.' };
        }

        this.aktifDuellolar.delete(duelloId);

        if (!kabulMu) {
            return { basarili: true, reddedildi: true, duello };
        }

        const b1 = await this.bakiyeGetir(duello.guildId, duello.senderId);
        const b2 = await this.bakiyeGetir(duello.guildId, duello.targetId);

        if (b1 < duello.miktar || b2 < duello.miktar) {
            return { basarili: false, hata: 'Taraflardan birinin bakiyesi düello için yetersiz kaldı.' };
        }

        await db.bakiyeGuvenliCikar(duello.guildId, duello.senderId, duello.miktar);
        await db.bakiyeGuvenliCikar(duello.guildId, duello.targetId, duello.miktar);

        const sans1 = await sansMotoru.kullaniciSansiGetir(duello.guildId, duello.senderId);
        const sans2 = await sansMotoru.kullaniciSansiGetir(duello.guildId, duello.targetId);
        let senderIhtimal = 0.50;
        const c1 = (sans1?.aktif && Number(sans1.carpan) > 1.0) ? Number(sans1.carpan) : 1.0;
        const c2 = (sans2?.aktif && Number(sans2.carpan) > 1.0) ? Number(sans2.carpan) : 1.0;
        if (c1 !== c2) {
            senderIhtimal = Math.max(0.25, Math.min(0.75, 0.50 + (c1 - c2) * 0.06));
        }

        const senderKazandi = Math.random() < senderIhtimal;
        const kazananId = senderKazandi ? duello.senderId : duello.targetId;
        const kaybedenId = senderKazandi ? duello.targetId : duello.senderId;

        const toplamHavuz = duello.miktar * 2;
        let netOdul = Math.floor(toplamHavuz * 0.97);

        // Kazananın şans takviyesi varsa kasa komisyonu affedilir / bonus verilir
        const kazananSans = senderKazandi ? sans1 : sans2;
        if (kazananSans?.aktif && Number(kazananSans.carpan) > 1.0) {
            netOdul = toplamHavuz; // Komisyon 0'a iner
        }

        await db.bakiyeGuvenliEkle(duello.guildId, kazananId, netOdul);

        return {
            basarili: true,
            reddedildi: false,
            kazananId,
            kaybedenId,
            sonuc: yaziMi ? 'Yazı (Davet Eden Kazandı)' : 'Tura (Davet Edilen Kazandı)',
            miktar: duello.miktar,
            netOdul
        };
    }

    /* ==============================================================================
     * 6. SEZONLUK ZENGİNLER SIRALAMASI
     * ============================================================================== */

    async sezonSiralama(guildId, limit = 10) {
        if (!db.pool) return [];
        try {
            const [rows] = await db.pool.query(
                'SELECT user_id, bakiye, banka, (bakiye + banka) as toplam FROM ekonomi_sistemi WHERE guild_id = ? ORDER BY toplam DESC LIMIT ?',
                [guildId, limit]
            );
            return rows;
        } catch {
            return [];
        }
    }
}

const kumarhaneMotoru = new KumarhaneMotoru();
module.exports = kumarhaneMotoru;
