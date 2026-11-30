'use strict';

const fs = require('fs');
const path = require('path');
const { emojiRegistry } = require('./emojiRegistry.js');
const { validateEmojiRegistry, getFallbackReport, getEmojiUrlById } = require('./emojiService.js');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

let cachedHealthReport = null;
let cachedAt = 0;

/**
 * Merkezi Emoji Sağlık Kontrolü:
 * - Registry doğrulaması
 * - Duplicate, inactive, eksik semantic key, kullanım haritası kontrolü
 * - Rate limit'e girmemek için TTL önbelleği (5 dk)
 */
async function runHealthCheck({ verifyLiveApi = false, client = null, probeCdnSample = false, force = false } = {}) {
    if (!force && cachedHealthReport && (Date.now() - cachedAt < 5 * 60 * 1000) && !verifyLiveApi) {
        return cachedHealthReport;
    }

    emojiRegistry.load(true);
    const all = emojiRegistry.getAll();
    const validation = validateEmojiRegistry();

    let usageFilesCount = 0;
    const referencedNames = new Set();
    const referencedIds = new Set();

    try {
        const usagePath = path.join(ROOT_DIR, 'emoji-usage-map.json');
        if (fs.existsSync(usagePath)) {
            const u = JSON.parse(fs.readFileSync(usagePath, 'utf8'));
            usageFilesCount = u.scannedFiles || 0;
            for (const p of (u.emojilerPropertyRefs || [])) {
                referencedNames.add(String(p.prop).toLowerCase());
            }
        }
    } catch {}

    const liveMap = new Map();
    let liveFetchOk = false;
    if (verifyLiveApi && client?.application) {
        try {
            const fetched = await client.application.emojis.fetch();
            liveFetchOk = true;
            for (const [id, em] of fetched) {
                liveMap.set(String(id), { id: String(id), name: em.name, animated: Boolean(em.animated) });
            }
        } catch {}
    }

    const inactiveOrMissing = [];
    const nameMismatches = [];
    const animatedMismatches = [];
    const missingCategory = [];
    const missingSemanticKey = [];
    const unusedEntries = [];
    const seenSha = new Map();
    const shaDuplicates = [];

    for (const e of all) {
        if (e.active === false) inactiveOrMissing.push({ id: e.id, name: e.name });
        if (!e.category) missingCategory.push(e.id);
        if (!e.semanticKey) missingSemanticKey.push(e.id);
        if (e.hash) {
            if (seenSha.has(e.hash)) {
                shaDuplicates.push({ firstId: seenSha.get(e.hash), duplicateId: e.id, name: e.name });
            } else {
                seenSha.set(e.hash, e.id);
            }
        }
        if (liveFetchOk) {
            const live = liveMap.get(String(e.id));
            if (!live) {
                inactiveOrMissing.push({ id: e.id, name: e.name, reason: 'missing_on_discord' });
            } else {
                if (live.name !== e.name) nameMismatches.push({ id: e.id, registryName: e.name, liveName: live.name });
                if (live.animated !== Boolean(e.animated)) animatedMismatches.push({ id: e.id, name: e.name });
            }
        }
        const inUse = Boolean(e.inUse) || referencedNames.has(String(e.name).toLowerCase()) || referencedIds.has(String(e.id));
        if (!inUse) unusedEntries.push(e.id);
    }

    let cdnProbe = { tested: 0, passed: 0, failed: [] };
    if (probeCdnSample && all.length > 0) {
        const step = Math.max(1, Math.floor(all.length / 10));
        for (let i = 0; i < all.length && cdnProbe.tested < 10; i += step) {
            const item = all[i];
            const url = getEmojiUrlById(item.id, item.animated, { size: 64 });
            cdnProbe.tested++;
            try {
                const res = await fetch(url, { method: 'HEAD' });
                if (res.ok) cdnProbe.passed++;
                else cdnProbe.failed.push({ id: item.id, status: res.status });
            } catch (err) {
                cdnProbe.failed.push({ id: item.id, error: err.message });
            }
        }
    }

    const stats = emojiRegistry.getStats();
    const fallbacks = getFallbackReport();

    const report = {
        checkedAt: new Date().toISOString(),
        healthy: validation.valid && inactiveOrMissing.length === 0 && nameMismatches.length === 0 && animatedMismatches.length === 0,
        capacity: {
            total: all.length,
            maxCapacity: 2000,
            remainingSlots: Math.max(0, 2000 - all.length),
            fillPercent: Number(((all.length / 2000) * 100).toFixed(2)),
            animated: stats.animated,
            static: stats.static,
            categories: stats.categoriesCount
        },
        validation,
        issues: {
            inactiveOrMissingCount: inactiveOrMissing.length,
            nameMismatchesCount: nameMismatches.length,
            animatedMismatchesCount: animatedMismatches.length,
            missingCategoryCount: missingCategory.length,
            missingSemanticKeyCount: missingSemanticKey.length,
            duplicateHashCount: shaDuplicates.length,
            unusedCount: unusedEntries.length,
            samples: {
                inactiveOrMissing: inactiveOrMissing.slice(0, 20),
                nameMismatches: nameMismatches.slice(0, 20),
                shaDuplicates: shaDuplicates.slice(0, 20)
            }
        },
        fallbacks,
        cdnProbe,
        scannedSourceFiles: usageFilesCount
    };

    cachedHealthReport = report;
    cachedAt = Date.now();
    return report;
}

module.exports = { runHealthCheck };
