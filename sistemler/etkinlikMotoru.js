const { randomInt } = require('node:crypto');
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const { createCanvas } = require('@napi-rs/canvas');
const db = require('./veritabani.js');
const { ekonomiLogGonder } = require('./logMotoru.js');
const { raporla } = require('./hataYoneticisi.js');
const { EMOJILER } = require('./emojiler.js');

const DONGU_KONTROL_ARALIGI = 30_000;
const CEVAP_SURESI = 2 * 60_000;
const KOD_KARAKTERLERI = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const KELIMELER = ['ELYSİA', 'GALAKSİ', 'KRİSTAL', 'EJDERHA', 'MACERA', 'YILDIZ'];
const aktifOyunlar = new Map();
const sonEtkinlikZamanlari = new Map();

let motorBaslatildi = false;
let donguCalisiyor = false;

function rastgeleSec(dizi) {
    return dizi[randomInt(0, dizi.length)];
}

function cevabiNormalizeEt(metin) {
    return String(metin || '')
        .trim()
        .toLocaleUpperCase('tr-TR')
        .replace(/\s+/g, '');
}

function harfleriKaristir(kelime) {
    const karakterler = Array.from(kelime);

    for (let index = karakterler.length - 1; index > 0; index--) {
        const hedef = randomInt(0, index + 1);
        [karakterler[index], karakterler[hedef]] = [karakterler[hedef], karakterler[index]];
    }

    if (karakterler.join('') === kelime && karakterler.length > 1) {
        karakterler.push(karakterler.shift());
    }

    return karakterler;
}

function rastgeleKod(uzunluk = 6) {
    let kod = '';
    for (let index = 0; index < uzunluk; index++) {
        kod += KOD_KARAKTERLERI[randomInt(0, KOD_KARAKTERLERI.length)];
    }
    return kod;
}

async function captchaGorseliOlustur(kod) {
    const genislik = 900;
    const yukseklik = 300;
    const canvas = createCanvas(genislik, yukseklik);
    const ctx = canvas.getContext('2d');

    const arkaplan = ctx.createLinearGradient(0, 0, genislik, yukseklik);
    arkaplan.addColorStop(0, '#070b1d');
    arkaplan.addColorStop(0.5, '#171036');
    arkaplan.addColorStop(1, '#062838');
    ctx.fillStyle = arkaplan;
    ctx.fillRect(0, 0, genislik, yukseklik);

    for (let index = 0; index < 650; index++) {
        const alfa = 0.08 + Math.random() * 0.32;
        const ton = randomInt(0, 2) === 0 ? `rgba(139, 92, 246, ${alfa})` : `rgba(34, 211, 238, ${alfa})`;
        ctx.fillStyle = ton;
        const boyut = 1 + Math.random() * 4;
        ctx.fillRect(Math.random() * genislik, Math.random() * yukseklik, boyut, boyut);
    }

    ctx.lineWidth = 2;
    for (let index = 0; index < 22; index++) {
        ctx.strokeStyle = index % 2 === 0
            ? `rgba(244, 114, 182, ${0.12 + Math.random() * 0.28})`
            : `rgba(103, 232, 249, ${0.12 + Math.random() * 0.28})`;
        ctx.beginPath();
        ctx.moveTo(-40, Math.random() * yukseklik);
        ctx.bezierCurveTo(
            genislik * 0.3,
            Math.random() * yukseklik,
            genislik * 0.7,
            Math.random() * yukseklik,
            genislik + 40,
            Math.random() * yukseklik
        );
        ctx.stroke();
    }

    const karakterler = Array.from(kod);
    const baslangicX = 155;
    const karakterAraligi = 118;
    const renkler = ['#c4b5fd', '#67e8f9', '#f9a8d4', '#fde68a'];

    karakterler.forEach((karakter, index) => {
        ctx.save();
        const x = baslangicX + index * karakterAraligi;
        const y = 160 + randomInt(-20, 21);
        ctx.translate(x, y);
        ctx.rotate((randomInt(-12, 13) * Math.PI) / 180);
        ctx.font = '900 92px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#020617';
        ctx.shadowBlur = 14;
        ctx.fillStyle = renkler[index % renkler.length];
        ctx.fillText(karakter, 0, 0);
        ctx.restore();
    });

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, genislik - 24, yukseklik - 24);

    const png = await canvas.encode('png');
    return new AttachmentBuilder(png, {
        name: 'yukiora-gorsel-sifre.png',
        description: 'Yukiora Görsel Şifre etkinliği'
    });
}

