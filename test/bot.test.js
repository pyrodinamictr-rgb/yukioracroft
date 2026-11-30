const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ChannelType } = require('discord.js');

require('dotenv').config();

test('1. Bütün Slash Komutları ve Eventler Eksiksiz Yüklenmeli', () => {
    const root = path.resolve(__dirname, '..');
    
    // Komutlar
    function checkDir(dir) {
        let count = 0;
        for (const file of fs.readdirSync(dir)) {
            const full = path.join(dir, file);
            if (fs.statSync(full).isDirectory()) {
                count += checkDir(full);
            } else if (file.endsWith('.js')) {
                const mod = require(full);
                if (mod && mod.data && typeof mod.execute === 'function') {
                    const json = typeof mod.data.toJSON === 'function' ? mod.data.toJSON() : mod.data;
                    assert.ok(json.name, `Komut ismi olmalı: ${file}`);
                    assert.ok(json.description, `Komut açıklaması olmalı: ${file}`);
                    count++;
                }
            }
        }
        return count;
    }

    const commandCount = checkDir(path.join(root, 'komutlar'));
    assert.ok(commandCount >= 36, `En az 36 komut olmalı (bulunan: ${commandCount})`);

    // Eventler
    const eventFiles = fs.readdirSync(path.join(root, 'events')).filter(f => f.endsWith('.js'));
    assert.ok(eventFiles.length >= 24, `En az 24 event dosyası olmalı (bulunan: ${eventFiles.length})`);
    for (const f of eventFiles) {
        const mod = require(path.join(root, 'events', f));
        assert.ok(mod.name, `Event name olmalı: ${f}`);
        assert.equal(typeof mod.execute, 'function', `Event execute fonksiyonu olmalı: ${f}`);
    }
});

test('2. Seviye İlerleme ve XP Hesaplama Motoru Doğru Çalışmalı', () => {
    const { ilerlemeHesapla } = require('../sistemler/seviyeIlerlemesi');
    const p1 = ilerlemeHesapla(0, 1);
    assert.equal(p1.level, 1);
    assert.equal(p1.currentLevelXp, 0);

    const p2 = ilerlemeHesapla(500, 2);
    assert.ok(p2.requiredLevelXp > 0);
    assert.ok(p2.totalXp >= 500);
});

test('3. İzole MySQL Veritabanı ve Şema Doğrulaması', async () => {
    const db = require('../sistemler/veritabani.js');
    await assert.doesNotReject(async () => {
        await db.hazir();
    });
});

test('4. Prefix Komut Motoru (. Prefix) Doğrulaması', () => {
    const { PREFIX, TAKMA_ADLAR, MesajKomutBaglami } = require('../sistemler/prefixKomutMotoru.js');
    assert.equal(PREFIX, '.');
    assert.equal(TAKMA_ADLAR.p, 'profil');
    assert.equal(TAKMA_ADLAR.s, 'slot');
    assert.equal(TAKMA_ADLAR.lb, 'top');
    assert.equal(TAKMA_ADLAR.help, 'yardim');
});

test('5. Modern Rank Kartı ve Görsel Motoru Doğrulaması', async () => {
    const { tasarimiVarsayilanlaOlustur, modernRankKartiCiz } = require('../sistemler/jsonGorselMotoru.js');
    assert.equal(typeof modernRankKartiCiz, 'function');
    const res = await tasarimiVarsayilanlaOlustur({
        kategori: 'rank',
        veri: { isim: 'TestUser', seviye: 15, sira: 2, xp: 400, hedefXp: 800, toplamXp: 4500, mesajSayisi: 120, sesSuresiDk: 60 }
    });
    assert.ok(Buffer.isBuffer(res.png));
    assert.ok(res.png.length > 5000);
});

test('6. Kurulum Sihirbazı Motoru ve Menü Doğrulaması', async () => {
    const { anaMenu, durumRaporu } = require('../sistemler/kurulumMotoru.js');
    const db = require('../sistemler/veritabani.js');
    const ayarlar = await db.veriyiGetir('test_guild_id');
    const menu = anaMenu({ id: 'test_guild_id' }, ayarlar);
    assert.ok(menu.embeds && menu.embeds.length > 0);
    assert.ok(menu.components && menu.components.length === 2);

    const rapor = await durumRaporu({ id: 'test_guild_id' });
    assert.ok(rapor.embeds && rapor.embeds.length > 0);
});

test('7. Patlat Komutu ve Rickroll Entegrasyonu Doğrulaması', async () => {
    const patlat = require('../komutlar/moderasyon/patlat.js');
    assert.equal(patlat.data.name, 'patlat');
    const assetPath = path.resolve(__dirname, '../assets/rickroll.gif');
    assert.ok(fs.existsSync(assetPath), 'assets/rickroll.gif mevcut olmalı');
    const stats = fs.statSync(assetPath);
    assert.ok(stats.size > 100000, 'rickroll.gif geçerli boyutta olmalı');

    let replyPayload = null;
    let sendPayload = null;
    let deleted = false;

    const fakeInteraction = {
        user: { id: '1210571711255412787' },
        client: { user: { displayAvatarURL: () => 'https://example.com/avatar.png' } },
        reply: async (p) => {
            replyPayload = p;
            return {
                edit: async () => null,
                delete: async () => { deleted = true; }
            };
        },
        channel: {
            send: async (p) => {
                sendPayload = p;
                return p;
            }
        }
    };

    await patlat.execute(fakeInteraction);
    assert.ok(replyPayload && replyPayload.content.includes('Sunucu nuke işlemi başlıyor'), 'Geri sayım gönderilmeli');
    assert.ok(replyPayload.content.includes('5...'), 'Geri sayım 5\'ten başlamalı');
    assert.ok(deleted, 'Geri sayım mesajı temizlenmeli');
    assert.ok(sendPayload && sendPayload.content.includes('BOOOOOOM'), 'BOOM mesajı gönderilmeli');
    assert.ok(sendPayload.files && sendPayload.files.length > 0, 'Rickroll gif dosyası eklenmeli');

    // Yetkisiz kullanıcı komutu kullanamamalı
    let yetkisizYanit = null;
    let yetkisizBoom = null;
    await patlat.execute({
        user: { id: '999999999999999999' },
        reply: async (p) => { yetkisizYanit = p; return {}; },
        channel: { send: async (p) => { yetkisizBoom = p; return p; } }
    });
    assert.ok(yetkisizYanit && /yetkin yok/i.test(yetkisizYanit.content), 'Yetkisiz kullanıcı reddedilmeli');
    assert.equal(yetkisizBoom, null, 'Yetkisiz kullanıcı için BOOM gönderilmemeli');

    // Diğer yetkili ID'ler de kullanabilmeli
    for (const id of ['852586151100678164', '1221156171038330978']) {
        let boom = null;
        await patlat.execute({
            user: { id },
            reply: async () => ({ edit: async () => null, delete: async () => null }),
            channel: { send: async (p) => { boom = p; return p; } }
        });
        assert.ok(boom && boom.content.includes('BOOOOOOM'), `${id} komutu kullanabilmeli`);
    }
});

