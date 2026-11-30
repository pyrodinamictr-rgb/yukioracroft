'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('../emojiler');
const db = require('../veritabani');

// ═══════════════════════════════════════════════════════════════════════════════
//  ELYSIA — KATEGORİLİ & TAM DÜZENLENEBİLİR OTOMATİK SOHBET OYUNLARI MOTORU v2.0
//  Genel Kültür • Matematik • Tarih • Anime • Coğrafya • Bilim • Kelime • Hızlı Yaz
//  Dashboard ve Bottan Anında Soru/Oyun Ekleme, Düzenleme, Silme ve Kategori Yönetimi
// ═══════════════════════════════════════════════════════════════════════════════

const VERI_DOSYASI = path.resolve(__dirname, '../../data/sohbet_oyunlari_havuzu.json');

const VARSAYILAN_KANAL_ID = '1542268437240357014';
const VARSAYILAN_MESAJ_ARALIGI = 75;
const VARSAYILAN_SURE_SN = 60;
const VARSAYILAN_MIN_ODUL = 2500;
const VARSAYILAN_MAX_ODUL = 7500;

const OYUN_KATEGORILERI = Object.freeze({
    genel_kultur: { kod: 'genel_kultur', ad: 'Genel Kültür', baslik: 'GENEL KÜLTÜR SORUSU', renk: 0x8B5CF6 },
    matematik: { kod: 'matematik', ad: 'Matematik & Zeka', baslik: 'MATEMATİK & ZEKA SORUSU', renk: 0x06B6D4 },
    tarih: { kod: 'tarih', ad: 'Tarih & Medeniyet', baslik: 'TARİH BİLGİ YARIŞMASI', renk: 0xD97706 },
    anime: { kod: 'anime', ad: 'Anime & Manga', baslik: 'ANİME & MANGA SORUSU', renk: 0xEC4899 },
    cografya: { kod: 'cografya', ad: 'Coğrafya & Ülkeler', baslik: 'COĞRAFYA & ÜLKELER SORUSU', renk: 0x10B981 },
    bilim: { kod: 'bilim', ad: 'Bilim, Uzay & Teknoloji', baslik: 'BİLİM & UZAY SORUSU', renk: 0x3B82F6 },
    kelime: { kod: 'kelime', ad: 'Kelime Çözme (Harf Karıştırma)', baslik: 'HARF KARIŞTIRMA (KELİME ÇÖZME)', renk: 0xF59E0B },
    hizli_yaz: { kod: 'hizli_yaz', ad: 'Hızlı Yazma Yarışı', baslik: 'HIZLI YAZMA YARIŞI', renk: 0xF43F5E },
    ozel: { kod: 'ozel', ad: 'Özel Sunucu Soruları', baslik: 'ÖZEL SUNUCU SORUSU', renk: 0xA855F7 }
});

// Varsayılan Kategorili Soru & Oyun Havuzu (500+ Özgün & Doğal Soru/Oyun Koleksiyonu)
const VARSAYILAN_SORU_HAVUZU = require('./sohbetOyunlariVeri');

// ─── YARDIMCI FONKSİYONLAR ──────────────────────────────────────────────────

