// Motion-Engine: Kurzform fuer Szenen-Dateien. Stellt alles bereit, was jede Folge braucht (Zeit-Helfer, Figuren, Farbverlauf der Folge).
module.exports = A => {
  const { C, T, seg, mix, guy, wob, S } = A;
  const HER = { head: 'bun', col: '#19c489', hair: '#4a2b6b', seed: 2 }, MAX = { head: 'spiky', col: '#ff5a3d', hair: '#f0a020', seed: 5 }, ZOE = { head: 'bob', col: '#ff6fb5', hair: '#7a3b12', seed: 7 }, LEO = { head: 'curly', col: '#8f6bff', hair: '#3a2418', seed: 9 };
  const P = d => (x, y, t, o) => guy(x, y, t, { ...d, ...o });
  return { ...A, a: T.at, e: T.end, w: T.w, him: P({}), her: P(HER), max: P(MAX), zoe: P(ZOE), leo: P(LEO),
    grade: G => t => { let c = G[0][1]; for (let i = 1; i < G.length; i++) c = mix(c, G[i][1], seg(t, G[i][0] - .2, .5)); return c; },
    clipTo: (y, fn) => { const c = S.c; c.save(); c.beginPath(); c.rect(-400, -200, 1900, y + 200); c.clip(); fn(); c.restore(); },
    outro: (t0, press) => [[t0 + .05, 'pop', .7], ...[0, 1, 2, 3].map(i => [t0 + .1 + i * .09, 'tick', .6, { f: 1500 + i * 200 }]), [t0 + press + .02, 'click', 1.1], [t0 + press + .1, 'chime', .9]],
    bump: s => [[s - .95, 'riser', .6, { d: .85 }], [s - .06, 'impact', 1], [s + .5, 'pop', .8], [s + 1.28, 'chime', .5, { notes: [0, 7] }]] };
};
