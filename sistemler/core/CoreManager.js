'use strict';

const fs = require('node:fs');
const path = require('node:path');
const CircuitBreaker = require('./CircuitBreaker.js');
const CacheManager = require('./CacheManager.js');
const ModuleRegistry = require('./ModuleRegistry.js');
const EventPipeline = require('./EventPipeline.js');
const { ensureMariaDBRunning } = require('./DatabaseLauncher.js');
const db = require('../veritabani.js');
const { EMOJILER } = require('../emojiler.js');

/**
 * Yukiora - CoreManager
 * Tüm bot altyapısını, veritabanını, önbelleği, modülleri ve olay boru hattını
 * tek bir kurumsal merkezde toplayan çekirdek yönetici.
 */

class CoreManager {
    constructor() {
        if (CoreManager.instance) {
            return CoreManager.instance;
        }

        this.client = null;
        this.db = db;
        this.emojiler = EMOJILER;
        this.cache = new CacheManager(60_000); // 60 saniyelik sıfır kopyalama önbellek
        this.circuitBreaker = new CircuitBreaker({
            failureThreshold: 5,
            resetTimeoutMs: 30_000,
            defaultTimeoutMs: 5_000
        });
        this.registry = new ModuleRegistry(this, path.resolve(__dirname, '../moduller'));
        this.pipeline = new EventPipeline(this);
        this.isBootstrapped = false;
        this.watcherActive = false;

        CoreManager.instance = this;
    }

    /**
     * Bot başlatılırken tüm çekirdek sistemleri hazır hale getirir.
     */
    async bootstrap(client) {
        if (this.isBootstrapped) return;
        this.client = client;

        console.log('⚡ [CoreManager] Yukiora Kurumsal Çekirdek Sistemi başlatılıyor...');

        // 1. Veritabanının açık olduğunu garantile, kapalıysa otomatik başlat
        await ensureMariaDBRunning().catch(err => console.warn('[AutoDB Uyarısı]', err.message));

        // 2. Veritabanı ve Şema Doğrulaması
        await this.db.hazir();
        console.log('💾 [CoreManager] MySQL bağlantı havuzu ve şema hazır.');

        // 3. Modülleri Tara ve Başlat
        await this.registry.discoverAndRegisterAll();

        // 4. Otomatik Canlı Dosya İzleyicisini (Hot-Reload) Başlat
        this.startAutoWatcher();

        // 5. Kurumsal Web Dashboard Sunucusunu Başlat (Eğer harici standalone servis olarak çalışmıyorsa)
        if (process.env.DASHBOARD_EXTERNAL !== '1') {
            try {
                const { initDashboard } = require('../../dashboard/server.js');
                initDashboard(this.client);
            } catch (err) {
                console.warn('⚠️ [Web Dashboard Uyarısı]', err.message);
            }
        } else {
            console.log('🌐 [Web Dashboard] Bağımsız (Standalone) süreç olarak çalışıyor (Bot çökse bile kesintisiz aktif).');
        }

        this.isBootstrapped = true;
        console.log('🚀 [CoreManager] Çekirdek sistem ve tüm modüller başarıyla devrede!');
    }

