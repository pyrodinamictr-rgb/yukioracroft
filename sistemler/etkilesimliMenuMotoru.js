const yanitSozlesmesi = require('./interactionGuvenligi.js');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType,
    EmbedBuilder,
    ModalBuilder,
    PermissionsBitField,
    RoleSelectMenuBuilder,
    StringSelectMenuBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const db = require('./veritabani.js');
const { modulYetkisiVar, erisimRedMesaji } = require('./yonetimYetkisi.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');

const TASLAK_SURESI = 30 * 60 * 1000;
const AZAMI_ROL = 25;
const VARSAYILAN_RENK = '#8b5cf6';
const YAYIN_MENU_DESENI = /^rmenu_(\d{1,20})$/;

const taslaklar = new Map();
const etkilesimliMenuCache = new Map();
const rolIslemKilitleri = new Set();
let temizlikBaslatildi = false;

function gorselUrlDogrula(deger) {
    const url = new URL(String(deger || '').trim());
    if (url.protocol !== 'https:' || url.username || url.password) {
        throw new Error('Yalnızca kimlik bilgisi içermeyen HTTPS bağlantıları kabul edilir.');
    }
    return url;
}

function taslakAnahtari(interaction) {
    return `${interaction.guildId}:${interaction.user.id}`;
}

function taslagiGetir(interaction) {
    const anahtar = taslakAnahtari(interaction);
    const taslak = taslaklar.get(anahtar);
    if (!taslak) return null;
    if (Date.now() - taslak.guncellenmeZamani > TASLAK_SURESI) {
        taslaklar.delete(anahtar);
        return null;
    }
    return taslak;
}

function taslagiKaydet(interaction, taslak) {
    taslak.guncellenmeZamani = Date.now();
    taslaklar.set(taslakAnahtari(interaction), taslak);
    return taslak;
}

function taslaklariTemizlemeyiBaslat() {
    if (temizlikBaslatildi) return;
    temizlikBaslatildi = true;
    setInterval(() => {
        const simdi = Date.now();
        for (const [anahtar, taslak] of taslaklar) {
            if (simdi - taslak.guncellenmeZamani > TASLAK_SURESI) taslaklar.delete(anahtar);
        }
    }, 10 * 60 * 1000).unref();
}

function jsonOku(deger, varsayilan = []) {
    if (Array.isArray(deger)) return deger;
    if (deger && typeof deger === 'object' && !Buffer.isBuffer(deger)) return deger;
    try {
        return JSON.parse(Buffer.isBuffer(deger) ? deger.toString('utf8') : String(deger));
    } catch {
        return varsayilan;
    }
}

function menuKaydiniNormalizeEt(kayit) {
    const secenekler = jsonOku(kayit.secenekler, []);
    return {
        id: String(kayit.id),
        guildId: String(kayit.guild_id),
        mesajId: kayit.mesaj_id ? String(kayit.mesaj_id) : null,
        kanalId: String(kayit.kanal_id),
        minSeviye: Math.max(0, Number.parseInt(kayit.min_seviye, 10) || 0),
        secenekler: Array.isArray(secenekler)
            ? secenekler.slice(0, AZAMI_ROL).map(secenek => ({
                roleId: String(secenek.role_id || secenek.roleId || ''),
                label: String(secenek.label || secenek.isim || 'Rol').slice(0, 100)
            })).filter(secenek => /^\d{16,22}$/.test(secenek.roleId))
            : []
    };
}

async function cacheYukle() {
    const [kayitlar] = await db.pool.query(
        'SELECT id, guild_id, mesaj_id, kanal_id, min_seviye, secenekler FROM etkilesimli_menuler'
    );
    etkilesimliMenuCache.clear();
    for (const kayit of kayitlar) {
        const menu = menuKaydiniNormalizeEt(kayit);
        etkilesimliMenuCache.set(menu.id, menu);
    }
    return etkilesimliMenuCache.size;
}

async function baslat() {
    const menuSayisi = await cacheYukle();
    taslaklariTemizlemeyiBaslat();
    return menuSayisi;
}