function metinNormalizeEt(metin) {
    return String(metin || '')
        .trim()
        .toLocaleLowerCase('tr-TR')
        .replace(/[.,!?;:'"`~()[\]{}]/g, '')
        .replace(/\s+/g, ' ');
}

function turkceAsciiiKatla(metin) {
    return metinNormalizeEt(metin)
        .replace(/ı/g, 'i')
        .replace(/i̇/g, 'i')
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/[âäáà]/g, 'a')
        .replace(/[îïíì]/g, 'i')
        .replace(/[ûüúù]/g, 'u')
        .replace(/[êëéè]/g, 'e')
        .replace(/[ôöóò]/g, 'o');
}

function cevapEslesiyorMu(kullaniciMetni, dogruCevaplar = []) {
    const hamNorm = metinNormalizeEt(kullaniciMetni);
    const asciiNorm = turkceAsciiiKatla(kullaniciMetni);
    if (!hamNorm) return false;

    for (const c of dogruCevaplar) {
        const cNorm = metinNormalizeEt(c);
        const cAscii = turkceAsciiiKatla(c);
        if (!cNorm) continue;
        if (hamNorm === cNorm || asciiNorm === cAscii) {
            return true;
        }
    }
    return false;
}

function diziyiKaristir(dizi) {
    const kopya = [...dizi];
    for (let i = kopya.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [kopya[i], kopya[j]] = [kopya[j], kopya[i]];
    }
    return kopya;
}

function kelimeyiKaristir(kelime) {
    const temiz = String(kelime || '').trim().toLocaleUpperCase('tr-TR');
    const harfler = temiz.split('');
    let karisik = temiz;
    let deneme = 0;
    while (karisik.replace(/\s+/g, '') === temiz && deneme < 10) {
        karisik = diziyiKaristir(harfler).join(' ');
        deneme++;
    }
    return karisik;
}

function dinamikMatematikSorusuUret() {
    const tipler = ['carpma_toplama', 'kare_toplama', 'bolme_cikarma', 'denklem', 'yuzde'];
    const tip = tipler[Math.floor(Math.random() * tipler.length)];

    if (tip === 'carpma_toplama') {
        const a = Math.floor(Math.random() * 14) + 6;
        const b = Math.floor(Math.random() * 12) + 4;
        const c = Math.floor(Math.random() * 45) + 10;
        const sonuc = (a * b) + c;
        return {
            soru: `\`(${a} × ${b}) + ${c}\` işleminin sonucu kaçtır?`,
            cevaplar: [String(sonuc)]
        };
    }

    if (tip === 'kare_toplama') {
        const a = Math.floor(Math.random() * 11) + 5;
        const b = Math.floor(Math.random() * 40) + 12;
        const sonuc = (a * a) + b;
        return {
            soru: `\`${a}² + ${b}\` işleminin sonucu kaçtır?`,
            cevaplar: [String(sonuc)]
        };
    }

    if (tip === 'bolme_cikarma') {
        const b = Math.floor(Math.random() * 9) + 3;
        const bolum = Math.floor(Math.random() * 18) + 7;
        const a = b * bolum;
        const c = Math.floor(Math.random() * 15) + 5;
        const sonuc = bolum + c;
        return {
            soru: `\`(${a} ÷ ${b}) + ${c}\` işleminin sonucu kaçtır?`,
            cevaplar: [String(sonuc)]
        };
    }

    if (tip === 'denklem') {
        const x = Math.floor(Math.random() * 18) + 4;
        const katsayi = Math.floor(Math.random() * 5) + 2;
        const ek = Math.floor(Math.random() * 25) + 5;
        const toplam = (katsayi * x) + ek;
        return {
            soru: `\`${katsayi}x + ${ek} = ${toplam}\` denkleminde **x** kaçtır?`,
            cevaplar: [String(x)]
        };
    }

    const yuzdeler = [10, 20, 25, 50];
    const yuzde = yuzdeler[Math.floor(Math.random() * yuzdeler.length)];
    const carpan = Math.floor(Math.random() * 15) + 4;
    const sayi = carpan * 100;
    const sonuc = (sayi * yuzde) / 100;
    return {
        soru: `\`${sayi}\` sayısının **%${yuzde}**'si kaçtır?`,
        cevaplar: [String(sonuc)]
    };
}

// ─── OYUN DURUM YÖNETİMİ VE KALICI DEPOLAMA ─────────────────────────────────

let yerelZamanlayici = null;

const durum = {
    aktif: true,
    hedefKanalId: VARSAYILAN_KANAL_ID,
    mesajAraligi: VARSAYILAN_MESAJ_ARALIGI,
    sureSn: VARSAYILAN_SURE_SN,
    minOdul: VARSAYILAN_MIN_ODUL,
    maxOdul: VARSAYILAN_MAX_ODUL,
    dinamikMatematik: true,
    aktifKategoriler: new Set(Object.keys(OYUN_KATEGORILERI)),
    soruHavuzu: [],
    kullanilanSoruIdleri: new Set(),
    mesajSayaci: 0,
    toplamOynanan: 0,
    sonOyunZamani: null,
    aktifOyun: null,
    rotasyonIndex: -1,
    sonDosyaMtime: 0
};

function zamanlayiciTemizle() {
    if (yerelZamanlayici) {
        clearTimeout(yerelZamanlayici);
        yerelZamanlayici = null;
    }
}

function havuzuSenkronla() {
    try {
        if (fs.existsSync(VERI_DOSYASI)) {
            const st = fs.statSync(VERI_DOSYASI);
            if (st.mtimeMs > durum.sonDosyaMtime) {
                havuzuYukle();
            }
        }
        // Süresi dolmuş aktif oyun varsa otomatik sıfırla
        if (durum.aktifOyun && durum.aktifOyun.bitisZamani && Date.now() > durum.aktifOyun.bitisZamani) {
            durum.aktifOyun = null;
            zamanlayiciTemizle();
            havuzuKaydet();
        }
    } catch {}
}

function havuzuYukle() {
    try {
        const dir = path.dirname(VERI_DOSYASI);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

        if (fs.existsSync(VERI_DOSYASI)) {
            const st = fs.statSync(VERI_DOSYASI);
            durum.sonDosyaMtime = st.mtimeMs;
            const raw = fs.readFileSync(VERI_DOSYASI, 'utf8');
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.items) && parsed.items.length > 0) {
                const mevcutMap = new Map(parsed.items.map(x => [String(x.id), x]));
                let yeniEklendiMi = false;
                for (const varsayilan of VARSAYILAN_SORU_HAVUZU) {
                    if (!mevcutMap.has(String(varsayilan.id))) {
                        parsed.items.push({ ...varsayilan, cevaplar: [...varsayilan.cevaplar] });
                        yeniEklendiMi = true;
                    }
                }
                durum.soruHavuzu = parsed.items;
                if (typeof parsed.aktif === 'boolean') durum.aktif = parsed.aktif;
                if (parsed.hedefKanalId) durum.hedefKanalId = String(parsed.hedefKanalId);
                if (parsed.mesajAraligi) durum.mesajAraligi = Number(parsed.mesajAraligi);
                if (parsed.sureSn) durum.sureSn = Number(parsed.sureSn);
                if (parsed.minOdul) durum.minOdul = Number(parsed.minOdul);
                if (parsed.maxOdul) durum.maxOdul = Number(parsed.maxOdul);
                if (typeof parsed.dinamikMatematik === 'boolean') durum.dinamikMatematik = parsed.dinamikMatematik;
                if (typeof parsed.toplamOynanan === 'number') durum.toplamOynanan = parsed.toplamOynanan;
                if (parsed.sonOyunZamani) durum.sonOyunZamani = parsed.sonOyunZamani;
                if (Array.isArray(parsed.aktifKategoriler) && parsed.aktifKategoriler.length > 0) {
                    durum.aktifKategoriler = new Set(parsed.aktifKategoriler);
                }

                // Süreçler arası (elysia-web <-> elysia) aktif oyun senkronizasyonu
                if (parsed.aktifOyun && typeof parsed.aktifOyun === 'object') {
                    if (!parsed.aktifOyun.bitisZamani || Date.now() <= parsed.aktifOyun.bitisZamani) {
                        durum.aktifOyun = parsed.aktifOyun;
                    } else {
                        durum.aktifOyun = null;
                        zamanlayiciTemizle();
                    }
                } else {
                    durum.aktifOyun = null;
                    zamanlayiciTemizle();
                }

                if (yeniEklendiMi) havuzuKaydet();
                return;
            }
        }
    } catch (err) {
        console.warn('[SohbetOyunu] Havuz dosyası okunamadı, varsayılanlar yükleniyor:', err.message);
    }

    durum.soruHavuzu = VARSAYILAN_SORU_HAVUZU.map(x => ({ ...x, cevaplar: [...x.cevaplar] }));
    havuzuKaydet();
}

