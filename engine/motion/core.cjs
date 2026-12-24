// Motion-Engine: Kern (Zeit, Licht, Text, Kamera, Partikel). Zeichnet mit skia-canvas, ohne Browser.
const path = require('path'), fs = require('fs');
const { Canvas, Path2D, FontLibrary } = require('skia-canvas');
const W = 1080, H = 1920;
const FD = path.join(__dirname, '..', 'fonts');
FontLibrary.use('Inter', fs.readdirSync(FD).filter(f => f.endsWith('.otf')).map(f => path.join(FD, f)));

const C = { bg: '#07070b', ink: '#0d0e15', ink2: '#161824', line: '#f4f5fa', white: '#ffffff', grey: '#8b8fa3', dim: '#4a4d5e',
  red: '#ff2e44', cyan: '#2ef2f2', yellow: '#ffe45c', gold: '#ffc21a', green: '#35f27a', blue: '#3a86ff', pink: '#ff6fb5', violet: '#a77bff', orange: '#ff9a3d', skin: '#fbf3ea' };

const S = { c: null, t: 0, T: null };               // gemeinsamer Zustand: aktueller Kontext, Zeit, Timing
const newLayer = (w = W, h = H) => { const cv = new Canvas(w, h); cv.gpu = false; const x = cv.getContext('2d'); return { cv, x }; };

// ---------- Zahlen, Zeit, Easing ----------
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, d = 1) => clamp((t - a) / (d || 1e-6));
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const noise1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
const E = {
  lin: k => k, inQ: k => k * k, outQ: k => 1 - (1 - k) * (1 - k), io: k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2,
  inC: k => k * k * k, outC: k => 1 - Math.pow(1 - k, 3), ioC: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
  inE: k => k <= 0 ? 0 : Math.pow(2, 10 * k - 10), outE: k => k >= 1 ? 1 : 1 - Math.pow(2, -10 * k),
  back: k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  inBack: k => 2.70158 * k * k * k - 1.70158 * k * k,
  bounce: k => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + .75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + .9375; return n * (k -= 2.625 / d) * k + .984375; }
};
const an = (t, a, d = .5, e = E.outE) => e(seg(t, a, d));                         // 0→1 ab Zeit a in d Sekunden
const io = (t, a, b, di = .3, dOut = .2) => E.outC(seg(t, a, di)) * (1 - E.inQ(seg(t, b - dOut, dOut)));   // rein … raus
const spring = (t, a, f = 2.6, z = .5) => { const x = t - a; if (x <= 0) return 0; const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * x) * (Math.cos(wd * x) + z * w / wd * Math.sin(wd * x)); };
const pop = (t, a) => Math.max(0, spring(t, a, 2.9, .48));
const wob = (t, f = 1, p = 0) => Math.sin(t * Math.PI * 2 * f + p);
const kick = (t, a, d = .45) => { const k = seg(t, a, d); return k <= 0 || k >= 1 ? 0 : (1 - k) * (1 - k); };          // kurzer Impuls, klingt ab
const mix = (c1, c2, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const a = p(c1), b = p(c2); return '#' + a.map((v, i) => Math.round(lerp(v, b[i], clamp(k))).toString(16).padStart(2, '0')).join(''); };
const rgba = (h, a) => { const p = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; };
const money = (v, d = 0) => (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const count = (t, a, d, from, to, e = E.outC) => lerp(from, to, e(seg(t, a, d)));

// ---------- Timing aus timing.json ----------
function timing(j) {
  const L = Object.fromEntries(j.lines.map(l => [l.id, l])); const nrm = s => s.toLowerCase().replace(/[^a-z0-9$%.]/g, '');
  const need = id => { if (!L[id]) throw new Error('Zeile fehlt im Timing: ' + id); return L[id]; };
  return { total: j.total, lines: j.lines, L,
    at: (id, o = 0) => need(id).start + o, end: (id, o = 0) => need(id).end + o,
    w: (id, word, n = 0, o = 0) => { const m = need(id).words.filter(x => nrm(x.w).startsWith(nrm(word))); if (!m[n]) throw new Error(`Wort "${word}" (#${n}) fehlt in ${id}: ` + L[id].words.map(x => x.w).join(' ')); return m[n].start + o; } };
}

// ---------- Zeichnen ----------
const at = (x, y, fn, { s = 1, sx, sy, r = 0, a = 1 } = {}) => { if (a <= .002 || s === 0) return; const c = S.c; c.save(); c.translate(x, y); if (r) c.rotate(r); c.scale(sx ?? s, sy ?? s); if (a < 1) c.globalAlpha *= clamp(a); fn(c); c.restore(); };
const rr = (x, y, w, h, r) => { const p = new Path2D(); r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); p.roundRect(x, y, w, h, r); return p; };
const circ = (x, y, r, fill, stroke, lw = 5) => { const c = S.c; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
const box = (x, y, w, h, r, fill, stroke, lw = 5) => { const c = S.c, p = rr(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(p); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(p); } return p; };
const line = (pts, col = C.line, lw = 5, k = 1, cap = 'round') => { const c = S.c; if (k <= 0) return; let p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); if (k < 1) p = p.trim(0, k); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = cap; c.lineJoin = 'round'; c.stroke(p); };
const pathd = (d, { col = C.line, lw = 5, k = 1, fill } = {}) => { const c = S.c; if (k <= 0) return; let p = d instanceof Path2D ? d : new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (col) { if (k < 1) p = p.trim(0, k); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(p); } };
const vgrad = (y0, y1, ...cols) => { const g = S.c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; };
const glow = (x, y, r, col, a = .5) => { const c = S.c; if (a <= 0 || r <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(.35, rgba(col, a * .42)); g.addColorStop(1, rgba(col, 0)); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); };

