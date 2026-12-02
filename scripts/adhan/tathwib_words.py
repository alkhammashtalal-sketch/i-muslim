# add275: «الصلاة خير من النوم» twice, cut from each muezzin's own Fajr adhan (as served/approved), nothing else.
#   wvenv/bin/python -I cut275.py <src dir> <out dir> <key>=<file>:<t1>:<t2> ...
# t1: Whisper's start of the first tathwib segment, t2: its end of the second (adhan273 transcripts).
# Word timestamps on a window around them place the cut; the cut falls in the quietest 10 ms before the first
# «الصلاة» and after the second «النوم»; a 30 ms fade in, a 300 ms fade out; one linear gain to -16 LUFS, true peak
# under -1 dBTP; no splice, no tempo or pitch change. CAF IMA4 44.1 kHz mono (as the shipped notification CAFs) and
# M4A AAC 128 kb/s for listening.
import json, os, subprocess, sys, hashlib
import numpy as np, soundfile as sf, pyloudnorm, torch, whisper
from scipy.signal import resample_poly
src_dir, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
torch.set_num_threads(8)
model = whisper.load_model('large-v3-turbo')
R = 44100
F = int(0.010 * R)
res = {}
for spec in sys.argv[3:]:
    key, rest = spec.split('=')
    f, t1, t2 = rest.split(':'); t1, t2 = float(t1), float(t2)
    wav = os.path.join(out, f'{key}.full.44k.wav')
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', os.path.join(src_dir, f), wav], check=True)
    x, rate = sf.read(wav, dtype='float64'); assert rate == R and x.ndim == 1
    a, b = max(0, t1 - 6), min(len(x) / R, t2 + 6)
    win = resample_poly(x[int(a * R):int(b * R)], 160, 441).astype(np.float32)
    r = model.transcribe(win, language='ar', temperature=0.0, condition_on_previous_text=False, word_timestamps=True, fp16=False)
    words = [(w['word'].strip(), w['start'] + a, w['end'] + a) for s in r['segments'] for w in s.get('words', [])]
    sal = [w for w in words if 'صلا' in w[0] and w[1] >= t1 - 2.5 and w[1] <= t1 + 3]
    nawm = [w for w in words if 'نوم' in w[0] and w[2] <= t2 + 3]
    w0 = sal[0][1] if sal else t1
    w1 = nawm[-1][2] if nawm else t2
    def quietest(lo, hi):
        i0, i1 = int(lo * R), int(hi * R)
        fr = [(float(np.sqrt(np.mean(x[i:i + F] ** 2))), i) for i in range(i0, max(i0 + F, i1 - F), F)]
        lv, i = min(fr); return i / R, 20 * np.log10(max(lv, 1e-9))
    s0, s_db = quietest(w0 - 0.9, w0 - 0.05)
    e0, e_db = quietest(w1 + 0.05, w1 + 1.3)
    clip = x[int(s0 * R):int(e0 * R)].copy()
    fi, fo = int(0.03 * R), int(0.30 * R)
    clip[:fi] *= np.linspace(0, 1, fi); clip[-fo:] *= np.linspace(1, 0, fo)
    m = pyloudnorm.Meter(R); gain = -16.0 - m.integrated_loudness(clip); clip *= 10 ** (gain / 20)
    tp = 20 * np.log10(np.max(np.abs(resample_poly(clip, 4, 1))))
    if tp > -1.0: clip *= 10 ** ((-1.0 - tp - 0.1) / 20); tp = 20 * np.log10(np.max(np.abs(resample_poly(clip, 4, 1))))
    w = os.path.join(out, f'{key}.clip.wav'); sf.write(w, clip, R, subtype='PCM_16')
    caf = os.path.join(out, f'{key}.caf'); m4a = os.path.join(out, f'{key}.m4a')
    subprocess.run(['afconvert', '-f', 'caff', '-d', 'ima4@44100', '-c', '1', w, caf], check=True)
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '128000', w, m4a], check=True)
    sha = hashlib.sha256(open(caf, 'rb').read()).hexdigest()
    res[key] = {'source': f, 'whisper_words': [w for w in words if w[1] >= t1 - 3 and w[2] <= t2 + 3], 'word_start': round(w0, 2), 'word_end': round(w1, 2), 'cut_s': [round(s0, 3), round(e0, 3)], 'cut_db': [round(s_db, 1), round(e_db, 1)], 'seconds': round(len(clip) / R, 3), 'gain_db': round(gain, 2), 'true_peak_dbtp': round(tp, 2), 'caf_sha256': sha, 'caf_bytes': os.path.getsize(caf), 'm4a_bytes': os.path.getsize(m4a)}
    print(key, res[key]['cut_s'], res[key]['seconds'], sha[:12], flush=True)
json.dump(res, open(os.path.join(out, 'cuts.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