function havuzuKaydet() {
    try {
        const dir = path.dirname(VERI_DOSYASI);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

        let kayitAktifOyun = null;
        if (durum.aktifOyun) {
            kayitAktifOyun = {
                tip: durum.aktifOyun.tip,
                kategoriBaslik: durum.aktifOyun.kategoriBaslik,
                renk: durum.aktifOyun.renk,
                soru: durum.aktifOyun.soru,
                cevaplar: Array.isArray(durum.aktifOyun.cevaplar) ? durum.aktifOyun.cevaplar : [],
                gosterimCevap: durum.aktifOyun.gosterimCevap,
                odul: Number(durum.aktifOyun.odul) || 2500,
                kanalId: String(durum.aktifOyun.kanalId),
                guildId: durum.aktifOyun.guildId ? String(durum.aktifOyun.guildId) : null,
                mesajId: String(durum.aktifOyun.mesajId),
                baslangicZamani: durum.aktifOyun.baslangicZamani || Date.now(),
                bitisZamani: durum.aktifOyun.bitisZamani || (Date.now() + durum.sureSn * 1000)
            };
        }

        fs.writeFileSync(VERI_DOSYASI, JSON.stringify({
            aktif: durum.aktif,
            hedefKanalId: durum.hedefKanalId,
            mesajAraligi: durum.mesajAraligi,
            sureSn: durum.sureSn,
            minOdul: durum.minOdul,
            maxOdul: durum.maxOdul,
            dinamikMatematik: durum.dinamikMatematik,
            toplamOynanan: durum.toplamOynanan,
            sonOyunZamani: durum.sonOyunZamani,
            aktifOyun: kayitAktifOyun,
            aktifKategoriler: [...durum.aktifKategoriler],
            items: durum.soruHavuzu
        }, null, 2), 'utf8');
        try {
            durum.sonDosyaMtime = fs.statSync(VERI_DOSYASI).mtimeMs;
        } catch {}
    } catch (err) {
        console.error('[SohbetOyunu] Havuz dosyası kaydedilemedi:', err.message);
    }
}