// ---------- Text ----------
const setFont = (s, w = 900, ls = -.03) => { const c = S.c; c.font = `${w} ${s}px Inter`; c.letterSpacing = `${(ls * s).toFixed(2)}px`; c.wordSpacing = ls < 0 ? `${(.05 * s).toFixed(2)}px` : '0px'; };
const tw = (str, s, w = 900, ls = -.03) => { setFont(s, w, ls); return S.c.measureText(str).width; };
function txt(str, x, y, { s = 90, w = 900, col = C.white, al = 'center', ls = -.03, a = 1, sc = 1, r = 0, max = 0, bl = 'middle', out, ow = 0, blur = 0 } = {}) {
  if (a <= .003 || sc <= .001) return 0; const c = S.c; str = String(str);
  if (max) { const m = tw(str, s, w, ls); if (m > max) s *= max / m; }
  c.save(); c.translate(x, y); if (r) c.rotate(r); if (sc !== 1) c.scale(sc, sc); c.globalAlpha *= clamp(a); setFont(s, w, ls); c.textAlign = al; c.textBaseline = 'alphabetic';
  const dy = bl === 'middle' ? s * .364 : bl === 'top' ? s * .728 : 0, dx = al === 'center' ? ls * s / 2 * -1 * -1 : 0;     // optisch auf Versalhöhe zentriert
  if (blur > .4) c.filter = `blur(${blur.toFixed(1)}px)`;
  if (out && ow) { c.strokeStyle = out; c.lineWidth = ow; c.lineJoin = 'round'; c.strokeText(str, dx, dy); }
  c.fillStyle = col; c.fillText(str, dx, dy); c.restore(); return s;
}
const label = (str, x, y, o = {}) => txt(String(str).toUpperCase(), x, y, { s: 30, w: 700, ls: .14, ...o });                       // gesperrte Kleinschrift
function words(str, x, y, t, t0, { s = 100, gap = .07, col = C.white, w = 900, ls = -.035, max = 0, mode = 'pop', cols = {}, a = 1, al = 'center', times } = {}) {   // Titel, Wort für Wort
  const ws = str.split(' '); if (max) { const m = tw(str, s, w, ls); if (m > max) s *= max / m; }
  const sp = s * .25, wd = ws.map(q => tw(q, s, w, ls)); const tot = wd.reduce((p, q) => p + q, 0) + sp * (ws.length - 1); let cx = al === 'center' ? x - tot / 2 : al === 'right' ? x - tot : x;
  ws.forEach((q, i) => { const a0 = times ? times[i] : t0 + i * gap, k = mode === 'pop' ? pop(t, a0) : an(t, a0, .35), v = seg(t, a0, .09);
    const px = cx + wd[i] / 2; cx += wd[i] + sp; if (v <= 0) return;
    if (mode === 'slam') { const q2 = E.outE(seg(t, a0, .22)); txt(q, px, y, { s, w, ls, col: cols[i] || col, a: a * v, sc: lerp(2.1, 1, q2), blur: (1 - q2) * 16 }); }
    else if (mode === 'up') txt(q, px, y + (1 - k) * s * .55, { s, w, ls, col: cols[i] || col, a: a * v, blur: (1 - k) * 12 });
    else txt(q, px, y, { s, w, ls, col: cols[i] || col, a: a * v, sc: lerp(.55, 1, k) }); });
  return s;
}
function pill(str, x, y, { s = 30, fill, col, line: ln, a = 1, sc = 1, padX = 1.05, padY = .72, w = 800, ls = .1, r = 0, lw = 4, al = 'center' } = {}) {
  if (a <= 0 || sc <= 0) return 0; str = String(str).toUpperCase(); const m = tw(str, s, w, ls) - ls * s, bw = m + s * padX * 2, bh = s * (1 + padY * 2);
  const ox = al === 'left' ? bw / 2 : al === 'right' ? -bw / 2 : 0;
  at(x + ox, y, () => { box(-bw / 2, -bh / 2, bw, bh, bh / 2, fill || rgba('#0b0c12', .86), ln || (fill ? null : col || C.white), lw); txt(str, ls * s / 2, 0, { s, w, ls, col: col && fill ? col : fill ? '#08090d' : col || C.white }); }, { s: sc, r, a }); return bw;
}
const wrap = (str, max, s, w = 700, ls = -.01) => { const out = []; let cur = ''; for (const q of str.split(' ')) { const n = cur ? cur + ' ' + q : q; if (tw(n, s, w, ls) > max && cur) { out.push(cur); cur = q; } else cur = n; } if (cur) out.push(cur); return out; };

