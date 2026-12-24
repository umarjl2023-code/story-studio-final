// Hilfswerkzeug: Einzelbilder nebeneinander -> node tools/montage.cjs <episode> <breite> <spalten> <ziel.jpg> t1 t2 …
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { loadImage } = require('skia-canvas'), M = require('../engine/motion/core.cjs');
const [ep, w, cols, out, ...ts] = process.argv.slice(2);
(async () => { const n = ts.length, W = +w, H = Math.round(W * 16 / 9), L = M.newLayer(cols * (W + 6), Math.ceil(n / cols) * (H + 6)); execFileSync(process.execPath, [path.join(__dirname, 'motion.cjs'), ep, 'stills', ...ts, '--w', w], { stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; i < n; i++) L.x.drawImage(await loadImage(`${ep}/stills/${(+ts[i]).toFixed(2)}.jpg`), (i % cols) * (W + 6), Math.floor(i / cols) * (H + 6)); fs.writeFileSync(out, L.cv.toBufferSync('jpg', { quality: .88 })); })();
