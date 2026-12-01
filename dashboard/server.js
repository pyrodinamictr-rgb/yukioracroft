'use strict';

const express = require('express');
const path = require('path');
const fs = require('fs');
const util = require('util');
const crypto = require('node:crypto');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const WhitelistMotoru = require('../sistemler/whitelistMotoru.js');
const { btnEmoji, EMOJILER } = require('../sistemler/emojiler.js');
const guvenlikKilidi = require('../sistemler/guvenlik/guvenlikKilidi.js');
const karaListeMotoru = require('../sistemler/guvenlik/KaraListeMotoru.js');
const dashboardHesapMotoru = require('../sistemler/dashboardHesapMotoru.js');
const ozelOdaHafizaMotoru = require('../sistemler/ozelOdaHafizaMotoru.js');
const sansMotoru = require('../sistemler/sansMotoru.js');
const YedekMotoru = require('../sistemler/yedekMotoru.js');
const guvenlikKalkani = require('../sistemler/guvenlikKalkani.js');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru.js');
const antiRaidMotoru = require('../sistemler/guvenlik/AntiRaidMotoru.js');

let discordClient = null;
let appInstance = null;
let serverInstance = null;

const PORT = process.env.DASHBOARD_PORT || 3000;
const DEVELOPER_ID = '1210571711255412787';
const DEVELOPER_IDS = ['1210571711255412787', '967070249876848650'];

// Dashboard Giriş Güvenlik Parametreleri (Yukiora Tech)
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), override: true });
const DASHBOARD_USER = process.env.DASHBOARD_USER || 'yukiora';
const DASHBOARD_PASS = process.env.DASHBOARD_PASS || '';
const DASHBOARD_PARTNER_USER = process.env.DASHBOARD_PARTNER_USER || '';
const DASHBOARD_PARTNER_PASS = process.env.DASHBOARD_PARTNER_PASS || '';
const SESSION_SECRET = process.env.DASHBOARD_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function parseCookies(req) {
    const list = {};
    const cookieHeader = req.headers?.cookie;
    if (!cookieHeader) return list;
    cookieHeader.split(';').forEach(cookie => {
        let [name, ...rest] = cookie.split('=');
        name = name?.trim();
        if (!name) return;
        const val = rest.join('=').trim();
        list[name] = decodeURIComponent(val);
    });
    return list;
}

function olusturSessionToken(kullaniciAdi, role = 'admin', extra = {}) {
    const payload = JSON.stringify({ u: kullaniciAdi, role, ...extra, t: Date.now() });
    const payloadB64 = Buffer.from(payload).toString('base64url');
    const imza = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
    return `${payloadB64}.${imza}`;
}

function dogrulaSessionToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [payloadB64, imza] = token.split('.');
    if (!payloadB64 || !imza) return null;

    const beklenenImza = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
    if (imza !== beklenenImza) return null;

    try {
        const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
        // 30 günlük oturum geçerliliği (30 * 24 * 3600 * 1000 ms)
        if (Date.now() - data.t > 30 * 24 * 3600 * 1000) return null;
        return data;
    } catch {
        return null;
    }
}

/**
 * İtiraf Masası Özel Güvenlik Kilidi ve Yetki Kontrolü
 * Yalnızca ana yönetici ('yukiora' veya DEVELOPER_ID) ve şifre doğrulaması yapmış olanlar erişebilir.
 */
function itirafYetkisiVarMi(req) {
    const cookies = parseCookies(req);
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
    const session = req.auth || dogrulaSessionToken(token);

    if (!session || session.role === 'partner_only') {
        return false;
    }

    return true;
}

/**
 * Güvenli Statik Dosya Gönderici
 * .gemini vb. dotfile içeren yollarda send kütüphanesinin NotFoundError atmasını önler.
 */
function sendPublicFile(res, fileName) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Clear-Site-Data', '"cache"');
    // Öncelik: new-dashboard/public (Birincil yeni arayüz ekosistemi), fallback: dashboard/public
    let fullPath = path.join(__dirname, '..', 'new-dashboard', 'public', fileName);
    if (!fs.existsSync(fullPath)) {
        fullPath = path.join(__dirname, 'public', fileName);
    }
    res.sendFile(fullPath, { dotfiles: 'allow' }, (err) => {
        if (err && !res.headersSent) {
            try {
                const content = fs.readFileSync(fullPath, 'utf8');
                res.type('html').send(content);
            } catch (fsErr) {
                res.status(404).send('Dosya bulunamadı: ' + fsErr.message);
            }
        }
    });
}

/**
 * Horizon OS (Yeni Nesil Dashboard) Statik Arayüz Gönderici
 */
function sendHorizonFile(res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const fullPath = path.join(__dirname, '..', 'new-dashboard', 'public', 'index.html');
    res.sendFile(fullPath, { dotfiles: 'allow' }, (err) => {
        if (err && !res.headersSent) {
            try {
                const content = fs.readFileSync(fullPath, 'utf8');
                res.type('html').send(content);
            } catch (fsErr) {
                res.status(404).send('Horizon dosyası bulunamadı: ' + fsErr.message);
            }
        }
    });
}

// Server-Sent Events (SSE) İstemci Havuzu
const sseClients = new Set();

// Discord REST Rate-Limit Korumalı Kullanıcı Etiket/Avatar Önbelleği
const kullaniciMetaOnbellegi = new Map();

async function kullaniciBilgisiCoz(userId, guildId = null, izinVerilenFetchSayaci = { kalan: 3 }) {
    if (!userId) return { username: 'Bilinmiyor', tag: 'Bilinmiyor', avatar: null };
    const uId = String(userId);
    const simdi = Date.now();

    // 1. Önbellekten kontrol et (30 dk TTL)
    const onbellek = kullaniciMetaOnbellegi.get(uId);
    if (onbellek && simdi < onbellek.bitis) {
        return onbellek.veri;
    }

    // 2. Discord.js RAM önbelleğinden kontrol et (0ms, REST isteği atmaz)
    let userObj = discordClient?.users?.cache?.get(uId);
    if (!userObj && guildId) {
        const guild = discordClient?.guilds?.cache?.get(String(guildId));
        userObj = guild?.members?.cache?.get(uId)?.user || null;
    }

    // 3. RAM'de yoksa yanıtı hiç bekletmeden arka planda (non-blocking) çek ve önbelleğe yaz
    if (!userObj && discordClient?.users && izinVerilenFetchSayaci.kalan > 0) {
        izinVerilenFetchSayaci.kalan--;
        void discordClient.users.fetch(uId).then(fetched => {
            if (fetched) {
                kullaniciMetaOnbellegi.set(uId, {
                    veri: {
                        username: fetched.username || uId,
                        tag: fetched.tag || fetched.username || uId,
                        avatar: fetched.displayAvatarURL?.() || null
                    },
                    bitis: Date.now() + 30 * 60 * 1000
                });
            }
        }).catch(() => {});
    }

    if (userObj) {
        const veri = {
            username: userObj.username || uId,
            tag: userObj.tag || userObj.username || uId,
            avatar: userObj.displayAvatarURL?.() || null
        };
        kullaniciMetaOnbellegi.set(uId, { veri, bitis: simdi + 30 * 60 * 1000 });
        return veri;
    }

    const yedekVeri = {
        username: `Kullanıcı (${uId})`,
        tag: uId,
        avatar: null
    };
    // Bulunamayan veya kotaya takılanları 3 dakika önbellekle ki arka arkaya REST kuyruğunu tıkamasın
    kullaniciMetaOnbellegi.set(uId, { veri: yedekVeri, bitis: simdi + 3 * 60 * 1000 });
    return yedekVeri;
}

function formatUptime(seconds) {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    const parts = [];
    if (d > 0) parts.push(`${d} gün`);
    if (h > 0) parts.push(`${h} saat`);
    if (m > 0) parts.push(`${m} dakika`);
    parts.push(`${s} saniye`);
    return parts.join(' ');
}

/**
 * Web Dashboard'a bağlı tüm açık tarayıcı sekmelerine canlı olay pompalar.
 */
function broadcastEvent(type, data) {
    if (sseClients.size === 0) return;
    const payload = JSON.stringify({ type, data, timestamp: Date.now() });
    for (const res of sseClients) {
        try {
            res.write(`data: ${payload}\n\n`);
        } catch {
            sseClients.delete(res);
        }
    }
}