// ---------- 3D-Karten (Perspektive) ----------
function card3d(cx, cy, w, h, { rx = 0, ry = 0, rz = 0, s = 1, p = 1500, a = 1 } = {}, draw, back) {
  if (a <= 0 || s <= 0) return; const c = S.c, M = c.getTransform();
  const pr = (x, y) => { let X = x * s, Y = y * s, Z = 0; let q = X * Math.cos(rz) - Y * Math.sin(rz), u = X * Math.sin(rz) + Y * Math.cos(rz); X = q; Y = u; q = X * Math.cos(ry) + Z * Math.sin(ry); Z = -X * Math.sin(ry) + Z * Math.cos(ry); X = q; u = Y * Math.cos(rx) - Z * Math.sin(rx); Z = Y * Math.sin(rx) + Z * Math.cos(rx); Y = u; const k = p / (p + Z); const lx = cx + X * k, ly = cy + Y * k; return [M.a * lx + M.c * ly + M.e, M.b * lx + M.d * ly + M.f]; };
  const q = [pr(-w / 2, -h / 2), pr(w / 2, -h / 2), pr(w / 2, h / 2), pr(-w / 2, h / 2)];
  const area = (q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[3][0] - q[0][0]); if (Math.abs(area) < 40) return;
  const front = area > 0; c.save(); if (a < 1) c.globalAlpha *= a;
  const quad = front || !back ? q.flat() : [q[1], q[0], q[3], q[2]].flat();
  c.setTransform(c.createProjection(quad, [0, 0, w, 0, w, h, 0, h])); (front || !back ? draw : back)(c, w, h); c.restore();
}

