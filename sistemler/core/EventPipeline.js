'use strict';

/**
 * Yukiora - EventPipeline
 * Discord olaylarını modüller arasında öncelikli, yalıtılmış ve kilitlenmesiz dağıtan asenkron boru hattı.
 */

class EventPipeline {
    constructor(core) {
        this.core = core;
    }

    /**
     * Bir olayı (örneğin 'messageCreate') ilgili tüm aktif modüllere güvenle dağıtır.
     * @param {string} eventName - Olay adı ('messageCreate', 'voiceStateUpdate', vb.)
     * @param  {...any} args - Olay parametreleri
     */
    async dispatch(eventName, ...args) {
        const modules = this.core.registry.getEnabled();
        const handlers = [];

        for (const mod of modules) {
            if (mod.events && typeof mod.events[eventName] === 'function') {
                handlers.push({
                    moduleId: mod.id,
                    priority: mod.priority || 50,
                    fn: mod.events[eventName].bind(mod)
                });
            }
        }

        // Önceliğe göre sırala (Düşük sayı = yüksek öncelik)
        handlers.sort((a, b) => a.priority - b.priority);

        for (const handler of handlers) {
            try {
                const result = await this.core.circuitBreaker.execute(
                    `${handler.moduleId}:${eventName}`,
                    async () => handler.fn(...args, this.core),
                    10000 // Maksimum 10 saniye zaman aşımı (API gecikmelerinde devre kesicinin erkenden açılmasını önler)
                );

                // Eğer modül olayı tamamen tükettiyse (örneğin automod mesajı sildi/engelledi) zinciri durdur
                if (result === true || (result && result.stopPipeline === true)) {
                    break;
                }
            } catch (err) {
                console.error(`⚠️ [EventPipeline Hata - ${handler.moduleId}:${eventName}]`, err.message);
                // Bir modülün hatası ASLA diğer modülleri durdurmaz!
            }
        }
    }
}

module.exports = EventPipeline;
