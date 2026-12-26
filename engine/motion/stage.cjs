// Motion-Engine: Buehne. Hintergrund, Lichtschein (Bloom), Uebergaenge, Untertitel, Kopfzeile. frame(ep, t) -> fertiges Bild.
const M = require('./core.cjs'), K = require('./cast.cjs');
const { W, H, C, S, clamp, lerp, seg, hash, noise1, E, an, pop, kick, mix, rgba, newLayer, at, circ, box, line, txt, tw, pill, label } = M;

// ---------- Hintergrund: Raster, Leiterbahn-Kometen, Staub, Scheinwerfer ----------
function background(t, m = {}) {
  const c = S.c, col = m.col || C.red, g = 90, ox = (m.px || 0) - ((t * 5) % g), oy = (m.py || 0) % g;
  c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
  let r = c.createRadialGradient(m.gx ?? 540, m.gy ?? 760, 0, m.gx ?? 540, m.gy ?? 760, 1050); r.addColorStop(0, mix('#1d1e2b', col, .16)); r.addColorStop(.5, mix('#0e0f17', col, .05)); r.addColorStop(1, 'rgba(7,7,11,0)'); c.fillStyle = r; c.fillRect(0, 0, W, H);
  c.strokeStyle = rgba(col, .115); c.lineWidth = 1.6; c.beginPath(); for (let x = ox - g; x < W + g; x += g) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = oy - g; y < H + g; y += g) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
  c.fillStyle = rgba(col, .5); for (let x = ox - g; x < W + g; x += g) for (let y = oy - g; y < H + g; y += g) c.fillRect(x - 2, y - 2, 4, 4);
  for (let i = 0; i < 15; i++) { const sp = 260 + hash(i) * 320, hz = hash(i * 7) > .5, L = 170 + hash(i * 3) * 150, per = (hz ? W : H) + L * 2, q = ((t * sp + hash(i * 11) * per) % per) - L, k = Math.floor((t * sp + hash(i * 11) * per) / per), ln = Math.floor(hash(i * 5 + k * 17) * (hz ? H : W) / g) * g + (hz ? oy : ox); const x0 = hz ? q - L : ln, y0 = hz ? ln : q - L, x1 = hz ? q : ln, y1 = hz ? ln : q;
    const lg = c.createLinearGradient(x0, y0, x1, y1); lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(1, rgba(col, .85)); c.strokeStyle = lg; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); circ(x1, y1, 3.6, rgba('#ffffff', .8)); }
  { const hy = 1240, v = (t * .55) % 1; for (let i = -9; i <= 9; i++) { const lg = c.createLinearGradient(0, hy, 0, H); lg.addColorStop(0, rgba(col, .02)); lg.addColorStop(1, rgba(col, .3)); c.strokeStyle = lg; c.lineWidth = 2.2; c.beginPath(); c.moveTo(540 + i * 62, hy); c.lineTo(540 + i * 330, H); c.stroke(); }
    for (let i = 0; i < 9; i++) { const z = (i + v) / 9, y = hy + (H - hy) * z * z; c.strokeStyle = rgba(col, .26 * z); c.lineWidth = 1 + 2 * z; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } }
  if (m.spots !== 0) for (const q of [-1, 1]) { const a = q * (.34 + Math.sin(t * .7 + q) * .07); c.save(); c.translate(540 + q * 560, -140); c.rotate(a); const lg = c.createLinearGradient(0, 0, 0, 1350); lg.addColorStop(0, rgba('#cfd4ff', .15 * (m.spots ?? 1))); lg.addColorStop(1, 'rgba(200,210,255,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(-46, 0); c.lineTo(46, 0); c.lineTo(250, 1350); c.lineTo(-250, 1350); c.fill(); c.restore(); }
  for (let i = 0; i < 46; i++) { const z = .4 + hash(i * 9) * .9, x = ((hash(i) * W + t * 13 * z + Math.sin(t * .8 + i) * 16) % (W + 40)) - 20, y = H - ((hash(i * 4) * H + t * 24 * z) % (H + 40)) + 20; circ(x, y, 1.6 * z + .7, rgba('#ffffff', .2 * z)); }
}
const floor = (y, { col = C.line, a = 1, x0 = 0, x1 = W, k = 1, sh = .5 } = {}) => { const c = S.c, m = (x0 + x1) / 2, h = (x1 - x0) / 2 * k; c.save(); c.globalAlpha *= a; if (x0 > 0 || x1 < W || k < 1) { c.save(); c.translate(m, y); c.scale(Math.max(1, h), 230); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba('#ffffff', .085 * sh)); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-1, 0, 2, 1); c.restore(); } else { const g = c.createLinearGradient(0, y, 0, y + 230); g.addColorStop(0, rgba('#ffffff', .085 * sh)); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(m - h, y, 2 * h, 230); } line([[m - h, y], [m + h, y]], col, 5); c.restore(); };

