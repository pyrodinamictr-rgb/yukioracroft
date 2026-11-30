const yanitSozlesmesi = require('./interactionGuvenligi.js');
const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionFlagsBits,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const db = require('./veritabani.js');
const politika = require('./ticketPolitikasi');
const { guvenliHataYaniti } = require('./interactionGuvenligi.js');
const { EMOJILER } = require('./emojiler.js');

const AZAMI_ACIK_TICKET = 2;
const ACIK_TICKET_DURUMLARI = ['olusturuluyor', 'acik', 'kapatiliyor'];

class TicketLimitiHatasi extends Error {
    constructor() {
        super(`Bir kullanıcı aynı anda en fazla ${AZAMI_ACIK_TICKET} açık ticket oluşturabilir.`);
        this.name = 'TicketLimitiHatasi';
    }
}

function ticketKanalBilgisiniOku(kanal) {
    const topic = typeof kanal?.topic === 'string' ? kanal.topic.trim() : '';
    const guncelFormat = /^(?:elysia|yukiora)-ticket:(\d{16,22}):(\d+):(acik|kapali)$/.exec(topic);

    if (guncelFormat) {
        return {
            sahipId: guncelFormat[1],
            ticketNo: guncelFormat[2],
            durum: guncelFormat[3]
        };
    }

    const eskiKanalAdi = /^(ticket|closed)-(\d+)$/.exec(kanal?.name || '');
    if (/^\d{16,22}$/.test(topic) && eskiKanalAdi) {
        return {
            sahipId: topic,
            ticketNo: eskiKanalAdi[2],
            durum: eskiKanalAdi[1] === 'closed' ? 'kapali' : 'acik'
        };
    }

    return null;
}

function ticketNoBigInt(deger) {
    try {
        const sayi = BigInt(String(deger ?? 0));
        return sayi > 0n ? sayi : 0n;
    } catch {
        return 0n;
    }
}

async function ticketKanalDurumunuGetir(guild) {
    const kanallar = await guild.channels.fetch();
    const ticketKanallari = [];
    let enYuksekTicketNo = 0n;

    for (const kanal of kanallar.values()) {
        if (!kanal || kanal.type !== ChannelType.GuildText) continue;
        const bilgi = ticketKanalBilgisiniOku(kanal);
        if (!bilgi) continue;

        ticketKanallari.push({ kanalId: kanal.id, ...bilgi });
        const ticketNo = ticketNoBigInt(bilgi.ticketNo);
        if (ticketNo > enYuksekTicketNo) enYuksekTicketNo = ticketNo;
    }

    return {
        ticketKanallari,
        tumKanalIdleri: new Set(kanallar.keys()),
        enYuksekTicketNo: enYuksekTicketNo.toString()
    };
}

function acikTicketSayisiniHesapla(veritabaniKayitlari, acikKanalBilgileri) {
    const kayitliKanalIdleri = new Set(
        veritabaniKayitlari.map(kayit => kayit.kanal_id).filter(Boolean)
    );
    const eskiSistemKanallari = acikKanalBilgileri.filter(
        bilgi => !kayitliKanalIdleri.has(bilgi.kanalId)
    );

    return veritabaniKayitlari.length + eskiSistemKanallari.length;
}

async function kullanicininAcikTicketSayisiniGetir(guild, sahipId, kanalDurumu = null) {
    const durum = kanalDurumu || await ticketKanalDurumunuGetir(guild);
    const acikKanalBilgileri = durum.ticketKanallari.filter(
        bilgi => bilgi.sahipId === sahipId && bilgi.durum === 'acik'
    );
    const [kayitlar] = await db.pool.execute(
        `SELECT ticket_no, kanal_id
         FROM ticket_kayitlari
         WHERE guild_id = ? AND sahip_id = ? AND durum IN (?, ?, ?)
           AND (
               durum <> 'olusturuluyor'
               OR kanal_id IS NOT NULL
               OR olusturma_tarihi >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 10 MINUTE)
           )`,
        [guild.id, sahipId, ...ACIK_TICKET_DURUMLARI]
    );
    const gecerliKayitlar = kayitlar.filter(
        kayit => !kayit.kanal_id || durum.tumKanalIdleri.has(kayit.kanal_id)
    );

    return acikTicketSayisiniHesapla(gecerliKayitlar, acikKanalBilgileri);
}