    /**
     * Otomatik Canlı Dosya İzleyicisi:
     * komutlar/ ve sistemler/moduller/ klasörlerindeki değişiklikleri anında algılar,
     * botu kapa-aç yapmaya gerek kalmadan canlı olarak belleğe yeniden derler.
     */
    startAutoWatcher() {
        if (this.watcherActive) return;
        this.watcherActive = true;

        const dirsToWatch = [
            path.resolve(__dirname, '../../komutlar'),
            path.resolve(__dirname, '../moduller'),
            path.resolve(__dirname, '../paneller'),
            path.resolve(__dirname, '../ayar_motorlari')
        ];

        const debounceTimers = new Map();

        for (const dir of dirsToWatch) {
            if (!fs.existsSync(dir)) continue;

            try {
                fs.watch(dir, { recursive: true }, (eventType, filename) => {
                    if (!filename || !filename.endsWith('.js')) return;

                    const fullPath = path.join(dir, filename);
                    const timerKey = fullPath;

                    if (debounceTimers.has(timerKey)) {
                        clearTimeout(debounceTimers.get(timerKey));
                    }

                    debounceTimers.set(timerKey, setTimeout(async () => {
                        debounceTimers.delete(timerKey);
                        if (!fs.existsSync(fullPath)) return;

                        console.log(`🔄 [Auto-Watcher] Dosya değişikliği algılandı: ${filename}`);

                        // Komut dosyası mı?
                        if (fullPath.includes('komutlar')) {
                            try {
                                delete require.cache[require.resolve(fullPath)];
                                const newCmd = require(fullPath);
                                if (newCmd?.data?.name && typeof newCmd.execute === 'function') {
                                    this.client?.commands?.set(newCmd.data.name, newCmd);
                                    console.log(`🔥 [Auto-Reload] Komut canlı güncellendi: .${newCmd.data.name}`);
                                }
                            } catch (err) {
                                console.error(`⚠️ [Auto-Reload Hatası - ${filename}] Sözdizimi hatası, eski çalışan versiyon korunuyor:`, err.message);
                            }
                        }

                        // Modül dosyası mı?
                        if (fullPath.includes('moduller')) {
                            try {
                                const modId = path.basename(fullPath, path.extname(fullPath)).replace(/\.module$/, '');
                                await this.registry.reload(modId, fullPath);
                                console.log(`🔥 [Auto-Reload] Modül canlı güncellendi: ${modId}`);
                            } catch (err) {
                                console.error(`⚠️ [Auto-Reload Hatası - ${filename}] Modül yenilenemedi:`, err.message);
                            }
                        }

                        // Panel veya Ayar Motoru dosyası mı?
                        if (fullPath.includes('paneller') || fullPath.includes('ayar_motorlari')) {
                            try {
                                delete require.cache[require.resolve(fullPath)];
                                console.log(`🔥 [Auto-Reload] Panel/Ayar motoru canlı güncellendi: ${filename}`);
                            } catch (err) {
                                console.error(`⚠️ [Auto-Reload Hatası - ${filename}]:`, err.message);
                            }
                        }
                    }, 300));
                });
            } catch (watchErr) {
                console.warn(`[Auto-Watcher] Dizin izlenemedi (${dir}):`, watchErr.message);
            }
        }

        console.log('👀 [Auto-Watcher] Canlı dosya izleyici devrede (Botu kapa-aç yapmaya gerek yok!).');
    }

    /**
     * Yüksek performanslı ve önbellekli sunucu ayarı okuma.
     * Derin JSON kopyalama yükünü kaldırarak donmaları engeller.
     */
    async getGuildSettings(guildId) {
        if (!guildId) return {};
        const cacheKey = `guild_settings:${guildId}`;
        return await this.cache.getOrSet(cacheKey, async () => {
            return await this.db.veriyiGetir(guildId);
        }, 30_000);
    }

    /**
     * Sunucu ayarını kaydeder ve önbelleği otomatik geçersiz kılar.
     */
    async saveGuildSettings(guildId, settings) {
        if (!guildId) return;
        this.cache.del(`guild_settings:${guildId}`);
        return await this.db.veriyiKaydet(guildId, settings);
    }

    /**
     * Genel sistem sağlığı ve bellek raporu.
     */
    async health() {
        const mem = process.memoryUsage();
        return {
            status: 'operational',
            uptime: process.uptime(),
            memory: {
                rssMb: Math.round(mem.rss / 1024 / 1024),
                heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
                heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024)
            },
            modules: this.registry.getAll().map(m => ({
                id: m.id,
                name: m.name,
                enabled: m.enabled,
                priority: m.priority
            }))
        };
    }

    async shutdown() {
        console.log('🛑 [CoreManager] Çekirdek kapatılıyor...');
        try {
            const { stopDashboard } = require('../../dashboard/server.js');
            stopDashboard();
        } catch {}
        for (const mod of this.registry.getAll()) {
            if (typeof mod.onShutdown === 'function') {
                await mod.onShutdown().catch(() => null);
            }
        }
        this.cache.clear();
        await this.db.kapat().catch(() => null);
        this.isBootstrapped = false;
    }
}

const instance = new CoreManager();
module.exports = instance;
