const { EmbedBuilder } = require('discord.js');
const { raporla } = require('./hataYoneticisi.js');
const { EMOJILER } = require('./emojiler.js');

const PANEL_GUNCELLEME_ARALIGI = 60_000;
const PANEL_DIPNOTU = 'Yukiora Tech';
const ESKI_PANEL_DIPNOTU = ' Yukiora';
const motorDurumlari = new WeakMap();

function uptimeMetniOlustur(uptimeMs) {
    const toplamDakika = Math.max(0, Math.floor(Number(uptimeMs || 0) / 60_000));
    const gun = Math.floor(toplamDakika / 1_440);
    const saat = Math.floor((toplamDakika % 1_440) / 60);
    const dakika = toplamDakika % 60;
    return `${gun} Gün ${saat} Saat ${dakika} Dakika`;
}

function toplamKullaniciSayisiniGetir(client) {
    return client.guilds.cache.reduce((toplam, guild) => {
        const uyeSayisi = Number(guild.memberCount);
        return toplam + (Number.isSafeInteger(uyeSayisi) && uyeSayisi > 0 ? uyeSayisi : 0);
    }, 0);
}

function panelEmbediniOlustur(client) {
    const ping = Number(client.ws.ping);
    const pingMetni = Number.isFinite(ping) && ping >= 0
        ? `${Math.round(ping)} ms`
        : 'Hesaplanıyor...';
    const toplamKullanici = toplamKullaniciSayisiniGetir(client);
    const toplamSunucu = client.guilds.cache.size;

    return new EmbedBuilder()
        .setColor('#00e676')
        .setTitle(`${EMOJILER.aktif} Canlı Sistem Paneli`)
        .setDescription('Yukiora servisleri aktif ve anlık olarak izleniyor.')
        .addFields(
            { name: `${EMOJILER.mavi_ates} Anlık Gecikme`, value: `**${pingMetni}**`, inline: true },
            { name: `${EMOJILER.uyeler} Toplam Kullanıcı`, value: `**${toplamKullanici.toLocaleString('tr-TR')}**`, inline: true },
            { name: `${EMOJILER.tac_teal} Toplam Sunucu`, value: `**${toplamSunucu.toLocaleString('tr-TR')}**`, inline: true },
            { name: `${EMOJILER.yukleniyor} Aktiflik Süresi`, value: `**${uptimeMetniOlustur(client.uptime)}**`, inline: false }
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();
}

function baslangicEmbediniOlustur() {
    return new EmbedBuilder()
        .setColor('#00c853')
        .setTitle(`${EMOJILER.yukleniyor} Sistem Başlatılıyor...`)
        .setDescription('Canlı veriler hazırlanıyor. Panel en geç 60 saniye içinde güncellenecek.')
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();
}

function canliPanelMesajiMi(mesaj, botId) {
    if (mesaj.author?.id !== botId || mesaj.embeds.length === 0) return false;

    const embed = mesaj.embeds[0];
    const baslik = embed.title || '';
    const aciklama = embed.description || '';
    const dipnot = embed.footer?.text || '';

    if (dipnot === PANEL_DIPNOTU) return true;
    if (baslik.includes('Canlı Sistem Paneli')) return true;
    return dipnot === ESKI_PANEL_DIPNOTU
        && (/Bot Çevrimiçi|Bot Çevrimdışı/.test(baslik) || /canlı durum paneli/i.test(aciklama));
}

async function panelMesajiniGuncelle(client, durum) {
    if (durum.guncelleniyor) return;
    durum.guncelleniyor = true;

    try {
        const yeniEmbed = panelEmbediniOlustur(client);
        try {
            durum.mesaj = await durum.mesaj.edit({ embeds: [yeniEmbed] });
            durum.mesajId = durum.mesaj.id;
        } catch (duzenlemeHatasi) {
            await raporla(duzenlemeHatasi, { client, komutEvent: 'panel:mesaj-duzenle' });
            try {
                durum.mesaj = await durum.kanal.send({ embeds: [yeniEmbed] });
                durum.mesajId = durum.mesaj.id;
            } catch (gondermeHatasi) {
                await raporla(gondermeHatasi, { client, komutEvent: 'panel:mesaj-gonder' });
            }
        }
    } catch (error) {
        await raporla(error, { client, komutEvent: 'panel:guncelle' });
    } finally {
        durum.guncelleniyor = false;
    }
}

async function paneliHazirla(client, kanalId, durum) {
    try {
        const kanal = client.channels?.cache?.get(kanalId) || await client.channels.fetch(kanalId).catch(() => null);
        if (!kanal?.isTextBased() || !kanal.messages || typeof kanal.send !== 'function') {
            return;
        }

        durum.kanal = kanal;
        let gecmisMesajlar = null;
        try {
            gecmisMesajlar = await kanal.messages.fetch({ limit: 10 });
        } catch (gecmisHatasi) {
            await raporla(gecmisHatasi, { client, komutEvent: 'panel:gecmis-oku' });
        }

        durum.mesaj = gecmisMesajlar?.find(mesaj => canliPanelMesajiMi(mesaj, client.user.id)) || null;
        if (!durum.mesaj) {
            durum.mesaj = await kanal.send({ embeds: [baslangicEmbediniOlustur()] });
        }
        durum.mesajId = durum.mesaj.id;

        durum.zamanlayici = setInterval(() => {
            void panelMesajiniGuncelle(client, durum);
        }, PANEL_GUNCELLEME_ARALIGI);
        durum.zamanlayici.unref();
    } catch (error) {
        await raporla(error, { client, komutEvent: 'panel:baslat' });
    }
}

async function baslat(client) {
    const kanalId = process.env.CANLI_PANEL_KANAL_ID;
    if (!kanalId) return;

    const mevcutDurum = motorDurumlari.get(client);
    if (mevcutDurum) return mevcutDurum.baslatmaSozu;

    const durum = {
        kanal: null,
        mesaj: null,
        mesajId: null,
        zamanlayici: null,
        guncelleniyor: false,
        baslatmaSozu: null
    };
    durum.baslatmaSozu = paneliHazirla(client, kanalId, durum);
    motorDurumlari.set(client, durum);
    return durum.baslatmaSozu;
}

module.exports = { baslat };