async function ticketRezervasyonuOlustur(guildId, sahipId, konuKodu, kanalDurumu, ayarSnapshot) {
    const acikKanalBilgileri = kanalDurumu.ticketKanallari.filter(
        bilgi => bilgi.sahipId === sahipId && bilgi.durum === 'acik'
    );

    return db.withTransaction(async connection => {
        await connection.execute(
            `INSERT INTO ticket_sayaclari (guild_id, son_ticket_no)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE son_ticket_no = GREATEST(son_ticket_no, VALUES(son_ticket_no))`,
            [guildId, kanalDurumu.enYuksekTicketNo]
        );
        await connection.execute(
            'SELECT son_ticket_no FROM ticket_sayaclari WHERE guild_id = ? FOR UPDATE',
            [guildId]
        );

        await connection.execute(
            `UPDATE ticket_kayitlari
             SET durum = 'basarisiz', kapanma_tarihi = CURRENT_TIMESTAMP
             WHERE guild_id = ? AND sahip_id = ? AND durum = 'olusturuluyor'
               AND kanal_id IS NULL
               AND olusturma_tarihi < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 10 MINUTE)`,
            [guildId, sahipId]
        );

        const [kayitlar] = await connection.execute(
            `SELECT ticket_no, kanal_id
             FROM ticket_kayitlari
             WHERE guild_id = ? AND sahip_id = ? AND durum IN (?, ?, ?)
             FOR UPDATE`,
            [guildId, sahipId, ...ACIK_TICKET_DURUMLARI]
        );
        const gecerliKayitlar = [];

        for (const kayit of kayitlar) {
            if (kayit.kanal_id && !kanalDurumu.tumKanalIdleri.has(kayit.kanal_id)) {
                await connection.execute(
                    `UPDATE ticket_kayitlari
                     SET durum = 'silindi', kapanma_tarihi = COALESCE(kapanma_tarihi, CURRENT_TIMESTAMP)
                     WHERE guild_id = ? AND ticket_no = ?`,
                    [guildId, kayit.ticket_no]
                );
            } else {
                gecerliKayitlar.push(kayit);
            }
        }

        if (acikTicketSayisiniHesapla(gecerliKayitlar, acikKanalBilgileri) >= AZAMI_ACIK_TICKET) {
            throw new TicketLimitiHatasi();
        }

        const [artirim] = await connection.execute(
            'UPDATE ticket_sayaclari SET son_ticket_no = son_ticket_no + 1 WHERE guild_id = ?',
            [guildId]
        );
        if (artirim.affectedRows !== 1) {
            throw new Error('Ticket sayacı atomik olarak artırılamadı.');
        }

        const [sayacSatirlari] = await connection.execute(
            'SELECT son_ticket_no FROM ticket_sayaclari WHERE guild_id = ? FOR UPDATE',
            [guildId]
        );
        const ticketNo = String(sayacSatirlari[0].son_ticket_no);

        await connection.execute(
            `INSERT INTO ticket_kayitlari
                (guild_id, ticket_no, kanal_id, sahip_id, durum, konu_kodu, ayar_snapshot)
             VALUES (?, ?, NULL, ?, 'olusturuluyor', ?, ?)`,
            [guildId, ticketNo, sahipId, konuKodu, JSON.stringify(ayarSnapshot)]
        );

        return ticketNo;
    });
}

async function ticketRezervasyonunuAcikYap(guildId, ticketNo, kanalId, sahipId) {
    return db.withTransaction(async connection => {
        const [sonuc] = await connection.execute(
            `UPDATE ticket_kayitlari
             SET kanal_id = ?, durum = 'acik'
             WHERE guild_id = ? AND ticket_no = ? AND sahip_id = ? AND durum = 'olusturuluyor'`,
            [kanalId, guildId, ticketNo, sahipId]
        );
        if (sonuc.affectedRows !== 1) {
            throw new Error('Ticket rezervasyonu açık duruma geçirilemedi.');
        }
    });
}

async function ticketRezervasyonunuBasarisizYap(guildId, ticketNo, kanalId = null) {
    return db.withTransaction(async connection => {
        await connection.execute(
            `UPDATE ticket_kayitlari
             SET kanal_id = COALESCE(?, kanal_id), durum = 'basarisiz',
                 kapanma_tarihi = COALESCE(kapanma_tarihi, CURRENT_TIMESTAMP)
             WHERE guild_id = ? AND ticket_no = ? AND durum IN ('olusturuluyor', 'acik')`,
            [kanalId, guildId, ticketNo]
        );
    });
}

function ticketKategorileriniGetir(ayarlar) {
    if (Array.isArray(ayarlar.ticket?.kategoriler) && ayarlar.ticket.kategoriler.length > 0) {
        return ayarlar.ticket.kategoriler;
    }

    return [
        {
            label: 'Genel Destek & Çözüm',
            value: 'genel',
            description: 'Genel soru, sorun ve talepleriniz için.'
        },
        {
            label: 'Yetkili Başvurusu',
            value: 'yetkili_basvuru',
            description: 'Yukiora ekibine katılmak ve yetkili olmak için başvurun.'
        }
    ];
}