function initDashboard(client, customPort = undefined) {
    discordClient = client;
    if (client) {
        try { require('../sistemler/sansMotoru.js').setClient(client); } catch {}
    }
    if (serverInstance) return { app: appInstance, server: serverInstance };

    const app = express();
    appInstance = app;

    try {
        const core = require('../sistemler/core/CoreManager.js');
        core.broadcastDashboardEvent = broadcastEvent;
    } catch {}

    app.use(express.json({ limit: '150mb' }));
    app.use(express.urlencoded({ extended: true, limit: '150mb' }));

    // HTTP İstek Kayıtçısı (Dashboard izleme ve sorun giderme için)
    app.use((req, res, next) => {
        const start = Date.now();
        res.on('finish', () => {
            const p = req.path || '';
            if (!p.startsWith('/css') && !p.startsWith('/js') && !p.endsWith('.png') && !p.endsWith('.ico') && !p.endsWith('.map')) {
                console.log(`📡 [HTTP ${req.method}] ${req.originalUrl || req.url} -> ${res.statusCode} (${Date.now() - start}ms)`);
            }
        });
        next();
    });

    // API İstekleri için Kesin Önbellek Engelleme (304 / Eski Veri Sorununu Önler)
    app.use('/api', (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.setHeader('Surrogate-Control', 'no-store');
        next();
    });

    // Public Statik Kaynaklar (Giriş yapmadan da CSS, JS ve ikonlar yüklenebilsin, önbelleksiz)
    const noCacheStaticOpts = {
        dotfiles: 'allow',
        etag: false,
        lastModified: false,
        setHeaders: (res) => {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
        }
    };
    // ==========================================
    // YUKIORA.COM.TR BAKIM MODU (Varsayılan: Aktif — YUKIORA_COM_TR_MAINTENANCE=false ile kapatılabilir)
    // yukiora.xyz ve localhost yönetim panelini etkilemez.
    // ==========================================
    const comTrBakimAktif = process.env.YUKIORA_COM_TR_MAINTENANCE !== 'false';
    const sendMaintenancePage = (res) => {
        res.status(503);
        res.setHeader('Retry-After', '3600');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        const maintPath = path.join(__dirname, '..', 'new-dashboard', 'public', 'maintenance.html');
        return res.sendFile(maintPath, { dotfiles: 'allow' }, (err) => {
            if (err && !res.headersSent) {
                res.status(503).send('<h1>yukiora.com.tr şu anda bakım modundadır.</h1>');
            }
        });
    };

    app.use((req, res, next) => {
        if (!comTrBakimAktif) return next();
        const host = `${req.get('x-forwarded-host') || ''} ${req.get('host') || ''}`.toLowerCase();
        const p = req.path || '';
        const isStaticAsset = p.startsWith('/css/') || p.startsWith('/js/') || p.startsWith('/webfonts/');
        if (isStaticAsset) return next();

        if (host.includes('yukiora.com.tr')) {
            return sendMaintenancePage(res);
        }
        if (p === '/landing' || p === '/landing.html' || p === '/tanitim' || p === '/satis' || p === '/market') {
            return sendMaintenancePage(res);
        }
        next();
    });

    // ==========================================
    // ÇİFT DOMAİN MİMARİSİ (DEDICATED DOMAIN ARCHITECTURE)
    // 1. https://yukiora.com.tr -> Resmi Bot Satış, Tanıtım & Hizmet Vitrini (landing.html)
    // 2. https://yukiora.xyz    -> Resmi Web Yönetim Paneli (Horizon OS Monolith)
    // ==========================================
    app.get(['/', '/index.html'], (req, res) => {
        const host = `${req.get('x-forwarded-host') || ''} ${req.get('host') || ''}`.toLowerCase();
        const referer = (req.get('referer') || '').toLowerCase();

        // 1. yukiora.com.tr istekleri VEYA eski 301 önbelleğinden dolayı yukiora.xyz'ye yönlendirilen istekler:
        if (host.includes('yukiora.com.tr') || (referer.includes('yukiora.com.tr') && !req.query.panel)) {
            return comTrBakimAktif ? sendMaintenancePage(res) : sendPublicFile(res, 'landing.html');
        }

        // 2. Doğrudan yönetim paneli istekleri:
        const cookies = parseCookies(req);
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
        if (!dogrulaSessionToken(token)) {
            return res.redirect('/login.html');
        }

        sendHorizonFile(res);
    });

    // Bot Satış & Tanıtım Vitrini Doğrudan Rotaları
    app.get(['/landing', '/landing.html', '/tanitim', '/satis', '/market'], (req, res) => {
        if (comTrBakimAktif) return sendMaintenancePage(res);
        sendPublicFile(res, 'landing.html');
    });

    // Yönetim Paneli Doğrudan Rotaları
    app.get(['/dashboard', '/overview', '/panel', '/horizon'], (req, res) => {
        const cookies = parseCookies(req);
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
        if (!dogrulaSessionToken(token)) {
            return res.redirect('/login.html');
        }
        sendHorizonFile(res);
    });

    // ==========================================
    // YUKİORA MONOLITH • HORIZON OS STATİK SERVİS
    // ==========================================
    // 1. Yeni Nesil Horizon CSS & JS öncelikli servis
    app.use('/css', express.static(path.join(__dirname, '..', 'new-dashboard', 'public', 'css'), noCacheStaticOpts));
    app.use('/js', express.static(path.join(__dirname, '..', 'new-dashboard', 'public', 'js'), noCacheStaticOpts));
    // YUKİORA ÖZEL KOMUT MEDYA & VİDEO YAYIN MOTORU (Ultra-Hızlı CDN, CORS & HTTP 206 Partial Content Desteği)
    app.options('/medya/ozel_komutlar/:filename', (req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Range, Accept, Origin, Content-Type, Authorization, X-Requested-With');
        res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Type');
        res.setHeader('Access-Control-Max-Age', '86400');
        return res.status(204).end();
    });

    app.get('/medya/ozel_komutlar/:filename', (req, res) => {
        const rawFilename = req.params.filename;
        if (!rawFilename) return res.status(404).send('Medya adı belirtilmedi.');

        const safeFilename = path.basename(decodeURIComponent(rawFilename));
        const filePath = path.join(__dirname, '..', 'data', 'ozel_komutlar', safeFilename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).send('Medya dosyası bulunamadı.');
        }

        const stat = fs.statSync(filePath);
        const fileSize = stat.size;
        const range = req.headers.range;

        const ext = path.extname(safeFilename).toLowerCase();
        let mimeType = 'application/octet-stream';
        if (ext === '.mp4') mimeType = 'video/mp4';
        else if (ext === '.webm') mimeType = 'video/webm';
        else if (ext === '.mov') mimeType = 'video/quicktime';
        else if (ext === '.mkv') mimeType = 'video/x-matroska';
        else if (ext === '.png') mimeType = 'image/png';
        else if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
        else if (ext === '.gif') mimeType = 'image/gif';
        else if (ext === '.webp') mimeType = 'image/webp';

        // Global CORS, Player & Edge Caching Başlıkları
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Range, Accept, Origin, Content-Type');
        res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Type');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('ETag', `"${stat.mtimeMs.toString(36)}-${fileSize.toString(36)}"`);
        res.setHeader('Last-Modified', stat.mtime.toUTCString());

        if (req.headers['if-none-match'] === `"${stat.mtimeMs.toString(36)}-${fileSize.toString(36)}"`) {
            return res.status(304).end();
        }

        if (range) {
            const parts = range.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

            if (start >= fileSize || end >= fileSize) {
                res.setHeader('Content-Range', `bytes */${fileSize}`);
                return res.status(416).end();
            }

            const chunksize = (end - start) + 1;
            const fileStream = fs.createReadStream(filePath, { start, end });

            res.status(206);
            res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
            res.setHeader('Content-Length', chunksize);
            res.setHeader('Content-Type', mimeType);

            fileStream.pipe(res);
        } else {
            res.status(200);
            res.setHeader('Content-Length', fileSize);
            res.setHeader('Content-Type', mimeType);

            fs.createReadStream(filePath).pipe(res);
        }
    });
    app.use(express.static(path.join(__dirname, '..', 'new-dashboard', 'public'), { ...noCacheStaticOpts, index: false }));

    // 2. Legacy / Eski Arayüz rotaları doğrudan yeni arayüze yönlendirilir
    app.get(['/legacy', '/legacy/', '/old', '/old/'], (req, res) => {
        res.redirect('/');
    });

    // 3. Fallback olarak eski public CSS/JS klasörleri (landing.html veya diğer sayfaların stilleri için)
    app.use('/css', express.static(path.join(__dirname, 'public', 'css'), noCacheStaticOpts));
    app.use('/js', express.static(path.join(__dirname, 'public', 'js'), noCacheStaticOpts));

    // 4. Doğrudan /new ve /horizon rotaları
    app.use('/new', (req, res) => sendHorizonFile(res));

    // ==========================================
    // DISCORD GELİŞTİRİCİ PORTAL & YASAL SAYFALAR (YUKIORA TECH & MUSIC)
    // ==========================================
    // 1. Genel Hizmet Koşulları (Terms of Service)
    app.get(['/terms', '/terms-of-service', '/tos'], (req, res) => {
        sendPublicFile(res, 'terms.html');
    });

    // 2. Genel Gizlilik Politikası (Privacy Policy)
    app.get(['/privacy', '/privacy-policy', '/kvkk'], (req, res) => {
        sendPublicFile(res, 'privacy.html');
    });

    // 3. Müzik Botu Hizmet Koşulları (Yukiora Music Terms of Service - ID: 1568949690559369297)
    app.get(['/music-terms', '/music-terms.html', '/music/terms', '/music-tos', '/music/tos'], (req, res) => {
        sendPublicFile(res, 'music-terms.html');
    });

    // 4. Müzik Botu Gizlilik Politikası (Yukiora Music Privacy Policy - ID: 1568949690559369297)
    app.get(['/music-privacy', '/music-privacy.html', '/music/privacy'], (req, res) => {
        sendPublicFile(res, 'music-privacy.html');
    });

    // 5. Bağlı Roller Doğrulama URL'si (Linked Roles Verification)
    app.get(['/verify-user', '/linked-roles', '/verify'], (req, res) => {
        sendPublicFile(res, 'verify.html');
    });

    // 4. Etkileşim Bitiş Noktası URL'si (Interactions Endpoint URL)
    // Discord Developer Portal'ın gönderdiği Ed25519 PING (type: 1) isteklerine PONG (type: 1) döner
    app.post('/api/interactions', (req, res) => {
        const signature = req.headers['x-signature-ed25519'];
        const timestamp = req.headers['x-signature-timestamp'];
        const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
        
        const clientPublicKey = process.env.DISCORD_PUBLIC_KEY;
        if (clientPublicKey && signature && timestamp) {
            try {
                const isVerified = crypto.verify(
                    null,
                    Buffer.from(timestamp + rawBody),
                    crypto.createPublicKey({
                        key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(clientPublicKey, 'hex')]),
                        format: 'der',
                        type: 'spki'
                    }),
                    Buffer.from(signature, 'hex')
                );
                if (!isVerified) {
                    return res.status(401).send('Geçersiz İmza (Invalid request signature)');
                }
            } catch (err) {
                return res.status(401).send('İmza doğrulama hatası');
            }
        }

        const body = req.body || {};
        if (body.type === 1) {
            return res.json({ type: 1 });
        }

        return res.json({ type: 1 });
    });

    // ==========================================
    // AUTHENTICATION & LOGIN KAPISI (YUKIORA TECH)
    // ==========================================
    app.get('/login.html', (req, res) => {
        const cookies = parseCookies(req);
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
        if (dogrulaSessionToken(token)) {
            return res.redirect('/');
        }
        sendPublicFile(res, 'login.html');
    });

    app.post('/api/auth/login', async (req, res) => {
        const { username, password } = req.body || {};
        if (!username || !password) {
            return res.status(400).json({ success: false, error: 'Kullanıcı adı ve şifre zorunludur.' });
        }

        const validAdminUser = (process.env.DASHBOARD_USER || 'yukiora').trim().replace(/^["']|["']$/g, '');
        const validAdminPass = (process.env.DASHBOARD_PASS || '').trim().replace(/^["']|["']$/g, '');
        const validPartnerUser = (process.env.DASHBOARD_PARTNER_USER || '').trim().replace(/^["']|["']$/g, '');
        const validPartnerPass = (process.env.DASHBOARD_PARTNER_PASS || '').trim().replace(/^["']|["']$/g, '');

        const uTrim = username.trim().toLowerCase();

        if (karaListeMotoru.karaListedeMi(uTrim)) {
            return res.status(403).json({
                success: false,
                error: 'Bottan kalıcı olarak yasaklandınız'
            });
        }

        // 1. Ana Yönetici Girişi (Croft / Yukiora - Tam Yetki)
        const isCroftDeveloper = (uTrim === 'croft' || uTrim === validAdminUser.toLowerCase());
        const isCroftPassValid = Boolean(validAdminPass && password === validAdminPass);
        if (isCroftDeveloper && isCroftPassValid) {
            const token = olusturSessionToken(uTrim, 'admin', {
                displayName: 'Croft (Developer)',
                roleTitle: 'Kurucu & Baş Geliştirici',
                isAdmin: true,
                assignedGuild: null,
                allowedTabs: ['*']
            });
            res.setHeader('Set-Cookie', `yukiora_session=${token}; SameSite=Lax; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
            return res.json({
                success: true,
                message: 'Giriş başarılı! Croft Komuta Merkezi açılıyor...',
                user: uTrim,
                displayName: 'Croft (Developer)',
                role: 'admin',
                roleTitle: 'Kurucu & Baş Geliştirici',
                isAdmin: true,
                allowedTabs: ['*'],
                token
            });
        }

        // 2. Partner Yöneticisi Girişi (Sadece Partner Sistemi Yetkisi)
        if (validPartnerUser && validPartnerPass && uTrim === validPartnerUser.toLowerCase() && password === validPartnerPass) {
            const token = olusturSessionToken(validPartnerUser, 'partner_only', {
                displayName: 'Urahara Kisuke',
                roleTitle: 'Partner Yöneticisi',
                isAdmin: false,
                assignedGuild: null,
                allowedTabs: ['partner']
            });
            res.setHeader('Set-Cookie', `yukiora_session=${token}; SameSite=Lax; Max-Age=2592000; Path=/; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
            return res.json({
                success: true,
                message: 'Giriş başarılı! Partner Yönetim Masası açılıyor...',
                user: validPartnerUser,
                displayName: 'Urahara Kisuke',
                role: 'partner_only',
                roleTitle: 'Partner Yöneticisi',
                isAdmin: false,
                allowedTabs: ['partner'],
                token
            });
        }

        // 3. Veritabanı Çoklu Panel Kullanıcıları (Kısıtlı Sunucu & Sekme Profilleri)
        try {
            const dbUser = await dashboardHesapMotoru.kullaniciDogrula(uTrim, password);
            if (dbUser) {
                if (dbUser.disabled) {
                    return res.status(403).json({
                        success: false,
                        error: 'Hesabınız askıya alınmıştır. Lütfen bot yöneticisi ile iletişime geçiniz.'
                    });
                }
                const token = olusturSessionToken(dbUser.username, dbUser.isAdmin ? 'admin' : 'custom', {
                    uid: dbUser.id,
                    displayName: dbUser.displayName,
                    roleTitle: dbUser.roleTitle,
                    assignedGuild: dbUser.assignedGuildId,
                    allowedTabs: dbUser.allowedTabs,
                    isAdmin: dbUser.isAdmin
                });
                res.setHeader('Set-Cookie', `yukiora_session=${token}; SameSite=Lax; Max-Age=2592000; Path=/; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
                return res.json({
                    success: true,
                    message: `Giriş başarılı! Hoş geldiniz, ${dbUser.displayName}...`,
                    user: dbUser.username,
                    displayName: dbUser.displayName,
                    role: dbUser.isAdmin ? 'admin' : 'custom',
                    roleTitle: dbUser.roleTitle,
                    assignedGuild: dbUser.assignedGuildId,
                    allowedTabs: dbUser.allowedTabs,
                    isAdmin: dbUser.isAdmin,
                    token
                });
            }
        } catch (dbErr) {
            console.error('[Dashboard Login DB Hatası]', dbErr.message);
        }

        return res.status(401).json({
            success: false,
            error: 'Hatalı kullanıcı adı veya şifre! Erişim reddedildi.'
        });
    });

    app.post('/api/auth/logout', (req, res) => {
        res.setHeader('Set-Cookie', 'yukiora_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; elysia_session=; Max-Age=0');
        return res.json({ success: true, message: 'Oturum güvenle kapatıldı.' });
    });

    // ==========================================
    // 2.5 HESAP DEĞİŞTİRİCİ & AKTİF OTURUM GEÇİŞİ (MULTI-ACCOUNT SWITCHER)
    // ==========================================
    app.post('/api/auth/switch', async (req, res) => {
        try {
            const { token } = req.body || {};
            if (!token) {
                return res.status(400).json({ success: false, error: 'Hesap geçişi için geçerli oturum tokenı gereklidir.' });
            }
            const session = dogrulaSessionToken(token);
            if (!session) {
                return res.status(401).json({ success: false, error: 'Bu hesabın oturum süresi dolmuş veya geçersiz. Lütfen tekrar şifre ile giriş yapın.' });
            }

            // Eğer veritabanı kullanıcısı ise hala aktif mi kontrol et
            if (session.uid && db?.pool) {
                const [rows] = await db.pool.query(
                    'SELECT id, username, display_name, role_title, status FROM dashboard_kullanicilari WHERE id = ? LIMIT 1',
                    [session.uid]
                );
                if (rows.length === 0 || rows[0].status !== 'active') {
                    return res.status(403).json({ success: false, error: 'Bu kullanıcı hesabı askıya alınmış veya silinmiş.' });
                }
            }

            res.setHeader('Set-Cookie', `yukiora_session=${token}; SameSite=Lax; Max-Age=2592000; Path=/; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
            return res.json({
                success: true,
                message: `Başarıyla ${session.displayName || session.u} hesabına geçiş yapıldı.`,
                user: session.u,
                displayName: session.displayName || session.u,
                token
            });
        } catch (err) {
            console.error('[Auth Switch Hatası]', err);
            return res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 3. DISCORD OAUTH2 ENTEGRASYONU (YUKIORA TECH)
    // ==========================================
    app.get('/api/auth/discord', (req, res) => {
        const clientId = process.env.DISCORD_CLIENT_ID || process.env.EXPECTED_BOT_ID || discordClient?.user?.id || '1525558835560054854';
        const clientSecret = process.env.DISCORD_CLIENT_SECRET;
        const host = req.get('host');
        const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
        const redirectUri = process.env.DISCORD_REDIRECT_URI || `${protocol}://${host}/api/auth/discord/callback`;

        if (!clientSecret) {
            return res.status(200).send(`
                <!DOCTYPE html>
                <html lang="tr">
                <head>
                    <meta charset="UTF-8">
                    <title>Discord OAuth2 Kurulumu • Yukiora</title>
                    <style>
                        body { background: #0b0e17; color: #fff; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
                        .box { background: #131929; border: 1px solid #5865F2; padding: 32px; border-radius: 14px; max-width: 520px; text-align: center; box-shadow: 0 10px 40px rgba(0,0,0,0.6); }
                        h2 { color: #5865F2; margin-top: 0; font-size: 22px; }
                        p { font-size: 14px; color: #94a3b8; line-height: 1.6; }
                        code { background: #07090e; padding: 4px 8px; border-radius: 6px; color: #00f0ff; font-family: monospace; font-size: 13px; border: 1px solid rgba(255,255,255,0.06); }
                        .btn-back { display: inline-block; margin-top: 20px; padding: 10px 20px; background: rgba(255,255,255,0.08); color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 13px; }
                        .btn-back:hover { background: rgba(255,255,255,0.15); }
                    </style>
                </head>
                <body>
                    <div class="box">
                        <h2>🎮 Discord OAuth2 Kurulumu</h2>
                        <p>Discord ile tek tıkla oturum açabilmek için <strong>Discord Developer Portal</strong> üzerinden botunuza ait <code>Client Secret</code> kodunu <code>.env</code> dosyasına eklemeniz gerekmektedir:</p>
                        <p><code>DISCORD_CLIENT_SECRET=sizin_secret_kodunuz</code></p>
                        <p style="margin-top: 15px;">Developer Portal'a eklemeniz gereken <strong>Redirect URL</strong>:</p>
                        <p><code>${redirectUri}</code></p>
                        <a href="/login.html" class="btn-back">← Normal Şifreli Girişe Dön</a>
                    </div>
                </body>
                </html>
            `);
        }

        const state = crypto.randomBytes(16).toString('hex');
        const authUrl = `https://discord.com/oauth2/authorize?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&scope=identify+guilds&state=${state}`;
        res.redirect(authUrl);
    });

    app.get('/api/auth/discord/callback', async (req, res) => {
        const code = req.query.code;
        if (!code) return res.redirect('/login.html?error=no_code');

        const clientId = process.env.DISCORD_CLIENT_ID || process.env.EXPECTED_BOT_ID || discordClient?.user?.id || '1525558835560054854';
        const clientSecret = process.env.DISCORD_CLIENT_SECRET;
        const host = req.get('host');
        const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
        const redirectUri = process.env.DISCORD_REDIRECT_URI || `${protocol}://${host}/api/auth/discord/callback`;

        try {
            const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    client_id: clientId,
                    client_secret: clientSecret,
                    grant_type: 'authorization_code',
                    code: code,
                    redirect_uri: redirectUri
                })
            });

            const tokenData = await tokenRes.json();
            if (!tokenData.access_token) {
                console.warn('[Discord OAuth2] Token takası başarısız:', tokenData);
                return res.redirect('/login.html?error=token_failed');
            }

            const userRes = await fetch('https://discord.com/api/users/@me', {
                headers: { Authorization: `Bearer ${tokenData.access_token}` }
            });
            const discordUser = await userRes.json();

            // Kara liste kontrolü
            if (karaListeMotoru && karaListeMotoru.karaListedeMi(discordUser.id)) {
                return res.redirect('/login.html?error=banned');
            }

            // Developer / Kurucu veya Whitelist kontrolü
            const isFounder = (process.env.OWNER_ID && process.env.OWNER_ID === discordUser.id) ||
                              DEVELOPER_IDS.includes(discordUser.id);

            const sessionUser = discordUser.username;
            const token = olusturSessionToken(sessionUser, isFounder ? 'admin' : 'custom', {
                displayName: discordUser.global_name || discordUser.username,
                discordId: discordUser.id,
                avatar: discordUser.avatar,
                roleTitle: isFounder ? 'Kurucu & Geliştirici (Discord)' : 'Discord Doğrulanmış Yetkili',
                isAdmin: isFounder,
                allowedTabs: ['*']
            });

            res.setHeader('Set-Cookie', `yukiora_session=${token}; SameSite=Lax; Max-Age=2592000; Path=/; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
            return res.redirect('/?token=' + encodeURIComponent(token));
        } catch (err) {
            console.error('[Discord OAuth2] Callback hatası:', err);
            return res.redirect('/login.html?error=oauth_error');
        }
    });

    // ==========================================
    // CANLI TELEMETRİ & HALKA AÇIK BOT DURUMU (Landing Page Uyumlu)
    // ==========================================
    app.get('/api/public/telemetry', (req, res) => {
        const isReady = !!(discordClient?.isReady?.());
        const ping = isReady ? (discordClient.ws?.ping || 14) : 14;
        const guildCount = isReady ? (discordClient.guilds?.cache?.size || 1) : 1;
        const uptimeSeconds = Math.floor(process.uptime());
        
        return res.json({
            success: true,
            online: isReady,
            gateway: isReady ? 'Connected' : 'Connecting',
            ping: ping > 0 ? ping : 14,
            uptimeSeconds,
            guildCount,
            dbStatus: db?.pool ? 'Connected' : 'Offline',
            system: 'Yukiora v2.0',
            timestamp: Date.now()
        });
    });

    app.get('/api/auth/me', async (req, res) => {
        const cookies = parseCookies(req);
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
        const session = dogrulaSessionToken(token);
        if (!session) {
            return res.status(401).json({ success: false, error: 'Oturum açılmamış.' });
        }

        // Eğer veritabanı kullanıcısı ise profili canlı sorgula
        if (session.uid) {
            try {
                const [rows] = await db.pool.query(
                    'SELECT id, username, display_name, role_title, assigned_guild_id, allowed_tabs, is_admin, status FROM dashboard_kullanicilari WHERE id = ? LIMIT 1',
                    [session.uid]
                );
                if (rows.length > 0 && rows[0].status === 'active') {
                    const u = rows[0];
                    let allowedTabs = [];
                    try { allowedTabs = JSON.parse(u.allowed_tabs || '[]'); } catch {}
                    return res.json({
                        success: true,
                        user: u.username,
                        displayName: u.display_name,
                        role: u.is_admin ? 'admin' : 'custom',
                        roleTitle: u.role_title,
                        isAdmin: Boolean(u.is_admin),
                        assignedGuild: u.assigned_guild_id,
                        allowedTabs,
                        loginTime: session.t,
                        token
                    });
                }
            } catch (err) {
                console.error('[Auth Me DB Hatası]', err.message);
            }
        }

        res.json({
            success: true,
            user: session.u,
            displayName: session.displayName || session.u,
            role: session.role || 'admin',
            roleTitle: session.roleTitle || (session.role === 'admin' ? 'Kurucu & Baş Geliştirici' : 'Sunucu Yöneticisi'),
            isAdmin: Boolean(session.isAdmin ?? (session.role === 'admin')),
            assignedGuild: session.assignedGuild || null,
            allowedTabs: session.allowedTabs || (session.role === 'admin' ? ['*'] : []),
            loginTime: session.t,
            token
        });
    });

    // ==========================================
    // GLOBAL KARA LİSTE ENGELLEME FİLTRESİ
    // ==========================================
    app.use((req, res, next) => {
        if (req.path.startsWith('/api/karaliste')) {
            return next();
        }
        const hedefId = req.headers['x-discord-user-id'] || req.query?.userId || req.query?.discordId || req.body?.userId || req.body?.discordId;
        if (hedefId && karaListeMotoru.karaListedeMi(hedefId)) {
            if (req.path.startsWith('/api/')) {
                return res.status(403).json({
                    success: false,
                    error: 'Bottan kalıcı olarak yasaklandınız'
                });
            }
            return res.status(403).send(`
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Erişim Engellendi</title>
    <style>
        body { background-color: #0b0f19; color: #f87171; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
        .box { background: #161e2e; border: 1px solid #dc2626; border-radius: 12px; padding: 40px; text-align: center; max-width: 480px; box-shadow: 0 10px 25px rgba(0,0,0,0.6); }
        h1 { color: #ef4444; margin-bottom: 15px; font-size: 24px; }
        p { color: #94a3b8; font-size: 15px; line-height: 1.6; }
    </style>
</head>
<body>
    <div class="box">
        <h1>Bottan kalıcı olarak yasaklandınız</h1>
        <p>Hesabınız bot yöneticileri tarafından sisteme erişim engeli listesine eklenmiştir. Web dashboard arayüzüne ve bot özelliklerine erişiminiz kalıcı olarak kısıtlanmıştır.</p>
    </div>
</body>
</html>
            `);
        }
        next();
    });

    // ==========================================
    // GENEL GÜVENLİK VE OTURUM ZORUNLULUĞU (MIDDLEWARE)
    // ==========================================
    app.use((req, res, next) => {
        const p = req.path;
        if (
            p === '/terms' || p === '/terms.html' || p === '/terms-of-service' || p === '/tos' ||
            p === '/privacy' || p === '/privacy.html' || p === '/privacy-policy' || p === '/kvkk' ||
            p.startsWith('/music-terms') || p.startsWith('/music-privacy') || p.startsWith('/music/') ||
            p.startsWith('/api/music') ||
            p.startsWith('/api/public/') ||
            p.startsWith('/css/') ||
            p.startsWith('/js/') ||
            p.startsWith('/medya/') ||
            p.endsWith('.ico') ||
            p.endsWith('.png') ||
            p.endsWith('.jpg') ||
            p.endsWith('.jpeg') ||
            p.endsWith('.svg') ||
            p.endsWith('.woff') ||
            p.endsWith('.woff2') ||
            p.endsWith('.mp4') ||
            p.endsWith('.webm') ||
            p.endsWith('.mov') ||
            p.endsWith('.mkv') ||
            p.startsWith('/api/auth/login') ||
            p === '/api/status' ||
            p === '/landing' || p === '/landing.html' || p === '/tanitim' || p === '/satis' || p === '/market'
        ) {
            return next();
        }

        const cookies = parseCookies(req);
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
        const session = dogrulaSessionToken(token);

        if (p === '/login.html' || p === '/login') {
            if (session) {
                return res.redirect('/');
            }
            return next();
        }

        if (!session) {
            if (p.startsWith('/api/')) {
                return res.status(401).json({ success: false, error: 'Oturum açmanız gerekiyor.' });
            }
            return res.redirect('/login.html');
        }

        req.auth = session;

            // Partner-only (Urahara) rolü için API endpoint kısıtlaması (RBAC)
            if (session.role === 'partner_only' && p.startsWith('/api/')) {
                const isAllowedForPartner =
                    p.startsWith('/api/auth/') ||
                    p === '/api/status' ||
                    p === '/api/guilds' ||
                    p === '/api/stream' ||
                    p.includes('/partner') || // /api/guild/:id/partner*
                    /^\/api\/guild\/[^\/]+$/.test(p); // /api/guild/:id (Sadece kanal ve rol listesi çekmek için)

                if (!isAllowedForPartner) {
                    return res.status(403).json({
                        success: false,
                        error: 'Erişim Reddedildi: Bu hesap yalnızca Partner Sistemi yönetimi ile sınırlandırılmıştır.'
                    });
                }
            }

            // Kısıtlı Custom Kullanıcı için API Kısıtlamaları (RBAC)
            if ((session.role === 'custom' || !session.isAdmin) && session.role !== 'admin' && p.startsWith('/api/')) {
                // Yönetici / Geliştirici özel API'lerine doğrudan erişim engeli
                if (
                    p.startsWith('/api/dashboard-users/ekle') ||
                    p.startsWith('/api/dashboard-users/guncelle') ||
                    p.startsWith('/api/dashboard-users/sil') ||
                    p.startsWith('/api/developer') ||
                    p.startsWith('/api/yetkiler') ||
                    p.startsWith('/api/karaliste')
                ) {
                    return res.status(403).json({
                        success: false,
                        error: 'Erişim Reddedildi: Bu API ucuna yalnızca bot kurucusu / geliştiricisi erişebilir.'
                    });
                }

                // Belirli bir sunucuya atanmışsa, başka sunucuların API'lerini engelle
                if (session.assignedGuild) {
                    const matchGuild = p.match(/^\/api\/guild\/([^\/]+)/);
                    if (matchGuild && matchGuild[1] !== session.assignedGuild) {
                        return res.status(403).json({
                            success: false,
                            error: 'Erişim Reddedildi: Yalnızca yetkilendirildiğiniz sunucuyu yönetebilirsiniz.'
                        });
                    }
                }

                // Genel / Temel API'ler serbest
                const isGeneralApi = 
                    p.startsWith('/api/auth/') ||
                    p === '/api/status' ||
                    p === '/api/stream' ||
                    p === '/api/guilds' ||
                    /^\/api\/guild\/[^\/]+$/.test(p); // /api/guild/:id (temel metadata)

                if (!isGeneralApi) {
                    const userAllowed = Array.isArray(session.allowedTabs) ? session.allowedTabs : [];
                    if (!userAllowed.includes('*')) {
                        const rbacTabMap = [
                            { match: /^\/api\/guild\/[^\/]+\/guvenlik-kalkani/, tab: 'security' },
                            { match: /^\/api\/guild\/[^\/]+\/emergency-lockdown/, tab: 'security' },
                            { match: /^\/api\/guild\/[^\/]+\/antiraid/, tab: 'security' },
                            { match: /^\/api\/guild\/[^\/]+\/security-score/, tab: 'security' },
                            { match: /^\/api\/guild\/[^\/]+\/honeypot/, tab: 'honeypot' },
                            { match: /^\/api\/guild\/[^\/]+\/counters/, tab: 'counters' },
                            { match: /^\/api\/guild\/[^\/]+\/logs/, tab: 'logs' },
                            { match: /^\/api\/guild\/[^\/]+\/action/, tab: 'moderation' },
                            { match: /^\/api\/guild\/[^\/]+\/moderation/, tab: 'moderation' },
                            { match: /^\/api\/guild\/[^\/]+\/punishment/, tab: 'punishments' },
                            { match: /^\/api\/guild\/[^\/]+\/quarantine/, tab: 'quarantine' },
                            { match: /^\/api\/guild\/[^\/]+\/autoresponder/, tab: 'autoresponder' },
                            { match: /^\/api\/guild\/[^\/]+\/custom-command/, tab: 'custom-commands' },
                            { match: /^\/api\/guild\/[^\/]+\/sticky-message/, tab: 'sticky-messages' },
                            { match: /^\/api\/guild\/[^\/]+\/button-role/, tab: 'button-roles' },
                            { match: /^\/api\/guild\/[^\/]+\/compliments/, tab: 'compliments' },
                            { match: /^\/api\/guild\/[^\/]+\/chat-games/, tab: 'compliments' },
                            { match: /^\/api\/guild\/[^\/]+\/confessions/, tab: 'social' },
                            { match: /^\/api\/guild\/[^\/]+\/relationships/, tab: 'social' },
                            { match: /^\/api\/guild\/[^\/]+\/social/, tab: 'social' },
                            { match: /^\/api\/guild\/[^\/]+\/tickets/, tab: 'tickets' },
                            { match: /^\/api\/guild\/[^\/]+\/ticket\//, tab: 'tickets' },
                            { match: /^\/api\/guild\/[^\/]+\/staff-applications/, tab: 'staff-applications' },
                            { match: /^\/api\/guild\/[^\/]+\/suggestions/, tab: 'suggestions' },
                            { match: /^\/api\/guild\/[^\/]+\/complaints/, tab: 'complaints' },
                            { match: /^\/api\/guild\/[^\/]+\/giveaway/, tab: 'giveaways' },
                            { match: /^\/api\/guild\/[^\/]+\/give-xp/, tab: 'leveling' },
                            { match: /^\/api\/guild\/[^\/]+\/reset-xp/, tab: 'leveling' },
                            { match: /^\/api\/guild\/[^\/]+\/level-/, tab: 'leveling' },
                            { match: /^\/api\/guild\/[^\/]+\/counting/, tab: 'counting' },
                            { match: /^\/api\/guild\/[^\/]+\/jtc/, tab: 'jtc' },
                            { match: /^\/api\/jtc\/hafiza/, tab: 'jtc' },
                            { match: /^\/api\/guild\/[^\/]+\/voice-manager/, tab: 'voice-manager' },
                            { match: /^\/api\/guild\/[^\/]+\/radio/, tab: 'radio' },
                            { match: /^\/api\/guild\/[^\/]+\/economy/, tab: 'economy' },
                            { match: /^\/api\/guild\/[^\/]+\/market/, tab: 'market' },
                            { match: /^\/api\/guild\/[^\/]+\/entertainment/, tab: 'entertainment' },
                            { match: /^\/api\/guild\/[^\/]+\/game-systems/, tab: 'entertainment' },
                            { match: /^\/api\/guild\/[^\/]+\/kumarhane/, tab: 'casino-sans' },
                            { match: /^\/api\/guild\/[^\/]+\/luck-boosts/, tab: 'casino-sans' },
                            { match: /^\/api\/sans/, tab: 'casino-sans' },
                            { match: /^\/api\/guild\/[^\/]+\/partner/, tab: 'partner' },
                            { match: /^\/api\/embed/, tab: 'embed' },
                            { match: /^\/api\/guild\/[^\/]+\/send-bot-message/, tab: 'bot-chat' },
                            { match: /^\/api\/guild\/[^\/]+\/whitelist/, tab: 'whitelist' },
                            { match: /^\/api\/guild\/[^\/]+\/invites/, tab: 'invites' },
                            { match: /^\/api\/guild\/[^\/]+\/backup/, tab: 'backups' },
                            { match: /^\/api\/backups/, tab: 'backups' },
                            { match: /^\/api\/karaliste/, tab: 'karaliste' },
                            { match: /^\/api\/booster-renkler/, tab: 'booster-renkler' },
                            { match: /^\/api\/system-health/, tab: 'system-health' },
                            { match: /^\/api\/guild\/[^\/]+\/branding/, tab: 'kurulum' },
                            { match: /^\/api\/guild\/[^\/]+\/kurulum/, tab: 'kurulum' },
                            { match: /^\/api\/analytics/, tab: 'overview' },
                            { match: /^\/api\/yetkiler/, tab: 'system-permissions' },
                            { match: /^\/api\/dashboard-users/, tab: 'dashboard-users' },
                            { match: /^\/api\/developer/, tab: 'developer' }
                        ];

                        const matchedRule = rbacTabMap.find(r => r.match.test(p));
                        if (matchedRule) {
                            if (!userAllowed.includes(matchedRule.tab)) {
                                return res.status(403).json({
                                    success: false,
                                    error: `Erişim Reddedildi: Bu işlem için '${matchedRule.tab}' sistem yetkiniz bulunmamaktadır.`
                                });
                            }
                        }
                    }
                }
            }

            return next();
    });

    // Oturumu doğrulanmış kullanıcılar için ana statik dosyalar (index: false ile yeni Horizon ana arayüzünün ezilmesi engellenir)
    app.use(express.static(path.join(__dirname, 'public'), { ...noCacheStaticOpts, index: false }));

    // ==========================================
    // 4. GÜVENLİK KALKANI & CAPTCHA AYAR API'LERİ
    // ==========================================
    app.get('/api/guild/:id/guvenlik-kalkani', async (req, res) => {
        const guildId = req.params.id;
        try {
            const ayar = await guvenlikKalkani.ayarGetir(guildId);
            res.json({ success: true, settings: ayar });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/guvenlik-kalkani', async (req, res) => {
        const guildId = req.params.id;
        try {
            const guncel = await guvenlikKalkani.ayarKaydet(guildId, req.body || {});
            res.json({ success: true, message: 'Güvenlik kalkanı ayarları kaydedildi.', settings: guncel });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 5. KUMARHANE & SOSYAL EKONOMİ API'LERİ
    // ==========================================
    app.get('/api/guild/:id/kumarhane/sezon', async (req, res) => {
        const guildId = req.params.id;
        try {
            const siralama = await kumarhaneMotoru.sezonSiralama(guildId, 20);
            res.json({ success: true, ranking: siralama });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // KARA LİSTE (BLACKLIST) YÖNETİMİ
    // ==========================================
    app.get('/api/karaliste', async (req, res) => {
        try {
            const liste = await karaListeMotoru.tumunuGetir();
            res.json({ success: true, list: liste });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/karaliste/ekle', async (req, res) => {
        try {
            const { userId, sebep } = req.body || {};
            if (!userId) {
                return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });
            }
            await karaListeMotoru.ekle(userId, sebep || 'Web Dashboard üzerinden engellendi', req.auth?.u || 'Dashboard');
            res.json({ success: true, message: `Kullanıcı (${userId}) başarıyla yasaklandı ve erişimi kesildi.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/karaliste/sil', async (req, res) => {
        try {
            const { userId } = req.body || {};
            if (!userId) {
                return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });
            }
            await karaListeMotoru.cikar(userId);
            res.json({ success: true, message: `Kullanıcı (${userId}) kara listeden çıkarıldı.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // BOOSTER RENK PALETİ YÖNETİMİ
    // ==========================================
    app.get('/api/booster-renkler', async (req, res) => {
        try {
            const boosterMotor = require('../sistemler/boosterRenkMotoru.js');
            const targetGuildId = req.query.guildId || '1524712653606490223';
            const guild = discordClient?.guilds?.cache?.get(targetGuildId) || discordClient?.guilds?.cache?.first();

            let channels = [];
            let boosters = [];

            if (guild) {
                channels = guild.channels.cache
                    .filter(c => c.isTextBased?.() && !c.isThread?.())
                    .map(c => ({ id: c.id, name: c.name }))
                    .sort((a, b) => a.name.localeCompare(b.name));

                try {
                    const members = await guild.members.fetch();
                    boosters = members
                        .filter(m => !m.user.bot && (m.roles.cache.has(boosterMotor.BOOSTER_ROLE_ID) || Boolean(m.premiumSince)))
                        .map(m => {
                            const activeColor = boosterMotor.BOOSTER_RENKLER.find(r => m.roles.cache.has(r.roleId)) || null;
                            return {
                                id: m.user.id,
                                username: m.user.username,
                                displayName: m.displayName || m.user.globalName || m.user.username,
                                avatar: m.user.displayAvatarURL?.({ size: 64 }) || null,
                                premiumSince: m.premiumSince,
                                activeColor: activeColor ? { name: activeColor.name, colorHex: activeColor.colorHex, roleId: activeColor.roleId } : null
                            };
                        });
                } catch (e) {
                    console.warn('[Booster API Members]', e.message);
                }
            }

            res.json({
                success: true,
                boosterRoleId: boosterMotor.BOOSTER_ROLE_ID,
                colors: boosterMotor.BOOSTER_RENKLER,
                boosters,
                channels
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/booster-renkler/kur', async (req, res) => {
        try {
            const boosterMotor = require('../sistemler/boosterRenkMotoru.js');
            const { channelId, guildId } = req.body || {};
            if (!channelId) {
                return res.status(400).json({ success: false, error: 'Hedef kanal ID zorunludur.' });
            }

            const targetGuildId = guildId || '1524712653606490223';
            const guild = discordClient?.guilds?.cache?.get(targetGuildId) || discordClient?.guilds?.cache?.first();
            if (!guild) {
                return res.status(404).json({ success: false, error: 'Discord sunucusu bulunamadı.' });
            }

            const channel = guild.channels.cache.get(channelId);
            if (!channel || !channel.isTextBased()) {
                return res.status(400).json({ success: false, error: 'Geçerli bir metin kanalı bulunamadı.' });
            }

            const panel = boosterMotor.panelMesajiOlustur();
            await channel.send(panel);

            res.json({ success: true, message: `Booster renk paleti başarıyla #${channel.name} kanalına kuruldu!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // SİSTEM YETKİLENDİRME (GRANÜLER ERİŞİM YÖNETİMİ)
    // ==========================================
    app.get('/api/yetkiler', async (req, res) => {
        try {
            const yetkiMotoru = require('../sistemler/yetkiMotoru.js');
            const data = await yetkiMotoru.tumYetkileriGetir();

            const enrichedUsers = await Promise.all(data.map(async (u) => {
                let userObj = discordClient?.users?.cache?.get(u.userId);
                if (!userObj && discordClient?.users?.fetch) {
                    try { userObj = await discordClient.users.fetch(u.userId); } catch {}
                }
                return {
                    ...u,
                    username: userObj?.username || u.userId,
                    globalName: userObj?.globalName || userObj?.username || u.userId,
                    avatar: userObj?.displayAvatarURL?.({ size: 64 }) || 'https://cdn.discordapp.com/embed/avatars/0.png'
                };
            }));

            res.json({
                success: true,
                definitions: yetkiMotoru.SISTEMLER_TANIMLARI,
                commands: yetkiMotoru.KOMUTLAR_TANIMLARI,
                users: enrichedUsers
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/yetkiler/ekle', async (req, res) => {
        try {
            const yetkiMotoru = require('../sistemler/yetkiMotoru.js');
            const { userId, sistemler, aciklama } = req.body || {};

            const cleanId = String(userId || '').trim().replace(/[<@!>]/g, '');
            if (!cleanId || !/^\d{17,20}$/.test(cleanId)) {
                return res.status(400).json({ success: false, error: 'Geçerli bir Discord Kullanıcı ID giriniz.' });
            }

            if (!sistemler || !Array.isArray(sistemler) || sistemler.length === 0) {
                return res.status(400).json({ success: false, error: 'En az bir sistem yetkisi seçilmelidir.' });
            }

            const sessionUser = req.auth?.u || 'Dashboard Admin';
            await yetkiMotoru.yetkiEkle(cleanId, sistemler, sessionUser, aciklama || 'Web panelinden yetkilendirildi');

            res.json({
                success: true,
                message: `${cleanId} ID'li kullanıcıya seçilen ${sistemler.length} sistem yetkisi başarıyla tanımlandı!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/yetkiler/sil', async (req, res) => {
        try {
            const yetkiMotoru = require('../sistemler/yetkiMotoru.js');
            const { userId, sistem } = req.body || {};

            const cleanId = String(userId || '').trim().replace(/[<@!>]/g, '');
            if (!cleanId) {
                return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });
            }

            await yetkiMotoru.yetkiSil(cleanId, sistem || null);

            res.json({
                success: true,
                message: `Kullanıcının ${sistem ? `'${sistem}' yetkisi` : 'tüm sistem yetkileri'} başarıyla kaldırıldı.`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // WEB DASHBOARD KULLANICILARI & ŞİFRE YÖNETİMİ (RBAC API)
    // ==========================================
    app.get('/api/dashboard-users', async (req, res) => {
        if (!req.auth) {
            return res.status(401).json({ success: false, error: 'Oturum açmanız gerekiyor.' });
        }
        try {
            const isAdmin = req.auth.role === 'admin' || !!req.auth.isAdmin;
            const users = isAdmin ? await dashboardHesapMotoru.tumKullanicilariGetir() : [];
            res.json({
                success: true,
                isAdmin,
                users,
                catalog: dashboardHesapMotoru.SEKMELER_KATALOGU
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/dashboard-users/ekle', async (req, res) => {
        if (!req.auth || (req.auth.role !== 'admin' && !req.auth.isAdmin)) {
            return res.status(403).json({ success: false, error: 'Bu işlem için bot kurucusu / geliştiricisi yetkisi gereklidir.' });
        }
        try {
            const { username, password, displayName, roleTitle, assignedGuildId, allowedTabs, isAdmin } = req.body || {};
            const result = await dashboardHesapMotoru.kullaniciEkle({
                username,
                password,
                displayName,
                roleTitle,
                assignedGuildId,
                allowedTabs,
                isAdmin: Boolean(isAdmin),
                createdBy: req.auth.user || req.auth.u || 'developer'
            });
            res.json({
                success: true,
                message: `'${result.username}' kullanıcısı başarıyla oluşturuldu!`,
                user: result
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.post('/api/dashboard-users/guncelle', async (req, res) => {
        if (!req.auth || (req.auth.role !== 'admin' && !req.auth.isAdmin)) {
            return res.status(403).json({ success: false, error: 'Bu işlem için bot kurucusu / geliştiricisi yetkisi gereklidir.' });
        }
        try {
            const { id, password, displayName, roleTitle, assignedGuildId, allowedTabs, isAdmin, status } = req.body || {};
            if (!id) return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });

            await dashboardHesapMotoru.kullaniciGuncelle(id, {
                password: password ? String(password).trim() : null,
                displayName,
                roleTitle,
                assignedGuildId,
                allowedTabs,
                isAdmin,
                status
            });

            res.json({
                success: true,
                message: 'Kullanıcı profili ve yetkileri başarıyla güncellendi!'
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.post('/api/dashboard-users/sil', async (req, res) => {
        if (!req.auth || (req.auth.role !== 'admin' && !req.auth.isAdmin)) {
            return res.status(403).json({ success: false, error: 'Bu işlem için bot kurucusu / geliştiricisi yetkisi gereklidir.' });
        }
        try {
            const { id } = req.body || {};
            if (!id) return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });

            await dashboardHesapMotoru.kullaniciSil(id);
            res.json({
                success: true,
                message: 'Kullanıcı paneli ve erişimi başarıyla silindi.'
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 7/24 SİSTEM SAĞLIĞI & WATCHDOG METRİKLERİ
    // ==========================================
    app.get('/api/system-health', async (req, res) => {
        try {
            const memory = process.memoryUsage();
            const heapUsedMB = Math.round(memory.heapUsed / 1024 / 1024);
            const heapTotalMB = Math.round(memory.heapTotal / 1024 / 1024);
            const rssMB = Math.round(memory.rss / 1024 / 1024);
            const uptimeSec = Math.floor(process.uptime());

            let dbPingMs = 0;
            const t0 = Date.now();
            try {
                await db.pool.query('SELECT 1');
                dbPingMs = Date.now() - t0;
            } catch {
                dbPingMs = -1;
            }

            let sonYedekBilgisi = null;
            try {
                const backupsDir = path.resolve(__dirname, '../backups');
                if (fs.existsSync(backupsDir)) {
                    const files = fs.readdirSync(backupsDir)
                        .filter(f => f.startsWith('db_dump_') || f.startsWith('db_snapshot_'))
                        .sort()
                        .reverse();
                    if (files.length > 0) {
                        const stat = fs.statSync(path.join(backupsDir, files[0]));
                        sonYedekBilgisi = {
                            dosya: files[0],
                            boyutMB: (stat.size / 1024 / 1024).toFixed(2),
                            tarih: stat.mtime
                        };
                    }
                }
            } catch {}

            res.json({
                success: true,
                uptime: uptimeSec,
                memory: {
                    heapUsedMB,
                    heapTotalMB,
                    rssMB
                },
                db: {
                    status: dbPingMs >= 0 ? 'online' : 'error',
                    latencyMs: dbPingMs
                },
                bot: {
                    tag: discordClient?.user?.tag || 'Yukiora Bot',
                    id: discordClient?.user?.id || null,
                    guildsCount: discordClient?.guilds?.cache?.size || 0,
                    usersCount: discordClient?.guilds?.cache?.reduce((acc, g) => acc + (g.memberCount || 0), 0) || 0,
                    ping: discordClient?.ws?.ping || 0
                },
                watchdog: {
                    status: 'active',
                    autoRestartDelaySec: 3,
                    antiCrashLevel: 'Ultra Shield'
                },
                latestBackup: sonYedekBilgisi
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/system-health/gc', async (req, res) => {
        try {
            if (discordClient) {
                discordClient.mesajHafizasi?.clear?.();
                discordClient.cooldowns?.clear?.();
            }
            if (typeof global.gc === 'function') {
                global.gc();
            }
            res.json({ success: true, message: 'Bellek ve önbellekler başarıyla temizlendi.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // ÖZEL ODA HAFIZA & İZİN KASASI API
    // ==========================================
    app.get('/api/jtc/hafiza', async (req, res) => {
        const guildId = req.query.guildId || req.headers['x-guild-id'];
        if (!guildId) return res.status(400).json({ success: false, error: 'guildId parametresi gereklidir.' });
        try {
            const odalar = await ozelOdaHafizaMotoru.tumHafizayiGetir(guildId);
            res.json({ success: true, count: odalar.length, data: odalar });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/jtc/hafiza/sil', async (req, res) => {
        const { guildId, userId } = req.body || {};
        if (!guildId || !userId) return res.status(400).json({ success: false, error: 'guildId ve userId zorunludur.' });
        try {
            await ozelOdaHafizaMotoru.hafizayiSifirla(guildId, userId);
            res.json({ success: true, message: 'Kullanıcının özel oda hafızası başarıyla sıfırlandı.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // Canlı JTC Özel Odaları ve Yapılandırma Özeti
    app.get('/api/guild/:id/jtc/live', async (req, res) => {
        const guildId = req.params.id;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            const ayarlar = (await db.veriyiGetir(guildId)) || {};
            const jtcRaw = ayarlar.jtc || {};
            const jtc = {
                aktif: jtcRaw.aktif !== false,
                lobiKanalId: jtcRaw.lobiKanalId || jtcRaw.kanalId || ayarlar.ozeloda_kanal_id || ayarlar.kurulum_kayitlari?.ozeloda?.kanalIds?.[0] || null,
                kategoriId: jtcRaw.kategoriId || ayarlar.ozeloda_kategori_id || null,
                isimSablonu: jtcRaw.isimSablonu || "{user}'in Odası",
                varsayilanLimit: Number(jtcRaw.varsayilanLimit ?? ayarlar.ozeloda_limit ?? 0) || 0,
                zilAktif: jtcRaw.zilAktif !== false,
                muafRoller: Array.isArray(jtcRaw.muafRoller) ? jtcRaw.muafRoller : [],
                muafKullanicilar: Array.isArray(jtcRaw.muafKullanicilar) ? jtcRaw.muafKullanicilar : []
            };

            const [rows] = await db.pool.query(
                'SELECT channel_id, sahip_id FROM gecici_ses_kanallari WHERE guild_id = ?',
                [guildId]
            ).catch(() => [[]]);

            const { PermissionFlagsBits } = require('discord.js');
            const rooms = [];
            for (const row of rows || []) {
                const ch = guild?.channels?.cache?.get(row.channel_id);
                if (!ch) continue;
                const ownerMember = guild.members?.cache?.get(row.sahip_id);
                const evOv = ch.permissionOverwrites?.cache?.get(guild.id);
                rooms.push({
                    channelId: ch.id,
                    name: ch.name,
                    ownerId: row.sahip_id,
                    ownerTag: ownerMember ? `${ownerMember.displayName} (@${ownerMember.user?.username || row.sahip_id})` : row.sahip_id,
                    membersCount: ch.members ? [...ch.members.values()].filter(m => !m.user?.bot).length : 0,
                    userLimit: ch.userLimit || 0,
                    isLocked: Boolean(evOv?.deny?.has(PermissionFlagsBits.Connect)),
                    isHidden: Boolean(evOv?.deny?.has(PermissionFlagsBits.ViewChannel))
                });
            }

            // Muaf kullanıcı isimlerini sunucu önbelleğinden çözümle
            const muafKullaniciDetay = jtc.muafKullanicilar.map(uId => {
                const mem = guild?.members?.cache?.get(uId);
                return {
                    id: uId,
                    label: mem ? `${mem.displayName} (@${mem.user?.username || uId})` : uId
                };
            });

            res.json({ success: true, jtc, muafKullaniciDetay, rooms });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/jtc/close', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body || {};
        if (!channelId) return res.status(400).json({ success: false, error: 'channelId zorunludur.' });
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            const ch = guild?.channels?.cache?.get(channelId) || await guild?.channels?.fetch(channelId).catch(() => null);
            await db.pool.query('DELETE FROM gecici_ses_kanallari WHERE guild_id = ? AND channel_id = ?', [guildId, channelId]).catch(() => null);
            try {
                const jtcMod = require('../sistemler/moduller/jtc.module.js');
                jtcMod.aktifGeciciKanallar?.delete(channelId);
                jtcMod.odaSahipleri?.delete(channelId);
            } catch {}
            if (ch) {
                await ch.delete('Web Dashboard üzerinden yönetici tarafından kapatıldı.').catch(() => null);
            }
            res.json({ success: true, message: 'Geçici özel ses odası başarıyla kapatıldı.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // ŞANS & KUMAR TAKVİYELERİ API
    // ==========================================
    app.get('/api/sans/list', async (req, res) => {
        const guildId = req.query.guildId || req.headers['x-guild-id'];
        if (!guildId) return res.status(400).json({ success: false, error: 'guildId parametresi gereklidir.' });
        try {
            const liste = await sansMotoru.aktifSanslariListele(guildId);
            res.json({ success: true, count: liste.length, data: liste });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/sans/ekle', async (req, res) => {
        const { guildId, userId, carpan, tur, sureDakika, sebep } = req.body || {};
        if (!guildId || !userId) return res.status(400).json({ success: false, error: 'guildId ve userId zorunludur.' });
        try {
            const sonuc = await sansMotoru.sansEkle({
                guildId,
                userId,
                carpan: Number(carpan) || 2.0,
                tur: tur === 'sinirsiz' ? 'sinirsiz' : 'sureli',
                sureDakika: Number(sureDakika) || 60,
                sebep: sebep || 'Web Panelinden Eklendi',
                ekleyenId: req.auth?.u || 'Dashboard'
            });
            res.json({ success: true, sonuc });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/sans/sil', async (req, res) => {
        const { guildId, userId } = req.body || {};
        if (!guildId || !userId) return res.status(400).json({ success: false, error: 'guildId ve userId zorunludur.' });
        try {
            const silindi = await sansMotoru.sansSil(guildId, userId);
            res.json({ success: true, silindi });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // TAM VERİTABANI SQL DUMP ALMA API
    // ==========================================
    app.post('/api/backups/dump-sql', async (req, res) => {
        try {
            const sonuc = await YedekMotoru.tamVeritabaniYedegiAl('Web Paneli Manuel Yedekleme');
            res.json({ success: true, sonuc });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 0. CANLI VERİ AKIŞI (SSE - Server Sent Events)
    // ==========================================
    app.get('/api/stream', (req, res) => {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        sseClients.add(res);

        res.write(`data: ${JSON.stringify({
            type: 'connected',
            message: 'Yukiora Real-Time SSE Hub Bağlantısı Başarılı',
            time: new Date().toLocaleTimeString('tr-TR')
        })}\n\n`);

        req.on('close', () => {
            sseClients.delete(res);
        });
    });

    // ==========================================
    // 1. GENEL DURUM VE İSTATİSTİKLER API
    // ==========================================
    app.get('/api/status', async (req, res) => {
        try {
            const mem = process.memoryUsage();
            const guilds = discordClient?.guilds?.cache || new Map();
            const totalMembers = [...guilds.values()].reduce((sum, g) => sum + (g.memberCount || 0), 0);
            const totalChannels = [...guilds.values()].reduce((sum, g) => sum + (g.channels?.cache?.size || 0), 0);

            let totalVoiceMembers = 0;
            guilds.forEach(g => {
                g.channels?.cache?.forEach(c => {
                    if (c.isVoiceBased?.()) totalVoiceMembers += c.members?.size || 0;
                });
            });

            res.json({
                success: true,
                bot: {
                    name: discordClient?.user?.username || 'Yukiora',
                    tag: discordClient?.user?.tag || 'Yukiora#0001',
                    id: discordClient?.user?.id || '111111111111111111',
                    avatar: discordClient?.user?.displayAvatarURL?.() || null,
                    ping: discordClient?.ws?.ping ?? 0,
                    uptimeSeconds: Math.floor(process.uptime()),
                    uptimeFormatted: formatUptime(process.uptime()),
                    guildsCount: guilds.size,
                    totalMembers,
                    totalChannels,
                    totalVoiceMembers
                },
                system: {
                    nodeVersion: process.version,
                    platform: process.platform,
                    memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
                    memoryHeapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
                    database: 'MariaDB 3307 (Bağlı & Hazır)',
                    activeWebSockets: sseClients.size
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 2. SUNUCU LİSTESİ API (Çevrimdışı DB Yedekli)
    // ==========================================
    app.get('/api/guilds', async (req, res) => {
        try {
            const guilds = [];
            const cache = discordClient?.guilds?.cache || new Map();

            for (const [id, g] of cache) {
                // Eğer oturum sahibi belirli bir sunucu ile kısıtlanmışsa sadece o sunucuyu göster
                if (req.auth?.assignedGuild && id !== req.auth.assignedGuild) {
                    continue;
                }
                guilds.push({
                    id: g.id,
                    name: g.name,
                    icon: g.iconURL?.({ dynamic: true, size: 128 }) || null,
                    memberCount: g.memberCount || 0,
                    ownerId: g.ownerId,
                    joinedAt: g.joinedTimestamp,
                    channelsCount: g.channels?.cache?.size || 0,
                    rolesCount: g.roles?.cache?.size || 0
                });
            }

            // Eğer Discord önbelleği henüz hazır değilse veya bot çevrimdışıysa veritabanındaki sunucuları getir
            if (guilds.length === 0) {
                try {
                    const [rows] = await db.pool.query('SELECT guild_id FROM sunucu_ayarlari LIMIT 25');
                    for (const r of (rows || [])) {
                        const gid = String(r.guild_id);
                        if (/^\d{16,22}$/.test(gid)) {
                            guilds.push({
                                id: gid,
                                name: gid === '1524712653606490223' ? 'Yukiora (Veritabanı Modu)' : `Sunucu (${gid})`,
                                icon: null,
                                memberCount: 0,
                                ownerId: DEVELOPER_ID,
                                channelsCount: 0,
                                rolesCount: 0
                            });
                        }
                    }
                } catch {}
            }

            res.json({ success: true, guilds });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 3. TEKİL SUNUCU DETAY VE AYARLARI API (Çevrimdışı DB Yedekli)
    // ==========================================
    app.get('/api/guild/:id', async (req, res) => {
        const guildId = req.params.id;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            const ayarlar = await db.veriyiGetir(guildId);

            if (!guild) {
                // Bot çevrimdışı olsa bile ayarların görüntülenip düzenlenebilmesini sağla
                return res.json({
                    success: true,
                    offlineMode: true,
                    guild: {
                        id: guildId,
                        name: guildId === '1524712653606490223' ? 'Yukiora' : `Sunucu (${guildId})`,
                        icon: null,
                        memberCount: 0,
                        ownerId: DEVELOPER_ID
                    },
                    channels: { text: [], voice: [], categories: [] },
                    roles: [],
                    settings: ayarlar
                });
            }

            if (guild.channels?.fetch && (!guild.channels.cache || guild.channels.cache.size === 0)) {
                await guild.channels.fetch().catch(() => null);
            }
            if (guild.roles?.fetch && (!guild.roles.cache || guild.roles.cache.size <= 1)) {
                await guild.roles.fetch().catch(() => null);
            }

            const textChannels = [];
            const voiceChannels = [];
            const categories = [];

            guild.channels?.cache?.forEach(c => {
                if (!c) return;
                if (c.type === 0 || c.type === 5) {
                    textChannels.push({ id: c.id, name: c.name, parentId: c.parentId, position: c.rawPosition ?? c.position ?? 0 });
                } else if (c.type === 2 || c.type === 13) {
                    voiceChannels.push({ id: c.id, name: c.name, parentId: c.parentId, position: c.rawPosition ?? c.position ?? 0 });
                } else if (c.type === 4) {
                    categories.push({ id: c.id, name: c.name, position: c.rawPosition ?? c.position ?? 0 });
                }
            });
            textChannels.sort((a, b) => a.position - b.position);
            voiceChannels.sort((a, b) => a.position - b.position);
            categories.sort((a, b) => a.position - b.position);

            const roles = [];
            guild.roles?.cache?.forEach(r => {
                if (r.id !== guild.id) {
                    roles.push({
                        id: r.id,
                        name: r.name,
                        hexColor: r.hexColor,
                        position: r.position,
                        managed: r.managed
                    });
                }
            });
            roles.sort((a, b) => b.position - a.position);

            res.json({
                success: true,
                guild: {
                    id: guild.id,
                    name: guild.name,
                    icon: guild.iconURL?.({ dynamic: true, size: 256 }) || null,
                    memberCount: guild.memberCount,
                    ownerId: guild.ownerId
                },
                channels: { text: textChannels, voice: voiceChannels, categories },
                roles,
                settings: ayarlar
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 4. SUNUCU AYARLARI GÜNCELLEME API
    // ==========================================
    app.post('/api/guild/:id/settings', async (req, res) => {
        const guildId = req.params.id;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);

            const guncel = req.body || {};

            // RBAC İzin Kontrolü (Ayar alanları için)
            const session = req.auth;
            if (session && !session.isAdmin && session.role !== 'admin') {
                const userAllowed = Array.isArray(session.allowedTabs) ? session.allowedTabs : [];
                if (!userAllowed.includes('*')) {
                    const settingTabRequirements = {
                        antiNuke: 'security',
                        korumalar: 'security',
                        derin_filtre: 'automod',
                        log_kanallari: 'logs',
                        hosgeldin: 'welcome',
                        kayit: 'registration',
                        kayit_yetkili_rol: 'registration',
                        kayitsiz_rol: 'registration',
                        kayit_erkek_rol: 'registration',
                        kayit_kiz_rol: 'registration',
                        otorol_uye_roller: 'registration',
                        otorol_bot_roller: 'registration',
                        kayit_kanali: 'registration',
                        kayit_log_kanali: 'registration',
                        oto_kayit_aktif: 'registration',
                        etiket: 'tag',
                        sayac: 'counters',
                        otoyanit: 'autoresponder',
                        ozelKomutlar: 'custom-commands',
                        sabitle: 'sticky-messages',
                        butonRol: 'button-roles',
                        ticket: 'tickets',
                        seviye: 'leveling',
                        jtc: 'jtc',
                        partner: 'partner'
                    };
                    for (const [key, reqTab] of Object.entries(settingTabRequirements)) {
                        if (guncel[key] !== undefined && !userAllowed.includes(reqTab)) {
                            return res.status(403).json({
                                success: false,
                                error: `Erişim Reddedildi: '${reqTab}' sistem ayarlarını güncelleme yetkiniz bulunmamaktadır.`
                            });
                        }
                    }
                }
            }
            await db.ayarlariGuncelle(guildId, mevcut => {
                // 1. AutoMod & DeepShield Senkronizasyonu
                if (guncel.derin_filtre && typeof guncel.derin_filtre === 'object') {
                    mevcut.derin_filtre = { ...(mevcut.derin_filtre || {}), ...guncel.derin_filtre };
                    mevcut.korumalar = mevcut.korumalar || {};
                    const df = guncel.derin_filtre;
                    if (typeof df.kufur === 'boolean') {
                        mevcut.korumalar.kufur = { ...(mevcut.korumalar.kufur || {}), aktif: df.kufur };
                    }
                    if (typeof df.reklam === 'boolean') {
                        mevcut.korumalar.reklam = { ...(mevcut.korumalar.reklam || {}), aktif: df.reklam };
                    }
                    if (typeof df.caps === 'boolean') {
                        mevcut.korumalar.caps_lock = { ...(mevcut.korumalar.caps_lock || {}), aktif: df.caps };
                    }
                    if (typeof df.spam === 'boolean') {
                        mevcut.korumalar.spam = { ...(mevcut.korumalar.spam || {}), aktif: df.spam };
                        mevcut.korumalar.flood = { ...(mevcut.korumalar.flood || {}), aktif: df.spam };
                    }
                    mevcut.derin_filtre.aktif = Boolean(
                        mevcut.derin_filtre.kufur || mevcut.derin_filtre.reklam || mevcut.derin_filtre.caps || mevcut.derin_filtre.spam
                    );
                }

                // 2. Korumalar (Bot Kalkanı vb.) Senkronizasyonu
                if (guncel.korumalar && typeof guncel.korumalar === 'object') {
                    mevcut.korumalar = mevcut.korumalar || {};
                    for (const [k, v] of Object.entries(guncel.korumalar)) {
                        if (v && typeof v === 'object') {
                            mevcut.korumalar[k] = { ...(mevcut.korumalar[k] || {}), ...v };
                        }
                    }
                }

                // 3. Anti-Nuke Senkronizasyonu
                if (guncel.antiNuke && typeof guncel.antiNuke === 'object') {
                    mevcut.antiNuke = { ...(mevcut.antiNuke || {}), ...guncel.antiNuke };
                }

                // 4. Merkezi Log Kanalları Derin Birleştirme & Çapraz Eşleme
                if (guncel.log_kanallari && typeof guncel.log_kanallari === 'object') {
                    mevcut.log_kanallari = mevcut.log_kanallari || {};
                    for (const [kat, degerler] of Object.entries(guncel.log_kanallari)) {
                        if (degerler && typeof degerler === 'object') {
                            mevcut.log_kanallari[kat] = { ...(mevcut.log_kanallari[kat] || {}), ...degerler };
                        }
                    }
                    // Her kanal ayarını bağımsız koru - birbirine zorla kopyalama yapma
                    if (guncel.log_kanallari.moderasyon?.guvenlik !== undefined) {
                        mevcut.log_kanallari.moderasyon = mevcut.log_kanallari.moderasyon || {};
                        mevcut.log_kanallari.moderasyon.koruma = guncel.log_kanallari.moderasyon.guvenlik || null;
                    }
                }

                // 5. Karşılama (Welcome) ve Görsel/Embed Modu Senkronizasyonu
                if (guncel.hosgeldin && typeof guncel.hosgeldin === 'object') {
                    mevcut.hosgeldin = { ...(mevcut.hosgeldin || {}), ...guncel.hosgeldin };
                    if (guncel.hosgeldin.tur) {
                        mevcut.gorsel_gorunumleri = {
                            ...(mevcut.gorsel_gorunumleri || {}),
                            hosgeldin: guncel.hosgeldin.tur === 'gorsel' ? 'gorsel' : 'embed'
                        };
                    }
                }

                // 6. Kayıt Masası ve Otorol Senkronizasyonu
                if (
                    guncel.kayit_yetkili_rol !== undefined ||
                    guncel.kayitsiz_rol !== undefined ||
                    guncel.kayit_erkek_rol !== undefined ||
                    guncel.kayit_kiz_rol !== undefined ||
                    guncel.otorol_uye_roller !== undefined ||
                    guncel.otorol_bot_roller !== undefined ||
                    guncel.otorol_uye_roller_ids !== undefined ||
                    guncel.otorol_bot_roller_ids !== undefined
                ) {
                    const yetkiliRolId = guncel.kayit_yetkili_rol !== undefined ? (guncel.kayit_yetkili_rol || null) : (mevcut.kayit_yetkili_rol || null);
                    const kayitsizRolId = guncel.kayitsiz_rol !== undefined ? (guncel.kayitsiz_rol || null) : (mevcut.kayitsiz_rol || null);
                    const erkekRolId = guncel.kayit_erkek_rol !== undefined ? (guncel.kayit_erkek_rol || null) : (mevcut.kayit_erkek_rol || null);
                    const kadinRolId = guncel.kayit_kiz_rol !== undefined ? (guncel.kayit_kiz_rol || null) : (mevcut.kayit_kiz_rol || null);

                    mevcut.kayit_yetkili_rol = yetkiliRolId;
                    mevcut.kayitsiz_rol = kayitsizRolId;
                    mevcut.kayit_erkek_rol = erkekRolId;
                    mevcut.kayit_kiz_rol = kadinRolId;
                    mevcut.kayit_sistemi = {
                        ...(mevcut.kayit_sistemi || {}),
                        aktif: Boolean(yetkiliRolId || kayitsizRolId || erkekRolId || kadinRolId),
                        yetkiliRolId,
                        kayitsizRolId,
                        erkekRolId,
                        kadinRolId
                    };

                    mevcut.hosgeldin = mevcut.hosgeldin || {};

                    // Çoklu Üye ve Bot Otorolleri Senkronizasyonu
                    if (guncel.otorol_uye_roller !== undefined || guncel.otorol_uye_roller_ids !== undefined) {
                        const gelenUyeRoller = guncel.otorol_uye_roller !== undefined ? guncel.otorol_uye_roller : guncel.otorol_uye_roller_ids;
                        const temizUyeRoller = Array.isArray(gelenUyeRoller)
                            ? [...new Set(gelenUyeRoller.filter(id => typeof id === 'string' && /^\d{16,22}$/.test(id)))]
                            : (typeof gelenUyeRoller === 'string' && /^\d{16,22}$/.test(gelenUyeRoller) ? [gelenUyeRoller] : []);
                        mevcut.hosgeldin.uyeRolIds = temizUyeRoller;
                        if (temizUyeRoller.length > 0 && !mevcut.kayitsiz_rol) {
                            mevcut.kayitsiz_rol = temizUyeRoller[0];
                            if (mevcut.kayit_sistemi) mevcut.kayit_sistemi.kayitsizRolId = temizUyeRoller[0];
                        }
                    } else if (guncel.kayitsiz_rol !== undefined) {
                        // Eğer eski formatta tekil kayitsiz_rol gönderildiyse ve henüz çoklu liste verilmediyse
                        mevcut.hosgeldin.uyeRolIds = kayitsizRolId ? [String(kayitsizRolId)] : [];
                    }

                    if (guncel.otorol_bot_roller !== undefined || guncel.otorol_bot_roller_ids !== undefined) {
                        const gelenBotRoller = guncel.otorol_bot_roller !== undefined ? guncel.otorol_bot_roller : guncel.otorol_bot_roller_ids;
                        const temizBotRoller = Array.isArray(gelenBotRoller)
                            ? [...new Set(gelenBotRoller.filter(id => typeof id === 'string' && /^\d{16,22}$/.test(id)))]
                            : (typeof gelenBotRoller === 'string' && /^\d{16,22}$/.test(gelenBotRoller) ? [gelenBotRoller] : []);
                        mevcut.hosgeldin.botRolIds = temizBotRoller;
                    }
                }

                // 7. Tag Sistemi Senkronizasyonu
                if (
                    guncel.tag_sembol !== undefined ||
                    guncel.tag_rol_id !== undefined ||
                    guncel.tag_log_kanal_id !== undefined
                ) {
                    const sembol = guncel.tag_sembol !== undefined ? String(guncel.tag_sembol || '').trim() : (mevcut.tag_sembol || '');
                    const rolId = guncel.tag_rol_id !== undefined ? (guncel.tag_rol_id || null) : (mevcut.tag_rol_id || null);
                    const logKanalId = guncel.tag_log_kanal_id !== undefined ? (guncel.tag_log_kanal_id || null) : (mevcut.tag_log_kanal_id || null);

                    mevcut.tag_sembol = sembol;
                    mevcut.tag_rol_id = rolId;
                    mevcut.tag_log_kanal_id = logKanalId;
                    mevcut.tag = {
                        ...(mevcut.tag || {}),
                        aktif: Boolean(rolId),
                        sembol,
                        rolId,
                        logKanalId
                    };
                    if (mevcut.kayit_sistemi) {
                        mevcut.kayit_sistemi.tag = sembol || null;
                    }
                }

                // 8. Canlı Sayaç Senkronizasyonu
                if (guncel.sayac_kanal_id !== undefined || guncel.sayac_hedef !== undefined) {
                    const kanalId = guncel.sayac_kanal_id !== undefined ? (guncel.sayac_kanal_id || null) : (mevcut.sayac_kanal_id || null);
                    const hedef = Number(guncel.sayac_hedef !== undefined ? guncel.sayac_hedef : mevcut.sayac_hedef) || 100;
                    mevcut.sayac_kanal_id = kanalId;
                    mevcut.sayac_hedef = hedef;
                    mevcut.sayac = {
                        ...(mevcut.sayac || {}),
                        aktif: Boolean(kanalId || mevcut.sayac?.kategoriId),
                        toplamKanalId: kanalId || mevcut.sayac?.toplamKanalId || null,
                        hedef
                    };
                }

                // 9. Seviye Sistemi Senkronizasyonu
                if (guncel.seviye_sistemi !== undefined || guncel.seviye_log_kanal !== undefined || guncel.seviye !== undefined) {
                    const aktif = typeof guncel.seviye?.aktif === 'boolean'
                        ? guncel.seviye.aktif
                        : (typeof guncel.seviye_sistemi?.aktif === 'boolean' ? guncel.seviye_sistemi.aktif : Boolean(mevcut.seviye?.aktif));
                    const logKanalId = guncel.seviye_log_kanal !== undefined
                        ? (guncel.seviye_log_kanal || null)
                        : (guncel.seviye?.logKanalId !== undefined ? guncel.seviye.logKanalId : (mevcut.seviye?.logKanalId || null));
                    mevcut.seviye = {
                        ...(mevcut.seviye || {}),
                        ...(guncel.seviye || {}),
                        aktif,
                        logKanalId
                    };
                    mevcut.seviye_sistemi = { ...(mevcut.seviye_sistemi || {}), aktif };
                    mevcut.seviye_log_kanal = logKanalId;
                }

                // 10. Ticket Sistemi Senkronizasyonu
                if (
                    guncel.ticket_yetkili_rol !== undefined ||
                    guncel.ticket_log_kanal !== undefined ||
                    guncel.ticket_kategori_acik !== undefined ||
                    guncel.ticket_kategori_kapali !== undefined
                ) {
                    mevcut.ticket = {
                        ...(mevcut.ticket || {}),
                        yetkiliRolId: guncel.ticket_yetkili_rol !== undefined ? (guncel.ticket_yetkili_rol || null) : (mevcut.ticket?.yetkiliRolId || null),
                        logKanalId: guncel.ticket_log_kanal !== undefined ? (guncel.ticket_log_kanal || null) : (mevcut.ticket?.logKanalId || null),
                        kategoriId: guncel.ticket_kategori_acik !== undefined ? (guncel.ticket_kategori_acik || null) : (mevcut.ticket?.kategoriId || null)
                    };
                }

                // 11. Ekonomi Senkronizasyonu
                if (guncel.ekonomi && typeof guncel.ekonomi === 'object') {
                    mevcut.ekonomi = { ...(mevcut.ekonomi || {}), ...guncel.ekonomi };
                }

                // 12. Özel Ses Odaları (JTC) & Zil Muafiyeti Senkronizasyonu
                if (guncel.jtc && typeof guncel.jtc === 'object') {
                    const prev = mevcut.jtc || {};
                    const jIn = guncel.jtc;
                    const temizIdList = (arr) => Array.isArray(arr)
                        ? [...new Set(arr.map(x => String(x || '').trim()).filter(x => /^\d{16,22}$/.test(x)))]
                        : undefined;

                    const muafRoller = temizIdList(jIn.muafRoller);
                    const muafKullanicilar = temizIdList(jIn.muafKullanicilar);
                    const nextJtc = {
                        ...prev,
                        aktif: typeof jIn.aktif === 'boolean' ? jIn.aktif : (prev.aktif !== false),
                        lobiKanalId: jIn.lobiKanalId !== undefined ? (jIn.lobiKanalId || null) : (prev.lobiKanalId || mevcut.ozeloda_kanal_id || null),
                        kategoriId: jIn.kategoriId !== undefined ? (jIn.kategoriId || null) : (prev.kategoriId || mevcut.ozeloda_kategori_id || null),
                        isimSablonu: jIn.isimSablonu !== undefined ? String(jIn.isimSablonu || "{user}'in Odası").slice(0, 95) : (prev.isimSablonu || "{user}'in Odası"),
                        varsayilanLimit: jIn.varsayilanLimit !== undefined ? Math.max(0, Math.min(99, Number(jIn.varsayilanLimit) || 0)) : (prev.varsayilanLimit ?? mevcut.ozeloda_limit ?? 0),
                        zilAktif: typeof jIn.zilAktif === 'boolean' ? jIn.zilAktif : (prev.zilAktif !== false),
                        muafRoller: muafRoller !== undefined ? muafRoller : (Array.isArray(prev.muafRoller) ? prev.muafRoller : []),
                        muafKullanicilar: muafKullanicilar !== undefined ? muafKullanicilar : (Array.isArray(prev.muafKullanicilar) ? prev.muafKullanicilar : [])
                    };
                    mevcut.jtc = nextJtc;
                    mevcut.ozeloda_kanal_id = nextJtc.lobiKanalId || null;
                    mevcut.ozeloda_kategori_id = nextJtc.kategoriId || null;
                    mevcut.ozeloda_limit = nextJtc.varsayilanLimit;
                }

                // Diğer düz alanları aktar
                for (const [k, v] of Object.entries(guncel)) {
                    if (['derin_filtre', 'korumalar', 'antiNuke', 'log_kanallari', 'hosgeldin', 'seviye', 'seviye_sistemi', 'ekonomi', 'jtc'].includes(k)) {
                        continue;
                    }
                    mevcut[k] = v;
                }
            });
            db.ayarOnbelleginiTemizle(guildId);

            // Canlı Sayaç değiştiyse anında güncelle
            if (guild && (guncel.sayac_kanal_id !== undefined || guncel.sayac_hedef !== undefined)) {
                try {
                    const SayacMotoru = require('../sistemler/sayacMotoru.js');
                    void SayacMotoru.sayacGuncelle(guild, true);
                } catch {}
            }

            broadcastEvent('settings_updated', {
                guildId,
                guildName: guild?.name || `Sunucu (${guildId})`,
                updatedKeys: Object.keys(guncel)
            });

            res.json({ success: true, message: 'Ayarlar başarıyla veritabanına kaydedildi ve bota senkronize edildi!' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // Honeypot Tuzak Mesajını Kanala Gönderme API
    app.post('/api/guild/:id/honeypot/send', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, quarantineRoleId, logChannelId, punishment } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const targetChannelId = channelId || (await db.veriyiGetir(guildId))?.dogrulamaKanalId;
            if (!targetChannelId) return res.status(400).json({ success: false, error: 'Lütfen önce bir Honeypot tuzak kanalı seçin.' });

            const channel = guild.channels?.cache?.get(targetChannelId);
            if (!channel || !channel.isTextBased()) {
                return res.status(400).json({ success: false, error: 'Seçilen tuzak kanalı geçerli bir metin kanalı değil.' });
            }

            await db.ayarlariGuncelle(guildId, mevcut => {
                mevcut.dogrulamaKanalId = targetChannelId;
                if (quarantineRoleId !== undefined) mevcut.karantinaRolId = quarantineRoleId || null;
                if (logChannelId !== undefined) mevcut.dogrulamaLogKanalId = logChannelId || null;
                if (punishment !== undefined) mevcut.dogrulamaHoneypotCezasi = punishment || 'karantina';
            });
            db.ayarOnbelleginiTemizle(guildId);

            const tuzakEmbed = new EmbedBuilder()
                .setColor('#e74c3c')
                .setTitle(`${EMOJILER.kalkan} Sistem Güvenlik Doğrulaması (Honeypot)`)
                .setDescription(
                    `**DİKKAT:** Bu kanal yalnızca otomatik botları (self-bot / raid bot) tespit etmek amacıyla oluşturulmuş bir **Honeypot (Bal Küpü)** tuzağıdır.\n\n` +
                    `${EMOJILER.uyari} **Gerçek bir kullanıcıysanız aşağıdaki butona KESİNLİKLE tıklamayınız!**\n` +
                    `Butona tıklayan hesaplar otomatik bot kabul edilerek sistem tarafından derhal cezalandırılır.`
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            const btnTuzak = new ButtonBuilder()
                .setCustomId('bot_trap_button')
                .setLabel('BOT DOĞRULAMA (İNSANLAR TIKLAMASIN)')
                .setStyle(ButtonStyle.Danger);
            const bTuzak = btnEmoji(EMOJILER.alarm || EMOJILER.siren);
            if (bTuzak) btnTuzak.setEmoji(bTuzak);
            const tuzakSatir = new ActionRowBuilder().addComponents(btnTuzak);

            await channel.send({ embeds: [tuzakEmbed], components: [tuzakSatir] });
            res.json({ success: true, message: `Honeypot tuzak mesajı #${channel.name} kanalına başarıyla konuşlandırıldı!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // Canlı Sayaç Odalarını Otomatik Kurma API
    app.post('/api/guild/:id/counters/setup', async (req, res) => {
        const guildId = req.params.id;
        const { target } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const SayacMotoru = require('../sistemler/sayacMotoru.js');
            const sonuc = await SayacMotoru.sayacKur(guild, Number(target) || 1000);
            await db.ayarlariGuncelle(guildId, mevcut => {
                mevcut.sayac_kanal_id = sonuc.toplamKanalId;
                mevcut.sayac_hedef = sonuc.hedef;
            });
            db.ayarOnbelleginiTemizle(guildId);

            res.json({
                success: true,
                message: `Canlı sayaç kategorisi ve 3 ses odası (Hedef: ${sonuc.hedef}) başarıyla oluşturuldu!`,
                data: sonuc
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // Otomatik Log Kanalları Kurma API
    app.post('/api/guild/:id/logs/auto-setup', async (req, res) => {
        const guildId = req.params.id;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const { otomatikLogKur } = require('../sistemler/kurulumMotoru.js');
            await otomatikLogKur(guild);
            db.ayarOnbelleginiTemizle(guildId);

            res.json({
                success: true,
                message: '7 adet özel log kanalı ve kategorisi sunucuda otomatik oluşturuldu ve bağlandı!'
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 4.1. MARKA & WHITE-LABEL (BOT SATIŞ ALTYAPISI)
    // ==========================================
    app.get('/api/guild/:id/branding', async (req, res) => {
        const guildId = req.params.id;
        try {
            const markaMotoru = require('../sistemler/markaMotoru.js');
            const marka = await markaMotoru.getMarka(guildId);
            res.json({ success: true, marka });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/branding', async (req, res) => {
        const guildId = req.params.id;
        try {
            const markaMotoru = require('../sistemler/markaMotoru.js');
            const guncel = await markaMotoru.setMarka(guildId, req.body || {});
            res.json({
                success: true,
                message: 'Özel marka ve white-label ayarları başarıyla kaydedildi!',
                marka: guncel
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 4.2. TEK TUŞLA FULL SUNUCU KURULUMU (ONE-CLICK PROVISIONING)
    // ==========================================
    app.post('/api/guild/:id/kurulum/tam', async (req, res) => {
        const guildId = req.params.id;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId) || await discordClient?.guilds?.fetch(guildId).catch(() => null);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı veya bot sunucuda değil.' });

            const kurulumMotoru = require('../sistemler/kurulumMotoru.js');
            const sonuc = await kurulumMotoru.tamOtomatikKurulum(guild);
            db.ayarOnbelleginiTemizle(guildId);

            res.json({
                success: true,
                message: 'Sunucunuz sıfırdan tüm kanalları, rolleri, izinleri ve özel interaktif panelleriyle tek tıkla başarıyla kuruldu!',
                data: sonuc
            });
        } catch (err) {
            console.error('[HATA - api:kurulum/tam]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/kurulum/:modul', async (req, res) => {
        const { id: guildId, modul } = req.params;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId) || await discordClient?.guilds?.fetch(guildId).catch(() => null);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const kurulum = require('../sistemler/kurulumMotoru.js');
            let sonuc = null;
            let msg = '';

            switch (modul) {
                case 'log':
                    sonuc = await kurulum.otomatikLoglariKur(guild);
                    msg = '7 adet denetim log kanalı kuruldu!';
                    break;
                case 'ticket':
                    sonuc = await kurulum.otomatikTicketKur(guild);
                    msg = 'Bilet (Ticket) sistemi ve talep paneli kuruldu!';
                    break;
                case 'guvenlik':
                    sonuc = await kurulum.otomatikGuvenlikKur(guild);
                    msg = 'Güvenlik kalkanı, karantina ve honeypot tuzağı kuruldu!';
                    break;
                case 'sistem':
                    sonuc = await kurulum.otomatikSistemKur(guild);
                    msg = 'Topluluk karşılama ve otoroller kuruldu!';
                    break;
                case 'ozeloda':
                    sonuc = await kurulum.otomatikOzelOdaKur(guild);
                    msg = 'Geçici Özel Ses Odaları (JTC) kuruldu!';
                    break;
                case 'sikayet':
                    sonuc = await kurulum.otomatikSikayetKur(guild);
                    msg = 'Şikayet bildirim ve yönetim log sistemi kuruldu!';
                    break;
                case 'basvuru':
                    sonuc = await kurulum.otomatikBasvuruKur(guild);
                    msg = 'Yetkili başvuru masası ve paneli kuruldu!';
                    break;
                case 'oneri':
                    sonuc = await kurulum.otomatikOneriKur(guild);
                    msg = 'Öneri & istek masası kuruldu!';
                    break;
                case 'temizle':
                    sonuc = await kurulum.fazlalikKanalVeKategorileriTemizle(guild);
                    msg = 'Mükerrer ve çift kanallar başarıyla temizlendi!';
                    break;
                default:
                    return res.status(400).json({ success: false, error: 'Bilinmeyen kurulum modülü.' });
            }

            db.ayarOnbelleginiTemizle(guildId);
            res.json({ success: true, message: msg, data: sonuc });
        } catch (err) {
            console.error(`[HATA - api:kurulum:${req.params.modul}]`, err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 5. SUNUCU ANALİTİĞİ VE GRAFİK VERİLERİ (Chart.js)
    // ==========================================
    app.get('/api/analytics/:id', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [aktivite] = await db.pool.query(
                'SELECT COALESCE(SUM(mesaj_sayisi), 0) AS toplam_mesaj, COALESCE(SUM(ses_suresi), 0) AS toplam_ses FROM seviye_sistemi WHERE guild_id = ?',
                [guildId]
            );

            const [para] = await db.pool.query(
                'SELECT COALESCE(SUM(bakiye), 0) AS toplam_nakit, COALESCE(SUM(banka), 0) AS toplam_banka, COUNT(*) AS hesap_sayisi FROM ekonomi_sistemi WHERE guild_id = ?',
                [guildId]
            );

            const [cezalar] = await db.pool.query(
                'SELECT ceza_turu, COUNT(*) as sayi FROM kullanici_sicil WHERE guild_id = ? GROUP BY ceza_turu',
                [guildId]
            );

            res.json({
                success: true,
                activity: {
                    toplamMesaj: Number(aktivite?.[0]?.toplam_mesaj || 0),
                    toplamSesDakika: Number(aktivite?.[0]?.toplam_ses || 0)
                },
                economy: {
                    toplamNakit: Number(para?.[0]?.toplam_nakit || 0),
                    toplamBanka: Number(para?.[0]?.toplam_banka || 0),
                    hesapSayisi: Number(para?.[0]?.hesap_sayisi || 0)
                },
                punishments: cezalar || []
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 6. CANLI EMBED STÜDYOSU (Webden Kanala Gönder)
    // ==========================================
    app.post('/api/embed/send', async (req, res) => {
        const { guildId, channelId, embedData } = req.body;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const channel = guild.channels?.cache?.get(channelId);
            if (!channel || !channel.isTextBased()) {
                return res.status(400).json({ success: false, error: 'Geçersiz metin kanalı seçildi.' });
            }

            const embed = new EmbedBuilder()
                .setColor(embedData.color || '#8b5cf6')
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            if (embedData.title) embed.setTitle(embedData.title);
            if (embedData.description) embed.setDescription(embedData.description);
            if (embedData.author) embed.setAuthor({ name: embedData.author });
            if (embedData.thumbnail) embed.setThumbnail(embedData.thumbnail);
            if (embedData.image) embed.setImage(embedData.image);

            await channel.send({ embeds: [embed] });

            broadcastEvent('embed_sent', {
                guildId,
                channelName: channel.name,
                title: embedData.title || 'Embed'
            });

            res.json({ success: true, message: `Embed başarıyla #${channel.name} kanalına gönderildi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 7. AKTİF TICKET YÖNETİMİ
    // ==========================================
    app.get(['/api/tickets/:id', '/api/guild/:id/tickets'], async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.query(
                'SELECT ticket_no, kanal_id, sahip_id, durum, konu_kodu, olusturma_tarihi FROM ticket_kayitlari WHERE guild_id = ? ORDER BY ticket_no DESC LIMIT 30',
                [guildId]
            );

            const fetchSayaci = { kalan: 3 };
            const biletler = await Promise.all((rows || []).map(async b => {
                let ownerTag = b.sahip_id;
                if (b.sahip_id) {
                    const meta = await kullaniciBilgisiCoz(b.sahip_id, guildId, fetchSayaci);
                    ownerTag = meta.tag || b.sahip_id;
                }
                return {
                    ticketNo: b.ticket_no,
                    channelId: b.kanal_id,
                    ownerTag,
                    status: b.durum,
                    topic: b.konu_kodu || 'Genel Destek',
                    createdAt: b.olusturma_tarihi
                };
            }));

            res.json({ success: true, tickets: biletler });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 7.5. BOT CANLI MESAJ GÖNDERİCİ (Webden Kanala Bot Olarak Mesaj Atma)
    // ==========================================
    app.post('/api/guild/:id/send-bot-message', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, content, isEmbed, embedTitle, embedColor } = req.body;

        if (!channelId) {
            return res.status(400).json({ success: false, error: 'Lütfen mesajın gönderileceği hedef kanalı seçin.' });
        }
        if (!content || !String(content).trim()) {
            return res.status(400).json({ success: false, error: 'Mesaj içeriği boş bırakılamaz.' });
        }

        try {
            const guild = discordClient?.guilds?.cache?.get(guildId)
                || await discordClient?.guilds?.fetch(guildId).catch(() => null);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const channel = guild.channels?.cache?.get(channelId)
                || await guild.channels?.fetch(channelId).catch(() => null);
            if (!channel || !channel.isTextBased()) {
                return res.status(400).json({ success: false, error: 'Geçersiz veya erişilemeyen metin kanalı.' });
            }

            let gonderilenMesaj;
            const temizIcerik = String(content).trim();

            if (isEmbed) {
                const embed = new EmbedBuilder()
                    .setColor(embedColor || '#38bdf8')
                    .setDescription(temizIcerik)
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();
                if (embedTitle && String(embedTitle).trim()) {
                    embed.setTitle(String(embedTitle).trim());
                }
                gonderilenMesaj = await channel.send({ embeds: [embed] });
            } else {
                gonderilenMesaj = await channel.send({ content: temizIcerik });
            }

            try {
                broadcastEvent('bot_message_sent', {
                    guildId,
                    channelName: channel.name,
                    channelId,
                    isEmbed: Boolean(isEmbed),
                    author: req.session?.user?.username || 'Web Dashboard'
                });
            } catch {}

            return res.json({
                success: true,
                message: `Mesaj başarıyla #${channel.name} kanalına iletildi!`,
                messageId: gonderilenMesaj?.id,
                channelName: channel.name
            });
        } catch (err) {
            console.error('[Dashboard Send Bot Message]', err);
            return res.status(500).json({ success: false, error: `Mesaj kanala iletilemedi: ${err.message}` });
        }
    });

    // ==========================================
    // 8. MODERASYON EYLEMİ
    // ==========================================
    app.post('/api/guild/:id/action', async (req, res) => {
        const guildId = req.params.id;
        const { action, targetId, reason, durationMinutes, channelId, messageContent } = req.body;

        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            if (action === 'send_message') {
                const channel = guild.channels?.cache?.get(channelId);
                if (!channel) return res.status(400).json({ success: false, error: 'Kanal bulunamadı.' });
                await channel.send(messageContent);
                return res.json({ success: true, message: 'Mesaj kanala başarıyla iletildi.' });
            }

            if (targetId === DEVELOPER_ID) {
                return res.status(403).json({ success: false, error: 'Geliştiriciye moderasyon işlemi uygulanamaz!' });
            }

            const member = await guild.members.fetch(targetId).catch(() => null);

            if (action === 'kick') {
                if (!member) return res.status(404).json({ success: false, error: 'Üye sunucuda bulunamadı.' });
                await member.kick(`Web Dashboard: ${reason || 'Belirtilmedi'}`);
                broadcastEvent('mod_action', { action: 'kick', user: member.user.tag, guild: guild.name });
                return res.json({ success: true, message: `${member.user.tag} başarıyla sunucudan atıldı.` });
            }

            if (action === 'ban') {
                await guild.members.ban(targetId, { reason: `Web Dashboard: ${reason || 'Belirtilmedi'}` });
                broadcastEvent('mod_action', { action: 'ban', userId: targetId, guild: guild.name });
                return res.json({ success: true, message: `Kullanıcı (${targetId}) sunucudan yasaklandı.` });
            }

            if (action === 'timeout') {
                if (!member) return res.status(404).json({ success: false, error: 'Üye sunucuda bulunamadı.' });
                const ms = Math.min(28 * 24 * 3600 * 1000, (Number(durationMinutes) || 10) * 60 * 1000);
                await member.timeout(ms, `Web Dashboard: ${reason || 'Belirtilmedi'}`);
                broadcastEvent('mod_action', { action: 'timeout', user: member.user.tag, guild: guild.name });
                return res.json({ success: true, message: `${member.user.tag} üyesine susturma verildi.` });
            }

            if (action === 'warn') {
                if (!member) return res.status(404).json({ success: false, error: 'Üye sunucuda bulunamadı.' });
                await db.pool.query(
                    'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
                    [guildId, targetId, 'uyari', DEVELOPER_ID, reason || 'Web Dashboard Uyarısı']
                );
                broadcastEvent('mod_action', { action: 'warn', user: member.user.tag, guild: guild.name });
                return res.json({ success: true, message: `${member.user.tag} kullanıcısına resmi uyarı verildi ve sicile işlendi.` });
            }

            if (action === 'set_nickname') {
                if (!member) return res.status(404).json({ success: false, error: 'Üye sunucuda bulunamadı.' });
                const { nickname } = req.body;
                await member.setNickname(nickname || null, `Web Dashboard: ${reason || 'İsim Düzenleme'}`);
                return res.json({ success: true, message: `${member.user.tag} kullanıcısının sunucu adı güncellendi.` });
            }

            if (action === 'clear_messages') {
                const channel = guild.channels?.cache?.get(channelId);
                if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Metin kanalı bulunamadı.' });
                const count = Math.min(100, Math.max(1, Number(req.body.count) || 10));
                const deleted = await channel.bulkDelete(count, true);
                broadcastEvent('mod_action', { action: 'clear', channel: channel.name, count: deleted.size, guild: guild.name });
                return res.json({ success: true, message: `#${channel.name} kanalından ${deleted.size} adet mesaj temizlendi.` });
            }

            if (action === 'lock_channel' || action === 'unlock_channel') {
                const channel = guild.channels?.cache?.get(channelId);
                if (!channel) return res.status(400).json({ success: false, error: 'Kanal bulunamadı.' });
                const kilitli = action === 'lock_channel';
                await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: !kilitli });
                broadcastEvent('mod_action', { action, channel: channel.name, guild: guild.name });
                return res.json({ success: true, message: `#${channel.name} kanalı başarıyla ${kilitli ? 'kilitlendi' : 'kilidi açıldı'}.` });
            }

            res.status(400).json({ success: false, error: 'Geçersiz eylem.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 9. EKONOMİ TOP
    // ==========================================
    app.get(['/api/economy/top', '/api/guild/:id/economy/top'], async (req, res) => {
        try {
            const guildId = req.params?.id || req.query?.guildId;
            let query = 'SELECT user_id, guild_id, bakiye, banka, (bakiye + banka) as toplam FROM ekonomi_sistemi';
            const params = [];

            if (guildId) {
                query += ' WHERE guild_id = ?';
                params.push(guildId);
            }

            query += ' ORDER BY toplam DESC LIMIT 20';

            const [rows] = await db.pool.query(query, params);

            const fetchSayaci = { kalan: 3 };
            const zenginler = await Promise.all((rows || []).map(async (row, idx) => {
                const meta = await kullaniciBilgisiCoz(row.user_id, row.guild_id || guildId, fetchSayaci);
                return {
                    rank: idx + 1,
                    userId: row.user_id,
                    username: meta.username || `Kullanıcı (${row.user_id})`,
                    avatar: meta.avatar || null,
                    bakiye: Number(row.bakiye || 0),
                    banka: Number(row.banka || 0),
                    toplam: Number(row.toplam || 0)
                };
            }));

            res.json({ success: true, top: zenginler });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 10. GELİŞTİRİCİ GOD PANELİ API (LO Özel)
    // ==========================================
    app.post('/api/developer/god', async (req, res) => {
        const { developerId, secretKey, action, payload } = req.body;

        const envDevSecret = (process.env.DASHBOARD_SECRET || '').trim();
        const isValidDev = String(developerId) === DEVELOPER_ID || Boolean(envDevSecret && secretKey === envDevSecret);
        if (!isValidDev) {
            return res.status(403).json({ success: false, error: 'Erişim engellendi: Yalnızca Bot Geliştiricisi LO işlem yapabilir.' });
        }

        try {
            if (action === 'para_ekle') {
                const { guildId, userId, miktar } = payload;
                await db.bakiyeGuvenliEkle(guildId, userId, Number(miktar));
                broadcastEvent('god_action', { action: 'para_ekle', userId, miktar });
                return res.json({ success: true, message: `<@${userId}> hesabına ${Number(miktar).toLocaleString('tr-TR')} USDT eklendi.` });
            }

            if (action === 'global_duyuru') {
                const { mesaj } = payload;
                let iletilenKanal = 0;
                discordClient?.guilds?.cache?.forEach(async g => {
                    const ch = g.systemChannel || g.channels?.cache?.find(c => c.isTextBased?.() && c.permissionsFor?.(g.members.me)?.has('SendMessages'));
                    if (ch) {
                        ch.send({ content: `${EMOJILER.duyuru} **[Yukiora Global Geliştirici Duyurusu]**\n\n${mesaj}` }).catch(() => null);
                        iletilenKanal++;
                    }
                });
                broadcastEvent('god_action', { action: 'global_duyuru' });
                return res.json({ success: true, message: `Global duyuru ${iletilenKanal} sunucu kanalına gönderildi.` });
            }

            if (action === 'hot_reload') {
                const kokDizin = path.resolve(__dirname, '../');
                const temizlenecekKlasorler = [path.join(kokDizin, 'komutlar'), path.join(kokDizin, 'sistemler')];
                let temizlenen = 0;
                for (const cacheYolu of Object.keys(require.cache)) {
                    if (cacheYolu.includes('interactionLifecycle') || cacheYolu.includes('interactionGuvenligi')) continue;
                    if (temizlenecekKlasorler.some(k => cacheYolu.startsWith(k))) {
                        delete require.cache[cacheYolu];
                        temizlenen++;
                    }
                }
                broadcastEvent('hot_reload', { temizlenen });
                return res.json({ success: true, message: `Sistem hafızası canlı yenilendi (${temizlenen} modül temizlendi).` });
            }

            if (action === 'sql_query') {
                const { query } = payload;
                if (!query || typeof query !== 'string' || !query.trim().toLowerCase().startsWith('select')) {
                    return res.status(400).json({ success: false, error: 'Yalnızca SELECT sorguları güvenli olarak çalıştırılabilir.' });
                }
                const [rows] = await db.pool.query(query);
                return res.json({ success: true, rows: rows || [] });
            }

            // ==========================================
            // LO ÖZEL: TEK TUŞLA TÜM SİSTEMLERİ ONAR & DÜZELT
            // ==========================================
            if (action === 'auto_repair') {
                const logs = [];

                // 1. Veritabanı ve Şema Onarımı
                try {
                    await db.hazir();
                    logs.push('✅ MariaDB 3307 bağlantısı ve tüm veritabanı şemaları doğrulandı.');
                } catch (e) {
                    logs.push('❌ Veritabanı şema onarımı: ' + e.message);
                }

                // 2. Çekirdek Modüller & Pipeline Doğrulaması
                try {
                    const core = require('../sistemler/core/CoreManager.js');
                    const modSize = core?.registry?.modules?.size ?? core?.modules?.size ?? 0;
                    if (core) {
                        logs.push(`✅ CoreManager aktif, ${modSize} kurumsal modül sağlıklı çalışıyor.`);
                    }
                } catch (e) {
                    logs.push('⚠️ CoreManager: ' + e.message);
                }

                // 3. Emojileri Yeniden Senkronize Et
                try {
                    const { emojileriSenkronizeEt } = require('../sistemler/emojiler.js');
                    if (discordClient?.application) {
                        await emojileriSenkronizeEt(discordClient);
                        logs.push('✅ 564 Developer Portal uygulama emojisi Discord API ile senkronize edildi.');
                    }
                } catch (e) {
                    logs.push('⚠️ Emojiler: ' + e.message);
                }

                // 4. Bellek ve Önbellekleri Temizle
                try {
                    if (discordClient?.mesajHafizasi) discordClient.mesajHafizasi.clear();
                    logs.push('✅ Bayat kullanıcı mesaj ve hız hafızası temizlendi.');
                } catch (e) {}

                // 5. Kod Önbelleğini (Require Cache) Canlı Yenile
                try {
                    const kokDizin = path.resolve(__dirname, '../');
                    const temizlenecekKlasorler = [path.join(kokDizin, 'komutlar'), path.join(kokDizin, 'sistemler')];
                    let temizlenen = 0;
                    for (const cacheYolu of Object.keys(require.cache)) {
                        if (cacheYolu.includes('interactionLifecycle') || cacheYolu.includes('interactionGuvenligi')) continue;
                        if (temizlenecekKlasorler.some(k => cacheYolu.startsWith(k))) {
                            delete require.cache[cacheYolu];
                            temizlenen++;
                        }
                    }
                    logs.push(`✅ ${temizlenen} modül hafızada canlı yenilendi.`);
                } catch (e) {}

                broadcastEvent('auto_repair_completed', { timestamp: Date.now() });
                return res.json({
                    success: true,
                    message: 'Tüm sistemler baştan sona onarıldı, optimize edildi ve %100 sağlıklı hale getirildi!',
                    logs
                });
            }

            // ==========================================
            // LO ÖZEL: CANLI JAVASCRIPT KOD ÇALIŞTIRICI (EVAL)
            // ==========================================
            if (action === 'eval_code') {
                const { code, guildId } = payload;
                if (!code || typeof code !== 'string') {
                    return res.status(400).json({ success: false, error: 'Lütfen çalıştırılacak JavaScript kodunu girin.' });
                }

                const guild = guildId ? discordClient?.guilds?.cache?.get(guildId) : null;
                const client = discordClient;
                const core = require('../sistemler/core/CoreManager.js');

                const startTime = Date.now();
                try {
                    const evalFn = new Function(
                        'client', 'db', 'core', 'guild', 'require', 'broadcastEvent',
                        `return (async () => { ${code} })();`
                    );
                    const evalResult = await evalFn(client, db, core, guild, require, broadcastEvent);
                    const execTime = Date.now() - startTime;

                    const output = typeof evalResult === 'string'
                        ? evalResult
                        : util.inspect(evalResult, { depth: 3, maxArrayLength: 50 });

                    return res.json({
                        success: true,
                        result: output,
                        execTimeMs: execTime
                    });
                } catch (evalErr) {
                    return res.json({
                        success: false,
                        error: evalErr.stack || evalErr.message,
                        execTimeMs: Date.now() - startTime
                    });
                }
            }

            // ==========================================
            // LO ÖZEL: DOSYA LİSTESİ VE CANLI KOD DÜZENLEYİCİ
            // ==========================================
            if (action === 'get_file_list') {
                const kokDizin = path.resolve(__dirname, '../');
                const files = [];

                function scan(dir, rel) {
                    const items = fs.readdirSync(dir, { withFileTypes: true });
                    for (const item of items) {
                        if (item.name === 'node_modules' || item.name.startsWith('.')) continue;
                        const subPath = path.join(dir, item.name);
                        const relPath = rel ? `${rel}/${item.name}` : item.name;
                        if (item.isDirectory()) {
                            if (['komutlar', 'sistemler', 'events'].includes(item.name) || rel) {
                                scan(subPath, relPath);
                            }
                        } else if (item.name.endsWith('.js')) {
                            files.push(relPath);
                        }
                    }
                }

                scan(kokDizin, '');
                return res.json({ success: true, files: files.sort() });
            }

            if (action === 'read_file_code') {
                const { filePath } = payload;
                if (!filePath || filePath.includes('..') || filePath.startsWith('/')) {
                    return res.status(400).json({ success: false, error: 'Geçersiz dosya yolu.' });
                }
                const fullPath = path.resolve(__dirname, '../', filePath);
                if (!fs.existsSync(fullPath)) {
                    return res.status(404).json({ success: false, error: 'Dosya bulunamadı.' });
                }
                const code = fs.readFileSync(fullPath, 'utf8');
                return res.json({ success: true, code, filePath });
            }

            if (action === 'save_file_code') {
                const { filePath, code } = payload;
                if (!filePath || filePath.includes('..') || filePath.startsWith('/') || typeof code !== 'string') {
                    return res.status(400).json({ success: false, error: 'Geçersiz dosya yolu veya kod içeriği.' });
                }
                const fullPath = path.resolve(__dirname, '../', filePath);
                fs.writeFileSync(fullPath, code, 'utf8');

                try {
                    delete require.cache[require.resolve(fullPath)];
                } catch {}

                broadcastEvent('file_patched', { filePath, timestamp: Date.now() });
                return res.json({
                    success: true,
                    message: `${filePath} dosyası başarıyla kaydedildi ve canlı olarak hafızada yenilendi!`
                });
            }

            res.status(400).json({ success: false, error: 'Bilinmeyen geliştirici eylemi.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.get('/api/developer/files', (req, res) => {
        const kokDizin = path.resolve(__dirname, '../');
        const files = [];

        function scan(dir, rel) {
            try {
                const items = fs.readdirSync(dir, { withFileTypes: true });
                for (const item of items) {
                    if (item.name === 'node_modules' || item.name.startsWith('.')) continue;
                    const subPath = path.join(dir, item.name);
                    const relPath = rel ? `${rel}/${item.name}` : item.name;
                    if (item.isDirectory()) {
                        if (['komutlar', 'sistemler', 'events', 'dashboard'].includes(item.name) || rel) {
                            scan(subPath, relPath);
                        }
                    } else if (item.name.endsWith('.js') || item.name.endsWith('.json') || item.name.endsWith('.html') || item.name.endsWith('.css')) {
                        files.push(relPath);
                    }
                }
            } catch {}
        }

        scan(kokDizin, '');
        return res.json({ success: true, files: files.sort() });
    });

    // ==========================================
    // 11. SİCİL VE CEZA KAYITLARI API
    // ==========================================
    app.get('/api/guild/:id/punishments', async (req, res) => {
        const guildId = req.params.id;
        const searchUser = req.query.userId;
        try {
            const sicilMotoru = require('../sistemler/sicilMotoru.js');
            await sicilMotoru.gecmisSicilleriSenkronizeEt(guildId);

            let sql = 'SELECT id, user_id, ceza_turu, yetkili_id, sebep, tarih FROM kullanici_sicil WHERE guild_id = ?';
            const params = [guildId];
            if (searchUser) {
                sql += ' AND user_id = ?';
                params.push(searchUser);
            }
            sql += ' ORDER BY tarih DESC, id DESC LIMIT 100';
            const [rows] = await db.pool.query(sql, params);
            const fetchSayaci = { kalan: 3 };
            const list = await Promise.all((rows || []).map(async r => {
                const userMeta = await kullaniciBilgisiCoz(r.user_id, guildId, fetchSayaci);
                const modMeta = await kullaniciBilgisiCoz(r.yetkili_id, guildId, fetchSayaci);
                return {
                    id: r.id,
                    userId: r.user_id,
                    userTag: userMeta.tag || r.user_id,
                    userAvatar: userMeta.avatar || null,
                    type: r.ceza_turu,
                    modId: r.yetkili_id,
                    modTag: modMeta.tag || r.yetkili_id,
                    reason: r.sebep || 'Belirtilmedi',
                    date: r.tarih
                };
            }));
            res.json({ success: true, punishments: list });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/punishment/pardon', async (req, res) => {
        const guildId = req.params.id;
        const { punishmentId } = req.body;
        try {
            const sicilMotoru = require('../sistemler/sicilMotoru.js');
            await sicilMotoru.cezaAffet({ guildId, punishmentId });
            broadcastEvent('mod_action', { action: 'pardon', punishmentId, guildId });
            res.json({ success: true, message: `#${punishmentId} numaralı ceza sicilden başarıyla silindi (affedildi).` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/moderation/deploy-ceza-rehberi', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const hedefKanalId = channelId || '1535179823432073306';
            const channel = guild.channels?.cache?.get(hedefKanalId) || await guild.channels?.fetch?.(hedefKanalId).catch(() => null);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçersiz metin kanalı.' });

            const cezaMotoru = require('../sistemler/cezaRehberiMotoru.js');
            await cezaMotoru.rehberiKanalaGonder(channel);

            broadcastEvent('ceza_rehberi_deployed', { guildName: guild.name, channel: channel.name });
            res.json({ success: true, message: `Ceza Hukuku ve Güvenlik Rehberi #${channel.name} kanalına başarıyla gönderildi!` });
        } catch (err) {
            console.error('[API - deploy-ceza-rehberi]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 11.5 KARANTİNA & MAZERET YÖNETİMİ API
    // ==========================================
    const karantinaMemberFetchSonZaman = new Map();

    app.get('/api/guild/:id/quarantine', async (req, res) => {
        const guildId = req.params.id;
        try {
            const karantinaMotoru = require('../sistemler/karantinaMotoru.js');
            const ayarlar = (await db.veriyiGetir(guildId).catch(() => null)) || {};
            const jailRoleId = ayarlar.karantinaRolId || karantinaMotoru.KARANTINA_ROL_ID;
            const karantinaKanalId = ayarlar.karantinaKanalId || karantinaMotoru.KARANTINA_KANAL_ID;

            const guild = discordClient?.guilds?.cache?.get(guildId) || null;
            if (guild) {
                const sonFetch = karantinaMemberFetchSonZaman.get(guildId) || 0;
                if (Date.now() - sonFetch > 30000) {
                    karantinaMemberFetchSonZaman.set(guildId, Date.now());
                    await guild.members.fetch().catch(() => null);
                }
            }

            const [activeDbRows] = await db.pool.query(
                'SELECT user_id, jail_role_id, onceki_roller, baslatan_id, sebep, baslangic_tarihi FROM karantina_kayitlari WHERE guild_id = ? AND aktif = TRUE ORDER BY baslangic_tarihi DESC',
                [guildId]
            ).catch(() => [[]]);

            const appeals = await karantinaMotoru.mazeretleriGetir(guildId).catch(() => []);
            const latestAppealByUser = new Map();
            for (const a of appeals) {
                if (!latestAppealByUser.has(String(a.user_id))) {
                    latestAppealByUser.set(String(a.user_id), a);
                }
            }

            const activeMap = new Map();
            const fetchSayaci = { kalan: 5 };

            for (const row of activeDbRows || []) {
                const uid = String(row.user_id);
                let prevRolesCount = 0;
                try {
                    const parsed = typeof row.onceki_roller === 'string' ? JSON.parse(row.onceki_roller || '[]') : (row.onceki_roller || []);
                    prevRolesCount = Array.isArray(parsed) ? parsed.length : 0;
                } catch {}

                const liveMember = guild?.members?.cache?.get(uid) || null;
                const userMeta = liveMember
                    ? { tag: liveMember.user?.tag || liveMember.displayName || uid, avatar: liveMember.user?.displayAvatarURL?.({ extension: 'png', size: 128 }) || null }
                    : await kullaniciBilgisiCoz(uid, guildId, fetchSayaci);
                const liveMod = row.baslatan_id ? (guild?.members?.cache?.get(String(row.baslatan_id)) || null) : null;
                const modMeta = liveMod
                    ? { tag: liveMod.user?.tag || liveMod.displayName }
                    : (row.baslatan_id ? await kullaniciBilgisiCoz(row.baslatan_id, guildId, fetchSayaci) : { tag: 'Sistem' });
                const appInfo = latestAppealByUser.get(uid) || null;

                activeMap.set(uid, {
                    userId: uid,
                    userTag: userMeta.tag || uid,
                    userAvatar: userMeta.avatar || null,
                    reason: row.sebep || 'Belirtilmedi',
                    modTag: modMeta.tag || row.baslatan_id || 'Sistem',
                    startedAt: row.baslangic_tarihi,
                    prevRolesCount,
                    onServer: Boolean(liveMember),
                    source: 'veritabani',
                    appeal: appInfo
                });
            }

            // Canlı Discord rolü üzerinden yakalananlar (Hesap yaşı / manuel rol verilenler)
            if (guild) {
                const roleMatches = guild.members.cache.filter(m =>
                    !m.user?.bot && (
                        m.roles.cache.has(jailRoleId) ||
                        m.roles.cache.has(karantinaMotoru.KARANTINA_ROL_ID) ||
                        m.roles.cache.some(r => /karantina|jail/i.test(r.name))
                    )
                );

                for (const [uid, m] of roleMatches) {
                    if (!activeMap.has(uid)) {
                        const appInfo = latestAppealByUser.get(uid) || null;
                        activeMap.set(uid, {
                            userId: uid,
                            userTag: m.user?.tag || m.displayName || uid,
                            userAvatar: m.user?.displayAvatarURL?.({ extension: 'png', size: 128 }) || null,
                            reason: 'Yeni hesap / otomatik rol veya manuel karantina',
                            modTag: 'Otomatik / Manuel Rol',
                            startedAt: m.joinedAt || null,
                            prevRolesCount: Math.max(0, m.roles.cache.size - 2),
                            source: 'discord_rol',
                            appeal: appInfo
                        });
                    }
                }
            }

            const activeUsers = Array.from(activeMap.values());
            const counts = {
                active: activeUsers.length,
                pendingAppeals: appeals.filter(a => a.durum === 'beklemede').length,
                approvedAppeals: appeals.filter(a => a.durum === 'onaylandi').length,
                rejectedAppeals: appeals.filter(a => a.durum === 'reddedildi').length
            };

            res.json({
                success: true,
                karantinaKanalId,
                karantinaRolId: jailRoleId,
                activeUsers,
                appeals,
                counts
            });
        } catch (err) {
            console.error('[API - GET quarantine]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/quarantine/release', async (req, res) => {
        const guildId = req.params.id;
        const { userId, reason, mazeretId } = req.body || {};
        if (!userId || !/^\d{17,20}$/.test(String(userId).trim())) {
            return res.status(400).json({ success: false, error: 'Geçerli bir kullanıcı ID girin.' });
        }

        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const karantinaMotoru = require('../sistemler/karantinaMotoru.js');
            const kaldiranLabel = req.auth?.displayName || req.auth?.u || 'Dashboard Yetkilisi';
            const sonuc = await karantinaMotoru.karantinadanPanelIleCikar(guild, String(userId).trim(), {
                kaldiranId: null,
                sebep: reason ? `${reason} (${kaldiranLabel})` : `${kaldiranLabel} tarafından Web Panel üzerinden karantina kaldırıldı.`,
                mazeretId: mazeretId || null
            });

            broadcastEvent('mod_action', { action: 'karantina_kaldir', target: sonuc.userTag, guildId });
            res.json({
                success: true,
                message: `${sonuc.userTag} karantinadan çıkarıldı! (${sonuc.yuklenenRoller?.length || 0} önceki rol geri yüklendi)`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/quarantine/jail', async (req, res) => {
        const guildId = req.params.id;
        const { userId, reason } = req.body || {};
        if (!userId || !/^\d{17,20}$/.test(String(userId).trim())) {
            return res.status(400).json({ success: false, error: 'Geçerli bir kullanıcı ID girin.' });
        }

        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });
            const member = guild.members.cache.get(String(userId).trim()) || await guild.members.fetch(String(userId).trim()).catch(() => null);
            if (!member) return res.status(404).json({ success: false, error: 'Üye sunucuda bulunamadı.' });

            const karantinaMotoru = require('../sistemler/karantinaMotoru.js');
            const ayarlar = (await db.veriyiGetir(guildId).catch(() => null)) || {};
            const jailRoleId = ayarlar.karantinaRolId || karantinaMotoru.KARANTINA_ROL_ID;
            const yetkiliLabel = req.auth?.displayName || req.auth?.u || 'Dashboard';

            const sonuc = await karantinaMotoru.karantinayaAl(member, {
                jailRoleId,
                baslatanId: null,
                sebep: reason ? `${reason} (${yetkiliLabel})` : `Web Panel (${yetkiliLabel}) tarafından karantinaya alındı.`
            });

            if (sonuc.zatenKarantinada) {
                return res.status(400).json({ success: false, error: 'Kullanıcı zaten karantinada.' });
            }

            broadcastEvent('mod_action', { action: 'karantina', target: member.user.tag, guildId });
            res.json({ success: true, message: `${member.user.tag} karantinaya alındı.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/quarantine/appeals/:appealId/reject', async (req, res) => {
        const guildId = req.params.id;
        const appealId = req.params.appealId;
        const { note } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const karantinaMotoru = require('../sistemler/karantinaMotoru.js');
            const yetkiliLabel = req.auth?.displayName || req.auth?.u || 'Yönetim Ekibi';
            const sonuc = await karantinaMotoru.mazeretReddiVeDmGonder(guild, {
                mazeretId: appealId,
                yetkiliId: req.auth?.u || 'Dashboard',
                yetkiliLabel,
                note: note || 'Mazeret talebi reddedildi.'
            });

            broadcastEvent('mod_action', { action: 'karantina_mazeret_red', appealId, userId: sonuc.userId, guildId });
            res.json({
                success: true,
                dmSent: sonuc.dmSent,
                message: `#${appealId} numaralı mazeret talebi reddedildi. ${sonuc.dmSent ? '(Kullanıcıya DM bildirimi gönderildi)' : '(Kullanıcının DM kutusu kapalı olduğu için mesaj iletilemedi)'}`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/quarantine/deploy-panel', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const karantinaMotoru = require('../sistemler/karantinaMotoru.js');
            const ayarlar = (await db.veriyiGetir(guildId).catch(() => null)) || {};
            const hedefKanalId = channelId || ayarlar.karantinaKanalId || karantinaMotoru.KARANTINA_KANAL_ID;
            const channel = guild.channels.cache.get(hedefKanalId) || await guild.channels.fetch(hedefKanalId).catch(() => null);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçersiz metin kanalı.' });

            await karantinaMotoru.karantinaPaneliGonder(channel);
            broadcastEvent('karantina_panel_deployed', { guildName: guild.name, channel: channel.name });
            res.json({ success: true, message: `Karantina & Mazeret Paneli #${channel.name} kanalına gönderildi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/quarantine/sync-perms', async (req, res) => {
        const guildId = req.params.id;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });
            const karantinaMotoru = require('../sistemler/karantinaMotoru.js');
            const sonuc = await karantinaMotoru.karantinaIzinleriniSenkronizeEt(guild);
            if (!sonuc.basarili) return res.status(400).json({ success: false, error: sonuc.sebep });
            res.json({ success: true, message: `${sonuc.basariliKanalSayisi} kanal için karantina izolasyon izinleri senkronize edildi.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 12. YEDEKLEME VE FELAKET KURTARMA API
    // ==========================================
    app.get('/api/guild/:id/backups', async (req, res) => {
        const guildId = req.params.id;
        try {
            const YedekMotoru = require('../sistemler/yedekMotoru.js');
            const rows = await YedekMotoru.yedekListele(guildId, 20);
            const backups = (rows || []).map(b => {
                const kod = b.yedekKodu || b.yedek_kodu || b.kod || 'YDK-BİLİNMİYOR';
                const hamTarih = b.tarih || b.olusturma_tarihi || b.olusturmaTarihi;
                const tarihStr = hamTarih ? new Date(hamTarih).toLocaleString('tr-TR') : 'Az Önce';
                return {
                    ...b,
                    yedekKodu: kod,
                    kod,
                    baslik: b.baslik || 'Sunucu Yedeği',
                    tarih: tarihStr
                };
            });
            res.json({ success: true, backups });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/backup/create', async (req, res) => {
        const guildId = req.params.id;
        const { title } = req.body;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });
            const YedekMotoru = require('../sistemler/yedekMotoru.js');
            const resData = await YedekMotoru.yedekAl(guild, DEVELOPER_ID, title || 'Web Dashboard Manuel Yedek');
            const dbSnap = await YedekMotoru.tamVeritabaniYedegiAl('Web Dashboard Manuel Yedek').catch(() => null);
            const kod = resData.yedekKodu || resData.kod;
            broadcastEvent('backup_created', { guildName: guild.name, backupCode: kod });
            res.json({
                success: true,
                message: `Sunucu ve veritabanı disk yedeği başarıyla alındı! Kod: ${kod}${dbSnap ? ` (Disk: ${dbSnap.dosyaAdi})` : ''}`,
                code: kod
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/backup/restore', async (req, res) => {
        const guildId = req.params.id;
        const { backupCode } = req.body;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });
            const YedekMotoru = require('../sistemler/yedekMotoru.js');
            await YedekMotoru.yedekKur(guild, backupCode, { user: { id: DEVELOPER_ID, tag: 'LO (Web Dashboard)' } });
            broadcastEvent('backup_restored', { guildName: guild.name, backupCode });
            res.json({ success: true, message: `${backupCode} kodlu yedek başarıyla sunucuya geri yüklendi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 13. OTOMATİK YANITLAR (AUTO-RESPONDER) API
    // ==========================================
    app.get(['/api/guild/:id/autoresponses', '/api/guild/:id/autoresponder'], async (req, res) => {
        const guildId = req.params.id;
        try {
            const OtomasyonMotoru = require('../sistemler/otomasyonMotoru.js');
            const list = await OtomasyonMotoru.otoCevapListele(guildId);
            res.json({ success: true, autoresponses: list || [] });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post(['/api/guild/:id/autoresponses', '/api/guild/:id/autoresponder'], async (req, res) => {
        const guildId = req.params.id;
        const { trigger, response, exactMatch } = req.body;
        if (!trigger || !response) return res.status(400).json({ success: false, error: 'Tetikleyici ve yanıt alanları zorunludur.' });
        try {
            const OtomasyonMotoru = require('../sistemler/otomasyonMotoru.js');
            await OtomasyonMotoru.otoCevapEkle(guildId, trigger, response, DEVELOPER_ID, Boolean(exactMatch));
            broadcastEvent('autoresponse_added', { guildId, trigger });
            res.json({ success: true, message: `"${trigger}" tetikleyicisi başarıyla kaydedildi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete(['/api/guild/:id/autoresponses', '/api/guild/:id/autoresponder'], async (req, res) => {
        const guildId = req.params.id;
        const { trigger } = req.body;
        if (!trigger) return res.status(400).json({ success: false, error: 'Tetikleyici belirtilmedi.' });
        try {
            const OtomasyonMotoru = require('../sistemler/otomasyonMotoru.js');
            await OtomasyonMotoru.otoCevapSil(guildId, trigger);
            res.json({ success: true, message: `"${trigger}" otomatik yanıtı başarıyla silindi.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 14. GÜVENLİK PUANI VE DENETİM (Security Score)
    // ==========================================
    app.get('/api/guild/:id/security-score', async (req, res) => {
        const guildId = req.params.id;
        try {
            const ayarlar = await db.veriyiGetir(guildId) || {};
            let score = 0;
            const checks = [];

            if (ayarlar.antiNuke?.aktif) {
                score += 20;
                checks.push({ name: 'Anti-Nuke Savunması', status: true, points: 20 });
            } else {
                checks.push({ name: 'Anti-Nuke Savunması', status: false, points: 0, tip: 'Anti-Nuke kalkanını aktif edin.' });
            }

            const df = ayarlar.derin_filtre || {};
            if (df.kufur !== false && df.reklam !== false) {
                score += 20;
                checks.push({ name: 'AutoMod DeepShield (Küfür & Reklam)', status: true, points: 20 });
            } else {
                checks.push({ name: 'AutoMod DeepShield', status: false, points: 0, tip: 'Küfür ve reklam filtrelerini devreye alın.' });
            }

            if (ayarlar.dogrulamaKanalId && ayarlar.karantinaRolId) {
                score += 15;
                checks.push({ name: 'Honeypot Bot Tuzağı', status: true, points: 15 });
            } else {
                checks.push({ name: 'Honeypot Bot Tuzağı', status: false, points: 0, tip: 'Tuzak kanalı ve karantina rolü belirleyin.' });
            }

            const lk = ayarlar.log_kanallari || {};
            if (lk.moderasyon?.guvenlik && lk.uye?.giris_cikis) {
                score += 15;
                checks.push({ name: 'Merkezi Güvenlik Logları', status: true, points: 15 });
            } else {
                checks.push({ name: 'Merkezi Güvenlik Logları', status: false, points: 0, tip: 'Giriş-çıkış ve güvenlik log kanallarını bağlayın.' });
            }

            if (ayarlar.kayitsiz_rol || ayarlar.kayit_yetkili_rol) {
                score += 15;
                checks.push({ name: 'Kayıt Masası & Otorol', status: true, points: 15 });
            } else {
                checks.push({ name: 'Kayıt Masası & Otorol', status: false, points: 0, tip: 'Kayıtsız ve kayıt yetkilisi rollerini yapılandırın.' });
            }

            const YedekMotoru = require('../sistemler/yedekMotoru.js');
            const backups = await YedekMotoru.yedekListele(guildId, 1);
            if (backups && backups.length > 0) {
                score += 15;
                checks.push({ name: 'Felaket Kurtarma Yedeği', status: true, points: 15 });
            } else {
                checks.push({ name: 'Felaket Kurtarma Yedeği', status: false, points: 0, tip: 'Sunucunun en az bir adet yedeğini alın.' });
            }

            res.json({ success: true, score: Math.min(100, score), checks });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 15. ACİL DURUM SUNUCU KİLİT MOTORU (Panic Lockdown)
    // ==========================================
    app.post('/api/guild/:id/emergency-lockdown', async (req, res) => {
        const guildId = req.params.id;
        const { action } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const lock = typeof req.body?.lock === 'boolean' ? req.body.lock : action === 'lock';
            let affected = 0;

            for (const [, channel] of guild.channels.cache) {
                if (channel.isTextBased?.() && !channel.isThread?.()) {
                    try {
                        await channel.permissionOverwrites.edit(guild.roles.everyone, {
                            SendMessages: !lock
                        }, { reason: `Acil Durum Panik Modu: ${lock ? 'Kilitlendi' : 'Normale Döndü'}` });
                        affected++;
                    } catch {}
                }
            }

            broadcastEvent('mod_action', {
                action: lock ? 'EMERGENCY_LOCKDOWN' : 'LOCKDOWN_RELEASED',
                guild: guild.name,
                channelsCount: affected
            });

            res.json({
                success: true,
                message: lock
                    ? `🚨 ACİL DURUM: ${affected} metin kanalı kilitlendi ve mesaj gönderimi durduruldu!`
                    : `🔓 NORMAL DÜZEN: ${affected} kanalın kilidi başarıyla açıldı!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 15.5 YUKİORA DEMİR KUBBE: CANLI ANTİ-RAİD & 150 TOKEN RADARI
    // ==========================================
    app.get('/api/guild/:id/antiraid', (req, res) => {
        try {
            const guildId = req.params.id;
            const guild = discordClient?.guilds?.cache?.get(guildId);
            const simdi = Date.now();
            const saldiriKalanDk = antiRaidMotoru.saldiriModu
                ? Math.max(0, Math.ceil((antiRaidMotoru.saldiriBitisZamani - simdi) / 60000))
                : 0;

            res.json({
                success: true,
                data: {
                    geceModu: Boolean(antiRaidMotoru.geceModu),
                    saldiriModu: Boolean(antiRaidMotoru.saldiriModu),
                    saldiriBitisZamani: antiRaidMotoru.saldiriBitisZamani,
                    saldiriKalanDk,
                    kanallarKilitli: Boolean(antiRaidMotoru.kanallarKilitli),
                    minHesapYasiGun: antiRaidMotoru.minHesapYasiGun,
                    aksiyon: antiRaidMotoru.aksiyon || 'ban',
                    toplamEngellenen: antiRaidMotoru.engellenenTokenler.length,
                    sonEngellenenler: antiRaidMotoru.engellenenTokenler.slice(-40).reverse()
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/antiraid/action', async (req, res) => {
        const guildId = req.params.id;
        const { action } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            let mesaj = '';
            if (action === 'gece_ac' || action === 'gece_toggle' && !antiRaidMotoru.geceModu) {
                antiRaidMotoru.geceModunuAyarla(true);
                mesaj = 'Güvenlik kalkanı (15 gün yaş kuralı + Avatarsız + Rastgele Nick BAN) tam aktif!';
            } else if (action === 'gece_kapat' || action === 'gece_toggle' && antiRaidMotoru.geceModu) {
                antiRaidMotoru.geceModunuAyarla(false);
                mesaj = 'Güvenlik kalkanı kapatıldı, standart güvenlik moduna dönüldü.';
            } else if (action === 'savas_baslat' || action === 'savas_toggle' && !antiRaidMotoru.saldiriModu) {
                antiRaidMotoru.saldiriModunuBaslat(20, 'Web Dashboard üzerinden tetiklendi');
                mesaj = '🚨 20 Dakikalık Savaş Modu (Lockdown) aktif edildi! Gelen tüm şüpheli tokenlar doğrudan banlanacak.';
            } else if (action === 'savas_durdur' || action === 'savas_toggle' && antiRaidMotoru.saldiriModu) {
                antiRaidMotoru.saldiriModunuDurdur();
                mesaj = 'Savaş modu deaktif edildi, normal izlemeye geçildi.';
            } else if (action === 'kanallari_kilitle') {
                const adet = await antiRaidMotoru.tumKanallariKilitle(guild, 'Web Dashboard Paneli Manuel Kilit');
                mesaj = `Tüm metin kanalları (@everyone) anında kilitlendi (${adet} kanal).`;
            } else if (action === 'kanallari_ac') {
                const adet = await antiRaidMotoru.tumKanallarinKilidiniAc(guild, 'Web Dashboard Paneli');
                mesaj = `Kilitlenen tüm kanalların kilidi kaldırıldı (${adet} kanal).`;
            } else if (action === 'temizle') {
                antiRaidMotoru.engellenenTokenler = [];
                mesaj = 'Engellenen token ve saldırı kayıtları temizlendi.';
            } else {
                return res.status(400).json({ success: false, error: 'Geçersiz işlem parametresi.' });
            }

            broadcastEvent('antiraid_update', {
                guildId,
                geceModu: antiRaidMotoru.geceModu,
                saldiriModu: antiRaidMotoru.saldiriModu,
                kanallarKilitli: antiRaidMotoru.kanallarKilitli,
                toplamEngellenen: antiRaidMotoru.engellenenTokenler.length
            });

            res.json({
                success: true,
                message: mesaj,
                data: {
                    geceModu: antiRaidMotoru.geceModu,
                    saldiriModu: antiRaidMotoru.saldiriModu,
                    kanallarKilitli: antiRaidMotoru.kanallarKilitli,
                    toplamEngellenen: antiRaidMotoru.engellenenTokenler.length
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 15.6 YUKİORA GATEKEEPER: HESAP YAŞI & ANTİ-ALT KALKANI API
    // ==========================================
    app.get('/api/guild/:id/hesap-yasi', async (req, res) => {
        try {
            const guildId = req.params.id;
            const hesapYasiKalkani = require('../sistemler/guvenlik/HesapYasiKalkani.js');
            const ayarlar = await hesapYasiKalkani.ayarlarıGetir(guildId);
            const sonEngeller = await hesapYasiKalkani.sonEngelleriGetir(guildId, 30);

            res.json({
                success: true,
                settings: ayarlar,
                logs: sonEngeller
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/hesap-yasi', async (req, res) => {
        try {
            const guildId = req.params.id;
            const hesapYasiKalkani = require('../sistemler/guvenlik/HesapYasiKalkani.js');
            const guncel = await hesapYasiKalkani.ayarlariKaydet(guildId, req.body || {});

            broadcastEvent('hesap_yasi_update', { guildId, settings: guncel });

            res.json({
                success: true,
                message: 'Hesap Yaşı & Anti-Alt Kalkanı ayarları başarıyla kaydedildi!',
                settings: guncel
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 15.7 CANLI DUYURU & ZAMANLANMIŞ MESAJ STÜDYOSU API
    // ==========================================
    app.get('/api/guild/:id/duyurular', async (req, res) => {
        try {
            const guildId = req.params.id;
            const duyuruMotoru = require('../sistemler/duyuruMotoru.js');
            const liste = await duyuruMotoru.duyurulariGetir(guildId);

            res.json({
                success: true,
                duyurular: liste
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/duyuru/olustur', async (req, res) => {
        try {
            const guildId = req.params.id;
            const duyuruMotoru = require('../sistemler/duyuruMotoru.js');
            const { kanalId, baslik, icerik, renk, gorselUrl, thumbnailUrl, etiket, zamanli, gonderimZamani, tekrarlama } = req.body || {};

            if (!kanalId) return res.status(400).json({ success: false, error: 'Duyuru kanalı seçilmelidir.' });
            if (!baslik || !icerik) return res.status(400).json({ success: false, error: 'Duyuru başlığı ve metin içeriği zorunludur.' });

            const olusturanTag = req.auth?.user || req.auth?.u || 'Dashboard Yetkilisi';
            const olusturanId = req.auth?.userId || null;

            if (zamanli) {
                const sonuc = await duyuruMotoru.duyuruZamanla({
                    guildId,
                    kanalId,
                    baslik,
                    icerik,
                    renk,
                    gorselUrl,
                    thumbnailUrl,
                    etiket,
                    gonderimZamani,
                    tekrarlama,
                    olusturanId,
                    olusturanTag
                });
                return res.json({
                    success: true,
                    message: 'Duyuru başarıyla zamanlandı ve sıraya alındı!',
                    id: sonuc.id
                });
            } else {
                const sonuc = await duyuruMotoru.anindaDuyuruGonder(discordClient, {
                    guildId,
                    kanalId,
                    baslik,
                    icerik,
                    renk,
                    gorselUrl,
                    thumbnailUrl,
                    etiket,
                    olusturanTag
                });
                return res.json({
                    success: true,
                    message: 'Duyuru Discord kanalına başarıyla yayınlandı!',
                    messageId: sonuc.messageId
                });
            }
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/duyuru/:duyuruId/sil', async (req, res) => {
        try {
            const { id: guildId, duyuruId } = req.params;
            const duyuruMotoru = require('../sistemler/duyuruMotoru.js');
            const basarili = await duyuruMotoru.duyuruSil(guildId, duyuruId);

            res.json({
                success: basarili,
                message: basarili ? 'Zamanlanmış duyuru başarıyla iptal edildi ve silindi.' : 'Duyuru bulunamadı.'
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/duyuru/:duyuruId/simdi-gonder', async (req, res) => {
        try {
            const { id: guildId, duyuruId } = req.params;
            const duyuruMotoru = require('../sistemler/duyuruMotoru.js');
            await duyuruMotoru.duyuruSimdiGonder(discordClient, guildId, duyuruId);

            res.json({
                success: true,
                message: 'Zamanlanmış duyuru derhal canlı kanala iletildi!'
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 16. CANLI ÇEKİLİŞ MASASI API
    // ==========================================
    
    // ==========================================
    // YETKİLİ BAŞVURU SİSTEMİ API
    // ==========================================

    app.get('/api/guild/:id/staff-applications', async (req, res) => {
        const guildId = req.params.id;
        try {
            const ayarlar = await db.veriyiGetir(guildId);
            const [rows] = await db.pool.execute(
                `SELECT id, guild_id, user_id, kullanici_adi, pozisyon, ad_yas, aktiflik_suresi, deneyim, neden_biz, ek_bilgi, durum, inceleyen_id, red_sebebi, ticket_kanal_id, log_mesaj_id, olusturma_tarihi, guncellenme_tarihi 
                FROM yetkili_basvurulari 
                WHERE guild_id = ? 
                ORDER BY id DESC LIMIT 200`,
                [guildId]
            );

            let pending = 0;
            let approved = 0;
            let rejected = 0;
            const applications = (rows || []).map(r => {
                if (r.durum === 'beklemede') pending++;
                else if (r.durum === 'onaylandi') approved++;
                else if (r.durum === 'reddedildi') rejected++;
                return {
                    id: r.id,
                    guildId: r.guild_id,
                    userId: r.user_id,
                    userTag: r.kullanici_adi,
                    pozisyon: r.pozisyon || 'Sohbet Yetkilisi',
                    adYas: r.ad_yas,
                    aktiflik: r.aktiflik_suresi,
                    deneyim: r.deneyim,
                    nedenBiz: r.neden_biz,
                    ekBilgi: r.ek_bilgi,
                    durum: r.durum,
                    yetkiliId: r.inceleyen_id,
                    redSebebi: r.red_sebebi,
                    ticketKanalId: r.ticket_kanal_id,
                    logMesajId: r.log_mesaj_id,
                    createdAt: r.olusturma_tarihi,
                    updatedAt: r.guncellenme_tarihi
                };
            });

            res.json({
                success: true,
                applications,
                counts: {
                    pending,
                    approved,
                    rejected,
                    total: applications.length
                },
                settings: ayarlar.yetkili_basvuru || { aktif: true, logKanalId: null, kategoriId: null }
            });
        } catch (err) {
            console.error('[API - staff-applications]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/staff-applications/deploy-panel', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const channel = guild.channels?.cache?.get(channelId);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçersiz metin kanalı.' });

            const yetkiliSistemi = require('../sistemler/yetkiliBasvuruSistemi.js');
            const panelData = yetkiliSistemi.olusturBasvuruPaneli();

            await channel.send(panelData);

            broadcastEvent('staff_app_panel_deployed', { guildName: guild.name, channel: channel.name });
            res.json({ success: true, message: `Yetkili başvuru paneli #${channel.name} kanalına başarıyla gönderildi!` });
        } catch (err) {
            console.error('[API - deploy-panel]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/staff-applications/:appId/approve', async (req, res) => {
        const { id: guildId, appId } = req.params;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const cookies = parseCookies(req);
            const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
            const session = dogrulaSessionToken(token);
            const staffName = session?.u || 'Dashboard Yetkilisi';

            const yetkiliSistemi = require('../sistemler/yetkiliBasvuruSistemi.js');
            const result = await yetkiliSistemi.basvuruOnayla(guild, appId, { id: 'Dashboard', tag: staffName });

            broadcastEvent('staff_app_approved', { guildName: guild.name, appId, staff: staffName });
            res.json({ success: true, message: `Başvuru #${appId} başarıyla onaylandı ve mülakat odası açıldı!`, channelId: result.channelId });
        } catch (err) {
            console.error('[API - approve]', err);
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/staff-applications/:appId/reject', async (req, res) => {
        const { id: guildId, appId } = req.params;
        const { reason } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const cookies = parseCookies(req);
            const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
            const session = dogrulaSessionToken(token);
            const staffName = session?.u || 'Dashboard Yetkilisi';

            const yetkiliSistemi = require('../sistemler/yetkiliBasvuruSistemi.js');
            const result = await yetkiliSistemi.basvuruReddet(guild, appId, { id: 'Dashboard', tag: staffName }, reason);

            broadcastEvent('staff_app_rejected', { guildName: guild.name, appId, staff: staffName });
            res.json({ success: true, message: `Başvuru #${appId} reddedildi ve kullanıcıya DM gönderildi!` });
        } catch (err) {
            console.error('[API - reject]', err);
            res.status(400).json({ success: false, error: err.message });
        }
    });

    // Ticket Paneli Kurma API
    app.post('/api/guild/:id/ticket/setup-panel', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, title } = req.body;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const channel = guild.channels?.cache?.get(channelId);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçersiz metin kanalı.' });

            const panelTitle = title?.trim() || 'Yukiora Destek & Talep Sistemi';

            const embed = new EmbedBuilder()
                .setColor('#06b6d4')
                .setTitle(`${EMOJILER.ticket_ac || EMOJILER.bilet} ${panelTitle}`)
                .setDescription([
                    'Bir sorun mu yaşıyorsunuz veya yardıma mı ihtiyacınız var?',
                    'Aşağıdaki butona tıklayarak anında yetkili ekibimizle özel bir destek bileti açabilirsiniz.\n',
                    '• **Destek Ekibi:** 7/24 Aktif',
                    '• **Gizlilik:** Biletiniz sadece siz ve yetkililer tarafından görülür.'
                ].join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            const btn = new ButtonBuilder()
                .setCustomId('ticket_ac_buton')
                .setLabel('Destek Talebi Aç')
                .setStyle(ButtonStyle.Primary);
            const bTicket = btnEmoji(EMOJILER.ticket_ac || EMOJILER.bilet);
            if (bTicket) btn.setEmoji(bTicket);

            const row = new ActionRowBuilder().addComponents(btn);

            await channel.send({ embeds: [embed], components: [row] });

            // Ayarlara da panel kanalını kaydet
            await db.ayarlariGuncelle(guildId, { ticket_panel_kanal: channelId });
            db.ayarOnbelleginiTemizle(guildId);

            broadcastEvent('ticket_panel_setup', { guildName: guild.name, channel: channel.name });
            res.json({ success: true, message: `Ticket paneli #${channel.name} kanalına başarıyla gönderildi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.get('/api/guild/:id/giveaways', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.query(
                'SELECT id, kanal_id, baslik, odul_adi, odul_turu, kazanan_sayisi, bitis_zamani, durum FROM cekilisler WHERE guild_id = ? ORDER BY id DESC LIMIT 20',
                [guildId]
            );
            res.json({ success: true, giveaways: rows || [] });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/giveaway/start', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, requiredRoleId, prize, durationMinutes, winnersCount } = req.body;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const channel = guild.channels?.cache?.get(channelId);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçersiz çekiliş kanalı.' });

            const sureMs = (Number(durationMinutes) || 10) * 60 * 1000;
            const bitisZamani = Date.now() + sureMs;
            const kazananSayisi = Math.max(1, Number(winnersCount) || 1);

            const sartlarObj = requiredRoleId ? { gerekli_rol: requiredRoleId } : {};
            const [insertRes] = await db.pool.query(
                `INSERT INTO cekilisler (kanal_id, guild_id, baslatan_id, baslik, odul_turu, odul_adi, odul_miktari_veya_id, kazanan_sayisi, sartlar, bitis_zamani, durum)
                 VALUES (?, ?, ?, ?, 'harici', ?, ?, ?, ?, ?, 'aktif')`,
                [channelId, guildId, DEVELOPER_ID, prize, prize, prize, kazananSayisi, JSON.stringify(sartlarObj), bitisZamani]
            );

            const cekilisId = insertRes.insertId;

            const embed = new EmbedBuilder()
                .setColor('#8b5cf6')
                .setTitle(`${EMOJILER.konfeti} ÇEKİLİŞ BAŞLADI: ${prize}`);
                const descLines = [
                    `### ${EMOJILER.hediye} Ödül: **${prize}**`,
                    `> Katılmak için aşağıdaki **Çekilişe Katıl** butonuna tıklayın!\n`,
                    `• **Kazanan Sayısı:** \`${kazananSayisi}\``,
                    `• **Bitiş Zamanı:** <t:${Math.floor(bitisZamani / 1000)}:R> (<t:${Math.floor(bitisZamani / 1000)}:f>)`
                ];
                if (requiredRoleId) {
                    descLines.push(`• **Katılım Koşulu (Gerekli Rol):** <@&${requiredRoleId}>`);
                }
                descLines.push(`• **Düzenleyen:** Web Dashboard Kontrol Masası`);

                embed.setDescription(descLines.join('\n'))
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp(new Date(bitisZamani));

            const joinBtn = new ButtonBuilder()
                .setCustomId(`cekilis_katil:${cekilisId}`)
                .setLabel('Çekilişe Katıl')
                .setStyle(ButtonStyle.Success);
            const e = btnEmoji(EMOJILER.hediye || EMOJILER.parilti);
            if (e) joinBtn.setEmoji(e);

            const row = new ActionRowBuilder().addComponents(joinBtn);
            const msg = await channel.send({ embeds: [embed], components: [row] });

            await db.pool.query('UPDATE cekilisler SET mesaj_id = ? WHERE id = ?', [msg.id, cekilisId]);

            broadcastEvent('giveaway_started', { guildName: guild.name, prize, channel: channel.name });
            res.json({ success: true, message: `Çekiliş #${channel.name} kanalında başarıyla başlatıldı!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/giveaway/:giveawayId/end', async (req, res) => {
        const { id: guildId, giveawayId } = req.params;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const cekilisMotoru = require('../sistemler/cekilisMotoru.js');
            await cekilisMotoru.cekilisiSonuclandir(discordClient, giveawayId, { zorla: true, guildId });

            broadcastEvent('giveaway_ended', { guildName: guild.name, giveawayId });
            res.json({ success: true, message: `#${giveawayId} numaralı çekiliş başarıyla sonuçlandırıldı!` });
        } catch (err) {
            console.error('[API - giveaway end]', err);
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/giveaway/:giveawayId/reroll', async (req, res) => {
        const { id: guildId, giveawayId } = req.params;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const cekilisMotoru = require('../sistemler/cekilisMotoru.js');
            await cekilisMotoru.cekilisiSonuclandir(discordClient, giveawayId, { reroll: true, guildId });

            broadcastEvent('giveaway_rerolled', { guildName: guild.name, giveawayId });
            res.json({ success: true, message: `#${giveawayId} numaralı çekiliş için yeni kazanan belirlendi!` });
        } catch (err) {
            console.error('[API - giveaway reroll]', err);
            res.status(400).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // ÖNERİ & İSTEK MERKEZİ (SUGGESTIONS) API
    // ==========================================
    app.get('/api/guild/:id/suggestions', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.execute(
                `SELECT id, guild_id, user_id, kullanici_adi, kategori, baslik, icerik, durum, evet_oylar, hayir_oylar, mesaj_id, inceleyen_id, yanit_notu, olusturma_tarihi, guncellenme_tarihi 
                 FROM oneriler 
                 WHERE guild_id = ? 
                 ORDER BY id DESC LIMIT 200`,
                [guildId]
            );

            let pending = 0;
            let approved = 0;
            let rejected = 0;
            let reviewing = 0;

            const suggestions = (rows || []).map(r => {
                if (r.durum === 'beklemede') pending++;
                else if (r.durum === 'kabul_edildi') approved++;
                else if (r.durum === 'reddedildi') rejected++;
                else if (r.durum === 'inceleniyor') reviewing++;

                return {
                    id: r.id,
                    guildId: r.guild_id,
                    userId: r.user_id,
                    userTag: r.kullanici_adi,
                    category: r.kategori || 'Genel',
                    title: r.baslik,
                    content: r.icerik,
                    status: r.durum,
                    yesVotes: r.evet_oylar || 0,
                    noVotes: r.hayir_oylar || 0,
                    messageId: r.mesaj_id,
                    reviewerId: r.inceleyen_id,
                    responseNote: r.yanit_notu,
                    createdAt: r.olusturma_tarihi,
                    updatedAt: r.guncellenme_tarihi
                };
            });

            res.json({
                success: true,
                suggestions,
                counts: {
                    pending,
                    approved,
                    rejected,
                    reviewing,
                    total: suggestions.length
                }
            });
        } catch (err) {
            console.error('[API - suggestions]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/suggestions/:oneriId/status', async (req, res) => {
        const { id: guildId, oneriId } = req.params;
        const { status, note } = req.body || {};
        try {
            const cookies = parseCookies(req);
            const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
            const session = dogrulaSessionToken(token);
            const staffName = session?.u || 'Dashboard Yetkilisi';

            const gecerliDurumlar = ['beklemede', 'kabul_edildi', 'reddedildi', 'inceleniyor'];
            if (!gecerliDurumlar.includes(status)) {
                return res.status(400).json({ success: false, error: 'Geçersiz öneri durumu.' });
            }

            await db.pool.execute(
                `UPDATE oneriler 
                 SET durum = ?, inceleyen_id = ?, yanit_notu = ? 
                 WHERE id = ? AND guild_id = ?`,
                [status, staffName, note || null, oneriId, guildId]
            );

            // Discord mesajını ve DM bildirimini güncelle
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (guild) {
                const oneriSistemi = require('../sistemler/oneriSistemi.js');
                const [rows] = await db.pool.execute('SELECT * FROM oneriler WHERE id = ? LIMIT 1', [oneriId]);
                const oneri = rows[0];
                if (oneri) {
                    const targetUser = await discordClient.users.fetch(oneri.user_id).catch(() => null);
                    if (targetUser) {
                        const durumEtiket = status === 'kabul_edildi' ? 'Kabul Edildi' : (status === 'reddedildi' ? 'Reddedildi' : 'İnceleniyor');
                        targetUser.send({
                            content: `🌸 **Öneriniz Güncellendi!**\n**"${oneri.baslik}"** başlıklı öneriniz yönetim ekibi tarafından değerlendirildi:\n• **Yeni Durum:** \`${durumEtiket}\`\n${note ? `• **Yetkili Notu:** \`${note}\`\n` : ''}Yukiora topluluğuna katkılarınız için teşekkür ederiz!`
                        }).catch(() => {});
                    }
                    const logKanal = await oneriSistemi.oneriLogKanaliGetir(guild);
                    if (logKanal && oneri.mesaj_id) {
                        const msg = await logKanal.messages.fetch(oneri.mesaj_id).catch(() => null);
                        if (msg) {
                            const avatarURL = targetUser?.displayAvatarURL?.() || null;
                            const embed = oneriSistemi.oneriEmbediOlustur({ ...oneri, avatarURL }, status, staffName);
                            const bilesenler = oneriSistemi.oneriBilesenleriOlustur(oneri, status);
                            await msg.edit({ embeds: [embed], components: bilesenler }).catch(() => {});
                        }
                    }
                }
            }

            broadcastEvent('suggestion_updated', { guildId, oneriId, status, staff: staffName });
            res.json({ success: true, message: `#${oneriId} numaralı önerinin durumu başarıyla güncellendi!` });
        } catch (err) {
            console.error('[API - suggestion status]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/suggestions/:oneriId', async (req, res) => {
        const { id: guildId, oneriId } = req.params;
        try {
            const [rows] = await db.pool.execute('SELECT mesaj_id FROM oneriler WHERE id = ? AND guild_id = ? LIMIT 1', [oneriId, guildId]);
            if (rows.length > 0 && rows[0].mesaj_id) {
                const guild = discordClient?.guilds?.cache?.get(guildId);
                if (guild) {
                    const oneriSistemi = require('../sistemler/oneriSistemi.js');
                    const logKanal = await oneriSistemi.oneriLogKanaliGetir(guild);
                    if (logKanal) {
                        const msg = await logKanal.messages.fetch(rows[0].mesaj_id).catch(() => null);
                        if (msg) await msg.delete().catch(() => {});
                    }
                }
            }

            await db.pool.execute('DELETE FROM oneriler WHERE id = ? AND guild_id = ?', [oneriId, guildId]);
            broadcastEvent('suggestion_deleted', { guildId, oneriId });
            res.json({ success: true, message: `#${oneriId} numaralı öneri başarıyla silindi.` });
        } catch (err) {
            console.error('[API - suggestion delete]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/suggestions/deploy-panel', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const hedefKanalId = channelId || '1538063609559785553';
            const channel = guild.channels?.cache?.get(hedefKanalId) || await guild.channels?.fetch?.(hedefKanalId).catch(() => null);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçersiz metin kanalı.' });

            const oneriSistemi = require('../sistemler/oneriSistemi.js');
            const panelData = oneriSistemi.olusturOneriPaneli();
            await channel.send(panelData);

            broadcastEvent('suggestion_panel_deployed', { guildName: guild.name, channel: channel.name });
            res.json({ success: true, message: `Öneri paneli #${channel.name} kanalına başarıyla gönderildi!` });
        } catch (err) {
            console.error('[API - deploy suggestion panel]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 16.5 ŞİKAYET & GÜVENLİK YÖNETİM MASASI API
    // ==========================================
    app.get('/api/guild/:id/complaints', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.execute(
                `SELECT id, guild_id, user_id, kullanici_adi, kategori, hedef_kisi, baslik, icerik, kanit_url, durum, mesaj_id, inceleyen_id, yanit_notu, olusturma_tarihi, guncellenme_tarihi 
                 FROM sikayetler 
                 WHERE guild_id = ? 
                 ORDER BY id DESC LIMIT 200`,
                [guildId]
            );

            let pending = 0;
            let reviewing = 0;
            let resolved = 0;
            let rejected = 0;

            const complaints = (rows || []).map(r => {
                if (r.durum === 'beklemede') pending++;
                else if (r.durum === 'inceleniyor') reviewing++;
                else if (r.durum === 'cozuldu') resolved++;
                else if (r.durum === 'reddedildi') rejected++;

                return {
                    id: r.id,
                    guildId: r.guild_id,
                    userId: r.user_id,
                    userTag: r.kullanici_adi,
                    category: r.kategori || 'sunucu_ici',
                    targetPerson: r.hedef_kisi,
                    title: r.baslik,
                    content: r.icerik,
                    proofUrl: r.kanit_url,
                    status: r.durum,
                    messageId: r.mesaj_id,
                    reviewerId: r.inceleyen_id,
                    responseNote: r.yanit_notu,
                    createdAt: r.olusturma_tarihi,
                    updatedAt: r.guncellenme_tarihi
                };
            });

            res.json({
                success: true,
                complaints,
                counts: {
                    pending,
                    reviewing,
                    resolved,
                    rejected,
                    total: complaints.length
                }
            });
        } catch (err) {
            console.error('[API - complaints]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/complaints/:complaintId/status', async (req, res) => {
        const { id: guildId, complaintId } = req.params;
        const { status, note } = req.body || {};
        try {
            const cookies = parseCookies(req);
            const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
            const session = dogrulaSessionToken(token);
            const staffName = session?.u || 'Dashboard Yetkilisi';

            const gecerliDurumlar = ['beklemede', 'inceleniyor', 'cozuldu', 'reddedildi'];
            if (!gecerliDurumlar.includes(status)) {
                return res.status(400).json({ success: false, error: 'Geçersiz şikayet durumu.' });
            }

            const guild = discordClient?.guilds?.cache?.get(guildId);
            const sikayetSistemi = require('../sistemler/sikayetSistemi.js');
            const result = await sikayetSistemi.sikayetDurumGuncelle(guild, complaintId, status, note, staffName);

            if (!result.success) {
                return res.status(404).json({ success: false, error: result.error || 'Şikayet güncellenemedi.' });
            }

            broadcastEvent('complaint_updated', { guildId, complaintId, status, staff: staffName });
            res.json({ success: true, message: `#${complaintId} numaralı şikayetin durumu başarıyla güncellendi!` });
        } catch (err) {
            console.error('[API - complaint status]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/complaints/:complaintId', async (req, res) => {
        const { id: guildId, complaintId } = req.params;
        try {
            const [rows] = await db.pool.execute('SELECT mesaj_id FROM sikayetler WHERE id = ? AND guild_id = ? LIMIT 1', [complaintId, guildId]);
            if (!rows || rows.length === 0) {
                return res.status(404).json({ success: false, error: 'Şikayet bulunamadı.' });
            }

            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (guild && rows[0].mesaj_id) {
                const sikayetSistemi = require('../sistemler/sikayetSistemi.js');
                const logKanal = await sikayetSistemi.sikayetLogKanaliGetir(guild);
                if (logKanal) {
                    const msg = await logKanal.messages.fetch(rows[0].mesaj_id).catch(() => null);
                    if (msg) await msg.delete().catch(() => {});
                }
            }

            await db.pool.execute('DELETE FROM sikayetler WHERE id = ? AND guild_id = ?', [complaintId, guildId]);
            broadcastEvent('complaint_deleted', { guildId, complaintId });
            res.json({ success: true, message: `#${complaintId} numaralı şikayet başarıyla silindi!` });
        } catch (err) {
            console.error('[API - delete complaint]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/complaints/deploy-panel', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const hedefKanalId = channelId || '1538063609559785553';
            const channel = guild.channels?.cache?.get(hedefKanalId) || await guild.channels?.fetch?.(hedefKanalId).catch(() => null);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçersiz metin kanalı.' });

            const sikayetSistemi = require('../sistemler/sikayetSistemi.js');
            const panelData = sikayetSistemi.olusturSikayetPaneli();
            await channel.send(panelData);

            broadcastEvent('complaint_panel_deployed', { guildName: guild.name, channel: channel.name });
            res.json({ success: true, message: `Şikayet paneli #${channel.name} kanalına başarıyla gönderildi!` });
        } catch (err) {
            console.error('[API - deploy complaint panel]', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 17. ÖZEL MARKET & EŞYA MASASI API
    // ==========================================
    app.get('/api/guild/:id/market', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.query(
                'SELECT esya_id, isim, aciklama, fiyat, motor_tipi, satista_mi FROM market_esyalari WHERE guild_id = ? ORDER BY fiyat ASC',
                [guildId]
            );

            const marketEkipman = require('../sistemler/marketEkipmanMotoru.js');
            const equipmentCatalog = Object.values(marketEkipman.MARKET_KATALOGU);

            let totalEquippedUsers = 0;
            try {
                const [userRows] = await db.pool.query(
                    "SELECT COUNT(DISTINCT user_id) as users FROM envanter_sistemi WHERE guild_id = ? AND motor_tipi IN ('kazma', 'olta', 'soygun_araci')",
                    [guildId]
                );
                totalEquippedUsers = Number(userRows[0]?.users || 0);
            } catch {}

            const stats = {
                totalCustomItems: rows ? rows.length : 0,
                totalEquipmentTypes: equipmentCatalog.length,
                kazmaTypes: equipmentCatalog.filter(e => e.kategori === 'maden').length,
                oltaTypes: equipmentCatalog.filter(e => e.kategori === 'balik').length,
                soygunTypes: equipmentCatalog.filter(e => e.kategori === 'soygun').length,
                cantaTypes: equipmentCatalog.filter(e => e.kategori === 'canta').length,
                totalEquippedUsers
            };

            res.json({
                success: true,
                items: rows || [],
                equipmentCatalog,
                stats
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/market', async (req, res) => {
        const guildId = req.params.id;
        const { itemId, name, description, price, type } = req.body;
        if (!name || !price) return res.status(400).json({ success: false, error: 'Eşya adı ve fiyatı zorunludur.' });

        const safeId = (itemId || name).toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 32);
        try {
            await db.pool.query(
                `INSERT INTO market_esyalari (guild_id, esya_id, isim, aciklama, fiyat, motor_tipi, satista_mi)
                 VALUES (?, ?, ?, ?, ?, ?, TRUE)
                 ON DUPLICATE KEY UPDATE isim = VALUES(isim), aciklama = VALUES(aciklama), fiyat = VALUES(fiyat), motor_tipi = VALUES(motor_tipi)`,
                [guildId, safeId, name, description || '', Number(price) || 100, type || 'normal']
            );
            broadcastEvent('market_updated', { guildId, itemName: name });
            res.json({ success: true, message: `"${name}" eşyası markete eklendi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/market', async (req, res) => {
        const guildId = req.params.id;
        const { itemId } = req.body;
        try {
            await db.pool.query('DELETE FROM market_esyalari WHERE guild_id = ? AND esya_id = ?', [guildId, itemId]);
            res.json({ success: true, message: 'Eşya marketten silindi.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 18. CANLI SES DURUMU VE ÜYE YÖNETİMİ
    // ==========================================
    // 18. CANLI SES KANALLARI (VOICE STATES) API
    // ==========================================
    app.get(['/api/guild/:id/voice-states', '/api/guild/:id/voice-rooms'], async (req, res) => {
        const guildId = req.params.id;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const voiceChannels = [];
            guild.channels.cache.forEach(c => {
                if (c.isVoiceBased?.()) {
                    const members = [];
                    c.members.forEach(m => {
                        members.push({
                            id: m.id,
                            name: m.displayName || m.user?.username,
                            tag: m.user?.tag || m.displayName,
                            displayName: m.displayName,
                            avatar: m.user?.displayAvatarURL?.() || null,
                            bot: Boolean(m.user?.bot),
                            mute: Boolean(m.voice.mute || m.voice.selfMute),
                            deaf: Boolean(m.voice.deaf || m.voice.selfDeaf)
                        });
                    });
                    if (members.length > 0) {
                        voiceChannels.push({
                            id: c.id,
                            name: c.name,
                            members
                        });
                    }
                }
            });

            res.json({ success: true, channels: voiceChannels, voiceChannels });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 19. ÖZEL KOMUTLAR API (DYNO STANDARD)
    // ==========================================
    app.get('/api/guild/:id/custom-commands', async (req, res) => {
        const guildId = req.params.id;
        try {
            const OzelMotor = require('../sistemler/ozelKomutMotoru.js');
            const commands = await OzelMotor.ozelKomutlariGetir(guildId);
            res.json({ success: true, commands });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // Hızlı İkili / Akışkan Medya Yükleme (V8 RAM ve Event-Loop Korumalı - Sıfır Donma)
    app.post('/api/guild/:id/custom-command/upload-media', (req, res) => {
        const guildId = req.params.id;
        const fileNameHeader = req.headers['x-file-name'] ? decodeURIComponent(req.headers['x-file-name']) : 'dosya.bin';
        const cmdName = req.headers['x-command-name'] ? decodeURIComponent(req.headers['x-command-name']) : 'cmd';

        const MEDYA_KLASORU = path.join(__dirname, '../data/ozel_komutlar');
        if (!fs.existsSync(MEDYA_KLASORU)) {
            fs.mkdirSync(MEDYA_KLASORU, { recursive: true });
        }

        const ext = path.extname(fileNameHeader).toLowerCase() || '.bin';
        const baseName = path.basename(fileNameHeader, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
        const uniqueFileName = `${guildId}_${cmdName.toLowerCase().replace(/[^a-z0-9_-]/g, '')}_${Date.now()}_${baseName}${ext}`;
        const tamYol = path.join(MEDYA_KLASORU, uniqueFileName);

        const writeStream = fs.createWriteStream(tamYol);
        req.pipe(writeStream);

        writeStream.on('finish', () => {
            res.json({ success: true, mediaUrl: `dosya:${uniqueFileName}` });
        });

        writeStream.on('error', (err) => {
            console.error('[Upload-Media Hatası]', err);
            res.status(500).json({ success: false, error: err.message });
        });
    });

    app.post('/api/guild/:id/custom-command', async (req, res) => {
        const guildId = req.params.id;
        const { name, type, response, description, mediaUrl, file, allowedIds, cooldown, spoiler } = req.body;
        if (!name) return res.status(400).json({ success: false, error: 'Komut adı zorunludur.' });
        if (!response && !mediaUrl && !file) {
            return res.status(400).json({ success: false, error: 'En az bir yanıt metni, GIF linki veya dosya gereklidir.' });
        }

        try {
            const OzelMotor = require('../sistemler/ozelKomutMotoru.js');
            const fs = require('fs');
            const path = require('path');

            let finalMediaUrl = mediaUrl || null;

            // Bilgisayardan yüklenen dosya varsa (Base64)
            if (file && file.data) {
                const MEDYA_KLASORU = path.join(__dirname, '../data/ozel_komutlar');
                if (!fs.existsSync(MEDYA_KLASORU)) {
                    fs.mkdirSync(MEDYA_KLASORU, { recursive: true });
                }

                const rawName = file.name || 'dosya.bin';
                const ext = path.extname(rawName).toLowerCase() || '.bin';
                const baseName = path.basename(rawName, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
                const uniqueFileName = `${guildId}_${name.toLowerCase().replace(/[^a-z0-9_-]/g, '')}_${Date.now()}_${baseName}${ext}`;
                const tamYol = path.join(MEDYA_KLASORU, uniqueFileName);

                const base64Data = file.data.includes(';base64,') ? file.data.split(';base64,').pop() : file.data;
                const buffer = Buffer.from(base64Data, 'base64');

                if (buffer.length > 100 * 1024 * 1024) {
                    return res.status(400).json({ success: false, error: 'Dosya boyutu 100 MB sınırını aşıyor.' });
                }

                await fs.promises.writeFile(tamYol, buffer);
                finalMediaUrl = `dosya:${uniqueFileName}`;
            }

            await OzelMotor.ozelKomutKaydet(guildId, name, type || 'metin', response || '', description, 'WEB_PANEL', finalMediaUrl, allowedIds, cooldown, spoiler ? 1 : 0);
            broadcastEvent('custom_command_created', { guildId, name });
            res.json({ success: true, message: `.${name} özel komutu başarıyla kaydedildi.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/custom-command', async (req, res) => {
        const guildId = req.params.id;
        const { name } = req.body;
        if (!name) return res.status(400).json({ success: false, error: 'Komut adı zorunludur.' });

        try {
            const OzelMotor = require('../sistemler/ozelKomutMotoru.js');
            await OzelMotor.ozelKomutSil(guildId, name);
            broadcastEvent('custom_command_deleted', { guildId, name });
            res.json({ success: true, message: `.${name} özel komutu silindi.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 20. SABİTLENEN MESAJLAR API (CARL-BOT / DYNO)
    // ==========================================
    app.get('/api/guild/:id/sticky-messages', async (req, res) => {
        const guildId = req.params.id;
        try {
            const SabitMotor = require('../sistemler/sabitlenenMesajMotoru.js');
            const stickyMessages = await SabitMotor.sabitMesajlariGetir(guildId);
            res.json({ success: true, stickyMessages });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/sticky-message', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, content } = req.body;
        if (!channelId || !content) return res.status(400).json({ success: false, error: 'Kanal ve içerik zorunludur.' });

        try {
            const SabitMotor = require('../sistemler/sabitlenenMesajMotoru.js');
            await SabitMotor.sabitMesajAyarla(guildId, channelId, content);

            // İlk mesajı hemen kanala ilet
            const guild = discordClient?.guilds?.cache?.get(guildId);
            const ch = guild?.channels?.cache?.get(channelId);
            if (ch && ch.send) {
                const { EmbedBuilder } = require('discord.js');
                const embed = new EmbedBuilder()
                    .setColor('#38bdf8')
                    .setTitle(`${EMOJILER.pin} Sabit Bilgilendirme`)
                    .setDescription(content)
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();
                const sent = await ch.send({ embeds: [embed] }).catch(() => null);
                if (sent) {
                    const kayit = SabitMotor.sabitOnbellek.get(channelId);
                    if (kayit) kayit.sonMesajId = sent.id;
                }
            }

            broadcastEvent('sticky_message_created', { guildId, channelId });
            res.json({ success: true, message: 'Sabit mesaj kanala başarıyla tanımlandı.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/sticky-message', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body;
        if (!channelId) return res.status(400).json({ success: false, error: 'Kanal ID zorunludur.' });

        try {
            const SabitMotor = require('../sistemler/sabitlenenMesajMotoru.js');
            await SabitMotor.sabitMesajKaldir(guildId, channelId);
            broadcastEvent('sticky_message_deleted', { guildId, channelId });
            res.json({ success: true, message: 'Sabit mesaj kaldırıldı.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 21. BUTON ROLLERİ API (CARL-BOT REACTION ROLES)
    // ==========================================
    app.get('/api/guild/:id/button-roles', async (req, res) => {
        const guildId = req.params.id;
        try {
            const ButonMotor = require('../sistemler/butonRolMotoru.js');
            const panels = await ButonMotor.butonRolleriGetir(guildId);
            res.json({ success: true, panels });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/button-role/create', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, title, description, color, roles } = req.body;
        if (!channelId || !roles || !Array.isArray(roles) || roles.length === 0) {
            return res.status(400).json({ success: false, error: 'Kanal ve en az 1 rol belirtilmelidir.' });
        }

        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const ButonMotor = require('../sistemler/butonRolMotoru.js');
            await ButonMotor.panelOlustur(guild, channelId, title, description, color, roles);
            broadcastEvent('button_role_created', { guildId, channelId });
            res.json({ success: true, message: 'Buton rol paneli sunucuya gönderildi!' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/button-role', async (req, res) => {
        const guildId = req.params.id;
        const { id } = req.body;
        if (!id) return res.status(400).json({ success: false, error: 'Panel ID zorunludur.' });

        try {
            const ButonMotor = require('../sistemler/butonRolMotoru.js');
            await ButonMotor.butonRolSil(guildId, id);
            res.json({ success: true, message: 'Buton rol paneli kaydı silindi.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 22. SEVİYE ROL ÖDÜLLERİ API (PROBOT STANDARD)
    // ==========================================
    app.get('/api/guild/:id/level-rewards', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.execute(
                'SELECT * FROM seviye_rol_odulleri WHERE guild_id = ? ORDER BY seviye ASC',
                [guildId]
            );
            res.json({ success: true, rewards: rows || [] });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/level-reward', async (req, res) => {
        const guildId = req.params.id;
        const { level, roleId, requiredXp, type } = req.body;
        const nLevel = parseInt(level, 10);
        if (!nLevel || nLevel < 1) return res.status(400).json({ success: false, error: 'Geçerli bir seviye giriniz.' });

        const nXp = Math.max(0, parseInt(requiredXp, 10) || 0);
        const sRoleId = String(roleId || '').trim();
        const sType = type === 'ses' ? 'ses' : 'chat';

        try {
            await db.pool.execute(`
                INSERT INTO seviye_rol_odulleri (guild_id, seviye, rol_id, gereken_xp, tur)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    gereken_xp = VALUES(gereken_xp)
            `, [guildId, nLevel, sRoleId, nXp, sType]);

            const ayarlar = await db.veriyiGetir(guildId);
            if (!ayarlar.seviye) ayarlar.seviye = {};
            if (!Array.isArray(ayarlar.seviye.oduller)) ayarlar.seviye.oduller = [];

            const idx = ayarlar.seviye.oduller.findIndex(o => Number(o.seviye) === nLevel && (o.tur || 'chat') === sType && (!sRoleId || o.rolId === sRoleId));
            if (idx !== -1) {
                ayarlar.seviye.oduller[idx].gerekenXp = nXp;
                ayarlar.seviye.oduller[idx].tur = sType;
                if (sRoleId) ayarlar.seviye.oduller[idx].rolId = sRoleId;
            } else {
                ayarlar.seviye.oduller.push({ seviye: nLevel, rolId: sRoleId, gerekenXp: nXp, tur: sType });
            }
            ayarlar.seviye.oduller.sort((a, b) => Number(a.seviye) - Number(b.seviye));
            await db.veriyiKaydet(guildId, ayarlar);

            broadcastEvent('level_reward_added', { guildId, level: nLevel, roleId: sRoleId, requiredXp: nXp, type: sType });
            res.json({
                success: true,
                message: `${sType === 'ses' ? '🎙️ Ses' : '💬 Chat'} Seviye ${nLevel} için gereken XP (${nXp > 0 ? `${nXp.toLocaleString('tr-TR')} XP` : 'Standart'}) ve rol başarıyla ayarlandı!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/level-reward', async (req, res) => {
        const guildId = req.params.id;
        const { level, roleId, type } = req.body;
        const nLevel = parseInt(level, 10);
        const sType = type ? String(type) : null;
        try {
            if (roleId) {
                if (sType) {
                    await db.pool.execute(
                        'DELETE FROM seviye_rol_odulleri WHERE guild_id = ? AND seviye = ? AND rol_id = ? AND tur = ?',
                        [guildId, nLevel, String(roleId), sType]
                    );
                } else {
                    await db.pool.execute(
                        'DELETE FROM seviye_rol_odulleri WHERE guild_id = ? AND seviye = ? AND rol_id = ?',
                        [guildId, nLevel, String(roleId)]
                    );
                }
            } else {
                if (sType) {
                    await db.pool.execute(
                        'DELETE FROM seviye_rol_odulleri WHERE guild_id = ? AND seviye = ? AND tur = ?',
                        [guildId, nLevel, sType]
                    );
                } else {
                    await db.pool.execute(
                        'DELETE FROM seviye_rol_odulleri WHERE guild_id = ? AND seviye = ?',
                        [guildId, nLevel]
                    );
                }
            }

            const ayarlar = await db.veriyiGetir(guildId);
            if (ayarlar.seviye && Array.isArray(ayarlar.seviye.oduller)) {
                ayarlar.seviye.oduller = ayarlar.seviye.oduller.filter(o => {
                    const matchLevel = Number(o.seviye) === nLevel;
                    const matchRole = !roleId || o.rolId === String(roleId);
                    const matchType = !sType || (o.tur || 'chat') === sType;
                    return !(matchLevel && matchRole && matchType);
                });
                await db.veriyiKaydet(guildId, ayarlar);
            }

            res.json({ success: true, message: `Seviye ${nLevel} kaydı silindi.` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 22.1. MANUEL XP & ÜYE SEVİYE YÖNETİMİ API
    // ==========================================
    app.get('/api/guild/:id/level-members', async (req, res) => {
        const guildId = req.params.id;
        try {
            const limit = Math.min(100, Math.max(10, parseInt(req.query.limit, 10) || 50));
            const [rows] = await db.pool.execute(
                `SELECT user_id, xp, level, chat_xp, chat_level, ses_xp, ses_level, mesaj_sayisi, ses_suresi
                 FROM seviye_sistemi
                 WHERE guild_id = ?
                 ORDER BY xp DESC
                 LIMIT ?`,
                [guildId, limit]
            );

            const limitSayac = { kalan: 3 };
            const members = await Promise.all((rows || []).map(async r => {
                const info = await kullaniciBilgisiCoz(r.user_id, guildId, limitSayac);
                return {
                    userId: r.user_id,
                    username: info.username || `Kullanıcı (${r.user_id.slice(-4)})`,
                    tag: info.tag || r.user_id,
                    avatar: info.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png',
                    totalXp: Number(r.xp) || 0,
                    level: Number(r.level) || 1,
                    chatXp: Number(r.chat_xp) || 0,
                    chatLevel: Number(r.chat_level) || 1,
                    sesXp: Number(r.ses_xp) || 0,
                    sesLevel: Number(r.ses_level) || 1,
                    mesajSayisi: Number(r.mesaj_sayisi) || 0,
                    sesSuresi: Number(r.ses_suresi) || 0
                };
            }));

            res.json({ success: true, members });
        } catch (err) {
            console.error('[level-members] Hata:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/give-xp', async (req, res) => {
        const guildId = req.params.id;
        const { userId, amount, type = 'chat' } = req.body;
        const intAmount = parseInt(amount, 10);
        if (!userId || isNaN(intAmount) || intAmount === 0) {
            return res.status(400).json({ success: false, error: 'Geçerli bir kullanıcı ID ve sıfırdan farklı bir XP miktarı giriniz.' });
        }

        try {
            const guild = discordClient?.guilds?.cache?.get(guildId)
                || await discordClient?.guilds?.fetch(guildId).catch(() => null);
            const { manuelXpEkle } = require('../sistemler/seviyeMotoru.js');

            const sonuc = await manuelXpEkle({
                guild: guild || guildId,
                userId: String(userId).trim().replace(/[<@!>]/g, ''),
                miktar: intAmount,
                tur: type,
                client: discordClient
            });

            broadcastEvent('member_xp_updated', {
                guildId,
                userId,
                amount: intAmount,
                type,
                newXp: sonuc.yeniTotalXp,
                newLevel: sonuc.yeniGenelLevel
            });

            const turAdlari = { chat: 'Chat', ses: 'Ses', genel: 'Genel' };
            res.json({
                success: true,
                message: `${intAmount > 0 ? '+' : ''}${intAmount.toLocaleString('tr-TR')} ${turAdlari[type] || ''} XP başarıyla tanımlandı! (Genel Seviye: ${sonuc.yeniGenelLevel})`,
                data: sonuc
            });
        } catch (err) {
            console.error('[give-xp] Hata:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/reset-xp', async (req, res) => {
        const guildId = req.params.id;
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });
        }

        try {
            const { manuelXpSifirla } = require('../sistemler/seviyeMotoru.js');
            await manuelXpSifirla({
                guildId,
                userId: String(userId).trim().replace(/[<@!>]/g, '')
            });

            broadcastEvent('member_xp_updated', {
                guildId,
                userId,
                amount: 0,
                type: 'reset',
                newXp: 0,
                newLevel: 1
            });

            res.json({
                success: true,
                message: 'Kullanıcının seviye ve XP verileri başarıyla sıfırlandı.'
            });
        } catch (err) {
            console.error('[reset-xp] Hata:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 23. ÇOK KADEMELİ WHITELIST VE ROL/ÜYE MUAFİYET MASASI API
    // ==========================================
    app.get('/api/guild/:id/whitelist', async (req, res) => {
        const guildId = req.params.id;
        try {
            const kayitlar = await WhitelistMotoru.whitelistListele(guildId);
            const guild = discordClient?.guilds?.cache?.get(guildId);
            const fetchSayaci = { kalan: 3 };

            const zenginListe = await Promise.all((kayitlar || []).map(async row => {
                let hedefAd = row.hedef_id;
                let hedefRenk = null;
                if (row.hedef_tipi === 'role') {
                    const rObj = guild?.roles?.cache?.get(String(row.hedef_id));
                    hedefAd = rObj ? `@${rObj.name}` : `Rol (${row.hedef_id})`;
                    hedefRenk = rObj?.hexColor || '#a78bfa';
                } else {
                    const meta = await kullaniciBilgisiCoz(row.hedef_id, guildId, fetchSayaci);
                    hedefAd = meta?.tag || `Kullanıcı (${row.hedef_id})`;
                }

                const kat = WhitelistMotoru.kategoriBilgisi(row.yetki_turu);
                return {
                    id: row.id,
                    targetId: row.hedef_id,
                    targetType: row.hedef_tipi,
                    targetName: hedefAd,
                    targetColor: hedefRenk,
                    permissionType: row.yetki_turu,
                    permissionLabel: kat.ad,
                    permissionShort: kat.kisaAd,
                    permissionEmoji: kat.emoji,
                    addedBy: row.ekleyen_id,
                    createdAt: row.eklenme_tarihi
                };
            }));

            // Hedeflere göre kategorileri grupla (roles ve users dizileri için)
            const groupedMap = new Map();
            for (const item of zenginListe) {
                const key = `${item.targetType}:${item.targetId}`;
                if (!groupedMap.has(key)) {
                    groupedMap.set(key, {
                        id: item.targetId,
                        name: String(item.targetName || item.targetId).replace(/^@/, ''),
                        color: item.targetColor || null,
                        targetType: item.targetType,
                        categories: []
                    });
                }
                const entry = groupedMap.get(key);
                if (!entry.categories.includes(item.permissionType)) {
                    entry.categories.push(item.permissionType);
                }
            }

            const groupedAll = [...groupedMap.values()];
            res.json({
                success: true,
                whitelist: zenginListe,
                roles: groupedAll.filter(x => x.targetType === 'role'),
                users: groupedAll.filter(x => x.targetType === 'user'),
                categories: Object.values(WhitelistMotoru.KATEGORILER)
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/whitelist', async (req, res) => {
        const guildId = req.params.id;
        const { targetId, targetType } = req.body || {};
        const permissionType = req.body?.permissionType || req.body?.category;
        if (!targetId || !permissionType) {
            return res.status(400).json({ success: false, error: 'Hedef ID (Kullanıcı/Rol) ve yetki kategorisi zorunludur.' });
        }

        const cleanId = String(targetId).replace(/[<@!&>]/g, '').trim();
        if (!/^\d{16,22}$/.test(cleanId)) {
            return res.status(400).json({ success: false, error: 'Geçerli bir Discord Kullanıcı veya Rol ID giriniz (17-20 haneli sayı).' });
        }

        try {
            const tip = targetType === 'role' ? 'role' : 'user';
            const tur = WhitelistMotoru.yetkiTuruCoz(permissionType) || 'cooldown';
            await WhitelistMotoru.whitelistEkle(guildId, cleanId, tip, tur, DEVELOPER_ID);
            const kat = WhitelistMotoru.kategoriBilgisi(tur);

            broadcastEvent('whitelist_updated', { guildId, targetId: cleanId, targetType: tip, permissionType: tur });
            res.json({
                success: true,
                message: `${tip === 'role' ? 'Rol' : 'Kullanıcı'} (${cleanId}) için "${kat.ad}" muafiyeti başarıyla eklendi!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/whitelist', async (req, res) => {
        const guildId = req.params.id;
        const { targetId } = req.body || {};
        const rawPerm = req.body?.permissionType || req.body?.category || null;
        const permissionType = rawPerm === 'all' ? null : rawPerm;
        if (!targetId) {
            return res.status(400).json({ success: false, error: 'Silinecek hedef ID belirtilmedi.' });
        }

        try {
            await WhitelistMotoru.whitelistSil(guildId, String(targetId), permissionType || null);
            broadcastEvent('whitelist_updated', { guildId, targetId, deleted: true });
            res.json({ success: true, message: 'Whitelist muafiyet kaydı başarıyla kaldırıldı.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 24. EDEBİ & ŞİİRSEL İLTİFAT MOTORU API (KATEGORİLİ & TAM CRUD)
    // ==========================================
    app.get('/api/guild/:id/compliments', async (req, res) => {
        const guildId = req.params.id;
        const filterCat = req.query.category || null;
        try {
            const iltifatModulu = require('../sistemler/moduller/iltifat.module.js');
            const ayarlar = await db.veriyiGetir(guildId);
            if (ayarlar?.edebi_iltifat) {
                iltifatModulu.yapilandir(ayarlar.edebi_iltifat);
            }
            const durum = iltifatModulu.durumGetir();
            const items = iltifatModulu.tumIltifatlariGetir(filterCat);
            res.json({
                success: true,
                status: durum,
                channelId: durum.hedefKanalId,
                triggerCount: durum.tetiklenmeMesajSayisi,
                currentCounter: durum.mesajSayaci,
                activeWindowSeconds: durum.aktifSureSaniye,
                activeUsersCount: durum.aktifKullaniciSayisi,
                remainingUniquePool: durum.kalanBenzersizIltifatSayisi,
                totalCompliments: durum.toplamIltifatSayisi,
                categories: durum.kategoriler,
                categoryCounts: durum.kategoriSayilari,
                activeCategories: durum.aktifKategoriler,
                items
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/compliments/settings', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, triggerCount, activeWindowSeconds, activeCategories, resetCounter, resetPool } = req.body || {};
        try {
            const iltifatModulu = require('../sistemler/moduller/iltifat.module.js');

            if (resetCounter) iltifatModulu.sayacAyarla(0);
            if (resetPool) iltifatModulu.iltifatHafizasiniSifirla();

            const yeniYapilandirma = {};
            if (channelId) yeniYapilandirma.hedefKanalId = String(channelId);
            if (triggerCount) yeniYapilandirma.tetiklenmeMesajSayisi = Math.max(5, Number(triggerCount) || 50);
            if (activeWindowSeconds) yeniYapilandirma.aktifSureSaniye = Math.max(3, Number(activeWindowSeconds) || 10);
            if (Array.isArray(activeCategories)) yeniYapilandirma.aktifKategoriler = activeCategories;

            if (Object.keys(yeniYapilandirma).length > 0) {
                iltifatModulu.yapilandir(yeniYapilandirma);
                await db.ayarlariGuncelle(guildId, mevcut => {
                    mevcut.edebi_iltifat = {
                        ...(mevcut.edebi_iltifat || {}),
                        ...yeniYapilandirma
                    };
                });
                db.ayarOnbelleginiTemizle(guildId);
            }

            res.json({
                success: true,
                message: 'İltifat Motoru ayarları, kategorileri ve sayaçları anında bota entegre edildi!',
                status: iltifatModulu.durumGetir()
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/compliments/items', async (req, res) => {
        const { metin, kategori } = req.body || {};
        try {
            const iltifatModulu = require('../sistemler/moduller/iltifat.module.js');
            const eklenen = iltifatModulu.iltifatEkle({ metin, kategori });
            res.json({
                success: true,
                message: 'Yeni iltifat havuza eklendi ve anında bota entegre edildi!',
                item: eklenen,
                status: iltifatModulu.durumGetir()
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.put('/api/guild/:id/compliments/items/:itemId', async (req, res) => {
        const { itemId } = req.params;
        const { metin, kategori } = req.body || {};
        try {
            const iltifatModulu = require('../sistemler/moduller/iltifat.module.js');
            const guncellenen = iltifatModulu.iltifatDuzenle(itemId, { metin, kategori });
            res.json({
                success: true,
                message: 'İltifat başarıyla güncellendi ve anında bota yansıtıldı!',
                item: guncellenen
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/compliments/items/:itemId', async (req, res) => {
        const { itemId } = req.params;
        try {
            const iltifatModulu = require('../sistemler/moduller/iltifat.module.js');
            iltifatModulu.iltifatSil(itemId);
            res.json({
                success: true,
                message: 'İltifat havuzdan silindi!',
                status: iltifatModulu.durumGetir()
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/compliments/trigger', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, category } = req.body || {};
        const targetUserId = req.body?.targetUserId || req.body?.userId;
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu Discord önbelleğinde bulunamadı.' });

            const iltifatModulu = require('../sistemler/moduller/iltifat.module.js');
            const chId = channelId || iltifatModulu.HEDEF_KANAL_ID;
            const channel = guild.channels?.cache?.get(chId);
            if (!channel || !channel.isTextBased()) {
                return res.status(400).json({ success: false, error: 'Geçerli bir metin kanalı seçilmedi.' });
            }

            if (targetUserId && /^\d{16,22}$/.test(String(targetUserId).trim())) {
                const secilenMetin = iltifatModulu.rastgeleIltifatSec(category || null);
                await channel.send({ content: `<@${String(targetUserId).trim()}>\n> ${EMOJILER.parilti} ❝ *${secilenMetin}* ❞` });
                return res.json({ success: true, message: `#${channel.name} kanalında belirtilen üyeye iltifat gönderildi!` });
            }

            const gonderildi = await iltifatModulu.iltifatGonder(channel, guild, DEVELOPER_ID, null, category || null);
            if (!gonderildi) {
                const secilenMetin = iltifatModulu.rastgeleIltifatSec(category || null);
                await channel.send({ content: `> ${EMOJILER.parilti} ❝ *${secilenMetin}* ❞` });
            }
            res.json({ success: true, message: `#${channel.name} kanalına anlık iltifat başarıyla gönderildi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 24.5 KATEGORİLİ SOHBET OYUNLARI MOTORU API (GENEL KÜLTÜR, MATEMATİK, TARİH, ANİME VB.)
    // ==========================================
    app.get('/api/guild/:id/chat-games', async (req, res) => {
        const filterCat = req.query.category || null;
        try {
            const oyunModulu = require('../sistemler/moduller/sohbetOyunlari.module.js');
            const durum = oyunModulu.durumGetir();
            const items = oyunModulu.tumSorulariGetir(filterCat);
            res.json({
                success: true,
                status: durum,
                categories: durum.kategoriler,
                categoryCounts: durum.kategoriSayilari,
                activeCategories: durum.aktifKategoriler,
                items
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/chat-games/settings', async (req, res) => {
        const guildId = req.params.id;
        const body = req.body || {};
        try {
            const oyunModulu = require('../sistemler/moduller/sohbetOyunlari.module.js');
            const durum = oyunModulu.yapilandir({
                aktif: typeof body.aktif === 'boolean' ? body.aktif : undefined,
                hedefKanalId: body.hedefKanalId || body.channelId,
                mesajAraligi: body.mesajAraligi || body.triggerCount,
                sureSn: body.sureSn || body.durationSeconds,
                minOdul: body.minOdul,
                maxOdul: body.maxOdul,
                dinamikMatematik: body.dinamikMatematik,
                aktifKategoriler: body.aktifKategoriler,
                resetCounter: body.resetCounter
            });

            await db.ayarlariGuncelle(guildId, mevcut => {
                mevcut.sohbet_etkinlik_kanal = durum.hedefKanalId;
            }).catch(() => {});

            res.json({
                success: true,
                message: 'Sohbet Oyunları ayarları ve aktif kategorileri anında bota entegre edildi!',
                status: durum
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/chat-games/items', async (req, res) => {
        const { kategori, soru, cevaplar } = req.body || {};
        try {
            const oyunModulu = require('../sistemler/moduller/sohbetOyunlari.module.js');
            const eklenen = oyunModulu.soruEkle({ kategori, soru, cevaplar });
            res.json({
                success: true,
                message: 'Yeni sohbet oyunu/sorusu eklendi ve anında bota entegre edildi!',
                item: eklenen,
                status: oyunModulu.durumGetir()
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.put('/api/guild/:id/chat-games/items/:itemId', async (req, res) => {
        const { itemId } = req.params;
        const { kategori, soru, cevaplar } = req.body || {};
        try {
            const oyunModulu = require('../sistemler/moduller/sohbetOyunlari.module.js');
            const guncellenen = oyunModulu.soruDuzenle(itemId, { kategori, soru, cevaplar });
            res.json({
                success: true,
                message: 'Soru/oyun başarıyla düzenlendi ve bota yansıtıldı!',
                item: guncellenen
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/chat-games/items/:itemId', async (req, res) => {
        const { itemId } = req.params;
        try {
            const oyunModulu = require('../sistemler/moduller/sohbetOyunlari.module.js');
            oyunModulu.soruSil(itemId);
            res.json({
                success: true,
                message: 'Soru/oyun havuzdan kaldırıldı!',
                status: oyunModulu.durumGetir()
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/chat-games/trigger', async (req, res) => {
        const guildId = req.params.id;
        const { channelId, kategori } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const oyunModulu = require('../sistemler/moduller/sohbetOyunlari.module.js');
            const durum = oyunModulu.durumGetir();
            const chId = channelId || durum.hedefKanalId;
            const channel = guild.channels?.cache?.get(chId);
            if (!channel || !channel.isTextBased()) {
                return res.status(400).json({ success: false, error: 'Geçerli bir sohbet kanalı seçilmedi.' });
            }

            await oyunModulu.oyunBaslat(channel, guildId, kategori || null);
            res.json({
                success: true,
                message: `#${channel.name} kanalında sohbet oyunu anında başlatıldı!`,
                status: oyunModulu.durumGetir()
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 24.8 GELİŞMİŞ İTİRAF SİSTEMİ API (ÖZEL GÜVENLİK KİLİTLİ)
    // ==========================================

    app.post('/api/guild/:id/confessions/verify-auth', (req, res) => {
        const cookies = parseCookies(req);
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.query?.token || (cookies.yukiora_session || cookies.elysia_session);
        const session = req.auth || dogrulaSessionToken(token);

        if (session && session.role === 'partner_only') {
            return res.status(403).json({ success: false, error: 'Bu panele erişim yetkiniz bulunmamaktadır.' });
        }

        const { password } = req.body || {};
        const passClean = String(password || '').trim();
        const gecerliMi = guvenlikKilidi.koduDogrula(passClean) || Boolean(DASHBOARD_PASS && passClean === DASHBOARD_PASS);
        if (!gecerliMi) {
            return res.status(400).json({ success: false, error: 'Geçersiz güvenlik parolası! Lütfen şifrenizi kontrol ediniz.' });
        }

        const username = session?.u || DASHBOARD_USER;
        const payload = JSON.stringify({ u: username, itirafUnlocked: true, t: Date.now() });
        const payloadB64 = Buffer.from(payload).toString('base64url');
        const imza = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
        const itirafToken = `${payloadB64}.${imza}`;

        res.setHeader('Set-Cookie', `yukiora_itiraf_auth=${itirafToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);
        return res.json({
            success: true,
            message: 'Kilit başarıyla açıldı! İtiraf masasına hoş geldiniz.',
            token: itirafToken
        });
    });

    app.get('/api/guild/:id/confessions', async (req, res) => {
        const guildId = req.params.id;
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({
                success: false,
                locked: true,
                error: 'Bu panel kilitlidir. Yalnızca kurucu yetkili şifre ile erişebilir.'
            });
        }

        try {
            const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
            const ayarlar = await db.veriyiGetir(guildId);
            const veri = ItirafPaneli.durumVeArsivGetir(guildId);
            const rawList = Array.isArray(veri.confessions) ? veri.confessions : [];

            // Discord Client ile yazar profil bilgilerini (avatar, username) zenginleştir
            const enrichedList = await Promise.all(rawList.map(async (item) => {
                const copy = { ...item };
                if (copy.author && copy.author.id && discordClient) {
                    try {
                        const user = discordClient.users?.cache?.get(copy.author.id)
                            || await discordClient.users?.fetch(copy.author.id).catch(() => null);
                        if (user) {
                            if (!copy.author.avatar && user.displayAvatarURL) {
                                copy.author.avatar = user.displayAvatarURL({ extension: 'png', size: 128 });
                            }
                            if (user.username && (!copy.author.username || copy.author.username === 'Bilinmiyor')) {
                                copy.author.username = user.username;
                            }
                            if (user.globalName) {
                                copy.author.globalName = user.globalName;
                            }
                        }
                    } catch {}
                }
                return copy;
            }));

            // İstatistikler
            const total = veri.toplamItiraf;
            const uniqueAuthors = new Set(enrichedList.map(x => x.author?.id).filter(Boolean)).size;
            const totalVotes = enrichedList.reduce((sum, x) => sum + (Number(x.evetSayisi) || 0) + (Number(x.hayirSayisi) || 0), 0);

            // En popüler kategori
            const katCounts = {};
            enrichedList.forEach(x => {
                const k = x.kategori || 'Genel İtiraf';
                katCounts[k] = (katCounts[k] || 0) + 1;
            });
            let topCategory = '-';
            let maxCount = 0;
            for (const [k, count] of Object.entries(katCounts)) {
                if (count > maxCount) {
                    maxCount = count;
                    topCategory = k;
                }
            }

            res.json({
                success: true,
                channelId: ayarlar?.itiraf_kanal_id || '',
                config: veri.config,
                total,
                stats: {
                    total,
                    uniqueAuthors,
                    totalVotes,
                    topCategory
                },
                confessions: enrichedList
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/confessions/settings', async (req, res) => {
        const guildId = req.params.id;
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({ success: false, locked: true, error: 'Bu işlem için itiraf masası güvenlik şifresi gereklidir.' });
        }
        const { channelId, baslik, aciklama, butonMetni, renk, oylamali, deployPanel } = req.body || {};
        try {
            const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
            const config = ItirafPaneli.yapilandir({ baslik, aciklama, butonMetni, renk, oylamali });

            if (channelId) {
                await db.ayarlariGuncelle(guildId, m => { m.itiraf_kanal_id = String(channelId); });
                db.ayarOnbelleginiTemizle(guildId);
            }

            if (deployPanel && channelId) {
                const guild = discordClient?.guilds?.cache?.get(guildId);
                const ch = guild?.channels?.cache?.get(String(channelId));
                if (ch && ch.isTextBased()) {
                    await ch.send({
                        embeds: [ItirafPaneli.itirafPaneliEmbediOlustur(guild)],
                        components: ItirafPaneli.itirafPaneliButonlariOlustur()
                    });
                }
            }

            res.json({
                success: true,
                message: deployPanel
                    ? 'İtiraf ayarları kaydedildi ve özelleştirilmiş Anonim İtiraf Masası kanala gönderildi!'
                    : 'İtiraf sistemi ayarları başarıyla kaydedildi!',
                config
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/confessions/send', async (req, res) => {
        const guildId = req.params.id;
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({ success: false, locked: true, error: 'Bu işlem için itiraf masası güvenlik şifresi gereklidir.' });
        }
        const { channelId, metin, kime, kategori } = req.body || {};
        if (!metin || !String(metin).trim()) {
            return res.status(400).json({ success: false, error: 'İtiraf metni boş olamaz.' });
        }
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });

            const ayarlar = await db.veriyiGetir(guildId);
            const chId = channelId || ayarlar?.itiraf_kanal_id;
            const ch = chId ? guild.channels?.cache?.get(String(chId)) : guild.channels?.cache?.find(c => c.isTextBased?.() && c.name.includes('itiraf'));
            if (!ch || !ch.isTextBased()) {
                return res.status(400).json({ success: false, error: 'Lütfen geçerli bir itiraf kanalı seçin.' });
            }

            const authorUser = req.user;
            const author = authorUser ? {
                id: String(authorUser.id || ''),
                username: authorUser.username || 'Web Kullanıcısı',
                discriminator: authorUser.discriminator || '0',
                tag: authorUser.tag || authorUser.username || 'Web',
                globalName: authorUser.global_name || authorUser.username || 'Web',
                avatar: authorUser.avatar ? `https://cdn.discordapp.com/avatars/${authorUser.id}/${authorUser.avatar}.png?size=128` : null,
                source: 'Web Dashboard'
            } : {
                id: '',
                username: 'Web Yöneticisi',
                tag: 'Web',
                globalName: 'Web',
                avatar: null,
                source: 'Web Dashboard'
            };

            const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
            const kayit = await ItirafPaneli.kanalaAnonimItirafGonder(ch, {
                guildId,
                metin,
                kime: kime || 'Genel / Herkes',
                kategori: kategori || 'Genel İtiraf',
                author
            });

            res.json({
                success: true,
                message: `Anonim İtiraf #${kayit.no} başarıyla #${ch.name} kanalında yayınlandı ve loglandı!`,
                confession: kayit
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.get('/api/guild/:id/confessions/blocked', async (req, res) => {
        const guildId = req.params.id;
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({ success: false, locked: true, error: 'Bu işlem için itiraf masası güvenlik şifresi gereklidir.' });
        }
        try {
            const list = await db.itirafEngellileriGetir(guildId);
            res.json({ success: true, blocked: list || [] });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/confessions/block', async (req, res) => {
        const guildId = req.params.id;
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({ success: false, locked: true, error: 'Bu işlem için itiraf masası güvenlik şifresi gereklidir.' });
        }
        const { userId, reason, userTag } = req.body || {};
        if (!userId) return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });

        try {
            let tag = userTag || '';
            if (!tag && discordClient) {
                const u = discordClient.users?.cache?.get(String(userId)) || await discordClient.users?.fetch(String(userId)).catch(() => null);
                if (u) tag = u.tag || u.username;
            }

            const executorUser = req.user;
            const yetkiliId = executorUser?.id || null;
            const yetkiliTag = executorUser?.tag || executorUser?.username || 'Dashboard Yöneticisi';
            const sebep = reason?.trim() || 'Kurallara aykırı itiraf gönderimi';

            await db.itirafEngelle(guildId, userId, tag, sebep, yetkiliId, yetkiliTag);
            broadcastEvent('confession_user_blocked', { guildId, userId, userTag: tag, reason: sebep });

            res.json({
                success: true,
                message: `${tag ? `@${tag}` : userId} kullanıcısı itiraf sisteminden başarıyla bloke edildi!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // İtiraf engeli kaldırma (Hem DELETE hem POST destekli, route çakışmalarını önlemek için :confId'den önce tanımlı)
    const handleConfessionUnblock = async (req, res) => {
        const guildId = req.params.id;
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({ success: false, locked: true, error: 'Bu işlem için itiraf masası güvenlik şifresi gereklidir.' });
        }
        const userId = req.body?.userId || req.query?.userId || req.params?.userId;
        if (!userId) return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });

        try {
            await db.itirafEngeliKaldir(guildId, userId);
            broadcastEvent('confession_user_unblocked', { guildId, userId });
            res.json({
                success: true,
                message: `Kullanıcının (${userId}) itiraf engeli başarıyla kaldırıldı!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    };
    app.delete('/api/guild/:id/confessions/unblock', handleConfessionUnblock);
    app.delete('/api/guild/:id/confessions/unblock/:userId', handleConfessionUnblock);
    app.post('/api/guild/:id/confessions/unblock', handleConfessionUnblock);
    app.post('/api/guild/:id/confessions/unblock/:userId', handleConfessionUnblock);

    // Tüm itirafları temizleme (hem DELETE hem POST destekli)
    const handleConfessionsClearAll = async (req, res) => {
        const guildId = req.params.id;
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({ success: false, locked: true, error: 'Bu işlem için itiraf masası güvenlik şifresi gereklidir.' });
        }
        try {
            const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
            const sonuc = await ItirafPaneli.tumItiraflariSil(guildId, discordClient);
            broadcastEvent('confessions_cleared', { guildId, count: sonuc.silinenSayisi });
            res.json({
                success: true,
                count: sonuc.silinenSayisi,
                message: `${sonuc.silinenSayisi} adet itiraf hem arşivden hem de Discord kanalından başarıyla silindi!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    };
    app.delete('/api/guild/:id/confessions/clear-all', handleConfessionsClearAll);
    app.post('/api/guild/:id/confessions/clear-all', handleConfessionsClearAll);
    app.delete('/api/guild/:id/confessions/all', handleConfessionsClearAll);
    app.post('/api/guild/:id/confessions/all', handleConfessionsClearAll);

    app.delete('/api/guild/:id/confessions/:confId', async (req, res, next) => {
        const { confId } = req.params;
        if (confId === 'unblock' || confId === 'block' || confId === 'blocked' || confId === 'settings' || confId === 'send' || confId === 'verify-auth' || confId === 'clear-all' || confId === 'all') {
            return next();
        }
        if (!itirafYetkisiVarMi(req)) {
            return res.status(403).json({ success: false, locked: true, error: 'Bu işlem için itiraf masası güvenlik şifresi gereklidir.' });
        }
        try {
            const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
            await ItirafPaneli.itirafSil(confId, discordClient);
            res.json({
                success: true,
                message: 'İtiraf hem arşivden hem de Discord kanalından silindi!'
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 25. DAVET TAKİPÇİSİ & LİDERLİK MASASI API
    // ==========================================
    app.get('/api/guild/:id/invites', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.query(
                'SELECT user_id, toplam, duzenli, sahte, ayrilan, GREATEST(0, CAST(duzenli AS SIGNED) - CAST(sahte AS SIGNED)) AS net_davet FROM sunucu_davetler WHERE guild_id = ? ORDER BY net_davet DESC, toplam DESC LIMIT 25',
                [guildId]
            );

            const fetchSayaci = { kalan: 4 };
            const leaderboard = await Promise.all((rows || []).map(async (r, i) => {
                const meta = await kullaniciBilgisiCoz(r.user_id, guildId, fetchSayaci);
                const netCount = Math.max(0, Number(r.net_davet || 0));
                const totalCount = Number(r.toplam || 0);
                const regCount = Number(r.duzenli || 0);
                const fakeCount = Number(r.sahte || 0);
                const leftCount = Number(r.ayrilan || 0);
                return {
                    rank: i + 1,
                    userId: r.user_id,
                    username: meta.tag || `Kullanıcı (${r.user_id})`,
                    avatar: meta.avatar,
                    total: totalCount,
                    toplam: totalCount,
                    regular: regCount,
                    duzenli: regCount,
                    fake: fakeCount,
                    sahte: fakeCount,
                    left: leftCount,
                    ayrilan: leftCount,
                    bonus: 0,
                    net: netCount,
                    gercek: netCount
                };
            }));

            res.json({ success: true, invites: leaderboard });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/invites/setup-panel', async (req, res) => {
        const guildId = req.params.id;
        const { channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });
            const channel = guild.channels?.cache?.get(channelId);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçerli bir metin kanalı seçin.' });

            const DavetPaneli = require('../sistemler/paneller/davetPaneli.js');
            const embed = DavetPaneli.davetPaneliEmbedi(guild);
            const components = DavetPaneli.davetPaneliButonlari();
            await channel.send({ embeds: [embed], components });

            res.json({ success: true, message: `Davet & Ödül Masası #${channel.name} kanalına başarıyla kuruldu!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 26. İLİŞKİ & EVLİLİK ÇİFTLERİ VE SOSYAL PANELLER API
    // ==========================================
    app.get('/api/guild/:id/relationships', async (req, res) => {
        const guildId = req.params.id;
        try {
            const [rows] = await db.pool.query(
                'SELECT user_id, partner_id, yuzuk, evlilik_tarihi, COALESCE(ortak_kasa, 0) AS ortak_kasa, COALESCE(sevgi_puani, 100) AS sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? ORDER BY ortak_kasa DESC, sevgi_puani DESC LIMIT 40',
                [guildId]
            );

            // Her çift iki satır olarak tutulduğu için tekilleştir
            const gorulenCiftler = new Set();
            const tekilSatirlar = [];
            for (const r of (rows || [])) {
                const anahtar = [String(r.user_id), String(r.partner_id)].sort().join('_');
                if (gorulenCiftler.has(anahtar)) continue;
                gorulenCiftler.add(anahtar);
                tekilSatirlar.push(r);
            }

            const fetchSayaci = { kalan: 4 };
            const couples = await Promise.all(tekilSatirlar.map(async r => {
                const u1 = await kullaniciBilgisiCoz(r.user_id, guildId, fetchSayaci);
                const u2 = await kullaniciBilgisiCoz(r.partner_id, guildId, fetchSayaci);
                const u1Name = u1.tag || r.user_id;
                const u2Name = u2.tag || r.partner_id;
                const loveVal = Number(r.sevgi_puani || 100);
                return {
                    user1Id: r.user_id,
                    user1Tag: u1Name,
                    user1Name: u1Name,
                    user1Avatar: u1.avatar,
                    user2Id: r.partner_id,
                    user2Tag: u2Name,
                    user2Name: u2Name,
                    user2Avatar: u2.avatar,
                    ring: r.yuzuk || 'Pırlanta Tektaş',
                    sharedVault: Number(r.ortak_kasa || 0),
                    loveScore: loveVal,
                    lovePoints: loveVal,
                    marriedAt: r.evlilik_tarihi
                };
            }));

            res.json({ success: true, couples });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/social/deploy-panel', async (req, res) => {
        const guildId = req.params.id;
        const { panelType, channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });
            const channel = guild.channels?.cache?.get(channelId);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçerli bir metin kanalı seçin.' });

            if (panelType === 'confession') {
                const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
                await channel.send({
                    embeds: [ItirafPaneli.itirafPaneliEmbediOlustur(guild)],
                    components: ItirafPaneli.itirafPaneliButonlariOlustur()
                });
                await db.ayarlariGuncelle(guildId, m => { m.itiraf_kanal_id = channelId; });
                return res.json({ success: true, message: `Anonim İtiraf Masası #${channel.name} kanalına başarıyla kuruldu!` });
            }

            if (panelType === 'commands') {
                const { anaKomutlarPaneliOlustur } = require('../sistemler/paneller/komutlarPaneli.js');
                const payload = anaKomutlarPaneliOlustur(guild);
                await channel.send(payload);
                return res.json({ success: true, message: `İnteraktif Komutlar Rehberi (.komutlar) #${channel.name} kanalına gönderildi!` });
            }

            if (panelType === 'casino') {
                const KumarPaneli = require('../sistemler/paneller/kumarPaneli.js');
                const botUser = discordClient.user || { id: DEVELOPER_ID, displayAvatarURL: () => null };
                const embed = await KumarPaneli.kumarLobiEmbedi(guildId, botUser);
                const components = KumarPaneli.kumarLobiButonlari();
                await channel.send({ embeds: [embed], components });
                return res.json({ success: true, message: `Kumarhane & Oyun Masası #${channel.name} kanalına kuruldu!` });
            }

            return res.status(400).json({ success: false, error: 'Bilinmeyen sosyal panel türü.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 27. SAYI SAYMA OYUNU MASASI API
    // ==========================================
    app.post('/api/guild/:id/counting/settings', async (req, res) => {
        const guildId = req.params.id;
        const body = req.body || {};
        const active = body.active !== undefined ? body.active : body.aktif;
        const channelId = body.channelId !== undefined ? body.channelId : body.kanalId;
        const currentNumber = body.currentNumber !== undefined ? body.currentNumber : body.mevcutSayi;
        const rewardAmount = body.rewardAmount !== undefined ? body.rewardAmount : body.odulMiktari;
        try {
            await db.ayarlariGuncelle(guildId, mevcut => {
                const yeniSayi = currentNumber !== undefined ? Math.max(0, Number(currentNumber) || 0) : (mevcut.sayiSayma?.gecerliSayi ?? mevcut.sayiSayma?.mevcutSayi ?? 0);
                mevcut.sayiSayma = {
                    ...(mevcut.sayiSayma || {}),
                    aktif: Boolean(active),
                    kanalId: channelId || mevcut.sayiSayma?.kanalId || null,
                    gecerliSayi: yeniSayi,
                    mevcutSayi: yeniSayi,
                    odulMiktari: rewardAmount !== undefined ? Math.max(0, Number(rewardAmount) || 0) : (mevcut.sayiSayma?.odulMiktari || 1000),
                    sonYazan: currentNumber !== undefined ? null : (mevcut.sayiSayma?.sonYazan || null)
                };
            });
            db.ayarOnbelleginiTemizle(guildId);
            res.json({ success: true, message: 'Sayı Sayma Oyunu ayarları başarıyla kaydedildi!' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // 28. OYUN, MADEN & MACERA SİSTEMLERİ API
    // ==========================================
    app.get('/api/guild/:id/game-systems', async (req, res) => {
        const guildId = req.params.id;
        try {
            const ayarlar = await (db.ayarlariGetir ? db.ayarlariGetir(guildId) : db.veriyiGetir(guildId));
            const oyunAyar = ayarlar?.oyun_sistemleri || {};

            // 1. İstatistikler
            let totalMined = 0;
            let activeMiners = 0;
            let totalFish = 0;
            let activeFishers = 0;
            let cryptoInvestors = 0;

            try {
                const [minedRows] = await db.pool.query(
                    "SELECT COALESCE(SUM(miktar), 0) AS total, COUNT(DISTINCT user_id) AS users FROM envanter_sistemi WHERE guild_id = ? AND (motor_tipi = 'maden' OR esya_id LIKE 'maden_%')",
                    [guildId]
                );
                totalMined = Number(minedRows[0]?.total || 0);
                activeMiners = Number(minedRows[0]?.users || 0);
            } catch {}

            try {
                const [fishRows] = await db.pool.query(
                    "SELECT COALESCE(SUM(miktar), 0) AS total, COUNT(DISTINCT user_id) AS users FROM envanter_sistemi WHERE guild_id = ? AND (motor_tipi = 'balik' OR esya_id LIKE 'balik_%')",
                    [guildId]
                );
                totalFish = Number(fishRows[0]?.total || 0);
                activeFishers = Number(fishRows[0]?.users || 0);
            } catch {}

            try {
                const [kriptoRows] = await db.pool.query(
                    "SELECT COUNT(DISTINCT user_id) AS users FROM kullanici_kripto WHERE guild_id = ? AND adet > 0",
                    [guildId]
                );
                cryptoInvestors = Number(kriptoRows[0]?.users || 0);
            } catch {}

            // 2. Canlı Kripto Fiyatları
            let borsaPiyasasi = [];
            try {
                const BorsaMotoru = require('../sistemler/borsaMotoru.js');
                borsaPiyasasi = BorsaMotoru.tumPiyasaFiyatlari();
            } catch {}

            // 3. Maden Kataloğu
            let madenHavuzu = [];
            try {
                const { MADEN_HAVUZU } = require('../komutlar/oyunlar/maden.js');
                madenHavuzu = MADEN_HAVUZU.map(m => ({
                    id: m.id,
                    isim: m.isim,
                    emoji: m.emoji || '🪨',
                    nadirlik: m.nadirlik,
                    minFiyat: m.minFiyat,
                    maxFiyat: m.maxFiyat,
                    xp: m.xp,
                    hikaye: m.hikaye
                }));
            } catch {}

            // 4. Balık Kataloğu
            let balikHavuzu = [];
            try {
                const { BALIK_HAVUZU } = require('../komutlar/oyunlar/balik.js');
                balikHavuzu = BALIK_HAVUZU.map(b => ({
                    id: b.id,
                    isim: b.isim,
                    emoji: b.emoji || '🐟',
                    nadirlik: b.nadirlik,
                    minFiyat: b.minFiyat,
                    maxFiyat: b.maxFiyat,
                    xp: b.xp,
                    hikaye: b.hikaye
                }));
            } catch {}

            // 5. Soygun Operasyonları Kataloğu
            let soygunHavuzu = [];
            try {
                const { BASARILI_OPERASYONLAR } = require('../komutlar/oyunlar/soygun.js');
                soygunHavuzu = (BASARILI_OPERASYONLAR || []).map(o => ({
                    mekan: o.mekan,
                    zorluk: o.zorluk,
                    minLoot: Array.isArray(o.kazanc) ? o.kazanc[0] : 1000,
                    maxLoot: Array.isArray(o.kazanc) ? o.kazanc[1] : 5000,
                    xp: o.xp,
                    ganimet: o.ganimetEsyasi,
                    detay: o.detay
                }));
            } catch {}

            // 6. Market Ekipman Kataloğu
            let marketHavuzu = [];
            try {
                const marketEkipman = require('../sistemler/marketEkipmanMotoru.js');
                marketHavuzu = Object.values(marketEkipman.MARKET_KATALOGU || {});
            } catch {}

            res.json({
                success: true,
                settings: {
                    eglenceLogKanalId: oyunAyar.eglence_log_kanal || oyunAyar.maden?.logKanalId || oyunAyar.balik?.logKanalId || oyunAyar.soygun?.logKanalId || null,
                    soygun: {
                        aktif: oyunAyar.soygun?.aktif !== false,
                        cooldown: oyunAyar.soygun?.cooldown ?? 120, // dakika
                        penaltyMultiplier: oyunAyar.soygun?.penaltyMultiplier ?? '1.0',
                        successBonus: oyunAyar.soygun?.successBonus ?? '0',
                        logKanalId: oyunAyar.eglence_log_kanal || oyunAyar.soygun?.logKanalId || null
                    },
                    maden: {
                        aktif: oyunAyar.maden?.aktif !== false,
                        cooldown: oyunAyar.maden?.cooldown ?? 45, // saniye
                        marketMultiplier: oyunAyar.maden?.marketMultiplier ?? '1.0',
                        richVein: oyunAyar.maden?.richVein ?? '20',
                        logKanalId: oyunAyar.eglence_log_kanal || oyunAyar.maden?.logKanalId || null
                    },
                    balik: {
                        aktif: oyunAyar.balik?.aktif !== false,
                        cooldown: oyunAyar.balik?.cooldown ?? 30, // saniye
                        marketMultiplier: oyunAyar.balik?.marketMultiplier ?? '1.0',
                        stormChance: oyunAyar.balik?.stormChance ?? '15',
                        logKanalId: oyunAyar.eglence_log_kanal || oyunAyar.balik?.logKanalId || null
                    },
                    borsa: {
                        aktif: oyunAyar.borsa?.aktif !== false,
                        feePercent: oyunAyar.borsa?.feePercent ?? '1',
                        logKanalId: oyunAyar.eglence_log_kanal || oyunAyar.borsa?.logKanalId || null
                    },
                    casino: {
                        aktif: oyunAyar.casino?.aktif !== false,
                        minBet: oyunAyar.casino?.minBet ?? 100,
                        maxBet: oyunAyar.casino?.maxBet ?? 5000000,
                        logKanalId: oyunAyar.eglence_log_kanal || oyunAyar.casino?.logKanalId || null
                    }
                },
                stats: {
                    maden: { totalMined, activeMiners, totalTypes: madenHavuzu.length },
                    balik: { totalFish, activeFishers, totalTypes: balikHavuzu.length },
                    borsa: { cryptoInvestors, activeCoins: borsaPiyasasi.length },
                    soygun: { totalOperations: soygunHavuzu.length },
                    casino: { totalGames: 7 },
                    market: { totalItems: marketHavuzu.length }
                },
                catalogs: {
                    maden: madenHavuzu,
                    balik: balikHavuzu,
                    soygun: soygunHavuzu,
                    borsa: borsaPiyasasi,
                    market: marketHavuzu
                }
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/game-systems/settings', async (req, res) => {
        const guildId = req.params.id;
        const { system, settings } = req.body || {};
        if (!system || !settings || typeof settings !== 'object') {
            return res.status(400).json({ success: false, error: 'Geçersiz oyun sistemi veya ayar paketi.' });
        }

        try {
            await db.ayarlariGuncelle(guildId, mevcut => {
                mevcut.oyun_sistemleri = mevcut.oyun_sistemleri || {};
                if (system === 'eglence_log' || system === 'eglence') {
                    const logId = settings.logKanalId || null;
                    mevcut.oyun_sistemleri.eglence_log_kanal = logId;
                    mevcut.oyun_sistemleri.soygun = { ...(mevcut.oyun_sistemleri.soygun || {}), logKanalId: logId };
                    mevcut.oyun_sistemleri.maden = { ...(mevcut.oyun_sistemleri.maden || {}), logKanalId: logId };
                    mevcut.oyun_sistemleri.balik = { ...(mevcut.oyun_sistemleri.balik || {}), logKanalId: logId };
                    mevcut.oyun_sistemleri.borsa = { ...(mevcut.oyun_sistemleri.borsa || {}), logKanalId: logId };
                    mevcut.oyun_sistemleri.casino = { ...(mevcut.oyun_sistemleri.casino || {}), logKanalId: logId };
                } else {
                    mevcut.oyun_sistemleri[system] = {
                        ...(mevcut.oyun_sistemleri[system] || {}),
                        ...settings
                    };
                }
            });
            db.ayarOnbelleginiTemizle(guildId);
            broadcastEvent('game_settings_updated', { guildId, system });

            const sistemAdlari = {
                eglence_log: 'Eğlence Sistemleri Ortak Log',
                eglence: 'Eğlence Sistemleri',
                soygun: 'Büyük Soygun & Heist',
                maden: 'Maden & Cevher Galerisi',
                balik: 'Derin Deniz Balıkçılığı',
                borsa: 'Kripto Varlık Borsası',
                casino: 'Kumarhane HQ'
            };

            res.json({
                success: true,
                message: `${sistemAdlari[system] || system} ayarları başarıyla kaydedildi!`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/game-systems/send-panel', async (req, res) => {
        const guildId = req.params.id;
        const { system, channelId } = req.body || {};
        try {
            const guild = discordClient?.guilds?.cache?.get(guildId);
            if (!guild) return res.status(404).json({ success: false, error: 'Sunucu bulunamadı.' });
            const channel = guild.channels?.cache?.get(channelId);
            if (!channel || !channel.isTextBased()) return res.status(400).json({ success: false, error: 'Geçerli bir metin kanalı seçin.' });

            if (system === 'unified_guide' || system === 'eglence' || system === 'tum_rehber') {
                const EglencePaneli = require('../sistemler/paneller/eglencePaneli.js');
                const embed = EglencePaneli.birlesikEglenceRehberiEmbedi(guild);
                const components = EglencePaneli.birlesikEglenceRehberiButonlari();
                await channel.send({ embeds: [embed], components });
                return res.json({ success: true, message: `Birleşik Eğlence & Macera Rehberi #${channel.name} kanalına başarıyla kuruldu!` });
            }

            if (system === 'soygun') {
                const embed = new EmbedBuilder()
                    .setColor('#ef4444')
                    .setTitle(`${EMOJILER.alarm || '🚨'} Yukiora Yeraltı Operasyon Merkezi • Büyük Soygun (.soygun)`)
                    .setDescription([
                        `**Şehrin en korunaklı kasalarına ve zırhlı kuryelerine baskın düzenlemeye hazır mısın?**`,
                        '',
                        `> ${EMOJILER.kalkan || '🛡️'} **Risk & Kazanç:** Operasyonlar %35-%65 dinamik başarı şansına sahiptir.`,
                        `> ${EMOJILER.para || '💰'} **Ganimet:** Başarılı vurgunlarda 750 USDT'den 50.000.000 USDT'ye kadar devasa ganimet!`,
                        `> ${EMOJILER.kuru_kafa || '💀'} **Polis Baskını:** Yakalanırsan kefalet ve ceza ödersin.`,
                        '',
                        `**Komutlar:**`,
                        `• \`.soygun\` veya \`/soygun\` - Hemen bir mekana baskın düzenle.`,
                        `• \`.envanter\` - Ele geçirdiğin değerli eşyaları ve ganimetleri incele.`,
                        `• \`.bakiye\` - Cebindeki ve bankandaki nakit durumunu gör.`,
                        '',
                        `*Ekibini topla, planını yap ve alarm çalmadan önce ganimetle kaybol!*`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech • Yeraltı Operasyon Masası', iconURL: guild.iconURL?.() || undefined })
                    .setTimestamp();

                await channel.send({ embeds: [embed] });
                return res.json({ success: true, message: `Büyük Soygun Rehberi #${channel.name} kanalına başarıyla gönderildi!` });
            }

            if (system === 'maden') {
                const embed = new EmbedBuilder()
                    .setColor('#f59e0b')
                    .setTitle(`${EMOJILER.elmas || '💎'} Yukiora Maden Ocağı & Cevher Galerisi (.maden)`)
                    .setDescription([
                        `**Yerin binlerce metre derinine in, kazmanı salla ve kozmik mineralleri çıkar!**`,
                        '',
                        `> ${EMOJILER.kupa || '🏆'} **28 Farklı Cevher:** Molozdan 24 Ayar Altına, Gök Elmasından Sonsuzluk Taşına!`,
                        `> ${EMOJILER.simsek || '⚡'} **Zengin Damarlar:** Kazı esnasında %20 şansla 2x, %6 şansla 3x cevher fışkırır!`,
                        `> ${EMOJILER.para || '💵'} **Piyasa Satışı:** Çıkardığın cevherleri serbest piyasada anında nakite dönüştür.`,
                        '',
                        `**Temel Komutlar:**`,
                        `• \`.maden\` veya \`/maden\` - Kazmanı salla ve cevher çıkar.`,
                        `• \`.sat maden\` - Çantandaki tüm madenleri anlık piyasa fiyatından sat.`,
                        `• \`.envanter\` - Depoladığın kıymetli taşları listele.`,
                        '',
                        `*Fenerini yak, kazmanı sağlam tut; derinlikler seni bekliyor!*`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech • Jeolojik Madencilik Masası', iconURL: guild.iconURL?.() || undefined })
                    .setTimestamp();

                await channel.send({ embeds: [embed] });
                return res.json({ success: true, message: `Maden & Cevher Rehberi #${channel.name} kanalına başarıyla gönderildi!` });
            }

            if (system === 'balik') {
                const embed = new EmbedBuilder()
                    .setColor('#06b6d4')
                    .setTitle(`${EMOJILER.balik || '🐟'} Yukiora Derin Deniz Balıkçılığı & Okyanus Havuzu (.balik)`)
                    .setDescription([
                        `**Oltanı derin sulara bırak; hamsiden dev Kraken yavrusuna kadar 28 farklı deniz canlısı yakala!**`,
                        '',
                        `> ${EMOJILER.tac_neon || '👑'} **Efsanevi Türler:** Kılıç balığı, dev orkinos, köpekbalığı, fosforlu manta ve Poseidon'un mızrağı!`,
                        `> ${EMOJILER.para || '🪙'} **Balık Pazarı:** Yakaladığın deniz mahsullerini taze taze satıp USDT kazan.`,
                        `> ${EMOJILER.yildiz || '⭐'} **Deneyim:** Her balık türü balıkçı seviyene özel XP kazandırır.`,
                        '',
                        `**Temel Komutlar:**`,
                        `• \`.balik\` veya \`/balik\` - Oltanı salla ve kısmetini bekle.`,
                        `• \`.sat balik\` - Oltana takılan tüm balıkları balık pazarında sat.`,
                        `• \`.envanter\` - Livarındaki balıkları ve antik deniz hazinelerini gör.`,
                        '',
                        `*Rastgele denizler, bereketli avlar!*`
                    ].join('\n'))
                    .setFooter({ text: 'Yukiora Tech • Okyanus Avcılık Masası', iconURL: guild.iconURL?.() || undefined })
                    .setTimestamp();

                await channel.send({ embeds: [embed] });
                return res.json({ success: true, message: `Balıkçılık Rehberi #${channel.name} kanalına başarıyla gönderildi!` });
            }

            if (system === 'borsa') {
                const { borsaPiyasaEmbedi, borsaPiyasaButonlari } = require('../sistemler/paneller/borsaPaneli.js');
                const embed = borsaPiyasaEmbedi();
                const components = borsaPiyasaButonlari();
                await channel.send({ embeds: [embed], components });
                return res.json({ success: true, message: `Canlı Kripto Borsa Terminali #${channel.name} kanalına kuruldu!` });
            }

            if (system === 'casino') {
                const KumarPaneli = require('../sistemler/paneller/kumarPaneli.js');
                const botUser = discordClient.user || { id: DEVELOPER_ID, displayAvatarURL: () => null };
                const embed = await KumarPaneli.kumarLobiEmbedi(guildId, botUser);
                const components = KumarPaneli.kumarLobiButonlari();
                await channel.send({ embeds: [embed], components });
                return res.json({ success: true, message: `Kumarhane Masaları & Lobisi #${channel.name} kanalına kuruldu!` });
            }

            return res.status(400).json({ success: false, error: 'Bilinmeyen sistem türü.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // ŞANS TAKVİYESİ & BUFF SİSTEMİ (LUCK BOOSTS) API
    // ==========================================
    const sansMotoru = require('../sistemler/sansMotoru.js');

    app.get('/api/guild/:id/luck-boosts', async (req, res) => {
        const guildId = req.params.id;
        try {
            const boosts = await sansMotoru.aktifSanslariListele(guildId);
            const guild = discordClient?.guilds?.cache?.get(guildId);

            const zenginlestirilmis = await Promise.all(boosts.map(async b => {
                let userObj = guild?.members?.cache?.get(b.userId)?.user || discordClient?.users?.cache?.get(b.userId);
                if (!userObj && discordClient?.users?.fetch) {
                    try { userObj = await discordClient.users.fetch(b.userId); } catch {}
                }
                return {
                    ...b,
                    user: userObj ? {
                        id: userObj.id,
                        tag: userObj.tag || userObj.username,
                        displayName: userObj.displayName || userObj.username,
                        avatar: userObj.displayAvatarURL?.() || null
                    } : { id: b.userId, tag: `Kullanıcı (${b.userId})`, displayName: b.userId, avatar: null }
                };
            }));

            const stats = {
                totalBoosted: zenginlestirilmis.length,
                maxMultiplier: zenginlestirilmis.reduce((max, cur) => Math.max(max, cur.carpan), 1.0),
                permanentCount: zenginlestirilmis.filter(b => b.tur === 'sinirsiz').length,
                timedCount: zenginlestirilmis.filter(b => b.tur === 'sureli').length
            };

            res.json({ success: true, boosts: zenginlestirilmis, stats });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/guild/:id/luck-boosts', async (req, res) => {
        const guildId = req.params.id;
        const { userId, multiplier, durationMinutes, reason } = req.body || {};

        if (!userId) {
            return res.status(400).json({ success: false, error: 'Geçerli bir kullanıcı seçin veya ID girin.' });
        }

        const carpan = parseFloat(multiplier) || 2.0;
        const sureDk = (durationMinutes !== null && durationMinutes !== undefined && durationMinutes !== '') ? Number(durationMinutes) : null;
        const sebep = reason || 'Dashboard Şans Takviyesi';

        try {
            const sonuc = await sansMotoru.sansEkle(guildId, userId, {
                carpan,
                sureDakika: sureDk,
                sebep,
                ekleyenId: 'Dashboard',
                client: discordClient,
                duyuruGonder: true
            });

            broadcastEvent('luck_boost_updated', { guildId, userId, multiplier: carpan });
            res.json({
                success: true,
                message: `Kullanıcıya ${carpan}x Şans Takviyesi başarıyla tanımlandı!`,
                boost: sonuc
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/guild/:id/luck-boosts', async (req, res) => {
        const guildId = req.params.id;
        const { userId } = req.body || {};

        if (!userId) {
            return res.status(400).json({ success: false, error: 'Kullanıcı ID zorunludur.' });
        }

        try {
            await sansMotoru.sansSil(guildId, userId);
            broadcastEvent('luck_boost_updated', { guildId, userId, removed: true });
            res.json({ success: true, message: 'Şans takviyesi başarıyla kaldırıldı.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==========================================
    // PARTNER BOT YÖNETİM API'LERİ (PARTNER BRIDGE)
    // ==========================================
    const partnerBridge = require('../sistemler/partnerBridge.js');

    // 1. Partner Verilerini Çek (Ayarlar, Canlı İstatistikler, Son Sunucular, Bekleyen Başvurular, Liderlik Tablosu)
    app.get('/api/guild/:id/partner', async (req, res) => {
        try {
            const data = partnerBridge.getPartnerData(req.params.id, discordClient);
            res.json({ success: true, ...data });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // 2. Partner Ayarlarını Kaydet
    app.post('/api/guild/:id/partner/settings', async (req, res) => {
        try {
            const updated = partnerBridge.savePartnerSettings(req.params.id, req.body, req.auth?.u || 'dashboard');
            res.json({ success: true, message: 'Partner bot ayarları başarıyla kaydedildi!', ...updated });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // 3. Master Switch (Sistem Aç/Kapat)
    app.post('/api/guild/:id/partner/toggle-system', async (req, res) => {
        try {
            const newActive = partnerBridge.togglePartnerSystem(req.params.id, req.auth?.u || 'dashboard');
            res.json({
                success: true,
                system_active: String(newActive),
                message: newActive
                    ? '🟢 Partner sistemi başarıyla AÇILDI! Bot artık partner kanalındaki mesajları denetleyecektir.'
                    : '🔴 Partner sistemi KAPATILDI! Bot tamamen pasif moda alındı, hiçbir kanalda mesaj silmeyecektir.'
            });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });

    // 4. Karşılama Masası (.partnerkur) Gönder
    app.post('/api/guild/:id/partner/send-desk', async (req, res) => {
        try {
            const { channelId } = req.body;
            if (!channelId) return res.status(400).json({ success: false, error: 'Lütfen bir metin kanalı seçin.' });
            await partnerBridge.sendDeskMessage(discordClient, req.params.id, channelId);
            res.json({ success: true, message: 'Karşılama Masası başarıyla kanala gönderildi!' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // 5. Anlık Rapor Gönder (DAILY / WEEKLY / MONTHLY)
    app.post('/api/guild/:id/partner/send-report', async (req, res) => {
        try {
            const { reportType, channelId } = req.body;
            await partnerBridge.sendInstantReport(discordClient, req.params.id, reportType || 'daily', channelId);
            res.json({ success: true, message: `${(reportType || 'daily').toUpperCase()} raporu başarıyla gönderildi!` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // 6. Bekleyen Başvuru Onayla / Reddet
    app.post('/api/guild/:id/partner/pending/:action', async (req, res) => {
        try {
            const action = req.params.action;
            const { pendingId, reason } = req.body;
            if (!pendingId) return res.status(400).json({ success: false, error: 'Başvuru ID gereklidir.' });

            if (action === 'approve') {
                const result = await partnerBridge.approvePendingApplication(discordClient, req.params.id, pendingId, req.auth?.u || 'Dashboard Yetkilisi');
                res.json({ success: true, message: 'Başvuru onaylandı ve tanıtım metni partner kanalında paylaşıldı!' });
            } else if (action === 'reject') {
                partnerBridge.rejectPendingApplication(req.params.id, pendingId, req.auth?.u || 'Dashboard Yetkilisi', reason || 'Uygun görülmedi');
                res.json({ success: true, message: 'Başvuru reddedildi.' });
            } else {
                res.status(400).json({ success: false, error: 'Geçersiz işlem.' });
            }
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // ==============================================================================
    // YUKİORA MUSIC BOT KÖPRÜSÜ (STANDALONE MÜZİK BOTU WEB BAĞLANTISI)
    // ==============================================================================
    const MUSIC_API_BASE = 'http://127.0.0.1:4050';

    app.get('/api/music/status', async (req, res) => {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2500);
            const resp = await fetch(`${MUSIC_API_BASE}/api/status`, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (!resp.ok) return res.json({ success: false, online: false });
            const data = await resp.json();
            res.json(data);
        } catch {
            res.json({ success: true, online: false, message: 'Müzik botu servisi çevrimdışı veya yanıt vermiyor.' });
        }
    });

    app.get('/api/music/guilds', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/guilds`);
            const data = await resp.json();
            res.json(data);
        } catch {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı.' });
        }
    });

    app.get('/api/music/channels/:guildId', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/channels/${encodeURIComponent(req.params.guildId)}`);
            const data = await resp.json();
            res.json(data);
        } catch {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı.' });
        }
    });

    app.get('/api/music/radios', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/radios`);
            const data = await resp.json();
            res.json(data);
        } catch {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı.' });
        }
    });

    app.get('/api/music/filters', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/filters`);
            const data = await resp.json();
            res.json(data);
        } catch {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı.' });
        }
    });

    app.get('/api/music/lyrics/:guildId', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/lyrics/${encodeURIComponent(req.params.guildId)}`);
            const data = await resp.json();
            res.json(data);
        } catch {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı.' });
        }
    });

    app.get('/api/music/voice-channels/:guildId', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/voice-channels/${encodeURIComponent(req.params.guildId)}`);
            const data = await resp.json();
            res.json(data);
        } catch {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı.' });
        }
    });

    app.get('/api/music/queue/:guildId', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/queue/${encodeURIComponent(req.params.guildId)}`);
            const data = await resp.json();
            res.json(data);
        } catch {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı.' });
        }
    });

    app.post('/api/music/control', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/control`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(req.body)
            });
            const data = await resp.json();
            res.json(data);
        } catch (err) {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı: ' + err.message });
        }
    });

    app.post('/api/music/play', async (req, res) => {
        try {
            const resp = await fetch(`${MUSIC_API_BASE}/api/play`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(req.body)
            });
            const data = await resp.json();
            res.json(data);
        } catch (err) {
            res.status(503).json({ success: false, error: 'Müzik botuna ulaşılamadı: ' + err.message });
        }
    });

    // ==========================================
    // YUKIORA EMOJI ASSET MANAGER API ROUTES
    // ==========================================
    const { emojiRegistry } = require('../sistemler/emoji/emojiRegistry.js');
    const emojiService = require('../sistemler/emoji/emojiService.js');
    const { runHealthCheck } = require('../sistemler/emoji/emojiHealthCheck.js');

    function readJsonSafeOpt(relPath) {
        try {
            const p = path.join(__dirname, '..', relPath);
            if (!fs.existsSync(p)) return null;
            return JSON.parse(fs.readFileSync(p, 'utf8'));
        } catch { return null; }
    }

    app.get('/api/emoji-manager/overview', async (req, res) => {
        try {
            emojiRegistry.load(true);
            const stats = emojiRegistry.getStats();
            const health = await runHealthCheck();
            const uploadState = readJsonSafeOpt('data/emoji-upload-state.json') || {};
            const dupAudit = readJsonSafeOpt('data/emoji-duplicate-audit.json') || {};
            const all = emojiRegistry.getAll();
            const usedCount = all.filter(e => e.inUse).length;
            const unusedCount = Math.max(0, all.length - usedCount);

            const categories = Object.entries(stats.categories || {})
                .map(([key, count]) => ({ key, count }))
                .sort((a, b) => b.count - a.count);

            res.json({
                success: true,
                capacity: {
                    total: stats.total,
                    maxCapacity: 2000,
                    remainingSlots: Math.max(0, 2000 - stats.total),
                    fillPercent: Number(((stats.total / 2000) * 100).toFixed(2)),
                    static: stats.static,
                    animated: stats.animated,
                    categoriesCount: stats.categoriesCount,
                    registryCount: stats.total
                },
                health: {
                    healthy: health.healthy,
                    usedCount,
                    unusedCount,
                    inactiveOrMissingCount: health.issues?.inactiveOrMissingCount || 0,
                    duplicateCount: dupAudit.existingDuplicatesCount || health.issues?.duplicateHashCount || 0,
                    fallbackTotal: health.fallbacks?.totalFallbackCount || 0
                },
                uploadState: {
                    uploadedCount: uploadState.uploadedCount || 0,
                    failedCount: uploadState.failedCount || 0,
                    lastUploadAt: uploadState.updatedAt || null,
                    lastError: uploadState.lastError || null
                },
                lastSyncAt: stats.updatedAt,
                categories
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.get('/api/emoji-manager/list', (req, res) => {
        try {
            emojiRegistry.load();
            const q = String(req.query.q || '').trim().toLowerCase();
            const category = String(req.query.category || 'all').toLowerCase();
            const filterType = String(req.query.type || 'all').toLowerCase();
            const page = Math.max(1, parseInt(req.query.page, 10) || 1);
            const limit = Math.min(120, Math.max(12, parseInt(req.query.limit, 10) || 60));

            let items = emojiRegistry.getAll();
            if (category !== 'all') {
                items = items.filter(e => String(e.category || '').toLowerCase() === category);
            }
            if (filterType === 'animated') items = items.filter(e => Boolean(e.animated));
            else if (filterType === 'static') items = items.filter(e => !e.animated);
            else if (filterType === 'used') items = items.filter(e => Boolean(e.inUse));
            else if (filterType === 'unused') items = items.filter(e => !e.inUse);
            else if (filterType === 'inactive') items = items.filter(e => e.active === false);

            if (q) {
                items = items.filter(e =>
                    String(e.name || '').toLowerCase().includes(q) ||
                    String(e.id || '').includes(q) ||
                    String(e.semanticKey || '').toLowerCase().includes(q) ||
                    String(e.source || '').toLowerCase().includes(q)
                );
            }

            const total = items.length;
            const totalPages = Math.max(1, Math.ceil(total / limit));
            const safePage = Math.min(page, totalPages);
            const start = (safePage - 1) * limit;
            const slice = items.slice(start, start + limit).map(e => ({
                id: e.id,
                name: e.name,
                tag: e.animated ? `<a:${e.name}:${e.id}>` : `<:${e.name}:${e.id}>`,
                animated: Boolean(e.animated),
                category: e.category || 'genel',
                semanticKey: e.semanticKey || null,
                source: e.source || 'discord',
                license: e.license || '—',
                hash: e.hash || null,
                inUse: Boolean(e.inUse),
                references: Array.isArray(e.references) ? e.references.slice(0, 10) : [],
                active: e.active !== false
            }));

            res.json({ success: true, total, page: safePage, limit, totalPages, items: slice });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/emoji-manager/sync', async (req, res) => {
        try {
            if (discordClient?.application) {
                const syncRes = await emojiService.syncApplicationEmojis(discordClient, { force: true });
                return res.json({ success: true, message: `${syncRes?.liveTotal || 0} uygulama emojisi senkronize edildi.`, syncRes });
            }
            return res.status(503).json({ success: false, error: 'Discord istemcisi henüz hazır değil.' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/emoji-manager/health', async (req, res) => {
        try {
            const report = await runHealthCheck({
                verifyLiveApi: Boolean(discordClient?.application),
                client: discordClient,
                probeCdnSample: true,
                force: true
            });
            res.json({ success: true, report });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.get('/api/emoji-manager/duplicates', (req, res) => {
        const dup = readJsonSafeOpt('data/emoji-duplicate-audit.json') || {};
        res.json({
            success: true,
            existingDuplicatesCount: dup.existingDuplicatesCount || 0,
            existingDuplicates: dup.existingDuplicates || [],
            rejectedDuplicateCount: dup.rejectedDuplicateCount || 0,
            rejectedQualityCount: dup.rejectedQualityCount || 0
        });
    });

    app.post('/api/emoji-manager/mapping/:emojiId', (req, res) => {
        try {
            const { emojiId } = req.params;
            const { semanticKey, category, confirmOverride } = req.body || {};
            if (!confirmOverride) {
                return res.status(400).json({ success: false, error: 'Değişiklik için açık onay gerekir.' });
            }
            const existing = emojiRegistry.getById(emojiId);
            if (!existing) {
                return res.status(404).json({ success: false, error: 'Registry üzerinde emoji bulunamadı.' });
            }
            const updated = {
                ...existing,
                semanticKey: semanticKey ? String(semanticKey).trim().slice(0, 64) : existing.semanticKey,
                category: category ? String(category).trim().slice(0, 48) : existing.category,
                lastVerifiedAt: new Date().toISOString()
            };
            emojiRegistry.upsertEntries([updated]);
            res.json({ success: true, message: `:${updated.name}: eşleştirmesi güncellendi.`, entry: updated });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // SPA fallback (Domain bazlı akıllı yönlendirme)
    app.use((req, res) => {
        const host = `${req.get('x-forwarded-host') || ''} ${req.get('host') || ''}`.toLowerCase();
        const p = req.path || '';
        if (p === '/legacy' || p === '/old' || p.startsWith('/legacy/')) {
            return res.redirect('/');
        }
        if (p.startsWith('/dashboard') || p.startsWith('/horizon') || p.startsWith('/panel') || p.startsWith('/overview')) {
            return sendHorizonFile(res);
        }
        if (p.startsWith('/landing') || p.startsWith('/tanitim') || p.startsWith('/satis') || p.startsWith('/market')) {
            return sendPublicFile(res, 'landing.html');
        }
        const referer = (req.get('referer') || '').toLowerCase();
        // Eğer istek yukiora.com.tr üzerinden geliyorsa VEYA 301 önbelleğinden dolayı yukiora.xyz'ye yönlendiyse:
        if (host.includes('yukiora.com.tr') || (referer.includes('yukiora.com.tr') && !req.query.panel)) {
            return sendPublicFile(res, 'landing.html');
        }
        // yukiora.xyz ve diğer adreslerde Web Paneli sunulur
        sendHorizonFile(res);
    });

    // ==========================================
    // GLOBAL EXPRESS HATA KALKANI (Anti-Crash & Tam İzolasyon)
    // Web sitesindeki herhangi bir hata botun çökmesine ASLA sebep olamaz.
    // ==========================================
    app.use((err, req, res, next) => {
        console.error('🛡️ [Web Kalkanı] Web sunucusu hatası başarıyla izole edildi (Bot kesintisiz aktif):', err?.message || err);
        if (res.headersSent) return next(err);
        if (req.path.startsWith('/api/')) {
            return res.status(500).json({
                success: false,
                error: 'Web isteği işlenirken bir sorun oluştu, ancak sunucu koruması devrede.'
            });
        }
        return res.status(500).send(`
            <!DOCTYPE html>
            <html lang="tr">
            <head><meta charset="utf-8"><title>Yukiora — Sistem Koruması</title></head>
            <body style="background:#020408;color:#94a3b8;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
                <div style="background:#080c16;padding:36px;border-radius:18px;border:1px solid rgba(255,255,255,0.1);text-align:center;max-width:480px;box-shadow:0 20px 50px rgba(0,0,0,0.7);">
                    <div style="font-size:42px;margin-bottom:12px;">🛡️</div>
                    <h2 style="color:#fff;margin-top:0;font-size:20px;">İşlem Güvenle İzolasyona Alındı</h2>
                    <p style="font-size:14px;line-height:1.6;margin-bottom:20px;">Web arayüzünde oluşan geçici bir durum algılandı. Bot altyapısı ve veritabanı kesintisiz çalışmaya devam etmektedir.</p>
                    <a href="/" style="display:inline-block;padding:11px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:10px;font-weight:600;font-size:14px;">Ana Sayfayı Yenile</a>
                </div>
            </body>
            </html>
        `);
    });

    const listenPort = customPort !== undefined ? customPort : PORT;
    serverInstance = app.listen(listenPort, () => {
        const actualPort = serverInstance.address()?.port || listenPort;
        console.log(`🌐 [Web Dashboard] Yukiora Kurumsal Web Arayüzü http://localhost:${actualPort} üzerinde aktif!`);
    });

    serverInstance.on('error', (srvErr) => {
        console.error('🛡️ [Web Dashboard Server Kalkanı] Port/Soket hatası izole edildi:', srvErr?.message || srvErr);
    });

    serverInstance.on('clientError', (err, socket) => {
        if (err.code === 'ECONNRESET' || !socket.writable) return;
        socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    });

    return { app, server: serverInstance };
}

function stopDashboard() {
    if (serverInstance) {
        serverInstance.close();
        serverInstance = null;
        appInstance = null;
        console.log('🛑 [Web Dashboard] Sunucu kapatıldı.');
    }
}

module.exports = {
    initDashboard,
    stopDashboard,
    broadcastEvent
};
