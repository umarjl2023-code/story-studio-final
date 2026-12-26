// Motion-Engine: Figuren. guy() = Hauptfigur (blaue Kapuze) und alle anderen Menschen, coin() = Muenze "Penny", bust() = Komparsen.
const M = require('./core.cjs');
const { C, S, Path2D, clamp, lerp, hash, at, circ, box, line, pathd, rgba, mix, vgrad, wob } = M;

// Zwei-Knochen-IK: Ellbogen/Knie zwischen a und b
function joint(ax, ay, bx, by, l1, l2, dir) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-3; const mx = l1 + l2 - 1; if (d > mx) { bx = ax + dx / d * mx; by = ay + dy / d * mx; dx = bx - ax; dy = by - ay; d = mx; } const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)); return { x: ax + dx / d * q - dy / d * h * dir, y: ay + dy / d * q + dx / d * h * dir, bx, by }; }
const tube = (d, w, fill, out = C.line, ow = 5) => { pathd(d, { col: out, lw: w + ow * 2 }); pathd(d, { col: fill, lw: w }); };

// Posen: Haende relativ zum Boden-Mittelpunkt der Figur (Figur ~440 hoch, Schultern bei y=-262)
const POSE = {
  idle: { l: [-74, -152], r: [74, -152] }, hips: { l: [-58, -172], r: [58, -172] }, cheer: { l: [-104, -430], r: [104, -430] }, shrug: { l: [-128, -236], r: [128, -236] },
  phone: { l: [-20, -232], r: [44, -226] }, point: { l: [-74, -152], r: [150, -300] }, pointL: { l: [-150, -300], r: [74, -152] }, facepalm: { l: [-74, -152], r: [18, -346] }, think: { l: [-30, -208], r: [30, -296] },
  hold: { l: [-62, -218], r: [62, -218] }, pray: { l: [-13, -252], r: [13, -252] }, head: { l: [-66, -372], r: [66, -372] }, slump: { l: [-60, -128], r: [60, -128] }, sip: { l: [-74, -152], r: [36, -300] }, wave: { l: [-74, -152], r: [118, -386] }, fist: { l: [-74, -152], r: [138, -236] }, fistL: { l: [-138, -236], r: [74, -152] },
  up: { l: [-74, -152], r: [96, -436] }, cross: { l: [34, -216], r: [-34, -210] }, carry: { l: [-74, -152], r: [96, -120] }, push: { l: [96, -214], r: [128, -214] }, shh: { l: [-74, -152], r: [10, -326] }, run: { l: [-86, -236], r: [86, -196] } };
const poseMix = (a, b, k) => { const p = typeof a === 'string' ? POSE[a] : a, q = typeof b === 'string' ? POSE[b] : b; return { l: [lerp(p.l[0], q.l[0], k), lerp(p.l[1], q.l[1], k)], r: [lerp(p.r[0], q.r[0], k), lerp(p.r[1], q.r[1], k)], lb: k < .5 ? p.lb : q.lb, rb: k < .5 ? p.rb : q.rb }; };