// ---------- Partikel (deterministisch) ----------
function burst(x, y, t, t0, { n = 22, col = [C.white], sp = 620, g = 900, life = .9, size = 9, type = 'dot', seed = 1, spread = Math.PI * 2, dir = -Math.PI / 2 } = {}) {
  const u = t - t0; if (u <= 0 || u >= life) return; const c = S.c;
  for (let i = 0; i < n; i++) { const h1 = hash(seed * 91 + i * 3.1), h2 = hash(seed * 57 + i * 7.7), h3 = hash(seed * 13 + i * 5.3); const an0 = dir + (h1 - .5) * spread, v = sp * (.35 + .65 * h2), dr = 1 - Math.exp(-3.2 * u);
    const px = x + Math.cos(an0) * v * dr / 3.2 * 1.6, py = y + Math.sin(an0) * v * dr / 3.2 * 1.6 + g * u * u * .5, k = 1 - u / life, z = size * (.5 + h3) * (type === 'dot' ? k : 1);
    const cl = Array.isArray(col) ? col[i % col.length] : col;
    if (type === 'dot') circ(px, py, z, cl); else at(px, py, () => { c.fillStyle = cl; c.fillRect(-z, -z * .45, z * 2, z * .9); }, { r: h1 * 6 + u * 9 * (h2 - .5), sx: Math.cos(u * 11 + i), sy: 1, a: clamp(k * 2.5) }); }
}
const confetti = (t, t0, { x = 540, y = 620, n = 70, dur = 2.6, seed = 3, cols = [C.yellow, C.green, C.cyan, C.pink, C.white] } = {}) => { burst(x - 190, y, t, t0, { n: n / 2, col: cols, sp: 1700, g: 620, life: dur, size: 13, type: 'rect', seed, spread: 1.7, dir: -2.05 }); burst(x + 190, y, t, t0, { n: n / 2, col: cols, sp: 1700, g: 620, life: dur, size: 13, type: 'rect', seed: seed + 9, spread: 1.7, dir: -1.1 }); };
const ring = (x, y, t, t0, { r = 260, col = C.white, d = .5, lw = 14 } = {}) => { const k = seg(t, t0, d); if (k <= 0 || k >= 1) return; S.c.save(); S.c.globalAlpha *= 1 - k; circ(x, y, r * E.outE(k), null, col, lw * (1 - k) + 1); S.c.restore(); };
const speedLines = (x, y, t, { n = 16, r0 = 330, r1 = 900, col = C.white, a = .5, seed = 4 } = {}) => { for (let i = 0; i < n; i++) { const an0 = i / n * 6.283 + hash(seed + i) * .3, f = (t * 2.6 + hash(i * 3 + seed)) % 1; const q0 = lerp(r0, r1, f), q1 = q0 + 150 * (1 - f) + 30; S.c.save(); S.c.globalAlpha *= a * Math.sin(f * 3.14); line([[x + Math.cos(an0) * q0, y + Math.sin(an0) * q0], [x + Math.cos(an0) * q1, y + Math.sin(an0) * q1]], col, 6); S.c.restore(); } };

// ---------- Kamera ----------
const cam = (fn, { x = 540, y = 800, z = 1, r = 0, cy = 800 } = {}) => { const c = S.c; c.save(); c.translate(540, cy); if (r) c.rotate(r); c.scale(z, z); c.translate(-x, -y); fn(c); c.restore(); };
const shakeXY = (t, t0, amp = 22, d = .45) => { const k = kick(t, t0, d); return [noise1(t * 38) * amp * k, noise1(t * 41 + 50) * amp * k]; };

// ---------- Icons (Tabler, MIT-Lizenz) ----------
const ICONS = fs.existsSync(path.join(__dirname, 'icons.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'icons.json'), 'utf8')) : {}; const IC = {};
function icon(name, x, y, size, { col = C.line, k = 1, sw = 1.7, a = 1, r = 0, fill } = {}) {
  if (!ICONS[name]) throw new Error('Icon fehlt: ' + name); IC[name] ??= ICONS[name].map(d => new Path2D(d)); if (k <= 0) return; const z = size / 24;
  at(x, y, c => { c.translate(-12, -12); IC[name].forEach(p => pathd(p, { col, lw: sw, k, fill })); }, { s: z, r, a });
}
module.exports = { W, H, C, S, Canvas, Path2D, newLayer, clamp, lerp, seg, hash, noise1, E, an, io, spring, pop, wob, kick, mix, rgba, money, count, timing, at, rr, circ, box, line, pathd, vgrad, glow, setFont, tw, txt, label, words, pill, wrap, card3d, burst, confetti, ring, speedLines, cam, shakeXY, icon };
