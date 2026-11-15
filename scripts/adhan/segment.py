# Split an adhan recording into its sentences at its pauses (add-ons 0072-add175 §١, 0072-add176 §٢): first the
# breaths (pauses of at least 0.6 s below the 95th-percentile level - 28 dB, as scripts/adhan/pauses.py), then, inside a
# breath, a sharp stop: at least 0.04 s at least DIP dB below that breath's median level, with at least 1.5 s of voice on
# each side (two sentences in one breath with a stop between them). DIP 24 for the app's files. 16 kHz mono WAV in.
#   python3 -I scripts/adhan/segment.py 24 <file.16k.wav> … > segments.json   (needs numpy)
import json, sys, wave
import numpy as np
DIP = float(sys.argv[1]); MINSIDE = 1.5
HOP = 0.02
def frames_db(x, r):
    h = int(HOP * r)
    n = len(x) // h
    f = x[: n * h].reshape(n, h)
    return 20 * np.log10(np.sqrt((f ** 2).mean(axis=1)) + 1e-9)
def breaths(db):
    top = np.percentile(db, 95); voiced = db > top - 28
    out = []; start = None; last = None
    for i, v in enumerate(voiced):
        t = i * HOP
        if v:
            if start is None: start = t
            elif t - last >= 0.6: out.append((start, last)); start = t
            last = t + HOP
    if start is not None: out.append((start, last))
    return [(a, b) for a, b in out if b - a >= 0.35]
def split(db, a, b):
    i0, i1 = int(a / HOP), int(b / HOP)
    seg = db[i0:i1]; med = np.median(seg)
    low = seg < med - DIP
    # runs of low frames at least 2 frames long, away from the edges
    best = None; i = 0
    while i < len(seg):
        if low[i]:
            j = i
            while j < len(seg) and low[j]: j += 1
            if j - i >= 2:
                c = (i + j) / 2 * HOP
                if c >= MINSIDE and (len(seg) * HOP - c) >= MINSIDE:
                    depth = seg[i:j].min()
                    if best is None or depth < best[0]: best = (depth, i, j)
            i = j
        else: i += 1
    if best is None: return [(a, b)]
    _, i, j = best
    return split(db, a, a + i * HOP) + split(db, a + j * HOP, b)
res = {}
for p in sys.argv[2:]:
    with wave.open(p, 'rb') as w:
        r = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
    db = frames_db(x, r)
    segs = []
    for a, b in breaths(db):
        for s in split(db, a, b): segs.append({'start': round(s[0], 2), 'end': round(s[1], 2)})
    res[p.rsplit('/', 1)[-1].replace('.16k.wav', '')] = segs
json.dump(res, sys.stdout, indent=1)
