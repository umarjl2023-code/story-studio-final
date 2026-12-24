#!/usr/bin/env python3
"""Motion-Stil: fertige Sprachaufnahme -> voice.wav + timing.json (Wortzeiten).
Aufruf: python3 tools/motion_voice.py episodes/<slug>
script.json: "voice": {"file": "voice_cache/raw.mp3"}, "lines": [{id, text, pause, clip?, clip_at?}]
Text-Token "$86|86_dollars" = angezeigt | gesprochen (so, wie Whisper es schreibt). *Wort* = hervorgehoben.
"pause" = Stille NACH der Zeile in Sekunden, "in" = groesste erlaubte Pause innerhalb der Zeile.
"clip": eigene Tondatei (Gastsprecher) statt der Hauptaufnahme."""
import json, re, subprocess, sys, difflib, os
from pathlib import Path
import numpy as np
SR = 48000

def load(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).copy()

def words(p, cache):
    if cache.exists(): return json.loads(cache.read_text())
    from faster_whisper import WhisperModel
    a = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    m = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=4)
    s, _ = m.transcribe(np.frombuffer(a, np.float32), word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    w = [{"w": x.word.strip(), "s": round(float(x.start), 3), "e": round(float(x.end), 3)} for q in s for x in q.words]
    cache.write_text(json.dumps(w)); return w

nrm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())

def level(a, win=.03, hop=.01):
    n, h = int(win * SR), int(hop * SR); c = np.concatenate([[0], np.cumsum(a.astype(np.float64) ** 2)]); i = np.arange(0, max(1, len(a) - n), h)
    return 10 * np.log10((c[i + n] - c[i]) / n + 1e-10), hop, win

def runs(a, thr, mn=.11):
    db, hop, win = level(a); q = db < thr; out = []; s = None
    for i, v in enumerate(list(q) + [False]):
        if v and s is None: s = i
        if not v and s is not None:
            b, e = s * hop + win / 2, (i - 1) * hop + win / 2
            if e - b >= mn: out.append([b, e])
            s = None
    return out