function sifreKiriciOyunuOlustur() {
    const cevap = rastgeleSec(KELIMELER);
    const karisikHarfler = harfleriKaristir(cevap);
    const embed = new EmbedBuilder()
        .setColor('#8b5cf6')
        .setTitle(`${EMOJILER.kutu} Şifre Kırıcı`)
        .setDescription(
            `Aşağıdaki karışık harfleri doğru sıraya koyun. Doğru cevabı ilk yazan ödülü kazanır!\n\n` +
            `## \`${karisikHarfler.join('  ')}\``
        )
        .setFooter({ text: 'Yukiora Tech' });

    return { cevap, mesaj: { embeds: [embed] } };
}

async function gorselSifreOyunuOlustur() {
    const cevap = rastgeleKod();
    const gorsel = await captchaGorseliOlustur(cevap);
    const embed = new EmbedBuilder()
        .setColor('#06b6d4')
        .setTitle(`${EMOJILER.kilit_kapali} Görsel Şifre`)
        .setDescription('Görseldeki harf ve rakamları doğru sırayla yazın. İlk doğru cevap ödülü kazanır!')
        .setFooter({ text: 'Yukiora Tech' });

    return { cevap, mesaj: { embeds: [embed], files: [gorsel] } };
}

async function oduluAtomikVer(guildId, userId, odul) {
    return db.withTransaction(async connection => {
        await connection.execute(
            `INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye)
             VALUES (?, ?, 0)
             ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
            [guildId, userId]
        );

        const [bakiyeSatirlari] = await connection.execute(
            'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, userId]
        );
        if (bakiyeSatirlari.length !== 1) throw new Error('Ödül için ekonomi satırı kilitlenemedi.');
        const eskiBakiye = BigInt(bakiyeSatirlari[0].bakiye || '0');

        const [guncelleme] = await connection.execute(
            'UPDATE ekonomi_sistemi SET bakiye = bakiye + ? WHERE guild_id = ? AND user_id = ?',
            [odul, guildId, userId]
        );
        if (guncelleme.affectedRows !== 1) throw new Error('Etkinlik ödülü bakiyeye eklenemedi.');
        return {
            eskiBakiye: eskiBakiye.toString(),
            yeniBakiye: (eskiBakiye + BigInt(odul)).toString()
        };
    });
}

async function etkinligiBaslat(client, ayar) {
    const { guildId, kanalId, odul } = ayar;
    if (aktifOyunlar.has(guildId)) return;

    const guild = client.guilds?.cache?.get(guildId);
    if (!guild) return;

    const kanal = guild.channels?.cache?.get(kanalId) || await guild.channels.fetch(kanalId).catch(error => {
        console.warn('[UYARI - etkinlikMotoru kanal getirilemedi]', error.message);
        return null;
    });
    if (!kanal?.isTextBased() || kanal.guildId !== guildId || typeof kanal.createMessageCollector !== 'function') {
        console.warn(`[Sohbet Etkinliği] ${guildId} sunucusunun etkinlik kanalı kullanılamıyor.`);
        return;
    }

    const oyun = randomInt(0, 2) === 0
        ? sifreKiriciOyunuOlustur()
        : await gorselSifreOyunuOlustur();
    const etkinlikMesaji = await kanal.send(oyun.mesaj);
    const dogruCevap = cevabiNormalizeEt(oyun.cevap);
    let odulIsleniyor = false;

    const collector = kanal.createMessageCollector({
        filter: mesaj => !mesaj.author.bot && cevabiNormalizeEt(mesaj.content) === dogruCevap,
        time: CEVAP_SURESI,
        max: 1
    });

    aktifOyunlar.set(guildId, {
        collector,
        mesajId: etkinlikMesaji.id,
        baslangic: Date.now()
    });

    collector.on('collect', mesaj => {
        if (odulIsleniyor) return;
        odulIsleniyor = true;
        collector.stop('kazanan');

        void (async () => {
            try {
                const guncelAyarlar = await db.veriyiGetir(guildId);
                if (guncelAyarlar.ekonomi?.aktif === false) {
                    await kanal.send(`${EMOJILER.uyari} Ekonomi sistemi kapatıldığı için bu etkinlik ödülsüz sonlandırıldı.`)
                        .catch(error => console.error('[HATA - etkinlikMotoru ödülsüz sonuç mesajı]', error));
                    return;
                }
                const bakiyeSonucu = await oduluAtomikVer(guildId, mesaj.author.id, odul);
                await ekonomiLogGonder(
                    guild,
                    mesaj.author.id,
                    'Sohbet etkinliği ödülü',
                    odul,
                    bakiyeSonucu.eskiBakiye,
                    bakiyeSonucu.yeniBakiye
                );
                await kanal.send({
                    content: `${EMOJILER.tac_teal} Tebrikler ${mesaj.author}! Doğru cevabı ilk sen bildin ve **${EMOJILER.altin} ${odul.toLocaleString('tr-TR')}** kazandın!`,
                    allowedMentions: { users: [mesaj.author.id], roles: [] }
                });
            } catch (error) {
                await raporla(error, {
                    client: guild.client,
                    guildId,
                    userId: mesaj.author.id,
                    komutEvent: 'sohbet-etkinligi:odul'
                });
                await kanal.send(`${EMOJILER.ret} Doğru cevap bulundu ancak ödül verilirken bir hata oluştu. İşlem geri alındı.`)
                    .catch(gonderimHatasi => raporla(gonderimHatasi, {
                        client: guild.client,
                        guildId,
                        userId: mesaj.author.id,
                        komutEvent: 'sohbet-etkinligi:hata-mesaji'
                    }));
            }
        })();
    });

    collector.on('end', (_toplanan, neden) => {
        aktifOyunlar.delete(guildId);
        sonEtkinlikZamanlari.set(guildId, Date.now());

        if (neden === 'time') {
            void kanal.send(`${EMOJILER.kum_saati} Süre doldu, kimse bilemedi. Doğru cevap: **${oyun.cevap}**`).catch(error => {
                return raporla(error, {
                    client: guild.client,
                    guildId,
                    komutEvent: 'sohbet-etkinligi:sure-sonu'
                });
            });
        }
    });
}

function ayarSatiriniCoz(satir) {
    const veri = typeof satir.veri === 'string' ? JSON.parse(satir.veri) : satir.veri;
    if (!veri || typeof veri !== 'object') return null;

    const sure = Number.parseInt(veri.sohbet_etkinlik_sure, 10);
    const odul = Number.parseInt(veri.sohbet_etkinlik_odul, 10);
    if (
        veri.ekonomi?.aktif === false
        || veri.sohbet_etkinlik_durum !== true
        || typeof veri.sohbet_etkinlik_kanal !== 'string'
        || !Number.isSafeInteger(sure)
        || sure < 1
        || sure > 1440
        || !Number.isSafeInteger(odul)
        || odul < 1
        || odul > 1_000_000
    ) {
        return null;
    }

    return {
        guildId: satir.guild_id,
        kanalId: veri.sohbet_etkinlik_kanal,
        sureMs: sure * 60_000,
        odul
    };
}

async function donguyuCalistir(client) {
    if (donguCalisiyor) return;
    donguCalisiyor = true;

    try {
        const [satirlar] = await db.pool.query(
            `SELECT guild_id, veri
             FROM sunucu_ayarlari
             WHERE JSON_UNQUOTE(JSON_EXTRACT(veri, '$.sohbet_etkinlik_durum')) = 'true'`
        );
        const aktifSunucular = new Set();
        const simdi = Date.now();

        for (const satir of satirlar) {
            let ayar;
            try {
                ayar = ayarSatiriniCoz(satir);
            } catch (error) {
                await raporla(error, {
                    client,
                    guildId: satir.guild_id,
                    komutEvent: 'sohbet-etkinligi:ayar-coz'
                });
                continue;
            }
            if (!ayar) continue;

            aktifSunucular.add(ayar.guildId);
            if (!sonEtkinlikZamanlari.has(ayar.guildId)) {
                sonEtkinlikZamanlari.set(ayar.guildId, simdi);
                continue;
            }
            if (aktifOyunlar.has(ayar.guildId)) continue;
            if (simdi - sonEtkinlikZamanlari.get(ayar.guildId) < ayar.sureMs) continue;

            sonEtkinlikZamanlari.set(ayar.guildId, simdi);
            try {
                await etkinligiBaslat(client, ayar);
            } catch (error) {
                await raporla(error, {
                    client,
                    guildId: ayar.guildId,
                    komutEvent: 'sohbet-etkinligi:baslat'
                });
            }
        }

        for (const [guildId, oyun] of aktifOyunlar) {
            if (!aktifSunucular.has(guildId)) oyun.collector.stop('devre_disi');
        }

        for (const guildId of sonEtkinlikZamanlari.keys()) {
            if (!aktifSunucular.has(guildId) && !aktifOyunlar.has(guildId)) {
                sonEtkinlikZamanlari.delete(guildId);
            }
        }
    } catch (error) {
        await raporla(error, { client, komutEvent: 'sohbet-etkinligi:dongu' });
    } finally {
        donguCalisiyor = false;
    }
}

function sohbetEtkinlikMotorunuBaslat(client) {
    if (motorBaslatildi) return;
    motorBaslatildi = true;

    void donguyuCalistir(client);
    const zamanlayici = setInterval(() => {
        void donguyuCalistir(client);
    }, DONGU_KONTROL_ARALIGI);
    zamanlayici.unref();
}

module.exports = {
    sohbetEtkinlikMotorunuBaslat,
    captchaGorseliOlustur
};