// ---------- Untertitel: Wort fuer Wort, aktives Wort farbig ----------
function buildCaptions(T, { max = 15, skip = [] } = {}) {
  const out = []; for (const l of T.lines) { if (skip.includes(l.id) || l.noCaption) continue; let cur = [], len = 0; const push = () => { if (cur.length) out.push({ id: l.id, words: cur, start: cur[0].start }); cur = []; len = 0; };
    l.words.forEach((w, i) => { const n = w.w.replace(/\*/g, '').length; if (cur.length && (len + n + 1 > max * 2 || cur.length >= 6)) push(); cur.push({ ...w, txt: w.w.replace(/\*/g, ''), hot: /\*/.test(w.w) }); len += n + 1; const gap = l.words[i + 1] ? l.words[i + 1].start - w.end : 9; if (/[.!?:…]"?$/.test(w.txt || w.w.replace(/\*/g, '')) || (/,$/.test(w.w) && len > 12) || gap > .42) push(); }); push(); }
  out.forEach((q, i) => { const nx = out[i + 1]; q.end = Math.min(nx ? nx.start : T.total, q.words[q.words.length - 1].end + .55); }); return out;
}
function captions(t, caps, { y = 1392, col = C.yellow, s = 78 } = {}) {
  const q = caps.find(x => t >= x.start - .04 && t < x.end - .02); if (!q) return; const ws = q.words.map(w => w.txt.toUpperCase().replace(/'/g, '\u2019').replace(/\u00a0/g, '\u2004')); const W0 = 810, sp = s * .4;
  const ln = [[]]; let cw = 0; const wd = ws.map(w => tw(w, s, 900, -.025)); const tot = wd.reduce((a, b) => a + b, 0) + sp * (ws.length - 1); const two = tot > W0, lim = two ? Math.max(tot / 2 * 1.12, Math.max(...wd)) : 1e9;
  ws.forEach((w, i) => { if (ln[ln.length - 1].length && cw + sp + wd[i] > lim && ln.length < 2) { ln.push([]); cw = 0; } ln[ln.length - 1].push(i); cw += wd[i] + sp; });
  const lw = ln.map(l => l.reduce((a, i) => a + wd[i], 0) + sp * (l.length - 1)), fit = Math.min(1, W0 / Math.max(...lw)), lh = s * 1.12 * fit, cur = q.words.reduce((a, w, i) => t >= w.start - .03 ? i : a, 0);
  ln.forEach((l, li) => { let x = 540 - lw[li] * fit / 2; const yy = y + (li - (ln.length - 1) / 2) * lh; l.forEach(i => { const w = q.words[i], k = pop(t, w.start - .05), v = seg(t, w.start - .05, .07); const px = x + wd[i] * fit / 2; x += (wd[i] + sp) * fit; if (v <= 0) return; const on = i === cur && t < w.end + .25; txt(ws[i], px, yy - (on ? 3 : 0), { s: s * fit, w: 900, ls: -.025, col: on || w.hot ? col : C.white, a: v, sc: lerp(.7, 1, k) * (on ? 1 + Math.min(.045, 10 / wd[i]) : 1), out: '#050508', ow: 20 * fit }); }); });
}

// ---------- Kopfzeile: Tag, "x % SOLVED", Fortschritt, Muenze ----------
function header(t, T, ep) {
  const p = clamp(t / T.total), col = ep.hudCol ? ep.hudCol(t) : C.yellow, y = 232; const x0 = 70, x1 = 1010;
  const n = pill('DAY ' + ep.day, x0, y, { s: 31, fill: C.white, al: 'left', padX: .8, padY: .5, ls: .06, w: 900 }); label('one money problem a day', x0 + n + 20, y, { s: 25, al: 'left', col: rgba('#ffffff', .82), ls: .07, w: 750 });
  const pc = Math.round(p * 100); txt(pc >= 99 ? 'SOLVED' : pc + '% SOLVED', x1, y, { s: 27, w: 800, ls: .05, al: 'right', col });
  const by = 284; box(x0, by - 4, x1 - x0, 8, 4, rgba('#ffffff', .16)); box(x0, by - 4, Math.max(8, (x1 - x0) * p), 8, 4, col); M.glow(x0 + (x1 - x0) * p, by, 46, col, .55); circ(x0 + (x1 - x0) * p, by, 10, C.white);
}

// ---------- Bild zusammensetzen ----------
let A, B, U, G1, G2, X, OUT, NOISE, VIG;
function init() {
  if (OUT) return; [A, B, U, OUT] = [0, 0, 0, 0].map(() => newLayer()); X = newLayer(); G1 = newLayer(W / 4, H / 4); G2 = newLayer(W / 8, H / 8);
  NOISE = newLayer(); const im = NOISE.x.createImageData(W, H); let sd = 12345; const rnd = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let q = Math.imul(sd ^ sd >>> 15, 1 | sd); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; for (let i = 0; i < W * H; i++) { const v = rnd() * 4.99; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } NOISE.x.putImageData(im, 0, 0);
  VIG = newLayer(); const g = VIG.x.createRadialGradient(540, 900, 620, 540, 960, 1240); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); VIG.x.fillStyle = g; VIG.x.fillRect(0, 0, W, H);
}
const wipe = L => { L.x.setTransform(1, 0, 0, 1, 0, 0); L.x.globalAlpha = 1; L.x.globalCompositeOperation = 'source-over'; L.x.filter = 'none'; L.x.clearRect(0, 0, L.cv.width, L.cv.height); };
const drawScene = (L, sc, t) => { wipe(L); S.c = L.x; L.x.save(); const s0 = sc.from - (sc.trans ? sc.trans.d / 2 : 0); sc.draw(t, Math.max(0, t - s0), sc.to - s0, L.x); L.x.restore(); };
function bloom(src, k = 1) { for (const [G, z, b, a] of [[G1, 4, 5, .5], [G2, 8, 10, .55]]) { wipe(G); G.x.filter = `blur(${b}px)`; G.x.imageSmoothingQuality = 'medium'; G.x.drawImage(src, 0, 0, W / z, H / z); G.x.filter = 'none'; OUT.x.save(); OUT.x.globalCompositeOperation = 'lighter'; OUT.x.globalAlpha = a * k; OUT.x.imageSmoothingQuality = 'medium'; OUT.x.drawImage(G.cv, 0, 0, W, H); OUT.x.restore(); } }
// Bewegungsunschaerfe durch wiederholtes Halbieren (2 Bilder je Durchgang): glatter als viele duenne Kopien und ohne Rundungs-Schleier
// (in Wischrichtung reicht dabei ein Viertel der Aufloesung, das macht es viermal so schnell)
const HL = {}, half = (src, L, fx, fy, f, q) => { wipe(L); const c = L.x; c.imageSmoothingQuality = 'medium'; c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5; for (const s of [-1, 1]) { c.save(); c.scale(1 / fx, 1 / fy); f(c, s * q); c.drawImage(src, 0, 0, W, H); c.restore(); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; return L.cv; };
const smear = (dst, src, dx, dy, a = 1, z0 = 1, z1 = z0) => { const fx = Math.abs(dx[1]) > 36 ? 4 : 1, fy = Math.abs(dy[1]) > 36 ? 4 : 1, P = HL[fx + 'x' + fy] ??= [newLayer(W / fx, H / fy), newLayer(W / fx, H / fy)]; let cur = src, n = 0; const len = Math.hypot(dx[1], dy[1]), zl = Math.log(z1 / z0), zr = Math.abs(zl) * 900, stop = fx * fy > 1 ? 1.6 : .6;
  for (let q = .25; Math.max(len, zr) * q > stop && q > .012; q /= 2) cur = half(cur, P[n++ % 2], fx, fy, (c, k) => { if (len) c.translate(dx[1] * k, dy[1] * k); if (zl) { const z = Math.exp(zl * k); c.translate(540, 800); c.scale(z, z); c.translate(-540, -800); } }, q);
  const c = dst.x, z = Math.exp((Math.log(z0) + Math.log(z1)) / 2); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.imageSmoothingQuality = 'medium'; c.translate(540 + dx[0], 800 + dy[0]); c.scale(z, z); c.drawImage(cur, -540, -800, W, H); c.restore(); };

function frame(ep, t) {
  init(); S.t = t; const T = ep.T; S.T = T; const sc = ep.scenes; let i = sc.findIndex(q => t >= q.from && t < q.to); if (i < 0) i = t < sc[0].from ? 0 : sc.length - 1; let a = sc[i], b = null, k = 0, tr = null;
  const nx = sc[i + 1], pv = sc[i - 1]; const D = q => (q && q.trans && q.trans.d) || 0;
  if (nx && nx.trans && t > nx.from - D(nx) / 2) { b = nx; tr = nx.trans; k = seg(t, nx.from - D(nx) / 2, D(nx)); } else if (pv && a.trans && t < a.from + D(a) / 2) { b = a; a = pv; tr = b.trans; k = seg(t, b.from - D(b) / 2, D(b)); }
  OUT.x.setTransform(1, 0, 0, 1, 0, 0); S.c = OUT.x; const m = ep.bg ? ep.bg(t) : {}; (ep.kulisse || background)(t, m);
  let src;
  if (!b) { drawScene(A, a, t); src = A; } else {
    drawScene(A, a, t); drawScene(B, b, t); wipe(X); const ty = tr.type || 'whip', e = E.ioC(k), v = Math.sin(k * Math.PI);
    if (ty === 'whip' || ty === 'whipL') { const s = ty === 'whip' ? -1 : 1; smear(X, A.cv, [s * e * 1180, 210 * v], [0, 0]); smear(X, B.cv, [s * (e - 1) * 1180, 210 * v], [0, 0]); }
    else if (ty === 'up' || ty === 'down') { const s = ty === 'up' ? -1 : 1; smear(X, A.cv, [0, 0], [s * e * 1500, 260 * v]); smear(X, B.cv, [0, 0], [s * (e - 1) * 1500, 260 * v]); }
    else if (ty === 'zoom') { smear(X, A.cv, [0, 0], [0, 0], 1 - E.io(clamp(k * 1.6 - .2)), 1 + e * 1.5, 1 + e * 1.9); smear(X, B.cv, [0, 0], [0, 0], E.io(clamp(k * 1.6 - .3)), .55 + e * .45 - .06 * v, .55 + e * .45); }
    else if (ty === 'out') { smear(X, A.cv, [0, 0], [0, 0], 1 - E.io(clamp(k * 1.6 - .2)), 1 - e * .5, 1 - e * .6); smear(X, B.cv, [0, 0], [0, 0], E.io(clamp(k * 1.6 - .3)), 1 + (1 - e) * .9, 1 + (1 - e) * 1.1); }
    else { smear(X, A.cv, [0, 0], [0, 0], 1 - k); smear(X, B.cv, [0, 0], [0, 0], k); }
    src = X; }
  bloom(src.cv, m.bloom ?? 1); OUT.x.drawImage(src.cv, 0, 0);
  const cs = b && k > .5 ? b : a; wipe(U); S.c = U.x; if (!cs.noHud) (ep.kopf || header)(t, T, ep); if (!cs.noCap) captions(t, ep.caps, { col: ep.capCol ? ep.capCol(t) : C.yellow, y: cs.capY || 1392 }); if (ep.over) ep.over(t, U.x);
  OUT.x.save(); OUT.x.drawImage(VIG.cv, 0, 0); OUT.x.restore(); wipe(G1); G1.x.filter = 'blur(5px)'; G1.x.drawImage(U.cv, 0, 0, W / 4, H / 4); G1.x.filter = 'none'; OUT.x.save(); OUT.x.globalCompositeOperation = 'lighter'; OUT.x.globalAlpha = .32; OUT.x.drawImage(G1.cv, 0, 0, W, H); OUT.x.restore(); OUT.x.drawImage(U.cv, 0, 0);
  for (const f of ep.flashes || []) { const q = kick(t, f.at, f.d || .3); if (q > 0) { OUT.x.save(); OUT.x.globalCompositeOperation = 'lighter'; OUT.x.globalAlpha = q * (f.a || .5); OUT.x.fillStyle = f.col || '#fff'; OUT.x.fillRect(0, 0, W, H); OUT.x.restore(); } }
  OUT.x.save(); OUT.x.globalCompositeOperation = 'lighter'; OUT.x.drawImage(NOISE.cv, 0, 0); OUT.x.restore(); return OUT.cv;
}
// Standbild ohne Kopfzeile und Untertitel (Titelbild)
const still = (ep, fn, t = 1) => frame({ ...ep, scenes: [{ from: 0, to: 1e9, draw: fn, noHud: true, noCap: true }], flashes: [], over: null, bg: () => ({ col: ep.coverCol || C.red }) }, t);
module.exports = { frame, still, background, floor, buildCaptions, captions, header };