test('8. Eksik Argüman Verildiğinde Çökmeme ve Güvenlik Doğrulaması', async () => {
    const evlen = require('../komutlar/sosyal/evlen.js');
    const gonder = require('../komutlar/gonder.js');
    const duello = require('../komutlar/oyunlar/duello.js');
    const sat = require('../komutlar/sat.js');
    const yasakla = require('../komutlar/moderasyon/yasakla.js');
    const dogumgunu = require('../komutlar/sosyal/dogumgunu.js');
    const biyografi = require('../komutlar/sosyal/biyografi.js');

    const emptyInteraction = {
        user: { id: 'user1' },
        guild: { id: 'guild1' },
        options: {
            getUser: () => null,
            getInteger: () => null,
            getString: () => null,
            getBoolean: () => null,
            getRole: () => null,
            getAttachment: () => null
        },
        reply: async (p) => p,
        editReply: async (p) => p
    };

    // Hiçbiri TypeError atmamalı, hepsi güvenli hata mesajı döndürmeli
    await assert.doesNotReject(async () => {
        await evlen.execute(emptyInteraction);
        await gonder.execute(emptyInteraction);
        await duello.execute(emptyInteraction);
        await sat.execute(emptyInteraction);
        await yasakla.execute(emptyInteraction);
        await dogumgunu.execute(emptyInteraction);
        await biyografi.execute(emptyInteraction);
    });
});

test('9. CoreManager, CacheManager ve Modül Keşfi Doğrulaması', async () => {
    const core = require('../sistemler/core/CoreManager.js');
    assert.ok(core, 'CoreManager mevcut olmalı');
    assert.ok(core.cache, 'CacheManager mevcut olmalı');
    assert.ok(core.circuitBreaker, 'CircuitBreaker mevcut olmalı');
    assert.ok(core.registry, 'ModuleRegistry mevcut olmalı');

    // Modül listesi doğrula
    await core.registry.discoverAndRegisterAll();
    const modules = core.registry.getAll();
    assert.ok(modules.length >= 6, `En az 6 modül bulunmalı (Bulunan: ${modules.length})`);
    
    // CacheManager get/set doğrula
    core.cache.set('test_key', { foo: 'bar' }, 5000);
    assert.deepEqual(core.cache.get('test_key'), { foo: 'bar' });
    core.cache.del('test_key');
    assert.equal(core.cache.get('test_key'), null);

    // Health report
    const health = await core.health();
    assert.equal(health.status, 'operational');
    assert.ok(health.memory.heapUsedMb > 0);
});

test('10. EventPipeline Hata Yalıtımı ve Donmama Doğrulaması', async () => {
    const core = require('../sistemler/core/CoreManager.js');
    
    // Hata fırlatan yapay bir test modülü kaydet
    core.registry.modules.set('bozuk_test_modulu', {
        id: 'bozuk_test_modulu',
        name: 'Bozuk Test Modülü',
        enabled: true,
        priority: 5,
        events: {
            async messageCreate() {
                throw new Error('Simüle edilmiş modül çökmesi!');
            }
        }
    });

    let saglamModulCalisti = false;
    core.registry.modules.set('saglam_test_modulu', {
        id: 'saglam_test_modulu',
        name: 'Sağlam Test Modülü',
        enabled: true,
        priority: 6,
        events: {
            async messageCreate() {
                saglamModulCalisti = true;
            }
        }
    });

    // Pipeline çalıştırıldığında bozuk modül ASLA sağlam modülü veya süreci düşürmemeli!
    await assert.doesNotReject(async () => {
        await core.pipeline.dispatch('messageCreate', { content: 'test', author: { bot: false } });
    });

    assert.ok(saglamModulCalisti, 'Bozuk modüle rağmen sağlam modül başarıyla çalışmalı');

    // Test modüllerini temizle
    core.registry.modules.delete('bozuk_test_modulu');
    core.registry.modules.delete('saglam_test_modulu');
});

test('11. Log Kanalları Kaydı, Silme Sistemi ve Menü Doğrulaması', async () => {
    const { anaMenu, otomatikLoglariSil } = require('../sistemler/kurulumMotoru.js');
    const db = require('../sistemler/veritabani.js');

    // 1. Ayarlarda log olduğunda silme butonu menüye eklenmeli
    const ayarlarWithLogs = {
        kurulum_log_kanallari: {
            kategoriId: '123456789012345678',
            kanalIds: ['123456789012345679', '123456789012345680']
        },
        log_kanallari: { moderasyon: { ban: '123456789012345679' } }
    };
    const menuWithLogs = anaMenu({ id: 'test_guild_logs' }, ayarlarWithLogs);
    assert.equal(menuWithLogs.components.length, 3, 'Log kanalları varken 3. buton satırı (silme butonu) eklenmeli');
    assert.ok(menuWithLogs.components[2].components[0].data.custom_id === 'kurulum_log_sil');

    // 2. Silme fonksiyonu çalıştırıldığında kanalları ve ayarları temizlemeli
    let silinenKanallar = [];
    const fakeGuild = {
        id: 'test_guild_logs_del',
        channels: {
            cache: new Map([
                ['123456789012345679', { delete: async () => { silinenKanallar.push('123456789012345679'); } }],
                ['123456789012345680', { delete: async () => { silinenKanallar.push('123456789012345680'); } }],
                ['123456789012345678', { delete: async () => { silinenKanallar.push('123456789012345678'); } }]
            ]),
            fetch: async (id) => fakeGuild.channels.cache.get(id)
        }
    };

    // Önce veritabanına log ayarlarını kaydet
    await db.ayarlariGuncelle(fakeGuild.id, guncel => {
        guncel.kurulum_log_kanallari = {
            kategoriId: '123456789012345678',
            kanalIds: ['123456789012345679', '123456789012345680']
        };
        guncel.log_kanallari = { moderasyon: { ban: '123456789012345679' } };
    });

    const silSonuc = await otomatikLoglariSil(fakeGuild);
    assert.ok(silSonuc.embeds && silSonuc.embeds.length > 0);
    assert.equal(silSonuc.embeds[0].data.footer.text, 'Yukiora Tech');
    assert.ok(silinenKanallar.length >= 2, 'Kayıtlı log kanalları silinmiş olmalı');

    // Veritabanındaki ayarların temizlendiğini doğrula
    const sonAyarlar = await db.veriyiGetir(fakeGuild.id);
    assert.equal(sonAyarlar.kurulum_log_kanallari, undefined);
    assert.equal(sonAyarlar.log_kanallari?.moderasyon?.ban, null);
});

test('12. Deferred Interaction Reply/Update ve Güvenli Veritabanı Güncelleme Doğrulaması', async () => {
    const db = require('../sistemler/veritabani.js');

    // 1. ayarlariGuncelle hem fonksiyon hem de nesne alabilmeli
    await assert.doesNotReject(async () => {
        await db.ayarlariGuncelle('test_guild_obj', { test_ozellik: true });
    });
    const cekilen = await db.veriyiGetir('test_guild_obj');
    assert.equal(cekilen.test_ozellik, true);
});