function izinDegeriniGetir(overwrite, izin) {
    if (!overwrite) return null;
    if (overwrite.allow.has(izin)) return true;
    if (overwrite.deny.has(izin)) return false;
    return null;
}

async function ticketKaydiniGetir(guildId, kanal) {
    const [kayitlar] = await db.pool.execute(
        `SELECT ticket_no, sahip_id, durum, konu_kodu, ayar_snapshot
         FROM ticket_kayitlari
         WHERE guild_id = ? AND kanal_id = ?
         LIMIT 1`,
        [guildId, kanal.id]
    );
    if (kayitlar[0]) {
        return {
            ticketNo: String(kayitlar[0].ticket_no),
            sahipId: kayitlar[0].sahip_id,
            durum: kayitlar[0].durum,
            konuKodu: kayitlar[0].konu_kodu,
            ayarSnapshot: kayitlar[0].ayar_snapshot
        };
    }

    return ticketKanalBilgisiniOku(kanal);
}

async function ticketKapatmayiBaslat(guildId, kanalId, ticketBilgisi) {
    return db.withTransaction(async connection => {
        const [kayitlar] = await connection.execute(
            `SELECT ticket_no, durum
             FROM ticket_kayitlari
             WHERE guild_id = ? AND kanal_id = ?
             FOR UPDATE`,
            [guildId, kanalId]
        );
        const kayit = kayitlar[0];

        if (kayit) {
            if (kayit.durum === 'kapali' || kayit.durum === 'silindi') return 'kapali';
            if (kayit.durum === 'kapatiliyor') return 'kapatiliyor';
            if (!['acik', 'olusturuluyor', 'basarisiz'].includes(kayit.durum)) return 'gecersiz';

            const [sonuc] = await connection.execute(
                `UPDATE ticket_kayitlari
                 SET durum = 'kapatiliyor'
                 WHERE guild_id = ? AND kanal_id = ? AND durum IN ('acik', 'olusturuluyor', 'basarisiz')`,
                [guildId, kanalId]
            );
            return sonuc.affectedRows === 1 ? 'basladi' : 'kapatiliyor';
        }

        await connection.execute(
            `INSERT INTO ticket_sayaclari (guild_id, son_ticket_no)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE son_ticket_no = GREATEST(son_ticket_no, VALUES(son_ticket_no))`,
            [guildId, ticketBilgisi.ticketNo]
        );
        await connection.execute(
            `INSERT INTO ticket_kayitlari
                (guild_id, ticket_no, kanal_id, sahip_id, durum)
             VALUES (?, ?, ?, ?, 'kapatiliyor')`,
            [guildId, ticketBilgisi.ticketNo, kanalId, ticketBilgisi.sahipId]
        );
        return 'basladi';
    });
}

async function ticketKapatmayiTamamla(guildId, kanalId) {
    return db.withTransaction(async connection => {
        const [sonuc] = await connection.execute(
            `UPDATE ticket_kayitlari
             SET durum = 'kapali', kapanma_tarihi = CURRENT_TIMESTAMP
             WHERE guild_id = ? AND kanal_id = ? AND durum = 'kapatiliyor'`,
            [guildId, kanalId]
        );
        if (sonuc.affectedRows !== 1) {
            throw new Error('Ticket kaydı kapalı duruma geçirilemedi.');
        }
    });
}

async function ticketKapatmayiIptalEt(guildId, kanalId) {
    return db.withTransaction(async connection => {
        await connection.execute(
            `UPDATE ticket_kayitlari
             SET durum = 'acik', kapanma_tarihi = NULL
             WHERE guild_id = ? AND kanal_id = ? AND durum = 'kapatiliyor'`,
            [guildId, kanalId]
        );
    });
}