async function menuKaydiniGetir(id) {
    const cacheKaydi = etkilesimliMenuCache.get(String(id));
    if (cacheKaydi) return cacheKaydi;

    const [kayitlar] = await db.pool.execute(
        'SELECT id, guild_id, mesaj_id, kanal_id, min_seviye, secenekler FROM etkilesimli_menuler WHERE id = ? LIMIT 1',
        [id]
    );
    if (!kayitlar[0]) return null;

    const menu = menuKaydiniNormalizeEt(kayitlar[0]);
    etkilesimliMenuCache.set(menu.id, menu);
    return menu;
}

function inputOlustur(id, etiket, stil, zorunlu, azamiUzunluk, deger = '', yerTutucu = '') {
    const input = new TextInputBuilder()
        .setCustomId(id)
        .setLabel(etiket)
        .setStyle(stil)
        .setRequired(zorunlu)
        .setMaxLength(azamiUzunluk);
    if (deger) input.setValue(String(deger).slice(0, azamiUzunluk));
    if (yerTutucu) input.setPlaceholder(yerTutucu);
    return input;
}

function tasarimModaliniOlustur(taslak = null) {
    return new ModalBuilder()
        .setCustomId('rmenu_builder_tasarim_modal')
        .setTitle('Etkileşimli Rol Menüsü Tasarımı')
        .addComponents(
            new ActionRowBuilder().addComponents(inputOlustur(
                'rmenu_baslik', 'Embed başlığı', TextInputStyle.Short, true, 256, taslak?.baslik
            )),
            new ActionRowBuilder().addComponents(inputOlustur(
                'rmenu_aciklama', 'Embed açıklaması', TextInputStyle.Paragraph, true, 4000, taslak?.aciklama
            )),
            new ActionRowBuilder().addComponents(inputOlustur(
                'rmenu_renk', 'Renk (HEX)', TextInputStyle.Short, false, 7, taslak?.renk || VARSAYILAN_RENK, '#8b5cf6'
            )),
            new ActionRowBuilder().addComponents(inputOlustur(
                'rmenu_banner', 'Banner URL (isteğe bağlı)', TextInputStyle.Short, false, 2048, taslak?.bannerUrl, 'https://.../banner.png'
            ))
        );
}

function seviyeModaliniOlustur(taslak) {
    return new ModalBuilder()
        .setCustomId('rmenu_builder_seviye_modal')
        .setTitle('Rol Menüsü Seviye Şartı')
        .addComponents(new ActionRowBuilder().addComponents(inputOlustur(
            'rmenu_min_seviye', 'Gerekli minimum seviye', TextInputStyle.Short, true, 5,
            String(taslak.minSeviye), '0'
        )));
}

function tasarimEmbediniOlustur(taslak, panelBilgisi = false) {
    const embed = new EmbedBuilder()
        .setColor(taslak.renk)
        .setTitle(taslak.baslik)
        .setDescription(taslak.aciklama);

    if (taslak.bannerUrl) embed.setImage(taslak.bannerUrl);

    if (panelBilgisi) {
        const rolListesi = taslak.roller.length
            ? taslak.roller.map(rol => `<@&${rol.roleId}>`).join(', ').slice(0, 1024)
            : 'Henüz rol seçilmedi.';
        embed.addFields(
            { name: 'Minimum seviye', value: String(taslak.minSeviye), inline: true },
            { name: `Listelenecek roller (${taslak.roller.length}/${AZAMI_ROL})`, value: rolListesi }
        );
        embed.setFooter({ text: 'Yukiora Tech' });
    } else {
        embed.setFooter({ text: 'Yukiora Tech' });
    }
    return embed;
}