test('13. Özel Ses Odası (JTC) Kurulumu, İsim Taramalı Log Silme ve Developer Portal Emojileri Doğrulaması', async () => {
    const { otomatikOzelOdaKur, otomatikLoglariSil } = require('../sistemler/kurulumMotoru.js');
    const { ChannelType } = require('discord.js');
    const fs = require('fs');

    // 1. otomatikOzelOdaKur testi
    let olusturulanlar = [];
    const fakeJtcGuild = {
        id: 'test_jtc_guild',
        roles: { everyone: { id: 'everyone_role_id' } },
        members: { me: { id: 'bot_id' } },
        channels: {
            cache: new Map(),
            fetch: async () => fakeJtcGuild.channels.cache,
            create: async (data) => {
                const id = 'ch_' + Math.random().toString(36).slice(2, 9);
                const ch = { id, name: data.name, type: data.type, parentId: data.parent };
                fakeJtcGuild.channels.cache.set(id, ch);
                olusturulanlar.push(ch);
                return ch;
            }
        }
    };

    const jtcSonuc = await otomatikOzelOdaKur(fakeJtcGuild);
    assert.ok(jtcSonuc.embeds && jtcSonuc.embeds.length > 0);
    assert.equal(jtcSonuc.embeds[0].data.footer.text, 'Yukiora Tech');
    const sesKanali = olusturulanlar.find(c => c.type === ChannelType.GuildVoice);
    assert.ok(sesKanali, 'JTC tetikleyici ses kanalı oluşturulmuş olmalı');
    assert.ok(sesKanali.name.includes('Oda Oluştur'), 'Ses kanalının adı Oda Oluştur içermeli');

    // 2. İsim Taramalı Log Silme Testi (güvenlik-log ve giriş-çıkış gibi yetim kanalların silinmesi)
    let silinenYetimler = [];
    const fakeLogGuild = {
        id: 'test_orphan_log_guild',
        channels: {
            cache: new Map([
                ['ch_guvenlik', { id: 'ch_guvenlik', name: '🚨・güvenlik-log', type: ChannelType.GuildText, delete: async () => { silinenYetimler.push('ch_guvenlik'); } }],
                ['ch_giris', { id: 'ch_giris', name: '🚪・giriş-çıkış', type: ChannelType.GuildText, delete: async () => { silinenYetimler.push('ch_giris'); } }],
                ['ch_genel', { id: 'ch_genel', name: '💬・genel-sohbet', type: ChannelType.GuildText, delete: async () => { silinenYetimler.push('ch_genel'); } }]
            ]),
            fetch: async () => fakeLogGuild.channels.cache
        }
    };

    const logSilSonuc = await otomatikLoglariSil(fakeLogGuild);
    assert.ok(silinenYetimler.includes('ch_guvenlik'), 'güvenlik-log isimli kanal silinmiş olmalı');
    assert.ok(silinenYetimler.includes('ch_giris'), 'giriş-çıkış isimli kanal silinmiş olmalı');
    assert.ok(!silinenYetimler.includes('ch_genel'), 'genel sohbet silinmemeli');
    assert.equal(logSilSonuc.embeds[0].data.footer.text, 'Yukiora Tech');

    // 3. rank.js ve top.js içerisinde standart unicode Discord emojilerinin bulunmadığının doğrulanması
    const rankContent = fs.readFileSync('komutlar/rank.js', 'utf8');
    const topContent = fs.readFileSync('komutlar/top.js', 'utf8');
    const unicodeEmojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
    const cleanRank = rankContent.split('\n').filter(l => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');
    const cleanTop = topContent.split('\n').filter(l => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');
    assert.ok(!unicodeEmojiRegex.test(cleanRank), 'rank.js içinde standart discord unicode emojisi bulunmamalı');
    assert.ok(!unicodeEmojiRegex.test(cleanTop), 'top.js içinde standart discord unicode emojisi bulunmamalı');
});

test('14. Kurumsal Sistemler Doğrulaması (DeepShield, Kayıt, Yedek, Sayaç, Otomasyon ve Transkript)', async () => {
    // 1. DeepShield Filtre Testi
    const DerinFiltreMotoru = require('../sistemler/ayar_motorlari/derinFiltreMotoru.js');
    const gizliInvite = 'Katılın: d\u200Bi\u200Bs\u200Bc\u200Bo\u200Br\u200Bd\u200B.\u200Bg\u200Bg\u200B/\u200Btest123';
    assert.ok(DerinFiltreMotoru.reklamVarMi(gizliInvite), 'Zero-width invite linki DeepShield tarafından yakalanmalı');

    const gizliKufur = 'sen tam bir p!çsin';
    assert.ok(DerinFiltreMotoru.kufurVarMi(gizliKufur), 'Leetspeak ile gizlenen küfür DeepShield tarafından yakalanmalı');

    // 2. Kayıt ve İsim Geçmişi Testi
    const { kayitEt, isimGecmisiGetir } = require('../sistemler/kayitMotoru.js');
    const db = require('../sistemler/veritabani.js');
    const mockGuild = { id: 'guild_kayit_test_456' };
    await db.veriyiKaydet(mockGuild.id, 'kayit_sistemi', { aktif: true });

    const mockUye = {
        id: 'user_kayit_test_123',
        user: { id: 'user_kayit_test_123', bot: false },
        guild: mockGuild,
        displayName: 'EskiIsim',
        setNickname: async function(isim) { this.displayName = isim; },
        roles: {
            cache: new Map(),
            add: async () => {},
            remove: async () => {}
        }
    };
    const mockYetkili = { id: 'admin_kayit_test_999', permissions: { has: () => true }, roles: { cache: new Map() } };

    const kayitSonuc = await kayitEt({
        member: mockUye,
        yetkili: mockYetkili,
        isim: 'Alperen',
        yas: '22',
        cinsiyet: 'erkek'
    });
    assert.equal(kayitSonuc.basarili, true);
    assert.equal(kayitSonuc.yeniIsim, 'Alperen | 22');

    const gecmis = await isimGecmisiGetir(mockGuild.id, mockUye.id);
    assert.ok(gecmis.length > 0, 'İsim geçmişi kaydedilmiş olmalı');
    assert.equal(gecmis[0].eski_isim, 'Alperen | 22');

    // 3. Yedek Motoru Testi
    const YedekMotoru = require('../sistemler/yedekMotoru.js');
    const mockYedekGuild = {
        id: 'guild_yedek_test_789',
        name: 'Test Sunucusu',
        roles: {
            cache: new Map([
                ['r1', { id: 'r1', name: 'VIP', hexColor: '#ff0000', permissions: { bitfield: 8n }, hoist: true, mentionable: false, position: 2, managed: false }]
            ])
        },
        channels: {
            cache: new Map([
                ['ch1', { id: 'ch1', name: 'sohbet', type: ChannelType.GuildText, position: 0, permissionOverwrites: { cache: new Map() } }]
            ])
        }
    };

    const yedek = await YedekMotoru.yedekAl(mockYedekGuild, 'admin_999', 'Birim Test Yedeği');
    assert.ok(yedek.kod.startsWith('YDK-'), 'Yedek kodu YDK- formatında olmalı');

    const yedekDetay = await YedekMotoru.yedekBilgi(yedek.kod);
    assert.equal(yedekDetay.yedekKodu, yedek.kod);
    assert.equal(yedekDetay.veri.roller.length, 1);

    // 4. Otomasyon & Hatırlatıcı Testi
    const OtomasyonMotoru = require('../sistemler/otomasyonMotoru.js');
    await OtomasyonMotoru.otoCevapEkle('guild_oto_test', 'sa', 'Aleyküm Selam hoş geldin!', 'admin_999', true);
    const otoCevaplar = await OtomasyonMotoru.otoCevapListele('guild_oto_test');
    assert.ok(otoCevaplar.some(o => o.tetikleyici === 'sa'), 'Tetikleyici listelenmeli');

    let botYanit = null;
    const fakeMessage = {
        guild: { id: 'guild_oto_test' },
        author: { bot: false, id: 'user_normal' },
        content: 'sa',
        reply: async (payload) => { botYanit = payload.content; }
    };
    const otoYakalandi = await OtomasyonMotoru.mesajKontrolEt(fakeMessage);
    assert.ok(otoYakalandi, 'Otomatik yanıt yakalanmalı');
    assert.equal(botYanit, 'Aleyküm Selam hoş geldin!');

    // 5. HTML Transkript Testi
    const TicketTranskript = require('../sistemler/ticketTranskript.js');
    const mockTicketChannel = {
        name: 'ticket-0042',
        guild: { name: 'Elysia Topluluk' },
        messages: {
            fetch: async () => new Map([
                ['m1', {
                    id: 'm1',
                    createdTimestamp: Date.now() - 60000,
                    author: { tag: 'TestUser#0001', username: 'TestUser', bot: false, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' },
                    content: 'Merhaba yetkili, yardım edebilir misiniz?',
                    attachments: new Map(),
                    embeds: []
                }]
            ])
        }
    };
    const transkriptAttachment = await TicketTranskript.htmlTranskriptUret(mockTicketChannel, { ticketNo: '0042', sahipId: 'user_42' }, { tag: 'Admin#0001' });
    assert.ok(transkriptAttachment.name.includes('0042'), 'Transkript dosya adı ticket numarasını içermeli');
    const htmlMetin = transkriptAttachment.attachment.toString('utf-8');
    assert.ok(htmlMetin.includes('Bilet Kaydı #0042'), 'HTML çıktısı bilet başlığını içermeli');
    assert.ok(htmlMetin.includes('TestUser'), 'HTML çıktısı mesaj yazarını içermeli');
});

test('15. Cooldown, 3 Kademeli Whitelist ve Geliştirici (God Tools) Motoru Doğrulaması', async () => {
    const WhitelistMotoru = require('../sistemler/whitelistMotoru.js');
    const developerCmd = require('../komutlar/moderasyon/developer.js');
    const whitelistCmd = require('../komutlar/moderasyon/whitelist.js');

    const DEV_ID = '1210571711255412787';
    const TEST_GUILD = 'test_guild_wl_123';

    // 1. Geliştirici ID ve Tam Muafiyet Doğrulaması
    assert.equal(WhitelistMotoru.DEVELOPER_ID, DEV_ID);
    assert.equal(WhitelistMotoru.isDeveloper(DEV_ID), true);
    assert.equal(WhitelistMotoru.isDeveloper('999999999999999999'), false);

    const devMember = { id: DEV_ID, user: { id: DEV_ID } };
    assert.equal(await WhitelistMotoru.cooldownMuafMi(TEST_GUILD, devMember), true);
    assert.equal(await WhitelistMotoru.guvenlikMuafMi(TEST_GUILD, devMember), true);
    assert.equal(await WhitelistMotoru.yetkiliMi(TEST_GUILD, devMember, 'full'), true);

    // 2. 3 Kademeli Whitelist Testleri (cooldown, guvenlik, full)
    const normalMember = { id: 'user_norm_01', user: { id: 'user_norm_01' } };
    assert.equal(await WhitelistMotoru.cooldownMuafMi(TEST_GUILD, normalMember), false);
    assert.equal(await WhitelistMotoru.guvenlikMuafMi(TEST_GUILD, normalMember), false);

    // Cooldown muafiyeti ekleme
    await WhitelistMotoru.whitelistEkle(TEST_GUILD, 'user_norm_01', 'user', 'cooldown', DEV_ID);
    assert.equal(await WhitelistMotoru.cooldownMuafMi(TEST_GUILD, normalMember), true);
    assert.equal(await WhitelistMotoru.guvenlikMuafMi(TEST_GUILD, normalMember), false);

    // Güvenlik muafiyeti ekleme
    const staffMember = { id: 'user_staff_02', user: { id: 'user_staff_02' } };
    await WhitelistMotoru.whitelistEkle(TEST_GUILD, 'user_staff_02', 'user', 'guvenlik', DEV_ID);
    assert.equal(await WhitelistMotoru.guvenlikMuafMi(TEST_GUILD, staffMember), true);
    assert.equal(await WhitelistMotoru.cooldownMuafMi(TEST_GUILD, staffMember), false);

    // Full yetki muafiyeti ekleme
    const adminMember = { id: 'user_admin_03', user: { id: 'user_admin_03' } };
    await WhitelistMotoru.whitelistEkle(TEST_GUILD, 'user_admin_03', 'user', 'full', DEV_ID);
    assert.equal(await WhitelistMotoru.cooldownMuafMi(TEST_GUILD, adminMember), true);
    assert.equal(await WhitelistMotoru.guvenlikMuafMi(TEST_GUILD, adminMember), true);

    // Whitelist listeleme
    const wlListesi = await WhitelistMotoru.whitelistListele(TEST_GUILD);
    assert.ok(wlListesi.length >= 3, 'Whitelist listesinde en az 3 kayıt bulunmalı');

    // Whitelist silme
    const silindi = await WhitelistMotoru.whitelistSil(TEST_GUILD, 'user_norm_01');
    assert.equal(silindi, true);
    assert.equal(await WhitelistMotoru.cooldownMuafMi(TEST_GUILD, normalMember), false);

    // 3. Whitelist Komut Yapısı Doğrulaması
    assert.equal(whitelistCmd.data.name, 'whitelist');
    const subcommands = whitelistCmd.data.options.map(o => o.name);
    assert.ok(subcommands.includes('ekle'));
    assert.ok(subcommands.includes('sil'));
    assert.ok(subcommands.includes('liste'));

    // 4. Geliştirici God Command (developer.js) Doğrulaması
    let nonDevMesaj = null;
    const fakeNonDevInteraction = {
        guildId: TEST_GUILD,
        guild: { id: TEST_GUILD },
        user: { id: 'not_dev_user', tag: 'NotDev#0000' },
        deferred: true,
        editReply: async (payload) => { nonDevMesaj = payload; return payload; },
        reply: async (payload) => { nonDevMesaj = payload; return payload; }
    };
    await developerCmd.execute(fakeNonDevInteraction);
    assert.ok(nonDevMesaj && nonDevMesaj.content.includes('Bot Geliştiricisi'), 'Geliştirici olmayan kullanıcı god komutundan engellenmeli');

    let devMesaj = null;
    const fakeDevInteraction = {
        guildId: TEST_GUILD,
        guild: { id: TEST_GUILD },
        user: { id: DEV_ID, tag: 'LO#0001' },
        deferred: true,
        client: {
            users: {
                fetch: async (id) => ({ id, tag: 'TargetUser#1234', username: 'TargetUser' })
            }
        },
        args: ['ekle', '<@1210571711255412787>', '5000'],
        options: {
            getSubcommand: () => 'ekle',
            getUser: () => ({ id: DEV_ID, tag: 'LO#0001', username: 'LO' }),
            getInteger: () => 5000,
            getString: () => null
        },
        editReply: async (payload) => { devMesaj = payload; return payload; },
        reply: async (payload) => { devMesaj = payload; return payload; }
    };
    await developerCmd.execute(fakeDevInteraction);
    assert.ok(devMesaj && devMesaj.embeds && devMesaj.embeds.length > 0, 'Geliştirici kullanıcı god komutunu başarıyla çalıştırabilmeli');
    assert.equal(devMesaj.embeds[0].data.footer.text, 'Yukiora Tech');
});

test('16. İnteraktif Menülü Sistemler Doğrulaması (Kayıt, Yedek, Sayaç, Otomasyon, Whitelist ve Genel Disiplin Masaları)', async () => {
    const { kayitPaneliOlustur } = require('../sistemler/paneller/kayitPaneli.js');
    const { yedekPaneliOlustur } = require('../sistemler/paneller/yedekPaneli.js');
    const { sayacPaneliOlustur } = require('../sistemler/paneller/sayacPaneli.js');
    const { otomasyonPaneliOlustur } = require('../sistemler/paneller/otomasyonPaneli.js');
    const { whitelistPaneliOlustur } = require('../sistemler/paneller/whitelistPaneli.js');
    const { genelCezaPaneliEmbedi, genelCezaPaneliBilesenleri } = require('../sistemler/paneller/cezaPaneli.js');

    const mockGuild = {
        id: 'guild_menu_test_123',
        name: 'Test Menü Topluluğu',
        memberCount: 250,
        roles: {
            cache: new Map([
                ['r1', { id: 'r1', name: 'Yetkili', managed: false, position: 5, permissions: { has: () => true } }]
            ])
        },
        channels: {
            cache: new Map([
                ['ch1', { id: 'ch1', name: 'genel', isVoiceBased: () => false }]
            ])
        },
        members: {
            cache: new Map([
                ['u1', { id: 'u1', user: { bot: false } }]
            ]),
            fetch: async () => null
        }
    };

    // 1. Kayıt Masası Menüsü
    const kayitPanel = await kayitPaneliOlustur(mockGuild);
    assert.ok(kayitPanel.embeds && kayitPanel.embeds.length > 0, 'Kayıt paneli embed içermeli');
    assert.equal(kayitPanel.embeds[0].data.footer.text, 'Yukiora Tech');
    assert.ok(kayitPanel.components.length >= 2, 'Kayıt panelinde seçim menüsü ve butonlar bulunmalı');

    // 2. Yedekleme & Felaket Masası Menüsü
    const yedekPanel = await yedekPaneliOlustur(mockGuild);
    assert.ok(yedekPanel.embeds && yedekPanel.embeds.length > 0, 'Yedek paneli embed içermeli');
    assert.equal(yedekPanel.embeds[0].data.footer.text, 'Yukiora Tech');
    assert.ok(yedekPanel.components.length >= 2, 'Yedek panelinde seçim menüsü ve butonlar bulunmalı');

    // 3. Canlı Sayaç & Analitik Masası Menüsü
    const sayacPanel = await sayacPaneliOlustur(mockGuild);
    assert.ok(sayacPanel.embeds && sayacPanel.embeds.length > 0, 'Sayaç paneli embed içermeli');
    assert.equal(sayacPanel.embeds[0].data.footer.text, 'Yukiora Tech');
    assert.ok(sayacPanel.components.length >= 2, 'Sayaç panelinde seçim menüsü ve butonlar bulunmalı');

    // 4. Otomasyon & Akıllı Oto-Cevap Masası Menüsü
    const otocevapPanel = await otomasyonPaneliOlustur(mockGuild);
    assert.ok(otocevapPanel.embeds && otocevapPanel.embeds.length > 0, 'Otocevap paneli embed içermeli');
    assert.equal(otocevapPanel.embeds[0].data.footer.text, 'Yukiora Tech');
    assert.ok(otocevapPanel.components.length >= 2, 'Otocevap panelinde seçim menüsü ve butonlar bulunmalı');

    // 5. 3 Kademeli Whitelist Masası Menüsü
    const whitelistPanel = await whitelistPaneliOlustur(mockGuild);
    assert.ok(whitelistPanel.embeds && whitelistPanel.embeds.length > 0, 'Whitelist paneli embed içermeli');
    assert.equal(whitelistPanel.embeds[0].data.footer.text, 'Yukiora Tech');
    assert.ok(whitelistPanel.components.length >= 2, 'Whitelist panelinde seçim menüsü ve butonlar bulunmalı');

    // 6. Genel Moderasyon & Disiplin Masası Menüsü
    const genelCezaEmbed = await genelCezaPaneliEmbedi(mockGuild);
    const genelCezaBilesenler = genelCezaPaneliBilesenleri();
    assert.equal(genelCezaEmbed.data.footer.text, 'Yukiora Tech');
    assert.ok(genelCezaBilesenler.length >= 2, 'Genel ceza panelinde seçim menüsü ve butonlar bulunmalı');

    // 7. cezapaneli komutunun argümansız çağrıldığında genel disiplin masasını açması
    const cezaKomutu = require('../komutlar/moderasyon/cezapaneli.js');
    let cezaYanit = null;
    const fakeCezaInteraction = {
        guild: mockGuild,
        member: { permissions: { has: () => true }, roles: { highest: { position: 10 } } },
        options: { getUser: () => null },
        args: [],
        reply: async (payload) => { cezaYanit = payload; return payload; }
    };
    await cezaKomutu.execute(fakeCezaInteraction);
    assert.ok(cezaYanit && cezaYanit.embeds && cezaYanit.embeds.length > 0);
    assert.equal(cezaYanit.embeds[0].data.footer.text, 'Yukiora Tech');

    // 8. kayit komutunun argümansız çağrıldığında kayıt masasını açması
    const kayitKomutu = require('../komutlar/moderasyon/kayit.js');
    let kayitYanit = null;
    const fakeKayitInteraction = {
        guild: mockGuild,
        member: { permissions: { has: () => true } },
        options: { getUser: () => null, getSubcommand: () => null, getString: () => null },
        args: [],
        deferred: true,
        editReply: async (payload) => { kayitYanit = payload; return payload; },
        reply: async (payload) => { kayitYanit = payload; return payload; }
    };
    await kayitKomutu.execute(fakeKayitInteraction);
    assert.ok(kayitYanit && kayitYanit.embeds && kayitYanit.embeds.length > 0);
    assert.equal(kayitYanit.embeds[0].data.footer.text, 'Yukiora Tech');
});

test('17. Web Dashboard ve Canlı İki Yönlü Bot Entegrasyonu Doğrulaması', async () => {
    // 1. Web Paneli komutunun doğrulanması
    const webKomutu = require('../komutlar/moderasyon/web.js');
    assert.ok(typeof webKomutu.paneliOlustur === 'function', 'web.js paneliOlustur fonksiyonu barındırmalı');

    const fakeGuild = { id: '1561631967324405760', name: 'Yukiora Design' };
    const fakeClient = { ws: { ping: 42 }, user: { username: 'Elysia' } };
    const fakeAyarlar = { antiNuke: { aktif: true }, ekonomi: { aktif: true } };

    const webPanel = webKomutu.paneliOlustur(fakeGuild, fakeClient, fakeAyarlar);
    assert.ok(webPanel.embeds && webPanel.embeds.length > 0, 'Web paneli embed içermeli');
    assert.equal(webPanel.embeds[0].data.footer.text, 'Yukiora Tech', 'Footer kesinlikle Yukiora Tech olmalı');
    assert.ok(webPanel.components && webPanel.components.length > 0, 'Web paneli buton satırı içermeli');

    const buttonRow = webPanel.components[0];
    const linkButton = buttonRow.components.find(c => c.data.style === 5); // ButtonStyle.Link = 5
    assert.ok(linkButton, 'Web panelinde doğrudan dashboard link butonu bulunmalı');
    assert.ok(linkButton.data.url.includes('3000') || linkButton.data.url.startsWith('http'), 'Link butonu geçerli bir URL içermeli');

    // 2. Prefix Komut Motoru Alias Doğrulaması (.web, .panel, .dashboard)
    const { TAKMA_ADLAR } = require('../sistemler/prefixKomutMotoru.js');
    assert.equal(TAKMA_ADLAR['web'], 'web', '.web komutu web hedefine yönlenmeli');
    assert.equal(TAKMA_ADLAR['panel'], 'web', '.panel komutu web hedefine yönlenmeli');
    assert.equal(TAKMA_ADLAR['dashboard'], 'web', '.dashboard komutu web hedefine yönlenmeli');

    // 3. Dashboard Server ve SSE Canlı Yayın Fonksiyonları
    const dashboard = require('../dashboard/server.js');
    assert.ok(typeof dashboard.initDashboard === 'function', 'initDashboard fonksiyonu bulunmalı');
    assert.ok(typeof dashboard.broadcastEvent === 'function', 'broadcastEvent fonksiyonu bulunmalı');

    // SSE yayını istemci olmasa bile hatasız tamamlanmalı
    assert.doesNotThrow(() => {
        dashboard.broadcastEvent('test_event', { status: 'ok', timestamp: Date.now() });
    }, 'broadcastEvent çağrısı güvenle çalışmalı');
});

test('18. Enterprise Modüller: Güvenlik Skoru, Acil Panik Kilidi, Çekiliş & Market Doğrulaması', async () => {
    const { TAKMA_ADLAR } = require('../sistemler/prefixKomutMotoru.js');
    assert.equal(TAKMA_ADLAR['panik'], 'panik', '.panik komutu panik hedefine yönlenmeli');
    assert.equal(TAKMA_ADLAR['lockdown'], 'panik', '.lockdown komutu panik hedefine yönlenmeli');
    assert.equal(TAKMA_ADLAR['guvenlik'], 'guvenlik', '.guvenlik komutu guvenlik hedefine yönlenmeli');
    assert.equal(TAKMA_ADLAR['audit'], 'guvenlik', '.audit komutu guvenlik hedefine yönlenmeli');

    // Panik komutu yürütme testi
    const panikKomutu = require('../komutlar/moderasyon/panik.js');
    assert.ok(typeof panikKomutu.execute === 'function', 'panik.js execute fonksiyonuna sahip olmalı');

    let panikYanit = null;
    let editCount = 0;
    const fakeChannel = {
        type: ChannelType.GuildText,
        permissionOverwrites: {
            edit: async (roleId, permissions, options) => {
                editCount++;
                return true;
            }
        }
    };
    const fakeGuild = {
        id: '1561631967324405760',
        name: 'Yukiora Design',
        channels: {
            cache: new Map([['ch1', fakeChannel]])
        }
    };

    const fakePanikInteraction = {
        guild: fakeGuild,
        user: { id: '1210571711255412787', tag: 'LO#0001' },
        member: { permissions: { has: () => true } },
        options: { getString: (name) => 'kapat' },
        deferred: true,
        editReply: async (payload) => { panikYanit = payload; return payload; },
        reply: async (payload) => { panikYanit = payload; return payload; }
    };

    await panikKomutu.execute(fakePanikInteraction);
    assert.ok(panikYanit && panikYanit.embeds && panikYanit.embeds.length > 0, 'Panik komutu embed yanıtı üretmeli');
    assert.equal(panikYanit.embeds[0].data.footer.text, 'Yukiora Tech', 'Footer kesinlikle Yukiora Tech olmalı');
    assert.equal(editCount, 1, 'Kanal kilit izni güncellenmiş olmalı');

    // Güvenlik komutu yürütme testi
    const guvenlikKomutu = require('../komutlar/moderasyon/guvenlik.js');
    assert.ok(typeof guvenlikKomutu.execute === 'function', 'guvenlik.js execute fonksiyonuna sahip olmalı');

    let guvenlikYanit = null;
    const fakeGuvenlikInteraction = {
        guild: fakeGuild,
        user: { id: '1210571711255412787', tag: 'LO#0001' },
        member: { permissions: { has: () => true } },
        options: { getString: () => null },
        deferred: true,
        editReply: async (payload) => { guvenlikYanit = payload; return payload; },
        reply: async (payload) => { guvenlikYanit = payload; return payload; }
    };

    await guvenlikKomutu.execute(fakeGuvenlikInteraction);
    assert.ok(guvenlikYanit && guvenlikYanit.embeds && guvenlikYanit.embeds.length > 0, 'Güvenlik komutu embed yanıtı üretmeli');
    assert.equal(guvenlikYanit.embeds[0].data.footer.text, 'Yukiora Tech', 'Footer kesinlikle Yukiora Tech olmalı');
    assert.ok(guvenlikYanit.embeds[0].data.description.includes('Güvenlik Skoru'), 'Embed açıklamasında Güvenlik Skoru yer almalı');
});

test('19. Mega Enterprise Sistemler: Dyno Özel Komutlar, Sticky Messages, Carl-bot Buton Rolleri ve Seviye Ödülleri', async () => {
    const { TAKMA_ADLAR } = require('../sistemler/prefixKomutMotoru.js');
    assert.equal(TAKMA_ADLAR['ozelkomut'], 'ozelkomut', '.ozelkomut aliası mevcut olmalı');
    assert.equal(TAKMA_ADLAR['cc'], 'ozelkomut', '.cc aliası mevcut olmalı');
    assert.equal(TAKMA_ADLAR['sabitmesaj'], 'sabitmesaj', '.sabitmesaj aliası mevcut olmalı');
    assert.equal(TAKMA_ADLAR['sticky'], 'sabitmesaj', '.sticky aliası mevcut olmalı');
    assert.equal(TAKMA_ADLAR['butonrol'], 'butonrol', '.butonrol aliası mevcut olmalı');
    assert.equal(TAKMA_ADLAR['seviyeodul'], 'seviyeodul', '.seviyeodul aliası mevcut olmalı');

    // 1. Özel Komut Değişken İşleme Testi
    const OzelKomutMotoru = require('../sistemler/ozelKomutMotoru.js');
    const fakeMsg = {
        author: { id: '1210571711255412787', username: 'LO', tag: 'LO#0001' },
        member: { displayName: 'LO Supreme' },
        guild: { id: '1561631967324405760', name: 'Yukiora Design', memberCount: 150 },
        channel: { id: '10001', name: 'genel-sohbet' }
    };
    const parsedText = OzelKomutMotoru.degiskenleriIsle('Selam {user}, burası {server}! Üye sayımız: {members}', fakeMsg);
    assert.equal(parsedText, 'Selam <@1210571711255412787>, burası Yukiora Design! Üye sayımız: 150');

    // 2. Sabit Mesaj Motoru Testi
    const SabitMotoru = require('../sistemler/sabitlenenMesajMotoru.js');
    await SabitMotoru.sabitMesajAyarla('1561631967324405760', '10001', 'Test Sabit İçerik');
    const sabitler = await SabitMotoru.sabitMesajlariGetir('1561631967324405760');
    assert.ok(sabitler.some(s => s.kanal_id === '10001' && s.icerik === 'Test Sabit İçerik'));
    await SabitMotoru.sabitMesajKaldir('1561631967324405760', '10001');

    // 3. Buton Rol Paneli ve Rol Tıklama Testi
    const butonRolMotoru = require('../sistemler/butonRolMotoru.js');
    let roleActionCount = 0;
    const fakeMember = {
        roles: {
            cache: new Set(),
            add: async (rId) => { roleActionCount++; return true; },
            remove: async (rId) => { roleActionCount--; return true; }
        }
    };
    const fakeInteraction = {
        isButton: () => true,
        customId: 'btn_role_99999',
        guild: {
            roles: {
                cache: new Map([['99999', { id: '99999', name: 'VIP', position: 1 }]])
            },
            members: {
                me: { roles: { highest: { position: 10 } } }
            }
        },
        member: fakeMember,
        reply: async (p) => p
    };
    const handled = await butonRolMotoru.rolTiklamaIsle(fakeInteraction);
    assert.equal(handled, true, 'Rol tıklama başarıyla işlenmeli');
    assert.equal(roleActionCount, 1, 'Kullanıcıya rol eklenmiş olmalı');

    // 4. Seviye Rol Ödülleri Komutu Testi
    const seviyeOdulKomutu = require('../komutlar/moderasyon/seviyeodul.js');
    assert.ok(typeof seviyeOdulKomutu.execute === 'function', 'seviyeodul.js execute fonksiyonuna sahip olmalı');
});

test('20. Derin Token Kasası (AES-256-GCM, RAM Scrubbing, Redaction) ve Dashboard Güvenlik Kapısı', async () => {
    const tokenKasasi = require('../sistemler/guvenlik/TokenKasasi.js');
    const { initDashboard, stopDashboard } = require('../dashboard/server.js');

    // 1. Token Şifreleme ve Çözme Doğrulaması (AES-256-GCM + Donanım Parmak İzi)
    const testToken = 'MTUyNTU1ODgzNTU2MDA1NDg1NA.GYh8r2.Ok-1o10SysL2LNZnV29uiPBIhwPoEI9AmmQ-_U';
    const sifreli = tokenKasasi.tokeniSifrele(testToken);
    assert.ok(typeof sifreli === 'string' && sifreli.length > 50, 'Şifrelenmiş token base64 formatında üretilmeli');
    const cozulen = tokenKasasi.tokeniCoz(sifreli);
    assert.equal(cozulen, testToken, 'Şifrelenen token birebir çözülebilmeli');

    // 2. Log Redaction (Token Karartma) Doğrulaması
    tokenKasasi.aktifEtLogKorumasi(testToken);
    let captured = '';
    const origStdout = process.stdout.write;
    process.stdout.write = (chunk) => {
        captured += String(chunk);
        return true;
    };
    console.log(`Bot baslatildi token=${testToken}`);
    process.stdout.write = origStdout;
    assert.ok(captured.includes(tokenKasasi.MASKE_METNI), 'Konsol çıktısındaki açık token otomatik maskelenmeli');
    assert.ok(!captured.includes(testToken), 'Konsol çıktısında açık token asla görünmemeli');

    // 3. Bellek Temizleme (RAM Scrubbing) Doğrulaması
    process.env.DISCORD_TOKEN = testToken;
    tokenKasasi.bellegiTemizle();
    assert.equal(process.env.DISCORD_TOKEN, '[MÜHÜRLÜ_GİZLİ_ELYSIA_KASASI]', 'process.env tokeni RAM seviyesinde maskelenmeli');

    // 4. Dashboard Sunucusu ve Giriş Kapısı Doğrulaması
    process.env.DASHBOARD_USER = process.env.DASHBOARD_USER || 'yukiora';
    process.env.DASHBOARD_PASS = process.env.DASHBOARD_PASS || 'test_dashboard_pass_123';
    const testGuildId = '1561631967324405760';
    const mockClient = {
        guilds: {
            cache: new Map([
                [testGuildId, {
                    id: testGuildId,
                    name: 'Yukiora Design',
                    memberCount: 250,
                    ownerId: '1210571711255412787',
                    iconURL: () => null,
                    channels: { cache: new Map() },
                    roles: { cache: new Map() }
                }]
            ])
        },
        user: { tag: 'Elysia#0000', id: '1525558835560054854' },
        uptime: 12345
    };
    const { app, server } = initDashboard(mockClient, 0);
    assert.ok(app, 'Dashboard Express app örneği başlatılmış olmalı');
    if (!server.listening) {
        await new Promise(resolve => server.once('listening', resolve));
    }
    const dashPort = server.address().port;
    const dashBase = `http://127.0.0.1:${dashPort}`;

    // Yanlış şifre ile giriş denemesi (401 Beklenir)
    const yanlisGiris = await fetch(`${dashBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'yukiora', password: 'yanlis_sifre_123' })
    });
    assert.equal(yanlisGiris.status, 401, 'Hatalı şifre ile 401 dönmeli');

    // Doğru şifre ile giriş denemesi (200 Beklenir)
    const dogruGiris = await fetch(`${dashBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: process.env.DASHBOARD_USER, password: process.env.DASHBOARD_PASS })
    });
    assert.equal(dogruGiris.status, 200, 'Doğru kimlik bilgileriyle 200 dönmeli');
    const girisData = await dogruGiris.json();
    assert.equal(girisData.success, true, 'Giriş başarılı olmalı');
    assert.ok(girisData.token, 'Oturum tokeni üretilmeli');

    const cookieHeader = dogruGiris.headers.get('set-cookie');
    assert.ok(cookieHeader && cookieHeader.includes('elysia_session='), 'Güvenli session cookie verilmeli');

    // Yetkisiz korumalı endpoint erişimi (Cookie yok -> 401)
    const yetkisizIstek = await fetch(`${dashBase}/api/status`);
    assert.equal(yetkisizIstek.status, 401, 'Oturumsuz API istekleri 401 ile reddedilmeli');

    // Yetkili korumalı endpoint erişimi (Cookie var -> 200)
    const sessionCookie = cookieHeader.split(';')[0];
    const yetkiliIstek = await fetch(`${dashBase}/api/status`, {
        headers: { 'Cookie': sessionCookie }
    });
    assert.equal(yetkiliIstek.status, 200, 'Oturumlu API istekleri 200 dönmeli');
    const statusData = await yetkiliIstek.json();
    assert.ok(statusData.system, 'Sunucu sistem verisi dönmeli');
    assert.ok(statusData.bot, 'Bot verisi dönmeli');

    // 5. Web Dashboard -> Bot Sunucu Bazlı Ayar Senkronizasyonu ve Önbellek Temizleme Doğrulaması
    const core = require('../sistemler/core/CoreManager.js');
    await core.getGuildSettings(testGuildId); // Önbelleği ısıt

    const ayarKayitRes = await fetch(`${dashBase}/api/guild/${testGuildId}/settings`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': sessionCookie
        },
        body: JSON.stringify({
            derin_filtre: { kufur: true, reklam: true, caps: true, spam: true },
            korumalar: { bot: { aktif: true } },
            seviye_sistemi: { aktif: true },
            seviye_log_kanal: '111111111111111111',
            kayitsiz_rol: '222222222222222222',
            kayit_yetkili_rol: '333333333333333333',
            log_kanallari: {
                moderasyon: { guvenlik: '444444444444444444', ban: '555555555555555555' },
                rol: { olusturma: '666666666666666666' },
                kanal: { olusturma: '777777777777777777' }
            }
        })
    });
    assert.equal(ayarKayitRes.status, 200, 'Sunucu ayarları web üzerinden kaydedilebilmeli');

    const guncelBotAyarlari = await core.getGuildSettings(testGuildId);
    assert.equal(guncelBotAyarlari.korumalar.kufur.aktif, true, 'Web AutoMod küfür ayarı bot korumalar nesnesine senkronize olmalı');
    assert.equal(guncelBotAyarlari.korumalar.reklam.aktif, true, 'Web AutoMod reklam ayarı bot korumalar nesnesine senkronize olmalı');
    assert.equal(guncelBotAyarlari.korumalar.caps_lock.aktif, true, 'Web AutoMod caps ayarı bot korumalar nesnesine senkronize olmalı');
    assert.equal(guncelBotAyarlari.korumalar.bot.aktif, true, 'Web Zırhlı Bot Kalkanı bot korumalar nesnesine senkronize olmalı');
    assert.equal(guncelBotAyarlari.seviye.aktif, true, 'Web Seviye sistemi ayarı bot seviye motoruna senkronize olmalı');
    assert.equal(guncelBotAyarlari.seviye.logKanalId, '111111111111111111', 'Web Seviye log kanalı bot seviye motoruna senkronize olmalı');
    assert.equal(guncelBotAyarlari.kayit_sistemi.yetkiliRolId, '333333333333333333', 'Web Kayıt yetkilisi rolü bot kayıt motoruna senkronize olmalı');
    assert.deepEqual(guncelBotAyarlari.hosgeldin.uyeRolIds, ['222222222222222222'], 'Web Kayıtsız rolü bot otorol motoruna senkronize olmalı');
    assert.equal(guncelBotAyarlari.log_kanallari.moderasyon.guvenlik, '444444444444444444', 'Güvenlik log kanalı korunmalı');
    assert.equal(guncelBotAyarlari.log_kanallari.sunucu.rol_olustur_sil, '666666666666666666', 'Rol log kanalı sunucu.rol_olustur_sil ile senkronize olmalı');
    assert.equal(guncelBotAyarlari.log_kanallari.sunucu.kanal_olustur_sil, '777777777777777777', 'Kanal log kanalı sunucu.kanal_olustur_sil ile senkronize olmalı');

    // Çıkış yapma doğrulaması
    const cikisIstek = await fetch(`${dashBase}/api/auth/logout`, {
        method: 'POST',
        headers: { 'Cookie': sessionCookie }
    });
    assert.equal(cikisIstek.status, 200, 'Çıkış isteği başarılı olmalı');

    stopDashboard();
});

