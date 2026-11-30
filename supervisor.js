'use strict';

/**
 * Yukiora - Master Auto-Supervisor
 * Botu, Web Dashboard'u ve MariaDB'yi 7/24 tam otomatik yöneten, kilitlenme ve çökmelerde kendini
 * baştan başlatan otonom gözetmen motoru.
 */

require('dotenv').config();
const { spawn } = require('node:child_process');
const path = require('node:path');
const { ensureMariaDBRunning } = require('./sistemler/core/DatabaseLauncher.js');

let botProcess = null;
let webProcess = null;
let isShuttingDown = false;
let restartCount = 0;
const MAX_FAST_RESTARTS = 10;
let lastRestartTime = Date.now();

async function startBot() {
    if (isShuttingDown) return;

    // 1. Veritabanının ayakta olduğunu doğrula
    try {
        await ensureMariaDBRunning();
    } catch (err) {
        console.error('❌ [Supervisor] MariaDB başlatılamadı:', err.message);
    }

    console.log('🤖 [Supervisor] Bot süreci başlatılıyor...');

    botProcess = spawn('node', ['index.js'], {
        cwd: __dirname,
        stdio: 'inherit',
        env: process.env
    });

    botProcess.on('exit', async (code, signal) => {
        if (isShuttingDown) {
            console.log('🛑 [Supervisor] Bot süreci planlı olarak durduruldu.');
            return;
        }

        console.warn(`⚠️ [Supervisor] Bot süreci kapandı (Kod: ${code}, Sinyal: ${signal}).`);

        const now = Date.now();
        if (now - lastRestartTime < 10_000) {
            restartCount++;
        } else {
            restartCount = 1;
        }
        lastRestartTime = now;

        if (restartCount > MAX_FAST_RESTARTS) {
            console.error('🚨 [Supervisor] Aşırı hızlı çökme döngüsü algılandı! 10 saniye bekleniyor...');
            await new Promise(r => setTimeout(r, 10_000));
            restartCount = 0;
        } else {
            await new Promise(r => setTimeout(r, 2000));
        }

        console.log('🔄 [Supervisor] Bot otomatik olarak yeniden başlatılıyor...');
        startBot();
    });

    botProcess.on('error', err => {
        console.error('❌ [Supervisor] Bot alt süreci hatası:', err.message);
    });
}

async function startDashboard() {
    if (isShuttingDown) return;

    console.log('🌐 [Supervisor] Web Dashboard süreci başlatılıyor...');

    webProcess = spawn('node', ['dashboard/standalone.js'], {
        cwd: __dirname,
        stdio: 'inherit',
        env: process.env
    });

    webProcess.on('exit', async (code, signal) => {
        if (isShuttingDown) {
            console.log('🛑 [Supervisor] Web Dashboard süreci planlı olarak durduruldu.');
            return;
        }

        console.warn(`⚠️ [Supervisor] Web Dashboard kapandı (Kod: ${code}, Sinyal: ${signal}). Yeniden başlatılıyor...`);
        await new Promise(r => setTimeout(r, 2000));
        startDashboard();
    });

    webProcess.on('error', err => {
        console.error('❌ [Supervisor] Web Dashboard alt süreci hatası:', err.message);
    });
}

function handleShutdown(signal) {
    console.log(`\n🛑 [Supervisor] Kapanma sinyali alındı (${signal}). Temizleniyor...`);
    isShuttingDown = true;
    if (botProcess) {
        botProcess.kill('SIGINT');
    }
    if (webProcess) {
        webProcess.kill('SIGINT');
    }
    setTimeout(() => process.exit(0), 3000);
}

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));

// Başlat
startBot();
startDashboard();