async function acmaButonunuIsle(interaction, sayfa = 0) {
    await yanitSozlesmesi.ackDogrula(interaction);
    const [ayarlar, acikTicketSayisi] = await Promise.all([
        db.veriyiGetir(interaction.guild.id),
        kullanicininAcikTicketSayisiniGetir(interaction.guild, interaction.user.id)
    ]);

    if (acikTicketSayisi >= AZAMI_ACIK_TICKET) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Aynı anda en fazla ${AZAMI_ACIK_TICKET} açık biletiniz olabilir. Mevcut biletlerinizi kapatmadan yeni bir bilet açamazsınız.`,
            components: []
        });
    }

    const kategoriler = ticketKategorileriniGetir(ayarlar);
    sayfa=Math.max(0,Math.min(Number(sayfa)||0,Math.ceil(kategoriler.length/25)-1));
    const secimMenusu = new StringSelectMenuBuilder()
        .setCustomId('ticket_kategori_secim')
        .setPlaceholder('Hangi konuda destek almak istiyorsunuz?')
        .addOptions(kategoriler.slice(sayfa*25,sayfa*25+25).map(kategori => {
            const secenek = {
                label: String(kategori.label).slice(0, 100),
                value: String(kategori.value).slice(0, 70)
            };
            if (kategori.description?.trim()) {
                secenek.description = kategori.description.trim().slice(0, 100);
            }
            return secenek;
        }));

    const components=[new ActionRowBuilder().addComponents(secimMenusu)];
    if(kategoriler.length>25) components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ticket_sayfa_${Math.max(0,sayfa-1)}`).setLabel('Önceki').setStyle(ButtonStyle.Secondary).setDisabled(sayfa===0),
        new ButtonBuilder().setCustomId(`ticket_sayfa_${sayfa+1}`).setLabel('Sonraki').setStyle(ButtonStyle.Secondary).setDisabled((sayfa+1)*25>=kategoriler.length)));
    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content:`Lütfen bir konu başlığı seçin:${kategoriler.length>25?` (Sayfa ${sayfa+1}/${Math.ceil(kategoriler.length/25)})`:''}`,
        components,allowedMentions:politika.SAFE_MENTIONS
    });
}

async function kategoriSeciminiIsle(interaction) {
    const secilen = interaction.values[0];
    if (secilen === 'yetkili_basvuru') {
        const yetkiliBasvuru = require('./yetkiliBasvuruSistemi.js');
        return await yetkiliBasvuru.pozisyonMenusuGonder(interaction);
    }
    if(typeof secilen!=='string' || !politika.CODE.test(secilen)) politika.hata('Geçersiz Ticket kategorisi.');
    const modal = new ModalBuilder()
        .setCustomId(`ticket_modal_${secilen}`)
        .setTitle('Destek Talebi Detayı');
    const sorunInput = new TextInputBuilder()
        .setCustomId('ticket_sorun_metni')
        .setLabel('Sorununuzu detaylıca anlatın:')
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('Yetkililerin size yardımcı olabilmesi için durumu açıklayın...')
        .setMinLength(10)
        .setMaxLength(1000)
        .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(sorunInput));
    return yanitSozlesmesi.modalGoster(interaction, modal);
}

