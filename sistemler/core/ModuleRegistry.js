'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Yukiora - ModuleRegistry
 * Modüllerin otomatik keşfi, doğrulanması, bağımlılık kontrolü ve yaşam döngüsü yöneticisi.
 */

class ModuleRegistry {
    constructor(core, modulesDir) {
        this.core = core;
        this.modulesDir = modulesDir || path.resolve(__dirname, '../moduller');
        this.modules = new Map(); // id -> module instance
    }

    /**
     * Dizin içerisindeki tüm modülleri tarar ve kaydeder.
     */
    async discoverAndRegisterAll() {
        if (!fs.existsSync(this.modulesDir)) {
            fs.mkdirSync(this.modulesDir, { recursive: true });
        }

        const files = fs.readdirSync(this.modulesDir).filter(f => f.endsWith('.module.js'));
        console.log(`🧩 [ModuleRegistry] ${files.length} adet modül dosyası keşfedildi.`);

        for (const file of files) {
            const fullPath = path.join(this.modulesDir, file);
            await this.registerFile(fullPath);
        }

        // Önceliğe göre sırala ve onInit çalıştır
        const sorted = [...this.modules.values()].sort((a, b) => (a.priority || 50) - (b.priority || 50));
        for (const mod of sorted) {
            if (mod.enabled && typeof mod.onInit === 'function') {
                try {
                    await mod.onInit(this.core);
                    console.log(`✅ [Modül Aktif] ${mod.name} (${mod.id}) v${mod.version || '1.0.0'}`);
                } catch (err) {
                    console.error(`❌ [Modül Başlatma Hatası - ${mod.id}]`, err.message);
                }
            }
        }
    }

    async registerFile(filePath) {
        try {
            // Node require cache temizliği (Hot-reload desteği için)
            delete require.cache[require.resolve(filePath)];
            const raw = require(filePath);
            const mod = typeof raw === 'function' ? new raw() : raw;

            if (!mod || typeof mod !== 'object') {
                console.warn(`⚠️ [ModuleRegistry] Geçersiz modül formatı: ${path.basename(filePath)}`);
                return null;
            }

            const id = mod.id || path.basename(filePath, path.extname(filePath)).replace(/\.module$/, '');
            mod.id = id;
            mod.name = mod.name || id;
            mod.filePath = filePath;
            mod.enabled = mod.enabled !== false;
            mod.priority = typeof mod.priority === 'number' ? mod.priority : 50;

            this.modules.set(id, mod);
            return mod;
        } catch (error) {
            console.error(`❌ [ModuleRegistry] Modül yüklenemedi: ${path.basename(filePath)}`, error.message);
            return null;
        }
    }

    get(id) {
        return this.modules.get(id) || null;
    }

    getAll() {
        return [...this.modules.values()];
    }

    getEnabled() {
        return [...this.modules.values()]
            .filter(m => m.enabled)
            .sort((a, b) => (a.priority || 50) - (b.priority || 50));
    }

    async reload(id, optionalFilePath) {
        let mod = this.modules.get(id);
        const targetPath = optionalFilePath || mod?.filePath;
        if (!mod && !targetPath) throw new Error(`Modül bulunamadı: ${id}`);
        if (mod && typeof mod.onShutdown === 'function') {
            await mod.onShutdown().catch(() => null);
        }
        const updated = await this.registerFile(targetPath);
        if (updated && updated.enabled && typeof updated.onInit === 'function') {
            await updated.onInit(this.core);
        }
        return updated;
    }

    async reloadAll() {
        for (const mod of this.modules.values()) {
            if (typeof mod.onShutdown === 'function') {
                await mod.onShutdown().catch(() => null);
            }
        }
        this.modules.clear();
        await this.discoverAndRegisterAll();
    }
}

module.exports = ModuleRegistry;
