'use strict';

/**
 * Yukiora - High-Performance CacheManager
 * CPU ve RAM tüketimini düşüren, derin kopyalama yükünü kaldıran kurumsal önbellek motoru.
 */

class CacheManager {
    constructor(defaultTtlMs = 60_000) {
        this.defaultTtlMs = defaultTtlMs;
        this.store = new Map(); // key -> { value, expiresAt }
        
        // Periyodik çöp toplayıcı (Her 5 dakikada bir eskiyenleri temizler)
        this.gcInterval = setInterval(() => this.cleanup(), 5 * 60_000);
        if (this.gcInterval.unref) this.gcInterval.unref();
    }

    set(key, value, ttlMs = this.defaultTtlMs) {
        this.store.set(String(key), {
            value,
            expiresAt: Date.now() + ttlMs
        });
        return value;
    }

    get(key) {
        const item = this.store.get(String(key));
        if (!item) return null;
        if (Date.now() > item.expiresAt) {
            this.store.delete(String(key));
            return null;
        }
        return item.value;
    }

    has(key) {
        return this.get(key) !== null;
    }

    del(key) {
        return this.store.delete(String(key));
    }

    clear() {
        this.store.clear();
    }

    cleanup() {
        const now = Date.now();
        for (const [k, v] of this.store.entries()) {
            if (now > v.expiresAt) {
                this.store.delete(k);
            }
        }
    }

    /**
     * Cache-aside deseni: Varsa getir, yoksa fetcher ile doldur ve döndür.
     */
    async getOrSet(key, fetcher, ttlMs = this.defaultTtlMs) {
        const cached = this.get(key);
        if (cached !== null) return cached;
        const fresh = await fetcher();
        if (fresh !== undefined && fresh !== null) {
            this.set(key, fresh, ttlMs);
        }
        return fresh;
    }
}

module.exports = CacheManager;