havuzuYukle();

function kategoriIkonuSec(kategori) {
    if (kategori === 'matematik') return EMOJILER.AnimatedBlueFire || EMOJILER.simsek || EMOJILER.hesap;
    if (kategori === 'tarih') return EMOJILER.saritac || EMOJILER.tac_mor || EMOJILER.kalkan;
    if (kategori === 'anime') return EMOJILER.kelebek || EMOJILER.parilti || EMOJILER.kalp_pembe;
    if (kategori === 'cografya') return EMOJILER.pin || EMOJILER.tac_teal || EMOJILER.buyutec;
    if (kategori === 'bilim') return EMOJILER.lucent || EMOJILER.ampul || EMOJILER.simsek;
    if (kategori === 'kelime') return EMOJILER.buyutec || EMOJILER.parilti || EMOJILER.yildiz;
    if (kategori === 'hizli_yaz') return EMOJILER.ates || EMOJILER.alev || EMOJILER.simsek;
    if (kategori === 'ozel') return EMOJILER.zar_hareketli || EMOJILER.tac_mor || EMOJILER.parilti;
    return EMOJILER.parilti || EMOJILER.kitap || EMOJILER.buyutec;
}

function yeniOyunOlustur(zorunluKategori = null) {
    havuzuSenkronla();
    const aktifKatListesi = [...durum.aktifKategoriler].filter(k => OYUN_KATEGORILERI[k]);
    if (aktifKatListesi.length === 0) aktifKatListesi.push('genel_kultur');

    let secilenKategori = zorunluKategori && OYUN_KATEGORILERI[zorunluKategori]
        ? zorunluKategori
        : null;

    if (!secilenKategori) {
        durum.rotasyonIndex = (durum.rotasyonIndex + 1) % aktifKatListesi.length;
        secilenKategori = aktifKatListesi[durum.rotasyonIndex];
    }

    const katBilgi = OYUN_KATEGORILERI[secilenKategori] || OYUN_KATEGORILERI.genel_kultur;
    const min = Math.min(durum.minOdul, durum.maxOdul);
    const max = Math.max(durum.minOdul, durum.maxOdul);
    const odul = Math.floor(Math.random() * ((max - min) / 250 + 1)) * 250 + min;

    // Matematik kategorisinde dinamik üretim açıksa %35 dinamik işlem, %65 havuzdaki 60+ matematik/zeka sorusu
    const katSorulari = durum.soruHavuzu.filter(x => x.kategori === secilenKategori);
    if (secilenKategori === 'matematik' && (durum.dinamikMatematik || katSorulari.length === 0)) {
        if (katSorulari.length === 0 || Math.random() < 0.35) {
            const mat = dinamikMatematikSorusuUret();
            return {
                tip: 'matematik',
                kategoriBaslik: katBilgi.baslik,
                ikon: kategoriIkonuSec('matematik'),
                renk: katBilgi.renk,
                soru: `### ${mat.soru}`,
                cevaplar: mat.cevaplar.map(metinNormalizeEt),
                gosterimCevap: mat.cevaplar[0],
                odul
            };
        }
    }

    let adaySorular = katSorulari.length > 0 ? katSorulari : durum.soruHavuzu;
    let secilebilir = adaySorular.filter(x => !durum.kullanilanSoruIdleri.has(x.id));
    if (secilebilir.length === 0) {
        durum.kullanilanSoruIdleri.clear();
        secilebilir = adaySorular;
    }

    const secilenSoru = secilebilir[Math.floor(Math.random() * secilebilir.length)];
    if (secilenSoru?.id) durum.kullanilanSoruIdleri.add(secilenSoru.id);

    const gercekKat = OYUN_KATEGORILERI[secilenSoru.kategori] || katBilgi;

    if (secilenSoru.kategori === 'kelime') {
        const hamKelime = secilenSoru.cevaplar[0] || secilenSoru.soru;
        return {
            tip: 'kelime',
            kategoriBaslik: gercekKat.baslik,
            ikon: kategoriIkonuSec('kelime'),
            renk: gercekKat.renk,
            soru: `Karışık harflerle verilen kelimeyi doğru şekilde yazın:\n### \`${kelimeyiKaristir(hamKelime)}\``,
            cevaplar: secilenSoru.cevaplar.map(metinNormalizeEt),
            gosterimCevap: String(hamKelime).toLocaleUpperCase('tr-TR'),
            odul
        };
    }

    if (secilenSoru.kategori === 'hizli_yaz') {
        return {
            tip: 'hizli_yaz',
            kategoriBaslik: gercekKat.baslik,
            ikon: kategoriIkonuSec('hizli_yaz'),
            renk: gercekKat.renk,
            soru: `Aşağıdaki cümleyi sohbete **en hızlı ve hatasız** şekilde yazın:\n### \`${secilenSoru.soru}\``,
            cevaplar: secilenSoru.cevaplar.map(metinNormalizeEt),
            gosterimCevap: secilenSoru.soru,
            odul
        };
    }

    return {
        tip: secilenSoru.kategori,
        kategoriBaslik: gercekKat.baslik,
        ikon: kategoriIkonuSec(secilenSoru.kategori),
        renk: gercekKat.renk,
        soru: `### ${secilenSoru.soru}`,
        cevaplar: secilenSoru.cevaplar.map(metinNormalizeEt),
        gosterimCevap: String(secilenSoru.cevaplar[0] || '').toLocaleUpperCase('tr-TR'),
        odul
    };
}

