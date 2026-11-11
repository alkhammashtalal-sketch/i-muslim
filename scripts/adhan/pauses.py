# A second witness for the wording check (add-on 0072-add163 §٣.5): the adhan's phrases are said with a breath between
# them, so the voiced stretches of a recording, split at its pauses, can be counted and set beside Whisper's phrases
# (Whisper writes a long-drawn «الله أكبر الله أكبر» once where the muezzin said it twice, or the reverse).
#   python3 -I scripts/adhan/pauses.py <file.16k.wav> … > pauses.json
# 16 kHz mono 16-bit WAV in; per 50 ms frame the RMS level; a frame is voiced above (the 95th percentile − 28 dB); a
# pause is at least 0.6 s unvoiced; a stretch shorter than 0.35 s is a click, not a phrase. Standard library only.
import array
import json
import math
import sys
import wave


def stretches(path, gap=0.6, floor_db=28.0, min_len=0.35):
    with wave.open(path, 'rb') as w:
        rate = w.getframerate()
        data = array.array('h', w.readframes(w.getnframes()))
    hop = rate // 20
    levels = []
    for i in range(0, len(data) - hop, hop):
        chunk = data[i:i + hop]
        rms = math.sqrt(sum(x * x for x in chunk) / len(chunk)) or 1e-9
        levels.append(20 * math.log10(rms / 32768))
    ordered = sorted(levels)
    top = ordered[int(0.95 * (len(ordered) - 1))]
    voiced = [lv > top - floor_db for lv in levels]
    out = []
    start = None
    last = None
    for i, v in enumerate(voiced):
        t = i / 20
        if v:
            if start is None:
                start = t
            elif last is not None and t - last >= gap:
                out.append((start, last))
                start = t
            last = t + 0.05
    if start is not None and last is not None:
        out.append((start, last))
    return [{'start': round(a, 2), 'end': round(b, 2)} for a, b in out if b - a >= min_len], round(top, 1)


res = {}
for p in sys.argv[1:]:
    s, top = stretches(p)
    res[p.rsplit('/', 1)[-1].replace('.16k.wav', '')] = {'top_db': top, 'count': len(s), 'stretches': s}
json.dump(res, sys.stdout, indent=1)
