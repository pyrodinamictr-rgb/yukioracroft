'use strict';

/**
 * YUKIORA VISUAL MEDIA ENGINE
 * Sosyal & etkileşim komutları için merkezi, otomatik GIF getirme ve önbellek motoru.
 * Manuel GIF/URL ekleme zorunluluğu olmadan canlı API sağlayıcılarından otomatik görsel çeker.
 */

const CACHE = new Map(); // category -> { items: string[], lastIndex: number, lastFetch: number }
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_POOL = 25;

const FALLBACK_POOLS = {
    kiss: [
        'https://media.tenor.com/dn_KuPyoPDUAAAAC/anime-kiss.gif',
        'https://media.tenor.com/I8kWjuAtRW4AAAAC/anime-kiss.gif',
        'https://media.tenor.com/wDYDiesPvnEAAAAC/anime-kiss.gif'
    ],
    slap: [
        'https://media.tenor.com/Ws6Dm1ZW_vMAAAAC/girl-slap.gif',
        'https://media.tenor.com/CvBTA0GyrogAAAAC/anime-slap.gif',
        'https://media.tenor.com/XiYuPIAJ5TMAAAAC/anime-slap-angry.gif'
    ],
    hug: [
        'https://media.tenor.com/kCZ9T3stnnMAAAAC/hug.gif',
        'https://media.tenor.com/ItpTQW2kWOPAAAAC/warm-hug.gif',
        'https://media.tenor.com/gg7n4fWJp1cAAAAC/anime-hug.gif'
    ],
    pat: [
        'https://media.tenor.com/E6fWKRzie24AAAAC/head-pat-anime.gif',
        'https://media.tenor.com/Y7X8XzH56SIAAAAC/pat-head.gif',
        'https://media.tenor.com/tV5fL47G4rEAAAAC/anime-head-pat.gif'
    ],
    dance: [
        'https://media.tenor.com/n14iL9Z3XgEAAAAC/anime-dance.gif',
        'https://media.tenor.com/0iHh8K4r9V4AAAAC/dance-anime.gif',
        'https://media.tenor.com/5u-f4Yv_U70AAAAC/chika-dance.gif'
    ],
    cuddle: [
        'https://media.tenor.com/o8V5v3zNlDMAAAAC/cuddle-sleep-anime.gif',
        'https://media.tenor.com/lM3h2u5H_2wAAAAC/anime-cuddle.gif'
    ],
    coffee: [
        'https://media.tenor.com/d_nZ3r4n56cAAAAC/anime-coffee.gif',
        'https://media.tenor.com/2U5d4K1qYx0AAAAC/anime-tea-coffee.gif'
    ],
    blush: [
        'https://media.tenor.com/4q61Z1N5tWIAAAAC/anime-blush.gif',
        'https://media.tenor.com/S6B8N8H_rJ0AAAAC/cute-anime-blush.gif'
    ],
    sleep: [
        'https://media.tenor.com/kK1sR7Z5N8kAAAAC/anime-sleep-couple.gif',
        'https://media.tenor.com/N4qJbK49w2wAAAAC/anime-sleeping-cute.gif'
    ],
    kill: [
        'https://media.tenor.com/Ws6Dm1ZW_vMAAAAC/girl-slap.gif',
        'https://media.tenor.com/CvBTA0GyrogAAAAC/anime-slap.gif'
    ]
};

const CATEGORY_MAP = {
    kiss: { nekos: 'kiss', otaku: 'kiss' },
    slap: { nekos: 'slap', otaku: 'slap' },
    kill: { nekos: ['shoot', 'kick', 'yeet'], otaku: 'shoot' },
    hug: { nekos: 'hug', otaku: 'hug' },
    pat: { nekos: 'pat', otaku: 'pat' },
    bite: { nekos: 'bite', otaku: 'bite' },
    cuddle: { nekos: 'cuddle', otaku: 'cuddle' },
    punch: { nekos: 'punch', otaku: 'punch' },
    dance: { nekos: 'dance', otaku: 'dance' },
    cry: { nekos: 'cry', otaku: 'cry' },
    blush: { nekos: 'blush', otaku: 'blush' },
    sleep: { nekos: 'sleep', otaku: 'sleep' },
    wink: { nekos: 'wink', otaku: 'wink' },
    wave: { nekos: 'wave', otaku: 'wave' },
    coffee: { nekos: null, otaku: null }
};

async function fetchWithTimeout(url, timeoutMs = 2200) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'YukioraBot-VisualMediaEngine/1.0' }
        });
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

async function fetchLiveUrl(cat) {
    const cfg = CATEGORY_MAP[cat] || { nekos: cat, otaku: cat };

    if (cfg.nekos) {
        const ep = Array.isArray(cfg.nekos)
            ? cfg.nekos[Math.floor(Math.random() * cfg.nekos.length)]
            : cfg.nekos;
        const data = await fetchWithTimeout(`https://nekos.best/api/v2/${encodeURIComponent(ep)}`);
        const url = data?.results?.[0]?.url;
        if (url && typeof url === 'string' && url.startsWith('http')) return url;
    }

    if (cfg.otaku) {
        const data = await fetchWithTimeout(`https://api.otakugifs.xyz/gif?reaction=${encodeURIComponent(cfg.otaku)}`);
        if (data?.url && typeof data.url === 'string' && data.url.startsWith('http')) return data.url;
    }

    return null;
}

function pushCache(cat, url) {
    if (!url) return;
    let entry = CACHE.get(cat);
    if (!entry) {
        entry = { items: [], lastIndex: -1, lastFetch: 0 };
        CACHE.set(cat, entry);
    }
    if (!entry.items.includes(url)) {
        entry.items.push(url);
        if (entry.items.length > MAX_POOL) entry.items.shift();
    }
    entry.lastFetch = Date.now();
}

function pickFromArray(arr, lastIndex = -1) {
    if (!Array.isArray(arr) || arr.length === 0) return { url: null, idx: -1 };
    if (arr.length === 1) return { url: arr[0], idx: 0 };
    let idx = Math.floor(Math.random() * arr.length);
    if (idx === lastIndex) idx = (idx + 1) % arr.length;
    return { url: arr[idx], idx };
}

/**
 * Verilen kategori için otomatik GIF URL'i döndürür.
 */
async function getGif(category = 'hug') {
    const cat = String(category || 'hug').toLowerCase().trim();
    const entry = CACHE.get(cat);
    const now = Date.now();

    // Önbellek sıcaksa anında döndür, süresi yaklaşıyorsa arka planda yenile
    if (entry && entry.items.length >= 3) {
        if (now - entry.lastFetch > CACHE_TTL_MS) {
            void fetchLiveUrl(cat).then(u => pushCache(cat, u)).catch(() => {});
        }
        const picked = pickFromArray(entry.items, entry.lastIndex);
        entry.lastIndex = picked.idx;
        return picked.url;
    }

    // Canlı API'den çek
    const liveUrl = await fetchLiveUrl(cat);
    if (liveUrl) {
        pushCache(cat, liveUrl);
        // Arka planda havuzu 1-2 adet daha besle
        void fetchLiveUrl(cat).then(u => pushCache(cat, u)).catch(() => {});
        return liveUrl;
    }

    // Yedek havuz
    const fallback = FALLBACK_POOLS[cat] || FALLBACK_POOLS.hug;
    const picked = pickFromArray(fallback, entry?.lastIndex ?? -1);
    return picked.url;
}

module.exports = {
    getGif,
    CATEGORY_MAP
};