function panelVerisiniOlustur(taslak, ekMesaj = '') {
    const kanalSecimi = new ChannelSelectMenuBuilder()
        .setCustomId('rmenu_builder_kanal')
        .setPlaceholder('Menünün yayınlanacağı kanalı seçin...')
        .setMinValues(1)
        .setMaxValues(1)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);

    const rolSecimi = new RoleSelectMenuBuilder()
        .setCustomId('rmenu_builder_roller')
        .setPlaceholder('Menüde listelenecek rolleri seçin...')
        .setMinValues(1)
        .setMaxValues(AZAMI_ROL);

    const ayarButonlari = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rmenu_builder_tasarim_ac')
            .setLabel('Tasarımı Düzenle')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('rmenu_builder_seviye_ac')
            .setLabel(`Seviye: ${taslak.minSeviye}`)
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId('rmenu_builder_yayinla')
            .setLabel('Menüyü Yayınla')
            .setStyle(ButtonStyle.Success)
            .setDisabled(taslak.roller.length === 0),
        new ButtonBuilder()
            .setCustomId('rmenu_builder_iptal')
            .setLabel('İptal')
            .setStyle(ButtonStyle.Danger)
    );

    const uyari = ekMesaj || taslak.uyari || '';
    taslak.uyari = '';
    return {
        content: [
            `Menü <#${taslak.kanalId}> kanalına yayınlanacak. Minimum seviyeyi belirleyip en fazla ${AZAMI_ROL} rol seçin.`,
            uyari
        ].filter(Boolean).join('\n'),
        embeds: [tasarimEmbediniOlustur(taslak, true)],
        components: [
            new ActionRowBuilder().addComponents(kanalSecimi),
            new ActionRowBuilder().addComponents(rolSecimi),
            ayarButonlari
        ],
        allowedMentions: { parse: [] }
    };
}

async function paneliGuncelle(interaction, taslak, ekMesaj = '') {
    const veri = panelVerisiniOlustur(taslak, ekMesaj);
    if (interaction.isModalSubmit()) {
        if (interaction.message) {
            await yanitSozlesmesi.ackDogrula(interaction);
            return yanitSozlesmesi.yanitiDuzenle(interaction, veri);
        }
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { ...veri, flags: 64 });
    }
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, veri);
}

async function olusturucuAc(interaction) {
    taslaklariTemizlemeyiBaslat();
    return yanitSozlesmesi.modalGoster(interaction, tasarimModaliniOlustur(taslagiGetir(interaction)));
}

async function panelMesajiniGuncelle(interaction, veri) {
    if (interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, veri);
    return yanitSozlesmesi.guvenliMesajGuncelle(interaction, veri);
}

async function paneliGoster(interaction, bildirim = '') {
    const [sayim] = await db.pool.execute(
        'SELECT COUNT(*) AS toplam FROM etkilesimli_menuler WHERE guild_id = ?',
        [interaction.guildId]
    );
    const toplam = Number(sayim[0]?.toplam) || 0;
    const embed = new EmbedBuilder()
        .setColor(VARSAYILAN_RENK)
        .setTitle(`${EMOJILER.kutu} Etkileşimli Menü Yönetimi`)
        .setDescription(
            `${bildirim ? `${bildirim}\n\n` : ''}` +
            'Embed tasarımını, bannerı, yayın kanalını, rol seçeneklerini ve minimum seviye şartını bu merkezden yönetin. ' +
            'Yayımlanan menüler üyelerin seçtikleri rolü almalarını veya bırakmalarını sağlar.\n\n' +
            `**Kayıtlı menü:** ${toplam}`
        )
        .setFooter({ text: 'Yukiora Tech' });
    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('rmenu_panel_yeni').setLabel('Yeni Menü Kur').setEmoji(btnEmoji(EMOJILER.onay)).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('rmenu_panel_liste').setLabel('Menüleri Listele / Sil').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('ayar_ana_menuye_don').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
    );
    return panelMesajiniGuncelle(interaction, {
        content: '',
        embeds: [embed],
        components: [butonlar],
        allowedMentions: { parse: [] }
    });
}