// Gesicht (Zentrum 0,0; Radius 62)
function face(t, { eyes = 'dot', mouth = 'smile', brow = 0, lift = 0, look = 0, looky = 0, blink = true, seed = 1, sweat = 0, tear = 0, blush = 0, ink = '#12131b', talk = 0 } = {}) {
  const c = S.c, ox = look * 13, oy = looky * 9, bl = blink && ((t * .9 + hash(seed) * 5) % 3.1) < .13; const ex = 23, ey = -6;
  if (blush) for (const q of [-1, 1]) circ(q * 38 + ox, 14 + oy, 11, rgba('#ff5d7a', .35 * blush));
  for (const q of [-1, 1]) { const x = q * ex + ox, y = ey + oy; const e = bl && ['dot', 'wide', 'side'].includes(eyes) ? 'closed' : eyes;
    if (e === 'dot') { c.fillStyle = ink; c.beginPath(); c.ellipse(x, y, 8.4, 12, 0, 0, 7); c.fill(); circ(x + 2.6, y - 4.4, 2.9, '#fff'); }
    else if (e === 'wide') { circ(x, y, 17, '#fff', ink, 4.5); circ(x + look * 4, y + looky * 4, 6, ink); }
    else if (e === 'closed') line([[x - 10, y + 1], [x, y + 4], [x + 10, y + 1]], ink, 5.5);
    else if (e === 'happy') pathd(`M${x - 11} ${y + 5} Q${x} ${y - 13} ${x + 11} ${y + 5}`, { col: ink, lw: 6 });
    else if (e === 'tired') { c.fillStyle = ink; c.beginPath(); c.ellipse(x, y + 3, 8, 8, 0, 0, 7); c.fill(); line([[x - 13, y - 5], [x + 13, y - 5]], ink, 6); }
    else if (e === 'x') { line([[x - 9, y - 9], [x + 9, y + 9]], ink, 6.5); line([[x + 9, y - 9], [x - 9, y + 9]], ink, 6.5); }
    else if (e === 'dollar') M.txt('$', x, y, { s: 38, w: 900, col: '#0f9d4c' });
    else if (e === 'side') { circ(x, y, 14, '#fff', ink, 4.5); circ(x + (look >= 0 ? 6 : -6), y + 1, 6, ink); }
    else if (e === 'shades') { /* unten als Ganzes */ }
    if (brow !== null && eyes !== 'shades') { const by = y - 24 - lift * 9, tl = brow * 7 * q; line([[x - 12, by - tl * -1], [x + 12, by - tl]], ink, 6); } }
  if (eyes === 'shades') { for (const q of [-1, 1]) { box(q * 24 + ox - 21, -20 + oy, 42, 27, 10, '#0b0c12', '#0b0c12', 3); line([[q * 24 + ox - 11, -13 + oy], [q * 24 + ox - 3, -13 + oy]], '#9fe8ff', 4); } line([[-6 + ox, -11 + oy], [6 + ox, -11 + oy]], '#0b0c12', 6); line([[-60, -14 + oy], [-44 + ox, -13 + oy]], '#0b0c12', 6); line([[44 + ox, -13 + oy], [60, -14 + oy]], '#0b0c12', 6); }
  const mx = ox, my = 27 + oy;
  if (talk) { const o = Math.abs(Math.sin(t * 19) * .6 + Math.sin(t * 31) * .4); c.fillStyle = ink; c.beginPath(); c.ellipse(mx, my, 13, 3 + 11 * o * talk, 0, 0, 7); c.fill(); }
  else if (mouth === 'smile') pathd(`M${mx - 17} ${my - 4} Q${mx} ${my + 14} ${mx + 17} ${my - 4}`, { col: ink, lw: 6 });
  else if (mouth === 'grin') { pathd(`M${mx - 23} ${my - 8} Q${mx} ${my + 30} ${mx + 23} ${my - 8} Z`, { col: ink, lw: 5, fill: '#fff' }); }
  else if (mouth === 'open') { pathd(`M${mx - 19} ${my - 7} Q${mx} ${my + 34} ${mx + 19} ${my - 7} Z`, { col: ink, lw: 5, fill: '#c2344d' }); }
  else if (mouth === 'flat') line([[mx - 14, my], [mx + 14, my]], ink, 6);
  else if (mouth === 'frown') pathd(`M${mx - 16} ${my + 8} Q${mx} ${my - 11} ${mx + 16} ${my + 8}`, { col: ink, lw: 6 });
  else if (mouth === 'o') { c.fillStyle = ink; c.beginPath(); c.ellipse(mx, my + 2, 9, 12, 0, 0, 7); c.fill(); }
  else if (mouth === 'wavy') pathd(`M${mx - 20} ${my} q5 -9 10 0 t10 0 t10 0 t10 0`, { col: ink, lw: 5.5 });
  else if (mouth === 'smirk') pathd(`M${mx - 12} ${my + 3} Q${mx + 6} ${my + 9} ${mx + 18} ${my - 7}`, { col: ink, lw: 6 });
  else if (mouth === 'teeth') { box(mx - 20, my - 8, 40, 18, 8, '#fff', ink, 5); for (const q of [-7, 7]) line([[mx + q, my - 7], [mx + q, my + 9]], ink, 3); }
  if (tear) for (const q of [-1, 1]) { const k = (t * 1.1 + (q > 0 ? .4 : 0)) % 1; c.save(); c.globalAlpha *= tear * (1 - k); pathd(`M${q * 30 + ox} ${8 + k * 46} q8 12 0 18 q-8 -6 0 -18Z`, { col: null, fill: '#4db8ff' }); c.restore(); }
  if (sweat) for (let i = 0; i < 3; i++) { const k = (t * 1.3 + i / 3) % 1, a = -2.4 + i * .72 + (i > 1 ? .75 : 0); c.save(); c.globalAlpha *= sweat * (1 - k); const r = 82 + k * 36; circ(Math.cos(a) * r, Math.sin(a) * r, 7, '#7fd4ff'); c.restore(); }
}