async function ticketOlusturmayiIsle(interaction) {
    await yanitSozlesmesi.ackDogrula(interaction);

    const guild = interaction.guild;
    const ayarlar = await db.veriyiGetir(guild.id);
    const konuKodu = interaction.customId.slice('ticket_modal_'.length);
    const resolved = await politika.kaynaklariDogrula(guild,politika.ticketPolitikasiniCoz(ayarlar,konuKodu));
    if (!resolved.acikKategoriId) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Ticketların açılacağı kategori ayarlanmamış veya artık mevcut değil.`
        });
    }
    await politika.guncelUye(interaction);
    const kategoriAdi=resolved.kategoriAdi;
    const sorunMetni = interaction.fields.getTextInputValue('ticket_sorun_metni');
    if(typeof sorunMetni!=='string' || sorunMetni.length<10 || sorunMetni.length>1000 || !sorunMetni.isWellFormed()) politika.hata('Ticket açıklaması 10–1000 karakter olmalı.');
    const kanalDurumu = await ticketKanalDurumunuGetir(guild);
    const eskiTicketNo = ticketNoBigInt(ayarlar.ticket?.sonTicketNo);
    if (eskiTicketNo > ticketNoBigInt(kanalDurumu.enYuksekTicketNo)) {
        kanalDurumu.enYuksekTicketNo = eskiTicketNo.toString();
    }
    let ticketNo = null;
    let ticketKanal = null;

    try {
        ticketNo = await ticketRezervasyonuOlustur(
            guild.id,
            interaction.user.id,
            konuKodu,
            kanalDurumu,
            resolved
        );

        const botUyesi = guild.members.me || await guild.members.fetchMe();
        const yetkiliRol = resolved.yetkiliRolId ? {id:resolved.yetkiliRolId} : null;
        const izinler = [
            { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
            {
                id: interaction.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks
                ]
            },
            {
                id: botUyesi.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageChannels
                ]
            }
        ];
        if (yetkiliRol) {
            izinler.push({
                id: yetkiliRol.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            });
        }

        ticketKanal = await guild.channels.create({
            name: `ticket-${ticketNo}`,
            type: ChannelType.GuildText,
            parent: resolved.acikKategoriId,
            topic: `yukiora-ticket:${interaction.user.id}:${ticketNo}:acik`,
            permissionOverwrites: izinler,
            reason: `Ticket #${ticketNo} oluşturuldu.`
        });

        await ticketRezervasyonunuAcikYap(guild.id, ticketNo, ticketKanal.id, interaction.user.id);

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`${EMOJILER.ticket_vip} Ticket #${ticketNo}`)
            .setDescription(`Merhaba <@${interaction.user.id}>, yetkililerimiz en kısa sürede sizinle ilgilenecektir.`)
            .addFields(
                { name: `${EMOJILER.ticket_kart} Kategori`, value: String(kategoriAdi).slice(0, 1024), inline: true },
                { name: `${EMOJILER.pin} Kullanıcının Sorunu/Talebi`, value: sorunMetni.slice(0, 1024), inline: false }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();
        const kapatButon = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_kapat')
                .setLabel('Bileti Kapat')
                .setEmoji(EMOJILER.ticket_kapat.id)
                .setStyle(ButtonStyle.Danger)
        );
        const etiketler = [`<@${interaction.user.id}>`];
        if (yetkiliRol) etiketler.push(`<@&${yetkiliRol.id}>`);

        try { await ticketKanal.send({
            content: etiketler.join(' | '),
            embeds: [embed],
            components: [kapatButon],
            allowedMentions: {
                ...politika.SAFE_MENTIONS,
                users: [interaction.user.id],
                roles: yetkiliRol ? [yetkiliRol.id] : []
            }
        }); } catch {
            // The channel and DB record are already open. Notification failure must not undo them.
            console.warn('[Ticket]',{code:'INITIAL_NOTIFICATION_FAILED',guildId:guild.id,ticketNo});
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.onay} Talebiniz başarıyla oluşturuldu: <#${ticketKanal.id}>`
        });
    } catch (error) {
        if (error instanceof TicketLimitiHatasi) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Aynı anda en fazla ${AZAMI_ACIK_TICKET} açık biletiniz olabilir. Mevcut biletlerinizi kapatmadan yeni bir bilet açamazsınız.`
            });
        }

        console.error('[Ticket] Ticket oluşturulamadı:', error);
        if (ticketKanal) {
            try {
                await ticketKanal.delete('Başarısız ticket oluşturma işlemi geri alındı.');
            } catch (silmeHatasi) {
                console.error('[Ticket] Başarısız oluşturulan kanal silinemedi:', silmeHatasi);
            }
        }
        if (ticketNo) {
            try {
                await ticketRezervasyonunuBasarisizYap(guild.id, ticketNo, ticketKanal?.id || null);
            } catch (veritabaniHatasi) {
                console.error('[Ticket] Başarısız ticket rezervasyonu geri alınamadı:', veritabaniHatasi);
            }
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Ticket oluşturulamadı. Bot yetkilerini ve ticket kategori ayarlarını kontrol edin.`
        });
    }
}

