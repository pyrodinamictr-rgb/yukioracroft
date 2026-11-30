'use strict';

/**
 * Yukiora Bot - Grafiksel ve Animasyonlu İlerleme Barı Üreteci
 * Discord Developer Portal için kesintisiz kapsül (pill) segment emojileri üretir.
 */

const { createCanvas } = require('@napi-rs/canvas');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

const TEMALAR = {
    mavi: {
        ad: 'Cyberpunk Cyan & Mavi',
        grad: ['#00f2fe', '#4facfe'],
        empty: '#1e2229',
        border: '#2f3642',
        waveColor: 'rgba(255, 255, 255, 0.75)'
    },
    ates: {
        ad: 'Alev & Magma Kırmızısı',
        grad: ['#ff0844', '#ffb199'],
        empty: '#261b1e',
        border: '#3d2b2f',
        waveColor: 'rgba(255, 240, 200, 0.8)'
    },
    mor: {
        ad: 'Neon Mor & Ametist',
        grad: ['#da22ff', '#9733ee'],
        empty: '#231b26',
        border: '#382b3d',
        waveColor: 'rgba(255, 220, 255, 0.8)'
    },
    yesil: {
        ad: 'Zümrüt & Matris Yeşili',
        grad: ['#00b09b', '#96c93d'],
        empty: '#18241e',
        border: '#263b31',
        waveColor: 'rgba(230, 255, 230, 0.8)'
    },
    altin: {
        ad: 'Asil Şampiyon Altını',
        grad: ['#f7971e', '#ffd200'],
        empty: '#262319',
        border: '#3d3728',
        waveColor: 'rgba(255, 255, 230, 0.85)'
    }
};

/**
 * Tek bir bar segmenti için PNG veya animasyonlu GIF üretir.
 * @param {'sol'|'orta'|'sag'} tur Segment konumu
 * @param {boolean} doluMu Dolu mu boş mu
 * @param {string} tema Tema adı
 * @param {boolean} animasyonlu Animasyonlu dalga efekti
 * @returns {{ buffer: Buffer, format: 'png'|'gif' }}
 */
function tekSegmentUret(tur, doluMu, tema = 'mavi', animasyonlu = true) {
    const w = 32;
    const h = 32;
    const barH = 16;
    const y = (h - barH) / 2;
    const r = barH / 2;
    const cfg = TEMALAR[tema] || TEMALAR.mavi;

    function cizSegment(ctx, dalgaPozisyonu = 0) {
        ctx.clearRect(0, 0, w, h);
        ctx.beginPath();

        if (tur === 'sol') {
            // Sol yuvarlatılmış kapsül, sağ düz
            ctx.moveTo(r, y);
            ctx.lineTo(w, y);
            ctx.lineTo(w, y + barH);
            ctx.lineTo(r, y + barH);
            ctx.arc(r, y + r, r, Math.PI / 2, Math.PI * 1.5);
        } else if (tur === 'sag') {
            // Sol düz, sağ yuvarlatılmış kapsül
            ctx.moveTo(0, y);
            ctx.lineTo(w - r, y);
            ctx.arc(w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
            ctx.lineTo(0, y + barH);
        } else {
            // Orta segment: Düz dikdörtgen
            ctx.rect(0, y, w, barH);
        }
        ctx.closePath();

        if (doluMu) {
            ctx.save();
            ctx.clip();

            // Ana Degrade
            const grad = ctx.createLinearGradient(0, y, w, y + barH);
            grad.addColorStop(0, cfg.grad[0]);
            grad.addColorStop(1, cfg.grad[1]);
            ctx.fillStyle = grad;
            ctx.fill();

            if (animasyonlu) {
                // Enerji parıltısı dalgası
                const dalgaX = dalgaPozisyonu * (w * 2) - (w / 2);
                const dalgaGrad = ctx.createLinearGradient(dalgaX - 12, y, dalgaX + 12, y);
                dalgaGrad.addColorStop(0, 'rgba(255,255,255,0)');
                dalgaGrad.addColorStop(0.5, cfg.waveColor);
                dalgaGrad.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = dalgaGrad;
                ctx.fillRect(0, y, w, barH);
            } else {
                // Üst parlama çizgisi (statik)
                ctx.beginPath();
                ctx.rect(0, y, w, barH / 2.6);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
                ctx.fill();
            }

            ctx.restore();
        } else {
            // Boş Segment
            ctx.fillStyle = cfg.empty;
            ctx.fill();
            ctx.strokeStyle = cfg.border;
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }
    }

    // Boş segmentler her zaman statik PNG olur (gereksiz GIF boyutunu engeller)
    if (!animasyonlu || !doluMu) {
        const canvas = createCanvas(w, h);
        cizSegment(canvas.getContext('2d'));
        return { buffer: canvas.toBuffer('image/png'), format: 'png' };
    }

    // Dolu ve animasyonlu segmentler için GIF89a üretimi
    const gif = GIFEncoder();
    const cerceveSayisi = 8;
    for (let f = 0; f < cerceveSayisi; f++) {
        const canvas = createCanvas(w, h);
        cizSegment(canvas.getContext('2d'), f / cerceveSayisi);
        const imgData = canvas.getContext('2d').getImageData(0, 0, w, h);
        const palette = quantize(imgData.data, 256);
        const index = applyPalette(imgData.data, palette);
        const transparentIndex = palette.findIndex(c => (c & 0xff) === 0 || c === 0);

        gif.writeFrame(index, w, h, {
            palette,
            delay: 100,
            transparent: transparentIndex !== -1,
            transparentIndex: transparentIndex !== -1 ? transparentIndex : 0
        });
    }
    gif.finish();
    return { buffer: Buffer.from(gif.bytes()), format: 'gif' };
}

/**
 * 6 parçalık kesintisiz bar emojilerini üretir.
 * @param {{ tema?: string, animasyonlu?: boolean }} secenekler
 * @returns {Array<{ name: string, buffer: Buffer, format: string, aciklama: string }>}
 */
function tumBarSegmentleriniUret({ tema = 'mavi', animasyonlu = true } = {}) {
    const parcalar = [
        { name: 'bar_sol_dolu', tur: 'sol', dolu: true, aciklama: 'Sol Dolu Kapsül' },
        { name: 'bar_sol_bos', tur: 'sol', dolu: false, aciklama: 'Sol Boş Kapsül' },
        { name: 'bar_orta_dolu', tur: 'orta', dolu: true, aciklama: 'Orta Dolu Parça' },
        { name: 'bar_orta_bos', tur: 'orta', dolu: false, aciklama: 'Orta Boş Parça' },
        { name: 'bar_sag_dolu', tur: 'sag', dolu: true, aciklama: 'Sağ Dolu Kapsül' },
        { name: 'bar_sag_bos', tur: 'sag', dolu: false, aciklama: 'Sağ Boş Kapsül' }
    ];

    return parcalar.map(p => {
        const res = tekSegmentUret(p.tur, p.dolu, tema, animasyonlu);
        return {
            name: p.name,
            buffer: res.buffer,
            format: res.format,
            aciklama: p.aciklama
        };
    });
}

module.exports = {
    TEMALAR,
    tekSegmentUret,
    tumBarSegmentleriniUret
};