async function listePaneliniGoster(interaction) {
    const [kayitlar] = await db.pool.execute(
        `SELECT id, mesaj_id, kanal_id, min_seviye, secenekler
         FROM etkilesimli_menuler
         WHERE guild_id = ?
         ORDER BY id DESC
         LIMIT 25`,
        [interaction.guildId]
    );
    const satirlar = kayitlar.map(kayit => {
        const secenekler = jsonOku(kayit.secenekler, []);
        const baglanti = kayit.mesaj_id
            ? `[mesaja git](https://discord.com/channels/${interaction.guildId}/${kayit.kanal_id}/${kayit.mesaj_id})`
            : 'mesaj bekleniyor';
        return `**#${kayit.id}** • <#${kayit.kanal_id}> • seviye ${kayit.min_seviye} • ${Array.isArray(secenekler) ? secenekler.length : 0} rol • ${baglanti}`;
    });
    const embed = new EmbedBuilder()
        .setColor(VARSAYILAN_RENK)
        .setTitle('Etkileşimli Rol Menüleri')
        .setDescription(satirlar.length ? satirlar.join('\n').slice(0, 4000) : 'Bu sunucuda henüz etkileşimli rol menüsü yok.');
    const components = [];
    if (kayitlar.length) {
        components.push(new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('rmenu_panel_sil_secim')
                .setPlaceholder('Silinecek menüyü seçin...')
                .addOptions(kayitlar.map(kayit => ({
                    label: `Menü #${kayit.id}`,
                    description: `Kanal: ${kayit.kanal_id} • Minimum seviye: ${kayit.min_seviye}`.slice(0, 100),
                    value: String(kayit.id)
                })))
        ));
    }
    components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('rmenu_panel_ana').setLabel('Menü Merkezine Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
    ));
    return panelMesajiniGuncelle(interaction, {
        content: '',
        embeds: [embed],
        components,
        allowedMentions: { parse: [] }
    });
}

async function silmeOnayiGoster(interaction, id) {
    const [kayitlar] = await db.pool.execute(
        'SELECT id, mesaj_id, kanal_id, min_seviye FROM etkilesimli_menuler WHERE id = ? AND guild_id = ? LIMIT 1',
        [id, interaction.guildId]
    );
    const kayit = kayitlar[0];
    if (!kayit) return paneliGoster(interaction, `${EMOJILER.uyari} Seçilen menü artık bulunmuyor.`);

    const embed = new EmbedBuilder()
        .setColor('#ef4444')
        .setTitle(`Menü #${kayit.id} silinsin mi?`)
        .setDescription(`Kanal: <#${kayit.kanal_id}>\nMinimum seviye: **${kayit.min_seviye}**\n\nVeritabanı kaydı ve erişilebiliyorsa yayımlanmış mesaj silinecek.`);
    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`rmenu_panel_sil_onay:${kayit.id}`).setLabel('Evet, Sil').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('rmenu_panel_liste').setLabel('Vazgeç').setStyle(ButtonStyle.Secondary)
    );
    return panelMesajiniGuncelle(interaction, { content: '', embeds: [embed], components: [butonlar] });
}

async function menuyuSil(interaction, id) {
    await yanitSozlesmesi.ackDogrula(interaction);
    const [kayitlar] = await db.pool.execute(
        'SELECT id, mesaj_id, kanal_id FROM etkilesimli_menuler WHERE id = ? AND guild_id = ? LIMIT 1',
        [id, interaction.guildId]
    );
    const kayit = kayitlar[0];
    if (!kayit) return paneliGoster(interaction, `${EMOJILER.uyari} Etkileşimli menü bulunamadı.`);

    await db.pool.execute(
        'DELETE FROM etkilesimli_menuler WHERE id = ? AND guild_id = ?',
        [id, interaction.guildId]
    );
    etkilesimliMenuCache.delete(String(id));

    let mesajSilindi = false;
    if (kayit.mesaj_id) {
        const kanal = interaction.guild.channels.cache.get(String(kayit.kanal_id))
            || await interaction.guild.channels.fetch(String(kayit.kanal_id)).catch(error => {
                console.warn('[UYARI - etkilesimliMenuMotoru kanal getirilemedi]', error.message);
                return null;
            });
        if (kanal?.isTextBased() && kanal.messages) {
            const mesaj = await kanal.messages.fetch(String(kayit.mesaj_id)).catch(error => {
                console.warn('[UYARI - etkilesimliMenuMotoru mesaj getirilemedi]', error.message);
                return null;
            });
            if (mesaj) mesajSilindi = await mesaj.delete().then(() => true).catch(error => {
                console.error('[HATA - etkilesimliMenuMotoru mesaj silinemedi]', error);
                return false;
            });
        }
    }

    const sonuc = mesajSilindi
        ? `${EMOJILER.onay} Etkileşimli menü #${id} ve yayımlanmış mesajı silindi.`
        : `${EMOJILER.onay} Etkileşimli menü #${id} veritabanından silindi. Yayımlanmış mesaj bulunamadı veya silinemedi.`;
    return paneliGoster(interaction, sonuc);
}