async function ticketKapatmayiIsle(interaction) {
    await yanitSozlesmesi.ackDogrula(interaction);

    const guildId = interaction.guild.id;
    const ayarlar = await db.veriyiGetir(guildId);
    const ticketBilgisi = await ticketKaydiniGetir(guildId, interaction.channel);
    if (!ticketBilgisi) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu kanal geçerli bir ticket kanalı değil.` });
    }

    const resolved=await politika.kayitPolitikasiniCoz(interaction.guild,ayarlar,ticketBilgisi);
    const member=await politika.guncelUye(interaction);
    const yetkiliMi=politika.destekYetkisiVar(member,resolved);
    const kendiTicketiMi = interaction.user.id === ticketBilgisi.sahipId;
    if (!yetkiliMi && !(kendiTicketiMi && resolved.kullaniciKapatabilir)) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu bileti kapatma yetkiniz yok.` });
    }
    const kapaliKategori=resolved.kapaliKategoriId ? {id:resolved.kapaliKategoriId} : null;
    if (!kapaliKategori) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Kapalı ticket arşiv kategorisi ayarlanmamış veya artık mevcut değil.`
        });
    }

    const baslatmaDurumu = await ticketKapatmayiBaslat(guildId, interaction.channel.id, ticketBilgisi);
    if (baslatmaDurumu === 'kapali') {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu bilet zaten kapatılmış.` });
    }
    if (baslatmaDurumu !== 'basladi') {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu bilet için başka bir kapatma işlemi devam ediyor.` });
    }

    const kanal = interaction.channel;
    const eskiDurum = {
        ad: kanal.name,
        parentId: kanal.parentId,
        topic: kanal.topic
    };
    const sahipOverwrite = kanal.permissionOverwrites?.cache?.get(ticketBilgisi.sahipId);
    const eskiIzinler = {
        ViewChannel: izinDegeriniGetir(sahipOverwrite, PermissionFlagsBits.ViewChannel),
        SendMessages: izinDegeriniGetir(sahipOverwrite, PermissionFlagsBits.SendMessages),
        ReadMessageHistory: izinDegeriniGetir(sahipOverwrite, PermissionFlagsBits.ReadMessageHistory)
    };

    try {
        await kanal.setParent(kapaliKategori.id, {
            lockPermissions: false,
            reason: `Ticket #${ticketBilgisi.ticketNo} kapatıldı.`
        });
        await kanal.setName(`closed-${ticketBilgisi.ticketNo}`, `Ticket #${ticketBilgisi.ticketNo} kapatıldı.`);
        await kanal.setTopic(
            `yukiora-ticket:${ticketBilgisi.sahipId}:${ticketBilgisi.ticketNo}:kapali`,
            `Ticket #${ticketBilgisi.ticketNo} kapatıldı.`
        );
        await kanal.permissionOverwrites.edit(
            ticketBilgisi.sahipId,
            {
                ViewChannel: false,
                SendMessages: false,
                ReadMessageHistory: false
            },
            `Ticket #${ticketBilgisi.ticketNo} sahibi arşivden çıkarıldı.`
        ).catch(err => {
            console.warn(`[Ticket] Üye izinleri güncellenemedi (${ticketBilgisi.sahipId}):`, err.message);
        });
        await ticketKapatmayiTamamla(guildId, kanal.id);
    } catch (error) {
        console.error('[Ticket] Ticket arşivlenemedi:', error);

        try {
            if (eskiDurum.parentId) {
                await kanal.setParent(eskiDurum.parentId, { lockPermissions: false });
            }
            if (kanal.name !== eskiDurum.ad) await kanal.setName(eskiDurum.ad);
            if (kanal.topic !== eskiDurum.topic) await kanal.setTopic(eskiDurum.topic);
            await kanal.permissionOverwrites.edit(ticketBilgisi.sahipId, eskiIzinler);
        } catch (geriAlmaHatasi) {
            console.error('[Ticket] Kanal arşivleme işlemi geri alınamadı:', geriAlmaHatasi);
        }

        try {
            await ticketKapatmayiIptalEt(guildId, kanal.id);
        } catch (veritabaniHatasi) {
            console.error('[Ticket] Kapatma veritabanı kaydı geri alınamadı:', veritabaniHatasi);
        }

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Bilet arşivlenemedi. Botun kategori ve kanal yönetim yetkilerini kontrol edin.`
        });
    }

    const silEmbed = new EmbedBuilder()
        .setColor('#ed4245')
        .setTitle(`${EMOJILER.ticket_arsiv} Ticket #${ticketBilgisi.ticketNo} Arşivlendi`)
        .setDescription(`Bu bilet <@${interaction.user.id}> tarafından kapatıldı ve arşive taşındı.\n\n${EMOJILER.nokta_beyaz} Biletin tüm mesaj geçmişi ve görselleri HTML transkripti olarak ekte yer almaktadır.`)
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();
    const silButon = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('ticket_tamamen_sil')
            .setLabel('Arşivi Kalıcı Olarak Sil')
            .setEmoji(EMOJILER.ticket_close.id)
            .setStyle(ButtonStyle.Secondary)
    );

    let dosyaEkleri = [];
    try {
        const TicketTranskript = require('./ticketTranskript.js');
        const transkriptDosyasi = await TicketTranskript.htmlTranskriptUret(kanal, ticketBilgisi, interaction.user);
        if (transkriptDosyasi) dosyaEkleri.push(transkriptDosyasi);
    } catch (transkriptHatasi) {
        console.warn('[Ticket] Transkript oluşturulamadı:', transkriptHatasi.message);
    }

    try {
        await kanal.send({
            embeds: [silEmbed],
            components: [silButon],
            files: dosyaEkleri,
            allowedMentions: { parse: [] }
        });
    } catch (mesajHatasi) {
        console.error('[Ticket] Arşiv bilgilendirme mesajı gönderilemedi:', mesajHatasi);
    }

    // Transkripti ve bilet kapanış bildirimini ayarlanmış Bilet Log Kanalına gönder
    try {
        const ayarlar = await db.veriyiGetir(guildId);
        const logKanalId = ayarlar.ticket_log_kanal || ayarlar.ticket?.logKanalId;
        if (logKanalId) {
            const logKanal = interaction.guild.channels.cache.get(logKanalId) 
                || await interaction.guild.channels.fetch(logKanalId).catch(() => null);
            if (logKanal && logKanal.isTextBased()) {
                const logEmbed = new EmbedBuilder()
                    .setColor('#f59e0b')
                    .setTitle(`${EMOJILER.log_mesaj || EMOJILER.pin} Ticket Transkripti: #${ticketBilgisi.ticketNo}`)
                    .setDescription([
                        `• **Bilet Sahibi:** <@${ticketBilgisi.sahipId}> (\`${ticketBilgisi.sahipId}\`)`,
                        `• **Kapatan Yetkili:** <@${interaction.user.id}>`,
                        `• **Konu:** \`${ticketBilgisi.durum || 'Destek'}\``,
                        `• **Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`,
                        '\n*Detaylı HTML transkript ve mesaj dökümü ekte yer almaktadır.*'
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                await logKanal.send({
                    embeds: [logEmbed],
                    files: dosyaEkleri,
                    allowedMentions: { parse: [] }
                });
            }
        }
    } catch (logHatasi) {
        console.warn('[Ticket Log] Transkript log kanalına iletilemedi:', logHatasi.message);
    }

    // Yetkili Performans Kotası & Memnuniyet Anketi
    try {
        const yetkiliKota = require('./yetkiliKotaMotoru.js');
        if (yetkiliKota.yetkiliMi(interaction.member)) {
            void yetkiliKota.yetkiliTicketEkle(guildId, interaction.user.id);
        }

        const biletSahibiId = ticketBilgisi.sahipId;
        const yetkiliId = interaction.user.id;
        if (biletSahibiId && biletSahibiId !== yetkiliId) {
            const biletSahibi = await interaction.guild.members.fetch(biletSahibiId).catch(() => null);
            if (biletSahibi) {
                const anketEmbed = new EmbedBuilder()
                    .setColor(0xF1C40F)
                    .setTitle(`${EMOJILER.yildiz || '⭐'} Destek Deneyiminizi Değerlendirin! (#${ticketBilgisi.ticketNo})`)
                    .setDescription([
                        `Merhaba <@${biletSahibiId}>,`,
                        `**${interaction.guild.name}** sunucusundaki destek talebiniz yetkilimiz <@${yetkiliId}> tarafından sonuçlandırıldı.`,
                        `\nAldığınız destek hizmetini **1 ile 5 yıldız** arasında puanlayarak bize bildirebilirsiniz:`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech • Memnuniyet Anketi' })
                    .setTimestamp();

                const anketRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`ticket_puan:1:${yetkiliId}:${ticketBilgisi.ticketNo}`).setLabel('1 ⭐').setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId(`ticket_puan:2:${yetkiliId}:${ticketBilgisi.ticketNo}`).setLabel('2 ⭐').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId(`ticket_puan:3:${yetkiliId}:${ticketBilgisi.ticketNo}`).setLabel('3 ⭐').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId(`ticket_puan:4:${yetkiliId}:${ticketBilgisi.ticketNo}`).setLabel('4 ⭐').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId(`ticket_puan:5:${yetkiliId}:${ticketBilgisi.ticketNo}`).setLabel('5 ⭐ (Harika)').setStyle(ButtonStyle.Success)
                );

                await biletSahibi.send({
                    embeds: [anketEmbed],
                    components: [anketRow],
                    files: dosyaEkleri.length > 0 ? dosyaEkleri : []
                }).catch(() => null);
            }
        }
    } catch (anketErr) {
        console.warn('[Ticket] Memnuniyet anketi iletilemedi:', anketErr.message);
    }

    return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} Ticket #${ticketBilgisi.ticketNo} arşivlendi.` });
}

