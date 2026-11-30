'use strict';

const net = require('node:net');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

/**
 * Yukiora - DatabaseLauncher
 * MariaDB'nin açık olup olmadığını denetler, kapalıysa otomatik olarak arka planda başlatır.
 */

function isPortOpen(port, host = '127.0.0.1', timeoutMs = 1000) {
    return new Promise(resolve => {
        const socket = new net.Socket();
        socket.setTimeout(timeoutMs);
        socket.once('connect', () => {
            socket.destroy();
            resolve(true);
        });
        socket.once('timeout', () => {
            socket.destroy();
            resolve(false);
        });
        socket.once('error', () => {
            socket.destroy();
            resolve(false);
        });
        socket.connect(port, host);
    });
}

async function ensureMariaDBRunning() {
    const port = Number(process.env.DB_PORT || 3307);
    const host = process.env.DB_HOST || '127.0.0.1';

    const alreadyRunning = await isPortOpen(port, host, 1500);
    if (alreadyRunning) {
        return true;
    }

    console.log(`[AutoDB] MariaDB port ${port} kapalı tespit edildi. Otomatik başlatılıyor...`);

    if (process.platform !== 'win32') {
        // Linux / VDS ortamı: Yerel sistem servisini tetikle
        const { execSync } = require('node:child_process');
        try {
            execSync('sudo systemctl start mariadb || sudo service mysql start || sudo /etc/init.d/mysql start', { stdio: 'ignore' });
        } catch {
            console.warn('[AutoDB] Linux servis başlatma komutu denenemedi (Yetki veya servis eksik).');
        }
    } else {
        // Windows ortamı: XAMPP / Yerel binary'yi tetikle ve my.ini içindeki yolları mevcut klasöre göre otomatik güncelle
        const dbDir = path.resolve(__dirname, '../../database');
        const iniPath = path.join(dbDir, 'my.ini');
        const possibleMysqld = [
            'C:\\xampp\\mysql\\bin\\mysqld.exe',
            'D:\\xampp\\mysql\\bin\\mysqld.exe',
            'E:\\xampp\\mysql\\bin\\mysqld.exe',
            'C:\\Program Files\\MariaDB\\bin\\mysqld.exe',
            'C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqld.exe'
        ];
        let mysqldPath = possibleMysqld.find(p => fs.existsSync(p)) || 'mysqld';

        try {
            if (fs.existsSync(iniPath)) {
                const normDbDir = dbDir.replace(/\\/g, '/');
                const tmpDir = path.join(dbDir, 'tmp');
                const dataDir = path.join(dbDir, 'data');
                if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
                if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

                let iniContent = fs.readFileSync(iniPath, 'utf8');
                iniContent = iniContent
                    .replace(/^tmpdir=.*$/m, `tmpdir="${normDbDir}/tmp"`)
                    .replace(/^datadir=.*$/m, `datadir="${normDbDir}/data"`)
                    .replace(/^pid_file=.*$/m, `pid_file="${normDbDir}/mysql.pid"`)
                    .replace(/^log_error=.*$/m, `log_error="${normDbDir}/mysql_error.log"`);
                fs.writeFileSync(iniPath, iniContent, 'utf8');
            }
        } catch (e) {
            console.warn('[AutoDB] my.ini yol senkronizasyonu uyarısı:', e.message);
        }

        if (fs.existsSync(mysqldPath) && fs.existsSync(iniPath)) {
            const child = spawn(mysqldPath, [`--defaults-file=${iniPath}`, '--console'], {
                detached: true,
                stdio: 'ignore'
            });
            child.unref();
        } else {
            console.warn(`[AutoDB] Windows MariaDB binary veya my.ini yolu bulunamadı (${mysqldPath})`);
        }
    }

    // Portun hazır olmasını bekle (En fazla 15 saniye)
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) {
        await new Promise(r => setTimeout(r, 700));
        const up = await isPortOpen(port, host, 500);
        if (up) {
            console.log(`[AutoDB] MariaDB port ${port} üzerinde başarıyla ayağa kalktı ve hazır!`);
            return true;
        }
    }

    throw new Error(`[AutoDB] MariaDB 15 saniye içinde ${port} portunda başlatılamadı.`);
}

module.exports = {
    isPortOpen,
    ensureMariaDBRunning
};
