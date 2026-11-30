'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionFlagsBits
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler.js');
let db = require('../veritabani.js');
const yanitSozlesmesi = require('../interactionGuvenligi.js');

function getDb() {
    if (typeof db?.itirafEngelliMi === 'function') return db;
    try {
        delete require.cache[require.resolve('../veritabani.js')];
        db = require('../veritabani.js');
    } catch {}
    return db;
}

/**
 * Yukiora Tech - Gelişmiş İtiraf Masası v2.5
 * (Kalıcı Arşiv, Log Masası, Estetik Panel & Oylamalı Anonim İtiraf Motoru)
 */

const VERI_DOSYASI = path.resolve(__dirname, '../../data/itiraflar_arsiv.json');
const itirafOylari = new Map();

let itirafYapilandirma = {
    baslik: 'Anonim İtiraf Masası & Denetim Sistemi',
    aciklama: 'İçinde tutup dert edeceğine buraya dök gitsin. Sunucudan birine mi yanıksın, kimsenin bilmediği bir derdin mi var? Yaz gitsin, rahatla.\n\n⚠️ **ÖNEMLİ LOG BİLGİLENDİRMESİ:** İtiraflar kanalda anonim yayınlansa da; suiistimal ve ifşaları önlemek için yazılan her şey arka planda Discord ID ile LOGLANMAKTADIR ve yalnızca Kurucu Ekibi tarafından görülebilir. Kuralları ihlal edenler sunucudan kalıcı olarak banlanır.',
    butonMetni: 'İçini Dök (Anonim)',
    renk: '#F472B6',
    oylamali: false
};

let itirafArsivi = []; // { id, no, guildId, channelId, messageId, metin, kime, kategori, tarih, evetSayisi, hayirSayisi, author }
let sonDosyaMtime = 0;

function itirafMetniKuralKontrolu(metin) {
    const raw = String(metin || '').trim();
    if (!raw || raw.length < 5) {
        return { uygun: false, sebep: 'İtiraf metni en az 5 karakter uzunluğunda olmalıdır.' };
    }

    // 1. Discord sunucu davet linki
    if (/(?:https?:\/\/)?(?:www\.)?(?:discord\.(?:gg|io|me|li)|discord(?:app)?\.com\/invite)\/[a-zA-Z0-9]+/i.test(raw)) {
        return { uygun: false, sebep: 'İtiraf içerisinde Discord sunucu davet linki paylaşmak kesinlikle yasaktır.' };
    }

    // 2. Harici Web Linkleri (Reklam / Zararlı Link)
    if (/https?:\/\/[^\s]+/i.test(raw)) {
        return { uygun: false, sebep: 'İtiraf içerisinde harici internet linki / URL paylaşmak yasaktır.' };
    }

    // 3. Toplu etiket
    if (/@(?:everyone|here)/i.test(raw)) {
        return { uygun: false, sebep: 'Toplu etiket (@everyone / @here) kullanımı kesinlikle yasaktır.' };
    }

    // 4. Telefon numarası / ifşa regex
    if (/(?:\+90|0)?\s*[5]\d{2}\s*\d{3}\s*\d{2}\s*\d{2}/.test(raw)) {
        return { uygun: false, sebep: 'Telefon numarası veya kişisel veri ifşası yasaktır. Bu girişim loglanmıştır!' };
    }

    // 5. IP adresi
    if (/\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/.test(raw)) {
        return { uygun: false, sebep: 'IP adresi veya ağ verisi ifşası yasaktır.' };
    }

    return { uygun: true };
}

function arsiviSenkronla() {
    try {
        if (fs.existsSync(VERI_DOSYASI)) {
            const st = fs.statSync(VERI_DOSYASI);
            if (st.mtimeMs > sonDosyaMtime) {
                arsiviYukle();
            }
        }
    } catch {}
}

function arsiviYukle() {
    try {
        const dir = path.dirname(VERI_DOSYASI);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        if (fs.existsSync(VERI_DOSYASI)) {
            const st = fs.statSync(VERI_DOSYASI);
            sonDosyaMtime = st.mtimeMs;
            const raw = fs.readFileSync(VERI_DOSYASI, 'utf8');
            const parsed = JSON.parse(raw);
            if (parsed.config) itirafYapilandirma = { ...itirafYapilandirma, ...parsed.config };
            if (Array.isArray(parsed.items)) itirafArsivi = parsed.items;
        }
    } catch (err) {
        console.warn('[İtiraf] Arşiv yüklenemedi:', err.message);
    }
}

function arsiviKaydet() {
    try {
        const dir = path.dirname(VERI_DOSYASI);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        if (itirafArsivi.length > 500) itirafArsivi = itirafArsivi.slice(0, 500);
        fs.writeFileSync(VERI_DOSYASI, JSON.stringify({
            config: itirafYapilandirma,
            items: itirafArsivi
        }, null, 2), 'utf8');
        try {
            sonDosyaMtime = fs.statSync(VERI_DOSYASI).mtimeMs;
        } catch {}
    } catch (err) {
        console.error('[İtiraf] Arşiv kaydedilemedi:', err.message);
    }
}