async function ticketSilmeIsleminiIsle(interaction) {
    await yanitSozlesmesi.ackDogrula(interaction);
    const guildId = interaction.guild.id;
    const kanalId = interaction.channel.id;
    const ayarlar=await db.veriyiGetir(guildId);
    const ticketBilgisi=await ticketKaydiniGetir(guildId,interaction.channel);
    if(!ticketBilgisi) return yanitSozlesmesi.yanitiDuzenle(interaction,{content:`${EMOJILER.ret} Bu kanal geçerli bir ticket kanalı değil.`});
    const resolved=await politika.kayitPolitikasiniCoz(interaction.guild,ayarlar,ticketBilgisi);
    const member=await politika.guncelUye(interaction);
    if(!politika.destekYetkisiVar(member,resolved)) return yanitSozlesmesi.yanitiDuzenle(interaction,{
        content:`${EMOJILER.ret} Bu arşivi silmek için Ticket sorumlu rolü veya Kanalları Yönet yetkisi gerekiyor.`
    });
    const silmeyeHazir = await db.withTransaction(async connection => {
        const [sonuc] = await connection.execute(
            `UPDATE ticket_kayitlari
             SET durum = 'siliniyor'
             WHERE guild_id = ? AND kanal_id = ? AND durum = 'kapali'`,
            [guildId, kanalId]
        );
        return sonuc.affectedRows === 1;
    });
    if (!silmeyeHazir) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Bu ticket arşivi zaten silinmiş veya kapalı değil.` });
    }

    await yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ticket_close} Ticket arşivi siliniyor...` });
    try {
        await interaction.channel.delete(`Ticket arşivi ${interaction.user.tag} tarafından silindi.`);
    } catch (error) {
        console.error('[Ticket] Ticket arşivi silinemedi:', error);
        try {
            await db.withTransaction(async connection => {
                await connection.execute(
                    `UPDATE ticket_kayitlari
                     SET durum = 'kapali'
                     WHERE guild_id = ? AND kanal_id = ? AND durum = 'siliniyor'`,
                    [guildId, kanalId]
                );
            });
        } catch (veritabaniHatasi) {
            console.error('[Ticket] Arşiv silme kaydı geri alınamadı:', veritabaniHatasi);
        }
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Ticket arşivi silinemedi. Botun Kanal Yönetimi yetkisini kontrol edin.`
        });
    }

    try {
        await db.withTransaction(async connection => {
            const [sonuc] = await connection.execute(
                `UPDATE ticket_kayitlari
                 SET durum = 'silindi'
                 WHERE guild_id = ? AND kanal_id = ? AND durum = 'siliniyor'`,
                [guildId, kanalId]
            );
            if (sonuc.affectedRows !== 1) {
                throw new Error('Silinen ticket arşivinin veritabanı kaydı güncellenemedi.');
            }
        });
    } catch (veritabaniHatasi) {
        console.error('[Ticket] Silinen arşiv veritabanında tamamlanamadı:', veritabaniHatasi);
    }
}

async function ticketPuanlamayiIsle(interaction) {
    const parts = interaction.customId.split(':');
    const puan = Number(parts[1]) || 5;
    const yetkiliId = parts[2];
    const ticketNo = parts[3] || '0';
    const guildId = interaction.guildId || interaction.guild?.id || '1524712653606490223';

    try {
        const yetkiliKota = require('./yetkiliKotaMotoru.js');
        await yetkiliKota.yetkiliPuanEkle(guildId, yetkiliId, puan);
    } catch {}

    const yildizMetni = '⭐'.repeat(puan);
    const tesekkurEmbed = new EmbedBuilder()
        .setColor(0x2ECC71)
        .setTitle(`${EMOJILER.onay || '✅'} Değerlendirmeniz Kaydedildi!`)
        .setDescription([
            `**Ticket #${ticketNo}** için yetkilimize verdiğiniz puan: **${yildizMetni} (${puan}/5)**`,
            `Geri bildiriminiz başarıyla iletildi. Bizi tercih ettiğiniz için teşekkür ederiz!`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech • Müşteri Memnuniyeti' })
        .setTimestamp();

    if (interaction.deferred || interaction.replied) {
        return await interaction.editReply({ embeds: [tesekkurEmbed], components: [] }).catch(() => {});
    }
    return await interaction.update({ embeds: [tesekkurEmbed], components: [] }).catch(async () => {
        await interaction.reply({ embeds: [tesekkurEmbed], flags: 64 }).catch(() => {});
    });
}