// Mensch. x,y = Bodenpunkt. head: 'hood' (Hauptfigur) | 'bun' | 'cap' | 'spiky' | 'bob' | 'curly' | 'bald'
function guy(x, y, t, o = {}) {
  const { s = 1, col = C.blue, head = 'hood', hair = '#2a2140', pose = 'idle', to, k = 1, mood = {}, dir = 1, lean = 0, bob = 1, step = 0, legs = true, dy = 0, hold, holdL, a = 1, sq = 0, tilt = 0, front, sit = false, ow = 5, skin = C.skin, noArms = false, seed = 1 } = o;
  const c = S.c, P0 = typeof pose === 'string' ? (to ? poseMix(pose, to, k) : POSE[pose]) : pose, br = Math.sin(t * 2.6 + seed) * 3 * bob, dark = mix(col, '#05060a', .32), pants = '#1b1d2b';
  at(x, y + dy, () => {
    c.rotate(lean); if (sq) c.scale(1 + sq * .5, 1 - sq);
    const L = [...P0.l], R = [...P0.r]; L[1] += br * .8; R[1] += br * .8;
    if (legs && !sit) for (const q of [-1, 1]) { const ph = step + (q > 0 ? Math.PI : 0), fx = q * 27 + Math.sin(ph) * (step ? 52 : 0), fy = step ? -Math.max(0, Math.cos(ph)) * 30 : 0, j = joint(q * 23, -146, fx, -14 + fy, 67, 67, step ? -1 : -q * .2); tube(`M${q * 23} -146 L${j.x} ${j.y} L${j.bx} ${j.by}`, 27, pants, C.line, ow); box(j.bx - 17 + (step ? 7 : q * 5), j.by - 2, 40, 21, 10, '#fff', '#0b0c12', 3); }
    const arm = (q, h, b) => { const j1 = joint(q * 50, -250 + br, h[0], h[1], 66, 66, 1), j2 = joint(q * 50, -250 + br, h[0], h[1], 66, 66, -1), sc = j => q * j.x + j.y * .7; const j = b ? (b > 0 ? j1 : j2) : sc(j1) >= sc(j2) ? j1 : j2; tube(`M${q * 50} ${-250 + br} Q${j.x + (j.x - (q * 50 + j.bx) / 2) * .35} ${j.y + (j.y - (-250 + br + j.by) / 2) * .35} ${j.bx} ${j.by}`, 27, col, C.line, ow); circ(j.bx, j.by, 16, skin, C.line, ow - 1); return [j.bx, j.by]; };
    const backArm = front === 'both' || (!front && pose === 'pray') ? null : front === 'l' ? 1 : -1;
    // Koerper
    const by = br * .6; const torso = new Path2D(`M-54 ${-268 + by} Q-62 -200 -60 -142 Q-58 -126 -42 -126 L42 -126 Q58 -126 60 -142 Q62 -200 54 ${-268 + by} Q0 ${-300 + by} -54 ${-268 + by}Z`);
    if (!noArms && backArm) { if (backArm < 0) arm(-1, L, P0.lb); else arm(1, R, P0.rb); }
    pathd(torso, { col: C.line, lw: ow, fill: vgrad(-300, -126, col, dark) });
    pathd('M-36 -146 L-26 -180 L26 -180 L36 -146', { col: rgba('#ffffff', .4), lw: 4 }); line([[-60, -138], [60, -138]].map(p => [p[0] * .95, p[1]]), rgba('#ffffff', .28), 4);
    // Kopf
    const hy = -352 + br, lk = (mood.look || 0) * dir; c.save(); c.translate(0, hy); c.rotate(tilt); 
    if (head === 'hood') { pathd('M-62 84 C-96 44 -98 -22 -76 -56 C-54 -92 -20 -104 6 -106 C44 -106 74 -78 84 -44 C98 4 92 50 62 84 Q0 106 -62 84Z', { col: C.line, lw: ow, fill: vgrad(-106, 90, mix(col, '#ffffff', .12), dark) }); circ(0, 2, 70, '#0c1020'); circ(lk * 4, 4, 61, skin); }
    else { if (head === 'bun') { circ(0, -84, 31, hair, C.line, ow); circ(0, 0, 73, hair, C.line, ow); } if (head === 'bob') pathd('M-76 58 Q-92 -80 0 -82 Q92 -80 76 58 Q60 70 48 52 L-48 52 Q-60 70 -76 58Z', { col: C.line, lw: ow, fill: hair }); if (head === 'curly') for (let i = 0; i < 9; i++) { const an = -3.5 + i * .5; circ(Math.cos(an) * 58, Math.sin(an) * 58 - 6, 27, hair, C.line, ow); }
      circ(0, 6, 62, skin, C.line, ow);
      if (head === 'bun') pathd('M-62 0 Q-58 -58 0 -60 Q58 -58 62 0 Q40 -34 6 -36 Q-34 -34 -62 0Z', { col: null, fill: hair }); if (head === 'bob') pathd('M-62 -2 Q-54 -60 0 -60 Q56 -60 62 -2 Q20 -14 -4 -40 Q-26 -14 -62 -2Z', { col: null, fill: hair }); if (head === 'curly') { circ(-26, -46, 20, hair); circ(4, -50, 20, hair); circ(32, -42, 18, hair); }
      if (head === 'spiky') pathd('M-64 -2 C-78 -40 -66 -66 -40 -66 C-34 -86 -8 -92 4 -78 C20 -96 52 -88 50 -66 C74 -62 76 -30 64 -2 C56 -18 48 -28 38 -32 C22 -20 -4 -20 -14 -36 C-26 -24 -48 -26 -64 -2Z', { col: C.line, lw: ow - 1, fill: hair });
      if (head === 'cap') { pathd('M-66 -14 Q-62 -72 0 -74 Q62 -72 66 -14 Z', { col: C.line, lw: ow, fill: hair }); pathd(`M${dir * 4} -20 L${dir * 104} -14 Q${dir * 108} -28 ${dir * 62} -34 Z`, { col: C.line, lw: ow, fill: hair }); } }
    if (head === 'hood') { pathd('M-26 78 L-22 112', { col: '#fff', lw: 5 }); pathd('M26 78 L22 112', { col: '#fff', lw: 5 }); }
    c.save(); c.translate(0, 4); face(t, { seed, ...(head === 'cap' ? { brow: null } : {}), ...mood, look: lk }); c.restore(); c.restore();
    // Arme vorn, Requisiten in den Haenden
    if (!noArms) { const lh = backArm === -1 ? L : arm(-1, L, P0.lb); if (holdL) { c.save(); c.translate(lh[0], lh[1]); holdL(c); c.restore(); } if (hold && hold.behind) { c.save(); c.translate(R[0], R[1]); hold.behind(c); c.restore(); } const rh = backArm === 1 ? R : arm(1, R, P0.rb); const hf = typeof hold === 'function' ? hold : hold && hold.front; if (hf) { c.save(); c.translate(rh[0], rh[1]); hf(c); c.restore(); if (typeof hold === 'function') circ(rh[0], rh[1], 0); } }
  }, { s, sx: s * dir, sy: s, a });
}