arsiviYukle();

function itirafPaneliEmbediOlustur(guild = null) {
    arsiviSenkronla();
    const pariltiEmoji = EMOJILER.pinksparklebutterfly || EMOJILER.parilti || '✨';
    const zarfEmoji = EMOJILER.blackheartwaxseal || EMOJILER.heartpotion || '💌';
    const carpiEmoji = EMOJILER.Cross_Animated || EMOJILER.ret || '❌';
    const uyariEmoji = EMOJILER.uyari || '⚠️';

    const embed = new EmbedBuilder()
        .setColor(itirafYapilandirma.renk || '#F472B6')
        .setTitle('Anonim İtiraf Masası & Denetim Sistemi')
        .setDescription(
            `*İçinde tutup dert edeceğine buraya dök gitsin. Sunucudan birine mi yanıksın, kimsenin bilmediği bir derdin mi var? Yaz gitsin, rahatla.*\n\n` +
            `╭── ${pariltiEmoji} **Nasıl Çalışır?**\n` +
            `│ ${pariltiEmoji} **1. Butona Bas:** Aşağıdaki **"İçini Dök"** butonuna basarak formu aç.\n` +
            `│ ${EMOJILER.pin || '📌'} **2. Kategori & Muhatap:** İtirafının konusunu ve dilersen muhatabını (rumuz) belirt.\n` +
            `│ ${zarfEmoji} **3. Kanala Düşer:** Formu gönderdiğinde itirafın kanalda yazar ismi görünmeden paylaşılır.\n` +
            `╰──────────────────────────────\n\n` +
            `╭── ${EMOJILER.ceza || '⚖️'} **Kesin Sunucu Kuralları & Sınırlar:**\n` +
            `│ ${carpiEmoji} **1. Şahsa & Aileye Hakaret / Küfür:** Her türlü küfür, aşağılama, tehdit ve nefret söylemi yasaktır.\n` +
            `│ ${carpiEmoji} **2. İfşa & Kişisel Veri (Doxxing):** Gerçek isim-soyisim, telefon, fotoğraf, adres veya sosyal medya ifşası kalıcı ban sebebidir.\n` +
            `│ ${carpiEmoji} **3. Cinsellik & NSFW:** Cinsel taciz, müstehcen söylemler veya ahlaka aykırı paylaşımlar yapılamaz.\n` +
            `│ ${carpiEmoji} **4. Troll & Karalama:** Bireyleri hedef alan asılsız iftiralar, dedikodular ve kışkırtmalar yasaktır.\n` +
            `│ ${carpiEmoji} **5. Reklam & Link:** Başka platform/sunucu daveti veya harici web linki paylaşımı yasaktır.\n` +
            `╰──────────────────────────────\n\n` +
            `> ${uyariEmoji} **ÖNEMLİ LOG BİLGİLENDİRMESİ (ANONİMLİK SINIRI):**\n` +
            `> İtiraflar kanal üzerinde anonim yayınlansa da; **suistimal, hakaret ve ifşaları önlemek amacıyla yazılan HER ŞEY arka planda yazarın Discord ID'si ile birlikte LOGLANMAKTADIR.**\n` +
            `> Bu loglar **YALNIZCA Kurucu Ekibi** tarafından görülebilir ve denetlenir.\n` +
            `> Kuralları ihlal eden kullanıcılar sorgusuz sualsiz **sunucudan kalıcı olarak yasaklanır (Ban)** ve sistemden süresiz bloke edilir!`
        )
        .setImage('https://cdn.discordapp.com/attachments/1532095269653713066/1551595644592853142/68461b1d96bac38bf28f6935831abe69.gif')
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    return embed;
}

function itirafPaneliButonlariOlustur() {
    const btnModal = new ButtonBuilder()
        .setCustomId('itiraf_modal_ac')
        .setLabel(itirafYapilandirma.butonMetni || 'İçini Dök (Anonim)')
        .setStyle(ButtonStyle.Primary);
    const emModal = btnEmoji(EMOJILER.scribbleheart || EMOJILER.rolepinkheart || EMOJILER.pinkheartbounce || EMOJILER.kalp);
    if (emModal) btnModal.setEmoji(emModal);

    const btnKurallar = new ButtonBuilder()
        .setCustomId('itiraf_kurallar_bilgi')
        .setLabel('Kurallar & Gizlilik')
        .setStyle(ButtonStyle.Secondary);
    const emKurallar = btnEmoji(EMOJILER.shield_secure || EMOJILER.shield || EMOJILER.kalkan);
    if (emKurallar) btnKurallar.setEmoji(emKurallar);

    return [new ActionRowBuilder().addComponents(btnModal, btnKurallar)];
}