module.exports = {
    async isle(interaction) {
        try {
            if (interaction.customId.startsWith('ticket_puan:')) {
                return await ticketPuanlamayiIsle(interaction);
            }
            if (interaction.customId === 'ticket_ac_buton') {
                return await acmaButonunuIsle(interaction);
            }
            if (/^ticket_sayfa_\d+$/.test(interaction.customId)) return await acmaButonunuIsle(interaction,Number(interaction.customId.slice('ticket_sayfa_'.length)));
            if (interaction.customId === 'ticket_kategori_secim') {
                return await kategoriSeciminiIsle(interaction);
            }
            if (interaction.customId.startsWith('ticket_modal_')) {
                return await ticketOlusturmayiIsle(interaction);
            }
            if (interaction.customId === 'ticket_kapat') {
                return await ticketKapatmayiIsle(interaction);
            }
            if (interaction.customId === 'ticket_tamamen_sil') {
                return await ticketSilmeIsleminiIsle(interaction);
            }
        } catch (error) {
            if(error instanceof politika.TicketPolitikaHatasi) return guvenliHataYaniti(interaction,error.message);
            console.warn('[Ticket]',{code:'OPERATION_FAILED',interactionId:interaction.id});
            return guvenliHataYaniti(interaction, `${EMOJILER.ret} Ticket işlemi tamamlanamadı. Lütfen daha sonra tekrar deneyin.`);
        }
    }
};