function rolKullanilabilirMi(rol) {
    return Boolean(
        rol
        && rol.id !== rol.guild.id
        && !rol.managed
        && rol.editable
        && !rol.permissions.has(PermissionsBitField.Flags.Administrator)
    );
}

async function rolleriDogrula(guild, rolIdleri) {
    const roller = [];
    const reddedilenler = [];
    for (const rolId of [...new Set(rolIdleri)].slice(0, AZAMI_ROL)) {
        const rol = guild.roles.cache.get(rolId) || await guild.roles.fetch(rolId).catch(error => {
            console.warn('[UYARI - etkilesimliMenuMotoru rol getirilemedi]', error.message);
            return null;
        });
        if (!rolKullanilabilirMi(rol)) {
            reddedilenler.push(rol?.name || rolId);
            continue;
        }
        roller.push({ roleId: rol.id, label: rol.name.slice(0, 100) });
    }
    return { roller, reddedilenler };
}

function yayinSatiriniOlustur(menuId, secenekler) {
    const maxDeger = Math.max(1, Math.min(secenekler.length, 25));
    const menu = new StringSelectMenuBuilder()
        .setCustomId(`rmenu_${menuId}`)
        .setPlaceholder('Almak veya bırakmak istediğiniz rolleri seçin...')
        .setMinValues(0)
        .setMaxValues(maxDeger)
        .addOptions(secenekler.map(secenek => ({
            label: secenek.label.slice(0, 100),
            value: secenek.role_id,
            description: 'Rolü almak veya bırakmak için işaretleyin.'
        })));
    return new ActionRowBuilder().addComponents(menu);
}