async function hedefItirafKanaliniBul(interaction) {
    const guild = interaction.guild;
    if (!guild) return interaction.channel;

    try {
        const ayarlar = await db.veriyiGetir(guild.id);
        const kayitliKanalId = ayarlar?.itiraf_kanal_id || ayarlar?.itiraf?.kanalId;
        if (kayitliKanalId) {
            const ch = guild.channels.cache?.get(kayitliKanalId) || await guild.channels.fetch(kayitliKanalId).catch(() => null);
            if (ch && ch.isTextBased()) return ch;
        }
    } catch {}

    const bulunan = guild.channels.cache?.find?.(c =>
        c.isTextBased?.() && (c.name.includes('itiraf') || c.name.includes('confession'))
    );
    return bulunan || interaction.channel;
}

async function kanalaAnonimItirafGonder(hedefKanal, { guildId, metin, kime = '', kategori = 'Genel İtiraf', author = null }) {
    arsiviSenkronla();
    const temizMetin = String(metin || '').replace(/[`@#]/g, '').trim();
    const temizKime = String(kime || '').replace(/[`@#]/g, '').trim() || 'Genel / Herkes';
    const temizKategori = String(kategori || 'Genel İtiraf').replace(/[`@#]/g, '').trim();
    const itirafNo = (itirafArsivi[0]?.no || itirafArsivi.length) + 1;

    // Kategoriye göre estetik renk ve emoji (Developer Portal Emojileri)
    let kategoriRenk = '#EC4899';
    let kategoriEmoji = EMOJILER.scribbleheart || EMOJILER.rolepinkheart;

    const katLower = temizKategori.toLowerCase();
    if (katLower.includes('aşk') || katLower.includes('ask') || katLower.includes('hoşlan') || katLower.includes('sevgi')) {
        kategoriRenk = '#F472B6';
        kategoriEmoji = EMOJILER.rolepinkheart || EMOJILER.pinkrubycrownheart;
    } else if (katLower.includes('gece') || katLower.includes('dert') || katLower.includes('hüzün') || katLower.includes('yalnız')) {
        kategoriRenk = '#6366F1';
        kategoriEmoji = EMOJILER.bluedrippingglowingcrown;
    } else if (katLower.includes('sır') || katLower.includes('giz') || katLower.includes('itiraf')) {
        kategoriRenk = '#8B5CF6';
        kategoriEmoji = EMOJILER.purplerubycrownheart;
    } else if (katLower.includes('mizah') || katLower.includes('komik') || katLower.includes('troll') || katLower.includes('eğlence')) {
        kategoriRenk = '#F59E0B';
        kategoriEmoji = EMOJILER.yellowrubycrownheart;
    } else if (katLower.includes('komut')) {
        kategoriRenk = '#10B981';
        kategoriEmoji = EMOJILER.rolesunflower;
    }

    const itirafEmbed = new EmbedBuilder()
        .setColor(kategoriRenk)
        .setTitle(`Anonim İtiraf #${itirafNo}`)
        .setDescription(
            `╭────────────── ${kategoriEmoji || EMOJILER.rolepinkheart} **Anonim Sözler** ──────────────╮\n` +
            `│\n` +
            `> *"${temizMetin}"*\n` +
            `│\n` +
            `╰─────────────────────────────────────────────╯`
        )
        .addFields(
            { name: `${EMOJILER.pin} Kategori`, value: `\`${temizKategori}\``, inline: true },
            { name: `${EMOJILER.hedef || EMOJILER.pin} Muhatap`, value: `\`${temizKime}\``, inline: true },
            { name: `${EMOJILER.saat || EMOJILER.Animated_Loading_3} Zaman`, value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const uniquePostId = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const components = [];
    if (itirafYapilandirma.oylamali === true) {
        const btnEvet = new ButtonBuilder()
            .setCustomId(`itiraf_oy_evet_${uniquePostId}`)
            .setLabel('Katılıyorum (0)')
            .setStyle(ButtonStyle.Success);
        const emEvet = btnEmoji(EMOJILER.yes_yes || EMOJILER.onay);
        if (emEvet) btnEvet.setEmoji(emEvet);

        const btnHayir = new ButtonBuilder()
            .setCustomId(`itiraf_oy_hayir_${uniquePostId}`)
            .setLabel('Katılmıyorum (0)')
            .setStyle(ButtonStyle.Secondary);
        const emHayir = btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret);
        if (emHayir) btnHayir.setEmoji(emHayir);

        components.push(new ActionRowBuilder().addComponents(btnEvet, btnHayir));
    }

    const msg = await hedefKanal.send({
        embeds: [itirafEmbed],
        components
    });

    const kayit = {
        id: `itf_${uniquePostId}`,
        no: itirafNo,
        guildId: String(guildId || hedefKanal.guild?.id || ''),
        channelId: hedefKanal.id,
        messageId: msg.id,
        metin: temizMetin,
        kime: temizKime,
        kategori: temizKategori,
        tarih: Date.now(),
        evetSayisi: 0,
        hayirSayisi: 0,
        author: author ? {
            id: String(author.id || ''),
            username: String(author.username || 'Bilinmiyor'),
            discriminator: String(author.discriminator || '0'),
            tag: String(author.tag || author.username || 'Bilinmiyor'),
            globalName: String(author.globalName || author.displayName || author.username || ''),
            avatar: author.avatar || (author.displayAvatarURL ? author.displayAvatarURL({ extension: 'png', size: 128 }) : null),
            source: author.source || 'Discord Modal'
        } : {
            id: '',
            username: 'Anonim Kullanıcı',
            tag: 'Anonim',
            globalName: 'Anonim',
            avatar: null,
            source: 'Bilinmiyor'
        }
    };

    itirafArsivi.unshift(kayit);
    arsiviKaydet();
    return kayit;
}

module.exports = {
    itirafMetniKuralKontrolu,
    itirafPaneliEmbediOlustur,
    itirafPaneliButonlariOlustur,
    hedefItirafKanaliniBul,
    kanalaAnonimItirafGonder,

    durumVeArsivGetir(guildId = null) {
        arsiviSenkronla();
        const liste = guildId
            ? itirafArsivi.filter(x => !x.guildId || String(x.guildId) === String(guildId))
            : itirafArsivi;
        return {
            config: itirafYapilandirma,
            toplamItiraf: liste.length,
            confessions: liste.slice(0, 150)
        };
    },

    yapilandir(yeniAyar = {}) {
        arsiviSenkronla();
        if (yeniAyar.baslik) itirafYapilandirma.baslik = String(yeniAyar.baslik).trim();
        if (yeniAyar.aciklama) itirafYapilandirma.aciklama = String(yeniAyar.aciklama).trim();
        if (yeniAyar.butonMetni) itirafYapilandirma.butonMetni = String(yeniAyar.butonMetni).trim();
        if (yeniAyar.renk) itirafYapilandirma.renk = String(yeniAyar.renk).trim();
        if (typeof yeniAyar.oylamali === 'boolean') itirafYapilandirma.oylamali = yeniAyar.oylamali;
        arsiviKaydet();
        return itirafYapilandirma;
    },

    async itirafSil(id, client = null) {
        arsiviSenkronla();
        const idx = itirafArsivi.findIndex(x => String(x.id) === String(id));
        if (idx === -1) throw new Error('Silinecek itiraf kaydı bulunamadı.');
        const silinen = itirafArsivi[idx];
        itirafArsivi.splice(idx, 1);
        arsiviKaydet();

        if (client && silinen.guildId && silinen.channelId && silinen.messageId) {
            try {
                const guild = client.guilds?.cache?.get(silinen.guildId);
                const ch = guild?.channels?.cache?.get(silinen.channelId);
                if (ch && ch.messages) {
                    const m = await ch.messages.fetch(silinen.messageId).catch(() => null);
                    if (m) await m.delete().catch(() => null);
                }
            } catch {}
        }
        return true;
    },

    async tumItiraflariSil(guildId = null, client = null) {
        arsiviSenkronla();
        const silinecekler = guildId
            ? itirafArsivi.filter(x => !x.guildId || String(x.guildId) === String(guildId))
            : [...itirafArsivi];

        const toplamSayisi = silinecekler.length;

        // Discord kanallarından mesajları sil
        if (client && silinecekler.length > 0) {
            const kanalMesajHaritasi = new Map();
            for (const item of silinecekler) {
                if (item.channelId && item.messageId) {
                    if (!kanalMesajHaritasi.has(item.channelId)) {
                        kanalMesajHaritasi.set(item.channelId, []);
                    }
                    kanalMesajHaritasi.get(item.channelId).push(item.messageId);
                }
                if (item.messageId) {
                    itirafOylari.delete(item.messageId);
                }
            }

            for (const [channelId, msgIds] of kanalMesajHaritasi.entries()) {
                try {
                    let ch = client.channels?.cache?.get(channelId);
                    if (!ch && client.channels?.fetch) {
                        ch = await client.channels.fetch(channelId).catch(() => null);
                    }
                    if (!ch || !ch.isTextBased()) continue;

                    // 100'lük gruplar halinde bulkDelete dene (14 günden yeni mesajlar için)
                    for (let i = 0; i < msgIds.length; i += 100) {
                        const chunk = msgIds.slice(i, i + 100);
                        let silinemeyenler = chunk;
                        try {
                            if (typeof ch.bulkDelete === 'function') {
                                const deleted = await ch.bulkDelete(chunk, true).catch(() => null);
                                if (deleted && deleted.size > 0) {
                                    silinemeyenler = chunk.filter(id => !deleted.has(id));
                                }
                            }
                        } catch {}
                        // BulkDelete ile silinmeyen eski mesajlar için tek tek fallback
                        for (const mid of silinemeyenler) {
                            try {
                                const m = await ch.messages.fetch(mid).catch(() => null);
                                if (m && typeof m.delete === 'function') {
                                    await m.delete().catch(() => null);
                                }
                            } catch {}
                        }
                    }
                } catch (err) {
                    console.warn('[İtiraf] Toplu mesaj silme hatası:', err.message);
                }
            }
        }

        // Arşivden temizle
        if (guildId) {
            itirafArsivi = itirafArsivi.filter(x => x.guildId && String(x.guildId) !== String(guildId));
        } else {
            itirafArsivi = [];
        }
        arsiviKaydet();

        return {
            success: true,
            silinenSayisi: toplamSayisi
        };
    },

    async mevcutPaneliGuncelle(client, guildId) {
        if (!client || !guildId) return null;
        try {
            const guild = client.guilds?.cache?.get(guildId) || await client.guilds?.fetch?.(guildId).catch(() => null);
            if (!guild) return null;
            const ayarlar = await getDb().veriyiGetir(guildId);
            const chId = ayarlar?.itiraf_kanal_id || ayarlar?.itiraf?.kanalId;
            const ch = chId ? (guild.channels?.cache?.get(chId) || await guild.channels?.fetch?.(chId).catch(() => null)) : null;
            if (!ch || !ch.isTextBased()) return null;

            const msgs = await ch.messages.fetch({ limit: 30 }).catch(() => null);
            if (!msgs) return null;

            const panelMesaji = msgs.find(m =>
                m.author?.id === client.user?.id &&
                m.components?.some(row => row.components?.some(btn => btn.customId === 'itiraf_modal_ac'))
            );

            if (panelMesaji) {
                await panelMesaji.edit({
                    embeds: [itirafPaneliEmbediOlustur(guild)],
                    components: itirafPaneliButonlariOlustur()
                }).catch(() => null);
                return panelMesaji;
            }
        } catch (err) {
            console.warn('[İtiraf] Mevcut panel güncellenemedi:', err.message);
        }
        return null;
    },

    async etkilesimiIsle(interaction) {
        const customId = String(interaction.customId || '');

        // 1. İTİRAF FORMU AÇ
        if (customId === 'itiraf_modal_ac') {
            const guildId = interaction.guild?.id;
            const userId = interaction.user.id;
            if (guildId) {
                const activeDb = getDb();
                const engelli = typeof activeDb?.itirafEngelliMi === 'function'
                    ? await activeDb.itirafEngelliMi(guildId, userId).catch(() => null)
                    : null;
                if (engelli) {
                    const engelTarih = engelli.tarih ? Math.floor(engelli.tarih / 1000) : Math.floor(Date.now() / 1000);
                    return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                        content: `${EMOJILER.ret} **İtiraf Masası Erişiminiz Engellendi!**\n> **Sebep:** ${engelli.sebep || 'Kurallara aykırı itiraf gönderimi'}\n> **Engellenme Zamanı:** <t:${engelTarih}:f> (<t:${engelTarih}:R>)\n> *Bu sunucuda anonim itiraf gönderme hakkınız yönetim tarafından bloke edilmiştir.*`,
                        flags: 64
                    });
                }
            }

            const modal = new ModalBuilder()
                .setCustomId('itiraf_modal_gonder')
                .setTitle('İtiraf Masası (Kurucu Loglu)');

            const kategoriInput = new TextInputBuilder()
                .setCustomId('itiraf_kategori')
                .setLabel('İtiraf Kategorisi')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: Aşk & Hoşlantı, Gece Dertleşmesi, Sır, Mizah...')
                .setValue('Genel İtiraf')
                .setRequired(false)
                .setMaxLength(40);

            const kimeInput = new TextInputBuilder()
                .setCustomId('itiraf_kime')
                .setLabel('Kime Bu Sözler? (Opsiyonel / Rumuz)')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Örn: İsmi E ile başlayan o kişiye / Tüm sunucuya...')
                .setRequired(false)
                .setMaxLength(60);

            const metinInput = new TextInputBuilder()
                .setCustomId('itiraf_metni')
                .setLabel('Ne Anlatmak İstiyorsun? (Kurucu Loglu)')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Kurallara uyunuz. DİKKAT: Yazdığınız her şey Kurucu Ekibi loglarında Discord ID\'nizle kaydedilir!')
                .setRequired(true)
                .setMinLength(5)
                .setMaxLength(1000);

            modal.addComponents(
                new ActionRowBuilder().addComponents(kategoriInput),
                new ActionRowBuilder().addComponents(kimeInput),
                new ActionRowBuilder().addComponents(metinInput)
            );

            return await yanitSozlesmesi.modalGoster(interaction, modal);
        }

        // 2. KURALLAR & GİZLİLİK BİLGİSİ (EPHEMERAL)
        if (customId === 'itiraf_kurallar_bilgi') {
            const kurallarEmbed = new EmbedBuilder()
                .setColor('#F472B6')
                .setTitle(`${EMOJILER.ceza || '⚖️'} Anonim İtiraf Masası — Kurallar & Güvenlik Sözleşmesi`)
                .setDescription(
                    `Yukiora Anonim İtiraf Masası, üyelerimizin içlerini samimiyetle dökebilmesi için kurulmuştur. Ancak kuralların suiistimal edilmesine asla müsamaha gösterilmez.\n\n` +
                    `╭── ${EMOJILER.ret || '🚫'} **Ağır İhlal Sayılan Haller:**\n` +
                    `│ ${EMOJILER.ret || '❌'} **1. Hakaret, Küfür & Tehdit:** Şahsa, ailesine veya sunucu üyelerine yönelik her türlü hakaret ve küfür.\n` +
                    `│ ${EMOJILER.ret || '❌'} **2. İfşa & Kişisel Veri (Doxxing):** Telefon numarası, gerçek ad-soyad, sosyal medya hesabı, fotoğraf vb. ifşa etmek.\n` +
                    `│ ${EMOJILER.ret || '❌'} **3. Cinsel İçerik & Taciz (NSFW):** Cinsel taciz, müstehcen sözler ve rahatsız edici içerikler.\n` +
                    `│ ${EMOJILER.ret || '❌'} **4. Karalama, İftira & Linç:** Bir kişiyi hedef tahtası haline getiren asılsız iddialar.\n` +
                    `│ ${EMOJILER.ret || '❌'} **5. Reklam & Link Paylaşımı:** Sunucu davetleri, reklam linkleri veya spam.\n` +
                    `╰──────────────────────────────\n\n` +
                    `╭── ${EMOJILER.kalkan || '🛡️'} **Gelişmiş Log Sistemi & Yetki Kapsamı:**\n` +
                    `│ ${EMOJILER.bilgi || '🔍'} **Neler Kaydediliyor?** Gönderilen itiraf metni, zamanı ve **gönderen kullanıcının Discord ID ve Kullanıcı Adı**.\n` +
                    `│ 🔐 **Kimler Görebilir?** Loglar normal yetkililere veya üyelere açık DEĞİLDİR. **Sadece Kurucu Ekibi** web panelindeki özel şifreli denetim masası üzerinden inceleyebilir.\n` +
                    `│ ${EMOJILER.simsek || '⚡'} **Yaptırımlar:** Kurallara aykırı itiraf gönderen kullanıcılar hem itiraf sisteminden bloke edilir hem de sunucudan **kalıcı olarak yasaklanır (Ban)**.\n` +
                    `╰──────────────────────────────\n\n` +
                    `> ${EMOJILER.uyari || '⚠️'} **Unutmayın:** Anonimlik bir kalkan veya cezasızlık garantisi değildir. Kurucu ekibi tüm logları denetlemektedir.`
                )
                .setFooter({ text: 'Yukiora Tech' });

            const uId = interaction.user?.id || interaction.author?.id;
            const g = interaction.guild;
            const isDev = uId === '1210571711255412787';
            const isOwner = g && uId === g.ownerId;
            const isAdmin = isDev || isOwner || interaction.member?.permissions?.has?.(PermissionFlagsBits.Administrator) || interaction.member?.permissions?.has?.(PermissionFlagsBits.ManageGuild);

            const components = [];
            if (isAdmin) {
                const btnAdminTemizle = new ButtonBuilder()
                    .setCustomId('itiraf_yonetici_toplu_sil_tikla')
                    .setLabel('Tüm İtirafları Temizle (Yönetici)')
                    .setStyle(ButtonStyle.Danger);
                const emDel = btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret);
                if (emDel) btnAdminTemizle.setEmoji(emDel);
                components.push(new ActionRowBuilder().addComponents(btnAdminTemizle));
            }

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [kurallarEmbed],
                components,
                flags: 64
            });
        }

        // 2.1 YÖNETİCİ TOPLU İTİRAF SİLME TIKLAMASI (EPHEMERAL)
        if (customId === 'itiraf_yonetici_toplu_sil_tikla') {
            const uId = interaction.user?.id || interaction.author?.id;
            const g = interaction.guild;
            const isDev = uId === '1210571711255412787';
            const isOwner = g && uId === g.ownerId;
            const isAdmin = isDev || isOwner || interaction.member?.permissions?.has?.(PermissionFlagsBits.Administrator) || interaction.member?.permissions?.has?.(PermissionFlagsBits.ManageGuild);

            if (!isAdmin) {
                return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Bu işlem için Sunucu Sahibi veya Yönetici yetkisi gereklidir.`,
                    flags: 64
                });
            }

            arsiviSenkronla();
            const liste = g ? itirafArsivi.filter(x => !x.guildId || String(x.guildId) === String(g.id)) : itirafArsivi;
            if (liste.length === 0) {
                return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.bilgi} Sunucuda silinecek herhangi bir itiraf bulunmuyor.`,
                    flags: 64
                });
            }

            const onayEmbed = new EmbedBuilder()
                .setColor('#EF4444')
                .setTitle(`${EMOJILER.uyari || '⚠️'} Tüm İtirafları Kalıcı Olarak Temizle`)
                .setDescription(
                    `Bu sunucuya ait **${liste.length} adet** anonim itirafın tamamı Discord kanalından ve sistem arşivinden kalıcı olarak silinecek.\n\n` +
                    `> **Uyarı:** Bu işlem geri alınamaz!\n` +
                    `Tüm itirafları silmek istediğinizi onaylıyor musunuz?`
                )
                .setFooter({ text: 'Yukiora Tech' });

            const btnEvet = new ButtonBuilder()
                .setCustomId(`itiraf_toplu_sil_onay_${uId}`)
                .setLabel(`Evet, Tümünü Sil (${liste.length})`)
                .setStyle(ButtonStyle.Danger);
            const emTrash = btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret);
            if (emTrash) btnEvet.setEmoji(emTrash);

            const btnIptal = new ButtonBuilder()
                .setCustomId(`itiraf_toplu_sil_iptal_${uId}`)
                .setLabel('Vazgeç / İptal')
                .setStyle(ButtonStyle.Secondary);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                embeds: [onayEmbed],
                components: [new ActionRowBuilder().addComponents(btnEvet, btnIptal)],
                flags: 64
            });
        }

        // 2.2 TOPLU İTİRAF SİLME ONAYLANDI
        if (customId.startsWith('itiraf_toplu_sil_onay_')) {
            const uId = interaction.user?.id || interaction.author?.id;
            const g = interaction.guild;
            const isDev = uId === '1210571711255412787';
            const isOwner = g && uId === g.ownerId;
            const isAdmin = isDev || isOwner || interaction.member?.permissions?.has?.(PermissionFlagsBits.Administrator) || interaction.member?.permissions?.has?.(PermissionFlagsBits.ManageGuild);
            const hedefUserId = customId.replace('itiraf_toplu_sil_onay_', '');

            if (!isAdmin && uId !== hedefUserId) {
                return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} Bu butonu yalnızca işlemi başlatan yönetici kullanabilir!`,
                    flags: 64
                });
            }

            await yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.Animated_Loading_3 || '⏳'} İtiraflar siliniyor, kanallar temizleniyor...`,
                embeds: [],
                components: [],
                flags: 64
            });

            const sonuc = await module.exports.tumItiraflariSil(g?.id, interaction.client);

            const basariEmbed = new EmbedBuilder()
                .setColor('#10B981')
                .setTitle(`${EMOJILER.onay || '✅'} Tüm İtiraflar Başarıyla Temizlendi!`)
                .setDescription(
                    `> ${EMOJILER.onay} **Silinen İtiraf Sayısı:** \`${sonuc.silinenSayisi}\`\n` +
                    `> ${EMOJILER.shield_secure || EMOJILER.kalkan} **İşlemi Yapan Yetkili:** <@${uId}>\n` +
                    `> ${EMOJILER.pin} **Sonuç:** Discord kanallarındaki itiraf mesajları ve sistem arşivindeki loglar tamamen temizlendi.`
                )
                .setTimestamp();

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: '',
                embeds: [basariEmbed],
                components: [],
                flags: 64
            });
        }

        // 2.3 TOPLU İTİRAF SİLME İPTAL EDİLDİ
        if (customId.startsWith('itiraf_toplu_sil_iptal_')) {
            const iptalEmbed = new EmbedBuilder()
                .setColor('#64748B')
                .setTitle('İşlem İptal Edildi')
                .setDescription(`${EMOJILER.bilgi} İtiraf silme işlemi iptal edildi. Hiçbir itiraf silinmedi.`);

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: '',
                embeds: [iptalEmbed],
                components: [],
                flags: 64
            });
        }

        // 3. FORMU GÖNDER VE YAYINLA
        if (interaction.isModalSubmit() && customId === 'itiraf_modal_gonder') {
            const guildId = interaction.guild?.id;
            const userId = interaction.user.id;
            if (guildId) {
                const activeDb = getDb();
                const engelli = typeof activeDb?.itirafEngelliMi === 'function'
                    ? await activeDb.itirafEngelliMi(guildId, userId).catch(() => null)
                    : null;
                if (engelli) {
                    const engelTarih = engelli.tarih ? Math.floor(engelli.tarih / 1000) : Math.floor(Date.now() / 1000);
                    return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                        content: `${EMOJILER.ret} **İtiraf Gönderiminiz Engellendi!**\n> **Sebep:** ${engelli.sebep || 'Kurallara aykırı itiraf gönderimi'}\n> **Engellenme Zamanı:** <t:${engelTarih}:f> (<t:${engelTarih}:R>)\n> *İtirafınız yayınlanmadı.*`,
                        flags: 64
                    });
                }
            }

            const metin = interaction.fields.getTextInputValue('itiraf_metni')?.trim() || '';
            const kuralSonucu = itirafMetniKuralKontrolu(metin);
            if (!kuralSonucu.uygun) {
                return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} **İtirafınız Kurallara Aykırı Olduğu İçin Reddedildi!**\n> **Sebep:** ${kuralSonucu.sebep}\n> *Lütfen kurallara uygun şekilde tekrar deneyin.*`,
                    flags: 64
                });
            }
            let kime = '';
            let kategori = 'Genel İtiraf';
            try {
                kime = interaction.fields.getTextInputValue('itiraf_kime')?.trim() || '';
            } catch {}
            try {
                kategori = interaction.fields.getTextInputValue('itiraf_kategori')?.trim() || 'Genel İtiraf';
            } catch {}

            if (!metin) {
                return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} İtiraf metni boş olamaz!`
                });
            }

            const hedefKanal = await hedefItirafKanaliniBul(interaction);
            if (!hedefKanal || typeof hedefKanal.send !== 'function') {
                return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.ret} İtiraf kanalı bulunamadı veya mesaj gönderme yetkim yok!`
                });
            }

            const author = {
                id: interaction.user.id,
                username: interaction.user.username,
                discriminator: interaction.user.discriminator || '0',
                tag: interaction.user.tag || interaction.user.username,
                globalName: interaction.user.globalName || interaction.user.displayName || interaction.user.username,
                avatar: interaction.user.displayAvatarURL ? interaction.user.displayAvatarURL({ extension: 'png', size: 128 }) : null,
                source: 'Discord Modal'
            };

            await kanalaAnonimItirafGonder(hedefKanal, {
                guildId: interaction.guild?.id,
                metin,
                kime,
                kategori,
                author
            });

            return await yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} İtirafın <#${hedefKanal.id}> kanalına anonim olarak yayınlandı! İçini döktüğün için rahatla, kimse senin yazdığını bilmeyecek.`
            });
        }

        // 4. OYLAMA BUTONLARI
        if (customId.startsWith('itiraf_oy_') || customId.startsWith('itiraf_katil_') || customId.startsWith('itiraf_red_')) {
            const messageId = interaction.message?.id;
            if (!messageId) return;
            const userId = interaction.user.id;
            const oyTuru = (customId.includes('_evet_') || customId.includes('_katil_')) ? 'evet' : 'hayir';

            if (!itirafOylari.has(messageId)) {
                itirafOylari.set(messageId, { evet: new Set(), hayir: new Set() });
            }

            const oylar = itirafOylari.get(messageId);
            if (oyTuru === 'evet') {
                if (oylar.evet.has(userId)) {
                    oylar.evet.delete(userId);
                } else {
                    oylar.evet.add(userId);
                    oylar.hayir.delete(userId);
                }
            } else {
                if (oylar.hayir.has(userId)) {
                    oylar.hayir.delete(userId);
                } else {
                    oylar.hayir.add(userId);
                    oylar.evet.delete(userId);
                }
            }

            // Arşivdeki oy sayılarını da güncelle
            const arsivKayit = itirafArsivi.find(x => x.messageId === messageId);
            if (arsivKayit) {
                arsivKayit.evetSayisi = oylar.evet.size;
                arsivKayit.hayirSayisi = oylar.hayir.size;
                arsiviKaydet();
            }

            const btnEvet = new ButtonBuilder()
                .setCustomId(`itiraf_oy_evet_${messageId}`)
                .setLabel(`Katılıyorum (${oylar.evet.size})`)
                .setStyle(ButtonStyle.Success);
            const emEvet = btnEmoji(EMOJILER.yes_yes || EMOJILER.onay);
            if (emEvet) btnEvet.setEmoji(emEvet);

            const btnHayir = new ButtonBuilder()
                .setCustomId(`itiraf_oy_hayir_${messageId}`)
                .setLabel(`Katılmıyorum (${oylar.hayir.size})`)
                .setStyle(ButtonStyle.Secondary);
            const emHayir = btnEmoji(EMOJILER.Cross_Animated || EMOJILER.ret);
            if (emHayir) btnHayir.setEmoji(emHayir);

            const yeniRow = new ActionRowBuilder().addComponents(btnEvet, btnHayir);

            return await yanitSozlesmesi.kaynakMesajiDuzenle(interaction, { components: [yeniRow] });
        }
    }
};