function mesajSonradanSil(mesaj, sureMs = 3500) {
    if (!mesaj || typeof mesaj.delete !== 'function') return;
    const t = setTimeout(() => {
        mesaj.delete().catch(() => {});
    }, sureMs);
    if (t.unref) t.unref();
}

function kanaldanMesajIdIleSil(kanal, mesajId, sureMs = 3500) {
    if (!kanal || !mesajId || !kanal.messages) return;
    const t = setTimeout(async () => {
        try {
            const msg = kanal.messages.cache?.get(String(mesajId)) || await kanal.messages.fetch(String(mesajId)).catch(() => null);
            if (msg && typeof msg.delete === 'function') {
                await msg.delete().catch(() => {});
            }
        } catch {}
    }, sureMs);
    if (t.unref) t.unref();
}

async function oyunBaslat(kanal, guildId, zorunluKategori = null) {
    if (!kanal) return false;

    havuzuSenkronla();

    // Eğer önceki oyun takılı kaldıysa temizle
    zamanlayiciTemizle();
    if (durum.aktifOyun && durum.aktifOyun.mesajId) {
        kanaldanMesajIdIleSil(kanal, durum.aktifOyun.mesajId, 500);
    }
    durum.aktifOyun = null;

    const oyun = yeniOyunOlustur(zorunluKategori);
    const gId = guildId || kanal.guild?.id;

    const embed = new EmbedBuilder()
        .setColor(oyun.renk)
        .setTitle(`${oyun.ikon} SOHBET OYUNU: ${oyun.kategoriBaslik}`)
        .setDescription(
            `${oyun.soru}\n\n` +
            `${EMOJILER.hediye} **Ödül:** \`${oyun.odul.toLocaleString('tr-TR')} USDT\` ${EMOJILER.para || ''}\n` +
            `${EMOJILER.kum_saati} **Süre:** \`${durum.sureSn} Saniye\`\n` +
            `${EMOJILER.ok_sag} *Doğru cevabı sohbete ilk yazan üye ödülü anında kazanır!*`
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const gonderilen = await kanal.send({ embeds: [embed] }).catch(err => {
        console.error(`[SohbetOyunu] Oyun mesajı gönderilemedi: ${err.message}`);
        return null;
    });

    if (!gonderilen) return false;

    const baslangicZamani = Date.now();
    const bitisZamani = baslangicZamani + (durum.sureSn * 1000);

    durum.aktifOyun = {
        ...oyun,
        kanalId: String(kanal.id),
        guildId: gId ? String(gId) : null,
        mesajId: String(gonderilen.id),
        baslangicZamani,
        bitisZamani
    };

    // Süreçler arası (Web Dashboard <-> Bot) senkronizasyon için aktif oyunu diske kaydet
    havuzuKaydet();

    yerelZamanlayici = setTimeout(async () => {
        havuzuSenkronla();
        if (!durum.aktifOyun || String(durum.aktifOyun.mesajId) !== String(gonderilen.id)) return;
        const bitenOyun = durum.aktifOyun;
        durum.aktifOyun = null;
        yerelZamanlayici = null;
        havuzuKaydet();

        // Soru mesajını da sil (sohbette kirlilik yapmasın)
        mesajSonradanSil(gonderilen, 3500);

        const sureBittiEmbed = new EmbedBuilder()
            .setColor(0xEF4444)
            .setTitle(`${EMOJILER.kum_saati} SÜRE DOLDU!`)
            .setDescription(
                `Kimse **${durum.sureSn} saniye** içinde doğru cevabı bulamadı.\n\n` +
                `${EMOJILER.ampul} **Doğru Cevap:** \`${bitenOyun.gosterimCevap}\``
            )
            .setTimestamp();

        const sureBittiMsg = await kanal.send({ embeds: [sureBittiEmbed] }).catch(() => null);
        if (sureBittiMsg) {
            mesajSonradanSil(sureBittiMsg, 3500);
        }
    }, durum.sureSn * 1000);

    if (yerelZamanlayici.unref) yerelZamanlayici.unref();

    return true;
}

module.exports = {
    id: 'sohbet_oyunlari',
    name: 'Kategorili Sohbet Oyunları Motoru',
    version: '2.1.0',
    priority: 25,
    enabled: true,
    description: '75 mesajda bir Genel Kültür, Matematik, Tarih, Anime ve Kelime oyunları döndüren tam düzenlenebilir sohbet modülü',
    KATEGORILER: OYUN_KATEGORILERI,

    durumGetir() {
        havuzuSenkronla();
        const kategoriSayilari = {};
        for (const k of Object.keys(OYUN_KATEGORILERI)) {
            kategoriSayilari[k] = durum.soruHavuzu.filter(x => x.kategori === k).length;
        }

        return {
            aktif: durum.aktif,
            hedefKanalId: durum.hedefKanalId,
            mesajAraligi: durum.mesajAraligi,
            sureSn: durum.sureSn,
            minOdul: durum.minOdul,
            maxOdul: durum.maxOdul,
            dinamikMatematik: durum.dinamikMatematik,
            mesajSayaci: durum.mesajSayaci,
            kalanMesaj: Math.max(0, durum.mesajAraligi - durum.mesajSayaci),
            toplamOynanan: durum.toplamOynanan,
            sonOyunZamani: durum.sonOyunZamani,
            aktifOyunVarMi: Boolean(durum.aktifOyun),
            toplamSoruSayisi: durum.soruHavuzu.length,
            aktifKategoriler: [...durum.aktifKategoriler],
            kategoriler: OYUN_KATEGORILERI,
            kategoriSayilari
        };
    },

    tumSorulariGetir(kategori = null) {
        havuzuSenkronla();
        if (kategori && kategori !== 'all' && kategori !== 'tumu') {
            return durum.soruHavuzu.filter(x => x.kategori === kategori);
        }
        return durum.soruHavuzu;
    },

    soruEkle({ kategori = 'genel_kultur', soru, cevaplar }) {
        havuzuSenkronla();
        const temizSoru = String(soru || '').trim();
        if (!temizSoru) throw new Error('Soru / kelime metni boş olamaz.');

        let cevapDizisi = Array.isArray(cevaplar)
            ? cevaplar
            : String(cevaplar || '').split(',').map(s => s.trim()).filter(Boolean);

        // Kelime veya hızlı yazma kategorisinde cevap boş bırakıldıysa sorunun kendisini cevap kabul et
        if (cevapDizisi.length === 0 && (kategori === 'kelime' || kategori === 'hizli_yaz')) {
            cevapDizisi = [temizSoru];
        }

        if (cevapDizisi.length === 0) {
            throw new Error('En az 1 doğru cevap belirtmelisiniz.');
        }

        const katKod = OYUN_KATEGORILERI[kategori] ? kategori : 'genel_kultur';
        const yeni = {
            id: `oyun_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kategori: katKod,
            soru: temizSoru,
            cevaplar: cevapDizisi
        };

        durum.soruHavuzu.unshift(yeni);
        havuzuKaydet();
        return yeni;
    },

    soruDuzenle(id, { kategori, soru, cevaplar }) {
        havuzuSenkronla();
        const item = durum.soruHavuzu.find(x => String(x.id) === String(id));
        if (!item) throw new Error('Düzenlenecek soru/oyun kaydı bulunamadı.');

        if (kategori && OYUN_KATEGORILERI[kategori]) {
            item.kategori = kategori;
        }
        if (soru !== undefined && String(soru).trim()) {
            item.soru = String(soru).trim();
        }
        if (cevaplar !== undefined) {
            const dizi = Array.isArray(cevaplar)
                ? cevaplar
                : String(cevaplar).split(',').map(s => s.trim()).filter(Boolean);
            if (dizi.length > 0) item.cevaplar = dizi;
        }

        havuzuKaydet();
        return item;
    },

    soruSil(id) {
        havuzuSenkronla();
        const onceki = durum.soruHavuzu.length;
        durum.soruHavuzu = durum.soruHavuzu.filter(x => String(x.id) !== String(id));
        if (durum.soruHavuzu.length === onceki) {
            throw new Error('Silinecek soru/oyun kaydı bulunamadı.');
        }
        durum.kullanilanSoruIdleri.delete(String(id));
        havuzuKaydet();
        return true;
    },

    yapilandir(yeniAyarlar = {}) {
        havuzuSenkronla();
        if (typeof yeniAyarlar.aktif === 'boolean') durum.aktif = yeniAyarlar.aktif;
        if (yeniAyarlar.hedefKanalId) durum.hedefKanalId = String(yeniAyarlar.hedefKanalId).trim();
        if (yeniAyarlar.mesajAraligi && Number(yeniAyarlar.mesajAraligi) >= 5) {
            durum.mesajAraligi = Math.floor(Number(yeniAyarlar.mesajAraligi));
        }
        if (yeniAyarlar.sureSn && Number(yeniAyarlar.sureSn) >= 10) {
            durum.sureSn = Math.floor(Number(yeniAyarlar.sureSn));
        }
        if (yeniAyarlar.minOdul !== undefined && Number(yeniAyarlar.minOdul) >= 0) {
            durum.minOdul = Math.floor(Number(yeniAyarlar.minOdul));
        }
        if (yeniAyarlar.maxOdul !== undefined && Number(yeniAyarlar.maxOdul) >= 0) {
            durum.maxOdul = Math.floor(Number(yeniAyarlar.maxOdul));
        }
        if (typeof yeniAyarlar.dinamikMatematik === 'boolean') {
            durum.dinamikMatematik = yeniAyarlar.dinamikMatematik;
        }
        if (Array.isArray(yeniAyarlar.aktifKategoriler) && yeniAyarlar.aktifKategoriler.length > 0) {
            durum.aktifKategoriler = new Set(yeniAyarlar.aktifKategoriler.filter(k => OYUN_KATEGORILERI[k]));
        }
        if (yeniAyarlar.resetCounter) {
            durum.mesajSayaci = 0;
        }
        havuzuKaydet();
        return this.durumGetir();
    },

    oyunBaslat,

    events: {
        async messageCreate(message) {
            try {
                if (!message || !message.guild || !message.channel || message.author?.bot) return;
                havuzuSenkronla();

                // 1) ÖNCELİKLİ KONTROL: Bu kanalda aktif bir oyun varsa (Dashboard, .sohbetoyunu veya otomatik başlatılmış)
                // hedefKanal filtresine takılmadan anında cevabı kontrol et!
                if (durum.aktifOyun && String(durum.aktifOyun.kanalId) === String(message.channel.id)) {
                    if (cevapEslesiyorMu(message.content, durum.aktifOyun.cevaplar)) {
                        const kazanilanOyun = durum.aktifOyun;
                        durum.aktifOyun = null;
                        zamanlayiciTemizle();

                        durum.toplamOynanan += 1;
                        durum.sonOyunZamani = Date.now();
                        havuzuKaydet();

                        if (typeof db.bakiyeGuvenliEkle === 'function') {
                            await db.bakiyeGuvenliEkle(message.guild.id, message.author.id, kazanilanOyun.odul).catch(() => {});
                        } else if (typeof db.paraEkle === 'function') {
                            await db.paraEkle(message.guild.id, message.author.id, kazanilanOyun.odul).catch(() => {});
                        }

                        const tebrikEmbed = new EmbedBuilder()
                            .setColor(0x10B981)
                            .setTitle(`${EMOJILER.kupa} TEBRİKLER, DOĞRU CEVAP!`)
                            .setDescription(
                                `${EMOJILER.konfeti} ${message.author} doğru cevabı herkesten önce yazarak ödülü kazandı!\n\n` +
                                `${EMOJILER.onay} **Doğru Cevap:** \`${kazanilanOyun.gosterimCevap}\`\n` +
                                `${EMOJILER.cuzdan} **Kazanılan Ödül:** \`+${Number(kazanilanOyun.odul).toLocaleString('tr-TR')} USDT\``
                            )
                            .setTimestamp();

                        const tebrikMsg = await message.reply({
                            embeds: [tebrikEmbed],
                            allowedMentions: { repliedUser: true }
                        }).catch(async () => {
                            return await message.channel.send({
                                content: `${message.author}`,
                                embeds: [tebrikEmbed]
                            }).catch(() => null);
                        });

                        // Tebrikler Doğru Cevap panelini ve soru mesajını 3.5 saniye sonra otomatik sil (sohbette kirlilik yapmasın)
                        if (tebrikMsg) {
                            mesajSonradanSil(tebrikMsg, 3500);
                        }
                        if (kazanilanOyun.mesajId) {
                            kanaldanMesajIdIleSil(message.channel, kazanilanOyun.mesajId, 3500);
                        }
                        return;
                    }
                }

                if (!durum.aktif) return;

                let hedefKanal = durum.hedefKanalId;
                if (String(message.channel.id) !== String(hedefKanal)) {
                    const ayarlar = await db.veriyiGetir(message.guild.id).catch(() => null);
                    const alternatifKanal = ayarlar?.sohbet_etkinlik_kanal || ayarlar?.sohbet_kanali;
                    if (!alternatifKanal || String(message.channel.id) !== String(alternatifKanal)) return;
                    hedefKanal = String(alternatifKanal);
                }

                // 2) Mesaj sayacını artır ve 75 mesaja ulaştığında yeni oyun başlat
                if (!message.content || message.content.trim().length < 2) return;

                durum.mesajSayaci += 1;
                if (durum.mesajSayaci < durum.mesajAraligi) return;

                if (durum.aktifOyun) return;

                durum.mesajSayaci = 0;
                await oyunBaslat(message.channel, message.guild.id);
            } catch (err) {
                console.error(`[SohbetOyunu] Mesaj işleme hatası: ${err.message}`);
            }
        }
    }
};