// Muenze "Penny": r = Radius. mood wie face(); limbs = Arme+Beine; hat: 'helmet'|'party'|'shield'|'crown'|'chef'|'cop'
function coin(x, y, r, t, { mood = {}, limbs = false, step = 0, hat, rot = 0, flip = 1, a = 1, sq = 0, arms, plain = false, col = C.gold, lite = C.yellow, dark = '#c77f08', seed = 1, lean = 0 } = {}) {
  const c = S.c, k = r / 62; at(x, y, () => { c.rotate(lean); if (sq) c.scale(1 + sq * .5, 1 - sq);
    if (limbs) { for (const q of [-1, 1]) { const ph = step + (q > 0 ? Math.PI : 0), fx = q * 22 + (step ? Math.sin(ph) * 30 : 0), fy = 104 - (step ? Math.max(0, Math.cos(ph)) * 20 : 0); line([[q * 20, 54], [fx, fy]], C.line, 9); line([[fx - 2, fy], [fx + 14, fy]], C.line, 11); }
      const A = arms || [[-96, step ? Math.sin(step) * 28 : 22], [96, step ? -Math.sin(step) * 28 : 22]]; line([[-56, 6], A[0]], C.line, 9); line([[56, 6], A[1]], C.line, 9); circ(A[0][0], A[0][1], 9, C.line); circ(A[1][0], A[1][1], 9, C.line); }
    c.save(); c.rotate(rot); c.scale(flip, 1); const sd = 7; circ(sd * .7, sd, 62, dark); const g = c.createLinearGradient(-50, -60, 46, 60); g.addColorStop(0, '#fff3b0'); g.addColorStop(.35, lite); g.addColorStop(1, col); circ(0, 0, 62, g, mix(dark, '#ffffff', .1), 4); circ(0, 0, 50, null, rgba(dark, .75), 4);
    if (plain) M.txt('$', 0, 2, { s: 74, w: 900, col: dark, ls: 0 }); else { c.save(); c.translate(0, -1); c.scale(.86, .86); face(t, { ink: '#3a2300', seed, brow: null, ...mood }); c.restore(); }
    c.restore();
    if (hat === 'helmet') { pathd('M-54 -34 Q-52 -92 0 -94 Q52 -92 54 -34 Z', { col: '#0b0c12', lw: 4, fill: C.yellow }); box(-68, -42, 136, 15, 7, C.yellow, '#0b0c12', 4); pathd('M-10 -92 L-10 -44 M10 -92 L10 -44', { col: rgba('#0b0c12', .5), lw: 4 }); }
    if (hat === 'party') { pathd('M-34 -46 L4 -132 L40 -44 Q2 -60 -34 -46Z', { col: '#0b0c12', lw: 4, fill: C.pink }); circ(4, -134, 11, C.cyan); circ(-4, -72, 6, '#fff'); circ(14, -88, 6, '#fff'); }
    if (hat === 'crown') pathd('M-44 -48 L-52 -98 L-22 -74 L0 -108 L22 -74 L52 -98 L44 -48 Q0 -62 -44 -48Z', { col: '#0b0c12', lw: 4, fill: '#ffe45c' });
    if (hat === 'cop') { pathd('M-58 -46 Q-60 -88 0 -98 Q60 -88 58 -46 Q0 -62 -58 -46Z', { col: C.line, lw: 4, fill: '#22356b' }); pathd('M-50 -46 Q0 -60 50 -46 Q30 -28 0 -28 Q-30 -28 -50 -46Z', { col: C.line, lw: 4, fill: '#0b0c12' }); circ(0, -74, 9, C.yellow); }
    if (hat === 'leaf') { pathd('M0 -60 Q-2 -88 4 -100', { col: '#1fae57', lw: 7 }); pathd('M4 -98 Q34 -128 52 -104 Q34 -80 4 -98Z', { col: '#0b0c12', lw: 3, fill: C.green }); pathd('M2 -88 Q-32 -112 -44 -88 Q-24 -70 2 -88Z', { col: '#0b0c12', lw: 3, fill: C.green }); }
  }, { s: k, a });
}

// Komparse: weisse Bueste wie im Referenzstil
function bust(x, y, s = 1, { col = C.white, a = 1, arm = 0, hand, armL = 0, f = null, t = 0 } = {}) {
  at(x, y, c => { if (arm) pathd(`M34 -62 L${34 + 46 * arm} ${-62 - 34 * arm}`, { col, lw: 24 }); if (armL) pathd(`M-34 -62 L${-34 - 46 * armL} ${-62 - 34 * armL}`, { col, lw: 24 }); pathd('M-46 0 L-46 -48 Q-46 -92 0 -92 Q46 -92 46 -48 L46 0Z', { col: null, fill: col }); circ(0, -132, 33, col); if (f) { c.translate(0, -134); c.scale(.5, .5); face(t, { brow: null, ...f }); } }, { s, a });
}
module.exports = { guy, coin, bust, face, POSE, poseMix, joint, tube };