async function menuyuYayinla(interaction, taslak) {
    await yanitSozlesmesi.ackDogrula(interaction);

    const kanal = interaction.guild.channels.cache.get(taslak.kanalId)
        || await interaction.guild.channels.fetch(taslak.kanalId).catch(error => {
            console.warn('[UYARI - etkilesimliMenuMotoru yayın kanalı getirilemedi]', error.message);
            return null;
        });
    if (!kanal || kanal.guildId !== interaction.guildId || !kanal.isTextBased() || typeof kanal.send !== 'function') {
        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.ret} Komutun çalıştırıldığı kanal artık erişilebilir veya mesaj gönderilebilir değil.`,
            embeds: [],
            components: []
        });
    }

    const { roller, reddedilenler } = await rolleriDogrula(interaction.guild, taslak.roller.map(rol => rol.roleId));
    if (reddedilenler.length || roller.length !== taslak.roller.length) {
        const guncelTaslak = taslagiKaydet(interaction, { ...taslak, roller, uyari: '' });
        return yanitSozlesmesi.yanitiDuzenle(interaction, panelVerisiniOlustur(
            guncelTaslak,
            `${EMOJILER.uyari} Yayınlama sırasında kullanılamayan roller çıkarıldı: ${(reddedilenler.join(', ') || 'rol hiyerarşisi değişti').slice(0, 1500)}`
        ));
    }
    if (roller.length === 0) {
        return yanitSozlesmesi.yanitiDuzenle(interaction, panelVerisiniOlustur(taslak, `${EMOJILER.ret} Yayınlamadan önce en az bir yönetilebilir rol seçin.`));
    }

    const secenekler = roller.map(rol => ({ role_id: rol.roleId, label: rol.label }));
    const [ekleme] = await db.pool.execute(
        `INSERT INTO etkilesimli_menuler
            (guild_id, mesaj_id, kanal_id, min_seviye, secenekler)
         VALUES (?, NULL, ?, ?, ?)`,
        [interaction.guildId, kanal.id, taslak.minSeviye, JSON.stringify(secenekler)]
    );
    const menuId = String(ekleme.insertId);
    let mesaj = null;

    try {
        mesaj = await kanal.send({
            embeds: [tasarimEmbediniOlustur({ ...taslak, roller }, false)],
            components: [yayinSatiriniOlustur(menuId, secenekler)],
            allowedMentions: { parse: [] }
        });
        const [guncelleme] = await db.pool.execute(
            'UPDATE etkilesimli_menuler SET mesaj_id = ? WHERE id = ? AND guild_id = ?',
            [mesaj.id, menuId, interaction.guildId]
        );
        if (guncelleme.affectedRows !== 1) throw new Error('Menü mesajı veritabanına bağlanamadı.');
    } catch (error) {
        console.error('[HATA - etkilesimliMenuMotoru yayınlama]', error);
        if (mesaj) await mesaj.delete().catch(temizlikHatasi => console.error('[HATA - menü mesajı temizlenemedi]', temizlikHatasi));
        await db.pool.execute(
            'DELETE FROM etkilesimli_menuler WHERE id = ? AND guild_id = ?',
            [menuId, interaction.guildId]
        ).catch(temizlikHatasi => console.error('[HATA - menü DB kaydı temizlenemedi]', temizlikHatasi));
        throw error;
    }

    etkilesimliMenuCache.set(menuId, {
        id: menuId,
        guildId: interaction.guildId,
        mesajId: mesaj.id,
        kanalId: kanal.id,
        minSeviye: taslak.minSeviye,
        secenekler: secenekler.map(secenek => ({ roleId: secenek.role_id, label: secenek.label }))
    });
    taslaklar.delete(taslakAnahtari(interaction));

    return yanitSozlesmesi.yanitiDuzenle(interaction, {
        content: `${EMOJILER.onay} Etkileşimli rol menüsü yayınlandı: ${mesaj.url}`,
        embeds: [],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('rmenu_panel_ana').setLabel('Menü Merkezine Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
        )]
    });
}

async function geciciHata(interaction, mesaj) {
    return yanitSozlesmesi.guvenliHataYaniti(interaction, mesaj);
}

async function rolMenusunuIsle(interaction, menuId) {
    const kilitAnahtari = `${interaction.guildId}:${interaction.user.id}:${menuId}`;
    if (rolIslemKilitleri.has(kilitAnahtari)) {
        return geciciHata(interaction, `${EMOJILER.yukleniyor} Önceki rol işleminiz hâlâ tamamlanıyor.`);
    }
    rolIslemKilitleri.add(kilitAnahtari);

    try {
        await yanitSozlesmesi.ackDogrula(interaction);
        const menu = await menuKaydiniGetir(menuId);
        if (
            !menu
            || menu.guildId !== interaction.guildId
            || menu.kanalId !== interaction.channelId
            || menu.mesajId !== interaction.message.id
        ) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Bu rol menüsü artık geçerli değil.`);
        }

        const secilenRolIds = new Set(interaction.values || []);

        const [seviyeKayitlari] = await db.pool.execute(
            'SELECT level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ? LIMIT 1',
            [interaction.guildId, interaction.user.id]
        );
        const kullaniciSeviyesi = Math.max(0, Number.parseInt(seviyeKayitlari[0]?.level, 10) || 0);
        if (kullaniciSeviyesi < menu.minSeviye) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, 
                `${EMOJILER.ret} Bu roller için en az **${menu.minSeviye}. seviye** gereklidir. Mevcut seviyeniz: **${kullaniciSeviyesi}**.`
            );
        }

        const uye = interaction.guild.members.cache.get(interaction.user.id)
            || await interaction.guild.members.fetch(interaction.user.id).catch(error => {
                console.warn('[UYARI - etkilesimliMenuMotoru üye getirilemedi]', error.message);
                return null;
            });
        if (!uye) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Sunucu üyeliğiniz doğrulanamadı.`);

        const eklenenler = [];
        const cikarilanlar = [];

        for (const secenek of menu.secenekler) {
            const rolId = secenek.roleId;
            const rol = interaction.guild.roles.cache.get(rolId)
                || await interaction.guild.roles.fetch(rolId).catch(() => null);
            if (!rol || !rolKullanilabilirMi(rol)) continue;

            const roleSahip = uye.roles.cache.has(rol.id);
            const secildiMi = secilenRolIds.has(rol.id);

            if (secildiMi && !roleSahip) {
                await uye.roles.add(rol, `Etkileşimli menü #${menu.id} rol seçimi`).catch(() => null);
                eklenenler.push(rol.name);
            } else if (!secildiMi && roleSahip) {
                await uye.roles.remove(rol, `Etkileşimli menü #${menu.id} rol bırakma`).catch(() => null);
                cikarilanlar.push(rol.name);
            }
        }

        let sonucMetni = '';
        if (eklenenler.length > 0) sonucMetni += `\n${EMOJILER.onay} **Verilen Roller:** ${eklenenler.map(r => '`' + r + '`').join(', ')}`;
        if (cikarilanlar.length > 0) sonucMetni += `\n${EMOJILER.ret} **Alınan Roller:** ${cikarilanlar.map(r => '`' + r + '`').join(', ')}`;
        if (!sonucMetni) sonucMetni = `\n${EMOJILER.onay} Rol durumunuzda herhangi bir değişiklik yapılmadı.`;

        return yanitSozlesmesi.yanitiDuzenle(interaction, {
            content: `${EMOJILER.roles || EMOJILER.elmas || ''} **Rol Tercihleriniz Güncellendi:**${sonucMetni}`,
            allowedMentions: { parse: [] }
        });
    } finally {
        rolIslemKilitleri.delete(kilitAnahtari);
    }
}

