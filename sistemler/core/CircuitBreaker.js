'use strict';

/**
 * Yukiora - CircuitBreaker & Error Boundary
 * Sistemlerin donmasını (freeze) ve çökmesini (crash) engelleyen hata yalıtım kalkanı.
 */

class CircuitBreaker {
    constructor(options = {}) {
        this.failureThreshold = options.failureThreshold || 5;
        this.resetTimeoutMs = options.resetTimeoutMs || 30_000;
        this.defaultTimeoutMs = options.defaultTimeoutMs || 12_000;
        this.states = new Map(); // moduleId -> { failures: number, lastFailure: number, state: 'CLOSED'|'OPEN'|'HALF_OPEN' }
    }

    _getState(id) {
        if (!this.states.has(id)) {
            this.states.set(id, { failures: 0, lastFailure: 0, state: 'CLOSED' });
        }
        return this.states.get(id);
    }

    isOpen(id) {
        const state = this._getState(id);
        if (state.state === 'OPEN') {
            if (Date.now() - state.lastFailure > this.resetTimeoutMs) {
                state.state = 'HALF_OPEN';
                return false;
            }
            return true;
        }
        return false;
    }

    recordSuccess(id) {
        const state = this._getState(id);
        state.failures = 0;
        state.state = 'CLOSED';
    }

    recordFailure(id, error) {
        const state = this._getState(id);
        state.failures += 1;
        state.lastFailure = Date.now();
        if (state.failures >= this.failureThreshold) {
            state.state = 'OPEN';
            console.error(`🚨 [CircuitBreaker] "${id}" modülü aşırı hata nedeniyle geçici olarak askıya alındı (Devre Açık). Hata:`, error.message);
        }
    }

    /**
     * Güvenli çalıştırma sarmalayıcısı.
     * Fonksiyonu timeout ve try/catch ile yalıtır.
     */
    async execute(id, action, timeoutMs = this.defaultTimeoutMs, fallback = null) {
        if (this.isOpen(id)) {
            return typeof fallback === 'function' ? fallback() : fallback;
        }

        let timer;
        const timeoutPromise = new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(new Error(`[CircuitBreaker] "${id}" işlemi ${timeoutMs}ms zaman aşımına uğradı!`));
            }, timeoutMs);
            if (timer.unref) timer.unref();
        });

        try {
            const result = await Promise.race([
                Promise.resolve().then(action),
                timeoutPromise
            ]);
            this.recordSuccess(id);
            return result;
        } catch (error) {
            this.recordFailure(id, error);
            console.error(`⚠️ [Hata Sınırı - ${id}]`, error.message);
            return typeof fallback === 'function' ? fallback(error) : fallback;
        } finally {
            clearTimeout(timer);
        }
    }
}

module.exports = CircuitBreaker;
