#!/usr/bin/env python3
"""Motion-Stil: Musik + Soundeffekte + Mischung -> audio.wav (-14 LUFS). Alles selbst erzeugt, also frei nutzbar.
Aufruf: python3 tools/motion_sound.py episodes/<slug>   (liest cues.json aus "node tools/motion.cjs <ep> cues", voice.wav)"""
import json, subprocess, sys, zlib
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
SR = 48000; TAU = 2 * np.pi
rng = np.random.default_rng(7)
t_ = lambda d: np.arange(int(d * SR)) / SR
nz = lambda d: rng.standard_normal(int(d * SR))
def flt(x, kind, f, o=2): return sosfilt(butter(o, np.clip(np.array(f) / (SR / 2), 1e-4, .98), kind, output="sos"), x)
lp = lambda x, f, o=2: flt(x, "lowpass", f, o); hp = lambda x, f, o=2: flt(x, "highpass", f, o); bp = lambda x, a, b, o=2: flt(x, "bandpass", [a, b], o)
def env(d, a=.003, dec=.2, s=0, r=.02):
    t = t_(d); e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / dec)); n = min(int(r * SR), len(e) // 3); e[-n:] *= np.linspace(1, 0, n); return e
def sweep(f0, f1, d, c=4): t = t_(d); f = f1 + (f0 - f1) * np.exp(-c * t / d); return np.sin(TAU * np.cumsum(f) / SR)
def saw(f, d, ph=0): t = t_(d); n = int(min(28, 15000 / f)); return sum(np.sin(TAU * f * k * t + ph * k) / k * (-1) ** k for k in range(1, n + 1)) * .6
nrm = lambda x, p=1: x / (np.max(np.abs(x)) + 1e-9) * p
def add(*xs): n = max(len(x) for x in xs); o = np.zeros(n); [o.__setitem__(slice(0, len(x)), o[:len(x)] + x) for x in xs]; return o
def dl(x, s): return np.concatenate([np.zeros(int(s * SR)), x])
def moving(d, fs, w=.5, seg=.012):                                       # Rauschen mit wanderndem Filter
    x = nz(d); n = int(seg * SR); o = np.zeros(len(x) + 2 * n); win = np.hanning(2 * n)
    for i in range(0, len(x) - 2 * n, n): f = fs(i / len(x)); o[i:i + 2 * n] += bp(x[max(0, i - n):i + 2 * n], f * (1 - w), min(20000, f * (1 + w)))[-2 * n:] * win
    return o[:len(x)]
bell = lambda f, d=.9, dec=.28: sum(a * np.sin(TAU * f * m * t_(d)) * np.exp(-t_(d) / (dec / (1 + .5 * i))) for i, (m, a) in enumerate([(1, 1), (2.01, .5), (3.0, .3), (4.24, .22), (6.8, .1)])) * env(d, .002, 9)
N = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------- Soundeffekte ----------------
def whoosh(d=.42, hi=5200, lo=500, up=True): k = lambda q: lo + (hi - lo) * np.sin(np.pi * (q if up else 1 - q)) ** 1.6; x = moving(d, k, .55); return nrm(x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.7, .8)
def pop(f=520, d=.09): return nrm(sweep(f * .6, f * 1.7, d, -3 if False else 2.2) * env(d, .002, .035), .7)
def tick(f=2400): return nrm(add(np.sin(TAU * f * t_(.04)) * env(.04, .0005, .006), hp(nz(.02), 4000) * env(.02, .0004, .003) * .5), .5)
def impact(d=1.1, f=52): return nrm(add(sweep(170, f, d, 9) * env(d, .001, .3) * 1.2, lp(nz(.25), 1800) * env(.25, .001, .05) * .55, hp(nz(.05), 3000) * env(.05, .0005, .01) * .3), .95)
def slam(): return nrm(add(impact(.7, 60), bp(nz(.35), 300, 1400) * env(.35, .001, .07) * .7, bell(311, .5, .09) * .16), .95)
def riser(d=1.2): x = moving(d, lambda q: 400 + 6800 * q ** 2, .4) * np.linspace(0, 1, int(d * SR)) ** 2; s = np.sin(TAU * np.cumsum(np.linspace(180, 760, int(d * SR))) / SR) * np.linspace(0, 1, int(d * SR)) ** 2.5 * .25; return nrm(x * .8 + s, .6)
def coin(f=1900): return nrm(add(bell(f, .5, .14), dl(bell(f * 1.335, .7, .2), .055)), .5)
def cash(): return nrm(add(coin(2100) * 1.1, dl(coin(2500), .1), dl(bp(nz(.18), 1500, 7000) * env(.18, .004, .05), .02) * .5, dl(lp(nz(.12), 500) * env(.12, .002, .04), .16) * 1.2), .7)
def buzzer(): x = np.sign(np.sin(TAU * 146 * t_(.2))) * .5 + np.sign(np.sin(TAU * 155 * t_(.2))) * .5; x = lp(x, 2600) * env(.2, .004, 5, .8); y = lp(np.sign(np.sin(TAU * 110 * t_(.42))) * .6 + np.sign(np.sin(TAU * 116.5 * t_(.42))) * .5, 2200) * env(.42, .004, 5, .8); return nrm(add(x, dl(y, .24)), .62)
def beep(f=1050, d=.09): return nrm(np.sin(TAU * f * t_(d)) * env(d, .004, 5, .9), .32)
def chime(root=72, notes=(0, 4, 7, 12), gap=.07): return nrm(add(*[dl(bell(N(root + n), 1.1, .3), i * gap) for i, n in enumerate(notes)]), .55)
def stepc(n=1): return nrm(add(bell(N([72, 74, 76, 79, 81, 84][int(n) - 1]), .9, .24), dl(bell(N([72, 74, 76, 79, 81, 84][int(n) - 1] + 7), .8, .2), .075), pop(300) * .5), .55)
def stamp(): return nrm(add(sweep(120, 55, .25, 7) * env(.25, .001, .08), bp(nz(.12), 500, 3800) * env(.12, .0008, .025) * .8, dl(hp(nz(.05), 3000) * env(.05, .001, .012) * .3, .06)), .9)
def paper(d=.3): x = hp(nz(d), 1800); g = (rng.random(int(d * 90)) ** 3).repeat(SR // 90)[:len(x)]; g = np.pad(g, (0, len(x) - len(g))); return nrm(x * lp(g, 120, 1) * np.sin(np.pi * np.linspace(0, 1, len(x))) ** .5, .4)
def notif(): return nrm(add(bell(N(79), .6, .14), dl(bell(N(84), .9, .22), .11)), .5)
def click(): return nrm(add(tick(1700), dl(tick(2300), .055) * .8, lp(nz(.02), 900) * env(.02, .0004, .005)), .55)
def glitch(d=.28): x = np.concatenate([np.sign(np.sin(TAU * rng.choice([90, 220, 700, 1500, 3100]) * t_(.028))) * rng.random() for _ in range(int(d / .028))]); return nrm(lp(x, 6500) * .7 + hp(nz(len(x) / SR), 2500)[:len(x)] * .25, .4)
def sip(d=.6): x = bp(nz(d), 900, 4200); m = .5 + .5 * np.sin(TAU * np.cumsum(np.linspace(26, 44, len(x))) / SR); return nrm(x * m ** 2 * np.sin(np.pi * np.linspace(0, 1, len(x))) ** .6, .4)
def slice_(): return nrm(add(whoosh(.18, 9500, 3000), dl(bell(3100, .35, .06) * .4, .07)), .6)
def clunk(): return nrm(add(bell(170, .6, .1), bell(263, .5, .07) * .6, lp(nz(.12), 700) * env(.12, .001, .03) * 1.2, dl(bp(nz(.06), 900, 3000) * env(.06, .001, .015), .09) * .6), .8)
def fire(d=1.2): x = lp(nz(d), 900) * .25; k = np.zeros(len(x)); idx = rng.integers(0, len(x), int(d * 38)); k[idx] = rng.standard_normal(len(idx)); return nrm((x + lfilter([1], [1, -.93], hp(k, 1500)) * 1.6) * env(d, .1, 9, 1, .3), .34)
def tock(n=0): return nrm(add(bell(1450 if n % 2 == 0 else 1100, .09, .014), hp(nz(.012), 2500) * env(.012, .0004, .003) * .6), .42)
def boing(): t = t_(.45); return nrm(np.sin(TAU * np.cumsum(230 + 150 * t / .45 + 60 * np.sin(TAU * 17 * t) * np.exp(-t * 6)) / SR) * env(.45, .003, .14), .5)
def womp(): return nrm(add(*[dl(lp(saw(N(m), .34 if i < 2 else .8), 900) * env(.34 if i < 2 else .8, .02, .5, .4, .1), i * .3) for i, m in enumerate([58, 57, 56])]), .5)
def heart(): return nrm(add(sweep(95, 42, .16, 5) * env(.16, .003, .06), dl(sweep(80, 38, .18, 5) * env(.18, .003, .07), .2) * .75), .8)
def count(d=.7, f0=900, f1=1900): n = int(d / .042); return nrm(add(*[dl(tick(f0 + (f1 - f0) * i / n), i * .042) for i in range(n)]), .42)
def engine(d=1.0): t = t_(d); f = 60 + 170 * (t / d) ** 1.5; return nrm(lp(np.sign(np.sin(TAU * np.cumsum(f) / SR)) * .6 + saw(80, d) * .2, 1100) * env(d, .05, 9, 1, .12), .4)
def suck(d=.5): return riser(d)[::1] * .9
FX = {k: v for k, v in dict(whoosh=whoosh, pop=pop, tick=tick, impact=impact, slam=slam, riser=riser, coin=coin, cash=cash, buzzer=buzzer, beep=beep, chime=chime, step=stepc, stamp=stamp, paper=paper, notif=notif, click=click, glitch=glitch, sip=sip, slice=slice_, clunk=clunk, fire=fire, tock=tock, boing=boing, womp=womp, heart=heart, count=count, engine=engine, suck=suck).items()}

# ---------------- Musik: Abschnitte hook | dark | cut | fix | win | out ----------------
def music(total, M):
    bpm = M.get("bpm", 108); key = M.get("key", 57); sw = M.get("swing", .08); beat = 60 / bpm; s16 = beat / 4; n = int((total + 3) * SR); L, R = np.zeros(n), np.zeros(n); D = np.zeros(n); B = np.zeros(n); side = np.ones(n)
    secs = M["sections"]; at = lambda t: [s for s in secs if s[0] <= t + 1e-6][-1][1] if secs[0][0] <= t else secs[0][1]
    prog = {"dark": M.get("dark", [(0, "m"), (0, "m"), (-4, "M"), (-5, "m")]), "fix": M.get("fix", [(-4, "M"), (3, "M"), (-2, "M"), (0, "m")])}; tri = {"m": (0, 3, 7), "M": (0, 4, 7)}
    def put(b, x, t, g=1, pan=0): i = int(t * SR); m = min(len(x), n - i); (b.__setitem__(slice(i, i + m), b[i:i + m] + x[:m] * g)) if m > 0 and i >= 0 else None
    def st(x, t, g, pan): put(L, x, t, g * np.sqrt((1 - pan) / 2)); put(R, x, t, g * np.sqrt((1 + pan) / 2))
    kick = nrm(add(sweep(145, 47, .26, 8) * env(.26, .001, .11), hp(nz(.01), 2500) * env(.01, .0003, .002) * .25)); snap = nrm(add(bp(nz(.16), 1100, 5200) * env(.16, .001, .035), dl(bp(nz(.1), 1300, 6000) * env(.1, .001, .03), .011) * .7)); hat = nrm(hp(nz(.05), 7500) * env(.05, .0005, .012)); shk = nrm(hp(nz(.07), 5500) * env(.07, .018, .02))
    cache = {}
    def pl(m, br): 
        k = (m, br)
        if k not in cache: f = N(m); d = .55; t = t_(d); x = np.sin(TAU * f * t + (1.6 * br) * np.sin(TAU * f * 2 * t) * np.exp(-t / .05)) + .35 * np.sin(TAU * f * 3 * t) * np.exp(-t / .04) * br; cache[k] = nrm(x * env(d, .002, .13))
        return cache[k]
    def bass(m, d): k = ("b", m, round(d, 2)); cache.setdefault(k, nrm(lp(saw(N(m), d) + .8 * np.sin(TAU * N(m) * t_(d)), 420) * env(d, .005, .22, .3, .04))); return cache[k]
    arp = M.get("arp", [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 4, 2, 3, 2]); bl = M.get("bass", [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0]); steps = int((total + 1) / s16); delay = s16 * 3
    for i in range(steps):
        t = i * s16 + (sw * s16 if i % 2 else 0); bar = i // 16; p = i % 16; s = at(t)
        if s == "cut" or t > total: continue
        br = s in ("fix", "win", "out"); rt, q = prog["fix" if br else "dark"][bar % 4]; ch = [key + rt + z for z in tri[q]]; tones = ch + [ch[0] + 12, ch[1] + 12]; hum = .85 + .3 * rng.random()
        if (br or s == "dark") or p % 4 == 0 or p % 16 in (3, 6, 11): 
            g = {"hook": .10, "dark": .085, "fix": .13, "win": .145, "out": .12}[s] * hum * (1.15 if p % 4 == 0 else .8); x = pl(tones[arp[p]] + (12 if br else 0), 1 if br else .55); pan = .45 * np.sin(i * .9); st(x, t, g, pan); st(x, t + delay, g * .34, -pan); st(x, t + 2 * delay, g * .13, pan)
        if bl[p] and not (s == "hook" and p > 8): put(B, bass(key + rt - 24 if key + rt - 24 >= 33 else key + rt - 12, s16 * 2.2), t, .34 if br else .3)
        k = p % 4 == 0 if br else p in (0, 7, 10) if s == "dark" else p == 0
        if k: put(D, kick, t, .5 if br else .42); a = int(t * SR); m = int(.24 * SR); side[a:a + m] = np.minimum(side[a:a + m], .38 + .62 * np.linspace(0, 1, len(side[a:a + m])) ** .7)
        if p in (4, 12) and s != "hook": put(D, snap, t, .17 if br else .13)
        if br and p % 4 == 2: put(D, hat, t, .10 * hum)
        if br or (s == "dark" and p % 2 == 0): put(D, shk, t, .035 * hum)
        if p == 0:
            d = beat * 4 + .3; x = sum(saw(N(m + 12) * dt, d, ph) for m in ch for dt, ph in ((.996, .3), (1.004, 1.1))); x = lp(x, 1500 if br else 620) * env(d, .35, 9, 1, .4); st(nrm(x), t, .05 if br else .055, -.35); st(nrm(np.roll(x, 331)), t, .05 if br else .055, .35)
        if s == "win" and p in (0, 6, 12): st(bell(N(tones[[4, 3, 2][[0, 6, 12].index(p)]] + 24), .9, .25), t, .05, .3)
    g = np.ones(n)
    for (a, s), (b, _) in zip(secs, secs[1:] + [[total + 9, ""]]):
        if s == "cut": i, j, f = int(a * SR), int(b * SR), int(.05 * SR); g[i:j] = 0; g[max(0, i - f):i] *= np.linspace(1, 0, min(f, i)) if i else 1
    L, R = L * side * g, R * side * g; B = B * side * g; D = D * g; return np.stack([L + B + D, R + B + D])[:, :int(total * SR)]

def reverb(x, d=1.1, bright=5200):
    n = int(d * SR); r = np.random.default_rng(3); ir = np.stack([lp(r.standard_normal(n), bright) * np.exp(-np.arange(n) / SR / (d / 5)) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); return np.stack([fftconvolve(hp(x[c], 220), ir[c])[:x.shape[1]] for c in (0, 1)])

def main(ep):
    ep = Path(ep); C = json.loads((ep / "cues.json").read_text()); tot = C["total"]; n = int(tot * SR); global rng; rng = np.random.default_rng(zlib.crc32(ep.name.encode()))
    v = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(ep / "voice.wav"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float); v = np.pad(v, (0, max(0, n - len(v))))[:n]
    act = np.abs(v) > .02; v *= .125 / np.sqrt(np.mean(v[act] ** 2)); fx = np.zeros((2, n + SR * 3)); unk = set()
    for q in C["sfx"]:
        t, name, g, a, pan = q[0], q[1], q[2] if len(q) > 2 and q[2] is not None else 1, q[3] if len(q) > 3 and q[3] else {}, q[4] if len(q) > 4 else 0
        if name not in FX: unk.add(name); continue
        x = FX[name](**a) * g; i = int(max(0, t) * SR); m = min(len(x), fx.shape[1] - i); fx[0, i:i + m] += x[:m] * np.sqrt((1 - pan) / 2) * 1.414; fx[1, i:i + m] += x[:m] * np.sqrt((1 + pan) / 2) * 1.414
    if unk: print("  unbekannte Effekte:", unk)
    fx = fx[:, :n]; fx = fx * .34; fx += reverb(fx) * .16; mu = music(tot, C["music"]); mu = np.pad(mu, ((0, 0), (0, max(0, n - mu.shape[1]))))[:, :n]; mu += reverb(mu, 1.4) * .10
    e = np.sqrt(np.convolve(v ** 2, np.ones(1200) / 1200, "same")); e = lfilter([.0006], [1, -.9994], np.minimum(1, e / .05)); duck = 1 - .5 * np.clip(e * 1.3, 0, 1); mu = np.stack([hp(c, 32) for c in mu]); rm = np.sqrt(np.mean(mu ** 2)); mu *= .052 / rm * C["music"].get("gain", 1) * duck
    mid = np.stack([v, v]); mix = mid + mu + fx; z = int(.018 * SR); mix[:, -z:] *= np.linspace(1, 0, z); pk = np.abs(mix).max(); raw = (mix / max(1, pk / .98)).T.astype(np.float32); tmp = ep / "_m.f32"; raw.tofile(tmp)
    base = ["ffmpeg", "-hide_banner", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", str(tmp)]; ln = "loudnorm=I=-14:TP=-1.5:LRA=9"; r = subprocess.run(base + ["-af", "acompressor=threshold=-14dB:ratio=2:attack=12:release=160," + ln + ":print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr; j = json.loads(r[r.rindex("{"):r.rindex("}") + 1])
    subprocess.run(base + ["-v", "error", "-af", f"acompressor=threshold=-14dB:ratio=2:attack=12:release=160,{ln}:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,alimiter=limit=0.84:level=false", "-ar", str(SR), "-c:a", "pcm_s16le", str(ep / "audio.wav")], check=True); tmp.unlink()
    q = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(ep / "audio.wav"), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; s = q[q.rindex("Summary"):].split(); db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    gap = e < .15; print(f"{ep.name}: {tot:.1f}s  {s[s.index('I:')+1]} LUFS  Spitze {s[s.index('Peak:')+1]} dB  LRA {s[s.index('LRA:')+1]} | Stimme {db(v[act]):.0f} dB, Musik unter Stimme {db(mu[0][~gap]):.0f}, in Pausen {db(mu[0][gap]) if gap.any() else 0:.0f}, Effekte max {20*np.log10(np.abs(fx).max()+1e-9):.0f} | {len(C['sfx'])} Effekte")
if __name__ == "__main__":
    for q in sys.argv[1:]: main(q)