async function etkilesimiIsle(interaction) {
    const yayinEslesmesi = YAYIN_MENU_DESENI.exec(interaction.customId || '');
    if (yayinEslesmesi && interaction.isStringSelectMenu()) {
        return rolMenusunuIsle(interaction, yayinEslesmesi[1]);
    }

    const yonetimEtkilesimi = interaction.customId?.startsWith('rmenu_builder_')
        || interaction.customId?.startsWith('rmenu_panel_');
    if (!yonetimEtkilesimi) return;

    const ayarlar = await db.veriyiGetir(interaction.guildId);
    if (!modulYetkisiVar(interaction, ayarlar, 'etkilesimli_menu')) {
        return geciciHata(interaction, erisimRedMesaji('etkilesimli_menu'));
    }

    const id = interaction.customId;
    if (id === 'rmenu_panel_ana') return paneliGoster(interaction);
    if (id === 'rmenu_panel_yeni') return olusturucuAc(interaction);
    if (id === 'rmenu_panel_liste') return listePaneliniGoster(interaction);
    if (id === 'rmenu_panel_sil_secim' && interaction.isStringSelectMenu()) {
        return silmeOnayiGoster(interaction, interaction.values[0]);
    }
    const silmeEslesmesi = /^rmenu_panel_sil_onay:(\d{1,20})$/.exec(id);
    if (silmeEslesmesi && interaction.isButton()) return menuyuSil(interaction, silmeEslesmesi[1]);

    if (id === 'rmenu_builder_tasarim_modal') {
        const baslik = interaction.fields.getTextInputValue('rmenu_baslik').trim();
        const aciklama = interaction.fields.getTextInputValue('rmenu_aciklama').trim();
        const renkGirdisi = interaction.fields.getTextInputValue('rmenu_renk').trim() || VARSAYILAN_RENK;
        const bannerGirdisi = interaction.fields.getTextInputValue('rmenu_banner').trim();

        if (!baslik || !aciklama) {
            return geciciHata(interaction, `${EMOJILER.ret} Embed başlığı ve açıklaması boş bırakılamaz.`);
        }
        if (!/^#[0-9a-f]{6}$/i.test(renkGirdisi)) {
            return geciciHata(interaction, `${EMOJILER.ret} Embed rengi \`#8b5cf6\` biçiminde, 6 haneli bir HEX değeri olmalıdır.`);
        }

        let bannerUrl = null;
        if (bannerGirdisi) {
            try {
                bannerUrl = gorselUrlDogrula(bannerGirdisi).href;
            } catch (error) {
                return geciciHata(interaction, `${EMOJILER.ret} Banner bağlantısı kullanılamadı: ${error.message}`);
            }
        }

        const eskiTaslak = taslagiGetir(interaction);
        const taslak = taslagiKaydet(interaction, {
            guildId: interaction.guildId,
            userId: interaction.user.id,
            kanalId: eskiTaslak?.kanalId || interaction.channelId,
            baslik,
            aciklama,
            renk: renkGirdisi.toLowerCase(),
            bannerUrl,
            minSeviye: eskiTaslak?.minSeviye || 0,
            roller: eskiTaslak?.roller || [],
            uyari: ''
        });
        return paneliGuncelle(interaction, taslak);
    }

    const taslak = taslagiGetir(interaction);
    if (!taslak) {
        return geciciHata(interaction, `${EMOJILER.yukleniyor} Menü taslağının süresi doldu. \`.ayarlar > Etkileşimli Menü Yönetimi\` üzerinden yeniden başlayın.`);
    }

    if (id === 'rmenu_builder_tasarim_ac') {
        return yanitSozlesmesi.modalGoster(interaction, tasarimModaliniOlustur(taslak));
    }
    if (id === 'rmenu_builder_seviye_ac') {
        return yanitSozlesmesi.modalGoster(interaction, seviyeModaliniOlustur(taslak));
    }
    if (id === 'rmenu_builder_seviye_modal') {
        const deger = interaction.fields.getTextInputValue('rmenu_min_seviye').trim();
        if (!/^\d{1,5}$/.test(deger) || Number(deger) > 10000) {
            return geciciHata(interaction, `${EMOJILER.ret} Minimum seviye 0 ile 10000 arasında bir tam sayı olmalıdır.`);
        }
        taslak.minSeviye = Number(deger);
        taslagiKaydet(interaction, taslak);
        return paneliGuncelle(interaction, taslak);
    }
    if (id === 'rmenu_builder_kanal' && interaction.isChannelSelectMenu()) {
        const kanal = interaction.channels?.first?.()
            || interaction.guild.channels.cache.get(interaction.values[0]);
        if (!kanal || !kanal.isTextBased() || typeof kanal.send !== 'function') {
            return geciciHata(interaction, `${EMOJILER.ret} Yalnızca mesaj gönderilebilen bir metin kanalı seçebilirsiniz.`);
        }
        taslak.kanalId = kanal.id;
        taslagiKaydet(interaction, taslak);
        return paneliGuncelle(interaction, taslak);
    }
    if (id === 'rmenu_builder_roller' && interaction.isRoleSelectMenu()) {
        const { roller, reddedilenler } = await rolleriDogrula(interaction.guild, interaction.values);
        taslak.roller = roller;
        taslak.uyari = reddedilenler.length
            ? `${EMOJILER.uyari} Yönetilen, Administrator yetkili veya botun rol hiyerarşisinin üstündeki roller çıkarıldı: ${reddedilenler.join(', ').slice(0, 1500)}`
            : '';
        taslagiKaydet(interaction, taslak);
        return paneliGuncelle(interaction, taslak);
    }
    if (id === 'rmenu_builder_iptal') {
        taslaklar.delete(taslakAnahtari(interaction));
        return paneliGoster(interaction, `${EMOJILER.kurallar} Etkileşimli menü taslağı iptal edildi.`);
    }
    if (id === 'rmenu_builder_yayinla') {
        return menuyuYayinla(interaction, taslak);
    }
}

module.exports = {
    baslat,
    cacheYukle,
    paneliGoster,
    olusturucuAc,
    etkilesimiIsle,
    etkilesimliMenuCache,
    taslaklar
};
