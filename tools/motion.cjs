#!/usr/bin/env node
/* Motion-Stil rendern (ohne Browser, skia-canvas):
   node tools/motion.cjs episodes/<slug> stills 1.2 5.5 …   -> stills/<zeit>.jpg
   node tools/motion.cjs episodes/<slug> sheet [abstand_s]  -> sheet.jpg (Kontaktbogen)
   node tools/motion.cjs episodes/<slug> cover              -> cover.jpg
   node tools/motion.cjs episodes/<slug> video [--fps 60] [--jobs 4] (Standard: "fps" aus script.json, sonst 60) -> final.mp4 (Ton aus audio.wav)
                                   … video --from 12 --to 15 -> rechnet nur diese Sekunden neu (Rest liegt in .teile/)
                                   … video --ton -> nur den Ton neu einsetzen */
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const E = path.join(__dirname, '..', 'engine', 'motion'), M = require(E + '/core.cjs'), K = require(E + '/cast.cjs'), P = require(E + '/props.cjs'), ST = require(E + '/stage.cjs'), NZ = require(E + '/netz.cjs');
const { loadImage } = require('skia-canvas');
const [dir, cmd, ...rest] = process.argv.slice(2); const ep = path.resolve(dir), arg = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : Number(rest[i + 1]); };
function load() {
  const J = JSON.parse(fs.readFileSync(ep + '/script.json')), T = M.timing(JSON.parse(fs.readFileSync(ep + '/timing.json'))); M.S.T = T; NZ.sprache(J.lang);
  const e = require(ep + '/scenes.cjs')({ ...M, ...K, ...P, ...ST, ...NZ, T, J }); e.T = T; e.J = J; e.day ??= J.day; e.caps ??= ST.buildCaptions(T);
  if (Array.isArray(e.scenes[0])) e.scenes = e.scenes.map(([from, type, draw, o = {}], i, a) => ({ from: i ? from : 0, to: i + 1 < a.length ? a[i + 1][0] : T.total + 1, trans: type ? { type, d: o.d || .34 } : null, draw, ...o }));
  e.scenes.forEach((s, i) => { if (s.to <= s.from) throw new Error(`Szene ${i} endet vor ihrem Anfang: ${s.from} -> ${s.to}`); }); return e;
}
const jpg = (cv, w, f, q = .9) => { const h = Math.round(w * 16 / 9), L = M.newLayer(w, h); L.x.imageSmoothingQuality = 'high'; L.x.drawImage(cv, 0, 0, w, h); fs.writeFileSync(f, L.cv.toBufferSync('jpg', { quality: q })); };
const run = (args, o = {}) => new Promise((ok, no) => { const p = spawn(process.execPath, [__filename, dir, ...args.map(String)], { stdio: ['ignore', 'inherit', 'inherit'], ...o }); p.on('exit', c => c ? no(new Error('Teilprozess ' + args[0] + ' brach ab (' + c + ')')) : ok()); });
(async () => {
  const t0 = Date.now();
  if (cmd === 'stills') { const e = load(); fs.mkdirSync(ep + '/stills', { recursive: true }); for (const q of rest.filter((x, i) => !x.startsWith('--') && !isNaN(x) && !(rest[i - 1] || '').startsWith('--'))) { jpg(ST.frame(e, +q), arg('w', 540), `${ep}/stills/${(+q).toFixed(2)}.jpg`); } }
  else if (cmd === 'part') { const e = load(), [i, n, step, w, tmp] = [+rest[0], +rest[1], +rest[2], +rest[3], rest[4]]; const N = Math.floor(e.T.total / step); for (let k = i; k <= N; k += n) jpg(ST.frame(e, Math.min(k * step + .02, e.T.total - .02)), w, `${tmp}/${String(k).padStart(4, '0')}.jpg`, .88); }
  else if (cmd === 'sheet') {
    const e = load(), step = Number(rest[0]) || 1.5, w = arg('w', 216), cols = arg('cols', 10), tmp = fs.mkdtempSync('/tmp/sheet'); await Promise.all([0, 1, 2, 3].map(i => run(['part', i, 4, step, w, tmp])));
    const f = fs.readdirSync(tmp).sort(), from = arg('from', 0), to = arg('to', 1e9), use = f.map((x, k) => [x, k * step]).filter(q => q[1] >= from && q[1] <= to), h = Math.round(w * 16 / 9), L = M.newLayer(cols * (w + 6), Math.ceil(use.length / cols) * (h + 30)); L.x.fillStyle = '#26262e'; L.x.fillRect(0, 0, L.cv.width, L.cv.height); M.S.c = L.x;
    for (let k = 0; k < use.length; k++) { const x = (k % cols) * (w + 6) + 3, y = Math.floor(k / cols) * (h + 30) + 26; L.x.drawImage(await loadImage(`${tmp}/${use[k][0]}`), x, y); M.txt(use[k][1].toFixed(1) + 's', x + 4, y - 12, { s: 18, w: 700, al: 'left', ls: 0 }); }
    fs.writeFileSync(ep + '/sheet.jpg', L.cv.toBufferSync('jpg', { quality: .86 })); fs.rmSync(tmp, { recursive: true });
  }
  else if (cmd === 'cues') { const e = load(), auto = e.scenes.filter(q => q.trans).map((q, i) => [q.from - q.trans.d / 2 - .03, 'whoosh', q.wh ?? .55, { d: q.trans.d + .14, hi: 3600 + (i % 3) * 900, up: i % 2 === 0 }, i % 2 ? -.3 : .3]); const r = v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v; fs.writeFileSync(ep + '/cues.json', JSON.stringify({ total: e.T.total, music: e.music, sfx: [...auto, ...(e.sfx || [])].map(q => q.map(r)).sort((a, b) => a[0] - b[0]) })); }
  else if (cmd === 'cover') { const e = load(); jpg(e.cover ? ST.still(e, e.cover) : ST.frame(e, e.coverAt || 1), 1080, ep + '/cover.jpg', .93); }
  else if (cmd === 'seg') { // Teilprozess: rechnet die uebergebenen 2-Sekunden-Teile
    const e = load(), fps = +rest[0], out = rest[1], N = Math.round(e.T.total * fps), s0 = Date.now(); let cnt = 0;
    for (const p of rest[2].split(',').map(Number)) {
      const f0 = p * fps * 2, f1 = Math.min(N, f0 + fps * 2), file = `${out}/${String(p).padStart(3, '0')}.mp4`;
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', String(fps), '-i', '-', '-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'animation', '-crf', '17', '-maxrate', '14M', '-bufsize', '28M', '-g', String(fps * 2), '-threads', '1', '-video_track_timescale', '15360', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', file + '.tmp.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, no) => ff.on('exit', c => c ? no(new Error('ffmpeg ' + c)) : ok()));
      for (let f = f0; f < f1; f++) { const buf = ST.frame(e, f / fps).toBufferSync('raw', { colorType: 'rgba' }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); cnt++; }
      ff.stdin.end(); await done; fs.renameSync(file + '.tmp.mp4', file);
    } console.log(`  Teilprozess fertig: ${cnt} Bilder, ${((Date.now() - s0) / cnt).toFixed(0)} ms/Bild`);
  }
  else if (cmd === 'video') {
    const fps = arg('fps', JSON.parse(fs.readFileSync(ep + '/script.json')).fps || 60), n = arg('jobs', 4), T = JSON.parse(fs.readFileSync(ep + '/timing.json')), tot = Math.ceil(T.total / 2 - 1e-6), dirT = ep + '/.teile'; fs.mkdirSync(dirT, { recursive: true });
    const from = rest.includes('--ton') ? 1e9 : arg('from', -1), to = arg('to', from < 0 ? 1e9 : from + .1), name = p => `${dirT}/${String(p).padStart(3, '0')}.mp4`, todo = [...Array(tot).keys()].filter(p => (p * 2 < to && p * 2 + 2 > from) || !fs.existsSync(name(p)));
    for (const f of fs.readdirSync(dirT)) if (parseInt(f) >= tot) fs.unlinkSync(`${dirT}/${f}`);
    await Promise.all([...Array(n).keys()].map(i => todo.filter((_, q) => q % n === i)).filter(q => q.length).map(q => run(['seg', fps, dirT, q.join(',')])));
    fs.writeFileSync(dirT + '/liste.txt', [...Array(tot).keys()].map(p => `file '${name(p)}'`).join('\n')); const au = fs.existsSync(ep + '/audio.wav') ? ep + '/audio.wav' : ep + '/voice.wav';
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', dirT + '/liste.txt', '-i', au, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-shortest', '-movflags', '+faststart', '-metadata', 'title=' + JSON.parse(fs.readFileSync(ep + '/script.json')).title, ep + '/final.mp4'], { stdio: 'inherit' });
    console.log('fertig:', ep + '/final.mp4', (fs.statSync(ep + '/final.mp4').size / 1e6).toFixed(1) + ' MB', `(${todo.length} von ${tot} Teilen neu)`);
  } else { console.log('Befehle: cues | stills | sheet | cover | video'); process.exit(1); }
  if (!['part', 'seg'].includes(cmd)) console.log(cmd, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
})().catch(e => { console.error('FEHLER in der Animation:', e.stack || e); process.exit(1); });