def main(ep):
    ep = Path(ep); J = json.loads((ep / "script.json").read_text()); V = J["voice"]; raw = load(ep / V["file"]); W = words(ep / V["file"], ep / "voice_cache" / "words.json")
    main_lines = [l for l in J["lines"] if not l.get("clip")]
    toks = []                                                         # (Zeile, Anzeige, gesprochene Formen)
    for l in main_lines:
        for q in l["text"].split():
            sh, _, sp = q.partition("|"); toks.append([l["id"], sh, [nrm(x) for x in (sp or sh).split("_") if nrm(x)]])
    flat, own = [], []
    for i, t in enumerate(toks):
        for x in t[2]: flat.append(x); own.append(i)
    sm = difflib.SequenceMatcher(None, flat, [nrm(x["w"]) for x in W], autojunk=False); hit = {}
    for a, b, n in sm.get_matching_blocks():
        for k in range(n): hit.setdefault(own[a + k], []).append(W[b + k])
    miss = [toks[i][1] for i in range(len(toks)) if i not in hit]
    st = [min(x["s"] for x in hit[i]) if i in hit else None for i in range(len(toks))]; en = [max(x["e"] for x in hit[i]) if i in hit else None for i in range(len(toks))]
    i = 0
    while i < len(toks):                                              # Luecken gleichmaessig fuellen
        if st[i] is None:
            j = i
            while j < len(toks) and st[j] is None: j += 1
            a = en[i - 1] if i else 0; b = st[j] if j < len(toks) else len(raw) / SR
            for k in range(i, j): st[k] = a + (b - a) * (k - i) / (j - i); en[k] = a + (b - a) * (k - i + 1) / (j - i)
            i = j
        else: i += 1
    db, _, _ = level(raw); thr = np.percentile(db, 75) - 20; R = runs(raw, thr)
    LS = {l["id"]: l for l in J["lines"]}; pieces, cur = [], 0.0       # Stuecke: (von, bis, danach Stille)
    for s, e in R:                                                    # Wortgrenzen an echte Stille schieben
        m = (s + e) / 2; k = max([i for i in range(len(toks)) if (st[i] + en[i]) / 2 < m], default=-1)
        if k >= 0: en[k] = min(en[k], s + .05) if en[k] > s else en[k]
        if k + 1 < len(toks) and st[k + 1] < e + .02: st[k + 1] = e
        elif k + 1 < len(toks) and st[k + 1] - e < .16: st[k + 1] = e
        if k < 0: cur = max(0, e - .05); continue
        last = k + 1 == len(toks) or toks[k + 1][0] != toks[k][0]; l = LS[toks[k][0]]; d = e - s
        if k + 1 == len(toks): pieces.append((cur, min(len(raw) / SR, s + .12), 0, k)); cur = None; break
        tgt = l.get("pause", .24) if last else min(d, l.get("in", .2 if re.search(r"[.!?:…,]\"?$", toks[k][1]) else .15)) if d > .16 else d
        if last or d > tgt + .02:
            keep = min(d, tgt); a = min(.1, keep * .6); b = keep - a; pieces.append((cur, s + a, max(0, tgt - keep), k)); cur = e - b
    if cur is not None: pieces.append((cur, min(len(raw) / SR, en[-1] + .12), 0, len(toks) - 1))
    out, pos, mp = [], float(V.get("lead", .06)), []; out.append(np.zeros(int(pos * SR), np.float32)); clips = []
    ids = [l["id"] for l in J["lines"]]; f = int(.006 * SR)
    for a, b, sil, k in pieces:
        x = raw[int(a * SR):int(b * SR)].copy()
        if len(x) > 2 * f: x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
        mp.append((a, b, pos)); out.append(x); pos += len(x) / SR
        if sil: out.append(np.zeros(int(sil * SR), np.float32)); pos += int(sil * SR) / SR
        nx = toks[k + 1][0] if k + 1 < len(toks) else None; here = toks[k][0]
        if nx != here:                                                # Gastsprecher zwischen zwei Zeilen
            j = ids.index(here) + 1
            while j < len(ids) and J["lines"][j].get("clip"):
                l = J["lines"][j]; c = load(ep / l["clip"]); rms = lambda x: 10 ** (np.percentile(level(x)[0], 75) / 20); c = c / rms(c) * rms(raw) * l.get("gain", 1); pre = int(l.get("before", 0) * SR); out.append(np.zeros(pre, np.float32)); pos += pre / SR
                clips.append((l, pos, len(c) / SR)); out.append(c.astype(np.float32)); pos += len(c) / SR; g = int(l.get("pause", .24) * SR); out.append(np.zeros(g, np.float32)); pos += g / SR; j += 1
    def T(t):
        for a, b, p in mp:
            if t < a: return p
            if t <= b: return p + t - a
        a, b, p = mp[-1]; return p + b - a
    L = {}
    for (lid, sh, _), s, e in zip(toks, st, en): a = T(s); L.setdefault(lid, []).append({"w": sh, "start": round(a, 3), "end": round(max(a + .06, T(e)), 3)})
    for l, p, d in clips:
        ws = [q.partition("|")[0] for q in l["text"].split()]; tm = l.get("times") or [d * i / len(ws) for i in range(len(ws))]; L[l["id"]] = [{"w": w, "start": round(p + tm[i], 3), "end": round(p + (tm[i + 1] if i + 1 < len(ws) else d), 3)} for i, w in enumerate(ws)]
    lines = [{"id": i, "start": L[i][0]["start"], "end": L[i][-1]["end"], "noCaption": LS[i].get("noCaption", False), "words": L[i]} for i in ids]
    out.append(np.zeros(int(V.get("tail", .25) * SR), np.float32)); a = np.concatenate(out); q = float(V.get("tempo", 1.0)); total = len(a) / SR / q
    for l in lines:
        for x in [l, *l["words"]]: x["start"] = round(x["start"] / q, 3); x["end"] = round(x["end"] / q, 3)
    tmp = ep / "_v.f32"; a.astype(np.float32).tofile(tmp)
    fx = (f"atempo={q}," if q != 1 else "") + "highpass=f=75,equalizer=f=170:t=q:w=1:g=1.2,equalizer=f=2900:t=q:w=1:g=-2,deesser=i=0.4,acompressor=threshold=-22dB:ratio=2.6:attack=6:release=110:makeup=2.2,alimiter=limit=0.89"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", str(tmp), "-af", fx, "-ar", str(SR), "-c:a", "pcm_s16le", str(ep / "voice.wav")], check=True); os.remove(tmp)
    (ep / "timing.json").write_text(json.dumps({"total": round(total, 3), "lines": lines}, ensure_ascii=False, separators=(",", ":")))
    print(f"{ep.name}: roh {len(raw)/SR:.1f}s -> {total:.1f}s | {len(toks)} Woerter, nicht erkannt: {miss} | Schwelle {thr:.0f} dB"); print("  " + "  ".join(f"{l['id']}@{l['start']:.1f}" for l in lines))

if __name__ == "__main__":
    for q in sys.argv[1:]: main(q)