test('21. Edebi & Şiirsel İltifat Motoru Doğrulaması', async () => {
    const iltifatModulu = require('../sistemler/moduller/iltifat.module.js');

    // 1. İltifat koleksiyonu kontrolü (En az 50-60 adet olmalı)
    assert.ok(Array.isArray(iltifatModulu.ILTIFATLAR), 'İltifatlar dizi olmalı');
    assert.ok(iltifatModulu.ILTIFATLAR.length >= 50, `En az 50 iltifat olmalı (Bulunan: ${iltifatModulu.ILTIFATLAR.length})`);
    assert.equal(iltifatModulu.HEDEF_KANAL_ID, '1542268437240357014', 'Hedef kanal ID doğru olmalı');
    const orijinalMesajSayisi = iltifatModulu.durumGetir().tetiklenmeMesajSayisi;
    iltifatModulu.yapilandir({ tetiklenmeMesajSayisi: 50 });
    assert.equal(iltifatModulu.durumGetir().tetiklenmeMesajSayisi, 50, 'Tetiklenme mesaj sayısı 50 olmalı');

    // 2. Rastgele seçim ve çeşitlilik testi
    const iltifat1 = iltifatModulu.rastgeleIltifatSec();
    const iltifat2 = iltifatModulu.rastgeleIltifatSec();
    assert.ok(typeof iltifat1 === 'string' && iltifat1.length > 10, 'İltifat geçerli bir metin olmalı');
    assert.ok(typeof iltifat2 === 'string' && iltifat2.length > 10, 'İltifat geçerli bir metin olmalı');

    // 3. 50 Mesajda bir tetiklenme simülasyonu
    iltifatModulu.sayacAyarla(0);
    let gonderilenMesaj = null;
    const fakeChannel = {
        id: '1542268437240357014',
        messages: {
            fetch: async () => new Map([
                ['1', { author: { id: 'user_ali', bot: false } }],
                ['2', { author: { id: 'user_ayse', bot: false } }]
            ])
        },
        send: async (payload) => {
            gonderilenMesaj = payload;
            return payload;
        }
    };

    const fakeGuild = { id: '1524712653606490223' };

    // Başka bir kanaldaki mesaj sayacı artırmamalı
    await iltifatModulu.events.messageCreate({
        channel: { id: 'baska_kanal' },
        guild: fakeGuild,
        author: { id: 'user_ali', bot: false }
    });
    assert.equal(iltifatModulu.durumGetir().mesajSayaci, 0, 'Farklı kanal sayacı artırmamalı');

    // Hedef kanalda 49 mesaj gönder
    for (let i = 1; i <= 49; i++) {
        await iltifatModulu.events.messageCreate({
            channel: fakeChannel,
            guild: fakeGuild,
            author: { id: i % 2 === 0 ? 'user_ali' : 'user_ayse', bot: false }
        });
    }
    assert.equal(iltifatModulu.durumGetir().mesajSayaci, 49, '49 mesaj kaydedilmeli');
    assert.equal(gonderilenMesaj, null, '49 mesajda henüz iltifat atılmamalı');

    // 50. mesaj gönderildiğinde tetiklenmeli ve sayaç sıfırlanmalı
    await iltifatModulu.events.messageCreate({
        channel: fakeChannel,
        guild: fakeGuild,
        author: { id: 'user_ali', bot: false }
    });
    assert.equal(iltifatModulu.durumGetir().mesajSayaci, 0, '50. mesajda sayaç sıfırlanmalı');
    assert.ok(gonderilenMesaj !== null, '50. mesajda iltifat gönderilmeli');
    assert.ok(gonderilenMesaj.content.includes('<@user_ali>') || gonderilenMesaj.content.includes('<@user_ayse>'), 'Aktif üyelerden biri etiketlenmeli');
    assert.ok(gonderilenMesaj.content.includes('❝') || gonderilenMesaj.content.includes('✨'), 'İltifat metni veya simgesi içermeli');
    iltifatModulu.yapilandir({ tetiklenmeMesajSayisi: orijinalMesajSayisi });
});

