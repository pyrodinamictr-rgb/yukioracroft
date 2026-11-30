'use strict';

/**
 * Yukiora - BaseModule
 * Tüm bot sistemleri / modülleri için standart sözleşme ve temel sınıf.
 * Yeni bir sistem eklenirken bu yapı baz alınır veya doğrudan düz nesne olarak tanımlanabilir.
 */

class BaseModule {
    constructor(metadata = {}) {
        this.id = metadata.id || 'isimsiz_modul';
        this.name = metadata.name || 'İsimsiz Modül';
        this.description = metadata.description || '';
        this.version = metadata.version || '1.0.0';
        this.author = metadata.author || 'Yukiora Core';
        this.enabled = metadata.enabled !== false;
        this.priority = typeof metadata.priority === 'number' ? metadata.priority : 50; // Düşük sayı = önce çalışır (1-100)
        this.dependencies = Array.isArray(metadata.dependencies) ? metadata.dependencies : [];
        this.events = metadata.events || {};
        this.commands = Array.isArray(metadata.commands) ? metadata.commands : [];
    }

    /**
     * Modül yüklendiğinde ve bot hazır olduğunda bir kez tetiklenir.
     */
    async onInit(core) {}

    /**
     * Modül devredışı bırakıldığında veya bot kapatıldığında tetiklenir (kaynak temizliği).
     */
    async onShutdown() {}

    /**
     * Modülün çalışma sağlığını raporlar.
     */
    async healthCheck() {
        return { status: 'healthy', uptime: process.uptime() };
    }
}

module.exports = BaseModule;