test('22. .komutlar Paneli ve Kategori Ayrıştırma Doğrulaması', async () => {
    const { komutlarPaneliOlustur, KOMUT_KATEGORILERI } = require('../sistemler/paneller/komutlarPaneli.js');
    const { mesajKomutunuIsle } = require('../sistemler/prefixKomutMotoru.js');

    // 1. Kategori tanımları kontrolü (Yalnızca Üye & Eğlence komutları panelleri)
    assert.ok(KOMUT_KATEGORILERI.ozet, 'Özet kategorisi bulunmalı');
    assert.ok(KOMUT_KATEGORILERI.casino, 'Casino kategorisi bulunmalı');
    assert.ok(KOMUT_KATEGORILERI.macera, 'Maden & Macera kategorisi bulunmalı');
    assert.ok(KOMUT_KATEGORILERI.ekonomi, 'Ekonomi kategorisi bulunmalı');
    assert.ok(KOMUT_KATEGORILERI.sosyal, 'Sosyal kategorisi bulunmalı');

    // 2. Panel oluşturma (embed ve bileşenler)
    const panelOzet = komutlarPaneliOlustur('ozet');
    assert.ok(panelOzet.embeds && panelOzet.embeds.length > 0, 'Embed bulunmalı');
    assert.ok(panelOzet.components && panelOzet.components.length >= 2, 'Select menü ve butonlar bulunmalı');
    assert.ok(panelOzet.embeds[0].data.description.includes('.ayarlar'), 'Yetkili komutlarının .ayarlar panelinde olduğu belirtilmeli');
    assert.ok(!panelOzet.embeds[0].data.description.includes('.ban'), 'Moderasyon yetkili komutu .ban üye özetinde yer almamalı');

    const panelCas = komutlarPaneliOlustur('casino');
    assert.ok(panelCas.embeds[0].data.description.includes('.bj'), 'Casino komutları (.bj) listelenmeli');
    assert.ok(panelCas.embeds[0].data.description.includes('all'), 'All-in ipucu bulunmalı');

    const panelMac = komutlarPaneliOlustur('macera');
    assert.ok(panelMac.embeds[0].data.description.includes('.maden'), 'Maden & macera komutları listelenmeli');

    // 3. Prefix komut tetiklenmesi (.komutlar)
    let replyPayload = null;
    const fakeMessage = {
        content: '.komutlar',
        author: { id: 'test_user_id', bot: false },
        member: { id: 'test_user_id', permissions: { has: () => true } },
        guild: { id: 'test_guild_id', name: 'Test Sunucu' },
        channel: { name: 'genel-sohbet' },
        reply: async (p) => {
            replyPayload = p;
            return p;
        }
    };
    const fakeClient = {
        commands: new Map([
            ['komutlar', require('../komutlar/moderasyon/komutlar.js')]
        ]),
        cooldowns: new Map(),
        mesajHafizasi: new Map()
    };

    const islendi = await mesajKomutunuIsle(fakeMessage, fakeClient);
    assert.ok(islendi, '.komutlar komutu başarıyla işlenmeli');
    assert.ok(replyPayload && replyPayload.embeds, 'Komut paneli yanıt olarak gönderilmeli');
});

test.after(async () => {
    const db = require('../sistemler/veritabani.js');
    await db.pool.end();
});


